# 進捗記録

## phase 0: 雛形（完了）

変更したファイル：package.json、package-lock.json、.gitignore、index.html、CLAUDE.md、docs/spec.md（誤字修正＋確定事項を追記）、docs/progress.md、src/config.js、src/main.js、tests/config.test.js、public/logo.png、public/icon.png

受け入れ条件のチェック：
- [x] `npm run dev` で空色の画面が出る（HTTP 200 を確認。ブラウザでの目視は未実施）
- [x] `npm test` が通る（3件）
- [x] `npm run build` が通る
- [x] ロゴ：public/logo.png（透過PNG 2000×667）、public/icon.png（512×512、左の円を切り出し）

メモ：
- config.js に `timing.resultTextSec`（0.9秒）を追加。結果文字の表示時間に使う
- icon.png は円（中心 326,340 / 半径 272）で切り出した。円の右端は、輪の端が文字「ス」に続く部分と重なるため、そこだけ白い断片が一部残る。見た目が気になる場合は手で修正する

## phase 1: ロジック（完了）

変更したファイル：src/rng.js、src/judge.js、src/pitch.js、src/game.js、src/config.js（speedDisplay を追加）、tests/judge.test.js、tests/pitch.test.js、tests/game.test.js

受け入れ条件のチェック：
- [x] 判定表の10ケースがすべて通る（tests/judge.test.js）
- [x] 1球目を t = T ちょうど、星を球の位置で離すと S（game.test）
- [x] 10球で end イベント（game.test）
- [x] ホールドなしは LOOKED（game.test）
- [x] エンドレスは3ミスで end、ファウルはミスに数えない（game.test）
- [x] かんたんでは |Δt| = 0.050 でも S（game.test）
- [x] `npm test`（61件）と `npm run build` が通る

実装の判断（企画書に明記がなかった点）：
- 締め切りまで星をつかんだまま離さなかった場合は LOOKED（見逃し）にした
- 得点は四捨五入（Math.round）。例：C（5点）× 1.4 = 7点
- 変化球はフェーズ5のため、フェーズ1の createPitch は常に type 'straight'。iconPos / ballPos は offset 込みの式で書いてあり、フェーズ5ではconfig の値を足すだけで動く
- mulberry32 の定数は rng.js 内に置いた（アルゴリズムの一部のため config には出していない）
- ステートは TITLE / SET / WINDUP / PITCH / HIT / END。TITLE は start() 前、END は10球または3ミス後
