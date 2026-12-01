# スカッとバット 開発ルール

仕様は docs/spec.md。迷ったら必ず spec.md に戻る。仕様にないことはしない。

## 必ず守ること
- 数値は src/config.js（と、250行に収めるための分割先 src/config/*.js、モーションのデータ src/config/motion.json）だけに書く。他のファイルに数値を直接書かない
- judge.js / pitch.js / game.js から three や DOM（document, window）を使わない
- 1回の作業はロードマップの1フェーズだけ。先のフェーズの機能を先取りしない
- 1ファイルは250行以内。超えそうなら分ける
- 使ってよいパッケージは three, vite, vitest のみ。外部の画像・モデル・音声ファイルは使わない（例外は下に書いたもの）
- 外部ファイルの例外は次のとおり（音素材は `public/audio/` に置き、出典とライセンスを CREDITS.md と src/credits.js に必ず載せる。CC BY は作者名の表示が条件）：`public/logo.png`（タイトル画面用）、`public/icon.png`（favicon 用）、`public/homerun.mp3`（ホームランの効果音・ユーザー提供）、`public/hit.mp3`（ホームラン以外の打球音・ユーザー提供）、`public/story/cg/*.webp`・`public/story/bg/*.webp`（ストーリーの一枚絵と会話の背景・ユーザーが用意）、`public/story/chars/*.png`（ストーリーの立ち絵・ユーザーが用意するドット絵。なくても動く）、`public/audio/*.mp3`（フリー素材の効果音・環境音・声。CC0 / CC BY 4.0 のものだけ。CC BY-SA や再配布禁止の素材は使わない）
- 座標：窓は 0〜3、y は上向き。3D はメートル、投手側が z の負
- 時刻は秒。performance.now() / 1000 を引数で渡す

## フェーズの終わり方
1. npm test と npm run build を実行し、両方通るまで直す
2. 同じエラーで2回直しても通らなければ、エラー全文と原因の見立てを書いて止まる
3. docs/progress.md にフェーズ番号・変更したファイル・受け入れ条件のチェック結果を追記する
4. git commit する（メッセージは "phase N: 内容"）
