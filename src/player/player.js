import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const UP = new THREE.Vector3(0, 1, 0);
const TMP_PIVOT = new THREE.Vector3();
const TMP_DIR = new THREE.Vector3();
const TMP_FWD = new THREE.Vector3();
const TMP_RIGHT = new THREE.Vector3();
const TMP_TGT = new THREE.Vector3();
const TMP_WISH = { x: 0, z: 0 };
const TMP_BOX = new THREE.Box3();
const TMP_SIZE = new THREE.Vector3();

const TARGET_HEIGHT = 1.72;
const CAPSULE_RADIUS = 0.34;
const CAPSULE_HEIGHT = 1.7;
const GRAVITY = 20.0;
const JUMP_VELOCITY = 7.4;
const WALK_SPEED = 2.1;
const RUN_SPEED = 4.3;
const ACCEL_GROUND = 14.0;
const ACCEL_AIR = 3.0;
const MOUSE_SENS = 0.0022;
const PITCH_INIT = 0.18;
const PITCH_MIN = -1.2;
const PITCH_MAX = 1.35;
const CAM_PIVOT_Y = 1.52;
const CAM_LOOK_Y = 0.12;
const CAM_DIST = 3.4;
const CAM_SIDE = 0.45;
const CAM_MIN_DIST = 0.55;
const CAM_SKIN = 0.15;
const CAM_IN_K = 18.0;
const CAM_OUT_K = 5.0;
const FOV_BASE = 62;
const FOV_SPRINT = 68;
const JUMP_BUFFER_TIME = 0.15;
const COYOTE_TIME = 0.12;
const FADE_TIME = 0.22;
const CUT_FADE = 0.12;
const RUN_THRESHOLD = 2.6;
const IDLE_THRESHOLD = 0.12;
const FACE_K = 12.0;
const FACE_MIN_SPEED = 0.4;
const STEP_DIST_WALK = 0.95;
const STEP_DIST_RUN = 1.2;
const LAND_MIN_FALL = 3.0;
const LAND_HOLD = 0.09;
const TIMESCALE_MIN = 0.65;
const TIMESCALE_MAX = 1.7;
const MAX_DT = 0.05;
const ESTIMATED_GLB_BYTES = 3457204;
const CLIP_REF = {
  Walk: { mps: 1.55, dur: 1.05 },
  Walk_Holding: { mps: 1.45, dur: 1.1 },
  Run: { mps: 4.1, dur: 0.78 },
  Run_Holding: { mps: 3.9, dur: 0.82 }
};
const CARRY_MAP = {
  Walk: 'Walk_Holding',
  Walk_Holding: 'Walk',
  Run: 'Run_Holding',
  Run_Holding: 'Run'
};

export class Player {
  constructor({ scene, camera, input, physics, glbUrl }) {
    this.scene = scene;
    this.camera = camera;
    this.input = input;
    this.physics = physics;
    this.glbUrl = glbUrl;

    this.modelRoot = new THREE.Group();
    this.modelRoot.name = 'player_root';
    scene.add(this.modelRoot);

    this.position = this.modelRoot.position;
    this.velocity = new THREE.Vector3();

    this.carrying = false;
    this.onFootstep = null;
    this.onLand = null;
    this.onJump = null;

    this._yaw = 0;
    this._pitch = PITCH_INIT;
    this._firstPerson = false;
    this._grounded = false;
    this._coyote = 0;
    this._jumpBuffer = 0;
    this._stepAccum = 0;
    this._camDist = CAM_DIST;
    this._faceYaw = 0;
    this._ready = false;
    this._kind = 'loco';
    this._current = null;
    this._oneShotEnded = false;
    this._oneShotEndTimer = -1;
    this._mixer = null;
    this._inner = null;
    this._actions = {};
    this._refSpeed = {};
    this._loader = new GLTFLoader();
  }

  load(onProgress) {
    return new Promise((resolve, reject) => {
      this._loader.load(
        this.glbUrl,
        (gltf) => {
          try {
            this._setup(gltf);
            if (onProgress) onProgress(1);
            resolve();
          } catch (err) {
            reject(err);
          }
        },
        (e) => {
          if (onProgress) onProgress(e.loaded / (e.total || ESTIMATED_GLB_BYTES));
        },
        (err) => reject(err)
      );
    });
  }

  _setup(gltf) {
    const inner = gltf.scene;
    TMP_BOX.setFromObject(inner);
    TMP_SIZE.subVectors(TMP_BOX.max, TMP_BOX.min);
    const s = TMP_SIZE.y > 1e-6 ? TARGET_HEIGHT / TMP_SIZE.y : 1;
    inner.scale.setScalar(s);
    TMP_BOX.setFromObject(inner);
    inner.position.x -= TMP_BOX.min.x + (TMP_BOX.max.x - TMP_BOX.min.x) * 0.5;
    inner.position.z -= TMP_BOX.min.z + (TMP_BOX.max.z - TMP_BOX.min.z) * 0.5;
    inner.position.y -= TMP_BOX.min.y;

    inner.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      if (o.isSkinnedMesh) o.frustumCulled = false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        if ('envMapIntensity' in m) m.envMapIntensity = 0.75;
        if ('roughness' in m) m.roughness = Math.min(m.roughness, 0.85);
      }
    });

    this._inner = inner;
    this.modelRoot.add(inner);

    this._mixer = new THREE.AnimationMixer(inner);
    for (const clip of gltf.animations) {
      this._actions[clip.name] = this._mixer.clipAction(clip);
      const ref = CLIP_REF[clip.name];
      if (ref) this._refSpeed[clip.name] = Math.max(0.2, ref.mps * (clip.duration / ref.dur));
    }

    this._mixer.addEventListener('finished', (e) => {
      if (this._kind === 'oneshot' && e.action === this._current) this._oneShotEnded = true;
    });

    const idle = this._actions['Idle'];
    if (idle) {
      idle.play();
      idle.setEffectiveWeight(1);
      this._current = idle;
    }
    this._ready = true;
    this.playOnce('Hello');
  }

  _resolve(name) {
    return this._actions[name] || this._actions['Idle'] || null;
  }

  _startTop(action, isOneShot) {
    const prev = this._current;
    const cutBoth = isOneShot && this._kind === 'oneshot';
    const fd = cutBoth ? CUT_FADE : FADE_TIME;
    action.reset();
    action.setEffectiveWeight(1);
    if (prev && prev !== action) {
      prev.fadeOut(fd);
      action.play();
      action.fadeIn(FADE_TIME);
    } else {
      action.play();
    }
    this._current = action;
    this._kind = isOneShot ? 'oneshot' : 'loco';
    this._oneShotEnded = false;
    this._oneShotEndTimer = -1;
  }

  _locoName() {
    const hs = Math.hypot(this.velocity.x, this.velocity.z);
    if (hs < IDLE_THRESHOLD) return 'Idle';
    if (hs <= RUN_THRESHOLD) return this.carrying ? 'Walk_Holding' : 'Walk';
    return this.carrying ? 'Run_Holding' : 'Run';
  }

  _endOneShot() {
    if (this._kind !== 'oneshot') return;
    const act = this._resolve(this._locoName());
    if (!act) {
      this._kind = 'loco';
      this._oneShotEnded = false;
      return;
    }
    this._startTop(act, false);
  }

  playOnce(name) {
    if (!this._ready) return;
    const exact = this._actions[name];
    if (exact) {
      exact.setLoop(THREE.LoopOnce, 1);
      exact.clampWhenFinished = true;
      this._startTop(exact, true);
      return;
    }
    const idle = this._actions['Idle'];
    if (idle) this._startTop(idle, false);
  }

  setCarrying(v) {
    this.carrying = !!v;
    if (!this._ready || this._kind !== 'loco' || !this._current) return;
    const cur = this._current;
    const from = cur.getClip().name;
    const to = CARRY_MAP[from];
    if (!to) return;
    const next = this._resolve(to);
    if (!next) return;
    const curDur = Math.max(1e-5, cur.getClip().duration);
    const nextDur = Math.max(1e-5, next.getClip().duration);
    const ratio = (cur.time % curDur) / curDur;
    next.reset();
    next.setEffectiveWeight(1);
    next.time = (ratio * nextDur) % nextDur;
    cur.fadeOut(FADE_TIME);
    next.play();
    next.fadeIn(FADE_TIME);
    this._current = next;
  }

  teleport(v, yaw) {
    this.position.copy(v);
    this.velocity.set(0, 0, 0);
    if (typeof yaw === 'number') {
      this._yaw = yaw;
      this._faceYaw = yaw;
      this.modelRoot.rotation.y = this._faceYaw;
    }
    this._grounded = false;
    this._camDist = CAM_DIST;
    this._stepAccum = 0;
  }

  _readLook() {
    const m = this.input.consumeMouse();
    this._yaw -= m.x * MOUSE_SENS;
    this._pitch += m.y * MOUSE_SENS;
    if (this._pitch < PITCH_MIN) this._pitch = PITCH_MIN;
    if (this._pitch > PITCH_MAX) this._pitch = PITCH_MAX;
  }

  _readMove(out) {
    const inp = this.input;
    const f = (inp.isDown('KeyW') || inp.isDown('ArrowUp') ? 1 : 0) - (inp.isDown('KeyS') || inp.isDown('ArrowDown') ? 1 : 0);
    const st = (inp.isDown('KeyD') || inp.isDown('ArrowRight') ? 1 : 0) - (inp.isDown('KeyA') || inp.isDown('ArrowLeft') ? 1 : 0);
    if (f === 0 && st === 0) {
      out.x = 0;
      out.z = 0;
      return false;
    }
    const sy = Math.sin(this._yaw);
    const cy = Math.cos(this._yaw);
    out.x = f * -sy + st * cy;
    out.z = f * -cy + st * -sy;
    const len = Math.hypot(out.x, out.z);
    if (len > 1e-6) {
      out.x /= len;
      out.z /= len;
    }
    return true;
  }

  _movement(dt, wish, moving) {
    const sprint = this.input.isDown('ShiftLeft');
    const speed = sprint ? RUN_SPEED : WALK_SPEED;
    const k = this._grounded ? ACCEL_GROUND : ACCEL_AIR;
    const a = 1 - Math.exp(-k * dt);
    const tx = moving ? wish.x * speed : 0;
    const tz = moving ? wish.z * speed : 0;
    this.velocity.x += (tx - this.velocity.x) * a;
    this.velocity.z += (tz - this.velocity.z) * a;

    if (this._jumpBuffer > 0) this._jumpBuffer -= dt;
    if (this.input.wasPressed('Space')) this._jumpBuffer = JUMP_BUFFER_TIME;
    if (!this._grounded && this._coyote > 0) this._coyote -= dt;

    if (this._jumpBuffer > 0 && (this._grounded || this._coyote > 0)) {
      this._jumpBuffer = 0;
      this._coyote = 0;
      this._grounded = false;
      this.velocity.y = JUMP_VELOCITY;
      if (this.onJump) this.onJump();
      this.playOnce('Jump');
    }

    this.velocity.y -= GRAVITY * dt;
  }

  _postPhysics(wasGrounded, preVy) {
    if (!wasGrounded && this._grounded) {
      this._stepAccum = 0;
      if (preVy < -LAND_MIN_FALL && this.onLand) this.onLand(preVy);
      if (this._kind === 'oneshot' && this._current && this._current.getClip().name === 'Jump') {
        this._oneShotEndTimer = LAND_HOLD;
      }
    }
    if (this._grounded) this._coyote = COYOTE_TIME;
  }

  _footsteps(dt) {
    if (!this._grounded) return;
    const hs = Math.hypot(this.velocity.x, this.velocity.z);
    if (hs < 0.1) return;
    const stride = hs > RUN_THRESHOLD ? STEP_DIST_RUN : STEP_DIST_WALK;
    this._stepAccum += hs * dt;
    if (this._stepAccum >= stride) {
      this._stepAccum -= stride;
      if (this.onFootstep) this.onFootstep();
    }
  }

  _animate(dt) {
    if (!this._ready || !this._mixer) return;
    if (this._oneShotEnded) {
      this._oneShotEnded = false;
      this._endOneShot();
    }
    if (this._oneShotEndTimer > 0) {
      this._oneShotEndTimer -= dt;
      if (this._oneShotEndTimer <= 0) this._endOneShot();
    }
    if (this._kind !== 'oneshot') {
      const want = this._resolve(this._locoName());
      if (want && this._current !== want) this._startTop(want, false);
      const cur = this._current;
      if (cur) {
        const ref = this._refSpeed[cur.getClip().name];
        if (ref) {
          const hs = Math.hypot(this.velocity.x, this.velocity.z);
          let ts = hs / ref;
          if (ts < TIMESCALE_MIN) ts = TIMESCALE_MIN;
          if (ts > TIMESCALE_MAX) ts = TIMESCALE_MAX;
          cur.timeScale = ts;
        }
      }
    }
    this._mixer.update(dt);
  }

  _facing(dt) {
    if (this._firstPerson) {
      this._faceYaw = dampAngle(this._faceYaw, this._yaw, FACE_K, dt);
      this.modelRoot.rotation.y = this._faceYaw;
      return;
    }
    const hs = Math.hypot(this.velocity.x, this.velocity.z);
    if (hs > FACE_MIN_SPEED) {
      const target = Math.atan2(this.velocity.x, this.velocity.z);
      this._faceYaw = dampAngle(this._faceYaw, target, FACE_K, dt);
      this.modelRoot.rotation.y = this._faceYaw;
    }
  }

  _camera(dt) {
    TMP_PIVOT.copy(this.position);
    TMP_PIVOT.y += CAM_PIVOT_Y;
    const sy = Math.sin(this._yaw);
    const cy = Math.cos(this._yaw);
    const cp = Math.cos(this._pitch);
    const sp = Math.sin(this._pitch);
    TMP_DIR.set(sy * cp, sp, cy * cp).normalize();
    TMP_FWD.set(-sy, 0, -cy);
    TMP_RIGHT.crossVectors(TMP_FWD, UP).normalize();

    if (this._firstPerson) {
      this.camera.position.copy(TMP_PIVOT).addScaledVector(TMP_FWD, 0.12);
      TMP_TGT.set(TMP_PIVOT.x - sy * cp * 50, TMP_PIVOT.y - sp * 50, TMP_PIVOT.z - cy * cp * 50);
      this.camera.lookAt(TMP_TGT);
      return;
    }

    const reach = CAM_DIST + CAM_SIDE;
    const hit = this.physics.raycast(TMP_PIVOT, TMP_DIR, reach);
    let target = CAM_DIST;
    if (hit) target = Math.max(CAM_MIN_DIST, Math.min(CAM_DIST, hit.dist - CAM_SKIN));
    const k = target < this._camDist ? CAM_IN_K : CAM_OUT_K;
    this._camDist += (target - this._camDist) * (1 - Math.exp(-k * dt));
    this.camera.position.copy(TMP_PIVOT).addScaledVector(TMP_DIR, this._camDist).addScaledVector(TMP_RIGHT, CAM_SIDE);
    TMP_TGT.copy(TMP_PIVOT);
    TMP_TGT.y += CAM_LOOK_Y;
    this.camera.lookAt(TMP_TGT);
  }

  update(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    dt = Math.min(dt, MAX_DT);
    this._readLook();
    if (this.input.wasPressed('KeyV')) {
      this._firstPerson = !this._firstPerson;
      this.modelRoot.visible = !this._firstPerson;
    }
    const wish = TMP_WISH;
    const moving = this._readMove(wish);
    this._movement(dt, wish, moving);
    const preVy = this.velocity.y;
    const wasGrounded = this._grounded;
    const res = this.physics.moveCapsule(this.position, this.velocity, dt, CAPSULE_RADIUS, CAPSULE_HEIGHT);
    this._grounded = res.grounded;
    this._postPhysics(wasGrounded, preVy);
    this._footsteps(dt);
    this._facing(dt);
    this._animate(dt);
    this._camera(dt);
  }

  get yaw() {
    return this._yaw;
  }

  get headPos() {
    return new THREE.Vector3(this.position.x, this.position.y + 1.55, this.position.z);
  }

  get firstPerson() {
    return this._firstPerson;
  }

  get animState() {
    return this._current ? this._current.getClip().name : 'Idle';
  }

  get isGrounded() {
    return this._grounded;
  }

  get desiredFov() {
    const hs = Math.hypot(this.velocity.x, this.velocity.z);
    return this._grounded && hs > RUN_THRESHOLD ? FOV_SPRINT : FOV_BASE;
  }

  dispose() {
    if (this._mixer) {
      this._mixer.stopAllAction();
      if (this._inner) this._mixer.uncacheRoot(this._inner);
      this._mixer = null;
    }
    this.modelRoot.traverse((o) => {
      if (!o.isMesh) return;
      if (o.geometry) o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        for (const key in m) {
          const val = m[key];
          if (val && val.isTexture) val.dispose();
        }
        m.dispose();
      }
    });
    this.scene.remove(this.modelRoot);
    this._ready = false;
  }
}

function dampAngle(current, target, k, dt) {
  let d = target - current;
  d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return current + d * (1 - Math.exp(-k * dt));
}
