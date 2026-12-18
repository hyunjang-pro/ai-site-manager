import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, ChevronDown, ChevronRight, Plus, Search, SlidersHorizontal, Wallet, X } from 'lucide-react';
import {
  COLLECTION_LABEL,
  COLLECTION_STAGES,
  REGIONS,
  STAGES,
  STAGE_LABEL,
  TRADES,
  TRADE_LIST,
} from '../lib/constants.js';
import { computeEstimate, sizeText } from '../lib/pricing.js';
import { IDENTIFY_AXES, actualsExportText, identifyAccuracy, needsActuals } from '../lib/actuals.js';
import { copyText } from '../lib/clipboard.js';
import { ensureStagePayment, parseManwonInput, setPaidTotal } from '../lib/payments.js';
import { kstToday } from '../lib/date.js';
import { rateGuideStatus } from '../lib/rateGuide.js';
import { caseActivityDate, caseMatchesQuery, caseMonthDate, monthlySummary, settlementReportText, sortHomeCases } from '../lib/homeList.js';
import { monthlyProfitSummary } from '../lib/opsRecords.js';
import { yearlyTaxText } from '../lib/taxYear.js';
import {
  BigButton,
  Card,
  ConfirmSheet,
  Details,
  Hero,
  Modal,
  Pill,
  RangeMeter,
  TradeIcon,
  cx,
  scrollBehavior,
} from './ui.jsx';

const STAGE_TONE = {
  prelim: 'info',
  survey: 'plain',
  working: 'ok',
  balance: 'warn',
  closed: 'lock',
};

const STAGE_DOT = {
  prelim: 'bg-brand',
  survey: 'bg-indigo-400',
  working: 'bg-emerald-500',
  balance: 'bg-amber-500',
  closed: 'bg-slate-300',
};

function monthKey(dateStr) {
  // 라운드268: YYYY-MM-DD를 기기 시간대로 읽으면 월 경계에서 지난달 묶음이 됐다
  const m = String(dateStr || '').match(/^(\d{4})-(\d{2})/);
  if (!m) return '날짜 없음';
  return `${Number(m[1])}년 ${Number(m[2])}월`;
}

export default function HomeScreen({ cases, onOpen, onUpdate, onNew, onDelete, onDuplicate, savedAt, showToast, bids = null, onOpenBids, settings, onOpenSettings }) {
  const [view, setView] = useState('active');
  const [stageFilter, setStageFilter] = useState(null);
  const [region, setRegion] = useState('전체');
  const [tradeF, setTradeF] = useState('전체');
  const [collection, setCollection] = useState('전체');
  const [query, setQuery] = useState('');
  const [pickFor, setPickFor] = useState(null);
  const [closedMonths, setClosedMonths] = useState({});
  const [showSearch, setShowSearch] = useState(false);
  // 필터 팝오버 (라운드219): details는 밖을 눌러도 안 닫혀 목록을 덮은 채 남았다.
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef(null);
  useEffect(() => {
    if (!filterOpen) return undefined;
    const onDown = (e) => { if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setFilterOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [filterOpen]);

  const withCalc = useMemo(() => cases.map((c) => ({ ...c, _calc: computeEstimate(c) })), [cases]);

  const counts = useMemo(() => {
    const out = { prelim: 0, survey: 0, working: 0, balance: 0, closed: 0 };
    withCalc.forEach((c) => {
      out[c.stage] = (out[c.stage] || 0) + 1;
    });
    return out;
  }, [withCalc]);

  const activeValue = useMemo(
    () =>
      withCalc
        .filter((c) => c.stage !== 'closed')
        .reduce((sum, c) => sum + (c._calc?.clientPrice || 0), 0),
    [withCalc]
  );

  // 실측 집계 (라운드32): 쌓인 완료 현장 기록을 홈에서 보고 복사해 꺼낼 수 있게 연결
  const actualsAcc = useMemo(() => identifyAccuracy(cases), [cases]);
  const needsActualsCase = useMemo(() => cases.find((c) => needsActuals(c)), [cases]);
  const receivable = useMemo(() => withCalc.filter((c) => ['balance', 'working'].includes(c.stage)).reduce((sum, c) => sum + Math.max(0, c._calc?.remaining || 0), 0), [withCalc]);
  const overlaps = useMemo(() => {
    const dated = withCalc.filter((c) => c.startDate && c.stage !== 'closed').map((c) => {
      const start = new Date(c.startDate).getTime();
      const days = Math.max(1, Number(c.workDays) || c._calc?.workDays || 1);
      return { title: c.title, trade: c.trade, start, end: start + days * 864e5 };
    });
    const out = [];
    for (let i = 0; i < dated.length; i++) for (let j = i + 1; j < dated.length; j++) {
      if (dated[i].start < dated[j].end && dated[j].start < dated[i].end) out.push([dated[i], dated[j]]);
    }
    return out;
  }, [withCalc]);

  // 라운드102: 최근 손본 순 + 전화 뒷자리·지역·공사 종류 검색
  const filtered = useMemo(() => sortHomeCases(withCalc
      .filter((c) => (view === 'active' ? c.stage !== 'closed' : c.stage === 'closed'))
      .filter((c) => (stageFilter ? c.stage === stageFilter : true))
      .filter((c) => (region === '전체' ? true : c.region === region))
      .filter((c) => (tradeF === '전체' ? true : c.trade === tradeF))
      .filter((c) => (collection === '전체' ? true : c.collection === collection))
      .filter((c) => caseMatchesQuery(c, query, TRADES[c.trade]?.label))),
  [withCalc, view, stageFilter, region, tradeF, collection, query]);
  // 다른 보관함에 있는 현장을 검색하면 '없음'으로 헤매지 않게 알려 준다
  const otherViewMatches = useMemo(() => (!query.trim() ? 0 : withCalc
    .filter((c) => (view === 'active' ? c.stage === 'closed' : c.stage !== 'closed'))
    .filter((c) => caseMatchesQuery(c, query, TRADES[c.trade]?.label)).length),
  [withCalc, view, query]);

  const groups = useMemo(() => {
    const map = {};
    filtered.forEach((c) => {
      const k = monthKey(caseMonthDate(c)); // 라운드160: 완료일·시작일 기준
      if (!map[k]) map[k] = [];
      map[k].push(c);
    });
    return Object.entries(map);
  }, [filtered]);

  const resetFilters = () => {
    setStageFilter(null);
    setRegion('전체');
    setTradeF('전체');
    setCollection('전체');
    setQuery('');
  };

  const activeFilterCount =
    (region !== '전체' ? 1 : 0) + (tradeF !== '전체' ? 1 : 0) + (collection !== '전체' ? 1 : 0);

  return (
    <main className="mx-auto max-w-3xl px-4 pb-44 pt-3">
      {/* 오늘 장부 — 진한 네이비 히어로 */}
      <Hero
        eyebrow={`${new Date().toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'short' })} · 진행 중 견적 합계`}
        value={Math.round(activeValue).toLocaleString('ko-KR')}
        unit="만원"
        sub={`진행 중 ${counts.prelim + counts.survey + counts.working + counts.balance}곳 · 정산 완료 ${counts.closed}곳`}
        className="mb-2"
      >
        <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-slate-50 p-1.5 ring-1 ring-slate-200/70">
          {STAGES.slice(0, 4).map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={stageFilter === s.id}
              onClick={() => {
                setView('active');
                setStageFilter(stageFilter === s.id ? null : s.id);
                window.scrollTo({ top: 240, behavior: scrollBehavior() }); // 라운드246 움직임 줄이기 존중
              }}
              className={cx(
                'rounded-xl px-1 py-1.5 text-center transition',
                stageFilter === s.id ? 'bg-brand-soft ring-1 ring-brand/30' : 'active:bg-slate-100'
              )}
            >
              <span className={cx('block text-xs font-medium', stageFilter === s.id ? 'text-brand-strong' : 'text-ink-3')}>{s.label}</span>
              <span className="num mt-0.5 block text-base font-bold leading-5 text-ink">
                {counts[s.id] || 0}
                <span className="ml-0.5 text-xs font-medium text-ink-3">건</span>
              </span>
            </button>
          ))}
        </div>
      </Hero>

      {(() => {
        // 가족 단가 미입력 안내 (라운드79) — 흐름을 막지 않는 한 줄, 눌러야 설정으로
        const guide = settings ? rateGuideStatus(settings.rates, settings.ratesConfirmed, settings.rateGuideDismissedUntil) : null;
        if (!guide?.show) return null;
        return (
          <button type="button" onClick={onOpenSettings}
            className="mb-2 flex min-h-14 w-full items-center justify-between gap-2 rounded-2xl bg-amber-50 px-4 py-2 text-left ring-1 ring-amber-200">
            <span className="text-base font-medium leading-6 text-amber-900">
              우리 집 단가 {guide.pending.length}개가 아직 기본값이에요 — 안 넣어도 되지만, 넣으면 견적이 더 맞아요
            </span>
            <span className="shrink-0 text-base font-medium text-amber-900">넣기 ›</span>
          </button>
        );
      })()}
      {receivable > 0 ? (
        <p className="mb-2 rounded-2xl bg-rose-50 px-4 py-2 text-sm font-bold leading-6 text-rose-800">
          아직 받을 돈 <b className="num text-lg">{Math.round(receivable).toLocaleString('ko-KR')}만원</b> — 잔금·시공 중 현장 합계입니다.
        </p>
      ) : null}
      {overlaps.length ? (
        <p className="mb-3 rounded-2xl bg-amber-50 px-4 py-3 text-[0.875rem] font-bold leading-6 text-amber-900">
          일정이 겹치는 현장이 있습니다: {overlaps.slice(0, 2).map(([a, b]) => `'${a.title}'와 '${b.title}'`).join(' · ')} — 같은 기공이 두 곳에 못 갑니다.
        </p>
      ) : null}

      {counts.closed > 0 || actualsAcc.usableCases > 0 ? (
        <div className="mb-2 rounded-2xl bg-white px-4 py-3 shadow-card ring-1 ring-slate-200/70">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-ink">끝난 현장 실측</p>
            <div className="flex shrink-0 gap-1.5">
              <button
                type="button"
                onClick={() => copyText(settlementReportText(withCalc, '정산 보고서'), showToast, '정산 보고서를 복사했습니다')}
                className="min-h-12 rounded-xl bg-slate-100 px-3 text-sm font-medium text-ink-2 active:bg-slate-200"
              >
                정산 보고서 복사
              </button>
              <button
                type="button"
                onClick={() => copyText(yearlyTaxText(withCalc, kstToday().slice(0, 4)), showToast, '올해 세금계산서 목록을 복사했습니다')}
                className="min-h-12 rounded-xl bg-slate-100 px-3 text-sm font-medium text-ink-2 active:bg-slate-200"
              >
                세무 자료 복사
              </button>
              <button
                type="button"
                onClick={() => copyText(actualsExportText(cases), showToast, '실측 기록을 복사했습니다')}
                className="min-h-12 rounded-xl bg-slate-100 px-3 text-sm font-medium text-ink-2 active:bg-slate-200"
              >
                실측 기록 복사
              </button>
              <button
                type="button"
                onClick={async () => {
                  // 동결셋 풀은 초기 화면에 싣지 않고 누를 때만 불러온다 (라운드69)
                  const [{ POOL_ROWS }, { FROZEN_VALIDATION_IDS }, { measureFrozen }, { buildMetricsReport }] = await Promise.all([
                    import('../lib/referencePool.js'),
                    import('../lib/frozenValidation.js'),
                    import('../lib/frozenMeasure.js'),
                    import('../lib/metricsReport.js'),
                  ]);
                  let funnelRows = [];
                  try { funnelRows = JSON.parse(localStorage.getItem('hyunjang-funnel-v1') || '[]'); } catch (e) { funnelRows = []; }
                  const report = buildMetricsReport({
                    frozen: measureFrozen(POOL_ROWS, FROZEN_VALIDATION_IDS),
                    cases,
                    funnelRows: Array.isArray(funnelRows) ? funnelRows : [],
                    at: kstToday(),
                  });
                  copyText(report, showToast, '지표 3층 보고를 복사했습니다 (내부 전용)');
                }}
                className="min-h-12 rounded-xl bg-slate-100 px-3 text-sm font-medium text-ink-2 active:bg-slate-200"
              >
                지표 보고 복사
              </button>
            </div>
          </div>
          <p className="mt-1 text-sm font-medium leading-6 text-ink-3">
            완료 현장 기록 {actualsAcc.completedUsableCases}건
            {actualsAcc.completedSettledDiff.medianPct !== null ? ` · 정산가는 보낸 금액보다 중앙값 ${actualsAcc.completedSettledDiff.medianPct > 0 ? '+' : ''}${actualsAcc.completedSettledDiff.medianPct}% (표본 ${actualsAcc.completedSettledDiff.n}건)` : ''}
            {actualsAcc.needsInput > 0 ? ` · 아직 안 적은 완료 현장 ${actualsAcc.needsInput}건` : ''}
            {!actualsAcc.sampleEnough ? ' · 표본 20건 미만이라 아직 정확도 판단 근거는 아닙니다' : ''}
          </p>
          <p className="mt-0.5 text-xs font-medium leading-5 text-ink-3">
            {IDENTIFY_AXES.map((a) => {
              const x = actualsAcc.axes[a.id];
              return `${a.label} ${x.n ? `${x.rate}% (${x.correct}/${x.n})` : '표본 없음'}`;
            }).join(' · ')}
          </p>
          {needsActualsCase ? (
            <button
              type="button"
              onClick={() => onOpen?.(needsActualsCase.id, 5)}
              className="mt-2 min-h-14 w-full rounded-xl bg-amber-50 px-3 text-base font-medium text-amber-900 ring-1 ring-amber-200 active:bg-amber-100"
            >
              '{needsActualsCase.title}' 실측 적기
            </button>
          ) : null}
        </div>
      ) : null}

      {/* 관공서 일감 입구 */}
      {onOpenBids ? (
        <button
          type="button"
          onClick={onOpenBids}
          className="mb-2 flex min-h-12 w-full items-center gap-3 rounded-2xl border-2 border-blue-900/10 bg-white px-4 py-1.5 text-left shadow-card active:bg-slate-50"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-strong">
            <Building2 className="h-5 w-5" strokeWidth={2.4} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5 text-[0.9375rem] font-bold text-ink">
              관공서 일감
              <span className="rounded-md bg-rose-50 px-1.5 py-0.5 text-xs font-semibold text-rose-600">
                {!bids ? '공고 확인 중…' : bids.error ? '공고 확인 못 했어요' : bids.soon > 0 ? `5일 안에 마감 ${bids.soon}건` : bids.open > 0 ? `접수 중 ${bids.open}건` : '지금 접수 중인 공고 없음'}
              </span>
            </span>
            <span className="mt-0.5 block truncate text-xs font-medium text-ink-3">
              {bids?.error ? '인터넷 연결을 확인하고 눌러서 다시 보세요' : bids ? `안동·경북 접수 중 ${bids.open}건` : '나라장터 공고를 불러오는 중입니다'}
            </span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
        </button>
      ) : null}

      {/* 진행 중 / 정산 완료 + 찾기 — 한 줄 (첫 현장 카드가 첫 화면에 온전히 보이게) */}
      <div className="mb-2 flex gap-2">
      <div className="grid flex-1 grid-cols-2 gap-1 rounded-xl bg-slate-200/60 p-1">
        <button
          type="button"
          onClick={() => {
            setView('active');
            setStageFilter(null);
          }}
          className={cx(
            'min-h-12 rounded-lg text-sm font-bold transition',
            view === 'active' ? 'bg-white text-ink shadow-card' : 'text-ink-3'
          )}
        >
          진행 중
        </button>
        <button
          type="button"
          onClick={() => {
            setView('closed');
            setStageFilter(null);
          }}
          className={cx(
            'min-h-12 rounded-lg text-sm font-bold transition',
            view === 'closed' ? 'bg-white text-ink shadow-card' : 'text-ink-3'
          )}
        >
          정산 완료 보관함
        </button>
      </div>
      {!(cases.length > 10 || showSearch || query || activeFilterCount) ? (
        <button
          type="button"
          onClick={() => setShowSearch(true)}
          aria-label="현장 찾기"
          className="flex min-h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-ink-2 ring-1 ring-slate-200 active:bg-slate-50"
        >
          <Search className="h-5 w-5" />
        </button>
      ) : null}
      </div>

      {/* 찾기 — 현장이 적으면 접어 두고 목록이 먼저 보이게 */}
      {cases.length > 10 || showSearch || query || activeFilterCount ? (
      <div className="mb-2 flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="현장·손님·전화 뒷자리 검색"
            className="field-input min-h-12 pl-10 pr-10"
            aria-label="검색"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="검색어 지우기"
              className="absolute right-1.5 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <div className="relative" ref={filterRef}>
          <button
            type="button"
            aria-expanded={filterOpen}
            aria-haspopup="true"
            onClick={() => setFilterOpen((v) => !v)}
            className={cx(
              'chip min-h-12 cursor-pointer gap-1.5 px-3',
              activeFilterCount
                ? 'border-brand/30 bg-brand-soft text-brand-strong'
                : 'border-slate-200 bg-white text-ink-2'
            )}
          >
            <SlidersHorizontal className="h-4 w-4" />
            필터{activeFilterCount ? ` ${activeFilterCount}` : ''}
            <ChevronDown className={cx('h-3.5 w-3.5 transition', filterOpen && 'rotate-180')} />
          </button>
          {filterOpen ? (
          <div className="absolute right-0 z-30 mt-2 w-72 max-w-[calc(100vw-2rem)] space-y-3 rounded-2xl bg-white p-4 shadow-float ring-1 ring-slate-200/70">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-2">지역</span>
              <select className="field-input min-h-12" value={region} onChange={(e) => setRegion(e.target.value)}>
                <option value="전체">전체 지역</option>
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-2">공사 종류</span>
              <select className="field-input min-h-12" value={tradeF} onChange={(e) => setTradeF(e.target.value)}>
                <option value="전체">전체 공사 종류</option>
                {TRADE_LIST.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-2">수금 상태</span>
              <select className="field-input min-h-12" value={collection} onChange={(e) => setCollection(e.target.value)}>
                <option value="전체">전체</option>
                {COLLECTION_STAGES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => { resetFilters(); setFilterOpen(false); }}
              className="chip min-h-12 w-full border-slate-200 bg-slate-50 text-ink-2"
            >
              필터 초기화
            </button>
          </div>
          ) : null}
        </div>
      </div>
      ) : null}

      {/* 목록 */}
      {filtered.length === 0 ? (
        <Card className="px-5 py-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
            <Wallet className="h-6 w-6" />
          </div>
          {cases.length === 0 ? (
            <>
              {/* 첫 실행 (라운드87) — 빈 장부를 필터 문제처럼 보이지 않게 */}
              <p className="mt-3 text-xl font-bold text-ink">아직 현장이 없어요</p>
              <p className="mx-auto mt-2 max-w-sm text-base font-medium leading-7 text-ink-2">
                아래 큰 버튼을 눌러 첫 현장을 만들어 보세요. 손님 문자를 그대로 붙여넣거나 캡처 사진을 올리면 금액까지 바로 나옵니다.
              </p>
              <ol className="mx-auto mt-4 max-w-sm space-y-1.5 text-left text-base font-medium leading-6 text-ink-2">
                <li>1. 새 현장 만들기 → 문자·사진 넣기</li>
                <li>2. 가견적 금액 확인</li>
                <li>3. 현장 가서 확인하고 최종 견적 보내기</li>
              </ol>
              <BigButton className="mt-5 w-full" onClick={onNew}>
                <Plus className="h-5 w-5" strokeWidth={2.6} /> 첫 현장 만들기
              </BigButton>
            </>
          ) : (
            <>
              <p className="mt-3 text-base font-bold text-ink">조건에 맞는 현장이 없습니다</p>
              <p className="mt-1 text-sm text-ink-3">필터를 풀거나 새 현장을 만들어 보세요.</p>
              {otherViewMatches > 0 ? (
                <button type="button" onClick={() => { setView(view === 'active' ? 'closed' : 'active'); setStageFilter(null); }}
                  className="mt-3 min-h-12 w-full rounded-xl bg-amber-50 px-3 text-base font-medium text-amber-900 ring-1 ring-amber-200">
                  {view === 'active' ? '정산 완료 보관함' : '진행 중'}에 {otherViewMatches}곳 있어요 — 거기서 보기
                </button>
              ) : null}
            </>
          )}
          {activeFilterCount || stageFilter || query ? (
            <button
              type="button"
              onClick={resetFilters}
              className="chip mt-4 min-h-12 border-slate-200 bg-white text-ink-2"
            >
              필터 초기화
            </button>
          ) : null}
        </Card>
      ) : (
        <div className="space-y-5">
          {groups.map(([month, list]) => {
            const collapsed = !!closedMonths[month];
            return (
              <section key={month}>
                <button
                  type="button"
                  onClick={() => setClosedMonths((p) => ({ ...p, [month]: !p[month] }))}
                  className="mb-2 flex min-h-12 w-full items-center justify-between px-1 text-left" aria-expanded={!collapsed}
                >
                  <span className="text-sm font-semibold text-ink-2">
                    {month} <span className="text-ink-3">· {list.length}건 · 합계 {Math.round(monthlySummary(list).total).toLocaleString('ko-KR')}만원{monthlySummary(list).paid > 0 ? ` · 받은 돈 ${Math.round(monthlySummary(list).paid).toLocaleString('ko-KR')}만원` : ''}{monthlySummary(list).remaining > 0 ? ` · 받을 돈 ${Math.round(monthlySummary(list).remaining).toLocaleString('ko-KR')}만원` : ''}{monthlySummary(list).overpaid > 0 ? ` · 초과 입금 ${Math.round(monthlySummary(list).overpaid).toLocaleString('ko-KR')}만원` : ''}</span>
                  </span>
                  <ChevronDown className={cx('h-4 w-4 text-slate-500 transition', collapsed ? '' : 'rotate-180')} />
                </button>
                {monthlyProfitSummary(list).hasRecords ? (
                  <p className="mb-2 px-1 text-xs font-medium leading-5 text-ink-2">
                    월별 손익 요약(가족 전용) · 받은 돈 {Math.round(monthlyProfitSummary(list).receivedMan).toLocaleString('ko-KR')}만원 − 기록된 지출 {Math.round(monthlyProfitSummary(list).recordedCostMan).toLocaleString('ko-KR')}만원
                    (일당 {Math.round(monthlyProfitSummary(list).crewMan).toLocaleString('ko-KR')} · 폐기물 {Math.round(monthlyProfitSummary(list).wasteMan).toLocaleString('ko-KR')} · 장비 {Math.round(monthlyProfitSummary(list).equipMan).toLocaleString('ko-KR')} · 차량 {Math.round(monthlyProfitSummary(list).vehicleMan).toLocaleString('ko-KR')}{monthlyProfitSummary(list).refundMan > 0 ? ` · 반품 환급 +${Math.round(monthlyProfitSummary(list).refundMan).toLocaleString('ko-KR')}` : ''})
                    = {Math.round(monthlyProfitSummary(list).netRecordedMan).toLocaleString('ko-KR')}만원
                    <span className="block font-medium text-ink-3">기록한 지출만 뺀 금액입니다. 자재비처럼 안 적은 지출은 빠져 있지 않으니 실제 남는 돈과 다릅니다.</span>
                  </p>
                ) : null}
                {!collapsed ? (
                  <div className="space-y-2.5">
                    {list.map((c) => (
                      <CaseCard
                        key={c.id}
                        c={c}
                        openPick={pickFor === c.id}
                        onTogglePick={() => setPickFor(pickFor === c.id ? null : c.id)}
                        onOpen={() => onOpen(c.id)}
                        onUpdate={(patch) => onUpdate(c.id, patch)}
                        onDelete={() => onDelete(c.id)}
                        onDuplicate={() => onDuplicate?.(c.id)}
                      />
                    ))}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      )}

      {/* 새 현장 */}
      <div className="bottom-bar fixed inset-x-0 bottom-0 z-20 border-t border-slate-200/70 bg-white px-4 pt-2.5 shadow-[0_-6px_18px_rgba(15,23,42,0.06)] no-print">
        <div className="mx-auto max-w-3xl">
          <BigButton className="w-full" onClick={onNew}>
            <Plus className="h-5 w-5" strokeWidth={2.6} /> 새 현장 만들기
          </BigButton>
          <p className="mt-1.5 text-center text-xs font-medium text-ink-3">공사 종류를 고르면 단가와 시공 순서가 자동으로 잡힙니다</p>
        </div>
      </div>

    </main>
  );
}

function CaseCard({ c, openPick, onTogglePick, onOpen, onUpdate, onDelete, onDuplicate }) {
  const calc = c._calc;
  const [paidText, setPaidText] = useState('');
  const [paidMsg, setPaidMsg] = useState('');
  const [deleteAsk, setDeleteAsk] = useState(false);
  const info = TRADES[c.trade] || TRADES.unclassified;
  const lowBalance = c.collection === 'balance_wait' && calc.remainingRatio < 20;

  const price = Math.round(calc.finalPrice);
  const base = Math.round(calc.clientPrice);
  const min = Math.round(calc.rangeMin);
  const max = Math.round(calc.rangeMax);

  return (
    <Card className="overflow-hidden scroll-mb-32">
      <button type="button" onClick={onOpen} className="w-full px-4 pb-3 pt-3.5 text-left">
        <div className="flex items-start gap-3">
          <TradeIcon trade={c.trade} />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h3 className="line-clamp-2 min-w-0 flex-1 text-[1.0625rem] font-bold leading-6 tracking-tight text-ink">
                {c.title}
              </h3>
              <Pill tone={STAGE_TONE[c.stage] || 'plain'} icon={false} dot>
                {STAGE_LABEL[c.stage]}
              </Pill>
            </div>
            <p className="mt-1 truncate text-sm font-medium text-ink-2">
              {c.region} · {info.short} · {sizeText(c)}
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-end justify-between gap-2">
          <p className="num text-[1.625rem] font-black leading-8 tracking-tight text-ink">
            {price.toLocaleString('ko-KR')}
            <span className="ml-0.5 text-sm font-medium text-ink-3">만원</span>
          </p>
          <p className="num pb-0.5 text-xs font-medium text-ink-3">최근 손본 {caseActivityDate(c) || c.createdAt}</p>
        </div>
        <p className="num mt-1 text-xs font-medium text-ink-3">
          자주 나오는 범위 {min.toLocaleString('ko-KR')}~{max.toLocaleString('ko-KR')}만 · 신뢰도 {calc.interval?.confidence?.label || '보통'}
        </p>
      </button>

      <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-3 py-2">
        <button
          type="button"
          onClick={onTogglePick}
          className="inline-flex min-h-12 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-100 px-2.5 text-xs font-semibold text-ink-2 active:bg-slate-200"
          aria-expanded={openPick}
        >
          <Wallet className="h-3.5 w-3.5 text-slate-500" />
          {COLLECTION_LABEL[c.collection] || '계약금 대기'}
          <ChevronDown className={cx('h-3.5 w-3.5 text-slate-500 transition', openPick ? 'rotate-180' : '')} />
        </button>
        <span className="truncate text-right text-xs font-semibold leading-4">
          {lowBalance ? (
            <span className="text-amber-700">잔금 {calc.remainingRatio}% · 20% 이상 권장</span>
          ) : calc.isBelowBreakEven ? (
            <span className="text-rose-600">원가 이하 — 손해</span>
          ) : (
            <span className="text-emerald-700">
              남는 돈 (넉넉히 잡아도) {Math.round(calc.netProfitBuffered)}만 · {calc.marginBuffered}%
            </span>
          )}
        </span>
      </div>

      {openPick ? (
        <div className="border-t border-slate-100 bg-slate-50/70 px-3.5 py-3">
          <p className="mb-2 text-xs font-semibold text-ink-2">수금 상태·받은 돈</p>
          <div className="grid grid-cols-2 gap-1.5">
            {COLLECTION_STAGES.map((s) => {
              const amountOf = (id) =>
                id === 'deposit_wait' || id === 'deposit_paid'
                  ? calc.payments.deposit.amount
                  : id === 'mid_paid'
                  ? calc.payments.mid.amount
                  : calc.payments.balance.amount;
              // 상태를 고르면 입금 원장에 그 단계까지 한 번만 기록한다.
              // 이미 적어 둔 돈은 다시 얹지 않고, 상태를 되돌려도 돈은 지워지지 않는다.
              const logForStage = (id) => {
                const dep = calc.payments.deposit.amount;
                const mid = calc.payments.mid.amount;
                const today = kstToday();
                let log = c.paymentsLog;
                if (id === 'deposit_wait') return log;
                log = ensureStagePayment(log, { kind: 'deposit', amount: dep, cumulative: dep, date: today });
                if (id === 'deposit_paid') return log;
                log = ensureStagePayment(log, { kind: 'mid', amount: mid, cumulative: dep + mid, date: today });
                if (id === 'mid_paid' || id === 'balance_wait') return log;
                return ensureStagePayment(log, { kind: 'balance', amount: calc.payments.balance.amount, cumulative: calc.finalPrice, date: today });
              };
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={c.collection === s.id}
                  onClick={() => {
                    onUpdate({ collection: s.id, paymentsLog: logForStage(s.id), paidAmount: 0 });
                    onTogglePick();
                  }}
                  className={cx(
                    'min-h-12 rounded-xl px-2 py-1 text-sm font-bold transition',
                    c.collection === s.id
                      ? 'bg-brand text-white shadow-brand'
                      : 'bg-white text-ink-2 ring-1 ring-slate-200'
                  )}
                >
                  {s.label}
                  <span className={cx('block text-xs font-medium', c.collection === s.id ? 'text-white/80' : 'text-ink-3')}>
                    {Math.round(amountOf(s.id)).toLocaleString('ko-KR')}만원
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-2 rounded-xl bg-white p-2.5 ring-1 ring-slate-200">
            <label className="block">
              <span className="text-2xs font-medium text-ink-3">실제로 받은 돈 (만원) — 일부만 받았으면 여기에 적고 버튼을 누르세요</span>
              <input
                inputMode="decimal"
                value={paidText}
                placeholder={String(Math.round(calc.paid))}
                onChange={(e) => { setPaidText(e.target.value); setPaidMsg(''); }}
                aria-label="실제로 받은 돈"
                className="num mt-1 min-h-12 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-base font-bold text-ink outline-none focus:border-brand focus:bg-white"
              />
            </label>
            <button
              type="button"
              className="mt-2 min-h-12 w-full rounded-xl bg-brand px-3 text-sm font-bold text-white"
              onClick={() => {
                const parsed = parseManwonInput(paidText);
                if (!parsed.ok) { setPaidMsg(parsed.reason); return; }
                const next = setPaidTotal(c.paymentsLog, parsed.amount, kstToday());
                if (!next) {
                  setPaidMsg('이미 기록된 입금 합계보다 적게는 여기서 줄일 수 없습니다. 현장 4단계 ‘입금 기록’에서 기록을 고치거나 지우세요.');
                  return;
                }
                onUpdate({ paymentsLog: next, paidAmount: 0 });
                setPaidText('');
                setPaidMsg(`받은 돈을 ${parsed.amount.toLocaleString('ko-KR')}만원으로 맞췄습니다.`);
              }}
            >
              이 금액으로 맞추기
            </button>
            {paidMsg ? <p role="status" className="mt-1.5 text-xs font-medium leading-5 text-amber-800">{paidMsg}</p> : null}
            <p className="mt-1 text-xs font-medium text-ink-3">
              총 {Math.round(calc.finalPrice).toLocaleString('ko-KR')}만 중 받은 돈 {Math.round(calc.paid).toLocaleString('ko-KR')}만 · 남은 돈{' '}
              <b className="text-rose-600">{Math.round(calc.remaining).toLocaleString('ko-KR')}만</b>
            </p>
          </div>
          <div className="mt-4">
            <button
              type="button"
              onClick={onDuplicate}
              className="min-h-12 w-full rounded-xl bg-white text-sm font-semibold text-ink-2 ring-1 ring-slate-200 active:bg-slate-50"
            >
              이 현장 복제 (같은 평형 새 손님용 — 고객·입금·사진은 비웁니다)
            </button>
          </div>
          <div className="mt-6 border-t border-rose-100 pt-3">
            <button
              type="button"
              onClick={() => setDeleteAsk(true)}
              className="min-h-12 w-full rounded-xl bg-white text-sm font-bold text-rose-700 ring-1 ring-rose-200 active:bg-rose-50"
            >
              이 현장 삭제
            </button>
          </div>
          <ConfirmSheet
            open={deleteAsk}
            danger
            title="이 현장을 삭제할까요?"
            body={`"${c.title}" 장부가 지워집니다. 되돌릴 수 없습니다.${(c.paymentsLog?.length || c.quoteVersions?.length || (c.extraLines || []).some((x) => x?.agreed)) ? ` 입금 기록 ${c.paymentsLog?.length || 0}건 · 보낸 견적 ${c.quoteVersions?.length || 0}판 · 합의한 추가작업 ${(c.extraLines || []).filter((x) => x?.agreed).length}건도 함께 사라집니다.` : ''}`}
            confirmLabel="현장 삭제하기"
            onClose={() => setDeleteAsk(false)}
            onConfirm={() => { setDeleteAsk(false); onDelete(); }}
          />
        </div>
      ) : null}
    </Card>
  );
}
