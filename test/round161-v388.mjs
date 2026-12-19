// 라운드161~165 회귀: 견적 유효기간·재발송 · 현장 주소·지도 링크 ·
// 날씨·계절 안내 · 보증·하자 기록 · 정산 보고서 · 케이스 0건 ·
// 교차검수+실사용 판정. 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase, duplicateCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate, dispatchMessage } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { isDuplicateVersion } from '../src/lib/quoteVersion.js';
import { mapQueryFor, mapLinkFor } from '../src/lib/mapLink.js';
import { seasonalNote } from '../src/lib/weather.js';
import { addDefectEntry, toggleDefectEntry, removeDefectEntry, openDefectCount, normalizeDefectLog, warrantyLines } from '../src/lib/defectLog.js';
import { monthlySummary, settlementReportText } from '../src/lib/homeList.js';
import { applyMerge } from '../src/lib/merge.js';
import { hasScope } from '../src/lib/constants.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { kstToday } from '../src/lib/date.js';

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
const store = {};
globalThis.localStorage = {
  getItem: (k) => store[k] ?? null,
  setItem: (k, v) => { store[k] = String(v); },
};
store['aiSiteManager.supplier'] = JSON.stringify({ name: '우리업체', owner: '', bizNo: '', phone: '010-0000-0000', address: '', account: '' });

// ── 161 견적 유효기간·재발송 ──
{
  const v = { finalPrice: 500, clientPrice: 500, validUntil: '2026-12-01', clauses: ['특약A'], lines: [], excluded: [], sent: true };
  ok(isDuplicateVersion([v], { ...v }) === true, '161 같은 판 재기록은 중복 차단 유지');
  ok(isDuplicateVersion([v], { ...v, validUntil: '2027-01-05' }) === false,
    '161 유효기간 지난 뒤 다시 발행한 재발송은 새 판으로 기록 가능');
  ok(isDuplicateVersion([v], { ...v, clauses: ['특약B'] }) === false,
    '161 특약이 바뀐 판도 새 판으로 기록 가능');
  const c = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
  const calc = computeEstimate(c);
  const future = buildQuote({ ...c, quoteIssuedAt: '2099-01-01' }, calc, null, null);
  ok(future.date === kstToday() && future.validUntil < '2099-01-01',
    '161 미래 발행일은 오늘로 당겨 작성일·유효기간 정합');
  const expired = { ...c, quoteIssuedAt: '2020-01-01' };
  ok(docGate(expired, calc, 'estimate').missing.some((m) => m.includes('유효기간')),
    '161 유효기간 지난 견적 문자 차단 유지');
  const docTab = src('../src/components/tabs/DocTab.jsx');
  ok((docTab.match(/오늘 날짜로 다시 발행/g) || []).length >= 2,
    '161 문자 화면에도 다시 발행 버튼 (막다른 길 해소)');
  ok(/유효 \$\{v\.validUntil\}까지/.test(docTab), '161 보낸 견적 기록에 유효기간 표시');
}

// ── 162 현장 주소·지도 링크 ──
{
  ok(mapQueryFor({ region: '안동', location: '101동 1203호' }) === '안동 101동 1203호',
    '162 동·호수만 있으면 지역을 붙여 검색');
  ok(mapQueryFor({ region: '안동', location: '풍산읍 ○○아파트 101동 1203호' }) === '안동 풍산읍 ○○아파트',
    '162 동·호수 꼬리는 떼고 건물까지 검색');
  ok(mapQueryFor({ region: '포항', location: '포항시 남구 ○○로 12 3층' }) === '포항시 남구 ○○로 12',
    '162 시 이름이 이미 있으면 지역 중복 없음·층 꼬리 제거');
  ok(mapLinkFor({ region: '안동', location: '' }) === '', '162 주소 없으면 지도 링크 없음');
  const c = mk('구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음');
  c.location = '○○아파트 101동 1203호'; c.region = '구미';
  const msg = dispatchMessage(c, computeEstimate(c));
  ok(msg.includes('· 지도: https://map.kakao.com/?q=') && msg.includes(encodeURIComponent('구미 ○○아파트')),
    '162 인부 안내 문자에 지도 링크 포함');
  const noLoc = dispatchMessage({ ...c, location: '' }, computeEstimate(c));
  ok(!noLoc.includes('map.kakao.com'), '162 주소 없으면 인부 문자에 지도 링크 없음');
  ok(/mapLinkFor\(c\)/.test(src('../src/components/tabs/InfoTab.jsx')), '162 정보 탭 지도 버튼 같은 규칙 사용');
}

// ── 163 날씨·계절 안내 ──
{
  ok(seasonalNote(0).label === '계절 확인 필요' && seasonalNote(13).label === '계절 확인 필요',
    '163 깨진 날짜가 겨울 안내로 둔갑하지 않음');
  ok(seasonalNote(1).label === '겨울철 시공' && seasonalNote(7).label === '여름철 시공',
    '163 정상 계절 안내 유지');
  const weather = src('../src/lib/weather.js');
  ok(/tMax >= 33/.test(weather) && /폭염/.test(weather), '163 폭염(33℃ 이상) 경고 추가');
  ok(/CACHE_TTL_MS/.test(weather) && /Date\.now\(\) - hit\.at/.test(weather),
    '163 날씨 캐시 1시간 만료 (옛 예보 방지)');
  ok(/안동 기준/.test(weather), '163 모르는 지역은 안동 기준이라고 정직 표시');
  ok(/폭염/.test(src('../src/components/WeatherStrip.jsx')), '163 시공일 날씨 카드 폭염 경고 배선');
}

// ── 164 보증·하자 기록 ──
{
  let log = addDefectEntry([], { date: '2026-12-18', text: '욕실 줄눈 갈라짐' });
  log = addDefectEntry(log, { date: '2026-12-18', text: '현관문 닫힘 불량' });
  ok(log.length === 2 && openDefectCount(log) === 2, '164 하자 항목 기록·안 끝난 건수');
  log = toggleDefectEntry(log, log[0].id, '2026-12-20');
  ok(openDefectCount(log) === 1 && log[0].doneDate === '2026-12-20', '164 처리 표시·처리일 기록');
  ok(removeDefectEntry(log, log[1].id).length === 1, '164 하자 기록 삭제');
  ok(normalizeDefectLog([{ text: '' }, null, { text: '누수', date: '2026-13-40' }]).length === 1
    && normalizeDefectLog([{ text: '누수', date: '2026-13-40' }])[0].date === '',
  '164 깨진 하자 저장본 정규화');
  const bath = { trade: 'bathroom', subScopes: ['bathroom'], completedDate: '2026-12-01' };
  ok(warrantyLines(bath, hasScope).some((l) => /방수 하자보수 3년/.test(l) && /까지/.test(l)),
    '164 방수 보증 3년·만료일 안내');
  ok(warrantyLines({ trade: 'demolition', subScopes: ['demolition'] }, hasScope).length === 0,
    '164 없는 보증을 지어내지 않음');
  const c = mk('구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음');
  c.defectLog = log;
  const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
  ok(restored.defectLog.length === 2 && openDefectCount(restored.defectLog) === 1,
    '164 저장·복구 하자 기록 보존');
  ok(duplicateCase(c).defectLog.length === 0, '164 복제본에 전 손님 하자 안 묻음');
  const merged = applyMerge(
    [{ ...c, id: 'x1', defectLog: [{ id: 'd1', date: '2026-12-18', text: '줄눈', done: false, doneDate: '' }] }],
    [{ ...c, id: 'x1', defectLog: [{ id: 'd1', date: '2026-12-18', text: '줄눈', done: true, doneDate: '2026-12-19' }, { id: 'd2', date: '2026-12-19', text: '누수', done: false, doneDate: '' }] }],
    { x1: 'current' },
  );
  const mx = merged.find((x) => x.id === 'x1');
  ok(mx.defectLog.length === 2 && mx.defectLog.find((d) => d.id === 'd1').done === true,
    '164 병합 하자 합집합·처리 상태 보존');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/하자·보증 기록/.test(build) && /안 끝난 하자/.test(build), '164 시공 탭 하자 기록 UI·처리 끝 차단 배선');
  const txt = quoteText(buildQuote(c, computeEstimate(c), null, null), computeEstimate(c));
  ok(!txt.includes('줄눈 갈라짐'), '164 하자 기록은 손님 문서에 안 나감');
}

// ── 165 정산 보고서 ──
{
  const rows = [
    { title: 'A현장', stage: 'closed', _calc: { finalPrice: 500, paid: 500, remaining: 0 } },
    { title: 'B현장', stage: 'working', _calc: { finalPrice: 300, paid: 100, remaining: 200 } },
    { title: 'C현장', stage: 'balance', _calc: { finalPrice: 400, paid: 450, remaining: -50 } },
  ];
  const s = monthlySummary(rows);
  ok(s.total === 1200 && s.paid === 1050 && s.remaining === 200 && s.overpaid === 50 && s.settledCount === 1,
    '165 합계·받은 돈·받을 돈·초과 입금·정산 완료 집계');
  const report = settlementReportText(rows);
  ok(report.includes('초과 입금 50만원') && report.includes('C현장') && report.includes('초과 50만')
    && report.includes('받을 돈 200만'), '165 정산 보고서 초과·받을 돈 표시');
  ok(!INTERNAL.some((w) => report.includes(w)), '165 정산 보고서에 원가·마진 없음');
  const home = src('../src/components/HomeScreen.jsx');
  ok(/정산 보고서 복사/.test(home) && /초과 입금/.test(home) && /받은 돈/.test(home),
    '165 홈 월 요약 받은 돈·초과 입금 표시+보고서 복사 배선');
  ok(POOL_META.collected === 685 && POOL_META.detail === 293 && POOL_META.embedded === 482,
    '165 풀 685·범위확인 293·임베딩 482 유지 (신규 0건)');
  const extra26 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra26.json', import.meta.url), 'utf8'));
  ok(extra26.cases.length === 0 && extra26.meta.new === 0
    && /템플릿/.test(extra26.meta.note) && /구간표/.test(extra26.meta.note),
  '165 extra26 0건·제외 사유 기록 (템플릿·구간표)');
}

// ── 165 교차검수 + 실사용 판정 (시뮬레이션) ──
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
    c.location = c.location || '○○아파트 101동 1203호';
    c.defectLog = addDefectEntry([], { date: kstToday(), text: '내부 하자 메모' });
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `165 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(doc.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w)) && !txt.includes('내부 하자 메모') && copyGateForText(txt).ok,
    `165 ${name} 줄합·보여주기·문서 누출 0 (하자 기록 포함)`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice
      && restored.defectLog.length === 1, `165 ${name} 저장·복구 금액 동일·하자 보존`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `165 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round161-165 total ${n} checks passed`);
