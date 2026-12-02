// 関節つきの人体モデル（three の標準ジオメトリだけで作る）。投手・打者で共通
// 座標：前が +z、左が +x、上が +y。関節は Group で、回転させると先の部位がついてくる
// 寸法は CONFIG.body。顔や靴などの細部の比率はこのファイル内で寸法から割り出す
import * as THREE from 'three';
import { CONFIG } from './config.js';

const B = CONFIG.body;

export const std = (color, roughness = 0.7) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });

function joint(parent, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// 先細りの手足。上端が関節で、下（−y）へ伸びる。関節には球を置いてつなぎ目を丸くする
function limb(parent, len, r0, r1, mat) {
  const geo = new THREE.CylinderGeometry(r0, r1, len, 16);
  geo.translate(0, -len / 2, 0);
  mesh(parent, geo, mat);
  mesh(parent, new THREE.SphereGeometry(r0, 16, 12), mat);
}

// ユニフォームの胴（背番号・前立てのライン・胸の文字を canvas で描く）
export function jerseyTexture(c, number) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = c.jersey;
  g.fillRect(0, 0, 512, 256);
  // 前立て（u = 0 と 1 が胸の中央）
  g.fillStyle = c.trim;
  g.fillRect(0, 0, 5, 256);
  g.fillRect(507, 0, 5, 256);
  // 胸の文字（左右の端に半分ずつ描くと、前でつながる）
  g.font = 'italic bold 34px sans-serif';
  g.textAlign = 'center';
  g.fillStyle = c.trim;
  g.fillText('BATS', 512, 120);
  g.fillText('BATS', 0, 120);
  // 背番号（u = 0.5 が背中の中央）
  g.font = 'bold 92px sans-serif';
  g.fillStyle = c.number;
  g.strokeStyle = c.trim;
  g.lineWidth = 3;
  g.fillText(number, 256, 150);
  // 襟と袖口の線
  g.fillStyle = c.trim;
  g.fillRect(0, 6, 512, 4);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// 胴：腰から肩まで、ろくろで回した形（前後に薄くする）
function torsoGeometry() {
  const h = B.torso;
  const pts = [
    [0.142, 0], [0.138, 0.06], [0.145, 0.14], [0.163, 0.24], [0.176, 0.31],
    [0.172, 0.36], [0.14, 0.4], [0.07, 0.425], [0.0, 0.43],
  ].map(([r, y]) => new THREE.Vector2(r, (y / 0.43) * h));
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.scale(1, 1, 0.68);
  return geo;
}

// 足元のぼかした影
function blobShadow() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const s = CONFIG.render.shadowSize;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(s, s * 0.8),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: CONFIG.render.shadowOpacity, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.012;
  return m;
}

function buildHead(neckTop, c) {
  const r = B.headR;
  const head = joint(neckTop, 0, r * 0.95, 0);
  const skin = std(c.skin, 0.55);
  mesh(head, new THREE.SphereGeometry(r, 24, 18), skin).scale.set(0.9, 1.05, 0.98);
  // あごと頬
  mesh(head, new THREE.SphereGeometry(r * 0.62, 18, 12), skin, 0, -r * 0.45, r * 0.32).scale.set(1, 0.85, 0.9);
  // 鼻・耳
  mesh(head, new THREE.SphereGeometry(r * 0.15, 10, 8), skin, 0, -r * 0.08, r * 0.96).scale.set(0.8, 1.1, 1);
  [-1, 1].forEach((s) => {
    mesh(head, new THREE.SphereGeometry(r * 0.2, 10, 8), skin, s * r * 0.9, -r * 0.05, -r * 0.05).scale.set(0.5, 1, 0.8);
    // 目と眉
    mesh(head, new THREE.SphereGeometry(r * 0.1, 10, 8), std('#1B1B1B', 0.3), s * r * 0.32, r * 0.12, r * 0.86);
    mesh(head, new THREE.BoxGeometry(r * 0.32, r * 0.06, r * 0.06), std('#2B1B12'), s * r * 0.32, r * 0.3, r * 0.88);
  });
  // 後ろ髪（帽子・ヘルメットの下からのぞく）
  mesh(head, new THREE.SphereGeometry(r * 1.02, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), std('#2B1B12', 0.9), 0, 0, -r * 0.05).rotation.x = -0.5;
  return head;
}

function buildLeg(pelvis, side, c) {
  const pants = std(c.pants, 0.8);
  const hip = joint(pelvis, side * B.hipW, -0.04, 0);
  limb(hip, B.thigh, 0.085, 0.062, pants);
  const knee = joint(hip, 0, -B.thigh, 0);
  // ひざ下：パンツのすそ → ソックス
  limb(knee, B.shin * 0.3, 0.062, 0.056, pants);
  limb(knee, B.shin, 0.054, 0.04, std(c.socks, 0.85));
  const ankle = joint(knee, 0, -B.shin, 0);
  // スパイク：甲の丸みと靴底
  const shoe = std(c.shoes, 0.45);
  mesh(ankle, new THREE.SphereGeometry(1, 16, 10), shoe, 0, -0.035, B.foot * 0.25).scale.set(0.05, 0.045, B.foot * 0.52);
  mesh(ankle, new THREE.BoxGeometry(0.1, 0.018, B.foot), std('#2A2A2A', 0.9), 0, -0.07, B.foot * 0.25);
  return { hip, knee, ankle };
}

function buildArm(chest, side, c, handColor) {
  const shoulder = joint(chest, side * B.shoulderW, B.torso * 0.84, 0);
  const skin = std(c.skin, 0.55);
  limb(shoulder, B.upperArm * 0.55, 0.06, 0.054, std(c.jersey, 0.8)); // 袖
  limb(shoulder, B.upperArm, 0.052, 0.045, skin);
  const elbow = joint(shoulder, 0, -B.upperArm, 0);
  limb(elbow, B.foreArm, 0.045, 0.034, skin);
  const wrist = joint(elbow, 0, -B.foreArm, 0);
  const hand = mesh(wrist, new THREE.SphereGeometry(1, 14, 10), std(handColor ?? c.skin, 0.6), 0, -B.hand * 0.9, 0);
  hand.scale.set(0.038, B.hand * 1.1, 0.03);
  return { shoulder, elbow, wrist, hand };
}

// colors: ユニフォームの色 / number: 背番号 / handColor: 手袋の色（なければ素手）
export function createHumanoid({ colors: c, number, handColor }) {
  const root = new THREE.Group();
  root.add(blobShadow());
  const pelvis = joint(root, 0, B.hipY, 0);
  // 腰（パンツ）とベルト
  mesh(pelvis, new THREE.SphereGeometry(1, 20, 14), std(c.pants, 0.8)).scale.set(0.165, 0.12, 0.118);
  const belt = mesh(pelvis, new THREE.CylinderGeometry(0.148, 0.148, 0.04, 28, 1, true), std(c.belt, 0.5), 0, 0.06, 0);
  belt.scale.z = 0.76;
  mesh(pelvis, new THREE.BoxGeometry(0.05, 0.035, 0.01), std('#C0C0C0', 0.3), 0, 0.06, 0.115);

  const spine = joint(pelvis, 0, B.spine * 0.6, 0);
  const chest = joint(spine, 0, 0, 0);
  mesh(chest, torsoGeometry(), new THREE.MeshStandardMaterial({ map: jerseyTexture(c, number), roughness: 0.8 }));
  const neck = joint(chest, 0, B.torso, 0);
  limb(neck, B.neck, 0.05, 0.05, std(c.skin, 0.55));
  neck.children.forEach((m) => { m.position.y += B.neck; });
  const head = buildHead(joint(neck, 0, B.neck, 0), c);

  const L = buildLeg(pelvis, 1, c);
  const R = buildLeg(pelvis, -1, c);
  const AL = buildArm(chest, 1, c, handColor);
  const AR = buildArm(chest, -1, c, handColor);

  const joints = [pelvis, spine, chest, head, L.hip, L.knee, L.ankle, R.hip, R.knee, R.ankle,
    AL.shoulder, AL.elbow, AL.wrist, AR.shoulder, AR.elbow, AR.wrist];

  return {
    root, pelvis, spine, chest, neck, head,
    hipL: L.hip, kneeL: L.knee, ankleL: L.ankle, hipR: R.hip, kneeR: R.knee, ankleR: R.ankle,
    shoulderL: AL.shoulder, elbowL: AL.elbow, wristL: AL.wrist, handL: AL.hand,
    shoulderR: AR.shoulder, elbowR: AR.elbow, wristR: AR.wrist, handR: AR.hand,
    joints,
    pelvisBaseY: B.hipY,
  };
}

// ---- ポーズ：名前つきの値（rad）を関節の回転へ当てる ----
// drop は腰を下げる量（m）。それ以外は関節の回転
function channels(h) {
  return {
    drop: [h.pelvis.position, 'y'], shiftX: [h.pelvis.position, 'x'], // shiftX：腰を前後へ（投手は本塁の方へ体を出す）
    pelvisYaw: [h.pelvis.rotation, 'y'], spineX: [h.spine.rotation, 'x'], spineZ: [h.spine.rotation, 'z'],
    chestYaw: [h.chest.rotation, 'y'], headYaw: [h.head.rotation, 'y'], headX: [h.head.rotation, 'x'],
    hipLx: [h.hipL.rotation, 'x'], hipLz: [h.hipL.rotation, 'z'], kneeL: [h.kneeL.rotation, 'x'], ankleL: [h.ankleL.rotation, 'x'],
    hipRx: [h.hipR.rotation, 'x'], hipRz: [h.hipR.rotation, 'z'], kneeR: [h.kneeR.rotation, 'x'], ankleR: [h.ankleR.rotation, 'x'],
    shLx: [h.shoulderL.rotation, 'x'], shLz: [h.shoulderL.rotation, 'z'], elL: [h.elbowL.rotation, 'x'],
    shRx: [h.shoulderR.rotation, 'x'], shRz: [h.shoulderR.rotation, 'z'], elRx: [h.elbowR.rotation, 'x'], elRz: [h.elbowR.rotation, 'z'],
    wristRy: [h.wristR.rotation, 'y'], // 手首のひねり（球種）
  };
}

// k = 1 ならそのまま、0〜1 ならその割合だけ近づける（回転は近いほうの向きへ回す）
// full = true なら、pose に書かれていない関節も 0（基本の姿勢）へ戻す
export function applyPose(h, pose, k = 1, full = false) {
  const ch = h._ch || (h._ch = channels(h));
  const entries = full ? Object.keys(ch).map((n) => [n, pose[n] ?? 0]) : Object.entries(pose);
  for (const [name, v] of entries) {
    const c = ch[name];
    if (!c) continue;
    const [obj, axis] = c;
    if (name === 'drop') {
      const target = B.hipY - v;
      obj[axis] += (target - obj[axis]) * k;
      continue;
    }
    let cur = obj[axis];
    if (k < 1) {
      while (v - cur > Math.PI) cur += Math.PI * 2;
      while (v - cur < -Math.PI) cur -= Math.PI * 2;
    }
    obj[axis] = cur + (v - cur) * k;
  }
}

// 2 つのポーズの間を t（0〜1）で補間する。片方にしかない値は 0 として扱う
export function blendPose(a, b, t) {
  const out = {};
  new Set([...Object.keys(a), ...Object.keys(b)]).forEach((key) => {
    const x = a[key] ?? 0;
    const y = b[key] ?? 0;
    out[key] = x + (y - x) * t;
  });
  return out;
}

export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const smoothK = (dt) => 1 - Math.exp(-CONFIG.render.poseSmooth * dt);
