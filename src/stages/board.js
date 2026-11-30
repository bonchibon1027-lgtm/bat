// 球場の電光掲示板：ふだんは得点、ホームランのときは「HOME RUN」を点滅させる
import * as THREE from 'three';
import { mat, box, cyl, add, canvasTexture } from './common.js';

const W = 1024;
const H = 400;
const BLINK_SEC = 0.32;
const HOMERUN_SEC = 3.4;

export function buildBoard(root, z) {
  const tex = canvasTexture(W, H, () => {});
  const g = tex.image.getContext('2d');
  let info = { score: 0, text: '' };
  let homerunUntil = -1;
  let lastDrawn = '';

  function frame(color) {
    g.fillStyle = '#0B0F14'; g.fillRect(0, 0, W, H);
    g.strokeStyle = color; g.lineWidth = 8; g.strokeRect(10, 10, W - 20, H - 20);
  }
  function drawScore() {
    frame('#37474F');
    g.textAlign = 'center';
    g.fillStyle = '#9E9E9E'; g.font = 'bold 52px monospace';
    g.fillText('SCORE', W / 2, 90);
    g.fillStyle = '#FFD54A'; g.font = 'bold 190px monospace';
    g.fillText(String(info.score), W / 2, 270);
    g.fillStyle = '#7CFC00'; g.font = 'bold 54px monospace';
    g.fillText(info.text, W / 2, 360);
  }
  function drawHomerun(on) {
    frame(on ? '#FF5252' : '#7A1F1F');
    g.textAlign = 'center';
    g.fillStyle = on ? '#FFD54A' : '#FF5252';
    g.font = 'bold 170px monospace';
    g.fillText('HOME RUN', W / 2, 235);
    g.fillStyle = on ? '#FFFFFF' : '#FFD54A';
    g.font = 'bold 60px monospace';
    g.fillText('★ ★ ★ ★ ★', W / 2, 340);
  }
  function redraw(key, fn) {
    if (key === lastDrawn) return;
    lastDrawn = key;
    fn();
    tex.needsUpdate = true;
  }

  box(root, 46, 20, 2, '#263238', 0, 52, z);
  add(root, new THREE.Mesh(new THREE.PlaneGeometry(42, 16.5), mat('#FFFFFF', { map: tex, emissive: '#FFFFFF', emissiveMap: tex, emissiveIntensity: 0.65 })), 0, 52, z + 1.05);
  cyl(root, 0.8, 0.8, 42, '#455A64', -14, 21, z, 8);
  cyl(root, 0.8, 0.8, 42, '#455A64', 14, 21, z, 8);
  redraw('s0', drawScore);

  return {
    setScore(data) { info = { score: data.score, text: data.text }; },
    homerun(t) { homerunUntil = t + HOMERUN_SEC; },
    update(t) {
      if (t < homerunUntil) {
        const on = Math.floor(t / BLINK_SEC) % 2 === 0;
        redraw(on ? 'h1' : 'h0', () => drawHomerun(on));
      } else {
        redraw(`s${info.score}|${info.text}`, drawScore);
      }
    },
  };
}
