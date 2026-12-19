// 하자·보증 기록 (라운드164) — 예전에는 '하자 리스트 처리 끝' 체크 하나뿐이라
// 어떤 하자를 언제 처리했는지 남지 않았다. 항목별로 적고 처리 표시를 남긴다.
// 내부 기록이다: 손님 문서·보여주기에는 넣지 않는다. 병합에서는 합집합,
// 복제에서는 비운다 (전 손님 하자가 새 현장에 묻으면 안 된다).
import { addDaysISO } from './date.js';
import { normalizeISODate } from './date.js';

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


export function normalizeDefectLog(list) {
  const byId = new Map();
  const out = [];
  for (const x of rowsOf(list)) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) continue;
    const text = textOf(x.text, 200);
    if (!text) continue;
    const date = normalizeISODate(x.date);
    const explicit = explicitIdOf(x);
    const row = { id: explicit || `df-${date}-${text}`.slice(0, 120), date, text,
      done: x.done === true, doneDate: normalizeISODate(x.doneDate),
      ...(typeof x.updatedAt === 'string' && x.updatedAt ? { updatedAt: x.updatedAt } : {}) };
    pushRow(byId, out, row, !!explicit);
  }
  return finishRows(out);
}

export function addDefectEntry(list, { date, text } = {}) {
  const t = textOf(text, 200);
  if (!t) return normalizeDefectLog(list);
  const entry = {
    id: `df-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    date: normalizeISODate(date),
    text: t,
    done: false,
    doneDate: '',
  };
  return normalizeDefectLog([...(Array.isArray(list) ? list : normalizeDefectLog(list)), entry]);
}

export function toggleDefectEntry(list, id, today = '') {
  return normalizeDefectLog(list).map((x) =>
    x.id === id ? { ...x, done: !x.done, doneDate: !x.done ? normalizeISODate(today) : '' } : x);
}

export function removeDefectEntry(list, id) {
  return normalizeDefectLog(list).filter((x) => x.id !== id);
}

export function openDefectCount(list) {
  return normalizeDefectLog(list).filter((x) => !x.done).length;
}

// 보증 기간 안내 — 견적서 특약(방수 3년)·전문가 점검(창호 2년)과 같은 기준.
// 완료일이 없으면 기간만, 있으면 만료일까지 적는다. 없는 보증을 지어내지 않는다.
export function warrantyLines(c, hasScopeFn) {
  const has = typeof hasScopeFn === 'function' ? hasScopeFn : () => false;
  const done = normalizeISODate(c?.completedDate);
  const until = (years) => (done ? ` (${addDaysISO(done, years * 365)}까지)` : '');
  const lines = [];
  if (has(c, 'bathroom') || has(c, 'tilewaterproof')) lines.push(`방수 하자보수 3년${until(3)}`);
  if (has(c, 'window')) lines.push(`창호 하자보수 2년${until(2)}`);
  return lines;
}
