// ストーリーの会話画面（DOM）：背景・ドットの立ち絵・名前欄・文字送り・選択肢・Auto/Skip/Log/Title
import { STORY } from '../config/story.js';
import { createSprite } from './sprites.js';

const el = (tag, cls, parent) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (parent) parent.appendChild(e);
  return e;
};
const base = import.meta.env?.BASE_URL ?? './';
const missingBg = new Set();
const sleep = (sec) => new Promise((r) => setTimeout(r, sec * 1000));

// 会話の画面を作る。callbacks: { onTitle } 。返す値のメソッドは、すべて「終わったら解決する Promise」
export function createStoryUi(root, characters, bgDefs, { onTitle, sfx, badge = null } = {}) {
  root.innerHTML = '';
  const box = el('div', 'story', root);
  const plain = el('div', 'story-bg', box);
  const plainName = el('div', 'story-bg-name', plain);
  const slots = {};
  ['left', 'center', 'right'].forEach((p) => { slots[p] = { el: el('div', `slot ${p}`, box), sprite: null, id: null }; });
  const cg = el('div', 'story-cg', box);
  const cgName = el('div', 'story-cg-name', cg);
  const fade = el('div', 'story-fade', box);
  const dlg = el('div', 'dlg', box);
  const nameTag = el('div', 'dlg-name', dlg);
  const textEl = el('div', 'dlg-text', dlg);
  const more = el('div', 'dlg-more', dlg);
  more.textContent = '▼';
  if (badge) el('div', 'story-badge', box).textContent = badge; // ムービー中の印
  const bar = el('div', 'dlg-bar', box);
  const btn = (label, fn) => { const b = el('button', 'sbtn', bar); b.textContent = label; b.onclick = (e) => { e.stopPropagation(); fn(b); }; return b; };
  const choices = el('div', 'story-choices', box);
  choices.hidden = true;
  const logEl = el('div', 'story-log', box);
  logEl.hidden = true;

  // 立ち絵の足もとを、会話枠の上端にぴったり合わせる（枠の高さが変わっても、画面の大きさが変わっても）
  const sync = () => {
    const gap = box.clientHeight - dlg.offsetTop - STORY.slotOverlapPx;
    Object.values(slots).forEach((sl) => { sl.el.style.bottom = `${gap}px`; });
  };
  const onResize = () => sync();
  window.addEventListener('resize', onResize);
  sync();
  // 立ち絵の出し方：スマホの縦画面では同時に 2 人まで。最近しゃべった（または登場した）人を優先して出し、
  // 話すたびに、その人が現れる。横長の画面では、登場した全員を出す
  const order = []; // 位置（left / center / right）を、最近動いた順に並べる
  const limit = () => (window.innerWidth < window.innerHeight ? STORY.mobileMaxSprites : 3);
  const touch = (pos) => { const i = order.indexOf(pos); if (i >= 0) order.splice(i, 1); order.unshift(pos); };
  function layout() {
    const n = limit();
    const vis = order.filter((p) => slots[p].id).slice(0, n);
    Object.entries(slots).forEach(([pos, sl]) => {
      sl.el.classList.toggle('in', vis.includes(pos));
      sl.el.classList.remove('lay-left', 'lay-right');
    });
    // 2 人だけのときは、登場位置の左右の順を保ったまま、左端と右端に寄せる
    const sorted = ['left', 'center', 'right'].filter((p) => vis.includes(p));
    if (n === 2 && sorted.length === 2) { slots[sorted[0]].el.classList.add('lay-left'); slots[sorted[1]].el.classList.add('lay-right'); }
  }
  window.addEventListener('resize', layout);
  const log = [];
  let auto = false;
  let skip = false;
  let lineDone = null;   // いまの行を最後まで出す／次へ進める
  let typing = null;
  let alive = true;

  btn('Auto', (b) => { auto = !auto; b.classList.toggle('on', auto); });
  btn('Skip', (b) => { skip = !skip; b.classList.toggle('on', skip); });
  btn('Log', () => {
    logEl.innerHTML = '';
    log.forEach((l) => { const r = el('div', 'log-row', logEl); r.innerHTML = `<b></b><span></span>`; r.firstChild.textContent = l.name; r.lastChild.textContent = l.text; });
    const close = el('button', 'sbtn', logEl); close.textContent = '閉じる'; close.onclick = (e) => { e.stopPropagation(); logEl.hidden = true; };
    logEl.hidden = false;
    logEl.scrollTop = logEl.scrollHeight;
  });
  btn('Title', () => { alive = false; if (lineDone) lineDone(); onTitle?.(); });
  box.addEventListener('pointerdown', () => { if (lineDone) { sfx?.beep(); lineDone(); } }); // タップで送る「ピ」

  const displayName = (id) => (id ? characters[id]?.name ?? id : '');

  return {
    get alive() { return alive; },
    destroy() { alive = false; window.removeEventListener('resize', onResize); window.removeEventListener('resize', layout); root.innerHTML = ''; },
    // 背景：3D の背景（stage）を見せるときは、平らな背景を消す
    setBg(name, isStage) {
      plain.dataset.name = name;
      plain.hidden = isStage; // 試合の舞台は、絵がなければ 3D の背景をそのまま見せる
      plain.style.background = '';
      if (!isStage) {
        const [a, b2] = STORY.plainBg[name] ?? STORY.plainBg.default;
        plain.style.background = `linear-gradient(${a}, ${b2})`;
        plainName.textContent = bgDefs[name] ? `${name}（${bgDefs[name]}）` : name;
      }
      // 用意された背景の絵があれば、それを使う（舞台の名前でも絵を優先する）
      const tryLoad = (i) => {
        if (i >= STORY.bg.exts.length) return;
        const url = `${base}${STORY.bg.dir}${encodeURIComponent(name)}.${STORY.bg.exts[i]}`;
        if (missingBg.has(url)) { tryLoad(i + 1); return; }
        const img = new Image();
        img.onload = () => {
          if (plain.dataset.name !== name) return;
          plain.hidden = false;
          plain.style.background = `center / cover no-repeat url("${url}")`;
          plainName.textContent = '';
        };
        img.onerror = () => { missingBg.add(url); tryLoad(i + 1); };
        img.src = url;
      };
      tryLoad(0);
    },
    // 一枚絵：画面いっぱいに重ねる（null で消す）。絵のファイルがなければ、名前だけ出す
    setCg(name) {
      cg.classList.toggle('on', Boolean(name));
      if (!name) return;
      cg.dataset.name = name;
      cg.style.background = '';
      cgName.textContent = name;
      const tryLoad = (i) => {
        if (i >= STORY.cg.exts.length) return;
        const url = `${base}${STORY.cg.dir}${encodeURIComponent(name)}.${STORY.cg.exts[i]}`;
        const img = new Image();
        img.onload = () => { if (cg.dataset.name === name) { cg.style.background = `center / cover no-repeat url("${url}")`; cgName.textContent = ''; } };
        img.onerror = () => tryLoad(i + 1);
        img.src = url;
      };
      tryLoad(0);
    },
    show(pos, id, expr) {
      const s = slots[pos];
      s.el.innerHTML = '';
      s.id = id;
      s.sprite = createSprite(characters[id] ?? { id, sprite: id }, expr);
      s.el.appendChild(s.sprite.el);
      touch(pos);
      layout();
    },
    setExpr(pos, expr) { slots[pos].sprite?.set(expr); },
    hide(pos) { slots[pos].el.innerHTML = ''; slots[pos].id = null; layout(); },
    async fade(out) { fade.classList.toggle('on', out); await sleep(STORY.fadeSec); },
    wait: (sec) => sleep(skip ? 0 : sec),
    // 1 行をしゃべらせる。文字を 1 つずつ出し、タップで全部出す→もう一度タップで次へ
    async say(who, text, expr) {
      const here = Object.entries(slots).find(([, sl]) => who && sl.id === who);
      if (here) { touch(here[0]); layout(); } // しゃべる人が（隠れていれば）現れる
      Object.entries(slots).forEach(([, s]) => s.el.classList.toggle('dim', Boolean(who) && s.id !== who && Boolean(s.id)));
      if (who && expr) Object.values(slots).filter((s) => s.id === who).forEach((s) => s.sprite.set(expr));
      const name = displayName(who);
      nameTag.textContent = name;
      nameTag.hidden = !name;
      log.push({ name, text });
      requestAnimationFrame(sync);
      more.hidden = true;
      textEl.textContent = '';
      let shown = 0;
      let finished = false;
      await new Promise((resolve) => {
        const finishTyping = () => { clearInterval(typing); textEl.textContent = text; finished = true; more.hidden = false; };
        lineDone = () => { if (!finished) { finishTyping(); return; } lineDone = null; resolve(); };
        typing = setInterval(() => {
          const before = shown;
          shown += Math.max(1, Math.round(STORY.textCps / 20));
          textEl.textContent = text.slice(0, shown);
          // 文字が出る「ピコ」（空白と改行だけが出たときは鳴らさない。スキップ中も鳴らさない）
          if (!skip && /\S/.test(text.slice(before, shown))) sfx?.blip(who);
          if (shown >= text.length) finishTyping();
        }, 50);
        // オート・スキップ：文字が出きってから少し待って進む
        const tick = setInterval(() => {
          if (!alive) { clearInterval(tick); clearInterval(typing); lineDone = null; resolve(); return; }
          if (skip) { if (!finished) finishTyping(); clearInterval(tick); setTimeout(() => lineDone?.(), STORY.skipEverySec * 1000); }
          else if (auto && finished) { clearInterval(tick); setTimeout(() => lineDone?.(), STORY.autoWaitSec * 1000); }
          else if (!lineDone) clearInterval(tick);
        }, 100);
      });
    },
    // 選択肢：選んだ番号を返す
    choose(options) {
      skip = false;
      choices.innerHTML = '';
      choices.hidden = false;
      return new Promise((resolve) => {
        options.forEach((o, i) => {
          const b = el('button', 'choice', choices);
          b.textContent = o.text;
          b.onclick = (e) => { e.stopPropagation(); choices.hidden = true; resolve(i); };
        });
      });
    },
    // 会話の画面を一時的に隠す／戻す（試合のあいだ）
    setVisible(v) { box.hidden = !v; if (v) sync(); },
  };
}
