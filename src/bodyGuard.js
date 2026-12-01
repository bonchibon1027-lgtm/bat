// 腕とバットが体（胴・頭）にめり込まないようにする補正（打者）。
// 胴は「前後に薄い楕円の柱」（humanoid の胴の形）、頭は球として、手とバットを外へ押し出す
import * as THREE from 'three';
import { CONFIG } from './config.js';

const B = CONFIG.body;
const G = CONFIG.batter.guard;

// h：人体モデル。返す関数の座標は、すべて打者のローカル座標（h.root の中）
export function createBodyGuard(h) {
  const tmp = new THREE.Vector3();
  const headC = new THREE.Vector3();
  const rx = G.torsoRx + G.margin;
  const rz = G.torsoRz + G.margin;
  const top = B.torso + B.neck + G.margin; // 首の高さまで
  const toChest = (p) => h.chest.worldToLocal(h.root.localToWorld(tmp.copy(p)));
  const fromChest = (q) => h.root.worldToLocal(h.chest.localToWorld(q.clone()));

  // 点 p（打者ローカル）が胴や頭の中なら、外へ出した位置を返す（中でなければそのまま）
  function pushOut(p) {
    const q = toChest(p).clone();
    let out = p.clone();
    if (q.y > -G.margin && q.y < top) {
      const e = (q.x / rx) ** 2 + (q.z / rz) ** 2;
      if (e < 1) {
        // 楕円の外周まで、中心から放射状に出す（ほぼ中心なら前へ）
        const k = e > 1e-6 ? 1 / Math.sqrt(e) : 0;
        if (k > 0) { q.x *= k; q.z *= k; } else { q.z = rz; }
        out = fromChest(q);
      }
    }
    h.root.worldToLocal(h.head.getWorldPosition(headC));
    const r = B.headR * G.headScale + G.margin;
    const d = out.clone().sub(headC);
    if (d.length() < r) out = headC.clone().addScaledVector(d.lengthSq() > 1e-9 ? d.normalize() : new THREE.Vector3(0, 0, 1), r);
    return out;
  }

  return {
    // 両手の握り（hands）を体の外へ
    hands: (p) => pushOut(p),
    // バットの向き（dir、単位ベクトル）を、体を通らない向きへ少しずつ曲げる
    bat(hands, dir, length) {
      const d = dir.clone();
      for (let it = 0; it < G.batIters; it++) {
        const fix = new THREE.Vector3();
        for (let i = 1; i <= G.batSamples; i++) {
          const s = (i / G.batSamples) * length;
          const p = hands.clone().addScaledVector(d, s);
          const o = pushOut(p);
          if (o.distanceToSquared(p) > 1e-8) fix.add(o.sub(p).divideScalar(s));
        }
        if (fix.lengthSq() < 1e-8) break;
        d.add(fix).normalize();
      }
      return d;
    },
  };
}
