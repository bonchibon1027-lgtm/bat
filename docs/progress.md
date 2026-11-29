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
