// 손님 연락 기록 (라운드155) — 전화·문자·카톡·방문을 날짜와 한 줄 메모로 남긴다.
import { normalizeISODate } from './date.js';
// 내부 기록이다: 손님 문서·보여주기·공유 글에는 절대 넣지 않는다.
// 쌓이는 기록이라 병합에서는 합집합으로 남기고(merge.js), 복제에서는 비운다.

export const CONTACT_KINDS = ['전화', '문자', '카톡', '방문'];

// 라운드631: 날짜가 '2026.12.20'·'2026/12/20' 표기면 기록일이 지워졌다 — 공용 정규화로 읽는다.
const validISODate = (v) => normalizeISODate(v) !== '';

// 깨진 저장본·백업이 들어와도 화면이 죽지 않게 정규화한다.
// id 없는 옛 기록은 날짜+종류+메모로 키를 만들어 중복을 걷어낸다.
export function normalizeContactLog(list) {
  const seen = new Set();
  const out = [];
  for (const x of Array.isArray(list) ? list : []) {
    if (!x || typeof x !== 'object') continue;
    const date = normalizeISODate(x.date);
    const kind = CONTACT_KINDS.includes(x.kind) ? x.kind : '전화';
    const memo = String(x.memo || '').trim().slice(0, 200);
    if (!date && !memo) continue;
    const id = String(x.id || `ct-${date}-${kind}-${memo}`).slice(0, 120);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ id, date, kind, memo });
    if (out.length >= 100) break;
  }
  return out.sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

export function addContactEntry(list, { date, kind, memo } = {}) {
  const entry = {
    id: `ct-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    date: normalizeISODate(date),
    kind: CONTACT_KINDS.includes(kind) ? kind : '전화',
    memo: String(memo || '').trim().slice(0, 200),
  };
  if (!entry.date && !entry.memo) return normalizeContactLog(list);
  return normalizeContactLog([...(Array.isArray(list) ? list : []), entry]);
}

export function removeContactEntry(list, id) {
  return normalizeContactLog(list).filter((x) => x.id !== id);
}

export function lastContact(list) {
  const rows = normalizeContactLog(list);
  return rows.length ? rows[rows.length - 1] : null;
}
