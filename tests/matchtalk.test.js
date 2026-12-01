import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { CONFIG } from '../src/config.js';
import { createRng } from '../src/rng.js';
import { createGame } from '../src/game.js';
import { parseScript } from '../src/story/parser.js';
import { attachMatchTalk } from '../src/story/matchTalk.js';

const SET_WINDUP = CONFIG.timing.setSec + CONFIG.timing.windupSec;

describe('game pause / resume', () => {
  it('pausing in SET delays the release of the pitch by the paused length', () => {
    const game = createGame({ rng: createRng(1), mode: 'normal' });
    const pitches = [];
    game.on('pitch', (p) => pitches.push(p));
    game.on('set', (e) => { if (e.index === 1) game.pause(e.at); });
    game.start(0);
    game.update(10);                 // 止まっているので何も起きない
    expect(pitches).toHaveLength(0);
    game.resume(10);
    game.update(10 + SET_WINDUP + 0.01);
    expect(pitches).toHaveLength(1);
    expect(pitches[0].releaseAt).toBeCloseTo(10 + SET_WINDUP, 9);
  });
  it('skip does nothing while paused', () => {
    const game = createGame({ rng: createRng(1), mode: 'normal' });
    game.start(0);
    game.pause(0.1);
    expect(game.skip(5)).toBe(false);
  });
});

describe('talk blocks in the script', () => {
  const s = parseScript(readFileSync(new URL('../src/story/scenario.txt', import.meta.url), 'utf8'));
  const g5 = s.chapters[3].cmds.find((c) => c.op === 'match' && c.id === 'g5');
  it('is attached to g5 only', () => {
    expect(s.errors).toEqual([]);
    expect(g5.talk.start).toHaveLength(1);
    expect(g5.talk.after[3]).toHaveLength(2);
    expect(g5.talk.after[6]).toHaveLength(2);
    expect(g5.talk.after[6][0].cond).toMatchObject({ name: '好感度ダイゴ', cmp: '>=', value: 2 });
    expect(g5.talk.after[6][1].cond).toMatchObject({ name: '好感度ミサキ', cmp: '>=', value: 2 });
    expect(g5.talk.last).toHaveLength(3);
    expect(g5.talk.homerun.map((x) => x.op)).toEqual(['se', 'say']);
    const others = s.chapters.flatMap((c) => c.cmds).filter((c) => c.op === 'match' && c.id !== 'g5');
    others.forEach((m) => expect(m.talk).toBeUndefined());
  });
  it('reports a bad timing with its line number', () => {
    const bad = parseScript('キャラ: id=a | 名前=A\n## 章 1：t\n試合: id=m | モード=ふつう\n試合中会話: m\nタイミング: いつか\n試合中会話おわり');
    expect(bad.errors[0].line).toBe(5);
  });
});

describe('match talk controller', () => {
  it('talks before the first pitch and before the next one, once each, pausing the game', async () => {
    const game = createGame({ rng: createRng(3), mode: 'normal' });
    const shown = [];
    const overlay = { play: (lines) => { shown.push(lines[0].text); return Promise.resolve(); }, destroy() {} };
    const talk = { start: [{ op: 'say', who: 'a', text: 'start' }], after: { 1: [{ op: 'say', who: 'a', text: 'after1' }] }, last: [], homerun: [] };
    attachMatchTalk(game, talk, { overlay });
    const pitches = [];
    game.on('pitch', (p) => pitches.push(p));
    game.start(0);
    game.update(5);
    expect(pitches).toHaveLength(0);          // 会話中は止まっている
    await new Promise((r) => setTimeout(r, 0)); // 会話が終わる → 再開
    expect(shown).toEqual(['start']);
    expect(game.view().state).toBe('SET');
  });
});
