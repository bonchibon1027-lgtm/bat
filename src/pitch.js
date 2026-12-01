// 投球の生成と軌道（純粋関数。DOM と three は使わない）
import { CONFIG } from './config.js';
import { pickKind } from './rules.js';

const W = CONFIG.window;
const F = CONFIG.field;
const I = CONFIG.icon;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// 窓の 9 マスからランダムに 1 つ選ぶ（直前と同じマスは選ばない）
function pickCell(prevCell, rng) {
  const cells = [];
  for (let row = 0; row < W.cells; row++) {
    for (let col = 0; col < W.cells; col++) {
      if (prevCell && prevCell.col === col && prevCell.row === row) continue;
      cells.push({ col, row });
    }
  }
  return cells[Math.floor(rng() * cells.length)];
}

// 飛行時間 T（秒）。10球モードはレベル、エンドレスは球数で決まる
export function flightTime(index, mode) {
  if (mode.pitches == null) {
    return Math.max(mode.flightMin, mode.flightStart - mode.flightStep * (index - 1));
  }
  const table = mode.flightTimeByLevel;
  const level = Math.min(table.length - 1, Math.floor((index - 1) / 2));
  return table[level];
}

// 球種：breakingFrom 球目以降に breakingRate の割合で変化球。内訳はカーブとフォークが半々
function pickType(index, m, rng) {
  if (m.breakingFrom == null || index < m.breakingFrom) return 'straight';
  if (rng() >= m.breakingRate) return 'straight';
  return rng() < 0.5 ? 'curve' : 'fork';
}

// mode は CONFIG.modes のキー（'easy' など）
// forceKind：確認用に球の種類を決め打ちする（バラエティモードのみ）
export function createPitch(index, prevCell, rng, mode, forceKind = null) {
  const m = CONFIG.modes[mode];
  const cell = pickCell(prevCell, rng);
  const jitter = CONFIG.targetJitter;
  const target = {
    x: (2 * cell.col + 1) / 2 + (rng() * 2 - 1) * jitter,
    y: (2 * cell.row + 1) / 2 + (rng() * 2 - 1) * jitter,
  };
  // バラエティモード：球の種類（最初の数球は普通の球）。ほかのモードは乱数を増やさない
  const kind = forceKind && m.variety ? forceKind : m.variety && index > CONFIG.variety.firstPlain ? pickKind(rng()) : 'ball';
  const kc = CONFIG.variety.kinds[kind];
  const T = flightTime(index, m) * (kc.tScale ?? 1);
  const sd = CONFIG.speedDisplay;
  return {
    index,
    cell,
    target,
    T,
    kind,
    type: kc.type ?? pickType(index, m, rng),
    speedKmh: Math.round(sd.base + (sd.refFlight - T) * sd.perSec),
  };
}

// 球を放ってから t 秒後、アイコンが窓のどこにあるか（窓座標）
export function iconPos(pitch, t) {
  const type = CONFIG.pitchTypes[pitch.type];
  const s = clamp(t / pitch.T, 0, 1);
  const f = 1 - Math.pow(s, type.k);
  // 変化球の出だしは、かならず窓の中（窓の外から急に現れない）。外にはみ出す分は、はみ出さない位置までに縮める
  const lo = I.radius;
  const hi = W.cells - I.radius;
  const ox = clamp(pitch.target.x + type.offset[0], lo, hi) - pitch.target.x;
  const oy = clamp(pitch.target.y + type.offset[1], lo, hi) - pitch.target.y;
  // バラエティのフォーク：枠の中から始まり、届く前に枠の下へ沈む（枠の中で待っても打てない）
  if (pitch.kind === 'fork') {
    const sk = CONFIG.variety.forkSink;
    return { x: pitch.target.x, y: pitch.target.y + (sk.to - pitch.target.y) * Math.pow(s, sk.k) };
  }
  // くねくね：横に揺れながら、近づくほど揺れが小さくなる
  const sway = pitch.type === 'wiggle' ? CONFIG.variety.wiggle.amp * (1 - s) * Math.sin(2 * Math.PI * CONFIG.variety.wiggle.freq * t) : 0;
  return {
    x: pitch.target.x + ox * f + sway,
    y: pitch.target.y + oy * f,
  };
}

// 輪の半径。t = T で球と同じ大きさ、以後は同じ式で縮み続ける（下限あり）
export function ringRadius(t, T) {
  const r = I.radius + (I.ringStart - I.radius) * (1 - t / T);
  return Math.max(I.ringMin, r);
}

// 窓座標 → 3D のホームプレートの面（z = 0）上の点（メートル）
// quad（4 隅の 3D 座標 { bl, br, tl, tr }。at(x, y) があればそれで正確に）を渡すと、窓の各点が画面で見えている位置に球が着くように対応づける
// （本物のストライクゾーンの大きさではなく、画面に重ねた窓の大きさに合わせる。scene.js の zoneQuad で作る）
export function windowToWorld(x, y, quad = null) {
  if (quad && quad.at) return quad.at(x, y);
  if (quad) {
    const u = x / W.cells;
    const v = y / W.cells;
    const mix = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });
    return mix(mix(quad.bl, quad.br, u), mix(quad.tl, quad.tr, u), v);
  }
  const mid = W.cells / 2;
  return {
    x: ((x - mid) / W.cells) * F.zoneWidth,
    y: F.zoneBottom + (y / W.cells) * F.zoneHeight,
    z: 0,
  };
}

// 3D の球の位置。リリース点から着弾点への直線補間に、アイコンとの差（変化球の分）を足す
export function ballPos(pitch, t, quad = null) {
  // 投手の手の位置（リリースの瞬間）があればそこから。なければ決まった位置（マシンなど）
  const [rx, ry, rz] = pitch.releasePos ? [pitch.releasePos.x, pitch.releasePos.y, pitch.releasePos.z] : F.releasePoint;
  const release = { x: rx, y: ry, z: rz };
  const s = clamp(t / pitch.T, 0, 1);
  const end = windowToWorld(pitch.target.x, pitch.target.y, quad);
  const ip = iconPos(pitch, t);
  const icon = windowToWorld(ip.x, ip.y, quad);
  return {
    x: release.x + (end.x - release.x) * s + (icon.x - end.x),
    // 球が地面に埋まらないよう、中心の高さは球の半径以上にする
    y: Math.max(F.ballRadius, release.y + (end.y - release.y) * s + (icon.y - end.y)),
    z: release.z + (end.z - release.z) * s,
  };
}
