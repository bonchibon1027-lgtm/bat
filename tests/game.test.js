import { describe, it, expect } from 'vitest';
import { CONFIG } from '../src/config.js';
import { createRng } from '../src/rng.js';
import { createGame, STATES } from '../src/game.js';

const SET_WINDUP = CONFIG.timing.setSec + CONFIG.timing.windupSec; // 1.4 秒で球を放つ
const DEADLINE = CONFIG.timing.swingWindowSec;

// 指定モードでゲームを作り、最初の pitch イベントを取り出す
function setup(mode, seed = 1) {
  const game = createGame({ rng: createRng(seed), mode });
  const pitches = [];
  const results = [];
  const ends = [];
  game.on('pitch', (p) => pitches.push(p));
  game.on('result', (r) => results.push(r));
  game.on('end', (e) => ends.push(e));
  return { game, pitches, results, ends };
}

// 指定時刻まで 0.01 秒刻みで進め、条件が満たされたら止める
function stepUntil(game, cond, from, limit) {
  let t = from;
  while (t < limit) {
    game.update(t);
    if (cond()) return t;
    t += 0.01;
  }
  throw new Error('stepUntil: limit reached');
}

describe('game: 1球目をちょうど T で離すと S', () => {
  it('normal mode, star on the ball at t = T', () => {
    const { game, pitches, results } = setup('normal');
    game.start(0);
    game.grab(1.5, 1.5, 0.1);           // 星をつかむ（セット中）
    game.update(SET_WINDUP + 0.001);     // 球を放つ
    const p = pitches[0];
    expect(p.index).toBe(1);
    expect(p.T).toBeCloseTo(1.2, 9);
    game.move(p.target.x, p.target.y, SET_WINDUP + p.T);
    game.release(SET_WINDUP + p.T);
    expect(results).toHaveLength(1);
    expect(results[0].rank).toBe('S');
    expect(results[0].dt).toBeCloseTo(0, 9);
    expect(results[0].d).toBeCloseTo(0, 9);
    expect(game.view().score).toBe(100);
  });
});

describe('game: 10 球で end', () => {
  it('ends after the 10th pitch is judged', () => {
    const { game, pitches, ends } = setup('normal');
    game.start(0);
    stepUntil(game, () => ends.length === 1, 0, 200);
    expect(pitches).toHaveLength(10);
    expect(ends).toHaveLength(1);
    expect(ends[0].pitches).toBe(10);
    expect(ends[0].rank).toBe('D');
  });
});

describe('game: ホールドなしは LOOKED', () => {
  it('no grab, so the pass is LOOKED at the deadline', () => {
    const { game, pitches, results } = setup('normal');
    game.start(0);
    stepUntil(game, () => results.length === 1, 0, 10);
    expect(results[0].rank).toBe('LOOKED');
    expect(results[0].at).toBeCloseTo(SET_WINDUP + pitches[0].T + DEADLINE, 9);
  });
});

describe('game: 離すのが早すぎ・遅すぎ', () => {
  it('releasing before the pitch is thrown has no penalty; the star returns home', () => {
    const { game, results } = setup('normal');
    game.start(0);
    game.grab(1.5, 1.5, 0.1);
    game.move(2.0, 2.0, 0.2);
    game.release(0.3);
    expect(results).toHaveLength(0);
    expect(game.view().star).toMatchObject({ x: 1.5, y: 1.5, held: false });
  });
});

describe('game: かんたんでは |dt| = 0.050 でも S', () => {
  it('easy: swing 0.050 s late with the star on the ball', () => {
    const { game, pitches, results } = setup('easy');
    game.start(0);
    game.grab(1.5, 1.5, 0.1);
    game.update(SET_WINDUP + 0.001);
    const p = pitches[0];
    expect(p.T).toBeCloseTo(1.32, 9);
    const t = SET_WINDUP + p.T + 0.05;
    game.move(p.target.x, p.target.y, t);
    game.release(t);
    expect(results[0].rank).toBe('S');
  });
});

describe('game: エンドレス', () => {
  it('3 misses end the game; a foul is not counted as a miss', () => {
    const { game, pitches, results, ends } = setup('endless');
    game.start(0);
    game.grab(1.5, 1.5, 0.1);
    // 1球目：ファウル（|dt| = 0.22、位置は合っている）
    game.update(SET_WINDUP + 0.001);
    const p1 = pitches[0];
    const t1 = SET_WINDUP + p1.T + 0.22;
    game.move(p1.target.x, p1.target.y, t1);
    game.release(t1);
    expect(results[0].rank).toBe('FOUL');
    expect(game.view().misses).toBe(0);
    expect(game.view().combo).toBe(0);
    // 2〜4球目：ホールドしないので見逃し ×3 で終了
    stepUntil(game, () => ends.length === 1, t1, 200);
    expect(ends[0].misses).toBe(3);
    expect(ends[0].pitches).toBe(4);
    expect(ends[0].rank).toBeNull();
  });
});

describe('game: 状態の名前', () => {
  it('moves through SET, WINDUP, PITCH and HIT', () => {
    const { game } = setup('normal');
    game.start(0);
    expect(game.view().state).toBe(STATES.SET);
    game.update(CONFIG.timing.setSec + 0.01);
    expect(game.view().state).toBe(STATES.WINDUP);
    game.update(SET_WINDUP + 0.01);
    expect(game.view().state).toBe(STATES.PITCH);
    game.update(SET_WINDUP + 1.2 + DEADLINE + 0.01);
    expect(game.view().state).toBe(STATES.HIT);
  });
});

describe('game: 打球のあとに間がある', () => {
  it('the next SET starts only after resultSec + restSec', () => {
    const { game, pitches, results } = setup('normal');
    game.start(0);
    game.grab(1.5, 1.5, 0.1);
    game.update(SET_WINDUP + 0.001);
    const p = pitches[0];
    game.move(p.target.x, p.target.y, SET_WINDUP + p.T);
    game.release(SET_WINDUP + p.T);
    expect(results).toHaveLength(1);
    const hitAt = results[0].at;
    const gap = CONFIG.timing.resultSec + CONFIG.timing.restSec;
    game.update(hitAt + gap - 0.05);
    expect(game.view().state).toBe(STATES.HIT);
    game.update(hitAt + gap + 0.01);
    expect(game.view().state).toBe(STATES.SET);
    expect(game.view().index).toBe(2);
  });
});

describe('game: 打球のあとの待ちを飛ばす', () => {
  function hitFirst(mode = 'normal') {
    const ctx = setup(mode);
    ctx.game.start(0);
    ctx.game.update(SET_WINDUP + 0.001);
    return ctx;
  }
  it('skip during HIT goes straight to the next SET', () => {
    const { game, results } = hitFirst();
    stepUntil(game, () => results.length === 1, SET_WINDUP, 10);
    const at = results[0].at;
    expect(game.skip(at + 0.1)).toBe(false); // 早すぎる（誤タップ防止）
    expect(game.view().state).toBe(STATES.HIT);
    expect(game.skip(at + CONFIG.timing.skipMinSec + 0.01)).toBe(true);
    expect(game.view().state).toBe(STATES.SET);
    expect(game.view().index).toBe(2);
  });
  it('skip does nothing outside HIT', () => {
    const { game } = hitFirst();
    expect(game.skip(SET_WINDUP + 0.1)).toBe(false);
    expect(game.view().state).toBe(STATES.PITCH);
  });
  it('skipping the last result ends the game', () => {
    const { game, results, ends } = setup('endless');
    game.start(0);
    let t = 0;
    while (ends.length === 0 && t < 60) {
      t += 0.01;
      game.update(t);
      if (results.length && game.view().state === STATES.HIT) game.skip(t);
    }
    expect(ends).toHaveLength(1);
    expect(ends[0].misses).toBe(3);
    // 待ちを飛ばしたので、3 球が待ち時間なしで終わる
    expect(t).toBeLessThan(3 * (CONFIG.timing.setSec + CONFIG.timing.windupSec + 1 + 0.25 + 0.5));
  });
});

describe('game: 結果に星の位置が入る', () => {
  it('result carries where the star was released (for the star burst)', () => {
    const { game, pitches, results } = setup('normal');
    game.start(0);
    game.grab(1.5, 1.5, 0.1);
    game.update(SET_WINDUP + 0.001);
    const p = pitches[0];
    game.move(p.target.x, p.target.y, SET_WINDUP + p.T);
    game.release(SET_WINDUP + p.T);
    expect(results[0].sx).toBeCloseTo(p.target.x, 9);
    expect(results[0].sy).toBeCloseTo(p.target.y, 9);
  });
  it('a looked pitch has no star position', () => {
    const { game, results } = setup('normal');
    game.start(0);
    stepUntil(game, () => results.length === 1, 0, 10);
    expect(results[0].sx).toBeNull();
  });
});
