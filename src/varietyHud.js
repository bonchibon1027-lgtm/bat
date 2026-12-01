// バラエティモードの表示：バッターの頭上の吹き出し（！ / ？）と、連打のゲージ
import { CONFIG } from './config.js';

const V = CONFIG.variety;

export function createVarietyHud(play) {
  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.hidden = true;
  play.appendChild(bubble);
  const mash = document.createElement('div');
  mash.className = 'mash';
  mash.hidden = true;
  mash.innerHTML = `<div class="mash-text">${V.mash.text}</div><div class="mash-count"></div><div class="mash-bar"><i></i></div>`;
  play.appendChild(mash);
  const countEl = mash.querySelector('.mash-count');
  const barEl = mash.querySelector('.mash-bar i');
  let shownCount = -1;
  let shownKind = null;

  // pos: 吹き出しを出す画面の位置 { x, y }
  return {
    render(v, pos) {
      const kind = V.kinds[v.kind];
      const show = v.state === 'PITCH' && Boolean(kind?.bubble) && Boolean(pos);
      bubble.hidden = !show;
      if (show) {
        if (shownKind !== v.kind) {
          const b = V.bubble[kind.bubble];
          bubble.textContent = b.text;
          bubble.style.background = b.bg;
          bubble.style.color = b.fg;
          bubble.style.setProperty('--tail', b.bg);
          shownKind = v.kind;
        }
        bubble.style.left = `${pos.x}px`;
        bubble.style.top = `${pos.y}px`;
      } else {
        shownKind = null;
      }
      mash.hidden = !v.mash;
      if (v.mash) {
        countEl.textContent = `${v.mash.count} / ${v.mash.need}`;
        barEl.style.width = `${Math.min(100, (v.mash.count / v.mash.need) * 100)}%`;
        if (v.mash.count !== shownCount) {
          shownCount = v.mash.count;
          mash.classList.remove('tap');
          void mash.offsetWidth;
          mash.classList.add('tap');
        }
      } else {
        shownCount = -1;
      }
    },
  };
}
