// 마무리 기록 (라운드186~190) — 하자 보증 만료 알림 / 입주 청소·마무리
// 체크 / 열쇠·출입 기록 / 공사 보험·안전 서류 / 현장 종료 보고서.
// 예전에는 보증 만료일이 글자로만 있고 며칠 남았는지·지났는지 알 수
// 없었고, 마무리 청소·열쇠 반납·보험 서류 만료·종료 정리가 기록에
// 없어 손님과 다투거나 서류가 끊긴 채 공사가 진행됐다.
// 내부 기록이다: 손님 문서·보여주기에는 넣지 않는다. 병합 합집합, 복제 비움.
import { addDaysISO, korDateLabel } from './date.js';
import { openDefectCount } from './defectLog.js';
import { photoAlbumSummary } from './diaryRecords.js';
import { complaintSummary } from './fieldRecords.js';

const validISODate = (v) => {
  const s = String(v || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};
const text = (v, max = 120) => String(v || '').trim().slice(0, max);
const newId = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const dayDiff = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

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

// ── 186 하자 보증 만료 알림 ──
// 보증 기준은 견적서 특약과 같다(방수 3년·창호 2년). 완료일에서 만료일과
// 남은 일수를 계산해 만료/곧 만료(90일 이내)를 드러낸다. 없는 보증은
// 지어내지 않고, 완료일이 없으면 남은 일수를 지어내지 않는다.
export function warrantyAlerts(c, hasScopeFn, today = '') {
  const has = typeof hasScopeFn === 'function' ? hasScopeFn : () => false;
  const done = validISODate(c?.completedDate) ? c.completedDate : '';
  const t = validISODate(today) ? today : '';
  const defs = [];
  if (has(c, 'bathroom') || has(c, 'tilewaterproof')) defs.push({ label: '방수 하자보수', years: 3 });
  if (has(c, 'window')) defs.push({ label: '창호 하자보수', years: 2 });
  return defs.map((d) => {
    const until = done ? addDaysISO(done, d.years * 365) : '';
    const daysLeft = until && t ? dayDiff(t, until) : null;
    const status = !until ? '완료일 없음'
      : daysLeft === null ? '유효'
        : daysLeft < 0 ? '만료'
          : daysLeft <= 90 ? '곧 만료' : '유효';
    return { ...d, until, daysLeft, status };
  });
}
export function warrantyAlertLine(a) {
  if (!a) return '';
  if (!a.until) return `${a.label} ${a.years}년 (완료일을 적으면 만료일이 나옵니다)`;
  const base = `${a.label} ${a.years}년 · ${korDateLabel(a.until)}까지`;
  if (a.daysLeft === null) return base;
  if (a.daysLeft < 0) return `${base} · 보증 만료됨 (${-a.daysLeft}일 지남)`;
  if (a.daysLeft <= 90) return `${base} · 만료 ${a.daysLeft}일 전 — 하자 점검 안내를 하세요`;
  return `${base} · ${a.daysLeft}일 남음`;
}

// ── 187 입주 청소·마무리 체크 ──
// 공사 끝 마무리가 체크 하나로 뭉개져 청소·보양 제거·작동 확인이
// 빠진 채 손님에게 넘기는 일이 있었다. 항목별로 체크와 날짜를 남긴다.
export const FINISH_ITEMS = [
  { id: 'cleaning', label: '입주·마무리 청소' },
  { id: 'protect', label: '보양·테이프 제거' },
  { id: 'debris', label: '폐기물·잔재 반출' },
  { id: 'seal', label: '실리콘·마감 확인' },
  { id: 'utility', label: '수도·전기 작동 확인' },
  { id: 'lock', label: '창호·문 잠금 확인' },
  { id: 'client', label: '손님 최종 확인' },
];
export function normalizeFinishChecks(checks) {
  const out = {};
  if (!checks || typeof checks !== 'object') return out;
  for (const item of FINISH_ITEMS) {
    const v = checks[item.id];
    if (v && typeof v === 'object' && v.done === true) {
      out[item.id] = { done: true, date: validISODate(v.date) ? v.date : '' };
    }
  }
  return out;
}
export function toggleFinishCheck(checks, id, today = '') {
  const cur = normalizeFinishChecks(checks);
  if (!FINISH_ITEMS.some((x) => x.id === id)) return cur;
  if (cur[id]?.done) delete cur[id];
  else cur[id] = { done: true, date: validISODate(today) ? today : '' };
  return cur;
}
export function finishProgress(checks) {
  const cur = normalizeFinishChecks(checks);
  const done = FINISH_ITEMS.filter((x) => cur[x.id]?.done).length;
  return {
    done, total: FINISH_ITEMS.length, open: FINISH_ITEMS.length - done,
    openLabels: FINISH_ITEMS.filter((x) => !cur[x.id]?.done).map((x) => x.label),
  };
}
export function mergeFinishChecks(a, b) {
  return { ...normalizeFinishChecks(a), ...normalizeFinishChecks(b) };
}

// ── 188 열쇠·출입 기록 ──
// 손님 열쇠를 받아 놓고 반납했는지 남지 않아 분실·출입 분쟁이 된다.
// 받은 열쇠마다 반납 표시를 남기고, 미반납은 종료 보고서·인수인계에 뜬다.
// 비밀번호 자체는 적지 않는다 (안내 여부만 메모로).
export function normalizeKeyLog(list) {
  return normalizeList(list, (x) => {
    const label = text(x.label, 80);
    if (!label) return null;
    const date = validISODate(x.date) ? x.date : '';
    return {
      id: text(x.id, 120) || `ky-${date}-${label}`,
      date, label,
      holder: text(x.holder, 60),
      returned: x.returned === true,
      returnedDate: x.returned === true && validISODate(x.returnedDate) ? x.returnedDate : '',
      memo: text(x.memo, 200),
    };
  });
}
export function addKeyEntry(list, { date, label, holder, memo } = {}) {
  if (!text(label)) return normalizeKeyLog(list);
  return normalizeKeyLog([...(Array.isArray(list) ? list : []), {
    id: newId('ky'), date: validISODate(date) ? date : '', label, holder, memo, returned: false,
  }]);
}
export function toggleKeyReturned(list, id, today = '') {
  return normalizeKeyLog(list).map((x) =>
    x.id === id
      ? { ...x, returned: !x.returned, returnedDate: !x.returned && validISODate(today) ? today : '' }
      : x);
}
export function removeKeyEntry(list, id) {
  return normalizeKeyLog(list).filter((x) => x.id !== id);
}
export function keySummary(list) {
  const rows = normalizeKeyLog(list);
  return { count: rows.length, open: rows.filter((x) => !x.returned).length };
}

// ── 189 공사 보험·안전 서류 ──
// 산재·공사보험·안전교육 서류의 만료일이 기록에 없어 끊긴 채 공사가
// 진행되면 사고 때 보장이 안 된다. 서류마다 만료일을 적고 지남/임박을
// 드러낸다. 만료일을 모르면 비워 두고 '만료일 미기록'으로 센다.
export const DOC_KINDS = ['산재·고용보험', '공사보험', '안전교육', '기타 서류'];
export function normalizeDocLog(list) {
  return normalizeList(list, (x) => {
    const name = text(x.name, 100);
    const kind = DOC_KINDS.includes(x.kind) ? x.kind : '기타 서류';
    if (!name && kind === '기타 서류') return null;
    const expiryDate = validISODate(x.expiryDate) ? x.expiryDate : '';
    return {
      id: text(x.id, 120) || `dc-${kind}-${name}-${expiryDate}`,
      kind, name: name || kind, expiryDate,
      memo: text(x.memo, 200),
    };
  }, 'expiryDate');
}
export function addDocEntry(list, { kind, name, expiryDate, memo } = {}) {
  if (!text(name) && !DOC_KINDS.includes(kind)) return normalizeDocLog(list);
  return normalizeDocLog([...(Array.isArray(list) ? list : []), {
    id: newId('dc'), kind, name, expiryDate, memo,
  }]);
}
export function removeDocEntry(list, id) {
  return normalizeDocLog(list).filter((x) => x.id !== id);
}
export function docSummary(list, today = '') {
  const rows = normalizeDocLog(list);
  const t = validISODate(today) ? today : '';
  let expired = 0; let soon = 0; let noExpiry = 0;
  rows.forEach((x) => {
    if (!x.expiryDate) { noExpiry += 1; return; }
    if (!t) return;
    const left = dayDiff(t, x.expiryDate);
    if (left < 0) expired += 1;
    else if (left <= 30) soon += 1;
  });
  return { count: rows.length, expired, soon, noExpiry };
}

// ── 190 현장 종료 보고서 ──
// 현장이 끝나도 돈·하자·열쇠·보증·사진이 한 장으로 정리되지 않아
// 나중에 분쟁이 생기면 기록을 뒤져야 했다. 가족 전용 한 장으로 복사한다.
// 원가·마진은 넣지 않는다. 남은 것이 있으면 보고서에 그대로 적는다.
const man = (v) => `${Math.round(Number(v) || 0).toLocaleString('ko-KR')}만원`;
export function closingBlockers(c, calc, today = '') {
  const out = [];
  const final = Number(calc?.finalPrice) || 0;
  const paid = Number(calc?.paid) || 0;
  if (final > 0 && final - paid > 0) out.push(`받을 돈 ${man(final - paid)} 남음`);
  const defects = openDefectCount(c?.defectLog);
  if (defects > 0) out.push(`안 끝난 하자 ${defects}건`);
  const finish = finishProgress(c?.finishChecks);
  if (c?.completedDate && finish.open > 0) out.push(`마무리 체크 ${finish.open}개 남음 (${finish.openLabels.join(', ')})`);
  const keys = keySummary(c?.keyLog);
  if (keys.open > 0) out.push(`열쇠 미반납 ${keys.open}건`);
  const docs = docSummary(c?.docLog, today);
  if (docs.expired > 0) out.push(`보험·안전 서류 만료 ${docs.expired}건`);
  const complaints = complaintSummary(c?.complaintLog);
  if (complaints.open > 0) out.push(`민원·요청 처리 안 된 것 ${complaints.open}건`);
  return out;
}
export function closingReportText(c, calc, hasScopeFn, today = '') {
  const lines = ['[현장 종료 보고서] 가족 전용 — 손님에게 보내지 마세요', ''];
  lines.push(`현장: ${c?.title || '현장'}${c?.location ? ` (${c.location})` : ''}`);
  if (c?.clientName) lines.push(`손님: ${c.clientName}`);
  const dates = [];
  if (c?.contractDate) dates.push(`계약 ${korDateLabel(c.contractDate)}`);
  if (c?.startDate) dates.push(`시작 ${korDateLabel(c.startDate)}`);
  if (c?.completedDate) dates.push(`완료 ${korDateLabel(c.completedDate)}`);
  if (dates.length) lines.push(`일정: ${dates.join(' · ')}`);
  const final = Number(calc?.finalPrice) || 0;
  const paid = Number(calc?.paid) || 0;
  if (final > 0) {
    lines.push(`돈: 최종 ${man(final)} · 받은 돈 ${man(paid)} · ${final - paid > 0 ? `받을 돈 ${man(final - paid)}` : '받을 돈 없음'}`);
  }
  const finish = finishProgress(c?.finishChecks);
  lines.push(`마무리 체크: ${finish.done}/${finish.total} 완료${finish.open ? ` · 남음 ${finish.openLabels.join(', ')}` : ''}`);
  const keys = keySummary(c?.keyLog);
  if (keys.count) lines.push(`열쇠: ${keys.count}건 중 미반납 ${keys.open}건`);
  const docs = docSummary(c?.docLog, today);
  if (docs.count) lines.push(`보험·안전 서류: ${docs.count}건 · 만료 ${docs.expired}건 · 30일 이내 만료 ${docs.soon}건 · 만료일 미기록 ${docs.noExpiry}건`);
  const defects = openDefectCount(c?.defectLog);
  lines.push(`하자: 안 끝난 하자 ${defects}건`);
  warrantyAlerts(c, hasScopeFn, today).forEach((a) => lines.push(`보증: ${warrantyAlertLine(a)}`));
  const album = photoAlbumSummary(c?.photos);
  if (album.total) lines.push(`사진: 전 ${album.before}장 · 중 ${album.during}장 · 후 ${album.after}장${album.hasPair ? ' · 전후 쌍 있음' : ' · 전후 쌍 없음'}`);
  const blockers = closingBlockers(c, calc, today);
  lines.push(blockers.length ? `남은 것: ${blockers.join(' · ')}` : '남은 것: 없음 — 종료 가능');
  return lines.join('\n');
}
