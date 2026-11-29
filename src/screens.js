// タイトル画面と結果画面（DOM）
import { CONFIG } from './config.js';

const base = import.meta.env.BASE_URL;
const MODE_KEYS = Object.keys(CONFIG.modes);
// 1 ファイル版（make-single）では画像を埋め込んで window.__ASSETS__ に入れる
const logoSrc = () => window.__ASSETS__?.logo ?? `${base}logo.png`;

export function showTitle(root, { highscores = {}, onPick, stage, onStage }) {
  const stages = CONFIG.stages.order;
  root.innerHTML = `
    <img class="logo" src="${logoSrc()}" alt="スカッとバット">
    <div class="stage-label">背景</div>
    <div class="stages">
      ${stages.map((k) => `
        <button class="chip ${k === stage ? 'on' : ''}" data-stage="${k}">${CONFIG.stages[k].label}</button>`).join('')}
    </div>
    <div class="modes">
      ${MODE_KEYS.map((k) => `
        <button class="btn mode" data-mode="${k}">
          <span class="label">${CONFIG.modes[k].label}</span>
          <small>ハイスコア ${highscores[k] ?? 0}</small>
        </button>`).join('')}
    </div>`;
  root.onclick = (e) => {
    const st = e.target.closest('button[data-stage]');
    if (st && onStage) { onStage(st.dataset.stage); return; }
    const b = e.target.closest('button[data-mode]');
    if (b && onPick) onPick(b.dataset.mode);
  };
}

export function showResult(root, d) {
  const m = CONFIG.modes[d.mode];
  const endless = m.pitches == null;
  const rankLine = endless
    ? `<div class="rank">${d.pitches} 球</div>`
    : `<div class="rank">${d.rank}</div>`;
  root.innerHTML = `
    <div class="card">
      <div class="mode-name">${m.label}</div>
      ${rankLine}
      <div class="total">${d.score} 点</div>
      <ul class="stats">
        <li>ホームラン <b>${d.homeRuns}</b></li>
        <li>最大コンボ <b>${d.maxCombo}</b></li>
        ${endless ? `<li>ミス <b>${d.misses}</b></li>` : ''}
      </ul>
      <div class="best ${d.isNew ? 'new' : ''}">
        ${d.isNew ? 'ハイスコア更新！ ' : 'ハイスコア '}${d.best} 点
      </div>
      <div class="actions">
        <button class="btn" data-act="retry">もう一度</button>
        <button class="btn ghost" data-act="title">タイトルへ</button>
      </div>
    </div>`;
  root.onclick = (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    if (b.dataset.act === 'retry' && d.onRetry) d.onRetry();
    if (b.dataset.act === 'title' && d.onTitle) d.onTitle();
  };
}
