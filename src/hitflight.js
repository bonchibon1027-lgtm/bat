// 打球の見た目の物理（純粋関数。DOM と three は使わない）
import { CONFIG } from './config.js';

const F = CONFIG.field;
const A = CONFIG.hitAngle;
const H = CONFIG.hitFlight;
const P = CONFIG.hitPhys;
const RAD = Math.PI / 180;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// 初速・打ち出し角・水平角 φ（0 がセンター、負がレフト側）
export function launchParams(rank, dt, dy) {
  if (rank === 'FOUL') {
    const k = clamp(Math.abs(dt) / CONFIG.timing.swingWindowSec, 0, 1);
    const mag = A.foulMin + (A.foulMax - A.foulMin) * k;
    return { ...H.FOUL, phi: Math.sign(dt) * mag };
  }
  const key = rank === 'C' ? (dy >= 0 ? 'C_GROUND' : 'C_FLY') : rank;
  return { ...H[key], phi: clamp((dt / A.perSec) * A.deg, -A.max, A.max) };
}

// 打球を作る。start は接触時の球の位置 {x, y, z}
export function createFlight(rank, dt, dy, start, override = null) {
  const { v, theta, phi } = override ?? launchParams(rank, dt, dy);
  const th = theta * RAD;
  const ph = phi * RAD;
  const p = { ...start };
  const vel = {
    x: v * Math.cos(th) * Math.sin(ph),
    y: v * Math.sin(th),
    z: -v * Math.cos(th) * Math.cos(ph),
  };
  const r = F.ballRadius;
  let elapsed = 0;
  let done = false;
  let landing = null;

  function sub(h) {
    elapsed += h;
    if (elapsed >= P.maxSec) { done = true; return; }
    vel.y -= F.gravity * h;
    p.x += vel.x * h;
    p.y += vel.y * h;
    p.z += vel.z * h;
    if (p.y <= r) {
      if (!landing) landing = { x: p.x, z: p.z, t: elapsed };
      p.y = r;
      if (vel.y < 0) {
        if (-vel.y < P.settleVy) {
          vel.y = 0;
        } else {
          vel.y = -vel.y * F.bounceY;
          vel.x *= F.bounceXZ;
          vel.z *= F.bounceXZ;
        }
      }
    }
    if (p.y === r && vel.y === 0) {
      const k = Math.exp(-P.rollPerSec * h);
      vel.x *= k;
      vel.z *= k;
      if (Math.hypot(vel.x, vel.z) < P.stopSpeed) done = true;
    }
  }

  return {
    step(dt) {
      let left = dt;
      while (left > 0 && !done) {
        const h = Math.min(left, P.substepSec);
        sub(h);
        left -= h;
      }
    },
    pos: () => ({ ...p }),
    done: () => done,
    landing: () => landing,
  };
}
