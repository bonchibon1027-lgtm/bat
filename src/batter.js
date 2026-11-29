// バッターのモデル（右打者）とスイング。three の標準ジオメトリだけで作る
import * as THREE from 'three';
import { CONFIG } from './config.js';

const B = CONFIG.batter;
const S = B.swing;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (t) => t * t * (3 - 2 * t);
const mat = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...extra });

export function createBatter(scene) {
  const root = new THREE.Group();
  root.position.set(...B.pos);
  // 投手（−z 方向）を向く。モデルの「前」は +z なので 180° 回す
  root.rotation.y = Math.PI;
  scene.add(root);

  const body = new THREE.Group();
  root.add(body);
  // 腰・胴・肩
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.3), mat(B.pants));
  hips.position.y = 0.92;
  body.add(hips);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.42, 4, 12), mat(B.jersey));
  torso.position.y = 1.4;
  body.add(torso);
  // 背番号風の白い帯
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.04), mat('#FFFFFF'));
  stripe.position.set(0, 1.35, 0.2);
  body.add(stripe);

  // 頭とヘルメット（つば付き）
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), mat(B.skin));
  head.position.y = 1.92;
  body.add(head);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(B.helmet));
  helmet.position.y = 1.98;
  body.add(helmet);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.14), mat(B.helmet));
  visor.position.set(0, 1.95, 0.16);
  body.add(visor);

  // 脚（ひざを曲げて構える）
  const leg = (x) => {
    const g = new THREE.Group();
    g.position.set(x, 0.8, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.36, 4, 8), mat(B.pants));
    thigh.position.y = -0.2;
    g.add(thigh);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.36, 4, 8), mat(B.pants));
    shin.position.set(0, -0.6, 0.04);
    g.add(shin);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.3), mat(B.shoes));
    shoe.position.set(0, -0.82, 0.1);
    g.add(shoe);
    body.add(g);
    return g;
  };
  leg(-0.12);
  leg(0.12);

  // 腕と持ち手（肩を支点）。スイングは両手の位置で回す
  const shoulder = new THREE.Group();
  shoulder.position.set(0, 1.5, 0.12);
  body.add(shoulder);
  const arm = (x) => {
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.38, 4, 8), mat(B.jersey));
    a.position.set(x, -0.3, 0.12);
    a.rotation.x = -0.9;
    shoulder.add(a);
  };
  arm(-0.12);
  arm(0.12);

  // バット：持ち手の位置を中心に回転する（ローカル +x 方向に伸ばす）
  const swingPivot = new THREE.Group();
  swingPivot.position.set(0, 1.2, 0.32);
  body.add(swingPivot);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.85, 12), mat(B.bat));
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(0.55, 0, 0);
  swingPivot.add(barrel);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 8), mat('#111111'));
  grip.rotation.z = Math.PI / 2;
  grip.position.set(-0.05, 0, 0);
  swingPivot.add(grip);

  let swingStart = null;

  // 角度 a：バットの向き（y 軸まわり）。構え→ミート→振り抜き
  function angleAt(p) {
    if (p < S.contact) return lerp(S.from, S.through, ease(clamp01(p / S.contact)));
    return lerp(S.through, S.to, ease(clamp01((p - S.contact) / (1 - S.contact))));
  }

  // now: 秒。打球が決まった時刻（ミートの瞬間）を contactAt として渡す
  function update(now) {
    if (swingStart == null) {
      swingPivot.rotation.y = S.from;
      return;
    }
    const p = (now - swingStart) / S.sec;
    swingPivot.rotation.y = angleAt(clamp01(p));
  }

  function swingAt(contactAt) {
    swingStart = contactAt - S.contact * S.sec;
  }

  function reset() {
    swingStart = null;
    swingPivot.rotation.y = S.from;
  }

  // 半透明（投手を隠さない）
  root.traverse((o) => {
    if (o.material && o !== barrel) {
      o.material.transparent = true;
      o.material.opacity = B.opacity;
      o.material.depthWrite = false;
    }
  });
  reset();

  return { update, swingAt, reset, group: root };
}
