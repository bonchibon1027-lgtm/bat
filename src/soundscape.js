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
  let pitch = null;      // 今の球 { releaseAt, T, speedKmh }
  let mittDone = false;  // この球でミットの音を鳴らしたか
  let hitThisPitch = false;
  let profile = A.reaction.stadium; // 今の背景の観客の反応
  let duckTimer = null;             // BGM を下げたあと、戻すタイマー

  // 球がミットに入る音（T の時刻、またはそれより遅く決まったとき）
  function mitt(delay = 0) {
    if (mittDone) return;
    mittDone = true;
    // 速い球ほど、強く少し高い音で
    const m = A.mittSpeed;
    const k = pitch ? Math.min(1, Math.max(0, (pitch.speedKmh - m.minKmh) / (m.maxKmh - m.minKmh))) : 0.5;
    audio.play('mitt', V.mitt * (m.gainMin + (m.gainMax - m.gainMin) * k), around(m.rateMin + (m.rateMax - m.rateMin) * k, 0.02), delay);
  }

  // 観客の音を重ねて鳴らす（背景ごとの表 A.reaction から）。role の確率（chance）に当たったときだけ。
  // 演出の音は group 'show' にして、スキップで止められるようにする（終了時の拍手は 'end'）
  function crowd(role, delay, rate = 1) {
    if (Math.random() >= (profile.chance[role] ?? 1)) return;
    const group = role === 'end' ? 'end' : 'show';
    profile[role].forEach(([name, gain]) => audio.play(name, gain, around(rate, 0.04), delay, group));
  }

  // 審判の「ストライク」（毎回ではなく voiceRate の割合で）
  function strikeCall(delay) {
    if (profile.umpire && Math.random() < A.voiceRate) audio.play('voice_strike', V.voice, 1, delay, 'show');
  }

  return {
    // 背景が決まった：環境音を流し始める / 止める
    enterStage(stage) {
      profile = A.reaction[stage];
      audio.startAmbience(A.ambience.byStage[stage], A.ambience.vol[stage]);
      if (A.bgm.file) audio.startBgm(A.bgm.file, A.bgm.vol);
    },
    // 試合・画面を終える：環境音・BGM を止め、残っている歓声や声（演出の音・拍手）も止める
    leave() { audio.stopAmbience(A.leaveFadeSec); audio.stopBgm(A.leaveFadeSec); audio.cut('show'); audio.cut('end'); },
    // ホームランの間だけ BGM を下げる（歓声と打球音を聞かせる）
    duckBgm() {
      audio.bgmLevel(A.bgm.duckMult, A.bgm.duckSec);
      clearTimeout(duckTimer);
      duckTimer = setTimeout(() => audio.bgmLevel(1, A.bgm.fadeInSec), A.bgm.duckHoldSec * CONFIG.time.msPerSec);
    },
    // 演出をスキップした：歓声・拍手・落胆・花火・場内アナウンスを止め、下げていた BGM を戻す
    onSkip() {
      audio.cut('show');
      clearTimeout(duckTimer);
      audio.bgmLevel(1, A.bgm.fadeInSec);
    },
    // 爆弾の爆発：花火の音を低く
    boom() { audio.play(pick(FIREWORK_NAMES), CONFIG.variety.boom.vol, CONFIG.variety.boom.rate, 0, 'show'); crowd('miss', 0.4); },
    // 連打の 1 回ごと（回数が増えるほど少し高く）と、決着
    tap(n) { audio.play('click', V.click, 1 + n * 0.04); },
    onMash(r) { if (r.outcome === 'dud') crowd('miss', 0.2); },
    click() { audio.play('click', V.click); },
    firework() { audio.play(pick(FIREWORK_NAMES), V.firework * profile.firework, around(1, 0.12), 0, 'show'); },

    onPitch(p) {
      pitch = { releaseAt: p.releaseAt, T: p.T, speedKmh: p.speedKmh };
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
        crowd('miss', wait + 0.3);
        strikeCall(wait + 0.45);
      } else if (r.outcome === 'nice') {
        mitt(A.mittLateSec);
        audio.play('just', V.just, 1.2, 0.2, 'show');
      } else if (r.rank === 'LOOKED') {
        mitt(A.mittLateSec); // 星をつかんだまま見逃したときだけ、ここで鳴る
        crowd('miss', 0.25);
        strikeCall(0.4);
      }
    },

    // バットが球に届いた瞬間（combo: 今の連続数）
    onContact(r, combo) {
      if (r.outcome === 'penalty') { crowd('miss', 0.2); return; }
      if (r.outcome && r.outcome !== 'score') return; // 爆発・連打待ちは歓声なし
      if (r.rank === 'S') {
        crowd('S', 0.3);
        if (profile.announcer && A.homeRunVoice) audio.play(A.homeRunVoice, V.homeRunVoice, 1, A.homeRunVoiceDelay, 'show');
      } else if (r.rank === 'A') {
        crowd('A', 0.15);
      } else if (r.rank === 'B') {
        crowd('B', 0.15, 0.97);
      } else if (r.rank === 'C') {
        crowd('C', 0.3);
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
      audio.stopBgm();
      if (summary.rank == null) {
        audio.play('voice_strikeout', V.voice, 1, 0.2);
        return;
      }
      audio.play('result', V.result, 1, 0.1);
      if (isNew) {
        audio.play('record', V.record, 1, 1.4);
        audio.play('voice_newrecord', V.voice, 1, 3.0);
      } else if (summary.rank === 'S' || summary.rank === 'A') {
        crowd('end', 0.6);
        audio.play('voice_congrats', V.voice, 1, 1.5);
      }
    },
  };
}
