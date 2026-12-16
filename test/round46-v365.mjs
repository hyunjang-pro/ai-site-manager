// 라운드46~50: 케이스 extra6a/b/c 임베딩 + 적자 회피 하한·목표가
import assert from 'node:assert/strict';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { POOL_META, POOL_ROWS } from '../src/lib/referencePool.js';
let n = 0; const ok = (name, cond, extra = '') => { n++; assert.ok(cond, `${name} ${extra}`); console.log(`ok ${n} - ${name}`); };
function intake(text) { const r = classifyRequest(text); const c = composeCase({ trade: r.trade, patch: r.patch }); c.notes = text; c.rawInput = text; return { c, calc: computeEstimate(c) }; }

// 풀 585→638 · 범위확인 193→246 · 임베딩 384→437 (extra6a 17 + extra6b 20 + extra6c 16)
ok('풀 638/437/246/191', POOL_META.collected === 638 && POOL_META.embedded === 437
  && POOL_META.detail === 246 && POOL_META.nodetail === 191 && POOL_ROWS.length === 437, JSON.stringify(POOL_META));
const newRows = POOL_ROWS.filter((r) => /^X6[ABC]-/.test(r[0]));
ok('신규 53건 전부 범위확인 임베딩', newRows.length === 53 && newRows.every((r) => r[11] === 1));
ok('경북 범위확인 신규 확보', newRows.filter((r) => /포항|구미/.test(r[7])).length >= 15,
  newRows.filter((r) => /포항|구미/.test(r[7])).map((r) => r[0]).join(','));
ok('신규 행 개인정보·URL 없음', newRows.every((r) => !/https?:|01[016789]-/.test(`${r[13]} ${r[14]}`)));

// 하한 = 예비비 포함 원가 ÷ 0.92 (최소마진 8%)
{
  const { calc } = intake('아파트 24평 전체 철거해주세요 폐기물 포함');
  ok('floorPrice 노출', calc.floorPrice === Math.ceil(calc.costWithBuffer / 0.92), `${calc.floorPrice}/${calc.costWithBuffer}`);
  ok('앱 견적은 하한 아래로 안 감', calc.suggestedPrice >= calc.floorPrice || calc.suggestedPrice >= calc.minimumDefense,
    `${calc.suggestedPrice} < ${calc.floorPrice}`);
  ok('belowFloor 기본 false', calc.belowFloor === (calc.clientPrice < calc.floorPrice));
}
// 직접 입력가가 하한 아래면 belowFloor 경고 상태
{
  const { c } = intake('아파트 24평 전체 철거해주세요 폐기물 포함');
  c.customClientPrice = 100; // 100만원 — 하한 아래
  const calc = computeEstimate(c);
  ok('하한 아래 입력 감지', calc.belowFloor === true && calc.floorPrice > 100, `${calc.floorPrice}`);
}
// 목표가: 구간 안, 점추정 이상, 신뢰도 낮음이면 숨김
{
  const { calc } = intake('아파트 24평 전체 철거해주세요 폐기물 포함 이틀 걸려요');
  const iv = calc.interval;
  if (iv.confidence.level === 'low') ok('신뢰도 낮음 목표가 숨김', iv.targetPrice === null);
  else ok('목표가 구간 내 클램프', iv.targetPrice >= iv.median && iv.targetPrice <= iv.typicalHigh, `${iv.targetPrice}`);
}
console.log(`round46 ${n} checks passed`);

// AI 키 공유 링크 (가짜 키)
{
  const { encodeKeyLink, decodeKeyLink, readKeyHash, KEY_LINK_TTL_MS } = await import('../src/lib/keyShare.js');
  const fake = 'FAKE-KEY-for-test-only';
  const code = encodeKeyLink(fake, 1000000);
  ok('키 링크 왕복', decodeKeyLink(code, 1000000 + 1000).key === fake);
  ok('만료 후 거부', decodeKeyLink(code, 1000000 + KEY_LINK_TTL_MS + 1).error === 'expired');
  ok('깨진 코드 거부', decodeKeyLink('@@@', 1000000).error === 'invalid');
  ok('해시 읽기', readKeyHash(`#key=${code}`) === code && readKeyHash('#share=x') === '');
  ok('빈 키 링크 없음', encodeKeyLink('') === '');
  const qrcode = (await import('../src/lib/vendor/qrcode.js')).default;
  const qr = qrcode(0, 'M'); qr.addData(`https://example.com/#key=${code}`); qr.make();
  ok('QR 생성', qr.getModuleCount() > 20 && qr.createSvgTag({ cellSize: 4 }).includes('<svg'));
}
console.log(`round46 total ${n} checks passed`);
