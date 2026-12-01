import { CONFIG } from './config.js';
// 確認用の仕組み。?debug=1 のときだけ window.__dbg を作り、?cam=名前 で人物や球場に近づいた固定カメラにする
// ゲームの動きは変えない（調整や画面の確認のためだけに使う）

// ?cam=名前 → [カメラの位置, 見る点]
const CAMS = {
  pitcher: [[3.2, 1.9, -15.2], [0, 1.3, -18.4]],
  mound: [[0.5, 1.3, -14.6], [0, 1.0, -18.4]], // 本塁側から投手を正面に見る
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

export function installDebug({ params, debug, sc, batter, actors, audio, hud, ball, now, getQuad, homeRun, onContact, curPitch, stopLeft }) {
  const cam = CAMS[params.get('cam')];
  if (cam) sc.setOverride(...cam);
  if (!debug) return;
  window.__dbg = {
    homeRun: (at) => homeRun({ at: at ?? now() }),
    swing: () => batter.swing(now()),
    resetSwing: () => batter.reset(),
    swingAt: (progress, aim) => batter.setDebugProgress(progress, aim),
    // 投手の姿勢の確認：phase = SET / WINDUP / PITCH / HIT、progress = 0〜1（フレームごとに呼ぶと保たれる）
    pitchPose: (phase, progress) => { window.__pp = [phase, progress]; },
    // 投手の動きを、ワインドアップ開始から t 秒ぶん 60fps で進めた姿勢にして止める（動きのつながりの確認）
    pitchSim: (t, flight = 1.2) => {
      window.__ppHold = true;
      const W = CONFIG.timing.windupSec;
      actors.pose('SET', 0, 1);
      for (let x = 0; x <= t + 1e-9; x += 1 / 60) {
        if (x < W) actors.pose('WINDUP', x / W, 1 / 60);
        else if (x < W + flight) actors.pose('PITCH', (x - W) / actors.releaseSec, 1 / 60);
        else actors.pose('HIT', 0, 1 / 60);
      }
    },
    batWorld: () => batter.batWorld(),
    bodyLocal: () => batter.bodyLocal(),
    info: () => sc.info(),
    // 投球中に呼ぶと、その場で指定ランクのミートを起こす（演出の確認用）
    fakeContact: (rank = 'S', combo = 0) => {
      const at = now();
      const p = curPitch();
      batter.swing(at);
      onContact({ r: { rank, at, t: p ? p.T : 0, dt: 0.02, dy: 0 }, delay: 0, combo });
    },
    fakeHomeRun: () => window.__dbg.fakeContact('S'),
    // 結果が出たときの画面演出（星のはじけ・文字のはね・得点・コンボ）を直接起こす
    celebrate: (rank, combo, sx = 1.5, sy = 1.5) => hud.celebrate({ combo }, { rank, sx, sy }),
    // 3D の球が画面のどこに見えているか（px）と、いまの球のアイコンの中心（px）。着地で一致するかの確認用
    ballScreen: () => sc.toScreen(ball.position()),
    iconCenter: () => {
      const ic = document.querySelector('.icon');
      const r = ic.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    },
    quad: () => getQuad(),
    // カメラの位置・向き・画角（なめらかさの確認用）
    camera: () => {
      const c = sc.camera;
      return { p: c.position.toArray(), q: c.quaternion.toArray(), fov: c.fov };
    },
    stopUntil: stopLeft,
    sounds: () => audio.loaded(),
    soundLog: () => audio.log(),
    clearSoundLog: () => audio.clearLog(),
    liveSounds: (group) => audio.liveCount(group),
  };
}
