import React, { useMemo, useState } from 'react';
import { AlertTriangle, Camera, Check, Copy, Loader2, Trash2, Wand2 } from 'lucide-react';
import { SURVEY_GROUPS, TRADES, hasScope, scopeList } from '../../lib/constants.js';
import { protectRateWarning } from '../../lib/benchmark.js';
import { toPyung, clampCountInput, clampManInput } from '../../lib/pricing.js'; // 라운드267 입력 표시=계산 상한
import { ratesOf } from '../../lib/rates.js';
import { resolveSurvey, autoIncidentals, siteCostRows } from '../../lib/site.js';
import { computeWaste, WASTE_SCOPES, vehicleRealCost } from '../../lib/waste.js';
import { assessAsbestos, ASBESTOS_CLAUSE } from '../../lib/asbestos.js';
import { parseAdjustment, parseAdjustments, PROCESS_KEYWORDS, PROCESS_TO_SURVEY, surveyDrafts } from '../../lib/parse.js';
import { analyzeSurveyWithGemini, getGeminiKey } from '../../lib/gemini.js';
import { useSurveyGuide } from '../../lib/useSurveyGuide.js';
import { parseManwonInput } from '../../lib/payments.js';
import { ocrAnalyzeWithTimeout } from '../../lib/ocr.js';
import { fileToThumb, THUMB_PHOTO, usableThumbs, photoAttachToast, appendPhotos } from '../../lib/image.js';
import { copyText } from '../../lib/clipboard.js';
import { josa } from '../../lib/josa.js';
import { recordFunnel, funnelValue, funnelCasePatch } from '../../lib/identifyStage.js';
import { constructionPatch, applicableBathroomIncludes, bathroomIncludeLabel, sharedDemolitionApplicable, sharedKitchenDemolitionApplicable, effectiveBathroomMode, bathroomKansKnown, bathroomKansPriced, wallpaperRoomsKnown, wallpaperCeilingKnown, kitchenShapeKnown, kitchenShapeApplicable, KITCHEN_SHAPE_LABEL, demolitionLaborKnown, wasteVehiclesKnown, wasteCharacterKnown, demolitionIdentifyShadow, WASTE_CHARACTER_LABEL, demolitionWallKnown, demolitionFinishKnown, demolitionWallApplicable, demolitionFinishApplicable, demolitionWallShadow, WALL_KIND_LABEL, FINISH_KIND_LABEL, extrasKnown, materialGradeKnown, wallpaperExtrasApplicable, bathroomExtrasApplicable, kitchenExtrasApplicable, materialGradeApplicable, finishIdentifyShadow, WALLPAPER_EXTRA_LABEL, BATHROOM_EXTRA_LABEL, KITCHEN_EXTRA_LABEL, MATERIAL_GRADE_LABEL } from '../../lib/construction.js';
import { kitchenDemoOnly } from '../../lib/scope.js';
import { SURVEY_QUICK_EXTRAS, addQuickExtra } from '../../lib/surveyQuick.js';
import { SITE_CONDITION_TRADES } from '../../lib/identifyAxes.js';
import { kstToday } from '../../lib/date.js';
import {
  AlertCard,
  BigButton,
  Card,
  CheckRow,
  DeleteButton,
  Details,
  JumpCard,
  Field,
  Fold,
  Pill,
  SectionCard,
  Segmented,
  Select,
  SmallButton,
  TextArea,
  TextInput,
  WarningBox,
  cx,
} from '../ui.jsx';

// 3단계 — 답사: 메모·사진 자동 반영 + 현장 점검(운반·현장 확인·폐기물) + 빠뜨리기 쉬운 비용.
export default function SurveyTab({ c, update, calc, showToast }) {
  const waste = useMemo(() => computeWaste(c.waste, c), [c]);
  const asbestos = useMemo(() => assessAsbestos(c.asbestos), [c.asbestos]);
  const trade = calc.trade;
  // 석면·폐기물 블록은 철거가 실제로 들어간 현장만 (도배+욕실 복합에 철거 얘기를 붙이지 않는다)
  const isDemolition = trade === 'demolition' || hasScope(c, 'demolition');
  const isGroundwork = trade === 'groundwork' || hasScope(c, 'groundwork');

  return (
    <div className="space-y-4">
      <JumpCard items={[
        { id: 'survey-identify', label: '현장 식별' },
        { id: 'survey-memo', label: '답사 메모' },
        { id: 'survey-check', label: '현장 점검' },
      ]} />
      <SiteIdentifyCard c={c} update={update} calc={calc} showToast={showToast} />

      <ChangeQuick c={c} update={update} calc={calc} showToast={showToast} />

      <SurveyGuideCard c={c} update={update} calc={calc} />

      <Fold
        id="survey-check"
        label="현장 점검 (운반·현장 확인·폐기물)"
        hint="층수·엘리베이터·폐기물만 확인하면 됩니다"
        badge={<Pill tone={calc.lifting.warnings.length ? 'warn' : 'ok'}>{calc.lifting.warnings.length ? '확인 필요' : '기본'}</Pill>}
      >
        <div className="space-y-3">
          <LiftingBlock c={c} update={update} calc={calc} />

          <Details label={`답사 체크리스트 (${Object.values(c.survey || {}).filter(Boolean).length}개 체크)`}>
            <div className="space-y-4">
              {SURVEY_GROUPS.map((g) => (
                <div key={g.id}>
                  <p className="mb-2 text-sm font-semibold text-ink">{g.title}</p>
                  <div className="space-y-2">
                    {g.items.map((it) => (
                      <CheckRow
                        key={it.id}
                        checked={!!c.survey?.[it.id]}
                        onChange={(v) => update({ survey: { ...(c.survey || {}), [it.id]: v } })}
                        label={it.label}
                        hint={it.hint}
                      />
                    ))}
                  </div>
                </div>
              ))}
              <p className="rounded-xl bg-slate-100 p-3 text-sm leading-6 text-slate-600">
                체크한 항목은 견적의 ‘추가 비용’으로 자동 반영됩니다. 체크를 풀면 다시 빠집니다.
              </p>
            </div>
          </Details>

          <WasteBlock c={c} update={update} waste={waste} showToast={showToast} />
          {isGroundwork ? <GroundworkBlock c={c} update={update} /> : null}
          {isDemolition ? <AsbestosBlock c={c} update={update} asbestos={asbestos} showToast={showToast} /> : null}

          <CustomChecklist c={c} update={update} showToast={showToast} />
        </div>
      </Fold>

      <MissingLines c={c} update={update} calc={calc} showToast={showToast} />
    </div>
  );
}


// 현장 식별 카드 (라운드51, 66 단일화) — 2단계 식별 질문과 같은 전환 규칙
// (constructionPatch)을 재사용한다. 답사 탭 자체 패치는 상태 잔존(덧방 타일
// 남김 등)을 만들므로 금지. 미답 행을 먼저 보여주고 진행 개수를 표시한다.
function SiteIdentifyCard({ c, update, calc, showToast }) {
  const trade = calc.trade;
  const scopes = Array.isArray(c.subScopes) ? c.subScopes : [];
  const has = (t) => trade === t || scopes.includes(t);
  const notesText = `${c.notes || ''} ${c.rawInput || ''}`;
  const wallpaperReal = scopes.includes('wallpaper') || (trade === 'wallpaper' && /도배|벽지|실크|합지/.test(notesText));
  const floorReal = scopes.includes('floor') || (trade === 'wallpaper' && /장판|마루|데코타일/.test(notesText));
  const [lastTap, setLastTap] = useState(null);
  // 추측 표시 (정확도 2단계) — 켜고 누른 답 하나만 guessed로 적힌다.
  const [guessed, setGuessed] = useState(false);
  // 욕실 가로×세로 실측 입력 (정확도 4단계, 선택 입력)
  const [bathW, setBathW] = useState('');
  const [bathD, setBathD] = useState('');
  // 품수 선택 중간 상태 (정확도 착수 3탄) — 인원과 일수를 둘 다 골라야 저장
  const [laborPeopleSel, setLaborPeopleSel] = useState(0);
  const [laborDaysSel, setLaborDaysSel] = useState(0);
  const tap = (axis, patch, value = 'answered', answer = '') => {
    // 선택값 토큰은 패치에서 읽는다 (기간·범위 등 답 분포 실측용)
    const inferred = answer || patch?.demolition?.scopeKind || patch?.demolition?.restoreBaseline
      || patch?.demolition?.durationKind || patch?.placeAnswer || patch?.survey?.wasteBasis
      || patch?.survey?.subsidyBasis || patch?.survey?.floorBase || patch?.lifting?.elevator || '';
    const event = {
      type: 'identify', caseId: c.id, axis, trade,
      value: funnelValue(value, guessed), answer: inferred || undefined, stage: 'survey',
      amountMan: Math.round(calc.clientPrice || 0),
      rangeLowMan: calc.interval?.typicalLow, rangeHighMan: calc.interval?.typicalHigh,
      // 욕실 면적 값 분포 실측용 (정확도 4단계)
      ...(axis === 'bathroomArea' && Number(patch?.bathroom?.areaSqm) > 0
        ? { areaSqm: Number(patch.bathroom.areaSqm) } : {}),
      // 규모 축 값 분포 실측용 (정확도 착수 2탄)
      ...(axis === 'bathroomKans' && Number(patch?.bathroom?.kans) > 0
        ? { kans: Number(patch.bathroom.kans) } : {}),
      ...(axis === 'wallpaperRooms' && Number(patch?.wallpaper?.rooms) > 0
        ? { rooms: Number(patch.wallpaper.rooms) } : {}),
      // 품수·차량 값 분포 실측용 (정확도 착수 3탄)
      ...(axis === 'demolitionLabor' && Number(patch?.demolition?.laborPeople) > 0
        ? {
          laborPeople: Number(patch.demolition.laborPeople),
          laborDays: Number(patch.demolition.laborDays),
          manDays: Number(patch.demolition.laborPeople) * Number(patch.demolition.laborDays),
        } : {}),
      ...(axis === 'wasteVehicles' && Number(patch?.demolition?.wasteVehicleCount) > 0
        ? { vehicles: Number(patch.demolition.wasteVehicleCount) } : {}),
    };
    recordFunnel(event);
    setGuessed(false);
    patch = { ...patch, ...funnelCasePatch(c, event) };
    setLastTap({
      demolition: c.demolition, survey: c.survey, place: c.place, placeAnswer: c.placeAnswer,
      wallpaper: c.wallpaper, bathroom: c.bathroom, kitchen: c.kitchen,
      tileRemain: c.tileRemain, lifting: c.lifting,
      sizeValue: c.sizeValue, sizeUnit: c.sizeUnit, sizeEstimated: c.sizeEstimated, sizeUnknown: c.sizeUnknown,
      identifyFunnel: c.identifyFunnel,
    });
    update(patch);
    showToast?.(value === 'unknown' ? '아직 모르는 것으로 적었습니다 — 확인 전 가견적으로 남아요' : '현장에서 확인한 것으로 적었습니다');
  };
  const act = (axis, action, value) => tap(axis, constructionPatch(c, action), value, action);
  // 부가공정 토글 (정확도 착수 5탄) — 누를 때마다 포함 목록 전체를 답으로
  // 적는다(마지막 답이 퍼널에 남는다). 금액은 안 바뀌고 섀도 차이만 표시.
  const extrasRow = (axis, kind, prefix, labels, label, shadowPart) => {
    const known = extrasKnown(c, kind);
    const selected = known || [];
    const toggle = (item) => {
      const next = selected.includes(item) ? selected.filter((x) => x !== item) : [...selected, item];
      act(axis, `${prefix}:${next.length ? next.join('-') : 'none'}`);
    };
    return { id: axis, answered: !!known, node: (
      <div>
        <p className="mb-1.5 text-base font-medium text-ink">
          {label}
          {known && shadowPart?.diffMan
            ? ` 답대로면 약 ${Math.abs(shadowPart.diffMan)}만원 ${shadowPart.diffMan > 0 ? '더' : '덜'} 들어요 — 금액에는 아직 안 넣었어요` : ''}
          {known && shadowPart?.unquantified?.length
            ? ` (${shadowPart.unquantified.join('·')}은 단가가 없어 아직 못 재요)` : ''}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(labels).map(([item, itemLabel]) => (
            <Btn key={item} active={selected.includes(item)} onClick={() => toggle(item)}>{itemLabel} 포함</Btn>
          ))}
          <Btn active={!!known && known.length === 0} onClick={() => act(axis, `${prefix}:none`)}>다 안 해요</Btn>
          <Btn active={c[kind === 'wallpaper' ? 'wallpaper' : kind]?.extrasUnknown === true}
            onClick={() => act(axis, `${prefix}:unknown`, 'unknown')}>아직 몰라요</Btn>
        </div>
      </div>) };
  };
  const Btn = ({ active, onClick, children }) => (
    <button type="button" onClick={onClick} aria-pressed={!!active}
      className={`min-h-14 rounded-2xl px-3 py-3 text-base font-bold leading-6 ${active ? 'bg-slate-900 text-white ring-2 ring-slate-900 ring-offset-2' : 'bg-slate-100 text-ink'}`}>
      {active ? '✓ ' : ''}{children}
    </button>
  );
  const Row = ({ label, children }) => (
    <div>
      <p className="mb-1.5 text-base font-medium text-ink">{label}</p>
      <div className="grid grid-cols-2 gap-2">{children}</div>
    </div>
  );
  const rows = [];
  if (has('demolition')) {
    rows.push({ id: 'scope', answered: c.demolition?.scopeConfirmed === true, node: (
      <Row label="어디까지 뜯어요?">
        <Btn active={c.demolition?.scopeKind === 'finish'} onClick={() => tap('scope', { demolition: { ...(c.demolition || {}), scopeKind: 'finish', scopeConfirmed: true } })}>마감만</Btn>
        <Btn active={c.demolition?.scopeKind === 'strip'} onClick={() => tap('scope', { demolition: { ...(c.demolition || {}), scopeKind: 'strip', scopeConfirmed: true } })}>뜯기만</Btn>
        <Btn active={c.demolition?.scopeKind === 'restore'} onClick={() => tap('scope', { demolition: { ...(c.demolition || {}), scopeKind: 'restore', scopeConfirmed: true } })}>원래대로 복구</Btn>
        <Btn active={c.demolition?.scopeKind === 'fixture'} onClick={() => tap('scope', { demolition: { ...(c.demolition || {}), scopeKind: 'fixture', scopeConfirmed: true } })}>집기만 빼요</Btn>
        <Btn active={c.demolition?.scopeKind === 'structural'} onClick={() => tap('scope', { demolition: { ...(c.demolition || {}), scopeKind: 'structural', scopeConfirmed: true } })}>건물 전체</Btn>
        <Btn active={c.demolition?.scopeKind === 'unknown'} onClick={() => tap('scope', { demolition: { ...(c.demolition || {}), scopeKind: 'unknown', scopeConfirmed: false } }, 'unknown')}>아직 몰라요</Btn>
      </Row>) });
    rows.push({ id: 'place', answered: ['commercial', 'residential'].includes(c.placeAnswer), node: (
      <Row label="여기는 가게예요, 집이에요?">
        <Btn active={c.placeAnswer === 'commercial'} onClick={() => tap('place', { place: 'commercial', placeAnswer: 'commercial' })}>가게(상가)예요</Btn>
        <Btn active={c.placeAnswer === 'residential'} onClick={() => tap('place', { place: 'residential', placeAnswer: 'residential' })}>집이에요</Btn>
        <Btn active={c.placeAnswer === 'unknown'} onClick={() => tap('place', { place: '', placeAnswer: 'unknown' }, 'unknown')}>아직 몰라요</Btn>
      </Row>) });
    rows.push({ id: 'waste', answered: c.survey?.wasteIncluded === true || c.survey?.wasteExcluded === true, node: (
      <Row label="뜯은 쓰레기는 누가 치워요?">
        <Btn active={c.survey?.wasteIncluded === true} onClick={() => tap('waste', { survey: { ...(c.survey || {}), wasteIncluded: true, wasteExcluded: false, wasteBasis: 'included' } })}>우리가 치워요</Btn>
        <Btn active={c.survey?.wasteExcluded === true} onClick={() => tap('waste', { survey: { ...(c.survey || {}), wasteExcluded: true, wasteIncluded: false, wasteBasis: 'excluded' } })}>손님이 치워요</Btn>
        <Btn active={c.survey?.wasteBasis === 'unknown'} onClick={() => tap('waste', { survey: { ...(c.survey || {}), wasteBasis: 'unknown', wasteIncluded: false, wasteExcluded: false } }, 'unknown')}>아직 몰라요</Btn>
      </Row>) });
    rows.push({ id: 'subsidy', answered: ['gross', 'none'].includes(c.survey?.subsidyBasis), node: (
      <Row label="폐업 지원금을 받아요?">
        <Btn active={c.survey?.subsidyBasis === 'gross'} onClick={() => tap('subsidy', { survey: { ...(c.survey || {}), subsidyBasis: 'gross' } })}>받아요</Btn>
        <Btn active={c.survey?.subsidyBasis === 'none'} onClick={() => tap('subsidy', { survey: { ...(c.survey || {}), subsidyBasis: 'none' } })}>안 받아요</Btn>
        <Btn active={c.survey?.subsidyBasis === 'unknown'} onClick={() => tap('subsidy', { survey: { ...(c.survey || {}), subsidyBasis: 'unknown' } }, 'unknown')}>아직 몰라요</Btn>
      </Row>) });
    // 기간 축도 답사에서 확정·기록한다 (정확도 3단계에서 완료 판정 필수 축으로
    // 승격 — '아직 몰라요'는 미완료로 남고 최종은 사유 우회로만 연다).
    rows.push({ id: 'duration', answered: ['oneDay', 'twoDay', 'multiDay'].includes(c.demolition?.durationKind), node: (
      <Row label="며칠쯤 걸릴 것 같아요?">
        <Btn active={c.demolition?.durationKind === 'oneDay'} onClick={() => tap('duration', { calibrationVersion: Math.max(3, c.calibrationVersion || 1), demolition: { ...(c.demolition || {}), durationKind: 'oneDay' } }, 'answered', 'oneDay')}>하루면 끝나요</Btn>
        <Btn active={c.demolition?.durationKind === 'twoDay'} onClick={() => tap('duration', { calibrationVersion: Math.max(3, c.calibrationVersion || 1), demolition: { ...(c.demolition || {}), durationKind: 'twoDay' } }, 'answered', 'twoDay')}>이틀쯤 걸려요</Btn>
        <Btn active={c.demolition?.durationKind === 'multiDay'} onClick={() => tap('duration', { calibrationVersion: Math.max(3, c.calibrationVersion || 1), demolition: { ...(c.demolition || {}), durationKind: 'multiDay' } }, 'answered', 'multiDay')}>며칠 걸려요</Btn>
        <Btn active={c.demolition?.durationKind === 'unknown'} onClick={() => tap('duration', { calibrationVersion: Math.max(3, c.calibrationVersion || 1), demolition: { ...(c.demolition || {}), durationKind: 'unknown' } }, 'unknown', 'unknown')}>아직 몰라요</Btn>
      </Row>) });
    // 품수·차량·성상 (정확도 착수 3탄) — 답사에서만 묻고 최종만 막는다.
    // 금액은 아직 평수·기간 가정이라 답해도 지금 금액은 안 바뀐다. 답이
    // 가정과 다르면 그 차이(섀도)만 표시한다 — 가격 반영은 결정 후.
    {
      const laborKnown = demolitionLaborKnown(c);
      const shadow = demolitionIdentifyShadow(c, calc, ratesOf(c));
      const peopleSel = laborPeopleSel || laborKnown.people;
      const daysSel = laborDaysSel || laborKnown.days;
      rows.push({ id: 'demolitionLabor', answered: laborKnown.manDays > 0, node: (
        <div>
          <p className="mb-1.5 text-base font-medium text-ink">
            몇 명이 며칠 걸릴 것 같아요?
            {shadow.labor.pricedManDays ? ` 지금 금액은 ${calc.crewPlan?.crew}명 × ${calc.crewPlan?.days}일(${shadow.labor.pricedManDays}품) 기준이에요` : ''}
            {laborKnown.manDays > 0 && shadow.labor.diffMan !== null && shadow.labor.diffMan !== 0
              ? ` 답(${laborKnown.manDays}품)대로면 노무만 약 ${Math.abs(shadow.labor.diffMan)}만원 ${shadow.labor.diffMan > 0 ? '더' : '덜'} 들어요 — 금액에는 아직 안 넣었어요` : ''}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {[2, 3, 4, 5].map((p) => (
              <Btn key={p} active={peopleSel === p} onClick={() => setLaborPeopleSel(p)}>{p === 5 ? '5명 이상' : `${p}명`}</Btn>
            ))}
            {[1, 2, 3, 4].map((d) => (
              <Btn key={d} active={daysSel === d} onClick={() => setLaborDaysSel(d)}>{d === 4 ? '4일 이상' : `${d}일`}</Btn>
            ))}
            {peopleSel > 0 && daysSel > 0 ? (
              <Btn active={laborKnown.people === peopleSel && laborKnown.days === daysSel}
                onClick={() => act('demolitionLabor', `demoLabor:${peopleSel}x${daysSel}`)}>
                {peopleSel}명 × {daysSel}일 = {peopleSel * daysSel}품으로 적기
              </Btn>
            ) : null}
            <Btn active={c.demolition?.laborUnknown === true} onClick={() => act('demolitionLabor', 'demoLabor:unknown', 'unknown')}>아직 몰라요</Btn>
          </div>
        </div>) });
      if (c.survey?.wasteExcluded !== true) {
        const vehiclesKnown = wasteVehiclesKnown(c);
        rows.push({ id: 'wasteVehicles', answered: vehiclesKnown > 0, node: (
          <div>
            <p className="mb-1.5 text-base font-medium text-ink">
              폐기물 차가 몇 대 나올 것 같아요?
              {shadow.vehicles.priced ? ` 지금 금액은 ${shadow.vehicles.priced}대 기준이에요` : ''}
              {vehiclesKnown > 0 && shadow.vehicles.diffMan !== null && shadow.vehicles.diffMan !== 0
                ? ` 답대로면 폐기물만 약 ${Math.abs(shadow.vehicles.diffMan)}만원 ${shadow.vehicles.diffMan > 0 ? '더' : '덜'} 들어요 — 금액에는 아직 안 넣었어요` : ''}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {[1, 2, 3, 4].map((v) => (
                <Btn key={v} active={vehiclesKnown === v} onClick={() => act('wasteVehicles', `wasteVehicles:${v}`)}>{v === 4 ? '4대 이상' : `${v}대`}</Btn>
              ))}
              <Btn active={c.demolition?.wasteVehiclesUnknown === true} onClick={() => act('wasteVehicles', 'wasteVehicles:unknown', 'unknown')}>아직 몰라요</Btn>
            </div>
          </div>) });
        const characterKnown = wasteCharacterKnown(c);
        rows.push({ id: 'wasteCharacter', answered: !!characterKnown, node: (
          <Row label="폐기물은 어떤 게 많아요?">
            {Object.entries(WASTE_CHARACTER_LABEL).map(([character, label]) => (
              <Btn key={character} active={characterKnown === character} onClick={() => act('wasteCharacter', `wasteCharacter:${character}`)}>{label}</Btn>
            ))}
            <Btn active={c.demolition?.wasteCharacterUnknown === true} onClick={() => act('wasteCharacter', 'wasteCharacter:unknown', 'unknown')}>아직 몰라요</Btn>
          </Row>) });
      }
    }
    // 벽·마감 (정확도 착수 4탄, 물량 축) — 범위 조건부로 답사에서만 묻고
    // 최종만 막는다. 금액은 아직 평수·기간 가정이라 답해도 지금 금액은
    // 안 바뀐다. 무거운 벽·마감이면 폐기물 줄 차이(섀도)만 표시한다.
    {
      const wallShadow = demolitionWallShadow(c, calc, ratesOf(c));
      if (demolitionWallApplicable(c)) {
        const wallKnown = demolitionWallKnown(c);
        rows.push({ id: 'demolitionWall', answered: !!wallKnown, node: (
          <div>
            <p className="mb-1.5 text-base font-medium text-ink">
              뜯을 칸막이 벽은 어떤 벽이에요? (두드리면 통통하면 가벽, 딱딱하면 조적·콘크리트)
              {wallKnown && wallShadow.wall.diffMan > 0
                ? ` 답대로면 폐기물만 약 ${wallShadow.wall.diffMan}만원 더 들어요 — 금액에는 아직 안 넣었어요` : ''}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(WALL_KIND_LABEL).map(([kind, label]) => (
                <Btn key={kind} active={wallKnown === kind} onClick={() => act('demolitionWall', `demoWall:${kind}`)}>{label}</Btn>
              ))}
              <Btn active={c.demolition?.wallUnknown === true} onClick={() => act('demolitionWall', 'demoWall:unknown', 'unknown')}>아직 몰라요</Btn>
            </div>
          </div>) });
      }
      if (demolitionFinishApplicable(c)) {
        const finishKnown = demolitionFinishKnown(c);
        rows.push({ id: 'demolitionFinish', answered: !!finishKnown, node: (
          <div>
            <p className="mb-1.5 text-base font-medium text-ink">
              벽·바닥 마감은 어떤 게 많아요?
              {finishKnown && wallShadow.finish.diffMan > 0
                ? ` 답대로면 폐기물만 약 ${wallShadow.finish.diffMan}만원 더 들어요 — 금액에는 아직 안 넣었어요` : ''}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(FINISH_KIND_LABEL).map(([kind, label]) => (
                <Btn key={kind} active={finishKnown === kind} onClick={() => act('demolitionFinish', `demoFinish:${kind}`)}>{label}</Btn>
              ))}
              <Btn active={c.demolition?.finishUnknown === true} onClick={() => act('demolitionFinish', 'demoFinish:unknown', 'unknown')}>아직 몰라요</Btn>
            </div>
          </div>) });
      }
    }
    if (c.demolition?.scopeKind === 'restore' || /원상복구|원복/.test(notesText)) {
      rows.push({ id: 'baseline', answered: ['fixture', 'finish'].includes(c.demolition?.restoreBaseline), node: (
        <Row label="원래대로는 어디까지예요?">
          <Btn active={c.demolition?.restoreBaseline === 'fixture'} onClick={() => tap('restoreBaseline', { demolition: { ...(c.demolition || {}), restoreBaseline: 'fixture' } })}>설비 자리까지</Btn>
          <Btn active={c.demolition?.restoreBaseline === 'finish'} onClick={() => tap('restoreBaseline', { demolition: { ...(c.demolition || {}), restoreBaseline: 'finish' } })}>벽·천장·바닥 마감까지</Btn>
          <Btn active={c.demolition?.restoreBaseline === 'unknown'} onClick={() => tap('restoreBaseline', { demolition: { ...(c.demolition || {}), restoreBaseline: 'unknown' } }, 'unknown')}>아직 몰라요</Btn>
        </Row>) });
    }
  }
  if (wallpaperReal) {
    rows.push({ id: 'wallpaperBase', answered: c.wallpaper?.baseTierAnswered === true, node: (
      <Row label="도배 바탕은 어떤 상태예요?">
        <Btn active={c.wallpaper?.baseTierAnswered && ['basic', ''].includes(c.wallpaper?.baseTier || '')} onClick={() => act('wallpaperBase', 'wpTier:basic')}>기본 바탕</Btn>
        <Btn active={c.wallpaper?.baseTier === 'mid'} onClick={() => act('wallpaperBase', 'wpTier:mid')}>띄움·부직포</Btn>
        <Btn active={c.wallpaper?.baseTier === 'full'} onClick={() => act('wallpaperBase', 'wpTier:full')}>풀공정 초배</Btn>
        <Btn active={c.wallpaper?.baseTier === 'unknown'} onClick={() => act('wallpaperBase', 'wpTier:unknown', 'unknown')}>아직 몰라요</Btn>
      </Row>) });
    // 방 개수·천장 (규모 축, 정확도 착수 2탄) — 답사에서만 묻고 최종만
    // 막는다. 금액은 아직 평수 기준이라 답해도 지금 금액은 안 바뀐다.
    const roomsKnown = wallpaperRoomsKnown(c);
    rows.push({ id: 'wallpaperRooms', answered: roomsKnown > 0, node: (
      <Row label="도배할 방이 몇 개예요? (거실 빼고 방만)">
        {[1, 2, 3, 4].map((r) => (
          <Btn key={r} active={roomsKnown === r} onClick={() => act('wallpaperRooms', `wpRooms:${r}`)}>{r === 4 ? '4개 이상' : `방 ${r}개`}</Btn>
        ))}
        <Btn active={c.wallpaper?.roomsUnknown === true} onClick={() => act('wallpaperRooms', 'wpRooms:unknown', 'unknown')}>아직 몰라요</Btn>
      </Row>) });
    const ceilingKnown = wallpaperCeilingKnown(c);
    rows.push({ id: 'wallpaperCeiling', answered: !!ceilingKnown, node: (
      <Row label="천장도 도배해요?">
        <Btn active={ceilingKnown === 'included'} onClick={() => act('wallpaperCeiling', 'wpCeiling:included')}>천장까지 해요</Btn>
        <Btn active={ceilingKnown === 'excluded'} onClick={() => act('wallpaperCeiling', 'wpCeiling:excluded')}>천장은 안 해요</Btn>
        <Btn active={c.wallpaper?.ceilingUnknown === true} onClick={() => act('wallpaperCeiling', 'wpCeiling:unknown', 'unknown')}>아직 몰라요</Btn>
      </Row>) });
  }
  if (wallpaperExtrasApplicable(c, trade)) {
    rows.push(extrasRow('wallpaperExtras', 'wallpaper', 'wpExtras', WALLPAPER_EXTRA_LABEL,
      '몰딩·걸레받이·보양도 해요? (하는 것만 눌러 주세요)', finishIdentifyShadow(c, calc, ratesOf(c), trade).wallpaper));
  }
  if (floorReal) {
    rows.push({ id: 'floorBase', answered: c.survey?.floorBaseAnswered === true, node: (
      <Row label="장판·마루 바닥은 어때요?">
        <Btn active={c.survey?.floorBase === 'ok'} onClick={() => tap('floorBase', { survey: { ...(c.survey || {}), floorBase: 'ok', floorBaseAnswered: true } })}>바탕 괜찮아요</Btn>
        <Btn active={c.survey?.floorBase === 'leveling'} onClick={() => tap('floorBase', { survey: { ...(c.survey || {}), floorBase: 'leveling', floorBaseAnswered: true } })}>수평 보수 필요</Btn>
        <Btn active={c.survey?.floorBase === 'unknown'} onClick={() => tap('floorBase', { survey: { ...(c.survey || {}), floorBase: 'unknown', floorBaseAnswered: false } }, 'unknown')}>아직 몰라요</Btn>
      </Row>) });
  }
  if (has('bathroom')) {
    rows.push({ id: 'bathroomMethod', answered: c.bathroom?.methodAnswered === true, node: (
      <Row label="욕실은 어떻게 해요?">
        <Btn active={c.bathroom?.methodAnswered && c.bathroom?.method === 'full' && !c.bathroom?.mode} onClick={() => act('bathroomMethod', 'bathMethod:full')}>올수리</Btn>
        <Btn active={c.bathroom?.method === 'overlay'} onClick={() => act('bathroomMethod', 'bathMethod:overlay')}>덧방</Btn>
        <Btn active={c.bathroom?.mode === 'tileOnly'} onClick={() => act('bathroomMethod', 'bathMethod:tileOnly')}>타일만</Btn>
        <Btn active={c.bathroom?.mode === 'fixtureOnly'} onClick={() => act('bathroomMethod', 'bathMethod:fixtureOnly')}>도기만</Btn>
        <Btn active={c.bathroom?.mode === 'singleFixture' && c.bathroom?.fixture === 'toilet'} onClick={() => act('bathroomMethod', 'bathMethod:toiletOnly')}>변기만</Btn>
        <Btn active={c.bathroom?.mode === 'singleFixture' && c.bathroom?.fixture === 'basin'} onClick={() => act('bathroomMethod', 'bathMethod:basinOnly')}>세면대만</Btn>
        <Btn active={c.bathroom?.method === 'unknown'} onClick={() => act('bathroomMethod', 'bathMethod:unknown', 'unknown')}>아직 몰라요</Btn>
      </Row>) });
    // 라운드74: 포함 범위도 답사에서 확정할 수 있어야 한다 — 2단계로 되돌아가야
    // 하면 현장에서 식별이 끝나지 않는다. 토글 후 '이대로 맞아요'로 확정한다.
    if (c.bathroom?.methodAnswered === true) {
      const includeField = { demolition: 'includeDemolition', waterproof: 'includeWaterproof', waste: 'includeWaste' };
      rows.push({ id: 'bathroomInclude', answered: c.bathroom?.includeAnswered === true, node: (
        <Row label="욕실 금액에 어디까지 들어가요?">
          {applicableBathroomIncludes(c).map((key) => {
            const included = c.bathroom?.[includeField[key]] !== false;
            return (
              <Btn key={key} active={included} onClick={() => act('bathroomInclude', `bathInclude:${key}`)}>
                {bathroomIncludeLabel(c, key)} {included ? '포함 중 — 제외하려면' : '제외 중 — 포함하려면'}
              </Btn>
            );
          })}
          <Btn active={c.bathroom?.includeAnswered === true} onClick={() => act('bathroomInclude', 'bathInclude:confirm')}>이대로 맞아요</Btn>
        </Row>) });
    }
  }
  // 욕실 칸수 (규모 축, 정확도 착수 2탄) — 면적보다 먼저인 규모 변수.
  // 답사 단계 배치, 최종 게이트만 막는다. 금액은 아직 규모·원문 칸수
  // 기준이라 답과 다르면 그 사실을 표시만 한다(가격 반영은 섀도 보고 후).
  if (has('bathroom') && effectiveBathroomMode(c) !== 'singleFixture') {
    const kansKnown = bathroomKansKnown(c);
    const kansPriced = bathroomKansPriced(c);
    rows.push({ id: 'bathroomKans', answered: kansKnown > 0, node: (
      <div>
        <p className="mb-1.5 text-base font-medium text-ink">
          욕실이 몇 칸이에요?
          {kansKnown > 0 && kansKnown !== kansPriced
            ? ` 지금 금액은 ${kansPriced}칸 기준이에요 — 칸수가 다르면 규모(칸)도 맞춰 주세요` : ''}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {[1, 2, 3].map((k) => (
            <Btn key={k} active={kansKnown === k} onClick={() => act('bathroomKans', `bathKans:${k}`)}>{k === 3 ? '3칸 이상' : `${k}칸`}</Btn>
          ))}
          <Btn active={c.bathroom?.kansUnknown === true} onClick={() => act('bathroomKans', 'bathKans:unknown', 'unknown')}>아직 몰라요</Btn>
        </div>
      </div>) });
  }
  if (bathroomExtrasApplicable(c, trade)) {
    rows.push(extrasRow('bathroomExtras', 'bathroom', 'bathExtras', BATHROOM_EXTRA_LABEL,
      '젠다이·샤워부스·욕조도 해요? (하는 것만 눌러 주세요)', finishIdentifyShadow(c, calc, ratesOf(c), trade).bathroom));
  }
  // 욕실 면적 (정확도 4단계) — 선택 입력, 필수 확인이 아니다. 줄자로
  // 가로×세로를 재면 그 면적으로, 대충이면 크기 버튼으로. 모름도 처리 완료로
  // 접는다(현행 칸당 금액 유지, 최종 견적을 막지 않음).
  if (has('bathroom') && !['fixtureOnly', 'singleFixture'].includes(effectiveBathroomMode(c))) {
    const areaKnown = c.bathroom?.areaAnswered === true && Number(c.bathroom?.areaSqm) > 0;
    rows.push({ id: 'bathroomArea', answered: areaKnown || c.bathroom?.areaUnknown === true, node: (
      <div>
        <p className="mb-1.5 text-base font-medium text-ink">
          욕실 한 칸 크기는요? (선택 — 안 재도 지금 금액 그대로예요)
          {areaKnown ? ` 지금은 한 칸 약 ${c.bathroom.areaSqm}㎡로 계산 중이에요` : ''}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {[[3.6, '작아요 (약 3.6㎡)'], [4.5, '보통이에요 (약 4.5㎡)'], [6, '커요 (약 6㎡)']].map(([sqm, label]) => (
            <Btn key={sqm} active={areaKnown && Number(c.bathroom?.areaSqm) === sqm}
              onClick={() => act('bathroomArea', `bathArea:${sqm}`)}>{label}</Btn>
          ))}
          <Btn active={c.bathroom?.areaUnknown === true} onClick={() => act('bathroomArea', 'bathArea:unknown', 'unknown')}>아직 몰라요</Btn>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-semibold text-ink-2">줄자로 재면</span>
          <input type="number" inputMode="decimal" min="0.5" max="8" step="0.1" aria-label="욕실 가로 m"
            className="min-h-12 w-20 rounded-xl px-2 text-base font-bold ring-1 ring-slate-200"
            value={bathW} placeholder="가로 m" onChange={(e) => setBathW(e.target.value)} />
          <span className="text-sm font-semibold text-ink-2">×</span>
          <input type="number" inputMode="decimal" min="0.5" max="8" step="0.1" aria-label="욕실 세로 m"
            className="min-h-12 w-20 rounded-xl px-2 text-base font-bold ring-1 ring-slate-200"
            value={bathD} placeholder="세로 m" onChange={(e) => setBathD(e.target.value)} />
          <SmallButton onClick={() => {
            const action = `bathAreaDims:${Number(bathW)}x${Number(bathD)}`;
            if (Object.keys(constructionPatch(c, action)).length) act('bathroomArea', action);
            else showToast?.('가로·세로를 m로 넣어 주세요 (예: 1.8 × 2.5)');
          }}>이 크기로 계산</SmallButton>
        </div>
      </div>) });
  }
  if (has('kitchen') && !kitchenDemoOnly(c)) {
    const len = Number(c.kitchen?.lengthM) || 0;
    rows.push({ id: 'kitchenLength', answered: c.kitchen?.lengthAnswered === true && len > 0, node: (
      <Row label="싱크대 길이는 몇 m예요? (줄자로 재 보세요)">
        {[2.4, 3.2, 3.6, 4.2].map((m) => (
          <Btn key={m} active={len === m && c.kitchen?.lengthAnswered} onClick={() => {
            const patch = constructionPatch(c, `kitchenLength:${m}`);
            tap('kitchenLength', trade === 'kitchen' ? { ...patch, sizeValue: String(m), sizeUnit: 'm', sizeEstimated: false, sizeUnknown: false } : patch, 'answered', `kitchenLength:${m}`);
          }}>{m}m쯤</Btn>
        ))}
        <Btn active={c.kitchen?.lengthUnknown === true} onClick={() => act('kitchenLength', 'kitchenLength:unknown', 'unknown')}>아직 몰라요</Btn>
      </Row>) });
    // 주방 형태 (규모 축, 정확도 착수 2탄) — 길이와 함께 구성을 기록한다.
    if (kitchenShapeApplicable(c, trade)) {
      const shapeKnown = kitchenShapeKnown(c);
      rows.push({ id: 'kitchenShape', answered: !!shapeKnown, node: (
        <Row label="싱크대 모양은요?">
          {Object.entries(KITCHEN_SHAPE_LABEL).map(([shape, label]) => (
            <Btn key={shape} active={shapeKnown === shape} onClick={() => act('kitchenShape', `kitchenShape:${shape}`)}>{label}</Btn>
          ))}
          <Btn active={c.kitchen?.shapeUnknown === true} onClick={() => act('kitchenShape', 'kitchenShape:unknown', 'unknown')}>아직 몰라요</Btn>
        </Row>) });
    }
    if (kitchenExtrasApplicable(c, trade)) {
      rows.push(extrasRow('kitchenExtras', 'kitchen', 'kitchenExtras', KITCHEN_EXTRA_LABEL,
        '후드·싱크볼·벽타일·상판도 해요? (하는 것만 눌러 주세요)', finishIdentifyShadow(c, calc, ratesOf(c), trade).kitchen));
    }
  }
  // 자재 등급 (정확도 착수 5탄) — 시공 공종이 있을 때만 답사에서 묻는다.
  if (materialGradeApplicable(c, trade)) {
    const gradeKnown = materialGradeKnown(c);
    const gradeShadow = finishIdentifyShadow(c, calc, ratesOf(c), trade).grade;
    rows.push({ id: 'materialGrade', answered: !!gradeKnown, node: (
      <div>
        <p className="mb-1.5 text-base font-medium text-ink">
          자재는 어느 등급으로 해요?
          {gradeKnown && gradeShadow.diffMan
            ? ` 답대로면 약 ${Math.abs(gradeShadow.diffMan)}만원 ${gradeShadow.diffMan > 0 ? '더' : '덜'} 들어요 — 금액에는 아직 안 넣었어요` : ''}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(MATERIAL_GRADE_LABEL).map(([grade, label]) => (
            <Btn key={grade} active={gradeKnown === grade} onClick={() => act('materialGrade', `materialGrade:${grade}`)}>{label}</Btn>
          ))}
          <Btn active={c.survey?.materialGradeUnknown === true} onClick={() => act('materialGrade', 'materialGrade:unknown', 'unknown')}>아직 몰라요</Btn>
        </div>
      </div>) });
  }
  if (sharedDemolitionApplicable(c, trade)) {
    rows.push({ id: 'sharedDemolition', answered: ['included', 'separate'].includes(c.bathroom?.sharedDemolition), node: (
      <Row label="욕실 철거는 전체 철거에 들어가요?">
        <Btn active={c.bathroom?.sharedDemolition === 'included'} onClick={() => act('sharedDemolition', 'sharedDemolition:included')}>전체에 포함</Btn>
        <Btn active={c.bathroom?.sharedDemolition === 'separate'} onClick={() => act('sharedDemolition', 'sharedDemolition:separate')}>따로 계산</Btn>
      </Row>) });
  }
  if (sharedKitchenDemolitionApplicable(c, trade)) {
    rows.push({ id: 'sharedKitchen', answered: ['included', 'separate'].includes(c.kitchen?.sharedDemolition), node: (
      <Row label="싱크대 철거는 전체 철거에 들어가요?">
        <Btn active={c.kitchen?.sharedDemolition === 'included'} onClick={() => act('sharedKitchenDemolition', 'sharedKitchenDemolition:included')}>전체에 포함</Btn>
        <Btn active={c.kitchen?.sharedDemolition === 'separate'} onClick={() => act('sharedKitchenDemolition', 'sharedKitchenDemolition:separate')}>따로 계산</Btn>
      </Row>) });
  }
  if (has('demolition')) {
    rows.push({ id: 'lifting', answered: ['yes', 'no'].includes(c.lifting?.elevator) || Number(c.lifting?.floor) > 0, node: (
      <Row label="엘리베이터가 있어요? (운반 조건)">
        <Btn active={c.lifting?.elevator === 'yes'} onClick={() => tap('lifting', { lifting: { ...(c.lifting || {}), elevator: 'yes' } })}>엘베 있어요</Btn>
        <Btn active={c.lifting?.elevator === 'no'} onClick={() => tap('lifting', { lifting: { ...(c.lifting || {}), elevator: 'no' } })}>엘베 없어요</Btn>
        <Btn active={c.lifting?.elevator === 'unknown'} onClick={() => tap('lifting', { lifting: { ...(c.lifting || {}), elevator: 'unknown' } }, 'unknown')}>아직 몰라요</Btn>
      </Row>) });
  }
  if (SITE_CONDITION_TRADES.includes(trade) || scopes.some((x) => SITE_CONDITION_TRADES.includes(x) || String(x).startsWith('x:'))) {
    rows.push({ id: 'siteCondition', answered: c.survey?.siteConditionAnswered === true, node: (
      <Row label="현장 조건(층수·작업 공간·설비 위치)을 봤어요?">
        <Btn active={c.survey?.siteConditionAnswered === true} onClick={() => tap('siteCondition', { survey: { ...(c.survey || {}), siteConditionAnswered: true, siteConditionUnknown: false } })}>눈으로 확인했어요</Btn>
        <Btn active={c.survey?.siteConditionUnknown === true} onClick={() => tap('siteCondition', { survey: { ...(c.survey || {}), siteConditionAnswered: false, siteConditionUnknown: true } }, 'unknown')}>아직 몰라요</Btn>
      </Row>) });
  }
  const ordered = [...rows].sort((a, b) => Number(a.answered) - Number(b.answered));
  const doneCount = rows.filter((r) => r.answered).length;
  return (
    <SectionCard id="survey-identify" title="현장 식별 — 여기서 확정해요" subtitle={calc.estimateStage?.note}>
      <div className="space-y-4">
        <p className="rounded-xl bg-slate-50 px-3 py-2 text-base font-semibold leading-7 text-ink-2">
          {calc.estimateStage?.label} · 지금 금액 {Math.round(calc.clientPrice).toLocaleString('ko-KR')}만원
          {' · '}하한 {calc.floorPrice?.toLocaleString('ko-KR')}만원
          {calc.identifyComplete ? ` · 안전선 ${calc.safeFloor?.toLocaleString('ko-KR')}만원` : ` · 남은 확인: ${(calc.identifyMissing || []).join(', ') || '현장 확인'} · 안전선은 식별 끝나면 나와요`}
          {rows.length ? <span className="block">현장 확인 {doneCount}/{rows.length}개 끝났어요{doneCount < rows.length ? ' — 안 끝난 것부터 위에 있어요' : ''}</span> : null}
        </p>
        {lastTap ? (
          <button type="button" className="min-h-14 w-full rounded-2xl bg-white px-3 text-base font-medium text-ink ring-1 ring-slate-300"
            onClick={() => { update(lastTap); setLastTap(null); showToast?.('방금 누른 식별 답을 되돌렸습니다'); }}>
            ↩︎ 방금 누른 것 되돌리기
          </button>
        ) : null}
        {rows.length ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" aria-pressed={guessed} onClick={() => setGuessed((v) => !v)}
              className={`min-h-12 rounded-xl px-3 text-sm font-bold ${guessed ? 'bg-slate-900 text-white' : 'bg-white text-ink-2 ring-1 ring-slate-200'}`}>
              {guessed ? '✓ ' : ''}정확히는 몰라요 — 대충 골랐어요
            </button>
            <span className="text-xs font-medium leading-5 text-ink-3">켜고 답하면 추측으로 적어 둬요. 금액 계산은 그대로예요.</span>
          </div>
        ) : null}
        {ordered.map((r) => <div key={r.id}>{r.node}</div>)}
        <div>
          <p className="mb-1.5 text-base font-medium text-ink">현장에서 눈으로 확인할 것</p>
          <ul className="space-y-1 text-base leading-7 text-ink-2">
            {(calc.siteChecklist || []).map((x) => <li key={x}>· {x}</li>)}
          </ul>
        </div>
      </div>
    </SectionCard>
  );
}

// 답사 현장에서 '왜·뭘' 확인해야 하는지 — AI가 연결되어 있으면 이 현장에 맞춰 만든 4가지를 보여준다.
function SurveyGuideCard({ c, update, calc }) {
  const { aiOn, busy, guide, retry } = useSurveyGuide(c, calc, update);
  return (
    <Fold
      label="답사 때 꼭 볼 것"
      hint={
        guide.source === 'ai'
          ? 'AI가 이 현장에 맞춰 고른 확인 포인트 4가지입니다.'
          : '현장에서 이 4가지만 눈으로 보면, 나중에 돈이 새는 곳을 미리 막을 수 있습니다.'
      }
      badge={
        guide.source === 'ai' ? (
          <Pill tone="info">{busy ? 'AI 확인 중' : '🤖 AI 맞춤'}</Pill>
        ) : aiOn ? (
          <Pill tone="plain">{busy ? 'AI 확인 중' : '기본 가이드'}</Pill>
        ) : (
          <Pill tone="warn">확인 4가지</Pill>
        )
      }
    >
      <div className="space-y-2">
        {guide.rows.map((r, i) => (
          <div key={i} className="rounded-2xl bg-slate-50 p-3">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-900 text-xs font-bold text-white">
                {i + 1}
              </span>
              {r.check}
            </p>
            {r.why ? <p className="mt-1 text-xs font-semibold leading-5 text-rose-800">왜: {r.why}</p> : null}
            {r.how ? <p className="mt-0.5 text-xs font-medium leading-5 text-ink-2">이렇게: {r.how}</p> : null}
          </div>
        ))}
        {guide.comment ? (
          <p className="rounded-xl bg-brand-soft px-3 py-2 text-2xs font-semibold leading-4 text-brand-strong">🤖 {guide.comment}</p>
        ) : null}
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-2xs font-semibold leading-4 text-amber-900">
          확인한 내용은 위 <b>1. 답사 메모</b>에 한 줄로 적으면 최종 견적에 바로 반영됩니다. (예: “폐기물 두 차는 나올듯”, “벽에 물기 많아 방수 필요”)
        </p>
        {aiOn ? (
          <button type="button" onClick={retry} className="inline-flex min-h-12 shrink-0 items-center px-2 text-sm font-semibold text-brand-strong underline underline-offset-2">
            {guide.source === 'ai' ? 'AI로 이 현장 다시 뽑기' : 'AI로 이 현장에 맞춰 뽑기'}
          </button>
        ) : (
          <p className="text-2xs font-medium text-ink-3">설정에서 Gemini API 키를 연결하면 이 현장에 맞춰 AI가 다시 골라 줍니다.</p>
        )}
      </div>
    </Fold>
  );
}

// 기초·정지 현장에서 '이건 왜 없지?' 하는 실무 확인 — 돈이 아니라 사고를 막는 체크
const GROUND_CHECKS = [
  { id: 'gw_buried', label: '지하 매설 배관·전선 위치 확인', hint: '도면·탐지기 · 모르고 파면 복구비가 우리 몫' },
  { id: 'gw_access', label: '굴삭기 진입로 폭·상부 전선 높이', hint: '안 맞으면 소형 장비로 나눠 공사해야 합니다' },
  { id: 'gw_soil', label: '잔토(남는 흙) 반출처·계량증명서', hint: '허가업체 반출 · 처리 확인서 보관' },
  { id: 'gw_compact', label: '되메우기 30cm씩 나눠 다짐', hint: '한 번에 넣으면 나중에 꺼져 재시공입니다' },
];

function GroundworkBlock({ c, update }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <p className="text-sm font-semibold text-ink">기초·정지 현장 확인</p>
      <p className="mt-0.5 text-xs font-medium leading-4 text-ink-3">금액은 안 바뀌지만, 여기서 놓치면 나중에 배상으로 나갑니다.</p>
      <div className="mt-2 space-y-2">
        {GROUND_CHECKS.map((it) => (
          <CheckRow
            key={it.id}
            checked={!!c.survey?.[it.id]}
            onChange={(v) => update({ survey: { ...(c.survey || {}), [it.id]: v } })}
            label={it.label}
            hint={it.hint}
          />
        ))}
      </div>
    </div>
  );
}

function LiftingBlock({ c, update, calc }) {
  const lift = c.lifting || {};
  const setLift = (patch) => update({ lifting: { ...lift, ...patch } });  return (
    <div className="space-y-3">
      <p className="text-base font-bold text-slate-800">자재·폐기물 운반 4가지</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="몇 층인가요?">
          <TextInput
            inputMode="numeric"
            value={lift.floor ?? ''}
            onChange={(e) => setLift({ floor: clampCountInput(e.target.value, 100) })}
            placeholder="예) 3"
            aria-label="층수"
          />
        </Field>
        <Field label="엘리베이터">
          <Select value={lift.elevator || 'unknown'} onChange={(e) => setLift({ elevator: e.target.value })} aria-label="엘리베이터">
            <option value="unknown">모름</option>
            <option value="yes">있음</option>
            <option value="no">없음</option>
          </Select>
        </Field>
        <Field label="사다리차 세울 수 있나요?">
          <Select value={lift.ladderAllowed || 'unknown'} onChange={(e) => setLift({ ladderAllowed: e.target.value })} aria-label="사다리차">
            <option value="unknown">모름</option>
            <option value="yes">가능</option>
            <option value="no">불가</option>
          </Select>
        </Field>
        <Field label="현관까지 거리(m)">
          <TextInput
            inputMode="numeric"
            value={lift.carryDistance ?? ''}
            onChange={(e) => setLift({ carryDistance: clampCountInput(e.target.value, 1000) })}
            placeholder="예) 20"
            aria-label="운반 거리"
          />
        </Field>
      </div>

      {calc.lifting.options.length ? (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <p className="mb-2 text-base font-bold text-slate-700">운반 방법 고르기</p>
          <div className="space-y-2">
            {calc.lifting.options.map((o) => (
              <button
                key={o.id}
                type="button"
                aria-pressed={(lift.mode || calc.lifting.chosen?.id) === o.id}
                onClick={() => setLift({ mode: o.id })}
                className={cx(
                  'flex min-h-12 w-full items-center justify-between rounded-xl border px-3 text-left text-base',
                  (lift.mode || calc.lifting.chosen?.id) === o.id
                    ? 'border-slate-900 bg-white font-bold text-slate-900'
                    : 'border-slate-200 bg-white font-semibold text-slate-600'
                )}
              >
                <span>{o.label}</span>
                <span className="tabular-nums">{o.cost}만원</span>
              </button>
            ))}
            <button
              type="button"
              aria-pressed={lift.mode === 'none'}
              onClick={() => setLift({ mode: 'none' })}
              className={cx(
                'flex min-h-12 w-full items-center justify-between rounded-xl border px-3 text-left text-base',
                lift.mode === 'none' ? 'border-slate-900 bg-white font-bold text-slate-900' : 'border-slate-200 bg-white font-semibold text-slate-600'
              )}
            >
              <span>양중 없음 (손님이 1층에서 직접 하차)</span>
              <span className="tabular-nums">0만원</span>
            </button>
          </div>
          {calc.lifting.chosen?.id === 'carry' ? (
            <div className="mt-2 rounded-xl bg-white p-2.5 ring-1 ring-slate-200">
              <p className="text-2xs font-semibold text-ink-2">인력 반출 직접 계산 (인부 × 일당 · 폐기물 차량은 별도 항목)</p>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <Field label="인부 수">
                  <div className="flex items-center gap-1">
                    <button type="button" aria-label="인부 수 줄이기" onClick={() => setLift({ carryPeople: Math.max(1, (parseInt(calc.lifting.carryPeople, 10) || 1) - 1) })} className="h-12 w-12 shrink-0 rounded-lg bg-slate-100 text-lg font-black">−</button>
                    <TextInput
                      className="h-12 min-h-12 min-w-0 flex-1 px-1 text-center"
                      inputMode="numeric"
                      value={lift.carryPeople ?? calc.lifting.carryPeople}
                      onChange={(e) => setLift({ carryPeople: clampCountInput(e.target.value, 50) })}
                      aria-label="인부 수"
                    />
                    <button type="button" aria-label="인부 수 늘리기" onClick={() => setLift({ carryPeople: Math.min(50, (parseInt(calc.lifting.carryPeople, 10) || 1) + 1) })} className="h-12 w-12 shrink-0 rounded-lg bg-slate-100 text-lg font-black">+</button>
                  </div>
                </Field>
                <Field label="금액 직접(만원)" className="col-span-2">
                  <TextInput
                    className="h-12 min-h-12 min-w-0 flex-1 px-1 text-center"
                    inputMode="decimal"
                    value={lift.carryAmount ?? ''}
                    onChange={(e) => setLift({ carryAmount: clampManInput(e.target.value, 1000) })}
                    placeholder={`${calc.lifting.chosen.cost}`}
                    aria-label="인력 반출 금액"
                  />
                </Field>
              </div>
              <p className="mt-1 text-xs font-medium text-ink-3">지금 계산: {calc.lifting.chosen.cost}만원 (일당 {ratesOf(c)?.labor?.helper || 19}만 기준)</p>
            </div>
          ) : null}

          {['ladder_half', 'ladder_day', 'ladder_small'].includes(calc.lifting.chosen?.id) ? (
            <div className="mt-2 rounded-xl bg-white p-2.5 ring-1 ring-slate-200">
              <p className="text-2xs font-semibold text-ink-2">
                사다리차 참고 범위 · 저층 단발 15~25만 / 반나절 25~40만 / 하루 45~65만
              </p>
              <div className="mt-1.5">
                <Field label="실제 부른 금액 (만원)">
                  <TextInput
                    inputMode="decimal"
                    value={lift[`ladder_${calc.lifting.chosen.id.replace('ladder_', '')}`] ?? ''}
                    onChange={(e) => setLift({ [`ladder_${calc.lifting.chosen.id.replace('ladder_', '')}`]: clampManInput(e.target.value, 1000) })}
                    placeholder={`${calc.lifting.chosen.cost}`}
                    aria-label="사다리차 실제 금액"
                  />
                </Field>
              </div>
            </div>
          ) : null}

          {calc.lifting.warnings.length ? (
            <div className="mt-2">
              {calc.lifting.warnings.map((w, i) => (
                <p key={i} className="mt-1 flex gap-1.5 text-sm font-bold text-amber-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {w}
                </p>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function ChangeQuick({ c, update, calc, showToast }) {
  // 답사 메모 초안은 현장별로 이 폰에 자동 보관 — 다른 탭 갔다 와도, 앱을 닫아도 안 날아간다 (라운드77)
  const memoKey = `hyunjang-survey-memo-${c.id}`;
  const [memo, setMemoState] = useState(() => {
    try { return localStorage.getItem(memoKey) || ''; } catch (e) { return ''; }
  });
  const setMemo = (v) => {
    setMemoState(v);
    try {
      if (v) localStorage.setItem(memoKey, v);
      else localStorage.removeItem(memoKey);
    } catch (e) { /* 보관 실패가 입력을 막으면 안 된다 */ }
  };
  const [amount, setAmount] = useState('');
  const [type, setType] = useState('increase');
  const [days, setDays] = useState('0');
  const [photo, setPhoto] = useState(false);
  const [reading, setReading] = useState(false);
  const [deletedPhoto, setDeletedPhoto] = useState(null);
  const logs = Array.isArray(c.changeLogs) ? c.changeLogs : [];
  const stack = Array.isArray(c.undoStack) ? c.undoStack : [];
  const sign = type === 'decrease' ? -1 : 1;
  const amountNum = Number(amount) || 0;
  const before = Math.round(calc.clientPrice);
  const adjList = parseAdjustments(memo);
  const adj = adjList[0] || null;
  const drafts = useMemo(() => surveyDrafts(memo, c, calc), [memo, c, calc]);
  const manualReady = !!memo.trim() && amountNum > 0;
  const hasPhotos = !!(c.photos && c.photos.length);
  // 글이 한 글자라도 있거나 사진이 1장이라도 붙었으면 절대 비활성화하지 않는다.
  const canApply = memo.trim().length > 0 || hasPhotos;

  const snapshot = () => ({
    changeLogs: c.changeLogs || [],
    survey: c.survey || {},
    waste: c.waste || {},
    tileRemain: c.tileRemain || false,
  });
  const pushUndo = (patch) => update({ ...patch, undoStack: [...stack.slice(-9), snapshot()] });

  const matchLog = (log, a) => {
    const text = `${log.item || ''} ${log.reason || ''}`;
    if (a?.label && text.includes(a.label)) return true;
    const proc = PROCESS_KEYWORDS.find((p) => p.id === a?.processId);
    return !!proc && proc.words.some((w) => text.includes(w));
  };

  // 한 번에 여러 개 빼기 — "사다리차 취소, 보양 제외"처럼 두 줄을 한 번에 처리한다.
  const cancelItem = () => {
    let nextLogs = [...logs];
    const surveyPatch = { ...(c.survey || {}) };
    let wastePatch = c.waste ? { ...c.waste } : null;
    const removed = [];
    for (const a of adjList) {
      const target = [...nextLogs].reverse().find((l) => matchLog(l, a));
      if (target) {
        nextLogs = nextLogs.filter((l) => l.id !== target.id);
        removed.push(`‘${target.item}’ ${target.amount}만원`);
        continue;
      }
      const surveyId = PROCESS_TO_SURVEY[a.processId];
      if (surveyId && surveyPatch[surveyId]) {
        surveyPatch[surveyId] = false;
        removed.push(`‘${a.label}’ 비용`);
        continue;
      }
      if (a.processId === 'waste' && wastePatch?.applyActual) {
        wastePatch = { ...wastePatch, applyActual: false };
        removed.push('폐기물 실비 반영');
      }
    }
    if (!removed.length) {
      showToast('뺄 항목을 찾지 못했습니다. 아래 변동 내역에서 직접 빼주세요');
      return;
    }
    pushUndo({ changeLogs: nextLogs, survey: surveyPatch, ...(wastePatch ? { waste: wastePatch } : {}) });
    showToast(`${josa(removed.join(' · '), '을/를')} 견적에서 뺐습니다`);
    setMemo('');
  };

  const runApply = (text, provided) => {
    if (manualReady) {
      // '값만 깎기·네고'는 원가가 그대로다 — 범위가 바뀐 답사 변동과 구분해 적는다
      const priceOnly = /깎|깍|네고|할인|에누리|맞춰|맞춤/.test(memo);
      const log = {
        id: `chg-${Date.now()}`,
        item: memo.trim(),
        reason: memo.trim(),
        amount: amountNum,
        type,
        costFree: priceOnly,
        days: Number(days) || 0,
        photo,
        agreed: false,
        at: kstToday(),
        before,
        after: Math.max(0, before + sign * amountNum),
        source: 'quick',
      };
      pushUndo({ changeLogs: [...logs, log] });
      setMemo('');
      setAmount('');
      setDays('0');
      setPhoto(false);
      showToast(`최종 견적을 ${Math.max(0, before + sign * amountNum).toLocaleString('ko-KR')}만원으로 바꿨습니다`);
      return;
    }
    const found = provided && provided.length ? provided : surveyDrafts(text, c, calc);
    if (!found.length) {
      update({ notes: `${c.notes || ''} ${text}`.trim() });
      setMemo('');
      showToast('답사 메모로 저장했습니다 — “폐기물 1톤”, “누수”, “타일 남김”처럼 쓰면 금액이 자동 반영됩니다');
      return;
    }
    let running = before;
    const newLogs = found.map((a, idx) => {
      const signed = a.type === 'decrease' ? -a.amount : a.amount;
      const log = {
        id: `${a.id || 'auto'}-${idx}-${Date.now()}`,
        item: a.item,
        reason: a.reason || a.item,
        amount: a.amount,
        type: a.type,
        days: a.days || 0,
        photo: hasPhotos,
        agreed: false,
        at: kstToday(),
        before: running,
        after: running + signed,
        source: provided ? 'gemini' : 'survey-auto',
      };
      running += signed;
      return log;
    });
    pushUndo({ changeLogs: [...logs, ...newLogs] });
    setMemo('');
    showToast(`답사 ${newLogs.length}건 반영 — 최종 ${running.toLocaleString('ko-KR')}만원`);
  };

  const submit = async () => {
    if (adj?.cancel) {
      cancelItem();
      return;
    }
    let text = memo.trim();
    if (!text && hasPhotos) {
      setReading(true);
      try {
        const res = await ocrAnalyzeWithTimeout(
          c.photos.map((p) => p.dataUrl).filter(Boolean),
          () => setReading(true)
        );
        if (res.isScenePhoto) {
          showToast('글자 없는 현장 사진입니다 — 답사에서 달라진 점을 한 줄 적어주세요');
          setReading(false);
          return;
        }
        text = res.text || '';
        setMemo(text);
      } catch (e) {
        showToast(/[가-힣]/.test(String(e?.message || '')) ? e.message : '사진 글자를 읽지 못했습니다. 직접 적어주세요');
        setReading(false);
        return;
      } finally {
        setReading(false);
      }
    }
    if (!text) {
      showToast('답사에서 달라진 점을 한 줄만 적어주세요');
      return;
    }
    // 키가 있으면 AI가 사진까지 보고 변동 항목을 정밀하게 뽑는다. 실패하면 로컬 규칙으로.
    if (getGeminiKey() && !manualReady) {
      setReading(true);
      try {
        const ai = await analyzeSurveyWithGemini({
          memo: text,
          photos: c.photos || [],
          context: `${c.title || ''} / ${calc.targetSummary || ''} / 최종 ${Math.round(calc.clientPrice)}만`,
        });
        if (ai.ok && ai.data.items.length) {
          if (ai.data.signal) update({ aiSurveySignal: ai.data.signal });
          runApply(text, ai.data.items);
          return;
        }
        if (!ai.ok) showToast(ai.hint ? `AI 분석 실패 — ${ai.hint} (일단 로컬 규칙으로 계산했어요)` : 'AI 연결 실패 — 로컬 규칙으로 계산했습니다');
      } finally {
        setReading(false);
      }
    }
    runApply(text);
  };

  const undo = () => {
    if (!stack.length) return;
    const last = stack[stack.length - 1];
    update({
      changeLogs: last.changeLogs,
      survey: last.survey,
      waste: last.waste,
      tileRemain: last.tileRemain || false,
      undoStack: stack.slice(0, -1),
    });
    showToast('직전 상태로 되돌렸습니다');
  };

  const removeLog = (id) => {
    pushUndo({ changeLogs: logs.filter((l) => l.id !== id) });
    showToast('항목을 뺐습니다. 되돌리기로 복구할 수 있습니다');
  };

  return (
    <SectionCard
      id="survey-memo"
      num="1"
      title="답사 메모·사진"
      subtitle={`글·사진만 넣으면 항목·금액·일정을 앱이 잡습니다. 예) ${
        hasScope(c, 'demolition') || calc.trade === 'waste'
          ? '“폐기물 두 차는 나올듯”, “집게차 하루 더 필요”'
          : hasScope(c, 'bathroom')
          ? '“아래집 누수 흔적 있음”, “배관도 갈아야 할듯”'
          : '“자재 입고 하루 늦어짐”, “작업 범위 한 곳 추가”'
      }`}
      status={<Pill tone={calc.adjustmentTotal === 0 ? 'plain' : calc.adjustmentTotal > 0 ? 'warn' : 'ok'}>답사 변동 {calc.adjustmentTotal > 0 ? '+' : ''}{calc.adjustmentTotal}만</Pill>}
    >
      <div className="space-y-2.5">
        <TextArea
          rows={2}
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          placeholder={`예) ${
            hasScope(c, 'demolition') || calc.trade === 'waste'
              ? '폐기물 두 차는 나올듯 / 집게차 하루 더 필요'
              : hasScope(c, 'bathroom')
              ? '아래집 누수 흔적 있음 / 배관도 갈아야 할듯'
              : '자재 입고 하루 늦어짐 / 작업 범위 한 곳 추가'
          }`}
          aria-label="현장 변동 내용"
        />

        {memo.trim() ? (
          <p className="text-sm font-medium leading-6 text-ink-3">적은 내용은 이 폰에 자동 보관 중이에요 — 다른 화면 갔다 와도 그대로 있어요.</p>
        ) : null}
        <div>
          <p className="mb-1.5 text-base font-medium text-ink">현장에서 더 할 일 — 큰 버튼만 누르세요</p>
          <div className="grid grid-cols-2 gap-2">
            {SURVEY_QUICK_EXTRAS.map((preset) => {
              const already = (c.extraLines || []).some((x) => x && x.agreed !== true && x.name === preset.name);
              return (
                <button key={preset.id} type="button" aria-pressed={already}
                  className={`min-h-14 rounded-2xl px-3 py-3 text-base font-medium leading-6 ${already ? 'bg-slate-900 text-white' : 'bg-slate-100 text-ink'}`}
                  onClick={() => {
                    if (already) {
                      // 잘못 눌렀으면 다시 눌러 지운다 (합의 전 줄만 — 합의된 돈은 여기서 못 지움)
                      update({ extraLines: (c.extraLines || []).filter((x) => !(x && x.agreed !== true && x.name === preset.name)) });
                      showToast(`'${preset.name}' 지웠습니다`);
                      return;
                    }
                    const { lines, added } = addQuickExtra(c.extraLines, preset);
                    if (!added) { showToast('이미 적어 둔 항목입니다 — 금액은 4단계에서 정하세요'); return; }
                    update({ extraLines: lines });
                    showToast(`'${preset.name}' 적었습니다 — 금액은 아직 안 들어갔어요. 4단계에서 금액 넣어 합의하세요`);
                  }}>
                  {already ? '✓ ' : '+ '}{preset.name}
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-sm font-medium leading-6 text-ink-3">누른 것만 기록되고 금액은 아직 안 바뀝니다. 잘못 눌렀으면 다시 누르면 지워져요. 금액을 정해 합의해야 견적에 들어갑니다.</p>
        </div>

        <div className="flex gap-2">
          <label className="flex min-h-14 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white text-base font-medium text-ink-2 active:bg-slate-50">
            <Camera className="h-4 w-4" /> 현장 사진 붙이기 ({c.photos?.length || 0})
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              aria-label="현장 답사 사진"
              onChange={async (e) => {
                const room = 6 - (c.photos?.length || 0);
                if (room <= 0) {
                  showToast('사진은 6장까지입니다 — 아래에서 잘못 찍은 사진을 지우고 다시 붙이세요');
                  e.target.value = '';
                  return;
                }
                const files = Array.from(e.target.files || []).slice(0, room);
                const thumbs = usableThumbs(await Promise.all(files.map((f) => fileToThumb(f, THUMB_PHOTO))));
                if (thumbs.length) { const r = appendPhotos(c.photos, thumbs); update({ photos: r.photos }); setPhoto(true); if (r.dup) showToast(`이미 붙인 사진 ${r.dup}장은 빼고 붙였습니다`); }
                showToast(thumbs.length ? `${photoAttachToast(thumbs.length, files.length - thumbs.length)} — 글 없이 버튼만 눌러도 읽습니다` : photoAttachToast(0, files.length));
                e.target.value = '';
              }}
            />
          </label>
          {stack.length ? (
            <SmallButton variant="white" onClick={undo} className="shrink-0">
              ↩︎ 되돌리기
            </SmallButton>
          ) : null}
        </div>

        {(c.photos || []).length ? (
          <div>
            <p className="mb-1.5 text-base font-medium text-ink">붙인 사진 {(c.photos || []).length}장</p>
            <div className="grid grid-cols-3 gap-2">
              {(c.photos || []).map((photoItem, i) => (
                <div key={`${photoItem.name || 'photo'}-${i}`} className="overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200">
                  {photoItem.dataUrl ? (
                    <img src={photoItem.dataUrl} alt={photoItem.name || `현장 사진 ${i + 1}`} className="h-24 w-full object-cover" />
                  ) : (
                    <p className="flex h-24 items-center justify-center px-2 text-center text-sm font-semibold leading-5 text-ink-3">저장 공간 때문에 사진 본문은 비웠어요</p>
                  )}
                  <button type="button" aria-label={`사진 ${i + 1} 지우기`}
                    className="min-h-12 w-full bg-white text-base font-medium text-rose-700 active:bg-rose-50"
                    onClick={() => {
                      setDeletedPhoto({ photo: photoItem, index: i });
                      update({ photos: (c.photos || []).filter((_, j) => j !== i) });
                      showToast('사진을 지웠습니다 — 아래 되돌리기로 복구할 수 있어요');
                    }}>
                    지우기
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {deletedPhoto ? (
          <button type="button" className="min-h-14 w-full rounded-2xl bg-slate-900 px-3 text-base font-medium text-white"
            onClick={() => {
              if ((c.photos || []).length >= 6) { showToast('사진이 6장 가득 찼습니다 — 한 장 지우고 되돌리세요'); return; }
              const next = [...(c.photos || [])];
              next.splice(Math.min(deletedPhoto.index, next.length), 0, deletedPhoto.photo);
              update({ photos: next.slice(0, 6) });
              setDeletedPhoto(null);
              showToast('지운 사진을 되돌렸습니다');
            }}>
            ↩︎ 방금 지운 사진 되돌리기
          </button>
        ) : null}

        {adj?.cancel ? (
          <WarningBox
            tone="info"
            title={`‘${adjList.map((a) => a.label).filter(Boolean).join('·') || '해당 항목'}’ 빼기로 읽었습니다`}
          >
            금액을 넣지 않아도 됩니다. 아래 버튼을 누르면 견적에서 바로 빠집니다.
          </WarningBox>
        ) : drafts.length ? (
          <AlertCard tone="warn" title={`답사 내용에서 ${drafts.length}건을 자동 계산했습니다`}>
            {drafts.map((a, i) => (
              <p key={i} className="font-bold">
                · {a.item}{' '}
                <span className={a.type === 'decrease' ? 'text-emerald-700' : 'text-rose-700'}>
                  {a.type === 'decrease' ? '-' : '+'}
                  {a.amount}만
                </span>
                {a.days ? ` · 일정 +${a.days}일` : ''}
              </p>
            ))}
            <p className="mt-1 text-2xs">금액을 몰라도 됩니다. 아래 버튼 하나만 누르면 최종 견적과 손님 문서가 함께 바뀝니다.</p>
          </AlertCard>
        ) : memo.trim() ? (
          <p className="rounded-xl bg-slate-50 px-3 py-2 text-2xs font-medium leading-4 text-ink-3">
            이 문장은 아직 금액으로 바뀌지 않습니다. 버튼을 누르면 메모로 저장되고, “폐기물 1톤·두 차”, “누수”, “타일 남김”처럼 쓰면 자동 반영됩니다.
          </p>
        ) : null}

        <Details label="직접 금액 고치기 (금액을 이미 아는 경우만)">
          <div className="space-y-2">
            <Segmented
              options={[
                { value: 'increase', label: '+ 늘어남' },
                { value: 'decrease', label: '- 줄어듦' },
              ]}
              value={type}
              onChange={setType}
            />
            <div className="grid grid-cols-2 gap-2">
              <Field label="금액 (만원)">
                <TextInput
                  inputMode="numeric"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="예) 25"
                  aria-label="변동 금액"
                />
              </Field>
              <Field label="일정 (일)">
                <TextInput inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} aria-label="일정 영향" />
              </Field>
            </div>
            {manualReady ? (
              <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700">
                {before.toLocaleString('ko-KR')}만 →{' '}
                <span className={sign > 0 ? 'text-rose-700' : 'text-emerald-700'}>
                  {Math.max(0, before + sign * amountNum).toLocaleString('ko-KR')}만
                </span>{' '}
                ({sign > 0 ? '+' : '-'}
                {amountNum}만)
              </p>
            ) : null}
          </div>
        </Details>

        <BigButton className="w-full" disabled={reading} onClick={submit} data-can-apply={canApply ? 'yes' : 'no'}>
          {reading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Wand2 className="h-5 w-5" />}
          {adj?.cancel ? '빼기 적용' : reading ? '사진 읽는 중…' : '답사 내용으로 최종 견적 다시 내기'}
        </BigButton>
        <p className="text-center text-2xs font-medium text-ink-3">
          {canApply ? '누르면 최종 견적과 손님 문서가 함께 바뀝니다' : '답사 내용을 한 줄 적거나 사진을 붙이면 켜집니다'}
        </p>
      </div>

      {logs.length ? (
        <div className="mt-3 space-y-2">
          <p className="text-sm font-semibold text-ink">무엇이 왜 바뀌었나</p>
          {[...logs].reverse().map((l) => {
            const up = l.type !== 'decrease';
            return (
              <div key={l.id} className="rounded-xl bg-slate-50 px-3 py-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 flex-1 text-xs font-semibold leading-5 text-ink">
                    <span className={cx('mr-1', up ? 'text-rose-600' : 'text-emerald-700')}>{up ? '▲' : '▼'}</span>
                    {l.item || l.reason || '현장 변동'}
                  </p>
                  <span className={cx('num shrink-0 text-sm font-bold', up ? 'text-rose-600' : 'text-emerald-700')}>
                    {up ? '+' : '-'}
                    {l.amount}만
                  </span>
                  <button
                    type="button"
                    aria-label={`${l.item || '변동'} 빼기`}
                    onClick={() => removeLog(l.id)}
                    className="flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-lg bg-white text-rose-600 ring-1 ring-slate-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-0.5 text-xs font-medium leading-5 text-ink-3">
                  이유: {l.reason || l.item}
                  {l.days ? ` · 일정 +${l.days}일` : ''}
                </p>
              </div>
            );
          })}
          <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm font-bold text-brand-strong">
            가견적 {Math.round(calc.baseClientPrice).toLocaleString('ko-KR')}만 → 최종 견적{' '}
            {Math.round(calc.clientPrice).toLocaleString('ko-KR')}만 ({calc.adjustmentTotal > 0 ? '+' : ''}
            {calc.adjustmentTotal}만)
            {calc.adjustTotal ? (
              <span className="mt-0.5 block text-xs font-semibold text-brand-strong">
                원가도 {Math.round(calc.totalDirectCost - calc.adjustTotal).toLocaleString('ko-KR')}만 →{' '}
                {Math.round(calc.totalDirectCost).toLocaleString('ko-KR')}만으로 같이 바뀝니다
              </span>
            ) : null}
          </p>
        </div>
      ) : null}
    </SectionCard>
  );
}

function MissingLines({ c, update, calc }) {
  const pyung = toPyung(c.sizeValue, c.sizeUnit, 15);
  const lift = c.lifting || {};
  const trade = calc.trade;
  const isLabor = trade === 'labor';
  const isWaste = trade === 'waste';
  const noSiteCare = isLabor || isWaste;
  const hasElevator = lift.elevator === 'yes';
  const ladderOff = lift.ladderAllowed === 'no';

  // 금액은 2단계 부대비용 토글과 같은 출처(siteCostRows)에서 가져온다.
  // 화면마다 따로 계산하면 양중·청소 금액이 서로 어긋나 보인다.
  const siteAmounts = Object.fromEntries(siteCostRows(c).map((r) => [r.id, r.amount]));
  const rows = [];
  rows.push({ id: 'protectLevel', label: '보양(엘베·복도·현관)', detail: protectRateWarning((siteAmounts.protectLevel ?? 8) / Math.max(1, parseInt(c?.protectSpots, 10) || 1)) ? '공용부 파손은 우리 배상 · 보양 원가가 시장 역산보다 낮아요. 설정에서 우리 실제 값을 확인하세요' : '공용부 파손은 우리 배상', amount: siteAmounts.protectLevel ?? 8 });
  if (!noSiteCare) rows.push({ id: 'adminDeposit', label: '관리사무소 신고·동의서', detail: '신고 없이 착공하면 중단될 수 있음', amount: siteAmounts.adminDeposit ?? 8 });
  if (!noSiteCare) rows.push({ id: 'materialLift', label: '자재·폐기물 양중', detail: hasElevator ? '엘리베이터 사용료' : '엘베 없음 · 계단 양중', amount: siteAmounts.materialLift ?? 15 });
  if (!noSiteCare && !hasElevator && !ladderOff) rows.push({ id: 'ladderHalf', label: '사다리차 반나절', detail: '자재·폐기물 반출', amount: 35 });
  if (trade === 'demolition' || trade === 'waste' || hasScope({ trade, subScopes: c?.subScopes }, 'demolition')) {
    rows.push({
      id: 'wasteMixed',
      label: '혼합 폐기물 있음',
      detail: '종류별 분리 안 하면 처리비 3~6배',
      amount: Math.max(15, Math.round((calc.wasteTotal || 0) * 0.35)),
    });
  }
  if (!noSiteCare) {
    rows.push({
      id: 'afterCare',
      label: `마무리 청소 (${pyung}평 기준)`,
      detail: '검수에서 가장 많이 지적되는 항목',
      amount: siteAmounts.afterCare ?? Math.max(20, Math.round(pyung * 1.3)),
    });
  }
  if (!/공실|빈집/.test(`${c.notes || ''} ${c.rawInput || ''}`)) {
    rows.push({ id: 'residential', label: '거주 중 시공', detail: '가구 이동·먼지막이·매일 청소', amount: 12 });
  }

  // 자동 포함(현장 조건) + 사용자가 직접 켜고 끈 값을 합쳐서 보여준다 — 2단계 금액과 같은 기준
  const resolved = resolveSurvey(c);
  const autoFlags = autoIncidentals(c);
  const isOn = (row) => !!resolved[row.id];
  const isAuto = (row) => c.survey?.[row.id] === undefined && !!autoFlags[row.id];
  const amountOf = (row) => {
    const raw = c.surveyAmounts ? c.surveyAmounts[row.id] : undefined;
    if (raw === null || raw === undefined || raw === '') return row.amount;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : row.amount;
  };
  // 입력칸에 보이는 값 — 사용자가 다 지운 순간('')은 빈칸으로 둔다 (기본 금액이 되살아나지 않게)
  const amountText = (row) => {
    const raw = c.surveyAmounts ? c.surveyAmounts[row.id] : undefined;
    if (raw === null || raw === undefined) return row.amount;
    return raw;
  };
  const toggle = (row) => {
    const next = { ...(c.survey || {}), [row.id]: !isOn(row) };
    const patch = { survey: next };
    // 처음 켤 때는 지금 보이는 금액을 그대로 저장해 두고, 그 뒤로는 직접 고친 값을 쓴다.
    if (!isOn(row)) patch.surveyAmounts = { ...(c.surveyAmounts || {}), [row.id]: amountOf(row) };
    update(patch);
  };
  const setAmount = (row, value) =>
    update({ surveyAmounts: { ...(c.surveyAmounts || {}), [row.id]: value === '' ? '' : Number(value) } });

  const checkedRows = rows.filter(isOn);
  const total = checkedRows.reduce((sum, r) => sum + amountOf(r), 0);
  // 2단계 부대비용과 같은 4개 항목 소계 — 화면마다 다른 합계가 뜨지 않게 분리해 보여준다
  const site4Ids = ['protectLevel', 'adminDeposit', 'materialLift', 'afterCare'];
  const site4Rows = rows.filter((r) => site4Ids.includes(r.id));
  const site4On = site4Rows.filter(isOn);
  const site4Total = site4On.reduce((sum, r) => sum + amountOf(r), 0);
  const extraTotal = total - site4Total;

  return (
    <Fold
      label="답사에서 더 챙길 비용"
      hint="현장 조건에 맞는 항목은 자동으로 켜져 있습니다(마무리 청소는 기본 제외). 2단계 부대비용과 같은 금액으로 계산됩니다"
      badge={
        <Pill tone={checkedRows.length ? 'warn' : 'plain'}>
          부대비용 {site4On.length}/{site4Rows.length} · {site4Total.toLocaleString('ko-KR')}만{extraTotal > 0 ? ` + 답사 추가 ${extraTotal.toLocaleString('ko-KR')}만` : ''}
        </Pill>
      }
    >
      <div className="mt-2 space-y-1.5">
        {rows.map((r) => {
          const on = isOn(r);
          return (
            <div key={r.id} className={cx('rounded-xl px-3 py-2.5 transition', on ? 'bg-brand-soft' : 'bg-slate-50')}>
              <div className="flex items-center justify-between gap-2">
                <button type="button" onClick={() => toggle(r)} className="flex min-w-0 flex-1 items-start gap-2 text-left">
                  <span
                    className={cx(
                      'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2',
                      on ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white'
                    )}
                  >
                    {on ? <Check className="h-3.5 w-3.5" strokeWidth={3.5} /> : null}
                  </span>
                  <span className="min-w-0">
                    <span className={cx('block text-sm font-bold leading-5', on ? 'text-brand-strong' : 'text-ink-2')}>
                      {r.label}
                      {isAuto(r) ? (
                        <span className="ml-1 rounded bg-white px-1 py-0.5 text-xs font-medium text-ink-3 ring-1 ring-slate-200">자동</span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block text-xs leading-4 text-ink-3">{r.detail}</span>
                  </span>
                </button>
                {on ? (
                  <span className="flex shrink-0 items-center gap-1">
                    <input
                      className="field-input h-12 w-20 px-1 text-center text-base"
                      inputMode="numeric"
                      value={amountText(r)}
                      aria-label={`${r.label} 금액(만원)`}
                      onChange={(e) => setAmount(r, e.target.value)}
                    />
                    <span className="text-sm font-medium text-ink-3">만</span>
                  </span>
                ) : (
                  <span className="shrink-0 text-sm font-medium tabular-nums text-ink-3">+{r.amount}만</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {hasElevator ? (
        <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-medium leading-5 text-ink-3">
          엘리베이터가 있어 ‘자재 올리기·사다리차’는 목록에서 뺐습니다. 필요한 현장만 직접 추가하세요.
        </p>
      ) : null}
      {checkedRows.length ? (
        <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium leading-5 text-amber-900">
          지금 {checkedRows.length}개({total.toLocaleString('ko-KR')}만원)가 원가에 반영되어 있습니다. 금액을 고치면 바로 바뀝니다.
        </p>
      ) : (
        <p className="mt-2 text-xs font-medium leading-5 text-ink-3">아직 체크한 항목이 없습니다. 현장에서 확인한 것만 눌러주세요.</p>
      )}
    </Fold>
  );
}

function WasteBlock({ c, update, waste, showToast }) {
  const rates = ratesOf(c);
  const real = vehicleRealCost(c.waste, waste, rates);
  const setScope = (id, patch) =>
    update({ waste: { ...c.waste, scopes: { ...c.waste.scopes, [id]: { ...c.waste.scopes?.[id], ...patch } } } });

  return (
    <Details label={`폐기물 분리 계산 (${waste.totalTons}톤)`}>
      <div className="space-y-3">
        <p className="text-sm leading-6 text-slate-600">
          같은 무게라도 섞으면 처리비가 최대 6배가 됩니다. 철거 범위를 체크하면 얼마 차이나는지 계산합니다.
        </p>
        {WASTE_SCOPES.map((s) => {
          const row = c.waste?.scopes?.[s.id] || { on: false, area: s.defaultArea };
          return (
            <div key={s.id} className={cx('rounded-xl border p-2', row.on ? 'border-slate-300 bg-white' : 'border-slate-200 bg-slate-50')}>
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <CheckRow checked={!!row.on} onChange={(v) => setScope(s.id, { on: v })} label={s.label} />
                </div>
                {row.on ? (
                  <div className="flex shrink-0 items-center gap-1">
                    <input
                      className="field-input w-16 px-1 text-center"
                      inputMode="decimal"
                      value={row.area ?? ''}
                      onChange={(e) => setScope(s.id, { area: clampManInput(e.target.value, 3300) })}
                      aria-label={`${s.label} 면적`}
                    />
                    <span className="text-sm text-slate-500">㎡</span>
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}

        <div className="rounded-2xl bg-slate-100 p-3">
          <p className="text-base font-bold text-slate-800">예상 {waste.totalTons}톤</p>
          <div className="mt-2 space-y-1 text-base">
            <div className="flex justify-between">
              <span>나눠서 버리면</span>
              <span className="font-bold tabular-nums">{waste.separatedWon.toLocaleString('ko-KR')}원</span>
            </div>
            <div className="flex justify-between text-rose-700">
              <span>섞어서 버리면</span>
              <span className="font-bold tabular-nums">{waste.mixedWon.toLocaleString('ko-KR')}원</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-1 font-bold text-amber-800">
              <span>섞으면 더 내는 돈</span>
              <span className="tabular-nums">
                {waste.diffWon > 0
                  ? `+${waste.diffWon.toLocaleString('ko-KR')}원 (${waste.multiplier}배)`
                  : '차이 없음 (한 종류뿐이라 섞어도 같은 단가)'}
              </span>
            </div>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            차량 실비: 1톤차 {waste.vehicles[0].count}대 {real.oneTon}만원 · 2.5톤차 {waste.vehicles[1].count}대 {real.twoHalf}만원 (단가표 기준)
          </p>
          {waste.warnings.map((w, i) => (
            <p key={i} className="mt-2 flex gap-1.5 text-sm font-bold text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {w}
            </p>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <SmallButton
            variant={c.waste?.applyActual ? 'dark' : 'white'}
            onClick={() =>
              update({
                waste: {
                  ...c.waste,
                  applyActual: !c.waste?.applyActual,
                  actualCost: real.best,
                  assignMode: 'separated',
                },
              })
            }
          >
            실비 {real.best}만원 반영
          </SmallButton>
          <SmallButton
            onClick={() =>
              copyText(
                `폐기물 ${waste.totalTons}톤 / 나눠서 ${waste.separatedWon.toLocaleString('ko-KR')}원 / 섞어서 ${waste.mixedWon.toLocaleString('ko-KR')}원\n계량증명서·인계서는 사진으로 남겨두세요.`,
                showToast
              )
            }
          >
            <Copy className="h-4 w-4" /> 계산 복사
          </SmallButton>
        </div>
        <p className="text-sm text-slate-500">※ 마대는 콘크리트·목재·석고·금속·비닐 5종류로 나눠 두세요.</p>
      </div>
    </Details>
  );
}

function AsbestosBlock({ c, update, asbestos, showToast }) {
  const set = (patch) => update({ asbestos: { ...c.asbestos, ...patch } });
  return (
    <Details label={`석면(천장 텍스) 조기경보 ${asbestos.suspected ? '— 의심' : asbestos.unknown ? '— 확인 필요' : ''}`}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="건물 준공연도">
            <TextInput inputMode="numeric" value={c.asbestos?.builtYear ?? ''} onChange={(e) => set({ builtYear: clampCountInput(e.target.value, 2100) })} placeholder="예) 1996" />
          </Field>
          <Field label="면적(㎡)">
            <TextInput inputMode="decimal" value={c.asbestos?.areaSqm ?? ''} onChange={(e) => set({ areaSqm: clampManInput(e.target.value, 3300) })} placeholder="예) 45" />
          </Field>
          <Field label="건물 용도">
            <Select value={c.asbestos?.usage || 'unknown'} onChange={(e) => set({ usage: e.target.value })}>
              <option value="unknown">모름</option>
              <option value="house">주택</option>
              <option value="nonhouse">상가·사무실 등</option>
              <option value="facility">설비(배관·보온재)</option>
            </Select>
          </Field>
          <Field label="천장재">
            <Select value={c.asbestos?.ceiling || 'unknown'} onChange={(e) => set({ ceiling: e.target.value })}>
              <option value="unknown">모름</option>
              <option value="tex">텍스</option>
              <option value="gypsum">석고보드</option>
              <option value="none">없음(노출)</option>
            </Select>
          </Field>
          <Field label="지붕재">
            <Select value={c.asbestos?.roof || 'unknown'} onChange={(e) => set({ roof: e.target.value })}>
              <option value="unknown">모름</option>
              <option value="slate">슬레이트</option>
              <option value="tile">기와·기타</option>
            </Select>
          </Field>
          <Field label="배관 보온재·단열재">
            <Select value={c.asbestos?.insulation || 'unknown'} onChange={(e) => set({ insulation: e.target.value })}>
              <option value="unknown">모름</option>
              <option value="yes">있음</option>
              <option value="no">없음</option>
            </Select>
          </Field>
        </div>

        <WarningBox tone={asbestos.suspected ? 'bad' : asbestos.unknown ? 'warn' : 'info'} title={asbestos.suspected ? '석면 조사가 필요합니다' : asbestos.unknown ? '확인 필요 — 아직 판단할 수 없어요' : '확인 결과'}>
          <p>{asbestos.summary}</p>
          {asbestos.reasons.length ? <p className="mt-1 text-sm">근거: {asbestos.reasons.join(' · ')}</p> : null}
          {asbestos.suspected ? (
            <p className="mt-2 text-sm font-bold">
              조사 없이 철거하면 작업중지 + 3년 이하 징역 또는 3천만원 이하 벌금 대상입니다. 일정은 최소 2주를 잡으세요.
            </p>
          ) : null}
        </WarningBox>

        {asbestos.suspected && asbestos.agencyRequired ? (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" aria-pressed={c.asbestos?.surveyDone === true}
              className={`min-h-14 rounded-2xl px-3 text-base font-medium ${c.asbestos?.surveyDone === true ? 'bg-slate-900 text-white' : 'bg-slate-100 text-ink'}`}
              onClick={() => set({ surveyDone: true })}>
              {c.asbestos?.surveyDone === true ? '✓ ' : ''}기관조사 끝났어요
            </button>
            <button type="button" aria-pressed={c.asbestos?.surveyDone !== true}
              className={`min-h-14 rounded-2xl px-3 text-base font-medium ${c.asbestos?.surveyDone !== true ? 'bg-slate-900 text-white' : 'bg-slate-100 text-ink'}`}
              onClick={() => set({ surveyDone: false })}>
              아직 조사 전이에요
            </button>
            <p className="col-span-2 text-sm font-semibold leading-6 text-rose-800">기관조사 대상이라 조사 완료를 확인하기 전에는 최종 견적으로 보낼 수 없어요.</p>
          </div>
        ) : null}

        {asbestos.suspected ? (
          <>
            <div className="rounded-2xl bg-slate-100 p-3 text-base">
              <p className="font-bold text-slate-800">예상 폐석면 처리비</p>
              <p className="mt-1">
                텍스 {asbestos.texArea}㎡ × 9.5kg = {asbestos.texTons}톤 → 약{' '}
                <span className="font-bold">{Math.round(asbestos.disposalWon / 10000).toLocaleString('ko-KR')}만원</span>
              </p>
              <p className="text-sm text-slate-600">조사·철거·운반은 별도 (사례 300만 ~ 550~750만원)</p>
            </div>

            <div>
              <p className="mb-2 text-base font-bold text-slate-700">남은 준비 순서</p>
              <ol className="space-y-1 text-sm leading-6 text-slate-700">
                {asbestos.timeline.map((t) => (
                  <li key={t.day}>
                    <span className="mr-2 inline-block w-12 font-bold text-slate-500">{t.day}</span>
                    <span className="font-bold">{t.title}</span> — {t.detail}
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm leading-6 text-amber-900">
              <p className="font-bold">견적서에 자동으로 들어가는 특약</p>
              <p className="mt-1">“{ASBESTOS_CLAUSE}”</p>
              <SmallButton className="mt-2 w-full" onClick={() => copyText(ASBESTOS_CLAUSE, showToast)}>
                <Copy className="h-4 w-4" /> 특약 복사
              </SmallButton>
            </div>
          </>
        ) : null}
      </div>
    </Details>
  );
}



// 맞춤 현장 확인 체크 — AI가 뽑은 이 현장 전용 항목 + 직접 추가
function CustomChecklist({ c, update, showToast }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [memo, setMemo] = useState('');
  const [amount, setAmount] = useState('');
  const list = Array.isArray(c.customChecklist) ? c.customChecklist : [];
  const aiChecks = c.aiAnalysis?.surveyChecks || [];
  const added = (x) => list.some((it) => it.label === x);
  const addItem = (item) => {
    // 라운드154: 같은 제목을 두 번 넣으면 금액이 두 줄로 셀 수 있어 막는다.
    if ((c.customChecklist || []).some((it) => String(it.label || '').trim() === String(item.label || '').trim())) {
      showToast('같은 제목의 항목이 이미 있어요');
      return false;
    }
    update({ customChecklist: [...(c.customChecklist || []), { id: `c-${Date.now()}`, ...item }] });
    showToast('맞춤 체크 항목을 추가했습니다');
    return true;
  };
  const removeItem = (it) => {
    const key = keyOf(it);
    const survey = { ...(c.survey || {}) };
    const surveyAmounts = { ...(c.surveyAmounts || {}) };
    delete survey[key];
    delete surveyAmounts[key];
    update({ customChecklist: list.filter((x) => x.id !== it.id), survey, surveyAmounts });
    showToast('항목을 지웠습니다');
  };
  const keyOf = (it) => `custom_${it.id || it.label}`;
  return (
    <Details label={`맞춤 현장 확인 체크 (${list.length + aiChecks.filter((x) => !added(x.label)).length})`} defaultOpen={false}>
      <div className="space-y-2">
        {aiChecks.length ? (
          <div className="rounded-xl bg-brand-soft/60 p-2.5">
            <p className="text-2xs font-semibold text-brand-strong">🤖 AI가 이 현장에 맞춰 뽑은 확인 항목</p>
            <div className="mt-1 space-y-1.5">
              {aiChecks.map((x, i) => (
                <div key={i} className="flex items-start justify-between gap-2 rounded-lg bg-white px-2 py-1.5">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold leading-5 text-ink">{x.label}</p>
                    {x.why ? <p className="text-2xs leading-4 text-ink-3">{x.why}</p> : null}
                    {x.amount ? <p className="text-2xs font-semibold text-rose-700">예상 +{x.amount}만</p> : null}
                  </div>
                  {added(x.label) ? (
                    <span className="shrink-0 text-2xs font-semibold text-emerald-700">추가됨</span>
                  ) : (
                    <SmallButton variant="white" className="shrink-0" onClick={() => addItem({ label: x.label, memo: x.why || '', amount: x.amount || 0 })}>
                      + 추가
                    </SmallButton>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {list.map((it) => {
          const key = keyOf(it);
          const on = !!c.survey?.[key];
          return (
            <div key={it.id} className={cx('rounded-xl px-3 py-2', on ? 'bg-brand-soft' : 'bg-slate-50')}>
              <div className="flex items-center justify-between gap-2">
                <button type="button" onClick={() => update({ survey: { ...(c.survey || {}), [key]: !on } })} className="flex min-w-0 flex-1 items-start gap-2 text-left">
                  <span className={cx('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2', on ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white')}>
                    {on ? <Check className="h-3.5 w-3.5" strokeWidth={3.5} /> : null}
                  </span>
                  <span className="min-w-0">
                    <span className={cx('block text-sm font-bold leading-5', on ? 'text-brand-strong' : 'text-ink-2')}>{it.label}</span>
                    {it.memo ? <span className="mt-0.5 block text-xs leading-4 text-ink-3">{it.memo}</span> : null}
                  </span>
                </button>
                {on ? (
                  <span className="flex shrink-0 items-center gap-1">
                    <input
                      className="field-input h-12 w-20 px-1 text-center text-base"
                      inputMode="numeric"
                      value={c.surveyAmounts?.[key] ?? it.amount ?? ''}
                      placeholder="0"
                      aria-label={`${it.label} 금액(만원)`}
                      onChange={(e) => update({ surveyAmounts: { ...(c.surveyAmounts || {}), [key]: e.target.value.replace(/[^\d.억천만백원,\s]/g, '') } })}
                      onBlur={(e) => {
                        const raw = e.target.value.trim();
                        if (!raw) return;
                        const p = parseManwonInput(raw);
                        if (p.ok) update({ surveyAmounts: { ...(c.surveyAmounts || {}), [key]: String(p.amount) } });
                      }}
                    />
                    <span className="text-sm font-medium text-ink-3">만</span>
                  </span>
                ) : (
                  <span className="shrink-0 text-sm font-medium text-ink-3">{it.amount ? `+${it.amount}만` : '0만'}</span>
                )}
                <DeleteButton label={`${it.label} 항목 삭제`} onClick={() => removeItem(it)} />
              </div>
            </div>
          );
        })}

        {open ? (
          <div className="space-y-2 rounded-xl bg-white p-2.5 ring-1 ring-slate-200">
            <Field label="항목 제목">
              <TextInput value={label} onChange={(e) => setLabel(e.target.value)} placeholder="예) 외벽 코킹, 곰팡이 제거" aria-label="추가 항목 제목" />
            </Field>
            <Field label="메모 (왜 봐야 하나)">
              <TextInput value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="예) 누수 흔적 있어 방수 필요" aria-label="추가 항목 메모" />
            </Field>
            <Field label="예상 추가금 (만원, 0 가능)">
              <TextInput value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="예) 15" inputMode="numeric" aria-label="추가 항목 금액" />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <SmallButton variant="white" onClick={() => setOpen(false)}>취소</SmallButton>
              <SmallButton
                variant="brand"
                onClick={() => {
                  if (!label.trim()) return showToast('항목 제목을 적어주세요');
                  const parsedAmt = amount.trim() ? parseManwonInput(amount.trim()) : { ok: true, amount: 0 };
                  if (!parsedAmt.ok) return showToast('예상 추가금을 숫자로 적어 주세요 (예: 15 또는 15만원)');
                  if (!addItem({ label: label.trim(), memo: memo.trim(), amount: Math.max(0, parsedAmt.amount) })) return;
                  setLabel('');
                  setMemo('');
                  setAmount('');
                  setOpen(false);
                }}
              >
                추가
              </SmallButton>
            </div>
          </div>
        ) : (
          <SmallButton variant="white" className="w-full" onClick={() => setOpen(true)}>
            + 직접 항목 추가 (제목·메모·예상 추가금)
          </SmallButton>
        )}
      </div>
    </Details>
  );
}
