import { jerseyTexture } from './humanoid.js';

// 人体モデルの色を、キャラごとに塗り替える（ストーリーの打者・投手）。元の色で「どの部位か」を見分ける
const hex = (m) => `#${m.color.getHexString().toUpperCase()}`;
const up = (c) => (c ? c.toUpperCase() : null);

// root: モデル全体 / head: 頭のグループ（ヘルメット・帽子を見分けるため）/ base: 元の色 { jersey, socks, skin, pants, helmet または cap }
// number：背番号（胴のユニフォームの絵を描き直すときに使う）
export function createRecolor(root, head, base, number = '') {
  const roles = { jersey: [], helmet: [], skin: [], pants: [] };
  const inHead = new Set();
  head.traverse((o) => inHead.add(o));
  const seen = new Set();
  let torso = null; // 胴（ユニフォームの絵を貼った材質）
  root.traverse((o) => {
    const m = o.material;
    if (!o.isMesh || !m || !m.color || seen.has(m)) return;
    seen.add(m);
    if (m.map && m.map.image && m.map.image.width === 512 && !torso) { torso = { m, orig: m.map }; return; }
    const h = hex(m);
    const cap = up(base.helmet ?? base.cap);
    let role = null;
    if (inHead.has(o) && h === cap) role = 'helmet';
    else if (h === up(base.jersey) || h === up(base.socks)) role = 'jersey';
    else if (h === up(base.skin)) role = 'skin';
    else if (h === up(base.pants)) role = 'pants';
    if (role) roles[role].push({ m, orig: m.color.clone() });
  });
  return {
    // colors: { jersey, helmet, skin }（なければ元の色）
    apply(colors = {}) {
      Object.entries(roles).forEach(([role, list]) => list.forEach(({ m, orig }) => {
        if (colors[role]) m.color.set(colors[role]);
        else m.color.copy(orig);
      }));
      // 胴は絵（地の色・文字・背番号）なので、ユニの色で描き直す
      if (torso) {
        const old = torso.m.map;
        torso.m.map = colors.jersey ? jerseyTexture({ ...base, jersey: colors.jersey }, number) : torso.orig;
        if (old !== torso.orig && old !== torso.m.map) old.dispose();
        torso.m.needsUpdate = true;
      }
    },
  };
}
