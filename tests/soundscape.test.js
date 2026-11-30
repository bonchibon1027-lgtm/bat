import { describe, it, expect } from 'vitest';
import { createRng } from '../src/rng.js';
import { createSoundscape } from '../src/soundscape.js';

// 音声ファイルの代わりに、鳴らした記録だけを取る仮の部品
function mockAudio() {
  const plays = [];
  const calls = [];
  return {
    plays, calls,
    play: (name, gain, rate, delay, group) => { plays.push({ name, group }); return true; },
    startAmbience: () => true, startBgm: () => true, stopAmbience() {}, stopBgm() {},
    bgmLevel: (m, s) => calls.push(['bgmLevel', m]),
    cut: (g) => calls.push(['cut', g]),
  };
}
const CROWD = ['cheer_big', 'cheer_small', 'claps_few', 'groan', 'groan_few', 'applause'];
const hit = (rank, dt = 0.1) => ({ rank, dt });

// 同じ当たりを n 回起こして、観客の音が鳴った割合を返す
function crowdRate(stage, rank, n = 600) {
  const real = Math.random;
  const rng = createRng(7);
  Math.random = rng;
  let heard = 0;
  for (let i = 0; i < n; i++) {
    const a = mockAudio();
    const s = createSoundscape(a);
    s.enterStage(stage);
    s.onContact(hit(rank), 0);
    if (a.plays.some((p) => CROWD.includes(p.name))) heard += 1;
  }
  Math.random = real;
  return heard / n;
}

describe('観客の反応は毎回ではなく確率で鳴る', () => {
  it('ホームランは、どの背景の観客も必ず反応する（屋上は観客なし）', () => {
    for (const st of ['stadium', 'cage', 'river', 'park']) expect(crowdRate(st, 'S', 50)).toBe(1);
    expect(crowdRate('rooftop', 'S', 50)).toBe(0);
  });
  it('球場以外の A はたまに（約 25%）、B は鳴らさない', () => {
    for (const st of ['cage', 'river', 'park']) {
      const a = crowdRate(st, 'A');
      expect(a).toBeGreaterThan(0.15);
      expect(a).toBeLessThan(0.35);
      expect(crowdRate(st, 'B')).toBe(0);
    }
  });
  it('球場の A は約 60%、B は約 30%', () => {
    expect(crowdRate('stadium', 'A')).toBeGreaterThan(0.5);
    expect(crowdRate('stadium', 'A')).toBeLessThan(0.7);
    expect(crowdRate('stadium', 'B')).toBeGreaterThan(0.2);
    expect(crowdRate('stadium', 'B')).toBeLessThan(0.4);
  });
});

describe('演出の音はスキップで止められる', () => {
  it('歓声・花火・場内アナウンスは group "show" で鳴る', () => {
    const a = mockAudio();
    const s = createSoundscape(a);
    s.enterStage('stadium');
    s.onContact(hit('S'), 0);
    s.firework();
    const names = a.plays.map((p) => `${p.name}:${p.group}`);
    expect(names).toContain('cheer_big:show');
    expect(names).toContain('voice_homerun_ja:show');
    expect(a.plays.find((p) => p.name.startsWith('firework')).group).toBe('show');
  });
  it('onSkip は show を止めて、下げていた BGM を戻す', () => {
    const a = mockAudio();
    const s = createSoundscape(a);
    s.enterStage('stadium');
    s.duckBgm();
    s.onSkip();
    expect(a.calls).toContainEqual(['cut', 'show']);
    expect(a.calls.filter((c) => c[0] === 'bgmLevel').pop()).toEqual(['bgmLevel', 1]);
  });
  it('終了時の拍手は group "end"（スキップで止めない）', () => {
    const a = mockAudio();
    const s = createSoundscape(a);
    s.enterStage('stadium');
    s.onEnd({ rank: 'A' }, false);
    const applause = a.plays.find((p) => p.name === 'applause');
    expect(applause.group).toBe('end');
  });
});
