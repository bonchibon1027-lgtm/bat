// モーションの小さなエンジン（純粋関数。three と DOM を使わない）
// ポーズ（関節チャンネル → 角度［度］）をデータで持ち、局面ごとに「時間・イージング」で補間する。
// 下半身から順に遅らせる（チャンネルのグループごとに開始をずらす＝キネマティックチェーン）
const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

export const EASE = {
  linear: (u) => u,
  none: (u) => u,
  in: (u) => u * u * u,
  out: (u) => 1 - Math.pow(1 - u, 3),
  inOut: (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2),
  smooth: (u) => u, // 実際の補間は createTimeline の中（となりの局面と速さをつなぐ）
  // 少し行きすぎてから戻る（係数 1.7 ≒ 10% のオーバーシュート）
  outBack: (u) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); },
};
const clamp01 = (v) => Math.min(1, Math.max(0, v));

// poses の各ポーズを base（構え）で補い、角度をラジアンにする。linear に挙げたチャンネル（長さ・向きの成分）はそのまま
// 値が配列のときは、名前に 0, 1, 2 … を付けたチャンネルに分ける（例：hands: [x, y, z] → hands0, hands1, hands2）
export function resolvePoses(poses, baseName, linear = ['drop']) {
  const flat = (p) => Object.fromEntries(Object.entries(p).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x, i) => [`${k}${i}`, x]) : [[k, v]])));
  const isLinear = (k) => linear.some((l) => k === l || (k.startsWith(l) && /^\d+$/.test(k.slice(l.length))));
  const base = flat(poses[baseName]);
  const out = {};
  Object.entries(poses).forEach(([name, p]) => {
    if (name.startsWith('_')) return;
    const full = { ...base, ...flat(p) };
    out[name] = Object.fromEntries(Object.entries(full).map(([k, v]) => [k, isLinear(k) ? v : v * DEG]));
  });
  out._linear = Object.keys(out[baseName]).filter(isLinear);
  return out;
}

// 局面の並び（phases：{ name, duration, ease, pose }）と、ポーズ（ラジアン済み）から、時刻 τ の姿勢を返す関数を作る。
// from：最初の局面の前の姿勢。chain：グループ名 → 遅れ（ms）、groups：グループ名 → チャンネルの配列
// scale：局面名 → 時間の倍率（球種ごとの違いなど）
// fromPose：最初の姿勢を、名前ではなく値で渡す（いまの姿勢からつなぐとき）
// catchUp：true なら、遅れて動き出した関節も局面の終わりには追いつく（スイングでバットが最後に追いつく）
export function createTimeline({ phases, poses, from, fromPose = null, chain = {}, groups = {}, scale = {}, catchUp = false }) {
  const list = [];
  let t = 0;
  phases.forEach((ph) => {
    const d = ph.duration * (scale[ph.name] ?? 1);
    list.push({ ...ph, start: t, end: t + d, dur: d });
    t += d;
  });
  const total = t;
  const delayOf = {};
  Object.entries(groups).forEach(([g, chs]) => chs.forEach((c) => { delayOf[c] = (chain[g] ?? 0) / 1000; }));
  const start = fromPose ?? poses[from];
  const linearSet = new Set(poses._linear ?? ['drop']);
  const channels = [...new Set([...Object.keys(start), ...list.flatMap((ph) => Object.keys(poses[ph.pose]))])];

  // チャンネル c の、各局面の終わりの値（回転は近いほうの向きへ。長さ・向きの成分はそのまま）
  function keys(c) {
    const v = [start[c] ?? 0];
    list.forEach((ph) => {
      const prev = v[v.length - 1];
      let target = poses[ph.pose][c] ?? prev;
      const d = prev - target;
      if (!linearSet.has(c) && Math.abs(d) > Math.PI + 1e-6) target += TAU * Math.round(d / TAU);
      v.push(target);
    });
    return v;
  }
  const smooth = (k) => list[k]?.ease === 'smooth';
  const T = [0, ...list.map((ph) => ph.end)]; // 局面の境目の時刻

  function at(tau) {
    const out = {};
    channels.forEach((c) => {
      const dl = delayOf[c] ?? 0;
      const tc = catchUp ? tau : tau - dl;
      const V = keys(c);
      if (tc <= 0) { out[c] = V[0]; return; }
      const k = list.findIndex((ph) => tc < ph.end);
      if (k < 0) { out[c] = V[V.length - 1]; return; }
      const ph = list[k];
      // catchUp：chain の局面だけ、遅れ dl だけ遅く動き出し、局面の終わりで追いつく
      const w = catchUp && ph.chain ? Math.min(dl, ph.dur * 0.8) : 0;
      const u = ph.dur > 0 ? clamp01((tc - ph.start - w) / (ph.dur - w)) : 1;
      const a = V[k];
      const b = V[k + 1];
      if (!smooth(k)) { out[c] = a + (b - a) * (EASE[ph.ease] ?? EASE.linear)(u); return; }
      // smooth：となりの局面も smooth なら、速さが途切れないようにつなぐ（エルミート補間）。端では止まる
      const m0 = smooth(k - 1) ? ((b - V[k - 1]) / (T[k + 1] - T[k - 1])) * ph.dur : 0;
      const m1 = smooth(k + 1) ? ((V[k + 2] - a) / (T[k + 2] - T[k])) * ph.dur : 0;
      const u2 = u * u;
      const u3 = u2 * u;
      out[c] = (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b + (u3 - u2) * m1;
    });
    return out;
  }

  // 局面の名前 → 開始時刻（イベントの時刻などに使う）
  const startOf = (name) => list.find((ph) => ph.name === name)?.start ?? null;
  const endOf = (name) => list.find((ph) => ph.name === name)?.end ?? null;
  return { at, total, startOf, endOf, phases: list };
}
