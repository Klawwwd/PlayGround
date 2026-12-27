// Living presence for the thirty-two figures on the board.
//
// Every standing piece has three layers of motion, blended together:
//   1. Breathing — chest/barrel expansion, shoulder rise and a slow head nod.
//   2. Stance sway — a slow, uneven shift of weight from foot to foot.
//   3. Vigilant scan — deliberate turns of the head with pauses, plus a rare
//      rank-specific fidget (grip check, shield settle, horse toss, etc.).
//
// Selecting a piece replaces that calm idle with a rank-appropriate reaction:
// soldiers snap to attention, rook-guards brace behind their shields, horsemen
// rear and lower their lances, buffoons flourish, queens command with open arms,
// and kings rise with a solemn benediction. A short initial flourish plays on
// selection, then the figure holds a heightened ready stance until deselected.
//
// Movement/choreography in battle.js owns a figure's transforms while it is
// active, so this system simply follows along and smoothly resumes afterward.

const clamp01 = v => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

// Channel table: absolute values, smoothed toward the computed pose each frame.
const CH = {
  figX:   [n => n.fig.position.x,       (n, v) => n.fig.position.x = v],
  figY:   [n => n.fig.position.y,       (n, v) => n.fig.position.y = v],
  figRX:  [n => n.fig.rotation.x,       (n, v) => n.fig.rotation.x = v],
  figRZ:  [n => n.fig.rotation.z,       (n, v) => n.fig.rotation.z = v],
  figSX:  [n => n.fig.scale.x,          (n, v) => n.fig.scale.x = v],
  figSY:  [n => n.fig.scale.y,          (n, v) => n.fig.scale.y = v],
  figSZ:  [n => n.fig.scale.z,          (n, v) => n.fig.scale.z = v],
  headY:  [n => n.head.position.y,      (n, v) => n.head.position.y = v],
  headRX: [n => n.head.rotation.x,      (n, v) => n.head.rotation.x = v],
  headRY: [n => n.head.rotation.y,      (n, v) => n.head.rotation.y = v],
  headRZ: [n => n.head.rotation.z,      (n, v) => n.head.rotation.z = v],
  wArmY:  [n => n.wArm.position.y,      (n, v) => n.wArm.position.y = v],
  wArmRX: [n => n.wArm.rotation.x,      (n, v) => n.wArm.rotation.x = v],
  wArmRY: [n => n.wArm.rotation.y,      (n, v) => n.wArm.rotation.y = v],
  wArmRZ: [n => n.wArm.rotation.z,      (n, v) => n.wArm.rotation.z = v],
  sArmY:  [n => n.sArm.position.y,      (n, v) => n.sArm.position.y = v],
  sArmRX: [n => n.sArm.rotation.x,      (n, v) => n.sArm.rotation.x = v],
  sArmRY: [n => n.sArm.rotation.y,      (n, v) => n.sArm.rotation.y = v],
  sArmRZ: [n => n.sArm.rotation.z,      (n, v) => n.sArm.rotation.z = v],
  riderRX:[n => n.rider?.rotation.x || 0, (n, v) => { if (n.rider) n.rider.rotation.x = v; }],
  riderRZ:[n => n.rider?.rotation.z || 0, (n, v) => { if (n.rider) n.rider.rotation.z = v; }],
  riderSY:[n => n.rider?.scale.y || 1,    (n, v) => { if (n.rider) n.rider.scale.y = v; }],
};
const KEYS = Object.keys(CH);

const BREATH_RATE = { p: 2.05, r: 1.45, n: 1.72, b: 2.15, q: 1.56, k: 1.32 };

// Deliberate left/right gaze with long pauses between turns (idle #2).
function scanAngle(u) {
  if (u < 0.22) return 0;
  if (u < 0.36) return easeInOut((u - 0.22) / 0.14) * 0.34;
  if (u < 0.50) return 0.34;
  if (u < 0.68) return lerp(0.34, -0.34, easeInOut((u - 0.50) / 0.18));
  if (u < 0.82) return -0.34;
  return lerp(-0.34, 0, easeInOut((u - 0.82) / 0.18));
}

function targetPose(model, st, t) {
  const rig = model.userData.rig;
  const kind = model.userData.kind;
  const S = st.selBlend;
  const F = st.flourish * S;          // short flourish on selection
  const calm = (1 - S);
  const idle = calm * (1 - st.busyFade);

  // Breathing: slower and deeper for the heavy ranks, quicker for soldiers.
  const rate = BREATH_RATE[kind] || 1.7;
  const breath = Math.sin(t * rate * (1 + S * 0.28) + st.phase);
  const swell = breath * 0.019 + S * 0.01;
  const rise = kind === 'n' ? 0.01 : 0.008;

  const v = {
    figX: rig.home.figX + Math.sin(t * 0.53 + st.phase * 1.31) * 0.012 * idle
        + Math.sin(t * 0.21 + st.phase * 2.17) * 0.005 * idle,
    figY: rig.baseY + breath * rise,
    figRX: 0,
    figRZ: 0,
    figSX: rig.baseScale.x * (1 + swell),
    figSY: rig.baseScale.y * (1 + breath * 0.008),
    figSZ: rig.baseScale.z * (1 + swell),
    headY: rig.home.headY + breath * 0.007,
    headRX: -breath * 0.03 + Math.sin(t * 0.31 + st.phase) * 0.018 * idle,
    headRY: scanAngle((t * 0.115 + st.phase * 0.173) % 1) * idle,
    headRZ: 0,
    wArmY: rig.home.wArmY + breath * 0.005,
    wArmRX: -breath * 0.02,
    wArmRY: 0,
    wArmRZ: 0,
    sArmY: rig.home.sArmY - breath * 0.004,
    sArmRX: breath * 0.017,
    sArmRY: 0,
    sArmRZ: 0,
    riderRX: 0,
    riderRZ: 0,
    riderSY: 1 + breath * 0.008,
  };

  // Idle #1: uneven weight shift from one foot to the other.
  const sway = (Math.sin(t * 0.53 + st.phase * 1.31) * 0.68
             + Math.sin(t * 0.21 + st.phase * 2.17) * 0.32) * idle;
  v.figRZ += sway * (kind === 'n' ? 0.016 : 0.028);
  v.figRX += Math.sin(t * 0.39 + st.phase * 0.9) * 0.011 * idle;
  v.headRZ -= sway * 0.052;
  v.wArmRZ -= sway * 0.03;
  v.sArmRZ += sway * 0.034;
  if (rig.rider) v.riderRZ += sway * 0.02;

  // A brief, staggered fidget every ~18 seconds (idle #3).
  const g = Math.pow(Math.max(0, Math.sin(t * 0.34 + st.phase * 2.3)), 10) * idle;
  if (g > 0.0005) {
    if (kind === 'p') { v.wArmRX -= g * 0.17; v.headRX += g * 0.08; }
    else if (kind === 'r') { v.sArmRX -= g * 0.15; v.sArmRZ -= g * 0.06; }
    else if (kind === 'n') { v.riderRX += g * 0.09; v.headRX -= g * 0.14; v.figRX -= g * 0.018; }
    else if (kind === 'b') { v.figY += g * 0.028; v.wArmRZ += g * 0.2; v.headRZ += g * 0.06; }
    else if (kind === 'q') { v.wArmRZ += g * 0.14; v.headRZ += g * 0.07; }
    else { v.wArmRX -= g * 0.22; v.wArmRZ += g * 0.08; v.headRX += g * 0.07; }
  }

  // Selection reactions, scaled by rank and station.
  if (S > 0.001) {
    if (kind === 'p') {
      // Foot soldier snaps to attention and smartly presents his weapon.
      v.figRX -= 0.055 * S;
      v.figSY *= 1 + 0.018 * S;
      v.wArmRX -= 0.52 * S + 0.24 * F;
      v.sArmRX -= 0.16 * S;
      v.sArmRZ -= 0.08 * S;
      v.headRX += 0.18 * F - 0.05 * S;
    } else if (kind === 'r') {
      // Tower guard plants himself and raises shield and axe in a braced salute.
      v.figRX += 0.055 * S;
      v.figSY *= 1 + 0.012 * S;
      v.wArmRX -= 0.34 * S + 0.2 * F;
      v.wArmRZ += 0.1 * S;
      v.sArmRX -= 0.72 * S - 0.16 * F;
      v.sArmRZ -= 0.14 * S;
      v.headRX += 0.1 * S - 0.08 * F;
    } else if (kind === 'n') {
      // Warhorse paws the air and tosses its head; rider levels the lance.
      v.figRX -= 0.075 * S + 0.13 * F;
      v.figY += 0.045 * F;
      v.riderRX += 0.12 * S;
      v.wArmRX -= 0.5 * S + 0.34 * F;
      v.sArmRX -= 0.28 * S;
      v.headRX -= 0.16 * F;
      v.headRY += 0.08 * S;
    } else if (kind === 'b') {
      // Court buffoon takes a theatrical bow and twirls his fool's bauble.
      v.figRX += 0.05 * S + 0.15 * F;
      v.figRZ += 0.045 * S + 0.09 * F;
      v.figY += 0.075 * F;
      v.wArmRX -= 0.28 * S + 0.2 * F;
      v.wArmRZ += 0.2 * S + 0.55 * F;
      v.wArmRY += 0.35 * F;
      v.sArmRZ -= 0.12 * S;
      v.headRZ -= 0.08 * S - 0.14 * F;
    } else if (kind === 'q') {
      // Queen draws herself up and opens her arms in imperious command.
      v.figRX -= 0.045 * S;
      v.figSY *= 1 + 0.02 * S;
      v.figY += 0.015 * S;
      v.wArmRX -= 0.34 * S + 0.16 * F;
      v.wArmRZ += 0.26 * S + 0.34 * F;
      v.sArmRX -= 0.2 * S;
      v.sArmRZ -= 0.2 * S - 0.26 * F;
      v.headRX -= 0.13 * S + 0.08 * F;
    } else {
      // King rises with a slow, weighty benediction.
      v.figRX -= 0.03 * S;
      v.figSY *= 1 + 0.022 * S;
      v.figY += 0.014 * S;
      v.wArmRX -= 0.78 * S + 0.3 * F;
      v.wArmRZ += 0.18 * S;
      v.sArmRX -= 0.24 * S;
      v.headRX += 0.09 * F - 0.06 * S;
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

      if (isSelected && !st.wasSelected) st.flourishAge = 0;
      st.wasSelected = isSelected;
      st.selBlend += ((isSelected ? 1 : 0) - st.selBlend) * (1 - Math.exp(-dt * (isSelected ? 8 : 5)));
      st.busyFade += ((isBusy ? 1 : 0) - st.busyFade) * (1 - Math.exp(-dt * 8));
      if (isSelected) st.flourishAge += dt;
      const f = clamp01(st.flourishAge / 0.9);
      st.flourish = isSelected ? Math.sin(f * Math.PI) * Math.exp(-st.flourishAge * 0.75) : 0;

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
