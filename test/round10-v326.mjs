// 라운드10 회귀: 교차검수 r9 신규 P1 해소 + fuzz 실위험 정리 + 기간 질문 UX + 원복 업종 계수.
// ① 구간계수 절벽 연속 보간 + 단조성 전수 ② 게이트 잔여 ③ fuzz 실위험 ④ 기간/범위 분리
// ⑤ 원복 설비 많은 업종 계수 ⑥ UX 잔여.
import fs from 'node:fs';
import path from 'node:path';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { segmentFactorFor } from '../src/lib/engine/rate-book.js';
import { buildQuote, clientQuoteMessage, docGate, estimateSms, orderMessage, quoteText, constructionNoticeText } from '../src/lib/docs.js';
import { parseBudget } from '../src/lib/budget.js';
import { kstToday, addDaysISO } from '../src/lib/date.js';

const errors = [];
let count = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };
const mk = (trade, patch = {}, version = 3) => { const c = composeCase({ trade, patch }); c.calibrationVersion = version; return c; };
const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
const demoPrice = (pyung, durationKind = '', scopeKind = '') => {
  const c = mk('demolition', { sizeValue: String(pyung), sizeUnit: '평', notes: '아파트 전체 철거' });
  if (durationKind) c.demolition = { ...c.demolition, durationKind };
  if (scopeKind) c.demolition = { ...c.demolition, scopeKind, scopeConfirmed: true };
  return computeEstimate(c).clientPrice;
};

// ── ① 단조성 전수: 평수 5~60 × 기간형(미확인/하루/이틀/며칠) × 범위(미확인/마감/뜯기/원복) ──
{
  const combos = [
    ['', ''], ['oneDay', ''], ['twoDay', ''], ['multiDay', ''],
    ['', 'finish'], ['', 'strip'], ['', 'restore'],
    ['oneDay', 'restore'], ['multiDay', 'finish'],
  ];
  for (const [dk, sc] of combos) {
    let prev = -1;
    let bad = '';
    for (let p = 5; p <= 60; p += 1) {
      const price = demoPrice(p, dk, sc);
      if (price < prev) bad += `${p - 1}→${p}평 ${prev}→${price} `;
      prev = price;
    }
    ok(`단조성 ${dk || '기간미확인'}/${sc || '범위미확인'} 5~60평`, !bad, bad);
  }
  // 교차검수 r9 지목 역전 3종
  ok('35→36평 며칠 역전 없음', demoPrice(36, 'multiDay') >= demoPrice(35, 'multiDay'),
    `${demoPrice(35, 'multiDay')}→${demoPrice(36, 'multiDay')}`);
  ok('40평 하루 ≥ 30평 하루', demoPrice(40, 'oneDay') >= demoPrice(30, 'oneDay'),
    `${demoPrice(30, 'oneDay')} vs ${demoPrice(40, 'oneDay')}`);
  ok('13~15평 하루 ≥ 12평 하한', [13, 14, 15].every((p) => demoPrice(p, 'oneDay') >= demoPrice(12, 'oneDay')),
    [12, 13, 14, 15].map((p) => demoPrice(p, 'oneDay')).join('/'));
  // 계수 보간 연속성: 1평 차이 계수 변화가 절벽(1.133→0.930)이 아니다
  let maxJump = 0;
  for (let p = 6; p <= 70; p += 1) maxJump = Math.max(maxJump, Math.abs(segmentFactorFor(p) - segmentFactorFor(p - 1)));
  ok('구간계수 1평당 변화 ≤0.03 (절벽 없음)', maxJump <= 0.03, String(maxJump));
  // 라운드11: 30평 앵커는 정점 평활로 1.133→1.069 (round11 테스트에서 검증)
  ok('구간계수 앵커값 유지', Math.abs(segmentFactorFor(38) - 0.942) < 1e-9); // 라운드13 번들A k25
}

// ── ② 게이트 잔여 ──
{
  for (const [trade, notes] of [['wallpaper', '도배 문의'], ['demolition', '철거 문의']]) {
    const c = mk(trade, { sizeValue: '', sizeUnit: '모름', notes });
    const calc = computeEstimate(c);
    ok(`규모 미정 ${trade} 손님 문자 게이트 차단`, !docGate(c, calc, 'estimate', clientQuoteMessage(c, calc)).ok);
    ok(`규모 미정 ${trade} 견적서 게이트 차단`, !docGate(c, calc, 'quote').ok);
    // 라운드32: 20평+ 철거는 장소를 모르면 장소 질문이 먼저다 — 답한 상태로 규모 게이트만 본다
    const c2 = mk(trade, { sizeValue: '24', sizeUnit: '평', notes, ...(trade === 'demolition' ? { placeAnswer: 'residential' } : {}) });
    ok(`규모 확인 ${trade} 게이트 통과`, docGate(c2, computeEstimate(c2), 'estimate', clientQuoteMessage(c2, computeEstimate(c2))).ok,
      docGate(c2, computeEstimate(c2), 'estimate', clientQuoteMessage(c2, computeEstimate(c2))).missing.join(','));
  }
  // 발주 미리보기 가정 수량 비노출 (화면 + 문자)
  const build = read('src/components/tabs/BuildTab.jsx');
  ok('발주 미리보기 규모 미정 수량 가림', build.includes("calc.sizeUnknown ? '규모 확인 후' : it.qty"));
  const cw = mk('wallpaper', { sizeValue: '', sizeUnit: '모름', notes: '도배 문의' });
  const orderMsg = orderMessage(cw, computeEstimate(cw), {});
  ok('규모 미정 발주 문자에 가정 평수·롤수 없음', !/\d+(\.\d+)?\s*(평|롤)/.test(orderMsg), orderMsg);
  // 만료 견적서와 같은 금액 안내 문자 게이트
  const cExp = mk('demolition', { sizeValue: '24', sizeUnit: '평', notes: '아파트 전체 철거' });
  cExp.quoteIssuedAt = addDaysISO(kstToday(), -30);
  const calcExp = computeEstimate(cExp);
  ok('만료 견적서 게이트 차단', !docGate(cExp, calcExp, 'quote').ok);
  ok('만료 안내 문자 게이트 차단', !docGate(cExp, calcExp, 'estimate', estimateSms(cExp, calcExp)).ok,
    docGate(cExp, calcExp, 'estimate', estimateSms(cExp, calcExp)).missing.join(','));
  cExp.quoteIssuedAt = kstToday();
  ok('다시 발행 후 안내 문자 게이트 통과', docGate(cExp, calcExp, 'estimate', estimateSms(cExp, calcExp)).ok);
  // 극소 금액 게이트 + 문서 생성 차단
  for (const patch of [{ calledPrice: '0.001' }, { customClientPrice: '0.001' }, { calledPrice: '0' }]) {
    const c = mk('demolition', { sizeValue: '24', sizeUnit: '평', notes: '아파트 전체 철거', ...patch });
    const calc = computeEstimate(c);
    ok(`극소 금액 ${JSON.stringify(patch)} 게이트 차단`, !docGate(c, calc, 'quote').ok && !docGate(c, calc, 'estimate', estimateSms(c, calc)).ok);
    ok(`극소 금액 문서에 0원 없음`, !/(^|\s)0만원|합계: 0원/.test(quoteText(buildQuote(c, calc), calc))
      && !/(^|\s)0만원/.test(clientQuoteMessage(c, calc)) && !/(^|\s)0만원/.test(estimateSms(c, calc)));
  }
}

// ── ③ fuzz 실위험 정리 ──
{
  // 밴드 초과: 폐기물·인력 거주중 할증 제거, 설비 cannotFix는 화면 경고
  const waste = computeEstimate(mk('waste', { sizeValue: 0.5, sizeUnit: '톤', survey: { residential: true, protectLevel: true } }));
  ok('폐기물 반차 거주중 밴드 안', waste.clientPrice <= waste.marketBand.max * 1.02,
    `${waste.clientPrice} vs ${waste.marketBand.max}`);
  const labor = computeEstimate(mk('labor', { sizeValue: 1, sizeUnit: '명', survey: { residential: true, protectLevel: true } }));
  ok('인력 1명 거주중 밴드 안', labor.clientPrice <= labor.marketBand.max * 1.02,
    `${labor.clientPrice} vs ${labor.marketBand.max}`);
  const plumbing = computeEstimate(mk('plumbing', {
    sizeValue: 1, sizeUnit: '개소',
    lifting: { floor: 5, elevator: 'no', ladderAllowed: 'no', carryDistance: 30, mode: 'carry' },
    survey: { residential: true, protectLevel: true },
  }));
  ok('설비 원가 밴드 위 cannotFix 표시값', plumbing.sanity.cannotFix === 'costAboveMax', JSON.stringify(plumbing.sanity.cannotFix));
  const bandCard = read('src/components/MarketBandCard.jsx');
  ok('cannotFix 경고가 adjusted와 무관하게 표시', bandCard.includes("s.cannotFix === 'costAboveMax' ||")
    && bandCard.includes('억지로 낮추지 않았습니다'));
  // 정규화 우회: 지급계획·작업일수·예산
  const cPlan = mk('demolition', { sizeValue: '24', sizeUnit: '평', notes: '철거', paymentPlan: { deposit: 1000000, mid: 1000000, balance: 1000000 } });
  const calcPlan = computeEstimate(cPlan);
  const paySum = ['deposit', 'mid', 'balance'].reduce((s, k) => s + calcPlan.payments[k].amount, 0);
  ok('지급계획 극단값에도 지급합=최종가', Math.abs(paySum - calcPlan.finalPrice) <= 2, `${paySum} vs ${calcPlan.finalPrice}`);
  const cInf = mk('carpentry', { sizeValue: 'Infinity', sizeUnit: 'm' });
  ok('목공 Infinity 규모에도 작업일수 유한', Number.isFinite(computeEstimate(cInf).workDays), String(computeEstimate(cInf).workDays));
  ok('예산 파싱 상한', parseBudget('예산 99999999만원 철거') <= 100000, String(parseBudget('예산 99999999만원 철거')));
  const cTiny = mk('demolition', { sizeValue: '24', sizeUnit: '평', notes: '철거', customClientPrice: '0.001' });
  const calcTiny = computeEstimate(cTiny);
  ok('극소 금액 구간 순서 유지', calcTiny.rangeMin <= calcTiny.rangeBase + 0.5 && calcTiny.rangeBase <= calcTiny.rangeMax + 0.5,
    `${calcTiny.rangeMin}/${calcTiny.rangeBase}/${calcTiny.rangeMax}`);
  // 안내문 자리표시 번호 없음
  const cNotice = mk('demolition', { sizeValue: '24', sizeUnit: '평', notes: '철거' });
  ok('공사안내문 자리표시 번호 없음', !/010-____/.test(constructionNoticeText(cNotice, computeEstimate(cNotice))));
}

// ── ④ 기간 질문 UX: 범위와 분리, 무응답 구간 넓힘 ──
{
  const estimate = read('src/components/tabs/EstimateTab.jsx');
  const info = read('src/components/tabs/InfoTab.jsx');
  ok('기간 큰 버튼 하루/이틀/며칠', estimate.includes("'하루', '하루면 끝나요'") && estimate.includes('min-h-14'));
  ok('기간 질문 범위와 별개 안내', estimate.includes('뜯는 범위와는 별개로') && info.includes('위 범위 질문과는 별개예요'));
  ok('모르겠어요 선택지', info.includes("label: '모르겠어요'"));
  ok('옛 기간 문구(하루 마감형/며칠 전체형) 화면 없음', !estimate.includes('하루 마감형') && !info.includes('며칠 전체형'));
  const unknown = computeEstimate(mk('demolition', { sizeValue: '24', sizeUnit: '평', notes: '아파트 전체 철거' }));
  const cKnown = mk('demolition', { sizeValue: '24', sizeUnit: '평', notes: '아파트 전체 철거' });
  cKnown.demolition = { ...cKnown.demolition, durationKind: 'twoDay' };
  const known = computeEstimate(cKnown);
  const width = (iv) => iv.wideHigh - iv.wideLow;
  ok('기간 무응답 구간이 답한 경우보다 넓음', width(unknown.interval) / unknown.clientPrice > width(known.interval) / known.clientPrice,
    `${width(unknown.interval)}/${unknown.clientPrice} vs ${width(known.interval)}/${known.clientPrice}`);
  ok('기간 질문 라벨 분리', unknown.interval.questions.some((q) => q.id === 'duration' && /별개/.test(q.label)));
}

// ── ⑤ 원복 설비 많은 업종 계수 ──
{
  const restorePrice = (notes) => {
    const c = mk('demolition', { sizeValue: '32', sizeUnit: '평', notes });
    c.demolition = { ...c.demolition, scopeKind: 'restore', scopeConfirmed: true };
    return computeEstimate(c);
  };
  const food = restorePrice('와인 가게 원상복구 철거');
  const office = restorePrice('사무실 원상복구 철거');
  ok('음식·주점 원복 업종 계수 상향', food.restoreTradeFactor > 1 && food.clientPrice > office.clientPrice,
    `${food.clientPrice} vs ${office.clientPrice}`);
  ok('사무실 원복 계수 없음 (하향 미적용)', office.restoreTradeFactor === 1);
  const partial = restorePrice('천장 텍스 원상복구 철거');
  ok('부분 원복 힌트 신뢰도 낮음+이유', partial.interval.confidence.level === 'low'
    && /일부만 복구/.test(partial.interval.confidence.reason), partial.interval.confidence.reason);
}

// ── ⑥ UX 잔여 ──
{
  const home = read('src/components/HomeScreen.jsx');
  // 라운드26 비주얼: 흰 히어로 위 ink 숫자로 위계 상향 (text-sm white → text-base ink)
  // 라운드27 굵기 예산(font-black 44→30, 히어로·큰 제목만): 단계 건수는
  // 보조 숫자라 font-black→font-bold로 한 단계 내림. 크기(text-base)·ink
  // 색은 유지돼 단계 라벨(text-xs semibold ink-3)보다 위계는 그대로 위다.
  ok('홈 단계 건수 위계(라운드26→27 굵기 예산)', home.includes('text-base font-bold leading-5 text-ink'));
  const workspace = read('src/components/Workspace.jsx');
  ok('정산완료 미수금 배너', workspace.includes('정산 완료로 표시돼 있는데 아직 받을 돈이'));
}

console.log(`라운드10 검사 ${count}건 · 문제 ${errors.length}건`);
errors.forEach((e) => console.log('  ✗ ' + e));
if (errors.length) process.exit(1);
