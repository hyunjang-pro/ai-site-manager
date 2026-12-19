// 다기기·다탭 동시편집 충돌 감지 (라운드68)
// 서버가 없어 자동 병합은 못 한다. 대신 다른 화면이 장부를 바꿨으면
// 조용히 덮어쓰지 않고, 어느 쪽을 쓸지 사람이 고르게 한다.
import { sanitizeImportedSettings } from './backup.js';

// 라운드772: 키 순서만 다른 같은 장부가 충돌로 떴고, cases가 객체맵
// ({c1:{...}})으로 오면 통째로 무시돼 자동저장이 다른 화면 본을 덮었다.
// 지문은 키를 정렬해 계산하고, 객체맵 cases/deletedCases는 배열로 펴서 본다.
const canonId = (v) => (typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v))
  ? String(v).normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '').trim() : '');

function normalizeStateShape(state) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) return state;
  const out = { ...state };
  if (out.cases && typeof out.cases === 'object' && !Array.isArray(out.cases)) {
    out.cases = Object.entries(out.cases).map(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v)
      ? { ...v, id: canonId(v.id) || canonId(k) } : v));
  }
  if (out.deletedCases && typeof out.deletedCases === 'object' && !Array.isArray(out.deletedCases)) {
    out.deletedCases = Object.entries(out.deletedCases).map(([k, v]) => (v && typeof v === 'object'
      ? { id: canonId(k), ...v } : { id: canonId(k), at: typeof v === 'string' ? v : '' }));
  }
  return out;
}

const stableText = (v, depth = 0, path = new Set()) => {
  if (typeof v === 'string') return JSON.stringify(v.normalize('NFC'));
  if (typeof v === 'bigint') return JSON.stringify(`#bigint:${v}`);
  if (typeof v === 'number' && !Number.isFinite(v)) return JSON.stringify(`#${v}`);
  if (Object.is(v, -0)) return '"#-0"'; // 라운드782 -0/0 지문 구분
  if (v instanceof Date) return JSON.stringify(Number.isNaN(v.getTime()) ? '#date:invalid' : v.toISOString());
  if (v && typeof v === 'object') {
    if (depth > 500) return '"#deep"'; // 라운드782 깊은 중첩(90단계) 변경 놓침 방지
    if (path.has(v)) return '"#cycle"';
    path.add(v);
    const out = Array.isArray(v)
      ? `[${v.map((x) => stableText(x, depth + 1, path)).join(',')}]`
      : `{${Object.keys(v).filter((k) => v[k] !== undefined && typeof v[k] !== 'function' && typeof v[k] !== 'symbol')
        .sort().map((k) => `${JSON.stringify(k.normalize('NFC'))}:${stableText(v[k], depth + 1, path)}`).join(',')}}`;
    path.delete(v);
    return out;
  }
  return JSON.stringify(v ?? null);
};

export function stateFingerprint(state) {
  if (!state || typeof state !== 'object') return '';
  const { lastSaved, ...rest } = normalizeStateShape(state);
  // 라운드782: 현장 순서만 다른 장부가 충돌로 떴다 — id가 모두 있고
  // 겹치지 않을 때만 순서 무관 지문으로 본다.
  const sortById = (rows) => {
    if (!Array.isArray(rows) || rows.length < 2) return rows;
    const ids = rows.map((x) => canonId(x?.id));
    if (ids.some((id) => !id) || new Set(ids).size !== ids.length) return rows;
    return rows.map((x, i) => [ids[i], x]).sort((a, b) => a[0].localeCompare(b[0])).map(([, x]) => x);
  };
  rest.cases = sortById(rest.cases);
  rest.deletedCases = sortById(rest.deletedCases);
  // 라운드802: 현장 안 기록 순서만 다른 같은 장부가 다른 화면 충돌로 떴다.
  const RECORD_LISTS = ['paymentsLog', 'extraLines', 'changeLogs', 'extraWorks', 'crewLog',
    'wasteLog', 'equipmentLog', 'materialReturns', 'vehicleLog', 'optionLog', 'competitorQuotes',
    'contactLog', 'photos', 'quoteVersions', 'defectLog', 'diaryLog', 'docLog', 'partnerLog',
    'stockLog', 'deliveryLog', 'keyLog', 'complaintLog', 'visitLog', 'referralLog',
    'materialSpecLog', 'customChecklist', 'crew', 'editJournal', 'delayLog', 'accessLog',
    'deletedRecords', 'recordTombstones', 'truncatedRecords',
    // 라운드812: 선택·제외 범위 순서만 다른 본도 충돌이 아니다.
    'subScopes', 'excludedScopes', 'excludedWorks', 'excludedItems'];
  if (Array.isArray(rest.cases)) {
    rest.cases = rest.cases.map((c) => {
      if (!c || typeof c !== 'object') return c;
      const out = { ...c };
      for (const k of RECORD_LISTS) {
        if (Array.isArray(out[k]) && out[k].length > 1) {
          out[k] = [...out[k]].sort((a, b) => stableText(a).localeCompare(stableText(b)));
        }
      }
      // 라운드812: 철거 항목·디자인 상세 순서만 다른 본도 충돌이 아니다.
      const sortRows = (rows) => (Array.isArray(rows) && rows.length > 1
        ? [...rows].sort((a, b) => stableText(a).localeCompare(stableText(b))) : rows);
      if (out.demolition && typeof out.demolition === 'object') {
        out.demolition = { ...out.demolition, items: sortRows(out.demolition.items) };
      }
      if (out.design && typeof out.design === 'object') {
        out.design = { ...out.design, details: sortRows(out.design.details) };
      }
      return out;
    });
  }
  const text = stableText(rest);
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;
  }
  return `${text.length}:${hash}`;
}

// storage 이벤트로 온 원문과 지금 화면 상태가 다르면 충돌 후보.
// 내가 방금 저장한 것과 같은 내용이면 충돌이 아니다.
export function detectExternalChange(rawValue, currentState) {
  if (!rawValue) return null;
  let parsed;
  try {
    // 라운드792: BOM·이중 인코딩·현장 배열만 있는 다른 화면 본도 읽는다.
    parsed = JSON.parse(String(rawValue).replace(/^\uFEFF/, '').trim());
    for (let i = 0; i < 4 && typeof parsed === 'string'; i += 1) {
      parsed = JSON.parse(parsed.replace(/^\uFEFF/, '').trim());
    }
    if (Array.isArray(parsed)) parsed = { cases: parsed };
  } catch (e) { return null; }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const normalized = normalizeStateShape(parsed);
  if (!Array.isArray(normalized.cases)) return null;
  if (stateFingerprint(normalized) === stateFingerprint(currentState)) return null;
  return normalized;
}

export function storageUsage(state, limitChars = 5_000_000) {
  // 라운드792: 순환 참조·BigInt에서 용량 계산이 throw해 화면이 죽었다.
  // 라운드812: 공유 참조(같은 객체를 두 현장이 참조)를 순환으로 오인해
  // 용량을 적게 셌다 — 조상 경로에 있는 객체만 순환으로 접는다.
  if (!Number.isFinite(limitChars) || limitChars <= 0) limitChars = 5_000_000;
  let chars;
  try {
    const stack = [];
    chars = JSON.stringify(state || {}, function replacer(k, v) {
      if (typeof v === 'bigint') return String(v);
      if (v && typeof v === 'object') {
        while (stack.length && stack[stack.length - 1] !== this) stack.pop();
        if (stack.includes(v)) return null;
        stack.push(v);
      }
      return v;
    }).length;
  } catch { chars = limitChars; }
  return {
    chars,
    limitChars,
    pct: Math.min(100, Math.round((chars / limitChars) * 100)),
    nearLimit: chars > limitChars * 0.8,
  };
}

// 라운드802: 다른 화면에서 단가표·설정만 바꿔도 병합은 현장만 합쳐서
// 그 설정이 다음 자동저장에 조용히 덮였다. 충돌이 뜬 뒤 이 화면 설정을
// 건드리지 않았을 때만 다른 화면 설정을 채택한다 (건드렸으면 이 화면 유지).
export function adoptExternalSettings(externalSettings, currentSettings, baselineSettings) {
  if (!externalSettings || typeof externalSettings !== 'object' || Array.isArray(externalSettings)) return null;
  const current = currentSettings && typeof currentSettings === 'object' ? currentSettings : {};
  if (baselineSettings !== undefined
    && stableText(current) !== stableText(baselineSettings || {})) return null;
  if (stableText(externalSettings) === stableText(current)) return null;
  const adopted = sanitizeImportedSettings(externalSettings, current);
  // 같은 기기의 다른 화면 본이라 AI 키도 그쪽 최신값을 따른다 (빈 키로는 안 덮는다).
  if (typeof externalSettings.apiKey === 'string' && externalSettings.apiKey.trim()) {
    adopted.apiKey = externalSettings.apiKey;
  }
  return adopted;
}
