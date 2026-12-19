// 완료 현장 실측 기록 (라운드31 입력 → 라운드32 집계·내보내기 연결) —
// 발송가 vs 계약·정산가, 식별 답 정답 여부.
// 부모님 최소 입력: 금액 2칸(계약·정산, 발송가는 보낸 견적에서 자동) + 맞음/틀림 버튼.
// 손님 문서에는 절대 나가지 않는다. 가격 계수를 바꾸지 않고 축적만 한다.
export const IDENTIFY_AXES = [
  { id: 'waste', label: '폐기물 맡는지' },
  { id: 'subsidy', label: '지원금 총액/차감' },
  { id: 'baseline', label: '원복 기준선' },
  { id: 'scope', label: '철거 범위' },
  { id: 'duration', label: '걸린 기간' },
];

import { parseManwonInput } from './payments.js';
const num = (v) => {
  // 라운드592: 실측 금액이 '300만원·삼백만원·3,000,000원' 문자열이면 0으로 사라졌다(병합 경로).
  if (typeof v === 'string' && /[억천만백십일이삼사오육칠팔구원]/.test(v)) { const p = parseManwonInput(v); return p.ok && p.amount > 0 ? p.amount : 0; }
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

// 발송가 — 수동 입력이 있으면 그 값, 없으면 마지막으로 보낸 견적 스냅샷 금액.
export function sentPriceOf(c) {
  const manual = num(c?.actuals?.sentMan);
  if (manual) return { man: manual, source: 'manual' };
  const versions = Array.isArray(c?.quoteVersions) ? c.quoteVersions : [];
  const sentVersions = [...versions].reverse().filter((v) => v?.sent && num(v.finalPrice || v.clientPrice));
  // 라운드91: 계약 비교 기준은 마지막 '최종 견적' 발송판이 우선이다.
  // 최종 뒤에 가견적 수정본을 또 보낸 경우 그 금액으로 비교하면 차이가 왜곡된다.
  const sent = sentVersions.find((v) => v.finalQuote === true) || sentVersions[0];
  if (sent) return { man: num(sent.finalPrice || sent.clientPrice), source: 'quoteVersion', finalQuote: sent.finalQuote === true, label: sent.label || '' };
  return { man: 0, source: '' };
}

// 이 현장에서 실제로 답했던 식별 축만 묻는다 (안 물은 축은 기록 대상 아님).
export function answeredAxes(c) {
  const has = {
    waste: c?.survey?.wasteIncluded === true || c?.survey?.wasteExcluded === true,
    subsidy: ['gross', 'net', 'none'].includes(c?.survey?.subsidyBasis),
    baseline: ['fixture', 'finish'].includes(c?.demolition?.restoreBaseline),
    scope: c?.demolition?.scopeConfirmed === true,
    duration: ['oneDay', 'twoDay', 'multiDay'].includes(c?.demolition?.durationKind),
  };
  return IDENTIFY_AXES.filter((a) => has[a.id]);
}

export function actualsSummary(c) {
  const sentInfo = sentPriceOf(c);
  const sent = sentInfo.man;
  const contract = num(c?.actuals?.contractMan);
  const settled = num(c?.actuals?.settledMan);
  // 수동 발송가 오입력 방어 (라운드32 P2): 계약·정산과 5배 넘게 어긋나는 수동값은
  // 자릿수 실수로 보고 차이율·집계에서 제외한다 (예: 1만 입력 → +44,900% 왜곡 방지).
  const reference = settled || contract;
  const sentSuspicious = sentInfo.source === 'manual' && !!reference
    && (sent < reference / 5 || sent > reference * 5);
  // 라운드91: 계약·정산 쪽 자릿수 오입력도 방어한다 (예: 443만 현장에 4 입력).
  // 보낸 금액과 5배 넘게 어긋나는 값은 차이율·집계에서 빼고 확인을 요구한다.
  const amountSuspicious = (v) => !!(sent && v && !sentSuspicious && (v < sent / 5 || v > sent * 5));
  const contractSuspicious = amountSuspicious(contract);
  const settledSuspicious = amountSuspicious(settled);
  const diff = (to, suspicious) => (sent && to && !sentSuspicious && !suspicious ? Math.round(((to - sent) / sent) * 1000) / 10 : null);
  const identify = c?.actuals?.identify || {};
  const axes = answeredAxes(c);
  const marked = axes.filter((a) => ['yes', 'no'].includes(identify[a.id]));
  return {
    sentMan: sent,
    sentSource: sentInfo.source,
    sentSuspicious,
    contractSuspicious,
    settledSuspicious,
    amountSuspicious: contractSuspicious || settledSuspicious,
    contractMan: contract,
    settledMan: settled,
    contractDiffPct: diff(contract, contractSuspicious),
    settledDiffPct: diff(settled, settledSuspicious),
    axesTotal: axes.length,
    axesMarked: marked.length,
    axesCorrect: marked.filter((a) => identify[a.id] === 'yes').length,
    // 실측 루프에 쓸 수 있는 최소 기록인지 (발송가+계약 또는 정산, 오입력 의심 제외)
    usable: !!sent && !!((contract && !contractSuspicious) || (settled && !settledSuspicious)) && !sentSuspicious,
  };
}

export function isCompletedCase(c) {
  return c?.stage === 'closed' || c?.collection === 'settled';
}

// 완료 시점에 실측 입력을 유도할 현장인지 — 정산 완료인데 금액 기록이 없거나
// 답한 식별 축의 맞음/틀림이 남아 있으면 true.
export function needsActuals(c) {
  const done = isCompletedCase(c);
  if (!done) return false;
  const s = actualsSummary(c);
  return !s.usable || s.axesMarked < s.axesTotal;
}

// 여러 완료 현장의 식별 답 정답률 — 축별 표본수와 함께 (표본 없으면 null).
// 답하지 않은 축에 심어 둔 기록은 집계하지 않는다 (라운드32 P2 오염 방지).
export function identifyAccuracy(cases = []) {
  const out = {};
  // 라운드136: 식별 정답률도 완료 현장만 센다. 진행 중 현장에 미리 찍은
  // 맞음/틀림이 섞이면 표본이 부풀어 정확도 판단이 오염된다 (차이율과 동일 기준).
  const completedOnly = (cases || []).filter((c) => isCompletedCase(c));
  for (const axis of IDENTIFY_AXES) {
    let n = 0;
    let correct = 0;
    for (const c of completedOnly) {
      if (!answeredAxes(c).some((a) => a.id === axis.id)) continue;
      const v = c?.actuals?.identify?.[axis.id];
      if (v === 'yes' || v === 'no') {
        n += 1;
        if (v === 'yes') correct += 1;
      }
    }
    out[axis.id] = { n, correct, rate: n ? Math.round((correct / n) * 1000) / 10 : null };
  }
  const list = cases || [];
  const usable = list.filter((c) => actualsSummary(c).usable).length;
  const diffs = list
    .map((c) => actualsSummary(c))
    .filter((s) => s.usable && s.settledDiffPct !== null)
    .map((s) => s.settledDiffPct);
  const contractDiffs = list
    .map((c) => actualsSummary(c))
    .filter((s) => s.usable && s.contractDiffPct !== null)
    .map((s) => s.contractDiffPct);
  const mean = (xs) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
  const median = (xs) => {
    if (!xs.length) return null;
    const sorted = [...xs].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const v = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    return Math.round(v * 10) / 10;
  };
  // 라운드91 집계 정직화: 정확도 판단 표본은 '완료 현장'만 센다.
  // 진행 중 현장에 미리 적은 금액은 기록으로만 두고 평균·중앙값에서 뺀다.
  const completed = list.filter((c) => isCompletedCase(c));
  const completedSummaries = completed.map((c) => actualsSummary(c));
  const cSettled = completedSummaries.filter((x) => x.usable && x.settledDiffPct !== null).map((x) => x.settledDiffPct);
  const cContract = completedSummaries.filter((x) => x.usable && x.contractDiffPct !== null).map((x) => x.contractDiffPct);
  return {
    axes: out,
    usableCases: usable,
    totalCases: list.length,
    completedCases: completed.length,
    completedUsableCases: completedSummaries.filter((x) => x.usable).length,
    recordedNotCompleted: list.filter((c) => !isCompletedCase(c) && actualsSummary(c).usable).length,
    suspiciousCases: list.filter((c) => { const x = actualsSummary(c); return x.sentSuspicious || x.amountSuspicious; }).length,
    needsInput: list.filter((c) => needsActuals(c)).length,
    settledDiffMeanPct: mean(diffs),
    contractDiffMeanPct: mean(contractDiffs),
    completedSettledDiff: { n: cSettled.length, meanPct: mean(cSettled), medianPct: median(cSettled) },
    completedContractDiff: { n: cContract.length, meanPct: mean(cContract), medianPct: median(cContract) },
    // 표본이 적으면 정확도 판단 근거로 쓰지 말라는 신호 (20건 미만)
    sampleEnough: completedSummaries.filter((x) => x.usable).length >= 20,
  };
}

// 실측 내보내기 (내부 전용 — 손님 문서 아님). 손님 이름·전화는 넣지 않는다.
export function actualsExportText(cases = []) {
  const acc = identifyAccuracy(cases);
  const lines = [
    `[실측 기록] 완료 현장 사용 가능 ${acc.completedUsableCases}건 / 완료 ${acc.completedCases}건 · 입력 필요 ${acc.needsInput}건${acc.recordedNotCompleted ? ` · 진행 중 기록 ${acc.recordedNotCompleted}건은 집계 제외` : ''}${acc.suspiciousCases ? ` · 오입력 의심 ${acc.suspiciousCases}건 제외` : ''}`,
    `완료 현장 계약가 차이 중앙값 ${acc.completedContractDiff.medianPct === null ? '표본 없음' : `${acc.completedContractDiff.medianPct}% (표본 ${acc.completedContractDiff.n}건, 평균 ${acc.completedContractDiff.meanPct}%)`} · 정산가 차이 중앙값 ${acc.completedSettledDiff.medianPct === null ? '표본 없음' : `${acc.completedSettledDiff.medianPct}% (표본 ${acc.completedSettledDiff.n}건, 평균 ${acc.completedSettledDiff.meanPct}%)`}`,
    acc.sampleEnough ? '표본 20건 이상 — 방향 판단에 쓸 수 있습니다 (가격 계수는 자동 변경하지 않음).' : '표본 20건 미만 — 아직 정확도 판단 근거로 쓰지 마세요.',
    '식별 답 정답률: ' + IDENTIFY_AXES.map((a) => {
      const x = acc.axes[a.id];
      return `${a.label} ${x.n ? `${x.rate}% (${x.correct}/${x.n})` : '표본 없음'}`;
    }).join(' · '),
    '',
  ];
  for (const c of cases || []) {
    const s = actualsSummary(c);
    if (!s.sentMan && !s.contractMan && !s.settledMan && !s.axesMarked) continue;
    const axesText = answeredAxes(c)
      .map((a) => `${a.label}:${c?.actuals?.identify?.[a.id] === 'yes' ? '맞음' : c?.actuals?.identify?.[a.id] === 'no' ? '틀림' : '미기록'}`)
      .join(' ');
    lines.push(
      `- ${c?.title || '현장'}${isCompletedCase(c) ? '' : ' (진행 중·집계 제외)'} | 보낸 ${s.sentMan || '-'}만${s.sentSuspicious ? '(오입력 의심)' : ''} · 계약 ${s.contractMan || '-'}만${s.contractSuspicious ? '(오입력 의심)' : ''} · 정산 ${s.settledMan || '-'}만${s.settledSuspicious ? '(오입력 의심)' : ''}`
      + `${s.settledDiffPct !== null ? ` · 정산 차이 ${s.settledDiffPct}%` : ''}${axesText ? ` | ${axesText}` : ''}`
    );
  }
  return lines.join('\n');
}

// 라운드139 상태 전이 경계 — 정산 완료 현장을 다시 진행으로 되돌리면
// 수금 상태도 '잔금 대기'로 함께 되돌린다. collection='settled'가 남으면
// 홈에서는 진행 중인데 실측·지표 집계에서는 완료로 세어 오염되고,
// 받을 돈이 남았다는 경고가 계속 뜬다. 입금 원장(돈 기록)은 건드리지 않는다.
export function stageTransitionPatch(c, nextStage) {
  if (!nextStage || nextStage === c?.stage) return {};
  if (nextStage === 'closed') return { stage: 'closed', collection: 'settled' };
  if (c?.stage === 'closed' && c?.collection === 'settled') {
    return { stage: nextStage, collection: 'balance_wait' };
  }
  return { stage: nextStage };
}

// 잔금 입금 확인 체크를 풀면 수금 상태도 정산 완료에서 되돌린다.
// (돈 기록 자체는 지우지 않는다 — 잘못 넣은 돈은 입금 기록에서 고친다.)
export function collectionAfterBalanceUncheck(c) {
  return c?.collection === 'settled' && c?.stage !== 'closed' ? 'balance_wait' : c?.collection;
}
