// 라운드37 회귀 — 단독 도기(변기만/세면대만) 모델, 철거+주방 공유 질문,
// 욕실+도배 복합 누락. 전부 자연 문장 경로(classify→compose→compute→docGate)로
// 검증하고, 버튼 전환은 constructionPatch만 쓴다(모드 직접 주입 금지).
import assert from 'node:assert/strict';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate } from '../src/lib/docs.js';
import {
  constructionQuestions, constructionPatch, applyConstructionPatch,
  effectiveBathroomMode, resetConstructionAnswer,
} from '../src/lib/construction.js';

let n = 0;
function ok(name, cond, extra = '') {
  n += 1;
  assert.ok(cond, `${name} ${extra}`);
  console.log(`ok ${n} - ${name}`);
}
function intake(text) {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: r.patch, rawText: text, requestText: text });
  const calc = computeEstimate(c);
  return { r, c, calc, gate: docGate(c, calc, 'quote') };
}

// ── 1. 단독 도기 모델 ──
// 근거: X3-002·X4-021(A등급) 양변기 25만/세면대 20만/풀세트 설치 25만,
// 단가 DB BTH-TOILET 25만·BTH-BASIN 20만·BTH-PLUMBER 32만/일.
// 단독 1개 = 자재 + 설비공 반일 16만 + 기존 도기 반출 5만 + 교통비 1만.
{
  const t = intake('욕실 1칸 변기만 교체해주세요');
  ok('1 변기만 1칸 71만 열림', t.gate.ok === true && t.calc.clientPrice === 71
    && effectiveBathroomMode(t.c) === 'singleFixture', `${t.calc.clientPrice} ${JSON.stringify(t.gate)}`);
  ok('1 변기만 내역에 자재·설치·반출', t.calc.items.some((i) => /양변기 자재/.test(i.name))
    && t.calc.items.some((i) => /설치/.test(i.name))
    && t.calc.items.some((i) => /반출/.test(i.name)), JSON.stringify(t.calc.items.map((i) => i.name)));
  const b = intake('욕실 1칸 세면대만 교체해주세요');
  ok('1 세면대만 1칸 64만 열림', b.gate.ok === true && b.calc.clientPrice === 64, `${b.calc.clientPrice}`);
  const both = intake('욕실 1칸 변기랑 세면대만 교체해주세요');
  ok('1 변기+세면대만 101만 열림', both.gate.ok === true && both.calc.clientPrice === 101, `${both.calc.clientPrice}`);
  const implied = intake('변기만 교체해주세요');
  ok('1 개수 없으면 1개 함의+확인 필요 표시로 열림', implied.gate.ok === true
    && implied.calc.clientPrice === 71 && implied.c.needsCheck === true
    && (implied.c.parseHints || []).some((h) => /1개로 잡았/.test(h)), JSON.stringify(implied.c.parseHints));
  ok('1 자재 등급 안내', (implied.c.parseHints || []).some((h) => /직접 사 오시면/.test(h)), JSON.stringify(implied.c.parseHints));
  const two = intake('욕실 2칸 변기만 교체해주세요');
  ok('1 2칸 변기만 141만 비례', two.gate.ok === true && two.calc.clientPrice === 141, `${two.calc.clientPrice}`);
  const three = intake('변기 3개만 교체해주세요');
  ok('1 변기 3개만 212만 비례', three.gate.ok === true && three.calc.clientPrice === 212, `${three.calc.clientPrice}`);
  const basin2 = intake('세면대 두개만 교체해주세요');
  ok('1 세면대 두개만 126만', basin2.gate.ok === true && basin2.calc.clientPrice === 126, `${basin2.calc.clientPrice}`);
  // '만' 없는 품목+교체도 단독 모델 (부분 수선 자재 5만으로 열리던 것)
  const plain = intake('욕실 1칸 변기 교체해주세요');
  ok('1 변기 교체(만 없음) 71만', plain.gate.ok === true && plain.calc.clientPrice === 71, `${plain.calc.clientPrice}`);
  const plainBoth = intake('욕실 1칸 변기랑 세면대 교체해주세요');
  ok('1 변기랑 세면대 교체(만 없음) 101만', plainBoth.gate.ok === true && plainBoth.calc.clientPrice === 101, `${plainBoth.calc.clientPrice}`);
  // 도기만은 풀세트 유지, 양변기·세면대만은 두 개만 (라운드34 의미 분리)
  const full = intake('욕실 1칸 도기만 교체해주세요');
  ok('1 도기만 풀세트 186만 유지', full.gate.ok === true && full.calc.clientPrice === 186
    && effectiveBathroomMode(full.c) === 'fixtureOnly', `${full.calc.clientPrice}`);
  const pair = intake('욕실 1칸 양변기 세면대만 교체하고 타일은 안 건드려요');
  ok('1 양변기·세면대만은 101만', pair.gate.ok === true && pair.calc.clientPrice === 101, `${pair.calc.clientPrice}`);
  // 반대쪽 유지·타일 공사·철거만은 단독 모델이 아니다
  const keepBasin = intake('욕실 1칸 변기만 교체하고 세면대는 그대로요');
  ok('1 세면대 그대로면 변기만 71만', keepBasin.gate.ok === true && keepBasin.calc.clientPrice === 71, `${keepBasin.calc.clientPrice}`);
  const tileToo = intake('욕실 1칸 변기만 교체하고 타일도 교체해주세요');
  ok('1 타일도 교체면 단독 아님', effectiveBathroomMode(tileToo.c) !== 'singleFixture' && tileToo.calc.clientPrice > 200, `${tileToo.calc.clientPrice}`);
  const demoOnly = intake('변기만 철거해주세요 24평');
  ok('1 변기만 철거는 교체로 열리지 않음', demoOnly.gate.ok === false, JSON.stringify(demoOnly.gate));
  const faucet = intake('욕실 1칸 수전만 교체해주세요');
  ok('1 수전만은 기존 설비 경로 유지', faucet.r.trade === 'plumbing' && faucet.gate.ok === true, `${faucet.r.trade} ${faucet.calc.clientPrice}`);
  // 복합 속 단독 도기 — 도배+변기만이 욕실 올수리 가격으로 열리면 안 된다
  const withPaper = intake('욕실 1칸 변기만 교체하고 도배도 해주세요 24평');
  ok('1 도배+변기만 복합 177만', withPaper.gate.ok === true && withPaper.calc.clientPrice === 177
    && effectiveBathroomMode(withPaper.c) === 'singleFixture', `${withPaper.calc.clientPrice} ${JSON.stringify(withPaper.gate)}`);
  const paperFirst = intake('24평 도배하고 변기만 교체해주세요');
  // 65차 평수 면적 합산으로 도배 105+변기 71=176만 단독가 합 (기존 복합 177만)
  ok('1 도배 먼저+변기만 176만', paperFirst.gate.ok === true && paperFirst.calc.clientPrice === 176, `${paperFirst.calc.clientPrice}`);
  // 방식 버튼으로 올수리를 고르면 원문 '변기만'이 단독 모드로 되살리지 않는다
  const switched = applyConstructionPatch(t.c, 'bathMethod:full');
  ok('1 올수리 버튼 전환 유지', effectiveBathroomMode(switched) !== 'singleFixture'
    && computeEstimate(switched).clientPrice > 300, `${computeEstimate(switched).clientPrice}`);
}

// ── 2. 철거+주방 공유 질문 ──
{
  const x = intake('24평 철거하고 주방 싱크대 3.2m 교체해주세요');
  const q = constructionQuestions(x.c);
  ok('2 공유 질문 표시·참고 질문이라 게이트 열림', q.hasKitchenShared === true
    && q.groups.some((g) => g.id === 'sharedKitchenDemolition' && g.answered === false)
    && x.gate.ok === true && x.calc.clientPrice === 616, `${x.calc.clientPrice} ${JSON.stringify(q.groups)}`);
  const included = applyConstructionPatch(x.c, 'sharedKitchenDemolition:included');
  const incCalc = computeEstimate(included);
  ok('2 포함 답 553만·반출 줄 제거', incCalc.clientPrice === 553
    && !incCalc.items.some((i) => /기존 싱크대 철거/.test(i.name)), `${incCalc.clientPrice}`);
  const separate = applyConstructionPatch(x.c, 'sharedKitchenDemolition:separate');
  ok('2 별도 답 616만 유지', computeEstimate(separate).clientPrice === 616, `${computeEstimate(separate).clientPrice}`);
  const answered = constructionQuestions(included);
  ok('2 답한 목록에 싱크대 철거 포함', answered.answered.some((a) => a.axis === '싱크대 철거' && /전체 철거에 포함/.test(a.label)),
    JSON.stringify(answered.answered));
  const reset = { ...included, ...resetConstructionAnswer(included, 'sharedKitchenDemolition') };
  // 되돌리기는 계산(포함 553만)은 그대로 두고 질문만 다시 띄운다
  ok('2 답 되돌리기', computeEstimate(reset).clientPrice === 553
    && constructionQuestions(reset).groups.some((g) => g.id === 'sharedKitchenDemolition' && g.answered === false),
    `${computeEstimate(reset).clientPrice}`);
  // 자연 문장 포함/별도 자동 반영
  const natInc = intake('24평 철거에 싱크대 철거 포함해서 주방 싱크대 3.2m 교체해주세요');
  ok('2 자연 문장 포함 553만 열림', natInc.gate.ok === true && natInc.calc.clientPrice === 553,
    `${natInc.calc.clientPrice} ${JSON.stringify(natInc.gate)}`);
  const natSep = intake('24평 철거하고 주방 싱크대 3.2m 교체해주세요 싱크대 철거는 별도예요');
  ok('2 자연 문장 별도 616만 열림', natSep.gate.ok === true && natSep.calc.clientPrice === 616,
    `${natSep.calc.clientPrice} ${JSON.stringify(natSep.gate)}`);
  const bathSep = intake('24평 철거하고 욕실 1칸 올수리 해주세요 욕실 철거는 별도예요');
  ok('2 욕실 철거 별도 문장도 열림', bathSep.gate.ok === true && bathSep.calc.clientPrice === 622,
    `${bathSep.calc.clientPrice} ${JSON.stringify(bathSep.gate)}`);
  // 대조군: 주방 단독·상판만은 공유 질문 없음
  const kitchenOnly = intake('주방 싱크대 3.2m 교체해주세요');
  ok('2 주방 단독 공유 질문 없음', constructionQuestions(kitchenOnly.c).hasKitchenShared === false);
  const counterOnly = intake('24평 철거하고 주방 상판만 3.2m 교체해주세요');
  ok('2 상판만 공유 질문 없음', constructionQuestions(counterOnly.c).hasKitchenShared === false
    && counterOnly.gate.ok === true, `${counterOnly.calc.clientPrice}`);
  // 철거+욕실+주방 삼중 복합에서 욕실 누락 방지 + 공유 질문 2개
  const triple = intake('24평 철거하고 욕실 1칸 올수리하고 주방 싱크대 3.2m 교체해주세요');
  const tq = constructionQuestions(triple.c);
  ok('2 삼중 복합 866만·공유 질문 둘 다', triple.gate.ok === true && triple.calc.clientPrice === 866
    && tq.groups.some((g) => g.id === 'sharedDemolition') && tq.hasKitchenShared === true,
    `${triple.calc.clientPrice} ${JSON.stringify(triple.c.subScopes)}`);
}

// ── 3. 욕실+도배 복합 누락 ──
{
  const noSize = intake('욕실 1칸 리모델링하고 도배도 해주세요');
  ok('3 평수 없으면 복합 가격+규모 미정 차단', noSize.r.trade === 'combined'
    && noSize.calc.clientPrice === 459 && noSize.gate.ok === false,
    `${noSize.calc.clientPrice} ${JSON.stringify(noSize.gate)}`);
  const sized = intake('욕실 1칸 리모델링하고 도배도 해주세요 24평');
  ok('3 24평 복합 475만 열림(도배만 105만 아님)', sized.gate.ok === true && sized.calc.clientPrice === 475,
    `${sized.calc.clientPrice} ${JSON.stringify(sized.gate)}`);
  const reversed = intake('24평 도배하고 욕실 1칸 리모델링해주세요');
  ok('3 순서 반대도 475만', reversed.gate.ok === true && reversed.calc.clientPrice === 475, `${reversed.calc.clientPrice}`);
  const noKan = intake('욕실 리모델링하고 도배도 해주세요 24평');
  ok('3 칸수 없으면 1칸 가정 안내+열림', noKan.gate.ok === true && noKan.calc.clientPrice === 475
    && noKan.c.needsCheck === true
    && (noKan.c.parseHints || []).some((h) => /욕실 칸수를 말하지 않아 1칸으로 가정/.test(h)),
    `${noKan.calc.clientPrice} ${JSON.stringify(noKan.c.parseHints)}`);
  const paperFirstNoKan = intake('도배 24평하고 욕실 리모델링해주세요');
  ok('3 도배 먼저+칸수 없음도 복합 475만(전체 인테리어 아님)', paperFirstNoKan.gate.ok === true
    && paperFirstNoKan.calc.clientPrice === 475, `${paperFirstNoKan.calc.clientPrice}`);
  const hwa = intake('화장실 한칸 올수리하고 도배도요 24평');
  ok('3 화장실 한칸 올수리+도배 475만', hwa.gate.ok === true && hwa.calc.clientPrice === 475, `${hwa.calc.clientPrice}`);
  // 전체 리모델링+도배가 도배만으로 열리는 과소 방지, 공간 전체는 집 전체 아님
  const whole = intake('24평 전체 리모델링하고 도배도 해주세요');
  ok('3 전체 리모델링+도배는 도배만으로 안 열림', whole.calc.clientPrice > 1000, `${whole.calc.clientPrice}`);
  const bathWhole = intake('욕실 전체 리모델링해주세요 1칸');
  ok('3 욕실 전체 리모델링은 욕실 가격', bathWhole.gate.ok === true && bathWhole.calc.clientPrice === 389, `${bathWhole.calc.clientPrice}`);
  // 대조군
  const paperOnly = intake('도배만 해주세요 24평');
  ok('3 도배만 105만 유지', paperOnly.gate.ok === true && paperOnly.calc.clientPrice === 105, `${paperOnly.calc.clientPrice}`);
  const noPaper = intake('욕실 1칸 리모델링하고 도배는 안 해요');
  ok('3 도배 부정문은 욕실만 389만', noPaper.gate.ok === true && noPaper.calc.clientPrice === 389, `${noPaper.calc.clientPrice}`);
  const keepBath = intake('도배만 해주세요 24평 욕실은 그대로요');
  // 라운드39: '그대로요' 유지 표현을 가격 계산에서 빼면서 욕실 복합 과대
  // (475만)가 도배만 105만으로 정합해져 차단이 아니라 열림이 맞다.
  ok('3 도배만+욕실 그대로요는 도배만 105만 열림', keepBath.gate.ok === true && keepBath.calc.clientPrice === 105, `${keepBath.calc.clientPrice} ${JSON.stringify(keepBath.gate)}`);
  const twoKan = intake('욕실 2칸 리모델링하고 실크 도배도 해주세요 32평');
  ok('3 2칸+실크 934만 유지', twoKan.gate.ok === true && twoKan.calc.clientPrice === 934, `${twoKan.calc.clientPrice}`);
}

console.log(`\n라운드37 회귀 ${n}건 통과`);
