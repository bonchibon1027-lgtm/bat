// 確認用の仕組み。?debug=1 のときだけ window.__dbg を作り、?cam=名前 で人物や球場に近づいた固定カメラにする
// ゲームの動きは変えない（調整や画面の確認のためだけに使う）

// ?cam=名前 → [カメラの位置, 見る点]
const CAMS = {
  pitcher: [[3.2, 1.9, -15.2], [0, 1.3, -18.4]],
  batter: [[1.4, 1.5, 2.6], [-0.7, 1.1, 0.1]],
  side: [[-4.2, 1.4, -0.8], [-0.6, 1.0, 0]],
  field: [[0, 38, 30], [0, 0, -70]],
  front: [[1.6, 1.4, -3.2], [-0.7, 1.1, 0.1]],
  top: [[-0.3, 4.2, 0.9], [-0.3, 0, 0.0]],
  play: [[0, 1.6, 3.5], [0, 1.2, -17.4]],
  armF: [[0.7, 1.45, 0.35], [-0.78, 1.25, 0.12]],
  armB: [[-2.3, 1.5, 0.45], [-0.78, 1.25, 0.12]],
  armP: [[-0.6, 1.55, -1.4], [-0.78, 1.25, 0.12]],
};

export function installDebug({ params, debug, sc, batter, audio, now, homeRun, onContact, curPitch, stopLeft }) {
  const cam = CAMS[params.get('cam')];
  if (cam) sc.setOverride(...cam);
  if (!debug) return;
  window.__dbg = {
    homeRun: (at) => homeRun({ at: at ?? now() }),
    swing: () => batter.swing(now()),
    resetSwing: () => batter.reset(),
    swingAt: (progress) => batter.setDebugProgress(progress),
    info: () => sc.info(),
    // 投球中に呼ぶと、その場でホームランのミートを起こす（ヒットストップの確認用）
    fakeHomeRun: () => {
      const at = now();
      const p = curPitch();
      batter.swing(at);
      onContact({ r: { rank: 'S', at, t: p ? p.T : 0, dt: 0, dy: 0 }, delay: 0, combo: 0 });
    },
    stopUntil: stopLeft,
    sounds: () => audio.loaded(),
    soundLog: () => audio.log(),
    clearSoundLog: () => audio.clearLog(),
  };
}
