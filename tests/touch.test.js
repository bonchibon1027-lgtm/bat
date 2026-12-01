import { describe, it, expect } from 'vitest';
import { CONFIG } from '../src/config.js';
import { offsetAt, starFromFinger } from '../src/touch.js';

const T = CONFIG.touch;

describe('touch: 星は指の少し上', () => {
  it('つかんだ瞬間は、星は指の位置と同じ（浮き上がる前）', () => {
    expect(starFromFinger({ x: 1.5, y: 1.5 }, 0)).toEqual({ x: 1.5, y: 1.5 });
  });
  it('浮き上がったあとは、高いところで offsetY だけ上にずれる', () => {
    const s = starFromFinger({ x: 1.5, y: 1.5 }, T.liftSec);
    expect(s.x).toBe(1.5);
    expect(s.y).toBeCloseTo(1.5 + T.offsetY, 9);
  });
  it('浮き上がりはなめらか（途中は 0 と offsetY の間）', () => {
    const s = starFromFinger({ x: 1.5, y: 1.5 }, T.liftSec / 2);
    expect(s.y).toBeGreaterThan(1.5);
    expect(s.y).toBeLessThan(1.5 + T.offsetY);
  });
  it('窓の下端付近ではずらす量が小さく、いちばん下では 0', () => {
    expect(offsetAt(T.taperFrom)).toBe(0);
    expect(offsetAt(0)).toBeGreaterThan(0);
    expect(offsetAt(0)).toBeLessThan(T.offsetY * 0.3);
  });
  it('ずらす量は指が高いほど増え、taperTo 以上で一定', () => {
    let prev = -1;
    for (let y = T.taperFrom; y <= T.taperTo; y += 0.05) {
      const o = offsetAt(y);
      expect(o).toBeGreaterThanOrEqual(prev);
      prev = o;
    }
    expect(offsetAt(T.taperTo)).toBeCloseTo(T.offsetY, 9);
    expect(offsetAt(3)).toBeCloseTo(T.offsetY, 9);
  });
  it('指の高さと星の高さは単調（どの高さの星にも指で届く）', () => {
    let prev = -Infinity;
    for (let y = T.taperFrom; y <= 3.25; y += 0.02) {
      const s = starFromFinger({ x: 1, y }, T.liftSec).y;
      expect(s).toBeGreaterThan(prev);
      prev = s;
    }
  });
  it('窓の最下段（星の高さ 0.15）にも、窓の下端よりわずかに下の指で届く', () => {
    // 星の高さ 0.15 になる指の高さを探す
    let y = T.taperFrom;
    while (starFromFinger({ x: 1, y }, T.liftSec).y < 0.15) y += 0.005;
    expect(y).toBeLessThan(0.1);
    expect(y).toBeGreaterThan(T.taperFrom);
  });
  it('窓の最上段（星の高さ 2.85）にも、窓の中の指で届く', () => {
    let y = T.taperFrom;
    while (starFromFinger({ x: 1, y }, T.liftSec).y < 2.85) y += 0.005;
    expect(y).toBeLessThan(3);
  });
});
