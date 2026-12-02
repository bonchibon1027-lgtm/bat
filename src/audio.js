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

  // 読み込んだ効果音（mp3）。名前 → AudioBuffer
  const buffers = {};
  const log = []; // 再生した音の記録（確認用）

  // 読み込んだ効果音を鳴らす。読み込めていなければ false
  // gain: 音量 / rate: 再生速度（高くすると音も高くなる）/ delay: 何秒後に鳴らすか
  // group を付けて鳴らした音は、あとで cut(group) でまとめて止められる（まだ鳴り始めていない予約の音も止まる）
  const live = new Set(); // { src, gain, group }
  function playBuffer(name, gainValue = 1, rate = 1, delay = 0, group = null) {
    const buf = buffers[name];
    if (!buf) return false;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = gainValue;
    src.connect(g);
    g.connect(ctx.destination);
    src.start(ctx.currentTime + delay);
    if (group) {
      const item = { src, gain: g, group };
      live.add(item);
      src.onended = () => live.delete(item);
    }
    log.push({ name, gain: +gainValue.toFixed(2), rate: +rate.toFixed(2), at: +ctx.currentTime.toFixed(2), group });
    if (log.length > A.logMax) log.shift();
    return true;
  }

  // group の音を、短いフェードで止める。鳴る予定でまだ始まっていない音も、鳴らさない
  function cut(group, fade = A.cutFadeSec) {
    const t = ctx.currentTime;
    let n = 0;
    live.forEach((item) => {
      if (item.group !== group) return;
      item.gain.gain.cancelScheduledValues(t);
      item.gain.gain.setValueAtTime(item.gain.gain.value, t);
      item.gain.gain.linearRampToValueAtTime(0, t + fade);
      item.src.stop(t + fade + 0.02);
      live.delete(item);
      n += 1;
    });
    if (n > 0) log.push({ name: `cut ${group} (${n})`, gain: 0, rate: 1, at: +t.toFixed(2), group: null });
  }

  // ループ再生の 1 チャンネル（環境音と BGM で 1 つずつ）。同時に 1 つだけ。切り替えるときは前のをフェードアウトする
  function loopChannel(fadeInSec, fadeOutSec) {
    let cur = null; // { name, src, gain, base }
    function stop(fade = fadeOutSec) {
      if (!cur) return;
      const { src, gain } = cur;
      const t = ctx.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value, t);
      gain.gain.linearRampToValueAtTime(0, t + fade);
      src.stop(t + fade + 0.05);
      cur = null;
    }
    // opts：{ start, loopStart, loopEnd, fadeIn }（秒）。曲の途中から流す・盛り上がるところだけをくり返す
    function start(name, gainValue, opts = {}) {
      if (!ensure() || !buffers[name]) return false;
      if (cur && cur.name === name) return true;
      stop();
      const src = ctx.createBufferSource();
      src.buffer = buffers[name];
      src.loop = true;
      if (opts.loopStart != null) src.loopStart = opts.loopStart;
      if (opts.loopEnd != null) src.loopEnd = opts.loopEnd;
      const gain = ctx.createGain();
      const t = ctx.currentTime;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(gainValue, t + (opts.fadeIn ?? fadeInSec));
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(t, opts.start ?? 0);
      cur = { name, src, gain, base: gainValue };
      log.push({ name: name + ' (loop)', gain: gainValue, rate: 1, at: +t.toFixed(2) });
      return true;
    }
    // 音量を base の mult 倍へ sec 秒で動かす（ホームランの間だけ BGM を下げる、など）
    function level(mult, sec) {
      if (!cur) return;
      const g = cur.gain.gain;
      const t = ctx.currentTime;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(cur.base * mult, t + sec);
    }
    return { start, stop, level };
  }
  let ambCh = null;
  let bgmCh = null;
  const channels = () => {
    if (!ambCh) {
      ambCh = loopChannel(A.ambience.fadeInSec, A.ambience.fadeOutSec);
      bgmCh = loopChannel(A.bgm.fadeInSec, A.bgm.fadeOutSec);
    }
  };

  return {
    // 最初のタップで呼ぶ（スマホの音声制限のため）
    unlock() {
      try { ensure(); } catch { /* 音が出なくても遊べる */ }
    },
    // 効果音（mp3）を名前をつけて読み込む。失敗しても遊べる（合成音で代わりに鳴らす）
    async load(name, url) {
      try {
        const c = ensure();
        if (!c) return;
        const res = await fetch(url);
        buffers[name] = await c.decodeAudioData(await res.arrayBuffer());
      } catch { delete buffers[name]; }
    },
    // 読み込めた効果音の名前・再生の記録（確認用）
    loaded: () => Object.keys(buffers),
    log: () => log.slice(),
    clearLog() { log.length = 0; },
    // 効果音を鳴らす（読み込めていなければ false）
    play(name, gainValue, rate, delay, group) {
      if (!ensure()) return false;
      return playBuffer(name, gainValue, rate, delay, group);
    },
    cut(group, fade) { if (ctx) cut(group, fade); },
    liveCount: (group) => [...live].filter((i) => !group || i.group === group).length,
    has: (name) => Boolean(buffers[name]),
    // 合成の短い音（会話の文字送り・タップなど）。type: 'sine' | 'square' …
    tone(type, freq, gainValue, sec) { if (ensure()) osc(type, freq, gainValue, sec); },
    startAmbience(name, g) { if (!ensure()) return false; channels(); return ambCh.start(name, g); },
    stopAmbience(fade) { if (ctx) { channels(); ambCh.stop(fade); } },
    startBgm(name, g, opts) { if (!ensure()) return false; channels(); return bgmCh.start(name, g, opts); },
    stopBgm(fade) { if (ctx) { channels(); bgmCh.stop(fade); } },
    // BGM の音量を、元の mult 倍へ sec 秒で動かす
    bgmLevel(mult, sec) { if (ctx) { channels(); bgmCh.level(mult, sec); } },
    homeRun() {
      if (!ensure()) return;
      playBuffer('homerun', A.homeRunGain); // 打球音（スキップしても止めない）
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
      } else if (A.hitGain[rank] != null && playBuffer('hit', A.hitGain[rank])) {
        // ホームラン以外の打球（会心・ヒット・凡打・ファウル）は打球音のファイル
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
