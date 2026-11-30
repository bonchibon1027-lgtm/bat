// dist/ を 1 つの HTML（dist/sukatto-bat.html）にまとめる。
// Chrome で file:// から直接開けるように、JS・CSS・画像をすべて埋め込む。
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
let html = readFileSync(join(dist, 'index.html'), 'utf8');

const dataUri = (file, mime) =>
  `data:${mime};base64,${readFileSync(join(dist, file)).toString('base64')}`;

const scriptTag = html.match(/<script type="module"[^>]*src="\.?\/?(assets\/[^"]+\.js)"[^>]*><\/script>/);
const cssTag = html.match(/<link rel="stylesheet"[^>]*href="\.?\/?(assets\/[^"]+\.css)"[^>]*>/);
if (!scriptTag || !cssTag) throw new Error('dist/index.html の形が想定と違います');

const js = readFileSync(join(dist, scriptTag[1]), 'utf8').replace(/<\/script/gi, '<\\/script');
const css = readFileSync(join(dist, cssTag[1]), 'utf8');

const assets = { logo: dataUri('logo.png', 'image/png'), homerun: dataUri('homerun.mp3', 'audio/mpeg'), hit: dataUri('hit.mp3', 'audio/mpeg') };
const icon = dataUri('icon.png', 'image/png');
// public/audio/*.mp3 を { 名前: data URI } にして埋め込む
import { readdirSync } from 'node:fs';
const audioDir = join(dist, 'audio');
assets.audio = existsSync(audioDir)
  ? Object.fromEntries(readdirSync(audioDir).filter((f) => f.endsWith('.mp3')).map((f) => [f.replace(/\.mp3$/, ''), dataUri(`audio/${f}`, 'audio/mpeg')]))
  : {};

// 置換文字列の $ の解釈を避けるため、関数で置換する
const put = (from, to) => { html = html.replace(from, () => to); };
put(scriptTag[0], '');
put(cssTag[0], `<style>${css}</style>`);
html = html.replace(/<link rel="icon"[^>]*>/, () => `<link rel="icon" type="image/png" href="${icon}" />`);
put('</head>', `<script>window.__ASSETS__ = ${JSON.stringify(assets)};</script>\n</head>`);
put('</body>', `<script type="module">${js}</script>\n</body>`);

const out = join(dist, 'sukatto-bat.html');
writeFileSync(out, html);
console.log(`wrote ${out} (${(html.length / 1024).toFixed(0)} KB)`);
