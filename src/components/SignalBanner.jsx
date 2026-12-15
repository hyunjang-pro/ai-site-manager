import React from 'react';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { cx } from './ui.jsx';

const STYLE = {
  green: { box: 'bg-emerald-50 ring-emerald-300', title: 'text-emerald-900', sub: 'text-emerald-800', Icon: CheckCircle2 },
  yellow: { box: 'bg-amber-50 ring-amber-300', title: 'text-amber-900', sub: 'text-amber-800', Icon: AlertTriangle },
  red: { box: 'bg-rose-50 ring-rose-300', title: 'text-rose-900', sub: 'text-rose-800', Icon: XCircle },
};

// 판단 배너 — 2단계(보내기)와 4단계(판단)가 같은 문장·같은 색으로 한 번만 말한다.
export default function SignalBanner({ signal, caption }) {
  const s = STYLE[signal.level] || STYLE.yellow;
  const Icon = s.Icon;
  return (
    <div className={cx('rounded-2xl px-4 py-3 ring-1', s.box)} role="status" aria-label={`판단: ${signal.title}`}>
      <p className={cx('flex items-start gap-2 text-base font-black leading-6', s.title)}>
        <Icon aria-hidden className="mt-0.5 h-6 w-6 shrink-0" strokeWidth={2.4} />
        <span>{signal.title}</span>
      </p>
      {signal.reasons?.length ? (
        <ul className="mt-1.5 space-y-1">
          {signal.reasons.slice(0, 3).map((r, i) => (
            <li key={i} className={cx('text-sm font-semibold leading-6', s.sub)}>
              · {r}
            </li>
          ))}
        </ul>
      ) : null}
      {caption ? <p className={cx('mt-1 text-xs font-semibold leading-5', s.sub)}>{caption}</p> : null}
    </div>
  );
}
