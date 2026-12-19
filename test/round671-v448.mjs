// 라운드671~680 전수 크리틱 15차: 싱크대+후드 오독·날짜/단위 잔여·내부말 동의어.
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
const base = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
const san = (b, patch) => sanitizeStoredCase(JSON.parse(JSON.stringify({ ...b, ...patch })));

// 671 싱크대+후드 오독
ok(mk('안동 주방 싱크대 3m 후드 포함 교체').trade === 'kitchen', '671 싱크대 3m 후드 포함 주방');
ok(mk('안동 주방 싱크대랑 후드 교체').trade === 'kitchen', '671 싱크대랑 후드 주방');
ok(computeEstimate(mk('안동 주방 후드만 교체')).clientPrice === 42, '671 후드만 유지');
// 672 날짜 잔여 정규화
{
  const s = san(base, { editJournal: [{ at: '2026.12.19', label: '수정' }],
    changeLogs: [{ id: 'c', type: 'increase', amount: 10, date: '2026.12.19', at: '2026/12/19' }],
    extraLines: [{ id: 'e', name: '추가', amount: 10, clientDelta: 10, agreed: true, at: '2026.12.19' }],
    quoteVersions: [{ id: 'q', at: '2026.12.19', sentAt: '2026.12.19', clientPrice: 300, finalPrice: 300, lines: [] }] });
  ok(s.editJournal[0].at === '2026-12-19' && s.changeLogs[0].date === '2026-12-19' && s.extraLines[0].at === '2026-12-19' && s.quoteVersions[0].sentAt === '2026-12-19', '672 날짜 표기 정규화');
}
// 673 단위 문자열 잔여
{
  const s = san(base, { distanceKm: '30킬로', protectSpots: '3곳', lifting: { ...base.lifting, carryDistance: '30m' }, waste: { ...base.waste, trucks: '2대' } });
  ok(Number(s.distanceKm) === 30 && s.protectSpots === 3 && s.lifting.carryDistance === 30 && s.waste.trucks === 2, '673 단위 문자열 정규화');
}
// 674 내부말 동의어 추가작업 이름 정화
{
  const c = san(base, { extraLines: [{ id: 'e', name: '손익 조정', clientName: '손익 조정', amount: 10, clientDelta: 10, agreed: true }] });
  const cc = computeEstimate(c); const txt = quoteText(buildQuote(c, cc, null, null), cc);
  ok(!txt.includes('손익') && copyGateForText(txt).ok, '674 손익 이름 정화');
}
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
console.log(`round671-680 total ${n} checks passed`);
