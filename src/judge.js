// 判定・得点・終了ランク（純粋関数。DOM と three は使わない）
import { CONFIG } from './config.js';

const J = CONFIG.judge;
const T = CONFIG.timing;
const ORDER = ['S', 'A', 'B', 'C', 'FOUL'];
const BASE = Object.fromEntries(J.ranks.map((r) => [r.rank, r.points]));
const COMBO_RANKS = ['S', 'A', 'B'];

// S・A・B だけ judgeScale を掛ける。C 以下の境界は全モード共通
function limit(def, key, scale) {
  return def[key] * (def.rank === 'C' ? 1 : scale);
}

export function rankByTime(absDt, scale = 1) {
  for (const r of J.ranks) {
    if (absDt <= limit(r, 'dt', scale) + J.epsilon) return r.rank;
  }
  return absDt <= T.swingWindowSec + J.epsilon ? 'FOUL' : 'MISS';
}

export function rankByDist(d, scale = 1) {
  for (const r of J.ranks) {
    if (d <= limit(r, 'd', scale) + J.epsilon) return r.rank;
  }
  return d <= J.contactD + J.epsilon ? 'FOUL' : 'MISS';
}

// 悪いほうのランクを返す（S > A > B > C > FOUL）
function worse(a, b) {
  return ORDER.indexOf(a) >= ORDER.indexOf(b) ? a : b;
}

// held: 離した瞬間に星をつかんでいたか / dt: 離した時刻 − T（秒）/ d: 位置誤差
export function judge({ held, dt, d, scale = 1 }) {
  if (!held) return 'LOOKED';
  if (Math.abs(dt) > T.swingWindowSec + J.epsilon) return 'MISS';
  if (d > J.contactD + J.epsilon) return 'MISS';
  return worse(rankByTime(Math.abs(dt), scale), rankByDist(d, scale));
}

// 得点 = 基本点 × コンボ倍率。今回の球の倍率で計算してから、次のコンボを返す
export function scoreFor(rank, combo) {
  const base = BASE[rank] ?? 0;
  const mult = 1 + CONFIG.combo.step * Math.min(combo, CONFIG.combo.max);
  return {
    points: Math.round(base * mult),
    nextCombo: COMBO_RANKS.includes(rank) ? combo + 1 : 0,
  };
}

export function endRank(total) {
  for (const e of CONFIG.endRanks) {
    if (total >= e.min) return e.rank;
  }
  return 'D';
}
