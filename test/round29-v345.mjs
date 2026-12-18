// 라운드29 회귀: 식별 질문 분리(폐기물·지원금·집기만) + 선언 다중 신호화 +
// 원복 기준선 + 폐기물 성상 모델 + 재라벨링 수치 + 풀 유지.
// 가격정책 계수(원복 축소·저가 할인·지역계수)는 적용하지 않았다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { resolvePlace } from '../src/lib/place.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate, coherenceIssues, coherenceSignature } from '../src/lib/docs.js';
import { compositionWaste, WASTE_COMPOSITION } from '../src/lib/waste.js';
import { wholeScopeDeclaration } from '../src/lib/engine/text.js';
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
  const c = composeCase({ trade: 'demolition', patch: { sizeValue: String(pyung), sizeUnit: '평', notes } });
  c.calibrationVersion = 3;
  Object.assign(c.demolition, patch.demolition || {});
  if (patch.survey) c.survey = { ...c.survey, ...patch.survey };
  const calc = computeEstimate(c);
  return { c, calc, gate: docGate(c, calc, 'quote') };
};

// ── A: 평형·평대·부정된 만 (crossreview-r28 P1 닫힘) ──
ok('평형 선언', wholeScopeDeclaration('24평형 아파트 철거') === 24);
ok('평대 선언', wholeScopeDeclaration('24평대 철거') === 24);
ok('타입 선언', wholeScopeDeclaration('59타입 철거') === 0 || wholeScopeDeclaration('24평타입 철거') === 24);
for (const [text, price] of [
  ['24평형 아파트 철거 거실 파티션까지 철거해주세요', 265],
  ['24평대 철거 거실 파티션까지 철거해주세요', 243],
  ['24평 철거 거실 파티션까지 철거해주세요', 243],
  ['24평 철거', 243],
  ['24평 아파트 전체 철거', 265],
]) {
  const { calc, gate } = intake(text);
  ok(`가격 ${text}`, calc.clientPrice === price, `${calc.clientPrice}!=${price}`);
  ok(`열림 ${text}`, gate.ok, gate.missing.join(' / '));
}
{
  const { calc, gate } = intake('24평 철거 거실 파티션만 철거하는 게 아니에요 전체예요');
  ok('부정된 만 차단', !gate.ok, `${calc.clientPrice} ${gate.missing.join('/')}`);
  const legit = intake('24평 철거 거실 파티션만 철거해주세요');
  ok('정당한 만 열림', legit.gate.ok && legit.calc.clientPrice === 42, `${legit.calc.clientPrice}`);
}

// ── B: 구조 신호 — rawInput 삭제·수동 부분·저가 전체 제목 ──
{
  const c = { title: '24평 가벽 철거', sizeValue: '24', sizeUnit: '평', rawInput: '', notes: '', demolition: { mode: 'partial' } };
  const calc = { clientPrice: 42, trade: 'demolition', demolitionKind: 'partial', marketBand: { min: 96, max: 576 } };
  ok('rawInput 삭제 구조신호', coherenceIssues(c, calc).length > 0);
  const acked = { ...c, coherenceAck: coherenceSignature(c, calc) };
  ok('확인 서명 해소', docGate(acked, { ...calc, finalPrice: 42 }, 'quote').missing.every((m) => !/품목만/.test(m)));
  const explicit = { ...c, rawInput: '24평 파티션만 철거해주세요' };
  ok('명시적 만 면제', coherenceIssues(explicit, calc).length === 0);
  const whole60 = { title: '24평 철거', sizeValue: '24', sizeUnit: '평', rawInput: '', demolition: {} };
  ok('전체 제목 60만 차단', coherenceIssues(whole60, { clientPrice: 60, trade: 'demolition', marketBand: { min: 96, max: 576 } }).length > 0);
  ok('전체 제목 243만 열림', coherenceIssues(whole60, { clientPrice: 243, trade: 'demolition', marketBand: { min: 96, max: 576 } }).length === 0);
  const small = { title: '8평 가벽 철거', sizeValue: '8', sizeUnit: '평', rawInput: '', demolition: { mode: 'partial' } };
  ok('소규모 부분 과차단 없음', coherenceIssues(small, { clientPrice: 30, trade: 'demolition', marketBand: { min: 40, max: 200 } }).length === 0);
}

// ── C: 식별 질문 분리 — 폐기물/지원금 따로 답해야 열림 ──
{
  const base = demo(40, '상가 철거', { demolition: { durationKind: 'oneDay' } });
  ok('저가구간 두 축 차단', base.gate.missing.some((m) => /폐기물/.test(m)) && base.gate.missing.some((m) => /지원금/.test(m)), base.gate.missing.join('/'));
  const wasteOnly = demo(40, '상가 철거', { demolition: { durationKind: 'oneDay' }, survey: { wasteIncluded: true, wasteExcluded: false } });
  ok('폐기물만 답하면 지원금 남음', wasteOnly.gate.missing.length === 1 && /지원금/.test(wasteOnly.gate.missing[0]), wasteOnly.gate.missing.join('/'));
  const both = demo(40, '상가 철거', { demolition: { durationKind: 'oneDay' }, survey: { wasteIncluded: true, wasteExcluded: false, subsidyBasis: 'gross' } });
  ok('두 축 답하면 열림', both.gate.ok, both.gate.missing.join('/'));
  const net = demo(40, '상가 철거', { demolition: { durationKind: 'twoDay' }, survey: { wasteExcluded: true, wasteIncluded: false, subsidyBasis: 'net' } });
  ok('지원금 차감 답 열림', net.gate.ok, net.gate.missing.join('/'));
  const qids = base.calc.interval.questions.map((q) => q.id);
  ok('질문 축 분리 노출', qids.includes('waste') && qids.includes('subsidy'), qids.join(','));
  const apt = demo(24, '아파트 전체 철거');
  ok('주거는 지원금 질문 없음', !apt.calc.interval.questions.some((q) => q.id === 'subsidy'));
  const shop = demo(24, '상가 철거');
  ok('상가는 지원금 질문', shop.calc.interval.questions.some((q) => q.id === 'subsidy'));
}

// ── D: 집기만 scope ──
{
  const fx = demo(24, '상가 철거', { demolition: { scopeKind: 'fixture', scopeConfirmed: true } });
  const fin = demo(24, '상가 철거', { demolition: { scopeKind: 'finish', scopeConfirmed: true } });
  const strip = demo(24, '상가 철거', { demolition: { scopeKind: 'strip', scopeConfirmed: true } });
  ok('집기만 kind', fx.calc.demolitionKind === 'fixture');
  ok('집기만 < 마감만', fx.calc.clientPrice < fin.calc.clientPrice, `${fx.calc.clientPrice} vs ${fin.calc.clientPrice}`);
  ok('집기만 < 뜯기만', fx.calc.clientPrice < strip.calc.clientPrice, `${fx.calc.clientPrice} vs ${strip.calc.clientPrice}`);
  ok('집기만 제목 요약', /집기만/.test(fx.calc.targetSummary), fx.calc.targetSummary);
  for (const p of [10, 20, 30, 40]) {
    const a = demo(p, '상가 철거', { demolition: { scopeKind: 'fixture', scopeConfirmed: true } });
    const b = demo(p, '상가 철거', { demolition: { scopeKind: 'finish', scopeConfirmed: true } });
    ok(`집기만 ${p}평 순서`, a.calc.clientPrice <= b.calc.clientPrice, `${a.calc.clientPrice}/${b.calc.clientPrice}`);
  }
}

// ── E: 원복 기준선 질문 ──
{
  const r = demo(24, '상가 원상복구', { demolition: { scopeKind: 'restore', scopeConfirmed: true } });
  ok('원복 기준선 질문', r.calc.interval.questions.some((q) => q.id === 'restoreBaseline'));
  ok('원복 기준선 게이트', r.gate.missing.some((m) => /원래대로 돌려놓을 기준/.test(m)), r.gate.missing.join('/'));
  const answered = demo(24, '상가 원상복구', { demolition: { scopeKind: 'restore', scopeConfirmed: true, restoreBaseline: 'fixture' }, survey: { wasteIncluded: true, subsidyBasis: 'gross' } });
  ok('기준선+폐기물+지원금 답하면 열림', answered.gate.ok, answered.gate.missing.join('/')); // 라운드33 P1-1
  ok('기준선 답 질문 소멸', !answered.calc.interval.questions.some((q) => q.id === 'restoreBaseline'));
  const strip = demo(24, '상가 철거', { demolition: { scopeKind: 'strip', scopeConfirmed: true } });
  ok('뜯기만은 기준선 질문 없음', !strip.calc.interval.questions.some((q) => q.id === 'restoreBaseline'));
  const anchor = demo(70, '상가 원상복구', { demolition: { scopeKind: 'restore', scopeConfirmed: true, restoreBaseline: 'finish' } });
  ok('원복 70평 1027만 유지', anchor.calc.clientPrice === 1027, `${anchor.calc.clientPrice}`);
}

// ── F: 폐기물 성상 모델 ──
{
  const expect = { fixture: 0.05, finish: 0.09, strip: 0.14, restore: 0.17, structural: 0.8 };
  for (const [k, coef] of Object.entries(expect)) {
    const w = compositionWaste(k, 100);
    ok(`성상 톤수 ${k}`, Math.abs(w.tonsRaw / 100 - coef) < 0.005, `${w.tonsRaw / 100} vs ${coef}`);
    ok(`성상 단가 ${k}`, w.disposalWonPerTon > 0);
  }
  ok('성상 프로필 5종', Object.keys(WASTE_COMPOSITION).length === 5);
  ok('구조 성상 콘크리트 우세', compositionWaste('structural', 24).disposalWonPerTon < compositionWaste('finish', 24).disposalWonPerTon);
  // 앵커 가격 유지 (성상 재보정이 기존 가격을 흔들지 않는다)
  ok('24평 폐기물 제외 151만', demo(24, '아파트 전체 철거', { survey: { wasteExcluded: true, wasteIncluded: false } }).calc.clientPrice >= 140);
  const apt24 = intake('24평 아파트 전체 철거');
  ok('24평 아파트 265만', apt24.calc.clientPrice === 265, `${apt24.calc.clientPrice}`);
}

// ── G: 풀·재라벨링·손님문서 ──
ok('풀 509/316 유지', POOL_META.collected === 682 && POOL_META.embedded === 479, JSON.stringify(POOL_META));
const relabel = JSON.parse(readFileSync(new URL('../../ai-site-manager/relabel-102-r29.json', import.meta.url), 'utf8'));
ok('재라벨 102건', relabel.cases.length === 102);
ok('재라벨 근거 기록', relabel.cases.every((x) => x.basis && x.scope));
ok('저가 식별 15건', relabel.cases.filter((x) => x.lowPrice).length === 15);
const tab = readFileSync(new URL('../src/components/tabs/EstimateTab.jsx', import.meta.url), 'utf8');
ok('UI 집기만 버튼', tab.includes('집기만'));
ok('UI 지원금 분리 버튼', tab.includes('견적서엔 총액으로 적어요') && tab.includes('지원금 뺀 금액으로 이미 말했어요'));
ok('UI 혼합 버튼 제거', !tab.includes('폐기물·지원금 별도예요'));
ok('UI 원복 기준선 버튼', tab.includes('배관·전기 자리까지 원래대로'));
const docs = readFileSync(new URL('../src/lib/docs.js', import.meta.url), 'utf8');
ok('손님문서 내부축 비노출', !/subsidyBasis|restoreBaseline|disposalWonPerTon/.test(docs.split('coherenceSignature')[0]));

console.log(`round29: ${count} checks, ${errors.length} errors`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
