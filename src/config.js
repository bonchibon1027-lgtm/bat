// すべての定数はこのファイルに置く（CLAUDE.md の規則）
export const CONFIG = {
  defaultMode: 'normal',
  window: { cells: 3, sizeVW: 0.86, sizeVH: 0.50, bottomVH: 3 },
  star: { home: { x: 1.5, y: 1.5 }, diameter: 0.5, grabRadius: 0.6, clampMin: -0.25, clampMax: 3.25, heldScale: 1.2 },
  icon: { radius: 0.15, ringStart: 0.60, ringMin: 0.02, ringWidth: 0.04, ringColor: '#FFD54A' },
  timing: { setSec: 0.6, windupSec: 0.8, swingWindowSec: 0.25, resultSec: 2.2, resultTextSec: 0.9, cameraReturnSec: 0.4 },
  targetJitter: 0.35,
  judge: {
    ranks: [
      { rank: 'S', dt: 0.040, d: 0.20, points: 100 },
      { rank: 'A', dt: 0.080, d: 0.40, points: 60 },
      { rank: 'B', dt: 0.130, d: 0.70, points: 30 },
      { rank: 'C', dt: 0.200, d: 1.10, points: 5 },
    ],
    contactD: 1.10,
    epsilon: 1e-9,
  },
  combo: { step: 0.1, max: 10 },
  endRanks: [
    { min: 1000, rank: 'S' }, { min: 700, rank: 'A' }, { min: 400, rank: 'B' },
    { min: 150, rank: 'C' }, { min: 0, rank: 'D' },
  ],
  field: {
    releasePoint: [0, 1.75, -17.4], zoneWidth: 0.60, zoneBottom: 0.45, zoneHeight: 0.60,
    ballRadius: 0.08, fenceRadius: 100, gravity: 9.8, bounceY: 0.35, bounceXZ: 0.8,
  },
  camera: { fov: 50, position: [0, 1.6, 3.5], lookAt: [0, 1.2, -17.4], follow: 0.10 },
  hitFlight: {
    S: { v: 38, theta: 30 }, A: { v: 36, theta: 20 }, B: { v: 30, theta: 15 },
    C_GROUND: { v: 20, theta: 3 }, C_FLY: { v: 22, theta: 60 }, FOUL: { v: 28, theta: 25 },
  },
  pitchTypes: {
    straight: { offset: [0, 0], k: 1 },
    curve: { offset: [0.9, 0.9], k: 2 },
    fork: { offset: [0, 1.2], k: 3 },
  },
  speedDisplay: { base: 100, refFlight: 1.0, perSec: 100 },
  storageKeyPrefix: 'sukattobat.highscore.',
  modes: {
    easy:    { label: 'かんたん',   pitches: 10, flightTimeByLevel: [1.10, 1.05, 1.00, 0.90, 0.80], judgeScale: 1.3, breakingFrom: null, breakingRate: 0 },
    normal:  { label: 'ふつう',     pitches: 10, flightTimeByLevel: [1.00, 0.90, 0.80, 0.70, 0.60], judgeScale: 1.0, breakingFrom: 5, breakingRate: 0.5 },
    hard:    { label: 'むずかしい', pitches: 10, flightTimeByLevel: [0.85, 0.75, 0.65, 0.55, 0.50], judgeScale: 0.8, breakingFrom: 1, breakingRate: 0.6 },
    endless: { label: 'エンドレス', pitches: null, maxMisses: 3, flightStart: 1.00, flightStep: 0.02, flightMin: 0.50, judgeScale: 1.0, breakingFrom: 11, breakingRate: 0.5 },
  },
};
