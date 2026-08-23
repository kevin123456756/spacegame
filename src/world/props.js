import * as THREE from 'three';
import { createAllTextures, createAnimatedScreen } from '../core/textures.js';

const T = createAllTextures();

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WALL = T.wall || {};
const WALLD = T.wallDark || {};
const GRATE = T.grate || {};
const HAZARD = T.hazard || {};
const CRATE = T.crate || {};
const PIPE = T.pipe || {};

const CYAN = 0x57d9ff;
const AMBER = 0xffb454;
const RED_ON = new THREE.Color(0xff4034).multiplyScalar(2.2);
const RED_DIM = new THREE.Color(0xff4034).multiplyScalar(0.3);
const GREEN_ON = new THREE.Color(0x39ff88).multiplyScalar(2.2);

const M = {
  hull: new THREE.MeshStandardMaterial({ map: WALL.map ?? null, normalMap: WALL.normalMap ?? null, roughnessMap: WALL.roughnessMap ?? null, color: 0xb4bcc3, metalness: 0.3, roughness: 1 }),
  hullDark: new THREE.MeshStandardMaterial({ map: WALLD.map ?? null, normalMap: WALLD.normalMap ?? null, roughnessMap: WALLD.roughnessMap ?? null, color: 0x99a2ab, metalness: 0.45, roughness: 1 }),
  grate: new THREE.MeshStandardMaterial({ map: GRATE.map ?? null, normalMap: GRATE.normalMap ?? null, roughnessMap: GRATE.roughnessMap ?? null, color: 0x8d979f, metalness: 0.55, roughness: 0.9 }),
  hazard: new THREE.MeshStandardMaterial({ map: HAZARD.map ?? null, normalMap: HAZARD.normalMap ?? null, roughnessMap: HAZARD.roughnessMap ?? null, color: 0xffffff, metalness: 0.2, roughness: 0.95 }),
  crate: new THREE.MeshStandardMaterial({ map: CRATE.map ?? null, normalMap: CRATE.normalMap ?? null, roughnessMap: CRATE.roughnessMap ?? null, color: 0xffffff, metalness: 0.15, roughness: 0.95 }),
  pipe: new THREE.MeshStandardMaterial({ map: PIPE.map ?? null, normalMap: PIPE.normalMap ?? null, roughnessMap: PIPE.roughnessMap ?? null, color: 0xc2cad0, metalness: 0.6, roughness: 0.85 }),
  trim: new THREE.MeshStandardMaterial({ color: 0x232a31, metalness: 0.5, roughness: 0.55 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x77808a, metalness: 0.85, roughness: 0.38 }),
  alu: new THREE.MeshStandardMaterial({ color: 0xb9c2cb, metalness: 0.8, roughness: 0.42 }),
  black: new THREE.MeshStandardMaterial({ color: 0x0d1115, metalness: 0.2, roughness: 0.75 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x171a1e, metalness: 0.1, roughness: 0.95 }),
  red: new THREE.MeshStandardMaterial({ color: 0xb0342c, metalness: 0.35, roughness: 0.5 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xa8894f, metalness: 0.9, roughness: 0.35 }),
  cream: new THREE.MeshStandardMaterial({ color: 0xded2b4, metalness: 0.05, roughness: 0.62 }),
  fabric: new THREE.MeshStandardMaterial({ color: 0x5d7482, metalness: 0, roughness: 1 }),
  blanket: new THREE.MeshStandardMaterial({ color: 0x4e6b78, metalness: 0, roughness: 1 }),
  mattress: new THREE.MeshStandardMaterial({ color: 0xcdd6dd, metalness: 0, roughness: 1 }),
  pillow: new THREE.MeshStandardMaterial({ color: 0xe6ecf1, metalness: 0, roughness: 1 }),
  curtain: new THREE.MeshPhysicalMaterial({ color: 0x9fd8ef, transparent: true, opacity: 0.26, roughness: 0.25, metalness: 0, side: THREE.DoubleSide, depthWrite: false }),
  suit: new THREE.MeshStandardMaterial({ color: 0x39434d, metalness: 0.3, roughness: 0.7 }),
  visor: new THREE.MeshStandardMaterial({ color: 0x0a2a33, emissive: new THREE.Color(CYAN).multiplyScalar(0.8), metalness: 0.6, roughness: 0.2 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x4caf6d, metalness: 0, roughness: 0.8, side: THREE.DoubleSide }),
  leaf2: new THREE.MeshStandardMaterial({ color: 0x3d9c5c, metalness: 0, roughness: 0.8, side: THREE.DoubleSide }),
  stem: new THREE.MeshStandardMaterial({ color: 0x39734a, metalness: 0, roughness: 0.9 }),
  flower: new THREE.MeshStandardMaterial({ color: 0xf291b2, emissive: new THREE.Color(0xf291b2).multiplyScalar(0.35), roughness: 0.7 }),
  soil: new THREE.MeshStandardMaterial({ color: 0x241d16, metalness: 0, roughness: 1 }),
  rag: new THREE.MeshStandardMaterial({ color: 0xb96a33, metalness: 0, roughness: 1, side: THREE.DoubleSide }),
  ceramic: new THREE.MeshStandardMaterial({ color: 0xe8eaec, metalness: 0.05, roughness: 0.35 }),
  ceramicDS: new THREE.MeshStandardMaterial({ color: 0xe8eaec, metalness: 0.05, roughness: 0.35, side: THREE.DoubleSide }),
  coffee: new THREE.MeshStandardMaterial({ color: 0x3a2418, metalness: 0.1, roughness: 0.25 }),
  key: new THREE.MeshStandardMaterial({ color: 0x30373f, metalness: 0.4, roughness: 0.6 }),
  bay: new THREE.MeshStandardMaterial({ map: GRATE.map ?? null, color: 0x6d757d, metalness: 0.6, roughness: 0.85 }),
  amberPlastic: new THREE.MeshStandardMaterial({ color: 0xc77f2e, metalness: 0.1, roughness: 0.6 }),
  cableB: new THREE.MeshStandardMaterial({ color: 0x2b4a66, metalness: 0.2, roughness: 0.7 }),
  cableR: new THREE.MeshStandardMaterial({ color: 0x7e2f28, metalness: 0.2, roughness: 0.7 }),
  shellDS: new THREE.MeshStandardMaterial({ color: 0x77808a, metalness: 0.85, roughness: 0.38, side: THREE.DoubleSide }),
  cyanE: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(CYAN).multiplyScalar(2.2), roughness: 0.4 }),
  amberE: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(AMBER).multiplyScalar(2.2), roughness: 0.4 }),
  greenE: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(0x39ff88).multiplyScalar(2.2), roughness: 0.4 }),
  redE: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(0xff4034).multiplyScalar(2.2), roughness: 0.4 }),
  warmE: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(0xffd9a0).multiplyScalar(1.8), roughness: 0.4 }),
  growE: new THREE.MeshStandardMaterial({ color: 0x1a0b16, emissive: new THREE.Color(0xff5fd0).multiplyScalar(1.3), roughness: 0.5 }),
  runnerE: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(CYAN).multiplyScalar(2.6), roughness: 0.4 }),
  cellCore: new THREE.MeshStandardMaterial({ color: 0x06222e, emissive: new THREE.Color(CYAN).multiplyScalar(3), roughness: 0.3 })
};

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16),
  cylLo: new THREE.CylinderGeometry(1, 1, 1, 8),
  led: new THREE.SphereGeometry(1, 8, 6)
};
G.pipe09 = new THREE.CylinderGeometry(0.09, 0.09, 1, 14);
G.pipe07 = new THREE.CylinderGeometry(0.07, 0.07, 1, 12);
G.pipe05 = new THREE.CylinderGeometry(0.05, 0.05, 1, 10);
G.flange09 = new THREE.CylinderGeometry(0.125, 0.125, 0.035, 14);
G.flange07 = new THREE.CylinderGeometry(0.105, 0.105, 0.035, 12);
G.flange05 = new THREE.CylinderGeometry(0.085, 0.085, 0.035, 10);
for (const k of ['pipe09', 'pipe07', 'pipe05', 'flange09', 'flange07', 'flange05']) G[k].rotateZ(Math.PI / 2);
G.keyCap = new THREE.BoxGeometry(0.054, 0.018, 0.046);
G.baySlot = new THREE.BoxGeometry(0.26, 0.018, 0.006);
G.louver = new THREE.BoxGeometry(0.5, 0.014, 0.055);

let LEAF_GEO = null;
function leafGeo() {
  if (!LEAF_GEO) {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.bezierCurveTo(0.09, 0.08, 0.1, 0.3, 0, 0.5);
    sh.bezierCurveTo(-0.1, 0.3, -0.09, 0.08, 0, 0);
    LEAF_GEO = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: false });
    LEAF_GEO.translate(0, 0, -0.003);
  }
  return LEAF_GEO;
}

const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();

function inst(im, i, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  _p.set(x, y, z);
  _s.set(sx, sy, sz);
  _m4.compose(_p, _q, _s);
  im.setMatrixAt(i, _m4);
}

function blk(mat, w, h, d, x, y, z) {
  const m = new THREE.Mesh(G.box, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  return m;
}

function cylY(mat, r, h, x, y, z, seg = G.cyl) {
  const m = new THREE.Mesh(seg, mat);
  m.scale.set(r, h, r);
  m.position.set(x, y, z);
  return m;
}

function panel(mat, w, h, d) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function ctex(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

let SMOKE_TEX = null;
function smokeTex() {
  if (!SMOKE_TEX) {
    const [c, g] = makeCanvas(64, 64);
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0.28)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    SMOKE_TEX = ctex(c);
  }
  return SMOKE_TEX;
}

let ARROW_TEX = null;
function arrowTex() {
  if (!ARROW_TEX) {
    const rnd = mulberry32(71);
    const [c, g] = makeCanvas(128, 128);
    g.fillStyle = 'rgba(20,24,28,0.85)';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#ffb454';
    g.lineWidth = 5;
    g.strokeRect(6, 6, 116, 116);
    g.fillStyle = '#ffb454';
    g.beginPath();
    g.moveTo(64, 18);
    g.lineTo(94, 58);
    g.lineTo(76, 58);
    g.lineTo(76, 84);
    g.lineTo(52, 84);
    g.lineTo(52, 58);
    g.lineTo(34, 58);
    g.closePath();
    g.fill();
    g.font = '700 21px Consolas, monospace';
    g.textAlign = 'center';
    g.fillStyle = '#e8f2f8';
    g.fillText('ESTE LADO', 64, 108);
    for (let i = 0; i < 30; i++) {
      g.fillStyle = 'rgba(120,120,120,0.12)';
      g.fillRect(rnd() * 128, rnd() * 128, rnd() * 10, 1);
    }
    ARROW_TEX = ctex(c);
  }
  return ARROW_TEX;
}

let STICKER_VEGA = null;
let STICKER_SCRATCH = null;
function lockerStickers() {
  if (!STICKER_VEGA) {
    const rnd = mulberry32(73);
    const [c, g] = makeCanvas(256, 96);
    g.fillStyle = '#e8e4da';
    g.fillRect(0, 0, 256, 96);
    g.fillStyle = '#232a31';
    g.fillRect(0, 68, 256, 28);
    g.font = '700 32px Consolas, monospace';
    g.textAlign = 'center';
    g.fillStyle = '#14181d';
    g.fillText('MIEMBRO:', 128, 44);
    g.font = '700 20px Consolas, monospace';
    g.fillStyle = '#57d9ff';
    g.fillText('VEGA', 128, 88);
    for (let i = 0; i < 50; i++) {
      g.fillStyle = 'rgba(70,70,70,0.14)';
      g.fillRect(rnd() * 256, rnd() * 96, rnd() * 9, 1);
    }
    STICKER_VEGA = ctex(c);
  }
  if (!STICKER_SCRATCH) {
    const rnd = mulberry32(79);
    const [c, g] = makeCanvas(128, 128);
    const cols = ['#ffb454', '#14181d', '#ffb454', '#14181d'];
    for (let i = 0; i < 8; i++) {
      g.fillStyle = cols[i % 4];
      g.save();
      g.translate(64, 64);
      g.rotate(-Math.PI / 4);
      g.fillRect(-90, -80 + i * 20, 180, 10);
      g.restore();
    }
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 30; i++) {
      g.strokeStyle = 'rgba(0,0,0,0.85)';
      g.lineWidth = 0.5 + rnd() * 2.5;
      g.beginPath();
      const x = rnd() * 128;
      const y = rnd() * 128;
      g.moveTo(x, y);
      g.lineTo(x + rnd() * 30 - 15, y + rnd() * 30 - 15);
      g.stroke();
    }
    STICKER_SCRATCH = ctex(c);
  }
  return [STICKER_VEGA, STICKER_SCRATCH];
}

let BARREL_LABEL = null;
function barrelLabelTex() {
  if (!BARREL_LABEL) {
    const [c, g] = makeCanvas(256, 192);
    g.fillStyle = '#d8d3c6';
    g.fillRect(0, 0, 256, 192);
    g.strokeStyle = '#14181d';
    g.lineWidth = 8;
    g.strokeRect(8, 8, 240, 176);
    g.beginPath();
    g.moveTo(128, 26);
    g.lineTo(206, 116);
    g.lineTo(50, 116);
    g.closePath();
    g.fillStyle = '#ffc93c';
    g.fill();
    g.lineWidth = 7;
    g.strokeStyle = '#14181d';
    g.stroke();
    g.fillStyle = '#14181d';
    g.font = '900 46px Consolas, monospace';
    g.textAlign = 'center';
    g.fillText('!', 128, 106);
    g.font = '900 44px Consolas, monospace';
    g.fillText('PROP', 128, 168);
    BARREL_LABEL = ctex(c);
  }
  return BARREL_LABEL;
}

let GRILLE_DOTS = null;
function grilleDotsTex() {
  if (!GRILLE_DOTS) {
    const [c, g] = makeCanvas(128, 96);
    g.fillStyle = '#cfc3a2';
    g.fillRect(0, 0, 128, 96);
    g.fillStyle = '#4a4436';
    for (let y = 8; y < 92; y += 11) {
      for (let x = 8; x < 122; x += 11) {
        g.beginPath();
        g.arc(x, y, 3.4, 0, Math.PI * 2);
        g.fill();
      }
    }
    GRILLE_DOTS = ctex(c);
  }
  return GRILLE_DOTS;
}

function fibPoints(n, r) {
  const a = new Float32Array(n * 3);
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const rad = Math.sqrt(Math.max(0, 1 - y * y));
    const th = ga * i;
    a[i * 3] = Math.cos(th) * rad * r;
    a[i * 3 + 1] = y * r;
    a[i * 3 + 2] = Math.sin(th) * rad * r;
  }
  return a;
}

function wrapWords(g, txt, maxW) {
  const words = String(txt).toUpperCase().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (g.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 4);
}

const barrelMats = new Map();
function barrelMat(hex) {
  let m = barrelMats.get(hex);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: PIPE.map ?? null, normalMap: PIPE.normalMap ?? null, roughnessMap: PIPE.roughnessMap ?? null, color: new THREE.Color(hex), metalness: 0.5, roughness: 0.85 });
    barrelMats.set(hex, m);
  }
  return m;
}


export function makeConsole(variant = 'status') {
  const g = new THREE.Group();
  g.name = 'console_' + variant;
  const screen = createAnimatedScreen(512, 256, variant);
  const skirt = panel(M.trim, 1.06, 0.1, 0.68);
  skirt.position.y = 0.05;
  g.add(skirt);
  const ped = panel(M.hullDark, 0.94, 0.56, 0.6);
  ped.position.y = 0.38;
  g.add(ped);
  g.add(blk(M.hazard, 0.9, 0.07, 0.02, 0, 0.16, 0.305));
  const hous = panel(M.hull, 1.08, 0.5, 0.64);
  hous.position.set(0, 0.91, -0.02);
  g.add(hous);
  for (const s of [-1, 1]) {
    const vent = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.32), M.grate);
    vent.rotation.y = (s * Math.PI) / 2;
    vent.position.set(s * 0.545, 0.91, -0.02);
    g.add(vent);
  }
  const scrG = new THREE.Group();
  scrG.position.set(0, 1.03, 0.18);
  scrG.rotation.x = -0.42;
  g.add(scrG);
  const bezel = blk(M.trim, 0.88, 0.56, 0.06, 0, 0, -0.01);
  scrG.add(bezel);
  const sgeo = new THREE.PlaneGeometry(0.76, 0.46, 16, 6);
  const sp = sgeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i);
    sp.setZ(i, 0.055 * Math.cos((x / 0.38) * (Math.PI / 2)));
  }
  sgeo.computeVertexNormals();
  const smesh = new THREE.Mesh(sgeo, new THREE.MeshBasicMaterial({ map: screen.texture, toneMapped: false }));
  smesh.position.z = 0.032;
  scrG.add(smesh);
  scrG.add(blk(M.alu, 0.88, 0.05, 0.02, 0, -0.3, 0.02));
  const ledMats = [];
  const ledSrc = [M.amberE, M.cyanE, M.greenE];
  for (let i = 0; i < 3; i++) {
    const lm = ledSrc[i].clone();
    ledMats.push(lm);
    const led = new THREE.Mesh(G.led, lm);
    led.scale.setScalar(0.014);
    led.position.set(-0.37 + i * 0.055, -0.245, 0.035);
    scrG.add(led);
  }
  const kb = new THREE.Group();
  kb.position.set(0, 0.845, 0.34);
  kb.rotation.x = 0.48;
  g.add(kb);
  kb.add(blk(M.trim, 0.98, 0.03, 0.32, 0, 0, 0));
  const keys = new THREE.InstancedMesh(G.keyCap, M.key, 60);
  let ki = 0;
  for (let r = 0; r < 4; r++) {
    for (let c2 = 0; c2 < 15; c2++) {
      inst(keys, ki++, -0.43 + c2 * 0.0615, 0.024, -0.105 + r * 0.07);
    }
  }
  keys.instanceMatrix.needsUpdate = true;
  kb.add(keys);
  g.userData.animate = (t) => {
    screen.update(t);
    for (let i = 0; i < ledMats.length; i++) {
      ledMats[i].emissiveIntensity = Math.sin(t * (2.3 + i * 1.15) + i * 2.1) > 0 ? 2.2 : 0.25;
    }
  };
  return g;
}

export function makeServerRack() {
  const g = new THREE.Group();
  g.name = 'server_rack';
  const rand = mulberry32(202);
  const body = panel(M.hullDark, 0.78, 2.2, 0.76);
  body.position.y = 1.1;
  g.add(body);
  const plinth = panel(M.trim, 0.82, 0.09, 0.8);
  plinth.position.y = 0.045;
  g.add(plinth);
  g.add(blk(M.hazard, 0.74, 0.055, 0.02, 0, 0.115, 0.395));
  const cap = panel(M.hull, 0.8, 0.05, 0.78);
  cap.position.y = 2.185;
  g.add(cap);
  for (const s of [-1, 1]) {
    g.add(blk(M.steel, 0.05, 1.98, 0.06, s * 0.355, 1.13, 0.39));
  }
  const slots = new THREE.InstancedMesh(G.baySlot, M.black, 40);
  let si = 0;
  const ledGeoS = G.led;
  for (let b = 0; b < 8; b++) {
    const yb = 0.34 + b * 0.215;
    const plate = panel(M.bay, 0.62, 0.175, 0.03);
    plate.position.set(0, yb, 0.4);
    g.add(plate);
    g.add(blk(M.alu, 0.16, 0.03, 0.015, 0.22, yb + 0.05, 0.42));
    for (let L = 0; L < 2; L++) {
      const lm = rand() < 0.65 ? M.greenE : M.amberE;
      const led = new THREE.Mesh(ledGeoS, lm);
      led.scale.setScalar(0.011);
      led.position.set(-0.24 + L * 0.055, yb + 0.045, 0.42);
      g.add(led);
    }
    for (let j = 0; j < 5; j++) {
      inst(slots, si++, 0.03, yb - 0.05 + j * 0.026, 0.417);
    }
  }
  slots.instanceMatrix.needsUpdate = true;
  g.add(slots);
  const runner = blk(M.runnerE, 0.52, 0.018, 0.008, 0, 0.34, 0.407);
  g.add(runner);
  const mkCable = (pts, mat) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.02, 6), mat);
    tube.castShadow = false;
    return tube;
  };
  g.add(mkCable([[0.41, 1.85, 0.28], [0.56, 1.35, 0.44], [0.52, 0.75, 0.5], [0.46, 0.12, 0.42]], M.rubber));
  g.add(mkCable([[0.41, 1.6, 0.34], [0.58, 1.1, 0.48], [0.54, 0.5, 0.52], [0.45, 0.1, 0.36]], M.cableB));
  g.add(mkCable([[-0.41, 1.75, 0.3], [-0.57, 1.2, 0.46], [-0.53, 0.6, 0.51], [-0.45, 0.11, 0.4]], M.cableR));
  g.userData.animate = (t) => {
    const k = Math.abs(((t * 0.22) % 2) - 1);
    runner.position.y = 0.34 + k * 1.68;
    M.runnerE.emissiveIntensity = 2.2 + Math.sin(t * 9) * 0.5;
  };
  return g;
}

export function makeBed() {
  const g = new THREE.Group();
  g.name = 'bed';
  const base = panel(M.hullDark, 2.06, 0.28, 0.9);
  base.position.y = 0.19;
  g.add(base);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const f = cylY(M.rubber, 0.05, 0.1, sx * 0.95, 0.05, sz * 0.36, G.cylLo);
      f.castShadow = true;
      g.add(f);
    }
  }
  g.add(blk(M.hazard, 2.02, 0.06, 0.02, 0, 0.085, 0.455));
  const mattress = panel(M.mattress, 1.96, 0.15, 0.8);
  mattress.position.y = 0.405;
  g.add(mattress);
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(1.97, 0.035, 0.81), M.fabric);
  sheet.position.y = 0.4975;
  g.add(sheet);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.82), M.blanket);
  blanket.position.set(-0.45, 0.5075, 0);
  blanket.rotation.y = 0.012;
  blanket.castShadow = true;
  g.add(blanket);
  const pillow = panel(M.pillow, 0.42, 0.09, 0.48);
  pillow.position.set(0.72, 0.535, 0);
  pillow.rotation.z = 0.05;
  g.add(pillow);
  g.add(blk(M.steel, 0.05, 0.05, 0.08, 0.86, 0.36, 0.47));
  const pole = cylY(M.steel, 0.013, 0.62, 0.86, 0.67, 0.49);
  pole.castShadow = true;
  g.add(pole);
  const arm = cylY(M.steel, 0.011, 0.3, 0.71, 0.985, 0.49);
  arm.rotation.z = Math.PI / 2;
  g.add(arm);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.09, 10, 1, true), M.steel);
  shade.position.set(0.58, 0.95, 0.49);
  g.add(shade);
  const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.038, 12), M.warmE);
  bulb.rotation.x = Math.PI / 2;
  bulb.position.set(0.58, 0.908, 0.49);
  g.add(bulb);
  const rail = cylY(M.alu, 0.012, 1.9, 0, 0.92, 0);
  rail.rotation.z = Math.PI / 2;
  g.add(rail);
  const cgeo = new THREE.CylinderGeometry(0.47, 0.47, 1.35, 16, 1, true, -Math.PI * 0.3, Math.PI * 0.72);
  cgeo.rotateZ(Math.PI / 2);
  const cloth = new THREE.Mesh(cgeo, M.curtain);
  cloth.position.set(0.5, 0.56, 0);
  g.add(cloth);
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.475, 0.011, 6, 20), M.alu);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(1.0 + i * 0.05, 0.56, 0);
    g.add(ring);
  }
  const pad = blk(M.trim, 0.12, 0.05, 0.02, -0.85, 0.56, 0.46);
  g.add(pad);
  const padLed = new THREE.Mesh(G.led, M.amberE);
  padLed.scale.setScalar(0.009);
  padLed.position.set(-0.85, 0.59, 0.472);
  g.add(padLed);
  return g;
}

export function makeLocker() {
  const g = new THREE.Group();
  g.name = 'locker';
  const rand = mulberry32(404);
  const body = panel(M.hull, 0.6, 2, 0.5);
  body.position.y = 1;
  g.add(body);
  const plinth = blk(M.trim, 0.64, 0.08, 0.54, 0, 0.04, 0);
  plinth.castShadow = true;
  g.add(plinth);
  const backI = blk(M.black, 0.52, 1.84, 0.02, 0, 1, -0.225);
  g.add(backI);
  const rail = cylY(M.alu, 0.012, 0.5, 0, 1.72, -0.08);
  rail.rotation.z = Math.PI / 2;
  g.add(rail);
  const suit = new THREE.Group();
  suit.position.set(0, 0, -0.08);
  g.add(suit);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 10, Math.PI), M.steel);
  hook.position.y = 1.69;
  suit.add(hook);
  const torso = cylY(M.suit, 0.095, 0.36, 0, 1.32, 0);
  torso.castShadow = true;
  suit.add(torso);
  const shoulders = new THREE.Mesh(G.sph, M.suit);
  shoulders.scale.set(0.17, 0.07, 0.09);
  shoulders.position.y = 1.5;
  suit.add(shoulders);
  const helmet = new THREE.Mesh(G.sph, M.suit);
  helmet.scale.setScalar(0.105);
  helmet.position.y = 1.63;
  suit.add(helmet);
  const visor = new THREE.Mesh(G.sph, M.visor);
  visor.scale.set(0.075, 0.055, 0.05);
  visor.position.set(0, 1.63, 0.07);
  suit.add(visor);
  for (const s of [-1, 1]) {
    const leg = cylY(M.suit, 0.05, 0.55, s * 0.045, 0.92, 0, G.cylLo);
    suit.add(leg);
  }
  const doorP = new THREE.Group();
  doorP.position.set(-0.295, 1.02, 0.25);
  g.add(doorP);
  const door = panel(M.hull, 0.585, 1.94, 0.045);
  door.position.x = 0.295;
  doorP.add(door);
  doorP.add(blk(M.steel, 0.02, 0.16, 0.03, 0.52, -0.15, 0.035));
  doorP.add(blk(M.alu, 0.08, 0.1, 0.02, 0.5, 0.05, 0.032));
  for (const vy of [0.78, -0.78]) {
    const vg = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.14), M.grate);
    vg.position.set(0.295, vy, 0.026);
    doorP.add(vg);
  }
  const [vegaTex, scratchTex] = lockerStickers();
  const vega = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.09), new THREE.MeshStandardMaterial({ map: vegaTex, roughness: 0.7 }));
  vega.position.set(0.295, 0.42, 0.027);
  doorP.add(vega);
  const scratch = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.13), new THREE.MeshStandardMaterial({ map: scratchTex, transparent: true, roughness: 0.6 }));
  scratch.position.set(0.22, 0.18, 0.028);
  scratch.rotation.z = 0.14;
  doorP.add(scratch);
  doorP.rotation.y = -(0.18 + rand() * 0.32);
  return g;
}


export function makeCrateStack(count = 6) {
  const g = new THREE.Group();
  g.name = 'crate_stack';
  const rand = mulberry32(505);
  const n = Math.max(1, Math.min(count | 0 || 6, 14));
  const slots = [
    { x: 0, z: 0, h: 0, top: 9 },
    { x: 0.8, z: 0.06, h: 0, top: 9 },
    { x: -0.78, z: -0.05, h: 0, top: 9 },
    { x: 0.06, z: 0.82, h: 0, top: 9 },
    { x: -0.8, z: 0.8, h: 0, top: 9 },
    { x: 0.85, z: -0.82, h: 0, top: 9 },
    { x: -0.05, z: -0.84, h: 0, top: 9 }
  ];
  const sizes = [];
  for (let i = 0; i < n; i++) sizes.push(0.6 + rand() * 0.6);
  sizes.sort((a, b) => b - a);
  const decalMat = new THREE.MeshStandardMaterial({ map: arrowTex(), roughness: 0.8 });
  const band = (s) => {
    const bg = new THREE.Group();
    const th = 0.02;
    bg.add(blk(M.rubber, s + 0.05, th, 0.014, 0, s / 2 + 0.006, 0));
    bg.add(blk(M.rubber, s + 0.05, th, 0.014, 0, -s / 2 - 0.006, 0));
    bg.add(blk(M.rubber, 0.014, s + 0.05, th, 0, 0, s / 2 + 0.006));
    bg.add(blk(M.rubber, 0.014, s + 0.05, th, 0, 0, -s / 2 - 0.006));
    return bg;
  };
  for (const s of sizes) {
    let slot = null;
    let stackCand = null;
    for (const sl of slots) {
      if (sl.h === 0 && sl.top >= s) {
        slot = sl;
        break;
      }
    }
    if (!slot) {
      for (const sl of slots) {
        if ((sl.n || 0) > 0 && (sl.n || 0) < 3 && s <= sl.top * 0.88) {
          if (!stackCand || sl.h < stackCand.h) stackCand = sl;
        }
      }
    }
    if (!slot) slot = stackCand || slots.reduce((a, b) => (b.h < a.h ? b : a), slots[0]);
    slot.n = (slot.n || 0) + 1;
    const y = slot.h + s / 2;
    const crate = panel(M.crate, s, s, s);
    crate.position.set(slot.x + (rand() - 0.5) * 0.08, y, slot.z + (rand() - 0.5) * 0.08);
    crate.rotation.y = (rand() - 0.5) * 0.32;
    crate.rotation.x = (rand() - 0.5) * 0.03;
    crate.rotation.z = (rand() - 0.5) * 0.03;
    g.add(crate);
    slot.h = y + s / 2;
    slot.top = Math.min(slot.top, s);
    if (rand() < 0.65) {
      const d1 = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), decalMat);
      d1.position.set(0, 0, s / 2 + 0.004);
      crate.add(d1);
      const d2 = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), decalMat);
      d2.rotation.x = -Math.PI / 2;
      d2.position.set(0, s / 2 + 0.004, 0);
      crate.add(d2);
    }
    if (rand() < 0.4) {
      crate.add(band(s));
      const b2 = band(s);
      b2.rotation.y = Math.PI / 2;
      crate.add(b2);
    }
  }
  return g;
}

export function makeBarrel(colorHex = '#39708f') {
  const g = new THREE.Group();
  g.name = 'barrel';
  const mat = barrelMat(colorHex);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.86, 20), mat);
  body.position.y = 0.43;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  for (const ry of [0.22, 0.64]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.273, 0.017, 8, 24), M.steel);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = ry;
    g.add(rib);
  }
  for (const ry of [0.045, 0.815]) {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.285, 0.05, 20), M.steel);
    rim.position.y = ry;
    g.add(rim);
  }
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.045, 18), M.alu);
  lid.position.y = 0.888;
  g.add(lid);
  const plug = cylY(M.brass, 0.045, 0.035, 0.09, 0.925, 0.04, G.cylLo);
  g.add(plug);
  const breather = cylY(M.steel, 0.02, 0.03, -0.11, 0.92, -0.05, G.cylLo);
  g.add(breather);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.225), new THREE.MeshStandardMaterial({ map: barrelLabelTex(), roughness: 0.7 }));
  label.position.set(0, 0.45, 0.272);
  g.add(label);
  return g;
}

export function makePlanter(plants = 3) {
  const g = new THREE.Group();
  g.name = 'planter';
  const rand = mulberry32(707);
  const n = Math.max(1, Math.min(plants | 0 || 3, 6));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = panel(M.alu, 0.06, 0.6, 0.06);
      leg.position.set(sx * 1.04, 0.3, sz * 0.36);
      g.add(leg);
    }
  }
  for (const sz of [-1, 1]) {
    const rl = panel(M.alu, 2.2, 0.07, 0.06);
    rl.position.set(0, 0.635, sz * 0.36);
    g.add(rl);
  }
  for (const sx of [-1, 1]) {
    const re = panel(M.alu, 0.06, 0.07, 0.72);
    re.position.set(sx * 1.07, 0.635, 0);
    g.add(re);
  }
  for (const sz of [-1, 1]) {
    g.add(blk(M.alu, 2.12, 0.03, 0.04, 0, 0.31, sz * 0.3));
  }
  const tray = panel(M.hullDark, 2.02, 0.1, 0.62);
  tray.position.y = 0.55;
  g.add(tray);
  const soil = panel(M.soil, 1.96, 0.05, 0.56);
  soil.position.y = 0.615;
  g.add(soil);
  const bar = blk(M.growE, 1.9, 0.025, 0.09, 0, 0.69, 0);
  g.add(bar);
  const geo = leafGeo();
  const leaves = [];
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  for (let i = 0; i < n; i++) {
    const px = (n === 1 ? 0 : -0.78 + (i * 1.56) / (n - 1)) + (rand() - 0.5) * 0.1;
    const pz = (rand() - 0.5) * 0.24;
    const b1 = (rand() - 0.5) * 0.16;
    const b2 = b1 + (rand() - 0.5) * 0.1;
    const curve = new THREE.CatmullRomCurve3([v(px, 0.63, pz), v(px + b1 * 0.6, 0.8, pz * 0.8), v(px + b2, 0.98, pz * 0.5)]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.011, 5), M.stem);
    g.add(stem);
    const leafCount = 6 + ((rand() * 3) | 0);
    for (let L = 0; L < leafCount; L++) {
      const tt = 0.55 + (0.45 * L) / leafCount;
      const p = curve.getPoint(tt);
      const holder = new THREE.Group();
      holder.position.copy(p);
      holder.rotation.y = L * 2.39996 + i;
      g.add(holder);
      const lm = new THREE.Mesh(geo, L % 2 ? M.leaf : M.leaf2);
      const sc = 0.16 + rand() * 0.12;
      lm.scale.setScalar(sc);
      const baseR = -Math.PI / 2 + (rand() - 0.5) * 0.3;
      lm.rotation.z = baseR;
      lm.position.z = 0.01;
      holder.add(lm);
      leaves.push({ m: lm, b: baseR, ph: L * 1.7 + i * 2 });
      if (rand() < 0.35 && L % 3 === 0) {
        const fl = new THREE.Mesh(G.sph, M.flower);
        fl.scale.setScalar(0.022);
        fl.position.set(sc * 0.48, sc * 0.1, 0.01);
        holder.add(fl);
      }
    }
  }
  g.userData.animate = (t) => {
    for (const o of leaves) o.m.rotation.z = o.b + Math.sin(t * 1.4 + o.ph) * 0.07;
  };
  return g;
}


export function makePipes(length = 3) {
  const g = new THREE.Group();
  g.name = 'pipes';
  const len = Math.max(1, length);
  const defs = [
    { geo: G.pipe09, f: G.flange09, y: 0.09 },
    { geo: G.pipe07, f: G.flange07, y: 0.25 },
    { geo: G.pipe05, f: G.flange05, y: 0.37 }
  ];
  for (const d of defs) {
    const p = new THREE.Mesh(d.geo, M.pipe);
    p.scale.x = len;
    p.position.set(len / 2, d.y, 0);
    p.castShadow = true;
    p.receiveShadow = true;
    g.add(p);
    const capA = new THREE.Mesh(d.f, M.steel);
    capA.position.set(0.01, d.y, 0);
    g.add(capA);
    const capB = new THREE.Mesh(d.f, M.steel);
    capB.position.set(len - 0.01, d.y, 0);
    g.add(capB);
  }
  for (let x = 0.75; x < len - 0.2; x += 1.5) {
    for (const d of defs) {
      const fl = new THREE.Mesh(d.f, M.steel);
      fl.position.set(x, d.y, 0);
      g.add(fl);
    }
  }
  const xm = len * 0.5;
  const stem = cylY(M.steel, 0.018, 0.14, xm, 0.44, 0, G.cylLo);
  stem.castShadow = true;
  g.add(stem);
  const wheel = new THREE.Group();
  wheel.position.set(xm, 0.52, 0);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.015, 8, 20), M.red);
  rim.rotation.x = Math.PI / 2;
  rim.castShadow = true;
  wheel.add(rim);
  for (let i = 0; i < 3; i++) {
    const sp = blk(M.red, 0.16, 0.008, 0.012, 0, 0, 0);
    sp.rotation.y = (i * Math.PI) / 3;
    wheel.add(sp);
  }
  const hubDot = new THREE.Mesh(G.sph, M.steel);
  hubDot.scale.setScalar(0.02);
  wheel.add(hubDot);
  g.add(wheel);
  for (let xs = 0.25; xs < len; xs += 1.8) {
    const foot = blk(M.steel, 0.3, 0.04, 0.28, xs, 0.02, -0.17);
    foot.castShadow = true;
    g.add(foot);
    const post = blk(M.steel, 0.05, 0.42, 0.05, xs, 0.23, -0.17);
    post.castShadow = true;
    g.add(post);
    const arm = blk(M.steel, 0.05, 0.04, 0.2, xs, 0.415, -0.08);
    g.add(arm);
    for (const d of defs) {
      const cl = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.011, 6, 16), M.steel);
      cl.rotation.y = Math.PI / 2;
      cl.scale.setScalar(d.y > 0.3 ? 0.55 : d.y > 0.2 ? 0.78 : 1);
      cl.position.set(xs, d.y, 0);
      g.add(cl);
    }
  }
  return g;
}

export function makeCeilingFan() {
  const g = new THREE.Group();
  g.name = 'ceiling_fan';
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.07, 20), M.steel);
  plate.rotation.x = Math.PI / 2;
  plate.position.z = 0.035;
  plate.castShadow = true;
  g.add(plate);
  const shell = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.03, 10, 32), M.alu);
  shell.position.z = 0.13;
  shell.castShadow = true;
  g.add(shell);
  const grill = new THREE.Mesh(new THREE.CircleGeometry(0.43, 24), M.grate);
  grill.position.z = 0.075;
  g.add(grill);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.12, 14), M.steel);
  hub.rotation.x = Math.PI / 2;
  hub.position.z = 0.15;
  hub.castShadow = true;
  g.add(hub);
  const asm = new THREE.Group();
  asm.position.z = 0.21;
  g.add(asm);
  for (let i = 0; i < 5; i++) {
    const hold = new THREE.Group();
    hold.rotation.z = (i * Math.PI * 2) / 5;
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.11, 0.014), M.steel);
    bl.position.x = 0.27;
    bl.rotation.x = 0.5;
    bl.castShadow = true;
    hold.add(bl);
    asm.add(hold);
  }
  for (let i = 0; i < 3; i++) {
    const sp = blk(M.steel, 0.86, 0.018, 0.01, 0, 0, 0.205);
    sp.rotation.z = (i * Math.PI) / 3 + Math.PI / 6;
    g.add(sp);
  }
  const nut = new THREE.Mesh(G.sph, M.alu);
  nut.scale.setScalar(0.03);
  nut.position.z = 0.225;
  g.add(nut);
  g.userData.fan = asm;
  g.userData.animate = (t) => {
    asm.rotation.z = t * 6;
  };
  return g;
}

export function makeHoloGlobe(radius = 0.8) {
  const g = new THREE.Group();
  g.name = 'holo_globe';
  const r = Math.max(0.4, Math.min(radius, 1.2));
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.08, 20), M.hullDark);
  base.position.y = 0.04;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.74, 14), M.steel);
  col.position.y = 0.45;
  col.castShadow = true;
  g.add(col);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 20), M.alu);
  top.position.y = 0.865;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);
  const trimRing = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.008, 6, 32), M.cyanE);
  trimRing.rotation.x = Math.PI / 2;
  trimRing.position.y = 0.892;
  g.add(trimRing);
  const proj = cylY(M.black, 0.055, 0.05, 0, 0.905, 0);
  g.add(proj);
  const lens = new THREE.Mesh(G.sph, M.cyanE);
  lens.scale.setScalar(0.024);
  lens.position.y = 0.935;
  g.add(lens);
  const yc = 1.0 + r * 0.72;
  const holo = new THREE.Group();
  holo.position.y = yc;
  g.add(holo);
  const icoMat = new THREE.MeshBasicMaterial({ color: CYAN, wireframe: true, transparent: true, opacity: 0.85, toneMapped: false });
  const ico = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), icoMat);
  holo.add(ico);
  const ptsGeo = new THREE.BufferGeometry();
  ptsGeo.setAttribute('position', new THREE.BufferAttribute(fibPoints(320, r * 0.96), 3));
  const ptsMat = new THREE.PointsMaterial({ color: CYAN, size: 0.02, sizeAttenuation: true, transparent: true, opacity: 0.9, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false });
  const pts = new THREE.Points(ptsGeo, ptsMat);
  holo.add(pts);
  const ringGeo = new THREE.TorusGeometry(r * 1.18, 0.006, 6, 48);
  const mkRingMat = () => new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.7, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false });
  const ring1 = new THREE.Mesh(ringGeo, mkRingMat());
  ring1.rotation.x = 1.15;
  holo.add(ring1);
  const ring2 = new THREE.Mesh(ringGeo, mkRingMat());
  ring2.rotation.set(0.5, 0, 2.3);
  holo.add(ring2);
  const coneH = yc - 0.92;
  const coneGeo = new THREE.ConeGeometry(r * 0.8, coneH, 20, 1, true);
  coneGeo.rotateX(Math.PI);
  coneGeo.translate(0, coneH / 2, 0);
  const coneMat = new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.position.y = 0.94;
  g.add(cone);
  g.userData.animate = (t) => {
    ico.rotation.y = t * 0.35;
    ico.rotation.x = Math.sin(t * 0.21) * 0.15;
    pts.rotation.y = -t * 0.22;
    ring1.rotation.z = t * 0.5;
    ring2.rotation.x = 0.5 + t * 0.42;
    ring2.rotation.z = -t * 0.3;
    let f = 0.92 + 0.08 * Math.sin(t * 15.7);
    if (Math.sin(t * 3.3) * Math.sin(t * 7.7) > 0.985) f -= 0.5;
    f = Math.max(0.25, f);
    icoMat.opacity = 0.85 * f;
    ptsMat.opacity = 0.9 * f;
    ring1.material.opacity = 0.7 * f;
    ring2.material.opacity = 0.7 * f;
    coneMat.opacity = 0.06 * f;
  };
  return g;
}


export function makeRadio() {
  const g = new THREE.Group();
  g.name = 'radio';
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = cylY(M.brass, 0.011, 0.13, sx * 0.18, 0.065, sz * 0.05, G.cylLo);
      leg.castShadow = true;
      g.add(leg);
    }
  }
  const body = panel(M.cream, 0.45, 0.24, 0.15);
  body.position.y = 0.25;
  g.add(body);
  const roof = blk(M.cream, 0.46, 0.02, 0.16, 0, 0.375, 0);
  roof.castShadow = true;
  g.add(roof);
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.15), new THREE.MeshStandardMaterial({ map: grilleDotsTex(), roughness: 0.7 }));
  grille.position.set(-0.085, 0.25, 0.076);
  g.add(grille);
  const dialBase = new THREE.Mesh(new THREE.CircleGeometry(0.052, 20), M.black);
  dialBase.position.set(0.135, 0.262, 0.0755);
  g.add(dialBase);
  const dialMat = M.amberE.clone();
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.044, 20), dialMat);
  dial.position.set(0.135, 0.262, 0.0765);
  g.add(dial);
  const needle = blk(M.trim, 0.006, 0.078, 0.002, 0.135, 0.262, 0.0775);
  g.add(needle);
  for (const kx of [0.06, 0.21]) {
    const knob = cylY(M.trim, 0.02, 0.024, kx, 0.165, 0.082);
    knob.rotation.x = Math.PI / 2;
    g.add(knob);
  }
  const chip = blk(M.brass, 0.06, 0.018, 0.004, 0.135, 0.335, 0.076);
  g.add(chip);
  const rod = cylY(M.steel, 0.007, 0.36, 0, 0, 0, G.cylLo);
  const antDir = new THREE.Vector3(Math.sin(0.55), Math.cos(0.55), 0);
  rod.rotation.z = -0.55;
  rod.position.copy(antDir).multiplyScalar(0.18).add(new THREE.Vector3(0.17, 0.385, -0.03));
  rod.castShadow = true;
  g.add(rod);
  const tip = new THREE.Mesh(G.sph, M.steel);
  tip.scale.setScalar(0.013);
  tip.position.copy(antDir).multiplyScalar(0.36).add(rod.position);
  g.add(tip);
  g.userData.animate = (t) => {
    needle.rotation.z = Math.sin(t * 0.45) * 0.55;
    dialMat.emissiveIntensity = 1 + Math.sin(t * 1.3) * 0.25;
  };
  return g;
}

export function makePoster(text) {
  const g = new THREE.Group();
  g.name = 'poster';
  const inner = new THREE.Group();
  const rnd = mulberry32(1234);
  const [c, ctx] = makeCanvas(512, 712);
  ctx.fillStyle = '#12161b';
  ctx.fillRect(0, 0, 512, 712);
  ctx.fillStyle = '#57d9ff';
  ctx.fillRect(0, 0, 512, 86);
  ctx.fillStyle = '#0d1115';
  ctx.font = '700 34px Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('KHIONE-7', 256, 56);
  ctx.font = '900 92px Consolas, monospace';
  const lines = wrapWords(ctx, text || 'KHIONE-7', 420);
  let ty = 200;
  for (const ln of lines) {
    ctx.fillStyle = '#57d9ff';
    ctx.fillText(ln, 261, ty + 5);
    ctx.fillStyle = '#e8f2f8';
    ctx.fillText(ln, 256, ty);
    ty += 104;
  }
  ctx.fillStyle = '#ffb454';
  ctx.fillRect(60, ty - 60, 392, 8);
  ctx.fillStyle = '#57d9ff';
  ctx.fillRect(60, ty - 44, 392, 3);
  ctx.strokeStyle = '#57d9ff';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(256, 520, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffb454';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(256, 520, 64, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#9fd8ef';
  ctx.font = '700 30px Consolas, monospace';
  ctx.fillText('KHIONE', 256, 512);
  ctx.fillText('-7-', 256, 548);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.31;
    ctx.beginPath();
    ctx.arc(256 + Math.cos(a) * 96, 520 + Math.sin(a) * 96, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let x = 0; x < 512; x += 32) {
    ctx.fillStyle = (x / 32) % 2 ? '#14181d' : '#ffc93c';
    ctx.fillRect(x, 650, 32, 28);
  }
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(rnd() * 512, rnd() * 712, 2, 2);
  }
  const tex = ctex(c);
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.9), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.22, roughness: 0.85 }));
  plane.position.z = 0.019;
  inner.add(plane);
  const ft = panel(M.steel, 0.7, 0.035, 0.035);
  ft.position.y = 0.4675;
  inner.add(ft);
  const fb = panel(M.steel, 0.7, 0.035, 0.035);
  fb.position.y = -0.4675;
  inner.add(fb);
  for (const sx of [-1, 1]) {
    const fs2 = panel(M.steel, 0.035, 0.9, 0.035);
    fs2.position.x = sx * 0.3325;
    inner.add(fs2);
  }
  inner.position.y = 0.4685;
  g.add(inner);
  return g;
}


export function makeFuseSocket() {
  const g = new THREE.Group();
  g.name = 'fuse_socket';
  let filled = false;
  let lt = 0;
  const back = panel(M.hullDark, 1.1, 1.5, 0.14);
  back.position.set(0, 0.75, -0.08);
  g.add(back);
  const topC = panel(M.hull, 1.1, 0.09, 0.32);
  topC.position.set(0, 1.455, 0.16);
  g.add(topC);
  const botC = panel(M.hull, 1.1, 0.09, 0.32);
  botC.position.set(0, 0.045, 0.16);
  g.add(botC);
  for (const sx of [-1, 1]) {
    const side = panel(M.hull, 0.07, 1.5, 0.32);
    side.position.set(sx * 0.515, 0.75, 0.16);
    g.add(side);
  }
  g.add(blk(M.black, 0.62, 0.98, 0.05, 0, 0.79, 0.3));
  for (const sx of [-1, 1]) {
    g.add(blk(M.steel, 0.045, 0.94, 0.045, sx * 0.315, 0.79, 0.315));
  }
  const cell = new THREE.Group();
  cell.position.set(0, 0.79, 0.33);
  cell.visible = false;
  g.add(cell);
  const cShell = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.62, 14), M.steel);
  cell.add(cShell);
  cell.add(new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.52, 12), M.cellCore));
  for (const cy of [-0.335, 0.335]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 14), M.alu);
    cap.position.y = cy;
    cell.add(cap);
  }
  const lidTop = new THREE.Group();
  lidTop.position.set(0, 1.31, 0.315);
  g.add(lidTop);
  const ltm = panel(M.hull, 0.66, 0.42, 0.03);
  ltm.position.y = -0.21;
  lidTop.add(ltm);
  const lidBot = new THREE.Group();
  lidBot.position.set(0, 0.27, 0.315);
  g.add(lidBot);
  const lbm = panel(M.hull, 0.66, 0.42, 0.03);
  lbm.position.y = 0.21;
  lidBot.add(lbm);
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.14, 0.24),
    new THREE.Vector3(0.04, 0.05, 0.3),
    new THREE.Vector3(0.1, 0.02, 0.5),
    new THREE.Vector3(0.18, 0.035, 0.68)
  ]);
  const cable = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 16, 0.045, 8), M.rubber);
  cable.castShadow = true;
  g.add(cable);
  g.add(blk(M.steel, 0.12, 0.06, 0.55, 0.18, 0.03, 0.6));
  const ledMats = [];
  for (let i = 0; i < 4; i++) {
    const lm = M.redE.clone();
    ledMats.push(lm);
    const led = new THREE.Mesh(G.led, lm);
    led.scale.setScalar(0.014);
    led.position.set(-0.21 + i * 0.14, 1.38, 0.315);
    g.add(led);
  }
  lidTop.rotation.x = -1.85;
  lidBot.rotation.x = 1.85;
  let tT = -1.85;
  let tB = 1.85;
  g.userData.animate = (t) => {
    const dt = Math.min(Math.max(t - lt, 0), 0.1);
    lt = t;
    const k = 1 - Math.exp(-dt * 7);
    lidTop.rotation.x += (tT - lidTop.rotation.x) * k;
    lidBot.rotation.x += (tB - lidBot.rotation.x) * k;
    for (let i = 0; i < 4; i++) {
      const m = ledMats[i];
      if (filled) {
        m.emissive.copy(GREEN_ON);
        m.emissiveIntensity = 2.2;
      } else if (Math.sin(t * 2.1 + i * 1.6) > 0.3) {
        m.emissive.copy(RED_ON);
        m.emissiveIntensity = 2.2;
      } else {
        m.emissive.copy(RED_DIM);
        m.emissiveIntensity = 1;
      }
    }
  };
  g.userData.setFilled = (v) => {
    filled = !!v;
    cell.visible = filled;
    tT = filled ? -0.18 : -1.85;
    tB = filled ? 0.18 : 1.85;
  };
  return g;
}

export function makePowerCell() {
  const g = new THREE.Group();
  g.name = 'power_cell';
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.46, 16), M.cellCore);
  core.position.y = 0.3;
  g.add(core);
  for (let i = 0; i < 3; i++) {
    const st = i * ((Math.PI * 2) / 3) - 0.8;
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.52, 10, 1, true, st, st + 1.6), M.shellDS);
    sh.position.y = 0.3;
    sh.castShadow = true;
    g.add(sh);
  }
  for (const cy of [0.035, 0.565]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.285, 0.07, 18), M.alu);
    cap.position.y = cy;
    cap.castShadow = true;
    g.add(cap);
  }
  for (const ry of [0.078, 0.53]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.268, 0.013, 6, 24), M.steel);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = ry;
    g.add(rim);
  }
  g.add(cylY(M.steel, 0.075, 0.05, 0, 0.625, 0));
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.017, 8, 16, Math.PI), M.steel);
  handle.position.y = 0.607;
  handle.castShadow = true;
  g.add(handle);
  const led = new THREE.Mesh(G.led, M.amberE);
  led.scale.setScalar(0.011);
  led.position.set(0, 0.074, 0.25);
  g.add(led);
  g.userData.glow = core;
  return g;
}

export function makeCoffeeCup() {
  const g = new THREE.Group();
  g.name = 'coffee_cup';
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.012, 20), M.ceramic);
  saucer.position.y = 0.006;
  saucer.castShadow = true;
  g.add(saucer);
  const sRim = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.005, 6, 24), M.ceramic);
  sRim.rotation.x = Math.PI / 2;
  sRim.position.y = 0.012;
  g.add(sRim);
  const prof = [
    new THREE.Vector2(0.028, 0),
    new THREE.Vector2(0.046, 0.012),
    new THREE.Vector2(0.05, 0.05),
    new THREE.Vector2(0.052, 0.088)
  ];
  const cup = new THREE.Mesh(new THREE.LatheGeometry(prof, 20), M.ceramicDS);
  cup.position.y = 0.012;
  cup.castShadow = true;
  g.add(cup);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.046, 18), M.coffee);
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.096;
  g.add(coffee);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.006, 8, 14, Math.PI), M.ceramic);
  handle.position.set(0.052, 0.062, 0);
  handle.rotation.z = Math.PI / 2;
  g.add(handle);
  const puffs = [];
  for (let i = 0; i < 3; i++) {
    const smat = new THREE.SpriteMaterial({ map: smokeTex(), transparent: true, opacity: 0.15, depthWrite: false });
    const spr = new THREE.Sprite(smat);
    spr.scale.set(0.07, 0.07, 1);
    g.add(spr);
    puffs.push({ spr, smat, ph: i / 3 });
  }
  g.userData.animate = (t) => {
    for (const p of puffs) {
      const ph = (t * 0.22 + p.ph) % 1;
      p.spr.position.set(Math.sin(ph * 7 + p.ph * 9) * 0.014, 0.13 + ph * 0.3, Math.cos(ph * 5 + p.ph * 7) * 0.01);
      p.smat.opacity = 0.15 * Math.sin(Math.PI * ph);
    }
  };
  return g;
}


export function makeToolCart() {
  const g = new THREE.Group();
  g.name = 'tool_cart';
  const rand = mulberry32(111);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = blk(M.steel, 0.035, 0.84, 0.035, sx * 0.42, 0.455, sz * 0.24);
      post.castShadow = true;
      g.add(post);
    }
  }
  for (const sz of [-1, 1]) {
    g.add(blk(M.steel, 0.875, 0.035, 0.035, 0, 0.885, sz * 0.24));
  }
  for (const sx of [-1, 1]) {
    g.add(blk(M.steel, 0.035, 0.035, 0.51, sx * 0.42, 0.885, 0));
  }
  const bar = cylY(M.steel, 0.014, 1.0, 0, 0.92, -0.24);
  bar.rotation.z = Math.PI / 2;
  bar.castShadow = true;
  g.add(bar);
  for (const gx of [-0.38, 0.38]) {
    const grip = cylY(M.rubber, 0.019, 0.12, gx, 0.92, -0.24);
    grip.rotation.z = Math.PI / 2;
    g.add(grip);
  }
  const trayYs = [0.34, 0.64];
  for (const ty of trayYs) {
    const tray = panel(M.hullDark, 0.8, 0.03, 0.46);
    tray.position.y = ty;
    g.add(tray);
    for (const sz of [-1, 1]) {
      g.add(blk(M.steel, 0.8, 0.04, 0.02, 0, ty + 0.03, sz * 0.23));
    }
    for (const sx of [-1, 1]) {
      g.add(blk(M.steel, 0.02, 0.04, 0.46, sx * 0.4, ty + 0.03, 0));
    }
  }
  const mkWrench = () => {
    const wgrp = new THREE.Group();
    wgrp.add(blk(M.steel, 0.16, 0.009, 0.03, 0, 0, 0));
    const jaw = blk(M.steel, 0.05, 0.011, 0.055, 0.095, 0, 0);
    wgrp.add(jaw);
    wgrp.add(blk(M.black, 0.024, 0.013, 0.024, 0.095, 0, 0.017));
    return wgrp;
  };
  for (let i = 0; i < 2; i++) {
    const wr = mkWrench();
    wr.position.set((rand() - 0.5) * 0.4, 0.675, (rand() - 0.5) * 0.2);
    wr.rotation.y = rand() * Math.PI;
    wr.rotation.z = 0.02;
    g.add(wr);
  }
  const mkDriver = (hmat) => {
    const dgrp = new THREE.Group();
    const shaft = cylY(M.alu, 0.0045, 0.1, 0.05, 0, 0, G.cylLo);
    shaft.rotation.z = Math.PI / 2;
    dgrp.add(shaft);
    const hd = cylY(hmat, 0.011, 0.06, -0.035, 0, 0, G.cylLo);
    hd.rotation.z = Math.PI / 2;
    dgrp.add(hd);
    return dgrp;
  };
  for (let i = 0; i < 3; i++) {
    const dr = mkDriver(i % 2 ? M.red : M.amberPlastic);
    dr.position.set((rand() - 0.5) * 0.44, 0.683, (rand() - 0.5) * 0.22);
    dr.rotation.y = rand() * Math.PI * 2;
    g.add(dr);
  }
  const box = panel(M.red, 0.3, 0.12, 0.2);
  box.position.set(-0.15, 0.425, 0);
  g.add(box);
  g.add(blk(M.brass, 0.06, 0.02, 0.01, -0.15, 0.49, 0.101));
  const ragGeo = new THREE.PlaneGeometry(0.2, 0.26, 3, 4);
  const rp = ragGeo.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const y = rp.getY(i);
    if (y < 0) rp.setZ(i, y * y * 1.4);
  }
  ragGeo.computeVertexNormals();
  const ragM = new THREE.Mesh(ragGeo, M.rag);
  ragM.position.set(0.28, 0.862, 0.245);
  g.add(ragM);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.02, 8, 16), M.rubber);
      wheel.rotation.y = Math.PI / 2;
      wheel.position.set(sx * 0.36, 0.075, sz * 0.24);
      wheel.castShadow = true;
      g.add(wheel);
      g.add(blk(M.steel, 0.02, 0.1, 0.04, sx * 0.36, 0.14, sz * 0.24));
    }
  }
  return g;
}

export function makeVent() {
  const g = new THREE.Group();
  g.name = 'vent';
  const topB = panel(M.steel, 0.6, 0.05, 0.06);
  topB.position.set(0, 0.575, 0.03);
  g.add(topB);
  const botB = panel(M.steel, 0.6, 0.05, 0.06);
  botB.position.set(0, 0.025, 0.03);
  g.add(botB);
  for (const sx of [-1, 1]) {
    const side = panel(M.steel, 0.05, 0.5, 0.06);
    side.position.set(sx * 0.275, 0.3, 0.03);
    g.add(side);
  }
  g.add(blk(M.black, 0.52, 0.52, 0.01, 0, 0.3, 0.014));
  const louvers = new THREE.InstancedMesh(G.louver, M.steel, 7);
  for (let i = 0; i < 7; i++) {
    inst(louvers, i, 0, 0.095 + i * 0.068, 0.035, -0.55, 0, 0);
  }
  louvers.instanceMatrix.needsUpdate = true;
  louvers.receiveShadow = true;
  g.add(louvers);
  for (const sx of [-1, 1]) {
    for (const sy of [0.06, 0.54]) {
      const screw = cylY(M.alu, 0.008, 0.01, sx * 0.26, sy, 0.062, G.cylLo);
      screw.rotation.x = Math.PI / 2;
      g.add(screw);
    }
  }
  return g;
}
