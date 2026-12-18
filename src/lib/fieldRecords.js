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

const validISODate = (v) => {
  const s = String(v || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};
const validTime = (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || '')) ? String(v) : '';
const text = (v, max = 120) => String(v || '').trim().slice(0, max);
const newId = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

function normalizeList(list, mapFn, sortKey = 'date') {
  const seen = new Set();
  const out = [];
  for (const x of Array.isArray(list) ? list : []) {
    if (!x || typeof x !== 'object') continue;
    const row = mapFn(x);
    if (!row || seen.has(row.id)) continue;
    seen.add(row.id);
    out.push(row);
    if (out.length >= 200) break;
  }
  return out.sort((a, b) => String(a[sortKey] || '').localeCompare(String(b[sortKey] || '')));
}

// ── 191 손님 민원·요청 기록 ──
// 손님·이웃·관리실 민원이나 요청이 카톡·머릿속에만 있어 처리했는지,
// 언제 답했는지 다투는 일이 있었다. 건마다 처리 표시와 처리일을 남긴다.
export const COMPLAINT_KINDS = ['손님 민원', '손님 요청', '이웃·관리실 민원', '기타'];
export function normalizeComplaintLog(list) {
  return normalizeList(list, (x) => {
    const body = text(x.text, 200);
    if (!body) return null;
    const date = validISODate(x.date) ? x.date : '';
    return {
      id: text(x.id, 120) || `cp-${date}-${body}`,
      date,
      kind: COMPLAINT_KINDS.includes(x.kind) ? x.kind : '기타',
      text: body,
      done: x.done === true,
      doneDate: x.done === true && validISODate(x.doneDate) ? x.doneDate : '',
      memo: text(x.memo, 200),
    };
  });
}
export function addComplaintEntry(list, { date, kind, text: body, memo } = {}) {
  if (!text(body)) return normalizeComplaintLog(list);
  return normalizeComplaintLog([...(Array.isArray(list) ? list : []), {
    id: newId('cp'), date: validISODate(date) ? date : '', kind, text: body, memo, done: false,
  }]);
}
export function toggleComplaintDone(list, id, today = '') {
  return normalizeComplaintLog(list).map((x) =>
    x.id === id
      ? { ...x, done: !x.done, doneDate: !x.done && validISODate(today) ? today : '' }
      : x);
}
export function removeComplaintEntry(list, id) {
  return normalizeComplaintLog(list).filter((x) => x.id !== id);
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
    const rating = Math.round(Number(x.rating) || 0);
    return {
      id: text(x.id, 120) || `pt-${name}-${text(x.trade, 40)}`,
      date: validISODate(x.date) ? x.date : '',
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
  return normalizePartnerLog([...(Array.isArray(list) ? list : []), {
    id: newId('pt'), date: validISODate(date) ? date : '', name, trade, phone, rating, memo,
  }]);
}
export function ratePartnerEntry(list, id, rating) {
  return normalizePartnerLog(list).map((x) => (x.id === id ? { ...x, rating } : x));
}
export function removePartnerEntry(list, id) {
  return normalizePartnerLog(list).filter((x) => x.id !== id);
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
    const date = validISODate(x.date) ? x.date : '';
    if (!kind || !date) return null;
    return {
      id: text(x.id, 120) || `ac-${date}-${kind}`,
      date, kind,
      time: validTime(x.time),
      done: x.done === true,
      memo: text(x.memo, 200),
    };
  });
}
export function addAccessEntry(list, { date, kind, time, memo } = {}) {
  if (!ACCESS_KINDS.includes(kind) || !validISODate(date)) return normalizeAccessLog(list);
  return normalizeAccessLog([...(Array.isArray(list) ? list : []), {
    id: newId('ac'), date, kind, time, memo, done: false,
  }]);
}
export function toggleAccessDone(list, id) {
  return normalizeAccessLog(list).map((x) => (x.id === id ? { ...x, done: !x.done } : x));
}
export function removeAccessEntry(list, id) {
  return normalizeAccessLog(list).filter((x) => x.id !== id);
}
export function accessSummary(list, today = '') {
  const rows = normalizeAccessLog(list);
  const t = validISODate(today) ? today : '';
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
    const expectedDate = validISODate(x.expectedDate) ? x.expectedDate : '';
    return {
      id: text(x.id, 120) || `dl-${expectedDate}-${item}`,
      date: expectedDate,
      item,
      qty: text(x.qty, 40),
      expectedDate,
      received: x.received === true,
      receivedDate: x.received === true && validISODate(x.receivedDate) ? x.receivedDate : '',
      issue: text(x.issue, 200),
    };
  }, 'expectedDate');
}
export function addDeliveryEntry(list, { item, qty, expectedDate, issue } = {}) {
  if (!text(item)) return normalizeDeliveryLog(list);
  return normalizeDeliveryLog([...(Array.isArray(list) ? list : []), {
    id: newId('dl'), item, qty, expectedDate: validISODate(expectedDate) ? expectedDate : '', issue, received: false,
  }]);
}
export function toggleDeliveryReceived(list, id, today = '') {
  return normalizeDeliveryLog(list).map((x) =>
    x.id === id
      ? { ...x, received: !x.received, receivedDate: !x.received && validISODate(today) ? today : '' }
      : x);
}
export function removeDeliveryEntry(list, id) {
  return normalizeDeliveryLog(list).filter((x) => x.id !== id);
}
export function deliverySummary(list, today = '') {
  const rows = normalizeDeliveryLog(list);
  const t = validISODate(today) ? today : '';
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
  return validISODate(v) ? v : '';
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
