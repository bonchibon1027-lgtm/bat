// ストーリーの BGM（台本の BGM: 名前 → 曲）。曲は最初に使うときに読み込み、前の曲とはクロスフェードで切り替える
import { CONFIG } from '../config.js';
import { STORY } from '../config/story.js';

const S = STORY.bgm;

// audio: createAudio() / url(file): 音ファイルの URL
export function createStoryBgm(audio, url) {
  let loading = null;
  const preload = () => {
    loading = loading ?? Promise.all(Object.values(S.tracks).filter((t) => t.file).map((t) => audio.load(`story_${t.file}`, url(t.file))));
    return loading;
  };
  return {
    preload,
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
