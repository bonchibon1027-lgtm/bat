// バラエティモードの得点ルール（純粋関数。DOM と three は使わない）
// 球の種類（kind）と判定ランクから、結果（outcome）・得点・コンボ・ミス・ゲームオーバーを決める
import { CONFIG } from './config.js';
import { scoreFor } from './judge.js';

const V = CONFIG.variety;
const CONTACT = ['S', 'A', 'B', 'C', 'FOUL'];
const NO_HIT = ['MISS', 'LOOKED', 'C']; // エンドレスで「ミス」に数える判定
export const isContact = (rank) => CONTACT.includes(rank);

const plain = (rank, combo, mult = 1) => {
  const s = scoreFor(rank, combo);
  return { outcome: 'score', points: Math.round(s.points * mult), nextCombo: s.nextCombo, miss: NO_HIT.includes(rank), gameOver: false, pending: false };
};

export function resolve(kind, rank, combo) {
  const k = V.kinds[kind] ?? V.kinds.ball;
  const hit = isContact(rank);
  const res = (outcome, points, nextCombo, extra = {}) => ({ outcome, points, nextCombo, miss: false, gameOver: false, pending: false, ...extra });
  if (k.rule === 'avoid') {
    if (hit) return res('penalty', k.penalty, 0, { miss: true });
    return rank === 'LOOKED' ? res('nice', k.lookBonus, combo + 1) : res('safe', 0, combo);
  }
  if (k.rule === 'bomb') {
    if (hit) return res('boom', 0, 0, { gameOver: true });
    return rank === 'LOOKED' ? res('nice', k.lookBonus, combo + 1) : res('safe', 0, combo);
  }
  if (k.rule === 'heavy' && hit) return res('mash', 0, combo, { pending: true });
  return plain(rank, combo, k.mult ?? 1);
}

// 連打の結果：成功なら元の当たりの得点 × 倍率で打球が飛ぶ。失敗なら不発
export function resolveMash(rank, combo, success) {
  if (!success) return { outcome: 'dud', points: 0, nextCombo: 0, miss: true, gameOver: false, pending: false };
  return plain(rank, combo, V.kinds.bowling.mult);
}

// 重みつきで球の種類を選ぶ（r は 0〜1 の乱数）
export function pickKind(r) {
  const entries = Object.entries(V.kinds);
  const total = entries.reduce((a, [, k]) => a + k.weight, 0);
  let x = r * total;
  for (const [name, k] of entries) {
    x -= k.weight;
    if (x < 0) return name;
  }
  return 'ball';
}
