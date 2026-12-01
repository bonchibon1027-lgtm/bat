// 演出の担当：当たった瞬間（火花・揺れ・ヒットストップ・観客）、打球の光の尾、
// ホームラン（スロー・ズーム・花火・電光掲示板・外野カメラ）。ゲームのルールは持たない
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { ballPos } from './pitch.js';
import { createFx } from './fx.js';

const HR = CONFIG.homeRun;
const IM = CONFIG.impact;
const VB = CONFIG.variety.boom;
const VH = CONFIG.variety.heavy;
const HIT_RANKS = ['S', 'A', 'B', 'C', 'FOUL'];
const FIREWORK_COLORS = ['#FFD54A', '#FF5252', '#40C4FF', '#69F0AE', '#FFFFFF', '#E040FB'];

export function createDirector({ sc, batter, ball, hud, sound, audio, stages, getQuad }) {
  const fx = createFx(sc.scene);
  const sparks = createFx(sc.scene, { size: IM.size, speed: IM.speed, sec: IM.sec });
  const trail = createFx(sc.scene, { size: IM.trail.size, speed: 0, sec: IM.trail.sec });
  let slowUntil = 0;   // ホームランのスローの終わり時刻
  let zoomUntil = 0;   // ズームの終わり時刻
  let stopUntil = 0;   // ヒットストップの終わり時刻（この間は球も止める）
  let bursts = [];     // これから打ち上げる花火 { at, pos, color }
  let flightRank = null;
  let trailColor = null;
  let cinemaOn = false;
  let heldAt = null;   // 激重ボーリングを打った位置（連打の間、球はここに止まる）

  function endCinema() {
    if (!cinemaOn) return;
    cinemaOn = false;
    sc.setCinema(null);
  }

  function reset() {
    slowUntil = zoomUntil = stopUntil = 0;
    bursts = [];
    flightRank = null;
    trailColor = null;
    heldAt = null;
    endCinema();
    fx.clear();
    sparks.clear();
    trail.clear();
  }

  // ホームラン：一瞬止めて（ヒットストップ）→ 画面の揺れ・文字・フラッシュ・歓声 → スローで飛ばす
  function homeRun(r) {
    audio.homeRun();
    hud.banner(HR.text);
    hud.flash();
    batter.hitStop(r.at, HR.hitStopSec);
    stopUntil = r.at + HR.hitStopSec;
    sc.shake(HR.shakeAmp, HR.shakeSec);
    slowUntil = stopUntil + HR.slowSec;
    zoomUntil = stopUntil + HR.slowSec;
    sound.duckBgm();
    stages.react('homerun', null, r.at);
    for (let i = 0; i < HR.bursts; i++) {
      bursts.push({
        at: r.at + (HR.fxSec * (i + 1)) / (HR.bursts + 1),
        pos: { x: -22 + Math.random() * 44, y: 16 + Math.random() * 14, z: -50 - Math.random() * 40 },
        color: FIREWORK_COLORS[i % FIREWORK_COLORS.length],
      });
    }
  }

  // 爆弾を打った：爆発して球は消える
  function explode(at) {
    sparks.burst(at, VB.color, VB.sparks);
    fx.burst(at, VB.color);
    sc.shake(VB.shakeAmp, VB.shakeSec);
    hud.banner(CONFIG.variety.boomBanner);
    hud.flash();
    ball.hide();
    sound.boom();
  }

  // 激重ボーリングを打った：重い手応えでその場に止まる（連打で飛ばす）
  function heavy(at, when) {
    heldAt = at;
    sparks.burst(at, '#B0BEC5', 14);
    sc.shake(VH.shakeAmp, VH.shakeSec);
    batter.hold(when); // 連打が終わるまでバットは当たったところで止まる
  }

  // バットが球に届いた瞬間。c = { r, delay }、pitch = 今の球、held = 連打のあと飛ばすときの位置
  function contact(c, pitch, held = null) {
    const { r, delay } = c;
    const at = held ?? (pitch ? ballPos(pitch, Math.min(pitch.T, r.t + delay), getQuad()) : null);
    if (at && r.outcome === 'boom') { explode(at); return; }
    if (at && r.outcome === 'mash') { heavy(at, r.at + delay); return; }
    if (at && HIT_RANKS.includes(r.rank)) {
      ball.launch(r.rank, r.dt, r.dy, at);
      ball.impact(IM[r.rank].squash ?? 0.5); // 球をつぶして光らせる
      flightRank = r.rank;
      const im = IM[r.rank];
      trailColor = im.color;
      sparks.burst(at, im.color, im.count);
      if (im.shakeAmp > 0) sc.shake(im.shakeAmp, im.shakeSec);
      if (im.hitStop > 0) {
        batter.hitStop(r.at + delay, im.hitStop);
        stopUntil = r.at + delay + im.hitStop;
      }
      if (im.crowd > 0) stages.react('hit', { level: im.crowd }, r.at + delay);
    }
    if (r.rank === 'S' && r.outcome === 'score') homeRun({ at: r.at + delay });
  }

  // 球が飛んでいる間、球場だけ外野から追う（球が遠くまで来たら動き出し、カメラを通り過ぎたら戻す）
  function cinema() {
    const cfg = CONFIG.stages[stages.key]?.cinema;
    if (!cfg || flightRank !== 'S') return;
    const p = ball.position();
    const dist = Math.hypot(p.x, p.z);
    if (!cinemaOn && ball.inFlight() && dist > cfg.startDist) {
      cinemaOn = true;
      sc.setCinema(new THREE.Vector3((p.x / dist) * cfg.camDist, cfg.camY, (p.z / dist) * cfg.camDist));
    } else if (cinemaOn && (!ball.inFlight() || dist > cfg.camDist + cfg.passMargin)) {
      endCinema();
    }
  }

  // 毎フレーム：t = 今の秒、dt = 前フレームからの秒、inTitle = タイトル画面か
  function update(t, dt, inTitle) {
    bursts = bursts.filter((b) => {
      if (t < b.at) return true;
      fx.burst(b.pos, b.color);
      sound.firework();
      return false;
    });
    fx.update(dt);
    sparks.update(dt);
    trail.update(dt);

    // ホームラン中は球をスロー、ズームする
    const slow = t < stopUntil ? 0 : t < slowUntil ? HR.slowScale : 1;
    const cfg = CONFIG.stages[stages.key]?.cinema;
    // ズームは球が飛んでいる間だけ（球が消えたあとはカメラの戻りに任せる。戻りの途中でズームに引き戻さない）
    sc.setFovTarget(cinemaOn && cfg ? cfg.fov : ball.inFlight() && t < zoomUntil ? HR.zoomFov : CONFIG.camera.fov);
    ball.update(dt * slow, dt);
    // 打球の光の尾
    if (ball.inFlight() && trailColor && slow > 0) trail.burst(ball.position(), trailColor, IM.trail.perFrame);
    cinema();

    if (inTitle && !ball.inFlight()) sc.drift(t);
    else sc.follow(ball.inFlight() ? ball.position() : null, dt, t);
  }

  // 演出をスキップした：まだ打ち上げていない花火は取りやめる（花火の音だけ後から鳴らないように）
  function skip() {
    bursts = [];
  }

  return { reset, contact, releaseBat: (t) => batter.release(t), held: () => heldAt, drop() { if (heldAt) ball.drop(heldAt); },  update, homeRun, skip, stopLeft: (t) => stopUntil - t };
}
