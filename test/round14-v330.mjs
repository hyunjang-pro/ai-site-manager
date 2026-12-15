// 라운드14 회귀: 부정·부분 표현 일반 감지 확인 게이트 + P2 묶음.
// 핵심은 패턴 암기가 아니라 포함 범위와 충돌하는 신호 감지다 — 처음 보는 표현도
// 정확히 반영되거나(scopeCheck+확인질문+docGate 차단) 둘 중 하나여야 하고,
// 정상 문장은 과차단되지 않아야 한다.
import fs from 'node:fs';
import path from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { resolvePlace } from '../src/lib/place.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate, estimateSms, buildQuote, quoteText, changeMessage } from '../src/lib/docs.js';
import { clientDocForbidden, copyGateForText } from '../src/lib/copyGuard.js';
import { analyzeScopeSignals, scaleSanityQuestion } from '../src/lib/scopeGuard.js';
import { finalSignal, quoteSignal, aiSignalOf } from '../src/lib/budget.js';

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

// ── 프로브 A: 신규 부정·부분 표현이 정확히 반영돼 열리는 경우 [문구, 기대가격] ──
const probeAccurate = [
  ['24평 도배만 하고 장판은 다음에 할게요', 105],
  ['24평 실크는 싫고 합지로 해주세요', 105],
  ['24평 철거 폐기물은 저희가 치울게요', 151],
  ['24평 철거 폐기물 포함하지 마세요', 151],
  ['24평 도배 장판 둘 다 안 하고 철거만', 243],
  ['24평 마루는 그대로 두고 도배만', 105],
  ['24평 도배는 나중에 하고 장판만', 109],
  ['24평 철거 폐기물 별도', 151],
  ['24평 철거 폐기물 제외', 151],
  ['24평 도배만 장판은 추후에 할게요', 105],
  ['24평 도배 합지로 해주세요 실크는 필요 없어요', 105],
  ['24평 철거 폐기물은 직접 처리할게요', 151],
  ['주방 상판만 교체 3.2m 싱크대는 그대로 두고', 133],
  ['철거 24평 폐기물은 우리가 버릴게요', 151],
  ['24평 도배 장판은 건너뛰어 주세요', 105],
  ['24평 철거 폐기물 없이 해주세요', 151],
  ['24평 도배 합지 말고 실크로', 148],
  ['욕실 1칸 도기는 그대로 두고 타일만 교체', 248],
  ['24평 마루 도배는 안 하고 마루만', 333],
  ['창문 3짝 교체', 274],
  ['샷시 3틀 교체', 274],
];
for (const [text, price] of probeAccurate) {
  const { calc, gate } = intake(text);
  ok(`정확반영 ${text}`, calc.clientPrice === price, `${calc.clientPrice}!=${price}`);
  ok(`정확반영 열림 ${text}`, gate.ok, gate.missing.join(' / '));
}
ok('창호 짝수 가격 단조', intake('창호 5짝 교체').calc.clientPrice > intake('창문 3짝 교체').calc.clientPrice);
ok('마루만 문자 라벨', estimateSms(intake('24평 마루만').c, intake('24평 마루만').calc).includes('24평 마루 건'));

// ── 프로브 B: 정확 반영이 안 되면 scopeCheck+확인질문+게이트 차단 ──
const probeBlocked = [
  '욕실 1칸 덧방 말고 올철거 해주세요', // 올철거 범위 모호 (과소 방지)
  '욕실 올철거 1칸',
  '욕실 1칸 덧방은 싫고 올철거로 해주세요',
  '24평 절반만 철거',
  '24평 철거 반만 해주세요',
  '24평 일부만 철거',
  '24평 절반만 도배',
  '도배 24평 천장만',
  '장판 24평 거실만',
  '거실만 도배 24평',
  '안방만 도배해주세요 24평',
  '24평 도배 장판 안방만',
  '도배 24평 벽만 해주세요',
  '24평 장판 바닥만 교체',
  '24평 도배 천장만 빼고',
  '도배 24평 천장은 그대로 두고 벽만',
  '베란다만 도배 24평',
  '주방만 도배 24평',
  '현관만 필름 시공 24평',
  '줄눈 시공 욕실 1칸',
  '욕실 줄눈만 해주세요',
  '욕실 1칸 줄눈이랑 실리콘만 해주세요',
  '실리콘만 쏴주세요 욕실 1칸',
  '문짝은 그대로 두고 문틀만 교체',
  '방 하나만 도배',
  '24평 도배 장판 자재는 저희가 준비할게요',
  '24평 도배 장판 자재 별도',
  '24평 도배 장판 장판은 다음에요',
  '24평 전체 인테리어 욕실은 다음에 할게요',
  '싱크대 3.2m 교체 상판은 그대로',
  '창호 24평 교체',
  '24평 아파트 전체 창호 교체',
  '창호 30짝 교체',
];
for (const text of probeBlocked) {
  const { r, gate } = intake(text);
  ok(`차단 확인질문 ${text}`, !!r.patch.scopeCheck?.question, 'scopeCheck 없음');
  ok(`차단 게이트 ${text}`, !gate.ok);
  ok(`차단 needsCheck ${text}`, r.patch.needsCheck === true);
}
// 확인했어요(scopeCheck 해제) 후에는 열린다 — 기존 UI 경로 유지
{
  const { c, calc } = intake('24평 절반만 철거');
  ok('확인 전 차단', !docGate(c, calc, 'quote').ok);
  c.scopeCheck = null;
  ok('확인 후 열림', docGate(c, calc, 'quote').ok);
}
// 방어선 단위: 처음 보는 표현도 포함 범위 충돌이면 잡힌다
{
  const g = analyzeScopeSignals({ text: '24평 도배 장판 장판은 보류해 주세요', workText: '24평 도배 장판', trade: 'wallpaper' });
  ok('보류 신호 감지', g.unresolved.length >= 1);
  const g2 = analyzeScopeSignals({ text: '다음 주에 24평 도배 장판 해주세요', workText: '다음 주에 24평 도배 장판 해주세요', trade: 'wallpaper' });
  ok('일정 표현 무신호', g2.unresolved.length === 0);
}

// ── 프로브 C: 정상 문장 과차단 최소화 (전부 열려야 한다) ──
const probeNormal = [
  '24평 도배 장판', '24평 전체 도배 장판 교체', '다음 주에 24평 도배 장판 해주세요',
  '다음에 이사 가요 24평 도배 장판', '잔금은 나중에 드릴게요 24평 철거',
  '엘베 없이 5층 24평 철거', '짐 없이 24평 철거', '24평 도배 장판 부가세 별도',
  '24평 철거', '욕실 1칸 리모델링', '욕실 덧방 1칸', '주방 싱크대만 교체 3.2m',
  '문 3개 교체', '창호 6㎡ 교체', '거실 장판만 교체 24평', '안방 도배 24평',
  '실크 도배 24평', '합지 도배 24평 장판 포함', '24평 합지 도배만', '장판만 24평',
  '욕실 2칸 중 1칸만 리모델링', '주방 320cm 교체', '인력 2명 하루만',
  '24평만 도배 장판 해주세요', '24평 도배 장판 둘 다 해주세요', '욕실 1칸 타일만 교체',
  '주방 상판만 교체 3.2m', '24평 도배 장판 조명은 그대로 두고',
  '주방 3.2m 싱크대 교체 후드는 그대로', '24평 도배 장판 에어컨은 그대로 두고',
  '24평 철거 가구 빼고 해주세요', '장판만 철거 24평', '욕실 변기만 교체 1칸',
];
let normalOpen = 0;
for (const text of probeNormal) {
  const { gate } = intake(text);
  if (gate.ok) normalOpen += 1;
  ok(`정상 열림 ${text}`, gate.ok, gate.missing.join(' / '));
}

// ── P2-1 내부어 누출: 이익·업체 몫·수익 ──
ok('이익 차단', clientDocForbidden('이익 확보분').length >= 1);
ok('업체 몫 차단', clientDocForbidden('업체 몫 30만').length >= 1);
ok('업체몫 띄어쓰기 차단', clientDocForbidden('업 체 몫').length >= 1);
ok('수익 차단', !copyGateForText('수익률 20%').ok);
{
  const c = mk('demolition', { sizeValue: '24', sizeUnit: '평', title: '이익 확보분 현장',
    extraLines: [{ id: 'x', name: '업체 몫', amount: 10, clientDelta: 10, agreed: true }] });
  const calc = computeEstimate(c);
  const q = quoteText(buildQuote(c, calc));
  ok('제목·추가작업 이익/업체몫 비노출', !/이익|업체\s*몫/.test(q), q.slice(0, 200));
  ok('변동 문자 이익 비노출', !/이익|수익/.test(changeMessage(c, calc, { item: '이익 확보', reason: '수익 때문', amount: 10 })));
}

// ── P2-2 백업 오염 합산 상한 + 가격 게이트 ──
{
  const dirty = sanitizeStoredCase({ ...mk('demolition', { sizeValue: '24', sizeUnit: '평' }),
    extraLines: Array.from({ length: 50 }, (_, i) => ({ id: `x${i}`, name: '추가', amount: 1e308, clientDelta: 1e308, agreed: true })),
    surveyAmounts: { a: 1000000, b: 1000000, c: 1000000 } });
  const sumAmt = dirty.extraLines.reduce((s, x) => s + x.amount, 0);
  const sumDelta = dirty.extraLines.reduce((s, x) => s + (x.clientDelta || 0), 0);
  const sumSurvey = Object.values(dirty.surveyAmounts).reduce((s, v) => s + v, 0);
  ok('추가작업 합산 상한', sumAmt <= 10000 && sumDelta <= 10000, `${sumAmt}/${sumDelta}`);
  ok('답사조정 합산 상한', sumSurvey <= 5000, `${sumSurvey}`);
  const calc = computeEstimate(dirty);
  // 줄 수와 무관하게 합산 천장이 고정된다 (50줄 오염 = 단일 오염 수준) + 게이트 차단이 최종 방어
  ok('오염 가격 합산 천장', calc.clientPrice < 30000, `${calc.clientPrice}`);
  ok('오염 가격 게이트 차단', !docGate(dirty, calc, 'quote').ok);
  // 단일 오염(라운드13 S13 재현: 23,493만원)도 게이트가 막는다
  const dirty1 = sanitizeStoredCase({ ...mk('demolition', { sizeValue: '24', sizeUnit: '평' }),
    extraLines: [{ id: 'x', name: '추가', amount: 1e308, clientDelta: 1e308, agreed: true }],
    surveyAmounts: { a: 1000000 } });
  const calc1 = computeEstimate(dirty1);
  ok('단일 오염 게이트 차단', !docGate(dirty1, calc1, 'quote').ok, `${calc1.clientPrice}만`);
  // 정상 추가작업은 열려 있다
  const legit = mk('demolition', { sizeValue: '24', sizeUnit: '평', placeAnswer: 'residential', // 라운드32 장소 답 전제
    extraLines: [{ id: 'x', name: '가벽 추가 철거', amount: 30, clientDelta: 40, agreed: true }] });
  ok('정상 추가작업 열림', docGate(legit, computeEstimate(legit), 'quote').ok);
}

// ── P2-3 공종별 규모 상식 게이트 ──
for (const [trade, v, u] of [['window', '24', '평'], ['window', '50', '㎡'], ['window', '30', '짝'],
  ['kitchen', '32', 'm'], ['bathroom', '10', '칸'], ['tilewaterproof', '200', '㎡'],
  ['film', '200', '㎡'], ['waste', '30', '톤'], ['labor', '60', '명'],
  ['carpentry', '40', '개소'], ['electric', '60', '개소'], ['demolition', '240', '평']]) {
  ok(`규모 게이트 ${trade} ${v}${u}`, !!scaleSanityQuestion(trade, v, u));
}
for (const [trade, v, u] of [['window', '3', '짝'], ['window', '6', '㎡'], ['kitchen', '3.2', 'm'],
  ['bathroom', '2', '칸'], ['demolition', '130', '평'], ['wallpaper', '34', '평']]) {
  ok(`규모 정상 ${trade} ${v}${u}`, !scaleSanityQuestion(trade, v, u));
}
for (const text of ['타일 200㎡ 시공', '필름 200㎡ 시공', '폐기물 30톤 처리', '인력 60명 하루', '문 40개 교체', '콘센트 60개 교체']) {
  const { r, gate } = intake(text);
  ok(`규모 문구 차단 ${text}`, !!r.patch.scopeCheck?.question && !gate.ok);
}

// ── P2-4 줄 편집 0원·큰 폭 경고 + 신호등 초록 방지 ──
{
  const c = mk('demolition', { sizeValue: '24', sizeUnit: '평' });
  const base = computeEstimate(c);
  ok('편집 전 경고 없음', (base.lineEditWarnings || []).length === 0);
  c.lineEdits = { labor: { amount: 0 } };
  const calc = computeEstimate(c);
  ok('0원 편집 경고', calc.lineEditWarnings.length >= 1 && /0원/.test(calc.lineEditWarnings[0]));
  ok('0원 편집 최종신호 노랑 이하', finalSignal(calc, c).level !== 'green', finalSignal(calc, c).level);
  ok('0원 편집 가견적신호 노랑 이하', quoteSignal(calc, c).level !== 'green');
  ok('0원 편집 AI신호 초록 방지', aiSignalOf({ signal: { level: 'green', reason: '' } }, calc).level !== 'green');
  const c2 = mk('demolition', { sizeValue: '24', sizeUnit: '평', lineEdits: { labor: { amount: 500 } } });
  const calc2 = computeEstimate(c2);
  ok('큰폭 편집 경고', calc2.lineEditWarnings.length >= 1);
  ok('큰폭 편집 신호 노랑 이하', finalSignal(calc2, c2).level !== 'green');
  const c3 = mk('demolition', { sizeValue: '24', sizeUnit: '평', lineEdits: { labor: { amount: 90 } } });
  ok('작은 편집 경고 없음', computeEstimate(c3).lineEditWarnings.length === 0);
  ok('줄편집 화면 경고 문구', read('src/components/LineEditor.jsx').includes('lineEditWarnings'));
}

// ── P2-5 창문 3짝 통과 (과차단 해소) ──
{
  const { r, calc, gate } = intake('창문 3짝 교체');
  ok('창문 3짝 규모 확정', r.patch.sizeValue === '3' && r.patch.sizeUnit === '짝' && !calc.sizeUnknown);
  ok('창문 3짝 게이트 열림', gate.ok, gate.missing.join(' / '));
}

const probeTotal = probeAccurate.length + probeBlocked.length + probeNormal.length;
console.log(`round14 프로브 신규 문구 ${probeTotal}종 (정확반영 ${probeAccurate.length} · 차단 ${probeBlocked.length} · 정상 ${probeNormal.length}, 정상 열림 ${normalOpen}/${probeNormal.length})`);
if (errors.length) {
  console.error(`round14 실패 ${errors.length}/${count}\n` + errors.join('\n'));
  process.exit(1);
}
console.log(`round14 통과 ${count}건`);
