// ホームランの花火（加算合成の点群。色は寿命に合わせて暗くなる）
import * as THREE from 'three';
import { CONFIG } from './config.js';

const H = CONFIG.homeRun;
const G = CONFIG.field.gravity;
const MAX = 800;
const COLORS = ['#FFD54A', '#FF5252', '#40C4FF', '#69F0AE', '#FFFFFF', '#E040FB'];

// opts: size（粒の大きさ）/ speed（勢いの倍率）/ sec（粒が消えるまで）。花火と火花で使い分ける
// 丸くぼかした光の粒（四角い点にならないように）
let dotTex = null;
function softDot() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.7)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}

export function createFx(scene, opts = {}) {
  const size = opts.size ?? 0.9;
  const speedScale = opts.speed ?? 1;
  const lifeSec = opts.sec ?? H.fxSec;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(MAX * 3);
  const col = new Float32Array(MAX * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size, map: softDot(), alphaTest: 0.01, vertexColors: true, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  const vel = new Float32Array(MAX * 3);
  const life = new Float32Array(MAX);
  const tint = new Float32Array(MAX * 3);
  const c = new THREE.Color();
  let next = 0;

  // center の位置で花火を打ち上げる（count 粒）
  function burst(center, color, count = H.burstCount) {
    c.set(color);
    for (let i = 0; i < count; i++) {
      const id = next;
      next = (next + 1) % MAX;
      const u = Math.random() * 2 - 1;
      const a = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const speed = (6 + Math.random() * 8) * speedScale;
      pos.set([center.x, center.y, center.z], id * 3);
      vel[id * 3] = s * Math.cos(a) * speed;
      vel[id * 3 + 1] = u * speed;
      vel[id * 3 + 2] = s * Math.sin(a) * speed;
      tint[id * 3] = c.r; tint[id * 3 + 1] = c.g; tint[id * 3 + 2] = c.b;
      life[id] = lifeSec * (0.6 + Math.random() * 0.4);
    }
  }

  function update(dt) {
    for (let i = 0; i < MAX; i++) {
      if (life[i] <= 0) {
        col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0;
        continue;
      }
      life[i] -= dt;
      vel[i * 3 + 1] -= G * 0.15 * dt;
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      const k = Math.max(0, life[i] / lifeSec);
      col[i * 3] = tint[i * 3] * k;
      col[i * 3 + 1] = tint[i * 3 + 1] * k;
      col[i * 3 + 2] = tint[i * 3 + 2] * k;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  }

  function clear() {
    life.fill(0);
    col.fill(0);
    geo.attributes.color.needsUpdate = true;
  }

  return { burst, update, clear, colors: COLORS };
}
