// 라운드96~100 회귀: 단가 빠른 입력·예시 4종 미리보기 · 답사/시공 막힘
// (현장 전환 초안 오염·추가금 초안/합의 삭제/사진 상한) · 케이스 0건 정직 ·
// 교차검수(병합 돈 기록·금지어 우회·저장 복구) · 실사용 판정.
// 페르소나는 시뮬레이션이며 실제 부모님·실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { analyzeMerge, applyMerge, caseMoneySummary } from '../src/lib/merge.js';
import { rateGuideStatus, splitRateGuidePending, confirmRateDefaults, RATE_SAMPLE_CASES } from '../src/lib/rateGuide.js';
import { DEFAULT_RATES, cloneRates, normalizeRates, setRate, getRate } from '../src/lib/rates.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const INTERNAL = ['원가', '하한', '안전선', '목표가', '남는 돈', '순익', '마진', '예비비'];

// ── 96 가족 단가 빠른 입력·예시 4종 미리보기 ──
{
  const base = normalizeRates(cloneRates(DEFAULT_RATES));
  const guide = rateGuideStatus(base, {});
  const { first, rest } = splitRateGuidePending(guide.pending);
  ok(first.length === 3 && rest.length === 3
    && first.map((r) => r.label).join() === '보양 (1곳),기공 일당,조공 일당',
  '96 자주 쓰는 단가 3개 먼저, 나머지 3개 접음');
  // 단가마다 붙은 예시가 실제로 움직이는가 (철거 예시 하나뿐이던 결함)
  const amt = (sc, r) => Math.round(computeEstimate({
    calibrationVersion: 3, trade: sc.trade, sizeValue: '24', sizeUnit: '평',
    notes: sc.notes, unitPriceSnapshot: r, survey: { protectLevel: true },
  }).clientPrice);
  for (const row of guide.rows) {
    const sc = RATE_SAMPLE_CASES.find((x) => x.key === row.sample);
    const before = amt(sc, base);
    const after = amt(sc, setRate(cloneRates(base), row.path, getRate(base, row.path) * 2 + 10));
    ok(sc && after !== before, `96 ${row.label} 바꾸면 ${sc.label} 금액 움직임 (${before}→${after}만)`);
  }
  // 칸별 기본값 확인은 그 칸만 끝난다 (강요 금지·기본값 확인 존중)
  const one = rateGuideStatus(base, confirmRateDefaults({}, [guide.pending[0]]));
  ok(one.doneCount === 1 && one.confirmedDefaultCount === 1 && one.pending.length === 5,
    '96 칸별 기본값 맞아요는 그 칸만 완료');
  const settings = src('../src/components/SettingsModal.jsx');
  ok(settings.includes('rateQuickKeysRef') && settings.includes('빠른 입력')
    && settings.includes('나머지 ${quickRest.length}개는 나중에 해도 돼요')
    && settings.includes('changedSamples'),
  '96 빠른 입력 행 고정(입력 중 행 소멸 방지)·접힌 나머지·변화 예시만 표시 배선');
}

// ── 97 답사·시공 막힘 (부모님 페르소나 시뮬레이션) ──
{
  const ws = src('../src/components/Workspace.jsx');
  ok((ws.match(/key=\{activeCase\.id\}/g) || []).length === 6,
    '97 현장 전환 시 탭 초안·상태가 이전 현장 것으로 남지 않음 (6개 탭 key)');
  const change = src('../src/components/tabs/ChangeBlock.jsx');
  ok(change.includes('hyunjang-change-draft-') && change.includes('confirmDeleteId')
    && change.includes('방금 뺀 추가금 되돌리기') && change.includes('사진은 6장까지입니다')
    && change.includes('금액이 0만원이에요') && change.includes('미합의여도 금액은 견적에 이미 들어가 있어요'),
  '97 추가금 초안 보관·합의 삭제 두 번 누르기+되돌리기·사진 상한 안내·0원 차단·미합의 반영 안내');
}

// ── 98 케이스 0건 정직 ──
{
  ok(POOL_META.collected === 682 && POOL_META.detail === 290 && POOL_META.embedded === 479,
    '98 풀 682·범위확인 290·임베딩 479 유지 (신규 0건)');
  const extra13 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra13.json', import.meta.url), 'utf8'));
  ok(extra13.cases.length === 0 && extra13.meta.new === 0
    && /템플릿/.test(extra13.meta.note) && /마감까지 포함/.test(extra13.meta.note) && /평균/.test(extra13.meta.note),
  '98 extra13 0건·제외 사유 기록 (템플릿·마감 포함·평균)');
}

// ── 99 교차검수 적대 프로브 ──
{
  // 병합: 합의 추가금·실측만 있는 현장도 삭제 전파에서 살아남는다
  const base = { id: 'a', title: '현장' };
  const withChange = { ...base, changeLogs: [{ id: '1', item: '문틀', amount: 50, agreed: true }] };
  const withActual = { ...base, actuals: { contractMan: '500', settledMan: '500' } };
  ok(caseMoneySummary(withChange).agreedCount === 1 && caseMoneySummary(withChange).agreedMan === 50
    && applyMerge([withChange], [], {}, { deletedThere: [{ id: 'a' }] }).length === 1
    && analyzeMerge([withChange], [], { deletedThere: [{ id: 'a' }] }).conflicts.length === 1,
  '99 합의 추가금만 있는 현장 삭제 전파 차단·충돌로 올림');
  ok(caseMoneySummary(withActual).actualsMan === 500
    && applyMerge([withActual], [], {}, { deletedThere: [{ id: 'a' }] }).length === 1
    && analyzeMerge([withActual], [], { deletedThere: [{ id: 'a' }] }).conflicts.length === 1,
  '99 계약·정산 실측만 있는 현장 삭제 전파 차단·충돌로 올림');
  ok(applyMerge([base], [], {}, { deletedThere: [{ id: 'a' }] }).length === 0,
    '99 돈 기록 없는 현장은 삭제 전파 그대로');
  const conflict = analyzeMerge(
    [{ ...base, actuals: { settledMan: '500' } }],
    [{ ...base, actuals: { settledMan: '450' } }],
  );
  ok(conflict.conflicts[0]?.reasons.some((r) => r.kind === 'actuals'),
    '99 실측 차이는 충돌 사유로 표시');
  // 금지어 우회: 제로폭·구두점·이모지·전각
  for (const t of ['원\u200b가 100', '원/가', '원,가', '(원)가', '원🔥가', 'ｍａｒｇｉｎ 40', '마\u200d진', '하/한', '남는\u200b돈']) {
    ok(!copyGateForText(t).ok, `99 금지어 우회 차단: ${JSON.stringify(t)}`);
  }
  ok(copyGateForText('철거/폐기물 처리 300만원, 문틀 교체 (부식 확인) 최저가 보장').ok
    && copyGateForText('24평 상가 전체 철거, 폐기물 포함 265만원입니다').ok
    && copyGateForText('300만원, 가벽 철거').ok && copyGateForText('300만원,가벽 철거').ok,
  '99 정상 손님 글 과차단 없음 (만원 뒤 가벽이 원가로 붙지 않음)');
  // 저장 복구: 깨진 백업이 무한 금액·예외를 만들지 않는다
  const corrupt = sanitizeStoredCase({
    id: 'x',
    changeLogs: [null, 'a', { amount: '999999', type: 'decrease' }],
    extraLines: [null, { agreed: true, amount: '999999' }],
    paymentsLog: [{ amount: -5 }, { amount: 'abc' }],
    photos: [null, { dataUrl: 5 }],
    calledPrice: '-50', sizeValue: 'abc', actuals: { contractMan: '-100' },
  });
  const corruptCalc = computeEstimate(corrupt);
  ok(Number.isFinite(corruptCalc.clientPrice) && corruptCalc.clientPrice < 30000,
    `99 깨진 백업 복구 금액 유한·상한 안 (${corruptCalc.clientPrice}만)`);
  ok(sanitizeStoredCase(null) === null && sanitizeStoredCase('x') === null,
    '99 깨진 저장값은 null로 거름');
}

// ── 100 실사용 판정 (시뮬레이션) ──
{
  const flows = [
    ['철거', '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다'],
    ['원복', '구미 20평 카페 원상복구 해야 해요 폐업했어요 폐기물 포함 1층'],
    ['욕실', '구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음'],
    ['도배', '안동 24평 아파트 도배 장판 해주세요 실크벽지로요'],
    ['복합', '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음'],
  ];
  for (const [name, text] of flows) {
    const r = classifyRequest(text);
    const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
    c.calibrationVersion = 3;
    c.actuals = { ...c.actuals, contractMan: '777', settledMan: '666', costMan: '555' };
    c.changeLogs = [{ id: 'cl1', item: '문틀 교체', reason: '부식', amount: 40, days: 0, agreed: true, type: 'increase' }];
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `100 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    ok(doc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(buildShowModel(c, calc, null, null)).length === 0
      && !INTERNAL.some((w) => txt.includes(w)) && !/777|666|555/.test(txt) && copyGateForText(txt).ok,
    `100 ${name} 줄합·보여주기·실측 포함 문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `100 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `100 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round96-100 total ${n} checks passed`);
