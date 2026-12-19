// 두 폰/두 화면 병합 (라운드76) — 서버 없이 현장 단위로 합친다.
// 원칙: 조용한 덮어쓰기 금지. 한쪽에만 있는 현장은 지우지 않고 살린다
// (삭제인지 아직 안 옮겨온 것인지 서버 없이는 알 수 없다 — 삭제는 돈 사고).
// 같은 현장이 양쪽에서 다르게 바뀌었으면 입금·합의·보낸 버전·부른 금액을
// 먼저 보여 주고 사람이 고른다. 기본값은 이 폰(현재 화면) 유지.

import { mergeSafetyChecks } from './safetyCheck.js';
import { mergeFinishChecks } from './closingRecords.js';
import { paidOf, normalizePaymentLog, storedManwonOf } from './payments.js';
import { normalizeContactLog } from './contactLog.js';
import { normalizeDefectLog } from './defectLog.js';
import { normalizeWasteLog } from './wasteLog.js';
import { normalizeMaterialReturns, normalizeCrewLog, normalizeEquipmentLog, normalizeReferralLog } from './siteRecords.js';
import { normalizeCompetitorQuotes, normalizeVisitLog, normalizeStockLog, normalizeVehicleLog } from './opsRecords.js';
import { normalizeDiaryLog, normalizeOptionLog, normalizeMaterialSpecLog, normalizeDelayLog } from './diaryRecords.js';
import { normalizeKeyLog, normalizeDocLog } from './closingRecords.js';
import { normalizeComplaintLog, normalizePartnerLog, normalizeAccessLog, normalizeDeliveryLog } from './fieldRecords.js';
import { normalizeISODate } from './date.js';

// 사진 본문(dataUrl)은 수백 KB라 지문에 그대로 넣으면 병합 비교가 무겁다.
// 길이+전체 해시(FNV-1a)로 대신한다 — 본문이 다르면 지문도 달라진다.
const hashText = (t) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i += 1) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return `${t.length}:${(h >>> 0).toString(36)}`;
};
// 라운드732: 깊은 중첩·순환 참조에서 지문 계산이 RangeError로 죽어 병합
// 화면 자체가 안 떴다. 깊이 상한 너머와 순환은 표시로 접는다.
const stable = (v, depth = 0, path = new Set()) => {
  if (typeof v === 'string' && v.length > 512) return JSON.stringify(`#${hashText(v)}`);
  if (v && typeof v === 'object') {
    if (depth > 60) return '"#deep"';
    if (path.has(v)) return '"#cycle"';
    path.add(v);
    const out = Array.isArray(v)
      ? `[${v.map((x) => stable(x, depth + 1, path)).join(',')}]`
      : `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k], depth + 1, path)}`).join(',')}}`;
    path.delete(v);
    return out;
  }
  return JSON.stringify(v ?? null);
};

// updatedAt만 다른 건 충돌이 아니다 (열어 보기만 해도 날짜가 바뀐다)
export function caseFingerprint(c) {
  if (!c || typeof c !== 'object') return '';
  const { updatedAt, ...rest } = c;
  // 라운드742: 빈 삭제·절단 표시는 없는 것과 같다 — 가짜 충돌 방지.
  for (const k of ['deletedRecords', 'recordTombstones', 'truncatedRecords']) {
    if (Array.isArray(rest[k]) && !rest[k].length) delete rest[k];
  }
  return stable(rest);
}

const num = (v) => {
  // 라운드117: 실측·부른 금액이 "1억2천" 문자열로 남은 옛 저장본도 돈으로 센다.
  // 숫자로 못 읽어 0이 되면 삭제 전파로 그 현장이 조용히 사라질 수 있다.
  // 라운드723: 원 단위 문자열('5000000')·₩·전각도 만원으로 읽는다.
  const n = storedManwonOf(v);
  return Number.isFinite(n) ? n : 0;
};

// 객체맵({p1:{...}})으로 온 기록 목록 — 키가 id다 (라운드723 id 승계).
// 배열로 펴지 않으면 병합 합집합에서 통째로 사라지거나 id가 갈라져 이중합산된다.
const idOf = (v) => (typeof v === 'string' && v.trim() ? v.trim()
  : (typeof v === 'number' && Number.isFinite(v) ? String(v) : ''));
const asList = (v) => {
  if (Array.isArray(v)) return v;
  if (v && typeof v === 'object') {
    return Object.entries(v).map(([k, x]) => (x && typeof x === 'object' && !Array.isArray(x)
      ? { ...x, id: idOf(x.id) || k.trim() } : x));
  }
  return [];
};
const trimId = (x) => idOf(x?.id);

// 라운드732: 범위 목록이 객체맵({wallpaper:true})으로 오면 통째로 사라졌다.
const scopeList = (v) => {
  if (Array.isArray(v)) {
    return [...new Set(v.map((x) => (typeof x === 'string' ? x.trim()
      : (x && typeof x === 'object' && x.on !== false && x.done !== false ? idOf(x.id) || (typeof x.name === 'string' ? x.name.trim() : '') : ''))).filter(Boolean))];
  }
  if (v && typeof v === 'object') {
    return [...new Set(Object.entries(v).flatMap(([k, x]) => {
      if (typeof x === 'string' && x.trim()) return [x.trim()];
      if (x === true || (x && typeof x === 'object' && x.on !== false && x.done !== false)) return [k.trim()];
      return [];
    }).filter(Boolean))];
  }
  return [];
};

// 라운드732: 체크 기록이 배열형([{id:'ppe',done:true}]·['ppe']·[{ppe:true}])으로
// 오면 정규화가 {}로 버려 안전·마무리 체크가 사라졌다 — 맵으로 펴서 넘긴다.
const checksToMap = (v) => {
  if (Array.isArray(v)) {
    const out = {};
    for (const x of v) {
      if (typeof x === 'string' && x.trim()) out[x.trim()] = { done: true, date: '' };
      else if (x && typeof x === 'object') {
        const id = idOf(x.id);
        if (id) { if (x.done !== false) out[id] = { done: true, date: typeof x.date === 'string' ? x.date : '' }; }
        else Object.entries(x).forEach(([k, val]) => {
          if (val === true) out[k] = { done: true, date: '' };
          else if (val && typeof val === 'object' && val.done === true) out[k] = { done: true, date: val.date || '' };
        });
      }
    }
    return out;
  }
  return v && typeof v === 'object' ? v : {};
};

// 라운드732: 게이트가 배열형(['deposit']·[{id:'deposit',done:true}]·
// [{lift:['notice']}])으로 오면 {...배열}이 {0:'deposit'}가 돼 게이트가 풀렸다.
const gatesToMap = (v) => {
  if (Array.isArray(v)) {
    const out = {};
    for (const x of v) {
      if (typeof x === 'string' && x.trim()) out[x.trim()] = true;
      else if (x && typeof x === 'object') {
        const id = idOf(x.id);
        if (id) out[id] = x.done !== false && x.value !== false;
        else Object.entries(x).forEach(([k, val]) => { out[k] = val; });
      }
    }
    return gatesToMap(out);
  }
  if (!v || typeof v !== 'object') return {};
  const out = { ...v };
  if (out.lift !== undefined) {
    const lift = gatesToMap(out.lift);
    out.lift = Object.fromEntries(Object.entries(lift).map(([k, val]) => [k, val === true || val?.done === true]));
  }
  if (out.waterproof !== undefined) {
    const wp = Array.isArray(out.waterproof)
      ? { checks: checksToMap(out.waterproof) }
      : (out.waterproof && typeof out.waterproof === 'object' ? { ...out.waterproof } : {});
    if (wp.checks !== undefined) {
      const checks = checksToMap(wp.checks);
      wp.checks = Object.fromEntries(Object.entries(checks).map(([k, val]) => [k, val === true || val?.done === true]));
    }
    out.waterproof = wp;
  }
  return out;
};

// 라운드732: 기록 삭제 표시(tombstone) — 한쪽에서 지운 입금·기록이 합집합으로
// 되살아났다. 현장에 deletedRecords:[{list,id,at}]가 있으면 그 기록은 합쳐도
// 되살리지 않고, 표시 자체도 양쪽에서 모아 다음 병합까지 전파한다.
// 문자열 'paymentsLog:p1'·맵 {paymentsLog:['p1']} 형태도 읽는다.
export const RECORD_LISTS = ['paymentsLog', 'extraLines', 'changeLogs', 'extraWorks', 'crewLog', 'wasteLog',
  'equipmentLog', 'materialReturns', 'vehicleLog', 'optionLog', 'competitorQuotes', 'contactLog',
  'photos', 'quoteVersions', 'defectLog', 'diaryLog', 'docLog', 'partnerLog', 'stockLog',
  'deliveryLog', 'keyLog', 'complaintLog', 'visitLog', 'referralLog', 'materialSpecLog',
  'customChecklist', 'crew', 'editJournal', 'delayLog', 'accessLog',
  'demolition.items', 'design.details'];
// 라운드742: 삭제·수정 시각 비교를 문자열이 아니라 실제 시각으로 한다.
// 점 표기 날짜('2026.12.19')·시간대 오프셋·깨진 시각('zzz')이 문자열 비교에서
// 재기록을 죽이거나 지운 기록을 되살렸다. 날짜만 있으면 그날 시작(KST)으로 본다.
export const tombTs = (v) => {
  if (typeof v !== 'string' || !v.trim()) return null;
  const s = v.trim();
  if (/^\d{4}[.\/-]\d{1,2}[.\/-]\d{1,2}$/.test(s) || /^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const d = normalizeISODate(s);
    return d ? Date.parse(`${d}T00:00:00+09:00`) : null;
  }
  const t = Date.parse(/[zZ]|[+-]\d{2}:?\d{2}$/.test(s) ? s : `${s.replace(' ', 'T')}+09:00`);
  return Number.isFinite(t) ? t : null;
};
const normTombAt = (at) => {
  if (typeof at !== 'string' || !at.trim()) return '';
  const s = at.trim();
  if (/^\d{4}[.\/-]\d{1,2}[.\/-]\d{1,2}$/.test(s)) return normalizeISODate(s);
  return tombTs(s) !== null ? s : '';
};
// 같은 기록의 삭제 표시가 여럿이면 날짜 있는 것, 그중 늦은 삭제가 이긴다.
// (라운드742: 병합 결과에서 옛 표시가 새 표시를 덮어 되살아났다.)
const mergeTomb = (map, t) => {
  const k = `${t.list}:${t.id}`;
  const prev = map.get(k);
  const ts = tombTs(t.at);
  const prevTs = prev ? tombTs(prev.at) : null;
  if (!prev || (ts !== null && (prevTs === null || ts > prevTs))) map.set(k, t);
};
const tombstonesOf = (c) => {
  const raw = c?.deletedRecords ?? c?.recordTombstones;
  const seen = new Map();
  const push = (list, id, at = '') => {
    const cleanList = typeof list === 'string' ? list.trim() : '';
    const cleanId = idOf(id);
    if (RECORD_LISTS.includes(cleanList) && cleanId) {
      mergeTomb(seen, { list: cleanList, id: cleanId, at: normTombAt(at) });
    }
  };
  if (Array.isArray(raw)) {
    for (const x of raw) {
      if (typeof x === 'string') { const [list, ...rest] = x.split(':'); push(list, rest.join(':'), ''); }
      else if (x && typeof x === 'object') push(x.list || x.kind, x.id, x.at || x.deletedAt);
    }
  } else if (raw && typeof raw === 'object') {
    Object.entries(raw).forEach(([list, ids]) => asList(ids).forEach((id) => push(list, typeof id === 'object' ? id?.id : id, id?.at || id?.deletedAt)));
  }
  return [...seen.values()];
};
const recordTsValue = (x) => {
  const vals = [x?.updatedAt, x?.editedAt, x?.modifiedAt, x?.at, x?.sentAt]
    .map(tombTs).filter((v) => v !== null);
  return vals.length ? Math.max(...vals) : null;
};
const recordTs = (x) => {
  const v = recordTsValue(x);
  return v === null ? '' : new Date(v).toISOString();
};
// id 없는 기록은 정규화가 만드는 생성 id로 삭제 표시와 맞춘다.
// (라운드742: 다른 폰에서 지운 연락·인부 기록이 id 없는 옛 본에서 되살아났다.)
const NORMALIZER_BY_LIST = {
  contactLog: normalizeContactLog, defectLog: normalizeDefectLog, wasteLog: normalizeWasteLog,
  materialReturns: normalizeMaterialReturns, crewLog: normalizeCrewLog,
  equipmentLog: normalizeEquipmentLog, referralLog: normalizeReferralLog,
  competitorQuotes: normalizeCompetitorQuotes, visitLog: normalizeVisitLog,
  stockLog: normalizeStockLog, vehicleLog: normalizeVehicleLog,
  diaryLog: normalizeDiaryLog, optionLog: normalizeOptionLog,
  materialSpecLog: normalizeMaterialSpecLog, delayLog: normalizeDelayLog,
  keyLog: normalizeKeyLog, docLog: normalizeDocLog,
  complaintLog: normalizeComplaintLog, partnerLog: normalizePartnerLog,
  accessLog: normalizeAccessLog, deliveryLog: normalizeDeliveryLog,
};
export const recordKeyOf = (list, x) => {
  if (typeof x === 'string') return x.trim();
  const id = trimId(x);
  if (id) return id;
  if (!x || typeof x !== 'object') return '';
  const normalize = NORMALIZER_BY_LIST[list];
  if (normalize) return normalize([x])[0]?.id || '';
  if (list === 'editJournal') return `${x.at || ''}|${x.label || ''}`;
  return '';
};
const tombMapOf = (tombs) => {
  const map = new Map();
  tombs.forEach((t) => mergeTomb(map, t));
  return map;
};
const isTombstonedIn = (tombMap, list, x) => {
  const key = recordKeyOf(list, x);
  if (!key) return false;
  const t = tombMap.get(`${list}:${key}`);
  if (!t) return false;
  const tombTime = tombTs(t.at);
  const recTime = recordTsValue(x);
  return !(tombTime !== null && recTime !== null && recTime > tombTime);
};
// 한쪽에만 있는 현장·똑같은 현장도 자기 삭제 표시를 적용한다.
// (라운드742: 표시와 기록이 함께 실린 본이 병합을 그냥 통과해 돈이 되살아났다.)
export function purgeTombstoned(c) {
  if (!c || typeof c !== 'object') return c;
  const tombs = tombstonesOf(c);
  if (!tombs.length) return c;
  const tombMap = tombMapOf(tombs);
  let changed = false;
  const out = { ...c };
  for (const list of RECORD_LISTS) {
    if (list === 'demolition.items' || list === 'design.details') continue;
    if (!Array.isArray(out[list]) && !(out[list] && typeof out[list] === 'object')) continue;
    const rows = asList(out[list]);
    const liveRows = rows.filter((x) => !isTombstonedIn(tombMap, list, x));
    if (liveRows.length !== rows.length) { out[list] = liveRows; changed = true; }
  }
  if (Array.isArray(out.demolition?.items) || (out.demolition?.items && typeof out.demolition.items === 'object')) {
    const rows = asList(out.demolition.items);
    const liveRows = rows.filter((x) => !isTombstonedIn(tombMap, 'demolition.items', x));
    if (liveRows.length !== rows.length) { out.demolition = { ...out.demolition, items: liveRows }; changed = true; }
  }
  if (Array.isArray(out.design?.details) || (out.design?.details && typeof out.design.details === 'object')) {
    const rows = asList(out.design.details);
    const liveRows = rows.filter((x) => !isTombstonedIn(tombMap, 'design.details', x));
    if (liveRows.length !== rows.length) { out.design = { ...out.design, details: liveRows }; changed = true; }
  }
  if (isTombstonedIn(tombMap, 'paymentsLog', { id: 'legacy-paid' }) && num(out.paidAmount) > 0) {
    out.paidAmount = 0;
    changed = true;
  }
  return changed ? out : c;
}

export function caseMoneySummary(c) {
  // 라운드742: 삭제 표시된 기록은 돈·기록 건수로 세지 않는다 — 지운 기록만
  // 남은 현장이 삭제 전파를 막고 충돌로 남던 것 방지.
  const tombMap = tombMapOf(tombstonesOf(c));
  const liveList = (list) => asList(c?.[list]).filter((x) => !isTombstonedIn(tombMap, list, x));
  const liveCase = c && typeof c === 'object'
    ? { ...c, paymentsLog: liveList('paymentsLog'),
      paidAmount: isTombstonedIn(tombMap, 'paymentsLog', { id: 'legacy-paid' }) ? 0 : c.paidAmount }
    : c;
  // 라운드84: 깨진 입금(음수·NaN)은 세지 않고, 옛 paidAmount만 있는 현장도
  // 돈 있는 현장으로 본다 — 안 그러면 삭제 전파로 입금 기록이 사라진다.
  const payments = paidOf(liveCase);
  // 라운드732: 객체맵으로 온 합의 줄·변경 기록이 돈 판정에서 빠져 삭제 전파됐다.
  const agreedLines = liveList('extraLines').filter((x) => x?.agreed === true);
  // 라운드99: 시공 중 합의한 추가금(changeLogs)과 계약·정산 실측도 돈 기록이다.
  // 빼먹으면 그 기록만 있는 현장이 삭제 전파로 조용히 사라진다.
  const agreedChanges = liveList('changeLogs').filter((x) => x?.agreed === true);
  const actualsMan = Math.max(num(c?.actuals?.contractMan), num(c?.actuals?.settledMan), 0);
  return {
    paymentsMan: payments,
    paymentCount: normalizePaymentLog(liveCase?.paymentsLog).length + (paidOf(liveCase) > normalizePaymentLog(liveCase?.paymentsLog).reduce((sum, p) => sum + p.amount, 0) ? 1 : 0),
    agreedCount: agreedLines.length + agreedChanges.length,
    agreedMan: agreedLines.reduce((s, x) => s + num(x.clientDelta ?? x.amount), 0)
      + agreedChanges.reduce((s, x) => s + (x.type === 'decrease' ? -1 : 1) * Math.abs(num(x.amount)), 0),
    actualsMan,
    versionCount: liveList('quoteVersions').length,
    calledPrice: num(c?.calledPrice) || num(c?.customClientPrice) || 0,
    photoCount: liveList('photos').length,
    // 라운드691: 인건비 지급·폐기물 비용·미합의 추가금·줄수정·답사 금액·사진·
    // 연락 기록만 있는 현장이 돈 기록 없음으로 판정돼 삭제 전파로 사라졌다.
    // 라운드723: 하자·일지·서류·협력업체·재고·납품·열쇠·민원·방문·소개·자재사양·
    // 직접체크 기록과 안전·마무리·발주 체크, 게이트, 입찰, 협상 제안가, 폐기물
    // 실비, 직접계획, 손님 전화만 있는 현장도 삭제 전파 대상이 아니다(충돌로).
    // 라운드742: 중단·예약·변경일지·인원계획 기록만 있는 현장도 삭제 전파 대상이 아니다.
    recordCount: ['crewLog', 'wasteLog', 'equipmentLog', 'materialReturns', 'vehicleLog', 'optionLog', 'competitorQuotes', 'contactLog', 'photos', 'changeLogs', 'extraLines', 'extraWorks',
      'defectLog', 'diaryLog', 'docLog', 'partnerLog', 'stockLog', 'deliveryLog', 'keyLog', 'complaintLog', 'visitLog', 'referralLog', 'materialSpecLog', 'customChecklist',
      'delayLog', 'accessLog', 'editJournal', 'crew']
      .reduce((sum, k) => sum + liveList(k).length, 0)
      + asList(c?.demolition?.items).filter((x) => !isTombstonedIn(tombMap, 'demolition.items', x)).length
      + asList(c?.design?.details).filter((x) => !isTombstonedIn(tombMap, 'design.details', x)).length
      + (c?.thanksSentDate ? 1 : 0)
      + ((Number(c?.satisfaction?.score) > 0 || c?.satisfaction?.reviewDone || c?.satisfaction?.reviewAskedDate) ? 1 : 0)
      + Object.keys(c?.lineEdits || {}).length + Object.keys(c?.surveyAmounts || {}).length
      + ['safetyChecks', 'finishChecks', 'orderChecks']
        .reduce((sum, k) => sum + Object.values(checksToMap(c?.[k]))
          .filter((x) => x === true || x?.done === true).length, 0)
      + (num(c?.actuals?.costMan) > 0 || num(c?.actuals?.sentMan) > 0 ? 1 : 0)
      + (c?.customPlan?.enabled || ['people', 'days', 'wage', 'material', 'equip', 'waste']
        .some((k) => c?.customPlan?.[k] !== undefined && c?.customPlan?.[k] !== null && String(c.customPlan[k]).trim() !== '' && num(c.customPlan[k]) > 0) ? 1 : 0)
      + (num(c?.negotiation?.finalMan) > 0 || num(c?.negotiation?.proposal) > 0 ? 1 : 0)
      + (num(c?.waste?.actualCost) > 0 ? 1 : 0)
      + (c?.bid && typeof c.bid === 'object' && Object.values(c.bid)
        .some((v) => (typeof v === 'string' && v.trim() !== '') || (typeof v === 'number' && v > 0) || v === true || (Array.isArray(v) && v.length > 0)) ? 1 : 0)
      + (typeof c?.clientPhone === 'string' && c.clientPhone.trim() !== '' ? 1 : 0)
      + (num(c?.dispatch?.dayPay) > 0 ? 1 : 0) + (c?.subsidyApplicant?.bizNo ? 1 : 0)
      + (function countGateTrue(v) {
        if (v === true) return 1;
        if (v && typeof v === 'object') return Object.values(v).reduce((s, x) => s + countGateTrue(x), 0);
        return 0;
      }(gatesToMap(c?.gates))),
    updatedAt: c?.updatedAt || '',
  };
}

function conflictReasons(a, b) {
  const sa = caseMoneySummary(a);
  const sb = caseMoneySummary(b);
  const reasons = [];
  if (sa.paymentsMan !== sb.paymentsMan || sa.paymentCount !== sb.paymentCount) {
    reasons.push({ kind: 'payment', label: `입금 기록이 달라요 (이 폰 ${sa.paymentCount}건 ${sa.paymentsMan}만 · 다른 쪽 ${sb.paymentCount}건 ${sb.paymentsMan}만)` });
  }
  if (sa.agreedCount !== sb.agreedCount || sa.agreedMan !== sb.agreedMan) {
    reasons.push({ kind: 'agreed', label: `합의한 추가작업이 달라요 (이 폰 ${sa.agreedCount}건 · 다른 쪽 ${sb.agreedCount}건)` });
  }
  if (sa.versionCount !== sb.versionCount) {
    reasons.push({ kind: 'version', label: `손님께 보낸 견적 기록이 달라요 (이 폰 ${sa.versionCount}판 · 다른 쪽 ${sb.versionCount}판)` });
  }
  if (sa.actualsMan !== sb.actualsMan) {
    reasons.push({ kind: 'actuals', label: `계약·정산 기록이 달라요 (이 폰 ${sa.actualsMan || '미입력'}만 · 다른 쪽 ${sb.actualsMan || '미입력'}만)` });
  }
  if (sa.calledPrice !== sb.calledPrice) {
    reasons.push({ kind: 'called', label: `손님께 부른 금액이 달라요 (이 폰 ${sa.calledPrice || '미입력'}만 · 다른 쪽 ${sb.calledPrice || '미입력'}만)` });
  }
  // 라운드732: 같은 id 기록의 금액 정정은 어느 쪽을 고르느냐에 따라 조용히
  // 사라졌다 — 정정 자체를 충돌 사유로 보여 주고 고르게 한다.
  const amountOf = (x) => num(x?.amount ?? x?.clientDelta ?? x?.finalPrice ?? x?.wageMan);
  const corrections = [];
  for (const list of ['paymentsLog', 'extraLines', 'changeLogs', 'quoteVersions', 'crewLog']) {
    const otherById = new Map(asList(b?.[list]).filter((x) => trimId(x)).map((x) => [trimId(x), x]));
    for (const x of asList(a?.[list])) {
      const y = trimId(x) ? otherById.get(trimId(x)) : null;
      if (y && amountOf(x) !== amountOf(y)) corrections.push(`${list} 이 폰 ${amountOf(x)}만·다른 쪽 ${amountOf(y)}만`);
    }
  }
  if (corrections.length) {
    reasons.push({ kind: 'correction', label: `같은 기록의 금액이 정정돼 있어요 (${corrections.slice(0, 3).join(', ')}) — 고른 쪽 금액이 남습니다` });
  }
  // 라운드732: 기록 건수 차이는 한쪽에서 지운 것일 수 있다. 합집합으로
  // 되살아날 수 있음을 표시한다 (삭제 표시가 있는 기록은 되살리지 않는다).
  const tombA = new Set(tombstonesOf(a).map((x) => `${x.list}:${x.id}`));
  const tombB = new Set(tombstonesOf(b).map((x) => `${x.list}:${x.id}`));
  const liveCount = (c, list, tombs) => asList(c?.[list])
    .filter((x) => !(recordKeyOf(list, x) && tombs.has(`${list}:${recordKeyOf(list, x)}`))).length;
  const listLabels = { paymentsLog: '입금', extraLines: '추가작업', changeLogs: '변경', crewLog: '인부', wasteLog: '폐기물', contactLog: '연락', defectLog: '하자', diaryLog: '일지', photos: '사진', quoteVersions: '보낸 견적',
    vehicleLog: '차량', equipmentLog: '장비', materialReturns: '반품', competitorQuotes: '경쟁견적', visitLog: '방문', stockLog: '재고', optionLog: '선택', materialSpecLog: '자재사양',
    delayLog: '중단', keyLog: '열쇠', docLog: '서류', complaintLog: '민원', partnerLog: '협력업체', accessLog: '예약', deliveryLog: '납품', referralLog: '소개', customChecklist: '직접체크' };
  const diffLists = Object.keys(listLabels)
    .map((list) => [list, liveCount(a, list, tombB), liveCount(b, list, tombA)])
    .filter(([, x, y]) => x !== y);
  const tombstonedPresent = [...tombA].filter((k) => {
    const [list, id] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)];
    return asList(b?.[list]).some((x) => recordKeyOf(list, x) === id);
  }).length + [...tombB].filter((k) => {
    const [list, id] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)];
    return asList(a?.[list]).some((x) => recordKeyOf(list, x) === id);
  }).length;
  if (tombstonedPresent) {
    reasons.push({ kind: 'recordDeleted', label: `지운 기록 ${tombstonedPresent}건은 합쳐도 되살리지 않습니다` });
  }
  if (diffLists.length) {
    reasons.push({ kind: 'record', label: `기록 건수가 달라요 (${diffLists.slice(0, 6).map(([list, x, y]) => `${listLabels[list]} 이 폰 ${x}건·다른 쪽 ${y}건`).join(', ')}${diffLists.length > 6 ? ` 외 ${diffLists.length - 6}종` : ''}) — 한쪽에서 지운 기록이면 합칠 때 되살아날 수 있어요` });
  }
  if (!reasons.length) reasons.push({ kind: 'content', label: '메모·답사 내용 등 그 밖의 내용이 달라요' });
  return reasons;
}

const hasMoney = (c) => {
  const s = caseMoneySummary(c);
  return s.paymentCount > 0 || s.agreedCount > 0 || s.versionCount > 0 || s.calledPrice > 0 || s.actualsMan > 0 || s.recordCount > 0;
};
const tombstoneIds = (list) => new Set((Array.isArray(list) ? list
  : (list && typeof list === 'object' ? Object.keys(list) : []))
  .map((x) => idOf(typeof x === 'string' || typeof x === 'number' ? x : x?.id))
  .filter(Boolean)); // 라운드742 객체맵 삭제 기록도 읽는다

// deletedHere/deletedThere: 삭제 기록 [{id,at}] — 돈 기록 없는 현장은 삭제가
// 전파되고, 입금·합의·보낸 판이 있으면 지우지 않고 충돌로 올려 확인받는다.

// 같은 id가 한쪽 안에 두 번 있으면(깨진 백업·수동 편집) 돈 기록이 많은 쪽을
// 남긴다 — 둘 다 살리면 입금이 두 번 세어지고, 아무거나 버리면 돈이 사라진다.
// 라운드732: 한쪽만 남기면 다른 복사본에만 있는 입금·합의가 사라졌다.
// 돈 기록이 많은 쪽을 본문으로 두고 기록은 합집합으로 접는다 — 동일 복사본은
// 같은 id 기록끼리 접혀 이중합산되지 않는다.
function dedupeCases(list) {
  const rows = Array.isArray(list) ? list
    : (list && typeof list === 'object' ? asList(list) : []);
  const byId = new Map();
  // 라운드723: ' c1 '처럼 공백 낀 id는 같은 현장이다 — trim해서 맞춘다.
  for (const raw of rows.filter((x) => x && typeof x === 'object' && idOf(x.id))) {
    const id = idOf(raw.id);
    const c = raw.id === id ? raw : { ...raw, id };
    const prev = byId.get(id);
    if (!prev) { byId.set(id, c); continue; }
    const score = (x) => { const m = caseMoneySummary(x); return m.paymentCount * 1000 + m.agreedCount * 100 + m.versionCount * 10 + m.recordCount + (m.calledPrice > 0 ? 1 : 0) + (m.actualsMan > 0 ? 1 : 0); };
    const richerFirst = score(c) > score(prev)
      || (score(c) === score(prev) && String(c.updatedAt || '') > String(prev.updatedAt || ''));
    byId.set(id, richerFirst ? unionAppendOnly(c, prev) : unionAppendOnly(prev, c));
  }
  return [...byId.values()];
}

export function analyzeMerge(currentCases = [], incomingCases = [], { deletedHere = [], deletedThere = [] } = {}) {
  const delHere = tombstoneIds(deletedHere);
  const delThere = tombstoneIds(deletedThere);
  const current = dedupeCases(currentCases);
  const incoming = dedupeCases(incomingCases);
  const inById = new Map(incoming.map((c) => [c.id, c]));
  const curIds = new Set(current.map((c) => c.id));
  const addedAll = incoming.filter((c) => !curIds.has(c.id));
  const added = addedAll.filter((c) => !(delHere.has(c.id) && !hasMoney(c)));
  const suppressedDeleted = addedAll.filter((c) => delHere.has(c.id) && !hasMoney(c));
  const onlyHereAll = current.filter((c) => !inById.has(c.id));
  const onlyHere = onlyHereAll.filter((c) => !(delThere.has(c.id) && !hasMoney(c)));
  const removedByDelete = onlyHereAll.filter((c) => delThere.has(c.id) && !hasMoney(c));
  const conflicts = [];
  let identical = 0;
  for (const cur of current) {
    const inc = inById.get(cur.id);
    if (!inc) continue;
    if (caseFingerprint(cur) === caseFingerprint(inc)) { identical += 1; continue; }
    conflicts.push({
      id: cur.id,
      title: cur.title || inc.title || '현장',
      reasons: conflictReasons(cur, inc),
      current: caseMoneySummary(cur),
      incoming: caseMoneySummary(inc),
    });
  }
  for (const c of addedAll.filter((x) => delHere.has(x.id) && hasMoney(x))) {
    conflicts.push({ id: c.id, title: c.title || '현장', reasons: [{ kind: 'deleted', label: '이 폰에서 지웠던 현장인데 다른 쪽에 입금·합의 기록이 있어요 — 살려 둘지 확인하세요 (합치면 살려 둡니다)' }], current: caseMoneySummary(null), incoming: caseMoneySummary(c) });
  }
  for (const c of onlyHereAll.filter((x) => delThere.has(x.id) && hasMoney(x))) {
    conflicts.push({ id: c.id, title: c.title || '현장', reasons: [{ kind: 'deleted', label: '다른 쪽에서 지웠던 현장인데 이 폰에 입금·합의 기록이 있어요 — 지우지 않고 살려 둡니다' }], current: caseMoneySummary(c), incoming: caseMoneySummary(null) });
  }
  return {
    added: added.map((c) => ({ id: c.id, title: c.title || '현장' })),
    onlyHere: onlyHere.map((c) => ({ id: c.id, title: c.title || '현장' })),
    suppressedDeleted: suppressedDeleted.map((c) => ({ id: c.id, title: c.title || '현장' })),
    removedByDelete: removedByDelete.map((c) => ({ id: c.id, title: c.title || '현장' })),
    identical,
    conflicts,
  };
}

// 라운드107: 보낸 견적판과 사진은 지우는 기록이 아니라 쌓이는 기록이다.
// 충돌에서 어느 쪽을 골라도 다른 쪽에만 있는 보낸 판·사진은 합쳐서 남긴다
// (고른 쪽만 남기면 손님께 보낸 금액 기록이 조용히 사라질 수 있다).
// 입금·합의는 삭제 의도가 있을 수 있어 합치지 않고 선택을 따른다.
function unionAppendOnly(chosen, other) {
  if (!other || chosen === other) return chosen;
  const versionKey = (v) => trimId(v) || `${v?.sentAt || v?.at || ''}|${v?.label || ''}|${v?.finalPrice ?? v?.clientPrice ?? ''}`;
  const photoKey = (ph) => trimId(ph) || `${ph?.name || ''}|${String(ph?.dataUrl || '').length}|${String(ph?.dataUrl || '').slice(-32)}`;
  // 라운드732: id 없는 동일 기록 2건이 키 하나로 붕괴했다 — 건수까지 세는
  // 다중집합 합집합으로 바꾼다(양쪽 건수 중 많은 쪽). 같은 id·다른 내용은
  // 금액 정정일 수 있어, 수정 시각이 더 늦은 쪽이 이긴다(없으면 고른 쪽).
  const union = (a, b, key) => {
    const list = [...asList(a)];
    const chosenIdxByKey = new Map();
    list.forEach((item, i) => {
      const k = key(item);
      if (!chosenIdxByKey.has(k)) chosenIdxByKey.set(k, []);
      chosenIdxByKey.get(k).push(i);
    });
    const seenOther = new Map();
    for (const item of asList(b)) {
      const k = key(item);
      const occurrence = seenOther.get(k) || 0;
      seenOther.set(k, occurrence + 1);
      const idxs = chosenIdxByKey.get(k) || [];
      if (occurrence < idxs.length) {
        const idx = idxs[occurrence];
        if (item && typeof item === 'object' && list[idx] && typeof list[idx] === 'object'
          && recordTs(item) > recordTs(list[idx]) && stable(item) !== stable(list[idx])) {
          list[idx] = item;
        }
        continue;
      }
      list.push(item);
    }
    return list;
  };
  // 라운드732: 보낸 판 줄(lines)이 객체맵으로 오면 줄이 사라졌다 — 배열로 펴 둔다.
  const quoteVersions = union(chosen.quoteVersions, other.quoteVersions, versionKey)
    .map((v) => (v && typeof v === 'object' && v.lines && typeof v.lines === 'object' && !Array.isArray(v.lines)
      ? { ...v, lines: asList(v.lines) } : v));
  const photos = union(chosen.photos, other.photos, photoKey);
  // 라운드155: 손님 연락 기록도 쌓이는 기록이라 어느 쪽을 골라도 합쳐 남긴다.
  const contactLog = union(chosen.contactLog, other.contactLog, (x) => trimId(x) || `${x?.date || ''}|${x?.kind || ''}|${x?.memo || ''}`);
  // 라운드166: 폐기물 반출 기록도 쌓이는 기록이라 합집합으로 남긴다.
  const wasteLog = union(chosen.wasteLog, other.wasteLog, (x) => trimId(x) || `${x?.date || ''}|${x?.vehicle || ''}|${x?.trips || ''}|${x?.costMan || ''}`);
  // 라운드171~175: 운영 기록도 쌓이는 기록이라 합집합으로 남긴다.
  // 완료·지급·반납·계약 표시가 한쪽에만 있으면 그 표시를 살린다.
  // 라운드732: id 없는 동일 기록 건수 보존 + 같은 id 정정은 최신 시각 우선.
  const unionDone = (a, b, flag) => {
    const dateFields = ['doneDate', 'paidDate', 'returnedDate', 'receivedDate', 'usedDate'];
    const mergePair = (x, y) => {
      const baseRow = recordTs(y) > recordTs(x) ? y : x;
      const flagged = x[flag] ? x : (y[flag] ? y : null);
      if (!flagged) return baseRow;
      const out = { ...baseRow, [flag]: true };
      dateFields.forEach((f) => { if (flagged[f]) out[f] = flagged[f]; });
      return out;
    };
    const keyOf = (x) => {
      if (trimId(x)) return trimId(x);
      const rest = { ...x };
      delete rest[flag];
      dateFields.forEach((f) => delete rest[f]);
      return stable(rest);
    };
    const list = asList(a).filter((x) => x && typeof x === 'object');
    const idxByKey = new Map();
    list.forEach((x, i) => {
      const k = keyOf(x);
      if (!idxByKey.has(k)) idxByKey.set(k, []);
      idxByKey.get(k).push(i);
    });
    const seenOther = new Map();
    for (const y of asList(b)) {
      if (!y || typeof y !== 'object') continue;
      const k = keyOf(y);
      const occurrence = seenOther.get(k) || 0;
      seenOther.set(k, occurrence + 1);
      const idxs = idxByKey.get(k) || [];
      if (occurrence < idxs.length) list[idxs[occurrence]] = mergePair(list[idxs[occurrence]], y);
      else list.push(y);
    }
    return list;
  };
  // 라운드164: 하자 기록도 쌓이는 기록 — 합집합으로 남기고, 한쪽에서 처리
  // 표시한 하자는 처리됨으로 합친다 (처리 기록이 사라지면 다시 가야 한다).
  const defectLog = unionDone(chosen.defectLog, other.defectLog, 'done');
  const materialReturns = unionDone(chosen.materialReturns, other.materialReturns, 'done');
  const crewLog = unionDone(chosen.crewLog, other.crewLog, 'paid');
  const equipmentLog = unionDone(chosen.equipmentLog, other.equipmentLog, 'returned');
  const referralLog = unionDone(chosen.referralLog, other.referralLog, 'converted');
  // 라운드176~179: 경쟁 견적·방문 예약·재고·차량 기록도 합집합 (완료·사용 표시 보존)
  const competitorQuotes = unionDone(chosen.competitorQuotes, other.competitorQuotes, 'done');
  const visitLog = unionDone(chosen.visitLog, other.visitLog, 'done');
  const stockLog = unionDone(chosen.stockLog, other.stockLog, 'used');
  const vehicleLog = unionDone(chosen.vehicleLog, other.vehicleLog, 'done');
  // 라운드181~184: 일지·선택 옵션·자재 사양·중단 기록도 합집합 (재개 표시 보존)
  const diaryLog = unionDone(chosen.diaryLog, other.diaryLog, 'done');
  const optionLog = unionDone(chosen.optionLog, other.optionLog, 'done');
  const materialSpecLog = unionDone(chosen.materialSpecLog, other.materialSpecLog, 'done');
  const delayLog = unionDone(chosen.delayLog, other.delayLog, 'resumed');
  // 라운드187~189: 마무리 체크·열쇠·서류 기록도 합집합 (반납 표시 보존)
  const finishChecks = mergeFinishChecks(checksToMap(chosen.finishChecks), checksToMap(other.finishChecks));
  const keyLog = unionDone(chosen.keyLog, other.keyLog, 'returned');
  const docLog = unionDone(chosen.docLog, other.docLog, 'done');
  // 라운드191~195: 민원·협력업체·예약·납품 기록도 합집합 (처리·받음 표시 보존)
  const complaintLog = unionDone(chosen.complaintLog, other.complaintLog, 'done');
  const partnerLog = unionDone(chosen.partnerLog, other.partnerLog, 'done');
  const accessLog = unionDone(chosen.accessLog, other.accessLog, 'done');
  const deliveryLog = unionDone(chosen.deliveryLog, other.deliveryLog, 'received');
  // 라운드563: 입금·합의 추가금·추가작업도 돈 기록이라 합집합으로 남긴다.
  // 예전에는 어느 쪽을 골라도 다른 폰에서 적은 입금이 사라져 잔금을 다시
  // 청구할 수 있었다. 같은 id는 고른 쪽 값이 이긴다(금액 수정 반영).
  let paymentsLog = union(chosen.paymentsLog, other.paymentsLog, (x) => trimId(x) || `${x?.date || ''}|${x?.amount || ''}|${x?.memo || ''}`);
  // 라운드691: 옛 paidAmount(누적값)와 원장이 합쳐지며 입금이 이중합산됐다
  // (100+150=250). 누적값은 더하지 않고, 양쪽 총액 중 큰 쪽에 맞춰 남긴다.
  // 라운드723: 한쪽이 legacy-paid 누적값만 있고 다른 쪽에 상세 원장(60+40)이
  // 있으면 누적값은 그 상세 내역의 합계 스냅샷이다 — 그대로 합치면 200이 된다.
  // 누적 항목을 빼고, 상세 합계가 누적값에 못 미치면 모자란 만큼만 잔여로 남긴다.
  const isLegacy = (x) => trimId(x) === 'legacy-paid' || x?.kind === 'legacy';
  const sideLog = (c) => normalizePaymentLog(asList(c?.paymentsLog));
  const snapshotOnly = (c) => {
    const log = sideLog(c);
    const legacyOnly = log.length > 0 && log.every(isLegacy);
    const paidOnly = log.length === 0 && num(c?.paidAmount) > 0;
    return legacyOnly || paidOnly;
  };
  const hasDetailed = (c) => sideLog(c).some((x) => !isLegacy(x));
  if ((snapshotOnly(chosen) && hasDetailed(other)) || (snapshotOnly(other) && hasDetailed(chosen))) {
    paymentsLog = paymentsLog.filter((x) => !isLegacy(x));
  }
  const unionPaid = normalizePaymentLog(paymentsLog).reduce((sum, x) => sum + x.amount, 0);
  // 라운드732: 삭제 표시된 입금은 잔여 paidAmount로도 되살아나면 안 된다.
  const allTombs = [...tombstonesOf(chosen), ...tombstonesOf(other)];
  const tombMap = tombMapOf(allTombs);
  const isTombstoned = (list, x) => isTombstonedIn(tombMap, list, x);
  const effectivePaid = (c) => paidOf({
    ...c,
    paymentsLog: asList(c?.paymentsLog).filter((x) => !isTombstoned('paymentsLog', x)),
    paidAmount: isTombstoned('paymentsLog', { id: 'legacy-paid' }) ? 0 : c?.paidAmount,
  });
  // 라운드732: 양쪽 다 상세 원장인데 같은 id 금액만 정정된 경우, 큰 쪽 총액에
  // 맞추는 잔여가 정정 차액을 되살렸다. 잔여는 누적값 스냅샷·옛 paidAmount가
  // 있을 때만 채운다.
  const needsResidual = (snapshotOnly(chosen) && hasDetailed(other))
    || (snapshotOnly(other) && hasDetailed(chosen))
    || num(chosen?.paidAmount) > 0 || num(other?.paidAmount) > 0;
  const paidAmount = needsResidual
    ? Math.max(0, Math.round((Math.max(effectivePaid(chosen), effectivePaid(other)) - unionPaid) * 10) / 10)
    : 0;
  const changeLogs = union(chosen.changeLogs, other.changeLogs, (x) => trimId(x) || `${x?.date || ''}|${x?.amount || ''}|${x?.text || x?.memo || ''}`);
  // 라운드723: extraWorks는 문자열 목록이라 객체 키로 합치면 전부 같은 키가 돼
  // 첫 항목만 남았다 — 문자열 자체를 키로 쓴다.
  const worksList = (v) => (v && typeof v === 'object' && !Array.isArray(v)
    && Object.values(v).every((x) => typeof x === 'boolean' || typeof x === 'string') ? scopeList(v) : v);
  const extraWorks = union(worksList(chosen.extraWorks), worksList(other.extraWorks), (x) => (typeof x === 'string' ? `s:${x}` : trimId(x) || `${x?.label || x?.name || ''}|${x?.amount || ''}`));
  // 라운드571: 합의 추가작업 줄(extraLines)도 돈 기록이라 합집합. 인원 계획·
  // 직접 체크·변경 일지도 기록이라 함께 남긴다(범위 설정 subScopes·제외 목록은
  // 설정이라 고른 쪽을 따른다).
  const extraLines = union(chosen.extraLines, other.extraLines, (x) => trimId(x) || `${x?.name || ''}|${x?.amount || ''}`);
  const crew = union(chosen.crew, other.crew, (x) => trimId(x) || `${x?.role || x?.name || ''}|${x?.people || ''}|${x?.days || ''}`);
  const customChecklist = union(chosen.customChecklist, other.customChecklist, (x) => trimId(x) || `${x?.label || x?.text || ''}`);
  const editJournal = union(chosen.editJournal, other.editJournal, (x) => `${x?.at || ''}|${x?.label || ''}`);
  // 라운드661~663: 객체맵 기록(발주 체크·답사 금액·줄수정·증거·게이트)이
  // 합집합 대상이 아니어서 다른 폰에서 체크·수정한 기록이 사라졌다.
  // 라운드732: 맵 기록이 배열형([{id,...}])으로 오면 {...배열}이 숫자 키 맵이 됐다.
  const mapOf = (v) => {
    if (Array.isArray(v)) {
      const out = {};
      v.forEach((x) => {
        if (typeof x === 'string' && x.trim()) out[x.trim()] = true;
        else if (x && typeof x === 'object' && trimId(x)) out[trimId(x)] = x;
      });
      return out;
    }
    return v && typeof v === 'object' ? v : {};
  };
  const unionMap = (a, b) => ({ ...mapOf(b), ...mapOf(a) });
  const chosenOrder = checksToMap(chosen.orderChecks);
  const otherOrder = checksToMap(other.orderChecks);
  const orderChecks = unionMap(chosenOrder, otherOrder);
  Object.keys(orderChecks).forEach((k) => {
    const x = chosenOrder?.[k]; const y = otherOrder?.[k];
    if (x && y && (x.done || y.done)) orderChecks[k] = { ...(x.done ? x : y), done: true, date: (x.done ? x.date : y.date) || x.date || y.date || '' };
  });
  const surveyAmounts = unionMap(chosen.surveyAmounts, other.surveyAmounts);
  const lineEdits = unionMap(chosen.lineEdits, other.lineEdits);
  const chosenEvidence = mapOf(chosen.evidence);
  const otherEvidence = mapOf(other.evidence);
  const evidence = { ...unionMap(chosenEvidence, otherEvidence) };
  Object.keys(evidence).forEach((k) => { evidence[k] = !!(chosenEvidence?.[k] || otherEvidence?.[k]); });
  const chosenGates = gatesToMap(chosen.gates);
  const otherGates = gatesToMap(other.gates);
  const gates = { ...otherGates, ...chosenGates };
  Object.keys(gates).forEach((k) => {
    if (typeof chosenGates?.[k] === 'boolean' || typeof otherGates?.[k] === 'boolean') gates[k] = !!(chosenGates?.[k] || otherGates?.[k]);
  });
  gates.lift = { ...(otherGates?.lift || {}), ...(chosenGates?.lift || {}) };
  Object.keys(gates.lift).forEach((k) => { gates.lift[k] = !!(chosenGates?.lift?.[k] || otherGates?.lift?.[k]); });
  const wpA = chosenGates?.waterproof || {}; const wpB = otherGates?.waterproof || {};
  gates.waterproof = { ...wpB, ...wpA, startedAt: wpA.startedAt || wpB.startedAt || '', belowOk: !!(wpA.belowOk || wpB.belowOk),
    checks: { ...(wpB.checks || {}), ...(wpA.checks || {}) } };
  Object.keys(gates.waterproof.checks).forEach((k) => { gates.waterproof.checks[k] = !!(wpA.checks?.[k] || wpB.checks?.[k]); });
  const thanksSentDate = [chosen.thanksSentDate || '', other.thanksSentDate || ''].sort().pop() || '';
  // 만족도는 점수·후기 표시가 있는 쪽을 살린다 (빈 쪽이 덮으면 안 된다)
  const satOf = (c) => (c?.satisfaction && typeof c.satisfaction === 'object' ? c.satisfaction : {});
  const satScore = (v) => ((typeof v.score === 'number' || typeof v.score === 'string') && Number(v.score) > 0 ? 2 : 0) + (v.reviewDone ? 1 : 0) + (v.reviewAskedDate ? 1 : 0);
  const satisfaction = satScore(satOf(other)) > satScore(satOf(chosen)) ? satOf(other) : satOf(chosen);
  // 라운드167: 안전 점검은 한쪽 체크가 사라지지 않게 합친다.
  const safetyChecks = mergeSafetyChecks(checksToMap(chosen.safetyChecks), checksToMap(other.safetyChecks));
  // 라운드732: 범위 목록 객체맵 변환 + 철거 항목 합집합 + 삭제 표시 전파.
  const subScopes = scopeList(chosen.subScopes);
  const excludedScopes = scopeList(chosen.excludedScopes);
  const excludedWorks = scopeList(chosen.excludedWorks);
  const demoItems = (c) => asList(c?.demolition?.items).map((x) => (typeof x === 'string' ? { id: x } : x));
  const demolition = (chosen.demolition || other.demolition)
    ? { ...(other.demolition || {}), ...(chosen.demolition || {}),
      items: union(demoItems(chosen), demoItems(other), (x) => trimId(x) || `${x?.label || x?.name || ''}`)
        .filter((x) => !isTombstonedIn(tombMapOf(allTombs), 'demolition.items', x)) }
    : chosen.demolition;
  // 라운드742: 디자인 상세 기록도 합집합 + 삭제 표시 적용
  const design = (chosen.design || other.design)
    ? { ...(other.design || {}), ...(chosen.design || {}),
      details: union(chosen.design?.details, other.design?.details, (x) => trimId(x) || `${x?.label || x?.name || ''}`)
        .filter((x) => !isTombstonedIn(tombMapOf(allTombs), 'design.details', x)) }
    : chosen.design;
  const deletedRecords = [...tombMap.values()]; // 라운드742 늦은 삭제 표시가 이긴다
  const live = (list, rows) => rows.filter((x) => !isTombstoned(list, x));
  const result = { ...chosen,
    quoteVersions: live('quoteVersions', quoteVersions), photos: live('photos', photos),
    contactLog: live('contactLog', contactLog), defectLog: live('defectLog', defectLog),
    wasteLog: live('wasteLog', wasteLog), safetyChecks,
    materialReturns: live('materialReturns', materialReturns), crewLog: live('crewLog', crewLog),
    equipmentLog: live('equipmentLog', equipmentLog), referralLog: live('referralLog', referralLog),
    satisfaction, competitorQuotes: live('competitorQuotes', competitorQuotes),
    visitLog: live('visitLog', visitLog), stockLog: live('stockLog', stockLog),
    vehicleLog: live('vehicleLog', vehicleLog), diaryLog: live('diaryLog', diaryLog),
    optionLog: live('optionLog', optionLog), materialSpecLog: live('materialSpecLog', materialSpecLog),
    delayLog: live('delayLog', delayLog), finishChecks, keyLog: live('keyLog', keyLog),
    docLog: live('docLog', docLog), complaintLog: live('complaintLog', complaintLog),
    partnerLog: live('partnerLog', partnerLog), accessLog: live('accessLog', accessLog),
    deliveryLog: live('deliveryLog', deliveryLog), thanksSentDate,
    paymentsLog: live('paymentsLog', paymentsLog), paidAmount,
    changeLogs: live('changeLogs', changeLogs), extraWorks: live('extraWorks', extraWorks),
    extraLines: live('extraLines', extraLines), crew: live('crew', crew),
    customChecklist: live('customChecklist', customChecklist), editJournal: live('editJournal', editJournal),
    orderChecks, surveyAmounts, lineEdits, evidence, gates,
    subScopes, excludedScopes, excludedWorks, demolition, ...(design !== undefined ? { design } : {}),
    ...(deletedRecords.length ? { deletedRecords } : {}),
  };
  // 합쳐도 고른 쪽과 똑같으면 원본을 그대로 돌려준다 (불필요한 변경 표시 방지).
  // 라운드732: 길이만 비교하면 같은 id 금액 정정·삭제 표시·형태 변환을 놓쳐
  // 내용까지 비교한다.
  const mergedKeys = Object.keys(result).filter((k) => k !== 'updatedAt');
  const sameAsChosen = mergedKeys.every((k) => stable(result[k]) === stable(chosen[k]))
    && Object.keys(chosen).every((k) => k === 'updatedAt' || k in result);
  return sameAsChosen ? chosen : result;
}

// choices: { [caseId]: 'current' | 'incoming' } — 안 고른 충돌은 이 폰 유지.
// 결과 순서: 이 폰 순서 유지 + 새로 온 현장 뒤에 붙임. 어느 쪽 현장도 지우지 않는다.
export function applyMerge(currentCases = [], incomingCases = [], choices = {}, { deletedHere = [], deletedThere = [] } = {}) {
  const delHere = tombstoneIds(deletedHere);
  const delThere = tombstoneIds(deletedThere);
  const current = dedupeCases(currentCases);
  const incoming = dedupeCases(incomingCases);
  const inById = new Map(incoming.map((c) => [c.id, c]));
  const curIds = new Set(current.map((c) => c.id));
  const merged = current.filter((cur) => !(!inById.has(cur.id) && delThere.has(cur.id) && !hasMoney(cur))).map((cur) => {
    const inc = inById.get(cur.id);
    if (!inc) return purgeTombstoned(cur);
    if (caseFingerprint(cur) === caseFingerprint(inc)) return purgeTombstoned(cur);
    return choices?.[cur.id] === 'incoming' ? unionAppendOnly(inc, cur) : unionAppendOnly(cur, inc);
  });
  for (const inc of incoming) {
    if (curIds.has(inc.id)) continue;
    if (delHere.has(inc.id) && !hasMoney(inc)) continue; // 지운 현장 되살리지 않기
    merged.push(purgeTombstoned(inc));
  }
  return merged;
}

export function mergeSummaryText(analysis) {
  const parts = [];
  if (analysis.added.length) parts.push(`새로 오는 현장 ${analysis.added.length}건은 더합니다`);
  if (analysis.onlyHere.length) parts.push(`이 폰에만 있는 현장 ${analysis.onlyHere.length}건은 지우지 않고 그대로 둡니다`);
  if (analysis.identical) parts.push(`똑같은 현장 ${analysis.identical}건은 그대로입니다`);
  if (analysis.suppressedDeleted?.length) parts.push(`지웠던 현장 ${analysis.suppressedDeleted.length}건은 되살리지 않습니다`);
  if (analysis.removedByDelete?.length) parts.push(`다른 쪽에서 지운 현장 ${analysis.removedByDelete.length}건은 여기서도 지웁니다 (입금·합의 기록 없는 것만)`);
  if (analysis.conflicts.length) parts.push(`양쪽에서 다르게 바뀐 현장 ${analysis.conflicts.length}건은 아래에서 골라 주세요`);
  return parts.join('. ') + (parts.length ? '.' : '두 장부가 똑같아요.');
}
