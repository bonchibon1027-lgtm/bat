// 球場：スタンド・照明塔・電光掲示板・ダグアウト・外野の広告パネル
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { mat, box, cyl, plane, skyDome, cloud, crowd, canvasTexture, add, addPitchingBase } from './common.js';

export function buildStadium(c) {
  const root = new THREE.Group();
  const fenceR = CONFIG.field.fenceRadius;
  skyDome(root, c.sky[0], c.sky[1]);
  cloud(root, -90, 80, -220, 2.5);
  cloud(root, 120, 95, -260, 3);

  // 芝と内野の土
  plane(root, 320, 320, c.ground, 0, 0, 0);
  const dirt = new THREE.Mesh(new THREE.CircleGeometry(28, 64), mat(c.infield));
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.y = CONFIG.scene.dirtLift;
  root.add(dirt);
  // 外野の刈り目（縞模様）
  for (let i = 0; i < 8; i++) {
    const z = -20 - i * 9;
    plane(root, 200, 4.5, i % 2 ? '#3E9B43' : '#2A7A30', 0, 0.005, z);
  }
  addPitchingBase(root, c.infield, '#B08D6B');

  // 外野フェンスと広告パネル
  const ad = canvasTexture(1024, 64, (g, w, h) => {
    const cols = ['#E53935', '#FDD835', '#1E88E5', '#FFFFFF', '#43A047'];
    for (let i = 0; i < 16; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(i * (w / 16), 0, w / 16, h); }
    g.fillStyle = '#102030'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('PLAY BALL  ·  SCORE  ·  FUN', w / 2, h / 2);
  });
  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(fenceR, fenceR, 3, 160, 1, true, Math.PI, Math.PI),
    mat(c.wall, { map: ad, side: THREE.DoubleSide }),
  );
  wall.position.y = 1.5;
  root.add(wall);

  // 観客席：段々に高くなる 4 段（後ろと左右）
  const seatCols = c.seat;
  for (let i = 0; i < 4; i++) {
    const y = 3 + i * 4.5;
    const z = -fenceR - 6 - i * 9;
    box(root, 260, 4.5, 9, c.stand, 0, y - 2.25, z);
    crowd(root, 260, seatCols, { x0: -125, x1: 125, z0: z - 4, z1: z + 4, y: y });
    box(root, 260, 4.5, 9, c.stand, -140 - i * 2, y - 2.25, -30, { }).rotation.y = Math.PI / 2;
    crowd(root, 90, seatCols, { x0: -144 - i * 2, x1: -136 - i * 2, z0: -75, z1: 15, y });
    box(root, 260, 4.5, 9, c.stand, 140 + i * 2, y - 2.25, -30).rotation.y = Math.PI / 2;
    crowd(root, 90, seatCols, { x0: 136 + i * 2, x1: 144 + i * 2, z0: -75, z1: 15, y });
  }
  // 屋根（後方の帯）
  box(root, 300, 1.2, 40, c.roof, 0, 26, -150);

  // 照明塔 4 本（上の板は発光）
  const lightMat = { emissive: '#FFF6D5', emissiveIntensity: 0.9 };
  [[-150, -150], [150, -150], [-150, 60], [150, 60]].forEach(([x, z]) => {
    cyl(root, 0.6, 0.9, 52, c.tower, x, 26, z, 12);
    box(root, 9, 5, 1.2, '#FFFDE7', x, 54, z, lightMat);
  });

  // 電光掲示板（中堅後方）
  const board = canvasTexture(512, 200, (g, w, h) => {
    g.fillStyle = '#0B0F14'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#FFD54A'; g.font = 'bold 64px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('0 - 0', w / 2, h * 0.35);
    g.fillStyle = '#7CFC00'; g.font = 'bold 30px monospace';
    g.fillText('B 0   S 0   O 0', w / 2, h * 0.75);
  });
  box(root, 34, 14, 1.5, '#263238', 0, 22, -fenceR - 2);
  add(root, new THREE.Mesh(new THREE.PlaneGeometry(30, 11), mat('#FFFFFF', { map: board, emissive: '#FFFFFF', emissiveMap: board, emissiveIntensity: 0.6 })), 0, 22, -fenceR - 0.5);

  // ダグアウト（一塁・三塁側）
  box(root, 18, 2.2, 4, c.dugout, -20, 1.1, -10);
  box(root, 18, 2.2, 4, c.dugout, 20, 1.1, -10);
  // ブルペン
  box(root, 10, 0.3, 3, '#5D4037', -58, 0.15, -30);
  box(root, 10, 0.3, 3, '#5D4037', 58, 0.15, -30);

  return { root, update() {} };
}
