import { describe, it, expect } from 'vitest';
import { launchParams, createFlight } from '../src/hitflight.js';

// 接触点（ホームプレート上、球の高さ）から飛ばす
const START = { x: 0, y: 0.75, z: 0 };

function landingDistance(rank, dt = 0, dy = 1) {
  const f = createFlight(rank, dt, dy, START);
  for (let i = 0; i < 20000 && !f.landing(); i++) f.step(0.005);
  const l = f.landing();
  return l ? Math.hypot(l.x, l.z) : null;
}

describe('launchParams', () => {
  it('early swing pulls the ball to left (negative phi), late to right', () => {
    expect(launchParams('B', -0.1, 0).phi).toBeLessThan(0);
    expect(launchParams('B', 0.1, 0).phi).toBeGreaterThan(0);
  });
  it('phi is clamped to ±45° for hits', () => {
    expect(launchParams('A', 0.5, 0).phi).toBe(45);
    expect(launchParams('A', -0.5, 0).phi).toBe(-45);
  });
  it('C picks the ground ball when the star is above the ball, the fly otherwise', () => {
    expect(launchParams('C', 0.1, 0.2).theta).toBe(3);
    expect(launchParams('C', 0.1, -0.2).theta).toBe(60);
  });
  it('foul goes out of the fair zone (|phi| between 55 and 70)', () => {
    const f = launchParams('FOUL', 0.22, 0);
    expect(Math.abs(f.phi)).toBeGreaterThanOrEqual(55);
    expect(Math.abs(f.phi)).toBeLessThanOrEqual(70);
  });
});

describe('flight', () => {
  it('S lands beyond the 100 m fence', () => {
    expect(landingDistance('S')).toBeGreaterThan(100);
  });
  it('B lands inside the infield (under 60 m)', () => {
    expect(landingDistance('B')).toBeLessThan(60);
  });
  it('the ball comes to rest', () => {
    const f = createFlight('S', 0, 1, START);
    for (let i = 0; i < 20000 && !f.done(); i++) f.step(0.01);
    expect(f.done()).toBe(true);
  });
});
