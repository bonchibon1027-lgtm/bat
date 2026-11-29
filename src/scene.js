// Three.js の初期化・ライト・カメラ（背景は stages/、打者は batter.js）
import * as THREE from 'three';
import { CONFIG } from './config.js';

const S = CONFIG.scene;
const C = CONFIG.camera;
const lerp = (a, b, k) => a + (b - a) * k;

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, S.maxPixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = CONFIG.render.exposure;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#CFE8FF', S.fog.near, S.fog.far);

  const L = S.light;
  scene.add(new THREE.HemisphereLight('#FFFFFF', '#4E6E3A', L.hemi));
  const sun = new THREE.DirectionalLight('#FFFFFF', L.sun);
  sun.position.set(...L.sunPos);
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(C.fov, 1, C.near, C.far);
  const base = new THREE.Vector3(...C.lookAt);
  const look = base.clone();
  camera.position.set(...C.position);
  camera.lookAt(look);
  let fovTarget = C.fov;
  let override = null; // 確認用の固定カメラ [位置, 注視点]

  function resize() {
    const w = renderer.domElement.clientWidth || window.innerWidth;
    const h = renderer.domElement.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  return {
    scene,
    camera,
    resize,
    render: () => renderer.render(scene, camera),
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    // 注視点を寄せる（target があれば 10%、なければ基準へ戻す）。位置も基準へ戻す
    follow(target, dt) {
      if (override) { this.applyOverride(); return; }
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
      this.fovStep(dt);
      camera.lookAt(look);
    },
    setOverride(pos, at) { override = [pos, at]; },
    applyOverride() {
      camera.position.set(...override[0]);
      camera.lookAt(...override[1]);
    },
    // 画角を目標へ近づける（ホームランのズーム）
    setFovTarget(f) { fovTarget = f; },
    fovStep(dt) {
      const k = Math.min(1, dt / CONFIG.homeRun.zoomSec);
      const next = lerp(camera.fov, fovTarget, k);
      if (Math.abs(next - camera.fov) > 1e-4) {
        camera.fov = next;
        camera.updateProjectionMatrix();
      }
    },
    // タイトル画面：カメラを左右にゆっくり揺らす
    drift(t) {
      if (override) { this.applyOverride(); return; }
      const d = S.drift;
      camera.position.set(C.position[0] + Math.sin(t * d.rate) * d.amp, C.position[1], C.position[2]);
      look.copy(base);
      camera.lookAt(look);
    },
  };
}
