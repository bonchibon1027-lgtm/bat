// 投手の投球フォーム（投手のローカル座標：前 = +z、本塁 = +x）
// 投げる腕は肩の z 回転：構え → 後ろ −2.6 → 真上を通って振り抜き +1.2（= −5.08、1 周ずらして同じ向き）
// split：ワインドアップ中の切り替え（足上げ〜0.45、テイクバック〜0.75、リリース〜1.0）
// FIELD：投げ終えたあとの「守りの構え」（打者の方を向き、ひざを曲げて、グラブを胸に）。settleRate：フォロースルーから構えへ戻る速さ
export const PITCH_MOTION = {
  settleRate: 2.2,
  releaseSec: 0.30, // リリースからフォロースルー（投げきる）までの秒
  split: [0.45, 0.75],
  keys: {
    SET: { drop: 0, headYaw: 1.25, hipLz: 0.1, hipRz: -0.1, kneeL: 0.08, kneeR: 0.08, shLx: -0.4, shLz: -0.5, elL: -1.95, shRx: -0.4, shRz: 0.5, elRx: -1.95 },
    LIFT: { drop: 0, headYaw: 1.25, hipLx: -1.45, kneeL: 1.75, ankleL: 0.5, hipRz: -0.1, kneeR: 0.18, spineZ: 0.15, shLx: -0.4, shLz: -0.5, elL: -1.95, shRx: -0.4, shRz: 0.5, elRx: -1.95 },
    BACK: { drop: 0.04, headYaw: 1.25, pelvisYaw: 0.1, hipLx: -0.75, kneeL: 1.0, hipLz: 0.5, hipRz: -0.15, kneeR: 0.35, spineZ: 0.1, shLx: -0.1, shLz: 1.35, elL: -0.5, shRx: 0, shRz: -2.6, elRz: -1.5 },
    REL: { drop: 0.1, headYaw: 0.41, pelvisYaw: 0.42, chestYaw: 0.42, hipLx: -0.15, kneeL: 0.35, hipLz: 0.95, hipRx: 0.15, hipRz: -0.3, kneeR: 0.55, spineZ: -0.25, shLx: -0.15, shLz: 0.8, elL: -1.2, shRx: -0.15, shRz: -3.64, elRz: -0.75 },
    FIELD: { drop: 0.1, headYaw: -0.1, pelvisYaw: 0.9, chestYaw: 1.0, hipLx: -0.2, kneeL: 0.5, hipLz: 0.3, hipRx: 0.1, hipRz: -0.3, kneeR: 0.5, spineZ: -0.2, shLx: -0.4, shLz: -0.5, elL: -1.95, shRx: -0.4, shRz: -5.78, elRx: -1.95 },
    FINISH: { drop: 0.1, headYaw: -0.05, pelvisYaw: 0.6, chestYaw: 0.7, hipLx: -0.1, kneeL: 0.35, hipLz: 0.95, hipRx: 0.3, hipRz: -0.5, kneeR: 0.9, spineZ: -0.5, shLx: -0.2, shLz: 0.3, elL: -1.8, shRx: -0.3, shRz: -5.08, elRz: 0 },
  },
};
