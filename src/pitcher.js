// 投手モデルとモーション（three の標準ジオメトリだけで作る）
import * as THREE from 'three';
import { CONFIG } from './config.js';

const P = CONFIG.pitcher;
const M = P.motion;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const lerp = (a, b, k) => a + (b - a) * k;
const mat = (c) => new THREE.MeshStandardMaterial({ color: c });

// 肩・股関節を支点にした部品。ぶら下がるメッシュは支点の下に置く
function limb(parent, x, y, r, len, color) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, 0);
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 8), mat(color));
  mesh.position.y = -len / 2;
  pivot.add(mesh);
  parent.add(pivot);
  return pivot;
}

export function createPitcher(scene) {
  const root = new THREE.Group();
  root.position.set(...P.pos);
  scene.add(root);

  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(P.body.radius, P.body.length, 4, 12),
    mat(P.color.uniform),
  );
  body.position.y = P.body.y;
  root.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(P.head.radius, 20, 14), mat(P.color.skin));
  head.position.y = P.head.y;
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(P.head.radius * P.head.capScale, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    mat(P.color.cap),
  );
  cap.position.y = P.head.y;
  root.add(head, cap);

  // 左脚（+x）は振り上げ、右脚（−x）は軸足
  const leftLeg = limb(root, P.leg.x, P.leg.y, P.leg.radius, P.leg.length, P.color.pants);
  limb(root, -P.leg.x, P.leg.y, P.leg.radius, P.leg.length, P.color.pants);
  // 投げる腕は右（−x）
  const arm = limb(root, -P.arm.x, P.arm.y, P.arm.radius, P.arm.length, P.color.uniform);

  // 腕の角度 θ（企画書の向き）→ three.js の回転は −θ
  const setArm = (theta) => { arm.rotation.x = -theta; };

  // phase: 'SET' | 'WINDUP' | 'PITCH' | 'HIT' | 'END' ／ progress: 0〜1
  function pose(phase, progress = 0) {
    const p = clamp01(progress);
    if (phase === 'WINDUP') {
      const e = ease(p);
      leftLeg.rotation.x = M.legLift * e;
      setArm(lerp(0, M.armBack, e));
    } else if (phase === 'PITCH' || phase === 'HIT' || phase === 'END') {
      const e = phase === 'PITCH' ? ease(p) : 1;
      leftLeg.rotation.x = M.legLift * (1 - e);
      setArm(lerp(M.armBack, M.armRelease, e));
    } else {
      leftLeg.rotation.x = 0;
      setArm(0);
    }
  }

  return { pose, releaseSec: M.releaseSec };
}
