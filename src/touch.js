// 指の位置から星の位置を決める（星は指の少し上に表示する。指で星・輪・球が隠れないように）
// 純粋な計算（DOM を使わない）。窓座標（y は上向き）で、クランプは game.js がする
import { CONFIG } from './config.js';

const T = CONFIG.touch;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => t * t * (3 - 2 * t);

// 指の高さ y でのずらす量（マス）。低い段では小さく、高いところでは offsetY（低い段にも星が届く）
export function offsetAt(y) {
  return T.offsetY * ease(clamp01((y - T.taperFrom) / (T.taperTo - T.taperFrom)));
}

// finger: 指の位置 { x, y } / sinceGrab: つかんでからの秒（つかんだ直後は星が指の下から浮き上がる）
export function starFromFinger(finger, sinceGrab) {
  const lift = ease(clamp01(sinceGrab / T.liftSec));
  return { x: finger.x, y: finger.y + offsetAt(finger.y) * lift };
}
