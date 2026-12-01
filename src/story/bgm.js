// ストーリーの BGM（台本の BGM: 名前 → 曲）。曲は最初に使うときに読み込み、前の曲とはクロスフェードで切り替える
import { CONFIG } from '../config.js';
import { STORY } from '../config/story.js';

const S = STORY.bgm;

// audio: createAudio() / url(file): 音ファイルの URL
export function createStoryBgm(audio, url) {
  let loading = null;
  let hitTimer = null;
  const preload = () => {
    loading = loading ?? Promise.all(Object.values(S.tracks).filter((t) => t.file).map((t) => audio.load(`story_${t.file}`, url(t.file))));
    return loading;
  };
  const stopHits = () => { clearTimeout(hitTimer); hitTimer = null; };
  const scheduleHit = () => {
    const [a, b] = STORY.ambient.hitEverySec;
    hitTimer = setTimeout(() => {
      audio.play(STORY.ambient.hitName, STORY.ambient.hitVol, 1 + (Math.random() * 2 - 1) * STORY.ambient.hitRate);
      scheduleHit();
    }, (a + Math.random() * (b - a)) * CONFIG.time.msPerSec);
  };
  const hash = (id) => [...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return {
    preload,
    // 文字が出る「ピコ」。話す人（id）ごとに高さが違う。地の文（null）は低め
    blip(who) {
      const f = STORY.sfx;
      const freq = who ? f.blipBase + (hash(who) % f.blipVariants) * f.blipStep : f.narrationFreq;
      audio.tone(f.blipType, freq, f.blipVol, f.blipSec);
    },
    // タップで次へ送るときの「ピ」
    beep() { const f = STORY.sfx; audio.tone(f.tapType, f.tapFreq, f.tapVol, f.tapSec); },
    // 会話の背景に合わせた環境音（舞台の名前のとき）。バッセンでは打球音（カキーン）を小さく繰り返す
    setAmbient(bgName) {
      stopHits();
      const stage = STORY.stages[bgName];
      if (!stage) { audio.stopAmbience(); return; }
      const A = CONFIG.audio.ambience;
      audio.startAmbience(A.byStage[stage], A.vol[stage] * STORY.ambient.mult);
      if (STORY.ambient.hitStages.includes(bgName)) scheduleHit();
    },
    stopAmbient() { stopHits(); audio.stopAmbience(); },
    async play(name) {
      if (name === '停止') { audio.stopBgm(); return; }
      const t = S.tracks[name];
      if (!t) return;
      if (!t.file) { audio.startBgm(CONFIG.audio.bgm.file, CONFIG.audio.bgm.vol); return; }
      await preload();
      audio.startBgm(`story_${t.file}`, t.vol);
    },
  };
}
