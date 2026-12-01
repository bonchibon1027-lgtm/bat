// ストーリー台本（docs/story-format.md）を読み込んで、章ごとの命令の配列にする（純粋関数）
import { STORY } from '../config/story.js';

const OPS = ['>=', '<=', '==', '>', '<'];
const BOOL = { はい: 1, いいえ: 0 };
const split = (s) => s.split('|').map((x) => x.trim()).filter(Boolean);
const kv = (s) => Object.fromEntries(split(s).map((p) => {
  const i = p.search(/[=＝]/);
  return i < 0 ? [p, ''] : [p.slice(0, i).trim(), p.slice(i + 1).trim()];
}));
const num = (v) => (v !== '' && !Number.isNaN(Number(v)) ? Number(v) : (v in BOOL ? BOOL[v] : v));

// 「得点>=400 かつ ミス<=3」→ [{ key, op, value }]
export function parseCond(text) {
  return text.split(/\s*かつ\s*/).map((part) => {
    const op = OPS.find((o) => part.includes(o));
    if (!op) throw new Error(`条件が読めません：${part}`);
    const [k, v] = part.split(op).map((x) => x.trim());
    const key = STORY.condKeys[k];
    if (!key || Number.isNaN(Number(v))) throw new Error(`条件が読めません：${part}`);
    return { key, op, value: Number(v) };
  });
}

export function parseScript(text) {
  const out = { characters: {}, expressions: [...STORY.expressions], bgDefs: {}, endings: {}, chapters: [], errors: [] };
  let ch = null;
  let choice = null;     // 選択肢を集めている最中
  let talk = null;       // 試合中会話のブロックを集めている最中 { id, key, items }
  const err = (line, msg) => out.errors.push({ line, msg });

  const findChar = (name) => {
    if (name === '主人公') return Object.values(out.characters).find((c) => c.hero)?.id ?? '主人公';
    return Object.values(out.characters).find((c) => c.id === name || c.name === name)?.id ?? null;
  };

  const add = (cmd) => ch.cmds.push(cmd);

  function command(line, no) {
    const m = line.match(/^([^：:]+?)\s*[：:]\s*(.*)$/);
    const head = m ? m[1].trim() : line.trim();
    const rest = m ? m[2].trim() : '';
    if (head === 'キャラ') {
      const f = kv(rest);
      if (!f.id) return err(no, 'キャラに id がありません');
      out.characters[f.id] = {
        id: f.id, name: f['名前'] ?? f.id, sprite: f['立ち絵'] ?? f.id, hero: f['主人公'] === 'はい',
        jersey: f['ユニ'], helmet: f['ヘルメット'], skin: f['肌'], hair: f['髪'],
      };
      return undefined;
    }
    if (head === 'エンディング') {
      const f = kv(rest);
      if (!f.id) return err(no, 'エンディングに id がありません');
      out.endings[f.id] = { id: f.id, name: f['名前'] ?? f.id, hint: f['ヒント'] ?? '', desc: f['説明'] ?? '' };
      return undefined;
    }
    if (head === '背景定義') {
      const [name, ...more] = split(rest);
      out.bgDefs[name] = kv(more.join('|'))['説明'] ?? '';
      return undefined;
    }
    if (!ch) {
      if (head === '表情') out.expressions = rest.split(/[,、]/).map((s) => s.trim()).filter(Boolean);
      else err(no, '章（## 章 1：…）の前に会話は書けません');
      return undefined;
    }
    if (head === '試合中会話') {
      const [id, ...opts] = split(rest); // 試合中会話: g5 | 演出=強調
      talk = { key: null, lastItem: null, data: { start: [], after: {}, last: [], homerun: [], style: kv(opts.join('|'))['演出'] ?? null } };
      ch.talks[id] = talk.data;
      return undefined;
    }
    if (head === 'エンディング到達') return add({ op: 'ending', id: rest, line: no });
    if (head === '章おわり') return add({ op: 'end', line: no });
    if (head === '暗転' || head === '明転') return add({ op: head === '暗転' ? 'fadeOut' : 'fadeIn', line: no });
    if (head === 'CG') { // CG: 名前 | 待つ=1.5（絵があるときだけ、秒数だけ見せる）。CG: 消す
      const [name, ...opts] = split(rest);
      const w = Number(kv(opts.join('|'))['待つ']) || 0;
      return add({ op: 'cg', name: name === '消す' ? null : name, wait: w, line: no });
    }
    if (head === '背景') return add({ op: 'bg', name: rest, line: no });
    if (head === 'BGM') return add({ op: 'bgm', name: rest, line: no });
    if (head === 'SE') return add({ op: 'se', name: rest, line: no });
    if (head === 'SEループ') return add({ op: 'seLoop', name: rest, line: no }); // 同じ効果音をくり返し鳴らす（「停止」で止める）
    if (head === '待つ') return add({ op: 'wait', sec: Number(rest) || 0, line: no });
    if (head === '地の文') return add({ op: 'say', who: null, text: rest.replace(/\\n/g, '\n'), line: no });
    if (head === 'ラベル') { ch.labels[rest] = ch.cmds.length; return undefined; }
    if (head === 'ジャンプ') return add({ op: 'jump', label: rest, line: no });
    if (head === '選択') { choice = { op: 'choice', options: [], line: no }; return add(choice); }
    if (head === '退場') return add({ op: 'hide', pos: STORY.positions[rest], line: no });
    if (head === '登場') {
      const [pos, id, expr] = rest.split(/\s+/);
      const cid = findChar(id);
      if (!STORY.positions[pos] || !cid) return err(no, `登場の書き方が違います：${rest}`);
      return add({ op: 'show', pos: STORY.positions[pos], id: cid, expr: expr ?? '通常', line: no });
    }
    if (head === '表情') {
      const [pos, expr] = rest.split(/\s+/);
      if (!STORY.positions[pos] || !expr) return err(no, `表情の書き方が違います：${rest}`);
      return add({ op: 'expr', pos: STORY.positions[pos], expr, line: no });
    }
    if (head === 'フラグ') {
      const a = rest.match(/^(.+?)\s*([+-])\s*(\d+)$/);
      if (a) return add({ op: 'flag', name: a[1], add: Number(a[3]) * (a[2] === '-' ? -1 : 1), line: no });
      const [name, value] = rest.split(/[=＝]/).map((x) => x.trim());
      return add({ op: 'flag', name, set: num(value ?? '1'), line: no });
    }
    if (head.startsWith('もし')) {
      const c = head.slice(2).trim().match(/^(.+?)(>=|<=|==|>|<)\s*(.+)$/);
      const label = kv(rest)['ラベル'];
      if (!c || !label) return err(no, `もし の書き方が違います：${line}`);
      return add({ op: 'if', name: c[1].trim(), cmp: c[2], value: num(c[3].trim()), label, line: no });
    }
    if (head === '試合') {
      const f = kv(rest);
      try {
        const mode = STORY.modes[f['モード'] ?? 'ふつう'];
        if (!mode) return err(no, `モードが読めません：${f['モード']}`);
        if (f['舞台'] && !STORY.stages[f['舞台']]) return err(no, `舞台が読めません：${f['舞台']}`);
        return add({
          op: 'match', id: f.id ?? `m${no}`, mode, stage: STORY.stages[f['舞台']] ?? null,
          pitches: f['球数'] ? Number(f['球数']) : null, opponent: f['相手'] ?? null, batter: f['打者'] ?? null,
          cond: f['条件'] ? parseCond(f['条件']) : [], condText: f['条件'] ?? '',
          bgm: f['BGM'] ?? null, win: f['勝ち'] ?? null, lose: f['負け'] ?? null, retry: f['再挑戦可'] === 'はい', line: no,
        });
      } catch (e) { return err(no, e.message); }
    }
    // 「：」のない行は、直前のセリフの続き（改行して足す）
    const prev = ch.cmds[ch.cmds.length - 1];
    if (!m && prev && prev.op === 'say' && !choice) { prev.text += `\n${line.trim()}`; return undefined; }
    // ここまでのどれでもなければ「しゃべる」
    const who = head.match(/^(.+?)\s*[(（](.+?)[)）]$/);
    const name = who ? who[1] : head;
    const cid = findChar(name);
    if (!cid) return err(no, `わからない命令かキャラです：${head}`);
    return add({ op: 'say', who: cid, expr: who ? who[2] : null, text: rest.replace(/\\n/g, '\n'), line: no });
  }

  // 試合中会話ブロックの 1 行（タイミング／条件／セリフ／SE／地の文）
  function talkLine(line, no) {
    if (line === '試合中会話おわり') { talk = null; return; }
    const m = line.match(/^([^：:]+?)\s*[：:]\s*(.*)$/);
    if (!m) return err(no, `試合中会話の中の書き方が違います：${line}`);
    const head = m[1].trim();
    const rest = m[2].trim();
    if (head === 'タイミング') {
      const n = rest.match(/^(\d+)球終了後$/);
      if (rest === '開始時') talk.key = 'start';
      else if (rest === '最終球前') talk.key = 'last';
      else if (rest === 'ホームラン時') talk.key = 'homerun';
      else if (n) { talk.key = `after:${n[1]}`; talk.data.after[n[1]] = talk.data.after[n[1]] ?? []; }
      else return err(no, `タイミングが読めません：${rest}`);
      return;
    }
    if (!talk.key) return err(no, 'タイミング: を先に書いてください');
    const list = talk.key.startsWith('after:') ? talk.data.after[talk.key.slice(6)] : talk.data[talk.key];
    if (head === '条件') {
      const c = rest.match(/^(.+?)(>=|<=|==|>|<)\s*(.+)$/);
      if (!c || !talk.lastItem) return err(no, `条件の書き方が違います：${rest}`);
      talk.lastItem.cond = { name: c[1].trim(), cmp: c[2], value: num(c[3].trim()) };
      return;
    }
    let item;
    if (head === 'SE') item = { op: 'se', name: rest, line: no };
    else if (head === '地の文') item = { op: 'say', who: null, text: rest.replace(/\\n/g, '\n'), line: no };
    else {
      const w = head.match(/^(.+?)\s*[(（](.+?)[)）]$/);
      const cid = findChar(w ? w[1] : head);
      if (!cid) return err(no, `わからないキャラです：${head}`);
      item = { op: 'say', who: cid, expr: w ? w[2] : null, text: rest.replace(/\\n/g, '\n'), line: no };
    }
    list.push(item);
    talk.lastItem = item;
  }

  text.split(/\r?\n/).forEach((raw, i) => {
    const no = i + 1;
    const line = raw.trim();
    if (!line || line.startsWith('#') && !line.startsWith('##')) return;
    const h = line.match(/^##\s*章\s*(\d+)\s*[：:]\s*(.*)$/);
    if (h) { ch = { no: Number(h[1]), title: h[2], cmds: [], labels: {}, talks: {} }; out.chapters.push(ch); choice = null; return; }
    if (line.startsWith('##')) return; // ## キャラクター などの見出し
    if (talk) { talkLine(line, no); return; }
    if (choice && /^[-・]/.test(line)) {
      const o = line.replace(/^[-・]\s*/, '').match(/^(.+?)\s*(?:→|->)\s*ラベル\s*[=＝]\s*(\S+)$/);
      if (!o) return err(no, `選択肢の書き方が違います：${line}`);
      choice.options.push({ text: o[1].replace(/^「|」$/g, ''), label: o[2] });
      return;
    }
    choice = null;
    command(line, no);
  });

  // 試合中会話を、同じ id の試合に結びつける
  out.chapters.forEach((c) => {
    Object.keys(c.talks).forEach((id) => {
      const mc = c.cmds.find((x) => x.op === 'match' && x.id === id);
      if (mc) mc.talk = c.talks[id];
      else err(0, `試合中会話の試合が見つかりません：${id}（章 ${c.no}）`);
    });
  });
  // ラベルの存在を、章ごとに確かめる
  out.chapters.forEach((c) => {
    c.cmds.forEach((cmd) => {
      if (cmd.op === 'ending' && !out.endings[cmd.id]) err(cmd.line, `エンディングが定義されていません：${cmd.id}`);
      const labels = [cmd.label, cmd.win, cmd.lose, ...(cmd.options ?? []).map((o) => o.label)].filter(Boolean);
      labels.forEach((l) => { if (!(l in c.labels)) err(cmd.line, `ラベルが見つかりません：${l}（章 ${c.no}）`); });
    });
  });
  return out;
}
