// 폐기물 종류별 분리 계산기 (P0-1)
// 2026.1.1 적용 한국건설자원협회 고시 종류별 중간처리단가 (원/톤, VAT·수집운반비 별도)
export const WASTE_UNIT_PRICE = {
  concrete: { label: '폐콘크리트', price: 31142, note: '이물질 없는 순수 콘크리트' },
  construction: { label: '건설폐재류', price: 49571, note: '폐콘크리트·폐벽돌·폐기와·폐토사' },
  mixed: { label: '혼합건설폐기물', price: 72721, note: '건설폐재류 + 가연성 5% 이하' },
  nonflammable: { label: '기타 혼합(불연성)', price: 188715, note: '폐유리·폐타일·폐자기' },
  boardMixed: { label: '폐보드·판넬 혼합', price: 192887, note: '폐보드류·폐판넬 + 가연성 5% 이하' },
  asbestos: { label: '폐석면', price: 645000, note: '지정폐기물 — 별도 등록업체' },
};

// 폐기물 차량 1탭 선택 — 숨고 '생활폐기물 한차'는 1톤 1차가 기본이다(2.5톤 아님).
export const WASTE_VEHICLES = [
  { id: 'half', label: '반차(0.5톤)', short: '반차', tons: 0.5, rateKey: 'truckHalf', rate: 26, note: '짐이 적을 때 · 1톤차의 60% 수준' },
  { id: 'ton1', label: '1톤 1차', short: '1톤', tons: 1, rateKey: 'truck1', rate: 42.5, note: '생활폐기물 한 차 기본 (차량 실비 40~55만)' },
  { id: 'ton25', label: '2.5톤', short: '2.5톤', tons: 2.5, rateKey: 'truck25', rate: 75, note: '상가·공장 철거 한 차, "2.5톤" 명시' },
];

// 현장에 저장된 차량 선택 → 없으면 규모(톤)에서 추론. 기본값은 1톤 1차.
export function wasteVehicle(c) {
  const explicit = c?.waste?.vehicle || c?.wasteVehicle;
  const found = WASTE_VEHICLES.find((v) => v.id === explicit);
  if (found) return found;
  const tons = c?.sizeUnit === '톤' ? Math.max(0, parseFloat(c?.sizeValue) || 0) : 0;
  if (tons > 0) return tons <= 0.7 ? WASTE_VEHICLES[0] : tons <= 1.5 ? WASTE_VEHICLES[1] : WASTE_VEHICLES[2];
  return WASTE_VEHICLES[1];
}

// P0 핫픽스: 차량 대수 단일 공식 — 정격 적재량(1톤차 1톤·2.5톤차 2.5톤) 기준.
// 예전 답사·발주·문서는 톤수/1.2·/3.2로 정격 초과 적재를 전제해 엔진(/2.5)과
// 대수가 달랐다(6톤: 발주 2대 vs 견적 3대). 단가는 동결하고 공식·표시만 통일한다.
export function wasteVehicleCount(tons, capacityTons) {
  const t = Math.max(0, Number(tons) || 0);
  const cap = Math.max(0.1, Number(capacityTons) || 1);
  return Math.max(1, Math.ceil(t / cap));
}

// 폐기물 단독 운용 마진 — 차량 실비를 그대로 받는 일이라 일반 시공 마진을 얹지 않는다.
// (pricing.js가 같은 값을 쓴다: 반차 33 · 1톤 53 · 2.5톤 90)
export const WASTE_QUOTE_MARGIN = 13;

// 차량 실비 → 손님 청구가 (만원). 안내 문구에서 "1톤이면 53만, 2.5톤이면 90만"처럼 보여 준다.
export function wasteQuoteMan(rates, id) {
  const v = WASTE_VEHICLES.find((x) => x.id === id) || WASTE_VEHICLES[1];
  const cost = Number(rates?.waste?.[v.rateKey]) || v.rate;
  const ticket = Number(rates?.waste?.ticket) || 3;
  // pricing.js와 같은 순서로 반올림한다 (차량 실비 42.5 → 43만, + 올바로 3만 → 46만 ÷ 0.87)
  return Math.round((Math.round(cost) + Math.round(ticket)) / (1 - WASTE_QUOTE_MARGIN / 100));
}

export const WASTE_SCOPES = [
  { id: 'floor', label: '바닥 마루·장판', material: 'mixed', kgPerSqm: 10, defaultArea: 60 },
  { id: 'tile', label: '욕실 타일', material: 'nonflammable', kgPerSqm: 22, defaultArea: 12 },
  { id: 'ceiling', label: '천장 텍스', material: 'boardMixed', kgPerSqm: 8, defaultArea: 55 },
  { id: 'wall', label: '경량벽체', material: 'boardMixed', kgPerSqm: 12, defaultArea: 20 },
  { id: 'masonry', label: '조적·콘크리트', material: 'concrete', kgPerSqm: 170, defaultArea: 4 },
  { id: 'kitchen', label: '주방 가구', material: 'mixed', kgPerSqm: 30, defaultArea: 4 },
  { id: 'fixture', label: '위생도기·수전', material: 'nonflammable', kgPerSqm: 0, defaultArea: 0, perSet: 50, sets: 2 },
];

export function emptyWasteScopes() {
  const out = {};
  WASTE_SCOPES.forEach((s) => {
    out[s.id] = { on: false, area: s.defaultArea };
  });
  return out;
}

export function computeWaste(waste = {}, c = null) {
  const scopes = { ...emptyWasteScopes(), ...(waste.scopes || {}) };
  const byMaterial = {};
  let totalKg = 0;

  WASTE_SCOPES.forEach((s) => {
    const row = scopes[s.id];
    if (!row || !row.on) return;
    const area = Math.min(3300, Math.max(0, parseFloat(row.area) || 0)); // 라운드276: 1000평 상한 — 999999㎡가 9,999톤이 됐다
    let kg = area * s.kgPerSqm;
    if (s.perSet) kg = Math.min(100, Math.max(0, parseFloat(row.sets) || s.sets || 0)) * s.perSet; // 라운드276 세트 수 상한
    if (kg <= 0) return;
    totalKg += kg;
    byMaterial[s.material] = (byMaterial[s.material] || 0) + kg;
  });

  // 폐기물 단독 현장은 고른 차량(반차·1톤·2.5톤)을 그대로 기본값으로 쓴다 — 0톤으로 보이지 않게.
  const directTons =
    c && c.sizeUnit === '톤'
      ? c.trade === 'waste'
        ? wasteVehicle(c).tons
        : Math.min(500, Math.max(0, parseFloat(c.sizeValue) || 0)) // 라운드276 톤수 상한
      : 0;
  if (directTons > 0 && totalKg <= 0) {
    totalKg = directTons * 1000;
    byMaterial.mixed = (byMaterial.mixed || 0) + totalKg;
  }

  const totalTons = +(totalKg / 1000).toFixed(2);
  let separatedWon = 0;
  Object.entries(byMaterial).forEach(([mat, kg]) => {
    separatedWon += (kg / 1000) * (WASTE_UNIT_PRICE[mat]?.price || 0);
  });

  // 섞으면: 전체가 '들어 있는 성상 중 가장 비싼' 혼합 단가로 청구된다.
  // 예전에는 보드가 없으면 무조건 혼합건설폐기물(72,721원/톤) 단가를 써서,
  // 타일·유리(불연성 188,715원/톤)만 있는 현장은 섞는 게 더 싸게 나오는 역전이 생겼다.
  const hasBoard = (byMaterial.boardMixed || 0) > 0;
  const dearestPresent = Object.keys(byMaterial).reduce(
    (max, mat) => Math.max(max, WASTE_UNIT_PRICE[mat]?.price || 0),
    0
  );
  const mixedUnit = Math.max(WASTE_UNIT_PRICE.mixed.price, dearestPresent);
  // totalTons는 소수 둘째 자리로 반올림된 표시용 값이라, 금액 계산에 쓰면
  // 364kg 같은 케이스에서 섞은 쪽이 나눈 쪽보다 싸게 나오는 역전이 남는다.
  const mixedWon = Math.round((totalKg / 1000) * mixedUnit);
  separatedWon = Math.round(separatedWon);
  const diffWon = Math.max(0, mixedWon - separatedWon);
  const multiplier = separatedWon > 0 ? +(mixedWon / separatedWon).toFixed(1) : 1;

  const vehicleOneTon = wasteVehicleCount(totalTons, 1);
  const vehicleTwoHalf = wasteVehicleCount(totalTons, 2.5);

  const warnings = [];
  if (totalTons >= 5) warnings.push(`예상 ${totalTons}톤 — 5톤 이상이면 착공일까지 건설폐기물 처리계획서를 시·군·구에 신고해야 합니다.`);
  if (hasBoard && mixedWon > separatedWon) warnings.push('석고보드·판넬이 섞이면 그 마대 전체가 폐보드·판넬 혼합 단가로 청구됩니다.');

  return {
    byMaterial,
    totalTons,
    mixedUnit,
    hasBoard,
    separatedWon,
    mixedWon,
    diffWon,
    multiplier,
    separatedMan: Math.round(separatedWon / 10000),
    mixedMan: Math.round(mixedWon / 10000),
    vehicles: [
      { type: '1톤 카고', count: vehicleOneTon, min: 40, max: 45 },
      { type: '2.5톤 카고', count: vehicleTwoHalf, min: 70, max: 80 },
    ],
    warnings,
    separatedByScope: Object.entries(byMaterial).map(([mat, kg]) => ({
      material: mat,
      label: WASTE_UNIT_PRICE[mat]?.label || mat,
      price: WASTE_UNIT_PRICE[mat]?.price || 0,
      tons: +(kg / 1000).toFixed(2),
      cost: Math.round((kg / 1000) * (WASTE_UNIT_PRICE[mat]?.price || 0)),
    })),
  };
}

// 견적에 넣을 "차량 기준 현장 실비" (만원) — 1톤차 중간값과 2.5톤차 중간값 중 저렴한 쪽
export function vehicleRealCost(waste = {}, compute = null, rates = null) {
  const w = compute || computeWaste(waste);
  const oneTonUnit = Number(rates?.waste?.truck1) || 42.5;
  const twoHalfUnit = Number(rates?.waste?.truck25) || 75;
  const oneTon = w.vehicles[0].count * oneTonUnit;
  const twoHalf = w.vehicles[1].count * twoHalfUnit;
  const best = Math.min(oneTon, twoHalf);
  return {
    oneTon: Math.round(oneTon),
    twoHalf: Math.round(twoHalf),
    best: Math.round(best),
    mode: oneTon <= twoHalf ? 'oneTon' : 'twoHalf',
  };
}

// ── 성상 모델 (라운드29): 범위별 성상 구성비 × kg/㎡ 로 톤수를 만든다 ──
// 기존 tonsPerPyung 계수(마감0.09/뜯기0.14/원복0.17/구조0.8)를 성상 합으로
// 재현하도록 동시 재보정했다 — 단가만 올리면 MAPE가 붕괴하므로(원인분석)
// 톤수·차량·단가를 한 묶음으로 검증한다. 부피 계수(bulkFactor>1)는 차량 경계
// 평수에서 대수를 늘려 백테스트 MAPE를 30.2→30.4로 악화시켜 기각했고,
// 집기만(부피 큰 가구)만 1.1을 유지한다. 성상별 처리단가 가중평균은 내부 참고값.
export const WASTE_COMPOSITION = {
  // 비율 = 바닥면적 대비 해당 성상 면적비
  fixture: { floor: 0.3, wall: 0.25, kitchen: 0.3, bulkFactor: 1.1 },
  finish: { floor: 1.0, ceiling: 0.8, wall: 0.6, kitchen: 0.12, bulkFactor: 1.0 },
  strip: { floor: 1.0, ceiling: 1.0, wall: 0.8, kitchen: 0.15, tile: 0.15, masonry: 0.04, bulkFactor: 1.0 },
  restore: { floor: 1.0, ceiling: 1.0, wall: 1.0, kitchen: 0.2, tile: 0.2, masonry: 0.065, bulkFactor: 1.0 },
  structural: { floor: 1.0, ceiling: 1.0, wall: 1.0, kitchen: 0.27, masonry: 1.2, bulkFactor: 1.0 },
};
const SQM_PER_PYUNG = 3.3058;
export function compositionWaste(scopeKind, pyung) {
  const profile = WASTE_COMPOSITION[scopeKind] || WASTE_COMPOSITION.restore;
  const area = Math.max(0, Number(pyung) || 0) * SQM_PER_PYUNG;
  const byMaterial = {};
  let kg = 0;
  for (const s of WASTE_SCOPES) {
    const ratio = profile[s.id];
    if (!ratio || !s.kgPerSqm) continue;
    const part = area * ratio * s.kgPerSqm;
    kg += part;
    byMaterial[s.material] = (byMaterial[s.material] || 0) + part;
  }
  const tons = kg / 1000;
  return {
    tons: +tons.toFixed(1),
    tonsRaw: tons,
    bulkTons: +tons.toFixed(1) * (profile.bulkFactor || 1),
    bulkFactor: profile.bulkFactor || 1,
    byMaterial,
    // 성상별 처리단가 가중평균 (원/톤) — 내부 참고값, 손님 문서 비노출
    disposalWonPerTon: kg > 0
      ? Math.round(Object.entries(byMaterial).reduce((sum, [m, v]) => sum + v * (WASTE_UNIT_PRICE[m]?.price || 0), 0) / kg)
      : 0,
  };
}
