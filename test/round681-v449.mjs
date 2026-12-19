// 라운드681~690 전수 크리틱 16차: 일상 동사·남기고 반전·전체 없는 인테리어·층수 오독.
// 페르소나·점수는 시뮬레이션.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { POOL_META } from '../src/lib/referencePool.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const mk = (text) => { const r = classifyRequest(text); const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title, rawInput: text, notes: text } }); c.calibrationVersion = 3; return c; };
const price = (text) => computeEstimate(mk(text)).clientPrice;

// 681 일상 동사
ok(price('후드 바꿔주세요') === 42 && price('후드 바꿀래요') === 42, '681 후드 바꿔 42');
ok(price('변기 바꿔주세요') === 71 && price('세면대 바꿔주세요') === 64, '681 도기 바꿔 단독가');
ok(price('세면대만 바꿔주세요 변기는 말고요') === 64, '681 세면대만 바꿔');
// 682 남기고 반전
ok(price('싱크대만 남기고 24평 철거') === 243, '682 싱크대 남기고 전체철거');
ok(price('샷시만 남기고 24평 철거') === 243 && price('욕실만 남기고 24평 철거') === 243, '682 샷시·욕실 남기고');
// 683 전체 없는 인테리어
ok(price('32평 인테리어') === price('32평 전체 인테리어'), '683 평수 인테리어=전체');
ok(price('24평 인테리어인데 주방은 제외하고 도배 장판만 해주세요') === 215, '683 세부 선언 유지');
// 684 층수 오독
ok(price('2층 변기 교체') === 71 && price('3층 세면대 교체') === 64, '684 층수 도기');
ok(price('2층 도배 24평') === 105 && price('3층 철거 24평') === 243, '684 층수 도배·철거');
// 685 단독 품목+평수·개수 선언
ok(price('수전만 교체 24평') === 51, '685 수전만 평수 과대 해소');
ok(price('24평 아파트인데 변기만 바꿔주세요') === 71, '685 변기만 아파트 보양 미포함');
ok(price('32평 도배 장판 해주세요 화장실은 2개예요') === 297, '685 화장실 개수 선언');
// 686 부정·한정
ok(price('변기 교체 말고 세면대만 바꿔주세요') === 64, '686 말고 부정');
ok(price('욕실 리모델링 견적인데 변기만요') === 71, '686 리모델링 변기만');
ok(price('욕실 타일 떨어졌어요 몇 장만 붙여주세요') === 42, '686 타일 몇 장만');
ok(price('욕실 철거만 해주세요 시공은 다른 업체가 해요') === 72 && price('욕실 1칸만 철거') === 72, '686 욕실 철거만');
ok(price('장판 24평인데 주방이랑 욕실은 빼고요') === 114, '686 연결 제외');
// 687 철거하고 새로·상판 어순·부분 수선
ok(price('욕실 철거하고 타일 변기 세면대 새로 해주세요 1칸') === 389, '687 욕실 철거+새로 리모델링');
ok(price('싱크대 뜯고 새걸로 3m 달아주세요') === 341, '687 싱크대 뜯고 새걸로');
ok(price('상판만 바꿔주세요 싱크대') === 133, '687 상판만 어순');
ok(price('싱크대 서랍만 교체') === 42 && price('상부장만 새로 달아주세요 3m') === 42, '687 서랍·상부장 부분수선');
ok(price('욕실 1칸 변기 1개 세면대 1개만 교체') === 101, '687 도기 개수 한정');
// 교차검수 전 흐름
for (const [name, text] of [['철거', '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다'],
  ['주방', '포항 32평 아파트 주방 싱크대 교체 견적요'],
  ['복합', '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음'],
  ['폐기물', '안동 폐기물 2.5톤 한 차 치워주세요']]) {
  const c = mk(text); const cc = computeEstimate(c);
  const txt = quoteText(buildQuote(c, cc, null, null), cc);
  ok(copyGateForText(txt).ok && showModelLeaks(buildShowModel(c, cc, null, null)).length === 0, `전수 ${name} 누출 0`);
  ok(computeEstimate(sanitizeStoredCase(JSON.parse(JSON.stringify(c)))).clientPrice === cc.clientPrice, `전수 ${name} 저장·복구 동일`);
}
ok(POOL_META.collected === 685 && POOL_META.detail === 293 && POOL_META.embedded === 482, '케이스 풀 유지');
{
  const root = new URL('../src/', import.meta.url).pathname; const files = [];
  const walk = (dir) => { for (const name of readdirSync(dir)) { const p = join(dir, name); if (statSync(p).isDirectory()) walk(p); else if (/\.(js|jsx)$/.test(name)) files.push(p); } };
  walk(root);
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  ok(files.filter((p) => { const s = readFileSync(p, 'utf8'); return s.includes(sink) || /\beval\s*\(/.test(s) || /(?:sk|AIza)[A-Za-z0-9_-]{20,}/.test(s); }).length === 0, '위험 패턴 0');
}
console.log(`round681-690 total ${n} checks passed`);
