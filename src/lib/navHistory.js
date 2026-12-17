// 폰 뒤로가기 (라운드82) — 현장 화면에서 뒤로가기를 누르면 앱을 나가지 않고
// 이전 화면(장부·이전 단계)으로 돌아간다. 부모님 페르소나 재시뮬레이션에서
// 뒤로가기 한 번에 앱 밖으로 나가던 막힘을 고친다.
export function navSnapshot({ screen, tab, activeId, settingsOpen, newCaseOpen }) {
  return {
    asmNav: true,
    screen: ['home', 'case', 'bids'].includes(screen) ? screen : 'home',
    tab: Number.isFinite(Number(tab)) ? Math.min(6, Math.max(1, Number(tab))) : 1,
    activeId: typeof activeId === 'string' ? activeId : '',
    settingsOpen: settingsOpen === true,
    newCaseOpen: newCaseOpen === true,
  };
}

export function parseNavSnapshot(state) {
  if (!state || state.asmNav !== true) return null;
  return navSnapshot(state);
}
