import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, ChevronDown } from 'lucide-react';
import { STAGES, STAGE_LABEL, TRADES, hasInteriorStyle, scopeList, workTypeLabel } from '../lib/constants.js';
import { computeEstimate, sizeText } from '../lib/pricing.js';
import { assessAsbestos } from '../lib/asbestos.js';
import { computeWaste } from '../lib/waste.js';
import { translateDesign } from '../lib/design.js';
import { buildGates } from '../lib/gates.js';
import { combinedTitle } from '../lib/classify.js';
import { needsActuals, stageTransitionPatch } from '../lib/actuals.js';
import InfoTab from './tabs/InfoTab.jsx';
import EstimateTab from './tabs/EstimateTab.jsx';
import SurveyTab from './tabs/SurveyTab.jsx';
import ProfitTab from './tabs/ProfitTab.jsx';
import BuildTab from './tabs/BuildTab.jsx';
import DocTab from './tabs/DocTab.jsx';
import { BigButton, ConfirmSheet, TradeIcon, cx, useModalA11y } from './ui.jsx';
import CustomerShowMode from './CustomerShowMode.jsx';

// 6단계 — 정보 → 가견적(보내기) → 답사 → 금액(판단) → 시공 → 문서. 한 줄 6칸, 숫자+글자만.
export const TABS = [
  { n: 1, label: '정보' },
  { n: 2, label: '가견적' },
  { n: 3, label: '답사' },
  { n: 4, label: '금액' },
  { n: 5, label: '시공' },
  { n: 6, label: '문서' },
];

export default function Workspace({
  activeCase,
  updateCase,
  tab,
  setTab,
  showToast,
  apiKey,
  goHome,
  onMoveToArchive,
  completedCases = [],
  onOpenSettings,
}) {
  const [docView, setDocView] = useState('quote');
  const [showMode, setShowMode] = useState(false);
  const [stageSheet, setStageSheet] = useState(false);
  const [showAsk, setShowAsk] = useState(false);
  const [pendingStage, setPendingStage] = useState(null);
  // 라운드211: 상태 시트도 공통 모달 규칙(Esc·스크롤 잠금·포커스 복귀)을 따른다
  const stageSheetRef = useModalA11y(stageSheet, () => setStageSheet(false));
  const calc = useMemo(() => computeEstimate(activeCase), [activeCase]);
  const design = useMemo(() => translateDesign(activeCase), [activeCase]);
  const waste = useMemo(() => computeWaste(activeCase.waste, activeCase), [activeCase]);
  const asbestos = useMemo(() => assessAsbestos(activeCase.asbestos), [activeCase.asbestos]);
  const gates = useMemo(() => buildGates(activeCase, calc.trade), [activeCase, calc.trade]);

  const info = TRADES[calc.trade] || TRADES.unclassified;
  const bidLabel = activeCase.bid ? workTypeLabel(activeCase.bid.workTypes) || '공고' : '';
  const tradeLabel = bidLabel
    ? bidLabel
    : activeCase.tradeName && (calc.trade === 'custom' || calc.trade === 'unclassified')
      ? activeCase.tradeName
      : calc.trade === 'combined'
      ? combinedTitle(scopeList(activeCase)) // 철거+정지를 '복합 인테리어'로 부르지 않는다
      : calc.tradeLabel || info.label;
  const stageIdx = STAGES.findIndex((s) => s.id === activeCase.stage);

  // 어느 단계로 가든 화면 맨 위부터 보여준다.
  const goTab = (n) => {
    setTab(n);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };
  const goNext = () => {
    if (tab < 6) goTab(tab + 1);
    else goHome();
  };
  const nextTab = TABS[tab]; // tab(1~6) → 다음 단계는 TABS[tab]

  if (showMode) {
    return (
      <CustomerShowMode
        c={activeCase}
        calc={calc}
        design={design}
        waste={waste}
        onExit={() => setShowMode(false)}
      />
    );
  }

  // 라운드207: 하단 고정 바(금액 줄+버튼+safe-area 패딩)가 마지막 카드를
  // 가리지 않게 safe-area까지 더한 아래 여백을 둔다 (pb-32는 홈 인디케이터
  // 있는 폰에서 약 22px 모자랐다)
  return (
    <main className="mx-auto max-w-3xl pb-[calc(8.5rem+env(safe-area-inset-bottom,0px))]">
      {/* 현장 요약 한 줄 + 상태 칩(읽기 전용) + 6탭 한 줄 — 핵심 숫자가 첫 화면에 */}
      <div className="border-b border-slate-200/70 bg-white no-print">
        {/* 라운드9: 요약 한 줄 — 공종·규모 / 견적·남는 돈 / 상태 칩을 한 행에 */}
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 px-3 py-1">
          {/* 라운드214: 좁은 폰에서 공종·규모가 몇 글자로 잘리지 않게 최소 너비를 주고 버튼이 아래 줄로 내려간다 */}
          <p className="flex min-w-[9.5rem] flex-1 items-center gap-1.5 text-sm font-medium text-ink-3">
            <TradeIcon trade={calc.trade} size="sm" className="h-6 w-6 shrink-0 rounded-md" />
            <span className="truncate">
              {tradeLabel} · {sizeText(activeCase)}
            </span>
          </p>
          <p className="shrink-0 text-right leading-4">
            <span className="num whitespace-nowrap text-lg font-black tracking-tight text-ink">
              {Math.round(calc.finalPrice).toLocaleString('ko-KR')}
              <span className="ml-0.5 text-xs font-medium text-ink-3">만원</span>
            </span>
            <span className="block text-xs font-medium text-ink-3">
              남는 돈{' '}
              <b className={cx('num whitespace-nowrap font-bold', calc.netProfitBuffered > 0 ? 'text-emerald-700' : 'text-rose-700')}>
                {Math.round(calc.netProfitBuffered).toLocaleString('ko-KR')}만
              </b>
              {calc.netProfitBuffered <= 0 ? <span className="ml-1 font-bold text-rose-700">손해 위험</span> : calc.isUncertain ? <span className="ml-1 font-bold text-amber-700">정보 부족</span> : null}
            </span>
          </p>
          <button
            type="button"
            onClick={() => {
              if (calc.belowFloor || calc.identifyComplete === false || calc.sizeUnknown) setShowAsk(true);
              else setShowMode(true);
            }}
            aria-label="손님께 보여주기 모드 켜기 (내부 금액 숨김)"
            className="flex min-h-12 shrink-0 items-center rounded-full bg-emerald-50 px-2.5 text-sm font-medium text-emerald-800 ring-1 ring-emerald-200 active:bg-emerald-100"
          >
            손님께 보여주기
          </button>
          {/* 상태는 눌러도 바로 바뀌지 않는다 — 시트에서 골라야 바뀐다 (오터치 정산 방지) */}
          <button
            type="button"
            onClick={() => setStageSheet(true)}
            aria-label={`지금 상태 ${STAGE_LABEL[activeCase.stage] || ''}. 눌러서 바꾸기`}
            className="flex min-h-12 shrink-0 items-center gap-0.5 rounded-full bg-slate-100 px-2.5 text-sm font-semibold text-ink-2 active:bg-slate-200"
          >
            {STAGE_LABEL[activeCase.stage] || '상태'}
            <ChevronDown className="h-4 w-4" strokeWidth={2.6} />
          </button>
        </div>

        <nav className="border-t border-slate-100" aria-label="현장 단계">
          <div className="grid grid-cols-6 gap-1 px-2 py-0.5">
            {TABS.map((t) => {
              const active = tab === t.n;
              return (
                <button
                  key={t.n}
                  type="button"
                  aria-current={active ? 'step' : undefined}
                  aria-label={`${t.n}단계 ${t.label}`}
                  onClick={() => {
                    if (t.n === 6) setDocView('quote');
                    goTab(t.n);
                  }}
                  className={cx(
                    'flex min-h-12 items-center justify-center gap-1 rounded-xl px-0.5 transition',
                    active ? 'bg-ink text-white' : 'bg-slate-50 text-ink-2 active:bg-slate-100'
                  )}
                >
                  <span className={cx('num text-xs font-bold', active ? 'text-blue-200' : 'text-ink-3')}>{t.n}</span>
                  <span className="whitespace-nowrap text-sm font-bold">{t.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {showAsk ? (
        <ConfirmSheet
          open
          title="아직 확정 금액이 아니에요"
          body={`${calc.belowFloor ? `지금 금액이 하한 ${Math.round(calc.floorPrice).toLocaleString('ko-KR')}만원 아래예요. ` : ''}${calc.identifyComplete === false ? `남은 확인: ${(calc.identifyMissing || []).join(', ')}. ` : ''}손님 화면에는 가견적으로 표시됩니다. 그대로 보여줄까요?`}
          confirmLabel="가견적으로 보여주기"
          cancelLabel="아니요, 먼저 확인할게요"
          onConfirm={() => { setShowAsk(false); setShowMode(true); }}
          onClose={() => setShowAsk(false)}
        />
      ) : null}

      {/* 상태 바꾸기 시트 — 52px 행으로 고른다. 완료(정산)는 한 번 더 확인 */}
      {stageSheet ? (
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-900/50 no-print"
          role="dialog" aria-modal="true" aria-label="현장 상태 바꾸기"
          onClick={(e) => { if (e.target === e.currentTarget) setStageSheet(false); }}
        >
          <div ref={stageSheetRef} className="animate-rise max-h-[92dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-3xl bg-white px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] pt-5 shadow-float">
            <p className="text-lg font-bold text-ink">지금 어느 단계인가요?</p>
            <p className="mt-1 text-sm font-medium leading-6 text-ink-2">고르면 장부 상태만 바뀝니다. 금액은 그대로입니다.</p>
            <div className="mt-3 space-y-2">
              {STAGES.map((s, i) => {
                const active = activeCase.stage === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      if (active) { setStageSheet(false); return; }
                      if (s.id === 'closed') { setPendingStage(s); return; }
                      updateCase(stageTransitionPatch(activeCase, s.id));
                      setStageSheet(false);
                      showToast?.(`상태를 '${s.label}'로 바꿨습니다`);
                    }}
                    className={cx(
                      'flex min-h-[3.25rem] w-full items-center justify-between gap-2 rounded-2xl px-4 text-left transition',
                      active ? 'bg-brand-soft ring-2 ring-brand/40' : 'bg-slate-50 active:bg-slate-100'
                    )}
                  >
                    <span>
                      <span className="block text-base font-bold text-ink">{s.label}</span>
                      <span className="block text-xs font-medium text-ink-3">{s.hint}</span>
                    </span>
                    {active ? <Check className="h-5 w-5 shrink-0 text-brand-strong" strokeWidth={3} /> : stageIdx > i ? <span className="text-xs font-medium text-ink-3">지남</span> : null}
                  </button>
                );
              })}
            </div>
            {/* 첫 포커스는 상태 버튼이 아니라 그만두기에 — 엔터 오터치로 상태가 바뀌지 않게 */}
            <BigButton variant="ghost" className="mt-3 w-full" data-autofocus onClick={() => setStageSheet(false)}>
              그만두기
            </BigButton>
          </div>
        </div>
      ) : null}
      <ConfirmSheet
        open={!!pendingStage}
        title="정산 완료로 바꿀까요?"
        body={calc.remaining > 0 ? `아직 받을 돈이 ${Math.round(calc.remaining).toLocaleString('ko-KR')}만원 남았습니다. 완료로 바꾸면 보관함으로 옮겨집니다.` : '보관함으로 옮겨집니다. 나중에 다시 꺼낼 수 있습니다.'}
        confirmLabel="정산 완료로 바꾸기"
        onClose={() => setPendingStage(null)}
        onConfirm={() => {
          updateCase({ stage: 'closed', collection: 'settled' });
          setPendingStage(null);
          setStageSheet(false);
          // 완료 시점 실측 입력 유도 (라운드32): 기록이 없으면 시공 탭 실측 카드로 데려간다
          if (needsActuals({ ...activeCase, stage: 'closed', collection: 'settled' })) {
            goTab(5);
            showToast?.('정산 완료 — 계약·정산 금액만 적어 주세요');
          } else {
            showToast?.('정산 완료로 바꿨습니다');
          }
        }}
      />

      {activeCase.collection === 'settled' && calc.remaining > 0 ? (
        <p className="mx-4 mt-3 rounded-2xl bg-rose-50 px-4 py-3 text-sm font-bold leading-6 text-rose-800 ring-1 ring-rose-200" role="alert">
          정산 완료로 표시돼 있는데 아직 받을 돈이 {Math.round(calc.remaining).toLocaleString('ko-KR')}만원 남았습니다.
          입금 기록을 확인하거나 상태를 다시 바꿔 주세요.
        </p>
      ) : null}
      <div className="px-4 py-3.5">
        {tab === 1 ? (
          <InfoTab key={activeCase.id} c={activeCase} update={updateCase} calc={calc} showToast={showToast} onGoEstimate={() => goTab(2)} />
        ) : null}
        {tab === 2 ? (
          <EstimateTab
            key={activeCase.id} c={activeCase}
            update={updateCase}
            calc={calc}
            design={design}
            waste={waste}
            showToast={showToast}
            apiKey={apiKey}
            completedCases={completedCases}
            onGoSurvey={() => goTab(3)}
            onGoInfo={() => goTab(1)}
            onGoDoc={() => {
              setDocView('subsidy');
              goTab(6);
            }}
          />
        ) : null}
        {tab === 3 ? <SurveyTab key={activeCase.id} c={activeCase} update={updateCase} calc={calc} showToast={showToast} /> : null}
        {tab === 4 ? (
          <ProfitTab
            key={activeCase.id} c={activeCase}
            update={updateCase}
            calc={calc}
            design={design}
            showToast={showToast}
            onOpenSettings={onOpenSettings}
            onGoEstimate={() => goTab(2)}
          />
        ) : null}
        {tab === 5 ? (
          <BuildTab
            key={activeCase.id} c={activeCase}
            update={updateCase}
            calc={calc}
            gates={gates}
            design={design}
            showToast={showToast}
            onMoveToArchive={onMoveToArchive}
            onOpenNotice={() => {
              setDocView('notice');
              goTab(6);
            }}
          />
        ) : null}
        {tab === 6 ? (
          <DocTab
            key={activeCase.id} c={activeCase}
            update={updateCase}
            calc={calc}
            design={design}
            waste={waste}
            asbestos={asbestos}
            showToast={showToast}
            completedCases={completedCases}
            docView={docView}
            setDocView={setDocView}
          />
        ) : null}
      </div>

      {/* 다음 단계 */}
      <div className="bottom-bar fixed inset-x-0 bottom-0 z-20 border-t border-slate-200/70 bg-white px-4 pt-2.5 shadow-[0_-6px_18px_rgba(15,23,42,0.06)] no-print">
        <div className="mx-auto max-w-3xl">
          {/* 하단 고정 예상 합계 — 어느 단계에서든 지금 금액이 보인다 (라운드40 벤치마크 응용) */}
          <div className="mb-2 flex items-center justify-between px-1" aria-label="지금 예상 금액">
            <span className="text-sm font-semibold text-ink-3">지금 예상 금액</span>
            <span className="text-xl font-extrabold text-ink">
              {calc.clientPrice > 0 ? `${calc.clientPrice.toLocaleString()}만원` : '규모 확인 필요'}
            </span>
          </div>
          <BigButton variant={tab === 6 ? 'ghost' : 'primary'} className="w-full" onClick={goNext}>
            {tab < 6 ? (
              <>
                다음: {nextTab.n}단계 {nextTab.label} <ArrowRight className="h-5 w-5" strokeWidth={2.5} />
              </>
            ) : (
              <>장부로 돌아가기</>
            )}
          </BigButton>
        </div>
      </div>
    </main>
  );
}
