import { copyGateForText, sanitizeVendorText } from './copyGuard.js';

// 복사 버튼 공통 — 사파리·인앱 브라우저에서 clipboard가 막히면 textarea로 대체한다.
export function copyText(text, showToast, msg = '복사했습니다') {
  const done = () => showToast && showToast(msg);
  try {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallback(text, done));
    } else {
      fallback(text, done);
    }
  } catch (e) {
    fallback(text, done);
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

function fallback(text, done) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    done();
  } catch (e) {
    // ignore
  }
}
