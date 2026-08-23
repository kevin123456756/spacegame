import * as THREE from 'three';
import { createAllTextures } from '../core/textures.js';

const OPEN_COLOR = new THREE.Color(0x35ff8a);
const CLOSED_COLOR = new THREE.Color(0xff3b30);

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export class SlidingDoor {
  static _cache = new WeakMap();

  static _sharedMaterials(textures) {
    let m = SlidingDoor._cache.get(textures);
    if (m) return m;
    const dt = textures.door || {};
    const ht = textures.hazard || {};
    const wt = textures.wallDark || {};
    const panel = new THREE.MeshStandardMaterial({
      map: dt.map ?? null,
      normalMap: dt.normalMap ?? null,
      roughnessMap: dt.roughnessMap ?? null,
      color: 0xdfe4ea,
      metalness: 0.6,
      roughness: 1
    });
    const frame = new THREE.MeshStandardMaterial({
      map: wt.map ?? null,
      normalMap: wt.normalMap ?? null,
      roughnessMap: wt.roughnessMap ?? null,
      color: 0xaab3bc,
      metalness: 0.5,
      roughness: 1
    });
    const hazard = new THREE.MeshStandardMaterial({
      map: ht.map ?? null,
      normalMap: ht.normalMap ?? null,
      roughnessMap: ht.roughnessMap ?? null,
      color: 0xffffff,
      metalness: 0.25,
      roughness: 1
    });
    const trim = new THREE.MeshStandardMaterial({ color: 0x333d47, metalness: 0.85, roughness: 0.32 });
    const glass = new THREE.MeshPhysicalMaterial({
      color: 0x9fd4ff,
      transparent: true,
      opacity: 0.2,
      roughness: 0.06,
      metalness: 0,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    m = { panel, frame, hazard, trim, glass };
    SlidingDoor._cache.set(textures, m);
    return m;
  }

  constructor(opts) {
    const physics = opts.physics;
    if (!physics) throw new Error('SlidingDoor: physics (PhysicsWorld) is required');
    this._physics = physics;
    const T = opts.textures || createAllTextures();
    this.id = opts.id || 'door';
    this.label = opts.label || '';
    this.width = opts.width ?? 3.4;
    this.height = opts.height ?? 3.0;
    this.thickness = opts.thickness ?? 0.3;
    this.double = opts.double !== false;

    this.onOpened = null;
    this.onClosed = null;
    this.onStartOpen = null;
    this.onStartClose = null;

    this.group = new THREE.Group();
    this.group.name = 'sliding_door_' + this.id;
    this.center = new THREE.Vector3();
    this.leaves = [];

    const mats = SlidingDoor._sharedMaterials(T);
    this.stripMat = new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: CLOSED_COLOR.clone().multiplyScalar(2.5),
      emissiveIntensity: 1.2,
      roughness: 0.4,
      metalness: 0.1
    });

    this._state = 'closed';
    this._target = 0;
    this._openVal = 0;
    this._animTime = 0;
    this._duration = 0.9;
    this._locked = false;
    this._forceHold = false;
    this._squash = 0;
    this._pulse = 0;

    this._buildFrame(mats);
    this._buildLeaves(mats);
    this._applyStatusColor();

    const hw = this.width / 2;
    this._localBox = new THREE.Box3(
      new THREE.Vector3(-hw, 0, -this.thickness / 2),
      new THREE.Vector3(hw, this.height, this.thickness / 2)
    );
    this.handle = physics.addStaticBox(
      new THREE.Box3(
        new THREE.Vector3(-hw, 0, -this.thickness / 2),
        new THREE.Vector3(hw, this.height, this.thickness / 2)
      ),
      'door:' + this.id
    );
    this._worldBox = new THREE.Box3();
    this.refreshWorld();
  }

  get isOpen() {
    return this._openVal;
  }

  get isLocked() {
    return this._locked;
  }

  _makeLabelTexture(text) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#10161c';
    g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#46545f';
    g.lineWidth = 6;
    g.strokeRect(10, 10, 492, 108);
    g.font = '700 72px Consolas, "Courier New", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#d7ecff';
    g.fillText(text, 256, 70);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  _buildFrame(mats) {
    const w = this.width;
    const h = this.height;
    const colW = 0.3;
    const linH = 0.45;
    const fd = this.thickness + 0.16;
    this.frameDepth = fd;

    const colGeo = new THREE.BoxGeometry(colW, h + linH, fd);
    for (const s of [-1, 1]) {
      const col = new THREE.Mesh(colGeo, mats.frame);
      col.position.set(s * (w / 2 + colW / 2), (h + linH) / 2, 0);
      col.castShadow = true;
      col.receiveShadow = true;
      this.group.add(col);
    }

    const linGeo = new THREE.BoxGeometry(w, linH, fd);
    const lin = new THREE.Mesh(linGeo, mats.frame);
    lin.position.set(0, h + linH / 2, 0);
    lin.castShadow = true;
    lin.receiveShadow = true;
    this.group.add(lin);

    const stripGeo = new THREE.BoxGeometry(0.07, h * 0.88, fd + 0.06);
    for (const s of [-1, 1]) {
      const strip = new THREE.Mesh(stripGeo, this.stripMat);
      strip.position.set(s * (w / 2 + colW / 2), h * 0.5, 0);
      this.group.add(strip);
    }

    if (this.label) {
      const tex = this._makeLabelTexture(this.label);
      this.labelMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.5,
        roughness: 0.6,
        metalness: 0.1
      });
      const plateGeo = new THREE.PlaneGeometry(Math.min(w * 0.66, 2.2), 0.3);
      for (const s of [-1, 1]) {
        const plate = new THREE.Mesh(plateGeo, this.labelMat);
        plate.position.set(0, h + linH / 2, s * (fd / 2 + 0.004));
        if (s < 0) plate.rotation.y = Math.PI;
        this.group.add(plate);
      }
    }
  }

  _buildLeafMesh(mats, lw) {
    const h = this.height;
    const th = this.thickness;
    const r = Math.min(0.3, lw * 0.2, h * 0.1);
    const cy = h - 0.62;

    const shape = new THREE.Shape();
    shape.moveTo(-lw / 2, 0);
    shape.lineTo(lw / 2, 0);
    shape.lineTo(lw / 2, h);
    shape.lineTo(-lw / 2, h);
    shape.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, cy, r, 0, Math.PI * 2, true);
    shape.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(shape, { depth: th, bevelEnabled: false, curveSegments: 20 });
    geo.translate(0, 0, -th / 2);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) + lw / 2) / lw, pos.getY(i) / h);
    }
    uv.needsUpdate = true;

    const leaf = new THREE.Group();
    const panel = new THREE.Mesh(geo, mats.panel);
    panel.castShadow = true;
    panel.receiveShadow = true;
    leaf.add(panel);

    const rimGeo = new THREE.TorusGeometry(r, 0.03, 10, 32);
    for (const s of [-1, 1]) {
      const rim = new THREE.Mesh(rimGeo, mats.trim);
      rim.position.set(0, cy, s * (th / 2 + 0.004));
      leaf.add(rim);
    }

    const glassGeo = new THREE.CylinderGeometry(r - 0.015, r - 0.015, th * 0.96, 24);
    glassGeo.rotateX(Math.PI / 2);
    const glass = new THREE.Mesh(glassGeo, mats.glass);
    glass.position.set(0, cy, 0);
    leaf.add(glass);

    const hazGeo = new THREE.BoxGeometry(lw * 0.94, 0.24, 0.015);
    for (const s of [-1, 1]) {
      const hz = new THREE.Mesh(hazGeo, mats.hazard);
      hz.position.set(0, 0.17, s * (th / 2 + 0.008));
      leaf.add(hz);
    }

    return leaf;
  }

  _buildLeaves(mats) {
    const w = this.width;
    if (this.double) {
      const lw = w / 2 + 0.02;
      const defs = [
        { base: -(w / 4 - 0.01), dir: -1 },
        { base: w / 4 - 0.01, dir: 1 }
      ];
      for (const d of defs) {
        const leaf = this._buildLeafMesh(mats, lw);
        leaf.position.x = d.base;
        leaf.userData.baseX = d.base;
        leaf.userData.dir = d.dir;
        leaf.userData.slide = lw + 0.12;
        this.group.add(leaf);
        this.leaves.push(leaf);
      }
    } else {
      const lw = w + 0.02;
      const leaf = this._buildLeafMesh(mats, lw);
      leaf.userData.baseX = 0;
      leaf.userData.dir = 1;
      leaf.userData.slide = lw + 0.12;
      this.group.add(leaf);
      this.leaves.push(leaf);
    }
  }

  _applyStatusColor() {
    const base = !this._locked && this._state === 'open' ? OPEN_COLOR : CLOSED_COLOR;
    this.stripMat.emissive.copy(base).multiplyScalar(2.5);
  }

  _resetLeafScale() {
    for (const leaf of this.leaves) leaf.scale.z = 1;
  }

  _begin(open) {
    if (open) {
      if (this._state === 'open' || this._state === 'opening') return;
      this._state = 'opening';
      this._animTime = 0;
      this._target = 1;
      this._pulse = 0.55;
      this._squash = 0;
      this._resetLeafScale();
      this._syncCollider();
      if (this.onStartOpen) this.onStartOpen(this);
    } else {
      if (this._state === 'closed' || this._state === 'closing') return;
      this._state = 'closing';
      this._animTime = 0;
      this._target = 0;
      this._forceHold = false;
      this._applyStatusColor();
      this._syncCollider();
      if (this.onStartClose) this.onStartClose(this);
    }
  }

  setOpen(open) {
    if (open && this._locked) return;
    this._begin(open);
  }

  forceOpen() {
    this._forceHold = true;
    this._begin(true);
  }

  lock() {
    this._locked = true;
    this._forceHold = false;
    this._applyStatusColor();
    if (this._state === 'open' || this._state === 'opening') this._begin(false);
  }

  unlock() {
    this._locked = false;
    this._forceHold = false;
    this._applyStatusColor();
  }

  refreshWorld() {
    this.group.updateWorldMatrix(true, false);
    this._worldBox.copy(this._localBox).applyMatrix4(this.group.matrixWorld);
    this.handle.min.copy(this._worldBox.min);
    this.handle.max.copy(this._worldBox.max);
    this._worldBox.getCenter(this.center);
    this._syncCollider();
  }

  _syncCollider() {
    this._physics.setActive(this.handle, this._openVal <= 0.05);
  }

  update(dt, playerPos) {
    if (playerPos && !this._locked && !this._forceHold) {
      const d = this.center.distanceTo(playerPos);
      if (d < 2.8) {
        if (this._target !== 1) this._begin(true);
      } else if (d > 3.8 && this._target !== 0) {
        this._begin(false);
      }
    }

    if (this._state === 'opening' || this._state === 'closing') {
      this._animTime += dt;
      const t = Math.min(this._animTime / this._duration, 1);
      const e = easeInOutCubic(t);
      const opening = this._state === 'opening';
      this._openVal = opening ? e : 1 - e;
      const shake = 0.005 * Math.sin(this._animTime * 58) * Math.exp(-this._animTime * 7.5);
      for (const leaf of this.leaves) {
        const u = leaf.userData;
        leaf.position.x = u.baseX + u.dir * u.slide * e;
        leaf.position.y = shake;
      }
      if (t >= 1) {
        for (const leaf of this.leaves) leaf.position.y = 0;
        if (opening) {
          this._state = 'open';
          this._applyStatusColor();
          if (this.onOpened) this.onOpened(this);
        } else {
          this._state = 'closed';
          this._openVal = 0;
          this._squash = 0.16;
          this._applyStatusColor();
          if (this.onClosed) this.onClosed(this);
        }
      }
      this._syncCollider();
    }

    if (this._squash > 0) {
      this._squash -= dt;
      const u = 1 - Math.max(this._squash / 0.16, 0);
      const s = 1 - 0.02 * Math.sin(Math.PI * Math.min(u, 1));
      for (const leaf of this.leaves) leaf.scale.z = s;
      if (this._squash <= 0) this._resetLeafScale();
    }

    if (this._pulse > 0) {
      this._pulse -= dt;
      const k = Math.max(this._pulse / 0.55, 0);
      this.stripMat.emissiveIntensity = 1.2 + 3 * k * k;
      if (this._pulse <= 0) this.stripMat.emissiveIntensity = 1.2;
    }
  }
}
