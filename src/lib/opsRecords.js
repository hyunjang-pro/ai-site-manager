// 현장 운영 기록 2 (라운드176~180) — 경쟁 견적 메모 / 현장 방문 예약 /
// 자재 재고·창고 / 차량·유류 / 월별 손익 요약. 예전에는 손님이 말한 다른
// 업체 금액, 답사 약속, 창고에 남은 자재, 주유·통행료 실비가 머릿속에만
// 있었고 월별로는 받은 돈만 보여 기록된 지출을 뺀 그림이 없었다.
// 내부 기록이다: 손님 문서·보여주기에는 넣지 않는다. 병합 합집합, 복제 비움.
import { crewLogSummary, equipmentSummary, materialReturnSummary } from './siteRecords.js';
import { wasteLogSummary } from './wasteLog.js';

import { parseManwonInput, storedManwonOf } from './payments.js';
import { normalizeISODate } from './date.js';
// 라운드631: 날짜가 '2026.12.20'·'2026/12/20' 표기면 기록일이 지워졌다 — 공용 정규화로 읽는다.
const validISODate = (v) => normalizeISODate(v) !== '';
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
const manwon = (v, max) => clamp(storedManwonOf(v), 0, max, 0); // 라운드742 원 단위 문자열 금액
const text = (v, max = 120) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, max) : ''); // 라운드742 불리언·배열·객체가 'true'·'[object Object]'로 남지 않게
const newId = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

// 라운드742: 기록 상한이 목록마다 100/200/300으로 갈리고, 상한을 넘으면
// 뒤 기록(방금 적은 것 포함)이 무음으로 잘렸다. 상한을 300으로 맞추고,
// 넘으면 날짜가 오래된 것부터 버리되 잘린 건수를 truncatedCount로 남긴다
// (storage가 needsCheck·truncatedRecords 표시로 옮긴다). 객체맵 입력,
// id 없는 동일 기록 2건, 같은 id 다른 내용도 여기서 지킨다.
const RECORD_CAP = 300;
const FLAG_FIELDS = ['done', 'paid', 'returned', 'received', 'used', 'converted', 'resumed',
  'doneDate', 'paidDate', 'returnedDate', 'receivedDate', 'usedDate', 'updatedAt'];
function normalizeList(list, mapFn, sortKey = 'date') {
  const rows = Array.isArray(list) ? list
    : (list && typeof list === 'object'
      ? Object.entries(list).map(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v)
        ? { ...v, id: typeof v.id === 'string' && v.id.trim() ? v.id.trim()
          : (typeof v.id === 'number' && Number.isFinite(v.id) ? String(v.id) : k.trim()) } : v))
      : []);
  const byId = new Map();
  const out = [];
  const contentKey = (row) => {
    const rest = { ...row };
    delete rest.id;
    FLAG_FIELDS.forEach((f) => delete rest[f]);
    return JSON.stringify(rest);
  };
  for (const x of rows) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) continue;
    const row = mapFn(x);
    if (!row) continue;
    // 라운드742: 수정 시각이 정규화에서 떨어지면 삭제 뒤 재기록 판정이 무너진다.
    if (typeof x.updatedAt === 'string' && x.updatedAt && !row.updatedAt) row.updatedAt = x.updatedAt;
    if (typeof row.id === 'number') row.id = String(row.id);
    const hasExplicitId = (typeof x.id === 'string' && x.id.trim() !== '')
      || (typeof x.id === 'number' && Number.isFinite(x.id));
    const prev = byId.get(row.id);
    if (prev && hasExplicitId && contentKey(prev) === contentKey(row)) {
      // 같은 기록의 복사본 — 완료·지급 표시와 최신 수정 시각만 합친다.
      FLAG_FIELDS.forEach((f) => {
        if (!row[f]) return;
        if (f === 'updatedAt') { if (String(row[f]) > String(prev[f] || '')) prev[f] = row[f]; }
        else if (!prev[f] || /Date$/.test(f)) prev[f] = row[f];
      });
      continue;
    }
    if (prev) {
      // id 없는 동일 기록 2건, 또는 같은 id 다른 내용 — 접미사로 갈라 둘 다 남긴다.
      let suffix = 2;
      while (byId.has(`${row.id}-${suffix}`)) suffix += 1;
      row.id = `${row.id}-${suffix}`;
    }
    byId.set(row.id, row);
    out.push(row);
  }
  let dropped = 0;
  let kept = out;
  if (out.length > RECORD_CAP) {
    dropped = out.length - RECORD_CAP;
    const keepKey = (r) => String(r.date || r.rentDate || r.startDate || r.expiryDate || r.expectedDate || '');
    kept = out.map((r, i) => [r, i])
      .sort((a, b) => keepKey(a[0]).localeCompare(keepKey(b[0])) || a[1] - b[1])
      .slice(-RECORD_CAP).map(([r]) => r);
  }
  kept.sort((a, b) => String(a[sortKey] || '').localeCompare(String(b[sortKey] || '')));
  Object.defineProperty(kept, 'truncatedCount', { value: dropped, enumerable: false });
  return kept;
}

// ── 176 경쟁 견적 메모 ──
// 손님이 말한 다른 업체 금액을 적어 둔다. 범위가 다르면 금액 비교가 거짓이
// 되므로 범위 메모를 함께 남기고, 우리 금액과의 차이는 참고로만 보여준다.
// 이 금액을 우리 원가·단가에 복사하지 않는다 (손님가 ≠ 원가).
export function normalizeCompetitorQuotes(list) {
  return normalizeList(list, (x) => {
    const company = text(x.company, 60);
    const amountMan = manwon(x.amountMan, 100000);
    if (!company && !amountMan) return null;
    const date = normalizeISODate(x.date);
    return {
      id: text(x.id, 120) || `cq-${date}-${company}-${amountMan}`,
      date, company: company || '다른 업체', amountMan,
      scopeMemo: text(x.scopeMemo, 200),
      memo: text(x.memo, 200),
    };
  });
}
export function addCompetitorQuote(list, { date, company, amountMan, scopeMemo, memo } = {}) {
  if (!text(company) && !(Number(amountMan) > 0)) return normalizeCompetitorQuotes(list);
  return normalizeCompetitorQuotes([...(Array.isArray(list) ? list : normalizeCompetitorQuotes(list)), {
    id: newId('cq'), date: normalizeISODate(date), company, amountMan, scopeMemo, memo,
  }]);
}
export function removeCompetitorQuote(list, id) {
  return normalizeCompetitorQuotes(list).filter((x) => x.id !== id);
}
export function competitorSummary(list, ourMan = 0) {
  const rows = normalizeCompetitorQuotes(list).filter((x) => x.amountMan > 0);
  const lowest = rows.length ? Math.min(...rows.map((x) => x.amountMan)) : 0;
  const ours = Number(ourMan) > 0 ? Number(ourMan) : 0;
  return {
    count: normalizeCompetitorQuotes(list).length,
    priced: rows.length,
    lowestMan: lowest,
    // 양수면 우리가 그만큼 비싸게 읽힌다 — 범위 다르면 비교 자체가 틀리므로 참고값
    gapMan: ours && lowest ? Math.round((ours - lowest) * 10) / 10 : 0,
    scopeUnknown: rows.filter((x) => !x.scopeMemo).length,
  };
}

// ── 177 현장 방문 예약·일정 알림 ──
export const VISIT_KINDS = ['답사', '상담', '현장 확인', '기타'];
export function normalizeVisitLog(list) {
  return normalizeList(list, (x) => {
    const date = normalizeISODate(x.date);
    if (!date && !text(x.memo)) return null;
    const kind = VISIT_KINDS.includes(x.kind) ? x.kind : '답사';
    const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(x.time || '')) ? x.time : '';
    return {
      id: text(x.id, 120) || `vs-${date}-${kind}-${time}`,
      date, time, kind,
      memo: text(x.memo, 200),
      done: x.done === true,
      doneDate: normalizeISODate(x.doneDate),
    };
  });
}
export function addVisitEntry(list, { date, time, kind, memo } = {}) {
  if (!validISODate(date)) return normalizeVisitLog(list);
  return normalizeVisitLog([...(Array.isArray(list) ? list : normalizeVisitLog(list)), {
    id: newId('vs'), date, time, kind, memo, done: false, doneDate: '',
  }]);
}
export function toggleVisitDone(list, id, today = '') {
  return normalizeVisitLog(list).map((x) =>
    x.id === id ? { ...x, done: !x.done, doneDate: !x.done ? normalizeISODate(today) : '' } : x);
}
export function removeVisitEntry(list, id) {
  return normalizeVisitLog(list).filter((x) => x.id !== id);
}
export function visitSummary(list, today = '') {
  const rows = normalizeVisitLog(list);
  const t = normalizeISODate(today);
  const open = rows.filter((x) => !x.done && x.date);
  const upcoming = t ? open.filter((x) => x.date >= t).sort((a, b) => a.date.localeCompare(b.date)) : open;
  return {
    count: rows.length,
    open: open.length,
    // 날짜가 지났는데 완료 표시가 없는 약속 — 놓친 방문일 수 있다
    overdue: t ? open.filter((x) => x.date < t).length : 0,
    today: t ? open.filter((x) => x.date === t).length : 0,
    next: upcoming[0] || null,
  };
}

// ── 178 자재 재고·창고 ──
// 이 현장에서 남은 자재를 창고에 넣어 둔 기록. 다음 현장에 쓰면 사용 표시.
// 반품 기록(171)과 다르다: 반품은 업체로 돌려보낸 것, 재고는 우리가 가진 것.
export const STOCK_PLACES = ['창고', '현장', '차량'];
export function normalizeStockLog(list) {
  return normalizeList(list, (x) => {
    const item = text(x.item);
    if (!item) return null;
    const date = normalizeISODate(x.date);
    return {
      id: text(x.id, 120) || `st-${date}-${item}`,
      date, item,
      qty: text(x.qty, 40),
      place: STOCK_PLACES.includes(x.place) ? x.place : '창고',
      used: x.used === true,
      usedDate: normalizeISODate(x.usedDate),
      memo: text(x.memo),
    };
  });
}
export function addStockEntry(list, { date, item, qty, place, memo } = {}) {
  if (!text(item)) return normalizeStockLog(list);
  return normalizeStockLog([...(Array.isArray(list) ? list : normalizeStockLog(list)), {
    id: newId('st'), date: normalizeISODate(date), item, qty, place, memo, used: false, usedDate: '',
  }]);
}
export function toggleStockUsed(list, id, today = '') {
  return normalizeStockLog(list).map((x) =>
    x.id === id ? { ...x, used: !x.used, usedDate: !x.used ? normalizeISODate(today) : '' } : x);
}
export function removeStockEntry(list, id) {
  return normalizeStockLog(list).filter((x) => x.id !== id);
}
export function stockSummary(list) {
  const rows = normalizeStockLog(list);
  const held = rows.filter((x) => !x.used);
  return {
    count: rows.length,
    held: held.length,
    warehouse: held.filter((x) => x.place === '창고').length,
    used: rows.filter((x) => x.used).length,
  };
}

// ── 179 차량·유류 기록 ──
export const VEHICLE_KINDS = ['주유', '통행료', '수리·점검', '기타'];
export function normalizeVehicleLog(list) {
  return normalizeList(list, (x) => {
    const date = normalizeISODate(x.date);
    const amountMan = manwon(x.amountMan, 10000);
    if (!date && !amountMan && !text(x.memo)) return null;
    const kind = VEHICLE_KINDS.includes(x.kind) ? x.kind : '주유';
    return {
      id: text(x.id, 120) || `vh-${date}-${kind}-${amountMan}`,
      date, kind, amountMan,
      vehicle: text(x.vehicle, 40),
      memo: text(x.memo),
    };
  });
}
export function addVehicleEntry(list, { date, kind, amountMan, vehicle, memo } = {}) {
  return normalizeVehicleLog([...(Array.isArray(list) ? list : normalizeVehicleLog(list)), {
    id: newId('vh'), date: normalizeISODate(date), kind, amountMan, vehicle, memo,
  }]);
}
export function removeVehicleEntry(list, id) {
  return normalizeVehicleLog(list).filter((x) => x.id !== id);
}
export function vehicleSummary(list) {
  const rows = normalizeVehicleLog(list);
  const byKind = {};
  rows.forEach((x) => { byKind[x.kind] = (byKind[x.kind] || 0) + x.amountMan; });
  return {
    count: rows.length,
    totalMan: rows.reduce((s, x) => s + x.amountMan, 0),
    fuelMan: byKind['주유'] || 0,
    unknownAmount: rows.filter((x) => !x.amountMan).length,
    dropped: rows.truncatedCount || 0,
    byKind,
  };
}

// ── 180 월별 손익 요약 (내부 전용) ──
// 홈 월 그룹의 현장들에 대해 받은 돈에서 '기록된' 지출(일당·폐기물 실비·
// 장비 대여료·차량비, 반품 환급은 더함)만 뺀다. 자재비처럼 기록 안 한
// 지출은 안 빠지므로 실제 순익이 아니다 — 화면에 그 한계를 함께 적는다.
export function monthlyProfitSummary(list = []) {
  const rows = Array.isArray(list) ? list : [];
  const sum = (fn) => rows.reduce((s, c) => s + (Number(fn(c)) || 0), 0);
  const contractMan = sum((c) => c?._calc?.finalPrice);
  const receivedMan = sum((c) => c?._calc?.paid);
  const crewMan = sum((c) => crewLogSummary(c?.crewLog).totalMan);
  const wasteMan = sum((c) => wasteLogSummary(c?.wasteLog).costMan);
  const equipMan = sum((c) => equipmentSummary(c?.equipmentLog).costMan);
  const vehicleMan = sum((c) => vehicleSummary(c?.vehicleLog).totalMan);
  const refundMan = sum((c) => materialReturnSummary(c?.materialReturns).refundMan);
  const recordedCostMan = crewMan + wasteMan + equipMan + vehicleMan - refundMan;
  const hasRecords = rows.some((c) =>
    (c?.crewLog?.length || 0) + (c?.wasteLog?.length || 0) + (c?.equipmentLog?.length || 0)
    + (c?.vehicleLog?.length || 0) + (c?.materialReturns?.length || 0) > 0);
  return {
    count: rows.length,
    contractMan, receivedMan,
    crewMan, wasteMan, equipMan, vehicleMan, refundMan,
    recordedCostMan,
    // 받은 돈 − 기록된 지출. 미기록 자재비가 빠지지 않은 참고값이다.
    netRecordedMan: receivedMan - recordedCostMan,
    hasRecords,
  };
}
