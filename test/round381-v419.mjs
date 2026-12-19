// 라운드381~390 회귀: 욕실 부속 공간명 과대 · 거울·유리 미분류 · 가구장
// 제작 미분류 · 함·점검구 · 센서등·비상등 · 소방 계열 · 열선 · 바닥재
// 종류 오독 · 문 종류/방음 bare · 케이스 0건 · 교차검수+실사용 판정.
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
const INTERNAL = ['원가', '하한', '안전선', '목표가', '남는 돈', '순익', '마진', '예비비'];
const mk = (text) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  return c;
};
const priceOf = (text) => computeEstimate(mk(text)).clientPrice;
const tradeOf = (text) => classifyRequest(text).trade;
const checkOf = (text) => classifyRequest(text).patch.needsCheck === true;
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




// ── 381 욕실 부속 공간명 과대 ──
{
  ok(tradeOf('욕조 수전') === 'plumbing' && priceOf('욕조 수전') < 80 && checkOf('욕조 수전'),
    `381 욕조 수전 ${priceOf('욕조 수전')}만 (옛 복합 414만 아님)`);
  ok(tradeOf('욕실 거울') === 'repair' && tradeOf('욕실 선반') === 'repair'
    && tradeOf('욕실 수건걸이') === 'repair' && tradeOf('욕실 비데') === 'repair'
    && tradeOf('주방 수건걸이') === 'repair', '381 욕실·주방 부속 (옛 358~389만 아님)');
  ok(tradeOf('욕실 올수리 1칸') === 'bathroom', '381 욕실 올수리 유지');
}

// ── 382 거울·유리 ──
{
  ok(tradeOf('현관 거울') === 'repair' && tradeOf('전신 거울') === 'repair'
    && tradeOf('거울 시공') === 'repair' && priceOf('전신 거울') < 80,
  '382 현관·전신 거울 (옛 미분류 174~264만 아님)');
  ok(tradeOf('유리 시공') === 'repair' && tradeOf('강화유리') === 'repair',
    '382 유리 시공·강화유리 (옛 창호 274만 아님)');
  ok(tradeOf('창호 교체 24평') === 'window', '382 창호 전체 유지');
}

// ── 383 가구장 제작 ──
{
  ok(tradeOf('서랍장 제작') === 'carpentry' && tradeOf('옷장 제작') === 'carpentry'
    && tradeOf('냉장고장') === 'carpentry' && tradeOf('현관장 제작') === 'carpentry',
  '383 서랍장·옷장·냉장고장·현관장 (옛 미분류 174~264만 아님)');
  ok(tradeOf('화장대 교체') === 'carpentry', '383 화장대 교체 (옛 폐기물 53만 아님)');
}

// ── 384 함·점검구 ──
{
  ok(tradeOf('계량기함') === 'electric' && tradeOf('통신함') === 'electric'
    && tradeOf('점검구 설치') === 'repair' && tradeOf('환기구 설치') === 'repair',
  '384 계량기함·통신함·점검구·환기구 (옛 미분류 264만 아님)');
}

// ── 385 센서등·비상등 ──
{
  ok(tradeOf('센서등 설치') === 'electric' && tradeOf('현관 센서등') === 'electric'
    && tradeOf('비상등 설치') === 'electric' && tradeOf('유도등 설치') === 'electric',
  '385 센서등·비상등·유도등 (옛 미분류 174~264만 아님)');
}

// ── 386 소방 계열 ──
{
  ok(tradeOf('소화기 설치') === 'electric' && tradeOf('스프링클러 설치') === 'electric'
    && tradeOf('소방 공사') === 'electric' && tradeOf('감지기 설치') === 'electric'
    && checkOf('소방 공사'), '386 소화기·스프링클러·소방·감지기 최소 추정+확인');
  ok(classifyRequest('소방 공사').patch.scopeCheck, '386 소방 범위 확인 게이트');
}

// ── 387 열선·보일러실 조명 ──
{
  ok(tradeOf('열선 설치') === 'electric' && tradeOf('히팅 케이블') === 'electric',
    '387 열선·히팅 케이블 (옛 미분류 264만 아님)');
  ok(tradeOf('보일러실 조명') === 'electric' && priceOf('보일러실 조명') < 80,
    `387 보일러실 조명 ${priceOf('보일러실 조명')}만 (옛 복합 113만 아님)`);
}

// ── 388 바닥재 종류 ──
{
  ok(tradeOf('PVC 타일') === 'wallpaper' && tradeOf('비닐 타일') === 'wallpaper'
    && tradeOf('카펫 시공') === 'wallpaper', '388 PVC·비닐 타일·카펫 (옛 타일·방수 175만/미분류 아님)');
  ok(tradeOf('셀프 레벨링') === 'plaster' && tradeOf('콘크리트 바닥') === 'plaster',
    '388 셀프 레벨링·콘크리트 바닥 (옛 미분류 아님)');
}

// ── 389 문 종류·방음 ──
{
  ok(tradeOf('유리문 설치') === 'carpentry' && priceOf('유리문 설치') < 80,
    `389 유리문 ${priceOf('유리문 설치')}만 (옛 창호 274만 아님)`);
  ok(tradeOf('자동문 수리') === 'carpentry' && tradeOf('접이식 문') === 'carpentry'
    && tradeOf('자바라 문') === 'carpentry', '389 자동문·접이식·자바라 문');
  ok(tradeOf('층간 방음') === 'repair' && tradeOf('벽 방음') === 'repair' && checkOf('층간 방음'),
    '389 층간·벽 방음 최소 추정+확인 (옛 미분류 아님)');
  ok(tradeOf('도배 장판 24평') === 'wallpaper' && tradeOf('간판 철거') === 'demolition',
    '389 도배·장판·간판 철거 유지');
}

// ── 저장·복구 동일 ──
{
  for (const text of ['욕조 수전', '전신 거울', '서랍장 제작', '센서등 설치', '소화기 설치', '유리문 설치']) {
    const c = mk(text);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === computeEstimate(c).clientPrice, `389 저장·복구 동일: ${text}`);
  }
}

// ── 케이스 풀 유지 ──
{
  ok(POOL_META.collected === 686 && POOL_META.detail === 294 && POOL_META.embedded === 483,
    '389 케이스 풀 686·범위확인 294·임베딩 483 유지 (신규 0건, extra73)');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `390 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 390 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `390 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `390 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `390 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `390 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round381-390 total ${n} checks passed`);
