# スカッとバット

ピッチャーが投げた球を、画面下の 3×3 ウィンドウで「星を球のアイコンに重ね、縮む輪が球に重なった瞬間に指を離す」だけで打つ、3D のバッティングゲームです。スマホの縦持ち・1 本の指で遊べます（PC のマウスでも可）。

**遊ぶ**：https://bonchibon1027-lgtm.github.io/bat/ （スマホのブラウザでも開けます）

## 遊び方

1. タイトルでモードを選ぶ（かんたん／ふつう／むずかしい／エンドレス）
2. 星をつかんで、投球と同時に出る白い球のアイコンに重ねる
3. 黄色い輪が縮んで球に重なった瞬間に指を離す
4. 打球のあとは画面をタップすると次の球へ進む

位置とタイミングのずれで S（ホームラン）〜 C（凡打）・ファウル・空振りが決まります。B 以上が続くとコンボで得点が増えます。背景（球場・バッセン・河原・公園・ビルの屋上）はゲームごとにランダムです。

## 動かし方

```bash
npm install
npm run dev          # 開発サーバー
npm test             # 単体テスト（Vitest）
npm run build        # 本番ビルド（dist/）
npm run build:single # 1 ファイル版（dist/sukatto-bat.html。ダブルクリックで開ける）
```

main に push すると、GitHub Actions がテストとビルドをして GitHub Pages に公開します（.github/workflows/pages.yml）。

URL に `?debug=1` を付けると、右上にずれ（Δt・d）・ランク・FPS・状態が出ます。

## 構成

- `src/judge.js` `src/pitch.js` `src/game.js` … 判定・投球・進行（描画から切り離した純粋なロジック。テストあり）
- `src/scene.js` `src/stages/` … Three.js の描画と背景 5 種
- `src/humanoid.js` `src/pitcher.js` `src/batter.js` `src/ik.js` … 人物モデルと動き
- `src/hud.js` `src/screens.js` `src/input.js` … 3×3 ウィンドウ・画面・操作
- `src/config.js` … 数値と設定
- `docs/spec.md` … 企画書、`docs/progress.md` … 作業の記録

技術：Vite + JavaScript + Three.js + Vitest。3D モデルはコードで作っています。音は、フリー素材（CC0 / CC BY 4.0）の効果音・環境音・声と、コードで合成した音を使っています。素材の出典とライセンスは [CREDITS.md](CREDITS.md) とゲーム内のタイトル画面「クレジット」に載せています。
