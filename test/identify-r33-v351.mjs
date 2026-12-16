// 라운드33 회귀: 식별 질문 P1 5건 수정 + extra3 케이스 임베딩.
// 근거: ai-site-manager/identification-questions-2026-12-16.md 명세.
// 가격정책 계수(원복 축소·저가 할인·지역계수)는 Don 결정 대기라 적용하지 않았다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate, subsidyDisplayLines, restoreAckSignature } from '../src/lib/docs.js';
import { identifyGate, identifyBlockers } from '../src/lib/place.js';
import { quoteSignal, finalSignal, aiSignalOf } from '../src/lib/budget.js';
import { estimateInterval } from '../src/lib/engine/interval.js';
import { POOL_META } from '../src/lib/reference.js';
import { POOL_ROWS } from '../src/lib/referencePool.js';

const errors = [];
let count = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };
const intake = (text, patch = {}) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  Object.assign(c, patch);
  const calc = computeEstimate(c);
  return { r, c, calc, gate: docGate(c, calc, 'quote') };
};
const demo = (pyung, notes, patch = {}) => {
  const c = composeCase({ trade: 'demolition', patch: { sizeValue: String(pyung), sizeUnit: '평', notes, title: `${pyung}평 철거` } });
  c.calibrationVersion = 3;
  if (patch.demolition) c.demolition = { ...c.demolition, ...patch.demolition };
  if (patch.survey) c.survey = { ...c.survey, ...patch.survey };
  if (patch.placeAnswer) { c.placeAnswer = patch.placeAnswer; c.place = patch.placeAnswer === 'unknown' ? '' : patch.placeAnswer; }
  const calc = computeEstimate(c);
  return { c, calc, gate: docGate(c, calc, 'quote') };
};
const has = (gate, re) => gate.missing.some((m) => re.test(m));

// ── P1-1: 범위/기준선 답이 폐기물·지원금 게이트를 면제하지 않는다 ──
{
  const x = demo(24, '상가 철거', { demolition: { scopeKind: 'restore', scopeConfirmed: true, restoreBaseline: 'finish' } });
  ok('복구 답 후에도 폐기물 게이트', has(x.gate, /폐기물/), x.gate.missing.join(' / '));
  ok('복구 답 후에도 지원금 게이트', has(x.gate, /지원금/), x.gate.missing.join(' / '));
  const y = demo(24, '상가 철거', {
    demolition: { scopeKind: 'restore', scopeConfirmed: true, restoreBaseline: 'finish' },
    survey: { wasteBasis: 'included', wasteIncluded: true, subsidyBasis: 'gross' },
  });
  ok('폐기물·지원금 답하면 열림', y.gate.ok, y.gate.missing.join(' / '));
  const z = demo(24, '상가 철거', { demolition: { scopeKind: 'fixture', scopeConfirmed: true } });
  ok('집기만 답도 면제 없음', has(z.gate, /폐기물/) && has(z.gate, /지원금/), z.gate.missing.join(' / '));
  // 장소 축만 범위 확인 시 면제 (모르는 업종)
  const p = demo(24, '철거', { demolition: { scopeKind: 'strip', scopeConfirmed: true } });
  ok('장소만 범위 확인 시 면제', !has(p.gate, /가게인지 집인지/), p.gate.missing.join(' / '));
  const p2 = demo(24, '철거', { demolition: { scopeKind: 'strip', scopeConfirmed: true }, placeAnswer: 'unknown' });
  ok('장소 모름 답은 면제 없음', has(p2.gate, /가게인지 집인지/), p2.gate.missing.join(' / '));
}

// ── P1-2: 신호등 3종 초록 강등 ──
{
  const x = demo(40, '상가 철거');
  ok('2단계 무답 초록 금지', quoteSignal(x.calc, x.c).level !== 'green', quoteSignal(x.calc, x.c).level);
  ok('4단계 무답 초록 금지', finalSignal(x.calc, x.c).level !== 'green', finalSignal(x.calc, x.c).level);
  ok('AI 무답 초록 금지', aiSignalOf({ signal: { level: 'green', reason: 'AI' } }, x.calc, x.c).level !== 'green');
  ok('강등 사유에 폐기물·지원금', identifyBlockers(x.c, x.calc).some((r) => /폐기물/.test(r))
    && identifyBlockers(x.c, x.calc).some((r) => /지원금/.test(r)));
  const answered = demo(40, '상가 철거', {
    demolition: { scopeKind: 'strip', scopeConfirmed: true, durationKind: 'multiDay', breaking: 'no' },
    survey: { wasteBasis: 'included', wasteIncluded: true, subsidyBasis: 'none' },
  });
  ok('식별 완료 시 강등 사유 없음', identifyBlockers(answered.c, answered.calc).length === 0,
    identifyBlockers(answered.c, answered.calc).join(' / '));
  // 규모 미정 집기만
  const noSize = intake('집기만 빼주세요');
  ok('규모 미정 4단계 초록 금지', finalSignal(noSize.calc, noSize.c).level !== 'green');
  // 기준선 ack 상태도 초록 금지
  const ack = demo(29, '상가 원상복구', { survey: { wasteBasis: 'included', wasteIncluded: true, subsidyBasis: 'gross' } });
  ack.c.demolition.restoreBaselineAck = restoreAckSignature(ack.c, ack.calc);
  ok('ack 상태 초록 금지', finalSignal(ack.calc, ack.c).level !== 'green'
    && identifyBlockers(ack.c, ack.calc).some((r) => /모른 채/.test(r)));
}

// ── P1-3: 아직 몰라요 전 축 (저장·구간 확대·발송 차단) ──
{
  const x = demo(40, '상가 철거', { survey: { wasteBasis: 'unknown', subsidyBasis: 'unknown' } });
  ok('모름 답도 발송 차단', has(x.gate, /폐기물/) && has(x.gate, /지원금/), x.gate.missing.join(' / '));
  ok('모름 질문 목록에서 사라짐', !x.calc.interval.questions.some((q) => q.id === 'waste' || q.id === 'subsidy'),
    x.calc.interval.questions.map((q) => q.id).join(','));
  const plain = demo(40, '상가 철거');
  const width = (iv) => Math.log(iv.wideHigh / iv.wideLow);
  ok('모름 구간 확대', width(x.calc.interval) > width(plain.calc.interval),
    `${width(x.calc.interval)} vs ${width(plain.calc.interval)}`);
  // 저장 정규화가 unknown을 지우지 않는다
  const stored = sanitizeStoredCase(JSON.parse(JSON.stringify({
    ...x.c,
    placeAnswer: 'unknown',
    demolition: { ...x.c.demolition, scopeKind: 'unknown', scopeConfirmed: true, restoreBaseline: 'unknown', durationKind: 'unknown', breaking: 'unknown' },
  })));
  ok('unknown 저장 유지', stored.placeAnswer === 'unknown' && stored.demolition.scopeKind === 'unknown'
    && stored.demolition.restoreBaseline === 'unknown' && stored.demolition.durationKind === 'unknown'
    && stored.demolition.breaking === 'unknown' && stored.survey.wasteBasis === 'unknown'
    && stored.survey.subsidyBasis === 'unknown');
  ok('범위 모름은 확인 아님', stored.demolition.scopeConfirmed === false);
  // UI 버튼 존재
  const tab = readFileSync(new URL('../src/components/tabs/EstimateTab.jsx', import.meta.url), 'utf8');
  ok('전 축 아직 몰라요 버튼', (tab.match(/아직 몰라요/g) || []).length >= 6 && tab.includes('임대인한테 물어봐야 해요') && tab.includes('모르겠어요'));
  ok('물어볼 문자 복사', tab.includes('손님한테 물어볼 문자 복사'));
  ok('답한 것 목록·바꾸기', tab.includes('답한 것') && tab.includes('바꾸기'));
  ok('질문 순서 문구', tab.includes('이 현장은 가게인가요') && tab.includes('어디까지 해드리는 일인가요') === false || tab.includes('집기만 빼기 — 가구·집기만 내보내요'));
}

// ── P1-4: 폐기물 단어 언급만으로 포함 답 처리 금지 ──
{
  for (const text of ['40평 상가 철거 폐기물 걱정 마세요', '40평 상가 철거 폐기물 얼마예요', '40평 상가 철거 폐기물 처리 가능한가요']) {
    const x = intake(text);
    ok(`언급만으로 채움 없음 ${text}`, x.c.survey.wasteIncluded !== true && x.c.survey.wasteBasis !== 'included',
      `${x.c.survey.wasteIncluded}/${x.c.survey.wasteBasis}`);
    ok(`언급 시 질문 남음 ${text}`, has(x.gate, /폐기물/), x.gate.missing.join(' / '));
  }
  const req = intake('24평 상가 철거 폐기물도 같이 치워주세요');
  ok('요청 형태는 채움', req.c.survey.wasteIncluded === true && req.c.survey.wasteAutoFilled === true,
    `${req.c.survey.wasteIncluded}/${req.c.survey.wasteAutoFilled}`);
  const decl = intake('24평 상가 철거 반출 포함입니다');
  ok('선언 형태는 채움', decl.c.survey.wasteIncluded === true, `${decl.c.survey.wasteIncluded}`);
}

// ── P1-5: 지원금 net 문서 총액 고정 ──
{
  const x = demo(40, '상가 철거', { survey: { wasteBasis: 'included', wasteIncluded: true, subsidyBasis: 'net' } });
  const lines = subsidyDisplayLines(x.c, x.calc);
  ok('net 총공사비 먼저 고정', lines[0]?.startsWith('총공사비:'), lines.join(' / '));
  ok('net 총액 부풀림 문구 없음', !lines.join(' ').includes('더해 확정') && !lines.join(' ').includes('빼고 말씀드린 금액'), lines.join(' / '));
  const g = demo(40, '상가 철거', { survey: { wasteBasis: 'included', wasteIncluded: true, subsidyBasis: 'gross' } });
  ok('gross 총공사비 표기', subsidyDisplayLines(g.c, g.calc)[0]?.startsWith('총공사비:'));
}

// ── P2-6: 복구 확정 시 단어 무관 기준선 꼭 질문 ──
{
  const x = demo(24, '상가 철거', { demolition: { scopeKind: 'restore', scopeConfirmed: true } });
  ok('복구 확정 기준선 게이트', has(x.gate, /원래대로 돌려놓을 기준/), x.gate.missing.join(' / '));
  const y = demo(24, '상가 철거', { demolition: { scopeKind: 'strip', scopeConfirmed: true } });
  ok('뜯기만 기준선 없음', !has(y.gate, /원래대로 돌려놓을 기준/));
}

// ── P2-7: 주거 net 구간 무이동 ──
{
  const base = { trade: 'demolition', kind: 'full', price: 300, pyung: 24, durationKnown: true, durationKind: 'multiDay', scopeConfirmed: true, breakingKnown: true, placeKnown: true, wasteKnown: true, floorKnown: true };
  const noSub = estimateInterval({ ...base, subsidyNeeded: false, subsidyKnown: false });
  const homeNet = estimateInterval({ ...base, subsidyNeeded: false, subsidyKnown: true, subsidyBasis: 'net' });
  ok('주거 net 구간 동일', homeNet.wideHigh === noSub.wideHigh && homeNet.wideLow === noSub.wideLow,
    `${homeNet.wideLow}~${homeNet.wideHigh} vs ${noSub.wideLow}~${noSub.wideHigh}`);
  const shopNet = estimateInterval({ ...base, subsidyNeeded: true, subsidyKnown: true, subsidyBasis: 'net' });
  ok('상가 net 구간 이동 유지', shopNet.wideHigh > noSub.wideHigh, `${shopNet.wideHigh} vs ${noSub.wideHigh}`);
  // 질문 순서: 장소→범위→기준선→폐기물→지원금→기간→파쇄
  const order = estimateInterval({
    trade: 'demolition', kind: 'full', price: 300, pyung: 24,
    placeKnown: false, scopeConfirmed: false, restoreBaselineNeeded: true, restoreBaselineKnown: false,
    wasteKnown: false, subsidyNeeded: true, subsidyKnown: false, durationKnown: false, breakingKnown: false, floorKnown: true,
  }).questions.map((q) => q.id);
  ok('질문 순서 고정', JSON.stringify(order) === JSON.stringify(['place', 'scope', 'restoreBaseline', 'waste', 'subsidy', 'duration', 'breaking']), order.join(','));
}

// ── extra3 임베딩 ──
{
  ok('풀 585/384 (라운드38 extra5)', POOL_META.collected === 656 && POOL_META.embedded === 455 && POOL_META.detail === 264, JSON.stringify(POOL_META));
  const x3 = POOL_ROWS.filter((r) => r[0].startsWith('X3-'));
  ok('extra3 14건 임베딩(평수 없는 1건 제외)', x3.length === 14, `${x3.length}`);
  ok('extra3 범위확인 전건', x3.every((r) => r[11] === 1));
  ok('extra3 폐기물 라벨 유지', x3.filter((r) => r[9] === 1).length === 4 && x3.filter((r) => r[9] === 0).length === 10,
    x3.map((r) => r[9]).join(','));
  ok('집지니 공종 소계 표시', x3.filter((r) => r[14].includes('공종 소계(마진0')).length === 7);
  ok('시공 9건 임베딩', x3.filter((r) => ['bathroom', 'kitchen', 'wallpaper'].includes(r[1])).length === 9);
  const ansan = POOL_ROWS.find((r) => r[0] === 'R14-016');
  ok('안산 부분철거 정정 202.6만', ansan && ansan[4] === 202.6, ansan && `${ansan[4]}`);
}

if (errors.length) {
  console.error(`identify-r33-v351 실패 ${errors.length}/${count}건`);
  errors.forEach((e) => console.error(' -', e));
  process.exit(1);
}
console.log(`identify-r33-v351: ${count}건 통과`);
