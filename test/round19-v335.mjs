// 라운드19 회귀: crossreview-r18 P1 3묶음 + 케이스 풀 임베딩.
//  1) 긍정형 유지(계속 쓸/다시 쓸/남기고/살리고) 뒤집힘 — 품목 분류 전에 유지 맥락을 읽는다.
//     이동·부속품(에어컨·냉장고 등)은 정확반영해 열고, 전체 범위 안 품목(싱크대·욕조·등기구)은
//     전체 기준 가격 + 확인 질문으로 닫는다(뒤집힌 부분철거 가격으로 열리지 않는다).
//  2) 연기(명절/한 달 있다가/나중에 따로)·폐기물(트럭으로 실어/직접 실어/따로 할게요) 우회.
//  3) 천장·가벽·몰딩 등 면적·길이 품목 단위 기본값 게이트 (타일 게이트 확장).
//     '천장 철거해주세요'의 '세'(해주세요)를 수량 3으로 읽던 qtyNear 버그도 함께 고정한다.
//  4) 케이스 풀 임베딩: 수집 470건 중 A/B·총액·평수 기준 293건(범위확인 95 + 범위미기록 198),
//     기존 44건은 시세 참고(C/D 포함) 분리 표시. 부분품목에는 품목 태그가 맞는 부분사례만 붙인다.
// 가격정책 계수(원복 축소·저가 할인·지역계수)는 적용하지 않았다 — 원복 가격은 r18과 동일해야 한다.
import { classifyRequest } from '../src/lib/classify.js';
import { resolvePlace } from '../src/lib/place.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate } from '../src/lib/docs.js';
import { negatedPartialItems, detectPartial } from '../src/lib/partial.js';
import { similarCases, REFERENCE_CASES, POOL_META } from '../src/lib/reference.js';
import { POOL_ROWS } from '../src/lib/referencePool.js';

const errors = [];
let count = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };
const intake = (text) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  // 라운드32 기본값 전환: 장소를 모르면 장소 질문이 먼저다 — 이 회귀는 부모님이
  // 장소 질문에 답한(집) 상태를 전제로 다른 게이트·가격을 본다.
  if (resolvePlace(c).needsQuestion) { c.placeAnswer = 'residential'; c.place = 'residential'; }
  const calc = computeEstimate(c);
  return { r, c, calc, gate: docGate(c, calc, 'quote') };
};

// ── 프로브 A: 정확반영되어 열리는 경우 [문구, 기대가격] (26종) ──
const probeAccurate = [
  // 연기 일상 표현 — 명절/설/추석 지나고, 한 달 있다가, 나중에 따로, 따로 할게요
  ['24평 도배만 하고 장판은 추석 지나고 할게요', 105],
  ['24평 장판만 깔고 도배는 설 지나고 할게요', 114],
  ['24평 도배만 하고 장판은 두 달 있다가 할게요', 105],
  ['24평 장판만 깔고 도배는 몇 달 있다가 할게요', 114],
  ['24평 도배만 하고 장판은 따로 할게요', 105],
  ['24평 장판만 깔고 도배는 나중에 따로 하겠습니다', 114],
  ['24평 도배만 하고 장판은 명절 후에 할게요', 105],
  ['24평 장판만 깔고 도배는 한참 뒤에 할게요', 114],
  // 폐기물 직접처리 우회 — 트럭으로 실어/직접 실어/따로 할게요
  ['24평 철거 폐기물은 트럭으로 실어갈게요', 151],
  ['24평 철거 쓰레기는 저희 차로 가져갈게요', 151],
  ['24평 철거 폐기물은 우리가 실어 나르겠습니다', 151],
  ['24평 철거 잔재는 직접 운반할게요', 151],
  ['24평 철거 폐기물 반출은 따로 하겠습니다', 151],
  ['24평 철거 쓰레기 처리는 별도로 할게요', 151],
  ['24평 철거 폐기물은 저희가 가져갈게요', 151],
  ['24평 철거 폐기물은 직접 실어갈게요', 151],
  // 긍정형 유지 — 이동·부속품은 남기는 것으로 정확히 읽는다
  ['24평 철거 에어컨은 계속 쓸 거예요', 243],
  ['24평 철거 냉장고는 다시 쓸게요', 243],
  ['24평 철거 커튼은 그대로 쓸 거예요', 243],
  ['24평 철거 세탁기는 계속 사용하겠습니다', 243],
  ['24평 철거 건조기는 기존 거 쓸게요', 243],
  ['24평 도배 장판 에어컨은 계속 쓸 거예요', 215],
  // 면적·길이를 말하면 열린다
  ['천장 텍스 3평 철거해주세요', 38],
  ['가벽 5m 철거해주세요', 76],
  ['칸막이 8m 철거해주세요', 87],
  ['몰딩 20m 철거해주세요', 23],
];
for (const [text, price] of probeAccurate) {
  const { calc, gate } = intake(text);
  ok(`정확반영 ${text}`, calc.clientPrice === price, `${calc.clientPrice}!=${price}`);
  ok(`정확반영 열림 ${text}`, gate.ok, gate.missing.join(' / '));
}

// ── 프로브 B: 뒤집힘·기본값 확정 없이 확인 질문으로 닫히는 경우 (24종) ──
// 가격은 전체/기본값 기준이되 게이트가 닫혀 있어 그대로 나갈 수 없다.
const probeBlocked = [
  // 긍정형 유지 — 전체 범위 안 품목 (r18 뒤집힘 3건 포함)
  ['24평 철거 싱크대는 계속 쓸 거예요', 243],
  ['욕조는 남기고 욕실 철거해주세요', 117],
  ['24평 철거 등기구는 다시 쓸 거예요', 243],
  ['24평 철거 붙박이장은 계속 쓸게요', 243],
  ['24평 철거 현관문은 다시 사용합니다', 243],
  ['24평 철거 보일러는 계속 쓸 거예요', 243],
  ['24평 철거 간판은 남기고 해주세요', 243],
  ['24평 철거 신발장은 살리고 해주세요', 243],
  ['욕실 철거 샤워부스는 남기고 해주세요', 117],
  ['24평 철거 싱크대는 남겨놓고 해주세요', 243],
  ['24평 철거 등기구는 살려놓고 해주세요', 243],
  ['24평 철거 가벽은 계속 쓸 거예요', 243],
  // 면적·길이 미상 기본값 게이트
  ['천장 철거해주세요', 44],
  ['가벽 철거해주세요', 42],
  ['칸막이 철거해주세요', 42],
  ['몰딩 철거해주세요', 20],
  ['걸레받이 철거해주세요', 20],
  ['천장 가벽 철거해주세요', 42],
  ['싱크대 천장 텍스 철거해주세요', 61],
  ['벽지 철거해주세요', 56],
  ['장판 철거해주세요', 21],
  ['데코타일 철거해주세요', 33],
  ['마루 철거해주세요', 29],
  ['천장 텍스 몰딩 철거해주세요', 52],
];
for (const [text, price] of probeBlocked) {
  const { r, calc, gate } = intake(text);
  ok(`차단 가격 ${text}`, calc.clientPrice === price, `${calc.clientPrice}!=${price}`);
  ok(`차단 게이트 ${text}`, !gate.ok);
  ok(`차단 needsCheck ${text}`, r.patch.needsCheck === true);
  ok(`차단 확인질문 ${text}`, !!r.patch.scopeCheck?.question, 'scopeCheck 없음');
}
// 뒤집힘 아님 고정 — 남기라는 품목이 부분철거 품목으로 잡히지 않는다
ok('싱크대 뒤집힘 아님', !intake('24평 철거 싱크대는 계속 쓸 거예요').r.patch.demolition?.items?.length);
ok('등기구 뒤집힘 아님', !intake('24평 철거 등기구는 다시 쓸 거예요').r.patch.demolition?.items?.length);
ok('욕조 뒤집힘 아님', intake('욕조는 남기고 욕실 철거해주세요').r.trade === 'bathroom');
{
  const neg = negatedPartialItems('싱크대는 계속 쓸 거예요 등기구는 다시 쓸 거예요 욕조는 남기고', [{ id: 'sink' }, { id: 'lighting' }, { id: 'bathtub' }]);
  ok('긍정형 유지 동시검사 단위', ['sink', 'lighting', 'bathtub'].every((id) => neg.negated.includes(id)), JSON.stringify(neg));
  const ceil = detectPartial('천장 철거해주세요');
  ok('천장 수량 기본값 표시 (해주세요의 세 아님)', ceil.items?.[0]?.qty === 5 && ceil.items?.[0]?.qtyDefaulted === true, JSON.stringify(ceil.items));
  ok('가벽 질문 방향', intake('가벽 철거해주세요').r.patch.scopeCheck.question.includes('몇 m'));
  ok('천장 질문 방향', intake('천장 철거해주세요').r.patch.scopeCheck.question.includes('몇 평'));
}

// ── 프로브 C: 정상 문장 과차단 최소화 (20종, 전부 열려야 한다) ──
const probeNormal = [
  '24평 철거', '18평 상가 철거', '34평 도배 장판', '욕실 1칸 철거해주세요',
  '싱크대 3.5m 교체해주세요', '창호 8짝 교체해주세요', '폐기물 1톤 수거해주세요',
  '인력 3명 하루', '등기구 8개 철거', '현관문 1개 교체해주세요', '20평 카페 원상복구 설비까지 원래대로 폐기물 포함입니다 지원금 없어요', // 라운드33: 범위 답이 폐기물·지원금을 면제하지 않음
  '명절 지나고 24평 도배 장판 해주세요', // 일정은 연기 아님
  '한 달 있다가 24평 철거 해주세요',
  '폐기물 1톤 실어 가주세요', // 실어 달라는 요청은 폐기물 공종
  '24평 철거 폐기물 포함입니다',
  '다음 주에 24평 도배 장판 해주세요',
  '24평 도배만 해주세요', '24평 장판만 깔아주세요',
  '간판 2개 철거', '24평 몰딩 걸레받이 철거',
];
let normalOpen = 0;
for (const text of probeNormal) {
  const { gate } = intake(text);
  if (gate.ok) normalOpen += 1;
  ok(`정상 열림 ${text}`, gate.ok, gate.missing.join(' / '));
}

// ── 케이스 풀 임베딩 ──
{
  ok('수집 풀 규모', POOL_META.collected === 686, `${POOL_META.collected}`);
  ok('임베딩 규모', POOL_META.embedded === 483 && POOL_ROWS.length === 483, `${POOL_META.embedded}/${POOL_ROWS.length}`);
  ok('범위확인/미기록 분리', POOL_META.detail === 294 && POOL_META.nodetail === 189, `${POOL_META.detail}/${POOL_META.nodetail}`);
  ok('시세 참고 분리 유지', REFERENCE_CASES.length === 44, `${REFERENCE_CASES.length}`);
  ok('임베딩 등급 A/B만', POOL_ROWS.every((r) => ['A', 'B'].includes(r[6])));
  ok('임베딩 총액·평수 있음', POOL_ROWS.every((r) => (r[3] > 0 || r[0].startsWith('X4-')) && r[4] > 0 && r[5] >= r[4])); // extra4 평수미기록 부분철거 3건은 규모0 태그매칭 전용(라운드34)
  const blob = JSON.stringify(POOL_ROWS);
  ok('URL·전화번호 없음', !/https?:|01[016789][-\s]?\d{3,4}/.test(blob));
  ok('r19 신규 포함', POOL_ROWS.some((r) => r[0] === 'R19-002') && POOL_ROWS.filter((r) => r[0].startsWith('R19-')).length === 12,
    `${POOL_ROWS.filter((r) => r[0].startsWith('R19-')).length}`);
}

// ── 유사사례 매칭 품질 ──
const simOf = (text) => {
  const { c, calc } = intake(text);
  return similarCases(c, calc, []);
};
{
  // 부분품목 오염 해소 — 등기구 8개에 전체/원복 사례가 붙지 않는다
  const sim = simOf('등기구 8개 철거');
  ok('등기구 부분사례만', sim.items.length >= 1 && sim.items.every((i) => i.scopeLabel === '품목 철거'), // 라운드21: 넓은사례 제외로 1건+부족 선언
    sim.items.map((i) => `${i.id}:${i.scopeLabel}`).join(','));
  ok('등기구 품목 태그 매칭', sim.items.every((i) => (i.meta.tags || []).includes('lighting')));
  ok('등기구 1순위 등기구 사례', sim.items[0].id === 'X2-L03', sim.items[0]?.id);
  ok('등기구 요약 오염 없음', !/240~560/.test(sim.summary), sim.summary);
  ok('등기구 평당 미표시', sim.items.every((i) => i.perPyung === null));

  const sink = simOf('싱크대 철거해주세요');
  ok('싱크대 좁은 범위 사례 우선', sink.items[0].low <= 40 && sink.items.every((i) => i.scopeLabel === '품목 철거'),
    sink.items.map((i) => `${i.id}:${i.low}`).join(','));

  const restore = simOf('20평 카페 원상복구');
  ok('원복 사례만', restore.items.length >= 3 && restore.items.every((i) => i.scopeLabel === '복구까지'),
    restore.items.map((i) => `${i.id}:${i.scopeLabel}`).join(','));
  ok('원복 범위확인 우선', restore.items[0].tier === 'detail', restore.items[0]?.tier);
  ok('원복 평당·등급 표시', restore.items.every((i) => i.perPyung > 0 && i.gradeLabel && i.tierLabel));

  const full = simOf('24평 철거');
  ok('전체철거 사례만', full.items.length >= 3 && full.items.every((i) => i.scopeLabel === '전체 철거'),
    full.items.map((i) => `${i.id}:${i.scopeLabel}`).join(','));
  ok('풀 근거 문구 정확', full.basis.includes('수집 686건') && full.basis.includes('483건')
    && full.basis.includes('범위확인 294') && full.basis.includes('시세 참고 44건(C/D 포함)')
    && full.basis.includes('비교하면 안 됩니다'), full.basis);
  ok('지원금 총액 기준 표시', restore.items.some((i) => i.subsidyLabel === '지원금 차감 전 총액')
    || full.items.every((i) => i.subsidyLabel), restore.items.map((i) => i.subsidyLabel).join(','));

  const bath = simOf('욕실 1칸 올철거 리모델링');
  ok('욕실 덧방 혼입 없음', bath.items.every((i) => i.scopeLabel !== '덧방'),
    bath.items.map((i) => `${i.id}:${i.scopeLabel}`).join(','));
  // 라운드33 extra3: 욕실 실사례가 임베딩돼 시세참고 분리 대신 실사례가 뜬다
  ok('욕실 실사례 표시', bath.items.some((i) => i.tier === 'detail'), bath.items.map((i) => `${i.id}:${i.tier}`).join(','));

  const waste = simOf('폐기물 1톤 수거해주세요');
  ok('폐기물 실사례 부족 인정', waste.insufficient && waste.items.every((i) => i.tier === 'curated'),
    waste.items.map((i) => i.id).join(','));
}

// 매칭 품질 수치 — 12개 현장에서 범위 순도·범위확인 비중·규모 비율을 잰다
{
  const scenes = [
    ['등기구 8개 철거', '품목 철거'], ['싱크대 철거해주세요', '품목 철거'], ['간판 2개 철거', '품목 철거'],
    ['욕조 1개 철거', '품목 철거'], ['24평 철거', '전체 철거'], ['18평 상가 철거', '전체 철거'],
    ['20평 카페 원상복구', '복구까지'], ['40평 학원 원상복구', '복구까지'],
    ['34평 도배 장판', '도배·장판'], ['24평 도배 장판', '도배·장판'],
    ['욕실 1칸 올철거 리모델링', null], ['싱크대 3.5m 교체해주세요', null],
  ];
  let matched = 0; let pure = 0; let detail = 0; let real = 0;
  const sizeRatios = [];
  for (const [text, scopeLabel] of scenes) {
    const { c, calc } = intake(text);
    const sim = similarCases(c, calc, []);
    const realItems = sim.items.filter((i) => i.tier !== 'curated');
    real += realItems.length;
    detail += realItems.filter((i) => i.tier === 'detail').length;
    if (scopeLabel) {
      matched += realItems.length;
      pure += realItems.filter((i) => i.scopeLabel === scopeLabel).length;
    }
    if (c.sizeUnit === '평' && scopeLabel && scopeLabel !== '품목 철거') {
      const v = parseFloat(c.sizeValue);
      realItems.forEach((i) => sizeRatios.push(Math.abs(Math.log(i.size / v))));
    }
  }
  sizeRatios.sort((a, b) => a - b);
  const medianLog = sizeRatios.length ? sizeRatios[Math.floor(sizeRatios.length / 2)] : 0;
  const purity = matched ? pure / matched : 0;
  const detailShare = real ? detail / real : 0;
  console.log(`round19 유사사례 매칭 품질: 12개 현장 실사례 ${real}건 · 범위 순도 ${(purity * 100).toFixed(0)}% (${pure}/${matched}) · 범위확인 비중 ${(detailShare * 100).toFixed(0)}% · 규모 비율 중앙값 ${Math.exp(medianLog).toFixed(2)}배`);
  ok('매칭 범위 순도 100%', purity === 1, `${pure}/${matched}`);
  ok('매칭 범위확인 비중 70% 이상', detailShare >= 0.7, `${detail}/${real}`);
  ok('매칭 규모 비율 중앙값 1.35배 이내', Math.exp(medianLog) <= 1.35, `${Math.exp(medianLog).toFixed(2)}`);
}

// ── 가격정책 계수 미적용 고정: 원복 범위확인가 r18과 동일 ──
{
  const c = composeCase({ trade: 'demolition', patch: {
    sizeValue: '70', sizeUnit: '평', notes: '동물병원 원상복구', rawInput: '동물병원 원상복구',
    demolition: { scopeKind: 'restore', scopeConfirmed: true },
  } });
  c.calibrationVersion = 3;
  ok('원복 축소계수 미적용 (70평 1027만 유지)', computeEstimate(c).clientPrice === 1027, `${computeEstimate(c).clientPrice}`);
}

const probeTotal = probeAccurate.length + probeBlocked.length + probeNormal.length;
console.log(`round19 프로브 신규 문구 ${probeTotal}종 (정확반영 ${probeAccurate.length} · 차단 ${probeBlocked.length} · 정상 ${probeNormal.length}, 정상 열림 ${normalOpen}/${probeNormal.length})`);
if (errors.length) {
  console.error(`round19 실패 ${errors.length}/${count}\n` + errors.join('\n'));
  process.exit(1);
}
console.log(`round19 통과 ${count}건`);
