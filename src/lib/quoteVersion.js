// 보낸 견적 판(version) 이름표·중복 경계 (라운드142).
// 예전에는 최종 견적으로 보내도 이름표가 '수정본'으로 남아, 어느 판이 최종인지
// 기록만 보고는 알 수 없었다. 같은 내용을 저장 버튼으로 여러 번 쌓아
// 이력이 같은 판으로 오염되는 것도 막는다.

export function versionLabelFor(c, no) {
  if (c?.finalQuote === true) return '최종본';
  if (c?.stage === 'prelim') return '가견적';
  return Number(no) <= 1 ? '가견적' : '수정본';
}

// 옛 기록 표시 정합 — finalQuote로 보낸 판은 이름표가 수정본이어도 최종본으로 읽는다.
export function displayVersionLabel(v) {
  if (v?.finalQuote === true) return '최종본';
  return String(v?.label || '가견적');
}

const contentKey = (v) => JSON.stringify({
  finalPrice: Math.round(Number(v?.finalPrice) || 0),
  clientPrice: Math.round(Number(v?.clientPrice) || 0),
  finalQuote: v?.finalQuote === true,
  vatNote: v?.vatNote || '',
  paymentText: v?.paymentText || '',
  periodText: v?.periodText || '',
  // 라운드161: 유효기간이 지난 견적을 다시 발행해 재발송하면 내용이 같아도
  // 새 판이다. 특약이 바뀐 판도 마찬가지 — 둘 다 중복으로 막으면 안 된다.
  validUntil: v?.validUntil || '',
  clauses: Array.isArray(v?.clauses) ? v.clauses : [],
  lines: (Array.isArray(v?.lines) ? v.lines : []).map((l) => [l?.name || '', Math.round(Number(l?.amount) || 0)]),
  excluded: Array.isArray(v?.excluded) ? v.excluded : [],
});

// 직전 판과 내용이 완전히 같으면 새 판을 쌓지 않는다.
// 단, '저장만' 한 판을 '보냄'으로 올리는 기록은 실제 발송이라 허용한다.
export function isDuplicateVersion(versions, snap) {
  const list = Array.isArray(versions) ? versions : [];
  const last = list[list.length - 1];
  if (!last || !snap) return false;
  if (contentKey(last) !== contentKey(snap)) return false;
  if (snap.sent && !last.sent) return false;
  return true;
}
