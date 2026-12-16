// 라운드32 회귀: 장소 판정 단일화(오피스텔 부분일치·모르는 업종 기본값 전환·
// 추론/답 분리) + 실측 집계/내보내기/완료 유도 연결 + P2(냉장고·소파 금지,
// 일정 과차단, days 정규화, 수동 발송가 방어, 19.9평 경계).
// 가격정책 계수는 Don 결정 대기라 적용하지 않았다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate, subsidyDisplayLines, clientQuoteMessage, buildQuote, quoteText } from '../src/lib/docs.js';
import { subsidyInfo } from '../src/lib/subsidy.js';
import { inferPlace, resolvePlace, identifyGate } from '../src/lib/place.js';
import { actualsSummary, actualsExportText, identifyAccuracy, needsActuals } from '../src/lib/actuals.js';
import { POOL_META } from '../src/lib/reference.js';

const errors = [];
let count = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };
const intake = (text, patch = {}) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  Object.assign(c, patch);
  const calc = computeEstimate(c);
  return { r, c, calc, gate: docGate(c, calc, 'quote'), order: docGate(c, calc, 'order') };
};
const qids = (calc) => (calc.interval?.questions || []).map((q) => q.id);
const has = (gate, re) => gate.missing.some((m) => re.test(m));

// ── A: inferPlace 단일 판정 ──
ok('오피스텔 애매', inferPlace('25평 오피스텔 철거') === 'ambiguous');
ok('오피스 상가', inferPlace('25평 오피스 철거') === 'commercial');
ok('업무용 오피스텔 상가', inferPlace('업무용 오피스텔 철거') === 'commercial');
ok('주거용 오피스텔 주거', inferPlace('주거용 오피스텔 철거') === 'residential');
ok('살던 오피스텔 주거', inferPlace('살던 오피스텔 철거') === 'residential');
ok('분식집 모름(집 부분일치 아님)', inferPlace('24평 분식집 철거') === 'unknown');
ok('헬스장 모름', inferPlace('24평 헬스장 철거') === 'unknown');
ok('집기 모름', inferPlace('24평 철거 집기 반출') === 'unknown');
ok('카페 상가', inferPlace('24평 카페 철거') === 'commercial');
ok('아파트 주거', inferPlace('24평 아파트 철거') === 'residential');
ok('상가주택 상가', inferPlace('상가주택 철거') === 'commercial');
ok('가구 전언 카페 격리', inferPlace('24평 철거 식탁은 카페 사장님이 가져가기로 했어요') === 'unknown');
ok('빈 문장 모름', inferPlace('') === 'unknown');
ok('관리사무소 상가 아님', inferPlace('24평 철거 관리사무소 신고해주세요') === 'unknown');
ok('세탁소 전언 격리', inferPlace('24평 철거 세탁기는 세탁소에서 가져가기로 했어요') === 'unknown');

// ── B: 오피스텔 오판 해소 ──
{
  const x = intake('25평 오피스텔 철거 지원금 빼고 알려주세요');
  ok('오피스텔 자동 상가 아님', x.c.place !== 'commercial' && !x.c.placeAnswer, `${x.c.place}/${x.c.placeInferred}`);
  ok('오피스텔 장소 게이트', !x.gate.ok && has(x.gate, /가게인지 집인지/), x.gate.missing.join(' / '));
  ok('오피스텔 지원금 표시 없음', subsidyDisplayLines(x.c, x.calc).length === 0);
  ok('오피스텔 applicable 아님', subsidyInfo(x.c).applicable === false);
  ok('오피스텔 문자 지원금 없음', !/점포철거비|지원금을 빼고 말씀드린/.test(clientQuoteMessage(x.c, x.calc)));
  ok('오피스텔 장소 질문 있음', qids(x.calc).includes('place'), qids(x.calc).join(','));
  ok('오피스텔 지원금 질문 없음', !qids(x.calc).includes('subsidy'));
  const home = intake('25평 오피스텔 철거 지원금 빼고 알려주세요', { placeAnswer: 'residential', place: 'residential' });
  ok('오피스텔 집 답 열림', home.gate.ok, home.gate.missing.join(' / '));
  ok('오피스텔 집 답 표시 없음', subsidyDisplayLines(home.c, home.calc).length === 0);
  const shop = intake('25평 오피스텔 철거 지원금 빼고 알려주세요', { placeAnswer: 'commercial', place: 'commercial' });
  ok('오피스텔 상가 답 2축 중 폐기물만 남음', shop.gate.missing.length === 1 && has(shop.gate, /폐기물/), shop.gate.missing.join(' / '));
  ok('오피스텔 상가 답 표시 있음', subsidyDisplayLines(shop.c, shop.calc).length === 3); // 라운드45 3줄
  const total = intake('41평 오피스텔 철거 총공사비로 적어주세요');
  ok('41평 오피스텔 표시 없음·장소 게이트', subsidyDisplayLines(total.c, total.calc).length === 0 && has(total.gate, /가게인지 집인지/));
  const restore = intake('30평 오피스텔 원상복구 설비까지 원래대로');
  ok('오피스텔 원복 지원금 질문 없음', !qids(restore.calc).includes('subsidy'), qids(restore.calc).join(','));
}

// ── C: 모르는 업종 기본값 전환 (어휘 밖 25종 대표) ──
for (const tradeName of ['분식집', '정육점', '헬스장', '꽃집', '치킨집', '술집', '고깃집', '횟집', '떡집', '서점', '안경점', '인쇄소', '사진관', '볼링장', '요가원', '어린이집', '모텔', '주유소', '카센터', '세차장']) {
  const x = intake(`24평 ${tradeName} 철거`);
  ok(`${tradeName} 장소 게이트`, !x.gate.ok && has(x.gate, /가게인지 집인지/), x.gate.missing.join(' / '));
}
{
  const shop = intake('24평 분식집 철거', { placeAnswer: 'commercial', place: 'commercial' });
  ok('분식집 상가 답 2축', shop.gate.missing.length === 2 && has(shop.gate, /폐기물/) && has(shop.gate, /지원금/), shop.gate.missing.join(' / '));
  const home = intake('24평 분식집 철거', { placeAnswer: 'residential', place: 'residential' });
  ok('분식집 집 답 열림', home.gate.ok, home.gate.missing.join(' / '));
  const small = intake('19평 분식집 철거');
  ok('19평 모르는 업종 게이트 없음(경계 유지)', small.gate.ok, small.gate.missing.join(' / '));
  const plain = intake('24평 철거 지원금 빼고 말한 금액');
  ok('장소 없는 24평 표시 없음·장소 게이트', subsidyDisplayLines(plain.c, plain.calc).length === 0 && has(plain.gate, /가게인지 집인지/));
  const order = intake('24평 헬스장 철거');
  ok('발주서도 장소 게이트', !order.order.ok && has(order.order, /가게인지 집인지/));
}

// ── D: 추론/답 분리 ──
{
  const cafe = intake('24평 카페 철거');
  ok('추론은 placeInferred에만', cafe.c.placeInferred === 'commercial' && !cafe.c.place && !cafe.c.placeAnswer);
  ok('추론 상가 2축 유지', cafe.gate.missing.length === 2, cafe.gate.missing.join(' / '));
  const answered = intake('24평 카페 철거', { placeAnswer: 'residential', place: 'residential' });
  ok('답이 추론을 이김', answered.gate.ok && resolvePlace(answered.c).source === 'answer');
  const legacyInferred = sanitizeStoredCase({ trade: 'demolition', title: '24평 철거', notes: '24평 카페 철거', place: 'commercial', sizeValue: '24', sizeUnit: '평' });
  ok('옛 추론값 마이그레이션', legacyInferred.place === '' && legacyInferred.placeInferred === 'commercial' && !legacyInferred.placeAnswer);
  const legacyOfficetel = sanitizeStoredCase({ trade: 'demolition', title: '25평 철거', notes: '25평 오피스텔 철거', place: 'commercial', sizeValue: '25', sizeUnit: '평' });
  ok('옛 오피스텔 상가값 답 아님', legacyOfficetel.place === '' && !legacyOfficetel.placeAnswer);
  const legacyAnswer = sanitizeStoredCase({ trade: 'demolition', title: '35평 철거', notes: '상가 철거', place: 'residential', sizeValue: '35', sizeUnit: '평' });
  ok('옛 답값 유지', legacyAnswer.placeAnswer === 'residential');
  // 5곳 복제 판정 제거 확인
  for (const f of ['src/lib/docs.js', 'src/lib/pricing.js', 'src/lib/subsidy.js', 'src/components/tabs/EstimateTab.jsx']) {
    const src = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    ok(`${f} 복제 판정 없음`, !/gateCommercial|HOME_TEXT|STORE_TEXT/.test(src));
    ok(`${f} 단일 판정 사용`, /place\.js/.test(src));
  }
  const tab = readFileSync(new URL('../src/components/tabs/EstimateTab.jsx', import.meta.url), 'utf8');
  ok('장소 답 버튼 placeAnswer 기록', tab.includes('placeAnswer: place') && tab.includes('이 현장은 가게인가요, 사람이 사는 집인가요'));
}

// ── E: 실측 집계·내보내기·유도 ──
{
  const done = {
    title: '완료 현장', stage: 'closed', collection: 'settled',
    survey: { wasteIncluded: true, subsidyBasis: 'gross' },
    demolition: { scopeConfirmed: true, restoreBaseline: 'finish', durationKind: 'multiDay' },
    quoteVersions: [{ sent: true, finalPrice: 443 }],
    actuals: { contractMan: '420', settledMan: '430', identify: { waste: 'yes', subsidy: 'no' } },
  };
  const acc = identifyAccuracy([done]);
  ok('집계 사용 가능', acc.usableCases === 1 && acc.totalCases === 1);
  ok('집계 정산 차이 평균', acc.settledDiffMeanPct === -2.9, `${acc.settledDiffMeanPct}`);
  ok('집계 축 정답률', acc.axes.waste.rate === 100 && acc.axes.subsidy.rate === 0 && acc.axes.scope.n === 0);
  ok('입력 필요 집계', acc.needsInput === 1); // scope·baseline·duration 미기록
  const unanswered = { title: '미답', survey: {}, actuals: { identify: { waste: 'yes' } } };
  ok('안 답한 축 집계 제외', identifyAccuracy([unanswered]).axes.waste.n === 0);
  const text = actualsExportText([done]);
  ok('내보내기 집계 포함', text.includes('사용 가능 1건') && text.includes('폐기물 맡는지 100%'));
  ok('내보내기 현장 행', text.includes('완료 현장') && text.includes('정산 430만'));
  ok('완료 미입력 유도', needsActuals({ stage: 'closed', actuals: {} }) === true);
  ok('진행 중 유도 없음', needsActuals({ stage: 'working', actuals: {} }) === false);
  ok('기록 완료 유도 없음', needsActuals({ ...done, actuals: { ...done.actuals, identify: { waste: 'yes', subsidy: 'yes', baseline: 'yes', scope: 'yes', duration: 'yes' } } }) === false);
  const home = readFileSync(new URL('../src/components/HomeScreen.jsx', import.meta.url), 'utf8');
  ok('홈 집계 카드 연결', home.includes('identifyAccuracy') && home.includes('실측 기록 복사') && home.includes('actualsExportText'));
  const ws = readFileSync(new URL('../src/components/Workspace.jsx', import.meta.url), 'utf8');
  ok('완료 시점 입력 유도', ws.includes('needsActuals') && ws.includes('계약·정산 금액만 적어 주세요'));
  const build = readFileSync(new URL('../src/components/tabs/BuildTab.jsx', import.meta.url), 'utf8');
  ok('실측 카드 묻힘 해소', build.includes('needsActuals(c)') && build.includes('자세한 기록') && build.includes('모름으로 돌아갑니다'));
  // 손님 문서 비노출 유지
  const withActuals = intake('40평 상가 철거', { survey: { wasteIncluded: true, subsidyBasis: 'gross' } });
  withActuals.c.actuals = { sentMan: '777', contractMan: '666', settledMan: '555', identify: { waste: 'yes' } };
  ok('손님 문서 실측 비노출', !/777|666|555/.test(quoteText(buildQuote(withActuals.c, withActuals.calc), withActuals.calc))
    && !/777|666|555/.test(clientQuoteMessage(withActuals.c, withActuals.calc)));
}

// ── F: P2 ──
for (const [text, target] of [
  ['26평 철거 냉장고는 손대지 마세요', '냉장고'],
  ['26평 철거 소파는 건드리지 마세요', '소파'],
  ['26평 철거 세탁기는 빼시면 안 돼요', '세탁기'],
  ['26평 철거 침대는 손대지 마세요', '침대'],
]) {
  const x = intake(text, { placeAnswer: 'residential', place: 'residential' });
  ok(`금지 차단 ${target}`, !x.gate.ok && x.gate.missing.join(' ').includes(`'${target}'`), x.gate.missing.join(' / '));
}
for (const text of [
  '26평 철거 일정이 밀리면 안 돼요',
  '26평 철거 일정이 늦어지면 안 돼요',
  '24평 철거 냉장고는 그대로 두고 철거해주세요',
  '24평 철거 소파는 그대로 두고 철거해주세요',
  '24평 철거 건조기는 건드리지 마세요',
]) {
  const x = intake(text, { placeAnswer: 'residential', place: 'residential' });
  ok(`과차단 없음 ${text}`, x.gate.ok, x.gate.missing.join(' / '));
}
{
  const dirty = sanitizeStoredCase({ trade: 'demolition', title: 'x', actuals: { days: 'abc', crewDays: '-3', waitDays: '2', contractMan: '420' } });
  ok('days 정규화', dirty.actuals.days === '' && dirty.actuals.crewDays === '' && dirty.actuals.waitDays === '2');
  const manual = { title: '수동', actuals: { sentMan: '1', contractMan: '450' } };
  const s = actualsSummary(manual);
  ok('수동 발송가 오입력 방어', s.sentSuspicious === true && s.usable === false && s.contractDiffPct === null);
  const manualOk = { title: '수동 정상', actuals: { sentMan: '400', contractMan: '450' } };
  ok('수동 발송가 정상 사용', actualsSummary(manualOk).usable === true && actualsSummary(manualOk).contractDiffPct === 12.5);
  const boundary = intake('19.9평 상가 철거');
  ok('19.9평 게이트·질문 경계 일치', boundary.gate.ok && !qids(boundary.calc).includes('subsidy'), qids(boundary.calc).join(','));
  const gate20 = identifyGate({ sizeValue: '20', sizeUnit: '평', notes: '분식집 철거' }, 'demolition');
  ok('identifyGate 20평 장소', gate20.placeGate === true && gate20.subsidyGate === false);
}

// ── G: 풀 ──
ok('풀 유지 509/316', POOL_META.collected === 656 && POOL_META.embedded === 455, JSON.stringify(POOL_META));

console.log(`round32: ${count} checks, ${errors.length} errors`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
