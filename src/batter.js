// 打者（右打ち）：人体モデルにヘルメット・手袋・バットを付ける
// 構え ⇄ ため（球が近づくと自動）→ 指を離すと スイング（振り出し → ミート → 押し込み → フィニッシュ）
// 姿勢は数値の並び（手の位置・バットの角度・腰と胸のひねり・脚）で持ち、時刻つきのキーを滑らかにつなぐ
// 腕は両手がバットを握り続けるように計算（ik.js）、脚は腰のひねりを打ち消して地面に残す
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { createHumanoid, std, easeInOut, clamp01, smoothK } from './humanoid.js';
import { solveTwoBone } from './ik.js';
import { aimedContact } from './batAim.js';

const BT = CONFIG.batter;
const BODY = CONFIG.body;
const R = BODY.headR;
const UP = new THREE.Vector3(0, 1, 0);
const GRIP_GAP = 0.095; // 左手（下）と右手（上）の間隔
const KNOB = 0.04;      // 左手からグリップエンドまで
const TAU = Math.PI * 2;

// 姿勢 ⇄ 数値の並び [hx, hy, hz, yaw, pitch, pelvis, chest, shift, spineZ, legs×5, elbowL×3, elbowR×3]
const YAW = 3;
const toVec = (k) => [...k.hands, k.yaw, k.pitch, k.pelvis, k.chest, k.shift, k.spineZ, ...k.legs, ...k.elbowL, ...k.elbowR];
const REACH_MARGIN = 0.985; // 腕を伸ばしきらない（ひじが真っすぐで固まらないように）
const STANCE = toVec(BT.keys.STANCE);
const LOAD = toVec(BT.keys.LOAD);
const SWING_T = BT.swing.map(([t]) => t);
const SWING_V = BT.swing.map(([, k]) => (k === 'LOAD' ? LOAD : toVec(k)));
const SWING_END = SWING_T[SWING_T.length - 1];
const CONTACT_SEC = SWING_T[BT.contactIndex];
// 時刻つきのキーを、速さがなめらかにつながる曲線（エルミート補間）でたどる
function hermite(times, vals, t) {
  const n = times.length;
  if (t <= times[0]) return vals[0].slice();
  if (t >= times[n - 1]) return vals[n - 1].slice();
  let i = 0;
  while (times[i + 1] < t) i++;
  const h = times[i + 1] - times[i];
  const u = (t - times[i]) / h;
  const slope = (k, j) => (k === 0 || k === n - 1 ? 0 : (vals[k + 1][j] - vals[k - 1][j]) / (times[k + 1] - times[k - 1]));
  const h00 = 2 * u ** 3 - 3 * u ** 2 + 1;
  const h10 = u ** 3 - 2 * u ** 2 + u;
  const h01 = -2 * u ** 3 + 3 * u ** 2;
  const h11 = u ** 3 - u ** 2;
  return vals[i].map((a, j) => h00 * a + h10 * h * slope(i, j) + h01 * vals[i + 1][j] + h11 * h * slope(i + 1, j));
}

// ヘルメット：頭頂・投手側の耳当て・前のつば・通気口
function addHelmet(head, color) {
  const mat = std(color, 0.25);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(R * 1.2, 28, 16, 0, TAU, 0, Math.PI * 0.58), mat);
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
  [-0.35, 0.35].forEach((x) => {
    const v = new THREE.Mesh(new THREE.CircleGeometry(R * 0.1, 10), std('#111111', 0.6));
    v.position.set(x * R, R * 1.05, -R * 0.3);
    v.lookAt(new THREE.Vector3(x * R * 3, R * 3, -R));
    head.add(v);
  });
}

// バット：グリップエンド・細い握り・太い打球部（+y 方向に伸びる）
function makeBat() {
  const pts = [
    [0, 0], [0.03, 0], [0.031, 0.012], [0.016, 0.022], [0.0125, 0.05], [0.0125, 0.27],
    [0.016, 0.38], [0.024, 0.5], [0.03, 0.6], [0.0325, 0.7], [0.033, 0.82], [0.03, 0.84], [0, 0.845],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const bat = new THREE.Group();
  const wood = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), std(BT.colors.bat, 0.35));
  wood.position.y = -KNOB;
  bat.add(wood);
  const tape = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.2, 16), std('#222222', 0.9));
  tape.position.y = 0.11 - KNOB;
  bat.add(tape);
  return bat;
}

export function createBatter(scene) {
  const h = createHumanoid({ colors: BT.colors, number: BT.number, handColor: BT.colors.gloves });
  h.root.position.set(...BT.pos);
  h.root.rotation.y = BT.rotY;
  scene.add(h.root);
  addHelmet(h.head, BT.colors.helmet);
  const bat = makeBat();
  h.root.add(bat);
  if (BT.opacity < 1) {
    h.root.traverse((o) => { if (o.material) { o.material.transparent = true; o.material.opacity = BT.opacity; } });
  }

  let cur = STANCE.slice();
  let load = 0;
  let swingStart = null;
  let swingFrom = null;
  let swingVals = SWING_V; // いまのスイングの姿勢（狙いがあればミートの姿勢だけ作り直したもの）
  let debugS = null; // 確認用：スイングの進み具合（0〜1）を固定する
  let stop = null;   // ヒットストップ { at, sec }
  let bank = 0;      // 前のヒットストップで止まっていた秒数（重ねて止めても、スイングが飛ばないように）

  const qEuler = new THREE.Quaternion();
  const qYaw = new THREE.Quaternion();
  const euler = new THREE.Euler();
  // 股関節：腰のひねりを打ち消してから、開き（z）と曲げ（x）をかける
  function setHip(hip, x, z, pelvisYaw, counter) {
    qEuler.setFromEuler(euler.set(x, 0, z));
    qYaw.setFromAxisAngle(UP, -pelvisYaw * counter);
    hip.quaternion.copy(qYaw.multiply(qEuler));
  }

  // 低いほうの足首が地面の高さ（靴底が地面）に来るよう、腰の高さを合わせる（足が浮く・めり込むのを防ぐ）
  const ankleL = new THREE.Vector3();
  const ankleR = new THREE.Vector3();
  function groundFeet() {
    h.root.updateMatrixWorld(true);
    h.root.worldToLocal(h.ankleL.getWorldPosition(ankleL));
    h.root.worldToLocal(h.ankleR.getWorldPosition(ankleR));
    h.pelvis.position.y += BODY.ankleH - Math.min(ankleL.y, ankleR.y);
  }

  const tmp = new THREE.Vector3();
  const toChest = (v) => h.chest.worldToLocal(h.root.localToWorld(tmp.copy(v)).clone());
  // 肩の位置（打者のローカル座標）
  const shoulderAt = (sh) => h.root.worldToLocal(h.chest.localToWorld(sh.position.clone()));
  const armLen = BODY.upperArm + BODY.foreArm + BODY.hand;

  // 両手が腕の届く範囲に入るよう、握りの位置を肩の方へ寄せる（左手 = 下、右手 = その上）
  function reachable(hands, dir) {
    const sl = shoulderAt(h.shoulderL);
    const sr = shoulderAt(h.shoulderR);
    const max = armLen * REACH_MARGIN;
    const p = hands.clone();
    for (let i = 0; i < 4; i++) {
      const dl = p.clone().sub(sl);
      if (dl.length() > max) p.copy(sl).addScaledVector(dl.normalize(), max);
      const right = p.clone().addScaledVector(dir, GRIP_GAP);
      const dr = right.clone().sub(sr);
      if (dr.length() > max) p.copy(sr).addScaledVector(dr.normalize(), max).addScaledVector(dir, -GRIP_GAP);
    }
    return p;
  }

  function apply(v) {
    const [hx, hy, hz, yaw, pitch, pelvisYaw, chestYaw, shift, spineZ, l0, l1, l2, l3, l4, ...poles] = v;
    h.pelvis.position.set(shift, BODY.hipY - BT.crouch, 0);
    h.pelvis.rotation.set(0, pelvisYaw, 0);
    h.spine.rotation.set(BT.spineBend, 0, spineZ);
    h.chest.rotation.set(0, chestYaw, 0);
    h.head.rotation.set(0, Math.min(1.6, Math.max(-1.5, BT.lookAtPitcher - pelvisYaw - chestYaw)), 0);
    setHip(h.hipL, l0, BT.legSpread, pelvisYaw, BT.legCounter.front);
    setHip(h.hipR, l2, -BT.legSpread, pelvisYaw, BT.legCounter.back);
    h.kneeL.rotation.set(l1, 0, 0);
    h.kneeR.rotation.set(l3, 0, 0);
    // 足首で、ももの開き・曲げを打ち消して靴底を地面と平らに（後ろ足は l4 だけかかとを上げる）
    h.ankleL.rotation.set(-(l0 + l1), 0, -BT.legSpread);
    h.ankleR.rotation.set(-(l2 + l3) + l4, 0, BT.legSpread);
    groundFeet();

    // 両手とバット（手は腕の届く範囲に寄せる）
    const dir = new THREE.Vector3(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw));
    h.root.updateMatrixWorld(true);
    const hands = reachable(new THREE.Vector3(hx, hy, hz), dir);
    const reach = BODY.foreArm + BODY.hand;
    const poleL = new THREE.Vector3(poles[0], poles[1], poles[2]).normalize();
    const poleR = new THREE.Vector3(poles[3], poles[4], poles[5]).normalize();
    solveTwoBone(h.shoulderL, h.elbowL, toChest(hands), BODY.upperArm, reach, poleL);
    solveTwoBone(h.shoulderR, h.elbowR, toChest(hands.clone().addScaledVector(dir, GRIP_GAP)), BODY.upperArm, reach, poleR);
    bat.position.copy(hands);
    bat.quaternion.setFromUnitVectors(UP, dir);
  }

  // now: 秒 / dt: 前フレームからの秒
  function update(now, dt = 0) {
    if (swingStart != null || debugS != null) {
      // ヒットストップ中は、ミートの姿勢で止める
      const stopped = stop ? Math.min(stop.sec, Math.max(0, now - stop.at)) : 0;
      const t = debugS != null ? debugS * SWING_END : now - swingStart - bank - stopped;
      const vals = swingVals.slice();
      vals[0] = swingFrom ?? LOAD;
      cur = hermite(SWING_T, vals, t);
    } else {
      // 構え ⇄ ため。構え中はバットを小さく揺らす
      const a = easeInOut(clamp01(load));
      const target = STANCE.map((s, j) => s + (LOAD[j] - s) * a);
      target[YAW] += Math.sin(now * 2.4) * 0.1 * (1 - a);
      // バットの角度は近いほうの向きから戻す（1 周回り込まないように）
      cur[YAW] += TAU * Math.round((target[YAW] - cur[YAW]) / TAU);
      const k = smoothK(dt);
      cur = cur.map((c, j) => c + (target[j] - c) * k);
    }
    apply(cur);
  }

  apply(cur);
  return {
    update,
    // 球が近づく間の「ため」の量（0〜1）
    setLoad(a) { load = a; },
    // 指を離した時刻から振り始める。ミートまでの秒数を返す（打球・打球音をこれに合わせる）
    // aim: 狙った位置 { x, y }（世界座標）。なければ標準のミートの姿勢
    swing(now, aim = null) {
      swingVals = aim ? SWING_V.map((v, i) => (i === BT.contactIndex ? aimedContact(aim, v) : v)) : SWING_V;
      swingFrom = cur.slice();
      swingStart = now;
      stop = null;
      bank = 0;
      return CONTACT_SEC;
    },
    reset() { swingStart = null; swingFrom = null; load = 0; stop = null; bank = 0; },
    // ミートの瞬間（at）から sec 秒、スイングを止める（ホームランの手応え）
    hitStop(at, sec) {
      if (stop) bank += Math.min(stop.sec, Math.max(0, at - stop.at));
      stop = { at, sec };
    },
    // 連打の間、ミートの瞬間（at）で止めておき、release で続きを振り切る
    hold(at) { this.hitStop(at, Infinity); },
    release(now) { if (stop && stop.sec === Infinity) stop.sec = Math.max(0, now - stop.at); },
    setDebugProgress(s, aim = null) {
      swingVals = aim ? SWING_V.map((v, i) => (i === BT.contactIndex ? aimedContact(aim, v) : v)) : SWING_V;
      debugS = s;
      swingFrom = null;
    },
    // バットの先と、芯（先から 18cm）の位置（世界座標。ミートの位置の確認用）
    batWorld() {
      h.root.updateMatrixWorld(true);
      const at = (y) => bat.localToWorld(new THREE.Vector3(0, y, 0)).toArray();
      return { hand: at(0), tip: at(0.845 - KNOB), sweet: at(0.845 - KNOB - 0.18) };
    },
    // 両肩と、手の位置（打者のローカル座標。ミートの姿勢の確認用）
    bodyLocal() {
      h.root.updateMatrixWorld(true);
      const loc = (g, p) => h.root.worldToLocal(g.localToWorld(p.clone())).toArray();
      return { shL: loc(h.chest, h.shoulderL.position), shR: loc(h.chest, h.shoulderR.position), bat: bat.position.toArray() };
    },
    contactSec: CONTACT_SEC,
    group: h.root,
    head: h.head,
  };
}
