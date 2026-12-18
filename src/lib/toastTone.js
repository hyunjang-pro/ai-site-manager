// 토스트 톤 판정 (라운드206) — 실패·차단 안내에도 초록 체크가 붙어
// 부모님이 "됐다"고 읽던 것을 막는다. 호출부가 100곳이 넘어 메시지 문구로
// 판정한다. 순서: ①강한 실패·부분 실패 신호면 경고(성공 문구가 섞여도)
// ②성공 문구가 있으면 성공 ③성공 없이 시키는 말만 있으면 경고.
const FAIL = [
  /실패/, /못했/, /못 찾/, /찾지 못/, /읽지 못/, /붙이지 못/, /하지 못/,
  /없습니다/, /없어요/, /안 됩니다/, /안 열려/, /부족해/,
  /같은 내용이라/, /빼고 붙였/, /까지입니다/, /0만원이에요/,
  /안 끝난/, /글자가 없/, /위험/, /막혀/, /차단/,
];
const SUCCESS = /했습니다|됐습니다|되었습니다|완료|열립니다|붙였습니다|되돌렸습니다|바꿨습니다|골랐습니다|넣었습니다|남겼습니다|뺐습니다|들었습니다|왔습니다|이어가세요/;
const GUIDANCE = /먼저|주세요|누르세요|채우세요|적어|골라|넣어|확인해|다시|직접|하세요|보세요/;

export function toastTone(message) {
  const m = String(message || '').trim();
  if (!m) return 'ok';
  if (FAIL.some((re) => re.test(m))) return 'warn';
  if (SUCCESS.test(m)) return 'ok';
  if (GUIDANCE.test(m)) return 'warn';
  return 'ok';
}

// 라운드212: 토스트가 길이와 상관없이 2.6초 만에 사라져, 긴 차단 안내
// ("먼저 …를 적어 주세요" 등)를 부모님이 다 읽기 전에 놓쳤다.
// 경고는 최소 5초, 글자 수만큼 늘려 최대 9초. 짧은 성공 안내는 기존대로.
export function toastDurationMs(message) {
  const m = String(message || '').trim();
  if (!m) return 2600;
  const byLength = 2600 + Math.max(0, m.length - 18) * 110;
  const floor = toastTone(m) === 'warn' ? 5000 : 2600;
  return Math.min(9000, Math.max(floor, byLength));
}
