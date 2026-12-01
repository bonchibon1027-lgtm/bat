import { describe, it, expect } from 'vitest';
import { CONFIG } from '../src/config.js';
import MOTION from '../src/config/motion.json';
import { createTimeline, resolvePoses } from '../src/motion/timeline.js';

const sum = (phases, names) => phases.filter((p) => !names || names.includes(p.name)).reduce((a, p) => a + p.duration, 0);

describe('pitcher motion data', () => {
  const P = MOTION.pitcher;
  it('the cycle set → … → recover is about 2 seconds (walking back to the rubber comes after)', () => {
    const cycle = 0.4 + sum(P.phases.filter((ph) => ph.name !== 'walkBack'));
    expect(cycle).toBeGreaterThan(1.7);
    expect(cycle).toBeLessThan(2.3);
  });
  it('for every pitch type, the motion before the release fits in the game\'s wind-up (+ the shortest set)', () => {
    const minSet = CONFIG.timing.setSec - Math.max(...Object.values(CONFIG.modes).map((m) => m.setJitter ?? 0));
    Object.entries(P.pitchTypes).filter(([k]) => !k.startsWith('_')).forEach(([, pt]) => {
      const poses = resolvePoses(P.poses, P.base);
      const tl = createTimeline({ phases: P.phases, poses, from: P.base, scale: { stride: pt.stride, release: pt.release } });
      const before = tl.endOf('release') + P.chainDelayMs.shoulders / 1000;
      expect(before).toBeLessThanOrEqual(CONFIG.timing.windupSec + minSet);
    });
  });
});

describe('batter motion data', () => {
  const B = MOTION.batter;
  it('a normal hit goes from swing back to stance in about 1 second', () => {
    const t = sum(B.sequences.hit);
    expect(t).toBeGreaterThan(0.85);
    expect(t).toBeLessThan(1.2);
  });
  it('is back in stance at least 0.3 s before the next release, even when the result is skipped', () => {
    // 次の球の準備（SET）に入ると、遅くとも look（reset）の長さで構えに戻る
    const minToRelease = CONFIG.timing.setSec - Math.max(...Object.values(CONFIG.modes).map((m) => m.setJitter ?? 0)) + CONFIG.timing.windupSec;
    expect(sum(B.sequences.look) + B.resetBeforeRelease).toBeLessThanOrEqual(minToRelease);
  });
  it('every result has its own sequence, and the bat reaches the contact pose at the end of swing', () => {
    Object.values(B.resultSequence).forEach((name) => expect(B.sequences[name]).toBeTruthy());
    const poses = resolvePoses(B.poses, B.base, B.linear);
    const tl = createTimeline({ phases: B.sequences.hit, poses, from: 'load', chain: B.chainDelayMs, groups: B.groups, catchUp: true });
    const at = tl.at(tl.endOf('swing'));
    Object.entries(poses.contact).forEach(([k, v]) => {
      const d = Math.abs(at[k] - v) % (Math.PI * 2);
      expect(Math.min(d, Math.PI * 2 - d)).toBeLessThan(1e-6);
    });
  });
});
