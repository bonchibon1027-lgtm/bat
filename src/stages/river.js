// 河原：川の流れ（波が動く）・石の河原・橋・遠くの山・草と葦
import * as THREE from 'three';
import { mat, box, cyl, ball, plane, skyDome, cloud, tree, addPitchingBase } from './common.js';
import { createRng } from '../rng.js';

export function buildRiver(c) {
  const root = new THREE.Group();
  skyDome(root, c.sky[0], c.sky[1]);
  cloud(root, -110, 70, -230, 2.2);
  cloud(root, 60, 85, -260, 2.8);
  cloud(root, 170, 60, -200, 1.8);

  // 遠くの山：尾根に凹凸をつけた山並みを 2 列（奥ほど青く霞ませる。霧は使わない）
  const ridge = (z, base, color, peaks, seed) => {
    const shape = new THREE.Shape();
    shape.moveTo(-320, 0);
    for (let i = 0; i <= 64; i++) {
      const x = -320 + (i / 64) * 640;
      const y = base + Math.sin(i * 0.37 + seed) * peaks * 0.5 + Math.sin(i * 0.11 + seed * 2) * peaks + Math.abs(Math.sin(i * 0.9 + seed)) * peaks * 0.25;
      shape.lineTo(x, Math.max(4, y));
    }
    shape.lineTo(320, 0);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false }));
    m.position.set(0, 0, z);
    root.add(m);
  };
  ridge(-300, 55, '#9DB7C9', 30, 1.3);
  ridge(-240, 30, c.mountain, 20, 4.1);

  // 河原の草地（手前）と、川の向こう岸
  plane(root, 260, 110, c.grass, 0, 0, -10);
  plane(root, 260, 60, c.bank, 0, 0, -150);

  // 川：波を動かす平面（update で頂点を揺らす）
  const waterGeo = new THREE.PlaneGeometry(300, 60, 60, 12);
  waterGeo.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(waterGeo, mat(c.water, { roughness: 0.25, metalness: 0.1 }));
  water.position.set(0, -0.15, -80);
  root.add(water);
  const basePos = waterGeo.attributes.position.array.slice();

  // 石（毎回同じ配置になるようシード付き乱数）。投手の後ろと画面手前の中央は空ける
  const rnd = createRng(7);
  for (let i = 0; i < 60; i++) {
    const x = (rnd() < 0.5 ? -1 : 1) * (9 + rnd() * 110);
    const z = -27 + rnd() * 8;
    const sz = 0.35 + rnd() * 0.55;
    ball(root, sz, c.stone, x, sz * 0.3, z).scale.set(1.2, 0.6, 1);
  }
  for (let i = 0; i < 80; i++) {
    const x = (rnd() < 0.5 ? -1 : 1) * (4 + rnd() * 36);
    const z = -12 + rnd() * 10;
    const sz = 0.08 + rnd() * 0.16;
    ball(root, sz, c.stone, x, sz * 0.4, z).scale.set(1, 0.6, 1.2);
  }

  // 橋（川を横切る）
  box(root, 280, 0.8, 8, c.bridge, 0, 6.5, -80);
  for (let x = -130; x <= 130; x += 10) {
    box(root, 0.4, 1.4, 0.4, c.bridge, x, 7.9, -83.8);
    box(root, 0.4, 1.4, 0.4, c.bridge, x, 7.9, -76.2);
  }
  box(root, 280, 0.25, 0.4, c.bridge, 0, 8.7, -83.8);
  box(root, 280, 0.25, 0.4, c.bridge, 0, 8.7, -76.2);
  [-150, -90, -30, 30, 90, 150].forEach((x) => cyl(root, 0.9, 1.2, 6.5, '#78909C', x, 3.25, -80, 10));

  // 木・葦
  [[-70, -18, 1.4], [70, -22, 1.6], [-120, -40, 1.2], [130, -36, 1.3], [-160, -150, 2], [150, -160, 2.1]].forEach(([x, z, s]) => {
    tree(root, x, z, s, '#5D4037', '#558B2F');
  });
  // 葦の茂み（細い葉を束ねて、先に穂をつける）。投手の後ろ（中央）は空けておく
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const cx = side * (8 + Math.random() * 70);
    const cz = -19 - Math.random() * 6;
    for (let j = 0; j < 7; j++) {
      const h = 1.4 + Math.random() * 1.0;
      const blade = cyl(root, 0.005, 0.035, h, c.reed, cx + (Math.random() - 0.5) * 1.2, h / 2, cz + (Math.random() - 0.5) * 1.2, 4);
      blade.rotation.set((Math.random() - 0.5) * 0.35, 0, (Math.random() - 0.5) * 0.35);
      if (j % 2 === 0) ball(blade, 0.07, '#C8B27A', 0, h / 2, 0).scale.set(0.6, 2.2, 0.6);
    }
  }

  // 河原の地面に広がる乾いた土
  plane(root, 60, 16, c.dirt, 0, 0.01, 4);
  addPitchingBase(root, c.dirt, '#A89070');

  // 水面の波：x 方向の進みで頂点の高さを変える
  const pos = waterGeo.attributes.position;
  function update(t) {
    for (let i = 0; i < pos.count; i++) {
      const x = basePos[i * 3];
      const z = basePos[i * 3 + 2];
      pos.setY(i, Math.sin(x * 0.12 + t * 1.4) * 0.05 + Math.sin(z * 0.4 + t * 2.2) * 0.03);
    }
    pos.needsUpdate = true;
    water.geometry.computeVertexNormals();
  }
  return { root, update };
}
