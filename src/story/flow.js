// ストーリーモード全体の流れ：章の選択 → 会話 → 試合 → 結果 → 次の会話。クリア後のムービー（試合を飛ばして選択肢だけで分岐を見る）もここ
import { STORY } from '../config/story.js';
import { parseScript } from './parser.js';
import { createRunner, checkCond, flagOk } from './engine.js';
import { createCards, esc } from './cards.js';
import { createTalkOverlay } from './talkOverlay.js';
import { attachMatchTalk } from './matchTalk.js';
import { createStoryUi } from './ui.js';
import { preload } from './assets.js';
import defaultScript from './scenario.txt?raw';

const S = STORY.storage;
const DEV = new URLSearchParams(location.search).get('dev') === '1'; // ?dev=1：開発者用（エンディング一覧からワンタップで各エンディングを見られる）
const read = (k, fallback) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch { return fallback; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 保存できなくても続行 */ } };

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

  const load = () => { script = parseScript(defaultScript); };
  const card = (html) => { screen.hidden = false; screen.innerHTML = `<div class="card story-card">${html}</div>`; return screen.firstChild; };

  const cards = createCards({ card, screen, getScript: () => script, getProgress: () => progress, save: () => write(S.progress, progress), playSe: (n) => ctx.playSe(n) });
  const lastNo = () => Math.max(...script.chapters.map((c) => c.no));
  const movieOpen = () => progress.gameCleared || script.chapters.every((c) => progress.cleared.includes(c.no));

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
    preload(script, script.chapters); // 立ち絵・背景・一枚絵を、あらかじめ読み込んでおく
    const errors = script.errors.length
      ? `<div class="story-errors"><b>台本に誤りがあります</b>${script.errors.map((e) => `<div>${e.line} 行目：${esc(e.msg)}</div>`).join('')}</div>`
      : '';
    const list = script.chapters.map((c, i) => {
      const open = i === 0 || progress.cleared.includes(script.chapters[i - 1].no);
      return `<button class="btn" data-ch="${i}" ${open ? '' : 'disabled'}>
        <span class="label">第${c.no}章　${open ? esc(c.title) : '？？？'}</span>
        <small>${progress.cleared.includes(c.no) ? 'クリア済み' : open ? 'はじめる' : 'ロック中'}</small></button>`;
    }).join('');
    const seen = progress.endings.filter((id) => script.endings[id]).length;
    const c = card(`
      <div class="mode-name">ストーリー　${esc(STORY.title)}</div>${errors}
      <div class="story-list">${list}</div>
      <div class="actions"><button class="btn" data-act="endings">エンディング ${seen} / ${Object.keys(script.endings).length}</button>
        <button class="btn movie" data-act="movie" ${movieOpen() ? '' : 'disabled'}>ムービー<small>${movieOpen() ? '選択肢だけで分岐を見る' : 'ゲームクリアで解放'}</small></button></div>
      <div class="actions"><button class="btn ghost" data-act="back">もどる</button></div>`);
    c.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.ch != null) { ctx.unlock(); ctx.bgm.preload(); play(script.chapters[Number(b.dataset.ch)]); }
      else if (b.dataset.act === 'back') { close(); ctx.showTitle(); }
      else if (b.dataset.act === 'endings') cards.endingList(select, DEV ? devPlay : null);
      else if (b.dataset.act === 'movie') { ctx.unlock(); ctx.bgm.preload(); playMovie(); }
    };
  }

  const colorsOf = (id) => {
    const ch = script.characters[id];
    return ch ? { jersey: ch.jersey, helmet: ch.helmet, skin: ch.skin } : undefined;
  };

  // 試合中の会話を、いまのフラグで絞り込む（条件を満たさない行は外す）
  function buildTalk(cmd) {
    if (!cmd.talk) return null;
    const pick = (list) => (list ?? []).filter((it) => !it.cond || flagOk(progress.flags, it.cond));
    return {
      style: cmd.talk.style,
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
      const choice = await cards.matchCard(cmd, summary, win);
      screen.hidden = true;
      if (choice === 'retry') { continue; }
      ctx.bgm.setAmbient(curBg); // 会話にもどる：背景の環境音を戻す
      ui.setVisible(true);
      runner.matchDone(win);
      return;
    }
  }

  // 1 つの章を最後まで進める。movie の間は、試合を飛ばして（勝ち扱い）、選択肢だけで進める。'cleared' | 'done' | 'quit' を返す
  async function runChapter(chapter, { movie = false, flags, startLabel = null, record = true }) {
    screen.hidden = true;
    const ui = createStoryUi(stageBox, script.characters, script.bgDefs, { onTitle: () => { close(); ctx.showTitle(); }, sfx: ctx.bgm, badge: movie ? 'MOVIE' : null });
    const runner = createRunner(chapter, flags, startLabel);
    // この章の画像を先に読み込む（長引くときだけ「読み込み中…」。上限を過ぎたら先へ進む）
    const timer = setTimeout(() => ui.setLoading(true), STORY.loadingShowSec * 1000);
    await preload(script, [chapter], STORY.loadingMaxSec * 1000);
    clearTimeout(timer);
    ui.setLoading(false);
    const next = script.chapters.find((c) => c.no === chapter.no + 1);
    if (next) preload(script, [next]); // 次の章も、裏で読み込んでおく
    if (startLabel) { // 開発者のジャンプ：背景は球場、主人公を右に立たせてから始める（途中の「登場」を飛ばすため）
      ctx.setStage('stadium');
      ui.setBg('球場', true);
      const hero = Object.values(script.characters).find((c) => c.hero)?.id;
      if (hero) ui.show('right', hero, '通常');
    }
    for (;;) {
      if (!ui.alive) return 'quit';
      const cmd = runner.next();
      if (cmd.op === 'end') { ui.destroy(); return cmd.cleared ? 'cleared' : 'done'; }
      if (cmd.op === 'say') await ui.say(cmd.who, cmd.text, cmd.expr);
      else if (cmd.op === 'cg') { if ((await ui.setCg(cmd.name)) && cmd.wait) await ui.wait(cmd.wait); }
      else if (cmd.op === 'bg') { curBg = cmd.name; ui.setCg(null); ctx.setStage(STORY.stages[cmd.name] ?? null); ui.setBg(cmd.name, Boolean(STORY.stages[cmd.name])); ctx.bgm.setAmbient(cmd.name); }
      else if (cmd.op === 'show') ui.show(cmd.pos, cmd.id, cmd.expr);
      else if (cmd.op === 'expr') ui.setExpr(cmd.pos, cmd.expr);
      else if (cmd.op === 'hide') ui.hide(cmd.pos);
      else if (cmd.op === 'fadeOut') await ui.fade(true);
      else if (cmd.op === 'fadeIn') await ui.fade(false);
      else if (cmd.op === 'wait') await ui.wait(cmd.sec);
      else if (cmd.op === 'bgm') ctx.bgm.play(cmd.name);
      else if (cmd.op === 'se') ctx.playSe(cmd.name);
      else if (cmd.op === 'seLoop') { if (cmd.name === '停止') ctx.bgm.stopLoop(); else ctx.bgm.loopSe(cmd.name); }
      else if (cmd.op === 'ending') await cards.endingCard(cmd.id, record);
      else if (cmd.op === 'choice') runner.choose(await ui.choose(cmd.options));
      else if (cmd.op === 'match') { if (movie) runner.matchDone(true); else await runMatch(cmd, runner, ui); }
    }
  }

  async function play(chapter) {
    // 章をやり直すときは、その章を始める前のフラグにもどす（好感度などが二重に増えないように）
    progress.snap = progress.snap ?? {};
    if (progress.snap[chapter.no]) progress.flags = { ...progress.snap[chapter.no] };
    else progress.snap[chapter.no] = { ...progress.flags };
    const r = await runChapter(chapter, { flags: progress.flags });
    if (r === 'quit') return;
    if (r === 'cleared') {
      if (!progress.cleared.includes(chapter.no)) progress.cleared.push(chapter.no);
      progress.snap[chapter.no + 1] = { ...progress.flags }; // 次の章は、いまのフラグから始まる
      write(S.progress, progress);
      // 最後の章を初めてクリアした：ゲームクリアのお祝いとムービーの案内
      if (chapter.no === lastNo() && !progress.gameCleared) {
        await cards.gameClear();
        progress.gameCleared = true;
        write(S.progress, progress);
      }
    }
    select();
  }

  // ムービー：第 1 章から最後まで、試合を飛ばして選択肢だけで進める（フラグは、ムービーの中だけのもの）
  // 開発者用：エンディング id（= 台本のラベル名）の場面を、すぐに見る。記録はしない
  async function devPlay(id) {
    const chapter = script.chapters.find((c) => id in c.labels);
    if (!chapter) return;
    ctx.unlock();
    ctx.bgm.preload();
    if ((await runChapter(chapter, { movie: true, flags: {}, startLabel: id, record: false })) === 'quit') return;
    select();
  }

  async function playMovie() {
    const flags = {};
    for (const chapter of script.chapters) {
      if ((await runChapter(chapter, { movie: true, flags })) === 'quit') return;
    }
    select();
  }

  return { open: select };
}
