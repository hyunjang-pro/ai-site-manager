// 식별 완료 조건부 오차 추정 섀도 (2026-12-24, 정확도 착수 11탄)
//
// 질문: 식별 축 13개(착수 2~5탄: 칸수·방 개수·천장·주방 형태·품수·
// 차량·성상·벽·마감·부가공정 3종·등급) + 범위 깊이 후보(9탄)의 답이
// 전부 주어졌을 때 오차가 어디까지 내려가는가. Don 목표 "식별 완료
// 조건부 15%"의 도달 가능성을 반사실로 추정하는 측정 전용 모듈이다.
// 앱 런타임은 import하지 않는다. 가격 계수·가격정책·대표 지표 정의
// (structured·부분철거 제외)는 바꾸지 않으며, 축 가격 반영과 프로필
// 선택은 Don 결정이다. 폐기물 재보정·일괄 재라벨·자격 교체는 비권고
// 확정이라 여기서 재시도하지 않는다.
//
// 【사전 정의 — 오차에 맞춘 조정 금지】
// 정보 추출: 풀 행 제목+범위요약(note)에 명시된 값만 쓴다. 금액 숫자는
// 읽지 않는다(역추론 누출 방지). 기존 Known 파서(construction.js)를
// 재사용하되, 요약 표기 전용 형태만 기계적으로 보탠다:
// - 칸수: "욕실 N칸/곳/개소" 명시만. 칸수 미명시·확정 불가 문구는 제외.
//   구조화 입력의 1칸 가정은 답으로 세지 않는다.
// - 품수: 철거공/잡부·조공 N일(분) 역할별 일수, N인·N명×M일, N품.
//   역할 구성이 없는 N품만으로는 금액 정량화하지 않는다(정보로만 셈).
// - 차량: 폐기물 N대 명시, "N톤 M대" 합산, 폐기물 N톤(엔진 자체
//   환산 ceil(톤/2.5)로 대수화), 폐기물 N톤 M회. 사다리차·굴착기
//   톤급은 차량 답이 아니다.
// - 성상: 기존 파서 + "혼합 폐기물" 명시. 벽/마감은 기존 파서
//   (조적벽 새로 쌓기 같은 신축 문구는 벽 종류 답에서 제외).
// - 부가공정: 요약 긍정 언급만 정보다(없음 답은 요약에 거의 없다).
//   언급이 없는 항목을 "포함 안 함"으로 읽어 음수 차이를 만들지
//   않는다 — 양의 차이(언급됐는데 금액 줄에 없음)만 가산한다.
//   철거·존치·그대로 문맥의 언급은 포함 답이 아니다.
// - 등급: 기존 파서. 고급+욕실만 기존 프리미엄 입력으로 재가격,
//   도배·주방 등급 차이는 기존 단가가 없어 미정량(5탄 섀도와 동일).
// - 범위 깊이: 9탄 얇음 대리변수(thinScopePatternsOf) + 전면 명시
//   (10탄 scopeDepth). 얇음 행만 기존 집기만(fixture) 프로필로
//   재가격한다(9탄 벤치마크 프로필, strip/finish는 병기).
// - 방 개수·천장·주방 형태: 정보는 세되 가격 경로·섀도 단가가 없어
//   차이 0(미정량)으로 둔다. 조건부 추정의 하한 요인이다.
// 반사실 재가격: 엔진 입력이 있는 축(칸수=size 칸, 차량=waste.trucks,
// 성상·벽·마감 중량=waste.heavy, 등급 고급 욕실=premium600,
// 범위 얇음=scopeKind fixture)은 같은 엔진을 다시 돌린다(계수 무변경).
// 입력이 없는 축(품수·부가공정)은 기존 축 섀도 diffMan(원가 줄 차이)을
// matched 예측에 그대로 가산한다 — 손님가 환산(마진·예비비·평당 하한)
// 없음이라 손님가 행에서는 하한이다. 성상·벽·마감 중량은 같은 차량
// 단가 차이라 전부 켤 때 한 번만 적용한다(이중합산 금지).
// 외삽: 정보 있는 행의 평균 오차 변화(공종군별)를 같은 군 전체에
// 적용한 값은 "답 분포가 정보 행과 같다"는 가정하의 추정이며,
// 정보 행은 상세 기록 행으로 치우쳐 있어 선택 편향이 있다. 관측
// 반사실(대표 전체·정보 행)과 나란히만 읽는다.
import { decodePoolRow } from './frozenMeasure.js';
import { poolRowToCase, summarizeReplay, thinScopePatternsOf, labelSchemaV2Of } from './replayMeasure.js';
import { computeEstimate } from './pricing.js';
import { wasteVehicleCount } from './waste.js'; // P0 차량공식 통일 재적용 (121~129차 배포 준비)
import {
  wallpaperRoomsKnown, wallpaperCeilingKnown, kitchenShapeKnown,
  demolitionLaborKnown, wasteCharacterKnown,
  demolitionWallKnown, demolitionFinishKnown, extrasKnown, materialGradeKnown,
  finishIdentifyShadow,
} from './construction.js';

export const CONDITIONAL_CRITERIA = {
  axes: ['칸수', '방개수', '천장', '주방형태', '품수', '차량', '성상', '벽', '마감', '도배부가', '욕실부가', '주방부가', '등급', '범위깊이'],
  quantified: '칸수·품수(역할일수/인×일)·차량·성상·벽·마감·부가공정(양의 차이만)·등급(고급 욕실만)·범위깊이(얇음→집기만)',
  unquantified: '방개수·천장·주방형태·품수(N품만)·도배/주방 등급·젠다이/싱크볼 단가 없음',
  preregistered: '2026-12-24 요약 표기 형태에서 고정 — 오차에 맞춘 조정 금지, 금액 숫자 미사용',
};

// 축 적용 공종군 (대표 행 기준). 차량·성상은 폐기물 별도(0) 행 제외.
export function applicableAxesOf(r) {
  if (r.trade === 'bathroom') return ['칸수', '욕실부가', '등급'];
  if (r.trade === 'wallpaper') return ['방개수', '천장', '도배부가', '등급'];
  if (r.trade === 'kitchen') return ['주방형태', '주방부가', '등급'];
  if (r.trade === 'demolition') {
    const base = ['품수'];
    if (r.waste !== 0) base.push('차량', '성상');
    if (['전체철거', '원복'].includes(r.group)) base.push('벽', '마감', '범위깊이');
    return base;
  }
  return [];
}

const EXTRA_NEG_CONTEXT = {
  molding: /몰딩[^,.]{0,6}?(철거|제거|존치|그대로)/,
  baseboard: /걸레받이[^,.]{0,6}?(철거|제거|존치|그대로)/,
  protect: /보양[^,.]{0,6}?(별도|제외)/,
  zentai: /젠다이[^,.]{0,6}?(철거|제거|존치|그대로)/,
  booth: /샤워\s*부스[^,.]{0,6}?(철거|제거|존치|그대로)/,
  tub: /욕조[^,.]{0,6}?(철거|제거|존치|그대로|유지)/,
  hood: /후드[^,.]{0,6}?(철거|제거|존치|그대로|기존)/,
  bowl: /싱크볼[^,.]{0,6}?(철거|제거|존치|그대로)/,
  wallTile: /벽\s*타일[^,.]{0,6}?(철거|제거|존치|그대로)/,
  countertop: /상판[^,.]{0,6}?(철거|제거|존치|그대로)/,
};

export function identifyInfoOf(row) {
  const text = `${row.title || ''} ${row.note || ''}`;
  const pseudo = { trade: row.trade, notes: text, rawInput: text, sizeValue: '', sizeUnit: '' };
  // 칸수 — 명시 숫자만, 미명시·확정 불가 문구는 정보 없음
  let kans = 0;
  if (!/칸수\s*(명시\s*없음|미명시)|확정\s*불가/.test(text)) {
    const m = text.match(/(?:욕실|화장실)\s*(\d+)\s*(?:칸|곳|개소)/)
      || text.match(/(\d+)\s*칸\s*(?:욕실|화장실|명시)/);
    if (m) kans = Number(m[1]);
  }
  // 품수 — 역할별 일수 / 인×일 / N품
  const roleDays = (re) => { const m = text.match(re); return m ? Number(m[1]) : 0; };
  const skilledDays = roleDays(/철거공\s*(\d+(?:\.\d+)?)\s*일/);
  const helperDays = roleDays(/(?:잡부|조공)\s*(\d+(?:\.\d+)?)\s*일/);
  const parsedLabor = demolitionLaborKnown(pseudo);
  const pum = text.match(/(\d+(?:\.\d+)?)\s*품(?![질목])/);
  const labor = (skilledDays > 0 || helperDays > 0)
    ? { kind: 'roleDays', skilledDays, helperDays, manDays: skilledDays + helperDays }
    : parsedLabor.people > 0
      ? { kind: 'peopleDays', people: parsedLabor.people, days: parsedLabor.days, manDays: parsedLabor.manDays }
      : pum ? { kind: 'manDaysOnly', manDays: Number(pum[1]) } : null;
  // 차량 — 명시 대수 / 톤+대 합산 / 톤 환산(엔진 ceil(톤/2.5)) / 톤+회
  let vehicles = null;
  const tonTruck = [...text.matchAll(/(\d+(?:\.\d+)?)\s*톤\s*(\d+)\s*대/g)];
  const tonRound = text.match(/폐기물\s*(\d+(?:\.\d+)?)\s*톤\s*(\d+)\s*회/);
  const explicitTrucks = text.match(/폐기물[^,.]{0,16}?(\d+)\s*대/);
  const tonsOnly = text.match(/폐기물\s*(\d+(?:\.\d+)?)\s*톤/);
  if (tonTruck.length) {
    vehicles = { trucks: tonTruck.reduce((s, m) => s + Number(m[2]), 0), tons: tonTruck.reduce((s, m) => s + Number(m[1]) * Number(m[2]), 0), source: '톤+대 명시' };
  } else if (tonRound) {
    vehicles = { trucks: Number(tonRound[2]), tons: Number(tonRound[1]) * Number(tonRound[2]), source: '톤+회 명시' };
  } else if (explicitTrucks) {
    vehicles = { trucks: Number(explicitTrucks[1]), tons: null, source: '대수 명시' };
  } else if (tonsOnly) {
    const tons = Number(tonsOnly[1]);
    vehicles = { trucks: wasteVehicleCount(tons, 2.5), tons, source: '톤수 환산(엔진 2.5톤/대)' };
  }
  const character = wasteCharacterKnown(pseudo) || (/혼합\s*폐기물/.test(text) ? 'mixed' : '');
  // 벽 — 조적벽 새로 쌓기(신축)는 철거 벽 종류 답이 아니다
  let wall = demolitionWallKnown(pseudo);
  if (wall === 'masonry' && /조적벽\s*새로|조적[^,.]{0,6}?(새로\s*쌓|신축)/.test(text)
    && !/(조적|벽돌|블록)\s*(벽|칸막이)[^,.]{0,8}?(철거|해체|제거)/.test(text)) wall = '';
  const finish = demolitionFinishKnown(pseudo);
  const extrasOf = (kind) => {
    const mentioned = extrasKnown(pseudo, kind);
    if (!mentioned) return null;
    const kept = mentioned.filter((item) => !EXTRA_NEG_CONTEXT[item]?.test(text));
    return kept.length ? kept : null;
  };
  const thin = thinScopePatternsOf(row.note);
  const scopeDepthFilled = labelSchemaV2Of(row).scopeDepth.filled === true;
  return {
    kans: kans || null,
    rooms: wallpaperRoomsKnown(pseudo) || null,
    ceiling: wallpaperCeilingKnown(pseudo) || null,
    kitchenShape: kitchenShapeKnown(pseudo) || null,
    labor,
    vehicles,
    character: character || null,
    wall: wall || null,
    finish: finish || null,
    extras: { wallpaper: extrasOf('wallpaper'), bathroom: extrasOf('bathroom'), kitchen: extrasOf('kitchen') },
    grade: materialGradeKnown(pseudo) || null,
    thin: thin.length ? thin : null,
    scopeDepthKnown: scopeDepthFilled || null,
  };
}

// 축별 정보 존재 여부 (적용 축 기준)
export function axisInfoPresent(axis, info) {
  switch (axis) {
    case '칸수': return info.kans !== null;
    case '방개수': return info.rooms !== null;
    case '천장': return info.ceiling !== null;
    case '주방형태': return info.kitchenShape !== null;
    case '품수': return info.labor !== null;
    case '차량': return info.vehicles !== null;
    case '성상': return info.character !== null;
    case '벽': return info.wall !== null;
    case '마감': return info.finish !== null;
    case '도배부가': return info.extras.wallpaper !== null;
    case '욕실부가': return info.extras.bathroom !== null;
    case '주방부가': return info.extras.kitchen !== null;
    case '등급': return info.grade !== null;
    case '범위깊이': return info.scopeDepthKnown !== null;
    default: return false;
  }
}

const HEAVY_WALL = ['masonry', 'concrete'];
const HEAVY_FINISH = ['tile', 'stone'];
const EXTRA_FIELD = { 도배부가: 'wallpaper', 욕실부가: 'bathroom', 주방부가: 'kitchen' };
const EXTRA_PRICED_RE = {
  wallpaper: { molding: /몰딩/, baseboard: /걸레받이/, protect: /^보양/ },
  bathroom: { zentai: /젠다이/, booth: /샤워부스/, tub: /욕조/ },
  kitchen: { hood: /후드/, bowl: /싱크볼/, wallTile: /벽타일/, countertop: /상판/ },
};

// 한 행 반사실: 켠 축 집합(on)을 구조화 케이스에 반영해 재가격한다.
// 반환 predClient/predCost + 미정량 항목. 계수 무변경.
export function counterfactualRow(row, info, on) {
  const { caseObj } = poolRowToCase(row, 'structured');
  const c = caseObj;
  if (on.has('칸수') && info.kans) { c.sizeValue = String(info.kans); c.sizeUnit = '칸'; c.sizeEstimated = false; }
  if (on.has('차량') && info.vehicles) c.waste = { ...(c.waste || {}), trucks: String(info.vehicles.trucks) };
  const heavy = (on.has('성상') && info.character === 'heavy')
    || (on.has('벽') && HEAVY_WALL.includes(info.wall))
    || (on.has('마감') && HEAVY_FINISH.includes(info.finish));
  if (heavy) c.waste = { ...(c.waste || {}), heavy: true };
  if (on.has('등급') && info.grade === 'high' && row.trade === 'bathroom') {
    c.bathroom = { ...(c.bathroom || {}), premium: 'premium600' };
  }
  if (on.has('범위깊이') && info.thin) {
    c.demolition = { ...c.demolition, scopeKind: 'fixture', scopeConfirmed: true, scope: 'restore' };
  }
  const calc = computeEstimate(c);
  let diffMan = 0;
  const unquantified = [];
  if (on.has('품수') && info.labor) {
    const laborItem = (calc.items || []).find((i) => i.id === 'labor');
    const priced = Number(laborItem?.amount) || 0;
    if (info.labor.kind === 'roleDays') {
      diffMan += info.labor.skilledDays * 22 + info.labor.helperDays * 17 - priced;
    } else if (info.labor.kind === 'peopleDays') {
      diffMan += Math.round(info.labor.days * (22 + 17 * (info.labor.people - 1))) - priced;
    } else unquantified.push('품수(N품만, 역할 구성 미상)');
  }
  for (const [axis, kind] of Object.entries(EXTRA_FIELD)) {
    if (!on.has(axis) || !info.extras[kind]) continue;
    // 양의 차이만: 이미 금액 줄에 있는 항목도 답에 넣어 음수 차이를 막는다
    const pricedItems = Object.entries(EXTRA_PRICED_RE[kind])
      .filter(([, re]) => (calc.items || []).some((i) => re.test(String(i.name || ''))))
      .map(([item]) => item);
    const answer = [...new Set([...info.extras[kind], ...pricedItems])];
    const shadowCase = { ...c, [kind]: { ...(c[kind] || {}), extrasAnswered: true, extras: answer } };
    const sh = finishIdentifyShadow(shadowCase, calc, {}, row.trade)[kind];
    if (sh.diffMan) diffMan += sh.diffMan;
    unquantified.push(...(sh.unquantified || []));
  }
  if (on.has('등급') && info.grade === 'high' && row.trade !== 'bathroom') unquantified.push('도배·주방 등급 차이');
  return {
    predClient: calc.clientPrice + diffMan,
    predCost: Math.round(calc.totalDirectCost) + diffMan,
    diffMan, unquantified,
  };
}

const errOf = (r) => Math.abs((r.margin0 ? r.predCost : r.predClient) - r.amount) / r.amount;
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export function conditionalShadow(poolRows, structuredResults) {
  const poolById = new Map((poolRows || []).map(decodePoolRow).map((r) => [r.id, r]));
  const repr = (structuredResults || []).filter((r) => r.group !== '부분철거');
  const rows = repr.map((r) => {
    const row = poolById.get(r.id);
    const info = identifyInfoOf(row);
    const applicable = applicableAxesOf(r);
    const present = applicable.filter((a) => axisInfoPresent(a, info));
    return { ...r, row, info, applicable, present, complete: present.length === applicable.length };
  });
  const slice = (list) => summarizeReplay(list);
  const withPred = (list, predOf) => list.map((r) => ({ ...r, ...predOf(r) }));
  // 축별: 적용·정보 행 부분집합에서 축 하나만 켠 반사실 + 대표 전체 효과
  const byAxis = {};
  for (const axis of CONDITIONAL_CRITERIA.axes) {
    const applicableRows = rows.filter((r) => r.applicable.includes(axis));
    const infoRows = applicableRows.filter((r) => axisInfoPresent(axis, r.info));
    const cf = new Map(infoRows.map((r) => [r.id, counterfactualRow(r.row, r.info, new Set([axis]))]));
    const changed = infoRows.filter((r) => Math.abs((r.margin0 ? cf.get(r.id).predCost : cf.get(r.id).predClient)
      - (r.margin0 ? r.predCost : r.predClient)) > 0.51);
    byAxis[axis] = {
      applicableN: applicableRows.length,
      infoN: infoRows.length,
      coveragePct: applicableRows.length ? +(100 * infoRows.length / applicableRows.length).toFixed(1) : null,
      changedN: changed.length,
      infoIds: infoRows.map((r) => r.id),
      baseInfo: slice(infoRows),
      cfInfo: slice(withPred(infoRows, (r) => cf.get(r.id))),
      baseApplicable: slice(applicableRows),
      reprCf: slice(withPred(rows, (r) => cf.get(r.id) || r)),
      unquantifiedN: infoRows.filter((r) => cf.get(r.id).unquantified.length).length,
    };
  }
  // 전부 켠 반사실 (정보 있는 축만 — 없는 축은 현행 가정 유지)
  const allCf = new Map(rows.map((r) => [r.id, counterfactualRow(r.row, r.info, new Set(r.present))]));
  const infoRows = rows.filter((r) => r.present.length > 0);
  const noInfoRows = rows.filter((r) => r.present.length === 0);
  const completeRows = rows.filter((r) => r.complete);
  const scenarios = {
    baseRepr: slice(rows),
    allOnRepr: slice(withPred(rows, (r) => allCf.get(r.id))),
    baseInfo: slice(infoRows),
    allOnInfo: slice(withPred(infoRows, (r) => allCf.get(r.id))),
    baseNoInfo: slice(noInfoRows),
    complete: { n: completeRows.length, ids: completeRows.map((r) => r.id), base: slice(completeRows), allOn: slice(withPred(completeRows, (r) => allCf.get(r.id))) },
    // 행별 최선(기준 vs 전부 켬) — 금액 보고 고르는 누출, 상한 참고
    oracleBestRepr: slice(rows.map((r) => {
      const cfRow = { ...r, ...allCf.get(r.id) };
      return errOf(cfRow) < errOf(r) ? cfRow : r;
    })),
  };
  // 공종군별 외삽: 정보 행 평균 오차 변화를 군 전체에 적용 (가정 명시)
  const groups = [...new Set(rows.map((r) => r.group))];
  const extrapolation = { byGroup: {}, mape: null };
  let weightedDelta = 0;
  for (const g of groups) {
    const gr = rows.filter((r) => r.group === g);
    const gi = gr.filter((r) => r.present.length > 0);
    const meanDelta = gi.length
      ? gi.reduce((s, r) => s + (errOf(r) - errOf({ ...r, ...allCf.get(r.id) })), 0) / gi.length : 0;
    weightedDelta += (gr.length / rows.length) * meanDelta;
    extrapolation.byGroup[g] = {
      n: gr.length, infoN: gi.length,
      base: slice(gr), allOn: slice(withPred(gr, (r) => allCf.get(r.id))),
      infoMeanErrDropPp: +(100 * meanDelta).toFixed(2),
      extrapolatedMape: +(slice(gr).mape - 100 * meanDelta).toFixed(1),
    };
  }
  extrapolation.mape = +(scenarios.baseRepr.mape - 100 * weightedDelta).toFixed(1);
  // 잔차 분해 (전부 켠 뒤에도 남는 오차의 원인 정량)
  const allOnRows = withPred(rows, (r) => allCf.get(r.id));
  const errShare = (list) => {
    const total = allOnRows.reduce((s, r) => s + errOf(r), 0);
    return total ? +(100 * list.reduce((s, r) => s + errOf(r), 0) / total).toFixed(1) : null;
  };
  const residual = {
    byGroup: Object.fromEntries(groups.map((g) => [g, { ...slice(allOnRows.filter((r) => r.group === g)), errSharePct: errShare(allOnRows.filter((r) => r.group === g)) }])),
    margin0: { ...slice(allOnRows.filter((r) => r.margin0)), errSharePct: errShare(allOnRows.filter((r) => r.margin0)) },
    client: { ...slice(allOnRows.filter((r) => !r.margin0)), errSharePct: errShare(allOnRows.filter((r) => !r.margin0)) },
    detail: { ...slice(allOnRows.filter((r) => r.detail)), errSharePct: errShare(allOnRows.filter((r) => r.detail)) },
    nodetail: { ...slice(allOnRows.filter((r) => !r.detail)), errSharePct: errShare(allOnRows.filter((r) => !r.detail)) },
    subsidy1: { ...slice(allOnRows.filter((r) => r.subsidy === 1)), errSharePct: errShare(allOnRows.filter((r) => r.subsidy === 1)) },
    wasteMinus2: { ...slice(allOnRows.filter((r) => r.waste === -2)), errSharePct: errShare(allOnRows.filter((r) => r.waste === -2)) },
    gradeA: slice(allOnRows.filter((r) => r.grade === 'A')),
    gradeB: slice(allOnRows.filter((r) => r.grade === 'B')),
    // 시공 부분범위 라벨 진단: 금액이 공종 전체가 아닌 행(도기만·타일
    // 별도·상판만 등). 식별 축 답이 있어도 금액 기준이 어긋나면
    // 반영이 악화되는 경로를 드러낸다. 제외·재라벨 근거가 아니다.
    constructionPartialLabel: (() => {
      const re = /도기만|도기 공종만|타일[^,.]{0,10}별도|별도 항목|상판만/;
      const sub = allOnRows.filter((r) => ['wallpaper', 'bathroom', 'kitchen'].includes(r.trade) && re.test(r.row.note));
      const baseSub = rows.filter((r) => sub.some((x) => x.id === r.id));
      return { base: slice(baseSub), allOn: { ...slice(sub), errSharePct: errShare(sub) } };
    })(),
    // 칸수 값별: 언급 선택 편향(2칸 행만 요약에 적히는 경향)과
    // 부분범위 라벨 겹침을 드러낸다.
    kansSplit: Object.fromEntries([1, 2, 3].map((k) => {
      const sub = rows.filter((r) => r.trade === 'bathroom' && r.info.kans === k);
      const cfSub = sub.map((r) => ({ ...r, ...counterfactualRow(r.row, r.info, new Set(['칸수'])) }));
      return [k, {
        n: sub.length, base: slice(sub), cf: slice(cfSub),
        margin0N: sub.filter((r) => r.margin0).length,
        partialLabelN: sub.filter((r) => /도기만|도기 공종만|타일[^,.]{0,10}별도|별도 항목/.test(r.row.note)).length,
      }];
    })),
    kansUnknownN: rows.filter((r) => r.trade === 'bathroom' && !r.info.kans).length,
    // 범위 깊이 값별: 얇음 언급은 얇은 행에만 있어 외삽이 무효인 근거
    scopeDepthSplit: (() => {
      const demo = rows.filter((r) => ['전체철거', '원복'].includes(r.group));
      return {
        thin: slice(demo.filter((r) => r.info.thin)),
        fullExplicit: slice(demo.filter((r) => !r.info.thin && r.info.scopeDepthKnown)),
        unknown: slice(demo.filter((r) => !r.info.scopeDepthKnown)),
      };
    })(),
    topContributors: [...allOnRows].sort((a, b) => errOf(b) - errOf(a)).slice(0, 10)
      .map((r) => ({ id: r.id, group: r.group, errPct: +(100 * errOf(r)).toFixed(1), biasPct: +(100 * ((r.margin0 ? r.predCost : r.predClient) - r.amount) / r.amount).toFixed(1), presentAxes: r.present })),
  };
  // 라벨 분산 바닥 진단 (계수 변경 아님, in-sample 참고):
  // ① 동일 구조화 입력 서명 그룹 내 금액 중앙값 예측 MAPE
  // ② 공종군×장소×평수밴드 셀 중앙값 예측 MAPE
  // ③ 공종군 중앙 비율로 일괄 스케일한 MAPE (편향만 지웠을 때)
  const sigOf = (r) => [r.trade, r.scope, r.size, r.place, r.waste, r.detail].join('|');
  const sigGroups = new Map();
  rows.forEach((r) => { const k = sigOf(r); if (!sigGroups.has(k)) sigGroups.set(k, []); sigGroups.get(k).push(r); });
  const sigRows = [...sigGroups.values()].filter((v) => v.length >= 3).flat();
  const sigMedianMape = sigRows.length ? +(100 * sigRows.reduce((s, r) => {
    const med = median(sigGroups.get(sigOf(r)).map((x) => x.amount));
    return s + Math.abs(med - r.amount) / r.amount;
  }, 0) / sigRows.length).toFixed(1) : null;
  const bandOf = (r) => (r.size <= 20 ? '~20평' : r.size <= 35 ? '21~35평' : r.size <= 60 ? '36~60평' : '61평+');
  const cellOf = (r) => `${r.group}|${r.place || '미기록'}|${bandOf(r)}`;
  const cells = new Map();
  rows.forEach((r) => { const k = cellOf(r); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(r); });
  const cellMedianMape = +(100 * rows.reduce((s, r) => {
    const med = median(cells.get(cellOf(r)).map((x) => x.amount));
    return s + Math.abs(med - r.amount) / r.amount;
  }, 0) / rows.length).toFixed(1);
  const groupRatio = new Map(groups.map((g) => {
    const gr = rows.filter((r) => r.group === g);
    return [g, median(gr.map((r) => r.amount / (r.margin0 ? r.predCost : r.predClient)))];
  }));
  const biasScaledMape = +(100 * rows.reduce((s, r) => {
    const pred = (r.margin0 ? r.predCost : r.predClient) * groupRatio.get(r.group);
    return s + Math.abs(pred - r.amount) / r.amount;
  }, 0) / rows.length).toFixed(1);
  return {
    criteria: CONDITIONAL_CRITERIA,
    reprN: rows.length, infoN: infoRows.length, noInfoN: noInfoRows.length,
    presentCountDist: Object.fromEntries([...new Set(rows.map((r) => r.present.length))].sort((a, b) => a - b)
      .map((k) => [k, rows.filter((r) => r.present.length === k).length])),
    byAxis, scenarios, extrapolation, residual,
    floor: {
      sameSignature: { n: sigRows.length, groups: [...sigGroups.values()].filter((v) => v.length >= 3).length, medianMape: sigMedianMape },
      cellMedianMape,
      biasScaledMape,
      groupMedianRatio: Object.fromEntries([...groupRatio.entries()].map(([k, v]) => [k, +v.toFixed(3)])),
    },
    rows: rows.map((r) => ({
      id: r.id, group: r.group, applicable: r.applicable, present: r.present, complete: r.complete,
      info: r.info, baseErrPct: +(100 * errOf(r)).toFixed(1),
      allOnErrPct: +(100 * errOf({ ...r, ...allCf.get(r.id) })).toFixed(1),
    })),
  };
}
