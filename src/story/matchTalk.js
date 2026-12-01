// 試合中の会話を、試合の進行（game）につなぐ。球と球の間だけで会話を出し、その間は game の時間を止める
import { CONFIG } from '../config.js';
import { STORY } from '../config/story.js';

const nowSec = () => performance.now() / CONFIG.time.msPerSec;

// talk: { start: [], after: { N: [] }, last: [], homerun: [] }（条件で絞り込み済みの行）
export function attachMatchTalk(game, talk, { overlay, isRetry = false }) {
  const fired = new Set(); // 同じ種類は 1 試合に 1 回
  let open = 0;
  let chain = Promise.resolve();
  let hrAt = null;

  // 行を会話として出す（すでに会話中なら順番待ち）。最初の 1 件でゲームの時間を止め、全部終わったら再開
  function talkNow(key, lines, at) {
    if (!lines || !lines.length || fired.has(key)) return;
    fired.add(key);
    if (open === 0) game.pause(at);
    open += 1;
    chain = chain.then(() => overlay.play(lines, talk.style)).then(() => {
      open -= 1;
      if (open === 0) game.resume(nowSec());
    });
  }

  game.on('set', (e) => {
    if (e.index === 1 && !(isRetry && STORY.overlay.retrySkipsStart)) talkNow('start', talk.start, e.at);
    if (e.index > 1) talkNow(`after${e.index - 1}`, talk.after[e.index - 1], e.at);
    if (e.total && e.index === e.total) talkNow('last', talk.last, e.at);
  });
  const onHit = (r) => {
    if (r.rank === 'S' && r.outcome === 'score' && talk.homerun?.length) hrAt = r.at + STORY.overlay.homerunDelaySec;
  };
  game.on('result', onHit);
  game.on('mash', onHit);

  return {
    // 毎フレーム：ホームランの会話は、打球の演出が少し進んでから
    update(now) {
      if (hrAt == null || now < hrAt) return;
      hrAt = null;
      if (game.view().state === 'HIT') talkNow('homerun', talk.homerun, now);
    },
    destroy() { overlay.destroy(); },
  };
}
