// すべての定数はこのファイルに置く（CLAUDE.md の規則）
export const CONFIG = {
  defaultMode: 'normal',
  defaultStage: 'stadium',
  time: { msPerSec: 1000, maxFrameSec: 0.05 },
  window: { cells: 3, sizeVW: 0.86, sizeVH: 0.50, bottomVH: 3 },
  star: { home: { x: 1.5, y: 1.5 }, diameter: 0.5, grabRadius: 0.6, clampMin: -0.25, clampMax: 3.25, heldScale: 1.2 },
  icon: { radius: 0.15, ringStart: 0.60, ringMin: 0.02, ringWidth: 0.04, ringColor: '#FFD54A' },
  // restSec: 打球・結果のあとの間（次の球の準備に入るまで）
  timing: { setSec: 0.6, windupSec: 0.8, swingWindowSec: 0.25, resultSec: 2.2, restSec: 2.0, resultTextSec: 0.9, cameraReturnSec: 0.4, flashSec: 0.06 },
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
  speedDisplay: { base: 100, refFlight: 1.0, perSec: 100 },
  field: {
    releasePoint: [0, 1.75, -17.4], zoneWidth: 0.60, zoneBottom: 0.45, zoneHeight: 0.60,
    ballRadius: 0.08, fenceRadius: 100, gravity: 9.8, bounceY: 0.35, bounceXZ: 0.8,
  },
  // 打球の物理（見た目。結果はランクで確定済み）
  hitPhys: { rollPerSec: 0.6, stopSpeed: 0.3, settleVy: 0.5, maxSec: 10, substepSec: 0.0083333 },
  hitAngle: { perSec: 0.10, deg: 30, max: 45, foulMin: 55, foulMax: 70 },
  hitFlight: {
    S: { v: 38, theta: 30 }, A: { v: 36, theta: 20 }, B: { v: 30, theta: 15 },
    C_GROUND: { v: 20, theta: 3 }, C_FLY: { v: 22, theta: 60 }, FOUL: { v: 28, theta: 25 },
  },
  camera: { fov: 50, near: 0.1, far: 1000, position: [0, 1.6, 3.5], lookAt: [0, 1.2, -17.4], follow: 0.10 },
  pitchTypes: {
    straight: { offset: [0, 0], k: 1 },
    curve: { offset: [0.9, 0.9], k: 2 },
    fork: { offset: [0, 1.2], k: 3 },
  },
  storageKeyPrefix: 'sukattobat.highscore.',
  modes: {
    easy:    { label: 'かんたん',   pitches: 10, flightTimeByLevel: [1.10, 1.05, 1.00, 0.90, 0.80], judgeScale: 1.3, breakingFrom: null, breakingRate: 0 },
    normal:  { label: 'ふつう',     pitches: 10, flightTimeByLevel: [1.00, 0.90, 0.80, 0.70, 0.60], judgeScale: 1.0, breakingFrom: 5, breakingRate: 0.5 },
    hard:    { label: 'むずかしい', pitches: 10, flightTimeByLevel: [0.85, 0.75, 0.65, 0.55, 0.50], judgeScale: 0.8, breakingFrom: 1, breakingRate: 0.6 },
    endless: { label: 'エンドレス', pitches: null, maxMisses: 3, flightStart: 1.00, flightStep: 0.02, flightMin: 0.50, judgeScale: 1.0, breakingFrom: 11, breakingRate: 0.5 },
  },
  // 共通のライトと投手・マウンド・プレート
  scene: {
    maxPixelRatio: 2,
    fog: { near: 80, far: 260 },
    light: { hemi: 1.0, sun: 0.9, sunPos: [20, 40, 20] },
    plate: { width: 0.43, color: '#FFFFFF' },
    drift: { amp: 1.5, rate: 0.2 },
    dirtLift: 0.01,
  },
  mound: { radius: 2.7, height: 0.25, z: -18.44 },
  batter: {
    pos: [-0.7, 0, 0.3], opacity: 0.9,
    skin: '#F2C9A0', helmet: '#1E3A8A', pants: '#EEEEEE', shoes: '#111111',
    bat: '#C8A165', jersey: '#B71C1C',
    // スイング：角度（rad）。from = 構え（後ろ）、through = ミートの位置、to = 振り抜き
    swing: { sec: 0.4, contact: 0.5, from: 1.5708, through: 3.1416, to: 4.7124 },
  },
  pitcher: {
    pos: [0, 0.25, -18.44],
    color: { uniform: '#1E3A8A', cap: '#111111', skin: '#F2C9A0', pants: '#E5E7EB' },
    body: { radius: 0.18, length: 0.5, y: 1.2 },
    head: { radius: 0.12, y: 1.8, capScale: 1.08 },
    leg: { radius: 0.08, length: 0.55, x: 0.12, y: 0.75 },
    arm: { radius: 0.06, length: 0.6, x: 0.22, y: 1.45 },
    // 腕の角度は企画書どおり（後ろ −2.6、振り抜き +1.2）。three.js の回転では符号を反転して使う
    motion: { legLift: -1.2, armBack: -2.6, armRelease: 1.2, releaseSec: 0.2 },
  },
  ball: { color: '#FFFFFF' },
  // ホームランの特殊演出
  homeRun: { slowScale: 0.35, slowSec: 2.4, zoomFov: 34, zoomSec: 0.8, fxSec: 2.6, bursts: 4, burstCount: 70, bannerSec: 2.2, flashSec: 0.6, text: 'HOME RUN!' },
  hud: {
    starColor: '#FFD54A', starPoints: 5, starInner: 0.45,
    iconColor: '#FFFFFF', ringFlash: '#FFFFFF',
    hintLabels: { early: '早い', just: 'ジャスト', late: '遅い' },
    justSec: 0.04,
    resultText: {
      S: { text: 'クリーンヒット！', color: '#FFD54A' },
      A: { text: '会心！', color: '#FF9800' },
      B: { text: 'ヒット', color: '#FFFFFF' },
      C: { text: '凡打', color: '#B0BEC5' },
      FOUL: { text: 'ファウル', color: '#B0BEC5' },
      MISS: { text: '空振り', color: '#B0BEC5' },
      LOOKED: { text: '見逃し', color: '#B0BEC5' },
    },
  },
  audio: {
    gain: { wind: 0.15, S: 0.2, AB: 0.2, C: 0.2, MISS: 0.2 },
    wind: { sec: 0.15, freq: 800, q: 1 },
    S: { freqs: [1800, 3200], sec: 0.25 },
    AB: { freq: 1200, sec: 0.15 },
    C: { freq: 600, sec: 0.1 },
    MISS: { lowpass: 300, sec: 0.2 },
    vibrateS: 30,
    homeRunFile: 'homerun.mp3',
    homeRunGain: 0.9,
  },
  // 背景 5 種類。色は空の上・下、地面、主な物の色
  stages: {
    order: ['stadium', 'cage', 'river', 'park', 'rooftop'],
    stadium: {
      label: '球場', sky: ['#2C6FBF', '#CFE8FF'], ground: '#2E7D32', infield: '#A1887F',
      wall: '#1B5E20', stand: '#607D8B', seat: ['#E53935', '#1E88E5', '#FDD835', '#F5F5F5', '#8E24AA'],
      tower: '#CFD8DC', roof: '#37474F', dugout: '#546E7A',
    },
    cage: {
      label: 'バッセン', sky: ['#1A1D26', '#2D3340'], ground: '#4A4F59', mat: '#2E7D32',
      net: '#FFFFFF', pole: '#B0BEC5', wall: '#E0E0E0', light: '#FFF8E1',
    },
    river: {
      label: '河原', sky: ['#4A9BE0', '#E3F5FF'], grass: '#7CB342', bank: '#AED581', water: '#29B6F6',
      stone: '#9E9E9E', mountain: '#5D7F6A', dirt: '#C8B28A', bridge: '#90A4AE', reed: '#9CCC65',
    },
    park: {
      label: '公園', sky: ['#FF9E5E', '#FFE7B3'], grass: '#66BB6A', path: '#D7CCC8', tree: '#2E7D32',
      trunk: '#6D4C41', bench: '#8D6E63', slide: '#EF5350', sand: '#E6C280', pond: '#4FC3F7', fence: '#78909C',
    },
    rooftop: {
      label: '屋上', sky: ['#1E2A44', '#E88B5C'], floor: '#8D8D8D', railing: '#616161', building: '#37474F',
      windowLit: '#FFE082', tank: '#78909C', sun: '#FFB74D', pad: '#455A64',
    },
  },
};
