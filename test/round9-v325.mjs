// 라운드9 회귀: 교차검수 P1 해소 + 정확도 모델 v3 (기간 성격 분기·인원 배치·구간 계수)
// + 인터페이스 잔여 (배너 중복·크롬·13px·홈 카드·날짜 한국어·문구).
import fs from 'node:fs';
import path from 'node:path';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, clientQuoteMessage, docGate, estimateSms, orderMessage } from '../src/lib/docs.js';
import { buildOrderGroups } from '../src/lib/orders.js';
import { kstToday, addDaysISO } from '../src/lib/date.js';

const errors = [];
let count = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };
const mk = (trade, patch = {}, version = 3) => { const c = composeCase({ trade, patch }); c.calibrationVersion = version; return c; };
const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

// ── P1-1 규모 미정 복합·기타 손님 문자 지어내기 + 복사 게이트 ──
{
  const c = mk('combined', { sizeValue: '', sizeUnit: '모름', notes: '인테리어 문의' });
  const calc = computeEstimate(c);
  const msg = clientQuoteMessage(c, calc);
  ok('규모 미정 복합 문자에 가정 평수 없음', !/15평/.test(msg), msg);
  ok('규모 미정 복합 문자에 내부 지시문 없음', !/1단계에서|포함 공종을|정확해집니다이고/.test(msg), msg);
  ok('규모 미정 복합 손님 문자 복사 게이트 차단', !docGate(c, calc, 'estimate', msg).ok);
  ok('규모 미정 복합 견적서 게이트 차단', !docGate(c, calc, 'quote').ok);
  const sms = estimateSms(c, calc);
  ok('규모 미정 복합 안내 문자에도 지시문 없음', !/1단계에서|15평/.test(sms), sms);

  const c2 = mk('custom', { sizeValue: '', sizeUnit: '모름', notes: '기타 공사 문의' });
  const calc2 = computeEstimate(c2);
  ok('규모 미정 기타 문자 지어내기 없음', !/15평|가산출|정확해집니다/.test(clientQuoteMessage(c2, calc2)));
  ok('규모 미정 기타 게이트 차단', !docGate(c2, calc2, 'estimate', clientQuoteMessage(c2, calc2)).ok);

  // 규모·범위를 확인하면 게이트가 열린다
  const c3 = mk('combined', { sizeValue: '24', sizeUnit: '평', notes: '철거 후 도배', subScopes: ['demolition', 'wallpaper'] });
  const calc3 = computeEstimate(c3);
  ok('규모 확인 복합 게이트 통과', docGate(c3, calc3, 'estimate', clientQuoteMessage(c3, calc3)).ok,
    docGate(c3, calc3, 'estimate', clientQuoteMessage(c3, calc3)).missing.join(','));
}

// ── P1-2 발주 문자 가정 규모 수량 차단 ──
{
  const c = mk('wallpaper', { sizeValue: '', sizeUnit: '모름', notes: '도배 문의' });
  const calc = computeEstimate(c);
  ok('규모 미정 발주 게이트 차단', !docGate(c, calc, 'order').ok);
  const groups = buildOrderGroups(c, calc, {}, null);
  ok('규모 미정 발주 목록은 참고용으로만 존재', groups.length > 0 && groups.some((g) => /롤/.test(g.message)));
  const c2 = mk('wallpaper', { sizeValue: '24', sizeUnit: '평', notes: '도배 장판' });
  ok('규모 확인 발주 게이트 통과', docGate(c2, computeEstimate(c2), 'order').ok);
  ok('발주 문자에 내부 단가 없음', !/로스|원가|마진/.test(orderMessage(c2, computeEstimate(c2), {})));
}

// ── P1-3 변경로그 부호·크기 오염 클램프 ──
{
  const c = mk('demolition', { sizeValue: '24', sizeUnit: '평', notes: '아파트 전체 철거' });
  c.changeLogs = [
    { type: 'increase', amount: -999 },
    { type: 'decrease', amount: 999 },
    null,
    {},
  ];
  const calc = computeEstimate(c);
  const axisSum = Object.values(calc.axisTotals).reduce((a, b) => a + b, 0);
  ok('깨진 변경로그에도 고객가 0원 아님', calc.clientPrice > 0, String(calc.clientPrice));
  ok('깨진 변경로그 축합 = 원가', Math.abs(axisSum - calc.totalDirectCost) <= 1, `${axisSum} vs ${calc.totalDirectCost}`);
  const s = sanitizeStoredCase({ ...c, changeLogs: [{ type: 'increase', amount: -999, costAmount: -5 }, { type: 'decrease', amount: 99999999 }] });
  ok('백업 정규화: 부호는 type, 금액은 절댓값·상한', s.changeLogs[0].amount === 999 && s.changeLogs[0].costAmount === 5 && s.changeLogs[1].amount === 100000,
    JSON.stringify(s.changeLogs));
  // 정상 변동은 그대로 반영된다
  const c2 = mk('demolition', { sizeValue: '24', sizeUnit: '평', notes: '아파트 전체 철거' });
  const before = computeEstimate(c2).clientPrice;
  c2.changeLogs = [{ type: 'increase', amount: 30, item: '추가 철거' }];
  ok('정상 증가 변동 반영', computeEstimate(c2).clientPrice === before + 30);
}

// ── P1-4 스테퍼 너비 48px (3단계 인력 반출) ──
{
  const src = read('src/components/tabs/SurveyTab.jsx');
  ok('스테퍼 2열 배치 (3열 눌림 해소)', src.includes('grid grid-cols-2 gap-2'));
  // 라운드271 죽은 트럭 입력 제거로 스테퍼 한 쌍이 사라져 4→2 (버튼 자체는 48px 유지)
  ok('스테퍼 버튼 shrink-0 w-12', (src.match(/h-12 w-12 shrink-0/g) || []).length >= 2);
}

// ── P1-5 유효기간 지난 견적서 경고 + 게이트 + 다시 발행 ──
{
  const c = mk('demolition', { sizeValue: '24', sizeUnit: '평', notes: '아파트 전체 철거' });
  c.createdAt = addDaysISO(kstToday(), -30);
  const calc = computeEstimate(c);
  const gate = docGate(c, calc, 'quote');
  ok('만료 견적서 게이트 차단', !gate.ok && gate.missing.some((m) => m.includes('유효기간')), gate.missing.join(','));
  c.quoteIssuedAt = kstToday();
  const doc = buildQuote(c, calc);
  ok('다시 발행하면 유효기간 갱신', doc.validUntil === addDaysISO(kstToday(), 14), doc.validUntil);
  ok('다시 발행 후 게이트 통과', docGate(c, calc, 'quote').ok, docGate(c, calc, 'quote').missing.join(','));
  const docTab = read('src/components/tabs/DocTab.jsx');
  ok('문서 화면 만료 경고+다시 발행 버튼', docTab.includes('오늘 날짜로 다시 발행') && docTab.includes('견적 유효기간'));
}

// ── 정확도 v3: 기간 성격 분기 ──
{
  const base = { sizeValue: '24', sizeUnit: '평', notes: '아파트 전체 철거' };
  const priceOf = (durationKind, extra = {}) => {
    const c = mk('demolition', { ...base, ...extra });
    if (durationKind) c.demolition = { ...c.demolition, durationKind };
    return computeEstimate(c);
  };
  const one = priceOf('oneDay');
  const two = priceOf('twoDay');
  const multi = priceOf('multiDay');
  const unknown = priceOf('');
  ok('하루 마감형 < 이틀형 < 며칠 전체형', one.clientPrice < two.clientPrice && two.clientPrice < multi.clientPrice,
    `${one.clientPrice}/${two.clientPrice}/${multi.clientPrice}`);
  ok('하루형은 1일·인원 보강', one.workDays === 1 && one.crewPlan.crew >= 3, `${one.workDays}일 ${one.crewPlan.crew}명`);
  ok('며칠형은 2일 이상', multi.workDays >= 2, String(multi.workDays));
  ok('기간 미확인도 v3 인원 배치 (20평≠24평 값)', (() => {
    const p20 = computeEstimate(mk('demolition', { sizeValue: '20', sizeUnit: '평', notes: '아파트 전체 철거' })).clientPrice;
    return p20 !== unknown.clientPrice;
  })());
  ok('구간 계수는 기간 답이 있을 때만', one.segmentFactor > 1 && unknown.segmentFactor === 1,
    `${one.segmentFactor}/${unknown.segmentFactor}`);
  // 범위 확인이 기간보다 우선한다
  const restoreOneDay = priceOf('oneDay', {});
  const cR = mk('demolition', { ...base });
  cR.demolition = { ...cR.demolition, durationKind: 'oneDay', scopeKind: 'restore', scopeConfirmed: true };
  ok('복구 범위 확인 시 하루형이어도 원복가 유지', computeEstimate(cR).clientPrice > restoreOneDay.clientPrice);
  // 폐기물 포함 여부 분기
  const cW = mk('demolition', { ...base });
  cW.demolition = { ...cW.demolition, durationKind: 'multiDay' };
  const withWaste = computeEstimate(cW).clientPrice;
  cW.survey = { ...(cW.survey || {}), wasteExcluded: true, wasteIncluded: false };
  ok('폐기물 별도면 차량비 빠짐', computeEstimate(cW).clientPrice < withWaste);
  // 예상 작업일수 입력 → 인원 배치
  const cD = mk('demolition', { sizeValue: '40', sizeUnit: '평', notes: '아파트 전체 철거' });
  cD.demolition = { ...cD.demolition, expectedDays: '4' };
  const calcD = computeEstimate(cD);
  ok('예상 4일이면 4일 안에 끝나는 배치', calcD.workDays <= 4, String(calcD.workDays));
  // 구간 추정: 기간 질문 + 저가 라벨 구간 확대
  ok('기간 미확인 시 확인 질문에 기간 포함', unknown.interval.questions.some((q) => q.id === 'duration'));
  const bigOne = computeEstimate((() => { const c = mk('demolition', { sizeValue: '40', sizeUnit: '평', notes: '카페 철거' }); c.demolition = { ...c.demolition, durationKind: 'oneDay' }; return c; })());
  ok('저가 라벨 구간(20평+·하루형) 아래쪽 확대+이유', bigOne.interval.wideLow < bigOne.clientPrice * 0.55
    && /저가 사례/.test(bigOne.interval.confidence.reason), `${bigOne.interval.wideLow}/${bigOne.clientPrice} ${bigOne.interval.confidence.reason}`);
  // 옛 버전 현장 금액 고정
  const v2 = computeEstimate(mk('demolition', { ...base }, 2));
  ok('v2 현장 금액 고정 (24평 284만)', Math.round(v2.clientPrice) === 284, String(v2.clientPrice));
}

// ── 인터페이스 잔여 ──
{
  const estimate = read('src/components/tabs/EstimateTab.jsx');
  const profit = read('src/components/tabs/ProfitTab.jsx');
  ok('판단 배너는 4단계에만', !estimate.includes('SignalBanner') && profit.includes('SignalBanner'));
  const workspace = read('src/components/Workspace.jsx');
  ok('상단 크롬 압축 (탭 48px·요약 한 줄)', workspace.includes('flex min-h-12 items-center justify-center gap-1 rounded-xl'));
  const tailwind = read('tailwind.config.js');
  ok('13px 폐지 (2xs=14px)', tailwind.includes("'2xs': ['0.875rem'"));
  const allSrc = ['src/components/HomeScreen.jsx', 'src/components/tabs/EstimateTab.jsx', 'src/components/ui.jsx']
    .map(read).join('\n');
  ok('13px 임의값 없음', !allSrc.includes('text-[0.8125rem]'));
  const ui = read('src/components/ui.jsx');
  ok('날짜·시간 한국어 입력 컴포넌트', ui.includes('KoreanDateInput') && ui.includes('KoreanTimeInput') && ui.includes('년 ${Number'));
  const home = read('src/components/HomeScreen.jsx');
  ok('홈 토글+찾기 한 줄', home.includes('aria-label="현장 찾기"') && home.includes('w-12 shrink-0'));
  ok('공고 매일 갱신 문구 없음', !home.includes('매일 갱신') && !read('src/App.jsx').includes('매일 갱신')
    && !read('src/components/BidsScreen.jsx').includes('매일 갱신'));
  const expert = read('src/lib/expertAudit.js');
  const verify = read('src/lib/verify.js');
  ok('문구 잔여 정리 (조율/상단/중복 문장)', !expert.includes('조율') && !expert.includes('시장 상단')
    && !verify.includes('다른 업체 견적과 다른 업체 견적과') && !verify.includes('조율'));
}

console.log(`라운드9 검사 ${count}건 · 문제 ${errors.length}건`);
errors.forEach((e) => console.log('  ✗ ' + e));
if (errors.length) process.exit(1);
