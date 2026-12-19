// 라운드631~640 전수 크리틱 11차: 전 기록 모듈 날짜·수량 문자열.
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

// 631 전 기록 날짜 점·슬래시 표기
ok(san({ contactLog: [{ id: '1', date: '2026.12.19', kind: 'call', memo: 'x' }] }).contactLog[0].date === '2026-12-19', '631 연락일 점 표기');
{
  const d = san({ defectLog: [{ id: '1', date: '2026.12.19', text: 'x', done: true, doneDate: '2026/12/20' }] }).defectLog[0];
  ok(d.date === '2026-12-19' && d.doneDate === '2026-12-20', '631 하자일·완료일 표기');
}
ok(san({ competitorQuotes: [{ id: '1', date: '2026.12.19', company: 'x', amountMan: 300 }] }).competitorQuotes[0].date === '2026-12-19', '631 경쟁견적일 표기');
ok(san({ thanksSentDate: '2026.12.19' }).thanksSentDate === '2026-12-19', '631 감사문자일 표기');
ok(san({ safetyChecks: { ppe: { done: true, date: '2026.12.19' } } }).safetyChecks.ppe.date === '2026-12-19', '631 안전점검일 표기');
ok(san({ finishChecks: { cleaning: { done: true, date: '2026.12.19' } } }).finishChecks.cleaning.date === '2026-12-19', '631 마무리점검일 표기');
ok(san({ contactLog: [{ id: '1', date: '2026.2.30', kind: 'call', memo: 'x' }] }).contactLog[0].date === '', '631 없는 날짜 차단 유지');
// 632 만든 날·지급일·폐업일·방수 시작일
{
  const s = san({ createdAt: '2026.12.19', dispatch: { ...base.dispatch, payDay: '2026.12.25' }, subsidyApplicant: { ...base.subsidyApplicant, closeDate: '2026.12.19' }, gates: { ...base.gates, waterproof: { startedAt: '2026.12.19', checks: { level: true }, belowOk: true } } });
  ok(s.createdAt === '2026-12-19' && s.dispatch.payDay === '2026-12-25' && s.subsidyApplicant.closeDate === '2026-12-19' && s.gates.waterproof.startedAt === '2026-12-19', '632 현장 날짜 표기');
}
// 633 기록 수량·횟수·점수 단위 문자열
{
  const w = san({ wasteLog: [{ id: '1', date: '2026.12.19', vehicle: '집게차', trips: '2회', costMan: '75만원' }] }).wasteLog[0];
  ok(w.trips === 2 && w.costMan === 75 && w.date === '2026-12-19', '633 폐기물 횟수·실비·날짜');
  const sat = san({ satisfaction: { score: '5점', askedDate: '2026.12.19', reviewAskedDate: '2026/12/20' } }).satisfaction;
  ok(sat.score === 5 && sat.askedDate === '2026-12-19' && sat.reviewAskedDate === '2026-12-20', '633 만족 점수·날짜');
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
console.log(`round631-640 total ${n} checks passed`);
