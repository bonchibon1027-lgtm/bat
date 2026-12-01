// ストーリーの各種カード：エンディング一覧・エンディング到達・ゲームクリア・試合結果（DOM）
import { STORY } from '../config/story.js';
import { condRows } from './engine.js';

// ソラの気持ち（エンディングの説明）。\n で改行
const descHtml = (d) => esc(d).replace(/\\n/g, '<br>');
export const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

// card(html): カードを出して要素を返す / screen: カードを載せる板 / getScript()・getProgress(): いまの台本・進行 / save(): 進行の保存
export function createCards({ card, screen, getScript, getProgress, save, playSe }) {
  // エンディング一覧：見たものは名前、まだのものはヒント
  // onPlay：開発者用。渡すと、各エンディングの行をタップして、そのエンディングを直接見られる
  function endingList(onBack, onPlay = null) {
    const script = getScript();
    const seen = getProgress().endings;
    const all = Object.values(script.endings);
    const got = all.filter((e) => seen.includes(e.id)).length;
    const dev = onPlay ? (e) => ` data-play="${e.id}"` : () => '';
    const rows = all.map((e, i) => (seen.includes(e.id)
      ? `<div class="end-row got"${dev(e)}><b>${i + 1}. ${esc(e.name)}</b>${e.desc ? `<p class="end-desc">${descHtml(e.desc)}</p>` : ''}</div>`
      : `<div class="end-row"${dev(e)}><b>${i + 1}. ？？？</b><small>ヒント：${esc(e.hint)}</small>${onPlay ? `<small class="dev-id">開発者：タップで「${esc(e.name)}」を見る</small>` : ''}</div>`)).join('');
    const c = card(`
      <div class="mode-name">エンディング ${got} / ${all.length}</div>
      ${got === all.length && all.length ? '<div class="end-complete">★ COMPLETE ★</div>' : ''}
      <div class="story-list">${rows || '<p>エンディングがありません。</p>'}</div>
      <div class="actions"><button class="btn ghost" data-act="back">もどる</button></div>`);
    c.onclick = (e) => {
      if (e.target.closest('button')) { onBack(); return; }
      const row = e.target.closest('[data-play]');
      if (row && onPlay) onPlay(row.dataset.play);
    };
  }

  // エンディングに着いた：名前を出して記録する（ムービーでも記録する）。最後の 1 つなら COMPLETE
  function endingCard(id, record = true) {
    const script = getScript();
    const progress = getProgress();
    const e = script.endings[id];
    const isNew = record && !progress.endings.includes(id);
    if (isNew) { progress.endings.push(id); save(); }
    if (isNew) playSe('記録');
    const total = Object.keys(script.endings).length;
    const got = progress.endings.filter((x) => script.endings[x]).length;
    return new Promise((resolve) => {
      const c = card(`
        <div class="mode-name">ENDING ${isNew ? '<span class="end-new">NEW</span>' : ''}</div>
        <div class="end-title">${esc(e.name)}</div>
        ${e.desc ? `<p class="end-desc">${descHtml(e.desc)}</p>` : ''}
        <div class="story-cond">${got} / ${total}</div>
        ${isNew && got === total ? '<div class="end-complete">★ 全エンディング COMPLETE ★</div>' : ''}
        <div class="actions"><button class="btn">つづける</button></div>`);
      screen.classList.add('light'); // 一枚絵がまわりに見えるよう、背景を薄く
      c.onclick = (ev) => { if (ev.target.closest('button')) { screen.classList.remove('light'); screen.hidden = true; resolve(); } };
    });
  }

  // 初めてストーリーをクリアしたとき：おめでとう＋ムービーの案内
  function gameClear() {
    playSe('記録');
    playSe('花火');
    return new Promise((resolve) => {
      const c = card(`
        <div class="mode-name">${esc(STORY.title)}</div>
        <div class="end-title clear-title">ゲームクリア<br>おめでとう！</div>
        <p class="story-note">ここまで遊んでくれてありがとう。<br>ストーリーの <b>ムービー</b> では、選択肢だけで物語の分岐をたどれます。<br>まだ見ていない<b>ほかのエンディング</b>も、ムービーで見られるようになりました！</p>
        <div class="actions"><button class="btn">つづける</button></div>`);
      c.classList.add('story-clear');
      c.onclick = (ev) => { if (ev.target.closest('button')) { screen.hidden = true; resolve(); } };
    });
  }

  // 試合の結果カード：クリア／ざんねん・得点・成績・クリア条件ごとの結果。選んだ内容（'retry' | 'next'）を返す
  function matchCard(cmd, summary, win) {
    if (win) playSe('決定'); // クリアのジングル（残念なときは鳴らさない）
    return new Promise((resolve) => {
      const rows = condRows(cmd.cond, summary).map((r) => `<li class="${r.ok ? 'ok' : 'ng'}"><span>${r.ok ? '✓' : '✗'} ${esc(r.text)}</span><b>${r.actual}${r.unit ? ` ${r.unit}` : ''}</b></li>`).join('');
      const c = card(`
        <div class="mode-name">試合結果</div>
        <div class="rank ${win ? 'is-clear' : 'is-fail'}">${win ? 'クリア！' : 'ざんねん…'}</div>
        <div class="total">${summary.score} 点</div>
        <ul class="stats"><li>ホームラン <b>${summary.homeRuns}</b> 本</li><li>最大コンボ <b>${summary.maxCombo}</b></li>${summary.cause ? '<li class="boom">爆弾を打ってしまった！</li>' : ''}</ul>
        ${rows ? `<div class="story-cond-title">クリア条件</div><ul class="cond-list">${rows}</ul>` : ''}
        <div class="actions">${!win && cmd.retry ? '<button class="btn" data-act="retry">もう一度</button>' : ''}
          <button class="btn ${!win && cmd.retry ? 'ghost' : ''}" data-act="next">${!win && cmd.retry ? 'あきらめる' : 'つづける'}</button></div>`);
      screen.classList.add('solid');
      c.classList.add('story-result');
      c.onclick = (e) => { const a = e.target.closest('button')?.dataset.act; if (a) { screen.classList.remove('solid'); resolve(a); } };
    });
  }

  return { endingList, endingCard, gameClear, matchCard };
}
