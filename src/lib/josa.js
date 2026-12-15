// 조사 헬퍼 — 변수 뒤 조사를 받침에 맞게 붙인다. "도배으로/도배은" 같은 오류 방지.
// 사용: josa('도배', '으로/로') → '도배로', withJosa(word,'은/는')도 같은 함수.
const DIGIT_SOUND = { 0: '영', 1: '일', 2: '이', 3: '삼', 4: '사', 5: '오', 6: '육', 7: '칠', 8: '팔', 9: '구' };

function lastSound(word) {
  const t = String(word ?? '').trim().replace(/[)\]】」』"']+$/g, '').trim();
  if (!t) return '';
  const ch = t[t.length - 1];
  if (DIGIT_SOUND[ch]) return DIGIT_SOUND[ch];
  return ch;
}

// 받침 종류: 0=없음, 8=ㄹ, 그 외=있음. 한글이 아니면 받침 없음으로 본다.
export function batchim(word) {
  const ch = lastSound(word);
  const code = ch.charCodeAt(0);
  if (!(code >= 0xac00 && code <= 0xd7a3)) return 0;
  return (code - 0xac00) % 28;
}

const PAIRS = {
  '은/는': ['은', '는'],
  '이/가': ['이', '가'],
  '을/를': ['을', '를'],
  '와/과': ['와', '과'],
  '으로/로': ['으로', '로'], // ㄹ 받침은 '로' (욕실로, 필름으로 아님 주의: 필름은 ㅁ이라 '으로')
  '이라/라': ['이라', '라'],
  '이에요/예요': ['이에요', '예요'],
};

export function josa(word, pair) {
  const [withB, withoutB] = PAIRS[pair] || String(pair).split('/');
  const b = batchim(word);
  const useWith = pair === '으로/로' ? b !== 0 && b !== 8 : b !== 0;
  return `${String(word ?? '')}${useWith ? withB : withoutB}`;
}
export const withJosa = josa;
