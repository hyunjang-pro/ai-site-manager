// 라운드35 회귀 — 분류 과차단 5건 해소 + 과소 신규 발생 적대 검증.
// 전부 자연 문장 경로(classify→compose→computeEstimate→docGate quote/estimate).
// 과차단 5건(라운드34 보류): ①욕실1칸+주방 싱크대 복합 규모 미정 차단
// ②창호 다섯짝 한글수량 미인식 ③싱크대 삼미터 한자어 수량 미인식
// ④"싱크대만 철거하면 안 돼요 24평 전체 다" 유지 오인 차단
// ⑤"부분 철거 아니고 전체 철거예요" 부분 오인 차단.
import { classifyRequest } from '../src/lib/classify.js';
import { resolvePlace } from '../src/lib/place.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate } from '../src/lib/docs.js';

const errors = [];
let count = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };
function intake(text, place = 'residential') {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  if (resolvePlace(c).needsQuestion) { c.placeAnswer = place; c.place = place; }
  const calc = computeEstimate(c);
  return { r, c, calc, gate: docGate(c, calc, 'quote'), gateMsg: docGate(c, calc, 'estimate') };
}

// [입력, 게이트 열림 기대, 손님가] — 손님가 null이면 가격 단언 없음(차단 케이스)
const OPEN = [
  // 과차단 5건 원문
  ['욕실 1칸 리모델링하고 주방 싱크대도 교체해주세요', 721],
  ['창호 다섯짝 교체해주세요', 434],
  ['싱크대 삼미터 교체해주세요', 341],
  ['싱크대만 철거하면 안 돼요 24평 전체 다 해주세요', 243],
  ['부분 철거 아니고 전체 철거예요 24평 파티션까지 해주세요', 243],
  // ① 변형 — 순서·칸수·양쪽 명시·한글 칸수+한자어 미터
  ['주방 싱크대 교체하고 욕실 1칸 리모델링해주세요', 721],
  ['욕실 1칸 리모델링하고 주방 싱크대 3.2m 교체해주세요', 721],
  ['욕실 2칸 리모델링하고 주방 싱크대도 교체해주세요', 1084],
  ['욕실 한칸 리모델링하고 주방 싱크대 삼미터 교체해주세요', 704],
  ['싱크대 3.2m 교체하고 욕실 공사해주세요', 721],
  // ② 변형 — 한글 짝수·수량 제한
  ['창호 세짝 교체해주세요', 274],
  ['창호 열짝 교체해주세요', 828],
  ['창호 다섯짝만 교체하고 나머지는 그대로 두세요', 434],
  ['창문 다섯 개 교체해주세요', 434],
  // ③ 변형 — 한자어 미터·소수·다른 공종 길이
  ['싱크대 사미터 교체해주세요', 425],
  ['싱크대 삼점오미터 교체해주세요', 383],
  ['세미터짜리 싱크대 교체해주세요', 341],
  ['가벽 삼미터 세워주세요', 127],
  ['몰딩 십미터 교체해주세요', 42],
  // ④ 변형 — 한정 금지 + 전체 선언
  ['싱크대만 뜯으면 안 돼요 24평 전체 철거해주세요', 243],
  ['싱크대만 철거하지 마세요 24평 전체 다 해주세요', 243],
  ['욕실만 철거하면 안 돼요 24평 전체 다 해주세요', 243],
  ['부분만 철거하면 안 돼요 24평 전체 다 해주세요', 243],
  ['싱크대만 철거하면 안 돼요 24평 전체 다 해주세요 폐기물은 따로요', 151],
  // ⑤ 변형 — 부분 부정 + 전체 선언
  ['부분 철거가 아니에요 전체 철거예요 24평 해주세요', 243],
  ['일부만 철거하는 거 아니고 전체 철거예요 24평', 243],
  ['부분 도배 아니고 전체 도배예요 24평 해주세요', 105],
  ['도배만 하면 안 돼요 24평 전체 시공해주세요', 105],
  // 대조군 — 기존 정상 열림 유지
  ['24평 철거 거실 파티션까지 철거해주세요', 243],
  ['24평 도배 장판은 안 해요', 105],
  ['싱크대만 철거해주세요 24평', 25], // 명시적 부분철거는 부분가격이 맞다
  ['24평 철거하고 욕실 1칸 리모델링까지 해주세요', 622],
];
for (const [text, price] of OPEN) {
  const x = intake(text);
  ok(`열림 ${text}`, x.gate.ok && x.gateMsg.ok, `quote=${x.gate.ok} estimate=${x.gateMsg.ok} 가격=${x.calc.clientPrice} ${(x.gate.missing || []).join(' / ')}`);
  ok(`가격 ${text}`, x.calc.clientPrice === price, `${x.calc.clientPrice} != ${price}`);
}

// 적대 입력 — 과차단 해소가 과소 발송을 새로 열면 안 된다. 전부 차단 유지.
const BLOCKED = [
  // ① 규모 앵커 없음·면적 가정 공종 섞임·유지 신호 동반
  '욕실 리모델링하고 주방 싱크대도 교체해주세요',
  '욕실 공사하고 주방 싱크대 교체해주세요',
  '욕실 1칸 리모델링하고 창호도 교체해주세요',
  '욕실 1칸 리모델링하고 주방 싱크대도 교체하고 창호도 교체해주세요',
  '욕실 1칸 리모델링하고 주방 싱크대도 교체해주세요 싱크대는 남겨주세요',
  '욕실 1칸 리모델링하고 주방 싱크대 12m 교체해주세요', // 단독 상식 상한 초과는 앵커로 안 연다
  '주방 싱크대 교체해주세요', // 단독 주방 길이 가정은 기존대로 차단
  // ② 짝수 없음
  '창호 교체해주세요',
  // ④ 유지·부분 의도 — 전체 선언이 있어도 남기라는 말은 막는다
  '싱크대는 철거하면 안 돼요 24평 전체 다 해주세요',
  '싱크대만 남기고 24평 전체 철거해주세요',
  '싱크대만 철거하면 안 돼요', // 전체 선언 없음
  '싱크대만 철거하면 안 돼요 주방까지만 해주세요',
  '24평 철거 붙박이장은 놔두고 해주세요',
  // ⑤ 부분 의도 — 전체를 부정하거나 부분만 말한 경우
  '부분 철거 아니고 욕실만 철거예요 24평',
  '전체 철거 아니고 부분 철거예요 24평',
  '부분 철거예요 24평 전체는 아니고요',
  '부분 철거 아니고 전체 철거예요 24평 싱크대는 남겨주세요', // 유지 신호 잔존
  '24평 부분 철거 파티션만 해주세요',
  // 대조군 — 기존 정상 차단 유지
  '아파트 철거 붙박이장까지 해주세요',
  '24평 아파트 거실만 철거해주세요',
];
for (const text of BLOCKED) {
  const x = intake(text);
  ok(`차단유지 ${text}`, !x.gate.ok && !x.gateMsg.ok, `quote=${x.gate.ok} estimate=${x.gateMsg.ok} 가격=${x.calc.clientPrice}`);
}

// ① 가정 표시 — 주방 길이를 안 말하면 3.2m 가정임을 안내·확인 필요로 드러내고,
// 양쪽 다 말하면 가정 안내가 없어야 한다.
{
  const assumed = intake('욕실 1칸 리모델링하고 주방 싱크대도 교체해주세요');
  ok('복합 주방 길이 가정 안내', (assumed.c.parseHints || []).some((h) => /3\.2m로 가정/.test(h)), JSON.stringify(assumed.c.parseHints));
  ok('복합 가정 확인 필요 표시', assumed.c.needsCheck === true);
  ok('복합 규모 행 가정 표기', assumed.r.rows.some((row) => row.label === '규모' && /주방 3\.2m \(가정\)/.test(row.value)), JSON.stringify(assumed.r.rows));
  const explicit = intake('욕실 1칸 리모델링하고 주방 싱크대 3.2m 교체해주세요');
  ok('복합 양쪽 명시 시 가정 안내 없음', !(explicit.c.parseHints || []).some((h) => /가정해 계산/.test(h)), JSON.stringify(explicit.c.parseHints));
}

console.log(`round35-v354: ${count} checks, ${errors.length} errors`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
