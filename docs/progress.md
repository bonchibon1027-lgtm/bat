# 進捗記録

## phase 0: 雛形（完了）

変更したファイル：package.json、package-lock.json、.gitignore、index.html、CLAUDE.md、docs/spec.md（誤字修正＋確定事項を追記）、docs/progress.md、src/config.js、src/main.js、tests/config.test.js

受け入れ条件のチェック：
- [x] `npm run dev` で空色の画面が出る（HTTP 200 を確認。ブラウザでの目視は未実施）
- [x] `npm test` が通る（3件）
- [x] `npm run build` が通る
- [ ] ロゴ（public/logo.png・public/icon.png）は未配置。透過PNGの添付待ち

メモ：config.js の `timing.resultTextSec`（0.9秒）を追加。結果文字の表示時間に使う。
