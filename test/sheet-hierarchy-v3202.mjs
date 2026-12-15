// 보정 v2 기대 범위: 419건 DB 백테스트(전체철거 +66% 과대) 반영 — 10평~107만·15평~182만 대표값 기준
// v3.20.2 — 요청서 라벨의 층(주공종 / 부속·조건) 검증.
// 실행: node test/sheet-hierarchy-v3202.mjs   (결과: screenshots/sheet-hierarchy-v3202.json)
//
// 제보(2026-11-29 05:12): 숨고 철거 요청서 스샷
//   철거 / 경북 안동시 / 희망 서비스 내부 철거 (인테리어 철거) / 폐기물 처리 여부 네.
//   / 서비스 대상 주거 공간 / 철거 면적 10평대 / 서비스 범위 계단 있음 폐기물 수거 차량 진입 가능
//   → **폐기물 약 1톤 53만**으로 나갔다. 10평대 주거 내부철거 요청인데.
//
// 원인은 세 가지가 겹친 것이었다 (engine/labels.js 주석 참고):
//   ① '서비스 범위' 칸의 값(폐기물 수거 차량 진입 가능 = 차가 들어온다는 조건)을 서비스로 셈
//   ② '폐기물 처리 여부: 네'를 폐기물 공종 선언으로 셈
//   ③ 그렇게 생긴 '폐기물 철거' 한 줄이 문장 해석의 일(work)로 올라가 철거를 덮음
//
// 이 파일은 그 사고가 **어떤 형태로 다시 와도** 같은 결론(철거·10평·안동 시세)이 나오는지 본다.
//   A. 숨고 철거 요청서 15종 (라벨 계층)
//   B. 폐기물 단독 7종 (라벨 계층이 폐기물 요청을 깎지 않는지)
//   C. 인테리어 + 철거 6종
//   D. 문구·OCR 변형 8종
//   E. 라벨 없는 자유 문장 5종
//   F. 조건 줄 중립성 — 같은 요청에 조건 칸을 붙여도 공종이 바뀌지 않는다 (12 기준 × 4 조건)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyRequest, summarizeRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(__dirname, '..', 'screenshots', 'sheet-hierarchy-v3202.json');
const sheet = (lines) => lines.join('\n');

// ── A. 숨고 철거 요청서 (라벨 계층) ─────────────────────────
const SHEETS = [
  {
    name: 'A01 제보 원문 — 내부 철거 10평대 · 폐기물 네 · 계단 (OCR 그대로)',
    text: sheet([
      '철거',
      '협의 가능해요',
      '경북 안동시',
      '희망서비스 _ 내부 철거 (인터리어 철거)',
      '폐기물처리여 네.',
      '서비스 대상 주거 공간',
      '철거 면적 10평대',
      '서비스범위 _ 계단 있음 폐기물 수거 차량 진입 가능',
      '김보미',
      '© 민허등록이 필요해요 >',
    ]),
    trade: ['demolition'],
    price: [85, 170],
    size: '10평',
    hint: /폐기물 처리 여부/,
    accessHint: /계단/,
    wasteOn: true,
  },
  {
    name: 'A02 같은 요청 — 폐기물 처리 여부 줄 없음',
    text: sheet(['철거', '경북 안동시', '희망 서비스 내부 철거 (인터리어 철거)', '서비스 대상 주거 공간', '철거 면적 10평대']),
    trade: ['demolition'],
    price: [85, 170],
    size: '10평',
  },
  {
    name: 'A03 같은 요청 — 서비스 범위(조건) 줄 없음',
    text: sheet(['철거', '경북 안동시', '희망 서비스 내부 철거', '폐기물 처리 여부 네.', '서비스 대상 주거 공간', '철거 면적 10평대']),
    trade: ['demolition'],
    price: [85, 170],
    size: '10평',
  },
  {
    name: 'A04 같은 요청 — 폐기물 처리 여부 아니요 (폐기물 비용 빼고)',
    text: sheet([
      '철거',
      '경북 안동시',
      '희망 서비스 내부 철거 (인터리어 철거)',
      '폐기물 처리 여부 아니요.',
      '서비스 대상 주거 공간',
      '철거 면적 10평대',
      '서비스 범위 계단 있음',
    ]),
    trade: ['demolition'],
    price: [45, 110],
    size: '10평',
    wasteOff: true,
  },
  {
    name: 'A05 내부 철거 15평대 · 엘리베이터',
    text: sheet(['철거', '경북 안동시', '희망 서비스 내부 철거', '서비스 대상 주거 공간', '철거 면적 15평대', '서비스 범위 엘리베이터 있음']),
    trade: ['demolition'],
    price: [145, 260],
    size: '15평',
  },
  {
    name: 'A06 전체 철거(원상복구) 20평 · 1층 차량 진입',
    text: sheet(['철거', '경북 안동시', '희망 서비스 전체 철거 (원상복구)', '폐기물 처리 여부 네.', '철거 면적 20평', '서비스 범위 1층 차량 진입 가능']),
    trade: ['demolition'],
    price: [190, 440], // 라운드9: DB 20평 실제 중앙 190만
    size: '20평',
  },
  {
    name: 'A07 인테리어 철거 25평 상가',
    text: sheet(['철거', '경북 안동시', '희망 서비스 인테리어 철거', '폐기물 처리 여부 네.', '서비스 대상 상가', '철거 면적 25평', '서비스 범위 엘리베이터 있음']),
    trade: ['demolition'],
    price: [220, 380],
    size: '25평',
  },
  {
    name: 'A08 내부 철거 30평대 상업공간 · 엘베 없음 3층',
    text: sheet(['철거', '경북 안동시', '희망 서비스 내부 철거', '철거 면적 30평대', '서비스 대상 상업공간', '서비스 범위 엘리베이터 없음 3층']),
    trade: ['demolition'],
    price: [280, 480],
    size: '30평',
  },
  {
    name: 'A09 내부 철거 40평 상가 · 엘리베이터',
    text: sheet(['철거', '경북 안동시', '희망 서비스 내부 철거', '철거 면적 40평', '서비스 대상 상가', '서비스 범위 엘리베이터 있음']),
    trade: ['demolition'],
    price: [320, 560],
    size: '40평',
  },
  {
    name: 'A10 내부 철거 50평 · 폐기물 네 · 계단/차량',
    text: sheet(['철거', '경북 안동시', '희망 서비스 내부 철거', '철거 면적 50평', '폐기물 처리 여부 네.', '서비스 범위 계단 있음 폐기물 수거 차량 진입 가능']),
    trade: ['demolition'],
    price: [410, 720],
    size: '50평',
  },
  {
    name: 'A11 내부 철거 10평대 · 조건 두 줄만 (여부 없이)',
    text: sheet(['철거', '경북 안동시', '희망 서비스 내부 철거', '서비스 대상 주거 공간', '철거 면적 10평대', '서비스 범위 계단 있음 폐기물 수거 차량 진입 가능']),
    trade: ['demolition'],
    price: [85, 170],
    size: '10평',
  },
  {
    name: 'A12 부분 철거 — 상가 20평 중 화장실 2개',
    text: sheet(['철거', '경북 안동시', '희망 서비스 부분 철거', '폐기물 처리 여부 네.', '서비스 대상 상가', '공급면적 20평 화장실 2개 철거']),
    trade: ['demolition'],
    price: [60, 200],
  },
  {
    name: 'A13 내부 철거 12평 · 계단만/엘베 없음 3층',
    text: sheet(['철거', '경북 안동시', '희망 서비스 내부 철거', '철거 면적 12평', '서비스 범위 계단만 있음 엘리베이터 없음 3층']),
    trade: ['demolition'],
    price: [140, 260],
    size: '12평',
  },
  {
    name: 'A14 내부 철거 15평 · 1층/외부에서 바로 수거 가능',
    text: sheet(['철거', '경북 안동시', '희망 서비스 내부 철거', '철거 면적 15평', '서비스 범위 1층/외부에서 바로 수거 가능']),
    trade: ['demolition'],
    price: [145, 260],
    size: '15평',
  },
  {
    name: 'A15 내부 철거 10평 · 서비스 대상 단독주택 (건물 해체 아님)',
    text: sheet(['철거', '경북 안동시', '희망 서비스 내부 철거', '서비스 대상 단독주택', '철거 면적 10평', '폐기물 처리 여부 네.']),
    trade: ['demolition'],
    price: [85, 170],
    size: '10평',
    noStructural: true,
  },

  // ── B. 폐기물 단독 (라벨 계층이 폐기물 요청을 깎지 않는다) ──
  {
    name: 'B01 베이커리 철거 전 폐기물 (회귀 — 원래 제보)',
    text: sheet([
      '폐기물 처리',
      '협의 가능해요',
      '경북 안동시 옥동',
      '폐기물 타입 기타',
      '희망 서비스 폐기물 배출 + 수거',
      '재활용 가능 여부 네.',
      '폐기물 양 1톤~2.5톤차',
      '서비스 범위 1층/외부에서 바로 수거 가능',
      '문의/희망사항 베이커리 철거 전 중고 판매 처리 불가능한 물품과 포장재, 식자재, 음식물 등등 폐기물처리하려고 합니다.',
    ]),
    trade: ['waste'],
    price: [80, 100],
    ton: 2.5,
    vehicle: 'ton25',
  },
  {
    name: 'B02 폐기물 1톤차 · 계단 있음/차량 진입',
    text: sheet(['폐기물 처리', '경북 안동시', '희망 서비스 폐기물 배출 + 수거', '폐기물 양 1톤차', '서비스 범위 계단 있음 폐기물 수거 차량 진입 가능']),
    trade: ['waste'],
    price: [45, 62],
    ton: 1,
    vehicle: 'ton1',
  },
  {
    name: 'B03 철거 전 폐기물 2톤 먼저',
    text: sheet(['폐기물 처리', '경북 안동시', '철거 전 폐기물 2톤 반출', '서비스 범위 계단 있음']),
    trade: ['waste'],
    price: [80, 100],
    vehicle: 'ton25',
  },
  {
    name: 'B04 폐기물 양만 1톤~2.5톤차 (서비스 줄 없이)',
    text: sheet(['폐기물 처리', '경북 안동시', '폐기물 양 1톤~2.5톤차', '서비스 범위 계단 있음 폐기물 수거 차량 진입 가능']),
    trade: ['waste'],
    price: [80, 100],
    ton: 2.5,
    vehicle: 'ton25',
  },
  {
    name: 'B05 카페 폐업 집기·식자재 2.5톤',
    text: sheet([
      '폐기물 처리',
      '경북 안동시',
      '서비스 분야 폐기물 수거',
      '폐기물 타입 생활폐기물',
      '폐기물 양 2.5톤차',
      '서비스 범위 1층 차량 진입 가능',
      '문의/희망사항 카페 폐업해서 집기랑 식자재 정리합니다.',
    ]),
    trade: ['waste'],
    price: [80, 100],
    vehicle: 'ton25',
  },
  {
    name: 'B06 사무실 이전 집기 2.5톤',
    text: sheet([
      '폐기물 처리',
      '서비스 분야 폐기물 수거',
      '폐기물 타입 사무용품',
      '폐기물 양 2.5톤차',
      '경북 안동시',
      '문의/희망사항 사무실 이전 전에 책상·의자·파티션 폐기물 처리하려고 합니다.',
    ]),
    trade: ['waste'],
    price: [80, 100],
    vehicle: 'ton25',
  },
  {
    name: 'B07 폐기물 1톤차 · 철거 전에 먼저',
    text: sheet(['폐기물 처리', '경북 안동시', '희망 서비스 폐기물 수거', '폐기물 양 1톤차', '문의/희망사항 철거 전에 먼저 치우려고 합니다.']),
    trade: ['waste'],
    price: [45, 62],
    vehicle: 'ton1',
  },

  // ── C. 인테리어 + 철거 ─────────────────────────────────────
  {
    name: 'C01 전체 인테리어 24평 + 철거 포함',
    text: sheet(['주거 인테리어', '경북 안동시', '서비스 분야 전체 인테리어', '공급면적 24평', '철거 포함', '폐기물 처리 여부 네.']),
    trade: ['combined'],
    price: [2200, 3400],
    size: '24평',
  },
  {
    name: 'C02 욕실 1칸 올수리 + 철거 포함',
    text: sheet(['주거 인테리어', '경북 안동시', '서비스 분야 부분 인테리어', '공급면적 욕실 1칸 올수리', '철거 포함', '폐기물 처리 여부 네.']),
    trade: ['bathroom'],
    price: [330, 660],
  },
  {
    name: 'C03 24평 도배·장판 + 철거 후',
    text: sheet(['주거 인테리어', '경북 안동시', '서비스 분야 부분 인테리어', '공급면적 24평 도배·장판', '철거 후 시공', '폐기물 처리 여부 네.']),
    trade: ['combined'],
    price: [450, 800],
    size: '24평',
  },
  {
    name: 'C04 상가 20평 철거 후 도배·데코타일',
    text: sheet(['상업공간 인테리어', '경북 안동시', '서비스 분야 부분 인테리어', '공간 유형 식당', '공급면적 20평', '철거 후 도배·데코타일']),
    trade: ['combined'],
    price: [450, 850],
    size: '20평',
  },
  {
    name: 'C05 주방 싱크대 3m 교체 + 철거',
    text: sheet(['주거 인테리어', '경북 안동시', '서비스 분야 부분 인테리어', '공급면적 주방 싱크대 3m 교체', '철거 포함', '폐기물 처리 여부 네.']),
    trade: ['combined', 'kitchen'],
    price: [350, 800],
  },
  {
    name: 'C06 24평 도배·장판만 (철거 없음)',
    text: sheet(['주거 인테리어', '경북 안동시', '서비스 분야 부분 인테리어', '공급면적 24평 도배 장판', '폐기물 처리 여부 아니요.']),
    trade: ['wallpaper'],
    price: [180, 320], // 라운드7: 합지 롤 2.0만 + 준공청소 기본 제외 (301→209만)
    size: '24평',
    noDemo: true,
  },
];

// ── D. 문구·OCR 변형 ─────────────────────────────────────────
const WORDINGS = [
  ['D01 내부 철거', '내부 철거', 'demolition', [145, 260]],
  ['D02 인테리어 철거', '인터리어 철거', 'demolition', [145, 260]],
  ['D03 전체 철거', '전체 철거', 'demolition', [145, 260]],
  ['D04 실내 철거', '실내 철거', 'demolition', [145, 260]],
  ['D05 내부철거(붙여쓰기)', '내부철거', 'demolition', [145, 260]],
  [
    'D06 OCR 붙여쓰기 세트 (희망서비스_/폐기물처리여부/서비스범위)',
    sheet([
      '철거',
      '경북안동시',
      '희망서비스_내부철거(인터리어철거)',
      '폐기물처리여부 네',
      '서비스대상 주거공간',
      '철거면적 10평대',
      '서비스범위 계단있음 폐기물수거차량진입가능',
    ]),
    'demolition',
    [85, 170],
  ],
  [
    'D07 희망서비스 한 줄 + 조건 칸만',
    sheet(['희망서비스_내부철거(인터리어철거)', '폐기물처리여 네.', '서비스범위 계단있음 폐기물수거차량진입가능']),
    'demolition',
    [145, 260],
  ],
  [
    'D08 서비스 분야 철거 + 철거 범위 전체 철거(원상복구) 15평',
    sheet(['철거', '경북 안동시', '서비스 분야 철거', '공급면적 15평', '철거 범위 전체 철거(원상복구)', '폐기물 처리 여부 네.']),
    'demolition',
    [145, 300],
  ],
];

// ── E. 라벨 없는 자유 문장 ───────────────────────────────────
const SENTENCES = [
  ['E01 15평 상가 철거 원상복구, 폐기물 포함', '15평 상가 철거 원상복구, 폐기물 포함', 'demolition', [150, 320]],
  ['E02 안동 주거 10평 내부 철거 폐기물 포함', '안동 주거 10평 내부 철거 폐기물 포함', 'demolition', [85, 180]],
  ['E03 철거는 다음 달, 폐기물만 1톤 먼저', '철거는 다음 달, 폐기물만 1톤 먼저', 'waste', [45, 62]],
  ['E04 폐기물 처리 전에 철거부터 15평', '폐기물 처리 전에 철거부터 15평', 'demolition', [150, 320]],
  ['E05 10평 내부 철거', '10평 내부 철거', 'demolition', [85, 180]],
];

// ── F. 조건 줄 중립성 — 조건 칸을 붙여도 공종이 바뀌지 않는다 ──
const BASE_TEXTS = [
  ['10평 내부 철거', '10평 내부 철거'],
  ['15평 상가 철거 원상복구', '15평 상가 철거 원상복구'],
  ['24평 도배 장판', '24평 도배 장판'],
  ['욕실 1칸 올수리', '욕실 1칸 올수리'],
  ['폐기물 1톤', '폐기물 1톤'],
  ['폐기물 2.5톤 반출', '폐기물 2.5톤 반출'],
  ['철거 후 도배 장판 24평', '철거 후 도배 장판 24평'],
  ['주방 싱크대 3m 교체', '주방 싱크대 3m 교체'],
  ['가벽 6m 룸 3개', '가벽 6m 룸 3개'],
  ['욕실 타일 15㎡ 교체', '욕실 타일 15㎡ 교체'],
  ['철거 인부 3명 2일', '철거 인부 3명 2일'],
  ['샷시 4짝 교체', '샷시 4짝 교체'],
];
const CONDITION_LINES = [
  '폐기물 처리 여부 네.',
  '폐기물 처리 여부 아니요.',
  '서비스 범위 계단 있음 폐기물 수거 차량 진입 가능',
  '서비스 대상 주거 공간',
];

const errors = [];
const rows = [];
const check = (name, cond, detail) => {
  if (!cond) errors.push(`${name} — ${detail}`);
};

function evaluate(tc, kind) {
  const res = classifyRequest(tc.text);
  const summary = summarizeRequest(tc.text, res);
  const c = composeCase({ trade: res.trade, patch: { ...res.patch, rawInput: summary } });
  const calc = computeEstimate(c);
  const price = Math.round(Number(calc.finalPrice) || 0);
  const cost = Math.round(calc.totalDirectCost);
  const hints = res.patch.parseHints || [];
  const row = {
    kind,
    name: tc.name,
    trade: res.trade,
    declared: res.spec?.declared || null,
    narrative: res.spec?.narrativeTrade || null,
    size: `${res.patch.sizeValue}${res.patch.sizeUnit}`,
    vehicle: res.patch.wasteVehicle || '',
    price,
    cost,
    days: calc.workDays,
    waste: calc.axisTotals?.waste || 0,
    summary: calc.targetSummary,
  };
  rows.push({ ...row, text: tc.text });
  const label = tc.name.slice(0, 46);
  const want = Array.isArray(tc.trade) ? tc.trade : [tc.trade];

  check(label, want.includes(res.trade), `공종 ${res.trade} (기대 ${want.join('/')})`);
  check(label, price >= tc.price[0] && price <= tc.price[1], `견적 ${price}만 (기대 ${tc.price[0]}~${tc.price[1]})`);
  check(label, cost > 0 && cost < price, `원가 ${cost}만 / 견적 ${price}만`);
  check(label, calc.workDays > 0 && calc.workDays <= 40, `공사일수 ${calc.workDays}일`);
  // 4축 합 = 원가 (화면·문서가 같은 숫자를 쓰는지)
  const axisSum = ['material', 'labor', 'equip', 'waste'].reduce((s, a) => s + (calc.axisTotals?.[a] || 0), 0);
  check(label, Math.abs(axisSum - cost) <= 1, `4축 합 ${axisSum} ≠ 원가 ${cost}`);
  // 정리본을 다시 분류해도 같은 공종 (앱이 정리본으로 재계산하는 경로)
  const again = classifyRequest(summary);
  check(`${label} (재분류)`, again.trade === res.trade, `${again.trade} ≠ ${res.trade}`);

  if (tc.size) check(label, `${res.patch.sizeValue}${res.patch.sizeUnit}` === tc.size, `규모 ${res.patch.sizeValue}${res.patch.sizeUnit} (기대 ${tc.size})`);
  if (tc.ton) check(label, Number(res.patch.sizeValue) === tc.ton, `톤수 ${res.patch.sizeValue} (기대 ${tc.ton})`);
  if (tc.vehicle) check(label, res.patch.wasteVehicle === tc.vehicle, `차량 ${res.patch.wasteVehicle} (기대 ${tc.vehicle})`);
  if (tc.hint) check(label, hints.some((h) => tc.hint.test(h)), `안내 '${tc.hint}' 없음: ${hints.join(' | ')}`);
  if (tc.accessHint) check(label, hints.some((h) => tc.accessHint.test(h)), `현장조건 안내 없음`);
  if (tc.wasteOn) check(label, (calc.axisTotals?.waste || 0) > 0, '폐기물 비용이 0');
  if (tc.wasteOff) check(label, (calc.axisTotals?.waste || 0) === 0, `폐기물 비용 ${calc.axisTotals?.waste} (빼야 함)`);
  if (tc.noDemo) check(label, res.trade !== 'demolition' && !/철거/.test(calc.targetSummary), `철거로 잡힘: ${calc.targetSummary}`);
  if (tc.noStructural) check(label, !/건물 전체|해체/.test(calc.targetSummary), `건물 전체 해체로 잡힘: ${calc.targetSummary}`);
  // 폐기물 단독이 아닌데 규모가 '톤'이면 그 요청은 폐기물로 뒤집힌 것이다
  if (!want.includes('waste')) check(label, res.patch.sizeUnit !== '톤', `규모 ${res.patch.sizeValue}톤 — 폐기물로 뒤집힘`);
  return row;
}

SHEETS.forEach((s) => evaluate(s, 'sheet'));
WORDINGS.forEach(([name, text, trade, price]) => evaluate({ name, text, trade, price }, 'wording'));
SENTENCES.forEach(([name, text, trade, price]) => evaluate({ name, text, trade, price }, 'sentence'));

// ── F. 조건 줄 중립성 ────────────────────────────────────────
const neutrality = [];
BASE_TEXTS.forEach(([name, text]) => {
  const base = classifyRequest(text);
  CONDITION_LINES.forEach((line) => {
    const withLine = classifyRequest(`${text}\n${line}`);
    neutrality.push({ name, line, base: base.trade, withLine: withLine.trade });
    check(`조건 중립 · ${name}`, withLine.trade === base.trade, `'${line}' 붙이면 ${base.trade} → ${withLine.trade}`);
  });
});

fs.writeFileSync(
  OUT,
  JSON.stringify({ generatedAt: new Date().toISOString(), checked: rows.length + neutrality.length, errors, rows, neutrality }, null, 2)
);

const pad = (s, n) => String(s).padEnd(n);
console.log(pad('요청서', 48), pad('공종', 12), pad('규모', 7), pad('견적', 7), '원가');
console.log('-'.repeat(90));
rows.forEach((r) => console.log(pad(r.name.slice(0, 46), 48), pad(r.trade, 12), pad(r.size, 7), pad(`${r.price}만`, 7), `${r.cost}만`));
console.log(`\n요청서 ${rows.length}건 + 조건 중립 ${neutrality.length}건 · 오류 ${errors.length}건`);
errors.forEach((e) => console.log(`  ✗ ${e}`));
process.exit(errors.length ? 1 : 0);
