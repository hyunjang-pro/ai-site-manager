// 폐기물 실제 반출 기록 (라운드166) — 예전에는 견적 차량 선택·예상 톤만 있고
// 실제로 몇 대가 언제 나갔는지, 실비가 얼마였는지 남길 곳이 없었다.
// 견적 차량값과 실제가 어긋나도 다음 견적에 반영할 근거가 없었다.
// 내부 기록이다: 손님 문서·보여주기에는 넣지 않는다. 병합 합집합, 복제 비움.

export const WASTE_VEHICLES = ['반차', '1톤', '2.5톤', '집게차', '기타'];

const validISODate = (v) => {
  const s = String(v || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};
const clamp = (v, min, max, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

export function normalizeWasteLog(list) {
  const seen = new Set();
  const out = [];
  for (const x of Array.isArray(list) ? list : []) {
    if (!x || typeof x !== 'object') continue;
    const date = validISODate(x.date) ? x.date : '';
    const vehicle = WASTE_VEHICLES.includes(x.vehicle) ? x.vehicle : '기타';
    const trips = Math.round(clamp(x.trips, 1, 50, 1));
    const costMan = clamp(x.costMan, 0, 10000, 0);
    const memo = String(x.memo || '').trim().slice(0, 120);
    if (!date && !costMan && !memo) continue;
    const id = String(x.id || `wl-${date}-${vehicle}-${trips}-${costMan}`).slice(0, 120);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ id, date, vehicle, trips, costMan, memo });
    if (out.length >= 100) break;
  }
  return out.sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

export function addWasteEntry(list, { date, vehicle, trips, costMan, memo } = {}) {
  const entry = {
    id: `wl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    date: validISODate(date) ? date : '',
    vehicle: WASTE_VEHICLES.includes(vehicle) ? vehicle : '1톤',
    trips: Math.round(clamp(trips, 1, 50, 1)),
    costMan: clamp(costMan, 0, 10000, 0),
    memo: String(memo || '').trim().slice(0, 120),
  };
  return normalizeWasteLog([...(Array.isArray(list) ? list : []), entry]);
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
  };
}
