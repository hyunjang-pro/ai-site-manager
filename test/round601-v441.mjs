// 라운드601~610 전수 크리틱 8차: 답사금액·비율·단위 문자열.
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
const san = (patch) => sanitizeStoredCase(JSON.parse(JSON.stringify({ ...base, ...patch })));

// 601 답사 조정 금액 원·한글 표기 소실
ok(san({ surveyAmounts: { waste: '500,000원' } }).surveyAmounts.waste === 50, '601 답사금액 원 단위');
ok(san({ surveyAmounts: { waste: '오십만원' } }).surveyAmounts.waste === 50, '601 답사금액 한글');
// 602~603 비율 문자열이 기본값으로 돌아감
ok(san({ marginRate: '25%' }).marginRate === 25, '602 마진율 % 문자열');
{
  const p = san({ paymentPlan: { deposit: '50%', mid: '30%', balance: '20%' } }).paymentPlan;
  ok(p.deposit === 50 && p.mid === 30 && p.balance === 20, '603 입금 비율 % 문자열');
}
// 604~608 단위 문자열
ok(san({ laborDays: '3일' }).laborDays === 3, '604 인력 일수 문자열');
ok(san({ distanceKm: '30km' }).distanceKm === 30, '605 거리 문자열');
ok(san({ kitchen: { ...base.kitchen, lengthM: '3.6m' } }).kitchen.lengthM === 3.6, '606 주방 길이 문자열');
{
  const c = san({ asbestos: { ...base.asbestos, builtYear: '1998년', areaSqm: '79㎡' } });
  ok(c.asbestos.builtYear === 1998 && c.asbestos.areaSqm === 79, '607 석면 연도·면적 문자열');
}
ok(san({ subsidyApplicant: { ...base.subsidyApplicant, areaSqm: '79㎡' } }).subsidyApplicant.areaSqm === 79, '608 지원금 전용면적 문자열');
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
console.log(`round601-610 total ${n} checks passed`);
