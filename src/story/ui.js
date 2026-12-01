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
export function createStoryUi(root, characters, bgDefs, { onTitle } = {}) {
  root.innerHTML = '';
  const box = el('div', 'story', root);
  const plain = el('div', 'story-bg', box);
  const plainName = el('div', 'story-bg-name', plain);
  const slots = {};
  ['left', 'center', 'right'].forEach((p) => { slots[p] = { el: el('div', `slot ${p}`, box), sprite: null, id: null }; });
  const fade = el('div', 'story-fade', box);
  const dlg = el('div', 'dlg', box);
  const nameTag = el('div', 'dlg-name', dlg);
  const textEl = el('div', 'dlg-text', dlg);
  const more = el('div', 'dlg-more', dlg);
  more.textContent = '▼';
  const bar = el('div', 'dlg-bar', box);
  const btn = (label, fn) => { const b = el('button', 'sbtn', bar); b.textContent = label; b.onclick = (e) => { e.stopPropagation(); fn(b); }; return b; };
  const choices = el('div', 'story-choices', box);
  choices.hidden = true;
  const logEl = el('div', 'story-log', box);
  logEl.hidden = true;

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
  box.addEventListener('pointerdown', () => { if (lineDone) lineDone(); });

  const displayName = (id) => (id ? characters[id]?.name ?? id : '');

  return {
    get alive() { return alive; },
    destroy() { alive = false; root.innerHTML = ''; },
    // 背景：3D の背景（stage）を見せるときは、平らな背景を消す
    setBg(name, isStage) {
      plain.hidden = isStage;
      if (!isStage) {
        const [a, b] = STORY.plainBg[name] ?? STORY.plainBg.default;
        plain.style.background = `linear-gradient(${a}, ${b})`;
        plainName.textContent = bgDefs[name] ? `${name}（${bgDefs[name]}）` : name;
        plain.style.backgroundImage = '';
        // 用意された背景の絵があれば、それを使う（なければグラデーションのまま）
        const url = `${base}${STORY.bg.dir}${encodeURIComponent(name)}.png`;
        if (!missingBg.has(url)) {
          const img = new Image();
          img.onload = () => { if (plain.dataset.name === name) { plain.style.background = `center / cover no-repeat url("${url}")`; plainName.textContent = ''; } };
          img.onerror = () => missingBg.add(url);
          img.src = url;
        }
        plain.dataset.name = name;
      }
    },
    show(pos, id, expr) {
      const s = slots[pos];
      s.el.innerHTML = '';
      s.id = id;
      s.sprite = createSprite(characters[id] ?? { id, sprite: id }, expr);
      s.el.appendChild(s.sprite.el);
      s.el.classList.add('in');
    },
    setExpr(pos, expr) { slots[pos].sprite?.set(expr); },
    hide(pos) { slots[pos].el.classList.remove('in'); slots[pos].el.innerHTML = ''; slots[pos].id = null; },
    async fade(out) { fade.classList.toggle('on', out); await sleep(STORY.fadeSec); },
    wait: (sec) => sleep(skip ? 0 : sec),
    // 1 行をしゃべらせる。文字を 1 つずつ出し、タップで全部出す→もう一度タップで次へ
    async say(who, text, expr) {
      Object.entries(slots).forEach(([, s]) => s.el.classList.toggle('dim', Boolean(who) && s.id !== who && Boolean(s.id)));
      if (who && expr) Object.values(slots).filter((s) => s.id === who).forEach((s) => s.sprite.set(expr));
      const name = displayName(who);
      nameTag.textContent = name;
      nameTag.hidden = !name;
      log.push({ name, text });
      more.hidden = true;
      textEl.textContent = '';
      let shown = 0;
      let finished = false;
      await new Promise((resolve) => {
        const finishTyping = () => { clearInterval(typing); textEl.textContent = text; finished = true; more.hidden = false; };
        lineDone = () => { if (!finished) { finishTyping(); return; } lineDone = null; resolve(); };
        typing = setInterval(() => {
          shown += Math.max(1, Math.round(STORY.textCps / 20));
          textEl.textContent = text.slice(0, shown);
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
    setVisible(v) { box.hidden = !v; },
  };
}
