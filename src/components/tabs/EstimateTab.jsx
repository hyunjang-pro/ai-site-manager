import React, { useMemo, useState } from 'react';
import { AlertTriangle, Camera, Check, Copy, Info, Landmark, Plus, ShieldCheck, Sparkles } from 'lucide-react';
import { TRADES, hasInteriorStyle } from '../../lib/constants.js';
import { DESIGN_PRESETS } from '../../lib/design.js';
import { gradeChangeLabel, gradeChangeReason } from '../../lib/changelog.js';
import { BRAND_PRICES, combinedBrandPrices, combinedScopeSpecs, materialSetFor, materialSetsFor } from '../../lib/materials.js';
import { DETAIL_LIBRARY } from '../../lib/details.js';
import { firstCallQuestions, parseInput } from '../../lib/parse.js';
import { similarCases } from '../../lib/reference.js';
import { expertAudit } from '../../lib/expertAudit.js';
import { useExpertAudit } from '../../lib/useExpertAudit.js';
import { verifyEstimate } from '../../lib/verify.js';
import { subsidyInfo, SUBSIDY_CHECKS, SUBSIDY_DOCS, SUBSIDY_AGENCY, subsidyLimitText } from '../../lib/subsidy.js';
import { subsidyNotice, subsidyAgencyNotice, clientQuoteMessage, isSoomgoCase, clientHonorific, docGate, materialSpecText, coherenceIssues, coherenceSignature, restoreAckSignature } from '../../lib/docs.js';
import { computeEstimate } from '../../lib/pricing.js';
import { identifyGate } from '../../lib/place.js';
import {pickActiveQuestion, clampExpectedDaysInput } from '../../lib/identifyFlow.js';
import { recordFunnel, funnelValue, funnelCasePatch } from '../../lib/identifyStage.js';
import { constructionQuestions, constructionPatch, resetConstructionAnswer, constructionPricePreview, effectiveBathroomMode, effectiveWallpaperTier, applicableBathroomIncludes, bathroomIncludeLabel, sharedDemolitionApplicable, sharedKitchenDemolitionApplicable } from '../../lib/construction.js';
import { useCalledPrice } from '../../lib/useCalledPrice.js';
import { fileToThumb, THUMB_PHOTO, usableThumbs, photoAttachToast } from '../../lib/image.js';
import { copyGuardedText, copyVendorText } from '../../lib/clipboard.js';
import { useSurveyGuide } from '../../lib/useSurveyGuide.js';
import { kstToday } from '../../lib/date.js';
import {
  BigButton,
  Card,
  CheckRow,
  DeleteIconButton,
  Details,
  Field,
  JumpCard,
  Fold,
  Hero,
  Metric,
  Pill,
  SectionCard,
  SmallButton,
  TextArea,
  TextInput,
  WarningBox,
  cx,
} from '../ui.jsx';
import WasteVehicleSwitch from '../WasteVehicleSwitch.jsx';
import LineEditor from '../LineEditor.jsx';

// 히어로 3열 카드용 숫자 — 카드 폭(1/3)이 좁아 -7383% 같은 긴 값이 오른쪽으로 잘리던 문제.
// 글자 수에 따라 크기를 줄이고, 넘치는 경우에도 카드 안에서 잘리도록(truncate) 둔다.
function StatNumber({ text, unit, tone = 'text-ink' }) {
  const len = String(text).length;
  const size = len >= 9 ? 'text-xs' : len >= 7 ? 'text-xs' : len >= 6 ? 'text-xs' : 'text-[0.9375rem]';
  return (
    <p className={`num flex min-w-0 items-baseline justify-center leading-5 font-bold ${tone}`}>
      <span className={`truncate ${size}`} title={`${text}${unit || ''}`}>
        {text}
      </span>
      {unit ? <span className="ml-0.5 shrink-0 text-xs font-medium text-ink-3">{unit}</span> : null}
    </p>
  );
}

// 2단계 — 가견적: 1차 금액 · (마감 공종만) 스타일·자재 · 3자 시세 검증 · 답사 가이드.
export default function EstimateTab({ c, update, calc, design, showToast, completedCases = [], onGoDoc, onGoSurvey, onGoInfo }) {
  const verify = useMemo(() => verifyEstimate(c, calc), [c, calc]);
  const called = useCalledPrice(c, calc, update);
  const sugoMsg = useMemo(() => clientQuoteMessage(c, calc), [c, calc]);
  const msgGate = docGate(c, calc, 'estimate', sugoMsg);
  // 숨고 캡처 사진·요청서로 온 현장만 숨고 보낼 글, 카톡·전화·직접 입력은 고객(사장님/고객님) 보낼 글
  const isSoomgo = isSoomgoCase(c);
  const honorific = clientHonorific(c, calc);
  const msgTitle = isSoomgo ? '숨고로 보낼 견적 글' : '손님에게 보낼 견적 글';
  const msgHint = isSoomgo
    ? '숨고에서 견적 보낼 때 그대로 붙여넣으세요. 금액을 바꾸면 글 안 숫자도 즉시 바뀝니다.'
    : `카톡·문자로 ${honorific}에게 보낼 때 그대로 붙여넣으세요. 금액을 바꾸면 글 안 숫자도 즉시 바뀝니다.`;
  const ref = useMemo(() => similarCases(c, calc, completedCases), [c, calc, completedCases]);
  // 폐기물 단독은 차량 실비라 예비비를 잡지 않는다 — 화면 문구도 같은 사실을 말하게
  const bufferLabel = calc.bufferRate > 0 ? `예비비 ${calc.bufferRate}% 포함` : '차량 실비 + 진행비 기준';
  const hasSurvey = Math.abs(calc.adjustmentTotal) > 0 || (c.changeLogs || []).length > 0;
  const info = TRADES[c.trade] || TRADES.unclassified;
  const mset = materialSetFor(c, calc.trade);
  const msets = materialSetsFor(calc.trade);
  // 인테리어·마감 공종만 스타일·자재 카드를 보여준다 (철거·폐기물·기초·정지·인력은 자재 등급 개념이 없다)
  const showStyleCard = hasInteriorStyle(c);
  // '분위기(호텔식·우드 등)'는 감성 마감 공종에만 어울린다.
  // 바닥 미장은 몰탈 등급, 타일·방수는 타일 크기·방수 방식이라 분위기 대신 '자재 등급'으로 부른다.
  // 관공서 공고는 '호텔식 분위기'를 고르는 일이 없다 — 공고는 자재 등급만 참고로 둔다.
  const isBidCase = !!c?.bid;
  const showMood = !isBidCase && !['plaster', 'tilewaterproof'].includes(calc.trade);
  const styleTitle = isBidCase
    ? '자재 등급·사양'
    : calc.trade === 'plaster'
    ? '바닥 자재 등급 (몰탈)'
    : calc.trade === 'tilewaterproof'
    ? '타일·방수 자재 등급'
    : '스타일·자재 정하기';
  const styleSubtitle = isBidCase
    ? '설계내역서를 받기 전이라 자재 등급·사양만 참고로 정해 둡니다. 등급을 바꾸면 원가 계산이 함께 바뀝니다.'
    : calc.trade === 'plaster'
    ? '일반·고강도·자동수평 몰탈 중 무엇으로 할지에 따라 자재비와 두께·굳히는 기간이 달라집니다.'
    : calc.trade === 'tilewaterproof'
    ? '타일 크기(300각·600각·대형)와 방수 방식으로 자재비가 바뀝니다.'
    : '손님이 “깔끔하게”라고만 해도 쓸 자재를 정해 드립니다. 지금 공종에 맞춰 자재가 바뀝니다.';

  // 복합(집 전체)이면 포함 공종별 자재 사양을 등급마다 전부 보여준다.
  const scopesForSpec = Array.isArray(c.subScopes) ? c.subScopes : [];
  const scopeMode = calc.trade === 'combined' && scopesForSpec.length > 0;
  const specLinesFor = (set) => {
    if (!scopeMode) return set.spec;
    const lines = combinedScopeSpecs(design?.presetId, scopesForSpec, set.tier);
    return lines.length ? lines : set.spec;
  };
  const brandRows = () => {
    if (scopeMode) {
      const rows = combinedBrandPrices(scopesForSpec);
      if (rows.length) return rows;
    }
    return BRAND_PRICES[calc.trade] || [];
  };
  const selectedSpec = scopeMode ? combinedScopeSpecs(design?.presetId, scopesForSpec, mset?.tier || '표준') : null;
  const showBrand = scopeMode ? brandRows().length > 0 : !!BRAND_PRICES[calc.trade];

  return (
    <div className="space-y-4">
      {/* 판단 배너는 4단계에만 둔다 (라운드9) — 2단계는 금액 정해 보내기, 4단계는 판단하기 */}

      <JumpCard items={[
        { id: 'estimate-price', label: '부를 금액' },
        { id: 'estimate-costs', label: '부대비용·항목' },
        { id: 'estimate-send', label: '견적 글 복사' },
      ]} />
      {calc.trade === 'waste' ? <WasteVehicleSwitch c={c} update={update} showToast={showToast} /> : null}
      <CheckCard c={c} calc={calc} update={update} onGoInfo={onGoInfo} showToast={showToast} />

      {/* ① 가견적 (답사 전) — 진한 히어로 + 넉넉히 잡은 원가 */}
      <div className="flex items-center justify-between gap-2 px-1">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-900 text-2xs font-bold text-white">①</span>
          가견적 (답사 전 예상)
        </p>
        <span className="text-2xs font-medium text-ink-3">
          {calc.hasCalledPrice ? '내가 부를 금액 기준' : hasSurvey ? '답사 변동 반영 금액' : '지금 계산된 견적 · 변동 가능'}
        </span>
      </div>
      <Hero
        eyebrow={hasSurvey ? '1차 가견적 (답사 변동까지 반영)' : '1차 가견적 (답사 전 · 변동 가능)'}
        value={Math.round(calc.hasCalledPrice ? (calc.displayClientPrice ?? calc.clientPrice) : (calc.displayAppClientPrice ?? calc.appClientPrice)).toLocaleString('ko-KR')}
        unit="만원"
        sub={
          calc.hasCalledPrice
            ? `${c.includeVat ? '부가세 포함' : '부가세 별도'} · 내가 부를 금액 기준 · 앱 계산가 ${Math.round(calc.displayAppClientPrice ?? calc.appClientPrice).toLocaleString('ko-KR')}만`
            : hasSurvey
            ? `${c.includeVat ? '부가세 포함' : '부가세 별도'} · 답사 변동 ${calc.adjustmentTotal > 0 ? '+' : ''}${Math.round(calc.adjustmentTotal).toLocaleString('ko-KR')}만 반영 · ${bufferLabel}`
            : `${c.includeVat ? '부가세 포함' : '부가세 별도'} · 현장 본 뒤 확정 · ${bufferLabel}`
        }
        badge={
          calc.priceOverBand || calc.isBelowBreakEven || calc.isUncertain ? (
            <span className="rounded-lg bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
              {calc.priceOverBand ? '시세 상한 초과 · 표시 상한 적용, 금액 확인 필요' : calc.isBelowBreakEven ? '원가 이하' : '정보 부족'}
            </span>
          ) : null
        }
      >
        <div className="grid grid-cols-3 gap-1.5">
          <div className="min-w-0 overflow-hidden rounded-xl bg-slate-50 px-1.5 py-2 text-center ring-1 ring-slate-200/70">
            <p className="text-xs font-medium text-ink-3">넉넉히 잡은 원가</p>
            <StatNumber text={Math.round(calc.costWithBuffer).toLocaleString('ko-KR')} unit="만" />
          </div>
          <div className="min-w-0 overflow-hidden rounded-xl bg-slate-50 px-1.5 py-2 text-center ring-1 ring-slate-200/70">
            <p className="text-xs font-medium text-ink-3">넉넉히 잡아도 남는 돈</p>
            <StatNumber
              text={`${calc.netProfitBuffered > 0 ? '+' : ''}${Math.round(calc.netProfitBuffered).toLocaleString('ko-KR')}`}
              unit="만"
              tone={calc.netProfitBuffered > 0 ? 'text-emerald-700' : 'text-rose-600'}
            />
          </div>
          <div className="min-w-0 overflow-hidden rounded-xl bg-slate-50 px-1.5 py-2 text-center ring-1 ring-slate-200/70" data-testid="hero-margin">
            <p className="text-xs font-medium text-ink-3">남는 비율</p>
            <StatNumber text={`${calc.marginBuffered}%`} />
          </div>
        </div>
        <p className="mt-1.5 text-xs font-semibold leading-4 text-ink-2">
          {calc.bufferRate > 0
            ? `기본 원가 ${Math.round(calc.totalDirectCost).toLocaleString('ko-KR')}만 + 예비비 ${Math.round(calc.costBuffer).toLocaleString('ko-KR')}만(${calc.bufferRate}%)을 미리 넣었습니다`
            : `원가 ${Math.round(calc.totalDirectCost).toLocaleString('ko-KR')}만에 진행비 ${calc.marginPercent}%만 넣었습니다 — 차량 실비는 예비비를 잡지 않습니다`}
        </p>
      </Hero>


      {/* 내가 부를 가견적 — 숨고·카톡에 보낼 금액. 4단계 '내가 부른 금액'과 같은 값 */}
      <Card id="estimate-price" className="scroll-mt-24 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-base font-bold text-ink">내가 부를 금액 정하기</p>
          <span className="rounded-md bg-brand-soft px-1.5 py-0.5 text-2xs font-semibold text-brand-strong">{isSoomgo ? '숨고·카톡에 보낼 금액' : '카톡·문자로 보낼 금액'}</span>
        </div>
        <div className="mt-1.5 flex items-end gap-2">
          <input
            inputMode="numeric"
            aria-label="내가 부를 가견적(만원)"
            value={called.draft}
            onChange={(e) => called.commit(e.target.value)}
            onBlur={() => called.settle()}
            className="num min-h-12 w-full min-w-0 border-b-2 border-slate-200 bg-transparent pb-1 text-right text-[1.875rem] font-black leading-none tracking-tight text-ink outline-none placeholder:text-slate-500 focus:border-brand"
            placeholder={String(called.appPrice)}
          />
          <span className="shrink-0 pb-1.5 text-sm font-medium text-ink-3">만원</span>
        </div>
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {[-10, -5, 5, 10].map((d) => (
            <SmallButton
              key={d}
              className="min-w-0 whitespace-nowrap px-1"
              onClick={() => called.commit(String(Math.max(0, called.effective + d)))}
              aria-label={`가견적 ${d > 0 ? '플러스' : '마이너스'} ${Math.abs(d)}만원`}
            >
              {d > 0 ? `+${d}` : d}만
            </SmallButton>
          ))}
        </div>
        <div className="mt-1.5">
          <SmallButton
            variant={called.noCalled ? 'soft' : 'white'}
            className="w-full whitespace-nowrap"
            disabled={called.noCalled}
            onClick={() => {
              called.reset();
              showToast(`앱 계산가 ${called.appPrice.toLocaleString('ko-KR')}만원으로 되돌렸습니다`);
            }}
          >
            앱 계산가로 되돌리기
          </SmallButton>
        </div>
        <p className="mt-2 text-xs font-medium leading-5 text-ink-3">
          앱 계산가 <b className="num text-ink-2">{n(called.appPrice)}만원</b>
          {calc.adjustmentTotal ? ` (답사 변동 ${calc.adjustmentTotal > 0 ? '+' : ''}${calc.adjustmentTotal}만 반영)` : ''} · 바꾸면 남는 돈과 <b className="text-ink-2">4단계 금액 판단</b>, 견적서 금액이 같이 바뀝니다. 금액은 여기서만 바꿉니다.
        </p>
      </Card>

      {/* 라운드202: 부대비용·항목 편집을 복사보다 먼저 — 복사한 뒤 금액을 바꾸면
          손님에게 보낸 글과 장부 금액이 어긋나는 사고를 막는다 */}
      <div id="estimate-costs" className="scroll-mt-24 space-y-4">
        <SiteCostCard verify={verify} c={c} update={update} showToast={showToast} />
        <LineEditor c={c} update={update} calc={calc} showToast={showToast} />
      </div>

      {/* 견적 발송 보낼 글 — 숨고 요청서면 숨고용, 일반 문의면 고객님/사장님 호칭으로 */}
      <Card id="estimate-send" className="scroll-mt-24 p-3.5" data-testid="quote-msg-card">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-base font-bold text-ink">{msgTitle}</p>
            <p className="mt-0.5 text-xs font-medium leading-5 text-ink-3">{msgHint}</p>
          </div>
          <Copy className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
        </div>
        <pre
          data-testid="sugo-msg"
          className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 px-3 py-2.5 text-sm font-medium leading-6 text-ink-2 ring-1 ring-slate-200"
        >
          {sugoMsg}
        </pre>
        {!msgGate.ok ? (
          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium leading-5 text-amber-900 ring-1 ring-amber-200" role="alert">
            아직 보낼 수 없습니다 — {msgGate.missing.join(' ')}
          </p>
        ) : null}
        {calc.sizeUnknown ? (
          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium leading-5 text-amber-900 ring-1 ring-amber-200">
            규모 미정 — 지금 금액은 규모를 가정한 추정입니다. 몇 평인지 먼저 확인하세요.
          </p>
        ) : null}
        <BigButton
          className="mt-2 w-full"
          disabled={!msgGate.ok}
          onClick={() => copyGuardedText(sugoMsg, showToast, isSoomgo ? '숨고 견적 글을 복사했습니다' : '견적 글을 복사했습니다')}
        >
          <Copy className="h-5 w-5" /> {isSoomgo ? '숨고 글 복사' : '견적 글 복사'}
        </BigButton>
        <p className="mt-1.5 text-xs font-medium leading-5 text-ink-3">손님에게 보이는 글입니다 — 원가·남는 돈·소개비는 넣지 않습니다. 복사한 뒤 카톡·문자에 붙여넣으세요. 다른 손님 글은 6단계 문서에 모아 두었습니다.</p>
      </Card>

      {calc.isBid ? (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium leading-5 text-amber-900 ring-1 ring-amber-200">
          공고 수주금액 {calc.bidPriceMan.toLocaleString('ko-KR')}만 → 실행원가 하한 {calc.bidCostFloor.toLocaleString('ko-KR')}만(80%).
          <span className="mt-0.5 block font-semibold text-amber-800">
            관공서 공고는 설계내역서·물량 확인 전까지 실행원가를 수주금액의 ~80%로 넉넉히 잡습니다.
          </span>
        </p>
      ) : null}

      <Card className={cx('mt-2 p-4', calc.isBelowBreakEven && 'ring-1 ring-rose-200')}>
        <IntervalCard c={c} calc={calc} update={update} />

        <div className="mt-2 grid grid-cols-3 gap-1.5">
          <Metric label="기본 원가" value={calc.totalDirectCost} />
          <Metric label="남는 돈 (넉넉히 잡아도)" value={calc.netProfitBuffered} tone={calc.netProfitBuffered > 0 ? 'good' : 'bad'} />
          <Metric label="예비비" value={calc.costBuffer} tone="warn" unit="만" />
        </div>

        <div className="mt-3 flex gap-2 rounded-xl bg-slate-50 px-3 py-2.5">
          <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
          <p className="text-sm leading-5 text-ink-2">{calc.targetSummary}</p>
        </div>

        {calc.adjustmentTotal !== 0 ? (
          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium leading-5 text-amber-800">
            현장 변동 {calc.adjustmentTotal > 0 ? '+' : ''}
            {calc.adjustmentTotal}만원 반영됨 · 처음 {Math.round(calc.baseClientPrice).toLocaleString('ko-KR')}만 → 지금{' '}
            {Math.round(calc.clientPrice).toLocaleString('ko-KR')}만
          </p>
        ) : null}

        {calc.isBelowBreakEven ? (
          <div className="mt-3">
            <WarningBox tone="bad" title="이 가격이면 손해입니다">
              원가 {Math.round(calc.totalDirectCost)}만원보다 손님 가격가 낮습니다. 권장가{' '}
              <span className="font-bold">{calc.suggestedPrice}만원</span>으로 올리거나, 수익 탭에서 비용을 줄이세요.
            </WarningBox>
          </div>
        ) : null}

        {calc.isUncertain ? (
          <div className="mt-3">
            <WarningBox>
              아직 모르는 것: {calc.missingInfos.join(', ')} — 이 상태로 금액을 확정하면 나중에 손해를 볼 수 있습니다.
            </WarningBox>
          </div>
        ) : null}

        <Details label="첫 통화 때 물어볼 3가지" className="mt-4">
          <ol className="list-decimal space-y-1 pl-5">
            {firstCallQuestions(c, parseInput(`${c.rawInput} ${c.notes}`)).map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ol>
        </Details>

        <Details label={ref.headingLabel || `비슷한 실제 사례 보기 (${ref.items.length}건)`} className="mt-2">
          <div className="space-y-2">
            <p className="text-sm font-semibold leading-5 text-ink-2">{ref.summary}</p>
            {ref.statsText ? <p className="text-sm font-bold leading-5 text-ink">{ref.statsText}</p> : null}
            {ref.basis ? <p className="text-xs font-medium leading-5 text-ink-3">{ref.basis}</p> : null}
            {ref.verdict ? <Pill tone={ref.verdict.tone}>{ref.verdict.text}</Pill> : null}
            {ref.items.map((r) => (
              <div key={r.id} data-similar-case className={cx('rounded-xl bg-white p-3 ring-1', r.own ? 'ring-brand/30' : 'ring-slate-100')}>
                <div className="flex items-start justify-between gap-2">
                  <p className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-ink">
                    {r.own ? <span className="shrink-0 rounded bg-brand-soft px-1.5 py-0.5 text-xs font-semibold text-brand-strong">우리 현장</span> : null}
                    <span className="min-w-0">{r.title}</span>
                  </p>
                  <p className="num shrink-0 text-sm font-semibold text-ink">
                    {r.low === r.high ? r.low : `${r.low}~${r.high}`}만
                  </p>
                </div>
                <p className="text-xs text-ink-3">
                  {[r.tierLabel, r.tradeLabel, r.sizeLabel || (r.size ? `${r.size}${r.unit}` : ''), r.perPyungLabel || '', r.regionLabel, r.scopeLabel, r.placeLabel, r.wasteLabel, r.subsidyLabel, r.gradeLabel, r.ratioLabel].filter(Boolean).join(' · ')}
                </p>
                <p className="text-xs text-ink-3">{r.note}</p>
                <p className="text-2xs text-ink-4">{r.source}</p>
              </div>
            ))}
            {ref.items.length ? (
              <p className="text-sm text-slate-600">
                우리 견적 {ref.price}만원 (부가세 별도 기준) · 사례 금액은 평수·범위가 달라 그대로 비교하면 안 됩니다
              </p>
            ) : null}
            <p className="text-xs text-slate-500">
              사례 출처·등급은 카드마다 표시했습니다. 범위미기록·시세 참고 사례는 금액 비교에 주의하세요.
            </p>
          </div>
        </Details>
      </Card>


      {/* 2. 스타일·자재 — 마감 공종만 */}
      {showStyleCard ? (
      <Fold label={styleTitle} hint={styleSubtitle}>
      <div className="space-y-3">
          {showMood ? (
          <>
          <div>
            <p className="text-sm font-semibold text-ink-2">어떤 분위기로 할까요?</p>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              {DESIGN_PRESETS.map((p, idx) => {
                const on = design.presetId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => update({ design: { ...c.design, preset: p.id } })}
                    className={cx(
                      'rounded-xl p-2.5 text-left transition',
                      DESIGN_PRESETS.length % 2 === 1 && idx === DESIGN_PRESETS.length - 1 ? 'col-span-2' : '',
                      on ? 'bg-brand-soft ring-2 ring-brand' : 'bg-slate-50 ring-1 ring-slate-200/60 active:bg-slate-100'
                    )}
                  >
                    <span className="flex items-center gap-1">
                      {(p.palette || []).map((color) => (
                        <span
                          key={color}
                          className="h-5 w-5 rounded-full ring-1 ring-black/5"
                          style={{ background: color }}
                        />
                      ))}
                      {on ? <Check className="ml-auto h-4 w-4 text-brand-strong" strokeWidth={3} /> : null}
                    </span>
                    <span className={cx('mt-1.5 block text-sm font-bold', on ? 'text-brand-strong' : 'text-ink')}>
                      {p.label}
                    </span>
                    <span className="mt-0.5 block text-xs leading-5 text-ink-3">{p.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <Field
            label="손님이 한 말 / 참고 사진 키워드"
            hint="예) 밝은 우드, 호텔처럼, 그냥 깔끔하게 — 이 말로 등급을 다시 고릅니다."
          >
            <div className="flex gap-1.5">
              <TextInput
                value={c.design?.keywords || ''}
                onChange={(e) => update({ design: { ...c.design, keywords: e.target.value } })}
                placeholder="예) 밝은 우드, 호텔식으로"
              />
              <SmallButton
                variant="brand"
                className="shrink-0"
                aria-label="키워드로 등급 고르기"
                onClick={() => {
                  const next = translateDesign({ ...c, design: { ...c.design, preset: '' } });
                  update({ design: { ...c.design, preset: next.presetId } });
                  showToast(`“${next.preset.label}” 등급으로 골랐습니다`);
                }}
              >
                <Sparkles className="h-5 w-5" />
              </SmallButton>
            </div>
          </Field>
          </>
          ) : null}

          {/* 추천 자재 세트 — 탭 한 번으로 견적·손님 견적서·발주 리스트가 함께 바뀐다 */}
          <div>
            <p className="text-sm font-semibold text-ink">추천 자재 세트</p>
            <p className="mt-0.5 text-xs font-medium text-ink-3">
              {showMood
                ? '손님이 “실속으로” “호텔처럼”이라고만 해도 여기서 고르면 됩니다. 가격·견적서 사양·업체별 발주가 같이 바뀝니다.'
                : '등급을 고르면 자재비·견적서 사양·업체별 발주가 같이 바뀝니다.'}
            </p>
            {msets ? (
              <div className="mt-1.5 space-y-1.5">
                {msets.map((set) => {
                  const on = mset?.id === set.id;
                  return (
                    <button
                      key={set.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        const prevMul = mset?.mul || 1;
                        const patch = { materialSet: set.id };
                        if (c.customClientPrice !== '' && c.customClientPrice !== null && c.customClientPrice !== undefined) {
                          const margin = Math.max(5, Math.min(60, Number(c.marginRate) || 20)) / 100;
                          const baseCost = Math.round(calc.materialTotal / prevMul);
                          const delta = Math.round((baseCost * (set.mul - prevMul)) / (1 - margin));
                          patch.customClientPrice = Math.max(0, Math.round(Number(c.customClientPrice) || 0) + delta);
                        }
                        update(patch);
                        showToast(`‘${set.label}’로 바꿨습니다 — 견적·견적서·발주 리스트를 함께 바꿨습니다`);
                      }}
                      className={cx(
                        'w-full rounded-xl p-3 text-left transition',
                        on ? 'bg-brand-soft ring-2 ring-brand' : 'bg-slate-50 ring-1 ring-slate-200/70 active:bg-slate-100'
                      )}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className={cx('text-sm font-bold', on ? 'text-brand-strong' : 'text-ink')}>
                          {set.label}
                          <span className="ml-1.5 rounded bg-white px-1 py-0.5 text-xs font-medium text-ink-3 ring-1 ring-slate-200">{set.tier}</span>
                        </span>
                        {on ? <Check className="h-4 w-4 shrink-0 text-brand-strong" strokeWidth={3} /> : <span className="text-2xs font-medium text-ink-3">탭해서 선택</span>}
                      </span>
                      <span className="mt-0.5 block text-xs font-medium text-ink-3">{set.brand} · {set.pick}</span>
                      <span className="mt-1 block space-y-0.5">
                        {specLinesFor(set).map((sp, i) => (
                          <span key={i} className="block text-xs font-semibold leading-4 text-ink-2">· {sp}</span>
                        ))}
                      </span>
                      <span className="mt-1.5 flex gap-1 rounded-lg bg-amber-50 px-2 py-1.5 text-xs font-medium leading-5 text-amber-900">
                        <Info className="mt-0.5 h-3 w-3 shrink-0" /> {set.tip}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="mt-1.5 rounded-xl bg-slate-50 px-3 py-2.5 text-xs font-medium text-ink-3">
                이 공종은 자재 등급 선택이 없습니다(인력·처리 중심). 공종을 바꾸면 추천 세트가 나옵니다.
              </p>
            )}
          </div>

          {showBrand ? (
            <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
              <p className="text-2xs font-semibold text-ink-2">브랜드별 기준 가격 (참고 · 부가세 별도)</p>
              <div className="mt-1 space-y-0.5">
                {brandRows().map((b) => (
                  <div key={b.label} className="flex items-baseline justify-between gap-2 py-0.5 text-xs leading-4">
                    <span className="min-w-0 font-semibold text-ink-2">
                      {b.label}
                      <span className="ml-1 text-ink-4">· {b.note}</span>
                    </span>
                    <span className="shrink-0 font-bold text-ink">{b.price}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="rounded-xl bg-slate-50 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 truncate text-sm font-semibold text-ink">
                {mset ? mset.label : design.preset.label} · {scopeMode ? '포함 공종 전체' : info.short} 자재
              </p>
              {design.gradeRate > 0 ? (
                <Pill tone="warn">권장 +{design.gradeRate}%</Pill>
              ) : (
                <Pill tone="plain">추가 없음</Pill>
              )}
            </div>
            <ul className="mt-2 space-y-1.5">
              {(selectedSpec && selectedSpec.length ? selectedSpec : mset ? mset.spec : design.combo).map((s, i) => (
                <li key={i} className="flex gap-1.5 text-sm leading-5 text-ink-2">
                  <span aria-hidden className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-slate-300" />
                  <span>{s}</span>
                </li>
              ))}
            </ul>
            {design.gradeRate > 0 ? <p className="mt-2 text-xs leading-5 text-ink-3">{design.gradeNote}</p> : null}
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <SmallButton
                onClick={() => {
                  const gate = docGate(c, calc, 'material');
                  if (!gate.ok) { showToast(gate.missing[0] || '자재 규격을 복사할 수 없습니다'); return; }
                  copyVendorText(
                    materialSpecText(c, calc, `${mset ? mset.label : design.preset.label} (${scopeMode ? '집 전체' : info.short})`, (selectedSpec && selectedSpec.length ? selectedSpec : mset ? mset.spec : design.combo)),
                    showToast
                  );
                }}
              >
                <Copy className="h-4 w-4" /> 자재 복사
              </SmallButton>
              {design.gradeRate > 0 ? (
                <SmallButton
                  variant="brand"
                  onClick={() => {
                    const amount = Math.max(
                      1,
                      Math.round((Math.round(calc.baseClientPrice) * design.gradeRate) / 100)
                    );
                    const before = Math.round(calc.clientPrice);
                    update({
                      changeLogs: [
                        ...(Array.isArray(c.changeLogs) ? c.changeLogs : []),
                        {
                          id: `chg-${Date.now()}`,
                          item: gradeChangeLabel(design.preset.label),
                          reason: gradeChangeReason(design.preset.label, design.gradeRate),
                          amount,
                          type: 'increase',
                          days: 0,
                          photo: false,
                          agreed: false,
                          at: kstToday(),
                          before,
                          after: before + amount,
                          source: 'quick',
                        },
                      ],
                    });
                    showToast(`+${design.gradeRate}% (${amount}만원)를 견적에 넣었습니다`);
                  }}
                >
                  +{design.gradeRate}% 넣기
                </SmallButton>
              ) : null}
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold text-ink">추가 디테일 · 레퍼런스</p>
            <p className="mb-1.5 mt-0.5 text-xs leading-4 text-ink-3">
              손님이 원하는 마감을 글로 적거나 사진을 올리세요. 키워드를 읽어 <b className="text-ink-2">공정 추가비(+%)·추가 일수</b>로 자동 계산합니다.
            </p>
            <TextArea
              rows={2}
              value={c.design?.customDetails || ''}
              onChange={(e) => update({ design: { ...(c.design || {}), customDetails: e.target.value } })}
              placeholder="예) 아치 게이트, 라인조명, 우드 템바보드, 대형 포세린, 실링팬 보강"
              aria-label="추가 디테일 입력"
            />
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {DETAIL_LIBRARY.slice(0, 10).map((d) => {
                const on = (c.design?.details || []).includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      update({
                        design: {
                          ...(c.design || {}),
                          details: on ? (c.design.details || []).filter((x) => x !== d.id) : [...(c.design?.details || []), d.id],
                        },
                      })
                    }
                    className={cx(
                      'rounded-lg px-2 py-1 text-2xs font-semibold transition',
                      on ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-300' : 'bg-slate-100 text-ink-2 active:bg-slate-200'
                    )}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>

            <label className="mt-2 flex min-h-12 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-ink-2 active:bg-slate-50">
              <Camera className="h-4 w-4" /> 참고 사진 올리기 ({(c.design?.refPhotos || []).length}/3)
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                aria-label="디테일 참고 사진"
                onChange={async (e) => {
                  const files = Array.from(e.target.files || []).slice(0, 3 - (c.design?.refPhotos || []).length);
                  const thumbs = usableThumbs(await Promise.all(files.map((f) => fileToThumb(f, THUMB_PHOTO))));
                  if (thumbs.length) update({ design: { ...(c.design || {}), refPhotos: [...(c.design?.refPhotos || []), ...thumbs].slice(0, 3) } });
                  showToast(photoAttachToast(thumbs.length, files.length - thumbs.length, '참고 사진'));
                  e.target.value = '';
                }}
              />
            </label>
            {(c.design?.refPhotos || []).length ? (
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {(c.design?.refPhotos || []).map((ph, i) => (
                  <div key={i} className="relative overflow-hidden rounded-lg bg-slate-100">
                    <img src={ph.dataUrl} alt={ph.name || '참고'} className="h-16 w-full object-cover" />
                    <DeleteIconButton
                      label="참고 사진 삭제"
                      onClick={() => update({ design: { ...(c.design || {}), refPhotos: (c.design.refPhotos || []).filter((_, idx) => idx !== i) } })}
                      className="absolute right-0.5 top-0.5"
                    />
                  </div>
                ))}
              </div>
            ) : null}

            {design.detailRows.length ? (
              <div className="mt-2 space-y-1">
                {design.detailRows.map((d) => {
                  const base = Math.round((calc.laborTotal || 0) + (calc.materialTotal || 0));
                  const amount = Math.max(1, Math.round((base * d.rate) / 100));
                  return (
                    <div key={d.id} className="flex items-center justify-between gap-2 rounded-lg bg-amber-50 px-2.5 py-1.5">
                      <span className="min-w-0 text-xs font-medium text-amber-900">{d.label}</span>
                      <span className="shrink-0 text-2xs font-semibold text-amber-800">
                        +{d.rate}% · 약 {amount}만 · +{d.days}일
                      </span>
                    </div>
                  );
                })}
                <p className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-2xs font-semibold text-ink-2">
                  합계 +{design.rate}% · 공사 기간 +{design.days}일 → 견적에 반영됩니다
                </p>
              </div>
            ) : (
              <p className="mt-2 text-xs font-medium leading-5 text-ink-3">아직 추가한 디테일이 없습니다. 위 칩을 누르거나 글로 적어보세요.</p>
            )}
          </div>

          {design.rate > 0 ? (
            <WarningBox title={`견적 +${design.rate}% · 공사 기간 +${design.days}일`}>{design.notice}</WarningBox>
          ) : null}

          <Details label="손님에게 다시 확인할 것">
            <ol className="list-decimal space-y-2 pl-4 text-sm leading-6">
              {design.questions.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ol>
          </Details>
        </div>
      </Fold>
      ) : null}

      <Fold label="전문가 눈으로 다시 보기 · 시세·숨은 함정" hint="전문가 눈으로 다른 업체 가격·추가비가 붙을 걱정·계약 방어를 따로 봅니다">
        <VerifyCard verify={verify} calc={calc} c={c} update={update} showToast={showToast} completedCases={completedCases} />
      </Fold>

      <Fold label="점포철거비 지원금" hint="손님이 공단에서 돌려받는 돈 — 상가·철거 현장만">
        <SubsidyCard c={c} update={update} showToast={showToast} onOpenDoc={onGoDoc} />
      </Fold>
    </div>
  );
}

const n = (v) => Math.round(Number(v) || 0).toLocaleString('ko-KR');

function VerifyCard({ verify, calc, c, update, showToast, completedCases = [] }) {
  const audit = useMemo(() => expertAudit(c, calc, completedCases, c?.expertAudit), [c, calc, completedCases]);
  const { aiOn, busy, retry } = useExpertAudit(c, calc, update);
  const market = audit.market;
  const tone = market.verdict.tone === 'ok' ? 'good' : market.verdict.tone === 'bad' ? 'bad' : market.verdict.tone === 'info' ? 'info' : 'warn';
  const marker = Math.max(0, Math.min(100, market.posPct));
  const diff = market.ours - market.avg;

  return (
    <Card className="overflow-hidden">
      <div className="flex items-start justify-between gap-2 px-4 pt-4">
        <div>
          <p className="flex items-center gap-1.5 text-lg font-bold tracking-tight text-ink">
            <ShieldCheck className="h-5 w-5 text-slate-900" strokeWidth={2.4} />
            전문가 눈으로 다시 보기 리포트
          </p>
          <p className="mt-0.5 text-xs font-medium leading-4 text-ink-3">
            20년 차 현장 감리·제3자 검증 — <b className="text-ink-2">다른 업체 가격·숨은 함정·계약 방어</b>를 따로 봅니다
          </p>
        </div>
        <Pill tone={tone}>{market.verdict.label}</Pill>
      </div>

      <div className="px-4 pb-4 pt-3">
        <div
          className={cx(
            'rounded-2xl px-3.5 py-3',
            tone === 'good' ? 'bg-emerald-50' : tone === 'bad' ? 'bg-rose-50' : tone === 'info' ? 'bg-blue-50' : 'bg-amber-50'
          )}
        >
          <p className="text-base font-bold leading-6 text-ink">{audit.headline}</p>
          <p className="mt-0.5 text-xs font-medium leading-5 text-ink-2">{audit.summary}</p>
          {audit.market.comment ? (
            <p className="mt-1.5 rounded-lg bg-white/70 px-2.5 py-1.5 text-xs font-medium leading-5 text-ink-2">🤖 {audit.market.comment}</p>
          ) : null}
        </div>

        {/* ① 다른 업체가 부르는 가격과 비교 — 실제 견적 419건 기준 */}
        <div className="mt-3 rounded-2xl bg-slate-50 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-ink">① 다른 업체가 부르는 가격과 비교</p>
            <span className="rounded-md bg-white px-1.5 py-0.5 text-2xs font-medium text-ink-3">실제 견적 419건 기준</span>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
            {[
              { label: '시장 최저', value: market.low },
              { label: '시장 평균', value: market.avg },
              { label: '시장 고급', value: market.high },
            ].map((x) => (
              <div key={x.label} className="rounded-xl bg-white px-1 py-1.5 ring-1 ring-slate-200">
                <p className="text-2xs font-medium text-ink-3">{x.label}</p>
                <p className="num mt-0.5 text-[0.9375rem] font-bold text-ink">
                  {n(x.value)}
                  <span className="ml-0.5 text-2xs font-medium text-ink-3">만</span>
                </p>
              </div>
            ))}
          </div>

          <div className="relative mt-3 h-2.5 rounded-full bg-gradient-to-r from-emerald-200 via-amber-200 to-rose-200">
            <span
              className="absolute -top-1 h-[18px] w-[3px] -translate-x-1/2 rounded bg-ink shadow"
              style={{ left: `${marker}%` }}
              title={`우리 견적 ${n(market.ours)}만`}
            />
          </div>
          <div className="mt-1 flex justify-between text-xs font-medium text-ink-3">
            <span>최저 {n(market.low)}</span>
            <span>평균 {n(market.avg)}</span>
            <span>고급 {n(market.high)}</span>
          </div>

          <p className="mt-2 text-xs font-semibold text-ink">
            우리 견적 {n(market.ours)}만원 · 시장 평균 대비 {diff === 0 ? '같음' : `${diff > 0 ? '+' : ''}${n(diff)}만`}
          </p>
          <p className="mt-0.5 text-xs font-medium leading-5 text-ink-2">{market.verdict.text}</p>
          <p className="mt-1 text-xs font-medium leading-5 text-ink-3">
            사례 {market.sample}건{market.ownCount ? ` (우리 완료 ${market.ownCount}건 포함)` : ''} · 419건 실견적 DB와 2026 지역 시세에서 이 공종·규모로 추린 범위
          </p>
        </div>

        {/* ② 숨은 함정 걱정거리 감사 */}
        <div className="mt-3">
          <p className="text-sm font-semibold text-ink">② 숨은 함정 걱정거리 감사</p>
          <p className="mt-0.5 text-xs font-medium leading-5 text-ink-3">
            이 현장 조건(연식·층수·엘베·공종)에서 가견적에 안 잡혔을 확률이 높은 추가 비용입니다. 하나라도 터지면 남는 돈이 그대로 날아갑니다.
          </p>
          <div className="mt-1.5 space-y-1.5">
            {audit.risks.map((r) => (
              <div key={r.id} data-testid="risk-item" className="rounded-xl bg-white px-3 py-2.5 ring-1 ring-slate-200">
                <p className="flex items-start gap-1.5 text-xs font-semibold leading-5 text-ink">
                  <AlertTriangle
                    className={cx('mt-0.5 h-4 w-4 shrink-0', r.severity === 'high' ? 'text-rose-600' : r.severity === 'mid' ? 'text-amber-700' : 'text-slate-500')}
                    strokeWidth={2.6}
                  />
                  <span className="min-w-0">{r.title}</span>
                </p>
                {r.cost ? <p className="mt-1 rounded-md bg-rose-50 px-1.5 py-0.5 text-2xs font-semibold leading-4 text-rose-700">예상 추가 {r.cost}</p> : null}
                <p className="mt-1 text-xs font-medium leading-5 text-ink-2">{r.why}</p>
                {r.action ? <p className="mt-1 text-xs font-semibold leading-5 text-brand-strong">→ {r.action}</p> : null}
              </div>
            ))}
          </div>
        </div>

        {/* ③ 계약 방어 */}
        <div className="mt-3 rounded-2xl bg-slate-900 p-3 text-white">
          <p className="text-sm font-bold">③ 계약 방어 — 첫 통화·계약서에 이 한 줄</p>
          <ul className="mt-1.5 space-y-1.5">
            {audit.contract.map((t, i) => (
              <li key={i} className="flex gap-1.5 text-xs font-semibold leading-5 text-slate-100">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-white/70" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="text-2xs font-medium text-ink-3">
            {audit.source === 'ai' ? (
              <span className="text-brand-strong">🤖 AI로 다시 보기 반영{busy ? ' 중' : ''}</span>
            ) : aiOn ? (
              <span>{busy ? 'AI로 다시 보기 중…' : '앱 규칙 기준'}</span>
            ) : (
              '공종·현장 조건별 감리 기준'
            )}
          </p>
          {aiOn ? (
            <button type="button" onClick={retry} className="inline-flex min-h-12 shrink-0 items-center px-2 text-sm font-semibold text-brand-strong underline underline-offset-2">
              AI로 다시 검증
            </button>
          ) : null}
        </div>

        <p className="mt-1 text-2xs text-ink-4">
          근거: 2026 하반기 대한건설협회 노임(철거공 261,108원·타일공 294,379원) · 2026.1.1 건설폐기물 중간처리단가(혼합 72,721원/톤·폐보드 192,887원/톤) · 우리 실견적 419건 DB
        </p>
      </div>
    </Card>
  );
}

// 구간 추정 카드 — 큰 숫자 + 막대. 자주 나오는 범위·드문 경우까지 넓힌 범위·신뢰도.
// 숫자 약속(몇 곳 중 몇 곳)은 하지 않는다 — 상태 연동 문구(iv.notes)로 대신한다 (라운드34).
// 확인 질문에 답하면 구간이 좁아지는 것을 같은 자리에서 보여준다. 손님 문서에는 넣지 않는다.

// 보내기 전 확인할 것 — 미답을 한 카드에 모으고 각 항목에 답/이동 버튼 (라운드13, 게이트는 그대로)
function CheckCard({ c, calc, update, onGoInfo, showToast }) {
  const iv = calc.interval;
  const demo = calc.trade === 'demolition';
  const demoPatch = (patch) => update && update({ demolition: { ...(c.demolition || {}), ...patch } });
  const surveyPatch = (patch) => update && update({ survey: { ...(c.survey || {}), ...patch } });
  // 식별 퍼널 실측 (정확도 2단계) — 철거 질문 답도 기록한다(예전에는 시공
  // 질문만 쌓여 기간·범위 응답률을 잴 수 없었다). '대충 골랐어요' 토글이
  // 켜진 채 답하면 guessed로 적고, 완료 판정·금액 계산은 그대로다.
  const [guessed, setGuessed] = useState(false);
  const applyAnswer = (axis, rawValue, answer, patch, extra = {}) => {
    const event = {
      type: 'identify', caseId: c.id, axis, trade: calc.trade,
      value: funnelValue(rawValue, guessed), answer, stage: 'prelim',
      amountMan: Math.round(calc.clientPrice || 0),
      rangeLowMan: calc.interval?.typicalLow, rangeHighMan: calc.interval?.typicalHigh,
      ...extra,
    };
    delete event.keepGuessed;
    recordFunnel(event);
    if (!extra.keepGuessed) setGuessed(false);
    update && update({ ...patch, ...funnelCasePatch(c, event) });
  };
  const answerScope = (scopeKind) => {
    const patch = { demolition: { ...(c.demolition || {}), ...(scopeKind === 'unknown'
      ? { scopeKind: 'unknown', scopeConfirmed: false }
      : { scopeKind, scopeConfirmed: true, scope: scopeKind === 'restore' ? 'restore' : 'partial' }) } };
    if (!scopeKind) return update && update(patch);
    return applyAnswer('scope', scopeKind === 'unknown' ? 'unknown' : 'answered', scopeKind, patch);
  };
  const answerBreaking = (breaking) => {
    const patch = { demolition: { ...(c.demolition || {}), breaking } };
    if (!breaking) return update && update(patch);
    return applyAnswer('breaking', breaking === 'unknown' ? 'unknown' : 'answered', breaking, patch);
  };
  const answerDuration = (durationKind) => {
    const patch = { calibrationVersion: Math.max(3, c.calibrationVersion || 1), demolition: { ...(c.demolition || {}), durationKind } };
    if (!durationKind) return update && update(patch);
    return applyAnswer('duration', durationKind === 'unknown' ? 'unknown' : 'answered', durationKind, patch);
  };
  const answerWaste = (basis) => {
    const patch = { survey: { ...(c.survey || {}), wasteBasis: basis, wasteIncluded: basis === 'included', wasteExcluded: basis === 'excluded', wasteAutoFilled: false } };
    if (!basis) return update && update(patch);
    return applyAnswer('waste', basis === 'unknown' ? 'unknown' : 'answered', basis, patch);
  };
  const answerSubsidy = (subsidyBasis) => {
    const patch = { survey: { ...(c.survey || {}), subsidyBasis } };
    if (!subsidyBasis) return update && update(patch);
    return applyAnswer('subsidy', subsidyBasis === 'unknown' ? 'unknown' : 'answered', subsidyBasis, patch);
  };
  const answerBaseline = (restoreBaseline) => {
    const patch = { demolition: { ...(c.demolition || {}), ...(restoreBaseline === 'unknown'
      ? { restoreBaseline: 'unknown' }
      : { restoreBaseline, restoreScopeChecked: true, scopeKind: 'restore', scopeConfirmed: true, scope: 'restore' }) } };
    if (!restoreBaseline) return update && update(patch);
    return applyAnswer('restoreBaseline', restoreBaseline === 'unknown' ? 'unknown' : 'answered', restoreBaseline, patch);
  };
  // 식별 게이트 표시는 docGate·신호등과 같은 단일 판정(place.js)을 본다 (라운드32~33).
  const idGate = identifyGate(c, calc.trade, calc);
  const { placeGate, wasteGate, subsidyGate, baselineGate, unknown } = idGate;
  const answerPlace = (place) => {
    const patch = place === 'unknown' ? { place: '', placeAnswer: 'unknown' } : { place, placeAnswer: place };
    if (!place) return update && update(patch);
    return applyAnswer('place', place === 'unknown' ? 'unknown' : 'answered', place, patch);
  };
  const restoreGate =
    demo && /원상복구|원복/.test(`${c.notes || ''} ${c.rawInput || ''}`) && /가벽|텍스|샷시/.test(`${c.notes || ''} ${c.rawInput || ''}`)
    && c.demolition?.scopeConfirmed !== true && c.demolition?.restoreScopeChecked !== true;
  // 질문 순서 고정 (라운드33): 장소→범위→기준선→폐기물→지원금→기간→파쇄.
  // 꼭 축(게이트)은 따로 블록으로, 참고 질문은 interval 목록에서 같은 순서로 온다.
  const questions = (iv?.questions || []).filter((q) => !(placeGate && q.id === 'place') && !(wasteGate && q.id === 'waste') && !(subsidyGate && q.id === 'subsidy') && !(baselineGate && q.id === 'restoreBaseline'));
  const qById = Object.fromEntries(questions.map((q) => [q.id, q]));
  const coherence = c.coherenceAck === coherenceSignature(c, calc) ? [] : coherenceIssues(c, calc);
  const mustCount = (c.scopeCheck?.question ? 1 : 0) + (c.scaleWarning ? 1 : 0) + (placeGate ? 1 : 0) + (wasteGate ? 1 : 0) + (subsidyGate ? 1 : 0) + (restoreGate ? 1 : 0) + (baselineGate ? 1 : 0) + coherence.length + (calc.sizeUnknown ? 1 : 0);
  // 시공 질문도 개수·배지에 센다 (라운드34 교차검수 P1) — 예전에는 도배 바탕·
  // 욕실 방식 질문이 떠 있어도 '확인 끝' 배지가 떴다.
  const constructionQ = constructionQuestions(c, calc.trade);
  const refCount = questions.filter((q) => q.id !== 'size').length + constructionQ.unansweredCount;
  const count = mustCount + refCount;
  const constructionActions = [
    'wpTier:basic', 'wpTier:mid', 'wpTier:full', 'wpMold',
    'bathMethod:full', 'bathMethod:overlay', 'bathMethod:tileOnly', 'bathMethod:fixtureOnly',
    'bathPremium', 'bathPartialWaterproof',
    'bathInclude:demolition', 'bathInclude:waterproof', 'bathInclude:waste',
    'sharedDemolition:included', 'sharedDemolition:separate',
    'sharedKitchenDemolition:included', 'sharedKitchenDemolition:separate',
    'kitchenLength:2.4', 'kitchenLength:3.2', 'kitchenLength:3.6', 'kitchenLength:4.2',
    'bathArea:3.6', 'bathArea:4.5', 'bathArea:6',
  ];
  // 큰 금액 변동 버튼의 답별 금액 미리보기 — 부른 금액·직접 입력가가 있으면 숨긴다.
  const constructionPreview = useMemo(() => {
    if (!constructionQ.hasConstructionQ) return null;
    if (c.calledPrice !== null && c.calledPrice !== undefined && String(c.calledPrice).trim() !== '') return null;
    if (c.customClientPrice !== null && c.customClientPrice !== undefined && String(c.customClientPrice).trim() !== '') return null;
    return constructionPricePreview(c, computeEstimate, constructionActions);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c, constructionQ.hasConstructionQ]);
  // 폐기물 답별 금액 미리보기 — 답의 무게를 보이게 한다 (라운드33 문구 명세).
  // 내가 부른 금액이 있으면 미리보기가 실제 금액과 어긋나므로 숨긴다.
  const wastePreview = useMemo(() => {
    if (!demo || !(wasteGate || qById.waste)) return null;
    if (c.calledPrice !== null && c.calledPrice !== undefined && String(c.calledPrice).trim() !== '') return null;
    if (c.customClientPrice !== null && c.customClientPrice !== undefined && String(c.customClientPrice).trim() !== '') return null;
    try {
      const variant = (basis) => Math.round(computeEstimate({
        ...c,
        survey: { ...(c.survey || {}), wasteBasis: basis, wasteIncluded: basis === 'included', wasteExcluded: basis === 'excluded' },
      }).suggestedPrice);
      return { included: variant('included'), excluded: variant('excluded') };
    } catch (e) {
      return null;
    }
  }, [c, demo, wasteGate, qById.waste]);
  // 한 번에 하나씩 펼치기 (라운드38) — 바꾸기로 다시 연 질문·시공 토글 그룹을 붙잡는다.
  const [openId, setOpenId] = useState('');
  // 기간 답별 금액 미리보기 (라운드11에서 구간 카드에 있던 것을 질문 카드로 이동 —
  // 기간 질문이 활성일 때만 보이게 해 한 번에 하나 원칙을 지킨다).
  const durationPreview = useMemo(() => {
    if (!qById.duration) return null;
    if (c.calledPrice !== null && c.calledPrice !== undefined && String(c.calledPrice).trim() !== '') return null;
    if (c.customClientPrice !== null && c.customClientPrice !== undefined && String(c.customClientPrice).trim() !== '') return null;
    try {
      const out = {};
      for (const kind of ['oneDay', 'twoDay', 'multiDay']) {
        const variant = { ...c, calibrationVersion: Math.max(3, c.calibrationVersion || 1), demolition: { ...(c.demolition || {}), durationKind: kind } };
        out[kind] = Math.round(computeEstimate(variant).suggestedPrice);
      }
      return out;
    } catch (e) {
      return null;
    }
  }, [c, qById.duration]);
  // 답한 것 목록 (라운드33 P2-9) — 잘못 누른 답을 되돌릴 수 있게 축별 현재 답+바꾸기.
  const answered = [];
  if (demo) {
    if (c.placeAnswer === 'commercial') answered.push(['장소', '가게(상가)예요', () => answerPlace(''), 'place']);
    else if (c.placeAnswer === 'residential') answered.push(['장소', '집이에요', () => answerPlace(''), 'place']);
    else if (unknown.place) answered.push(['장소', '아직 몰라요', () => answerPlace(''), 'place']);
    const scopeLabel = { fixture: '집기만 빼기', finish: '마감만 뜯기', strip: '다 뜯기만', restore: '원래대로 복구까지', structural: '건물 전체' }[c.demolition?.scopeKind];
    if (scopeLabel && c.demolition?.scopeConfirmed) answered.push(['범위', scopeLabel, () => demoPatch({ scopeKind: '', scopeConfirmed: false }), 'scope']);
    else if (unknown.scope) answered.push(['범위', '아직 몰라요', () => demoPatch({ scopeKind: '', scopeConfirmed: false }), 'scope']);
    if (c.demolition?.restoreBaseline === 'fixture') answered.push(['원복 기준', '배관·전기 자리까지 원래대로', () => demoPatch({ restoreBaseline: '' }), 'restoreBaseline']);
    else if (c.demolition?.restoreBaseline === 'finish') answered.push(['원복 기준', '벽·천장·바닥 마감만 원래대로', () => demoPatch({ restoreBaseline: '' }), 'restoreBaseline']);
    else if (unknown.baseline) answered.push(['원복 기준', '임대인한테 물어봐야 해요', () => demoPatch({ restoreBaseline: '' }), 'restoreBaseline']);
    if (c.survey?.wasteBasis === 'included' || c.survey?.wasteIncluded) answered.push(['폐기물', c.survey?.wasteAutoFilled ? '손님 글에서 읽었어요 — 우리가 다 치우는 걸로' : '우리가 다 치워요', () => answerWaste(''), 'waste']);
    else if (c.survey?.wasteBasis === 'excluded' || c.survey?.wasteExcluded) answered.push(['폐기물', c.survey?.wasteAutoFilled ? '손님 글에서 읽었어요 — 손님이 따로 치우는 걸로' : '손님이 따로 치워요', () => answerWaste(''), 'waste']);
    else if (unknown.waste) answered.push(['폐기물', '아직 몰라요 (포함으로 계산 중)', () => answerWaste(''), 'waste']);
    const subsidyLabel = { gross: '받아요 — 견적서엔 총액으로 적어요', net: '받아요 — 지원금 뺀 금액으로 이미 말했어요', none: '안 받아요', unknown: '아직 몰라요' }[c.survey?.subsidyBasis];
    if (subsidyLabel) answered.push(['지원금', subsidyLabel, () => answerSubsidy(''), 'subsidy']);
    const durationLabel = { oneDay: '하루면 끝나요', twoDay: '이틀쯤 걸려요', multiDay: '며칠 걸려요', unknown: '모르겠어요' }[c.demolition?.durationKind];
    if (durationLabel) answered.push(['기간', durationLabel, () => answerDuration(''), 'duration']);
    if (c.demolition?.breaking === 'yes') answered.push(['파쇄', '깨야 해요', () => answerBreaking(''), 'breaking']);
    else if (c.demolition?.breaking === 'no') answered.push(['파쇄', '안 깨요', () => answerBreaking(''), 'breaking']);
    else if (unknown.breaking) answered.push(['파쇄', '아직 몰라요', () => answerBreaking(''), 'breaking']);
  }
  // 시공 답도 답한 것 목록에 올린다 — 잘못 누른 바탕·방식을 되돌릴 수 있게.
  constructionQ.answered.forEach((entry) => {
    answered.push([entry.axis, entry.label, () => update && update(resetConstructionAnswer(c, entry.id)), entry.id]);
  });
  const hasConstructionQ = constructionQ.hasConstructionQ;
  if (!count && !answered.length && !c.scaleWarning && !hasConstructionQ) return null;
  const askCopy = (text) => (
    <SmallButton onClick={() => copyGuardedText(text, showToast, '물어볼 문자를 복사했습니다')}>
      <Copy className="h-4 w-4" /> 손님한테 물어볼 문자 복사
    </SmallButton>
  );
  const bigBtns = 'mt-2 grid gap-2 [&>button]:min-h-14 [&>button]:w-full [&>button]:text-base';
  const mustBlock = (title, sub, buttons) => (
    <div className="rounded-xl bg-amber-50 px-3 py-3">
      <p className="text-base font-bold leading-6 text-amber-900">{title}</p>
      {sub ? <p className="mt-0.5 text-sm font-medium leading-5 text-amber-800">{sub}</p> : null}
      <div className={bigBtns}>{buttons}</div>
    </div>
  );
  const scopeButtons = (
    <>
      <SmallButton onClick={() => answerScope('fixture')}>집기만 빼기 — 가구·집기만 내보내요</SmallButton>
      <SmallButton onClick={() => answerScope('finish')}>마감만 뜯기 — 벽지·장판·천장 같은 마감재만</SmallButton>
      <SmallButton onClick={() => answerScope('strip')}>다 뜯기만 — 전부 뜯고, 복구는 안 해요</SmallButton>
      <SmallButton onClick={() => answerScope('restore')}>원래대로 복구까지 — 뜯고 다시 맞춰놔요</SmallButton>
      <SmallButton onClick={() => answerScope('unknown')}>아직 몰라요</SmallButton>
    </>
  );
  const wasteButtons = (
    <>
      <SmallButton onClick={() => answerWaste('included')}>우리가 다 치워요 — 차량비 포함{wastePreview ? ` (약 ${wastePreview.included.toLocaleString('ko-KR')}만원)` : ''}</SmallButton>
      <SmallButton onClick={() => answerWaste('excluded')}>손님이 따로 치워요 — 차량비 뺌{wastePreview ? ` (약 ${wastePreview.excluded.toLocaleString('ko-KR')}만원)` : ''}</SmallButton>
      <SmallButton onClick={() => answerWaste('unknown')}>아직 몰라요</SmallButton>
    </>
  );
  const subsidyButtons = (
    <>
      <SmallButton onClick={() => answerSubsidy('gross')}>받아요 — 견적서엔 총액으로 적어요 (지원금은 따로 받아요)</SmallButton>
      <SmallButton onClick={() => answerSubsidy('net')}>받아요 — 지원금 뺀 금액으로 이미 말했어요</SmallButton>
      <SmallButton onClick={() => answerSubsidy('none')}>안 받아요</SmallButton>
      <SmallButton onClick={() => answerSubsidy('unknown')}>아직 몰라요</SmallButton>
    </>
  );
  const baselineButtons = (
    <>
      <SmallButton onClick={() => answerBaseline('fixture')}>배관·전기 자리까지 원래대로</SmallButton>
      <SmallButton onClick={() => answerBaseline('finish')}>벽·천장·바닥 마감만 원래대로</SmallButton>
      <SmallButton onClick={() => answerBaseline('unknown')}>임대인한테 물어봐야 해요</SmallButton>
    </>
  );
  const refBlock = (title, buttons) => (
    <div className="rounded-xl bg-slate-50 px-3 py-3">
      <p className="text-base font-bold leading-6 text-ink">{title}</p>
      <div className={bigBtns}>{buttons}</div>
    </div>
  );
  const durationButtons = (
    <>
      <span className="grid grid-cols-3 gap-2">
        {[
          ['oneDay', '하루', '하루면 끝나요'],
          ['twoDay', '이틀', '이틀쯤 걸려요'],
          ['multiDay', '며칠', '며칠 걸려요'],
        ].map(([value, label, sub]) => (
          <button
            key={value}
            type="button"
            onClick={() => answerDuration(value)}
            className="min-h-14 rounded-xl bg-white px-2 py-2 text-center ring-1 ring-slate-200 active:bg-brand-soft"
          >
            <span className="block text-base font-bold leading-5 text-ink">{label}</span>
            <span className="block text-xs font-medium leading-4 text-ink-3">{sub}</span>
            {durationPreview?.[value] > 0 ? (
              <span className="num mt-0.5 block text-sm font-semibold leading-5 text-ink-2">약 {durationPreview[value].toLocaleString('ko-KR')}만원</span>
            ) : null}
          </button>
        ))}
      </span>
      <SmallButton onClick={() => answerDuration('unknown')}>모르겠어요</SmallButton>
      <span className="text-sm font-medium leading-5 text-ink-3">뜯는 범위와는 별개로, 걸리는 날수만 골라 주세요. 금액은 답에 따라 이렇게 달라져요. 모르면 ‘모르겠어요’를 눌러 주세요 — 범위를 넓게 봐요.</span>
    </>
  );
  // 시공 식별 질문 블록 (라운드34 + 라운드38 한 번에 하나) — 답한 그룹은 접히고
  // '답한 것' 목록에서 바꾸기로 다시 연다. 토글 그룹은 openId로 붙잡아 여러 번
  // 눌러 본 뒤 '다음으로'로 넘긴다.
  const constructionBlocks = (() => {
    const { hasWall, hasBath, hasKitchen, hasKitchenShared } = constructionQ;
    if (!hasWall && !hasBath && !hasKitchen && !hasKitchenShared) return [];
    const act = (action, groupId, keepOpen = false) => {
      // 가견적 단계 식별 답도 퍼널에 쌓는다 (라운드79 — 답사만 세면 응답률이 왜곡됨)
      // 욕실 면적은 값 분포를 보려고 ㎡ 숫자도 함께 기록한다 (정확도 4단계).
      const areaSqm = String(action).startsWith('bathArea:') && !String(action).includes('unknown')
        ? Number(String(action).slice('bathArea:'.length)) : undefined;
      applyAnswer(groupId || String(action).split(':')[0],
        String(action).includes('unknown') ? 'unknown' : 'answered', String(action), constructionPatch(c, action),
        { keepGuessed: keepOpen, ...(areaSqm > 0 ? { areaSqm } : {}) });
      setOpenId(keepOpen ? groupId : '');
    };
    const tier = effectiveWallpaperTier(c);
    const tierAnswered = c.wallpaper?.baseTierAnswered === true;
    const mode = effectiveBathroomMode(c);
    const methodAnswered = c.bathroom?.methodAnswered === true;
    const includeAnswered = c.bathroom?.includeAnswered === true;
    const premium = c.bathroom?.premium === 'premium600';
    const partialWp = c.bathroom?.partialWaterproof === true;
    const mold = c.wallpaper?.moldRemoval === true;
    const sel = (on) => (on ? 'dark' : 'soft');
    const price = (action) => {
      const v = constructionPreview?.[action];
      return v ? ` · 약 ${v.toLocaleString('ko-KR')}만원` : '';
    };
    const currentPrice = Math.round(calc.appClientPrice || calc.clientPrice || 0);
    const bigSwing = constructionPreview
      && Object.values(constructionPreview).some((v) => v && currentPrice > 0 && Math.abs(v - currentPrice) >= Math.max(50, currentPrice * 0.25));
    const swingNote = bigSwing ? (
      <p className="mb-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold leading-5 text-amber-900">
        아래 선택에 따라 금액이 크게 바뀝니다. 버튼에 적힌 금액을 보고 골라 주세요.
      </p>
    ) : null;
    const includeField = { demolition: 'includeDemolition', waterproof: 'includeWaterproof', waste: 'includeWaste' };
    const shared = c.bathroom?.sharedDemolition || '';
    const showShared = sharedDemolitionApplicable(c, calc.trade);
    const sharedK = c.kitchen?.sharedDemolition || '';
    const showSharedKitchen = sharedKitchenDemolitionApplicable(c, calc.trade);
    const nextBtn = (groupId) => (
      <SmallButton variant="brand" onClick={() => setOpenId('')}>이대로 다음 질문으로</SmallButton>
    );
    const blocks = [];
    if (hasWall && (!tierAnswered || openId === 'wallpaperBase')) {
      blocks.push({
        id: 'wallpaperBase', label: '도배 바탕',
        node: refBlock(`도배 바탕은 어떻게 하나요?${tierAnswered ? '' : ' (지금은 기본 바탕 계산)'}`, (
          <>
            {swingNote}
            <SmallButton variant={sel(tier === 'basic')} onClick={() => act('wpTier:basic', 'wallpaperBase', true)}>기본 바탕{price('wpTier:basic')}</SmallButton>
            <SmallButton variant={sel(tier === 'mid')} onClick={() => act('wpTier:mid', 'wallpaperBase', true)}>띄움·부직포 바탕{price('wpTier:mid')}</SmallButton>
            <SmallButton variant={sel(tier === 'full')} onClick={() => act('wpTier:full', 'wallpaperBase', true)}>풀공정 초배 (전면 바탕){price('wpTier:full')}</SmallButton>
            <SmallButton variant={sel(mold)} onClick={() => act('wpMold', 'wallpaperBase', true)}>{mold ? '곰팡이 제거 있음 — 끄면' : '곰팡이 제거 없음 — 켜면'}{price('wpMold')}</SmallButton>
            {tierAnswered ? nextBtn('wallpaperBase') : null}
          </>
        )),
      });
    }
    if (hasBath && (!methodAnswered || openId === 'bathroomMethod')) {
      blocks.push({
        id: 'bathroomMethod', label: '욕실 방식',
        node: refBlock(`욕실은 어떻게 하나요?${methodAnswered ? '' : ' (지금은 올수리 계산)'}`, (
          <>
            {swingNote}
            <SmallButton variant={sel(mode === 'full')} onClick={() => act('bathMethod:full', 'bathroomMethod', true)}>올수리 (타일·도기 전부){price('bathMethod:full')}</SmallButton>
            <SmallButton variant={sel(mode === 'overlay')} onClick={() => act('bathMethod:overlay', 'bathroomMethod', true)}>덧방 (기존 타일 위){price('bathMethod:overlay')}</SmallButton>
            <SmallButton variant={sel(mode === 'tileOnly')} onClick={() => act('bathMethod:tileOnly', 'bathroomMethod', true)}>타일만 교체 (도기 기존 사용){price('bathMethod:tileOnly')}</SmallButton>
            <SmallButton variant={sel(mode === 'fixtureOnly')} onClick={() => act('bathMethod:fixtureOnly', 'bathroomMethod', true)}>도기만 교체 (타일 안 건드림){price('bathMethod:fixtureOnly')}</SmallButton>
            {mode === 'fixtureOnly' ? (
              <SmallButton variant={sel(partialWp)} onClick={() => act('bathPartialWaterproof', 'bathroomMethod', true)}>{partialWp ? '부분방수 포함 중 — 빼면' : '부분방수 없음 — 넣으면'}{price('bathPartialWaterproof')}</SmallButton>
            ) : (
              <SmallButton variant={sel(premium)} onClick={() => act('bathPremium', 'bathroomMethod', true)}>{premium ? '600각 프리미엄 켜짐 — 끄면' : '600각 프리미엄 꺼짐 — 켜면'}{price('bathPremium')}</SmallButton>
            )}
            {methodAnswered ? nextBtn('bathroomMethod') : null}
          </>
        )),
      });
    }
    if (hasBath && (!includeAnswered || openId === 'bathroomInclude')) {
      blocks.push({
        id: 'bathroomInclude', label: '욕실 포함 범위',
        node: refBlock('욕실 금액 포함 범위 (지금 상태예요. 눌러서 바꾸고, 다 되면 아래 버튼을 누르세요)', (
          <>
            {applicableBathroomIncludes(c).map((key) => {
              const included = c.bathroom?.[includeField[key]] !== false;
              const action = `bathInclude:${key}`;
              return (
                <SmallButton key={key} variant={sel(included)} onClick={() => act(action, 'bathroomInclude', true)}>
                  {bathroomIncludeLabel(c, key)} {included ? '포함 중 — 제외하면' : '제외 중 — 포함하면'}{price(action)}
                </SmallButton>
              );
            })}
            <SmallButton variant="brand" onClick={() => act('bathInclude:confirm', 'bathroomInclude')}>이대로 맞아요 — 다음으로</SmallButton>
          </>
        )),
      });
    }
    // 욕실 면적 (정확도 4단계) — 선택 질문. 안 답해도·모른다고 해도 현행
    // 칸당 금액 그대로이고 최종 견적을 막지 않는다. 보통(4.5㎡)이 현행 기준.
    const bathAreaKnown = c.bathroom?.areaAnswered === true && Number(c.bathroom?.areaSqm) > 0;
    if (hasBath && !['fixtureOnly', 'singleFixture'].includes(mode)
      && ((!bathAreaKnown && c.bathroom?.areaUnknown !== true) || openId === 'bathroomArea')) {
      blocks.push({
        id: 'bathroomArea', label: '욕실 면적',
        node: refBlock('욕실 한 칸 크기는 어느 정도예요? (안 골라도 지금 금액 그대로예요)', (
          <>
            {swingNote}
            {[[3.6, '작아요'], [4.5, '보통이에요'], [6, '커요']].map(([sqm, label]) => (
              <SmallButton key={sqm} variant={sel(bathAreaKnown && Number(c.bathroom?.areaSqm) === sqm)}
                onClick={() => act(`bathArea:${sqm}`, 'bathroomArea')}>
                {label} — 한 칸 약 {sqm}㎡{price(`bathArea:${sqm}`)}
              </SmallButton>
            ))}
            <SmallButton variant={sel(c.bathroom?.areaUnknown === true)} onClick={() => act('bathArea:unknown', 'bathroomArea')}>아직 몰라요 — 답사에서 재 볼게요</SmallButton>
          </>
        )),
      });
    }
    if (hasBath && showShared && (!shared || openId === 'sharedDemolition')) {
      blocks.push({
        id: 'sharedDemolition', label: '욕실 철거 공유',
        node: mustBlock(
          '철거와 욕실이 함께 있어요. 욕실 철거비가 전체 철거와 겹칠 수 있습니다.',
          shared === 'included' ? '지금은 전체 철거에 포함된 것으로 계산합니다.'
            : shared === 'separate' ? '지금은 욕실 철거를 별도로 계산합니다.'
            : '지금은 별도로 계산 중이라 겹치면 금액이 부풀 수 있어요.',
          <>
            <SmallButton variant={sel(shared === 'included')} onClick={() => act('sharedDemolition:included', 'sharedDemolition')}>욕실 철거는 전체 철거에 포함{price('sharedDemolition:included')}</SmallButton>
            <SmallButton variant={sel(shared === 'separate')} onClick={() => act('sharedDemolition:separate', 'sharedDemolition')}>욕실 철거는 별도예요{price('sharedDemolition:separate')}</SmallButton>
          </>
        ),
      });
    }
    const kitchenLenAnswered = c.kitchen?.lengthAnswered === true && Number(c.kitchen?.lengthM) > 0;
    if (hasKitchen && (!kitchenLenAnswered || openId === 'kitchenLength')) {
      blocks.push({
        id: 'kitchenLength', label: '주방 길이',
        node: refBlock(`싱크대 길이는 몇 m예요?${kitchenLenAnswered ? '' : ' (지금은 3.2m 가정 계산)'}`, (
          <>
            {swingNote}
            {[2.4, 3.2, 3.6, 4.2].map((m) => (
              <SmallButton key={m} variant={sel(Number(c.kitchen?.lengthM) === m && kitchenLenAnswered)}
                onClick={() => {
                  const patch = constructionPatch(c, `kitchenLength:${m}`);
                  applyAnswer('kitchenLength', 'answered', `kitchenLength:${m}`,
                    calc.trade === 'kitchen' ? { ...patch, sizeValue: String(m), sizeUnit: 'm', sizeEstimated: false, sizeUnknown: false } : patch);
                  setOpenId('');
                }}>
                {m}m쯤{price(`kitchenLength:${m}`)}
              </SmallButton>
            ))}
            <SmallButton variant={sel(c.kitchen?.lengthUnknown === true)} onClick={() => act('kitchenLength:unknown', 'kitchenLength')}>아직 몰라요 — 답사에서 재 볼게요</SmallButton>
          </>
        )),
      });
    }
    if (showSharedKitchen && (!sharedK || openId === 'sharedKitchenDemolition')) {
      blocks.push({
        id: 'sharedKitchenDemolition', label: '싱크대 철거 공유',
        node: mustBlock(
          '철거와 주방이 함께 있어요. 기존 싱크대 철거·반출비가 전체 철거와 겹칠 수 있습니다.',
          sharedK === 'included' ? '지금은 전체 철거에 포함된 것으로 계산합니다.'
            : sharedK === 'separate' ? '지금은 싱크대 철거를 별도로 계산합니다.'
            : '지금은 별도로 계산 중이라 겹치면 금액이 부풀 수 있어요.',
          <>
            <SmallButton variant={sel(sharedK === 'included')} onClick={() => act('sharedKitchenDemolition:included', 'sharedKitchenDemolition')}>싱크대 철거는 전체 철거에 포함{price('sharedKitchenDemolition:included')}</SmallButton>
            <SmallButton variant={sel(sharedK === 'separate')} onClick={() => act('sharedKitchenDemolition:separate', 'sharedKitchenDemolition')}>싱크대 철거는 별도예요{price('sharedKitchenDemolition:separate')}</SmallButton>
          </>
        ),
      });
    }
    return blocks;
  })();
  // 질문 블록 목록 — 순서는 identifyFlow가 고정한다 (장소→범위→기준선→폐기물→
  // 지원금→기간→파쇄, 그 뒤 시공). 활성은 첫 미답 하나만 펼친다.
  const blocks = [];
  if (c.scaleWarning) blocks.push({
    id: 'scale', label: '규모 확인', must: true,
    node: mustBlock(c.scaleWarning, '', <SmallButton onClick={() => update && update({ scaleWarning: null })}>규모 맞아요</SmallButton>),
  });
  if (c.scopeCheck?.question) blocks.push({
    id: 'scopeCheck', label: '범위 확인', must: true,
    node: mustBlock(c.scopeCheck.question, '', <SmallButton onClick={() => update && update({ scopeCheck: null })}>확인했어요</SmallButton>),
  });
  coherence.forEach((q, i) => blocks.push({
    id: 'coherence', label: '제목·금액 확인', must: true, key: `coherence-${i}`,
    node: mustBlock(q, '', <SmallButton onClick={() => update && update({ coherenceAck: coherenceSignature(c, calc) })}>제목·금액 맞아요</SmallButton>),
  }));
  if (calc.sizeUnknown && !qById.size) blocks.push({
    id: 'sizeUnknown', label: '규모', must: true,
    node: refBlock('규모가 아직 정해지지 않았습니다', <SmallButton onClick={() => onGoInfo?.()}>1단계에서 규모 넣기</SmallButton>),
  });
  if (placeGate) blocks.push({
    id: 'place', label: '장소', must: true,
    node: mustBlock(
      '이 현장은 가게인가요, 사람이 사는 집인가요?',
      unknown.place ? '아직 몰라요로 답했어요. 가게면 나라 지원금 안내가 붙으니, 확인한 뒤 보내세요.' : '가게면 나라 지원금 안내가 붙어요.',
      <>
        <SmallButton onClick={() => answerPlace('commercial')}>가게(상가)예요</SmallButton>
        <SmallButton onClick={() => answerPlace('residential')}>집이에요</SmallButton>
        {!unknown.place ? <SmallButton onClick={() => answerPlace('unknown')}>아직 몰라요</SmallButton> : null}
        {unknown.place ? askCopy('사장님, 이 현장이 가게(상가)인지 사람이 사는 집인지 확인 부탁드립니다. 지원금 안내가 달라져서요.') : null}
      </>
    ),
  });
  else if (qById.place) blocks.push({
    id: 'place', label: '장소',
    node: refBlock(qById.place.label, (
      <>
        <SmallButton onClick={() => answerPlace('commercial')}>가게(상가)예요</SmallButton>
        <SmallButton onClick={() => answerPlace('residential')}>집이에요</SmallButton>
        <SmallButton onClick={() => answerPlace('unknown')}>아직 몰라요</SmallButton>
      </>
    )),
  });
  if (qById.scope) blocks.push({ id: 'scope', label: '범위', node: refBlock(qById.scope.label, scopeButtons) });
  if (baselineGate) blocks.push({
    id: 'restoreBaseline', label: '원복 기준', must: true,
    node: mustBlock(
      '원래대로 돌려놓을 때, 어디까지 맞춰야 하나요?',
      unknown.baseline
        ? '임대인한테 물어봐야 해요로 답했어요. 기준을 확인한 뒤 보내세요.'
        : `임대인이 요구하는 기준이에요. 답에 따라 금액 범위가 달라져요.${c.demolition?.scopeConfirmed && c.demolition?.scopeKind === 'restore' ? '' : ' 답하면 복구까지 하는 일로 계산돼 금액이 오를 수 있어요.'}`,
      <>
        {baselineButtons}
        {unknown.baseline ? askCopy('사장님, 원상복구 기준이 배관·전기 자리까지 원래대로인지, 벽·천장·바닥 마감까지인지 임대인분께 확인 부탁드립니다.') : null}
        <SmallButton onClick={() => demoPatch({ restoreBaselineAck: restoreAckSignature(c, calc) })}>기준을 모른 채 이 금액으로 보내기 — 나중에 금액이 바뀔 수 있어요</SmallButton>
      </>
    ),
  });
  else if (qById.restoreBaseline) blocks.push({ id: 'restoreBaseline', label: '원복 기준', node: refBlock(qById.restoreBaseline.label, baselineButtons) });
  if (restoreGate) blocks.push({
    id: 'restoreGate', label: '복구 범위', must: true,
    node: mustBlock('가벽·텍스·샷시 얘기가 있어 일부만 복구하는 현장으로 보입니다. 전부 복구하는 게 맞나요?', '', (
      <>
        <SmallButton onClick={() => demoPatch({ restoreScopeChecked: true, scopeConfirmed: true, scopeKind: 'restore', scope: 'restore' })}>전부 복구 맞아요</SmallButton>
        <SmallButton onClick={() => demoPatch({ restoreScopeChecked: true, scopeConfirmed: true, scopeKind: 'finish', scope: 'partial' })}>일부만 복구예요</SmallButton>
      </>
    )),
  });
  if (wasteGate) blocks.push({
    id: 'waste', label: '폐기물', must: true,
    node: mustBlock(
      '뜯은 쓰레기(폐기물)는 누가 치우나요?',
      unknown.waste ? '아직 몰라요로 답했어요. 지금은 우리가 다 치우는 걸로 계산 중이라, 확인하면 금액이 바뀔 수 있어요.' : '',
      <>
        {wasteButtons}
        {unknown.waste ? askCopy('사장님, 철거 후 폐기물은 저희가 다 치워드릴까요, 따로 처리하실까요?') : null}
      </>
    ),
  });
  else if (qById.waste) blocks.push({ id: 'waste', label: '폐기물', node: refBlock(qById.waste.label, wasteButtons) });
  if (subsidyGate) blocks.push({
    id: 'subsidy', label: '지원금', must: true,
    node: mustBlock(
      '손님이 나라 지원금(점포철거비)을 받을 예정인가요?',
      unknown.subsidy ? '아직 몰라요로 답했어요. 견적서에 총액으로 적을지 확인한 뒤 보내세요.' : '',
      <>
        {subsidyButtons}
        {unknown.subsidy ? askCopy('사장님, 점포철거비 지원금을 신청하실 예정인가요? 견적서는 총공사비 기준으로 적어 드리겠습니다.') : null}
      </>
    ),
  });
  else if (qById.subsidy) blocks.push({ id: 'subsidy', label: '지원금', node: refBlock(qById.subsidy.label, subsidyButtons) });
  if (qById.duration) blocks.push({ id: 'duration', label: '기간', node: refBlock(qById.duration.label, durationButtons) });
  if (qById.breaking) blocks.push({
    id: 'breaking', label: '파쇄',
    node: refBlock(qById.breaking.label, (
      <>
        <SmallButton onClick={() => answerBreaking('yes')}>깨야 해요</SmallButton>
        <SmallButton onClick={() => answerBreaking('no')}>안 깨요</SmallButton>
        <SmallButton onClick={() => answerBreaking('unknown')}>아직 몰라요</SmallButton>
      </>
    )),
  });
  blocks.push(...constructionBlocks);
  if (qById.floor) blocks.push({ id: 'floor', label: '층·엘리베이터', node: refBlock(qById.floor.label, <SmallButton onClick={() => onGoInfo?.()}>1단계에서 넣기</SmallButton>) });
  if (qById.size) blocks.push({ id: 'size', label: '규모', node: refBlock(qById.size.label, <SmallButton onClick={() => onGoInfo?.()}>1단계에서 넣기</SmallButton>) });
  const { active, remaining } = pickActiveQuestion(blocks, openId);
  return (
    <Card className="p-4 ring-1 ring-amber-200" >
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink">보내기 전 확인할 것</p>
        {/* 기간 '모르겠어요'처럼 질문은 사라졌는데 식별이 안 끝난 상태가 있다
            (정확도 3단계 기간 축 승격) — 그때 '확인 끝'으로 보이면 거짓 완료다. */}
        <Pill tone={mustCount || calc.identifyComplete === false ? 'warn' : 'ok'}>{mustCount ? `꼭 답할 것 ${mustCount}개${refCount ? ` · 참고 ${refCount}개` : ''}` : refCount ? `${calc.identifyComplete === false ? '가견적 가능' : '보낼 수 있어요'} · 참고 ${refCount}개` : calc.identifyComplete === false ? '가견적 가능' : '확인 끝'}</Pill>
      </div>
      <p className="mt-0.5 text-xs font-medium leading-5 text-ink-3">
        {mustCount
          ? '아래 질문에 답해야 견적을 보낼 수 있어요. 모르면 ‘아직 몰라요’를 눌러 주세요.'
          : calc.identifyComplete === false
            ? '가견적은 보낼 수 있어요. 최종 견적은 아래 확인을 끝낸 뒤에 보낼 수 있어요.'
            : '보낼 수 있어요. 아래에 답하면 금액이 더 정확해져요.'}
        {calc.hasCalledPrice ? ' 부른 금액은 그대로예요. 답은 범위·문서 표시에만 반영돼요.' : ''}
      </p>
      <div className="mt-2 space-y-2">
        {active ? (
          <>
            <p className="text-xs font-semibold text-ink-3">
              질문 {blocks.length}개 중 지금은 ‘{active.label}’ 하나만 보여드려요. 답하면 다음 질문이 열려요.
            </p>
            <div key={active.key || active.id}>{active.node}</div>
            {!['scale', 'scopeCheck', 'coherence', 'sizeUnknown', 'floor', 'size'].includes(active.id) ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <SmallButton variant={guessed ? 'dark' : 'white'} aria-pressed={guessed} onClick={() => setGuessed((v) => !v)}>
                  {guessed ? '✓ ' : ''}정확히는 몰라요 — 대충 골랐어요
                </SmallButton>
                <SmallButton variant="white" onClick={() => {
                  // 무답·건너뜀도 실측이다 — 기록만 하고 다음 질문으로 넘긴다.
                  // 게이트·완료 판정은 그대로라 최종 견적은 여전히 막힌다.
                  const event = { type: 'identify', caseId: c.id, axis: active.id, trade: calc.trade, value: 'skipped', stage: 'prelim', amountMan: Math.round(calc.clientPrice || 0) };
                  recordFunnel(event);
                  update && update(funnelCasePatch(c, event));
                  setGuessed(false);
                  setOpenId(remaining[0]?.id || '');
                }}>이 질문은 건너뛰기</SmallButton>
                <span className="text-xs font-medium leading-5 text-ink-3">켜고 답하면 추측으로 적어 둬요. 금액 계산은 그대로예요.</span>
              </div>
            ) : null}
          </>
        ) : null}
        {remaining.length ? (
          <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs font-medium leading-5 text-ink-3">
            다음 질문: {remaining.map((b) => b.label).join(' → ')}
          </p>
        ) : null}
        {demo && !active ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-ink-2">예상 일수</span>
            <input
              type="number" inputMode="numeric" min="0" max="30"
              className="min-h-12 w-20 rounded-xl px-2 text-base font-bold ring-1 ring-slate-200"
              value={c.demolition?.expectedDays ?? ''}
              placeholder="예: 4"
              aria-label="예상 일수"
              onChange={(e) => update && update({ calibrationVersion: Math.max(3, c.calibrationVersion || 1), demolition: { ...(c.demolition || {}), expectedDays: clampExpectedDaysInput(e.target.value) } })}
              onBlur={(e) => {
                const days = Number(e.target.value);
                if (days > 0) applyAnswer('duration', 'answered', c.demolition?.durationKind || 'expectedDays',
                  { calibrationVersion: Math.max(3, c.calibrationVersion || 1), demolition: { ...(c.demolition || {}), expectedDays: clampExpectedDaysInput(e.target.value) } },
                  { expectedDays: Math.min(30, days) });
              }}
            />
            <span className="text-2xs font-medium text-ink-3">일 — 4일 이상이면 금액에 반영됩니다 (3일 이하는 그대로)</span>
          </div>
        ) : null}
        {answered.length ? (
          <details className="rounded-xl bg-slate-50 px-3 py-2">
            <summary className="cursor-pointer text-xs font-semibold text-ink-2">답한 것 {answered.length}개 — 바꾸려면 눌러서 펼치세요</summary>
            <div className="mt-1.5 space-y-1.5">
              {answered.map(([axis, label, reset, id]) => (
                <div key={axis} className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-ink-2">{axis}: {label}</span>
                  <SmallButton onClick={() => { reset(); setOpenId(id || ''); }}>바꾸기</SmallButton>
                </div>
              ))}
            </div>
          </details>
        ) : null}
      </div>
    </Card>
  );
}
function IntervalCard({ c, calc, update }) {
  const iv = calc.interval;
  if (!iv) return null;
  const price = Math.round(calc.displayClientPrice ?? calc.clientPrice);
  const lo = Math.min(iv.wideLow, price);
  const hi = Math.max(iv.wideHigh, price);
  const span = Math.max(1, hi - lo);
  const pos = (v) => Math.max(0, Math.min(100, ((v - lo) / span) * 100));
  const confTone = iv.confidence.level === 'high' ? 'ok' : iv.confidence.level === 'low' ? 'warn' : 'plain';
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-3" data-testid="interval-card">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs font-medium text-ink-3">우리 견적 · {calc.estimateStage?.label}</p>
        <Pill tone={confTone}>신뢰도 {iv.confidence.label}</Pill>
      </div>
      <p className="num mt-0.5 text-[1.625rem] font-black leading-8 tracking-tight text-ink">
        {price.toLocaleString('ko-KR')}
        <span className="ml-1 text-sm font-medium text-ink-3">만원</span>
      </p>
      <p className="num mt-1 text-[0.9375rem] font-semibold leading-6 text-ink-2">
        자주 나오는 범위 {iv.typicalLow.toLocaleString('ko-KR')}~{iv.typicalHigh.toLocaleString('ko-KR')}만원
        <span className="ml-1 text-xs font-medium text-ink-3">(가운데 {iv.median.toLocaleString('ko-KR')}만)</span>
      </p>
      <p className="num text-sm font-medium leading-5 text-ink-3">
        드문 경우까지 넓히면 {iv.wideLow.toLocaleString('ko-KR')}~{iv.wideHigh.toLocaleString('ko-KR')}만원
      </p>
      {iv.targetPrice && iv.targetPrice > price ? (
        <p className="num mt-1 rounded-lg bg-emerald-50 px-2 py-1 text-sm font-bold leading-5 text-emerald-900">
          부를 때는 {iv.targetPrice.toLocaleString('ko-KR')}만원 쪽이 안전해요
          <span className="ml-1 text-xs font-medium text-emerald-700">(범위 상단 쪽 · 적자 방지)</span>
        </p>
      ) : null}
      {calc.safetyMessage ? (
        <p className={`mt-1 rounded-lg px-2 py-1 text-sm font-bold leading-5 ${calc.safetyLevel === 'danger' ? 'bg-red-50 text-red-900' : calc.safetyLevel === 'safe' ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'}`}>
          {calc.safetyLevel === 'danger' ? '🔴 ' : calc.safetyLevel === 'safe' ? '🟢 ' : '🟡 '}{calc.safetyMessage}
        </p>
      ) : null}
      {/* 막대: 회색=넓힌 범위, 초록=자주 나오는 범위, 검은 표식=우리 견적, 작은 표식=가운데값 */}
      <div className="relative mt-2.5 h-4" aria-hidden>
        <div className="absolute inset-x-0 top-1.5 h-1 rounded-full bg-slate-200" />
        <div className="absolute top-1.5 h-1 rounded-full bg-slate-300" style={{ left: `${pos(iv.wideLow)}%`, width: `${Math.max(2, pos(iv.wideHigh) - pos(iv.wideLow))}%` }} />
        <div className="absolute top-1 h-2 rounded-full bg-emerald-300" style={{ left: `${pos(iv.typicalLow)}%`, width: `${Math.max(2, pos(iv.typicalHigh) - pos(iv.typicalLow))}%` }} />
        <span className="absolute top-0.5 h-3 w-0.5 rounded-full bg-slate-400" style={{ left: `calc(${pos(iv.median)}% - 1px)` }} />
        <span className="absolute -top-0.5 h-4 w-1.5 rounded-full bg-slate-900 ring-2 ring-white" style={{ left: `calc(${pos(price)}% - 3px)` }} />
      </div>
      <p className="mt-1.5 text-xs font-medium leading-5 text-ink-2">{iv.confidence.reason}</p>
      {iv.questions.length ? (
        <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold leading-5 text-amber-900">
          확인할 것은 위 ‘보내기 전 확인할 것’에서 하나씩 답해 주세요. 기간도 거기서 금액을 보며 고를 수 있어요.
        </p>
      ) : null}
      {!calc.identifyComplete && calc.customerQuestions?.length ? (
        <p className="mt-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold leading-6 text-ink-2">
          손님에게 물어볼 것: {calc.customerQuestions.join(' / ')}
        </p>
      ) : null}
      {(iv.notes || []).map((n) => (
        <p key={n} className="mt-1 text-xs font-medium leading-5 text-ink-3">{n}</p>
      ))}
      <p className="mt-1.5 text-2xs leading-4 text-ink-4">비슷한 현장 분포로 본 범위예요. 실제 금액이 이 밖에 있을 수도 있어요. 근거: {iv.basis}. 이 범위는 우리끼리 보는 참고값이라 손님 문서에는 넣지 않습니다.</p>
    </div>
  );
}

// 현장 부대비용 — 조건에 맞는 항목은 이미 견적에 들어가 있고, 필요 없는 것만 눌러서 뺀다.
// (예전의 "빠진 비용 ⚠️ 4가지" 경고 + 일괄 넣기 버튼을 대체)
function SiteCostCard({ verify, c, update, showToast }) {
  const rows = verify.siteCosts || [];
  if (!rows.length) return null;
  const included = rows.filter((r) => r.on);
  const toggle = (row) => {
    if (!update) return;
    const next = { ...(c?.survey || {}) };
    next[row.id] = !row.on;
    const patch = { survey: next };
    // 처음 켤 때는 지금 보이는 금액을 저장해 둔다 — 그 뒤로는 3. 답사에서 직접 고칠 수 있다
    if (!row.on) patch.surveyAmounts = { ...(c?.surveyAmounts || {}), [row.id]: row.amount };
    update(patch);
    if (showToast) {
      showToast(
        row.on
          ? `${row.label} 뺐습니다 — 견적에서 ${row.amount}만원이 빠졌습니다`
          : `${row.label} 넣었습니다 — 견적에 ${row.amount}만원 들어갔습니다`
      );
    }
  };
  return (
    <Card className="p-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink">현장 부대비용</p>
        <Pill tone={included.length === rows.length ? 'ok' : 'plain'}>
          {included.length}/{rows.length} 포함
        </Pill>
      </div>
      <p className="mt-0.5 text-xs font-medium leading-5 text-ink-3">
        가리기(보양)·관리소 신고·자재 올리기(양중)는 현장 조건에 맞으면 처음부터 견적에 들어가 있습니다. 마무리 청소는 기본으로 빼 두었으니 필요할 때만 눌러 넣으세요.
      </p>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {rows.map((row) => (
          <button
            type="button"
            key={row.id}
            data-testid="site-cost"
            data-state={row.on ? 'on' : 'off'}
            onClick={() => toggle(row)}
            title={row.why}
            className={cx(
              'rounded-xl px-2.5 py-2 text-left transition',
              row.on ? 'bg-emerald-50 ring-1 ring-emerald-200' : 'bg-slate-50 ring-1 ring-slate-200'
            )}
          >
            <span className={cx('flex items-center gap-1 text-xs font-medium leading-4', row.on ? 'text-emerald-800' : 'text-ink-3')}>
              {row.on ? <Check className="h-3 w-3 shrink-0" strokeWidth={3} /> : <Plus className="h-3 w-3 shrink-0" strokeWidth={3} />}
              <span className="min-w-0">{row.label}</span>
            </span>
            <span className={cx('mt-0.5 block text-xs font-medium', row.on ? 'text-emerald-700' : 'text-ink-4')}>
              {row.on ? `+${n(row.amount)}만 · 들어가 있습니다` : `뺌 · 눌러서 넣기 (+${n(row.amount)}만)`}
            </span>
          </button>
        ))}
      </div>
      <p className="mt-1.5 rounded-xl bg-slate-50 px-3 py-2 text-xs font-medium leading-5 text-ink-2">
        {verify.includedTotal > 0
          ? `부대비용 ${n(verify.includedTotal)}만이 견적에 들어가 있습니다 · 금액은 3단계 답사에서 직접 고칠 수 있습니다`
          : '이 현장은 부대비용 없이 계산했습니다 · 필요한 항목을 누르면 견적에 더해집니다'}
      </p>
    </Card>
  );
}

function SubsidyCard({ c, update, showToast, onOpenDoc }) {
  const info = subsidyInfo(c);
  const checks = c.subsidyCheck || {};
  const done = SUBSIDY_CHECKS.filter((q) => checks[q.id]).length;
  const toggle = (id) => update && update({ subsidyCheck: { ...checks, [id]: !checks[id] } });
  // 상가·점포 철거 현장에서만 보여준다 (욕실·도배 등 주거 공사에는 해당 없음)
  if (!info.storeish) return null;

  return (
    <Card className="overflow-hidden">
      <div className="flex items-start gap-3 px-4 pt-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-strong">
          <Landmark className="h-[18px] w-[18px]" strokeWidth={2.2} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold leading-6 text-ink">점포철거비 지원금 (최대 600만원)</h3>
          <p className="mt-0.5 text-xs leading-4 text-ink-3">
            손님이 공단에서 돌려받는 돈입니다. 우리 견적에 더하는 금액이 아닙니다.
          </p>
        </div>
        <Pill tone={info.applicable ? 'info' : 'plain'}>{info.applicable ? '대상 가능' : '대상 확인'}</Pill>
      </div>

      <div className="p-4 pt-3">
        <div className="rounded-xl bg-brand-soft px-3 py-3">
          <p className="text-2xs font-semibold text-brand-strong">이 현장 예상 한도</p>
          <p className="num mt-0.5 text-[1.625rem] font-bold leading-8 tracking-tight text-brand-strong">
            {Math.round(info.limit).toLocaleString('ko-KR')}
            <span className="ml-0.5 text-sm font-bold">만원</span>
          </p>
          <p className="mt-0.5 text-xs leading-5 text-brand-strong">{subsidyLimitText(info)} · 부가세 제외</p>
        </div>

        {/* 1) 대상 판별 체크리스트 */}
        <div className="mt-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-ink">대상인지 확인 (하나라도 아니면 지원 불가)</p>
            <Pill tone={done === SUBSIDY_CHECKS.length ? 'ok' : 'warn'}>
              {done}/{SUBSIDY_CHECKS.length}
            </Pill>
          </div>
          <div className="mt-1.5 space-y-1.5">
            {SUBSIDY_CHECKS.map((q) => (
              <CheckRow
                key={q.id}
                checked={!!checks[q.id]}
                onChange={() => toggle(q.id)}
                label={q.label}
                hint={q.hint}
              />
            ))}
          </div>
          <p className="mt-1.5 text-xs font-medium leading-5 text-ink-3">
            전부 체크되면 손님께 “받을 수 있다”고 말해도 됩니다. 하나라도 비면 공단에 먼저 확인하세요.
          </p>
        </div>

        {/* 2) 필요 서류 6종 */}
        <div className="mt-3 rounded-xl bg-slate-50 p-3">
          <p className="text-xs font-semibold text-ink-2">필요 서류 6종 (누가 준비하는지)</p>
          <div className="mt-1.5 space-y-1">
            {SUBSIDY_DOCS.map((d, i) => (
              <div key={d.id} className="flex items-start justify-between gap-2 rounded-lg bg-white px-2 py-1.5 ring-1 ring-slate-200/70">
                <div className="min-w-0">
                  <p className="text-2xs font-semibold leading-4 text-ink">
                    {i + 1}. {d.label}
                  </p>
                  <p className="mt-0.5 text-xs leading-5 text-ink-3">{d.hint}</p>
                </div>
                <span className={cx('shrink-0 rounded-md px-1.5 py-0.5 text-xs font-semibold', d.owner === '우리' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-ink-2')}>
                  {d.owner}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 3) 대행 수수료 안내 */}
        <div className="mt-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3">
          <p className="text-xs font-medium text-amber-900">서류 대행, 비용은?</p>
          <ul className="mt-1 space-y-1 text-xs font-medium leading-5 text-amber-900">
            <li>· {SUBSIDY_AGENCY.freeNote}</li>
            <li>· {SUBSIDY_AGENCY.paidNote}</li>
            <li>· {SUBSIDY_AGENCY.caution}</li>
          </ul>
          <div className="mt-2 grid grid-cols-1 gap-1.5">
            <SmallButton variant="brand" className="w-full" onClick={() => copyGuardedText(subsidyNotice(c), showToast, '지원금 안내 문자를 복사했습니다')}>
              <Copy className="h-4 w-4" /> 손님에게 보낼 지원금 안내 복사
            </SmallButton>
            <SmallButton className="w-full" onClick={() => copyGuardedText(subsidyAgencyNotice(c), showToast, '대행 안내 문자를 복사했습니다')}>
              <Copy className="h-4 w-4" /> 서류 대행 안내 문자 복사
            </SmallButton>
            {onOpenDoc ? (
              <SmallButton variant="dark" className="w-full" onClick={() => onOpenDoc()}>
                <Landmark className="h-4 w-4" /> 지원금 제출용 공사내역서 뽑기
              </SmallButton>
            ) : null}
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-ink-3">
          <span>신청 {info.applyUrl}</span>
          <span className="num font-bold text-ink-2">{info.phone}</span>
        </div>

        <Details label="지원이 안 되는 경우" className="mt-2">
          <ul className="list-disc space-y-1 pl-4 text-xs leading-5 text-ink-2">
            <li>자가 건물이거나 무상으로 빌린 점포</li>
            <li>건축물대장상 용도가 주거용인 곳</li>
            <li>이미 점포철거비를 받은 사업자(1회만 가능)</li>
            <li>업체를 거치지 않은 자력 철거, 현금 거래</li>
            <li>2025년 7월 11일 이전에 폐업했다면 한도가 400만원입니다</li>
          </ul>
        </Details>
      </div>
    </Card>
  );
}

// 현장에서 눈으로 보고 O/X만 누르면 최종 견적이 바로 바뀌는 체크리스트.
