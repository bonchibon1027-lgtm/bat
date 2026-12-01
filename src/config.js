// すべての定数はこのファイル（と src/config/ の分割ファイル）に置く（CLAUDE.md の規則）
import { VARIETY } from './config/variety.js';

export const CONFIG = {
  defaultMode: 'normal',
  time: { msPerSec: 1000, maxFrameSec: 0.05 },
  window: { cells: 3, sizeVW: 0.86, sizeVH: 0.50, bottomVH: 3 },
  star: { home: { x: 1.5, y: 1.5 }, diameter: 0.5, grabRadius: 0.6, clampMin: -0.25, clampMax: 3.25, heldScale: 1.2 },
  icon: { radius: 0.15, ringStart: 0.60, ringMin: 0.02, ringWidth: 0.04, ringColor: '#FFD54A' },
  // restSec: 打球・結果のあとの間（次の球の準備に入るまで）
  timing: { setSec: 0.6, windupSec: 0.8, swingWindowSec: 0.25, resultSec: 2.2, restSec: 2.0, skipMinSec: 0.3, resultTextSec: 0.9, cameraReturnSec: 0.9, flashSec: 0.06 },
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
  endRanks: [{ min: 1000, rank: 'S' }, { min: 700, rank: 'A' }, { min: 400, rank: 'B' }, { min: 150, rank: 'C' }, { min: 0, rank: 'D' }],
  speedDisplay: { base: 100, refFlight: 1.2, perSec: 83.3333 },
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
  // position / lookAt は、窓が出る前（タイトル画面）の既定。プレイ中は frame（下）から、画面の大きさに合わせて自動で決める
  camera: {
    fov: 50, near: 0.1, far: 1000, position: [0, 1.6, 2.6], lookAt: [0, 1.4, -17.4], follow: 0.10, cinemaMove: 0.12, cinemaLook: 0.35, cinemaLookY: 0.62,
    // 3×3 の窓が、ホームプレートの面の「幅 zoneWidth(m)・下端の高さ zoneBottom(m)」に重なって見えるよう、
    // カメラの距離と下向きの角度を決める。height = カメラの高さ、lookAhead = 注視点までの距離
    frame: { height: 1.6, zoneWidth: 0.9, zoneBottom: 0.3, lookAhead: 20 },
  },
  pitchTypes: { straight: { offset: [0, 0], k: 1 }, curve: { offset: [0.9, 0.9], k: 2 }, fork: { offset: [0, 1.2], k: 3 }, wiggle: { offset: [0, 0], k: 1 } },
  variety: VARIETY,
  storageKeyPrefix: 'sukattobat.highscore.',
  modes: {
    easy:    { label: 'かんたん',   pitches: 10, flightTimeByLevel: [1.32, 1.26, 1.20, 1.08, 0.96], judgeScale: 1.3, breakingFrom: null, breakingRate: 0 },
    normal:  { label: 'ふつう',     pitches: 10, flightTimeByLevel: [1.20, 1.08, 0.96, 0.84, 0.72], judgeScale: 1.0, breakingFrom: 5, breakingRate: 0.5 },
    hard:    { label: 'むずかしい', pitches: 10, flightTimeByLevel: [1.02, 0.90, 0.78, 0.66, 0.60], judgeScale: 0.8, breakingFrom: 1, breakingRate: 0.6 },
    variety: { label: 'バラエティ', wide: true, pitches: 12, flightTimeByLevel: [1.20, 1.14, 1.08, 1.02, 0.96], judgeScale: 1.0, breakingFrom: null, breakingRate: 0, variety: true },
    endless: { label: 'エンドレス', pitches: null, maxMisses: 3, flightStart: 1.20, flightStep: 0.024, flightMin: 0.60, judgeScale: 1.0, breakingFrom: 11, breakingRate: 0.5 },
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
  // 人体モデルの寸法（メートル）。投手・打者で共通
  body: {
    hipY: 0.97, hipW: 0.095, thigh: 0.44, shin: 0.44, foot: 0.27,
    spine: 0.1, torso: 0.4, shoulderW: 0.19, neck: 0.1, headR: 0.112,
    upperArm: 0.29, foreArm: 0.26, hand: 0.05, ankleH: 0.08, // ankleH：足首から靴底までの高さ
  },
  render: { exposure: 1.05, shadowSize: 1.3, shadowOpacity: 0.45, poseSmooth: 12 },
  batter: {
    pos: [-0.66, 0, 0.12],
    rotY: 1.5708, opacity: 1, number: '51', // rotY：本塁（+x）を向く（左肩が投手側）
    colors: {
      jersey: '#B71C1C', pants: '#F4F4F4', socks: '#B71C1C', shoes: '#111111', belt: '#1A1A1A',
      helmet: '#B71C1C', skin: '#E3B48C', gloves: '#F5F5F5', bat: '#C89B5E', number: '#FFFFFF', trim: '#FFFFFF',
    },
    // 打者のローカル座標：前 = +z（本塁）、+x = 投手側、−x = 捕手側
    // 姿勢の値：hands = 両手の握り [x, y, z]、yaw / pitch = バットの向き（水平の角度 / 仰角、rad）
    //   yaw 0 = 本塁の方、+π/2 = 投手の方、−π/2 = 捕手の方。pelvis / chest = 腰と胸のひねり
    //   shift = 体重移動（投手側へ m）、legs = [前ももの上げ, 前ひざ, 後ろもも, 後ろひざ, 後ろかかと]
    // legCounter：腰のひねりを足でどれだけ打ち消すか（1 = 足は地面に固定、0 = 腰と一緒に回る）。前足は少し開き、後ろ足は腰と一緒に回ってつま先で返す
    legSpread: 0.3, crouch: 0.07, lookAtPitcher: 1.35, spineBend: 0.22, legCounter: { front: 0.55, back: 0.1 },
    // 球が近づく間に「ため」に入る（T の loadSec 前から）
    loadSec: 0.35,
    //   elbowL / elbowR = ひじを向ける方向（胸の座標：前 = +z、左 = +x）。前の腕 = 左、後ろの腕 = 右
    keys: {
      STANCE: { hands: [-0.17, 1.4, 0.1], yaw: -2.4, pitch: 1.1, pelvis: 0, chest: -0.25, shift: 0, spineZ: 0, legs: [-0.32, 0.6, -0.32, 0.6, 0], elbowL: [0.3, -1, 0.4], elbowR: [-1, -0.15, -0.3] },
      LOAD: { hands: [-0.25, 1.43, 0.03], yaw: -2.6, pitch: 1.2, pelvis: -0.12, chest: -0.42, shift: -0.04, spineZ: 0.04, legs: [-0.75, 1.15, -0.32, 0.65, 0], elbowL: [0.3, -1, 0.4], elbowR: [-1, -0.1, -0.3] },
    },
    // スイング：指を離した時点から [秒, 姿勢]。3 つ目（contactIndex）がミート
    // 手が腕の届く範囲より遠いときは、肩の方へ引き寄せる（手はいつもバットを握る）
    swing: [
      [0, 'LOAD'],
      [0.06, { hands: [-0.14, 1.18, 0.2], yaw: -1.7, pitch: 0.4, pelvis: 0.35, chest: -0.2, shift: 0.05, spineZ: 0.15, legs: [-0.3, 0.4, -0.25, 0.75, 0.1], elbowL: [0.4, -1, 0.2], elbowR: [-0.5, -1, -0.1] }],
      [0.12, { hands: [0.02, 1.05, 0.36], yaw: 0.15, pitch: -0.03, pelvis: 0.8, chest: 0.0, shift: 0.09, spineZ: 0.18, legs: [-0.25, 0.2, -0.05, 0.85, 0.3], elbowL: [0.5, -1, 0], elbowR: [-0.2, -1, 0.3] }],
      [0.2, { hands: [0.22, 1.08, 0.32], yaw: 1.45, pitch: 0.1, pelvis: 1.05, chest: 0.35, shift: 0.1, spineZ: 0.08, legs: [-0.18, 0.12, -0.45, 0.9, 0.5], elbowL: [0.6, -1, -0.2], elbowR: [0, -1, 0.5] }],
      // フィニッシュ：両手は前の肩のそば（体の外）、バットは背中側へ巻き付ける。そのあと 1.2 秒までに腕をほどいてバットを下ろす
      [0.5, { hands: [0.24, 1.5, -0.1], yaw: 4.95, pitch: -0.3, pelvis: 1.3, chest: 0.6, shift: 0.1, spineZ: -0.05, legs: [-0.1, 0.05, -0.45, 0.95, 0.75], elbowL: [1, 0.3, 0.3], elbowR: [0.4, -0.3, 1] }],
      [1.2, { hands: [0.3, 1.06, 0.2], yaw: 1.9, pitch: -1.2, pelvis: 0.9, chest: 0.3, shift: 0.06, spineZ: 0, legs: [-0.15, 0.15, -0.3, 0.45, 0.2], elbowL: [0.7, -1, 0.1], elbowR: [0.3, -1, 0.2] }],
    ],
    contactIndex: 2,
    // ミートの姿勢を、狙った位置（星の位置）にバットの芯が通るよう作り直す設定（打者のローカル座標）
    // shoulder = 両肩の中点、reach = 肩から手を伸ばせる長さ、minHand = 手を肩から離す最小、sweet = 手から芯まで（m）
    aim: { shoulder: [0.10, 1.33, 0.09], reach: 0.46, minHand: 0.16, sweet: 0.625 },
  },
  pitcher: {
    pos: [0, 0.25, -18.44],
    rotY: -1.5708, // セットでは横向き（左肩が本塁）
    number: '18',
    colors: {
      jersey: '#1E3A8A', pants: '#E5E7EB', socks: '#1E3A8A', shoes: '#111111', belt: '#111111',
      cap: '#1E3A8A', skin: '#E3B48C', glove: '#8B5A2B', number: '#FFFFFF', trim: '#FFFFFF',
    },
    // 投球フォームのキーフレーム（投手のローカル座標：前 = +z、本塁 = +x）
    // 投げる腕は肩の z 回転：構え → 後ろ −2.6 → 真上を通って振り抜き +1.2（= −5.08、1 周ずらして同じ向き）
    // split：ワインドアップ中の切り替え（足上げ〜0.45、テイクバック〜0.75、リリース〜1.0）
    motion: {
      releaseSec: 0.30, // リリースからフォロースルー（投げきる）までの秒
      split: [0.45, 0.75],
      keys: {
        SET: { drop: 0, headYaw: 1.25, hipLz: 0.1, hipRz: -0.1, kneeL: 0.08, kneeR: 0.08, shLx: -0.4, shLz: -0.5, elL: -1.95, shRx: -0.4, shRz: 0.5, elRx: -1.95 },
        LIFT: { drop: 0, headYaw: 1.25, hipLx: -1.45, kneeL: 1.75, ankleL: 0.5, hipRz: -0.1, kneeR: 0.18, spineZ: 0.15, shLx: -0.4, shLz: -0.5, elL: -1.95, shRx: -0.4, shRz: 0.5, elRx: -1.95 },
        BACK: { drop: 0.04, headYaw: 1.25, pelvisYaw: 0.1, hipLx: -0.75, kneeL: 1.0, hipLz: 0.5, hipRz: -0.15, kneeR: 0.35, spineZ: 0.1, shLx: -0.1, shLz: 1.35, elL: -0.5, shRx: 0, shRz: -2.6, elRz: -1.5 },
        REL: { drop: 0.1, headYaw: 0.41, pelvisYaw: 0.42, chestYaw: 0.42, hipLx: -0.15, kneeL: 0.35, hipLz: 0.95, hipRx: 0.15, hipRz: -0.3, kneeR: 0.55, spineZ: -0.25, shLx: -0.15, shLz: 0.8, elL: -1.2, shRx: -0.15, shRz: -3.64, elRz: -0.75 },
        FINISH: { drop: 0.1, headYaw: -0.05, pelvisYaw: 0.6, chestYaw: 0.7, hipLx: -0.1, kneeL: 0.35, hipLz: 0.95, hipRx: 0.3, hipRz: -0.5, kneeR: 0.9, spineZ: -0.5, shLx: -0.2, shLz: 0.3, elL: -1.8, shRx: -0.3, shRz: -5.08, elRz: 0 },
      },
    },
  },
  ball: { color: '#FFFFFF' },
  // ホームランの特殊演出
  // hitStopSec：ミートの瞬間にバット・体・球を止める時間 / shake：画面の揺れ（m）と長さ
  homeRun: { hitStopSec: 0.16, shakeAmp: 0.07, shakeSec: 0.45, slowScale: 0.35, slowSec: 2.4, zoomFov: 34, zoomSec: 0.8, fxSec: 2.6, bursts: 4, burstCount: 70, bannerSec: 2.2, flashSec: 0.6, text: 'HOME RUN!' },
  // 当たった瞬間の火花（大きさ・勢い・時間）と、ランクごとの色・数・画面の揺れ
  impact: {
    size: 0.07, speed: 0.2, sec: 0.55,
    trail: { size: 0.26, sec: 0.5, perFrame: 2 }, // 打球の光の尾
    S: { color: '#FFD54A', count: 70, shakeAmp: 0, shakeSec: 0, hitStop: 0, crowd: 0 },
    A: { color: '#FF9800', count: 44, shakeAmp: 0.028, shakeSec: 0.22, hitStop: 0.07, crowd: 0.55 },
    B: { color: '#FFFFFF', count: 28, shakeAmp: 0.014, shakeSec: 0.16, hitStop: 0.04, crowd: 0.3 },
    C: { color: '#B0BEC5', count: 12, shakeAmp: 0, shakeSec: 0, hitStop: 0, crowd: 0 },
    FOUL: { color: '#B0BEC5', count: 12, shakeAmp: 0, shakeSec: 0, hitStop: 0, crowd: 0 },
  },
  hud: {
    starColor: '#FFD54A', starPoints: 5, starInner: 0.45,
    iconColor: '#FFFFFF', ringFlash: '#FFFFFF',
    hintLabels: { early: '早い', just: 'ジャスト', late: '遅い' },
    justSec: 0.04,
    // 窓の中で星がはじける粒の数（ランクごと）と、コンボ表示を出す連続数
    starBurst: { S: 16, A: 9, B: 5 },
    comboFrom: 3,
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
    // ホームラン以外の打球音（ユーザー提供のファイル）。ランクごとの音量（読み込めないときは合成音）
    hitFile: 'hit.mp3',
    hitGain: { A: 1.0, B: 0.9, C: 0.65, FOUL: 0.7 },
    // 効果音ファイル（public/audio/<名前>.mp3）。ここに書いた名前をすべて読み込む
    dir: 'audio/',
    files: [
      'swing1', 'swing2', 'mitt', 'groan', 'cheer_big', 'cheer_small', 'applause',
      'amb_stadium', 'amb_cage', 'amb_river', 'amb_park', 'amb_city',
      'bgm',
      'claps_few', 'groan_few', 'voice_homerun_ja', 'voice_homerun_en',
      'voice_strike', 'voice_strikeout', 'voice_newrecord', 'voice_congrats',
      'click', 'just', 'combo', 'result', 'record', 'firework1', 'firework2', 'firework3',
    ],
    // 名前ごとの音量（1 = ファイルのまま）
    vol: {
      swing: 0.7, mitt: 0.95, homeRunVoice: 0.85,
      voice: 0.7, click: 0.55, just: 0.5, combo: 0.45, result: 0.6, record: 0.7, firework: 0.5,
    },
    // BGM（プレイ中ずっと流す）。ホームランの間は duckMult 倍に下げる。file が null なら流さない
    bgm: { file: 'bgm', vol: 0.2, fadeInSec: 2.0, fadeOutSec: 1.2, duckMult: 0.35, duckSec: 0.3, duckHoldSec: 2.6 },
    // 球速とミットの音：球速が速いほど強く・少し高く。minKmh〜maxKmh を gain / rate の範囲に当てはめる
    mittSpeed: { minKmh: 90, maxKmh: 150, gainMin: 0.65, gainMax: 1.15, rateMin: 0.93, rateMax: 1.07 },
    // 背景ごとの環境音（ループ）と音量。フェードイン・アウトの秒数
    ambience: {
      byStage: { stadium: 'amb_stadium', cage: 'amb_cage', river: 'amb_river', park: 'amb_park', rooftop: 'amb_city' },
      vol: { stadium: 0.5, cage: 0.55, river: 0.45, park: 0.45, rooftop: 0.4 },
      fadeInSec: 1.5, fadeOutSec: 1.0,
    },
    // ホームランの場内アナウンスの声（球場だけ）。null で鳴らさない。'voice_homerun_ja'（日本語）/ 'voice_homerun_en'（英語）
    homeRunVoice: 'voice_homerun_ja',
    homeRunVoiceDelay: 0.35,
    cutFadeSec: 0.15, leaveFadeSec: 0.25, // 演出をスキップしたとき歓声などを止めるフェード / 試合・画面を終えるとき環境音・BGM を止めるフェード（秒）
    // 背景ごとの観客の反応。[音の名前, 音量] を重ねて鳴らす（空 = 鳴らさない）
    //   S / A / B = 当たりの歓声、miss = 空振り・見逃しの落胆、C = 凡打の小さな落胆、end = 終了時の拍手
    //   announcer = 場内アナウンス、umpire = 審判の「ストライク」、firework = 花火の音量の倍率
    //   chance = 反応を出す確率（毎回だとうるさいので。S は必ず）
    reaction: {
      stadium: { S: [['cheer_big', 0.9]], A: [['cheer_small', 0.75]], B: [['cheer_small', 0.5]], miss: [['groan', 0.5]], C: [['groan', 0.28]], end: [['applause', 0.6]], announcer: true, umpire: true, firework: 1, chance: { S: 1, A: 0.6, B: 0.3, C: 0.4, miss: 0.5, end: 1 } },
      cage: { S: [['claps_few', 0.9]], A: [['claps_few', 0.6]], B: [['claps_few', 0.4]], miss: [['groan_few', 0.45]], C: [['groan_few', 0.22]], end: [['claps_few', 0.8]], announcer: false, umpire: true, firework: 0.4, chance: { S: 1, A: 0.25, B: 0, C: 0, miss: 0.35, end: 1 } },
      river: { S: [['claps_few', 0.75]], A: [['claps_few', 0.5]], B: [['claps_few', 0.32]], miss: [['groan_few', 0.28]], C: [], end: [['claps_few', 0.65]], announcer: false, umpire: false, firework: 0.4, chance: { S: 1, A: 0.25, B: 0, C: 0, miss: 0.35, end: 1 } },
      park: { S: [['claps_few', 0.8], ['cheer_small', 0.12]], A: [['claps_few', 0.55]], B: [['claps_few', 0.36]], miss: [['groan_few', 0.3]], C: [], end: [['claps_few', 0.75], ['cheer_small', 0.1]], announcer: false, umpire: false, firework: 0.4, chance: { S: 1, A: 0.25, B: 0, C: 0, miss: 0.35, end: 1 } },
      rooftop: { S: [], A: [], B: [], miss: [], C: [], end: [], announcer: false, umpire: false, firework: 0.4, chance: { S: 1, A: 0, B: 0, C: 0, miss: 0, end: 1 } },
    },
    // 見逃し・空振りで「ストライク」の声を出す割合 / コンボ音（comboFrom 以降、続くほど高く）
    voiceRate: 0.5,
    combo: { from: 3, rateStep: 0.07, rateMax: 1.5 },
    // 球がミットに収まる時刻（T）より遅く判定が出るとき、ミットの音を鳴らすまでの待ち（秒）
    mittLateSec: 0,
    logMax: 40,
  },
  // 背景 5 種類。色は空の上・下、地面、主な物の色
  stages: {
    order: ['stadium', 'cage', 'river', 'park', 'rooftop'],
    stadium: {
      label: '球場', sky: ['#2C6FBF', '#CFE8FF'], ground: '#2E7D32', infield: '#A1887F',
      wall: '#1B5E20', stand: '#607D8B', seat: ['#E53935', '#1E88E5', '#FDD835', '#F5F5F5', '#8E24AA'],
      tower: '#CFD8DC', roof: '#37474F', dugout: '#546E7A',
      // ホームランの打球が startDist(m) まで飛んだら、camDist(m) の高さ camY の外野から追う。球が camDist+passMargin を越えたら戻す
      cinema: { startDist: 52, camDist: 86, camY: 4.5, passMargin: 6, fov: 32 },
    },
    cage: {
      label: 'バッセン', sky: ['#1A1D26', '#2D3340'], ground: '#4A4F59', mat: '#2E7D32',
      net: '#2E4A3A', pole: '#B0BEC5', wall: '#D9D9D9', light: '#FFF8E1',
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
