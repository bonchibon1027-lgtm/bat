// ゲームのステートマシン（DOM・three・時計を使わない。時刻は引数で受け取る）
import { CONFIG } from './config.js';
import { judge, endRank } from './judge.js';
import { resolve, resolveMash } from './rules.js';
import { createPitch, iconPos, ringRadius } from './pitch.js';

export const STATES = {
  TITLE: 'TITLE', SET: 'SET', WINDUP: 'WINDUP', PITCH: 'PITCH', HIT: 'HIT', END: 'END',
};
const T = CONFIG.timing;
const HOME = CONFIG.star.home;
const GRAB_STATES = [STATES.SET, STATES.WINDUP, STATES.PITCH];
const MASH = CONFIG.variety.mash;

const clampPt = (p) => ({
  x: Math.min(CONFIG.star.clampMax, Math.max(CONFIG.star.clampMin, p.x)),
  y: Math.min(CONFIG.star.clampMax, Math.max(CONFIG.star.clampMin, p.y)),
});
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function createGame({ rng, mode = CONFIG.defaultMode, forceKind = null, pitches = null }) {
  // pitches：球数の指定（ストーリーの試合）。10 球モードだけに効く
  const base = CONFIG.modes[mode];
  const m = pitches && base.pitches != null ? { ...base, pitches } : base;
  const listeners = { set: [], pitch: [], result: [], mash: [], tap: [], end: [] };
  const g = {
    state: STATES.TITLE, phaseStart: 0, now: 0,
    index: 0, prevCell: null, pitch: null, releaseAt: 0,
    star: { ...HOME }, held: false,
    score: 0, combo: 0, maxCombo: 0, homeRuns: 0, misses: 0,
    lastResult: null, mash: null, over: false, cause: null, paused: null, setSec: T.setSec,
  };

  const emit = (name, payload) => listeners[name].forEach((fn) => fn(payload));
  const enter = (state, at) => { g.state = state; g.phaseStart = at; };

  function startSet(at) {
    g.index += 1;
    g.pitch = createPitch(g.index, g.prevCell, rng, mode, forceKind);
    g.prevCell = g.pitch.cell;
    g.star = { ...HOME };
    g.held = false;
    // 構えの長さに、モードごとの揺らぎ（setJitter 秒）を足す。揺らぎ 0 のモードでは乱数を使わない
    g.setSec = T.setSec + (m.setJitter ? (rng() * 2 - 1) * m.setJitter : 0);
    enter(STATES.SET, at);
    emit('set', { index: g.index, total: m.pitches, at }); // 会話などを挟むなら、ここで pause する
  }

  function isOver() {
    if (g.over) return true;
    if (m.pitches == null) return g.misses >= m.maxMisses;
    return g.index >= m.pitches;
  }

  // 結果を得点・コンボ・ミス・ゲームオーバーに反映する
  function apply(res, rank) {
    g.score = Math.max(0, g.score + res.points);
    g.combo = res.nextCombo;
    g.maxCombo = Math.max(g.maxCombo, g.combo);
    if (res.outcome === 'score' && rank === 'S') g.homeRuns += 1;
    if (res.miss) g.misses += 1;
    if (res.gameOver) { g.over = true; g.cause = g.pitch.kind; }
  }

  function settle(rank, info, at) {
    const res = resolve(g.pitch.kind, rank, g.combo);
    apply(res, rank);
    g.lastResult = { rank, outcome: res.outcome, points: res.points, index: g.index, at, ...info };
    if (res.pending) g.mash = { count: 0, until: at + MASH.sec, rank, info };
    g.held = false;
    g.star = { ...HOME };
    enter(STATES.HIT, at);
    emit('result', g.lastResult);
  }

  // 連打の決着：打球が飛ぶか（成功）、不発か（時間切れ）。ここから結果表示と間が始まる
  function settleMash(success, at) {
    const m = g.mash;
    g.mash = null;
    const res = resolveMash(m.rank, g.combo, success);
    apply(res, m.rank);
    g.lastResult = { rank: m.rank, outcome: res.outcome, points: res.points, index: g.index, at, ...m.info };
    enter(STATES.HIT, at);
    emit('mash', g.lastResult);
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
    if (g.paused != null) return; // 会話中は時間を止める
    g.now = now;
    for (;;) {
      if (g.paused != null) return;
      const el = now - g.phaseStart;
      if (g.state === STATES.SET) {
        if (el < g.setSec) return;
        enter(STATES.WINDUP, g.phaseStart + g.setSec);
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
        if (g.mash) {
          if (now < g.mash.until) return;
          settleMash(false, g.mash.until);
          continue;
        }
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
      maxCombo: g.maxCombo, misses: g.misses, cause: g.cause,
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
        homeRuns: 0, misses: 0, lastResult: null, mash: null, over: false, cause: null,
      });
      startSet(now);
      advance(now);
    },

    update(now) {
      advance(now);
    },

    // 試合中の会話などで時間を止める（at：止める時刻）／ 再開（止めていた長さだけ、すべての予定を後ろへずらす）
    pause(at) { if (g.paused == null) g.paused = at; },
    resume(now) {
      if (g.paused == null) return;
      const d = Math.max(0, now - g.paused);
      g.paused = null;
      g.phaseStart += d;
      g.releaseAt += d;
      if (g.mash) g.mash.until += d;
      g.now = now;
    },

    // 打球のあとの待ちを飛ばして次へ進む（判定から skipMinSec 経っていれば）。進んだら true
    skip(now) {
      advance(now);
      if (g.state !== STATES.HIT || g.mash || g.paused != null || now - g.phaseStart < T.skipMinSec) return false;
      finishHit(now);
      return true;
    },

    // 画面のタップ：連打待ちのとき回数を数える（必要回数に届いたらその時刻で決着）
    tap(now) {
      advance(now);
      if (!g.mash) return;
      g.mash.count += 1;
      emit('tap', g.mash.count);
      if (g.mash.count >= MASH.need) settleMash(true, now);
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
        kind: g.pitch?.kind ?? 'ball',
        type: g.pitch?.type ?? 'straight', // 球種（投手のフォームの違いに使う）
        setSec: g.setSec, // この球の構えの長さ（揺らぎ込み）
        mash: g.mash ? { count: g.mash.count, need: MASH.need, left: g.mash.until - g.now } : null,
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
