// キャラの立ち絵：ドット絵（升目に色を置いた小さな絵）を自動で描く。
// public/story/chars/<立ち絵>_<表情>.png があれば、そちらを優先して使う（自分で描いたドット絵に差し替えられる）
import { STORY } from '../config/story.js';

const G = STORY.spriteGrid;
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const base = import.meta.env?.BASE_URL ?? './';
const missing = new Set(); // 用意された絵がなかったファイル（同じ 404 を何度も出さない）

function paint(ctx, ch, expr) {
  const col = { ...STORY.defaultColors, ...Object.fromEntries(Object.entries(ch).filter(([k, v]) => v && ['jersey', 'helmet', 'skin'].includes(k))) };
  const hair = ch.hair ?? STORY.hair[hash(ch.id) % STORY.hair.length];
  const px = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const cx = G.w / 2;
  px(cx - 9, 30, 18, 14, col.jersey);                 // 肩・ユニフォーム
  px(cx - 3, 29, 6, 3, col.skin);                      // 首
  px(cx - 2, 33, 4, 8, '#FFFFFF');                     // 胸のライン
  px(cx - 8, 8, 16, 21, col.skin);                     // 顔
  px(cx - 9, 5, 18, 8, hair);                          // 前髪
  px(cx - 9, 9, 3, 12, hair); px(cx + 6, 9, 3, 12, hair); // もみあげ
  px(cx - 8, 3, 16, 3, col.helmet);                    // 帽子のつば
  const eye = '#1B1B1B';
  const eyeY = 18;
  if (expr === '笑顔') { px(cx - 6, eyeY, 4, 1, eye); px(cx + 2, eyeY, 4, 1, eye); px(cx - 3, 24, 6, 2, '#C62828'); px(cx - 2, 26, 4, 1, '#7F1D1D'); }
  else if (expr === '驚き') { px(cx - 6, eyeY - 1, 3, 4, eye); px(cx + 3, eyeY - 1, 3, 4, eye); px(cx - 1, 24, 3, 3, '#7F1D1D'); }
  else if (expr === '怒り') { px(cx - 6, eyeY - 2, 4, 1, eye); px(cx + 2, eyeY - 2, 4, 1, eye); px(cx - 6, eyeY, 3, 2, eye); px(cx + 3, eyeY, 3, 2, eye); px(cx - 3, 25, 6, 1, '#7F1D1D'); }
  else if (expr === '悲しみ') { px(cx - 6, eyeY, 3, 2, eye); px(cx + 3, eyeY, 3, 2, eye); px(cx - 3, 25, 6, 1, '#7F1D1D'); px(cx + 4, 21, 1, 3, '#7FB8FF'); }
  else if (expr === '無表情') { px(cx - 6, eyeY, 3, 3, '#4A4A4A'); px(cx + 3, eyeY, 3, 3, '#4A4A4A'); px(cx - 2, 25, 4, 1, '#7F1D1D'); px(cx - 6, eyeY + 3, 3, 1, '#9AA5B1'); px(cx + 3, eyeY + 3, 3, 1, '#9AA5B1'); }
  else if (expr === '照れ') { px(cx - 6, eyeY, 3, 2, eye); px(cx + 3, eyeY, 3, 2, eye); px(cx - 7, 21, 4, 2, '#FF8A80'); px(cx + 3, 21, 4, 2, '#FF8A80'); px(cx - 2, 25, 4, 1, '#7F1D1D'); }
  else { px(cx - 6, eyeY, 3, 3, eye); px(cx + 3, eyeY, 3, 3, eye); px(cx - 2, 25, 4, 1, '#7F1D1D'); }
}

// 立ち絵の <canvas> を作る（表情を変えるときは set(表情)）
export function createSprite(ch, expr = '通常') {
  const canvas = document.createElement('canvas');
  canvas.width = G.w;
  canvas.height = G.h;
  canvas.className = 'sprite-art';
  const ctx = canvas.getContext('2d');
  let token = 0;
  function set(e) {
    const mine = ++token;
    if (canvas.width !== G.w || canvas.height !== G.h) { canvas.width = G.w; canvas.height = G.h; }
    ctx.clearRect(0, 0, G.w, G.h);
    paint(ctx, ch, e);
    // 用意された絵があれば上書き（なければ 404 になるだけ。ドットの自動絵のまま）
    const url = `${base}${STORY.chars.dir}${ch.sprite}_${e}.png`;
    if (missing.has(url)) return;
    const img = new Image();
    img.onload = () => {
      if (mine !== token) return;
      // 用意された絵は、その大きさのまま使う（縦横比も絵に合わせる）
      const k = Math.min(1, STORY.chars.maxPx / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.round(img.naturalWidth * k);
      canvas.height = Math.round(img.naturalHeight * k);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    img.onerror = () => missing.add(url);
    img.src = url;
  }
  set(expr);
  return { el: canvas, set };
}
