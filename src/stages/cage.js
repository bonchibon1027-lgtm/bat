// バッセン：ネットで囲まれた屋内の打撃練習場（ゴムマット・ボールかご・ボールマシン風の機材）
import * as THREE from 'three';
import { mat, box, cyl, ball, plane, skyDome, canvasTexture, addPitchingBase, add } from './common.js';

const NET_HALF_W = 9;
const NET_BACK = -26;
const NET_FRONT = 6;
const NET_H = 9;

// 網目のテクスチャ（透明な背景に格子線）
const netTex = (color) => canvasTexture(128, 128, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  g.strokeStyle = color; g.lineWidth = 2;
  for (let i = 0; i <= 8; i++) {
    const p = (i / 8) * w;
    g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke();
    g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke();
  }
});

function netPanel(root, w, h, x, y, z, rotY, tex, repeatX, repeatY) {
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({
    map: tex, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, fog: false,
  }));
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  root.add(m);
  return m;
}

export function buildCage(c) {
  const root = new THREE.Group();
  skyDome(root, c.sky[0], c.sky[1], 300);

  // 床：灰色のコンクリート、その上に緑のゴムマット（投手・打者の位置）
  plane(root, 120, 120, c.ground, 0, 0, 0);
  box(root, NET_HALF_W * 2 - 1, 0.04, NET_FRONT - NET_BACK, c.mat, 0, 0.02, (NET_FRONT + NET_BACK) / 2);
  addPitchingBase(root, '#5B4632', '#3D2F22');

  // 天井と照明（発光する四角）
  plane(root, 120, 120, c.wall, 0, NET_H + 3, 0).rotation.x = Math.PI / 2;
  for (let x = -6; x <= 6; x += 3) {
    for (let z = -22; z <= 2; z += 4) {
      box(root, 0.5, 0.12, 2.4, '#9E9E9E', x, NET_H + 2.95, z);
      cyl(root, 0.06, 0.06, 2.2, c.light, x - 0.12, NET_H + 2.85, z, 8, { emissive: c.light, emissiveIntensity: 1.4 }).rotation.x = Math.PI / 2;
      cyl(root, 0.06, 0.06, 2.2, c.light, x + 0.12, NET_H + 2.85, z, 8, { emissive: c.light, emissiveIntensity: 1.4 }).rotation.x = Math.PI / 2;
    }
  }

  // 奥の壁と、ネットで囲われた区画
  box(root, 120, 14, 1, c.wall, 0, 7, -60);
  box(root, 120, 14, 1, c.wall, -60, 7, -10).rotation.y = Math.PI / 2;
  box(root, 120, 14, 1, c.wall, 60, 7, -10).rotation.y = Math.PI / 2;

  // 支柱（四隅と中間）
  const poles = [[-NET_HALF_W, NET_BACK], [NET_HALF_W, NET_BACK], [-NET_HALF_W, NET_FRONT], [NET_HALF_W, NET_FRONT], [-NET_HALF_W, -10], [NET_HALF_W, -10]];
  poles.forEach(([x, z]) => {
    cyl(root, 0.08, 0.08, NET_H, c.pole, x, NET_H / 2, z, 8);
  });
  // 天井の骨組み
  [NET_BACK, -10, NET_FRONT].forEach((z) => {
    cyl(root, 0.06, 0.06, NET_HALF_W * 2, c.pole, 0, NET_H, z, 6).rotation.z = Math.PI / 2;
  });
  [-NET_HALF_W, NET_HALF_W].forEach((x) => {
    cyl(root, 0.06, 0.06, NET_FRONT - NET_BACK, c.pole, x, NET_H, (NET_FRONT + NET_BACK) / 2, 6).rotation.x = Math.PI / 2;
  });

  // ネット（背面・側面・天井）
  const t = netTex(c.net);
  netPanel(root, NET_HALF_W * 2, NET_H, 0, NET_H / 2, NET_BACK, 0, t, 16, 8);
  netPanel(root, NET_FRONT - NET_BACK, NET_H, -NET_HALF_W, NET_H / 2, (NET_FRONT + NET_BACK) / 2, Math.PI / 2, netTex(c.net), 30, 9);
  netPanel(root, NET_FRONT - NET_BACK, NET_H, NET_HALF_W, NET_H / 2, (NET_FRONT + NET_BACK) / 2, -Math.PI / 2, netTex(c.net), 30, 9);
  netPanel(root, NET_HALF_W * 2, NET_FRONT - NET_BACK, 0, NET_H, (NET_FRONT + NET_BACK) / 2, 0, netTex(c.net), 16, 30).rotation.x = Math.PI / 2;

  // 投手の後ろの防球ネット（短い網）と、ボールかご
  netPanel(root, NET_HALF_W * 2, 4, 0, 2, NET_FRONT + 1, Math.PI, netTex(c.net), 8, 3);
  cyl(root, 0.7, 0.8, 1.1, '#78909C', -6.5, 0.55, 3.5, 16);
  for (let i = 0; i < 9; i++) ball(root, 0.12, '#FFFFFF', -6.5 + ((i % 3) - 1) * 0.22, 1.2, 3.5 + (Math.floor(i / 3) - 1) * 0.22);

  // 奥のネットに吊るした「ホームラン」の的
  const target = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#D32F2F'; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 28, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#D32F2F'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('ホーム', w / 2, h / 2 - 24); g.fillText('ラン', w / 2, h / 2 + 28);
  });
  add(root, new THREE.Mesh(new THREE.CircleGeometry(1.6, 40), mat('#FFFFFF', { map: target, emissive: '#FFFFFF', emissiveMap: target, emissiveIntensity: 0.3 })), 2.5, 6.2, NET_BACK + 0.15);
  [-0.8, 0.8].forEach((dx) => cyl(root, 0.01, 0.01, NET_H - 7.8, '#222222', 2.5 + dx, 8.4, NET_BACK + 0.15, 4));
  // 側面ネットの垂れ幕
  const banner = (text, bg) => canvasTexture(512, 96, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#FFFFFF'; g.font = 'bold 56px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2);
  });
  [['かっとばせ！', '#1565C0', -NET_HALF_W + 0.1, Math.PI / 2], ['ナイスバッティング', '#C62828', NET_HALF_W - 0.1, -Math.PI / 2]].forEach(([t, bg, x, ry]) => {
    add(root, new THREE.Mesh(new THREE.PlaneGeometry(8, 1.5), mat('#FFFFFF', { map: banner(t, bg) })), x, 6.5, -14).rotation.y = ry;
  });

  // 壁のポスター（色つきの板）
  const poster = canvasTexture(256, 128, (g, w, h) => {
    g.fillStyle = '#1565C0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#FFD54A'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center';
    g.fillText('BATTING', w / 2, h * 0.55);
  });
  add(root, new THREE.Mesh(new THREE.PlaneGeometry(10, 5), mat('#FFFFFF', { map: poster })), -30, 5, -59.4);
  add(root, new THREE.Mesh(new THREE.PlaneGeometry(10, 5), mat('#FFFFFF', { map: poster })), 30, 5, -59.4);

  // 機材の棚（壁際）
  box(root, 4, 2.2, 1, '#546E7A', -40, 1.1, -58);
  box(root, 4, 2.2, 1, '#546E7A', 40, 1.1, -58);

  return { root, update() {} };
}
