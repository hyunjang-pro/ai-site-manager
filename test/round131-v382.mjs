// 라운드131~135 회귀: 백업 비밀값 재귀 제거 · 분류 확인 덮어쓰기 차단 ·
// 시공 입금 보충/계약금0 안내 · 공유·키 링크 만료 잔여/소개비 상한 ·
// 병합 안내 정합/홈 검색 토큰 · 케이스 0건 · 교차검수+실사용 판정.
// 페르소나는 시뮬레이션이며 실제 부모님·실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { buildBackup, backupHasSecrets } from '../src/lib/backup.js';
import { ensureStagePayment, paymentTotal } from '../src/lib/payments.js';
import { buildSharePayload, encodeShare, decodeShare, normalizeAgencyFeeRate } from '../src/lib/share.js';
import { encodeKeyLink, decodeKeyLink } from '../src/lib/keyShare.js';
import { caseMatchesQuery } from '../src/lib/homeList.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { copyGateForText } from '../src/lib/copyGuard.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const INTERNAL = ['원가', '하한', '안전선', '목표가', '남는 돈', '순익', '마진', '예비비'];
const mk = (text) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  return c;
};

// ── 131 백업 비밀값 재귀 제거 ──
{
  const state = {
    settings: { apiKey: 'TESTKEY-round131', region: '안동' },
    cases: [{ id: 'c1', title: '현장', subsidyApplicant: { shopName: '가게', bizNo: '123-45-67890' }, nested: { account: '은행 000' } }],
  };
  const backup = buildBackup(state, { name: '업체', account: '은행 111', bizNo: '999-99-99999' });
  const text = JSON.stringify(backup);
  ok(!backupHasSecrets(backup) && !text.includes('TESTKEY-round131') && !text.includes('123-45-67890')
    && !text.includes('999-99-99999') && !text.includes('은행 000') && !text.includes('은행 111'),
  '131 백업에 키·계좌·사업자번호(신청자 포함) 없음');
  ok(backup.cases[0].subsidyApplicant.shopName === '가게' && backup.supplierPublic.name === '업체',
    '131 비밀값 아닌 장부 내용은 그대로 보존');
  ok(state.cases[0].subsidyApplicant.bizNo === '123-45-67890', '131 원본 장부는 건드리지 않음');
}

// ── 132 분류 확인 덮어쓰기 차단 (배선 검사) ──
{
  const modal = src('../src/components/NewCaseModal.jsx');
  ok(/fieldsRef/.test(modal) && /직접 고치신 내용을 그대로 뒀습니다/.test(modal)
    && /now\.step !== 'result'/.test(modal),
  '132 배경 AI가 수동 수정·닫힌 뒤 결과를 덮지 않음');
}

// ── 133 시공 입금 보충 + 계약금 0 안내 ──
{
  let log = ensureStagePayment([], { kind: 'balance', amount: 100, cumulative: 100, date: '2026-12-18' });
  ok(paymentTotal(log) === 100, '133 잔금 체크 전액 기록');
  log = ensureStagePayment(log, { kind: 'balance', amount: 100, cumulative: 100, date: '2026-12-18' });
  ok(paymentTotal(log) === 100 && log.length === 1, '133 같은 금액 재체크 이중 기록 없음');
  // 추가금 합의로 받을 돈 100→150, 다시 체크하면 모자란 50만 보충
  log = ensureStagePayment(log, { kind: 'balance', amount: 60, cumulative: 150, date: '2026-12-19' });
  ok(paymentTotal(log) === 150 && log.length === 2 && new Set(log.map((p) => p.id)).size === 2,
    '133 추가금 뒤 재체크 시 모자란 만큼만 보충');
  const build = src('../src/components/tabs/BuildTab.jsx');
  const doc = src('../src/components/tabs/DocTab.jsx');
  ok(/계약금 없음 — 중도금/.test(build) && /계약금 없음 — 중도금부터/.test(doc)
    && !/선금 없음 — 완료 후 전액/.test(build + doc),
  '133 계약금0·중도금 있음이면 전액 수금으로 안내하지 않음');
  ok(/filter\(\(\[on, done\]\) => on && done\)/.test(build), '133 입금 확인 분모는 실제 단계 수');
}

// ── 134 공유·키 링크 만료 잔여 + 소개비 상한 ──
{
  const good = buildSharePayload({ region: '안동', agencyFeeRate: 25 }, { name: '업체' });
  ok(good.s.agencyFeeRate === 10, '134 공유 페이로드 소개비 10% 상한');
  ok(decodeShare(encodeShare(good))?.s?.region === '안동', '134 정상 공유 링크 적용 가능');
  ok(decodeShare(encodeShare({ v: 2, s: { region: '안동' } })) === null,
    '134 만료 정보 없는 링크는 영구 링크로 인정 안 함');
  ok(decodeShare(encodeShare({ v: 2, s: {}, t: Date.now(), exp: Date.now() + 365 * 24 * 3600 * 1000 })) === null,
    '134 먼 미래 만료 공유 링크 거부');
  ok(decodeShare(encodeShare({ v: 2, s: {}, t: Date.now() - 8 * 24 * 3600 * 1000 })) === null,
    '134 7일 지난 옛 링크 거부');
  const now = Date.now();
  ok(decodeKeyLink(encodeKeyLink('dummy', now), now).key === 'dummy', '134 정상 키 링크 적용 가능');
  ok(decodeKeyLink(encodeKeyLink('dummy', now + 365 * 24 * 3600 * 1000), now).error === 'expired',
    '134 먼 미래 만료 키 링크 거부');
  ok(normalizeAgencyFeeRate(0) === 0 && normalizeAgencyFeeRate('') === 10
    && normalizeAgencyFeeRate(-5) === 0 && normalizeAgencyFeeRate(99) === 10
    && normalizeAgencyFeeRate('7.5') === 7.5,
  '134 소개비 0% 허용·상한 10·깨진 값 기본 10');
  const c = mk('안동 인력 파견 5명');
  c.agencyFeeRate = 50;
  ok(sanitizeStoredCase(c).agencyFeeRate === 10, '134 저장본 소개비도 상한 10으로 정규화');
}

// ── 135 병합 안내 정합 + 홈 검색 토큰 + 케이스 0건 ──
{
  const panel = src('../src/components/MergePanel.jsx');
  ok(/removedByDelete/.test(panel) && /돈 기록 있는 현장은 지워지지 않아요/.test(panel),
    '135 병합 안내가 삭제 전파와 정합');
  const c = { title: '카페 철거', clientName: '김사장', location: '안동시', region: '안동', clientPhone: '010-1234-5678', notes: '' };
  ok(caseMatchesQuery(c, '안동 철거', '철거') && caseMatchesQuery(c, '철거 안동', '철거'),
    '135 띄어 쓴 두 낱말 순서 무관 검색');
  ok(caseMatchesQuery(c, '김사장 5678', '철거') && !caseMatchesQuery(c, '안동 욕실', '철거'),
    '135 이름+전화 뒷자리 조합, 없는 낱말은 제외');
  ok(POOL_META.collected === 973 && POOL_META.detail === 543 && POOL_META.embedded === 712,
    '135 풀 973·범위확인 543·임베딩 712 유지 (신규 0건)');
  const extra20 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra20.json', import.meta.url), 'utf8'));
  ok(extra20.cases.length === 0 && extra20.meta.new === 0
    && /템플릿/.test(extra20.meta.note) && /평균/.test(extra20.meta.note),
  '135 extra20 0건·제외 사유 기록 (템플릿·평균)');
}

// ── 135 교차검수 + 실사용 판정 (시뮬레이션) ──
{
  const flows = [
    ['철거', '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다'],
    ['원복', '구미 20평 카페 원상복구 해야 해요 폐업했어요 폐기물 포함 1층'],
    ['욕실', '구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음'],
    ['도배', '안동 24평 아파트 도배 장판 해주세요 실크벽지로요'],
    ['복합', '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음'],
  ];
  for (const [name, text] of flows) {
    const c = mk(text);
    c.actuals = { ...c.actuals, contractMan: '777', settledMan: '666', costMan: '555' };
    c.subsidyApplicant = { ...c.subsidyApplicant, bizNo: '123-45-67890' };
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && calc.lineEditWarnings.length === 0
      && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
    `135 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    ok(doc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(buildShowModel(c, calc, null, null)).length === 0
      && !INTERNAL.some((w) => txt.includes(w)) && !/777|666|555|123-45/.test(txt) && copyGateForText(txt).ok,
    `135 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `135 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `135 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round131-135 total ${n} checks passed`);
