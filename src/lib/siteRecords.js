// 현장 운영 기록 (라운드171~175) — 자재 반품·교환 / 인부 출역·일당 정산 /
// 장비 대여 / 손님 만족·후기 요청 / 재방문·소개. 예전에는 발주 완료·인부 문자·
// 장비 발주 문구만 있고 실제로 무엇을 반품했는지, 누가 나와 일당을 받았는지,
// 빌린 장비를 돌려줬는지, 후기를 부탁했는지, 소개가 이어졌는지 남길 곳이 없었다.
// 내부 기록이다: 손님 문서·보여주기에는 넣지 않는다 (후기 요청 문구만 손님용).
// 병합 합집합, 복제 비움.

import { parseManwonInput } from './payments.js';
import { normalizeISODate } from './date.js';
// 라운드631: 날짜가 '2026.12.20'·'2026/12/20' 표기면 기록일이 지워졌다 — 공용 정규화로 읽는다.
const validISODate = (v) => normalizeISODate(v) !== '';
const clamp = (v, min, max, fallback) => {
  // 라운드732: 불리언·배열 금액(true→1, [22]→22)이 없는 일당·수량을 만들었다.
  if (typeof v !== 'number' && typeof v !== 'string') return fallback;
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
const text = (v, max = 120) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, max) : '');
const newId = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

function normalizeList(list, mapFn, sortKey = 'date') {
  // 라운드732: 객체맵({cw1:{...}})으로 온 기록이 통째로 사라졌다 — 키를 id로 승계한다.
  const rows = Array.isArray(list) ? list
    : (list && typeof list === 'object'
      ? Object.entries(list).map(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v)
        ? { ...v, id: typeof v.id === 'string' && v.id.trim() ? v.id.trim() : k.trim() } : v))
      : []);
  const seen = new Set();
  const generatedCount = new Map();
  const out = [];
  for (const x of rows) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) continue;
    const row = mapFn(x);
    if (!row) continue;
    const hasExplicitId = (typeof x.id === 'string' && x.id.trim() !== '')
      || (typeof x.id === 'number' && Number.isFinite(x.id));
    if (!hasExplicitId) {
      // 라운드732: id 없는 동일 기록(같은 날 같은 일당 2건)이 내용 기반 생성 id가
      // 같아 한 건으로 붕괴했다. 첫 건은 생성 id 그대로(다른 폰 1건과 병합 맞춤),
      // 뒤 건은 -2·-3을 붙여 건수를 지킨다.
      const count = (generatedCount.get(row.id) || 0) + 1;
      generatedCount.set(row.id, count);
      if (count > 1) row.id = `${row.id}-${count}`;
    }
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    out.push(row);
    // 라운드732: 병합 합집합이 100건을 넘으면 뒤 기록이 무음으로 잘렸다.
    if (out.length >= 300) break;
  }
  return out.sort((a, b) => String(a[sortKey] || '').localeCompare(String(b[sortKey] || '')));
}

// ── 171 자재 반품·교환 ──
export const RETURN_KINDS = ['반품', '교환'];
export function normalizeMaterialReturns(list) {
  return normalizeList(list, (x) => {
    const item = text(x.item);
    if (!item) return null;
    const date = normalizeISODate(x.date);
    const kind = RETURN_KINDS.includes(x.kind) ? x.kind : '반품';
    return {
      id: text(x.id, 120) || `mr-${date}-${kind}-${item}`,
      date, kind, item,
      qty: text(x.qty, 40),
      amountMan: clamp(x.amountMan, 0, 10000, 0), // 환급액/차액, 0=미기록
      done: x.done === true,
      doneDate: normalizeISODate(x.doneDate),
      memo: text(x.memo),
    };
  });
}
export function addMaterialReturn(list, { date, kind, item, qty, amountMan, memo } = {}) {
  if (!text(item)) return normalizeMaterialReturns(list);
  return normalizeMaterialReturns([...(Array.isArray(list) ? list : []), {
    id: newId('mr'), date: normalizeISODate(date), kind, item, qty, amountMan, memo, done: false, doneDate: '',
  }]);
}
export function toggleMaterialReturn(list, id, today = '') {
  return normalizeMaterialReturns(list).map((x) =>
    x.id === id ? { ...x, done: !x.done, doneDate: !x.done ? normalizeISODate(today) : '' } : x);
}
export function removeMaterialReturn(list, id) {
  return normalizeMaterialReturns(list).filter((x) => x.id !== id);
}
export function materialReturnSummary(list) {
  const rows = normalizeMaterialReturns(list);
  return {
    count: rows.length,
    open: rows.filter((x) => !x.done).length,
    // 환급 확정분만 합산 — 미기록(0)을 0원 환급으로 읽지 않는다
    refundMan: rows.filter((x) => x.done && x.amountMan > 0).reduce((s, x) => s + x.amountMan, 0),
  };
}

// ── 172 인부 출역·일당 정산 ──
export function normalizeCrewLog(list) {
  return normalizeList(list, (x) => {
    const date = normalizeISODate(x.date);
    const role = text(x.role, 40) || '인부';
    const count = Math.round(clamp(x.count, 1, 50, 1));
    const wageMan = clamp(x.wageMan, 0, 200, 0); // 1인 일당(만원), 0=미기록
    if (!date && !wageMan && !text(x.memo)) return null;
    return {
      id: text(x.id, 120) || `cw-${date}-${role}-${count}-${wageMan}`,
      date, role, count, wageMan,
      paid: x.paid === true,
      paidDate: normalizeISODate(x.paidDate),
      memo: text(x.memo),
    };
  });
}
export function addCrewEntry(list, { date, role, count, wageMan, memo } = {}) {
  return normalizeCrewLog([...(Array.isArray(list) ? list : []), {
    id: newId('cw'), date: normalizeISODate(date), role, count, wageMan, memo, paid: false, paidDate: '',
  }]);
}
export function toggleCrewPaid(list, id, today = '') {
  return normalizeCrewLog(list).map((x) =>
    x.id === id ? { ...x, paid: !x.paid, paidDate: !x.paid ? normalizeISODate(today) : '' } : x);
}
export function removeCrewEntry(list, id) {
  return normalizeCrewLog(list).filter((x) => x.id !== id);
}
export function crewLogSummary(list) {
  const rows = normalizeCrewLog(list);
  const totalOf = (x) => x.count * x.wageMan;
  return {
    days: new Set(rows.map((x) => x.date).filter(Boolean)).size,
    personDays: rows.reduce((s, x) => s + x.count, 0),
    totalMan: rows.reduce((s, x) => s + totalOf(x), 0),
    unpaidMan: rows.filter((x) => !x.paid).reduce((s, x) => s + totalOf(x), 0),
    unpaidCount: rows.filter((x) => !x.paid && x.wageMan > 0).length,
    wageUnknown: rows.filter((x) => !x.wageMan).length,
  };
}

// ── 173 장비 대여 기록 ──
export function normalizeEquipmentLog(list) {
  return normalizeList(list, (x) => {
    const item = text(x.item);
    if (!item) return null;
    const rentDate = normalizeISODate(x.rentDate);
    return {
      id: text(x.id, 120) || `eq-${rentDate}-${item}`,
      item, rentDate,
      dueDate: normalizeISODate(x.dueDate),
      costMan: clamp(x.costMan, 0, 10000, 0),
      returned: x.returned === true,
      returnedDate: normalizeISODate(x.returnedDate),
      memo: text(x.memo),
    };
  }, 'rentDate');
}
export function addEquipmentEntry(list, { item, rentDate, dueDate, costMan, memo } = {}) {
  if (!text(item)) return normalizeEquipmentLog(list);
  return normalizeEquipmentLog([...(Array.isArray(list) ? list : []), {
    id: newId('eq'), item, rentDate: normalizeISODate(rentDate),
    dueDate: normalizeISODate(dueDate), costMan, memo, returned: false, returnedDate: '',
  }]);
}
export function toggleEquipmentReturned(list, id, today = '') {
  return normalizeEquipmentLog(list).map((x) =>
    x.id === id ? { ...x, returned: !x.returned, returnedDate: !x.returned ? normalizeISODate(today) : '' } : x);
}
export function removeEquipmentEntry(list, id) {
  return normalizeEquipmentLog(list).filter((x) => x.id !== id);
}
export function equipmentSummary(list, today = '') {
  const rows = normalizeEquipmentLog(list);
  const t = normalizeISODate(today);
  return {
    count: rows.length,
    out: rows.filter((x) => !x.returned).length,
    // 반납 기한이 지났는데 안 돌려준 장비 — 대여료가 계속 붙는 돈 사고
    overdue: t ? rows.filter((x) => !x.returned && x.dueDate && x.dueDate < t).length : 0,
    costMan: rows.reduce((s, x) => s + (x.costMan || 0), 0),
  };
}

// ── 174 손님 만족·후기 요청 ──
export function normalizeSatisfaction(v) {
  const x = v && typeof v === 'object' ? v : {};
  const score = Math.round(clamp(x.score, 0, 5, 0));
  return {
    score, // 0=아직 안 물어봄, 1~5
    askedDate: normalizeISODate(x.askedDate),
    reviewAskedDate: normalizeISODate(x.reviewAskedDate),
    reviewDone: x.reviewDone === true,
    memo: text(x.memo, 200),
  };
}
// 후기 요청은 공사가 끝난 뒤에만 — 끝나기 전에 부탁하면 손님이 부담스러워하고
// 하자·잔금이 남은 상태의 후기는 되돌리기 어렵다.
export function reviewRequestText(c, supplierName = '') {
  const done = validISODate(c?.completedDate) || c?.stage === 'closed' || c?.collection === 'settled';
  if (!done) return { ok: false, text: '', missing: ['공사가 끝난 뒤에 부탁하세요 (완료일·정산 완료가 없습니다)'] };
  const name = text(c?.clientName, 40);
  const who = text(supplierName, 60);
  const lines = [
    `${name ? `${name}님, ` : ''}안녕하세요${who ? ` ${who}입니다` : ''}.`,
    '공사 맡겨 주셔서 감사합니다. 지내시면서 불편한 점이 있으면 편하게 말씀해 주세요.',
    '괜찮으셨다면 짧은 후기 한 줄 남겨 주시면 저희에게 큰 힘이 됩니다. 부담스러우시면 안 하셔도 됩니다.',
  ];
  return { ok: true, text: lines.join('\n'), missing: [] };
}

// ── 175 재방문·소개 기록 ──
export const REFERRAL_KINDS = ['재방문', '소개받음', '소개해줌'];
export function normalizeReferralLog(list) {
  return normalizeList(list, (x) => {
    const memo = text(x.memo, 200);
    const date = normalizeISODate(x.date);
    if (!memo && !date) return null;
    const kind = REFERRAL_KINDS.includes(x.kind) ? x.kind : '재방문';
    return {
      id: text(x.id, 120) || `rf-${date}-${kind}-${memo}`,
      date, kind, memo,
      converted: x.converted === true, // 실제 계약으로 이어졌는지
    };
  });
}
export function addReferralEntry(list, { date, kind, memo } = {}) {
  if (!text(memo)) return normalizeReferralLog(list);
  return normalizeReferralLog([...(Array.isArray(list) ? list : []), {
    id: newId('rf'), date: normalizeISODate(date), kind, memo, converted: false,
  }]);
}
export function toggleReferralConverted(list, id) {
  return normalizeReferralLog(list).map((x) => (x.id === id ? { ...x, converted: !x.converted } : x));
}
export function removeReferralEntry(list, id) {
  return normalizeReferralLog(list).filter((x) => x.id !== id);
}
export function referralSummary(list) {
  const rows = normalizeReferralLog(list);
  return {
    count: rows.length,
    revisit: rows.filter((x) => x.kind === '재방문').length,
    received: rows.filter((x) => x.kind === '소개받음').length,
    converted: rows.filter((x) => x.converted).length,
  };
}
