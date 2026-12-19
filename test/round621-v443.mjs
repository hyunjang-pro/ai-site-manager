// 라운드621~630 전수 크리틱 10차: 수량·노무 문자열 돈 사고·입금일·인원.
// 페르소나·점수는 시뮬레이션.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate, qtyNum } from '../src/lib/pricing.js';
import { buildQuote, quoteText } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { sanitizeCrew } from '../src/lib/dayPlan.js';
import { normalizeISODate } from '../src/lib/date.js';
import { POOL_META } from '../src/lib/referencePool.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const mk = (text) => { const r = classifyRequest(text); const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title, rawInput: text, notes: text } }); c.calibrationVersion = 3; return c; };
const base = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
const san = (patch) => sanitizeStoredCase(JSON.parse(JSON.stringify({ ...base, ...patch })));
const basePrice = computeEstimate(base).clientPrice;

// 621 추가작업 수량형 문자열 — 합의금이 0원이 되지 않는다
{
  const str = san({ extraLines: [{ id: 'e1', name: '추가', kind: 'qty', qty: '2개', unit: '10만원', agreed: true }] });
  const num = san({ extraLines: [{ id: 'e1', name: '추가', kind: 'qty', qty: 2, unit: 10, agreed: true }] });
  ok(computeEstimate(str).clientPrice === computeEstimate(num).clientPrice && computeEstimate(str).clientPrice > basePrice, '621 추가작업 수량형 문자열');
  // 정화 없이 pricing에 직접 와도(병합 경로) 같은 값
  ok(computeEstimate({ ...base, extraLines: [{ id: 'e1', name: '추가', kind: 'qty', qty: '2개', unit: '10만원', agreed: true }] }).clientPrice === computeEstimate(num).clientPrice, '621 미정화 경로 방어');
}
// 622 추가작업 노무형 문자열
{
  const str = san({ extraLines: [{ id: 'e1', name: '추가', kind: 'labor', people: '2명', days: '3일', wage: '22만원', agreed: true }] });
  const num = san({ extraLines: [{ id: 'e1', name: '추가', kind: 'labor', people: 2, days: 3, wage: 22, agreed: true }] });
  ok(computeEstimate(str).clientPrice === computeEstimate(num).clientPrice && computeEstimate(str).clientPrice > basePrice, '622 추가작업 노무형 문자열');
}
// 623 줄수정 수량·인원·일수 문자열
{
  const ed = san({ lineEdits: { a: { kind: 'labor', people: '2명', days: '3일', wage: '22만원' }, b: { kind: 'qty', qty: '2개', unit: '10만원' } } }).lineEdits;
  ok(ed.a.people === 2 && ed.a.days === 3 && ed.a.wage === 22 && ed.b.qty === 2 && ed.b.unit === 10, '623 줄수정 문자열');
  ok(qtyNum('2개') === 2 && qtyNum('10만원') === 10 && qtyNum('삼백만원') === 300 && qtyNum('abc') === 0, '623 qtyNum 파서');
}
// 624 변경로그 일수, 625 실측 일수·연인원
ok(san({ changeLogs: [{ type: 'increase', amount: 17, days: '2일' }] }).changeLogs[0].days === 2, '624 변경로그 일수 문자열');
{
  const a = san({ actuals: { ...base.actuals, days: '3일', waitDays: '2일', crewDays: '6명' } }).actuals;
  ok(a.days === '3' && a.waitDays === '2' && a.crewDays === '6', '625 실측 일수 문자열');
}
// 626 입금일 점·슬래시 표기, 없는 날짜 차단
ok(san({ paymentsLog: [{ id: 'p1', date: '2026.12.19', amount: '100만원' }] }).paymentsLog[0].date === '2026-12-19', '626 입금일 점 표기');
ok(normalizeISODate('2026/2/30') === '' && normalizeISODate('2026-12-19') === '2026-12-19', '626 없는 날짜 차단');
// 627 경쟁 견적 금액 문자열(기존 파서 유지 확인)
ok(san({ competitorQuotes: [{ id: '1', date: '2026-12-19', company: 'x', amountMan: '삼백만원' }] }).competitorQuotes[0].amountMan === 300, '627 경쟁견적 문자열');
// 628 인원 '2명' 문자열
ok(sanitizeCrew([{ role: '철거 기공', count: '2명' }])[0].count === 2, '628 인원 문자열');
// 교차검수 전 흐름
for (const [name, text] of [['철거', '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다'],
  ['주방', '포항 32평 아파트 주방 싱크대 교체 견적요'],
  ['복합', '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음'],
  ['폐기물', '안동 폐기물 2.5톤 한 차 치워주세요']]) {
  const c = mk(text); const cc = computeEstimate(c);
  const txt = quoteText(buildQuote(c, cc, null, null), cc);
  ok(copyGateForText(txt).ok && showModelLeaks(buildShowModel(c, cc, null, null)).length === 0, `전수 ${name} 누출 0`);
  ok(computeEstimate(sanitizeStoredCase(JSON.parse(JSON.stringify(c)))).clientPrice === cc.clientPrice, `전수 ${name} 저장·복구 동일`);
}
ok(POOL_META.collected === 686 && POOL_META.detail === 294 && POOL_META.embedded === 483, '케이스 풀 유지');
{
  const root = new URL('../src/', import.meta.url).pathname; const files = [];
  const walk = (dir) => { for (const name of readdirSync(dir)) { const p = join(dir, name); if (statSync(p).isDirectory()) walk(p); else if (/\.(js|jsx)$/.test(name)) files.push(p); } };
  walk(root);
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  ok(files.filter((p) => { const s = readFileSync(p, 'utf8'); return s.includes(sink) || /\beval\s*\(/.test(s) || /(?:sk|AIza)[A-Za-z0-9_-]{20,}/.test(s); }).length === 0, '위험 패턴 0');
}
console.log(`round621-630 total ${n} checks passed`);
