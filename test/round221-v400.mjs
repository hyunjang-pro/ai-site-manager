// 라운드221~225 회귀: 오류 화면 막다른 길 · 공고 불러오기 실패 거짓 표시 ·
// 수금 비율 표시 일치 · 협상 슬라이더 저장 누락 · 케이스 0건 · 교차검수+실사용 판정.
// 새 기록 카드 추가 없음 — 코드 감사로 찾은 실제 결함만 고쳤다.
// 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate, clampPlanPercentInput } from '../src/lib/pricing.js';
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
const app = src('../src/App.jsx');
const home = src('../src/components/HomeScreen.jsx');
const main = src('../src/main.jsx');
const profit = src('../src/components/tabs/ProfitTab.jsx');
const boundary = src('../src/components/ErrorBoundary.jsx');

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

// ── 221 오류 화면 막다른 길 ──
{
  ok(existsSync(new URL('../src/components/ErrorBoundary.jsx', import.meta.url)),
    '221 ErrorBoundary 존재 (조각 불러오기 실패 시 빈 화면 방지)');
  ok(/getDerivedStateFromError/.test(boundary) && /window\.location\.reload\(\)/.test(boundary),
    '221 오류를 잡아 다시 열기 버튼으로 되돌아감');
  ok(/min-h-16 w-full/.test(boundary) && /role="alert"/.test(boundary),
    '221 큰 버튼·큰 글자 안내 (장갑·노안)');
  ok(/장부 숫자는 이 폰에 저장돼/.test(boundary) && !/this\.state\.error|error\.message|error\.stack/.test(boundary),
    '221 저장 안심 문구, 오류 내부 내용은 화면에 안 보임');
  ok(/<ErrorBoundary>[\s\S]*<App \/>[\s\S]*<\/ErrorBoundary>/.test(main),
    '221 앱 전체를 감쌈 (어느 화면 조각이 실패해도 안내 표시)');
}

// ── 222 공고 불러오기 실패 거짓 표시 ──
{
  ok(!/setBidInfo\(\{ open: 0, soon: 0 \}\)/.test(app),
    '222 불러오기 실패를 공고 0건으로 만들지 않음');
  ok(/setBidInfo\('error'\)/.test(app) && /bidInfo === 'error' \? \{ error: true \}/.test(app),
    '222 실패 상태를 홈에 그대로 전달');
  ok(/bids\.error \? '공고 확인 못 했어요'/.test(home)
    && /bids\?\.error \? '인터넷 연결을 확인하고 눌러서 다시 보세요'/.test(home),
  '222 홈 배지·설명이 실패를 정직하게 표시');
  ok(/bids\.open > 0 \? `접수 중 \$\{bids\.open\}건` : '지금 접수 중인 공고 없음'/.test(home),
    '222 실제로 0건일 때만 공고 없음 표시 유지');
}

// ── 223 수금 비율 표시·계산 일치 ──
{
  ok(clampPlanPercentInput('999') === '100', '223 999% → 100% (계산 범위와 동일)');
  ok(clampPlanPercentInput('30') === '30' && clampPlanPercentInput('33.33') === '33.3',
    '223 정상 값 유지, 소수 첫째 자리까지 (합계 표시와 동일)');
  ok(clampPlanPercentInput('') === '' && clampPlanPercentInput('.') === '' && clampPlanPercentInput('abc') === '',
    '223 빈 값은 미입력 유지');
  ok(clampPlanPercentInput('30.') === '30.', '223 소수점 막 찍은 중간 상태 유지');
  ok(clampPlanPercentInput('1.2.3') === '1.2', '223 소수점 두 번 찍어도 입력이 사라지지 않음');
  ok(/clampPlanPercentInput\(e\.target\.value\)/.test(profit),
    '223 수금 비율 입력이 정규화를 거침');
  const c = mk('안동 24평 아파트 도배 장판 해주세요 실크벽지로요');
  const calc = computeEstimate({ ...c, paymentPlan: { deposit: clampPlanPercentInput('999'), mid: 0, balance: 0 } });
  ok(calc.planSum === 100 && calc.payments.deposit.ratio === 100,
    '223 정규화한 값으로 계산하면 합계·비율 일치');
}

// ── 224 협상 슬라이더 저장 누락 ──
{
  ok(!/onMouseUp|onTouchEnd/.test(profit),
    '224 마우스·터치 뗄 때만 저장하던 경로 제거 (키보드·밖에서 놓기·취소 시 누락)');
  ok(/onChange=\{\(e\) => \{\s*const next = Number\(e\.target\.value\) \|\| 0;\s*setProposal\(next\);\s*update\(\{ negotiation: \{ \.\.\.c\.negotiation, proposal: next \} \}\);/.test(profit),
    '224 슬라이더 움직이는 즉시 화면·저장 동시 반영 (최종 신호 판정과 일치)');
}

// ── 225 케이스 0건 ──
{
  const extra = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra38.json', import.meta.url), 'utf8'));
  ok(extra.cases.length === 0 && extra.meta.new === 0 && extra.meta.round === 225,
    '225 케이스 신규 0건 정직 기록 (extra38)');
  ok(JSON.stringify(POOL_META).includes('681'), '225 풀 681 유지');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `225 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 225 교차검수 + 실사용 판정 (시뮬레이션) ──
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
    const calc = computeEstimate(c);
    const q = buildQuote(c, calc, null, null);
    const txt = quoteText(q, calc);
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `225 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `225 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice,
      `225 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `225 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round221-225 total ${n} checks passed`);
