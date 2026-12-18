// 라운드261~270 회귀: 양중·부대 환산 상한 · 층수·인부 상한 · 일정 상한 ·
// 공유 링크 깨진 인코딩 · 직접 수량 상한 · 입력 표시 일치 · KST 날짜 ·
// 복제본 전 손님 사실 비움 · 케이스 0건 2회 · 교차검수+실사용 판정.
// 새 기록 카드 추가 없음 — 코드 감사로 찾은 실제 결함만 고쳤다.
// 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase, duplicateCase } from '../src/lib/storage.js';
import { computeEstimate, capQty, clampCountInput, clampManInput } from '../src/lib/pricing.js';
import { computeLifting } from '../src/lib/engine/lifting.js';
import { estimateWorkDays, calendarSchedule } from '../src/lib/schedule.js';
import { addDaysISO } from '../src/lib/date.js';
import { readShareHash } from '../src/lib/share.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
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
const root = new URL('../src/', import.meta.url).pathname;
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|jsx)$/.test(name)) files.push(p);
  }
};
walk(root);
const DEMO = '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다';

// ── 261 양중·부대 환산 상한 ──
{
  const lift = src('../src/lib/engine/lifting.js');
  const site = src('../src/lib/site.js');
  ok((lift.match(/Math\.min\(1000/g) || []).length >= 6, '261 양중 환산 전 단위 1000평 상한');
  ok((site.match(/Math\.min\(1000/g) || []).length >= 6, '261 부대비용 환산 전 단위 1000평 상한');
  const c = mk(DEMO);
  const huge = computeEstimate({ ...c, sizeValue: '9999', sizeUnit: '칸' });
  const cap = computeEstimate({ ...c, sizeValue: '1000', sizeUnit: '평' });
  ok(huge.clientPrice <= cap.clientPrice * 1.5, `261 9999칸 견적 폭발 없음 (${huge.clientPrice}만)`);
}

// ── 262 층수·인부·직접 금액 상한 ──
{
  const c = mk(DEMO);
  const floor = computeLifting({ ...c, lifting: { floor: 9999, elevator: 'no', mode: 'carry' } });
  ok(floor.carryPeople <= 50, `262 9999층 인부 상한 (${floor.carryPeople}명)`);
  const people = computeLifting({ ...c, lifting: { floor: 3, elevator: 'no', mode: 'carry', carryPeople: 9999 } });
  ok(people.carryPeople === 50, '262 인부 수 입력 상한 50명');
  const manual = computeLifting({ ...c, lifting: { floor: 3, elevator: 'no', mode: 'carry', carryAmount: 999999 } });
  ok(manual.chosen.cost <= 1000, `262 직접 금액 상한 (${manual.chosen.cost}만)`);
  const normal = computeLifting({ ...c, lifting: { floor: 3, elevator: 'no', mode: 'carry', carryPeople: 2 } });
  ok(normal.carryPeople === 2, '262 정상 인부 수 유지');
}

// ── 263 일정·날짜 상한 ──
{
  ok(estimateWorkDays({}, { workDays: 99999 }) === 365, '263 calc 일수 365일 상한');
  ok(estimateWorkDays({}, { workDays: 5 }, 99999) === 365, '263 설계 일수 상한');
  ok(estimateWorkDays({}, { workDays: 5 }) === 5, '263 정상 일수 유지');
  ok(calendarSchedule({ workDays: 10 }, { cureDays: 99999 }).cureDays === 90, '263 양생 대기 90일 상한');
  ok(addDaysISO('2026-12-18', Infinity) === '2026-12-18', '263 비유한 일수 방어');
  ok(addDaysISO('2026-12-18', 999999).startsWith('203'), '263 과대 일수 상한');
  ok(addDaysISO('2026-12-18', 14) === '2027-01-01', '263 정상 날짜 더하기 유지');
}

// ── 264 공유 링크 깨진 인코딩 ──
{
  ok(readShareHash('#share=%E0%A4%A') === '%E0%A4%A', '264 깨진 % 링크 예외 없음');
  ok(readShareHash('#share=abc%20def') === 'abc def', '264 정상 인코딩 해독 유지');
  ok(readShareHash('#other=x') === '', '264 다른 해시 무시');
}

// ── 265·270 케이스 0건 ──
{
  const e46 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra46.json', import.meta.url), 'utf8'));
  const e47 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra47.json', import.meta.url), 'utf8'));
  ok(e46.cases.length === 0 && e46.meta.round === 265, '265 케이스 신규 0건 (extra46)');
  ok(e47.cases.length === 0 && e47.meta.round === 270, '270 케이스 신규 0건 (extra47)');
  ok(JSON.stringify(POOL_META).includes('682'), '270 풀 682 유지');
}

// ── 266 직접 수량 상한 ──
{
  ok(capQty(9999, 200) === 200 && capQty(4, 200) === 4 && capQty(-3, 200) === 0, '266 capQty 상한·정상·음수');
  const win = mk('샷시 교체 4짝 견적요');
  const winHuge = computeEstimate({ ...win, sizeValue: '9999', sizeUnit: '짝' });
  const winCap = computeEstimate({ ...win, sizeValue: '200', sizeUnit: '짝' });
  ok(winHuge.clientPrice === winCap.clientPrice, `266 9999짝 = 200짝 상한 (${winHuge.clientPrice}만)`);
  const kit = mk('주방 싱크대 3m 교체 견적요');
  const kitHuge = computeEstimate({ ...kit, sizeValue: '9999', sizeUnit: 'm', kitchen: { ...(kit.kitchen || {}), lengthM: '' } });
  const kitCap = computeEstimate({ ...kit, sizeValue: '30', sizeUnit: 'm', kitchen: { ...(kit.kitchen || {}), lengthM: '' } });
  ok(kitHuge.clientPrice === kitCap.clientPrice, `266 9999m 주방 = 30m 상한 (${kitHuge.clientPrice}만)`);
  const bath = mk('욕실 리모델링 2칸 견적요');
  const bathHuge = computeEstimate({ ...bath, sizeValue: '9999', sizeUnit: '칸' });
  const bathCap = computeEstimate({ ...bath, sizeValue: '20', sizeUnit: '칸' });
  ok(bathHuge.clientPrice === bathCap.clientPrice, '266 욕실 9999칸 = 20칸 상한');
  ok(computeEstimate(win).clientPrice > 0 && computeEstimate(kit).clientPrice > 0, '266 정상 규모 견적 유지');
}

// ── 267 입력 표시 = 계산 상한 ──
{
  ok(clampCountInput('9999', 100) === '100' && clampCountInput('3', 100) === '3', '267 층수 입력 정규화');
  ok(clampManInput('999999', 1000) === '1000', '267 양중 금액 입력 정규화');
  const survey = src('../src/components/tabs/SurveyTab.jsx');
  ok(/clampCountInput\(e\.target\.value, 100\)/.test(survey)
    && /clampCountInput\(e\.target\.value, 50\)/.test(survey)
    && /clampManInput\(e\.target\.value, 1000\)/.test(survey), '267 답사 양중 입력 전수 정규화');
  const pricing = src('../src/lib/pricing.js');
  ok(/Math\.min\(100, Math\.max\(1, parseInt\(c\?\.waste\?\.trucks/.test(pricing), '267 폐기물 차량 대수 상한');
}

// ── 268 KST 날짜 ──
{
  const home = src('../src/components/HomeScreen.jsx');
  ok(/timeZone: 'Asia\/Seoul'/.test(home) && /match\(\/\^\(\\d\{4\}\)-\(\\d\{2\}\)\/\)/.test(home), '268 홈 날짜·월 묶음 KST/문자열 기준');
  const docs = src('../src/lib/docs.js');
  ok(/addDaysISO\(kstToday\(\), 14\)/.test(docs), '268 내용증명 기한 한국 날짜 기준');
}

// ── 269 복제본 전 손님 사실 비움 ──
{
  const c = mk(DEMO);
  const srcCase = {
    ...c, contractDate: '2026-01-01', completedDate: '2026-02-01', quoteIssuedAt: '2025-12-01',
    taxInvoice: true, includeVat: true,
    waste: { ...(c.waste || {}), applyActual: true, actualCost: 300, trucks: 9 },
    lifting: { floor: 9, elevator: 'yes', mode: 'elevator' },
    extraWorks: [{ name: 'x' }], crew: [{ name: 'y' }], materialSet: 'z', place: 'commercial',
  };
  const copy = duplicateCase(srcCase);
  ok(copy.contractDate === '' && copy.completedDate === '' && copy.quoteIssuedAt === '', '269 복제본 전 손님 날짜 비움');
  ok(copy.taxInvoice === false && copy.includeVat === false, '269 복제본 세금 약속 비움');
  ok(copy.waste.applyActual === false && copy.waste.actualCost === 0 && copy.waste.trucks === '', '269 복제본 폐기물 실비 비움');
  ok(copy.lifting.floor === '' && copy.extraWorks.length === 0 && copy.crew.length === 0 && copy.place === '', '269 복제본 양중·추가작업·인부·장소 비움');
  ok(copy.trade === srcCase.trade && copy.id !== srcCase.id, '269 복제 틀(공종)은 유지, 새 id');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `270 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 270 교차검수 + 실사용 판정 (시뮬레이션) ──
{
  const flows = [
    ['철거', DEMO],
    ['원복', '구미 20평 카페 원상복구 해야 해요 폐업했어요 폐기물 포함 1층'],
    ['욕실', '구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음'],
    ['도배', '안동 24평 아파트 도배 장판 해주세요 실크벽지로요'],
    ['복합', '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음'],
  ];
  for (const [name, text] of flows) {
    const c = mk(text);
    const calc = computeEstimate(c);
    const q = buildQuote(c, calc, null, null);
    const txt = quoteText(q, calc);
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `270 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `270 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `270 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `270 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round261-270 total ${n} checks passed`);
