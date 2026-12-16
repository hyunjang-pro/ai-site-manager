// 라운드15 회귀: crossreview-r14 P1 잔여 — 부정·부분·유지 신호가 있는데 표적 특정
// 실패/개념사전 밖 대상이면 기본 차단(scopeCheck+needsCheck+docGate), 가능하면 정확반영.
// 정상 문장 과차단 프로브로 균형을 고정한다. P2: 이윤/돈남기기 내부어, 규모 경계값
// 경고, 줄 0원 게이트 강화.
import fs from 'node:fs';
import path from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { resolvePlace } from '../src/lib/place.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate, estimateSms, clientScopeText } from '../src/lib/docs.js';
import { clientDocForbidden, copyGateForText } from '../src/lib/copyGuard.js';
import { analyzeScopeSignals, scaleBoundaryWarning, scaleSanityQuestion } from '../src/lib/scopeGuard.js';
import { finalSignal } from '../src/lib/budget.js';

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

// ── 프로브 A: 정확반영되어 열리는 경우 [문구, 기대가격] (r14 열린 오독 포함) ──
const probeAccurate = [
  ['24평 철거, 폐기물 반출은 제외입니다', 151], // r14 P1
  ['24평 철거 반출은 제외입니다', 151],
  ['24평 철거 폐기물 반출 제외', 151],
  ['24평 도배 장판 둘 중 도배만요', 105], // r14 P1
  ['24평 도배 장판 둘 중 장판만요', 114],
  ['도배 장판 중 도배만 24평', 105],
  ['24평 도배 장판 중에 장판만요', 114],
  ['욕실 1칸 방수는 안 하고 타일만 해주세요', 248], // r14 P1 (가격+문자)
  ['창문 2짝만 교체', 192], // r14 P2 과차단
  ['창문 2짝만 교체 나머지는 그대로', 192],
  ['샷시 2틀만 교체', 192],
  ['욕실 1칸 샤워기만 교체', 51], // r14 P2 부분품목
  ['욕실 1칸 수전만 교체', 51],
  ['24평 도배 베란다 확장은 안 해요', 105], // r14 P2
  ['24평 철거 폐기물은 저희 쪽에서 처리합니다', 151], // r14 P2 오분류
];
for (const [text, price] of probeAccurate) {
  const { calc, gate } = intake(text);
  ok(`정확반영 ${text}`, calc.clientPrice === price, `${calc.clientPrice}!=${price}`);
  ok(`정확반영 열림 ${text}`, gate.ok, gate.missing.join(' / '));
}
// 폐기물 반출 제외 문자에 '폐기물 내보내기 포함'이 없어야 한다
ok('반출 제외 문자', !estimateSms(intake('24평 철거, 폐기물 반출은 제외입니다').c, intake('24평 철거, 폐기물 반출은 제외입니다').calc).includes('폐기물 내보내기'));
// 방수 안 하고 타일만 문자에 방수 포함 표현이 없어야 한다
{
  const { c, calc } = intake('욕실 1칸 방수는 안 하고 타일만 해주세요');
  ok('타일만 범위 문자', clientScopeText(c, calc).includes('타일만') && !clientScopeText(c, calc).includes('방수'));
  ok('타일만 문자 방수 없음', !estimateSms(c, calc).includes('방수·타일'));
  const counter = intake('주방 상판만 교체 3.2m');
  ok('상판만 범위 문자', clientScopeText(counter.c, counter.calc).includes('상판만'));
  const shower = intake('욕실 1칸 샤워기만 교체');
  ok('샤워기만 범위 문자', clientScopeText(shower.c, shower.calc).includes('샤워기만'));
}

// ── 프로브 B: 정확반영 불가 → scopeCheck+needsCheck+docGate 차단 ──
const probeBlocked = [
  '거실 벽 한쪽만 도배 24평', // r14 P1
  '도배 24평 방 2개만', // r14 P1
  '도배 24평 방 두개만',
  '24평 장판 방 3개만',
  '24평 도배 장판 천장은 손대지 마세요', // r14 P1
  '주방 싱크대 3.2m 하부장은 그대로 상부장만 교체', // r14 P1
  '주방 싱크대 3.2m 상부장만 교체',
  '주방 싱크대 3.2m 하부장은 그대로',
  '24평 철거 간판은 남겨주세요', // r14 P1
  '24평 철거 화장실은 그대로 두고', // r14 P1
  '24평 철거 바닥은 살려주세요', // r14 P1
  '24평 철거 창문은 남겨주세요',
  '욕실 1칸 리모델링 샤워부스는 그대로 두고', // 사전 밖→개념 추가
  '욕실 1칸 리모델링 욕조는 남겨주세요',
  '욕실 1칸 리모델링 도기는 그대로 두고',
  '욕실 1칸 거울만 교체',
  '침실만 도배 24평', // 사전 밖 공간만
  '주방 싱크대 3.2m 선반만 교체',
  '주방 3.2m 아일랜드만 교체',
  '현관 신발장만 교체 24평',
  '24평 도배 장판 둘 중 하나만', // 선택 표적 특정 실패
  '24평 철거 나머지는 그대로 해주세요', // 제한 없는 나머지 유지
  '24평 도배 보양 없이 해주세요', // 사전 밖 대상 없이
  '24평 도배만 천장은 그대로 두고', // 제한 범위 안 부위 유지 모순
  '24평 전체 인테리어 주방은 그대로 두고',
  '24평 철거, 손대지 마세요', // 표적 없는 유지 신호
  '도배 24평 거실 한쪽 벽만',
  '24평 철거 폐기물값은 따로 계산해주세요', // 따로 계산 = 확인 필요
  '베란다 확장은 안 해요', // 할 공사 자체가 없음 — 안전하게 차단
  '폐기물은 저희 쪽에서 처리합니다', // 의뢰가 아님 — 폐기물 공종 오분류 금지
  '폐기물값은 따로 계산해주세요', // 의뢰가 아님 — 폐기물 공종 오분류 금지
];
for (const text of probeBlocked) {
  const { r, gate } = intake(text);
  ok(`차단 게이트 ${text}`, !gate.ok);
  ok(`차단 needsCheck ${text}`, r.patch.needsCheck === true);
}
// 핵심 사례는 확인 질문(scopeCheck)까지 붙어야 한다
for (const text of probeBlocked.slice(0, 27)) {
  const { r } = intake(text);
  ok(`차단 확인질문 ${text}`, !!r.patch.scopeCheck?.question, 'scopeCheck 없음');
}
// 폐기물 문구 오분류 수정 — 폐기물 공종 차량 가격으로 잡히지 않는다
ok('폐기물 직접처리 오분류 아님', intake('폐기물은 저희 쪽에서 처리합니다').r.trade !== 'waste');
ok('폐기물값 따로 오분류 아님', intake('폐기물값은 따로 계산해주세요').r.trade !== 'waste');
ok('폐기물값 따로 철거 맥락 공종', intake('24평 철거 폐기물값은 따로 계산해주세요').r.trade === 'demolition');
// 확인했어요(scopeCheck 해제) 후에는 열린다 — 기존 UI 경로 유지
{
  const { c, calc } = intake('24평 철거 간판은 남겨주세요');
  ok('확인 전 차단', !docGate(c, calc, 'quote').ok);
  c.scopeCheck = null;
  ok('확인 후 열림', docGate(c, calc, 'quote').ok);
}
// 방어선 단위: 처음 보는 대상도 신호+표적실패면 잡힌다
{
  const g = analyzeScopeSignals({ text: '24평 철거 전광판은 그대로 두고 해주세요', workText: '24평 철거', trade: 'demolition' });
  ok('사전 밖 유지 신호 감지', g.unresolved.length >= 1, JSON.stringify(g.unresolved));
  const g2 = analyzeScopeSignals({ text: '다음 주 월요일 24평 도배 장판 해주세요', workText: '다음 주 월요일 24평 도배 장판 해주세요', trade: 'wallpaper' });
  ok('일정 표현 무신호', g2.unresolved.length === 0);
}

// ── 프로브 C: 정상 문장 과차단 최소화 (전부 열려야 한다) ──
const probeNormal = [
  '다음 달에 24평 도배 장판 해주세요', '다음 주 월요일 24평 철거',
  '잔금은 공사 끝나고 나중에 드릴게요 24평 도배', '계약금은 다음에 드릴게요 24평 철거',
  '24평 철거 폐기물 포함입니다', '24평 도배 장판 부가세 포함',
  '창문 4짝 전부 교체', '욕실 2칸 전부 리모델링',
  '주말에만 가능해요 24평 도배', '현금으로만 결제해요 24평 철거',
  '오전만 가능해요 24평 도배 장판', '카드만 돼요 24평 도배',
  '일요일은 안 해요 24평 도배 장판', '주말은 안 해요 24평 철거',
  '24평 도배 장판 커튼은 그대로 두고', '24평 철거 냉장고는 그대로 두고',
  '주차 없이 24평 철거', '짐 없이 24평 도배 장판', '엘베 없이 5층 24평 철거',
  '24평 도배 장판 둘 다 해주세요', '욕실 1칸 타일만 교체 도기는 그대로',
  '주방 상판만 교체 3.2m 싱크대는 그대로 두고', '24평 마루는 그대로 두고 도배만',
  '욕실 2칸 중 1칸만 리모델링 나머지는 그대로',
  '24평 도배 장판 조명은 그대로 두고', '주방 3.2m 싱크대 교체 후드는 그대로',
  '24평 철거 가구 빼고 해주세요', '다음에 이사 가요 24평 도배 장판',
  '24평만 도배 장판 해주세요', '인력 2명 하루만', '문 3개 교체',
  '24평 도배 장판 에어컨은 그대로 두고', '24평 도배 장판 몰딩은 그대로 두고',
  '24평 도배 장판', '24평 철거', '욕실 1칸 리모델링',
];
let normalOpen = 0;
for (const text of probeNormal) {
  const { gate } = intake(text);
  if (gate.ok) normalOpen += 1;
  ok(`정상 열림 ${text}`, gate.ok, gate.missing.join(' / '));
}

// ── P2-1 내부어: 이윤·돈 남기기 ──
ok('이윤 차단', clientDocForbidden('이윤 확보분').length >= 1);
ok('이윤 띄어쓰기 차단', clientDocForbidden('이 윤 30만').length >= 1);
ok('돈 남기기 차단', clientDocForbidden('돈 남기기').length >= 1);
ok('돈남겨 차단', !copyGateForText('돈 남겨야 합니다').ok);
ok('정상 문구 통과', copyGateForText('폐기물 내보내기까지 포함했습니다').ok);

// ── P2-2 규모 경계값 경고 (차단 아님) ──
for (const text of ['창호 20짝 교체', '욕실 4칸 리모델링', '주방 싱크대 10m 교체', '타일 130㎡ 시공', '폐기물 25톤 처리']) {
  const { r, gate } = intake(text);
  ok(`경계값 경고 ${text}`, !!r.patch.scaleWarning, 'scaleWarning 없음');
  ok(`경계값 needsCheck ${text}`, r.patch.needsCheck === true);
  ok(`경계값 게이트 열림 ${text}`, gate.ok, gate.missing.join(' / '));
}
ok('경계값 단위 창호', !!scaleBoundaryWarning('window', '20', '짝'));
ok('정상 규모 경고 없음', !scaleBoundaryWarning('window', '3', '짝') && !scaleBoundaryWarning('bathroom', '2', '칸'));
ok('경계 위 차단 유지', !!scaleSanityQuestion('window', '21', '짝') && !!scaleSanityQuestion('bathroom', '5', '칸'));
ok('경계값 화면 경고', read('src/components/tabs/EstimateTab.jsx').includes('scaleWarning'));
// 정상 규모 문장에는 경고가 붙지 않는다
ok('정상 규모 무경고', !intake('창문 4짝 전부 교체').r.patch.scaleWarning && !intake('욕실 2칸 전부 리모델링').r.patch.scaleWarning);

// ── P2-3 줄 0원·음수 게이트 강화 ──
{
  const c = mk('demolition', { sizeValue: '24', sizeUnit: '평', placeAnswer: 'residential' });
  ok('편집 전 게이트 열림', docGate(c, computeEstimate(c), 'quote').ok);
  c.lineEdits = { labor: { amount: 0 } };
  const calc = computeEstimate(c);
  ok('0원 편집 경고', calc.lineEditWarnings.length >= 1);
  ok('0원 편집 게이트 차단', !docGate(c, calc, 'quote').ok);
  ok('0원 편집 견적서 차단', !docGate(c, calc, 'estimate').ok);
  ok('0원 편집 신호 노랑 이하', finalSignal(calc, c).level !== 'green');
  const cNeg = mk('demolition', { sizeValue: '24', sizeUnit: '평', placeAnswer: 'residential', lineEdits: { labor: { amount: -10 } } });
  ok('음수 편집 게이트 차단', !docGate(cNeg, computeEstimate(cNeg), 'quote').ok);
  const cBig = mk('demolition', { sizeValue: '24', sizeUnit: '평', placeAnswer: 'residential', lineEdits: { labor: { amount: 500 } } });
  const calcBig = computeEstimate(cBig);
  ok('큰폭 편집 경고 유지', calcBig.lineEditWarnings.length >= 1);
  ok('큰폭 편집은 경고만(게이트 열림)', docGate(cBig, calcBig, 'quote').ok);
  const cSmall = mk('demolition', { sizeValue: '24', sizeUnit: '평', placeAnswer: 'residential', lineEdits: { labor: { amount: 90 } } });
  ok('작은 편집 게이트 열림', docGate(cSmall, computeEstimate(cSmall), 'quote').ok);
}

const probeTotal = probeAccurate.length + probeBlocked.length + probeNormal.length;
console.log(`round15 프로브 신규 문구 ${probeTotal}종 (정확반영 ${probeAccurate.length} · 차단 ${probeBlocked.length} · 정상 ${probeNormal.length}, 정상 열림 ${normalOpen}/${probeNormal.length})`);
if (errors.length) {
  console.error(`round15 실패 ${errors.length}/${count}\n` + errors.join('\n'));
  process.exit(1);
}
console.log(`round15 통과 ${count}건`);
