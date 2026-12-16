// 경쟁사 공개 단가 연구(2026-12-16) 반영용 메타데이터.
// 공개 단가는 마진이 붙은 손님가다. 원가 기본값으로 복사하지 않고,
// 시세 상한·표시·검증에만 쓴다. 원가 역산은 마진 가정을 반드시 함께 적는다.
export const BENCHMARK_AS_OF = '2026-12-16';
export const BENCHMARK_SOURCE = '철거·인테리어 견적 사이트 22곳 공개 정보';
export const CUSTOMER_PRICE_WARNING =
  '타 업체 공개 단가는 손님에게 부르는 값(마진 포함)입니다. 우리 원가칸에 그대로 넣지 마세요.';

export function reverseCostRange(customerLow, customerHigh, marginLow = 0.2, marginHigh = 0.35) {
  const low = Math.round(Number(customerLow) * (1 - marginHigh));
  const high = Math.round(Number(customerHigh) * (1 - marginLow));
  return { low, high, marginLow, marginHigh };
}

// 보양: 시장 청구 20~35만/식(손님가) → 마진 20~35% 역산 원가 약 13~28만.
export const PROTECT_BENCHMARK = {
  customerLow: 20,
  customerHigh: 35,
  ...reverseCostRange(20, 35),
  asOf: BENCHMARK_AS_OF,
  source: BENCHMARK_SOURCE,
};

export function protectRateWarning(rate) {
  const value = Number(rate);
  if (!Number.isFinite(value) || value <= 0) return '';
  if (value < PROTECT_BENCHMARK.low) {
    return `보양 원가 ${value}만원은 시장 청구 ${PROTECT_BENCHMARK.customerLow}~${PROTECT_BENCHMARK.customerHigh}만원(손님가)을 마진 20~35%로 역산한 ${PROTECT_BENCHMARK.low}~${PROTECT_BENCHMARK.high}만원보다 낮습니다. 우리 실제 재료·인건비가 맞는지 확인하세요.`;
  }
  return '';
}

// 공간·업종 계수는 우리 범위확인 DB로 검증한 뒤에만 가격에 쓴다.
// 2026-12-16 검증: 전체철거 10~60평 범위확인 상가 11건 평당 중간값 10.0만,
// 주거 12건 11.2만으로 상가/아파트 1.59배가 재현되지 않았다. 미용·사무실도
// 표본이 1~4건이라 계수 적용 근거가 없다. 그래서 가격에는 곱하지 않고
// 유사사례 매칭·확인 질문의 보조 신호로만 둔다.
export const SPACE_COEFFICIENT_VALIDATION = {
  asOf: BENCHMARK_AS_OF,
  appliedToPrice: false,
  commercialFull: { n: 11, medianPerPyung: 10.0, q1: 7.87, q3: 16.21 },
  residentialFull: { n: 12, medianPerPyung: 11.17, q1: 6.33, q3: 15.33 },
  competitorCommercialRatio: 1.59,
  competitorBeautyOfficeRatio: 1.45,
  reason: '우리 범위확인 사례에서 경쟁사 계수가 재현되지 않아 견적가에 곱하지 않음',
};

export function industryCheckQuestions(text = '') {
  const t = String(text || '');
  if (/식당|카페|음식점|주점|호프|치킨|분식|고기집/.test(t)) {
    return ['주방 덕트·가스·바닥 배수·그리스트랩 중 어디까지 철거하나요?'];
  }
  if (/미용실|헤어|네일|피부관리/.test(t)) {
    return ['샴푸대 배수·온수·전기 용량 중 어디까지 철거하나요?'];
  }
  if (/학원|사무실|오피스/.test(t)) {
    return ['가벽·천장·조명·소방 설비 중 어디까지 철거하나요?'];
  }
  return [];
}

export function quantile(values, p) {
  const sorted = [...values].filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export function distributionStats(values, { minForRange = 8 } = {}) {
  const clean = [...values].filter((v) => Number.isFinite(v) && v > 0);
  if (!clean.length) return null;
  const median = quantile(clean, 0.5);
  const showRange = clean.length >= minForRange;
  return {
    n: clean.length,
    median: Math.round(median * 10) / 10,
    q1: showRange ? Math.round(quantile(clean, 0.25) * 10) / 10 : null,
    q3: showRange ? Math.round(quantile(clean, 0.75) * 10) / 10 : null,
    showRange,
  };
}

// 신호등 상한을 경쟁사 벤치마크로 조이는 안의 시뮬레이션 (2026-12-16, 범위확인 사례).
// 상한을 낮추면 실제 사례가 "비싸다"로 잘못 걸리는 비율이 커져 적용하지 않는다.
// 가격정책 결정 전에는 제안 수준으로만 보고한다.
export const SIGNAL_CEILING_SIMULATION = {
  asOf: BENCHMARK_AS_OF,
  applied: false,
  rows: [
    { label: '상가 전체철거', n: 11, currentHighPerPyung: 16, currentAbovePct: 27.3, candidateHighPerPyung: 15, candidateAbovePct: 36.4 },
    { label: '주거 전체철거', n: 12, currentHighPerPyung: 16, currentAbovePct: 8.3, candidateHighPerPyung: 12, candidateAbovePct: 41.7 },
    { label: '상가 원상복구', n: 29, currentHighPerPyung: 28, currentAbovePct: 17.2, candidateHighPerPyung: 28, candidateAbovePct: 17.2 },
  ],
  reason: '상한을 조이면 실제 사례 오경고가 늘어 현행 유지 제안',
};

// 철거의정석 역추적 공식 검증 (2026-12-16 브라우저 실측, 손님가 기준).
// 공간계수 하나로 전 단가 스케일(매장1.00·사무실0.85·주거0.90·병의원1.25·
// 식당미용1.30·PC방1.50), 기공=max(1,round(평/14))·조공=max(1,round(평/9)),
// 폐기물 대수=기공수×50만, 폐목재40·공과35 고정, 원복 평당3만 추가.
// 우리 범위확인 사례에 그대로 대입하면 MAPE 상가 전체 46.6%(11건)·주거 42.6%(12건)·
// 상가 원복 30.4%(29건, 중앙편향 -29.1%)로 우리 모델(holdout 30.8%)보다 나쁘다.
// 인원·대수 경계 절벽(20→21평 +72~75만)도 있어 공식은 버린다. 응용하는 것은
// 특수설비 확인 질문(라운드44)과 사다리차 35만 수준이 우리 값과 같다는 확인뿐이다.
export const COMPETITOR_FORMULA_VALIDATION = {
  asOf: BENCHMARK_AS_OF,
  applied: false,
  mape: { commercialFull: 46.6, residentialFull: 42.6, commercialRestore: 30.4 },
  cliff: '20→21평 +72~75만원 절벽',
  reason: '우리 DB 대입 오차가 현행 모델보다 크고 절벽이 있어 공식 미적용',
};
