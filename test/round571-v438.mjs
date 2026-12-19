// 라운드571~580 전수 크리틱 5차: 병합 전 배열 필드·규모 문자열·분류 함정·단가표 방어.
// 페르소나·점수는 시뮬레이션.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { applyMerge } from '../src/lib/merge.js';
import { mergeRates, DEFAULT_RATES } from '../src/lib/rates.js';
import { POOL_META } from '../src/lib/referencePool.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const mk = (text) => { const r = classifyRequest(text); const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title, rawInput: text, notes: text } }); c.calibrationVersion = 3; return c; };
const COMBINED = '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음';

// 571 병합 전 배열 필드: 돈·기록 필드는 합집합, 범위 설정은 고른 쪽
{
  const c = mk(COMBINED);
  const a = JSON.parse(JSON.stringify(c)); const b = JSON.parse(JSON.stringify(c));
  b.extraLines = [{ id: 'el1', name: '문틀 교체', amount: 17, agreed: true }];
  b.crew = [{ id: 'cr1', role: '철거공', people: 2, days: 1 }];
  b.customChecklist = [{ id: 'cc1', label: '관리실 신고' }];
  b.editJournal = [{ at: '2026-12-19T00:00:00Z', label: '금액 수정' }];
  b.title = '다른 제목';
  const merged = applyMerge([a], [b], {})[0];
  ok(merged.extraLines.some((x) => x.id === 'el1'), '571 합의 추가작업 줄 합집합');
  ok(merged.crew.length === 1 && merged.customChecklist.length === 1 && merged.editJournal.length === 1, '571 인원·체크·일지 합집합');
  ok(computeEstimate(merged).clientPrice > computeEstimate(a).clientPrice, '571 합의 줄 금액 반영');
}
// 572 규모 문자열
{
  const c = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
  for (const [v, unit] of [['24평', '평'], ['24 평', '평'], ['79㎡', '㎡']]) {
    const s = sanitizeStoredCase({ ...JSON.parse(JSON.stringify(c)), sizeValue: v });
    ok(s.sizeValue !== '' && s.sizeUnit === unit && !s.sizeUnknown, `572 sizeValue ${v}`);
  }
  const s24 = sanitizeStoredCase({ ...JSON.parse(JSON.stringify(c)), sizeValue: '24평' });
  ok(computeEstimate(s24).clientPrice === computeEstimate(c).clientPrice, '572 24평 가격 동일');
}
// 단가표 방어·분류 함정
{
  const evil = mergeRates(DEFAULT_RATES, { labor: { demolition: -5, helper: 0 }, buffer: 999, waste: { truck25: -1 } });
  const c = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
  ok(computeEstimate(c, evil).clientPrice === computeEstimate(c).clientPrice, '깨진 단가표 방어');
  const noWaste = mk('안동 24평 상가 철거 폐기물 제외 견적요');
  ok(computeEstimate(noWaste).clientPrice < computeEstimate(c).clientPrice, '폐기물 제외가 더 쌈');
  const silk = mk('안동 24평 도배 실크 벽지 견적요'); const paper = mk('안동 24평 도배 합지 견적요');
  ok(computeEstimate(silk).clientPrice > computeEstimate(paper).clientPrice, '실크 > 합지');
}
// 교차검수 전 흐름
for (const [name, text] of [['철거', '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다'],
  ['욕실2칸', '안동 아파트 욕실 2칸 올수리 견적요 32평'],
  ['복합', COMBINED],
  ['도배', '안동 15평 원룸 도배 장판 교체 견적요']]) {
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
console.log(`round571-580 total ${n} checks passed`);
