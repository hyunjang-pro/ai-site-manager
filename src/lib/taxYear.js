// 연말 통계·세무 자료 (라운드170) — 세금계산서 발행 체크가 견적서 문구에만
// 나타나고, 한 해 발행분을 모아 보는 곳이 없었다. 연말에 세무사에게 넘길
// 목록을 만든다. 실제 발행 내역 대조용 참고 자료이며 신고를 대신하지 않는다.
// 내부 전용: 원가·마진 없음, 손님 문서 아님.
import { caseMonthDate } from './homeList.js';

const man = (v) => `${Math.round(Number(v) || 0).toLocaleString('ko-KR')}만원`;

// 세금계산서 기준일: 완료일 → 계약일 → 월 기준일. 연도가 다르면 그 해 자료가 아니다.
export function taxYearOf(c) {
  const d = String(c?.completedDate || c?.contractDate || caseMonthDate(c) || '');
  return /^\d{4}-/.test(d) ? d.slice(0, 4) : '';
}

// rows: _calc(finalPrice 만원)가 붙은 현장 목록. 발행 체크된 현장만 센다.
// 부가세 포함 금액이면 공급가를 역산하고, 별도면 최종 금액이 공급가다.
export function yearlyTaxSummary(rows = [], year = '') {
  const list = (Array.isArray(rows) ? rows : [])
    .filter((c) => c?.taxInvoice && (!year || taxYearOf(c) === String(year)))
    .map((c) => {
      const rawTotal = Number(c?._calc?.finalPrice);
      const total = Number.isFinite(rawTotal) ? Math.min(1e7, Math.max(0, rawTotal)) : 0; // 라운드289 비유한 방어
      const supply = c?.includeVat ? Math.round((total / 1.1) * 10) / 10 : total;
      const vat = c?.includeVat ? Math.round((total - supply) * 10) / 10 : Math.round(total * 0.1 * 10) / 10;
      return { title: c?.title || '현장', date: c?.completedDate || c?.contractDate || caseMonthDate(c) || '', supply, vat, total: supply + vat };
    })
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  return {
    year: String(year || ''),
    rows: list,
    count: list.length,
    supply: list.reduce((s, r) => s + r.supply, 0),
    vat: list.reduce((s, r) => s + r.vat, 0),
    total: list.reduce((s, r) => s + r.total, 0),
  };
}

export function yearlyTaxText(rows = [], year = '') {
  const s = yearlyTaxSummary(rows, year);
  const lines = [`[${s.year ? `${s.year}년 ` : ''}세금계산서 발행 목록] 내부 자료 — 실제 발행 내역과 대조하세요`];
  if (!s.count) {
    lines.push('세금계산서 발행으로 체크된 현장이 없습니다. 현장마다 수익 화면에서 체크해야 여기에 모입니다.');
    return lines.join('\n');
  }
  lines.push(`발행 ${s.count}건 · 공급가액 합계 ${man(s.supply)} · 부가세 합계 ${man(s.vat)} · 총 ${man(s.total)}`, '');
  s.rows.forEach((r) => {
    lines.push(`· ${r.date || '날짜 없음'} ${r.title} — 공급가 ${man(r.supply)} · 부가세 ${man(r.vat)} · 총 ${man(r.total)}`);
  });
  lines.push('', '주의: 앱 체크 기준 참고 목록입니다. 홈택스 실제 발행 내역과 금액·날짜가 같은지 확인한 뒤 세무사에게 넘기세요.');
  return lines.join('\n');
}
