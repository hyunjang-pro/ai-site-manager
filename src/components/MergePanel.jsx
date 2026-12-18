import React, { useMemo, useState } from 'react';
import { analyzeMerge, applyMerge, mergeSummaryText } from '../lib/merge.js';
import { cx } from './ui.jsx';

// 두 폰/두 화면 병합 선택 (라운드76) — 충돌 현장은 돈(입금·합의·보낸 판)부터
// 보여 주고 큰 버튼으로 고르게 한다. 안 고르면 이 폰 내용이 유지된다.
export default function MergePanel({ currentCases, incomingCases, incomingLabel = '다른 쪽', deletedHere = [], deletedThere = [], onApply, onCancel }) {
  const analysis = useMemo(
    () => analyzeMerge(currentCases, incomingCases, { deletedHere, deletedThere }),
    [currentCases, incomingCases, deletedHere, deletedThere],
  );
  const [choices, setChoices] = useState({});
  const pick = (id, side) => setChoices((prev) => ({ ...prev, [id]: side }));

  return (
    <div className="mt-3 space-y-3">
      <p className="text-base font-medium leading-7 text-ink-2">{mergeSummaryText(analysis)}</p>
      {analysis.conflicts.map((cf) => {
        const choice = choices[cf.id] || 'current';
        return (
          <div key={cf.id} className="rounded-2xl bg-white p-3 ring-1 ring-amber-300">
            <p className="text-base font-medium text-ink">{cf.title}</p>
            {cf.reasons.map((r) => (
              <p key={r.kind} className="mt-0.5 text-sm font-medium leading-6 text-amber-900">{r.label}</p>
            ))}
            {cf.reasons.every((r) => r.kind === 'deleted') ? null : (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button type="button" aria-pressed={choice === 'current'} onClick={() => pick(cf.id, 'current')}
                className={cx('min-h-14 rounded-2xl px-3 text-base font-medium', choice === 'current' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-ink')}>
                {choice === 'current' ? '✓ ' : ''}이 폰 내용 쓰기
              </button>
              <button type="button" aria-pressed={choice === 'incoming'} onClick={() => pick(cf.id, 'incoming')}
                className={cx('min-h-14 rounded-2xl px-3 text-base font-medium', choice === 'incoming' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-ink')}>
                {choice === 'incoming' ? '✓ ' : ''}{incomingLabel} 내용 쓰기
              </button>
            </div>
            )}
          </div>
        );
      })}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="min-h-14 rounded-2xl bg-brand px-3 text-base font-medium text-white"
          onClick={() => onApply(applyMerge(currentCases, incomingCases, choices, { deletedHere, deletedThere }), analysis)}>
          합쳐서 저장하기
        </button>
        <button type="button" className="min-h-14 rounded-2xl bg-white px-3 text-base font-medium text-ink ring-1 ring-slate-300" onClick={onCancel}>
          지금은 안 합치기
        </button>
      </div>
      <p className="text-sm font-medium leading-6 text-ink-3">
        {analysis.removedByDelete?.length || analysis.suppressedDeleted?.length
          ? '입금·합의 기록 없이 지웠던 현장만 삭제가 이어지고, 돈 기록 있는 현장은 지워지지 않아요.'
          : '합쳐도 어느 쪽 현장도 지워지지 않아요.'}{' '}
        잘못 합쳤으면 설정에서 불러오기 전 백업 파일로 되돌릴 수 있어요.
      </p>
    </div>
  );
}
