import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, HardHat, Settings } from 'lucide-react';
import HomeScreen from './components/HomeScreen.jsx';
// 현장 화면(탭·유사사례 풀·문서)은 홈에서 현장을 열 때만 불러온다 — 초기 청크 축소 (라운드20)
const Workspace = lazy(() => import('./components/Workspace.jsx'));
import LockScreen from './components/LockScreen.jsx';
import MergePanel from './components/MergePanel.jsx';
// 설정·새 현장 모달은 열 때만 불러온다 — 분류 엔진·OCR·AI 키 화면이 초기 청크에
// 들어가지 않게 한다 (라운드21)
const SettingsModal = lazy(() => import('./components/SettingsModal.jsx'));
const NewCaseModal = lazy(() => import('./components/NewCaseModal.jsx'));
const BidsScreen = lazy(() => import('./components/BidsScreen.jsx'));
import { isUnlocked, setUnlocked } from './lib/auth.js';
import { applyBigText, getBigText, setBigText } from './lib/bigText.js';
import { Toast, cx } from './components/ui.jsx';
import { loadState, saveState, saveStateDetailed, newCase, composeCase, mergeCasePatch, duplicateCase, sanitizeStoredCase, dedupeCaseIds } from './lib/storage.js';
import { adoptExternalSettings, detectExternalChange, storageUsage } from './lib/storageSync.js';
import { mergeDeletedCases } from './lib/backup.js';
import { STORAGE_KEY } from './lib/constants.js';
import { setGeminiKey } from './lib/geminiKey.js';
import { DEFAULT_RATES, mergeRates } from './lib/rates.js';
import { getSupplier, saveSupplier } from './lib/supplier.js';
import { clearShareHash, decodeShare, normalizeAgencyFeeRate, readShareHash, readStashedShare, stashShare } from './lib/share.js';
import { decodeKeyLink, readKeyHash } from './lib/keyShare.js';
import { navSnapshot, parseNavSnapshot } from './lib/navHistory.js';
import { toastDurationMs } from './lib/toastTone.js';
import { kstToday, kstSavedLabel } from './lib/date.js'; // 라운드254

export default function App() {
  const [state, setState] = useState(() => loadState());
  const stateRef = useRef(state);
  stateRef.current = state;
  const [unlocked, setUnlockedState] = useState(() => isUnlocked());
  const [screen, setScreen] = useState('home');
  const [activeId, setActiveId] = useState(() => state.cases[0]?.id || '');
  const [tab, setTab] = useState(1);
  const [toastMsg, setToastMsg] = useState('');
  const [toastAction, setToastAction] = useState(null); // 라운드252 삭제 되돌리기
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [bigText, setBigTextState] = useState(() => getBigText());
  useEffect(() => { applyBigText(bigText); }, [bigText]);
  // 폰 뒤로가기 — 화면·단계·모달을 히스토리에 쌓아 앱 밖으로 나가지 않게 (라운드82)
  const navRestoreRef = useRef(false);
  const navReadyRef = useRef(false);
  useEffect(() => {
    const onPop = (e) => {
      const snap = parseNavSnapshot(e.state);
      navRestoreRef.current = true;
      if (snap) {
        if (snap.activeId) setActiveId(snap.activeId);
        setTab(snap.tab);
        setScreen(snap.screen);
        setSettingsOpen(snap.settingsOpen);
        setNewCaseOpen(snap.newCaseOpen);
      } else {
        setSettingsOpen(false);
        setNewCaseOpen(false);
        setScreen('home');
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const [newCaseOpen, setNewCaseOpen] = useState(false);
  useEffect(() => {
    if (!unlocked) return;
    const snap = navSnapshot({ screen, tab, activeId, settingsOpen, newCaseOpen });
    const url = `${window.location.pathname}${window.location.search}`;
    if (!navReadyRef.current) {
      navReadyRef.current = true;
      window.history.replaceState(snap, '', url);
      return;
    }
    if (navRestoreRef.current) { navRestoreRef.current = false; return; }
    const cur = parseNavSnapshot(window.history.state);
    if (cur && JSON.stringify(cur) === JSON.stringify(snap)) return;
    window.history.pushState(snap, '', url);
  }, [unlocked, screen, tab, activeId, settingsOpen, newCaseOpen]);
  const [savedAt, setSavedAt] = useState('');
  // 오프라인 안내 (라운드87) — 지하·시골 현장에서 인터넷이 끊겨도 장부·견적은
  // 이 폰에서 계속 된다는 것을 먼저 알린다. AI 사진·공고만 안 된다.
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  const [externalState, setExternalState] = useState(null); // 다른 화면이 바꾼 장부 (충돌 후보)
  const externalStateRef = useRef(null);
  externalStateRef.current = externalState;
  const externalBaselineSettingsRef = useRef(null); // 라운드802 충돌 시점 이 화면 설정
  const [saveFailed, setSaveFailed] = useState(false);
  const strippedKeysRef = useRef(new Set()); // 라운드146: 이미 알린 사진 비움 키
  // 부모님·가족 폰에 보낸 #share= 링크 — 잠금을 풀 때 자동 적용한다
  const [pendingShare, setPendingShare] = useState(() => readShareHash() || readStashedShare());
  // 부모님 폰으로 보낸 AI 키 링크(#key=) — 열자마자 해시를 지우고 확인 화면만 띄운다
  const [pendingKey, setPendingKey] = useState(() => {
    const code = readKeyHash();
    return code ? decodeKeyLink(code) : null;
  });
  useEffect(() => {
    if (readKeyHash()) clearShareHash();
  }, []);
  // 라운드204: 공고 데이터(72KB)는 초기 번들에서 빼고 홈 건수만 늦게 불러온다.
  // 불러오기 전에는 null, 실패하면 'error' — '공고 없음'으로 거짓 표시하지 않는다(라운드222).
  const [bidInfo, setBidInfo] = useState(null);
  useEffect(() => {
    let alive = true;
    import('./lib/bids.js')
      .then((m) => { if (alive) setBidInfo(m.bidStats(m.BIDS)); })
      .catch(() => { if (alive) setBidInfo('error'); });
    return () => { alive = false; };
  }, []);

  // 주소창의 #share= 를 읽어 두고(아직 잠겨 있으면 풀릴 때까지 보관) 해시는 지운다
  useEffect(() => {
    const code = readShareHash();
    if (!code) return;
    stashShare(code);
    setPendingShare(code);
    clearShareHash();
  }, []);

  // 설정에 저장된 키를 이 기기의 AI 키 저장소로 한 번 옮긴다.
  useEffect(() => {
    if (state.settings?.apiKey) setGeminiKey(state.settings.apiKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // 라운드226: 충돌 후보가 떠 있는 동안 앱을 끄거나 다른 앱으로 넘어가면
    // 이 flush가 다른 화면 장부를 조용히 덮었다. 고르기 전에는 저장하지 않는다.
    const flush = () => { if (!externalStateRef.current) saveState(stateRef.current); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', flush);
    };
  }, []);

  // 다른 탭·화면이 장부를 바꾸면 조용히 덮지 않고 고르게 한다 (라운드68)
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      const external = detectExternalChange(e.newValue, stateRef.current);
      // 라운드792: 다른 화면 본도 불러오기 파일처럼 정화해서 합친다 —
      // 옛 버전·깨진 모양의 기록이 정화 없이 병합에 들어가던 경로 차단.
      if (external) {
        if (!externalStateRef.current) {
          externalBaselineSettingsRef.current = stateRef.current.settings;
        }
        setExternalState({
          ...external,
          cases: dedupeCaseIds((external.cases || [])
            .map((c) => sanitizeStoredCase(c, stateRef.current.settings?.rates)).filter(Boolean)),
        });
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      // 충돌 후보가 떠 있는 동안은 자동저장으로 다른 화면 내용을 덮지 않는다
      if (externalState) return;
      const result = saveStateDetailed(state);
      if (result.ok) {
        setSaveFailed(false);
        setSavedAt(kstSavedLabel());
        // 라운드146: 처음 비워질 때만 알리면, 나중에 새로 올린 사진이 비워져도
        // 조용히 사라진다. 새로 비워진 사진이 생길 때마다 다시 알린다.
        const freshStripped = (result.strippedKeys || []).filter((k) => !strippedKeysRef.current.has(k));
        (result.strippedKeys || []).forEach((k) => strippedKeysRef.current.add(k));
        if (freshStripped.length) {
          showToast('저장 공간이 부족해 오래된 현장 사진 본문을 비우고 저장했습니다 — 장부 숫자는 그대로입니다');
        }
        if (result.truncatedText) {
          showToast('저장 공간이 부족해 긴 메모 일부를 줄이고 저장했습니다 — 장부 숫자는 그대로입니다');
        }
      } else {
        // 저장이 막히면(iOS 사파리 사생활 보호·용량 초과) 조용히 넘기지 않고 알려 준다
        setSaveFailed(true);
        showToast('저장하지 못했습니다 — 아래 안내를 확인해 주세요');
      }
    }, 350);
    return () => clearTimeout(t);
  }, [state, externalState]);

  const showToast = useCallback((msg, action = null) => {
    setToastMsg(msg);
    setToastAction(action);
    window.clearTimeout(showToast._timer);
    // 되돌리기 버튼이 있는 안내는 누를 시간을 더 준다 (라운드252)
    const ms = action ? Math.max(toastDurationMs(msg), 10000) : toastDurationMs(msg);
    showToast._timer = window.setTimeout(() => { setToastMsg(''); setToastAction(null); }, ms); // 라운드212
  }, []);

  const activeCase = useMemo(
    () => state.cases.find((c) => c.id === activeId) || state.cases[0],
    [state.cases, activeId]
  );
  // 라운드146: 저장 실패 뒤에야 용량을 알리면 늦다 — 80% 넘으면 미리 알린다.
  const usage = useMemo(() => storageUsage(state), [state]);

  // 잠금 해제 순간, 가족이 보낸 설정 링크(업체 정보·단가표)를 이 기기에 반영한다.
  // 예전 링크에 API 키가 들어 있어도 적용하지 않는다 (링크 유출 시 키가 퍼지는 것을 막기 위해).
  useEffect(() => {
    if (!unlocked || !pendingShare) return;
    const data = decodeShare(pendingShare);
    stashShare('');
    setPendingShare('');
    if (!data) {
      showToast('가족 설정 링크를 읽지 못했습니다 — 링크를 다시 받아 주세요');
      return;
    }
    const s = data.s || {};
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...(s.region ? { region: s.region } : {}),
        ...(s.businessName ? { businessName: s.businessName } : {}),
        ...(s.agencyFeeRate !== undefined ? { agencyFeeRate: normalizeAgencyFeeRate(s.agencyFeeRate) } : {}),
        ...(s.rates ? { rates: mergeRates(DEFAULT_RATES, s.rates) } : {}),
      },
    }));
    if (s.supplier && s.supplier.name) {
      // 링크로 온 업체 정보에는 계좌·사업자번호가 없다 — 이 기기에 저장된 값은 지우지 않는다
      const { account: _a, bizNo: _b, ...safeSupplier } = s.supplier;
      saveSupplier({ ...getSupplier(), ...safeSupplier });
    }
    showToast('가족 설정이 적용되었습니다 (AI 키는 설정에서 직접 넣어 주세요)');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlocked, pendingShare]);

  const updateCase = useCallback((id, patch) => {
    setState((prev) => ({
      ...prev,
      cases: prev.cases.map((c) => {
        if (c.id !== id) return c;
        const next = mergeCasePatch(c, patch);
        // 라운드283: 같은 날 수정 순서가 목록에 반영되게 시각까지 기록
        return { ...next, updatedAt: new Date().toISOString() };
      }),
    }));
  }, []);

  const updateActive = useCallback((patch) => updateCase(activeId, patch), [activeId, updateCase]);

  const openNewCase = useCallback(() => setNewCaseOpen(true), []);

  const handleCreate = useCallback(
    (trade, patch = {}) => {
      // 카드 미리보기와 똑같은 함수로 만든다 (금액이 어긋나지 않게)
      const merged = composeCase({ trade, patch, settings: state.settings });
      setState((prev) => ({ ...prev, cases: [merged, ...prev.cases] }));
      setActiveId(merged.id);
      // 손님이 기다리는 건 견적 금액 — 만들자마자 2. 가견적으로 바로 넘어간다
      setTab(2);
      setScreen('case');
      showToast('현장을 만들었습니다 — 가견적부터 바로 보세요');
    },
    [state.settings, showToast]
  );

  const handleImportBid = useCallback(
    async (bid) => {
      const { bidToCase } = await import('./lib/bids.js');
      const patch = bidToCase(bid, state.settings.rates);
      const created = { ...newCase(patch.trade, state.settings.rates), ...patch, agencyFeeRate: state.settings.agencyFeeRate ?? 10 };
      setState((prev) => ({ ...prev, cases: [created, ...prev.cases] }));
      setActiveId(created.id);
      setTab(1);
      setScreen('case');
      showToast('공고를 장부로 가져왔습니다 — 신청 준비를 이어가세요');
    },
    [state.settings.rates, state.settings.agencyFeeRate, showToast]
  );

  const handleDelete = useCallback(
    (id) => {
      // 라운드252: 확인 창을 눌러도 다른 현장을 지웠으면 되돌릴 길이 없었다.
      // 지운 현장을 원래 자리에 되살리는 되돌리기 버튼을 토스트에 붙인다.
      const idx = state.cases.findIndex((c) => c.id === id);
      const removed = idx >= 0 ? state.cases[idx] : null;
      setState((prev) => ({
        ...prev,
        cases: prev.cases.filter((c) => c.id !== id),
        // 삭제 기록 — 다른 폰 백업을 합칠 때 지운 현장이 되살아나지 않게 (라운드76)
        deletedCases: [...(prev.deletedCases || []).filter((x) => x.id !== id), { id, at: kstToday() }].slice(-2000),
      }));
      if (id === activeId) {
        setScreen('home');
        window.scrollTo({ top: 0, behavior: 'auto' }); // 라운드246
        setActiveId(state.cases.find((c) => c.id !== id)?.id || '');
      }
      showToast('현장을 삭제했습니다', removed ? {
        label: '되돌리기',
        run: () => {
          setState((prev) => {
            if (prev.cases.some((c) => c.id === id)) return prev;
            const cases = [...prev.cases];
            cases.splice(Math.min(idx, cases.length), 0, removed);
            return { ...prev, cases, deletedCases: (prev.deletedCases || []).filter((x) => x.id !== id) };
          });
          showToast('삭제를 되돌렸습니다 — 현장이 그대로 있습니다');
        },
      } : null);
    },
    [activeId, state.cases, showToast]
  );

  const handleDuplicate = useCallback(
    (id) => {
      const src = state.cases.find((c) => c.id === id);
      const copy = duplicateCase(src);
      if (!copy) return;
      setState((prev) => ({ ...prev, cases: [copy, ...prev.cases] }));
      setActiveId(copy.id);
      setTab(1);
      setScreen('case');
      window.scrollTo({ top: 0 });
      showToast('현장을 복제했습니다 — 고객 정보·입금·사진은 비웠으니 새 손님 것으로 채우세요');
    },
    [state.cases, showToast]
  );

  // 라운드246: 화면을 바꿀 때 맨 위부터 보여 준다 — 깊은 단계에서 장부로
  // 돌아오면 목록 중간에 떨어져 부모님이 자리를 잃었다 (현장 열기는 이미 맨 위).
  const goScreen = useCallback((next) => {
    setScreen(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openCase = useCallback((id, tab = 1) => {
    setActiveId(id);
    setTab(tab);
    setScreen('case');
    window.scrollTo({ top: 0 });
  }, []);

  if (pendingKey) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-canvas px-5">
        <Toast message={toastMsg} actionLabel={toastAction?.label} onAction={toastAction?.run} />
        <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-sm">
          <p className="text-2xl font-black text-ink">AI 키를 이 폰에 저장할까요?</p>
          <p className="mt-3 text-base font-medium leading-7 text-ink-2">
            {pendingKey.key
              ? '아들이 보낸 링크예요. 아래 큰 버튼을 한 번만 누르면 끝납니다.'
              : '이 링크는 시간이 지나 쓸 수 없어요. 아들에게 새 링크를 다시 받아 주세요.'}
          </p>
          {pendingKey.key ? (
            <button
              type="button"
              className="mt-6 min-h-16 w-full rounded-2xl bg-brand text-xl font-black text-white active:opacity-80"
              onClick={() => {
                setGeminiKey(pendingKey.key);
                setState((prev) => ({ ...prev, settings: { ...prev.settings, apiKey: pendingKey.key, useAi: true } }));
                setPendingKey(null);
                showToast('AI 키를 이 폰에 저장했습니다');
              }}
            >
              저장하기
            </button>
          ) : null}
          <button
            type="button"
            className="mt-3 min-h-14 w-full rounded-2xl bg-slate-100 text-lg font-bold text-ink-2 active:bg-slate-200"
            onClick={() => setPendingKey(null)}
          >
            {pendingKey.key ? '아니요, 안 할래요' : '닫기'}
          </button>
        </div>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <>
        <LockScreen
          onUnlock={() => {
            setUnlocked(true);
            setUnlockedState(true);
          }}
        />
        {/* AI 키 저장 안내가 잠금 화면 뒤로 사라지지 않게 (라운드87) */}
        <Toast message={toastMsg} actionLabel={toastAction?.label} onAction={toastAction?.run} />
      </>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-canvas">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/90 backdrop-blur no-print">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-1">
          {screen === 'case' || screen === 'bids' ? (
            <button
              type="button"
              onClick={() => goScreen('home')}
              aria-label="장부로 돌아가기"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-ink-2 active:bg-slate-200"
            >
              <ArrowLeft className="h-5 w-5" strokeWidth={2.4} />
            </button>
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white shadow-brand">
              <HardHat className="h-5 w-5" strokeWidth={2.2} />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[0.9375rem] font-bold tracking-tight text-ink">
              {screen === 'case' ? activeCase?.title || '현장' : screen === 'bids' ? '관공서 일감' : 'AI 현장 매니저'}
            </h1>
            {(
            <div className="mt-0.5 flex items-center gap-1 text-xs font-medium text-ink-3">

      {screen === 'bids' ? (
                <span className="truncate">안동·경북 실제 공고 · 수집일 기준</span>
              ) : (
                <>
                  <span
                    aria-hidden
                    className={cx('h-1.5 w-1.5 shrink-0 rounded-full', savedAt ? 'bg-emerald-500' : 'bg-slate-300')}
                  />
                  <span className="truncate">{savedAt ? `저장됨 ${savedAt}` : '경북 철거·인테리어 장부'}</span>
                </>
              )}
            </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !bigText;
              setBigText(next);
              setBigTextState(next);
              showToast(next ? '글자를 크게 바꿨습니다' : '글자를 보통으로 바꿨습니다');
            }}
            aria-pressed={bigText}
            aria-label="글자 크게 보기"
            className={cx(
              'flex h-12 shrink-0 items-center justify-center rounded-xl px-3 text-sm font-bold active:bg-slate-200',
              bigText ? 'bg-ink text-white' : 'bg-slate-100 text-ink-2'
            )}
          >
            글자 크게
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="설정"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-ink-2 active:bg-slate-200"
          >
            <Settings className="h-[18px] w-[18px]" strokeWidth={2.2} />
          </button>
        </div>
      </header>

              {!online ? (
        <div className="mx-auto max-w-3xl px-4 pt-3 no-print">
          <p className="rounded-2xl bg-slate-900 px-4 py-3 text-base font-medium leading-6 text-white" role="status">
            인터넷이 끊겼어요 — 장부·견적·문서는 이 폰에서 계속 쓸 수 있어요. AI 사진 분석과 공고 새로고침만 안 됩니다.
          </p>
        </div>
      ) : null}
              {externalState || saveFailed || usage.nearLimit ? (
        <div className="mx-auto max-w-3xl px-4 pt-3 no-print">
          {externalState ? (
            <div className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-300" role="alert">
              <p className="text-lg font-medium leading-7 text-ink">다른 화면에서 장부가 바뀌었어요</p>
              <p className="mt-1 text-base font-medium leading-7 text-ink-2">
                자동으로 덮지 않았습니다. 현장별로 합칠 수 있어요. 합치기 전까지 이 화면 변경은 저장되지 않아요.
              </p>
              <MergePanel
                currentCases={state.cases}
                incomingCases={externalState.cases || []}
                incomingLabel="다른 화면"
                deletedHere={state.deletedCases || []}
                deletedThere={externalState.deletedCases || []}
                onCancel={() => showToast('아직 합치지 않았어요 — 위 안내에서 합쳐야 저장됩니다')}
                onApply={(mergedCases) => {
                  const alive = new Set(mergedCases.map((c) => c.id));
                  setState((prev) => ({
                    ...prev,
                    cases: mergedCases,
                    deletedCases: mergeDeletedCases(prev.deletedCases, externalState.deletedCases, alive),
                    // 라운드802: 다른 화면 설정 변경이 자동저장에 덮이지 않게,
                    // 이 화면 설정을 건드리지 않았으면 그쪽 설정을 채택한다.
                    settings: adoptExternalSettings(
                      externalState.settings, prev.settings,
                      externalBaselineSettingsRef.current) || prev.settings,
                  }));
                  setExternalState(null);
                  showToast('두 화면 장부를 합쳤습니다');
                }}
              />
            </div>
          ) : null}
          {!saveFailed && usage.nearLimit ? (
            <div className="mt-2 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-300" role="status">
              <p className="text-base font-medium leading-7 text-ink">이 폰 저장 공간이 거의 찼어요 (장부 크기 약 {usage.pct}%)</p>
              <p className="mt-1 text-sm font-medium leading-6 text-ink-2">
                사진이 더 쌓이면 오래된 현장 사진 본문이 비워질 수 있어요. 설정에서 장부 파일로 한 번 저장해 두면 안전합니다.
              </p>
              <button type="button" className="mt-3 min-h-12 w-full rounded-2xl bg-white px-3 text-base font-medium text-ink ring-1 ring-amber-300"
                onClick={() => setSettingsOpen(true)}>
                설정 열어 장부 파일로 저장하기
              </button>
            </div>
          ) : null}
          {saveFailed ? (
            <div className="mt-2 rounded-2xl bg-rose-50 p-4 ring-1 ring-rose-300" role="alert">
              <p className="text-lg font-medium leading-7 text-ink">이 폰에 저장하지 못했어요</p>
              <p className="mt-1 text-base font-medium leading-7 text-ink-2">
                저장 공간이 찼거나 브라우저가 저장을 막고 있어요 (지금 장부 크기 약 {storageUsage(state).pct}%).
                앱을 닫기 전에 설정에서 장부 파일로 저장해 두고, 오래된 현장 사진을 지워 주세요. 지금 화면 내용은 아직 남아 있어요.
              </p>
              <button type="button" className="mt-3 min-h-14 w-full rounded-2xl bg-slate-900 px-3 text-base font-medium text-white"
                onClick={() => setSettingsOpen(true)}>
                설정 열어 장부 파일로 저장하기
              </button>
            </div>
          ) : null}
        </div>
      ) : null}


      {screen === 'bids' ? (
        <Suspense fallback={<p className="px-4 py-10 text-center text-sm font-medium text-ink-3">불러오는 중…</p>}>
          <BidsScreen onImport={handleImportBid} />
        </Suspense>
      ) : screen === 'home' || !activeCase ? (
        <HomeScreen
          cases={state.cases}
          onOpen={openCase}
          onUpdate={updateCase}
          onNew={openNewCase}
          onDelete={handleDelete}
          onDuplicate={handleDuplicate}
          showToast={showToast}
          savedAt={savedAt}
          bids={bidInfo === 'error' ? { error: true } : bidInfo ? { open: bidInfo.open, soon: bidInfo.soon } : null}
          onOpenBids={() => goScreen('bids')}
          settings={state.settings}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      ) : (
        <Suspense fallback={<p className="px-4 py-10 text-center text-sm font-medium text-ink-3">현장 화면을 불러오는 중…</p>}>
        <Workspace
          key={activeCase.id}
          activeCase={activeCase}
          updateCase={updateActive}
          tab={tab}
          setTab={setTab}
          showToast={showToast}
          apiKey={state.settings.apiKey}
          completedCases={state.cases.filter((x) => x.stage === 'closed')}
          onOpenSettings={() => setSettingsOpen(true)}
          goHome={() => goScreen('home')}
          onMoveToArchive={(id) => {
            updateCase(id, { stage: 'closed', collection: 'settled' });
            showToast('정산 완료 — 보관함으로 옮겼습니다');
          }}
        />
        </Suspense>
      )}

      {newCaseOpen ? (
        <Suspense fallback={<p className="px-4 py-10 text-center text-sm font-medium text-ink-3">새 현장 화면을 불러오는 중…</p>}>
          <NewCaseModal open={newCaseOpen} onClose={() => setNewCaseOpen(false)} onCreate={handleCreate} settings={state.settings} />
        </Suspense>
      ) : null}
      {settingsOpen ? (
      <Suspense fallback={<p className="px-4 py-10 text-center text-sm font-medium text-ink-3">설정 화면을 불러오는 중…</p>}>
      <SettingsModal
        open={settingsOpen}
        bigText={bigText}
        onBigText={(v) => { setBigText(v); setBigTextState(v); }}
        onLock={() => { setSettingsOpen(false); setUnlocked(false); setUnlockedState(false); }}
        onClose={() => setSettingsOpen(false)}
        state={state}
        setState={setState}
        showToast={showToast}
      />
      </Suspense>
      ) : null}
      <Toast message={toastMsg} actionLabel={toastAction?.label} onAction={toastAction?.run} />
    </div>
  );
}
