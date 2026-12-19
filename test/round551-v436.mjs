// 라운드551~560 전수 크리틱 3차: 예산 신호·문서 게이트 전 종류·공정·발주·석면·지원금.
// 페르소나·점수는 시뮬레이션.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseBudget, quoteSignal } from '../src/lib/budget.js';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { processPlan, checkParallel } from '../src/lib/process.js';
import { buildOrderGroups, makeOrderCheck, orderCheckState } from '../src/lib/orders.js';
import { assessAsbestos } from '../src/lib/asbestos.js';
import { POOL_META } from '../src/lib/referencePool.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const mk = (text) => { const r = classifyRequest(text); const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title, rawInput: text, notes: text } }); c.calibrationVersion = 3; return c; };

// 551 예산 표기 변형 (옛 0 → 초록 거짓 신호)
ok(parseBudget('희망금액 400만') === 400 && parseBudget('최대 500만 욕실') === 500
  && parseBudget('1억2천 예산 전체') === 12000 && parseBudget('400만원 생각하고 있어요') === 400, '551 예산 표기 변형');
ok(parseBudget('최대 3일 공사') === 0 && parseBudget('24평 철거 300만원') === 0, '551 예산 맥락 없으면 0 유지');
{
  const c = mk('안동 24평 상가 철거 최대 200만');
  const sig = quoteSignal(computeEstimate(c), c);
  ok(sig.budget === 200 && sig.level === 'red', '551 예산 초과 신호 빨강');
}
// 문서 게이트 전 종류: 하한 아래+내부말은 모든 종류에서 차단
{
  const c = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
  const cheap = { ...c, finalQuote: true, calledPrice: '10' };
  const calc = computeEstimate(cheap);
  for (const kind of ['quote', 'estimate', 'neighbor', 'dispatch', 'water', 'walk', 'contract', 'cert', 'subsidyNotice', 'notice', 'change', 'subsidy']) {
    ok(docGate(cheap, calc, kind, '원가 마진').ok === false, `게이트 ${kind} 차단`);
  }
}
// 공정·발주·석면
{
  const c = mk('안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음');
  const calc = computeEstimate(c);
  const plan = processPlan(c, calc);
  ok(plan.steps.length >= 8 && plan.steps.some((s) => s.id === 'waterproof' && s.cureDays === 2), '공정 순서·방수 양생');
  ok(checkParallel('waterproof', 'tile').level === 'forbidden' && checkParallel('demolition', 'wallpaper').level === 'forbidden', '동시작업 금지 쌍');
  const groups = buildOrderGroups(c, calc, null, null);
  ok(groups.length >= 5, '발주 그룹 생성');
  const chk = makeOrderCheck(groups[0], '2026-12-19', '2026-12-21');
  ok(orderCheckState(chk, groups[0], '2026-12-21') === 'done' && orderCheckState(chk, groups[0], '2026-12-25') === 'stale-date', '발주 체크 날짜 변경 감지');
  ok(assessAsbestos({ builtYear: '1990', ceiling: 'tex', areaSqm: '66' }).suspected === true, '석면 의심 판정');
}
// 전수 흐름 재확인
for (const [name, text] of [['철거', '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다'],
  ['욕실', '구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음'],
  ['복합', '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음'],
  ['폐기물', '안동 폐기물 2.5톤 한 차 치워주세요']]) {
  const c = mk(text); const calc = computeEstimate(c);
  const txt = quoteText(buildQuote(c, calc, null, null), calc);
  ok(copyGateForText(txt).ok && showModelLeaks(buildShowModel(c, calc, null, null)).length === 0, `전수 ${name} 누출 0`);
  ok(computeEstimate(sanitizeStoredCase(JSON.parse(JSON.stringify(c)))).clientPrice === calc.clientPrice, `전수 ${name} 저장·복구 동일`);
}
ok(POOL_META.collected === 685 && POOL_META.detail === 293 && POOL_META.embedded === 482, '케이스 풀 유지');
{
  const root = new URL('../src/', import.meta.url).pathname; const files = [];
  const walk = (dir) => { for (const name of readdirSync(dir)) { const p = join(dir, name); if (statSync(p).isDirectory()) walk(p); else if (/\.(js|jsx)$/.test(name)) files.push(p); } };
  walk(root);
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  ok(files.filter((p) => { const s = readFileSync(p, 'utf8'); return s.includes(sink) || /\beval\s*\(/.test(s) || /(?:sk|AIza)[A-Za-z0-9_-]{20,}/.test(s); }).length === 0, '위험 패턴 0');
}
console.log(`round551-560 total ${n} checks passed`);
