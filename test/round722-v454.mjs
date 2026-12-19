// 전수 20차 회귀: 하한 자기참조·가격인하 변동·내부말 확장·계약/지원금 게이트·
// 우회 서명(최종/문서종류)·최종 제목·발주/추가작업 문자
import assert from 'node:assert';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { buildQuote, quoteText, docGate, contractText, buildSubsidySheet, subsidySheetText, changeMessage, orderMessage } from '../src/lib/docs.js';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { makeGateBypass, gateBypassValid } from '../src/lib/gateBypass.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const mk = (txt = '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다') => {
  const r = classifyRequest(txt);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  return c;
};

// 3. 내부말 확장 — 동의어·영문·숫자 끼우기·한자 혼합·키릴 혼합
for (const w of ['최소선 300만원', '최저금액 300만원', '안전금액 350만원', '바닥금액 300만원',
  '방어선 300만원', '남길 금액 40만원', '챙길 돈 40만원', '떼는 금액 40만원', '도급단가 20만원',
  '하도급 200만원', '구매단가 5만원', '실행예산 200만원', 'BEP 300만원', 'kickback 20만원',
  'cost: 100만원', 'cost is 100', 'mar1gin 40', 'pro1fit 40', 'co1st 100', '原가 100만원',
  '원價 100만원', 'mаrgin 40', '직접비 200만원', '변동비 200만원', '투입비 200만원', '내부금액 200만원']) {
  ok(copyGateForText(`추가 작업 ${w}`).ok === false, `내부말 차단: ${w}`);
}
// 정상 글 오탐 주의
for (const w of ['바닥 공사 포함입니다', '최저가로 맞춰 드립니다', '바닥재 교체와 걸레받이 시공']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// 1. 하한 자기참조 — 줄편집 25% 인하 + 부른금액 원래 하한-10 → belowFloor
{
  const c = mk(); const base = computeEstimate(c);
  c.lineEdits = {};
  for (const i of base.items.filter((i) => !i.conditional && i.amount > 0)) {
    c.lineEdits[i.key] = { kind: 'amount', amount: Math.max(1, Math.round(i.amount * 0.75)), engineAmountMan: i.engineAmount };
  }
  c.calledPrice = String(base.effectiveFloorPrice - 10);
  const k = computeEstimate(c);
  ok(k.belowFloor === true, '25% 인하+하한-10 belowFloor');
  ok(k.effectiveFloorPrice >= base.effectiveFloorPrice, '하한 엔진 기준 유지');
  ok(k.safeFloor >= base.safeFloor, '안전선 엔진 기준 유지');
  ok(k.minimumDefense >= base.effectiveFloorPrice, '협상 방어선 하한 아래 금지');
  ok(k.safetyExplain.floorPrice >= base.effectiveFloorPrice, '안전선 설명 하한 유지');
}
// 항목 제외로 하한이 내려가지 않고, 제외 줄은 문서에 명시 + 노무·폐기물 게이트
{
  const c = mk(); const base = computeEstimate(c);
  const top2 = [...base.items].filter((i) => !i.conditional && i.amount > 0).sort((a, b) => b.amount - a.amount).slice(0, 2);
  c.excludedItems = top2.map((i) => i.id);
  c.calledPrice = String(base.effectiveFloorPrice - 50);
  const k = computeEstimate(c);
  ok(k.belowFloor === true && k.effectiveFloorPrice >= base.effectiveFloorPrice, '제외로 하한 인하 금지');
  const doc = buildQuote(c, k, null, null);
  ok(doc.excluded.some((e) => e.includes('(합계 제외)')), '제외 줄 문서 명시');
  ok(docGate(c, k, 'quote').missing.some((m) => m.includes('노무·폐기물 항목')), '노무·폐기물 제외 게이트');
}
// 예비비를 낮춰도 엔진 하한 유지
{
  const c = mk(); const base = computeEstimate(c);
  c.bufferRate = 0; c.calledPrice = String(base.effectiveFloorPrice - 5);
  ok(computeEstimate(c).belowFloor === true, 'buffer 0 하한 자기참조 방지');
}

// 2. 가격만 내리는 변동은 원가·하한 인하 금지 / 범위 감소는 원가 감소 유지
for (const item of ['손님 요청으로 100만원 빼주세요', '금액 100만원 줄여주세요', '100만원 낮춰주세요', '협상 조정', '깎아주세요']) {
  const c = mk(); const base = computeEstimate(c);
  c.changeLogs = [{ id: 'x', item, reason: item, amount: 100, type: 'decrease', agreed: true }];
  const k = computeEstimate(c);
  ok(k.totalDirectCost === base.totalDirectCost && k.effectiveFloorPrice === base.effectiveFloorPrice, `가격인하 변동 원가 유지: ${item}`);
  ok(k.belowFloor === true, `가격인하 변동 하한 아래 판정: ${item}`);
}
{
  const c = mk(); const base = computeEstimate(c);
  c.changeLogs = [{ id: 'x', item: '가벽 철거 빼기로 함', reason: '범위 축소', amount: 40, type: 'decrease', agreed: true }];
  ok(computeEstimate(c).totalDirectCost < base.totalDirectCost, '범위 감소 변동은 원가 감소');
}

// 4. 계약서 게이트 — 우회해도 severe·범위질문·시세상한·계약일·내부말 차단
{
  const c = mk();
  Object.assign(c, { clientName: '최소선 300', contractDate: '2099-99-99', businessName: '우리집', finalQuote: true });
  c.calledPrice = '10000';
  const k = computeEstimate(c);
  c.gateBypass = makeGateBypass(c, k, '기타 사유', new Date().toISOString(), 'contract');
  const g = docGate(c, k, 'contract', contractText(c, k, null, null));
  ok(g.ok === false, '계약서 우회+불량 차단');
  ok(g.missing.some((m) => m.includes('계약한 날짜')), '계약일 유효성 차단');
  ok(g.missing.some((m) => m.includes('시세 상한')), '계약서 시세 상한 차단');
  ok(g.missing.some((m) => m.includes('내부 말')), '계약서 내부말 차단');
  ok(!g.missing.some((m) => m.includes('식별이 끝나지 않아')), '계약 종류 우회는 식별만 해제');
}
{
  const c = mk();
  Object.assign(c, { clientName: '홍길동', contractDate: '2026-12-20', businessName: '우리집' });
  const base = computeEstimate(c);
  const it = base.items.find((i) => !i.conditional && i.amount > 20);
  c.lineEdits = { [it.key]: { kind: 'amount', amount: 0, engineAmountMan: it.engineAmount } };
  c.scopeCheck = { question: '범위 확인 질문' };
  c.calledPrice = '10000';
  const k = computeEstimate(c);
  c.gateBypass = makeGateBypass(c, k, '기타 사유', new Date().toISOString(), 'contract');
  const g = docGate(c, k, 'contract', contractText(c, k, null, null));
  ok(g.missing.some((m) => m.includes('0원')), '계약서 줄0원 severe 차단');
  ok(g.missing.some((m) => m === '범위 확인 질문'), '계약서 범위질문 차단');
}
// 지원금 게이트 — 규모 미정·범위질문·전용면적 불일치·기간 미정·내부말
{
  const c = mk();
  c.location = '';
  c.subsidyApplicant = { shopName: '최소선상점', owner: '', bizNo: '1234567891', closeDate: '2026-12-01', address: '최소선 300', areaSqm: 3300 };
  c.scopeCheck = { question: '범위 확인 질문' };
  const k = computeEstimate(c);
  const g = docGate(c, k, 'subsidy', subsidySheetText(buildSubsidySheet(c, k)));
  ok(g.missing.some((m) => m.includes('전용면적')), '지원금 전용면적 불일치 차단');
  ok(g.missing.some((m) => m.includes('공사기간이 정해지지')), '지원금 기간 미정 차단');
  ok(g.missing.some((m) => m === '범위 확인 질문'), '지원금 범위질문 차단');
  ok(g.missing.some((m) => m.includes('내부 말')), '지원금 내부말 차단');
  const c2 = mk(); c2.sizeEstimated = true;
  const k2 = computeEstimate(c2);
  ok(docGate(c2, k2, 'subsidy').missing.some((m) => m.includes('규모가 정해지지 않아 지원금')), '지원금 규모 미정 차단');
}

// 5. 우회 서명 — 가견적 사유를 최종/지원금에 재사용 금지, 범위·부가세·계획 변경 무효
{
  const c = mk(); const base = computeEstimate(c);
  c.calledPrice = String(base.effectiveFloorPrice - 10); c.finalQuote = false;
  let k = computeEstimate(c);
  c.gateBypass = makeGateBypass(c, k, '손님이 급하다고 함');
  ok(gateBypassValid(c, k, 'quote') === true, '가견적 우회 유효');
  ok(gateBypassValid(c, k, 'subsidy') === false, '지원금 재사용 금지');
  ok(gateBypassValid(c, k, 'contract') === false, '계약서 재사용 금지');
  c.finalQuote = true; k = computeEstimate(c);
  ok(gateBypassValid(c, k, 'quote') === false, '최종 견적 재사용 금지');
  c.finalQuote = false; c.includeVat = true; k = computeEstimate(c);
  ok(gateBypassValid(c, k, 'quote') === false, '부가세 변경 시 무효');
}

// 6. 변동 기록만으로 최종 제목 금지 / 하한 아래 확정 특약 금지
{
  const c = mk();
  c.changeLogs = [{ id: 'x', item: '변동', amount: 10, type: 'increase', agreed: false }];
  c.finalQuote = false;
  const k = computeEstimate(c);
  ok(!buildQuote(c, k, null, null).title.includes('최종'), '변동만으로 최종 제목 금지');
  ok(!buildShowModel(c, k, null, null).title.includes('최종'), '보여주기 최종 제목 금지');
  const c2 = mk(); c2.finalQuote = true; c2.calledPrice = '10';
  const k2 = computeEstimate(c2);
  ok(k2.belowFloor === true, '하한 아래 전제');
  ok(!buildQuote(c2, k2, null, null).clauses.some((cl) => cl.includes('확정 견적입니다')), '하한 아래 확정 특약 금지');
}

// 7. 발주 문자 excluded·conditional 제외 / 추가작업 문자 게이트
{
  const c = mk('안동 24평 아파트 도배 장판 견적 부탁드립니다');
  let k = computeEstimate(c);
  const mat = k.items.find((i) => i.category === '자재' && i.amount > 0);
  c.excludedItems = [mat.id];
  c.extraLines = [{ id: 'e9', name: '미합의 대리석', amount: 100, clientDelta: 100, agreed: false, axis: 'material' }];
  k = computeEstimate(c);
  const msg = orderMessage(c, k, null);
  ok(!msg.includes(mat.name), '발주 제외 자재 미포함');
  ok(!msg.includes('미합의 대리석'), '발주 conditional 미포함');
}
{
  const c = mk();
  const log = { id: 'x', item: '최소선 조정', reason: '최소선 300 때문', amount: 0, days: -5, agreed: false, type: 'decrease' };
  c.changeLogs = [log];
  const k = computeEstimate(c);
  const g = docGate(c, k, 'change', changeMessage(c, log));
  ok(g.ok === false, '추가작업 문자 차단');
  ok(g.missing.some((m) => m.includes('금액이 0원')), '추가작업 금액0 차단');
  ok(g.missing.some((m) => m.includes('기간이 음수')), '추가작업 기간 음수 차단');
  ok(g.missing.some((m) => m.includes('합의되지 않은')), '추가작업 미합의 차단');
  ok(g.missing.some((m) => m.includes('내부 말')), '추가작업 내부말 차단');
  const good = { id: 'y', item: '배관 교체', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase' };
  c.changeLogs = [good];
  ok(docGate(c, computeEstimate(c), 'change', changeMessage(c, good)).ok === true, '정상 추가작업 문자 통과');
}

// 내부말 필드 정화 — 추가작업 이름·공종명·손님 이름·보여주기
{
  const c = mk();
  c.extraLines = [{ id: 'e1', name: '최소선 조정', amount: 1, clientDelta: 50, agreed: true }];
  const k = computeEstimate(c);
  ok(!quoteText(buildQuote(c, k, null, null), k).includes('최소선'), '견적서 추가작업 내부말 정화');
  ok(showModelLeaks(buildShowModel(c, k, null, null)).length === 0, '보여주기 누출 0');
  const c2 = mk(); c2.trade = 'custom'; c2.tradeName = '최소선 300 공사';
  const k2 = computeEstimate(c2);
  ok(!buildQuote(c2, k2, null, null).title.includes('최소선'), '공종명 내부말 제목 정화');
  ok(!quoteText(buildQuote(c2, k2, null, null), k2).includes('최소선'), '공종명 내부말 본문 정화');
}

console.log(`round722-v454 ${n} checks ok`);
