import React, { useState } from 'react';
import { Camera, Copy, Loader2, Trash2, Wand2 } from 'lucide-react';
import { classifyChange } from '../../lib/parse.js';
import { ocrAnalyzeWithTimeout } from '../../lib/ocr.js';
import { fileToThumb, THUMB_PHOTO, usableThumbs, photoAttachToast, appendPhotos } from '../../lib/image.js';
import { copyGuardedText } from '../../lib/clipboard.js';
import { changeMessage, docGate } from '../../lib/docs.js';
import { parseManwonInput } from '../../lib/payments.js';
import { BigButton, Details, Field, Pill, SectionCard, SmallButton, TextArea, TextInput } from '../ui.jsx';
import { kstToday } from '../../lib/date.js';

// 시공 중 추가 공사 — 사진·사유·금액·일정 4가지를 남긴다.
export function ChangeBlock({ c, update, showToast, num = '4' }) {
  // 추가 공사 글 초안은 현장별로 이 폰에 자동 보관 (라운드97) — 전화 받고
  // 앱이 닫혀도, 다른 탭 갔다 와도 적던 글이 안 날아간다 (답사 메모와 동일).
  const draftKey = `hyunjang-change-draft-${c.id}`;
  const [text, setTextState] = useState(() => {
    try { return localStorage.getItem(draftKey) || ''; } catch (e) { return ''; }
  });
  const setText = (v) => {
    setTextState(v);
    try {
      if (v) localStorage.setItem(draftKey, v);
      else localStorage.removeItem(draftKey);
    } catch (e) { /* 보관 실패가 입력을 막으면 안 된다 */ }
  };
  const [deletedLog, setDeletedLog] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [reading, setReading] = useState(false);
  const logs = (Array.isArray(c.changeLogs) ? c.changeLogs : []).filter((l) => l.source !== 'quick' && l.source !== 'survey-auto');
  const parsed = draft || classifyChange(text);
  const ready = !!parsed && !!text.trim();

  const add = async (useDraft = false) => {
    let body = text.trim();
    if (!body && c.photos?.length) {
      setReading(true);
      try {
        const res = await ocrAnalyzeWithTimeout(c.photos.map((p) => p.dataUrl).filter(Boolean), () => setReading(true));
        if (res.isScenePhoto) {
          showToast('글자 없는 현장 사진입니다 — 추가 공사 내용을 한 줄 적어주세요');
          setReading(false);
          return;
        }
        body = res.text || '';
        setText(body);
      } catch (e) {
        showToast(e.message || '사진 글자를 읽지 못했습니다');
        setReading(false);
        return;
      } finally {
        setReading(false);
      }
    }
    const picked = useDraft && draft ? draft : classifyChange(body);
    if (!picked) return;
    if (!(Number(picked.amount) > 0)) {
      showToast('금액이 0만원이에요 — 금액·일정 직접 고치기에서 금액을 넣어 주세요');
      return;
    }
    const log = {
      id: `cl-${Date.now()}`,
      item: picked.item,
      reason: picked.reason || body,
      amount: Number(picked.amount) || 0,
      days: Number(picked.days) || 0,
      photo: !!c.photos?.length,
      agreed: false,
      at: kstToday(),
      source: 'formal',
      type: picked.type || 'increase',
    };
    update({ changeLogs: [...(Array.isArray(c.changeLogs) ? c.changeLogs : []), log] });
    setText('');
    setDraft(null);
    showToast(`추가금 ${log.amount}만원을 기록했습니다 — 최종 견적에 더해집니다`);
  };

  return (
    <SectionCard
      num={num}
      title="추가금 기록 (시공 중)"
      subtitle="시공 중 생긴 추가 공사는 글 한 줄 + 사진만 넣으면 항목·사유·금액·일정을 앱이 잡습니다."
      status={<Pill tone={logs.some((l) => !l.agreed) ? 'warn' : logs.length ? 'ok' : 'plain'}>{logs.length}건</Pill>}
    >
      <div className="space-y-3">
        <TextArea
          rows={2}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setDraft(null);
          }}
          placeholder="예) 철거 중 문틀 부식 확인해서 화장실 문틀 교체"
          aria-label="추가 공사 내용"
        />
        <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-ink-2 active:bg-slate-50">
          <Camera className="h-4 w-4" /> 현장 사진 붙이기 ({c.photos?.length || 0})
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            aria-label="추가 공사 사진"
            onChange={async (e) => {
              const room = 6 - (c.photos?.length || 0);
              if (room <= 0) {
                showToast('사진은 6장까지입니다 — 3단계 답사에서 잘못 찍은 사진을 지우고 다시 붙이세요');
                e.target.value = '';
                return;
              }
              const files = Array.from(e.target.files || []).slice(0, room);
              try {
                const thumbs = usableThumbs(await Promise.all(files.map((f) => fileToThumb(f, THUMB_PHOTO))));
                if (thumbs.length) { const r = appendPhotos(c.photos, thumbs); update({ photos: r.photos }); if (r.dup) showToast(`이미 붙인 사진 ${r.dup}장은 빼고 붙였습니다`); }
                showToast(photoAttachToast(thumbs.length, files.length - thumbs.length, '사진'));
              } catch (err) {
                showToast('사진을 붙이지 못했습니다 — 다른 사진으로 다시 해보세요');
              }
              e.target.value = '';
            }}
          />
        </label>

        {ready ? (
          <div className="rounded-xl bg-slate-50 px-3 py-2.5">
            <p className="text-sm font-semibold text-ink">{parsed.item}</p>
            <p className="mt-0.5 text-xs font-medium leading-5 text-ink-3">사유: {parsed.reason}</p>
            <p className="mt-1 text-sm font-bold text-rose-700">
              +{parsed.amount}만원{parsed.days ? ` · 일정 +${parsed.days}일` : ''}
            </p>
          </div>
        ) : null}

        <Details label="금액·일정 직접 고치기 (틀렸을 때만)">
          <div className="grid grid-cols-2 gap-2">
            <Field label="항목">
              <TextInput
                value={parsed?.item || ''}
                onChange={(e) => setDraft({ ...(parsed || {}), item: e.target.value })}
                placeholder="예) 문틀 교체"
              />
            </Field>
            <Field label="사유">
              <TextInput
                value={parsed?.reason || ''}
                onChange={(e) => setDraft({ ...(parsed || {}), reason: e.target.value })}
                placeholder="예) 부식 확인"
              />
            </Field>
            <Field label="금액 (만원)">
              <TextInput
                inputMode="numeric"
                value={parsed?.amount ?? ''}
                placeholder="예: 40 또는 2천만원"
                onChange={(e) => setDraft({ ...(parsed || {}), amount: e.target.value.replace(/[^\d.억천만백원,\s]/g, '') })}
                onBlur={(e) => {
                  // 라운드116: "2천만원"의 글자를 지워 2만원으로 만들지 않는다
                  const raw = e.target.value.trim();
                  if (!raw) return;
                  const p = parseManwonInput(raw);
                  if (p.ok) setDraft({ ...(parsed || {}), amount: String(p.amount) });
                }}
                aria-label="추가금 금액"
              />
            </Field>
            <Field label="일정 (일)">
              <TextInput
                inputMode="numeric"
                value={parsed?.days ?? ''}
                onChange={(e) => setDraft({ ...(parsed || {}), days: e.target.value.replace(/[^\d.]/g, '') })}
                aria-label="추가금 일정"
              />
            </Field>
          </div>
        </Details>

        <BigButton className="w-full" disabled={(!text.trim() && !c.photos?.length) || reading} onClick={() => add(!!draft)}>
          {reading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Wand2 className="h-5 w-5" />}
          {reading ? '사진 읽는 중…' : '추가금 자동 계산해서 기록'}
        </BigButton>

        {logs.length ? (
          <div className="space-y-2">
            {logs.map((l) => (
              <div key={l.id} className="rounded-2xl border border-slate-200 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-base font-bold text-slate-900">{l.item}</p>
                    <p className="text-sm text-slate-600">{l.reason}</p>
                    <p className="mt-1 text-base font-bold tabular-nums text-slate-800">
                      {l.type === 'decrease' ? '-' : '+'}
                      {(Number(l.amount) || 0).toLocaleString('ko-KR')}만원 · {l.days}일
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Pill tone={l.agreed ? 'ok' : 'warn'}>{l.agreed ? '합의 완료' : '미합의'}</Pill>
                    <button
                      type="button"
                      aria-label={`${l.item || '추가금'} 빼기`}
                      onClick={() => {
                        // 합의한 추가금은 한 번 잘못 눌러 사라지면 돈 사고 (라운드97)
                        if (l.agreed && confirmDeleteId !== l.id) {
                          setConfirmDeleteId(l.id);
                          showToast('합의한 추가금이에요 — 정말 빼려면 휴지통을 한 번 더 누르세요');
                          return;
                        }
                        setConfirmDeleteId(null);
                        setDeletedLog(l);
                        update({ changeLogs: (Array.isArray(c.changeLogs) ? c.changeLogs : []).filter((x) => x.id !== l.id) });
                        showToast('항목을 뺐습니다 — 아래 되돌리기로 복구할 수 있어요');
                      }}
                      className={`flex h-12 w-12 items-center justify-center rounded-lg ${confirmDeleteId === l.id ? 'bg-rose-100 text-rose-700' : 'text-slate-500'}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <SmallButton onClick={() => { const msg = changeMessage(c, l); const gate = docGate(c, null, 'change', msg); if (!gate.ok) { showToast(gate.missing[0] || '문자를 보낼 수 없습니다'); return; } copyGuardedText(msg, showToast, '손님에게 보낼 문자를 복사했습니다'); }}>
                    <Copy className="h-4 w-4" /> 손님 문자
                  </SmallButton>
                  <SmallButton
                    variant={l.agreed ? 'white' : 'dark'}
                    onClick={() => {
                      update({ changeLogs: (Array.isArray(c.changeLogs) ? c.changeLogs : []).map((x) => (x.id === l.id ? { ...x, agreed: !x.agreed } : x)) });
                      showToast(l.agreed ? '미합의로 되돌렸습니다' : '고객 답장 캡처 확인 — 합의 완료');
                    }}
                  >
                    {l.agreed ? '합의 취소' : '답장 캡처 확인'}
                  </SmallButton>
                </div>
              </div>
            ))}
            {deletedLog ? (
              <button type="button" className="min-h-12 w-full rounded-xl bg-slate-100 px-3 text-base font-medium text-ink"
                onClick={() => {
                  update({ changeLogs: [...(Array.isArray(c.changeLogs) ? c.changeLogs : []), deletedLog] });
                  setDeletedLog(null);
                  showToast('뺀 추가금을 되돌렸습니다');
                }}>
                ↩︎ 방금 뺀 추가금 되돌리기 ({deletedLog.item} {Number(deletedLog.amount) || 0}만원)
              </button>
            ) : null}
            {logs.some((l) => !l.agreed) ? (
              <p className="rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-900">
                미합의여도 금액은 견적에 이미 들어가 있어요. 합의가 안 되면 항목을 빼세요. 미합의 금액은 나중에 법원에서 인정되지 않을 수 있으니, 금액이 적힌 고객 회신을 받아 캡처해 두세요.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </SectionCard>
  );
}
