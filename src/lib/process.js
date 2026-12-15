// 공정 순서 · 기공 · 동시작업 간섭 모델
// 작업일(사람이 나가는 날)과 달력일(굳히기(양생)·담수 대기 포함)을 나눠 보여준다.

export const PROCESSES = [
  { id: 'survey', label: '사전 확인', role: '사장님', space: '전체' },
  { id: 'protect', label: '보양·차단', role: '철거공+보조', space: '전체' },
  { id: 'demolition', label: '철거', role: '철거공+보조', space: '전체' },
  { id: 'waste_out', label: '폐기물 분리·반출', role: '보조', space: '동선' },
  { id: 'plumbing_rough', label: '설비 배관', role: '설비공', space: '욕실·주방' },
  { id: 'electric_rough', label: '전기 배선', role: '전기공', space: '전체' },
  { id: 'waterproof', label: '방수', role: '방수공', space: '욕실', cureDays: 2, cureLabel: '담수 48시간 — 이틀은 타일을 붙일 수 없습니다' },
  { id: 'plaster', label: '미장', role: '미장공', space: '바닥', cureDays: 2, cureLabel: '미장 굳히기(양생) — 마르기 전 타일·바닥·도배 불가' },
  { id: 'carpentry', label: '목공', role: '목수', space: '방·거실' },
  { id: 'window', label: '창호', role: '창호공', space: '벽' },
  { id: 'tile', label: '타일', role: '타일공+보조', space: '욕실·주방' },
  { id: 'film_paint', label: '필름·도장', role: '필름공·페인트공', space: '방·거실' },
  { id: 'wallpaper', label: '도배', role: '도배공+보조', space: '방·거실' },
  { id: 'floor', label: '바닥(장판·마루)', role: '장판공', space: '방·거실' },
  { id: 'kitchen', label: '주방 가구', role: '주방 설치공', space: '주방' },
  { id: 'fixture', label: '도기·조명·마감', role: '설비공·전기공', space: '욕실·전체' },
  { id: 'clean', label: '마무리 청소·검수', role: '청소 인원', space: '전체' },
];

const ORDER = PROCESSES.map((p) => p.id);

// 같이 하면 안 되는 쌍 (같은 날·같은 공간)
export const FORBIDDEN_PAIRS = [
  ['waterproof', 'tile', '방수 담수 중에는 타일을 붙일 수 없습니다'],
  ['plaster', 'tile', '미장이 마르기 전 타일 불가'],
  ['plaster', 'floor', '미장이 마르기 전 바닥 불가'],
  ['plaster', 'wallpaper', '미장 습기 때문에 도배 불가'],
  ['demolition', 'wallpaper', '철거 먼지와 마감 도배는 같이 못 합니다'],
  ['demolition', 'floor', '철거와 바닥 마감 병행 불가'],
  ['demolition', 'kitchen', '철거와 주방 가구 설치 병행 불가'],
  ['plumbing_rough', 'waterproof', '방수 뒤 배관은 방수를 깨야 합니다 — 배관이 먼저'],
  ['tile', 'kitchen', '주방벽 타일 전 가구 설치 불가'],
];
export const CAUTION_PAIRS = [
  ['electric_rough', 'carpentry', '천장 골조 뒤 배선은 흔하지만, 마감 뒤 배선은 뜯어야 합니다'],
  ['wallpaper', 'floor', '도배와 바닥을 같은 날 하면 서로 밟고 묻습니다 — 방을 나눠 하세요'],
  ['carpentry', 'wallpaper', '목공 먼지가 도배에 묻습니다'],
  ['carpentry', 'film_paint', '목공 먼지가 필름·도장에 묻습니다'],
  ['tile', 'fixture', '같은 욕실에서 타일공과 설비공이 겹칩니다'],
  ['waste_out', 'kitchen', '폐기물 반출 동선과 자재 양중이 겹칩니다'],
];

export const SPACE_CAPS = { '욕실': 2, '주방': 3, '방·거실': 4, '전체': 6, '동선': 3, '바닥': 3, '벽': 2, '욕실·주방': 2, '욕실·전체': 3 };

const TRADE_PROCESSES = {
  demolition: ['survey', 'protect', 'demolition', 'waste_out', 'clean'],
  bathroom: ['protect', 'demolition', 'plumbing_rough', 'waterproof', 'tile', 'fixture', 'clean'],
  tilewaterproof: ['demolition', 'waterproof', 'tile', 'clean'],
  wallpaper: ['protect', 'wallpaper', 'floor', 'clean'],
  kitchen: ['protect', 'demolition', 'tile', 'kitchen', 'fixture', 'clean'],
  plaster: ['demolition', 'plaster', 'clean'],
  carpentry: ['carpentry', 'film_paint', 'clean'],
  electric: ['electric_rough', 'fixture'],
  plumbing: ['plumbing_rough', 'fixture'],
  film: ['film_paint', 'clean'],
  window: ['demolition', 'window', 'clean'],
  repair: ['demolition', 'film_paint', 'clean'],
  waste: ['waste_out'],
  labor: ['demolition'],
  groundwork: ['survey', 'demolition', 'plaster', 'clean'],
};
const SCOPE_PROCESS = {
  demolition: 'demolition', bathroom: 'tile', kitchen: 'kitchen', wallpaper: 'wallpaper', floor: 'floor',
  paint: 'film_paint', entrance: 'carpentry', plaster: 'plaster', carpentry: 'carpentry',
  electric: 'electric_rough', plumbing: 'plumbing_rough', film: 'film_paint', window: 'window', groundwork: 'plaster',
};

export function processPlan(c, calc) {
  const trade = calc?.trade || c?.trade || 'custom';
  let ids = TRADE_PROCESSES[trade] ? [...TRADE_PROCESSES[trade]] : ['survey', 'demolition', 'clean'];
  if (trade === 'combined') {
    const scopes = Array.isArray(c?.subScopes) && c.subScopes.length ? c.subScopes : ['bathroom', 'kitchen', 'wallpaper', 'floor', 'carpentry', 'electric', 'plumbing'];
    const set = new Set(['survey', 'protect', 'demolition', 'waste_out', 'clean']);
    scopes.forEach((s) => { if (SCOPE_PROCESS[s]) set.add(SCOPE_PROCESS[s]); });
    if (scopes.includes('bathroom')) { set.add('plumbing_rough'); set.add('waterproof'); set.add('fixture'); }
    if (scopes.includes('kitchen')) set.add('fixture');
    ids = ORDER.filter((id) => set.has(id));
  }
  // 석면 의심이면 철거 전 확인 게이트
  const asbestosGate = /석면|텍스|슬레이트|밤라이트/.test(`${c?.notes || ''} ${c?.rawInput || ''} ${c?.title || ''}`) || c?.asbestos?.ceiling === 'tex' || (Number(c?.asbestos?.builtYear) > 0 && Number(c.asbestos.builtYear) <= 2000);
  const steps = ids.map((id) => PROCESSES.find((p) => p.id === id)).filter(Boolean);
  const cureDays = steps.reduce((s, p) => s + (p.cureDays || 0), 0);
  const workDays = Math.max(1, Math.round(Number(calc?.workDays) || steps.length));
  const calendarDays = workDays + cureDays;
  const warnings = [];
  if (asbestosGate && ids.includes('demolition')) warnings.push('석면 의심 자재가 있으면 뜯기 전에 확인·신고부터 하세요. 확인 전 철거 금지.');
  // 같은 날 병행 제안 검사: 사용자가 고른 병행 쌍(c.parallelPairs)이 있으면 간섭 판정
  const pairs = Array.isArray(c?.parallelPairs) ? c.parallelPairs : [];
  pairs.forEach(([a, b]) => {
    const f = FORBIDDEN_PAIRS.find(([x, y]) => (x === a && y === b) || (x === b && y === a));
    const ca = CAUTION_PAIRS.find(([x, y]) => (x === a && y === b) || (x === b && y === a));
    if (f) warnings.push(`같이 하면 안 됩니다: ${f[2]}`);
    else if (ca) warnings.push(`주의: ${ca[2]}`);
  });
  return { steps, workDays, cureDays, calendarDays, warnings, asbestosGate };
}

export function checkParallel(a, b) {
  const f = FORBIDDEN_PAIRS.find(([x, y]) => (x === a && y === b) || (x === b && y === a));
  if (f) return { level: 'forbidden', message: f[2] };
  const ca = CAUTION_PAIRS.find(([x, y]) => (x === a && y === b) || (x === b && y === a));
  if (ca) return { level: 'caution', message: ca[2] };
  return { level: 'ok', message: '다른 공간이면 같이 해도 됩니다' };
}

export function spaceWarning(space, people) {
  const cap = SPACE_CAPS[space];
  if (cap && people > cap) return `${space}에 ${people}명은 겹칩니다 (권장 ${cap}명 이하) — 순서를 나눠 투입하세요.`;
  return '';
}
