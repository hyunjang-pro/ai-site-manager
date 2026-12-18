import React, { useMemo, useState } from 'react';
import { ConfirmSheet, SectionCard, SmallButton, TextInput, cx } from './ui.jsx';
import { computeEstimate } from '../lib/pricing.js';
import { parseManwonInput } from '../lib/payments.js';

// 견적 줄 직접 수정 · 추가 작업 · 바꾼 내역(되돌리기) · 작업일수 3선택
// 부모님용: 큰 버튼, 쉬운 말. 내부 원가·마진은 이 카드 밖(손님 문서)으로 나가지 않는다.
const now = () => new Date().toISOString();
const num = (v) => Math.max(0, Number(String(v).replace(/[^\d.]/g, '')) || 0);

export default function LineEditor({ c, update, calc, showToast }) {
  const [openKey, setOpenKey] = useState('');
  const [draft, setDraft] = useState({});
  const [extra, setExtra] = useState({ name: '', amount: '', agreed: false, axis: 'labor' });
  const [deleteExtra, setDeleteExtra] = useState(null);
  const [dayMode, setDayMode] = useState(c.scheduleEdit?.mode || 'people');
  const [dayDraft, setDayDraft] = useState(String(c.scheduleEdit?.days || calc.workDays || 1));
  const journal = Array.isArray(c.editJournal) ? c.editJournal : [];
  const editWarnings = Array.isArray(calc?.lineEditWarnings) ? calc.lineEditWarnings : [];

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
    // 라운드122 입력 경계 — 일당·단가는 만원 단위다 (25만원이면 25). 원 단위로 넣으면 여기서 막는다.
    if (kind === 'labor' && (edit.people > 50 || edit.days > 90 || edit.wage > 200)) { showToast?.('인원은 50명, 일수는 90일, 일당은 만원 단위(예: 25만원이면 25)로 적어 주세요'); return; }
    if (kind === 'qty' && (edit.qty > 10000 || edit.unit > 1000)) { showToast?.('수량과 단가(만원 단위)를 다시 확인해 주세요'); return; }
    if (amt > 10000) { showToast?.('한 줄이 1억원을 넘습니다 — 만원 단위인지 확인해 주세요 (300만원이면 300)'); return; }
    update({
      lineEdits: { ...(c.lineEdits || {}), [item.key]: edit },
      editJournal: pushJournal(`'${item.name}' 줄 수정`, { lineEdits: c.lineEdits || {} }),
    });
    setOpenKey('');
    showToast?.('줄을 고쳤습니다 — 총액·남는 돈이 다시 계산됩니다');
  };

  const addExtra = () => {
    // 라운드532: '1억2천'을 숫자만 추리면 12만원, '2천만원'은 2만원으로 깎여 저장됐다.
    const parsed = parseManwonInput(extra.amount);
    if (!extra.name.trim() || !parsed.ok) { showToast?.(parsed.ok ? '추가 작업 이름을 적어주세요' : parsed.reason); return; }
    if (parsed.amount > 10000) { showToast?.('추가 작업 금액이 1억원을 넘습니다 — 만원 단위인지 확인해 주세요 (300만원이면 300)'); return; }
    if (/원가|마진|순익|이익|수익|업체\s*몫|예비|내부|석면/.test(extra.name)) { showToast?.('손님 문서에 나가는 이름이라 내부 말은 쓸 수 없습니다'); return; }
    const line = { id: `x${Date.now()}`, name: extra.name.trim(), clientName: extra.name.trim(), axis: extra.axis || 'labor', kind: 'amount', amount: parsed.amount, clientDelta: parsed.amount, agreed: extra.agreed, reason: '현장에서 발견', at: now() };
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

  // 작업일수 바꾸기 — 인라인 폼. 적용 전에 인건비·원가·남는 돈 전후를 보여 준다.
  const dayPreview = useMemo(() => {
    const days = num(dayDraft);
    if (!(days > 0)) return null;
    try {
      const next = computeEstimate({ ...c, scheduleEdit: { days, mode: dayMode }, workDays: days });
      return { days, next };
    } catch {
      return null;
    }
  }, [c, dayDraft, dayMode]);
  const applyDays = () => {
    const days = num(dayDraft);
    if (!(days > 0)) { showToast?.('며칠인지 숫자로 적어 주세요'); return; }
    if (days > 90) { showToast?.('작업일수는 90일까지만 바꿀 수 있습니다 — 숫자를 다시 확인해 주세요'); return; }
    const cur = calc.workDays || 1;
    update({
      scheduleEdit: { days, mode: dayMode },
      workDays: days,
      editJournal: pushJournal(
        `작업일수 ${cur}일 → ${days}일 (${dayMode === 'wait' ? '기다리는 날' : dayMode === 'faster' ? '인원 추가해 빨리' : '사람 더 들어감'})`,
        { scheduleEdit: c.scheduleEdit || {}, workDays: c.workDays || '' }
      ),
    });
    showToast?.(
      dayMode === 'people'
        ? `작업일수를 ${days}일로 바꾸고 인건비까지 다시 계산했습니다`
        : `작업일수를 ${days}일로 바꿨습니다 (비용은 그대로입니다)`
    );
  };

  // 라운드533: 합의 전 추가작업(답사 빠른 버튼 금액 미정 포함)이 conditional이라
  // 목록에서 사라져 금액을 정하거나 합의로 바꿀 길이 없었다. 추가작업 줄은 항상 보인다.
  const items = (calc.items || []).filter((i) => i.isExtraLine || (!i.conditional && Number(i.amount) !== 0));
  const [extraAmt, setExtraAmt] = useState({});

  return (
    <SectionCard fold title="추가 작업 넣기 · 견적 줄 고치기" subtitle="현장에서 발견한 일을 맨 위에서 바로 넣으세요. 고치면 총액·남는 돈이 같이 바뀝니다.">
      <div className="space-y-2">
        {calc.hasCalledPrice ? (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium leading-5 text-amber-900">
            손님과 합의한 금액 {Math.round(calc.clientPrice).toLocaleString('ko-KR')}만원은 그대로입니다. 줄을 고치면 남는 돈만 다시 계산되고, 합의한 추가 작업만 그 금액에 더해집니다.
          </p>
        ) : null}
        <div className="rounded-xl bg-slate-50 px-3 py-3">
          <p className="text-base font-bold text-ink">현장에서 발견한 추가 작업 넣기</p>
          <p className="mt-0.5 text-xs font-medium leading-5 text-ink-3">합의 체크를 하면 손님 견적서에 별도 줄로 나갑니다. 체크 안 하면 합의 전으로만 표시됩니다.</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {['배관 교체', '전기 추가', '폐기물 추가', '타일 보수', '도배 보수', '설비 수리'].map((name) => (
              <button key={name} type="button" onClick={() => setExtra({ ...extra, name })}
                className="min-h-12 rounded-xl bg-white px-3 text-sm font-semibold text-ink ring-1 ring-slate-300">{name}</button>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-[1fr_110px] gap-2">
            <TextInput aria-label="추가 작업 이름" value={extra.name} onChange={(e) => setExtra({ ...extra, name: e.target.value })} placeholder="예: 배관 교체" />
            <TextInput inputMode="numeric" aria-label="추가 금액(만원)" value={extra.amount} onChange={(e) => setExtra({ ...extra, amount: e.target.value })} placeholder="금액(만)" />
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {[['labor', '인건비'], ['material', '자재'], ['waste', '폐기물'], ['equip', '장비']].map(([k, label]) => (
              <button key={k} type="button" aria-pressed={(extra.axis || 'labor') === k} onClick={() => setExtra({ ...extra, axis: k })}
                className={cx('min-h-12 rounded-xl border text-xs font-semibold', (extra.axis || 'labor') === k ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white')}>{label}</button>
            ))}
          </div>
          <label className="mt-2 flex min-h-12 items-center gap-2.5 text-sm font-bold text-ink">
            <input type="checkbox" className="h-6 w-6 shrink-0" checked={extra.agreed} onChange={(e) => setExtra({ ...extra, agreed: e.target.checked })} />
            손님과 금액까지 합의했습니다
          </label>
          {parseManwonInput(extra.amount).ok ? (
            <p className="mb-2 rounded-xl bg-white px-3 py-2.5 text-sm font-bold leading-6 text-ink" aria-live="polite">
              {parseManwonInput(extra.amount).amount.toLocaleString('ko-KR')}만원짜리 추가 작업입니다.
              {extra.agreed ? ' 손님 가격에도 그만큼 더해집니다.' : ' 합의 전이라 손님 가격에는 아직 안 더해집니다.'}
            </p>
          ) : null}
          <SmallButton variant="brand" className="w-full" onClick={addExtra}>+ 추가 작업 넣기</SmallButton>
        </div>


        <p className="px-1 pt-1 text-sm font-semibold text-ink">견적 줄 고치기</p>
        {editWarnings.map((w) => (
          <p key={w} className="rounded-xl bg-amber-50 px-3 py-2.5 text-sm font-bold leading-6 text-amber-900 ring-1 ring-amber-200">⚠ {w} 확인 전에는 신호등이 초록으로 뜨지 않습니다.</p>
        ))}
        {items.map((i) => (
          <div key={i.key || i.id} className="rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-bold leading-6 text-ink">
                  {i.name}
                  {i.edited ? <span className="ml-1 rounded bg-blue-50 px-1 py-0.5 text-xs font-semibold text-blue-800">직접 수정</span> : null}
                  {i.isExtraLine && !i.agreed ? <span className="ml-1 rounded bg-amber-50 px-1 py-0.5 text-xs font-medium text-amber-800">합의 전</span> : null}
                </p>
                {i.detail ? <p className="text-xs leading-5 text-ink-3">{i.detail}</p> : null}
                {i.editStale ? <p className="text-xs font-semibold leading-4 text-rose-700">앱 계산값이 바뀌었습니다 (앱 {Math.round(i.engineAmount)}만) — 고친 값을 다시 확인하세요.</p> : null}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="num text-xs font-semibold text-ink-2">{Math.round(i.amount).toLocaleString('ko-KR')}만</span>
                {i.isExtraLine ? (
                  <>
                    <button type="button" className="min-h-12 rounded-full border border-slate-300 bg-white px-3 text-xs font-semibold"
                      onClick={() => {
                        if (!i.agreed && !(Number(i.clientDelta) > 0)) { showToast?.('금액을 먼저 정해 주세요 — 아래 칸에 합의 금액을 적고 "금액 정하기"를 누르세요'); return; }
                        update({ extraLines: (c.extraLines || []).map((x) => (`extra_${x.id}` === i.key ? { ...x, agreed: !x.agreed } : x)) });
                      }}>
                      {i.agreed ? '합의 취소' : '합의됨으로'}
                    </button>
                    <button type="button" className="min-h-12 rounded-full border border-rose-300 bg-white px-3 text-xs font-semibold text-rose-700"
                      onClick={() => setDeleteExtra(i)}>
                      지우기
                    </button>
                  </>
                ) : (
                  <button type="button" className="min-h-12 rounded-full border border-slate-300 bg-white px-3 text-xs font-semibold"
                    onClick={() => { setOpenKey(openKey === i.key ? '' : i.key); setDraft({ kind: 'amount', amount: String(Math.round(i.amount)) }); }}>
                    고치기
                  </button>
                )}
              </div>
            </div>
            {i.isExtraLine ? (
              <div className="mt-2 flex items-center gap-2 border-t border-slate-100 pt-2">
                <TextInput inputMode="decimal" aria-label="추가 작업 합의 금액(만원)" value={extraAmt[i.key] ?? ''} onChange={(e) => setExtraAmt({ ...extraAmt, [i.key]: e.target.value })} placeholder={Number(i.clientDelta) > 0 ? `합의 ${Math.round(i.clientDelta)}만 — 바꿀 금액` : '합의 금액(만) 예: 30'} className="min-w-0 flex-1" />
                <SmallButton onClick={() => {
                  const parsed = parseManwonInput(extraAmt[i.key] || '');
                  if (!parsed.ok) { showToast?.(parsed.reason); return; }
                  update({
                    extraLines: (c.extraLines || []).map((x) => (`extra_${x.id}` === i.key ? { ...x, amount: parsed.amount, clientDelta: parsed.amount, agreed: true } : x)),
                    editJournal: pushJournal(`추가 작업 '${i.name}' 금액 ${parsed.amount}만 합의`, { extraLines: c.extraLines || [] }),
                  });
                  showToast?.(`'${i.name}' ${parsed.amount.toLocaleString('ko-KR')}만원으로 합의해 손님 가격에 더했습니다`);
                }}>금액 정하기</SmallButton>
              </div>
            ) : null}
            {openKey === i.key ? (
              <div className="mt-2 space-y-2 border-t border-slate-100 pt-2">
                <div className="grid grid-cols-3 gap-1.5">
                  {[['amount', '금액 직접'], ['qty', '수량 × 단가'], ['labor', '명 × 일 × 일당']].map(([k, label]) => (
                    <button key={k} type="button" aria-pressed={(draft.kind || 'amount') === k} onClick={() => setDraft({ ...draft, kind: k })}
                      className={cx('min-h-12 rounded-xl border text-xs font-semibold', (draft.kind || 'amount') === k ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white')}>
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
          <p className="text-base font-bold text-ink">작업일수 바꾸기 (지금 {calc.workDays}일)</p>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {[['people', '사람이 더 들어갑니다'], ['wait', '기다리는 날만 늘었습니다'], ['faster', '인원 넣어 빨리 끝냅니다']].map(([k, label]) => (
              <button key={k} type="button" aria-pressed={dayMode === k} onClick={() => setDayMode(k)}
                className={cx('min-h-12 rounded-xl border px-1 text-xs font-semibold leading-4', dayMode === k ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white text-ink-2')}>
                {label}
              </button>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <button type="button" aria-label="일수 줄이기" className="h-12 w-12 shrink-0 rounded-xl bg-white text-xl font-black ring-1 ring-slate-300"
              onClick={() => setDayDraft(String(Math.max(0.5, (num(dayDraft) || 1) - 1)))}>−</button>
            <TextInput inputMode="decimal" aria-label="작업일수(일)" value={dayDraft} onChange={(e) => setDayDraft(e.target.value)} placeholder="며칠" className="text-center" />
            <button type="button" aria-label="일수 늘리기" className="h-12 w-12 shrink-0 rounded-xl bg-white text-xl font-black ring-1 ring-slate-300"
              onClick={() => setDayDraft(String(Math.min(90, (num(dayDraft) || 0) + 1)))}>+</button>
            <span className="shrink-0 text-sm font-semibold text-ink-2">일</span>
          </div>
          {dayPreview ? (
            <p className="mt-2 rounded-xl bg-white px-3 py-2.5 text-sm font-semibold leading-6 text-ink-2" aria-live="polite">
              {dayMode === 'people' ? (
                <>
                  인건비 {Math.round(calc.laborTotal).toLocaleString('ko-KR')}만 → <b className="text-ink">{Math.round(dayPreview.next.laborTotal).toLocaleString('ko-KR')}만</b>
                  {' · '}원가 {Math.round(calc.totalDirectCost).toLocaleString('ko-KR')}만 → <b className="text-ink">{Math.round(dayPreview.next.totalDirectCost).toLocaleString('ko-KR')}만</b>
                  {' · '}남는 돈 {Math.round(calc.netProfitBuffered).toLocaleString('ko-KR')}만 → <b className="text-ink">{Math.round(dayPreview.next.netProfitBuffered).toLocaleString('ko-KR')}만</b>
                </>
              ) : dayMode === 'wait' ? (
                '기다리는 날만 늘어난 것이라 인건비·원가는 그대로입니다.'
              ) : (
                '같은 연인원을 나눠 투입하는 것이라 인건비·원가는 그대로입니다.'
              )}
            </p>
          ) : null}
          <SmallButton variant="brand" className="mt-2 w-full" onClick={applyDays}>이 일수로 바꾸기</SmallButton>
        </div>

        {journal.length ? (
          <div className="rounded-xl bg-white px-3 py-3 ring-1 ring-slate-200">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-ink">바꾼 내역</p>
              <button type="button" className="min-h-12 rounded-full border border-slate-300 px-3 text-xs font-semibold" onClick={undoLast}>마지막 변경 되돌리기</button>
            </div>
            {journal.slice(0, 5).map((j, idx) => (
              <p key={idx} className="mt-1 text-xs font-medium leading-5 text-ink-3">{String(j.at || '').slice(0, 10)} · {j.label}</p>
            ))}
          </div>
        ) : null}
      </div>
      <ConfirmSheet
        open={!!deleteExtra}
        danger
        title="이 추가 작업을 지울까요?"
        body={deleteExtra ? `'${deleteExtra.name}' ${Math.round(deleteExtra.amount).toLocaleString('ko-KR')}만원 줄이 지워집니다.` : ''}
        confirmLabel="추가 작업 지우기"
        onClose={() => setDeleteExtra(null)}
        onConfirm={() => {
          update({
            extraLines: (c.extraLines || []).filter((x) => `extra_${x.id}` !== deleteExtra.key),
            editJournal: pushJournal(`추가 작업 '${deleteExtra.name}' 지움`, { extraLines: c.extraLines || [] }),
          });
          setDeleteExtra(null);
          showToast?.('추가 작업을 지웠습니다 — 바꾼 내역에서 되돌릴 수 있습니다');
        }}
      />
    </SectionCard>
  );
}
