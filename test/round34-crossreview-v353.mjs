// 라운드34 교차검수 P1 8건 회귀 — 전부 자연 문장 입력(classify→compose→
// computeEstimate/docGate) 경로로 검증한다. 모드 직접 주입 금지: 시공 질문
// 버튼은 constructionPatch(UI가 쓰는 전환 함수)로만 적용한다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate } from '../src/lib/docs.js';
import { resolvePlace } from '../src/lib/place.js';
import {
  constructionQuestions, constructionPatch, applyConstructionPatch,
  resetConstructionAnswer, constructionPricePreview, effectiveBathroomMode,
  applicableBathroomIncludes,
} from '../src/lib/construction.js';

const errors = [];
let count = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };

function intake(text, place = 'residential') {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  if (resolvePlace(c).needsQuestion) { c.placeAnswer = place; c.place = place; }
  return { r, c, calc: computeEstimate(c), gate: docGate(c, computeEstimate(c), 'quote') };
}
const priceOf = (c) => computeEstimate(c).clientPrice;
const itemsOf = (c) => computeEstimate(c).items;
const hasItem = (c, re) => itemsOf(c).some((i) => re.test(i.name) && i.amount > 0);

// ── 1. 사다리차 진입 불가 ──
{
  const x = intake('24평 철거 사다리차 진입 불가예요');
  ok('1 사다리차 불가 무반영 열림 제거', x.gate.ok === false && /사다리차/.test(x.c.scopeCheck?.question || ''), JSON.stringify(x.gate));
  ok('1 사다리차 불가 상태 기록', x.c.lifting?.ladderAllowed === 'no');
  const y = intake('24평 철거 사다리차 못 들어와요');
  ok('1 사다리차 못 들어와요도 차단', y.gate.ok === false);
  const priced = intake('24평 철거 3층 엘베 없음 사다리차 진입 불가예요');
  ok('1 층수·엘베 알면 특수 양중 할증 반영', hasItem(priced.c, /특수 양중\(사다리차 불가\)/) && !hasItem(priced.c, /사다리차 반나절/),
    JSON.stringify(itemsOf(priced.c).map((i) => i.name)));
  ok('1 할증 반영 시 열림', priced.gate.ok === true, JSON.stringify(priced.gate));
  const ground = intake('24평 철거 1층 사다리차 진입 불가예요');
  ok('1 1층은 과차단 없음', ground.gate.ok === true && ground.calc.clientPrice === 243, `${ground.calc.clientPrice}`);
  const elev = intake('24평 철거 엘리베이터 있어요 사다리차 진입 불가예요');
  ok('1 엘베 사용은 과차단 없음', elev.gate.ok === true);
}

// ── 2. 식별 질문 UI 표시 모순·상태 이월 ──
{
  const overlay = intake('욕실 1칸 덧방 해주세요');
  ok('2 덧방 문장 effective mode 하나', effectiveBathroomMode(overlay.c) === 'overlay');
  ok('2 덧방 0원 줄 없음', !itemsOf(overlay.c).some((i) => i.amount === 0), JSON.stringify(itemsOf(overlay.c)));
  ok('2 덧방 포함 토글은 폐기물만', JSON.stringify(applicableBathroomIncludes(overlay.c)) === JSON.stringify(['waste']));
  // 덧방 문장에서 올수리 버튼 — tileRemain이 남아 덧방으로 되돌아가면 안 된다
  const toFull = applyConstructionPatch(overlay.c, 'bathMethod:full');
  ok('2 덧방→올수리 전환 반영', effectiveBathroomMode(toFull) === 'full' && priceOf(toFull) === 389, `${priceOf(toFull)}`);
  // 프리미엄 켠 뒤 도기만 → 프리미엄 정리, 부분방수만 남음
  const bath = intake('욕실 1칸 올수리 해주세요');
  const prem = applyConstructionPatch(bath.c, 'bathPremium');
  ok('2 프리미엄 켜짐', prem.bathroom.premium === 'premium600' && priceOf(prem) > priceOf(bath.c));
  const fixture = applyConstructionPatch(prem, 'bathMethod:fixtureOnly');
  ok('2 도기만 전환 시 프리미엄 이월 제거', fixture.bathroom.premium === '' && effectiveBathroomMode(fixture) === 'fixtureOnly');
  ok('2 도기만 포함 토글은 폐기물만(죽은 토글 제거)', JSON.stringify(applicableBathroomIncludes(fixture)) === JSON.stringify(['waste']));
  const fixtureWp = applyConstructionPatch(fixture, 'bathPartialWaterproof');
  const backFull = applyConstructionPatch(fixtureWp, 'bathMethod:full');
  ok('2 올수리 복귀 시 부분방수 이월 제거', backFull.bathroom.partialWaterproof === false);
  // 포함 제외 후 방식 변경 → 제외 플래그 이월 제거
  const excluded = applyConstructionPatch(bath.c, 'bathInclude:demolition');
  ok('2 철거 제외 반영', excluded.bathroom.includeDemolition === false && priceOf(excluded) < priceOf(bath.c));
  const overlay2 = applyConstructionPatch(excluded, 'bathMethod:overlay');
  const fullAgain = applyConstructionPatch(overlay2, 'bathMethod:full');
  ok('2 방식 변경 시 제외 이월 제거', fullAgain.bathroom.includeDemolition === true && priceOf(fullAgain) === 389, `${priceOf(fullAgain)}`);
  // 토글 라벨이 지금 상태+눌렀을 때를 말한다 (소스 확인)
  const src = readFileSync(new URL('../src/components/tabs/EstimateTab.jsx', import.meta.url), 'utf8');
  ok('2 포함 토글 상태 라벨', /포함 중 — 제외하면/.test(src) && /제외 중 — 포함하면/.test(src));
  ok('2 올수리·덧방 동시 하이라이트 구조 제거', /sel\(mode === 'full'\)/.test(src) && /sel\(mode === 'overlay'\)/.test(src) && !/sel\(mode !== 'fixtureOnly'\)/.test(src));
}

// ── 3. 시공 질문 개수·배지·답한 목록 ──
{
  const x = intake('24평 도배하고 욕실 1칸 올수리 해주세요');
  const q0 = constructionQuestions(x.c, x.calc.trade);
  ok('3 시공 질문 미답 개수', q0.unansweredCount >= 2, JSON.stringify(q0.groups));
  ok('3 올수리 문장은 방식 답으로 채움', q0.groups.find((g) => g.id === 'bathroomMethod')?.answered === true);
  let c = applyConstructionPatch(x.c, 'wpTier:full');
  c = applyConstructionPatch(c, 'bathInclude:waste');
  c = applyConstructionPatch(c, 'bathInclude:waste'); // 다시 포함으로
  c = applyConstructionPatch(c, 'bathInclude:confirm'); // 라운드38: 토글만으로는 확정 아님, 확인 버튼으로 확정
  const q1 = constructionQuestions(c, x.calc.trade);
  ok('3 답하면 개수 감소', q1.unansweredCount === q0.unansweredCount - 2, `${q0.unansweredCount}→${q1.unansweredCount}`);
  ok('3 답한 목록에 시공 답', q1.answered.some((a) => a.axis === '도배 바탕' && a.label === '풀공정 초배')
    && q1.answered.some((a) => a.axis === '욕실 포함 범위'), JSON.stringify(q1.answered));
  const reset = { ...c, ...resetConstructionAnswer(c, 'wallpaperBase') };
  ok('3 바꾸기로 질문 복귀', constructionQuestions(reset, x.calc.trade).unansweredCount === q1.unansweredCount + 1);
  const src = readFileSync(new URL('../src/components/tabs/EstimateTab.jsx', import.meta.url), 'utf8');
  ok('3 배지 refCount에 시공 질문 포함', /constructionQ\.unansweredCount/.test(src));
  ok('3 답한 목록에 시공 답 연결', /constructionQ\.answered\.forEach/.test(src));
}

// ── 4. 큰 금액 변동 버튼 금액 미리보기 ──
{
  const x = intake('25평 실크 도배만 해주세요');
  ok('4 기본 가격 155', x.calc.clientPrice === 155, `${x.calc.clientPrice}`);
  const preview = constructionPricePreview(x.c, computeEstimate, ['wpTier:basic', 'wpTier:mid', 'wpTier:full']);
  ok('4 풀공정 미리보기 302', preview['wpTier:full'] === 302, JSON.stringify(preview));
  ok('4 미리보기=실제 전환 가격', preview['wpTier:full'] === priceOf(applyConstructionPatch(x.c, 'wpTier:full')));
  const bath = intake('욕실 1칸 올수리 해주세요');
  const bathPreview = constructionPricePreview(bath.c, computeEstimate, ['bathMethod:fixtureOnly', 'bathPremium']);
  ok('4 욕실 방식·프리미엄 미리보기', bathPreview['bathMethod:fixtureOnly'] < bath.calc.clientPrice
    && bathPreview.bathPremium > bath.calc.clientPrice, JSON.stringify(bathPreview));
  const src = readFileSync(new URL('../src/components/tabs/EstimateTab.jsx', import.meta.url), 'utf8');
  ok('4 버튼 미리보기·큰 변동 경고 문구', /constructionPreview/.test(src) && /금액이 크게 바뀝니다/.test(src));
}

// ── 5. 복합 범위 소실 ──
{
  const counter = intake('24평 도배하고 주방 싱크대 상판만 3m 교체해주세요');
  ok('5 복합 상판만 유지', counter.gate.ok === true && !hasItem(counter.c, /기본형 싱크대/) && hasItem(counter.c, /상판/),
    `${counter.calc.clientPrice} ${JSON.stringify(counter.gate)}`);
  ok('5 복합 상판만 요약 표시', /상판만/.test(counter.calc.targetSummary), counter.calc.targetSummary);
  const tile = intake('24평 도배하고 욕실 1칸 타일만 교체해주세요');
  ok('5 복합 타일만 유지', tile.gate.ok === true && !hasItem(tile.c, /도기·수전/) && hasItem(tile.c, /기존 타일 해체/),
    `${tile.calc.clientPrice} ${JSON.stringify(tile.gate)}`);
  const fixture = intake('24평 도배하고 욕실 1칸 도기만 교체해주세요');
  ok('5 복합 도기만 유지', fixture.gate.ok === true && hasItem(fixture.c, /도기 풀세트/) && !hasItem(fixture.c, /타일 자재/),
    `${fixture.calc.clientPrice} ${JSON.stringify(fixture.gate)}`);
  const both = intake('주방 싱크대 3m 상판만 교체하고 욕실 1칸 타일만 교체해주세요');
  ok('5 복합 상판만+타일만 동시 유지', !hasItem(both.c, /기본형 싱크대/) && !hasItem(both.c, /도기·수전/)
    && /상판만/.test(both.calc.targetSummary) && /타일만/.test(both.calc.targetSummary), both.calc.targetSummary);
  const demoTile = intake('24평 철거하고 욕실 타일만 교체해주세요');
  ok('5 욕실 타일만 중복 타일공종 제거', !(demoTile.c.subScopes || []).includes('tilewaterproof')
    && itemsOf(demoTile.c).filter((i) => /타일 자재/.test(i.name)).length === 1, JSON.stringify(demoTile.c.subScopes));
}

// ── 6. 도기만 부정문 자동반영 ──
for (const text of [
  '욕실 1칸 도기만 교체, 타일은 그대로요',
  '욕실 1칸 도기만 교체해주세요 타일은 그대로 둬요',
  '욕실 1칸 타일은 그대로 두고 도기만 교체해주세요',
]) {
  const x = intake(text);
  ok(`6 도기만 부정문 반영 ${text}`, x.gate.ok === true && x.calc.clientPrice === 186 && effectiveBathroomMode(x.c) === 'fixtureOnly',
    `${x.calc.clientPrice} ${JSON.stringify(x.gate)}`);
}
{
  const tileWork = intake('욕실 1칸 도기만 교체하고 타일도 교체해주세요');
  ok('6 타일 공사까지 말하면 도기만 아님', effectiveBathroomMode(tileWork.c) !== 'fixtureOnly' || tileWork.gate.ok === false);
  // 라운드37: '양변기·세면대만'은 풀세트가 아니라 두 품목만(101만)으로 분리
  const pairOnly = intake('욕실 1칸 양변기 세면대만 교체하고 타일은 안 건드려요');
  ok('6 양변기·세면대만 101만(라운드37)', pairOnly.gate.ok === true && pairOnly.calc.clientPrice === 101
    && effectiveBathroomMode(pairOnly.c) === 'singleFixture', `${pairOnly.calc.clientPrice} ${JSON.stringify(pairOnly.gate)}`);
  const plain = intake('욕실 1칸 도기만 교체해주세요');
  ok('6 도기만 단독 열림', plain.gate.ok === true && plain.calc.clientPrice === 186, `${plain.calc.clientPrice} ${JSON.stringify(plain.gate)}`);
}

// ── 7. 공유 공정 이중계상 ──
{
  const x = intake('24평 철거하고 욕실 1칸 올수리 해주세요');
  const q = constructionQuestions(x.c, x.calc.trade);
  ok('7 공유 철거 질문 표시', q.groups.some((g) => g.id === 'sharedDemolition' && !g.answered), JSON.stringify(q.groups));
  const preview = constructionPricePreview(x.c, computeEstimate, ['sharedDemolition:included', 'sharedDemolition:separate']);
  ok('7 포함 답 미리보기 하락', preview['sharedDemolition:included'] < preview['sharedDemolition:separate'], JSON.stringify(preview));
  const included = applyConstructionPatch(x.c, 'sharedDemolition:included');
  ok('7 포함 답 시 욕실 철거비 제거', !itemsOf(included).some((i) => i.name === '철거 및 폐기' && i.amount > 0)
    && priceOf(included) === preview['sharedDemolition:included'], `${priceOf(included)}`);
  const separate = applyConstructionPatch(x.c, 'sharedDemolition:separate');
  ok('7 별도 답 시 욕실 철거비 복원(라운드51 중복제거 기본값)', priceOf(separate) > x.calc.clientPrice);
  ok('7 답한 목록에 공유 답', constructionQuestions(included, x.calc.trade).answered.some((a) => a.axis === '욕실 철거'));
  const natural = intake('24평 철거에 욕실 철거 포함해서 욕실 1칸 올수리 해주세요');
  ok('7 문장 포함 선언 자동반영', natural.c.bathroom?.sharedDemolition === 'included'
    && !itemsOf(natural.c).some((i) => i.name === '철거 및 폐기' && i.amount > 0), JSON.stringify(natural.c.bathroom));
  const demoTile = intake('24평 철거하고 욕실 1칸 타일만 교체해주세요');
  const demoTileIncluded = applyConstructionPatch(demoTile.c, 'sharedDemolition:included');
  ok('7 타일만 공유 답 시 해체비 제거(기본 중복제거 유지)', priceOf(demoTileIncluded) <= demoTile.calc.clientPrice
    && !itemsOf(demoTileIncluded).some((i) => i.id === 'tile_strip'), `${demoTile.calc.clientPrice}→${priceOf(demoTileIncluded)}`);
  const resetShared = { ...included, ...resetConstructionAnswer(included, 'sharedDemolition') };
  ok('7 공유 답 바꾸기로 질문 복귀', constructionQuestions(resetShared, x.calc.trade)
    .groups.some((g) => g.id === 'sharedDemolition' && !g.answered));
  const src = readFileSync(new URL('../src/components/tabs/EstimateTab.jsx', import.meta.url), 'utf8');
  ok('7 겹침 경고 문구', /겹칠 수 있습니다/.test(src));
}

// ── 8. 풀공정 내부 불일치 ──
{
  const x = intake('25평 실크 도배만 해주세요 기존 벽지 제거 포함');
  ok('8 기본 바탕 벽지 제거 줄 있음', hasItem(x.c, /기존 마감 철거/));
  const full = applyConstructionPatch(x.c, 'wpTier:full');
  const fullCalc = computeEstimate(full);
  ok('8 풀공정 벽지 제거 노무 중복 제거', !fullCalc.items.some((i) => i.id === 'strip')
    && fullCalc.clientPrice === 302 && fullCalc.totalDirectCost === 228,
    `${fullCalc.clientPrice}/${fullCalc.totalDirectCost} ${JSON.stringify(fullCalc.items.map((i) => i.name))}`);
  ok('8 풀공정 작업일수 정합', fullCalc.workDays === 3 && fullCalc.crewPlan.days === 3,
    `${fullCalc.workDays}/${fullCalc.crewPlan.days}`);
  const labor = fullCalc.items.find((i) => i.id === 'labor');
  ok('8 노무 연인원 표기', /연인원 5명·일/.test(labor?.name || '') && /작업 3일/.test(labor?.detail || ''), JSON.stringify(labor));
  const floorStrip = intake('25평 실크 도배 장판 해주세요 기존 벽지 장판 제거 포함');
  const floorFull = computeEstimate(applyConstructionPatch(floorStrip.c, 'wpTier:full'));
  ok('8 풀공정 장판 제거는 유지', floorFull.items.some((i) => i.id === 'strip' && /장판 뜯기/.test(i.detail)),
    JSON.stringify(floorFull.items.filter((i) => i.id === 'strip')));
  const naturalFull = intake('25평 실크 도배만 풀공정 초배로 해주세요 기존 벽지 제거 포함');
  ok('8 풀공정 문장 자동반영·중복 없음', naturalFull.c.wallpaper?.baseTier === 'full'
    && !naturalFull.calc.items.some((i) => i.id === 'strip') && naturalFull.calc.workDays === 3,
    JSON.stringify(naturalFull.c.wallpaper));
}

console.log(`round34-crossreview-v353: ${count} checks, ${errors.length} errors`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
