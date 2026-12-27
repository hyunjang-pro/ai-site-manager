// 식별 질문 한 번에 하나씩 펼치기 (라운드38) — 순서·활성 질문 판정은 여기 한곳.
// 부모님 부담을 줄이려고 미답 질문을 전부 펼치지 않고, 고정 순서의 첫 미답
// 하나만 펼친다. 답한 것은 '답한 것' 목록으로 접히고, 거기서 바꾸기를 누르면
// 그 질문이 다시 활성(openId)이 된다. 시공 토글처럼 한 그룹 안에서 여러 번
// 눌러야 하는 질문은 openId로 붙잡아 두고 '다음으로'로 넘긴다.
export const IDENTIFY_ORDER = [
  'scale', 'scopeCheck', 'coherence', 'sizeUnknown',
  'place', 'scope', 'restoreBaseline', 'restoreGate',
  'waste', 'subsidy', 'duration', 'breaking',
  'wallpaperBase', 'bathroomMethod', 'bathroomInclude', 'bathroomArea', 'kitchenLength', 'floorBase',
  'sharedDemolition', 'sharedKitchenDemolition',
  'floor', 'size',
];

// blocks: [{ id, label, must }] — 지금 화면에 떠 있는(미답이거나 다시 연) 질문들.
// openId가 있으면 그 질문을, 없으면 순서상 첫 질문을 활성으로 고른다.
// 나머지는 제목만 접어 보여줄 remaining으로 돌려준다.
export function pickActiveQuestion(blocks = [], openId = '') {
  const ordered = [...blocks].sort(
    (a, b) => IDENTIFY_ORDER.indexOf(a.id) - IDENTIFY_ORDER.indexOf(b.id),
  );
  const active = ordered.find((b) => b.id === openId) || ordered[0] || null;
  const remaining = ordered.filter((b) => b !== active);
  return { active, remaining, total: ordered.length };
}

// 예상 작업일수 입력 정규화 (라운드217) — 계산·저장은 0~30일로 자르는데
// 화면에는 999·-3이 그대로 보여 표시와 계산이 어긋났다. 입력 단계에서 같은
// 범위로 맞춘다. 빈 값은 미확인('')으로 유지한다.
export function clampExpectedDaysInput(raw) {
  if (raw === '' || raw == null) return '';
  const n = Number(raw);
  if (!Number.isFinite(n)) return '';
  return Math.min(30, Math.max(0, n));
}
