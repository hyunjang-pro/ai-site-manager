// 가족 단가 입력 유도 (라운드67) — 강요 금지, "기본값이 맞아요"도 완료로 인정.
// 미입력 = 기본값 그대로이고 아직 확인 표시가 없는 칸. 값을 바꾸거나
// 기본값 맞다고 확인하면 그 칸은 끝난 것으로 본다. 닫으면 30일 다시 안 띄운다.
import { DEFAULT_RATES, getRate, rateRaw } from './rates.js';

export const RATE_GUIDE_FIELDS = [
  { path: ['site', 'protect'], label: '보양 (1곳)', unit: '만원', why: '시장 청구보다 낮게 잡혀 있어 우리 실제 값이 중요해요' },
  { path: ['labor', 'demolition'], label: '기공 일당', unit: '만원/일', why: '철거 인건비의 기준이에요' },
  { path: ['labor', 'helper'], label: '조공 일당', unit: '만원/일', why: '보조 인부 일당이에요' },
  { path: ['material', 'silkRoll'], label: '실크 벽지 매입가', unit: '만원/롤', why: '자재상에 실제로 내는 값이에요' },
  { path: ['material', 'sinkPerM'], label: '싱크대 매입가', unit: '만원/m', why: '주방 자재값이에요' },
  { path: ['material', 'fixture'], label: '도기·수전 세트', unit: '만원/칸', why: '욕실 자재값이에요' },
];

export const RATE_GUIDE_SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;

const keyOf = (path) => path.join('.');

export function rateGuideStatus(rates, confirmed = {}, dismissedUntil = 0, now = Date.now()) {
  const rows = RATE_GUIDE_FIELDS.map((f) => {
    const value = Number(rateRaw(rates, f.path));
    const def = getRate(DEFAULT_RATES, f.path, 0);
    const changed = Number.isFinite(value) && value !== def;
    const done = changed || confirmed?.[keyOf(f.path)] === true;
    return { ...f, key: keyOf(f.path), value: Number.isFinite(value) ? value : def, defaultValue: def, changed, done };
  });
  const pending = rows.filter((r) => !r.done);
  return {
    rows,
    pending,
    doneCount: rows.length - pending.length,
    total: rows.length,
    // 전부 끝났거나 최근에 닫았으면 유도 카드를 띄우지 않는다
    show: pending.length > 0 && !(Number(dismissedUntil) > now),
  };
}

export function confirmRateDefaults(confirmed = {}, fields = RATE_GUIDE_FIELDS) {
  const next = { ...(confirmed || {}) };
  fields.forEach((f) => { next[keyOf(f.path)] = true; });
  return next;
}

// 저장 때 실제로 바꾼 칸은 확인한 것으로 기록한다.
export function markChangedRatesConfirmed(confirmed = {}, beforeRates, afterRates) {
  const next = { ...(confirmed || {}) };
  RATE_GUIDE_FIELDS.forEach((f) => {
    if (String(rateRaw(beforeRates, f.path)) !== String(rateRaw(afterRates, f.path))) {
      next[keyOf(f.path)] = true;
    }
  });
  return next;
}
