// 글자 크게 보기 — 루트 글자 크기를 키워 rem 기반 타입 스케일 전체를 올린다.
// 설정값은 이 기기에 저장한다(부모님 폰마다 따로 켤 수 있게).
const KEY = 'aiSiteManager.bigText';

export function getBigText() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function applyBigText(big) {
  try {
    if (typeof document !== 'undefined') {
      document.documentElement.style.fontSize = big ? '18px' : '';
      document.documentElement.dataset.bigText = big ? '1' : '';
    }
  } catch {
    /* 무시 */
  }
}

export function setBigText(big) {
  try {
    localStorage.setItem(KEY, big ? '1' : '0');
  } catch {
    /* 무시 */
  }
  applyBigText(big);
}
