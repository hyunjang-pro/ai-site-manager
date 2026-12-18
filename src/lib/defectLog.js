// 하자·보증 기록 (라운드164) — 예전에는 '하자 리스트 처리 끝' 체크 하나뿐이라
// 어떤 하자를 언제 처리했는지 남지 않았다. 항목별로 적고 처리 표시를 남긴다.
// 내부 기록이다: 손님 문서·보여주기에는 넣지 않는다. 병합에서는 합집합,
// 복제에서는 비운다 (전 손님 하자가 새 현장에 묻으면 안 된다).
import { addDaysISO } from './date.js';

const validISODate = (v) => {
  const s = String(v || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

export function normalizeDefectLog(list) {
  const seen = new Set();
  const out = [];
  for (const x of Array.isArray(list) ? list : []) {
    if (!x || typeof x !== 'object') continue;
    const text = String(x.text || '').trim().slice(0, 200);
    if (!text) continue;
    const date = validISODate(x.date) ? x.date : '';
    const id = String(x.id || `df-${date}-${text}`).slice(0, 120);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ id, date, text, done: x.done === true, doneDate: validISODate(x.doneDate) ? x.doneDate : '' });
    if (out.length >= 100) break;
  }
  return out.sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

export function addDefectEntry(list, { date, text } = {}) {
  const t = String(text || '').trim().slice(0, 200);
  if (!t) return normalizeDefectLog(list);
  const entry = {
    id: `df-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    date: validISODate(date) ? date : '',
    text: t,
    done: false,
    doneDate: '',
  };
  return normalizeDefectLog([...(Array.isArray(list) ? list : []), entry]);
}

export function toggleDefectEntry(list, id, today = '') {
  return normalizeDefectLog(list).map((x) =>
    x.id === id ? { ...x, done: !x.done, doneDate: !x.done && validISODate(today) ? today : '' } : x);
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
  const done = validISODate(c?.completedDate) ? c.completedDate : '';
  const until = (years) => (done ? ` (${addDaysISO(done, years * 365)}까지)` : '');
  const lines = [];
  if (has(c, 'bathroom') || has(c, 'tilewaterproof')) lines.push(`방수 하자보수 3년${until(3)}`);
  if (has(c, 'window')) lines.push(`창호 하자보수 2년${until(2)}`);
  return lines;
}
