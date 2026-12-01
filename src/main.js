// 各モジュールをつなぎ、requestAnimationFrame で回す（ゲームのルールは持たない）
import './style.css';
import { CONFIG } from './config.js';
import { createRng } from './rng.js';
import { createGame } from './game.js';
import { ballPos, windowToWorld } from './pitch.js';
import { createScene } from './scene.js';
import { createPitcher } from './pitcher.js';
import { createPitchingMachine } from './pitchingMachine.js';
import { createActors } from './actors.js';
import { createBatter } from './batter.js';
import { createBall } from './ball.js';
import { createHud } from './hud.js';
import { bindInput } from './input.js';
import { createAudio } from './audio.js';
import { createSoundscape } from './soundscape.js';
import { createDirector } from './director.js';
import { createStageManager } from './stages/index.js';
import { installDebug } from './debug.js';
import { createRecolor } from './recolor.js';
import { createStoryFlow } from './story/flow.js';
import { STORY } from './config/story.js';
import { createStoryBgm } from './story/bgm.js';
import { loadAllHighscores, saveHighscore } from './highscore.js';

const T = CONFIG.time;
const now = () => performance.now() / T.msPerSec;
const params = new URLSearchParams(location.search);
const debug = params.get('debug') === '1';
const BUBBLE = CONFIG.variety.bubble.pos; const SWING_RANKS = ['S', 'A', 'B', 'C', 'FOUL', 'MISS'];
const assetUrl = (key, file) => window.__ASSETS__?.[key] ?? `${import.meta.env.BASE_URL}${file}`;
const audioUrl = (name) => window.__ASSETS__?.audio?.[name] ?? `${import.meta.env.BASE_URL}${CONFIG.audio.dir}${name}.mp3`;

const sc = createScene(document.getElementById('scene'));
const stages = createStageManager(sc.scene); const batter = createBatter(sc.scene); const pitcher = createPitcher(sc.scene);
const actors = createActors({ batter, pitcher, machine: createPitchingMachine(sc.scene) });
const ball = createBall(sc.scene);
const hud = createHud(document.getElementById('ui'), { debug });
const audio = createAudio();
const sound = createSoundscape(audio);
const batterColors = createRecolor(batter.group, batter.head, CONFIG.batter.colors);
const pitcherColors = createRecolor(pitcher.group, pitcher.head, CONFIG.pitcher.colors);
const director = createDirector({ sc, batter, ball, hud, sound, audio, stages, getQuad: () => quad });

let game = null; let inTitle = true; let curPitch = null;
let frameHook = null; // ストーリー：試合中の会話が毎フレーム呼ぶ
let storyDone = null; // ストーリー：試合が終わったとき呼ぶ
// 背景はゲームごとにランダム（前回と同じものは避ける）
const pickStage = (prev) => {
  const list = CONFIG.stages.order.filter((k) => k !== prev);
  return list[Math.floor(Math.random() * list.length)];
};
let stage = CONFIG.stages.order.includes(params.get('stage')) ? params.get('stage') : pickStage(null); // ?stage=名前 は確認用
let quad = null;    // 窓の 4 隅が、ホームプレートの面のどこに見えているか（球の着地点の対応づけ）
let contact = null; // ミート待ち { at, r }：バットが球に届いた時刻に打球を飛ばす
let fps = 0; let frames = 0; let fpsSince = now();

// 窓がいま画面のどこにあるかから、球の着地点の対応づけを作り直す（開始時・画面サイズが変わったとき）
// snap: カメラも一瞬で新しい基準へ（画面サイズが変わったとき）。開始時は、タイトルの揺れからなめらかに戻る
function calibrate(snap = false) {
  const rect = hud.windowEl.getBoundingClientRect();
  sc.frame(rect);
  if (snap) sc.snapToBase();
  quad = sc.zoneQuad(rect);
}

function showTitle() {
  sound.leave();
  game = null;
  inTitle = true;
  curPitch = null;
  ball.hide();
  hud.showScreen('title', {
    highscores: loadAllHighscores(),
    onPick: startGame,
    onStory: () => story.open(),
  });
}

// 電光掲示板に出す、いまの得点と球数
function boardInfo(v) {
  return { score: v.score, text: v.total == null ? `OUT ${v.misses}/${v.maxMisses}` : `BALL ${v.index}/${v.total}` };
}

// 指を離した瞬間に振り始め、バットが球に届いた瞬間（ミート）に音・打球・演出を出す
function onResult(r) {
  sound.onResult(r);
  if (game) stages.react('score', boardInfo(game.view()), r.at);
  if (!SWING_RANKS.includes(r.rank)) return; // 見逃しは振らない
  // バットの芯は、プレイヤーが星で狙った位置を通る（球とぴったりなら当たり、ずれていればそのぶん外れる）
  const aim = r.sx == null ? null : windowToWorld(r.sx, r.sy, quad);
  const delay = batter.swing(r.at, aim);
  contact = { at: r.at + delay, r, delay, combo: game ? game.view().combo : 0 };
}

function onContact(c, held = null) {
  if (!held && c.r.outcome !== 'boom') audio.result(c.r.rank); // 連打のあとの打球は、打った音を鳴らし直さない
  sound.onContact(c.r, c.combo);
  director.contact(c, curPitch, held);
}

// 激重ボーリングの連打が決着：成功なら打球が飛ぶ、失敗なら落ちる
function onMash(r) {
  sound.onMash(r);
  director.releaseBat(r.at); // 連打が終わった：バットを振り切る
  if (r.outcome === 'dud') { director.drop(); return; }
  onContact({ at: r.at, r, delay: 0, combo: game ? game.view().combo : 0 }, director.held());
}

function onEnd(s) {
  game = null;
  if (storyDone) { // ストーリーの試合：ハイスコアは保存せず、結果をストーリーへ返す
    const done = storyDone;
    storyDone = null;
    sound.leave();
    inTitle = true;
    ball.hide();
    done(s);
    return;
  }
  const { best, isNew } = saveHighscore(s.mode, s.score);
  sound.onEnd(s, isNew);
  hud.showScreen('result', {
    ...s, best, isNew,
    onRetry: () => startGame(s.mode),
    onTitle: showTitle,
  });
}

// opts（ストーリー用）：stage / pitches / batterColors / pitcherColors
function startGame(modeKey, opts = {}) {
  audio.unlock();
  inTitle = false;
  curPitch = null;
  director.reset();
  ball.hide();
  contact = null;
  stage = opts.stage ?? (params.get('stage') ? stage : pickStage(stage));
  batterColors.apply(opts.batterColors);
  pitcherColors.apply(opts.pitcherColors);
  stages.set(stage); actors.setStage(stage);
  sound.enterStage(stage);
  if (opts.bgm) storyBgm.play(opts.bgm); // 試合ごとの曲の指定（ストーリー）
  stages.react('score', { score: 0, text: 'PLAY BALL' }, now());
  const g = createGame({ rng: createRng((Math.random() * 0x100000000) >>> 0), mode: modeKey, forceKind: params.get('kind'), pitches: opts.pitches });
  g.on('pitch', (p) => {
    curPitch = p;
    ball.showPitch(ballPos(p, 0, quad), p.kind);
    audio.whoosh();
    sound.onPitch(p);
    sc.snapToBase(); // 窓の位置と 3D の着地点が合うよう、カメラを基準へそろえる
  });
  g.on('result', onResult);
  g.on('mash', onMash);
  g.on('tap', (n) => sound.tap(n));
  g.on('end', onEnd);
  game = g;
  frameHook = opts.onFrame ?? null;
  opts.onGame?.(g); // 試合中の会話の取り付け（ストーリー）
  hud.showScreen('play');
  calibrate();
  g.start(now());
}

// 投手モーションの進み具合（0〜1）
function poseProgress(v) {
  if (v.state === 'WINDUP') return v.phaseEl / CONFIG.timing.windupSec;
  if (v.state === 'PITCH') return v.t / actors.releaseSec;
  return 0;
}

// 吹き出しの位置：打者の頭の上。画面の外に出ないよう端で止める
function bubblePos() {
  const p = sc.toScreen({ x: BUBBLE[0], y: BUBBLE[1], z: BUBBLE[2] });
  const m = CONFIG.variety.bubble.margin;
  return { x: Math.min(window.innerWidth - m, Math.max(m, p.x)), y: Math.max(m * 2, p.y) };
}

let last = now();
function frame() {
  const t = now();
  const dt = Math.min(t - last, T.maxFrameSec);
  last = t;
  frames += 1;
  if (t - fpsSince >= 1) { fps = frames; frames = 0; fpsSince = t; }

  stages.update(t);
  const g = game;
  if (g) {
    g.update(t);
    if (frameHook) frameHook(t);
    const v = g.view();
    actors.pose(v.state, poseProgress(v), dt);
    if (v.state === 'SET') { ball.hide(); batter.reset(); }
    if (v.state === 'PITCH' && curPitch) {
      ball.setPos(ballPos(curPitch, v.t, quad));
      // 球が近づいたら「ため」に入る（T の loadSec 前から）
      batter.setLoad((v.t - (v.T - CONFIG.batter.loadSec)) / CONFIG.batter.loadSec);
    } else {
      batter.setLoad(0);
    }
    // ミートまでの間、球はそのまま本塁へ進む
    if (contact && curPitch) {
      if (t < contact.at) ball.setPos(ballPos(curPitch, Math.min(curPitch.T, contact.r.t + (t - contact.r.at)), quad));
      else { onContact(contact); contact = null; }
    }
    hud.render(v, { fps, bubble: bubblePos() });
    sound.update(v);
  } else {
    if (!(debug && window.__ppHold)) actors.pose(...(debug && window.__pp ? [...window.__pp, 1] : ['SET', 0, dt])); // ?debug=1 で投手の姿勢を固定できる
  }
  batter.update(t, dt);

  director.update(t, dt, inTitle);
  sc.render();
  requestAnimationFrame(frame);
}

const storyBgm = createStoryBgm(audio, (f) => `${import.meta.env.BASE_URL}${STORY.bgm.dir}${f}.mp3`);
// ストーリーモードとの受け渡し
const story = createStoryFlow({
  startMatch: (opts) => new Promise((resolve) => { storyDone = resolve; startGame(opts.mode, opts); }),
  showTitle,
  setStage: (key) => { if (key) { stage = key; stages.set(key); actors.setStage(key); } },
  setActors: (v) => actors.setVisible(v),
  playSe: (name) => audio.play(STORY.se[name] ?? name, STORY.seVol),
  bgm: storyBgm,
  unlock: () => audio.unlock(),
});

// 確認用の仕組み（?debug=1 で呼び出し口、?cam=... で近づいたカメラ）。ゲームの動きは変えない
installDebug({
  params, debug, sc, batter, actors, audio, hud, ball, now, getQuad: () => quad,
  homeRun: (r) => director.homeRun(r), onContact, curPitch: () => curPitch, stopLeft: () => director.stopLeft(now()),
});

window.addEventListener('resize', () => { sc.resize(); hud.layout(); calibrate(true); });
sc.resize();
stages.set(stage); actors.setStage(stage);
audio.load('homerun', assetUrl('homerun', CONFIG.audio.homeRunFile));
audio.load('hit', assetUrl('hit', CONFIG.audio.hitFile));
CONFIG.audio.files.forEach((name) => audio.load(name, audioUrl(name)));

// ボタンを押したときの「カチッ」（キャプチャで、ボタンの処理より先に鳴らす）
document.addEventListener('pointerdown', (e) => {
  if (e.target.closest && e.target.closest('button')) sound.click();
}, true);
bindInput(hud.windowEl, hud, () => game, () => { sound.onSkip(); director.skip(); });
showTitle();
requestAnimationFrame(frame);
