// 3×3 窓・星・アイコン・輪・プレイ中の HUD（DOM）と画面の切り替え
import { CONFIG } from './config.js';
import { showTitle, showResult } from './screens.js';
import { createVarietyHud } from './varietyHud.js';

const W = CONFIG.window;
const H = CONFIG.hud;
const ST = CONFIG.star;
const IC = CONFIG.icon;
const HIT_RANKS = ['S', 'A', 'B', 'C', 'FOUL']; // 打球が飛ぶ判定

const el = (tag, cls, parent) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (parent) parent.appendChild(e);
  return e;
};

// 星形の polygon（viewBox −1〜1）
function starPolygon() {
  const pts = [];
  const n = H.starPoints * 2;
  for (let i = 0; i < n; i++) {
    const r = i % 2 === 0 ? 1 : H.starInner;
    const a = -Math.PI / 2 + (i * Math.PI) / H.starPoints;
    pts.push(`${(r * Math.cos(a)).toFixed(4)},${(r * Math.sin(a)).toFixed(4)}`);
  }
  return pts.join(' ');
}

export function createHud(root, { debug = false } = {}) {
  root.innerHTML = '';
  const play = el('div', 'play', root);

  // ---- 3×3 窓
  const win = el('div', 'win', play);
  for (let i = 1; i < W.cells; i++) {
    const pct = `${(i / W.cells) * 100}%`;
    el('div', 'gline v', win).style.left = pct;
    el('div', 'gline h', win).style.top = pct;
  }
  const ring = el('div', 'ring', win);
  const icon = el('div', 'icon', win);
  const star = el('div', 'star', win);
  star.innerHTML = `<svg viewBox="-1 -1 2 2"><polygon points="${starPolygon()}" fill="${H.starColor}"/></svg>`;

  // ---- 上部の HUD
  const top = el('div', 'hud-top', play);
  const count = el('div', 'count', top);
  const dots = el('div', 'dots', top);
  const score = el('div', 'score', top);
  const combo = el('div', 'combo', top);
  const speed = el('div', 'speed', top);

  const resultBox = el('div', 'result', play);
  const rText = el('div', 'rtext', resultBox);
  const rHint = el('div', 'rhint', resultBox);
  const rPts = el('div', 'rpts', resultBox);
  const comboPop = el('div', 'combo-pop', play);
  comboPop.hidden = true;
  const nextHint = el('div', 'next-hint', play);
  nextHint.textContent = 'タップで次へ ▶';

  const vhud = createVarietyHud(play);
  const banner = el('div', 'banner', root);
  banner.hidden = true;
  const flashEl = el('div', 'flash-screen', root);

  const dbg = el('div', 'debug', root);
  dbg.hidden = !debug;

  const titleEl = el('div', 'screen', root);
  const resultEl = el('div', 'screen', root);
  titleEl.hidden = true;
  resultEl.hidden = true;

  // 一度だけ再生するアニメーション（同じクラスを付け直して再始動する）
  function replay(node, cls) {
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
  }
  let side = 0;
  function layout() {
    side = Math.min(window.innerWidth * W.sizeVW, window.innerHeight * W.sizeVH);
    win.style.width = `${side}px`;
    win.style.height = `${side}px`;
    win.style.bottom = `${W.bottomVH}vh`;
  }
  layout();

  const unit = () => side / W.cells;
  const place = (node, x, y, diam) => {
    node.style.width = `${diam}px`;
    node.style.height = `${diam}px`;
    node.style.left = `${x * unit()}px`;
    node.style.top = `${(W.cells - y) * unit()}px`;
  };

  // 窓の中で星がはじける（x, y は窓座標）
  function starBurst(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const sp = el('i', 'spark', win);
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const r = (0.7 + Math.random() * 0.9) * unit();
      sp.style.left = `${x * unit()}px`;
      sp.style.top = `${(W.cells - y) * unit()}px`;
      sp.style.setProperty('--dx', `${Math.cos(a) * r}px`);
      sp.style.setProperty('--dy', `${-Math.sin(a) * r}px`);
      sp.style.background = color;
      sp.addEventListener('animationend', () => sp.remove());
    }
  }

  // 新しい結果が出た瞬間だけ呼ばれる：文字をはねさせ、得点・コンボ・星のはじけを出す
  let seenAt = null;
  function onNewResult(v, lr) {
    replay(rText, 'pop');
    replay(rPts, 'float');
    const n = H.starBurst[lr.rank] ?? 0;
    if (n > 0 && lr.sx != null) starBurst(lr.sx, lr.sy, n, H.resultText[lr.rank].color);
    if (v.combo >= H.comboFrom) {
      comboPop.textContent = `${v.combo} COMBO!`;
      comboPop.hidden = false;
      replay(comboPop, 'show');
    }
  }

  function render(v, extra = {}) {
    // 星：直径 0.5、ホールド中は 1.2 倍
    const sd = ST.diameter * (v.star.held ? ST.heldScale : 1) * unit();
    place(star, v.star.x, v.star.y, sd);
    star.style.transform = 'translate(-50%, -50%)';
    star.classList.toggle('held', v.star.held);

    const playing = v.state === 'PITCH' && v.icon;
    icon.hidden = !playing;
    ring.hidden = !playing;
    if (playing) {
      place(icon, v.icon.x, v.icon.y, 2 * IC.radius * unit());
      // 輪の「線の中心」が半径 r に来るように描く（t = T で線が球の輪郭にぴったり重なる）
      const r = v.ringR;
      place(ring, v.icon.x, v.icon.y, (2 * r + IC.ringWidth) * unit());
      ring.style.borderWidth = `${IC.ringWidth * unit()}px`;
      ring.style.borderColor = IC.ringColor;
      const flash = Math.abs(v.t - v.T) < CONFIG.timing.flashSec;
      ring.classList.toggle('flash', flash);
    }
    icon.style.background = CONFIG.variety.kinds[v.kind]?.icon ?? H.iconColor;
    vhud.render(v, extra.bubble);
    icon.style.transform = 'translate(-50%, -50%)';
    ring.style.transform = 'translate(-50%, -50%)';

    // 上部 HUD
    const endless = v.total == null;
    count.textContent = endless ? `${v.index} 球` : `${v.index} / ${v.total}`;
    dots.hidden = !endless;
    dots.textContent = endless
      ? '●'.repeat(v.maxMisses - v.misses) + '○'.repeat(v.misses)
      : '';
    score.textContent = `${v.score} 点`;
    const mult = 1 + CONFIG.combo.step * Math.min(v.combo, CONFIG.combo.max);
    combo.textContent = v.combo > 0 ? `×${mult.toFixed(1)}` : '';
    speed.textContent = v.speedKmh ? `${v.speedKmh} km/h` : '';

    nextHint.hidden = !(v.state === 'HIT' && v.phaseEl >= CONFIG.timing.skipMinSec) || Boolean(v.mash);

    // 結果の文字（最初の 0.9 秒だけ）
    const lr = v.lastResult;
    // 打球を追ってカメラが動く間は、窓の位置が合わなくなるので消す（次の球の準備で戻る）
    win.classList.toggle('away', v.state === 'HIT' && Boolean(lr) && HIT_RANKS.includes(lr.rank));
    if (lr && lr.at !== seenAt) { seenAt = lr.at; onNewResult(v, lr); }
    if (!lr) seenAt = null;
    rText.hidden = !(lr && v.resultTextVisible) || Boolean(v.mash); // 連打中は「連打！」の大きな文字だけ
    if (rText.hidden) { rHint.hidden = true; rPts.hidden = true; } // 結果の文字と一緒に消す
    if (!rText.hidden) {
      const def = CONFIG.variety.outcomeText[lr.outcome] ?? H.resultText[lr.rank];
      rText.textContent = def.text;
      rText.style.color = def.color;
      const hint = lr.dt == null ? '' : hintFor(lr.dt);
      rHint.textContent = hint;
      rHint.hidden = !hint;
      rPts.textContent = lr.points !== 0 ? `${lr.points > 0 ? '+' : ''}${lr.points}` : '';
      rPts.hidden = lr.points === 0;
    }

    if (debug) {
      const f = (x, n) => (x == null ? '—' : x.toFixed(n));
      dbg.textContent = `Δt ${f(lr?.dt, 3)}  d ${f(lr?.d, 2)}  ${lr?.rank ?? '—'}  ${extra.fps ?? ''}fps  ${v.state}`;
    }
  }

  function hintFor(dt) {
    if (Math.abs(dt) <= H.justSec) return H.hintLabels.just;
    return dt < 0 ? H.hintLabels.early : H.hintLabels.late;
  }

  // 画面座標 → 窓座標（0〜3、y は上向き）
  function toWindow(clientX, clientY) {
    const r = win.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / r.width) * W.cells,
      y: (1 - (clientY - r.top) / r.height) * W.cells,
    };
  }

  function showScreen(name, data = {}) {
    titleEl.hidden = name !== 'title';
    resultEl.hidden = name !== 'result';
    play.hidden = name !== 'play';
    if (name === 'title') showTitle(titleEl, data);
    if (name === 'result') showResult(resultEl, data);
  }

  function banner_(text) {
    banner.textContent = text;
    banner.hidden = false;
    replay(banner, 'show');
  }
  function flash() {
    flashEl.hidden = false;
    replay(flashEl, 'show');
  }

  return { render, toWindow, showScreen, layout, banner: banner_, flash, celebrate: onNewResult, windowEl: win };
}
