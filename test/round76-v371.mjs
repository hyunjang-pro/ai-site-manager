// 라운드76~80 회귀 — 두 폰 병합(조용한 덮어쓰기 금지)·지표 발송 집계
import assert from 'node:assert';
import { analyzeMerge, applyMerge, caseMoneySummary, mergeSummaryText } from '../src/lib/merge.js';
import { funnelAggregate } from '../src/lib/metrics.js';
import { buildMetricsReport } from '../src/lib/metricsReport.js';

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n += 1; };

const base = (id, extra = {}) => ({ id, title: `현장${id}`, updatedAt: '2026-12-18', paymentsLog: [], extraLines: [], quoteVersions: [], ...extra });

// 한쪽에만 있는 현장은 지워지지 않는다
{
  const cur = [base('a'), base('b')];
  const inc = [base('a'), base('c')];
  const merged = applyMerge(cur, inc);
  ok(merged.map((c) => c.id).join(',') === 'a,b,c', 'union: 어느 쪽 현장도 안 사라짐');
  const an = analyzeMerge(cur, inc);
  ok(an.added.length === 1 && an.onlyHere.length === 1 && an.identical === 1, '분석: 추가/이폰만/동일');
  ok(mergeSummaryText(an).includes('지우지 않고'), '요약 문구: 삭제 안 함 명시');
}

// updatedAt만 다르면 충돌 아님
{
  const an = analyzeMerge([base('a')], [base('a', { updatedAt: '2026-12-17' })]);
  ok(an.conflicts.length === 0 && an.identical === 1, 'updatedAt 차이만으로는 충돌 아님');
}

// 입금 충돌: 기본은 이 폰 유지, 고르면 다른 쪽
{
  const cur = [base('a', { paymentsLog: [{ date: '2026-12-18', amount: 100 }] })];
  const inc = [base('a', { paymentsLog: [{ date: '2026-12-18', amount: 100 }, { date: '2026-12-18', amount: 50 }] })];
  const an = analyzeMerge(cur, inc);
  ok(an.conflicts.length === 1 && an.conflicts[0].reasons[0].kind === 'payment', '입금 차이 충돌로 표시');
  ok(caseMoneySummary(applyMerge(cur, inc)[0]).paymentsMan === 150, '라운드563: 안 골라도 입금 합집합(다른 폰 입금 소실 차단)');
  ok(caseMoneySummary(applyMerge(cur, inc, { a: 'incoming' })[0]).paymentsMan === 150, '고르면 다른 쪽 입금');
}

// 합의·버전·부른 금액 충돌 사유
{
  const cur = [base('a', { extraLines: [{ agreed: true, clientDelta: 30 }], quoteVersions: [{}], calledPrice: 500 })];
  const inc = [base('a')];
  const kinds = analyzeMerge(cur, inc).conflicts[0].reasons.map((r) => r.kind);
  ok(kinds.includes('agreed') && kinds.includes('version') && kinds.includes('called'), '합의/버전/부른금액 사유 분리');
}

// 삭제 기록: 돈 없는 현장은 되살아나지 않고, 돈 있으면 살려서 확인받음
{
  const inc = [base('gone'), base('money', { paymentsLog: [{ amount: 10 }] })];
  const merged = applyMerge([], inc, {}, { deletedHere: [{ id: 'gone' }, { id: 'money' }] });
  ok(merged.map((c) => c.id).join(',') === 'money', '지운 현장 중 입금 있는 것만 부활');
  const an = analyzeMerge([], inc, { deletedHere: [{ id: 'gone' }, { id: 'money' }] });
  ok(an.suppressedDeleted.length === 1 && an.conflicts.some((c) => c.id === 'money'), '삭제 억제/돈 현장 충돌 표시');
  // 다른 쪽에서 지운 돈 없는 현장만 여기서도 지워짐
  const merged2 = applyMerge([base('x'), base('y', { paymentsLog: [{ amount: 5 }] })], [], {}, { deletedThere: [{ id: 'x' }, { id: 'y' }] });
  ok(merged2.map((c) => c.id).join(',') === 'y', '삭제 전파는 돈 없는 현장만');
}

// 깨진 입력에도 안 죽음
{
  ok(applyMerge(null, undefined).length === 0, 'null 입력');
  ok(applyMerge([{ title: 'id없음' }], [base('a')]).length === 1, 'id 없는 현장 제외');
  const an = analyzeMerge([base('a')], [base('a', { notes: '다름' })], { deletedHere: '깨짐', deletedThere: null });
  ok(an.conflicts[0].reasons[0].kind === 'content', '깨진 삭제기록 무시+내용 충돌');
}

// 지표: 발송 기록 집계 (라운드79)
{
  const f = funnelAggregate([
    { type: 'sent', value: 'final' }, { type: 'sent', value: 'tentative' },
    { type: 'gate-bypass', value: 'final' },
    { type: 'identify', axis: 'bathMethod', value: 'answered' },
    { type: 'identify', axis: 'bathMethod', value: 'unknown' },
  ]);
  ok(f.sent === 3 && f.sentFinal === 2 && f.bypass === 1, '발송/최종/우회 집계');
  ok(f.byAxis.bathMethod.answerRate === 50, '식별 응답률');
  const report = buildMetricsReport({ cases: [], funnelRows: [{ type: 'sent', value: 'final' }] });
  ok(report.includes('견적 발송 기록 1건'), '보고에 발송 기록 줄');
  ok(!/01[016789]-?\d{3,4}-?\d{4}/.test(report), '보고에 전화번호 없음');
}

console.log(`round76-v371: ${n}건 통과`);
