import { describe, it, expect } from 'vitest';
import { createTimeline, resolvePoses, EASE } from '../src/motion/timeline.js';

const poses = resolvePoses({ a: { x: 0, y: 0 }, b: { x: 90 }, c: { x: 0, y: 30 } }, 'a');
const phases = [{ name: 'p1', duration: 1, ease: 'inOut', pose: 'b' }, { name: 'p2', duration: 1, ease: 'out', pose: 'c' }];

describe('motion timeline', () => {
  it('starts at the from pose, reaches each pose at the end of its phase, and holds the last', () => {
    const tl = createTimeline({ phases, poses, from: 'a' });
    expect(tl.at(-1).x).toBe(0);
    expect(tl.at(1).x).toBeCloseTo(Math.PI / 2, 9);
    expect(tl.at(2).x).toBeCloseTo(0, 9);
    expect(tl.at(5).y).toBeCloseTo(Math.PI / 6, 9);
  });
  it('is continuous across phase boundaries (no jumps)', () => {
    const tl = createTimeline({ phases, poses, from: 'a' });
    for (let t = 0; t < 2; t += 0.01) expect(Math.abs(tl.at(t + 0.001).x - tl.at(t).x)).toBeLessThan(0.02);
  });
  it('delays later links of the chain', () => {
    const tl = createTimeline({ phases, poses, from: 'a', chain: { legs: 0, arms: 100 }, groups: { legs: ['y'], arms: ['x'] } });
    expect(tl.at(0.05).x).toBe(0); // 腕はまだ動き出さない
    expect(tl.at(1.1).x).toBeCloseTo(Math.PI / 2, 9);
  });
  it('scales phase durations', () => {
    const tl = createTimeline({ phases, poses, from: 'a', scale: { p1: 0.5 } });
    expect(tl.total).toBeCloseTo(1.5, 9);
    expect(tl.startOf('p2')).toBeCloseTo(0.5, 9);
  });
  it('easing curves start at 0 and end at 1; outBack overshoots', () => {
    Object.values(EASE).forEach((e) => { expect(e(0)).toBeCloseTo(0, 9); expect(e(1)).toBeCloseTo(1, 9); });
    expect(Math.max(...[0.6, 0.7, 0.8, 0.9].map(EASE.outBack))).toBeGreaterThan(1);
  });
});

describe('motion timeline: rotations', () => {
  it('turns the short way around instead of winding back a full circle', () => {
    // 腕を −150° → −300° と振り切ったあと、構え（30°）へ戻るときは、−330°（30° と同じ向き）へ 30° だけ回る
    const poses = resolvePoses({ a: { r: 30 }, b: { r: -150 }, c: { r: -300 } }, 'a');
    const ph = (name, pose) => ({ name, duration: 1, ease: 'linear', pose });
    const tl = createTimeline({ phases: [ph('p', 'b'), ph('q', 'c'), ph('r', 'a')], poses, from: 'a' });
    expect(tl.at(2).r * 180 / Math.PI).toBeCloseTo(-300, 6);
    expect(tl.at(2.5).r * 180 / Math.PI).toBeCloseTo(-315, 6);
    expect(tl.at(3).r * 180 / Math.PI).toBeCloseTo(-330, 6);
  });
});
