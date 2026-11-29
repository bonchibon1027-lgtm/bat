// 河原：川の流れ（波が動く）・石の河原・橋・遠くの山・草と葦
import * as THREE from 'three';
import { mat, box, cyl, ball, plane, skyDome, cloud, tree, addPitchingBase } from './common.js';

export function buildRiver(c) {
  const root = new THREE.Group();
  skyDome(root, c.sky[0], c.sky[1]);
  cloud(root, -110, 70, -230, 2.2);
  cloud(root, 60, 85, -260, 2.8);
  cloud(root, 170, 60, -200, 1.8);

  // 遠くの山（重ねた円錐）
  [[-160, -260, 120, 70], [-30, -280, 150, 90], [120, -270, 130, 80], [240, -250, 110, 60]].forEach(([x, z, r, h]) => {
    cyl(root, 0, r, h, c.mountain, x, h / 2, z, 6);
  });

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

  // 川底の石（川のふち）
  for (let i = 0; i < 60; i++) {
    const x = -120 + Math.random() * 240;
    const z = -26 + Math.random() * 10;
    const s = 0.4 + Math.random() * 1.2;
    const st = ball(root, s, c.stone, x, s * 0.3, z);
    st.scale.set(1.2, 0.6, 1);
  }
  // 手前の河原の石（ばら撒き）
  for (let i = 0; i < 90; i++) {
    const x = -40 + Math.random() * 80;
    const z = -8 + Math.random() * 14;
    const s = 0.15 + Math.random() * 0.25;
    const st = ball(root, s, c.stone, x, s * 0.4, z);
    st.scale.set(1, 0.6, 1.2);
  }

  // 橋（川を横切る）
  box(root, 280, 0.8, 8, c.bridge, 0, 6.5, -80);
  for (let x = -130; x <= 130; x += 10) {
    box(root, 0.4, 1.4, 0.4, c.bridge, x, 7.9, -83.8);
    box(root, 0.4, 1.4, 0.4, c.bridge, x, 7.9, -76.2);
  }
  box(root, 280, 0.25, 0.4, c.bridge, 0, 8.7, -83.8);
  box(root, 280, 0.25, 0.4, c.bridge, 0, 8.7, -76.2);
  [-120, -60, 0, 60, 120].forEach((x) => cyl(root, 0.9, 1.2, 6.5, '#78909C', x, 3.25, -80, 10));

  // 木・葦
  [[-70, -18, 1.4], [70, -22, 1.6], [-120, -40, 1.2], [130, -36, 1.3], [-160, -150, 2], [150, -160, 2.1]].forEach(([x, z, s]) => {
    tree(root, x, z, s, '#5D4037', '#558B2F');
  });
  for (let i = 0; i < 40; i++) {
    const x = -90 + Math.random() * 180;
    const z = -20 + Math.random() * 6;
    cyl(root, 0.02, 0.04, 1.6 + Math.random() * 0.8, c.reed, x, 0.8, z, 4);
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
