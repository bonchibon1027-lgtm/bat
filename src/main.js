// 各モジュールをつなぎ、requestAnimationFrame で回す（ゲームのルールは持たない）
import './style.css';
import { CONFIG } from './config.js';
import { createRng } from './rng.js';
import { createGame } from './game.js';
import { ballPos } from './pitch.js';
import { createScene } from './scene.js';
import { createPitcher } from './pitcher.js';
import { createBall } from './ball.js';
import { createHud } from './hud.js';
import { bindInput } from './input.js';
import { createAudio } from './audio.js';
import { loadAllHighscores, saveHighscore } from './highscore.js';

const T = CONFIG.time;
const now = () => performance.now() / T.msPerSec;
const debug = new URLSearchParams(location.search).get('debug') === '1';
const HIT_RANKS = ['S', 'A', 'B', 'C', 'FOUL'];

const sc = createScene(document.getElementById('scene'));
const pitcher = createPitcher(sc.scene);
const ball = createBall(sc.scene);
const hud = createHud(document.getElementById('ui'), { debug });
const audio = createAudio();

let game = null;
let inTitle = true;
let curPitch = null;
let fps = 0;
let frames = 0;
let fpsSince = now();

function showTitle() {
  game = null;
  inTitle = true;
  curPitch = null;
  ball.hide();
  hud.showScreen('title', { highscores: loadAllHighscores(), onPick: startGame });
}

function onResult(r) {
  audio.result(r.rank);
  if (curPitch && HIT_RANKS.includes(r.rank)) {
    ball.launch(r.rank, r.dt, r.dy, ballPos(curPitch, r.t));
  }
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
  ball.hide();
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

  const g = game;
  if (g) {
    g.update(t);
    const v = g.view();
    pitcher.pose(v.state, poseProgress(v));
    if (v.state === 'SET') ball.hide();
    if (v.state === 'PITCH' && curPitch) ball.setPos(ballPos(curPitch, v.t));
    hud.render(v, { fps });
  } else {
    pitcher.pose('SET', 0);
  }

  ball.update(dt);
  if (inTitle && !ball.inFlight()) sc.drift(t);
  else sc.follow(ball.inFlight() ? ball.position() : null, dt);
  sc.render();
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => { sc.resize(); hud.layout(); });
sc.resize();
bindInput(hud.windowEl, hud, () => game);
showTitle();
requestAnimationFrame(frame);
