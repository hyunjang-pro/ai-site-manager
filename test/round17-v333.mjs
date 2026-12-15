// 라운드17 회귀: crossreview-r16 P1 열린 오독 8건 + 폐기물 오분류 + 빈집 변형,
// backtest-extra2-r16 부분철거 품목 인식(등기구·분합창·조적기둥)과 수량 기본값 게이트,
// 입력 의미(창호 평수·싱크대+상판·필름 중문), P2 내부어(도급가·매입가·챙기기·꿀꺽·착복).
// 가격정책 계수(원복 축소·저가 할인·지역계수)는 적용하지 않았다 — 원복 가격은 r16과 동일해야 한다.
import { classifyRequest } from '../src/lib/classify.js';
import { resolvePlace } from '../src/lib/place.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate, estimateSms } from '../src/lib/docs.js';
import { clientDocForbidden, copyGateForText } from '../src/lib/copyGuard.js';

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
  ['24평 도배만 하고 장판은 다음 달에 할게요', 105], // r16 P1 연기
  ['24평 도배만 하고 장판은 내년에 할게요', 105],
  ['24평 장판만 깔고 도배는 다음 달에 할게요', 109],
  ['24평 도배만 하고 장판은 두 달 뒤에 할게요', 105],
  ['24평 철거 폐기물 버리는 건 저희가 할게요', 151], // r16 P1 직접처리 우회
  ['24평 철거 폐기물은 수거 안 해도 돼요', 151], // r16 P1
  ['24평 철거 폐기물 처리는 직접 하겠습니다', 151],
  ['24평 철거 쓰레기는 실어가지 마세요', 151],
  ['24평 철거 폐기물은 가져가지 마세요', 151],
  ['24평 철거 폐기물 반출은 저희가 할게요', 151],
  ['24평 철거 폐기물 처리까지 포함해 주세요', 243], // r16 P1-2 오분류 수정
  ['빈집입니다 24평 실내만 철거', 243], // r16 빈집 과차단 수정
  ['빈집 24평 건물째 철거 해주세요', 875], // r16 건물째 과소 수정
  ['33평 아파트 등기구 약14개 철거·포장·반출', 24], // extra2 L03 (r16 364만)
  ['50평형 아파트 분합창2개소+비내력 조적기둥 철거, 폐기물 분리 반출 처리 포함', 52], // extra2 L05 (r16 474만)
  ['주방 싱크대+상판 3.2m 교체', 358], // 상판만 오독 수정
  ['싱크대랑 상판 교체 3.2m', 358],
  ['싱크대 상판만 교체 3.2m', 133],
  ['싱크대 상판 인조대리석 교체 3m', 129],
  ['33평 중문 필름 시공', 175], // 중문 설치 오독 수정
  ['필름 시공 중문도 해주세요 33평', 175],
  ['등기구 6개 철거해주세요', 20],
  ['전등 10개 철거해주세요', 21],
  ['조적기둥 1개소 철거', 37],
  ['분합창 1개소 철거', 20],
  ['신발장 1개 철거해주세요', 20],
  ['24평 몰딩 걸레받이 철거', 20],
];
for (const [text, price] of probeAccurate) {
  const { calc, gate } = intake(text);
  ok(`정확반영 ${text}`, calc.clientPrice === price, `${calc.clientPrice}!=${price}`);
  ok(`정확반영 열림 ${text}`, gate.ok, gate.missing.join(' / '));
}
// 품목·수량 인식 고정
{
  const light = intake('33평 아파트 등기구 약14개 철거·포장·반출');
  ok('등기구 품목·수량', light.r.patch.demolition?.items?.[0]?.id === 'lighting' && light.r.patch.demolition.items[0].qty === 14,
    JSON.stringify(light.r.patch.demolition?.items));
  const bun = intake('50평형 아파트 분합창2개소+비내력 조적기둥 철거');
  const items = bun.r.patch.demolition?.items || [];
  ok('분합창 수량 2짝', items.find((i) => i.id === 'window')?.qty === 2, JSON.stringify(items));
  ok('조적기둥 수량 1개소', items.find((i) => i.id === 'masonry')?.qty === 1, JSON.stringify(items));
  ok('폐기물 포함 공종 철거', intake('24평 철거 폐기물 처리까지 포함해 주세요').r.trade === 'demolition');
  ok('폐기물 직접처리 공종 철거', intake('24평 철거 폐기물 처리는 직접 하겠습니다').r.trade === 'demolition');
  // 후드 기존 거 — 금액은 후드 교체 없이, 문자에 반영
  const hood = intake('주방 싱크대 3.2m 교체 후드는 기존 거 쓸게요');
  ok('후드 기존 거 가격', hood.calc.clientPrice === 358, `${hood.calc.clientPrice}`);
  ok('후드 기존 거 문자 반영', estimateSms(hood.c, hood.calc).includes('후드는 기존 것 사용'));
  ok('후드 기존 거 열림', hood.gate.ok, hood.gate.missing.join(' / '));
}

// ── 프로브 B: 정확반영 불가 → scopeCheck+needsCheck+docGate 차단 ──
const probeBlocked = [
  '24평 철거 현관문은 떼지 마세요', // r16 뒤집힘 20만
  '24평 철거 붙박이장은 빼지 마세요', // r16 뒤집힘 45만
  '24평 철거 수도계량기는 손보지 마세요', // r16 유지 동의어
  '24평 철거 아일랜드 식탁은 망가뜨리지 마세요', // r16 유지 동의어
  '24평 철거 현관문은 빼지 마세요',
  '24평 철거 붙박이장은 떼지 마세요',
  '24평 철거 가스계량기는 손보지 마세요',
  '24평 철거 싱크대는 떼지 마세요',
  '24평 철거 간판은 떼지 마세요',
  '24평 철거 실외기는 빼지 마세요',
  '24평 철거 보일러는 망가뜨리지 마세요',
  '24평 철거 유리문은 손보지 마세요',
  '빈 집입니다 24평 철거', // 띄어쓰기 빈집 확인 게이트
  '빈 집 24평 철거 해주세요',
  '24평 부분철거 해주세요', // 품목 미특정 — 전체철거가로 보내지 않는다
  '주방 바닥타일 철거해주세요', // 라운드18: 단일 면적 품목 수량 기본값 게이트 (r17 정확반영에서 이동)
  '33평 커튼박스 4개 철거', // 미인식 품목 — 전체철거가 차단
  '33평 아파트 부분철거: 마감재·몰딩·전등, 마루+난방확장 바닥, 싱크대·붙박이장·내부샷시·문짝, 드레스룸 가벽, 화장실 전체. 폐기물 처리 포함', // extra2 L04 수량 기본값
  '31평 아파트 내부철거: 앞뒤 베란다2·다용도실·주방 싱크대 타일벽체·몰딩·걸레받이·문틀·문·내부창틀·신발장 일체. 폐기물 포함', // extra2 L06 수량 기본값
  '창호 24평 교체', // 아파트 평수 단위 게이트
  '아파트 33평 창호 교체해주세요',
  '창호 84㎡ 교체',
  '24평형 아파트 샷시 교체',
];
for (const text of probeBlocked) {
  const { r, gate } = intake(text);
  ok(`차단 게이트 ${text}`, !gate.ok);
  ok(`차단 needsCheck ${text}`, r.patch.needsCheck === true);
  ok(`차단 확인질문 ${text}`, !!r.patch.scopeCheck?.question, 'scopeCheck 없음');
}
ok('현관문 뒤집힘 아님', !intake('24평 철거 현관문은 떼지 마세요').r.patch.demolition?.items?.length);
ok('수량 게이트 질문 방향', intake(probeBlocked.find((x) => x.includes('마감재·몰딩·전등'))).r.patch.scopeCheck.question.includes('각 1개'));
ok('창호 평수 질문 방향', intake('창호 24평 교체').r.patch.scopeCheck.question.includes('몇 짝'));

// ── 프로브 C: 정상 문장 과차단 최소화 (전부 열려야 한다) ──
const probeNormal = [
  '24평 철거', '24평 도배 장판', '다음 달에 24평 도배 장판 해주세요', // 일정은 연기 아님
  '24평 철거 폐기물 포함입니다', '현관문 1개 철거해주세요', '붙박이장 1개 철거해주세요',
  '창호 4짝 교체해주세요', '창호 18㎡ 교체해주세요', '폐기물만 수거해주세요 1톤',
  '24평 LED 등기구 전체 교체', '주방 3.2m 싱크대 교체 후드는 그대로',
  '공실입니다 24평 철거 해주세요', '빈집 24평 실내 철거 해주세요', '구옥 24평 철거 해주세요',
  '욕실 1칸 올철거 리모델링', '주방 싱크대 3.2m 교체', '33평 필름 시공',
  '24평 실크 도배', '24평 장판만', '인력 3명 이틀',
];
let normalOpen = 0;
for (const text of probeNormal) {
  const { gate } = intake(text);
  if (gate.ok) normalOpen += 1;
  ok(`정상 열림 ${text}`, gate.ok, gate.missing.join(' / '));
}

// ── P2 내부어: 도급가·매입가·챙기기·꿀꺽·착복 ──
for (const w of ['도급가 200만', '매입가 150만', '챙기기', '꿀꺽', '착복', '도 급 가', '매 입 가']) {
  ok(`내부어 차단 ${w}`, clientDocForbidden(w).length >= 1);
  ok(`내부어 복사 차단 ${w}`, !copyGateForText(w).ok);
}
ok('매입등은 정상 용어', copyGateForText('4000K 매입등 설치').ok);
ok('정상 문구 통과', copyGateForText('폐기물 내보내기까지 포함했습니다').ok);
// 주방 견적 줄 이름에 내부어가 없어야 한다 (차단어 추가와 함께 개명)
{
  const kitchen = intake('주방 싱크대 3.2m 교체');
  const lineText = kitchen.calc.items.map((i) => `${i.name} ${i.detail || ''}`).join(' ');
  ok('주방 줄 내부어 없음', clientDocForbidden(lineText, { client: false }).length === 0, lineText);
}

// ── 가격정책 계수 미적용 고정: 원복 범위확인가 r16과 동일 ──
{
  const c = composeCase({ trade: 'demolition', patch: {
    sizeValue: '70', sizeUnit: '평', notes: '동물병원 원상복구', rawInput: '동물병원 원상복구',
    demolition: { scopeKind: 'restore', scopeConfirmed: true },
  } });
  c.calibrationVersion = 3;
  ok('원복 축소계수 미적용 (70평 1027만 유지)', computeEstimate(c).clientPrice === 1027, `${computeEstimate(c).clientPrice}`);
}

const probeTotal = probeAccurate.length + 1 + probeBlocked.length + probeNormal.length;
console.log(`round17 프로브 신규 문구 ${probeTotal}종 (정확반영 ${probeAccurate.length + 1} · 차단 ${probeBlocked.length} · 정상 ${probeNormal.length}, 정상 열림 ${normalOpen}/${probeNormal.length})`);
if (errors.length) {
  console.error(`round17 실패 ${errors.length}/${count}\n` + errors.join('\n'));
  process.exit(1);
}
console.log(`round17 통과 ${count}건`);
