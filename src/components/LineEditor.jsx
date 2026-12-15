import React, { useState } from 'react';
import { SectionCard, SmallButton, TextInput, cx } from './ui.jsx';

// 견적 줄 직접 수정 · 추가 작업 · 바꾼 내역(되돌리기) · 작업일수 3선택
// 부모님용: 큰 버튼, 쉬운 말. 내부 원가·마진은 이 카드 밖(손님 문서)으로 나가지 않는다.
const now = () => new Date().toISOString();
const num = (v) => Math.max(0, Number(String(v).replace(/[^\d.]/g, '')) || 0);

export default function LineEditor({ c, update, calc, showToast }) {
  const [openKey, setOpenKey] = useState('');
  const [draft, setDraft] = useState({});
  const [extra, setExtra] = useState({ name: '', amount: '', agreed: false, axis: 'labor' });
  const journal = Array.isArray(c.editJournal) ? c.editJournal : [];

  const pushJournal = (label, before) => [
    { at: now(), label, before },
    ...journal,
  ].slice(0, 30);

  const saveEdit = (item) => {
    const kind = draft.kind || 'amount';
    const edit = { kind, reason: draft.reason || '', at: now(), engineAmountMan: item.engineAmount };
    if (kind === 'qty') { edit.qty = num(draft.qty); edit.unit = num(draft.unit); }
    else if (kind === 'labor') { edit.people = num(draft.people); edit.days = num(draft.days); edit.wage = num(draft.wage); }
    else edit.amount = num(draft.amount);
    const amt = edit.kind === 'qty' ? edit.qty * edit.unit : edit.kind === 'labor' ? edit.people * edit.days * edit.wage : edit.amount;
    if (!(amt > 0)) { showToast?.('금액이 0원입니다 — 값을 채워주세요. 0원으로 바꾸려면 포함/제외를 쓰세요'); return; }
    update({
      lineEdits: { ...(c.lineEdits || {}), [item.key]: edit },
      editJournal: pushJournal(`'${item.name}' 줄 수정`, { lineEdits: c.lineEdits || {} }),
    });
    setOpenKey('');
    showToast?.('줄을 고쳤습니다 — 총액·남는 돈이 다시 계산됩니다');
  };

  const addExtra = () => {
    if (!extra.name.trim() || !(num(extra.amount) > 0)) { showToast?.('추가 작업 이름과 금액을 적어주세요'); return; }
    if (/원가|마진|순익|예비|내부|석면/.test(extra.name)) { showToast?.('손님 문서에 나가는 이름이라 내부 말은 쓸 수 없습니다'); return; }
    const line = { id: `x${Date.now()}`, name: extra.name.trim(), clientName: extra.name.trim(), axis: extra.axis || 'labor', kind: 'amount', amount: num(extra.amount), agreed: extra.agreed, reason: '현장에서 발견', at: now() };
    update({
      extraLines: [...(c.extraLines || []), line],
      editJournal: pushJournal(`추가 작업 '${line.name}' ${line.amount}만`, { extraLines: c.extraLines || [] }),
    });
    setExtra({ name: '', amount: '', agreed: false });
    showToast?.(extra.agreed ? '추가 작업을 넣었습니다 (합의됨)' : '추가 작업을 넣었습니다 — 손님 합의 전이라고 표시됩니다');
  };

  const undoLast = () => {
    const last = journal[0];
    if (!last) return;
    update({ ...last.before, editJournal: journal.slice(1) });
    showToast?.(`되돌렸습니다: ${last.label}`);
  };

  const setDays = (mode) => {
    const cur = calc.workDays || 1;
    const input = window.prompt(
      mode === 'people' ? '사람이 더 들어갑니다. 며칠로 잡을까요? (인건비는 줄 수정에서 같이 고쳐주세요)'
        : mode === 'wait' ? '기다리는 날만 늘었습니다. 며칠로 잡을까요? (비용은 그대로)'
        : '사람을 더 넣어 빨리 끝냅니다. 며칠로 잡을까요?',
      String(cur)
    );
    if (input == null) return;
    const days = num(input);
    if (!(days > 0)) return;
    update({
      scheduleEdit: { days, mode },
      workDays: days,
      editJournal: pushJournal(`작업일수 ${cur}일 → ${days}일 (${mode === 'wait' ? '대기' : mode === 'faster' ? '인원추가' : '사람추가'})`, { scheduleEdit: c.scheduleEdit || {}, workDays: c.workDays || '' }),
    });
  };

  const items = (calc.items || []).filter((i) => !i.conditional && Number(i.amount) !== 0);

  return (
    <SectionCard fold title="견적 줄 직접 고치기" subtitle="수량·단가·인원·일수를 직접 바꿀 수 있습니다. 고치면 총액·남는 돈·신호등이 같이 바뀝니다.">
      <div className="space-y-2">
        {calc.hasCalledPrice ? (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-[12px] font-bold leading-5 text-amber-900">
            손님과 합의한 금액 {Math.round(calc.clientPrice).toLocaleString('ko-KR')}만원은 그대로입니다. 줄을 고치면 남는 돈만 다시 계산됩니다.
          </p>
        ) : null}
        {items.map((i) => (
          <div key={i.key || i.id} className="rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[13px] font-bold leading-5 text-ink">
                  {i.name}
                  {i.edited ? <span className="ml-1 rounded bg-blue-50 px-1 py-0.5 text-[11px] font-extrabold text-blue-800">직접 수정</span> : null}
                  {i.isExtraLine && !i.agreed ? <span className="ml-1 rounded bg-amber-50 px-1 py-0.5 text-[11px] font-extrabold text-amber-800">합의 전</span> : null}
                </p>
                {i.detail ? <p className="text-[11px] leading-4 text-ink-3">{i.detail}</p> : null}
                {i.editStale ? <p className="text-[11px] font-bold leading-4 text-rose-700">앱 계산값이 바뀌었습니다 (앱 {Math.round(i.engineAmount)}만) — 고친 값을 다시 확인하세요.</p> : null}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="num text-[13px] font-extrabold text-ink-2">{Math.round(i.amount).toLocaleString('ko-KR')}만</span>
                {i.isExtraLine ? (
                  <>
                    <button type="button" className="min-h-11 rounded-full border border-slate-300 bg-white px-3 text-xs font-extrabold"
                      onClick={() => update({ extraLines: (c.extraLines || []).map((x) => (`extra_${x.id}` === i.key ? { ...x, agreed: !x.agreed } : x)) })}>
                      {i.agreed ? '합의 취소' : '합의됨으로'}
                    </button>
                    <button type="button" className="min-h-11 rounded-full border border-rose-300 bg-white px-3 text-xs font-extrabold text-rose-700"
                      onClick={() => { if (window.confirm('이 추가 작업을 지울까요?')) update({ extraLines: (c.extraLines || []).filter((x) => `extra_${x.id}` !== i.key) }); }}>
                      지우기
                    </button>
                  </>
                ) : (
                  <button type="button" className="min-h-11 rounded-full border border-slate-300 bg-white px-3 text-xs font-extrabold"
                    onClick={() => { setOpenKey(openKey === i.key ? '' : i.key); setDraft({ kind: 'amount', amount: String(Math.round(i.amount)) }); }}>
                    고치기
                  </button>
                )}
              </div>
            </div>
            {openKey === i.key ? (
              <div className="mt-2 space-y-2 border-t border-slate-100 pt-2">
                <div className="grid grid-cols-3 gap-1.5">
                  {[['amount', '금액 직접'], ['qty', '수량 × 단가'], ['labor', '명 × 일 × 일당']].map(([k, label]) => (
                    <button key={k} type="button" onClick={() => setDraft({ ...draft, kind: k })}
                      className={cx('min-h-11 rounded-xl border text-xs font-extrabold', (draft.kind || 'amount') === k ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white')}>
                      {label}
                    </button>
                  ))}
                </div>
                {(draft.kind || 'amount') === 'amount' ? (
                  <TextInput inputMode="numeric" aria-label="금액(만원)" value={draft.amount || ''} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} placeholder="금액 (만원)" />
                ) : draft.kind === 'qty' ? (
                  <div className="grid grid-cols-2 gap-2">
                    <TextInput inputMode="decimal" aria-label="수량" value={draft.qty || ''} onChange={(e) => setDraft({ ...draft, qty: e.target.value })} placeholder="수량" />
                    <TextInput inputMode="decimal" aria-label="단가(만원)" value={draft.unit || ''} onChange={(e) => setDraft({ ...draft, unit: e.target.value })} placeholder="단가 (만원)" />
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    <TextInput inputMode="decimal" aria-label="몇 명" value={draft.people || ''} onChange={(e) => setDraft({ ...draft, people: e.target.value })} placeholder="몇 명" />
                    <TextInput inputMode="decimal" aria-label="며칠" value={draft.days || ''} onChange={(e) => setDraft({ ...draft, days: e.target.value })} placeholder="며칠" />
                    <TextInput inputMode="numeric" aria-label="일당(만원)" value={draft.wage || ''} onChange={(e) => setDraft({ ...draft, wage: e.target.value })} placeholder="일당 (만원)" />
                  </div>
                )}
                <div className="flex gap-2">
                  <SmallButton onClick={() => saveEdit(i)}>이 값으로 바꾸기</SmallButton>
                  {i.edited ? (
                    <SmallButton onClick={() => {
                      const next = { ...(c.lineEdits || {}) }; delete next[i.key];
                      update({ lineEdits: next, editJournal: pushJournal(`'${i.name}' 수정 취소`, { lineEdits: c.lineEdits || {} }) });
                      setOpenKey('');
                    }}>앱 계산값으로 되돌리기</SmallButton>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        ))}

        <div className="rounded-xl bg-slate-50 px-3 py-3">
          <p className="text-[13px] font-extrabold text-ink">현장에서 발견한 추가 작업 넣기</p>
          <div className="mt-2 grid grid-cols-[1fr_110px] gap-2">
            <TextInput aria-label="추가 작업 이름" value={extra.name} onChange={(e) => setExtra({ ...extra, name: e.target.value })} placeholder="예: 배관 교체" />
            <TextInput inputMode="numeric" aria-label="추가 금액(만원)" value={extra.amount} onChange={(e) => setExtra({ ...extra, amount: e.target.value })} placeholder="금액(만)" />
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {[['labor', '인건비'], ['material', '자재'], ['waste', '폐기물'], ['equip', '장비']].map(([k, label]) => (
              <button key={k} type="button" onClick={() => setExtra({ ...extra, axis: k })}
                className={cx('min-h-11 rounded-xl border text-xs font-extrabold', (extra.axis || 'labor') === k ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white')}>{label}</button>
            ))}
          </div>
          <label className="mt-2 flex min-h-11 items-center gap-2 text-[13px] font-bold text-ink-2">
            <input type="checkbox" className="h-5 w-5" checked={extra.agreed} onChange={(e) => setExtra({ ...extra, agreed: e.target.checked })} />
            손님과 금액까지 합의했습니다
          </label>
          <SmallButton onClick={addExtra}>+ 추가 작업 넣기</SmallButton>
        </div>

        <div className="rounded-xl bg-slate-50 px-3 py-3">
          <p className="text-[13px] font-extrabold text-ink">작업일수 바꾸기 (지금 {calc.workDays}일)</p>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            <button type="button" className="min-h-11 rounded-xl border border-slate-300 bg-white text-xs font-extrabold" onClick={() => setDays('people')}>사람이 더 들어갑니다</button>
            <button type="button" className="min-h-11 rounded-xl border border-slate-300 bg-white text-xs font-extrabold" onClick={() => setDays('wait')}>기다리는 날만 늘었습니다</button>
            <button type="button" className="min-h-11 rounded-xl border border-slate-300 bg-white text-xs font-extrabold" onClick={() => setDays('faster')}>빨리 끝냅니다 (인원 추가)</button>
          </div>
        </div>

        {journal.length ? (
          <div className="rounded-xl bg-white px-3 py-3 ring-1 ring-slate-200">
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-extrabold text-ink">바꾼 내역</p>
              <button type="button" className="min-h-11 rounded-full border border-slate-300 px-3 text-xs font-extrabold" onClick={undoLast}>마지막 변경 되돌리기</button>
            </div>
            {journal.slice(0, 5).map((j, idx) => (
              <p key={idx} className="mt-1 text-[12px] font-semibold leading-5 text-ink-3">{String(j.at || '').slice(0, 10)} · {j.label}</p>
            ))}
          </div>
        ) : null}
      </div>
    </SectionCard>
  );
}
