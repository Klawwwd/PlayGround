// Living presence for the thirty-two figures on the board.
//
// The feet and hooves are planted directly on the marble: idle motion never
// lifts, floats or slides the whole figure. Breathing is driven by a chest /
// ribcage pivot above the waist — the ribcage expands and lifts, and the
// shoulders, arms, cloak and head follow that movement while the legs stay
// still. A figure's armor weight (rig.weight) governs breath depth, stance
// lean, sway, gesture speed and how slowly it responds to being selected.
//
// Standing idle layers:
//   1. Breathing — chest expands/contracts, shoulders lift, head and arms react.
//   2. Weight shift — slow, uneven redistribution across planted feet, mostly
//      in the torso for armored figures.
//   3. Vigilant scan — deliberate turns of the head with pauses, plus a rare
//      rank-specific fidget (grip check, shield settle, horse toss, etc.).
//
// Selection replaces that calm with a rank-appropriate posture and a short
// initial flourish. Battle choreography in battle.js owns the moving figures;
// this system tracks their pose and resumes smoothly afterward.

const clamp01 = v => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

// Channel table: absolute values, exponentially smoothed toward each pose.
const CH = {
  figX:    [n => n.fig.position.x,         (n, v) => n.fig.position.x = v],
  figY:    [n => n.fig.position.y,         (n, v) => n.fig.position.y = v],
  figRX:   [n => n.fig.rotation.x,         (n, v) => n.fig.rotation.x = v],
  figRY:   [n => n.fig.rotation.y,         (n, v) => n.fig.rotation.y = v],
  figRZ:   [n => n.fig.rotation.z,         (n, v) => n.fig.rotation.z = v],
  chestX:  [n => n.chest.position.x,       (n, v) => n.chest.position.x = v],
  chestY:  [n => n.chest.position.y,       (n, v) => n.chest.position.y = v],
  chestRX: [n => n.chest.rotation.x,       (n, v) => n.chest.rotation.x = v],
  chestRY: [n => n.chest.rotation.y,       (n, v) => n.chest.rotation.y = v],
  chestRZ: [n => n.chest.rotation.z,       (n, v) => n.chest.rotation.z = v],
  chestSX: [n => n.chest.scale.x,          (n, v) => n.chest.scale.x = v],
  chestSY: [n => n.chest.scale.y,          (n, v) => n.chest.scale.y = v],
  chestSZ: [n => n.chest.scale.z,          (n, v) => n.chest.scale.z = v],
  headRX:  [n => n.head.rotation.x,        (n, v) => n.head.rotation.x = v],
  headRY:  [n => n.head.rotation.y,        (n, v) => n.head.rotation.y = v],
  headRZ:  [n => n.head.rotation.z,        (n, v) => n.head.rotation.z = v],
  wArmRX:  [n => n.wArm.rotation.x,        (n, v) => n.wArm.rotation.x = v],
  wArmRY:  [n => n.wArm.rotation.y,        (n, v) => n.wArm.rotation.y = v],
  wArmRZ:  [n => n.wArm.rotation.z,        (n, v) => n.wArm.rotation.z = v],
  sArmRX:  [n => n.sArm.rotation.x,        (n, v) => n.sArm.rotation.x = v],
  sArmRY:  [n => n.sArm.rotation.y,        (n, v) => n.sArm.rotation.y = v],
  sArmRZ:  [n => n.sArm.rotation.z,        (n, v) => n.sArm.rotation.z = v],
  riderRX: [n => n.rider?.rotation.x || 0, (n, v) => { if (n.rider) n.rider.rotation.x = v; }],
  riderRZ: [n => n.rider?.rotation.z || 0, (n, v) => { if (n.rider) n.rider.rotation.z = v; }],
  riderSY: [n => n.rider?.scale.y || 1,    (n, v) => { if (n.rider) n.rider.scale.y = v; }],
};
const KEYS = Object.keys(CH);

// Deliberate left/right gaze with long pauses between turns (idle #2).
function scanAngle(u) {
  if (u < 0.22) return 0;
  if (u < 0.36) return easeInOut((u - 0.22) / 0.14);
  if (u < 0.50) return 1;
  if (u < 0.68) return lerp(1, -1, easeInOut((u - 0.50) / 0.18));
  if (u < 0.82) return -1;
  return lerp(-1, 0, easeInOut((u - 0.82) / 0.18));
}

function targetPose(model, st, t) {
  const rig = model.userData.rig;
  const kind = model.userData.kind;
  const w = rig.weight;
  const S = st.selBlend;
  const F = st.flourish * S;          // short flourish on selection
  const idle = (1 - S) * (1 - st.busyFade);

  // Breathing: the ribcage expands on the inhale and retracts on the exhale,
  // lifting shoulders and carrying the head and arms with it. Heavy armor
  // breathes more slowly and shallowly.
  const rate = (2.25 - 0.85 * w) * (1 + S * 0.16);
  const breath = Math.sin(t * rate + st.phase);
  const rib = breath * (0.02 - 0.007 * w) + S * 0.006;
  const shoulder = breath * (0.009 - 0.004 * w);
  const settled = -0.006 * w;        // knees and shoulders carry the armor's mass

  const v = {
    // Feet and hooves stay fixed on the board at rig.baseY.
    figX: rig.home.figX,
    figY: rig.baseY,
    figRX: 0.012 + 0.026 * w,        // center of mass forward over the feet
    figRY: 0,
    figRZ: 0,
    chestX: 0,
    chestY: rig.home.chestY + shoulder + settled + S * 0.004,
    chestRX: 0.014 * w + breath * (0.016 - 0.006 * w),
    chestRY: 0,
    chestRZ: 0,
    chestSX: 1 + rib,
    chestSY: 1 + breath * (0.006 - 0.002 * w) - 0.004 * w,
    chestSZ: 1 + rib * 1.15,
    // Head and arms counter-balance the moving ribcage rather than floating.
    headRX: -breath * (0.016 - 0.006 * w),
    headRY: 0,
    headRZ: 0,
    wArmRX: 0.045 * w - breath * 0.012,
    wArmRY: 0,
    wArmRZ: 0,
    sArmRX: 0.035 * w + breath * 0.01,
    sArmRY: 0,
    sArmRZ: 0,
    riderRX: 0,
    riderRZ: 0,
    riderSY: 1 + breath * 0.006,
  };

  // Idle #1: uneven weight shift across planted feet. Armored figures keep
  // their boots still and redistribute load through the torso instead.
  const shiftRate = 0.62 - 0.28 * w;
  const sway = (Math.sin(t * shiftRate + st.phase * 1.31) * 0.68
             + Math.sin(t * shiftRate * 0.41 + st.phase * 2.17) * 0.32)
             * idle * (1 - 0.65 * w);
  v.figX += sway * 0.008 * (1 - w);
  v.figRZ += sway * 0.008 * (1 - w);
  v.chestX += sway * 0.012;
  v.chestRZ += sway * 0.032;
  v.chestRY += sway * 0.055;
  v.headRZ -= sway * 0.045;
  v.wArmRZ -= sway * 0.026;
  v.sArmRZ += sway * 0.03;
  if (rig.rider) v.riderRZ += sway * 0.018;

  // Idle #2: vigilant head scan, slower and more measured under heavy helmets.
  const scanAmp = 0.31 - 0.06 * w;
  v.headRY += scanAngle((t * (0.085 + 0.055 * (1 - w)) + st.phase * 0.173) % 1)
            * scanAmp * idle;
  v.headRX += Math.sin(t * 0.31 + st.phase) * 0.016 * idle;

  // Idle #3: a brief, staggered fidget every ~18-25 seconds.
  const g = Math.pow(Math.max(0, Math.sin(t * (0.34 - 0.11 * w) + st.phase * 2.3)), 10)
          * idle * (1 - 0.5 * w);
  if (g > 0.0005) {
    if (kind === 'p') { v.wArmRX -= g * 0.17; v.headRX += g * 0.08; }
    else if (kind === 'r') { v.sArmRX -= g * 0.14; v.sArmRZ -= g * 0.05; }
    else if (kind === 'n') { v.riderRX += g * 0.08; v.headRX -= g * 0.13; }
    else if (kind === 'b') { v.chestRX += g * 0.07; v.wArmRZ += g * 0.2; v.headRZ += g * 0.06; }
    else if (kind === 'q') { v.wArmRZ += g * 0.14; v.headRZ += g * 0.07; }
    else { v.wArmRX -= g * 0.2; v.wArmRZ += g * 0.08; v.headRX += g * 0.07; }
  }

  // Selection reactions, reflecting rank and the weight of their equipment.
  if (S > 0.001) {
    if (kind === 'p') {
      // Foot soldier straightens against his mail and smartly presents arms.
      v.chestRX -= 0.055 * S;
      v.chestY += 0.005 * S;
      v.chestSY *= 1 + 0.014 * S;
      v.wArmRX -= 0.48 * S + 0.22 * F;
      v.sArmRX -= 0.14 * S;
      v.sArmRZ -= 0.08 * S;
      v.headRX += 0.16 * F - 0.04 * S;
    } else if (kind === 'r') {
      // Tower guard settles his weight and raises shield and axe deliberately.
      v.chestRX += 0.04 * S;
      v.chestY -= 0.012 * S;
      v.wArmRX -= 0.3 * S + 0.14 * F;
      v.wArmRZ += 0.09 * S;
      v.sArmRX -= 0.62 * S - 0.12 * F;
      v.sArmRZ -= 0.14 * S;
      v.headRX += 0.08 * S - 0.06 * F;
    } else if (kind === 'n') {
      // Warhorse sets its hooves and tosses its head; rider levels the lance.
      v.chestRX -= 0.025 * S + 0.05 * F;
      v.riderRX += 0.11 * S;
      v.wArmRX -= 0.45 * S + 0.26 * F;
      v.sArmRX -= 0.24 * S;
      v.headRX -= 0.13 * F;
      v.headRY += 0.06 * S;
    } else if (kind === 'b') {
      // Lightly armored buffoon bows from the waist with a theatrical flourish.
      v.chestRX += 0.15 * S + 0.2 * F;
      v.chestRZ += 0.05 * S + 0.09 * F;
      v.wArmRX -= 0.26 * S + 0.2 * F;
      v.wArmRZ += 0.24 * S + 0.5 * F;
      v.wArmRY += 0.3 * F;
      v.sArmRZ -= 0.12 * S;
      v.headRZ -= 0.08 * S - 0.14 * F;
    } else if (kind === 'q') {
      // Queen lifts her chest and opens her arms in imperious command.
      v.chestRX -= 0.06 * S;
      v.chestY += 0.01 * S;
      v.chestSY *= 1 + 0.01 * S;
      v.wArmRX -= 0.32 * S + 0.14 * F;
      v.wArmRZ += 0.26 * S + 0.3 * F;
      v.sArmRX -= 0.18 * S;
      v.sArmRZ -= 0.2 * S - 0.22 * F;
      v.headRX -= 0.12 * S + 0.06 * F;
    } else {
      // King rises slowly under the weight of plate and raises a benediction.
      v.chestRX -= 0.045 * S;
      v.chestY += 0.009 * S;
      v.chestSY *= 1 + 0.012 * S;
      v.wArmRX -= 0.7 * S + 0.2 * F;
      v.wArmRZ += 0.16 * S;
      v.sArmRX -= 0.22 * S;
      v.headRX += 0.08 * F - 0.05 * S;
    }
  }

  // Baked realistic sculpts cannot articulate head and arms independently, so
  // keep the waist seam nearly still and carry breathing, posture and selection
  // through the planted whole figure instead. Feet remain at rig.baseY.
  if (model.userData.realistic) {
    v.chestRX *= 0.22;
    v.chestRY *= 0.22;
    v.chestRZ *= 0.22;
    v.chestX *= 0.4;
    v.chestSX = 1 + (v.chestSX - 1) * 0.55;
    v.chestSY = 1 + (v.chestSY - 1) * 0.55;
    v.chestSZ = 1 + (v.chestSZ - 1) * 0.55;
    v.figY += breath * 0.0025 * (1 - 0.5 * w);
    if (S > 0.001) {
      if (kind === 'p') {
        v.figRX -= 0.035 * S + 0.02 * F;
        v.figY += 0.012 * S;
      } else if (kind === 'r') {
        v.figRZ += 0.016 * S;
        v.figRX += 0.022 * S;
        v.figY += 0.006 * S;
      } else if (kind === 'n') {
        v.figRX -= 0.025 * S;
        v.figY += 0.008 * S;
      } else if (kind === 'b') {
        v.figRX += 0.085 * S + 0.1 * F;
        v.figRZ += 0.03 * S + 0.05 * F;
      } else if (kind === 'q') {
        v.figRX -= 0.035 * S;
        v.figRY += 0.07 * F;
        v.figY += 0.014 * S;
      } else {
        v.figRX -= 0.03 * S;
        v.figRY += 0.04 * S + 0.03 * F;
        v.figY += 0.011 * S;
      }
    }
  }
  return v;
}

export function createLifeSystem() {
  const states = new Map();

  function stateFor(model) {
    let st = states.get(model);
    if (st) return st;
    const rig = model.userData.rig;
    if (!rig) return null;
    const cur = {};
    for (const key of KEYS) cur[key] = CH[key][0](rig);
    st = {
      rig,
      cur,
      phase: (rig.seed * 0.6180339887) % (Math.PI * 2),
      selBlend: 0,
      flourish: 0,
      flourishAge: 0,
      wasSelected: false,
      wasBusy: false,
      busyFade: 0,
    };
    states.set(model, st);
    return st;
  }

  function react(model) {
    const st = stateFor(model);
    if (st) st.flourishAge = 0;
  }

  function update(now, dt, models, selectedModel, busyModels) {
    const t = now / 1000;
    const seen = new Set();
    const k = 1 - Math.exp(-dt * 11);

    for (const model of models) {
      const st = stateFor(model);
      if (!st) continue;
      seen.add(model);
      const isSelected = model === selectedModel;
      const isBusy = !!busyModels?.has(model);
      const w = st.rig.weight;

      if (isSelected && !st.wasSelected) st.flourishAge = 0;
      st.wasSelected = isSelected;
      const selRate = 3.6 + (1 - w) * 4.4;    // heavier armor responds slower
      st.selBlend += ((isSelected ? 1 : 0) - st.selBlend) * (1 - Math.exp(-dt * selRate));
      st.busyFade += ((isBusy ? 1 : 0) - st.busyFade) * (1 - Math.exp(-dt * 8));
      if (isSelected) st.flourishAge += dt;
      const dur = 0.75 + w * 0.55;
      const f = clamp01(st.flourishAge / dur);
      st.flourish = isSelected
        ? Math.sin(f * Math.PI) * Math.exp(-st.flourishAge * 0.7) * (1 - 0.2 * w)
        : 0;

      if (isBusy || st.wasBusy) {
        // Battle choreography drives this figure; sync its current pose so
        // idle motion resumes cleanly from the final battle frame.
        for (const key of KEYS) st.cur[key] = CH[key][0](st.rig);
      }
      st.wasBusy = isBusy;
      if (isBusy) continue;

      const target = targetPose(model, st, t);
      for (const key of KEYS) {
        st.cur[key] += (target[key] - st.cur[key]) * k;
        CH[key][1](st.rig, st.cur[key]);
      }
    }
    for (const model of states.keys()) if (!seen.has(model)) states.delete(model);
  }

  function poseOf(model) {
    const st = states.get(model);
    return st ? { ...st.cur, selBlend: st.selBlend, flourish: st.flourish } : null;
  }

  return { update, react, poseOf, count: () => states.size };
}
