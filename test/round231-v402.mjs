// 라운드231~235 회귀: 협상 제안 낡은 저장값·스침 사고 · 선택 상태 표시 ·
// 작은 버튼 48px · 날씨 NaN/거짓 무난 · 케이스 0건 · 교차검수+실사용 판정.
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


// ── 231 협상 제안 스침·낡은 값이 최종 판단을 가로채지 않음 ──
{
  ok(/onChange=\{\(e\) => setProposal\(Number\(e\.target\.value\) \|\| 0\)\}/.test(profit),
    '231 협상 슬라이더 움직임만으로는 저장 없음 (스크롤 스침 안전)');
  ok(!/onBlur=\{\(\) => update\(\{ negotiation/.test(profit),
    '231 입력 칸에서 벗어나기만 해도 저장되던 옛 경로 제거');
  ok((profit.match(/update\(\{ negotiation:/g) || []).length === 2,
    '231 협상 저장은 적용·지우기 버튼 두 곳뿐');
  ok(/이 금액으로 최종 판단/.test(profit) && /제안 지우고 내 금액으로 판단/.test(profit)
    && /아직 적용 안 함/.test(profit),
  '231 적용·지우기 버튼과 미적용 상태 표시');
  const c = mk('안동 24평 아파트 도배 장판 해주세요 실크벽지로요');
  const calc = computeEstimate(c);
  const stale = finalSignal(calc, { ...c, negotiation: { proposal: 10 } });
  const cleared = finalSignal(calc, { ...c, negotiation: { proposal: '' } });
  ok(stale.target === 10 && cleared.target === Math.round(calc.clientPrice),
    '231 지운 제안은 최종 판단 기준에서 빠지고 내 금액으로 돌아옴');
}

// ── 232 선택 상태가 색으로만 표시되지 않음 ──
{
  const checks = [
    [profit, /aria-pressed=\{kind === k\.id\}/, '입금 종류'],
    [build, /aria-pressed=\{complaintKind === k\}/, '민원 종류'],
    [build, /aria-pressed=\{accessKind === k\}/, '예약 종류'],
    [build, /aria-pressed=\{r\.rating === n\}/, '협력업체 평가'],
    [doc, /aria-pressed=\{!c\.finalQuote\}/, '가견적/최종'],
    [doc, /aria-pressed=\{letter === l\.id\}/, '상황별 문자'],
    [doc, /aria-pressed=\{activeView === v\.id\}/, '문서 종류'],
    [line, /aria-pressed=\{\(extra\.axis \|\| 'labor'\) === k\}/, '추가작업 축'],
    [line, /aria-pressed=\{\(draft\.kind \|\| 'amount'\) === k\}/, '줄 편집 방식'],
    [bids, /aria-pressed=\{region === r\.id\}/, '공고 지역'],
    [bids, /aria-pressed=\{favOnly\}/, '공고 즐겨찾기'],
    [home, /aria-pressed=\{stageFilter === s\.id\}/, '홈 단계 필터'],
    [home, /aria-pressed=\{c\.collection === s\.id\}/, '수금 상태'],
    [workspace, /aria-pressed=\{active\}/, '현장 상태'],
  ];
  for (const [text, re, label] of checks) ok(re.test(text), `232 ${label} 선택 상태 aria-pressed`);
}

// ── 233 장갑 기준 48px보다 작은 버튼 없음 ──
{
  const small = files.filter((p) => /min-h-11|min-w-11/.test(readFileSync(p, 'utf8')));
  ok(small.length === 0, `233 min-h-11(44px) 버튼 0 (파일 ${files.length}개 검사)`);
  ok(/min-h-12 min-w-12 rounded-lg text-sm font-bold ring-1/.test(build),
    '233 협력업체 평가 버튼 48px');
}

// ── 234 날씨 빠진 값·지난 날짜 거짓 표시 없음 ──
{
  ok(/numOrNull/.test(weather) && /filter\(\(d\) => d\.tMax !== null && d\.tMin !== null\)/.test(weather),
    '234 기온 없는 날은 NaN으로 표시하지 않고 제외');
  ok(!/precipitation_probability_max\?\.\[i\] \?\? 0/.test(weather),
    '234 비 확률 없음을 0%로 지어내지 않음');
  ok(/비 확인 안 됨/.test(strip) && /공사기간이 모두 지나 예보로 판단할 수 없습니다/.test(strip),
    '234 비 확인 안 됨·지난 공사기간 정직 표시');
  ok(/const upcoming = inRange\.filter/.test(strip),
    '234 날씨 경고는 앞으로 남은 날짜만으로 판단');
}

// ── 235 케이스 0건 ──
{
  const extra = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra40.json', import.meta.url), 'utf8'));
  ok(extra.cases.length === 0 && extra.meta.new === 0 && extra.meta.round === 235,
    '235 케이스 신규 0건 정직 기록 (extra40)');
  ok(JSON.stringify(POOL_META).includes('681'), '235 풀 681 유지');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `235 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 235 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `235 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `235 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice,
      `235 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `235 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round231-235 total ${n} checks passed`);
