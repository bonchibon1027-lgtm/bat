// 2 本の骨（上腕・前腕）で手を目標へ届かせる計算。肩・ひじは −y 向きが基準
import * as THREE from 'three';

const DOWN = new THREE.Vector3(0, -1, 0);
const EPS = 1e-4;

// shoulder, elbow: 関節の Group / target: 肩の親（胸）座標での手の位置
// a, b: 上腕・前腕の長さ / pole: ひじを向けたい方向（胸座標）
export function solveTwoBone(shoulder, elbow, target, a, b, pole) {
  const s = shoulder.position;
  const toT = target.clone().sub(s);
  const d = Math.min(a + b - EPS, Math.max(Math.abs(a - b) + EPS, toT.length()));
  const dir = toT.normalize();
  const cosA = (a * a + d * d - b * b) / (2 * a * d);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const n = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
  const elbowPos = s.clone().addScaledVector(dir, a * cosA).addScaledVector(n, a * sinA);
  const hand = s.clone().addScaledVector(dir, d);
  const u = elbowPos.clone().sub(s).normalize();
  const f = hand.sub(elbowPos).normalize();
  shoulder.quaternion.setFromUnitVectors(DOWN, u);
  elbow.quaternion.setFromUnitVectors(DOWN, f.applyQuaternion(shoulder.quaternion.clone().invert()));
}
