// 라운드81~85 회귀: 기본 포함 공정 묶음 정직 표시 · 부모님 페르소나 5종
// 흐름 · 케이스 extra10 · 돈 사고 적대 프로브 · 교차검수.
// 실사용 판정: ①핵심 흐름 완주 ②돈 사고 경로 차단 ③문서 누출 0.
// 페르소나는 시뮬레이션이며 실제 부모님 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate, clientQuoteMessage } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { analyzeMerge, applyMerge, caseMoneySummary } from '../src/lib/merge.js';
import { navSnapshot, parseNavSnapshot } from '../src/lib/navHistory.js';
import { POOL_META, POOL_ROWS } from '../src/lib/referencePool.js';
import { FROZEN_VALIDATION_IDS } from '../src/lib/frozenValidation.js';
import { measureFrozen } from '../src/lib/frozenMeasure.js';
import { copyGateForText } from '../src/lib/copyGuard.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const intake = (text) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  return { c, calc: computeEstimate(c) };
};
const INTERNAL = ['원가', '하한', '안전선', '목표가', '남는 돈', '순익', '마진', '예비비'];

// ── 81 기본 포함 공정 묶음 ──
{
  const { c, calc } = intake('안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음');
  ok(calc.baseIncluded && calc.baseIncluded.bundled === true && calc.baseIncluded.amount > 0,
    `81 묶음 정보 노출 (${calc.baseIncluded?.amount}만)`);
  ok(calc.baseIncluded.amount / calc.clientPrice > 0.25,
    `81 묶음 비중 큼을 숨기지 않음 (${Math.round(calc.baseIncluded.amount / calc.clientPrice * 100)}% 원가줄 기준)`);
  const item = calc.items.find((i) => i.id === 'full_package');
  ok(/한 묶음/.test(item.name) && /공정별 금액이 아니에요/.test(item.detail),
    '81 내부 줄도 묶음·공정별 아님 명시');
  const doc = buildQuote(c, calc, null, null);
  const txt = quoteText(doc, calc);
  const scope = doc.scopeLines.find((s) => s.key === 'baseIncluded');
  ok(scope && /한 묶음으로 본 금액/.test(scope.desc) && /나눠 정한 것이 아닙니다/.test(scope.desc),
    '81 공정별 금액표에 묶음 정직 표시');
  ok(/한 묶음 금액입니다/.test(txt) && /다시 계산합니다/.test(txt),
    '81 견적서 특약에 묶음·재계산 안내');
  ok(doc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc.subtotal)
    && doc.scopeLines.reduce((s, l) => s + (l.amount || 0), 0) === Math.round(doc.subtotal),
    '81 줄합·공정합=공급가 정합 유지');
  ok(!INTERNAL.some((w) => txt.includes(w)) && copyGateForText(txt).ok,
    '81 묶음 설명에 내부어 누출 0');
  // 따로 켠 공종은 묶음 목록에서 빠진다 (이중 표시 방지)
  const withPaint = { ...c, subScopes: [...c.subScopes, 'paint'] };
  const calc2 = computeEstimate(withPaint);
  ok(calc2.baseIncluded && !calc2.baseIncluded.processes.includes('도장')
    && calc2.baseIncluded.separateProcesses.includes('도장'),
    `81 도장 따로 켜면 묶음 목록에서 제외 (${calc2.baseIncluded?.processes.join('·')})`);
  const doc2 = buildQuote(withPaint, calc2, null, null);
  ok(doc2.scopeLines.some((s) => s.key === 'paint')
    && !/도장/.test(doc2.scopeLines.find((s) => s.key === 'baseIncluded')?.desc.split(' — 한 묶음')[0] || ''),
    '81 도장 별도 줄 + 묶음 설명에 도장 중복 없음');
  ok(doc2.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc2.subtotal), '81 도장 분리 후에도 줄합 정합');
  // 줄 편집·제외 시 묶음 정보도 따라간다
  const excluded = computeEstimate({ ...c, excludedItems: ['full_package'] });
  ok(excluded.baseIncluded === null, '81 묶음 줄 제외하면 묶음 안내도 사라짐');
}

// ── 82 부모님 페르소나 5종 흐름 (시뮬레이션) ──
{
  const flows = [
    ['철거', '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다'],
    ['원복', '구미 20평 카페 원상복구 해야 해요 폐업했어요 폐기물 포함 1층'],
    ['욕실', '구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음'],
    ['도배', '안동 24평 아파트 도배 장판 해주세요 실크벽지로요'],
    ['복합', '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음'],
  ];
  for (const [name, text] of flows) {
    const { c, calc } = intake(text);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && calc.identifyMissing.length > 0,
      `82 ${name} 가견적 금액+확인 축 (${calc.clientPrice}만, ${calc.identifyMissing.join('/')})`);
    ok(docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `82 ${name} 식별 전 최종 차단`);
    ok(doc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(buildShowModel(c, calc, null, null)).length === 0
      && !INTERNAL.some((w) => txt.includes(w)),
      `82 ${name} 문서 줄합·보여주기·누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice,
      `82 ${name} 저장·복구 후 금액 동일`);
    ok(clientQuoteMessage(c, calc).length > 100, `82 ${name} 손님 문자 생성`);
  }
  // 뒤로가기 스냅샷 왕복·깨진 값 정규화
  const snap = navSnapshot({ screen: 'case', tab: 6, activeId: 'x1', settingsOpen: false, newCaseOpen: true });
  ok(parseNavSnapshot(snap).screen === 'case' && parseNavSnapshot(snap).tab === 6
    && parseNavSnapshot(snap).newCaseOpen === true, '82 뒤로가기 스냅샷 왕복');
  ok(parseNavSnapshot(null) === null && parseNavSnapshot({}) === null
    && navSnapshot({ screen: 'hack', tab: 99 }).screen === 'home'
    && navSnapshot({ screen: 'hack', tab: 99 }).tab === 6, '82 깨진 히스토리 값 정규화');
  const appSrc = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
  ok(/popstate/.test(appSrc) && /pushState/.test(appSrc), '82 앱 뒤로가기 배선');
}

// ── 83 케이스 extra10 + 동결 재측정 ──
{
  ok(POOL_META.collected === 973 && POOL_META.detail === 543
    && POOL_META.embedded === 712 && POOL_META.nodetail === 169,
    `83 풀 973·범위확인 543·임베딩 712 (${JSON.stringify(POOL_META)})`);
  ok(POOL_ROWS.some((r) => r[0] === 'X10-001') && POOL_ROWS.some((r) => r[0] === 'X10-002')
    && !POOL_ROWS.some((r) => r[0] === 'DB-1'),
    '83 신규 2건 임베딩, 서대문 강마루는 미기록 행을 범위확인으로 교체');
  const frozen = measureFrozen(POOL_ROWS, FROZEN_VALIDATION_IDS);
  ok(frozen.measured.n === 33 && frozen.measured.mape === 55.2,
    `83 동결 재측정 n=33 MAPE 55.2 (extra234·235 임베딩 후 셀 중앙값 이동 54.7→55.2, 튜닝 안 함)`);
}

// ── 84 돈 사고 적대 프로브 ──
{
  // 옛 paidAmount만 있는 현장: 삭제 전파로 사라지면 안 된다
  const legacy = { id: 'a', title: '옛현장', paidAmount: 100 };
  ok(caseMoneySummary(legacy).paymentsMan === 100 && caseMoneySummary(legacy).paymentCount === 1,
    '84 옛 paidAmount도 돈 기록으로 셈');
  const a1 = analyzeMerge([legacy], [], { deletedThere: [{ id: 'a' }] });
  ok(a1.removedByDelete.length === 0 && a1.conflicts.length === 1,
    '84 입금 있는 현장 삭제 전파 차단·충돌로 올림');
  const a2 = analyzeMerge([], [legacy], { deletedHere: [{ id: 'a' }] });
  ok(a2.suppressedDeleted.length === 0 && a2.added.length === 1,
    '84 지웠던 입금 현장 되살림 확인 경로');
  // 깨진 입금(음수·NaN)은 돈으로 세지 않는다
  const broken = { id: 'b', title: '깨진현장', paymentsLog: [{ id: 'p1', amount: -50 }, { id: 'p2', amount: 'x' }] };
  ok(caseMoneySummary(broken).paymentsMan === 0 && caseMoneySummary(broken).paymentCount === 0,
    '84 음수·NaN 입금 무시');
  // 같은 id 중복: 돈 많은 쪽만 남고 두 번 세지 않는다
  const dupCur = [{ id: 'd', title: '중복', paymentsLog: [] }, { id: 'd', title: '중복', paymentsLog: [{ id: 'p', amount: 70 }] }];
  const merged = applyMerge(dupCur, [{ id: 'd', title: '중복', paymentsLog: [] }, { id: 'd', title: '중복', paymentsLog: [] }], {});
  ok(merged.length === 1 && caseMoneySummary(merged[0]).paymentsMan === 70,
    '84 중복 id 병합 시 입금 1번만·돈 많은 쪽 유지');
  const mergedNew = applyMerge([], dupCur, {});
  ok(mergedNew.length === 1, '84 새로 오는 중복 id도 1건만');
  // 합의 추가작업 음수·과대 클램프 (가격 인하 경로 아님)
  const { c } = intake('구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음');
  const neg = computeEstimate({ ...c, extraLines: [{ id: 'e1', name: '추가', amount: -500, clientDelta: -500, agreed: true }] });
  const base = computeEstimate(c);
  ok(neg.clientPrice >= base.clientPrice - 0 && neg.items.find((i) => i.id === 'extra_e1').clientDelta === 0,
    '84 합의 줄 음수 금액으로 가격 깎기 불가');
  // 하한 아래 최종 차단 + 우회 서명은 유효 하한 기준
  const cheap = { ...c, finalQuote: true, calledPrice: '10' };
  const cheapCalc = computeEstimate(cheap);
  ok(cheapCalc.belowFloor === true
    && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    '84 하한 아래 최종 발송 차단');
  // 삭제·버전 UI 가드 (정적 확인)
  const homeSrc = readFileSync(new URL('../src/components/HomeScreen.jsx', import.meta.url), 'utf8');
  ok(/입금 기록 \$\{c\.paymentsLog/.test(homeSrc) && /보낸 견적/.test(homeSrc),
    '84 삭제 확인에 입금·보낸 견적 건수 경고');
  const docSrc = readFileSync(new URL('../src/components/tabs/DocTab.jsx', import.meta.url), 'utf8');
  ok(/Math\.max\(m, Number\(v\?\.no\)/.test(docSrc), '84 보낸 견적 판 번호 겹침 방지');
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
  ok(/\.print-area, \.print-area \*/.test(css) && /visibility: hidden/.test(css),
    '84 인쇄는 손님 문서 영역만');
}

console.log(`round81-85 total ${n} checks passed`);
