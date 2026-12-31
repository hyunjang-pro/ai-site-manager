// 지표 3층 보고 (라운드69) — 내부 전용, 손님 문서 아님. 손님 이름·전화 없음.
// A 식별완료 조건부(동결셋 셀 중앙값 기준선) / B 발송 end-to-end(실측) /
// C 비대칭 손실(과소 가중). 세 숫자를 한 숫자로 뭉개지 않는다.
import { errorMetrics, funnelAggregate } from './metrics.js';
import { actualsSummary, answeredAxes, isCompletedCase } from './actuals.js';

const fmt = (v) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? '표본 없음' : `${Number(v).toFixed(1)}%`);

export function actualsMetricRows(cases = []) {
  return (cases || [])
    // 라운드91: 완료 현장만 표본이다. 진행 중 미리 적은 금액은 end-to-end가 아니다.
    .filter((c) => isCompletedCase(c))
    .map((c) => {
      const s = actualsSummary(c);
      const actual = (s.settledMan && !s.settledSuspicious) ? s.settledMan
        : (s.contractMan && !s.contractSuspicious) ? s.contractMan : 0;
      // 라운드91: 실제로 답했던 축을 전부 기록하고 전부 맞힌 경우만 조건부.
      // 안 답한 축에 심긴 기록·일부만 맞힌 기록을 조건부로 세지 않는다.
      const axes = answeredAxes(c);
      const identify = c?.actuals?.identify || {};
      const identifyComplete = axes.length > 0
        && axes.every((a) => identify[a.id] === 'yes');
      // 우회는 보낸 견적판에 남은 기록 기준 (지금 화면의 낡은 우회 사유 아님)
      const bypass = (Array.isArray(c?.quoteVersions) ? c.quoteVersions : [])
        .some((v) => v?.sent && v?.gateBypass?.reason);
      return {
        predicted: s.sentMan,
        actual,
        sent: s.sentMan > 0,
        bypass,
        identifyComplete,
        usable: s.usable,
      };
    })
    .filter((r) => r.usable && r.predicted > 0 && r.actual > 0);
}

export function buildMetricsReport({ frozen = null, cases = [], funnelRows = [], at = '' } = {}) {
  const rows = actualsMetricRows(cases);
  const m = errorMetrics(rows);
  const funnel = funnelAggregate(funnelRows);
  const lines = [
    `[지표 3층 보고${at ? ` ${at}` : ''}] 내부 전용 — 손님에게 보내지 마세요`,
    '',
    'A. 식별 완료 조건부 (동결 검증셋, 튜닝 금지·라운드 간 비교 전용)',
  ];
  if (frozen?.measured) {
    lines.push(
      `- 예측 정의: ${frozen.definition}`,
      `- 표본 ${frozen.measured.n}건 (학습 ${frozen.trainN}건, 셀 부족 후퇴 ${frozen.fallbackN}건, 비평당 공종 제외 ${frozen.excludedNonPyungN}건)`,
      `- MAPE ${fmt(frozen.measured.mape)} · 편향 ${fmt(frozen.measured.bias)} · ±30% 적중 ${fmt(frozen.measured.hit30)}`,
      '- 주의: 셀 중앙값 기준선이지 엔진 점추정이 아닙니다. 식별완료 조건부 15%는 목표이며 달성 선언이 아닙니다.',
    );
    Object.entries(frozen.byTrade || {}).forEach(([trade, v]) => {
      lines.push(`  · ${trade} ${v.n}건 MAPE ${fmt(v.mape)} 편향 ${fmt(v.bias)}`);
    });
    // 오차 분해 (라운드86) — 표본 한계와 셀 기여를 같이 적는다. 튜닝 금지.
    const dec = frozen.decomposition;
    if (dec?.n) {
      lines.push(`- 오차 분해: 중앙 오차 ${fmt(dec.medianErrPct)} · 오차 큰 2건 빼면 MAPE ${fmt(dec.trimmedTop2Mape)} (표본 ${dec.n}건이라 큰 오차 몇 건이 MAPE를 크게 움직입니다)`);
      dec.cells.forEach((cell) => {
        lines.push(`  · 셀 ${cell.key} 동결 ${cell.n}건(학습 ${cell.cellTrainN}건${cell.fallback ? ', 셀 부족 후퇴' : ''}) MAPE ${fmt(cell.mape)} 편향 ${fmt(cell.bias)} · 전체 MAPE 기여 ${cell.contributionPp}pp`);
      });
      if (dec.topInfluence?.length) {
        lines.push(`- 영향 큰 행: ${dec.topInfluence.map((t) => `${t.id} 오차 ${t.errPct}%(빼면 MAPE -${t.mapeDropPp}pp)`).join(' · ')}`);
      }
      lines.push('- 표본 한계: 동결 표본이 작고 철거 상가 셀에 몰려 있어, 신규 학습 사례 1~2건이 셀 중앙값을 움직이면 MAPE가 1pp 안팎 오르내립니다. 방향 판단은 셀 기여와 편향을 함께 보세요.');
    }
  } else {
    lines.push('- 동결 측정 결과 없음');
  }
  lines.push(
    '',
    'B. 발송 견적 end-to-end (완료 현장 실측: 발송가 vs 계약·정산가)',
    `- 표본 ${m.endToEnd.n}건 · MAPE ${fmt(m.endToEnd.mape)} · 중앙편향 ${fmt(m.endToEnd.medianBias)} · ±30% 적중 ${fmt(m.endToEnd.hit30)}`,
    // 라운드114: 표본 행은 이미 발송·실측이 있는 것만이라 '발송 비율'은 늘 100%로
    // 찍혀 거짓말이 됐다. 완료 현장 중 표본이 확보된 건수로 바꿔 적는다.
    `- 완료 현장 ${(cases || []).filter((c) => isCompletedCase(c)).length}건 중 실측 표본 ${m.endToEnd.n}건 확보 · 게이트 우회율 ${fmt(m.endToEnd.bypassRate)} (우회 사유 기록 건 기준)`,
    `- 답한 식별 축을 전부 기록·전부 맞힌 완료 현장만: ${m.conditional.n}건 MAPE ${fmt(m.conditional.mape)} (표본 적으면 판단 근거 아님)`,
    // 라운드104: 표본이 모자라면 숫자 옆에 판단 금지를 명시한다
    ...(m.endToEnd.n < 20
      ? [`- 표본 ${m.endToEnd.n}건(20건 미만) — 정확도 판단 금지. 숫자는 방향 참고만 하고 가격·게이트를 바꾸는 근거로 쓰지 마세요.`]
      : []),
    '',
    'C. 비대칭 손실 (과소가 과대보다 비싸다)',
    `- 과소 -30% 초과 비율 ${fmt(m.asymmetric.under30)} · wMAPE(과소2배) ${fmt(m.asymmetric.wMape2)} · wMAPE(과소3배) ${fmt(m.asymmetric.wMape3)}`,
    frozen?.measured ? `- 동결셋 wMAPE(과소2배) ${fmt(frozen.measured.wmape2)}` : '- 동결셋 비대칭 손실 없음',
    '',
    '식별 질문 응답 퍼널 (로컬 기록)',
  );
  const axes = Object.entries(funnel.byAxis || {});
  if (!axes.length) lines.push('- 기록 없음 (답사·가견적에서 답하면 쌓입니다)');
  axes.forEach(([axis, v]) => {
    lines.push(`- ${axis}: 확실 ${v.answered} · 추측 ${v.guessed || 0} · 모름 ${v.unknown} · 무답 ${v.skipped || 0} · 응답률(추측 포함) ${fmt(v.answerRate)} · 추측률 ${fmt(v.guessedRate)} · 무답률 ${fmt(v.skippedRate)}`);
  });
  if (funnel.duration?.total) {
    const d = funnel.duration;
    const ans = Object.entries(d.answers || {}).map(([k, n]) => `${k} ${n}`).join(' · ');
    lines.push(`- 기간 축(강조): 표본 ${d.total} · 확실 ${d.answered} · 추측 ${d.guessed} · 모름 ${d.unknown} · 무답 ${d.skipped} · 응답률 ${fmt(d.answerRate)} · 추측률 ${fmt(d.guessedRate)}${ans ? ` · 답 분포 ${ans}` : ''}${d.expectedDaysN ? ` · 예상일수 ${d.expectedDaysN}건 중앙 ${d.expectedDaysMedian}일` : ''}`);
  }
  if (funnel.bathroomArea?.total) {
    const b = funnel.bathroomArea;
    const ans = Object.entries(b.answers || {}).map(([k, n]) => `${k} ${n}`).join(' · ');
    lines.push(`- 욕실 면적 축(강조·선택 입력): 표본 ${b.total} · 입력 ${b.answered} · 추측 ${b.guessed} · 모름 ${b.unknown} · 무답 ${b.skipped} · 입력률 ${fmt(b.answerRate)}${ans ? ` · 답 분포 ${ans}` : ''}${b.areaSqmN ? ` · 면적 ${b.areaSqmN}건 중앙 ${b.areaSqmMedian}㎡` : ''}`);
  }
  // 규모 축 강조 (정확도 착수 2탄) — 답사 단계 축, 가격 반영 전 섀도 근거
  for (const [axis, label] of [['bathroomKans', '욕실 칸수'], ['wallpaperRooms', '도배 방 개수'], ['wallpaperCeiling', '도배 천장'], ['kitchenShape', '주방 형태'], ['demolitionLabor', '철거 품수'], ['wasteVehicles', '폐기물 차량'], ['wasteCharacter', '폐기물 성상'], ['demolitionWall', '벽 종류'], ['demolitionFinish', '마감재']]) {
    const s = funnel[axis];
    if (!s?.total) continue;
    const ans = Object.entries(s.answers || {}).map(([k, n]) => `${k} ${n}`).join(' · ');
    lines.push(`- ${label} 축(강조·답사): 표본 ${s.total} · 확실 ${s.answered} · 추측 ${s.guessed} · 모름 ${s.unknown} · 무답 ${s.skipped} · 응답률 ${fmt(s.answerRate)}${ans ? ` · 답 분포 ${ans}` : ''}${s.kansN ? ` · 칸수 ${s.kansN}건 중앙 ${s.kansMedian}칸 · 2칸 이상 ${fmt(s.twoPlusRate)}` : ''}${s.roomsN ? ` · 방 ${s.roomsN}건 중앙 ${s.roomsMedian}개` : ''}${s.manDaysN ? ` · 품수 ${s.manDaysN}건 중앙 ${s.manDaysMedian}품` : ''}${s.vehiclesN ? ` · 차량 ${s.vehiclesN}건 중앙 ${s.vehiclesMedian}대 · 2대 이상 ${fmt(s.vehiclesTwoPlusRate)}` : ''}`);
  }
  if (funnel.snapshot?.cases) {
    const sn = funnel.snapshot;
    const bands = Object.entries(sn.amountBands || {}).filter(([, n]) => n > 0)
      .map(([id, n]) => `${sn.amountBandLabels?.[id] || id} ${n}`).join(' · ');
    lines.push(`- 발송 스냅샷: 현장 ${sn.cases}건(기록 ${sn.events}건) · 식별완료율 ${fmt(sn.identifyCompleteRate)} · 추측 없는 완료 ${fmt(sn.completeNoGuessRate)} · 추측 포함 현장 ${fmt(sn.withGuessRate)} · 우회 현장 ${sn.bypassCases}건`);
    if (bands) lines.push(`- 발송 금액 구간: ${bands}`);
    const g = sn.byGroup || {};
    lines.push(`- 그룹별 발송가 중앙값: 추측 없는 완료 ${g.completeNoGuess?.n || 0}건 ${g.completeNoGuess?.medianAmountMan ?? '표본 없음'}만 · 추측 포함 완료 ${g.completeWithGuess?.n || 0}건 ${g.completeWithGuess?.medianAmountMan ?? '표본 없음'}만 · 미완료 ${g.incomplete?.n || 0}건 ${g.incomplete?.medianAmountMan ?? '표본 없음'}만`);
  }
  if (axes.length && axes.every(([, v]) => v.total < 10)) {
    lines.push('- 축별 표본이 10건 미만이라 응답률로 질문을 없애거나 바꾸는 판단은 금지입니다.');
  }
  if (funnel.dropped || funnel.superseded) {
    lines.push(`- 퍼널 오염 제외: 깨진·중복 기록 ${funnel.dropped || 0}건, 같은 현장 축의 옛 답 ${funnel.superseded || 0}건은 집계에서 뺐습니다.`);
  }
  lines.push(`- 게이트 우회 기록 ${funnel.bypass}건`);
  lines.push(`- 견적 발송 기록 ${funnel.sent || 0}건 (최종 ${funnel.sentFinal || 0}건 · 가견적 ${(funnel.sent || 0) - (funnel.sentFinal || 0)}건)`);
  return lines.join('\n');
}
