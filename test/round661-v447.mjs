// 라운드661~670 전수 크리틱 14차: 병합 객체맵·백업 비밀키·쉼표 금액·중복 기록.
// 페르소나·점수는 시뮬레이션.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate, clampManInput } from '../src/lib/pricing.js';
import { buildQuote, quoteText } from '../src/lib/docs.js';
import { applyMerge } from '../src/lib/merge.js';
import { buildBackup, backupHasSecrets } from '../src/lib/backup.js';
import { paidOf } from '../src/lib/payments.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { POOL_META } from '../src/lib/referencePool.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const mk = (text) => { const r = classifyRequest(text); const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title, rawInput: text, notes: text } }); c.calibrationVersion = 3; return c; };
const base = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
const san = (b, patch) => sanitizeStoredCase(JSON.parse(JSON.stringify({ ...b, ...patch })));

// 661~663 병합 객체맵 합집합
{
  const a = JSON.parse(JSON.stringify(base)); a.id = 'x';
  a.orderChecks = { o1: { done: true, date: '2026-12-01' } }; a.surveyAmounts = { x: 10 }; a.lineEdits = { l1: { amount: 10 } };
  a.evidence = { floor: true }; a.gates = { ...a.gates, deposit: true };
  const b = JSON.parse(JSON.stringify(base)); b.id = 'x'; b.title = '다른 제목';
  b.orderChecks = { o2: { done: true, date: '2026-12-02' } }; b.surveyAmounts = { y: 20 }; b.lineEdits = { l2: { amount: 20 } };
  b.evidence = { wall: true }; b.gates = { ...b.gates, strip: true };
  const m = applyMerge([a], [b], {})[0];
  ok(m.orderChecks.o1.done && m.orderChecks.o2.done, '661 병합 발주 체크 합집합');
  ok(m.surveyAmounts.x === 10 && m.surveyAmounts.y === 20 && m.lineEdits.l1 && m.lineEdits.l2, '662 병합 답사금액·줄수정 합집합');
  ok(m.evidence.floor && m.evidence.wall && m.gates.deposit && m.gates.strip, '663 병합 증거·게이트 합집합');
}
// 664~665 백업 비밀키 변형·숫자 비밀 검사
{
  const bk = buildBackup({ cases: [{ id: 'x', apiKeyValue: 'D1', credential: 'D2', privateKey: 'D3', accountNumber: 'D4', juminNo: 'D5', pinNumber: 'D6' }] });
  ok(Object.keys(bk.cases[0]).length === 1 && !backupHasSecrets(bk), '664 백업 비밀키 변형 제거');
  ok(backupHasSecrets({ pin: 1234 }) === true, '665 숫자 비밀 검사');
}
// 666 쉼표 원 단위 금액
ok(computeEstimate(san(base, { calledPrice: '3,000,000' })).clientPrice === 300, '666 쉼표 부른 금액');
ok(clampManInput('3,000,000', 10000) === '300', '666 쉼표 금액 입력');
ok(paidOf(san(base, { paymentsLog: [{ id: 'p', date: '2026-12-01', amount: '1,000,000' }] })) === 100, '666 쉼표 입금');
// 667 중복 입금 복사본 한 번만
ok(paidOf(san(base, { paymentsLog: [{ id: 'p', date: '2026-12-01', amount: 100 }, { id: 'p', date: '2026-12-01', amount: 100 }] })) === 100, '667 중복 입금 복사본');
ok(paidOf(san(base, { paymentsLog: [{ id: 'p', date: '2026-12-01', amount: 100 }, { id: 'p', date: '2026-12-02', amount: 50 }] })) === 150, '667 다른 입금은 둘 다');
// 668 중복 보낸 견적판
ok(san(base, { quoteVersions: [{ id: 'q', at: '2026-12-01', clientPrice: 300, finalPrice: 300, lines: [] }, { id: 'q', at: '2026-12-01', clientPrice: 300, finalPrice: 300, lines: [] }] }).quoteVersions.length === 1, '668 중복 견적판');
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
ok(POOL_META.collected === 682 && POOL_META.detail === 290 && POOL_META.embedded === 479, '케이스 풀 유지');
{
  const root = new URL('../src/', import.meta.url).pathname; const files = [];
  const walk = (dir) => { for (const name of readdirSync(dir)) { const p = join(dir, name); if (statSync(p).isDirectory()) walk(p); else if (/\.(js|jsx)$/.test(name)) files.push(p); } };
  walk(root);
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  ok(files.filter((p) => { const s = readFileSync(p, 'utf8'); return s.includes(sink) || /\beval\s*\(/.test(s) || /(?:sk|AIza)[A-Za-z0-9_-]{20,}/.test(s); }).length === 0, '위험 패턴 0');
}
console.log(`round661-670 total ${n} checks passed`);
