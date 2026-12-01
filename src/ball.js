// 投球中の球と打球（three の球 1 個を動かす）
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { createFlight } from './hitflight.js';
import { buildObject } from './objects.js';

export function createBall(scene) {
  // 種類ごとのモデルを用意して、見せるものだけ表示する（位置は mesh（入れ物）を動かす）
  const mesh = new THREE.Group();
  const models = {};
  Object.keys(CONFIG.variety.kinds).forEach((k) => { models[k] = buildObject(k); mesh.add(models[k]); });
  mesh.visible = false;
  scene.add(mesh);
  let flight = null;
  const setKind = (kind) => Object.entries(models).forEach(([k, m]) => { m.visible = k === kind; });
  setKind('ball');

  const place = (p) => mesh.position.set(p.x, p.y, p.z);
  // 当たった瞬間：球をつぶし、白く光らせる（ヒットストップの間も残る）
  const SQ = CONFIG.impact.squash;
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(CONFIG.field.ballRadius * SQ.glowSize, 16, 12),
    new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthWrite: false }),
  );
  mesh.add(glow);
  let squashLeft = 0;
  function showImpact(left) {
    const k = Math.max(0, left / SQ.sec);
    mesh.scale.set(1 + (SQ.scale[0] - 1) * k, 1 + (SQ.scale[1] - 1) * k, 1 + (SQ.scale[2] - 1) * k);
    glow.material.opacity = SQ.glowOpacity * k;
  }

  return {
    showPitch(pos, kind = 'ball') { flight = null; setKind(kind); mesh.visible = true; place(pos); },
    setPos(pos) { place(pos); },
    // 接触点から打球を飛ばす。start は接触時の球の位置
    launch(rank, dt, dy, start) {
      flight = createFlight(rank, dt, dy, start);
      mesh.visible = true;
    },
    // 当たった瞬間のつぶれと光（strength：0〜1、当たりの強さ）
    impact(strength = 1) { squashLeft = SQ.sec * strength; showImpact(squashLeft); },
    update(dt, realDt = dt) {
      if (squashLeft > 0) { squashLeft -= realDt * (dt > 0 ? 1 : SQ.duringStop); showImpact(squashLeft); }
      if (!flight || flight.done()) return;
      flight.step(dt);
      place(flight.pos());
    },
    // 重すぎて飛ばなかった：その場にぽとりと落ちる
    drop(start) {
      flight = createFlight('C', 0, 0, start, { v: CONFIG.variety.heavy.dropV, theta: 0, phi: 0 });
    },
    hide() { flight = null; mesh.visible = false; squashLeft = 0; showImpact(0); },
    inFlight: () => Boolean(flight) && !flight.done(),
    position: () => mesh.position,
  };
}
