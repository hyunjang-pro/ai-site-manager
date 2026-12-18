import React, { useMemo, useRef, useState } from 'react';
import { buildShowModel } from '../lib/showMode.js';

// 손님께 보여주기 모드 (라운드61): 내부 숫자가 없는 화면만 띄운다.
// 나가기는 아래 버튼을 2초 꾹 눌러야 한다 — 손님이 실수로 눌러 내부 화면으로
// 돌아가는 사고를 막는다. 부모님께는 "꾹 누르면 나가요"로 안내한다.
export default function CustomerShowMode({ c, calc, design, waste, onExit }) {
  const model = useMemo(() => buildShowModel(c, calc, design, waste), [c, calc, design, waste]);
  const [holding, setHolding] = useState(false);
  const timer = useRef(null);
  const startHold = () => {
    if (timer.current) return; // 키 반복·두 손가락으로 타이머가 겹치지 않게
    setHolding(true);
    timer.current = window.setTimeout(() => { timer.current = null; setHolding(false); onExit?.(); }, 2000);
  };
  const cancelHold = () => {
    setHolding(false);
    if (timer.current) { window.clearTimeout(timer.current); timer.current = null; }
  };
  const won = (man) => `${Math.round(man).toLocaleString('ko-KR')}만원`;
  return (
    <div className="fixed inset-0 z-[120] overflow-y-auto bg-white" role="dialog" aria-modal="true" aria-label="손님께 보여주는 견적 화면">
      <div className="mx-auto max-w-2xl px-5 pb-36 pt-8">
        <p className="text-sm font-medium text-ink-3">{model.supplierName || '견적 안내'}</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">{model.title}</h1>
        <p className="mt-2 text-base font-medium text-ink-2">
          {model.client}님 · {model.site} · {model.size}
        </p>
        {model.isPrelim ? (
          <p className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-base font-medium leading-7 text-amber-900 ring-1 ring-amber-200">
            가견적입니다. 현장 답사 후 확정 금액을 다시 말씀드립니다.
            {model.prelimReasons?.length ? <span className="mt-1 block">{model.prelimReasons.join(' · ')}</span> : null}
          </p>
        ) : null}
        {model.summary ? <p className="mt-4 text-base leading-7 text-ink-2">{model.summary}</p> : null}

        {/* 라운드73: 합계 먼저 — 내역 줄 금액을 총액으로 읽는 오해를 막는다 */}
        <div className="mt-5 rounded-3xl bg-slate-50 px-4 py-4 ring-1 ring-slate-200">
          <div className="flex items-center justify-between">
            <span className="text-base font-medium text-ink-2">합계{model.vatIncluded ? ' (부가세 포함)' : ' (부가세 별도)'}</span>
            <span className="num text-3xl font-bold tracking-tight text-ink">{won(model.total)}</span>
          </div>
          <p className="mt-2 text-sm leading-6 text-ink-3">{model.vatNote}</p>
          {(model.subsidyLines || []).map((l, i) => (
            <p key={i} className="mt-1 text-sm font-semibold leading-6 text-ink-2">{l}</p>
          ))}
          <p className="mt-1 text-sm leading-6 text-ink-3">공사 기간: {model.periodText}</p>
          <p className="mt-1 text-sm leading-6 text-ink-3">결제: {model.paymentText}</p>
          {model.validUntil ? <p className="mt-1 text-sm leading-6 text-ink-3">이 견적은 {model.validUntil}까지 유효합니다.</p> : null}
        </div>

        <p className="mt-6 text-base font-medium text-ink">합계를 나눈 내역 <span className="text-sm font-normal text-ink-3">(따로 더하지 마세요)</span></p>
        <div className="mt-2 divide-y divide-slate-100 rounded-3xl ring-1 ring-slate-200">
          {model.lines.map((l, i) => (
            <div key={i} className="flex items-start justify-between gap-3 px-4 py-3.5">
              <div className="min-w-0">
                <p className="text-base font-medium text-ink">{l.name}</p>
                {l.detail ? <p className="mt-0.5 text-sm leading-6 text-ink-3">{l.detail}</p> : null}
              </div>
              {l.amount !== 0 ? <p className="num shrink-0 text-base font-medium text-ink">{l.amount < 0 ? `-${won(-l.amount)}` : won(l.amount)}</p> : null}
            </div>
          ))}
        </div>

        {model.excluded.length ? (
          <div className="mt-5">
            <p className="text-base font-medium text-ink">합계에 포함되지 않은 것</p>
            <ul className="mt-2 space-y-1">
              {model.excluded.map((x, i) => (
                <li key={i} className="text-base leading-7 text-ink-2">· {x}</li>
              ))}
            </ul>
          </div>
        ) : null}
        {(model.clauses || []).length ? (
          <div className="mt-5">
            <p className="text-base font-medium text-ink">꼭 확인해 주세요</p>
            <ul className="mt-2 space-y-1">
              {model.clauses.map((x, i) => (
                <li key={i} className="text-sm leading-6 text-ink-2">· {x}</li>
              ))}
            </ul>
          </div>
        ) : null}
        {model.supplierPhone ? (
          <p className="mt-6 text-base font-medium text-ink-2">문의: {model.supplierPhone}</p>
        ) : null}
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white/95 px-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] pt-3 no-print">
        <button
          type="button"
          aria-label="꾹 눌러서 보여주기 모드 나가기"
          className={`min-h-16 w-full rounded-2xl text-lg font-medium transition ${holding ? 'bg-rose-600 text-white' : 'bg-slate-100 text-ink-2'}`}
          onPointerDown={startHold}
          onPointerUp={cancelHold}
          onPointerLeave={cancelHold}
          onPointerCancel={cancelHold}
          onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); startHold(); } }}
          onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') cancelHold(); }}
          onBlur={cancelHold}
          onContextMenu={(e) => e.preventDefault()}
        >
          {holding ? '계속 누르고 계세요…' : '나가려면 꾹 누르세요 (2초)'}
        </button>
      </div>
    </div>
  );
}
