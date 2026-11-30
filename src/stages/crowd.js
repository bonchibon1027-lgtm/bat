// 観客席の人々（InstancedMesh）。当たりに合わせて、ちょっとずつずれて跳ねる
import * as THREE from 'three';
import { mat } from './common.js';

const COUNT = 2400;
const SHIRTS = ['#E53935', '#FFFFFF', '#1E88E5', '#FDD835', '#212121', '#FB8C00', '#43A047', '#F06292'];
const JUMP_SEC = 0.5;   // 1 回の跳ねの長さ
const JUMP_HEIGHT = 0.9; // 跳ねる高さ（m、level 1 のとき）
const SPREAD_SEC = 0.3;  // 人によって跳ねはじめがずれる幅

// tiers: [{ r, y }]（段の半径と高さ）/ a0, len: 席の角度の範囲
export function buildCrowd(root, tiers, a0, len) {
  const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.22, 0.85, 5), mat('#FFFFFF'), COUNT);
  const base = new Float32Array(COUNT * 3);
  const yaw = new Float32Array(COUNT);
  const off = new Float32Array(COUNT);
  const power = new Float32Array(COUNT);
  const col = new THREE.Color();
  for (let i = 0; i < COUNT; i++) {
    const t = tiers[i % tiers.length];
    const th = a0 + Math.random() * len;
    const r = t.r + 0.8 + Math.random() * 3.6;
    base.set([Math.sin(th) * r, t.y + 0.45, Math.cos(th) * r], i * 3);
    yaw[i] = th + Math.PI;
    off[i] = Math.random() * SPREAD_SEC;
    power[i] = 0.6 + Math.random() * 0.4;
    im.setColorAt(i, col.set(SHIRTS[Math.floor(Math.random() * SHIRTS.length)]));
  }
  root.add(im);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  function write(i, lift) {
    q.setFromAxisAngle(up, yaw[i]);
    pos.set(base[i * 3], base[i * 3 + 1] + lift, base[i * 3 + 2]);
    m4.compose(pos, q, one);
    im.setMatrixAt(i, m4);
  }
  for (let i = 0; i < COUNT; i++) write(i, 0);

  let pending = null; // { level, repeat }
  let jump = null;    // { t0, level, repeat }
  return {
    // level: 0〜1（跳ねる強さ）/ repeat: 何回跳ねるか
    react(level, repeat = 1) { pending = { level, repeat }; },
    update(t) {
      if (pending) { jump = { t0: t, ...pending }; pending = null; }
      if (!jump) return;
      const total = JUMP_SEC * jump.repeat + SPREAD_SEC;
      const done = t - jump.t0 > total;
      for (let i = 0; i < COUNT; i++) {
        const tt = t - jump.t0 - off[i];
        const phase = tt > 0 ? (tt % JUMP_SEC) / JUMP_SEC : 0;
        const active = !done && tt > 0 && tt < JUMP_SEC * jump.repeat;
        write(i, active ? Math.sin(phase * Math.PI) * JUMP_HEIGHT * jump.level * power[i] : 0);
      }
      im.instanceMatrix.needsUpdate = true;
      if (done) jump = null;
    },
  };
}
