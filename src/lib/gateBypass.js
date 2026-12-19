// 우회 사유 서명 바인딩 (라운드66, crossreview-r66 P0-3)
// 예전에는 사유 문자열 존재만으로 게이트가 영구 해제됐다. 이제 우회는
// 누른 시점의 금액·하한·규모·범위·남은 확인 목록에 묶인다. 금액을 더
// 깎거나 범위가 바뀌면 서명이 어긋나 다시 사유를 남겨야 한다.
export function gateBypassSignature(c, calc) {
  return [
    'bypass',
    Math.round(Number(calc?.clientPrice) || 0),
    Math.round(Number(calc?.effectiveFloorPrice || calc?.floorPrice) || 0),
    calc?.belowFloor === true ? 'below' : 'above',
    `${c?.sizeValue || ''}${c?.sizeUnit || ''}`,
    calc?.trade || c?.trade || '',
    Array.isArray(c?.subScopes) ? c.subScopes.join('+') : '',
    c?.demolition?.scopeKind || '',
    (calc?.identifyMissing || []).join(','),
  ].join('|');
}

export function makeGateBypass(c, calc, reason, at = new Date().toISOString()) {
  return { reason, at, signature: gateBypassSignature(c, calc) };
}

// 서명 없는 옛 우회는 무효다 — 다시 눌러 지금 금액 기준으로 남겨야 한다.
export function gateBypassValid(c, calc) {
  const b = c?.gateBypass;
  if (!b || typeof b.reason !== 'string' || !b.reason.trim() || !b.signature) return false; // 라운드701 비문자열 사유 무효
  return b.signature === gateBypassSignature(c, calc);
}
