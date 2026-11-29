import { describe, it, expect } from 'vitest';
import { judge, scoreFor, endRank } from '../src/judge.js';

// 判定表の10ケース（企画書「単体テストの期待値」と同じ）
const CASES = [
  { dt: 0.000, d: 0.00, held: true, want: 'S' },
  { dt: 0.040, d: 0.20, held: true, want: 'S' },   // 境界値を含む
  { dt: -0.041, d: 0.10, held: true, want: 'A' },
  { dt: 0.030, d: 0.35, held: true, want: 'A' },   // 位置が A で律速
  { dt: 0.100, d: 0.10, held: true, want: 'B' },   // タイミングが B で律速
  { dt: 0.180, d: 0.60, held: true, want: 'C' },
  { dt: 0.220, d: 0.10, held: true, want: 'FOUL' },
  { dt: -0.260, d: 0.00, held: true, want: 'MISS' },
  { dt: 0.000, d: 1.20, held: true, want: 'MISS' },
  { dt: 0.000, d: 0.00, held: false, want: 'LOOKED' },
];

describe('judge (normal, scale 1.0)', () => {
  it.each(CASES)('dt=$dt d=$d held=$held -> $want', ({ dt, d, held, want }) => {
    expect(judge({ held, dt, d, scale: 1.0 })).toBe(want);
  });
});

describe('judgeScale', () => {
  it('easy (1.3) makes |dt| = 0.050 an S', () => {
    expect(judge({ held: true, dt: 0.050, d: 0.0, scale: 1.3 })).toBe('S');
  });
  it('normal (1.0) makes the same swing an A', () => {
    expect(judge({ held: true, dt: 0.050, d: 0.0, scale: 1.0 })).toBe('A');
  });
  it('C boundary is not scaled: d = 1.10 is still C in easy', () => {
    expect(judge({ held: true, dt: 0.0, d: 1.10, scale: 1.3 })).toBe('C');
  });
});

describe('scoreFor', () => {
  it('S with no combo is 100 points and starts a combo', () => {
    expect(scoreFor('S', 0)).toEqual({ points: 100, nextCombo: 1 });
  });
  it('multiplier uses the combo before this ball', () => {
    expect(scoreFor('S', 9)).toEqual({ points: 190, nextCombo: 10 });
  });
  it('multiplier stops growing at combo max (10)', () => {
    expect(scoreFor('S', 15).points).toBe(200);
  });
  it('C adds points but resets the combo', () => {
    // 5 × (1 + 0.1 × 4) = 7。C にもコンボ倍率はかかる
    expect(scoreFor('C', 4)).toEqual({ points: 7, nextCombo: 0 });
  });
  it('FOUL, MISS and LOOKED score 0 and reset the combo', () => {
    for (const r of ['FOUL', 'MISS', 'LOOKED']) {
      expect(scoreFor(r, 5)).toEqual({ points: 0, nextCombo: 0 });
    }
  });
  it('10 straight S hits give 1450 points', () => {
    let combo = 0;
    let total = 0;
    for (let i = 0; i < 10; i++) {
      const r = scoreFor('S', combo);
      total += r.points;
      combo = r.nextCombo;
    }
    expect(total).toBe(1450);
  });
});

describe('endRank', () => {
  it.each([
    [1450, 'S'], [1000, 'S'], [999, 'A'], [700, 'A'],
    [699, 'B'], [400, 'B'], [399, 'C'], [150, 'C'], [149, 'D'], [0, 'D'],
  ])('total %i -> %s', (total, want) => {
    expect(endRank(total)).toBe(want);
  });
});
