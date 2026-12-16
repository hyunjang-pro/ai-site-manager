// 라운드40 회귀 — 우리 단가 직접 입력 (기공·조공·폐기물·공과잡비·부위별 평당)
// + 벤치마크 응용(하단 고정 합계는 UI라 빌드로 확인, 영수증형 줄단위·지원금
// 실부담은 기존 문서 경로 재확인). 경쟁사 단가는 시나리오 가정으로만 쓴다.
import assert from 'node:assert/strict';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, applyRatesToCases } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate, allocateClientLines } from '../src/lib/docs.js';
import { DEFAULT_RATES, RATE_FIELDS, cloneRates, setRate, diffRateFields } from '../src/lib/rates.js';

let n = 0;
function ok(name, cond, extra = '') {
  n += 1;
  assert.ok(cond, `${name} ${extra}`);
  console.log(`ok ${n} - ${name}`);
}
function intake(text, rates) {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: r.patch, settings: rates ? { rates } : {} });
  c.notes = text; c.rawInput = text;
  return { r, c, calc: computeEstimate(c) };
}
function withRates(pairs) {
  let rates = cloneRates(DEFAULT_RATES);
  pairs.forEach(([path, v]) => { rates = setRate(rates, path, v); });
  return rates;
}

// 핵심 단가 그룹이 맨 앞, 조공 표기
{
  const core = RATE_FIELDS[0];
  ok('핵심 단가 그룹 맨 앞', core.core === true && core.fields.length === 5);
  ok('조공 표기', core.fields.some((f) => f.label.includes('조공')));
  ok('부위별 평당 그룹', RATE_FIELDS[1].fields.length === 4);
  ok('기본값 diff 0', diffRateFields(cloneRates(DEFAULT_RATES)).length === 0);
  const changed = withRates([[['labor', 'demolition'], 25], [['site', 'overhead'], 35]]);
  ok('기본값과 다른 칸 표시', diffRateFields(changed).length === 2, JSON.stringify(diffRateFields(changed)));
}

// 기공·조공·폐기물·공과잡비 반영 (경쟁사 단가 시나리오 가정)
{
  const base = intake('24평 전체 철거해주세요');
  ok('기본 단가 24평 243만 유지', base.calc.clientPrice === 243, `${base.calc.clientPrice}`);
  const comp = intake('24평 전체 철거해주세요', withRates([
    [['labor', 'demolition'], 25], [['labor', 'helper'], 20],
    [['waste', 'truckMixed'], 50], [['waste', 'woodTruck'], 40], [['site', 'overhead'], 35],
  ]));
  ok('경쟁사 단가 시나리오 402만 (원가 303만)', comp.calc.clientPrice === 402 && comp.calc.totalDirectCost === 303,
    `${comp.calc.clientPrice}/${comp.calc.totalDirectCost}`);
  ok('공과잡비·폐목재 줄 표시', comp.calc.items.some((i) => i.id === 'overhead' && i.amount === 35)
    && comp.calc.items.some((i) => i.id === 'waste_wood' && i.amount === 40));
  const noOver = intake('24평 전체 철거해주세요', withRates([[['site', 'overhead'], 0]]));
  ok('공과잡비 0이면 안 붙음', !noOver.calc.items.some((i) => i.id === 'overhead') && noOver.calc.clientPrice === 243);
  // 손님 문서 줄단위: 합계 일치, 일당·단가표 노출 없음
  const lines = allocateClientLines(comp.calc.trade, comp.calc, comp.c);
  const sum = lines.reduce((s, l) => s + l.amount, 0);
  ok('손님 문서 줄합=손님 가격', sum === comp.calc.clientPrice, `${sum} vs ${comp.calc.clientPrice}`);
  ok('손님 문서에 일당·공과잡비 단가 노출 없음',
    !lines.some((l) => /일당|공과잡비|기공|조공/.test(`${l.name} ${l.desc || ''}`)), JSON.stringify(lines));
}

// 이미 만든 현장에도 적용 / 정산 완료 제외 / 합의 금액 유지
{
  const old = intake('24평 전체 철거해주세요').c;
  const agreed = { ...old, id: 'agreed', customClientPrice: 300 };
  const closed = { ...old, id: 'closed', stage: 'closed' };
  const rates = withRates([[['labor', 'demolition'], 25], [['site', 'overhead'], 35]]);
  const { cases, applied } = applyRatesToCases([old, agreed, closed], rates);
  ok('기존 현장 적용 2건·정산완료 제외', applied === 2);
  ok('적용 후 금액 상승', computeEstimate(cases[0]).clientPrice > 243, `${computeEstimate(cases[0]).clientPrice}`);
  ok('합의 금액 유지', computeEstimate(cases[1]).clientPrice === 300, `${computeEstimate(cases[1]).clientPrice}`);
  ok('정산완료 스냅샷 그대로', computeEstimate(cases[2]).clientPrice === 243);
}

// 부위별 평당 단가 (0=모델, 값 넣으면 그 단가)
{
  const ceilBase = intake('천장 텍스 10평 철거해주세요');
  const ceilRate = intake('천장 텍스 10평 철거해주세요', withRates([[['partial', 'ceiling'], 0.9]]));
  ok('천장 모델 82만 → 평당 0.9만 적용 시 하락', ceilBase.calc.clientPrice === 82 && ceilRate.calc.clientPrice < 82,
    `${ceilBase.calc.clientPrice}→${ceilRate.calc.clientPrice}`);
  ok('천장 평당 줄 표시', ceilRate.calc.items.some((i) => i.id === 'partial_rate_ceiling'));
  const wallBase = intake('벽체 철거 10평 해주세요');
  const wallRate = intake('벽체 철거 10평 해주세요', withRates([[['partial', 'wall'], 1.98]]));
  ok('벽체 부분철거로 읽힘', wallBase.calc.demolitionKind === 'partial' || wallBase.calc.clientPrice < 200, `${wallBase.calc.clientPrice}`);
  ok('벽체 평당 적용', wallRate.calc.items.some((i) => i.id === 'partial_rate_wall'), JSON.stringify(wallRate.calc.items.map((i) => i.id)));
  const floorRate = intake('장판 24평 철거해주세요', withRates([[['partial', 'floor'], 1.62]]));
  ok('바닥 평당 적용', floorRate.calc.items.some((i) => i.id === 'partial_rate_floor'));
  const kitchenRate = intake('싱크대 철거해주세요', withRates([[['partial', 'kitchen'], 31.5]]));
  ok('주방 추가 단가 적용', kitchenRate.calc.items.some((i) => i.id === 'partial_rate_sink')
    && kitchenRate.calc.clientPrice > intake('싱크대 철거해주세요').calc.clientPrice);
  // 평당 0이면 기존 모델 그대로 (가격 불변)
  ok('평당 0 기본값 가격 불변', intake('천장 텍스 10평 철거해주세요').calc.clientPrice === 82
    && intake('장판 24평 철거해주세요').calc.clientPrice === 27);
}

console.log(`round40-v359: ${n} checks passed`);
