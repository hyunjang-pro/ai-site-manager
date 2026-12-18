// 홈 현장 목록 (라운드102) — 부모님이 어제 손본 현장을 바로 찾게 한다.
// 만든 날짜순이면 오래된 현장을 어제 고쳐도 목록 아래에 묻힌다.
// 최근 손본 날짜(updatedAt)순으로 세우고, 전화 뒷자리·지역·공사 종류로도 찾는다.
const digits = (v) => String(v || '').replace(/\D/g, '');

export function caseActivityDate(c) {
  const d = String(c?.updatedAt || c?.createdAt || '');
  return /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : '';
}

export function sortHomeCases(list = []) {
  // 라운드283: 날짜만 비교하면 같은 날 저녁에 손본 옛 현장이 아침에 손본
  // 새 현장 아래로 묻혔다 — 수정 시각 전체로 비교한다(옛 날짜 값도 동작).
  const stamp = (c) => String(c?.updatedAt || c?.createdAt || '');
  return [...(Array.isArray(list) ? list : [])].sort((a, b) =>
    stamp(b).localeCompare(stamp(a))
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
  // 라운드283: '010 1234 5678'처럼 띄어 친 전화번호는 낱말별로 쪼개져
  // '없음'이 떴다 — 숫자만 이어 붙인 전체가 번호에 들어가면 찾는다.
  const qDigits = digits(q);
  if (qDigits.length >= 7 && phoneDigits.includes(qDigits)
    && q.split(/\s+/).every((token) => /^\d[\d-]*$/.test(token))) return true;
  return q.split(/\s+/).every((token) => {
    if (text.includes(token)) return true;
    // 전화번호는 하이픈 없이 뒷자리만 쳐도 찾는다 (부모님은 뒷자리로 기억한다)
    const tDigits = digits(token);
    return tDigits.length >= 4 && phoneDigits.includes(tDigits);
  });
}

// 라운드160: 월 그룹이 '최근 손본 달' 기준이라 옛 완료 현장을 고치면 이번 달로 옮겨져
// 월별 요약이 틀어졌다. 완료 현장은 완료일(없으면 시작일→만든 날), 진행 중은 시작일 기준.
export function caseMonthDate(c) {
  const pick = c?.stage === 'closed'
    ? (c?.completedDate || c?.startDate || c?.createdAt)
    : (c?.startDate || c?.createdAt || c?.updatedAt);
  const d = String(pick || '');
  return /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : '';
}
const finMan = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.min(1e7, Math.max(-1e7, n)) : 0; };
export function monthlySummary(list = []) {
  const rows = Array.isArray(list) ? list : [];
  // 라운드289: 비유한 금액이 정산 보고서에 ∞만원·NaN으로 나갔다
  return {
    count: rows.length,
    total: rows.reduce((sum, c) => sum + Math.max(0, finMan(c?._calc?.finalPrice)), 0),
    paid: rows.reduce((sum, c) => sum + Math.max(0, finMan(c?._calc?.paid)), 0),
    remaining: rows.reduce((sum, c) => sum + Math.max(0, finMan(c?._calc?.remaining)), 0),
    // 라운드165: 초과 입금(받은 돈 > 최종 금액)은 remaining이 0으로 잘려
    // 어디에도 안 보였다 — 돌려줄 돈이 숨어 있었다. 따로 센다.
    overpaid: rows.reduce((sum, c) => sum + Math.max(0, finMan(c?._calc?.paid) - Math.max(0, finMan(c?._calc?.finalPrice))), 0),
    settledCount: rows.filter((c) => c?.stage === 'closed').length,
  };
}

// 정산 보고서 (라운드165) — 내부용 한 장. 원가·마진은 넣지 않고
// 현장별 최종 금액·받은 돈·받을 돈·초과 입금만 적는다.
export function settlementReportText(rows = [], title = '정산 보고서') {
  const list = Array.isArray(rows) ? rows : [];
  const s = monthlySummary(list);
  const lines = [`[${title}]`, `현장 ${s.count}건 (정산 완료 ${s.settledCount}건)`,
    `최종 금액 합계 ${Math.round(s.total).toLocaleString('ko-KR')}만원 · 받은 돈 ${Math.round(s.paid).toLocaleString('ko-KR')}만원 · 받을 돈 ${Math.round(s.remaining).toLocaleString('ko-KR')}만원`];
  if (s.overpaid > 0) lines.push(`초과 입금 ${Math.round(s.overpaid).toLocaleString('ko-KR')}만원 — 돌려주거나 다음 공사와 정산하세요.`);
  lines.push('');
  list.forEach((c) => {
    const final = Math.round(Math.max(0, finMan(c?._calc?.finalPrice)));
    const paid = Math.round(Math.max(0, finMan(c?._calc?.paid)));
    const rem = Math.round(finMan(c?._calc?.remaining));
    lines.push(`· ${c?.title || '현장'} — 최종 ${final.toLocaleString('ko-KR')}만 · 받음 ${paid.toLocaleString('ko-KR')}만 · ${rem > 0 ? `받을 돈 ${rem.toLocaleString('ko-KR')}만` : rem < 0 ? `초과 ${Math.abs(rem).toLocaleString('ko-KR')}만` : '정산 완료'}`);
  });
  return lines.join('\n');
}
