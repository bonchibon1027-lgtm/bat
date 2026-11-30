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
  const steady = camera.position.clone(); // 揺れを足す前のカメラ位置
  const shake = { amp: 0, sec: 1, left: 0 };
  let cinema = null; // 外野カメラの位置（あるあいだ、カメラはそこへ動き、球を見続ける）

  // 基準のカメラ（打ったあとに動く前の位置）。窓の見え方の計算に使う
  const baseCam = new THREE.PerspectiveCamera(C.fov, 1, C.near, C.far);
  baseCam.position.set(...C.position);

  // 画面の点 (px, py) を通る視線が、ホームプレートの面（z = 0）と交わる 3D の点
  function planePoint(px, py, w, h) {
    const p = new THREE.Vector3((px / w) * 2 - 1, -(py / h) * 2 + 1, 0.5).unproject(baseCam);
    const dir = p.sub(baseCam.position).normalize();
    const k = -baseCam.position.z / dir.z;
    return { x: baseCam.position.x + dir.x * k, y: baseCam.position.y + dir.y * k, z: 0 };
  }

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
    // カメラを基準の位置・向き・画角へ一瞬でそろえる（球を放つ瞬間に呼ぶ：窓の位置と 3D の着地点を確実に合わせる）
    snapToBase() {
      cinema = null;
      steady.set(...C.position);
      camera.position.copy(steady);
      look.copy(base);
      camera.fov = C.fov;
      camera.updateProjectionMatrix();
      camera.lookAt(look);
    },
    // 3×3 の窓（rect：画面上の位置）の 4 隅が、ホームプレートの面のどこに見えているか。球の着地点の対応づけに使う
    zoneQuad(rect) {
      const w = renderer.domElement.clientWidth || window.innerWidth;
      const h = renderer.domElement.clientHeight || window.innerHeight;
      baseCam.aspect = w / h;
      baseCam.updateProjectionMatrix();
      baseCam.lookAt(...C.lookAt);
      baseCam.updateMatrixWorld(true);
      return {
        bl: planePoint(rect.left, rect.bottom, w, h), br: planePoint(rect.right, rect.bottom, w, h),
        tl: planePoint(rect.left, rect.top, w, h), tr: planePoint(rect.right, rect.top, w, h),
      };
    },
    // 3D の点が、いまのカメラで画面のどこに見えるか（確認用）
    toScreen(p) {
      const v = new THREE.Vector3(p.x, p.y, p.z).project(camera);
      const w = renderer.domElement.clientWidth;
      const h = renderer.domElement.clientHeight;
      return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
    },
    // 注視点を寄せる（target があれば 10%、なければ基準へ戻す）。位置も基準へ戻す
    follow(target, dt) {
      if (override) { this.applyOverride(); return; }
      if (cinema) {
        camera.position.lerp(cinema, C.cinemaMove);
        // 球そのものより少し下を見る（空ばかりにならず、スタンドも映る）
        if (target) look.lerp(new THREE.Vector3(target.x, target.y * C.cinemaLookY, target.z), C.cinemaLook);
        this.fovStep(dt);
        camera.lookAt(look);
        return;
      }
      const k = Math.min(1, dt / CONFIG.timing.cameraReturnSec);
      if (target) {
        look.lerp(new THREE.Vector3(target.x, target.y, target.z), C.follow);
      } else {
        look.set(lerp(look.x, base.x, k), lerp(look.y, base.y, k), lerp(look.z, base.z, k));
      }
      steady.set(
        lerp(steady.x, C.position[0], k),
        lerp(steady.y, C.position[1], k),
        lerp(steady.z, C.position[2], k),
      );
      // 揺れ：残り時間に合わせて弱まるランダムなずれ
      camera.position.copy(steady);
      if (shake.left > 0) {
        const a = shake.amp * (shake.left / shake.sec);
        camera.position.x += (Math.random() * 2 - 1) * a;
        camera.position.y += (Math.random() * 2 - 1) * a;
        shake.left -= dt;
      }
      this.fovStep(dt);
      camera.lookAt(look);
    },
    // 外野カメラ：位置を渡すと動き始め、null で解除（今の位置から基準へなめらかに戻る）
    setCinema(pos) {
      if (!pos) steady.copy(camera.position);
      cinema = pos ? pos.clone() : null;
    },
    // 画面を揺らす（amp: m、sec: 秒）
    shake(amp, sec) { shake.amp = amp; shake.sec = sec; shake.left = sec; },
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
      steady.copy(camera.position);
      look.copy(base);
      camera.lookAt(look);
    },
  };
}
