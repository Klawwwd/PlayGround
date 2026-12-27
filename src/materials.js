import * as THREE from 'three';

export const BOARD_TOP = 0.06;
export const SQUARE = 1.08;
export const squareX = c => (c - 3.5) * SQUARE;
export const squareZ = r => (r - 3.5) * SQUARE;

export const PIECE_NAMES = {
  p: 'Foot Soldier',
  r: 'Tower Guard',
  n: 'Cavalry',
  b: 'Buffoon',
  q: 'Queen',
  k: 'King',
};

const geoCache = new Map();
function cached(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

// Cap tessellation: at board scale these silhouettes read smoothly with
// smooth normals, while keeping the 32 sculpted figures fast to render.
export const G = {
  sphere: (r, w = 9, h = 6) => {
    w = Math.min(w, 9); h = Math.min(h, 6);
    return cached(`sp:${r}:${w}:${h}`, () => new THREE.SphereGeometry(r, w, h));
  },
  dome: (r, w = 10, h = 5) => {
    w = Math.min(w, 10); h = Math.min(h, 5);
    return cached(`dome:${r}:${w}:${h}`, () => new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, Math.PI * 0.5));
  },
  cyl: (rt, rb, h, seg = 10) => {
    seg = Math.min(seg, 12);
    return cached(`cy:${rt}:${rb}:${h}:${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
  },
  cone: (r, h, seg = 8) => {
    seg = Math.min(seg, 8);
    return cached(`co:${r}:${h}:${seg}`, () => new THREE.ConeGeometry(r, h, seg));
  },
  box: (w, h, d) => cached(`bo:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d)),
  cap: (r, len, cs = 3, rs = 6) => {
    cs = Math.min(cs, 3); rs = Math.min(rs, 6);
    return cached(`ca:${r}:${len}:${cs}:${rs}`, () => new THREE.CapsuleGeometry(r, len, cs, rs));
  },
  torus: (r, tube, rs = 5, ts = 12, arc = Math.PI * 2) => {
    rs = Math.min(rs, 5); ts = Math.min(ts, 14);
    return cached(`to:${r}:${tube}:${rs}:${ts}:${arc}`, () => new THREE.TorusGeometry(r, tube, rs, ts, arc));
  },
};

export function add(parent, geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// ---------------------------------------------------------------------------
// Procedural grayscale surface maps. Near-white maps multiply the material
// colour, so one texture serves every dye, metal and coat in the court.
// ---------------------------------------------------------------------------
function rng(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')];
}

function toTexture(canvas, isColor = true, repeat = 2) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildClothMap(size = 256) {
  const [c, ctx] = makeCanvas(size);
  const rand = rng(101);
  ctx.fillStyle = '#e4e2dc';
  ctx.fillRect(0, 0, size, size);
  // Woven warp and weft threads
  for (let y = 0; y < size; y += 3) {
    for (let x = 0; x < size; x += 3) {
      const over = ((x / 3 + y / 3) & 1) === 0;
      const v = Math.round((over ? 226 : 199) + (rand() - 0.5) * 26);
      ctx.fillStyle = `rgb(${v},${v},${v - 2})`;
      ctx.fillRect(x, y, 3, 3);
    }
  }
  // Irregular slubs and dye mottling
  for (let i = 0; i < 90; i++) {
    const x = rand() * size, y = rand() * size;
    const w = 4 + rand() * 26, h = 1 + rand() * 2.4;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,.13)' : 'rgba(85,82,76,.11)';
    ctx.fillRect(x, y, w, h);
  }
  for (let i = 0; i < 26; i++) {
    const g = ctx.createRadialGradient(rand() * size, rand() * size, 2, rand() * size, rand() * size, 28);
    g.addColorStop(0, 'rgba(70,66,60,.07)');
    g.addColorStop(1, 'rgba(70,66,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  return toTexture(c, true, 3);
}

function buildMetalMap(size = 256) {
  const [c, ctx] = makeCanvas(size);
  const rand = rng(202);
  ctx.fillStyle = '#e5e4e0';
  ctx.fillRect(0, 0, size, size);
  // Hammered dimples
  for (let i = 0; i < 380; i++) {
    const x = rand() * size, y = rand() * size, r = 3 + rand() * 9;
    const g = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,.22)');
    g.addColorStop(0.65, 'rgba(120,118,112,.10)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fine polishing / battle scratches
  for (let i = 0; i < 140; i++) {
    const x = rand() * size, y = rand() * size;
    const len = 12 + rand() * 70;
    const a = (rand() - 0.5) * 0.45 + (rand() < 0.5 ? 0 : Math.PI / 2);
    ctx.strokeStyle = rand() < 0.5 ? 'rgba(255,255,255,.20)' : 'rgba(70,68,64,.16)';
    ctx.lineWidth = 0.5 + rand() * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  // Patina blotches
  for (let i = 0; i < 22; i++) {
    const x = rand() * size, y = rand() * size, r = 8 + rand() * 24;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, 'rgba(84,80,72,.12)');
    g.addColorStop(1, 'rgba(84,80,72,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return toTexture(c, true, 2);
}

function buildLeatherMap(size = 256) {
  const [c, ctx] = makeCanvas(size);
  const rand = rng(303);
  ctx.fillStyle = '#dcd8d0';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1400; i++) {
    const x = rand() * size, y = rand() * size, r = 1.2 + rand() * 3.2;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,.16)' : 'rgba(64,58,50,.14)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.6 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 36; i++) {
    const x = rand() * size, y = rand() * size;
    ctx.strokeStyle = 'rgba(62,54,44,.16)';
    ctx.lineWidth = 0.8 + rand();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 18, y + 10, x + 34 + rand() * 30, y + (rand() - 0.5) * 20);
    ctx.stroke();
  }
  return toTexture(c, true, 2);
}

function buildMailMap(size = 256) {
  const [c, ctx] = makeCanvas(size);
  const rand = rng(404);
  ctx.fillStyle = '#8a8781';
  ctx.fillRect(0, 0, size, size);
  const step = 12;
  for (let row = -1; row * step < size + step; row++) {
    for (let col = -1; col * step < size + step; col++) {
      const x = col * step + (row & 1 ? step / 2 : 0);
      const y = row * step * 0.78;
      ctx.strokeStyle = `rgba(245,244,238,${0.62 + rand() * 0.28})`;
      ctx.lineWidth = 3.1;
      ctx.beginPath();
      ctx.arc(x, y, 4.6, Math.PI * 0.12, Math.PI * 0.88);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(40,38,35,.62)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(x, y + 0.8, 4.6, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
  }
  return toTexture(c, true, 3);
}

function buildWoodMap(size = 256) {
  const [c, ctx] = makeCanvas(size);
  const rand = rng(505);
  ctx.fillStyle = '#d8d3c8';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 120; i++) {
    const x = rand() * size;
    ctx.strokeStyle = rand() < 0.5 ? 'rgba(72,56,40,.18)' : 'rgba(255,252,244,.16)';
    ctx.lineWidth = 0.6 + rand() * 2.4;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    for (let y = 0; y <= size; y += 32) {
      ctx.lineTo(x + Math.sin(y * 0.025 + i) * (2 + rand() * 3), y);
    }
    ctx.stroke();
  }
  for (let k = 0; k < 3; k++) {
    const x = rand() * size, y = rand() * size;
    for (let r = 3; r < 18; r += 3) {
      ctx.strokeStyle = 'rgba(68,52,36,.14)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.6, r, 0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  return toTexture(c, true, 2);
}

function buildSkinMap(size = 256) {
  const [c, ctx] = makeCanvas(size);
  const rand = rng(606);
  ctx.fillStyle = '#f2eee9';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 65; i++) {
    const x = rand() * size, y = rand() * size, r = 8 + rand() * 26;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rand() < 0.5 ? 'rgba(180,120,100,.07)' : 'rgba(255,246,236,.10)');
    g.addColorStop(1, 'rgba(180,120,100,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(120,90,75,.06)' : 'rgba(255,255,255,.06)';
    ctx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
  }
  return toTexture(c, true, 2);
}

function buildHorseMap(size = 256) {
  const [c, ctx] = makeCanvas(size);
  const rand = rng(707);
  ctx.fillStyle = '#e8e5df';
  ctx.fillRect(0, 0, size, size);
  // Soft dappling
  for (let i = 0; i < 40; i++) {
    const x = rand() * size, y = rand() * size, r = 10 + rand() * 24;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(80,72,62,.10)');
    g.addColorStop(1, 'rgba(80,72,62,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Short directional coat hairs
  for (let i = 0; i < 2600; i++) {
    const x = rand() * size, y = rand() * size;
    ctx.strokeStyle = rand() < 0.5 ? 'rgba(255,252,245,.12)' : 'rgba(65,56,46,.12)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 2, y + 4 + rand() * 4);
    ctx.stroke();
  }
  return toTexture(c, true, 2);
}

function buildStoneMap(size = 256) {
  const [c, ctx] = makeCanvas(size);
  const rand = rng(808);
  ctx.fillStyle = '#dedbd4';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 900; i++) {
    const x = rand() * size, y = rand() * size, r = 0.8 + rand() * 3.5;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,.13)' : 'rgba(60,56,50,.13)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTexture(c, true, 2);
}

export const TEX = {
  cloth: typeof document !== 'undefined' ? buildClothMap() : null,
  metal: typeof document !== 'undefined' ? buildMetalMap() : null,
  leather: typeof document !== 'undefined' ? buildLeatherMap() : null,
  mail: typeof document !== 'undefined' ? buildMailMap() : null,
  wood: typeof document !== 'undefined' ? buildWoodMap() : null,
  skin: typeof document !== 'undefined' ? buildSkinMap() : null,
  horse: typeof document !== 'undefined' ? buildHorseMap() : null,
  stone: typeof document !== 'undefined' ? buildStoneMap() : null,
};

const std = (color, roughness = 0.6, metalness = 0, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

const textured = (color, roughness, metalness, tex, bump = 0.014, extra = {}) =>
  std(color, roughness, metalness, {
    map: TEX[tex], bumpMap: TEX[tex], bumpScale: bump,
    envMapIntensity: metalness > 0.3 ? 1.05 : 0.55,
    ...extra,
  });

export const MAT = {
  eye: std(0x120e0b, 0.28, 0),
  mouth: std(0x6f3029, 0.7, 0),
  gold: textured(0x9f7d47, 0.38, 0.8, 'metal', 0.01),
  lightSq: std(0xa99f8c, 0.6, 0.02),
  darkSq: std(0x2b2924, 0.58, 0.04),
  table: std(0x0f0e0c, 0.9, 0.03),
  plinth: textured(0x211d19, 0.72, 0.08, 'stone', 0.014),
  plinthTrim: textured(0x7e6138, 0.42, 0.68, 'metal', 0.01),
};

// Grounded dark-fantasy palette: tarnished iron, aged brass, faded wool dyes,
// dried leather, soot. Nothing glossy or candy-coloured.
export const PALETTES = {
  w: {
    base: textured(0x302822, 0.78, 0.04, 'stone', 0.016),
    armor: textured(0x9d9a91, 0.42, 0.78, 'metal', 0.013),
    armorDark: textured(0x62605a, 0.48, 0.74, 'metal', 0.016),
    armorHi: textured(0xbbb6a8, 0.36, 0.72, 'metal', 0.01),
    metal: textured(0x9b7a46, 0.38, 0.82, 'metal', 0.01),
    steel: textured(0xa2a8a6, 0.3, 0.88, 'metal', 0.008),
    cloth: textured(0x364c63, 0.92, 0.0, 'cloth', 0.02, { side: THREE.DoubleSide }),
    clothAlt: textured(0x74332d, 0.92, 0.0, 'cloth', 0.02, { side: THREE.DoubleSide }),
    leather: textured(0x513724, 0.88, 0.02, 'leather', 0.018),
    skin: textured(0xc79a78, 0.74, 0, 'skin', 0.004),
    horse: textured(0xa89c87, 0.86, 0.01, 'horse', 0.016),
    mane: textured(0x47362a, 0.94, 0, 'horse', 0.014),
    hair: textured(0x4a3120, 0.9, 0, 'horse', 0.012),
    wood: textured(0x6d4d30, 0.88, 0.01, 'wood', 0.02),
    ruff: textured(0xc4b9a4, 0.92, 0, 'cloth', 0.018, { side: THREE.DoubleSide }),
    gem: std(0x8c3b31, 0.3, 0.18),
  },
  b: {
    base: textured(0x191715, 0.78, 0.06, 'stone', 0.016),
    armor: textured(0x3c3b39, 0.44, 0.8, 'metal', 0.015),
    armorDark: textured(0x232221, 0.5, 0.74, 'metal', 0.018),
    armorHi: textured(0x5a5750, 0.38, 0.76, 'metal', 0.012),
    metal: textured(0x87633a, 0.42, 0.82, 'metal', 0.01),
    steel: textured(0x777d7d, 0.32, 0.88, 'metal', 0.008),
    cloth: textured(0x55272a, 0.92, 0.0, 'cloth', 0.02, { side: THREE.DoubleSide }),
    clothAlt: textured(0x6b5a37, 0.92, 0.0, 'cloth', 0.02, { side: THREE.DoubleSide }),
    leather: textured(0x26201a, 0.88, 0.02, 'leather', 0.018),
    skin: textured(0xa8795b, 0.74, 0, 'skin', 0.004),
    horse: textured(0x2b2826, 0.86, 0.01, 'horse', 0.016),
    mane: textured(0x12100f, 0.94, 0, 'horse', 0.014),
    hair: textured(0x181311, 0.9, 0, 'horse', 0.012),
    wood: textured(0x3e2e20, 0.88, 0.01, 'wood', 0.02),
    ruff: textured(0x7f7768, 0.92, 0, 'cloth', 0.018, { side: THREE.DoubleSide }),
    gem: std(0x7c332b, 0.3, 0.18),
  },
};

export function addBase(root, P) {
  add(root, G.cyl(0.36, 0.392, 0.058, 32), P.base, 0, 0.029, 0);
  add(root, G.cyl(0.342, 0.358, 0.02, 32), P.armorDark, 0, 0.068, 0);
  add(root, G.torus(0.383, 0.009, 8, 36), P.metal, 0, 0.058, 0, Math.PI / 2);
  add(root, G.torus(0.342, 0.006, 6, 32), P.metal, 0, 0.078, 0, Math.PI / 2);
}
