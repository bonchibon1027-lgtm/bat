// 打者（右打ち）。動きは src/config/motion.json の batter：構え（ワグル）→ 投手のリリースで load → 指を離すと swing →
// フォロースルー（結果ごとに保持・かざす・よろける）→ reset。腕は両手がバットを握るよう計算（ik.js）、体にめり込ませない（bodyGuard.js）
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { createHumanoid, std } from './humanoid.js';
import { solveTwoBone } from './ik.js';
import { aimedContact } from './batAim.js';
import { createBodyGuard } from './bodyGuard.js';
import { createTimeline, resolvePoses, EASE } from './motion/timeline.js';
import MOTION from './config/motion.json';

const BT = CONFIG.batter;
const MB = MOTION.batter;
const BODY = CONFIG.body;
const R = BODY.headR;
const UP = new THREE.Vector3(0, 1, 0);
const GRIP_GAP = 0.095; // 左手（下）と右手（上）の間隔
const KNOB = 0.04;      // 左手からグリップエンドまで
const BAT_LEN = 0.8;    // 握りからバットの先まで（めり込みの確認に使う）
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

// 姿勢 ⇄ 数値の並び [hx, hy, hz, yaw, pitch, pelvis, chest, shift, spineZ, legs×5, elbowL×3, elbowR×3]
const NAMES = ['hands0', 'hands1', 'hands2', 'yaw', 'pitch', 'pelvis', 'chest', 'shift', 'spineZ',
  'legs0', 'legs1', 'legs2', 'legs3', 'legs4', 'elbowL0', 'elbowL1', 'elbowL2', 'elbowR0', 'elbowR1', 'elbowR2'];
const toV = (o) => NAMES.map((n) => o[n] ?? 0);
const toO = (v) => Object.fromEntries(NAMES.map((n, i) => [n, v[i]]));
const REACH_MARGIN = 0.985; // 腕を伸ばしきらない（ひじが真っすぐで固まらないように）
const POSES = resolvePoses(MB.poses, MB.base, MB.linear);
const STANCE = toV(POSES[MB.base]);
const CONTACT_SEC = MB.sequences.hit.find((ph) => ph.name === MB.contactPhase).duration; // 指を離してからミートまで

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
  const guard = createBodyGuard(h);
  h.root.add(bat);
  if (BT.opacity < 1) {
    h.root.traverse((o) => { if (o.material) { o.material.transparent = true; o.material.opacity = BT.opacity; } });
  }

  let cur = STANCE.slice();
  let act = null;    // いまの動き { kind: 'load' | 'swing' | 'reset', tl, start }（null なら構え）
  let idleSince = 0; // 構えに戻った時刻（ワグルを少しずつ始める）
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
    let dir = new THREE.Vector3(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw));
    h.root.updateMatrixWorld(true);
    // 手とバットが胴・頭にめり込まないよう外へ出してから、腕の届く範囲に寄せる
    let hands = reachable(guard.hands(new THREE.Vector3(hx, hy, hz)), dir);
    dir = guard.bat(hands, dir, BAT_LEN);
    hands = reachable(guard.hands(hands), dir);
    const reach = BODY.foreArm + BODY.hand;
    const poleL = new THREE.Vector3(poles[0], poles[1], poles[2]).normalize();
    const poleR = new THREE.Vector3(poles[3], poles[4], poles[5]).normalize();
    solveTwoBone(h.shoulderL, h.elbowL, toChest(hands), BODY.upperArm, reach, poleL);
    solveTwoBone(h.shoulderR, h.elbowR, toChest(hands.clone().addScaledVector(dir, GRIP_GAP)), BODY.upperArm, reach, poleR);
    bat.position.copy(hands);
    bat.quaternion.setFromUnitVectors(UP, dir);
  }

  // いまの姿勢から、局面の並び（phases）をたどるタイムラインを作る
  const timelineFrom = (phases, poses = POSES) => createTimeline({
    phases, poses, fromPose: toO(cur), chain: MB.chainDelayMs, groups: MB.groups, catchUp: true,
  });
  // reverse の戻り：振った動き（保持を除いた最後の局面の終わりまで）を逆再生する
  function reverseOf(phases, tl) {
    const r = phases.find((ph) => ph.name === 'reset' && ph.reverse);
    if (!r) return null;
    const fwd = phases.slice(0, phases.indexOf(r)).filter((ph) => !ph.name.startsWith('hold')).pop();
    return { start: tl.startOf('reset'), dur: tl.endOf('reset') - tl.startOf('reset'), fwdEnd: tl.endOf(fwd.name) };
  }
  const begin = (kind, phases, now, poses) => {
    const tl = timelineFrom(phases, poses);
    act = { kind, tl, start: now, rev: reverseOf(phases, tl) };
    stop = null; bank = 0;
  };
  // 動きの時刻 t の姿勢（逆再生の戻りに入っていれば、来た道をたどって構えへ）
  function sample(t) {
    const rv = act.rev;
    if (!rv || t < rv.start) return toV(act.tl.at(t));
    const u = Math.min(1, (t - rv.start) / rv.dur);
    const back = toV(act.tl.at(rv.fwdEnd * (1 - EASE.inOut(u))));
    const w = u * u * u; // 最後だけ、load の姿勢から構えへ寄せる
    return back.map((v, i) => v + (STANCE[i] - v) * w);
  }
  // 動きの経過時間（ヒットストップで止まっていたぶんを引く）
  function elapsed(now) {
    const stopped = stop ? Math.min(stop.sec, Math.max(0, now - stop.at)) : 0;
    return now - act.start - bank - stopped;
  }

  // now: 秒 / dt: 前フレームからの秒
  function update(now) {
    if (debugS != null && act) {
      cur = sample(debugS * act.tl.total);
    } else if (act) {
      const t = elapsed(now);
      cur = sample(t);
      // 終わったら構えへ（load はスイングか見送りまで、そのまま保つ）
      if (t >= act.tl.total && act.kind !== 'load') { act = null; idleSince = now; }
    } else {
      // 構え：バットの先を小さく揺らす（ワグル）。戻った直後は少しずつ揺らし始める
      cur = STANCE.slice();
      const w = Math.min(1, (now - idleSince) / 0.4);
      cur[3] += Math.sin(now * TAU * MB.waggle.hz) * MB.waggle.deg * DEG * w;
    }
    apply(cur);
  }

  apply(cur);
  return {
    update,
    // 投手のリリースが合図：体重を後ろへ、前足を踏み出す（load）
    load(now) { begin('load', [{ name: 'load', ...MB.load }], now); },
    // 指を離した時刻から振り始める。ミートまでの秒数を返す（打球・打球音をこれに合わせる）
    // aim: 狙った位置 { x, y }（世界座標）。rank: 判定（結果ごとにフォロースルーが変わる）
    swing(now, aim = null, rank = 'A') {
      const seq = MB.sequences[MB.resultSequence[rank] ?? 'hit'];
      const poses = aim ? { ...POSES, contact: toO(aimedContact(aim, toV(POSES.contact))) } : POSES;
      begin('swing', seq, now, poses);
      return CONTACT_SEC;
    },
    // 見送り：load だけして、構えへ戻る
    look(now) { begin('reset', MB.sequences.look, now); },
    // 次の球の準備（毎フレーム呼ばれる）：まだ構えに戻っていなければ、いまの姿勢から構えへ戻し始める
    reset(now) {
      if (!act || act.kind === 'reset') return;
      if (act.kind === 'swing') {
        const rs = act.tl.startOf('reset');
        if (rs != null && elapsed(now) >= rs) return; // もう戻り始めている
        if (act.rev) { act.start = now - rs; bank = 0; stop = null; return; } // 保持を切り上げて、逆再生の戻りを始める
      }
      begin('reset', MB.sequences.look, now);
    },
    // ミートの瞬間（at）から sec 秒、スイングを止める（ヒットストップ）
    hitStop(at, sec) {
      if (stop) bank += Math.min(stop.sec, Math.max(0, at - stop.at));
      stop = { at, sec };
    },
    // 連打の間、ミートの瞬間（at）で止めておき、release で続きを振り切る
    hold(at) { this.hitStop(at, Infinity); },
    release(now) { if (stop && stop.sec === Infinity) stop.sec = Math.max(0, now - stop.at); },
    // 確認用：構え→load のあとのスイングを、進み具合 s（0〜1）または秒 sec で止めて見る（rank で結果ごとの動き）
    setDebugProgress(s, aim = null, rank = 'A', sec = null) {
      cur = toV(POSES.load);
      const poses = aim ? { ...POSES, contact: toO(aimedContact(aim, toV(POSES.contact))) } : POSES;
      act = { kind: 'swing', tl: timelineFrom(MB.sequences[MB.resultSequence[rank] ?? 'hit'], poses), start: 0 };
      debugS = sec != null ? Math.min(1, sec / act.tl.total) : s;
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
