// 다기기·다탭 동시편집 충돌 감지 (라운드68)
// 서버가 없어 자동 병합은 못 한다. 대신 다른 화면이 장부를 바꿨으면
// 조용히 덮어쓰지 않고, 어느 쪽을 쓸지 사람이 고르게 한다.
export function stateFingerprint(state) {
  if (!state || typeof state !== 'object') return '';
  const { lastSaved, ...rest } = state;
  const text = JSON.stringify(rest);
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;
  }
  return `${text.length}:${hash}`;
}

// storage 이벤트로 온 원문과 지금 화면 상태가 다르면 충돌 후보.
// 내가 방금 저장한 것과 같은 내용이면 충돌이 아니다.
export function detectExternalChange(rawValue, currentState) {
  if (!rawValue) return null;
  let parsed;
  try { parsed = JSON.parse(rawValue); } catch (e) { return null; }
  if (!parsed || !Array.isArray(parsed.cases)) return null;
  if (stateFingerprint(parsed) === stateFingerprint(currentState)) return null;
  return parsed;
}

export function storageUsage(state, limitChars = 5_000_000) {
  const chars = JSON.stringify(state || {}).length;
  return {
    chars,
    limitChars,
    pct: Math.min(100, Math.round((chars / limitChars) * 100)),
    nearLimit: chars > limitChars * 0.8,
  };
}
