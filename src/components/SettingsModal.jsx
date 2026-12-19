import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpFromLine, Copy, ExternalLink, HardHat, Loader2, MapPin, Truck } from 'lucide-react';
import { BUFFER_OPTIONS, REGIONS } from '../lib/constants.js';
import { DEFAULT_RATES, RATE_FIELDS, cloneRates, diffRateFields, getRate, mergeRates, normalizeRates, perPyeong, rateCap, rateRaw, setRate } from '../lib/rates.js';
import { protectRateWarning } from '../lib/benchmark.js';
import { resetState, sanitizeStoredCase, dedupeCaseIds, applyRatesToCases } from '../lib/storage.js';
import { GEMINI_KEY_URL, getGeminiKey, setGeminiKey, testGeminiKey } from '../lib/gemini.js';
import { getSupplier, saveSupplier, validateSupplier } from '../lib/supplier.js';
import { buildSharePayload, buildShareUrl, encodeShare, normalizeAgencyFeeRate } from '../lib/share.js';
import { buildKeyUrl } from '../lib/keyShare.js';
import { buildBackup, supplierFromBackup, sanitizeImportedSettings, mergeDeletedCases, parseBackupText, BACKUP_PLAINTEXT_WARNING } from '../lib/backup.js'; // 라운드277
import qrcode from '../lib/vendor/qrcode.js';
import { copyText } from '../lib/clipboard.js';
import { rateGuideStatus, confirmRateDefaults, markChangedRatesConfirmed, splitRateGuidePending, RATE_SAMPLE_CASES, RATE_GUIDE_SNOOZE_MS } from '../lib/rateGuide.js';
import { computeEstimate } from '../lib/pricing.js';
import { BigButton, ConfirmSheet, Details, Field, Fold, Modal, Segmented, Select, SmallButton, TextInput, Toggle, cx } from './ui.jsx';
import MergePanel from './MergePanel.jsx';
import { kstToday } from '../lib/date.js';

const GROUP_ICON = {
  '인건비 — 철거·기본 인부': HardHat,
  '인건비 — 도배·타일·주방': HardHat,
  '인건비 — 직종별 기능공': HardHat,
  '교통비·식비': Truck,
  '폐기물 차량·장비': Truck,
  '사다리차·부대비용': ArrowUpFromLine,
  '최소 공사비': MapPin,
};

// 1평 = 3.305785㎡ (환산은 lib/rates.js perPyeong)

export default function SettingsModal({ open, onClose, state, setState, showToast, bigText = false, onBigText, onLock }) {
  const [region, setRegion] = useState(state.settings.region || '안동');
  const [apiKey, setApiKey] = useState(state.settings.apiKey || getGeminiKey() || '');
  const [aiTest, setAiTest] = useState(null); // null | 'busy' | {ok, msg, hint, detail}
  const runAiTest = async () => {
    setAiTest('busy');
    const res = await testGeminiKey(apiKey);
    // detail: 모델 목록·답변에 걸린 초와 시도한 모델 — '왜 늦는지'를 사장님이 바로 보게 한다.
    setAiTest(
      res.ok
        ? { ok: true, msg: `연결됨 · ${res.model}`, detail: res.detail || '' }
        : { ok: false, msg: `실패 (${res.reason})`, hint: res.hint || '', detail: res.detail || '' }
    );
  };
  // 부모님 폰에 1탭 전달 — 업체 정보·단가표만 링크(#share=)에 담는다. API 키는 담지 않는다.
  // 링크가 새면 그대로 보이므로 비밀값은 링크에 넣지 않는다.
  const copyShareLink = () => {
    const payload = buildSharePayload(
      {
        ...state.settings,
        region,
        businessName: String(supplier.name || state.settings.businessName || '').trim(),
        agencyFeeRate: normalizeAgencyFeeRate(agencyFeeRate),
        rates: normalizeRates(rates),
      },
      supplier
    );
    copyText(buildShareUrl(encodeShare(payload)), showToast, '가족 폰에 보낼 링크를 복사했습니다 — 그 폰에서 열고 가족 비밀번호를 누르면 됩니다');
  };
  const [agencyFeeRate, setAgencyFeeRate] = useState(state.settings.agencyFeeRate ?? 10);
  // 부모님 폰으로 AI 키 보내기 — 링크/QR은 누를 때만 만들고 화면에 키를 표시하지 않는다
  const [keyLink, setKeyLink] = useState('');
  const makeKeyLink = () => {
    const url = buildKeyUrl(apiKey.trim());
    if (!url) { showToast('먼저 이 폰에 AI 키를 넣어 주세요'); return; }
    setKeyLink(url);
  };
  // QR은 HTML 문자열 삽입 없이 모듈 좌표만 뽑아 React SVG로 그린다 —
  // 앱 안에 HTML 삽입 지점이 하나도 남지 않게 한다 (실행 위험 검사 차단 해소).
  const keyQr = useMemo(() => {
    if (!keyLink) return null;
    try {
      const qr = qrcode(0, 'M');
      qr.addData(keyLink);
      qr.make();
      const count = qr.getModuleCount();
      const margin = 2;
      let d = '';
      for (let r = 0; r < count; r += 1) {
        for (let c = 0; c < count; c += 1) {
          if (qr.isDark(r, c)) d += `M${c + margin},${r + margin}h1v1h-1z`;
        }
      }
      return { d, size: count + margin * 2 };
    } catch (e) { return null; }
  }, [keyLink]);
  // 상호는 '우리 업체 정보' 한 곳에서만 받는다(예전에 따로 있던 '상호(사업장 이름)' 칸은 통합).
  // 예전에 그 칸에 직접 적어 둔 이름이 있으면 업체 상호로 옮겨 온다(기본값 '경북 철거·인테리어'는 제외).
  const [supplier, setSupplier] = useState(() => {
    const saved = getSupplier();
    const legacy = String(state.settings.businessName || '').trim();
    const carried = legacy && legacy !== '경북 철거·인테리어' ? legacy : '';
    return { ...saved, name: saved.name || carried };
  });
  const [rates, setRates] = useState(() => mergeRates(DEFAULT_RATES, state.settings.rates || {}));
  const [rateSearch, setRateSearch] = useState('');
  const [applyToExisting, setApplyToExisting] = useState(true);
  const [pendingImport, setPendingImport] = useState(null);
  const downloadPreImportBackup = () => {
    const blob = new Blob([JSON.stringify(buildBackup(state, supplier), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `현장장부-불러오기전-백업-${kstToday()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const [exportAsk, setExportAsk] = useState(false);
  const [resetAsk, setResetAsk] = useState(false);
  const snapshotRef = useRef(null);
  // 빠른 입력 행은 열 때의 미확인 목록으로 고정한다 (라운드96) — 값을 바꾸는
  // 순간 행이 사라지면 입력 칸이 눈앞에서 없어져 부모님이 당황한다.
  const rateQuickKeysRef = useRef([]);

  // 다른 경로(가족 가족 폰에 보낼 링크 #share 등)로 설정이 바뀐 뒤 열면 지금 저장된 값으로 다시 채운다.
  useEffect(() => {
    if (!open) return;
    setApiKey(state.settings.apiKey || getGeminiKey() || '');
    setRegion(state.settings.region || '안동');
    setAgencyFeeRate(state.settings.agencyFeeRate ?? 10);
    setRates(mergeRates(DEFAULT_RATES, state.settings.rates || {}));
    const saved = getSupplier();
    if (saved.name) setSupplier(saved);
    setAiTest(null);
    setRateSearch('');
    rateQuickKeysRef.current = rateGuideStatus(
      mergeRates(DEFAULT_RATES, state.settings.rates || {}),
      state.settings.ratesConfirmed,
      state.settings.rateGuideDismissedUntil,
    ).pending.map((r) => r.key);
    snapshotRef.current = {
      region: state.settings.region || '안동',
      agencyFeeRate: String(state.settings.agencyFeeRate ?? 10),
      apiKey: state.settings.apiKey || getGeminiKey() || '',
      supplier: { ...saved },
      rates: mergeRates(DEFAULT_RATES, state.settings.rates || {}),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const changedCount = useMemo(() => {
    const snap = snapshotRef.current;
    if (!snap) return 0;
    let n = 0;
    if (region !== snap.region) n += 1;
    if (String(agencyFeeRate) !== snap.agencyFeeRate) n += 1;
    if (apiKey !== snap.apiKey) n += 1;
    ['name', 'owner', 'bizNo', 'phone', 'address', 'account'].forEach((k) => {
      if (String(supplier[k] || '') !== String(snap.supplier[k] || '')) n += 1;
    });
    RATE_FIELDS.forEach((g) => g.fields.forEach((f) => {
      if (String(rateRaw(rates, f.path)) !== String(rateRaw(snap.rates, f.path))) n += 1;
    }));
    return n;
  }, [region, agencyFeeRate, apiKey, supplier, rates]);

  const save = () => {
    const businessName = String(supplier.name || '').trim();
    const supplierInfo = { ...supplier, name: businessName };
    const normalizedRates = normalizeRates(rates);
    setState((prev) => ({
      ...prev,
      cases: applyToExisting ? applyRatesToCases(prev.cases, normalizedRates).cases : prev.cases,
      settings: {
        ...prev.settings,
        region,
        businessName,
        apiKey: apiKey.trim(),
        useAi: !!apiKey.trim(),
        agencyFeeRate: normalizeAgencyFeeRate(agencyFeeRate),
        rates: normalizedRates,
        ratesConfirmed: markChangedRatesConfirmed(prev.settings.ratesConfirmed, snapshotRef.current?.rates, normalizedRates),
      },
    }));
    setGeminiKey(apiKey.trim());
    saveSupplier(supplierInfo);
    // 라운드72: 적용 범위를 실제 동작 그대로 말한다 — 켜면 정산 안 끝난
    // 이미 만든 현장 전부(지금 현장 포함), 끄면 새 현장부터.
    const appliedCount = applyToExisting ? applyRatesToCases(state.cases, normalizedRates).applied : 0;
    const supplierWarn = validateSupplier(supplierInfo);
    showToast((applyToExisting
      ? `설정을 저장했습니다 — 정산 안 끝난 현장 ${appliedCount}곳 금액이 새 단가로 다시 계산됩니다`
      : '설정을 저장했습니다 — 앞으로 새로 만드는 현장부터 새 단가가 적용됩니다')
      + (supplierWarn.length ? ' 다만 업체 정보에 확인이 필요한 칸이 있어요 — 설정에서 봐 주세요.' : ''));
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="설정"
      hideBack
      footer={
        <BigButton className="w-full" onClick={save}>
          {changedCount > 0 ? `바꾼 것 ${changedCount}개 저장하기` : '저장하기'}
        </BigButton>
      }
    >
      {/* 부모님용 첫 화면 — 글자 크기와 기본 지역만 바로 보인다 */}
      <div className="rounded-2xl bg-slate-50 p-3.5">
        <Toggle
          checked={bigText}
          onChange={(v) => onBigText?.(v)}
          label="글자 크게 보기"
          hint="켜면 앱 전체 글자가 커집니다. 바로 적용됩니다."
        />
        <div className="mt-3">
      <Field label="기본 지역" hint="새 현장을 만들 때 이 지역으로 시작합니다.">
        <Select value={region} onChange={(e) => setRegion(e.target.value)}>
          {REGIONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </Select>
      </Field>

        </div>
      </div>

      <Fold label="① 우리 업체 정보" hint="견적서·안내문에 자동으로 들어갑니다">
      <div className="rounded-2xl bg-slate-50 p-3.5">
        <p className="text-base font-bold text-ink">우리 업체 정보 (공급자)</p>
        <p className="mt-1 text-xs leading-5 text-ink-3">한 번 저장하면 모든 현장의 견적서·점포철거비 공사내역서·공사 안내문에 자동으로 들어갑니다.</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Field label="상호 (사업장 이름)"><TextInput value={supplier.name} onChange={(e) => setSupplier({ ...supplier, name: e.target.value })} placeholder="예) ○○철거·인테리어" aria-label="업체 상호" /></Field>
          <Field label="대표자"><TextInput value={supplier.owner} onChange={(e) => setSupplier({ ...supplier, owner: e.target.value })} aria-label="업체 대표자" /></Field>
          <Field label="사업자등록번호"><TextInput value={supplier.bizNo} onChange={(e) => setSupplier({ ...supplier, bizNo: e.target.value })} inputMode="numeric" aria-label="업체 사업자번호" /></Field>
          <Field label="연락처"><TextInput value={supplier.phone} onChange={(e) => setSupplier({ ...supplier, phone: e.target.value })} inputMode="tel" aria-label="업체 연락처" /></Field>
          <Field label="주소" className="col-span-2"><TextInput value={supplier.address} onChange={(e) => setSupplier({ ...supplier, address: e.target.value })} aria-label="업체 주소" /></Field>
          <Field label="입금 계좌" className="col-span-2"><TextInput value={supplier.account || ''} onChange={(e) => setSupplier({ ...supplier, account: e.target.value })} placeholder="예) 농협 123-4567-8901 (예금주)" aria-label="업체 계좌" /></Field>
        </div>
        {validateSupplier(supplier).map((w) => (
          <p key={w.field} className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium leading-5 text-amber-900" role="alert">{w.message}</p>
        ))}
      </div>

      </Fold>

      <Fold label="② 예비비·소개비" hint="손해 안 나게 잡는 비율">
      <div className="rounded-2xl border-2 border-blue-900/10 bg-white p-3.5">
        <p className="flex items-center gap-1.5 text-base font-bold text-ink">🛡️ 손해 안 나게 잡기</p>
        <p className="mt-1 text-xs leading-5 text-ink-3">
          원가에 예비비를 더해 <b className="text-ink-2">싸게 써서 손해 보는 일</b>을 막습니다. 6%면 300만원 현장에 18만원을 미리 얹는 셈입니다. 바꾸면 <b className="text-ink-2">앞으로 만드는 현장</b>부터 적용됩니다.
        </p>
        <div className="mt-2">
          <Segmented
            options={BUFFER_OPTIONS.map((v) => ({ value: v, label: v === 0 ? '끔 (0%)' : `${v}%` }))}
            value={getRate(rates, ['buffer'], 6)}
            onChange={(v) => setRates((prev) => setRate(prev, ['buffer'], v))}
          />
        </div>
      </div>

      <Field label="인력 소개비(알선료) %" hint="건설 일용은 구인자 부담 10%가 상한입니다. 새 현장에 적용됩니다.">
        <TextInput
          inputMode="decimal"
          value={agencyFeeRate}
          onChange={(e) => setAgencyFeeRate(e.target.value)}
          aria-label="인력 소개비"
        />
      </Field>
      {Number(agencyFeeRate) > 10 ? (
        <p className="text-xs font-semibold text-rose-600">10%를 넘기면 직업안정법 위반 소지가 있습니다.</p>
      ) : null}

      </Fold>

      <Fold label="③ 우리 단가" hint="기공·조공 일당, 폐기물, 공과잡비를 직접 넣으세요">
      {/* 우리 집 기본 단가표 */}
      <div className="rounded-2xl bg-slate-50 p-3.5">
        
        {(() => {
          const guide = rateGuideStatus(rates, state.settings.ratesConfirmed, state.settings.rateGuideDismissedUntil);
          // 예시 4종 미리보기 (라운드96) — 바꾼 단가가 실제로 움직이는 예시만
          // 전→후로 보여 준다. 벽지·싱크대·도기는 철거 예시에 안 나타난다.
          const sampleOf = (sc, r) => Math.round(computeEstimate({
            calibrationVersion: 3, trade: sc.trade, sizeValue: '24', sizeUnit: '평',
            notes: sc.notes, unitPriceSnapshot: r, survey: { protectLevel: true },
          }).clientPrice);
          const samples = RATE_SAMPLE_CASES.map((sc) => ({
            ...sc,
            before: snapshotRef.current ? sampleOf(sc, snapshotRef.current.rates) : null,
            after: sampleOf(sc, normalizeRates(rates)),
          }));
          const changedSamples = samples.filter((x) => x.before !== null && x.before !== x.after);
          const preview = changedSamples.length ? (
            <div className="mt-2 rounded-xl bg-white px-3 py-2">
              {changedSamples.map((x) => (
                <p key={x.key} className="text-base font-medium leading-7 text-ink">
                  {x.label} {x.before.toLocaleString('ko-KR')}만원 → {x.after.toLocaleString('ko-KR')}만원
                  ({x.after > x.before ? '+' : ''}{(x.after - x.before).toLocaleString('ko-KR')}만원)
                </p>
              ))}
              <p className="text-sm font-medium leading-6 text-ink-2">아래 저장하기를 누르면, 아래 스위치가 켜져 있을 때 정산 안 끝난 현장 전부에 반영돼요. 저장 전에는 실제 현장 금액이 바뀌지 않습니다.</p>
            </div>
          ) : (
            <p className="mt-2 rounded-xl bg-white px-3 py-2 text-base font-medium leading-7 text-ink">
              {samples[0].label}은 지금 단가로 약 {samples[0].after.toLocaleString('ko-KR')}만원이에요. 단가를 바꾸면 해당 예시 금액이 바로 바뀌어 보여요 — 저장하기 전에는 실제 현장 금액이 바뀌지 않습니다.
            </p>
          );
          if (!guide.show) {
            // 확인 상태는 안내를 닫았어도 항상 보이게 (라운드89) — 끝난 건 끝났다고
            return (
              <div className="mb-3 rounded-2xl bg-emerald-50 px-4 py-3 ring-1 ring-emerald-200">
                <p className="text-base font-medium leading-7 text-emerald-900">
                  우리 집 단가 확인 {guide.doneCount}/{guide.total}개 끝났어요
                  {(() => {
                    const parts = [
                      guide.changedCount ? `직접 넣음 ${guide.changedCount}개` : '',
                      guide.confirmedDefaultCount ? `기본값 확인 ${guide.confirmedDefaultCount}개` : '',
                      guide.pending.length ? `아직 ${guide.pending.length}개는 기본값` : '',
                    ].filter(Boolean);
                    return parts.length ? ` (${parts.join(' · ')})` : '';
                  })()}
                  {' — 아래 칸에서 언제든 바꿀 수 있어요.'}
                </p>
                {preview}
              </div>
            );
          }
          // 빠른 입력 행 (라운드96) — 단가표를 뒤지지 않고 여기서 바로 넣는다.
          // 행 목록은 열 때 고정이라 값을 바꾸는 순간 행이 사라지지 않는다.
          const quickRows = rateQuickKeysRef.current
            .map((k) => guide.rows.find((r) => r.key === k))
            .filter(Boolean);
          const { first: quickFirst, rest: quickRest } = splitRateGuidePending(quickRows);
          const quickRow = (r) => (
            <div key={r.key} className="rounded-xl bg-white px-3 py-2.5 ring-1 ring-amber-200">
              <div className="flex items-center justify-between gap-2">
                <p className="text-base font-medium leading-6 text-ink">{r.label}</p>
                {r.done ? (
                  <span className="shrink-0 text-sm font-medium text-emerald-700">{r.changed ? '넣었어요' : '기본값 확인했어요'}</span>
                ) : null}
              </div>
              <p className="text-sm font-medium leading-5 text-ink-3">{r.why} · 지금 기본 {r.defaultValue}{r.unit.replace('만원', '만')}</p>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  value={rateRaw(rates, r.path)}
                  onChange={(e) => setRates((prev) => setRate(prev, r.path, e.target.value.replace(/[^\d.]/g, '')))}
                  onBlur={(e) => {
                    if (String(e.target.value).trim() === '') {
                      setRates((prev) => setRate(prev, r.path, r.defaultValue));
                    }
                  }}
                  aria-label={`${r.label} 빠른 입력`}
                  className="num min-h-12 w-28 rounded-xl bg-slate-50 px-3 text-xl font-medium text-ink outline-none ring-1 ring-slate-200 focus:ring-2 focus:ring-brand"
                />
                <span className="text-base font-medium text-ink-2">{r.unit}</span>
                {!r.done ? (
                  <button type="button" className="ml-auto min-h-12 rounded-xl bg-slate-100 px-3 text-sm font-medium text-ink"
                    onClick={() => {
                      setState((prev) => ({ ...prev, settings: { ...prev.settings, ratesConfirmed: confirmRateDefaults(prev.settings.ratesConfirmed, [r]) } }));
                      showToast(`${r.label}은 기본값이 맞는 것으로 적었습니다`);
                    }}>
                    기본값 맞아요
                  </button>
                ) : null}
              </div>
            </div>
          );
          return (
            <div className="mb-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
              <p className="text-lg font-medium leading-7 text-ink">우리 집 단가, 아직 안 넣은 게 {guide.pending.length}개예요</p>
              <p className="mt-1 text-base font-medium leading-7 text-ink-2">
                안 넣어도 앱은 됩니다. 다만 기본값으로 계산돼서 실제와 다를 수 있어요. 먼저 자주 쓰는 {quickFirst.length}개만 넣으셔도 되고, 기본값이 맞으면 그대로 두셔도 됩니다.
              </p>
              <div className="mt-2 space-y-2">{quickFirst.map(quickRow)}</div>
              {quickRest.length ? (
                <div className="mt-2">
                  <Details label={`나머지 ${quickRest.length}개는 나중에 해도 돼요 (벽지·싱크대·도기)`}>
                    <div className="space-y-2">{quickRest.map(quickRow)}</div>
                  </Details>
                </div>
              ) : null}
              {guide.doneCount ? (
                <p className="mt-2 text-base font-medium leading-7 text-ink-2">
                  이미 끝난 단가 {guide.doneCount}개{guide.changedCount ? ` (직접 넣음 ${guide.changedCount}개)` : ''}{guide.confirmedDefaultCount ? ` (기본값 확인 ${guide.confirmedDefaultCount}개)` : ''}는 그대로 두셔도 됩니다.
                </p>
              ) : null}
              {preview}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" className="min-h-14 rounded-2xl bg-slate-900 px-3 text-base font-medium text-white"
                  onClick={() => {
                    setState((prev) => ({ ...prev, settings: { ...prev.settings, ratesConfirmed: confirmRateDefaults(prev.settings.ratesConfirmed) } }));
                    showToast('기본값이 맞는 것으로 적었습니다 — 나중에 바꿔도 됩니다');
                  }}>
                  전부 기본값이 맞아요
                </button>
                <button type="button" className="min-h-14 rounded-2xl bg-white px-3 text-base font-medium text-ink ring-1 ring-slate-300"
                  onClick={() => {
                    setState((prev) => ({ ...prev, settings: { ...prev.settings, rateGuideDismissedUntil: Date.now() + RATE_GUIDE_SNOOZE_MS } }));
                    showToast('한 달 동안 이 안내를 안 보여드립니다');
                  }}>
                  나중에 할게요
                </button>
              </div>
            </div>
          );
        })()}
        <p className="mt-1 text-sm leading-6 text-ink-2">
          우리 집 실제 단가를 넣으세요. 아래 스위치가 켜져 있으면 저장할 때 <b>정산 안 끝난 이미 만든 현장 전부</b>(지금 보고 있는 현장 포함)의 금액·신호등이 새 단가로 다시 계산됩니다.
          이미 손님에게 보낸 견적서, 합의한 금액, 정산 끝난 현장은 어느 쪽이든 바뀌지 않습니다.
        </p>
        <div className="mt-2">
          <Toggle
            checked={applyToExisting}
            onChange={setApplyToExisting}
            label="이미 만든 현장에도 새 단가 적용"
            hint="켜면 정산 안 끝난 현장 전부에, 끄면 앞으로 새로 만드는 현장에만 적용됩니다."
          />
        </div>
        {diffRateFields(rates).length ? (
          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
            기본값과 다른 단가 {diffRateFields(rates).length}개: {diffRateFields(rates).slice(0, 4).map((f) => `${f.label} ${f.value}${f.unit.replace('만원', '만')}`).join(' · ')}
            {diffRateFields(rates).length > 4 ? ' 외' : ''}
          </p>
        ) : null}

        <div className="mt-2">
          <TextInput value={rateSearch} onChange={(e) => setRateSearch(e.target.value)} placeholder="단가 찾기 (예: 도배, 인건비)" aria-label="단가 찾기" />
        </div>
        <div className="mt-3 space-y-2">
          {RATE_FIELDS.map((group) => {
            const fields = rateSearch.trim() ? group.fields.filter((f) => f.label.includes(rateSearch.trim()) || group.group.includes(rateSearch.trim())) : group.fields;
            if (!fields.length) return null;
            const Icon = GROUP_ICON[group.group] || HardHat;
            return (
              <Details key={group.group} label={group.group} defaultOpen={!!rateSearch.trim() || !!group.core}>
                {group.hint ? (
                  <p className="mb-2 text-xs font-medium leading-5 text-ink-3">{group.hint}</p>
                ) : null}
                {group.core && protectRateWarning(getRate(rates, ['site', 'protect'], 8)) ? (
                  <p className="mb-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium leading-5 text-amber-900 ring-1 ring-amber-200">
                    {protectRateWarning(getRate(rates, ['site', 'protect'], 8))}
                  </p>
                ) : null}
                <div className="grid grid-cols-2 gap-1.5">
                  {fields.map((f) => (
                    <label key={f.path.join('.')} className="block rounded-xl bg-white px-2.5 py-2 ring-1 ring-slate-200/70">
                      <span className="mb-1 flex items-center gap-1 text-xs font-medium leading-5 text-ink-2">
                        {snapshotRef.current && String(rateRaw(rates, f.path)) !== String(rateRaw(snapshotRef.current.rates, f.path)) ? (
                          <span aria-label="바꾼 칸" className="h-2 w-2 shrink-0 rounded-full bg-brand" />
                        ) : null}
                        <span>{f.label}<span className="ml-1 font-normal text-slate-500">{f.unit}</span></span>
                      </span>
                      <input
                        type="text"
                        step="0.5"
                        inputMode="decimal"
                        value={rateRaw(rates, f.path)}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/[^\d.]/g, ''); const dot = raw.indexOf('.'); const v = dot < 0 ? raw : raw.slice(0, dot + 1) + raw.slice(dot + 1).replace(/\./g, '');
                          setRates((prev) => setRate(prev, f.path, v));
                        }}
                        onBlur={(e) => {
                          // 다 지우고 다른 칸으로 넘어가면 기본 단가로 되돌린다 (0원 인건비 방지)
                          if (String(e.target.value).trim() === '') {
                            setRates((prev) => setRate(prev, f.path, getRate(DEFAULT_RATES, f.path, 0)));
                          }
                        }}
                        aria-label={f.label}
                        className={`num min-h-12 w-full border-0 bg-transparent p-0 font-bold text-ink outline-none focus:ring-0 ${group.core ? 'py-1 text-2xl' : 'text-base'}`}
                      />
                      {Number(rateRaw(rates, f.path)) !== getRate(DEFAULT_RATES, f.path, 0) ? (
                        <button
                          type="button"
                          className="mt-0.5 flex min-h-12 items-center text-left text-sm font-bold text-brand-strong"
                          onClick={() => setRates((prev) => setRate(prev, f.path, getRate(DEFAULT_RATES, f.path, 0)))}
                        >
                          기본 {getRate(DEFAULT_RATES, f.path, 0)}만과 다름 · 기본값으로
                        </button>
                      ) : null}
                      {Number(rateRaw(rates, f.path)) > rateCap(f.path) ? (
                        <span className="mt-0.5 block text-xs font-medium leading-4 text-rose-700">
                          만원 단위예요 — 이 값은 너무 커서 저장하면 기본 {getRate(DEFAULT_RATES, f.path, 0)}만으로 돌아갑니다. (예: 25만원이면 25)
                        </span>
                      ) : null}
                      {String(f.unit).includes('㎡') ? (
                        <span className="mt-0.5 block text-xs font-semibold leading-3 text-brand-strong/80">
                          (평당 약 {perPyeong(getRate(rates, f.path))}만)
                        </span>
                      ) : null}
                    </label>
                  ))}
                </div>
              </Details>
            );
          })}
        </div>

        <SmallButton
          className="mt-3 w-full"
          onClick={() => {
            setRates(cloneRates(DEFAULT_RATES));
            showToast('단가표를 기본값으로 되돌렸습니다');
          }}
        >
          단가표 기본값으로
        </SmallButton>
      </div>

      </Fold>

      <Fold label="④ 아들이 해주는 설정" hint="AI 연결·장부 저장·가족 폰 링크 — 부모님은 안 만지셔도 됩니다">
        <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2.5 text-sm font-semibold leading-6 text-amber-900">
          이 안은 아들이 설정하는 곳입니다. 잘못 눌러도 저장하기 전에는 바뀌지 않습니다.
        </p>
      {/* 🤖 AI 정밀 분석 (Gemini) */}
      <div className="rounded-2xl border-2 border-brand/30 bg-brand-soft/60 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-base font-bold text-ink">AI 분석 연결 (Gemini 키)</p>
            <p className="mt-0.5 text-xs font-medium leading-4 text-ink-3">
              사진과 글을 함께 읽어 공사 종류·자재·인력을 뽑습니다. 비워두셔도 앱은 됩니다 — 이 칸은 아들이 설정합니다.
            </p>
          </div>
          <span className={cx('shrink-0 rounded-lg px-1.5 py-0.5 text-xs font-medium', apiKey.trim() ? 'bg-brand text-white' : 'bg-white text-ink-3')}>
            {apiKey.trim() ? '켜짐' : '꺼짐'}
          </span>
        </div>
        <div className="mt-2">
          <Field label="Gemini API 키">
            <TextInput
              type="password"
              value={apiKey}
              onChange={(e) => {
                setApiKey(e.target.value);
                setAiTest(null);
              }}
              placeholder="비워두셔도 됩니다 (아들이 넣는 칸)"
              autoComplete="off"
              aria-label="Gemini API 키"
            />
          </Field>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <SmallButton variant="white" onClick={runAiTest} disabled={!apiKey.trim() || aiTest === 'busy'} className="shrink-0">
            {aiTest === 'busy' ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {aiTest === 'busy' ? '확인 중…' : '연결 테스트'}
          </SmallButton>
          <a
            href={GEMINI_KEY_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-12 items-center gap-1 rounded-xl bg-white px-3 text-xs font-semibold text-brand-strong ring-1 ring-brand/30"
          >
            키 받는 곳 <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
        {aiTest && aiTest !== 'busy' ? (
          <div className="mt-1.5">
            <p className={cx('text-2xs font-semibold', aiTest.ok ? 'text-emerald-700' : 'text-rose-700')}>
              {aiTest.ok ? '' : ''}
              {aiTest.msg}
            </p>
            {!aiTest.ok && aiTest.hint ? <p className="mt-0.5 text-2xs font-semibold leading-4 text-rose-700/80">{aiTest.hint}</p> : null}
            {aiTest.detail ? <p className="mt-0.5 text-xs font-medium leading-5 text-ink-3">{aiTest.detail}</p> : null}
          </div>
        ) : null}
        <p className="mt-1.5 text-xs font-medium leading-5 text-ink-3">
          키는 이 폰에만 저장됩니다.
        </p>

        {/* 부모님 폰에 설정 통째로 보내기 — 키를 부모님이 직접 칠 필요 없게 */}
        <div className="mt-2 rounded-xl bg-white/85 p-2.5 ring-1 ring-brand/25">
          <p className="text-2xs font-semibold text-ink-2">부모님·가족 폰에 그대로 켜기</p>
          <p className="mt-0.5 text-xs font-medium leading-5 text-ink-3">
            업체 정보·단가표만 링크 하나에 담습니다. AI 키·계좌는 링크에 넣지 않으니, 그 폰 설정에서 직접 넣어 주세요. 링크를 열고 가족 비밀번호를 누르면 자동으로 적용됩니다. 링크는 가족에게만 보내세요.
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <SmallButton variant="white" onClick={() => setExportAsk(true)}>장부 파일로 저장하기</SmallButton>
            <label className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold">
              저장한 장부 불러오기
              <input type="file" accept="application/json" className="hidden" onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                // 라운드792: 지나치게 큰 파일은 읽기 전에 거른다 (메모리 보호).
                if (file.size > 64 * 1024 * 1024) { showToast?.('파일이 너무 큽니다 — 장부 백업 파일이 맞는지 확인하세요'); return; }
                file.text().then((txt) => {
                  try {
                    const imported = parseBackupText(txt);
                    if (!imported) throw new Error('형식 오류');
                    const { parsed, rawCases } = imported;
                    const cleanCases = dedupeCaseIds(rawCases.map((x) => sanitizeStoredCase(x, state.settings.rates)).filter(Boolean));
                    // 라운드792: 현장 0건이어도 삭제 기록이 있으면 합칠 것이 있다.
                    const hasDeleted = Array.isArray(parsed.deletedCases)
                      ? parsed.deletedCases.length > 0
                      : !!(parsed.deletedCases && typeof parsed.deletedCases === 'object'
                        && Object.keys(parsed.deletedCases).length > 0);
                    if (!cleanCases.length && !hasDeleted) throw new Error('현장 없음');
                    setPendingImport({ cleanCases, parsed, fileName: file.name });
                  } catch { showToast?.('파일을 읽지 못했습니다 — 파일이 맞는지 확인하세요'); }
                }).catch(() => showToast?.('파일을 읽지 못했습니다 — 파일이 맞는지 확인하세요'));
              }} />
            </label>
          </div>
          <SmallButton variant="white" className="mt-1.5 w-full" onClick={copyShareLink} aria-label="가족 폰에 보낼 링크 복사">
            <Copy className="h-4 w-4" /> 가족 폰에 보낼 링크 복사
          </SmallButton>
          <div className="mt-2 rounded-xl bg-amber-50 p-2.5 ring-1 ring-amber-200">
            <p className="text-2xs font-semibold text-amber-900">부모님 폰으로 AI 키 보내기</p>
            <p className="mt-0.5 text-xs font-medium leading-5 text-amber-900/80">
              링크를 카톡으로 보내거나 QR을 보여 주세요. 부모님은 링크를 누르고 큰 버튼 한 번만 누르면 됩니다.
              링크는 10분만 쓸 수 있어요. 가족에게만 보내세요.
            </p>
            {!keyLink ? (
              <SmallButton variant="white" className="mt-1.5 w-full" onClick={makeKeyLink} disabled={!apiKey.trim()}>
                부모님 폰으로 보내기 (링크·QR 만들기)
              </SmallButton>
            ) : (
              <>
                {keyQr ? (
                  <div className="mx-auto mt-2 w-44 rounded-xl bg-white p-2" role="img" aria-label="AI 키 QR 코드">
                    <svg viewBox={`0 0 ${keyQr.size} ${keyQr.size}`} className="block h-auto w-full" aria-hidden>
                      <rect width="100%" height="100%" fill="white" />
                      <path d={keyQr.d} fill="black" />
                    </svg>
                  </div>
                ) : null}
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <SmallButton variant="white" onClick={async () => {
                    if (navigator.share) {
                      try { await navigator.share({ title: 'AI 현장 매니저', text: '이 링크를 누르고 큰 버튼을 한 번만 눌러 주세요 (10분 안에)', url: keyLink }); } catch (e) { /* 취소 */ }
                    } else {
                      copyText(keyLink, showToast, '키 링크를 복사했습니다 — 카톡으로 보내 주세요 (10분 안에 열어야 해요)');
                    }
                  }}>카톡으로 보내기</SmallButton>
                  <SmallButton variant="white" onClick={() => copyText(keyLink, showToast, '키 링크를 복사했습니다 (10분 안에 열어야 해요)')}>
                    <Copy className="h-4 w-4" /> 링크 복사
                  </SmallButton>
                </div>
                <SmallButton variant="white" className="mt-1.5 w-full" onClick={() => setKeyLink('')}>링크 지우기</SmallButton>
              </>
            )}
          </div>
        </div>
      </div>


        <SmallButton variant="white" className="mt-3 w-full" onClick={() => onLock?.()}>
          앱 잠그기 (비밀번호 화면으로)
        </SmallButton>
        <div className="mt-6 border-t border-rose-100 pt-4">
      <div className={cx('rounded-2xl border border-slate-200 p-4')}>
        <p className="text-base font-bold text-slate-800">예시 데이터로 되돌리기</p>
        <p className="mt-1 text-sm leading-6 text-slate-600">지금 장부를 지우고 처음 예시 6건으로 돌아갑니다. 되돌릴 수 없습니다.</p>
        <button
          type="button"
          onClick={() => setResetAsk(true)}
          className="mt-3 min-h-12 w-full rounded-xl border border-rose-200 bg-rose-50 text-base font-bold text-rose-700"
        >
          초기화하기
        </button>
      </div>

        </div>
      </Fold>

      <ConfirmSheet
        open={exportAsk}
        title="장부를 파일로 저장할까요?"
        body={BACKUP_PLAINTEXT_WARNING}
        confirmLabel="알겠어요, 파일로 저장"
        onClose={() => setExportAsk(false)}
        onConfirm={() => {
          const safe = buildBackup(state, supplier);
          const blob = new Blob([JSON.stringify(safe, null, 2)], { type: 'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `현장장부-백업-${kstToday()}.json`;
          a.click();
          URL.revokeObjectURL(a.href);
          setExportAsk(false);
          showToast?.('장부를 파일로 저장했습니다 — 다른 사람에게 보내지 마세요');
        }}
      />
      {pendingImport ? (
        <div className="mt-4 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-300" role="alert">
          <p className="text-lg font-medium text-ink">다른 폰 장부와 합칠까요?</p>
          <p className="mt-1 text-base font-medium leading-7 text-ink-2">
            파일({pendingImport.fileName})에 현장 {pendingImport.cleanCases.length}건이 있어요. 합치기 전에 지금 장부를 파일로 먼저 저장합니다. 단가표·설정은 이 폰 것을 그대로 둡니다.
          </p>
          <MergePanel
            currentCases={state.cases}
            incomingCases={pendingImport.cleanCases}
            incomingLabel="파일"
            deletedHere={state.deletedCases || []}
            deletedThere={pendingImport.parsed.deletedCases || []}
            onCancel={() => setPendingImport(null)}
            onApply={(mergedCases) => {
              const { parsed } = pendingImport;
              downloadPreImportBackup();
              // 합치기에서는 이 폰 업체 정보를 파일 것으로 덮지 않는다 (비어 있을 때만 채움)
              if (!getSupplier().name) {
                const restoredSupplier = supplierFromBackup(parsed, getSupplier());
                if (restoredSupplier) { saveSupplier(restoredSupplier); setSupplier(restoredSupplier); }
              }
              const alive = new Set(mergedCases.map((c) => c.id));
              setState((prev) => ({
                ...prev,
                cases: mergedCases,
                deletedCases: mergeDeletedCases(prev.deletedCases, parsed.deletedCases, alive),
              }));
              setPendingImport(null);
              showToast?.('두 폰 장부를 합쳤습니다');
            }}
          />
          <button type="button" className="mt-3 min-h-12 w-full rounded-2xl bg-white px-3 text-sm font-medium text-rose-700 ring-1 ring-rose-200"
            onClick={() => {
              const { cleanCases, parsed } = pendingImport;
              downloadPreImportBackup();
              const restoredSupplier = supplierFromBackup(parsed, getSupplier());
              if (restoredSupplier) { saveSupplier(restoredSupplier); setSupplier(restoredSupplier); }
              // 라운드802: 통째 교체에서도 이 폰 삭제 기록은 남긴다 — 안 그러면
              // 지웠던 현장이 다음 병합에서 되살아난다 (현장 자체는 파일 것으로 교체).
              setState((prev) => ({ ...prev, cases: cleanCases, deletedCases: mergeDeletedCases(prev.deletedCases, parsed.deletedCases, new Set(cleanCases.map((c) => c.id))), settings: sanitizeImportedSettings(parsed.settings, prev.settings) }));
              setPendingImport(null);
              showToast?.('파일 내용으로 장부를 바꿨습니다');
            }}>
            합치지 않고 파일 내용으로 통째로 바꾸기 (이 폰에만 있는 현장은 사라져요)
          </button>
        </div>
      ) : null}
      <ConfirmSheet
        open={resetAsk}
        danger
        title="장부를 모두 지울까요?"
        body="지금 장부를 지우고 처음 예시 6건으로 돌아갑니다. 되돌릴 수 없습니다."
        confirmLabel="모두 지우고 예시로 돌아가기"
        onClose={() => setResetAsk(false)}
        onConfirm={() => {
          const fresh = resetState();
          setState(fresh);
          setRates(mergeRates(DEFAULT_RATES, fresh.settings.rates));
          setResetAsk(false);
          showToast('예시 데이터로 되돌렸습니다');
          onClose();
        }}
      />

      <p className="text-center text-sm text-slate-500">AI 현장 매니저 · 경북 철거·인테리어 장부</p>
    </Modal>
  );
}
