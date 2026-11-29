// 投球中の球と打球（three の球 1 個を動かす）
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { createFlight } from './hitflight.js';

export function createBall(scene) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(CONFIG.field.ballRadius, 24, 16),
    new THREE.MeshStandardMaterial({ color: CONFIG.ball.color }),
  );
  mesh.visible = false;
  scene.add(mesh);
  let flight = null;

  const place = (p) => mesh.position.set(p.x, p.y, p.z);

  return {
    showPitch(pos) { flight = null; mesh.visible = true; place(pos); },
    setPos(pos) { place(pos); },
    // 接触点から打球を飛ばす。start は接触時の球の位置
    launch(rank, dt, dy, start) {
      flight = createFlight(rank, dt, dy, start);
      mesh.visible = true;
    },
    update(dt) {
      if (!flight || flight.done()) return;
      flight.step(dt);
      place(flight.pos());
    },
    hide() { flight = null; mesh.visible = false; },
    inFlight: () => Boolean(flight) && !flight.done(),
    position: () => mesh.position,
  };
}
