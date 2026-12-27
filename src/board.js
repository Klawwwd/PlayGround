import * as THREE from 'three';
import { MAT } from './materials.js';

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rgba = (hex, a) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

export function createMarbleTexture({
  base,
  clouds,
  veins,
  veinAlpha = [0.25, 0.58],
  gold,
  goldAlpha = 0.3,
  seed = 1,
  size = 256,
  veinCount = 5,
  cloudCount = 13,
  anisotropy = 8,
}) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Soft mineral clouds
  for (let i = 0; i < cloudCount; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = size * (0.12 + rand() * 0.26);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const c = clouds[Math.floor(rand() * clouds.length)];
    g.addColorStop(0, rgba(c, 0.13 + rand() * 0.13));
    g.addColorStop(0.55, rgba(c, 0.05 + rand() * 0.06));
    g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine crystalline specks
  for (let i = 0; i < 300; i++) {
    ctx.fillStyle = rgba(rand() > 0.5 ? veins[0] : clouds[0], 0.035 + rand() * 0.055);
    const s = 0.4 + rand() * 1.5;
    ctx.fillRect(rand() * size, rand() * size, s, s);
  }

  const drawVein = (sx, sy, angle, length, width, color, alpha, steps) => {
    let x = sx;
    let y = sy;
    let a = angle;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const pts = [[x, y]];
    for (let i = 0; i < steps; i++) {
      const l = (length / steps) * (0.55 + rand() * 0.9);
      a += (rand() - 0.5) * 0.95;
      x += Math.cos(a) * l;
      y += Math.sin(a) * l;
      ctx.lineTo(x, y);
      pts.push([x, y]);
    }
    ctx.strokeStyle = rgba(color, alpha);
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    return pts;
  };

  // Main flowing veins with branching fractures
  for (let v = 0; v < veinCount; v++) {
    const fromLeft = rand() > 0.5;
    const sx = fromLeft ? -size * 0.08 : size * (0.18 + rand() * 0.64);
    const sy = fromLeft ? size * (0.04 + rand() * 0.92) : -size * 0.08;
    let angle = fromLeft ? (rand() - 0.5) * 0.75 : Math.PI / 2 + (rand() - 0.5) * 0.75;
    if (rand() > 0.55) angle += fromLeft ? -0.36 : 0.36;
    const pts = drawVein(
      sx, sy, angle, size * (1.02 + rand() * 0.26),
      0.7 + rand() * 2.1,
      veins[Math.floor(rand() * veins.length)],
      veinAlpha[0] + rand() * (veinAlpha[1] - veinAlpha[0]), 24
    );
    for (let b = 0; b < 2; b++) {
      const p = pts[4 + Math.floor(rand() * (pts.length - 9))];
      const ba = angle + (rand() > 0.5 ? 1 : -1) * (0.42 + rand() * 0.55);
      drawVein(p[0], p[1], ba, size * (0.2 + rand() * 0.3), 0.5 + rand() * 0.9, veins[Math.floor(rand() * veins.length)], veinAlpha[0] * 0.85, 10);
    }
    // Faint echo line alongside the main vein
    drawVein(sx + 3, sy + 2, angle + 0.05, size * (0.9 + rand() * 0.2), 0.45, veins[0], veinAlpha[0] * 0.45, 18);
  }

  // Precious gold seams
  if (gold) {
    for (let i = 0; i < 2; i++) {
      const sx = rand() * size * 0.6;
      const sy = rand() * size * 0.7;
      const a = (rand() - 0.5) * 0.9 + (rand() > 0.5 ? 0 : Math.PI / 2);
      drawVein(sx, sy, a, size * 0.82, 0.55 + rand() * 0.65, gold, goldAlpha, 18);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

const LIGHT_MARBLE = [
  { base: '#d7cfbe', clouds: ['#eee8dc', '#c7bca9', '#e2d9c8'], veins: ['#8d8273', '#a89c89', '#746a5d'], veinAlpha: [0.25, 0.6], gold: '#b38d55', goldAlpha: 0.32 },
  { base: '#ddd5c5', clouds: ['#f0eadf', '#cbc0ad'], veins: ['#928676', '#b0a593', '#6f665b'], veinAlpha: [0.22, 0.55], gold: '#b58d55', goldAlpha: 0.28 },
  { base: '#d3c9b7', clouds: ['#e9e1d3', '#bfb3a0', '#e3d8c4'], veins: ['#887b6b', '#a0937f'], veinAlpha: [0.24, 0.58], gold: '#c09a5e', goldAlpha: 0.35 },
  { base: '#ddd3c2', clouds: ['#f2ecdf', '#c8bca8'], veins: ['#9a8c79', '#7d7264'], veinAlpha: [0.22, 0.52], gold: '#b9925a', goldAlpha: 0.3 },
];

const DARK_MARBLE = [
  { base: '#202624', clouds: ['#303835', '#171c1b', '#28302d'], veins: ['#c7c0b1', '#8f948d', '#e0dacd'], veinAlpha: [0.25, 0.62], gold: '#b38a50', goldAlpha: 0.38 },
  { base: '#252725', clouds: ['#363a36', '#161817', '#2e302c'], veins: ['#b9b2a3', '#a7a79c', '#e4ddcf'], veinAlpha: [0.22, 0.58], gold: '#bd9254', goldAlpha: 0.34 },
  { base: '#1c2222', clouds: ['#2a3433', '#131818', '#242d2b'], veins: ['#b6b9b2', '#d6d1c4', '#7e8884'], veinAlpha: [0.24, 0.6], gold: '#a97f47', goldAlpha: 0.36 },
  { base: '#262522', clouds: ['#37352f', '#181715', '#2d2b26'], veins: ['#cfc8b8', '#9e998b', '#e3dbcb'], veinAlpha: [0.24, 0.62], gold: '#b98e52', goldAlpha: 0.4 },
];

function box(w, h, d, mat, x, y, z, parent, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function buildArena(scene, renderer) {
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const boardGroup = new THREE.Group();
  boardGroup.name = 'marble-court';
  scene.add(boardGroup);

  // Table with a brass inlay ring
  const table = new THREE.Mesh(new THREE.CylinderGeometry(10.9, 11.2, 0.36, 72), MAT.table);
  table.position.y = -0.90;
  table.receiveShadow = true;
  scene.add(table);
  for (const r of [8.15, 8.42]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r < 8.3 ? 0.018 : 0.008, 8, 96), MAT.plinthTrim);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.714;
    ring.receiveShadow = true;
    scene.add(ring);
  }

  // Honed dark-marble plinth built in three stepped tiers
  const plinthTex = createMarbleTexture({
    ...DARK_MARBLE[2], seed: 555, size: 512, veinCount: 8, veinAlpha: [0.12, 0.3], goldAlpha: 0.16, anisotropy,
  });
  const plinthMat = new THREE.MeshStandardMaterial({ map: plinthTex, roughness: 0.36, metalness: 0.05 });
  const stepTex = createMarbleTexture({
    ...DARK_MARBLE[0], seed: 556, size: 512, veinCount: 10, veinAlpha: [0.18, 0.42], goldAlpha: 0.22, anisotropy,
  });
  const stepMat = new THREE.MeshStandardMaterial({ map: stepTex, roughness: 0.32, metalness: 0.05 });
  box(9.56, 0.50, 9.56, plinthMat, 0, -0.33, 0, boardGroup);
  box(9.92, 0.10, 9.92, stepMat, 0, -0.61, 0, boardGroup);
  box(10.22, 0.08, 10.22, stepMat, 0, -0.68, 0, boardGroup);

  // Thin brass banding around the plinth
  for (const z of [-4.782, 4.782]) box(9.30, 0.024, 0.014, MAT.plinthTrim, 0, -0.12, z, boardGroup, false);
  for (const x of [-4.782, 4.782]) box(0.014, 0.024, 9.30, MAT.plinthTrim, x, -0.12, 0, boardGroup, false);

  // Dark marble frame and inlaid brass lines
  const INNER = 4.32;
  const FRAME_W = 0.37;
  const OUTER = INNER + FRAME_W;
  const frameMat = new THREE.MeshStandardMaterial({
    map: createMarbleTexture({ ...DARK_MARBLE[0], seed: 999, size: 512, veinCount: 11, cloudCount: 22, veinAlpha: [0.28, 0.62], goldAlpha: 0.4, anisotropy }),
    roughness: 0.27,
    metalness: 0.05,
  });
  const frameCenter = INNER + FRAME_W / 2;
  box(OUTER * 2, 0.14, FRAME_W, frameMat, 0, -0.01, frameCenter, boardGroup);
  box(OUTER * 2, 0.14, FRAME_W, frameMat, 0, -0.01, -frameCenter, boardGroup);
  box(FRAME_W, 0.14, INNER * 2, frameMat, frameCenter, -0.01, 0, boardGroup);
  box(FRAME_W, 0.14, INNER * 2, frameMat, -frameCenter, -0.01, 0, boardGroup);

  const inlayMat = new THREE.MeshStandardMaterial({ color: 0xc69a55, roughness: 0.27, metalness: 0.88 });
  const run = OUTER * 2 - 0.09;
  for (const d of [INNER + 0.032, OUTER - 0.032]) {
    box(run, 0.012, 0.028, inlayMat, 0, 0.064, d, boardGroup, false);
    box(run, 0.012, 0.028, inlayMat, 0, 0.064, -d, boardGroup, false);
    box(0.028, 0.012, run, inlayMat, d, 0.064, 0, boardGroup, false);
    box(0.028, 0.012, run, inlayMat, -d, 0.064, 0, boardGroup, false);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const cx = sx * frameCenter;
    const cz = sz * frameCenter;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.018, 24), inlayMat);
    disc.position.set(cx, 0.066, cz);
    disc.receiveShadow = true;
    boardGroup.add(disc);
    const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 10), new THREE.MeshStandardMaterial({ color: 0x2a4b4a, roughness: 0.2, metalness: 0.25 }));
    jewel.scale.y = 0.4;
    jewel.position.set(cx, 0.078, cz);
    boardGroup.add(jewel);
  }

  // Dark joint slab under the tiles
  const jointMat = new THREE.MeshStandardMaterial({ color: 0x0b0d0c, roughness: 0.55, metalness: 0.05 });
  box(INNER * 2, 0.10, INNER * 2, jointMat, 0, -0.06, 0, boardGroup, false);

  const tileGeo = new THREE.BoxGeometry(1.052, 0.12, 1.052);
  const lightMats = LIGHT_MARBLE.map((cfg, i) => new THREE.MeshStandardMaterial({
    map: createMarbleTexture({ ...cfg, seed: 101 + i * 17, anisotropy }), roughness: 0.26, metalness: 0.035,
  }));
  const darkMats = DARK_MARBLE.map((cfg, i) => new THREE.MeshStandardMaterial({
    map: createMarbleTexture({ ...cfg, seed: 211 + i * 23, anisotropy }), roughness: 0.25, metalness: 0.045,
  }));

  const squares = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const light = (r + c) % 2 === 0;
      const pool = light ? lightMats : darkMats;
      const mat = pool[(r * 3 + c * 5 + r * c) % pool.length];
      const tile = new THREE.Mesh(tileGeo, mat);
      tile.position.set((c - 3.5) * 1.08, 0, (r - 3.5) * 1.08);
      tile.receiveShadow = true;
      tile.castShadow = false;
      tile.userData = { r, c, type: 'square' };
      boardGroup.add(tile);
      squares.push(tile);
    }
  }

  return { boardGroup, squares };
}
