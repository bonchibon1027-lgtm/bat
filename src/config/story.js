// ストーリーモードの定数（台本の言葉の対応表・会話画面・保存キー）
export const STORY = {
  storage: { progress: 'sukattobat.story.progress', script: 'sukattobat.story.script' },
  // 台本の日本語 → ゲーム内の名前
  modes: { かんたん: 'easy', ふつう: 'normal', むずかしい: 'hard', バラエティ: 'variety', エンドレス: 'endless' },
  stages: { 球場: 'stadium', バッセン: 'cage', 河原: 'river', 公園: 'park', 屋上: 'rooftop' },
  condKeys: { 得点: 'score', ホームラン: 'homeRuns', 最大コンボ: 'maxCombo', ミス: 'misses', 球数: 'pitches' },
  condLabels: { score: '得点', homeRuns: 'ホームラン', maxCombo: '最大コンボ', misses: 'ミス', pitches: '球数' },
  // SE の名前 → 音ファイル（public/audio）。ここにない名前は、ファイル名としてそのまま探す
  se: { 歓声: 'cheer_big', 小さな歓声: 'cheer_small', 拍手: 'applause', ため息: 'groan', クリック: 'click', 決定: 'result', 花火: 'firework1' },
  seVol: 0.6,
  positions: { 左: 'left', 中: 'center', 右: 'right' },
  // 表情ごとの描き分け用の既定リスト（台本の「表情:」で上書き）
  expressions: ['通常', '笑顔', '驚き', '怒り', '悲しみ', '照れ', '無表情'],
  defaultColors: { jersey: '#546E7A', helmet: '#37474F', skin: '#F2C9A0' },
  hair: ['#2B1B12', '#5D4037', '#1B1B1B', '#6D4C41', '#8E24AA', '#C62828'],
  // 会話画面
  textCps: 36,        // 1 秒あたりの表示文字数
  autoWaitSec: 1.4,   // オートで次へ進むまでの待ち（文字が出きってから）
  skipEverySec: 0.07, // スキップ中の 1 行ごとの間
  fadeSec: 0.6,
  // 試合中の会話（オーバーレイ）
  overlay: { autoSec: 2.5, homerunDelaySec: 1.6, retrySkipsStart: false },
  spriteGrid: { w: 32, h: 44 }, // ドット絵の升目（縦横）
  chars: { dir: 'story/chars/', maxPx: 512 }, // 絵は長いほうを maxPx まで縮めて使う
  cg: { dir: 'story/cg/', exts: ['webp', 'png'] }, // 一枚絵：public/story/cg/<名前>.webp（なければ .png）
  bg: { dir: 'story/bg/', exts: ['webp', 'png'] }, // public/story/bg/<背景名>.webp（なければ .png）があれば、会話の背景に使う // public/story/chars/<立ち絵>_<表情>.png があれば、ドット絵の代わりに使う
  plainBg: { 教室: ['#8EA9C8', '#D7E3F1'], 部室: ['#6D5B4B', '#A69378'], default: ['#455A64', '#90A4AE'] },
};
