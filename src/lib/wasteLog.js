// 폐기물 실제 반출 기록 (라운드166) — 예전에는 견적 차량 선택·예상 톤만 있고
// 실제로 몇 대가 언제 나갔는지, 실비가 얼마였는지 남길 곳이 없었다.
// 견적 차량값과 실제가 어긋나도 다음 견적에 반영할 근거가 없었다.
// 내부 기록이다: 손님 문서·보여주기에는 넣지 않는다. 병합 합집합, 복제 비움.

import { parseManwonInput, storedManwonOf } from './payments.js';
import { normalizeISODate } from './date.js';
export const WASTE_VEHICLES = ['반차', '1톤', '2.5톤', '집게차', '기타'];

// 라운드631: 날짜가 '2026.12.20'·'2026/12/20' 표기면 기록일이 지워졌다 — 공용 정규화로 읽는다.
const validISODate = (v) => normalizeISODate(v) !== '';

// 라운드742: 상한 100에서 뒤 기록(방금 적은 것 포함)이 무음으로 잘렸다.
// 상한 300 + 오래된 것부터 절단 + 잘린 건수(truncatedCount) 표시,
// 객체맵 입력·id 없는 동일 기록 2건·같은 id 다른 내용을 지킨다.
const RECORD_CAP = 300;
const rowsOf = (list) => (Array.isArray(list) ? list
  : (list && typeof list === 'object'
    ? Object.entries(list).map(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v)
      ? { ...v, id: typeof v.id === 'string' && v.id.trim() ? v.id.trim()
        : (typeof v.id === 'number' && Number.isFinite(v.id) ? String(v.id) : k.trim()) } : v))
    : []));
const textOf = (v, max) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, max) : '');
const explicitIdOf = (x) => (typeof x.id === 'string' && x.id.trim() ? x.id.trim().slice(0, 120)
  : (typeof x.id === 'number' && Number.isFinite(x.id) ? String(x.id) : ''));
function finishRows(out) {
  let dropped = 0;
  let kept = out;
  if (out.length > RECORD_CAP) {
    dropped = out.length - RECORD_CAP;
    kept = out.map((r, i) => [r, i])
      .sort((a, b) => String(a[0].date || '').localeCompare(String(b[0].date || '')) || a[1] - b[1])
      .slice(-RECORD_CAP).map(([r]) => r);
  }
  kept.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  Object.defineProperty(kept, 'truncatedCount', { value: dropped, enumerable: false });
  return kept;
}
// 같은 id 복사본은 접고(표시·수정시각 합침), id 없는 동일 기록과
// 같은 id 다른 내용은 접미사로 갈라 둘 다 남긴다.
function pushRow(byId, out, row, hasExplicitId) {
  const prev = byId.get(row.id);
  const keyOf = (r) => JSON.stringify({ ...r, id: undefined, done: undefined, doneDate: undefined, updatedAt: undefined });
  if (prev && hasExplicitId && keyOf(prev) === keyOf(row)) {
    if (row.done && !prev.done) { prev.done = true; prev.doneDate = row.doneDate || prev.doneDate || ''; }
    if (row.updatedAt && String(row.updatedAt) > String(prev.updatedAt || '')) prev.updatedAt = row.updatedAt;
    return;
  }
  if (prev) {
    let suffix = 2;
    while (byId.has(`${row.id}-${suffix}`)) suffix += 1;
    row.id = `${row.id}-${suffix}`;
  }
  byId.set(row.id, row);
  out.push(row);
}

const clamp = (v, min, max, fallback) => {
  if (typeof v !== 'number' && typeof v !== 'string') return fallback; // 라운드742 불리언·배열 금액 금지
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

export function normalizeWasteLog(list) {
  const byId = new Map();
  const out = [];
  for (const x of rowsOf(list)) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) continue;
    const date = normalizeISODate(x.date);
    const vehicle = WASTE_VEHICLES.includes(x.vehicle) ? x.vehicle : '기타';
    const trips = Math.round(clamp(x.trips, 1, 50, 1));
    const costMan = clamp(storedManwonOf(x.costMan), 0, 10000, 0); // 라운드742 원 단위 문자열
    const memo = textOf(x.memo, 120);
    if (!date && !costMan && !memo) continue;
    const explicit = explicitIdOf(x);
    const row = { id: explicit || `wl-${date}-${vehicle}-${trips}-${costMan}`.slice(0, 120),
      date, vehicle, trips, costMan, memo,
      ...(typeof x.updatedAt === 'string' && x.updatedAt ? { updatedAt: x.updatedAt } : {}) };
    pushRow(byId, out, row, !!explicit);
  }
  return finishRows(out);
}

export function addWasteEntry(list, { date, vehicle, trips, costMan, memo } = {}) {
  const entry = {
    id: `wl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    date: normalizeISODate(date),
    vehicle: WASTE_VEHICLES.includes(vehicle) ? vehicle : '1톤',
    trips: Math.round(clamp(trips, 1, 50, 1)),
    costMan: clamp(storedManwonOf(costMan), 0, 10000, 0),
    memo: textOf(memo, 120),
  };
  return normalizeWasteLog([...(Array.isArray(list) ? list : normalizeWasteLog(list)), entry]);
}

export function removeWasteEntry(list, id) {
  return normalizeWasteLog(list).filter((x) => x.id !== id);
}

// 실제 반출 합계 — 견적 차량값과 비교할 때 쓴다. 실비를 안 적은 기록은
// 대수만 세고 금액 합계에는 넣지 않는다 (0원으로 읽히면 안 된다).
export function wasteLogSummary(list) {
  const rows = normalizeWasteLog(list);
  return {
    count: rows.length,
    trips: rows.reduce((s, x) => s + x.trips, 0),
    costMan: rows.reduce((s, x) => s + (x.costMan || 0), 0),
    costKnown: rows.filter((x) => x.costMan > 0).length,
    dropped: rows.truncatedCount || 0, // 라운드742 상한 절단 표시
  };
}
