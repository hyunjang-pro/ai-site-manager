// 라운드151~155 회귀: 인력사무소 배정 기록 · 발주 납기(시작일) 지문 ·
// 시작일 지우기 부활 차단 · 현장 할 일 삭제/중복/복제 잔여 · 손님 연락 기록 ·
// 케이스 0건 · 교차검수+실사용 판정. 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase, duplicateCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate, dispatchMessage, orderMessage, neighborMessage } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { buildOrderGroups, makeOrderCheck, orderCheckState } from '../src/lib/orders.js';
import { normalizeContactLog, addContactEntry, removeContactEntry, lastContact } from '../src/lib/contactLog.js';
import { applyMerge } from '../src/lib/merge.js';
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

// ── 151 인력사무소 소개·배정 기록 ──
{
  const lc = { trade: 'labor', sizeValue: '3', sizeUnit: '명', laborDays: 2 };
  const groups = buildOrderGroups(lc, computeEstimate(lc), null, null);
  ok(groups.length === 1 && groups[0].id === 'agency'
    && groups[0].items.some((i) => /3명 × 2일/.test(i.qty)),
  '151 인력사무소 배정 그룹 (인원×일수)');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(!/\['waste', 'labor'\]\.includes\(trade\)/.test(build) && /배정 확정/.test(build),
    '151 시공 탭 인력 배정 체크 표시 (이전엔 그룹이 있어도 숨김)');
  const check = makeOrderCheck(groups[0], '2026-12-18', '2026-12-21');
  ok(orderCheckState(check, groups[0], '2026-12-21') === 'done', '151 배정 확정 기록 유지');
  const bigger = buildOrderGroups({ ...lc, sizeValue: '5' }, computeEstimate({ ...lc, sizeValue: '5' }), null, null)[0];
  ok(orderCheckState(check, bigger, '2026-12-21') === 'stale', '151 인원 바뀌면 배정 다시 확인');
}

// ── 152 자재 발주 표시 잔여 — 시작일(납기) 변경 ──
{
  const wc = { trade: 'wallpaper', sizeValue: '24', sizeUnit: '평' };
  const g = buildOrderGroups(wc, computeEstimate(wc), null, null)[0];
  const check = makeOrderCheck(g, '2026-12-18', '2026-12-21');
  ok(orderCheckState(check, g, '2026-12-21') === 'done', '152 같은 시작일이면 발주 완료 유지');
  ok(orderCheckState(check, g, '2026-12-28') === 'stale-date', '152 시작일 바뀌면 납기 다시 확인');
  ok(orderCheckState(check, g, '') === 'stale-date', '152 시작일 지우면 납기 다시 확인');
  const noDate = makeOrderCheck(g, '2026-12-18', '');
  ok(orderCheckState(noDate, g, '2026-12-21') === 'stale-date', '152 발주 뒤 시작일 정해지면 다시 확인');
  const legacy = { at: '2026-12-01', fp: check.fp };
  ok(orderCheckState(legacy, g, '2026-12-28') === 'done', '152 sd 없는 옛 기록은 완료 존중');
  ok(orderCheckState(check, g) === 'done', '152 시작일 안 넘긴 옛 호출은 날짜 비교 없음');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/시작일 바뀜 · 납기 다시 확인/.test(build) && /makeOrderCheck\(g, kstToday\(\), c\.startDate/.test(build),
    '152 시공 탭 납기 재확인 배선');
}

// ── 153 일정 시작일 변경 연동 — 날짜 지우기 부활 차단 ──
{
  const c = { trade: 'demolition', sizeValue: '24', sizeUnit: '평', location: '안동 상가', startDate: '', dispatch: { date: '', time: '08:00' } };
  const calc = computeEstimate(c);
  ok(/날짜 미정/.test(dispatchMessage(c, calc).split('\n')[0]), '153 지운 뒤 인부 문자 날짜 미정 (옛 날짜 부활 없음)');
  ok(/납기: 착공 전/.test(orderMessage(c, calc, {})), '153 지운 뒤 발주 납기 착공 전');
  ok(/착공 날짜가 정해지면/.test(neighborMessage(c)), '153 지운 뒤 이웃 안내 날짜 미정');
  const withStart = { ...c, startDate: '2026-12-21', dispatch: { date: '2026-12-20', time: '08:00' } };
  ok(/납기: 2026-12-21/.test(orderMessage(withStart, calc, {})), '153 발주 납기는 시작일 우선 (dispatch 옛 날짜보다)');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/startDate: '', workDays: '', dispatch: \{ \.\.\.\(c\.dispatch \|\| \{\}\), date: '' \}/.test(build),
    '153 날짜 지우기가 dispatch.date까지 비움');
}

// ── 154 현장 메모·할 일 — 삭제·중복·복제 잔여 ──
{
  const survey = src('../src/components/tabs/SurveyTab.jsx');
  ok(/removeItem/.test(survey) && /항목 삭제/  /* 라운드201: 2단계 확인 DeleteButton으로 교체 */.test(survey), '154 맞춤 체크 항목 삭제 가능 (이전엔 삭제 불가)');
  ok(/같은 제목의 항목이 이미 있어요/.test(survey), '154 같은 제목 중복 추가 차단 (금액 두 줄 방지)');
  ok(/parseManwonInput\(amount\.trim\(\)\)/.test(survey), '154 예상 추가금 억천 표기 파싱 (15만원→0 방지)');
  const c = mk('안동 24평 아파트 도배 장판 해주세요 실크벽지로요');
  Object.assign(c, {
    customChecklist: [{ id: 'c1', label: '전 손님 할일', memo: '현관 비번 메모', amount: 15 }],
    lineEdits: { a: { amount: 999 } }, workDays: '5', distanceKm: '40',
    contactLog: [{ id: 'ct1', date: '2026-12-01', kind: '전화', memo: '통화함' }],
  });
  c.dispatch = { ...c.dispatch, date: '2026-12-20', meeting: '경비실 앞', dayPay: '22', parking: '지하주차' };
  const copy = duplicateCase(c);
  ok(copy.customChecklist.length === 0 && Object.keys(copy.lineEdits).length === 0
    && copy.contactLog.length === 0, '154 복제: 할 일·줄 직접수정·연락 기록 초기화');
  ok(copy.workDays === '' && copy.distanceKm === '' && !copy.dispatch.meeting
    && !copy.dispatch.dayPay && !copy.dispatch.date, '154 복제: 기간·거리·집결/일당 안내 초기화');
  ok(computeEstimate(copy).clientPrice > 0, '154 복제본 금액 산출 유지');
}

// ── 155 손님 연락 기록 ──
{
  let log = addContactEntry([], { date: '2026-12-18', kind: '전화', memo: '견적 보고 전화' });
  log = addContactEntry(log, { date: '2026-12-17', kind: '카톡', memo: '사진 받음' });
  ok(log.length === 2 && log[0].date === '2026-12-17' && lastContact(log).kind === '전화',
    '155 연락 기록 날짜순·최근 기록');
  ok(addContactEntry(log, { date: '깨진날짜', kind: '이상한종류', memo: '' }).length === 2,
    '155 빈 기록은 안 쌓임');
  const fixed = addContactEntry([], { date: '2026-02-30', kind: '이상한종류', memo: '메모' });
  ok(fixed[0].date === '' && fixed[0].kind === '전화', '155 깨진 날짜·종류 정규화');
  ok(removeContactEntry(log, log[0].id).length === 1, '155 연락 기록 삭제');
  ok(normalizeContactLog([null, 'x', { date: '2026-12-01', kind: '문자', memo: 'a' }, { date: '2026-12-01', kind: '문자', memo: 'a' }]).length === 1,
    '155 깨진 원소·중복 걷어냄');
  const restored = sanitizeStoredCase({ trade: 'wallpaper', contactLog: [{ id: 'x', date: '2026-12-01', kind: '방문', memo: '답사' }, null] });
  ok(restored.contactLog.length === 1 && restored.contactLog[0].kind === '방문', '155 저장본 정규화');
  const cur = { id: 'a', title: '현장', contactLog: [{ id: 'ct1', date: '2026-12-01', kind: '전화', memo: '이 폰' }], quoteVersions: [], photos: [] };
  const inc = { id: 'a', title: '현장', contactLog: [{ id: 'ct2', date: '2026-12-02', kind: '문자', memo: '다른 폰' }], quoteVersions: [], photos: [] };
  const merged = applyMerge([cur], [inc], { a: 'current' });
  ok(merged[0].contactLog.length === 2, '155 병합에서 연락 기록 합집합 (어느 쪽 골라도 보존)');
  const info = src('../src/components/tabs/InfoTab.jsx');
  ok(/손님 연락 기록/.test(info) && /addContactEntry/.test(info), '155 고객 정보 연락 기록 배선');
  ok(POOL_META.collected === 682 && POOL_META.detail === 290 && POOL_META.embedded === 479,
    '155 풀 682·범위확인 290·임베딩 479 유지 (신규 0건)');
  const extra24 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra24.json', import.meta.url), 'utf8'));
  ok(extra24.cases.length === 0 && extra24.meta.new === 0
    && /템플릿/.test(extra24.meta.note) && /구간표/.test(extra24.meta.note),
  '155 extra24 0건·제외 사유 기록 (템플릿·구간표)');
}

// ── 155 교차검수 + 실사용 판정 (시뮬레이션) ──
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
    c.contactLog = [{ id: 'ct9', date: '2026-12-18', kind: '전화', memo: '원가 하한 마진 얘기함 999' }];
    c.customChecklist = [{ id: 'c9', label: '내부 할일', memo: '원가 확인', amount: 0 }];
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && calc.lineEditWarnings.length === 0
      && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
    `155 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(doc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w)) && !/777|666|555|999|연락 기록|내부 할일/.test(txt) && copyGateForText(txt).ok,
    `155 ${name} 줄합·보여주기·문서 누출 0 (연락 메모·할 일 포함)`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice
      && restored.contactLog.length === 1, `155 ${name} 저장·복구 금액 동일·연락 기록 보존`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `155 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round151-155 total ${n} checks passed`);
