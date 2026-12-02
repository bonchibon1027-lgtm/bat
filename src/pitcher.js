// 投手：人体モデルに帽子・グラブ・ボールを付け、投球フォームを動かす。
// フォームはデータ（src/config/motion.json の pitcher）：局面ごとのポーズ・時間・イージング・関節の遅れ
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { createHumanoid, std, applyPose } from './humanoid.js';
import { createTimeline, resolvePoses } from './motion/timeline.js';
import { createFootPlant } from './footPlant.js';
import { createBodyGuard } from './bodyGuard.js';
import { solveTwoBone } from './ik.js';
import MOTION from './config/motion.json';

const P = CONFIG.pitcher;
const D = MOTION.pitcher;
const R = CONFIG.body.headR;
const DEG = Math.PI / 180;

// 野球帽：丸い頭頂・前のつば・てっぺんのボタン
function addCap(head, color) {
  const mat = std(color, 0.6);
  const crown = new THREE.Mesh(new THREE.SphereGeometry(R * 1.07, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), mat);
  crown.position.y = R * 0.08;
  head.add(crown);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.95, R * 0.95, R * 0.1, 28, 1, false, -Math.PI / 2, Math.PI), mat);
  brim.scale.z = 1.25;
  brim.position.set(0, R * 0.1, R * 0.5);
  brim.rotation.x = 0.12;
  head.add(brim);
  const button = new THREE.Mesh(new THREE.SphereGeometry(R * 0.1, 10, 8), mat);
  button.position.y = R * 1.15;
  head.add(button);
  // 帽子の正面のマーク
  const mark = new THREE.Mesh(new THREE.CircleGeometry(R * 0.28, 20), std('#FFFFFF', 0.5));
  mark.position.set(0, R * 0.42, R * 1.0);
  mark.rotation.x = -0.35;
  head.add(mark);
}

// グラブ：手のひら・ポケット・親指・指の束
function addGlove(wrist, color) {
  const g = new THREE.Group();
  g.position.y = -0.09;
  const leather = std(color, 0.75);
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), leather);
  palm.scale.set(0.075, 0.11, 0.045);
  g.add(palm);
  const pocket = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), std('#A0703F', 0.8));
  pocket.scale.set(0.055, 0.075, 0.02);
  pocket.position.z = 0.03;
  g.add(pocket);
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.08, 4, 8), leather);
  thumb.position.set(0.065, 0.0, 0.01);
  thumb.rotation.z = -0.5;
  g.add(thumb);
  [-0.04, -0.013, 0.013, 0.04].forEach((x, i) => {
    const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.08 + (i === 1 || i === 2 ? 0.015 : 0), 4, 8), leather);
    f.position.set(x, -0.12, 0);
    g.add(f);
  });
  // ひもの縁取り
  const lace = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.006, 6, 24), std('#5A3A1A', 0.9));
  lace.scale.y = 1.45;
  g.add(lace);
  wrist.add(g);
}

export function createPitcher(scene) {
  const h = createHumanoid({ colors: P.colors, number: P.number });
  h.root.position.set(...P.pos);
  h.root.rotation.y = P.rotY;
  scene.add(h.root);

  addCap(h.head, P.colors.cap);
  addGlove(h.wristL, P.colors.glove);
  h.handL.visible = false;

  // 手の中のボール（リリースで 3D の球に切り替わる）
  const ball = new THREE.Mesh(new THREE.SphereGeometry(CONFIG.field.ballRadius * 0.46, 14, 10), std('#FFFFFF', 0.4));
  ball.position.set(0, -0.085, 0.025);
  h.wristR.add(ball);

  const poses = resolvePoses(D.poses, D.base, D.linear);
  const feet = createFootPlant(h);
  const guard = createBodyGuard(h);
  // 投げる腕（右）の手が胴や頭に入ったら、体の外を通るよう腕を曲げ直す（ひじの向きはそのまま）
  function keepArmOut() {
    h.root.updateMatrixWorld(true);
    const w = h.root.worldToLocal(h.wristR.getWorldPosition(new THREE.Vector3()));
    const o = guard.hands(w);
    if (o.distanceToSquared(w) < 1e-8) return;
    const toChest = (v) => h.chest.worldToLocal(h.root.localToWorld(v.clone()));
    const elbow = toChest(h.root.worldToLocal(h.elbowR.getWorldPosition(new THREE.Vector3())));
    const pole = elbow.sub(h.shoulderR.position).normalize();
    solveTwoBone(h.shoulderR, h.elbowR, toChest(o), CONFIG.body.upperArm, CONFIG.body.foreArm, pole);
  }
  const timelines = new Map(); // 球種 → タイムライン（踏み込み・リリースの長さが球種で変わる）
  const pitchType = (type) => D.pitchTypes[type] ?? D.pitchTypes.straight;
  function timeline(type) {
    if (!timelines.has(type)) {
      const pt = pitchType(type);
      timelines.set(type, createTimeline({
        phases: D.phases, poses, from: D.base, chain: D.chainDelayMs, groups: D.groups,
        scale: { stride: pt.stride ?? 1, release: pt.release ?? 1 },
      }));
    }
    return timelines.get(type);
  }
  // ボールが手を離れる時刻（タイムライン上）：リリース局面の終わり＋肩の遅れ（腕は腰より遅れて振られる）
  const eventTime = (tl) => tl.endOf('release') + (D.chainDelayMs.shoulders ?? 0) / 1000;

  // 構えの間の呼吸（動いている間は 0、構えに戻ると少しずつ戻る）
  function idleWeight(x, total) {
    if (x <= 0) return 1;
    if (x < total) return 0;
    return Math.min(1, (x - total) / D.breath.fadeInSec);
  }
  // 踏み込み〜フォロースルーの間だけ、球種の手首のひねりを入れる（山形）
  function wristWeight(x, tl) {
    const a = tl.startOf('stride');
    const b = tl.endOf('follow');
    if (x <= a || x >= b) return 0;
    return Math.sin(((x - a) / (b - a)) * Math.PI);
  }

  // 関節の角度を当てる（足首で、ももの開きを打ち消して靴が横に倒れないようにする）
  function fk(p) {
    applyPose(h, p, 1, true);
    h.ankleL.rotation.z = -h.hipL.rotation.z;
    h.ankleR.rotation.z = -h.hipR.rotation.z;
  }
  // 足を固定する位置（球種ごと）：軸足は構えの位置、前足は踏み込んだ位置。高さは構えの足の高さ（地面）
  const plants = new Map();
  function plantsFor(type) {
    if (plants.has(type)) return plants.get(type);
    const tl = timeline(type);
    fk(tl.at(-1));
    const ground = Math.min(feet.capture('L').pos.y, feet.capture('R').pos.y);
    const R = feet.capture('R', ground);
    fk(tl.at(tl.endOf(D.plant.L.from)));
    const L = feet.capture('L', ground);
    // 前足は、構えの軸足の位置から本塁の方へ ahead だけ踏み出したところ（横へは開かない）
    h.root.updateMatrixWorld(true);
    const home = new THREE.Vector3(1, 0, 0).applyQuaternion(h.root.getWorldQuaternion(new THREE.Quaternion()));
    L.pos.copy(R.pos).addScaledVector(home, D.plant.L.ahead);
    plants.set(type, { L, R });
    return plants.get(type);
  }
  // 固定のかかり具合（0〜1）：from の局面（の終わり）から to の局面の終わりまで。前後 fade 秒でかけ外し
  function plantWeight(cfg, x, tl) {
    const a = cfg.from == null ? -Infinity : cfg.fromEnd ? tl.endOf(cfg.from) : tl.startOf(cfg.from);
    const b = tl.endOf(cfg.to);
    if (x < a - cfg.fade || x > b + cfg.fade) return 0;
    if (x < a) return 1 - (a - x) / cfg.fade;
    if (x > b) return 1 - (x - b) / cfg.fade;
    return 1;
  }

  // tau：リリースからの秒（負ならリリース前）。type：球種。now：秒（呼吸の揺れに使う）
  function poseAt(tau, type = 'straight', now = 0) {
    const tl = timeline(type);
    const x = tau + eventTime(tl);
    const p = tl.at(x);
    p.wristRy = (pitchType(type).wrist ?? 0) * DEG * wristWeight(x, tl);
    const w = idleWeight(x, tl.total);
    const s = Math.sin(now * Math.PI * 2 * D.breath.hz);
    p.spineX += w * D.breath.spineX * DEG * s;
    p.drop += w * D.breath.drop * s;
    fk(p);
    keepArmOut();
    // 足を地面に固定する：軸足（右）はリリースまで、踏み込んだ前足（左）はフォロースルーまで。体はその上を前へ出る
    const pl = plantsFor(type);
    ['R', 'L'].forEach((side) => feet.plant(side, pl[side], plantWeight(D.plant[side], x, tl), new THREE.Vector3(...D.plant[side].pole).normalize()));
    // 手の中のボール：リリースまで見せる。投げたあとは、立て直しの途中で手がグローブに入ってから持つ
    const back = tl.startOf('recover') + D.ballBackInHand * (tl.endOf('recover') - tl.startOf('recover'));
    ball.visible = x < eventTime(tl) || x > back;
  }

  // リリースの瞬間の、手の中のボールの位置（世界座標）。3D の球はここから飛び出す
  function releaseWorld(type = 'straight') {
    poseAt(0, type);
    h.root.updateMatrixWorld(true);
    return ball.getWorldPosition(new THREE.Vector3());
  }

  poseAt(-99);
  return { poseAt, releaseWorld, group: h.root, head: h.head };
}
