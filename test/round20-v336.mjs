// 라운드20 회귀: crossreview-r19 P1/P2.
//  1) 유지/자기처리 뒤집힘(안 뜯을/저희가 떼어갈/재활용/안 바꿀), 연기(돈 모아서/방학/
//     이사 끝나고), 폐기물(업체 따로/아는 트럭) — 표현 추가가 아니라 부정 미래형·
//     자기처리 미래형·생활사건 연기·직접처리 형태를 부류로 읽는다.
//  2) 유사사례: 넓은 부분범위 사례가 단일 품목에 붙지 않게 범위넓이(태그+비고)+금액
//     배율 필터, 전체철거 오라벨 부분범위 재분류, 도배만 표시·범위 불일치 제외,
//     범위미기록 평당 소수점 제거, 미기록 라벨 일관성, 창호 짝 매칭, 주방 평수 표시.
//  3) 번들: Workspace/BidsScreen 지연로딩(유사사례 풀은 초기 청크에 없음), OCR 동적 import 유지.
// 가격정책 계수(원복 축소·저가 할인·지역계수)는 적용하지 않았다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { resolvePlace } from '../src/lib/place.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate } from '../src/lib/docs.js';
import { negatedPartialItems } from '../src/lib/partial.js';
import { similarCases, reclassifyScope } from '../src/lib/reference.js';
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

// ── 프로브 A: 정확반영되어 열리는 경우 (26종) ──
const probeAccurate = [
  // 연기 일상 표현 — 돈 모아서/방학/이사 끝나고/월급/여유/형편/보너스/시간
  ['24평 장판만 깔고 도배는 돈 모아서 할게요', 114],
  ['24평 도배만 하고 장판은 애들 방학 때 할게요', 105],
  ['24평 장판만 깔고 도배는 이사 끝나고 할게요', 114],
  ['24평 도배만 하고 장판은 방학 때 할게요', 105],
  ['24평 도배만 하고 장판은 이사 끝나고 할게요', 105],
  ['24평 장판만 깔고 도배는 월급 받으면 할게요', 114],
  ['24평 도배만 하고 장판은 여유 생기면 할게요', 105],
  ['24평 장판만 깔고 도배는 형편 되면 할게요', 114],
  ['24평 도배만 하고 장판은 아이들 방학하면 할게요', 105],
  ['24평 도배만 하고 장판은 보너스 받으면 할게요', 105],
  // 폐기물 직접처리 — 업체 따로/아는 트럭/지인 트럭/용달/별도 업체
  ['24평 철거 폐기물은 업체 따로 부를게요', 151],
  ['24평 철거 폐기물은 아는 트럭으로 뺄게요', 151],
  ['24평 철거 쓰레기는 지인 트럭으로 실어갈게요', 151],
  ['24평 철거 폐기물은 용달로 뺄게요', 151],
  ['24평 철거 잔재는 별도로 업체 부를게요', 151],
  ['24평 철거 폐기물은 따로 업체 맡길게요', 151],
  ['24평 철거 폐기물은 동네 트럭으로 뺄게요', 151],
  ['24평 철거 쓰레기는 업체 별도로 부를게요', 151],
  // 자기처리·유지 — 이동·부속품은 남기는 것으로 정확히 읽는다
  ['24평 철거 에어컨은 저희가 떼어갈게요', 243],
  ['24평 철거 세탁기는 빼놓을게요', 243],
  ['24평 철거 냉장고는 빼놓을게요', 243],
  ['24평 철거 건조기는 치워놓을게요', 243],
  ['24평 철거 에어컨은 직접 떼어놓을게요', 243],
  ['24평 도배 장판 에어컨은 떼어갈게요', 215],
  ['24평 철거 에어컨은 안 뜯을 거예요', 243],
  ['24평 철거 냉장고는 재활용할 거예요', 243],
];
for (const [text, price] of probeAccurate) {
  const { calc, gate } = intake(text);
  ok(`정확반영 ${text}`, calc.clientPrice === price, `${calc.clientPrice}!=${price}`);
  ok(`정확반영 열림 ${text}`, gate.ok, gate.missing.join(' / '));
}

// ── 프로브 B: 뒤집힘 없이 전체 기준 가격 + 확인 질문으로 닫히는 경우 (24종) ──
const probeBlocked = [
  ['24평 철거 붙박이장은 안 뜯을 거예요', 243],
  ['24평 철거 현관문은 안 바꿀 거예요', 243],
  ['24평 철거 간판은 재활용할 거예요', 243],
  ['24평 철거 싱크대는 안 떼어낼 거예요', 243],
  ['24평 철거 등기구는 안 건드릴 거예요', 243],
  ['24평 철거 신발장은 재활용할게요', 243],
  ['24평 철거 보일러는 안 뺄 거예요', 243],
  ['24평 철거 중문은 안 교체할 거예요', 243],
  ['24평 철거 붙박이장은 다시 활용할 거예요', 243],
  ['24평 철거 간판은 안 뜯을게요', 243],
  ['24평 철거 현관문은 안 바꿉니다', 243],
  ['24평 철거 싱크대는 재활용해서 쓸 거예요', 243],
  ['24평 철거 욕조는 안 치울 거예요', 243],
  ['24평 철거 샤워부스는 재활용할 거예요', 243],
  ['24평 철거 선반은 안 뜯을 거예요', 243],
  ['24평 철거 가벽은 안 허물 거예요', 243],
  ['24평 철거 몰딩은 재활용할 거예요', 243],
  ['24평 철거 창호는 안 바꿀 거예요', 243],
  ['24평 철거 타일은 안 뜯을 거예요', 243],
  ['24평 철거 천장은 안 건드릴 거예요', 243],
  // 면적·길이 미상 기본값 게이트 (천장 몰딩은 천장 포함 여부까지 묻는다)
  ['천장 몰딩 철거해주세요', 20],
  ['텍스 몰딩 철거해주세요', 52],
  ['가벽 몰딩 철거해주세요', 50],
  ['천장 걸레받이 철거해주세요', 20],
];
for (const [text, price] of probeBlocked) {
  const { r, calc, gate } = intake(text);
  ok(`차단 가격 ${text}`, calc.clientPrice === price, `${calc.clientPrice}!=${price}`);
  ok(`차단 게이트 ${text}`, !gate.ok);
  ok(`차단 needsCheck ${text}`, r.patch.needsCheck === true);
  ok(`차단 확인질문 ${text}`, !!r.patch.scopeCheck?.question, 'scopeCheck 없음');
}
ok('천장 몰딩 질문에 천장 포함',
  intake('천장 몰딩 철거해주세요').r.patch.scopeCheck.question.includes('천장까지'));
{
  const neg = negatedPartialItems(
    '붙박이장은 안 뜯을 거예요 에어컨은 저희가 떼어갈게요 간판은 재활용할 거예요 현관문은 안 바꿀 거예요',
    [{ id: 'builtin' }, { id: 'aircon' }, { id: 'sign' }, { id: 'door' }],
  );
  ok('유지·자기처리 동시검사 단위',
    ['builtin', 'aircon', 'sign', 'door'].every((id) => neg.negated.includes(id)), JSON.stringify(neg));
}

// ── 프로브 C: 정상 문장 과차단 최소화 (20종, 전부 열려야 한다) ──
const probeNormal = [
  '30평 아파트 전체 철거', '15평 식당 원상복구 설비까지 원래대로', '24평 실크 도배 장판',
  '욕조 1개 철거', '간판 1개 철거', '에어컨 2대 철거', '폐기물 2톤 수거해주세요',
  '인력 2명 하루', '창호 4짝 교체해주세요', '싱크대 3m 교체해주세요',
  '이사 끝나고 24평 도배 장판 해주세요', // 일정은 연기 아님
  '방학 때 24평 철거 해주세요',
  '돈 모아서 24평 도배 장판 해주세요',
  '24평 철거 폐기물 포함입니다',
  '폐기물 1톤 실어 가주세요', // 실어 달라는 요청은 폐기물 공종
  '24평 도배만 해주세요', '24평 장판만 깔아주세요',
  '붙박이장 1개 철거', '현관문 1개 철거', '24평 몰딩 걸레받이 철거',
];
let normalOpen = 0;
for (const text of probeNormal) {
  const { gate } = intake(text);
  if (gate.ok) normalOpen += 1;
  ok(`정상 열림 ${text}`, gate.ok, gate.missing.join(' / '));
}

// ── 유사사례: 넓은 부분범위·오라벨·라벨 ──
const simOf = (text) => {
  const { c, calc } = intake(text);
  return similarCases(c, calc, []);
};
{
  const sign = simOf('간판 2개 철거');
  ok('간판 넓은 사례 제외 (225·158만 없음)',
    !sign.items.some((i) => ['R14-001', 'R18-023'].includes(i.id)),
    sign.items.map((i) => `${i.id}:${i.low}`).join(','));
  const builtin = simOf('붙박이장 철거');
  ok('붙박이 넓은 사례 제외 (850만 없음)',
    !builtin.items.some((i) => i.id === 'R18-014' || i.low >= 500),
    builtin.items.map((i) => `${i.id}:${i.low}`).join(','));
  const sink = simOf('싱크대 철거해주세요');
  ok('싱크대 올수리 사례 제외 (240·325만 없음)',
    sink.items.length >= 3 && sink.items.every((i) => i.low <= 40),
    sink.items.map((i) => `${i.id}:${i.low}`).join(','));

  // 전체철거 오라벨 3건은 풀 데이터 자체가 부분철거로 재분류돼 있다
  for (const id of ['R14-005', 'R14-008', 'R19-013']) {
    const row = POOL_ROWS.find((r) => r[0] === id);
    ok(`오라벨 재분류 ${id}`, row && row[2] === 'partial' && row[13].includes('부분철거'),
      row ? `${row[2]} ${row[13]}` : '행 없음');
  }
  ok('오라벨 재분류 규칙 단위',
    reclassifyScope('full', '실제 범위는 가벽만') === 'partial'
    && reclassifyScope('full', '가벽·바닥·벽체 전체 철거') === 'full');
  const full = simOf('24평 철거');
  ok('전체철거에 오라벨 없음',
    full.items.every((i) => i.scopeLabel === '전체 철거' && !['R14-005', 'R14-008'].includes(i.id)),
    full.items.map((i) => `${i.id}:${i.low}`).join(','));
  ok('전체철거 요약 하한 오염 해소', full.low >= 140, `${full.low}~${full.high}`);

  const both = simOf('34평 도배 장판');
  ok('도배·장판에 도배만 사례 없음',
    both.items.filter((i) => i.tier !== 'curated').every((i) => i.scopeLabel === '도배·장판'),
    both.items.map((i) => `${i.id}:${i.scopeLabel}`).join(','));
  const only = simOf('24평 도배만 해주세요');
  ok('도배만 표시',
    only.items.filter((i) => i.tier !== 'curated').length >= 1 // 라운드22: 334만 카드 금액 배율 상한으로 제외돼 실사례 1건
    && only.items.filter((i) => i.tier !== 'curated').every((i) => i.scopeLabel === '도배만'),
    only.items.map((i) => `${i.id}:${i.scopeLabel}`).join(','));

  const overlay = simOf('욕실 1칸 덧방 리모델링');
  ok('덧방에 올철거성 시세참고 없음',
    overlay.items.every((i) => i.scopeLabel === '덧방'),
    overlay.items.map((i) => `${i.id}:${i.scopeLabel}`).join(','));

  const win = simOf('창호 8짝 교체해주세요');
  ok('창호 짝 매칭 (실사례 3건)',
    win.items.filter((i) => i.tier !== 'curated').length === 3 && win.size === '8짝',
    `${win.size} ${win.items.map((i) => i.id).join(',')}`);
  ok('창호 규모 라벨 아파트 평수',
    win.items.every((i) => i.sizeLabel.includes('아파트 전체 창호')),
    win.items.map((i) => i.sizeLabel).join(','));

  const kitchen = simOf('싱크대 3.5m 교체해주세요');
  ok('주방 규모 라벨 싱크대 길이',
    kitchen.items.some((i) => i.sizeLabel.includes('싱크대 4.5m'))
    && kitchen.items.some((i) => i.sizeLabel.includes('싱크대 2.1m'))
    && kitchen.items.every((i) => i.sizeLabel.includes('싱크대')),
    kitchen.items.map((i) => i.sizeLabel).join(','));

  // 라벨 일관성 — 미기록은 등급층과 상관없이 표시, 소수점 금액·평당 없음
  const scenes = ['간판 2개 철거', '24평 철거', '20평 카페 원상복구', '34평 도배 장판', '창호 8짝 교체해주세요'];
  for (const text of scenes) {
    const sim = simOf(text);
    ok(`폐기물 라벨 일관 ${text}`, sim.items.every((i) => i.wasteLabel), sim.items.map((i) => i.id).join(','));
    ok(`금액 정수 ${text}`, sim.items.every((i) => Number.isInteger(i.low) && Number.isInteger(i.high)));
    ok(`범위미기록 평당 정수 ${text}`,
      sim.items.filter((i) => i.tier === 'nodetail').every((i) => i.perPyung === null || Number.isInteger(i.perPyung)));
    ok(`지원금 라벨 일관 ${text}`,
      sim.items.filter((i) => i.tier !== 'curated').every((i) => i.subsidyLabel),
      sim.items.map((i) => `${i.id}:${i.subsidyLabel}`).join(','));
  }
  ok('지역 슬래시 라벨 없음', POOL_ROWS.every((r) => !String(r[7]).includes('/')));
  ok('근거 문구 간결·정직',
    full.basis.includes('수집 685건') && full.basis.includes('482건')
    && full.basis.includes('비교하면 안 됩니다') && full.basis.length < 180,
    `${full.basis.length}자 ${full.basis}`);
}

// 매칭 품질 수치 — round19와 같은 12개 현장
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
  const amountRatios = [];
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
    if (scopeLabel === '품목 철거' && calc.clientPrice > 0) {
      realItems.forEach((i) => amountRatios.push(i.low / calc.clientPrice));
    }
  }
  sizeRatios.sort((a, b) => a - b);
  amountRatios.sort((a, b) => a - b);
  const medianLog = sizeRatios.length ? sizeRatios[Math.floor(sizeRatios.length / 2)] : 0;
  const purity = matched ? pure / matched : 0;
  const detailShare = real ? detail / real : 0;
  const maxAmountRatio = amountRatios.length ? amountRatios[amountRatios.length - 1] : 0;
  console.log(`round20 유사사례 매칭 품질: 12개 현장 실사례 ${real}건 · 범위 순도 ${(purity * 100).toFixed(0)}% (${pure}/${matched}) · 범위확인 비중 ${(detailShare * 100).toFixed(0)}% · 규모 비율 중앙값 ${Math.exp(medianLog).toFixed(2)}배 · 부분품목 금액배율 최대 ${maxAmountRatio.toFixed(1)}배`);
  ok('매칭 범위 순도 100%', purity === 1, `${pure}/${matched}`);
  ok('매칭 범위확인 비중 70% 이상', detailShare >= 0.7, `${detail}/${real}`);
  ok('매칭 규모 비율 중앙값 1.35배 이내', Math.exp(medianLog) <= 1.35, `${Math.exp(medianLog).toFixed(2)}`);
  ok('부분품목 금액배율 6배 이내', maxAmountRatio <= 6, `${maxAmountRatio.toFixed(1)}`);
}

// ── 번들 코드스플릿 구조 ──
{
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
  ok('Workspace 지연로딩', app.includes("lazy(() => import('./components/Workspace.jsx'))"));
  ok('BidsScreen 지연로딩', app.includes("lazy(() => import('./components/BidsScreen.jsx'))"));
  ok('Workspace 정적 import 없음', !/^import Workspace from/m.test(app));
  const ocr = readFileSync(new URL('../src/lib/ocr.js', import.meta.url), 'utf8');
  ok('OCR tesseract 동적 import 유지', ocr.includes("await import('tesseract.js')"));
  const estimate = readFileSync(new URL('../src/components/tabs/EstimateTab.jsx', import.meta.url), 'utf8');
  ok('하단 과장 문구 제거', !estimate.includes('실제 발행·계약 견적에서 뽑은'));
}

// ── 가격정책 계수 미적용 고정 ──
{
  const c = composeCase({ trade: 'demolition', patch: {
    sizeValue: '70', sizeUnit: '평', notes: '동물병원 원상복구', rawInput: '동물병원 원상복구',
    demolition: { scopeKind: 'restore', scopeConfirmed: true },
  } });
  c.calibrationVersion = 3;
  ok('원복 축소계수 미적용 (70평 1027만 유지)', computeEstimate(c).clientPrice === 1027, `${computeEstimate(c).clientPrice}`);
}

const probeTotal = probeAccurate.length + probeBlocked.length + probeNormal.length;
console.log(`round20 프로브 신규 문구 ${probeTotal}종 (정확반영 ${probeAccurate.length} · 차단 ${probeBlocked.length} · 정상 ${probeNormal.length}, 정상 열림 ${normalOpen}/${probeNormal.length})`);
if (errors.length) {
  console.error(`round20 실패 ${errors.length}/${count}\n` + errors.join('\n'));
  process.exit(1);
}
console.log(`round20 통과 ${count}건`);
