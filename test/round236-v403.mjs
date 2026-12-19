// 라운드236~240 회귀: 장부 불러오기 막다른 길 · 잠금 상태 표시 ·
// 일차 선택 역할 · 단가 입력 · 케이스 0건 · 교차검수+실사용 판정.
// 새 기록 카드 추가 없음 — 코드 감사로 찾은 실제 결함만 고쳤다.
// 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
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
const profit = src('../src/components/tabs/ProfitTab.jsx');
const build = src('../src/components/tabs/BuildTab.jsx');
const doc = src('../src/components/tabs/DocTab.jsx');
const line = src('../src/components/LineEditor.jsx');
const bids = src('../src/components/BidsScreen.jsx');
const home = src('../src/components/HomeScreen.jsx');
const workspace = src('../src/components/Workspace.jsx');
const weather = src('../src/lib/weather.js');
const strip = src('../src/components/WeatherStrip.jsx');
import { finalSignal } from '../src/lib/budget.js';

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



// ── 236 장부 불러오기 막다른 길·무음 실패 없음 ──
{
  const settings = src('../src/components/SettingsModal.jsx');
  ok(/const file = e\.target\.files\?\.\[0\];\s*e\.target\.value = '';/.test(settings),
    '236 같은 장부 파일 다시 골라도 반응 (입력값 비움)');
  ok(/\.catch\(\(\) => showToast/.test(settings),
    '236 파일 읽기 실패도 토스트로 알림 (무음 실패 없음)');
  const fileInputs = files.filter((p)=>readFileSync(p,'utf8').includes('type="file"'));
  const noReset = fileInputs.filter((p)=>!readFileSync(p,'utf8').includes("e.target.value = ''"));
  ok(noReset.length===0, `236 파일 입력 전수 재선택 가능 (${fileInputs.length}개 파일)`);
}
// ── 237 잠금 화면 상태 표시 ──
{
  const lock = src('../src/components/LockScreen.jsx');
  ok((lock.match(/disabled=\{trying \|\| lockLeft > 0\}/g)||[]).length===2,
    '237 잠금 대기 중 숫자·지우기 버튼 비활성 표시');
  ok(/role="status"/.test(lock) && /자리 입력됨/.test(lock),
    '237 입력 자리 수 읽어주기 표시');
}
// ── 238 일차 선택 역할 정직 ──
{
  ok(!/role="tab"/.test(build) && !/role="tablist"/.test(build),
    '238 탭 패널 없는 가짜 tab 역할 제거');
  ok(/role="group" aria-label="일차별 브리핑"/.test(build) && /aria-pressed=\{on\}/.test(build),
    '238 일차 선택 aria-pressed 그룹');
  ok(/border-2 border-brand/.test(build), '238 선택 일차 굵은 테두리 (햇빛 구분)');
}
// ── 239 단가 입력 소수점·터치 높이 ──
{
  const settings = src('../src/components/SettingsModal.jsx');
  ok(/raw\.slice\(dot \+ 1\)\.replace/.test(settings),
    '239 단가 입력 소수점 두 개 이상 정규화 (표시·계산 불일치 방지)');
  ok(/num min-h-12 w-full border-0/.test(settings),
    '239 단가 입력 칸 48px 터치 높이');
}

// ── 240 케이스 0건 ──
{
  const extra = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra41.json', import.meta.url), 'utf8'));
  ok(extra.cases.length === 0 && extra.meta.new === 0 && extra.meta.round === 240,
    '240 케이스 신규 0건 정직 기록 (extra41)');
  ok(JSON.stringify(POOL_META).includes('686'), '240 풀 686 유지');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `240 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 240 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `240 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `240 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice,
      `240 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `240 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round236-240 total ${n} checks passed`);
