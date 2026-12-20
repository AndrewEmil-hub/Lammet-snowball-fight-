import * as THREE from 'three';

export const GRAVITY = 15; // m/s² — a bit stronger than real for snappier arcs
export const BALL_RADIUS = 0.13;

/**
 * Solve the launch angle that hits `to` from `from` at a fixed speed.
 * Returns { yaw, pitch } (radians) or null if out of range.
 * yaw: rotation around Y where 0 looks down -Z. pitch: elevation above horizon.
 */
export function solveLaunch(from, to, speed, high = false) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const dy = to.y - from.y;
  const d = Math.hypot(dx, dz);
  const v2 = speed * speed;
  const disc = v2 * v2 - GRAVITY * (GRAVITY * d * d + 2 * dy * v2);
  const yaw = Math.atan2(-dx, -dz);
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const tan = (v2 + (high ? root : -root)) / (GRAVITY * Math.max(d, 0.001));
  return { yaw, pitch: Math.atan(tan) };
}

/** Velocity vector from yaw/pitch/speed. */
export function launchVelocity(yaw, pitch, speed, out = new THREE.Vector3()) {
  const c = Math.cos(pitch);
  return out.set(-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c).multiplyScalar(speed);
}

/** Flight time to cover horizontal distance d at given pitch & speed. */
export function flightTime(d, pitch, speed) {
  return d / Math.max(speed * Math.cos(pitch), 0.001);
}

const _p = new THREE.Vector3();
const _v = new THREE.Vector3();
/**
 * Simulate an arc for preview. Fills `points` (array of Vector3, reused) and
 * returns { count, hit: Vector3|null }.
 */
export function simulateArc(pos, vel, world, points, step = 0.035) {
  _p.copy(pos);
  _v.copy(vel);
  let count = 0;
  for (let i = 0; i < points.length; i++) {
    points[i].copy(_p);
    count++;
    _v.y -= GRAVITY * step;
    _p.addScaledVector(_v, step);
    if (_p.y <= world.groundHeight(_p.x, _p.z) || world.pointHitsSolid(_p, BALL_RADIUS)) {
      if (i + 1 < points.length) {
        points[i + 1].copy(_p);
        count++;
      }
      return { count, hit: _p };
    }
  }
  return { count, hit: null };
}
