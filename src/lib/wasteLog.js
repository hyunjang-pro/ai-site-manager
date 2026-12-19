// 폐기물 실제 반출 기록 (라운드166) — 예전에는 견적 차량 선택·예상 톤만 있고
// 실제로 몇 대가 언제 나갔는지, 실비가 얼마였는지 남길 곳이 없었다.
// 견적 차량값과 실제가 어긋나도 다음 견적에 반영할 근거가 없었다.
// 내부 기록이다: 손님 문서·보여주기에는 넣지 않는다. 병합 합집합, 복제 비움.

import { parseManwonInput, storedManwonOf } from './payments.js';
import { normalizeISODate } from './date.js';
export const WASTE_VEHICLES = ['반차', '1톤', '2.5톤', '집게차', '기타'];

// 라운드631: 날짜가 '2026.12.20'·'2026/12/20' 표기면 기록일이 지워졌다 — 공용 정규화로 읽는다.
const validISODate = (v) => normalizeISODate(v) !== '';

// 라운드762: NFD·전각·제로폭 표기 id/종류가 같은 기록을 갈랐다.
const canonId = (v) => {
  const raw = typeof v === 'string' ? v
    : (typeof v === 'number' && Number.isFinite(v) ? String(v) : '');
  const t = raw.normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  const chars = [...t];
  if (chars.length <= 300) return t;
  const suffix = t.match(/-(\d{1,6})$/);
  return suffix ? chars.slice(0, 300 - suffix[0].length).join('') + suffix[0] : chars.slice(0, 300).join('');
};
const canonStr = (v) => (typeof v === 'string'
  ? v.normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '').trim() : v);
const canonRowInput = (x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, canonStr(v)]));
const updatedAtOf = (v) => {
  if (typeof v === 'string' && v) return v;
  if (v instanceof Date && Number.isFinite(v.getTime())) return v.toISOString();
  if (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) >= 1e9) {
    return new Date(Math.abs(v) >= 1e12 ? v : v * 1000).toISOString();
  }
  return '';
};

const canonDateOf = (v) => {
  // 라운드762: Date·epoch·한국어 날짜·시간대 datetime이 날짜 칸에서 사라지거나 하루 밀렸다.
  const kstDate = (ts) => new Date(ts + 9 * 3600000).toISOString().slice(0, 10);
  if (v instanceof Date) return Number.isFinite(v.getTime()) ? kstDate(v.getTime()) : '';
  if (typeof v === 'number' && Number.isFinite(v)) {
    if (/^\d{8}$/.test(String(v))) return canonDateOf(String(v));
    if (Math.abs(v) >= 1e12) return kstDate(v);
    if (Math.abs(v) >= 1e9) return kstDate(v * 1000);
    return '';
  }
  if (typeof v !== 'string') return normalizeISODate(v);
  const s = v.trim().normalize('NFKC');
  if (/^\d{10}$/.test(s)) return kstDate(Number(s) * 1000);
  if (/^\d{13}$/.test(s)) return kstDate(Number(s));
  const ymd = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (ymd) return normalizeISODate(`${ymd[1]}-${ymd[2]}-${ymd[3]}`);
  const kor = s.match(/^(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일/);
  if (kor) return normalizeISODate(`${kor[1]}-${kor[2]}-${kor[3]}`);
  if (/T.*(Z|[+-]\d{2}:?\d{2})$/i.test(s)) {
    const t = Date.parse(s);
    return Number.isFinite(t) ? kstDate(t) : '';
  }
  return normalizeISODate(s);
};
// 라운드742: 상한 100에서 뒤 기록(방금 적은 것 포함)이 무음으로 잘렸다.
// 상한 300 + 오래된 것부터 절단 + 잘린 건수(truncatedCount) 표시,
// 객체맵 입력·id 없는 동일 기록 2건·같은 id 다른 내용을 지킨다.
const RECORD_CAP = 300;
const rowsOf = (list) => (Array.isArray(list) ? list
  : (list && typeof list === 'object'
    ? Object.entries(list).map(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v)
      ? { ...v, id: canonId(v.id) || canonId(k) } : v))
    : []));
const textOf = (v, max) => (typeof v === 'string' || typeof v === 'number' ? [...String(v).normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '').trim()].slice(0, max).join('') : '');
const explicitIdOf = (x) => canonId(x.id);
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
    const date = canonDateOf(x.date);
    const vehicle = WASTE_VEHICLES.includes(canonStr(x.vehicle)) ? canonStr(x.vehicle) : '기타';
    const trips = Math.round(clamp(x.trips, 1, 50, 1));
    const costMan = clamp(storedManwonOf(x.costMan), 0, 10000, 0); // 라운드742 원 단위 문자열
    const memo = textOf(x.memo, 120);
    if (!date && !costMan && !memo) continue;
    const explicit = explicitIdOf(x);
    const row = { id: explicit || `wl-${date}-${vehicle}-${trips}-${costMan}`,
      date, vehicle, trips, costMan, memo,
      ...(updatedAtOf(x.updatedAt) ? { updatedAt: updatedAtOf(x.updatedAt) } : {}) };
    pushRow(byId, out, row, !!explicit);
  }
  return finishRows(out);
}

export function addWasteEntry(list, { date, vehicle, trips, costMan, memo } = {}) {
  const entry = {
    id: `wl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    date: canonDateOf(date),
    vehicle: WASTE_VEHICLES.includes(canonStr(vehicle)) ? canonStr(vehicle) : '1톤',
    trips: Math.round(clamp(trips, 1, 50, 1)),
    costMan: clamp(storedManwonOf(costMan), 0, 10000, 0),
    memo: textOf(memo, 120),
  };
  return normalizeWasteLog([...(Array.isArray(list) ? list : normalizeWasteLog(list)), entry]);
}

export function removeWasteEntry(list, id) {
  return normalizeWasteLog(list).filter((x) => x.id !== canonId(id));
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
