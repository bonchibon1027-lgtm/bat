import { describe, it, expect } from 'vitest';
import { createCurve } from '../src/pitchCurve.js';

const poses = [{ a: 0 }, { a: 1, b: 2 }, { a: 3 }, { a: 7 }];
const times = [0, 1, 2, 3];

describe('pitch curve', () => {
  const at = createCurve(poses, times);
  it('passes through every key at its time', () => {
    times.forEach((t, i) => {
      expect(at(t).a).toBeCloseTo(poses[i].a, 9);
      expect(at(t).b).toBeCloseTo(poses[i].b ?? 0, 9);
    });
  });
  it('starts and ends at rest, but does not stop at the middle keys', () => {
    const speed = (t) => (at(t + 1e-4).a - at(t - 1e-4).a) / 2e-4;
    expect(Math.abs(speed(0.001))).toBeLessThan(0.05);
    expect(Math.abs(speed(2.999))).toBeLessThan(0.05);
    expect(speed(1)).toBeGreaterThan(0.5); // 途中のキーで止まらない
    expect(speed(2)).toBeGreaterThan(0.5);
  });
  it('moves forward monotonically for a monotonic key sequence', () => {
    let prev = -Infinity;
    for (let t = 0; t <= 3; t += 0.05) { const v = at(t).a; expect(v).toBeGreaterThanOrEqual(prev - 1e-9); prev = v; }
  });
});
