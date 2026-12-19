// 라운드611~620 전수 크리틱 9차: 예상일수·날짜·일정·직접계획·폐기물실비 문자열.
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

// 611 예상일수 문자열
ok(san({ demolition: { ...base.demolition, expectedDays: '4일' } }).demolition.expectedDays === 4, '611 예상일수 문자열');
// 612 날짜 표기
ok(san({ startDate: '2026.12.20' }).startDate === '2026-12-20', '612 시작일 점 표기');
ok(san({ contractDate: '2026/12/19' }).contractDate === '2026-12-19', '612 계약일 슬래시 표기');
ok(san({ dispatch: { ...base.dispatch, date: '2026.12.20' } }).dispatch.date === '2026-12-20', '612 출근일 점 표기');
ok(san({ startDate: '2026.13.40' }).startDate === '', '612 잘못된 날짜 차단');
// 613 일정 조정 문자열
{
  const s = san({ scheduleEdit: { days: '3일', mode: 'wait' } }).scheduleEdit;
  ok(s.days === 3 && s.mode === 'wait', '613 일정 조정 문자열');
}
// 614 직접계획 인원·일수 문자열
{
  const p = san({ customPlan: { people: '2명', days: '3일', wage: '22만원', material: '50만원', equip: '', waste: '' } }).customPlan;
  ok(p.people === '2' && p.days === '3' && p.wage === '22' && p.material === '50', '614 직접계획 문자열');
}
// 615 폐기물 실비 문자열
ok(san({ waste: { ...base.waste, applyActual: true, actualCost: '삼백만원' } }).waste.actualCost === 300, '615 폐기물 실비 문자열');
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
ok(POOL_META.collected === 685 && POOL_META.detail === 293 && POOL_META.embedded === 482, '케이스 풀 유지');
{
  const root = new URL('../src/', import.meta.url).pathname; const files = [];
  const walk = (dir) => { for (const name of readdirSync(dir)) { const p = join(dir, name); if (statSync(p).isDirectory()) walk(p); else if (/\.(js|jsx)$/.test(name)) files.push(p); } };
  walk(root);
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  ok(files.filter((p) => { const s = readFileSync(p, 'utf8'); return s.includes(sink) || /\beval\s*\(/.test(s) || /(?:sk|AIza)[A-Za-z0-9_-]{20,}/.test(s); }).length === 0, '위험 패턴 0');
}
console.log(`round611-620 total ${n} checks passed`);
