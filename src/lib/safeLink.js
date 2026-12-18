// 외부 링크 스킴 검증 (라운드251) — 장부 백업 파일·공고 데이터에서 온 주소가
// 그대로 href에 들어가면, 악성 주소(javascript: 등)를 눌렀을 때 이 앱 화면에서
// 실행돼 장부·키가 새어 나갈 수 있다. http/https 주소만 링크로 내보낸다.
export function safeHttpUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:' ? s : '';
  } catch (e) {
    return '';
  }
}

// 사진 저장 링크는 이 기기에서 만든 blob:/data:image 주소만 허용한다.
export function safeDownloadUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.startsWith('blob:')) return s;
  if (/^data:image\/(png|jpe?g|webp|gif);/i.test(s)) return s;
  return safeHttpUrl(s);
}
