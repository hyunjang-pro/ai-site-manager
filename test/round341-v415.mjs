// 라운드341~350 회귀: 수납장 공간명 과대 · 도배지/타일/샷시/도기 철거 단독 ·
// 부분 보수 과대 · 창호 제외 강등/그대로 부정/재설치 소실 · 일상어 미분류 ·
// 폐기·가전 설치 오독 · 개수 오독(경첩·중문·수전) · 폰트 밀도+낡은 UI 검사 ·
// 케이스 0건 3회 · 교차검수+실사용 판정.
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

// ── 341 수납장 공간명 과대 ──
{
  ok(tradeOf('욕실 수납장 교체') === 'repair' && priceOf('욕실 수납장 교체') < 100,
    `341 욕실 수납장 단독 ${priceOf('욕실 수납장 교체')}만 (옛 복합 721만 아님)`);
  ok(tradeOf('주방 수납장 교체') === 'repair' && priceOf('주방 수납장 교체') < 100,
    `341 주방 수납장 단독 ${priceOf('주방 수납장 교체')}만 (옛 주방 358만 아님)`);
  ok(tradeOf('욕실 거울장 교체') === 'repair' && tradeOf('수건장 교체') === 'repair', '341 거울장·수건장 단독');
  ok(tradeOf('안전바 설치 욕실') === 'repair' && priceOf('안전바 설치 욕실') < 100, '341 안전바 단독 (옛 욕실 313만 아님)');
  ok(tradeOf('싱크대 개수대 교체') === 'repair', '341 개수대 단독 (옛 주방 전체 아님)');
  ok(tradeOf('수납장 제작') === 'carpentry' && tradeOf('욕실 올수리 1칸') === 'bathroom', '341 제작 가구·욕실 올수리 유지');
}

// ── 342 철거 단독 품목 ──
{
  ok(tradeOf('도배지 철거 24평') === 'demolition' && priceOf('도배지 철거 24평') < 120,
    `342 도배지 철거 ${priceOf('도배지 철거 24평')}만 (옛 복합 370만 아님)`);
  ok(tradeOf('타일 철거 욕실') === 'demolition' && priceOf('타일 철거 욕실') < 80,
    `342 타일 철거 ${priceOf('타일 철거 욕실')}만 (옛 욕실 117만 아님)`);
  ok(priceOf('샷시 철거 24평') > priceOf('창호 철거') && priceOf('샷시 철거 24평') < 120,
    `342 샷시 철거 24평 ${priceOf('샷시 철거 24평')}만 (옛 1짝 20만 과소 아님)`);
  ok(priceOf('변기 철거') < 60 && priceOf('세면대 철거') < 60 && priceOf('수전 철거') < 60 && priceOf('유리 철거') < 60,
    '342 도기·수전·유리 철거 단독 (옛 일반 철거 178만 아님)');
  ok(priceOf('변기 철거 2개') > priceOf('변기 철거'), '342 철거 동사 뒤 개수 반영');
  ok(tradeOf('변기 교체') === 'bathroom' && tradeOf('싱크대 철거') === 'demolition', '342 교체·싱크대 철거 유지');
}

// ── 343 부분 보수 과대 ──
{
  for (const t of ['타일 깨진 거 교체 욕실', '욕실 타일 부분 보수', '벽지 부분 보수', '마루 보수', '마루 부분 교체', '장판 부분 교체', '창문 수리']) {
    ok(tradeOf(t) === 'repair' && priceOf(t) < 100 && classifyRequest(t).patch.scopeCheck,
      `343 ${t} 부분 보수+확인 게이트 ${priceOf(t)}만`);
  }
  ok(tradeOf('마루 시공 24평') === 'wallpaper' && priceOf('마루 시공 24평') > 200, '343 마루 전체 시공 유지');
}

// ── 344 부정·제외·재설치 소실 ──
{
  ok(tradeOf('창호 제외 인테리어 24평') === 'combined' && priceOf('창호 제외 인테리어 24평') > 2000,
    `344 창호 제외 전체 ${priceOf('창호 제외 인테리어 24평')}만 (옛 맞춤 681만 강등 아님)`);
  ok(tradeOf('싱크대 그대로 도배 24평') === 'wallpaper' && priceOf('싱크대 그대로 도배 24평') < 200,
    '344 싱크대 그대로 도배만 (옛 복합 468만 아님)');
  ok(tradeOf('에어컨 철거 후 재설치') === 'repair' && priceOf('에어컨 철거 후 재설치') >= 40,
    '344 에어컨 철거 후 재설치 (옛 철거만 21만 아님)');
  ok(tradeOf('24평 도배 장판 싱크대 교체') === 'combined', '344 싱크대 교체 복합 유지');
}

// ── 346 일상어 미분류 ──
{
  ok(tradeOf('누수 탐지') === 'plumbing' && classifyRequest('누수 탐지').patch.scopeCheck, '346 누수 탐지 설비+게이트 (옛 미분류 307만 아님)');
  ok(tradeOf('벽 누수') === 'plumbing', '346 벽 누수 설비');
  for (const t of ['아트월 시공', '계단 난간 설치', '핸드레일 설치', '파고라 설치', '건조대 설치 베란다', '문선 교체']) {
    ok(tradeOf(t) !== 'unclassified' && priceOf(t) < 100, `346 ${t} 단독 ${priceOf(t)}만 (옛 미분류 264만 아님)`);
  }
  ok(tradeOf('트랩 교체') === 'plumbing' && tradeOf('접지 공사') === 'electric', '346 트랩·접지');
  ok(classifyRequest('조적 시공').patch.scopeCheck && classifyRequest('철골 시공').patch.scopeCheck
    && classifyRequest('방음 시공').patch.scopeCheck, '346 조적·철골·방음 전문 공사 확인 게이트');
  ok(tradeOf('석고보드 천장') === 'carpentry', '346 석고보드 천장 단독 표기');
  ok(tradeOf('에폭시 시공 20평') === 'repair' && classifyRequest('에폭시 시공 20평').title.includes('에폭시'),
    `346 에폭시 도장 ${priceOf('에폭시 시공 20평')}만 (옛 도배·장판 192만 오표기 아님)`);
  ok(tradeOf('카페 12평 바닥 에폭시 제거') === 'demolition', '346 에폭시 제거 철거 유지');
}

// ── 347 폐기·가전 설치 오독 ──
{
  ok(tradeOf('폐자재 처리 3톤') === 'waste' && priceOf('폐자재 처리 3톤') > 50, '347 폐자재 톤수 (옛 미분류 아님)');
  for (const t of ['매트리스 폐기', '건조기 폐기', '의자 폐기 10개']) {
    ok(tradeOf(t) === 'waste', `347 ${t} 폐기물 (옛 미분류 아님)`);
  }
  ok(tradeOf('세탁기 설치') === 'repair' && tradeOf('건조기 설치') === 'repair', '347 가전 설치 수선 (옛 폐기물·미분류 아님)');
  ok(tradeOf('냉장고 이전') === 'repair' && tradeOf('피아노 이전') === 'repair' && tradeOf('가구 이전') === 'repair', '347 이전 수선');
  ok(tradeOf('정화조 청소') === 'plumbing' && tradeOf('이사 청소 24평') === 'labor', '347 정화조 설비·이사 청소 유지');
}

// ── 348 개수 오독 ──
{
  const hinge = classifyRequest('경첩 교체 6개');
  ok(hinge.trade === 'carpentry' && hinge.patch.sizeUnit === '개소' && hinge.patch.sizeValue === '6',
    '348 경첩 개수 개소 (옛 6m 아님)');
  ok(priceOf('중문 2개 설치') > priceOf('중문 설치') * 1.5,
    `348 중문 2개 ${priceOf('중문 2개 설치')}만 > 1개 ${priceOf('중문 설치')}만 (옛 개수 소실 아님)`);
  ok(tradeOf('샤워헤드 교체') === 'plumbing' && !classifyRequest('세면대 수전 교체').patch.scopeCheck,
    '348 샤워헤드·세면대 수전 1개 함의 (옛 규모 미정·도기 오독 차단 아님)');
  ok(!classifyRequest('수전만 바꾸고 변기도 바꿔주세요').patch.scopeCheck, '348 수전+변기 합산 무게이트');
}

// ── 349 폰트 밀도 ──
{
  const src = files.map((p) => readFileSync(p, 'utf8')).join('\n');
  const countOf = (re) => (src.match(re) || []).length;
  const bold = countOf(/font-bold/g); const black = countOf(/font-black/g); const semibold = countOf(/font-semibold/g);
  // 예산 620→623 (2026-12-20 정확도 2·4단계 신규 UI 3건: 추측 토글 버튼 1, 욕실 가로·세로 입력 2 — 기존 입력 패턴과 동일)
  ok(bold <= 280 && black <= 32 && semibold <= 330 && bold + black + semibold <= 623,
    `349 굵은 글자 총량 ${bold}+${black}+${semibold}=${bold + black + semibold} (예산 623 이하)`);
}

// ── 저장·복구 동일 ──
{
  for (const text of ['욕실 수납장 교체', '도배지 철거 24평', '변기 철거 2개', '창호 제외 인테리어 24평', '에폭시 시공 20평', '중문 2개 설치']) {
    const c = mk(text);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === computeEstimate(c).clientPrice, `349 저장·복구 동일: ${text}`);
  }
}

// ── 케이스 풀 유지 ──
{
  ok(POOL_META.collected === 973 && POOL_META.detail === 543 && POOL_META.embedded === 712,
    '350 케이스 풀 973·범위확인 543·임베딩 712 유지 (신규 0건 3회)');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `350 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 350 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `350 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `350 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `350 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `350 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round341-350 total ${n} checks passed`);
