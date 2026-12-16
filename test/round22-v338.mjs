// 라운드22 회귀: crossreview-r21 유지·폐기물 어간 부류 규칙 + 유사사례 P2 정제.
//  1) 유지·폐기물: 어미 나열이 아니라 동사 어간 부류(이동/유지/직접처리)+주어 구조로 판정.
//     r21 열린 오독 7종+보조 10종 전부 닫힘, 정상 문장 오차단 0.
//  2) 유사사례 P2: 도배만 334만 카드(금액 배율 상한), 장판만 0건(시세 참고 분리),
//     인력 하루에 3일 카드(기간 매칭+라벨), 주방 길이 미기록·합산 1순위 강등,
//     창호 짝수 요약 합산 거부, 붙박이장 60평 80만 카드 제외.
//  3) 케이스 풀 493건(r22 7건 B등급, 임베딩 301건·범위확인 103). 지방 B 0건은 보고서에 정직 기록.
// 가격정책 계수(원복 축소·저가 할인·지역계수)는 적용하지 않았다.
import { classifyRequest } from '../src/lib/classify.js';
import { resolvePlace } from '../src/lib/place.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate } from '../src/lib/docs.js';
import { negatedPartialItems } from '../src/lib/partial.js';
import { similarCases, POOL_META } from '../src/lib/reference.js';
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

// ── 프로브 A: 어간 부류로 정확반영되어 열리는 경우 (24종) ──
const probeAccurate = [
  // r21 열린 오독 — 이동 동사 유지 (챙겨가다·들고나가다)
  ['24평 철거 에어컨은 챙겨갈게요', 243],
  ['24평 철거 에어컨은 챙겨갈 거예요', 243],
  ['24평 철거 에어컨은 들고 나갈게요', 243],
  // 이동 어간 변형 — ㅂ니다 합체형·의도형·해가다형
  ['24평 철거 에어컨은 챙겨갑니다', 243],
  ['24평 철거 에어컨은 챙겨가려고요', 243],
  ['24평 철거 냉장고는 새집에 갖다 놓을게요', 243],
  ['24평 철거 냉장고는 옮겨둘게요', 243],
  ['24평 철거 세탁기는 빼놓을게요', 243],
  ['24평 철거 장롱은 떼어놓을게요', 243],
  ['24평 철거 에어컨은 이전할게요', 243],
  ['24평 철거 냉장고는 운반해갈게요', 243],
  // r21 열린 오독 — 폐기물 직접처리 (갖다놓다·업체 불렀어요·쌓아두다·완료형·전언형)
  ['24평 철거 폐기물은 마을 공동수거장에 갖다 놓을게요', 151],
  ['24평 철거 폐기물은 처리업체를 따로 불렀어요', 151],
  ['24평 철거 폐기물은 저희 창고에 쌓아둘게요', 151],
  ['24평 철거 폐기물은 따로 처리했어요', 151],
  ['24평 철거 폐기물은 동네 어르신이 가져가신대요', 151],
  ['24평 철거 폐기물은 저희가 갖다 버릴게요', 151],
  // 폐기물 어간 변형 — 장소·완료·불러놓다
  ['24평 철거 폐기물은 마당에 쌓아놓을게요', 151],
  ['24평 철거 쓰레기는 옥상에 보관해둘게요', 151],
  ['24평 철거 잔재는 주차장에 갖다 둘게요', 151],
  ['24평 철거 폐기물은 이미 치웠어요', 151],
  ['24평 철거 폐기물은 업체 불러놨어요', 151],
  ['24평 철거 폐기물은 실어갈게요', 151],
  ['24평 철거 피아노는 실어갈게요', 243], // 미지 품목 이동도 뒤집지 않는다
];
for (const [text, price] of probeAccurate) {
  const { calc, gate } = intake(text);
  ok(`정확반영 ${text}`, calc.clientPrice === price, `${calc.clientPrice}!=${price}`);
  ok(`정확반영 열림 ${text}`, gate.ok, gate.missing.join(' / '));
}

// ── 프로브 B: 전체범위 품목 유지는 전체 가격 + 확인 게이트로 닫히는 경우 (12종) ──
const probeBlocked = [
  ['24평 철거 창호는 교체 대상이 아니에요', 243], // r21 열린 오독 (432만)
  ['24평 철거 싱크대는 남겨둘 거예요', 243], // r21 무반영
  ['24평 철거 가벽은 철거하면 안 돼요', 243], // r21 무반영
  ['24평 철거 간판은 안 떼셔도 돼요', 243], // r21 보조 (36만 뒤집힘)
  ['24평 철거 신발장은 그냥 두셔도 돼요', 243], // r21 보조 (20만 뒤집힘)
  ['24평 철거 도배는 남겨 주세요', 243],
  ['24평 철거 장판은 그대로 두세요', 243],
  ['24평 철거 붙박이장은 살려둘게요', 243],
  ['24평 철거 욕실은 유지할게요', 243],
  ['24평 철거 천장은 손대지 마세요', 243],
  ['24평 철거 싱크대는 교체 안 해요', 243],
  ['24평 철거 가벽은 존치할게요', 243],
];
for (const [text, price] of probeBlocked) {
  const { calc, gate } = intake(text);
  ok(`차단 가격 ${text}`, calc.clientPrice === price, `${calc.clientPrice}!=${price}`);
  ok(`차단 게이트 ${text}`, !gate.ok);
}
{
  const neg = negatedPartialItems(
    '에어컨은 챙겨갈게요 간판은 안 떼셔도 돼요 신발장은 그냥 두셔도 돼요 싱크대는 남겨둘 거예요 가벽은 철거하면 안 돼요 창호는 교체 대상이 아니에요',
    [{ id: 'aircon' }, { id: 'sign' }, { id: 'shoecabinet' }, { id: 'sink' }, { id: 'partition' }, { id: 'window' }],
  );
  ok('어간 부류 동시검사 단위',
    ['aircon', 'sign', 'shoecabinet', 'sink', 'partition', 'window'].every((id) => neg.negated.includes(id)) && !neg.conflict.length,
    JSON.stringify(neg));
}

// ── 프로브 C: 정상 문장 과차단 0 (25종, 전부 열려야 한다) ──
const probeNormal = [
  '24평 철거 해주세요',
  '24평 철거 폐기물 처리 포함이에요',
  '24평 도배 장판 해주세요',
  '다음에 이사 가요 24평 도배 장판', // 일정·이사는 유지 신호 아님
  '잔금은 나중에 드릴게요 24평 철거', // 돈 문장은 유지 신호 아님
  '24평 도배 장판 부가세 별도',
  '24평 철거 에어컨도 철거해주세요',
  '24평 철거 싱크대도 같이 철거해주세요',
  '24평 철거 폐기물도 처리해주세요',
  '인력 2명 하루 부탁해요',
  '24평 도배만 해주세요',
  '24평 장판만 깔아주세요',
  '싱크대 3.5m 교체해주세요',
  '창호 8짝 교체해주세요',
  '붙박이장 1개 철거해주세요',
  '24평 철거 다음 주 월요일 가능해요?',
  '24평 철거 견적 먼저 받고 싶어요',
  '32평 아파트 전체 철거',
  '15평 상가 원상복구 설비까지 원래대로',
  '24평 철거 카드 결제 되나요?',
  '24평 철거 현금으로 드릴게요',
  '24평 철거 일정은 다음 달이에요',
  '24평 철거 연락은 문자로 주세요',
  '24평 철거 계약금 먼저 드릴게요',
  '24평 도배 장판 새로 깔고 싶어요',
];
let normalOpen = 0;
for (const text of probeNormal) {
  const { gate } = intake(text);
  if (gate.ok) normalOpen += 1;
  ok(`정상 열림 ${text}`, gate.ok, gate.missing.join(' / '));
}

// ── 유사사례 P2 정제 ──
const simOf = (text) => {
  const { c, calc } = intake(text);
  return similarCases(c, calc, []);
};
{
  const sim = simOf('24평 도배만 해주세요');
  ok('도배만 334만 카드 제외 (금액 배율 상한)', !sim.items.some((i) => i.id === 'X2-F01'),
    sim.items.map((i) => i.id).join(','));
  ok('도배만 실사례 유지', sim.items.some((i) => i.tier === 'detail')); // 라운드64 extra7 도배 케이스가 상위를 차지해 특정 ID 고정 해제
}
{
  const sim = simOf('24평 장판만 깔아주세요');
  // 라운드34 extra4 마루·바닥 실사례가 들어와 장판만 실사례가 1건 붙는다
  ok('장판만 0건 해소 (시세 참고 분리 표시)', sim.items.length >= 1
    && sim.items.every((i) => i.tier === 'curated' || i.tier === 'detail')
    && (sim.summary.includes('시세 참고') || sim.summary.includes('실사례')), sim.summary);
}
{
  const sim = simOf('인력 2명 하루');
  ok('인력 하루에 3일 카드 제외', !sim.items.some((i) => i.id === 'L-02'),
    sim.items.map((i) => i.id).join(','));
  ok('인력 규모 라벨에 기간 표시', sim.items.every((i) => /명 · \d+일/.test(i.sizeLabel)),
    sim.items.map((i) => i.sizeLabel).join(','));
}
{
  const sim = simOf('싱크대 3.5m 교체해주세요');
  ok('주방 1순위는 길이 기록 사례', sim.items[0] && sim.items[0].id !== 'X2-F18',
    sim.items.map((i) => i.id).join(','));
}
{
  const sim = simOf('창호 8짝 교체해주세요');
  ok('창호 짝수 요약 합산 거부', !/800~1200만/.test(sim.summary) && sim.summary.includes('한데 모으지'),
    sim.summary);
}
{
  const sim = simOf('붙박이장 1개 철거해주세요');
  ok('붙박이장 60평 80만 카드 제외', !sim.items.some((i) => i.low >= 80),
    sim.items.map((i) => `${i.id}:${i.low}`).join(','));
}

// ── 케이스 풀 493건 ──
{
  ok('풀 508건 재생성(라운드26 갱신)(라운드25 갱신) (라운드24 갱신)', POOL_META.collected === 656 && POOL_META.embedded === 455
    && POOL_META.detail === 264 && POOL_META.nodetail === 191 && POOL_ROWS.length === 455,
  JSON.stringify(POOL_META));
  ok('r22 신규 케이스 임베딩 4건 (평수·총액 있는 B등급)',
    ['R22-001', 'R22-002', 'R22-003', 'R22-005'].every((id) => POOL_ROWS.some((r) => r[0] === id)));
  ok('r22 평수없음 제외', !POOL_ROWS.some((r) => ['R22-006', 'R22-007', 'R22-008'].includes(r[0])));
  ok('풀 개인정보·URL 없음', POOL_ROWS.every((r) => !/https?:|01[016789][-\s]?\d{3,4}/.test(JSON.stringify(r))));
  const full = simOf('24평 철거 해주세요');
  ok('근거 문구 508·315', full.basis.includes('수집 656건') && full.basis.includes('455건')
    && full.basis.includes('시세 참고 44건'), full.basis);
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
console.log(`round22 프로브 신규 문구 ${probeTotal}종 (정확반영 ${probeAccurate.length} · 차단 ${probeBlocked.length} · 정상 ${probeNormal.length}, 정상 열림 ${normalOpen}/${probeNormal.length})`);
if (errors.length) {
  console.error(`round22 실패 ${errors.length}/${count}\n` + errors.join('\n'));
  process.exit(1);
}
console.log(`round22 통과 ${count}건`);
