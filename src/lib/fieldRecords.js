// 현장 운영 기록 (라운드191~195) — 손님 민원·요청 기록 / 협력업체
// 연락처·평가 / 현장 주차·엘베 예약 / 자재 납품 확인 / 공사 완료
// 축하·감사 문자.
// 예전에는 민원·요청이 머릿속에만 있어 처리했는지 다투고, 협력업체
// 연락처·평가가 남지 않아 다음 현장에서 또 헤매고, 엘베·주차 예약과
// 자재 납품 확인이 기록에 없어 당일 막히고, 완료 후 감사 문자도
// 보내지 않았다.
// 내부 기록이다: 손님 문서·보여주기에는 넣지 않는다(감사 문자 문안만
// 손님에게 보내는 글). 병합 합집합, 복제 비움.
import { korDateLabel } from './date.js';
import { normalizeISODate } from './date.js';

// 라운드631: 날짜가 '2026.12.20'·'2026/12/20' 표기면 기록일이 지워졌다 — 공용 정규화로 읽는다.
const validISODate = (v) => normalizeISODate(v) !== '';
const validTime = (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || '')) ? String(v) : '';
const text = (v, max = 120) => (typeof v === 'string' || typeof v === 'number' ? [...String(v).normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '').trim()].slice(0, max).join('') : ''); // 라운드742 불리언·배열·객체가 'true'·'[object Object]'로 남지 않게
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

// ── 191 손님 민원·요청 기록 ──
// 손님·이웃·관리실 민원이나 요청이 카톡·머릿속에만 있어 처리했는지,
// 언제 답했는지 다투는 일이 있었다. 건마다 처리 표시와 처리일을 남긴다.
export const COMPLAINT_KINDS = ['손님 민원', '손님 요청', '이웃·관리실 민원', '기타'];
export function normalizeComplaintLog(list) {
  return normalizeList(list, (x) => {
    const body = text(x.text, 200);
    if (!body) return null;
    const date = canonDateOf(x.date);
    return {
      id: text(x.id, 300) || `cp-${date}-${body}`,
      date,
      kind: COMPLAINT_KINDS.includes(x.kind) ? x.kind : '기타',
      text: body,
      done: x.done === true,
      doneDate: x.done === true ? canonDateOf(x.doneDate) : '',
      memo: text(x.memo, 200),
    };
  });
}
export function addComplaintEntry(list, { date, kind, text: body, memo } = {}) {
  if (!text(body)) return normalizeComplaintLog(list);
  return normalizeComplaintLog([...(Array.isArray(list) ? list : normalizeComplaintLog(list)), {
    id: newId('cp'), date: canonDateOf(date), kind, text: body, memo, done: false,
  }]);
}
export function toggleComplaintDone(list, id, today = '') {
  return normalizeComplaintLog(list).map((x) =>
    x.id === id
      ? { ...x, done: !x.done, doneDate: !x.done ? canonDateOf(today) : '' }
      : x);
}
export function removeComplaintEntry(list, id) {
  return normalizeComplaintLog(list).filter((x) => x.id !== canonId(id));
}
export function complaintSummary(list) {
  const rows = normalizeComplaintLog(list);
  return {
    count: rows.length,
    open: rows.filter((x) => !x.done).length,
    openComplaints: rows.filter((x) => !x.done && x.kind.includes('민원')).length,
  };
}

// ── 192 협력업체 연락처·평가 ──
// 타일·설비·전기 등 협력업체 연락처와 잘했는지 평가가 남지 않아 다음
// 현장에서 또 찾고, 못했던 업체를 또 부르는 일이 있었다. 평가·연락처는
// 내부 전용이다(손님 문서에 넣지 않는다).
export function normalizePartnerLog(list) {
  return normalizeList(list, (x) => {
    const name = text(x.name, 80);
    if (!name) return null;
    const rating = Math.round((typeof x.rating === 'number' || typeof x.rating === 'string' ? Number(x.rating) : 0) || 0); // 라운드742 불리언·배열 평점 금지
    return {
      id: text(x.id, 300) || `pt-${name}-${text(x.trade, 40)}`,
      date: canonDateOf(x.date),
      name,
      trade: text(x.trade, 40),
      phone: text(x.phone, 30),
      rating: rating >= 1 && rating <= 5 ? rating : 0,
      memo: text(x.memo, 200),
    };
  }, 'name');
}
export function addPartnerEntry(list, { date, name, trade, phone, rating, memo } = {}) {
  if (!text(name)) return normalizePartnerLog(list);
  return normalizePartnerLog([...(Array.isArray(list) ? list : normalizePartnerLog(list)), {
    id: newId('pt'), date: canonDateOf(date), name, trade, phone, rating, memo,
  }]);
}
export function ratePartnerEntry(list, id, rating) {
  const r = Math.round((typeof rating === 'number' || typeof rating === 'string' ? Number(rating) : 0) || 0);
  return normalizePartnerLog(list).map((x) => (x.id === canonId(id) ? { ...x, rating: r >= 1 && r <= 5 ? r : 0 } : x));
}
export function removePartnerEntry(list, id) {
  return normalizePartnerLog(list).filter((x) => x.id !== canonId(id));
}
export function partnerSummary(list) {
  const rows = normalizePartnerLog(list);
  const rated = rows.filter((x) => x.rating > 0);
  return {
    count: rows.length,
    noPhone: rows.filter((x) => x.phone.replace(/\D/g, '').length < 9).length,
    lowRated: rows.filter((x) => x.rating > 0 && x.rating <= 2).length,
    avgRating: rated.length ? Math.round((rated.reduce((s, x) => s + x.rating, 0) / rated.length) * 10) / 10 : 0,
  };
}

// ── 193 현장 주차·엘베 예약 ──
// 아파트 엘베 예약·주차 등록·관리실 신고를 안 해 두면 자재 반입 당일
// 막혀 인부가 놀고 일정이 밀린다. 예약 건마다 날짜·시간·완료 표시를
// 남기고, 지난 미완료는 붉게 드러낸다.
export const ACCESS_KINDS = ['엘리베이터 예약', '주차 등록', '관리실 신고', '사다리차 자리'];
export function normalizeAccessLog(list) {
  return normalizeList(list, (x) => {
    const kind = ACCESS_KINDS.includes(x.kind) ? x.kind : '';
    const date = canonDateOf(x.date);
    if (!kind || !date) return null;
    return {
      id: text(x.id, 300) || `ac-${date}-${kind}`,
      date, kind,
      time: validTime(x.time),
      done: x.done === true,
      memo: text(x.memo, 200),
    };
  });
}
export function addAccessEntry(list, { date, kind, time, memo } = {}) {
  if (!ACCESS_KINDS.includes(kind) || !validISODate(date)) return normalizeAccessLog(list);
  return normalizeAccessLog([...(Array.isArray(list) ? list : normalizeAccessLog(list)), {
    id: newId('ac'), date, kind, time, memo, done: false,
  }]);
}
export function toggleAccessDone(list, id) {
  return normalizeAccessLog(list).map((x) => (x.id === canonId(id) ? { ...x, done: !x.done } : x));
}
export function removeAccessEntry(list, id) {
  return normalizeAccessLog(list).filter((x) => x.id !== canonId(id));
}
export function accessSummary(list, today = '') {
  const rows = normalizeAccessLog(list);
  const t = canonDateOf(today);
  const open = rows.filter((x) => !x.done);
  return {
    count: rows.length,
    open: open.length,
    overdue: t ? open.filter((x) => x.date < t).length : 0,
    next: t ? open.find((x) => x.date >= t) || null : open[0] || null,
  };
}

// ── 194 자재 납품 확인 ──
// 자재를 주문만 해 두고 도착했는지·수량이 맞는지·깨진 게 있는지 확인이
// 안 남아 시공 당일 자재가 없어 공정이 멈추는 일이 있었다. 납품 건마다
// 예정일·받음 표시·문제 메모를 남긴다.
export function normalizeDeliveryLog(list) {
  return normalizeList(list, (x) => {
    const item = text(x.item, 100);
    if (!item) return null;
    const expectedDate = canonDateOf(x.expectedDate);
    return {
      id: text(x.id, 300) || `dl-${expectedDate}-${item}`,
      date: expectedDate,
      item,
      qty: text(x.qty, 40),
      expectedDate,
      received: x.received === true,
      receivedDate: x.received === true ? canonDateOf(x.receivedDate) : '',
      issue: text(x.issue, 200),
    };
  }, 'expectedDate');
}
export function addDeliveryEntry(list, { item, qty, expectedDate, issue } = {}) {
  if (!text(item)) return normalizeDeliveryLog(list);
  return normalizeDeliveryLog([...(Array.isArray(list) ? list : normalizeDeliveryLog(list)), {
    id: newId('dl'), item, qty, expectedDate: canonDateOf(expectedDate), issue, received: false,
  }]);
}
export function toggleDeliveryReceived(list, id, today = '') {
  return normalizeDeliveryLog(list).map((x) =>
    x.id === id
      ? { ...x, received: !x.received, receivedDate: !x.received ? canonDateOf(today) : '' }
      : x);
}
export function removeDeliveryEntry(list, id) {
  return normalizeDeliveryLog(list).filter((x) => x.id !== canonId(id));
}
export function deliverySummary(list, today = '') {
  const rows = normalizeDeliveryLog(list);
  const t = canonDateOf(today);
  const open = rows.filter((x) => !x.received);
  return {
    count: rows.length,
    open: open.length,
    overdue: t ? open.filter((x) => x.expectedDate && x.expectedDate < t).length : 0,
    issues: rows.filter((x) => x.issue).length,
  };
}

// ── 195 공사 완료 축하·감사 문자 ──
// 공사가 끝나도 감사 인사를 안 보내면 소개·재방문으로 이어지지 않는다.
// 완료일과 잔금 정산이 끝나기 전에는 막는다(끝나기 전 감사·소개 부탁은
// 돈 달라는 말로 읽힌다). 금액·내부 정보는 넣지 않는다.
export function normalizeThanksSentDate(v) {
  return canonDateOf(v);
}
export function thanksGate(c, calc) {
  const missing = [];
  if (!validISODate(c?.completedDate)) missing.push('공사 완료일을 먼저 적어 주세요');
  const final = Number(calc?.finalPrice) || 0;
  const paid = Number(calc?.paid) || 0;
  if (final > 0 && paid < final) missing.push('잔금 정산이 끝난 뒤에 보내세요');
  return { ok: missing.length === 0, missing };
}
export function thanksMessageText(c, supplierName = '') {
  const who = text(c?.clientName, 40);
  const lines = [
    who ? `${who}님, 안녕하세요.` : '안녕하세요.',
    '맡겨 주신 공사가 잘 마무리됐습니다. 믿고 맡겨 주셔서 진심으로 감사합니다.',
  ];
  if (validISODate(c?.completedDate)) lines.push(`완료일: ${korDateLabel(c.completedDate)}`);
  lines.push('쓰시다가 불편한 곳이 있으면 언제든 연락 주세요. 보증 범위 안의 하자는 책임지고 봐 드리겠습니다.');
  lines.push('주변에 공사 계획이 있는 분이 계시면 소개해 주시면 감사하겠습니다.');
  const from = text(supplierName, 60);
  if (from) lines.push(`- ${from} 드림`);
  return lines.join('\n');
}
