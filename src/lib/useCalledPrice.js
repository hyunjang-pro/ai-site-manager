import { useEffect, useRef, useState } from 'react';
import { parseManwonInput } from './payments.js';

// 라운드112: 부른 금액 칸에 "1억2천"이라 적으면 예전엔 글자가 지워져 12만원이 됐다.
// 억·천 표기는 만원으로 읽고, 읽을 수 없는 글은 저장값을 건드리지 않는다.
export function parseCalledPriceDraft(v) {
  // 라운드503: 한글 숫자말이 지워져 '삼백만원'이 100만원, '오천만원'이
  // 1,000만원으로 깎여 저장됐다. 숫자말을 살려 금액 파서로 읽고, 음수
  // 표기와 원 단위 표기('10,000,000원')도 만원으로 잘못 읽지 않는다.
  if (/^\s*-/.test(String(v ?? ''))) return { draft: String(v).slice(0, 16), amount: null, invalid: true };
  const raw = String(v ?? '').replace(/[^\d.억천만백십일이삼사오육칠팔구원,\s]/g, '').slice(0, 16);
  if (!raw.trim()) return { draft: '', amount: null };
  if (!/[억천만백십일이삼사오육칠팔구원]/.test(raw)) {
    const clean = raw.replace(/[^0-9]/g, '').slice(0, 7);
    return { draft: clean, amount: clean === '' ? null : Number(clean) };
  }
  const parsed = parseManwonInput(raw);
  return { draft: raw, amount: parsed.ok ? Math.round(parsed.amount) : null, invalid: !parsed.ok };
}

// '내가 부를/부른 금액' 입력 상태 — 2단계 가견적과 4단계 최종·수익이 같은 저장값(calledPrice)을 쓴다.
// 저장값이 비어 있으면 앱이 계산한 최종 견적(앱 계산가)이 기본값이고, 비우면 다시 앱 계산가로 돌아간다.
const toText = (v) => {
  if (v === '' || v === null || v === undefined) return '';
  const s = String(v).trim();
  if (/^\d+$/.test(s)) return s; // 입력한 그대로 (앞자리 0도 유지)
  const n = Number(s);
  return Number.isFinite(n) ? String(Math.max(0, Math.round(n))) : '';
};

export function useCalledPrice(c, calc, update) {
  const appPrice = Math.round(Number(calc?.appClientPrice ?? calc?.clientPrice) || 0);
  const stored = c?.calledPrice;
  const noCalled = stored === '' || stored === null || stored === undefined;
  const [draft, setDraft] = useState(() => (noCalled ? String(appPrice) : toText(stored)));
  // 사용자가 입력칸을 직접 비운 순간 — 저장값이 ''로 돌아와도 칸을 다시 채우지 않는다.
  // (예전에는 641의 마지막 '6'을 지우면 저장값 '' → 앱 계산가 641이 곧바로 되살아났다)
  const selfCleared = useRef(false);

  useEffect(() => {
    if (selfCleared.current) {
      if (noCalled) return; // 아직 사용자가 지운 빈칸 — 그대로 둔다
      selfCleared.current = false; // 다른 경로로 새 금액이 확정됨
    }
    setDraft(noCalled ? String(appPrice) : toText(stored));
  }, [stored, appPrice, noCalled]);

  const commit = (v) => {
    const { draft: next, amount } = parseCalledPriceDraft(v);
    setDraft(next);
    selfCleared.current = next === '';
    // 억·천 표기를 아직 다 적지 않았으면(예: "1억") 읽힌 값으로 저장하되,
    // 읽을 수 없는 상태에서는 저장값을 지우지 않는다.
    if (update && amount !== null) update({ calledPrice: String(amount) });
    else if (update && next === '') update({ calledPrice: '' });
  };
  // 빈칸으로 칸을 떠나면 앱 계산가를 다시 보여준다 (저장값은 비운 채 = 앱 계산가 기준)
  const settle = () => {
    if (String(draft).trim() === '') {
      selfCleared.current = false;
      setDraft(String(appPrice));
      if (update) update({ calledPrice: '' });
      return;
    }
    // 칸을 떠날 때 억·천 표기를 만원 숫자로 바꿔 보여 준다 (1억2천 → 12000)
    const { amount } = parseCalledPriceDraft(draft);
    if (amount !== null) {
      setDraft(String(amount));
      if (update) update({ calledPrice: String(amount) });
    }
  };
  const parsedDraft = parseCalledPriceDraft(draft);
  const effective = parsedDraft.amount === null ? appPrice : Math.max(0, Math.round(parsedDraft.amount));
  const reset = () => {
    selfCleared.current = false;
    setDraft(String(appPrice));
    if (update) update({ calledPrice: '' });
  };
  return { draft, commit, settle, reset, appPrice, noCalled, effective, setDraft };
}
