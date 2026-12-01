// 画面に出す人物・機材の切り替え：投手（バッセンではピッチングマシン）と打者
export function createActors({ batter, pitcher, machine }) {
  let visible = true;
  let cage = false;
  const apply = () => {
    batter.group.visible = visible;
    pitcher.group.visible = visible && !cage;
    machine.group.visible = visible && cage;
  };
  apply();
  return {
    setStage(key) { cage = key === 'cage'; apply(); },
    setVisible(v) { visible = v; apply(); },
    pose(phase, progress, dt) { (cage ? machine : pitcher).pose(phase, progress, dt); },
    releaseSec: pitcher.releaseSec,
  };
}
