// Realistic, image-generated human figures loaded as compact GLB assets.
//
// Every figure is a real-looking human sculpt with baked cloth, skin and metal
// textures. Each prototype mesh is split at the waist into a planted lower
// body and a pivoted upper body so the existing chest-breathing, selection and
// battle choreography (lunge, brace, topple) keep working. Geometry is shared
// between pieces of the same archetype; only the material grading is cloned so
// the White and Obsidian courts read as distinct factions. The procedural
// builder remains as an automatic fallback if an asset is absent.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const MODEL_FILES = {
  soldier: 'models/soldier.glb',
  archer: 'models/archer.glb',
  veteran: 'models/veteran.glb',
  guard: 'models/guard.glb',
  cavalry: 'models/cavalry.glb',
  buffoon: 'models/buffoon.glb',
  queen: 'models/queen.glb',
  king: 'models/king.glb',
};

// World-unit standing heights in the marble court. The square is 1.08 units,
// so these keep natural human scale beside the board furniture and each other.
const TARGET_HEIGHT = {
  soldier: 1.58,
  archer: 1.54,
  veteran: 1.56,
  guard: 1.66,
  cavalry: 1.9,
  buffoon: 1.58,
  queen: 1.66,
  king: 1.72,
};

// Waist / barrel pivot for breathing, as a fraction of total height.
const SPLIT_FRAC = {
  cavalry: 0.5,
  queen: 0.56,
  king: 0.55,
  guard: 0.58,
  soldier: 0.58,
  archer: 0.57,
  veteran: 0.57,
  buffoon: 0.58,
};

const ARMOR_WEIGHT = { p: 0.55, r: 0.88, n: 0.94, b: 0.3, q: 0.64, k: 0.9 };

// Faction grading: the White court keeps the natural earthy pigment of the
// historical kit; the Obsidian court is blackened by a cool charcoal multiply
// while keeping all fabric, skin and steel detail. Small per-piece variations
// keep repeated ranks from looking stamped from one mold.
const WHITE_TINTS = [0xfff6e6, 0xf4e9d8, 0xece1d0, 0xfaf0df, 0xf6ecda];
const BLACK_TINTS = [0x7c8394, 0x6e7586, 0x878e9f, 0x747b8c, 0x808798];

const prototypes = new Map();
let loadedOnce = false;
let loadPromise = null;

// Meshopt-compressed glTF files store attributes as normalized integers
// (KHR_mesh_quantization). Convert them to plain float32 buffers before
// transforming or splitting so the baked vertices stay intact.
function toFloatGeometry(geo) {
  const out = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(geo.attributes)) {
    const itemSize = attr.itemSize;
    const arr = new Float32Array(attr.count * itemSize);
    for (let i = 0; i < attr.count; i++) {
      const o = i * itemSize;
      arr[o] = attr.getX(i);
      if (itemSize > 1) arr[o + 1] = attr.getY(i);
      if (itemSize > 2) arr[o + 2] = attr.getZ(i);
      if (itemSize > 3) arr[o + 3] = attr.getW(i);
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, itemSize));
  }
  if (geo.index) out.setIndex(Array.from(geo.index.array));
  return out;
}

function splitGeometry(geo, splitY) {
  const pos = geo.attributes.position;
  const idx = geo.index ? geo.index.array : null;
  const lower = [];
  const upper = [];
  const triCount = idx ? idx.length / 3 : pos.count / 3;
  for (let i = 0; i < triCount; i++) {
    const a = idx ? idx[i * 3] : i * 3;
    const b = idx ? idx[i * 3 + 1] : i * 3 + 1;
    const c = idx ? idx[i * 3 + 2] : i * 3 + 2;
    const cy = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3;
    (cy >= splitY ? upper : lower).push(a, b, c);
  }
  const make = list => {
    const g = new THREE.BufferGeometry();
    for (const key of Object.keys(geo.attributes)) g.setAttribute(key, geo.attributes[key]);
    g.setIndex(list);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  };
  return { lower: make(lower), upper: make(upper) };
}

function preparePrototype(name, gltf) {
  const root = gltf.scene;
  root.updateMatrixWorld(true);

  const sources = [];
  root.traverse(o => {
    if (o.isMesh && o.geometry?.attributes?.position) {
      const geo = toFloatGeometry(o.geometry).applyMatrix4(o.matrixWorld);
      geo.computeVertexNormals();
      sources.push({ geo, mat: o.material });
    }
  });
  if (!sources.length) throw new Error(`no mesh in ${name}`);

  // Fit the combined bounds to the court's human scale with soles on y = 0.
  const box = new THREE.Box3();
  for (const s of sources) {
    s.geo.computeBoundingBox();
    box.union(s.geo.boundingBox);
  }
  const size = box.getSize(new THREE.Vector3());
  const targetH = TARGET_HEIGHT[name] || 1.58;
  const scale = targetH / Math.max(0.001, size.y);
  const center = box.getCenter(new THREE.Vector3());
  const fit = new THREE.Matrix4()
    .makeTranslation(-center.x, -box.min.y, -center.z)
    .premultiply(new THREE.Matrix4().makeScale(scale, scale, scale));

  const splitY = targetH * (SPLIT_FRAC[name] || 0.58);
  const parts = sources.map(({ geo, mat }) => {
    geo.applyMatrix4(fit);
    const halves = splitGeometry(geo, splitY);
    geo.dispose();
    return {
      lower: halves.lower,
      upper: halves.upper,
      material: mat,
    };
  });

  return {
    name,
    parts,
    splitY,
    height: targetH,
    width: size.x * scale,
    depth: size.z * scale,
  };
}

export async function preloadCharacterModels() {
  if (loadedOnce) return loadPromise;
  loadedOnce = true;
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const entries = Object.entries(MODEL_FILES);
  loadPromise = Promise.all(entries.map(async ([name, rel]) => {
    try {
      const url = new URL(rel, document.baseURI).href;
      const gltf = await loader.loadAsync(url);
      prototypes.set(name, preparePrototype(name, gltf));
    } catch (err) {
      console.warn(`[court] realistic model "${name}" unavailable; using a fallback figure.`);
    }
  }));
  return loadPromise;
}

export const realisticModelsReady = () => prototypes.size > 0;

function modelKeyFor(type, index, profile, color) {
  if (type === 'k') return prototypes.has('king') ? 'king' : 'guard';
  if (type === 'q') return prototypes.has('queen') ? 'queen' : 'buffoon';
  if (type === 'r') return prototypes.has('guard') ? 'guard' : 'soldier';
  if (type === 'n') return prototypes.has('cavalry') ? 'cavalry' : 'guard';
  if (type === 'b') return prototypes.has('buffoon') ? 'buffoon' : 'soldier';
  // Foot soldiers: spread the levy across the available sculpts so the front
  // ranks carry the variety of ages, builds and genders in the roster.
  const look = profile?.look || {};
  const style = look.hairStyle;
  const isWoman = look.beard === 'none' && (style === 'braid' || style === 'long');
  // Archers are men from the levy: the wavy-haired marksmen of each court,
  // plus Cedric Ash on the Obsidian side.
  const isArcher = !isWoman && style !== 'bald' && (style === 'wavy' || (color === 'b' && index === 0));
  if (prototypes.has('archer') && isArcher) return 'archer';
  if (prototypes.has('veteran') && (style === 'bald' || (color === 'b' && (index === 1 || index === 4)))) return 'veteran';
  if (prototypes.has('soldier')) return 'soldier';
  return prototypes.has('guard') ? 'guard' : prototypes.has('buffoon') ? 'buffoon' : null;
}

function tintFor(color, index, type) {
  const n = Math.abs(index * 7 + type.charCodeAt(0) * 3 + (color === 'b' ? 2 : 0));
  const list = color === 'b' ? BLACK_TINTS : WHITE_TINTS;
  const tint = new THREE.Color(list[n % list.length]);
  // Individual weathering: every soul gets a slightly different warm-cool cast
  // and value so repeated archetypes never look stamped from one mold.
  let h = (Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(type.charCodeAt(0), 0x85ebca6b) ^ (color === 'b' ? 0xc2b2ae35 : 0x27d4eb2f)) >>> 0;
  const rng = () => {
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h ^= h >>> 12;
    h = Math.imul(h ^ (h >>> 7), 0x297a2d39); h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  };
  const warm = (rng() - 0.5) * 0.18;       // -9% .. +9% warm/cool
  const value = 1 + (rng() - 0.5) * 0.18;  // -9% .. +9% brightness
  tint.r *= value * (1 + warm);
  tint.g *= value;
  tint.b *= value * (1 - warm);
  return tint;
}

export function createCharacterPiece(type, color, index = 0, profile) {
  if (!prototypes.size) return null;
  const key = modelKeyFor(type, index, profile, color);
  const proto = (key && prototypes.get(key)) || prototypes.get('soldier') || prototypes.values().next().value;
  if (!proto) return null;

  const ownMaterials = [];
  const model = new THREE.Group();
  model.name = `${color}-${type}-${index}`;

  const fig = new THREE.Group();
  const look = profile?.look || {};
  // Alternate shield/weapon side between otherwise identical-rank figures so
  // even the two guard, rider and buffoon sculpts read as different people.
  // Pawns spread their stance across both sides from their own name seed.
  let mirror = 1;
  if (type === 'p') {
    const key = `${profile?.name || ''}${color}${index}`;
    let h = 2166136261;
    for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
    mirror = (h >>> 0) % 2 ? -1 : 1;
  } else if (type === 'r' || type === 'n' || type === 'b') {
    mirror = (index + (color === 'b' ? 1 : 0)) % 2 === 1 ? -1 : 1;
  }
  fig.scale.set((look.build ?? 1) * mirror, look.height ?? 1, look.build ?? 1);
  model.add(fig);

  const chest = new THREE.Group();
  chest.position.y = proto.splitY;
  fig.add(chest);

  const tint = tintFor(color, index, type);
  for (const part of proto.parts) {
    const mat = part.material.clone();
    mat.color = (mat.color ? mat.color.clone() : new THREE.Color(1, 1, 1)).multiply(tint);
    mat.roughness = Math.min(1, (mat.roughness ?? 0.85) * 1.03);
    mat.metalness = Math.min(0.9, (mat.metalness ?? 0.15) * 0.95);
    mat.envMapIntensity = 0.7;
    ownMaterials.push(mat);

    const lowerMesh = new THREE.Mesh(part.lower, mat);
    lowerMesh.castShadow = true;
    lowerMesh.receiveShadow = true;
    fig.add(lowerMesh);

    const upperMesh = new THREE.Mesh(part.upper, mat);
    upperMesh.position.y = -proto.splitY;
    upperMesh.castShadow = true;
    upperMesh.receiveShadow = true;
    chest.add(upperMesh);
  }

  // Animation pivots kept for rig compatibility. The realistic figure is one
  // baked sculpt, so upper-body posture is carried by the chest pivot and the
  // whole figure via `fig` / the battle root.
  const head = new THREE.Group();
  head.position.set(0, proto.splitY * 0.55, 0);
  chest.add(head);
  const wArm = new THREE.Group();
  wArm.position.set(0.2, proto.splitY * 0.3, 0);
  chest.add(wArm);
  const sArm = new THREE.Group();
  sArm.position.set(-0.2, proto.splitY * 0.3, 0);
  chest.add(sArm);

  const seed = (color === 'b' ? 17 : 0) + index * 7 + type.charCodeAt(0) * 3;

  model.userData = {
    ...model.userData,
    isPieceModel: true,
    kind: type,
    color,
    index,
    variant: `${color}-${type}-${index}-${profile?.id ?? 0}`,
    character: profile,
    figure: fig,
    chest,
    weaponArm: wArm,
    shieldArm: sArm,
    head,
    ownMaterials,
    ownGeometries: [],
    realistic: true,
    modelKey: key,
    rig: {
      baseY: 0,
      baseScale: fig.scale.clone(),
      weight: ARMOR_WEIGHT[type] ?? 0.6,
      chestPivotY: proto.splitY,
      fig,
      chest,
      head,
      wArm,
      sArm,
      rider: null,
      home: {
        figX: 0,
        chestY: proto.splitY,
        headY: proto.splitY * 0.55,
        wArmY: proto.splitY * 0.3,
        sArmY: proto.splitY * 0.3,
        riderY: 0,
        riderZ: 0,
      },
      seed,
    },
  };
  return model;
}
