import { clampExpectedDaysInput } from '../../lib/identifyFlow.js';
import React, { useRef, useState } from 'react';
import { Camera, Check, Copy, Loader2, ScanText, Sparkles, Wand2 } from 'lucide-react';
import { BATHROOM_METHODS, SIZE_UNITS, TRADES, TRADE_LIST } from '../../lib/constants.js';
import { classifyRequest, summarizeRequest, autoCaseTitle, tradeCandidates } from '../../lib/classify.js';
import { ocrAnalyzeWithTimeout } from '../../lib/ocr.js';
import { fileToThumb, THUMB_PHOTO, THUMB_SCREENSHOT, usableThumbs, photoAttachToast, appendPhotos, nextPhotoPhase, PHOTO_PHASE_LABEL } from '../../lib/image.js';
import {
  BigButton,
  Card,
  CheckRow,
  ConfirmSheet,
  DeleteButton,
  DeleteIconButton,
  JumpCard,
  Details,
  Field,
  Pill,
  SectionCard,
  Segmented,
  Select,
  SmallButton,
  TextArea,
  TextInput,
  WarningBox,
  cx,
  KoreanDateInput,
  useModalA11y,
} from '../ui.jsx';
import WasteVehicleSwitch from '../WasteVehicleSwitch.jsx';
import { analyzeCaseWithGemini, getGeminiKey } from '../../lib/gemini.js';
import { ratesOf, LABOR_ROLES } from '../../lib/rates.js';
import { computeEstimate, clampDistanceInput, clampCountInput, clampManInput } from '../../lib/pricing.js'; // 라운드258·273
import { josa } from '../../lib/josa.js';
import { CONTACT_KINDS, addContactEntry, removeContactEntry, normalizeContactLog } from '../../lib/contactLog.js';
import { kstToday, korDateLabel } from '../../lib/date.js';
import { mapLinkFor } from '../../lib/mapLink.js';
import { safeHttpUrl } from '../../lib/safeLink.js'; // 라운드251
import { telHrefFor } from '../../lib/phone.js'; // 라운드256
import { handoverText } from '../../lib/handover.js';
import { copyText } from '../../lib/clipboard.js';
import {
  REFERRAL_KINDS, addReferralEntry, toggleReferralConverted, removeReferralEntry, normalizeReferralLog, referralSummary,
  normalizeSatisfaction, reviewRequestText,
} from '../../lib/siteRecords.js';
import { VISIT_KINDS, addVisitEntry, toggleVisitDone, removeVisitEntry, normalizeVisitLog, visitSummary } from '../../lib/opsRecords.js';
import { setPhotoCaption, photoAlbumSummary } from '../../lib/diaryRecords.js';

// 자동 분류가 바꿀 수 있는 값들 — 되돌리기용으로 이 값들만 보관한다 (사진은 건드리지 않는다)
const CLASSIFY_SNAPSHOT_KEYS = [
  'trade', 'tradeName', 'title', 'titleAuto', 'sizeValue', 'sizeUnit', 'subScopes', 'excludedScopes',
  'rawInput', 'notes', 'ocrRaw', 'ocrSceneNote', 'aiAnalysis', 'partition', 'clientBudget',
  'customChecklist', 'lifting', 'parseHints', 'demolition', 'bathroom', 'tileWork', 'plaster',
  'survey', 'surveyAmounts', 'waste', 'marginRate', 'region', 'location', 'needsCheck', 'source',
];

// 여러 공종을 함께 켰을 때 복합으로 계산해 주는 공종 (pricing.js combined 와 같은 목록)
const MULTI_SCOPES = [
  { id: 'demolition', label: '철거' },
  { id: 'groundwork', label: '기초·정지' },
  { id: 'wallpaper', label: '도배·장판' },
  { id: 'bathroom', label: '욕실' },
  { id: 'kitchen', label: '주방' },
  { id: 'entrance', label: '현관' },
  { id: 'plaster', label: '바닥 미장' },
  { id: 'floor', label: '바닥(장판·마루)' },
  { id: 'carpentry', label: '목공·문·몰딩' },
  { id: 'electric', label: '전기·조명' },
  { id: 'tilewaterproof', label: '타일·방수' },
  { id: 'window', label: '창호' },
  { id: 'film', label: '필름' },
  { id: 'paint', label: '도장' },
  { id: 'plumbing', label: '설비·배관' },
];

// 1단계 — 정보: 현장 이름 · 받은 내용(정리본/원문) · 사진 OCR · 공종·규모 · 고객 정보만.
export default function InfoTab({ c, update, calc, showToast, onGoEstimate }) {
  const [analyzing, setAnalyzing] = useState(false);
  const [pendingApply, setPendingApply] = useState(null);
  // 라운드211: 자동 분류 확인 시트도 Esc(바꾸지 않기)·스크롤 잠금·포커스 복귀
  const pendingApplyRef = useModalA11y(!!pendingApply, () => setPendingApply(null));
  const [contactKind, setContactKind] = useState('전화');
  const [contactMemo, setContactMemo] = useState('');
  const [visitKind, setVisitKind] = useState('답사');
  const [visitDate, setVisitDate] = useState('');
  const [visitMemo, setVisitMemo] = useState('');
  const [referralKind, setReferralKind] = useState('재방문');
  const [referralMemo, setReferralMemo] = useState('');
  const [recalcAsk, setRecalcAsk] = useState(false);
  const [ocrHint, setOcrHint] = useState('');
  const [newScope, setNewScope] = useState('');
  const shotRef = useRef(null);
  const siteRef = useRef(null);
  // 캡처 사진(kind: 'screenshot')만 글자를 읽는다. 현장 사진(kind: 'site', 예전에 올린 사진 포함)은 글자를 읽지 않는다.
  const shots = (c.photos || []).filter((p) => p && p.kind === 'screenshot');
  const sites = (c.photos || []).filter((p) => p && p.kind !== 'screenshot');
  const info = TRADES[c.trade] || TRADES.unclassified;
  const isWaste = calc.trade === 'waste' || c.trade === 'waste';
  const customMode = calc.trade === 'custom' || calc.trade === 'unclassified' || c.trade === 'custom' || c.trade === 'unclassified';
  const aiOn = !!getGeminiKey();
  const plan = c.customPlan || {};
  const setPlan = (patch) => update({ customPlan: { ...(c.customPlan || {}), ...patch } });
  const customScopes = (c.subScopes || []).filter((x) => typeof x === 'string' && x.startsWith('x:'));
  // 칩을 켜고 끌 때 공종을 다시 잡는다 — 2개 이상이면 복합(combined)으로 계산
  const toggleScope = (id) => {
    const cur = c.subScopes || [];
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    const priced = next.filter((x) => !String(x).startsWith('x:'));
    const nextTrade = priced.length >= 2 ? 'combined' : priced.length === 1 ? priced[0] : c.trade;
    update({
      subScopes: next,
      ...(priced.length >= 2 || priced.length === 1 ? { trade: nextTrade } : {}),
      // 제목을 직접 고치지 않았으면 공종에 맞춰 제목도 바꿔준다 (철거+정지 → '전체 인테리어'로 남지 않게)
      ...(c.titleAuto ? { title: autoCaseTitle(c, nextTrade, next) } : {}),
    });
  };


  // ── 자동 분류·AI 결과 반영 게이트 ─────────────────────────────
  // 이미 공종이 잡힌 현장의 공종·규모를 바꾸는 결과는 확인 창을 거치기 전에는 저장하지 않는다.
  // 반영할 때는 이전 값을 보관해 '되돌리기'로 원래대로 돌릴 수 있게 한다.
  const snapshotOf = () => {
    const snap = {};
    CLASSIFY_SNAPSHOT_KEYS.forEach((k) => {
      snap[k] = c[k] === undefined ? null : JSON.parse(JSON.stringify(c[k]));
    });
    return snap;
  };
  const tradeName = (id) => TRADES[id]?.short || id || '미분류';
  const sizeName = (v, u) => (v ? `${v}${u || ''}` : '규모 없음');
  const applyWithConfirm = (patch, doneMessage) => {
    const merged = { ...c, ...patch };
    const tradeChanged = patch.trade && patch.trade !== c.trade;
    const sizeChanged =
      (patch.sizeValue !== undefined && String(patch.sizeValue) !== String(c.sizeValue ?? '')) ||
      (patch.sizeUnit !== undefined && patch.sizeUnit !== c.sizeUnit);
    const scopesChanged =
      patch.subScopes !== undefined && JSON.stringify(patch.subScopes) !== JSON.stringify(c.subScopes || []);
    const alreadyClassified = c.trade && c.trade !== 'unclassified';
    const inProgress = ['working', 'balance', 'closed'].includes(c.stage);
    const doApply = () => {
      update({ ...patch, classifyUndo: { label: doneMessage, at: new Date().toISOString(), snapshot: snapshotOf() } });
      showToast(doneMessage);
    };
    if (!alreadyClassified || (!tradeChanged && !sizeChanged && !scopesChanged && !inProgress)) {
      doApply();
      return;
    }
    let before = null;
    let after = null;
    try {
      before = computeEstimate(c);
      after = computeEstimate(merged);
    } catch {
      before = null;
      after = null;
    }
    const rows = [];
    if (tradeChanged) rows.push({ label: '공종', before: tradeName(c.trade), after: tradeName(patch.trade) });
    if (sizeChanged) rows.push({ label: '규모', before: sizeName(c.sizeValue, c.sizeUnit), after: sizeName(merged.sizeValue, merged.sizeUnit) });
    if (scopesChanged) {
      const names = (list) => (list || []).map((x) => tradeName(x)).join(' · ') || '없음';
      rows.push({ label: '함께 하는 공종', before: names(c.subScopes), after: names(patch.subScopes) });
    }
    if (before && after && Math.round(before.clientPrice) !== Math.round(after.clientPrice)) {
      rows.push({
        label: '견적 금액',
        before: `${Math.round(before.clientPrice).toLocaleString('ko-KR')}만원`,
        after: `${Math.round(after.clientPrice).toLocaleString('ko-KR')}만원`,
      });
      rows.push({
        label: '남는 돈',
        before: `${Math.round(before.netProfitBuffered).toLocaleString('ko-KR')}만원`,
        after: `${Math.round(after.netProfitBuffered).toLocaleString('ko-KR')}만원`,
      });
    }
    setPendingApply({ patch, doneMessage, rows, doApply });
  };
  const undoClassify = () => {
    const undo = c.classifyUndo;
    if (!undo?.snapshot) return;
    const patch = { classifyUndo: null };
    CLASSIFY_SNAPSHOT_KEYS.forEach((k) => {
      patch[k] = undo.snapshot[k] === null ? undefined : undo.snapshot[k];
    });
    update(patch);
    showToast('자동 분류 전 상태로 되돌렸습니다');
  };

  // 🤖 Gemini가 읽은 결과를 현장에 반영 (확인 게이트를 거친다)
  const applyAi = (a) => {
    const usingName = String(a.tradeName || '').trim();
    applyWithConfirm({
      trade: usingName ? 'custom' : a.trade,
      tradeName: usingName,
      aiAnalysis: a,
      subScopes: a.includedScopes?.length ? a.includedScopes : c.subScopes || [],
      excludedScopes: a.excludedScopes || c.excludedScopes || [],
      // AI가 가벽·칸막이를 읽었으면 길이·칸 수를 같이 넘긴다 (평으로 환산하지 않는다)
      ...(a.partition ? { partition: a.partition } : {}),
      ...(a.clientBudget ? { clientBudget: a.clientBudget } : {}),
      ...(a.wishText && !String(c.rawInput || '').includes(a.wishText.slice(0, 12)) ? { rawInput: `${a.wishText}\n${c.rawInput || ''}`.trim() } : {}),
      ...(a.missingCosts?.length
        ? {
            customChecklist: [
              ...(c.customChecklist || []),
              ...a.missingCosts.map((m, i) => ({ id: `ai-${Date.now()}-${i}`, label: m.label, memo: m.why || m.range, amount: m.amount })),
            ],
          }
        : {}),
      ...(a.sizeValue ? { sizeValue: a.sizeValue, sizeUnit: a.sizeUnit || c.sizeUnit } : {}),
      ...(a.title ? { title: a.title } : {}),
      lifting: {
        ...(c.lifting || {}),
        ...(a.floor ? { floor: a.floor } : {}),
        ...(a.elevator && a.elevator !== 'unknown' ? { elevator: a.elevator } : {}),
      },
    }, '🤖 AI 정밀 분석으로 공종·규모·자재를 채웠습니다');
  };

  const applyClassified = (res, extra = {}) => {
    const patch = { ...res.patch, ...extra, notes: res.patch.notes || c.notes };
    if (res.trade && res.trade !== 'unclassified') patch.trade = res.trade;
    if (res.title) patch.title = res.title;
    const t = TRADES[patch.trade || c.trade];
    applyWithConfirm(patch, `${josa(t?.short || '공사 종류', '으로/로')} 골랐습니다 — 아래에서 고쳐도 됩니다`);
  };

  // 글자 없는 현장 사진(부엌·벽 등)은 외계어를 넣지 않고 한 줄 안내만 남긴다.
  const applyPhotoResult = (res) => {
    if (!res || !res.isScenePhoto) {
      update({ ocrSceneNote: '' });
      if (res && res.text) applyOcr(res.text);
      else showToast('캡처 사진에서 읽을 글자가 없습니다. 설명을 직접 적어주세요');
      return true;
    }
    // 캡처 사진에서 글자를 못 찾은 경우 — 외계어를 넣지 않고 이 한 줄만 보여준다.
    const note = `💬 캡처 사진 ${shots.length || 1}장에서 읽을 글자를 찾지 못했습니다 — 현장 사진이면 설명을 한 줄 적어 주세요.`;
    update({ ocrSceneNote: note });
    showToast('캡처 사진에서 글자를 찾지 못했습니다 — 현장 사진이면 설명을 한 줄 적어주세요');
    return false;
  };

  const applyOcr = (raw) => {
    const res = classifyRequest(raw);
    applyClassified(res, {
      rawInput: summarizeRequest(raw, res),
      ocrRaw: raw,
      notes: raw,
    });
  };

  const analyze = async () => {
    setAnalyzing(true);
    try {
      let text = `${c.rawInput || ''} ${c.notes || ''}`.trim();
      // 키가 없을 때만, 그것도 캡처 사진에서만 느린 OCR을 돌린다(현장 사진은 글자를 읽지 않는다).
      if (!text && shots.length && !getGeminiKey()) {
        setOcrHint('캡처 사진에서 글자 읽는 중…');
        const res = await ocrAnalyzeWithTimeout(
          shots.map((p) => p.dataUrl).filter(Boolean),
          (pct) => setOcrHint(`캡처 사진 글자 읽는 중… ${pct || 0}%`)
        );
        applyPhotoResult(res);
        text = res && !res.isScenePhoto ? res.text || '' : '';
      }
      if (!text && !sites.length) {
        showToast(
          c.photos?.length
            ? '현장 사진은 글자를 읽지 않습니다 — 설명을 한 줄 적으면 그 글로 분류합니다'
            : '내용이 없습니다. 요청 글을 넣거나 캡처 사진·현장 사진을 올려주세요'
        );
        return;
      }
      // 키가 있으면 멀티모달 AI가 현장 사진(시각 정보)까지 함께 본다. 실패하면 로컬 규칙으로 넘어간다.
      const key = getGeminiKey();
      if (key) {
        setOcrHint(sites.length ? '🤖 AI가 현장 사진·글을 함께 읽는 중…' : '🤖 AI가 글을 읽는 중…');
        const ai = await analyzeCaseWithGemini({ apiKey: key, text, photos: sites, tradeHint: c.trade });
        if (ai.ok) {
          applyAi(ai.data);
          if (!String(c.rawInput || '').trim() && text) update({ rawInput: text });
          return;
        }
        showToast(ai.hint ? `AI 분석 실패 — ${ai.hint} (일단 로컬 규칙으로 분류했어요)` : 'AI 연결 실패 — 로컬 규칙으로 분류했습니다');
      }
      if (!text) {
        showToast('현장 사진은 글자를 읽지 않습니다 — 설명을 한 줄 적어주세요');
        return;
      }
      const res = classifyRequest(text);
      applyClassified(res, { rawInput: text });
    } catch (e) {
      showToast(e.message || '분류하지 못했습니다');
    } finally {
      setAnalyzing(false);
      setOcrHint('');
    }
  };

  const readPhotos = async () => {
    if (!shots.length) {
      showToast('글자를 읽을 캡처 사진이 없습니다 — 현장 사진은 글자를 읽지 않습니다');
      return;
    }
    if (getGeminiKey()) {
      await analyze();
      return;
    }
    setAnalyzing(true);
    setOcrHint('캡처 사진에서 글자 읽는 중…');
    try {
      const res = await ocrAnalyzeWithTimeout(
        shots.map((p) => p.dataUrl).filter(Boolean),
        (pct) => setOcrHint(`캡처 사진 글자 읽는 중… ${pct || 0}%`)
      );
      applyPhotoResult(res);
    } catch (e) {
      showToast(e.message || '캡처 사진 글자를 읽지 못했습니다');
    } finally {
      setAnalyzing(false);
      setOcrHint('');
    }
  };

  const onPhotos = async (files, kind) => {
    const room = 6 - (c.photos?.length || 0);
    const list = Array.from(files || []).slice(0, Math.max(0, room));
    if (!list.length) {
      showToast('사진은 6장까지 올릴 수 있습니다 — 한 장 지우고 올려주세요');
      return;
    }
    const thumbs = usableThumbs(await Promise.all(list.map((f) => fileToThumb(f, kind === 'screenshot' ? THUMB_SCREENSHOT : THUMB_PHOTO))));
    const tagged = thumbs.map((t) => ({ ...t, kind }));
    if (tagged.length) { const r = appendPhotos(c.photos, tagged); update({ photos: r.photos }); if (r.dup) showToast(`이미 붙인 사진 ${r.dup}장은 빼고 붙였습니다`); }
    showToast(
      !thumbs.length
        ? photoAttachToast(0, list.length)
        : kind === 'screenshot'
          ? `${photoAttachToast(thumbs.length, list.length - thumbs.length, '캡처 사진')} — ‘AI 정밀 분석’을 누르면 글자를 읽어 채웁니다`
          : `${photoAttachToast(thumbs.length, list.length - thumbs.length)} — 글자를 읽지 않고 그대로 저장합니다`
    );
  };

  return (
    <div className="space-y-4">
      {/* 라운드203: 고객 정보·전화가 긴 공종 입력 아래 묻히지 않게 바로가기 */}
      <JumpCard items={[
        { id: 'info-input', label: '받은 내용' },
        { id: 'info-trade', label: '공종·규모' },
        { id: 'info-client', label: '고객·전화' },
      ]} />
      {/* 1. 받은 내용 */}
      <SectionCard
        id="info-input"
        num="1"
        title="받은 내용"
        subtitle="숨고 요청서·카톡·메모를 그대로 붙여넣거나 사진으로 올리세요. 글자가 있으면 공종·규모를 알아서 잡습니다."
        status={
          <div className="flex flex-col items-end gap-1">
            <Pill tone={c.rawInput ? 'ok' : 'warn'}>{c.rawInput ? '입력됨' : '비어 있음'}</Pill>
            <span className={cx('rounded-lg px-1.5 py-0.5 text-xs font-medium', aiOn ? 'bg-brand text-white' : 'bg-slate-100 text-ink-3')}>
              {aiOn ? '🤖 AI 정밀 분석 ON' : 'AI 없이 자동 분류'}
            </span>
          </div>
        }
      >
        <div className="space-y-3">
          <Field label="현장 이름">
            <TextInput
              value={c.title}
              onChange={(e) => update({ title: e.target.value, titleAuto: false })}
              placeholder="예) 안동 풍산읍 15평 상가 철거"
              aria-label="현장 이름"
            />
          </Field>

          <div>
            <span className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-ink-2">받은 내용 (정리본)</span>
              {c.ocrRaw ? <Pill tone="info">사진에서 읽음</Pill> : null}
            </span>
            <TextArea
              rows={4}
              value={c.rawInput}
              onChange={(e) => update({ rawInput: e.target.value })}
              placeholder={'예) 24평 빌라 도배·장판, 엘리베이터 없는 3층, 다음 주 착공 희망\n또는 숨고 요청서 스크린샷을 올리세요'}
              aria-label="받은 내용"
            />
            <p className="mt-1 text-xs font-medium leading-5 text-ink-3">
              사진 글자에서 시계·앱 버튼 같은 잡글자만 지웁니다. 공간 유형·서비스 분야·공급면적·예산처럼 요청서에 적힌 항목은 원문 그대로 남습니다.
            </p>
            {c.ocrRaw ? (
              <Details label="사진에서 읽은 원문 보기 (정리 전)" className="mt-1.5">
                <pre className="max-h-48 overflow-auto whitespace-pre-wrap text-xs leading-5 text-ink-3">{c.ocrRaw}</pre>
              </Details>
            ) : null}
          </div>

          <div>
            <div className="grid grid-cols-2 gap-2">
              <label className="chip cursor-pointer gap-1.5 border-brand/30 bg-brand-soft px-2 text-brand-strong">
                <span aria-hidden className="text-base leading-none">💬</span>
                <span className="flex flex-col items-start leading-4">
                  <span className="whitespace-nowrap text-xs font-semibold">숨고·카톡 캡처 사진</span>
                  <span className="text-xs font-semibold text-brand-strong/80">글자 읽기 · {shots.length}/6</span>
                </span>
                <input
                  ref={shotRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  aria-label="숨고·카톡 캡처 사진 선택"
                  onChange={(e) => {
                    onPhotos(e.target.files, 'screenshot');
                    e.target.value = '';
                  }}
                />
              </label>
              <label className="chip cursor-pointer gap-1.5 border-slate-200 bg-white px-2 text-slate-700">
                <span aria-hidden className="text-base leading-none">📷</span>
                <span className="flex flex-col items-start leading-4">
                  <span className="whitespace-nowrap text-xs font-semibold">현장 사진</span>
                  <span className="text-xs font-medium text-ink-3">바로 붙이기 · {sites.length}/6</span>
                </span>
                <input
                  ref={siteRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  aria-label="현장 사진 선택"
                  onChange={(e) => {
                    onPhotos(e.target.files, 'site');
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            <p className="mt-1 text-xs font-medium leading-5 text-ink-3">
              캡처 사진은 글자를 읽어 내용을 채우고, 현장 사진은 글자를 읽지 않고 바로 저장합니다(AI 정밀 분석 때 사진으로 함께 봅니다).
            </p>
            <p className="mt-1 text-xs font-medium leading-4 text-ink-4">
              갤럭시에서 ‘갤러리’가 안 보이면 <b>내 파일 &gt; 이미지</b>에서 골라도 똑같이 붙습니다.
            </p>
          </div>

          <BigButton variant="amber" className="w-full" onClick={analyze} disabled={analyzing}>
            {analyzing ? <Loader2 className="h-5 w-5 animate-spin" /> : aiOn ? <Sparkles className="h-5 w-5" /> : <Wand2 className="h-5 w-5" />}
            {analyzing ? '읽는 중…' : aiOn ? 'AI 정밀 분석' : '자동으로 분류'}
          </BigButton>


          {c.classifyUndo ? (
            <button
              type="button"
              onClick={undoClassify}
              className="flex min-h-12 w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 text-[0.9375rem] font-bold text-amber-900 active:bg-amber-100"
            >
              ↩ 자동 분류 전으로 되돌리기
            </button>
          ) : null}

          {shots.length ? (
            <button
              type="button"
              onClick={readPhotos}
              disabled={analyzing}
              className="flex min-h-12 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-ink-2 active:bg-slate-50 disabled:opacity-50"
            >
              <ScanText className="h-4 w-4" /> 캡처 사진 속 글자만 다시 읽기
            </button>
          ) : null}
          {ocrHint ? (
            <p className="flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-2 text-xs font-semibold text-blue-800">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> {ocrHint}
            </p>
          ) : null}

          {c.ocrSceneNote ? (
            <p className="flex items-start gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold leading-5 text-ink-2">
              <Camera className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <span>{c.ocrSceneNote}</span>
            </p>
          ) : null}

          {c.photos?.length ? (
            <div className="grid grid-cols-3 gap-2">
              {c.photos.map((p, i) => (
                <div key={`${p.name}-${i}`} className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  {p.dataUrl ? (
                    <img src={p.dataUrl} alt={p.name || `현장 사진 ${i + 1}`} decoding="async" className="h-24 w-full object-cover" />
                  ) : (
                    <div className="flex h-24 items-center justify-center text-2xl">🖼️</div>
                  )}
                  {p.kind === 'screenshot' ? (
                    <span className="absolute left-1 top-1 rounded-md bg-brand px-1.5 py-0.5 text-xs font-bold leading-4 text-white">캡처 사진</span>
                  ) : (
                    <button type="button" aria-label="사진 단계 바꾸기 (공사 전·중·후)"
                      onClick={() => update({ photos: c.photos.map((x, idx) => (idx === i ? { ...x, phase: nextPhotoPhase(x.phase) } : x)) })}
                      className="absolute left-1 top-1 min-h-12 rounded-md bg-ink/80 px-2 py-0.5 text-xs font-bold leading-4 text-white">
                      {PHOTO_PHASE_LABEL[p.phase || ''] || '현장'} ⇄
                    </button>
                  )}
                  <DeleteIconButton
                    label={p.kind === 'screenshot' ? '캡처 사진 삭제' : '현장 사진 삭제'}
                    onClick={() => update({ photos: c.photos.filter((_, idx) => idx !== i) })}
                    className="absolute right-1 top-1"
                  />
                </div>
              ))}
            </div>
          ) : null}

          {photoAlbumSummary(c.photos).total > 0 ? (
            <div className="space-y-2 rounded-xl bg-slate-50 px-3 py-2.5 ring-1 ring-slate-200">
              <p className="text-xs font-bold leading-5 text-ink">
                완료 사진 앨범 · 공사 전 {photoAlbumSummary(c.photos).before}장 · 공사 중 {photoAlbumSummary(c.photos).during}장 · 공사 후 {photoAlbumSummary(c.photos).after}장
                {photoAlbumSummary(c.photos).unphased > 0 ? ` · 단계 미표시 ${photoAlbumSummary(c.photos).unphased}장` : ''}
              </p>
              {!photoAlbumSummary(c.photos).hasPair ? (
                <p className="text-xs font-semibold leading-5 text-amber-800">공사 전·후 사진이 한쪽만 있습니다. 사진을 눌러 단계를 표시하고, 전후 쌍을 맞춰 두세요.</p>
              ) : null}
              {photoAlbumSummary(c.photos).noCaption > 0 ? (
                <p className="text-xs font-semibold leading-5 text-ink-2">설명 없는 사진 {photoAlbumSummary(c.photos).noCaption}장 — 어느 방·무엇인지 한 줄 적어 두세요.</p>
              ) : null}
              {(c.photos || []).map((p, i) => (p && p.kind !== 'screenshot' ? (
                <div key={`cap-${i}`} className="flex items-center gap-2">
                  <span className="shrink-0 text-xs font-bold text-ink-2">{PHOTO_PHASE_LABEL[p.phase || ''] || '현장'}</span>
                  <TextInput value={p.caption || ''} aria-label="작업 사진 설명"
                    placeholder="사진 설명 예) 안방 욕실 방수 후"
                    onChange={(e) => update({ photos: setPhotoCaption(c.photos, i, e.target.value) })}
                    className="min-w-0 flex-1" />
                </div>
              ) : null))}
            </div>
          ) : null}

          {c.parseHints?.length ? (
            <WarningBox tone="info" title="읽으면서 확인한 것">
              <ul className="list-disc pl-5">
                {c.parseHints.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </WarningBox>
          ) : null}
        </div>
      </SectionCard>

      {/* 2. 공종·규모 */}
      <SectionCard
        id="info-trade"
        num="2"
        title="공종·규모"
        subtitle="자동으로 잡힌 값입니다. 다르면 눌러서 바꾸세요."
        status={<Pill tone="info">{info.short}</Pill>}
      >
        <div className="space-y-3">
          <div>
            {c.trade === 'unclassified' ? (
              <div className="mb-3 rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-200">
                <p className="text-sm font-bold text-amber-900">어떤 공사인지 아직 정해지지 않았습니다. 혹시 이건가요?</p>
                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  {tradeCandidates(c.rawInput || c.notes || '').map((id) => (
                    <button
                      key={id}
                      type="button"
                      className="min-h-12 rounded-xl bg-white px-2 text-sm font-bold text-ink ring-1 ring-amber-300 active:bg-brand-soft"
                      onClick={() => {
                        const t = TRADES[id];
                        update({
                          trade: id,
                          sizeUnit: SIZE_UNITS.includes(c.sizeUnit) && c.sizeUnit !== '모름' ? c.sizeUnit : t.defaultUnit,
                          marginRate: c.marginRate || t.defaultMargin,
                          ...(c.titleAuto ? { title: autoCaseTitle(c, id, c.subScopes) } : {}),
                        });
                      }}
                    >
                      {TRADES[id]?.short || id}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-xs font-semibold text-amber-800">고르기 전에는 견적 글을 보낼 수 없습니다. 아래에서 직접 골라도 됩니다.</p>
              </div>
            ) : null}
            <span className="mb-1.5 block text-sm font-semibold text-ink-2">공종</span>
            <Segmented
              options={TRADE_LIST.map((t) => ({ value: t.id, label: t.short }))}
              value={c.trade}
              onChange={(v) => {
                const t = TRADES[v];
                update({
                  trade: v,
                  sizeUnit: SIZE_UNITS.includes(c.sizeUnit) && c.sizeUnit !== '모름' ? c.sizeUnit : t.defaultUnit,
                  marginRate: c.marginRate || t.defaultMargin,
                  ...(c.titleAuto ? { title: autoCaseTitle(c, v, c.subScopes) } : {}),
                });
              }}
            />
          </div>

          {/* 여러 공종 동시에 — 철거 + 정지처럼 한 현장에 일이 둘이면 둘 다 켠다 */}
          <Field
            label="함께 하는 공종 (여러 개 켜기)"
            hint="철거+정지처럼 같이 하는 일은 둘 다 켜세요. 2개 이상이면 복합 현장으로 계산합니다."
          >
            <div className="flex flex-wrap gap-1.5">
              {MULTI_SCOPES.map((s) => {
                const on = (c.subScopes || []).includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`${s.label} ${on ? '빼기' : '넣기'}`}
                    onClick={() => toggleScope(s.id)}
                    className={cx(
                      'min-h-12 rounded-full border px-3 text-xs font-semibold',
                      on ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-600'
                    )}
                  >
                    {on ? '✓ ' : '+ '}
                    {s.label}
                  </button>
                );
              })}
              {customScopes.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  aria-label={`${tag.slice(2)} 빼기`}
                  onClick={() => update({ subScopes: (c.subScopes || []).filter((x) => x !== tag) })}
                  className="min-h-12 rounded-full border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-900"
                >
                  ✓ {tag.slice(2)} ✕
                </button>
              ))}
            </div>
            <div className="mt-2 flex gap-1.5">
              <TextInput
                value={newScope}
                onChange={(e) => setNewScope(e.target.value)}
                placeholder="예) 부지 정지"
                aria-label="직접 공종 추가"
              />
              <SmallButton
                className="shrink-0"
                onClick={() => {
                  const name = newScope.trim().slice(0, 20);
                  if (!name) return;
                  const tag = `x:${name}`;
                  if ((c.subScopes || []).includes(tag)) {
                    setNewScope('');
                    return;
                  }
                  update({
                    subScopes: [...(c.subScopes || []), tag],
                    customChecklist: [
                      ...(c.customChecklist || []),
                      { id: `x-${Date.now()}`, label: name, memo: '직접 추가한 공종 — 답사에서 금액을 넣고 체크하세요', amount: 0 },
                    ],
                  });
                  setNewScope('');
                  showToast(`'${name}' 공종을 넣었습니다 — 금액은 답사에서 직접 추가하세요`);
                }}
              >
                + 추가
              </SmallButton>
            </div>
            {customScopes.length ? (
              <p className="mt-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-xs font-semibold leading-5 text-amber-900">
                직접 적은 공종은 단가표에 없습니다. 견적에 넣으려면 <b>3. 답사 → 직접 추가 항목</b>에 금액을 적고 체크하세요.
              </p>
            ) : null}
          </Field>

          {c.trade === 'demolition' ? (
            <>
              <Field label="뜯기만 하면 되나요, 원래대로 복구까지 해야 하나요?" hint={c.demolition?.scopeConfirmed ? '확인한 범위로 계산 중입니다.' : '아직 범위 확인 전 금액이에요. 고르면 금액이 다시 계산됩니다.'}>
                <Segmented
                  options={[
                    { value: 'fixture', label: '집기만 빼기' },
                    { value: 'finish', label: '마감만 뜯기' },
                    { value: 'strip', label: '다 뜯기만' },
                    { value: 'restore', label: '복구까지' },
                    { value: 'structural', label: '건물 전체' },
                    { value: 'unknown', label: '아직 몰라요' },
                  ]}
                  value={c.demolition?.scopeKind || ''}
                  onChange={(v) => update({ demolition: { ...(c.demolition || {}), scopeKind: v, scopeConfirmed: v !== 'unknown', scope: v === 'restore' ? 'restore' : 'partial' } })}
                />
              </Field>
              <Field
                label="며칠 걸리는 일인가요?"
                hint="위 범위 질문과는 별개예요. 여기서는 걸리는 날수만 골라 주세요. 잘못 고르면 금액이 크게 달라지니, 모르면 '모르겠어요'로 두세요 — 범위를 넓게 봅니다."
              >
                <Segmented
                  options={[
                    { value: 'oneDay', label: '하루면 끝나요' },
                    { value: 'twoDay', label: '이틀쯤 걸려요' },
                    { value: 'multiDay', label: '며칠 걸려요' },
                    { value: 'unknown', label: '모르겠어요' },
                  ]}
                  value={c.demolition?.durationKind || ''}
                  onChange={(v) => update({ calibrationVersion: Math.max(3, c.calibrationVersion || 1), demolition: { ...(c.demolition || {}), durationKind: v } })}
                />
              </Field>
              <Field label="예상 작업일수 (알면 적어 주세요)" hint="적으면 그 안에 끝나는 인원 배치로 계산합니다. 모르면 비워 두세요.">
                <TextInput
                  inputMode="decimal"
                  value={c.demolition?.expectedDays ?? ''}
                  onChange={(e) => update({ calibrationVersion: Math.max(3, c.calibrationVersion || 1), demolition: { ...(c.demolition || {}), expectedDays: clampExpectedDaysInput(e.target.value) } })}
                  placeholder="예) 3"
                  aria-label="예상 작업일수"
                />
              </Field>
              <Field label="폐기물 반출·처리까지 맡나요?" hint="손님이 따로 처리하면 차량·처리비를 빼고 계산합니다.">
                <Segmented
                  options={[{ value: 'yes', label: '우리가 다 치워요' }, { value: 'no', label: '손님이 따로 치워요' }, { value: 'unknown', label: '아직 몰라요' }]}
                  value={c.survey?.wasteBasis === 'unknown' ? 'unknown' : c.survey?.wasteExcluded ? 'no' : c.survey?.wasteIncluded ? 'yes' : ''}
                  onChange={(v) => update({ survey: { ...(c.survey || {}), wasteBasis: v === 'yes' ? 'included' : v === 'no' ? 'excluded' : 'unknown', wasteIncluded: v === 'yes', wasteExcluded: v === 'no', wasteAutoFilled: false } })}
                />
              </Field>
              <Field label="벽이나 바닥을 깨는 작업이 있나요?" hint="깨는 작업이 있을 때만 집게차를 넣습니다.">
                <Segmented
                  options={[{ value: 'yes', label: '깨야 해요' }, { value: 'no', label: '안 깨요' }, { value: 'unknown', label: '아직 몰라요' }]}
                  value={c.demolition?.breaking || ''}
                  onChange={(v) => update({ demolition: { ...(c.demolition || {}), breaking: v } })}
                />
              </Field>
              <Field label="욕실도 같이 뜯나요?" hint="욕실이 포함되면 폐기물이 늘어납니다.">
                <Segmented
                  options={[{ value: 'yes', label: '같이 뜯어요' }, { value: 'no', label: '아니요' }]}
                  value={c.demolition?.bathIncluded ? 'yes' : c.demolition?.bathIncluded === false && c.demolition?.scopeConfirmed ? 'no' : ''}
                  onChange={(v) => update({ demolition: { ...(c.demolition || {}), bathIncluded: v === 'yes' } })}
                />
              </Field>
              {c.demolition?.scopeKind === 'restore' && c.demolition?.scopeConfirmed ? (
                <Field label="안동·경북 상가 시세 방어" hint="켜면 원복 인건비 하한이 평당 8만에서 11만으로 올라갑니다. 안동 상가처럼 시세가 높은 현장만 켜세요.">
                  <Segmented
                    options={[{ value: 'off', label: '기본 (실공사 기준)' }, { value: 'on', label: '시세 방어 켜기' }]}
                    value={c.demolition?.restoreDefense ? 'on' : 'off'}
                    onChange={(v) => update({ demolition: { ...(c.demolition || {}), restoreDefense: v === 'on' } })}
                  />
                </Field>
              ) : null}
              {(c.calibrationVersion || 1) < 3 ? (
                <p className="rounded-lg bg-amber-50 px-2.5 py-2 text-2xs font-semibold leading-4 text-amber-900">
                  이 현장은 옛 계산 방식으로 계산 중입니다. 금액이 몰래 바뀌지 않게 그대로 둡니다.
                  <button type="button" className="ml-2 min-h-12 px-2 font-bold underline" onClick={() => setRecalcAsk(true)}>새 방식으로 다시 계산</button>
                </p>
              ) : null}
            </>
          ) : null}

          {c.trade === 'bathroom' ? (
            <Field
              label="욕실 공법"
              hint={BATHROOM_METHODS.find((x) => x.value === (c.bathroom?.method || 'full'))?.hint}
            >
              <Segmented
                options={BATHROOM_METHODS.map((x) => ({ value: x.value, label: x.label }))}
                value={c.bathroom?.method || 'full'}
                onChange={(v) => update({ bathroom: { ...(c.bathroom || {}), method: v } })}
              />
            </Field>
          ) : null}

          {c.trade === 'tilewaterproof' ? (
            <Field label="공법" hint="방수만/타일만/둘 다 중에 고르세요. 누수면 방수부터.">
              <Segmented
                options={[
                  { value: 'both', label: '철거+방수+타일' },
                  { value: 'waterproof', label: '방수만' },
                  { value: 'tile', label: '타일만' },
                ]}
                value={c.tileWork?.mode || 'both'}
                onChange={(v) => update({ tileWork: { ...(c.tileWork || {}), mode: v } })}
              />
            </Field>
          ) : null}

          {c.trade === 'plaster' ? (
            <Field label="함께 하는 작업" hint="난방배관·타일이 같이 들어가면 원가에 바로 반영됩니다.">
              <div className="grid grid-cols-2 gap-2">
                <CheckRow
                  checked={!!c.plaster?.heating}
                  onChange={(v) => update({ plaster: { ...(c.plaster || {}), heating: v } })}
                  label="난방 보강"
                  hint="배관·단열 ㎡당 2.5만"
                />
                <CheckRow
                  checked={!!c.plaster?.tile}
                  onChange={(v) => update({ plaster: { ...(c.plaster || {}), tile: v } })}
                  label="타일 시공"
                  hint="㎡당 자재+시공"
                />
              </div>
            </Field>
          ) : null}

          {c.trade === 'labor' ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label="인원" hint="명">
                <TextInput
                  inputMode="numeric"
                  value={c.sizeValue}
                  onChange={(e) => update({ sizeValue: e.target.value, sizeUnit: '명' })}
                  placeholder="예) 3"
                  aria-label="인원"
                />
              </Field>
              <Field label="일수" hint="하루면 1">
                <TextInput
                  inputMode="numeric"
                  value={c.laborDays ?? ''}
                  onChange={(e) => update({ laborDays: e.target.value })}
                  placeholder="1"
                  aria-label="일수"
                />
              </Field>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <Field label="규모 (아는 만큼)" hint="모르면 비워두세요. 답사 때 재면 됩니다.">
                <TextInput
                  inputMode="decimal"
                  value={c.sizeValue}
                  onChange={(e) => update({ sizeValue: e.target.value })}
                  placeholder="예) 24"
                  aria-label="규모"
                />
              </Field>
              <Field label="단위">
                <Select value={c.sizeUnit} onChange={(e) => update({ sizeUnit: e.target.value })} aria-label="단위">
                  {SIZE_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          )}

          {isWaste ? <WasteVehicleSwitch c={c} update={update} showToast={showToast} /> : null}

          {(c.subScopes?.length || c.excludedScopes?.length) ? (
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="text-sm font-bold text-ink">이 현장에 들어가는 공종</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {(c.subScopes || []).map((x) => {
                  const label = { bathroom: '욕실', kitchen: '주방', wallpaper: '도배·장판', entrance: '현관', demolition: '철거', plaster: '바닥 미장', groundwork: '기초·정지', window: '창호' }[x] || String(x).replace(/^x:/, '');
                  return (
                    <span key={x} className="rounded-lg bg-white px-2 py-1 text-2xs font-semibold text-ink-2 ring-1 ring-slate-200">
                      포함 · {label}
                    </span>
                  );
                })}
                {(c.excludedScopes || []).map((x) => {
                  const label = { window: '창호' }[x] || x;
                  return (
                    <button
                      key={`ex-${x}`}
                      type="button"
                      onClick={() => update({ excludedScopes: (c.excludedScopes || []).filter((y) => y !== x), subScopes: [...(c.subScopes || []), x] })}
                      className="rounded-lg bg-rose-50 px-2 py-1 text-2xs font-semibold text-rose-700 ring-1 ring-rose-200"
                      aria-label={`${label} 다시 포함`}
                    >
                      제외 · {label} ↩
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-xs font-medium leading-5 text-ink-3">위 칩을 눌러 넣거나 빼면 견적·문서가 바로 바뀝니다.</p>
            </div>
          ) : null}

          {customMode ? (
            <div className="rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-200">
              <p className="text-sm font-bold text-amber-900">직접 공종 이름 (문서·문자에 그대로 들어갑니다)</p>
              <div className="mt-1.5">
                <TextInput
                  value={c.tradeName || ''}
                  onChange={(e) => update({ tradeName: e.target.value, trade: 'custom' })}
                  placeholder="예) 외벽 코킹, 맨땅 데크, 간판 철거"
                  aria-label="직접 공종 이름"
                />
              </div>
              <p className="mt-1 text-xs font-semibold leading-5 text-amber-800">
                목록에 없는 현장은 이름만 적으면 제목·견적서·문자에 그 이름으로 나갑니다.
              </p>
            </div>
          ) : null}
        </div>
      </SectionCard>

      {/* 🏛️ 관공서 공고에서 가져온 현장 */}
      {c.bid ? (
        <Card className="p-3.5">
          <p className="flex items-center gap-1.5 text-base font-bold text-ink">🏛️ 관공서 공고</p>
          <div className="mt-1.5 space-y-1 text-xs font-semibold text-ink-2">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">발주처</span>
              <b className="text-right text-ink">{c.bid.org || '-'}</b>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">공고번호</span>
              <b className="text-right text-ink">{c.bid.noticeNo || '-'}</b>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">공고에 적힌 가격</span>
              <b className="text-right text-ink">{Math.round((Number(c.bid.estPrice) || 0) / 10000).toLocaleString('ko-KR')}만원</b>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">이 가격으로 입찰하면 (88%)</span>
              <b className="text-right text-brand-strong">{Math.round((Number(c.bid.bidPrice) || 0) / 10000).toLocaleString('ko-KR')}만원</b>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">마감일</span>
              <b className="text-right text-ink">{String(c.bid.deadline || '').slice(0, 10) || '-'}</b>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">지역</span>
              <b className="text-right text-ink">{c.bid.region || '-'}</b>
            </div>
          </div>
          {safeHttpUrl(c.bid.url) ? (
            <a
              href={safeHttpUrl(c.bid.url)}
              target="_blank"
              rel="noreferrer"
              className="mt-2 flex min-h-12 items-center justify-center rounded-xl bg-blue-50 text-xs font-semibold text-blue-900"
            >
              나라장터 공고 열기
            </a>
          ) : null}
        </Card>
      ) : null}

      {/* 만능 견적 모드 — 공종이 안 잡혀도 6단계가 그대로 돌아간다 */}
      {customMode ? (
        <SectionCard
          num="3"
          title="만능 견적 모드 (인력·자재 직접)"
          subtitle="공종이 안 잡히는 현장은 인부 수·일수·자재·장비·폐기물만 넣으면 견적·수익·문서가 그대로 나옵니다."
          status={<Pill tone="warn">직접 입력</Pill>}
        >
          <div className="space-y-2">
            <Field label="인부 종류" hint="고르면 그 직종 일당을 아래 일당 칸에 넣습니다. 설정의 일당이 그대로 쓰입니다.">
              <Select
                value={plan.worker || ''}
                onChange={(e) => {
                  const key = e.target.value;
                  const rate = key ? ratesOf(c)?.labor?.[key] : '';
                  setPlan({ worker: key, ...(rate !== '' && rate !== undefined ? { wage: String(rate) } : {}) });
                }}
                aria-label="인부 종류"
              >
                <option value="">직접 입력</option>
                {LABOR_ROLES.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.label} · {ratesOf(c)?.labor?.[r.key]}만
                  </option>
                ))}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="인부 수" hint="명">
                <TextInput inputMode="numeric" value={plan.people ?? ''} onChange={(e) => setPlan({ people: clampCountInput(e.target.value, 50) })} placeholder="예) 2" aria-label="인부 수" />
              </Field>
              <Field label="일수" hint="일">
                <TextInput inputMode="numeric" value={plan.days ?? ''} onChange={(e) => setPlan({ days: clampCountInput(e.target.value, 90) })} placeholder="예) 3" aria-label="일수" />
              </Field>
              <Field label="일당 (만원)" hint={`비우면 기본 ${ratesOf(c)?.labor?.helper || 19}만`}>
                <TextInput inputMode="decimal" value={plan.wage ?? ''} onChange={(e) => setPlan({ wage: clampManInput(e.target.value, 200) })} placeholder={`${ratesOf(c)?.labor?.helper || 19}`} aria-label="일당" />
              </Field>
              <Field label="자재비 (만원)">
                <TextInput inputMode="decimal" value={plan.material ?? ''} onChange={(e) => setPlan({ material: clampManInput(e.target.value, 10000) })} placeholder="예) 40" aria-label="자재비" />
              </Field>
              <Field label="장비·운반 (만원)">
                <TextInput inputMode="decimal" value={plan.equip ?? ''} onChange={(e) => setPlan({ equip: clampManInput(e.target.value, 10000) })} placeholder="예) 20" aria-label="장비비" />
              </Field>
              <Field label="폐기물 (만원)">
                <TextInput inputMode="decimal" value={plan.waste ?? ''} onChange={(e) => setPlan({ waste: clampManInput(e.target.value, 10000) })} placeholder="예) 30" aria-label="폐기물비" />
              </Field>
            </div>
            <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold leading-5 text-ink-2">
              원가 약 {Math.round(calc.totalDirectCost)}만 → 견적{' '}
              <b className="text-brand-strong">{Math.round(calc.finalPrice)}만원</b> (남는 돈 넉넉히 잡은 {Math.round(calc.netProfitBuffered)}만)
            </p>
            <p className="text-2xs font-medium leading-4 text-ink-3">{calc.targetSummary}</p>
          </div>
        </SectionCard>
      ) : null}

      {/* 🤖 AI 정밀 분석 결과 */}
      {c.aiAnalysis ? (
        <SectionCard fold num="4" title="🤖 AI 정밀 분석" subtitle="사진·글에서 읽은 현장 상태와 준비물입니다." status={<Pill tone="info">{c.aiAnalysis.summary ? '분석 완료' : '참고'}</Pill>}>
          <div className="space-y-2">
            {c.aiAnalysis.wishText ? (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-900">희망사항: {c.aiAnalysis.wishText}</p>
            ) : null}
            {c.aiAnalysis.costBreakdown?.length ? (
              <div className="rounded-xl bg-white p-2.5 ring-1 ring-slate-200">
                <p className="text-xs font-medium text-ink-3">AI 원가 산출 근거</p>
                {c.aiAnalysis.costBreakdown.map((b, i) => (
                  <div key={i} className="mt-1 flex items-start justify-between gap-2">
                    <span className="min-w-0 text-xs leading-4 text-ink-2">
                      <b className="text-ink">{b.label}</b> {b.detail}
                    </span>
                    <span className="num shrink-0 text-xs font-semibold text-ink">+{b.amount}만</span>
                  </div>
                ))}
              </div>
            ) : null}
            {c.aiAnalysis.siteCondition ? (
              <p className="rounded-xl bg-brand-soft px-3 py-2 text-xs font-semibold leading-5 text-brand-strong">{c.aiAnalysis.siteCondition}</p>
            ) : null}
            {c.aiAnalysis.includedScopes?.length ? (
              <p className="text-xs font-semibold leading-5 text-ink-2">
                포함 공종: {c.aiAnalysis.includedScopes.join(' · ')}
                {c.aiAnalysis.excludedScopes?.length ? ` / 제외: ${c.aiAnalysis.excludedScopes.join(' · ')}` : ''}
              </p>
            ) : null}
            {c.aiAnalysis.materials?.length ? (
              <div>
                <p className="text-xs font-medium text-ink-3">필요 자재</p>
                <p className="mt-0.5 text-xs font-semibold leading-6 text-ink-2">{c.aiAnalysis.materials.join(' · ')}</p>
              </div>
            ) : null}
            {c.aiAnalysis.crew?.length ? (
              <div>
                <p className="text-xs font-medium text-ink-3">예상 인력</p>
                <p className="mt-0.5 text-xs font-semibold leading-6 text-ink-2">
                  {c.aiAnalysis.crew.map((x) => `${x.role} ${x.count}명`).join(' · ')}
                </p>
              </div>
            ) : null}
            {c.aiAnalysis.priceRange?.max > 0 ? (
              <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-ink-2">
                <p>
                  AI가 본 시세 {c.aiAnalysis.priceRange.min}~{c.aiAnalysis.priceRange.max}만원 <span className="font-medium text-ink-3">(참고)</span>
                </p>
                <p className="mt-0.5 text-brand-strong">
                  우리 단가표 견적 {Math.round(calc.finalPrice).toLocaleString('ko-KR')}만원 — 2단계 가견적과 같은 금액입니다
                </p>
              </div>
            ) : null}
            {c.aiAnalysis.surveyChecks?.length ? (
              <div className="rounded-xl bg-amber-50 px-3 py-2">
                <p className="text-xs font-semibold text-amber-900">답사 때 확인</p>
                <ul className="mt-1 space-y-0.5">
                  {c.aiAnalysis.surveyChecks.map((t, i) => (
                    <li key={i} className="text-xs font-semibold leading-5 text-amber-900">
                      · {t.label || t}
                      {t.why ? <span className="text-amber-800"> — {t.why}</span> : null}
                      {t.amount ? <span className="font-bold"> (+{t.amount}만)</span> : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {c.aiAnalysis.warnings?.length ? (
              <ul className="space-y-0.5">
                {c.aiAnalysis.warnings.map((t, i) => (
                  <li key={i} className="text-xs font-semibold leading-5 text-rose-700">⚠ {t}</li>
                ))}
              </ul>
            ) : null}
          </div>
        </SectionCard>
      ) : null}

      {/* 3. 고객 정보 */}
      <SectionCard id="info-client" num={customMode ? "5" : "3"} title="고객 정보" subtitle="견적서·안내 문자에 들어갈 이름과 현장 주소입니다.">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="고객 이름">
              <TextInput
                value={c.clientName}
                onChange={(e) => update({ clientName: e.target.value })}
                placeholder="예) 김 사장님"
                aria-label="고객 이름"
              />
            </Field>
            <Field label="연락처">
              <TextInput
                value={c.clientPhone}
                onChange={(e) => update({ clientPhone: e.target.value })}
                placeholder="010-0000-0000"
                inputMode="tel"
                aria-label="고객 연락처"
              />
            </Field>
          </div>
          <Field label="현장 주소">
            <TextInput
              value={c.location}
              onChange={(e) => update({ location: e.target.value })}
              placeholder="예) 안동시 풍산읍 상가 2층"
              aria-label="현장 주소"
            />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            {telHrefFor(c.clientPhone) ? (
              <a href={telHrefFor(c.clientPhone)} className="flex min-h-12 items-center justify-center rounded-xl bg-slate-900 text-sm font-bold text-white">손님에게 전화 걸기</a>
            ) : <span className="flex min-h-12 items-center justify-center rounded-xl bg-slate-100 px-2 text-center text-sm font-medium text-ink-3">{c.clientPhone ? '연락처를 끝까지 넣으면 전화 버튼이 생깁니다' : '연락처를 넣으면 전화 버튼이 생깁니다'}</span>}
            {c.location ? (
              <a href={mapLinkFor(c)} target="_blank" rel="noreferrer" className="flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white text-sm font-bold">지도에서 현장 보기</a>
            ) : <span className="flex min-h-12 items-center justify-center rounded-xl bg-slate-100 text-sm font-medium text-ink-3">주소를 넣으면 지도 버튼이 생깁니다</span>}
          </div>
          <Field
            label="현장까지 거리 (km)"
            hint={`사무실에서 현장까지 편도. 기준 ${ratesOf(c)?.travel?.baseKm ?? 15}km를 넘으면 교통비가 연인원만큼 자동으로 붙습니다.`}
          >
            <TextInput
              inputMode="decimal"
              value={c.distanceKm ?? ''}
              onChange={(e) => update({ distanceKm: clampDistanceInput(e.target.value) })}
              placeholder="예) 40 (모르면 비워두세요 = 0km)"
              aria-label="현장까지 거리"
            />
          </Field>
          {/* 손님 연락 기록 (라운드155) — 내부 기록, 손님 문서에는 안 나간다 */}
          <div className="rounded-2xl bg-slate-50 p-3">
            <p className="text-sm font-bold text-ink">손님 연락 기록</p>
            <p className="mt-0.5 text-xs font-medium leading-5 text-ink-3">전화·문자한 날과 한 줄 메모를 남겨 두면 다음에 이어서 말하기 쉽습니다. 손님 문서에는 안 나갑니다.</p>
            {normalizeContactLog(c.contactLog).slice(-5).reverse().map((x) => (
              <div key={x.id} className="mt-1.5 flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200">
                <p className="min-w-0 text-xs font-semibold leading-5 text-ink-2">{x.date ? korDateLabel(x.date) : '날짜 없음'} · {x.kind}{x.memo ? ` — ${x.memo}` : ''}</p>
                <DeleteButton label="연락 기록 삭제" onClick={() => update({ contactLog: removeContactEntry(c.contactLog, x.id) })} />
              </div>
            ))}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {CONTACT_KINDS.map((k) => (
                <button key={k} type="button" aria-pressed={contactKind === k} onClick={() => setContactKind(k)} className={cx('flex min-h-12 items-center rounded-xl px-3 text-sm font-bold', contactKind === k ? 'bg-slate-900 text-white' : 'bg-white text-ink-2 ring-1 ring-slate-300')}>{k}</button>
              ))}
            </div>
            {/* 현장 인수인계 (라운드169) — 가족끼리만 주고받는 한 장 */}
            <SmallButton variant="dark" className="mt-2 w-full" onClick={() => copyText(handoverText(c, calc), showToast, '인수인계 메모를 복사했습니다 — 가족에게만 보내세요')}>
              <Copy className="h-4 w-4" /> 가족 인수인계 메모 복사 (손님에게 보내지 마세요)
            </SmallButton>
            <div className="mt-2 flex gap-2">
              <TextInput value={contactMemo} onChange={(e) => setContactMemo(e.target.value)} placeholder="예) 견적 보고 전화, 주말에 답 준다고 함" aria-label="연락 메모" className="min-w-0 flex-1" />
              <SmallButton variant="dark" className="shrink-0" onClick={() => { update({ contactLog: addContactEntry(c.contactLog, { date: kstToday(), kind: contactKind, memo: contactMemo }) }); setContactMemo(''); showToast('연락 기록을 남겼습니다'); }}>오늘 기록</SmallButton>
            </div>
          </div>


          {/* 현장 방문 예약 (라운드177) — 답사 약속을 적어 두면 지난 약속이 붉게 뜬다 */}
          <div className="rounded-2xl bg-slate-50 p-3">
            <p className="text-sm font-bold text-ink">현장 방문 예약{visitSummary(c.visitLog, kstToday()).next ? ` · 다음 ${korDateLabel(visitSummary(c.visitLog, kstToday()).next.date)} ${visitSummary(c.visitLog, kstToday()).next.kind}` : ''}</p>
            <p className="mt-0.5 text-xs font-medium leading-5 text-ink-3">답사·상담 약속 날짜를 적어 두세요. 날짜가 지났는데 완료 표시가 없으면 붉게 표시됩니다.</p>
            {normalizeVisitLog(c.visitLog).slice(-6).map((x) => {
              const overdue = !x.done && x.date && x.date < kstToday();
              const isToday = !x.done && x.date === kstToday();
              return (
                <div key={x.id} className="mt-1.5 flex items-center gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200">
                  <button type="button" aria-label={x.done ? '방문 완료 취소' : '방문 완료 표시'} onClick={() => update({ visitLog: toggleVisitDone(c.visitLog, x.id, kstToday()) })}
                    className={cx('flex min-h-12 shrink-0 items-center rounded-lg px-2 text-xs font-bold', x.done ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900')}>{x.done ? '다녀옴' : '완료'}</button>
                  <p className={cx('min-w-0 flex-1 text-xs font-semibold leading-5', overdue ? 'font-bold text-rose-700' : 'text-ink-2')}>
                    {x.date ? korDateLabel(x.date) : '날짜 없음'}{x.time ? ` ${x.time}` : ''} · {x.kind}{x.memo ? ` — ${x.memo}` : ''}{overdue ? ' · 지난 약속' : isToday ? ' · 오늘' : ''}
                  </p>
                  <DeleteButton label="방문 예약 삭제" onClick={() => update({ visitLog: removeVisitEntry(c.visitLog, x.id) })} />
                </div>
              );
            })}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {VISIT_KINDS.map((k) => (
                <button key={k} type="button" aria-pressed={visitKind === k} onClick={() => setVisitKind(k)} className={cx('flex min-h-12 items-center rounded-xl px-3 text-sm font-bold', visitKind === k ? 'bg-slate-900 text-white' : 'bg-white text-ink-2 ring-1 ring-slate-300')}>{k}</button>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <KoreanDateInput value={visitDate} onChange={(e) => setVisitDate(e.target.value)} aria-label="방문 날짜" />
              <TextInput value={visitMemo} onChange={(e) => setVisitMemo(e.target.value)} placeholder="예) 오후 2시, 관리사무소 먼저" aria-label="방문 메모" className="min-w-0 flex-1" />
            </div>
            <SmallButton variant="dark" className="mt-2 w-full" onClick={() => {
              if (!visitDate) { showToast('방문 날짜를 먼저 골라 주세요'); return; }
              update({ visitLog: addVisitEntry(c.visitLog, { date: visitDate, kind: visitKind, memo: visitMemo }) });
              setVisitDate(''); setVisitMemo(''); showToast('현장 방문 예약을 남겼습니다');
            }}>방문 예약 기록</SmallButton>
          </div>
          {/* 손님 만족·후기 요청 (라운드174) — 후기 부탁은 공사 끝난 뒤에만 */}
          <div className="rounded-2xl bg-slate-50 p-3">
            <p className="text-sm font-bold text-ink">손님 만족·후기 요청</p>
            <p className="mt-0.5 text-xs font-medium leading-5 text-ink-3">공사 끝나고 만족도를 물어보고, 괜찮으셨으면 후기를 부탁하세요. 끝나기 전에는 부탁 문구가 안 나갑니다.</p>
            <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="만족도">
              {[1, 2, 3, 4, 5].map((v) => (
                <button key={v} type="button" aria-pressed={normalizeSatisfaction(c.satisfaction).score === v}
                  onClick={() => update({ satisfaction: { ...normalizeSatisfaction(c.satisfaction), score: v, askedDate: kstToday() } })}
                  className={cx('flex min-h-12 min-w-12 items-center justify-center rounded-xl px-3 text-sm font-bold', normalizeSatisfaction(c.satisfaction).score === v ? 'bg-slate-900 text-white' : 'bg-white text-ink-2 ring-1 ring-slate-300')}>{v}점</button>
              ))}
            </div>
            {normalizeSatisfaction(c.satisfaction).score > 0 ? (
              <p className="mt-1.5 text-xs font-semibold leading-5 text-ink-2">만족도 {normalizeSatisfaction(c.satisfaction).score}점{normalizeSatisfaction(c.satisfaction).askedDate ? ` · ${korDateLabel(normalizeSatisfaction(c.satisfaction).askedDate)} 확인` : ''}{normalizeSatisfaction(c.satisfaction).reviewDone ? ' · 후기 남김' : normalizeSatisfaction(c.satisfaction).reviewAskedDate ? ` · ${korDateLabel(normalizeSatisfaction(c.satisfaction).reviewAskedDate)} 후기 부탁함` : ''}</p>
            ) : null}
            <div className="mt-2 flex gap-2">
              <SmallButton variant="dark" className="min-w-0 flex-1" onClick={() => {
                const r = reviewRequestText(c);
                if (!r.ok) { showToast(r.missing[0]); return; }
                copyText(r.text, showToast, '후기 요청 문구를 복사했습니다');
                update({ satisfaction: { ...normalizeSatisfaction(c.satisfaction), reviewAskedDate: kstToday() } });
              }}>후기 요청 문구 복사</SmallButton>
              <SmallButton className="shrink-0" onClick={() => update({ satisfaction: { ...normalizeSatisfaction(c.satisfaction), reviewDone: !normalizeSatisfaction(c.satisfaction).reviewDone } })}>
                {normalizeSatisfaction(c.satisfaction).reviewDone ? '후기 취소' : '후기 남김'}
              </SmallButton>
            </div>
          </div>
          {/* 재방문·소개 기록 (라운드175) */}
          <div className="rounded-2xl bg-slate-50 p-3">
            <p className="text-sm font-bold text-ink">재방문·소개 기록{referralSummary(c.referralLog).count ? ` · ${referralSummary(c.referralLog).count}건 (계약 ${referralSummary(c.referralLog).converted}건)` : ''}</p>
            <p className="mt-0.5 text-xs font-medium leading-5 text-ink-3">이 손님이 다시 오거나 다른 분을 소개해 주면 적어 두세요. 손님 문서에는 안 나갑니다.</p>
            {normalizeReferralLog(c.referralLog).slice(-5).reverse().map((x) => (
              <div key={x.id} className="mt-1.5 flex items-center gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200">
                <button type="button" aria-label={x.converted ? '계약 표시 취소' : '계약으로 이어짐 표시'} onClick={() => update({ referralLog: toggleReferralConverted(c.referralLog, x.id) })}
                  className={cx('flex min-h-12 shrink-0 items-center rounded-lg px-2 text-xs font-bold', x.converted ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-ink-2')}>{x.converted ? '계약됨' : '계약?'}</button>
                <p className="min-w-0 flex-1 text-xs font-semibold leading-5 text-ink-2">{x.date ? korDateLabel(x.date) : '날짜 없음'} · {x.kind} — {x.memo}</p>
                <DeleteButton label="소개 기록 삭제" onClick={() => update({ referralLog: removeReferralEntry(c.referralLog, x.id) })} />
              </div>
            ))}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {REFERRAL_KINDS.map((k) => (
                <button key={k} type="button" aria-pressed={referralKind === k} onClick={() => setReferralKind(k)} className={cx('flex min-h-12 items-center rounded-xl px-3 text-sm font-bold', referralKind === k ? 'bg-slate-900 text-white' : 'bg-white text-ink-2 ring-1 ring-slate-300')}>{k}</button>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <TextInput value={referralMemo} onChange={(e) => setReferralMemo(e.target.value)} placeholder="예) 옆집 사장님 소개해 주심" aria-label="재방문·소개 메모" className="min-w-0 flex-1" />
              <SmallButton variant="dark" className="shrink-0" onClick={() => {
                if (!referralMemo.trim()) { showToast('내용을 먼저 적어 주세요'); return; }
                update({ referralLog: addReferralEntry(c.referralLog, { date: kstToday(), kind: referralKind, memo: referralMemo }) });
                setReferralMemo(''); showToast('재방문·소개 기록을 남겼습니다');
              }}>오늘 기록</SmallButton>
            </div>
          </div>
        </div>
      </SectionCard>

      <Card className="flex items-center gap-2 p-3.5">
        <Check className="h-4 w-4 shrink-0 text-emerald-500" strokeWidth={3} />
        <p className="text-xs font-semibold leading-5 text-ink-2">
          여기까지 넣으면 <b className="text-ink">2단계 가견적</b>에서 금액이 바로 나옵니다. 답사 뒤에 고칠 수 있으니 대충 넣어도 됩니다.
        </p>
      </Card>

      <ConfirmSheet
        open={recalcAsk}
        title="새 계산 방식으로 다시 계산할까요?"
        body="실제 견적 419건 기준입니다. 금액이 달라질 수 있습니다."
        confirmLabel="새 방식으로 다시 계산하기"
        onClose={() => setRecalcAsk(false)}
        onConfirm={() => { update({ calibrationVersion: 3 }); setRecalcAsk(false); }}
      />
      {pendingApply ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3"
          role="alertdialog" aria-modal="true" aria-label="자동 분류 확인"
          onClick={(e) => { if (e.target === e.currentTarget) setPendingApply(null); }}
        >
          <div ref={pendingApplyRef} className="max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-3xl bg-white p-5 shadow-xl">
            <p className="text-lg font-black leading-7 text-ink">자동 분류가 이 현장을 이렇게 바꿉니다</p>
            <p className="mt-1 text-sm font-semibold leading-6 text-ink-2">
              지금 저장된 값이 아래 값으로 바뀝니다. 맞는지 보고 눌러 주세요.
            </p>
            <div className="mt-3 space-y-2">
              {pendingApply.rows.length ? (
                pendingApply.rows.map((r, i) => (
                  <div key={i} className="rounded-2xl bg-slate-50 px-3 py-2.5">
                    <p className="text-xs font-medium text-ink-3">{r.label}</p>
                    <p className="mt-0.5 text-[0.9375rem] font-bold leading-6 text-ink">
                      {r.before} <span className="text-rose-600">→</span> {r.after}
                    </p>
                  </div>
                ))
              ) : (
                <p className="rounded-2xl bg-slate-50 px-3 py-2.5 text-[0.9375rem] font-bold text-ink">공종·규모는 그대로이고 세부 내용만 채워집니다.</p>
              )}
            </div>
            <p className="mt-3 text-xs font-medium leading-5 text-ink-3">
              바꾼 뒤에도 ‘자동 분류 전으로 되돌리기’ 버튼으로 원래대로 돌릴 수 있습니다.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                data-autofocus
                onClick={() => setPendingApply(null)}
                className="min-h-14 rounded-2xl border border-slate-300 bg-white text-base font-bold text-ink active:bg-slate-50"
              >
                바꾸지 않기
              </button>
              <button
                type="button"
                onClick={() => {
                  const apply = pendingApply.doApply;
                  setPendingApply(null);
                  apply();
                }}
                className="min-h-14 rounded-2xl bg-brand text-base font-bold text-white active:bg-brand-strong"
              >
                이대로 바꾸기
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
