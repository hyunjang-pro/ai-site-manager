// 두 폰/두 화면 병합 (라운드76) — 서버 없이 현장 단위로 합친다.
// 원칙: 조용한 덮어쓰기 금지. 한쪽에만 있는 현장은 지우지 않고 살린다
// (삭제인지 아직 안 옮겨온 것인지 서버 없이는 알 수 없다 — 삭제는 돈 사고).
// 같은 현장이 양쪽에서 다르게 바뀌었으면 입금·합의·보낸 버전·부른 금액을
// 먼저 보여 주고 사람이 고른다. 기본값은 이 폰(현재 화면) 유지.

import { mergeSafetyChecks } from './safetyCheck.js';
import { mergeFinishChecks } from './closingRecords.js';
import { paidOf, normalizePaymentLog, storedManwonOf } from './payments.js';

// 사진 본문(dataUrl)은 수백 KB라 지문에 그대로 넣으면 병합 비교가 무겁다.
// 길이+전체 해시(FNV-1a)로 대신한다 — 본문이 다르면 지문도 달라진다.
const hashText = (t) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i += 1) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return `${t.length}:${(h >>> 0).toString(36)}`;
};
const stable = (v) => {
  if (typeof v === 'string' && v.length > 512) return JSON.stringify(`#${hashText(v)}`);
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`;
  }
  return JSON.stringify(v ?? null);
};

// updatedAt만 다른 건 충돌이 아니다 (열어 보기만 해도 날짜가 바뀐다)
export function caseFingerprint(c) {
  if (!c || typeof c !== 'object') return '';
  const { updatedAt, ...rest } = c;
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
const asList = (v) => {
  if (Array.isArray(v)) return v;
  if (v && typeof v === 'object') {
    return Object.entries(v).map(([k, x]) => (x && typeof x === 'object' && !Array.isArray(x)
      ? { ...x, id: typeof x.id === 'string' && x.id.trim() ? x.id.trim() : k.trim() } : x));
  }
  return [];
};
const listLen = (v) => asList(v).length;
const trimId = (x) => (typeof x?.id === 'string' && x.id.trim() ? x.id.trim() : '');

export function caseMoneySummary(c) {
  // 라운드84: 깨진 입금(음수·NaN)은 세지 않고, 옛 paidAmount만 있는 현장도
  // 돈 있는 현장으로 본다 — 안 그러면 삭제 전파로 입금 기록이 사라진다.
  const payments = paidOf(c);
  const agreedLines = (Array.isArray(c?.extraLines) ? c.extraLines : []).filter((x) => x?.agreed === true);
  // 라운드99: 시공 중 합의한 추가금(changeLogs)과 계약·정산 실측도 돈 기록이다.
  // 빼먹으면 그 기록만 있는 현장이 삭제 전파로 조용히 사라진다.
  const agreedChanges = (Array.isArray(c?.changeLogs) ? c.changeLogs : []).filter((x) => x?.agreed === true);
  const actualsMan = Math.max(num(c?.actuals?.contractMan), num(c?.actuals?.settledMan), 0);
  return {
    paymentsMan: payments,
    paymentCount: normalizePaymentLog(c?.paymentsLog).length + (paidOf(c) > normalizePaymentLog(c?.paymentsLog).reduce((sum, p) => sum + p.amount, 0) ? 1 : 0),
    agreedCount: agreedLines.length + agreedChanges.length,
    agreedMan: agreedLines.reduce((s, x) => s + num(x.clientDelta ?? x.amount), 0)
      + agreedChanges.reduce((s, x) => s + (x.type === 'decrease' ? -1 : 1) * Math.abs(num(x.amount)), 0),
    actualsMan,
    versionCount: Array.isArray(c?.quoteVersions) ? c.quoteVersions.length : 0,
    calledPrice: num(c?.calledPrice) || num(c?.customClientPrice) || 0,
    photoCount: Array.isArray(c?.photos) ? c.photos.length : 0,
    // 라운드691: 인건비 지급·폐기물 비용·미합의 추가금·줄수정·답사 금액·사진·
    // 연락 기록만 있는 현장이 돈 기록 없음으로 판정돼 삭제 전파로 사라졌다.
    // 라운드723: 하자·일지·서류·협력업체·재고·납품·열쇠·민원·방문·소개·자재사양·
    // 직접체크 기록과 안전·마무리·발주 체크, 게이트, 입찰, 협상 제안가, 폐기물
    // 실비, 직접계획, 손님 전화만 있는 현장도 삭제 전파 대상이 아니다(충돌로).
    recordCount: ['crewLog', 'wasteLog', 'equipmentLog', 'materialReturns', 'vehicleLog', 'optionLog', 'competitorQuotes', 'contactLog', 'photos', 'changeLogs', 'extraLines', 'extraWorks',
      'defectLog', 'diaryLog', 'docLog', 'partnerLog', 'stockLog', 'deliveryLog', 'keyLog', 'complaintLog', 'visitLog', 'referralLog', 'materialSpecLog', 'customChecklist']
      .reduce((sum, k) => sum + listLen(c?.[k]), 0)
      + Object.keys(c?.lineEdits || {}).length + Object.keys(c?.surveyAmounts || {}).length
      + ['safetyChecks', 'finishChecks', 'orderChecks']
        .reduce((sum, k) => sum + asList(c?.[k]).filter((x) => x === true || x?.done === true).length, 0)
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
      }(c?.gates)),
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
  if (!reasons.length) reasons.push({ kind: 'content', label: '메모·답사 내용 등 그 밖의 내용이 달라요' });
  return reasons;
}

const hasMoney = (c) => {
  const s = caseMoneySummary(c);
  return s.paymentCount > 0 || s.agreedCount > 0 || s.versionCount > 0 || s.calledPrice > 0 || s.actualsMan > 0 || s.recordCount > 0;
};
const tombstoneIds = (list) => new Set((Array.isArray(list) ? list : [])
  .map((x) => { const id = typeof x === 'string' ? x : x?.id; return typeof id === 'string' ? id.trim() : id; })
  .filter(Boolean));

// deletedHere/deletedThere: 삭제 기록 [{id,at}] — 돈 기록 없는 현장은 삭제가
// 전파되고, 입금·합의·보낸 판이 있으면 지우지 않고 충돌로 올려 확인받는다.

// 같은 id가 한쪽 안에 두 번 있으면(깨진 백업·수동 편집) 돈 기록이 많은 쪽을
// 남긴다 — 둘 다 살리면 입금이 두 번 세어지고, 아무거나 버리면 돈이 사라진다.
function dedupeCases(list) {
  const byId = new Map();
  // 라운드723: ' c1 '처럼 공백 낀 id는 같은 현장이다 — trim해서 맞춘다.
  for (const raw of (Array.isArray(list) ? list : []).filter((x) => x?.id)) {
    const c = typeof raw.id === 'string' && raw.id.trim() !== raw.id ? { ...raw, id: raw.id.trim() } : raw;
    if (!c.id) continue;
    const prev = byId.get(c.id);
    if (!prev) { byId.set(c.id, c); continue; }
    const score = (x) => { const m = caseMoneySummary(x); return m.paymentCount * 1000 + m.agreedCount * 100 + m.versionCount * 10 + (m.calledPrice > 0 ? 1 : 0) + (m.actualsMan > 0 ? 1 : 0); };
    if (score(c) > score(prev) || (score(c) === score(prev) && String(c.updatedAt || '') > String(prev.updatedAt || ''))) byId.set(c.id, c);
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
  const versionKey = (v) => v?.id || `${v?.sentAt || v?.at || ''}|${v?.label || ''}|${v?.finalPrice ?? v?.clientPrice ?? ''}`;
  const photoKey = (ph) => ph?.id || `${ph?.name || ''}|${String(ph?.dataUrl || '').length}|${String(ph?.dataUrl || '').slice(-32)}`;
  const union = (a, b, key) => {
    const list = [...asList(a)];
    const seen = new Set(list.map(key));
    for (const item of asList(b)) {
      if (!seen.has(key(item))) { list.push(item); seen.add(key(item)); }
    }
    return list;
  };
  const quoteVersions = union(chosen.quoteVersions, other.quoteVersions, versionKey);
  const photos = union(chosen.photos, other.photos, photoKey);
  // 라운드155: 손님 연락 기록도 쌓이는 기록이라 어느 쪽을 골라도 합쳐 남긴다.
  const contactLog = union(chosen.contactLog, other.contactLog, (x) => trimId(x) || `${x?.date || ''}|${x?.kind || ''}|${x?.memo || ''}`);
  // 라운드164: 하자 기록도 쌓이는 기록 — 합집합으로 남기고, 한쪽에서 처리
  // 표시한 하자는 처리됨으로 합친다 (처리 기록이 사라지면 다시 가야 한다).
  const defectById = new Map();
  [...asList(other.defectLog), ...asList(chosen.defectLog)]
    .forEach((x) => {
      if (!x || typeof x !== 'object') return;
      const k = trimId(x) || `${x.date || ''}|${x.text || ''}`;
      const prev = defectById.get(k);
      defectById.set(k, prev && prev.done && !x.done ? { ...x, done: true, doneDate: prev.doneDate || '' } : x);
    });
  const defectLog = [...defectById.values()];
  // 라운드166: 폐기물 반출 기록도 쌓이는 기록이라 합집합으로 남긴다.
  const wasteLog = union(chosen.wasteLog, other.wasteLog, (x) => trimId(x) || `${x?.date || ''}|${x?.vehicle || ''}|${x?.trips || ''}|${x?.costMan || ''}`);
  // 라운드171~175: 운영 기록도 쌓이는 기록이라 합집합으로 남긴다.
  // 완료·지급·반납·계약 표시가 한쪽에만 있으면 그 표시를 살린다.
  const unionDone = (a, b, flag) => {
    const byId = new Map();
    [...asList(b), ...asList(a)].forEach((x) => {
      if (!x || typeof x !== 'object') return;
      const k = trimId(x) || JSON.stringify(x);
      const prev = byId.get(k);
      byId.set(k, prev && prev[flag] && !x[flag] ? { ...x, [flag]: true } : x);
    });
    return [...byId.values()];
  };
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
  const finishChecks = mergeFinishChecks(chosen.finishChecks, other.finishChecks);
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
  const paidAmount = Math.max(0, Math.round((Math.max(paidOf(chosen), paidOf(other)) - unionPaid) * 10) / 10);
  const changeLogs = union(chosen.changeLogs, other.changeLogs, (x) => trimId(x) || `${x?.date || ''}|${x?.amount || ''}|${x?.text || x?.memo || ''}`);
  // 라운드723: extraWorks는 문자열 목록이라 객체 키로 합치면 전부 같은 키가 돼
  // 첫 항목만 남았다 — 문자열 자체를 키로 쓴다.
  const extraWorks = union(chosen.extraWorks, other.extraWorks, (x) => (typeof x === 'string' ? `s:${x}` : trimId(x) || `${x?.label || x?.name || ''}|${x?.amount || ''}`));
  // 라운드571: 합의 추가작업 줄(extraLines)도 돈 기록이라 합집합. 인원 계획·
  // 직접 체크·변경 일지도 기록이라 함께 남긴다(범위 설정 subScopes·제외 목록은
  // 설정이라 고른 쪽을 따른다).
  const extraLines = union(chosen.extraLines, other.extraLines, (x) => trimId(x) || `${x?.name || ''}|${x?.amount || ''}`);
  const crew = union(chosen.crew, other.crew, (x) => trimId(x) || `${x?.role || x?.name || ''}|${x?.people || ''}|${x?.days || ''}`);
  const customChecklist = union(chosen.customChecklist, other.customChecklist, (x) => trimId(x) || `${x?.label || x?.text || ''}`);
  const editJournal = union(chosen.editJournal, other.editJournal, (x) => `${x?.at || ''}|${x?.label || ''}`);
  // 라운드661~663: 객체맵 기록(발주 체크·답사 금액·줄수정·증거·게이트)이
  // 합집합 대상이 아니어서 다른 폰에서 체크·수정한 기록이 사라졌다.
  const unionMap = (a, b) => ({ ...(b && typeof b === 'object' ? b : {}), ...(a && typeof a === 'object' ? a : {}) });
  const orderChecks = unionMap(chosen.orderChecks, other.orderChecks);
  Object.keys(orderChecks).forEach((k) => {
    const x = chosen.orderChecks?.[k]; const y = other.orderChecks?.[k];
    if (x && y && (x.done || y.done)) orderChecks[k] = { ...(x.done ? x : y), done: true, date: (x.done ? x.date : y.date) || x.date || y.date || '' };
  });
  const surveyAmounts = unionMap(chosen.surveyAmounts, other.surveyAmounts);
  const lineEdits = unionMap(chosen.lineEdits, other.lineEdits);
  const evidence = { ...unionMap(chosen.evidence, other.evidence) };
  Object.keys(evidence).forEach((k) => { evidence[k] = !!(chosen.evidence?.[k] || other.evidence?.[k]); });
  const gates = { ...(other.gates || {}), ...(chosen.gates || {}) };
  Object.keys(gates).forEach((k) => {
    if (typeof chosen.gates?.[k] === 'boolean' || typeof other.gates?.[k] === 'boolean') gates[k] = !!(chosen.gates?.[k] || other.gates?.[k]);
  });
  gates.lift = { ...(other.gates?.lift || {}), ...(chosen.gates?.lift || {}) };
  Object.keys(gates.lift).forEach((k) => { gates.lift[k] = !!(chosen.gates?.lift?.[k] || other.gates?.lift?.[k]); });
  const wpA = chosen.gates?.waterproof || {}; const wpB = other.gates?.waterproof || {};
  gates.waterproof = { ...wpB, ...wpA, startedAt: wpA.startedAt || wpB.startedAt || '', belowOk: !!(wpA.belowOk || wpB.belowOk),
    checks: { ...(wpB.checks || {}), ...(wpA.checks || {}) } };
  Object.keys(gates.waterproof.checks).forEach((k) => { gates.waterproof.checks[k] = !!(wpA.checks?.[k] || wpB.checks?.[k]); });
  const thanksSentDate = [chosen.thanksSentDate || '', other.thanksSentDate || ''].sort().pop() || '';
  // 만족도는 점수·후기 표시가 있는 쪽을 살린다 (빈 쪽이 덮으면 안 된다)
  const satOf = (c) => (c?.satisfaction && typeof c.satisfaction === 'object' ? c.satisfaction : {});
  const satScore = (v) => (Number(v.score) > 0 ? 2 : 0) + (v.reviewDone ? 1 : 0) + (v.reviewAskedDate ? 1 : 0);
  const satisfaction = satScore(satOf(other)) > satScore(satOf(chosen)) ? satOf(other) : satOf(chosen);
  // 라운드167: 안전 점검은 한쪽 체크가 사라지지 않게 합친다.
  const safetyChecks = mergeSafetyChecks(chosen.safetyChecks, other.safetyChecks);
  const flagSame = (list, orig, flag) => list.length === (orig?.length || 0) && list.every((x, i) => !!x[flag] === !!orig?.[i]?.[flag]);
  if (quoteVersions.length === (chosen.quoteVersions?.length || 0)
    && photos.length === (chosen.photos?.length || 0)
    && contactLog.length === (chosen.contactLog?.length || 0)
    && defectLog.length === (chosen.defectLog?.length || 0)
    && defectLog.every((x, i) => x.done === chosen.defectLog?.[i]?.done)
    && wasteLog.length === (chosen.wasteLog?.length || 0)
    && flagSame(materialReturns, chosen.materialReturns, 'done')
    && flagSame(crewLog, chosen.crewLog, 'paid')
    && flagSame(equipmentLog, chosen.equipmentLog, 'returned')
    && flagSame(referralLog, chosen.referralLog, 'converted')
    && flagSame(competitorQuotes, chosen.competitorQuotes, 'done')
    && flagSame(visitLog, chosen.visitLog, 'done')
    && flagSame(stockLog, chosen.stockLog, 'used')
    && flagSame(vehicleLog, chosen.vehicleLog, 'done')
    && flagSame(diaryLog, chosen.diaryLog, 'done')
    && flagSame(optionLog, chosen.optionLog, 'done')
    && flagSame(materialSpecLog, chosen.materialSpecLog, 'done')
    && flagSame(delayLog, chosen.delayLog, 'resumed')
    && flagSame(keyLog, chosen.keyLog, 'returned')
    && flagSame(docLog, chosen.docLog, 'done')
    && flagSame(complaintLog, chosen.complaintLog, 'done')
    && flagSame(partnerLog, chosen.partnerLog, 'done')
    && flagSame(accessLog, chosen.accessLog, 'done')
    && flagSame(deliveryLog, chosen.deliveryLog, 'received')
    && paymentsLog.length === (chosen.paymentsLog?.length || 0)
    && paidAmount === (Number(chosen.paidAmount) || 0)
    && changeLogs.length === (chosen.changeLogs?.length || 0)
    && extraWorks.length === (chosen.extraWorks?.length || 0)
    && extraLines.length === (chosen.extraLines?.length || 0)
    && crew.length === (chosen.crew?.length || 0)
    && customChecklist.length === (chosen.customChecklist?.length || 0)
    && editJournal.length === (chosen.editJournal?.length || 0)
    && thanksSentDate === (chosen.thanksSentDate || '')
    && Object.keys(finishChecks).length === Object.keys(chosen.finishChecks || {}).length
    && satisfaction === satOf(chosen)
    && Object.keys(safetyChecks).length === Object.keys(chosen.safetyChecks || {}).length
    && Object.keys(orderChecks).length === Object.keys(chosen.orderChecks || {}).length
    && Object.keys(surveyAmounts).length === Object.keys(chosen.surveyAmounts || {}).length
    && Object.keys(lineEdits).length === Object.keys(chosen.lineEdits || {}).length
    && Object.keys(evidence).every((k) => evidence[k] === !!chosen.evidence?.[k])
    && Object.keys(gates).every((k) => typeof gates[k] !== 'boolean' || gates[k] === !!chosen.gates?.[k])) return chosen;
  return { ...chosen, quoteVersions, photos, contactLog, defectLog, wasteLog, safetyChecks, materialReturns, crewLog, equipmentLog, referralLog, satisfaction, competitorQuotes, visitLog, stockLog, vehicleLog, diaryLog, optionLog, materialSpecLog, delayLog, finishChecks, keyLog, docLog, complaintLog, partnerLog, accessLog, deliveryLog, thanksSentDate, paymentsLog, paidAmount, changeLogs, extraWorks, extraLines, crew, customChecklist, editJournal, orderChecks, surveyAmounts, lineEdits, evidence, gates };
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
    if (!inc) return cur;
    if (caseFingerprint(cur) === caseFingerprint(inc)) return cur;
    return choices?.[cur.id] === 'incoming' ? unionAppendOnly(inc, cur) : unionAppendOnly(cur, inc);
  });
  for (const inc of incoming) {
    if (curIds.has(inc.id)) continue;
    if (delHere.has(inc.id) && !hasMoney(inc)) continue; // 지운 현장 되살리지 않기
    merged.push(inc);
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
