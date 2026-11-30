// ゲームの出来事を音に結びつける：どの場面で、どの音を、どれくらいの音量で鳴らすか
// 音そのものの再生は audio.js、音量や名前は config.js の audio にある
import { CONFIG } from './config.js';

const A = CONFIG.audio;
const V = A.vol;
const SWING_RANKS = ['S', 'A', 'B', 'C', 'FOUL', 'MISS'];
const HIT_RANKS = ['S', 'A', 'B', 'C', 'FOUL'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const around = (center, spread) => center + (Math.random() * 2 - 1) * spread;
const SWING_NAMES = ['swing1', 'swing2'];
const FIREWORK_NAMES = ['firework1', 'firework2', 'firework3'];

export function createSoundscape(audio) {
  let pitch = null;      // 今の球 { releaseAt, T }
  let mittDone = false;  // この球でミットの音を鳴らしたか
  let hitThisPitch = false;

  // 球がミットに入る音（T の時刻、またはそれより遅く決まったとき）
  function mitt(delay = 0) {
    if (mittDone) return;
    mittDone = true;
    audio.play('mitt', V.mitt, around(1, 0.05), delay);
  }

  function groan(gain, delay = 0.25) {
    audio.play('groan', gain, around(1, 0.06), delay);
  }

  // 審判の「ストライク」（毎回ではなく voiceRate の割合で）
  function strikeCall(delay) {
    if (Math.random() < A.voiceRate) audio.play('voice_strike', V.voice, 1, delay);
  }

  return {
    // 背景が決まった：環境音を流し始める / 止める
    enterStage(stage) { audio.startAmbience(A.ambience.byStage[stage], A.ambience.vol[stage]); },
    leave() { audio.stopAmbience(); },
    click() { audio.play('click', V.click); },
    firework() { audio.play(pick(FIREWORK_NAMES), V.firework, around(1, 0.12)); },

    onPitch(p) {
      pitch = { releaseAt: p.releaseAt, T: p.T };
      mittDone = false;
      hitThisPitch = false;
    },

    // 毎フレーム：球がミットに届く時刻（T）に、星をつかんでいなければミットの音
    update(v) {
      if (!pitch || mittDone || hitThisPitch || v.state !== 'PITCH') return;
      if (v.t >= v.T && !v.star.held) mitt();
    },

    // 判定が出た瞬間（指を離した瞬間 = スイングの始まり）
    onResult(r) {
      if (SWING_RANKS.includes(r.rank)) audio.play(pick(SWING_NAMES), V.swing, around(1, 0.06));
      if (HIT_RANKS.includes(r.rank)) hitThisPitch = true;
      if (r.rank === 'MISS') {
        // 球はそのままミットへ（まだ届いていなければ、届く時刻に）
        const wait = pitch ? Math.max(0, pitch.releaseAt + pitch.T - r.at) : 0;
        mitt(wait);
        groan(V.groan, wait + 0.3);
        strikeCall(wait + 0.45);
      } else if (r.rank === 'LOOKED') {
        mitt(A.mittLateSec); // 星をつかんだまま見逃したときだけ、ここで鳴る
        groan(V.groan, 0.25);
        strikeCall(0.4);
      }
    },

    // バットが球に届いた瞬間（combo: 今の連続数）
    onContact(r, combo) {
      if (r.rank === 'S') {
        audio.play('cheer_big', V.cheerBig, 1, 0.3);
      } else if (r.rank === 'A') {
        audio.play('cheer_small', V.cheerA, 1, 0.15);
      } else if (r.rank === 'B') {
        audio.play('cheer_small', V.cheerB, 0.95, 0.15);
      } else if (r.rank === 'C') {
        groan(V.groanSmall, 0.3);
      }
      if (HIT_RANKS.includes(r.rank) && Math.abs(r.dt) <= CONFIG.hud.justSec) {
        audio.play('just', V.just, 1, 0.05);
      }
      if (combo >= A.combo.from) {
        const rate = Math.min(A.combo.rateMax, 1 + (combo - A.combo.from) * A.combo.rateStep);
        audio.play('combo', V.combo, rate, 0.14);
      }
    },

    // ゲームが終わった（rank: 10 球モードの終了ランク、endless は null）
    onEnd(summary, isNew) {
      audio.stopAmbience();
      if (summary.rank == null) {
        audio.play('voice_strikeout', V.voice, 1, 0.2);
        return;
      }
      audio.play('result', V.result, 1, 0.1);
      if (isNew) {
        audio.play('record', V.record, 1, 1.4);
        audio.play('voice_newrecord', V.voice, 1, 3.0);
      } else if (summary.rank === 'S' || summary.rank === 'A') {
        audio.play('applause', V.applause, 1, 0.6);
        audio.play('voice_congrats', V.voice, 1, 1.5);
      }
    },
  };
}
