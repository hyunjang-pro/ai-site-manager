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
import { TRADES } from './constants.js';
import { DEFAULT_RATES } from './rates.js'; // 라운드832 기본 단가표 스냅샷 판정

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
  // 라운드762: NFD/NFC 표기만 다른 같은 글이 가짜 충돌이 됐고, BigInt는
  // 지문 계산을 throw시켰으며 NaN/Infinity가 null과 같은 지문이었다.
  if (typeof v === 'string') {
    const t = v.normalize('NFC');
    return t.length > 512 ? JSON.stringify(`#${hashText(t)}`) : JSON.stringify(t);
  }
  if (typeof v === 'bigint') return JSON.stringify(`#bigint:${v}`);
  if (typeof v === 'number' && !Number.isFinite(v)) return JSON.stringify(`#${v}`);
  if (Object.is(v, -0)) return '"#-0"';
  if (v instanceof Date) return JSON.stringify(Number.isNaN(v.getTime()) ? '#date:invalid' : v.toISOString());
  if (v && typeof v === 'object') {
    if (depth > 60) return '"#deep"';
    if (path.has(v)) return '"#cycle"';
    path.add(v);
    const out = Array.isArray(v)
      ? `[${v.map((x) => stable(x, depth + 1, path)).join(',')}]`
      : `{${Object.keys(v).filter((k) => v[k] !== undefined && typeof v[k] !== 'function' && typeof v[k] !== 'symbol').sort().map((k) => `${JSON.stringify(k.normalize('NFC'))}:${stable(v[k], depth + 1, path)}`).join(',')}}`;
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
  for (const k of Object.keys(rest)) {
    if ((isTombstoneContainerKey(k) || k === 'truncatedRecords')
      && Array.isArray(rest[k]) && !rest[k].length) delete rest[k];
  }
  // 라운드802: 기록 순서만 다른 같은 장부가 충돌로 떴다 — 기록 목록은
  // 내용 기준으로 정렬해 지문을 낸다 (건수·내용 차이는 그대로 잡힌다).
  const sortRows = (rows) => (Array.isArray(rows) && rows.length > 1
    ? [...rows].sort((a, b) => stable(a).localeCompare(stable(b))) : rows);
  for (const k of [...RECORD_LISTS, 'deletedRecords', 'recordTombstones', 'truncatedRecords']) {
    if (k.includes('.')) continue;
    if (Array.isArray(rest[k])) rest[k] = sortRows(rest[k]);
  }
  if (rest.demolition && typeof rest.demolition === 'object' && Array.isArray(rest.demolition.items)) {
    rest.demolition = { ...rest.demolition, items: sortRows(rest.demolition.items) };
  }
  if (rest.design && typeof rest.design === 'object' && Array.isArray(rest.design.details)) {
    rest.design = { ...rest.design, details: sortRows(rest.design.details) };
  }
  // 라운드812: 선택·제외 범위 순서만 다른 같은 장부가 충돌로 떴다.
  for (const k of ['subScopes', 'excludedScopes', 'excludedWorks', 'excludedItems']) {
    if (Array.isArray(rest[k])) rest[k] = sortRows(rest[k]);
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
// 라운드762: 같은 id가 NFD·전각·제로폭 문자 표기로 갈라져 같은 현장이
// 둘로 병합되고 삭제 표시가 닿지 않았다. id는 NFKC+제로폭 제거로 맞추고,
// 길이 상한(300)에서는 복사본 접미사(-2)를 잘라내지 않는다.
export const canonId = (v) => {
  const raw = typeof v === 'string' ? v
    : (typeof v === 'number' && Number.isFinite(v) ? String(v) : '');
  const t = raw.normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  const chars = [...t];
  if (chars.length <= 300) return t;
  const suffix = t.match(/-(\d{1,6})$/);
  return suffix ? chars.slice(0, 300 - suffix[0].length).join('') + suffix[0] : chars.slice(0, 300).join('');
};
const canonText = (v) => (typeof v === 'string'
  // 라운드902: 메모 띄어쓰기만 다른 같은 입금이 내용키로 갈라져 이중합산됐다.
  ? v.normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\s+/g, ' ').trim() : '');
// 라운드902: 날짜 표기(2026.12.01·2026/12/1)만 다른 같은 기록도 내용키가 같아야 한다.
const canonDateKey = (v) => normalizeISODate(typeof v === 'string' ? v.trim() : v)
  || (typeof v === 'string' ? v.trim() : '');
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const idOf = (v) => canonId(v);
// 라운드792: 기록 한 건이 객체 하나로 온 모양({id:'p1',amount:100})을
// 객체맵으로 펴면 값('p1'·100)만 남아 돈 기록이 사라졌다. 기록 칸을
// 가진 객체는 한 건으로 본다.
const RECORD_FIELDS = ['amount', 'clientDelta', 'finalPrice', 'clientPrice', 'date',
  'memo', 'name', 'label', 'text', 'work', 'role', 'item', 'vehicle', 'dataUrl',
  'wageMan', 'amountMan', 'costMan', 'kind', 'agreed', 'done', 'paid'];
export const isSingleRecord = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
  && RECORD_FIELDS.some((f) => f in v && (typeof v[f] !== 'object' || v[f] === null));
const asList = (v, depth = 0) => {
  if (depth > 5) return [];
  // 라운드902: 겹친 배열([[입금]])·감싼 객체({items:[입금]}·{rows:[...]})로
  // 온 기록이 통째로 사라졌다 — 어느 모양이든 행 목록으로 편다.
  if (Array.isArray(v)) return v.flatMap((x) => (Array.isArray(x) ? asList(x, depth + 1) : [x]));
  if (isSingleRecord(v)) return [v];
  if (v && typeof v === 'object') {
    for (const k of ['items', 'rows', 'list', 'records', 'entries', 'data']) {
      if (Array.isArray(v[k]) || (v[k] && typeof v[k] === 'object' && !isSingleRecord(v))) {
        const inner = asList(v[k], depth + 1);
        if (inner.length) return inner;
      }
    }
    return Object.entries(v).flatMap(([k, x]) => {
      if (Array.isArray(x)) return asList(x, depth + 1)
        .map((row) => (row && typeof row === 'object' && !Array.isArray(row)
          ? { ...row, id: idOf(row.id) || canonId(k) } : row));
      return [x && typeof x === 'object' ? { ...x, id: idOf(x.id) || canonId(k) } : x];
    });
  }
  return [];
};
export const asRecordList = asList;
const trimId = (x) => idOf(x?.id);

// 라운드732: 범위 목록이 객체맵({wallpaper:true})으로 오면 통째로 사라졌다.
const scopeList = (v) => {
  if (Array.isArray(v)) {
    return [...new Set(v.map((x) => (typeof x === 'string' ? canonText(x)
      : (x && typeof x === 'object' && x.on !== false && x.done !== false ? idOf(x.id) || canonText(x.name) : ''))).filter(Boolean))];
  }
  if (v && typeof v === 'object') {
    return [...new Set(Object.entries(v).flatMap(([k, x]) => {
      if (typeof x === 'string' && canonText(x)) return [canonText(x)];
      if (x === true || (x && typeof x === 'object' && x.on !== false && x.done !== false)) return [canonText(k)];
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
      if (typeof x === 'string' && canonText(x) && !DANGEROUS_KEYS.has(canonText(x))) out[canonText(x)] = { done: true, date: '' };
      else if (x && typeof x === 'object') {
        const id = idOf(x.id);
        // 라운드782: 배열형 명시 해제({id,done:false})를 버리면 다른 쪽 체크가
        // 되살아났다 — 해제 항목도 맵에 남겨 고른 쪽 해제를 존중한다.
        if (id && !DANGEROUS_KEYS.has(id)) {
          out[id] = x.done === false || x.done === 'false'
            ? { done: false, date: '' }
            : { done: true, date: typeof x.date === 'string' ? x.date : '' };
        } else Object.entries(x).forEach(([k, val]) => {
          const key = canonText(k);
          if (!key || DANGEROUS_KEYS.has(key)) return; // 라운드762 __proto__ 체크가 프로토타입을 바꿨다
          if (val === true) out[key] = { done: true, date: '' };
          else if (val === false || val === 'false') out[key] = { done: false, date: '' };
          else if (val && typeof val === 'object' && val.done === true) out[key] = { done: true, date: val.date || '' };
          else if (val && typeof val === 'object' && val.done === false) out[key] = { done: false, date: '' };
        });
      }
    }
    return out;
  }
  if (!v || typeof v !== 'object') return {};
  return Object.fromEntries(Object.entries(v)
    .filter(([k]) => !DANGEROUS_KEYS.has(canonText(k)))
    .map(([k, val]) => [canonText(k), val]));
};

// 라운드782: 증거 값 형태({done:false}·'false'·0)를 참으로 오독해 해제가
// 되살아났다 — 명시 참 형태만 증거 있음으로 본다.
const evidenceOn = (v) => v === true || v === 1 || v === 'true'
  || !!(v && typeof v === 'object' && v.done === true);
const mapOfEvidence = (v) => {
  const map = Array.isArray(v)
    ? Object.fromEntries(v.flatMap((x) => {
      if (typeof x === 'string' && canonText(x)) return [[canonText(x), true]];
      const id = idOf(x?.id);
      return id ? [[id, evidenceOn(x?.value ?? x)]] : [];
    }))
    : (v && typeof v === 'object' ? v : {});
  return Object.fromEntries(Object.entries(map)
    .filter(([k]) => canonText(k) && !DANGEROUS_KEYS.has(canonText(k)))
    .map(([k, val]) => [canonText(k), evidenceOn(val)]));
};

// 라운드732: 게이트가 배열형(['deposit']·[{id:'deposit',done:true}]·
// [{lift:['notice']}])으로 오면 {...배열}이 {0:'deposit'}가 돼 게이트가 풀렸다.
const gatesToMap = (v) => {
  if (Array.isArray(v)) {
    const out = {};
    for (const x of v) {
      if (typeof x === 'string' && canonText(x) && !DANGEROUS_KEYS.has(canonText(x))) out[canonText(x)] = true;
      else if (x && typeof x === 'object') {
        const id = idOf(x.id);
        if (id && !DANGEROUS_KEYS.has(id)) out[id] = x.done !== false && x.value !== false;
        else Object.entries(x).forEach(([k, val]) => { const key = canonText(k); if (key && !DANGEROUS_KEYS.has(key)) out[key] = val; });
      }
    }
    return gatesToMap(out);
  }
  if (!v || typeof v !== 'object') return {};
  const out = Object.fromEntries(Object.entries(v)
    .filter(([k]) => !DANGEROUS_KEYS.has(canonText(k)))
    .map(([k, val]) => [canonText(k), val]));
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
// 라운드812: 삭제 표시 목록명 변형(paymentLog 단수형·입금 같은 한국어 표지)이
// 정확 일치에서 버려져 지운 입금이 되살아났다 — 별칭을 표준 목록명으로 맞춘다.
const RECORD_LIST_ALIASES = (() => {
  const map = new Map();
  const norm = (v) => String(v || '').normalize('NFKC').toLowerCase().replace(/[\s._-]/g, '');
  for (const list of RECORD_LISTS) {
    map.set(norm(list), list);
    if (list.endsWith('s')) map.set(norm(list.slice(0, -1)), list);
  }
  const korean = { 입금: 'paymentsLog', 입금기록: 'paymentsLog', 추가작업: 'extraLines',
    추가줄: 'extraLines', 추가작업목록: 'extraWorks', 변경: 'changeLogs', 변경기록: 'changeLogs',
    사진: 'photos', 보낸견적: 'quoteVersions', 견적판: 'quoteVersions', 연락: 'contactLog',
    하자: 'defectLog', 폐기물: 'wasteLog', 인부기록: 'crewLog', 인원계획: 'crew',
    장비: 'equipmentLog', 반품: 'materialReturns', 차량: 'vehicleLog', 선택: 'optionLog',
    경쟁견적: 'competitorQuotes', 방문: 'visitLog', 재고: 'stockLog', 일지: 'diaryLog',
    서류: 'docLog', 열쇠: 'keyLog', 민원: 'complaintLog', 협력업체: 'partnerLog',
    예약: 'accessLog', 납품: 'deliveryLog', 소개: 'referralLog', 자재사양: 'materialSpecLog',
    직접체크: 'customChecklist', 변경일지: 'editJournal', 중단: 'delayLog',
    철거항목: 'demolition.items', 디자인상세: 'design.details',
    인부: 'crewLog', 인건비: 'crewLog', 출역: 'crewLog', 임금: 'crewLog',
    // 라운드862: 현금·이체·송금·정산은 입금, 견적은 보낸 견적판,
    // 작업·공사·시공은 추가작업 기록이다 — 못 읽으면 지운 돈이 되살아났다.
    현금: 'paymentsLog', 이체: 'paymentsLog', 송금: 'paymentsLog', 정산: 'paymentsLog',
    견적: 'quoteVersions', quote: 'quoteVersions', 작업: 'extraWorks', 공사: 'extraWorks', 시공: 'extraWorks',
    // 라운드872: 급여는 인부 임금, 자재(재고)는 재고, 영문 wage/salary/
    // payroll·money/cash/transfer·work 목록명도 같은 기록이다.
    급여: 'crewLog', 자재: 'stockLog', 자재재고: 'stockLog',
    wage: 'crewLog', salary: 'crewLog', payroll: 'crewLog',
    money: 'paymentsLog', cash: 'paymentsLog', transfer: 'paymentsLog', work: 'extraWorks',
    demolition: 'demolition.items', design: 'design.details',
    // 라운드842: 수금·잔금·추가금·노임·반출·하자보수 같은 현장말 목록명도
    // 같은 기록이다 — 못 읽으면 지운 입금·인부가 되살아났다.
    수금: 'paymentsLog', 잔금: 'paymentsLog', 계약금: 'paymentsLog', 중도금: 'paymentsLog',
    추가금: 'extraLines', 추가공사: 'extraLines', 노임: 'crewLog', 일당: 'crewLog',
    출역부: 'crewLog', 반출: 'wasteLog', 폐기물반출: 'wasteLog', 하자보수: 'defectLog',
    장비대여: 'equipmentLog', 자재반품: 'materialReturns', worker: 'crewLog',
    labor: 'crewLog', deposit: 'paymentsLog', extrawork: 'extraLines', change: 'changeLogs',
    extra: 'extraLines', 자재납품: 'deliveryLog',
    // 라운드892: 수령·결제·합의·옵션·체크리스트·근로자/작업자·통화/문자
    // 같은 현장말과 receipt/income/changes/quotes/contacts 같은 영문
    // 기본형 목록명도 같은 기록이다 — 못 읽으면 지운 돈이 되살아났다.
    수령: 'paymentsLog', 결제: 'paymentsLog', 받은돈: 'paymentsLog', 돈받음: 'paymentsLog', 수정: 'changeLogs',
    합의: 'extraLines', 옵션: 'optionLog', 체크리스트: 'customChecklist',
    근로자: 'crewLog', 작업자: 'crewLog', 통화: 'contactLog', 문자: 'contactLog',
    receipt: 'paymentsLog', receipts: 'paymentsLog', income: 'paymentsLog', paid: 'paymentsLog',
    extracharge: 'extraLines', extracharges: 'extraLines', agreedline: 'extraLines', agreedlines: 'extraLines',
    changes: 'changeLogs', quotes: 'quoteVersions', contacts: 'contactLog',
    defects: 'defectLog', workers: 'crewLog', equipment: 'equipmentLog',
    returns: 'materialReturns', vehicles: 'vehicleLog', options: 'optionLog',
    visits: 'visitLog', stock: 'stockLog', diary: 'diaryLog', docs: 'docLog',
    documents: 'docLog', keys: 'keyLog', complaints: 'complaintLog',
    partners: 'partnerLog', deliveries: 'deliveryLog', referrals: 'referralLog',
    checklist: 'customChecklist', journal: 'editJournal', delays: 'delayLog',
    // 라운드902: 돈·금액·입출금·거래·수입·매출·영수증·계좌·통장 목록명과
    // transaction/deposit/bank/revenue/sales 영문 목록명도 입금 기록이다.
    돈: 'paymentsLog', 금액: 'paymentsLog', 입출금: 'paymentsLog', 거래: 'paymentsLog',
    수입: 'paymentsLog', 매출: 'paymentsLog', 영수증: 'paymentsLog', 계좌: 'paymentsLog',
    통장: 'paymentsLog', bank: 'paymentsLog', transaction: 'paymentsLog',
    transactions: 'paymentsLog', deposits: 'paymentsLog', revenue: 'paymentsLog',
    sales: 'paymentsLog' };
  for (const [k, v] of Object.entries(korean)) map.set(norm(k), v);
  map.set('payment', 'paymentsLog'); map.set('payments', 'paymentsLog');
  map.set('paymentlog', 'paymentsLog');
  return map;
})();
export const canonRecordList = (list) => {
  if (typeof list !== 'string') return '';
  const key = list.normalize('NFKC').toLowerCase().replace(/[\s._-]/g, '');
  // 라운드822: 입금내역·추가작업내역·사진목록처럼 내역/목록/기록이 붙은
  // 목록명도 같은 목록이다 — 접미사를 떼고 다시 찾는다.
  // 라운드832: 입금내역서·입금기록부·추가작업줄·paymentRecords처럼 접미사가
  // 겹쳐 붙은 목록명도 같은 목록이다 — 접미사를 반복해 떼고 찾는다.
  // 라운드852: crewRecords·wasteRecords처럼 접미사를 떼면 crew/waste가 돼
  // 표준 목록(crewLog/wasteLog)에 닿지 못했다 — 접미사를 뗀 경우에만
  // base+log·s·lines 후보도 본다 (정확한 crew는 인원계획 그대로).
  // 추가작업비처럼 비/금이 붙은 현장말도 같은 기록이다.
  let k = key;
  for (let i = 0; i < 4; i += 1) {
    const hit = RECORD_LIST_ALIASES.get(k);
    if (hit) return hit;
    // 라운드892: *사진은 사진 기록, *입금/수령/결제/이체/송금/정산은 입금
    // 기록, 추가+비용/금액/요금은 추가작업 줄, *일지(변경일지 제외)는
    // 일지 기록이다 (현금수령·카드결제·계좌이체·무통장입금·작업사진).
    if (k.length > 2 && k.endsWith('사진')) return 'photos';
    if (k.length > 2 && /(입금|수령|결제|이체|송금|정산)$/.test(k)) return 'paymentsLog';
    if (/^추가(비용|금액|요금)$/.test(k)) return 'extraLines';
    if (k.length > 2 && k.endsWith('일지') && k !== '변경일지') return 'diaryLog';
    // 라운드872: 추가입금은 금 접미사를 떼면 추가입이 돼 닿지 않는다 —
    // 접두를 뗀 이름이 정확히 별칭이면 먼저 본다.
    const prefixHit = RECORD_LIST_ALIASES.get(k.replace(/^(현장|손님|고객|추가)/, ''));
    if (prefixHit && /^(현장|손님|고객|추가)/.test(k)) return prefixHit;
    // 라운드882: 현금입금·계약금입금처럼 돈 종류 접두가 붙은 입금 목록명도
    // 같은 입금 기록이다 — 접두를 뗀 이름이 별칭일 때만 본다.
    const moneyPrefixHit = RECORD_LIST_ALIASES.get(k.replace(/^(현금|이체|송금|정산|수금|잔금|계약금|중도금)/, ''));
    if (moneyPrefixHit && /^(현금|이체|송금|정산|수금|잔금|계약금|중도금)/.test(k)) return moneyPrefixHit;
    const stripped = k.replace(/(내역서|기록부|내역|목록|기록|리스트|장부|대장|현황|명단|첩|줄|항목|서|표|부|철|파일|처|접수|예약|지급|입고|첨부|완료|확인|처리|사항|사용|건|records|record|logs|log|list|history|lines|entries|rows|row|items|item)$/, ''); // 라운드862 paymentRows·견적항목, 라운드872 입금표·견적서·연락처·민원접수·방문예약, 라운드882 급여지급·재고입고·사진첨부, 라운드892 입금완료·입금확인·하자처리·변경사항·장비사용 같은 접미사도 같은 목록
    if (stripped !== k && stripped) {
      for (const cand of [`${stripped}log`, stripped, `${stripped}s`, `${stripped}lines`]) {
        const candHit = RECORD_LIST_ALIASES.get(cand);
        if (candHit) return candHit;
      }
      k = stripped;
      continue;
    }
    const moneyStripped = k.replace(/(비|금)$/, '');
    if (moneyStripped !== k && moneyStripped) {
      const candHit = RECORD_LIST_ALIASES.get(moneyStripped);
      if (candHit) return candHit;
      k = moneyStripped;
      continue;
    }
    // 라운드872: 현장사진·손님연락·추가입금처럼 현장/손님/고객/추가 접두가
    // 붙은 목록명도 같은 목록이다 (추가작업·추가금 같은 정확 별칭이 먼저다).
    const prefixStripped = k.replace(/^(현장|손님|고객|추가)/, '');
    if (prefixStripped !== k && prefixStripped) {
      const candHit = RECORD_LIST_ALIASES.get(prefixStripped);
      if (candHit) return candHit;
      k = prefixStripped;
      continue;
    }
    break;
  }
  return RECORD_LIST_ALIASES.get(k) || '';
};
// 라운드742: 삭제·수정 시각 비교를 문자열이 아니라 실제 시각으로 한다.
// 점 표기 날짜('2026.12.19')·시간대 오프셋·깨진 시각('zzz')이 문자열 비교에서
// 재기록을 죽이거나 지운 기록을 되살렸다. 날짜만 있으면 그날 시작(KST)으로 본다.
export const tombTs = (v) => {
  // 라운드762: epoch 숫자·숫자 문자열·'2026년 12월 19일'·Date 객체 시각이
  // 읽히지 않아 삭제 뒤 재기록이 죽었고, 2월 30일 datetime은 3월로 굴러갔다.
  if (v instanceof Date) { const t = v.getTime(); return Number.isFinite(t) ? t : null; }
  if (typeof v === 'number' && Number.isFinite(v)) {
    if (/^\d{8}$/.test(String(v))) return tombTs(String(v));
    if (Math.abs(v) >= 1e12) return v;
    if (Math.abs(v) >= 1e9) return v * 1000;
    return null;
  }
  if (typeof v !== 'string' || !v.trim()) return null;
  // 라운드902: '2026. 12. 10.' 띄어 쓴 점 날짜가 시각 비교에서 빠져
  // 최신 본 게이트·재기록 판정이 틀어졌다.
  const s = v.trim().normalize('NFKC').replace(/\s*([.\/-])\s*/g, '$1').replace(/\.$/, '');
  if (/^\d{10}$/.test(s)) return Number(s) * 1000;
  if (/^\d{13}$/.test(s)) return Number(s);
  const ymd = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (ymd) {
    const d = normalizeISODate(`${ymd[1]}-${ymd[2]}-${ymd[3]}`);
    return d ? Date.parse(`${d}T00:00:00+09:00`) : null;
  }
  const kor = s.match(/^(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일(?:\s*(오전|오후)?\s*(\d{1,2})시(?:\s*(\d{1,2})분)?(?:\s*(\d{1,2})초)?)?$/);
  if (kor) {
    const d = normalizeISODate(`${kor[1]}-${kor[2]}-${kor[3]}`);
    if (!d) return null;
    let h = Number(kor[5] || 0);
    if (kor[4] === '오후' && h < 12) h += 12;
    if (kor[4] === '오전' && h === 12) h = 0;
    const min = Number(kor[6] || 0); const sec = Number(kor[7] || 0);
    if (h > 23 || min > 59 || sec > 59) return null;
    return Date.parse(`${d}T${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}+09:00`);
  }
  if (/^\d{4}[.\/-]\d{1,2}[.\/-]\d{1,2}$/.test(s) || /^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const d = normalizeISODate(s);
    return d ? Date.parse(`${d}T00:00:00+09:00`) : null;
  }
  const dt = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/i);
  if (dt) {
    if (!normalizeISODate(`${dt[1]}-${dt[2]}-${dt[3]}`)) return null;
    if (Number(dt[4]) > 23 || Number(dt[5]) > 59 || Number(dt[6] || 0) > 59) return null;
    if (dt[7] && dt[7].toUpperCase() !== 'Z') {
      const off = dt[7].replace(':', '');
      if (Number(off.slice(1, 3)) > 14 || Number(off.slice(3, 5)) > 59) return null;
    }
  }
  const t = Date.parse(/[zZ]|[+-]\d{2}:?\d{2}$/.test(s) ? s : `${s.replace(' ', 'T')}+09:00`);
  return Number.isFinite(t) ? t : null;
};
export const normTombAt = (at) => {
  const ts = tombTs(at);
  if (ts === null) return '';
  if (typeof at === 'string') {
    const s = at.trim().normalize('NFKC').replace(/\s*([.\/-])\s*/g, '$1').replace(/\.$/, '');
    if (/^\d{4}[.\/-]\d{1,2}[.\/-]\d{1,2}$/.test(s)) return normalizeISODate(s);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    if (/^\d{8}$/.test(s)) return normalizeISODate(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`);
    if (/^\d{4}년/.test(s) && !/시/.test(s)) {
      const m = s.match(/^(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일$/);
      return m ? normalizeISODate(`${m[1]}-${m[2]}-${m[3]}`) : new Date(ts).toISOString();
    }
    if (/^\d{10}$/.test(s) || /^\d{13}$/.test(s)) return new Date(ts).toISOString();
    return s;
  }
  return new Date(ts).toISOString();
};
// 라운드752: 삭제 표시는 다중집합이다. 같은 내용 기록이 여러 건이면
// (id 없는 동일 인부 2건·같은 id 다른 입금) 표시 하나로 전부 죽거나
// 접미사 id(-2) 표시가 아무것도 못 죽였다. 표시 모양:
// {list,id,at,count?,keep?} — count=지운 복사본 수(기본 1),
// keep=살아남은 복사본 수(기본 0, 재적용 때 생존본 보호).
// 같은 표시가 한 본 안에 중복 실리면 삭제 건수를 더하고(복사본을
// 하나씩 지운 기록), 양쪽 본에서 만나면 전파된 같은 삭제라 큰 쪽만
// 남긴다(더하면 전파될 때마다 삭제 건수가 불어난다).
// 라운드902: '2개'·'2건'·전각 '２' 개수 표기가 1로 읽혀 지운 복사본이 되살아났다.
const tombNumOf = (v) => {
  if (typeof v === 'number') return v;
  if (typeof v !== 'string') return NaN;
  const m = v.normalize('NFKC').trim().match(/^-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : NaN;
};
export const tombCountOf = (v) => {
  const n = tombNumOf(v);
  if (!Number.isFinite(n)) return 1;
  return Math.min(100000, Math.floor(n));
};
export const tombKeepOf = (v) => {
  const n = tombNumOf(v);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(100000, Math.floor(n));
};
// 저장 모양: 기본값(count 1·keep 0)은 빼서 옛 본과 지문이 같다.
export const tombShape = (t) => ({
  list: t.list, id: t.id, at: t.at || '',
  ...(t.count > 1 ? { count: t.count } : {}),
  ...(t.keep > 0 ? { keep: t.keep } : {}),
});
// 같은 기록의 삭제 표시가 여럿이면 날짜 있는 것, 그중 늦은 삭제가 이긴다.
// (라운드742: 병합 결과에서 옛 표시가 새 표시를 덮어 되살아났다.)
// 라운드752: 양쪽 병합에서는 count·keep 큰 쪽을 남긴다.
const mergeTomb = (map, t) => {
  const k = `${t.list}:${t.id}`;
  const prev = map.get(k);
  if (!prev) { map.set(k, t); return; }
  const ts = tombTs(t.at);
  const prevTs = tombTs(prev.at);
  const later = ts !== null && (prevTs === null || ts > prevTs) ? t : prev;
  map.set(k, { ...later, count: Math.max(prev.count || 1, t.count || 1), keep: Math.max(prev.keep || 0, t.keep || 0) });
};
// 라운드892: 삭제 표시 컨테이너 이름 변형(tombstones·deletedItems·
// removedRecords·삭제기록 등)에 실린 표시도 함께 읽는다 — 한 이름만
// 보면 지운 입금이 되살아났다. 여러 컨테이너가 있으면 모두 합친다.
export const TOMBSTONE_CONTAINERS = ['deletedRecords', 'recordTombstones',
  'tombstones', 'deletedItems', 'removedRecords', 'deletedList', '삭제기록', '지운기록'];
// 라운드902: 컨테이너 이름을 일일이 나열하면 deleted_records·trash·휴지통·
// 삭제목록 같은 새 이름에 실린 표시가 빠져 지운 입금이 되살아난다 —
// 삭제 뜻이 든 키는 모양(배열·객체)만 맞으면 컨테이너로 읽는다.
// (현장 자체 삭제 기록 deletedCases는 기록 표시가 아니라 제외한다.)
export const isTombstoneContainerKey = (k) => {
  const n = String(k || '').normalize('NFKC').toLowerCase().replace(/[\s._-]/g, '');
  if (/deletedcases?|삭제현장/.test(n)) return false;
  return TOMBSTONE_CONTAINERS.some((x) => x.normalize('NFKC').toLowerCase().replace(/[\s._-]/g, '') === n)
    || /(deleted|removed|tombstone|deletion|trash|삭제|지운|지움|휴지통)/.test(n);
};
export const tombstoneContainersOf = (c) => (c && typeof c === 'object'
  ? Object.keys(c).filter((k) => isTombstoneContainerKey(k)
    && (Array.isArray(c[k]) || (c[k] && typeof c[k] === 'object')))
  : []);
// 라운드902: 표시 칸 이름 변형(name/field/대상/구분·entryId/record/대상id·
// deleted_at/when/삭제시각 등)도 같은 표시다 — 병합·정화가 같은 추출을 쓴다.
export const tombFieldsOf = (x) => ({
  list: x?.list || x?.kind || x?.type || x?.category || x?.group || x?.table
    || x?.collection || x?.target || x?.recordType || x?.listName || x?.recordList
    || x?.name || x?.field || x?.path || x?.source || x?.origin || x?.section
    || x?.bucket || x?.namespace || x?.scope || x?.목록 || x?.종류 || x?.대상
    || x?.항목 || x?.구분 || x?.분류 || x?.목록명 || x?.기록종류 || x?.테이블 || x?.컬렉션,
  id: x?.id ?? x?.recordId ?? x?.key ?? x?.ref ?? x?.record_id ?? x?.itemId
    ?? x?.rowId ?? x?.targetId ?? x?.uid ?? x?.uuid ?? x?.entryId ?? x?.docId
    ?? x?.keyId ?? x?.recordKey ?? x?.record ?? x?.item ?? x?.entry ?? x?.row
    ?? x?.target ?? x?.아이디 ?? x?.삭제id ?? x?.기록id ?? x?.대상id
    ?? x?.삭제아이디 ?? x?.지운id,
  at: x?.at || x?.deletedAt || x?.removedAt || x?.time || x?.timestamp || x?.date
    || x?.deleted_date || x?.removed_date || x?.deleted_at || x?.removed_at
    || x?.deletedOn || x?.deletedTime || x?.removedTime || x?.when || x?.atDate
    || x?.on || x?.ts || x?.삭제일 || x?.삭제시각 || x?.삭제시간 || x?.지운날짜,
  count: x?.count ?? x?.n ?? x?.qty ?? x?.copies ?? x?.deletedCount,
  keep: x?.keep ?? x?.kept ?? x?.remaining ?? x?.survivors,
});
const tombstonesOf = (c) => {
  const raws = tombstoneContainersOf(c).map((k) => c[k]);
  const raw = raws.length <= 1 ? raws[0]
    : raws.flatMap((v) => (Array.isArray(v) ? v
      : Object.entries(v).flatMap(([list, ids]) => (Array.isArray(ids) || (ids && typeof ids === 'object') ? asList(ids) : [ids])
        .map((id) => (id && typeof id === 'object' ? { list, ...id } : { list, id })))));
  const seen = new Map();
  const push = (list, id, at = '', count, keep) => {
    const cleanList = canonRecordList(list); // 라운드812 목록명 별칭 정규화
    let cleanId = idOf(id);
    // 라운드802: 옛 삭제 표시의 금액 표기(추가작업|10만원)도 새 키(추가작업|10)에 닿게 맞춘다.
    const amountLike = (v) => /^[\d,.\s₩원만원억천백십]+$/.test(String(v || '').trim());
    if (cleanId.includes('|') && ['extraLines', 'extraWorks', 'quoteVersions'].includes(cleanList)) {
      const parts = cleanId.split('|');
      if (amountLike(parts[parts.length - 1])) {
        parts[parts.length - 1] = String(num(parts[parts.length - 1]));
        cleanId = parts.join('|');
      }
    } else if (cleanId.includes('|') && cleanList === 'changeLogs') {
      const parts = cleanId.split('|');
      if (parts.length >= 2 && amountLike(parts[1])) {
        parts[1] = String(num(parts[1]));
        cleanId = parts.join('|');
      }
    }
    const n = tombCountOf(count);
    if (!RECORD_LISTS.includes(cleanList) || !cleanId || n <= 0) return;
    const k = `${cleanList}:${cleanId}`;
    const prev = seen.get(k);
    const row = { list: cleanList, id: cleanId, at: normTombAt(at), count: n, keep: tombKeepOf(keep) };
    if (!prev) { seen.set(k, row); return; }
    // 한 본 안의 중복 표시는 복사본을 하나씩 지운 것으로 더한다.
    const ts = tombTs(row.at);
    const prevTs = tombTs(prev.at);
    const later = ts !== null && (prevTs === null || ts > prevTs) ? row : prev;
    seen.set(k, { ...later, count: Math.min(100000, (prev.count || 1) + n), keep: Math.max(prev.keep || 0, row.keep) });
  };
  if (Array.isArray(raw)) {
    for (const x of raw) {
      if (typeof x === 'string') { const [list, ...rest] = x.split(':'); push(list, rest.join(':'), ''); }
      // 라운드822: 삭제 표시 칸 이름 변형(type/recordId/key/ref/removedAt)도 읽는다.
      // 라운드892: category/listName/목록·itemId/uid/아이디·timestamp/삭제일·
      // qty/kept 같은 칸 이름 변형도 같은 표시다 — 못 읽으면 지운 돈이
      // 되살아나거나, 삭제일을 잃어 재기록이 죽었다.
      else if (x && typeof x === 'object') {
        const f = tombFieldsOf(x);
        push(f.list, f.id, f.at, f.count, f.keep);
      }
    }
  } else if (raw && typeof raw === 'object') {
    Object.entries(raw).forEach(([list, ids]) => (Array.isArray(ids) || (ids && typeof ids === 'object') ? asList(ids) : [ids]).forEach((id) => {
      const f = id && typeof id === 'object' ? tombFieldsOf(id) : null;
      push(list, f ? f.id : id, f?.at, f?.count, f?.keep);
    }));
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
  if (typeof x === 'string') return canonText(x);
  const id = trimId(x);
  if (id) return id;
  if (!x || typeof x !== 'object') return '';
  const normalize = NORMALIZER_BY_LIST[list];
  if (normalize) return normalize([x])[0]?.id || '';
  // 라운드752: 정규화 모듈이 없는 목록도 id 없는 기록의 삭제 표시가
  // 닿아야 한다 — 병합 합집합이 쓰는 내용 키와 같은 모양으로 맞춘다.
  // 라운드772: 같은 시각·같은 라벨의 연속 수정(100→120, 120→150)이 키 하나로 붕괴했다.
  if (list === 'editJournal') return `${x.at || ''}|${canonText(x.label)}|${stable(x.before ?? null)}|${stable(x.after ?? null)}`;
  // 라운드802: 금액 표기(10·'10만원'·'100,000')가 다르면 같은 기록이 둘로
  // 갈라져 이중합산됐다 — 금액은 만원 숫자로 맞춰 키를 만든다.
  if (list === 'extraLines') return `${canonText(x.name)}|${num(x.amount)}`;
  if (list === 'changeLogs') return `${canonDateKey(x.date)}|${num(x.amount)}|${canonText(x.text || x.memo)}`;
  if (list === 'quoteVersions') return `${x.sentAt || x.at || ''}|${canonText(x.label)}|${num(x.finalPrice ?? x.clientPrice)}`;
  if (list === 'photos') return `ph-${canonText(x.name)}-${hashText(String(x.dataUrl || ''))}`;
  if (list === 'crew') return `${canonText(x.role || x.name)}|${x.people || ''}|${x.days || ''}`;
  if (list === 'customChecklist') return `${canonText(x.label || x.text)}`;
  if (list === 'demolition.items' || list === 'design.details') return `${canonText(x.label || x.name)}`;
  if (list === 'extraWorks') return `${canonText(x.label || x.name)}|${num(x.amount)}`;
  return '';
};
const tombMapOf = (tombs) => {
  const map = new Map();
  tombs.forEach((t) => mergeTomb(map, t));
  return map;
};
// 라운드752: 기록 목록을 삭제 단위(unit)로 나눈다.
// - 명시 id + 같은 내용 복사본은 같은 기록이라 한 단위(함께 죽는다).
// - id 없는 동일 기록·같은 id 다른 내용은 서로 다른 기록이라
//   발생 순서대로 base, base-2, base-3 키를 받는다(정규화와 같은 규칙).
// - 문자열 목록(extraWorks)은 집합이라 복사본이 한 항목이다.
// 생존 단위에는 확정 키를 id로 심어 재적용 때 생존본이 다시 죽지 않는다.
const FLAG_KEYS = ['done', 'paid', 'returned', 'received', 'used', 'converted', 'resumed',
  'doneDate', 'paidDate', 'returnedDate', 'receivedDate', 'usedDate', 'updatedAt', 'editedAt', 'modifiedAt'];
const unitContentKey = (list, x) => {
  if (list === 'paymentsLog') return `${canonDateKey(x.date)}|${num(x.amount)}|${canonText(x.memo)}`; // 라운드802 금액·902 날짜 표기 통일
  const rest = { ...x };
  delete rest.id;
  FLAG_KEYS.forEach((f) => delete rest[f]);
  return stable(rest);
};
function recordUnits(list, rows) {
  const taken = new Set();
  const units = [];
  const copyUnitByKey = new Map();
  const occByBase = new Map();
  rows.forEach((x, index) => {
    const explicit = trimId(x);
    // 입금 id 없는 기록은 정규화가 pay-{순번}을 준다 — 그 키로 맞춘다.
    const base = explicit || (list === 'paymentsLog' && x && typeof x === 'object' ? `pay-${index}` : recordKeyOf(list, x));
    if (!base || !x || (typeof x !== 'object' && typeof x !== 'string')) {
      units.push({ rows: [index], key: '', base: '', occ: 0, explicit: false, setLike: false });
      return;
    }
    if (typeof x === 'string') {
      units.push({ rows: [index], key: base, base, occ: (occByBase.get(base) || 0) + 1, explicit: true, setLike: true });
      occByBase.set(base, (occByBase.get(base) || 0) + 1);
      return;
    }
    if (explicit) {
      const copyKey = `${base}|${unitContentKey(list, x)}`;
      const copyUnit = copyUnitByKey.get(copyKey);
      if (copyUnit) { copyUnit.rows.push(index); return; }
      const occ = (occByBase.get(base) || 0) + 1;
      occByBase.set(base, occ);
      let key = base;
      if (occ > 1 || taken.has(base)) {
        let suffix = Math.max(2, occ);
        while (taken.has(`${base}-${suffix}`)) suffix += 1;
        key = `${base}-${suffix}`;
      }
      taken.add(key);
      const unit = { rows: [index], key, base, occ, explicit: true, setLike: false };
      copyUnitByKey.set(copyKey, unit);
      units.push(unit);
      return;
    }
    const occ = (occByBase.get(base) || 0) + 1;
    occByBase.set(base, occ);
    let key = base;
    if (occ > 1 || taken.has(base)) {
      let suffix = Math.max(2, occ);
      while (taken.has(`${base}-${suffix}`)) suffix += 1;
      key = `${base}-${suffix}`;
    }
    taken.add(key);
    units.push({ rows: [index], key, base, occ, explicit: false, setLike: false });
  });
  // 라운드782: 삭제 뒤 날짜만으로 재기록한 연락·인부·하자 등 지난 일 기록도
  // 기록일로 면제 판정한다 (예약·예정일 목록은 미래 날짜라 제외).
  const DATE_EXEMPT_LISTS = new Set(['paymentsLog', 'contactLog', 'crewLog', 'defectLog',
    'diaryLog', 'wasteLog', 'vehicleLog', 'complaintLog', 'materialReturns', 'referralLog']);
  units.forEach((u) => {
    u.recTime = Math.max(...u.rows.map((i) => recordTsValue(rows[i])
      ?? (DATE_EXEMPT_LISTS.has(list) ? tombTs(rows[i]?.date) : null) ?? -Infinity));
    if (!Number.isFinite(u.recTime)) u.recTime = null;
  });
  return units;
}
// 확정 키를 id로 심은 행 목록 (병합 합집합 키 정렬용).
export function canonicalRows(list, rows) {
  const listRows = asList(rows);
  const units = recordUnits(list, listRows);
  const keyByIndex = new Map();
  units.forEach((u) => u.rows.forEach((i) => keyByIndex.set(i, u.key)));
  return listRows.map((x, i) => {
    const key = keyByIndex.get(i);
    return x && typeof x === 'object' && key && trimId(x) !== key ? { ...x, id: key } : x;
  });
}
// 삭제 표시를 다중집합으로 적용한다. 반환: 생존 행(확정 id 심음)·죽은 단위 수.
export function applyTombstones(list, rows, tombMap) {
  const listRows = asList(rows);
  const tombs = [...tombMap.values()].filter((t) => t.list === list);
  if (!tombs.length) return { live: listRows, killed: 0 };
  const units = recordUnits(list, listRows);
  const dead = new Set();
  let killed = 0;
  for (const t of tombs) {
    // 라운드762: 겹친 표시({base,count:2}+{base-2})가 적용 순서에 따라
    // 생존 복사본까지 죽였다. 표시는 발생 순서 구간 [first, first+count)
    // 으로 고정하고, 구간 밖 단위는 keep 계산용 후보로만 센다.
    // 명시 접미사 id(base-2) 행도 같은 복사본 가족의 발생 순서로 본다.
    const count = t.count || 1;
    const suffixMatch = t.id.match(/^(.*)-(\d+)$/);
    const prefix = suffixMatch ? suffixMatch[1] : t.id;
    const firstOcc = suffixMatch ? Number(suffixMatch[2]) : 1;
    const payIndex = list === 'paymentsLog' ? t.id.match(/^pay-(\d+)$/) : null;
    const occOf = (u) => {
      if (!u.key) return null;
      if (payIndex) {
        const m = u.key.match(/^pay-(\d+)$/);
        return m ? { occ: Number(m[1]), first: Number(payIndex[1]) } : null;
      }
      if (u.base === t.id) return { occ: u.occ, first: 1 };
      if (u.key === t.id) return { occ: firstOcc, first: firstOcc };
      if (suffixMatch && u.base === prefix) return { occ: u.occ, first: firstOcc };
      if (u.key.startsWith(`${t.id}-`) && /^\d+$/.test(u.key.slice(t.id.length + 1))) {
        return { occ: Number(u.key.slice(t.id.length + 1)), first: 1 };
      }
      if (suffixMatch && u.key.startsWith(`${prefix}-`) && /^\d+$/.test(u.key.slice(prefix.length + 1))) {
        return { occ: Number(u.key.slice(prefix.length + 1)), first: firstOcc };
      }
      return null;
    };
    const pool = units.filter((u) => !dead.has(u) && occOf(u));
    let interval = pool.filter((u) => {
      const { occ, first } = occOf(u);
      return occ >= first && occ < first + count;
    });
    if (!interval.length && list === 'paymentsLog' && !units.some((u) => u.key === t.id)) {
      // 옛 접미사(p1-1)·순번(pay-1) 별칭 — 정확 id가 처음부터 없을 때만.
      // 겹친 표시로 이미 죽은 경우까지 별칭이 번지면 생존본이 죽는다.
      const m = t.id.match(/^(.*)-(\d+)$/);
      if (m && !payIndex) interval = pool.filter((u) => u.key === `${m[1]}-${Number(m[2]) + 1}`);
      if (!interval.length && payIndex) {
        const idx = Number(payIndex[1]);
        interval = units.filter((u) => !dead.has(u) && u.rows.includes(idx));
      }
    }
    // 라운드772: 옛 editJournal 표시(at|label)는 before/after 붙은 새 키의 접두 가족이다.
    let prefixPool = null;
    if (!pool.length && list === 'editJournal') {
      prefixPool = units.filter((u) => !dead.has(u) && u.key.startsWith(`${t.id}|`));
      if (prefixPool.length) interval = prefixPool;
    }
    if (!pool.length && !interval.length) continue;
    const tombTime = tombTs(t.at);
    const notExempt = (u) => !(tombTime !== null && u.recTime !== null && u.recTime > tombTime);
    const setLike = pool.some((u) => u.setLike);
    const eligible = (setLike ? pool.filter((u) => u.setLike) : interval)
      .filter(notExempt)
      .sort((a, b) => (occOf(a)?.occ ?? 0) - (occOf(b)?.occ ?? 0));
    const budget = Math.max(0, Math.min(
      setLike ? eligible.length : count,
      eligible.length,
      (prefixPool ? prefixPool.length : pool.length) - (t.keep || 0),
    ));
    eligible.slice(0, budget).forEach((u) => { dead.add(u); killed += 1; });
  }
  const keyByIndex = new Map();
  units.forEach((u) => u.rows.forEach((i) => keyByIndex.set(i, u.key)));
  const deadRows = new Set([...dead].flatMap((u) => u.rows));
  const live = listRows.map((x, i) => [x, i]).filter(([, i]) => !deadRows.has(i))
    .map(([x, i]) => {
      const key = keyByIndex.get(i);
      return x && typeof x === 'object' && key && trimId(x) !== key ? { ...x, id: key } : x;
    });
  return { live, killed };
}
const tombKillsLegacy = (tombMap) => {
  const t = tombMap.get('paymentsLog:legacy-paid');
  return !!t && (t.count || 1) > (t.keep || 0);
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
    // 라운드752: 다중집합 적용 + 생존본 확정 id 심기(재적용 안정).
    const { live: liveRows, killed } = applyTombstones(list, rows, tombMap);
    if (killed || liveRows.some((x, i) => x !== rows[i])) { out[list] = liveRows; changed = true; }
  }
  if (Array.isArray(out.demolition?.items) || (out.demolition?.items && typeof out.demolition.items === 'object')) {
    const rows = asList(out.demolition.items);
    const { live: liveRows, killed } = applyTombstones('demolition.items', rows, tombMap);
    if (killed || liveRows.some((x, i) => x !== rows[i])) { out.demolition = { ...out.demolition, items: liveRows }; changed = true; }
  }
  if (Array.isArray(out.design?.details) || (out.design?.details && typeof out.design.details === 'object')) {
    const rows = asList(out.design.details);
    const { live: liveRows, killed } = applyTombstones('design.details', rows, tombMap);
    if (killed || liveRows.some((x, i) => x !== rows[i])) { out.design = { ...out.design, details: liveRows }; changed = true; }
  }
  if (tombKillsLegacy(tombMap) && num(out.paidAmount) > 0) {
    out.paidAmount = 0;
    changed = true;
  }
  return changed ? out : c;
}

export function caseMoneySummary(c) {
  // 라운드742: 삭제 표시된 기록은 돈·기록 건수로 세지 않는다 — 지운 기록만
  // 남은 현장이 삭제 전파를 막고 충돌로 남던 것 방지.
  const tombMap = tombMapOf(tombstonesOf(c));
  // 라운드752: 다중집합 적용 — 동일 복사본 중 지운 수만 빼고 센다.
  const liveList = (list) => applyTombstones(list, asList(c?.[list]), tombMap).live;
  const liveCase = c && typeof c === 'object'
    ? { ...c, paymentsLog: liveList('paymentsLog'), deletedRecords: undefined, recordTombstones: undefined,
      paidAmount: tombKillsLegacy(tombMap) ? 0 : c.paidAmount }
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
      + applyTombstones('demolition.items', asList(c?.demolition?.items), tombMap).live.length
      + applyTombstones('design.details', asList(c?.design?.details), tombMap).live.length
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
      // 라운드772: 미리보기 사진·답사 답·폐기물 계획만 있는 현장이 돈 기록
      // 없음으로 판정돼 삭제 전파로 사라졌다. 의미 있는 값만 센다(기본값 제외).
      + ((typeof c?.preview?.before === 'string' && c.preview.before.trim() !== '')
        || (typeof c?.preview?.after === 'string' && c.preview.after.trim() !== '') ? 1 : 0)
      + (c?.survey && typeof c.survey === 'object'
        && Object.values(c.survey).some((v) => v === true
          || (typeof v === 'string' && v.trim() !== '' && v !== 'unknown')
          || (typeof v === 'number' && v > 0)) ? 1 : 0)
      + ((num(c?.waste?.trucks) > 0 || c?.waste?.heavy === true
        || (c?.waste?.scopes && typeof c.waste.scopes === 'object'
          && Object.values(c.waste.scopes).some((v) => v === true
            || (v && typeof v === 'object' && (v.on === true || (v.on === undefined && num(v.area) > 0)))))) ? 1 : 0)
      + (function countGateTrue(v) {
        if (v === true) return 1;
        if (v && typeof v === 'object') return Object.values(v).reduce((s, x) => s + countGateTrue(x), 0);
        return 0;
      }(gatesToMap(c?.gates)))
      // 라운드782: 증거 체크·지원금 체크·계약/착공일·최종 견적 표시·식별 답·
      // 인부 예약만 있는 현장이 기록 없음으로 삭제 전파됐다. 기본값은 세지 않는다.
      + Object.values(mapOfEvidence(c?.evidence)).filter((v) => v === true).length
      + (c?.subsidyCheck && typeof c.subsidyCheck === 'object'
        ? Object.values(c.subsidyCheck).filter((v) => v === true).length : 0)
      + (c?.contractDate || c?.startDate || c?.completedDate || c?.quoteIssuedAt ? 1 : 0)
      + (c?.finalQuote === true || c?.finalQuote === 'true' ? 1 : 0)
      + ((c?.bathroom && typeof c.bathroom === 'object' && (c.bathroom.mode || c.bathroom.method
        || c.bathroom.scope || c.bathroom.premium || c.bathroom.sharedDemolition
        || c.bathroom.methodAnswered || c.bathroom.includeAnswered || c.bathroom.lengthAnswered
        || c.bathroom.partialWaterproof || c.bathroom.fixture)) ? 1 : 0)
      + ((c?.kitchen && typeof c.kitchen === 'object' && (c.kitchen.mode || c.kitchen.method
        || c.kitchen.scope || c.kitchen.sharedDemolition || c.kitchen.lengthAnswered)) ? 1 : 0)
      + ((c?.wallpaper && typeof c.wallpaper === 'object' && (c.wallpaper.baseTier
        || c.wallpaper.baseTierAnswered || c.wallpaper.moldRemoval)) ? 1 : 0)
      + ((c?.plaster && typeof c.plaster === 'object' && (c.plaster.heating || c.plaster.tile)) ? 1 : 0)
      + ((c?.dispatch && typeof c.dispatch === 'object' && (c.dispatch.date || c.dispatch.meeting
        || c.dispatch.parking || c.dispatch.endTime || c.dispatch.payDay)) ? 1 : 0)
      + ((c?.subsidyApplicant && typeof c.subsidyApplicant === 'object' && (c.subsidyApplicant.shopName
        || c.subsidyApplicant.owner || c.subsidyApplicant.address || c.subsidyApplicant.closeDate)) ? 1 : 0)
      + ((c?.actuals?.identify && typeof c.actuals.identify === 'object'
        && Object.values(c.actuals.identify).some((v) => v === 'yes' || v === 'no')) ? 1 : 0)
      // 라운드792: 단계 진행·보관·손님/주소/메모·실측 일수·세금 약속·게이트
      // 우회·AI 분석만 있는 현장도 빈 껍데기가 아니다 — 삭제 전파로 지우지 않는다.
      + ((c?.stage && c.stage !== 'prelim') || (c?.collection && c.collection !== 'deposit_wait') ? 1 : 0)
      + (c?.archived === true || c?.archived === 'true' ? 1 : 0)
      + (['clientName', 'location', 'notes', 'supplement', 'rawInput', 'ocrRaw']
        .some((k) => typeof c?.[k] === 'string' && c[k].trim() !== '') ? 1 : 0)
      + ((c?.actuals && typeof c.actuals === 'object'
        && ['days', 'waitDays', 'crewDays', 'note'].some((k) => c.actuals[k] !== undefined
          && c.actuals[k] !== null && String(c.actuals[k]).trim() !== '')) ? 1 : 0)
      + (c?.taxInvoice === true || c?.includeVat === true ? 1 : 0)
      + ((c?.gateBypass && typeof c.gateBypass === 'object'
        && Object.keys(c.gateBypass).length > 0) ? 1 : 0)
      + ((c?.aiAnalysis && typeof c.aiAnalysis === 'object'
        && Object.keys(c.aiAnalysis).length > 0) ? 1 : 0)
      + (Array.isArray(c?.undoStack) && c.undoStack.length > 0 ? 1 : 0)
      // 라운드812: 선택·제외 범위·미장/타일 답·일정 조정·지원금 체크·보양
      // 곳수·폐기물 차량·인력 일수·장소 답만 있는 현장이 빈 껍데기로 판정돼
      // 삭제 전파로 사라지고 id 없는 현장은 병합에서 버려졌다.
      + scopeList(c?.subScopes).length + scopeList(c?.excludedScopes).length
      + scopeList(c?.excludedWorks).length + scopeList(c?.excludedItems).length
      + ((c?.plaster?.heating === true || c?.plaster?.tile === true) ? 1 : 0)
      + ((c?.tileWork?.mode && c.tileWork.mode !== 'both') ? 1 : 0)
      + ((c?.scheduleEdit && (Number(c.scheduleEdit.days) > 0 || c.scheduleEdit.mode)) ? 1 : 0)
      + (c?.subsidyCheck && typeof c.subsidyCheck === 'object'
        ? Object.values(c.subsidyCheck).filter((v) => v === true || v?.done === true).length : 0)
      + (num(c?.protectSpots) > 0 ? 1 : 0)
      + ((typeof c?.wasteVehicle === 'string' && c.wasteVehicle.trim() !== '') ? 1 : 0)
      + (num(c?.laborDays) > 1 ? 1 : 0)
      + ((c?.placeAnswer === 'commercial' || c?.placeAnswer === 'residential') ? 1 : 0)
      // 라운드822: 작업일수·이동거리·자재세트·공종명만 있는 현장도
      // 빈 껍데기가 아니다 (기본값은 빈칸이라 채워진 값만 센다).
      + (num(c?.workDays) > 0 ? 1 : 0) + (num(c?.distanceKm) > 0 ? 1 : 0)
      + ((typeof c?.materialSet === 'string' && c.materialSet.trim() !== '')
        || (typeof c?.tradeName === 'string' && c.tradeName.trim() !== '') ? 1 : 0)
      // 라운드822: 공종 기본값과 다른 마진율은 사람이 정한 값이다.
      + (TRADES[c?.trade]?.defaultMargin !== undefined
        && num(c?.marginRate) > 0 && num(c?.marginRate) !== TRADES[c.trade].defaultMargin ? 1 : 0)
      + (c?.fullInterior === true ? 1 : 0)
      // 라운드832: 기본 지역(안동)이 아닌 지역·기본 예비비가 아닌 비율·
      // 철거 식별 표시·석면 면적만 있는 현장도 빈 껍데기가 아니다.
      + ((typeof c?.region === 'string' && c.region.trim() !== '' && c.region.trim() !== '안동') ? 1 : 0)
      + ((c?.bufferRate !== undefined && c?.bufferRate !== null && c?.bufferRate !== ''
        && num(c.bufferRate) !== DEFAULT_RATES.buffer) ? 1 : 0)
      + ((c?.demolition && typeof c.demolition === 'object'
        && (c.demolition.exterior === true || c.demolition.scopeConfirmed === true
          || c.demolition.bathIncluded === true || c.demolition.mode || c.demolition.scopeKind)) ? 1 : 0)
      + ((c?.asbestos && typeof c.asbestos === 'object'
        && (num(c.asbestos.areaSqm) > 0 || num(c.asbestos.builtYear) > 0
          || (c.asbestos.insulation && c.asbestos.insulation !== 'no'))) ? 1 : 0)
      // 라운드842: 양중 답·제외 답(포함 안 함)·철거 접근/기간 답·디자인
      // 프리셋·만족 메모·장소 답만 있는 현장도 빈 껍데기가 아니다.
      + ((c?.lifting && typeof c.lifting === 'object'
        && (num(c.lifting.floor) !== 0 || num(c.lifting.carryDistance) > 0 || c.lifting.mode
          || (c.lifting.elevator && c.lifting.elevator !== 'unknown')
          || (c.lifting.ladderAllowed && c.lifting.ladderAllowed !== 'unknown'))) ? 1 : 0)
      + ((c?.bathroom?.includeDemolition === false || c?.bathroom?.includeWaterproof === false
        || c?.bathroom?.includeWaste === false || c?.kitchen?.includeDemolition === false) ? 1 : 0)
      + ((c?.demolition && typeof c.demolition === 'object'
        && (c.demolition.access || c.demolition.durationKind || c.demolition.restoreBaseline
          || (c.demolition.breaking && c.demolition.breaking !== 'unknown'))) ? 1 : 0)
      + ((c?.design && typeof c.design === 'object' && (c.design.preset || c.design.keywords)) ? 1 : 0)
      + ((typeof c?.satisfaction?.memo === 'string' && c.satisfaction.memo.trim() !== '') ? 1 : 0)
      + ((c?.place === 'commercial' || c?.place === 'residential'
        || c?.placeAnswer === 'commercial' || c?.placeAnswer === 'residential') ? 1 : 0)
      // 라운드852: 기본값과 다른 배차 시각·차량·안전교육 해제, 계약/정산
      // 실측, 부른 금액만 있는 현장도 빈 껍데기가 아니다.
      + ((c?.dispatch && typeof c.dispatch === 'object'
        && ((c.dispatch.time && c.dispatch.time !== '08:00')
          || (c.dispatch.vehicle && c.dispatch.vehicle !== '1톤 포터')
          || c.dispatch.safetyEdu === false)) ? 1 : 0)
      + (actualsMan > 0 ? 1 : 0)
      + (num(c?.calledPrice) > 0 || num(c?.customClientPrice) > 0 ? 1 : 0)
      // 라운드862: 전문가 감사·답사 계획·분류 되돌리기·확인 표시만
      // 있는 현장도 빈 껍데기가 아니다 — 삭제 전파로 사라졌다.
      // (규모만 있는 본은 기본 껍데기와 구분이 안 돼 기존대로 센다.)
      + (['expertAudit', 'surveyPlan', 'classifyUndo'].some((k) => c?.[k]
        && typeof c[k] === 'object' && Object.keys(c[k]).length > 0) ? 1 : 0)
      + (c?.coherenceAck === true || c?.needsCheck === true || c?.smsStrength === false ? 1 : 0)
      // 라운드872: 기본값과 다른 입금 비율·소개비율·맞춤 단가표, 폐기물
      // 실비 적용 표시, 철거 예상일수, 석면 용도 답, 지원금 면적, 만족도
      // 문의일만 있는 현장도 빈 껍데기가 아니다 — 삭제 전파로 사라졌다.
      + ((c?.paymentPlan && typeof c.paymentPlan === 'object'
        && (num(c.paymentPlan.deposit) !== 30 || num(c.paymentPlan.mid) !== 40
          || num(c.paymentPlan.balance) !== 30)
        && [c.paymentPlan.deposit, c.paymentPlan.mid, c.paymentPlan.balance]
          .some((v) => v !== undefined && v !== null && v !== '')) ? 1 : 0)
      + ((c?.agencyFeeRate !== undefined && c?.agencyFeeRate !== null && c?.agencyFeeRate !== ''
        && num(c.agencyFeeRate) !== 10) ? 1 : 0)
      + ((c?.unitPriceSnapshot && typeof c.unitPriceSnapshot === 'object'
        && stable(c.unitPriceSnapshot) !== stable(DEFAULT_RATES)) ? 1 : 0)
      + (c?.waste?.applyActual === true ? 1 : 0)
      + (num(c?.demolition?.expectedDays) > 0 ? 1 : 0)
      + ((c?.asbestos && typeof c.asbestos === 'object'
        && ['usage', 'ceiling', 'roof'].some((k) => typeof c.asbestos[k] === 'string'
          && c.asbestos[k].trim() !== '' && c.asbestos[k] !== 'unknown')) ? 1 : 0)
      + (num(c?.subsidyApplicant?.areaSqm) > 0 ? 1 : 0)
      + (c?.satisfaction?.askedDate ? 1 : 0)
      // 라운드882: 규모 추정·미확인·미정 표시와 추론 장소만 있는 현장도
      // 빈 껍데기가 아니다 — 삭제 전파로 사라지면 추정 규모가 확정처럼 굳는다.
      + ((c?.sizeEstimated === true || c?.sizeUnconfirmed === true
        || c?.sizeUnknown === true) ? 1 : 0)
      + ((c?.placeInferred === 'commercial' || c?.placeInferred === 'residential') ? 1 : 0)
,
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
  const amountOf = (x) => num(x?.amount ?? x?.clientDelta ?? x?.finalPrice ?? x?.wageMan ?? x?.amountMan ?? x?.costMan);
  const corrections = [];
  // 라운드782: 반품·장비·차량·선택·경쟁견적·폐기물 금액 정정도 사유에 없고
  // 최신값이 선택을 덮었다 — 돈 목록 전부 같은 규칙(고른 쪽 금액)으로 맞춘다.
  const correctionLabels = { paymentsLog: '입금', extraLines: '추가작업', changeLogs: '변경',
    quoteVersions: '보낸 견적', crewLog: '인부 임금', materialReturns: '반품 금액',
    equipmentLog: '장비 비용', vehicleLog: '차량 비용', optionLog: '선택 금액',
    competitorQuotes: '경쟁 견적', wasteLog: '폐기물 비용' };
  for (const list of Object.keys(correctionLabels)) {
    const otherById = new Map(asList(b?.[list]).filter((x) => trimId(x)).map((x) => [trimId(x), x]));
    for (const x of asList(a?.[list])) {
      // 라운드772: 순번 id(pay-0)는 같은 기록이라는 뜻이 아니다 — 내용키로 합친다.
      if (list === 'paymentsLog' && /^pay-\d+$/.test(trimId(x))) continue;
      const y = trimId(x) ? otherById.get(trimId(x)) : null;
      if (!y) continue;
      if (amountOf(x) !== amountOf(y)) corrections.push(`${correctionLabels[list]} 이 폰 ${amountOf(x)}만·다른 쪽 ${amountOf(y)}만`);
      // 라운드812: 원가는 같은데 손님 몫(clientDelta)·증감 종류·합의 표시만
      // 정정된 기록은 사유 없이 고른 쪽으로 확정돼 손님 금액이 뒤집혔다.
      else if (x?.clientDelta !== undefined && y?.clientDelta !== undefined
        && num(x.clientDelta) !== num(y.clientDelta)) {
        corrections.push(`${correctionLabels[list]} 손님 몫 이 폰 ${num(x.clientDelta)}만·다른 쪽 ${num(y.clientDelta)}만`);
      } else if ((x?.type || '') !== (y?.type || '') && (x?.type || y?.type)) {
        corrections.push(`${correctionLabels[list]} 종류 이 폰 ${x.type || '증가'}·다른 쪽 ${y.type || '증가'}`);
      } else if (!!x?.agreed !== !!y?.agreed && ('agreed' in x || 'agreed' in y)) {
        corrections.push(`${correctionLabels[list]} 합의 표시 이 폰 ${x.agreed ? '합의' : '미합의'}·다른 쪽 ${y.agreed ? '합의' : '미합의'}`);
      }
    }
  }
  if (corrections.length) {
    reasons.push({ kind: 'correction', label: `같은 기록의 금액이 정정돼 있어요 (${corrections.slice(0, 3).join(', ')}) — 고른 쪽 금액이 남습니다` });
  }
  // 라운드732: 기록 건수 차이는 한쪽에서 지운 것일 수 있다. 합집합으로
  // 되살아날 수 있음을 표시한다 (삭제 표시가 있는 기록은 되살리지 않는다).
  const tombA = tombMapOf(tombstonesOf(a));
  const tombB = tombMapOf(tombstonesOf(b));
  // 라운드752: 건수 차이·삭제 건수도 다중집합으로 센다(복사본 중 지운 수만).
  const liveCount = (c, list, tombs) => applyTombstones(list, asList(c?.[list]), tombs).live.length;
  const listLabels = { paymentsLog: '입금', extraLines: '추가작업', changeLogs: '변경', crewLog: '인부', wasteLog: '폐기물', contactLog: '연락', defectLog: '하자', diaryLog: '일지', photos: '사진', quoteVersions: '보낸 견적',
    vehicleLog: '차량', equipmentLog: '장비', materialReturns: '반품', competitorQuotes: '경쟁견적', visitLog: '방문', stockLog: '재고', optionLog: '선택', materialSpecLog: '자재사양',
    delayLog: '중단', keyLog: '열쇠', docLog: '서류', complaintLog: '민원', partnerLog: '협력업체', accessLog: '예약', deliveryLog: '납품', referralLog: '소개', customChecklist: '직접체크' };
  const diffLists = Object.keys(listLabels)
    .map((list) => [list, liveCount(a, list, tombB), liveCount(b, list, tombA)])
    .filter(([, x, y]) => x !== y);
  const killedIn = (c, tombs) => RECORD_LISTS.reduce((sum, list) => {
    const rows = list === 'demolition.items' ? asList(c?.demolition?.items)
      : list === 'design.details' ? asList(c?.design?.details) : asList(c?.[list]);
    return sum + applyTombstones(list, rows, tombs).killed;
  }, 0);
  // 라운드772: 협상가·폐기물 실비·일당·줄수정·답사금액이 사유에도 없이
  // 조용히 사라졌다 — 차이를 보여 주고, 빈 쪽은 다른 쪽 값으로 채운다.
  const scalarMoney = [
    ['협상 제안가', num(a?.negotiation?.proposal), num(b?.negotiation?.proposal)],
    ['협상 확정가', num(a?.negotiation?.finalMan), num(b?.negotiation?.finalMan)],
    ['폐기물 실비', num(a?.waste?.actualCost), num(b?.waste?.actualCost)],
    ['인부 일당', num(a?.dispatch?.dayPay), num(b?.dispatch?.dayPay)],
    // 라운드792: 실측 원가·발송가 차이도 사유 없이 사라졌다.
    ['실측 원가', num(a?.actuals?.costMan), num(b?.actuals?.costMan)],
    ['실측 발송가', num(a?.actuals?.sentMan), num(b?.actuals?.sentMan)],
  ].filter(([, x, y]) => x !== y);
  if (scalarMoney.length) {
    reasons.push({ kind: 'scalarMoney', label: `금액 설정이 달라요 (${scalarMoney.map(([label, x, y]) => `${label} 이 폰 ${x || '미입력'}만·다른 쪽 ${y || '미입력'}만`).join(', ')}) — 고른 쪽 값이 남습니다 (비운 값은 비운 대로 두고, 칸이 없는 쪽만 채웁니다)` });
  }
  // 라운드792: 마진·소개비·예비비·입금 비율·단계 차이는 견적·수금을 바꾸는데
  // 사유에도 없이 고른 쪽으로 조용히 확정됐다.
  const rateDiff = [
    ['마진율', a?.marginRate, b?.marginRate],
    ['소개비율', a?.agencyFeeRate, b?.agencyFeeRate],
    ['예비비율', a?.bufferRate, b?.bufferRate],
    ['계약금 비율', a?.paymentPlan?.deposit, b?.paymentPlan?.deposit],
    ['중도금 비율', a?.paymentPlan?.mid, b?.paymentPlan?.mid],
    ['잔금 비율', a?.paymentPlan?.balance, b?.paymentPlan?.balance],
  ].filter(([, x, y]) => x !== undefined && y !== undefined && num(x) !== num(y));
  if (rateDiff.length) {
    reasons.push({ kind: 'rates', label: `비율 설정이 달라요 (${rateDiff.map(([label, x, y]) => `${label} 이 폰 ${x}%·다른 쪽 ${y}%`).join(', ')}) — 고른 쪽 값이 남습니다` });
  }
  if ((a?.stage || '') !== (b?.stage || '') || (a?.collection || '') !== (b?.collection || '')) {
    reasons.push({ kind: 'stage', label: `진행 단계가 달라요 (이 폰 ${a?.stage || '미입력'}/${a?.collection || '미입력'} · 다른 쪽 ${b?.stage || '미입력'}/${b?.collection || '미입력'}) — 고른 쪽 단계가 남습니다` });
  }
  // 라운드802: 규모·공종·제외 범위·단가표·직접계획·연락처·식별 답 차이는
  // 견적 금액과 연락을 바꾸는데 사유에도 없이 고른 쪽으로 확정됐다.
  const sizeText = (c) => (c?.sizeValue ? `${c.sizeValue}${c.sizeUnit || ''}` : '미입력');
  if (sizeText(a) !== sizeText(b) || (a?.trade || '') !== (b?.trade || '')) {
    reasons.push({ kind: 'size', label: `규모·공종이 달라요 (이 폰 ${sizeText(a)}/${a?.trade || '미입력'} · 다른 쪽 ${sizeText(b)}/${b?.trade || '미입력'}) — 고른 쪽 값이 남습니다 (비운 규모는 다른 쪽 값으로 채웁니다)` });
  }
  const scopeText = (c) => [...scopeList(c?.subScopes), ...scopeList(c?.excludedScopes).map((x) => `제외:${x}`),
    ...scopeList(c?.excludedWorks).map((x) => `제외작업:${x}`),
    ...scopeList(c?.excludedItems).map((x) => `제외항목:${x}`)].sort().join(',');
  if (scopeText(a) !== scopeText(b)) {
    reasons.push({ kind: 'scopes', label: '선택·제외한 작업 범위가 달라요 — 고른 쪽 범위가 남습니다' });
  }
  if (stable(a?.unitPriceSnapshot ?? null) !== stable(b?.unitPriceSnapshot ?? null)
    && a?.unitPriceSnapshot && b?.unitPriceSnapshot) {
    reasons.push({ kind: 'snapshot', label: '이 현장에 적용된 단가표가 달라요 — 고른 쪽 단가표로 계산됩니다' });
  }
  const planText = (c) => stable(c?.customPlan ?? null);
  if (planText(a) !== planText(b) && (a?.customPlan || b?.customPlan)) {
    const filled = (c) => c?.customPlan && Object.values(c.customPlan)
      .some((v) => v !== undefined && v !== null && String(v).trim() !== '');
    if (filled(a) || filled(b)) {
      reasons.push({ kind: 'customPlan', label: '직접 입력한 계획(인원·일수·금액)이 달라요 — 고른 쪽 값이 남습니다 (비운 칸은 다른 쪽 값으로 채웁니다)' });
    }
  }
  if ((a?.clientPhone || '') !== (b?.clientPhone || '') || (a?.clientName || '') !== (b?.clientName || '')) {
    reasons.push({ kind: 'client', label: `손님 이름·전화번호가 달라요 (이 폰 ${a?.clientName || '미입력'} ${a?.clientPhone || ''} · 다른 쪽 ${b?.clientName || '미입력'} ${b?.clientPhone || ''}) — 고른 쪽이 남습니다 (비운 칸은 다른 쪽 값으로 채웁니다)` });
  }
  const identifyText = (c) => stable({
    survey: c?.survey ?? null, bathroom: c?.bathroom ?? null, kitchen: c?.kitchen ?? null,
    wallpaper: c?.wallpaper ?? null, scopeKind: c?.demolition?.scopeKind ?? '',
  });
  if (identifyText(a) !== identifyText(b)) {
    reasons.push({ kind: 'identify', label: '답사·식별 답이 달라요 — 고른 쪽 답이 남습니다 (비운 답은 다른 쪽 값으로 채웁니다)' });
  }
  const mapMoney = [];
  const mapOnly = [];
  for (const [list, label] of [['lineEdits', '줄수정'], ['surveyAmounts', '답사금액'], ['orderChecks', '발주체크']]) {
    const ma = a?.[list] && typeof a[list] === 'object' && !Array.isArray(a[list]) ? a[list] : {};
    const mb = b?.[list] && typeof b[list] === 'object' && !Array.isArray(b[list]) ? b[list] : {};
    for (const k of new Set([...Object.keys(ma), ...Object.keys(mb)])) {
      const amount = (v) => num(v && typeof v === 'object' ? (v.amount ?? v.clientDelta) : v);
      if (k in ma && k in mb && amount(ma[k]) !== amount(mb[k])) {
        mapMoney.push(`${label} ${k} 이 폰 ${amount(ma[k])}만·다른 쪽 ${amount(mb[k])}만`);
      } else if (!(k in ma) || !(k in mb)) {
        // 라운드792: 한쪽에만 있는 항목은 지운 것일 수 있다 — 합집합으로
        // 남는다는 사실을 보여 준다 (명시 선택 시에는 고른 쪽만 남는다).
        mapOnly.push(`${label} ${k} ${k in ma ? '이 폰에만' : '다른 쪽에만'}`);
      }
    }
  }
  if (mapMoney.length) {
    reasons.push({ kind: 'mapMoney', label: `같은 항목 금액이 달라요 (${mapMoney.slice(0, 3).join(', ')}) — 고른 쪽 금액이 남습니다` });
  }
  if (mapOnly.length) {
    reasons.push({ kind: 'mapOnly', label: `한쪽에만 있는 항목이 있어요 (${mapOnly.slice(0, 3).join(', ')}) — 합치면 양쪽 항목이 모두 남습니다 — 한쪽에서 지운 항목이면 합친 뒤 다시 지워 주세요` });
  }
  // 라운드772: 지급·게이트·안전 체크 해제가 OR 병합으로 되살아났다.
  // 체크 상태 차이를 사유로 보여 주고 고른 쪽(명시 해제 포함)을 존중한다.
  const checkState = (c) => stable({
    gates: gatesToMap(c?.gates), evidence: checksToMap(c?.evidence),
    safety: checksToMap(c?.safetyChecks), finish: checksToMap(c?.finishChecks),
    order: checksToMap(c?.orderChecks),
  });
  if (checkState(a) !== checkState(b)) {
    reasons.push({ kind: 'checks', label: '게이트·안전·마무리 체크 상태가 달라요 — 고른 쪽 체크 상태가 남습니다 (해제한 체크는 되살리지 않습니다)' });
  }
  const tombstonedPresent = killedIn(b, tombA) + killedIn(a, tombB);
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
// 라운드902: 현장 삭제 기록 칸 변형(case_id/key/ref/uid/아이디·deleted_at/
// when/삭제일)과 'c1:2026-12-10' 문자열 표기도 같은 삭제다.
const deletedCaseFieldsOf = (x) => {
  if (typeof x === 'string') {
    const m = x.match(/^(.+?)[:|](.+)$/);
    if (m && tombTs(m[2].trim()) !== null) return { id: m[1], at: m[2].trim() };
    return { id: x, at: '' };
  }
  if (typeof x === 'number') return { id: x, at: '' };
  return {
    id: x?.id ?? x?.caseId ?? x?.case_id ?? x?.key ?? x?.ref ?? x?.uid
      ?? x?.uuid ?? x?.아이디 ?? x?.현장id,
    at: x?.at ?? x?.deletedAt ?? x?.removedAt ?? x?.date ?? x?.time
      ?? x?.timestamp ?? x?.ts ?? x?.deleted_at ?? x?.removed_at ?? x?.when
      ?? x?.deletedOn ?? x?.삭제일 ?? x?.삭제시각,
  };
};
const tombstoneIds = (list) => new Set((Array.isArray(list) ? list
  : (list && typeof list === 'object' ? Object.keys(list) : []))
  .map((x) => idOf(deletedCaseFieldsOf(x).id))
  .filter(Boolean)); // 라운드742 객체맵 삭제 기록도 읽는다
// 라운드772: 삭제 뒤에 다시 만든 현장(createdAt가 삭제일보다 늦음)까지
// 옛 삭제 표시가 억제·삭제 전파했다 — 삭제일과 만든 날을 비교한다.
const tombstoneAtById = (list) => {
  const rows = Array.isArray(list) ? list
    : (list && typeof list === 'object'
      ? Object.entries(list).map(([k, v]) => (v && typeof v === 'object' ? { id: k, ...v } : { id: k, at: v }))
      : []);
  const out = new Map();
  for (const x of rows) {
    const fields = deletedCaseFieldsOf(x);
    const id = idOf(fields.id);
    if (!id) continue;
    const rawAt = fields.at;
    const ts = tombTs(rawAt);
    const hasTime = rawAt instanceof Date
      || (typeof rawAt === 'number' && Math.abs(rawAt) >= 1e9)
      || (typeof rawAt === 'string' && /T|\d{1,2}시|\d{1,2}:\d{2}/.test(rawAt));
    const prev = out.get(id);
    if (!prev || (ts !== null && (prev.ts === null || ts > prev.ts))) out.set(id, { ts, hasTime });
  }
  return out;
};
const recreatedAfterDelete = (c, atById) => {
  const deleted = atById.get(c?.id);
  const deletedTs = deleted?.ts;
  const createdTs = tombTs(c?.createdAt);
  if (deletedTs === null || deletedTs === undefined || createdTs === null) return false;
  if (createdTs > deletedTs) return true;
  // 라운드782: 삭제 시각은 정밀한데 만든 날이 날짜만이고 같은 날이면
  // 순서를 알 수 없다 — 같은 날 다시 만든 현장을 억제하지 않는다.
  // 양쪽 다 날짜만이면 기존대로 삭제가 이긴다(라운드742).
  if (!deleted.hasTime) return false;
  const createdDateOnly = typeof c?.createdAt === 'string'
    && /^\d{4}[-./]\d{1,2}[-./]\d{1,2}$/.test(c.createdAt.trim().normalize('NFKC'));
  if (!createdDateOnly) return false;
  const kstDay = (ts) => new Date(ts + 9 * 3600000).toISOString().slice(0, 10);
  return kstDay(createdTs) === kstDay(deletedTs);
};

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
  // 라운드802: id 없는 현장은 병합에서 통째로 버려져 입금이 사라졌다 —
  // 돈·기록이 있는 id 없는 현장은 내용 해시로 결정적 id를 줘서 살린다.
  // (제목만 있는 빈 껍데기는 기존대로 제외한다.)
  for (const raw of rows.filter((x) => x && typeof x === 'object' && !Array.isArray(x))) {
    let id = idOf(raw.id);
    if (!id && !hasMoney(raw)) continue;
    if (!id) {
      const { updatedAt: _u, id: _i, ...seedRest } = raw;
      let h = 0x811c9dc5;
      const seed = stable(seedRest);
      for (let i = 0; i < seed.length; i += 1) { h ^= seed.charCodeAt(i); h = Math.imul(h, 0x01000193); }
      id = `case-h${(h >>> 0).toString(36)}`;
    }
    const c = raw.id === id ? raw : { ...raw, id };
    const prev = byId.get(id);
    if (!prev) { byId.set(id, c); continue; }
    const score = (x) => { const m = caseMoneySummary(x); return m.paymentCount * 1000 + m.agreedCount * 100 + m.versionCount * 10 + m.recordCount + (m.calledPrice > 0 ? 1 : 0) + (m.actualsMan > 0 ? 1 : 0); };
    const richerFirst = score(c) > score(prev)
      || (score(c) === score(prev) && String(c.updatedAt || '') > String(prev.updatedAt || ''));
    byId.set(id, richerFirst ? unionAppendOnly(c, prev, { dedupe: true }) : unionAppendOnly(prev, c, { dedupe: true }));
  }
  return [...byId.values()];
}

export function analyzeMerge(currentCases = [], incomingCases = [], { deletedHere = [], deletedThere = [] } = {}) {
  const delHere = tombstoneIds(deletedHere);
  const delThere = tombstoneIds(deletedThere);
  const delHereAt = tombstoneAtById(deletedHere);
  const delThereAt = tombstoneAtById(deletedThere);
  const current = dedupeCases(currentCases);
  const incoming = dedupeCases(incomingCases);
  const inById = new Map(incoming.map((c) => [c.id, c]));
  const curIds = new Set(current.map((c) => c.id));
  const addedAll = incoming.filter((c) => !curIds.has(c.id));
  const added = addedAll.filter((c) => !(delHere.has(c.id) && !recreatedAfterDelete(c, delHereAt) && !hasMoney(c)));
  const suppressedDeleted = addedAll.filter((c) => delHere.has(c.id) && !recreatedAfterDelete(c, delHereAt) && !hasMoney(c));
  const onlyHereAll = current.filter((c) => !inById.has(c.id));
  const onlyHere = onlyHereAll.filter((c) => !(delThere.has(c.id) && !recreatedAfterDelete(c, delThereAt) && !hasMoney(c)));
  const removedByDelete = onlyHereAll.filter((c) => delThere.has(c.id) && !recreatedAfterDelete(c, delThereAt) && !hasMoney(c));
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
  for (const c of addedAll.filter((x) => delHere.has(x.id) && !recreatedAfterDelete(x, delHereAt) && hasMoney(x))) {
    conflicts.push({ id: c.id, title: c.title || '현장', reasons: [{ kind: 'deleted', label: '이 폰에서 지웠던 현장인데 다른 쪽에 입금·합의 기록이 있어요 — 살려 둘지 확인하세요 (합치면 살려 둡니다)' }], current: caseMoneySummary(null), incoming: caseMoneySummary(c) });
  }
  for (const c of onlyHereAll.filter((x) => delThere.has(x.id) && !recreatedAfterDelete(x, delThereAt) && hasMoney(x))) {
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
function unionAppendOnly(chosen, other, { explicitChoice = false, dedupe = false } = {}) {
  if (!other || chosen === other) return chosen;
  // 라운드782: 빈 목록·빈 맵·비운 스칼라·전부 해제 게이트가 합집합/채움으로
  // 되살아났다. 단 정화된 본의 기본값 빈칸까지 삭제로 보면 다른 폰 기록이
  // 사라지므로(라운드571·661·723), 명시 선택이거나 고른 쪽이 더 최신이거나
  // 양쪽 다 수정 시각이 없을 때만 비움을 삭제로 존중한다.
  const chosenTs = tombTs(chosen.updatedAt);
  const otherTs = tombTs(other.updatedAt);
  const chosenNewer = chosenTs !== null && (otherTs === null || chosenTs > otherTs);
  const chosenClears = !dedupe && (explicitChoice || chosenNewer
    || (chosenTs === null && otherTs === null));
  const isEmptyList = (v) => Array.isArray(v) && v.length === 0;
  const isEmptyMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
    && Object.keys(v).length === 0;
  const clearedList = (key) => chosenClears && key in chosen && isEmptyList(chosen[key]);
  const clearedMap = (key) => chosenClears && key in chosen && isEmptyMap(chosen[key]);
  // 라운드752: 양쪽 행에 확정 키(base/base-2…)를 심어 합집합 키를 맞춘다.
  // 생존본 id(base-2)와 id 없는 동일 기록 2건이 서로 다른 기록으로
  // 갈라져 건수가 불어나던 것 방지.
  const canon = (list, c) => canonicalRows(list, c?.[list]);
  const versionKey = (v) => trimId(v) || `${v?.sentAt || v?.at || ''}|${canonText(v?.label)}|${num(v?.finalPrice ?? v?.clientPrice)}`;
  const photoKey = (ph) => trimId(ph) || `${canonText(ph?.name)}|${String(ph?.dataUrl || '').length}|${String(ph?.dataUrl || '').slice(-32)}`;
  // 라운드732: id 없는 동일 기록 2건이 키 하나로 붕괴했다 — 건수까지 세는
  // 다중집합 합집합으로 바꾼다(양쪽 건수 중 많은 쪽). 같은 id·다른 내용은
  // 금액 정정일 수 있어, 수정 시각이 더 늦은 쪽이 이긴다(없으면 고른 쪽).
  // 라운드772: 같은 id 돈 기록 정정은 안내문구대로 고른 쪽이 남는다 —
  // 늦은 updatedAt가 사용자 선택을 덮지 않는다 (chosenWins).
  const union = (a, b, key, chosenWins = false) => {
    const list = [...asList(a)];
    const chosenIdxByKey = new Map();
    list.forEach((item, i) => {
      const k = key(item);
      if (!chosenIdxByKey.has(k)) chosenIdxByKey.set(k, []);
      chosenIdxByKey.get(k).push(i);
    });
    // 라운드792: 같은 id 기록의 합의 표시·종류·메모·날짜 정정이 고른 쪽
    // 행째로 사라졌다. 명시 선택이 아니면 최신 행을 바탕으로 하되 돈 칸
    // (금액·수량·줄)은 고른 쪽을 유지한다. 사진 본문은 비워진 쪽
    // (저장 공간 절단)이 본문 있는 쪽을 이기지 않는다.
    const MONEY_ROW_FIELDS = ['amount', 'clientDelta', 'finalPrice', 'clientPrice',
      'wageMan', 'amountMan', 'costMan', 'wage', 'unit', 'qty', 'people', 'days', 'lines'];
    const mergeMatched = (x, y) => {
      if (!x || !y || typeof x !== 'object' || typeof y !== 'object') return x;
      if ('dataUrl' in x || 'dataUrl' in y) {
        const xBody = typeof x.dataUrl === 'string' && x.dataUrl !== '';
        const yBody = typeof y.dataUrl === 'string' && y.dataUrl !== '';
        if (xBody !== yBody) {
          const full = xBody ? x : y;
          const out = { ...(recordTs(y) > recordTs(x) ? y : x), dataUrl: full.dataUrl };
          delete out.strippedForStorage;
          return out;
        }
      }
      if (explicitChoice || !(recordTs(y) > recordTs(x)) || stable(x) === stable(y)) return x;
      const out = { ...y };
      MONEY_ROW_FIELDS.forEach((f) => { if (f in x) out[f] = x[f]; });
      if ('id' in x) out.id = x.id;
      return out;
    };
    const seenOther = new Map();
    for (const item of asList(b)) {
      const k = key(item);
      const occurrence = seenOther.get(k) || 0;
      seenOther.set(k, occurrence + 1);
      const idxs = chosenIdxByKey.get(k) || [];
      if (occurrence < idxs.length) {
        const idx = idxs[occurrence];
        if (chosenWins) {
          list[idx] = mergeMatched(list[idx], item);
        } else if (item && typeof item === 'object' && list[idx] && typeof list[idx] === 'object'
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
  const quoteVersions = union(canon('quoteVersions', chosen), canon('quoteVersions', other), versionKey, true) // 라운드772 같은 id 판 금액은 고른 쪽
    .map((v) => (v && typeof v === 'object' && v.lines && typeof v.lines === 'object' && !Array.isArray(v.lines)
      ? { ...v, lines: asList(v.lines) } : v));
  const photos = union(canon('photos', chosen), canon('photos', other), photoKey, true);
  // 라운드155: 손님 연락 기록도 쌓이는 기록이라 어느 쪽을 골라도 합쳐 남긴다.
  const contactLog = union(canon('contactLog', chosen), canon('contactLog', other), (x) => trimId(x) || `${canonDateKey(x?.date)}|${canonText(x?.kind)}|${canonText(x?.memo)}`, true);
  // 라운드166: 폐기물 반출 기록도 쌓이는 기록이라 합집합으로 남긴다.
  const wasteLog = union(canon('wasteLog', chosen), canon('wasteLog', other), (x) => trimId(x) || `${canonDateKey(x?.date)}|${canonText(x?.vehicle)}|${x?.trips || ''}|${num(x?.costMan)}`, true);
  // 라운드171~175: 운영 기록도 쌓이는 기록이라 합집합으로 남긴다.
  // 완료·지급·반납·계약 표시가 한쪽에만 있으면 그 표시를 살린다.
  // 라운드732: id 없는 동일 기록 건수 보존 + 같은 id 정정은 최신 시각 우선.
  const unionDone = (a, b, flag) => {
    const dateFields = ['doneDate', 'paidDate', 'returnedDate', 'receivedDate', 'usedDate'];
    // 라운드782: 같은 id 돈 기록(임금·반품액 등)은 안내 문구대로 고른 쪽
    // 금액이 남는다 — 늦은 updatedAt가 선택을 덮지 않는다. 돈 칸이 아닌
    // 메모 등은 최신 행을 바탕으로 하되 돈 칸만 고른 쪽으로 되돌린다.
    const MONEY_FIELDS = ['wageMan', 'amountMan', 'costMan', 'amount', 'clientDelta',
      'finalPrice', 'clientPrice', 'wage', 'unit'];
    const mergePair = (x, y) => {
      const newerRow = recordTs(y) > recordTs(x) ? y : x;
      const baseRow = { ...newerRow };
      MONEY_FIELDS.forEach((f) => { if (f in x) baseRow[f] = x[f]; });
      if (!!x[flag] !== !!y[flag]) {
        // 고른 쪽 표시가 참이면 참. 고른 쪽이 해제(false)이고 그 행에 수정
        // 시각이 있으면 같은 날 해제까지 존중한다(라운드782). 수정 시각이
        // 없는 해제는 기본값일 수 있어 기존대로 표시를 살린다(라운드772).
        if (x[flag]) {
          const out = { ...baseRow, [flag]: true };
          dateFields.forEach((f) => { if (x[f]) out[f] = x[f]; });
          return out;
        }
        if (flag in x && recordTsValue(x) !== null) {
          const out = { ...baseRow, [flag]: false };
          dateFields.forEach((f) => { delete out[f]; });
          return out;
        }
      }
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
  const defectLog = unionDone(canon('defectLog', chosen), canon('defectLog', other), 'done');
  const materialReturns = unionDone(canon('materialReturns', chosen), canon('materialReturns', other), 'done');
  const crewLog = unionDone(canon('crewLog', chosen), canon('crewLog', other), 'paid');
  const equipmentLog = unionDone(canon('equipmentLog', chosen), canon('equipmentLog', other), 'returned');
  const referralLog = unionDone(canon('referralLog', chosen), canon('referralLog', other), 'converted');
  // 라운드176~179: 경쟁 견적·방문 예약·재고·차량 기록도 합집합 (완료·사용 표시 보존)
  const competitorQuotes = unionDone(canon('competitorQuotes', chosen), canon('competitorQuotes', other), 'done');
  const visitLog = unionDone(canon('visitLog', chosen), canon('visitLog', other), 'done');
  const stockLog = unionDone(canon('stockLog', chosen), canon('stockLog', other), 'used');
  const vehicleLog = unionDone(canon('vehicleLog', chosen), canon('vehicleLog', other), 'done');
  // 라운드181~184: 일지·선택 옵션·자재 사양·중단 기록도 합집합 (재개 표시 보존)
  const diaryLog = unionDone(canon('diaryLog', chosen), canon('diaryLog', other), 'done');
  const optionLog = unionDone(canon('optionLog', chosen), canon('optionLog', other), 'done');
  const materialSpecLog = unionDone(canon('materialSpecLog', chosen), canon('materialSpecLog', other), 'done');
  const delayLog = unionDone(canon('delayLog', chosen), canon('delayLog', other), 'resumed');
  // 라운드187~189: 마무리 체크·열쇠·서류 기록도 합집합 (반납 표시 보존)
  const finishChecks = (() => {
    if (clearedMap('finishChecks')) return {};
    const mergedChecks = mergeFinishChecks(checksToMap(chosen.finishChecks), checksToMap(other.finishChecks));
    // 라운드772: 고른 쪽 명시 해제({done:false})는 되살리지 않는다.
    // 라운드852: 단 고른 쪽이 더 오래된 본이면 false는 기본값일 수 있어
    // 다른 폰의 체크를 지우지 않는다 (증거·발주 체크와 같은 규칙).
    if (chosenClears) {
      for (const [k, v] of Object.entries(checksToMap(chosen.finishChecks))) {
        if (v === false || (v && typeof v === 'object' && v.done === false)) delete mergedChecks[k];
      }
    }
    return mergedChecks;
  })();
  const keyLog = unionDone(canon('keyLog', chosen), canon('keyLog', other), 'returned');
  const docLog = unionDone(canon('docLog', chosen), canon('docLog', other), 'done');
  // 라운드191~195: 민원·협력업체·예약·납품 기록도 합집합 (처리·받음 표시 보존)
  const complaintLog = unionDone(canon('complaintLog', chosen), canon('complaintLog', other), 'done');
  const partnerLog = unionDone(canon('partnerLog', chosen), canon('partnerLog', other), 'done');
  const accessLog = unionDone(canon('accessLog', chosen), canon('accessLog', other), 'done');
  const deliveryLog = unionDone(canon('deliveryLog', chosen), canon('deliveryLog', other), 'received');
  // 라운드563: 입금·합의 추가금·추가작업도 돈 기록이라 합집합으로 남긴다.
  // 예전에는 어느 쪽을 골라도 다른 폰에서 적은 입금이 사라져 잔금을 다시
  // 청구할 수 있었다. 같은 id는 고른 쪽 값이 이긴다(금액 수정 반영).
  // 라운드772: id 없는 입금의 순번 id(pay-0/pay-1)는 폰마다 어긋나 계약금이
  // 사라지고 잔금이 이중합산됐다 — 순번 id는 내용키로 합집합한다.
  const paymentKey = (x) => {
    const id = trimId(x);
    return id && !/^pay-\d+$/.test(id) ? id
      : `content:${canonDateKey(x?.date)}|${num(x?.amount)}|${canonText(x?.memo)}|${x?.kind || ''}`; // 라운드802 금액·902 날짜 표기 통일
  };
  let paymentsLog = union(canon('paymentsLog', chosen), canon('paymentsLog', other), paymentKey, true);
  // 내용키로 합친 순번 id가 겹치면(pay-0 두 건) 빈 순번으로 재배정한다.
  {
    const seenPayIds = new Set();
    paymentsLog = paymentsLog.map((x) => {
      const id = trimId(x);
      if (!id || !seenPayIds.has(id)) { if (id) seenPayIds.add(id); return x; }
      if (!/^pay-\d+$/.test(id)) return x;
      let n = 0;
      while (seenPayIds.has(`pay-${n}`)) n += 1;
      seenPayIds.add(`pay-${n}`);
      return { ...x, id: `pay-${n}` };
    });
  }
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
  // 라운드732: 삭제 표시된 입금은 잔여 paidAmount로도 되살아나면 안 된다.
  const allTombs = [...tombstonesOf(chosen), ...tombstonesOf(other)];
  const tombMap = tombMapOf(allTombs);
  // 라운드752: 합집합 입금도 다중집합으로 지운 뒤 합계를 낸다 —
  // 지운 복사본이 잔여 paidAmount로 되살아나던 것 방지.
  const paymentsLive = applyTombstones('paymentsLog', paymentsLog, tombMap).live;
  const unionPaid = normalizePaymentLog(paymentsLive).reduce((sum, x) => sum + x.amount, 0);
  // 라운드752: 누적값 스냅샷(paidAmount)에 지운 상세 입금이 들어 있으면
  // 잔여로 되살아난다 — 스냅샷 초과분에서 지운 상세 금액만큼 뺀다.
  const killedPaid = Math.max(0, normalizePaymentLog(paymentsLog).reduce((s, x) => s + x.amount, 0) - unionPaid);
  const effectivePaid = (c) => {
    const withTombs = { ...c, deletedRecords: [...tombMap.values()].map(tombShape) };
    const total = paidOf(withTombs);
    const liveLogSum = normalizePaymentLog(applyTombstones('paymentsLog', asList(c?.paymentsLog), tombMap).live)
      .reduce((s, x) => s + x.amount, 0);
    const snapshotExcess = Math.max(0, total - liveLogSum);
    return total - Math.min(snapshotExcess, killedPaid);
  };
  // 라운드732: 양쪽 다 상세 원장인데 같은 id 금액만 정정된 경우, 큰 쪽 총액에
  // 맞추는 잔여가 정정 차액을 되살렸다. 잔여는 누적값 스냅샷·옛 paidAmount가
  // 있을 때만 채운다.
  const needsResidual = (snapshotOnly(chosen) && hasDetailed(other))
    || (snapshotOnly(other) && hasDetailed(chosen))
    || num(chosen?.paidAmount) > 0 || num(other?.paidAmount) > 0;
  const paidAmount = needsResidual
    ? Math.max(0, Math.round((Math.max(effectivePaid(chosen), effectivePaid(other)) - unionPaid) * 10) / 10)
    : 0;
  const changeLogs = union(canon('changeLogs', chosen), canon('changeLogs', other), (x) => trimId(x) || `${canonDateKey(x?.date)}|${num(x?.amount)}|${canonText(x?.text || x?.memo)}`, true);
  // 라운드723: extraWorks는 문자열 목록이라 객체 키로 합치면 전부 같은 키가 돼
  // 첫 항목만 남았다 — 문자열 자체를 키로 쓴다.
  const worksList = (v) => (v && typeof v === 'object' && !Array.isArray(v)
    && Object.values(v).every((x) => typeof x === 'boolean' || typeof x === 'string') ? scopeList(v) : v);
  const extraWorks = clearedList('extraWorks') ? []
    : union(canonicalRows('extraWorks', worksList(chosen.extraWorks)), canonicalRows('extraWorks', worksList(other.extraWorks)), (x) => (typeof x === 'string' ? `s:${canonText(x)}` : trimId(x) || `${canonText(x?.label || x?.name)}|${num(x?.amount)}`), true);
  // 라운드571: 합의 추가작업 줄(extraLines)도 돈 기록이라 합집합. 인원 계획·
  // 직접 체크·변경 일지도 기록이라 함께 남긴다(범위 설정 subScopes·제외 목록은
  // 설정이라 고른 쪽을 따른다).
  const extraLines = union(canon('extraLines', chosen), canon('extraLines', other), (x) => trimId(x) || `${canonText(x?.name)}|${num(x?.amount)}`, true);
  const crew = clearedList('crew') ? []
    : union(canon('crew', chosen), canon('crew', other), (x) => trimId(x) || `${canonText(x?.role || x?.name)}|${x?.people || ''}|${x?.days || ''}`, true);
  const customChecklist = clearedList('customChecklist') ? []
    : union(canon('customChecklist', chosen), canon('customChecklist', other), (x) => trimId(x) || `${canonText(x?.label || x?.text)}`, true);
  // 라운드772: editJournal 키에 before/after 포함 (같은 시각 연속 수정 붕괴 방지)
  const editJournal = union(canon('editJournal', chosen), canon('editJournal', other),
    (x) => trimId(x) && !String(trimId(x)).includes('|') ? trimId(x)
      : `${x?.at || ''}|${canonText(x?.label)}|${stable(x?.before ?? null)}|${stable(x?.after ?? null)}`, true);
  // 라운드661~663: 객체맵 기록(발주 체크·답사 금액·줄수정·증거·게이트)이
  // 합집합 대상이 아니어서 다른 폰에서 체크·수정한 기록이 사라졌다.
  // 라운드732: 맵 기록이 배열형([{id,...}])으로 오면 {...배열}이 숫자 키 맵이 됐다.
  const mapOf = (v) => {
    if (Array.isArray(v)) {
      const out = {};
      v.forEach((x) => {
        if (typeof x === 'string' && canonText(x) && !DANGEROUS_KEYS.has(canonText(x))) out[canonText(x)] = true;
        else if (x && typeof x === 'object' && trimId(x) && !DANGEROUS_KEYS.has(trimId(x))) out[trimId(x)] = x;
      });
      return out;
    }
    if (!v || typeof v !== 'object') return {};
    return Object.fromEntries(Object.entries(v)
      .filter(([k]) => !DANGEROUS_KEYS.has(canonText(k)))
      .map(([k, val]) => [canonText(k), val]));
  };
  const unionMap = (a, b) => ({ ...mapOf(b), ...mapOf(a) });
  // 라운드772: 체크 해제가 OR 병합으로 되살아났다. 고른 쪽에 명시된 키
  // (false 포함)는 고른 쪽이 이기고, 고른 쪽에 없는 키만 다른 쪽에서 가져온다.
  const chosenOrder = checksToMap(chosen.orderChecks);
  const otherOrder = checksToMap(other.orderChecks);
  const orderChecks = clearedMap('orderChecks') ? {} : unionMap(chosenOrder, otherOrder);
  const surveyAmounts = clearedMap('surveyAmounts') ? {} : unionMap(chosen.surveyAmounts, other.surveyAmounts);
  const lineEdits = clearedMap('lineEdits') ? {} : unionMap(chosen.lineEdits, other.lineEdits);
  // 라운드822: 줄수정·답사금액 0(기본값)이 다른 폰의 금액을 덮었다.
  if (!chosenClears) {
    for (const [k, v] of Object.entries(mapOf(other.surveyAmounts))) {
      // 라운드852: 답사금액도 감액(음수)은 기본값이 아니고, 0 기본값은
      // 다른 폰 감액으로도 채운다 (줄수정과 같은 규칙).
      if (num(surveyAmounts[k]) === 0 && num(v) !== 0) surveyAmounts[k] = v;
    }
    for (const [k, v] of Object.entries(mapOf(other.lineEdits))) {
      const amount = (x) => {
        if (!x || typeof x !== 'object') return num(x);
        const a = num(x.amount); const d = num(x.clientDelta);
        return a !== 0 ? a : d;
      };
      // 라운드842: 음수 줄수정(감액)과 종류가 감소인 0원 수정은 기본값이
      // 아니다 — 다른 폰 양수값으로 덮으면 감액이 사라져 견적이 올랐다.
      // 반대로 고른 쪽 0 기본값은 다른 폰 감액 수정으로도 채운다.
      // 라운드852: minus/discount/감액/할인/차감 종류와 clientDelta에만
      // 적힌 감액도 같은 감액이다.
      const chosenEdit = lineEdits[k];
      const DECREASE_KINDS = ['decrease', 'minus', 'discount', 'deduct', 'subtraction', 'down', '감액', '할인', '차감', '마이너스'];
      const chosenIsDecrease = amount(chosenEdit) < 0
        || (chosenEdit && typeof chosenEdit === 'object'
          && (num(chosenEdit.amount) < 0 || num(chosenEdit.clientDelta) < 0
            || DECREASE_KINDS.includes(String(chosenEdit.kind || chosenEdit.type || '').trim().toLowerCase())));
      if (!chosenIsDecrease && amount(chosenEdit) === 0 && amount(v) !== 0) lineEdits[k] = v;
    }
  }
  const chosenEvidence = mapOfEvidence(chosen.evidence);
  const otherEvidence = mapOfEvidence(other.evidence);
  const evidence = clearedMap('evidence') ? {}
    : { ...otherEvidence, ...chosenEvidence };
  const chosenGates = gatesToMap(chosen.gates);
  const otherGates = gatesToMap(other.gates);
  // 라운드782 게이트 재설계: 정화된 본의 false는 기본값일 수 있어(라운드661
  // 양쪽 서로 다른 게이트만 켠 본 합집합) 전부 채워진 맵의 개별 false는
  // 고른 쪽이 더 최신이거나 명시 선택일 때만 해제로 본다. 단 게이트를
  // 전부 끈 본(전부 해제)·부분 맵의 명시 false는 같은 날·시각 없음이어도
  // 해제로 존중한다 — 해제 부활이 게이트 소실보다 위험하다.
  const GATE_KEYS = ['deposit', 'midPaid', 'strip', 'primer', 'dry', 'demo', 'water', 'gas',
    'measure', 'separate', 'plan', 'evidence', 'donePhoto', 'defect', 'balancePaid'];
  const allGatesOff = GATE_KEYS.every((k) => k in chosenGates && !chosenGates[k])
    && ['notice', 'protect', 'neighbor', 'ladder'].every((k) => !chosenGates.lift?.[k])
    && ['level', 'h24', 'beforeDrain'].every((k) => !chosenGates.waterproof?.checks?.[k])
    && !chosenGates.waterproof?.belowOk;
  // 라운드892: 부분 맵의 false({deposit:false})도 고른 쪽이 더 오래된
  // 본이면 기본값일 수 있다 — 다른 폰이 더 최신이면 켠 게이트를 살린다
  // (명시 선택·고른 쪽 최신·시각 없음에서는 기존대로 해제를 존중).
  const otherNewer = !dedupe && !explicitChoice
    && chosenTs !== null && otherTs !== null && otherTs > chosenTs;
  const gateBool = (chosenMap, otherMap, k, fullKeys) => {
    if (!(k in chosenMap)) return !!otherMap?.[k];
    if (chosenMap[k]) return true;
    const fullMap = fullKeys.every((key) => key in chosenMap);
    if (!fullMap) return otherNewer ? !!otherMap?.[k] : false;
    return !dedupe && (explicitChoice || chosenNewer || allGatesOff) ? false : !!otherMap?.[k];
  };
  const gates = { ...otherGates, ...chosenGates };
  Object.keys(gates).forEach((k) => {
    if (k === 'lift' || k === 'waterproof') return;
    if (typeof chosenGates?.[k] === 'boolean' || typeof otherGates?.[k] === 'boolean') {
      gates[k] = gateBool(chosenGates, otherGates, k, GATE_KEYS);
    }
  });
  gates.lift = { ...(otherGates?.lift || {}), ...(chosenGates?.lift || {}) };
  Object.keys(gates.lift).forEach((k) => {
    gates.lift[k] = gateBool(chosenGates?.lift || {}, otherGates?.lift || {}, k,
      ['notice', 'protect', 'neighbor', 'ladder']);
  });
  const wpA = chosenGates?.waterproof || {}; const wpB = otherGates?.waterproof || {};
  gates.waterproof = { ...wpB, ...wpA, startedAt: wpA.startedAt || wpB.startedAt || '',
    belowOk: gateBool(wpA, wpB, 'belowOk', ['belowOk', 'startedAt', 'checks']),
    checks: { ...(wpB.checks || {}), ...(wpA.checks || {}) } };
  Object.keys(gates.waterproof.checks).forEach((k) => {
    gates.waterproof.checks[k] = gateBool(wpA.checks || {}, wpB.checks || {}, k,
      ['level', 'h24', 'beforeDrain']);
  });
  const thanksSentDate = chosenNewer && 'thanksSentDate' in chosen && !chosen.thanksSentDate
    ? ''
    : [chosen.thanksSentDate || '', other.thanksSentDate || ''].sort().pop() || '';
  // 만족도는 점수·후기 표시가 있는 쪽을 살린다. 단 고른 쪽이 명시로 비운
  // 경우(점수 0·후기 해제 + 최신/명시 선택)는 지움을 존중한다(라운드782).
  const satOf = (c) => (c?.satisfaction && typeof c.satisfaction === 'object' ? c.satisfaction : {});
  const satScore = (v) => ((typeof v.score === 'number' || typeof v.score === 'string') && Number(v.score) > 0 ? 2 : 0) + (v.reviewDone ? 1 : 0) + (v.reviewAskedDate ? 1 : 0);
  let satisfaction = chosenNewer && chosen.satisfaction && typeof chosen.satisfaction === 'object'
    && 'score' in chosen.satisfaction && !(Number(chosen.satisfaction.score) > 0)
    && !chosen.satisfaction.reviewDone
    ? satOf(chosen)
    : (satScore(satOf(other)) > satScore(satOf(chosen)) ? satOf(other) : satOf(chosen));
  // 라운드872: 점수·후기 표시가 같으면 고른 쪽 빈 메모·문의일이 다른 폰의
  // 만족 메모·문의일을 덮어 사라졌다 — 비움을 명시한 경우가 아니면 빈 칸만 채운다.
  if (!chosenClears) {
    const otherSat = satOf(other);
    const filledSat = { ...satisfaction };
    for (const k of ['memo', 'askedDate', 'reviewAskedDate']) {
      if (!(typeof filledSat[k] === 'string' && filledSat[k].trim() !== '')
        && typeof otherSat[k] === 'string' && otherSat[k].trim() !== '') filledSat[k] = otherSat[k];
    }
    satisfaction = filledSat;
  }
  // 라운드167: 안전 점검은 한쪽 체크가 사라지지 않게 합친다.
  // 라운드772: 단, 고른 쪽이 전부 해제(빈 맵)거나 명시 해제({done:false})면
  // 되살리지 않는다 — 거짓 안전 기록이 체크 소실보다 위험하다.
  const safetyChecks = (() => {
    const rawChosen = chosen.safetyChecks;
    // 라운드852: 빈 맵·명시 false도 고른 쪽이 비움을 명시한 경우에만
    // 해제로 본다 — 오래된 본의 기본값이 다른 폰 안전 체크를 지웠다.
    if (chosenClears && rawChosen && typeof rawChosen === 'object' && !Object.keys(rawChosen).length) return {};
    const mergedChecks = mergeSafetyChecks(checksToMap(chosen.safetyChecks), checksToMap(other.safetyChecks));
    if (chosenClears) {
      for (const [k, v] of Object.entries(checksToMap(chosen.safetyChecks))) {
        if (v === false || (v && typeof v === 'object' && v.done === false)) delete mergedChecks[k];
      }
    }
    return mergedChecks;
  })();
  // 라운드732: 범위 목록 객체맵 변환 + 철거 항목 합집합 + 삭제 표시 전파.
  // 라운드812: 고른 쪽이 더 오래된 본의 빈 범위 목록이 다른 폰의 선택·제외
  // 범위를 덮어 견적 범위가 사라졌다 — 비움을 명시한 경우가 아니면 채운다.
  const fillScopeList = (chosenList, otherList) => {
    const chosenScopes = scopeList(chosenList);
    return !chosenClears && !chosenScopes.length ? scopeList(otherList) : chosenScopes;
  };
  const subScopes = fillScopeList(chosen.subScopes, other.subScopes);
  const excludedScopes = fillScopeList(chosen.excludedScopes, other.excludedScopes);
  const excludedWorks = fillScopeList(chosen.excludedWorks, other.excludedWorks);
  // 라운드822: 제외 항목(excludedItems)만 채움에서 빠져 다른 폰의 제외가 사라졌다.
  const excludedItems = fillScopeList(chosen.excludedItems, other.excludedItems);
  const demoItems = (c) => asList(c?.demolition?.items).map((x) => (typeof x === 'string' ? { id: x } : x));
  const demolition = (chosen.demolition || other.demolition)
    ? { ...(other.demolition || {}), ...(chosen.demolition || {}),
      items: chosenClears && isEmptyList(chosen.demolition?.items) ? []
        : applyTombstones('demolition.items', union(canonicalRows('demolition.items', demoItems(chosen)), canonicalRows('demolition.items', demoItems(other)), (x) => trimId(x) || `${canonText(x?.label || x?.name)}`, true), tombMap).live }
    : chosen.demolition;
  // 라운드742: 디자인 상세 기록도 합집합 + 삭제 표시 적용
  const design = (chosen.design || other.design)
    ? { ...(other.design || {}), ...(chosen.design || {}),
      details: chosenClears && isEmptyList(chosen.design?.details) ? []
        : applyTombstones('design.details', union(canonicalRows('design.details', chosen.design?.details), canonicalRows('design.details', other.design?.details), (x) => trimId(x) || `${canonText(x?.label || x?.name)}`, true), tombMap).live }
    : chosen.design;
  // 라운드772·782: 스칼라 돈값은 고른 쪽에 칸 자체가 없을 때만 다른 쪽
  // 값으로 채운다(조용한 소실 방지). 고른 쪽이 명시로 비운 값(''·0)은
  // 최신/명시 선택이면 지움을 존중한다 — 비운 협상가가 되살아나면 안 된다.
  const fillScalar = (hasChosen, chosenVal, otherVal) => {
    if (num(chosenVal) > 0) return chosenVal;
    if (hasChosen && chosenClears) return chosenVal;
    return num(otherVal) > 0 ? otherVal : chosenVal;
  };
  const negotiation = { ...(other.negotiation || {}), ...(chosen.negotiation || {}) };
  negotiation.proposal = fillScalar(!!chosen.negotiation && 'proposal' in chosen.negotiation,
    chosen.negotiation?.proposal, other.negotiation?.proposal);
  if ('finalMan' in negotiation || num(other.negotiation?.finalMan) > 0) {
    negotiation.finalMan = fillScalar(!!chosen.negotiation && 'finalMan' in chosen.negotiation,
      chosen.negotiation?.finalMan, other.negotiation?.finalMan);
  }
  const waste = { ...(other.waste || {}), ...(chosen.waste || {}) };
  waste.actualCost = fillScalar(!!chosen.waste && 'actualCost' in chosen.waste,
    chosen.waste?.actualCost, other.waste?.actualCost);
  if (!(num(chosen.waste?.actualCost) > 0) && num(waste.actualCost) > 0
    && other.waste?.applyActual !== undefined) {
    waste.applyActual = other.waste.applyActual;
  }
  const dispatch = { ...(other.dispatch || {}), ...(chosen.dispatch || {}) };
  dispatch.dayPay = fillScalar(!!chosen.dispatch && 'dayPay' in chosen.dispatch,
    chosen.dispatch?.dayPay, other.dispatch?.dayPay);
  const calledPrice = fillScalar('calledPrice' in chosen, chosen.calledPrice, other.calledPrice);
  const customClientPrice = fillScalar('customClientPrice' in chosen,
    chosen.customClientPrice, other.customClientPrice);
  // 라운드792: 정화 기본값(빈 실측·가견적 단계·기본 입금비율)이 다른 폰의
  // 채워진 값을 덮었다. 고른 쪽이 비움을 명시한 경우(chosenClears)가
  // 아니면 빈 칸만 다른 쪽 값으로 채운다.
  const actuals = (() => {
    const ca = chosen.actuals && typeof chosen.actuals === 'object' ? chosen.actuals : null;
    const oa = other.actuals && typeof other.actuals === 'object' ? other.actuals : null;
    if (!ca && !oa) return undefined;
    if (!ca) return chosenClears ? ca : oa;
    if (!oa || chosenClears) return ca;
    const out = { ...ca };
    for (const [k, v] of Object.entries(oa)) {
      if (k === 'identify') continue;
      // 라운드822: 실측 0(정화 기본값)이 다른 폰의 계약·정산 금액을 덮었다.
      if ((out[k] === undefined || out[k] === null || String(out[k]).trim() === ''
        || ((out[k] === 0 || out[k] === '0') && num(v) > 0))
        && v !== undefined && v !== null && String(v).trim() !== '') out[k] = v;
    }
    out.identify = { ...(oa.identify || {}), ...(ca.identify || {}) };
    return out;
  })();
  const STAGE_RANK = { prelim: 0, survey: 1, working: 2, balance: 3, closed: 4 };
  const COLLECTION_RANK = { deposit_wait: 0, deposit_paid: 1, mid_paid: 2, balance_wait: 3, settled: 4 };
  const stage = !chosenClears && (STAGE_RANK[other.stage] ?? -1) > (STAGE_RANK[chosen.stage] ?? -1)
    && (chosen.stage === undefined || chosen.stage === 'prelim') ? other.stage : chosen.stage;
  const collection = !chosenClears
    && (COLLECTION_RANK[other.collection] ?? -1) > (COLLECTION_RANK[chosen.collection] ?? -1)
    && (chosen.collection === undefined || chosen.collection === 'deposit_wait')
    ? other.collection : chosen.collection;
  const archived = !chosenClears && !chosen.archived && other.archived ? other.archived : chosen.archived;
  const paymentPlan = (() => {
    const cp = chosen.paymentPlan && typeof chosen.paymentPlan === 'object' ? chosen.paymentPlan : null;
    const op = other.paymentPlan && typeof other.paymentPlan === 'object' ? other.paymentPlan : null;
    if (!cp && !op) return undefined;
    const isDefault = cp && num(cp.deposit) === 30 && num(cp.mid) === 40 && num(cp.balance) === 30;
    return !chosenClears && op && (!cp || isDefault) ? op : cp;
  })();
  // 미리보기 사진 본문도 절단된 쪽이 본문 있는 쪽을 이기지 않는다.
  const preview = (() => {
    const cp = chosen.preview && typeof chosen.preview === 'object' ? chosen.preview : null;
    const op = other.preview && typeof other.preview === 'object' ? other.preview : null;
    if (!cp && !op) return undefined;
    const out = { ...(op || {}), ...(cp || {}) };
    for (const k of ['before', 'after']) {
      if (!(typeof out[k] === 'string' && out[k] !== '') && typeof op?.[k] === 'string' && op[k] !== '') {
        out[k] = op[k];
        delete out[`${k}StrippedForStorage`];
      }
    }
    return out;
  })();
  // 라운드802: 정화 기본값 빈칸(손님 이름·전화·규모·답사 답·식별 답)이
  // 다른 폰의 채워진 값을 덮어 연락처와 규모가 사라졌다. 고른 쪽이 비움을
  // 명시한 경우(chosenClears)가 아니면 빈 칸만 다른 쪽 값으로 채운다.
  const isEmptyVal = (v) => v === undefined || v === null
    || (typeof v === 'string' && v.trim() === '');
  const fillEmptyObj = (chosenObj, otherObj, unknownKeys = []) => {
    if (!chosenObj && !otherObj) return undefined;
    const co = chosenObj && typeof chosenObj === 'object' ? chosenObj : {};
    const oo = otherObj && typeof otherObj === 'object' ? otherObj : {};
    const out = { ...oo, ...co };
    for (const [k, v] of Object.entries(oo)) {
      const chosenVal = co[k];
      const chosenEmpty = isEmptyVal(chosenVal)
        // 라운드822: 0으로 채워진 기본값(직접계획 일당·폐기물 대수 등)이
        // 다른 폰의 채워진 값을 덮었다 — 고른 쪽이 오래된 본일 때만 채운다.
        || ((chosenVal === 0 || chosenVal === '0') && num(v) > 0)
        || (unknownKeys.includes(k) && chosenVal === 'unknown')
        || (chosenVal && typeof chosenVal === 'object' && !Array.isArray(chosenVal)
          && !Object.keys(chosenVal).length && v && typeof v === 'object' && Object.keys(v).length);
      if (!chosenEmpty) continue;
      if (isEmptyVal(v)) continue;
      if (typeof v === 'boolean' && k in co) continue; // 명시 false는 해제 답이다
      out[k] = v;
    }
    return out;
  };
  const filledScalars = {};
  let mergedSurvey; let mergedBathroom; let mergedKitchen; let mergedWallpaper;
  let mergedAsbestos; let mergedLifting; let mergedSubsidyApplicant; let mergedCustomPlan;
  let filledDemolition = demolition; let filledDesign = design;
  let filledWaste = waste; let filledDispatch = dispatch;
  if (!chosenClears) {
    for (const k of ['clientName', 'clientPhone', 'location', 'notes', 'supplement',
      'rawInput', 'ocrRaw', 'region', 'tradeName', 'materialSet', 'workDays',
      'distanceKm', 'startDate', 'contractDate', 'completedDate', 'quoteIssuedAt',
      'placeAnswer', 'place', 'placeInferred', 'createdAt', 'wasteVehicle']) { // 라운드872 추론 장소도 빈칸이면 채운다
      if (isEmptyVal(chosen[k]) && !isEmptyVal(other[k])) filledScalars[k] = other[k];
    }
    // 라운드822: 작업일수·이동거리 0과 기본 비율(공종 기본 마진·소개비 10%·
    // 예비비 미입력)이 다른 폰의 채워진 값을 덮어 견적이 되돌아갔다.
    for (const k of ['workDays', 'distanceKm']) {
      if (!(num(chosen[k]) > 0) && num(other[k]) > 0) filledScalars[k] = other[k];
    }
    const defaultMargin = TRADES[chosen.trade || other.trade]?.defaultMargin ?? 20;
    if (defaultMargin !== undefined
      && (isEmptyVal(chosen.marginRate) || num(chosen.marginRate) === defaultMargin)
      && num(other.marginRate) > 0 && num(other.marginRate) !== defaultMargin) {
      filledScalars.marginRate = other.marginRate;
    }
    if ((isEmptyVal(chosen.agencyFeeRate) || num(chosen.agencyFeeRate) === 10)
      && num(other.agencyFeeRate) !== 10
      && other.agencyFeeRate !== undefined && other.agencyFeeRate !== null && other.agencyFeeRate !== '') {
      filledScalars.agencyFeeRate = other.agencyFeeRate;
    }
    // 라운드832: 기본 예비비(6%)로 채워진 오래된 본이 다른 폰의 예비비를 덮었다.
    if ((chosen.bufferRate === undefined || chosen.bufferRate === null || chosen.bufferRate === ''
      || num(chosen.bufferRate) === DEFAULT_RATES.buffer)
      && other.bufferRate !== undefined && other.bufferRate !== null && other.bufferRate !== ''
      && num(other.bufferRate) !== DEFAULT_RATES.buffer) {
      filledScalars.bufferRate = other.bufferRate;
    }
    // 라운드832: 기본 지역(안동)·기본 규모단위·기본 단가표 스냅샷이 다른 폰의
    // 지역·단위(평↔㎡)·맞춤 단가를 덮어 견적이 통째로 되돌아갔다.
    if ((isEmptyVal(chosen.region) || String(chosen.region).trim() === '안동')
      && !isEmptyVal(other.region) && String(other.region).trim() !== '안동') {
      filledScalars.region = other.region;
    }
    const defaultUnit = TRADES[chosen.trade || other.trade]?.defaultUnit;
    if (defaultUnit && chosen.sizeUnit === defaultUnit && other.sizeUnit
      && other.sizeUnit !== defaultUnit && filledScalars.sizeUnit === undefined
      && (num(chosen.sizeValue) > 0 || num(other.sizeValue) > 0)) {
      filledScalars.sizeUnit = other.sizeUnit;
    }
    if (other.unitPriceSnapshot && typeof other.unitPriceSnapshot === 'object'
      && stable(other.unitPriceSnapshot) !== stable(DEFAULT_RATES)
      && (!chosen.unitPriceSnapshot || stable(chosen.unitPriceSnapshot) === stable(DEFAULT_RATES))) {
      filledScalars.unitPriceSnapshot = other.unitPriceSnapshot;
    }
    if (['', '새 현장', '이름 없는 현장'].includes(String(chosen.title || '').trim())
      && other.title && !['새 현장', '이름 없는 현장'].includes(String(other.title).trim())) {
      filledScalars.title = other.title;
    }
    if ((isEmptyVal(chosen.trade) || chosen.trade === 'unclassified')
      && other.trade && other.trade !== 'unclassified') {
      filledScalars.trade = other.trade;
    }
    // 라운드862: 규모 0(정화 기본값)도 빈칸이다 — 오래된 본의 0이 다른
    // 폰의 규모를 덮어 견적이 통째로 사라졌다.
    if ((isEmptyVal(chosen.sizeValue) || !(num(chosen.sizeValue) > 0))
      && num(other.sizeValue) > 0) {
      filledScalars.sizeValue = other.sizeValue;
      if (other.sizeUnit) filledScalars.sizeUnit = other.sizeUnit;
      filledScalars.sizeUnknown = false;
      if (other.sizeEstimated !== undefined) filledScalars.sizeEstimated = other.sizeEstimated;
      if (other.sizeUnconfirmed !== undefined) filledScalars.sizeUnconfirmed = other.sizeUnconfirmed;
    }
    mergedSurvey = fillEmptyObj(chosen.survey, other.survey);
    mergedBathroom = fillEmptyObj(chosen.bathroom, other.bathroom);
    if (mergedBathroom?.mode === 'singleFixture' && !(Number(mergedBathroom.fixtureCount) > 0)
      && Number(other.bathroom?.fixtureCount) > 0) {
      mergedBathroom = { ...mergedBathroom, fixtureCount: other.bathroom.fixtureCount };
    }
    // 식별 답을 다른 쪽에서 채웠으면 '답함' 표시도 함께 가져온다 (다시 묻지 않게).
    if (mergedBathroom && (isEmptyVal(chosen.bathroom?.mode) && mergedBathroom.mode
      || isEmptyVal(chosen.bathroom?.method) && mergedBathroom.method)) {
      mergedBathroom = { ...mergedBathroom,
        ...(other.bathroom?.methodAnswered ? { methodAnswered: true } : {}),
        ...(other.bathroom?.includeAnswered ? { includeAnswered: true } : {}),
        ...(other.bathroom?.lengthAnswered ? { lengthAnswered: true } : {}) };
    }
    mergedKitchen = fillEmptyObj(chosen.kitchen, other.kitchen);
    mergedWallpaper = fillEmptyObj(chosen.wallpaper, other.wallpaper);
    if (mergedWallpaper && isEmptyVal(chosen.wallpaper?.baseTier) && mergedWallpaper.baseTier
      && other.wallpaper?.baseTierAnswered) {
      mergedWallpaper = { ...mergedWallpaper, baseTierAnswered: true };
    }
    // 라운드852: 제외 답(include*=false)은 포함 기본값을 이기는 답이고,
    // 답함 표시(*Answered=true)도 오래된 본의 false 기본값에 지워지면 안 된다.
    if (mergedBathroom) {
      for (const k of ['includeDemolition', 'includeWaterproof', 'includeWaste']) {
        if (other.bathroom?.[k] === false && mergedBathroom[k] !== false) mergedBathroom[k] = false;
      }
      for (const k of ['methodAnswered', 'includeAnswered', 'lengthAnswered']) {
        if (other.bathroom?.[k] === true) mergedBathroom[k] = true;
      }
    }
    if (mergedKitchen && other.kitchen?.includeDemolition === false
      && mergedKitchen.includeDemolition !== false) mergedKitchen.includeDemolition = false;
    if (mergedKitchen && other.kitchen?.lengthAnswered === true) mergedKitchen.lengthAnswered = true;
    if (mergedWallpaper && other.wallpaper?.baseTierAnswered === true) mergedWallpaper.baseTierAnswered = true;
    mergedAsbestos = fillEmptyObj(chosen.asbestos, other.asbestos, ['usage', 'ceiling', 'roof']);
    mergedLifting = fillEmptyObj(chosen.lifting, other.lifting, ['elevator', 'ladderAllowed']);
    mergedSubsidyApplicant = fillEmptyObj(chosen.subsidyApplicant, other.subsidyApplicant);
    mergedCustomPlan = fillEmptyObj(chosen.customPlan, other.customPlan);
    // 라운드872: 직접계획 금액은 채워졌는데 enabled 기본값(false)이 남아
    // 계획이 꺼진 채로 굳었다 — 다른 폰에서 켠 계획은 켠 채로 가져온다.
    if (mergedCustomPlan && mergedCustomPlan.enabled !== true
      && other.customPlan?.enabled === true) mergedCustomPlan.enabled = true;
    if (demolition) filledDemolition = { ...fillEmptyObj(chosen.demolition, other.demolition), items: demolition.items };
    if (design) filledDesign = { ...fillEmptyObj(chosen.design, other.design), details: design.details };
    filledWaste = { ...fillEmptyObj(chosen.waste, other.waste), actualCost: waste.actualCost,
      ...(waste.applyActual !== undefined ? { applyActual: waste.applyActual } : {}) };
    filledDispatch = { ...fillEmptyObj(chosen.dispatch, other.dispatch), dayPay: dispatch.dayPay };
    // 라운드832: 중첩 기본값(false 표시·분리 배정·단열 없음·08:00·1톤 포터·
    // 안전교육 켬)이 다른 폰의 채워진 답을 덮었다 — 고른 쪽이 오래된 본일 때만 채운다.
    if (filledWaste && !chosen.waste?.heavy && other.waste?.heavy === true) filledWaste.heavy = true;
    if (filledWaste && (!chosen.waste?.assignMode || chosen.waste.assignMode === 'separated')
      && other.waste?.assignMode && other.waste.assignMode !== 'separated') {
      filledWaste.assignMode = other.waste.assignMode;
    }
    if (filledDemolition) {
      for (const k of ['exterior', 'scopeConfirmed', 'bathIncluded']) {
        if (!chosen.demolition?.[k] && other.demolition?.[k] === true) filledDemolition[k] = true;
      }
    }
    if (mergedBathroom && !chosen.bathroom?.partialWaterproof
      && other.bathroom?.partialWaterproof === true) mergedBathroom.partialWaterproof = true;
    if (mergedWallpaper && !chosen.wallpaper?.moldRemoval
      && other.wallpaper?.moldRemoval === true) mergedWallpaper.moldRemoval = true;
    if (mergedAsbestos && (!chosen.asbestos?.insulation || chosen.asbestos.insulation === 'no')
      && other.asbestos?.insulation && other.asbestos.insulation !== 'no') {
      mergedAsbestos.insulation = other.asbestos.insulation;
    }
    // 라운드842: 폐기물 범위 기본값({on:false,area:''} 맵)과 답사·증거·
    // 지원금·발주 체크의 false 기본값이 다른 폰의 켠 범위·체크를 덮어
    // 폐기물량과 체크 기록이 사라졌다 — 고른 쪽이 오래된 본일 때만 채운다.
    if (filledWaste && other.waste?.scopes && typeof other.waste.scopes === 'object') {
      const scopes = { ...(filledWaste.scopes || {}) };
      for (const [k, v] of Object.entries(other.waste.scopes)) {
        if (!v || typeof v !== 'object') continue;
        const curScope = scopes[k];
        if (v.on === true && !(curScope && curScope.on === true)) {
          scopes[k] = { ...(curScope || {}), ...v };
        } else if (curScope && num(v.area) > 0 && !(num(curScope.area) > 0)) {
          scopes[k] = { ...curScope, area: v.area };
        }
      }
      filledWaste.scopes = scopes;
    }
    const fillTrueFlags = (target, otherObj, skip = []) => {
      if (!target || !otherObj || typeof otherObj !== 'object') return target;
      const out = { ...target };
      for (const [k, v] of Object.entries(otherObj)) {
        if (skip.includes(k)) continue;
        if (v === true && out[k] !== true) out[k] = true;
        else if (v && typeof v === 'object' && v.done === true
          && !(out[k] && typeof out[k] === 'object' && out[k].done === true)) out[k] = v;
      }
      return out;
    };
    if (mergedSurvey) {
      mergedSurvey = fillTrueFlags(mergedSurvey, other.survey, ['wasteIncluded', 'wasteExcluded']);
      if (!mergedSurvey.wasteBasis && other.survey?.wasteIncluded === true) mergedSurvey.wasteBasis = 'included';
      if (!mergedSurvey.wasteBasis && other.survey?.wasteExcluded === true) mergedSurvey.wasteBasis = 'excluded';
      if (mergedSurvey.wasteBasis === 'included') { mergedSurvey.wasteIncluded = true; mergedSurvey.wasteExcluded = false; }
      if (mergedSurvey.wasteBasis === 'excluded') { mergedSurvey.wasteExcluded = true; mergedSurvey.wasteIncluded = false; }
    }
    if (filledDispatch) {
      if ((!chosen.dispatch?.time || chosen.dispatch.time === '08:00')
        && other.dispatch?.time && other.dispatch.time !== '08:00') filledDispatch.time = other.dispatch.time;
      if ((!chosen.dispatch?.vehicle || chosen.dispatch.vehicle === '1톤 포터')
        && other.dispatch?.vehicle && other.dispatch.vehicle !== '1톤 포터') {
        filledDispatch.vehicle = other.dispatch.vehicle;
      }
      if (chosen.dispatch?.safetyEdu !== false && other.dispatch?.safetyEdu === false) {
        filledDispatch.safetyEdu = false;
      }
    }
    // 라운드812: 정화 기본값(false·0·1·빈 객체)이 다른 폰의 세금 약속·부가세·
    // 올수리·최종 표시·보양 곳수·인력 일수·미장/타일 답·일정 조정·입찰·
    // 게이트 우회·분석 기록을 덮었다. 고른 쪽이 비움을 명시한 경우가 아니면
    // 기본값 칸만 다른 쪽 값으로 채운다.
    for (const k of ['taxInvoice', 'includeVat', 'fullInterior', 'finalQuote',
      'coherenceAck', 'needsCheck',
      // 라운드882: 규모 추정·미확인·미정 표시도 오래된 본의 false 기본값에
      // 지워지면 추정 규모가 확정 견적으로 굳는다 — 켠 표시는 살린다.
      'sizeEstimated', 'sizeUnconfirmed', 'sizeUnknown']) {
      if (!chosen[k] && other[k] === true) filledScalars[k] = true;
    }
    if (chosen.smsStrength !== false && other.smsStrength === false) filledScalars.smsStrength = false;
    if (!(num(chosen.protectSpots) > 0) && num(other.protectSpots) > 0) {
      filledScalars.protectSpots = other.protectSpots;
    }
    if (!(num(chosen.laborDays) > 1) && num(other.laborDays) > 1) {
      filledScalars.laborDays = other.laborDays;
    }
    if (chosen.plaster || other.plaster) {
      filledScalars.plaster = { ...(other.plaster || {}), ...(chosen.plaster || {}),
        heating: !!(chosen.plaster?.heating || other.plaster?.heating),
        tile: !!(chosen.plaster?.tile || other.plaster?.tile) };
    }
    if ((!chosen.tileWork?.mode || chosen.tileWork.mode === 'both')
      && other.tileWork?.mode && other.tileWork.mode !== 'both') {
      filledScalars.tileWork = { ...(chosen.tileWork || {}), ...other.tileWork };
    }
    const schedule = fillEmptyObj(chosen.scheduleEdit, other.scheduleEdit);
    if (schedule && stable(schedule) !== stable(chosen.scheduleEdit ?? null)) {
      filledScalars.scheduleEdit = schedule;
    }
    if (other.subsidyCheck && typeof other.subsidyCheck === 'object') {
      filledScalars.subsidyCheck = { ...other.subsidyCheck,
        ...(chosen.subsidyCheck && typeof chosen.subsidyCheck === 'object' ? chosen.subsidyCheck : {}) };
    }
    // 라운드842: 증거·지원금·발주 체크 false 기본값도 같은 규칙으로 채운다.
    filledScalars.evidence = fillTrueFlags(evidence, other.evidence);
    if (other.subsidyCheck && typeof other.subsidyCheck === 'object') {
      filledScalars.subsidyCheck = fillTrueFlags(filledScalars.subsidyCheck || {}, other.subsidyCheck);
    }
    filledScalars.orderChecks = fillTrueFlags(orderChecks, otherOrder);
    const isEmptyObj = (v) => !v || (typeof v === 'object' && !Array.isArray(v)
      && !Object.keys(v).length);
    for (const k of ['bid', 'gateBypass', 'aiAnalysis', 'expertAudit', 'surveyPlan', 'classifyUndo']) {
      if (isEmptyObj(chosen[k]) && !isEmptyObj(other[k])) filledScalars[k] = other[k];
    }
    if ((!Array.isArray(chosen.undoStack) || !chosen.undoStack.length)
      && Array.isArray(other.undoStack) && other.undoStack.length) {
      filledScalars.undoStack = other.undoStack;
    }
  }
  const deletedRecords = [...tombMap.values()].map(tombShape); // 라운드742 늦은 삭제 표시가 이긴다
  const live = (list, rows) => (list === 'paymentsLog' ? paymentsLive : applyTombstones(list, rows, tombMap).live);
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
    ...(chosen.negotiation || other.negotiation ? { negotiation } : {}),
    ...(chosen.waste || other.waste ? { waste: filledWaste } : {}),
    ...(chosen.dispatch || other.dispatch ? { dispatch: filledDispatch } : {}),
    ...(calledPrice !== undefined && calledPrice !== '' ? { calledPrice } : {}),
    ...(customClientPrice !== undefined && customClientPrice !== '' ? { customClientPrice } : {}),
    subScopes, excludedScopes, excludedWorks, excludedItems, demolition: filledDemolition,
    ...(filledDesign !== undefined ? { design: filledDesign } : {}),
    ...filledScalars,
    ...(mergedSurvey !== undefined ? { survey: mergedSurvey } : {}),
    ...(mergedBathroom !== undefined ? { bathroom: mergedBathroom } : {}),
    ...(mergedKitchen !== undefined ? { kitchen: mergedKitchen } : {}),
    ...(mergedWallpaper !== undefined ? { wallpaper: mergedWallpaper } : {}),
    ...(mergedAsbestos !== undefined ? { asbestos: mergedAsbestos } : {}),
    ...(mergedLifting !== undefined ? { lifting: mergedLifting } : {}),
    ...(mergedSubsidyApplicant !== undefined ? { subsidyApplicant: mergedSubsidyApplicant } : {}),
    ...(mergedCustomPlan !== undefined ? { customPlan: mergedCustomPlan } : {}),
    ...(actuals !== undefined ? { actuals } : {}),
    ...(stage !== undefined ? { stage } : {}),
    ...(collection !== undefined ? { collection } : {}),
    ...(archived !== undefined ? { archived } : {}),
    ...(paymentPlan !== undefined ? { paymentPlan } : {}),
    ...(preview !== undefined ? { preview } : {}),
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
  // 라운드782: 선택값 대소문자·공백 변형('Incoming')이 기본 선택으로 떨어져
  // 고른 쪽이 무시됐다.
  // 라운드892: 선택값 동의어(other/theirs/remote/다른쪽·this/mine/현재)도
  // 같은 선택이다 — 못 읽으면 고른 쪽이 무시돼 돈 기록이 뒤집혔다.
  const canonChoice = (v) => {
    if (typeof v !== 'string') return v;
    const t = v.trim().toLowerCase();
    if (['incoming', 'other', 'theirs', 'remote', 'new', 'inc', '들어온쪽', '다른쪽', '다른폰', '새것'].includes(t)) return 'incoming';
    if (['current', 'this', 'mine', 'local', '현재', '이폰', '이쪽'].includes(t)) return 'current';
    return t;
  };
  const canonChoices = Object.fromEntries(Object.entries(choices && typeof choices === 'object' ? choices : {})
    .map(([k, v]) => [canonId(k), canonChoice(v)]));
  const delHere = tombstoneIds(deletedHere);
  const delThere = tombstoneIds(deletedThere);
  const delHereAt = tombstoneAtById(deletedHere);
  const delThereAt = tombstoneAtById(deletedThere);
  const current = dedupeCases(currentCases);
  const incoming = dedupeCases(incomingCases);
  const inById = new Map(incoming.map((c) => [c.id, c]));
  const curIds = new Set(current.map((c) => c.id));
  const merged = current.filter((cur) => !(!inById.has(cur.id) && delThere.has(cur.id) && !recreatedAfterDelete(cur, delThereAt) && !hasMoney(cur))).map((cur) => {
    const inc = inById.get(cur.id);
    if (!inc) return purgeTombstoned(cur);
    if (caseFingerprint(cur) === caseFingerprint(inc)) return purgeTombstoned(cur);
    const choice = canonChoices[cur.id];
    return choice === 'incoming'
      ? unionAppendOnly(inc, cur, { explicitChoice: true })
      : unionAppendOnly(cur, inc, { explicitChoice: choice === 'current' });
  });
  for (const inc of incoming) {
    if (curIds.has(inc.id)) continue;
    if (delHere.has(inc.id) && !recreatedAfterDelete(inc, delHereAt) && !hasMoney(inc)) continue; // 지운 현장 되살리지 않기 (재생성은 예외)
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
