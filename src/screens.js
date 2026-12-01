// タイトル画面と結果画面（DOM）
import { CONFIG } from './config.js';
import { STORY } from './config/story.js';
import { CREDITS, CREDITS_OTHER } from './credits.js';

const base = import.meta.env.BASE_URL;
// ストーリーのボタンに入れる立ち絵（画像がなければ外す）
const storyFace = (i, side) => `<img class="story-face ${side}" src="${base}${STORY.chars.dir}${STORY.titleFaces[i]}.png" alt="" onerror="this.remove()">`;
// 横いっぱいのボタン（バラエティ）は一番下に並べる
const MODE_KEYS = Object.keys(CONFIG.modes).sort((a, b) => Boolean(CONFIG.modes[a].wide) - Boolean(CONFIG.modes[b].wide));
// 1 ファイル版（make-single）では画像を埋め込んで window.__ASSETS__ に入れる
const logoSrc = () => window.__ASSETS__?.logo ?? `${base}logo.png`;

// クレジット画面（CC BY の素材は、作者名とライセンスの表示が条件）
function creditsHtml() {
  const rows = CREDITS.map((c) => `
    <li><b>${c.use}</b><br>
      <a href="${c.url}" target="_blank" rel="noopener">${c.title}</a> / ${c.author} /
      <a href="${c.licenseUrl}" target="_blank" rel="noopener">${c.license}</a>${c.changes ? `（改変：${c.changes}）` : ''}</li>`).join('');
  const others = CREDITS_OTHER.map((c) => `<li><b>${c.use}</b>：${c.note}</li>`).join('');
  return `
    <div class="card credits">
      <div class="mode-name">クレジット</div>
      <div class="credits-list"><ul>${rows}${others}</ul></div>
      <div class="actions"><button class="btn ghost" data-act="back">もどる</button></div>
    </div>`;
}

export function showTitle(root, { highscores = {}, onPick, onStory }) {
  const render = () => {
    root.innerHTML = `
      <img class="logo" src="${logoSrc()}" alt="スカッとバット">
      <div class="modes">
        <button class="btn mode wide story-btn" data-act="story">
          ${storyFace(0, 'l')}<span class="story-text"><span class="label">ストーリー</span><small>${STORY.title}</small></span>${storyFace(1, 'r')}
        </button>
        ${MODE_KEYS.map((k) => `
          <button class="btn mode${CONFIG.modes[k].wide ? ' wide' : ''}" data-mode="${k}">
            <span class="label">${CONFIG.modes[k].label}</span>
            <small>ハイスコア ${highscores[k] ?? 0}</small>
          </button>`).join('')}
      </div>
      <button class="link" data-act="credits">クレジット</button>`;
  };
  render();
  root.onclick = (e) => {
    const act = e.target.closest('button[data-act]');
    if (act && act.dataset.act === 'story') { if (onStory) onStory(); return; }
    if (act && act.dataset.act === 'credits') { root.innerHTML = creditsHtml(); return; }
    if (act && act.dataset.act === 'back') { render(); return; }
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
      ${d.cause ? `<div class="cause">${CONFIG.variety.causes[d.cause] ?? ''}</div>` : ''}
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
