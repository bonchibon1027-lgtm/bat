// Pointer Events → game への通知。event.timeStamp を使い、フレーム遅れを避ける
import { CONFIG } from './config.js';

// getGame: 現在のゲームを返す関数（ゲームはモードごとに作り直すため）
// onSkip: 打球のあとの待ちを飛ばしたときに呼ぶ（演出の音を止めるなど）
export function bindInput(element, hud, getGame, onSkip) {
  const sec = (e) => e.timeStamp / CONFIG.time.msPerSec;
  // 打球のあとの待ちを、画面のどこかをタップして飛ばす（捕捉フェーズで、星をつかむ処理より先に）
  document.addEventListener('pointerdown', (e) => {
    const g = getGame();
    if (!g) return;
    g.tap(sec(e)); // 連打待ちのときだけ数える
    if (g.skip(sec(e)) && onSkip) onSkip();
  }, true);
  element.addEventListener('pointerdown', (e) => {
    const g = getGame();
    if (!g) return;
    e.preventDefault();
    element.setPointerCapture(e.pointerId);
    const p = hud.toWindow(e.clientX, e.clientY);
    g.grab(p.x, p.y, sec(e));
  });
  element.addEventListener('pointermove', (e) => {
    const g = getGame();
    if (!g) return;
    const p = hud.toWindow(e.clientX, e.clientY);
    g.move(p.x, p.y, sec(e));
  });
  const up = (e) => {
    const g = getGame();
    if (g) g.release(sec(e));
  };
  element.addEventListener('pointerup', up);
  element.addEventListener('pointercancel', up);
}
