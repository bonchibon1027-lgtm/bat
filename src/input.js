// Pointer Events → game への通知。event.timeStamp を使い、フレーム遅れを避ける
// 星は指の少し上に出す（touch.js）。指で星・輪・球が隠れないように
import { CONFIG } from './config.js';
import { starFromFinger } from './touch.js';

// getGame: 現在のゲームを返す関数（ゲームはモードごとに作り直すため）
// onSkip: 打球のあとの待ちを飛ばしたときに呼ぶ（演出の音を止めるなど）
export function bindInput(element, hud, getGame, onSkip) {
  const sec = (e) => e.timeStamp / CONFIG.time.msPerSec;
  const nowSec = () => performance.now() / CONFIG.time.msPerSec;
  let finger = null; // つかんでいるあいだの、指の位置（窓座標）
  let grabAt = 0;

  // 指の位置から星の位置を決め、game に伝える
  function pushStar(g, t) {
    const s = starFromFinger(finger, t - grabAt);
    g.move(s.x, s.y, t);
  }
  // つかんだ直後、指が動かなくても星が浮き上がるよう、毎フレーム伝える
  function lift() {
    const g = getGame();
    if (!finger || !g) return;
    const t = nowSec();
    pushStar(g, t);
    if (t - grabAt < CONFIG.touch.liftSec) requestAnimationFrame(lift);
  }

  // 打球のあとの待ちを、画面のどこかをタップして飛ばす（捕捉フェーズで、星をつかむ処理より先に）
  document.addEventListener('pointerdown', (e) => {
    const g = getGame();
    if (g && g.skip(sec(e)) && onSkip) onSkip();
  }, true);
  element.addEventListener('pointerdown', (e) => {
    const g = getGame();
    if (!g) return;
    e.preventDefault();
    element.setPointerCapture(e.pointerId);
    const p = hud.toWindow(e.clientX, e.clientY);
    g.grab(p.x, p.y, sec(e));
    if (g.view().star.held) {
      finger = p;
      grabAt = sec(e);
      requestAnimationFrame(lift);
    }
  });
  element.addEventListener('pointermove', (e) => {
    const g = getGame();
    if (!g || !finger) return;
    finger = hud.toWindow(e.clientX, e.clientY);
    pushStar(g, sec(e));
  });
  const up = (e) => {
    finger = null;
    const g = getGame();
    if (g) g.release(sec(e));
  };
  element.addEventListener('pointerup', up);
  element.addEventListener('pointercancel', up);
}
