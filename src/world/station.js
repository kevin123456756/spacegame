import * as THREE from 'three';
import { createAllTextures, createEarthTextures, createStarfieldTexture } from '../core/textures.js';
import { SlidingDoor } from './doors.js';
import { makeConsole, makeServerRack, makeBed, makeLocker, makeCrateStack, makeBarrel, makePlanter, makePipes, makeCeilingFan, makeHoloGlobe, makeRadio, makePoster, makeFuseSocket, makePowerCell, makeCoffeeCup, makeToolCart, makeVent } from './props.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = ((t ^ (t >>> 7)) | 0) >>> 0;
    return t / 4294967296;
  };
}

function snoise(x) {
  const s = Math.sin(x * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

function flickerK(t, i) {
  const n = snoise(Math.floor(t * 13) + i * 17.31);
  let k = 0.55 + 0.45 * n;
  if (snoise(Math.floor(t * 13) * 1.7 + i * 31.7) < 0.07) k = 0;
  return k;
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

export function buildStation(physics) {
  const T = createAllTextures();
  const root = new THREE.Group();
  root.name = 'station';

  const doors = [];
  const interactables = [];
  const rooms = [];
  const animators = [];
  const lightReg = [];
  const stripReg = [];
  const geoCache = new Map();
  let emergIdx = 0;
  let powered = false;
  let pT = 0;
  let pTarget = 0;

  const SKIRT = 0.9;
  const CYAN_STR = new THREE.Color(0x57d9ff).multiplyScalar(2.2);
  const AMBER_STR = new THREE.Color(0xffb454).multiplyScalar(2.2);
  const FIX_WHITE = new THREE.Color(0xeaf4ff).multiplyScalar(1.6);
  const FIX_AMBER = new THREE.Color(0xffb454).multiplyScalar(1.8);
  const EMER_RED = new THREE.Color(0xff2a1e);
  const EMER_WHITE = new THREE.Color(0xcfeaff);

  const maps = (s) => ({ map: s.map ?? null, normalMap: s.normalMap ?? null, roughnessMap: s.roughnessMap ?? null });

  const matWall = new THREE.MeshStandardMaterial({ ...maps(T.wall), color: 0xffffff, metalness: 0.18, roughness: 0.86 });
  const matWallDark = new THREE.MeshStandardMaterial({ ...maps(T.wallDark), color: 0xffffff, metalness: 0.3, roughness: 0.9 });
  const matFloor = new THREE.MeshStandardMaterial({ ...maps(T.floor), color: 0xffffff, metalness: 0.22, roughness: 0.8 });
  const matGrate = new THREE.MeshStandardMaterial({ ...maps(T.grate), color: 0xffffff, metalness: 0.6, roughness: 0.68 });
  const matCeil = new THREE.MeshStandardMaterial({ ...maps(T.ceiling), color: 0xffffff, metalness: 0.2, roughness: 0.9 });
  const matHaz = new THREE.MeshStandardMaterial({ ...maps(T.hazard), color: 0xffffff, metalness: 0.15, roughness: 0.85 });
  const matCrate = new THREE.MeshStandardMaterial({ ...maps(T.crate), color: 0xffffff, metalness: 0.15, roughness: 0.9 });
  const matAsphalt = new THREE.MeshStandardMaterial({ color: 0x272d34, metalness: 0.3, roughness: 0.92 });
  const matSteel = new THREE.MeshStandardMaterial({ color: 0x87919a, metalness: 0.82, roughness: 0.36 });
  const matAlu = new THREE.MeshStandardMaterial({ color: 0xb6bfc8, metalness: 0.78, roughness: 0.42 });
  const matTrim = new THREE.MeshStandardMaterial({ color: 0x2a323a, metalness: 0.5, roughness: 0.6 });
  const matTable = new THREE.MeshStandardMaterial({ color: 0x99a3ab, metalness: 0.4, roughness: 0.6 });
  const matSeat = new THREE.MeshStandardMaterial({ color: 0x5f6d7a, metalness: 0.05, roughness: 1 });
  const matBlack = new THREE.MeshStandardMaterial({ color: 0x0c1013, metalness: 0.3, roughness: 0.7 });
  const matGlass = new THREE.MeshPhysicalMaterial({
    color: 0xcfe8ff,
    transparent: true,
    opacity: 0.16,
    roughness: 0.05,
    metalness: 0,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const matStripCyan = new THREE.MeshBasicMaterial({ color: CYAN_STR.clone(), toneMapped: false });
  const matStripAmber = new THREE.MeshBasicMaterial({ color: AMBER_STR.clone(), toneMapped: false });
  const matFixWhite = new THREE.MeshBasicMaterial({ color: FIX_WHITE.clone(), toneMapped: false });
  const matFixAmber = new THREE.MeshBasicMaterial({ color: FIX_AMBER.clone(), toneMapped: false });
  const matReactRing = new THREE.MeshStandardMaterial({ color: 0x03181f, emissive: new THREE.Color(0x57d9ff).multiplyScalar(2.2), roughness: 0.4, metalness: 0.2 });

  stripReg.push({ mat: matStripCyan, base: CYAN_STR, kind: 'cyan' });
  stripReg.push({ mat: matStripAmber, base: AMBER_STR, kind: 'amber' });
  stripReg.push({ mat: matFixWhite, base: FIX_WHITE, kind: 'fixwhite' });
  stripReg.push({ mat: matFixAmber, base: FIX_AMBER, kind: 'amber' });

  function boxGeoUV(w, h, d, ru, rv) {
    const key = w.toFixed(2) + '|' + h.toFixed(2) + '|' + d.toFixed(2) + '|' + ru + '|' + rv;
    let g = geoCache.get(key);
    if (!g) {
      g = new THREE.BoxGeometry(w, h, d);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv);
      geoCache.set(key, g);
    }
    return g;
  }

  function put(mat, w, h, d, cx, cy, cz, ru, rv) {
    const m = new THREE.Mesh(boxGeoUV(w, h, d, ru, rv), mat);
    m.position.set(cx, cy, cz);
    m.castShadow = true;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    root.add(m);
    return m;
  }

  function collide(x0, x1, y0, y1, z0, z1, tag) {
    physics.addStaticBox(
      new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)),
      tag || 'wall'
    );
  }

  function wallSeg(x0, x1, y0, y1, z0, z1, opt) {
    opt = opt || {};
    const w = x1 - x0;
    const h = y1 - y0;
    const d = z1 - z0;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const cz = (z0 + z1) / 2;
    const ru = Math.max(1, Math.round(Math.max(w, d) / 2.5));
    if (!opt.noSkirt && y0 < SKIRT && y1 > SKIRT) {
      put(matWallDark, w, SKIRT - y0, d, cx, (y0 + SKIRT) / 2, cz, ru, 1);
      put(matWall, w, y1 - SKIRT, d, cx, (SKIRT + y1) / 2, cz, ru, Math.max(1, Math.round((y1 - SKIRT) / 2.5)));
    } else {
      const mat = opt.mat || (opt.kind === 'dark' ? matWallDark : opt.kind === 'ceiling' ? matCeil : matWall);
      put(mat, w, h, d, cx, cy, cz, ru, Math.max(1, Math.round(h / 2.5)));
    }
    if (opt.collide !== false) collide(x0, x1, y0, y1, z0, z1);
  }

  function floorPlate(x0, x1, z0, z1, mat, y) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    const uv = g.attributes.uv;
    const ru = Math.max(1, (x1 - x0) / 2.6);
    const rv = Math.max(1, (z1 - z0) / 2.6);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv);
    const m = new THREE.Mesh(g, mat || matFloor);
    m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) / 2, y === undefined ? 0.001 : y, (z0 + z1) / 2);
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    root.add(m);
    return m;
  }

  function ceilPlate(x0, x1, z0, z1, y) {
    wallSeg(x0, x1, y, y + 0.12, z0, z1, { kind: 'ceiling', collide: false, noSkirt: true });
  }

  function stripX(x0, x1, y, z, mat) {
    const m = new THREE.Mesh(boxGeoUV(x1 - x0, 0.07, 0.07, Math.max(1, Math.round((x1 - x0) / 2)), 1), mat || matStripCyan);
    m.position.set((x0 + x1) / 2, y, z);
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    root.add(m);
  }

  function stripZ(z0, z1, y, x, mat) {
    const m = new THREE.Mesh(boxGeoUV(0.07, 0.07, z1 - z0, 1, Math.max(1, Math.round((z1 - z0) / 2))), mat || matStripCyan);
    m.position.set(x, y, (z0 + z1) / 2);
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    root.add(m);
  }

  function ptLight(x, y, z, int, color, dist, shadow, kind) {
    const L = new THREE.PointLight(color, int, dist, 1.8);
    L.position.set(x, y, z);
    if (shadow) {
      L.castShadow = true;
      L.shadow.mapSize.set(512, 512);
      L.shadow.bias = -0.004;
      L.shadow.camera.near = 0.3;
    }
    root.add(L);
    const fix = new THREE.Mesh(boxGeoUV(0.52, 0.07, 0.2, 1, 1), kind === 'amber' ? matFixAmber : matFixWhite);
    fix.position.set(x, y + 0.09, z);
    fix.matrixAutoUpdate = false;
    fix.updateMatrix();
    root.add(fix);
    lightReg.push({ light: L, base: int, kind: kind || 'normal', idx: emergIdx++ });
    return L;
  }

  function addSolid(group, tag) {
    root.add(group);
    group.updateWorldMatrix(true, true);
    const b = new THREE.Box3().setFromObject(group);
    const c = b.getCenter(new THREE.Vector3());
    const s = b.getSize(new THREE.Vector3()).multiplyScalar(0.96);
    physics.addStaticBox(new THREE.Box3().setFromCenterAndSize(c, s), tag || ('solid:' + (group.name || 'prop')));
  }

  function interact(object3D, type, label, id) {
    interactables.push({ object3D, type, label, id });
  }

  function signTexture(text) {
    const [c, g] = makeCanvas(256, 96);
    g.fillStyle = '#0a1116';
    g.fillRect(0, 0, 256, 96);
    g.strokeStyle = '#2e4a56';
    g.lineWidth = 5;
    g.strokeRect(6, 6, 244, 84);
    g.font = '700 34px Consolas, monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#57d9ff';
    g.fillText(text, 128, 38);
    g.beginPath();
    g.moveTo(118, 64);
    g.lineTo(138, 64);
    g.lineTo(128, 80);
    g.closePath();
    g.fill();
    return ctex(c);
  }

  function hangSign(text, px, py, pz, rotY) {
    const grp = new THREE.Group();
    grp.add(new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.56), new THREE.MeshBasicMaterial({ map: signTexture(text), toneMapped: false })));
    const rodGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.34, 6);
    for (const sx of [-0.55, 0.55]) {
      const rod = new THREE.Mesh(rodGeo, matTrim);
      rod.position.set(sx, 0.42, 0);
      grp.add(rod);
    }
    grp.position.set(px, py, pz);
    grp.rotation.y = rotY;
    root.add(grp);
  }

  const HUB_H = 4.4;
  const CORR = 3.2;
  const CORR_N = 3.6;
  const BRIDGE_H = 3.6;
  const LAB_H = 3.2;
  const GREEN_H = 3.8;
  const STORE_H = 3.4;
  const REACT_H = 3.2;
  const DORM_H = 3.2;
  const GD_H = 3.6;

  function buildArchitecture() {
    collide(-64, 60, -0.5, 0, -39, 42, 'floor_slab');

    wallSeg(-6.8, -2, 0, HUB_H, -6.8, -6.5);
    wallSeg(2, 6.8, 0, HUB_H, -6.8, -6.5);
    wallSeg(-2, 2, 3.45, HUB_H, -6.8, -6.5);
    wallSeg(-6.8, -2, 0, HUB_H, 6.5, 6.8);
    wallSeg(2, 6.8, 0, HUB_H, 6.5, 6.8);
    wallSeg(-2, 2, 3.45, HUB_H, 6.5, 6.8);
    wallSeg(6.5, 6.8, 0, HUB_H, -6.5, -2);
    wallSeg(6.5, 6.8, 0, HUB_H, 2, 2.25);
    wallSeg(6.5, 6.8, 0, 3.1, 2.25, 6.25);
    wallSeg(6.5, 6.8, 3.9, HUB_H, 2.25, 6.25);
    wallSeg(6.5, 6.8, 0, HUB_H, 6.25, 6.5);
    wallSeg(6.5, 6.8, 3.45, HUB_H, -2, 2);
    wallSeg(-6.8, -6.5, 0, HUB_H, 2, 6.5);
    wallSeg(-6.8, -6.5, 0, HUB_H, -2, -2.25);
    wallSeg(-6.8, -6.5, 0, 3.1, -6.25, -2.25);
    wallSeg(-6.8, -6.5, 3.9, HUB_H, -6.25, -2.25);
    wallSeg(-6.8, -6.5, 0, HUB_H, -6.5, -6.25);
    wallSeg(-6.8, -6.5, 3.45, HUB_H, -2, 2);

    wallSeg(-2, -1.7, 0, CORR_N, -24.6, -6.8);
    wallSeg(1.7, 2, 0, CORR_N, -24.6, -6.8);

    wallSeg(-7.3, -1.7, 0, BRIDGE_H, -24.6, -24.3);
    wallSeg(1.7, 7.3, 0, BRIDGE_H, -24.6, -24.3);
    wallSeg(-7.3, -7, 0, BRIDGE_H, -37.3, -24.3);
    wallSeg(7, 7.3, 0, BRIDGE_H, -37.3, -24.3);
    wallSeg(-7.3, -5.5, 0, BRIDGE_H, -37.3, -37);
    wallSeg(5.5, 7.3, 0, BRIDGE_H, -37.3, -37);
    wallSeg(-5.5, 5.5, 0, 0.9, -37.3, -37);
    wallSeg(-5.5, 5.5, 2.9, BRIDGE_H, -37.3, -37);
    collide(-5.5, 5.5, 0.9, 2.9, -37.25, -37.05, 'win_bridge');

    wallSeg(6.8, 24.3, 0, CORR, -2, -1.7);
    wallSeg(6.8, 24.3, 0, CORR, 1.7, 2);

    wallSeg(24.3, 24.6, 0, LAB_H, -7, -1.7);
    wallSeg(24.3, 24.6, 0, LAB_H, 1.7, 7);
    wallSeg(24.6, 37.3, 0, LAB_H, -7.3, -7);
    wallSeg(24.6, 37.3, 0, LAB_H, 7, 7.3);
    wallSeg(37.3, 37.6, 0, LAB_H, -7, -1.7);
    wallSeg(37.3, 37.6, 0, LAB_H, 1.7, 7);
    wallSeg(37.3, 37.6, 1.3, 2.5, -3.6, -2.4, { noSkirt: true });
    wallSeg(37.3, 37.6, 1.3, 2.5, 2.4, 3.6, { noSkirt: true });
    collide(37.3, 37.6, 1.3, 2.5, -3.6, -2.4, 'win_lab');
    collide(37.3, 37.6, 1.3, 2.5, 2.4, 3.6, 'win_lab');

    wallSeg(37.3, 39.57, 0, GD_H, -2, -1.7);
    wallSeg(40.03, 42.3, 0, GD_H, -2, -1.7);
    wallSeg(37.3, 39.57, 0, GD_H, 1.7, 2);
    wallSeg(40.03, 42.3, 0, GD_H, 1.7, 2);
    wallSeg(39.57, 40.03, 3.45, GD_H, -2, 2);
    wallSeg(37.6, 42.3, LAB_H, GD_H, -1.7, 1.7, { collide: false, noSkirt: true });
    wallSeg(42.3, 42.6, GD_H, GREEN_H, -1.7, 1.7, { collide: false, noSkirt: true });

    wallSeg(42.6, 58.3, 0, GREEN_H, -8.3, -8);
    wallSeg(42.6, 58.3, 0, GREEN_H, 8, 8.3);
    wallSeg(42.3, 42.6, 0, GREEN_H, -8, -1.7);
    wallSeg(42.3, 42.6, 0, GREEN_H, 1.7, 8);
    wallSeg(58.3, 58.6, 0, GREEN_H, -8, -7.5);
    wallSeg(58.3, 58.6, 0, GREEN_H, 7.5, 8);
    wallSeg(58.3, 58.6, 0, 0.4, -7.5, 7.5);
    wallSeg(58.3, 58.6, 3.3, GREEN_H, -7.5, 7.5);
    collide(58.3, 58.6, 0.4, 3.3, -7.5, 7.5, 'win_green');

    wallSeg(-2, -1.7, 0, CORR, 6.8, 24.3);
    wallSeg(1.7, 2, 0, CORR, 6.8, 24.3);

    wallSeg(-8.3, -1.7, 0, STORE_H, 24.3, 24.6);
    wallSeg(1.7, 8.3, 0, STORE_H, 24.3, 24.6);
    wallSeg(-1.7, 1.7, CORR, STORE_H, 24.3, 24.6, { collide: false, noSkirt: true });
    wallSeg(-8.3, -8, 0, STORE_H, 24.6, 40.3);
    wallSeg(8, 8.3, 0, STORE_H, 24.6, 40.3);
    wallSeg(-8.3, 8.3, 0, STORE_H, 40.3, 40.6);

    wallSeg(-24.6, -6.8, 0, CORR, -2, -1.7);
    wallSeg(-24.6, -6.8, 0, CORR, 1.7, 2);

    wallSeg(-24.6, -24.3, 0, REACT_H, -7, -1.7);
    wallSeg(-24.6, -24.3, 0, REACT_H, 1.7, 7);
    wallSeg(-37.3, -24.3, 0, REACT_H, -7.3, -7);
    wallSeg(-37.3, -24.3, 0, REACT_H, 7, 7.3);
    wallSeg(-37.6, -37.3, 0, 1.3, -7, -0.6);
    wallSeg(-37.6, -37.3, 2.5, REACT_H, -7, -0.6);
    wallSeg(-37.6, -37.3, 0, 1.3, 0.6, 7);
    wallSeg(-37.6, -37.3, 2.5, REACT_H, 0.6, 7);
    collide(-37.6, -37.3, 1.3, 2.5, -0.6, 0.6, 'win_react');
    wallSeg(-37.6, -37.3, REACT_H, GD_H, -1.7, 1.7, { collide: false, noSkirt: true });

    wallSeg(-49.6, -49.3, 0, DORM_H, -7, -1.7);
    wallSeg(-49.6, -49.3, 0, DORM_H, 1.7, 7);
    wallSeg(-49.6, -49.3, DORM_H, GD_H, -1.7, 1.7, { collide: false, noSkirt: true });
    wallSeg(-49.6, -43.53, 0, GD_H, -2, -1.7);
    wallSeg(-43.07, -37.3, 0, GD_H, -2, -1.7);
    wallSeg(-49.6, -43.53, 0, GD_H, 1.7, 2);
    wallSeg(-43.07, -37.3, 0, GD_H, 1.7, 2);
    wallSeg(-43.53, -43.07, 3.45, GD_H, -2, 2);

    wallSeg(-62.6, -49.3, 0, DORM_H, -7.3, -7);
    wallSeg(-62.6, -49.3, 0, DORM_H, 7, 7.3);
    wallSeg(-62.6, -62.3, 0, DORM_H, -7, 7);

    ceilPlate(-6.8, 6.8, -6.8, 6.8, HUB_H);
    ceilPlate(-2, 2, -24.6, -6.8, CORR_N);
    ceilPlate(-7.3, 7.3, -37.3, -24.6, BRIDGE_H);
    ceilPlate(6.8, 24.3, -2, 2, CORR);
    ceilPlate(24.3, 37.6, -7.3, 7.3, LAB_H);
    ceilPlate(37.6, 42.6, -2, 2, GD_H);
    ceilPlate(42.6, 58.6, -8.3, -2.2, GREEN_H);
    ceilPlate(42.6, 58.6, 2.2, 8.3, GREEN_H);
    ceilPlate(42.6, 46, -2.2, 2.2, GREEN_H);
    ceilPlate(54, 58.6, -2.2, 2.2, GREEN_H);
    ceilPlate(-2, 2, 6.8, 24.6, CORR);
    ceilPlate(-8.3, 8.3, 24.6, 40.6, STORE_H);
    ceilPlate(-24.6, -6.8, -2, 2, CORR);
    ceilPlate(-37.6, -24.3, -7.3, 7.3, REACT_H);
    ceilPlate(-49.6, -37.6, -2, 2, GD_H);
    ceilPlate(-62.6, -49.6, -7.3, 7.3, DORM_H);

    floorPlate(-6.5, 6.5, -6.5, 6.5, matFloor);
    floorPlate(-1.7, 1.7, -24.3, -6.5, matFloor);
    floorPlate(-7, 7, -37, -24.3, matFloor);
    floorPlate(6.5, 24.3, -1.7, 1.7, matFloor);
    floorPlate(24.3, 37.3, -7, 7, matGrate);
    floorPlate(37.3, 42.3, -1.7, 1.7, matFloor);
    floorPlate(42.3, 58.3, -8, 8, matAsphalt);
    floorPlate(42.4, 58.2, -1, 1, matGrate, 0.004);
    floorPlate(-1.7, 1.7, 6.5, 24.3, matFloor);
    floorPlate(-8, 8, 24.3, 40.3, matFloor);
    floorPlate(-24.3, -6.5, -1.7, 1.7, matFloor);
    floorPlate(-37.3, -24.3, -7, 7, matFloor);
    floorPlate(-49.3, -37.3, -1.7, 1.7, matFloor);
    floorPlate(-62.3, -49.3, -7, 7, matFloor);

    const circ = new THREE.Mesh(new THREE.CircleGeometry(4, 48), matGrate);
    circ.rotation.x = -Math.PI / 2;
    circ.position.y = 0.004;
    circ.receiveShadow = true;
    circ.matrixAutoUpdate = false;
    circ.updateMatrix();
    root.add(circ);
    const hzRing = new THREE.Mesh(new THREE.RingGeometry(4, 4.75, 56), matHaz);
    hzRing.rotation.x = -Math.PI / 2;
    hzRing.position.y = 0.003;
    hzRing.receiveShadow = true;
    hzRing.matrixAutoUpdate = false;
    hzRing.updateMatrix();
    root.add(hzRing);

    const roofGlass = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.4), matGlass);
    roofGlass.rotation.x = Math.PI / 2;
    roofGlass.position.set(50, GREEN_H + 0.02, 0);
    root.add(roofGlass);
    for (let bx = 46; bx <= 54; bx += 2) {
      const beam = new THREE.Mesh(boxGeoUV(0.09, 0.14, 4.4, 1, 1), matAlu);
      beam.position.set(bx, GREEN_H + 0.06, 0);
      beam.castShadow = true;
      beam.matrixAutoUpdate = false;
      beam.updateMatrix();
      root.add(beam);
    }
  }

  function buildWindows() {
    const postGeoV = boxGeoUV(0.09, 2, 0.34, 1, 1);
    for (let px = -5.5; px <= 5.51; px += 1.8) {
      const p = new THREE.Mesh(postGeoV, matAlu);
      p.position.set(px, 1.9, -37.15);
      p.castShadow = true;
      p.matrixAutoUpdate = false;
      p.updateMatrix();
      root.add(p);
    }
    const glassB = new THREE.Mesh(new THREE.PlaneGeometry(11, 2), matGlass);
    glassB.position.set(0, 1.9, -37.15);
    root.add(glassB);
    const railB = new THREE.Mesh(boxGeoUV(11, 0.08, 0.12, 1, 1), matAlu);
    railB.position.set(0, 0.93, -37.15);
    railB.castShadow = true;
    railB.matrixAutoUpdate = false;
    railB.updateMatrix();
    root.add(railB);

    function porthole(px, py, pz, rotY, r) {
      const grp = new THREE.Group();
      const back = new THREE.Mesh(new THREE.CircleGeometry(r * 2, 26), matBlack);
      grp.add(back);
      const glass = new THREE.Mesh(new THREE.CircleGeometry(r - 0.01, 28), matGlass);
      glass.position.z = 0.02;
      grp.add(glass);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.07, 12, 32), matSteel);
      rim.position.z = 0.03;
      grp.add(rim);
      const boltRing = new THREE.Mesh(new THREE.TorusGeometry(r + 0.11, 0.02, 6, 28), matAlu);
      boltRing.position.z = 0.015;
      grp.add(boltRing);
      grp.position.set(px, py, pz);
      grp.rotation.y = rotY;
      root.add(grp);
    }
    porthole(37.45, 1.9, -3, -Math.PI / 2, 0.45);
    porthole(37.45, 1.9, 3, -Math.PI / 2, 0.45);
    porthole(-37.45, 1.9, 0, Math.PI / 2, 0.55);

    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(15, 2.9), matGlass);
    curtain.position.set(58.45, 1.85, 0);
    curtain.rotation.y = Math.PI / 2;
    root.add(curtain);
    const postG = boxGeoUV(0.1, 2.9, 0.36, 1, 1);
    for (let pz = -7.5; pz <= 7.51; pz += 1.875) {
      const p = new THREE.Mesh(postG, matAlu);
      p.position.set(58.45, 1.85, pz);
      p.castShadow = true;
      p.matrixAutoUpdate = false;
      p.updateMatrix();
      root.add(p);
    }
    for (const ry of [0.45, 1.85, 3.25]) {
      const rail = new THREE.Mesh(boxGeoUV(0.12, 0.07, 15, 1, 1), matAlu);
      rail.position.set(58.45, ry, 0);
      rail.castShadow = true;
      rail.matrixAutoUpdate = false;
      rail.updateMatrix();
      root.add(rail);
    }

    for (const sgn of [-1, 1]) {
      const cxw = sgn * 6.65;
      const zA = sgn > 0 ? 4.25 : -4.25;
      const glassS = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.8), matGlass);
      glassS.position.set(cxw, 3.5, zA);
      glassS.rotation.y = Math.PI / 2;
      root.add(glassS);
      for (let k = -2; k <= 2; k++) {
        const mp = new THREE.Mesh(boxGeoUV(0.3, 0.76, 0.06, 1, 1), matAlu);
        mp.position.set(cxw, 3.5, zA + k);
        mp.matrixAutoUpdate = false;
        mp.updateMatrix();
        root.add(mp);
      }
      collide(cxw - 0.15, cxw + 0.15, 3.1, 3.9, zA - 2, zA + 2, 'win_slit');
    }
  }

  function buildDoorsAndLights() {
    const defs = [
      { id: 'door_n', p: [0, 0, -6.5], ry: 0, label: 'PUENTE', flip: 1 },
      { id: 'door_s', p: [0, 0, 6.5], ry: 0, label: 'ALMACÉN', flip: -1 },
      { id: 'door_e', p: [6.5, 0, 0], ry: Math.PI / 2, label: 'LABORATORIO', flip: -1 },
      { id: 'door_w', p: [-6.5, 0, 0], ry: Math.PI / 2, label: 'REACTOR', flip: 1 },
      { id: 'door_g', p: [39.8, 0, 0], ry: Math.PI / 2, label: 'INVERNADERO', flip: -1 },
      { id: 'door_d', p: [-43.3, 0, 0], ry: Math.PI / 2, label: 'DORMITORIOS', flip: 1 }
    ];
    for (const d of defs) {
      const door = new SlidingDoor({ physics, id: d.id, label: d.label });
      door.group.position.set(d.p[0], d.p[1], d.p[2]);
      door.group.rotation.y = d.ry;
      door.onStartOpen = null;
      door.onStartClose = null;
      door.onOpened = null;
      door.onClosed = null;
      door.group.updateWorldMatrix(true, true);
      door.refreshWorld();
      root.add(door.group);
      doors.push(door);
      const ax = Math.sin(d.ry);
      const az = Math.cos(d.ry);
      const lx = Math.cos(d.ry);
      const lz = -Math.sin(d.ry);
      const fx = ax * d.flip;
      const fz = az * d.flip;
      for (const s of [-1, 1]) {
        const ap = new THREE.Mesh(boxGeoUV(0.07, 0.5, 0.06, 1, 1), matStripCyan);
        ap.position.set(d.p[0] + lx * s * 2.32 + fx * 0.3, 1.85, d.p[2] + lz * s * 2.32 + fz * 0.3);
        ap.rotation.y = Math.atan2(fx, fz);
        ap.matrixAutoUpdate = false;
        ap.updateMatrix();
        root.add(ap);
      }
      hangSign(d.label, d.p[0] + fx * 0.55, 2.92, d.p[2] + fz * 0.55, Math.atan2(fx, fz));
    }

    const sunDir = new THREE.Vector3(0.35, 0.45, -0.82).normalize();
    const sun = new THREE.DirectionalLight(0xfff2dd, 2.2);
    sun.position.copy(sunDir).multiplyScalar(700);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -90;
    sun.shadow.camera.right = 90;
    sun.shadow.camera.top = 90;
    sun.shadow.camera.bottom = -90;
    sun.shadow.camera.near = 250;
    sun.shadow.camera.far = 1500;
    sun.shadow.bias = -0.0004;
    root.add(sun);
    root.add(sun.target);

    ptLight(0, 3.9, 0, 28, 0xdfe9ff, 20, true);

    ptLight(0, 3.1, -30.65, 18, 0xdfe9ff, 18, false);
    ptLight(30.8, 2.8, 0, 16, 0xdfe9ff, 16, false);
    ptLight(-30.8, 2.8, 0, 15, 0xbcd8ff, 16, false);
    ptLight(0, 2.9, 32.3, 10, 0xffa050, 16, false, 'emergency');
    ptLight(50.3, 3.3, 0, 19, 0xdcf2e8, 20, true);

    ptLight(0, 3.25, -9.5, 7, 0xcfe4ff, 9, false);
    ptLight(0, 3.25, -15, 7, 0xcfe4ff, 9, false);
    ptLight(0, 3.25, -20.5, 7, 0xcfe4ff, 9, false);
    ptLight(11, 2.85, 0, 7, 0xcfe4ff, 9, false);
    ptLight(16.5, 2.85, 0, 7, 0xcfe4ff, 9, false);
    ptLight(22, 2.85, 0, 7, 0xcfe4ff, 9, false);
    ptLight(0, 2.85, 9.5, 7, 0xcfe4ff, 9, false, 'emergency');
    ptLight(0, 2.85, 15, 7, 0xcfe4ff, 9, false, 'emergency');
    ptLight(0, 2.85, 20.5, 7, 0xcfe4ff, 9, false, 'emergency');
    ptLight(-11, 2.85, 0, 7, 0xcfe4ff, 9, false);
    ptLight(-16.5, 2.85, 0, 7, 0xcfe4ff, 9, false);
    ptLight(-22, 2.85, 0, 7, 0xcfe4ff, 9, false);
    ptLight(39.8, 3.25, 0, 7, 0xcfe4ff, 9, false);
    ptLight(-40.5, 3.25, 0, 7, 0xcfe4ff, 9, false);
    ptLight(-46, 3.25, 0, 7, 0xcfe4ff, 9, false);
    ptLight(-52.8, 2.8, 0, 12, 0xffd9a8, 12, false, 'amber');
    ptLight(-59, 2.8, 0, 12, 0xffd9a8, 12, false, 'amber');

    stripX(-6.3, 6.3, HUB_H - 0.1, -6.32);
    stripX(-6.3, 6.3, HUB_H - 0.1, 6.32);
    stripZ(-6.3, 6.3, HUB_H - 0.1, -6.32);
    stripZ(-6.3, 6.3, HUB_H - 0.1, 6.32);
    const hubRing = new THREE.Mesh(new THREE.TorusGeometry(4.9, 0.055, 8, 72), matStripCyan);
    hubRing.rotation.x = Math.PI / 2;
    hubRing.position.y = 4.2;
    hubRing.matrixAutoUpdate = false;
    hubRing.updateMatrix();
    root.add(hubRing);

    stripZ(-6.9, -23.9, CORR_N - 0.1, -1.85);
    stripZ(-6.9, -23.9, CORR_N - 0.1, 1.85);
    stripZ(-36.9, -24.7, BRIDGE_H - 0.1, -6.8);
    stripZ(-36.9, -24.7, BRIDGE_H - 0.1, 6.8);
    stripX(-6.6, 6.6, BRIDGE_H - 0.1, -36.9);
    stripX(7.2, 24, CORR - 0.1, -1.85);
    stripX(7.2, 24, CORR - 0.1, 1.85);
    stripX(37.6, 42, GD_H - 0.1, -1.85);
    stripX(37.6, 42, GD_H - 0.1, 1.85);
    stripX(42.7, 58, GREEN_H - 0.1, -7.9);
    stripX(42.7, 58, GREEN_H - 0.1, 7.9);
    stripZ(-7.9, 7.9, GREEN_H - 0.1, 42.7);
    stripZ(-7.9, 7.9, GREEN_H - 0.1, 58.2);
    stripZ(7.2, 24, CORR - 0.1, -1.85);
    stripZ(7.2, 24, CORR - 0.1, 1.85);
    stripX(-7.6, 7.6, STORE_H - 0.1, 24.7, matStripAmber);
    stripX(-7.6, 7.6, STORE_H - 0.1, 40.2, matStripAmber);
    stripZ(24.7, 40.2, STORE_H - 0.1, -7.9, matStripAmber);
    stripZ(24.7, 40.2, STORE_H - 0.1, 7.9, matStripAmber);
    stripX(-24, -7.2, CORR - 0.1, -1.85);
    stripX(-24, -7.2, CORR - 0.1, 1.85);
    stripX(-37.2, -24.7, REACT_H - 0.1, -6.9);
    stripX(-37.2, -24.7, REACT_H - 0.1, 6.9);
    stripX(-49.2, -37.7, GD_H - 0.1, -1.85);
    stripX(-49.2, -37.7, GD_H - 0.1, 1.85);
    stripX(-62.2, -49.7, DORM_H - 0.1, -6.9);
    stripX(-62.2, -49.7, DORM_H - 0.1, 6.9);
    stripZ(-6.9, 6.9, DORM_H - 0.1, -62.2);
    stripZ(-6.9, 6.9, DORM_H - 0.1, -49.7);
  }

  function buildExterior() {
    const starGeo = new THREE.BufferGeometry();
    const pos = new Float32Array(1800 * 3);
    const rng = mulberry32(9001);
    for (let i = 0; i < 1800; i++) {
      const u = rng() * 2 - 1;
      const th = rng() * Math.PI * 2;
      const r = 400 + rng() * 400;
      const s = Math.sqrt(Math.max(0, 1 - u * u));
      pos[i * 3] = Math.cos(th) * s * r;
      pos[i * 3 + 1] = u * r;
      pos[i * 3 + 2] = Math.sin(th) * s * r;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
      map: createStarfieldTexture(),
      size: 2.2,
      sizeAttenuation: false,
      transparent: true,
      depthWrite: false,
      toneMapped: false
    }));
    root.add(stars);

    function nebula(hex, op, scale, dx, dy, dz) {
      const [c, g] = makeCanvas(256, 256);
      const gr = g.createRadialGradient(128, 128, 4, 128, 128, 126);
      const col = new THREE.Color(hex);
      const rgb = Math.round(col.r * 255) + ',' + Math.round(col.g * 255) + ',' + Math.round(col.b * 255);
      gr.addColorStop(0, 'rgba(' + rgb + ',0.55)');
      gr.addColorStop(0.4, 'rgba(' + rgb + ',0.22)');
      gr.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 256, 256);
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({
        map: ctex(c),
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: op,
        depthWrite: false
      }));
      spr.position.set(dx, dy, dz);
      spr.scale.set(scale, scale, 1);
      root.add(spr);
    }
    nebula(0x7a4fd0, 0.14, 520, -300, 150, -480);
    nebula(0x2fa8d8, 0.12, 420, 430, -90, 370);
    nebula(0x3050c8, 0.16, 550, 60, 380, 380);

    const eDir = new THREE.Vector3(0.25, 0.30, -0.92).normalize();
    const earthGroup = new THREE.Group();
    earthGroup.position.copy(eDir).multiplyScalar(620);
    root.add(earthGroup);
    const earthTexs = createEarthTextures();
    const earth = new THREE.Mesh(new THREE.SphereGeometry(62, 48, 32), new THREE.MeshBasicMaterial({ map: earthTexs.surface }));
    earthGroup.add(earth);
    const clouds = new THREE.Mesh(new THREE.SphereGeometry(63, 48, 32), new THREE.MeshBasicMaterial({
      map: earthTexs.clouds,
      transparent: true,
      opacity: 0.95,
      depthWrite: false
    }));
    earthGroup.add(clouds);
    const [ac, ag] = makeCanvas(128, 128);
    const agr = ag.createRadialGradient(64, 64, 20, 64, 64, 64);
    agr.addColorStop(0, 'rgba(90,160,255,0.5)');
    agr.addColorStop(0.6, 'rgba(80,140,255,0.18)');
    agr.addColorStop(1, 'rgba(80,140,255,0)');
    ag.fillStyle = agr;
    ag.fillRect(0, 0, 128, 128);
    const atmo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: ctex(ac),
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.25,
      depthWrite: false
    }));
    atmo.scale.set(175, 175, 1);
    earthGroup.add(atmo);
    animators.push((t) => { clouds.rotation.y = t * 0.004; });

    const [mc, mg] = makeCanvas(256, 256);
    const mgr = mg.createRadialGradient(88, 88, 10, 128, 128, 190);
    mgr.addColorStop(0, '#cfcfd2');
    mgr.addColorStop(0.55, '#9a9aa0');
    mgr.addColorStop(1, '#3c3c42');
    mg.fillStyle = mgr;
    mg.fillRect(0, 0, 256, 256);
    const mrng = mulberry32(313);
    for (let i = 0; i < 42; i++) {
      const mx = mrng() * 256;
      const my = mrng() * 256;
      const mr = 3 + mrng() * 16;
      mg.fillStyle = 'rgba(60,60,66,' + (0.25 + mrng() * 0.3) + ')';
      mg.beginPath();
      mg.arc(mx, my, mr, 0, Math.PI * 2);
      mg.fill();
      mg.strokeStyle = 'rgba(220,220,226,0.35)';
      mg.lineWidth = 1.6;
      mg.beginPath();
      mg.arc(mx, my, mr, Math.PI * 0.9, Math.PI * 1.9);
      mg.stroke();
    }
    const moon = new THREE.Mesh(new THREE.SphereGeometry(11, 28, 20), new THREE.MeshBasicMaterial({ map: ctex(mc) }));
    moon.position.set(-340, -140, -430);
    root.add(moon);

    const sat = new THREE.Group();
    sat.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.7), matAlu));
    const panMat = new THREE.MeshStandardMaterial({ color: 0x1c3a66, metalness: 0.6, roughness: 0.3 });
    for (const s of [-1, 1]) {
      const pan = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.03, 0.55), panMat);
      pan.position.x = s * 1.1;
      sat.add(pan);
    }
    const blinkMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.06, 0.05), toneMapped: false });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), blinkMat);
    bulb.position.set(0, 0.34, 0);
    sat.add(bulb);
    root.add(sat);
    const inc = 0.55;
    animators.push((t) => {
      const a = (t * Math.PI * 2) / 90;
      sat.position.set(Math.cos(a) * 260, Math.sin(a) * 260 * Math.sin(inc), Math.sin(a) * 260 * Math.cos(inc));
      sat.lookAt(0, 0, 0);
      blinkMat.color.setRGB(3, 0.06, 0.05).multiplyScalar(Math.sin(t * 3.4) > 0.4 ? 1 : 0.08);
    });
  }

  function buildHub() {
    const holo = makeHoloGlobe(0.9);
    holo.position.set(0, 0, 0);
    addSolid(holo, 'holo_hub');
    animators.push((t) => { if (holo.userData.animate) holo.userData.animate(t); });

    const cMap = makeConsole('map');
    cMap.position.set(-4.5, 0, -6.05);
    addSolid(cMap, 'console_hub_map');
    interact(cMap, 'read', 'Terminal de navegación', 'log_hub');
    animators.push((t) => cMap.userData.animate(t));

    const cStat = makeConsole('status');
    cStat.position.set(6.05, 0, 4.5);
    cStat.rotation.y = -Math.PI / 2;
    addSolid(cStat, 'console_hub_status');
    animators.push((t) => cStat.userData.animate(t));

    const cTele = makeConsole('telemetry');
    cTele.position.set(-6.05, 0, 4.5);
    cTele.rotation.y = Math.PI / 2;
    addSolid(cTele, 'console_hub_tele');
    animators.push((t) => cTele.userData.animate(t));

    const pilGeo = boxGeoUV(0.5, HUB_H, 0.5, 1, 2);
    const bandGeo = boxGeoUV(0.54, 0.28, 0.54, 1, 1);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pil = new THREE.Mesh(pilGeo, matWallDark);
        pil.position.set(sx * 6, HUB_H / 2, sz * 6);
        pil.castShadow = true;
        pil.receiveShadow = true;
        pil.matrixAutoUpdate = false;
        pil.updateMatrix();
        root.add(pil);
        const bnd = new THREE.Mesh(bandGeo, matStripAmber);
        bnd.position.set(sx * 6, 4, sz * 6);
        bnd.matrixAutoUpdate = false;
        bnd.updateMatrix();
        root.add(bnd);
        collide(sx * 6 - 0.25, sx * 6 + 0.25, 0, HUB_H, sz * 6 - 0.25, sz * 6 + 0.25, 'pillar');
      }
    }

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bench = new THREE.Group();
        const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.55), matSeat);
        seat.position.y = 0.38;
        seat.castShadow = true;
        seat.receiveShadow = true;
        bench.add(seat);
        const legF = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.32, 0.4), matTrim);
        legF.position.y = 0.16;
        bench.add(legF);
        bench.position.set(sx * 3.9, 0, sz * 3.9);
        bench.rotation.y = Math.atan2(-sx, -sz);
        addSolid(bench, 'bench');
      }
    }

    const poster = makePoster('EXPEDICIÓN KHIONE-7');
    poster.position.set(2.8, 1.15, 6.44);
    poster.rotation.y = Math.PI;
    root.add(poster);

    const vent = makeVent();
    vent.position.set(-2.8, 3.4, -6.44);
    root.add(vent);
    const pipes = makePipes(7);
    pipes.position.set(-5.8, 3.8, -6.1);
    root.add(pipes);
  }

  function buildBridge() {
    const xs = [-4.2, -1.4, 1.4, 4.2];
    const variants = ['status', 'telemetry', 'map', 'telemetry'];
    for (let i = 0; i < 4; i++) {
      const c = makeConsole(variants[i]);
      c.position.set(xs[i], 0, -35.5);
      c.rotation.y = Math.PI;
      if (i === 2) c.scale.setScalar(1.35);
      addSolid(c, 'console_bridge_' + i);
      animators.push((t) => c.userData.animate(t));
      if (i === 2) interact(c, 'activate', 'Restaurar energía principal', 'console_bridge');
    }

    const cLog = makeConsole('telemetry');
    cLog.position.set(-6.55, 0, -27);
    cLog.rotation.y = Math.PI / 2;
    addSolid(cLog, 'console_bridge_log');
    interact(cLog, 'read', 'Diario de mando', 'log_bridge');
    animators.push((t) => cLog.userData.animate(t));

    for (let i = 0; i < 4; i++) {
      const rack = makeServerRack();
      rack.position.set(6.55, 0, -26 - i * 2);
      rack.rotation.y = -Math.PI / 2;
      addSolid(rack, 'rack_bridge_' + i);
      animators.push((t) => rack.userData.animate(t));
    }

    const chair = new THREE.Group();
    const baseC = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.12, 16), matTrim);
    baseC.position.y = 0.06;
    chair.add(baseC);
    const colC = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.36, 10), matSteel);
    colC.position.y = 0.3;
    chair.add(colC);
    const seatC = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.52), matSeat);
    seatC.position.y = 0.52;
    seatC.castShadow = true;
    chair.add(seatC);
    const backC = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.1), matSeat);
    backC.position.set(0, 0.92, 0.26);
    backC.rotation.x = -0.12;
    backC.castShadow = true;
    chair.add(backC);
    chair.position.set(0, 0, -33.4);
    addSolid(chair, 'chair_captain');

    const holo = makeHoloGlobe(0.7);
    holo.position.set(5.6, 0, -34.2);
    addSolid(holo, 'holo_bridge');
    animators.push((t) => { if (holo.userData.animate) holo.userData.animate(t); });
  }

  function buildLab() {
    const mkTable = (tx, tz) => {
      const g = new THREE.Group();
      const top = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.08, 1.05), matTable);
      top.position.y = 0.98;
      top.castShadow = true;
      top.receiveShadow = true;
      g.add(top);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.94, 10), matSteel);
          leg.position.set(sx * 1.5, 0.47, sz * 0.42);
          leg.castShadow = true;
          g.add(leg);
        }
      }
      g.add(new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.04, 0.9), matTrim));
      g.children[g.children.length - 1].position.y = 0.35;
      g.position.set(tx, 0, tz);
      return g;
    };
    const tA = mkTable(29, -3.5);
    addSolid(tA, 'lab_table_a');
    const cupA = makeCoffeeCup();
    cupA.position.set(29.6, 1.02, -3.3);
    root.add(cupA);
    animators.push((t) => { if (cupA.userData.animate) cupA.userData.animate(t); });
    const tB = mkTable(29, 3.5);
    addSolid(tB, 'lab_table_b');
    const cartL = makeToolCart();
    cartL.position.set(26.4, 0, 5.3);
    cartL.rotation.y = 0.5;
    addSolid(cartL, 'cart_lab');

    for (let i = 0; i < 5; i++) {
      const rack = makeServerRack();
      rack.position.set(25.6 + i * 2.05, 0, 6.55);
      rack.rotation.y = Math.PI;
      addSolid(rack, 'rack_lab_' + i);
      animators.push((t) => rack.userData.animate(t));
    }

    const cWave = makeConsole('waveform');
    cWave.position.set(33, 0, -6.55);
    addSolid(cWave, 'console_lab');
    interact(cWave, 'read', 'Registro del laboratorio', 'log_lab');
    animators.push((t) => cWave.userData.animate(t));

    const [wc, wg] = makeCanvas(512, 288);
    wg.fillStyle = '#e8eaec';
    wg.fillRect(0, 0, 512, 288);
    wg.strokeStyle = '#b34a4a';
    wg.lineWidth = 3;
    wg.strokeRect(8, 8, 496, 272);
    wg.fillStyle = '#23415e';
    wg.font = '26px Consolas, monospace';
    const eqs = ['∫ E·dA = Q/ε₀', 'v = ω × r', 'P = I·V·cos φ', 'ṁ = ρ·A·v', 'ΔG = ΔH − TΔS', 'λ = h/p'];
    for (let i = 0; i < eqs.length; i++) {
      wg.fillText(eqs[i], 30 + (i % 2) * 240, 60 + Math.floor(i / 2) * 80);
    }
    wg.strokeStyle = '#c47a2a';
    wg.lineWidth = 2.5;
    wg.beginPath();
    wg.moveTo(40, 250);
    wg.bezierCurveTo(140, 200, 300, 270, 470, 215);
    wg.stroke();
    const wbMat = new THREE.MeshStandardMaterial({ map: ctex(wc), roughness: 0.85 });
    const wb = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.35), wbMat);
    const wbGrp = new THREE.Group();
    wbGrp.add(wb);
    const wbT = new THREE.Mesh(boxGeoUV(2.5, 0.06, 0.05, 1, 1), matAlu);
    wbT.position.y = 0.71;
    wbGrp.add(wbT);
    const wbB = new THREE.Mesh(boxGeoUV(2.5, 0.06, 0.05, 1, 1), matAlu);
    wbB.position.y = -0.71;
    wbGrp.add(wbB);
    wbGrp.position.set(27.5, 1.7, -6.82);
    root.add(wbGrp);
  }

  function buildGreenhouse() {
    const planterDefs = [
      { x: 45.5, z: -2.6 }, { x: 45.5, z: 2.6 }, { x: 51.5, z: -2.6 }, { x: 51.5, z: 2.6 }
    ];
    planterDefs.forEach((pd, i) => {
      const pl = makePlanter(3 + (i % 2));
      pl.position.set(pd.x, 0, pd.z);
      addSolid(pl, 'planter_' + i);
      animators.push((t) => { if (pl.userData.animate) pl.userData.animate(t); });
      if (i === 1) interact(pl, 'read', 'Examinar plantas', 'plant_green');
    });

    const b1 = makeBarrel('#3a7ca8');
    b1.position.set(43.1, 0, -6.8);
    addSolid(b1, 'barrel_water_1');
    const b2 = makeBarrel('#3a7ca8');
    b2.position.set(44.0, 0, -6.9);
    b2.rotation.y = 0.7;
    addSolid(b2, 'barrel_water_2');

    for (const fz of [-3.2, 3.2]) {
      const fan = makeCeilingFan();
      fan.position.set(48, GREEN_H - 0.08, fz);
      fan.rotation.x = Math.PI / 2;
      fan.rotation.y = fz < 0 ? Math.PI : 0;
      root.add(fan);
      animators.push((t) => { if (fan.userData.animate) fan.userData.animate(t); });
    }

    const irr1 = makePipes(8.4);
    irr1.position.set(44.3, 2.35, -2.6);
    root.add(irr1);
    const irr2 = makePipes(8.4);
    irr2.rotation.y = Math.PI;
    irr2.position.set(52.7, 2.35, 2.6);
    root.add(irr2);

    const posterG = makePoster('INVERNADERO HIDROPÓNICO');
    posterG.position.set(48, 1.1, -7.94);
    root.add(posterG);

    const [cc, cg] = makeCanvas(128, 160);
    cg.fillStyle = '#b58a4e';
    cg.fillRect(0, 0, 128, 160);
    cg.fillStyle = '#f2f0ea';
    cg.fillRect(12, 18, 104, 130);
    cg.fillStyle = '#8a8f96';
    cg.fillRect(44, 4, 40, 20);
    cg.strokeStyle = '#3a5570';
    cg.lineWidth = 2;
    for (let ly = 36; ly < 138; ly += 14) {
      cg.beginPath();
      cg.moveTo(20, ly);
      cg.lineTo(108 - ((ly * 7) % 22), ly);
      cg.stroke();
    }
    cg.fillStyle = '#b34a4a';
    cg.font = '700 13px Consolas, monospace';
    cg.fillText('RIEGO 06:00', 18, 30);
    const clip = new THREE.Group();
    clip.add(new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.3), new THREE.MeshStandardMaterial({ map: ctex(cc), roughness: 0.9 })));
    clip.position.set(46.3, 0.68, 2.32);
    clip.rotation.x = -1.15;
    clip.rotation.y = 0.25;
    root.add(clip);
    interact(clip, 'read', 'Bitácora del botánico', 'log_greenhouse');
  }

  function buildStorage() {
    const stackDefs = [
      [3.4, 26.6], [-3.6, 27.2], [0.2, 29.4], [5.8, 31.2],
      [-5.9, 33.0], [-1.8, 34.8], [3.4, 36.4]
    ];
    stackDefs.forEach((sd, i) => {
      const st = makeCrateStack(5 + (i % 3));
      st.position.set(sd[0], 0, sd[1]);
      st.rotation.y = i * 0.7;
      addSolid(st, 'crates_' + i);
    });

    const barrelCols = ['#8a4a3a', '#39708f', '#6a7040', '#8a4a3a', '#39708f', '#4a4a52'];
    barrelCols.forEach((bc, i) => {
      const br = makeBarrel(bc);
      br.position.set(4.8 + (i % 3) * 0.85, 0, 37.0 + Math.floor(i / 3) * 1.0 + (i % 2) * 0.3);
      br.rotation.y = i * 1.1;
      addSolid(br, 'barrel_s_' + i);
    });

    const ped = new THREE.Group();
    const c1 = new THREE.Mesh(boxGeoUV(0.78, 0.78, 0.78, 1, 1), matCrate);
    c1.position.y = 0.39;
    c1.castShadow = true;
    c1.receiveShadow = true;
    ped.add(c1);
    const c2 = new THREE.Mesh(boxGeoUV(0.6, 0.6, 0.6, 1, 1), matCrate);
    c2.position.y = 1.08;
    c2.rotation.y = 0.4;
    c2.castShadow = true;
    ped.add(c2);
    ped.position.set(-5.5, 0, 38);
    addSolid(ped, 'cell_pedestal');

    const cell = makePowerCell();
    cell.position.set(-5.5, 1.41, 38);
    cell.rotation.y = 0.6;
    root.add(cell);
    interact(cell, 'pickup', 'Recoger célula de energía', 'cell_storage');

    const cellLight = new THREE.PointLight(0x66e0ff, 6, 4, 1.8);
    cellLight.position.set(-5.5, 2.05, 38);
    root.add(cellLight);

    floorPlate(-6.8, -4.2, 37.0, 37.45, matHaz, 0.006);
    floorPlate(-6.8, -4.2, 38.55, 39.0, matHaz, 0.006);

    const tc1 = makeToolCart();
    tc1.position.set(2.6, 0, 30.8);
    tc1.rotation.y = -0.8;
    addSolid(tc1, 'cart_s_1');
    const tc2 = makeToolCart();
    tc2.position.set(-6.4, 0, 27.5);
    tc2.rotation.y = 1.9;
    addSolid(tc2, 'cart_s_2');
  }

  function buildReactor() {
    const gen = new THREE.Group();
    gen.name = 'reactor_generator';
    const bodyGeo = new THREE.CylinderGeometry(1.2, 1.2, 4, 24);
    bodyGeo.rotateZ(Math.PI / 2);
    const bodyM = new THREE.Mesh(bodyGeo, matSteel);
    bodyM.position.y = 1.35;
    bodyM.castShadow = true;
    bodyM.receiveShadow = true;
    gen.add(bodyM);
    for (const sx of [-2.06, 2.06]) {
      const capGeo = new THREE.CylinderGeometry(1.25, 1.25, 0.12, 24);
      capGeo.rotateZ(Math.PI / 2);
      const cap = new THREE.Mesh(capGeo, matTrim);
      cap.position.set(sx, 1.35, 0);
      gen.add(cap);
    }
    for (const cx of [-32.6, -29.0]) {
      const cradle = new THREE.Mesh(boxGeoUV(0.7, 0.6, 2.2, 1, 1), matWallDark);
      cradle.position.set(cx, 0.3, 0);
      cradle.castShadow = true;
      cradle.receiveShadow = true;
      gen.add(cradle);
    }
    const ringGeo = new THREE.TorusGeometry(1.3, 0.09, 12, 40);
    ringGeo.rotateY(Math.PI / 2);
    for (const rx of [-32.2, -30.8, -29.4]) {
      const ringM = new THREE.Mesh(ringGeo, matReactRing);
      ringM.position.set(rx, 1.35, 0);
      gen.add(ringM);
    }
    gen.position.set(0, 0, 0);
    addSolid(gen, 'reactor_gen');
    animators.push((t) => {
      matReactRing.emissiveIntensity = 1.7 + Math.sin(t * 2.2) * 0.6 + Math.sin(t * 5.1) * 0.25;
    });

    const p1 = makePipes(4.2);
    p1.position.set(-33, 0.02, -1.9);
    p1.rotation.y = Math.PI;
    root.add(p1);
    const p2 = makePipes(3.8);
    p2.position.set(-28.8, 0.02, 1.9);
    root.add(p2);

    const socket = makeFuseSocket();
    socket.position.set(-30.8, 0, -6.95);
    addSolid(socket, 'socket_reactor');
    interact(socket, 'activate', 'Insertar célula de energía', 'socket_reactor');
    animators.push((t) => { if (socket.userData.animate) socket.userData.animate(t); });

    const cStat = makeConsole('status');
    cStat.position.set(-27.3, 0, 6.05);
    cStat.rotation.y = Math.PI;
    addSolid(cStat, 'console_reactor');
    animators.push((t) => cStat.userData.animate(t));

    floorPlate(-36.4, -25.2, -6.62, -6.12, matHaz, 0.006);
    floorPlate(-36.4, -25.2, 6.12, 6.62, matHaz, 0.006);
    floorPlate(-36.75, -36.25, -6.12, 6.12, matHaz, 0.006);
    floorPlate(-25.45, -24.95, -6.12, 6.12, matHaz, 0.006);
  }

  function buildDorms() {
    const bedPos = [
      { x: -60.2, z: -4.2, ry: 0 }, { x: -56.2, z: -4.2, ry: 0 },
      { x: -60.2, z: 4.2, ry: Math.PI }, { x: -56.2, z: 4.2, ry: Math.PI }
    ];
    bedPos.forEach((bp, i) => {
      const bed = makeBed();
      bed.position.set(bp.x, 0, bp.z);
      bed.rotation.y = bp.ry;
      addSolid(bed, 'bed_' + i);
    });
    for (const rz of [-4.2, 4.2]) {
      const partMid = new THREE.Mesh(boxGeoUV(0.12, 1.5, 2.2, 1, 1), matWallDark);
      partMid.position.set(-58.2, 0.75, rz);
      partMid.castShadow = true;
      partMid.receiveShadow = true;
      partMid.matrixAutoUpdate = false;
      partMid.updateMatrix();
      root.add(partMid);
      collide(-58.26, -58.14, 0, 1.5, rz - 1.1, rz + 1.1, 'partition');
      const partHead = new THREE.Mesh(boxGeoUV(0.12, 1.5, 2.2, 1, 1), matWallDark);
      partHead.position.set(-61.45, 0.75, rz);
      partHead.castShadow = true;
      partHead.receiveShadow = true;
      partHead.matrixAutoUpdate = false;
      partHead.updateMatrix();
      root.add(partHead);
      collide(-61.51, -61.39, 0, 1.5, rz - 1.1, rz + 1.1, 'partition');
    }
    for (let i = 0; i < 6; i++) {
      const lk = makeLocker();
      lk.position.set(-61.7 + i * 0.66, 0, -6.72);
      addSolid(lk, 'locker_' + i);
    }

    const table = new THREE.Group();
    table.name = 'dorm_table';
    const tTop = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 20), matTable);
    tTop.position.y = 0.74;
    tTop.castShadow = true;
    table.add(tTop);
    const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.72, 10), matSteel);
    tLeg.position.y = 0.36;
    table.add(tLeg);
    const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.04, 16), matTrim);
    tBase.position.y = 0.02;
    table.add(tBase);
    table.position.set(-52, 0, -5.6);
    addSolid(table, 'dorm_table');

    const radio = makeRadio();
    radio.position.set(-52.1, 0.765, -5.65);
    radio.rotation.y = 0.45;
    root.add(radio);
    interact(radio, 'toggle', 'Radio del comedor', 'radio_dorms');
    animators.push((t) => { if (radio.userData.animate) radio.userData.animate(t); });

    const cupD = makeCoffeeCup();
    cupD.position.set(-51.6, 0.765, -5.42);
    root.add(cupD);
    animators.push((t) => { if (cupD.userData.animate) cupD.userData.animate(t); });

    const po1 = makePoster('TU TURNO IMPORTA');
    po1.position.set(-62.26, 1.1, 1.5);
    po1.rotation.y = Math.PI / 2;
    root.add(po1);
    const po2 = makePoster('DÍA 847 — SIGAMOS SOÑANDO');
    po2.position.set(-49.34, 1.1, 2.5);
    po2.rotation.y = -Math.PI / 2;
    root.add(po2);

    const rug1 = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 1 }));
    rug1.rotation.x = -Math.PI / 2;
    rug1.position.set(-58.5, 0.008, 0);
    rug1.receiveShadow = true;
    root.add(rug1);
    const rug2 = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), new THREE.MeshStandardMaterial({ color: 0x3f4a55, roughness: 1 }));
    rug2.rotation.x = -Math.PI / 2;
    rug2.position.set(-52.4, 0.008, 1.8);
    rug2.receiveShadow = true;
    root.add(rug2);
  }

  function applyPower(dt, t) {
    if (pT !== pTarget) {
      const step = dt / 2.5;
      const diff = pTarget - pT;
      pT += Math.sign(diff) * Math.min(Math.abs(diff), step);
    }
    const e = pT * pT * (3 - 2 * pT);
    for (let i = 0; i < lightReg.length; i++) {
      const R = lightReg[i];
      if (R.kind === 'emergency') {
        const v = flickerK(t, R.idx);
        R.light.intensity = R.base * (v * (1 - e) + e);
        R.light.color.copy(EMER_RED).lerp(EMER_WHITE, e);
      } else {
        R.light.intensity = R.base * e;
      }
    }
    for (let i = 0; i < stripReg.length; i++) {
      const S = stripReg[i];
      const off = S.kind === 'amber' ? 0.4 : S.kind === 'fixwhite' ? 0.05 : 0.65;
      const on = S.kind === 'fixwhite' ? 1.0 : 1.4;
      S.mat.color.copy(S.base).multiplyScalar(off + (on - off) * e);
    }
  }

  function dynamicUpdate(dt, t) {
    applyPower(dt, t || 0);
    for (let i = 0; i < animators.length; i++) animators[i](t || 0, dt || 0);
  }

  buildArchitecture();
  buildWindows();
  buildDoorsAndLights();
  buildExterior();
  buildHub();
  buildBridge();
  buildLab();
  buildGreenhouse();
  buildStorage();
  buildReactor();
  buildDorms();

  function room(name, x0, x1, z0, z1, h, surface) {
    rooms.push({
      name,
      bounds: new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, h, z1)),
      surface,
      center: new THREE.Vector3((x0 + x1) / 2, h / 2, (z0 + z1) / 2)
    });
  }
  room('hub', -6.5, 6.5, -6.5, 6.5, HUB_H, 'metal');
  room('corredor_norte', -1.7, 1.7, -24.3, -6.5, CORR_N, 'metal');
  room('puente', -7, 7, -37, -24.3, BRIDGE_H, 'metal');
  room('corredor_este', 6.5, 24.3, -1.7, 1.7, CORR, 'metal');
  room('laboratorio', 24.3, 37.3, -7, 7, LAB_H, 'grate');
  room('corredor_g', 37.3, 42.3, -1.7, 1.7, GD_H, 'metal');
  room('invernadero', 42.3, 58.3, -8, 8, GREEN_H, 'grate');
  room('corredor_sur', -1.7, 1.7, 6.5, 24.3, CORR, 'metal');
  room('almacen', -8, 8, 24.3, 40.3, STORE_H, 'metal');
  room('corredor_oeste', -24.3, -6.5, -1.7, 1.7, CORR, 'metal');
  room('reactor', -37.3, -24.3, -7, 7, REACT_H, 'metal');
  room('corredor_d', -49.3, -37.3, -1.7, 1.7, GD_H, 'metal');
  room('dormitorios', -62.3, -49.3, -7, 7, DORM_H, 'metal');

  const lightsControl = {
    setPowered(v) {
      powered = !!v;
      pTarget = powered ? 1 : 0;
    },
    isPowered() {
      return powered;
    }
  };

  return {
    root,
    interactables,
    doors,
    rooms,
    spawn: new THREE.Vector3(0, 0, 3.4),
    spawnYaw: 0,
    dynamicUpdate,
    lightsControl
  };
}
