import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BOARD_TOP, PIECE_NAMES, squareX, squareZ } from './src/materials.js';
import { createPiece } from './src/figures.js';
import { preloadCharacterModels, createCharacterPiece } from './src/models.js';
import { createBattleSystem } from './src/battle.js';
import { createLifeSystem } from './src/animation.js';
import { buildArena } from './src/board.js';
import { characterFor, profileById } from './src/roster.js';

const app = document.getElementById('app');
const statusTitleEl = document.getElementById('statusTitle');
const turnLabelEl = document.getElementById('turnLabel');
const turnDotEl = document.getElementById('turnDot');
const movesEl = document.getElementById('moves');
const moveCountEl = document.getElementById('moveCount');
const toastEl = document.getElementById('toast');
const dossierEl = document.getElementById('dossier');
const dossierSwatchEl = document.getElementById('dossierSwatch');
const dossierEyebrowEl = document.getElementById('dossierEyebrow');
const dossierNameEl = document.getElementById('dossierName');
const dossierTitleEl = document.getElementById('dossierTitle');
const dossierStoryEl = document.getElementById('dossierStory');
const fallenCountEl = document.getElementById('fallenCount');
const fallenListEl = document.getElementById('fallenList');

// ---------------------------------------------------------------------------
// Scene, camera, lighting
// ---------------------------------------------------------------------------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d0c0a);
scene.fog = new THREE.FogExp2(0x0d0c0a, 0.018);

const narrow = () => innerWidth / innerHeight < 0.85;
const camera = new THREE.PerspectiveCamera(narrow() ? 42 : 33, innerWidth / innerHeight, 0.1, 120);
if (narrow()) camera.position.set(0, 18.2, 20.4);
else camera.position.set(1.2, 14.0, 11.3);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.domElement.setAttribute('aria-label', 'Interactive 3D chess board. Select a figure, then a highlighted square.');
app.prepend(renderer.domElement);

// Soft studio reflections make iron and tarnished brass read as metal,
// while the dark environment keeps the board in low-key candlelight.
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.05).texture;
scene.environmentIntensity = 0.42;
pmrem.dispose();

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.rotateSpeed = 0.62;
controls.zoomSpeed = 0.75;
controls.enablePan = false;
controls.target.set(narrow() ? 0 : 1.2, narrow() ? 0.05 : 0, narrow() ? 0 : -0.1);
controls.minDistance = 7;
controls.maxDistance = narrow() ? 42 : 23;
controls.minPolarAngle = 0.42;
controls.maxPolarAngle = 1.43;
controls.update();

scene.add(new THREE.HemisphereLight(0xc9b99e, 0x14120f, 0.46));

const keyLight = new THREE.DirectionalLight(0xffd7a3, 2.75);
keyLight.position.set(-6, 13, 7);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -8.5;
keyLight.shadow.camera.right = 8.5;
keyLight.shadow.camera.top = 8.5;
keyLight.shadow.camera.bottom = -8.5;
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 32;
keyLight.shadow.bias = -0.0003;
keyLight.shadow.normalBias = 0.025;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x9db7c8, 1.15);
rimLight.position.set(7, 6, -8);
scene.add(rimLight);

const fillLight = new THREE.DirectionalLight(0xffedd4, 0.78);
fillLight.position.set(5, 7, 9);
scene.add(fillLight);

// ---------------------------------------------------------------------------
// The marble court
// ---------------------------------------------------------------------------
const { boardGroup, squares } = buildArena(scene, renderer);
const battle = createBattleSystem(boardGroup, camera);
const life = createLifeSystem();

const highlightGroup = new THREE.Group();
highlightGroup.name = 'highlights';
boardGroup.add(highlightGroup);

const hlLegalMat = new THREE.MeshBasicMaterial({ color: 0xf0d59f, transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide });
const hlCaptureMat = new THREE.MeshBasicMaterial({ color: 0xe3934d, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
const hlSelectMat = new THREE.MeshBasicMaterial({ color: 0xf5dc9e, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
const dotGeo = new THREE.CircleGeometry(0.105, 24);
const selRingGeo = new THREE.RingGeometry(0.5, 0.565, 44);
const capRingGeo = new THREE.RingGeometry(0.43, 0.485, 44);
const capPipGeo = new THREE.CircleGeometry(0.05, 18);

function clearHighlights() {
  while (highlightGroup.children.length) highlightGroup.remove(highlightGroup.children[0]);
}

function addHighlight(r, c, kind) {
  const x = squareX(c);
  const z = squareZ(r);
  const addMark = (mesh, y) => {
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.renderOrder = 3;
    mesh.userData.kind = kind;
    highlightGroup.add(mesh);
  };
  if (kind === 'legal') {
    addMark(new THREE.Mesh(dotGeo, hlLegalMat), 0.064);
  } else if (kind === 'capture') {
    addMark(new THREE.Mesh(capRingGeo, hlCaptureMat), 0.064);
    addMark(new THREE.Mesh(capPipGeo, hlCaptureMat), 0.0645);
  } else {
    addMark(new THREE.Mesh(selRingGeo, hlSelectMat), 0.064);
  }
}

// ---------------------------------------------------------------------------
// Game state and chess rules
// ---------------------------------------------------------------------------
const START_BACK = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
const board = Array.from({ length: 8 }, () => Array(8).fill(null));
const pieces = new Map();
let turn = 'w';
let selected = null;
let legal = [];
let history = [];
let gameOver = false;
let statusOverride = null;
let states = [];

function slotFor(type, c) {
  if (type === 'p') return c;
  if (type === 'r' || type === 'n' || type === 'b') return c < 4 ? 0 : 1;
  return 0;
}

function placePiece(piece, r, c) {
  if (!piece.character) piece.character = characterFor(piece.type, piece.color, piece.index ?? 0);
  const model = createCharacterPiece(piece.type, piece.color, piece.index ?? 0, piece.character)
    || createPiece(piece.type, piece.color, piece.index ?? 0, piece.character);
  model.position.set(squareX(c), BOARD_TOP, squareZ(r));
  model.userData.piece = piece;
  model.userData.r = r;
  model.userData.c = c;
  boardGroup.add(model);
  model.updateMatrixWorld(true);
  pieces.set(piece, model);
  return model;
}

function disposePieceModel(model) {
  if (!model) return;
  model.removeFromParent();
  for (const mat of model.userData.ownMaterials || []) mat.dispose?.();
  for (const geo of model.userData.ownGeometries || []) geo.dispose?.();
}

function clearPieceModels() {
  for (const child of [...boardGroup.children]) {
    if (child.userData.isPieceModel) disposePieceModel(child);
  }
  pieces.clear();
}

function setupInitialPosition() {
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) board[r][c] = null;
  for (let c = 0; c < 8; c++) {
    const blackBack = { type: START_BACK[c], color: 'b', index: slotFor(START_BACK[c], c) };
    const whiteBack = { type: START_BACK[c], color: 'w', index: slotFor(START_BACK[c], c) };
    const blackPawn = { type: 'p', color: 'b', index: c };
    const whitePawn = { type: 'p', color: 'w', index: c };
    board[0][c] = blackBack;
    board[1][c] = blackPawn;
    board[6][c] = whitePawn;
    board[7][c] = whiteBack;
  }
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (board[r][c]) placePiece(board[r][c], r, c);
}

const isInside = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

function pseudoMoves(p, r, c, attacksOnly = false) {
  const out = [];
  const dir = p.color === 'w' ? -1 : 1;
  const enemy = p.color === 'w' ? 'b' : 'w';
  if (p.type === 'p') {
    const rr = r + dir;
    if (attacksOnly) {
      for (const dc of [-1, 1]) if (isInside(rr, c + dc)) out.push([rr, c + dc]);
    } else {
      if (isInside(rr, c) && !board[rr][c]) {
        out.push([rr, c]);
        const start = p.color === 'w' ? 6 : 1;
        const rr2 = r + 2 * dir;
        if (r === start && !board[rr2][c]) out.push([rr2, c]);
      }
      for (const dc of [-1, 1]) {
        if (isInside(rr, c + dc) && board[rr][c + dc]?.color === enemy) out.push([rr, c + dc]);
      }
    }
  }
  if (p.type === 'n') {
    for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
      const rr = r + dr, cc = c + dc;
      if (isInside(rr, cc) && (attacksOnly || board[rr][cc]?.color !== p.color)) out.push([rr, cc]);
    }
  }
  if (p.type === 'k') {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr, cc = c + dc;
      if (isInside(rr, cc) && (attacksOnly || board[rr][cc]?.color !== p.color)) out.push([rr, cc]);
    }
  }
  if (p.type === 'b' || p.type === 'r' || p.type === 'q') {
    const dirs = p.type === 'b'
      ? [[1, 1], [1, -1], [-1, 1], [-1, -1]]
      : p.type === 'r'
        ? [[1, 0], [-1, 0], [0, 1], [0, -1]]
        : [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dr, dc] of dirs) {
      let rr = r + dr, cc = c + dc;
      while (isInside(rr, cc)) {
        if (!board[rr][cc]) {
          out.push([rr, cc]);
          rr += dr; cc += dc;
        } else {
          if (board[rr][cc].color !== p.color) out.push([rr, cc]);
          break;
        }
      }
    }
  }
  return out;
}

function findKing(color) {
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    if (board[r][c]?.type === 'k' && board[r][c].color === color) return [r, c];
  }
  return null;
}

function inCheck(color) {
  const k = findKing(color);
  if (!k) return false;
  const enemy = color === 'w' ? 'b' : 'w';
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = board[r][c];
    if (p?.color === enemy && pseudoMoves(p, r, c, true).some(([rr, cc]) => rr === k[0] && cc === k[1])) return true;
  }
  return false;
}

function legalMoves(p, r, c) {
  return pseudoMoves(p, r, c).filter(([rr, cc]) => {
    const captured = board[rr][cc];
    board[r][c] = null;
    board[rr][cc] = p;
    const safe = !inCheck(p.color);
    board[r][c] = p;
    board[rr][cc] = captured;
    return safe;
  });
}

function hasAnyMove(color) {
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    if (board[r][c]?.color === color && legalMoves(board[r][c], r, c).length) return true;
  }
  return false;
}

const squareName = (r, c) => String.fromCharCode(97 + c) + (8 - r);
const colorName = c => (c === 'w' ? 'White' : 'Black');

// ---------------------------------------------------------------------------
// UI
// ---------------------------------------------------------------------------
let toastTimer = 0;
function showToast(text, ms = 1550, cls = '') {
  toastEl.textContent = text;
  toastEl.className = cls ? `show ${cls}` : 'show';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.className = cls; }, ms);
}

// ---------------------------------------------------------------------------
// Named souls: dossiers and the memorial of the fallen
// ---------------------------------------------------------------------------
const ALL_CHARACTERS = [];
for (const color of ['w', 'b']) {
  for (const [type, count] of [['p', 8], ['r', 2], ['n', 2], ['b', 2], ['q', 1], ['k', 1]]) {
    for (let i = 0; i < count; i++) {
      ALL_CHARACTERS.push({ color, type, index: i, character: characterFor(type, color, i) });
    }
  }
}
const promotedIds = new Set();
const IDLE_DOSSIER = {
  eyebrow: 'The Marble Court',
  name: 'Thirty-two souls await',
  title: 'Every figure on the board is a person.',
  story: 'Choose any soldier, guard, rider, buffoon, queen or king to read their name and story before you risk their life.',
};

function setDossier(entry) {
  if (!entry?.character) {
    dossierEl.classList.remove('active', 'fallen');
    dossierSwatchEl.className = 'dossier-swatch';
    dossierEyebrowEl.textContent = IDLE_DOSSIER.eyebrow;
    dossierNameEl.textContent = IDLE_DOSSIER.name;
    dossierTitleEl.textContent = IDLE_DOSSIER.title;
    dossierStoryEl.textContent = IDLE_DOSSIER.story;
    return;
  }
  const { character, type, color, mode } = entry;
  const isPromoted = promotedIds.has(character.id);
  const shownType = isPromoted ? 'q' : type;
  const roleText = isPromoted ? `${character.role} · Raised to Queen` : character.role;
  dossierEl.classList.add('active');
  dossierEl.classList.toggle('fallen', mode === 'fallen');
  dossierSwatchEl.className = 'dossier-swatch' + (color === 'b' ? ' black' : '');
  dossierEyebrowEl.textContent = mode === 'fallen'
    ? `Fallen · ${colorName(color)} ${PIECE_NAMES[shownType]}`
    : isPromoted
      ? `Promoted · ${colorName(color)} Queen`
      : `${colorName(color)} ${PIECE_NAMES[type]}`;
  dossierNameEl.textContent = character.name;
  dossierTitleEl.textContent = `${character.title} — ${roleText}`;
  dossierStoryEl.textContent = character.story;
}

function updateFallen() {
  const alive = new Set();
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = board[r][c];
    if (p?.character) alive.add(p.character.id);
  }
  const fallen = ALL_CHARACTERS.filter(entry => !alive.has(entry.character.id));
  fallenCountEl.textContent = fallen.length ? `${fallen.length} fallen` : 'None yet';
  fallenListEl.innerHTML = '';
  if (!fallen.length) {
    const empty = document.createElement('div');
    empty.className = 'fallen-empty';
    empty.textContent = 'No names on the memorial yet.';
    fallenListEl.appendChild(empty);
    return;
  }
  for (const entry of fallen) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'fallen-item';
    item.title = `${entry.character.name} — ${entry.character.title}`;
    const dot = document.createElement('span');
    dot.className = 'fallen-dot' + (entry.color === 'b' ? ' black' : '');
    const name = document.createElement('span');
    name.className = 'fallen-name';
    name.textContent = entry.character.name;
    item.append(dot, name);
    item.addEventListener('click', () => {
      setDossier({
        character: entry.character,
        type: promotedIds.has(entry.character.id) ? 'q' : entry.type,
        color: entry.color,
        mode: 'fallen',
      });
    });
    fallenListEl.appendChild(item);
  }
}

function updateMoves() {
  movesEl.innerHTML = '';
  moveCountEl.textContent = `${history.length} move${history.length === 1 ? '' : 's'}`;
  if (!history.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-moves';
    empty.textContent = 'The court awaits your first command.';
    movesEl.appendChild(empty);
    return;
  }
  for (let i = 0; i < history.length; i += 2) {
    const row = document.createElement('div');
    row.className = 'move-row';
    const no = document.createElement('span');
    no.className = 'move-no';
    no.textContent = i / 2 + 1;
    const a = document.createElement('span');
    a.className = 'move' + (i === history.length - 1 ? ' current' : '');
    a.textContent = history[i];
    const b = document.createElement('span');
    b.className = 'move' + (i + 1 === history.length - 1 ? ' current' : '');
    b.textContent = history[i + 1] || '';
    row.append(no, a, b);
    movesEl.appendChild(row);
  }
  movesEl.scrollTop = movesEl.scrollHeight;
}

function computeStatus() {
  const checked = inCheck(turn);
  const canMove = hasAnyMove(turn);
  if (!canMove) {
    gameOver = true;
    if (checked) return { label: `${colorName(turn)} has fallen`, title: 'Checkmate', battle: true };
    return { label: 'No legal moves remain', title: 'Stalemate', battle: false };
  }
  gameOver = false;
  if (statusOverride) return statusOverride;
  if (selected) {
    const who = selected.piece.character?.name || PIECE_NAMES[selected.piece.type];
    return { label: `${colorName(turn)} to move`, title: `${who} · choose a square`, battle: false };
  }
  if (checked) return { label: `${colorName(turn)} to move`, title: 'Defend your King', battle: true };
  return { label: `${colorName(turn)} to move`, title: 'Select a unit', battle: false };
}

function refreshStatus() {
  const s = computeStatus();
  turnLabelEl.textContent = s.label;
  statusTitleEl.textContent = s.title;
  statusTitleEl.classList.toggle('battle', !!s.battle);
  turnDotEl.className = 'turn-dot' + (turn === 'b' ? ' black' : '');
}

// ---------------------------------------------------------------------------
// Selection, movement, and battle completion
// ---------------------------------------------------------------------------
function selectPiece(r, c) {
  if (!board[r][c] || board[r][c].color !== turn || gameOver) return;
  selected = { r, c, piece: board[r][c] };
  legal = legalMoves(selected.piece, r, c);
  clearHighlights();
  addHighlight(r, c, 'selected');
  for (const [rr, cc] of legal) addHighlight(rr, cc, board[rr][cc] ? 'capture' : 'legal');
  life.react(pieces.get(board[r][c]));
  setDossier({ character: selected.piece.character, type: selected.piece.type, color: selected.piece.color, mode: 'selected' });
  refreshStatus();
}

function promotePiece(piece, r, c) {
  const oldModel = pieces.get(piece);
  const pos = oldModel ? oldModel.position.clone() : new THREE.Vector3(squareX(c), BOARD_TOP, squareZ(r));
  disposePieceModel(oldModel);
  pieces.delete(piece);
  piece.type = 'q';
  piece.index = 0;
  piece.promoted = true;
  if (piece.character) promotedIds.add(piece.character.id);
  const fresh = placePiece(piece, r, c);
  fresh.position.copy(pos);
  battle.promoteBurst(pos);
  setDossier({ character: piece.character, type: 'q', color: piece.color, mode: 'promoted' });
  if (piece.character) showToast(`${piece.character.name} is raised to Queen!`, 2300);
  history[history.length - 1] += '=♕';
}

function completeMove(piece, r, c, victimModel) {
  disposePieceModel(victimModel);
  if (piece.type === 'p' && (r === 0 || r === 7)) promotePiece(piece, r, c);
  turn = turn === 'w' ? 'b' : 'w';
  selected = null;
  legal = [];
  statusOverride = null;
  clearHighlights();
  updateFallen();
  refreshStatus();
  updateMoves();
  states.push(snapshot());
}

function makeMove(r, c) {
  if (!selected || battle.isBusy() || gameOver) return;
  if (!legal.some(([rr, cc]) => rr === r && cc === c)) return;
  const { r: sr, c: sc, piece } = selected;
  const old = board[r][c];
  const attackerModel = pieces.get(piece);
  const victimModel = old ? pieces.get(old) : null;
  const from = attackerModel.position.clone();
  const to = new THREE.Vector3(squareX(c), BOARD_TOP, squareZ(r));
  const isCapture = !!old;

  board[sr][sc] = null;
  if (old) pieces.delete(old);
  board[r][c] = piece;
  attackerModel.userData.r = r;
  attackerModel.userData.c = c;
  history.push(`${squareName(sr, sc)}${isCapture ? '×' : '–'}${squareName(r, c)}`);
  selected = null;
  legal = [];
  clearHighlights();

  if (isCapture) {
    const attackerChar = piece.character;
    const victimChar = old.character;
    const attackerName = attackerChar?.name || PIECE_NAMES[piece.type];
    const victimName = victimChar?.name || PIECE_NAMES[old.type];
    statusOverride = {
      label: `${colorName(piece.color)} to move`,
      title: `${attackerName} strikes ${victimName}`,
      battle: true,
    };
    setDossier({ character: victimChar, type: old.type, color: old.color, mode: 'fallen' });
    updateFallen();
    refreshStatus();
    updateMoves();
    showToast(`${attackerName} clashes with ${victimName}!`, 1150);
    battle.captureMove(attackerModel, victimModel, from, to, {
      attackerColor: piece.color,
      onImpact: () => {
        showToast(`${victimName} has fallen!`, 2800, 'casualty');
        setDossier({ character: victimChar, type: old.type, color: old.color, mode: 'fallen' });
      },
      onDone: () => completeMove(piece, r, c, victimModel),
    });
  } else {
    setDossier(null);
    refreshStatus();
    updateMoves();
    battle.quietMove(attackerModel, from, to, {
      onDone: () => completeMove(piece, r, c, null),
    });
  }
}

function handleSquareClick(r, c) {
  if (battle.isBusy() || gameOver) return;
  if (selected && legal.some(([rr, cc]) => rr === r && cc === c)) {
    makeMove(r, c);
    return;
  }
  if (board[r][c]?.color === turn) {
    selectPiece(r, c);
    return;
  }
  if (selected) {
    selected = null;
    legal = [];
    clearHighlights();
    setDossier(null);
    refreshStatus();
  }
}

// ---------------------------------------------------------------------------
// Snapshots, undo, reset
// ---------------------------------------------------------------------------
function snapshot() {
  return {
    board: board.map(row => row.map(p => (p ? {
      type: p.type, color: p.color, index: p.index ?? 0,
      characterId: p.character?.id || null,
      promoted: !!p.promoted,
    } : null))),
    turn,
    history: [...history],
  };
}

function restore(s) {
  battle.cancel();
  clearHighlights();
  clearPieceModels();
  promotedIds.clear();
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = s.board[r][c];
    if (!p) { board[r][c] = null; continue; }
    const character = p.characterId ? profileById(p.characterId) : undefined;
    board[r][c] = { type: p.type, color: p.color, index: p.index ?? 0, character, promoted: !!p.promoted };
    if (p.promoted && character) promotedIds.add(character.id);
    placePiece(board[r][c], r, c);
  }
  turn = s.turn;
  history = [...s.history];
  selected = null;
  legal = [];
  gameOver = false;
  statusOverride = null;
  setDossier(null);
  updateFallen();
  updateMoves();
  refreshStatus();
}

function undoMove() {
  if (battle.isBusy()) {
    battle.cancel();
    restore(states[states.length - 1]);
    showToast('Move cancelled');
    return;
  }
  if (states.length <= 1) {
    showToast('Nothing to undo');
    return;
  }
  states.pop();
  restore(states[states.length - 1]);
  showToast('Move undone');
}

function resetGame(announce = true) {
  battle.cancel();
  clearHighlights();
  clearPieceModels();
  promotedIds.clear();
  setupInitialPosition();
  turn = 'w';
  selected = null;
  legal = [];
  history = [];
  gameOver = false;
  statusOverride = null;
  setDossier(null);
  updateFallen();
  updateMoves();
  refreshStatus();
  states = [snapshot()];
  if (announce) showToast('A new court assembles');
}

// ---------------------------------------------------------------------------
// Input: tap/click to command, drag to orbit
// ---------------------------------------------------------------------------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const activePointers = new Set();
let pressInfo = null;

function pickSquare(clientX, clientY) {
  pointer.x = (clientX / innerWidth) * 2 - 1;
  pointer.y = -(clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  boardGroup.updateMatrixWorld(true);
  const targets = [...squares, ...pieces.values()];
  const hits = raycaster.intersectObjects(targets, true);
  if (!hits.length) return null;
  let o = hits[0].object;
  while (o && o !== boardGroup && o.userData?.r === undefined) o = o.parent;
  if (!o || o === boardGroup || o.userData.r === undefined) return null;
  return { r: o.userData.r, c: o.userData.c };
}

const canvas = renderer.domElement;
canvas.addEventListener('pointerdown', e => {
  activePointers.add(e.pointerId);
  camAnim = null;
  if (activePointers.size > 1) {
    pressInfo = null;
    return;
  }
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  pressInfo = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
});
canvas.addEventListener('pointerup', e => {
  activePointers.delete(e.pointerId);
  if (!pressInfo || pressInfo.id !== e.pointerId) return;
  const dist = Math.hypot(e.clientX - pressInfo.x, e.clientY - pressInfo.y);
  const held = performance.now() - pressInfo.t;
  pressInfo = null;
  if (dist > 7 || held > 700) return;
  const hit = pickSquare(e.clientX, e.clientY);
  if (hit) handleSquareClick(hit.r, hit.c);
});
canvas.addEventListener('pointercancel', e => {
  activePointers.delete(e.pointerId);
  pressInfo = null;
});
canvas.addEventListener('contextmenu', e => e.preventDefault());

document.getElementById('reset').addEventListener('click', () => resetGame(true));
document.getElementById('undo').addEventListener('click', undoMove);
document.getElementById('rotate').addEventListener('click', rotateCamera);

// Smooth 180-degree camera orbit
let camAnim = null;
function rotateCamera() {
  if (battle.isBusy()) return;
  controls.update();
  let from = controls.getAzimuthalAngle();
  let to = from + Math.PI;
  camAnim = { start: performance.now(), from, to, duration: 780 };
}
controls.addEventListener('start', () => { camAnim = null; });

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
function onResize() {
  const wasNarrow = camera.fov > 38;
  camera.aspect = innerWidth / innerHeight;
  const nowNarrow = narrow();
  camera.fov = nowNarrow ? 42 : 33;
  camera.updateProjectionMatrix();
  if (wasNarrow !== nowNarrow) {
    if (nowNarrow) camera.position.set(0, 18.2, 20.4);
    else camera.position.set(1.2, 14.0, 11.3);
    controls.target.set(nowNarrow ? 0 : 1.2, nowNarrow ? 0.05 : 0, nowNarrow ? 0 : -0.1);
    controls.maxDistance = nowNarrow ? 42 : 23;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  controls.update();
}
addEventListener('resize', onResize);

const easeInOutSine = t => -(Math.cos(Math.PI * t) - 1) / 2;
let lastFrame = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
  lastFrame = now;

  // Keep the selected figure and tactical markers quietly alive
  for (let i = 0; i < highlightGroup.children.length; i++) {
    const m = highlightGroup.children[i];
    const kind = m.userData.kind;
    if (kind === 'selected') m.scale.setScalar(1 + 0.028 * Math.sin(now * 0.0042));
    else if (kind === 'capture') m.scale.setScalar(1 + 0.07 * Math.sin(now * 0.006 + i));
    else m.scale.setScalar(1 + 0.16 * Math.sin(now * 0.0055 + i * 0.8));
  }

  controls.update();
  if (camAnim) {
    const t = Math.min(1, (now - camAnim.start) / camAnim.duration);
    const theta = camAnim.from + (camAnim.to - camAnim.from) * easeInOutSine(t);
    const radius = Math.hypot(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
    camera.position.x = controls.target.x + Math.sin(theta) * radius;
    camera.position.z = controls.target.z + Math.cos(theta) * radius;
    camera.lookAt(controls.target);
    if (t >= 1) camAnim = null;
  }

  battle.update(now, dt);
  life.update(now, dt, pieces.values(), selected ? pieces.get(selected.piece) : null, battle.activeModels());

  // Impact camera shake, applied for one frame only
  let sx = 0, sy = 0, sz = 0;
  const shake = battle.getShake();
  if (shake > 0) {
    const amp = 0.055 * shake;
    sx = (Math.random() - 0.5) * amp * 2;
    sy = (Math.random() - 0.5) * amp * 2;
    sz = (Math.random() - 0.5) * amp;
    camera.position.x += sx;
    camera.position.y += sy;
    camera.position.z += sz;
  }
  renderer.render(scene, camera);
  if (shake > 0) {
    camera.position.x -= sx;
    camera.position.y -= sy;
    camera.position.z -= sz;
  }
}

// ---------------------------------------------------------------------------
// Boot and dev helpers
// ---------------------------------------------------------------------------
if (import.meta.env.DEV) {
  window.__chessDev = {
    screenOf(r, c, y = 0.85) {
      const v = new THREE.Vector3(squareX(c), BOARD_TOP + y, squareZ(r)).project(camera);
      return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight };
    },
    state() {
      return {
        turn,
        history: [...history],
        busy: battle.isBusy(),
        selected: selected ? { r: selected.r, c: selected.c, type: selected.piece.type } : null,
        gameOver,
        pieces: pieces.size,
        variants: [...pieces.values()].map(m => m.userData.variant),
        names: [...pieces.values()].map(m => m.userData.character?.name),
        fallen: [...fallenListEl.querySelectorAll('.fallen-name')].map(n => n.textContent),
        dossier: {
          name: dossierNameEl.textContent,
          eyebrow: dossierEyebrowEl.textContent,
          title: dossierTitleEl.textContent,
          active: dossierEl.classList.contains('active'),
          fallen: dossierEl.classList.contains('fallen'),
        },
        rows: board.map(row => row.map(p => (p ? `${p.color}${p.type}` : null))),
      };
    },
    highlights: () => highlightGroup.children.map(m => m.userData.kind),
    camera: () => camera.position.toArray(),
    stats: () => ({
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
    }),
    setShadows: v => { renderer.shadowMap.enabled = v; },
    pose: (r, c) => life.poseOf(pieces.get(board[r][c])),
    lifeCount: () => life.count(),
    pick: (x, y) => pickSquare(x, y),
    modelAt: (r, c) => pieces.get(board[r][c]),
    sampleLife: (seconds, r, c) => {
      life.update(seconds * 1000, 0.05, pieces.values(),
        selected ? pieces.get(selected.piece) : null, battle.activeModels());
      return r === undefined ? null : life.poseOf(pieces.get(board[r][c]));
    },
    modelsReady: () => [...pieces.values()].filter(m => m.userData.realistic).length,
    setView: (x, y, z, tx = 0, ty = 0.8, tz = 0) => {
      camera.position.set(x, y, z);
      controls.target.set(tx, ty, tz);
      controls.update();
      renderer.render(scene, camera);
    },
  };
}

(async function boot() {
  try {
    await preloadCharacterModels();
  } catch (err) {
    console.warn('[court] character models failed to load, using procedural figures.', err);
  }
  resetGame(false);
  lastFrame = performance.now();
  requestAnimationFrame(animate);
  const curtain = document.getElementById('boot');
  if (curtain) {
    curtain.classList.add('done');
    setTimeout(() => curtain.remove(), 650);
  }
})();
