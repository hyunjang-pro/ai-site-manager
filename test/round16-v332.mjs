// 라운드16 회귀: crossreview-r15 P1 2묶음 + P2.
// P1-1 유지·부정 구어 동의어(놔두세요·건들지·손 안 대고·깨지 마세요·보존·잔재·
// 안 치워도 돼요·부담돼서 합지) 정확반영 또는 기본차단, 보일러·유리문 universe 빈틈.
// P1-2 빈집 구조트리거 오독(853만) → 실내 기준 243만 + 확인 게이트(공실과 일관).
// P2 오분류 완화·내부어(차익/남겨먹기/떼먹기)·오염가격 표시 상한·경계값 경고
// 동시표시·줄편집 극단 게이트. 신규 문구 75종(정확반영 18·차단 31·정상 26).
import fs from 'node:fs';
import path from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { resolvePlace } from '../src/lib/place.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate, estimateSms } from '../src/lib/docs.js';
import { clientDocForbidden, copyGateForText } from '../src/lib/copyGuard.js';

const errors = [];
let count = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };
const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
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
const mk = (trade, patch = {}) => { const c = composeCase({ trade, patch }); c.calibrationVersion = 3; return c; };

// ── 프로브 A: 정확반영되어 열리는 경우 [문구, 기대가격] ──
const probeAccurate = [
  ['24평 도배만 하고 장판은 놔두세요', 105], // r15 P1
  ['24평 장판만 깔고 도배는 건들지 마세요', 114], // r15 P1
  ['24평 철거 잔재는 직접 치울게요', 151], // r15 P1
  ['24평 철거 폐기물은 안 치워도 돼요', 151], // r15 P1
  ['24평 도배 실크는 부담돼서 합지로 해주세요', 105], // r15 P1
  ['24평 철거 쓰레기는 저희가 버릴게요', 151], // r15 P2 오분류
  ['24평 도배만 해주세요 장판은 그냥 두세요', 105],
  ['24평 장판만 깔아주세요 도배는 손 안 대고요', 114],
  ['24평 철거 폐기물은 안 버려도 돼요', 151],
  ['24평 철거 잔재는 알아서 치울게요', 151],
  ['24평 도배 합지로 해주세요 실크는 비싸서요', 105],
  ['24평 도배만 해주세요 장판은 다음번에 할게요', 105],
  ['24평 철거 폐기물은 저희가 알아서 버릴게요', 151],
  ['24평 도배만 해주세요 장판은 안 건드려도 돼요', 105],
  ['욕실 1칸 리모델링 수납장은 재사용', 389], // r15 P2 오분류 → 욕실 공종
  ['24평 철거 쓰레기는 안 치워도 돼요', 151],
  ['24평 도배 실크는 가격이 부담돼서 합지로 해주세요', 105],
  ['24평 도배만 해주세요 장판은 보류할게요', 105],
];
for (const [text, price] of probeAccurate) {
  const { calc, gate } = intake(text);
  ok(`정확반영 ${text}`, calc.clientPrice === price, `${calc.clientPrice}!=${price}`);
  ok(`정확반영 열림 ${text}`, gate.ok, gate.missing.join(' / '));
}
ok('수납장 재사용 공종', intake('욕실 1칸 리모델링 수납장은 재사용').r.trade === 'bathroom');
ok('쓰레기 직접처리 공종', intake('24평 철거 쓰레기는 저희가 버릴게요').r.trade === 'demolition');
ok('잔재 직접처리 문자 폐기물 없음', !estimateSms(intake('24평 철거 잔재는 직접 치울게요').c, intake('24평 철거 잔재는 직접 치울게요').calc).includes('폐기물 내보내기'));

// ── 프로브 B: 정확반영 불가 → scopeCheck+needsCheck+docGate 차단 ──
const probeBlocked = [
  '24평 철거 간판 손 안 대고 해주세요', // r15 P1 뒤집힘(36만) 차단
  '24평 철거 에어컨 실외기는 놔두세요', // r15 P1 뒤집힘(24만) 차단
  '24평 철거 보일러는 놔두세요', // r15 P1 universe 빈틈
  '24평 철거 보일러는 그대로 두고', // r15 P1
  '24평 철거 유리문은 깨지 마세요', // r15 P1 universe 빈틈
  '24평 철거 유리문은 건드리지 마세요', // r15 P1
  '24평 철거 대리석은 보존해주세요', // r15 P1
  '빈집입니다 24평 철거 해주세요', // r15 P1-2 (853만 오독)
  '24평 철거 덕트는 놔두세요',
  '24평 철거 스프링클러는 건들지 마세요',
  '24평 철거 방화문은 그대로 두고',
  '24평 철거 난간은 손 안 대고 해주세요',
  '24평 철거 환풍기는 놔두세요',
  '주방 싱크대 3.2m 교체 쿡탑은 재사용',
  '주방 싱크대 3.2m 교체 인덕션은 그대로 두고',
  '24평 철거 걸레받이는 놔두세요',
  '24평 철거 전광판은 보존해주세요',
  '24평 도배 장판 침실은 놔두세요',
  '24평 도배 아트월은 지켜주세요',
  '24평 도배 장판 천장은 건들지 마세요',
  '싱크대 3.2m 교체하는데 수전은 기존 거 써주세요', // r15 P2 오분류 → 주방+확인질문
  '24평 철거 보일러는 안 건드려도 돼요',
  '24평 철거 유리문은 손 안 대고 해주세요',
  '24평 철거 대리석은 깨지 마세요',
  '24평 철거 간판은 그냥 두세요',
  '24평 철거 실외기는 건들지 마세요',
  '창호 20짝 교체 유리문은 깨지 마세요', // 범위 질문 + 규모 경고 동시
  '24평 철거 손 안 대고 해주세요',
  '24평 도배 장판 드레스룸은 놔두세요',
  '24평 철거 팬트리는 보존해주세요',
];
for (const text of probeBlocked) {
  const { r, gate } = intake(text);
  ok(`차단 게이트 ${text}`, !gate.ok);
  ok(`차단 needsCheck ${text}`, r.patch.needsCheck === true);
  ok(`차단 확인질문 ${text}`, !!r.patch.scopeCheck?.question, 'scopeCheck 없음');
}
ok('수전 재사용 공종 주방', intake('싱크대 3.2m 교체하는데 수전은 기존 거 써주세요').r.trade === 'kitchen');
ok('수전 확인질문 방향', intake('싱크대 3.2m 교체하는데 수전은 기존 거 써주세요').r.patch.scopeCheck.question.includes('수전'));
// 집기만 치워주세요 — 폐기물 공종 + 양 확인 방향 안내 (규모 미정 게이트 유지)
{
  const { r, gate } = intake('집기만 치워주세요');
  ok('집기 공종 폐기물', r.trade === 'waste');
  ok('집기 게이트 차단(양 미정)', !gate.ok);
  ok('집기 안내 방향', r.hints.some((h) => h.includes('집기 양')), r.hints.join(' / '));
}
// 빈집: 실내 기준 가격 + 확인 후 열림, 공실과 같은 가격
{
  const empty = intake('빈집입니다 24평 철거 해주세요');
  const vacant = intake('공실입니다 24평 철거 해주세요');
  ok('빈집 실내 기준 가격', empty.calc.clientPrice === 243, `${empty.calc.clientPrice}`);
  ok('빈집=공실 가격 일관', empty.calc.clientPrice === vacant.calc.clientPrice);
  ok('빈집 확인 전 차단', !empty.gate.ok && vacant.gate.ok);
  empty.c.scopeCheck = null;
  ok('빈집 확인 후 열림', docGate(empty.c, empty.calc, 'quote').ok);
}

// ── 프로브 C: 정상 문장 과차단 최소화 (전부 열려야 한다) ──
const probeNormal = [
  '공실입니다 24평 철거 해주세요', '빈집 24평 실내 철거 해주세요', '구옥 24평 철거 해주세요',
  '24평 도배 장판 에어컨은 그대로 두고', '24평 철거 냉장고는 그대로 두고', '24평 도배 장판 커튼은 그대로 두고',
  '24평 도배 장판 창문은 열어 두세요', '다음 주 월요일 24평 도배 장판', '잔금은 나중에 드릴게요 24평 도배',
  '24평 도배 장판 부가세 별도', '24평 철거 폐기물 포함입니다', '실외기만 철거해주세요', '간판만 철거 24평',
  '24평 실크 도배', '24평 합지 도배', '24평 장판만', '욕실 1칸 타일만 교체 도기는 그대로',
  '주방 상판만 교체 3.2m 싱크대는 그대로 두고', '24평 철거 가구 빼고 해주세요', '엘베 없이 5층 24평 철거',
  '주말에만 가능해요 24평 도배', '현금으로만 결제해요 24평 철거', '24평 도배 장판 몰딩은 그대로 두고',
  '인력 3명 이틀', '24평 도배 장판', '24평 철거',
];
let normalOpen = 0;
for (const text of probeNormal) {
  const { gate } = intake(text);
  if (gate.ok) normalOpen += 1;
  ok(`정상 열림 ${text}`, gate.ok, gate.missing.join(' / '));
}
ok('구옥 구조 가격 유지', intake('구옥 24평 철거 해주세요').calc.clientPrice === 853);

// ── P2-1 내부어 잔여: 차익·남겨먹기·떼먹기 ──
ok('차익 차단', clientDocForbidden('차익 30만').length >= 1);
ok('남겨먹기 차단', !copyGateForText('남겨먹기').ok);
ok('떼먹기 차단', !copyGateForText('떼 먹기').ok);
ok('빼먹기 차단', clientDocForbidden('빼먹은 금액').length >= 1);
ok('정상 문구 통과', copyGateForText('폐기물 내보내기까지 포함했습니다').ok);

// ── P2-2 오염 가격 표시 상한 (계산값·게이트는 그대로) ──
{
  const dirty = sanitizeStoredCase({ ...mk('demolition', { sizeValue: '24', sizeUnit: '평', placeAnswer: 'residential' }),
    extraLines: Array.from({ length: 50 }, (_, i) => ({ id: `x${i}`, name: '추가', amount: 1e308, clientDelta: 1e308, agreed: true })),
    surveyAmounts: { a: 1000000, b: 1000000, c: 1000000 } });
  const calc = computeEstimate(dirty);
  // 라운드531: 합의 추가 원가는 가격 산출에서 빠져 합의금(상한 1억)만 더해진다 — 옛 이중 반영 기대값 갱신.
  ok('오염 계산값 유지', calc.clientPrice > 10000, `${calc.clientPrice}`);
  ok('오염 표시 상한', calc.priceOverBand && calc.displayClientPrice === calc.priceDisplayCap && calc.displayClientPrice < calc.clientPrice,
    `${calc.displayClientPrice}/${calc.priceDisplayCap}`);
  ok('오염 게이트 차단 유지', !docGate(dirty, calc, 'quote').ok);
  const legit = mk('demolition', { sizeValue: '24', sizeUnit: '평', placeAnswer: 'residential' });
  const legitCalc = computeEstimate(legit);
  ok('정상 표시 상한 미적용', !legitCalc.priceOverBand && legitCalc.displayClientPrice === legitCalc.clientPrice);
  ok('화면 표시 상한 사용', read('src/components/tabs/EstimateTab.jsx').includes('displayClientPrice'));
}

// ── P2-3 경계값 경고가 범위 질문 뒤에 숨지 않는다 ──
{
  const { r } = intake('창호 20짝 교체 유리문은 깨지 마세요');
  ok('범위+규모 동시', !!r.patch.scopeCheck?.question && !!r.patch.scaleWarning,
    `${r.patch.scopeCheck?.question} / ${r.patch.scaleWarning}`);
  const tab = read('src/components/tabs/EstimateTab.jsx');
  ok('규모 경고 숨김 조건 제거', !tab.includes('c.scaleWarning && !c.scopeCheck'));
  ok('규모 경고 개수 포함', tab.includes('(c.scaleWarning ? 1 : 0)'));
  // 경계값만 있으면 여전히 경고+열림 (차단 아님)
  const boundary = intake('창호 20짝 교체');
  ok('경계값 경고 유지', !!boundary.r.patch.scaleWarning && boundary.gate.ok);
}

// ── P2-4 줄 편집 극단 게이트 (검토 결론: 극단만 차단, 큰 폭은 경고) ──
{
  const edit = (amt) => { const c = mk('demolition', { sizeValue: '24', sizeUnit: '평', placeAnswer: 'residential', lineEdits: { labor: { amount: amt } } }); return { c, calc: computeEstimate(c) }; };
  const tiny = edit(1);
  ok('극소 편집 경고', tiny.calc.lineEditSevereWarnings.length >= 1, tiny.calc.lineEditWarnings.join(' '));
  ok('극소 편집 게이트 차단', !docGate(tiny.c, tiny.calc, 'quote').ok);
  const huge = edit(2000);
  ok('극대 편집 게이트 차단', !docGate(huge.c, huge.calc, 'quote').ok);
  const big = edit(500);
  ok('큰폭 편집 경고 유지', big.calc.lineEditWarnings.length >= 1 && big.calc.lineEditSevereWarnings.length === 0);
  ok('큰폭 편집은 경고만(게이트 열림)', docGate(big.c, big.calc, 'quote').ok);
  const small = edit(90);
  ok('작은 편집 게이트 열림', docGate(small.c, small.calc, 'quote').ok);
}

const probeTotal = probeAccurate.length + probeBlocked.length + 1 + probeNormal.length;
console.log(`round16 프로브 신규 문구 ${probeTotal}종 (정확반영 ${probeAccurate.length} · 차단 ${probeBlocked.length + 1} · 정상 ${probeNormal.length}, 정상 열림 ${normalOpen}/${probeNormal.length})`);
if (errors.length) {
  console.error(`round16 실패 ${errors.length}/${count}\n` + errors.join('\n'));
  process.exit(1);
}
console.log(`round16 통과 ${count}건`);
