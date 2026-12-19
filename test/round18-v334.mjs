// 라운드18 회귀: crossreview-r17 P1/P2.
// 핵심은 낱말 추가가 아니라 구조다 —
//  1) 부분품목 분류 시 부정신호 동시검사 (에어컨 떼어내지 마세요 뒤집힘)
//  2) 단일 면적 품목 수량 기본값 게이트 (타일 수량미상), 욕조·샤워부스 1개 욕실전체 오독 분리
//  3) 한글수량 스무/열두 인식, 연기 다음주·가을·이사후, 폐기물 업체부르지/쓰레기봉투
//  4) 과차단 현관문·중문·신발장 교체 1개 함의 + 규모확인 경고 경로, 확인 질문 조사 표기
// 가격정책 계수(원복 축소·저가 할인·지역계수)는 적용하지 않았다 — 원복 가격은 r17과 동일해야 한다.
// 백테스트 표본 주석 (Don 확인 2026-12-15): 2020년 이후 사례는 백테스트 포함 가능.
// extra2의 2021~2023년 4건은 포함하고, 날짜 불명 31건은 등급 분리 유지 —
// extra2 주표본 수치(MAPE 28.9% 등)를 읽을 때 이 등급 분리를 전제로 한다.
// 유사사례 풀: 라운드19에서 수집 풀 470건 중 A/B·총액·평수 기준 293건(범위확인 95 +
// 범위미기록 198)을 임베딩했고, 기존 44건은 시세 참고(C/D 포함)로 분리 표시한다.
// 풀은 근거 표시용이며 사례 중앙값으로 우리 견적과 비교하지 않는다.
import { classifyRequest } from '../src/lib/classify.js';
import { resolvePlace } from '../src/lib/place.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate } from '../src/lib/docs.js';
import { negatedPartialItems } from '../src/lib/partial.js';
import { normalizeNumerals } from '../src/lib/engine/text.js';
import { similarCases, REFERENCE_CASES } from '../src/lib/reference.js';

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

// ── 프로브 A: 정확반영되어 열리는 경우 [문구, 기대가격] ──
const probeAccurate = [
  // 부분품목 부정 동시검사 — 남기라는 부속품은 부분철거로 뒤집지 않는다
  ['24평 철거 에어컨은 떼어내지 마세요', 243],
  ['싱크대 철거해주세요 에어컨은 떼어내지 마세요', 25],
  ['24평 철거 커튼은 그대로 놔둬주세요', 243],
  ['24평 철거 블라인드는 놔둬 주세요', 243],
  ['24평 철거 냉장고는 옮기지 마세요', 243], // 폐기물 공종 오분류 해소
  ['24평 철거 세탁기는 빼내지 마세요', 243],
  ['24평 철거 건조기는 건드리지 마세요', 243],
  // 연기 시점 부류 — 다음 주·계절·이사/입주 후·몇 주 뒤
  ['24평 도배만 하고 장판은 다음 주에 할게요', 105],
  ['24평 도배만 하고 장판은 가을에 할게요', 105],
  ['24평 장판만 깔고 도배는 이사 후에 할게요', 114],
  ['24평 도배만 하고 장판은 봄에 할게요', 105],
  ['24평 장판만 깔고 도배는 겨울에 할게요', 114],
  ['24평 도배만 하고 장판은 입주 후에 할게요', 105],
  ['24평 도배만 하고 장판은 두 주 뒤에 할게요', 105],
  // 폐기물 직접처리 우회 — 업체 부르지/쓰레기봉투
  ['24평 철거 폐기물은 업체 부르지 마세요 저희가 치울게요', 151],
  ['24평 철거 쓰레기봉투에 담아 저희가 버릴게요', 151],
  ['24평 철거 폐기물 수거업체 부르지 마세요', 151],
  ['24평 철거 쓰레기는 봉투에 담아서 저희가 버릴게요', 151],
  ['24평 철거 폐기물은 저희가 봉투에 담아 버릴게요', 151],
  // 욕조·샤워부스 품목 분리 — 욕실 1칸 전체가(117만)가 아니다
  ['욕조 1개 철거', 40],
  ['샤워부스 1개 철거', 37],
  ['욕조 철거해주세요', 40],
  ['샤워부스 철거해주세요', 37],
  ['욕조 두 개 철거', 50],
  ['욕실 욕조만 철거해주세요', 40],
  ['화장실 샤워부스만 철거해주세요', 37],
  // 한글수량 11 이상
  ['등기구 스무 개 철거', 38],
  ['전등 열두 개 철거', 23],
  ['등기구 열다섯 개 철거', 25],
  ['샷시 열두 짝 철거', 118],
  ['간판 스무 개 철거', 427],
  ['문짝 열한 개 철거', 91],
  // 1개 함의 교체·설치 + 규모확인 경로
  ['현관문 교체해주세요', 45], // 라운드353 문 자재 개당 반영
  ['중문 설치해주세요', 85],
  ['신발장 교체해주세요', 42],
  ['방문 교체해주세요', 45], // 라운드353
  ['현관문 2개 교체해주세요', 76], // 라운드353 개수 반영 (옛 1개 값 소실)
  ['신발장 2개 교체해주세요', 82],
  ['중문 2짝 설치해주세요', 168] // 라운드348 개수 반영 (옛 1개 값 85 소실),
];
for (const [text, price] of probeAccurate) {
  const { calc, gate } = intake(text);
  ok(`정확반영 ${text}`, calc.clientPrice === price, `${calc.clientPrice}!=${price}`);
  ok(`정확반영 열림 ${text}`, gate.ok, gate.missing.join(' / '));
}
// 품목·수량·경고 고정
{
  ok('에어컨 뒤집힘 아님', !intake('24평 철거 에어컨은 떼어내지 마세요').r.patch.demolition?.items?.length);
  const bath = intake('욕조 1개 철거');
  ok('욕조 품목 분리', bath.r.patch.demolition?.items?.[0]?.id === 'bathtub', JSON.stringify(bath.r.patch.demolition?.items));
  const booth = intake('샤워부스 1개 철거');
  ok('샤워부스 품목 분리', booth.r.patch.demolition?.items?.[0]?.id === 'showerbooth', JSON.stringify(booth.r.patch.demolition?.items));
  ok('스무 개 수량', intake('등기구 스무 개 철거').r.patch.demolition?.items?.[0]?.qty === 20);
  ok('열두 개 수량', intake('전등 열두 개 철거').r.patch.demolition?.items?.[0]?.qty === 12);
  ok('한글수량 정규화', normalizeNumerals('등기구 스무 개 전등 열두 개 샷시 열다섯 짝') === '등기구 20개 전등 12개 샷시 15짝',
    normalizeNumerals('등기구 스무 개 전등 열두 개 샷시 열다섯 짝'));
  for (const text of ['현관문 교체해주세요', '중문 설치해주세요', '신발장 교체해주세요']) {
    const { r } = intake(text);
    ok(`규모확인 경고 ${text}`, !!r.patch.scaleWarning && r.patch.scaleWarning.includes('1개로 잡았습니다'), r.patch.scaleWarning || '경고 없음');
  }
  // 부정 동시검사 단위 — strip을 거치지 않아도 품목 단위로 잡는다
  const neg = negatedPartialItems('에어컨은 떼어내지 마세요 싱크대 철거', [{ id: 'aircon' }, { id: 'sink' }]);
  ok('부정 동시검사 단위', neg.negated.includes('aircon') && !neg.negated.includes('sink'), JSON.stringify(neg));
  const conf = negatedPartialItems('에어컨 철거해주세요 에어컨은 떼어내지 마세요', [{ id: 'aircon' }]);
  ok('부정 겹침 단위', conf.conflict.includes('aircon'), JSON.stringify(conf));
}

// ── 프로브 B: 정확반영 불가 → scopeCheck+needsCheck+docGate 차단 ──
const probeBlocked = [
  '24평 철거 도어락은 풀지 마세요',
  '24평 철거 방충망은 뜯어내지 마세요',
  '24평 철거 현관문은 떼어내지 마세요',
  '24평 철거 붙박이장은 빼내지 마세요',
  '24평 철거 싱크대는 분리하지 마세요',
  '24평 철거 간판은 내리지 마세요',
  '24평 철거 보일러는 옮기지 마세요',
  '24평 철거 우편함은 건드리지 마세요',
  // 단일 면적 품목 수량 기본값 게이트
  '현관 타일 철거해주세요',
  '주방 바닥타일 철거해주세요',
  '베란다 타일 철거해주세요',
  '데코타일 철거해주세요',
  '천장 텍스 철거해주세요',
  // 긍정·부정 겹침
  '에어컨 철거해주세요 에어컨은 떼어내지 마세요',
];
for (const text of probeBlocked) {
  const { r, gate } = intake(text);
  ok(`차단 게이트 ${text}`, !gate.ok);
  ok(`차단 needsCheck ${text}`, r.patch.needsCheck === true);
  ok(`차단 확인질문 ${text}`, !!r.patch.scopeCheck?.question, 'scopeCheck 없음');
  ok(`조사 표기 없음 ${text}`, !(r.patch.scopeCheck?.question || '').includes('은(는)'), r.patch.scopeCheck?.question);
}
ok('타일 면적 질문 방향', intake('현관 타일 철거해주세요').r.patch.scopeCheck.question.includes('몇 평'));
ok('우편함 조사', intake('24평 철거 우편함은 건드리지 마세요').r.patch.scopeCheck.question.includes("'우편함'은"));

// ── 프로브 C: 정상 문장 과차단 최소화 (전부 열려야 한다) ──
const probeNormal = [
  '24평 철거', '24평 도배 장판',
  '다음 주에 24평 도배 장판 해주세요', // 일정은 연기 아님
  '가을에 24평 도배 장판 해주세요',
  '이사 후에 24평 철거 해주세요',
  '24평 철거 폐기물 포함입니다',
  '욕실 1칸 올철거 리모델링', '욕실 2칸 철거해주세요',
  '현관 타일 2평 철거해주세요', '타일 15㎡ 철거해주세요', // 면적을 말하면 열린다
  '24평 몰딩 걸레받이 철거', '등기구 14개 철거',
  '창호 6짝 교체해주세요', '폐기물 2톤 수거해주세요', '인력 2명 하루',
  '24평 도배 장판 걱정하지 마세요', '24평 철거 늦지 마세요',
];
let normalOpen = 0;
for (const text of probeNormal) {
  const { gate } = intake(text);
  if (gate.ok) normalOpen += 1;
  ok(`정상 열림 ${text}`, gate.ok, gate.missing.join(' / '));
}

// ── 유사사례 풀 규모·근거 표시 (중앙값 비교 금지) ──
{
  const c = composeCase({ trade: 'demolition', patch: { sizeValue: '24', sizeUnit: '평', notes: '24평 철거', rawInput: '24평 철거' } });
  c.calibrationVersion = 3;
  const sim = similarCases(c, computeEstimate(c), []);
  ok('풀 전체 규모', sim.poolTotal === 482 && sim.poolCollected === 685, `${sim.poolTotal}/${sim.poolCollected}`);
  ok('풀 공종 규모', sim.poolTrade > 200, `${sim.poolTrade}`);
  ok('풀 근거 문구', sim.basis.includes('685건') && sim.basis.includes('482건') && sim.basis.includes('시세 참고 44건') && sim.basis.includes('비교하면 안 됩니다'), sim.basis);
  ok('사례 공종·지역·범위 표시', sim.items.length > 0 && sim.items.every((i) => i.tradeLabel) && sim.items.some((i) => i.regionLabel) && sim.items.some((i) => i.scopeLabel),
    JSON.stringify(sim.items.map((i) => [i.tradeLabel, i.regionLabel, i.scopeLabel])));
}

// ── 가격정책 계수 미적용 고정: 원복 범위확인가 r17과 동일 ──
{
  const c = composeCase({ trade: 'demolition', patch: {
    sizeValue: '70', sizeUnit: '평', notes: '동물병원 원상복구', rawInput: '동물병원 원상복구',
    demolition: { scopeKind: 'restore', scopeConfirmed: true },
  } });
  c.calibrationVersion = 3;
  ok('원복 축소계수 미적용 (70평 1027만 유지)', computeEstimate(c).clientPrice === 1027, `${computeEstimate(c).clientPrice}`);
}

const probeTotal = probeAccurate.length + probeBlocked.length + probeNormal.length;
console.log(`round18 프로브 신규 문구 ${probeTotal}종 (정확반영 ${probeAccurate.length} · 차단 ${probeBlocked.length} · 정상 ${probeNormal.length}, 정상 열림 ${normalOpen}/${probeNormal.length})`);
if (errors.length) {
  console.error(`round18 실패 ${errors.length}/${count}\n` + errors.join('\n'));
  process.exit(1);
}
console.log(`round18 통과 ${count}건`);
