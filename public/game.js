import * as THREE from 'three';

/* =====================================================================
   METRO RUSH - original 3-lane endless runner (Three.js)
   ===================================================================== */

const $ = (id) => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

const LANES = [-2.2, 0, 2.2];
const GRAV = 42;            // units / s^2
const JUMP_V = 15.5;        // apex ~2.9 units
const SPAWN_Z = 125;
const BASE_SPEED = 15;
const MAX_SPEED = 36;
const STAND_H = 1.8, ROLL_H = 0.8;

const CHARS = [
  { id: 'rio',  name: 'Rio',  skin: 0xf2c9a0, top: 0xff7a1a, pants: 0x2b3a67, shoe: 0xffffff, hat: 'cap',     hatC: 0xd62828 },
  { id: 'nova', name: 'Nova', skin: 0x8d5a3b, top: 0x1fb5a8, pants: 0x222233, shoe: 0xffd166, hat: 'spike',   hatC: 0x8e44ad },
  { id: 'zed',  name: 'Zed',  skin: 0xe8b48a, top: 0x2f6fed, pants: 0x444444, shoe: 0xe63946, hat: 'beanie',  hatC: 0xffd60a, shades: true },
  { id: 'kira', name: 'Kira', skin: 0xf6d2b8, top: 0x3cb371, pants: 0x5a3d7a, shoe: 0xffffff, hat: 'bob',     hatC: 0xff5fa2 },
  { id: 'bolt', name: 'Bolt', skin: 0xb8c4cf, top: 0x6c7a89, pants: 0x3a4650, shoe: 0xff8a00, hat: 'antenna', hatC: 0xff3b3b, robot: true },
];

/* ------------------------------------------------------------ renderer */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
const scene = new THREE.Scene();
{
  const c = document.createElement('canvas'); c.width = 2; c.height = 256;
  const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#4b6cb7'); gr.addColorStop(0.55, '#f7b267'); gr.addColorStop(1, '#f9c784');
  g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
  scene.background = new THREE.CanvasTexture(c);
}
scene.fog = new THREE.Fog(0xf9c784, 45, 140);
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 300);
scene.add(new THREE.HemisphereLight(0xfff1d6, 0x556070, 1.0));
const sun = new THREE.DirectionalLight(0xffe2b0, 1.4); sun.position.set(-8, 16, 10); scene.add(sun);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = camera.aspect < 0.8 ? 78 : 62;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); resize();

const L = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
const box = (w, h, d, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };

/* ------------------------------------------------------------ world: track */
const TILE = 20, NT = 9;
const tiles = [];
{
  const railMat = L(0xaab0b8), sleeperMat = L(0x4b3621);
  const railGeo = new THREE.BoxGeometry(0.12, 0.15, TILE);
  const sleeperGeo = new THREE.BoxGeometry(2.0, 0.1, 0.28);
  for (let i = 0; i < NT; i++) {
    const g = new THREE.Group();
    const inst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, LANES.length * 10);
    const m4 = new THREE.Matrix4(); let n = 0;
    for (const lx of LANES) {
      for (const s of [-0.7, 0.7]) { const r = new THREE.Mesh(railGeo, railMat); r.position.set(lx + s, 0.1, 0); g.add(r); }
      for (let k = 0; k < 10; k++) { m4.makeTranslation(lx, 0.05, -TILE / 2 + k * 2 + 1); inst.setMatrixAt(n++, m4); }
    }
    g.add(inst);
    g.position.z = 20 - i * TILE;
    scene.add(g); tiles.push(g);
  }
  // ballast + platforms (static, long)
  scene.add(box(7.4, 0.1, 420, L(0x6e6b66), 0, -0.05, -170));
  for (const s of [-1, 1]) {
    scene.add(box(6, 0.6, 420, L(0x9a9aa3), s * 6.6, 0.3, -170));
    scene.add(box(0.2, 0.02, 420, L(0xffd23f), s * 3.7, 0.61, -170));
    scene.add(box(0.5, 1.2, 420, L(0x4b4e63), s * 9.4, 0.9, -170));
  }
}

/* ------------------------------------------------------------ world: buildings */
const winTex = (() => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    g.fillStyle = Math.random() < 0.3 ? '#ffe9a8' : '#5b6b88'; g.fillRect(x * 16 + 3, y * 16 + 3, 10, 10);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
})();
const BCOL = [0xd9c5b2, 0xc8a38a, 0x9fb4c7, 0xb8a1c9, 0xe0b0a0, 0xa7c4a0];
const BSTEP = 18, BN = 14;
const buildings = [];
function styleBuilding(b) {
  const w = rnd(7, 11), h = rnd(12, 34), d = 14;
  b.geometry.dispose();
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 6, uv.getY(i) * h / 6);
  b.geometry = geo;
  b.material.color.setHex(pick(BCOL));
  b.userData.w = w; b.userData.h = h;
  b.position.y = h / 2 - 0.5;
}
for (const s of [-1, 1]) {
  for (let i = 0; i < BN; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ map: winTex }));
    styleBuilding(b);
    b.position.x = s * (12.2 + b.userData.w / 2);
    b.position.z = 20 - i * BSTEP;
    b.userData.side = s;
    scene.add(b); buildings.push(b);
  }
}

/* ------------------------------------------------------------ characters */
function buildCharacter(d) {
  const g = new THREE.Group();
  const skin = L(d.skin), top = L(d.top), pants = L(d.pants), shoe = L(d.shoe), hatM = L(d.hatC);
  const torso = box(0.64, 0.74, 0.36, top, 0, 1.1, 0); g.add(torso);
  g.add(box(0.5, 0.3, 0.2, L(0x333a4d), 0, 1.15, 0.28));            // backpack
  const head = new THREE.Group(); head.position.set(0, 1.72, 0); g.add(head);
  head.add(box(0.44, 0.44, 0.44, skin));
  const eyeM = L(d.robot ? 0x00e5ff : 0x111111, d.robot ? { emissive: 0x00a5bf } : {});
  head.add(box(0.07, 0.07, 0.02, eyeM, -0.1, 0.03, -0.23), box(0.07, 0.07, 0.02, eyeM, 0.1, 0.03, -0.23));
  if (d.shades) head.add(box(0.38, 0.09, 0.03, L(0x111111), 0, 0.04, -0.23));
  switch (d.hat) {
    case 'cap':     head.add(box(0.48, 0.16, 0.48, hatM, 0, 0.26, 0), box(0.4, 0.05, 0.28, hatM, 0, 0.19, -0.33)); break;
    case 'spike':   for (let i = -2; i <= 2; i++) head.add(box(0.1, 0.22 + (2 - Math.abs(i)) * 0.06, 0.4, hatM, i * 0.1, 0.34, 0)); break;
    case 'beanie':  head.add(box(0.5, 0.22, 0.5, hatM, 0, 0.26, 0), box(0.14, 0.1, 0.14, L(0xffffff), 0, 0.42, 0)); break;
    case 'bob':     head.add(box(0.52, 0.2, 0.52, hatM, 0, 0.24, 0), box(0.52, 0.36, 0.12, hatM, 0, -0.02, 0.23), box(0.08, 0.34, 0.4, hatM, -0.25, -0.02, 0), box(0.08, 0.34, 0.4, hatM, 0.25, -0.02, 0)); break;
    case 'antenna': head.add(box(0.04, 0.3, 0.04, L(0x888888), 0, 0.37, 0), box(0.1, 0.1, 0.1, hatM, 0, 0.55, 0)); break;
  }
  const mkLimb = (x, y, w, h, mat, tipMat) => {
    const p = new THREE.Group(); p.position.set(x, y, 0);
    p.add(box(w, h, w, mat, 0, -h / 2, 0));
    if (tipMat) p.add(box(w + 0.02, 0.18, w + 0.12, tipMat, 0, -h + 0.09, -0.04));
    g.add(p); return p;
  };
  const armL = mkLimb(-0.44, 1.42, 0.2, 0.62, d.robot ? L(d.skin) : top, skin);
  const armR = mkLimb(0.44, 1.42, 0.2, 0.62, d.robot ? L(d.skin) : top, skin);
  const legL = mkLimb(-0.17, 0.75, 0.26, 0.75, pants, shoe);
  const legR = mkLimb(0.17, 0.75, 0.26, 0.75, pants, shoe);
  g.userData.rig = { torso, head, armL, armR, legL, legR };
  return g;
}

const holder = new THREE.Group();      // world position of the player (feet)
const pivot = new THREE.Group();       // roll pivot (body centre)
holder.add(pivot); scene.add(holder);
const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3 }));
shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
let charMesh = null, rig = null, charIdx = +(localStorage.getItem('mr_char') || 0) % CHARS.length;
function setChar(i) {
  charIdx = i; localStorage.setItem('mr_char', i);
  if (charMesh) pivot.remove(charMesh);
  charMesh = buildCharacter(CHARS[i]); charMesh.position.y = -0.6; pivot.add(charMesh);
  rig = charMesh.userData.rig;
  document.querySelectorAll('.char').forEach((el, k) => el.classList.toggle('sel', k === i));
}

/* ------------------------------------------------------------ obstacles */
const TRAIN_COLORS = [0xd64545, 0x2e86ab, 0x3a9d5d, 0xe0a030, 0x7b5ea7, 0xe07b39];
const windowMat = L(0x1c2a3a, { emissive: 0x0a1018 });
function mkTrain(len, h, color, windows) {
  const g = new THREE.Group();
  const bodyH = h - 0.18 - 0.25;
  g.add(box(2.0, bodyH, len, L(color), 0, 0.25 + bodyH / 2, 0));
  g.add(box(2.1, 0.18, len + 0.1, L(0x3a3f4a), 0, h - 0.09, 0));
  g.add(box(2.02, 0.16, len + 0.02, L(0xf4f1de), 0, 0.62, 0));
  g.add(box(1.9, 0.3, len - 0.2, L(0x2a2d36), 0, 0.12, 0));
  if (windows) {
    const n = Math.max(1, Math.floor((len - 1) / 2.4));
    for (let k = 0; k < n; k++) {
      const z = -len / 2 + 1.4 + k * ((len - 2.8) / Math.max(1, n - 1 || 1));
      for (const s of [-1, 1]) g.add(box(0.05, 0.6, 1.3, windowMat, s * 1.01, h * 0.62, n === 1 ? 0 : z));
    }
    g.add(box(1.5, 0.7, 0.05, windowMat, 0, h * 0.62, len / 2 + 0.01));
  } else {
    for (let k = -1; k <= 1; k += 1) for (const s of [-1, 1]) g.add(box(0.04, bodyH - 0.2, 0.08, L(0x00000033), s * 1.01, 0.25 + bodyH / 2, k * (len / 4)));
  }
  for (const s of [-1, 1]) g.add(box(0.28, 0.2, 0.06, L(0xfff6b0, { emissive: 0xaa9a30 }), s * 0.6, 0.55, len / 2 + 0.03));
  return g;
}
function mkLowBarrier() {
  const g = new THREE.Group();
  g.add(box(1.8, 0.9, 0.7, L(0xf4f1de), 0, 0.45, 0));
  for (let k = -2; k <= 2; k++) g.add(box(0.28, 0.92, 0.72, L(0xe63946), k * 0.36, 0.45, 0));
  g.add(box(1.9, 0.1, 0.8, L(0x2a2d36), 0, 0.9, 0));
  return g;
}
function mkOverhead() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) g.add(box(0.16, 2.1, 0.16, L(0x555a6e), s * 0.98, 1.05, 0));
  g.add(box(2.1, 0.85, 0.4, L(0x2d3142), 0, 1.575, 0));
  g.add(box(2.12, 0.12, 0.42, L(0xffd23f), 0, 1.25, 0));
  g.add(box(1.4, 0.4, 0.05, L(0xff6b6b, { emissive: 0x551010 }), 0, 1.65, 0.22));
  return g;
}

const objs = [];       // {mesh,x,len,hw,top,bottom,solid}
const coins = [];
const picks = [];
const coinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.09, 16); coinGeo.rotateX(Math.PI / 2);
const coinMat = L(0xffc107, { emissive: 0x8a5a00 });
function addCoin(x, y, z) {
  const m = new THREE.Mesh(coinGeo, coinMat); m.position.set(x, y, z); scene.add(m); coins.push(m);
}
function addObj(mesh, x, z, o) {
  mesh.position.set(x, 0, z); scene.add(mesh);
  objs.push({ mesh, x, ...o });
}
const PICK = {
  magnet: { color: 0xe63946, dur: 9, label: '🧲' },
  x2:     { color: 0xffd60a, dur: 10, label: '×2' },
  jet:    { color: 0x9aa7b5, dur: 5.5, label: '🚀' },
};
function addPickup(kind, x, y, z) {
  const g = new THREE.Group();
  const col = PICK[kind].color;
  if (kind === 'magnet') { g.add(new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.12, 8, 16, Math.PI), L(col, { emissive: 0x550000 }))); }
  else if (kind === 'x2') { g.add(box(0.6, 0.6, 0.6, L(col, { emissive: 0x665500 }))); }
  else { g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.7, 10), L(col, { emissive: 0x303a45 }))); g.add(box(0.2, 0.2, 0.2, L(0xff8a00, { emissive: 0x803000 }), 0, -0.4, 0)); }
  g.position.set(x, y, z); scene.add(g); picks.push({ mesh: g, kind });
}

/* ------------------------------------------------------------ state */
const S = {};
let best = +(localStorage.getItem('mr_best') || 0);
$('bestHud').textContent = best;

function resetState() {
  Object.assign(S, {
    mode: 'menu', speed: BASE_SPEED, dist: 0, coins: 0, score: 0, lane: 1, laneFrom: 1, x: 0, y: 0, vy: 0,
    grounded: true, rolling: 0, mag: 0, x2: 0, jet: 0, inv: 0, bumpCd: 0, safe: 1, nextSpawn: 20,
    phase: 0, shake: 0, t: 0, roll: 0, dead: false, started: 0, scoreCoins: 0, distScore: 0,
  });
}
resetState();
function clearWorld() {
  for (const o of objs) scene.remove(o.mesh); objs.length = 0;
  for (const c of coins) scene.remove(c); coins.length = 0;
  for (const p of picks) scene.remove(p.mesh); picks.length = 0;
}

/* ------------------------------------------------------------ spawner */
function spawnRow() {
  const zs = -SPAWN_Z;
  if (S.jet > 0) {
    const lane = pick([0, 1, 2]);
    for (let k = 0; k < 7; k++) addCoin(LANES[lane], 4.6, zs - k * 1.8);
    return 13;
  }
  const diff = Math.min(1, S.dist / 1800);
  S.safe = clamp(S.safe + pick([-1, 0, 0, 1]), 0, 2);
  const safe = S.safe;
  const nBlock = Math.random() < 0.15 + 0.5 * diff ? 2 : 1;
  const blocked = shuffle([0, 1, 2].filter((l) => l !== safe)).slice(0, nBlock);
  const plan = blocked.map((lane) => {
    const t = Math.random();
    if (t < 0.38) return { lane, kind: 'train', len: rnd(8, 14) };
    if (t < 0.62) return { lane, kind: 'cargo', len: rnd(6, 10) };
    if (t < 0.80) return { lane, kind: 'low', len: 0.7 };
    return { lane, kind: 'over', len: 0.5 };
  });
  const rowLen = Math.max(5, ...plan.map((p) => p.len));
  const zc = zs - rowLen / 2;
  for (const p of plan) {
    const x = LANES[p.lane];
    if (p.kind === 'train') addObj(mkTrain(p.len, 3.4, pick(TRAIN_COLORS), true), x, zc, { len: p.len, hw: 1.0, top: 3.4, bottom: 0, solid: true });
    else if (p.kind === 'cargo') {
      addObj(mkTrain(p.len, 1.6, pick(TRAIN_COLORS), false), x, zc, { len: p.len, hw: 1.0, top: 1.6, bottom: 0, solid: true });
      for (let z = -p.len / 2 + 1; z <= p.len / 2 - 1; z += 1.7) addCoin(x, 2.5, zc + z);
    } else if (p.kind === 'low') {
      addObj(mkLowBarrier(), x, zc, { len: 0.7, hw: 0.9, top: 0.9, bottom: 0, solid: true });
      addCoin(x, 2.3, zc - 0.8); addCoin(x, 2.6, zc); addCoin(x, 2.3, zc + 0.8);
    } else {
      addObj(mkOverhead(), x, zc, { len: 0.5, hw: 1.0, top: 2.0, bottom: 1.15, solid: false });
      addCoin(x, 0.6, zc - 1); addCoin(x, 0.6, zc); addCoin(x, 0.6, zc + 1);
    }
  }
  const sx = LANES[safe];
  const r = Math.random();
  if (r < 0.2) {
    addObj(mkLowBarrier(), sx, zc, { len: 0.7, hw: 0.9, top: 0.9, bottom: 0, solid: true });
    addCoin(sx, 2.3, zc - 0.8); addCoin(sx, 2.6, zc); addCoin(sx, 2.3, zc + 0.8);
  } else if (r < 0.32) {
    addObj(mkOverhead(), sx, zc, { len: 0.5, hw: 1.0, top: 2.0, bottom: 1.15, solid: false });
    addCoin(sx, 0.6, zc - 1); addCoin(sx, 0.6, zc); addCoin(sx, 0.6, zc + 1);
  } else {
    for (let z = -rowLen / 2 + 0.5; z <= rowLen / 2 - 0.5; z += 1.7) addCoin(sx, 0.9, zc + z);
    if (Math.random() < 0.08) addPickup(pick(['magnet', 'x2', 'jet']), sx, 1.4, zc);
  }
  return rowLen;
}

/* ------------------------------------------------------------ audio */
let actx = null;
function beep(freq, dur = 0.1, type = 'square', vol = 0.06, slide = 0) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, actx.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), actx.currentTime + dur);
    g.gain.setValueAtTime(vol, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
    o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + dur);
  } catch (e) { /* audio blocked */ }
}
const sfx = {
  coin: () => beep(988, 0.09, 'square', 0.04, 400),
  jump: () => beep(300, 0.18, 'triangle', 0.08, 300),
  roll: () => beep(220, 0.15, 'sawtooth', 0.04, -120),
  bump: () => beep(120, 0.15, 'sawtooth', 0.08, -60),
  power: () => { beep(523, 0.1, 'square', 0.05); setTimeout(() => beep(784, 0.15, 'square', 0.05), 90); },
  crash: () => { beep(160, 0.5, 'sawtooth', 0.12, -120); beep(90, 0.6, 'square', 0.08, -50); },
};

/* ------------------------------------------------------------ input */
function act(a) {
  if (S.mode !== 'playing') return;
  if (a === 'left' || a === 'right') {
    const nl = clamp(S.lane + (a === 'left' ? -1 : 1), 0, 2);
    if (nl !== S.lane) { S.laneFrom = S.lane; S.lane = nl; }
  } else if (a === 'jump') {
    if (S.grounded && S.jet <= 0) { S.vy = JUMP_V; S.grounded = false; S.rolling = 0; sfx.jump(); }
  } else if (a === 'roll') {
    if (!S.grounded && S.jet <= 0) S.vy = -24;
    else if (S.jet <= 0) { S.rolling = 0.65; S.roll = 0; sfx.roll(); }
  }
}
window.addEventListener('keydown', (e) => {
  const k = e.key;
  if (['ArrowLeft', 'a', 'A'].includes(k)) act('left');
  else if (['ArrowRight', 'd', 'D'].includes(k)) act('right');
  else if (['ArrowUp', 'w', 'W', ' '].includes(k)) { act('jump'); e.preventDefault(); }
  else if (['ArrowDown', 's', 'S'].includes(k)) { act('roll'); e.preventDefault(); }
  else if (k === 'Enter' && S.mode === 'over') $('again').click();
});
let t0 = null;
canvas.addEventListener('pointerdown', (e) => { t0 = { x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener('pointerup', (e) => {
  if (!t0) return;
  const dx = e.clientX - t0.x, dy = e.clientY - t0.y; t0 = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) { act('jump'); return; }
  if (Math.abs(dx) > Math.abs(dy)) act(dx < 0 ? 'left' : 'right'); else act(dy < 0 ? 'jump' : 'roll');
});

/* ------------------------------------------------------------ online scores */
const API = '/api';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const getName = () => $('name').value.replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 14);
async function loadBoard(target) {
  const ol = $(target);
  try {
    const r = await fetch(`${API}/leaderboard?n=10`);
    if (!r.ok) throw 0;
    const rows = await r.json();
    const me = getName().toLowerCase();
    ol.innerHTML = rows.length
      ? rows.map((x) => `<li class="${x.name.toLowerCase() === me ? 'me' : ''}"><span><b>${x.rank}</b>${esc(x.name)}</span><span>${x.score.toLocaleString()}</span></li>`).join('')
      : '<li>No scores yet - be the first!</li>';
  } catch { ol.innerHTML = '<li>Leaderboard offline</li>'; }
}
async function submitScore() {
  const stat = $('stat'); const name = getName();
  if (name.length < 2) { stat.textContent = 'Enter a name (2+ chars) on the menu to post scores.'; return; }
  if (S.score <= best) { stat.textContent = ''; return; }
  stat.textContent = 'Saving score…';
  try {
    const r = await fetch(`${API}/score`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name, score: S.score, coins: S.coins, duration: Math.max(1, (performance.now() - S.started) / 1000), ch: CHARS[charIdx].id }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || 'failed');
    best = Math.max(best, S.score); localStorage.setItem('mr_best', best);
    stat.textContent = j.saved ? (j.rank ? `New best saved online - rank #${j.rank}! 🎉` : 'New best saved online! 🎉') : `Your online best is ${j.best.toLocaleString()}`;
  } catch (e) { stat.textContent = 'Could not save online: ' + e.message; }
  $('fBest').textContent = Math.max(best, S.score);
}

/* ------------------------------------------------------------ game flow */
function startGame() {
  clearWorld(); resetState();
  S.mode = 'playing'; S.started = performance.now();
  localStorage.setItem('mr_name', getName());
  $('menu').classList.add('hidden'); $('over').classList.add('hidden'); $('hud').style.display = 'flex';
  charMesh.rotation.set(0, 0, 0); pivot.rotation.set(0, 0, 0);
  beep(440, 0.12, 'square', 0.05, 440);
}
function crash() {
  if (S.mode !== 'playing') return;
  S.mode = 'over'; S.shake = 0.7; sfx.crash();
  setTimeout(async () => {
    $('hud').style.display = 'none';
    $('fScore').textContent = S.score.toLocaleString(); $('fCoins').textContent = S.coins; $('fBest').textContent = Math.max(best, S.score);
    $('stat').textContent = ''; $('over').classList.remove('hidden');
    await submitScore(); loadBoard('lb2');
  }, 900);
}
function showMenu() {
  clearWorld(); resetState(); $('over').classList.add('hidden'); $('menu').classList.remove('hidden'); $('hud').style.display = 'none'; loadBoard('lb1');
}

$('play').onclick = startGame;
$('again').onclick = startGame;
$('toMenu').onclick = showMenu;
$('name').value = localStorage.getItem('mr_name') || '';
$('chars').innerHTML = CHARS.map((c, i) => `<button class="char" data-i="${i}"><i style="background:#${c.top.toString(16).padStart(6, '0')}"></i>${c.name}</button>`).join('');
document.querySelectorAll('.char').forEach((el) => el.addEventListener('click', () => setChar(+el.dataset.i)));
setChar(charIdx);
loadBoard('lb1');

/* ------------------------------------------------------------ update */
const POW_ICON = { mag: '🧲 MAGNET', x2: '×2 SCORE', jet: '🚀 JETPACK' };
function updateHud() {
  $('score').textContent = S.score.toLocaleString();
  $('coins').textContent = S.coins;
  const chips = [];
  if (S.mag > 0) chips.push(`<span class="chip">${POW_ICON.mag} ${Math.ceil(S.mag)}</span>`);
  if (S.x2 > 0) chips.push(`<span class="chip">${POW_ICON.x2} ${Math.ceil(S.x2)}</span>`);
  if (S.jet > 0) chips.push(`<span class="chip">${POW_ICON.jet} ${Math.ceil(S.jet)}</span>`);
  $('pw').innerHTML = chips.join('');
  $('bestHud').textContent = Math.max(best, S.score);
}

function worldScroll(dz) {
  for (const t of tiles) { t.position.z += dz; if (t.position.z > 20) t.position.z -= NT * TILE; }
  for (const b of buildings) { b.position.z += dz; if (b.position.z > 30) { b.position.z -= BN * BSTEP; styleBuilding(b); b.position.x = b.userData.side * (12.2 + b.userData.w / 2); } }
  for (const o of objs) o.mesh.position.z += dz;
  for (const c of coins) c.position.z += dz;
  for (const p of picks) p.mesh.position.z += dz;
}

function update(dt) {
  S.t += dt;
  if (S.mode === 'menu') {                       // idle showcase: run in place, camera in front
    S.phase += dt * 11; worldScroll(10 * dt);
    S.speed = 10; animateChar(dt, true);
    camera.position.lerp(new THREE.Vector3(2.4 + Math.sin(S.t * 0.5) * 0.6, 1.7, -4.6), 0.08);
    camera.lookAt(0, 1.1, 0); return;
  }

  if (S.mode === 'playing') {
    S.speed = Math.min(MAX_SPEED, BASE_SPEED + S.dist * 0.006) * (S.jet > 0 ? 1.15 : 1);
    const dz = S.speed * dt;
    S.dist += dz;
    const mult = S.x2 > 0 ? 2 : 1;
    S.distScore += dz * mult * 0.5;
    S.score = Math.floor(S.distScore + S.scoreCoins);
    S.mag = Math.max(0, S.mag - dt); S.x2 = Math.max(0, S.x2 - dt); S.inv = Math.max(0, S.inv - dt); S.bumpCd = Math.max(0, S.bumpCd - dt);
    if (S.jet > 0) { S.jet -= dt; if (S.jet <= 0) { S.jet = 0; S.inv = 1.4; } }
    S.rolling = Math.max(0, S.rolling - dt);

    worldScroll(dz);
    S.nextSpawn -= dz;
    if (S.nextSpawn <= 0) { const len = spawnRow(); S.nextSpawn = len + 12 + rnd(0, 8) + S.speed * 0.55; }

    // lateral movement (smooth, snappy)
    const tx = LANES[S.lane];
    S.x += (tx - S.x) * Math.min(1, 14 * dt);

    const ph = S.rolling > 0 ? ROLL_H : STAND_H, pw = 0.36;
    let ground = 0, hitFront = false, hitSide = false;
    for (const o of objs) {
      const z = o.mesh.position.z, half = o.len / 2;
      if (z - half > 0.4 || z + half < -0.4) continue;
      if (Math.abs(S.x - o.x) >= o.hw + pw) continue;
      if (o.solid) {
        if (S.y >= o.top - 0.35) { ground = Math.max(ground, o.top); }
        else if (S.jet <= 0 && S.inv <= 0) {
          const pen = (z + half) + 0.4;            // how far the object's front is inside us
          if (pen < 1.0) hitFront = true; else hitSide = true;
        }
      } else if (S.jet <= 0 && S.inv <= 0 && S.y < o.top && S.y + ph > o.bottom) hitFront = true;
    }
    if (hitFront) { crash(); }
    else if (hitSide && S.bumpCd <= 0) {          // scraped the side of a train: bounce back
      S.lane = S.laneFrom; S.bumpCd = 0.35; S.shake = 0.35; sfx.bump();
    }

    // vertical physics
    if (S.jet > 0) { S.y += (4.6 - S.y) * Math.min(1, 5 * dt); S.vy = 0; S.grounded = false; }
    else {
      S.vy -= GRAV * dt; S.y += S.vy * dt;
      if (S.y <= ground) { if (S.vy < -2 && !S.grounded) S.shake = Math.max(S.shake, 0.08); S.y = ground; S.vy = 0; S.grounded = true; }
      else if (S.y > ground + 0.02) S.grounded = false;
    }

    // collectibles
    const magOn = S.mag > 0;
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i]; const p = c.position;
      if (magOn && p.z > -22 && Math.abs(p.x - S.x) < 7) {
        p.x += (S.x - p.x) * Math.min(1, 9 * dt); p.y += (S.y + 1 - p.y) * Math.min(1, 9 * dt); p.z += (0 - p.z) * Math.min(1, 5 * dt);
      }
      if (Math.abs(p.z) < 0.9 && Math.abs(p.x - S.x) < 0.9 && p.y > S.y - 0.3 && p.y < S.y + ph + 0.3) {
        scene.remove(c); coins.splice(i, 1); S.coins++; S.scoreCoins += 10 * mult; sfx.coin(); continue;
      }
      if (p.z > 10) { scene.remove(c); coins.splice(i, 1); }
    }
    for (let i = picks.length - 1; i >= 0; i--) {
      const pk = picks[i], p = pk.mesh.position;
      pk.mesh.rotation.y += dt * 3;
      if (Math.abs(p.z) < 1.1 && Math.abs(p.x - S.x) < 1.1 && p.y > S.y - 0.5 && p.y < S.y + ph + 0.5) {
        scene.remove(pk.mesh); picks.splice(i, 1); sfx.power();
        if (pk.kind === 'magnet') S.mag = PICK.magnet.dur; else if (pk.kind === 'x2') S.x2 = PICK.x2.dur; else { S.jet = PICK.jet.dur; S.rolling = 0; }
      } else if (p.z > 10) { scene.remove(pk.mesh); picks.splice(i, 1); }
    }
    for (let i = objs.length - 1; i >= 0; i--) if (objs[i].mesh.position.z > 14) { scene.remove(objs[i].mesh); objs.splice(i, 1); }
    for (const c of coins) c.rotation.y += dt * 5;

    S.phase += dt * (6 + S.speed * 0.45);
    animateChar(dt, false);
    updateHud();
  } else if (S.mode === 'over') {
    pivot.rotation.x += (-1.3 - pivot.rotation.x) * Math.min(1, 6 * dt);
    S.vy -= GRAV * dt; S.y = Math.max(0, S.y + S.vy * dt); if (S.y === 0) S.vy = 0;
    holder.position.set(S.x, S.y, 0);
  }

  // camera
  S.shake = Math.max(0, S.shake - dt);
  const sh = S.shake * 0.35;
  const tx = S.x * 0.55, ty = 4.3 + S.y * 0.45, tz = 7.8;
  camera.position.x += (tx - camera.position.x) * Math.min(1, 8 * dt) + (Math.random() - 0.5) * sh;
  camera.position.y += (ty - camera.position.y) * Math.min(1, 6 * dt) + (Math.random() - 0.5) * sh;
  camera.position.z += (tz - camera.position.z) * Math.min(1, 4 * dt);
  camera.lookAt(S.x * 0.35, 1.7 + S.y * 0.3, -10);
}

function animateChar(dt, idle) {
  const r = rig; if (!r) return;
  holder.position.set(idle ? 0 : S.x, idle ? 0 : S.y, 0);
  shadow.position.set(holder.position.x, 0.03, 0);
  let gy = 0; for (const o of objs) { const z = o.mesh.position.z; if (o.solid && Math.abs(z) < o.len / 2 && Math.abs(S.x - o.x) < o.hw && S.y >= o.top - 0.4) gy = Math.max(gy, o.top); }
  shadow.position.y = (idle ? 0 : gy) + 0.03;
  shadow.scale.setScalar(clamp(1 - (S.y - gy) * 0.12, 0.4, 1));
  pivot.position.y = 0.6;
  charMesh.position.y = -0.6;
  charMesh.rotation.z = idle ? 0 : clamp((LANES[S.lane] - S.x) * -0.12, -0.3, 0.3);

  if (!idle && S.rolling > 0) {                  // tuck & spin
    S.roll += dt * 16; pivot.rotation.x = -S.roll; pivot.position.y = 0.4;
    r.legL.rotation.x = r.legR.rotation.x = -1.5; r.armL.rotation.x = r.armR.rotation.x = -1.4;
    return;
  }
  pivot.rotation.x = 0;
  if (!idle && S.jet > 0) {                      // flying pose
    pivot.rotation.x = -0.5;
    r.legL.rotation.x = 0.4; r.legR.rotation.x = 0.7; r.armL.rotation.x = r.armR.rotation.x = -2.6;
    return;
  }
  if (!idle && !S.grounded) {                    // airborne pose
    r.legL.rotation.x = -0.9; r.legR.rotation.x = 0.5; r.armL.rotation.x = -2.5; r.armR.rotation.x = -2.2;
    return;
  }
  const s = Math.sin(S.phase);
  r.legL.rotation.x = s * 1.0; r.legR.rotation.x = -s * 1.0;
  r.armL.rotation.x = -s * 0.9; r.armR.rotation.x = s * 0.9;
  r.torso.rotation.y = s * 0.1;
  r.head.position.y = 1.72 + Math.abs(s) * 0.05;
  holder.position.y += Math.abs(Math.cos(S.phase)) * 0.07;
}

/* ------------------------------------------------------------ main loop */
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
