// 양중·반출 계산 — pricing(원가)과 site(부대비용 토글 금액)가 같은 값을 쓰도록 한 곳에 둔다.
// 화면 토글 금액과 실제 청구 금액이 갈라지면 부모님이 어느 숫자를 믿을지 모른다(숫자 단일화).
import { TRADES } from '../constants.js';
import { ratesOf, getRate } from '../rates.js';

function toPyung(sizeValue, sizeUnit, fallback = 15) {
  const v = parseFloat(sizeValue);
  if (!Number.isFinite(v) || v <= 0) return fallback;
  switch (sizeUnit) {
    case '평': return Math.min(1000, v);
    case '㎡': return Math.min(1000, Math.max(1, +(v / 3.3).toFixed(1)));
    // 라운드261: pricing.toPyung만 상한이 있고 양중 환산은 없어 9999칸이
    // 17,998평 톤수로 폭발했다 — 모든 단위 1000평 상한 통일.
    case '칸': return Math.min(1000, +(v * 1.8).toFixed(1));
    case 'm': return Math.min(1000, +(v * 1.5).toFixed(1));
    case '개': return Math.min(1000, +(v * 1.2).toFixed(1));
    case '톤': return Math.min(1000, +(v * 4).toFixed(1));
    default: return fallback;
  }
}

// 사다리차가 실제로 필요한 현장인지 — 기본은 꺼짐(제안하지 않음).
// 엘리베이터가 있으면 필요 없고, 창호·철거처럼 부피 큰 자재·폐기물을 내릴 때(2층 이상)나
// 5층 이상 고층에서 자재를 올릴 때만 후보로 보여준다.
export function needsLadder(c) {
  const lift = c?.lifting || {};
  if (lift.ladderAllowed === 'no') return false;
  if (lift.elevator === 'yes') return false;
  const floor = Math.min(100, Math.max(0, parseInt(lift.floor, 10) || 0)); // 라운드262 층수 오타 상한
  const trade = TRADES[c?.trade] ? c.trade : 'unclassified';
  const scopes = Array.isArray(c?.subScopes) ? c.subScopes : [];
  const bulky =
    trade === 'window' ||
    trade === 'demolition' ||
    trade === 'waste' ||
    scopes.includes('window') ||
    scopes.includes('demolition');
  if (bulky) return floor >= 2;
  return floor >= 5;
}

// 양중·반출 4문항 → 옵션별 실비 (만원)
export function computeLifting(c, ratesIn) {
  const rates = ratesIn || ratesOf(c);
  const lift = c?.lifting || {};
  const floor = Math.min(100, Math.max(0, parseInt(lift.floor, 10) || 0)); // 라운드262: 9999층 오타가 인부 5000명이 됐다
  const elevator = lift.elevator === 'yes' ? 'yes' : lift.elevator === 'no' ? 'no' : 'unknown';
  const ladderAllowed = lift.ladderAllowed === 'yes' ? 'yes' : lift.ladderAllowed === 'no' ? 'no' : 'unknown';
  const carryM = Math.min(1000, Math.max(0, parseInt(lift.carryDistance, 10) || 0)); // 라운드262 반출 거리 상한(m)
  // 지하·반지하는 엘베가 없으면 계단으로 내리고 올린다 (층수만 보면 1층으로 읽혀 양중이 빠진다)
  const basement = lift.basement === true;
  const pyung = toPyung(c?.sizeValue, c?.sizeUnit, 15);
  const tons = Math.max(0.5, +(pyung * 0.09).toFixed(1)); // 25평 ≈ 2.2톤

  const manual = (v) => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    // 라운드262: 직접 넣은 양중 금액도 상한(1,000만원) — 999999만 오타 방어
    return Number.isFinite(n) && n >= 0 ? Math.min(1000, n) : null;
  };

  // 폐기물 단독 현장은 차량 단가에 상차·운반 인부가 들어 있다 — 인력·차량을 또 붙이지 않는다.
  const wasteOnly = (TRADES[c?.trade] ? c.trade : 'unclassified') === 'waste';
  // 인력 지원은 사람 자체가 양중이다 — 사다리차·계단 인력을 또 붙이면 1명 견적이 적자가 된다.
  // 폐기물 단독은 차량 단가에 상차·운반이 들어 있다 — 엘베 사용료를 따로 붙이면
  // '엘베 있음이 엘베 없음보다 비싼' 역전이 생긴다. 둘 다 양중비 0으로 통일한다.
  const noLiftCharge = wasteOnly || (TRADES[c?.trade] ? c.trade : 'unclassified') === 'labor';
  const carryPeople = noLiftCharge ? 0 : Math.min(50, Math.max(1, parseInt(lift.carryPeople, 10) || (basement ? 2 : Math.max(1, Math.ceil((floor || 2) / 2))))); // 라운드262 인부 수 상한
  // 트럭은 철거재·폐기물이 실제로 나오는 현장만 — 도배·창호·필름은 사람이 들고 내린다
  const carryTrade = TRADES[c?.trade] ? c.trade : 'unclassified';
  const carryScopes = Array.isArray(c?.subScopes) ? c.subScopes : [];
  const needsTruck =
    ['demolition', 'waste', 'bathroom', 'tilewaterproof'].includes(carryTrade) ||
    carryScopes.includes('demolition') ||
    carryScopes.includes('bathroom');
  // 폐기물 차량비는 이미 견적의 '폐기물' 항목에 들어 있다. 여기서 차량을 또 세면
  // 같은 차를 두 번 청구하는 것이므로, 계단 반출에 드는 '사람'만 더한다.
  const truckCount = 0;
  const wage = getRate(rates, ['labor', 'helper'], 17);
  const carryComputed = Math.round(carryPeople * wage);
  const carryManual = manual(lift.carryAmount);
  const carryCost = carryManual !== null ? carryManual : carryComputed;

  // 사다리차는 층수·물량에 따라 달라진다 — 참고 범위를 보여주고 실제 부른 금액을 넣게 한다.
  // 419건 실견적 기준 — 사다리차는 층별로 다르다 (2~5층 12/35/55 · 10층 15/45/65 · 20층 25/55/80)
  const tier = floor >= 15 ? 'high' : floor >= 8 ? 'mid' : 'low';
  const ladderRanges = {
    high: { small: { min: 20, max: 30, def: 25 }, half: { min: 45, max: 65, def: 55 }, day: { min: 70, max: 90, def: 80 } },
    mid: { small: { min: 12, max: 20, def: 15 }, half: { min: 35, max: 55, def: 45 }, day: { min: 55, max: 70, def: 65 } },
    low: { small: { min: 10, max: 15, def: 12 }, half: { min: 25, max: 40, def: 35 }, day: { min: 45, max: 65, def: 55 } },
  }[tier];
  const ladderAmount = (key) => {
    const m = manual(lift[`ladder_${key}`]);
    return m !== null ? m : ladderRanges[key].def;
  };

  const options = [];
  if (elevator === 'yes' && !noLiftCharge) {
    options.push({
      id: 'elevator',
      label: '엘리베이터 사용',
      cost: getRate(rates, ['elevator'], 5.5),
      detail: '단지 규정 사용료(기본 5.5만, 고층 15~30만)',
    });
  }
  // 1층 단독 현장은 계단 양중이 없다 — 직접 하차가 기본이고, 필요하면 아래에서 고른다.
  // 폐기물 단독 현장도 상차 인부가 차량 단가에 들어 있어 양중비를 따로 잡지 않는다.
  if ((elevator !== 'yes' && (floor <= 1 || wasteOnly) && !basement) || noLiftCharge) {
    options.push({ id: 'none', label: '양중 없음 (차량에서 바로 상차)', cost: 0, detail: '폐기물차 상차·운반 인건비 포함' });
  }
  if (!noLiftCharge && elevator !== 'yes' && (floor >= 2 || basement)) {
    options.push({
      id: 'carry',
      label: wasteOnly ? '인력 반출 없음 (폐기물차 상차 포함)' : `인력 반출 (인부 ${carryPeople}명)`,
      cost: carryCost,
      detail: wasteOnly
        ? '폐기물 차량 단가에 상차·운반 인건비가 들어가 있습니다'
        : `인부 ${carryPeople}명 × ${wage}만 = ${carryCost}만 (폐기물 차량은 별도)`,
      editable: 'carry',
    });
    if (ladderAllowed !== 'no' && needsLadder(c)) {
      options.push({
        id: 'ladder_half',
        label: '사다리차 반나절',
        cost: ladderAmount('half'),
        detail: `보통 25~40만 (층수·물량에 따라) · 실제 부른 금액 ${ladderAmount('half')}만`,
        editable: 'ladder_half',
      });
      options.push({
        id: 'ladder_day',
        label: '사다리차 하루',
        cost: ladderAmount('day'),
        detail: `보통 45~65만 · 실제 부른 금액 ${ladderAmount('day')}만`,
        editable: 'ladder_day',
      });
      options.push({
        id: 'ladder_small',
        label: '사다리차 소형 1회(저층 단발)',
        cost: ladderAmount('small'),
        detail: `보통 15~25만 · 실제 부른 금액 ${ladderAmount('small')}만`,
        editable: 'ladder_small',
      });
    }
    if (ladderAllowed === 'no') {
      options.push({ id: 'special', label: '특수 양중(사다리차 불가)', cost: 28, detail: '사다리차 진입 불가 — 대체 장비·인력 반출 할증' });
    }
  }
  if (carryM >= 30) {
    options.push({ id: 'longcarry', label: '장거리 운반(30m 이상) 추가', cost: 8, detail: '보조 인부 반일 추가' });
  }

  // 현장 조건에 맞는 기본값을 고른다 — 엘베 있으면 엘베, 1층이면 직접 하차,
  // 창호·철거처럼 부피 큰 반출이 고층이면 사다리차, 나머지는 인력 반출.
  const autoMode = (() => {
    if (noLiftCharge) return 'none';
    if (elevator === 'yes') return 'elevator';
    if (basement) return 'carry';
    if (floor <= 1) return 'none';
    // 사다리차 진입 불가가 확정되고 층수·엘베 조건을 알면 특수 양중 할증을
    // 기본으로 반영한다 — 옵션에만 두고 인력 반출을 고르면 무반영으로 열린다.
    if (ladderAllowed === 'no') return 'special';
    if (needsLadder(c)) return floor >= 8 ? 'ladder_day' : 'ladder_half';
    return 'carry';
  })();
  const hasMode = (id) => options.some((o) => o.id === id);
  const chosenId = lift.mode && (lift.mode === 'none' || hasMode(lift.mode)) ? lift.mode : hasMode(autoMode) ? autoMode : options[0] ? options[0].id : 'none';
  const noneOption = { id: 'none', label: '직접 하차(양중 없음)', cost: 0, detail: '손님이 1층에서 직접 내림' };
  const chosen = chosenId === 'none' ? noneOption : options.find((o) => o.id === chosenId) || options[0] || noneOption;
  const warnings = [];
  if (elevator === 'no' && floor >= 3) warnings.push(`엘베 없음 ${floor}층 — 양중비가 견적에서 가장 자주 빠지는 항목입니다.`);
  if (ladderAllowed === 'no') warnings.push('사다리차 설치 불가 — 특수 양중비를 반드시 견적에 넣으세요.');
  if (!floor) warnings.push('층수를 입력하면 양중비가 정확해집니다.');

  return {
    floor,
    elevator,
    ladderAllowed,
    carryM,
    pyung,
    tons,
    options,
    chosen,
    cost: chosen ? chosen.cost : 0,
    carryPeople,
    truckCount,
    ladderRanges,
    warnings,
  };
}

