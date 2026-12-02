// ストーリーモードの定数（台本の言葉の対応表・会話画面・保存キー）
export const STORY = {
  title: 'ひと夏の代打', // ストーリーモードの副題（タイトル画面・章の選択）
  storage: { progress: 'sukattobat.story.progress' },
  titleFaces: ['sora_笑顔', 'misaki_笑顔'], // タイトル画面のストーリーのボタンに入れる立ち絵（左・右）
  // 台本の日本語 → ゲーム内の名前
  modes: { かんたん: 'easy', ふつう: 'normal', むずかしい: 'hard', バラエティ: 'variety', エンドレス: 'endless' },
  stages: { 球場: 'stadium', バッセン: 'cage', 河原: 'river', 公園: 'park', 屋上: 'rooftop' },
  condKeys: { 得点: 'score', ホームラン: 'homeRuns', 最大コンボ: 'maxCombo', ミス: 'misses', 球数: 'pitches' },
  // 条件の読み上げ（表示用）：単位と、比較の言い方
  condUnits: { score: '点', homeRuns: '本', maxCombo: '連続', misses: '回', pitches: '球' },
  condOps: { '>=': '以上', '<=': '以下', '>': 'より上', '<': '未満', '==': 'ちょうど' },
  // 会話中の背景の環境音（試合の舞台と同じ音を小さく）と、バッセンの打球音（カキーン）
  ambient: { mult: 0.5, hitName: 'hit', hitVol: 0.07, hitEverySec: [1.8, 3.8], hitRate: 0.08, hitStages: ['バッセン'], skipStages: ['球場'] }, // 球場は、観客のざわめきが「歓声」に聞こえるので、会話中は流さない
  condLabels: { score: '得点', homeRuns: 'ホームラン', maxCombo: '最大コンボ', misses: 'ミス', pitches: '球数' },
  // SE の名前 → 音ファイル（public/audio）。ここにない名前は、ファイル名としてそのまま探す
  se: { 歓声: 'cheer_big', 小さな歓声: 'cheer_small', 拍手: 'applause', ため息: 'groan', クリック: 'click', 決定: 'result', 記録: 'record', 花火: 'firework1' },
  seVol: 0.6,
  positions: { 左: 'left', 中: 'center', 右: 'right' },
  // 表情ごとの描き分け用の既定リスト（台本の「表情:」で上書き）
  expressions: ['通常', '笑顔', '驚き', '怒り', '悲しみ', '照れ', '無表情'],
  defaultColors: { jersey: '#546E7A', helmet: '#37474F', skin: '#F2C9A0' },
  hair: ['#2B1B12', '#5D4037', '#1B1B1B', '#6D4C41', '#8E24AA', '#C62828'],
  // 台本の BGM 名 → 音ファイル（public/audio/story/）と音量。「試合」は試合中と同じ曲（file なし）。「停止」で止める
  bgm: {
    dir: 'audio/story/',
    tracks: {
      日常: { file: 'daily', vol: 0.30 }, 切ない: { file: 'sad', vol: 0.34 }, 決戦: { file: 'boss', vol: 0.26 },
      // 幸せ：start＝流し始める秒（静かなイントロを飛ばす）、fadeIn＝フェードインの秒、loopStart〜loopEnd＝くり返す範囲（秒）
      幸せ: { file: 'warm', vol: 0.30, start: 17, fadeIn: 1, loopStart: 59, loopEnd: 202 }, 穏やか: { file: 'calm', vol: 0.34 }, 試合: { file: null, vol: null },
    },
  },
  // 会話の効果音（合成）：文字が出るピコピコ音と、タップで送るときのピ。話す人ごとに音の高さが変わる
  sfx: {
    blipType: 'square', blipVol: 0.03, blipSec: 0.035, blipBase: 560, blipStep: 55, blipVariants: 6, narrationFreq: 380,
    tapType: 'sine', tapFreq: 980, tapVol: 0.09, tapSec: 0.07,
  },
  // 同じ効果音を続けて鳴らす（台本の SEループ: 名前）。every：次までの間隔の範囲（秒）
  seLoop: { 花火: { files: ['firework1', 'firework2', 'firework3'], vol: 0.55, volSpread: 0.25, every: [0.18, 0.7], rate: 0.12 } },
  // 会話画面
  textCps: 36,        // 1 秒あたりの表示文字数
  autoWaitSec: 1.4,   // オートで次へ進むまでの待ち（文字が出きってから）
  skipEverySec: 0.07, // スキップ中の 1 行ごとの間
  fadeSec: 0.6, fadeSkipSec: 0.1, // 暗転・明転の長さ（スキップ中は短く）
  imageRetries: 2, imageRetryMs: 350, // 画像の読み込みに失敗したとき、やり直す回数と待ち（ミリ秒）
  loadingShowSec: 0.25, loadingMaxSec: 4, // 章の画像が読み込み中のとき「読み込み中…」を出すまでの秒 / 待つ上限
  mobileMaxSprites: 2, // スマホの縦画面で同時に出す立ち絵の数（話した人が現れる）
  cgGapPx: 6, // 一枚絵と会話枠の間のすき間
  slotOverlapPx: 4, // 立ち絵の足もとを、会話枠の中へ少し重ねる（隙間をなくす）
  // 試合中の会話（オーバーレイ）
  overlay: { autoSec: 2.5, homerunDelaySec: 1.6, retrySkipsStart: false },
  spriteGrid: { w: 32, h: 44 }, // ドット絵の升目（縦横）
  chars: { dir: 'story/chars/', maxPx: 1024 }, // 絵は長いほうを maxPx まで縮めて使う（大きい絵を無理に縮めない）
  cg: { dir: 'story/cg/', exts: ['webp', 'png'] }, // 一枚絵：public/story/cg/<名前>.webp（なければ .png）
  bg: { dir: 'story/bg/', exts: ['webp', 'png'] }, // public/story/bg/<背景名>.webp（なければ .png）があれば、会話の背景に使う // public/story/chars/<立ち絵>_<表情>.png があれば、ドット絵の代わりに使う
  plainBg: { 教室: ['#8EA9C8', '#D7E3F1'], 部室: ['#6D5B4B', '#A69378'], default: ['#455A64', '#90A4AE'] },
};
