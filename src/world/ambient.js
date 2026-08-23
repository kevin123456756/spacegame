import * as THREE from 'three';
import { createStarfieldTexture } from '../core/textures.js';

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

function shaftTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255,244,214,0.85)');
  grad.addColorStop(0.45, 'rgba(255,240,205,0.32)');
  grad.addColorStop(1, 'rgba(255,236,200,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 256);
  const edge = g.createLinearGradient(0, 0, 64, 0);
  edge.addColorStop(0, 'rgba(0,0,0,0.55)');
  edge.addColorStop(0.2, 'rgba(0,0,0,0)');
  edge.addColorStop(0.8, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = edge;
  g.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAmbientFX(scene, station) {
  const starTex = createStarfieldTexture();
  const dustGroups = [];
  const rng = mulberry32(1337);

  for (const room of station.rooms) {
    const isCorridor = room.name.startsWith('corredor');
    if (isCorridor && rng() < 0.55) continue;
    const b = room.bounds;
    const vol =
      (b.max.x - b.min.x) * (b.max.y - b.min.y) * (b.max.z - b.min.z);
    const count = Math.min(46, Math.max(12, Math.floor(vol * 0.5)));
    const base = new Float32Array(count * 3);
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const x = b.min.x + rng() * (b.max.x - b.min.x);
      const y = 0.25 + rng() * Math.max(0.4, b.max.y - 0.8);
      const z = b.min.z + rng() * (b.max.z - b.min.z);
      base[i * 3] = x;
      base[i * 3 + 1] = y;
      base[i * 3 + 2] = z;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      phase[i * 3] = rng() * Math.PI * 2;
      phase[i * 3 + 1] = rng() * Math.PI * 2;
      phase[i * 3 + 2] = 0.04 + rng() * 0.09;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      map: starTex,
      size: isCorridor ? 0.028 : 0.04,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: new THREE.Color(0x9fc4e8),
      sizeAttenuation: true
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 5;
    scene.add(pts);
    dustGroups.push({ pts, base, phase, bounds: b });
  }

  const shaftTex = shaftTexture();
  const shafts = [];

  function makeShaft(w, h, x, y, z, rotY, rotX, opacity) {
    const mat = new THREE.MeshBasicMaterial({
      map: shaftTex,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    m.rotation.x = rotX;
    m.renderOrder = 6;
    scene.add(m);
    shafts.push({ mat, base: opacity });
  }

  makeShaft(11, 3.4, 0, 1.9, -35.9, 0, -0.42, 0.075);
  makeShaft(7.6, 3.6, 50.2, 1.9, 0, Math.PI / 2, -0.38, 0.06);

  function update(dt, t) {
    for (const d of dustGroups) {
      const attr = d.pts.geometry.attributes.position;
      const arr = attr.array;
      const n = arr.length / 3;
      for (let i = 0; i < n; i++) {
        const px = d.phase[i * 3];
        const py = d.phase[i * 3 + 1];
        const fall = d.phase[i * 3 + 2];
        let y = d.base[i * 3 + 1] - ((t * fall + py * 10) % (d.bounds.max.y - 0.5));
        if (y < 0.15) y += d.bounds.max.y - 0.65;
        arr[i * 3] = d.base[i * 3] + Math.sin(t * 0.31 + px) * 0.22;
        arr[i * 3 + 1] = y;
        arr[i * 3 + 2] = d.base[i * 3 + 2] + Math.cos(t * 0.27 + py) * 0.22;
      }
      attr.needsUpdate = true;
    }
    for (let i = 0; i < shafts.length; i++) {
      const s = shafts[i];
      s.mat.opacity = s.base * (0.82 + 0.18 * Math.sin(t * 0.7 + i * 2.1));
    }
  }

  return { update };
}
