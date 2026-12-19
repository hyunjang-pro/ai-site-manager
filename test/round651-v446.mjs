// 라운드651~660 전수 크리틱 13차: 불리언 문자열 전수·분류 부정.
// 페르소나·점수는 시뮬레이션.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText } from '../src/lib/docs.js';
import { buildGates } from '../src/lib/gates.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { POOL_META } from '../src/lib/referencePool.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const mk = (text) => { const r = classifyRequest(text); const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title, rawInput: text, notes: text } }); c.calibrationVersion = 3; return c; };
const base = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
const san = (b, patch) => sanitizeStoredCase(JSON.parse(JSON.stringify({ ...b, ...patch })));

// 651 게이트 불리언 문자열 — 'false'가 계약금 확인으로 열리지 않는다
{
  const g = san(base, { gates: { ...base.gates, deposit: 'false', lift: { notice: 'false', protect: 'false', neighbor: 'false', ladder: 'false' } } });
  ok(g.gates.deposit === false && buildGates(g, computeEstimate(g))[0].done === false, '651 게이트 불리언 문자열');
}
// 652 미장 난방 'false' 과대 차단, survey/evidence 정규화
{
  const plaster = mk('안동 24평 아파트 미장 해주세요');
  const p = san(plaster, { plaster: { heating: 'false', tile: 'false' } });
  ok(p.plaster.heating === false && computeEstimate(p).clientPrice === computeEstimate(san(plaster, { plaster: { heating: false, tile: false } })).clientPrice, '652 미장 불리언 문자열');
  const s = san(base, { survey: { ...base.survey, noElevator: 'false' }, evidence: { floor: 'false', wall: 'true' } });
  ok(s.survey.noElevator === false && s.evidence.floor === false && s.evidence.wall === true, '652 survey·evidence 불리언');
}
// 653 archived·finalQuote·taxInvoice·safetyEdu 문자열
{
  const s = san(base, { archived: 'false', finalQuote: 'false', taxInvoice: 'false', dispatch: { ...base.dispatch, safetyEdu: 'false' } });
  ok(s.archived === false && s.finalQuote === false && s.taxInvoice === false && s.dispatch.safetyEdu === false, '653 현장 플래그 불리언');
}
// 654 합의 agreed 'true' 소실·'false' 반영 차단, 발주 done, 폐기물 범위 on/area
{
  ok(computeEstimate(san(base, { extraLines: [{ id: 'e', name: '추가', amount: 10, clientDelta: 10, agreed: 'true' }] })).clientPrice === computeEstimate(base).clientPrice + 10, '654 합의 true 문자열 보존');
  ok(computeEstimate(san(base, { extraLines: [{ id: 'e', name: '추가', amount: 10, clientDelta: 10, agreed: 'false' }] })).clientPrice === computeEstimate(base).clientPrice, '654 합의 false 문자열 차단');
  const s = san(base, { orderChecks: { a: { done: 'false', date: '2026.12.19' } }, waste: { ...base.waste, scopes: { floor: { on: 'false', area: '45㎡' } } } });
  ok(s.orderChecks.a.done === false && s.waste.scopes.floor.on === false && s.waste.scopes.floor.area === 45, '654 발주·폐기물 범위 정규화');
}
// 655 도기 교체 부정
ok(computeEstimate(mk('안동 욕실 변기 교체 안 하고 세면대만요')).clientPrice === 64, '655 변기 안 하고 세면대만');
ok(computeEstimate(mk('안동 욕실 세면대 교체 안 하고 변기만요')).clientPrice === 71, '655 세면대 안 하고 변기만');
// 656 폐기물 포함 부정·비용 별도
ok(computeEstimate(mk('안동 24평 철거 폐기물 포함 아니에요 별도입니다')).clientPrice === 151, '656 폐기물 포함 아니에요');
ok(computeEstimate(mk('안동 24평 철거 폐기물비는 따로입니다')).clientPrice === 151, '656 폐기물비 따로');
// 657 욕실 부분 칸수
ok(computeEstimate(mk('구미 욕실 2칸인데 한 칸만 해주세요')).clientPrice === 389, '657 2칸 중 한 칸만');
// 658 기록 완료 표시 'true' 보존
{
  const s = san(base, { defectLog: [{ id: 'd', date: '2026-12-01', text: '하자', done: 'true', doneDate: '2026-12-02' }], keyLog: [{ id: 'k', date: '2026-12-01', label: '현관', returned: 'true', returnedDate: '2026-12-02' }] });
  ok(s.defectLog[0].done === true && s.keyLog[0].returned === true, '658 기록 완료 문자열 보존');
}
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
console.log(`round651-660 total ${n} checks passed`);
