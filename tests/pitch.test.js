import { describe, it, expect } from 'vitest';
import { CONFIG } from '../src/config.js';
import { createRng } from '../src/rng.js';
import { createPitch, flightTime, iconPos, ringRadius, windowToWorld, ballPos } from '../src/pitch.js';

describe('rng', () => {
  it('same seed gives the same sequence', () => {
    const a = createRng(42);
    const b = createRng(42);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });
  it('values are in [0, 1)', () => {
    const r = createRng(7);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('flight time by level (normal)', () => {
  const normal = CONFIG.modes.normal;
  it.each([
    [1, 1.20], [2, 1.20], [3, 1.08], [4, 1.08], [5, 0.96],
    [6, 0.96], [7, 0.84], [8, 0.84], [9, 0.72], [10, 0.72],
  ])('ball %i -> T %s', (index, T) => {
    expect(flightTime(index, normal)).toBeCloseTo(T, 9);
  });
});

describe('endless flight time', () => {
  const endless = CONFIG.modes.endless;
  it('starts at 1.20, drops 0.024 per pitch, stops at 0.60', () => {
    expect(flightTime(1, endless)).toBeCloseTo(1.2, 9);
    expect(flightTime(2, endless)).toBeCloseTo(1.176, 9);
    expect(flightTime(26, endless)).toBeCloseTo(0.6, 9);
    expect(flightTime(60, endless)).toBeCloseTo(0.6, 9);
  });
});

describe('createPitch', () => {
  it('never uses the same cell twice in a row', () => {
    const rng = createRng(1);
    let prev = null;
    for (let i = 1; i <= 500; i++) {
      const p = createPitch(i, prev, rng, 'normal');
      if (prev) expect(p.cell).not.toEqual(prev);
      prev = p.cell;
    }
  });
  it('target stays within the cell plus jitter', () => {
    const rng = createRng(3);
    for (let i = 1; i <= 200; i++) {
      const p = createPitch(i, null, rng, 'hard');
      const j = CONFIG.targetJitter;
      expect(Math.abs(p.target.x - (p.cell.col + 0.5))).toBeLessThanOrEqual(j + 1e-9);
      expect(Math.abs(p.target.y - (p.cell.row + 0.5))).toBeLessThanOrEqual(j + 1e-9);
    }
  });
  it('display speed: T=1.20 -> 100 km/h, T=0.60 -> 150 km/h', () => {
    expect(createPitch(1, null, createRng(1), 'normal').speedKmh).toBe(100);
    expect(createPitch(60, null, createRng(1), 'endless').speedKmh).toBe(150);
  });
});

describe('iconPos (straight)', () => {
  it('stays on the target for the whole flight', () => {
    const p = createPitch(1, null, createRng(1), 'normal');
    for (const t of [0, 0.3, 0.7, p.T]) {
      const q = iconPos(p, t);
      expect(q.x).toBeCloseTo(p.target.x, 9);
      expect(q.y).toBeCloseTo(p.target.y, 9);
    }
  });
});

describe('ringRadius', () => {
  const T = 1.0;
  it('starts at ringStart (0.60) at t = 0', () => {
    expect(ringRadius(0, T)).toBeCloseTo(0.6, 9);
  });
  it('equals the ball radius (0.15) at t = T', () => {
    expect(ringRadius(T, T)).toBeCloseTo(0.15, 9);
  });
  it('never goes below ringMin (0.02) after T', () => {
    expect(ringRadius(T + 0.25, T)).toBeGreaterThanOrEqual(CONFIG.icon.ringMin);
    expect(ringRadius(T + 10, T)).toBe(CONFIG.icon.ringMin);
  });
});

describe('windowToWorld and ballPos', () => {
  it('window centre maps to x = 0 and the mid height on the plate', () => {
    const w = windowToWorld(1.5, 1.5);
    expect(w.x).toBeCloseTo(0, 9);
    expect(w.y).toBeCloseTo(0.75, 9);
    expect(w.z).toBe(0);
  });
  it('ball leaves the release point and reaches the plate at t = T', () => {
    const p = createPitch(1, null, createRng(1), 'normal');
    const start = ballPos(p, 0);
    expect(start.z).toBeCloseTo(CONFIG.field.releasePoint[2], 9);
    const end = ballPos(p, p.T);
    expect(end.z).toBeCloseTo(0, 9);
  });
});

describe('breaking balls (phase 5)', () => {
  it('no breaking balls before breakingFrom', () => {
    const rng = createRng(11);
    let prev = null;
    for (let i = 1; i < CONFIG.modes.normal.breakingFrom; i++) {
      const p = createPitch(i, prev, rng, 'normal');
      expect(p.type).toBe('straight');
      prev = p.cell;
    }
  });
  it('mixes curve and fork at about breakingRate after breakingFrom', () => {
    const rng = createRng(5);
    let prev = null;
    let broken = 0;
    let curve = 0;
    let fork = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) {
      const p = createPitch(10, prev, rng, 'hard');
      prev = p.cell;
      if (p.type !== 'straight') broken += 1;
      if (p.type === 'curve') curve += 1;
      if (p.type === 'fork') fork += 1;
    }
    expect(broken / n).toBeCloseTo(CONFIG.modes.hard.breakingRate, 1);
    expect(Math.abs(curve - fork) / broken).toBeLessThan(0.1);
  });
  it('curve starts offset and ends on the target', () => {
    const rng = createRng(2);
    const p = { ...createPitch(1, null, rng, 'normal'), type: 'curve' };
    const start = iconPos(p, 0);
    const end = iconPos(p, p.T);
    expect(start.x).toBeCloseTo(p.target.x + CONFIG.pitchTypes.curve.offset[0], 9);
    expect(end.x).toBeCloseTo(p.target.x, 9);
    expect(end.y).toBeCloseTo(p.target.y, 9);
  });
});

describe('windowToWorld with a screen-matched quad', () => {
  // 窓の 4 隅が、ホームプレートの面のどこに見えているか（例：幅 1.3m、高さ 0〜1.3m）
  const quad = {
    bl: { x: -0.65, y: 0.0, z: 0 }, br: { x: 0.65, y: 0.0, z: 0 },
    tl: { x: -0.65, y: 1.3, z: 0 }, tr: { x: 0.65, y: 1.3, z: 0 },
  };
  it('the window corners map to the quad corners', () => {
    expect(windowToWorld(0, 0, quad)).toEqual(quad.bl);
    expect(windowToWorld(3, 0, quad)).toEqual(quad.br);
    expect(windowToWorld(0, 3, quad)).toEqual(quad.tl);
    expect(windowToWorld(3, 3, quad)).toEqual(quad.tr);
  });
  it('the window centre maps to the quad centre', () => {
    const c = windowToWorld(1.5, 1.5, quad);
    expect(c.x).toBeCloseTo(0, 9);
    expect(c.y).toBeCloseTo(0.65, 9);
  });
  it('without a quad it keeps the real strike-zone mapping', () => {
    expect(windowToWorld(1.5, 1.5).y).toBeCloseTo(0.75, 9);
  });
  it('the ball arrives where the window point maps to', () => {
    const p = createPitch(1, null, createRng(4), 'normal');
    const end = ballPos(p, p.T, quad);
    const want = windowToWorld(p.target.x, p.target.y, quad);
    expect(end.x).toBeCloseTo(want.x, 9);
    expect(end.y).toBeCloseTo(Math.max(CONFIG.field.ballRadius, want.y), 9);
    expect(end.z).toBeCloseTo(0, 9);
  });
  it('the ball never sinks into the ground', () => {
    const low = { ...createPitch(1, null, createRng(4), 'normal'), target: { x: 1.5, y: 0.0 } };
    expect(ballPos(low, low.T, quad).y).toBeGreaterThanOrEqual(CONFIG.field.ballRadius);
  });
});

describe('windowToWorld with an exact mapper', () => {
  it('uses quad.at when it is given', () => {
    const quad = { at: (x, y) => ({ x: x * 10, y: y * 10, z: 0 }) };
    expect(windowToWorld(1, 2, quad)).toEqual({ x: 10, y: 20, z: 0 });
  });
});

describe('breaking balls never start outside the window', () => {
  it('curve and fork icons stay inside the 3x3 window the whole way', () => {
    for (let seed = 1; seed < 200; seed++) {
      const p = createPitch(20, null, createRng(seed), 'hard');
      for (const type of ['curve', 'fork']) {
        for (let t = 0; t <= p.T; t += p.T / 20) {
          const pos = iconPos({ ...p, type, kind: 'ball' }, t);
          expect(pos.x).toBeGreaterThanOrEqual(CONFIG.icon.radius - 1e-9);
          expect(pos.x).toBeLessThanOrEqual(CONFIG.window.cells - CONFIG.icon.radius + 1e-9);
          expect(pos.y).toBeGreaterThanOrEqual(CONFIG.icon.radius - 1e-9);
          expect(pos.y).toBeLessThanOrEqual(CONFIG.window.cells - CONFIG.icon.radius + 1e-9);
        }
      }
    }
  });
});
