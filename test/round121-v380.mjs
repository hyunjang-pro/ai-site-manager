// 라운드121~125 회귀: 일수·인원·줄 단가·가족 단가 입력 경계 · 빈 장부 저장 ·
// 케이스 0건 정직 · 교차검수+실사용 판정. 페르소나는 시뮬레이션이며 실제 부모님·실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase, loadState, saveStateDetailed, defaultState } from '../src/lib/storage.js';
import { computeEstimate, MAX_SCHEDULE_DAYS, MAX_LINE_MAN } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { DEFAULT_RATES, cloneRates, normalizeRates, mergeRates, rateCap } from '../src/lib/rates.js';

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
const demo = () => mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');

// ── 121 일수·인원·직접 계획 경계 ──
{
  const c = demo();
  const base = computeEstimate(c);
  const huge = computeEstimate({ ...c, scheduleEdit: { days: 3650, mode: 'people' }, workDays: 3650 });
  ok(huge.workDays === MAX_SCHEDULE_DAYS && huge.clientPrice < base.clientPrice * 50 && huge.lineEditSevereWarnings.length >= 1,
    `121 일수 3650 오입력이 인건비를 무한 곱하지 않음 (${base.clientPrice}만→${huge.clientPrice}만, 표시 ${huge.workDays}일)`);
  const sane = computeEstimate({ ...c, scheduleEdit: { days: 5, mode: 'people' } });
  ok(sane.workDays === 5 && sane.clientPrice > base.clientPrice, '121 정상 일수 변경(5일)은 그대로 반영');
  ok(sanitizeStoredCase({ ...c, scheduleEdit: { days: 3650, mode: 'people' } }).scheduleEdit.days === 90
    && sanitizeStoredCase({ ...c, scheduleEdit: { days: 'abc', mode: 'bogus' } }).scheduleEdit.mode === '',
  '121 저장 정규화: 일수 상한·깨진 모드 정리');

  const custom = mk('기타 작업 견적');
  custom.trade = 'custom';
  custom.customPlan = { people: '999', days: '999', wage: '250000', material: '999999', equip: '', waste: '' };
  const calc = computeEstimate(custom);
  ok(calc.clientPrice < 100000 && calc.lineEditSevereWarnings.length >= 1,
    `121 직접 계획 999명×999일×원단위 일당이 억 단위로 안 나감 (${calc.clientPrice}만, 게이트 경고 ${calc.lineEditSevereWarnings.length}건)`);
  ok(docGate({ ...custom, finalQuote: true }, calc, 'quote', quoteText(buildQuote(custom, calc, null, null), calc)).ok === false,
    '121 극단 직접 계획은 최종 문서 게이트 차단');
  const plan = sanitizeStoredCase(custom).customPlan;
  ok(plan.people === '50' && plan.days === '90' && plan.wage === '200' && plan.material === '10000',
    '121 직접 계획 저장 정규화 상한');
  const normal = mk('기타 작업 견적');
  normal.trade = 'custom';
  normal.customPlan = { people: '2', days: '3', wage: '22', material: '40', equip: '20', waste: '30' };
  const normalCalc = computeEstimate(normal);
  ok(normalCalc.lineEditWarnings.length === 0 && normalCalc.clientPrice > 0,
    `121 정상 직접 계획은 경고 없음 (${normalCalc.clientPrice}만)`);
}

// ── 122 줄 단가·가족 단가 경계 ──
{
  const c = demo();
  const base = computeEstimate(c);
  const small = base.items.find((i) => i.amount > 0 && i.amount < 20);
  ok(!!small, '122 작은 줄 존재 확인');
  const edited = computeEstimate({ ...c, lineEdits: { [small.key]: { kind: 'amount', amount: 99999, engineAmountMan: small.amount } } });
  ok(edited.lineEditSevereWarnings.length >= 1
    && edited.items.find((i) => i.key === small.key).amount === MAX_LINE_MAN,
  `122 작은 줄(${small.amount}만) 극단 편집 경고+상한 (기존엔 경고 0)`);
  const qtyEdit = computeEstimate({ ...c, lineEdits: { [small.key]: { kind: 'qty', qty: 10000, unit: 10000, engineAmountMan: small.amount } } });
  ok(qtyEdit.items.find((i) => i.key === small.key).amount === MAX_LINE_MAN
    && qtyEdit.lineEditSevereWarnings.length >= 1,
  '122 수량×단가 곱셈 폭발 상한+경고');
  const agreedHuge = computeEstimate({ ...c, extraLines: [{ id: 'x1', name: '추가 작업', amount: 99999, agreed: true, axis: 'labor' }] });
  ok(agreedHuge.lineEditSevereWarnings.length >= 1, '122 합의 추가 작업 1억 상한 도달 시 게이트 경고');
  const agreedNormal = computeEstimate({ ...c, extraLines: [{ id: 'x2', name: '배관 교체', amount: 40, agreed: true, axis: 'labor' }] });
  ok(agreedNormal.lineEditWarnings.length === 0, '122 정상 합의 추가 작업은 경고 없음');

  const rates = cloneRates(DEFAULT_RATES);
  rates.labor.demolition = 220000; // 원 단위 오입력
  rates.buffer = 600;
  rates.labor.helper = -5;
  rates.site.overhead = 300; // 가족이 넣을 수 있는 현실 값
  const normalized = normalizeRates(rates);
  ok(normalized.labor.demolition === DEFAULT_RATES.labor.demolition
    && normalized.buffer === DEFAULT_RATES.buffer
    && normalized.labor.helper === DEFAULT_RATES.labor.helper
    && normalized.site.overhead === 300,
  '122 가족 단가 원단위·음수·예비비 600% 차단, 현실 값(공과잡비 300)은 유지');
  ok(mergeRates(DEFAULT_RATES, { labor: { demolition: 25 } }).labor.demolition === 25
    && rateCap(['labor', 'demolition']) === 100,
  '122 정상 가족 단가(기공 25만)는 그대로 반영');
  const wonRates = cloneRates(DEFAULT_RATES); wonRates.labor.demolition = 220000;
  const priced = computeEstimate({ ...c, unitPriceSnapshot: wonRates });
  ok(priced.clientPrice === base.clientPrice,
    `122 원단위 단가 스냅샷이 견적을 바꾸지 않음 (${priced.clientPrice}만)`);
  const lineEditor = src('../src/components/LineEditor.jsx');
  const settings = src('../src/components/SettingsModal.jsx');
  ok(lineEditor.includes('일당은 만원 단위') && lineEditor.includes('작업일수는 90일까지')
    && settings.includes('rateCap(f.path)'),
  '122 화면 입력 경계·만원 단위 안내 배선');
}

// ── 123 빈 장부·저장 견고성 ──
{
  const store = {};
  globalThis.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  store['aiSiteManager.v1'] = JSON.stringify({ cases: [], deletedCases: [{ id: 'gone' }], settings: {} });
  ok(loadState().cases.length === 0, '123 전부 지운 빈 장부가 예시 6건으로 되살아나지 않음');
  store['aiSiteManager.v1'] = JSON.stringify({ cases: [null, 42, '깨짐'], settings: {} });
  ok(loadState().cases.length === 6, '123 전부 깨진 저장본은 예시/백업으로 복구 (빈 장부와 구분)');
  // 용량: 백업 사본이 공간을 막으면 백업을 비우고 본문 저장
  const quotaStore = { 'aiSiteManager.v1.backup': 'x'.repeat(10) };
  globalThis.localStorage = {
    getItem: (k) => (k in quotaStore ? quotaStore[k] : null),
    setItem: (k, v) => {
      const total = Object.entries(quotaStore).reduce((s, [kk, vv]) => s + (kk === k ? 0 : vv.length), 0) + String(v).length;
      if (total > 60000) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; }
      quotaStore[k] = String(v);
    },
    removeItem: (k) => { delete quotaStore[k]; },
  };
  quotaStore['aiSiteManager.v1'] = JSON.stringify({ cases: [{ id: 'a', title: '현장' }], settings: {} });
  quotaStore['aiSiteManager.v1.backup'] = 'y'.repeat(55000);
  const saved = saveStateDetailed({ ...defaultState(), cases: defaultState().cases.slice(0, 1) });
  ok(saved.ok === true && !!quotaStore['aiSiteManager.v1'],
    `123 백업이 공간을 막아도 본장부 저장 성공 (backupDropped=${saved.backupDropped === true})`);
  delete globalThis.localStorage;
}

// ── 124 케이스 0건 정직 ──
{
  ok(POOL_META.collected === 681 && POOL_META.detail === 289 && POOL_META.embedded === 478,
    '124 풀 681·범위확인 289·임베딩 478 유지 (신규 0건)');
  const extra18 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra18.json', import.meta.url), 'utf8'));
  ok(extra18.cases.length === 0 && extra18.meta.new === 0
    && /평균/.test(extra18.meta.note) && /가격표/.test(extra18.meta.note) && /구간표/.test(extra18.meta.note),
  '124 extra18 0건·제외 사유 기록 (평균·가격표·구간표)');
}

// ── 125 교차검수 + 실사용 판정 (시뮬레이션) ──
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
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && calc.lineEditWarnings.length === 0
      && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
    `125 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    ok(doc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(buildShowModel(c, calc, null, null)).length === 0
      && !INTERNAL.some((w) => txt.includes(w)) && !/777|666|555/.test(txt) && copyGateForText(txt).ok,
    `125 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `125 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `125 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round121-125 total ${n} checks passed`);
