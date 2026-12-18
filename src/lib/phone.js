// 전화 걸기 링크 (라운드256) — 연락처를 다 적기 전(예: 010만)에도 전화 버튼이
// 살아 있어 눌면 엉뚱한 번호로 걸리거나 전화 앱 오류가 났다. 국내 번호로
// 걸 수 있는 자릿수(9~11자리, +82 포함 시 환산)일 때만 링크를 만든다.
export function telHrefFor(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  // +82 10-1234-5678 형태로 적은 번호는 국내 표기로 되돌린다
  if (digits.startsWith('82') && digits.length >= 11 && digits.length <= 13) {
    digits = `0${digits.slice(2)}`;
  }
  if (digits.length < 9 || digits.length > 11) return '';
  if (!digits.startsWith('0')) return '';
  return `tel:${digits}`;
}
