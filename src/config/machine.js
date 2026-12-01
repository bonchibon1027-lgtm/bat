// バッセンのピッチングマシンの寸法（メートル）と色・動き
export const MACHINE = {
  // 口の高さ（ボールを放つ位置）は CONFIG.field.releasePoint。口の前面がその z に来るよう置く
  depth: 0.9, baseW: 1.1, baseH: 0.3, wheelR: 0.13, towerW: 0.34, headW: 0.62, headH: 0.5, headD: 0.8,
  mouthR: 0.13, hopperR: 0.3, hopperH: 0.28, flyR: 0.23, flyW: 0.06,
  colors: { body: '#1E4FA3', trim: '#FFC107', dark: '#263238', rubber: '#111111', ball: '#FFFFFF', lamp: '#FF1744' },
  spinMax: 55,      // 発射直前の車輪の回転（rad/s）
  recoil: 0.12,     // 発射の反動で口が引く長さ
  recoilFrac: 0.3,  // 反動が戻りきるまで（投球後の進み具合 0〜1）
  shakeAmp: 0.006,  // 構えているときの小さな揺れ
};
