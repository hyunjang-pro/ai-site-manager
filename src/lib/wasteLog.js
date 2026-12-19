// 폐기물 실제 반출 기록 (라운드166) — 예전에는 견적 차량 선택·예상 톤만 있고
// 실제로 몇 대가 언제 나갔는지, 실비가 얼마였는지 남길 곳이 없었다.
// 견적 차량값과 실제가 어긋나도 다음 견적에 반영할 근거가 없었다.
// 내부 기록이다: 손님 문서·보여주기에는 넣지 않는다. 병합 합집합, 복제 비움.

import { parseManwonInput } from './payments.js';
import { normalizeISODate } from './date.js';
export const WASTE_VEHICLES = ['반차', '1톤', '2.5톤', '집게차', '기타'];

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

export function normalizeWasteLog(list) {
  const seen = new Set();
  const out = [];
  for (const x of Array.isArray(list) ? list : []) {
    if (!x || typeof x !== 'object') continue;
    const date = normalizeISODate(x.date);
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
    date: normalizeISODate(date),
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
