// 라운드30 회귀: 구조 신호 면제 구멍(정도/남짓/짜리/규모·㎡) + 식별 답 가격 연결
// (지원금 총액/차감 분리·원복 기준선 표시/구간 차등·트리거 재설계) + 금지 표적 보존
// + 집기만/가구만 분류 + 카드 문구·중복 해소.
// 가격정책 계수(원복 축소·저가 할인·지역계수)는 Don 결정 대기라 적용하지 않았다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { resolvePlace } from '../src/lib/place.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate, coherenceIssues, buildQuote, quoteText, subsidyDisplayLines } from '../src/lib/docs.js';
import { wholeScopeDeclaration, prohibitTargets } from '../src/lib/engine/text.js';
import { POOL_META } from '../src/lib/reference.js';

const errors = [];
let count = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };
const intake = (text) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  // 라운드32 기본값 전환: 장소를 모르면 장소 질문이 먼저다 — 이 회귀는 부모님이
  // 장소 질문에 답한(집) 상태를 전제로 다른 게이트·가격을 본다.
  if (resolvePlace(c).needsQuestion) { c.placeAnswer = 'residential'; c.place = 'residential'; }
  const calc = computeEstimate(c);
  return { r, c, calc, gate: docGate(c, calc, 'quote') };
};
const demo = (pyung, notes, patch = {}) => {
  const c = composeCase({ trade: 'demolition', patch: { sizeValue: String(pyung), sizeUnit: patch.unit || '평', notes } });
  c.calibrationVersion = 3;
  if (patch.place) c.place = patch.place;
  Object.assign(c.demolition, patch.demolition || {});
  if (patch.survey) c.survey = { ...c.survey, ...patch.survey };
  const calc = computeEstimate(c);
  return { c, calc, gate: docGate(c, calc, 'quote') };
};
const qids = (calc) => (calc.interval?.questions || []).map((q) => q.id);

// ── A: 선언 변형 — 정도/남짓/짜리/규모/㎡ 전체 선언 ──
ok('정도 선언', wholeScopeDeclaration('26평 정도 철거') === 26);
ok('남짓한 선언', wholeScopeDeclaration('26평 남짓한 상가 철거') === 26);
ok('짜리 선언', wholeScopeDeclaration('24평짜리 상가 철거') === 24);
ok('규모 선언', wholeScopeDeclaration('26평 규모 학원 철거') === 26);
ok('㎡ 선언 환산', wholeScopeDeclaration('132㎡ 상가 철거') === 40);
ok('㎡ 아파트 선언 환산', Math.abs(wholeScopeDeclaration('86㎡ 아파트 철거') - 26.1) < 0.2);
for (const [text, minPrice] of [
  ['26평 정도 철거 안방 붙박이장까지 철거해주세요', 240], // 종전 45만 부분 하이재크
  ['26평 남짓한 상가 철거 간판까지 떼어주세요', 240], // 종전 36만
  ['24평짜리 상가 철거 간판까지 떼어주세요', 240], // 종전 36만
  ['26평 규모 학원 철거 칠판까지 철거해주세요', 260], // 종전 184만 마감 할인
  ['132㎡ 상가 철거 간판까지 떼어주세요', 340],
  ['86㎡ 아파트 철거 붙박이장까지 철거해주세요', 260],
]) {
  const { calc, gate } = intake(text);
  ok(`선언변형 전체가격 ${text}`, calc.clientPrice >= minPrice, `${calc.clientPrice}<${minPrice}`);
  ok(`선언변형 과소열림 아님 ${text}`, gate.ok || calc.clientPrice >= minPrice, gate.missing.join(' / '));
}
{
  const legit = intake('24평 철거 거실 파티션만 철거해주세요');
  ok('정당한 만 유지', legit.gate.ok && legit.calc.clientPrice === 42, `${legit.calc.clientPrice}`);
  const adjacent = intake('24평 간판 철거해주세요');
  ok('규모 인접 품목 부분 유지', adjacent.gate.ok && adjacent.calc.clientPrice === 36, `${adjacent.calc.clientPrice} ${adjacent.gate.missing.join('/')}`);
  const manual = { title: '24평 가벽 철거', sizeValue: '24', sizeUnit: '평', rawInput: '파티션 철거', notes: '파티션 철거', demolition: { mode: 'partial' } };
  const calc = { clientPrice: 42, trade: 'demolition', demolitionKind: 'partial', marketBand: { min: 96, max: 576 } };
  ok('품목명사만으로 면제 안 됨', coherenceIssues(manual, calc).length > 0);
  const whole96 = { title: '24평 철거', sizeValue: '24', sizeUnit: '평', rawInput: '', demolition: {} };
  ok('전체 제목 96만 경계 차단', coherenceIssues(whole96, { clientPrice: 96, trade: 'demolition', marketBand: { min: 96, max: 576 } }).length > 0);
  const sqmCase = { title: '132㎡ 철거', sizeValue: '132', sizeUnit: '㎡', rawInput: '', demolition: {} };
  ok('㎡ 저가 전체 차단', coherenceIssues(sqmCase, { clientPrice: 100, trade: 'demolition', marketBand: { min: 160, max: 960 } }).length > 0);
  const explained = { ...whole96, survey: { subsidyBasis: 'net' } };
  ok('지원금 차감 답이면 저가 설명', coherenceIssues(explained, { clientPrice: 96, trade: 'demolition', marketBand: { min: 96, max: 576 } }).length === 0);
}

// ── B: 식별 트리거 재설계 — 기간 무응답·주거 오발·㎡·문장 답 ──
{
  const noAnswer = demo(40, '상가 철거');
  ok('40상가 기간 무응답 차단', !noAnswer.gate.ok && noAnswer.gate.missing.length === 2, noAnswer.gate.missing.join(' / '));
  const answered = demo(40, '상가 철거', { survey: { wasteIncluded: true, subsidyBasis: 'gross' } });
  ok('40상가 두 축 답하면 열림', answered.gate.ok, answered.gate.missing.join(' / '));
  const smallShop = intake('24평 카페 철거');
  // 라운드31: 20~29평 상가도 처음부터 2축 (연쇄 해소) — r30 과차단 없음 기대는 폐기
  ok('24카페 처음부터 2축', smallShop.gate.missing.length === 2, smallShop.gate.missing.join(' / '));
  const apt = demo(24, '아파트 철거', { demolition: { durationKind: 'oneDay' } });
  ok('주거 지원금 오발 없음', !qids(apt.calc).includes('subsidy') && apt.gate.missing.length === 1, `${qids(apt.calc)} ${apt.gate.missing.join('/')}`);
  const aptAnswered = demo(24, '아파트 철거', { demolition: { durationKind: 'oneDay' }, survey: { wasteIncluded: true } });
  ok('주거 폐기물만 답하면 열림', aptAnswered.gate.ok, aptAnswered.gate.missing.join(' / '));
  const sqm = demo(132, '상가 철거', { unit: '㎡', demolition: { durationKind: 'oneDay' } });
  ok('㎡ 식별 게이트', !sqm.gate.ok && sqm.gate.missing.length === 2, sqm.gate.missing.join(' / '));
  const sentence = intake('40평 상가 철거 하루면 끝나요');
  ok('문장 기간 답 채움', sentence.c.demolition.durationKind === 'oneDay' && sentence.calc.clientPrice === 255, `${sentence.c.demolition.durationKind} ${sentence.calc.clientPrice}`);
  const sentence2 = intake('24평 아파트 철거 하루');
  ok('문장 하루 답·주거 축 하나', sentence2.c.demolition.durationKind === 'oneDay' && sentence2.gate.missing.length === 1, sentence2.gate.missing.join(' / '));
  const multi = intake('40평 상가 철거 며칠 걸려요');
  ok('며칠 답 채움', multi.c.demolition.durationKind === 'multiDay');
  const place = demo(26, '철거', { place: 'residential', demolition: { durationKind: 'oneDay' } });
  ok('장소 답 주거 반영', !qids(place.calc).includes('subsidy') && place.gate.missing.length === 1, `${qids(place.calc)}`);
}

// ── C: 지원금 답 연결 — 분리 표시·구간 차등·문장 채움 ──
{
  const base = { demolition: { durationKind: 'oneDay' }, survey: { wasteIncluded: true } };
  const gross = demo(40, '상가 철거', { ...base, survey: { wasteIncluded: true, subsidyBasis: 'gross' } });
  const net = demo(40, '상가 철거', { ...base, survey: { wasteIncluded: true, subsidyBasis: 'net' } });
  const none = demo(40, '상가 철거', { ...base, survey: { wasteIncluded: true, subsidyBasis: 'none' } });
  ok('지원금 답 점가격 불변', gross.calc.clientPrice === net.calc.clientPrice && net.calc.clientPrice === none.calc.clientPrice);
  ok('net 구간 차등', net.calc.interval.median > gross.calc.interval.median, `${net.calc.interval.median}<=${gross.calc.interval.median}`);
  const grossLines = subsidyDisplayLines(gross.c, gross.calc).join(' ');
  const netLines = subsidyDisplayLines(net.c, net.calc).join(' ');
  ok('gross 총액 분리 표시', /총공사비:/.test(grossLines) && /예상 한도/.test(grossLines), grossLines);
  ok('net 총액 고정 표시', /^총공사비:/.test(netLines) && /나눠 적습니다/.test(netLines) && !/더해 확정/.test(netLines), netLines); // 라운드33 P1-5
  ok('none 표시', /지원금 없이 총액/.test(subsidyDisplayLines(none.c, none.calc).join(' ')));
  const doc = buildQuote(net.c, net.calc, null, null);
  ok('견적서 지원금 분리', quoteText(doc, net.calc).includes('총공사비:'));
  const sNet = intake('40평 상가 철거 지원금 빼고 말한 금액으로 견적 주세요');
  ok('문장 net 채움', sNet.c.survey.subsidyBasis === 'net' && !sNet.gate.missing.some((m) => /지원금/.test(m)), `${sNet.c.survey.subsidyBasis} ${sNet.gate.missing.join('/')}`);
  ok('지원금 문장 범위 오인 없음', !sNet.gate.missing.some((m) => /안 하기로/.test(m)), sNet.gate.missing.join(' / '));
  const sGross = intake('40평 상가 철거 지원금 신청할 거라 총액으로 적어주세요');
  ok('문장 gross 채움', sGross.c.survey.subsidyBasis === 'gross');
}

// ── D: 원복 기준선 — 표시·구간 차등, 점가격 anchor 유지 ──
{
  const mk = (baseline) => demo(24, '상가 원상복구', { demolition: { scopeKind: 'restore', scopeConfirmed: true, restoreBaseline: baseline } });
  const fixture = mk('fixture');
  const finish = mk('finish');
  ok('원복 점가격 anchor 유지', fixture.calc.clientPrice === 388 && finish.calc.clientPrice === 388, `${fixture.calc.clientPrice}/${finish.calc.clientPrice}`);
  ok('원복 구간 차등', fixture.calc.interval.median > finish.calc.interval.median, `${fixture.calc.interval.median}<=${finish.calc.interval.median}`);
  ok('원복 표시 차등', /설비까지 원래대로/.test(fixture.calc.targetSummary) && /마감 복구까지/.test(finish.calc.targetSummary), `${fixture.calc.targetSummary} / ${finish.calc.targetSummary}`);
  const anchor70 = demo(70, '상가 원상복구', { demolition: { scopeKind: 'restore', scopeConfirmed: true, restoreBaseline: 'finish' } });
  ok('원복 70평 anchor 유지', anchor70.calc.clientPrice === 1027, `${anchor70.calc.clientPrice}`);
  const sentence = intake('26평 상가 원상복구 설비까지 원래대로 해주세요');
  ok('문장 기준선 채움(폐기물·지원금 게이트 유지)', sentence.c.demolition.restoreBaseline === 'fixture' && !sentence.gate.missing.some((m) => /원래대로 돌려놓을 기준/.test(m)), `${sentence.c.demolition.restoreBaseline} ${sentence.gate.missing.join('/')}`);
  const sentence2 = intake('26평 상가 원상복구 임대인이 설비 원위치를 요구해요');
  ok('임대인 설비 원위치 채움', sentence2.c.demolition.restoreBaseline === 'fixture');
  const unanswered = intake('26평 상가 원상복구 해주세요');
  ok('원복 문장 기준선 질문 선표시', qids(unanswered.calc).includes('restoreBaseline'), qids(unanswered.calc).join(','));
}

// ── E: 금지 표적 보존 ──
ok('표적 추출 에어컨', prohibitTargets('거실 에어컨은 건드리지 마세요')[0] === '에어컨');
ok('표적 추출 시스템 에어컨', prohibitTargets('안방 시스템 에어컨은 건드리지 마세요')[0] === '시스템 에어컨');
ok('표적 추출 식기세척기', prohibitTargets('주방 식기세척기는 빼면 안 돼요')[0] === '식기세척기');
ok('표적 추출 비데', prohibitTargets('욕실 비데는 떼면 안 돼요')[0] === '비데');
for (const text of [
  '26평 철거 거실 에어컨은 건드리지 마세요',
  '26평 철거 안방 시스템 에어컨은 건드리지 마세요',
  '26평 철거 주방 식기세척기는 빼면 안 돼요',
  '26평 철거 욕실 비데는 떼면 안 돼요',
  '26평 철거 에어컨 건드리지 마세요',
  '26평 철거 식기세척기 빼면 안 돼요',
  '26평 철거 정수기는 빼면 안 돼요',
]) {
  const { gate } = intake(text);
  ok(`금지 표적 차단 ${text}`, !gate.ok && /건드리지 말라고/.test(gate.missing.join(' ')), gate.missing.join(' / '));
}
for (const text of [
  '24평 철거 비 오면 안 돼요',
  '24평 철거 늦으면 안 돼요',
  '24평 철거 돈이 비싸면 안 돼요',
  '24평 철거 건조기는 건드리지 마세요',
  '24평 철거 냉장고는 그대로 두고 철거해주세요',
]) {
  const { gate } = intake(text);
  ok(`정상 문장 과차단 없음 ${text}`, gate.ok, gate.missing.join(' / '));
}
{
  const { gate } = intake('24평 철거 우편함은 건드리지 마세요');
  ok('사전 밖 표적 정확', !gate.ok && gate.missing.join(' ').includes("'우편함'"), gate.missing.join(' / '));
}

// ── F: 집기만/가구만 ──
for (const text of ['24평 상가 집기만 빼주세요', '26평 상가 집기만 빼주시면 돼요', '26평 상가 가구만 반출해주세요', '26평 상가 철거 가구만 반출해주세요']) {
  const { r, calc, gate } = intake(text);
  ok(`집기만 분류 ${text}`, r.trade === 'demolition' && calc.demolitionKind === 'fixture' && calc.clientPrice <= 165, `${r.trade} ${calc.demolitionKind} ${calc.clientPrice}`);
  ok(`집기만 범위 답이 폐기물·지원금 면제 안 함 ${text}`, !gate.ok && gate.missing.length === 2, gate.missing.join(' / ')); // 라운드33 P1-1
}
{
  const noSize = intake('집기만 빼주세요');
  ok('집기만 규모 미정 차단', noSize.r.trade === 'demolition' && !noSize.gate.ok);
  const noSize2 = intake('가구만 반출해주세요');
  ok('가구만 규모 미정 차단', noSize2.r.trade === 'demolition' && !noSize2.gate.ok, noSize2.gate.missing.join(' / '));
  const whole = intake('26평 상가 집기만 빼고 철거해주세요');
  ok('집기 제외 전체는 fixture 아님', whole.calc.demolitionKind !== 'fixture', `${whole.calc.demolitionKind} ${whole.calc.clientPrice}`);
}

// ── G: 카드 문구·중복·장소 버튼 + 풀 ──
{
  const tab = readFileSync(new URL('../src/components/tabs/EstimateTab.jsx', import.meta.url), 'utf8');
  ok('카드 과장 문구 제거', !tab.includes('답하면 금액이 바로 다시 계산됩니다'));
  ok('카드 정직 문구', tab.includes('아래 질문에 답해야 견적을 보낼 수 있어요'));
  ok('장소 답 버튼', tab.includes("answerPlace('commercial')") && tab.includes('가게(상가)예요') && tab.includes('집이에요')); // 라운드32: 답은 placeAnswer로 기록
  ok('질문 중복 해소 안내', tab.includes('하나씩 답해 주세요')); // 라운드38: 기간 버튼을 질문 카드로 옮겨 구간 카드는 안내만
  ok('지원금 버튼 한 곳', (tab.match(/받아요 — 견적서엔 총액으로 적어요 \(지원금은 따로 받아요\)/g) || []).length === 1);
  const docs = readFileSync(new URL('../src/lib/docs.js', import.meta.url), 'utf8');
  ok('손님문서 내부축 비노출', !/subsidyBasis|restoreBaseline|disposalWonPerTon/.test(docs.split('coherenceSignature')[0]));
  ok('풀 유지', POOL_META.collected === 685 && POOL_META.embedded === 482, JSON.stringify(POOL_META));
}

console.log(`round30: ${count} checks, ${errors.length} errors`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
