// 라운드21 회귀: crossreview-r20 구조 규칙 권고.
//  1) 연기: 'X만' 한정 뒤 미래형 절/생활사건이면 명사 목록 없이 연기 감지 또는 확인게이트.
//     폐기물: 폐기물 주어+처리/이동 동사=직접처리 구조. 부분품목+이동·제외 동사=유지 구조.
//     열린 오독 15건(연기7·폐기물5·뒤집힘3)+무반영2 해소, 정상 과차단 프로브.
//  2) 유사사례 P2: 등기구 옆 넓은사례, 머리라벨, 욕조 0건 요약, 도배만 혼입, 인력 명 표시.
//     케이스 풀 493건(r20·r21 포함 재생성, 임베딩 301건).
//  3) 초기청크: 설정·새 현장 모달 지연로딩, 청크 경고 숨김 설정 제거.
// 가격정책 계수(원복 축소·저가 할인·지역계수)는 적용하지 않았다.
import { readFileSync } from 'node:fs';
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

// ── 프로브 A: 구조로 정확반영되어 열리는 경우 (30종) ──
const probeAccurate = [
  // 연기 — r20 열린 오독 7건 (생활사건 명사가 무엇이든 'X만' 뒤 미래형 절)
  ['24평 장판만 깔고 도배는 세입자 나가고 할게요', 114],
  ['24평 도배만 하고 장판은 적금 만기 되면 할게요', 105],
  ['24평 장판만 깔고 도배는 성과급 나오면 할게요', 114],
  ['24평 도배만 하고 장판은 대출 나오면 할게요', 105],
  ['24평 장판만 깔고 도배는 큰애 졸업하고 할게요', 114],
  ['24평 도배만 하고 장판은 휴가 다녀와서 할게요', 105],
  ['24평 장판만 깔고 도배는 김장 끝나고 할게요', 114],
  // 연기 — 목록에 없는 새 생활사건
  ['24평 도배만 하고 장판은 아이 입학하고 할게요', 105],
  ['24평 장판만 깔고 도배는 전세금 들어오면 할게요', 114],
  ['24평 도배만 하고 장판은 장마 지나면 할게요', 105],
  ['24평 장판만 깔고 도배는 수확 끝나고 할게요', 114],
  ['24평 도배만 하고 장판은 월세 계약 끝나면 할게요', 105],
  // 폐기물 직접처리 — r20 열린 오독 5건 (주체·수단이 무엇이든 처리/이동 동사)
  ['24평 철거 폐기물은 사촌 트럭으로 치울게요', 151],
  ['24평 철거 폐기물은 고물상에서 가져가기로 했어요', 151],
  ['24평 철거 쓰레기는 대형폐기물 신고해서 버릴게요', 151],
  ['24평 철거 폐기물은 저희 창고로 옮길게요', 151],
  ['24평 철거 폐기물은 다른 업체랑 계약했어요', 151],
  // 폐기물 직접처리 — 새 주체·동사
  ['24평 철거 폐기물은 동생 차로 나를게요', 151],
  ['24평 철거 폐기물은 고물상에 넘길게요', 151],
  ['24평 철거 잔재는 이웃이 가져가기로 했어요', 151],
  ['24평 철거 폐기물은 창고에 보관할게요', 151],
  ['24평 철거 폐기물은 다른 업체에 맡겼어요', 151],
  // 이동·부속품 유지 — 가져가겠다는 품목만 우리 일로 뒤집히지 않는다
  ['24평 철거 에어컨은 옮겨갈 거예요', 243],
  ['24평 철거 냉장고는 가져갈게요', 243],
  ['24평 철거 세탁기는 옮길게요', 243],
  ['24평 철거 커튼은 가져갈게요', 243],
  ['24평 철거 후드는 가져갈게요', 243],
  ['24평 철거 에어컨은 새집으로 가져갈 거예요', 243],
  ['24평 철거 건조기는 들고 갈게요', 243],
  ['24평 도배 장판 냉장고는 가져갈게요', 215],
];
// 라운드24 전환: 전언형 폐기물 자기처리는 확인게이트가 아니라 폐기물 제외 정확반영
probeAccurate.push(
  ['24평 철거 폐기물은 동생이 처리한대요', 151],
  ['24평 철거 폐기물은 고물상에서 가져간대요', 151],
  ['24평 철거 쓰레기는 이웃이 치워준대요', 151],
  ['24평 철거 잔재는 아는 분이 실어간대요', 151],
);
for (const [text, price] of probeAccurate) {
  const { calc, gate } = intake(text);
  ok(`정확반영 ${text}`, calc.clientPrice === price, `${calc.clientPrice}!=${price}`);
  ok(`정확반영 열림 ${text}`, gate.ok, gate.missing.join(' / '));
}

// ── 프로브 B: 뒤집힘 없이 전체 기준 가격 + 확인 질문으로 닫히는 경우 (25종) ──
const probeBlocked = [
  // 부분품목 이동·제외·존치·남겨야 — r20 뒤집힘 2건 + 무반영 2건 포함
  ['24평 철거 간판은 철거 대상에서 제외해주세요', 243],
  ['24평 철거 신발장은 가져갈게요', 243],
  ['24평 철거 샤워부스는 존치해주세요', 243],
  ['24평 철거 가벽은 남겨야 해요', 243],
  ['24평 철거 싱크대는 가져갈게요', 243],
  ['24평 철거 붙박이장은 옮길게요', 243],
  ['24평 철거 중문은 제외해주세요', 243],
  ['24평 철거 욕조는 가져갈게요', 243],
  ['24평 철거 선반은 가져갈게요', 243],
  ['24평 철거 창호는 대상에서 제외해주세요', 243],
  // 연기인데 '해 주세요'형 — 나중에 따로 하는지 확인게이트
  ['24평 장판만 깔고 도배는 세입자 나가면 해주세요', 215],
  ['24평 도배만 하고 장판은 적금 만기 되면 해주세요', 215],
  ['24평 장판만 깔고 도배는 김장 끝나고 해주세요', 215],
  ['24평 도배만 하고 장판은 휴가 다녀와서 해주세요', 215],
  ['24평 장판만 깔고 도배는 큰애 졸업하고 해주세요', 215],
  // 폐기물 직접처리인데 동사 불명 '알아서 한대요'형만 확인게이트
  // (처리한대요·가져간대요·치워준대요·실어간대요는 라운드24에서 정확반영 151만으로 전환)
  ['24평 철거 폐기물은 사촌이 알아서 한대요', 243],
  // 조사 없는 맨몸 유지 형태
  ['24평 철거 신발장 가져갈게요', 243],
  ['24평 철거 간판 제외해주세요', 243],
  ['24평 철거 샤워부스 존치해주세요', 243],
  ['24평 철거 가벽 남겨야 해요', 243],
  ['24평 철거 싱크대 가져갈게요', 243],
];
for (const [text, price] of probeBlocked) {
  const { r, calc, gate } = intake(text);
  ok(`차단 가격 ${text}`, calc.clientPrice === price, `${calc.clientPrice}!=${price}`);
  ok(`차단 게이트 ${text}`, !gate.ok);
  ok(`차단 needsCheck ${text}`, r.patch.needsCheck === true);
  ok(`차단 확인질문 ${text}`, !!r.patch.scopeCheck?.question, 'scopeCheck 없음');
}
{
  const neg = negatedPartialItems(
    '에어컨은 옮겨갈 거예요 간판은 철거 대상에서 제외해주세요 신발장은 가져갈게요',
    [{ id: 'aircon' }, { id: 'sign' }, { id: 'shoecabinet' }],
  );
  ok('이동·제외 동시검사 단위',
    ['aircon', 'sign', 'shoecabinet'].every((id) => neg.negated.includes(id)) && !neg.conflict.length,
    JSON.stringify(neg));
}

// ── 프로브 C: 정상 문장 과차단 최소화 (25종, 전부 열려야 한다) ──
const probeNormal = [
  '24평 도배 장판 해주세요',
  '다음 주에 24평 도배 장판 해주세요', // 일정은 연기 아님
  '세입자 나가면 24평 도배 장판 해주세요',
  '휴가 다녀와서 24평 철거 해주세요',
  '김장 끝나고 24평 도배 해주세요',
  '24평 철거 폐기물 포함입니다',
  '24평 철거 폐기물은 포함해서 처리해주세요',
  '24평 철거 폐기물은 치워주세요', // 우리에게 맡기는 요청은 직접처리 아님
  '폐기물 2톤 실어 가주세요',
  '폐기물 3톤 수거해주세요',
  '간판 2개 철거해주세요',
  '신발장 1개 철거해주세요',
  '에어컨 1대 철거해주세요',
  '욕조 1개 철거해주세요',
  '싱크대 철거해주세요',
  '24평 도배만 해주세요',
  '24평 장판만 깔아주세요',
  '도배는 실크로 해주세요 24평 장판도 같이 해주세요',
  '24평 철거 해주세요',
  '18평 빌라 전체 철거',
  '인력 3명 하루',
  '창호 6짝 교체해주세요',
  '싱크대 2.5m 교체해주세요',
  '32평 합지 도배 장판',
  '12평 사무실 원상복구 설비까지 원래대로',
];
let normalOpen = 0;
for (const text of probeNormal) {
  const { gate } = intake(text);
  if (gate.ok) normalOpen += 1;
  ok(`정상 열림 ${text}`, gate.ok, gate.missing.join(' / '));
}

// ── 유사사례 P2 + 풀 493건 ──
const simOf = (text) => {
  const { c, calc } = intake(text);
  return similarCases(c, calc, []);
};
{
  ok('풀 493건 재생성', POOL_META.collected === 679 && POOL_META.embedded === 477
    && POOL_META.detail === 287 && POOL_META.nodetail === 190 && POOL_ROWS.length === 477,
  JSON.stringify(POOL_META));
  ok('r21 신규 케이스 임베딩 4건 (평수·총액 있는 B등급)',
    ['R21-004', 'R21-005', 'R21-006', 'R21-007'].every((id) => POOL_ROWS.some((r) => r[0] === id)));
  ok('r21 폐기물·평수없음 제외', !POOL_ROWS.some((r) => ['R21-001', 'R21-002', 'R21-003', 'R21-008'].includes(r[0])));
  ok('풀 개인정보·URL 없음', POOL_ROWS.every((r) => !/https?:|01[016789][-\s]?\d{3,4}/.test(JSON.stringify(r))));

  const light = simOf('등기구 8개 철거');
  ok('등기구 옆 넓은사례 제외 (바닥·조명 120만·간판·조명 100만 없음)',
    light.items.length >= 1 && light.items.every((i) => i.low <= 40),
    light.items.map((i) => `${i.id}:${i.low}`).join(','));
  const sign = simOf('간판 2개 철거');
  ok('간판 옆 넓은사례 제외 (파티션+간판 140만 등 없음)',
    sign.items.length >= 1 && sign.items.every((i) => i.low <= 60),
    sign.items.map((i) => `${i.id}:${i.low}`).join(','));

  const tub = simOf('욕조 1개 철거');
  ok('욕조 0건 머리라벨', tub.headingLabel === '비슷한 사례 없음 (실사례 0건)', tub.headingLabel);
  ok('욕조 0건 요약 정직', tub.items.length === 0 && tub.summary.includes('실사례도 시세 참고도 아직 없어요')
    && !tub.summary.includes('보통 시세 범위로 대신'), tub.summary);

  const overlay = simOf('욕실 1칸 덧방 리모델링');
  ok('시세 참고만 머리라벨', overlay.headingLabel.startsWith('시세 참고 보기') && overlay.headingLabel.includes('실사례 없음'),
    overlay.headingLabel);
  ok('시세 참고만 요약', overlay.summary.includes('실사례는 아직 없어요') && overlay.summary.includes('실제 사례 금액이 아닙니다'),
    overlay.summary);

  const only = simOf('24평 도배만 해주세요');
  ok('도배만 혼입 없음 (범위미기록 시세 참고 제외)',
    only.items.length >= 1 && only.items.every((i) => i.scopeLabel === '도배만'),
    only.items.map((i) => `${i.id}:${i.scopeLabel}`).join(','));
  const floorOnly = simOf('24평 장판만 깔아주세요');
  ok('장판만 혼입 없음', floorOnly.items.every((i) => i.scopeLabel === '장판만'),
    floorOnly.items.map((i) => `${i.id}:${i.scopeLabel}`).join(','));

  const labor = simOf('인력 2명 하루');
  // 라운드23: 인원수 불일치 카드는 붙이지 않으므로 0건이 정직한 결과다
  ok('인력 명 표시 (평 둔갑 없음)', labor.size === '2명'
    && labor.items.every((i) => i.sizeLabel.includes('명')),
  `${labor.size} ${labor.items.map((i) => i.sizeLabel).join(',')}`);

  const full = simOf('24평 철거');
  ok('근거 문구 486·297', full.basis.includes('수집 679건') && full.basis.includes('477건')
    && full.basis.includes('비교하면 안 됩니다'), full.basis);
}

// ── 번들: 설정·새 현장 모달 지연로딩 + 경고 숨김 제거 ──
{
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
  ok('SettingsModal 지연로딩', app.includes("lazy(() => import('./components/SettingsModal.jsx'))"));
  ok('NewCaseModal 지연로딩', app.includes("lazy(() => import('./components/NewCaseModal.jsx'))"));
  ok('Workspace 지연로딩 유지', app.includes("lazy(() => import('./components/Workspace.jsx'))"));
  ok('모달 정적 import 없음', !/^import (SettingsModal|NewCaseModal) from/m.test(app));
  const vite = readFileSync(new URL('../vite.config.js', import.meta.url), 'utf8');
  ok('청크 경고 숨김 설정 제거', !/chunkSizeWarningLimit\s*:/.test(vite));
  const estimate = readFileSync(new URL('../src/components/tabs/EstimateTab.jsx', import.meta.url), 'utf8');
  ok('머리라벨 동적 표시', estimate.includes('ref.headingLabel'));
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
console.log(`round21 프로브 신규 문구 ${probeTotal}종 (정확반영 ${probeAccurate.length} · 차단 ${probeBlocked.length} · 정상 ${probeNormal.length}, 정상 열림 ${normalOpen}/${probeNormal.length})`);
if (errors.length) {
  console.error(`round21 실패 ${errors.length}/${count}\n` + errors.join('\n'));
  process.exit(1);
}
console.log(`round21 통과 ${count}건`);
