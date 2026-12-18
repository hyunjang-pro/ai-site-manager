// 라운드141~145 회귀: 일정 주말·인력 표시 경계 · 견적 버전 최종본·중복 차단 ·
// 숨고 글/문자 기간·운반 일관성 · 업체 정보 검증·PIN 대기·공고 찜 · 케이스 0건 ·
// 교차검수+실사용 판정. 페르소나는 시뮬레이션이며 실제 부모님·실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate, clientQuoteMessage, estimateSms, dispatchMessage } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { buildDayPlans, sanitizeCrew, crewTextOf, weekendWorkDays } from '../src/lib/dayPlan.js';
import { versionLabelFor, displayVersionLabel, isDuplicateVersion } from '../src/lib/quoteVersion.js';
import { bizNoChecksumOk, validateSupplier } from '../src/lib/supplier.js';
import { pinLockoutSeconds } from '../src/lib/auth.js';
import { BIDS, filterBids } from '../src/lib/bids.js';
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

// ── 141 일정 주말 · 인력 표시 경계 ──
{
  const plans = buildDayPlans({
    c: { trade: 'demolition' }, calc: { trade: 'demolition', workDays: 4 },
    workDays: 4, startDate: '2026-12-18',
    crew: [{ role: '철거공', count: 0 }, { role: '보조', count: 2.5 }, { role: '장비', count: 999, unit: '대' }],
    trade: 'demolition',
  });
  ok(plans[0].weekday === 5 && plans[2].weekday === 0, '141 일차별 요일 계산 (금→일)');
  ok(weekendWorkDays(plans).length === 2, '141 토·일 작업일 2일 감지');
  ok(!/0명|2\.5명|999/.test(plans.map((p) => p.crewText).join(' ')), '141 0명·소수·999명 표시 차단');
  ok(/보조 3명/.test(plans[0].crewText) && /장비 50대/.test(plans[0].crewText), '141 인원 정수·상한 50으로 다듬음');
  ok(sanitizeCrew(null).length === 0 && crewTextOf([]) === '인원 미정', '141 빈 인력은 인원 미정');
  const bath = buildDayPlans({
    c: { trade: 'bathroom' }, calc: { trade: 'bathroom', workDays: 5, cureDays: 2 },
    workDays: 5, startDate: '2026-12-19', crew: [{ role: '타일공', count: 1 }], trade: 'bathroom',
  });
  ok(weekendWorkDays(bath).every((p) => !p.wait), '141 대기일은 주말 경고에서 제외');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/weekendWorkDays\(dayPlans\)/.test(build) && /관리사무소/.test(build), '141 시공 탭 주말 경고 배선');
  const c = mk('안동 24평 상가 전체 철거 폐기물 포함');
  c.crew = [{ role: '철거공', count: 999 }, { role: '보조', count: 0 }];
  const msg = dispatchMessage(c, computeEstimate(c));
  ok(!/999|보조 0명/.test(msg), '141 인부 문자 인력도 경계 적용');
}

// ── 142 견적 버전 최종본·중복 ──
{
  ok(versionLabelFor({ finalQuote: true, stage: 'prelim' }, 1) === '최종본', '142 최종 견적은 가견적 단계여도 최종본');
  ok(versionLabelFor({ stage: 'prelim' }, 3) === '가견적', '142 확인 전은 가견적');
  ok(versionLabelFor({ stage: 'working' }, 1) === '가견적' && versionLabelFor({ stage: 'working' }, 2) === '수정본',
    '142 가견적→수정본 순서 유지');
  ok(displayVersionLabel({ label: '수정본', finalQuote: true }) === '최종본', '142 옛 최종 발송판도 최종본으로 표시');
  const snap = { finalPrice: 300, clientPrice: 300, finalQuote: false, sent: false, lines: [{ name: '철거', amount: 300 }], excluded: [] };
  ok(isDuplicateVersion([snap], { ...snap }) === true, '142 같은 내용 재저장 중복 차단');
  ok(isDuplicateVersion([snap], { ...snap, sent: true }) === false, '142 저장판→보냄 기록은 허용');
  ok(isDuplicateVersion([snap], { ...snap, finalPrice: 320 }) === false, '142 금액 바뀌면 새 판 허용');
  ok(isDuplicateVersion([], snap) === false, '142 첫 판은 중복 아님');
  const doc = src('../src/components/tabs/DocTab.jsx');
  ok(/versionLabelFor\(c, no\)/.test(doc) && /isDuplicateVersion\(versions, snap\)/.test(doc) && /displayVersionLabel\(v\)/.test(doc),
    '142 문서 탭 배선');
}

// ── 143 숨고 글·문자 기간/운반 일관성 ──
{
  const c = mk('구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음');
  const calc = computeEstimate(c);
  const msg = clientQuoteMessage(c, calc);
  const sms = estimateSms(c, calc, [], false);
  ok(/기간은 7일/.test(msg) && /작업 5일 \+ 굳히기·담수 대기 2일/.test(msg), '143 숨고 글 기간에 작업/대기 분리');
  ok(/기간은 7일/.test(sms) && /굳히기·담수 대기 2일/.test(sms), '143 안내 문자도 같은 기간 표기');
  const demo = mk('안동 24평 상가 전체 철거 폐기물 포함 2층 엘리베이터 없음');
  const demoCalc = computeEstimate(demo);
  if (Number(demoCalc.lifting?.cost) > 0) {
    ok(/운반/.test(clientQuoteMessage(demo, demoCalc)) && /운반/.test(estimateSms(demo, demoCalc, [], false)),
      '143 운반 포함 표기 두 글 일치');
  } else {
    ok(true, '143 운반비 없는 현장은 표기 생략 (조건부)');
  }
  ok(!INTERNAL.some((w) => msg.includes(w) || sms.includes(w)), '143 두 글 내부 금지어 누출 0');
}

// ── 144 업체 검증 · PIN · 공고 찜 ──
{
  ok(bizNoChecksumOk('123-45-67891') === true, '144 사업자번호 체크섬 정상 판정');
  ok(bizNoChecksumOk('123-45-67890') === false && bizNoChecksumOk('12345') === false, '144 오타·짧은 번호 감지');
  ok(validateSupplier({ bizNo: '123-45-67890' }).some((w) => w.field === 'bizNo'), '144 사업자번호 경고');
  ok(validateSupplier({ bizNo: '123-45-67891', phone: '010-1234-5678', account: '농협 123-4567-8901' }).length === 0,
    '144 정상 업체 정보는 경고 없음');
  ok(validateSupplier({ phone: '1234' }).some((w) => w.field === 'phone'), '144 연락처 자릿수 경고');
  ok(validateSupplier({}).length === 0, '144 빈 칸은 경고 없음 (막다른 길 방지)');
  ok(pinLockoutSeconds(4) === 0 && pinLockoutSeconds(5) === 15 && pinLockoutSeconds(9) === 60,
    '144 PIN 5회 실패부터 대기');
  const lock = src('../src/components/LockScreen.jsx');
  ok(/pinLockoutSeconds/.test(lock) && /keydown/.test(lock) && /lockLeft/.test(lock), '144 잠금 화면 대기·키보드 배선');
  const open = filterBids(BIDS, { openOnly: false });
  const favId = open[0]?.id;
  const favs = filterBids(BIDS, { openOnly: false, favOnly: true, favIds: [favId] });
  ok(favs.length === 1 && favs[0].id === favId, '144 찜한 공고만 필터');
  ok(filterBids(BIDS, { openOnly: false, favOnly: true, favIds: [] }).length === 0, '144 찜 없으면 빈 목록');
  const bidsSrc = src('../src/components/BidsScreen.jsx');
  ok(/bidFavs/.test(bidsSrc) && /찜한 공고만/.test(bidsSrc) && /안동 밖 경북/.test(bidsSrc),
    '144 공고 화면 찜·지역 라벨 배선');
  const settings = src('../src/components/SettingsModal.jsx');
  ok(/validateSupplier\(supplier\)/.test(settings), '144 설정 화면 업체 검증 배선');
}

// ── 145 케이스 0건 ──
{
  ok(POOL_META.collected === 681 && POOL_META.detail === 289 && POOL_META.embedded === 478,
    '145 풀 681·범위확인 289·임베딩 478 유지 (신규 0건)');
  const extra22 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra22.json', import.meta.url), 'utf8'));
  ok(extra22.cases.length === 0 && extra22.meta.new === 0
    && /템플릿/.test(extra22.meta.note) && /구간표/.test(extra22.meta.note),
  '145 extra22 0건·제외 사유 기록 (템플릿·구간표)');
}

// ── 145 교차검수 + 실사용 판정 (시뮬레이션) ──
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
    c.actuals = { ...c.actuals, contractMan: '777', settledMan: '666', costMan: '555' };
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && calc.lineEditWarnings.length === 0
      && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
    `145 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(doc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w)) && !/777|666|555/.test(txt) && copyGateForText(txt).ok,
    `145 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `145 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `145 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round141-145 total ${n} checks passed`);
