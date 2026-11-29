// 背景の切り替え（5 種類）。各ステージは { root, update(t) } を返す
import { CONFIG } from '../config.js';
import { disposeTree } from './common.js';
import { buildStadium } from './stadium.js';
import { buildCage } from './cage.js';
import { buildRiver } from './river.js';
import { buildPark } from './park.js';
import { buildRooftop } from './rooftop.js';

const BUILDERS = {
  stadium: buildStadium,
  cage: buildCage,
  river: buildRiver,
  park: buildPark,
  rooftop: buildRooftop,
};

export function createStageManager(scene) {
  let current = null;
  let key = null;

  function set(next) {
    if (next === key) return;
    if (current) {
      scene.remove(current.root);
      disposeTree(current.root);
    }
    current = BUILDERS[next](CONFIG.stages[next]);
    scene.add(current.root);
    key = next;
  }

  return {
    set,
    update(t) { if (current && current.update) current.update(t); },
    get key() { return key; },
  };
}
