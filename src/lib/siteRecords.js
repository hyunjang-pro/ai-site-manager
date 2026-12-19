// 현장 운영 기록 (라운드171~175) — 자재 반품·교환 / 인부 출역·일당 정산 /
// 장비 대여 / 손님 만족·후기 요청 / 재방문·소개. 예전에는 발주 완료·인부 문자·
// 장비 발주 문구만 있고 실제로 무엇을 반품했는지, 누가 나와 일당을 받았는지,
// 빌린 장비를 돌려줬는지, 후기를 부탁했는지, 소개가 이어졌는지 남길 곳이 없었다.
// 내부 기록이다: 손님 문서·보여주기에는 넣지 않는다 (후기 요청 문구만 손님용).
// 병합 합집합, 복제 비움.

import { parseManwonInput, storedManwonOf } from './payments.js';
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
// 라운드742: 금액 칸의 원 단위 문자열('220000')이 상한에 걸려 오염되지 않게 만원으로 먼저 읽는다.
const manwon = (v, max) => clamp(storedManwonOf(v), 0, max, 0);
const text = (v, max = 120) => (typeof v === 'string' || typeof v === 'number' ? [...String(v).normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '').trim()].slice(0, max).join('') : '');
const newId = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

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
        ? { ...v, id: canonId(v.id) || canonId(k) } : v))
      : []);
  const byId = new Map();
  const out = [];
  const contentKey = (row) => {
    const rest = { ...row };
    delete rest.id;
    FLAG_FIELDS.forEach((f) => delete rest[f]);
    return JSON.stringify(rest);
  };
  for (const rawX of rows) {
    if (!rawX || typeof rawX !== 'object' || Array.isArray(rawX)) continue;
    const x = canonRowInput(rawX);
    const row = mapFn(x);
    if (!row) continue;
    // 라운드742: 수정 시각이 정규화에서 떨어지면 삭제 뒤 재기록 판정이 무너진다.
    // 라운드762: epoch·Date 수정 시각도 ISO로 남긴다.
    if (updatedAtOf(rawX.updatedAt) && !row.updatedAt) row.updatedAt = updatedAtOf(rawX.updatedAt);
    row.id = canonId(row.id);
    const hasExplicitId = (typeof x.id === 'string' && x.id.trim() !== '')
      || (typeof x.id === 'number' && Number.isFinite(x.id));
    const prev = byId.get(row.id);
    if (prev && hasExplicitId && contentKey(prev) === contentKey(row)) {
      // 같은 기록의 복사본 — 라운드782: 최신 수정 시각 복사본의 표시가
      // 이긴다. 지급·완료 해제를 적은 최신 복사본이 OR로 되살아나면 안 된다.
      // 시각이 같거나 없으면 기존대로 표시를 합친다(기록 소실 방지).
      const prevTs = String(prev.updatedAt || '');
      const rowTs = String(row.updatedAt || '');
      if (rowTs && rowTs > prevTs) {
        FLAG_FIELDS.forEach((f) => {
          if (f === 'updatedAt') prev[f] = row[f];
          else if (row[f]) prev[f] = row[f];
          else delete prev[f];
        });
        // 해제 복사본은 완료일 등 날짜 칸도 비운 상태로 맞춘다
        ['done', 'paid', 'returned', 'received', 'used', 'converted', 'resumed'].forEach((f) => {
          if (f in row && !row[f]) prev[f] = row[f];
        });
      } else if (!prevTs || prevTs === rowTs) {
        FLAG_FIELDS.forEach((f) => {
          if (!row[f]) return;
          if (f === 'updatedAt') { if (String(row[f]) > String(prev[f] || '')) prev[f] = row[f]; }
          else if (!prev[f] || /Date$/.test(f)) prev[f] = row[f];
        });
      }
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
    // 라운드782: 미지급·미완료·미반납 등 미해결 기록이 오래됐다는 이유로
    // 먼저 잘렸다 — 미해결을 먼저 지키고 나머지는 날짜 최신순으로 남긴다.
    const unresolved = (r) => ['done', 'paid', 'returned', 'received', 'used', 'converted', 'resumed']
      .some((f) => f in r && r[f] !== true) ? 1 : 0;
    kept = out.map((r, i) => [r, i])
      .sort((a, b) => (unresolved(a[0]) - unresolved(b[0]))
        || keepKey(a[0]).localeCompare(keepKey(b[0])) || a[1] - b[1])
      .slice(-RECORD_CAP).map(([r]) => r);
  }
  kept.sort((a, b) => String(a[sortKey] || '').localeCompare(String(b[sortKey] || '')));
  Object.defineProperty(kept, 'truncatedCount', { value: dropped, enumerable: false });
  return kept;
}

// ── 171 자재 반품·교환 ──
export const RETURN_KINDS = ['반품', '교환'];
export function normalizeMaterialReturns(list) {
  return normalizeList(list, (x) => {
    const item = text(x.item);
    if (!item) return null;
    const date = canonDateOf(x.date);
    const kind = RETURN_KINDS.includes(x.kind) ? x.kind : '반품';
    return {
      id: text(x.id, 300) || `mr-${date}-${kind}-${item}`,
      date, kind, item,
      qty: text(x.qty, 40),
      amountMan: manwon(x.amountMan, 10000), // 환급액/차액, 0=미기록
      done: x.done === true,
      doneDate: canonDateOf(x.doneDate),
      memo: text(x.memo),
    };
  });
}
export function addMaterialReturn(list, { date, kind, item, qty, amountMan, memo } = {}) {
  if (!text(item)) return normalizeMaterialReturns(list);
  return normalizeMaterialReturns([...(Array.isArray(list) ? list : normalizeMaterialReturns(list)), {
    id: newId('mr'), date: canonDateOf(date), kind, item, qty, amountMan, memo, done: false, doneDate: '',
  }]);
}
export function toggleMaterialReturn(list, id, today = '') {
  return normalizeMaterialReturns(list).map((x) =>
    x.id === canonId(id) ? { ...x, done: !x.done, doneDate: !x.done ? canonDateOf(today) : '' } : x);
}
export function removeMaterialReturn(list, id) {
  return normalizeMaterialReturns(list).filter((x) => x.id !== canonId(id));
}
export function materialReturnSummary(list) {
  const rows = normalizeMaterialReturns(list);
  return {
    count: rows.length,
    open: rows.filter((x) => !x.done).length,
    // 환급 확정분만 합산 — 미기록(0)을 0원 환급으로 읽지 않는다
    refundMan: rows.filter((x) => x.done && x.amountMan > 0).reduce((s, x) => s + x.amountMan, 0),
    dropped: rows.truncatedCount || 0, // 라운드742 상한 절단 표시
  };
}

// ── 172 인부 출역·일당 정산 ──
export function normalizeCrewLog(list) {
  return normalizeList(list, (x) => {
    const date = canonDateOf(x.date);
    const role = text(x.role, 40) || '인부';
    const count = Math.round(clamp(x.count, 1, 50, 1));
    const wageMan = manwon(x.wageMan, 200); // 1인 일당(만원), 0=미기록
    if (!date && !wageMan && !text(x.memo)) return null;
    return {
      id: text(x.id, 300) || `cw-${date}-${role}-${count}-${wageMan}`,
      date, role, count, wageMan,
      paid: x.paid === true,
      paidDate: canonDateOf(x.paidDate),
      memo: text(x.memo),
    };
  });
}
export function addCrewEntry(list, { date, role, count, wageMan, memo } = {}) {
  return normalizeCrewLog([...(Array.isArray(list) ? list : normalizeCrewLog(list)), {
    id: newId('cw'), date: canonDateOf(date), role, count, wageMan, memo, paid: false, paidDate: '',
  }]);
}
export function toggleCrewPaid(list, id, today = '') {
  return normalizeCrewLog(list).map((x) =>
    x.id === canonId(id) ? { ...x, paid: !x.paid, paidDate: !x.paid ? canonDateOf(today) : '' } : x);
}
export function removeCrewEntry(list, id) {
  return normalizeCrewLog(list).filter((x) => x.id !== canonId(id));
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
    dropped: rows.truncatedCount || 0,
  };
}

// ── 173 장비 대여 기록 ──
export function normalizeEquipmentLog(list) {
  return normalizeList(list, (x) => {
    const item = text(x.item);
    if (!item) return null;
    const rentDate = canonDateOf(x.rentDate);
    return {
      id: text(x.id, 300) || `eq-${rentDate}-${item}`,
      item, rentDate,
      dueDate: canonDateOf(x.dueDate),
      costMan: manwon(x.costMan, 10000),
      returned: x.returned === true,
      returnedDate: canonDateOf(x.returnedDate),
      memo: text(x.memo),
    };
  }, 'rentDate');
}
export function addEquipmentEntry(list, { item, rentDate, dueDate, costMan, memo } = {}) {
  if (!text(item)) return normalizeEquipmentLog(list);
  return normalizeEquipmentLog([...(Array.isArray(list) ? list : normalizeEquipmentLog(list)), {
    id: newId('eq'), item, rentDate: canonDateOf(rentDate),
    dueDate: canonDateOf(dueDate), costMan, memo, returned: false, returnedDate: '',
  }]);
}
export function toggleEquipmentReturned(list, id, today = '') {
  return normalizeEquipmentLog(list).map((x) =>
    x.id === canonId(id) ? { ...x, returned: !x.returned, returnedDate: !x.returned ? canonDateOf(today) : '' } : x);
}
export function removeEquipmentEntry(list, id) {
  return normalizeEquipmentLog(list).filter((x) => x.id !== canonId(id));
}
export function equipmentSummary(list, today = '') {
  const rows = normalizeEquipmentLog(list);
  const t = canonDateOf(today);
  return {
    count: rows.length,
    out: rows.filter((x) => !x.returned).length,
    // 반납 기한이 지났는데 안 돌려준 장비 — 대여료가 계속 붙는 돈 사고
    overdue: t ? rows.filter((x) => !x.returned && x.dueDate && x.dueDate < t).length : 0,
    costMan: rows.reduce((s, x) => s + (x.costMan || 0), 0),
    dropped: rows.truncatedCount || 0,
  };
}

// ── 174 손님 만족·후기 요청 ──
export function normalizeSatisfaction(v) {
  const x = v && typeof v === 'object' ? v : {};
  const score = Math.round(clamp(x.score, 0, 5, 0));
  return {
    score, // 0=아직 안 물어봄, 1~5
    askedDate: canonDateOf(x.askedDate),
    reviewAskedDate: canonDateOf(x.reviewAskedDate),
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
    const date = canonDateOf(x.date);
    if (!memo && !date) return null;
    const kind = REFERRAL_KINDS.includes(x.kind) ? x.kind : '재방문';
    return {
      id: text(x.id, 300) || `rf-${date}-${kind}-${memo}`,
      date, kind, memo,
      converted: x.converted === true, // 실제 계약으로 이어졌는지
    };
  });
}
export function addReferralEntry(list, { date, kind, memo } = {}) {
  if (!text(memo)) return normalizeReferralLog(list);
  return normalizeReferralLog([...(Array.isArray(list) ? list : normalizeReferralLog(list)), {
    id: newId('rf'), date: canonDateOf(date), kind, memo, converted: false,
  }]);
}
export function toggleReferralConverted(list, id) {
  return normalizeReferralLog(list).map((x) => (x.id === canonId(id) ? { ...x, converted: !x.converted } : x));
}
export function removeReferralEntry(list, id) {
  return normalizeReferralLog(list).filter((x) => x.id !== canonId(id));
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
