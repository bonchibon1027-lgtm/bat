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
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false }));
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

// 木：先細りの幹と枝、角ばった葉の塊を色の濃淡をつけて重ねる
const CANOPY = [[0, 4.3, 0, 1.6], [1.1, 3.7, 0.3, 1.2], [-1.0, 3.8, -0.2, 1.25], [0.2, 3.6, 1.0, 1.1], [-0.3, 3.7, -1.0, 1.1], [0.4, 5.1, 0.2, 1.1], [-0.7, 4.8, 0.6, 0.9]];
export function tree(parent, x, z, scale, trunk, leaf) {
  const g = new THREE.Group();
  const bark = mat(trunk);
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.17 * scale, 0.32 * scale, 3.4 * scale, 9), bark);
  t.position.y = 1.7 * scale;
  t.rotation.z = 0.05;
  g.add(t);
  [[0.45, 2.7, -0.9], [-0.4, 3.0, 0.8]].forEach(([bx, by, rz]) => {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * scale, 0.11 * scale, 1.5 * scale, 6), bark);
    br.position.set(bx * scale, by * scale, 0);
    br.rotation.z = rz;
    g.add(br);
  });
  const base = new THREE.Color(leaf);
  CANOPY.forEach(([bx, by, bz, r], i) => {
    const c = base.clone().offsetHSL(0.01 * ((i % 3) - 1), 0, 0.06 * ((i % 3) - 1));
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r * scale, 1), new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
    m.position.set(bx * scale, by * scale, bz * scale);
    m.rotation.set(i * 0.7, i * 1.3, 0);
    g.add(m);
  });
  g.position.set(x, 0, z);
  g.rotation.y = (x * 13 + z * 7) % (Math.PI * 2);
  parent.add(g);
  return g;
}

// 雲：大小のふくらみを横長に寄せ、底を平らにつぶす
const PUFFS = [[0, 0.2, 1.0], [1.3, 0, 0.8], [-1.3, -0.05, 0.85], [0.6, 0.55, 0.7], [-0.6, 0.45, 0.75], [2.3, -0.2, 0.55], [-2.3, -0.2, 0.6], [0.2, -0.25, 0.9]];
export function cloud(parent, x, y, z, scale = 1) {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: '#FFFFFF', fog: false, toneMapped: false });
  const shade = new THREE.MeshBasicMaterial({ color: '#E3ECF5', fog: false, toneMapped: false });
  PUFFS.forEach(([dx, dy, r], i) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(r * scale * 3, 14, 10), dy < 0 ? shade : m);
    s.position.set(dx * scale * 3, dy * scale * 3, (i % 3 - 1) * scale);
    g.add(s);
  });
  g.scale.y = 0.62;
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
