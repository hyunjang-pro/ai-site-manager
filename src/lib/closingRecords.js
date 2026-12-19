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
import { normalizeISODate } from './date.js';

// 라운드631: 날짜가 '2026.12.20'·'2026/12/20' 표기면 기록일이 지워졌다 — 공용 정규화로 읽는다.
const validISODate = (v) => normalizeISODate(v) !== '';
const text = (v, max = 120) => (typeof v === 'string' || typeof v === 'number' ? [...String(v).normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '').trim()].slice(0, max).join('') : ''); // 라운드742 불리언·배열·객체가 'true'·'[object Object]'로 남지 않게
const newId = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const dayDiff = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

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

// ── 186 하자 보증 만료 알림 ──
// 보증 기준은 견적서 특약과 같다(방수 3년·창호 2년). 완료일에서 만료일과
// 남은 일수를 계산해 만료/곧 만료(90일 이내)를 드러낸다. 없는 보증은
// 지어내지 않고, 완료일이 없으면 남은 일수를 지어내지 않는다.
export function warrantyAlerts(c, hasScopeFn, today = '') {
  const has = typeof hasScopeFn === 'function' ? hasScopeFn : () => false;
  const done = canonDateOf(c?.completedDate);
  const t = canonDateOf(today);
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
  const byCanonKey = Object.fromEntries(Object.entries(checks).map(([k, v]) => [canonId(k), v]));
  for (const item of FINISH_ITEMS) {
    const v = byCanonKey[item.id];
    if (v && typeof v === 'object' && v.done === true) {
      out[item.id] = { done: true, date: canonDateOf(v.date) };
    }
  }
  return out;
}
export function toggleFinishCheck(checks, id, today = '') {
  const cur = normalizeFinishChecks(checks);
  const key = canonId(id);
  if (!FINISH_ITEMS.some((x) => x.id === key)) return cur;
  if (cur[key]?.done) delete cur[key];
  else cur[key] = { done: true, date: canonDateOf(today) };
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
    const date = canonDateOf(x.date);
    return {
      id: text(x.id, 300) || `ky-${date}-${label}`,
      date, label,
      holder: text(x.holder, 60),
      returned: x.returned === true,
      returnedDate: x.returned === true ? canonDateOf(x.returnedDate) : '',
      memo: text(x.memo, 200),
    };
  });
}
export function addKeyEntry(list, { date, label, holder, memo } = {}) {
  if (!text(label)) return normalizeKeyLog(list);
  return normalizeKeyLog([...(Array.isArray(list) ? list : normalizeKeyLog(list)), {
    id: newId('ky'), date: canonDateOf(date), label, holder, memo, returned: false,
  }]);
}
export function toggleKeyReturned(list, id, today = '') {
  return normalizeKeyLog(list).map((x) =>
    x.id === id
      ? { ...x, returned: !x.returned, returnedDate: !x.returned ? canonDateOf(today) : '' }
      : x);
}
export function removeKeyEntry(list, id) {
  return normalizeKeyLog(list).filter((x) => x.id !== canonId(id));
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
    const expiryDate = canonDateOf(x.expiryDate);
    return {
      id: text(x.id, 300) || `dc-${kind}-${name}-${expiryDate}`,
      kind, name: name || kind, expiryDate,
      memo: text(x.memo, 200),
    };
  }, 'expiryDate');
}
export function addDocEntry(list, { kind, name, expiryDate, memo } = {}) {
  if (!text(name) && !DOC_KINDS.includes(kind)) return normalizeDocLog(list);
  return normalizeDocLog([...(Array.isArray(list) ? list : normalizeDocLog(list)), {
    id: newId('dc'), kind, name, expiryDate, memo,
  }]);
}
export function removeDocEntry(list, id) {
  return normalizeDocLog(list).filter((x) => x.id !== canonId(id));
}
export function docSummary(list, today = '') {
  const rows = normalizeDocLog(list);
  const t = canonDateOf(today);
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
