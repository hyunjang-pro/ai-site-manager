// 라운드13 회귀: UX·분류 일상어 + QA P1/P2 + 정확도 번들A.
// 부정문·부분수량 정확 반영, 부분철거/미분류/규모오타 게이트, copyGuard 동의어·띄어쓰기,
// 지급계획 정규화, 담수 48h 공정, 입금 파싱·백업 클램프, 번들A 앵커·기울기·4일+ 계수.
import fs from 'node:fs';
import path from 'node:path';
import { classifyRequest, tradeCandidates } from '../src/lib/classify.js';
import { resolvePlace } from '../src/lib/place.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate, estimateSms, buildQuote, quoteText, changeMessage } from '../src/lib/docs.js';
import { clientDocForbidden, copyGateForText } from '../src/lib/copyGuard.js';
import { parseManwonInput, addPayment } from '../src/lib/payments.js';
import { buildDayPlans } from '../src/lib/dayPlan.js';
import { mergeRates, DEFAULT_RATES } from '../src/lib/rates.js';
import { buildSharePayload } from '../src/lib/share.js';
import { RATE_BOOK } from '../src/lib/engine/rate-book.js';
import { similarCases } from '../src/lib/reference.js';

const errors = [];
let count = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };
const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
const intake = (text) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  // 라운드32 기본값 전환: 장소를 모르면 장소 질문이 먼저다 — 이 회귀는 부모님이
  // 장소 질문에 답한(집) 상태를 전제로 다른 게이트·가격을 본다.
  if (resolvePlace(c).needsQuestion) { c.placeAnswer = 'residential'; c.place = 'residential'; }
  return { r, c, calc: computeEstimate(c) };
};
const mk = (trade, patch = {}) => { const c = composeCase({ trade, patch }); c.calibrationVersion = 3; return c; };

// ── 분류 일상어 ──
for (const [text, trade] of [
  ['문 교체 견적', 'carpentry'],
  ['창문 교체', 'window'], ['전등 교체', 'electric'], ['조명등 교체', 'electric'],
  ['형광등 교체', 'electric'],
  ['곰팡이 제거', 'repair'],
  ['싱크대 문짝 교체', 'carpentry'],
]) {
  const { r, calc } = intake(text);
  ok(`분류 ${text}`, r.trade === trade, `${r.trade}!=${trade}`);
  ok(`규모미정 ${text}`, calc.sizeUnknown === true);
}
// 라운드521: 에어컨 설치도 1개 함의로 규모 확정+확인 필요 (커튼·욕실 문 전례)
ok('에어컨 1개 함의', (() => { const { r, calc } = intake('에어컨 설치'); return r.trade === 'repair' && !calc.sizeUnknown && r.patch.needsCheck === true; })());
// 라운드495: 욕실 문은 1개 함의로 규모 확정+확인 필요 (방문·현관문 전례, 옛 389만 과대 해소)
ok('욕실 문 1개 함의', (() => { const { r, calc } = intake('욕실 문 교체'); return r.trade === 'carpentry' && !calc.sizeUnknown && r.patch.needsCheck === true; })());
ok('에어컨 철거는 철거', intake('에어컨 철거').r.trade === 'demolition');
// 라운드326·337: 커튼은 창호 전체가 아니라 단독 수선 1개 함의, 인터폰도 1개 함의로 규모 확정
ok('커튼 단독 1개 함의', (() => { const { r, calc } = intake('커튼 설치'); return r.trade === 'repair' && !calc.sizeUnknown; })());
ok('인터폰 1개 함의', (() => { const { r, calc } = intake('인터폰 교체'); return r.trade === 'electric' && !calc.sizeUnknown; })());
// 라운드18: 방문·현관문은 1개 함의로 규모가 확정되고 규모확인 경고가 붙는다 (과차단 해소)
for (const text of ['방문 교체 견적', '현관문 교체']) {
  const { r, calc } = intake(text);
  ok(`1개 함의 ${text}`, r.trade === 'carpentry' && !calc.sizeUnknown && !!r.patch.scaleWarning, `${r.trade} ${calc.sizeUnknown}`);
}
ok('문 3개 규모 확정', (() => { const { r, calc } = intake('문 3개 교체'); return r.trade === 'carpentry' && !calc.sizeUnknown; })());
// 라운드39: 수전만·샤워기만 단독 교체도 1개 함의로 규모 확정+규모확인 경고 (P2 과차단 해소)
ok('샤워기 1개 함의', (() => { const { r, calc } = intake('샤워기 교체'); return r.trade === 'plumbing' && !calc.sizeUnknown && !!r.patch.scaleWarning; })());
ok('방문 견적은 상담', intake('방문 견적 가능할까요').r.trade === 'unclassified');
for (const text of ['누수 점검만 해주세요', '상담 가능할까요']) {
  const { r, c, calc } = intake(text);
  ok(`문의 후보 ${text}`, r.trade === 'unclassified' && r.candidates.length >= 2 && r.inquiryOnly === true);
  ok(`문의 게이트 ${text}`, !docGate(c, calc, 'quote').ok);
}
ok('후보 함수', tradeCandidates('누수 점검').includes('plumbing'));

// ── 부정문·부분수량 정확 반영 ──
for (const [text, price] of [
  ['도배 24평 장판은 안 해요', 105], ['장판만 24평 도배 안 함', 114],
  ['24평 도배 실크 말고 합지', 105], ['24평 강마루 말고 장판', 114],
  ['욕실 올철거 말고 덧방 1칸', 170], ['폐기물 빼고 철거만 24평', 151],
  ['욕실 2칸 중 1칸만 리모델링', 389], ['욕실 두 칸 중 한 칸만 리모델링', 389],
]) {
  const { c, calc } = intake(text);
  ok(`부정/부분 ${text}`, calc.clientPrice === price, `${calc.clientPrice}!=${price}`);
  ok(`부정 게이트 열림 ${text}`, docGate(c, calc, 'quote').ok);
}
ok('폐기물 제외가 포함보다 싸다', intake('폐기물 빼고 철거만 24평').calc.clientPrice < intake('24평 철거 폐기물 포함').calc.clientPrice);
ok('도배만 문자 제목', estimateSms(intake('24평 합지 도배만').c, intake('24평 합지 도배만').calc).includes('24평 도배 건'));
ok('덧방 문자 범위', (() => { const { c, calc } = intake('욕실 덧방 1칸'); return estimateSms(c, calc).includes('덧방으로 새 타일'); })());

// ── 부분철거·규모 오타·미분류 게이트 ──
for (const text of ['24평 부분 철거', '24평 철거 천장만', '주방 32m 교체', '욕실 10칸 리모델링', '240평 철거']) {
  const { r, c, calc } = intake(text);
  ok(`범위확인 ${text}`, !!r.patch.scopeCheck?.question);
  ok(`범위 게이트 ${text}`, !docGate(c, calc, 'quote').ok);
}
ok('주방 320cm 통과', (() => { const { r, c, calc } = intake('주방 320cm 교체'); return !r.patch.scopeCheck && docGate(c, calc, 'quote').ok; })());
ok('엘베 선행 어순', intake('엘베 없는 5층 24평 철거').r.trade === 'demolition');
{
  const c = mk('unclassified', { sizeValue: '24', sizeUnit: '평' });
  const calc = computeEstimate(c);
  ok('미분류 규모 있어도 차단', !docGate(c, calc, 'quote').ok);
  ok('미분류 라벨 비노출', !/미분류|내용 입력 시 자동 분류/.test(estimateSms(c, calc) + quoteText(buildQuote(c, calc))));
}

// ── copyGuard 동의어·띄어쓰기·audience ──
ok('동의어 차단', clientDocForbidden('순이익 40% 수수료10%').length >= 2);
ok('띄어쓰기 차단', clientDocForbidden('원 가 100 마 진 40').join() === '원가,마진');
ok('손님 일당 차단', !copyGateForText('기공 일당 22만').ok);
ok('인부 일당 허용', copyGateForText('일당 22만원 지급', { client: false }).ok);
ok('석면 안전 문구 허용', copyGateForText('석면 조사 후 작업합니다').ok);
{
  const c = mk('demolition', { sizeValue: '24', sizeUnit: '평', title: '순이익 40% 수수료10%',
    extraLines: [{ id: 'x', name: '순이익 확보용 추가', amount: 10, clientDelta: 57, agreed: true }] });
  const calc = computeEstimate(c);
  const q = quoteText(buildQuote(c, calc));
  ok('제목·추가작업 내부어 비노출', !/순이익|수수료/.test(q));
  const log = { item: '소개료 지급분', reason: '순이익 때문', amount: 10 };
  ok('변동 문자 내부어 비노출', !/소개료|순이익/.test(changeMessage(c, calc, log)));
}

// ── 지급계획 ──
{
  const c1 = mk('demolition', { sizeValue: '24', sizeUnit: '평', paymentPlan: { deposit: 0, mid: 50, balance: 50 } });
  const q1 = buildQuote(c1, computeEstimate(c1));
  ok('계약금0 문구', q1.paymentText.includes('중도금 50%') && !q1.paymentText.includes('완료 후 전액'));
  const c2 = mk('demolition', { sizeValue: '24', sizeUnit: '평', paymentPlan: { deposit: 50, mid: 50, balance: 0 } });
  const calc2 = computeEstimate(c2);
  const paySum = calc2.payments.deposit.amount + calc2.payments.mid.amount + calc2.payments.balance.amount;
  ok('지급 합계 = 최종가', paySum === Math.round(calc2.finalPrice), `${paySum}!=${calc2.finalPrice}`);
  const c3 = mk('demolition', { sizeValue: '24', sizeUnit: '평', paymentPlan: { deposit: 10, mid: 10, balance: 10 } });
  ok('비율 합계 게이트', !docGate(c3, computeEstimate(c3), 'quote').ok);
}

// ── 공정 담수 48h·복합 ──
{
  const c = mk('bathroom', { sizeValue: '1', sizeUnit: '칸', startDate: '2026-12-20' });
  const calc = computeEstimate(c);
  const plans = buildDayPlans({ c, calc, workDays: calc.workDays, startDate: '2026-12-20', crew: [], trade: 'bathroom' });
  const tileDay = plans.findIndex((p) => p.work.some((w) => w.includes('타일 붙임')));
  const waitDay = plans.findIndex((p) => p.phase.includes('담수 대기'));
  ok('담수 대기 후 타일', waitDay >= 0 && tileDay > waitDay);
  ok('담수 확인 1회', plans.filter((p) => p.work.some((w) => /담수.*확인/.test(w))).length === 1);
  const c2 = mk('combined', { sizeValue: '24', sizeUnit: '평', startDate: '2026-12-20', subScopes: ['bathroom', 'wallpaper', 'floor'] });
  const calc2 = computeEstimate(c2);
  const plans2 = buildDayPlans({ c: c2, calc: calc2, workDays: calc2.workDays, startDate: '2026-12-20', crew: [], trade: 'combined' });
  ok('복합 첫날 철거·방수', plans2[0].phase.includes('철거'));
  ok('복합 단계 소실 없음', plans2.some((p) => p.phase.includes('담수 대기')) && plans2.some((p) => p.phase.includes('도배')));
}

// ── P2: 극소·입금·날짜·백업 ──
{
  const c = mk('demolition', { sizeValue: '24', sizeUnit: '평', calledPrice: '0.5' });
  ok('극소 호출가 차단', !docGate(c, computeEstimate(c), 'quote').ok);
}
ok('입금 100원 거부', !parseManwonInput('100원').ok);
ok('입금 0.04만원 거부', !parseManwonInput('0.04만원').ok);
ok('입금 99999 확인요구', !parseManwonInput('99999').ok);
ok('입금 100000원=10만', parseManwonInput('100000').amount === 10);
ok('입금 상한', addPayment([], { amount: 1e12 })[0].amount <= 1e7);
{
  const c = mk('demolition', { sizeValue: '24', sizeUnit: '평', contractDate: '2999-01-01', completedDate: '2020-01-01', paid: 0 });
  ok('내용증명 날짜 게이트', !docGate(c, computeEstimate(c), 'cert').ok);
  const c2 = mk('demolition', { sizeValue: '24', sizeUnit: '평', startDate: '2026-13-45', workDays: 9999 });
  ok('무효 착공일 게이트', !docGate(c2, computeEstimate(c2), 'quote').ok);
  const dirty = sanitizeStoredCase({ ...mk('demolition', { sizeValue: '24', sizeUnit: '평' }),
    startDate: '2026-13-45', workDays: 9999,
    extraLines: [{ id: 'x', name: '추가', amount: 1e308, clientDelta: 1e308, agreed: true }],
    surveyAmounts: { a: 1000000 } });
  ok('백업 날짜 정리', dirty.startDate === '' && dirty.workDays === '');
  ok('백업 금액 클램프', dirty.extraLines[0].amount <= 10000 && dirty.surveyAmounts.a <= 10000);
  const calc = computeEstimate(dirty);
  ok('오염 후 가격 상식', calc.clientPrice < 30000, `${calc.clientPrice}`);
}
ok('음수 단가 차단', mergeRates(DEFAULT_RATES, { labor: { skilled: -999 } }).labor.skilled === DEFAULT_RATES.labor.skilled);
ok('공유 rates 화이트리스트', (() => {
  const payload = buildSharePayload({ cases: [], settings: { rates: { labor: { skilled: 22 }, apiKey: 'x' } } });
  return !JSON.stringify(payload).includes('apiKey');
})());

// ── 정확도 번들A ──
ok('앵커 k25', JSON.stringify(RATE_BOOK.demolition.segmentFactorAnchors.map((a) => [a.pyung, a.factor])) === JSON.stringify([[10, 1.07], [20, 1.077], [30, 1.007], [38, 0.942], [70, 0.98]]));
ok('기울기 0.25%/평', RATE_BOOK.demolition.multiDaySlope === 0.0025);
ok('4일+ 계수', RATE_BOOK.demolition.fourDayFactor === 1.078);
ok('캡·원복 미변경', RATE_BOOK.demolition.jumpCapRate === 0.15 && RATE_BOOK.demolition.restoreTradeFactor === 1.17);
ok('DURATION_Q 재산출', read('src/lib/engine/interval.js').includes('oneDay: [0.59, 0.79, 1.03, 1.2, 1.6]'));
{
  const price = (pyung, dur, days, ver = 3) => {
    const c = mk('demolition', { sizeValue: String(pyung), sizeUnit: '평', demolition: { durationKind: dur, expectedDays: days } });
    c.calibrationVersion = ver;
    return computeEstimate(c).clientPrice;
  };
  ok('3일 이하 기존 유지', price(30, 'multiDay', 3) === price(30, 'multiDay', 0));
  ok('4일+ 반영', price(30, 'multiDay', 4) > price(30, 'multiDay', 3));
  ok('일수만 4일 반영', price(30, undefined, 4) > price(30, undefined, 0));
  ok('기존 현장 고정', price(30, 'multiDay', 4, 2) === price(30, 'multiDay', 0, 2));
  for (const dur of ['oneDay', 'twoDay', 'multiDay']) {
    let flat = 0; let prev = price(60, dur, 0);
    for (let p = 61; p <= 130; p += 1) { const cur = price(p, dur, 0); if (cur === prev) flat += 1; ok(`단조 ${dur} ${p}`, cur >= prev); prev = cur; }
    ok(`60평+ 평탄 최대 1평 ${dur}`, flat <= 1, `flat=${flat}`);
  }
}
{
  // 폐기물·지원금 게이트: 20평+ 하루/이틀 미답 차단, 별도 답이면 제외 가격으로 열림
  const c = mk('demolition', { sizeValue: '24', sizeUnit: '평', demolition: { durationKind: 'oneDay' } });
  ok('폐기물 미답 게이트', !docGate(c, computeEstimate(c), 'quote').ok);
  const c2 = mk('demolition', { sizeValue: '24', sizeUnit: '평', placeAnswer: 'residential', demolition: { durationKind: 'oneDay' }, survey: { wasteExcluded: true, subsidyBasis: 'none' } }); // 라운드29 축 분리 + 라운드32 장소 답
  const calc2 = computeEstimate(c2);
  ok('폐기물 별도 열림·가격 하락', docGate(c2, calc2, 'quote').ok && calc2.clientPrice < computeEstimate(c).clientPrice);
  // 원복 부분힌트 게이트
  const c3 = mk('demolition', { sizeValue: '24', sizeUnit: '평', notes: '상가 원상복구 가벽 철거' });
  ok('원복 부분힌트 게이트', !docGate(c3, computeEstimate(c3), 'quote').ok);
  const c4 = mk('demolition', { sizeValue: '24', sizeUnit: '평', notes: '상가 원상복구 가벽 철거', demolition: { restoreScopeChecked: true, scopeConfirmed: true } });
  ok('원복 확인 후 열림', !docGate(c4, computeEstimate(c4), 'quote').missing.some((m) => m.includes('일부만 복구')));
  // 유사사례 중앙값 비교 제거
  const ref = similarCases(c, computeEstimate(c), [
    { trade: 'demolition', sizeValue: '24', sizeUnit: '평', finalPrice: 200, title: 'a' },
    { trade: 'demolition', sizeValue: '30', sizeUnit: '평', finalPrice: 300, title: 'b' },
  ]);
  ok('유사사례 중앙값 비교 없음', !ref || !/가운데|보다 \d+만/.test(ref.summary || ''));
}

// ── UX 구조 (정적 검사) ──
{
  const profit = read('src/components/tabs/ProfitTab.jsx');
  ok('4단계 ±버튼', profit.includes('부를 금액 조절') && profit.includes('commitCalled'));
  ok('입금 카드 펼침·상단', !profit.includes('<SectionCard fold title="입금 기록') && profit.indexOf('입금 기록 · 받을 돈') < profit.indexOf('<MarketBandCard'));
  ok('깎자고 펼침·상단', !profit.includes('fold num="3" title="③ 손님이 깎자고') && profit.indexOf('손님이 깎자고 할 때') < profit.indexOf('<MarketBandCard'));
  const build = read('src/components/tabs/BuildTab.jsx');
  ok('5단계 선택입력 접힘', build.includes('인부 안내에 넣을 것 (있을 때만)'));
  ok('잔금 체크 단일 경로', (build.match(/label=\{`잔금/g) || []).length === 1 && build.includes('하나의 원장'));
  const doc = read('src/components/tabs/DocTab.jsx');
  ok('글 모음 미리보기 위', doc.indexOf('손님·인부에게 보낼 글 모음') < doc.indexOf('{/* 견적서 미리보기 */}'));
  const est = read('src/components/tabs/EstimateTab.jsx');
  ok('확인 카드', est.includes('보내기 전 확인할 것') && est.includes('예상 일수') && est.includes('지원금 뺀 금액으로 이미 말했어요'));
  const info = read('src/components/tabs/InfoTab.jsx');
  ok('미분류 후보 버튼', info.includes('혹시 이건가요?') && info.includes('tradeCandidates'));
}

if (errors.length) {
  console.error(`round13 실패 ${errors.length}/${count}\n` + errors.join('\n'));
  process.exit(1);
}
console.log(`round13 통과 ${count}건`);
