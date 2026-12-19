// 입금 단일 원장 — 받은 돈은 paymentsLog 한 곳에만 기록한다.
// 홈(수금 상태·받은 돈 직접 입력) · 4단계 입금 기록 · 5단계 입금 확인 체크가
// 전부 이 파일의 함수로 같은 원장을 고친다. paidAmount는 옛 저장본 호환용으로만
// 읽고(sanitize에서 원장 항목으로 옮긴 뒤 0으로 비운다), 새 코드는 쓰지 않는다.

import { normalizeISODate } from './date.js';

export const PAYMENT_KINDS = [
  { id: 'deposit', label: '계약금' },
  { id: 'mid', label: '중도금' },
  { id: 'balance', label: '잔금' },
  { id: 'etc', label: '기타 입금' },
];

const KIND_BY_MEMO = [
  [/계약금|선금/, 'deposit'],
  [/중도금|중도/, 'mid'],
  [/잔금/, 'balance'],
];

export function kindOfMemo(memo) {
  const m = String(memo || '').normalize('NFC');
  for (const [re, kind] of KIND_BY_MEMO) if (re.test(m)) return kind;
  return 'etc';
}
// 라운드762: id 표기 변형(NFD·전각·제로폭)이 같은 입금을 둘로 갈랐다.
const canonId = (v) => {
  const raw = typeof v === 'string' ? v
    : (typeof v === 'number' && Number.isFinite(v) ? String(v) : '');
  const t = raw.normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  const chars = [...t];
  if (chars.length <= 300) return t;
  const suffix = t.match(/-(\d{1,6})$/);
  return suffix ? chars.slice(0, 300 - suffix[0].length).join('') + suffix[0] : chars.slice(0, 300).join('');
};
const canonText = (v) => (typeof v === 'string' || typeof v === 'number'
  ? String(v).normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '').trim() : '');

// 저장본·백업·병합으로 온 금액 문자열을 만원으로 읽는다 (라운드723).
// 입력 칸 파서(parseManwonInput)는 '99999'에 확인을 요구하지만, 이미 저장된
// 5자리 이상 순수 숫자는 원 단위로 적힌 것으로 본다 — '50000'이 5만만원으로
// 오염되던 경로 차단. ₩·전각 숫자·쉼표·KRW 표기도 함께 읽는다.
export function storedManwonOf(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  if (typeof v !== 'string') return NaN;
  const s = v.normalize('NFKC').trim();
  if (!s) return NaN;
  if (/[억천만백십일이삼사오육칠팔구]/.test(s)) {
    const parsed = parseManwonInput(s);
    return parsed.ok ? parsed.amount : NaN;
  }
  // ₩·원·KRW가 붙으면 자리수와 무관하게 원 단위다 ('₩500000'→50, '5000원'→0.5).
  const wonUnit = /^[₩￦]/.test(s) || (/(?:원|KRW)$/i.test(s) && !/만원$/.test(s));
  const cleaned = s.replace(/^[₩￦]\s*/, '').replace(/\s*(?:원|KRW)$/i, '').replace(/[,\s_]/g, '');
  const m = cleaned.match(/^([+-]?)(\d+)(?:\.(\d+))?$/);
  if (m) {
    const n = Number(cleaned);
    if (!Number.isFinite(n)) return NaN;
    // 5자리 이상 정수부는 원 단위다 ('50000'→5, '220000'→22, '5000000'→500).
    return wonUnit || m[2].replace(/^0+(?=\d)/, '').length >= 5 ? Math.round((n / 10000) * 100) / 100 : n;
  }
  if (/^[+-]?\d+(?:\.\d+)?e[+-]?\d+$/i.test(cleaned)) {
    const n = Number(cleaned);
    return Number.isFinite(n) ? (Math.abs(n) >= 10000 ? n / 10000 : n) : NaN;
  }
  // '100만원'처럼 단위가 붙은 표기는 입력 파서로 읽는다.
  if (/원|만/.test(s)) {
    const parsed = parseManwonInput(s);
    return parsed.ok ? parsed.amount : NaN;
  }
  return NaN;
}

const finiteAmount = (v) => {
  // 라운드527: 백업·병합으로 온 입금 금액이 '100만원'·'삼백만원' 문자열이면
  // NaN으로 버려져 받은 돈이 사라졌다. 금액 표기는 파서로 읽는다.
  // 라운드732: 불리언·배열 금액(true→1만, [100]→100만)이 Number()로 읽혀
  // 없는 입금이 생겼다 — 숫자·문자열만 금액으로 받는다.
  return storedManwonOf(v);
};

// 깨진 백업·저장본의 원장 항목 정규화 — null·문자열·NaN·음수 금액은 버린다.
// (음수 입금이 남은 돈을 부풀리던 경로 차단. 환불은 기록 삭제로 처리한다)
export function normalizePaymentLog(log) {
  // 라운드723: 객체맵({p1:{amount:100}})으로 저장된 원장은 키가 id다 —
  // 버리거나 새 id를 주면 다른 폰의 [{id:'p1'}]와 병합 때 이중합산된다.
  const rows = Array.isArray(log) ? log
    : (log && typeof log === 'object'
      ? Object.entries(log).map(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v)
        ? { ...v, id: canonId(v.id) || canonId(k) } : v))
      : []);
  const out = [];
  const seenIds = new Set();
  rows.forEach((p, i) => {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return;
    const amount = finiteAmount(p.amount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    // 라운드732: 숫자 id(123)와 문자열 id('123')가 갈라져 병합 때 이중합산됐다.
    let id = canonId(p.id) || `pay-${i}`;
    // 라운드667: 같은 id·금액·날짜·메모가 두 번 실린 백업은 같은 입금의
    // 복사본이라 한 번만 센다 (다른 내용이면 이름만 바꿔 둘 다 남긴다).
    // 라운드762: 복사본의 최신 수정 시각을 버리면 삭제 뒤 재기록이 죽었고,
    // 단계(kind)만 다른 복사본이 조용히 사라졌다.
    const memo = canonText(p.memo) || '입금';
    const kind = ['deposit', 'mid', 'balance', 'etc', 'legacy', 'manual'].includes(p.kind) ? p.kind : kindOfMemo(memo);
    const amountRounded = Math.round(Math.min(amount, 1e7) * 10) / 10;
    // 라운드772: 0.04만처럼 반올림하면 0원이 되는 입금이 돈 기록으로 세어졌다.
    if (!(amountRounded > 0)) return;
    const dup = seenIds.has(id)
      ? out.find((x) => x.id === id && x.amount === amountRounded
        && x.date === paymentDateOf(p.date) && x.memo === memo && x.kind === kind)
      : null;
    if (dup) {
      const nextTs = tombTs(p.updatedAt);
      if (nextTs !== null && (tombTs(dup.updatedAt) === null || nextTs > tombTs(dup.updatedAt))) {
        dup.updatedAt = new Date(nextTs).toISOString();
      }
      return;
    }
    // 라운드752: 접미사를 다른 기록 모듈과 같은 발생 순서(-2,-3)로 맞춘다.
    // 옛 순번 접미사(p1-1) 삭제 표시는 아래에서 별칭으로 읽는다.
    if (seenIds.has(id)) {
      let suffix = 2;
      while (seenIds.has(`${id}-${suffix}`)) suffix += 1;
      id = `${id}-${suffix}`;
    }
    seenIds.add(id);
    out.push({
      id,
      date: paymentDateOf(p.date), // 라운드626 점·슬래시 입금일 소실 방지
      amount: amountRounded,
      memo,
      kind,
      // 라운드732: 금액 정정·삭제 뒤 재기록 판정에 수정 시각이 필요하다.
      ...(tombTs(p.updatedAt) !== null ? { updatedAt: typeof p.updatedAt === 'string' ? p.updatedAt : new Date(tombTs(p.updatedAt)).toISOString() } : {}),
    });
  });
  return out;
}

// 라운드742: 삭제 표시(tombstone)가 붙은 입금은 정화·병합 전에도 돈으로
// 세지 않는다. 표시만 있고 기록이 남은 본(백업·수동 편집)에서 받은 돈이
// 되살아나 잔금을 덜 청구하던 경로 차단. 삭제 뒤 재기록(updatedAt가
// 삭제 시각보다 늦음)은 살린다.
const tombTs = (v) => {
  // 라운드762: epoch·한국어 날짜·Date 객체 시각과 없는 날짜 datetime 처리.
  if (v instanceof Date) { const t = v.getTime(); return Number.isFinite(t) ? t : null; }
  if (typeof v === 'number' && Number.isFinite(v)) {
    if (/^\d{8}$/.test(String(v))) return tombTs(String(v));
    if (Math.abs(v) >= 1e12) return v;
    if (Math.abs(v) >= 1e9) return v * 1000;
    return null;
  }
  if (typeof v !== 'string' || !v.trim()) return null;
  const s = v.trim().normalize('NFKC');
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
  const dateOnly = normalizeISODate(s);
  if (/^\d{4}[.\/-]\d{1,2}[.\/-]\d{1,2}$/.test(s) || /^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return dateOnly ? Date.parse(`${dateOnly}T00:00:00+09:00`) : null;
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
export function paymentTombstones(c) {
  const raw = c?.deletedRecords ?? c?.recordTombstones;
  const out = new Map();
  const numOf = (v, fallback) => {
    const n = typeof v === 'number' || typeof v === 'string' ? Number(v) : NaN;
    return Number.isFinite(n) ? Math.min(100000, Math.floor(n)) : fallback;
  };
  const push = (list, id, at, count, keep) => {
    const cleanId = canonId(id);
    const n = numOf(count, 1);
    if (canonId(list) !== 'paymentsLog' || !cleanId || n <= 0) return;
    const prev = out.get(cleanId);
    const ts = tombTs(at);
    const row = { id: cleanId, at: typeof at === 'string' ? at : (ts !== null ? new Date(ts).toISOString() : ''), ts, count: n, keep: Math.max(0, numOf(keep, 0)) };
    if (!prev) { out.set(cleanId, row); return; }
    // 라운드752: 한 본 안 중복 표시는 복사본을 하나씩 지운 것으로 더한다.
    const later = ts !== null && (prev.ts === null || ts > prev.ts) ? row : prev;
    out.set(cleanId, { ...later, count: Math.min(100000, prev.count + n), keep: Math.max(prev.keep, row.keep) });
  };
  if (Array.isArray(raw)) {
    for (const x of raw) {
      if (typeof x === 'string') { const [list, ...rest] = x.split(':'); push(list, rest.join(':'), ''); }
      else if (x && typeof x === 'object') push(x.list || x.kind, x.id, x.at || x.deletedAt, x.count ?? x.n, x.keep);
    }
  } else if (raw && typeof raw === 'object' && raw.paymentsLog && typeof raw.paymentsLog === 'object') {
    const rows = Array.isArray(raw.paymentsLog) ? raw.paymentsLog
      : Object.entries(raw.paymentsLog).map(([k, v]) => (v && typeof v === 'object' ? { id: k, ...v } : k));
    rows.forEach((id) => push('paymentsLog', typeof id === 'object' ? id?.id : id,
      id?.at || id?.deletedAt, typeof id === 'object' ? (id.count ?? id.n) : undefined,
      typeof id === 'object' ? id.keep : undefined));
  }
  return out;
}
export function isPaymentTombstoned(c, p) {
  const t = paymentTombstones(c).get(canonId(p?.id));
  if (!t || t.keep >= t.count) return false;
  // 라운드772: 삭제 뒤 날짜만으로 재기록한 입금(updatedAt 없음)은 입금일이
  // 삭제일보다 늦으면 살린다 — 단계 id(pay-stage-…) 재사용 포함.
  const recTs = tombTs(p?.updatedAt) ?? tombTs(p?.date);
  return !(t.ts !== null && recTs !== null && recTs > t.ts);
}
// 라운드752: 정규화된 원장에 삭제 표시를 다중집합으로 적용한다.
// 표시 count만큼만 지우고 keep만큼은 생존 예약으로 남기며,
// base 표시 count가 넘치면 접미사 복사본(base-2…)까지 지운다.
// 삭제 뒤 재기록(updatedAt가 더 늦음)은 지우지 않는다.
export function livePayments(c, log = normalizePaymentLog(c?.paymentsLog)) {
  const tombs = paymentTombstones(c);
  if (!tombs.size) return log;
  const dead = new Set();
  for (const t of tombs.values()) {
    // 접미사 복사본은 지운 복사본 범위 안의 것만 후보 — 생존본(base-3)을
    // base 표시 count 2가 죽이면 안 된다. 옛 순번 접미사(p1-1)는
    // 확정 키 p1-2를 가리키는 별칭으로 이 범위에 들어온다.
    const m = t.id.match(/^(.*)-(\d+)$/);
    const isPayIndex = /^pay-\d+$/.test(t.id);
    const prefix = isPayIndex ? 'pay' : (m ? m[1] : t.id);
    const firstOcc = isPayIndex ? Number(t.id.slice(4)) + 1 : (m ? Number(m[2]) : 1);
    const occOf = (id) => {
      if (id === prefix) return 1;
      const mm = id.match(/^(.*)-(\d+)$/);
      if (!mm || mm[1] !== prefix) return null;
      return isPayIndex ? Number(mm[2]) + 1 : Number(mm[2]);
    };
    const hasExact = log.some((p) => p.id === t.id); // 라운드762 이미 죽은 정확 id까지 별칭이 번지지 않게
    const candidates = log.filter((p) => {
      if (dead.has(p)) return false;
      if (p.id === t.id) return true;
      const occ = occOf(p.id);
      if (occ === null || occ <= firstOcc) return false;
      // 지운 복사본 범위 안, 생존 예약(keep) 계산용, 또는 옛 접미사
      // 별칭(정확 일치 없음)만 — 생존 접미사 복사본을 죽이지 않는다.
      return occ < firstOcc + t.count || t.keep > 0
        || (!hasExact && m && !isPayIndex && occ === firstOcc + t.count);
    });
    // 라운드772: 순번 표시(pay-1)가 내용 id·명시 id 본에 닿지 않으면
    // 그 순번 행부터 count+keep건을 후보로 본다 (옛 순번 id 별칭).
    if (!candidates.length && isPayIndex) {
      const idx = Number(t.id.slice(4));
      candidates.push(...log.slice(idx, idx + t.count + t.keep).filter((p) => !dead.has(p)));
    }
    if (!candidates.length) continue;
    candidates.sort((a, b) => (a.id === t.id ? 0 : 1) - (b.id === t.id ? 0 : 1)
      || (occOf(a.id) || 0) - (occOf(b.id) || 0));
    const eligible = candidates.filter((p) => {
      // 라운드772: 삭제 뒤 날짜만 재기록 면제 (isPaymentTombstoned와 동일)
      const recTs = tombTs(p.updatedAt) ?? tombTs(p.date);
      return !(t.ts !== null && recTs !== null && recTs > t.ts);
    });
    const budget = Math.max(0, Math.min(t.count, eligible.length, candidates.length - t.keep));
    eligible.slice(0, budget).forEach((p) => dead.add(p));
  }
  return log.filter((p) => !dead.has(p));
}

// 옛 paidAmount를 원장 항목으로 옮긴다. 이미 옮긴 항목(legacy)이 있으면 다시 넣지 않는다.
// paidAmount와 원장이 둘 다 있던 저장본은 합계를 그대로 보존한다(돈이 사라지지 않게) —
// 이중 기록이었다면 4단계 입금 기록에서 눈으로 보고 지울 수 있다.
// 라운드762: 입금일이 Date·epoch·한국어 날짜·시간대 datetime이면 사라지거나 하루 밀렸다.
const paymentDateOf = (v) => {
  const kstDate = (ts) => new Date(ts + 9 * 3600000).toISOString().slice(0, 10);
  if (v instanceof Date) return Number.isFinite(v.getTime()) ? kstDate(v.getTime()) : '';
  if (typeof v === 'number' && Number.isFinite(v)) {
    if (/^\d{8}$/.test(String(v))) return paymentDateOf(String(v));
    const ts = tombTs(v);
    return ts === null ? '' : kstDate(ts);
  }
  if (typeof v !== 'string') return normalizeISODate(v);
  const t = v.trim().normalize('NFKC');
  if (/^\d{10}$/.test(t) || /^\d{13}$/.test(t)) return kstDate(tombTs(t));
  const ymd = t.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (ymd) return normalizeISODate(`${ymd[1]}-${ymd[2]}-${ymd[3]}`);
  const kor = t.match(/^(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일/);
  if (kor) return normalizeISODate(`${kor[1]}-${kor[2]}-${kor[3]}`);
  if (/T.*(Z|[+-]\d{2}:?\d{2})$/i.test(t)) {
    const ts = Date.parse(t);
    return Number.isFinite(ts) ? kstDate(ts) : '';
  }
  return normalizeISODate(t);
};

export function migratePayments(c) {
  // 라운드742: 삭제 표시된 입금은 옮기지 않고, legacy 누적값도 되살리지 않는다.
  // 라운드752: 동일 복사본 중 지운 수(count)만 빼고 생존본은 옮긴다.
  const log = livePayments(c);
  const legacyPaid = finiteAmount(c?.paidAmount);
  if (Number.isFinite(legacyPaid) && Math.round(Math.min(legacyPaid, 1e7) * 10) / 10 > 0 && !log.some((p) => p.id === 'legacy-paid')
    && !isPaymentTombstoned(c, { id: 'legacy-paid' })) {
    log.unshift({
      id: 'legacy-paid',
      date: paymentDateOf(c?.createdAt),
      amount: Math.round(Math.min(legacyPaid, 1e7) * 10) / 10,
      memo: '기존 받은 돈',
      kind: 'legacy',
    });
  }
  return log;
}

export function paymentTotal(log) {
  return normalizePaymentLog(log).reduce((s, p) => s + p.amount, 0);
}

// 현장의 받은 돈 — 원장 합계가 유일한 값이다.
// 단, sanitize를 거치지 않은 옛 모양(paidAmount만 있음)도 잃지 않게 읽는다.
export function paidOf(c) {
  const log = livePayments(c);
  const legacyPaid = finiteAmount(c?.paidAmount);
  const legacy = Number.isFinite(legacyPaid) && legacyPaid > 0 && !log.some((p) => p.id === 'legacy-paid')
    && !isPaymentTombstoned(c, { id: 'legacy-paid' }) ? Math.min(legacyPaid, 1e7) : 0;
  return Math.round((log.reduce((s, p) => s + p.amount, 0) + legacy) * 10) / 10;
}

let seq = 0;
export function newPaymentId() {
  seq += 1;
  return `pay-${Date.now().toString(36)}-${seq}`;
}

export function addPayment(log, { date = '', amount, memo = '입금', kind } = {}) {
  const amt = finiteAmount(amount);
  if (!Number.isFinite(amt) || Math.round(Math.min(amt, 1e7) * 10) / 10 <= 0) return normalizePaymentLog(log);
  const cleanMemo = canonText(memo) || '입금';
  return [
    ...normalizePaymentLog(log),
    { id: newPaymentId(), date: paymentDateOf(date), amount: Math.round(Math.min(amt, 1e7) * 10) / 10,
      memo: cleanMemo,
      kind: ['deposit', 'mid', 'balance', 'etc', 'legacy', 'manual'].includes(kind) ? kind : kindOfMemo(cleanMemo) },
  ];
}

export function updatePayment(log, id, patch = {}) {
  return normalizePaymentLog(log).map((p) => {
    if (p.id !== canonId(id)) return p;
    const amt = patch.amount !== undefined ? finiteAmount(patch.amount) : p.amount;
    return {
      ...p,
      date: patch.date !== undefined ? normalizeISODate(patch.date) : p.date,
      amount: Number.isFinite(amt) && amt > 0 ? Math.round(Math.min(amt, 1e7) * 10) / 10 : p.amount,
      memo: patch.memo !== undefined ? canonText(patch.memo) || p.memo : p.memo,
      kind: patch.kind !== undefined
        ? (['deposit', 'mid', 'balance', 'etc', 'legacy', 'manual'].includes(patch.kind) ? patch.kind : p.kind)
        : p.kind,
      // 라운드732: 정정 시각을 남겨 병합에서 최신 정정이 이기게 한다.
      updatedAt: tombTs(patch.updatedAt) !== null ? (typeof patch.updatedAt === 'string' ? patch.updatedAt : new Date(tombTs(patch.updatedAt)).toISOString()) : new Date().toISOString(),
    };
  });
}

export function removePayment(log, id) {
  return normalizePaymentLog(log).filter((p) => p.id !== canonId(id));
}

// 5단계 입금 확인 체크 — 같은 단계 입금을 두 번 넣지 않는다(멱등).
// 이미 그 단계 기록이 있거나, 받은 돈 합계가 그 단계까지의 누적 예정액에 닿아 있으면
// 새 기록을 만들지 않는다(4단계·홈에서 먼저 적어 둔 돈과 이중 합산 방지).
// 체크를 풀 때는 이 함수를 부르지 않는다 — 돈은 원장에서만 지운다(실수로 사라지지 않게).
export function ensureStagePayment(log, { kind, amount, cumulative, date = '', memo } = {}) {
  const clean = normalizePaymentLog(log);
  const amt = finiteAmount(amount);
  if (!PAYMENT_KINDS.some((k) => k.id === kind) || !Number.isFinite(amt) || amt <= 0) return clean;
  const total = clean.reduce((s, p) => s + p.amount, 0);
  const target = finiteAmount(cumulative);
  if (Number.isFinite(target) && target > 0 && total >= target - 0.5) return clean;
  // 라운드133: 같은 단계 기록이 이미 있어도, 추가금 합의로 받을 돈이 늘어
  // 누적 예정액에 모자라면 다시 체크할 때 모자란 만큼만 보충한다.
  // (예전에는 기록이 있다는 이유만으로 영원히 남은 금액이 안 메워졌다)
  if (clean.some((p) => p.kind === kind) && !(Number.isFinite(target) && target > total)) return clean;
  // 일부만 받아 둔 상태면 누적 예정액까지 모자란 만큼만 넣는다 — 예정액 전액을 또 얹지 않는다.
  // 중도금·잔금을 먼저 체크하면 그 앞 단계까지 받은 것으로 보고 누적액까지 채운다(순서 무관).
  const add = Number.isFinite(target) && target > total ? target - total : amt;
  if (!(Math.round(add * 10) / 10 > 0)) return clean; // 라운드772 0원 보충 금지
  const stageCount = clean.filter((p) => p.kind === kind).length;
  // 라운드762: 앞 단계 기록을 지운 뒤 보충하면 같은 id가 다시 생겨
  // 정규화에서 접미사로 갈라지고 삭제 표시가 엉뚱한 기록을 죽였다.
  let stageId = stageCount ? `pay-stage-${kind}-${stageCount + 1}` : `pay-stage-${kind}`;
  let suffix = stageCount + 2;
  while (clean.some((p) => p.id === stageId)) { stageId = `pay-stage-${kind}-${suffix}`; suffix += 1; }
  return [
    ...clean,
    { id: stageId, date: paymentDateOf(date), amount: Math.round(add * 10) / 10,
      memo: canonText(memo) || PAYMENT_KINDS.find((k) => k.id === kind)?.label || '입금', kind },
  ];
}

// 홈 '실제로 받은 돈' 직접 입력 — 총액을 이 값으로 맞춘다.
// 기존 기록을 한 줄로 합치는 대신, 차액만 조정 항목으로 남겨 기록을 지우지 않는다.
// 총액을 기존 기록 합계보다 낮추려면 기록 자체를 고쳐야 하므로 조정 항목을 음수로 만들지 않고
// 가장 최근 조정 항목부터 줄인다. 그래도 못 맞추면 null을 돌려 화면이 안내하게 한다.
export function setPaidTotal(log, total, date = '') {
  const clean = normalizePaymentLog(log).filter((p) => p.id !== 'pay-adjust');
  const target = finiteAmount(total);
  if (!Number.isFinite(target) || target < 0) return null;
  const base = clean.reduce((s, p) => s + p.amount, 0);
  const diff = Math.round((target - base) * 10) / 10;
  if (diff < 0) return null;
  if (diff === 0) return clean;
  return [...clean, { id: 'pay-adjust', date: paymentDateOf(date), amount: diff, memo: '받은 돈 직접 입력', kind: 'manual' }];
}

// 라운드296: 한글 숫자 금액('삼천만원'·'오백만원'·'일억'·'십만원')을 숫자
// 표기로 바꾼다. 손님 예산 문장·부모님 입금 입력에서 거절·0으로 읽히던 것.
// 단위(십·백·천·만·억) 앞의 숫자말만 바꾸므로 '일요일·삼일'은 건드리지 않는다.
const KOR_DIGIT_WORD = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 };
// 라운드502: '삼백오십만원·백오십만원·십오만원'처럼 십·백 자리가 섞인
// 한글 금액이 거절돼 입금·예산 기록이 막혔다. 한자어 수사를 통째로 읽어
// 만원 표기로 바꾼다. '만원' 단독(단위 안내문)과 '일요일'은 건드리지 않는다.
function sinoWonValue(seq) {
  let total = 0; let section = 0; let num = null;
  for (const ch of seq) {
    if (KOR_DIGIT_WORD[ch]) num = KOR_DIGIT_WORD[ch];
    else if (ch === '십' || ch === '백' || ch === '천') { section += (num ?? 1) * { 십: 10, 백: 100, 천: 1000 }[ch]; num = null; }
    else if (ch === '만' || ch === '억') { section += num || 0; total += (section || 1) * (ch === '만' ? 10000 : 100000000); section = 0; num = null; }
  }
  return total + section + (num || 0);
}
export function normalizeKorAmountText(text = '') {
  return String(text || '')
    .replace(/(?<![\d일이삼사오육칠팔구십백천만억])([일이삼사오육칠팔구십백천만억]+)원/g, (m, seq) =>
      (/[만억]/.test(seq) && seq.length >= 2 ? `${sinoWonValue(seq) / 10000}만원` : m))
    .replace(/(?<![\d일이삼사오육칠팔구십백천만억])([일이삼사오육칠팔구십백천]+만)(?![가-힣])/g, (m, seq) => `${sinoWonValue(seq) / 10000}만원`)
    // 라운드517: 범위 예산 '삼백에서 사백만원'의 앞 숫자는 만이 생략돼 있다.
    .replace(/(?<![\d일이삼사오육칠팔구십백천만억])([일이삼사오육칠팔구십백천]+)(?=에서\s*(?:[\d,]+|[일이삼사오육칠팔구십백천만억]+)만원)/g,
      (m, seq) => `${sinoWonValue(`${seq}만`) / 10000}만원`)
    // 라운드306: '천이백만원'(1200만)·'천백만원'·'억이천'처럼 1을 생략한
    // 표기가 거절돼 입금 기록이 막혔다. 단위 앞 생략된 1을 먼저 채운다.
    .replace(/(?<=^|\s|억|만|천)(천|백)(?=[일이삼사오육칠팔구천백\d]|만)/g, (m, unit) => `1${unit}`)
    .replace(/^억(?=[일이삼사오육칠팔구\d])/, '1억')
    .replace(/([일이삼사오육칠팔구])(?=[십백천만억])/g, (m, w) => String(KOR_DIGIT_WORD[w]))
    .replace(/(\d)십(\d)(?=만)/g, (m, a, b) => String(Number(a) * 10 + Number(b)))
    .replace(/(^|[^\d천백억만])(십|백|천)(?=만|억)/g, (m, pre, unit) => `${pre}${{ 십: 10, 백: 100, 천: 1000 }[unit]}`);
}

// 금액 입력 파싱 — "1,000,000"·"100만원"·"100"을 모두 만원 숫자로 읽는다.
// 원 단위로 적은 큰 숫자는 만원으로 나눠 읽되, 화면이 결과를 보여 주고 확인받게 한다.
// 라운드106: 부모님이 실제로 적는 "1억2천"·"120만5천원"·"2천만원"·전각 숫자·
// "100 만원"·₩ 표기도 읽는다. 단위 없는 숫자는 기존 규칙(만원, 5자리 이상 확인 요구) 유지.
export function parseManwonInput(raw) {
  // 라운드732: 배열([100]→'100')·불리언이 금액으로 읽히지 않게 막는다.
  if (typeof raw !== 'string' && typeof raw !== 'number') return { ok: false, reason: '금액을 적어주세요.' };
  const s = normalizeKorAmountText(String(raw ?? '').normalize('NFKC'))
    .replace(/[₩,\s]/g, '')
    .trim();
  if (!s) return { ok: false, reason: '금액을 적어주세요.' };
  let n = null;
  // 라운드288: 부모님이 실제로 적는 '2천5백만원'·'1억2천5백만원'·
  // '100만5000원'이 거절돼 입금 기록이 막혔다.
  const cheonBaek = s.match(/^(?:(\d+(?:\.\d+)?)억)?(\d+(?:\.\d+)?)천(\d+(?:\.\d+)?)백만원?$/);
  const manWonTail = s.match(/^(\d+(?:\.\d+)?)만(\d{1,4})원$/);
  if (cheonBaek) {
    n = Number(cheonBaek[1] || 0) * 10000 + Number(cheonBaek[2]) * 1000 + Number(cheonBaek[3]) * 100;
  } else if (manWonTail) {
    n = Number(manWonTail[1]) + Number(manWonTail[2]) / 10000;
  }
  // 억·천만·백만·만·천 복합 표기 (예: 1억2천, 1억2000만, 120만5천원, 2천만원)
  const combo = n === null ? s.match(/^(?:(\d+(?:\.\d+)?)억)?(?:(\d+(?:\.\d+)?)천만)?(?:(\d+(?:\.\d+)?)백만)?(?:(\d+(?:\.\d+)?)십만)?(?:(\d+(?:\.\d+)?)만)?(?:(\d+(?:\.\d+)?)천)?(?:(\d+(?:\.\d+)?)백)?원?$/) : null;
  if (n !== null) {
    // 위에서 읽은 표기 그대로 쓴다
  } else if (combo && combo.slice(1).some((v) => v !== undefined) && /[억천만]/.test(s)) {
    // "1억2천"의 천은 천만, "120만5천"의 천은 천원이다 — 만 단위가 이미 나왔는지가 기준.
    const manSeen = combo[2] !== undefined || combo[3] !== undefined || combo[4] !== undefined || combo[5] !== undefined;
    const bigTail = combo[1] !== undefined && !manSeen; // 억 뒤 만 생략 표기만 천만·백만으로 읽는다
    n = Number(combo[1] || 0) * 10000
      + Number(combo[2] || 0) * 1000
      + Number(combo[3] || 0) * 100
      + Number(combo[4] || 0) * 10
      + Number(combo[5] || 0)
      + Number(combo[6] || 0) * (bigTail ? 1000 : 0.1)
      + Number(combo[7] || 0) * (bigTail ? 100 : 0.01);
  } else {
    const m = s.match(/^(\d+(?:\.\d+)?)(만원|만|원)?$/);
    if (!m) return { ok: false, reason: '숫자만 적어주세요. 예: 100 (만원 단위), 1억2천도 됩니다' };
    n = Number(m[1]);
    if (m[2] === '원' || (!m[2] && n >= 100000)) n = n / 10000; // 원 단위 입력
    // 99999를 만원으로 읽으면 9.9억 입금이 된다 — 단위 없는 5자리 이상은 확인을 요구한다 (라운드13 QA)
    if (!m[2] && n >= 10000) return { ok: false, reason: '금액이 큽니다. 만원 단위인지 확인해 주세요. 예: 100만원이면 100, 원 단위면 1000000원' };
  }
  if (!Number.isFinite(n) || n <= 0) return { ok: false, reason: '0보다 큰 금액을 적어주세요.' };
  if (n > 100000) return { ok: false, reason: '금액이 너무 큽니다. 만원 단위로 적어주세요. 예: 100' };
  const amount = Math.round(n * 10) / 10;
  if (!(amount > 0)) return { ok: false, reason: '금액이 너무 작습니다. 만원 단위로 적어주세요. 예: 100' };
  return { ok: true, amount };
}
