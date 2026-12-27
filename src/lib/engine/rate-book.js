// 품목 단가표 (SSOT) — 만원 단위. 줄마다 네 축(자재·인건비·장비·폐기물)으로 나뉜다.
// ─────────────────────────────────────────────────────────────
// 예전에는 '욕실 타일 60만/칸'처럼 뭉친 값이 자재·노무·폐기물 어디에도 속하지 않은 채
// 코드 여기저기서 더해졌다. 이제는 뭉친 값도 **축별로 쪼개서** 적는다.
//  · m = 자재, l = 인건비, e = 장비, w = 폐기물
//  · 쪼갠 합은 예전 뭉친 값과 같다 (금액이 바뀌지 않는다)
//  · 인건비는 '일당 × 작업일수'로 계산하므로, 여기서는 하루 처리량(perDay)을 적는다
import { ratesOf, getRate } from '../rates.js';

const line = (m = 0, l = 0, e = 0, w = 0) => ({ m, l, e, w });
const total = (x) => (x.m || 0) + (x.l || 0) + (x.e || 0) + (x.w || 0);

export const RATE_BOOK = {
  // ── 철거 ──
  demolition: {
    perManDayPyung: { restore: 5, finish: 8, strip: 6, structural: 1.5, fixture: 10 }, // 보정 v2: DB crew 기준 5평/인·일
    perManDayPyungV1: { restore: 3.5, finish: 8, strip: 4.5, structural: 1.5 },
    tonsPerPyung: { restore: 0.17, finish: 0.09, strip: 0.14, structural: 0.8, fixture: 0.05 }, // 보정 v2
    tonsPerPyungV1: { restore: 0.2, finish: 0.1, strip: 0.26, structural: 0.8 },
    crew: { helperMinPyung: 12 },
    // 원복 인건비 하한 — 실공사 14건 백테스트로 기본 8만/평(편향 +32.7→+7.9%).
    // 안동·경북 상가 시세(18~28만/평)를 방어하려면 현장에서 토글로 11만을 켠다(기본값 아님).
    // 보정 v3 평수 구간 계수 (라운드9 추정, 라운드10 연속 보간) — 기간 답이 있는 전체철거만.
    // DB 102건 실제/예측 비율 중앙값을 구간 표본수/(표본수+15)로 1.0 쪽 축소 추정한 값.
    // 라운드9의 계단식(≤35평 1.133 → ≤60평 0.930)은 35→36평에서 고객가가 68만 떨어지는
    // 절벽을 만들었다(교차검수 r9 P1). 계수 자체는 그대로 두고, 구간 대표 평수(앵커) 사이를
    // 로그 선형으로 이어 절벽을 없앤다. 앵커는 DB 평수 뭉침(10·20·30·40평대)에 맞췄다.
    // 기간 구간 계수·기간×평수 계수는 holdout에서 더 나빠 적용하지 않았다 (accuracy-r9.md).
    // 라운드13 번들A (accuracy-r13): 구간계수 축소 k15→k25 + 30평 정점 평활 0.5→1.0
    // (30평 앵커 = 이웃 20·38평 앵커의 기하평균). fold 재추정 holdout MAPE -0.27.
    segmentFactorAnchors: [
      { pyung: 10, factor: 1.07 },
      { pyung: 20, factor: 1.077 },
      { pyung: 30, factor: 1.007 },
      { pyung: 38, factor: 0.942 },
      { pyung: 70, factor: 0.98 },
    ],
    // 며칠형(3일+) 기간 계수 (라운드11) — 기간 답이 있는 전체철거 중 며칠형 29건은
    // 구간 계수 적용 뒤에도 실제/예측 중앙값 1.254로 체계적으로 싸게 나왔다(편향 −20%대).
    // 표본수/(표본수+30) 축소한 1.118만 상향 적용한다. fold마다 재추정한 교차검증에서
    // holdout MAPE·며칠형 편향이 함께 개선됐다(accuracy-r11.md).
    multiDayFactor: 1.118,
    // 예상 일수 4일+ 추가 계수 (라운드13) — 며칠형 안에서도 4일+만 체계적으로 싸게 나왔다.
    // 축소(k20) 후 1.078. 예상 일수를 숫자로 답한 경우에만, 며칠형 계수 위에 얹는다.
    fourDayFactor: 1.078,
    // 며칠형 기울기 하한 (라운드11) — 단조 하한만으로는 31~44평이 같은 금액으로 평평했다.
    // 며칠형은 1평 작은 집 가격의 +0.5%를 하한으로 둬 평수가 늘면 금액도 조금씩 는다.
    // 하루·이틀형에 같은 기울기를 주면 holdout이 나빠져 며칠형에만 적용한다.
    multiDaySlope: 0.0025, // 라운드13: 며칠형 기울기 0.5%→0.25%/평 (하루·이틀형과 통일)
    // 가격 점프 캡 + 완만한 기울기 (라운드12) — 인원 상한·차량 대수 계단이 한 평에 겹치면
    // 이틀형 18→19평이 174→258만(+48%)으로 뛰었다. 1평 작은 집 가격의 +15%를 상한으로 둬
    // 계단을 몇 평에 나눠 반영한다(원가 방어 하한·최소 고객가가 상한보다 우선).
    // 하루·이틀형 평탄 구간은 2평마다 최소 +1만 기울기로 푼다(+0.5%/평은 holdout 악화).
    // fold 재추정 holdout: MAPE 31.0→30.8%, 이틀형 편향 +12.8→+2.1% (accuracy-r12.md).
    jumpCapRate: 0.15,
    gentleSlopeEveryPyung: 2,
    // 원복 설비 많은 업종(음식·주점·미용) 계수 (라운드10) — 주방·덕트·배관·그리스트랩
    // 철거가 붙어 같은 평수 사무실·학원보다 비싸다. DB 원복 10건 중 해당 5건의
    // 실제/예측 중앙값 1.29를 n/(n+3)으로 축소한 1.17만, 상향만 적용한다.
    // LOO MAPE 63.8→61.7%, 추가 B등급 4건 36.8→34.8% (accuracy-r10.md).
    // 반대쪽(사무실 등 하향 0.64)은 부분 범위 제목이 섞여 있어 적용하지 않았다.
    restoreTradeFactor: 1.17,
    restoreTradePattern: /식당|음식점|고깃집|술집|호프|주점|와인|미용실|헤어|바버|횟집|분식|치킨|피자|베이커리|제과|정육|수산물|주방.*원상복구/,
    restoreLaborPerPyung: 8,
    restoreDefenseLaborPerPyung: 11,
    restoreScope: /원상복구|원복/, // '전체 철거·철거 공사'는 원복 증거가 아니다 (보정 v2)
    consumables: { min: 5, max: 10, perPyung: 0.53, axis: line(0, 0, 1, 0) },
  },
  // ── 도배·바닥 ──
  wallpaper: {
    roll: { paper: line(2.0), silk: line(4.5) }, // 합지 롤 2.0만 — 공급가 역산 1.5~2.3만 (실크와 같은 4.2만은 과대)
    floor: { t18: line(1.1), t22: line(1.5), t45: line(2.6), t50: line(3.2), deco: line(2.4), hard: line(3.4) }, // t50 잠정(라운드51)
    wallPyungPerPyung: 2.3,
    lossRate: 1.15,
    subMaterial: { min: 8, max: 14, perPyung: 0.42, axis: line(1) },
  },
  // ── 욕실 ──
  bathroom: {
    tile: line(35), // 타일 자재만 — 시공 노무는 타일공 줄 하나로만 센다(이중 계산 제거)
    tileStrip: line(0, 45),
    fixture: line(50),
    waterproof: line(12, 8),
    demolition: line(0, 80),
    waste: line(0, 0, 0, 0), // 올철거 '철거 및 폐기' 80만에 폐기 포함 — 별도 폐기 줄 중복 제거
    overlayWaste: line(0, 0, 0, 5),
    tileOnlyWaste: line(0, 0, 0, 12),
    ubrExtra: line(0, 90),
    demoOnly: line(0, 52),
    demoOnlyWaste: line(0, 0, 0, 24),
    laborDays: 2, // 타일공 2일 (DB crew: 1칸 2일) — 예전 3일은 과대
    tileOnlyLaborDays: 2,
    // 면적 적산 (정확도 4단계) — 칸당 단가 자체는 바꾸지 않고, 한 칸 면적을
    // 알 때만 면적 비례 구조를 얹는다. 표준 면적 4.5㎡(보통 욕실 한 칸)에서
    // 모든 계수가 1이라 현행 칸당 금액과 일치하고, 면적 미입력도 계수 1이다
    // (폴백 동일성). 요약 문구의 1.8평(5.94㎡)은 큰 욕실 쪽이라 표준으로
    // 쓰면 보통 욕실(4~5㎡) 입력 때마다 체계적으로 인하돼 replay 과소
    // 편향(욕실 bias중앙 −32.5%, 1칸 가정)을 악화시키는 방향이라 쓰지 않았다.
    // 곡선: 타일·타일공은 벽 면적이 둘레(√면적)에 비례해 완만하게,
    // 방수는 바닥 비중이 커 면적에 가깝게, 철거·폐기물은 그 중간.
    // 도기(양변기·세면대)는 칸당 고정이라 면적과 무관하다.
    // linearShare = 계수 중 면적비(r)에 비례하는 몫, 나머지는 √r 비례.
    area: {
      standardSqm: 4.5,
      minRatio: 0.4, // 오입력(999㎡ 등)이 금액을 폭발시키지 않게 비율 상·하한
      maxRatio: 2.5,
      linearShare: { tile: 0.35, waterproof: 0.7, demolition: 0.5, waste: 0.7 },
    },
  },
  // ── 주방 ──
  kitchen: {
    sinkPerM: line(60),
    topPerM: line(16),
    waste: line(0, 0, 0, 45),
    counterWaste: line(0, 0, 0, 10),
    demoOnly: line(0, 30),
    demoOnlyWaste: line(0, 0, 0, 28),
    laborDays: 0.5, // 싱크대+상판은 도급 매입(설치 포함) — 자체 노무는 철거·설비 보조 0.5일만
    passThroughMargin: 10, // 도급 매입액에는 일반 마진 대신 통과·관리 마진 10%만
  },
  // ── 타일·방수 (면적) ──
  tile: {
    materialPer: line(3.2),
    installPer: line(0, 4.5),
    waterproofPer: line(2.2, 1.2),
    demolitionPer: line(0, 2.2),
    wastePer: line(0, 0, 0, 1.2),
    minimum: 45,
  },
  // ── 창호 ──
  window: {
    matPerSqm: line(24),
    removal: line(0, 8),
    waste: line(0, 0, 0, 15),
    perDay: 8,
    minimum: 35,
  },
  // ── 수선·도장 ──
  repair: {
    perSpotLabor: line(0, 12),
    materialPer: line(5),
    paint: { water: 0.37, elastic: 0.55, repellent: 1.2 }, // 만원/㎡ (자재+인건비)
    paintMaterialShare: 0.4,
    mosquitoEach: line(3.5),
    middleDoorSet: line(45),
    minimum: 15,
  },
  // ── 미장 ──
  plaster: {
    mortarPerSqm: line(0, 2.8),
    materialPer: line(0.8),
    heatingPer: line(2.5),
    perDay: 16,
    minimum: 30,
  },
  // ── 목공 ──
  carpentry: {
    matPerM: line(4),
    perDay: 6,
    minimum: 25,
  },
  // ── 가벽(경량벽체) ──
  partition: {
    wallPerM: line(3.2),
    doorEach: line(16),
    perDayM: 4,
    doorDays: 0.34,
    minDays: 2,
    waste: { base: 11, perM: 0.5 },
    consum: line(0, 0, 5),
    height: 2.4,
  },
  // ── 전기·조명 ──
  electric: {
    trip: line(0, 15),
    matPerPoint: line(3.2),
    perDay: 6,
    lightingPerDay: 10,
    minimum: 25,
  },
  // ── 설비·배관 ──
  plumbing: {
    trip: line(0, 15),
    matPerPoint: line(4.2),
    perDay: 3.5,
    minimum: 30,
  },
  // ── 필름 ──
  film: {
    matPerSqm: line(0.9), // 필름 자재만 — ㎡당 자재+시공 시세 1.8~2.5만과 맞춘다
    perDay: 12, // 라운드51: 주석 실견적 10~14㎡/일과 정합 (기존 20은 과대 생산성)
    minimum: 25,
    doorSqm: 3.6,
  },
  // ── 기초·토목 ──
  groundwork: {
    perSqm: line(0, 2.7, 1.125, 0), // 4.5만/㎡ = 인건비 60% + 장비 25% + 자재 15%
    materialShare: 0.15,
    equipShare: 0.25,
    minimum: 50,
    wastePerSqm: line(0, 0, 0, 0.8),
  },
  // ── 복합(전체 인테리어) ──
  combined: {
    perPyungFloor: 85, // 올수리 기본 포함 공정 하한 (평당)
  },
  // ── 현장 부대(4축) ──
  site: {
    lift: line(0, 1),
    longCarry: line(0, 8),
    noParking: line(0, 5),
    narrowDoor: line(0, 5),
    heatingPipe: line(0, 35),
    leak: line(0, 30),
    oldPlumbing: line(25),
    loadBearing: line(0, 30),
    asbestos: line(0, 0, 30),
    workTimeLimit: line(0, 20),
    adminReport: line(0, 0, 8),
    powerWaterCut: line(0, 0, 5),
    gasFirePermit: line(0, 0, 10),
    residential: line(0, 12),
    protect: line(0, 0, 8),
    clean: line(0, 19),
  },
  // ── 인력 지원 ──
  laborSupply: { insurance: 2 },
};

// 예전 코드·문서가 쓰던 뭉친 단가 — 위 표에서 합계로 만든다 (한 곳에서만 값을 적는다)
export const MATERIAL_RATES = (() => {
  const B = RATE_BOOK;
  return {
    wallpaper: {
      silkRoll: total(B.wallpaper.roll.silk),
      paperRoll: total(B.wallpaper.roll.paper),
      floor18: total(B.wallpaper.floor.t18),
      floor22: total(B.wallpaper.floor.t22),
      floor45: total(B.wallpaper.floor.t45),
      floor50: total(B.wallpaper.floor.t50),
      decoTile: total(B.wallpaper.floor.deco),
      hardWood: total(B.wallpaper.floor.hard),
    },
    bathroom: {
      tilePer: total(B.bathroom.tile),
      tileStripPer: total(B.bathroom.tileStrip),
      tileOnlyLaborDays: B.bathroom.tileOnlyLaborDays,
      fixturePer: total(B.bathroom.fixture),
      waterproofPer: total(B.bathroom.waterproof),
      demolition: total(B.bathroom.demolition),
      ubrExtra: total(B.bathroom.ubrExtra),
      laborDays: B.bathroom.laborDays,
      wastePer: total(B.bathroom.waste),
      overlayWaste: total(B.bathroom.overlayWaste),
      demoOnlyPer: total(B.bathroom.demoOnly),
      demoOnlyWaste: total(B.bathroom.demoOnlyWaste),
    },
    kitchen: {
      sinkPerM: total(B.kitchen.sinkPerM),
      topPerM: total(B.kitchen.topPerM),
      waste: total(B.kitchen.waste),
      laborDays: B.kitchen.laborDays,
      demoOnlyPer: total(B.kitchen.demoOnly),
      demoOnlyWaste: total(B.kitchen.demoOnlyWaste),
    },
    tile: {
      materialPer: total(B.tile.materialPer),
      installPer: total(B.tile.installPer),
      waterproofPer: total(B.tile.waterproofPer),
      demolitionPer: total(B.tile.demolitionPer),
      minimum: B.tile.minimum,
    },
    window: { perSqm: total(B.window.matPerSqm) + 0, matPerSqm: total(B.window.matPerSqm), perDay: B.window.perDay, removal: total(B.window.removal), waste: total(B.window.waste), minimum: B.window.minimum },
    repair: { perSpot: total(B.repair.perSpotLabor), materialPer: total(B.repair.materialPer), minimum: B.repair.minimum },
    plaster: { mortarPer: total(B.plaster.mortarPerSqm), materialPer: total(B.plaster.materialPer), heatingPer: total(B.plaster.heatingPer), minimum: B.plaster.minimum, perDay: B.plaster.perDay },
    waste: { defaultTons: 1.5 },
    carpentry: { perM: total(B.carpentry.matPerM), matPer: total(B.carpentry.matPerM), perDay: B.carpentry.perDay, minimum: B.carpentry.minimum },
    partition: {
      wallPerM: total(B.partition.wallPerM),
      doorEach: total(B.partition.doorEach),
      perDayM: B.partition.perDayM,
      doorDays: B.partition.doorDays,
      minDays: B.partition.minDays,
      wasteBase: B.partition.waste.base,
      wastePerM: B.partition.waste.perM,
      consum: total(B.partition.consum),
      height: B.partition.height,
    },
    electric: { trip: total(B.electric.trip), perPoint: 8, matPer: total(B.electric.matPerPoint), perDay: B.electric.perDay, minimum: B.electric.minimum },
    plumbing: { trip: total(B.plumbing.trip), perPoint: 12, matPer: total(B.plumbing.matPerPoint), perDay: B.plumbing.perDay, minimum: B.plumbing.minimum },
    film: { perSqm: 2.2, matPer: total(B.film.matPerSqm), perDay: B.film.perDay, minimum: B.film.minimum },
    groundwork: { perSqm: 4.5, equipRate: 0.25, minimum: 50 },
  };
})();

// 한 품목의 축별 금액 — 수량을 넣으면 4축으로 바로 나온다
export function axisAmount(entry, qty = 1) {
  const q = Number(qty) || 0;
  return {
    material: Math.round((entry.m || 0) * q),
    labor: Math.round((entry.l || 0) * q),
    equip: Math.round((entry.e || 0) * q),
    waste: Math.round((entry.w || 0) * q),
  };
}

// 인건비 일당은 사용자가 설정에서 바꿀 수 있으므로 rates에서 읽는다
export function dayRate(rates, role, fallback) {
  return getRate(rates || ratesOf(null), ['labor', role], fallback);
}

// 욕실 면적 계수 — 한 칸 면적(c.bathroom.areaSqm)을 답한 경우에만 1에서
// 벗어난다. 미입력·모름·깨진 값은 전부 계수 1이라 현행 칸당 금액과 같다.
// areaSqm은 '한 칸' 면적이다(2칸이면 칸마다 같은 면적으로 본다 — 칸마다
// 크기가 다른 현장은 한계로 남긴다). 가로×세로 입력은 constructionPatch가
// areaSqm으로 환산해 저장한다.
export function bathroomAreaFactors(c) {
  const A = RATE_BOOK.bathroom.area;
  const flat = { known: false, areaSqm: 0, ratio: 1, tile: 1, waterproof: 1, demolition: 1, waste: 1 };
  if (c?.bathroom?.areaAnswered !== true) return flat;
  const sqm = Number(c.bathroom.areaSqm);
  if (!Number.isFinite(sqm) || sqm <= 0) return flat;
  const ratio = Math.min(A.maxRatio, Math.max(A.minRatio, sqm / A.standardSqm));
  const factor = (share) => share * ratio + (1 - share) * Math.sqrt(ratio);
  return {
    known: true,
    areaSqm: sqm,
    ratio,
    tile: factor(A.linearShare.tile),
    waterproof: factor(A.linearShare.waterproof),
    demolition: factor(A.linearShare.demolition),
    waste: factor(A.linearShare.waste),
  };
}

// 평수 구간 계수 — 앵커 사이 로그 선형 보간 (계단 절벽 금지, 라운드10).
// 앵커 밖은 끝값으로 고정한다.
export function segmentFactorFor(pyung) {
  const anchors = RATE_BOOK.demolition.segmentFactorAnchors;
  const p = Number(pyung) || 0;
  if (!(p > 0)) return 1;
  if (p <= anchors[0].pyung) return anchors[0].factor;
  for (let i = 1; i < anchors.length; i += 1) {
    if (p <= anchors[i].pyung) {
      const a = anchors[i - 1];
      const b = anchors[i];
      const t = (p - a.pyung) / (b.pyung - a.pyung);
      return Math.exp(Math.log(a.factor) + (Math.log(b.factor) - Math.log(a.factor)) * t);
    }
  }
  return anchors[anchors.length - 1].factor;
}
