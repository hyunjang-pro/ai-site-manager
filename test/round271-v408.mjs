// 라운드271~280 회귀: 죽은 트럭 입력 제거 · 담수 미래 시각 · 만능 견적
// 입력 상한 · 석면 연도/면적 · 폐기물 면적 상한 · 백업 설정 정화 ·
// 답사/AI 금액 상한 · 햇빛 대비 · 케이스 0건 2회 · 교차검수+실사용 판정.
// 새 기록 카드 추가 없음 — 코드 감사로 찾은 실제 결함만 고쳤다.
// 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate, clampCountInput, clampManInput } from '../src/lib/pricing.js';
import { waterproofStatus } from '../src/lib/gates.js';
import { assessAsbestos } from '../src/lib/asbestos.js';
import { computeWaste } from '../src/lib/waste.js';
import { sanitizeImportedSettings, sanitizeDeletedCases } from '../src/lib/backup.js';
import { normalizeCaseAnalysis } from '../src/lib/gemini.js';
import { buildQuote, quoteText, docGate, buildSubsidySheet } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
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
const root = new URL('../src/', import.meta.url).pathname;
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|jsx)$/.test(name)) files.push(p);
  }
};
walk(root);
const DEMO = '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다';

// ── 271 죽은 트럭 입력 제거 + 운반 방법 선택 표시 ──
{
  const survey = src('../src/components/tabs/SurveyTab.jsx');
  ok(!survey.includes('truckCount') && !survey.includes('1톤차 대수'), '271 계산에 안 붙은 트럭 대수 입력 제거');
  ok(survey.includes('폐기물 차량은 별도 항목'), '271 차량 별도 안내 표시');
  ok(/aria-pressed=\{\(lift\.mode/.test(survey) && /aria-pressed=\{lift\.mode === 'none'\}/.test(survey), '271 운반 방법 선택 aria-pressed');
}

// ── 272 담수 미래 시각·60분 표시 ──
{
  const now = Date.parse('2026-12-18T00:00:00Z');
  const future = waterproofStatus({ waterproof: { startedAt: new Date(now + 72 * 36e5).toISOString() } }, now);
  ok(future.futureStart === true && future.timeDone === false && future.remainingH === 48, '272 미래 시작은 카운트다운 시작 안 함');
  ok(future.remainingText.includes('미래'), '272 미래 시작 정직 표시');
  const almost = waterproofStatus({ waterproof: { startedAt: new Date(now - 47.999 * 36e5).toISOString() } }, now);
  ok(!almost.remainingText.includes('60분'), `272 60분 표시 없음 (${almost.remainingText})`);
  const done = waterproofStatus({ waterproof: { startedAt: new Date(now - 49 * 36e5).toISOString(), checks: { level: true, h24: true, beforeDrain: true }, belowOk: true } }, now);
  ok(done.ready === true && done.remainingText.includes('경과'), '272 48시간 경과 정상 통과 유지');
  const bad = waterproofStatus({ waterproof: { startedAt: 'garbage' } }, now);
  ok(bad.remainingText.includes('시작 전') && bad.ready === false, '272 깨진 시작 시각은 시작 전');
}

// ── 273 만능 견적 입력 표시=계산 상한 ──
{
  ok(clampCountInput('9999', 50) === '50' && clampCountInput('9999', 90) === '90', '273 인부·일수 입력 상한');
  ok(clampManInput('250000', 200) === '200' && clampManInput('999999', 10000) === '10000', '273 일당·자재비 입력 상한');
  const info = src('../src/components/tabs/InfoTab.jsx');
  ok(info.includes('clampCountInput(e.target.value, 50)') && info.includes('clampManInput(e.target.value, 200)'), '273 만능 견적 입력 정규화 적용');
  const calc = computeEstimate({ trade: 'custom', customPlan: { people: '2', days: '3', wage: '20', material: '40' } });
  ok(calc.clientPrice > 0, '273 정상 만능 견적 유지');
}

// ── 274 석면 연도·면적 + 지원금 내역서 수량 상한 ──
{
  ok(assessAsbestos({ builtYear: '2099', ceiling: 'gypsum', roof: 'tile' }).unknown === true, '274 미래 준공연도는 판단 불가');
  ok(assessAsbestos({ builtYear: '1990', ceiling: 'tex', areaSqm: '999999' }).disposalWon <= 21000000, '274 석면 면적 상한으로 처리비 폭발 없음');
  ok(assessAsbestos({ builtYear: '2020', ceiling: 'gypsum', roof: 'tile', insulation: 'no' }).unknown === false, '274 정상 연도 판정 유지');
  const sheet = buildSubsidySheet(
    { sizeValue: '9999', sizeUnit: '평', asbestos: { areaSqm: '999999' }, subsidyApplicant: { areaSqm: '999999' } },
    { trade: 'demolition', clientPrice: 500 },
  );
  ok(sheet.applicant.areaSqm <= 3300 && sheet.rows.every((r) => r.qty <= 3300), '274 지원금 내역서 수량·면적 상한');
}

// ── 275/280 케이스 0건 ──
{
  ok(POOL_META && (POOL_META.total === 944 || POOL_META.pool === 944 || JSON.stringify(POOL_META).includes('944')), '275/280 풀 944 유지');
}

// ── 276 폐기물 분리 면적 상한 ──
{
  ok(computeWaste({ scopes: { floor: { on: true, area: '999999' } } }).totalTons <= 33, '276 폐기물 면적 상한');
  ok(computeWaste({ scopes: { floor: { on: true, area: '60' } } }).totalTons === 0.6, '276 정상 폐기물 계산 유지');
  const survey = src('../src/components/tabs/SurveyTab.jsx');
  ok(survey.includes('clampManInput(e.target.value, 3300)'), '276 폐기물 면적 입력 정규화');
}

// ── 277 백업 불러오기 설정 정화 ──
{
  const out = sanitizeImportedSettings(
    { agencyFeeRate: 999, region: 123, businessName: { x: 1 }, useAi: 'yes', apiKey: 'TESTKEY-round271', rates: { labor: { helper: -5 } } },
    { apiKey: 'keep', region: '안동', agencyFeeRate: 10 },
  );
  ok(out.agencyFeeRate === 10 && out.region === '안동' && out.apiKey === 'keep', '277 소개비·지역·키 정화');
  ok(out.rates.labor.helper > 0 && out.useAi === false, '277 단가표·useAi 정화');
  ok(JSON.stringify(sanitizeDeletedCases([{ id: 'a', at: '2026-12-18' }, { id: 'a' }, 'b', null, { id: 3 }]))
    === JSON.stringify([{ id: 'a', at: '2026-12-18' }, { id: 'b', at: '' }, { id: '3', at: '' }]), '277 삭제 기록 정화');
}

// ── 278 답사·AI 금액 상한 ──
{
  const c = mk(DEMO);
  const huge = computeEstimate({
    ...c,
    customChecklist: [{ id: 'x1', label: '추가 항목', amount: 99999999 }],
    survey: { ...(c.survey || {}), custom_x1: true },
    surveyAmounts: { custom_x1: 99999999 },
  });
  const line = huge.items.find((i) => i.id === 'custom_x1');
  ok(!line || line.amount <= 10000, `278 답사 줄 1억원 상한 (${line ? line.amount : '없음'}만)`);
  const ai = normalizeCaseAnalysis({ missingCosts: [{ label: 'x', amount: 99999999 }], priceRange: { min: 99999999, max: 99999999 } });
  ok(ai.missingCosts[0].amount === 10000 && ai.priceRange.max === 100000, '278 AI 금액 상한');
  const pricing = src('../src/lib/pricing.js');
  ok(pricing.includes('Math.min(n, MAX_LINE_MAN)') && !pricing.includes('Math.min(n, 1e6)'), '278 surveyAmount 상한 통일');
}

// ── 279 햇빛 대비 ──
{
  const bids = src('../src/components/BidsScreen.jsx');
  ok(bids.includes("fav ? 'text-amber-600' : 'text-slate-500'"), '279 찜 별 대비 상향');
  const css = src('../src/index.css');
  ok(css.includes('placeholder:text-slate-600'), '279 입력 안내 글자 대비 상향');
  const ui = src('../src/components/ui.jsx');
  ok(ui.includes('aria-live="polite"'), '279 삭제 확인 상태 읽어주기');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `280 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 280 교차검수 + 실사용 판정 (시뮬레이션) ──
{
  const flows = [
    ['철거', DEMO],
    ['원복', '구미 20평 카페 원상복구 해야 해요 폐업했어요 폐기물 포함 1층'],
    ['욕실', '구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음'],
    ['도배', '안동 24평 아파트 도배 장판 해주세요 실크벽지로요'],
    ['복합', '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음'],
  ];
  for (const [name, text] of flows) {
    const c = mk(text);
    const calc = computeEstimate(c);
    const q = buildQuote(c, calc, null, null);
    const txt = quoteText(q, calc);
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `280 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `280 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `280 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `280 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round271-280 total ${n} checks passed`);
