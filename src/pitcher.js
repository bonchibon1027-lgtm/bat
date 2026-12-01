// 投手：人体モデルに帽子・グラブ・ボールを付け、キーフレームで投球フォームを動かす
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { createHumanoid, std, applyPose, clamp01, smoothK } from './humanoid.js';
import { createCurve } from './pitchCurve.js';

const P = CONFIG.pitcher;
const M = P.motion;
const K = M.keys;
const R = CONFIG.body.headR;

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

  // 構え→足上げ→テイクバック→リリース→フォロースルーを、止まらずにつなぐ 1 本の曲線（時刻は、ワインドアップ開始からの秒）
  const wind = CONFIG.timing.windupSec;
  const curve = createCurve(
    [K.SET, K.LIFT, K.BACK, K.REL, K.FINISH],
    [0, M.split[0] * wind, M.split[1] * wind, wind, wind + M.releaseSec],
  );

  // phase: 'SET' | 'WINDUP' | 'PITCH' | 'HIT' | 'END' ／ progress: 0〜1 ／ dt: 前フレームからの秒
  function pose(phase, progress = 0, dt = 0) {
    const p = clamp01(progress);
    if (phase === 'WINDUP') {
      applyPose(h, curve(p * wind), 1, true);
    } else if (phase === 'PITCH' && progress < 1) {
      applyPose(h, curve(wind + p * M.releaseSec), 1, true);
    } else if (phase === 'PITCH' || phase === 'HIT' || phase === 'END') {
      applyPose(h, K.RECOVER, 1 - Math.exp(-M.settleRate * dt), true); // 投げきったら、打者の方を向いて自然に立ち直る
    } else {
      applyPose(h, K.SET, smoothK(dt), true);
    }
    // 足首で、ももの開きを打ち消して靴が横に倒れないようにする
    h.ankleL.rotation.z = -h.hipL.rotation.z;
    h.ankleR.rotation.z = -h.hipR.rotation.z;
    ball.visible = phase === 'SET' || phase === 'WINDUP';
  }

  applyPose(h, K.SET, 1, true);
  return { pose, releaseSec: M.releaseSec, group: h.root, head: h.head };
}
