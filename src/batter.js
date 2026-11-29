// 打者（右打ち）：人体モデルにヘルメット・手袋・バットを付ける
// 腰と胸のひねりはキーフレーム、腕は両手がバットを握り続けるように計算で合わせる
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { createHumanoid, std, applyPose, easeInOut, clamp01, smoothK } from './humanoid.js';
import { solveTwoBone } from './ik.js';

const BT = CONFIG.batter;
const S = BT.swing;
const ST = BT.stance;
const BODY = CONFIG.body;
const R = BODY.headR;
const UP = new THREE.Vector3(0, 1, 0);
const GRIP_GAP = 0.095; // 左手（下）と右手（上）の間隔
const KNOB = 0.04;      // 左手からグリップエンドまで

// ヘルメット：頭頂・投手側の耳当て・前のつば
function addHelmet(head, color) {
  const mat = std(color, 0.25);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(R * 1.2, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.58), mat);
  shell.position.y = R * 0.05;
  head.add(shell);
  const flap = new THREE.Mesh(new THREE.SphereGeometry(R * 0.55, 16, 10, 0, Math.PI), mat);
  flap.position.set(R * 0.95, -R * 0.3, -R * 0.05);
  flap.rotation.y = Math.PI / 2;
  flap.scale.set(1, 1.3, 0.5);
  head.add(flap);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.05, R * 1.05, R * 0.08, 28, 1, false, -Math.PI / 2, Math.PI), mat);
  brim.scale.z = 0.8;
  brim.position.set(0, R * 0.05, R * 0.55);
  head.add(brim);
  // 通気口
  [-0.35, 0.35].forEach((x) => {
    const v = new THREE.Mesh(new THREE.CircleGeometry(R * 0.1, 10), std('#111111', 0.6));
    v.position.set(x * R, R * 1.05, -R * 0.3);
    v.lookAt(new THREE.Vector3(x * R * 3, R * 3, -R));
    head.add(v);
  });
}

// バット：グリップエンド・細い握り・太い打球部を、ろくろで回した形で作る（+y 方向に伸びる）
function batGeometry() {
  const pts = [
    [0, 0], [0.03, 0], [0.031, 0.012], [0.016, 0.022], [0.0125, 0.05], [0.0125, 0.27],
    [0.016, 0.38], [0.024, 0.5], [0.03, 0.6], [0.0325, 0.7], [0.033, 0.82], [0.03, 0.84], [0, 0.845],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 24);
}

const vec = (a) => new THREE.Vector3(...a);
const lerpV = (a, b, t) => a.clone().lerp(b, t);

export function createBatter(scene) {
  const h = createHumanoid({ colors: BT.colors, number: BT.number, handColor: BT.colors.gloves });
  h.root.position.set(...BT.pos);
  h.root.rotation.y = BT.rotY;
  scene.add(h.root);
  addHelmet(h.head, BT.colors.helmet);

  const bat = new THREE.Group();
  const batMesh = new THREE.Mesh(batGeometry(), std(BT.colors.bat, 0.35));
  batMesh.position.y = -KNOB;
  bat.add(batMesh);
  // グリップテープ
  const tape = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.2, 16), std('#222222', 0.9));
  tape.position.y = 0.11 - KNOB;
  bat.add(tape);
  h.root.add(bat);

  const keysH = S.hands.map(vec);
  const keysB = S.bat.map((a) => vec(a).normalize());
  const curH = keysH[0].clone();
  const curB = keysB[0].clone();
  let swingStart = null;

  if (BT.opacity < 1) {
    h.root.traverse((o) => {
      if (o.material) { o.material.transparent = true; o.material.opacity = BT.opacity; }
    });
  }

  // 下半身と体のひねり（キーフレームの値を補間）
  function bodyPose(i, t) {
    const yaw = (arr) => arr[i] + (arr[i + 1] - arr[i]) * t;
    const pelvisYaw = yaw(S.pelvisYaw);
    const chestYaw = yaw(S.chestYaw);
    const open = (i + t) / 2; // 0〜1：構え → 振り抜き
    return {
      drop: ST.crouch,
      pelvisYaw, chestYaw,
      headYaw: ST.lookAtPitcher - pelvisYaw - chestYaw,
      spineX: 0.22 - open * 0.15,
      hipLz: ST.legSpread + open * 0.08, hipRz: -ST.legSpread,
      hipLx: ST.hipBend, hipRx: ST.hipBend + open * 0.3,
      kneeL: ST.kneeBend * (1 - open * 0.6), kneeR: ST.kneeBend + open * 0.25,
    };
  }

  // 両手の目標（打者のローカル座標）から、胸の座標へ直して腕を合わせる
  const tmp = new THREE.Vector3();
  function toChest(v) {
    tmp.copy(v);
    h.root.localToWorld(tmp);
    return h.chest.worldToLocal(tmp.clone());
  }
  function fitArms(hands, dir) {
    h.root.updateMatrixWorld(true);
    const left = toChest(hands);
    const right = toChest(hands.clone().addScaledVector(dir, GRIP_GAP));
    solveTwoBone(h.shoulderL, h.elbowL, left, BODY.upperArm, BODY.foreArm + BODY.hand, new THREE.Vector3(0.6, -1, -0.4));
    solveTwoBone(h.shoulderR, h.elbowR, right, BODY.upperArm, BODY.foreArm + BODY.hand, new THREE.Vector3(-0.6, -1, -0.2));
    bat.position.copy(hands);
    bat.quaternion.setFromUnitVectors(UP, dir);
  }

  // now: 秒 / dt: 前フレームからの秒
  function update(now, dt = 0) {
    if (swingStart == null) {
      // 構え：バットを小さく揺らして待つ
      applyPose(h, bodyPose(0, 0), smoothK(dt));
      const wag = Math.sin(now * 2.4) * 0.1;
      const targetB = keysB[0].clone().applyAxisAngle(UP, wag).normalize();
      const k = smoothK(dt);
      curH.lerp(keysH[0], k);
      curB.lerp(targetB, k).normalize();
    } else {
      const s = clamp01((now - swingStart) / S.sec);
      const i = s < S.contact ? 0 : 1;
      const t = easeInOut(i === 0 ? s / S.contact : (s - S.contact) / (1 - S.contact));
      applyPose(h, bodyPose(i, t));
      curH.copy(lerpV(keysH[i], keysH[i + 1], t));
      curB.copy(keysB[i]).lerp(keysB[i + 1], t).normalize();
    }
    fitArms(curH, curB);
  }

  return {
    update,
    // 打球が決まった時刻（ミートの瞬間）に合わせて振る
    swingAt(contactAt) { swingStart = contactAt - S.contact * S.sec; },
    reset() { swingStart = null; },
    group: h.root,
  };
}
