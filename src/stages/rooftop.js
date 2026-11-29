// 都会のビルの屋上：コンクリートの床・手すり・給水タンク・室外機・配管・夕焼けのビル群
import * as THREE from 'three';
import { mat, box, cyl, ball, plane, skyDome, cloud, addPitchingBase, add, canvasTexture } from './common.js';

// ビルの窓（灯りのついた窓をランダムに）
const windowTex = (lit, base) => canvasTexture(128, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let y = 10; y < h - 10; y += 22) {
    for (let x = 10; x < w - 10; x += 20) {
      g.fillStyle = Math.random() < 0.35 ? lit : '#22303C';
      g.fillRect(x, y, 10, 12);
    }
  }
});

export function buildRooftop(c) {
  const root = new THREE.Group();
  skyDome(root, c.sky[0], c.sky[1]);
  cloud(root, -80, 75, -250, 2.2);
  cloud(root, 120, 90, -270, 2.6);

  // 夕日
  ball(root, 14, c.sun, 60, 26, -260, { emissive: c.sun, emissiveIntensity: 1.1 });

  // 街のビル群（遠く・中距離）
  const rows = [
    { z: -230, n: 26, hMin: 40, hMax: 120, spread: 300 },
    { z: -150, n: 16, hMin: 20, hMax: 60, spread: 200 },
    { z: -95, n: 9, hMin: 14, hMax: 34, spread: 130 },
  ];
  rows.forEach((r, ri) => {
    const tex = windowTex(c.windowLit, ri === 0 ? '#4A5A6C' : c.building);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    for (let i = 0; i < r.n; i++) {
      const x = -r.spread / 2 + (i / (r.n - 1)) * r.spread + (Math.sin(i * 7.1) * 6);
      const h = r.hMin + ((i * 53) % 100) / 100 * (r.hMax - r.hMin);
      const w = 12 + ((i * 17) % 10);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.9), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
      m.material.map.repeat.set(Math.max(1, Math.round(w / 6)), Math.max(1, Math.round(h / 10)));
      m.position.set(x, h / 2, r.z);
      root.add(m);
      // ビルの上：屋上の縁・塔屋・アンテナ
      box(root, w + 0.6, 0.8, w * 0.9 + 0.6, '#263238', x, h + 0.4, r.z);
      if (i % 3 === 0) box(root, w * 0.35, 3.2, w * 0.3, '#37474F', x - w * 0.15, h + 1.6, r.z);
      if (i % 4 === 1) cyl(root, 0.12, 0.12, 7, '#90A4AE', x + w * 0.25, h + 3.5, r.z, 6);
    }
  });

  // 屋上の床（コンクリートの目地）
  plane(root, 200, 200, c.floor, 0, 0, 0);
  const grid = canvasTexture(64, 64, (g, w, h) => {
    g.fillStyle = c.floor; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#7A7A7A'; g.lineWidth = 2;
    g.strokeRect(0, 0, w, h);
  });
  grid.wrapS = grid.wrapT = THREE.RepeatWrapping;
  grid.repeat.set(40, 40);
  const floor = plane(root, 200, 200, '#FFFFFF', 0, 0.005, 0, { map: grid });
  floor.material.map = grid;
  addPitchingBase(root, '#7E7E7E', c.pad);

  // 手すり（屋上の縁。手前と左右）
  const railLen = 120;
  box(root, railLen, 1.1, 0.08, c.railing, 0, 0.55, -58);
  box(root, railLen, 1.1, 0.08, c.railing, 0, 0.55, 14);
  box(root, 0.08, 1.1, 72, c.railing, -60, 0.55, -22);
  box(root, 0.08, 1.1, 72, c.railing, 60, 0.55, -22);

  // 給水タンク（左奥）
  const tank = new THREE.Group();
  cyl(tank, 3.2, 3.2, 5, c.tank, 0, 2.5 + 2.2, 0, 20);
  cyl(tank, 0.05, 3.2, 1.5, c.tank, 0, 7.5 + 0.7, 0, 20);
  [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]].forEach(([x, z]) => {
    cyl(tank, 0.12, 0.12, 4.6, '#455A64', x, 2.2, z, 6);
  });
  tank.position.set(-16, 0, -48);
  root.add(tank);

  // 室外機（右側に並ぶ）
  for (let i = 0; i < 6; i++) {
    box(root, 2.4, 1.6, 1.4, '#B0BEC5', 11 + (i % 3) * 2.8, 0.8, -30 - Math.floor(i / 3) * 2);
    box(root, 2.2, 0.1, 1.2, '#78909C', 11 + (i % 3) * 2.8, 1.65, -30 - Math.floor(i / 3) * 2);
  }
  // 配管
  box(root, 0.3, 0.3, 26, '#546E7A', 30, 0.8, -20);
  cyl(root, 0.15, 0.15, 3, '#546E7A', 30, 1.6, -33, 8).rotation.z = Math.PI / 2;

  // アンテナと点滅灯
  cyl(root, 0.05, 0.05, 12, '#263238', 40, 6, -70, 6);
  const beacon = ball(root, 0.3, '#FF1744', 40, 12.2, -70, { emissive: '#FF1744', emissiveIntensity: 1.5 });

  return {
    root,
    update(t) {
      beacon.material.emissiveIntensity = 0.4 + (Math.sin(t * 3) > 0 ? 1.4 : 0);
    },
  };
}
