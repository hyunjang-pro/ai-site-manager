// 라운드156~160 회귀: 이웃 안내·관리사무소 서류 · 지원금 신청 흐름 ·
// 세금계산서 표시 · 현장 사진 분류·정리 · 홈 월별 요약 · 케이스 0건 ·
// 교차검수+실사용 판정. 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate, neighborMessage, constructionNotice } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { appendPhotos, nextPhotoPhase, PHOTO_PHASE_LABEL } from '../src/lib/image.js';
import { caseMonthDate, monthlySummary } from '../src/lib/homeList.js';
import { bizNoChecksumOk } from '../src/lib/supplier.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { copyGateForText } from '../src/lib/copyGuard.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const INTERNAL = ['원가', '하한', '안전선', '목표가', '남는 돈', '순익', '마진', '예비비'];
const mk = (text) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  return c;
};
// 업체 정보 목 — 연락처·사업자번호(체크섬 맞는 값은 알고리즘으로 만든다)
const makeBiz = (nine) => {
  const w = [1, 3, 7, 1, 3, 7, 1, 3, 5];
  let sum = 0;
  for (let i = 0; i < 9; i += 1) sum += Number(nine[i]) * w[i];
  sum += Math.floor((Number(nine[8]) * 5) / 10);
  return nine + String((10 - (sum % 10)) % 10);
};
const GOOD_BIZ = makeBiz('123456789');
const store = {};
globalThis.localStorage = {
  getItem: (k) => store[k] ?? null,
  setItem: (k, v) => { store[k] = String(v); },
};
store['aiSiteManager.supplier'] = JSON.stringify({ name: '우리업체', owner: '홍길동', bizNo: GOOD_BIZ, phone: '010-0000-0000', address: '구미시 테스트로 1', account: '' });

// ── 156 이웃 안내·관리사무소 서류 ──
{
  const demo = { trade: 'demolition', location: '안동 ○○아파트 101동', startDate: '2099-01-05' };
  ok(/철거하는 날/.test(neighborMessage(demo)), '156 철거 현장은 철거 소음 인사');
  const paper = { trade: 'wallpaper', location: '안동 ○○아파트 101동', startDate: '2099-01-05' };
  ok(!/철거하는 날/.test(neighborMessage(paper)) && /작업 소리/.test(neighborMessage(paper)),
    '156 도배 현장에 철거 소음 인사 안 나감');
  const combined = { trade: 'combined', subScopes: ['demolition', 'wallpaper'], location: '안동', startDate: '2099-01-05' };
  ok(/철거하는 날/.test(neighborMessage(combined)), '156 복합(철거 포함)은 철거 소음 인사');
  const past = { trade: 'demolition', sizeValue: '24', sizeUnit: '평', location: '안동 상가', startDate: '2020-01-06', workDays: 2 };
  const pastCalc = computeEstimate(past);
  ok(docGate(past, pastCalc, 'neighbor').missing.some((m) => /이미 끝난 날짜/.test(m)),
    '156 기간 끝난 이웃 인사 차단');
  ok(docGate(past, pastCalc, 'notice').missing.some((m) => /이미 끝난 날짜/.test(m)),
    '156 기간 끝난 공사 안내문 차단');
  const future = { ...past, startDate: '2099-01-05' };
  ok(docGate(future, computeEstimate(future), 'neighbor').ok, '156 미래 착공 이웃 인사 통과');
  const notice = constructionNotice({ ...future, dispatch: { time: '09:00', endTime: '18:30' } }, computeEstimate(future));
  ok(notice.hours === '09:00 ~ 18:30', '156 안내문 종료 시간 반영 (17:00 고정 아님)');
  const badEnd = constructionNotice({ ...future, dispatch: { time: '09:00', endTime: '08:00' } }, computeEstimate(future));
  ok(badEnd.hours === '09:00 ~ 17:00', '156 시작보다 이른 종료 시간은 기본값으로');
}

// ── 157 지원금 신청 흐름 ──
{
  const base = {
    trade: 'demolition', sizeValue: '20', sizeUnit: '평', location: '구미 상가',
    survey: { place: 'store', wasteIncluded: true, scopeConfirmed: true, subsidyBasis: 'gross' }, lifting: { floor: 1, elevator: 'yes' }, demolition: { scopeKind: 'full', scopeConfirmed: true, durationKind: 'twoDay', laborPeople: 3, laborDays: 2, laborAnswered: true, wasteVehicleCount: 2, wasteVehiclesAnswered: true, wasteCharacter: 'mixed', wasteCharacterAnswered: true, wallKind: 'mixed', wallAnswered: true, finishKind: 'mixed', finishAnswered: true }, subsidyCheck: { days: true, rent: true, usage: true, company: true, closed: true, once: true }, startDate: '2027-12-20',
    subsidyApplicant: { shopName: '○○카페', owner: '홍길동', bizNo: GOOD_BIZ, closeDate: '2026-12-01', address: '구미시 테스트로 1', areaSqm: '66' },
  };
  const calc = computeEstimate(base);
  ok(bizNoChecksumOk(GOOD_BIZ), '157 체크섬 맞는 사업자번호 판정');
  ok(docGate(base, calc, 'subsidy').ok, '157 정상 지원금 내역서 통과', docGate(base, calc, 'subsidy').missing.join(' / '));
  const typo = { ...base, subsidyApplicant: { ...base.subsidyApplicant, bizNo: GOOD_BIZ.slice(0, 9) + String((Number(GOOD_BIZ[9]) + 1) % 10) } };
  ok(docGate(typo, calc, 'subsidy').missing.some((m) => /신청인 사업자등록번호가 맞지/.test(m)),
    '157 신청인 사업자번호 오타 차단 (반려 방지)');
  const futureClose = { ...base, subsidyApplicant: { ...base.subsidyApplicant, closeDate: '2099-01-01' } };
  ok(docGate(futureClose, calc, 'subsidy').missing.some((m) => /폐업일이 미래/.test(m)),
    '157 미래 폐업일 차단');
  const badClose = { ...base, subsidyApplicant: { ...base.subsidyApplicant, closeDate: '2026-02-30' } };
  ok(docGate(badClose, calc, 'subsidy').missing.some((m) => /올바른 날짜가 아닙니다/.test(m)),
    '157 없는 폐업일 차단');
  const zeroArea = { ...base, subsidyApplicant: { ...base.subsidyApplicant, areaSqm: '0' } };
  ok(docGate(zeroArea, calc, 'subsidy').missing.some((m) => /전용면적/.test(m)),
    '157 전용면적 0 차단');
}

// ── 158 세금계산서·현금영수증 표시 ──
{
  const c = mk('안동 24평 아파트 도배 장판 해주세요 실크벽지로요');
  const calc = computeEstimate(c);
  ok(!/세금계산서를 발행해 드립니다/.test(buildQuote(c, calc).vatNote),
    '158 체크 전에는 발행 약속 없음');
  const on = { ...c, taxInvoice: true };
  ok(/세금계산서를 발행해 드립니다/.test(buildQuote(on, calc).vatNote)
    && /세금계산서를 발행해 드립니다/.test(quoteText(buildQuote(on, calc), calc)),
  '158 체크하면 견적서·문자에 발행 표시');
  const vatOn = { ...c, taxInvoice: true, includeVat: true };
  const vatCalc = computeEstimate(vatOn);
  ok(/부가세 포함/.test(buildQuote(vatOn, vatCalc).vatNote)
    && /세금계산서를 발행해 드립니다/.test(buildQuote(vatOn, vatCalc).vatNote),
  '158 부가세 포함+발행 동시 표시');
  ok(/견적서에 표시됩니다/.test(src('../src/components/tabs/ProfitTab.jsx')),
    '158 체크 라벨이 문서 표시를 알림');
}

// ── 159 현장 사진 분류·정리 ──
{
  const a = { name: 'a.jpg', dataUrl: 'data:image/jpeg;base64,AAA' };
  const b = { name: 'b.jpg', dataUrl: 'data:image/jpeg;base64,BBB' };
  const r1 = appendPhotos([a], [a, b]);
  ok(r1.photos.length === 2 && r1.dup === 1 && r1.added === 1, '159 같은 사진 중복 붙이기 차단');
  const empty1 = { name: 'x.jpg', dataUrl: '' };
  const empty2 = { name: 'y.jpg', dataUrl: '' };
  ok(appendPhotos([empty1], [empty2]).photos.length === 2, '159 본문 비운 사진은 서로 다른 사진으로 유지');
  ok(appendPhotos([a, b], [{ name: 'c', dataUrl: 'data:,C' }], 2).photos.length === 2, '159 6장 한도 유지');
  ok(nextPhotoPhase('') === 'before' && nextPhotoPhase('before') === 'during'
    && nextPhotoPhase('during') === 'after' && nextPhotoPhase('after') === ''
    && PHOTO_PHASE_LABEL.after === '공사 후', '159 전→중→후 단계 순환');
  const info = src('../src/components/tabs/InfoTab.jsx');
  ok(/nextPhotoPhase/.test(info) && /appendPhotos/.test(info)
    && /appendPhotos/.test(src('../src/components/tabs/SurveyTab.jsx'))
    && /appendPhotos/.test(src('../src/components/tabs/ChangeBlock.jsx')),
  '159 사진 붙이기 3곳 중복 차단+단계 배선');
  const restored = sanitizeStoredCase({ trade: 'demolition', photos: [{ name: 'a', dataUrl: 'data:,A', phase: 'before' }] });
  ok(restored.photos[0].phase === 'before', '159 단계 저장·복구 보존');
}

// ── 160 홈 통계·월별 요약 ──
{
  const closedOld = { stage: 'closed', completedDate: '2026-10-15', startDate: '2026-10-01', updatedAt: '2026-12-18T00:00:00Z', createdAt: '2026-09-01' };
  ok(caseMonthDate(closedOld) === '2026-10-15', '160 완료 현장은 완료일 달로 (고친 달로 안 옮겨짐)');
  const active = { stage: 'working', startDate: '2026-11-03', updatedAt: '2026-12-18', createdAt: '2026-10-01' };
  ok(caseMonthDate(active) === '2026-11-03', '160 진행 중은 시작일 달로');
  ok(caseMonthDate({ stage: 'prelim', createdAt: '2026-12-02' }) === '2026-12-02', '160 시작일 없으면 만든 날');
  const sum = monthlySummary([
    { _calc: { finalPrice: 300, paid: 100, remaining: 200 } },
    { _calc: { finalPrice: 200, paid: 200, remaining: 0 } },
    {},
  ]);
  ok(sum.count === 3 && sum.total === 500 && sum.paid === 300 && sum.remaining === 200,
    '160 월 합계·받은 돈·받을 돈 집계');
  const home = src('../src/components/HomeScreen.jsx');
  ok(/caseMonthDate/.test(home) && /monthlySummary\(list\)/.test(home), '160 홈 월 그룹·요약 배선');
  ok(POOL_META.collected === 973 && POOL_META.detail === 543 && POOL_META.embedded === 712,
    '160 풀 973·범위확인 543·임베딩 712 유지 (신규 0건)');
  const extra25 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra25.json', import.meta.url), 'utf8'));
  ok(extra25.cases.length === 0 && extra25.meta.new === 0
    && /템플릿/.test(extra25.meta.note) && /구간표/.test(extra25.meta.note),
  '160 extra25 0건·제외 사유 기록 (템플릿·구간표)');
}

// ── 160 교차검수 + 실사용 판정 (시뮬레이션) ──
{
  const flows = [
    ['철거', '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다'],
    ['원복', '구미 20평 카페 원상복구 해야 해요 폐업했어요 폐기물 포함 1층'],
    ['욕실', '구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음'],
    ['도배', '안동 24평 아파트 도배 장판 해주세요 실크벽지로요'],
    ['복합', '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음'],
  ];
  for (const [name, text] of flows) {
    const c = mk(text);
    c.taxInvoice = true;
    c.photos = [{ name: '전.jpg', dataUrl: 'data:,A', phase: 'before' }];
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `160 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(doc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w)) && copyGateForText(txt).ok,
    `160 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice
      && restored.photos[0].phase === 'before', `160 ${name} 저장·복구 금액 동일·사진 단계 보존`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `160 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round156-160 total ${n} checks passed`);
