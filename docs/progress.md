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

## phase 2: 3D（完了）
変更：src/scene.js、src/pitcher.js、src/ball.js
- [x] 投手がセット→ワインドアップ→リリースし、球が T 秒でホームプレートに届く（ballPos）
- [x] 操作なしで自動的に10球投げ続ける（ブラウザで確認）

## phase 3: 操作（完了）
変更：src/hud.js、src/input.js、src/main.js、src/style.css、index.html
- [x] 390×844 と 1280×720 で、星をつかんで動かし、離すと結果が出る（ブラウザで確認）
- [x] 輪は t = T で球と同じ大きさになる（ringRadius の単体テスト）
- [x] `?debug=1` で Δt・d・ランク・FPS・ステートが見える

## phase 4: 打球と進行（完了）
変更：src/hitflight.js、tests/hitflight.test.js、src/screens.js、src/highscore.js
- [x] モード選択 → プレイ → 結果画面 → もう一度（4モードのうち、エンドレスは3ミス終了までブラウザで確認。10球モードはロジックテストで確認）
- [x] S はフェンス（100m）を越える（hitflight テスト：着地距離 > 100m）
- [x] ハイスコアは localStorage に保存（再読み込みで残る）
- カメラは打球中に注視点だけ球を追う（毎フレーム 10%）、次の球の前に 0.4 秒で戻す

## phase 5: 仕上げ（完了）
変更：src/audio.js、src/pitch.js（変化球の抽選）、tests/pitch.test.js
- [x] 判定ごとに音が鳴る（LOOKED は無音）。S で振動
- [x] 変化球が breakingFrom 球目以降 breakingRate の割合で混ざり、アイコンは動いても最後は target に着く（テスト）
- [x] Definition of Done：外部の画像・モデル・音声ファイルは使っていない（ロゴ2点を除く）

## 実装の判断（企画書に明記がなかった点）
- 打球の地面の減速：バウンドのたびに vy を 0.35 倍・水平を 0.8 倍。|vy| が 0.5 未満で転がり、水平速度は 0.6/秒の割合で減速（config の hitPhys）
- 結果の文字は判定後の最初の 0.9 秒、判定・打球ステートは 2.2 秒
- 投手の腕の角度は企画書の値（後ろ −2.6、振り抜き +1.2）を使い、three.js の回転では符号を反転
- LOOKED（見逃し）は音を鳴らさない（企画書の音の表に無いため）
- ビルド時に three.js 由来の「500kB 超え」警告が出る（エラーではない）
- 同じ件名の phase 0 コミットが2つある（58481ce と 4d38b2e）

## 残り（企画書の未決事項）
- ボール球、左打ち、ランキング、GLTF への差し替えは対象外（完成後の検討）

## 追加：1 ファイル版（Chrome で直接開く用）
- `npm run build:single` で `dist/sukatto-bat.html` を作る（JS・CSS・ロゴを埋め込み、ダブルクリックで開ける）
- `file://` で開いて、タイトル表示・ロゴ読み込み・プレイ開始まで確認（エラーなし）
- 注意：`npm run dev` のサーバーは作業環境の中だけで動くため、手元の PC からは開けない

## 追加 v2：バッター・ホームラン演出・背景 5 種・間
- バッター：3D モデル（頭・ヘルメット・胴・脚・腕・バット）。打った瞬間に振り抜く（ミートの位置を結果の時刻に合わせる）。見逃しは振らない
- ホームラン（S）：「HOME RUN!」の文字、画面の白いフラッシュ、球のスロー（0.35 倍・2.4 秒）、ズーム、花火、添付の効果音（public/homerun.mp3）
- 打球後の間：判定・打球の後に restSec（2.0 秒）を加えてから次の球へ（game.test で確認）
- 背景 5 種：球場（スタンド・観客・照明塔・電光掲示板・ダグアウト）、バッセン（ネット・天井の照明・ボールかご）、河原（動く川・石・橋・山・葦）、公園（芝・小道・木・ベンチ・すべり台・ぶらんこ・砂場・池・街灯）、屋上（ビル群の夜景・給水タンク・室外機・手すり・点滅する航空灯）
- タイトル画面で背景を選ぶ（既定は球場）
- 変更：打者の不透明度を 0.35 → 0.9（モデルが見えるように。config の batter.opacity で戻せる）

## 既知の点
- ヘッドレス（CPU 描画）では約 12〜17fps。実機の GPU では問題ない見込み。実機での fps は未確認
- ブラウザ確認はヘッドレスで行い、実機のタッチ操作・音・振動は未確認
