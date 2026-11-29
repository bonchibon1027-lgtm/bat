// Web Audio の合成音（音声ファイルは使わない）
import { CONFIG } from './config.js';

const A = CONFIG.audio;

export function createAudio() {
  let ctx = null;
  let noiseBuf = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const n = Math.floor(ctx.sampleRate * A.wind.sec * 2);
      noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // 減衰するエンベロープ付きの音を 1 つ鳴らす
  function env(gainValue, sec, start) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainValue, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + sec);
    g.connect(ctx.destination);
    return g;
  }

  function osc(type, freq, gainValue, sec) {
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.connect(env(gainValue, sec, t));
    o.start(t);
    o.stop(t + sec);
  }

  function noise(filterType, freq, q, gainValue, sec) {
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = freq;
    f.Q.value = q;
    src.connect(f);
    f.connect(env(gainValue, sec, t));
    src.start(t, 0, sec);
  }

  let homeRunBuf = null;

  return {
    // 最初のタップで呼ぶ（スマホの音声制限のため）
    unlock() {
      try { ensure(); } catch { /* 音が出なくても遊べる */ }
    },
    // ホームランの効果音を読み込む（url は mp3。失敗しても遊べる）
    async loadHomeRun(url) {
      try {
        const c = ensure();
        if (!c) return;
        const res = await fetch(url);
        homeRunBuf = await c.decodeAudioData(await res.arrayBuffer());
      } catch { homeRunBuf = null; }
    },
    homeRun() {
      if (!ensure() || !homeRunBuf) return;
      const src = ctx.createBufferSource();
      src.buffer = homeRunBuf;
      const g = ctx.createGain();
      g.gain.value = A.homeRunGain;
      src.connect(g);
      g.connect(ctx.destination);
      src.start();
    },
    // 投球のリリース：風切り音
    whoosh() {
      if (!ensure()) return;
      noise('bandpass', A.wind.freq, A.wind.q, A.gain.wind, A.wind.sec);
    },
    // 判定ごとの音。LOOKED は無音
    result(rank) {
      if (!ensure()) return;
      if (rank === 'S') {
        A.S.freqs.forEach((f) => osc('sine', f, A.gain.S, A.S.sec));
      } else if (rank === 'A' || rank === 'B') {
        osc('sine', A.AB.freq, A.gain.AB, A.AB.sec);
      } else if (rank === 'C' || rank === 'FOUL') {
        osc('triangle', A.C.freq, A.gain.C, A.C.sec);
      } else if (rank === 'MISS') {
        noise('lowpass', A.MISS.lowpass, 1, A.gain.MISS, A.MISS.sec);
      }
      if (rank === 'S' && navigator.vibrate) navigator.vibrate(A.vibrateS);
    },
  };
}
