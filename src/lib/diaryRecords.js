// 현장 일지 기록 (라운드181~185) — 현장 일지·작업 사진 설명 / 손님 선택
// 옵션 / 자재 브랜드·모델 / 공사 중단·연기 / 완료 사진 앨범 정리.
// 예전에는 그날 한 일, 손님이 고른 색·옵션, 실제 쓴 자재 모델, 공사가
// 멈춘 이유가 머릿속·카톡에만 있어 하자·분쟁 때 근거가 없었다.
// 내부 기록이다: 손님 문서·보여주기에는 넣지 않는다. 병합 합집합, 복제 비움.

import { parseManwonInput, storedManwonOf } from './payments.js';
import { normalizeISODate } from './date.js';
// 라운드631: 날짜가 '2026.12.20'·'2026/12/20' 표기면 기록일이 지워졌다 — 공용 정규화로 읽는다.
const validISODate = (v) => normalizeISODate(v) !== '';
const clamp = (v, min, max, fallback) => {
  if (typeof v !== 'number' && typeof v !== 'string') return fallback; // 라운드742 불리언·배열 금액 금지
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
const manwon = (v, max) => clamp(storedManwonOf(v), 0, max, 0); // 라운드742 원 단위 문자열 금액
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

// ── 181 현장 일지 ──
// 그날 한 일 한 줄. 날짜별로 쌓아 하자·추가공사 분쟁 때 근거가 된다.
export function normalizeDiaryLog(list) {
  return normalizeList(list, (x) => {
    const work = text(x.work, 200);
    if (!work) return null;
    const date = canonDateOf(x.date);
    return {
      id: text(x.id, 300) || `di-${date}-${work}`,
      date, work,
      memo: text(x.memo, 200),
    };
  });
}
export function addDiaryEntry(list, { date, work, memo } = {}) {
  if (!text(work)) return normalizeDiaryLog(list);
  return normalizeDiaryLog([...(Array.isArray(list) ? list : normalizeDiaryLog(list)), {
    id: newId('di'), date: canonDateOf(date), work, memo,
  }]);
}
export function removeDiaryEntry(list, id) {
  return normalizeDiaryLog(list).filter((x) => x.id !== canonId(id));
}
export function diarySummary(list) {
  const rows = normalizeDiaryLog(list);
  const days = new Set(rows.map((x) => x.date).filter(Boolean));
  return { count: rows.length, days: days.size, last: rows.length ? rows[rows.length - 1] : null };
}

// ── 181 작업 사진 설명 ──
// 사진에 한 줄 설명(어느 방·무엇)을 붙인다. 설명 없는 사진은 나중에
// 어느 현장 어느 부위인지 알 수 없다.
export function setPhotoCaption(photos, index, caption) {
  return (Array.isArray(photos) ? photos : []).map((p, i) =>
    (i === index && p && typeof p === 'object' ? { ...p, caption: text(caption, 80) } : p));
}

// ── 182 손님 선택 옵션 기록 ──
// 손님이 고른 색·자재·옵션을 확정 여부와 함께 남긴다. 금액은 기록만 하고
// 견적에 자동 반영하지 않는다 (반영은 항목 편집으로 사람이 한다).
export const OPTION_STATUSES = ['미정', '확정', '변경됨'];
export function normalizeOptionLog(list) {
  return normalizeList(list, (x) => {
    const item = text(x.item, 80);
    const choice = text(x.choice, 120);
    if (!item && !choice) return null;
    const date = canonDateOf(x.date);
    return {
      id: text(x.id, 300) || `op-${date}-${item}-${choice}`,
      date,
      item: item || '선택 항목',
      choice,
      status: OPTION_STATUSES.includes(x.status) ? x.status : '미정',
      amountMan: manwon(x.amountMan, 100000),
      memo: text(x.memo, 200),
    };
  });
}
export function addOptionEntry(list, { date, item, choice, status, amountMan, memo } = {}) {
  if (!text(item) && !text(choice)) return normalizeOptionLog(list);
  return normalizeOptionLog([...(Array.isArray(list) ? list : normalizeOptionLog(list)), {
    id: newId('op'), date: canonDateOf(date), item, choice, status, amountMan, memo,
  }]);
}
export function cycleOptionStatus(list, id) {
  return normalizeOptionLog(list).map((x) => {
    if (x.id !== canonId(id)) return x;
    const i = OPTION_STATUSES.indexOf(x.status);
    return { ...x, status: OPTION_STATUSES[(i + 1) % OPTION_STATUSES.length] };
  });
}
export function removeOptionEntry(list, id) {
  return normalizeOptionLog(list).filter((x) => x.id !== canonId(id));
}
export function optionSummary(list) {
  const rows = normalizeOptionLog(list);
  return {
    count: rows.length,
    decided: rows.filter((x) => x.status === '확정').length,
    open: rows.filter((x) => x.status === '미정').length,
    changed: rows.filter((x) => x.status === '변경됨').length,
  };
}

// ── 183 자재 브랜드·모델 기록 ──
// 실제 쓴 자재의 브랜드·모델·색을 남긴다. 하자 보수·재주문 때 같은 것을
// 찾으려면 모델명이 있어야 한다. 단가표 참고값과 다르다 — 실제 사용 기록.
export function normalizeMaterialSpecLog(list) {
  return normalizeList(list, (x) => {
    const item = text(x.item, 80);
    if (!item) return null;
    const date = canonDateOf(x.date);
    return {
      id: text(x.id, 300) || `ms-${date}-${item}-${text(x.model, 60)}`,
      date, item,
      brand: text(x.brand, 60),
      model: text(x.model, 80),
      color: text(x.color, 60),
      memo: text(x.memo, 200),
    };
  });
}
export function addMaterialSpecEntry(list, { date, item, brand, model, color, memo } = {}) {
  if (!text(item)) return normalizeMaterialSpecLog(list);
  return normalizeMaterialSpecLog([...(Array.isArray(list) ? list : normalizeMaterialSpecLog(list)), {
    id: newId('ms'), date: canonDateOf(date), item, brand, model, color, memo,
  }]);
}
export function removeMaterialSpecEntry(list, id) {
  return normalizeMaterialSpecLog(list).filter((x) => x.id !== canonId(id));
}
export function materialSpecSummary(list) {
  const rows = normalizeMaterialSpecLog(list);
  return {
    count: rows.length,
    // 모델명이 비면 재주문·하자 때 같은 자재를 못 찾는다
    noModel: rows.filter((x) => !x.model).length,
  };
}

// ── 184 공사 중단·연기 기록 ──
// 공사가 멈춘 기간과 이유를 남긴다. 일정이 밀린 이유가 기록에 없으면
// 손님과 기간 분쟁이 된다. 재개 표시가 없으면 아직 멈춘 것으로 본다.
export const DELAY_REASONS = ['날씨', '자재 늦음', '손님 요청', '관리소·민원', '기타'];
export function normalizeDelayLog(list) {
  return normalizeList(list, (x) => {
    const startDate = canonDateOf(x.startDate);
    if (!startDate && !text(x.memo)) return null;
    let endDate = canonDateOf(x.endDate);
    // 끝이 시작보다 앞이면 깨진 기록 — 끝을 비워 '아직 안 끝남'으로 본다
    if (endDate && startDate && endDate < startDate) endDate = '';
    return {
      id: text(x.id, 300) || `dl-${startDate}-${text(x.reason, 40)}`,
      startDate, endDate,
      reason: DELAY_REASONS.includes(x.reason) ? x.reason : '기타',
      resumed: x.resumed === true || !!endDate,
      memo: text(x.memo, 200),
    };
  }, 'startDate');
}
export function addDelayEntry(list, { startDate, endDate, reason, memo } = {}) {
  if (!validISODate(startDate)) return normalizeDelayLog(list);
  return normalizeDelayLog([...(Array.isArray(list) ? list : normalizeDelayLog(list)), {
    id: newId('dl'), startDate, endDate, reason, memo, resumed: !!endDate,
  }]);
}
export function resumeDelayEntry(list, id, today = '') {
  return normalizeDelayLog(list).map((x) =>
    x.id === canonId(id) ? { ...x, resumed: true, endDate: x.endDate || (canonDateOf(today)) } : x);
}
export function removeDelayEntry(list, id) {
  return normalizeDelayLog(list).filter((x) => x.id !== canonId(id));
}
const dayDiff = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
export function delaySummary(list, today = '') {
  const rows = normalizeDelayLog(list);
  const t = canonDateOf(today);
  let totalDays = 0;
  rows.forEach((x) => {
    const end = x.endDate || (x.resumed ? '' : t);
    if (x.startDate && end && end >= x.startDate) totalDays += dayDiff(x.startDate, end) + 1;
  });
  return {
    count: rows.length,
    open: rows.filter((x) => !x.resumed).length,
    totalDays,
  };
}

// ── 185 완료 사진 앨범 정리 ──
// 공사 전·중·후 사진이 몇 장인지, 설명 없는 사진이 몇 장인지 센다.
// 전후 사진이 없으면 지원금·하자 확인 때 근거가 약하다.
export function photoAlbumSummary(photos) {
  const rows = (Array.isArray(photos) ? photos : []).filter((p) => p && typeof p === 'object' && p.kind !== 'screenshot');
  const by = (phase) => rows.filter((p) => (p.phase || '') === phase).length;
  return {
    total: rows.length,
    before: by('before'),
    during: by('during'),
    after: by('after'),
    unphased: by(''),
    noCaption: rows.filter((p) => !text(p.caption)).length,
    // 전후 쌍이 갖춰졌는지 — 한쪽만 있으면 비교 근거가 안 된다
    hasPair: by('before') > 0 && by('after') > 0,
  };
}
