import * as THREE from 'three';

const SKIN = 0.001;
const MAX_STEP = 0.5;

export class PhysicsWorld {
  constructor() {
    this.boxes = [];
    this._tmpBox = new THREE.Box3();
  }

  addStaticBox(box3, tag = null) {
    const handle = {
      min: box3.min.clone(),
      max: box3.max.clone(),
      active: true,
      tag
    };
    this.boxes.push(handle);
    return handle;
  }

  setActive(handle, active) {
    if (handle) handle.active = active;
  }

  _overlapsXZ(min, max, px, pz, r) {
    return (
      min.x < px + r && max.x > px - r &&
      min.z < pz + r && max.z > pz - r
    );
  }

  _verticalOverlap(min, max, feetY, headY) {
    return min.y < headY - SKIN && max.y > feetY + SKIN;
  }

  moveCapsule(pos, vel, dt, radius = 0.34, height = 1.7) {
    const result = { grounded: false, hitCeiling: false, groundHandle: null };

    // --- X axis ---
    pos.x += vel.x * dt;
    for (const b of this.boxes) {
      if (!b.active) continue;
      if (!this._overlapsXZ(b.min, b.max, pos.x, pos.z, radius)) continue;
      if (!this._verticalOverlap(b.min, b.max, pos.y, pos.y + height)) continue;

      const stepUp = b.max.y - pos.y;
      if (stepUp > 0 && stepUp <= MAX_STEP && vel.y <= 0.1) {
        const oldY = pos.y;
        pos.y = b.max.y + SKIN;
        let free = true;
        for (const o of this.boxes) {
          if (!o.active || o === b) continue;
          if (this._overlapsXZ(o.min, o.max, pos.x, pos.z, radius) &&
              this._verticalOverlap(o.min, o.max, pos.y, pos.y + height)) {
            free = false;
            break;
          }
        }
        if (free) {
          result.grounded = true;
          result.groundHandle = b;
          continue;
        }
        pos.y = oldY;
      }

      const penLeft = pos.x + radius - b.min.x;
      const penRight = b.max.x - (pos.x - radius);
      if (penLeft < penRight) {
        pos.x -= penLeft + SKIN;
        if (vel.x > 0) vel.x = 0;
      } else {
        pos.x += penRight + SKIN;
        if (vel.x < 0) vel.x = 0;
      }
    }

    // --- Z axis ---
    pos.z += vel.z * dt;
    for (const b of this.boxes) {
      if (!b.active) continue;
      if (!this._overlapsXZ(b.min, b.max, pos.x, pos.z, radius)) continue;
      if (!this._verticalOverlap(b.min, b.max, pos.y, pos.y + height)) continue;

      const stepUp = b.max.y - pos.y;
      if (stepUp > 0 && stepUp <= MAX_STEP && vel.y <= 0.1) {
        const oldY = pos.y;
        pos.y = b.max.y + SKIN;
        let free = true;
        for (const o of this.boxes) {
          if (!o.active || o === b) continue;
          if (this._overlapsXZ(o.min, o.max, pos.x, pos.z, radius) &&
              this._verticalOverlap(o.min, o.max, pos.y, pos.y + height)) {
            free = false;
            break;
          }
        }
        if (free) {
          result.grounded = true;
          result.groundHandle = b;
          continue;
        }
        pos.y = oldY;
      }

      const penNear = pos.z + radius - b.min.z;
      const penFar = b.max.z - (pos.z - radius);
      if (penNear < penFar) {
        pos.z -= penNear + SKIN;
        if (vel.z > 0) vel.z = 0;
      } else {
        pos.z += penFar + SKIN;
        if (vel.z < 0) vel.z = 0;
      }
    }

    // --- Y axis ---
    pos.y += vel.y * dt;
    for (const b of this.boxes) {
      if (!b.active) continue;
      if (!this._overlapsXZ(b.min, b.max, pos.x, pos.z, radius)) continue;
      if (!this._verticalOverlap(b.min, b.max, pos.y, pos.y + height)) continue;

      const penDown = b.max.y - pos.y;
      const penUp = (pos.y + height) - b.min.y;
      if (vel.y <= 0 && penDown <= penUp + 0.01) {
        pos.y = b.max.y + SKIN;
        result.grounded = true;
        result.groundHandle = b;
        if (vel.y < 0) vel.y = 0;
      } else {
        pos.y = b.min.y - height - SKIN;
        result.hitCeiling = true;
        if (vel.y > 0) vel.y = 0;
      }
    }

    return result;
  }

  raycast(origin, dir, maxDist) {
    let bestT = maxDist;
    let bestNormal = null;
    let found = false;

    const invDir = new THREE.Vector3(
      1 / (dir.x || 1e-10),
      1 / (dir.y || 1e-10),
      1 / (dir.z || 1e-10)
    );

    for (const b of this.boxes) {
      if (!b.active) continue;

      let t1 = (b.min.x - origin.x) * invDir.x;
      let t2 = (b.max.x - origin.x) * invDir.x;
      let tmin = Math.min(t1, t2);
      let tmax = Math.max(t1, t2);
      let axisMin = 0;

      t1 = (b.min.y - origin.y) * invDir.y;
      t2 = (b.max.y - origin.y) * invDir.y;
      let tymin = Math.min(t1, t2);
      if (tymin > tmin) { tmin = tymin; axisMin = 1; }
      tmax = Math.min(tmax, Math.max(t1, t2));

      t1 = (b.min.z - origin.z) * invDir.z;
      t2 = (b.max.z - origin.z) * invDir.z;
      let tzmin = Math.min(t1, t2);
      if (tzmin > tmin) { tmin = tzmin; axisMin = 2; }
      tmax = Math.min(tmax, Math.max(t1, t2));

      if (tmax >= Math.max(tmin, 0) && tmin > 0.02 && tmin < bestT) {
        bestT = tmin;
        found = true;
        bestNormal = new THREE.Vector3();
        bestNormal.setComponent(axisMin, dir.getComponent(axisMin) > 0 ? -1 : 1);
      }
    }

    if (!found) return null;
    return {
      dist: bestT,
      point: origin.clone().addScaledVector(dir, bestT),
      normal: bestNormal
    };
  }

  hasLineOfSight(from, to) {
    const dir = to.clone().sub(from);
    const dist = dir.length();
    if (dist < 0.05) return true;
    dir.normalize();
    const hit = this.raycast(from, dir, dist);
    return !hit || hit.dist >= dist - 0.05;
  }
}
