// 라운드561~570 전수 크리틱 4차: 부른금액 문자열·백업 비밀키 변형·병합 입금 합집합.
// 페르소나·점수는 시뮬레이션.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { buildBackup, backupHasSecrets } from '../src/lib/backup.js';
import { applyMerge, analyzeMerge } from '../src/lib/merge.js';
import { paidOf } from '../src/lib/payments.js';
import { makeGateBypass } from '../src/lib/gateBypass.js';
import { POOL_META } from '../src/lib/referencePool.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const mk = (text) => { const r = classifyRequest(text); const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title, rawInput: text, notes: text } }); c.calibrationVersion = 3; return c; };
const DEMO = '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다';

// 561 부른 금액·직접 지정가 문자열 표기 (옛 앱 계산가로 되돌아감)
{
  const c = mk(DEMO);
  for (const cp of ['300만원', '삼백만원', '3,000,000원']) {
    ok(computeEstimate({ ...c, calledPrice: cp }).clientPrice === 300, `561 calledPrice ${cp}`);
  }
  ok(computeEstimate({ ...c, calledPrice: '1억' }).clientPrice === 10000, '561 calledPrice 1억');
  ok(computeEstimate({ ...c, calledPrice: '500만원' }).clientPrice === 500, '561 부른 500만 과소 발송 차단');
  const auto = computeEstimate(c).clientPrice;
  ok(computeEstimate({ ...c, calledPrice: '0' }).clientPrice === auto
    && computeEstimate({ ...c, calledPrice: '-100' }).clientPrice === auto, '561 0·음수 부른금액은 앱 계산가');
  ok(computeEstimate({ ...c, customClientPrice: '400만원' }).clientPrice === 400, '561 customClientPrice 문자열');
  ok(computeEstimate({ ...c, customClientPrice: '0' }).clientPrice === auto, '561 custom 0원 차단');
}
// 562 백업 비밀키 이름 변형
{
  const bk = buildBackup({
    settings: { geminiApiKey: 'A'.repeat(20), api_key: 'B', accessToken: 'C', pinCode: '1234', theme: 'dark' },
    cases: [{ id: 'x', subsidyApplicant: { bizNumber: '123-45' }, supplier: { accountNo: '999' } }],
  });
  const s = JSON.stringify(bk);
  ok(!s.includes('A'.repeat(20)) && !s.includes('123-45') && !s.includes('999') && bk.settings.theme === 'dark', '562 비밀키 변형 제거');
  ok(backupHasSecrets(bk) === false && backupHasSecrets({ geminiApiKey: 'x' }) === true, '562 backupHasSecrets 변형 감지');
}
// 563 병합 입금·합의 기록 합집합 (옛 어느 쪽을 골라도 다른 폰 입금 소실)
{
  const c = mk('안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음');
  const a = JSON.parse(JSON.stringify(c)); const b = JSON.parse(JSON.stringify(c));
  a.paymentsLog = [{ id: 'p1', amount: 100, date: '2026-12-01', memo: '계약금', kind: 'deposit' }];
  b.paymentsLog = [{ id: 'p2', amount: 50, date: '2026-12-02', memo: '중도금', kind: 'mid' }];
  a.changeLogs = [{ id: 'ch1', amount: 17, agreed: true, text: '문틀 교체' }];
  b.changeLogs = [{ id: 'ch2', amount: 30, agreed: true, text: '조명 추가' }];
  ok(paidOf(applyMerge([a], [b], {})[0]) === 150, '563 병합 current 입금 합집합');
  ok(paidOf(applyMerge([a], [b], { [c.id]: 'incoming' })[0]) === 150, '563 병합 incoming 입금 합집합');
  const merged = applyMerge([a], [b], {})[0];
  ok(merged.changeLogs.length === 2, '563 합의 추가금 합집합');
  const a2 = JSON.parse(JSON.stringify(c)); const b2 = JSON.parse(JSON.stringify(c));
  a2.paymentsLog = [{ id: 'p1', amount: 100, date: '2026-12-01', memo: '계약금', kind: 'deposit' }];
  b2.paymentsLog = [{ id: 'p1', amount: 120, date: '2026-12-01', memo: '계약금', kind: 'deposit' }];
  ok(paidOf(applyMerge([a2], [b2], { [c.id]: 'incoming' })[0]) === 120, '563 같은 id는 고른 쪽 금액');
  ok(analyzeMerge([a], [b]).conflicts.length === 1, '563 충돌 감지 유지');
}
// 교차검수: 전 흐름 누출·저장복구·게이트 우회 바인딩
for (const [name, text] of [['철거', DEMO],
  ['욕실', '구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음'],
  ['복합', '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음'],
  ['폐기물', '안동 폐기물 2.5톤 한 차 치워주세요'],
  ['인력', '안동 타일공 2명 3일 보내주세요']]) {
  const c = mk(text); const calc = computeEstimate(c);
  const txt = quoteText(buildQuote(c, calc, null, null), calc);
  ok(copyGateForText(txt).ok && showModelLeaks(buildShowModel(c, calc, null, null)).length === 0, `전수 ${name} 누출 0`);
  ok(computeEstimate(sanitizeStoredCase(JSON.parse(JSON.stringify(c)))).clientPrice === calc.clientPrice, `전수 ${name} 저장·복구 동일`);
}
{
  const c = mk(DEMO); const cheap = { ...c, finalQuote: true, calledPrice: '200' };
  const calc = computeEstimate(cheap);
  const withBp = { ...cheap, gateBypass: makeGateBypass(cheap, calc, '단골') };
  const cut = { ...withBp, calledPrice: '150' };
  ok(docGate(cut, computeEstimate(cut), 'quote', '견적 150만원').ok === false, '우회 후 금액 깎으면 게이트 재차단');
}
ok(POOL_META.collected === 682 && POOL_META.detail === 290 && POOL_META.embedded === 479, '케이스 풀 유지');
{
  const root = new URL('../src/', import.meta.url).pathname; const files = [];
  const walk = (dir) => { for (const name of readdirSync(dir)) { const p = join(dir, name); if (statSync(p).isDirectory()) walk(p); else if (/\.(js|jsx)$/.test(name)) files.push(p); } };
  walk(root);
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  ok(files.filter((p) => { const s = readFileSync(p, 'utf8'); return s.includes(sink) || /\beval\s*\(/.test(s) || /(?:sk|AIza)[A-Za-z0-9_-]{20,}/.test(s); }).length === 0, '위험 패턴 0');
}
console.log(`round561-570 total ${n} checks passed`);
