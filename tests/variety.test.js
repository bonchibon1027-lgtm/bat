import { describe, it, expect } from 'vitest';
import { CONFIG } from '../src/config.js';
import { createRng } from '../src/rng.js';
import { createGame } from '../src/game.js';
import { createPitch, iconPos } from '../src/pitch.js';
import { resolve, resolveMash, pickKind } from '../src/rules.js';

describe('rules', () => {
  it('fork / chick: hitting is a penalty, looking is a bonus, a whiff is safe', () => {
    expect(resolve('fork', 'A', 3)).toMatchObject({ outcome: 'penalty', points: CONFIG.variety.kinds.fork.penalty, nextCombo: 0 });
    expect(resolve('fork', 'LOOKED', 3)).toMatchObject({ outcome: 'nice', points: CONFIG.variety.kinds.fork.lookBonus, nextCombo: 4 });
    expect(resolve('chick', 'MISS', 3)).toMatchObject({ outcome: 'safe', points: 0, nextCombo: 3 });
  });
  it('bomb: contact ends the game, otherwise safe', () => {
    expect(resolve('bomb', 'B', 0).gameOver).toBe(true);
    expect(resolve('bomb', 'FOUL', 0).gameOver).toBe(true);
    expect(resolve('bomb', 'MISS', 0).gameOver).toBe(false);
    expect(resolve('bomb', 'LOOKED', 0).outcome).toBe('nice');
  });
  it('wiggle and golden multiply the score', () => {
    expect(resolve('wiggle', 'S', 0).points).toBe(150);
    expect(resolve('golden', 'S', 0).points).toBe(300);
  });
  it('bowling: contact waits for mashing, a whiff is a normal miss', () => {
    expect(resolve('bowling', 'A', 0)).toMatchObject({ outcome: 'mash', pending: true, points: 0 });
    expect(resolve('bowling', 'MISS', 0)).toMatchObject({ outcome: 'score', miss: true });
    expect(resolveMash('S', 0, true).points).toBe(200);
    expect(resolveMash('S', 0, false)).toMatchObject({ outcome: 'dud', points: 0 });
  });
  it('pickKind covers every kind', () => {
    const seen = new Set();
    for (let i = 0; i < 100; i++) seen.add(pickKind(i / 100));
    expect([...seen].sort()).toEqual(Object.keys(CONFIG.variety.kinds).sort());
  });
});

describe('variety pitches', () => {
  it('the first pitch is a plain ball; other modes never throw non-balls', () => {
    expect(createPitch(1, null, createRng(1), 'variety').kind).toBe('ball');
    for (let i = 1; i < 30; i++) expect(createPitch(i, null, createRng(i), 'hard').kind).toBe('ball');
  });
  it('wiggle sways but ends exactly on the target', () => {
    const p = { ...createPitch(2, null, createRng(3), 'variety'), type: 'wiggle' };
    expect(iconPos(p, p.T).x).toBeCloseTo(p.target.x, 9);
    const xs = [0.1, 0.2, 0.3].map((t) => iconPos(p, t).x - p.target.x);
    expect(xs.some((x) => Math.abs(x) > 0.1)).toBe(true);
  });
});

describe('bowling mash in the game', () => {
  // 激重ボーリングが来る種を探して、ど真ん中で打つ
  function bowlingGame() {
    for (let seed = 1; seed < 200; seed++) {
      const game = createGame({ rng: createRng(seed), mode: 'variety' });
      const evt = { results: [], mashes: [] };
      game.on('result', (r) => evt.results.push(r));
      game.on('mash', (r) => evt.mashes.push(r));
      let pitch = null;
      game.on('pitch', (p) => { pitch = p; });
      game.start(0);
      // 見逃し続けて（結果の表示は飛ばして）、ボーリングが来るまで進める
      for (let t = 0; t < 100 && game.view().state !== 'END'; t += 0.01) {
        game.update(t);
        game.skip(t);
        if (pitch && pitch.kind === 'bowling' && game.view().state === 'PITCH') return { game, evt, pitch, releaseAt: pitch.releaseAt };
      }
    }
    throw new Error('no bowling pitch');
  }
  // 球が来たら、同じ位置・時刻で星を離して S 判定にする
  function swingPerfect(game, pitch, releaseAt) {
    const at = releaseAt + pitch.T;
    game.update(at - 0.01);
    const c = pitch.target;
    game.grab(1.5, 1.5, at - 0.01);
    game.move(c.x, c.y, at - 0.005);
    game.release(at);
  }
  it('is not skippable while waiting and succeeds after enough taps', () => {
    const { game, evt, pitch, releaseAt } = bowlingGame();
    swingPerfect(game, pitch, releaseAt);
    expect(evt.results.at(-1).outcome).toBe('mash');
    const at = releaseAt + pitch.T + 0.1;
    expect(game.skip(at)).toBe(false);
    expect(game.view().mash.need).toBe(CONFIG.variety.mash.need);
    for (let i = 0; i < CONFIG.variety.mash.need; i++) game.tap(at + i * 0.05);
    expect(evt.mashes).toHaveLength(1);
    expect(evt.mashes[0]).toMatchObject({ outcome: 'score', points: 200 });
    expect(game.view().mash).toBe(null);
  });
  it('is a dud when time runs out', () => {
    const { game, evt, pitch, releaseAt } = bowlingGame();
    swingPerfect(game, pitch, releaseAt);
    game.update(releaseAt + pitch.T + CONFIG.variety.mash.sec + 0.5);
    expect(evt.mashes[0]).toMatchObject({ outcome: 'dud', points: 0 });
  });
});

describe('variety fork', () => {
  it('starts inside the window and ends below it, so swinging in the window never meets it', () => {
    const p = { ...createPitch(2, null, createRng(3), 'variety'), kind: 'fork', type: 'straight' };
    expect(iconPos(p, 0).y).toBeCloseTo(p.target.y, 9);
    expect(iconPos(p, p.T).y).toBeCloseTo(CONFIG.variety.forkSink.to, 9);
    expect(iconPos(p, p.T).y).toBeLessThan(CONFIG.star.clampMin - CONFIG.judge.contactD);
    expect(iconPos(p, p.T * 0.3).y).toBeGreaterThan(0);
  });
});
