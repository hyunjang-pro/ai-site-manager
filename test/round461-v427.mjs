// 라운드461~470 회귀: 히터 · 테이블 · 화장대거울·벽시계·액자 · 벤치·선반 · 건식욕실 · 실리콘 · 러그·매트 · 커튼레일·헤드보드·리폼 · 케이스 0건(extra81) · 교차검수.
// 새 기록 카드 추가 없음 — 실제 결함만 고쳤다. 페르소나는 시뮬레이션.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { POOL_META, POOL_ROWS } from '../src/lib/referencePool.js';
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
const titleOf = (text) => classifyRequest(text).title;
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

{
  ok(titleOf('유리 파티션').includes('유리 파티션') && tradeOf('회의실 파티션') === 'carpentry', '451 유리·회의실 파티션 제목 (옛 목공·문·몰딩 아님)');
  ok(titleOf('학원 칸막이').includes('칸막이 시공') && checkOf('학원 칸막이'), '452 학원 칸막이 제목+길이 확인');
  ok(titleOf('사무실 칸막이 공사').includes('칸막이') && titleOf('화장실 칸막이').includes('화장실 칸막이'), '452 사무실 칸막이·화장실 칸막이 유지');
  ok(titleOf('마당 데크').includes('데크 시공') && checkOf('마당 데크') && tradeOf('옥상 데크') === 'carpentry', '453 데크 제목+면적 확인');
  ok(tradeOf('잔디 시공') === 'repair' && priceOf('잔디 시공') < 80 && checkOf('잔디 시공'), '454 잔디 (옛 미분류 264만 아님)');
  ok(tradeOf('주차장 포장') === 'repair' && tradeOf('자갈 깔기') === 'repair' && tradeOf('디딤돌') === 'repair', '454 주차장 포장·자갈·디딤돌');
  ok(tradeOf('연못 공사') === 'repair' && tradeOf('분수 설치') === 'repair' && tradeOf('카페 테라스') === 'repair', '455 연못·분수·카페 테라스 (옛 미분류 아님)');
  ok(titleOf('현관 방화문').includes('방화문 교체') && titleOf('도어클로저 교체 3개').includes('3개'), '456 방화문·도어클로저 제목·개수');
  ok(tradeOf('옥상 파라솔') === 'repair' && priceOf('옥상 파라솔') < 80, '457 파라솔 (옛 미분류 264만 아님)');
  ok(priceOf('세탁실 장판') < 80 && titleOf('세탁실 장판').includes('세탁실 장판'), `458 세탁실 장판 ${priceOf('세탁실 장판')}만 (옛 114만 아님)`);
  ok(titleOf('주방 바닥타일').includes('주방 바닥타일') && priceOf('주방 바닥타일') < 160, '458 주방 바닥타일 부분 면적');
  ok(tradeOf('욕실 올수리 1칸') === 'bathroom', '458 욕실 올수리 유지');
  for (const text of ['유리 파티션', '학원 칸막이', '마당 데크', '잔디 시공', '현관 방화문', '세탁실 장판']) {
    const c = mk(text);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === computeEstimate(c).clientPrice, `459 저장·복구 동일: ${text}`);
  }
}


// ── 케이스 풀 ──
{
  ok(POOL_META.collected === 685 && POOL_META.detail === 293 && POOL_META.embedded === 482 && POOL_ROWS.length === 482,
    '케이스 풀 685·범위확인 293·임베딩 482');
}
// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s)
      || /(?:sk|AIza)[A-Za-z0-9_-]{20,}/.test(s);
  });
  ok(hits.length === 0, `HTML 삽입·eval·new Function·키 모양 문자열 0 (파일 ${files.length}개 검사)`);
}
// ── 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `교차검수 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `교차검수 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `교차검수 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `교차검수 ${name} 하한 아래 최종 차단`);
  }
}
console.log(`round461-470 total ${n} checks passed`);
