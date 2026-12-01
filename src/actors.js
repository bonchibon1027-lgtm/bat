// 画面に出す人物・機材の切り替え：投手（バッセンではピッチングマシン）と打者
// ゲームの状態（view）から、投手の「リリースからの時刻」を求めて姿勢を決める（判定やスコアには関わらない）
import { CONFIG } from './config.js';

const W = CONFIG.timing.windupSec;
const MACHINE_RELEASE = 0.3; // マシンの反動が戻るまでの秒（進み具合の目安）

// リリースからの秒（負ならリリース前）。構えの間は十分に前（-99）
export function tauOf(v) {
  if (v.state === 'WINDUP') return v.phaseEl - W;
  if (v.state === 'PITCH') return v.t;
  if (v.state === 'HIT' || v.state === 'END') return (v.lastResult?.t ?? 0) + v.phaseEl;
  if (v.state === 'SET') return v.phaseEl - (v.setSec ?? CONFIG.timing.setSec) - W; // 構えの残りもつなげる（振りかぶりが早めに始まっても途切れない）
  return -99;
}

export function createActors({ batter, pitcher, machine }) {
  let visible = true;
  let cage = false;
  const apply = () => {
    batter.group.visible = visible;
    pitcher.group.visible = visible && !cage;
    machine.group.visible = visible && cage;
  };
  apply();
  return {
    setStage(key) { cage = key === 'cage'; apply(); },
    setVisible(v) { visible = v; apply(); },
    // 毎フレーム：ゲームの状態に合わせた投手（マシン）の姿勢。now は秒
    update(v, dt, now) {
      if (!cage) { pitcher.poseAt(tauOf(v), v.type, now); return; }
      const p = v.state === 'WINDUP' ? v.phaseEl / W : v.state === 'PITCH' ? v.t / MACHINE_RELEASE : 0;
      machine.pose(v.state, p, dt);
    },
    // ゲームの外（タイトルなど）：構え
    idle(dt, now) { if (cage) machine.pose('SET', 0, dt); else pitcher.poseAt(-99, 'straight', now); },
    // リリースの瞬間に、ボールが手から出る位置（マシンのときは null ＝ 決まった位置）
    releasePos(type) { return cage ? null : pitcher.releaseWorld(type); },
    debugPitch(tau, type, now = 0) { pitcher.poseAt(tau, type, now); },
  };
}
