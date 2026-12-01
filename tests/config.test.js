import { describe, it, expect } from 'vitest';
import { CONFIG } from '../src/config.js';

describe('config', () => {
  it('has the five modes', () => {
    expect(Object.keys(CONFIG.modes)).toEqual(['easy', 'normal', 'hard', 'variety', 'endless']);
  });

  it('has 5 flight-time levels for each 10-pitch mode', () => {
    for (const key of ['easy', 'normal', 'hard']) {
      expect(CONFIG.modes[key].flightTimeByLevel).toHaveLength(5);
    }
  });

  it('keeps the judge ranks in S > A > B > C order', () => {
    expect(CONFIG.judge.ranks.map((r) => r.rank)).toEqual(['S', 'A', 'B', 'C']);
  });
});
