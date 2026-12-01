// ストーリーモード全体の流れ：章の選択 → 会話 → 試合 → 結果 → 次の会話。台本の貼り付けもここ
import { STORY } from '../config/story.js';
import { parseScript } from './parser.js';
import { createRunner, checkCond, condRows, flagOk } from './engine.js';
import { createTalkOverlay } from './talkOverlay.js';
import { attachMatchTalk } from './matchTalk.js';
import { createStoryUi } from './ui.js';
import defaultScript from './scenario.txt?raw';

const S = STORY.storage;
const read = (k, fallback) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch { return fallback; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 保存できなくても続行 */ } };
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

// ctx: { startMatch(opts) → Promise<summary>, showTitle(), setStage(key), setActors(visible), playSe(name), bgm(name), unlock() }
export function createStoryFlow(ctx) {
  const root = document.createElement('div');
  root.className = 'story-root';
  root.hidden = true;
  document.body.appendChild(root);
  const screen = document.createElement('div');
  screen.className = 'story-screen';
  const stageBox = document.createElement('div');
  root.append(stageBox, screen);

  let script = null;
  let curBg = null; // いまの会話の背景の名前（試合のあとに環境音を戻すため）
  let progress = read(S.progress, { cleared: [], flags: {} });
  progress.endings = progress.endings ?? [];

  const load = () => { script = parseScript(read(S.script, null) ?? defaultScript); };
  const card = (html) => { screen.hidden = false; screen.innerHTML = `<div class="card story-card">${html}</div>`; return screen.firstChild; };

  function close() {
    root.hidden = true;
    ctx.setActors(true);
  }

  // 章の選択画面（台本に誤りがあれば、行番号つきで表示）
  function select() {
    load();
    ctx.bgm.stopAmbient();
    ctx.bgm.play('停止');
    stageBox.innerHTML = '';
    root.hidden = false;
    ctx.setActors(false);
    const errors = script.errors.length
      ? `<div class="story-errors"><b>台本に誤りがあります</b>${script.errors.map((e) => `<div>${e.line} 行目：${esc(e.msg)}</div>`).join('')}</div>`
      : '';
    const list = script.chapters.map((c, i) => {
      const open = i === 0 || progress.cleared.includes(script.chapters[i - 1].no);
      return `<button class="btn" data-ch="${i}" ${open ? '' : 'disabled'}>
        <span class="label">章 ${c.no}　${open ? esc(c.title) : '？？？'}</span>
        <small>${progress.cleared.includes(c.no) ? 'クリア済み' : open ? 'はじめる' : 'ロック中'}</small></button>`;
    }).join('');
    const c = card(`
      <div class="mode-name">ストーリー</div>${errors}
      <div class="story-list">${list || '<p>章がありません。台本を読み込んでください。</p>'}</div>
      <div class="actions"><button class="btn" data-act="endings">エンディング ${progress.endings.filter((id) => script.endings[id]).length} / ${Object.keys(script.endings).length}</button></div>
      <div class="actions"><button class="btn ghost" data-act="paste">台本を読み込む</button>
        <button class="btn ghost" data-act="reset">進行をリセット</button>
        <button class="btn ghost" data-act="back">もどる</button></div>`);
    c.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.ch != null) { ctx.unlock(); ctx.bgm.preload(); play(script.chapters[Number(b.dataset.ch)]); }
      else if (b.dataset.act === 'back') { close(); ctx.showTitle(); }
      else if (b.dataset.act === 'paste') paste();
      else if (b.dataset.act === 'endings') endingList();
      else if (b.dataset.act === 'reset') { progress = { cleared: [], flags: {}, snap: {}, endings: progress.endings }; write(S.progress, progress); select(); } // 見たエンディングは残す
    };
  }

  // エンディング一覧：見たものは名前、まだのものはヒント
  function endingList() {
    const all = Object.values(script.endings);
    const got = all.filter((e) => progress.endings.includes(e.id)).length;
    const rows = all.map((e, i) => (progress.endings.includes(e.id)
      ? `<div class="end-row got"><b>${i + 1}. ${esc(e.name)}</b></div>`
      : `<div class="end-row"><b>${i + 1}. ？？？</b><small>ヒント：${esc(e.hint)}</small></div>`)).join('');
    const c = card(`
      <div class="mode-name">エンディング ${got} / ${all.length}</div>
      ${got === all.length && all.length ? '<div class="end-complete">★ COMPLETE ★</div>' : ''}
      <div class="story-list">${rows || '<p>エンディングがありません。</p>'}</div>
      <div class="actions"><button class="btn ghost" data-act="back">もどる</button></div>`);
    c.onclick = (e) => { if (e.target.closest('button')) select(); };
  }

  // エンディングに着いた：名前を出して記録する。最後の 1 つなら COMPLETE
  function endingCard(id) {
    const e = script.endings[id];
    const isNew = !progress.endings.includes(id);
    if (isNew) { progress.endings.push(id); write(S.progress, progress); }
    const total = Object.keys(script.endings).length;
    const got = progress.endings.filter((x) => script.endings[x]).length;
    return new Promise((resolve) => {
      const c = card(`
        <div class="mode-name">ENDING ${isNew ? '<span class="end-new">NEW</span>' : ''}</div>
        <div class="end-title">${esc(e.name)}</div>
        <div class="story-cond">${got} / ${total}</div>
        ${isNew && got === total ? '<div class="end-complete">★ 全エンディング COMPLETE ★</div>' : ''}
        <div class="actions"><button class="btn">つづける</button></div>`);
      c.onclick = (ev) => { if (ev.target.closest('button')) { screen.hidden = true; resolve(); } };
    });
  }

  // 台本のテキストを貼り付けて読み込む（保存される。空にして読み込むと元の台本へ戻る）
  function paste() {
    const c = card(`
      <div class="mode-name">台本を読み込む</div>
      <textarea class="story-paste" placeholder="ここに台本を貼り付け（空欄で読み込むと、組み込みのサンプルに戻ります）"></textarea>
      <div class="actions"><button class="btn" data-act="ok">読み込む</button><button class="btn ghost" data-act="cancel">やめる</button></div>`);
    c.onclick = (e) => {
      const act = e.target.closest('button')?.dataset.act;
      if (act === 'cancel') select();
      if (act === 'ok') {
        const text = c.querySelector('textarea').value.trim();
        write(S.script, text || null);
        progress = { cleared: [], flags: {}, snap: {}, endings: [] };
        write(S.progress, progress);
        select();
      }
    };
  }

  const colorsOf = (id) => {
    const ch = script.characters[id];
    return ch ? { jersey: ch.jersey, helmet: ch.helmet, skin: ch.skin } : undefined;
  };

  // 試合の結果カード：クリア／ざんねん・得点・成績・クリア条件ごとの結果。選んだ内容（'retry' | 'next'）を返す
  function matchCard(cmd, summary, win) {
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

  // 試合中の会話を、いまのフラグで絞り込む（条件を満たさない行は外す）
  function buildTalk(cmd) {
    if (!cmd.talk) return null;
    const pick = (list) => (list ?? []).filter((it) => !it.cond || flagOk(progress.flags, it.cond));
    return {
      start: pick(cmd.talk.start), last: pick(cmd.talk.last), homerun: pick(cmd.talk.homerun),
      after: Object.fromEntries(Object.entries(cmd.talk.after).map(([n, list]) => [n, pick(list)])),
    };
  }

  async function runMatch(cmd, runner, ui) {
    let attempt = 0;
    for (;;) {
      ui.setVisible(false);
      screen.hidden = true;
      root.hidden = true;
      ctx.bgm.stopAmbient();
      ctx.setActors(true); // 試合中は、打者と投手（バッセンならマシン）を見せる
      const hero = Object.values(script.characters).find((c) => c.hero)?.id;
      const talk = buildTalk(cmd);
      let hook = null;
      const summary = await ctx.startMatch({
        mode: cmd.mode, stage: cmd.stage, pitches: cmd.pitches, bgm: cmd.bgm,
        batterColors: colorsOf(cmd.batter ?? hero), pitcherColors: colorsOf(cmd.opponent),
        onGame: talk && ((g) => { hook = attachMatchTalk(g, talk, { overlay: createTalkOverlay(script.characters, ctx.playSe), isRetry: attempt > 0 }); }),
        onFrame: talk && ((t) => hook?.update(t)),
      });
      hook?.destroy();
      attempt += 1;
      root.hidden = false;
      ctx.setActors(false);
      const win = checkCond(cmd.cond, summary);
      const choice = await matchCard(cmd, summary, win);
      screen.hidden = true;
      if (choice === 'retry') { continue; }
      ctx.bgm.setAmbient(curBg); // 会話にもどる：背景の環境音を戻す
      ui.setVisible(true);
      runner.matchDone(win);
      return;
    }
  }

  async function play(chapter) {
    screen.hidden = true;
    const ui = createStoryUi(stageBox, script.characters, script.bgDefs, { onTitle: () => { close(); ctx.showTitle(); }, sfx: ctx.bgm });
    // 章をやり直すときは、その章を始める前のフラグにもどす（好感度などが二重に増えないように）
    progress.snap = progress.snap ?? {};
    if (progress.snap[chapter.no]) progress.flags = { ...progress.snap[chapter.no] };
    else progress.snap[chapter.no] = { ...progress.flags };
    const runner = createRunner(chapter, progress.flags);
    const finish = (cleared) => {
      if (cleared && !progress.cleared.includes(chapter.no)) progress.cleared.push(chapter.no);
      if (cleared) progress.snap[chapter.no + 1] = { ...progress.flags }; // 次の章は、いまのフラグから始まる（前の章をやり直した結果が引き継がれる）
      write(S.progress, progress);
      ui.destroy();
      select();
    };
    for (;;) {
      if (!ui.alive) return;
      const cmd = runner.next();
      if (cmd.op === 'end') return finish(cmd.cleared);
      if (cmd.op === 'say') await ui.say(cmd.who, cmd.text, cmd.expr);
      else if (cmd.op === 'cg') ui.setCg(cmd.name);
      else if (cmd.op === 'bg') { curBg = cmd.name; ui.setCg(null); ctx.setStage(STORY.stages[cmd.name] ?? null); ui.setBg(cmd.name, Boolean(STORY.stages[cmd.name])); ctx.bgm.setAmbient(cmd.name); }
      else if (cmd.op === 'show') ui.show(cmd.pos, cmd.id, cmd.expr);
      else if (cmd.op === 'expr') ui.setExpr(cmd.pos, cmd.expr);
      else if (cmd.op === 'hide') ui.hide(cmd.pos);
      else if (cmd.op === 'fadeOut') await ui.fade(true);
      else if (cmd.op === 'fadeIn') await ui.fade(false);
      else if (cmd.op === 'wait') await ui.wait(cmd.sec);
      else if (cmd.op === 'bgm') ctx.bgm.play(cmd.name);
      else if (cmd.op === 'se') ctx.playSe(cmd.name);
      else if (cmd.op === 'ending') await endingCard(cmd.id);
      else if (cmd.op === 'choice') runner.choose(await ui.choose(cmd.options));
      else if (cmd.op === 'match') await runMatch(cmd, runner, ui);
    }
  }

  return { open: select };
}
