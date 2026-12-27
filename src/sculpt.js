import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, TEX, add } from './materials.js';

// ---------------------------------------------------------------------------
// Deterministic noise and spline sampling
// ---------------------------------------------------------------------------
export function prng(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cr(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

function sample(arr, u) {
  const n = arr.length;
  if (n === 1) return arr[0];
  const s = Math.max(0, Math.min(n - 1.00001, u * (n - 1)));
  const i = Math.floor(s), t = s - i;
  return cr(arr[Math.max(0, i - 1)], arr[i], arr[Math.min(n - 1, i + 1)], arr[Math.min(n - 1, i + 2)], t);
}

function buildIndex(rings, radial, closedTheta, flip = false) {
  const idx = [];
  const cols = radial + (closedTheta ? 0 : 1);
  for (let j = 0; j < rings - 1; j++) {
    for (let i = 0; i < radial; i++) {
      const i2 = closedTheta ? (i + 1) % radial : i + 1;
      const a = j * cols + i, b = j * cols + i2;
      const c = (j + 1) * cols + i2, d = (j + 1) * cols + i;
      if (flip) idx.push(a, c, b, a, d, c);
      else idx.push(a, b, c, a, c, d);
    }
  }
  return idx;
}

function finishGeo(positions, uvs, index, cap = false, closedTheta = true) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(index);
  if (cap && closedTheta) {
    // Close the open ends with flat fans using separate vertices for clean normals
    const vCount = positions.length / 3;
    const p = [...positions], u = [...uvs], idx = [...index];
    const ringVerts = (ringIdx) => {
      const out = [];
      for (let i = 0; i < vCount; i++) {
        // positions are laid out ring by ring; caller supplies capRings via closure? no-op
      }
      return out;
    };
    void ringVerts;
    void ringIdx;
  }
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// Sculpted loft along Y: bodies, heads, skirts, boots, armour shells
// sections: [{ y, rx, rz, ox=0, oz=0 }] from bottom to top
// opts: { radial, subdiv, folds, foldFreq, foldPhase, hem(theta), arc:[start,end],
//         mod(theta,u,rx,rz), uvScale }
// ---------------------------------------------------------------------------
export function loftY(sections, opts = {}) {
  const {
    radial = 20, subdiv = 2, folds = 0, foldFreq = 7, foldPhase = 0,
    hem = null, arc = null, mod = null, uvScale = 2,
  } = opts;
  const R = Math.min(radial, 14), S = Math.min(subdiv, 2);
  const closed = !arc;
  const a0 = arc ? arc[0] : 0;
  const a1 = arc ? arc[1] : Math.PI * 2;
  const cols = R + (closed ? 0 : 1);
  const rings = (sections.length - 1) * S + 1;
  const ys = sections.map(s => s.y);
  const rxs = sections.map(s => s.rx);
  const rzs = sections.map(s => s.rz);
  const oxs = sections.map(s => s.ox || 0);
  const ozs = sections.map(s => s.oz || 0);
  const pos = [], uv = [];

  for (let j = 0; j < rings; j++) {
    const u = j / (rings - 1);
    const y = sample(ys, u);
    const rx = Math.max(0.0005, sample(rxs, u));
    const rz = Math.max(0.0005, sample(rzs, u));
    const ox = sample(oxs, u);
    const oz = sample(ozs, u);
    for (let i = 0; i < cols; i++) {
      const v = i / R;
      const th = a0 + (a1 - a0) * v;
      const fold = folds ? folds * Math.sin(foldFreq * th + foldPhase + u * 1.4) * (0.35 + 0.65 * u) : 0;
      let rr = 1 + fold;
      let px = Math.sin(th) * (rx * rr);
      let pz = Math.cos(th) * (rz * rr);
      let py = y + (hem ? hem(th, u) * (1 - u) : 0);
      if (mod) {
        const m = mod(th, u, px, pz, py);
        px = m[0]; pz = m[1]; py = m[2];
      }
      pos.push(ox + px, py, oz + pz);
      uv.push(v * uvScale, u * uvScale);
    }
  }
  const geo = finishGeo(pos, uv, buildIndex(rings, R, closed), false, closed);
  return geo;
}

// ---------------------------------------------------------------------------
// Sculpted loft along Z: horse torso, chest, croup
// sections: [{ z, rx, ry, oy=0, ox=0 }] from rear (-z) to front (+z)
// ---------------------------------------------------------------------------
export function loftZ(sections, opts = {}) {
  const { radial = 28, subdiv = 4, folds = 0, foldFreq = 6, uvScale = 2 } = opts;
  const rings = (sections.length - 1) * subdiv + 1;
  const zs = sections.map(s => s.z);
  const rxs = sections.map(s => s.rx);
  const rys = sections.map(s => s.ry);
  const oys = sections.map(s => s.oy || 0);
  const oxs = sections.map(s => s.ox || 0);
  const pos = [], uv = [];
  for (let j = 0; j < rings; j++) {
    const u = j / (rings - 1);
    const z = sample(zs, u);
    const rx = Math.max(0.0005, sample(rxs, u));
    const ry = Math.max(0.0005, sample(rys, u));
    const oy = sample(oys, u);
    const ox = sample(oxs, u);
    for (let i = 0; i < radial; i++) {
      const v = i / radial;
      const th = v * Math.PI * 2;
      const fold = folds ? 1 + folds * Math.sin(foldFreq * th + u * 3) : 1;
      pos.push(ox + Math.sin(th) * rx * fold, oy + Math.cos(th) * ry * fold, z);
      uv.push(v * uvScale, u * uvScale);
    }
  }
  return finishGeo(pos, uv, buildIndex(rings, radial, true, true), false, true);
}

// ---------------------------------------------------------------------------
// Continuous tapered tube along a 3D spine: arms, legs, fingers, hair, tails,
// horse neck and limbs. radii: number or array of numbers / { rx, ry }.
// ---------------------------------------------------------------------------
export function tube(points, radii, opts = {}) {
  const {
    radial = 10, steps = 12, wrinkle = 0, wrinkleFreq = 22,
    capStart = true, capEnd = true, uvScale = 2,
  } = opts;
  const R = Math.min(radial, 7), N = Math.min(steps, 6);
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.45);
  const rArr = Array.isArray(radii) ? radii : [radii, radii];
  const rxAt = (u) => sample(rArr.map(r => typeof r === 'number' ? r : r.rx), u);
  const ryAt = (u) => sample(rArr.map(r => typeof r === 'number' ? r : (r.ry ?? r.rx)), u);

  const pos = [], uv = [];
  const frames = [];
  let ref = new THREE.Vector3(0, 0, 1);
  for (let j = 0; j <= N; j++) {
    const u = j / N;
    const center = curve.getPoint(u);
    const tangent = curve.getTangent(u).normalize();
    if (Math.abs(tangent.dot(ref)) > 0.96) ref = new THREE.Vector3(1, 0, 0);
    const axisU = new THREE.Vector3().crossVectors(tangent, ref).normalize();
    const axisV = new THREE.Vector3().crossVectors(axisU, tangent).normalize();
    ref = axisV.clone();
    frames.push({ center, axisU, axisV });
    const rx = Math.max(0.0005, rxAt(u));
    const ry = Math.max(0.0005, ryAt(u));
    const w = wrinkle ? 1 + wrinkle * Math.sin(u * wrinkleFreq) : 1;
    for (let i = 0; i < R; i++) {
      const th = (i / R) * Math.PI * 2;
      const p = center.clone()
        .addScaledVector(axisU, Math.sin(th) * rx * w)
        .addScaledVector(axisV, Math.cos(th) * ry * w);
      pos.push(p.x, p.y, p.z);
      uv.push((i / R) * uvScale, u * uvScale);
    }
  }
  const idx = buildIndex(N + 1, R, true);
  // End caps as triangle fans with duplicated rim vertices for flat normals
  const addCap = (ringIdx, flip) => {
    const c = frames[ringIdx].center;
    const ci = pos.length / 3;
    pos.push(c.x, c.y, c.z);
    uv.push(0.5, 0.5);
    for (let i = 0; i < R; i++) {
      const a = ringIdx * R + i;
      const b = ringIdx * R + ((i + 1) % R);
      if (flip) idx.push(ci, b, a); else idx.push(ci, a, b);
    }
  };
  if (capStart) addCap(0, true);
  if (capEnd) addCap(N, false);
  return finishGeo(pos, uv, idx, false, true);
}

// ---------------------------------------------------------------------------
// Sculpted arm with a real hand and fingers gripping the weapon at ARM_GRIP.
// Shoulder pivot stays at (0,0,0) and hand stays at ARM_GRIP so combat
// animation and all weapons continue to line up.
// ---------------------------------------------------------------------------
export const ARM_GRIP = { x: 0.075, y: -0.375, z: 0.15 };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function makeArm(P, side, opts = {}) {
  const arm = new THREE.Group();
  const r = opts.armR ?? 0.05;
  const upper = opts.upperMat ?? P.armor;
  const fore = opts.foreMat ?? upper;
  const hand = opts.handMat ?? P.leather;
  const fabric = !!opts.fabric;
  if (opts.shoulder !== false) {
    add(arm, tube([
      V(-side * 0.01, 0.03, 0), V(side * 0.01, -0.025, 0.005), V(side * 0.022, -0.09, 0.012),
    ], [r * 1.18, r * 1.22, r * 0.96], { radial: 14, steps: 7, wrinkle: fabric ? 0.04 : 0 }),
      opts.shoulderMat ?? upper);
  }
  const p0 = V(side * 0.018, -0.07, 0.008);
  const p1 = V(side * 0.032, -0.188, 0.03);
  const p2 = V(side * 0.038, -0.222, 0.044);
  const p3 = V(side * 0.056, -0.295, 0.098);
  const p4 = V(side * 0.069, -0.344, 0.14);
  add(arm, tube([p0, p1, p2], [r * 1.02, r * 0.9, r * 0.82], {
    radial: 14, steps: 10, wrinkle: fabric ? 0.038 : 0.012, wrinkleFreq: 26,
  }), upper);
  if (opts.elbow !== false && !fabric) {
    add(arm, tube([
      V(side * 0.032, -0.178, 0.026), V(side * 0.038, -0.222, 0.046), V(side * 0.046, -0.25, 0.06),
    ], [r * 0.96, r * 1.0, r * 0.86], { radial: 12, steps: 6 }),
      opts.elbowMat ?? P.armorDark);
  }
  add(arm, tube([p2, p3, p4], [r * 0.84, r * 0.72, r * 0.6], {
    radial: 14, steps: 10, wrinkle: fabric ? 0.035 : 0.01, wrinkleFreq: 30,
  }), fore);
  if (opts.cuff) {
    add(arm, tube([V(side * 0.062, -0.318, 0.118), V(side * 0.071, -0.348, 0.145)],
      [r * 0.78, r * 0.7], { radial: 14, steps: 4 }), opts.cuffMat ?? P.metal);
  }

  // Palm and individually sculpted fingers curling around the grip
  const gx = ARM_GRIP.x, gy = ARM_GRIP.y, gz = ARM_GRIP.z;
  add(arm, tube([
    V(side * 0.07, -0.344, 0.14), V(gx - side * 0.008, gy + 0.004, gz - 0.01),
    V(gx + side * 0.004, gy - 0.022, gz + 0.008),
  ], [{ rx: 0.034, ry: 0.028 }, { rx: 0.038, ry: 0.026 }, { rx: 0.032, ry: 0.022 }],
    { radial: 12, steps: 6 }), hand);
  for (let i = 0; i < 4; i++) {
    const fy = gy + 0.022 - i * 0.016;
    const fx = gx + side * (0.026 - i * 0.004);
    add(arm, tube([
      V(fx, fy, gz - 0.018),
      V(fx + side * 0.006, fy - 0.01, gz + 0.02),
      V(fx + side * 0.002, fy - 0.032, gz + 0.03),
    ], [0.0095, 0.0085, 0.006], { radial: 8, steps: 6 }), hand);
  }
  add(arm, tube([
    V(gx - side * 0.028, gy + 0.028, gz - 0.008),
    V(gx - side * 0.018, gy + 0.012, gz + 0.026),
    V(gx - side * 0.004, gy - 0.004, gz + 0.03),
  ], [0.011, 0.0095, 0.007], { radial: 8, steps: 6 }), hand);
  return arm;
}

// ---------------------------------------------------------------------------
// Merge all meshes inside a group by material for low draw-call counts.
// `keep` groups stay as separate animated pivots and are batched recursively.
// ---------------------------------------------------------------------------
function normalizedGeo(geo, matrix) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  }
  g.applyMatrix4(matrix);
  return g;
}

export function batchGroup(root, keep = [], track = null, ownSet = null) {
  const keepSet = new Set(keep);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  root.updateMatrixWorld(true);
  const buckets = new Map();
  const sources = [];

  function collect(node, parentMatrix, insideKeep) {
    for (const child of [...node.children]) {
      if (!insideKeep && keepSet.has(child)) {
        batchGroup(child, [], track, ownSet);
        continue;
      }
      child.updateMatrix();
      const m = new THREE.Matrix4().multiplyMatrices(parentMatrix, child.matrix);
      if (child.isMesh) {
        let list = buckets.get(child.material);
        if (!list) { list = []; buckets.set(child.material, list); }
        list.push(normalizedGeo(child.geometry, m));
        sources.push(child);
      } else {
        collect(child, m, insideKeep);
      }
    }
  }
  collect(root, new THREE.Matrix4(), false);

  for (const src of sources) {
    src.removeFromParent();
    if (ownSet && ownSet.has(src.geometry)) {
      src.geometry.dispose();
      ownSet.delete(src.geometry);
    }
  }
  for (const [mat, geos] of buckets) {
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    if (track) track.push(merged);
  }
  return root;
}

// ---------------------------------------------------------------------------
// Painted heraldry on canvas — replaces toy-like applique boxes
// ---------------------------------------------------------------------------
const heraldryCache = new Map();
export function heraldryTexture(kind, bg, fg, accent = 0xffffff) {
  const key = `${kind}:${bg}:${fg}:${accent}`;
  if (heraldryCache.has(key)) return heraldryCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const rand = prng(kind * 97 + bg + fg);
  ctx.fillStyle = `#${bg.toString(16).padStart(6, '0')}`;
  ctx.fillRect(0, 0, 256, 256);
  // Woven base grain
  for (let y = 0; y < 256; y += 3) {
    for (let x = 0; x < 256; x += 3) {
      ctx.fillStyle = ((x + y) / 3) & 1 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.05)';
      ctx.fillRect(x, y, 3, 3);
    }
  }
  const F = `#${fg.toString(16).padStart(6, '0')}`;
  const A = `#${accent.toString(16).padStart(6, '0')}`;
  ctx.save();
  ctx.translate(128, 128);
  ctx.fillStyle = F;
  ctx.strokeStyle = F;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  switch (kind % 8) {
    case 0: // cross patonce
      ctx.fillRect(-19, -96, 38, 192);
      ctx.fillRect(-88, -19, 176, 38);
      ctx.fillStyle = A;
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
      break;
    case 1: // chevron with three studs
      ctx.lineWidth = 26;
      ctx.beginPath(); ctx.moveTo(-84, 40); ctx.lineTo(0, -56); ctx.lineTo(84, 40); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -56, 12, 0, Math.PI * 2); ctx.fill();
      for (const x of [-46, 0, 46]) {
        ctx.fillStyle = A;
        ctx.beginPath(); ctx.arc(x, x === 0 ? 30 : 62, 9, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case 2: // saltire
      ctx.lineWidth = 28;
      ctx.beginPath(); ctx.moveTo(-80, -80); ctx.lineTo(80, 80); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(80, -80); ctx.lineTo(-80, 80); ctx.stroke();
      ctx.fillStyle = A;
      ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
      break;
    case 3: // crowned lion-ish rampant silhouette
      ctx.beginPath();
      ctx.moveTo(-22, 78); ctx.quadraticCurveTo(-52, 46, -30, 8);
      ctx.quadraticCurveTo(-54, -16, -24, -42);
      ctx.lineTo(-38, -72); ctx.lineTo(-12, -60); ctx.lineTo(6, -84);
      ctx.lineTo(22, -56); ctx.lineTo(54, -68); ctx.lineTo(40, -34);
      ctx.quadraticCurveTo(66, -4, 34, 22);
      ctx.lineTo(58, 56); ctx.lineTo(30, 52); ctx.lineTo(18, 84);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = A;
      ctx.beginPath(); ctx.arc(6, -54, 5, 0, Math.PI * 2); ctx.fill();
      break;
    case 4: // fleur-de-lis
      ctx.beginPath();
      ctx.moveTo(0, -92); ctx.quadraticCurveTo(28, -50, 18, -20);
      ctx.quadraticCurveTo(56, -44, 70, -12); ctx.quadraticCurveTo(72, 24, 28, 22);
      ctx.lineTo(26, 62); ctx.quadraticCurveTo(0, 84, -26, 62);
      ctx.lineTo(-28, 22); ctx.quadraticCurveTo(-72, 24, -70, -12);
      ctx.quadraticCurveTo(-56, -44, -18, -20); ctx.quadraticCurveTo(-28, -50, 0, -92);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = A; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(-42, 12); ctx.lineTo(42, 12); ctx.stroke();
      break;
    case 5: // three vertical bars with a roundel
      for (const x of [-62, 0, 62]) ctx.fillRect(x - 15, -86, 30, 172);
      ctx.fillStyle = A;
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
      break;
    case 6: // tower / gate
      ctx.fillRect(-48, -28, 96, 112);
      for (const x of [-48, -12, 24]) ctx.fillRect(x, -72, 24, 48);
      ctx.fillStyle = A;
      ctx.beginPath(); ctx.arc(0, 36, 22, Math.PI, 0); ctx.lineTo(22, 84); ctx.lineTo(-22, 84); ctx.fill();
      break;
    default: // six-pointed rose
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath(); ctx.ellipse(Math.cos(a) * 34, Math.sin(a) * 34, 22, 36, a, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = A;
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Paint wear: chipped pigment and brush texture
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(22,18,14,.11)' : 'rgba(255,248,232,.09)';
    ctx.fillRect(rand() * 256, rand() * 256, 1 + rand() * 7, 1 + rand() * 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  heraldryCache.set(key, tex);
  return tex;
}

export function heraldryMat(kind, bgHex, fgHex, accentHex, worn = false) {
  return new THREE.MeshStandardMaterial({
    map: heraldryTexture(kind, bgHex, fgHex, accentHex),
    bumpMap: TEX.cloth,
    bumpScale: worn ? 0.022 : 0.014,
    roughness: worn ? 0.94 : 0.86,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
}
