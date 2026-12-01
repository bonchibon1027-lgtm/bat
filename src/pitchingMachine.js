// バッセンのピッチングマシン：台車・支柱・車輪が回る発射部・ボールのホッパー。投手の代わりに立つ
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { MACHINE as M } from './config/machine.js';

const C = M.colors;
const std = (color, rough = 0.6, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
};

export function createPitchingMachine(scene) {
  const [, relY, relZ] = CONFIG.field.releasePoint;
  const root = new THREE.Group();
  root.position.set(CONFIG.pitcher.pos[0], CONFIG.pitcher.pos[1], relZ - M.headD / 2); // 口の前面が放つ位置
  scene.add(root);
  const headY = relY - CONFIG.pitcher.pos[1];

  // 台車（本体＋4 つの車輪）と、前後に伸びる脚
  add(root, new THREE.BoxGeometry(M.baseW, M.baseH, M.depth + 0.4), std(C.dark, 0.7, 0.3), 0, M.wheelR + M.baseH / 2, 0);
  [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => {
    const w = add(root, new THREE.CylinderGeometry(M.wheelR, M.wheelR, 0.08, 16), std(C.rubber, 0.9), sx * (M.baseW / 2 + 0.02), M.wheelR, sz * 0.4);
    w.rotation.z = Math.PI / 2;
  }));
  // 支柱（青）と、黄色い帯
  const towerH = headY - M.baseH - M.wheelR - M.headH / 2;
  add(root, new THREE.BoxGeometry(M.towerW, towerH, M.towerW), std(C.body, 0.5, 0.2), 0, M.wheelR + M.baseH + towerH / 2, 0);
  add(root, new THREE.BoxGeometry(M.towerW + 0.02, 0.1, M.towerW + 0.02), std(C.trim, 0.5), 0, M.wheelR + M.baseH + 0.4, 0);

  // 発射部（動く）：本体・口の輪・両側の車輪（回る）・ランプ・ホッパー
  const head = new THREE.Group();
  head.position.set(0, headY, 0);
  root.add(head);
  add(head, new THREE.BoxGeometry(M.headW, M.headH, M.headD), std(C.body, 0.45, 0.25));
  add(head, new THREE.TorusGeometry(M.mouthR, 0.025, 10, 24), std(C.trim, 0.4), 0, 0, M.headD / 2 + 0.005);
  add(head, new THREE.CircleGeometry(M.mouthR, 20), std('#000000', 1), 0, 0, M.headD / 2 + 0.003);
  const wheels = [-1, 1].map((sx) => {
    const g = new THREE.Group();
    g.position.set(sx * (M.headW / 2 + 0.05), 0, M.headD / 2 - 0.2);
    head.add(g);
    const disc = add(g, new THREE.CylinderGeometry(M.flyR, M.flyR, M.flyW, 20), std(C.rubber, 0.85));
    disc.rotation.z = Math.PI / 2;
    for (let i = 0; i < 3; i++) { // 回っているのが見える、黄色のスポーク
      const sp = add(g, new THREE.BoxGeometry(M.flyW + 0.01, 0.04, M.flyR * 1.7), std(C.trim, 0.5));
      sp.rotation.x = (i * Math.PI) / 3;
    }
    return g;
  });
  const lampMat = std('#4A0A14', 0.4);
  lampMat.emissive = new THREE.Color(C.lamp);
  lampMat.emissiveIntensity = 0;
  add(head, new THREE.SphereGeometry(0.045, 12, 8), lampMat, 0, M.headH / 2 + 0.01, M.headD / 2 - 0.12);
  // ホッパー（漏斗）とボール
  add(head, new THREE.CylinderGeometry(M.hopperR, M.hopperR * 0.45, M.hopperH, 20, 1, true), new THREE.MeshStandardMaterial({ color: C.trim, roughness: 0.5, side: THREE.DoubleSide }), 0, M.headH / 2 + M.hopperH / 2, -0.1);
  const ballMat = std(C.ball, 0.5);
  [[0, 0], [0.12, 0.08], [-0.1, 0.1], [0.04, -0.12], [-0.13, -0.05]].forEach(([x, z]) => add(head, new THREE.SphereGeometry(CONFIG.field.ballRadius, 12, 8), ballMat, x, M.headH / 2 + M.hopperH - 0.02, -0.1 + z));

  let spin = 0; // 車輪の回転の速さ（0〜1）
  const clamp01 = (v) => Math.min(1, Math.max(0, v));

  // phase: 'SET' | 'WINDUP' | 'PITCH' | 'HIT' | 'END' ／ progress: 0〜1 ／ dt: 前フレームからの秒
  function pose(phase, progress = 0, dt = 0) {
    const p = clamp01(progress);
    let target = 0;
    let recoil = 0;
    if (phase === 'WINDUP') target = p;
    else if (phase === 'PITCH') { target = 1 - p * 0.6; recoil = Math.max(0, 1 - p / M.recoilFrac); }
    else if (phase === 'HIT' || phase === 'END') target = 0.25;
    spin += (target - spin) * Math.min(1, dt * 8);
    wheels.forEach((g, i) => { g.rotation.x += (i === 0 ? 1 : -1) * spin * M.spinMax * dt; });
    lampMat.emissiveIntensity = phase === 'WINDUP' || phase === 'PITCH' ? 0.4 + 0.6 * p : 0;
    head.position.z = -M.recoil * recoil;
    head.position.x = phase === 'WINDUP' ? Math.sin(p * 60) * M.shakeAmp * p : 0;
  }
  pose('SET', 0, 0);
  return { pose, group: root };
}
