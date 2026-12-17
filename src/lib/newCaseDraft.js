// 새 현장 입력 초안 보관 (라운드87) — 모달을 실수로 닫거나 뒤로가기를
// 눌러도 적어 둔 요청 글·고객 정보가 사라지지 않게 이 폰에만 둔다.
// 사진은 보관하지 않는다(용량·개인정보). 현장을 만들면 지운다.
export const NEW_CASE_DRAFT_KEY = 'aiSiteManager.newCaseDraft';
export const NEW_CASE_DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const clean = (v, max) => String(v || '').slice(0, max);

export function serializeNewCaseDraft(draft, now = Date.now()) {
  const text = clean(draft?.text, 4000);
  const customer = {
    name: clean(draft?.customer?.name, 60),
    phone: clean(draft?.customer?.phone, 30),
    location: clean(draft?.customer?.location, 120),
    km: clean(draft?.customer?.km, 10),
  };
  if (!text.trim() && !Object.values(customer).some((v) => v.trim())) return '';
  return JSON.stringify({ text, customer, at: now });
}

export function parseNewCaseDraft(raw, now = Date.now()) {
  try {
    const obj = JSON.parse(String(raw || ''));
    if (!obj || typeof obj !== 'object') return null;
    if (!Number.isFinite(obj.at) || now - obj.at > NEW_CASE_DRAFT_TTL_MS || obj.at > now) return null;
    const text = clean(obj.text, 4000);
    const customer = {
      name: clean(obj.customer?.name, 60),
      phone: clean(obj.customer?.phone, 30),
      location: clean(obj.customer?.location, 120),
      km: clean(obj.customer?.km, 10),
    };
    if (!text.trim() && !Object.values(customer).some((v) => v.trim())) return null;
    return { text, customer, at: obj.at };
  } catch (e) {
    return null;
  }
}

export function loadNewCaseDraft() {
  try {
    const draft = parseNewCaseDraft(localStorage.getItem(NEW_CASE_DRAFT_KEY));
    if (!draft) localStorage.removeItem(NEW_CASE_DRAFT_KEY);
    return draft;
  } catch (e) {
    return null;
  }
}

export function saveNewCaseDraft(draft) {
  try {
    const raw = serializeNewCaseDraft(draft);
    if (raw) localStorage.setItem(NEW_CASE_DRAFT_KEY, raw);
    else localStorage.removeItem(NEW_CASE_DRAFT_KEY);
  } catch (e) {
    // 저장 실패가 입력 자체를 막으면 안 된다
  }
}

export function clearNewCaseDraft() {
  try { localStorage.removeItem(NEW_CASE_DRAFT_KEY); } catch (e) { /* 무시 */ }
}
