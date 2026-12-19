// 라운드641~650 전수 크리틱 12차: 도기 개수·불리언 문자열·출근 시각·발행일·규모.
// 페르소나·점수는 시뮬레이션.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { POOL_META } from '../src/lib/referencePool.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const mk = (text) => { const r = classifyRequest(text); const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title, rawInput: text, notes: text } }); c.calibrationVersion = 3; return c; };
const base = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
const bath = mk('구미 32평 아파트 욕실 1칸 전체 리모델링 견적요');
const san = (b, patch) => sanitizeStoredCase(JSON.parse(JSON.stringify({ ...b, ...patch })));

// 641 도기 개수 '2개' — 1개 값으로 과소해지지 않는다
{
  const s = san(bath, { bathroom: { ...bath.bathroom, mode: 'singleFixture', fixture: 'toilet', fixtureCount: '2개' } });
  ok(s.bathroom.fixtureCount === 2 && computeEstimate(s).clientPrice === 150, '641 도기 개수 문자열');
}
// 642 불리언 문자열 'false' 참 오독 차단
ok(san(base, { includeVat: 'false' }).includeVat === false && san(base, { includeVat: 'true' }).includeVat === true, '642 부가세 불리언 문자열');
ok(san(base, { waste: { ...base.waste, applyActual: 'false', heavy: 'false' } }).waste.applyActual === false, '642 폐기물 불리언 문자열');
// 643 출근·종료 시각 한글 표기
{
  const d = san(base, { dispatch: { ...base.dispatch, time: '8시30분', endTime: '오후 5시' } }).dispatch;
  ok(d.time === '08:30' && d.endTime === '17:00', '643 출근 시각 표기');
  ok(san(base, { dispatch: { ...base.dispatch, time: '25시' } }).dispatch.time === '08:00', '643 잘못된 시각 기본값');
}
// 644 보낸 견적판 발행일·발주일 점 표기
{
  const s = san(base, { quoteVersions: [{ id: 'q', at: '2026.12.19', clientPrice: 300, finalPrice: 300, lines: [] }], orderChecks: { a: { done: true, date: '2026.12.19' } } });
  ok(s.quoteVersions[0].at === '2026-12-19' && s.orderChecks.a.date === '2026-12-19', '644 발행일·발주일 표기');
}
// 645 규모 쉼표 표기
ok(san(base, { sizeValue: '1,200' }).sizeValue === '1200', '645 규모 쉼표');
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
console.log(`round641-650 total ${n} checks passed`);
