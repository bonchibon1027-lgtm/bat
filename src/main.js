// 各モジュールをつなぎ、requestAnimationFrame で回す（ゲームのルールは持たない）
import './style.css';
import { CONFIG } from './config.js';
import { createRng } from './rng.js';
import { createGame } from './game.js';
import { ballPos } from './pitch.js';
import { createScene } from './scene.js';
import { createPitcher } from './pitcher.js';
import { createBatter } from './batter.js';
import { createBall } from './ball.js';
import { createHud } from './hud.js';
import { bindInput } from './input.js';
import { createAudio } from './audio.js';
import { createSoundscape } from './soundscape.js';
import { createFx } from './fx.js';
import { createStageManager } from './stages/index.js';
import { installDebug } from './debug.js';
import { loadAllHighscores, saveHighscore } from './highscore.js';

const T = CONFIG.time;
const HR = CONFIG.homeRun;
const now = () => performance.now() / T.msPerSec;
const params = new URLSearchParams(location.search);
const debug = params.get('debug') === '1';
const HIT_RANKS = ['S', 'A', 'B', 'C', 'FOUL'];
const SWING_RANKS = ['S', 'A', 'B', 'C', 'FOUL', 'MISS'];
const assetUrl = (key, file) => window.__ASSETS__?.[key] ?? `${import.meta.env.BASE_URL}${file}`;
const audioUrl = (name) => window.__ASSETS__?.audio?.[name] ?? `${import.meta.env.BASE_URL}${CONFIG.audio.dir}${name}.mp3`;

const sc = createScene(document.getElementById('scene'));
const stages = createStageManager(sc.scene);
const batter = createBatter(sc.scene);
const pitcher = createPitcher(sc.scene);
const ball = createBall(sc.scene);
const fx = createFx(sc.scene);
const sparks = createFx(sc.scene, { size: CONFIG.impact.size, speed: CONFIG.impact.speed, sec: CONFIG.impact.sec });
const hud = createHud(document.getElementById('ui'), { debug });
const audio = createAudio();
const sound = createSoundscape(audio);

let game = null;
let inTitle = true;
let curPitch = null;
// 背景はゲームごとにランダム（前回と同じものは避ける）
const pickStage = (prev) => {
  const list = CONFIG.stages.order.filter((k) => k !== prev);
  return list[Math.floor(Math.random() * list.length)];
};
let stage = CONFIG.stages.order.includes(params.get('stage')) ? params.get('stage') : pickStage(null); // ?stage=名前 は確認用
let contact = null; // ミート待ち { at, r }：バットが球に届いた時刻に打球を飛ばす
let fps = 0;
let frames = 0;
let fpsSince = now();
let slowUntil = 0;   // ホームランのスロー中の終わり時刻
let zoomUntil = 0;   // ズームの終わり時刻
let stopUntil = 0;   // ヒットストップの終わり時刻（この間は球も止める）
let bursts = [];     // これから打ち上げる花火 { at, pos, color }

function showTitle() {
  sound.leave();
  game = null;
  inTitle = true;
  curPitch = null;
  ball.hide();
  hud.showScreen('title', {
    highscores: loadAllHighscores(),
    onPick: startGame,
  });
}

function homeRun(r) {
  audio.homeRun();
  hud.banner(HR.text);
  hud.flash();
  // ミートの瞬間に一瞬止めて（ヒットストップ）、画面を揺らしてから、スローで飛ばす
  batter.hitStop(r.at, HR.hitStopSec);
  stopUntil = r.at + HR.hitStopSec;
  sc.shake(HR.shakeAmp, HR.shakeSec);
  slowUntil = stopUntil + HR.slowSec;
  zoomUntil = stopUntil + HR.slowSec;
  const colors = ['#FFD54A', '#FF5252', '#40C4FF', '#69F0AE', '#FFFFFF', '#E040FB'];
  for (let i = 0; i < HR.bursts; i++) {
    bursts.push({
      at: r.at + (HR.fxSec * (i + 1)) / (HR.bursts + 1),
      pos: { x: -22 + Math.random() * 44, y: 16 + Math.random() * 14, z: -50 - Math.random() * 40 },
      color: colors[i % colors.length],
    });
  }
}

// 指を離した瞬間に振り始め、バットが球に届いた瞬間（ミート）に音・打球・演出を出す
function onResult(r) {
  sound.onResult(r);
  if (!SWING_RANKS.includes(r.rank)) return; // 見逃しは振らない
  const delay = batter.swing(r.at);
  contact = { at: r.at + delay, r, delay, combo: game ? game.view().combo : 0 };
}

function onContact({ r, delay, combo }) {
  audio.result(r.rank);
  sound.onContact(r, combo);
  if (curPitch && HIT_RANKS.includes(r.rank)) {
    const at = ballPos(curPitch, Math.min(curPitch.T, r.t + delay));
    ball.launch(r.rank, r.dt, r.dy, at);
    // 当たった位置の火花と、ランクに応じた画面の揺れ
    const im = CONFIG.impact[r.rank];
    sparks.burst(at, im.color, im.count);
    if (im.shakeAmp > 0) sc.shake(im.shakeAmp, im.shakeSec);
  }
  if (r.rank === 'S') homeRun({ at: r.at + delay });
}

function onEnd(s) {
  game = null;
  const { best, isNew } = saveHighscore(s.mode, s.score);
  sound.onEnd(s, isNew);
  hud.showScreen('result', {
    ...s, best, isNew,
    onRetry: () => startGame(s.mode),
    onTitle: showTitle,
  });
}

function startGame(modeKey) {
  audio.unlock();
  inTitle = false;
  curPitch = null;
  bursts = [];
  slowUntil = 0;
  zoomUntil = 0;
  stopUntil = 0;
  fx.clear();
  sparks.clear();
  ball.hide();
  contact = null;
  stage = params.get('stage') ? stage : pickStage(stage);
  stages.set(stage);
  sound.enterStage(stage);
  const g = createGame({ rng: createRng((Math.random() * 0x100000000) >>> 0), mode: modeKey });
  g.on('pitch', (p) => {
    curPitch = p;
    ball.showPitch(ballPos(p, 0));
    audio.whoosh();
    sound.onPitch(p);
  });
  g.on('result', onResult);
  g.on('end', onEnd);
  game = g;
  hud.showScreen('play');
  g.start(now());
}

// 投手モーションの進み具合（0〜1）
function poseProgress(v) {
  if (v.state === 'WINDUP') return v.phaseEl / CONFIG.timing.windupSec;
  if (v.state === 'PITCH') return v.t / pitcher.releaseSec;
  return 0;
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
    const v = g.view();
    pitcher.pose(v.state, poseProgress(v), dt);
    if (v.state === 'SET') { ball.hide(); batter.reset(); }
    if (v.state === 'PITCH' && curPitch) {
      ball.setPos(ballPos(curPitch, v.t));
      // 球が近づいたら「ため」に入る（T の loadSec 前から）
      batter.setLoad((v.t - (v.T - CONFIG.batter.loadSec)) / CONFIG.batter.loadSec);
    } else {
      batter.setLoad(0);
    }
    // ミートまでの間、球はそのまま本塁へ進む
    if (contact && curPitch) {
      if (t < contact.at) ball.setPos(ballPos(curPitch, Math.min(curPitch.T, contact.r.t + (t - contact.r.at))));
      else { onContact(contact); contact = null; }
    }
    hud.render(v, { fps });
    sound.update(v);
  } else {
    pitcher.pose('SET', 0, dt);
  }
  batter.update(t, dt);

  // 花火の打ち上げ
  bursts = bursts.filter((b) => {
    if (t < b.at) return true;
    fx.burst(b.pos, b.color);
    sound.firework();
    return false;
  });
  fx.update(dt);
  sparks.update(dt);

  // ホームラン中は球をスロー、ズームする
  const slow = t < stopUntil ? 0 : t < slowUntil ? HR.slowScale : 1;
  sc.setFovTarget(t < zoomUntil ? HR.zoomFov : CONFIG.camera.fov);
  ball.update(dt * slow);

  if (inTitle && !ball.inFlight()) sc.drift(t);
  else sc.follow(ball.inFlight() ? ball.position() : null, dt);
  sc.render();
  requestAnimationFrame(frame);
}

// 確認用の仕組み（?debug=1 で呼び出し口、?cam=... で近づいたカメラ）。ゲームの動きは変えない
installDebug({
  params, debug, sc, batter, audio, now,
  homeRun, onContact, curPitch: () => curPitch, stopLeft: () => stopUntil - now(),
});

window.addEventListener('resize', () => { sc.resize(); hud.layout(); });
sc.resize();
stages.set(stage);
audio.load('homerun', assetUrl('homerun', CONFIG.audio.homeRunFile));
audio.load('hit', assetUrl('hit', CONFIG.audio.hitFile));
CONFIG.audio.files.forEach((name) => audio.load(name, audioUrl(name)));

// ボタンを押したときの「カチッ」（キャプチャで、ボタンの処理より先に鳴らす）
document.addEventListener('pointerdown', (e) => {
  if (e.target.closest && e.target.closest('button')) sound.click();
}, true);
bindInput(hud.windowEl, hud, () => game);
showTitle();
requestAnimationFrame(frame);
