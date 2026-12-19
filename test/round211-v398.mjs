// 라운드211~215 회귀: 자체 시트 모달 규칙 · 토스트 지속 시간 · 날짜/시간 입력 ·
// 헤더 좁은 화면 · 보여주기 나가기 · 케이스 0건 · 교차검수+실사용 판정.
// 새 기록 카드 추가 없음 — 코드 감사로 찾은 실제 결함만 고쳤다.
// 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { toastTone, toastDurationMs } from '../src/lib/toastTone.js';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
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
const ui = src('../src/components/ui.jsx');
const workspace = src('../src/components/Workspace.jsx');
const infoTab = src('../src/components/tabs/InfoTab.jsx');
const estimateTab = src('../src/components/tabs/EstimateTab.jsx');
const showMode = src('../src/components/CustomerShowMode.jsx');
const app = src('../src/App.jsx');

// ── 211 자체 시트 모달 규칙 ──
{
  ok(/export function useModalA11y/.test(ui), '211 useModalA11y 내보내기 (자체 시트 공용)');
  ok(/useModalA11y\(stageSheet/.test(workspace) && /ref=\{stageSheetRef\}/.test(workspace)
    && /e\.target === e\.currentTarget\) setStageSheet\(false\)/.test(workspace),
  '211 상태 시트 Esc·스크롤 잠금·포커스·배경 눌러 닫기');
  ok(/data-autofocus onClick=\{\(\) => setStageSheet\(false\)\}/.test(workspace),
    '211 상태 시트 첫 포커스는 그만두기 (엔터 오터치로 상태 변경 방지)');
  ok(/useModalA11y\(!!pendingApply/.test(infoTab) && /ref=\{pendingApplyRef\}/.test(infoTab)
    && /aria-modal="true" aria-label="자동 분류 확인"/.test(infoTab)
    && /e\.target === e\.currentTarget\) setPendingApply\(null\)/.test(infoTab),
  '211 자동 분류 확인 시트 Esc(바꾸지 않기)·스크롤 잠금·배경 눌러 닫기');
  ok(/max-h-\[92dvh\][^"]*overflow-y-auto overscroll-contain/.test(workspace)
    && /max-h-\[92dvh\][^"]*overflow-y-auto overscroll-contain/.test(infoTab),
  '211 두 시트 모두 작은 화면에서 내부 스크롤 (버튼이 화면 밖으로 안 밀림)');
  // fixed 오버레이 전수: 공통 Modal/ConfirmSheet 밖 자체 오버레이는 위 둘+보여주기뿐
  const root = new URL('../src/', import.meta.url).pathname;
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.jsx$/.test(name)) files.push(p);
    }
  };
  walk(root);
  const overlayFiles = files.filter((p) => readFileSync(p, 'utf8').includes('fixed inset-0'))
    .map((p) => p.split('/').pop()).sort();
  ok(JSON.stringify(overlayFiles) === JSON.stringify(['CustomerShowMode.jsx', 'InfoTab.jsx', 'Workspace.jsx', 'ui.jsx']),
    `211 fixed 오버레이 파일 전수 확인 (${overlayFiles.join(',')})`);
}

// ── 212 토스트 지속 시간 ──
{
  ok(toastDurationMs('복사했습니다') === 2600, '212 짧은 성공 토스트 기존 2.6초 유지');
  const warn = '복사하지 못했어요 — 화면 글을 길게 눌러 직접 복사해 주세요';
  ok(toastTone(warn) === 'warn' && toastDurationMs(warn) >= 5000,
    `212 경고 토스트 최소 5초 (${toastDurationMs(warn)}ms)`);
  const long = '저장 공간이 부족해 오래된 현장 사진 본문을 비우고 저장했습니다 — 장부 숫자는 그대로입니다';
  ok(toastDurationMs(long) > toastDurationMs(warn) && toastDurationMs(long) <= 9000,
    `212 긴 안내는 길이만큼 늘어남 (${toastDurationMs(long)}ms, 상한 9초)`);
  ok(toastDurationMs('') === 2600 && toastDurationMs(null) === 2600, '212 빈 메시지 안전');
  ok(/toastDurationMs\(msg\)/.test(app) && !/setToastMsg\(''\), 2600\)/.test(app),
    '212 App이 길이·톤별 지속 시간 사용');
}

// ── 213 날짜/시간/일수 입력 ──
{
  ok(/focus-within:ring-4/.test(ui) && /날짜 고르기/.test(ui) && /aria-label=\{rest\['aria-label'\]/.test(ui),
    '213 날짜 입력 포커스 링(focus-within)+기본 이름표');
  ok(/const sel = 'field-input min-h-12 px-1 text-center text-base font-bold'/.test(ui),
    '213 시간 선택 칸 16px (iOS 확대 방지)');
  ok(/minuteOptions/.test(ui) && /includes\(minute\)/.test(ui),
    '213 저장된 분이 10분 단위가 아니어도 선택지에 넣어 표시 유지');
  ok(/aria-label="예상 일수"/.test(estimateTab)
    && /w-20 rounded-xl px-2 text-base font-bold/.test(estimateTab),
  '213 예상 일수 입력 16px (iOS 확대 방지)');
  // 입력 칸 글자 크기 전수: text-sm/xs 입력이 남아 있으면 iOS 확대 결함 재발
  const root = new URL('../src/', import.meta.url).pathname;
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.jsx$/.test(name)) files.push(p);
    }
  };
  walk(root);
  const smallInputs = [];
  for (const p of files) {
    const s = readFileSync(p, 'utf8');
    for (const m of s.matchAll(/<input[^>]*>/gs)) {
      if (/text-(sm|xs|2xs)\b/.test(m[0])) smallInputs.push(p.split('/').pop());
    }
  }
  ok(smallInputs.length === 0, `213 작은 글자 입력 칸 0 (파일 ${files.length}개 검사)`);
}

// ── 214 헤더 좁은 화면 ──
{
  ok(/flex flex-wrap items-center gap-x-1\.5/.test(workspace)
    && /min-w-\[9\.5rem\] flex-1/.test(workspace),
  '214 좁은 폰에서 공종·규모 최소 너비 확보, 버튼은 아래 줄로');
}

// ── 215 보여주기 나가기 + 케이스 0건 ──
{
  ok(/onPointerCancel=\{cancelHold\}/.test(showMode) && /onBlur=\{cancelHold\}/.test(showMode),
    '215 보여주기 나가기 pointercancel·blur에서 홀드 취소 (타이머 잔류 방지)');
  ok(/onKeyDown=/.test(showMode) && /onKeyUp=/.test(showMode) && /!e\.repeat/.test(showMode),
    '215 보여주기 나가기 키보드 홀드 가능 (키 반복 무시)');
  ok(/if \(timer\.current\) return;/.test(showMode), '215 홀드 타이머 겹침 방지');
  const extra = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra36.json', import.meta.url), 'utf8'));
  ok(extra.cases.length === 0 && extra.meta.new === 0 && extra.meta.round === 215,
    '215 케이스 신규 0건 정직 기록 (extra36)');
  ok(JSON.stringify(POOL_META).includes('685'), '215 풀 685 유지');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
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
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `215 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 215 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `215 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `215 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice,
      `215 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `215 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round211-215 total ${n} checks passed`);
