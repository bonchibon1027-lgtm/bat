// 公園：芝生・小道・木々・ベンチ・すべり台とぶらんこ・砂場・池・街灯・遠くのビル
import * as THREE from 'three';
import { mat, box, cyl, ball, plane, skyDome, cloud, tree, addPitchingBase, add, canvasTexture } from './common.js';

export function buildPark(c) {
  const root = new THREE.Group();
  skyDome(root, c.sky[0], c.sky[1]);
  cloud(root, -100, 70, -240, 2.4);
  cloud(root, 140, 80, -230, 2.0);

  // 遠くの街並み（ビルの影）
  const far = [[-140, 26, -230], [-110, 40, -240], [-80, 22, -225], [100, 34, -235], [130, 48, -245], [160, 25, -230]];
  far.forEach(([x, h, z]) => box(root, 18, h, 16, '#6D7E8C', x, h / 2, z));

  // 芝生と小道（十字）
  plane(root, 320, 320, c.grass, 0, 0, 0);
  plane(root, 6, 200, c.path, 0, 0.01, -60);
  plane(root, 200, 5, c.path, 0, 0.01, -70);
  plane(root, 5, 120, c.path, -55, 0.01, -40).rotation.z = 0.3;
  addPitchingBase(root, '#B8A17F', '#A08B6B');

  // 外周の柵（金網の風）
  const mesh = canvasTexture(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = c.fence; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke();
  });
  const mt = mesh; mt.wrapS = mt.wrapT = THREE.RepeatWrapping;
  const fenceMat = new THREE.MeshBasicMaterial({ map: mt, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const fencePlane = new THREE.Mesh(new THREE.CylinderGeometry(92, 92, 2.4, 128, 1, true, Math.PI, Math.PI), fenceMat);
  fencePlane.position.y = 1.2;
  root.add(fencePlane);

  // 木（外周・点在）
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = 70 + ((i * 37) % 20);
    tree(root, Math.cos(a) * r, Math.sin(a) * r - 30, 1.3 + (i % 3) * 0.2, c.trunk, c.tree);
  }

  // ベンチ（小道の脇）
  [[-9, -30], [9, -30], [-11, -48, 0.4], [11, -48, 0.4]].forEach(([x, z, rot = 0]) => {
    // 板を並べた座面と背もたれ、鋳物の脚とひじ掛け
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) box(g, 3.6, 0.06, 0.16, c.bench, 0, 0.88, -0.3 + i * 0.2);
    for (let i = 0; i < 3; i++) box(g, 3.6, 0.14, 0.05, c.bench, 0, 1.15 + i * 0.2, -0.5).rotation.x = -0.15;
    [-1.6, 1.6].forEach((lx) => {
      box(g, 0.08, 0.86, 0.08, '#263238', lx, 0.43, 0.3);
      box(g, 0.08, 1.6, 0.08, '#263238', lx, 0.8, -0.48).rotation.x = -0.15;
      box(g, 0.08, 0.06, 0.9, '#263238', lx, 1.12, -0.05);
      box(g, 0.08, 0.06, 0.8, '#263238', lx, 0.84, -0.05);
    });
    g.position.set(x, 0, z);
    g.rotation.y = rot * Math.PI;
    root.add(g);
  });

  // すべり台（左奥）
  const play = new THREE.Group();
  box(play, 0.2, 2.6, 0.2, '#546E7A', -1.0, 1.3, 0);
  box(play, 0.2, 2.6, 0.2, '#546E7A', 1.0, 1.3, 0);
  box(play, 2.4, 0.15, 1.2, c.slide, 0, 2.6, 0.1);
  const slide = box(play, 0.9, 0.12, 3.4, c.slide, 0, 1.1, 2.1);
  slide.rotation.x = -0.45;
  play.position.set(-19, 0, -58);
  play.rotation.y = 0.5;
  root.add(play);

  // ぶらんこ（右奥）
  const sw = new THREE.Group();
  [[-2.2, 0], [2.2, 0]].forEach(([x]) => {
    cyl(sw, 0.07, 0.07, 3.4, '#90A4AE', x, 1.7, -1.4, 6).rotation.z = 0.12 * Math.sign(x);
  });
  cyl(sw, 0.08, 0.08, 4.8, '#90A4AE', 0, 3.4, -1.4, 6).rotation.z = Math.PI / 2;
  [-0.6, 0.6].forEach((x) => {
    cyl(sw, 0.03, 0.03, 1.9, '#37474F', x, 2.4, -1.4, 4);
    box(sw, 0.9, 0.1, 0.4, '#E65100', x, 1.4, -1.4);
  });
  sw.position.set(17, 0, -62);
  root.add(sw);

  // 花壇と近くの木（縦画面でも映る範囲）
  [[-6, -18], [6, -18]].forEach(([x, z]) => {
    box(root, 4, 0.2, 1.2, '#5D4037', x, 0.1, z);
    for (let i = 0; i < 9; i++) ball(root, 0.2, ['#E91E63', '#FFEB3B', '#FFFFFF'][i % 3], x - 1.6 + (i % 5) * 0.8, 0.4, z + (i < 5 ? -0.2 : 0.2));
  });
  tree(root, -14, -22, 1.5, c.trunk, c.tree);
  tree(root, 15, -24, 1.6, c.trunk, c.tree);
  tree(root, -4, -104, 2.2, c.trunk, c.tree);
  tree(root, 9, -96, 2.0, c.trunk, c.tree);

  // 砂場
  box(root, 10, 0.25, 8, '#8D6E63', -26, 0.12, -40);
  box(root, 8.4, 0.3, 6.4, c.sand, -26, 0.15, -40);

  // 池と蓮の葉
  cyl(root, 7, 7, 0.12, c.pond, 24, 0.06, -70, 40);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.25;
    cyl(root, 0.9, 0.9, 0.04, '#66BB6A', 24 + Math.cos(a) * 3.5, 0.14, -70 + Math.sin(a) * 3, 16);
  }

  // 街灯
  [[-13, -26], [13, -26], [-30, -6], [30, -6]].forEach(([x, z]) => {
    cyl(root, 0.12, 0.18, 7, '#37474F', x, 3.5, z, 8);
    ball(root, 0.5, '#FFF8E1', x, 7.3, z, { emissive: '#FFF8E1', emissiveIntensity: 0.8 });
  });

  // 夕方の太陽（低い位置）
  ball(root, 9, '#FFE0A0', -120, 22, -260, { emissive: '#FFE0A0', emissiveIntensity: 1 });

  return { root, update() {} };
}
