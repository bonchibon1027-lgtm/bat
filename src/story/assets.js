// ストーリーの画像（立ち絵・背景・一枚絵）を、使う前に読み込んでおく。画像が遅れて現れる「興ざめ」を防ぐ
import { STORY } from '../config/story.js';

const base = import.meta.env?.BASE_URL ?? './';
const cache = new Map(); // url → Promise<Image | null>（null はファイルがない）

// 絵を 1 枚読み込む（デコードまで済ませる）。同じ URL は 1 回だけ
export function loadImage(url) {
  if (!cache.has(url)) {
    // 通信が一瞬とぎれても読み込めるよう、失敗したら少し待って 2 回までやり直す（本当にファイルがないときだけ null）
    const once = () => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => resolve(img));
      img.onerror = () => resolve(null);
      img.src = url;
    });
    cache.set(url, (async () => {
      for (let i = 0; i <= STORY.imageRetries; i++) {
        const img = await once();
        if (img) return img;
        if (i < STORY.imageRetries) await new Promise((r) => setTimeout(r, STORY.imageRetryMs));
      }
      return null;
    })());
  }
  return cache.get(url);
}

export const spriteUrl = (sprite, expr) => `${base}${STORY.chars.dir}${sprite}_${expr}.png`;
export const bgUrls = (name) => STORY.bg.exts.map((e) => `${base}${STORY.bg.dir}${encodeURIComponent(name)}.${e}`);
export const cgUrls = (name) => STORY.cg.exts.map((e) => `${base}${STORY.cg.dir}${encodeURIComponent(name)}.${e}`);

// 先に見つかった絵を返す { url, img }。どれもなければ null
export async function loadFirst(urls) {
  for (const url of urls) {
    const img = await loadImage(url);
    if (img) return { url, img };
  }
  return null;
}

// 章（chapters）で使う画像を読み込む。timeoutMs を過ぎたら、読み込み中でも先へ進める
export function preload(script, chapters, timeoutMs = null) {
  const jobs = [];
  chapters.forEach((ch) => {
    const faces = new Map(); // キャラ id → 使う表情
    const need = (id, expr) => { if (!faces.has(id)) faces.set(id, new Set(['通常'])); if (expr) faces.get(id).add(expr); };
    ch.cmds.forEach((c) => {
      if (c.op === 'show') need(c.id, c.expr);
      else if (c.op === 'say' && c.who) need(c.who, c.expr);
      else if (c.op === 'bg') jobs.push(loadFirst(bgUrls(c.name)));
      else if (c.op === 'cg' && c.name) jobs.push(loadFirst(cgUrls(c.name)));
    });
    faces.forEach((exprs, id) => {
      const sprite = script.characters[id]?.sprite ?? id;
      exprs.forEach((e) => jobs.push(loadImage(spriteUrl(sprite, e))));
    });
  });
  const all = Promise.all(jobs);
  return timeoutMs == null ? all : Promise.race([all, new Promise((r) => setTimeout(r, timeoutMs))]);
}
