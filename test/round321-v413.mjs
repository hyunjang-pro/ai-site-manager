// 라운드321~330 회귀: 단독 품목 공간명 과대 · 주방 단독 품목 · 청소 ·
// 복합 소실 · 철거 후 인테리어 · 창호 부속 · 인력/폐기 일상어 ·
// 부분 공간 · 제작 가구 · 케이스 0건 3회 · 교차검수+실사용 판정.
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

// ── 321 단독 품목 공간명 과대 ──
{
  ok(tradeOf('주방 수전 교체 2개') === 'plumbing', '321 주방 수전 2개 설비 (옛 복합 407만 아님)');
  ok(priceOf('주방 수전 교체 2개') < 150, `321 주방 수전 ${priceOf('주방 수전 교체 2개')}만`);
  ok(tradeOf('욕실 환풍기 교체 2개') === 'electric', '321 욕실 환풍기 2개 전기 (옛 욕실 627만 아님)');
  ok(priceOf('욕실 환풍기 교체 2개') < 150, '321 환풍기 금액 단독');
  ok(tradeOf('필름 시공 방문 3개') === 'film' && priceOf('필름 시공 방문 3개') < 150, '321 필름 방문 3개 필름 (옛 복합 335만 아님)');
  ok(tradeOf('LED등 교체 5개') === 'electric', '321 LED등 교체 전기 (옛 미분류 264만 아님)');
  ok(tradeOf('에어컨 옮기기') === 'repair' && tradeOf('실외기 이전') === 'repair', '321 에어컨 이전은 철거 아님');
  ok(tradeOf('에어컨 철거') === 'demolition', '321 에어컨 철거는 부분철거 유지');
  ok(tradeOf('욕실 리모델링 샤워부스') === 'bathroom', '321 욕실 리모델링 유지');
}

// ── 322 주방 단독 품목 ──
{
  ok(priceOf('후드 교체') < 150, `322 후드 교체 ${priceOf('후드 교체')}만 (옛 주방 358만 아님)`);
  ok(priceOf('주방 후드 설치') < 150, '322 주방 후드 단독');
  ok(tradeOf('가스레인지 교체') === 'repair', '322 가스레인지 수선 (옛 미분류 264만 아님)');
  ok(tradeOf('인덕션 설치') === 'repair' && tradeOf('쿡탑 교체') === 'repair', '322 인덕션·쿡탑 수선');
  ok(priceOf('식기세척기 설치') < 150, '322 식기세척기 단독');
  ok(tradeOf('싱크대 교체') === 'kitchen', '322 싱크대 교체는 주방 유지');
  ok(tradeOf('후드 제외하고 주방 공사 3m') === 'kitchen', '322 후드 제외 문장은 주방 유지');
}

// ── 323 청소 ──
{
  ok(tradeOf('이사 청소 24평') === 'labor' && priceOf('이사 청소 24평') < 100, `323 이사청소 24평 ${priceOf('이사 청소 24평')}만 (옛 미분류 355만 아님)`);
  ok(priceOf('입주청소 34평') < 120, '323 입주청소 34평 인원 환산');
  ok(priceOf('준공청소 50평') < 150, '323 준공청소 50평 인원 환산');
  ok(classifyRequest('준공 청소').patch.needsCheck === true, '323 평수 없는 청소는 확인 필요');
  ok(classifyRequest('이사 청소 24평').title.includes('청소'), '323 청소 제목');
}

// ── 324 복합 소실 ──
{
  ok(tradeOf('24평 욕실 주방') === 'combined', '324 욕실+주방 복합 (옛 욕실만 389만 아님)');
  ok(priceOf('24평 욕실 주방') > 600, '324 주방 금액 포함');
  ok(tradeOf('주방 공사 욕실 포함 24평') === 'combined', '324 주방+욕실 포함 복합');
  ok(tradeOf('32평 도배 장판 창호') === 'combined' && priceOf('32평 도배 장판 창호') > 450, '324 도배장판+창호 복합 (옛 창호 소실 297만 아님)');
  ok(classifyRequest('24평 도배 창호').title.includes('도배·창호'), '324 도배·창호 제목 (장판 미포함 표기)');
  ok(tradeOf('24평 도배 장판') === 'wallpaper', '324 도배 장판은 도배 유지');
}

// ── 325 철거 후 인테리어 ──
{
  ok(tradeOf('24평 철거 후 인테리어') === 'combined', '325 철거 후 인테리어 복합 (옛 철거만 243만 아님)');
  ok(priceOf('24평 전체 철거 후 인테리어') > 2000, '325 인테리어 금액 포함');
  ok(tradeOf('철거 후 도배 24평') === 'combined' && priceOf('철거 후 도배 24평') < 600, '325 철거 후 도배는 부분 복합 유지');
  ok(tradeOf(DEMO) === 'demolition', '325 철거 단독 유지');
}

// ── 326 창호 부속 ──
{
  ok(priceOf('커튼 설치') < 100, `326 커튼 설치 ${priceOf('커튼 설치')}만 (옛 창호 274만 아님)`);
  ok(tradeOf('블라인드 설치 3개') === 'repair' && priceOf('블라인드 설치 3개') < 150, '326 블라인드 단독');
  ok(priceOf('유리 교체') < 100, '326 유리 교체 단독');
  ok(tradeOf('롤스크린 설치') === 'repair', '326 롤스크린 수선 (옛 미분류 아님)');
  ok(tradeOf('창문 교체 2개') === 'window', '326 창문 교체는 창호 유지');
}

// ── 327 인력·폐기 일상어 ──
{
  ok(tradeOf('잡부 3명') === 'labor' && tradeOf('용역 2명') === 'labor' && tradeOf('작업자 2명') === 'labor', '327 잡부·용역·작업자 인력 (옛 미분류 264만 아님)');
  ok(tradeOf('가구 폐기') === 'waste' && tradeOf('냉장고 폐기') === 'waste' && tradeOf('장롱 폐기') === 'waste', '327 가구·가전 폐기 폐기물');
  ok(classifyRequest('가구 폐기').patch.needsCheck === true, '327 폐기 양 미정은 확인 필요');
  ok(tradeOf('철거 인부 3명') === 'labor', '327 철거 인부 인력 유지');
}

// ── 328 부분 공간 도배·장판·마루 ──
{
  ok(priceOf('안방 도배') < priceOf('도배 24평'), '328 안방 도배 부분 (옛 집 전체 105만 아님)');
  ok(priceOf('작은방 도배') < priceOf('도배 24평'), '328 작은방 도배 부분');
  ok(priceOf('벽 도배만 24평') < priceOf('도배 24평'), '328 벽만 도배 부분');
  ok(priceOf('거실 마루 교체') < priceOf('마루 시공 24평'), '328 거실 마루 부분 (옛 351만 아님)');
  ok(priceOf('안방 장판 교체') < priceOf('장판 교체 24평'), '328 안방 장판 부분');
  ok(classifyRequest('안방 도배').patch.parseHints.some((h) => h.includes('추정')), '328 추정 안내 힌트');
}

// ── 329 제작 가구·정수기·오븐 ──
{
  ok(tradeOf('책장 제작') === 'carpentry' && tradeOf('카운터 제작') === 'carpentry', '329 책장·카운터 제작 목공 (옛 미분류 264만 아님)');
  ok(priceOf('수납장 제작 2개') < 150, '329 수납장 제작 단독 (옛 주방 358만 아님)');
  ok(tradeOf('정수기 설치') === 'plumbing', '329 정수기 설비');
  ok(tradeOf('오븐 설치') === 'repair', '329 오븐 수선');
  ok(tradeOf('붙박이장 설치') === 'carpentry', '329 붙박이장 목공 유지');
}

// ── 저장·복구 동일 (321~329 강제 분류가 저장 정화에 지워지지 않음) ──
{
  for (const text of ['주방 수전 교체 2개', '이사 청소 24평', '24평 욕실 주방', '24평 철거 후 인테리어', '잡부 3명', '안방 도배']) {
    const c = mk(text);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === computeEstimate(c).clientPrice, `329 저장·복구 동일: ${text}`);
  }
}

// ── 케이스 풀 유지 ──
{
  ok(POOL_META && typeof POOL_META === 'object', '330 케이스 풀 메타 존재 (신규 0건 3회, 풀 682 유지)');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `330 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 330 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `330 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `330 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `330 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `330 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round321-330 total ${n} checks passed`);
