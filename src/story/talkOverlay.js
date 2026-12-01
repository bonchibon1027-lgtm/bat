// 試合中の会話（オーバーレイ）：試合画面の上に、半透明の会話枠・話者の顔・名前・本文を重ねる。タップか、一定時間で次へ
import { STORY } from '../config/story.js';
import { createSprite } from './sprites.js';

const el = (tag, cls, parent) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (parent) parent.appendChild(e);
  return e;
};

export function createTalkOverlay(characters, playSe) {
  const layer = el('div', 'talk-layer', document.body);
  layer.hidden = true;
  const box = el('div', 'talk-box', layer);
  const face = el('div', 'talk-face', box);
  const body = el('div', 'talk-body', box);
  const nameEl = el('div', 'talk-name', body);
  const textEl = el('div', 'talk-text', body);
  const sprites = {};

  // 1 行ずつ出して、タップか autoSec で次へ。全部終わったら解決する
  function play(lines) {
    return new Promise((resolve) => {
      layer.hidden = false;
      let i = 0;
      let timer = null;
      const next = () => {
        clearTimeout(timer);
        while (i < lines.length && lines[i].op === 'se') playSe(lines[i++].name);
        if (i >= lines.length) { layer.hidden = true; layer.onpointerdown = null; resolve(); return; }
        const l = lines[i++];
        const ch = l.who ? characters[l.who] : null;
        nameEl.textContent = ch ? ch.name : '';
        textEl.textContent = l.text;
        face.hidden = !ch;
        face.innerHTML = '';
        if (ch) {
          sprites[ch.id] = sprites[ch.id] ?? createSprite(ch, '通常');
          sprites[ch.id].set(l.expr ?? '通常');
          face.appendChild(sprites[ch.id].el);
        }
        timer = setTimeout(next, STORY.overlay.autoSec * 1000);
      };
      layer.onpointerdown = (e) => { e.stopPropagation(); next(); };
      next();
    });
  }

  return { play, destroy() { layer.remove(); } };
}
