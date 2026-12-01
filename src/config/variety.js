// バラエティモードの定数（config.js から読み込む。数値はここに書く）
export const VARIETY = {
  // 最初の n 球は普通の球。以降は weight の比で選ぶ
  firstPlain: 1,
  // rule: hit = ふつうに打つ / avoid = 打ってはいけない / bomb = 打つと爆発 / heavy = 打つと連打
  // bubble: バッターの頭上の吹き出し / mult: 得点の倍率 / icon: 窓のアイコンの色 / tScale: 飛行時間の倍率 / type: 軌道（pitchTypes）
  kinds: {
    ball:    { weight: 28, rule: 'hit', mult: 1, icon: '#FFFFFF' },
    fork:    { weight: 16, rule: 'avoid', bubble: 'alert', lookBonus: 50, penalty: -100, icon: '#FF5252', type: 'straight' },
    bomb:    { weight: 12, rule: 'bomb', bubble: 'ask', lookBonus: 30, icon: '#37474F' },
    wiggle:  { weight: 14, rule: 'hit', mult: 1.5, icon: '#2979FF', type: 'wiggle' },
    bowling: { weight: 8, rule: 'heavy', bubble: 'ask', mult: 2, icon: '#78909C', radiusScale: 2.6 },
    golden:  { weight: 6, rule: 'hit', mult: 3, icon: '#FFC400', tScale: 0.75 },
    chick:   { weight: 8, rule: 'avoid', bubble: 'ask', lookBonus: 50, penalty: -150, icon: '#FFEB3B' },
  },
  // 吹き出し（alert = 赤い「！」、ask = 「？」）と出す位置（世界座標：打者の頭の上）
  bubble: { pos: [-0.66, 1.75, 0.12], margin: 40, alert: { text: '！', bg: '#E53935', fg: '#FFFFFF' }, ask: { text: '？', bg: '#FFFFFF', fg: '#37474F' } },
  // バラエティのフォーク：枠の中に出て、届く前に枠の下（to：窓の単位）へ沈む。k が大きいほど直前に急に落ちる
  forkSink: { to: -1.8, k: 2.2 },
  // くねくね：横の振れ幅（窓の単位）と 1 秒あたりの往復数。球が近づくにつれ小さくなり、着地点に重なる
  wiggle: { amp: 0.9, freq: 2.2 },
  // 激重ボーリング：連打の回数と制限時間（秒）
  mash: { need: 12, sec: 2.2, text: '連打！' },
  // 結果の文字（outcome ごと）
  outcomeText: {
    nice: { text: 'ナイス見逃し！', color: '#69F0AE' },
    safe: { text: 'セーフ', color: '#B0BEC5' },
    penalty: { text: '打っちゃダメ！', color: '#FF5252' },
    boom: { text: 'ドカーン！', color: '#FF7043' },
    mash: { text: '連打！', color: '#FFD54A' },
    dud: { text: '重すぎた…', color: '#B0BEC5' },
  },
  boomBanner: 'BOOM!',
  boom: { sparks: 90, shakeAmp: 0.25, shakeSec: 0.7, color: '#FF7043', rate: 0.45, vol: 0.9 },
  heavy: { shakeAmp: 0.08, shakeSec: 0.4, hitStop: 0.18, dropV: 0.4 },
  causes: { bomb: '爆弾を打ってしまった！' },
};
