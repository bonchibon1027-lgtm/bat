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
  const base = new THREE.Vector3(...C.lookAt); // 基準の注視点（プレイ中は frame で決まる）
  const look = base.clone();
  camera.position.set(...C.position);
  camera.lookAt(look);
  let fovTarget = C.fov;
  let override = null; // 確認用の固定カメラ [位置, 注視点]
  const basePos = camera.position.clone(); // 基準のカメラ位置
  const shake = { amp: 0, sec: 1, left: 0 };
  // カメラの状態：'base'（基準）/ 'cinema'（外野カメラ）/ 'drift'（タイトルの揺れ）/ 'return'（基準へ戻る途中）
  // 戻りは、決まった時間（cameraReturnSec）でかならず終わる（次の球の準備より短い）。途中で飛ばさないのでカクつかない
  let mode = 'base';
  let hadTarget = false;
  const ret = { t0: 0, pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: C.fov };
  const smoother = (u) => u * u * u * (u * (u * 6 - 15) + 10); // 始まりと終わりがなめらか
  let cinema = null; // 外野カメラの位置（あるあいだ、カメラはそこへ動き、球を見続ける）

  // 基準のカメラ（打ったあとに動く前の位置）。窓の見え方の計算に使う
  const baseCam = new THREE.PerspectiveCamera(C.fov, 1, C.near, C.far);
  baseCam.position.copy(basePos);

  // 画面の点 (px, py) を通る視線が、ホームプレートの面（z = 0）と交わる 3D の点
  function planePoint(px, py, w, h) {
    const p = new THREE.Vector3((px / w) * 2 - 1, -(py / h) * 2 + 1, 0.5).unproject(baseCam);
    const dir = p.sub(baseCam.position).normalize();
    const k = -baseCam.position.z / dir.z;
    return { x: baseCam.position.x + dir.x * k, y: baseCam.position.y + dir.y * k, z: 0 };
  }

  function startReturn(now) {
    mode = 'return';
    ret.t0 = now;
    ret.pos.copy(camera.position);
    ret.look.copy(look);
    ret.fov = camera.fov;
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
    // カメラを基準の位置・向き・画角へ一瞬でそろえる（球を放つ瞬間の念のための保険。戻りは、ふつうそれまでに終わっている）
    snapToBase() {
      cinema = null;
      mode = 'base';
      hadTarget = false;
      camera.position.copy(basePos);
      look.copy(base);
      camera.fov = C.fov;
      camera.updateProjectionMatrix();
      camera.lookAt(look);
    },
    // 窓（rect：画面上の位置）が、ホームプレートの面の「幅 zoneWidth・下端 zoneBottom」に重なるよう、基準のカメラを決める。
    // 窓の下端の画面位置と、窓の幅から、カメラの距離 d と下向きの角度 θ を求める（ピンホールカメラの式を解く）
    frame(rect) {
      const w = renderer.domElement.clientWidth || window.innerWidth;
      const h = renderer.domElement.clientHeight || window.innerHeight;
      if (!rect || rect.width < 1) return false;
      const F = C.frame;
      const f = (h / 2) / Math.tan(THREE.MathUtils.degToRad(C.fov / 2)); // 焦点距離（px）
      const depth = (f * F.zoneWidth) / rect.width;                     // 窓の幅が zoneWidth に見える奥行き
      const u = ((h / 2 - rect.bottom) * depth) / f;                    // 窓の下端の、光軸からの高さ（m）
      const a = F.height - F.zoneBottom;
      const d2 = depth * depth + u * u - a * a;
      if (d2 <= 0) return false;
      const d = Math.sqrt(d2);
      const theta = Math.atan2(u, depth) - Math.atan2(-a, d);          // 下向きの角度
      basePos.set(0, F.height, d);
      base.set(0, F.height - F.lookAhead * Math.sin(theta), d - F.lookAhead * Math.cos(theta));
      return true;
    },
    // 3×3 の窓（rect：画面上の位置）の 4 隅が、ホームプレートの面のどこに見えているか。球の着地点の対応づけに使う
    zoneQuad(rect) {
      const w = renderer.domElement.clientWidth || window.innerWidth;
      const h = renderer.domElement.clientHeight || window.innerHeight;
      baseCam.aspect = w / h;
      baseCam.updateProjectionMatrix();
      baseCam.position.copy(basePos);
      baseCam.lookAt(base);
      baseCam.updateMatrixWorld(true);
      return {
        bl: planePoint(rect.left, rect.bottom, w, h), br: planePoint(rect.right, rect.bottom, w, h),
        tl: planePoint(rect.left, rect.top, w, h), tr: planePoint(rect.right, rect.top, w, h),
        // 窓座標 (x, y) → 画面の点 → ホームプレートの面の点（遠近も正確に）。4 隅の補間は、これが無いときの代わり
        at: (x, y) => planePoint(
          rect.left + (x / CONFIG.window.cells) * rect.width,
          rect.bottom - (y / CONFIG.window.cells) * rect.height, w, h,
        ),
      };
    },
    // 3D の点が、いまのカメラで画面のどこに見えるか（確認用）
    toScreen(p) {
      const v = new THREE.Vector3(p.x, p.y, p.z).project(camera);
      const w = renderer.domElement.clientWidth;
      const h = renderer.domElement.clientHeight;
      return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
    },
    // 毎フレーム：target（追う球。なければ null）があれば注視点を毎フレーム 10% ずつ寄せる。
    // 追い終わったら、位置・注視点・画角を、決まった時間でなめらかに基準へ戻す
    // now: 今の秒（戻りの時間は、フレームの速さに関係なく実際の経過時間で測る）
    follow(target, dt, now) {
      if (override) { this.applyOverride(); return; }
      if (cinema) {
        mode = 'cinema';
        camera.position.lerp(cinema, C.cinemaMove);
        // 球そのものより少し下を見る（空ばかりにならず、スタンドも映る）
        if (target) look.lerp(new THREE.Vector3(target.x, target.y * C.cinemaLookY, target.z), C.cinemaLook);
        this.fovStep(dt);
        camera.lookAt(look);
        hadTarget = true;
        return;
      }
      // 外野カメラやタイトルの揺れが終わった / 球を追い終わった：基準へ戻り始める
      if (mode === 'cinema' || mode === 'drift' || (mode === 'base' && hadTarget && !target)) startReturn(now);
      hadTarget = Boolean(target);
      const ball = target ? new THREE.Vector3(target.x, target.y, target.z) : null;

      if (mode === 'return') {
        const u = Math.min(1, (now - ret.t0) / CONFIG.timing.cameraReturnSec);
        const e = smoother(u);
        camera.position.lerpVectors(ret.pos, basePos, e);
        if (ball) look.lerp(ball, C.follow); else look.lerpVectors(ret.look, base, e);
        camera.fov = lerp(ret.fov, C.fov, e);
        camera.updateProjectionMatrix();
        camera.lookAt(look);
        if (u >= 1) { mode = 'base'; camera.fov = C.fov; camera.updateProjectionMatrix(); }
        return;
      }

      // 基準：カメラは動かさず、球があればそちらを向く。揺れ：残り時間に合わせて弱まるランダムなずれ
      if (ball) look.lerp(ball, C.follow); else look.copy(base);
      camera.position.copy(basePos);
      if (shake.left > 0) {
        const a = shake.amp * (shake.left / shake.sec);
        camera.position.x += (Math.random() * 2 - 1) * a;
        camera.position.y += (Math.random() * 2 - 1) * a;
        shake.left -= dt;
      }
      this.fovStep(dt);
      camera.lookAt(look);
    },
    // 外野カメラ：位置を渡すと動き始め、null で解除（follow が基準へなめらかに戻す）
    setCinema(pos) {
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
      mode = 'drift';
      camera.position.set(basePos.x + Math.sin(t * d.rate) * d.amp, basePos.y, basePos.z);
      look.copy(base);
      camera.lookAt(look);
    },
  };
}
