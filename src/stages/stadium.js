// 球場：扇形のグラウンド・ベースとライン・曲面の 2 層スタンドと観客・屋根・ポール・照明塔・電光掲示板
// 角度は本塁を中心に測る（three の円柱と同じく x = r·sinθ, z = r·cosθ。センター方向が θ = π）
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { mat, box, cyl, plane, skyDome, cloud, canvasTexture, add, addPitchingBase } from './common.js';

const FENCE = CONFIG.field.fenceRadius;
const FAIR0 = Math.PI * 0.75;   // 右翼ポール側（三塁側から見て）
const FAIR = Math.PI * 0.5;     // フェアゾーンの開き（90°）
const BASE = 27.43;             // 塁間
const LIFT = CONFIG.scene.dirtLift;

// 本塁を中心にした扇形（地面に寝かせる）。円の角度 a は x = cos a, −z = sin a
function sector(root, r0, r1, color, y, a0 = Math.PI / 4, len = Math.PI / 2) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 96, 1, a0, len), mat(color, { side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  root.add(m);
  return m;
}

function field(root, c) {
  plane(root, 340, 340, c.ground, 0, 0, 0);
  // 外野の刈り目（同心円の帯）
  for (let i = 0; i < 7; i++) sector(root, 40 + i * 8, 48 + i * 8, i % 2 ? '#3C9A41' : '#2B7D31', LIFT * 0.5);
  // 内野の土（扇形）と、本塁まわりの土
  sector(root, 0, 38, c.infield, LIFT);
  const home = new THREE.Mesh(new THREE.CircleGeometry(4, 40), mat(c.infield));
  home.rotation.x = -Math.PI / 2;
  home.position.y = LIFT;
  root.add(home);
  // 内野の芝（塁の内側のひし形）
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(BASE - 3.4, BASE - 3.4), mat('#348A39'));
  grass.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
  grass.position.set(0, LIFT * 1.5, -BASE / Math.SQRT2);
  root.add(grass);
  // 外野の警告帯（フェンス手前の土）
  sector(root, FENCE - 5, FENCE, '#9C7B5B', LIFT);
  addPitchingBase(root, c.infield, '#B08D6B');

  // ベース（一・二・三塁）
  const d = BASE / Math.SQRT2;
  [[d, -d], [0, -2 * d], [-d, -d]].forEach(([x, z]) => box(root, 0.38, 0.08, 0.38, '#FFFFFF', x, 0.04, z).rotation.y = Math.PI / 4);
  // ファウルライン（本塁からポールまで）
  [1, -1].forEach((s) => {
    const line = plane(root, 0.1, FENCE, '#FFFFFF', (s * FENCE) / (2 * Math.SQRT2), LIFT * 3, -FENCE / (2 * Math.SQRT2));
    line.rotation.z = (-s * Math.PI) / 4;
  });
  // バッターボックス（白線の四角）
  [-1, 1].forEach((s) => {
    const cx = s * 0.95;
    [[cx - 0.61, 0, 0.05, 1.83], [cx + 0.61, 0, 0.05, 1.83], [cx, -0.915, 1.27, 0.05], [cx, 0.915, 1.27, 0.05]].forEach(([x, z, w, dz]) => {
      plane(root, w, dz, '#FFFFFF', x, LIFT * 3, z);
    });
  });
  // ネクストバッターズサークル
  [-1, 1].forEach((s) => {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.82, 32), mat('#FFFFFF'));
    r.rotation.x = -Math.PI / 2;
    r.position.set(s * 12, LIFT * 3, 4);
    root.add(r);
  });
}

// 外野フェンス（広告入りのパッド）とポール
function wall(root, c) {
  const ad = canvasTexture(2048, 64, (g, w, h) => {
    const cols = ['#1565C0', '#F9A825', '#C62828', '#2E7D32', '#FFFFFF', '#6A1B9A'];
    const n = 24;
    for (let i = 0; i < n; i++) {
      g.fillStyle = cols[i % cols.length];
      g.fillRect(i * (w / n), 0, w / n - 4, h);
      g.fillStyle = i % cols.length === 4 ? '#1A237E' : '#FFFFFF';
      g.font = 'bold 30px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(['SKY', 'BAT', 'RUN', 'GO!', 'BALL', 'FAN'][i % 6], (i + 0.5) * (w / n), h / 2);
    }
  });
  // 内側から見るので左右を反転して貼る（文字が鏡文字にならないように）
  ad.wrapS = THREE.RepeatWrapping;
  ad.repeat.x = -1;
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(FENCE, FENCE, 3, 160, 1, true, FAIR0, FAIR),
    mat('#FFFFFF', { map: ad, side: THREE.DoubleSide }),
  );
  pad.position.y = 1.5;
  root.add(pad);
  // フェンス上の金網の手すり
  const rail = new THREE.Mesh(new THREE.TorusGeometry(FENCE, 0.06, 6, 160, FAIR), mat('#CFD8DC'));
  rail.rotation.x = -Math.PI / 2;
  rail.rotation.z = Math.PI / 4;
  rail.position.y = 3.05;
  root.add(rail);
  // ファウルポール（黄色）
  [1, -1].forEach((s) => {
    const x = (s * FENCE) / Math.SQRT2;
    const z = -FENCE / Math.SQRT2;
    cyl(root, 0.25, 0.3, 26, '#FFD600', x, 13, z, 12);
    box(root, 0.08, 18, 1.6, '#FFD600', x + s * 0.6, 15, z);
  });
}

// 曲面のスタンド（段の立ち上がり＋踏み面）と観客
function stands(root, c) {
  const a0 = Math.PI * 0.55;
  const len = Math.PI * 0.9;
  const tiers = [];
  // 下段 6 段・上段 6 段（上段は少し奥・高い位置から）
  for (let i = 0; i < 6; i++) tiers.push({ r: FENCE + 4 + i * 5, y: 1.2 + i * 2.6 });
  for (let i = 0; i < 6; i++) tiers.push({ r: FENCE + 36 + i * 5, y: 22 + i * 3 });
  const sections = 9;
  tiers.forEach((t, ti) => {
    // 立ち上がり（垂直の面）
    const riser = new THREE.Mesh(
      new THREE.CylinderGeometry(t.r, t.r, ti === 6 ? 6 : 2.6, 96, 1, true, a0, len),
      mat(ti === 6 ? '#455A64' : c.stand, { side: THREE.DoubleSide }),
    );
    riser.position.y = t.y - (ti === 6 ? 3 : 1.3);
    root.add(riser);
    // 踏み面（セクションごとに座席の色を変える）
    for (let s = 0; s < sections; s++) {
      const color = c.seat[(s + ti) % c.seat.length];
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(t.r, t.r + 5, 12, 1, 0, len / sections - 0.006),
        mat(color, { side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      // RingGeometry の角度（x = cos a, −z = sin a）を円柱の θ に合わせる
      ring.rotation.z = a0 + (s * len) / sections - Math.PI / 2;
      ring.position.y = t.y;
      root.add(ring);
    }
  });
  // 観客（段の上に並ぶ人）
  const n = 2400;
  const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.22, 0.85, 5), mat('#FFFFFF'), n);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  const shirts = ['#E53935', '#FFFFFF', '#1E88E5', '#FDD835', '#212121', '#FB8C00', '#43A047', '#F06292'];
  for (let i = 0; i < n; i++) {
    const t = tiers[i % tiers.length];
    const th = a0 + Math.random() * len;
    const r = t.r + 0.8 + Math.random() * 3.6;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), th + Math.PI);
    m4.compose(new THREE.Vector3(Math.sin(th) * r, t.y + 0.45, Math.cos(th) * r), q, new THREE.Vector3(1, 1, 1));
    im.setMatrixAt(i, m4);
    im.setColorAt(i, col.set(shirts[Math.floor(Math.random() * shirts.length)]));
  }
  root.add(im);
  // 屋根（上段の上にかぶさる）
  const roof = new THREE.Mesh(new THREE.RingGeometry(FENCE + 50, FENCE + 75, 96, 1, a0 - Math.PI / 2, len), mat(c.roof, { side: THREE.DoubleSide }));
  roof.rotation.x = -Math.PI / 2;
  roof.position.y = 44;
  root.add(roof);
  // 屋根を支える柱
  for (let i = 0; i <= 6; i++) {
    const th = a0 + (i / 6) * len;
    cyl(root, 0.5, 0.5, 44, '#78909C', Math.sin(th) * (FENCE + 72), 22, Math.cos(th) * (FENCE + 72), 8);
  }
}

// 照明塔：鉄柱＋発光するライトの格子
function lights(root, c) {
  const glow = { emissive: '#FFF6D5', emissiveIntensity: 1 };
  [Math.PI * 0.62, Math.PI * 1.38, Math.PI * 0.9, Math.PI * 1.1].forEach((th) => {
    const r = FENCE + 78;
    const x = Math.sin(th) * r;
    const z = Math.cos(th) * r;
    cyl(root, 0.8, 1.2, 62, c.tower, x, 31, z, 10);
    const panel = new THREE.Group();
    box(panel, 12, 7, 0.6, '#90A4AE', 0, 0, 0);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) box(panel, 1.8, 1.6, 0.4, '#FFFDE7', -4.8 + i * 2.4, -2.2 + j * 2.2, 0.4, glow);
    panel.position.set(x, 64, z);
    panel.lookAt(0, 0, 0);
    root.add(panel);
  });
}

function scoreboard(root) {
  const board = canvasTexture(1024, 400, (g, w, h) => {
    g.fillStyle = '#0B0F14'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#37474F'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#FFFFFF'; g.font = 'bold 40px monospace'; g.textAlign = 'left';
    ['VISITOR', 'HOME'].forEach((t, i) => g.fillText(t, 40, 130 + i * 80));
    g.textAlign = 'center';
    for (let k = 1; k <= 9; k++) {
      g.fillStyle = '#9E9E9E'; g.fillText(String(k), 260 + k * 62, 60);
      g.fillStyle = '#FFD54A'; g.fillText('0', 260 + k * 62, 130); g.fillText(k < 9 ? '0' : '', 260 + k * 62, 210);
    }
    g.fillStyle = '#7CFC00'; g.font = 'bold 46px monospace';
    g.fillText('B ●●○   S ●○   O ●○', w / 2, 330);
  });
  const z = -(FENCE + 82);
  box(root, 46, 20, 2, '#263238', 0, 52, z);
  add(root, new THREE.Mesh(new THREE.PlaneGeometry(42, 16.5), mat('#FFFFFF', { map: board, emissive: '#FFFFFF', emissiveMap: board, emissiveIntensity: 0.65 })), 0, 52, z + 1.05);
  cyl(root, 0.8, 0.8, 42, '#455A64', -14, 21, z, 8);
  cyl(root, 0.8, 0.8, 42, '#455A64', 14, 21, z, 8);
}

export function buildStadium(c) {
  const root = new THREE.Group();
  skyDome(root, c.sky[0], c.sky[1]);
  cloud(root, -110, 95, -240, 2.6);
  cloud(root, 130, 105, -260, 3);
  field(root, c);
  wall(root, c);
  stands(root, c);
  lights(root, c);
  scoreboard(root);
  // ダグアウト（一塁・三塁側のファウルゾーン、屋根つき）
  [1, -1].forEach((s) => {
    const g = new THREE.Group();
    box(g, 16, 2.4, 0.3, c.dugout, 0, 1.2, -1.6);
    box(g, 16, 0.25, 3.4, '#37474F', 0, 2.5, 0);
    box(g, 15, 0.5, 0.6, '#5D4037', 0, 0.25, -1.1);
    g.position.set(s * 20, 0, -2);
    g.rotation.y = (s * Math.PI) / 4;
    root.add(g);
  });
  return { root, update() {} };
}
