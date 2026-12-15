// Gemini 키 저장 — App(초기 청크)이 gemini.js 전체(분류 엔진 포함)를 끌어오지
// 않도록 키 읽기/쓰기만 분리했다 (라운드23 초기청크 축소). 키는 이 브라우저
// localStorage에만 둔다.
export const GEMINI_KEY_STORAGE = 'aiSiteManager.geminiKey';

export function getGeminiKey() {
  try {
    return (localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim();
  } catch (e) {
    return '';
  }
}

export function setGeminiKey(key) {
  try {
    const v = String(key || '').trim();
    if (v) localStorage.setItem(GEMINI_KEY_STORAGE, v);
    else localStorage.removeItem(GEMINI_KEY_STORAGE);
  } catch (e) {
    // ignore
  }
}

export function hasGeminiKey() {
  return !!getGeminiKey();
}
