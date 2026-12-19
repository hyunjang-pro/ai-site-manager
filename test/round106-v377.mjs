// 라운드106~110 회귀: 금액 억·천 복합 입력 · 병합 보낸판·사진 보존 ·
// 금지어 동의어/숫자 우회 · 케이스 0건 정직 · 교차검수+실사용 판정.
// 페르소나는 시뮬레이션이며 실제 부모님·실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { parseManwonInput } from '../src/lib/payments.js';
import { applyMerge, caseFingerprint } from '../src/lib/merge.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const INTERNAL = ['원가', '하한', '안전선', '목표가', '남는 돈', '순익', '마진', '예비비'];
const mk = (text) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  return c;
};

// ── 106 금액 입력: 억·천 복합·전각·공백 ──
{
  const cases = [
    ['1억2천', 12000], ['1억2천3백', 12300], ['120만5천원', 120.5],
    ['2천만원', 2000], ['1억2000만', 12000], ['1억2000만5천', 12000.5],
    ['１００만원', 100], ['100 만원', 100], ['₩300만', 300], ['5천원', 0.5],
    ['100', 100], ['1000000원', 100], ['3백만원', 300],
  ];
  for (const [input, want] of cases) {
    const r = parseManwonInput(input);
    ok(r.ok && r.amount === want, `106 금액 입력 ${input} → ${want}만 (got ${r.amount})`);
  }
  ok(!parseManwonInput('99999').ok && !parseManwonInput('0').ok && !parseManwonInput('abc').ok
    && !parseManwonInput('').ok && !parseManwonInput('11억').ok,
  '106 단위 없는 5자리·0·글자·11억(상한 초과)은 여전히 차단/확인 요구');
  const tab = readFileSync(new URL('../src/components/tabs/ProfitTab.jsx', import.meta.url), 'utf8');
  ok(tab.includes('1억2천처럼 적어도 됩니다'), '106 입금 칸 안내에 복합 표기 예시 배선');
}

// ── 107 병합: 보낸 판·사진 합집합 보존, 입금은 선택 따름 ──
{
  const cur = {
    id: 'a', title: '현장', memo: '이 폰 메모',
    quoteVersions: [{ id: 'v1', finalPrice: 300 }],
    photos: [{ name: 'p1', dataUrl: `data:x${'A'.repeat(2000)}` }],
    paymentsLog: [{ id: 'pay1', amount: 100, memo: '계약금', kind: 'deposit', date: '' }],
  };
  const inc = {
    id: 'a', title: '현장', memo: '다른 폰 메모',
    quoteVersions: [{ id: 'v2', finalPrice: 320 }],
    photos: [{ name: 'p2', dataUrl: `data:x${'B'.repeat(2000)}` }],
    paymentsLog: [],
  };
  const keepCur = applyMerge([cur], [inc], { a: 'current' })[0];
  ok(keepCur.memo === '이 폰 메모' && keepCur.quoteVersions.map((v) => v.id).join() === 'v1,v2'
    && keepCur.photos.length === 2 && keepCur.paymentsLog.length === 1,
  '107 이 폰 선택해도 다른 쪽 보낸 판·사진 보존');
  const keepInc = applyMerge([cur], [inc], { a: 'incoming' })[0];
  ok(keepInc.memo === '다른 폰 메모' && keepInc.quoteVersions.map((v) => v.id).join() === 'v2,v1'
    && keepInc.photos.length === 2 && keepInc.paymentsLog.length === 1,
  '라운드563: 다른 쪽 선택해도 입금은 합집합(원장 소실 차단, 삭제는 병합 후 원장에서)');
  const dup = applyMerge([cur], [{ ...inc, quoteVersions: [{ id: 'v1', finalPrice: 300 }], photos: cur.photos }], { a: 'current' })[0];
  ok(dup.quoteVersions.length === 1 && dup.photos.length === 1, '107 같은 판·사진 중복 합치지 않음');
  ok(caseFingerprint(cur).length < 400
    && caseFingerprint(cur) !== caseFingerprint({ ...cur, photos: [{ name: 'p1', dataUrl: `data:x${'C'.repeat(2000)}` }] }),
  '107 사진 본문 지문 해시화(짧고, 본문 다르면 지문 다름)');
}

// ── 108 금지어 동의어·숫자 우회 ──
{
  for (const t of ['마지노선 300만원', '본전 280만원', '손익분기 300', '바닥가 300만원',
    '최저선 300', '원1가 300', '마2진 40', '原價 300', '원⑴가', 'break-even 300', 'net income']) {
    ok(!copyGateForText(t).ok, `108 금지어 우회 차단: ${t}`);
  }
  ok(copyGateForText('바닥 공사 포함, 최저가 보장').ok
    && copyGateForText('300만원1가벽 철거').ok
    && copyGateForText('견적 300만원, 가벽 철거 (3층2호)').ok,
  '108 정상 손님 글 과차단 없음 (바닥 공사·최저가·금액 뒤 가벽)');
}

// ── 109 케이스 0건 정직 ──
{
  ok(POOL_META.collected === 685 && POOL_META.detail === 293 && POOL_META.embedded === 482,
    '109 풀 685·범위확인 293·임베딩 482 유지 (신규 0건)');
  const extra15 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra15.json', import.meta.url), 'utf8'));
  ok(extra15.cases.length === 0 && extra15.meta.new === 0
    && /평균/.test(extra15.meta.note) && /템플릿/.test(extra15.meta.note) && /중복/.test(extra15.meta.note),
  '109 extra15 0건·제외 사유 기록 (평균·템플릿·중복)');
}

// ── 110 교차검수 + 실사용 판정 (시뮬레이션) ──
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
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `110 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    ok(doc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(buildShowModel(c, calc, null, null)).length === 0
      && !INTERNAL.some((w) => txt.includes(w)) && !/777|666|555/.test(txt) && copyGateForText(txt).ok,
    `110 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `110 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `110 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round106-110 total ${n} checks passed`);
