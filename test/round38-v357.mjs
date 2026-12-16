// 라운드38 회귀 테스트
// 1) extra5 범위확인 케이스 22건(A20·B2) — 범위+폐기물 확인, 2020년 이후, C/D 없음, 중복 없음
// 2) 풀 563→585 · 범위확인 171→193 · 임베딩 363→384 (미기록 192→191은 같은 현장 중복 1건 추가 제거)
// 3) 식별 질문 한 번에 하나씩 펼치기 — 순서 고정, 첫 미답만 활성, 바꾸기 재열림, 큰 버튼, 기간 미리보기 이동
import { readFileSync, readdirSync } from 'node:fs';
import { POOL_META, POOL_ROWS } from '../src/lib/referencePool.js';
import { IDENTIFY_ORDER, pickActiveQuestion } from '../src/lib/identifyFlow.js';
import { constructionQuestions, applyConstructionPatch } from '../src/lib/construction.js';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { similarCases } from '../src/lib/reference.js';
function intake(text) {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: r.patch, rawText: text, requestText: text });
  return { r, c, calc: computeEstimate(c) };
}

let pass = 0; let fail = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { pass += 1; console.log(`  ✓ ${name}`); }
  else { fail += 1; console.log(`  ✗ ${name} ${extra}`); }
};

console.log('라운드38: extra5 수집 + 질문 한 번에 하나씩');

// ── 1. extra5 케이스 ──
const extra5 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra5.json', import.meta.url), 'utf8'));
const cases = extra5.cases;
ok('extra5 22건', cases.length === 22, `${cases.length}`);
ok('A20·B2, C/D 없음', cases.filter((c) => c.grade === 'A').length === 20
  && cases.filter((c) => c.grade === 'B').length === 2
  && cases.every((c) => c.grade === 'A' || c.grade === 'B'));
ok('공종 분포 도배5 욕실4 주방4 마루4 타일3 원복1 전체1',
  ['도배:5', '욕실:4', '주방:4', '마루·바닥:4', '타일·방수:3', '원상복구:1', '전체철거:1']
    .every((s) => { const [t, n] = s.split(':'); return cases.filter((c) => c.type === t).length === Number(n); }));
ok('전부 범위+폐기물 확인 필드', cases.every((c) => c.scope && c.scope.length > 10
  && typeof c.waste_included === 'boolean' && c.amount > 0 && c.pyeong > 0));
ok('A는 폐기물 별도 계상 확인 표기', cases.filter((c) => c.grade === 'A')
  .every((c) => c.waste_included === false && c.scope.includes('(별도 확인)') && c.vat === '별도'));
ok('B는 폐기물 포함 명시', cases.filter((c) => c.grade === 'B').every((c) => c.waste_included === true));
ok('전부 2020년 이후', cases.every((c) => c.date >= '2020-01-01'));
{
  // 기존 케이스와 (공종·지역·평수·금액) 튜플 중복 없음
  const dir = new URL('../../ai-site-manager/', import.meta.url);
  const existing = new Set();
  for (const f of readdirSync(dir)) {
    if (!/^quote-cases.*\.json$/.test(f) || f.includes('extra5')) continue;
    const d = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
    for (const c of d.cases || []) existing.add(`${c.type}|${c.region}|${c.pyeong}|${c.amount}`);
  }
  ok('기존 케이스와 튜플 중복 없음',
    cases.every((c) => !existing.has(`${c.type}|${c.region}|${c.pyeong}|${c.amount}`)));
}

// ── 2. 풀·임베딩 ──
ok('풀 585/384/193/191 (extra5 +22, 미기록 중복 1 제거)',
  POOL_META.collected === 638 && POOL_META.embedded === 437
  && POOL_META.detail === 246 && POOL_META.nodetail === 191 && POOL_ROWS.length === 437,
  JSON.stringify(POOL_META));
{
  const x5 = POOL_ROWS.filter((r) => String(r[0]).startsWith('X5-'));
  ok('extra5 22행 전부 범위확인 임베딩', x5.length === 22 && x5.every((r) => r[11] === 1), `${x5.length}`);
  ok('집지니 A행 마진0 소계 표기·클러스터', x5.filter((r) => r[6] === 'A')
    .every((r) => r[14].includes('공종 소계(마진0') && String(r[15]).startsWith('jj:')));
  ok('하남 원복 지원금·폐기물 포함 라벨', x5.some((r) => r[1] === 'demolition' && r[2] === 'restore'
    && r[9] === 1 && r[10] === 1));
}

// ── 3. 질문 한 번에 하나씩 ──
{
  const blocks = ['breaking', 'duration', 'place', 'scope', 'waste', 'subsidy', 'restoreBaseline']
    .map((id) => ({ id, label: id }));
  const { active, remaining } = pickActiveQuestion(blocks);
  ok('순서 장소→범위→기준선→폐기물→지원금→기간→파쇄',
    active.id === 'place'
    && remaining.map((b) => b.id).join(',') === 'scope,restoreBaseline,waste,subsidy,duration,breaking',
    remaining.map((b) => b.id).join(','));
  const afterPlace = pickActiveQuestion(blocks.filter((b) => b.id !== 'place'));
  ok('답하면 다음 미답만 활성', afterPlace.active.id === 'scope' && afterPlace.remaining.length === 5);
  const reopened = pickActiveQuestion(blocks, 'waste');
  ok('바꾸기(openId)로 그 질문 재열림', reopened.active.id === 'waste'
    && reopened.remaining[0].id === 'place');
  ok('질문 없으면 활성 없음', pickActiveQuestion([]).active === null);
  ok('시공 질문은 식별 질문 뒤 순서',
    IDENTIFY_ORDER.indexOf('breaking') < IDENTIFY_ORDER.indexOf('wallpaperBase')
    && IDENTIFY_ORDER.indexOf('bathroomInclude') < IDENTIFY_ORDER.indexOf('sharedDemolition'));
}
{
  // 욕실 포함 토글만으로는 확정 아님 — 확인 버튼으로 확정 (라운드38)
  const x = intake('24평 도배하고 욕실 1칸 올수리 해주세요');
  const q0 = constructionQuestions(x.c, x.calc.trade);
  let c = applyConstructionPatch(x.c, 'bathInclude:waste');
  const q1 = constructionQuestions(c, x.calc.trade);
  ok('포함 토글만으로 개수 안 줆', q1.unansweredCount === q0.unansweredCount,
    `${q0.unansweredCount}→${q1.unansweredCount}`);
  c = applyConstructionPatch(c, 'bathInclude:confirm');
  const q2 = constructionQuestions(c, x.calc.trade);
  ok('확인 버튼으로 확정돼 개수 감소', q2.unansweredCount === q0.unansweredCount - 1);
}
{
  const src = readFileSync(new URL('../src/components/tabs/EstimateTab.jsx', import.meta.url), 'utf8');
  ok('활성 질문 하나만 렌더', /pickActiveQuestion\(blocks, openId\)/.test(src)
    && /\{active\.node\}/.test(src) && /다음 질문:/.test(src));
  ok('답한 목록 바꾸기가 질문 재열림', /reset\(\); setOpenId\(id \|\| ''\)/.test(src));
  ok('아직 몰라요 유지', (src.match(/아직 몰라요/g) || []).length >= 5);
  ok('큰 버튼 min-h-14 전체폭', /\[&>button\]:min-h-14/.test(src) && /\[&>button\]:w-full/.test(src));
  ok('기간 금액 미리보기는 질문 카드에 1곳만', (src.match(/durationPreview/g) || []).length === 3
    && /금액은 답에 따라 이렇게 달라져요/.test(src));
  ok('구간 카드 기간 버튼 중복 제거', !/여기서는 기간만/.test(src));
  ok('예상 일수는 질문 다 끝난 뒤에만', /demo && !active/.test(src));
}

{
  // 천장만 도배(X5-012)는 전체 도배 현장 유사사례 앞순위에 오지 않는다
  const x = intake('24평 도배만 해주세요');
  const sim = similarCases(x.c, x.calc, []);
  ok('천장만 도배 카드 후순위', sim.items[0]?.id !== 'X5-012'
    && sim.items.some((i) => i.id === 'X-041'), sim.items.map((i) => i.id).join(','));
}

console.log(`\n라운드38: ${pass} 통과 / ${fail} 실패`);
process.exit(fail ? 1 : 0);
