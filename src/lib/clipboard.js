import { copyGateForText, sanitizeVendorText } from './copyGuard.js';

// 복사 버튼 공통 — 사파리·인앱 브라우저에서 clipboard가 막히면 textarea로 대체한다.
// 라운드87: 복사가 실제로 실패했는데 "복사했습니다"라고 알리던 경로를 막는다.
// 부모님이 빈 클립보드를 손님에게 붙여넣는 사고가 복사 실패보다 비싸다.
const FAIL_MSG = '복사하지 못했어요 — 화면 글을 길게 눌러 직접 복사해 주세요';

export function copyText(text, showToast, msg = '복사했습니다') {
  const done = () => showToast && showToast(msg);
  const fail = () => showToast && showToast(FAIL_MSG);
  try {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallback(text, done, fail));
    } else {
      fallback(text, done, fail);
    }
  } catch (e) {
    fallback(text, done, fail);
  }
}

// 손님·업체에게 나가는 글 전용 — 금지어가 있으면 복사하지 않고 이유를 크게 알린다.
export function copyGuardedText(text, showToast, msg = '복사했습니다', opts = {}) {
  const gate = copyGateForText(text, opts);
  if (!gate.ok) {
    showToast?.(gate.missing[0]);
    return false;
  }
  copyText(text, showToast, msg);
  return true;
}

export function copyVendorText(text, showToast, msg = '발주 내용을 복사했습니다') {
  return copyGuardedText(sanitizeVendorText(text), showToast, msg, { client: false });
}

// 폰 공유 창(카톡 등)으로 바로 보내기 (라운드87) — 복사→붙여넣기 두 단계를
// 줄인다. 금지어 게이트는 복사와 똑같이 적용하고, 공유 창이 없거나
// 실패하면 복사로 떨어진다. 취소(AbortError)는 실패로 알리지 않는다.
export function shareGuardedText(text, showToast, opts = {}) {
  const gate = copyGateForText(text, opts);
  if (!gate.ok) {
    showToast?.(gate.missing[0]);
    return false;
  }
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    navigator.share({ text }).catch((e) => {
      if (e && e.name === 'AbortError') return;
      copyText(text, showToast, '공유 창이 안 열려 복사했습니다 — 카톡에 붙여넣어 주세요');
    });
    return true;
  }
  copyText(text, showToast, '복사했습니다 — 카톡에 붙여넣어 주세요');
  return true;
}

function fallback(text, done, fail) {
  // 라운드248: 임시 칸으로 포커스를 옮긴 뒤 원래 버튼으로 돌려준다 —
  // 복사 후 키보드·읽어주기 위치가 화면 맨 위로 튀지 않게 한다.
  const prevFocus = typeof document !== 'undefined' ? document.activeElement : null;
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const okCopy = document.execCommand('copy');
    document.body.removeChild(ta);
    if (prevFocus && document.contains(prevFocus)) prevFocus.focus?.({ preventScroll: true });
    if (okCopy) done();
    else fail();
  } catch (e) {
    if (prevFocus && document.contains(prevFocus)) prevFocus.focus?.({ preventScroll: true });
    fail();
  }
}
