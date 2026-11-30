// 打者のミートの姿勢を、狙った位置にバットの芯が通るよう作り直す
import { CONFIG } from './config.js';

const BT = CONFIG.batter;
const AIM = BT.aim;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// target: 狙った位置（世界座標 {x, y}、本塁の面 z = 0）/ pose: 標準のミートの姿勢（数値の並び）
// 手の位置 [0〜2]・バットの向き [3]・傾き [4] だけを書き換えた、新しい姿勢を返す。
// 肩から狙いの点へ向けて、腕が届く範囲で手を置き、バットを狙いの点へ向ける
// （届かないほど遠いときは、バットの先のほうで当たる。近すぎるときは、手に近いところで詰まる）
export function aimedContact(target, pose) {
  const v = pose.slice();
  // 世界 → 打者のローカル（打者は y 軸まわりに rotY 回して BT.pos に立っている）
  const dx = target.x - BT.pos[0];
  const dz = -BT.pos[2];
  const t = [
    Math.cos(BT.rotY) * dx - Math.sin(BT.rotY) * dz,
    target.y,
    Math.sin(BT.rotY) * dx + Math.cos(BT.rotY) * dz,
  ];
  const s0 = AIM.shoulder;
  const toT = t.map((c, i) => c - s0[i]);
  const dist = Math.hypot(...toT) || 1e-6;
  const hand = clamp(dist - AIM.sweet, AIM.minHand, AIM.reach); // 肩から手までの距離
  const h = s0.map((c, i) => c + (toT[i] / dist) * hand);       // 手の位置
  const bat = t.map((c, i) => c - h[i]);                        // 手から狙いの点へ
  const len = Math.hypot(...bat) || 1e-6;
  v[0] = h[0]; v[1] = h[1]; v[2] = h[2];
  v[3] = Math.atan2(bat[0], bat[2]);                            // バットの向き（水平）
  v[4] = Math.asin(clamp(bat[1] / len, -1, 1));                 // 傾き
  return v;
}
