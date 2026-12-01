import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseScript, parseCond } from '../src/story/parser.js';
import { createRunner, checkCond, condRows } from '../src/story/engine.js';

const sample = readFileSync(new URL('../docs/story-sample.md', import.meta.url), 'utf8');

describe('story parser', () => {
  const s = parseScript(sample);
  it('reads the sample without errors', () => {
    expect(s.errors).toEqual([]);
    expect(Object.keys(s.characters)).toEqual(['haruka', 'ren']);
    expect(s.characters.haruka).toMatchObject({ name: 'ハルカ', hero: true, jersey: '#1E88E5' });
    expect(s.chapters).toHaveLength(1);
    expect(s.chapters[0].title).toBe('はじめてのバッセン');
  });
  it('reads the match command', () => {
    const m = s.chapters[0].cmds.find((c) => c.op === 'match');
    expect(m).toMatchObject({ id: 'g1', mode: 'easy', stage: 'cage', pitches: 10, win: 'win', lose: 'lose', retry: true });
    expect(m.cond).toEqual([{ key: 'score', op: '>=', value: 400 }]);
  });
  it('parses conditions joined by かつ', () => {
    expect(parseCond('得点>=400 かつ ミス<=3')).toHaveLength(2);
    expect(() => parseCond('よくわからない')).toThrow();
  });
  it('reports line numbers for mistakes', () => {
    const bad = parseScript('## キャラクター\nキャラ: id=a | 名前=A\n## 章 1：t\nB: こんにちは\nジャンプ: nowhere');
    expect(bad.errors.map((e) => e.line)).toEqual([4, 5]);
  });
  it('splits speech with expression and newline', () => {
    const t = parseScript('キャラ: id=a | 名前=A\n## 章 1：t\nA(笑顔): ひとつ\\nふたつ').chapters[0].cmds[0];
    expect(t).toMatchObject({ op: 'say', who: 'a', expr: '笑顔', text: 'ひとつ\nふたつ' });
  });
});

describe('story runner', () => {
  const ch = parseScript(sample).chapters[0];
  function until(r, op) {
    for (let i = 0; i < 200; i++) { const c = r.next(); if (c.op === op) return c; }
    throw new Error(`no ${op}`);
  }
  it('follows a choice to its label and sets flags', () => {
    const r = createRunner(ch, {});
    until(r, 'choice');
    r.choose(0); // go
    until(r, 'match');
    expect(r.flags['好感度レン']).toBe(1);
  });
  it('the other choice sets a different flag', () => {
    const r = createRunner(ch, {});
    until(r, 'choice');
    r.choose(1);
    until(r, 'match');
    expect(r.flags['押し切られた']).toBe(1);
  });
  it('goes to 勝ち on a win and ends the chapter as cleared', () => {
    const r = createRunner(ch, {});
    until(r, 'choice'); r.choose(0);
    until(r, 'match'); r.matchDone(true);
    expect(until(r, 'end')).toMatchObject({ cleared: true });
  });
  it('goes to 負け on a loss and loops back to the match', () => {
    const r = createRunner(ch, {});
    until(r, 'choice'); r.choose(0);
    until(r, 'match'); r.matchDone(false);
    until(r, 'match'); // lose → jump arrive → もう一度試合
  });
  it('checks clear conditions', () => {
    const c = parseCond('得点>=400 かつ ミス<=3');
    expect(checkCond(c, { score: 450, misses: 3 })).toBe(true);
    expect(checkCond(c, { score: 450, misses: 4 })).toBe(false);
  });
});

describe('shipped scenario endings', () => {
  const s = parseScript(readFileSync(new URL('../src/story/scenario.txt', import.meta.url), 'utf8'));
  it('defines every ending that is referenced', () => {
    expect(s.errors).toEqual([]);
    expect(Object.keys(s.endings)).toHaveLength(9);
  });
  it('every ending can be reached by some sequence of choices', () => {
    const seen = new Set();
    for (let trial = 0; trial < 20000 && seen.size < 9; trial++) {
      const flags = {};
      for (const ch of s.chapters) {
        const r = createRunner(ch, flags);
        for (let n = 0; n < 2000; n++) {
          const c = r.next();
          if (c.op === 'choice') r.choose(Math.floor(Math.random() * c.options.length));
          else if (c.op === 'match') r.matchDone(true);
          else if (c.op === 'ending') seen.add(c.id);
          else if (c.op === 'end') break;
        }
      }
    }
    expect([...seen].sort()).toEqual(Object.keys(s.endings).sort());
  });
});

describe('shipped scenario', () => {
  const text = readFileSync(new URL('../src/story/scenario.txt', import.meta.url), 'utf8');
  const s = parseScript(text);
  it('has no errors', () => { expect(s.errors).toEqual([]); expect(s.chapters.map((c) => c.no)).toEqual([1, 2, 3, 4]); });
  it('every random playthrough reaches the end of each chapter', () => {
    const flags = {};
    for (const ch of s.chapters) {
      for (let trial = 0; trial < 60; trial++) {
        const r = createRunner(ch, { ...flags });
        let steps = 0;
        let end = null;
        while (!end && steps++ < 2000) {
          const c = r.next();
          if (c.op === 'choice') r.choose(Math.floor(Math.random() * c.options.length));
          else if (c.op === 'match') r.matchDone(Math.random() < 0.6); // 4 割は負ける
          else if (c.op === 'end') end = c;
        }
        expect(end, `chapter ${ch.no}`).not.toBeNull();
        expect(end.cleared).toBe(true);
      }
    }
  });
  it('continuation lines extend the previous speech', () => {
    const t = parseScript('キャラ: id=a | 名前=A\n## 章 1：t\nA: 一行目\n二行目').chapters[0].cmds;
    expect(t).toHaveLength(1);
    expect(t[0].text).toBe('一行目\n二行目');
  });
});

describe('CG command', () => {
  it('parses CG and 消す', () => {
    const c = parseScript('## 章 1：t\nCG: 花火\nCG: 消す').chapters[0].cmds;
    expect(c).toEqual([{ op: 'cg', name: '花火', wait: 0, line: 2 }, { op: 'cg', name: null, wait: 0, line: 3 }]);
    expect(parseScript('## 章 1：t\nCG: ED_bad | 待つ=2').chapters[0].cmds[0]).toMatchObject({ name: 'ED_bad', wait: 2 });
  });
  it('every CG used in the shipped scenario has an image file', () => {
    const s = parseScript(readFileSync(new URL('../src/story/scenario.txt', import.meta.url), 'utf8'));
    const names = new Set(s.chapters.flatMap((c) => c.cmds).filter((c) => c.op === 'cg' && c.name).map((c) => c.name));
    // ED_（エンディングの一枚絵）は、絵が届くまでは出さない。それ以外は、かならず絵のファイルがある
    const fixed = [...names].filter((n) => !n.startsWith('ED_'));
    expect(fixed.length).toBe(4);
    fixed.forEach((n) => expect(() => readFileSync(new URL(`../public/story/cg/${n}.webp`, import.meta.url))).not.toThrow());
  });
});

describe('clear condition text', () => {
  it('reads conditions in plain words', () => {
    const c = parseCond('得点>=400 かつ ミス<=3 かつ ホームラン>=1 かつ 最大コンボ>=5');
    expect(condRows(c, { score: 600, misses: 4, homeRuns: 2, maxCombo: 7 }).map((r) => [r.text, r.ok])).toEqual([
      ['得点 400 点以上', true], ['ミス 3 回以下', false], ['ホームラン 1 本以上', true], ['最大コンボ 5 連続以上', true],
    ]);
  });
});

describe('movie mode (choices only)', () => {
  const s = parseScript(readFileSync(new URL('../src/story/scenario.txt', import.meta.url), 'utf8'));
  it('every ending can be seen by choosing only, with matches skipped as wins', () => {
    const seen = new Set();
    for (let trial = 0; trial < 20000 && seen.size < 9; trial++) {
      const flags = {};
      for (const ch of s.chapters) {
        const r = createRunner(ch, flags);
        for (let n = 0; n < 2000; n++) {
          const c = r.next();
          if (c.op === 'choice') r.choose(Math.floor(Math.random() * c.options.length));
          else if (c.op === 'match') r.matchDone(true);
          else if (c.op === 'ending') seen.add(c.id);
          else if (c.op === 'end') break;
        }
      }
    }
    expect(seen.size).toBe(9);
  });
  it('the last battle talk is marked as intense', () => {
    const g5 = s.chapters[3].cmds.find((c) => c.op === 'match' && c.id === 'g5');
    expect(g5.talk.style).toBe('強調');
  });
});

describe('ending descriptions and sound loop', () => {
  const s = parseScript(readFileSync(new URL('../src/story/scenario.txt', import.meta.url), 'utf8'));
  it('every ending has a description in Sora\'s voice', () => {
    Object.values(s.endings).forEach((e) => expect(e.desc.length).toBeGreaterThan(20));
  });
  it('the fireworks ending uses a calm BGM and loops the fireworks; the last battle uses the old ending BGM', () => {
    const ch = s.chapters[3];
    const i = ch.cmds.findIndex((c) => c.op === 'ending' && c.id === 'end_grand');
    const before = ch.cmds.slice(0, i);
    const bgm = before.filter((c) => c.op === 'bgm').pop();
    const loop = before.filter((c) => c.op === 'seLoop').pop();
    expect(bgm.name).toBe('穏やか');
    expect(ch.cmds.find((c) => c.op === 'match' && c.id === 'g5').bgm).toBe('幸せ');
    expect(loop.name).toBe('花火');
  });
  it('no cheer or sigh sound plays right after a win or at the locker line', () => {
    const text = readFileSync(new URL('../src/story/scenario.txt', import.meta.url), 'utf8');
    expect(text).not.toMatch(/ラベル: win\d?\n(BGM: [^\n]*\n)?SE: (歓声|小さな歓声|拍手)/);
    expect(text).not.toContain('SE: ため息');
  });
});

describe('jumping to an ending label (developer view)', () => {
  const s = parseScript(readFileSync(new URL('../src/story/scenario.txt', import.meta.url), 'utf8'));
  it('every ending id is a label that reaches its own ending card', () => {
    Object.keys(s.endings).forEach((id) => {
      const ch = s.chapters.find((c) => id in c.labels);
      expect(ch, id).toBeTruthy();
      const r = createRunner(ch, {}, id);
      let hit = null;
      for (let n = 0; n < 500 && !hit; n++) {
        const c = r.next();
        if (c.op === 'ending') hit = c.id;
        if (c.op === 'end') break;
      }
      expect(hit).toBe(id);
    });
  });
});
