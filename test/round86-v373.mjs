// 라운드86~90 회귀: 동결 MAPE 악화 분해 · 부모님 막힘(첫 실행/PIN/초안/
// 오프라인/복사 실패/공유) · 케이스 0건 정직 · 단가 확인 상태 · 교차검수.
// 실사용 판정: ①핵심 흐름 완주 ②돈 사고 경로 차단 ③문서 누출 0.
// 페르소나는 시뮬레이션이며 실제 부모님·실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { POOL_META, POOL_ROWS } from '../src/lib/referencePool.js';
import { FROZEN_VALIDATION_IDS } from '../src/lib/frozenValidation.js';
import { measureFrozen, compareFrozen, decomposeFrozen } from '../src/lib/frozenMeasure.js';
import { buildMetricsReport } from '../src/lib/metricsReport.js';
import { parseNewCaseDraft, serializeNewCaseDraft, NEW_CASE_DRAFT_TTL_MS } from '../src/lib/newCaseDraft.js';
import { rateGuideStatus, confirmRateDefaults } from '../src/lib/rateGuide.js';
import { DEFAULT_RATES } from '../src/lib/rates.js';
import { copyGateForText } from '../src/lib/copyGuard.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const INTERNAL = ['원가', '하한', '안전선', '목표가', '남는 돈', '순익', '마진', '예비비'];

// ── 86 동결 악화 분해 ──
{
  const frozen = measureFrozen(POOL_ROWS, FROZEN_VALIDATION_IDS);
  ok(frozen.measured.n === 33 && frozen.measured.mape === 53.9 && frozen.trainN === 198,
    `86 동결 n=33 MAPE 53.9 학습 198 (extra224·225 임베딩 후, 셀 중앙값 이동 53.3→53.9) (튜닝 안 함)`);
  const dec = frozen.decomposition;
  const contribSum = dec.cells.reduce((a, c) => a + c.contributionPp, 0);
  ok(Math.abs(contribSum - 53.9) < 0.1, `86 셀 기여 합=MAPE (${contribSum.toFixed(2)}pp)`);
  const partialC = dec.cells.find((c) => c.key === 'demolition|partial|c');
  ok(partialC.n === 10 && partialC.contributionPp > 15 && partialC.bias > 10,
    `86 부분철거 상가 셀이 MAPE 최대 기여 (${partialC.contributionPp}pp, 편향 +${partialC.bias}%)`);
  ok(dec.medianErrPct === 42.9 && dec.trimmedTop2Mape === 44.5,
    `86 중앙 오차 42.9%·상위2 제외 44.5% (표본 끌림 명시)`);
  ok(dec.topInfluence[0].id === 'R21-007' && dec.topInfluence[0].mapeDropPp > 5,
    `86 한 행 영향 최대 ${dec.topInfluence[0].id} -${dec.topInfluence[0].mapeDropPp}pp`);
  // 50.4→51.1 재현: extra10 두 행을 뺀 풀이 이전 상태다
  const prevRows = POOL_ROWS.filter((r) => !String(r[0]).startsWith('X10-'));
  const cmp = compareFrozen(prevRows, POOL_ROWS, FROZEN_VALIDATION_IDS);
  ok(cmp.mapeBefore === 53.8 && cmp.mapeAfter === 53.9 && cmp.deltaPp === 0.1,
    `86 변동 +0.1pp 재현 (extra224·225 임베딩 후 기준, extra10 행 제거 시 셀 중앙값 소폭 이동) (${cmp.mapeBefore}→${cmp.mapeAfter})`);
  ok(cmp.cellDeltaPp['demolition|partial|r'] < 0 && cmp.cellDeltaPp['demolition|partial|r'] > -0.1
    && cmp.cellDeltaPp['demolition|full|c'] > 0 && cmp.cellDeltaPp['demolition|full|c'] < 0.15
    && Math.abs(cmp.cellDeltaPp['demolition|restore|c']) < 0.001,
    `86 변동은 부분철거 주거·전체철거 상가 셀 중앙값 이동만 (${JSON.stringify(cmp.cellDeltaPp)})`);
  ok(cmp.changed.length === 8 && cmp.newRows.join(',') === 'X10-001,X10-002',
    `86 예측 바뀐 동결 행 8건·신규 학습 2건이 원인`);
  ok(decomposeFrozen([]).n === 0, '86 빈 분해 안전');
  const report = buildMetricsReport({ frozen, cases: [], funnelRows: [] });
  ok(/오차 분해/.test(report) && /표본 한계/.test(report) && /튜닝 금지/.test(report)
    && /셀 demolition\|partial\|c/.test(report),
    '86 지표 보고에 분해·표본 한계·튜닝 금지 명시');
}

// ── 87 부모님 막힘 ──
{
  // 새 현장 초안: 왕복·만료·깨진 값·빈 초안
  const now = 1700000000000;
  const raw = serializeNewCaseDraft({ text: '구미 20평 카페 원복', customer: { name: '김사장', phone: '', location: '구미', km: '' } }, now);
  const back = parseNewCaseDraft(raw, now + 1000);
  ok(back.text === '구미 20평 카페 원복' && back.customer.name === '김사장', '87 초안 왕복');
  ok(parseNewCaseDraft(raw, now + NEW_CASE_DRAFT_TTL_MS + 1) === null, '87 오래된 초안 만료');
  ok(parseNewCaseDraft('{깨짐', now) === null && serializeNewCaseDraft({ text: ' ', customer: {} }, now) === '',
    '87 깨진·빈 초안 무시');
  const modal = src('../src/components/NewCaseModal.jsx');
  ok(/loadNewCaseDraft/.test(modal) && /saveNewCaseDraft/.test(modal) && /clearNewCaseDraft\(\)/.test(modal)
    && /아까 적어 두신 글/.test(modal), '87 모달 초안 복원·저장·생성 시 삭제 배선');
  const app = src('../src/App.jsx');
  ok(/addEventListener\('offline'/.test(app) && /인터넷이 끊겼어요/.test(app)
    && /장부·견적·문서는 이 폰에서 계속/.test(app), '87 오프라인 안내 배선');
  ok((app.match(/<Toast message=\{toastMsg\}[^>]*\/>/g) || []).length >= 3,
    '87 잠금·키 화면에도 안내 토스트 표시');
  const lock = src('../src/components/LockScreen.jsx');
  ok(/attempts >= 3/.test(lock) && /아들에게 물어봐/.test(lock), '87 PIN 3회 실패 시 도움말');
  const home = src('../src/components/HomeScreen.jsx');
  ok(/cases\.length === 0/.test(home) && /아직 현장이 없어요/.test(home) && /첫 현장 만들기/.test(home),
    '87 첫 실행 빈 장부 안내');
  const clip = src('../src/lib/clipboard.js');
  ok(/const okCopy = document\.execCommand\('copy'\)/.test(clip) && /if \(okCopy\) done\(\);\s*\n\s*else fail\(\)/.test(clip),
    '87 복사 실패를 성공으로 알리지 않음');
  ok(/shareGuardedText/.test(clip) && /copyGateForText\(text, opts\)/.test(clip) && /AbortError/.test(clip),
    '87 공유도 금지어 게이트·취소 무알림');
  const doc = src('../src/components/tabs/DocTab.jsx');
  ok(/카톡으로 보내기/.test(doc) && /disabled=\{!bodyGate\.ok\} onClick=\{\(\) => shareGuardedText/.test(doc),
    '87 문서 공유 버튼도 게이트 차단 시 비활성');
}

// ── 88 케이스 0건 정직 ──
{
  ok(POOL_META.collected === 944 && POOL_META.detail === 515 && POOL_META.embedded === 684,
    `88 풀 944·범위확인 515·임베딩 684 유지 (신규 0건)`);
  const extra11 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra11.json', import.meta.url), 'utf8'));
  ok(extra11.cases.length === 0 && extra11.meta.new === 0 && /중복/.test(extra11.meta.note) && /템플릿/.test(extra11.meta.note),
    '88 extra11 0건·제외 사유 기록');
}

// ── 89 단가 확인 상태 ──
{
  const fresh = rateGuideStatus(DEFAULT_RATES, {});
  ok(fresh.doneCount === 0 && fresh.changedCount === 0 && fresh.confirmedDefaultCount === 0 && fresh.show,
    '89 미확인 상태 구분');
  const changedRates = JSON.parse(JSON.stringify(DEFAULT_RATES));
  changedRates.labor.demolition += 3;
  const mixed = rateGuideStatus(changedRates, { 'site.protect': true });
  ok(mixed.doneCount === 2 && mixed.changedCount === 1 && mixed.confirmedDefaultCount === 1,
    '89 직접 넣음/기본값 확인 분리 집계');
  const allConfirmed = rateGuideStatus(DEFAULT_RATES, confirmRateDefaults({}));
  ok(allConfirmed.doneCount === 6 && allConfirmed.confirmedDefaultCount === 6 && !allConfirmed.show,
    '89 기본값 전부 확인도 완료 처리');
  const settings = src('../src/components/SettingsModal.jsx');
  ok(settings.includes('우리 집 단가 확인') && settings.includes('지금 단가로 약') && settings.includes('RATE_SAMPLE_CASES')
    && /저장하기 전에는 실제 현장 금액이 바뀌지 않습니다/.test(settings),
    '89 확인 상태 상시 표시·입력 전 예시·저장 전 무반영 안내');
}

// ── 90 교차검수·실사용 판정 (시뮬레이션) ──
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
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `90 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    ok(doc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(buildShowModel(c, calc, null, null)).length === 0
      && !INTERNAL.some((w) => txt.includes(w)) && copyGateForText(txt).ok,
      `90 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `90 ${name} 저장·복구 금액 동일`);
    // 하한 아래로는 어떤 경로로도 최종 발송 불가 (가격 인하 미적용 유지)
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
      `90 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round86-90 total ${n} checks passed`);
