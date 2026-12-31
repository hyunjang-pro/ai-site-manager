// 실측 자동 생성·가족 단가 확인 카드 설계 코어 (정확도 착수 15탄, 2026-12-25)
// - 설계·섀도 전용이다. 앱 런타임은 이 모듈을 import하지 않는다.
//   가격 계수·가격정책·대표 지표 정의를 바꾸지 않고, 금액을 움직이지 않는다.
// - 완료 현장에 이미 쌓인 기록(보낸 견적판·입금 원장·인부/폐기물 기록·
//   식별 퍼널 미러)에서 실측 행 '초안'을 도출한다. 초안은 자동 저장이
//   아니라 확인 카드의 미리 채움이다 — 사람이 한 번 눌러야 actuals에
//   들어가고, 이미 손으로 적은 값은 절대 덮지 않는다.
// - 단가 카드 핵심 칸은 기존 rateGuide 6칸을 재사용하되, 섀도 민감도로
//   순서를 정한다(scripts/accuracy-actuals-card-shadow.mjs).
import { answeredAxes, isCompletedCase, sentPriceOf } from './actuals.js';
import { livePayments, paymentTotal } from './payments.js';
import { crewLogSummary } from './siteRecords.js';
import { wasteLogSummary } from './wasteLog.js';
import { RATE_GUIDE_FIELDS } from './rateGuide.js';

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

// 단가 카드 후보 — 기존 6칸 + 민감도 비교용 후보. core 표시는 섀도 결과로
// 정한 핵심 칸이며, 기존 rateGuide 필드 집합을 바꾸지 않는 범위에서만 고른다.
export const RATE_CARD_CANDIDATES = [
  ...RATE_GUIDE_FIELDS.map((f) => ({ path: f.path, label: f.label, unit: f.unit, inGuide: true })),
  { path: ['labor', 'wallpaper'], label: '도배 기공 일당', unit: '만원/일', inGuide: false },
  { path: ['labor', 'bathroom'], label: '타일·욕실 기공 일당', unit: '만원/일', inGuide: false },
  { path: ['labor', 'kitchen'], label: '주방 설치 기공 일당', unit: '만원/일', inGuide: false },
  { path: ['waste', 'truckMixed'], label: '혼합폐기물 모델 내부값', unit: '만원/대', inGuide: false },
  { path: ['waste', 'truck25'], label: '2.5톤차 실비', unit: '만원/대', inGuide: false },
  { path: ['waste', 'truck1'], label: '1톤차 실비', unit: '만원/대', inGuide: false },
  { path: ['site', 'cleanup'], label: '마무리 청소', unit: '만원', inGuide: false },
  { path: ['material', 'floor22'], label: '장판 매입가', unit: '만원/평', inGuide: false },
];

// 실측 초안 필드 명세 — 출처·신뢰도·확인 필요 여부를 카드가 그대로 쓴다.
export const ACTUALS_DRAFT_FIELDS = [
  { key: 'sentMan', label: '보낸 견적 금액', source: 'quoteVersions(발송판)·수동 sentMan', confirm: false },
  { key: 'settledMan', label: '정산 금액', source: 'paymentsLog 합계(완료 현장)', confirm: true },
  { key: 'contractMan', label: '계약 금액', source: '보낸 금액+합의된 추가작업', confirm: true },
  { key: 'days', label: '실제 작업일수', source: 'crewLog 날짜 수(없으면 diaryLog)', confirm: true },
  { key: 'crewDays', label: '연인원(명·일)', source: 'crewLog 인원 합', confirm: true },
  { key: 'costMan', label: '실제 원가', source: 'crewLog 임금+wasteLog 실비(부분합 주의)', confirm: true },
];

function agreedExtraDelta(c) {
  const rows = Array.isArray(c?.extraLines) ? c.extraLines : [];
  return rows
    .filter((x) => x && x.agreed === true)
    .reduce((s, x) => s + (Number(x.clientDelta) || 0), 0);
}

function diaryDays(c) {
  const rows = Array.isArray(c?.diaryLog) ? c.diaryLog : [];
  return new Set(rows.map((x) => String(x?.date || '').slice(0, 10)).filter(Boolean)).size;
}

// 완료 현장 기록 → 실측 초안. 반환값은 저장 패치가 아니라 확인 카드 입력이다.
// manual: 이미 손으로 적은 actuals 값(덮지 않음), draft: 미리 채울 후보,
// needsConfirm: 사람이 눌러야 확정되는 칸, missing: 기록이 없어 손입력만 남는 칸.
export function deriveActualsDraft(c) {
  const completed = isCompletedCase(c);
  const manual = {};
  for (const k of ['sentMan', 'contractMan', 'settledMan', 'days', 'crewDays', 'costMan']) {
    if (num(c?.actuals?.[k]) > 0) manual[k] = num(c.actuals[k]);
  }
  const draft = {};
  const put = (key, value, source, confidence) => {
    if (!(value > 0) || manual[key]) return;
    draft[key] = { value: Math.round(value * 10) / 10, source, confidence };
  };

  const sent = sentPriceOf(c);
  put('sentMan', sent.man, sent.source === 'manual' ? '수동 입력' : '보낸 견적 기록', 'high');

  // 정산 후보: 완료 현장의 입금 원장 합계. 잔금 입금이 있거나 정산 완료
  // 상태면 신뢰도 높음, 아니면 '받은 돈 합계'일 뿐이라 확인 강도를 높인다.
  const payments = livePayments(c || {});
  const paidTotal = paymentTotal(payments);
  const hasBalance = payments.some((p) => p.kind === 'balance');
  if (completed) {
    put('settledMan', paidTotal, '입금 기록 합계',
      hasBalance || c?.collection === 'settled' ? 'high' : 'medium');
  }

  // 계약 후보: 보낸 금액 + 합의된 추가작업. 협상 인하·미합의 추가는 모르므로
  // 항상 확인 대상이다(자동 확정 금지).
  const extra = agreedExtraDelta(c);
  if (sent.man > 0) {
    put('contractMan', sent.man + extra,
      extra ? '보낸 금액+합의된 추가작업' : '보낸 금액 그대로(협상 인하 미반영)',
      extra ? 'medium' : 'low');
  }

  const crew = crewLogSummary(c?.crewLog);
  const waste = wasteLogSummary(c?.wasteLog);
  put('days', crew.days || diaryDays(c), crew.days ? '인부 기록 날짜 수' : '현장 일지 날짜 수',
    crew.days ? 'high' : 'medium');
  put('crewDays', crew.personDays, '인부 기록 인원 합', crew.wageUnknown ? 'medium' : 'high');

  // 원가 부분합: 인부 임금+폐기물 실비만으로는 자재·장비가 빠져 있다.
  // 두 기록이 다 있고 빠진 금액이 없을 때만 '후보', 아니면 참고값으로만.
  const costPartial = crew.totalMan + waste.costMan;
  const costComplete = crew.totalMan > 0 && waste.costMan > 0
    && crew.wageUnknown === 0 && waste.costKnown === waste.count;
  const costReference = costPartial > 0
    ? { value: Math.round(costPartial * 10) / 10, complete: costComplete,
        crewMan: crew.totalMan, wasteMan: waste.costMan,
        wasteTrips: waste.trips }
    : null;
  if (costComplete) put('costMan', costPartial, '인부 임금+폐기물 실비 합', 'medium');

  // 식별 답 정답 여부 — 답했던 축 중 아직 안 찍은 것만 묻는다(기존 규칙 재사용).
  const identify = c?.actuals?.identify || {};
  const identifyQuestions = answeredAxes(c)
    .filter((a) => !['yes', 'no'].includes(identify[a.id]))
    .map((a) => a.id);

  // 퍼널 조인 키 — 발송 스냅샷(현장 미러)에서 식별 완료·추측·우회를 가져온다.
  // 조건부 오차(완료·추측없음/추측포함/미완료) 분리는 이 조인이 전제다.
  const snaps = Array.isArray(c?.identifyFunnel?.snapshots) ? c.identifyFunnel.snapshots : [];
  const snap = snaps[snaps.length - 1] || null;
  const funnelJoin = snap ? {
    identifyComplete: snap.identifyComplete === true,
    bypass: snap.bypass === true,
    hasGuess: !!(snap.axes && Object.values(snap.axes).some((v) => v === 'guessed'
      || v?.status === 'guessed')),
    sentAmountMan: num(snap.amountMan) || num(snap.finalMan),
  } : null;

  const keys = ACTUALS_DRAFT_FIELDS.map((f) => f.key);
  return {
    eligible: completed,
    manual,
    draft,
    costReference,
    identifyQuestions,
    funnelJoin,
    autoFilled: keys.filter((k) => draft[k] || manual[k]),
    needsConfirm: keys.filter((k) => draft[k]
      && ACTUALS_DRAFT_FIELDS.find((f) => f.key === k)?.confirm),
    missing: keys.filter((k) => !draft[k] && !manual[k]),
  };
}
