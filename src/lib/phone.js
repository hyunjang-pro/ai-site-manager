// 전화 걸기 링크 (라운드256) — 연락처를 다 적기 전(예: 010만)에도 전화 버튼이
// 살아 있어 눌면 엉뚱한 번호로 걸리거나 전화 앱 오류가 났다. 국내 번호로
// 걸 수 있는 자릿수(9~11자리, +82 포함 시 환산)일 때만 링크를 만든다.
export function telHrefFor(raw) {
  // 라운드308: '010-1234-5678 내선 3'은 내선 숫자가 붙어 12자리가 돼
  // 전화 버튼이 죽었다. 내선 표기 뒤는 버리고 본번호만 건다.
  const main = String(raw || '').split(/내선|ext\.?/i)[0];
  let digits = main.replace(/\D/g, '');
  // 대표번호(1588·1577·1544 등 8자리)는 관리사무소·업체 번호로 자주 적힌다
  if (/^1[568][0-9]{2}[0-9]{4}$/.test(digits)) return `tel:${digits}`;
  if (!digits) return '';
  // +82 10-1234-5678 형태로 적은 번호는 국내 표기로 되돌린다
  if (digits.startsWith('82') && digits.length >= 11 && digits.length <= 13) {
    digits = `0${digits.slice(2)}`;
  }
  if (digits.length < 9 || digits.length > 11) return '';
  if (!digits.startsWith('0')) return '';
  return `tel:${digits}`;
}
