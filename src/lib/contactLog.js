// 손님 연락 기록 (라운드155) — 전화·문자·카톡·방문을 날짜와 한 줄 메모로 남긴다.
import { normalizeISODate } from './date.js';
// 내부 기록이다: 손님 문서·보여주기·공유 글에는 절대 넣지 않는다.
// 쌓이는 기록이라 병합에서는 합집합으로 남기고(merge.js), 복제에서는 비운다.

export const CONTACT_KINDS = ['전화', '문자', '카톡', '방문'];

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


// 깨진 저장본·백업이 들어와도 화면이 죽지 않게 정규화한다.
// id 없는 옛 기록은 날짜+종류+메모로 키를 만들어 중복을 걷어낸다.
export function normalizeContactLog(list) {
  const byId = new Map();
  const out = [];
  for (const x of rowsOf(list)) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) continue;
    const date = normalizeISODate(x.date);
    const kind = CONTACT_KINDS.includes(x.kind) ? x.kind : '전화';
    const memo = textOf(x.memo, 200);
    if (!date && !memo) continue;
    const explicit = explicitIdOf(x);
    const row = { id: explicit || `ct-${date}-${kind}-${memo}`.slice(0, 120), date, kind, memo,
      ...(typeof x.updatedAt === 'string' && x.updatedAt ? { updatedAt: x.updatedAt } : {}) };
    pushRow(byId, out, row, !!explicit);
  }
  return finishRows(out);
}

export function addContactEntry(list, { date, kind, memo } = {}) {
  const entry = {
    id: `ct-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    date: normalizeISODate(date),
    kind: CONTACT_KINDS.includes(kind) ? kind : '전화',
    memo: textOf(memo, 200),
  };
  if (!entry.date && !entry.memo) return normalizeContactLog(list);
  return normalizeContactLog([...(Array.isArray(list) ? list : normalizeContactLog(list)), entry]);
}

export function removeContactEntry(list, id) {
  return normalizeContactLog(list).filter((x) => x.id !== id);
}

export function lastContact(list) {
  const rows = normalizeContactLog(list);
  return rows.length ? rows[rows.length - 1] : null;
}
