// 부모님 폰으로 AI 키 보내기 — 키를 URL 해시(#key=)에만 담는다.
// · 해시는 서버로 전송되지 않고 서버 로그에도 남지 않는다.
// · 다만 메신저 대화·브라우저 기록에는 링크가 남을 수 있어 만료(10분)를 넣고,
//   받는 쪽은 열자마자 해시를 지운다. 1회성은 서버가 없어 강제할 수 없다
//   (같은 링크를 만료 전에 다시 열면 또 저장된다) — 그래서 짧은 만료+가족에게만.
// · 인코딩은 암호가 아니라 눈속임 수준이다. 키 값은 코드·기록에 남기지 않는다.
export const KEY_HASH_PREFIX = '#key=';
export const KEY_LINK_TTL_MS = 10 * 60 * 1000;

const OBF = 'hyunjang-key-share:v1';
const toBytes = (str) => unescape(encodeURIComponent(str));
const fromBytes = (bytes) => decodeURIComponent(escape(bytes));
function xorBytes(bytes, key) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += String.fromCharCode(bytes.charCodeAt(i) ^ key.charCodeAt(i % key.length));
  }
  return out;
}
const toB64Url = (bin) => btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64Url = (text) => {
  const padded = String(text || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = padded.length % 4 ? '='.repeat(4 - (padded.length % 4)) : '';
  return atob(padded + pad);
};

export function encodeKeyLink(apiKey, now = Date.now()) {
  const k = String(apiKey || '').trim();
  if (!k) return '';
  return toB64Url(xorBytes(toBytes(JSON.stringify({ k, exp: now + KEY_LINK_TTL_MS })), OBF));
}

// {key} 또는 {error:'expired'|'invalid'}
export function decodeKeyLink(code, now = Date.now()) {
  try {
    const obj = JSON.parse(fromBytes(xorBytes(fromB64Url(String(code || '').trim()), OBF)));
    if (!obj || typeof obj.k !== 'string' || !obj.k.trim()) return { error: 'invalid' };
    if (!obj.exp || now > obj.exp) return { error: 'expired' };
    // 라운드134: 먼 미래 만료(조작된 링크)는 10분 링크로 인정하지 않는다 (시계 차이 여유 1시간)
    if (obj.exp > now + KEY_LINK_TTL_MS + 60 * 60 * 1000) return { error: 'expired' };
    return { key: obj.k.trim() };
  } catch (e) {
    return { error: 'invalid' };
  }
}

export function buildKeyUrl(apiKey, now = Date.now()) {
  const code = encodeKeyLink(apiKey, now);
  if (!code) return '';
  const base = typeof window !== 'undefined' && window.location?.origin
    ? `${window.location.origin}${window.location.pathname}`
    : 'https://hyunjang-pro.github.io/ai-site-manager/';
  return `${base}${KEY_HASH_PREFIX}${code}`;
}

export function readKeyHash(hash) {
  const h = String(hash ?? (typeof window !== 'undefined' ? window.location.hash : '') ?? '');
  if (!h.startsWith(KEY_HASH_PREFIX)) return '';
  try { return decodeURIComponent(h.slice(KEY_HASH_PREFIX.length)); } catch (e) { return h.slice(KEY_HASH_PREFIX.length); }
}
