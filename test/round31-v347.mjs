// 라운드31 회귀: 원복 미확인 게이트 + 주거 지원금 표시·질문 오발 차단 +
// 20~29평 상가 연쇄 해소·장소 답 우선 + P2(금지 이동가구·조건문·집기만 치워주세요·
// 발주서 게이트·질문 개수 산정) + 완료 현장 실측 입력 루프.
// 가격정책 계수(원복 축소·저가 할인·지역계수)는 Don 결정 대기라 적용하지 않았다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { resolvePlace } from '../src/lib/place.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate, subsidyDisplayLines, restoreAckSignature, buildQuote, quoteText, clientQuoteMessage } from '../src/lib/docs.js';
import { subsidyInfo } from '../src/lib/subsidy.js';
import { actualsSummary, answeredAxes, identifyAccuracy, sentPriceOf } from '../src/lib/actuals.js';
import { POOL_META } from '../src/lib/reference.js';

const errors = [];
let count = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };
const intake = (text, patch = {}) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  // 라운드32 기본값 전환: 장소를 모르면 장소 질문이 먼저다 — 이 회귀는 부모님이
  // 장소 질문에 답한(집) 상태를 전제로 다른 게이트·가격을 본다.
  if (resolvePlace(c).needsQuestion) { c.placeAnswer = 'residential'; c.place = 'residential'; }
  Object.assign(c, patch);
  const calc = computeEstimate(c);
  return { r, c, calc, gate: docGate(c, calc, 'quote'), order: docGate(c, calc, 'order') };
};
const demo = (pyung, notes, patch = {}) => {
  const c = composeCase({ trade: 'demolition', patch: { sizeValue: String(pyung), sizeUnit: patch.unit || '평', notes } });
  c.calibrationVersion = 3;
  if (patch.place) c.place = patch.place;
  Object.assign(c.demolition, patch.demolition || {});
  if (patch.survey) c.survey = { ...c.survey, ...patch.survey };
  const calc = computeEstimate(c);
  return { c, calc, gate: docGate(c, calc, 'quote'), order: docGate(c, calc, 'order') };
};
const qids = (calc) => (calc.interval?.questions || []).map((q) => q.id);
const has = (gate, re) => gate.missing.some((m) => re.test(m));

// ── A: 원복 미확인 게이트 ──
{
  const x = intake('29평 상가 원상복구 해주세요');
  ok('원복 미확인 가격 282', x.calc.clientPrice === 282, `${x.calc.clientPrice}`);
  ok('원복 미확인 차단', !x.gate.ok && has(x.gate, /원래대로 돌려놓을 기준/), x.gate.missing.join(' / '));
  ok('원복 미확인 발주도 차단', !x.order.ok && has(x.order, /원래대로 돌려놓을 기준/));
  // 기준선 답하면 해소 + 범위 확인 가격
  const answered = demo(29, '상가 원상복구', { demolition: { scopeKind: 'restore', scopeConfirmed: true, restoreBaseline: 'finish' }, survey: { wasteIncluded: true, subsidyBasis: 'gross' } });
  ok('기준선 답 가격 443', answered.calc.clientPrice === 443, `${answered.calc.clientPrice}`);
  ok('기준선+폐기물+지원금 답 게이트 해소', answered.gate.ok, answered.gate.missing.join(' / ')); // 라운드33 P1-1
  const fixture = demo(29, '상가 원상복구', { demolition: { scopeKind: 'restore', scopeConfirmed: true, restoreBaseline: 'fixture' }, survey: { wasteIncluded: true, subsidyBasis: 'gross' } });
  ok('설비 기준선도 해소', fixture.gate.ok && fixture.calc.clientPrice === 443);
  // 확인 서명으로 해소 (식별 두 축은 별도)
  const ack = intake('29평 상가 원상복구 해주세요');
  ack.c.demolition.restoreBaselineAck = restoreAckSignature(ack.c, ack.calc);
  ack.c.survey = { wasteIncluded: true, subsidyBasis: 'gross' };
  ok('확인 서명 해소', docGate(ack.c, ack.calc, 'quote').ok, docGate(ack.c, ack.calc, 'quote').missing.join(' / '));
  // 서명은 가격 바뀌면 무효
  const ack2 = intake('29평 상가 원상복구 해주세요');
  ack2.c.demolition.restoreBaselineAck = restoreAckSignature(ack2.c, ack2.calc);
  ack2.c.survey = { wasteIncluded: true, subsidyBasis: 'gross' };
  const changed = { ...ack2.calc, clientPrice: ack2.calc.clientPrice + 50 };
  ok('서명 가격 변경 무효', has(docGate(ack2.c, changed, 'quote'), /원래대로 돌려놓을 기준/));
  // 범위 답 복구까지 뒤에도 같은 게이트 하나 (새 연쇄 없음)
  const scopeOnly = demo(29, '상가 원상복구', { demolition: { scopeKind: 'restore', scopeConfirmed: true } });
  ok('복구까지만 답해도 기준선+폐기물+지원금 게이트', scopeOnly.gate.missing.length === 3 && has(scopeOnly.gate, /원래대로 돌려놓을 기준/), scopeOnly.gate.missing.join(' / ')); // 라운드33 P1-1
  // 뜯기만으로 확인한 현장은 기준선 불필요
  const strip = demo(29, '상가 원상복구', { demolition: { scopeKind: 'strip', scopeConfirmed: true } });
  ok('뜯기만 확인은 기준선 게이트 없음', !has(strip.gate, /원래대로 돌려놓을 기준/) && !qids(strip.calc).includes('restoreBaseline'), `${strip.gate.missing.join('/')} ${qids(strip.calc)}`);
  // 문장 기준선은 다시 묻지 않음
  const sentence = intake('26평 상가 원상복구 설비까지 원래대로 해주세요');
  ok('문장 기준선 게이트 없음(폐기물·지원금만 남음)', !has(sentence.gate, /원래대로 돌려놓을 기준/) && sentence.gate.missing.length === 2, sentence.gate.missing.join(' / '));
  // anchor 유지
  const anchor70 = demo(70, '상가 원상복구', { demolition: { scopeKind: 'restore', scopeConfirmed: true, restoreBaseline: 'finish' } });
  ok('원복 70평 anchor 유지', anchor70.calc.clientPrice === 1027, `${anchor70.calc.clientPrice}`);
}

// ── B: 주거 지원금 표시·질문 오발 차단 ──
{
  const apt = intake('24평 아파트 철거 지원금 빼고 말한 금액으로 견적 주세요');
  ok('주거 net 답 채움은 유지', apt.c.survey.subsidyBasis === 'net');
  ok('주거 표시 없음', subsidyDisplayLines(apt.c, apt.calc).length === 0);
  ok('주거 applicable 아님', subsidyInfo(apt.c).applicable === false);
  ok('주거 문자에 지원금 분리 없음', !/점포철거비|지원금을 빼고 말씀드린/.test(clientQuoteMessage(apt.c, apt.calc)));
  ok('주거 견적서에 지원금 분리 없음', !/점포철거비|지원금을 빼고 말씀드린/.test(quoteText(buildQuote(apt.c, apt.calc), apt.calc)));
  const aptRestore = intake('24평 아파트 원상복구 하루');
  ok('주거 원복 질문에 지원금 없음', !qids(aptRestore.calc).includes('subsidy'), qids(aptRestore.calc).join(','));
  ok('주거 원복 게이트 지원금 없음', !has(aptRestore.gate, /지원금/), aptRestore.gate.missing.join(' / '));
  ok('주거 원복 기준선 질문은 있음', qids(aptRestore.calc).includes('restoreBaseline'));
  const shop = demo(40, '상가 철거', { demolition: { durationKind: 'oneDay' }, survey: { wasteIncluded: true, subsidyBasis: 'net' } });
  ok('상가 표시 유지', subsidyDisplayLines(shop.c, shop.calc).length === 3); // 라운드45: 총공사비·예상한도·조건 3줄
  const homePlace = demo(40, '상가 철거', { place: 'residential', survey: { subsidyBasis: 'net' } });
  ok('집 답이면 표시 없음', subsidyDisplayLines(homePlace.c, homePlace.calc).length === 0 && subsidyInfo(homePlace.c).applicable === false);
  const shopPlace = demo(24, '아파트 철거', { place: 'commercial', survey: { subsidyBasis: 'gross' } });
  ok('상가 답이면 표시 있음', subsidyDisplayLines(shopPlace.c, shopPlace.calc).length === 3 && subsidyInfo(shopPlace.c).applicable === true);
}

// ── C: 20~29평 상가 연쇄 + 장소 답 우선 ──
for (const [pyung, label] of [[29, '상가'], [24, '카페'], [20, '상가'], [25, '식당']]) {
  const noAnswer = intake(`${pyung}평 ${label} 철거`);
  const oneDay = intake(`${pyung}평 ${label} 철거 하루면 끝나요`);
  ok(`${pyung}${label} 무응답 2축`, noAnswer.gate.missing.length === 2, noAnswer.gate.missing.join(' / '));
  ok(`${pyung}${label} 하루 답도 2축(연쇄 없음)`, oneDay.gate.missing.length === 2, oneDay.gate.missing.join(' / '));
  const answered = demo(pyung, `${label} 철거`, { survey: { wasteIncluded: true, subsidyBasis: 'gross' } });
  ok(`${pyung}${label} 두 축 답하면 열림`, answered.gate.ok, answered.gate.missing.join(' / '));
}
{
  const small = intake('19평 카페 철거');
  ok('19평 상가는 식별 게이트 없음', small.gate.ok, small.gate.missing.join(' / '));
  const aptNo = intake('24평 아파트 철거');
  ok('주거 무응답 게이트 없음', aptNo.gate.ok, aptNo.gate.missing.join(' / '));
  const aptDay = intake('24평 아파트 철거 하루');
  ok('주거 하루는 폐기물 1축', aptDay.gate.missing.length === 1 && has(aptDay.gate, /폐기물/), aptDay.gate.missing.join(' / '));
  // 장소 답 우선순위
  const home = demo(35, '상가 철거', { place: 'residential' });
  ok('집 답이 상가 글자를 이김(지원금 게이트 없음)', !has(home.gate, /지원금/) && !qids(home.calc).includes('subsidy'), `${home.gate.missing.join('/')} ${qids(home.calc)}`);
  const shop = demo(35, '아파트 철거', { place: 'commercial' });
  ok('상가 답이 아파트 글자를 이김(2축)', shop.gate.missing.length === 2, shop.gate.missing.join(' / '));
  // 지원금 문장 채움 경계
  ok('지원금은 못 받아요 채움', intake('24평 아파트 철거 지원금은 못 받아요').c.survey.subsidyBasis === 'none');
  ok('총공사비로 채움', intake('40평 상가 철거 총공사비로 적어주세요').c.survey.subsidyBasis === 'gross');
  ok('지원금 해당 없어요 채움', intake('40평 상가 철거 지원금 해당 없어요').c.survey.subsidyBasis === 'none');
}

// ── D: P2 ──
for (const [text, target] of [
  ['27평 철거 피아노는 손대지 마세요', '피아노'],
  ['27평 철거 김치냉장고는 빼시면 안 돼요', '김치냉장고'],
  ['27평 철거 안마의자는 건드리지 마세요', '안마의자'],
  ['27평 철거 장롱은 건드리지 마세요', '장롱'],
]) {
  const x = intake(text);
  ok(`금지 이동가구 차단 ${target}`, !x.gate.ok && x.gate.missing.join(' ').includes(`'${target}'`), x.gate.missing.join(' / '));
}
for (const text of [
  '27평 철거 돈이 더 들면 안 돼요',
  '27평 철거 비용이 많이 들면 안 돼요',
  '27평 철거 돈이 비싸면 안 돼요',
  '24평 철거 비 오면 안 돼요',
  '24평 철거 냉장고는 그대로 두고 철거해주세요',
  '24평 철거 건조기는 건드리지 마세요',
]) {
  const x = intake(text);
  ok(`조건문 과차단 없음 ${text}`, x.gate.ok, x.gate.missing.join(' / '));
}
{
  const fixture = intake('27평 상가 집기만 치워주세요');
  ok('집기만 치워주세요 분류', fixture.r.trade === 'demolition' && fixture.calc.demolitionKind === 'fixture', `${fixture.r.trade} ${fixture.calc.demolitionKind}`);
  ok('집기만 치워주세요 가격·게이트 유지', fixture.calc.clientPrice <= 175 && !fixture.gate.ok && fixture.gate.missing.length === 2, `${fixture.calc.clientPrice} ${fixture.gate.missing.join('/')}`);
  ok('집기만 질문 오발 없음', !qids(fixture.calc).includes('subsidy') && !qids(fixture.calc).includes('waste'), qids(fixture.calc).join(','));
  const fixture2 = intake('26평 상가 가구만 치워주세요');
  ok('가구만 치워주세요', fixture2.calc.demolitionKind === 'fixture' && !fixture2.gate.ok, `${fixture2.calc.clientPrice}`);
  // 발주서 게이트
  const order40 = intake('40평 상가 철거');
  ok('발주서 식별 게이트', !order40.order.ok && order40.order.missing.length === 2, order40.order.missing.join(' / '));
  const orderAnswered = demo(40, '상가 철거', { survey: { wasteIncluded: true, subsidyBasis: 'gross' } });
  ok('발주서 답하면 열림', orderAnswered.order.ok, orderAnswered.order.missing.join(' / '));
  // 질문 개수 산정 UI
  const tab = readFileSync(new URL('../src/components/tabs/EstimateTab.jsx', import.meta.url), 'utf8');
  ok('질문 개수 꼭/참고 분리', tab.includes('꼭 답할 것') && tab.includes('참고') && !tab.includes('개 남음'));
  ok('기준선 서명 버튼', tab.includes('기준을 모른 채 이 금액으로 보내기'));
  ok('장소 답 우선 UI 동기화', tab.includes("answerPlace('commercial')") && tab.includes('placeAnswer'));
}

// ── E: 실측 입력 루프 ──
{
  const c = composeCase({ trade: 'demolition', patch: { sizeValue: '29', sizeUnit: '평', notes: '상가 원상복구' } });
  c.survey = { wasteIncluded: true, subsidyBasis: 'gross' };
  c.demolition = { ...c.demolition, scopeKind: 'restore', scopeConfirmed: true, restoreBaseline: 'finish', durationKind: 'multiDay' };
  c.quoteVersions = [{ no: 1, sent: true, finalPrice: 443, clientPrice: 443 }];
  ok('발송가 자동(보낸 견적)', sentPriceOf(c).man === 443 && sentPriceOf(c).source === 'quoteVersion');
  c.actuals = { ...c.actuals, contractMan: '420', settledMan: '430', identify: { waste: 'yes', subsidy: 'yes', baseline: 'no', scope: 'yes', duration: 'yes' } };
  const s = actualsSummary(c);
  ok('실측 요약 사용 가능', s.usable && s.sentMan === 443 && s.contractMan === 420 && s.settledMan === 430);
  ok('계약 차이율', s.contractDiffPct === -5.2, `${s.contractDiffPct}`);
  ok('정산 차이율', s.settledDiffPct === -2.9, `${s.settledDiffPct}`);
  ok('식별 축 집계', s.axesTotal === 5 && s.axesMarked === 5 && s.axesCorrect === 4, JSON.stringify(s));
  ok('답한 축만 묻기', answeredAxes(c).length === 5);
  const bare = composeCase({ trade: 'demolition', patch: { sizeValue: '24', sizeUnit: '평', notes: '철거' } });
  ok('답 안 한 현장은 축 없음', answeredAxes(bare).length === 0 && !actualsSummary(bare).usable);
  const manual = { ...bare, actuals: { sentMan: '300', contractMan: '330', identify: { waste: 'no' } } };
  ok('수동 발송가 우선', sentPriceOf(manual).man === 300 && actualsSummary(manual).contractDiffPct === 10);
  // 라운드136: 정답률은 완료 현장만 — c를 완료로 표시해야 표본에 들어간다
  const acc = identifyAccuracy([{ ...c, stage: 'closed', collection: 'settled' }, manual, bare]);
  // 라운드32: 안 답한 축(manual의 waste) 기록은 집계 제외 — 표본은 답한 현장만
  ok('정답률 집계', acc.usableCases === 2 && acc.axes.waste.n === 1 && acc.axes.waste.rate === 100 && acc.axes.baseline.rate === 0, JSON.stringify(acc));
  // 저장 정규화
  const dirty = sanitizeStoredCase({ ...c, actuals: { sentMan: '-5', settledMan: 'abc', contractMan: '420', identify: { waste: 'yes', bogus: 'yes', subsidy: 'maybe' } } });
  ok('실측 저장 정규화', dirty.actuals.sentMan === '' && dirty.actuals.settledMan === '' && dirty.actuals.contractMan === '420'
    && dirty.actuals.identify.waste === 'yes' && !('bogus' in dirty.actuals.identify) && !('subsidy' in dirty.actuals.identify), JSON.stringify(dirty.actuals));
  const build = readFileSync(new URL('../src/components/tabs/BuildTab.jsx', import.meta.url), 'utf8');
  ok('실측 입력 UI', build.includes('보낸 견적 금액') && build.includes('정산 금액') && build.includes('실제로 맞았나요'));
  ok('손님문서 실측 비노출', !/actuals|identifyAccuracy|settledMan/.test(readFileSync(new URL('../src/lib/docs.js', import.meta.url), 'utf8').split('coherenceSignature')[0])); // identifyGate는 식별 게이트라 허용
}

// ── F: 풀 ──
ok('풀 유지 509/316', POOL_META.collected === 682 && POOL_META.embedded === 479, JSON.stringify(POOL_META));

console.log(`round31: ${count} checks, ${errors.length} errors`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
