// ハイスコアの保存（localStorage）。読み書きに失敗しても遊べるようにする
import { CONFIG } from './config.js';

const key = (mode) => CONFIG.storageKeyPrefix + mode;

export function loadHighscore(mode) {
  try {
    const v = Number(localStorage.getItem(key(mode)));
    return Number.isFinite(v) ? v : 0;
  } catch {
    return 0;
  }
}

export function loadAllHighscores() {
  return Object.fromEntries(Object.keys(CONFIG.modes).map((m) => [m, loadHighscore(m)]));
}

export function saveHighscore(mode, score) {
  const before = loadHighscore(mode);
  const isNew = score > before;
  if (isNew) {
    try { localStorage.setItem(key(mode), String(score)); } catch { /* 保存できなくても続行 */ }
  }
  return { best: Math.max(before, score), isNew };
}
