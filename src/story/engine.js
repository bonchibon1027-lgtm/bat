// ストーリーの進行役（純粋。DOM・three・時計を使わない）。命令を 1 つずつ取り出して返す
import { STORY } from '../config/story.js';

const CMP = {
  '>=': (a, b) => a >= b, '<=': (a, b) => a <= b, '==': (a, b) => a === b, '>': (a, b) => a > b, '<': (a, b) => a < b,
};

// 試合の結果が条件を満たしたか
export function checkCond(cond, summary) {
  return cond.every((c) => CMP[c.op](summary[c.key] ?? 0, c.value));
}

// フラグの条件（{ name, cmp, value }）を満たすか
export const flagOk = (flags, c) => CMP[c.cmp](Number(flags[c.name]) || 0, c.value);

// 条件を人が読む文にする（例：得点 400 点以上）
export const condLine = (c) => `${STORY.condLabels[c.key]} ${c.value}${STORY.condUnits[c.key] ? ` ${STORY.condUnits[c.key]}` : ''}${STORY.condOps[c.op]}`;
export const condText = (cond) => cond.map(condLine).join(' かつ ');
// 条件ごとの結果：[{ text, ok, actual }]
export const condRows = (cond, summary) => cond.map((c) => ({ text: condLine(c), ok: CMP[c.op](summary[c.key] ?? 0, c.value), actual: summary[c.key] ?? 0, unit: STORY.condUnits[c.key] ?? '' }));

// chapter: parseScript の章 / flags: 記録済みのフラグ（書き換える）
// startLabel：途中のラベルから始める（開発者用のエンディング確認）
export function createRunner(chapter, flags = {}, startLabel = null) {
  let pc = startLabel ? chapter.labels[startLabel] : 0;
  let waiting = null; // 選択肢・試合の答えを待っている命令
  const goto = (label) => { pc = chapter.labels[label]; };

  return {
    flags,
    // 次に画面へ出す命令を返す（フラグ・ジャンプなど画面に出ないものは、ここで処理して先へ進む）。終わりなら { op: 'end' }
    next() {
      if (waiting) throw new Error('選択肢か試合の答えを先に返してください');
      for (;;) {
        const cmd = chapter.cmds[pc];
        if (!cmd) return { op: 'end', cleared: false };
        pc += 1;
        if (cmd.op === 'flag') {
          flags[cmd.name] = cmd.add != null ? (Number(flags[cmd.name]) || 0) + cmd.add : cmd.set;
        } else if (cmd.op === 'jump') {
          goto(cmd.label);
        } else if (cmd.op === 'if') {
          if (CMP[cmd.cmp](Number(flags[cmd.name]) || 0, cmd.value)) goto(cmd.label);
        } else if (cmd.op === 'end') {
          return { op: 'end', cleared: true };
        } else {
          if (cmd.op === 'choice' || cmd.op === 'match') waiting = cmd;
          return cmd;
        }
      }
    },
    choose(i) {
      goto(waiting.options[i].label);
      waiting = null;
    },
    // 試合の結果：勝ち / 負け のラベルへ（なければ次の命令へ）
    matchDone(win) {
      const label = win ? waiting.win : waiting.lose;
      if (label) goto(label);
      waiting = null;
    },
    // 同じ試合をやり直す（直前の試合の命令にもどす）
    retry() { pc -= 1; waiting = null; },
  };
}
