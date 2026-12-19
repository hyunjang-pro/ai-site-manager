// 라운드241~245 회귀: AI 무음 실패 · 돈 입력 높이 · KST 기록 날짜 ·
// 제목 heading·사진 alt · 케이스 0건 · 교차검수+실사용 판정.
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
import { kstDateOf } from '../src/lib/date.js';
import { quickExtraLine, SURVEY_QUICK_EXTRAS } from '../src/lib/surveyQuick.js';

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




// ── 241 AI 배경 분석 무음 실패 없음 + 읽어주기 ──
{
  const nc = src('../src/components/NewCaseModal.jsx');
  ok(!/\.catch\(\(\) => \{\}\)/.test(nc), '241 배경 AI 예외 무음 catch 없음');
  ok(/AI 정밀 분석은 실패했어요 — 지금 결과는 로컬 규칙 분류입니다/.test(nc), '241 실패 시 로컬 분류임을 정직 표시');
  ok((nc.match(/role="status"/g)||[]).length>=3, '241 분석 안내·진행 role=status 읽어주기');
}
// ── 242 돈 입력 48px ──
{
  const est = src('../src/components/tabs/EstimateTab.jsx');
  ok(/num min-h-12 w-full min-w-0 border-b-2/.test(est), '242 내가 부를 금액 입력 48px');
  ok(/num mt-1 min-h-12 w-full/.test(home), '242 받은 돈 입력 48px');
  ok(/paidMsg \? <p role="status"/.test(home), '242 입금 결과 읽어주기');
}
// ── 243 기록 날짜 KST ──
{
  ok(kstDateOf(Date.UTC(2026,11,17,16,30))==='2026-12-18', '243 UTC 16:30 = KST 다음날 01:30 날짜');
  ok(kstDateOf(Date.UTC(2026,11,17,14,59))==='2026-12-17', '243 KST 자정 전 날짜 유지');
  ok(quickExtraLine(SURVEY_QUICK_EXTRAS[0], Date.UTC(2026,11,17,16,30)).at==='2026-12-18', '243 답사 빠른기록 날짜 KST');
  const bad = files.filter((p)=>{const s=readFileSync(p,'utf8');return s.includes('new Date().toISOString().slice(0, 10)') && !p.endsWith('storage.js');});
  ok(bad.length===0, `243 사용자 기록 날짜 UTC 잔존 0 (${bad.length})`);
}
// ── 244 제목 heading·사진 alt ──
{
  const app = src('../src/App.jsx');
  ok(/<h1 className="truncate/.test(app), '244 화면 제목 h1 (읽어주기 제목 탐색)');
  const info = src('../src/components/tabs/InfoTab.jsx');
  ok(/alt=\{p\.name \|\| `현장 사진 \$\{i \+ 1\}`\}/.test(info), '244 이름 없는 사진도 alt 있음');
  const imgs = files.flatMap((p)=>readFileSync(p,'utf8').match(/<img[^>]*>/g)||[]);
  ok(imgs.every((s)=>s.includes('alt=')), `244 img alt 전수 (${imgs.length}개)`);
}
// ── 245 케이스 0건 ──
{
  const extra = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra42.json', import.meta.url), 'utf8'));
  ok(extra.cases.length === 0 && extra.meta.new === 0 && extra.meta.round === 245, '245 케이스 신규 0건 정직 기록 (extra42)');
  ok(JSON.stringify(POOL_META).includes('686'), '245 풀 686 유지');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `245 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 245 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `245 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `245 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice,
      `245 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `245 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round241-245 total ${n} checks passed`);
