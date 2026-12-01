// 投球フォームをなめらかにつなぐ曲線（純粋関数）。
// キーフレームごとに止まらず、足上げ→テイクバック→リリース→フォロースルーを 1 本の動きで通す（Hermite 補間）
// poses: キーフレームの姿勢の配列 / times: それぞれの時刻（秒、昇順）。最初と最後は静止から始まり、静止で終わる
export function createCurve(poses, times) {
  const keys = [...new Set(poses.flatMap((p) => Object.keys(p)))];
  const n = poses.length;
  const v = (i, k) => poses[i][k] ?? 0;
  // 各キーでの速度（前後のキーの差を、時間の差で割る。両端は 0）
  const slope = (i, k) => {
    if (i === 0 || i === n - 1) return 0;
    return (v(i + 1, k) - v(i - 1, k)) / (times[i + 1] - times[i - 1]);
  };
  return function at(t) {
    const out = {};
    const tt = Math.min(times[n - 1], Math.max(times[0], t));
    let i = 0;
    while (i < n - 2 && tt > times[i + 1]) i += 1;
    const h = times[i + 1] - times[i];
    const u = (tt - times[i]) / h;
    const u2 = u * u;
    const u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1;
    const h10 = u3 - 2 * u2 + u;
    const h01 = -2 * u3 + 3 * u2;
    const h11 = u3 - u2;
    keys.forEach((k) => {
      out[k] = h00 * v(i, k) + h10 * h * slope(i, k) + h01 * v(i + 1, k) + h11 * h * slope(i + 1, k);
    });
    return out;
  };
}
