import * as THREE from 'three';
import { BOARD_TOP } from './materials.js';

const clamp01 = v => Math.max(0, Math.min(1, v));
const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
const easeInCubic = t => t * t * t;
const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;
const EMPTY_MODELS = new Set();

export function createBattleSystem(parent, camera) {
  const fxGroup = new THREE.Group();
  fxGroup.name = 'battle-fx';
  parent.add(fxGroup);

  const effects = [];
  let active = null;
  let shake = 0;

  const sparkGeo = new THREE.BoxGeometry(0.055, 0.055, 0.055);
  const dustGeo = new THREE.SphereGeometry(1, 10, 8);
  const sparkMats = [0xffe9b0, 0xffc35a, 0xff8b3d, 0xfff7e2].map(
    color => new THREE.MeshBasicMaterial({ color, toneMapped: false })
  );

  const basicMat = (color, opts = {}) =>
    new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false, ...opts });

  function addEffect(mesh, life, update, onEnd) {
    fxGroup.add(mesh);
    effects.push({ mesh, age: 0, life, update, onEnd });
    return mesh;
  }

  function spawnSparks(pos, dir, count, upward = 1.5, tint = 0) {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(sparkGeo, sparkMats[(i + tint) % sparkMats.length]);
      mesh.position.copy(pos);
      mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      const s = 0.65 + Math.random() * 0.9;
      mesh.scale.setScalar(s);
      const spread = 1.6 + Math.random() * 2.1;
      const vel = new THREE.Vector3(
        dir.x * (0.8 + Math.random() * 1.8) + (Math.random() - 0.5) * spread,
        upward * (0.45 + Math.random() * 0.95),
        dir.z * (0.8 + Math.random() * 1.8) + (Math.random() - 0.5) * spread
      );
      const spin = new THREE.Vector3(Math.random() * 9 - 4.5, Math.random() * 9 - 4.5, Math.random() * 9 - 4.5);
      const life = 0.38 + Math.random() * 0.32;
      addEffect(
        mesh,
        life,
        (u, dt) => {
          vel.y -= 7.4 * dt;
          mesh.position.addScaledVector(vel, dt);
          mesh.rotation.x += spin.x * dt;
          mesh.rotation.y += spin.y * dt;
          mesh.rotation.z += spin.z * dt;
          if (mesh.position.y < BOARD_TOP + 0.03 && vel.y < 0) {
            mesh.position.y = BOARD_TOP + 0.03;
            vel.y *= -0.32;
            vel.x *= 0.7;
            vel.z *= 0.7;
          }
          mesh.scale.setScalar(s * (1 - easeInCubic(u)) * (1 + Math.sin(u * Math.PI) * 0.35));
        }
      );
    }
  }

  function spawnDust(pos, count = 7) {
    for (let i = 0; i < count; i++) {
      const mat = basicMat(0xd9cfbd, { opacity: 0.36, depthWrite: false });
      const mesh = new THREE.Mesh(dustGeo, mat);
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.6;
      const r = 0.14 + Math.random() * 0.25;
      mesh.position.set(pos.x + Math.cos(a) * r, BOARD_TOP + 0.08 + Math.random() * 0.12, pos.z + Math.sin(a) * r);
      mesh.scale.setScalar(0.11);
      const vel = new THREE.Vector3(Math.cos(a) * (0.35 + Math.random() * 0.45), 0.15 + Math.random() * 0.25, Math.sin(a) * (0.35 + Math.random() * 0.45));
      const life = 0.42 + Math.random() * 0.28;
      addEffect(
        mesh,
        life,
        (u, dt) => {
          mesh.position.addScaledVector(vel, dt);
          mesh.scale.setScalar(0.11 + easeOutCubic(u) * 0.3);
          mat.opacity = 0.36 * Math.pow(1 - u, 1.6);
        },
        () => mat.dispose()
      );
    }
  }

  function spawnClash(pos, dir, color = 'w') {
    const tint = color === 'w' ? 0 : 1;
    shake = 1;

    // Hot core flash
    const coreMat = basicMat(0xfff3d6, { opacity: 0.95, blending: THREE.AdditiveBlending });
    const core = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), coreMat);
    core.position.copy(pos);
    core.scale.setScalar(0.08);
    addEffect(
      core,
      0.24,
      u => {
        const s = 0.08 + easeOutCubic(u) * 0.62;
        core.scale.set(s * 1.35, s * 1.35, s * 0.7);
        core.quaternion.copy(camera.quaternion);
        coreMat.opacity = 0.95 * Math.pow(1 - u, 2);
      },
      () => {
        coreMat.dispose();
        core.geometry.dispose();
      }
    );

    // Camera-facing shock ring
    const shockMat = basicMat(tint === 0 ? 0xffe6a8 : 0xffbe7a, { opacity: 0.95, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const shock = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.6, 36), shockMat);
    shock.position.copy(pos);
    shock.quaternion.copy(camera.quaternion);
    shock.scale.setScalar(0.25);
    addEffect(
      shock,
      0.3,
      u => {
        shock.quaternion.copy(camera.quaternion);
        shock.scale.setScalar(0.25 + easeOutCubic(u) * 2.15);
        shockMat.opacity = 0.95 * Math.pow(1 - u, 1.5);
      },
      () => {
        shockMat.dispose();
        shock.geometry.dispose();
      }
    );

    // Sweeping slash arc
    const slashMat = basicMat(0xfff8ea, { opacity: 0.95, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const slash = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.032, 6, 26, Math.PI * 0.95), slashMat);
    slash.position.copy(pos).addScaledVector(dir, -0.08);
    const yaw = Math.atan2(dir.x, dir.z);
    slash.rotation.set(0.15, yaw, -1.9);
    addEffect(
      slash,
      0.26,
      (u, dt) => {
        slash.rotation.z += dt * 4.8;
        slash.scale.setScalar(0.55 + easeOutCubic(u) * 1.1);
        slashMat.opacity = 0.95 * Math.pow(1 - u, 1.2);
      },
      () => {
        slashMat.dispose();
        slash.geometry.dispose();
      }
    );

    // Expanding marble-dust ring on the board
    const groundMat = basicMat(0xe4d8c2, { opacity: 0.7, side: THREE.DoubleSide });
    const ground = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 36), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(pos.x, BOARD_TOP + 0.012, pos.z);
    ground.scale.setScalar(0.25);
    addEffect(
      ground,
      0.5,
      u => {
        ground.scale.setScalar(0.25 + easeOutCubic(u) * 2.5);
        groundMat.opacity = 0.7 * Math.pow(1 - u, 1.7);
      },
      () => {
        groundMat.dispose();
        ground.geometry.dispose();
      }
    );

    spawnSparks(pos.clone().addScaledVector(dir, -0.1), dir, 22, 1.65, tint);
    spawnDust(pos, 8);

    // A few heavy gold shards
    for (let i = 0; i < 5; i++) {
      const shardMat = basicMat(i === 0 ? 0xfff1c9 : 0xd0a056);
      const shard = new THREE.Mesh(new THREE.TetrahedronGeometry(0.075, 0), shardMat);
      shard.position.copy(pos);
      const vel = new THREE.Vector3(
        dir.x * (0.5 + Math.random()) + (Math.random() - 0.5) * 2.2,
        1.4 + Math.random() * 1.4,
        dir.z * (0.5 + Math.random()) + (Math.random() - 0.5) * 2.2
      );
      const rot = new THREE.Vector3(Math.random() * 9, Math.random() * 9, Math.random() * 9);
      addEffect(
        shard,
        0.62 + Math.random() * 0.2,
        (u, dt) => {
          vel.y -= 8.2 * dt;
          shard.position.addScaledVector(vel, dt);
          shard.rotation.x += rot.x * dt;
          shard.rotation.y += rot.y * dt;
          shard.rotation.z += rot.z * dt;
          shard.scale.setScalar(Math.max(0.01, (1 - easeInCubic(u)) * 1.2));
        },
        () => {
          shardMat.dispose();
          shard.geometry.dispose();
        }
      );
    }
  }

  function clearFx() {
    for (const e of effects) {
      fxGroup.remove(e.mesh);
      e.onEnd?.();
    }
    effects.length = 0;
    while (fxGroup.children.length) fxGroup.remove(fxGroup.children[0]);
  }

  function updateFx(dt) {
    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i];
      e.age += dt;
      const u = e.age / e.life;
      if (u >= 1) {
        fxGroup.remove(e.mesh);
        e.onEnd?.();
        effects.splice(i, 1);
      } else {
        e.update(u, dt);
      }
    }
  }

  function quietMove(model, from, to, meta = {}) {
    const fig = model.userData.figure;
    const wArm = model.userData.weaponArm;
    const sArm = model.userData.shieldArm;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const dist = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    const steps = Math.max(1, Math.min(3, Math.round(dist / 1.05)));
    const hop = model.userData.kind === 'n' ? 0.25 : 0.11;
    const duration = 320 + Math.min(dist, 4) * 34;
    active = {
      start: performance.now(),
      duration,
      models: new Set([model]),
      update(t) {
        const e = easeInOutCubic(t);
        model.position.lerpVectors(from, to, e);
        const lift = Math.abs(Math.sin(t * Math.PI * steps));
        model.position.y = BOARD_TOP + lift * hop * (1 - t * 0.35);
        model.rotation.y = yaw * Math.sin(t * Math.PI) * 0.75;
        fig.rotation.x = 0.1 * Math.sin(t * Math.PI);
        wArm.rotation.x = -0.16 * Math.sin(t * Math.PI);
        sArm.rotation.x = -0.22 * Math.sin(t * Math.PI);
      },
      done() {
        model.position.copy(to);
        model.position.y = BOARD_TOP;
        model.rotation.y = 0;
        fig.rotation.x = 0;
        wArm.rotation.x = 0;
        sArm.rotation.x = 0;
        meta.onDone?.();
      },
    };
  }

  function captureMove(attacker, victim, from, to, meta = {}) {
    const dir = to.clone().sub(from);
    dir.y = 0;
    dir.normalize();
    const lunge = to.clone().addScaledVector(dir, -0.585);
    lunge.y = BOARD_TOP;
    const attackYaw = Math.atan2(dir.x, dir.z);
    const fig = attacker.userData.figure;
    const wArm = attacker.userData.weaponArm;
    const sArm = attacker.userData.shieldArm;
    const vFig = victim.userData.figure;
    const vWArm = victim.userData.weaponArm;
    const vSArm = victim.userData.shieldArm;
    const fallAxis = new THREE.Vector3(dir.z, 0, -dir.x).normalize();
    const vStart = victim.position.clone();
    const impactPos = vStart.clone().add(new THREE.Vector3(0, 0.84, 0)).addScaledVector(dir, -0.1);
    const TW = 0.24;
    const TH = 0.52;
    const TF = 0.86;
    let impacted = false;
    const isHeavy = attacker.userData.kind === 'r' || attacker.userData.kind === 'k';
    const windup = isHeavy ? -0.9 : -0.72;
    const strike = isHeavy ? 1.2 : 1.06;
    const duration = 1180;

    active = {
      start: performance.now(),
      duration,
      models: new Set([attacker, victim]),
      update(t) {
        // Attacker turns to face the defender, charges, strikes, then reforms
        let yaw;
        if (t < TW) yaw = attackYaw * easeInOutCubic(t / TW);
        else if (t < TF) yaw = attackYaw;
        else yaw = attackYaw * (1 - easeInOutCubic((t - TF) / (1 - TF)));
        attacker.rotation.y = yaw;

        if (t < TW) {
          const u = t / TW;
          attacker.position.copy(from);
          attacker.position.y = BOARD_TOP + Math.sin(u * Math.PI * 0.5) * 0.055;
          fig.rotation.x = -0.16 * easeOutCubic(u);
          wArm.rotation.x = windup * easeOutCubic(u);
          sArm.rotation.x = -0.3 * u;
        } else if (t < TH) {
          const u = (t - TW) / (TH - TW);
          const e = easeInOutCubic(u);
          attacker.position.lerpVectors(from, lunge, e);
          attacker.position.y = BOARD_TOP + Math.sin(u * Math.PI) * 0.23;
          fig.rotation.x = lerp(-0.16, 0.27, easeInCubic(u));
          wArm.rotation.x = lerp(windup, strike, easeInCubic(u));
          sArm.rotation.x = lerp(-0.3, -0.5, u);
        } else if (t < TF) {
          const u = (t - TH) / (TF - TH);
          const e = easeOutCubic(u);
          attacker.position.lerpVectors(lunge, to, e);
          attacker.position.y = BOARD_TOP + Math.sin(u * Math.PI) * 0.065;
          fig.rotation.x = lerp(0.27, 0, easeInOutCubic(u));
          wArm.rotation.x = lerp(strike, 0.04, easeInOutCubic(u));
          sArm.rotation.x = lerp(-0.5, 0, u);
        } else {
          const u = (t - TF) / (1 - TF);
          attacker.position.copy(to);
          attacker.position.y = BOARD_TOP;
          fig.rotation.x = 0;
          wArm.rotation.x = 0.04 * (1 - u);
          sArm.rotation.x = 0;
        }

        // Defender braces with shield/arm, takes the hit, topples, then falls away
        if (t > 0.17 && t < TH) {
          const u = clamp01((t - 0.17) / (TH - 0.17));
          const raise = easeOutCubic(u);
          vSArm.rotation.x = -0.95 * raise;
          vFig.rotation.x = -0.065 * raise;
          vFig.position.z = -0.035 * raise;
        }
        if (t >= TH) {
          if (!impacted) {
            impacted = true;
            spawnClash(impactPos, dir, attacker.userData.color || meta.attackerColor || 'w');
            meta.onImpact?.();
          }
          const u = clamp01((t - TH) / (TF - TH));
          const fall = 1.38 * easeInCubic(u);
          vFig.quaternion.setFromAxisAngle(fallAxis, fall);
          victim.position.copy(vStart).addScaledVector(dir, 0.22 * easeOutCubic(u));
          victim.position.y = BOARD_TOP + Math.sin(Math.min(1, u * 2.2) * Math.PI) * 0.075;
          vWArm.rotation.x = -0.65 * u;
          vSArm.rotation.x = -1.15 * u;
          vWArm.rotation.z = 0.4 * u;
          vSArm.rotation.z += -0.35 * u * 0.15;
          if (u > 0.74) {
            const s = clamp01((u - 0.74) / 0.26);
            const shrink = easeInCubic(s);
            victim.scale.setScalar(Math.max(0.001, 1 - shrink * 0.94));
            victim.position.y = BOARD_TOP - shrink * 0.12;
          }
        }
      },
      done() {
        attacker.position.copy(to);
        attacker.position.y = BOARD_TOP;
        attacker.rotation.y = 0;
        fig.rotation.x = 0;
        wArm.rotation.x = 0;
        sArm.rotation.x = 0;
        victim.removeFromParent();
        meta.onDone?.();
      },
    };
  }

  function promoteBurst(pos) {
    const center = pos.clone().add(new THREE.Vector3(0, 0.65, 0));
    const haloMat = basicMat(0xffe7a8, { opacity: 0.85, blending: THREE.AdditiveBlending });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.026, 6, 32), haloMat);
    halo.position.copy(center);
    halo.rotation.x = Math.PI / 2;
    addEffect(
      halo,
      0.6,
      u => {
        halo.position.y = center.y + u * 0.75;
        halo.scale.setScalar(0.5 + u * 1.3);
        halo.rotation.z += 0.04;
        haloMat.opacity = 0.85 * (1 - u);
      },
      () => {
        haloMat.dispose();
        halo.geometry.dispose();
      }
    );
    spawnSparks(center, { x: 0, z: 0 }, 20, 2.5, 0);
  }

  function update(now, dt) {
    if (active) {
      const t = Math.min(1, (now - active.start) / active.duration);
      active.update(t, now);
      if (t >= 1) {
        const finished = active;
        active = null;
        finished.done();
      }
    }
    updateFx(dt);
    shake = Math.max(0, shake - dt * 4.6);
  }

  return {
    quietMove,
    captureMove,
    promoteBurst,
    update,
    cancel() {
      active = null;
      shake = 0;
      clearFx();
    },
    isBusy: () => active !== null,
    activeModels: () => active?.models || EMPTY_MODELS,
    getShake: () => shake,
  };
}
