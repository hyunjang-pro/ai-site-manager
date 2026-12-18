// 홈 현장 목록 (라운드102) — 부모님이 어제 손본 현장을 바로 찾게 한다.
// 만든 날짜순이면 오래된 현장을 어제 고쳐도 목록 아래에 묻힌다.
// 최근 손본 날짜(updatedAt)순으로 세우고, 전화 뒷자리·지역·공사 종류로도 찾는다.
const digits = (v) => String(v || '').replace(/\D/g, '');

export function caseActivityDate(c) {
  const d = String(c?.updatedAt || c?.createdAt || '');
  return /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : '';
}

export function sortHomeCases(list = []) {
  return [...(Array.isArray(list) ? list : [])].sort((a, b) =>
    caseActivityDate(b).localeCompare(caseActivityDate(a))
    || String(b?.createdAt || '').localeCompare(String(a?.createdAt || ''))
    || String(a?.id || '').localeCompare(String(b?.id || '')));
}

export function caseMatchesQuery(c, query, tradeLabel = '') {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const text = `${c?.title || ''} ${c?.clientName || ''} ${c?.location || ''} ${c?.region || ''} ${tradeLabel || ''} ${c?.notes || ''}`.toLowerCase();
  // 라운드135: "안동 철거"처럼 띄어 쓴 두 낱말은 각각 들어 있으면 찾는다
  // (한 덩어리로만 찾으면 순서·붙임이 달라 '없음'이 떴다).
  const phoneDigits = digits(c?.clientPhone);
  return q.split(/\s+/).every((token) => {
    if (text.includes(token)) return true;
    // 전화번호는 하이픈 없이 뒷자리만 쳐도 찾는다 (부모님은 뒷자리로 기억한다)
    const tDigits = digits(token);
    return tDigits.length >= 4 && phoneDigits.includes(tDigits);
  });
}
