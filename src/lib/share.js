// 가족 폰에 설정 보내기 — 업체 정보·단가표만 URL 해시(#share=)에 담는다.
// · API 키·계좌·사업자번호 같은 비밀값은 링크에 넣지 않는다. 링크가 새면 그대로 노출되기 때문이다.
// · URL 해시(# 뒤)는 서버로 전송되지 않지만, 메신저·브라우저 기록에는 남는다.
// · 이 인코딩은 암호가 아니라 눈속임 수준(코드를 보면 풀 수 있음)이다 — 링크는 가족에게만 보낸다.
import { FAMILY_PIN } from './auth.js';
// 상수 하나 때문에 gemini.js 전체(classify 포함)가 초기 청크에 끌려오지 않게 원본에서 가져온다.
import { GEMINI_KEY_STORAGE } from './geminiKey.js';
import { mergeRates, DEFAULT_RATES } from './rates.js';

export const SHARE_HASH_PREFIX = '#share=';
// 가족 설정 링크 만료 (라운드62): 단가표가 든 링크가 메신저에 오래 남지 않게 7일.
export const SHARE_LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const SHARE_PIN = FAMILY_PIN;

// 인력 소개비 상한 10% (직업안정법) — 설정 저장·공유 링크·백업 어디로 들어와도
// 0~10으로 맞춘다. 0%도 유효한 값이라 빈칸·깨진 값만 기본 10으로 돌린다 (라운드134).
export function normalizeAgencyFeeRate(v) {
  if (v === '' || v === null || v === undefined) return 10;
  const n = Number(v);
  if (!Number.isFinite(n)) return 10;
  return Math.min(10, Math.max(0, n));
}

const KEY = `hyunjang-site-manager:${SHARE_PIN}`;

const toBytes = (str) => unescape(encodeURIComponent(str)); // UTF-8 바이트를 1글자=1바이트 문자열로
const fromBytes = (bytes) => decodeURIComponent(escape(bytes));

function xorBytes(bytes, key) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += String.fromCharCode(bytes.charCodeAt(i) ^ key.charCodeAt(i % key.length));
  }
  return out;
}

function toBase64Url(binary) {
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text) {
  const padded = String(text || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = padded.length % 4 ? '='.repeat(4 - (padded.length % 4)) : '';
  return atob(padded + pad);
}

// 설정 상태 → 링크에 담을 최소 묶음. 비밀값(API 키·계좌·사업자번호)은 절대 담지 않는다.
// 세 번째 인자는 예전 호출과의 호환용으로만 받고 무시한다.
export function buildSharePayload(settings = {}, supplier = {}, _ignoredSecret = '') {
  const niceRates = settings?.rates && typeof settings.rates === 'object' ? mergeRates(DEFAULT_RATES, settings.rates) : undefined;
  return {
    v: 2,
    s: {
      region: settings?.region || '',
      businessName: settings?.businessName || supplier?.name || '',
      agencyFeeRate: normalizeAgencyFeeRate(settings?.agencyFeeRate),
      ...(niceRates ? { rates: niceRates } : {}),
      supplier: {
        name: supplier?.name || '',
        owner: supplier?.owner || '',
        phone: supplier?.phone || '',
        address: supplier?.address || '',
      },
    },
    t: Date.now(),
    exp: Date.now() + SHARE_LINK_TTL_MS,
  };
}

export function encodeShare(payload) {
  const json = JSON.stringify(payload || {});
  return toBase64Url(xorBytes(toBytes(json), KEY));
}

export function decodeShare(code) {
  const raw = String(code || '').trim();
  if (!raw) return null;
  try {
    const bytes = xorBytes(fromBase64Url(raw), KEY);
    const obj = JSON.parse(fromBytes(bytes));
    if (!obj || typeof obj !== 'object') return null;
    // 만료된 링크는 적용하지 않는다 (exp 없는 옛 링크는 만든 시각 t로 판정).
    // 라운드134: exp·t 둘 다 없는 링크는 영원히 살아 있어 거부하고,
    // 먼 미래 exp(조작·시계 오류)도 발급+7일+여유 1일을 넘으면 거부한다.
    const exp = Number(obj.exp) || (Number(obj.t) ? Number(obj.t) + SHARE_LINK_TTL_MS : 0);
    if (!exp || Date.now() > exp) return null;
    if (exp > Date.now() + SHARE_LINK_TTL_MS + 24 * 60 * 60 * 1000) return null;
    return obj;
  } catch (e) {
    return null;
  }
}

// 이 기기 주소 기준의 공유 링크 (라이브·미리보기 어디서 만들어도 그 주소로 열린다)
export function buildShareUrl(code) {
  const base =
    typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://hyunjang-pro.github.io/ai-site-manager/';
  return `${base}${SHARE_HASH_PREFIX}${code}`;
}

// 주소창에 실린 #share= 코드 읽기
export function readShareHash(hash) {
  const h = String(hash ?? (typeof window !== 'undefined' ? window.location.hash : '') ?? '');
  if (!h.startsWith(SHARE_HASH_PREFIX)) return '';
  // 라운드264: 깨진 % 인코딩 링크가 앱 시작에서 예외를 던져 흰 화면이 됐다
  try { return decodeURIComponent(h.slice(SHARE_HASH_PREFIX.length)); } catch (e) { return h.slice(SHARE_HASH_PREFIX.length); }
}

// 주소창 해시를 지운다 (적용 뒤 링크가 기록에 남지 않게)
export function clearShareHash() {
  try {
    const { origin, pathname, search } = window.location;
    window.history.replaceState(null, '', `${origin}${pathname}${search}`);
  } catch (e) {
    // ignore
  }
}

export function shareStorageKey() {
  return 'aiSiteManager.pendingShare.v1';
}

export function stashShare(code) {
  try {
    if (code) sessionStorage.setItem(shareStorageKey(), code);
    else sessionStorage.removeItem(shareStorageKey());
  } catch (e) {
    // ignore
  }
}

export function readStashedShare() {
  try {
    return sessionStorage.getItem(shareStorageKey()) || '';
  } catch (e) {
    return '';
  }
}

export { GEMINI_KEY_STORAGE };
