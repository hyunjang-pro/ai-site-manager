// 우회 사유 서명 바인딩 (라운드66, crossreview-r66 P0-3)
// 예전에는 사유 문자열 존재만으로 게이트가 영구 해제됐다. 이제 우회는
// 누른 시점의 금액·하한·규모·범위·남은 확인 목록에 묶인다. 금액을 더
// 깎거나 범위가 바뀌면 서명이 어긋나 다시 사유를 남겨야 한다.
// 라운드722: 최종 견적 여부와 문서 종류도 서명에 묶는다 — 가견적에서 남긴
// 사유를 최종 견적·계약서·지원금 서류에 재사용할 수 없다. 부가세·지급
// 계획·제외 범위/항목이 바뀌어도 다시 남겨야 한다.
const normalizeKind = (kind) => {
  const k = String(kind || 'quote');
  return k === 'estimate' ? 'quote' : k;
};

export function gateBypassSignature(c, calc, kind = 'quote') {
  const plan = c?.paymentPlan && typeof c.paymentPlan === 'object' ? c.paymentPlan : {};
  return [
    'bypass',
    normalizeKind(kind),
    c?.finalQuote === true ? 'final' : 'prelim',
    Math.round(Number(calc?.clientPrice) || 0),
    Math.round(Number(calc?.effectiveFloorPrice || calc?.floorPrice) || 0),
    calc?.belowFloor === true ? 'below' : 'above',
    `${c?.sizeValue || ''}${c?.sizeUnit || ''}`,
    calc?.trade || c?.trade || '',
    Array.isArray(c?.subScopes) ? c.subScopes.join('+') : '',
    c?.demolition?.scopeKind || '',
    (calc?.identifyMissing || []).join(','),
    c?.includeVat === true ? 'vat' : 'novat',
    `${plan.deposit ?? ''}/${plan.mid ?? ''}/${plan.balance ?? ''}`,
    Array.isArray(c?.excludedScopes) ? c.excludedScopes.join('+') : '',
    Array.isArray(c?.excludedItems) ? c.excludedItems.join('+') : '',
    // 라운드733: 범위 확인 질문이 새로 생기거나 규모 추정·예비비·단계가 바뀌면
    // 옛 우회 사유를 재사용할 수 없다.
    c?.scopeCheck?.question || '',
    c?.sizeEstimated === true ? 'size-est' : 'size-known',
    c?.bufferRate === undefined || c?.bufferRate === null ? '' : String(c.bufferRate),
    c?.stage || '',
  ].join('|');
}

export function makeGateBypass(c, calc, reason, at = new Date().toISOString(), kind = 'quote') {
  return { reason, at, kind: normalizeKind(kind), signature: gateBypassSignature(c, calc, kind) };
}

// 서명 없는 옛 우회는 무효다 — 다시 눌러 지금 금액 기준으로 남겨야 한다.
export function gateBypassValid(c, calc, kind = 'quote') {
  const b = c?.gateBypass;
  if (!b || typeof b.reason !== 'string' || !b.reason.trim() || !b.signature) return false; // 라운드701 비문자열 사유 무효
  return b.signature === gateBypassSignature(c, calc, kind);
}
