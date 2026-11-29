// Three.js の初期化・球場・カメラ・ライト（描画だけを担当する）
import * as THREE from 'three';
import { CONFIG } from './config.js';

const S = CONFIG.scene;
const C = CONFIG.camera;
const lerp = (a, b, k) => a + (b - a) * k;

function addField(scene) {
  const f = S.field;
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(f.size, f.size),
    new THREE.MeshStandardMaterial({ color: f.color }),
  );
  grass.rotation.x = -Math.PI / 2;
  scene.add(grass);

  const dirt = new THREE.Mesh(
    new THREE.CircleGeometry(f.dirtRadius, 64),
    new THREE.MeshStandardMaterial({ color: f.dirtColor }),
  );
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.y = f.dirtLift;
  scene.add(dirt);

  const m = S.mound;
  const mound = new THREE.Mesh(
    new THREE.CylinderGeometry(m.radius, m.radius, m.height, 48),
    new THREE.MeshStandardMaterial({ color: m.color }),
  );
  mound.position.set(0, m.height / 2, m.z);
  scene.add(mound);

  // ホームプレート（五角形）
  const w = S.plate.width;
  const shape = new THREE.Shape([
    new THREE.Vector2(-w / 2, -w / 2),
    new THREE.Vector2(w / 2, -w / 2),
    new THREE.Vector2(w / 2, 0),
    new THREE.Vector2(0, w / 2),
    new THREE.Vector2(-w / 2, 0),
  ]);
  const plate = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshStandardMaterial({ color: S.plate.color }),
  );
  plate.rotation.x = -Math.PI / 2;
  plate.position.y = f.dirtLift * 2;
  scene.add(plate);
}

function addFenceAndStands(scene) {
  const fe = S.fence;
  const fence = new THREE.Mesh(
    new THREE.CylinderGeometry(fe.radius, fe.radius, fe.height, 128, 1, true),
    new THREE.MeshStandardMaterial({ color: fe.color, side: THREE.DoubleSide }),
  );
  fence.position.y = fe.height / 2;
  scene.add(fence);

  const st = S.stand;
  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(st.width, st.height, st.depth),
    new THREE.MeshStandardMaterial({ color: st.color }),
  );
  stand.position.set(0, st.height / 2, st.z);
  scene.add(stand);
}

function addBatter(scene) {
  const b = S.batter;
  const group = new THREE.Group();
  group.position.set(...b.pos);
  const mat = new THREE.MeshStandardMaterial({ color: b.color, transparent: true, opacity: b.opacity });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(b.body.radius, b.body.length, 4, 12), mat);
  body.position.y = b.body.y;
  const head = new THREE.Mesh(new THREE.SphereGeometry(b.head.radius, 16, 12), mat);
  head.position.y = b.head.y;
  group.add(body, head);
  scene.add(group);
}

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, S.maxPixelRatio));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(S.skyColor);
  scene.fog = new THREE.Fog(S.skyColor, S.fog.near, S.fog.far);

  const L = S.light;
  scene.add(new THREE.HemisphereLight(L.hemiSky, L.hemiGround, L.hemi));
  const sun = new THREE.DirectionalLight('#FFFFFF', L.sun);
  sun.position.set(...L.sunPos);
  scene.add(sun);

  addField(scene);
  addFenceAndStands(scene);
  addBatter(scene);

  const camera = new THREE.PerspectiveCamera(C.fov, 1, C.near, C.far);
  const base = new THREE.Vector3(...C.lookAt);
  const look = base.clone();
  camera.position.set(...C.position);
  camera.lookAt(look);

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  return {
    scene,
    camera,
    resize,
    render: () => renderer.render(scene, camera),
    // target があれば注視点を毎フレーム 10% ずつ寄せる。なければ base へ戻す（位置も基準に戻す）
    follow(target, dt) {
      const k = Math.min(1, dt / CONFIG.timing.cameraReturnSec);
      if (target) {
        look.lerp(new THREE.Vector3(target.x, target.y, target.z), C.follow);
      } else {
        look.set(lerp(look.x, base.x, k), lerp(look.y, base.y, k), lerp(look.z, base.z, k));
      }
      camera.position.set(
        lerp(camera.position.x, C.position[0], k),
        lerp(camera.position.y, C.position[1], k),
        lerp(camera.position.z, C.position[2], k),
      );
      camera.lookAt(look);
    },
    // タイトル画面：球場を左右にゆっくり揺らす
    drift(t) {
      const d = S.drift;
      camera.position.set(C.position[0] + Math.sin(t * d.rate) * d.amp, C.position[1], C.position[2]);
      look.copy(base);
      camera.lookAt(look);
    },
  };
}
