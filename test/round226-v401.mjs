// 라운드226~230 회귀: 충돌 중 종료 저장 덮어쓰기 · 남는 비율 슬라이더 스침 사고 ·
// 인쇄 빈 페이지 · 바로가기 접힌 묶음/포커스 · 케이스 0건 · 교차검수+실사용 판정.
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
const app = src('../src/App.jsx');
const profit = src('../src/components/tabs/ProfitTab.jsx');
const ui = src('../src/components/ui.jsx');
const css = src('../src/index.css');
const bids = src('../src/components/BidsScreen.jsx');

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

// ── 226 충돌 중 종료·전환 저장이 다른 화면 장부를 덮지 않음 ──
{
  ok(/externalStateRef\.current = externalState/.test(app),
    '226 충돌 후보를 ref로도 추적 (이벤트 핸들러에서 최신값 확인)');
  ok(/const flush = \(\) => \{ if \(!externalStateRef\.current\) saveState\(stateRef\.current\); \}/.test(app),
    '226 pagehide·visibilitychange flush가 충돌 중에는 저장하지 않음');
  ok(!/const flush = \(\) => saveState\(stateRef\.current\);/.test(app),
    '226 무조건 저장하던 옛 flush 제거');
  ok(/if \(externalState\) return;/.test(app),
    '226 자동저장 충돌 가드 유지 (두 경로 모두 차단)');
}

// ── 227 남는 비율 슬라이더 스침으로 부른 금액이 사라지지 않음 ──
{
  ok(/const \[marginDraft, setMarginDraft\] = useState\(null\)/.test(profit),
    '227 슬라이더 값은 임시 상태로만 보관');
  ok(/onChange=\{\(e\) => setMarginDraft\(Number\(e\.target\.value\)\)\}/.test(profit),
    '227 슬라이더 움직임만으로는 저장·재계산 없음 (스크롤 스침 안전)');
  ok(!/onChange=\{\(e\) => update\(\{ marginRate:/.test(profit),
    '227 움직이는 즉시 부른 금액을 지우던 옛 경로 제거');
  ok(/이 비율로 다시 계산 \(내가 부른 금액 지움\)/.test(profit)
    && /update\(\{ marginRate: marginDraft, customClientPrice: '', calledPrice: '' \}\)/.test(profit),
  '227 적용 버튼을 눌러야 반영되고, 지워지는 것을 버튼에 명시');
  ok(/아직 적용 안 함/.test(profit) && /aria-label="남는 비율"/.test(profit),
    '227 미적용 상태 표시 + 슬라이더 이름표');
  const c = mk('안동 24평 아파트 도배 장판 해주세요 실크벽지로요');
  const before = computeEstimate({ ...c, calledPrice: '500' });
  ok(before.clientPrice >= 500 && before.calledPrice === 500,
    '227 부른 금액이 기준 금액으로 유지되는 계산 전제 확인');
}

// ── 228 인쇄·PDF 빈 페이지 ──
{
  const printBlock = css.slice(css.indexOf('@media print'));
  ok(/\.print-area \{[^}]*position: absolute !important;[^}]*top: 0 !important;[^}]*left: 0 !important;[^}]*width: 100% !important;/s.test(printBlock),
    '228 문서 한 장을 맨 위로 올려 숨은 카드 자리만큼의 빈 페이지 제거');
  ok(/visibility: hidden !important/.test(printBlock) && /\.no-print \{\s*display: none !important;/.test(printBlock),
    '228 문서 밖 내용 숨김 유지 (누출 방지)');
}

// ── 229 바로가기 접힌 묶음·포커스·작은 버튼 ──
{
  ok(/while \(node\) \{\s*if \(node\.tagName === 'DETAILS'\) node\.open = true;\s*node = node\.parentElement;\s*\}/.test(ui),
    '229 목표가 접힌 묶음 안에 있어도 조상까지 열어 주고 이동');
  ok(/prefers-reduced-motion: reduce/.test(ui) && /behavior: scrollBehavior\(\)/.test(ui), // 라운드246 scrollBehavior로 공통화
    '229 움직임 줄이기 설정이면 부드러운 스크롤 끔');
  ok(/el\.focus\(\{ preventScroll: true \}\)/.test(ui),
    '229 키보드·읽어주기 포커스가 목표 카드로 이동');
  ok(/mt-3 min-h-12 rounded-xl bg-slate-900 px-4 py-2\.5 text-base font-bold text-white/.test(bids),
    '229 공고 필터 초기화 버튼 48px·큰 글자 (장갑·노안)');
}

// ── 230 케이스 0건 ──
{
  const extra = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra39.json', import.meta.url), 'utf8'));
  ok(extra.cases.length === 0 && extra.meta.new === 0 && extra.meta.round === 230,
    '230 케이스 신규 0건 정직 기록 (extra39)');
  ok(JSON.stringify(POOL_META).includes('685'), '230 풀 685 유지');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `230 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 230 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `230 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `230 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice,
      `230 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `230 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round226-230 total ${n} checks passed`);
