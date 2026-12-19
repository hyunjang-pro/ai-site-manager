// 라운드531~540 전수 크리틱 1차: 6단계 흐름·전 문서·저장·병합을 실제로 돌린 회귀.
// 페르소나·점수는 시뮬레이션. 새 기록 카드 추가 없음.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, contractText, estimateSms, clientQuoteMessage, dispatchMessage, orderMessage, constructionNoticeText, neighborMessage, contentCertDraft, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { parseManwonInput, paidOf } from '../src/lib/payments.js';
import { analyzeMerge, applyMerge } from '../src/lib/merge.js';
import { buildBackup, backupHasSecrets } from '../src/lib/backup.js';
import { POOL_META, POOL_ROWS } from '../src/lib/referencePool.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const INTERNAL = ['원가', '하한', '안전선', '목표가', '남는 돈', '순익', '마진', '예비비'];
const mk = (text) => { const r = classifyRequest(text); const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } }); c.calibrationVersion = 3; return c; };
const FLOWS = [
  ['철거', '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다'],
  ['원복', '구미 20평 카페 원상복구 해야 해요 폐업했어요 폐기물 포함 1층'],
  ['욕실', '구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음'],
  ['도배', '안동 24평 아파트 도배 장판 해주세요 실크벽지로요'],
  ['주방', '안동 24평 아파트 주방 싱크대 3.2m 교체 견적요'],
  ['복합', '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음'],
  ['목공', '안동 아파트 붙박이장 3m 제작 견적요'],
  ['폐기물', '안동 폐기물 2.5톤 한 차 치워주세요'],
];

// 531 합의 추가작업 이중 반영 해소 — 전 공종에서 합의금만큼만 오른다
for (const [name, text] of FLOWS) {
  const c = mk(text); const base = computeEstimate(c);
  const withExtra = computeEstimate({ ...c, extraLines: [{ id: 'x', name: '배관 교체', clientName: '배관 교체', axis: 'labor', kind: 'amount', amount: 17, clientDelta: 17, agreed: true }] });
  ok(withExtra.clientPrice - base.clientPrice === 17 && withExtra.totalDirectCost - base.totalDirectCost === 17,
    `531 ${name} 합의 17만 → 손님가 +17만·원가 +17만 (옛 +35~43만)`);
  const costOnly = computeEstimate({ ...c, extraLines: [{ id: 'x', name: '수전', amount: 50, clientDelta: 70, agreed: true }] });
  ok(costOnly.clientPrice - base.clientPrice === 70, `531 ${name} 원가50·합의70 → 손님가 +70만`);
}
// 532 금액 입력 파싱 (LineEditor·경쟁 견적 공용 파서)
ok(parseManwonInput('1억2천').amount === 12000 && parseManwonInput('2천만원').amount === 2000 && parseManwonInput('삼백만').amount === 300,
  '532 1억2천·2천만원·삼백만 파싱 (옛 12만·2만·0)');
// 533 합의 전·금액 미정 추가작업이 계산 줄에는 남아 있다 (화면 표시 조건은 LineEditor에서 보장)
{
  const c = mk(FLOWS[0][1]);
  const calc = computeEstimate({ ...c, extraLines: [{ id: 'quick-outlet-1', name: '콘센트 추가', amount: 0, clientDelta: 0, agreed: false, source: 'survey-quick' }] });
  ok(calc.items.some((i) => i.isExtraLine && i.conditional), '533 답사 빠른 추가 줄 존재 (금액 정하기 경로)');
  const src = readFileSync(new URL('../src/components/LineEditor.jsx', import.meta.url), 'utf8');
  ok(src.includes('i.isExtraLine ||') && src.includes('금액 정하기'), '533 LineEditor 합의 전 줄 표시·금액 정하기');
}
// 534 백업 비밀키 이름 변형도 제거
{
  const bk = buildBackup({ cases: [], settings: { apiKey: 'A', geminiKey: 'B', pin: '1234', token: 'C' } }, { name: '업체', account: '123', bizNo: '456' });
  ok(!backupHasSecrets(bk) && !JSON.stringify(bk).includes('"geminiKey"') && !JSON.stringify(bk).includes('"pin"'), '534 백업 비밀키 변형 제거');
}
// 536 목공 보여주기 '내부' 오탐 해소
{
  const c = mk('안동 아파트 붙박이장 3m 제작 견적요'); const calc = computeEstimate(c);
  ok(showModelLeaks(buildShowModel(c, calc, null, null)).length === 0, '536 목공 보여주기 누출 0 (가구 속 수납)');
}
// 537 야간 시작 안내문 종료 시간
{
  const c = { ...mk(FLOWS[0][1]), startDate: '2026-12-21', dispatch: { date: '2026-12-21', time: '18:00', endTime: '' } };
  const txt = constructionNoticeText(c, computeEstimate(c));
  ok(txt.includes('18:00 ~ 19:00'), '537 18시 시작 안내문 종료 19:00 (옛 17:00)');
}
// 전수: 전 흐름 문서 누출·줄합·저장 복구·하한 차단
for (const [name, text] of FLOWS) {
  const c = mk(text); const calc = computeEstimate(c);
  const q = buildQuote(c, calc, null, null);
  const outs = [quoteText(q, calc), contractText(c, calc, null, null), estimateSms(c, calc, []), clientQuoteMessage(c, calc),
    dispatchMessage(c, calc), orderMessage(c, calc, null), constructionNoticeText(c, calc), neighborMessage(c), contentCertDraft(c, calc)];
  ok(outs.every((t) => !INTERNAL.some((w) => t.includes(w)) && !/NaN|undefined|Infinity/.test(t) && copyGateForText(t).ok),
    `전수 ${name} 전 문서 누출·깨진 값 0`);
  ok(q.lines.reduce((s, l) => s + l.amount, 0) === Math.round(q.subtotal), `전수 ${name} 견적 줄합=소계`);
  const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
  ok(computeEstimate(restored).clientPrice === calc.clientPrice, `전수 ${name} 저장·복구 금액 동일`);
  const cheap = { ...c, finalQuote: true, calledPrice: '10' };
  ok(docGate(cheap, computeEstimate(cheap), 'quote').ok === false, `전수 ${name} 하한 아래 최종 차단`);
  const paid = { ...c, calledPrice: String(calc.clientPrice), paymentsLog: [{ id: 'p', amount: 50, memo: '계약금' }], paidAmount: 0 };
  ok(computeEstimate(paid).remaining === calc.clientPrice - 50 && paidOf(paid) === 50, `전수 ${name} 입금·남은 돈 일치`);
}
// 병합: 어느 쪽을 골라도 보낸 판·연락 기록은 합쳐진다
{
  const base = mk(FLOWS[0][1]);
  const cur = { ...base, paymentsLog: [{ id: 'p1', amount: 100, memo: '계약금' }], paidAmount: 0, quoteVersions: [{ id: 'v1', finalPrice: 300 }], contactLog: [{ id: 'ct1', memo: '전화' }] };
  const inc = { ...base, title: '다른 제목', paymentsLog: [{ id: 'p2', amount: 50, memo: '중도금' }], paidAmount: 0, quoteVersions: [{ id: 'v2', finalPrice: 310 }], contactLog: [{ id: 'ct2', memo: '문자' }] };
  ok(analyzeMerge([cur], [inc]).conflicts.length === 1, '병합 충돌 감지');
  for (const choice of ['current', 'incoming']) {
    const m = applyMerge([cur], [inc], { [base.id]: choice })[0];
    ok(m.quoteVersions.length === 2 && m.contactLog.length === 2, `병합 ${choice} 보낸 판·연락 합집합`);
  }
}
ok(POOL_META.collected === 685 && POOL_META.detail === 293 && POOL_META.embedded === 482 && POOL_ROWS.length === 482, '케이스 풀 685·290·479');
// 위험 패턴 0
{
  const root = new URL('../src/', import.meta.url).pathname; const files = [];
  const walk = (dir) => { for (const name of readdirSync(dir)) { const p = join(dir, name); if (statSync(p).isDirectory()) walk(p); else if (/\.(js|jsx)$/.test(name)) files.push(p); } };
  walk(root);
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => { const s = readFileSync(p, 'utf8'); return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s) || /(?:sk|AIza)[A-Za-z0-9_-]{20,}/.test(s); });
  ok(hits.length === 0, `위험 패턴 0 (파일 ${files.length}개)`);
}
console.log(`round531-540 total ${n} checks passed`);
