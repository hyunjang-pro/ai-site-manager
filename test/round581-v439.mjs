// 라운드581~590 전수 크리틱 6차: 운영기록 금액 문자열·인수인계·전문가 감사·전 흐름.
// 페르소나·점수는 시뮬레이션.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { normalizeCrewLog, crewLogSummary } from '../src/lib/siteRecords.js';
import { normalizeWasteLog, wasteLogSummary } from '../src/lib/wasteLog.js';
import { normalizeCompetitorQuotes, competitorSummary, monthlyProfitSummary } from '../src/lib/opsRecords.js';
import { handoverText } from '../src/lib/handover.js';
import { POOL_META } from '../src/lib/referencePool.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const mk = (text) => { const r = classifyRequest(text); const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title, rawInput: text, notes: text } }); c.calibrationVersion = 3; return c; };

// 581 운영기록 금액 문자열 (옛 0으로 소실)
{
  const crew = normalizeCrewLog([{ id: '1', date: '2026-12-01', role: '철거공', count: 2, wageMan: '22만원', paid: false }]);
  ok(crew[0].wageMan === 22 && crewLogSummary(crew).unpaidMan === 44, '581 일당 문자열·미지급 합계');
  const waste = normalizeWasteLog([{ id: '1', date: '2026-12-01', vehicle: '2.5톤', trips: 2, costMan: '75만원' }]);
  ok(waste[0].costMan === 75 && wasteLogSummary(waste).costMan === 75, '581 폐기물 실비 문자열');
  const comp = normalizeCompetitorQuotes([{ id: '1', date: '2026-12-01', company: 'A업체', amountMan: '삼백만원' }]);
  ok(comp[0].amountMan === 300, '581 경쟁 견적 한글 금액');
  const profit = monthlyProfitSummary([{ stage: 'closed', crewLog: crew, wasteLog: waste, _calc: { finalPrice: 500, paid: 500 } }], '2026-12');
  ok(profit.recordedCostMan > 0 && profit.netRecordedMan < 500, '581 월 손익 지출 반영');
}
// 인수인계는 가족 전용 표기·돈 일치
{
  const c = mk('안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음');
  const calc = computeEstimate(c);
  const t = handoverText(c, calc, null, null);
  ok(t.includes('손님에게 보내지 마세요') && t.includes(calc.clientPrice.toLocaleString('ko-KR')), '인수인계 표기·금액');
}
// 교차검수 전 흐름
for (const [name, text] of [['철거', '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다'],
  ['주방', '포항 32평 아파트 주방 싱크대 교체 견적요'],
  ['복합', '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음'],
  ['폐기물', '안동 폐기물 2.5톤 한 차 치워주세요']]) {
  const c = mk(text); const calc = computeEstimate(c);
  const txt = quoteText(buildQuote(c, calc, null, null), calc);
  ok(copyGateForText(txt).ok && showModelLeaks(buildShowModel(c, calc, null, null)).length === 0, `전수 ${name} 누출 0`);
  ok(computeEstimate(sanitizeStoredCase(JSON.parse(JSON.stringify(c)))).clientPrice === calc.clientPrice, `전수 ${name} 저장·복구 동일`);
}
ok(POOL_META.collected === 682 && POOL_META.detail === 290 && POOL_META.embedded === 479, '케이스 풀 유지');
{
  const root = new URL('../src/', import.meta.url).pathname; const files = [];
  const walk = (dir) => { for (const name of readdirSync(dir)) { const p = join(dir, name); if (statSync(p).isDirectory()) walk(p); else if (/\.(js|jsx)$/.test(name)) files.push(p); } };
  walk(root);
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  ok(files.filter((p) => { const s = readFileSync(p, 'utf8'); return s.includes(sink) || /\beval\s*\(/.test(s) || /(?:sk|AIza)[A-Za-z0-9_-]{20,}/.test(s); }).length === 0, '위험 패턴 0');
}
console.log(`round581-590 total ${n} checks passed`);
