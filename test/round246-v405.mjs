// 라운드246~250 회귀: 화면 전환 스크롤·움직임 줄이기 · 기록 돈 입력
// 표시/기록 일치 · 모달 포커스 가두기·복사 포커스 복귀 · 깨진 저장값
// 방어 · 케이스 0건 · 교차검수+실사용 판정.
// 새 기록 카드 추가 없음 — 코드 감사로 찾은 실제 결함만 고쳤다.
// 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate, clampManInput, clampCountInput } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate, dispatchMessage } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { finalSignal } from '../src/lib/budget.js';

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

// ── 246 화면 전환 맨 위 + 움직임 줄이기 ──
{
  const app = src('../src/App.jsx');
  ok(/const goScreen = useCallback/.test(app) && /goScreen\('home'\)/.test(app) && /goScreen\('bids'\)/.test(app),
    '246 장부·공고 화면 전환 맨 위 이동');
  const smooth = files.filter((p) => readFileSync(p, 'utf8').includes("behavior: 'smooth'"));
  ok(smooth.length === 0, `246 움직임 줄이기 무시 smooth 스크롤 잔존 0 (${smooth.length})`);
  const ui = src('../src/components/ui.jsx');
  ok(/export function scrollBehavior/.test(ui) && /prefers-reduced-motion/.test(ui), '246 scrollBehavior 움직임 줄이기 존중');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/const jumpTo = jumpToId/.test(build) && /jumpToId\('actuals-card'\)/.test(build),
    '246 바로가기 조상 접힌 묶음 열기+포커스 (공통 jumpToId)');
}

// ── 247 기록 돈 입력 표시·기록 일치 ──
{
  ok(clampManInput('250', 200) === '200', '247 일당 상한 200 입력 단계 정규화');
  ok(clampManInput('22.5', 200) === '22.5', '247 일당 소수 첫째 자리 유지');
  ok(clampManInput('22.', 200) === '22.', '247 중간 소수점 유지');
  ok(clampManInput('', 200) === '' && clampManInput('-5', 200) === '5', '247 빈 값 미입력·음수 부호 제거');
  ok(clampManInput('1.2.3', 10000) === '1.2', '247 소수점 두 개 정규화');
  ok(clampManInput('99999', 10000) === '10000', '247 실비 상한 10,000 정규화');
  ok(clampCountInput('100', 50) === '50' && clampCountInput('', 50) === '' && clampCountInput('3명', 50) === '3',
    '247 인원 50명 상한·빈 값 유지');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/clampManInput\(e\.target\.value, 200\)/.test(build)
    && (build.match(/clampManInput\(e\.target\.value, 10000\)/g) || []).length === 2
    && /clampCountInput\(e\.target\.value, 50\)/.test(build),
  '247 일당·반출 실비·차량 비용·인원 입력 전수 정규화');
  ok(/inputMode="tel" value=\{partnerPhone\}/.test(build), '247 협력업체 연락처 전화 키패드');
  const c = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
  c.dispatch = { ...(c.dispatch || {}), dayPay: '22.5' };
  const calc = computeEstimate(c);
  ok(dispatchMessage(c, calc).includes('일당 22.5만원'), '247 인부 문자 일당 22.5만원 그대로 (23만원으로 안 바뀜)');
  c.dispatch = { ...c.dispatch, dayPay: '999' };
  ok(dispatchMessage(c, calc).includes('일당 200만원'), '247 옛 저장값 과대 일당도 상한으로 표시');
}

// ── 248 모달 포커스 가두기 + 복사 포커스 복귀 ──
{
  const ui = src('../src/components/ui.jsx');
  ok(/e\.key !== 'Tab'/.test(ui) && /focusables/.test(ui) && /last\.focus\(\)/.test(ui) && /first\.focus\(\)/.test(ui),
    '248 모달 Tab 포커스 순환 가두기');
  const clip = src('../src/lib/clipboard.js');
  ok(/prevFocus/.test(clip) && (clip.match(/prevFocus\.focus/g) || []).length >= 2,
    '248 복사 대체 경로 성공·실패 모두 포커스 복귀');
}

// ── 249 깨진 저장값 방어 ──
{
  const bids = src('../src/components/BidsScreen.jsx');
  ok(/Array\.isArray\(parsed\) \? parsed\.filter\(\(x\) => typeof x === 'string'\) : \[\]/.test(bids),
    '249 찜 목록 깨진 저장값 배열 가드');
  const sup = src('../src/lib/supplier.js');
  ok(/Array\.isArray\(parsed\)/.test(sup) && /typeof parsed\[k\] === 'string'/.test(sup),
    '249 업체 정보 깨진 저장값 문자열 필드만 수용');
}

// ── 250 케이스 0건 ──
{
  const extra = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra43.json', import.meta.url), 'utf8'));
  ok(extra.cases.length === 0 && extra.meta.new === 0 && extra.meta.round === 250, '250 케이스 신규 0건 정직 기록 (extra43)');
  ok(JSON.stringify(POOL_META).includes('682'), '250 풀 682 유지');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `250 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 250 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `250 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `250 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice,
      `250 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `250 ${name} 하한 아래 최종 차단`);
    ok(typeof finalSignal === 'function', `250 ${name} 최종 신호 함수 존재`);
  }
}

console.log(`round246-250 total ${n} checks passed`);
