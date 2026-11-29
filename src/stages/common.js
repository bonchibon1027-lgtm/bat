// 背景づくりの共通部品（three の標準ジオメトリと canvas テクスチャだけで作る）
import * as THREE from 'three';

// 背景は軽い Lambert 材質（スマホの描画負荷を抑える）
export const mat = (color, extra = {}) => {
  const { roughness, metalness, ...rest } = extra; // Lambert では使わない項目を除く
  return new THREE.MeshLambertMaterial({ color, ...rest });
};

export function add(parent, mesh, x = 0, y = 0, z = 0) {
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export const box = (parent, w, h, d, color, x, y, z, extra) =>
  add(parent, new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, extra)), x, y, z);

export const cyl = (parent, rt, rb, h, color, x, y, z, seg = 16, extra) =>
  add(parent, new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color, extra)), x, y, z);

export const ball = (parent, r, color, x, y, z, extra) =>
  add(parent, new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat(color, extra)), x, y, z);

export function plane(parent, w, d, color, x, y, z, extra) {
  const m = add(parent, new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(color, extra)), x, y, z);
  m.rotation.x = -Math.PI / 2;
  return m;
}

// 空のドーム（上下で色を変える。背景として一番奥に描く）
export function skyDome(parent, top, bottom, radius = 400) {
  const geo = new THREE.SphereGeometry(radius, 32, 16);
  const pos = geo.attributes.position;
  const cTop = new THREE.Color(top);
  const cBot = new THREE.Color(bottom);
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = Math.min(1, Math.max(0, pos.getY(i) / radius * 1.5 + 0.2));
    const c = cBot.clone().lerp(cTop, k);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false }));
  m.renderOrder = -1;
  parent.add(m);
  return m;
}

// canvas に描いたテクスチャ
export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 木：幹＋葉の塊 3 つ
export function tree(parent, x, z, scale, trunk, leaf) {
  const g = new THREE.Group();
  cyl(g, 0.25 * scale, 0.35 * scale, 3 * scale, trunk, 0, 1.5 * scale, 0, 8);
  ball(g, 1.6 * scale, leaf, 0, 3.6 * scale, 0);
  ball(g, 1.2 * scale, leaf, 0.9 * scale, 3.0 * scale, 0.4 * scale);
  ball(g, 1.1 * scale, leaf, -0.8 * scale, 3.2 * scale, -0.3 * scale);
  g.position.set(x, 0, z);
  parent.add(g);
  return g;
}

// 雲：白い球を寄せた塊
export function cloud(parent, x, y, z, scale = 1) {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: '#FFFFFF', fog: false });
  [[0, 0, 1], [1.4, -0.2, 0.8], [-1.3, -0.3, 0.9]].forEach(([dx, dy, r]) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(r * scale * 3, 12, 8), m);
    s.position.set(dx * scale * 3, dy * scale * 3, 0);
    g.add(s);
  });
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

// 観客：色つきの小さな箱をまとめて置く（InstancedMesh で軽く）
export function crowd(parent, count, colors, area) {
  const geo = new THREE.BoxGeometry(0.42, 0.7, 0.36);
  const im = new THREE.InstancedMesh(geo, mat('#FFFFFF'), count);
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const x = area.x0 + Math.random() * (area.x1 - area.x0);
    const z = area.z0 + Math.random() * (area.z1 - area.z0);
    m4.makeTranslation(x, area.y + 0.35, z);
    im.setMatrixAt(i, m4);
    im.setColorAt(i, col.set(colors[Math.floor(Math.random() * colors.length)]));
  }
  parent.add(im);
  return im;
}

// 使い終わった背景を片付ける
export function disposeTree(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const list = Array.isArray(o.material) ? o.material : [o.material];
      list.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
    }
  });
}

// 投手のマウンドとホームプレート（全ステージ共通の配置）
import { CONFIG } from '../config.js';
export function addPitchingBase(root, dirtColor, moundColor = dirtColor) {
  const m = CONFIG.mound;
  const p = CONFIG.scene.plate;
  cyl(root, m.radius, m.radius, m.height, moundColor, 0, m.height / 2, m.z, 48);
  const w = p.width;
  const shape = new THREE.Shape([
    new THREE.Vector2(-w / 2, -w / 2), new THREE.Vector2(w / 2, -w / 2),
    new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, w / 2), new THREE.Vector2(-w / 2, 0),
  ]);
  const plate = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat(p.color));
  plate.rotation.x = -Math.PI / 2;
  plate.position.y = CONFIG.scene.dirtLift * 2;
  root.add(plate);
  return plate;
}
