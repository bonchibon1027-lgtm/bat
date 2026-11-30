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
import { createFx } from './fx.js';
import { createStageManager } from './stages/index.js';
import { loadAllHighscores, saveHighscore } from './highscore.js';

const T = CONFIG.time;
const HR = CONFIG.homeRun;
const now = () => performance.now() / T.msPerSec;
const params = new URLSearchParams(location.search);
const debug = params.get('debug') === '1';
const HIT_RANKS = ['S', 'A', 'B', 'C', 'FOUL'];
const SWING_RANKS = ['S', 'A', 'B', 'C', 'FOUL', 'MISS'];
const assetUrl = (key, file) => window.__ASSETS__?.[key] ?? `${import.meta.env.BASE_URL}${file}`;

const sc = createScene(document.getElementById('scene'));
const stages = createStageManager(sc.scene);
const batter = createBatter(sc.scene);
const pitcher = createPitcher(sc.scene);
const ball = createBall(sc.scene);
const fx = createFx(sc.scene);
const hud = createHud(document.getElementById('ui'), { debug });
const audio = createAudio();

let game = null;
let inTitle = true;
let curPitch = null;
// 背景はゲームごとにランダム（前回と同じものは避ける）
const pickStage = (prev) => {
  const list = CONFIG.stages.order.filter((k) => k !== prev);
  return list[Math.floor(Math.random() * list.length)];
};
let stage = pickStage(null);
let contact = null; // ミート待ち { at, r }：バットが球に届いた時刻に打球を飛ばす
let fps = 0;
let frames = 0;
let fpsSince = now();
let slowUntil = 0;   // ホームランのスロー中の終わり時刻
let zoomUntil = 0;   // ズームの終わり時刻
let stopUntil = 0;   // ヒットストップの終わり時刻（この間は球も止める）
let bursts = [];     // これから打ち上げる花火 { at, pos, color }

function showTitle() {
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
  if (!SWING_RANKS.includes(r.rank)) return; // 見逃しは振らない
  const delay = batter.swing(r.at);
  contact = { at: r.at + delay, r, delay };
}

function onContact({ r, delay }) {
  audio.result(r.rank);
  if (curPitch && HIT_RANKS.includes(r.rank)) {
    ball.launch(r.rank, r.dt, r.dy, ballPos(curPitch, Math.min(curPitch.T, r.t + delay)));
  }
  if (r.rank === 'S') homeRun({ at: r.at + delay });
}

function onEnd(s) {
  game = null;
  const { best, isNew } = saveHighscore(s.mode, s.score);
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
  ball.hide();
  contact = null;
  stage = pickStage(stage);
  stages.set(stage);
  const g = createGame({ rng: createRng((Math.random() * 0x100000000) >>> 0), mode: modeKey });
  g.on('pitch', (p) => {
    curPitch = p;
    ball.showPitch(ballPos(p, 0));
    audio.whoosh();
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
  } else {
    pitcher.pose('SET', 0, dt);
  }
  batter.update(t, dt);

  // 花火の打ち上げ
  bursts = bursts.filter((b) => {
    if (t < b.at) return true;
    fx.burst(b.pos, b.color);
    return false;
  });
  fx.update(dt);

  // ホームラン中は球をスロー、ズームする
  const slow = t < stopUntil ? 0 : t < slowUntil ? HR.slowScale : 1;
  sc.setFovTarget(t < zoomUntil ? HR.zoomFov : CONFIG.camera.fov);
  ball.update(dt * slow);

  if (inTitle && !ball.inFlight()) sc.drift(t);
  else sc.follow(ball.inFlight() ? ball.position() : null, dt);
  sc.render();
  requestAnimationFrame(frame);
}

// ?debug=1 のときだけ、ホームラン演出を外から呼べるようにする（確認用）
if (debug) window.__dbg = { homeRun: (at) => homeRun({ at: at ?? now() }), swing: () => batter.swing(now()), resetSwing: () => batter.reset(), info: () => sc.info(), swingAt: (sv) => batter.setDebugProgress(sv),
  // 投球中に呼ぶと、その場でホームランのミートを起こす（ヒットストップの確認用）
  fakeHomeRun: () => { const at = now(); batter.swing(at); onContact({ r: { rank: 'S', at, t: curPitch ? curPitch.T : 0, dt: 0, dy: 0 }, delay: 0 }); },
  stopUntil: () => stopUntil - now(),
  sounds: () => audio.loaded() };

// ?cam=pitcher / batter / side：人物を近くから見る確認用のカメラ
const CAMS = {
  pitcher: [[3.2, 1.9, -15.2], [0, 1.3, -18.4]],
  batter: [[1.4, 1.5, 2.6], [-0.7, 1.1, 0.1]],
  side: [[-4.2, 1.4, -0.8], [-0.6, 1.0, 0]],
  field: [[0, 38, 30], [0, 0, -70]],
  front: [[1.6, 1.4, -3.2], [-0.7, 1.1, 0.1]],
  top: [[-0.3, 4.2, 0.9], [-0.3, 0, 0.0]],
  play: [[0, 1.6, 3.5], [0, 1.2, -17.4]],
  armF: [[0.7, 1.45, 0.35], [-0.78, 1.25, 0.12]],
  armB: [[-2.3, 1.5, 0.45], [-0.78, 1.25, 0.12]],
  armP: [[-0.6, 1.55, -1.4], [-0.78, 1.25, 0.12]],
};
if (CAMS[params.get('cam')]) sc.setOverride(...CAMS[params.get('cam')]);

window.addEventListener('resize', () => { sc.resize(); hud.layout(); });
sc.resize();
stages.set(stage);
audio.load('homerun', assetUrl('homerun', CONFIG.audio.homeRunFile));
audio.load('hit', assetUrl('hit', CONFIG.audio.hitFile));
bindInput(hud.windowEl, hud, () => game);
showTitle();
requestAnimationFrame(frame);
