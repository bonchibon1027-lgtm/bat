// 飛んでくるものの 3D モデル（球・フォーク・爆弾・くねくね・ボーリング・金の球・ひよこ）
import * as THREE from 'three';
import { CONFIG } from './config.js';

const R = CONFIG.field.ballRadius;
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...extra });
const sphere = (r, mat) => new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), mat);

function bomb(g) {
  g.add(sphere(R, std('#212121', { roughness: 0.35, metalness: 0.4 })));
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.28, R * 0.34, R * 0.3, 12), std('#616161'));
  cap.position.y = R * 0.98;
  g.add(cap);
  const fuse = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.06, R * 0.06, R * 0.6, 6), std('#8D6E63'));
  fuse.position.set(R * 0.1, R * 1.4, 0);
  fuse.rotation.z = -0.4;
  g.add(fuse);
  const spark = sphere(R * 0.2, std('#FFAB00', { emissive: '#FF6D00', emissiveIntensity: 1.2 }));
  spark.position.set(R * 0.28, R * 1.72, 0);
  g.add(spark);
  g.userData.spark = spark;
}

function bowling(g) {
  g.add(sphere(R, std('#263238', { roughness: 0.2, metalness: 0.3 })));
  [[-0.3, 0.55], [0.3, 0.55], [0, 0.25]].forEach(([x, y]) => {
    const hole = sphere(R * 0.14, std('#000000'));
    hole.position.set(x * R, (y + 0.3) * R, R * 0.86);
    g.add(hole);
  });
}

function chick(g) {
  g.add(sphere(R, std('#FFEB3B', { roughness: 0.9 })));
  const beak = new THREE.Mesh(new THREE.ConeGeometry(R * 0.2, R * 0.45, 10), std('#FF9800'));
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, -R * 0.05, R * 1.1);
  g.add(beak);
  [-1, 1].forEach((s) => {
    const eye = sphere(R * 0.12, std('#111111'));
    eye.position.set(s * R * 0.38, R * 0.3, R * 0.85);
    g.add(eye);
  });
}

function ball(g, color, extra = {}) {
  g.add(sphere(R, std(color, extra)));
  if (color === '#FFFFFF') {
    const seam = new THREE.Mesh(new THREE.TorusGeometry(R * 0.72, R * 0.025, 6, 32), std('#C62828'));
    seam.rotation.y = Math.PI / 2;
    g.add(seam);
  }
}

// kind ごとのモデルを作る（見た目の大きさは radiusScale）
export function buildObject(kind) {
  const g = new THREE.Group();
  if (kind === 'bomb') bomb(g);
  else if (kind === 'bowling') bowling(g);
  else if (kind === 'chick') chick(g);
  else if (kind === 'wiggle') ball(g, '#2979FF', { emissive: '#1565C0', emissiveIntensity: 0.5 });
  else if (kind === 'golden') ball(g, '#FFC400', { metalness: 0.7, roughness: 0.25, emissive: '#FF8F00', emissiveIntensity: 0.3 });
  else if (kind === 'fork') ball(g, '#FFFFFF');
  else ball(g, CONFIG.ball.color);
  g.scale.setScalar(CONFIG.variety.kinds[kind]?.radiusScale ?? 1);
  g.visible = false;
  return g;
}
