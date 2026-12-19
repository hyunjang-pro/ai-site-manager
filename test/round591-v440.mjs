// 라운드591~600 전수 크리틱 7차: 협상·실측·견적판·일수·층수·일당 문자열.
// 페르소나·점수는 시뮬레이션.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { actualsSummary, sentPriceOf } from '../src/lib/actuals.js';
import { finalSignal } from '../src/lib/budget.js';
import { POOL_META } from '../src/lib/referencePool.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const mk = (text) => { const r = classifyRequest(text); const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title, rawInput: text, notes: text } }); c.calibrationVersion = 3; return c; };
const base = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
const calc = computeEstimate(base);

// 591 협상 제안가 문자열 — 손해 제안은 빨강
ok(finalSignal(calc, { ...base, negotiation: { proposal: '200만원' } }).level === 'red', '591 제안가 문자열 빨강');
ok(sanitizeStoredCase({ ...base, negotiation: { proposal: '삼백만원' } }).negotiation.proposal === '300', '591 제안가 정규화');
// 592 실측 금액 문자열
{
  const s = actualsSummary({ ...base, actuals: { sentMan: '300만원', contractMan: '삼백만원', settledMan: '3,000,000원' } });
  ok(s.sentMan === 300 && s.contractMan === 300 && s.settledMan === 300 && s.usable, '592 실측 문자열 보존');
  ok(sentPriceOf({ quoteVersions: [{ sent: true, finalPrice: '300만원' }] }).man === 300, '592 견적판 발송가 문자열');
  const c = sanitizeStoredCase({ ...base, actuals: { ...base.actuals, sentMan: '3,000,000원' } });
  ok(c.actuals.sentMan === '300', '592 저장 정화 원 단위');
}
// 593 보낸 견적판 금액 문자열
{
  const c = sanitizeStoredCase({ ...base, quoteVersions: [{ id: 'q1', sent: true, finalPrice: '300만원', clientPrice: '삼백만원', lines: [{ name: '철거', amount: '17만원' }] }] });
  ok(c.quoteVersions[0].finalPrice === 300 && c.quoteVersions[0].clientPrice === 300 && c.quoteVersions[0].lines[0].amount === 17, '593 견적판·줄 금액 보존');
}
// 594~596 일수·층수·일당 문자열
ok(sanitizeStoredCase({ ...base, workDays: '3일' }).workDays === 3, '594 작업일수 문자열');
ok(sanitizeStoredCase({ ...base, lifting: { ...base.lifting, floor: '3층' } }).lifting.floor === 3, '595 층수 문자열');
ok(sanitizeStoredCase({ ...base, dispatch: { ...base.dispatch, dayPay: '22만원' } }).dispatch.dayPay === '22', '596 일당 문자열');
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
console.log(`round591-600 total ${n} checks passed`);
