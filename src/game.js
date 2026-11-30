// ゲームのステートマシン（DOM・three・時計を使わない。時刻は引数で受け取る）
import { CONFIG } from './config.js';
import { judge, scoreFor, endRank } from './judge.js';
import { createPitch, iconPos, ringRadius } from './pitch.js';

export const STATES = {
  TITLE: 'TITLE', SET: 'SET', WINDUP: 'WINDUP', PITCH: 'PITCH', HIT: 'HIT', END: 'END',
};
const T = CONFIG.timing;
const HOME = CONFIG.star.home;
const GRAB_STATES = [STATES.SET, STATES.WINDUP, STATES.PITCH];
const NO_HIT_RANKS = ['MISS', 'LOOKED', 'C']; // エンドレスで「ミス」に数える判定

const clampPt = (p) => ({
  x: Math.min(CONFIG.star.clampMax, Math.max(CONFIG.star.clampMin, p.x)),
  y: Math.min(CONFIG.star.clampMax, Math.max(CONFIG.star.clampMin, p.y)),
});
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function createGame({ rng, mode = CONFIG.defaultMode }) {
  const m = CONFIG.modes[mode];
  const listeners = { pitch: [], result: [], end: [] };
  const g = {
    state: STATES.TITLE, phaseStart: 0, now: 0,
    index: 0, prevCell: null, pitch: null, releaseAt: 0,
    star: { ...HOME }, held: false,
    score: 0, combo: 0, maxCombo: 0, homeRuns: 0, misses: 0,
    lastResult: null,
  };

  const emit = (name, payload) => listeners[name].forEach((fn) => fn(payload));
  const enter = (state, at) => { g.state = state; g.phaseStart = at; };

  function startSet(at) {
    g.index += 1;
    g.pitch = createPitch(g.index, g.prevCell, rng, mode);
    g.prevCell = g.pitch.cell;
    g.star = { ...HOME };
    g.held = false;
    enter(STATES.SET, at);
  }

  function isOver() {
    if (m.pitches == null) return g.misses >= m.maxMisses;
    return g.index >= m.pitches;
  }

  function settle(rank, info, at) {
    const { points, nextCombo } = scoreFor(rank, g.combo);
    g.score += points;
    g.combo = nextCombo;
    g.maxCombo = Math.max(g.maxCombo, nextCombo);
    if (rank === 'S') g.homeRuns += 1;
    if (NO_HIT_RANKS.includes(rank)) g.misses += 1;
    g.lastResult = { rank, points, index: g.index, at, ...info };
    g.held = false;
    g.star = { ...HOME };
    enter(STATES.HIT, at);
    emit('result', g.lastResult);
  }

  // 判定・打球を終えて、次の球（または終了）へ
  function finishHit(at) {
    if (isOver()) {
      enter(STATES.END, at);
      emit('end', summary());
    } else {
      startSet(at);
    }
  }

  // 時刻 now までに起きるはずの遷移をすべて進める
  function advance(now) {
    g.now = now;
    for (;;) {
      const el = now - g.phaseStart;
      if (g.state === STATES.SET) {
        if (el < T.setSec) return;
        enter(STATES.WINDUP, g.phaseStart + T.setSec);
      } else if (g.state === STATES.WINDUP) {
        if (el < T.windupSec) return;
        g.releaseAt = g.phaseStart + T.windupSec;
        enter(STATES.PITCH, g.releaseAt);
        emit('pitch', { ...g.pitch, releaseAt: g.releaseAt });
      } else if (g.state === STATES.PITCH) {
        const deadline = g.releaseAt + g.pitch.T + T.swingWindowSec;
        if (now < deadline) return;
        settle('LOOKED', { dt: null, d: null, dy: null, t: deadline - g.releaseAt, sx: null, sy: null }, deadline);
      } else if (g.state === STATES.HIT) {
        const hitSec = T.resultSec + T.restSec; // 判定・打球の後に間を取ってから次の球へ
        if (el < hitSec) return;
        finishHit(g.phaseStart + hitSec);
      } else {
        return;
      }
    }
  }

  function summary() {
    return {
      mode, score: g.score, pitches: g.index, homeRuns: g.homeRuns,
      maxCombo: g.maxCombo, misses: g.misses,
      rank: m.pitches == null ? null : endRank(g.score),
    };
  }

  return {
    on(name, fn) {
      listeners[name].push(fn);
      return () => { listeners[name] = listeners[name].filter((f) => f !== fn); };
    },

    start(now) {
      Object.assign(g, {
        index: 0, prevCell: null, score: 0, combo: 0, maxCombo: 0,
        homeRuns: 0, misses: 0, lastResult: null,
      });
      startSet(now);
      advance(now);
    },

    update(now) {
      advance(now);
    },

    // 打球のあとの待ちを飛ばして次へ進む（判定から skipMinSec 経っていれば）。進んだら true
    skip(now) {
      advance(now);
      if (g.state !== STATES.HIT || now - g.phaseStart < T.skipMinSec) return false;
      finishHit(now);
      return true;
    },

    // pointerdown：星の中心から grabRadius 以内ならホールド開始
    grab(x, y, now) {
      advance(now);
      if (!GRAB_STATES.includes(g.state) || g.held) return;
      if (dist({ x, y }, g.star) > CONFIG.star.grabRadius) return;
      g.held = true;
      g.star = clampPt({ x, y });
    },

    // pointermove：ホールド中だけ星が指に追従する
    move(x, y, now) {
      advance(now);
      if (g.held) g.star = clampPt({ x, y });
    },

    // pointerup：PITCH 中ならスイング判定。それ以外は星を初期位置へ戻すだけ
    release(now) {
      advance(now);
      if (!g.held) return;
      if (g.state !== STATES.PITCH) {
        g.held = false;
        g.star = { ...HOME };
        return;
      }
      const t = now - g.releaseAt;
      const icon = iconPos(g.pitch, t);
      const dt = t - g.pitch.T;
      const d = dist(g.star, icon);
      const dy = g.star.y - icon.y;
      const rank = judge({ held: true, dt, d, scale: m.judgeScale });
      settle(rank, { dt, d, dy, t, sx: g.star.x, sy: g.star.y }, now);
    },

    view() {
      const pitching = g.state === STATES.PITCH;
      const t = g.now - g.releaseAt;
      return {
        state: g.state,
        mode,
        index: g.index,
        total: m.pitches,
        misses: g.misses,
        maxMisses: m.maxMisses ?? null,
        score: g.score,
        combo: g.combo,
        maxCombo: g.maxCombo,
        homeRuns: g.homeRuns,
        speedKmh: g.pitch?.speedKmh ?? null,
        star: { ...g.star, held: g.held },
        T: g.pitch?.T ?? null,
        t: pitching ? t : null,
        phaseEl: g.now - g.phaseStart,
        icon: pitching ? iconPos(g.pitch, t) : null,
        ringR: pitching ? ringRadius(t, g.pitch.T) : null,
        target: g.pitch?.target ?? null,
        lastResult: g.lastResult,
        resultTextVisible: g.state === STATES.HIT && g.now - g.phaseStart < T.resultTextSec,
      };
    },
  };
}
