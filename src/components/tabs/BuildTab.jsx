import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, ClipboardList, Copy, Info, PackageCheck, Printer } from 'lucide-react';
import {
  LEAK_PRECEDENT_WARNING,
  waterproofStatus,
  STEP_GUIDES,
  managementChecklist,
  buildTimeline,
  evidenceFor,
} from '../../lib/gates.js';
import {
  dispatchMessage,
  neighborMessage,
  tileWalkNotice,
  waterproofNotice,
  contentCertDraft,
  constructionNotice,
  docGate,
} from '../../lib/docs.js';
import { ensureStagePayment, parseManwonInput } from '../../lib/payments.js';
import { buildOrderGroups, makeOrderCheck, orderCheckState } from '../../lib/orders.js';
import { parseRequestSheet, sheetValue } from '../../lib/request.js';
import { defaultCrew } from '../../lib/docs.js';
import { wasteVehicle } from '../../lib/waste.js';
import { materialSetFor, BRAND_PRICES } from '../../lib/materials.js';
import { hasInteriorStyle, hasScope } from '../../lib/constants.js';
import { estimateWorkDays, calendarSchedule, periodDaysLabel } from '../../lib/schedule.js';
import { actualsSummary, answeredAxes, needsActuals, sentPriceOf , collectionAfterBalanceUncheck } from '../../lib/actuals.js';
import { buildDayPlans, crewTextOf, weekendWorkDays, holidayWorkDays } from '../../lib/dayPlan.js';
import { processPlan, checkParallel, spaceWarning } from '../../lib/process.js';
import { kstToday, addDaysISO, korDateLabel } from '../../lib/date.js';
import { BigButton, Card, CheckRow, Details, Field, Fold, Pill, ProgressTrack, SectionCard, SmallButton, TextInput, WarningBox, KoreanDateInput, KoreanTimeInput, cx } from '../ui.jsx';
import { copyGuardedText, copyText, copyVendorText } from '../../lib/clipboard.js';
import { ChangeBlock } from './ChangeBlock.jsx';
import WeatherStrip from '../WeatherStrip.jsx';
import { addDefectEntry, normalizeDefectLog, openDefectCount, removeDefectEntry, toggleDefectEntry } from '../../lib/defectLog.js';
import { WASTE_VEHICLES, addWasteEntry, normalizeWasteLog, removeWasteEntry, wasteLogSummary } from '../../lib/wasteLog.js';
import { safetyProgress, toggleSafetyCheck } from '../../lib/safetyCheck.js';
import {
  RETURN_KINDS, addMaterialReturn, toggleMaterialReturn, removeMaterialReturn, normalizeMaterialReturns, materialReturnSummary,
  addCrewEntry, toggleCrewPaid, removeCrewEntry, normalizeCrewLog, crewLogSummary,
  addEquipmentEntry, toggleEquipmentReturned, removeEquipmentEntry, normalizeEquipmentLog, equipmentSummary,
} from '../../lib/siteRecords.js';
import {
  STOCK_PLACES, addStockEntry, toggleStockUsed, removeStockEntry, normalizeStockLog, stockSummary,
  VEHICLE_KINDS, addVehicleEntry, removeVehicleEntry, normalizeVehicleLog, vehicleSummary,
} from '../../lib/opsRecords.js';
import {
  addDiaryEntry, removeDiaryEntry, normalizeDiaryLog, diarySummary,
  addOptionEntry, cycleOptionStatus, removeOptionEntry, normalizeOptionLog, optionSummary,
  addMaterialSpecEntry, removeMaterialSpecEntry, normalizeMaterialSpecLog, materialSpecSummary,
  DELAY_REASONS, addDelayEntry, resumeDelayEntry, removeDelayEntry, normalizeDelayLog, delaySummary,
} from '../../lib/diaryRecords.js';
import {
  warrantyAlerts, warrantyAlertLine,
  FINISH_ITEMS, normalizeFinishChecks, toggleFinishCheck, finishProgress,
  addKeyEntry, toggleKeyReturned, removeKeyEntry, normalizeKeyLog, keySummary,
  DOC_KINDS, addDocEntry, removeDocEntry, normalizeDocLog, docSummary,
  closingBlockers, closingReportText,
} from '../../lib/closingRecords.js';
import {
  COMPLAINT_KINDS, addComplaintEntry, toggleComplaintDone, removeComplaintEntry, normalizeComplaintLog, complaintSummary,
  addPartnerEntry, ratePartnerEntry, removePartnerEntry, normalizePartnerLog, partnerSummary,
  ACCESS_KINDS, addAccessEntry, toggleAccessDone, removeAccessEntry, normalizeAccessLog, accessSummary,
  addDeliveryEntry, toggleDeliveryReceived, removeDeliveryEntry, normalizeDeliveryLog, deliverySummary,
  thanksGate, thanksMessageText,
} from '../../lib/fieldRecords.js';
import { getSupplier } from '../../lib/supplier.js';

const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function StepGuide({ guide }) {
  if (!guide) return null;
  return (
    <div className="rounded-2xl bg-slate-50 p-3.5">
      <p className="text-sm font-bold text-ink">이 단계에서 하는 일</p>
      <p className="mt-1 text-xs font-semibold leading-5 text-ink-2">{guide.what}</p>
      <p className="mt-2.5 text-xs font-medium text-ink-3">현장에서 확인할 것</p>
      <ul className="mt-1 space-y-1">
        {guide.checks.map((t, i) => (
          <li key={i} className="flex gap-1.5 text-xs font-semibold leading-5 text-ink-2">
            <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-emerald-500" strokeWidth={3} />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      {guide.tell ? (
        <p className="mt-2.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold leading-5 text-ink-2 ring-1 ring-slate-200">
          <span className="text-ink-3">이렇게 말하세요 · </span>
          {guide.tell}
        </p>
      ) : null}
    </div>
  );
}

// 공사기간 입력 — 입력 중에는 빈 값을 허용해 '1' 위에 '3'을 쳐도 '13'이 되지 않게 한다.
function DayCount({ value, onChange }) {
  const [text, setText] = useState(value === '' || value === null || value === undefined ? '' : String(value));
  useEffect(() => {
    setText(value === '' || value === null || value === undefined ? '' : String(value));
  }, [value]);
  const commit = () => {
    const n = parseInt(text, 10);
    const next = Number.isFinite(n) && n >= 1 ? Math.min(99, n) : 1;
    setText(String(next));
    onChange(String(next));
  };
  const bump = (delta) => {
    const base = parseInt(text, 10) || 1;
    const next = Math.min(99, Math.max(1, base + delta));
    setText(String(next));
    onChange(String(next));
  };
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label="공사기간 줄이기"
        onClick={() => bump(-1)}
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xl font-black text-ink-2 active:bg-slate-200"
      >
        −
      </button>
      <input
        className="field-input min-h-12 flex-1 px-2 text-center"
        inputMode="numeric"
        value={text}
        aria-label="공사기간"
        onFocus={(e) => {
          const el = e.target;
          el.select();
          // 탭한 위치로 커서가 옮겨가도 전체 선택이 유지되게 한 번 더
          requestAnimationFrame(() => {
            try {
              el.select();
            } catch (err) {}
          });
        }}
        onChange={(e) => setText(e.target.value.replace(/[^0-9]/g, ''))}
        onBlur={commit}
        placeholder="1"
      />
      <button
        type="button"
        aria-label="공사기간 늘리기"
        onClick={() => bump(1)}
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xl font-black text-ink-2 active:bg-slate-200"
      >
        +
      </button>
    </div>
  );
}

function EvidenceBlock({ c, update, calc, showToast }) {
  const group = evidenceFor(calc.trade, c);
  const spots = group.spots;
  const done = spots.filter((s) => c.evidence?.[s.id]).length;
  return (
    <SectionCard
      num="5"
      title={group.title}
      subtitle={group.hint}
      status={<Pill tone={done === spots.length ? 'ok' : 'plain'}>{done}/{spots.length}</Pill>}
    >
      <div className="space-y-2">
        {spots.map((s) => (
          <CheckRow
            key={s.id}
            checked={!!c.evidence?.[s.id]}
            onChange={(v) => update({ evidence: { ...(c.evidence || {}), [s.id]: v } })}
            label={s.label}
            hint={s.hint}
          />
        ))}
        <SmallButton
          className="w-full"
          onClick={() =>
            copyText(
              `${group.title} 촬영 안내\n${spots.map((s) => `· ${s.label} — ${s.hint}`).join('\n')}\n날짜가 보이게, 같은 자리에서 공사 전·후로 찍습니다.`,
              showToast,
              '촬영 안내를 복사했습니다'
            )
          }
        >
          <Copy className="h-4 w-4" /> 촬영 안내 복사
        </SmallButton>
      </div>
    </SectionCard>
  );
}

// 5단계 — 시공: 일정·날씨 → 타임라인 → 입금 → 발주 → 출근 안내 → 사진 체크 → 추가금
export default function BuildTab({ c, update, calc, gates, design, showToast, onMoveToArchive, onOpenNotice }) {
  const [tick, setTick] = useState(0);
  const [defectText, setDefectText] = useState('');
  const [wasteVehiclePick, setWasteVehiclePick] = useState('1톤');
  const [wasteCost, setWasteCost] = useState('');
  const [returnKind, setReturnKind] = useState('반품');
  const [returnItem, setReturnItem] = useState('');
  const [crewRole, setCrewRole] = useState('');
  const [crewCount, setCrewCount] = useState('1');
  const [crewWage, setCrewWage] = useState('');
  const [equipItem, setEquipItem] = useState('');
  const [equipDue, setEquipDue] = useState('');
  const [stockItem, setStockItem] = useState('');
  const [stockPlace, setStockPlace] = useState('창고');
  const [vehicleKind, setVehicleKind] = useState('주유');
  const [vehicleAmount, setVehicleAmount] = useState('');
  const [diaryWork, setDiaryWork] = useState('');
  const [optionItem, setOptionItem] = useState('');
  const [optionChoice, setOptionChoice] = useState('');
  const [specItem, setSpecItem] = useState('');
  const [specModel, setSpecModel] = useState('');
  const [delayReason, setDelayReason] = useState('날씨');
  const [keyLabel, setKeyLabel] = useState('');
  const [docName, setDocName] = useState('');
  const [docExpiry, setDocExpiry] = useState('');
  const [complaintKind, setComplaintKind] = useState('손님 민원');
  const [complaintText, setComplaintText] = useState('');
  const [partnerName, setPartnerName] = useState('');
  const [partnerTrade, setPartnerTrade] = useState('');
  const [partnerPhone, setPartnerPhone] = useState('');
  const [accessKind, setAccessKind] = useState('엘리베이터 예약');
  const [accessDate, setAccessDate] = useState('');
  const [deliveryItem, setDeliveryItem] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(timer);
  }, []);

  const setGate = (patch) => update({ gates: { ...c.gates, ...patch } });
  const setLiftGate = (patch) => update({ gates: { ...c.gates, lift: { ...(c.gates?.lift || {}), ...patch } } });

  const nextIdx = gates.findIndex((g) => !g.done);
  const statusFor = (gate, idx) => {
    if (gate.done) return <Pill tone="ok">완료</Pill>;
    if (idx === nextIdx) return <Pill tone="warn">다음 할 일</Pill>;
    return <Pill tone="plain" icon={false}>권장 {idx + 1}번째</Pill>;
  };

  const dispatchText = useMemo(() => dispatchMessage(c, calc), [c, calc]);
  const noticeText = useMemo(() => constructionNotice(c, calc), [c, calc]);
  const wp = waterproofStatus(c.gates || {});
  const trade = calc.trade;
  const hasBathScope = Array.isArray(c?.subScopes) && c.subScopes.length ? c.subScopes.includes('bathroom') : true;
  const isWaterproof =
    trade === 'bathroom' ||
    (trade === 'combined' && hasBathScope) ||
    (trade === 'tilewaterproof' && (c.tileWork?.mode || 'both') !== 'tile');
  const pay = calc.payments;
  // 입금 확인 체크는 입금 원장(paymentsLog)에 한 번만 기록한다.
  // 이미 기록된 돈은 다시 얹지 않고, 체크를 풀어도 돈은 지워지지 않는다(지우려면 4단계 입금 기록에서).
  const confirmPayment = (kind, gateKey, collection) => {
    const cumulative = kind === 'deposit' ? pay.deposit.amount : kind === 'mid' ? pay.deposit.amount + pay.mid.amount : calc.finalPrice;
    const amount = kind === 'deposit' ? pay.deposit.amount : kind === 'mid' ? pay.mid.amount : pay.balance.amount;
    update({
      gates: { ...c.gates, [gateKey]: true },
      collection,
      paymentsLog: ensureStagePayment(c.paymentsLog, { kind, amount, cumulative, date: kstToday() }),
      paidAmount: 0,
    });
  };
  const certGate = docGate(c, calc, 'cert', contentCertDraft(c, calc));
  const neighborGate = docGate(c, calc, 'neighbor', neighborMessage(c));
  const noticeGate = docGate(c, calc, 'notice');
  const dispatchGate = docGate(c, calc, 'dispatch', dispatchText);
  const orderGate = docGate(c, calc, 'order');
  const waterGate = docGate(c, calc, 'water', waterproofNotice(c));
  const mset = materialSetFor(c, trade);
  // 자재를 쓰는 공종만 업체별 발주를 연다 (폐기물·인력은 준비물만)
  const interiorStyle = hasInteriorStyle(c);
  // AI가 이 현장에 맞춰 뽑은 발주 리스트가 있으면 그것을 먼저 쓴다. 없을 때만 공종·세부 공종 기준 로컬 목록.
  const aiOrders = Array.isArray(c.aiAnalysis?.materialOrders) ? c.aiAnalysis.materialOrders : [];
  const orderGroups = useMemo(
    // 라운드151: 인력 현장은 인력사무소 배정 확정 체크가 필요해 발주 그룹을 연다 (폐기물만 제외).
    () => (aiOrders.length ? aiOrders : trade === 'waste' ? [] : buildOrderGroups(c, calc, design, mset)),
    [c, calc, design, mset, trade, aiOrders]
  );
  const ordersFromAi = aiOrders.length > 0;
  const showOrders = orderGroups.length > 0;
  const orderChecks = c.orderChecks || {};
  const doneCount = orderGroups.filter((g) => orderCheckState(orderChecks[g.id], g, c.startDate || '') === 'done').length;

  const mgmt = managementChecklist(c, trade);
  const startDate = c.startDate || '';
  const workDays = Math.max(1, parseInt(c.workDays, 10) || estimateWorkDays(c, calc, design?.days || 0));
  const aiPlan = c.aiAnalysis?.buildPlan;
  const timeline = useMemo(() => {
    const base = buildTimeline(c, calc, gates);
    if (aiPlan?.phases?.length) {
      return aiPlan.phases.map((ph, i) => ({ label: ph.label, items: ph.items, done: !!base[i]?.done }));
    }
    return base;
  }, [c, calc, gates, aiPlan]);
  // 타임라인은 3묶음(사전 준비·시공 당일·완료)이라 '0/4 완료'로 보이면 목록과 숫자가 안 맞는다
  const phaseDone = timeline.filter((p) => p.done).length;
  const sched = calendarSchedule(c, calc, design?.days || 0);
  const endDate = startDate ? addDaysISO(startDate, sched.calendarDays - 1) : '';

  const buyAllOrder = () => {
    const next = { ...orderChecks };
    orderGroups.forEach((g) => {
      next[g.id] = makeOrderCheck(g, kstToday(), c.startDate || '');
    });
    update({ orderChecks: next });
    showToast(`발주 ${orderGroups.length}곳을 모두 완료로 표시했습니다`);
  };

  const guideKey = isWaterproof
    ? 'waterproof'
    : trade === 'combined' && !interiorStyle
    ? (hasScope(c, 'demolition') ? 'demolition' : 'groundwork')
    : trade;
  const guide3 = STEP_GUIDES[guideKey] || STEP_GUIDES.generic;

  const aiCrew = c.aiAnalysis?.crew || [];
  const crew = c.crew && c.crew.length ? c.crew : defaultCrew(trade, c, calc);
  const crewLine = crewTextOf(crew);
  const vehicleLine =
    trade === 'waste'
      ? `${wasteVehicle(c).label} 1대 (약 ${wasteVehicle(c).tons}톤)`
      : trade === 'labor'
      ? '차량 없음 (현장 집결)'
      : '1톤 카고 1대 (자재·폐기물)';
  const prepByTrade =
    trade === 'waste'
      ? '마대(종류별) · 계량증명서 챙길 것 · 작업장갑 · 안전화'
      : trade === 'labor'
      ? '기초안전보건교육 이수증 · 안전화 · 장갑'
      : trade === 'demolition'
      ? '기초안전보건교육 이수증 · 안전화 · 장갑 · 마대 · 커터날'
      : '기초안전보건교육 이수증 · 안전화 · 장갑 · 보양재 · 청소도구';
  const stage3Title =
    isWaterproof
      ? '방수 물 채움 확인 48시간'
      : trade === 'waste'
      ? '차에 싣기·종류별 분리·무게 확인'
      : ['wallpaper', 'film'].includes(trade)
      ? '밑작업·건조 및 마감 검수'
      : ['kitchen', 'plumbing'].includes(trade)
      ? '급배수·수평 및 마감 검수'
      : aiPlan?.phases?.[1]?.label || '공정·마감 검수';
  const prepLine = aiPlan?.checks?.length ? `${prepByTrade} · ${aiPlan.checks.slice(0, 2).map((x) => x.label).join(' · ')}` : prepByTrade;

  // 일차별 브리핑 — 공사기간만큼 1일차·2일차…를 만들고 그날 인원·차량·작업을 보여준다
  const crewForPlan = aiCrew.length ? aiCrew.map((p) => ({ role: p.role, count: p.count })) : crew;
  const dayPlans = useMemo(
    () => buildDayPlans({ c, calc, workDays, startDate, crew: crewForPlan, trade }),
    [c, calc, workDays, startDate, crewForPlan, trade]
  );
  const [dayIdx, setDayIdx] = useState(0);
  useEffect(() => {
    if (dayIdx > dayPlans.length - 1) setDayIdx(0);
  }, [dayPlans.length, dayIdx]);
  const dayPlan = dayPlans[Math.min(dayIdx, dayPlans.length - 1)];
  const proc = { ...processPlan(c, calc), workDays: sched.workDays, cureDays: sched.cureDays, calendarDays: sched.calendarDays };

  return (
    <div className="space-y-4">
      {/* 1. 시공 일정 */}
      <SectionCard num="1" title="시공 일정" subtitle="시작일을 넣으면 그날부터 공사기간 날씨를 맞춰 보여드립니다." status={<Pill tone={startDate ? 'info' : 'warn'}>{startDate ? `${korDateLabel(startDate)}~ · ${workDays}일` : '날짜 미정'}</Pill>}>
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-3">
            <Field label="시공 시작일">
              <KoreanDateInput
                value={startDate}
                onChange={(e) => update({ startDate: e.target.value, dispatch: { ...(c.dispatch || {}), date: e.target.value } })}
                aria-label="시공 시작일"
              />
            </Field>
            <Field label="공사기간 (일)">
              <DayCount
                value={c.workDays === '' || c.workDays === undefined ? workDays : c.workDays}
                onChange={(v) => update({ workDays: v })}
              />
            </Field>
          </div>
          <div className="flex gap-2">
            <SmallButton
              className="flex-1"
              onClick={() => {
                const today = kstToday();
                update({ startDate: today, dispatch: { ...(c.dispatch || {}), date: today } });
              }}
            >
              오늘 시작
            </SmallButton>
            <SmallButton className="flex-1" onClick={() => update({ startDate: '', workDays: '', dispatch: { ...(c.dispatch || {}), date: '' } })}>
              날짜 지우기
            </SmallButton>
          </div>
          {startDate ? (
            <p className="rounded-xl bg-slate-50 px-3 py-2 text-2xs font-medium leading-4 text-ink-3">
              {korDateLabel(startDate)} ~ {korDateLabel(endDate)} · {periodDaysLabel(sched)} (한국 시간 기준)
            </p>
          ) : null}
          {holidayWorkDays(dayPlans).length ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold leading-5 text-rose-900" role="alert">
              공휴일 작업일이 들어 있어요 ({holidayWorkDays(dayPlans).map((p) => `${p.dateLabel} ${p.holiday}`).join(', ')}) — 관리사무소·자재상·인부가 쉬는 날이라 공사가 막힐 수 있으니, 약속하기 전에 먼저 확인하세요.
            </p>
          ) : null}
          {weekendWorkDays(dayPlans).length ? (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-900" role="alert">
              주말 작업일이 들어 있어요 ({weekendWorkDays(dayPlans).map((p) => p.dateLabel).join(', ')}) — 아파트·상가는 관리사무소가 토·일요일 공사를 막는 곳이 많으니, 손님·인부에게 약속하기 전에 먼저 확인하세요.
            </p>
          ) : null}
          <Fold label="인부 안내에 넣을 것 (있을 때만)" hint="출근·종료 시간 · 집결 · 주차 · 일당 · 지급일 — 적어 둔 것만 인부 문자에 들어갑니다">
          <div className="grid grid-cols-2 gap-3">
            <Field label="인부 출근 시간">
              <KoreanTimeInput value={c.dispatch?.time || '08:00'} onChange={(e) => update({ dispatch: { ...(c.dispatch || {}), time: e.target.value } })} aria-label="인부 출근 시간" />
            </Field>
            <Field label="집결 장소 (있을 때만)">
              <TextInput value={c.dispatch?.meeting || ''} onChange={(e) => update({ dispatch: { ...(c.dispatch || {}), meeting: e.target.value } })} placeholder="예: 1층 경비실 앞" aria-label="집결 장소" />
            </Field>
            <Field label="주차 안내 (있을 때만)" className="col-span-2">
              <TextInput value={c.dispatch?.parking || ''} onChange={(e) => update({ dispatch: { ...(c.dispatch || {}), parking: e.target.value } })} placeholder="예: 지하 2층 방문 주차, 경비실 등록" aria-label="주차 안내" />
            </Field>
            <Field label="인부 종료 시간 (있을 때만)">
              <KoreanTimeInput allowEmpty value={c.dispatch?.endTime || ''} onChange={(e) => update({ dispatch: { ...(c.dispatch || {}), endTime: e.target.value } })} aria-label="인부 종료 시간" />
            </Field>
            <Field label="일당 (만원, 있을 때만)">
              <TextInput inputMode="decimal" value={c.dispatch?.dayPay ?? ''} onChange={(e) => update({ dispatch: { ...(c.dispatch || {}), dayPay: e.target.value } })} placeholder="예: 22" aria-label="일당 만원" />
            </Field>
            <Field label="지급일 안내 (있을 때만)" className="col-span-2">
              <TextInput value={c.dispatch?.payDay || ''} onChange={(e) => update({ dispatch: { ...(c.dispatch || {}), payDay: e.target.value } })} placeholder="예: 작업 끝난 날 계좌로 바로" aria-label="지급일 안내" />
            </Field>
          </div>
          <p className="mt-2 text-xs font-medium leading-5 text-ink-3">집결 장소·주차·종료 시간·일당·지급일은 적어 둔 것만 인부 문자에 들어갑니다. 비워 두면 지어내지 않습니다. 인부 문자는 6단계 글 모음에서 복사합니다.</p>
          </Fold>
        </div>
      </SectionCard>

      <SectionCard fold title="공정 순서 · 기공" subtitle={`작업 ${proc.workDays}일 · 달력으로는 ${proc.calendarDays}일 (굳히기(양생)·담수 대기 ${proc.cureDays}일 포함)`}>
        <div className="space-y-1.5">
          {proc.warnings.map((w, i) => (
            <p key={i} className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold leading-5 text-rose-800">{w}</p>
          ))}
          {proc.steps.map((st, i) => (
            <div key={st.id} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200">
              <p className="text-xs font-medium text-ink">{i + 1}. {st.label} <span className="font-medium text-ink-3">· {st.role} · {st.space}</span></p>
              {st.cureDays ? <span className="shrink-0 rounded bg-amber-50 px-1.5 py-0.5 text-xs font-semibold text-amber-800">대기 {st.cureDays}일</span> : null}
            </div>
          ))}
          {proc.steps.filter((st) => st.cureLabel).map((st) => (
            <p key={st.id} className="text-xs font-semibold leading-5 text-amber-800">{st.label}: {st.cureLabel}</p>
          ))}
          {proc.steps.flatMap((a, i) => proc.steps.slice(i + 1).map((b) => ({ a, b, r: checkParallel(a.id, b.id) })))
            .filter((x) => x.r.level !== 'ok').slice(0, 3).map((x, i) => (
              <p key={i} className="text-xs font-semibold leading-5 text-amber-800">
                {x.a.label} + {x.b.label}: {x.r.message}
              </p>
            ))}
        </div>
      </SectionCard>

      {/* 실측 입력 (라운드31 → 라운드32 묻힘 해소): 완료·잔금 단계에서는 접지 않고
          계약·정산 2칸을 먼저 보여준다. 나머지(수동 발송가·일수·원가)는 접어 둔다. */}
      <div id="actuals-card">
      <SectionCard
        fold={!needsActuals(c) && !['balance', 'closed'].includes(c.stage)}
        title="실제로 든 것 기록"
        subtitle={needsActuals(c)
          ? '공사가 끝났습니다 — 계약·정산 금액만 적어 주세요. 다음 견적이 정확해집니다. 손님 문서에는 안 나갑니다.'
          : '끝난 뒤 적어두면 다음 견적이 정확해집니다. 손님 문서에는 안 나갑니다.'}
      >
        <div className="mb-2 rounded-xl bg-slate-50 px-3 py-2">
          <p className="text-sm font-medium text-ink">
            보낸 견적 금액 {sentPriceOf(c).man ? `${Math.round(sentPriceOf(c).man).toLocaleString('ko-KR')}만원${sentPriceOf(c).source === 'quoteVersion' ? ' (보낸 견적 기록에서 자동)' : ''}` : '아직 기록 없음 — 아래 자세한 기록에 직접 적어 주세요'}
          </p>
          {(() => { const s = actualsSummary(c); return s.sentSuspicious ? (
            <p className="mt-0.5 text-xs font-semibold text-rose-700">
              직접 적은 보낸 금액이 계약·정산 금액과 너무 다릅니다. 자릿수를 확인해 주세요 — 확인 전에는 집계에 넣지 않습니다.
            </p>) : (s.contractDiffPct !== null || s.settledDiffPct !== null) ? (
            <p className="mt-0.5 text-xs font-medium text-ink-3">
              {s.contractDiffPct !== null ? `계약가는 보낸 금액보다 ${s.contractDiffPct > 0 ? '+' : ''}${s.contractDiffPct}% ` : ''}
              {s.settledDiffPct !== null ? `정산가는 ${s.settledDiffPct > 0 ? '+' : ''}${s.settledDiffPct}%` : ''}
            </p>) : null; })()}
        </div>
        {actualsSummary(c).amountSuspicious ? (
          <p className="mb-2 rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium leading-6 text-rose-800" role="alert">
            계약·정산 금액이 보낸 금액과 너무 다릅니다. 자릿수를 확인해 주세요 — 확인 전에는 집계에 넣지 않습니다.
          </p>
        ) : null}
        {/* 라운드91 한 줄 기록: 대부분은 보낸 금액 그대로 계약·정산된다. 숫자 타이핑 없이 한 번 눌러 끝낸다. */}
        {sentPriceOf(c).man > 0 && !actualsSummary(c).usable ? (
          <button
            type="button"
            className="mb-2 min-h-14 w-full rounded-2xl bg-slate-900 px-4 text-base font-medium text-white active:bg-slate-700"
            onClick={() => {
              const man = String(Math.round(sentPriceOf(c).man));
              update({ actuals: { ...(c.actuals || {}), contractMan: c.actuals?.contractMan || man, settledMan: c.actuals?.settledMan || man } });
              showToast?.('보낸 금액 그대로 계약·정산으로 기록했습니다. 다르면 아래 칸에서 고쳐 주세요');
            }}
          >
            보낸 금액({Math.round(sentPriceOf(c).man).toLocaleString('ko-KR')}만원) 그대로 계약했어요
          </button>
        ) : null}
        {actualsSummary(c).usable ? (
          <p className="mb-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium leading-6 text-emerald-900">
            기록됐어요 — 이 현장은 다음 견적 정확도를 재는 표본에 들어갑니다. 금액이 다르면 아래 칸에서 고치면 됩니다.
          </p>
        ) : null}
        <div className="grid grid-cols-2 gap-2">
          {[['contractMan', '계약 금액(만원)'], ['settledMan', '정산 금액(만원)']].map(([k, label]) => (
            <Field key={k} label={label}>
              {/* 라운드111: 1억2천처럼 적어도 된다 — 글자를 지워 12로 만들지 않는다 */}
              <TextInput inputMode="decimal" aria-label={label} value={c.actuals?.[k] ?? ''} placeholder="예: 320 또는 1억2천"
                onChange={(e) => update({ actuals: { ...(c.actuals || {}), [k]: e.target.value.replace(/[^\d.억천만백원,\s]/g, '') } })}
                onBlur={(e) => {
                  const raw = e.target.value.trim();
                  if (!raw) return;
                  const parsed = parseManwonInput(raw);
                  if (parsed.ok) update({ actuals: { ...(c.actuals || {}), [k]: String(parsed.amount) } });
                  else showToast?.(`${label}: ${parsed.reason}`);
                }} />
            </Field>
          ))}
        </div>
        <Details label="자세한 기록 (보낸 금액 직접 입력·일수·원가)" className="mt-2">
          <div className="grid grid-cols-2 gap-2">
            {[['sentMan', '보낸 견적 금액(만원, 자동이면 비워두기)'], ['days', '실제 작업일수'], ['waitDays', '기다린 날'], ['crewDays', '연인원(명·일)'], ['costMan', '실제 원가(만원)']].map(([k, label]) => {
              const money = k === 'sentMan' || k === 'costMan';
              return (
              <Field key={k} label={label}>
                <TextInput inputMode="decimal" aria-label={label} value={c.actuals?.[k] ?? ''}
                  onChange={(e) => update({ actuals: { ...(c.actuals || {}), [k]: e.target.value.replace(money ? /[^\d.억천만백원,\s]/g : /[^\d.]/g, '') } })}
                  onBlur={money ? (e) => {
                    const raw = e.target.value.trim();
                    if (!raw) return;
                    const parsed = parseManwonInput(raw);
                    if (parsed.ok) update({ actuals: { ...(c.actuals || {}), [k]: String(parsed.amount) } });
                    else showToast?.(`${label}: ${parsed.reason}`);
                  } : undefined} />
              </Field>
              );
            })}
          </div>
        </Details>
        {Number(c.actuals?.costMan) > 0 && Number(c.actuals?.contractMan) > 0 ? (
          <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-ink">
            실제 남는 돈 {Math.round(Number(c.actuals.contractMan) - Number(c.actuals.costMan)).toLocaleString('ko-KR')}만원
            (견적 원가 {Math.round(calc.totalDirectCost).toLocaleString('ko-KR')}만원과 비교)
          </p>
        ) : null}
        {answeredAxes(c).length ? (
          <div className="mt-3">
            <p className="text-xs font-bold text-ink">견적 때 답한 내용이 실제로 맞았나요?</p>
            <p className="mt-0.5 text-xs font-medium text-ink-3">같은 버튼을 다시 누르면 모름으로 돌아갑니다.</p>
            <div className="mt-1.5 space-y-1.5">
              {answeredAxes(c).map((axis) => {
                const mark = (v) => {
                  const identify = { ...(c.actuals?.identify || {}) };
                  if (identify[axis.id] === v) delete identify[axis.id];
                  else identify[axis.id] = v;
                  update({ actuals: { ...(c.actuals || {}), identify } });
                };
                return (
                  <div key={axis.id} className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-ink-2">{axis.label}</span>
                    <SmallButton onClick={() => mark('yes')}>
                      {c.actuals?.identify?.[axis.id] === 'yes' ? '✓ 맞았어요' : '맞았어요'}
                    </SmallButton>
                    <SmallButton onClick={() => mark('no')}>
                      {c.actuals?.identify?.[axis.id] === 'no' ? '✓ 틀렸어요' : '틀렸어요'}
                    </SmallButton>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </SectionCard>
      </div>

      {/* 날짜를 넣기 전에는 날씨 카드도 띄우지 않는다 — '날짜 미정'만 두 번 보이면 헷갈린다 */}
      {startDate ? <WeatherStrip region={c.region} startDate={startDate} days={workDays} /> : null}

      {/* 2. 공종별 타임라인 */}
      <Card className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-start gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-sm font-bold text-brand-strong">2</span>
            <div className="min-w-0">
            <p className="text-base font-bold text-ink">시공 타임라인</p>
            <p className="mt-0.5 text-xs font-medium text-ink-3">
              {trade === 'waste'
                ? '전날 배차·인력 확정 → 당일 수거·상차·계근 → 완료 사진·정산'
                : trade === 'labor'
                ? '전날 인원·숙련 확정 → 당일 집결·작업 → 완료 확인·정산'
                : '공사 2일 전 준비 → 시공 당일 → 완료·잔금 순서입니다.'}
            </p>
            </div>
          </div>
          <Pill tone={phaseDone === timeline.length ? 'ok' : 'info'}>
            {phaseDone}/{timeline.length} 단계 완료
          </Pill>
        </div>
        <ProgressTrack value={phaseDone} max={timeline.length} className="mt-3" tone={phaseDone === timeline.length ? 'good' : 'brand'} />
        <div className="mt-3 space-y-2.5">
          {timeline.map((ph, i) => (
            <div key={ph.label} className="flex gap-2.5">
              <div className="flex flex-col items-center">
                <span className={cx('flex h-6 w-6 items-center justify-center rounded-full text-2xs font-bold', ph.done ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-ink-3')}>
                  {ph.done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
                </span>
                {i < timeline.length - 1 ? <span className="mt-1 w-px flex-1 bg-slate-200" /> : null}
              </div>
              <div className="min-w-0 flex-1 pb-1">
                <p className={cx('text-sm font-bold', ph.done ? 'text-emerald-700' : 'text-ink')}>{ph.label}</p>
                <p className="mt-0.5 text-xs font-medium leading-5 text-ink-3">{ph.items.join(' · ')}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs leading-5 text-ink-3">
          순서대로 체크하시면 됩니다. <b className="text-ink-2">필요한 항목부터 바로 열어 고칠 수 있습니다.</b>
        </p>
      </Card>

      {aiPlan && (aiPlan.checks?.length || aiPlan.tell || aiPlan.notes?.length) ? (
        <Fold label="이 현장 맞춤 시공 안내" hint="AI가 고른 확인 포인트만">
          <p className="flex items-center gap-1.5 text-base font-bold text-ink">🤖 이 현장 맞춤 시공 안내</p>
          <p className="mt-0.5 text-xs font-medium text-ink-3">사진·요청서·층수·엘베·포함 공종을 보고 AI가 이 현장에만 해당하는 것만 골랐습니다.</p>
          {aiPlan.checks?.length ? (
            <div className="mt-2 space-y-1.5">
              {aiPlan.checks.map((x, i) => (
                <div key={i} className="rounded-xl bg-slate-50 px-3 py-2">
                  <p className="text-xs font-semibold leading-5 text-ink">{x.label}</p>
                  {x.why ? <p className="text-2xs leading-4 text-ink-3">{x.why}</p> : null}
                </div>
              ))}
            </div>
          ) : null}
          {aiPlan.tell ? (
            <p className="mt-2 rounded-xl bg-brand-soft px-3 py-2 text-xs font-semibold leading-5 text-brand-strong">
              인부에게 · {aiPlan.tell}
            </p>
          ) : null}
          {aiPlan.notes?.length ? (
            <ul className="mt-2 space-y-0.5">
              {aiPlan.notes.map((n, i) => (
                <li key={i} className="text-xs font-semibold leading-5 text-amber-900">· {n}</li>
              ))}
            </ul>
          ) : null}
        </Fold>
      ) : null}

      {/* 3. 입금 확인 */}
      <SectionCard
        num="3"
        title="계약금·중도금·잔금 받기"
        subtitle="받을 금액이 각각 얼마인지 여기서 바로 보입니다. 입금 확인하면 장부 수금 상태도 같이 바뀝니다."
        status={statusFor(gates[0], 0)}
      >
        <div className="space-y-3">
          <StepGuide guide={STEP_GUIDES.gate1} />
          <div className="space-y-2">
            {pay.deposit.ratio > 0 ? (
              <>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
                  <span className="text-sm font-semibold text-ink-2">계약금 {pay.deposit.ratio}%</span>
                  <span className="num text-base font-bold text-ink">{Math.round(pay.deposit.amount).toLocaleString('ko-KR')}만원</span>
                </div>
                <CheckRow
                  checked={!!c.gates?.deposit}
                  onChange={(v) => {
                    if (v) confirmPayment('deposit', 'deposit', 'deposit_paid');
                    else setGate({ deposit: false });
                  }}
                  label={`계약금 ${Math.round(pay.deposit.amount).toLocaleString('ko-KR')}만원 입금 확인`}
                  hint="통장 입금 내역을 확인하고 체크하세요"
                />
              </>
            ) : (
              <div className="rounded-xl bg-amber-50 px-3 py-2.5">
                <p className="text-sm font-bold text-amber-900">{pay.mid.ratio > 0 ? `계약금 없음 — 중도금 ${Math.round(pay.mid.amount).toLocaleString('ko-KR')}만원부터 받습니다` : `계약금·중도금 없음 — 완료 후 전액 ${Math.round(pay.balance.amount).toLocaleString('ko-KR')}만원 수금`}</p>
                <p className="mt-0.5 text-xs font-semibold leading-5 text-amber-800">계약금 0%로 잡힌 현장입니다. 자재비는 우리가 먼저 쓰고, {pay.mid.ratio > 0 ? '공사 중간 중도금부터 받습니다.' : '공사 끝난 뒤 한 번에 받습니다.'}</p>
              </div>
            )}
            <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
              <span className="text-sm font-semibold text-ink-2">중도금 {pay.mid.ratio}%</span>
              <span className="num text-base font-bold text-ink">{Math.round(pay.mid.amount).toLocaleString('ko-KR')}만원</span>
            </div>
            <CheckRow
              checked={!!c.gates?.midPaid}
              onChange={(v) => {
                if (v) confirmPayment('mid', 'midPaid', 'mid_paid');
                else setGate({ midPaid: false });
              }}
              label={`중도금 ${Math.round(pay.mid.amount).toLocaleString('ko-KR')}만원 입금 확인`}
              hint="철거·주요 공정이 끝난 뒤 받는 금액입니다"
            />
            <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
              <span className="text-sm font-semibold text-ink-2">잔금 {pay.balance.ratio}%</span>
              <span className="num text-base font-bold text-ink">{Math.round(pay.balance.amount).toLocaleString('ko-KR')}만원</span>
            </div>
            <CheckRow
              checked={!!c.gates?.balancePaid}
              onChange={(v) => {
                if (v) confirmPayment('balance', 'balancePaid', 'settled');
                else { setGate({ balancePaid: false }); const col = collectionAfterBalanceUncheck(c); if (col !== c.collection) update({ collection: col }); }
              }}
              label={`잔금 ${Math.round(pay.balance.amount).toLocaleString('ko-KR')}만원 입금 확인`}
              hint="공사 끝나고 확인한 뒤 받습니다"
            />
          </div>
          <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-800">
            입금 확인 {[[pay.deposit.ratio > 0, c.gates?.deposit], [pay.mid.ratio > 0, c.gates?.midPaid], [pay.balance.ratio > 0, c.gates?.balancePaid]].filter(([on, done]) => on && done).length}/{[pay.deposit, pay.mid, pay.balance].filter((s) => s.ratio > 0).length} · 받은 돈{' '}
            {Math.round(calc.paid).toLocaleString('ko-KR')}만원 · 남은 금액 {Math.round(calc.remaining).toLocaleString('ko-KR')}만원
          </p>
          <p className="text-2xs font-medium leading-4 text-ink-3">
            체크하면 입금 기록에 한 번만 남습니다. 체크를 풀어도 받은 돈은 지워지지 않으니, 잘못 넣었으면 4단계 ‘입금 기록’에서 고치거나 지우세요.
          </p>
          {!c.gates?.deposit && pay.deposit.ratio > 0 ? (
            <WarningBox>계약금 없이 자재를 주문하면, 손님이 취소할 때 자재값을 그대로 떠안습니다.</WarningBox>
          ) : null}
        </div>
      </SectionCard>

      {/* 4. 업체별 발주 — 켜 둔 공종의 자재·장비만 */}
      {showOrders ? (
        <Fold label="자재·장비 발주 리스트 (업체별)" hint="업체별로 복사해 보내면 됩니다">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-base font-bold text-ink">
                <ClipboardList className="h-4 w-4 text-brand-strong" /> 자재·장비 발주 리스트 (업체별)
              </p>
              <p className="mt-0.5 text-xs font-medium leading-4 text-ink-3">
                {ordersFromAi
                  ? '🤖 AI가 이 현장(공종·규모)에 맞춰 뽑은 발주입니다. 업체별로 복사해 보내세요.'
                  : '업체마다 취급 품목이 다릅니다. 해당 업체에만 보낼 발주 내용을 복사해 쓰세요.'}
              </p>
            </div>
            <Pill tone={doneCount === orderGroups.length ? 'ok' : 'warn'}>
              {doneCount}/{orderGroups.length} {trade === 'labor' ? '배정' : '발주'}
            </Pill>
          </div>
          {!orderGate.ok ? (
            <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-bold leading-6 text-amber-900" role="alert">
              {orderGate.missing.join(' ')} 규모를 가정한 수량은 화면에도 보여 주지 않습니다. 몇 평인지 넣으면 수량이 나옵니다.
            </p>
          ) : null}
          {mset && interiorStyle ? (
            <p className="mt-2 rounded-xl bg-brand-soft px-3 py-2 text-xs font-semibold leading-5 text-brand-strong">
              선택한 자재 세트 · {mset.label}({mset.tier}) — {mset.spec.slice(0, 2).join(' / ')}
            </p>
          ) : null}
          {BRAND_PRICES[calc.trade] && interiorStyle ? (
            <div className="mt-2 rounded-xl bg-slate-50 p-2.5">
              <p className="text-2xs font-semibold text-ink-2">브랜드별 기준 가격 (참고)</p>
              <div className="mt-1 space-y-0.5">
                {BRAND_PRICES[calc.trade].map((b) => (
                  <div key={b.label} className="flex items-baseline justify-between gap-2 text-xs leading-4">
                    <span className="min-w-0 font-semibold text-ink-2">{b.label}</span>
                    <span className="shrink-0 font-bold text-ink-3">{b.price}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-3 space-y-2.5">
            {orderGroups.map((g) => {
              const checkState = orderCheckState(orderChecks[g.id], g, c.startDate || '');
              const done = checkState === 'done';
              const stale = checkState === 'stale' || checkState === 'stale-date';
              const isAgency = g.id === 'agency';
              const doneAt = typeof orderChecks[g.id] === 'object' ? orderChecks[g.id]?.at : '';
              return (
                <div key={g.id} className={cx('rounded-2xl border p-3', done ? 'border-emerald-200 bg-emerald-50/40' : stale ? 'border-amber-300 bg-amber-50/60' : 'border-slate-200 bg-white')}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 flex-1 text-sm font-bold leading-5 text-ink">{g.vendor}</p>
                    <button
                      type="button"
                      aria-label={`${g.vendor} 발주 완료`}
                      aria-pressed={done}
                      disabled={!orderGate.ok}
                      onClick={() => update({ orderChecks: { ...orderChecks, [g.id]: done ? false : makeOrderCheck(g, kstToday(), c.startDate || '') } })}
                      className={cx('flex min-h-12 shrink-0 items-center gap-1 rounded-lg px-2 text-2xs font-medium', done ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-ink-3')}
                    >
                      {done ? <PackageCheck className="h-3.5 w-3.5" /> : null}
                      {done ? `${isAgency ? '배정 확정' : '발주 완료'}${doneAt ? ` ${korDateLabel(doneAt)}` : ''}` : checkState === 'stale-date' ? '시작일 바뀜 · 납기 다시 확인' : stale ? '내용 바뀜 · 다시 확인' : isAgency ? '배정 확정 전' : '발주 전'}
                    </button>
                  </div>
                  <ul className="mt-1.5 space-y-1">
                    {g.items.map((it, i) => (
                      <li key={i} className="flex items-start justify-between gap-2 text-xs leading-5">
                        <span className="min-w-0 text-ink-2">
                          <span className="font-bold text-ink">{it.name}</span>
                          {it.spec && !calc.sizeUnknown ? <span className="text-ink-3"> / {it.spec}</span> : null}
                        </span>
                        <span className="shrink-0 text-right font-bold tabular-nums text-ink-2">{calc.sizeUnknown ? '규모 확인 후' : it.qty}</span>
                      </li>
                    ))}
                  </ul>
                  {g.tips.length ? (
                    <div className="mt-1.5 rounded-xl bg-amber-50 px-2.5 py-2">
                      {g.tips.map((t, i) => (
                        <p key={i} className="flex gap-1 text-2xs font-semibold leading-4 text-amber-900">
                          <Info className="mt-0.5 h-3 w-3 shrink-0" /> {t}
                        </p>
                      ))}
                    </div>
                  ) : null}
                  <SmallButton className="mt-2 w-full" disabled={!orderGate.ok} onClick={() => copyVendorText(g.message, showToast, `${g.vendor} 발주 내용을 복사했습니다`)}>
                    <Copy className="h-4 w-4" /> 이 업체 발주 내용 복사
                  </SmallButton>
                </div>
              );
            })}
          </div>
          {doneCount < orderGroups.length ? (
            <SmallButton variant="dark" className="mt-2.5 w-full" disabled={!orderGate.ok} onClick={buyAllOrder}>
              <Check className="h-4 w-4" /> 모두 발주 완료로 표시
            </SmallButton>
          ) : null}
        </Fold>
      ) : null}

      {/* 관리실 신고·보양 — 필요한 현장만 */}
      <SectionCard fold
        num="4"
        title="관리실 신고·가리기(보양)·사다리차 승인"
        subtitle="이 4가지를 해두면 인부가 헛걸음하지 않습니다. 필요 없는 건 앱이 뺐습니다."
        status={statusFor(gates[1], 1)}
      >
        <div className="space-y-3">
          <StepGuide guide={STEP_GUIDES.gate2} />
          <div className="space-y-2">
            {mgmt.filter((m) => m.applicable).map((m) => (
              <CheckRow key={m.id} checked={!!c.gates?.lift?.[m.id]} onChange={(v) => setLiftGate({ [m.id]: v })} label={m.label} hint={m.hint} />
            ))}
            {mgmt.some((m) => !m.applicable) ? (
              <p className="rounded-xl bg-slate-50 px-3 py-2 text-2xs font-medium leading-4 text-ink-3">
                해당 없음 · {mgmt.filter((m) => !m.applicable).map((m) => `${m.label}(${m.skipWhy})`).join(', ')}
              </p>
            ) : null}
          </div>

          <div className="rounded-2xl bg-slate-50 p-3">
            <p className="text-sm font-semibold text-slate-600">이웃 인사·안내문</p>
            <p className="mt-1.5 rounded-xl bg-white px-3 py-2 text-xs leading-6 text-ink-2 ring-1 ring-slate-200">{neighborMessage(c)}</p>
            {!neighborGate.ok || !noticeGate.ok ? (
              <div className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-900 ring-1 ring-amber-200" role="alert">
                아직 보낼 수 없습니다
                <ul className="mt-1 list-disc space-y-0.5 pl-5 font-semibold">
                  {[...new Set([...neighborGate.missing, ...noticeGate.missing])].map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="mt-2 grid grid-cols-2 gap-2">
              <SmallButton disabled={!neighborGate.ok} onClick={() => copyGuardedText(neighborMessage(c), showToast, '이웃 인사 문자를 복사했습니다')}>
                <Copy className="h-4 w-4" /> 인사 문자 복사
              </SmallButton>
              <SmallButton variant="dark" disabled={!noticeGate.ok} onClick={() => (onOpenNotice ? onOpenNotice() : window.print())}>
                <Printer className="h-4 w-4" /> 공사 안내문 뽑기
              </SmallButton>
            </div>
            <p className="mt-1.5 text-xs font-medium leading-5 text-ink-3">
              엘리베이터·현관에 붙이는 A4 안내문입니다. 6단계 문서에서 인쇄·PDF로 저장하세요.
            </p>
          </div>
        </div>
      </SectionCard>

      {/* 착공 전 안전 점검 (라운드167) — 전기·가스 차단 확인을 날짜와 함께 남긴다 */}
      <SectionCard fold title="착공 전 안전 점검" subtitle="공사 시작 전에 한 번씩 확인하고 눌러 두세요. 확인한 날짜가 남습니다."
        status={<Pill tone={safetyProgress(c).open ? 'warn' : 'info'}>{safetyProgress(c).done}/{safetyProgress(c).total} 확인</Pill>}>
        <div className="space-y-2">
          {safetyProgress(c).items.map((item) => {
            const chk = safetyProgress(c).checks[item.id];
            return (
              <CheckRow key={item.id} checked={!!chk?.done}
                onChange={() => update({ safetyChecks: toggleSafetyCheck(c.safetyChecks, item.id, kstToday()) })}
                label={item.label} hint={chk?.done && chk.date ? `${korDateLabel(chk.date)} 확인 · ${item.hint}` : item.hint} />
            );
          })}
          {c.startDate && c.startDate <= kstToday() && safetyProgress(c).open > 0 ? (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-900 ring-1 ring-amber-200" role="alert">
              공사가 시작됐는데 안전 점검 {safetyProgress(c).open}개가 아직입니다. 전기·가스 차단부터 확인하세요.
            </p>
          ) : null}
        </div>
      </SectionCard>

      {/* 폐기물 실제 반출 기록 (라운드166) — 견적 차량값과 실제 대수·실비를 대조한다 */}
      <SectionCard fold title="폐기물 반출 기록" subtitle="차가 나갈 때마다 한 줄씩 적어 두세요. 견적 차량값과 실제가 얼마나 다른지 보입니다."
        status={<Pill tone="info">{wasteLogSummary(c.wasteLog).trips}대 기록</Pill>}>
        <div className="space-y-2">
          {normalizeWasteLog(c.wasteLog).map((w) => (
            <div key={w.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200">
              <p className="min-w-0 flex-1 text-sm font-semibold leading-5 text-ink">
                {w.vehicle} {w.trips}대{w.costMan > 0 ? ` · 실비 ${Math.round(w.costMan).toLocaleString('ko-KR')}만원` : ' · 실비 미기록'}
                <span className="block text-xs font-medium text-ink-3">{w.date ? korDateLabel(w.date) : '날짜 없음'}{w.memo ? ` · ${w.memo}` : ''}</span>
              </p>
              <button type="button" aria-label="반출 기록 삭제" onClick={() => update({ wasteLog: removeWasteEntry(c.wasteLog, w.id) })}
                className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold text-rose-700">삭제</button>
            </div>
          ))}
          {!normalizeWasteLog(c.wasteLog).length ? <p className="text-xs font-medium text-ink-3">아직 반출 기록이 없습니다. 차가 나가면 아래에서 오늘 기록을 남기세요.</p> : null}
          {wasteLogSummary(c.wasteLog).costMan > 0 ? (
            <p className="text-xs font-semibold leading-5 text-ink-2">실제 반출 실비 합계 {Math.round(wasteLogSummary(c.wasteLog).costMan).toLocaleString('ko-KR')}만원 · 총 {wasteLogSummary(c.wasteLog).trips}대</p>
          ) : null}
          <div className="flex flex-wrap gap-1.5">
            {WASTE_VEHICLES.map((v) => (
              <button key={v} type="button" aria-pressed={wasteVehiclePick === v} onClick={() => setWasteVehiclePick(v)}
                className={cx('flex min-h-12 items-center rounded-xl px-3 text-sm font-bold', wasteVehiclePick === v ? 'bg-slate-900 text-white' : 'bg-white text-ink-2 ring-1 ring-slate-300')}>{v}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <TextInput inputMode="decimal" value={wasteCost} onChange={(e) => setWasteCost(e.target.value)} placeholder="실비 만원 (예) 45, 모르면 비움" aria-label="반출 실비 만원" className="min-w-0 flex-1" />
            <SmallButton className="shrink-0" onClick={() => {
              update({ wasteLog: addWasteEntry(c.wasteLog, { date: kstToday(), vehicle: wasteVehiclePick, trips: 1, costMan: Number(wasteCost) || 0 }) });
              setWasteCost(''); showToast?.('반출 기록을 남겼습니다');
            }}>오늘 1대 기록</SmallButton>
          </div>
        </div>
      </SectionCard>

      {/* 자재 반품·교환 기록 (라운드171) */}
      <SectionCard fold title="자재 반품·교환 기록" subtitle="남은 자재 반품·불량 교환을 적어 두세요. 처리 표시를 하면 환급이 확정됩니다."
        status={<Pill tone={materialReturnSummary(c.materialReturns).open ? 'warn' : 'info'}>미처리 {materialReturnSummary(c.materialReturns).open}건</Pill>}>
        <div className="space-y-2">
          {normalizeMaterialReturns(c.materialReturns).map((r) => (
            <div key={r.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200">
              <button type="button" aria-label={r.done ? '반품 처리 취소' : '반품 처리 완료'} onClick={() => update({ materialReturns: toggleMaterialReturn(c.materialReturns, r.id, kstToday()) })}
                className={cx('flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold', r.done ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900')}>{r.done ? '처리됨' : '처리'}</button>
              <p className="min-w-0 flex-1 text-sm font-semibold leading-5 text-ink">
                {r.kind} · {r.item}{r.qty ? ` ${r.qty}` : ''}{r.amountMan > 0 ? ` · ${Math.round(r.amountMan).toLocaleString('ko-KR')}만원` : ''}
                <span className="block text-xs font-medium text-ink-3">{r.date ? korDateLabel(r.date) : '날짜 없음'}{r.done && r.doneDate ? ` · ${korDateLabel(r.doneDate)} 처리` : ''}</span>
              </p>
              <button type="button" aria-label="반품 기록 삭제" onClick={() => update({ materialReturns: removeMaterialReturn(c.materialReturns, r.id) })}
                className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold text-rose-700">삭제</button>
            </div>
          ))}
          {!normalizeMaterialReturns(c.materialReturns).length ? <p className="text-xs font-medium text-ink-3">아직 반품·교환 기록이 없습니다.</p> : null}
          {materialReturnSummary(c.materialReturns).refundMan > 0 ? (
            <p className="text-xs font-semibold leading-5 text-ink-2">처리된 환급·차액 합계 {Math.round(materialReturnSummary(c.materialReturns).refundMan).toLocaleString('ko-KR')}만원</p>
          ) : null}
          <div className="flex flex-wrap gap-1.5">
            {RETURN_KINDS.map((k) => (
              <button key={k} type="button" aria-pressed={returnKind === k} onClick={() => setReturnKind(k)}
                className={cx('flex min-h-12 items-center rounded-xl px-3 text-sm font-bold', returnKind === k ? 'bg-slate-900 text-white' : 'bg-white text-ink-2 ring-1 ring-slate-300')}>{k}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <TextInput value={returnItem} onChange={(e) => setReturnItem(e.target.value)} placeholder="예) 타일 3박스" aria-label="반품·교환 품목" className="min-w-0 flex-1" />
            <SmallButton className="shrink-0" onClick={() => {
              if (!returnItem.trim()) { showToast?.('품목을 먼저 적어 주세요'); return; }
              update({ materialReturns: addMaterialReturn(c.materialReturns, { date: kstToday(), kind: returnKind, item: returnItem }) });
              setReturnItem(''); showToast?.('반품·교환 기록을 남겼습니다');
            }}>오늘 기록</SmallButton>
          </div>
        </div>
      </SectionCard>

      {/* 인부 출역·일당 정산 (라운드172) */}
      <SectionCard fold title="인부 출역·일당 정산" subtitle="오늘 나온 인원과 1인 일당을 적어 두세요. 지급 표시를 하면 미지급이 줄어듭니다."
        status={<Pill tone={crewLogSummary(c.crewLog).unpaidMan > 0 ? 'warn' : 'info'}>미지급 {Math.round(crewLogSummary(c.crewLog).unpaidMan).toLocaleString('ko-KR')}만원</Pill>}>
        <div className="space-y-2">
          {normalizeCrewLog(c.crewLog).map((r) => (
            <div key={r.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200">
              <button type="button" aria-label={r.paid ? '일당 지급 취소' : '일당 지급 완료'} onClick={() => update({ crewLog: toggleCrewPaid(c.crewLog, r.id, kstToday()) })}
                className={cx('flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold', r.paid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900')}>{r.paid ? '지급됨' : '지급'}</button>
              <p className="min-w-0 flex-1 text-sm font-semibold leading-5 text-ink">
                {r.role} {r.count}명{r.wageMan > 0 ? ` · 일당 ${r.wageMan}만원씩 ${Math.round(r.count * r.wageMan).toLocaleString('ko-KR')}만원` : ' · 일당 미기록'}
                <span className="block text-xs font-medium text-ink-3">{r.date ? korDateLabel(r.date) : '날짜 없음'}{r.paid && r.paidDate ? ` · ${korDateLabel(r.paidDate)} 지급` : ''}</span>
              </p>
              <button type="button" aria-label="출역 기록 삭제" onClick={() => update({ crewLog: removeCrewEntry(c.crewLog, r.id) })}
                className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold text-rose-700">삭제</button>
            </div>
          ))}
          {!normalizeCrewLog(c.crewLog).length ? <p className="text-xs font-medium text-ink-3">아직 출역 기록이 없습니다. 인부가 나오면 오늘 기록을 남기세요.</p> : null}
          {crewLogSummary(c.crewLog).personDays > 0 ? (
            <p className="text-xs font-semibold leading-5 text-ink-2">총 {crewLogSummary(c.crewLog).personDays}인일 · 일당 합계 {Math.round(crewLogSummary(c.crewLog).totalMan).toLocaleString('ko-KR')}만원</p>
          ) : null}
          <div className="flex gap-2">
            <TextInput value={crewRole} onChange={(e) => setCrewRole(e.target.value)} placeholder="직종 예) 철거공" aria-label="인부 직종" className="min-w-0 flex-1" />
            <TextInput inputMode="numeric" value={crewCount} onChange={(e) => setCrewCount(e.target.value)} placeholder="인원" aria-label="인부 인원" className="w-20 shrink-0" />
            <TextInput inputMode="decimal" value={crewWage} onChange={(e) => setCrewWage(e.target.value)} placeholder="일당 만원" aria-label="1인 일당 만원" className="w-24 shrink-0" />
          </div>
          <SmallButton className="w-full" onClick={() => {
            update({ crewLog: addCrewEntry(c.crewLog, { date: kstToday(), role: crewRole || '인부', count: Number(crewCount) || 1, wageMan: Number(crewWage) || 0 }) });
            showToast?.('출역 기록을 남겼습니다');
          }}>오늘 출역 기록</SmallButton>
        </div>
      </SectionCard>

      {/* 장비 대여 기록 (라운드173) */}
      <SectionCard fold title="장비 대여 기록" subtitle="빌린 장비와 반납 기한을 적어 두세요. 기한이 지나면 대여료가 계속 붙습니다."
        status={<Pill tone={equipmentSummary(c.equipmentLog, kstToday()).overdue ? 'warn' : 'info'}>미반납 {equipmentSummary(c.equipmentLog, kstToday()).out}건</Pill>}>
        <div className="space-y-2">
          {normalizeEquipmentLog(c.equipmentLog).map((r) => {
            const overdue = !r.returned && r.dueDate && r.dueDate < kstToday();
            return (
              <div key={r.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200">
                <button type="button" aria-label={r.returned ? '장비 반납 취소' : '장비 반납 완료'} onClick={() => update({ equipmentLog: toggleEquipmentReturned(c.equipmentLog, r.id, kstToday()) })}
                  className={cx('flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold', r.returned ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900')}>{r.returned ? '반납됨' : '반납'}</button>
                <p className="min-w-0 flex-1 text-sm font-semibold leading-5 text-ink">
                  {r.item}{r.costMan > 0 ? ` · 대여료 ${Math.round(r.costMan).toLocaleString('ko-KR')}만원` : ''}
                  <span className={cx('block text-xs font-medium', overdue ? 'font-bold text-rose-700' : 'text-ink-3')}>
                    {r.rentDate ? `${korDateLabel(r.rentDate)} 대여` : '대여일 없음'}{r.dueDate ? ` · ${korDateLabel(r.dueDate)}까지 반납` : ''}{overdue ? ' · 기한 지남' : ''}{r.returned && r.returnedDate ? ` · ${korDateLabel(r.returnedDate)} 반납` : ''}
                  </span>
                </p>
                <button type="button" aria-label="장비 기록 삭제" onClick={() => update({ equipmentLog: removeEquipmentEntry(c.equipmentLog, r.id) })}
                  className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold text-rose-700">삭제</button>
              </div>
            );
          })}
          {!normalizeEquipmentLog(c.equipmentLog).length ? <p className="text-xs font-medium text-ink-3">아직 장비 대여 기록이 없습니다.</p> : null}
          <div className="flex gap-2">
            <TextInput value={equipItem} onChange={(e) => setEquipItem(e.target.value)} placeholder="예) 사다리차·집게차·브레이커" aria-label="대여 장비" className="min-w-0 flex-1" />
            <KoreanDateInput value={equipDue} onChange={(e) => setEquipDue(e.target.value)} aria-label="반납 기한" />
          </div>
          <SmallButton className="w-full" onClick={() => {
            if (!equipItem.trim()) { showToast?.('장비를 먼저 적어 주세요'); return; }
            update({ equipmentLog: addEquipmentEntry(c.equipmentLog, { item: equipItem, rentDate: kstToday(), dueDate: equipDue }) });
            setEquipItem(''); setEquipDue(''); showToast?.('장비 대여 기록을 남겼습니다');
          }}>오늘 대여 기록</SmallButton>
        </div>
      </SectionCard>


      {/* 자재 재고·창고 기록 (라운드178) — 남은 자재를 어디 뒀는지 */}
      <SectionCard fold title="자재 재고·창고 기록" subtitle="이 현장에서 남은 자재를 창고·현장·차량 어디에 뒀는지 적어 두세요. 다음 현장에 쓰면 사용 표시를 하세요."
        status={<Pill tone="info">보관 중 {stockSummary(c.stockLog).held}건</Pill>}>
        <div className="space-y-2">
          {normalizeStockLog(c.stockLog).map((r) => (
            <div key={r.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200">
              <button type="button" aria-label={r.used ? '자재 사용 취소' : '자재 사용 완료'} onClick={() => update({ stockLog: toggleStockUsed(c.stockLog, r.id, kstToday()) })}
                className={cx('flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold', r.used ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900')}>{r.used ? '사용함' : '사용'}</button>
              <p className="min-w-0 flex-1 text-sm font-semibold leading-5 text-ink">
                {r.item}{r.qty ? ` ${r.qty}` : ''} · {r.place}
                <span className="block text-xs font-medium text-ink-3">{r.date ? korDateLabel(r.date) : '날짜 없음'}{r.used && r.usedDate ? ` · ${korDateLabel(r.usedDate)} 사용` : ''}</span>
              </p>
              <button type="button" aria-label="재고 기록 삭제" onClick={() => update({ stockLog: removeStockEntry(c.stockLog, r.id) })}
                className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold text-rose-700">삭제</button>
            </div>
          ))}
          {!normalizeStockLog(c.stockLog).length ? <p className="text-xs font-medium text-ink-3">아직 재고 기록이 없습니다. 남은 자재를 창고에 넣으면 적어 두세요.</p> : null}
          <div className="flex flex-wrap gap-1.5">
            {STOCK_PLACES.map((k) => (
              <button key={k} type="button" aria-pressed={stockPlace === k} onClick={() => setStockPlace(k)}
                className={cx('flex min-h-12 items-center rounded-xl px-3 text-sm font-bold', stockPlace === k ? 'bg-slate-900 text-white' : 'bg-white text-ink-2 ring-1 ring-slate-300')}>{k}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <TextInput value={stockItem} onChange={(e) => setStockItem(e.target.value)} placeholder="예) 도배지 2롤, 실리콘 5개" aria-label="남은 자재" className="min-w-0 flex-1" />
            <SmallButton className="shrink-0" onClick={() => {
              if (!stockItem.trim()) { showToast?.('자재를 먼저 적어 주세요'); return; }
              update({ stockLog: addStockEntry(c.stockLog, { date: kstToday(), item: stockItem, place: stockPlace }) });
              setStockItem(''); showToast?.('자재 재고 기록을 남겼습니다');
            }}>오늘 기록</SmallButton>
          </div>
        </div>
      </SectionCard>

      {/* 차량·유류 기록 (라운드179) — 주유·통행료 실비 */}
      <SectionCard fold title="차량·유류 기록" subtitle="이 현장 다니며 쓴 주유·통행료·수리비를 적어 두세요. 월별 손익 요약에 함께 셉니다."
        status={<Pill tone="info">합계 {Math.round(vehicleSummary(c.vehicleLog).totalMan).toLocaleString('ko-KR')}만원</Pill>}>
        <div className="space-y-2">
          {normalizeVehicleLog(c.vehicleLog).map((r) => (
            <div key={r.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200">
              <p className="min-w-0 flex-1 text-sm font-semibold leading-5 text-ink">
                {r.kind}{r.vehicle ? ` · ${r.vehicle}` : ''}{r.amountMan > 0 ? ` · ${r.amountMan.toLocaleString('ko-KR')}만원` : ' · 금액 미기록'}
                <span className="block text-xs font-medium text-ink-3">{r.date ? korDateLabel(r.date) : '날짜 없음'}{r.memo ? ` · ${r.memo}` : ''}</span>
              </p>
              <button type="button" aria-label="차량 기록 삭제" onClick={() => update({ vehicleLog: removeVehicleEntry(c.vehicleLog, r.id) })}
                className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold text-rose-700">삭제</button>
            </div>
          ))}
          {!normalizeVehicleLog(c.vehicleLog).length ? <p className="text-xs font-medium text-ink-3">아직 차량·유류 기록이 없습니다.</p> : null}
          <div className="flex flex-wrap gap-1.5">
            {VEHICLE_KINDS.map((k) => (
              <button key={k} type="button" aria-pressed={vehicleKind === k} onClick={() => setVehicleKind(k)}
                className={cx('flex min-h-12 items-center rounded-xl px-3 text-sm font-bold', vehicleKind === k ? 'bg-slate-900 text-white' : 'bg-white text-ink-2 ring-1 ring-slate-300')}>{k}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <TextInput inputMode="decimal" value={vehicleAmount} onChange={(e) => setVehicleAmount(e.target.value)} placeholder="금액 만원 예) 8" aria-label="차량 비용 만원" className="min-w-0 flex-1" />
            <SmallButton className="shrink-0" onClick={() => {
              if (!(Number(vehicleAmount) > 0)) { showToast?.('금액을 먼저 적어 주세요'); return; }
              update({ vehicleLog: addVehicleEntry(c.vehicleLog, { date: kstToday(), kind: vehicleKind, amountMan: Number(vehicleAmount) }) });
              setVehicleAmount(''); showToast?.('차량·유류 기록을 남겼습니다');
            }}>오늘 기록</SmallButton>
          </div>
        </div>
      </SectionCard>


      {/* 현장 일지 (라운드181) — 그날 한 일 한 줄 */}
      <SectionCard fold title="현장 일지" subtitle="그날 한 일을 한 줄씩 적어 두세요. 하자·추가공사 이야기가 나올 때 근거가 됩니다."
        status={<Pill tone="info">{diarySummary(c.diaryLog).days}일 기록</Pill>}>
        <div className="space-y-2">
          {normalizeDiaryLog(c.diaryLog).map((r) => (
            <div key={r.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200">
              <p className="min-w-0 flex-1 text-sm font-semibold leading-5 text-ink">
                {r.work}
                <span className="block text-xs font-medium text-ink-3">{r.date ? korDateLabel(r.date) : '날짜 없음'}{r.memo ? ` · ${r.memo}` : ''}</span>
              </p>
              <button type="button" aria-label="일지 기록 삭제" onClick={() => update({ diaryLog: removeDiaryEntry(c.diaryLog, r.id) })}
                className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold text-rose-700">삭제</button>
            </div>
          ))}
          {!normalizeDiaryLog(c.diaryLog).length ? <p className="text-xs font-medium text-ink-3">아직 일지가 없습니다. 오늘 한 일을 적어 두세요.</p> : null}
          <div className="flex gap-2">
            <TextInput value={diaryWork} onChange={(e) => setDiaryWork(e.target.value)} placeholder="예) 욕실 방수 1차, 도배 바탕 정리" aria-label="오늘 한 일" className="min-w-0 flex-1" />
            <SmallButton className="shrink-0" onClick={() => {
              if (!diaryWork.trim()) { showToast?.('오늘 한 일을 먼저 적어 주세요'); return; }
              update({ diaryLog: addDiaryEntry(c.diaryLog, { date: kstToday(), work: diaryWork }) });
              setDiaryWork(''); showToast?.('현장 일지를 남겼습니다');
            }}>오늘 기록</SmallButton>
          </div>
        </div>
      </SectionCard>

      {/* 손님 선택 옵션 기록 (라운드182) — 고른 색·자재·옵션 */}
      <SectionCard fold title="손님 선택 기록" subtitle="손님이 고른 색·자재·옵션을 적어 두세요. 미정인 것은 눌러서 확정으로 바꿀 수 있습니다."
        status={<Pill tone="info">미정 {optionSummary(c.optionLog).open}건</Pill>}>
        <div className="space-y-2">
          {normalizeOptionLog(c.optionLog).map((r) => (
            <div key={r.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200">
              <button type="button" aria-label={`선택 상태 바꾸기 (지금 ${r.status})`} onClick={() => update({ optionLog: cycleOptionStatus(c.optionLog, r.id) })}
                className={cx('flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold', r.status === '확정' ? 'bg-emerald-100 text-emerald-800' : r.status === '변경됨' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-900')}>{r.status}</button>
              <p className="min-w-0 flex-1 text-sm font-semibold leading-5 text-ink">
                {r.item}{r.choice ? ` · ${r.choice}` : ''}
                <span className="block text-xs font-medium text-ink-3">{r.date ? korDateLabel(r.date) : '날짜 없음'}{r.memo ? ` · ${r.memo}` : ''}</span>
              </p>
              <button type="button" aria-label="선택 기록 삭제" onClick={() => update({ optionLog: removeOptionEntry(c.optionLog, r.id) })}
                className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold text-rose-700">삭제</button>
            </div>
          ))}
          {!normalizeOptionLog(c.optionLog).length ? <p className="text-xs font-medium text-ink-3">아직 선택 기록이 없습니다. 손님이 고르면 적어 두세요.</p> : null}
          <div className="flex gap-2">
            <TextInput value={optionItem} onChange={(e) => setOptionItem(e.target.value)} placeholder="항목 예) 도배지" aria-label="선택 항목" className="min-w-0 flex-1" />
            <TextInput value={optionChoice} onChange={(e) => setOptionChoice(e.target.value)} placeholder="고른 것 예) 실크 아이보리" aria-label="고른 내용" className="min-w-0 flex-1" />
            <SmallButton className="shrink-0" onClick={() => {
              if (!optionItem.trim() && !optionChoice.trim()) { showToast?.('항목이나 고른 것을 적어 주세요'); return; }
              update({ optionLog: addOptionEntry(c.optionLog, { date: kstToday(), item: optionItem, choice: optionChoice }) });
              setOptionItem(''); setOptionChoice(''); showToast?.('손님 선택을 기록했습니다');
            }}>기록</SmallButton>
          </div>
        </div>
      </SectionCard>

      {/* 자재 브랜드·모델 기록 (라운드183) — 실제 쓴 자재 */}
      <SectionCard fold title="자재 브랜드·모델 기록" subtitle="실제 쓴 자재의 브랜드·모델을 적어 두세요. 하자 보수 때 같은 것을 찾으려면 모델명이 필요합니다."
        status={<Pill tone="info">{materialSpecSummary(c.materialSpecLog).count}건</Pill>}>
        <div className="space-y-2">
          {normalizeMaterialSpecLog(c.materialSpecLog).map((r) => (
            <div key={r.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200">
              <p className="min-w-0 flex-1 text-sm font-semibold leading-5 text-ink">
                {r.item}{r.brand ? ` · ${r.brand}` : ''}{r.model ? ` ${r.model}` : ' · 모델 미기록'}{r.color ? ` · ${r.color}` : ''}
                <span className="block text-xs font-medium text-ink-3">{r.date ? korDateLabel(r.date) : '날짜 없음'}{r.memo ? ` · ${r.memo}` : ''}</span>
              </p>
              <button type="button" aria-label="자재 사양 기록 삭제" onClick={() => update({ materialSpecLog: removeMaterialSpecEntry(c.materialSpecLog, r.id) })}
                className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold text-rose-700">삭제</button>
            </div>
          ))}
          {!normalizeMaterialSpecLog(c.materialSpecLog).length ? <p className="text-xs font-medium text-ink-3">아직 자재 사양 기록이 없습니다.</p> : null}
          <div className="flex gap-2">
            <TextInput value={specItem} onChange={(e) => setSpecItem(e.target.value)} placeholder="자재 예) 변기, 수전, 도배지" aria-label="자재 이름" className="min-w-0 flex-1" />
            <TextInput value={specModel} onChange={(e) => setSpecModel(e.target.value)} placeholder="브랜드·모델 예) 대림 CC-..." aria-label="브랜드 모델" className="min-w-0 flex-1" />
            <SmallButton className="shrink-0" onClick={() => {
              if (!specItem.trim()) { showToast?.('자재를 먼저 적어 주세요'); return; }
              const parts = specModel.trim().split(/\s+/);
              update({ materialSpecLog: addMaterialSpecEntry(c.materialSpecLog, { date: kstToday(), item: specItem, brand: parts[0] || '', model: parts.slice(1).join(' ') }) });
              setSpecItem(''); setSpecModel(''); showToast?.('자재 브랜드·모델을 기록했습니다');
            }}>기록</SmallButton>
          </div>
        </div>
      </SectionCard>

      {/* 공사 중단·연기 기록 (라운드184) — 일정이 밀린 이유 */}
      <SectionCard fold title="공사 중단·연기 기록" subtitle="공사가 멈추면 이유를 적어 두세요. 다시 시작하면 재개 표시를 하세요. 기간 이야기가 나올 때 근거가 됩니다."
        status={<Pill tone="info">총 {delaySummary(c.delayLog, kstToday()).totalDays}일</Pill>}>
        <div className="space-y-2">
          {normalizeDelayLog(c.delayLog).map((r) => (
            <div key={r.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200">
              {!r.resumed ? (
                <button type="button" aria-label="공사 재개 표시" onClick={() => update({ delayLog: resumeDelayEntry(c.delayLog, r.id, kstToday()) })}
                  className="flex min-h-12 min-w-12 items-center justify-center rounded-lg bg-amber-100 text-sm font-bold text-amber-900">재개</button>
              ) : (
                <span className="flex min-h-12 min-w-12 items-center justify-center rounded-lg bg-emerald-100 text-sm font-bold text-emerald-800">재개함</span>
              )}
              <p className="min-w-0 flex-1 text-sm font-semibold leading-5 text-ink">
                {r.reason}{r.memo ? ` · ${r.memo}` : ''}
                <span className="block text-xs font-medium text-ink-3">{r.startDate ? korDateLabel(r.startDate) : '날짜 없음'}{r.endDate ? ` ~ ${korDateLabel(r.endDate)}` : ' ~ 아직 안 끝남'}</span>
              </p>
              <button type="button" aria-label="중단 기록 삭제" onClick={() => update({ delayLog: removeDelayEntry(c.delayLog, r.id) })}
                className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold text-rose-700">삭제</button>
            </div>
          ))}
          {!normalizeDelayLog(c.delayLog).length ? <p className="text-xs font-medium text-ink-3">아직 중단·연기 기록이 없습니다.</p> : null}
          <div className="flex flex-wrap gap-1.5">
            {DELAY_REASONS.map((k) => (
              <button key={k} type="button" aria-pressed={delayReason === k} onClick={() => setDelayReason(k)}
                className={cx('flex min-h-12 items-center rounded-xl px-3 text-sm font-bold', delayReason === k ? 'bg-slate-900 text-white' : 'bg-white text-ink-2 ring-1 ring-slate-300')}>{k}</button>
            ))}
          </div>
          <SmallButton onClick={() => {
            update({ delayLog: addDelayEntry(c.delayLog, { startDate: kstToday(), reason: delayReason }) });
            showToast?.('공사 중단·연기를 기록했습니다');
          }}>오늘부터 중단 기록</SmallButton>
        </div>
      </SectionCard>

      {/* 일차별 투입 인원 · 차량 · 현장 브리핑 */}
      <SectionCard fold
        num="5"
        title="일차별 투입 인원 · 차량 · 현장 브리핑"
        subtitle="1일차·2일차를 눌러 그날 누구를 몇 명, 차를 몇 대 보낼지 확인하세요."
        status={<Pill tone="info">{dayPlan ? `${dayPlan.day}일차${dayPlan.iso ? ` ${dayPlan.dateLabel}` : ''}` : '날짜 미정'}</Pill>}
      >
        <div className="space-y-2.5">
          {/* 일차 선택 — 공사기간만큼 1일차·2일차… */}
          <div role="tablist" aria-label="일차별 브리핑" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
            {dayPlans.map((p, i) => {
              const on = i === Math.min(dayIdx, dayPlans.length - 1);
              return (
                <button
                  key={p.day}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-label={`${p.day}일차 브리핑`}
                  onClick={() => setDayIdx(i)}
                  className={cx(
                    'min-h-12 shrink-0 rounded-xl border px-3 text-center transition',
                    on ? 'border-brand bg-brand-soft text-brand-strong' : 'border-slate-200 bg-white text-ink-3 active:bg-slate-50'
                  )}
                >
                  <span className="block whitespace-nowrap text-sm font-bold">{p.day}일차</span>
                  {p.iso ? (
                    <span className={cx('block whitespace-nowrap text-2xs font-medium', on ? 'text-brand-strong' : 'text-ink-3')}>{p.dateLabel}</span>
                  ) : null}
                </button>
              );
            })}
          </div>
          <p className="text-2xs font-medium leading-4 text-ink-3">
            {dayPlans.length > 1
              ? `${periodDaysLabel(sched)} — 일차를 누르면 그날 브리핑으로 바뀝니다. 오늘 공정: ${dayPlan?.phase || ''}`
              : '1일 공사 — 1일차 브리핑만 나옵니다.'}
          </p>

          <div className="rounded-2xl bg-brand-soft p-3">
            <p className="text-2xs font-semibold text-brand-strong">
              {dayPlan?.day}일차 · {dayPlan?.phase}
            </p>
            <p className="mt-1 text-[0.9375rem] font-black leading-6 text-brand-strong">{dayPlan?.crewText || crewLine}</p>
            <p className="mt-0.5 text-xs font-semibold text-brand-strong">
              {trade === 'labor'
                ? '요청 인원 그대로 파견'
                : trade === 'waste'
                ? '상차·분리 인부'
                : dayPlan?.wait
                ? '대기일 — 사람 보내지 마세요'
                : dayPlan?.isLast
                ? '마감·검수 — 보조 인력은 철수'
                : '기공 + 보조 구성'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="text-2xs font-medium text-ink-3">필요 차량</p>
              <p className="mt-1 text-xs font-semibold leading-5 text-ink">{dayPlan?.vehicle || vehicleLine}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="text-2xs font-medium text-ink-3">현장 환경</p>
              <p className="mt-1 text-xs font-semibold leading-5 text-ink-2">
                {c.lifting?.floor ? `지상 ${c.lifting.floor}층` : '층수 미입력'} ·{' '}
                {c.lifting?.elevator === 'yes' ? '엘리베이터 있음' : c.lifting?.elevator === 'no' ? '엘리베이터 없음' : '엘베 확인 필요'}
                <br />
                {c.lifting?.ladderAllowed === 'no' ? '사다리차 불가' : c.lifting?.ladderAllowed === 'yes' ? '사다리차 가능' : '사다리차 확인 필요'} ·{' '}
                {(() => {
                  // '공실 상태'라는 라벨을 내용으로 읽으면 입주 중인 가게도 '공실'이 된다 — 값으로 판단한다.
                  const sheet = parseRequestSheet(`${c.notes || ''}\n${c.rawInput || ''}`);
                  const occ = `${sheetValue(sheet, 'contract')} ${sheetValue(sheet, 'vacancy')}`;
                  if (/입주\s*중|영업\s*중|거주\s*중/.test(occ)) return '입주·사용 중';
                  if (/공실|빈집|비어\s*있/.test(`${sheetValue(sheet, 'vacancy')} ${sheetValue(sheet, 'contract')}`)) return '공실';
                  if (c.survey?.residential === true) return '거주·사용 중';
                  return '공실·거주 확인 필요';
                })()}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 p-3">
            <p className="text-2xs font-medium text-ink-3">{dayPlan?.day}일차 핵심 작업</p>
            <ul className="mt-1 space-y-0.5">
              {(dayPlan?.work || []).map((w) => (
                <li key={w} className="flex gap-1.5 text-xs font-semibold leading-5 text-ink">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-strong" strokeWidth={3} />
                  <span>{w}</span>
                </li>
              ))}
            </ul>
            <p className="mt-1.5 text-xs font-medium leading-5 text-ink-3">전체 범위: {calc.targetSummary}</p>
            {c.excludedScopes?.length ? (
              <p className="mt-1 text-2xs font-semibold leading-4 text-rose-700">제외: {c.excludedScopes.map((x) => (x === 'window' ? '창호' : x)).join(' · ')}</p>
            ) : null}
            {aiPlan?.notes?.length ? <p className="mt-1 text-xs font-semibold leading-5 text-amber-900">{aiPlan.notes.join(' · ')}</p> : null}
          </div>

          <div className="rounded-2xl bg-amber-50 p-3">
            <p className="text-2xs font-semibold text-amber-900">챙길 장비 · 주의사항</p>
            <p className="mt-1 text-xs font-semibold leading-5 text-amber-900">
              {(dayPlan?.prep?.length ? dayPlan.prep : [prepLine]).join(' · ')}
            </p>
            {calc.lifting?.warnings?.length ? (
              <p className="mt-1 text-xs font-semibold leading-5 text-amber-800">{calc.lifting.warnings.join(' · ')}</p>
            ) : null}
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
            <span className="text-xs font-medium text-ink-3">{dayPlan?.day}일차 출근</span>
            <span className="text-sm font-bold text-ink">{dayPlan?.dateLabel || startDate || c.dispatch?.date || '시공 시작일 미정'}</span>
          </div>
        </div>
      </SectionCard>

      {/* 작업 전·후 사진 체크 */}
      <EvidenceBlock c={c} update={update} calc={calc} showToast={showToast} />

      {/* 공정(방수 담수 / 일반) */}
      <SectionCard fold
        num="6"
        title={stage3Title}
        subtitle={isWaterproof ? '사진 3장과 48시간이 지나야 타일 시공을 시작합니다.' : '이 공정이 끝나야 다음 공정이 안전합니다.'}
        status={statusFor(gates[2], 2)}
      >
        <div className="space-y-3">
          <StepGuide guide={guide3} />
          {isWaterproof ? (
            <WaterproofBlock c={c} update={update} wp={wp} calc={calc} showToast={showToast} tick={tick} dispatchGate={dispatchGate} waterGate={waterGate} />
          ) : (
            <GenericGateBlock gate={gates[2]} c={c} update={update} />
          )}
        </div>
      </SectionCard>


      {/* 입주 청소·마무리 체크 (라운드187) — 넘기기 전 항목별 확인 */}
      <SectionCard fold title="입주 청소·마무리 체크" subtitle="손님에게 넘기기 전에 청소·보양 제거·작동 확인을 항목별로 체크하세요."
        status={<Pill tone={finishProgress(c.finishChecks).open ? 'warn' : 'info'}>{finishProgress(c.finishChecks).done}/{finishProgress(c.finishChecks).total} 완료</Pill>}>
        <div className="space-y-1.5">
          {FINISH_ITEMS.map((item) => {
            const done = !!normalizeFinishChecks(c.finishChecks)[item.id]?.done;
            return (
              <CheckRow key={item.id} checked={done}
                onChange={() => update({ finishChecks: toggleFinishCheck(c.finishChecks, item.id, kstToday()) })}
                label={item.label} />
            );
          })}
        </div>
      </SectionCard>

      {/* 열쇠·출입 기록 (라운드188) — 받은 열쇠 반납 표시 */}
      <SectionCard fold title="열쇠·출입 기록" subtitle="손님 열쇠를 받으면 적어 두고, 돌려주면 반납 표시를 하세요. 비밀번호 자체는 적지 마세요."
        status={<Pill tone={keySummary(c.keyLog).open ? 'warn' : 'info'}>미반납 {keySummary(c.keyLog).open}건</Pill>}>
        <div className="space-y-2">
          {normalizeKeyLog(c.keyLog).map((r) => (
            <div key={r.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200">
              <button type="button" aria-label={r.returned ? '열쇠 반납 취소' : '열쇠 반납 표시'} onClick={() => update({ keyLog: toggleKeyReturned(c.keyLog, r.id, kstToday()) })}
                className={cx('flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold', r.returned ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900')}>{r.returned ? '반납됨' : '반납'}</button>
              <p className="min-w-0 flex-1 text-sm font-semibold leading-5 text-ink">
                {r.label}{r.holder ? ` · ${r.holder} 보관` : ''}
                <span className="block text-xs font-medium text-ink-3">{r.date ? korDateLabel(r.date) : '날짜 없음'} 받음{r.returned && r.returnedDate ? ` · ${korDateLabel(r.returnedDate)} 반납` : ''}{r.memo ? ` · ${r.memo}` : ''}</span>
              </p>
              <button type="button" aria-label="열쇠 기록 삭제" onClick={() => update({ keyLog: removeKeyEntry(c.keyLog, r.id) })}
                className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold text-rose-700">삭제</button>
            </div>
          ))}
          {!normalizeKeyLog(c.keyLog).length ? <p className="text-xs font-medium text-ink-3">아직 열쇠 기록이 없습니다. 열쇠를 받으면 적어 두세요.</p> : null}
          <div className="flex gap-2">
            <TextInput value={keyLabel} onChange={(e) => setKeyLabel(e.target.value)} placeholder="예) 현관 열쇠 1개, 공동현관 카드" aria-label="열쇠 내용" className="min-w-0 flex-1" />
            <SmallButton className="shrink-0" onClick={() => {
              if (!keyLabel.trim()) { showToast?.('열쇠 내용을 먼저 적어 주세요'); return; }
              update({ keyLog: addKeyEntry(c.keyLog, { date: kstToday(), label: keyLabel }) });
              setKeyLabel(''); showToast?.('열쇠 받음을 기록했습니다');
            }}>받음 기록</SmallButton>
          </div>
        </div>
      </SectionCard>

      {/* 공사 보험·안전 서류 (라운드189) — 만료일 기록·경고 */}
      <SectionCard fold title="공사 보험·안전 서류" subtitle="산재·공사보험·안전교육 서류의 만료일을 적어 두세요. 끊긴 채 공사하면 사고 때 보장이 안 됩니다."
        status={<Pill tone={docSummary(c.docLog, kstToday()).expired ? 'warn' : 'info'}>만료 {docSummary(c.docLog, kstToday()).expired}건</Pill>}>
        <div className="space-y-2">
          {normalizeDocLog(c.docLog).map((r) => {
            const expired = r.expiryDate && r.expiryDate < kstToday();
            return (
              <div key={r.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200">
                <p className={cx('min-w-0 flex-1 text-sm font-semibold leading-5', expired ? 'text-rose-700' : 'text-ink')}>
                  {r.kind} · {r.name}
                  <span className="block text-xs font-medium text-ink-3">{r.expiryDate ? `${korDateLabel(r.expiryDate)}까지${expired ? ' · 만료됨 — 갱신하세요' : ''}` : '만료일 미기록'}{r.memo ? ` · ${r.memo}` : ''}</span>
                </p>
                <button type="button" aria-label="서류 기록 삭제" onClick={() => update({ docLog: removeDocEntry(c.docLog, r.id) })}
                  className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold text-rose-700">삭제</button>
              </div>
            );
          })}
          {!normalizeDocLog(c.docLog).length ? <p className="text-xs font-medium text-ink-3">아직 서류 기록이 없습니다. 보험·안전 서류 만료일을 적어 두세요.</p> : null}
          <div className="flex gap-2">
            <TextInput value={docName} onChange={(e) => setDocName(e.target.value)} placeholder="서류 예) 산재보험, 공사보험" aria-label="서류 이름" className="min-w-0 flex-1" />
            <KoreanDateInput value={docExpiry} onChange={(e) => setDocExpiry(e.target.value)} aria-label="서류 만료일" />
            <SmallButton className="shrink-0" onClick={() => {
              if (!docName.trim()) { showToast?.('서류 이름을 먼저 적어 주세요'); return; }
              const kind = DOC_KINDS.find((k) => docName.includes(k.split('·')[0])) || '기타 서류';
              update({ docLog: addDocEntry(c.docLog, { kind, name: docName, expiryDate: docExpiry }) });
              setDocName(''); setDocExpiry(''); showToast?.('보험·안전 서류를 기록했습니다');
            }}>기록</SmallButton>
          </div>
        </div>
      </SectionCard>

      {/* 현장 종료 보고서 (라운드190) — 가족 전용 한 장 복사 */}
      <SectionCard fold title="현장 종료 보고서" subtitle="돈·하자·열쇠·보증·사진을 한 장으로 정리합니다. 가족 전용이라 손님에게 보내지 마세요."
        status={<Pill tone={closingBlockers(c, calc, kstToday()).length ? 'warn' : 'info'}>{closingBlockers(c, calc, kstToday()).length ? `남은 것 ${closingBlockers(c, calc, kstToday()).length}건` : '종료 가능'}</Pill>}>
        <div className="space-y-2">
          {closingBlockers(c, calc, kstToday()).length ? (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-900 ring-1 ring-amber-200">
              남은 것: {closingBlockers(c, calc, kstToday()).join(' · ')}
            </p>
          ) : <p className="text-xs font-medium text-ink-3">남은 것이 없습니다. 종료 보고서를 복사해 가족과 공유하세요.</p>}
          <SmallButton className="w-full" onClick={() => copyGuardedText(closingReportText(c, calc, hasScope, kstToday()), showToast, '현장 종료 보고서를 복사했습니다')}>
            <Copy className="h-4 w-4" /> 종료 보고서 복사 (가족 전용)
          </SmallButton>
        </div>
      </SectionCard>

      {/* 손님 민원·요청 기록 (라운드191) — 처리 표시·처리일 */}
      <SectionCard fold title="손님 민원·요청 기록" subtitle="손님·이웃·관리실 민원이나 요청을 적어 두고, 처리하면 표시하세요. 내부 기록이라 손님 문서에는 안 나갑니다."
        status={<Pill tone={complaintSummary(c.complaintLog).open ? 'warn' : 'info'}>처리 안 됨 {complaintSummary(c.complaintLog).open}건</Pill>}>
        <div className="space-y-2">
          {normalizeComplaintLog(c.complaintLog).map((r) => (
            <div key={r.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200">
              <button type="button" aria-label={r.done ? '민원 처리 취소' : '민원 처리 완료'} onClick={() => update({ complaintLog: toggleComplaintDone(c.complaintLog, r.id, kstToday()) })}
                className={cx('flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold', r.done ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900')}>{r.done ? '처리됨' : '처리'}</button>
              <p className={cx('min-w-0 flex-1 text-sm font-semibold leading-5', r.done ? 'text-ink-3 line-through' : 'text-ink')}>
                {r.kind} · {r.text}
                <span className="block text-xs font-medium text-ink-3">{r.date ? korDateLabel(r.date) : '날짜 없음'}{r.done && r.doneDate ? ` · ${korDateLabel(r.doneDate)} 처리` : ''}{r.memo ? ` · ${r.memo}` : ''}</span>
              </p>
              <button type="button" aria-label="민원 기록 삭제" onClick={() => update({ complaintLog: removeComplaintEntry(c.complaintLog, r.id) })}
                className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold text-rose-700">삭제</button>
            </div>
          ))}
          {!normalizeComplaintLog(c.complaintLog).length ? <p className="text-xs font-medium text-ink-3">아직 민원·요청 기록이 없습니다. 손님이 말하면 한 줄씩 적어 두세요.</p> : null}
          <div className="flex flex-wrap gap-1.5">
            {COMPLAINT_KINDS.map((k) => (
              <button key={k} type="button" onClick={() => setComplaintKind(k)}
                className={cx('min-h-11 rounded-lg px-3 text-sm font-bold ring-1', complaintKind === k ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-ink-2 ring-slate-200')}>{k}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <TextInput value={complaintText} onChange={(e) => setComplaintText(e.target.value)} placeholder="예) 소음 민원, 실리콘 다시 봐 달라는 요청" aria-label="민원·요청 내용" className="min-w-0 flex-1" />
            <SmallButton className="shrink-0" onClick={() => {
              if (!complaintText.trim()) { showToast?.('민원·요청 내용을 먼저 적어 주세요'); return; }
              update({ complaintLog: addComplaintEntry(c.complaintLog, { date: kstToday(), kind: complaintKind, text: complaintText }) });
              setComplaintText(''); showToast?.('민원·요청을 기록했습니다');
            }}>기록</SmallButton>
          </div>
        </div>
      </SectionCard>

      {/* 협력업체 연락처·평가 (라운드192) — 내부 전용 */}
      <SectionCard fold title="협력업체 연락처·평가" subtitle="타일·설비·전기 등 협력업체 연락처와 평가를 남겨 두세요. 평가가 낮은 곳은 다음에 부르기 전에 다시 보세요."
        status={<Pill tone={partnerSummary(c.partnerLog).lowRated ? 'warn' : 'info'}>{partnerSummary(c.partnerLog).count}곳{partnerSummary(c.partnerLog).avgRating ? ` · 평균 ${partnerSummary(c.partnerLog).avgRating}점` : ''}</Pill>}>
        <div className="space-y-2">
          {normalizePartnerLog(c.partnerLog).map((r) => (
            <div key={r.id} className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200">
              <div className="flex items-center gap-2">
                <p className="min-w-0 flex-1 text-sm font-semibold leading-5 text-ink">
                  {r.name}{r.trade ? ` · ${r.trade}` : ''}
                  <span className={cx('block text-xs font-medium', r.phone.replace(/\D/g, '').length < 9 ? 'text-rose-700' : 'text-ink-3')}>
                    {r.phone || '연락처 없음 — 적어 두세요'}{r.memo ? ` · ${r.memo}` : ''}
                  </span>
                </p>
                <button type="button" aria-label="협력업체 기록 삭제" onClick={() => update({ partnerLog: removePartnerEntry(c.partnerLog, r.id) })}
                  className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold text-rose-700">삭제</button>
              </div>
              <div className="mt-1 flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" aria-label={`평가 ${n}점`} onClick={() => update({ partnerLog: ratePartnerEntry(c.partnerLog, r.id, r.rating === n ? 0 : n) })}
                    className={cx('min-h-11 min-w-11 rounded-lg text-sm font-bold ring-1', r.rating >= n ? 'bg-amber-400 text-amber-950 ring-amber-400' : 'bg-white text-ink-3 ring-slate-200')}>{n}점</button>
                ))}
                {r.rating > 0 && r.rating <= 2 ? <span className="self-center text-xs font-bold text-rose-700">평가 낮음 — 다시 부르기 전 확인</span> : null}
              </div>
            </div>
          ))}
          {!normalizePartnerLog(c.partnerLog).length ? <p className="text-xs font-medium text-ink-3">아직 협력업체 기록이 없습니다. 업체를 쓰면 연락처와 평가를 남겨 두세요.</p> : null}
          <div className="flex gap-2">
            <TextInput value={partnerName} onChange={(e) => setPartnerName(e.target.value)} placeholder="업체 이름" aria-label="협력업체 이름" className="min-w-0 flex-1" />
            <TextInput value={partnerTrade} onChange={(e) => setPartnerTrade(e.target.value)} placeholder="공종 예) 타일" aria-label="협력업체 공종" className="w-24 shrink-0" />
          </div>
          <div className="flex gap-2">
            <TextInput value={partnerPhone} onChange={(e) => setPartnerPhone(e.target.value)} placeholder="연락처" aria-label="협력업체 연락처" className="min-w-0 flex-1" />
            <SmallButton className="shrink-0" onClick={() => {
              if (!partnerName.trim()) { showToast?.('업체 이름을 먼저 적어 주세요'); return; }
              update({ partnerLog: addPartnerEntry(c.partnerLog, { date: kstToday(), name: partnerName, trade: partnerTrade, phone: partnerPhone }) });
              setPartnerName(''); setPartnerTrade(''); setPartnerPhone(''); showToast?.('협력업체를 기록했습니다');
            }}>기록</SmallButton>
          </div>
        </div>
      </SectionCard>

      {/* 현장 주차·엘베 예약 (라운드193) — 당일 막힘 차단 */}
      <SectionCard fold title="현장 주차·엘베 예약" subtitle="엘리베이터 예약·주차 등록·관리실 신고를 날짜와 함께 적어 두세요. 안 해 두면 자재 반입 당일 막힙니다."
        status={<Pill tone={accessSummary(c.accessLog, kstToday()).overdue ? 'warn' : 'info'}>{accessSummary(c.accessLog, kstToday()).overdue ? `지난 예약 ${accessSummary(c.accessLog, kstToday()).overdue}건` : `남은 예약 ${accessSummary(c.accessLog, kstToday()).open}건`}</Pill>}>
        <div className="space-y-2">
          {normalizeAccessLog(c.accessLog).map((r) => {
            const overdue = !r.done && r.date < kstToday();
            return (
              <div key={r.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200">
                <button type="button" aria-label={r.done ? '예약 완료 취소' : '예약 완료 표시'} onClick={() => update({ accessLog: toggleAccessDone(c.accessLog, r.id) })}
                  className={cx('flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold', r.done ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900')}>{r.done ? '완료됨' : '완료'}</button>
                <p className={cx('min-w-0 flex-1 text-sm font-semibold leading-5', overdue ? 'text-rose-700' : r.done ? 'text-ink-3 line-through' : 'text-ink')}>
                  {r.kind}
                  <span className="block text-xs font-medium text-ink-3">{korDateLabel(r.date)}{r.time ? ` ${r.time}` : ''}{overdue ? ' · 날짜 지남 — 예약했는지 확인하세요' : ''}{r.memo ? ` · ${r.memo}` : ''}</span>
                </p>
                <button type="button" aria-label="예약 기록 삭제" onClick={() => update({ accessLog: removeAccessEntry(c.accessLog, r.id) })}
                  className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold text-rose-700">삭제</button>
              </div>
            );
          })}
          {!normalizeAccessLog(c.accessLog).length ? <p className="text-xs font-medium text-ink-3">아직 예약 기록이 없습니다. 엘베·주차 예약을 하면 적어 두세요.</p> : null}
          <div className="flex flex-wrap gap-1.5">
            {ACCESS_KINDS.map((k) => (
              <button key={k} type="button" onClick={() => setAccessKind(k)}
                className={cx('min-h-11 rounded-lg px-3 text-sm font-bold ring-1', accessKind === k ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-ink-2 ring-slate-200')}>{k}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <KoreanDateInput value={accessDate} onChange={(e) => setAccessDate(e.target.value)} aria-label="예약 날짜" />
            <SmallButton className="shrink-0" onClick={() => {
              if (!accessDate) { showToast?.('예약 날짜를 먼저 골라 주세요'); return; }
              update({ accessLog: addAccessEntry(c.accessLog, { date: accessDate, kind: accessKind }) });
              setAccessDate(''); showToast?.('주차·엘베 예약을 기록했습니다');
            }}>예약 기록</SmallButton>
          </div>
        </div>
      </SectionCard>

      {/* 자재 납품 확인 (라운드194) — 예정일·받음·문제 */}
      <SectionCard fold title="자재 납품 확인" subtitle="주문한 자재가 도착했는지, 수량이 맞는지 확인해 표시하세요. 확인이 안 되면 시공 당일 공정이 멈춥니다."
        status={<Pill tone={deliverySummary(c.deliveryLog, kstToday()).overdue ? 'warn' : 'info'}>{deliverySummary(c.deliveryLog, kstToday()).overdue ? `납품 늦음 ${deliverySummary(c.deliveryLog, kstToday()).overdue}건` : `받을 자재 ${deliverySummary(c.deliveryLog, kstToday()).open}건`}</Pill>}>
        <div className="space-y-2">
          {normalizeDeliveryLog(c.deliveryLog).map((r) => {
            const overdue = !r.received && r.expectedDate && r.expectedDate < kstToday();
            return (
              <div key={r.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-1.5 ring-1 ring-slate-200">
                <button type="button" aria-label={r.received ? '납품 받음 취소' : '납품 받음 표시'} onClick={() => update({ deliveryLog: toggleDeliveryReceived(c.deliveryLog, r.id, kstToday()) })}
                  className={cx('flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold', r.received ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900')}>{r.received ? '받음' : '확인'}</button>
                <p className={cx('min-w-0 flex-1 text-sm font-semibold leading-5', overdue ? 'text-rose-700' : r.received ? 'text-ink-3' : 'text-ink')}>
                  {r.item}{r.qty ? ` · ${r.qty}` : ''}
                  <span className="block text-xs font-medium text-ink-3">
                    {r.expectedDate ? `${korDateLabel(r.expectedDate)} 예정` : '예정일 없음'}{overdue ? ' · 납품 늦음 — 업체에 확인하세요' : ''}{r.received && r.receivedDate ? ` · ${korDateLabel(r.receivedDate)} 받음` : ''}{r.issue ? ` · 문제: ${r.issue}` : ''}
                  </span>
                </p>
                <button type="button" aria-label="납품 기록 삭제" onClick={() => update({ deliveryLog: removeDeliveryEntry(c.deliveryLog, r.id) })}
                  className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold text-rose-700">삭제</button>
              </div>
            );
          })}
          {!normalizeDeliveryLog(c.deliveryLog).length ? <p className="text-xs font-medium text-ink-3">아직 납품 기록이 없습니다. 자재를 주문하면 예정일과 함께 적어 두세요.</p> : null}
          <div className="flex gap-2">
            <TextInput value={deliveryItem} onChange={(e) => setDeliveryItem(e.target.value)} placeholder="자재 예) 욕실 타일 600각 20박스" aria-label="납품 자재" className="min-w-0 flex-1" />
            <KoreanDateInput value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} aria-label="납품 예정일" />
            <SmallButton className="shrink-0" onClick={() => {
              if (!deliveryItem.trim()) { showToast?.('자재 이름을 먼저 적어 주세요'); return; }
              update({ deliveryLog: addDeliveryEntry(c.deliveryLog, { item: deliveryItem, expectedDate: deliveryDate }) });
              setDeliveryItem(''); setDeliveryDate(''); showToast?.('자재 납품을 기록했습니다');
            }}>기록</SmallButton>
          </div>
        </div>
      </SectionCard>

      {/* 공사 완료 축하·감사 문자 (라운드195) — 완료·정산 후에만 */}
      <SectionCard fold title="공사 완료 축하·감사 문자" subtitle="공사가 끝나고 잔금 정산까지 마치면 감사 문자를 보내세요. 소개·재방문으로 이어집니다."
        status={<Pill tone={c.thanksSentDate ? 'ok' : 'info'}>{c.thanksSentDate ? `${korDateLabel(c.thanksSentDate)} 보냄` : '아직 안 보냄'}</Pill>}>
        <div className="space-y-2">
          {!thanksGate(c, calc).ok ? (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-900 ring-1 ring-amber-200">
              아직 보낼 수 없습니다 — {thanksGate(c, calc).missing.join(' · ')}
            </p>
          ) : (
            <pre className="whitespace-pre-wrap rounded-xl bg-slate-50 px-3 py-2 text-sm leading-6 text-ink ring-1 ring-slate-200">{thanksMessageText(c, getSupplier().name)}</pre>
          )}
          <div className="flex gap-2">
            <SmallButton className="flex-1" disabled={!thanksGate(c, calc).ok}
              onClick={() => copyGuardedText(thanksMessageText(c, getSupplier().name), showToast, '감사 문자를 복사했습니다')}>
              <Copy className="h-4 w-4" /> 감사 문자 복사
            </SmallButton>
            <SmallButton className="shrink-0" disabled={!thanksGate(c, calc).ok}
              onClick={() => { update({ thanksSentDate: c.thanksSentDate ? '' : kstToday() }); showToast?.(c.thanksSentDate ? '감사 문자 보냄 표시를 취소했습니다' : '감사 문자 보냄으로 표시했습니다'); }}>
              {c.thanksSentDate ? '보냄 취소' : '보냄 표시'}
            </SmallButton>
          </div>
        </div>
      </SectionCard>

      {/* 준공 */}
      <SectionCard fold num="7" title="공사 끝 확인·잔금 받고 마무리" subtitle="끝난 뒤 사진·하자 종결·잔금 입금이 모두 확인되면 정산 완료입니다." status={statusFor(gates[3], 3)}>
        <div className="space-y-3">
          <StepGuide guide={STEP_GUIDES.gate4} />
          <CheckRow checked={!!c.gates?.donePhoto} onChange={(v) => setGate({ donePhoto: v })} label="끝난 뒤 사진 있음" />
          {/* 라운드164: 하자를 항목별로 적어 처리 기록을 남긴다. 안 끝난 하자가
              있으면 '처리 끝' 체크를 막아 잔금·정산이 먼저 닫히지 않게 한다. */}
          <div className="rounded-2xl bg-slate-50 p-3">
            <p className="text-sm font-bold text-ink">하자·보증 기록{openDefectCount(c.defectLog) ? ` · 안 끝난 하자 ${openDefectCount(c.defectLog)}건` : ''}</p>
            {warrantyAlerts(c, hasScope, kstToday()).map((a) => (
              <p key={a.label} className={cx('mt-0.5 text-xs font-semibold leading-5', a.status === '만료' ? 'text-rose-700' : a.status === '곧 만료' ? 'text-amber-800' : 'text-ink-2')}>
                {warrantyAlertLine(a)}
              </p>
            ))}
            <div className="mt-2 space-y-1.5">
              {normalizeDefectLog(c.defectLog).map((d) => (
                <div key={d.id} className="flex items-center gap-2 rounded-xl bg-white px-2.5 py-1.5 ring-1 ring-slate-200">
                  <button type="button" aria-label={d.done ? '하자 처리 취소' : '하자 처리 완료'} onClick={() => update({ defectLog: toggleDefectEntry(c.defectLog, d.id, kstToday()) })}
                    className={cx('flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold', d.done ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900')}>
                    {d.done ? '처리됨' : '처리'}
                  </button>
                  <p className={cx('min-w-0 flex-1 text-sm font-semibold leading-5', d.done ? 'text-ink-3 line-through' : 'text-ink')}>
                    {d.text}
                    <span className="block text-xs font-medium text-ink-3">{d.date || '날짜 없음'}{d.done && d.doneDate ? ` · ${d.doneDate} 처리` : ''}</span>
                  </p>
                  <button type="button" aria-label="하자 기록 삭제" onClick={() => update({ defectLog: removeDefectEntry(c.defectLog, d.id) })}
                    className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-sm font-bold text-rose-700">삭제</button>
                </div>
              ))}
              {!normalizeDefectLog(c.defectLog).length ? <p className="text-xs font-medium text-ink-3">아직 적어 둔 하자가 없습니다. 손님이 말한 하자를 한 줄씩 적어 두세요.</p> : null}
            </div>
            <div className="mt-2 flex gap-2">
              <TextInput value={defectText} onChange={(e) => setDefectText(e.target.value)} placeholder="예) 욕실 줄눈 갈라짐" aria-label="새 하자 내용" className="min-w-0 flex-1" />
              <SmallButton onClick={() => {
                if (!defectText.trim()) { showToast?.('하자 내용을 먼저 적어 주세요'); return; }
                update({ defectLog: addDefectEntry(c.defectLog, { date: kstToday(), text: defectText }) });
                setDefectText('');
              }}>하자 적기</SmallButton>
            </div>
          </div>
          <CheckRow checked={!!c.gates?.defect} onChange={(v) => {
            if (v && openDefectCount(c.defectLog) > 0) { showToast?.(`안 끝난 하자 ${openDefectCount(c.defectLog)}건이 있어요 — 처리 표시를 먼저 하세요`); return; }
            setGate({ defect: v });
          }} label="하자 리스트 처리 끝" />
          <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold leading-5 text-ink-2">
            잔금 {Math.round(pay.balance.amount).toLocaleString('ko-KR')}만원 입금 확인은 위 <b>계약금·중도금·잔금 받기</b> 카드에서 체크하세요. 입금 기록은 4단계와 같은 하나의 원장입니다.
            {c.gates?.balancePaid ? ' (지금은 입금 확인됨)' : ''}
          </p>
          <BigButton variant="green" className="w-full" disabled={!gates[3].done} onClick={() => {
            // 라운드91: 보관함으로 옮기기 전에 실측 한 줄을 먼저 받는다 (이 카드가 마지막 기회).
            // 금액을 아예 안 적은 경우만 막는다. 식별 맞음/틀림까지 강제하면 막다른 길이 된다.
            if (!Number(c.actuals?.contractMan) && !Number(c.actuals?.settledMan)) {
              document.getElementById('actuals-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              showToast?.('보관하기 전에 위쪽 실측 기록에 계약 금액 한 줄만 적어 주세요');
              return;
            }
            onMoveToArchive(c.id);
          }}>
            정산 완료 → 보관함으로
          </BigButton>
          {!gates[3].done ? <p className="text-center text-sm text-slate-500">3개를 모두 체크하면 열립니다.</p> : null}

          <Details label="미수금이 생겼을 때 (내용증명 초안)">
            {!certGate.ok ? (
              <div className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-900 ring-1 ring-amber-200" role="alert">
                아직 보낼 수 없습니다
                <ul className="mt-1 list-disc space-y-0.5 pl-5 font-semibold">
                  {certGate.missing.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <pre className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{contentCertDraft(c, calc)}</pre>
            )}
            <SmallButton className="mt-2 w-full" disabled={!certGate.ok} onClick={() => copyGuardedText(contentCertDraft(c, calc), showToast, '내용증명 초안을 복사했습니다')}>
              <Copy className="h-4 w-4" /> 내용증명 초안 복사
            </SmallButton>
          </Details>
        </div>
      </SectionCard>

      {/* 시공 중 추가 공사 */}
      <ChangeBlock c={c} update={update} showToast={showToast} num="8" />
    </div>
  );
}

function WaterproofBlock({ c, update, wp, calc, showToast, tick, dispatchGate, waterGate }) {
  const setWp = (patch) => update({ gates: { ...c.gates, waterproof: { ...(c.gates?.waterproof || {}), ...patch } } });
  const setCheck = (key, val) =>
    update({
      gates: {
        ...c.gates,
        waterproof: {
          ...(c.gates?.waterproof || {}),
          checks: { ...(c.gates?.waterproof?.checks || {}), [key]: val },
        },
      },
    });

  const tileText = dispatchMessage(c, calc);

  return (
    <div className="space-y-3">
      <WarningBox tone="bad" title="누수 배상은 한 번에 수천만원">
        {LEAK_PRECEDENT_WARNING} 물이 새면 아래층 배상으로 현장 순익이 통째로 날아갑니다.
      </WarningBox>

      <Field label="물 채우기 시작한 때" hint="48시간이 지나야 열립니다. 어제 시작했다면 어제 시각을 넣으세요.">
        <TextInput
          type="datetime-local"
          value={toLocalInput(c.gates?.waterproof?.startedAt)}
          onChange={(e) => setWp({ startedAt: e.target.value ? new Date(e.target.value).toISOString() : '' })}
        />
      </Field>

      <div className={cx('rounded-2xl border p-4', wp.ready ? 'border-emerald-300 bg-emerald-50' : 'border-amber-300 bg-amber-50')}>
        <p className="text-base font-bold text-slate-700">{wp.remainingText}</p>
        <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-white">
          <div className={cx('h-full rounded-full', wp.timeDone ? 'bg-emerald-500' : 'bg-amber-500')} style={{ width: `${Math.min(100, Math.round((wp.elapsedH / 48) * 100))}%` }} />
        </div>
        <p className="mt-2 text-sm text-slate-600">사진 3장 + 아래층 확인 + 48시간이 모두 맞으면 통과입니다.</p>
      </div>

      <div className="space-y-2">
        <CheckRow checked={!!wp.checks.level} onChange={(v) => setCheck('level', v)} label="① 물 높이 표시한 사진" hint="같은 자리·같은 각도로" />
        <CheckRow checked={!!wp.checks.h24} onChange={(v) => setCheck('h24', v)} label="② 24시간 지난 사진" />
        <CheckRow checked={!!wp.checks.beforeDrain} onChange={(v) => setCheck('beforeDrain', v)} label="③ 물 빼기 직전 사진" />
        <CheckRow checked={!!wp.belowOk} onChange={(v) => setWp({ belowOk: v })} label="아래층 천장 누수 없음 확인" hint="아래집에 미리 알리고 확인하세요." />
      </div>

      <Details label="아래층에 보낸 안내 문자">
        <pre className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{waterproofNotice(c)}</pre>
        {waterGate && !waterGate.ok ? <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-bold leading-6 text-amber-900" role="alert">아직 보낼 수 없습니다 — {waterGate.missing.join(' ')}</p> : null}
        <SmallButton className="mt-2 w-full" disabled={waterGate && !waterGate.ok} onClick={() => copyGuardedText(waterproofNotice(c), showToast, '방수 안내 문자를 복사했습니다')}>
          <Copy className="h-4 w-4" /> 안내 문자 복사
        </SmallButton>
      </Details>

      {wp.ready ? (
        <div className="rounded-2xl bg-white p-3 ring-2 ring-emerald-300">
          <p className="flex items-center gap-1.5 text-base font-bold text-emerald-800">
            <CheckCircle2 className="h-5 w-5" /> 타일 기공을 불러도 됩니다.
          </p>
          <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap text-sm leading-6 text-slate-800">{tileText}</pre>
          {dispatchGate && !dispatchGate.ok ? <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-bold leading-6 text-amber-900" role="alert">아직 보낼 수 없습니다 — {dispatchGate.missing.join(' ')}</p> : null}
          <SmallButton className="mt-2 w-full" variant="dark" disabled={dispatchGate && !dispatchGate.ok} onClick={() => copyGuardedText(tileText, showToast, '타일 기공 안내 문자를 복사했습니다', { client: false })}>
            <Copy className="h-4 w-4" /> 타일 기공 안내 복사
          </SmallButton>
        </div>
      ) : null}
      <p className="text-sm font-semibold text-slate-500">※ 4개가 다 맞지 않아도 숨기지 않습니다. 부족한 항목만 보완하면 됩니다.</p>

      <Details label="타일·줄눈 후 보행 금지 안내">
        <p className="text-base leading-7 text-slate-700">{tileWalkNotice()}</p>
        <SmallButton className="mt-2 w-full" onClick={() => copyGuardedText(tileWalkNotice(), showToast, '보행 금지 안내를 복사했습니다')}>
          <Copy className="h-4 w-4" /> 보행 금지 안내 복사
        </SmallButton>
      </Details>
    </div>
  );
}

function GenericGateBlock({ gate, c, update }) {
  return (
    <div className="space-y-2">
      {gate.prereqs.map((p) => (
        <CheckRow key={p.id} checked={!!c.gates?.[p.id]} onChange={(v) => update({ gates: { ...c.gates, [p.id]: v } })} label={p.label} />
      ))}
      <p className="mt-2 flex gap-1.5 text-sm leading-6 text-amber-800">
        <AlertTriangle className="mt-1 h-4 w-4 shrink-0" /> {gate.warning}
      </p>
    </div>
  );
}
