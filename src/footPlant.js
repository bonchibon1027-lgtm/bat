// 足を地面に固定する（踏み込んだ足を軸に、体を前へ出す）。脚の 2 本の骨を、足首が目標に届くように曲げる
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { solveTwoBone } from './ik.js';

const B = CONFIG.body;

export function createFootPlant(h) {
  const legs = { L: { hip: h.hipL, knee: h.kneeL, ankle: h.ankleL }, R: { hip: h.hipR, knee: h.kneeR, ankle: h.ankleR } };

  // いまの姿勢での、足首の世界の位置と向きを覚える（groundY があれば、高さはそこへそろえる）
  function capture(side, groundY = null) {
    h.root.updateMatrixWorld(true);
    const a = legs[side].ankle;
    const pos = a.getWorldPosition(new THREE.Vector3());
    if (groundY != null) pos.y = groundY;
    return { pos, quat: a.getWorldQuaternion(new THREE.Quaternion()) };
  }

  // 足首を target（capture の結果）に置く。w：0〜1（いまの姿勢と混ぜる割合）、pole：ひざを向ける方向（腰の座標）
  function plant(side, target, w, pole) {
    if (w <= 0) return;
    const l = legs[side];
    h.root.updateMatrixWorld(true);
    const hip0 = l.hip.quaternion.clone();
    const knee0 = l.knee.quaternion.clone();
    const ankle0 = l.ankle.quaternion.clone();
    solveTwoBone(l.hip, l.knee, h.pelvis.worldToLocal(target.pos.clone()), B.thigh, B.shin, pole);
    l.hip.quaternion.slerpQuaternions(hip0, l.hip.quaternion.clone(), w);
    l.knee.quaternion.slerpQuaternions(knee0, l.knee.quaternion.clone(), w);
    // 靴の向きは、置いたときのまま（地面に平らに）
    h.root.updateMatrixWorld(true);
    const want = l.knee.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(target.quat.clone());
    l.ankle.quaternion.slerpQuaternions(ankle0, want, w);
  }

  return { capture, plant };
}
