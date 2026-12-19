// 라운드216~220 회귀: 작은 글자 입력 전수 · 예상 일수 표시 일치 · 합의 체크박스 ·
// 필터 팝오버 닫기 · 죽은 코드 제거+케이스 0건 · 교차검수+실사용 판정.
// 새 기록 카드 추가 없음 — 코드 감사로 찾은 실제 결함만 고쳤다.
// 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { clampExpectedDaysInput } from '../src/lib/identifyFlow.js';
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
const home = src('../src/components/HomeScreen.jsx');
const newCase = src('../src/components/NewCaseModal.jsx');
const lineEditor = src('../src/components/LineEditor.jsx');
const infoTab = src('../src/components/tabs/InfoTab.jsx');
const estimateTab = src('../src/components/tabs/EstimateTab.jsx');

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

// ── 216 작은 글자 입력 전수 (213 검사가 화살표 함수 > 때문에 놓친 자리) ──
{
  const small = files.filter((p) => /field-input[^"']*text-(sm|xs|2xs)\b/.test(readFileSync(p, 'utf8')));
  ok(small.length === 0, `216 field-input 작은 글자 덮어쓰기 0 (파일 ${files.length}개 검사)`);
  ok(!/<Select[^>]*text-sm/.test(newCase), '216 새 현장 단위·엘리베이터 선택 칸 16px');
  ok(/placeholder="현장·손님·전화 뒷자리 검색"[\s\S]{0,200}field-input min-h-12 pl-10 pr-10"/.test(home),
    '216 홈 검색 입력 16px (iOS 확대 방지)');
}

// ── 217 예상 일수 표시·계산 일치 ──
{
  ok(clampExpectedDaysInput('') === '' && clampExpectedDaysInput(null) === '', '217 빈 값은 미확인 유지');
  ok(clampExpectedDaysInput('999') === 30 && clampExpectedDaysInput('-3') === 0, '217 999→30, 음수→0 (계산 범위와 동일)');
  ok(clampExpectedDaysInput('4') === 4 && clampExpectedDaysInput('abc') === '', '217 정상 값 유지, 글자는 미확인');
  ok(/clampExpectedDaysInput\(e\.target\.value\)/.test(estimateTab)
    && /clampExpectedDaysInput\(e\.target\.value\)/.test(infoTab),
  '217 식별 질문·정보 탭 두 입력 모두 정규화');
}

// ── 218 추가 작업 합의 체크박스 ──
{
  ok(/type="checkbox" className="h-6 w-6 shrink-0" checked=\{extra\.agreed\}/.test(lineEditor),
    '218 합의 체크박스 24px (햇빛·장갑에서 상태 확인)');
  ok(/min-h-12 items-center gap-2\.5 text-sm font-bold text-ink/.test(lineEditor),
    '218 합의 문구 크고 진하게 (돈 합의 표시)');
  const bare = files.filter((p) => /type="checkbox"(?! className)/.test(readFileSync(p, 'utf8')));
  ok(bare.length === 0, '218 크기 없는 체크박스 0');
}

// ── 219 필터 팝오버 막다른 길 ──
{
  ok(!/<details className="group relative">/.test(home), '219 details 팝오버 제거 (밖 눌러도 안 닫히던 것)');
  ok(/aria-expanded=\{filterOpen\}/.test(home) && /setFilterOpen\(\(v\) => !v\)/.test(home),
    '219 필터 버튼 펼침 상태 표시·토글');
  ok(/pointerdown/.test(home) && /filterRef\.current\.contains/.test(home)
    && /e\.key === 'Escape'/.test(home),
  '219 밖 누르기·Esc로 닫힘');
  ok(/max-w-\[calc\(100vw-2rem\)\]/.test(home), '219 좁은 폰에서 팝오버 화면 밖으로 안 넘침');
  ok(/resetFilters\(\); setFilterOpen\(false\)/.test(home), '219 초기화하면 팝오버도 닫힘');
}

// ── 220 죽은 코드 제거 + 케이스 0건 ──
{
  ok(!existsSync(new URL('../src/lib/ai.js', import.meta.url)),
    '220 아무도 안 쓰는 ai.js 제거 (타임아웃 없는 호출·키 주소 패턴)');
  const refs = files.filter((p) => /analyzeWithGemini|lib\/ai\.js/.test(readFileSync(p, 'utf8')));
  ok(refs.length === 0, '220 ai.js 참조 0');
  const extra = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra37.json', import.meta.url), 'utf8'));
  ok(extra.cases.length === 0 && extra.meta.new === 0 && extra.meta.round === 220,
    '220 케이스 신규 0건 정직 기록 (extra37)');
  ok(JSON.stringify(POOL_META).includes('686'), '220 풀 686 유지');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `220 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 220 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `220 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `220 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice,
      `220 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `220 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round216-220 total ${n} checks passed`);
