// 라운드541~550 전수 크리틱 2차: 추가금 글·저장 복구·금액 입력·일정·홈·공고 축.
// 페르소나·점수는 시뮬레이션.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyChange } from '../src/lib/parse.js';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate, clampManInput } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { sortHomeCases, caseMatchesQuery } from '../src/lib/homeList.js';
import { calendarSchedule } from '../src/lib/schedule.js';
import { bidStats, BIDS } from '../src/lib/bids.js';
import { POOL_META } from '../src/lib/referencePool.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const mk = (text) => { const r = classifyRequest(text); const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } }); c.calibrationVersion = 3; return c; };
const base = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
const bp = computeEstimate(base).clientPrice;

// 541 추가금 글에 적은 금액·일수·감소가 이긴다 (옛 프리셋 25만 고정)
ok(classifyChange('문틀 교체 17만원 추가').amount === 17, '541 문틀 17만원 → 17만 (옛 25만)');
ok(classifyChange('문틀 교체 삼십만원').amount === 30, '541 삼십만원 → 30만');
ok(classifyChange('타일 보수 500,000원').amount === 50, '541 500,000원 → 50만');
ok(classifyChange('배관 공사 2천만원 추가 3일').amount === 2000 && classifyChange('배관 공사 2천만원 추가 3일').days === 3, '541 2천만원·추가 3일');
ok(classifyChange('철거 취소로 50만원 감소').type === 'decrease' && classifyChange('철거 취소로 50만원 감소').amount === 50, '541 감소 표기');
ok(classifyChange('문틀 교체').amount === 25, '541 금액 없으면 프리셋 제안 유지');
// 542 저장 복구 한글 금액 보존
{
  const c = sanitizeStoredCase({ ...base, changeLogs: [{ id: 'c', item: '문틀', amount: '17만원', costAmount: '십만원', agreed: true, type: 'increase' }],
    extraLines: [{ id: 'x', name: '배관', amount: '삼십만원', clientDelta: '40만원', agreed: true }],
    lineEdits: { labor: { amount: '50만원' } }, customPlan: { wage: '25만원', material: '2천만원' } });
  ok(c.changeLogs[0].amount === 17 && c.changeLogs[0].costAmount === 10, '542 변경로그 한글 금액 복구 (옛 0)');
  ok(c.extraLines[0].amount === 30 && c.extraLines[0].clientDelta === 40, '542 추가작업 한글 금액 복구');
  ok(c.lineEdits.labor.amount === 50 && c.customPlan.wage === '25' && c.customPlan.material === '2000', '542 줄수정·직접계획 한글 금액 복구');
  ok(computeEstimate({ ...c, lineEdits: {} }).clientPrice === bp + 17 + 40, '542 복구 금액이 가격에 반영 (변경17+합의40)');
}
// 543 금액 입력 정규화
ok(clampManInput('2천만원', 10000) === '2000' && clampManInput('삼십만원', 10000) === '30' && clampManInput('500,000원', 10000) === '50'
  && clampManInput('25', 200) === '25' && clampManInput('22.', 200) === '22.', '543 clampManInput 한글·원단위 (옛 2만·0)');
// 전수 흐름 재확인 (5흐름)
for (const [name, text] of [['철거', '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다'],
  ['욕실', '구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음'],
  ['도배', '안동 24평 아파트 도배 장판 해주세요 실크벽지로요'],
  ['복합', '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음'],
  ['인력', '안동 철거 인력 3명 하루 부탁드립니다']]) {
  const c = mk(text); const calc = computeEstimate(c);
  const q = buildQuote(c, calc, null, null); const txt = quoteText(q, calc);
  ok(copyGateForText(txt).ok && showModelLeaks(buildShowModel(c, calc, null, null)).length === 0, `전수 ${name} 문서·보여주기 누출 0`);
  ok(computeEstimate(sanitizeStoredCase(JSON.parse(JSON.stringify(c)))).clientPrice === calc.clientPrice, `전수 ${name} 저장·복구 동일`);
  const cheap = { ...c, finalQuote: true, calledPrice: '10' };
  ok(docGate(cheap, computeEstimate(cheap), 'quote').ok === false, `전수 ${name} 하한 차단`);
}
// 홈·일정·공고
{
  const cases = [{ id: 'a', title: '안동 철거', clientPhone: '010-1111-2222', updatedAt: '2026-12-01' },
    { id: 'b', title: '구미 욕실', updatedAt: '2026-12-18' }];
  ok(sortHomeCases(cases)[0].id === 'b' && caseMatchesQuery(cases[0], '1111') && caseMatchesQuery(cases[0], '안동 철거'), '홈 정렬·전화 뒷자리·두 낱말 검색');
  const sched = calendarSchedule({ ...base, startDate: '2026-12-21' }, computeEstimate(base));
  ok(sched.calendarDays >= sched.workDays, '일정 달력일수 ≥ 작업일수');
  const stats = bidStats(BIDS, new Date('2026-12-19T00:00:00+09:00'));
  ok(stats.total === BIDS.length && stats.open >= 0, `공고 통계 (전체 ${stats.total}·접수중 ${stats.open})`);
}
ok(POOL_META.collected === 685 && POOL_META.embedded === 482, '케이스 풀 유지');
{
  const root = new URL('../src/', import.meta.url).pathname; const files = [];
  const walk = (dir) => { for (const name of readdirSync(dir)) { const p = join(dir, name); if (statSync(p).isDirectory()) walk(p); else if (/\.(js|jsx)$/.test(name)) files.push(p); } };
  walk(root);
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  ok(files.filter((p) => { const s = readFileSync(p, 'utf8'); return s.includes(sink) || /\beval\s*\(/.test(s) || /(?:sk|AIza)[A-Za-z0-9_-]{20,}/.test(s); }).length === 0, '위험 패턴 0');
}
console.log(`round541-550 total ${n} checks passed`);
