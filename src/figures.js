import * as THREE from 'three';
import { G, MAT, PALETTES, TEX, add } from './materials.js';
import { loftY, tube, makeArm, batchGroup, heraldryMat, prng } from './sculpt.js';
import { characterFor } from './roster.js';

// Extra (non-cached) geometries and per-figure materials are tracked so undo
// and reset can release GPU memory cleanly. Materials are also deduplicated
// within a figure so geometry batching can merge by material.
let trackGeos = null;
let trackMats = null;
let matCache = null;
function ownGeo(geo) {
  if (trackGeos) trackGeos.push(geo);
  return geo;
}
function ownMat(mat) {
  if (trackMats) trackMats.push(mat);
  return mat;
}
function material(key, make) {
  if (!matCache) return make();
  if (!matCache.has(key)) {
    const m = make();
    matCache.set(key, m);
    trackMats?.push(m);
  }
  return matCache.get(key);
}
const hexOf = c => (typeof c === 'number' ? c : c.getHex());

const clothMat = (color, rough = 0.82) => material(`cloth:${hexOf(color)}:${rough}`, () => ownMat(
  new THREE.MeshStandardMaterial({
    color, roughness: rough, metalness: 0.02,
    map: TEX.cloth, bumpMap: TEX.cloth, bumpScale: 0.018,
    side: THREE.DoubleSide, envMapIntensity: 0.5,
  })
));

const stdMat = (color, roughness = 0.6, metalness = 0.1, tex = null, bump = 0.014) =>
  material(`std:${hexOf(color)}:${roughness}:${metalness}:${tex || ''}:${bump}`, () => ownMat(
    new THREE.MeshStandardMaterial({
      color, roughness, metalness,
      ...(tex && TEX[tex] ? { map: TEX[tex], bumpMap: TEX[tex], bumpScale: bump } : {}),
      envMapIntensity: metalness > 0.3 ? 1.0 : 0.5,
    })
  ));

// ---------------------------------------------------------------------------
// Shared heraldry and character looks
// ---------------------------------------------------------------------------
// One heraldic pair per piece slot: 16 for White, 16 for Black.
const ACCENTS = [
  [0x345b88, 0x9a352b], [0x2f6b66, 0xb07a32], [0x5a3d78, 0xb08d3e], [0x3d6b3a, 0xb34a34],
  [0x8a3d62, 0x315b7a], [0x2f7487, 0x9a4a2f], [0x7a4a25, 0xc9a05a], [0x4a527a, 0x8c3a4a],
  [0x3f4f96, 0xc0644a], [0x2c6b4f, 0xc89a45], [0x7c2f3a, 0xd9c9a6], [0x2f5aa0, 0xc7742c],
  [0x6b4391, 0xb85a72], [0x35766b, 0xa03c38], [0x2f5f8f, 0xd9c08c], [0x8f2f2f, 0xd9b35a],
  [0x6d2429, 0x9b7338], [0x244b47, 0x9a6538], [0x5b1f3a, 0xb88a4e], [0x2b2f3d, 0xb07a3f],
  [0x672c47, 0x365266], [0x234f5e, 0x8a432a], [0x56361f, 0xa37a44], [0x363b58, 0x672f3d],
  [0x2c3a70, 0xa85a3a], [0x214d3a, 0xa37c3a], [0x5e222b, 0xa89878], [0x253f7a, 0xa86228],
  [0x4c2f68, 0x94495c], [0x28574f, 0x7d2e2b], [0x422b5a, 0xa06b40], [0x6a2329, 0x9f7a38],
];

const HORSE_SETS = {
  w: [[0xc8bda8, 0x6b5948], [0x9b7b5a, 0x2d2118]],
  b: [[0x322d2a, 0x151211], [0x4d372b, 0x19130f]],
};

// Foot soldiers are campaign-worn; ranked figures keep new-issue gear.
const WEATHER = {
  w: {
    armor: { roughness: 0.7, metalness: 0.22, desat: 0.48, tint: 0x746a5b, darken: 0.8 },
    armorDark: { roughness: 0.74, metalness: 0.2, desat: 0.45, tint: 0x62574a, darken: 0.78 },
    armorHi: { roughness: 0.62, metalness: 0.18, desat: 0.45, tint: 0x938873, darken: 0.84 },
    metal: { roughness: 0.56, metalness: 0.5, desat: 0.45, tint: 0x5e4a2f, darken: 0.72 },
    steel: { roughness: 0.56, metalness: 0.5, desat: 0.4, tint: 0x6c675d, darken: 0.8 },
    leather: { roughness: 0.94, metalness: 0.01, desat: 0.25, tint: 0x4a3322, darken: 0.74 },
    wood: { roughness: 0.92, metalness: 0.01, desat: 0.2, tint: 0x5c3d26, darken: 0.76 },
    base: { roughness: 0.84, metalness: 0.04, desat: 0.22, tint: 0x33261a, darken: 0.72 },
  },
  b: {
    armor: { roughness: 0.72, metalness: 0.36, desat: 0.34, tint: 0x4a3d2e, darken: 0.82 },
    armorDark: { roughness: 0.76, metalness: 0.32, desat: 0.3, tint: 0x241f1a, darken: 0.86 },
    armorHi: { roughness: 0.64, metalness: 0.34, desat: 0.34, tint: 0x5c5140, darken: 0.86 },
    metal: { roughness: 0.56, metalness: 0.5, desat: 0.4, tint: 0x5a452d, darken: 0.78 },
    steel: { roughness: 0.56, metalness: 0.5, desat: 0.34, tint: 0x5c5b55, darken: 0.82 },
    leather: { roughness: 0.95, metalness: 0.01, desat: 0.22, tint: 0x261d16, darken: 0.8 },
    wood: { roughness: 0.93, metalness: 0.01, desat: 0.18, tint: 0x38281a, darken: 0.82 },
    base: { roughness: 0.86, metalness: 0.05, desat: 0.2, tint: 0x181513, darken: 0.82 },
  },
};

function weatherMat(baseMat, spec) {
  const color = baseMat.color.clone().lerp(new THREE.Color(spec.tint), spec.desat).multiplyScalar(spec.darken);
  return ownMat(new THREE.MeshStandardMaterial({
    color, roughness: spec.roughness, metalness: spec.metalness,
    map: baseMat.map, bumpMap: baseMat.bumpMap, bumpScale: baseMat.bumpScale,
    side: baseMat.side, envMapIntensity: baseMat.envMapIntensity,
  }));
}

function weatheredCloth(color, side) {
  const tint = new THREE.Color(side === 'w' ? 0x5f564a : 0x2b2622);
  return clothMat(color.clone().lerp(tint, 0.4).multiplyScalar(side === 'w' ? 0.72 : 0.74), 0.92);
}

// Painted livery on cloth — no raised toy-like appliques.
function paintHeraldry(kind, P, worn = false) {
  return material(`heraldry:${kind}:${hexOf(P.cloth.color)}:${hexOf(P.clothAlt.color)}:${worn}`, () => {
    const m = ownMat(heraldryMat(kind, hexOf(P.cloth.color), hexOf(P.clothAlt.color), hexOf(P.metal.color), worn));
    m.polygonOffset = true;
    m.polygonOffsetFactor = -2;
    m.polygonOffsetUnits = -2;
    return m;
  });
}

function slotAccent(type, color, index) {
  let slot;
  if (type === 'p') slot = index % 8;
  else if (type === 'r') slot = 8 + (index % 2);
  else if (type === 'n') slot = 10 + (index % 2);
  else if (type === 'b') slot = 12 + (index % 2);
  else if (type === 'q') slot = 14;
  else slot = 15;
  return slot + (color === 'b' ? 16 : 0);
}

function buildPalette(type, color, index, profile) {
  const base = PALETTES[color];
  const accentIdx = slotAccent(type, color, index);
  const look = profile.look;
  const isFoot = type === 'p';
  // Madder, woad, ochre and iron-oxide dyes: muted, dirt-darkened and never
  // bright tournament-livery colours. Ranked figures keep a little more dye
  // depth than the campaign-worn line.
  const mute = (hex, keep = 0) => new THREE.Color(hex)
    .lerp(new THREE.Color(0x4a4136), 0.56 - keep * 0.22)
    .multiplyScalar(0.7 + keep * 0.16)
    .getHex();
  const [primaryRaw, secondaryRaw] = ACCENTS[accentIdx];
  const dyeKeep = isFoot ? 0 : 0.45;
  const primary = mute(primaryRaw, dyeKeep);
  const secondary = mute(secondaryRaw, dyeKeep);
  const own = [];
  const P = { ...base, accentIdx, look };

  const tracked = (key, mat) => { P[key] = mat; own.push(mat); return mat; };

  if (isFoot) {
    for (const key of ['armor', 'armorDark', 'armorHi', 'metal', 'steel', 'leather', 'wood', 'base']) {
      tracked(key, weatherMat(base[key], WEATHER[color][key]));
    }
    tracked('cloth', weatheredCloth(new THREE.Color(primary), color));
    tracked('clothAlt', weatheredCloth(new THREE.Color(secondary), color));
  } else {
    tracked('cloth', clothMat(primary));
    tracked('clothAlt', clothMat(secondary));
  }

  // Real skin, hair and eyes: texture break-up and low-contrast facial tones
  // stop the faces reading as painted porcelain or plastic.
  const skinHex = new THREE.Color(look.skin).lerp(new THREE.Color(0x9e806b), 0.16).multiplyScalar(0.9).getHex();
  const hairHex = new THREE.Color(look.hair).lerp(new THREE.Color(0x2c2119), 0.1).getHex();
  tracked('gem', stdMat(secondary, isFoot ? 0.5 : 0.22, isFoot ? 0.12 : 0.3));
  tracked('skin', stdMat(skinHex, 0.63, 0, 'skin', 0.003));
  tracked('hair', stdMat(hairHex, 0.93, 0, 'horse', 0.009));
  tracked('sclera', stdMat(0x918677, 0.52, 0));
  tracked('iris', stdMat(new THREE.Color(look.eye).multiplyScalar(0.68).getHex(), 0.36, 0));
  tracked('brow', stdMat(new THREE.Color(hairHex).multiplyScalar(0.6).getHex(), 0.94, 0));
  tracked('lip', stdMat(new THREE.Color(skinHex).multiplyScalar(0.76).lerp(new THREE.Color(0x6d443d), 0.4).getHex(), 0.62, 0));
  tracked('socket', stdMat(new THREE.Color(skinHex).multiplyScalar(0.54).lerp(new THREE.Color(0x4a3027), 0.38).getHex(), 0.76, 0));
  tracked('stubble', stdMat(new THREE.Color(skinHex).lerp(new THREE.Color(hairHex), 0.52).multiplyScalar(0.68).getHex(), 0.9, 0));

  const mailCol = color === 'w' ? (isFoot ? 0x676158 : 0x807e77) : (isFoot ? 0x2b2926 : 0x45433f);
  tracked('mail', isFoot ? stdMat(mailCol, 0.64, 0.42) : stdMat(mailCol, 0.42, 0.68));

  const hoseCol = color === 'w' ? (isFoot ? 0x4d4032 : 0x3c3a34) : (isFoot ? 0x231f1b : 0x1c1a18);
  tracked('hose', stdMat(hoseCol, 0.9, 0.01));
  tracked('sole', stdMat(0x1b1511, 0.86, 0.02));
  tracked('hoof', stdMat(0x1f1a16, 0.48, 0.08));
  tracked('fur', stdMat(color === 'w' ? 0x8e8474 : 0x29231e, 0.96, 0, 'horse', 0.02));
  tracked('furDark', stdMat(color === 'w' ? 0x373029 : 0x61574a, 0.96, 0));

  if (isFoot) {
    tracked('patch', stdMat(color === 'w' ? 0x9a8362 : 0x6d5a45, 0.97, 0));
    tracked('stitch', stdMat(color === 'w' ? 0x3f3022 : 0x1f1812, 0.98, 0));
    tracked('wear', stdMat(color === 'w' ? 0x33261a : 0x0c0a08, 0.88, 0.1));
    tracked('scuff', stdMat(color === 'w' ? 0x7c664d : 0x8a8172, 0.56, 0.34));
  }

  let gv;
  if (type === 'p') gv = index % 8 + (color === 'b' ? 8 : 0);
  else if (type === 'r' || type === 'n' || type === 'b') gv = (index % 2) + (color === 'b' ? 2 : 0);
  else gv = color === 'b' ? 1 : 0;

  if (type === 'n') {
    const [coat, mane] = HORSE_SETS[color][gv % 2];
    tracked('horse', stdMat(coat, 0.7, 0.06));
    tracked('mane', stdMat(mane, 0.9, 0.02));
  }

  return { P, gv, accentIdx, own };
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Sculpted body/skirt shell: a Catmull-Rom loft through anatomical rings
// with subtle cloth folds, rather than a stack of lathed cylinders.
function addLathe(parent, pts, mat, zScale = 0.72, seg = 22, folds = 0.015) {
  const sections = pts.map(([r, y]) => ({ y, rx: r, rz: r * zScale }));
  const geo = ownGeo(loftY(sections, {
    radial: Math.max(20, seg), subdiv: 3, folds, foldFreq: 7, foldPhase: 0.35, uvScale: 2,
  }));
  return add(parent, geo, mat);
}

function addBone(parent, geo, mat, a, b) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const mesh = add(parent, geo, mat, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

function addLimb(parent, mat, r, a, b) {
  const d = a.distanceTo(b);
  return addBone(parent, G.cap(r, Math.max(0.012, d - 2 * r), 5, 10), mat, a, b);
}

function addCloak(fig, P, rTop, rBot, h, y, z = 0, rx = 0, mat = P.cloth, fur = false) {
  const geo = ownGeo(loftY([
    { y: y - h * 0.5, rx: rBot, rz: rBot * 0.88, oz: z - 0.02 },
    { y: y - h * 0.15, rx: rBot * 0.86, rz: rBot * 0.78, oz: z - 0.01 },
    { y: y + h * 0.2, rx: rTop * 1.14, rz: rTop * 1.06, oz: z },
    { y: y + h * 0.5, rx: rTop, rz: rTop * 0.96, oz: z + 0.01 },
  ], {
    radial: 22, subdiv: 4, arc: [Math.PI * 0.5, Math.PI * 1.5],
    folds: 0.055, foldFreq: 9, foldPhase: 0.2,
    hem: th => 0.022 * Math.sin(5 * th) + 0.012 * Math.cos(8 * th),
    uvScale: 2,
  }));
  const cloak = add(fig, geo, mat, 0, 0, 0, rx, 0, 0);
  if (fur) {
    add(fig, G.torus(rTop * 1.02, 0.04, 8, 20, Math.PI), P.fur, 0, y + h * 0.47, z, Math.PI / 2, 0, 0, 1, 1, 1.1);
  }
  return cloak;
}

function addCrown(head, P, y = 0.075, points = 6, height = 0.1) {
  add(head, G.cyl(0.106, 0.099, 0.048, 24), P.metal, 0, y, 0);
  add(head, G.torus(0.106, 0.012, 8, 24), P.metal, 0, y - 0.022, 0, Math.PI / 2);
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const px = Math.sin(a) * 0.092;
    const pz = Math.cos(a) * 0.092;
    add(head, G.cone(0.024, height, 8), P.metal, px, y + 0.028 + height * 0.42, pz);
    add(head, G.sphere(0.016), P.armorHi, px, y + 0.034 + height * 0.94, pz);
  }
  add(head, G.sphere(0.026), P.gem, 0, y, 0.1, 0, 0, 0, 1, 1, 0.6);
}

// Hand-painted heraldic device on a thin cloth banner (replaces raised
// block-applique emblems that read as toy pieces).
function addEmblem(parent, x, y, z, P, kind, s = 1) {
  const size = 0.24 * s;
  add(parent, ownGeo(new THREE.PlaneGeometry(size, size * 1.12)), paintHeraldry(kind, P), x, y, z + 0.008);
  // Small cast boss or stud chain at the corners of the painted field
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    add(parent, G.sphere(0.008 * s, 8, 6), P.metal, x + sx * size * 0.42, y + sy * size * 0.48, z + 0.012);
  }
}

// ---------------------------------------------------------------------------
// Realistic human head, hair, beard and headgear
// ---------------------------------------------------------------------------
function addHair(head, P, look) {
  const style = look.hairStyle || 'cropped';
  if (style === 'bald') {
    for (const s of [-1, 1]) {
      add(head, G.sphere(0.04, 12, 10), P.hair, s * 0.086, -0.004, -0.025, 0, 0, 0, 0.42, 1.0, 0.85);
    }
    return;
  }
  // Hair cap sits above the forehead and wraps the back of the skull.
  add(head, G.dome(0.104, 20, 10), P.hair, 0, 0.048, -0.008, 0.06, 0, 0, 0.95, 0.86, 0.99);
  add(head, G.sphere(0.102, 18, 14), P.hair, 0, -0.004, -0.048, 0, 0, 0, 0.96, 1.0, 0.62);
  for (const s of [-1, 1]) {
    add(head, G.box(0.016, 0.055, 0.028), P.hair, s * 0.086, 0.004, 0.038, 0, 0, s * 0.08);
  }
  if (style === 'wavy') {
    for (const s of [-1, 1]) {
      add(head, G.sphere(0.05, 12, 10), P.hair, s * 0.078, -0.075, -0.045, 0, 0, s * 0.16, 0.7, 1.15, 0.9);
    }
    add(head, G.sphere(0.07, 14, 10), P.hair, 0, -0.095, -0.07, 0.12, 0, 0, 1.05, 1.15, 0.62);
  } else if (style === 'long') {
    addLimb(head, P.hair, 0.036, V(-0.076, -0.03, -0.045), V(-0.092, -0.27, -0.06));
    addLimb(head, P.hair, 0.036, V(0.076, -0.03, -0.045), V(0.092, -0.27, -0.06));
    add(head, G.sphere(0.07, 14, 10), P.hair, 0, -0.16, -0.07, 0.08, 0, 0, 1.15, 1.45, 0.5);
  } else if (style === 'braid') {
    addLimb(head, P.hair, 0.032, V(0, -0.075, -0.066), V(0, -0.22, -0.078));
    addLimb(head, P.hair, 0.026, V(0, -0.21, -0.078), V(0, -0.35, -0.084));
    add(head, G.torus(0.027, 0.008, 6, 14), P.metal, 0, -0.2, -0.079, Math.PI / 2);
    add(head, G.torus(0.023, 0.007, 6, 14), P.metal, 0, -0.31, -0.084, Math.PI / 2);
  }
}

function addMoustache(head, P) {
  // A restrained, natural moustache following the upper lip rather than two
  // protruding blocks.
  for (const s of [-1, 1]) {
    add(head, ownGeo(tube([
      V(s * 0.004, -0.043, 0.094), V(s * 0.019, -0.041, 0.091), V(s * 0.032, -0.048, 0.083),
    ], [0.0045, 0.006, 0.003], { radial: 7, steps: 6 })), P.hair);
  }
}

function addBeard(head, P, look) {
  const kind = look.beard || 'none';
  if (kind === 'none') return;
  if (kind === 'stubble') {
    // Soft five-o'clock shadow concentrated on jaw and chin.
    add(head, G.sphere(0.069, 18, 12), P.stubble, 0, -0.066, 0.02, 0.06, 0, 0, 0.96, 0.72, 0.78);
    add(head, G.sphere(0.024, 12, 8), P.stubble, 0, -0.044, 0.083, 0, 0, 0, 1.45, 0.42, 0.42);
    return;
  }
  addMoustache(head, P);
  if (kind === 'moustache') {
    add(head, G.sphere(0.025, 12, 8), P.hair, 0, -0.066, 0.069, 0, 0, 0, 1.1, 0.48, 0.42);
    return;
  }
  if (kind === 'short') {
    add(head, G.sphere(0.074, 18, 12), P.hair, 0, -0.076, 0.02, 0.5, 0, 0, 0.94, 0.78, 0.78);
    for (const s of [-1, 1]) {
      add(head, G.sphere(0.034, 12, 8), P.hair, s * 0.064, -0.03, 0.028, 0, 0, s * 0.1, 0.42, 1.1, 0.68);
    }
  } else {
    // Long full beards follow the jaw line and taper instead of forming a ball.
    add(head, ownGeo(loftY([
      { y: -0.194, rx: 0.026, rz: 0.026, oz: 0.05 },
      { y: -0.142, rx: 0.052, rz: 0.054, oz: 0.044 },
      { y: -0.086, rx: 0.072, rz: 0.072, oz: 0.026 },
      { y: -0.036, rx: 0.07, rz: 0.066, oz: 0.012 },
    ], { radial: 20, subdiv: 3, folds: 0.035, foldFreq: 7, uvScale: 2 })), P.hair);
    for (const s of [-1, 1]) {
      add(head, G.sphere(0.033, 12, 8), P.hair, s * 0.065, -0.034, 0.026, 0, 0, s * 0.1, 0.42, 1.12, 0.66);
    }
    if (kind === 'forked') {
      for (const s of [-1, 1]) {
        add(head, G.cone(0.021, 0.095, 8), P.hair, s * 0.026, -0.195, 0.058, 0, 0, Math.PI);
      }
    }
  }
}

function addCoifBack(head, P) {
  add(head, G.dome(0.102, 20, 10), P.mail, 0, 0.038, -0.012, 0, 0, 0, 0.99, 0.94, 1.02);
  add(head, G.sphere(0.1, 18, 14), P.mail, 0, -0.02, -0.048, 0, 0, 0, 1.0, 1.04, 0.64);
  add(head, G.torus(0.099, 0.016, 8, 22), P.mail, 0, -0.082, -0.025, Math.PI / 2, 0, 0, 1, 1, 0.9);
}

function addHumanHead(fig, P, look, y = 1.46) {
  const head = new THREE.Group();
  head.position.y = y;
  // Slightly smaller, more adult cranium-to-body ratio than a toy soldier.
  head.scale.setScalar(0.91);
  fig.add(head);

  // Neck and throat: long enough to read as a real person carrying weight.
  add(head, ownGeo(tube([
    V(0, -0.208, -0.016), V(0, -0.15, -0.01), V(0, -0.088, 0.002),
  ], [0.056, 0.048, 0.052], { radial: 14, steps: 8 })), P.skin);
  // Sternomastoid tendons and the hollow of the throat.
  for (const s of [-1, 1]) {
    addLimb(head, P.socket, 0.008, V(s * 0.036, -0.19, 0.012), V(s * 0.02, -0.105, 0.03));
  }

  // Sculpted cranium: flat temple planes, prominent cheekbones, tapered jaw.
  add(head, ownGeo(loftY([
    { y: -0.108, rx: 0.034, rz: 0.045, oz: 0.028 },
    { y: -0.088, rx: 0.056, rz: 0.064, oz: 0.024 },
    { y: -0.052, rx: 0.073, rz: 0.08, oz: 0.015 },
    { y: -0.012, rx: 0.083, rz: 0.088, oz: 0.008 },
    { y: 0.032, rx: 0.087, rz: 0.092, oz: 0.002 },
    { y: 0.076, rx: 0.084, rz: 0.088, oz: -0.006 },
    { y: 0.108, rx: 0.06, rz: 0.066, oz: -0.01 },
    { y: 0.124, rx: 0.016, rz: 0.02, oz: -0.012 },
  ], { radial: 28, subdiv: 4, uvScale: 1.6 })), P.skin);

  // Brow ridge and chin
  add(head, ownGeo(tube([
    V(-0.074, 0.04, 0.06), V(-0.034, 0.048, 0.084), V(0, 0.044, 0.09),
    V(0.034, 0.048, 0.084), V(0.074, 0.04, 0.06),
  ], [0.009, 0.012, 0.01, 0.012, 0.009], { radial: 10, steps: 12 })), P.skin);
  add(head, G.sphere(0.029, 14, 10), P.skin, 0, -0.086, 0.07, 0, 0, 0, 1.04, 0.62, 0.72);

  for (const s of [-1, 1]) {
    // Cheekbone and hollow beneath it
    add(head, G.sphere(0.029, 12, 10), P.skin, s * 0.056, -0.014, 0.066, 0, 0, 0, 0.9, 0.66, 0.5);
    add(head, G.sphere(0.018, 10, 8), P.socket, s * 0.052, -0.044, 0.064, 0, 0, 0, 0.85, 0.95, 0.4);
    // Jaw angle
    add(head, G.sphere(0.027, 12, 10), P.skin, s * 0.058, -0.07, 0.025, 0, 0, 0, 0.78, 0.9, 0.86);
    // Ear with an outer helix and inner concha
    add(head, G.sphere(0.021, 12, 10), P.skin, s * 0.086, -0.008, -0.006, 0, 0, s * 0.12, 0.34, 1.05, 0.62);
    add(head, G.sphere(0.011, 10, 8), P.socket, s * 0.09, -0.01, 0.001, 0, 0, 0, 0.28, 0.8, 0.44);

    // Recessed eye: a dark socket, a narrow shadowed sclera barely showing,
    // dark iris and pupil, then a heavy upper lid. No protruding white balls.
    add(head, G.sphere(0.024, 12, 10), P.socket, s * 0.034, 0.011, 0.077, 0, 0, 0, 1.18, 0.62, 0.34);
    add(head, G.sphere(0.0112, 12, 8), P.sclera, s * 0.034, 0.011, 0.0835, 0, 0, 0, 1.18, 0.45, 0.34);
    add(head, G.sphere(0.0058, 10, 8), P.iris, s * 0.034, 0.011, 0.088, 0, 0, 0, 0.92, 0.84, 0.28);
    add(head, G.sphere(0.003, 8, 6), MAT.eye, s * 0.034, 0.011, 0.09, 0, 0, 0, 0.95, 0.95, 0.28);
    add(head, ownGeo(tube([
      V(s * 0.018, 0.02, 0.081), V(s * 0.034, 0.0245, 0.089), V(s * 0.053, 0.018, 0.08),
    ], [0.0034, 0.0045, 0.0032], { radial: 7, steps: 6 })), P.skin);
    add(head, ownGeo(tube([
      V(s * 0.02, 0.004, 0.081), V(s * 0.034, 0.0015, 0.087), V(s * 0.05, 0.006, 0.08),
    ], [0.0024, 0.003, 0.0022], { radial: 6, steps: 6 })), P.socket);
    // Natural, low-set brows drawn in toward the bridge for a stern look.
    add(head, ownGeo(tube([
      V(s * 0.014, 0.033, 0.086), V(s * 0.035, 0.042, 0.092), V(s * 0.061, 0.032, 0.08),
    ], [0.0036, 0.0052, 0.0028], { radial: 7, steps: 6 })), P.brow);
  }

  // Nose: narrow bridge, restrained tip and alae, shadowed nostrils.
  add(head, ownGeo(tube([
    V(0, 0.036, 0.085), V(0, 0.004, 0.096), V(0, -0.025, 0.106),
  ], [0.0075, 0.008, 0.009], { radial: 10, steps: 8 })), P.skin);
  add(head, G.sphere(0.0102, 10, 8), P.skin, 0, -0.026, 0.103, 0, 0, 0, 1.18, 0.68, 0.78);
  add(head, G.sphere(0.0062, 8, 6), P.socket, 0, -0.036, 0.096, 0, 0, 0, 1.15, 0.36, 0.45);
  for (const s of [-1, 1]) {
    add(head, G.sphere(0.0072, 8, 6), P.skin, s * 0.0118, -0.03, 0.099, 0, 0, 0, 0.95, 0.68, 0.7);
    add(head, G.sphere(0.0034, 8, 6), MAT.eye, s * 0.0105, -0.035, 0.1035, 0, 0, 0, 1, 0.42, 0.42);
  }

  // Muted upper and lower lips; a thin crease rather than two bright tubes.
  add(head, ownGeo(tube([
    V(-0.022, -0.055, 0.083), V(-0.008, -0.0525, 0.088), V(0, -0.0535, 0.0895),
    V(0.008, -0.0525, 0.088), V(0.022, -0.055, 0.083),
  ], [0.0034, 0.0045, 0.0052, 0.0045, 0.0034], { radial: 7, steps: 8 })), P.lip);
  add(head, ownGeo(tube([
    V(-0.02, -0.062, 0.082), V(0, -0.0635, 0.088), V(0.02, -0.062, 0.082),
  ], [0.0038, 0.0052, 0.0038], { radial: 7, steps: 8 })), P.lip);
  add(head, ownGeo(tube([
    V(-0.021, -0.0585, 0.0855), V(0, -0.058, 0.0905), V(0.021, -0.0585, 0.0855),
  ], [0.0015, 0.0018, 0.0015], { radial: 6, steps: 6 })), P.socket);

  addHair(head, P, look);
  addBeard(head, P, look);
  return head;
}

function addKettleHelm(head, P, worn) {
  add(head, G.dome(0.103, 22, 10), P.armorHi, 0, 0.052, -0.006, 0, 0, 0, 1.0, 1.0, 1.02);
  add(head, G.cyl(0.132, 0.148, 0.018, 28), worn ? P.armorDark : P.armor, 0, 0.054, 0);
  add(head, G.torus(0.103, 0.009, 8, 24), P.metal, 0, 0.056, -0.004, Math.PI / 2);
  add(head, G.cyl(0.012, 0.02, 0.03, 10), P.metal, 0, 0.154, -0.004);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    add(head, G.sphere(0.0065, 8, 6), P.metal, Math.sin(a) * 0.134, 0.063, Math.cos(a) * 0.134);
  }
}

function addSallet(head, P, worn) {
  add(head, G.dome(0.101, 22, 10), P.armorHi, 0, 0.05, -0.012, 0, 0, 0, 0.99, 1.04, 1.1);
  add(head, G.sphere(0.094, 18, 12), worn ? P.armorDark : P.armor, 0, 0.014, -0.068, 0, 0, 0, 1.0, 0.88, 0.8);
  add(head, G.torus(0.1, 0.009, 8, 24), P.metal, 0, 0.054, -0.018, Math.PI / 2);
  add(head, G.box(0.152, 0.022, 0.06), P.armor, 0, 0.096, 0.044, -0.4, 0, 0);
  add(head, G.box(0.013, 0.068, 0.016), P.metal, 0, 0.008, 0.097, 0, 0, 0);
  for (let i = 0; i < 5; i++) {
    add(head, G.sphere(0.0065, 8, 6), P.metal, (i - 2) * 0.03, 0.055, 0.091 - Math.abs(i - 2) * 0.008);
  }
}

function addBascinetOpen(head, P, worn) {
  addCoifBack(head, P);
  add(head, G.dome(0.099, 22, 12), P.armorHi, 0, 0.06, -0.012, 0, 0, 0, 0.99, 1.16, 1.02);
  add(head, G.cyl(0.011, 0.022, 0.045, 10), P.metal, 0, 0.186, -0.016);
  add(head, G.torus(0.099, 0.009, 8, 22), P.metal, 0, 0.064, -0.012, Math.PI / 2);
  for (const s of [-1, 1]) {
    add(head, G.sphere(0.038, 12, 10), worn ? P.armorDark : P.armor, s * 0.077, -0.008, 0.022, 0, 0, s * 0.1, 0.44, 1.25, 0.85);
  }
  add(head, G.box(0.014, 0.078, 0.016), P.metal, 0, 0.012, 0.097, 0, 0, 0);
  for (let i = 0; i < 6; i++) {
    add(head, G.sphere(0.006, 8, 6), P.metal, Math.sin(i * 1.05) * 0.092, 0.068, 0.012 + Math.cos(i * 1.05) * 0.092);
  }
}

function addBascinetClosed(head, P) {
  addCoifBack(head, P);
  add(head, G.dome(0.101, 22, 12), P.armorHi, 0, 0.058, -0.012, 0, 0, 0, 1.0, 1.18, 1.04);
  add(head, G.cyl(0.013, 0.026, 0.06, 10), P.metal, 0, 0.19, -0.016);
  add(head, G.sphere(0.096, 18, 12), P.armorHi, 0, 0.005, 0.042, 0, 0, 0, 0.95, 0.9, 0.8);
  add(head, G.box(0.156, 0.018, 0.024), MAT.eye, 0, 0.033, 0.112);
  add(head, G.box(0.146, 0.02, 0.028), P.metal, 0, 0.056, 0.11);
  add(head, G.cone(0.032, 0.1, 10), P.armor, 0, 0.004, 0.115, Math.PI / 2, 0, 0);
  for (let i = 0; i < 4; i++) {
    for (const s of [-1, 1]) add(head, G.sphere(0.0065, 8, 6), MAT.eye, s * (0.032 + i * 0.013), -0.033 - i * 0.013, 0.103);
  }
  add(head, G.torus(0.098, 0.01, 8, 24), P.metal, 0, 0.062, -0.012, Math.PI / 2);
}

function addGreatHelm(head, P) {
  add(head, G.cyl(0.118, 0.13, 0.255, 26), P.armorHi, 0, 0.035, 0);
  add(head, G.dome(0.127, 24, 10), P.armorHi, 0, 0.158, 0, 0, 0, 0, 1, 0.46, 1.02);
  add(head, G.torus(0.129, 0.012, 8, 26), P.metal, 0, 0.16, 0, Math.PI / 2);
  add(head, G.torus(0.12, 0.013, 8, 26), P.metal, 0, -0.088, 0, Math.PI / 2);
  add(head, G.box(0.216, 0.025, 0.03), P.metal, 0, 0.064, 0.121);
  add(head, G.box(0.024, 0.2, 0.032), P.metal, 0, 0.015, 0.125);
  for (const s of [-1, 1]) {
    add(head, G.box(0.062, 0.022, 0.024), MAT.eye, s * 0.058, 0.036, 0.123);
    for (let i = 0; i < 3; i++) {
      add(head, G.sphere(0.008, 8, 6), MAT.eye, s * (0.038 + i * 0.022), -0.03 - i * 0.022, 0.117);
    }
    add(head, G.box(0.016, 0.19, 0.024), P.armorDark, s * 0.108, 0.03, 0.076);
  }
  add(head, G.cyl(0.122, 0.155, 0.09, 18), P.mail, 0, -0.125, -0.005);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    add(head, G.sphere(0.009, 8, 6), P.metal, Math.sin(a) * 0.123, 0.072, Math.cos(a) * 0.123);
  }
}

function addBarbute(head, P) {
  add(head, G.dome(0.102, 22, 10), P.armorHi, 0, 0.054, -0.008, 0, 0, 0, 1.0, 1.1, 1.04);
  add(head, G.sphere(0.097, 18, 12), P.armor, 0, -0.022, -0.038, 0, 0, 0, 1.02, 0.93, 0.82);
  for (const s of [-1, 1]) {
    add(head, G.sphere(0.049, 14, 10), P.armor, s * 0.073, -0.03, 0.018, 0, 0, 0, 0.48, 1.12, 0.92);
  }
  add(head, G.torus(0.101, 0.009, 8, 24), P.metal, 0, 0.056, -0.008, Math.PI / 2);
  add(head, G.box(0.014, 0.08, 0.016), P.metal, 0, 0.008, 0.097, 0, 0, 0);
  add(head, G.cyl(0.013, 0.026, 0.048, 10), P.metal, 0, 0.176, -0.012);
}

// ---------------------------------------------------------------------------
// Weapons — held at ARM_GRIP in the right hand
// ---------------------------------------------------------------------------
const GX = 0.075;
const GZ = 0.15;

function wrappedGrip(arm, P, fromY = -0.45, count = 5, step = 0.032) {
  for (let i = 0; i < count; i++) {
    add(arm, G.torus(0.023, 0.008, 6, 12), P.leather, GX, fromY + i * step, GZ, Math.PI / 2);
  }
}

function extrudeShape(shape, depth, bevel = 0.004) {
  const geo = ownGeo(new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 1, curveSegments: 5,
  }));
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function addSoldierWeapon(arm, P, style) {
  if (style === 0) {
    add(arm, G.cyl(0.015, 0.017, 1.48, 12), P.wood, GX, 0.1, GZ);
    add(arm, G.sphere(0.024, 10, 8), P.metal, GX, -0.64, GZ, 0, 0, 0, 1, 1.2, 1);
    add(arm, G.cyl(0.023, 0.023, 0.055, 12), P.metal, GX, 0.8, GZ);
    add(arm, G.cone(0.04, 0.2, 8), P.steel, GX, 0.925, GZ, 0, 0, 0, 1, 1, 0.55);
    add(arm, G.box(0.13, 0.02, 0.02), P.steel, GX, 0.795, GZ);
  } else if (style === 1) {
    add(arm, G.cyl(0.016, 0.018, 1.56, 12), P.wood, GX, 0.12, GZ);
    add(arm, G.sphere(0.025, 10, 8), P.metal, GX, -0.67, GZ, 0, 0, 0, 1, 1.2, 1);
    add(arm, G.cone(0.03, 0.22, 8), P.steel, GX, 0.99, GZ, 0, 0, 0, 1, 1, 0.65);
    const blade = new THREE.Shape();
    blade.moveTo(0, 0.11);
    blade.lineTo(0.125, 0.155);
    blade.quadraticCurveTo(0.2, 0.05, 0.175, -0.06);
    blade.lineTo(0.115, -0.125);
    blade.lineTo(0, -0.06);
    blade.closePath();
    add(arm, extrudeShape(blade, 0.018, 0.003), P.steel, GX + 0.008, 0.73, GZ);
    add(arm, G.cone(0.023, 0.1, 8), P.steel, GX - 0.055, 0.74, GZ, 0, 0, Math.PI / 2);
    add(arm, G.cyl(0.023, 0.023, 0.08, 12), P.metal, GX, 0.73, GZ);
    for (const dy of [-0.14, 0.14]) add(arm, G.box(0.03, 0.11, 0.022), P.metal, GX, 0.73 + dy, GZ);
  } else if (style === 2) {
    add(arm, G.cyl(0.018, 0.02, 1.08, 12), P.wood, GX, 0.02, GZ);
    add(arm, G.sphere(0.03, 10, 8), P.metal, GX, -0.53, GZ, 0, 0, 0, 1, 1.2, 1);
    const blade = new THREE.Shape();
    blade.moveTo(0, 0.115);
    blade.lineTo(0.135, 0.135);
    blade.quadraticCurveTo(0.19, 0.02, 0.155, -0.115);
    blade.lineTo(0.085, -0.175);
    blade.lineTo(0.025, -0.095);
    blade.lineTo(0, -0.045);
    blade.closePath();
    add(arm, extrudeShape(blade, 0.022, 0.003), P.steel, GX + 0.008, 0.4, GZ);
    add(arm, G.box(0.075, 0.085, 0.055), P.armorDark, GX - 0.04, 0.405, GZ);
    add(arm, G.cyl(0.024, 0.024, 0.075, 12), P.metal, GX, 0.405, GZ);
  } else {
    add(arm, G.cyl(0.017, 0.019, 0.96, 12), P.wood, GX, -0.02, GZ);
    add(arm, G.sphere(0.03, 10, 8), P.metal, GX, -0.51, GZ, 0, 0, 0, 1, 1.2, 1);
    add(arm, G.cyl(0.024, 0.024, 0.07, 12), P.metal, GX, 0.4, GZ);
    add(arm, G.sphere(0.072, 16, 12), P.armorDark, GX, 0.47, GZ, 0, 0, 0, 1, 1, 1);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      add(arm, G.box(0.02, 0.17, 0.09), P.metal, GX, 0.47, GZ, 0, a, 0);
      add(arm, G.box(0.022, 0.155, 0.02), P.metal, GX + Math.sin(a) * 0.062, 0.47, GZ + Math.cos(a) * 0.062, 0, a, 0);
    }
    add(arm, G.cone(0.028, 0.11, 8), P.metal, GX, 0.59, GZ);
  }
}

function addTowerHammer(arm, P, style) {
  add(arm, G.cyl(0.024, 0.026, 1.22, 12), P.wood, GX, 0.09, GZ);
  add(arm, G.sphere(0.036, 12, 8), P.metal, GX, -0.54, GZ);
  add(arm, G.cyl(0.03, 0.03, 0.2, 12), P.armorDark, GX, 0.36, GZ);
  add(arm, G.cyl(0.03, 0.03, 0.2, 12), P.armorDark, GX, 0.39, GZ);
  add(arm, G.box(0.035, 0.28, 0.026), P.metal, GX, 0.6, GZ + 0.025);
  wrappedGrip(arm, P, -0.47, 5, 0.035);
  if (style === 0) {
    add(arm, G.cyl(0.098, 0.098, 0.24, 18), P.armorDark, GX, 0.64, GZ, 0, 0, Math.PI / 2);
    for (const s of [-1, 1]) {
      add(arm, G.torus(0.094, 0.016, 8, 20), P.metal, GX + s * 0.108, 0.64, GZ, 0, Math.PI / 2, 0);
    }
    add(arm, G.box(0.22, 0.03, 0.035), P.metal, GX, 0.64, GZ + 0.088);
    add(arm, G.cone(0.032, 0.13, 8), P.metal, GX, 0.77, GZ);
  } else {
    add(arm, G.cyl(0.1, 0.1, 0.2, 12), P.armorDark, GX, 0.65, GZ);
    add(arm, G.box(0.3, 0.11, 0.115), P.metal, GX, 0.65, GZ);
    add(arm, G.cone(0.05, 0.16, 4), P.steel, GX - 0.2, 0.65, GZ, 0, 0, Math.PI / 2);
    add(arm, G.cone(0.03, 0.12, 8), P.metal, GX, 0.79, GZ);
    for (const s of [-1, 1]) add(arm, G.box(0.03, 0.02, 0.13), P.metal, GX + s * 0.1, 0.715, GZ);
  }
}

function addLance(arm, P, color, style) {
  add(arm, G.cyl(0.014, 0.017, 1.28, 12), P.wood, GX, -0.07, GZ);
  add(arm, G.sphere(0.028, 10, 8), P.metal, GX, -0.69, GZ);
  add(arm, G.cone(0.042, 0.09, 10), P.armorDark, GX, -0.2, GZ);
  add(arm, G.cyl(0.022, 0.022, 0.06, 12), P.metal, GX, 0.57, GZ);
  add(arm, G.cone(0.034, 0.2, 8), P.steel, GX, 0.7, GZ, 0, 0, 0, 1, 1, 0.6);
  const shape = new THREE.Shape();
  if (style === 0) {
    shape.moveTo(0, 0);
    shape.lineTo(0.25, 0.055);
    shape.lineTo(0.19, 0.12);
    shape.lineTo(0.25, 0.185);
    shape.lineTo(0, 0.16);
    shape.closePath();
  } else {
    shape.moveTo(0, 0);
    shape.lineTo(0.26, 0.085);
    shape.lineTo(0.05, 0.15);
    shape.closePath();
  }
  add(arm, new THREE.ShapeGeometry(shape), style === 0 ? P.clothAlt : P.cloth, GX + 0.014, 0.24, GZ, 0, 0.12, 0);
  add(arm, G.sphere(0.022, 8, 6), P.metal, GX + 0.012, 0.31, GZ);
  wrappedGrip(arm, P, -0.47, 5, 0.036);
}

function addGreatSword(arm, P) {
  add(arm, G.cyl(0.026, 0.028, 0.22, 12), P.leather, GX, -0.365, GZ);
  add(arm, G.sphere(0.042, 12, 10), P.metal, GX, -0.5, GZ, 0, 0, 0, 1, 1, 0.9);
  add(arm, G.torus(0.031, 0.008, 6, 14), P.metal, GX, -0.47, GZ, Math.PI / 2);
  add(arm, G.box(0.3, 0.04, 0.055), P.metal, GX, -0.235, GZ);
  for (const s of [-1, 1]) add(arm, G.sphere(0.026, 10, 8), P.metal, GX + s * 0.15, -0.235, GZ);
  add(arm, G.box(0.064, 0.86, 0.018), P.steel, GX, 0.23, GZ);
  add(arm, G.box(0.016, 0.77, 0.024), P.armorHi, GX, 0.23, GZ);
  add(arm, G.cone(0.034, 0.15, 4), P.steel, GX, 0.73, GZ, 0, Math.PI / 4, 0, 1, 1, 0.4);
  add(arm, G.sphere(0.012, 8, 6), P.gem, GX, -0.235, GZ + 0.03, 0, 0, 0, 1, 1, 0.6);
}

function addQueenSceptre(arm, P) {
  add(arm, G.cyl(0.013, 0.015, 1.05, 12), P.armorHi, GX, -0.07, GZ);
  wrappedGrip(arm, P, -0.46, 5, 0.035);
  add(arm, G.sphere(0.022, 10, 8), P.metal, GX, -0.62, GZ);
  add(arm, G.cyl(0.03, 0.035, 0.045, 14), P.metal, GX, 0.44, GZ);
  add(arm, G.sphere(0.062, 16, 12), P.metal, GX, 0.53, GZ, 0, 0, 0, 1, 1.05, 1);
  add(arm, G.torus(0.062, 0.012, 8, 20), P.armorHi, GX, 0.53, GZ);
  add(arm, G.sphere(0.026, 12, 8), P.gem, GX, 0.53, GZ + 0.055, 0, 0, 0, 1, 1, 0.6);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    add(arm, G.cone(0.017, 0.085, 6), P.metal, GX + Math.sin(a) * 0.044, 0.615, GZ + Math.cos(a) * 0.044);
    add(arm, G.sphere(0.012, 8, 6), P.gem, GX + Math.sin(a) * 0.044, 0.668, GZ + Math.cos(a) * 0.044);
  }
}

function addJesterStaff(arm, P, style) {
  add(arm, G.cyl(0.014, 0.017, 0.95, 12), P.clothAlt, GX, 0.04, GZ);
  wrappedGrip(arm, P, -0.46, 5, 0.034);
  add(arm, G.sphere(0.026, 10, 8), P.metal, GX, -0.45, GZ);
  if (style === 0) {
    add(arm, G.sphere(0.058, 16, 12), P.skin, GX, 0.55, GZ);
    add(arm, G.sphere(0.02, 10, 8), P.skin, GX, 0.545, GZ + 0.054, 0, 0, 0, 0.8, 1, 0.7);
    for (const s of [-1, 1]) {
      add(arm, G.sphere(0.007, 8, 6), MAT.eye, GX + s * 0.022, 0.565, GZ + 0.05, 0, 0, 0, 1, 1, 0.5);
      add(arm, G.cone(0.024, 0.13, 8), P.cloth, GX + s * 0.035, 0.66, GZ, 0, 0, -s * 0.66);
      add(arm, G.sphere(0.023, 10, 8), P.metal, GX + s * 0.095, 0.71, GZ);
    }
    add(arm, G.cone(0.022, 0.14, 8), P.clothAlt, GX, 0.66, GZ - 0.01, -0.35, 0, 0);
    add(arm, G.sphere(0.024, 10, 8), P.metal, GX, 0.72, GZ - 0.055);
  } else {
    add(arm, G.sphere(0.06, 16, 12), P.metal, GX, 0.56, GZ);
    add(arm, G.torus(0.06, 0.012, 8, 18), P.armorHi, GX, 0.56, GZ, Math.PI / 2);
    add(arm, G.torus(0.06, 0.012, 8, 18), P.armorHi, GX, 0.56, GZ);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      add(arm, G.sphere(0.025, 10, 8), i % 2 ? P.cloth : P.clothAlt, GX + Math.sin(a) * 0.06, 0.56 + Math.cos(a) * 0.045, GZ + 0.03);
    }
    add(arm, G.cone(0.03, 0.14, 8), P.clothAlt, GX, 0.66, GZ);
    add(arm, G.sphere(0.03, 10, 8), P.metal, GX, 0.735, GZ);
  }
}

// ---------------------------------------------------------------------------
// Natural-proportion body, clothing and wear
// ---------------------------------------------------------------------------
// Boots and hooves touch the marble square directly — no chess pedestal.
const BASE_H = 0;

const TORSO_PTS = [
  [0.0, 0.86], [0.142, 0.86], [0.16, 0.9], [0.152, 0.98], [0.156, 1.06],
  [0.174, 1.16], [0.192, 1.26], [0.194, 1.32], [0.176, 1.37], [0.092, 1.405], [0.0, 1.41],
];

const CUIRASS_PTS = [
  [0.0, 0.9], [0.15, 0.9], [0.168, 0.97], [0.166, 1.05], [0.184, 1.16],
  [0.206, 1.26], [0.204, 1.325], [0.18, 1.375], [0.092, 1.41], [0.0, 1.415],
];

const BODICE_PTS = [
  [0.0, 0.92], [0.14, 0.92], [0.148, 1.02], [0.162, 1.14], [0.182, 1.25],
  [0.178, 1.31], [0.148, 1.355], [0.075, 1.38], [0.0, 1.385],
];

function addBelt(fig, P, y, r = 0.16, mat = P.leather, buckle = true, pouch = true) {
  add(fig, G.torus(r, 0.024, 8, 22), mat, 0, y, 0, Math.PI / 2, 0, 0, 1, 0.74, 1);
  if (buckle) {
    add(fig, G.box(0.058, 0.07, 0.028), P.metal, 0, y, r * 0.74 + 0.02);
    add(fig, G.box(0.03, 0.042, 0.034), P.armorDark || P.leather, 0, y, r * 0.74 + 0.028);
  }
  if (pouch) {
    add(fig, G.box(0.085, 0.095, 0.055), P.leather, 0.13, y - 0.065, 0.085, 0.08, -0.52, 0.06);
    add(fig, G.box(0.06, 0.03, 0.02), P.metal, 0.13, y - 0.045, 0.115, 0.08, -0.52, 0.06);
  }
}

function addTunicSkirt(fig, P, opts = {}) {
  const {
    y = 1.0, rTop = 0.158, rBot = 0.212, len = 0.36,
    mat = P.cloth, worn = false, seed = 0,
  } = opts;
  if (!worn) {
    const geo = ownGeo(loftY([
      { y: y - len, rx: rBot, rz: rBot * 0.74 },
      { y: y - len * 0.45, rx: rTop + (rBot - rTop) * 0.6, rz: (rTop + (rBot - rTop) * 0.6) * 0.74 },
      { y, rx: rTop, rz: rTop * 0.74 },
    ], { radial: 24, subdiv: 3, folds: 0.03, foldFreq: 8, foldPhase: seed, uvScale: 2 }));
    add(fig, geo, mat);
    add(fig, G.torus(rBot, 0.013, 6, 24), P.clothAlt, 0, y - len, 0, Math.PI / 2, 0, 0, 1, 0.74, 1);
    // A crisp heraldic band near the hem
    add(fig, G.torus(rBot * 0.975, 0.009, 6, 24), P.metal, 0, y - len * 0.82, 0, Math.PI / 2, 0, 0, 1, 0.74, 1);
    return;
  }
  // Campaign-worn: hacked-short main skirt with uneven surviving flaps,
  // missing sections, mismatched replacements and frayed edges.
  const mainLen = len * 0.62;
  add(fig, ownGeo(loftY([
    { y: y - mainLen, rx: rBot, rz: rBot * 0.74 },
    { y: y - mainLen * 0.4, rx: rTop + (rBot - rTop) * 0.65, rz: (rTop + (rBot - rTop) * 0.65) * 0.74 },
    { y, rx: rTop, rz: rTop * 0.74 },
  ], {
    radial: 22, subdiv: 3, folds: 0.045, foldFreq: 9, foldPhase: seed * 0.7,
    hem: th => 0.016 * Math.sin(7 * th + seed), uvScale: 2,
  })), mat);
  const flaps = 11;
  for (let i = 0; i < flaps; i++) {
    const a = (i / flaps) * Math.PI * 2 + 0.15;
    if ((i * 3 + seed) % 7 === 2 || (i + seed) % 6 === 4) continue; // torn away
    const fl = 0.1 + ((i * 5 + seed * 3) % 5) * 0.038;
    const r = rBot * 0.985;
    const px = Math.sin(a) * r;
    const pz = Math.cos(a) * r * 0.74;
    const m = (i + seed) % 4 === 1 ? P.patch : (i % 3 === 0 ? P.clothAlt : mat);
    add(fig, G.box(0.11, fl, 0.016), m, px, y - mainLen - fl / 2 + 0.012, pz, 0, a, (i % 2 ? 1 : -1) * 0.16);
    if (i % 3 === 0) {
      add(fig, G.box(0.012, 0.024, 0.019), P.stitch, px, y - mainLen - fl + 0.028, pz + 0.004, 0, a, 0.2);
    }
  }
  // Dark split climbing the front of the skirt
  add(fig, G.box(0.026, 0.13, 0.014), P.wear, 0.065, y - mainLen - 0.01, rBot * 0.72, 0, 0.1, 0.12);
}

function addPatch(parent, P, x, y, z, w = 0.08, h = 0.07, rot = 0.18) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.z = rot;
  parent.add(g);
  add(g, G.box(w, h, 0.012), P.patch, 0, 0, 0);
  for (const sy of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      add(g, G.box(0.014, 0.02, 0.016), P.stitch, (i - 1.5) * w * 0.23, sy * h * 0.42, 0.008, 0, 0, sy * 0.25);
    }
  }
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      add(g, G.box(0.018, 0.012, 0.016), P.stitch, sx * w * 0.43, (i - 1) * h * 0.3, 0.008, 0, 0, sx * 0.3);
    }
  }
  // One corner peeling away
  add(g, G.box(w * 0.34, h * 0.22, 0.016), P.patch, w * 0.3, h * 0.42, 0.014, 0.3, 0.2, 0.5);
}

function addMailSkirt(fig, P, y = 0.93, rTop = 0.158, rBot = 0.2, h = 0.22, mat = P.mail) {
  const geo = ownGeo(loftY([
    { y: y - h, rx: rBot, rz: rBot * 0.72 },
    { y: y - h * 0.5, rx: (rTop + rBot) * 0.5, rz: (rTop + rBot) * 0.36 },
    { y, rx: rTop, rz: rTop * 0.72 },
  ], { radial: 22, subdiv: 3, folds: 0.014, foldFreq: 11, uvScale: 2 }));
  add(fig, geo, mat);
}

function buildLegs(fig, P, opts = {}) {
  const { plate = false, worn = false, seed = 0, mesh = false, hoseMats = null } = opts;
  for (const s of [-1, 1]) {
    const legMat = hoseMats ? hoseMats[s < 0 ? 0 : 1] : P.hose;
    // Asymmetric planted stance: one foot set forward, knees softly bent to
    // carry the weight of mail and plate instead of standing at attention.
    const stagger = s > 0 ? 0.032 : -0.022;
    const hip = V(s * (plate ? 0.094 : 0.09), 0.88, -0.004);
    const knee = V(s * 0.108, 0.5, 0.034 + stagger * 0.5 + (worn ? (s > 0 ? 0.01 : -0.006) : 0));
    const ankle = V(s * 0.112, 0.13, stagger);
    if (plate) {
      addLimb(fig, P.hose, 0.062, hip, knee);
      addLimb(fig, P.armor, 0.08, V(s * 0.088, 0.86, 0.014), V(s * 0.108, 0.56, 0.03 + stagger * 0.4));
      add(fig, G.sphere(0.074, 16, 12), P.armorHi, s * 0.108, 0.5, 0.036 + stagger * 0.5, 0, 0, 0, 1, 1, 1.05);
      add(fig, G.torus(0.06, 0.014, 6, 18), P.metal, s * (0.108 + 0.07), 0.5, 0.03 + stagger * 0.5, 0, Math.PI / 2, 0, 1, 1, 0.5);
      addLimb(fig, P.armor, 0.064, V(s * 0.108, 0.47, 0.008 + stagger * 0.4), V(s * 0.112, 0.14, stagger));
      add(fig, G.box(0.032, 0.27, 0.03), P.armorHi, s * 0.112, 0.3, 0.052 + stagger * 0.7, 0.05, 0, 0);
      add(fig, G.box(0.128, 0.022, 0.245), P.sole, s * 0.112, 0.011, 0.078 + stagger);
      add(fig, G.sphere(0.07, 16, 12), P.armorDark, s * 0.112, 0.049, 0.042 + stagger, 0, 0, 0, 1.0, 0.7, 1.95);
      add(fig, G.sphere(0.045, 12, 10), P.armorHi, s * 0.112, 0.029, 0.16 + stagger, 0, 0, 0, 1.0, 0.64, 1.15);
      for (let i = 0; i < 3; i++) {
        add(fig, G.box(0.08, 0.013, 0.012), P.metal, s * 0.112, 0.097 + i * 0.004, 0.075 + stagger + i * 0.045, 0.08, 0, 0);
      }
    } else {
      addLimb(fig, legMat, 0.071, hip, knee);
      add(fig, G.sphere(0.06, 14, 10), legMat, s * 0.108, 0.5, 0.03 + stagger * 0.5, 0, 0, 0, 1.0, 0.95, 1.05);
      add(fig, G.sphere(0.05, 12, 10), plate || mesh ? P.metal : P.hose, s * 0.108, 0.515, 0.08 + stagger * 0.5, 0, 0, 0, 1.05, 0.9, 0.42);
      addLimb(fig, plate || mesh ? P.hose : legMat, 0.052, V(s * 0.108, 0.46, 0), ankle);
      // Boot shaft with a wrapped leather cuff
      addLimb(fig, P.leather, 0.058, V(s * 0.112, 0.23, 0.002 + stagger * 0.8), V(s * 0.112, 0.13, stagger));
      add(fig, G.torus(0.056, 0.013, 6, 16), P.leather, s * 0.112, 0.225, 0.004 + stagger * 0.8, Math.PI / 2, 0, 0);
      add(fig, G.box(0.122, 0.02, 0.235), P.sole, s * 0.112, 0.01, 0.074 + stagger);
      add(fig, G.sphere(0.061, 16, 12), P.leather, s * 0.112, 0.044, 0.04 + stagger, 0, 0, 0, 1.0, 0.7, 1.95);
      add(fig, G.sphere(0.047, 14, 10), P.leather, s * 0.112, 0.03, 0.148 + stagger, 0, 0, 0, 1.0, 0.62, 1.1);
      if (mesh) {
        for (let i = 0; i < 3; i++) {
          add(fig, G.box(0.082, 0.012, 0.01), P.metal, s * 0.1, 0.09 + i * 0.008, 0.075 + i * 0.04, 0.06, 0, 0);
        }
      }
      if (worn) {
        // Mud spatter on the boots and lower hose
        const n = 3 + ((seed + (s > 0 ? 1 : 0)) % 3);
        for (let i = 0; i < n; i++) {
          const a = i * 2.1 + seed + (s > 0 ? 0.7 : 0);
          const yy = 0.085 + (i % 3) * 0.055;
          add(fig, G.sphere(0.03 + (i % 2) * 0.012, 10, 8), P.wear,
            s * 0.1 + Math.sin(a) * 0.05, yy, 0.06 + Math.cos(a) * 0.05,
            0, 0, 0, 1.35, 0.55, 1.2);
        }
        // Field bandage or wrapped strap on one shin
        if (seed % 2 === 0 ? s > 0 : s < 0) {
          for (let i = 0; i < 4; i++) {
            add(fig, G.torus(0.054, 0.012, 6, 14), P.patch, s * 0.1, 0.29 + i * 0.028, 0.004, Math.PI / 2, 0, 0, 1, 0.8, 1);
          }
          add(fig, G.box(0.03, 0.11, 0.015), P.patch, s * 0.1, 0.33, 0.055, 0.05, 0, 0.2);
        }
        // A stitched rent in the hose of the opposite leg
        if (seed % 3 !== 2) {
          add(fig, G.box(0.026, 0.085, 0.014), P.wear, s * 0.09 + (s > 0 ? -0.055 : 0.05), 0.67, 0.035, 0.2, s * 0.4, 0.28);
        }
      }
    }
  }
}

function torsoMat(P, mode) {
  if (mode === 'plate') return P.armor;
  if (mode === 'gown') return P.clothAlt;
  return P.cloth;
}

function addTorso(fig, P, opts = {}) {
  const { mode = 'cloth', worn = false, seed = 0, emblem = 0, female = false } = opts;
  const scaleZ = 0.68;
  if (mode === 'plate') {
    addLathe(fig, TORSO_PTS, P.mail, 0.66, 22, 0.004);
    addLathe(fig, CUIRASS_PTS, P.armor, 0.7, 26, 0.005);
    // Breastplate keel and upper chest highlight
    add(fig, G.sphere(0.13, 18, 12), P.armorHi, 0, 1.265, 0.072, 0.18, 0, 0, 1.08, 0.86, 0.62);
    add(fig, G.box(0.034, 0.3, 0.03), P.armorHi, 0, 1.17, 0.122, -0.12, 0, 0);
    // Besagews / arming points
    for (const s of [-1, 1]) {
      add(fig, G.sphere(0.072, 14, 10), P.armorDark, s * 0.155, 1.18, 0.08, 0, 0, s * 0.3, 0.55, 0.9, 0.45);
    }
    // Fauld: three overlapping lames
    for (let i = 0; i < 3; i++) {
      add(fig, G.cyl(0.168 - i * 0.009, 0.184 - i * 0.006, 0.06, 22), i % 2 ? P.armorDark : P.armor,
        0, 1.005 - i * 0.05, 0, 0, 0, 0, 1, 1, 0.72);
    }
    // Gorget
    add(fig, G.torus(0.084, 0.034, 8, 22), P.armorHi, 0, 1.405, 0.005, Math.PI / 2, 0, 0, 1, 0.9, 1);
    add(fig, G.torus(0.1, 0.014, 6, 22), P.metal, 0, 1.385, 0.005, Math.PI / 2, 0, 0, 1, 0.85, 1);
  } else if (mode === 'gown') {
    // Fitted bodice with a modest neckline and cloth sleeves underneath
    addLathe(fig, BODICE_PTS, P.cloth, 0.7);
    add(fig, G.sphere(0.075, 16, 12), P.skin, 0, 1.345, 0.03, 0, 0, 0, 1.55, 0.62, 0.9);
    // Gold stomacher and trim
    add(fig, G.box(0.084, 0.24, 0.02), P.metal, 0, 1.14, 0.118, -0.07, 0, 0);
    for (let i = 0; i < 4; i++) {
      add(fig, G.sphere(0.019, 10, 8), P.gem, (i % 2 ? 1 : -1) * 0.024, 1.07 + i * 0.065, 0.13, 0, 0, 0, 1, 1, 0.55);
    }
    add(fig, G.torus(0.158, 0.017, 6, 24), P.metal, 0, 1.03, 0, Math.PI / 2, 0, 0, 1, 0.72, 1);
    add(fig, G.torus(0.148, 0.02, 8, 22), P.metal, 0, 1.34, 0.015, Math.PI / 2, 0, 0, 1, 0.72, 1);
    // Necklace with pendant
    add(fig, G.torus(0.062, 0.009, 6, 18), P.metal, 0, 1.38, 0.035, Math.PI / 2 - 0.2, 0, 0, 1, 0.85, 1);
    add(fig, G.sphere(0.02, 10, 8), P.gem, 0, 1.335, 0.098, 0, 0, 0, 1, 1.25, 0.6);
  } else {
    // Padded tunic over a hidden shirt
    addLathe(fig, TORSO_PTS, worn ? P.cloth : P.cloth, scaleZ);
    if (!worn) {
      add(fig, G.box(0.11, 0.5, 0.02), P.clothAlt, 0, 1.16, 0.127, -0.035, 0, 0);
      addEmblem(fig, 0, 1.2, 0.132, P, emblem, 0.72);
      add(fig, G.torus(0.09, 0.028, 8, 20), P.mail, 0, 1.395, 0.004, Math.PI / 2, 0, 0, 1, 0.84, 1);
    } else {
      // Laced collar and a dangling broken lace
      add(fig, G.torus(0.085, 0.018, 6, 18), P.leather, 0, 1.39, 0.022, Math.PI / 2 - 0.15, 0, 0, 1, 0.82, 1);
      add(fig, G.box(0.012, 0.13, 0.014), P.leather, 0.045, 1.31, 0.125, 0.1, 0, 0.24);
      add(fig, G.sphere(0.018, 8, 6), P.leather, 0.062, 1.245, 0.132);
    }
    // Shoulder seams
    for (const s of [-1, 1]) {
      add(fig, G.sphere(0.072, 14, 10), worn ? P.leather : P.clothAlt, s * 0.178, 1.34, 0.002, 0, 0, s * 0.25, 1.0, 0.78, 1.05);
    }
  }
}

function addClaspChain(fig, P, y = 1.3) {
  add(fig, G.torus(0.1, 0.012, 6, 20), P.metal, 0, y, 0.1, 1.15, 0, 0, 1.3, 0.7, 1);
  add(fig, G.sphere(0.024, 10, 8), P.gem, 0, y - 0.02, 0.155, 0, 0, 0, 1, 1, 0.5);
}

// ---------------------------------------------------------------------------
// Shields, orbs and hand props
// ---------------------------------------------------------------------------
function heaterShape(w, h) {
  const s = new THREE.Shape();
  const hw = w / 2, hh = h / 2;
  s.moveTo(-hw, hh * 0.84);
  s.quadraticCurveTo(-hw * 0.92, hh, 0, hh);
  s.quadraticCurveTo(hw * 0.92, hh, hw, hh * 0.84);
  s.quadraticCurveTo(hw * 0.96, 0.02, 0, -hh * 1.08);
  s.quadraticCurveTo(-hw * 0.96, 0.02, -hw, hh * 0.84);
  s.closePath();
  return s;
}

function addShieldWear(g, P, seed) {
  const scuffs = [
    [-0.075, 0.09, 0.12, 0.04, -0.32],
    [0.07, -0.02, 0.15, 0.032, 0.46],
    [0.03, -0.125, 0.1, 0.036, -0.18],
    [-0.04, 0.16, 0.085, 0.03, 0.22],
  ];
  for (let i = 0; i < scuffs.length; i++) {
    if ((seed + i) % 4 === 3) continue;
    const [x, y, w, h, r] = scuffs[i];
    add(g, G.box(w, h, 0.012), P.scuff, x, y, 0.046, 0, 0, r);
    add(g, G.box(w * 0.58, h * 0.5, 0.014), P.wear, x + 0.012, y - 0.01, 0.052, 0, 0, r + 0.22);
  }
  for (let i = 0; i < 3; i++) {
    add(g, G.box(0.01, 0.15 + i * 0.02, 0.012), i % 2 ? P.scuff : P.wear,
      -0.095 + i * 0.075, 0.02 - i * 0.025, 0.05, 0, 0, -0.62 + i * 0.4);
  }
  // Riveted repair plate
  const sx = seed % 2 ? 1 : -1;
  add(g, G.box(0.095, 0.08, 0.017), P.scuff, sx * 0.068, 0.125, 0.052, 0, 0, seed * 0.27);
  for (const dx of [-0.034, 0.0, 0.034]) for (const dy of [-0.026, 0.026]) {
    add(g, G.sphere(0.0085, 8, 6), P.metal, sx * 0.068 + dx, 0.125 + dy, 0.064);
  }
  // Dented boss
  add(g, G.sphere(0.042, 12, 8), P.armorDark, -0.05, -0.1, 0.042, 0, 0, 0, 1.25, 0.9, 0.32);
  // Stitched leather patch
  addPatch(g, P, 0.02, 0.0, 0.05, 0.075, 0.065, -0.35);
}

function makeHeaterShield(P, opts = {}) {
  const { worn = false, seed = 0, emblem = 0, faceMat = P.cloth, scale = 1, rimMat = P.metal } = opts;
  const g = new THREE.Group();
  const rim = new THREE.Mesh(extrudeShape(heaterShape(0.37, 0.46), 0.03, 0.004), rimMat);
  rim.castShadow = rim.receiveShadow = true;
  g.add(rim);
  const face = new THREE.Mesh(extrudeShape(heaterShape(0.325, 0.415), 0.02, 0.003), faceMat);
  face.position.z = 0.018;
  face.castShadow = face.receiveShadow = true;
  g.add(face);
  // Reinforcing spine
  add(g, G.box(0.032, 0.39, 0.018), worn ? P.armorDark : P.metal, 0, -0.005, 0.038);
  addEmblem(g, 0, 0.02, 0.026, P, emblem, 0.92);
  if (worn) addShieldWear(g, P, seed);
  g.scale.setScalar(scale);
  return g;
}

function makeRoundShield(P, opts = {}) {
  const { worn = false, seed = 0, emblem = 0, faceMat = P.cloth, radius = 0.195, scale = 1 } = opts;
  const g = new THREE.Group();
  const R = radius;
  const discGeo = ownGeo(new THREE.CylinderGeometry(R, R, 0.036, 30));
  add(g, discGeo, faceMat, 0, 0, 0, Math.PI / 2, 0, 0);
  // Wooden planks showing around the painted front
  for (let i = -1; i <= 1; i++) {
    const x = i * R * 0.46;
    const half = Math.sqrt(Math.max(0.01, R * R - x * x));
    add(g, G.box(R * 0.44, half * 1.9, 0.014), worn ? P.wood : P.clothAlt, x, 0, 0.02, 0, 0, 0, 1, 1, 1);
  }
  add(g, G.torus(R, 0.019, 8, 30), worn ? P.armorDark : P.metal, 0, 0, 0.004);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    add(g, G.sphere(0.011, 8, 6), P.metal, Math.sin(a) * R * 0.9, Math.cos(a) * R * 0.9, 0.032);
  }
  add(g, G.sphere(0.062, 16, 12), worn ? P.steel : P.armorHi, 0, 0, 0.03, 0, 0, 0, 1, 1, 0.48);
  add(g, G.torus(0.062, 0.011, 6, 18), P.metal, 0, 0, 0.014);
  addEmblem(g, 0, 0, 0.025, P, emblem, 0.72);
  if (worn) {
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + seed;
      add(g, G.box(0.1, 0.03, 0.012), i % 2 ? P.scuff : P.wear, Math.sin(a) * R * 0.45, Math.cos(a) * R * 0.45, 0.042, 0, 0, a);
    }
    addPatch(g, P, (seed % 2 ? 1 : -1) * R * 0.42, -R * 0.2, 0.05, 0.09, 0.075, seed * 0.4);
    // A missing wedge from the rim is suggested by a dark break
    add(g, G.box(0.035, 0.12, 0.05), P.wear, R * 0.82, R * 0.4, 0.0, 0, 0, -0.65);
  }
  g.scale.setScalar(scale);
  return g;
}

function makeTowerShield(P, opts = {}) {
  const { emblem = 0, style = 0 } = opts;
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  const w = 0.38, h = 0.66;
  if (style === 0) {
    shape.moveTo(-w / 2, h / 2 - 0.05);
    shape.quadraticCurveTo(0, h / 2 + 0.035, w / 2, h / 2 - 0.05);
    shape.lineTo(w / 2, -h / 2 + 0.1);
    shape.quadraticCurveTo(0, -h / 2 - 0.06, -w / 2, -h / 2 + 0.1);
    shape.closePath();
  } else {
    shape.moveTo(-w / 2, h / 2 - 0.04);
    shape.lineTo(0, h / 2 + 0.055);
    shape.lineTo(w / 2, h / 2 - 0.04);
    shape.lineTo(w / 2 * 0.82, -h / 2 + 0.12);
    shape.lineTo(0, -h / 2 - 0.065);
    shape.lineTo(-w / 2 * 0.82, -h / 2 + 0.12);
    shape.closePath();
  }
  const rim = new THREE.Mesh(extrudeShape(shape, 0.036, 0.005), P.armorDark);
  rim.castShadow = rim.receiveShadow = true;
  g.add(rim);
  const face = new THREE.Mesh(extrudeShape(shape, 0.022, 0.004), P.cloth);
  face.position.z = 0.02;
  face.scale.set(0.88, 0.9, 1);
  face.castShadow = face.receiveShadow = true;
  g.add(face);
  for (const s of [-1, 1]) {
    add(g, G.box(0.022, h * 0.86, 0.026), P.metal, s * w * 0.42, -0.02, 0.038);
    for (let i = 0; i < 4; i++) add(g, G.sphere(0.011, 8, 6), P.armorHi, s * w * 0.42, h * 0.34 - i * h * 0.22, 0.054);
  }
  add(g, G.box(w * 0.84, 0.024, 0.026), P.metal, 0, h * 0.36, 0.038);
  add(g, G.box(w * 0.84, 0.024, 0.026), P.metal, 0, -h * 0.37, 0.038);
  addEmblem(g, 0, 0.01, 0.036, P, emblem, 1.2);
  if (style === 1) {
    add(g, G.torus(0.085, 0.02, 8, 20), P.metal, 0, 0.01, 0.05);
    add(g, G.sphere(0.05, 14, 10), P.gem, 0, 0.01, 0.062, 0, 0, 0, 1, 1, 0.45);
  }
  return g;
}

function makeKiteShield(P, opts = {}) {
  const { worn = true, seed = 0, emblem = 0, faceMat = P.cloth } = opts;
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  const w = 0.3, h = 0.58;
  shape.moveTo(-w / 2, h / 2);
  shape.quadraticCurveTo(0, h / 2 + 0.025, w / 2, h / 2);
  shape.quadraticCurveTo(w / 2 + 0.025, 0.05, 0, -h / 2);
  shape.quadraticCurveTo(-w / 2 - 0.025, 0.05, -w / 2, h / 2);
  shape.closePath();
  const rim = new THREE.Mesh(extrudeShape(shape, 0.03, 0.004), worn ? P.armorDark : P.metal);
  rim.castShadow = rim.receiveShadow = true;
  g.add(rim);
  const face = new THREE.Mesh(extrudeShape(shape, 0.02, 0.003), faceMat);
  face.position.z = 0.017;
  face.scale.set(0.86, 0.9, 1);
  face.position.y = 0.004;
  face.castShadow = face.receiveShadow = true;
  g.add(face);
  add(g, G.box(0.028, h * 0.8, 0.018), worn ? P.armorDark : P.metal, 0, 0.005, 0.036);
  addEmblem(g, 0, 0.09, 0.028, P, emblem, 0.85);
  if (worn) addShieldWear(g, P, seed);
  return g;
}

function attachShield(shieldArm, group, y = -0.28, z = 0.255, rotY = -0.18, side = -1) {
  group.position.set(side * 0.078, y, z);
  group.rotation.y = rotY;
  shieldArm.add(group);
  return group;
}

function addOrb(arm, P, side = -1) {
  const g = new THREE.Group();
  g.position.set(side * 0.078, -0.35, 0.2);
  arm.add(g);
  add(g, G.sphere(0.08, 20, 14), P.metal, 0, 0, 0, 0, 0, 0, 1, 1, 0.96);
  add(g, G.torus(0.08, 0.013, 8, 24), P.armorHi, 0, 0, 0, Math.PI / 2, 0, 0);
  add(g, G.torus(0.08, 0.011, 8, 24), P.armorHi, 0, 0, 0);
  add(g, G.sphere(0.03, 12, 8), P.gem, 0, 0.02, 0.074, 0, 0, 0, 1, 1, 0.55);
  add(g, G.box(0.018, 0.085, 0.018), P.armorHi, 0, 0.125, 0);
  add(g, G.box(0.07, 0.018, 0.018), P.armorHi, 0, 0.125, 0);
  add(g, G.sphere(0.018, 10, 8), P.gem, 0, 0.168, 0);
  return g;
}

function addJesterBells(arm, P, side = -1) {
  const g = new THREE.Group();
  g.position.set(side * 0.06, -0.31, 0.115);
  g.rotation.z = side * 0.5;
  arm.add(g);
  add(g, G.torus(0.055, 0.016, 6, 18), P.clothAlt, 0, 0, 0, Math.PI / 2, 0, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    add(g, G.sphere(0.024, 10, 8), P.metal, Math.sin(a) * 0.058, -0.025, Math.cos(a) * 0.058);
  }
}

// ---------------------------------------------------------------------------
// Headgear
// ---------------------------------------------------------------------------
function addArmingCap(head, P, mat, worn = false) {
  add(head, G.dome(0.101, 20, 10), mat, 0, 0.028, -0.008, 0.04, 0, 0, 1.0, 1.12, 1.02);
  add(head, G.torus(0.097, 0.012, 6, 20), worn ? P.leather : P.clothAlt, 0, 0.038, -0.006, Math.PI / 2, 0, 0, 1, 1.0, 1);
  if (worn) {
    addPatch(head, P, 0.035, 0.094, 0.065, 0.05, 0.04, 0.3);
  } else {
    add(head, G.sphere(0.018, 10, 8), P.metal, 0, 0.072, 0.086, 0, 0, 0, 1, 1, 0.5);
  }
}

function addHood(head, P, mat, worn = false) {
  add(head, G.dome(0.108, 20, 10), mat, 0, 0.03, -0.012, 0.04, 0, 0, 0.99, 1.09, 1.03);
  add(head, G.sphere(0.106, 18, 14), mat, 0, -0.018, -0.05, 0, 0, 0, 0.99, 1.04, 0.62);
  for (const s of [-1, 1]) {
    add(head, G.sphere(0.044, 12, 10), mat, s * 0.088, -0.052, 0.004, 0, 0, s * 0.1, 0.44, 1.45, 0.96);
  }
  add(head, G.torus(0.087, 0.026, 8, 20), mat, 0, -0.073, -0.008, Math.PI / 2, 0, 0, 1, 0.9, 1);
  // Pointed tail draping behind the shoulder
  addLimb(head, mat, 0.034, V(0, -0.03, -0.072), V(0.02, -0.22, -0.105));
  if (worn) {
    add(head, G.box(0.04, 0.11, 0.014), P.patch, -0.07, -0.11, 0.035, 0, -0.5, 0.2);
    add(head, G.box(0.022, 0.09, 0.016), P.wear, 0.06, -0.02, 0.062, 0.2, 0.4, 0.3);
  }
}

function addKettleDented(head, P, seed = 0) {
  addKettleHelm(head, P, true);
  add(head, G.sphere(0.04, 12, 8), P.armorDark, 0.058, 0.12, 0.042, 0.3, 0, -0.4, 1.15, 0.75, 0.42);
  add(head, G.sphere(0.03, 10, 8), P.armorDark, -0.07, 0.115, -0.015, 0, 0.4, 0.2, 1.1, 0.6, 0.45);
  add(head, G.box(0.085, 0.012, 0.012), P.scuff, -0.035, 0.152, 0.048, 0.1, 0.5, 0.34);
  add(head, G.box(0.095, 0.012, 0.012), P.wear, 0.02, 0.064, 0.168, 0.2, 0, -0.12);
  add(head, G.box(0.06, 0.014, 0.014), P.scuff, 0.075, 0.064, 0.15, 0.1, 0.5, 0.2);
  if (seed % 2 === 1) {
    add(head, G.box(0.024, 0.095, 0.02), P.metal, 0, 0.015, 0.108, 0.05, 0, 0);
  }
  if (seed % 3 === 1) {
    add(head, G.box(0.048, 0.14, 0.016), P.clothAlt, 0.105, -0.045, -0.045, 0, 0.3, 0.24);
    add(head, G.box(0.015, 0.04, 0.018), P.stitch, 0.106, -0.09, -0.035, 0, 0.3, 0.24);
  }
}

function addMailCollar(head, P) {
  add(head, G.torus(0.088, 0.032, 8, 20), P.mail, 0, -0.12, -0.012, Math.PI / 2, 0, 0, 1.05, 0.95, 1.1);
}

function addEyepatch(head, P, side = -1) {
  add(head, G.sphere(0.025, 12, 8), P.leather, side * 0.034, 0.012, 0.087, 0, 0, 0, 1.05, 0.88, 0.3);
  add(head, G.torus(0.095, 0.006, 6, 24), P.leather, 0, 0.012, -0.004, 0, 0, 0.22, 0.95, 0.8, 1.0);
}

function addPlume(head, P, mat = P.clothAlt, h = 0.22, back = 0.13) {
  add(head, G.cyl(0.026, 0.03, 0.075, 12), P.metal, 0, 0.212, -0.02, 0.15, 0, 0);
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    add(head, G.cone(0.046, 0.2 + t * 0.06, 8), i % 2 ? mat : P.cloth,
      0, 0.25 + t * h * 0.62 + i * 0.012, -0.035 - t * back,
      -0.35 - t * 0.55, 0, 0, 0.55, 1, 1.05);
  }
  for (let i = 0; i < 3; i++) {
    add(head, G.sphere(0.035, 10, 8), mat, (i - 1) * 0.018, 0.25 + i * 0.045, -0.015 - i * 0.035, -0.5, 0, 0, 0.5, 1.35, 0.9);
  }
}

function addCrestFan(head, P, mat = P.clothAlt) {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.04);
  shape.quadraticCurveTo(0.03, 0.16, 0.06, 0.24);
  shape.quadraticCurveTo(0.1, 0.1, 0.16, 0.05);
  shape.quadraticCurveTo(0.08, 0.02, 0, -0.04);
  const crest = new THREE.Mesh(extrudeShape(shape, 0.016, 0.003), mat);
  crest.position.set(-0.02, 0.14, 0.02);
  crest.rotation.y = Math.PI / 2;
  crest.castShadow = crest.receiveShadow = true;
  head.add(crest);
  add(head, G.cyl(0.02, 0.024, 0.06, 10), P.metal, 0, 0.2, -0.02, 0, 0, 0.2);
  add(head, G.sphere(0.02, 10, 8), P.metal, 0.07, 0.3, 0.02);
}

// Campaign-worn headgear for the eight foot soldiers. Each column gets a
// different silhouette so the levy reads as individuals, not a uniform.
function addSoldierHeadgear(head, P, index) {
  switch (index % 8) {
    case 0:
      addKettleDented(head, P, index);
      break;
    case 1:
      addCoifBack(head, P);
      addSallet(head, P, true);
      add(head, G.sphere(0.04, 12, 8), P.armorDark, -0.055, 0.11, 0.045, 0.3, 0, 0.5, 1.1, 0.7, 0.42);
      break;
    case 2:
      addCoifBack(head, P);
      addArmingCap(head, P, P.patch, true);
      addMailCollar(head, P);
      break;
    case 3:
      addBarbute(head, P);
      add(head, G.box(0.09, 0.012, 0.014), P.scuff, 0.05, 0.11, 0.062, 0.1, 0.5, 0.42);
      add(head, G.sphere(0.03, 10, 8), P.armorDark, -0.058, 0.095, 0.052, 0.2, 0, 0.3, 1.2, 0.7, 0.4);
      add(head, G.box(0.04, 0.12, 0.014), P.clothAlt, -0.1, -0.04, -0.04, 0, 0.3, -0.2);
      break;
    case 4:
      addBascinetOpen(head, P, true);
      add(head, G.sphere(0.035, 12, 8), P.armorDark, 0.06, 0.14, 0.03, 0.2, 0, -0.3, 1.1, 0.75, 0.45);
      add(head, G.box(0.07, 0.012, 0.012), P.wear, -0.03, 0.12, 0.068, 0.1, 0.3, 0.46);
      break;
    case 5:
      addKettleHelm(head, P, true);
      addMailCollar(head, P);
      add(head, G.box(0.024, 0.1, 0.02), P.metal, 0, 0.012, 0.108, 0.04, 0, 0.03);
      add(head, G.sphere(0.032, 10, 8), P.armorDark, -0.06, 0.1, 0.05, 0.2, 0, 0.5, 1.15, 0.75, 0.42);
      add(head, G.torus(0.163, 0.012, 6, 28), P.wear, 0, 0.06, 0, Math.PI / 2, 0, 0.05, 1, 1, 1.03);
      break;
    case 6:
      addCoifBack(head, P);
      addHood(head, P, P.cloth, true);
      add(head, G.sphere(0.02, 10, 8), P.metal, 0.085, -0.055, 0.06, 0, 0, 0, 1, 1, 0.5);
      break;
    default:
      addCoifBack(head, P);
      addSallet(head, P, true);
      addMailCollar(head, P);
      addEyepatch(head, P, -1);
      add(head, G.box(0.08, 0.012, 0.012), P.scuff, 0.02, 0.12, 0.06, 0.1, 0.25, -0.3);
      break;
  }
}

// ---------------------------------------------------------------------------
// Foot soldier: worn campaign kit, face visible, each one different
// ---------------------------------------------------------------------------
const SOLDIER_SHIELD_STYLES = ['round', 'heater', 'kite'];

function buildSoldier(model, P, profile, index, color, emblem) {
  const fig = new THREE.Group();
  fig.position.y = BASE_H;
  const look = profile.look;
  fig.scale.set(look.build ?? 1, look.height ?? 1, look.build ?? 1);
  model.add(fig);

  buildLegs(fig, P, { worn: true, seed: index });
  addMailSkirt(fig, P, 0.9, 0.155, 0.202, 0.19);
  addTorso(fig, P, { mode: 'cloth', worn: true, seed: index, emblem });
  addTunicSkirt(fig, P, { y: 0.99, len: 0.34 + (index % 3) * 0.02, worn: true, seed: index });
  addBelt(fig, P, 1.0, 0.16, P.leather, true, true);

  // Chest patch, torn sleeve and mud on the tabard
  const px = index % 2 ? 0.07 : -0.075;
  addPatch(fig, P, px, 1.2 - (index % 3) * 0.045, 0.126, 0.08 + (index % 2) * 0.015, 0.07, (index % 3 - 1) * 0.28);
  add(fig, G.box(0.026, 0.12, 0.016), P.wear, -px * 0.9, 1.1, 0.122, 0.1, 0, 0.2);
  addPatch(fig, P, px * 0.6, 0.81, 0.148, 0.07, 0.06, 0.4);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + index;
    add(fig, G.sphere(0.032, 10, 8), P.wear, Math.sin(a) * 0.14, 0.72 + (i % 2) * 0.04, Math.cos(a) * 0.11, 0, 0, 0, 1.3, 0.75, 0.6);
  }

  // Right arm (weapon) and left arm (shield)
  const wArm = makeArm(P, 1, {
    armR: 0.05, upperMat: index % 3 === 0 ? P.mail : P.cloth, foreMat: P.leather,
    handMat: P.leather, shoulderMat: P.leather, shoulderR: 0.072, elbowMat: P.leather, elbowR: 0.05,
  });
  wArm.position.set(0.185, 1.345, 0.0);
  fig.add(wArm);
  // Torn sleeve hanging from the weapon shoulder
  const sleeveTear = index % 4 > 1;
  add(wArm, G.box(0.055, 0.12, 0.02), P.clothAlt, 0.03, -0.17, 0.02, 0.1, 0.2, -0.14);
  if (sleeveTear) {
    add(wArm, G.box(0.026, 0.085, 0.02), P.wear, 0.045, -0.225, 0.03, 0.15, 0.25, -0.2);
    add(wArm, G.box(0.018, 0.09, 0.022), P.patch, 0.032, -0.2, 0.025, 0.12, 0.2, 0.28);
  }
  addSoldierWeapon(wArm, P, index % 4);
  wrappedGrip(wArm, P, -0.49, 4, 0.032);
  // Notch on the haft of some weapons
  if (index % 3 === 0) add(wArm, G.box(0.03, 0.04, 0.028), P.wear, GX, 0.34, GZ);

  const sArm = makeArm(P, -1, {
    armR: 0.05, upperMat: P.cloth, foreMat: P.leather, handMat: P.leather,
    shoulderMat: index % 2 ? P.leather : P.clothAlt, shoulderR: 0.072, elbowMat: P.leather, elbowR: 0.05,
  });
  sArm.position.set(-0.185, 1.345, 0.0);
  fig.add(sArm);
  // A field bandage around the shield forearm
  if (index % 2 === 1) {
    for (let i = 0; i < 3; i++) {
      add(sArm, G.torus(0.046, 0.011, 6, 12), P.patch, -0.052, -0.26 - i * 0.032, 0.078 + i * 0.022, -0.58, 0, 0);
    }
  }

  const style = SOLDIER_SHIELD_STYLES[index % 3];
  let shield;
  if (style === 'round') shield = makeRoundShield(P, { worn: true, seed: index, emblem, faceMat: P.wood, radius: 0.2 });
  else if (style === 'heater') shield = makeHeaterShield(P, { worn: true, seed: index + 2, emblem, faceMat: P.cloth });
  else shield = makeKiteShield(P, { worn: true, seed: index + 5, emblem, faceMat: P.clothAlt });
  attachShield(sArm, shield, style === 'kite' ? -0.24 : -0.28, 0.25, -0.2);

  const head = addHumanHead(fig, P, look, 1.56);
  addSoldierHeadgear(head, P, index);
  // Scarf or neck cloth on a couple of soldiers
  if (index % 3 === 1) {
    add(fig, G.torus(0.09, 0.028, 8, 18), P.clothAlt, 0, 1.44, 0.005, Math.PI / 2, 0, 0, 1, 0.86, 1);
    add(fig, G.box(0.05, 0.14, 0.02), P.clothAlt, 0.09, 1.33, 0.07, 0.1, 0.3, 0.2);
  }

  return { fig, wArm, sArm, head };
}

// ---------------------------------------------------------------------------
// Ranked court figures
// ---------------------------------------------------------------------------
function addPauldron(arm, P, side, big = false) {
  add(arm, G.sphere(big ? 0.118 : 0.1, 18, 14), P.armor, 0, 0.015, 0, 0, 0, 0, 1.06, 0.86, 1.08);
  add(arm, G.sphere(big ? 0.105 : 0.09, 16, 12), P.armorHi, side * 0.012, -0.052, 0.004, 0, 0, side * 0.35, 0.96, 0.78, 1.02);
  add(arm, G.torus(big ? 0.106 : 0.092, 0.013, 6, 20), P.metal, 0, -0.018, 0.002, 0, 0, side * 0.18, 1, 1, 1.03);
  if (big) {
    add(arm, G.sphere(0.032, 12, 8), P.gem, 0.0, 0.01, 0.105, 0, 0, 0, 1, 1, 0.6);
  }
}

function addErmineSpots(fig, P, yTop, yBot, rTop, rBot, zCenter) {
  const rows = [0.2, 0.44, 0.68, 0.88];
  for (const t of rows) {
    const y = yTop + (yBot - yTop) * t;
    const r = rTop + (rBot - rTop) * t;
    for (const x of [-0.065 - t * 0.045, 0.065 + t * 0.045]) {
      const z = zCenter - Math.sqrt(Math.max(0.001, r * r - x * x)) + 0.012;
      add(fig, G.box(0.044, 0.052, 0.012), P.furDark, x, y, z, 0, -Math.asin(x / r), 0.1);
      add(fig, G.box(0.012, 0.06, 0.014), P.furDark, x + 0.012, y + 0.028, z + 0.002, 0, -Math.asin(x / r), 0.35);
    }
  }
}

function buildRook(model, P, profile, index, color, emblem) {
  const fig = new THREE.Group();
  fig.position.y = BASE_H;
  const look = profile.look;
  fig.scale.set(look.build ?? 1, look.height ?? 1, look.build ?? 1);
  model.add(fig);

  buildLegs(fig, P, { plate: true });
  addTorso(fig, P, { mode: 'plate' });

  // Heraldic tabard hanging from the belt and a full-length guard's cloak
  add(fig, G.box(0.245, 0.5, 0.022), P.cloth, 0, 0.92, 0.142, 0.015, 0, 0);
  add(fig, G.box(0.245, 0.5, 0.022), P.cloth, 0, 0.92, -0.138, -0.015, 0, 0);
  for (const s of [-1, 1]) {
    add(fig, G.box(0.02, 0.5, 0.024), P.metal, s * 0.116, 0.92, 0.146);
    add(fig, G.box(0.02, 0.5, 0.024), P.metal, s * 0.116, 0.92, -0.142);
  }
  addEmblem(fig, 0, 0.96, 0.158, P, emblem, 0.9);
  add(fig, G.torus(0.24, 0.016, 6, 22), P.metal, 0, 0.68, 0.0, Math.PI / 2, 0, 0, 1, 0.44, 1);
  addBelt(fig, P, 1.0, 0.172, P.leather, true, true);

  addCloak(fig, P, 0.2, 0.315, 0.82, 0.93, -0.04, 0.02, P.clothAlt, false);
  add(fig, G.torus(0.315, 0.013, 6, 26, Math.PI), P.metal, 0, 0.52, -0.04, -Math.PI / 2, 0, 0);
  add(fig, G.torus(0.172, 0.036, 10, 24, Math.PI), P.fur, 0, 1.368, -0.02, Math.PI / 2, 0, 0, 1.02, 1, 1.12);

  const wArm = makeArm(P, 1, {
    armR: 0.064, upperMat: P.armor, foreMat: P.armorHi, handMat: P.leather, shoulderMat: P.armor,
    shoulderR: 0.092, elbowMat: P.armorDark, cuff: true, cuffMat: P.metal,
  });
  wArm.position.set(0.205, 1.34, 0);
  fig.add(wArm);
  addPauldron(wArm, P, 1, true);
  addTowerHammer(wArm, P, index % 2);

  const sArm = makeArm(P, -1, {
    armR: 0.064, upperMat: P.armor, foreMat: P.armorHi, handMat: P.leather, shoulderMat: P.armor,
    shoulderR: 0.092, elbowMat: P.armorDark, cuff: true, cuffMat: P.metal,
  });
  sArm.position.set(-0.205, 1.34, 0);
  fig.add(sArm);
  addPauldron(sArm, P, -1, true);
  const shield = makeTowerShield(P, { emblem, style: index % 2 });
  attachShield(sArm, shield, -0.29, 0.265, -0.15);

  const head = addHumanHead(fig, P, look, 1.56);
  if (index === 0) {
    addBascinetOpen(head, P, false);
    addPlume(head, P, index % 2 ? P.cloth : P.clothAlt, 0.25, 0.15);
    add(head, G.torus(0.112, 0.012, 6, 24), P.metal, 0, 0.075, -0.012, Math.PI / 2, 0, 0, 1, 0.9, 1);
  } else {
    addBarbute(head, P);
    addCrestFan(head, P, P.clothAlt);
    add(head, G.torus(0.112, 0.012, 6, 24), P.metal, 0, 0.065, -0.008, Math.PI / 2, 0, 0, 1, 0.9, 1);
    add(head, G.sphere(0.022, 10, 8), P.gem, 0, 0.068, 0.112, 0, 0, 0, 1, 1, 0.55);
  }
  // A second cascade of cloth at the back of the cloak for movement
  addCloak(fig, P, 0.12, 0.26, 0.5, 0.72, -0.075, 0.12, P.cloth, false);
  return { fig, wArm, sArm, head };
}

function addJesterCap(head, P, index) {
  const c1 = P.cloth, c2 = P.clothAlt;
  add(head, G.torus(0.097, 0.016, 8, 24), P.leather, 0, 0.052, -0.004, Math.PI / 2, 0, 0, 1, 0.94, 1);
  // Soft, drooping cloth tails weighted with small bells: a real court fool's
  // hood rather than rigid cone horns.
  add(head, G.dome(0.101, 20, 10), c1, 0, 0.034, -0.01, 0.04, 0, 0, 1.0, 1.04, 1.02);
  add(head, G.sphere(0.102, 18, 14), c1, 0, -0.018, -0.048, 0, 0, 0, 0.99, 1.02, 0.62);
  if (index % 2 === 0) {
    for (const s of [-1, 1]) {
      const mat = s < 0 ? c2 : c1;
      add(head, ownGeo(tube([
        V(s * 0.03, 0.078, -0.008), V(s * 0.092, 0.13, -0.018),
        V(s * 0.132, 0.11, -0.07), V(s * 0.142, 0.058, -0.115),
      ], [0.04, 0.036, 0.025, 0.012], { radial: 10, steps: 8 })), mat);
      add(head, G.sphere(0.019, 10, 8), P.metal, s * 0.142, 0.046, -0.118);
    }
  } else {
    // Low asymmetric coxcomb with one long tail and a few small bells.
    addLimb(head, c2, 0.042, V(0.01, 0.105, 0.0), V(0.055, 0.185, -0.055));
    addLimb(head, c2, 0.033, V(0.055, 0.185, -0.055), V(0.095, 0.17, -0.17));
    addLimb(head, c1, 0.024, V(0.095, 0.17, -0.17), V(0.088, 0.12, -0.28));
    for (let i = 0; i < 3; i++) {
      const p = i === 0 ? [0.05, 0.2, -0.05] : i === 1 ? [0.105, 0.18, -0.15] : [0.093, 0.13, -0.27];
      add(head, G.sphere(0.017, 10, 8), P.metal, p[0], p[1], p[2]);
    }
    for (let i = 0; i < 4; i++) {
      const a = -0.7 + i * 0.45;
      add(head, G.sphere(0.012, 8, 6), i % 2 ? P.metal : P.gem, Math.sin(a) * 0.092, 0.069 + Math.cos(a) * 0.055, 0.04 + Math.cos(a) * 0.05);
    }
    add(head, G.box(0.12, 0.24, 0.018), c2, -0.055, -0.12, -0.06, 0.15, 0.55, 0.18);
  }
  add(head, G.torus(0.09, 0.006, 6, 20), c2, 0, 0.032, -0.006, Math.PI / 2 + 0.12, 0, 0, 1, 0.95, 1);
}

function buildBuffoon(model, P, profile, index, color, emblem) {
  const fig = new THREE.Group();
  fig.position.y = BASE_H;
  const look = profile.look;
  fig.scale.set(look.build ?? 1, look.height ?? 1, look.build ?? 1);
  model.add(fig);

  buildLegs(fig, P, { hoseMats: [P.cloth, P.clothAlt], seed: index + 3 });
  // Curled poulaine shoes with a bell on each toe
  for (const s of [-1, 1]) {
    add(fig, G.cone(0.04, 0.16, 10), s < 0 ? P.clothAlt : P.cloth, s * 0.1, 0.075, 0.235, 1.38, 0, s * 0.08);
    add(fig, G.sphere(0.025, 10, 8), P.metal, s * 0.1, 0.1, 0.352);
  }

  addTorso(fig, P, { mode: 'cloth', emblem });
  // Motley diamonds over the doublet front and shoulders
  const diamonds = [
    [-0.075, 1.29, 0.1], [0.075, 1.29, 0.1], [-0.02, 1.17, 0.128], [0.095, 1.1, 0.105],
    [-0.095, 1.1, 0.105], [0.02, 1.02, 0.126],
  ];
  for (let i = 0; i < diamonds.length; i++) {
    const [x, y, z] = diamonds[i];
    add(fig, G.box(0.085, 0.085, 0.014), i % 2 ? P.clothAlt : P.cloth, x, y, z, 0, 0, Math.PI / 4);
  }
  addTunicSkirt(fig, P, { y: 0.99, len: 0.27, mat: P.clothAlt, worn: false });
  // Scalloped points with bells around the tunic hem
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const r = 0.208;
    const px = Math.sin(a) * r, pz = Math.cos(a) * r * 0.74;
    add(fig, G.cone(0.042, 0.11, 8), i % 2 ? P.cloth : P.clothAlt, px, 0.665, pz, 0, a, 0, 1, 1, 0.55);
    add(fig, G.sphere(0.02, 8, 6), P.metal, px * 0.96, 0.6, pz * 0.96);
  }
  addBelt(fig, P, 1.0, 0.17, P.clothAlt, true, false);
  for (let i = 0; i < 4; i++) {
    const a = 0.5 + i * 1.15;
    add(fig, G.sphere(0.022, 8, 6), P.metal, Math.sin(a) * 0.17, 0.955, Math.cos(a) * 0.127);
  }

  // Restrained linen ruff collar
  add(fig, G.torus(0.095, 0.032, 10, 24), P.ruff, 0, 1.402, 0.0, Math.PI / 2, 0, 0, 1, 0.8, 1);
  add(fig, G.torus(0.114, 0.026, 10, 24), P.ruff, 0, 1.386, 0.0, Math.PI / 2, 0, 0, 1, 0.78, 1);
  add(fig, G.torus(0.132, 0.018, 8, 24), P.ruff, 0, 1.368, 0.0, Math.PI / 2, 0, 0, 1, 0.76, 1);

  const wArm = makeArm(P, 1, {
    armR: 0.05, upperMat: P.cloth, foreMat: P.clothAlt, handMat: P.skin, shoulderMat: P.cloth,
    shoulderR: 0.075, elbowMat: P.clothAlt, cuff: true, cuffMat: P.metal,
  });
  wArm.position.set(0.185, 1.34, 0);
  fig.add(wArm);
  add(wArm, G.box(0.07, 0.07, 0.012), P.clothAlt, 0.035, -0.1, 0.045, 0, 0, Math.PI / 4);
  addJesterStaff(wArm, P, index % 2);

  const sArm = makeArm(P, -1, {
    armR: 0.05, upperMat: P.clothAlt, foreMat: P.cloth, handMat: P.skin, shoulderMat: P.clothAlt,
    shoulderR: 0.075, elbowMat: P.cloth, cuff: true, cuffMat: P.metal,
  });
  sArm.position.set(-0.185, 1.34, 0);
  fig.add(sArm);
  add(sArm, G.box(0.068, 0.068, 0.012), P.cloth, -0.035, -0.1, 0.045, 0, 0, Math.PI / 4);
  addJesterBells(sArm, P, -1);
  // Fool's slender dagger in the left hand
  add(sArm, G.cyl(0.015, 0.018, 0.13, 10), P.leather, -0.078, -0.39, 0.2);
  add(sArm, G.box(0.11, 0.022, 0.028), P.metal, -0.078, -0.32, 0.2);
  add(sArm, G.box(0.024, 0.25, 0.012), P.steel, -0.078, -0.2, 0.2);
  add(sArm, G.cone(0.017, 0.07, 6), P.steel, -0.078, -0.055, 0.2);

  const head = addHumanHead(fig, P, look, 1.56);
  addJesterCap(head, P, index);
  // A short motley collar cape behind the ruff
  addCloak(fig, P, 0.12, 0.22, 0.26, 1.25, -0.04, 0.08, index % 2 ? P.clothAlt : P.cloth, false);
  return { fig, wArm, sArm, head };
}

function buildQueen(model, P, profile, index, color, emblem) {
  const fig = new THREE.Group();
  fig.position.y = BASE_H;
  const look = profile.look;
  fig.scale.set(look.build ?? 1, look.height ?? 1, look.build ?? 1);
  model.add(fig);

  // Floor-length gown: a natural waist and hips under a restrained heavy silk
  // skirt rather than a wide bell-shaped chess base.
  const skirtPts = [
    [0.0, 0.04], [0.292, 0.04], [0.283, 0.11], [0.247, 0.42], [0.205, 0.75], [0.158, 1.02], [0.0, 1.02],
  ];
  addLathe(fig, skirtPts, P.cloth, 0.78, 34, 0.032);
  add(fig, G.torus(0.29, 0.013, 8, 34), P.metal, 0, 0.053, 0, Math.PI / 2, 0, 0, 1, 0.78, 1);
  add(fig, G.torus(0.282, 0.007, 6, 34), P.clothAlt, 0, 0.09, 0, Math.PI / 2, 0, 0, 1, 0.78, 1);
  // Embroidered gold motifs down the skirt
  for (let i = 0; i < 5; i++) {
    const y = 0.2 + i * 0.17;
    const r = 0.272 - i * 0.024;
    add(fig, G.box(0.034, 0.065, 0.012), P.metal, 0, y, r * 0.78 + 0.011, -0.15, 0, Math.PI / 4);
    add(fig, G.sphere(0.012, 8, 6), P.gem, 0, y, r * 0.78 + 0.02);
  }
  // Front overskirt in the accent cloth, edged in gold
  const overGeo = ownGeo(loftY([
    { y: 0.04, rx: 0.284, rz: 0.224 },
    { y: 0.5, rx: 0.218, rz: 0.176 },
    { y: 0.99, rx: 0.16, rz: 0.13 },
  ], {
    radial: 18, subdiv: 4, arc: [-0.62, 0.62], folds: 0.024, foldFreq: 7,
    hem: th => 0.011 * Math.sin(5 * th), uvScale: 2,
  }));
  add(fig, overGeo, P.clothAlt);
  for (const s of [-1, 1]) {
    addLimb(fig, P.metal, 0.011, V(s * 0.09, 0.99, 0.137), V(s * 0.165, 0.045, 0.184));
  }
  // Short train pooling behind her
  add(fig, G.sphere(0.19, 18, 12), P.clothAlt, 0, 0.08, -0.22, 0, 0, 0, 1.3, 0.24, 1.18);
  add(fig, G.torus(0.225, 0.011, 6, 26), P.metal, 0, 0.098, -0.23, Math.PI / 2, 0, 0, 1, 0.85, 1);

  addTorso(fig, P, { mode: 'gown' });

  // Royal mantle with ermine collar, falling to the ground behind
  addCloak(fig, P, 0.15, 0.35, 1.12, 0.83, -0.055, 0.02, P.clothAlt, false);
  add(fig, G.torus(0.35, 0.014, 6, 28, Math.PI), P.metal, 0, 0.27, -0.055, -Math.PI / 2, 0, 0);
  add(fig, G.torus(0.138, 0.034, 10, 24, Math.PI), P.fur, 0, 1.37, -0.02, Math.PI / 2, 0, 0, 1.02, 1, 1.12);
  addErmineSpots(fig, P, 1.33, 0.32, 0.16, 0.34, -0.055);
  addClaspChain(fig, P, 1.3);

  const wArm = makeArm(P, 1, {
    armR: 0.046, upperMat: P.cloth, foreMat: P.clothAlt, handMat: P.skin, shoulderMat: P.clothAlt,
    shoulderR: 0.07, elbowMat: P.cloth, cuff: true, cuffMat: P.metal,
  });
  wArm.position.set(0.17, 1.335, 0);
  fig.add(wArm);
  add(wArm, G.sphere(0.072, 14, 10), P.clothAlt, 0.01, 0.008, 0, 0, 0, 0, 1.05, 0.8, 1.05);
  // Hanging bell sleeve
  add(wArm, G.box(0.1, 0.3, 0.03), P.clothAlt, 0.115, -0.47, 0.075, -0.12, 0, -0.24);
  add(wArm, G.box(0.11, 0.03, 0.036), P.metal, 0.15, -0.6, 0.09, -0.12, 0, -0.24);
  addQueenSceptre(wArm, P);

  const sArm = makeArm(P, -1, {
    armR: 0.046, upperMat: P.clothAlt, foreMat: P.cloth, handMat: P.skin, shoulderMat: P.cloth,
    shoulderR: 0.07, elbowMat: P.clothAlt, cuff: true, cuffMat: P.metal,
  });
  sArm.position.set(-0.17, 1.335, 0);
  fig.add(sArm);
  add(sArm, G.sphere(0.07, 14, 10), P.cloth, 0.0, 0.008, 0, 0, 0, 0, 1.05, 0.8, 1.05);
  add(sArm, G.box(0.1, 0.3, 0.03), P.cloth, -0.125, -0.47, 0.075, -0.12, 0, 0.24);
  add(sArm, G.box(0.11, 0.03, 0.036), P.metal, -0.16, -0.6, 0.09, -0.12, 0, 0.24);
  addOrb(sArm, P, -1);

  const head = addHumanHead(fig, P, look, 1.56);
  head.scale.set(0.86, 0.91, 0.88);
  // Veil for the Obsidian queen, tiara for the Marble queen
  if (color === 'b') {
    const veilGeo = ownGeo(new THREE.CylinderGeometry(0.102, 0.17, 0.4, 18, 1, true, Math.PI * 0.5, Math.PI));
    add(head, veilGeo, P.clothAlt, 0, -0.11, -0.02, 0, 0, 0, 1.02, 1, 0.9);
    add(head, G.torus(0.104, 0.009, 6, 24), P.metal, 0, 0.058, -0.012, Math.PI / 2, 0, 0, 1, 0.92, 1);
    addCrown(head, P, 0.07, 6, 0.044);
  } else {
    addCrown(head, P, 0.07, 6, 0.046);
    add(head, G.torus(0.097, 0.007, 6, 24), P.metal, 0, 0.015, -0.004, Math.PI / 2, 0, 0, 1, 0.95, 1);
    add(head, G.sphere(0.016, 10, 8), P.gem, 0.084, 0.02, 0.03, 0, 0, 0, 1, 1, 0.6);
  }
  return { fig, wArm, sArm, head };
}

function buildKing(model, P, profile, index, color, emblem) {
  const fig = new THREE.Group();
  fig.position.y = BASE_H;
  const look = profile.look;
  fig.scale.set(look.build ?? 1, look.height ?? 1, look.build ?? 1);
  model.add(fig);

  buildLegs(fig, P, { plate: true });
  addTorso(fig, P, { mode: 'plate' });
  // Gold filigree on the breastplate
  add(fig, G.box(0.05, 0.26, 0.02), P.metal, 0, 1.23, 0.128, -0.14, 0, 0);
  addEmblem(fig, 0, 1.25, 0.125, P, emblem, 0.62);

  // Long royal tabard front and back
  add(fig, G.box(0.248, 0.6, 0.024), P.cloth, 0, 0.9, 0.142, 0.02, 0, 0);
  add(fig, G.box(0.248, 0.6, 0.024), P.cloth, 0, 0.9, -0.14, -0.02, 0, 0);
  for (const s of [-1, 1]) {
    add(fig, G.box(0.02, 0.6, 0.026), P.metal, s * 0.12, 0.9, 0.146);
    add(fig, G.box(0.02, 0.6, 0.026), P.metal, s * 0.12, 0.9, -0.144);
  }
  addEmblem(fig, 0, 0.94, 0.16, P, emblem, 0.94);
  addBelt(fig, P, 1.0, 0.176, P.leather, true, true);

  // Great fur-trimmed royal mantle
  addCloak(fig, P, 0.21, 0.365, 1.24, 0.77, -0.06, 0.02, P.clothAlt, false);
  add(fig, G.torus(0.365, 0.015, 6, 30, Math.PI), P.metal, 0, 0.16, -0.06, -Math.PI / 2, 0, 0);
  add(fig, G.torus(0.18, 0.038, 10, 26, Math.PI), P.fur, 0, 1.374, -0.02, Math.PI / 2, 0, 0, 1.02, 1, 1.14);
  addErmineSpots(fig, P, 1.34, 0.2, 0.2, 0.355, -0.06);
  // Second fold of the mantle over the shoulders
  addCloak(fig, P, 0.225, 0.285, 0.32, 1.2, -0.03, 0.05, P.cloth, false);
  addClaspChain(fig, P, 1.31);

  const wArm = makeArm(P, 1, {
    armR: 0.068, upperMat: P.armor, foreMat: P.armorHi, handMat: P.leather, shoulderMat: P.armor,
    shoulderR: 0.098, elbowMat: P.armorDark, cuff: true, cuffMat: P.metal,
  });
  wArm.position.set(0.215, 1.34, 0);
  fig.add(wArm);
  addPauldron(wArm, P, 1, true);
  add(wArm, G.torus(0.07, 0.016, 6, 18), P.metal, 0.0, 0.01, 0.0, 0, 0, Math.PI / 2, 1, 1, 1.25);
  addGreatSword(wArm, P);

  const sArm = makeArm(P, -1, {
    armR: 0.068, upperMat: P.armor, foreMat: P.armorHi, handMat: P.leather, shoulderMat: P.armor,
    shoulderR: 0.098, elbowMat: P.armorDark, cuff: true, cuffMat: P.metal,
  });
  sArm.position.set(-0.215, 1.34, 0);
  fig.add(sArm);
  addPauldron(sArm, P, -1, true);
  addOrb(sArm, P, -1);

  const head = addHumanHead(fig, P, look, 1.56);
  addCrown(head, P, 0.074, 8, 0.092);
  add(head, G.torus(0.097, 0.008, 6, 24), P.metal, 0, 0.022, -0.004, Math.PI / 2, 0, 0, 1, 0.95, 1);
  for (let i = 0; i < 4; i++) {
    add(head, G.sphere(0.011, 8, 6), P.gem, (i - 1.5) * 0.046, 0.03, 0.083 - Math.abs(i - 1.5) * 0.012);
  }
  return { fig, wArm, sArm, head };
}

// ---------------------------------------------------------------------------
// Armoured warhorse and rider (cavalry)
// ---------------------------------------------------------------------------
function buildHorseLeg(fig, P, side, front, armored) {
  const x = side * (front ? 0.135 : 0.15);
  const zHip = front ? 0.24 : -0.28;
  const zKnee = front ? 0.27 : -0.36;
  const zFet = front ? 0.27 : -0.29;
  const kneeY = front ? 0.5 : 0.52;
  const hip = V(x, 0.92, zHip);
  const knee = V(x, kneeY, zKnee);
  const fet = V(x, 0.15, zFet);
  // Thigh / gaskin, with a muscular upper mass
  addLimb(fig, P.horse, front ? 0.068 : 0.082, hip, knee);
  add(fig, G.sphere(front ? 0.085 : 0.1, 14, 10), P.horse, x, front ? 0.8 : 0.82, (zHip + zKnee) / 2, 0, 0, 0, 0.85, 1.2, 1.0);
  add(fig, G.sphere(0.055, 12, 10), P.horse, x, kneeY, zKnee);
  // Cannon bone and fetlock
  addLimb(fig, P.horse, 0.036, knee, fet);
  add(fig, G.sphere(0.046, 12, 8), P.horse, x, 0.155, zFet);
  // Hoof
  add(fig, G.cyl(0.046, 0.06, 0.085, 14), P.hoof, x, 0.0425, zFet + 0.012, 0, 0, 0, 1, 1, 0.95);
  add(fig, G.cyl(0.058, 0.062, 0.014, 14), P.armorDark, x, 0.092, zFet + 0.012);
  if (armored) {
    // Plate greaves with knee cops
    addLimb(fig, P.armor, 0.05, V(x, kneeY - 0.03, zKnee + 0.008), V(x, 0.19, zFet + 0.008));
    add(fig, G.sphere(0.062, 14, 10), P.armorHi, x, kneeY, zKnee + 0.015);
    add(fig, G.torus(0.06, 0.011, 6, 16), P.metal, x, kneeY, zKnee + 0.02, Math.PI / 2, 0, 0, 1, 1, 0.7);
    add(fig, G.box(0.026, 0.24, 0.022), P.armorHi, x, 0.36, zFet + 0.045, front ? 0.02 : 0.12, 0, 0);
  } else {
    // Leather tendon wraps
    for (let i = 0; i < 2; i++) {
      add(fig, G.torus(0.044, 0.011, 6, 14), P.leather, x, 0.25 + i * 0.1, zFet + 0.004, Math.PI / 2, 0, 0);
    }
    add(fig, G.sphere(0.03, 10, 8), P.metal, x, kneeY, zKnee + 0.05);
  }
}

function buildKnight(model, P, profile, index, color, emblem, gv) {
  const fig = new THREE.Group();
  fig.position.y = BASE_H;
  const look = profile.look;
  const style = index % 2; // 0 = full plate barding, 1 = caparison & partial barding
  fig.scale.set(look.build ?? 1, (look.height ?? 1) * 0.985, look.build ?? 1);
  model.add(fig);

  // ---- Horse anatomy ------------------------------------------------------
  add(fig, G.sphere(0.27, 22, 16), P.horse, 0, 1.0, -0.03, 0, 0, 0, 0.64, 0.74, 1.4);
  add(fig, G.sphere(0.22, 20, 14), P.horse, 0, 1.01, 0.25, 0, 0, 0, 0.76, 0.88, 0.92);
  add(fig, G.sphere(0.235, 20, 14), P.horse, 0, 1.04, -0.27, 0, 0, 0, 0.78, 0.88, 0.98);
  add(fig, G.sphere(0.2, 18, 12), P.horse, 0, 0.95, -0.04, 0, 0, 0, 0.7, 0.7, 1.45);
  // Neck and crest
  addLimb(fig, P.horse, 0.115, V(0, 1.1, 0.24), V(0, 1.44, 0.4));
  add(fig, G.sphere(0.125, 16, 12), P.horse, 0, 1.32, 0.35, 0.3, 0, 0, 0.72, 1.2, 0.95);
  // Mane
  if (style === 0) {
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      add(fig, G.sphere(0.048, 12, 8), P.mane, (i % 2 ? 0.012 : -0.012), 1.2 + t * 0.35, 0.15 + t * 0.2,
        0.2, 0, 0, 0.5, 1.15, 1.45);
    }
  } else {
    addLimb(fig, P.mane, 0.03, V(0, 1.24, 0.16), V(0, 1.52, 0.3));
    addLimb(fig, P.mane, 0.028, V(0, 1.52, 0.3), V(0, 1.66, 0.28));
    for (let i = 0; i < 3; i++) {
      add(fig, G.torus(0.036, 0.008, 6, 14), P.metal, 0, 1.3 + i * 0.09, 0.2 + i * 0.04, 0.4, 0, 0);
    }
  }

  // Four legs in a natural walking stance
  for (const s of [-1, 1]) {
    buildHorseLeg(fig, P, s, true, style === 0);
    buildHorseLeg(fig, P, s, false, style === 0);
  }

  // Tail
  addLimb(fig, P.mane, 0.045, V(0, 1.13, -0.44), V(0, 0.9, -0.56));
  addLimb(fig, P.mane, 0.038, V(0, 0.9, -0.56), V(0, 0.64, -0.6));
  addLimb(fig, P.mane, 0.032, V(0, 0.64, -0.6), V(0, 0.43, -0.57));
  add(fig, G.sphere(0.045, 12, 10), P.mane, 0, 0.38, -0.56, 0, 0, 0, 0.8, 1.5, 0.8);
  if (style === 1) add(fig, G.torus(0.045, 0.01, 6, 14), P.metal, 0, 0.75, -0.59, 0, 0, 0.35);

  // ---- Barding ------------------------------------------------------------
  // Caparison cloth wrapped over the back and flanks
  const capGeo = ownGeo(new THREE.CylinderGeometry(0.228, 0.243, 0.64, 20, 1, true, Math.PI * 0.42, Math.PI * 1.16));
  add(fig, capGeo, P.cloth, 0, 1.0, -0.02, Math.PI / 2, 0, 0);
  // Gold edge on the caparison
  add(fig, G.box(0.016, 0.64, 0.016), P.metal, 0.238, 0.935, -0.02, 0, 0, 0.12);
  add(fig, G.box(0.016, 0.64, 0.016), P.metal, -0.238, 0.935, -0.02, 0, 0, -0.12);
  if (style === 1) {
    // Long side drape with a heraldic repeat
    for (const s of [-1, 1]) {
      add(fig, G.box(0.022, 0.26, 0.46), P.clothAlt, s * 0.24, 0.82, -0.06, 0, 0, s * 0.05);
      add(fig, G.box(0.026, 0.03, 0.48), P.metal, s * 0.245, 0.69, -0.06);
      add(fig, G.sphere(0.028, 10, 8), P.gem, s * 0.252, 0.83, -0.1, 0, 0, 0, 0.5, 1, 1);
      const eg = new THREE.Group();
      eg.position.set(s * 0.255, 0.82, 0.04);
      eg.rotation.y = s * Math.PI / 2;
      fig.add(eg);
      addEmblem(eg, 0, 0, 0, P, emblem, 0.62);
    }
  }
  // Caparison emblems on both flanks
  for (const s of [-1, 1]) {
    const eg = new THREE.Group();
    eg.position.set(s * 0.234, 1.01, -0.16);
    eg.rotation.y = s * Math.PI / 2;
    fig.add(eg);
    addEmblem(eg, 0, 0, 0, P, emblem, 0.68);
  }

  if (style === 0) {
    // Steel peytral on the chest
    add(fig, G.sphere(0.215, 22, 16), P.armor, 0, 0.985, 0.3, 0.1, 0, 0, 0.8, 0.78, 0.62);
    add(fig, G.sphere(0.105, 16, 12), P.armorHi, 0, 1.105, 0.35, 0.22, 0, 0, 1.15, 0.9, 0.55);
    add(fig, G.box(0.036, 0.25, 0.03), P.metal, 0, 0.99, 0.445, 0.14, 0, 0);
    addEmblem(fig, 0, 1.0, 0.447, P, emblem, 0.68);
    for (const s of [-1, 1]) {
      add(fig, G.sphere(0.17, 16, 12), P.armorDark, s * 0.13, 1.0, -0.1, 0, 0, 0, 0.42, 0.84, 1.1);
      add(fig, G.torus(0.16, 0.014, 6, 20), P.metal, s * 0.155, 1.0, -0.1, 0, 0, s * 0.12, 0.42, 0.84, 1.05);
      add(fig, G.torus(0.095, 0.013, 6, 18), P.metal, s * 0.135, 0.965, 0.31, 0.1, s * 0.5, 0, 1, 1, 0.8);
    }
    // Croupiere plates over the hindquarters
    add(fig, G.sphere(0.2, 20, 14), P.armorDark, 0, 1.1, -0.29, 0.1, 0, 0, 0.78, 0.6, 0.86);
    add(fig, G.torus(0.19, 0.014, 6, 22), P.metal, 0, 1.08, -0.31, Math.PI / 2 - 0.1, 0, 0, 0.78, 0.8, 1);
  } else {
    // Cloth peytral with studded leather edging
    add(fig, G.sphere(0.212, 22, 16), P.clothAlt, 0, 0.985, 0.3, 0.1, 0, 0, 0.8, 0.78, 0.6);
    add(fig, G.torus(0.09, 0.016, 6, 20), P.metal, 0, 0.94, 0.42, 0.12, 0, 0, 1.25, 0.86, 0.8);
    addEmblem(fig, 0, 1.01, 0.443, P, emblem, 0.66);
    for (let i = 0; i < 5; i++) {
      const a = -0.85 + i * 0.425;
      add(fig, G.sphere(0.014, 8, 6), P.metal, Math.sin(a) * 0.18, 0.88, Math.cos(a) * 0.14 + 0.26);
    }
  }

  // Crinet: articulated neck plates (full or partial by style)
  const neckA = V(0, 1.12, 0.27);
  const neckB = V(0, 1.45, 0.41);
  const segs = style === 0 ? 4 : 2;
  for (let i = 0; i < segs; i++) {
    const t0 = 0.04 + (i / segs) * 0.72;
    const t1 = t0 + 0.72 / segs + 0.025;
    const a = neckA.clone().lerp(neckB, Math.min(0.88, t0));
    const b = neckA.clone().lerp(neckB, Math.min(0.92, t1));
    const d = a.distanceTo(b);
    const r0 = 0.152 - i * 0.011;
    addBone(fig, G.cyl(r0 * 0.94, r0, d, 18), i % 2 ? P.armorDark : P.armor, a, b);
    addBone(fig, G.cyl(r0 * 1.02, r0 * 1.02, 0.02, 18), P.metal, t1 < 0.8 ? b.clone().addScaledVector(neckB.clone().sub(neckA).normalize(), -0.012) : a, t1 < 0.8 ? b : b.clone().addScaledVector(neckB.clone().sub(neckA).normalize(), -0.02));
  }

  // Saddle, girth, stirrup leathers
  add(fig, G.sphere(0.22, 18, 12), P.leather, 0, 1.03, 0.02, 0, 0, 0, 0.86, 1.0, 0.45);
  add(fig, G.box(0.27, 0.07, 0.38), P.leather, 0, 1.245, -0.06, 0.03, 0, 0);
  add(fig, G.box(0.25, 0.14, 0.07), P.leather, 0, 1.3, -0.25, -0.25, 0, 0);
  add(fig, G.sphere(0.06, 12, 10), P.leather, 0, 1.3, 0.1, 0, 0, 0, 1.1, 1.0, 0.8);
  add(fig, G.torus(0.055, 0.012, 6, 16), P.metal, 0, 1.3, 0.1, 0, 0, Math.PI / 2);
  add(fig, G.torus(0.21, 0.022, 6, 26), P.leather, 0, 1.0, 0.02, 0, 0, 0, 0.84, 1.0, 1);
  for (const s of [-1, 1]) {
    addLimb(fig, P.leather, 0.014, V(s * 0.2, 1.23, 0.0), V(s * 0.24, 0.93, 0.08));
    add(fig, G.torus(0.045, 0.012, 6, 16), P.metal, s * 0.24, 0.9, 0.09, 0, 0, 0, 1, 1, 0.7);
  }

  // ---- Horse head ---------------------------------------------------------
  const head = new THREE.Group();
  head.position.set(0, 1.5, 0.44);
  head.rotation.x = 0.6;
  fig.add(head);
  add(head, G.sphere(0.105, 20, 16), P.horse, 0, 0, 0.02, 0, 0, 0, 0.72, 0.98, 1.12);
  addLimb(head, P.horse, 0.076, V(0, -0.02, 0.05), V(0, -0.05, 0.19));
  addLimb(head, P.horse, 0.06, V(0, -0.05, 0.16), V(0, -0.066, 0.29));
  add(head, G.sphere(0.058, 14, 12), P.hoof, 0, -0.068, 0.292, 0, 0, 0, 0.95, 0.78, 0.36);
  for (const s of [-1, 1]) {
    add(head, G.sphere(0.06, 14, 10), P.horse, s * 0.06, -0.04, 0.05, 0, 0, s * 0.1, 0.72, 1.0, 1.1);
    add(head, G.sphere(0.02, 10, 8), MAT.eye, s * 0.076, 0.012, 0.085, 0, 0, 0, 0.6, 1, 1);
    add(head, G.sphere(0.013, 8, 6), P.sclera, s * 0.08, 0.018, 0.095, 0, 0, 0, 0.55, 1, 0.8);
    add(head, G.sphere(0.014, 10, 8), P.hoof, s * 0.028, -0.075, 0.305, 0.2, 0, 0, 1, 0.75, 0.7);
    add(head, G.cone(0.03, 0.115, 10), P.horse, s * 0.055, 0.1, -0.025, -0.16, 0, -s * 0.22);
    add(head, G.cone(0.018, 0.075, 8), P.mane, s * 0.052, 0.098, -0.012, -0.16, 0, -s * 0.22);
  }
  add(head, G.box(0.072, 0.012, 0.08), P.hoof, 0, -0.104, 0.265);
  // Forelock and bridle straps
  add(head, G.sphere(0.04, 12, 8), P.mane, 0, 0.1, 0.035, 0.3, 0, 0, 0.7, 0.65, 1.4);
  add(head, G.torus(0.074, 0.012, 6, 18), P.leather, 0, -0.045, 0.24, Math.PI / 2 - 0.1, 0, 0);
  add(head, G.box(0.022, 0.028, 0.25), P.leather, 0.068, 0.0, 0.11, 0.05, 0, 0);
  add(head, G.box(0.022, 0.028, 0.25), P.leather, -0.068, 0.0, 0.11, 0.05, 0, 0);
  add(head, G.box(0.17, 0.026, 0.02), P.leather, 0, -0.005, 0.19);
  for (const s of [-1, 1]) {
    add(head, G.torus(0.02, 0.006, 6, 12), P.metal, s * 0.08, -0.055, 0.21, 0, s * 0.2, 0);
  }

  // Chanfron (face armour) and its crest spike
  if (style === 0) {
    add(head, G.sphere(0.088, 18, 12), P.armor, 0, 0.01, 0.12, 0, 0, 0, 0.82, 0.74, 1.8);
    add(head, G.box(0.03, 0.03, 0.34), P.metal, 0, 0.062, 0.15, 0.04, 0, 0);
    add(head, G.cone(0.028, 0.15, 8), P.metal, 0, 0.085, 0.24, Math.PI / 2 - 0.12, 0, 0);
    add(head, G.torus(0.07, 0.012, 6, 18), P.metal, 0, -0.052, 0.235, Math.PI / 2 - 0.1, 0, 0, 1, 0.95, 1);
    for (const s of [-1, 1]) {
      add(head, G.sphere(0.05, 12, 10), P.armorHi, s * 0.064, 0.005, 0.09, 0, 0, 0, 0.42, 0.84, 0.86);
      add(head, G.sphere(0.016, 8, 6), P.gem, s * 0.064, 0.06, 0.11, 0, 0, 0, 0.5, 1, 1);
    }
  } else {
    add(head, G.sphere(0.09, 18, 12), P.armorDark, 0, 0.006, 0.12, 0, 0, 0, 0.86, 0.72, 1.5);
    add(head, G.box(0.028, 0.025, 0.26), P.leather, 0, 0.064, 0.13, 0.03, 0, 0);
    for (const s of [-1, 1]) {
      add(head, G.box(0.026, 0.075, 0.26), P.armor, s * 0.07, -0.012, 0.12, 0, 0, 0);
      for (let i = 0; i < 3; i++) add(head, G.sphere(0.011, 8, 6), P.metal, s * 0.077, -0.03, 0.03 + i * 0.09);
    }
    add(head, G.torus(0.07, 0.014, 6, 18), P.metal, 0, -0.052, 0.235, Math.PI / 2 - 0.1, 0, 0, 1, 0.95, 1);
    add(head, G.sphere(0.026, 10, 8), P.gem, 0, 0.07, 0.16, 0, 0, 0, 1, 0.8, 0.6);
  }

  // Reins running back to the saddle
  for (const s of [-1, 1]) {
    addLimb(fig, P.leather, 0.01, V(s * 0.045, 1.33, 0.55), V(s * 0.075, 1.27, 0.1));
  }

  // ---- Rider --------------------------------------------------------------
  const rider = new THREE.Group();
  rider.position.set(0, 0.36, -0.06);
  fig.add(rider);

  // Astride legs
  for (const s of [-1, 1]) {
    addLimb(rider, P.hose, 0.066, V(s * 0.1, 0.97, 0.0), V(s * 0.225, 0.74, 0.12));
    addLimb(rider, P.armor, 0.08, V(s * 0.11, 0.96, 0.025), V(s * 0.225, 0.74, 0.145));
    add(rider, G.sphere(0.076, 16, 12), P.armorHi, s * 0.235, 0.735, 0.155);
    add(rider, G.torus(0.06, 0.014, 6, 18), P.metal, s * 0.3, 0.735, 0.13, 0, Math.PI / 2, 0, 1, 1, 0.55);
    addLimb(rider, P.armor, 0.064, V(s * 0.24, 0.71, 0.145), V(s * 0.26, 0.42, 0.075));
    add(rider, G.box(0.03, 0.25, 0.028), P.armorHi, s * 0.262, 0.56, 0.12, 0.28, 0, 0);
    add(rider, G.sphere(0.06, 14, 10), P.armorDark, s * 0.262, 0.43, 0.085);
    add(rider, G.sphere(0.068, 16, 12), P.armorDark, s * 0.262, 0.39, 0.14, 0, 0, 0, 1.0, 0.68, 1.8);
    add(rider, G.cone(0.018, 0.09, 8), P.metal, s * 0.262, 0.38, -0.02, -Math.PI / 2, 0, 0);
  }

  addTorso(rider, P, { mode: 'plate' });
  // Heraldic surcoat panel over the cuirass
  add(rider, G.box(0.22, 0.5, 0.022), P.cloth, 0, 0.96, 0.15, 0.02, 0, 0);
  for (const s of [-1, 1]) add(rider, G.box(0.022, 0.5, 0.026), P.metal, s * 0.105, 0.96, 0.153);
  addEmblem(rider, 0, 1.04, 0.166, P, emblem, 0.78);
  addBelt(rider, P, 1.0, 0.174, P.leather, true, false);

  // Flowing cloak behind the saddle
  addCloak(rider, P, 0.19, 0.34, 0.92, 0.9, -0.07, 0.2, P.clothAlt, false);
  add(rider, G.torus(0.34, 0.016, 6, 26, Math.PI), P.metal, 0, 0.455, -0.16, -Math.PI / 2 + 0.2, 0, 0);
  add(rider, G.torus(0.2, 0.05, 10, 24, Math.PI), P.fur, 0, 1.365, -0.02, Math.PI / 2, 0, 0, 1.02, 1, 1.1);
  addClaspChain(rider, P, 1.305);

  const wArm = makeArm(P, 1, {
    armR: 0.064, upperMat: P.armor, foreMat: P.armorHi, handMat: P.leather, shoulderMat: P.armor,
    shoulderR: 0.09, elbowMat: P.armorDark, cuff: true, cuffMat: P.metal,
  });
  wArm.position.set(0.2, 1.34, 0);
  rider.add(wArm);
  addPauldron(wArm, P, 1, true);
  addLance(wArm, P, color, index % 2);

  const sArm = makeArm(P, -1, {
    armR: 0.064, upperMat: P.armor, foreMat: P.armorHi, handMat: P.leather, shoulderMat: P.armor,
    shoulderR: 0.09, elbowMat: P.armorDark, cuff: true, cuffMat: P.metal,
  });
  sArm.position.set(-0.2, 1.34, 0);
  rider.add(sArm);
  addPauldron(sArm, P, -1, true);
  const shield = makeHeaterShield(P, {
    emblem, seed: index + 4, faceMat: style === 0 ? P.cloth : P.clothAlt, scale: 0.98,
  });
  attachShield(sArm, shield, -0.285, 0.26, -0.2);

  const rHead = addHumanHead(rider, P, look, 1.56);
  if (index === 0) {
    addBascinetOpen(rHead, P, false);
    addPlume(rHead, P, P.clothAlt, 0.17, 0.12);
    add(rHead, G.torus(0.112, 0.012, 6, 24), P.metal, 0, 0.068, -0.012, Math.PI / 2, 0, 0, 1, 0.9, 1);
  } else {
    addSallet(rHead, P, false);
    addCrestFan(rHead, P, P.clothAlt);
    addMailCollar(rHead, P);
    add(rHead, G.sphere(0.022, 10, 8), P.gem, 0, 0.06, 0.115, 0, 0, 0, 1, 1, 0.55);
  }

  return { fig, wArm, sArm, head: rHead, rider };
}

// ---------------------------------------------------------------------------
// Chest / ribcage pivot
// ---------------------------------------------------------------------------
// Everything carried by the upper body (torso, cloak, shoulders, arms and head)
// is re-parented into a pivoted chest group above the waist. Breathing expands
// and lifts this ribcage; the head and arms follow it, while the legs and feet
// remain fixed on the marble square. For the cavalry piece the pivot sits at
// the horse's withers, so the barrel and rider breathe without moving hooves.
const ARMOR_WEIGHT = { p: 0.55, r: 0.88, n: 0.94, b: 0.3, q: 0.64, k: 0.9 };

function attachChest(fig, parts, type) {
  const pivotY = type === 'n' ? 0.78 : 0.96;
  const chest = new THREE.Group();
  chest.position.y = pivotY;
  fig.add(chest);

  const pivots = [parts.head, parts.wArm, parts.sArm, parts.rider].filter(Boolean);
  for (const child of [...fig.children]) {
    if (child === chest) continue;
    const isPivot = pivots.includes(child);
    let upper = isPivot || child.position.y >= pivotY - 0.05;
    if (!upper && child.isMesh) {
      const geo = child.geometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      const bb = geo.boundingBox;
      const center = bb.getCenter(new THREE.Vector3()).applyEuler(child.rotation).multiply(child.scale);
      const top = bb.max.y * child.scale.y + child.position.y;
      upper = child.position.y + center.y >= pivotY - 0.06 || top >= pivotY + 0.24;
    }
    if (!upper) continue;
    child.position.y -= pivotY;
    chest.add(child);
  }
  parts.chest = chest;
  parts.chestPivotY = pivotY;
  return chest;
}

// ---------------------------------------------------------------------------
// Piece factory
// ---------------------------------------------------------------------------
export function createPiece(type, color, index = 0, profileOverride = null) {
  const geos = [];
  const own = [];
  trackGeos = geos;
  trackMats = own;
  matCache = new Map();

  const profile = profileOverride || characterFor(type, color, index);
  const { P, accentIdx } = buildPalette(type, color, index, profile);
  const emblem = (accentIdx + (color === 'b' ? 3 : 0)) % 8;

  const model = new THREE.Group();
  model.name = `${color}-${type}-${index}`;

  let parts;
  try {
    if (type === 'p') parts = buildSoldier(model, P, profile, index, color, emblem);
    else if (type === 'r') parts = buildRook(model, P, profile, index, color, emblem);
    else if (type === 'n') parts = buildKnight(model, P, profile, index, color, emblem);
    else if (type === 'b') parts = buildBuffoon(model, P, profile, index, color, emblem);
    else if (type === 'q') parts = buildQueen(model, P, profile, index, color, emblem);
    else parts = buildKing(model, P, profile, index, color, emblem);
  } finally {
    trackGeos = null;
    trackMats = null;
    matCache = null;
  }

  attachChest(parts.fig, parts, type);

  // Merge static meshes by material inside each animated pivot so breathing,
  // idle and battle animation stay separate without hundreds of draw calls.
  const ownSet = new Set(geos);
  batchGroup(model, [parts.fig], geos, ownSet);
  batchGroup(parts.fig, [parts.chest], geos, ownSet);
  if (parts.rider) {
    batchGroup(parts.chest, [parts.rider], geos, ownSet);
    batchGroup(parts.rider, [parts.head, parts.wArm, parts.sArm], geos, ownSet);
  } else {
    batchGroup(parts.chest, [parts.head, parts.wArm, parts.sArm], geos, ownSet);
  }
  batchGroup(parts.head, [], geos, ownSet);
  batchGroup(parts.wArm, [], geos, ownSet);
  batchGroup(parts.sArm, [], geos, ownSet);

  model.userData = {
    ...model.userData,
    isPieceModel: true,
    kind: type,
    color,
    index,
    variant: `${color}-${type}-${index}-${profile.id}`,
    character: profile,
    figure: parts.fig,
    chest: parts.chest,
    weaponArm: parts.wArm,
    shieldArm: parts.sArm,
    head: parts.head,
    ownMaterials: own,
    ownGeometries: geos,
    rig: {
      baseY: BASE_H,
      baseScale: parts.fig.scale.clone(),
      weight: ARMOR_WEIGHT[type] ?? 0.6,
      chestPivotY: parts.chestPivotY,
      fig: parts.fig,
      chest: parts.chest,
      head: parts.head,
      wArm: parts.wArm,
      sArm: parts.sArm,
      rider: parts.rider || null,
      home: {
        figX: parts.fig.position.x,
        chestY: parts.chest.position.y,
        headY: parts.head.position.y,
        wArmY: parts.wArm.position.y,
        sArmY: parts.sArm.position.y,
        riderY: parts.rider?.position.y ?? 0,
        riderZ: parts.rider?.position.z ?? 0,
      },
      seed: (color === 'b' ? 17 : 0) + index * 7 + type.charCodeAt(0) * 3,
    },
  };
  return model;
}

