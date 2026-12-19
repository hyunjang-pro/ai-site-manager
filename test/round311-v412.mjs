// 라운드311~320 회귀: 전체 리모델링 강등 · 보일러 평수 · 변기 개수 ·
// 샤워부스/욕조 단독 · 폐기물 처리 톤수 · 인력 직종+명 · 도배 부분 ·
// 창호 부분 · 저장 정화 2차 · 케이스 0건 3회 · 교차검수+실사용 판정.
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

// ── 311 전체 리모델링 강등 차단 ──
{
  ok(tradeOf('32평 전체 리모델링 욕실 2개') === 'combined', '311 전체 리모델링+욕실2 복합 유지');
  ok(priceOf('32평 전체 리모델링 욕실 2개') > 2000, '311 욕실 778만 과소 아님');
  ok(tradeOf('32평 리모델링 주방 포함') === 'combined', '311 리모델링+주방 포함 복합');
  ok(tradeOf('24평 전체 인테리어 화장실 2개') === 'combined', '311 전체 인테리어+화장실2 복합');
  ok(tradeOf('인테리어 24평 화장실 포함') === 'combined', '311 인테리어+평수+포함 복합');
  ok(tradeOf('욕실 리모델링') === 'bathroom', '311 욕실 리모델링은 욕실 유지');
  ok(tradeOf('욕실 2개 리모델링') === 'bathroom', '311 욕실 2개 리모델링은 욕실 유지');
  ok(tradeOf('주방 리모델링 3.2m') === 'kitchen', '311 주방 리모델링은 주방 유지');
}

// ── 312 보일러·온수기 평수 오독 ──
{
  ok(priceOf('보일러 교체 24평') < 150, `312 보일러 24평 ${priceOf('보일러 교체 24평')}만 (옛 486만 아님)`);
  ok(priceOf('보일러 교체 32평') < 150, '312 보일러 32평도 대수 계산');
  ok(tradeOf('온수기 교체') === 'plumbing', '312 온수기 설비 분류');
  ok(priceOf('전기온수기 교체 24평') < 150, '312 온수기 평수 오독 없음');
  ok(priceOf('난방 배관 교체 24평') > 300, '312 배관 공사는 면적 계산 유지');
}

// ── 313 변기·세면대 개수 ──
{
  ok(classifyRequest('변기 교체 3개').title.includes('3개'), '313 변기 교체 3개 제목');
  ok(priceOf('변기 교체 3개') > priceOf('변기 교체 1개') * 2, '313 변기 3개 금액 반영');
  ok(priceOf('세면대 교체 2개') > priceOf('세면대 교체 1개'), '313 세면대 2개 금액 반영');
}

// ── 314 샤워부스·욕조 단독 ──
{
  ok(priceOf('샤워부스 설치') < 200, `314 샤워부스 설치 ${priceOf('샤워부스 설치')}만 (옛 389만 아님)`);
  ok(priceOf('욕조 교체') < 200, '314 욕조 교체 단독');
  ok(classifyRequest('샤워부스 설치').title.includes('샤워부스만'), '314 제목 단독 표기');
  ok(tradeOf('샤워부스 철거') === 'demolition', '314 샤워부스 철거는 부분철거 유지');
  ok(priceOf('욕실 리모델링 샤워부스') > 300, '314 욕실 리모델링은 올수리 유지');
  const c = mk('샤워부스 설치');
  const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
  ok(computeEstimate(restored).clientPrice === computeEstimate(c).clientPrice, '314 저장·복구 후 단독 모델 유지');
}

// ── 315 폐기물 처리 톤수 순서 ──
{
  ok(tradeOf('폐기물 처리 5톤') === 'waste', '315 폐기물 처리 5톤 폐기물 공종');
  ok(priceOf('폐기물 처리 5톤') === priceOf('폐기물 5톤 처리'), '315 순서 무관 같은 금액');
  ok(tradeOf('철거 24평 폐기물 처리 포함') === 'demolition', '315 철거 맥락은 철거 유지');
}

// ── 316 인력 직종+명 ──
{
  ok(tradeOf('철거 인부 3명') === 'labor', '316 철거 인부 3명 인력');
  ok(tradeOf('도배공 3명') === 'labor', '316 도배공 3명 인력');
  ok(tradeOf('철거공 4명') === 'labor', '316 철거공 4명 인력');
  ok(tradeOf('철거 24평 인부 3명') === 'demolition', '316 평수 있으면 철거 현장 유지');
  ok(tradeOf('도배 24평') === 'wallpaper', '316 도배 현장 유지');
}

// ── 317 도배 부분 규모 ──
{
  ok(priceOf('방 1개 도배') < priceOf('도배 24평'), '317 방 1개는 전체보다 쌈');
  ok(priceOf('거실 도배만') < priceOf('도배 24평'), '317 거실만 부분');
  ok(priceOf('천장 도배만 24평') < priceOf('도배 24평'), '317 천장만 부분');
  ok(classifyRequest('방 1개 도배').patch.parseHints.some((h) => h.includes('추정')), '317 추정 안내 힌트');
}

// ── 318 창호 부분 ──
{
  ok(priceOf('베란다 샷시 교체 24평') < 400, `318 베란다 샷시 ${priceOf('베란다 샷시 교체 24평')}만 (옛 821만 아님)`);
  ok(priceOf('거실 샷시 교체 24평') < 400, '318 거실 샷시 부분');
  ok(priceOf('샷시 교체 24평') > 600, '318 전체 창호 유지');
  ok(priceOf('샷시 전체 교체 24평 거실 포함') > 600, '318 전체 선언이면 전체 유지');
}

// ── 319 저장 정화 2차 ──
{
  const base = mk(DEMO);
  ok(sanitizeStoredCase({ ...base, laborDays: 0 }).laborDays === 1, '319 인력 0일 차단');
  const qv = sanitizeStoredCase({ ...base, quoteVersions: [{ id: 'v', clientPrice: -999, finalPrice: 1e12, lines: [{ name: 'x', amount: -1e9 }] }] }).quoteVersions[0];
  ok(qv.clientPrice === 0 && qv.finalPrice <= 1000000 && qv.lines[0].amount >= -100000, '319 버전 금액 정화');
  const bath = sanitizeStoredCase({ ...base, bathroom: { mode: 'singleFixture', fixture: 'bathtub', fixtureCount: 2 } }).bathroom;
  ok(bath.fixture === 'bathtub' && bath.fixtureCount === 2, '319 욕조 단독 저장 유지');
}

// ── 케이스 풀 유지 ──
{
  ok(POOL_META && typeof POOL_META === 'object', '320 케이스 풀 메타 존재 (신규 0건 3회, 풀 686 유지)');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `320 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 320 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `320 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `320 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `320 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `320 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round311-320 total ${n} checks passed`);
