// 현장 일지 기록 (라운드181~185) — 현장 일지·작업 사진 설명 / 손님 선택
// 옵션 / 자재 브랜드·모델 / 공사 중단·연기 / 완료 사진 앨범 정리.
// 예전에는 그날 한 일, 손님이 고른 색·옵션, 실제 쓴 자재 모델, 공사가
// 멈춘 이유가 머릿속·카톡에만 있어 하자·분쟁 때 근거가 없었다.
// 내부 기록이다: 손님 문서·보여주기에는 넣지 않는다. 병합 합집합, 복제 비움.

import { parseManwonInput } from './payments.js';
import { normalizeISODate } from './date.js';
// 라운드631: 날짜가 '2026.12.20'·'2026/12/20' 표기면 기록일이 지워졌다 — 공용 정규화로 읽는다.
const validISODate = (v) => normalizeISODate(v) !== '';
const clamp = (v, min, max, fallback) => {
  // 라운드581: 금액이 '22만원·삼백만원' 문자열로 오면(병합·백업) Number()가
  // NaN이라 0으로 사라졌다 — 미지급 일당·폐기물 실비가 월 손익에서 누락.
  if (typeof v === 'string' && /[억천만백십일이삼사오육칠팔구원]/.test(v)) {
    const parsed = parseManwonInput(v);
    if (parsed.ok) return Math.min(max, Math.max(min, parsed.amount));
  }
  // 라운드633: 수량·횟수·점수가 '2회·3일·5점·2박스' 문자열이면 기본값으로 떨어졌다.
  const unit = typeof v === 'string' ? v.trim().match(/^(\d+(?:\.\d+)?)\s*(?:회|일|점|박스|개|명|대|칸|㎡|m2|평|m|km|톤|%)$/i) : null;
  const n = unit ? Number(unit[1]) : Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const text = (v, max = 120) => String(v || '').trim().slice(0, max);
const newId = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

function normalizeList(list, mapFn, sortKey = 'date') {
  const seen = new Set();
  const out = [];
  for (const x of Array.isArray(list) ? list : []) {
    if (!x || typeof x !== 'object') continue;
    const row = mapFn(x);
    if (!row || seen.has(row.id)) continue;
    seen.add(row.id);
    out.push(row);
    if (out.length >= 200) break;
  }
  return out.sort((a, b) => String(a[sortKey] || '').localeCompare(String(b[sortKey] || '')));
}

// ── 181 현장 일지 ──
// 그날 한 일 한 줄. 날짜별로 쌓아 하자·추가공사 분쟁 때 근거가 된다.
export function normalizeDiaryLog(list) {
  return normalizeList(list, (x) => {
    const work = text(x.work, 200);
    if (!work) return null;
    const date = normalizeISODate(x.date);
    return {
      id: text(x.id, 120) || `di-${date}-${work}`,
      date, work,
      memo: text(x.memo, 200),
    };
  });
}
export function addDiaryEntry(list, { date, work, memo } = {}) {
  if (!text(work)) return normalizeDiaryLog(list);
  return normalizeDiaryLog([...(Array.isArray(list) ? list : []), {
    id: newId('di'), date: normalizeISODate(date), work, memo,
  }]);
}
export function removeDiaryEntry(list, id) {
  return normalizeDiaryLog(list).filter((x) => x.id !== id);
}
export function diarySummary(list) {
  const rows = normalizeDiaryLog(list);
  const days = new Set(rows.map((x) => x.date).filter(Boolean));
  return { count: rows.length, days: days.size, last: rows.length ? rows[rows.length - 1] : null };
}

// ── 181 작업 사진 설명 ──
// 사진에 한 줄 설명(어느 방·무엇)을 붙인다. 설명 없는 사진은 나중에
// 어느 현장 어느 부위인지 알 수 없다.
export function setPhotoCaption(photos, index, caption) {
  return (Array.isArray(photos) ? photos : []).map((p, i) =>
    (i === index && p && typeof p === 'object' ? { ...p, caption: text(caption, 80) } : p));
}

// ── 182 손님 선택 옵션 기록 ──
// 손님이 고른 색·자재·옵션을 확정 여부와 함께 남긴다. 금액은 기록만 하고
// 견적에 자동 반영하지 않는다 (반영은 항목 편집으로 사람이 한다).
export const OPTION_STATUSES = ['미정', '확정', '변경됨'];
export function normalizeOptionLog(list) {
  return normalizeList(list, (x) => {
    const item = text(x.item, 80);
    const choice = text(x.choice, 120);
    if (!item && !choice) return null;
    const date = normalizeISODate(x.date);
    return {
      id: text(x.id, 120) || `op-${date}-${item}-${choice}`,
      date,
      item: item || '선택 항목',
      choice,
      status: OPTION_STATUSES.includes(x.status) ? x.status : '미정',
      amountMan: clamp(x.amountMan, 0, 100000, 0),
      memo: text(x.memo, 200),
    };
  });
}
export function addOptionEntry(list, { date, item, choice, status, amountMan, memo } = {}) {
  if (!text(item) && !text(choice)) return normalizeOptionLog(list);
  return normalizeOptionLog([...(Array.isArray(list) ? list : []), {
    id: newId('op'), date: normalizeISODate(date), item, choice, status, amountMan, memo,
  }]);
}
export function cycleOptionStatus(list, id) {
  return normalizeOptionLog(list).map((x) => {
    if (x.id !== id) return x;
    const i = OPTION_STATUSES.indexOf(x.status);
    return { ...x, status: OPTION_STATUSES[(i + 1) % OPTION_STATUSES.length] };
  });
}
export function removeOptionEntry(list, id) {
  return normalizeOptionLog(list).filter((x) => x.id !== id);
}
export function optionSummary(list) {
  const rows = normalizeOptionLog(list);
  return {
    count: rows.length,
    decided: rows.filter((x) => x.status === '확정').length,
    open: rows.filter((x) => x.status === '미정').length,
    changed: rows.filter((x) => x.status === '변경됨').length,
  };
}

// ── 183 자재 브랜드·모델 기록 ──
// 실제 쓴 자재의 브랜드·모델·색을 남긴다. 하자 보수·재주문 때 같은 것을
// 찾으려면 모델명이 있어야 한다. 단가표 참고값과 다르다 — 실제 사용 기록.
export function normalizeMaterialSpecLog(list) {
  return normalizeList(list, (x) => {
    const item = text(x.item, 80);
    if (!item) return null;
    const date = normalizeISODate(x.date);
    return {
      id: text(x.id, 120) || `ms-${date}-${item}-${text(x.model, 60)}`,
      date, item,
      brand: text(x.brand, 60),
      model: text(x.model, 80),
      color: text(x.color, 60),
      memo: text(x.memo, 200),
    };
  });
}
export function addMaterialSpecEntry(list, { date, item, brand, model, color, memo } = {}) {
  if (!text(item)) return normalizeMaterialSpecLog(list);
  return normalizeMaterialSpecLog([...(Array.isArray(list) ? list : []), {
    id: newId('ms'), date: normalizeISODate(date), item, brand, model, color, memo,
  }]);
}
export function removeMaterialSpecEntry(list, id) {
  return normalizeMaterialSpecLog(list).filter((x) => x.id !== id);
}
export function materialSpecSummary(list) {
  const rows = normalizeMaterialSpecLog(list);
  return {
    count: rows.length,
    // 모델명이 비면 재주문·하자 때 같은 자재를 못 찾는다
    noModel: rows.filter((x) => !x.model).length,
  };
}

// ── 184 공사 중단·연기 기록 ──
// 공사가 멈춘 기간과 이유를 남긴다. 일정이 밀린 이유가 기록에 없으면
// 손님과 기간 분쟁이 된다. 재개 표시가 없으면 아직 멈춘 것으로 본다.
export const DELAY_REASONS = ['날씨', '자재 늦음', '손님 요청', '관리소·민원', '기타'];
export function normalizeDelayLog(list) {
  return normalizeList(list, (x) => {
    const startDate = normalizeISODate(x.startDate);
    if (!startDate && !text(x.memo)) return null;
    let endDate = normalizeISODate(x.endDate);
    // 끝이 시작보다 앞이면 깨진 기록 — 끝을 비워 '아직 안 끝남'으로 본다
    if (endDate && startDate && endDate < startDate) endDate = '';
    return {
      id: text(x.id, 120) || `dl-${startDate}-${text(x.reason, 40)}`,
      startDate, endDate,
      reason: DELAY_REASONS.includes(x.reason) ? x.reason : '기타',
      resumed: x.resumed === true || !!endDate,
      memo: text(x.memo, 200),
    };
  }, 'startDate');
}
export function addDelayEntry(list, { startDate, endDate, reason, memo } = {}) {
  if (!validISODate(startDate)) return normalizeDelayLog(list);
  return normalizeDelayLog([...(Array.isArray(list) ? list : []), {
    id: newId('dl'), startDate, endDate, reason, memo, resumed: !!endDate,
  }]);
}
export function resumeDelayEntry(list, id, today = '') {
  return normalizeDelayLog(list).map((x) =>
    x.id === id ? { ...x, resumed: true, endDate: x.endDate || (normalizeISODate(today)) } : x);
}
export function removeDelayEntry(list, id) {
  return normalizeDelayLog(list).filter((x) => x.id !== id);
}
const dayDiff = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
export function delaySummary(list, today = '') {
  const rows = normalizeDelayLog(list);
  const t = normalizeISODate(today);
  let totalDays = 0;
  rows.forEach((x) => {
    const end = x.endDate || (x.resumed ? '' : t);
    if (x.startDate && end && end >= x.startDate) totalDays += dayDiff(x.startDate, end) + 1;
  });
  return {
    count: rows.length,
    open: rows.filter((x) => !x.resumed).length,
    totalDays,
  };
}

// ── 185 완료 사진 앨범 정리 ──
// 공사 전·중·후 사진이 몇 장인지, 설명 없는 사진이 몇 장인지 센다.
// 전후 사진이 없으면 지원금·하자 확인 때 근거가 약하다.
export function photoAlbumSummary(photos) {
  const rows = (Array.isArray(photos) ? photos : []).filter((p) => p && typeof p === 'object' && p.kind !== 'screenshot');
  const by = (phase) => rows.filter((p) => (p.phase || '') === phase).length;
  return {
    total: rows.length,
    before: by('before'),
    during: by('during'),
    after: by('after'),
    unphased: by(''),
    noCaption: rows.filter((p) => !text(p.caption)).length,
    // 전후 쌍이 갖춰졌는지 — 한쪽만 있으면 비교 근거가 안 된다
    hasPair: by('before') > 0 && by('after') > 0,
  };
}
