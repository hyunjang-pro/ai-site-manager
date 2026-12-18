// 해석된 문장 → '일감 명세(JobSpec)'.
// ─────────────────────────────────────────────────────────────
// 여기서 정하는 것: 의도 모드 → 공종 → 규모 → 세부 공종 → 현장 조건.
// 화면·견적·문서는 모두 이 명세 하나만 본다. (예전에는 classify·pricing·docs가
// 각자 문장을 다시 읽어서 같은 현장이 화면마다 다른 금액이 됐다)
import { itemById, SCOPE_LABEL, SCOPE_TO_TRADE } from './lexicon.js';
import { parseText } from './parse.js';
import { readTiers } from './tiers.js';
import { isDemoOnlyText } from '../scope.js';
import { wholeScopeAdditive, wholeScopeFinishAdditive, wholeScopeDeclaration, wholeNoSizeAdditive } from './text.js';
import { inferPlace } from '../place.js';

// 4가지 의도 모드 — 사람을 보내는 일 / 관공서 공고 / 단독 부분 교체 / 일반·복합 공사
export const MODES = {
  labor: '인력 지원',
  bid: '관공서 공고',
  part: '단독 부분 교체',
  general: '일반·복합 공사',
};

const SMALL_SCOPE_PYUNG = 6;

// 공종별 기본 규모 — 규모를 안 적은 요청이 15평으로 튀지 않게
const DEFAULT_SCALE = {
  demolition: { value: 15, unit: '평' },
  wallpaper: { value: 24, unit: '평' },
  bathroom: { value: 1, unit: '칸' },
  kitchen: { value: 3.2, unit: 'm' },
  tilewaterproof: { value: 12, unit: '㎡' },
  plaster: { value: 10, unit: '평' },
  window: { value: 6, unit: '㎡' },
  electric: { value: 4, unit: '개소' },
  plumbing: { value: 1, unit: '개소' },
  film: { value: 9.9, unit: '㎡' },
  repair: { value: 1, unit: '개소' },
  groundwork: { value: 20, unit: '㎡' },
  waste: { value: 1, unit: '톤' },
  labor: { value: 1, unit: '명' },
  combined: { value: 15, unit: '평' },
  carpentry: { value: 3, unit: 'm' },
};

const UNIT_TO_SIZE = { 평: '평', '㎡': '㎡', m: 'm', 칸: '칸', 개: '개소', 개소: '개소', 짝: '개소' };

function unique(list) {
  return Array.from(new Set(list.filter(Boolean)));
}

// ── 의도 모드 ────────────────────────────────────────────
function detectMode(parsed, signals, text) {
  const t = text.toLowerCase();
  const facts = parsed.facts;
  const areaAny = facts.pyung > 0 || facts.sqm > 0 || facts.tons > 0;
  // 관공서 공고 — 예정가·기초금액·공고번호
  if (/예정가|기초금액|기초\s*금액|공고\s*번호|나라장터|입찰/.test(t) || opts_bid(signals)) return 'bid';
  // 인력 지원 — 사람 수 + 직종/일당, 규모(평·㎡)를 말하지 않았을 때
  const peopleWord = /\d+\s*명/.test(t) || /(한|두|세|네|다섯|여섯)\s*명/.test(t);
  const crewWord = /인부|일용|인력|사람|보조 인부|기공|철거공|타일공|목수|미장공|용접공|설비공|전기공|도배공|보조|기능공/.test(t);
  const supplyVerb = /지원|보내|파견|구해|필요|대기|일당|사람만/.test(t);
  const dayPair = /\d+\s*명[^.\n]{0,12}\d+\s*일/.test(t) || /\d+\s*일[^.\n]{0,8}\d+\s*명/.test(t);
  if (peopleWord && crewWord && (supplyVerb || dayPair) && !areaAny) return 'labor';
  // 라운드316: '철거 인부 3명'·'도배공 3명'·'철거공 4명'처럼 직종+인원만 말한
  // 인력 요청이 철거/도배 현장으로 열리던 오독. 평수·톤수를 말했으면 현장 의뢰다.
  const crewNoun = /(?:인부|일용직?|인력|철거공|도배공|타일공|목수|미장공|용접공|설비공|전기공|기공|기능공|보조)\s*(?:\d+|한|두|세|네|다섯|여섯)\s*명/.test(t)
    || /(?:\d+|한|두|세|네|다섯|여섯)\s*명\s*(?:의\s*)?(?:인부|일용|인력|철거공|도배공|타일공|목수|설비공|전기공)/.test(t);
  if (peopleWord && crewNoun && !areaAny && !/설치|교체|시공|리모델링|인테리어/.test(t)) return 'labor';
  // 단독 부분 교체 — "상판만", "~만 교체" 하나에만 동작이 붙었을 때
  const onlyOps = parsed.ops.filter((o) => o.action !== 'remove');
  if (onlyOps.length === 1 && onlyOps[0].only) return 'part';
  return 'general';
}

function opts_bid(signals) {
  return false;
}

// ── 공종 정하기 ──────────────────────────────────────────
// 규칙은 '동작이 있는 일'만 본다. 표면(surface)과 장소 이름은 공종을 정하지 않는다.
// 공종 이름 매핑 — 동작 이름(paint)과 장부 공종(repair)이 다르다 (표는 engine/lexicon.js에 있다)
function tradeOfScope(scope) {
  return SCOPE_TO_TRADE[scope] || scope;
}

function chooseTrade(parsed, mode, text) {
  // 마감재·조명 얹힘 (라운드24): 전체철거+마감재 제거 얹힘은 도배·전기 복합이
  // 아니라 전체 철거다 (도배지 448만·조명 432만 과대 차단).
  if (wholeScopeFinishAdditive(text)) return 'demolition';
  const f = parsed.facts;
  const ops = parsed.ops;
  if (mode === 'labor') return 'labor';

  const removeOps = ops.filter((o) => o.action === 'remove');
  const buildOps = ops.filter((o) => o.action && o.action !== 'remove' && o.action !== 'collect');
  const spaces = new Set(parsed.spaces.map((s) => s.id));

  // ⓪ 원상복구·올철거 — 뜯는 말이 따로 없어도 건물을 비우는 일이다
  if (f.wholeStrip && !buildOps.length && !removeOps.some((o) => o.action === 'remove' && o.itemId !== 'waste')) return 'demolition';

  // 폐기물 수거만 하는 요청
  if (ops.length && ops.every((o) => o.itemId === 'waste' || o.action === 'collect')) return 'waste';

  // '철거 예정인데 폐기물 1톤만 먼저' — 철거는 다음 일이고 지금 요청은 폐기물이다.
  // ('폐기물 포함'처럼 딸린 말이면 철거를 그대로 둔다 — '만·먼저·우선'이 있을 때만 뒤집는다)
  const wasteFirst = /(?:폐기물|집기|비품|스레기|스래기|살림)[^.。\n]{0,10}(?:만|먼저|우선|부터)|(?:만|먼저|우선)\s*(?:폐기물|집기|비품|치워|수거|처리)/.test(text);
  const wholeOnly = removeOps.length > 0 && removeOps.every((o) => o.itemId === 'whole' || o.itemId === 'waste');
  if (wasteFirst && wholeOnly && ops.some((o) => o.itemId === 'waste')) return 'waste';

  // ① 전체 인테리어·리모델링 — 여러 공간을 새로 하는 일
  const remodelScopes = unique(buildOps.map((o) => o.scope)).filter((sc) => sc && sc !== 'repair');
  if (f.fullInterior || (f.remodelWord && remodelScopes.length >= 2)) {
    return 'combined';
  }
  // ①-2 철거한 품목이 철거가 아니라 다른 공종의 일이면 복합이다 ("철거 + 부지 정지")
  const removeOfWork = removeOps.filter((o) => (o.baseScope || o.itemScope) && !['demolition', 'waste', null].includes(o.baseScope || o.itemScope) && o.itemId !== 'whole');
  const hasWholeRemoval = removeOps.some((o) => o.itemId === 'whole');
  if ((hasWholeRemoval || buildOps.length) && removeOfWork.length && removeOfWork.some((o) => ['groundwork', 'electric', 'plumbing', 'tilewaterproof', 'plaster'].includes(o.baseScope || o.itemScope))) {
    return 'combined';
  }

  // ② 철거 + 기초·토목은 복합 (한 공종만 고르면 나머지가 견적에서 빠진다)
  if (buildOps.some((o) => o.scope === 'groundwork') && (removeOps.length || buildOps.some((o) => ['wallpaper', 'bathroom', 'kitchen', 'tilewaterproof', 'plaster'].includes(o.scope)))) {
    return 'combined';
  }
  // ③ 철거만 — 뜯는 일뿐이면 철거 현장이다
  const demoOnly = isDemoOnlyText(text);
  // 곰팡이 제거처럼 '제거'지만 철거가 아닌 일(removeScope)만 있으면 그 공종이다
  if (removeOps.length && !buildOps.length && removeOps.every((o) => o.scope && o.scope !== 'demolition')) {
    return tradeOfScope(removeOps[0].scope);
  }
  if (removeOps.length && !buildOps.length) {
    const items = removeOps.map((o) => o.itemId);
    if (items.every((id) => itemById(id)?.scope === 'waste')) {
      // "15평 상가 철거 원상복구, 폐기물 포함" — 건물을 비우는 일은 폐기물 수거가 아니다
      const buildingScale = (f.pyung >= 6 || f.wholeStrip) && (inferPlace(text) !== 'unknown' || f.wholeStrip);
      return buildingScale ? 'demolition' : 'waste';
    }
    // "주방 철거" — 품목 이름 없이 장소만 말한 해체는 그 공간의 철거다 (건물 평수를 말했으면 전체 철거)
    if (items.length === 1 && items[0] === 'whole' && spaces.has('kitchen') && !(f.pyung >= 6)) return 'kitchen';
    if (items.length === 1 && items[0] === 'whole' && spaces.has('bathroom') && !(f.pyung >= 6)) return 'bathroom';
    if (demoOnly) {
      const onlyBath = items.every((id) => ['bathroom', 'toilet', 'basin', 'faucet', 'tile', 'waterproof'].includes(id)) && items.includes('bathroom');
      if (onlyBath) return 'bathroom';
      const onlySink = items.length === 1 && items[0] === 'sink' && spaces.has('kitchen');
      if (onlySink) return 'kitchen';
      return 'demolition';
    }
  }
  // ④ 철거 + 시공이 섞이면, 시공 공종들로 복합 여부를 본다
  const buildScopes = unique(buildOps.map((o) => o.scope));
  const realScopes = buildScopes.filter((s) => s && s !== 'repair');
  // 서로 다른 일을 뜯고 새로 하는 것이면 복합이다 (칸막이 철거 + 페인트·바닥)
  const removeItems = unique(removeOps.map((o) => o.itemId));
  const buildItems = unique(buildOps.map((o) => o.itemId));
  // 라운드302: 곰팡이 제거는 도배 바탕 작업이지 별도 철거가 아니다 —
  // '곰팡이 제거 도배 24평'이 복합 413만으로 부풀던 것을 막는다.
  const separateRemoval = removeOps.length > 0 && (removeOps.some((o) => o.itemId === 'whole') || removeItems.some((id) => id !== 'mold' && !buildItems.includes(id)));
  if (removeOps.length && buildOps.length && separateRemoval) return 'combined';
  if (realScopes.length >= 2) {
    const craftOnly = realScopes.every((sc) => ['carpentry', 'window', 'repair'].includes(sc));
    if (craftOnly && realScopes.includes('carpentry')) return 'carpentry';
    return 'combined';
  }
  if (realScopes.length === 1) return tradeOfScope(realScopes[0]);
  if (buildScopes.length === 1) return tradeOfScope(buildScopes[0]);

  if (removeOps.length) {
    // 철거만 있는데 "새로" 같은 말 때문에 buildOps가 비어 있는 경우
    const items = removeOps.map((o) => o.itemId);
    const onlyBath = items.every((id) => ['bathroom', 'toilet', 'basin'].includes(id)) && items.some((id) => id === 'bathroom');
    if (onlyBath) return 'bathroom';
    return 'demolition';
  }

  // ⑤ 동작이 하나도 안 잡혔다 — 장소·품목 이름만으로 공종을 정한다 (상담 단계 문장)
  const idleScopes = unique(parsed.mentions.map((m) => m.item?.scope)).filter((s) => s && s !== 'repair' && s !== 'waste');
  if (idleScopes.length === 1) return idleScopes[0];
  if (idleScopes.length >= 2) return 'combined';
  if (spaces.has('bathroom')) return 'bathroom';
  if (spaces.has('kitchen')) return 'kitchen';
  return 'unclassified';
}

// ── Tier 1(요청서 라벨) 우선 ───────────────────────────────
// 손님이 요청서 칸에 직접 고른 분류는 "이 일을 시키는 이유"다. 자유 서술의 배경 설명은
// 이미 discourse.js가 걷어냈고, 그래도 남은 서술이 라벨과 다르면 서술의 **실행(설치·시공)** 만 본다.
//   · 라벨 '폐기물 처리' + 서술 '철거 후 도배까지' → 복합 (라벨이 도배를 지우면 안 된다)
//   · 라벨 '폐기물 처리' + 서술에 시공 없음 → 폐기물 단독
//   · 라벨 '철거' + 서술에 철거 품목·시공 없음 → 서술 판단을 따른다
function applyDeclared(trade, declared, parsed, mode) {
  if (!declared || trade === declared) return trade;
  // 사람만 보내는 요청(인력)·관공서 공고는 요청서 라벨보다 그 자체가 더 구체적인 의도다
  if (mode === 'labor' || mode === 'bid') return trade;
  const ops = parsed.ops.filter((o) => o.action);
  const buildScopes = unique(
    ops.filter((o) => o.action !== 'remove' && o.action !== 'collect' && !o.guessed).map((o) => tradeOfScope(o.scope))
  ).filter((s) => s && s !== 'waste');
  const removalItems = ops.filter((o) => o.action === 'remove' && o.itemId !== 'whole');

  if (declared === 'waste') return buildScopes.length ? 'combined' : 'waste';
  if (declared === 'demolition') {
    if (buildScopes.length) return trade; // 철거+시공은 복합·시공 그대로
    // 요청서가 철거라고 적었는데 본문만 폐기물로 읽혔다 — '폐기물만/먼저'라고 하지 않았으면 철거다.
    //  (2026-11-29 제보: '폐기물 처리 여부: 네'·'서비스 범위 … 폐기물 수거 차량 진입 가능'이
    //   철거 요청을 '폐기물 1톤 53만'으로 뒤집었다)
    if (trade === 'waste') {
      const wasteFirst = /(?:폐기물|집기|비품|스레기|스래기|살림)[^.\n]{0,10}(?:만|먼저|우선|부터)|(?:만|먼저|우선)\s*(?:폐기물|집기|비품|치워|수거|처리)/.test(
        parsed.foreground || parsed.text
      );
      if (!wasteFirst) return 'demolition';
    }
    // 본문이 더 좁은 공종(욕실 1칸·주방·창호…)으로 이미 정리했으면 그쪽이 맞다
    const finer = ['bathroom', 'kitchen', 'carpentry', 'window', 'tilewaterproof', 'electric', 'plumbing', 'repair'];
    if (removalItems.length && finer.includes(trade)) return trade;
    return removalItems.length ? 'demolition' : trade;
  }
  // 그 밖의 라벨 — 서술이 다른 시공을 둘 이상 말했으면 복합, 아니면 라벨을 따른다
  if (buildScopes.filter((s) => s !== declared).length >= 2) return 'combined';
  // 라벨이 도배인데 본문이 철거까지 말했으면 뜯는 일을 깎지 않는다 (라벨은 '주공종', 서술은 '함께 하는 일')
  if (removalItems.length || ops.some((o) => o.action === 'remove' && o.itemId === 'whole')) {
    // 다만 본문이 '철거'만이고 라벨이 그보다 좁은 공종(욕실 올수리·도배·타일…)이면 라벨이 주공종이다
    // ('욕실 1칸 올수리 / 철거 포함'이 '욕실 1칸 철거 80만'이 되던 것)
    if (trade === 'demolition' && !['combined', 'custom', 'waste', 'labor', 'demolition'].includes(declared)) return declared;
    return trade;
  }
  return declared;
}

// ── 규모 ─────────────────────────────────────────────────
function chooseSize(trade, parsed, ops, mode) {
  const f = parsed.facts;
  const tradeOps = ops.filter((o) => o.scope === trade || o.itemScope === trade);
  const pick = (itemIds, unitMap) => {
    for (const id of itemIds) {
      const op = tradeOps.find((o) => o.itemId === id && o.qty > 0);
      if (op) return { value: op.qty, unit: unitMap || UNIT_TO_SIZE[op.unit] || op.unit };
    }
    return null;
  };
  if (mode === 'labor' || trade === 'labor') {
    // 인원을 안 말했으면 1명은 가정이다 — 규모 미정으로 표시해 게이트가 막게 한다 (라운드12).
    // '용접공 1명 하루'처럼 모드는 일반이어도 공종이 인력이면 말한 인원이 규모다.
    return f.people ? { value: f.people, unit: '명' } : { value: 1, unit: '명', defaulted: true };
  }
  if (trade === 'demolition') {
    // 전체 선언(㎡ 포함)이면 규모는 선언 규모다 — 품목이 얹혀도 부분 규모로 줄지 않는다 (라운드30)
    if (wholeScopeDeclaration(parsed.text) > 0) {
      if (f.pyung > 0) return { value: f.pyung, unit: '평' };
      if (f.sqm > 0) return { value: f.sqm, unit: '㎡' };
    }
    // 부분 철거는 품목 수량이 규모, 전체 철거는 평수
    const partial = parsed.ops.some((o) => o.action === 'remove' && o.itemId !== 'whole' && itemById(o.itemId)?.partialId);
    if (partial && !f.wholeStrip) {
      if (f.pyung > 0) return { value: f.pyung, unit: '평' };
      const items = partialItems(parsed);
      const units = unique(items.map((i) => i.unit));
      if (units.length === 1) {
        const total = items.reduce((sum, i) => sum + (Number(i.qty) || 0), 0);
        return { value: Math.round(total * 10) / 10, unit: units[0] };
      }
      return { value: '', unit: '모름' };
    }
    if (f.pyung > 0) return { value: f.pyung, unit: '평' };
    if (f.sqm > 0) return { value: f.sqm, unit: '㎡' };
    return { value: '', unit: '평' };
  }
  if (trade === 'bathroom') {
    const kans = f.baths || pick(['bathroom'])?.value;
    // 칸수를 안 말했으면 1칸은 '추정'이다 — 확정처럼 표시하지 않는다
    return kans ? { value: kans, unit: '칸' } : { value: 1, unit: '칸', defaulted: true };
  }
  if (trade === 'kitchen') {
    const m = pick(['sink', 'counter', 'cabinet']);
    if (m && m.unit === 'm') return m;
    if (f.pyung > 0 && /주방|부엌/.test(f.text) === false) return { value: f.pyung, unit: '평' };
    return { value: 3.2, unit: 'm', defaulted: true };
  }
  if (trade === 'wallpaper') {
    if (f.pyung > 0) return { value: f.pyung, unit: '평' };
    const op = pick(['wallpaper', 'floor', 'woodFloor', 'decoTile', 'epoxy']);
    if (op && op.unit === '평') return op;
    if (f.sqm > 0) return { value: f.sqm, unit: '㎡' };
    return { value: 24, unit: '평', defaulted: true };
  }
  if (trade === 'window') {
    // 창호는 '몇 짝'이 규모다 — '창호 다섯짝'(정규화 뒤 5짝)을 면적 기본값으로
    // 내리면 규모 미정으로 막힌다 (라운드35 과차단). 짝·틀·개 수량을 규모로 읽는다.
    const pair = tradeOps.find((o) => o.qty > 0 && ['짝', '틀', '개'].includes(o.unit))
      || ops.find((o) => o.itemId === 'window' && o.qty > 0 && ['짝', '틀', '개'].includes(o.unit));
    if (pair) return { value: pair.qty, unit: '짝' };
  }
  if (trade === 'tilewaterproof' || trade === 'plaster' || trade === 'window' || trade === 'film' || trade === 'groundwork') {
    const op = tradeOps.find((o) => o.qty > 0 && ['㎡', '평', 'm'].includes(o.unit));
    if (op) return { value: op.qty, unit: op.unit };
    if (trade === 'film') {
      if (f.pyung > 0) return { value: f.pyung, unit: '평' };
      return { value: '', unit: '㎡', resolved: true };
    }
    if (f.sqm > 0) return { value: f.sqm, unit: '㎡' };
    if (f.pyung > 0) return { value: f.pyung, unit: '평' };
    const def = DEFAULT_SCALE[trade];
    return { value: def.value, unit: def.unit, defaulted: true };
  }
  if (trade === 'electric' || trade === 'plumbing') {
    const op = pick(trade === 'electric' ? ['light', 'outlet', 'panel'] : ['pipe', 'faucet', 'shower']);
    if (op && op.value > 0) return { value: op.value, unit: '개소' };
    if (f.pyung > 0) return { value: f.pyung, unit: '평' };
    return { value: 1, unit: '개소', defaulted: true };
  }
  if (trade === 'repair') {
    if (f.pyung > 0 && /도장|페인트|도색|탄성|발수|코팅|벽|천장/.test(f.text)) return { value: f.pyung, unit: '평' };
    if (f.sqm > 0) return { value: f.sqm, unit: '㎡' };
    const mesh = ops.find((o) => o.itemId === 'mosquito' && o.qty > 0);
    if (mesh) return { value: mesh.qty, unit: '개소' };
    const doorQty = f.doors || ops.find((o) => o.itemId === 'door' && o.qty > 0)?.qty;
    if (doorQty) return { value: doorQty, unit: '개소' };
    const anyQty = ops.find((o) => o.qty > 0 && o.action !== 'remove');
    if (anyQty) return { value: anyQty.qty, unit: '개소' };
    if (f.pyung > 0) return { value: f.pyung, unit: '평' };
    return { value: 1, unit: '개소', defaulted: true };
  }
  if (trade === 'waste') {
    if (f.tons > 0) return { value: f.tons, unit: '톤' };
    if (f.halfTruck) return { value: 0.5, unit: '톤' };
    // 양을 안 말했으면 1톤 1차는 가정이다 — 규모 미정으로 표시한다 (라운드12)
    return { value: 1, unit: '톤', defaulted: true };
  }
  if (trade === 'carpentry') {
    const part = parsePartition(parsed);
    if (part.meters) return { value: part.meters, unit: 'm' };
    const op = ops.find((o) => ['partition', 'insulation', 'molding'].includes(o.itemId) && o.qty > 0);
    if (op) return { value: op.qty, unit: op.unit === 'm' ? 'm' : 'm' };
    // '문 3개 교체' — 개수를 말했으면 그게 규모다 (라운드12 과차단 해소).
    // 예전에는 문 개수를 안 읽어 규모 미정으로 막혔다.
    const doorQty = f.doors || ops.find((o) => o.itemId === 'door' && o.qty > 0)?.qty;
    if (doorQty) return { value: doorQty, unit: '개소' };
    if (f.pyung > 0) return { value: f.pyung, unit: '평' };
    return { value: '', unit: 'm' };
  }
  if (trade === 'combined') {
    if (f.pyung > 0) return { value: f.pyung, unit: '평' };
    if (f.sqm > 0) return { value: f.sqm, unit: '㎡' };
    return { value: '', unit: '평' };
  }
  if (f.pyung > 0) return { value: f.pyung, unit: '평' };
  if (f.sqm > 0) return { value: f.sqm, unit: '㎡' };
  return { value: '', unit: '평' };
}

// 가벽(경량벽체) 길이·룸 수 — "8m 가벽으로 룸3개"
export function parsePartition(parsed) {
  const t = parsed.text;
  const meters = (/(\d+(?:\.\d+)?)\s*(?:m|미터)(?!\s*[2²])/.exec(t) || [])[1];
  const rooms = (/(?:룸|방)\s*(\d+)\s*(?:개|칸)/.exec(t) || [])[1];
  const doors = (/(?:문|도어)\s*(\d+)\s*(?:개|짝|틀)/.exec(t) || [])[1];
  return { meters: meters ? parseFloat(meters) : 0, rooms: rooms ? Number(rooms) : 0, doors: doors ? Number(doors) : 0 };
}

// ── 부분 철거 품목 ────────────────────────────────────────
const PARTIAL_DEFAULT = {
  sign: { qty: 1, unit: '개' }, sink: { qty: 1, unit: '개' }, builtin: { qty: 1, unit: '개' }, aircon: { qty: 1, unit: '대' },
  airconOutdoor: { qty: 1, unit: '대' }, partition: { qty: 3, unit: 'm' }, window: { qty: 1, unit: '짝' }, ceiling: { qty: 5, unit: '평' },
  deck: { qty: 1, unit: '식' }, furniture: { qty: 1, unit: '개' }, floor: { qty: 10, unit: '평' }, decoTile: { qty: 10, unit: '평' },
  woodFloor: { qty: 10, unit: '평' }, wallpaper: { qty: 15, unit: '평' }, bathroom: { qty: 1, unit: '칸' }, shelf: { qty: 1, unit: '개' },
  door: { qty: 1, unit: '개' }, lighting: { qty: 1, unit: '개' }, masonry: { qty: 1, unit: '개소' },
  molding: { qty: 10, unit: 'm' }, tile: { qty: 3, unit: '평' }, shoecabinet: { qty: 1, unit: '개' },
  bathtub: { qty: 1, unit: '개' }, showerbooth: { qty: 1, unit: '개' },
};

const ROOM_WORDS = /안방|거실|방\s*\d|방\s*하나|화장실|욕실|부엌|주방|베란다|발코니|현관|샷시|창호|싱크대|씽크대|선반|붙박이|문짝|에어컨|간판|등기구|분합창|조적|몰딩|걸레받이|신발장|타일|전등|조명/;
const AREA_ONLY_ITEMS = ['floor', 'wallpaper', 'woodFloor', 'decoTile', 'ceiling'];

function partialItems(parsed) {
  const out = [];
  const seen = new Set();
  const ids = parsed.ops.filter((o) => o.action === 'remove').map((o) => itemById(o.itemId)?.partialId).filter(Boolean);
  const allArea = ids.length > 0 && ids.every((id) => AREA_ONLY_ITEMS.includes(id));
  const wholePhrase = /원상복구|원복|올\s*철거|전체\s*해체|전부\s*철거/.test(parsed.text) || (/전체\s*철거/.test(parsed.text) && !allArea); // 원복 약어 포함 (라운드33)
  if (wholePhrase) return [];
  // 전체범위+품목 얹힘(라운드23) — 부분품목으로 축소하지 않는다
  if (wholeScopeAdditive(parsed.text)) return [];
  if (wholeNoSizeAdditive(parsed.text)) return []; // 규모 없는 전체+품목 (라운드34)
  // 개수까지 적어 준 물건(붙박이장 3개·샷시 2짝)은 그 물건만 뜯는 현장이다
  const countedObject = parsed.ops.some(
    (o) => o.action === 'remove' && o.qty > 0 && !AREA_ONLY_ITEMS.includes(itemById(o.itemId)?.partialId) && ['개', '대', '짝', 'm', '칸', '틀'].includes(o.unit)
  );
  // '학원 25평 칸막이 철거'처럼 장소+평수만 있고 방 이름이 없으면 건물 전체 철거다
  if (parsed.facts.pyung >= 6 && !ROOM_WORDS.test(parsed.text) && !allArea && !countedObject) return [];
  // 실외기를 뜯으면 벽걸이를 따로 세지 않는다
  const hasOutdoor = ids.includes('airconOutdoor');
  parsed.ops.forEach((o) => {
    if (o.action !== 'remove') return;
    const def = itemById(o.itemId);
    if (!def?.partialId) return;
    if (hasOutdoor && def.partialId === 'aircon') return;
    if (seen.has(def.partialId)) return;
    seen.add(def.partialId);
    const base = PARTIAL_DEFAULT[def.partialId] || { qty: 1, unit: '개' };
    // 문장에 적힌 수량만 쓴다 — 없으면 품목 표의 기본 수량
    let qty = o.qty > 0 ? o.qty : base.qty;
    // '칸막이 6개'는 6m가 아니라 칸막이 여섯 면(1면 3m)이다
    if (def.partialId === 'partition' && o.qty > 0 && o.unit === '개') qty = o.qty * 3;
    // 샷시는 '몇 짝'으로 센다 — 24평 같은 면적 숫자를 창 개수로 읽지 않는다
    if (def.partialId === 'window' && !(o.qty > 0 && ['짝', '개'].includes(o.unit))) qty = base.qty;
    // 면적 품목(장판·마루·벽지)은 ㎡로 말했으면 평으로 환산한다 ('마루 철거 54㎡')
    if (['floor', 'woodFloor', 'decoTile', 'wallpaper', 'ceiling'].includes(def.partialId) && o.qty > 0 && o.unit === '㎡') {
      qty = Math.round((o.qty / 3.3) * 10) / 10;
    }
    // 타일 철거는 평으로 센다 — ㎡로 말했으면 환산, 면적을 안 말했으면 기본값(아파트 평수를 쓰지 않는다)
    if (def.partialId === 'tile') qty = o.qty > 0 && o.unit === '㎡' ? Math.round((o.qty / 3.3) * 10) / 10
      : o.qty > 0 && o.unit === '평' && /타일[^,.]{0,4}\d+(?:\.\d+)?\s*평/.test(parsed.text) ? o.qty : base.qty;
    // 몰딩은 m로 센다 — 개수로 말한 숫자를 길이로 읽지 않는다
    if (def.partialId === 'molding' && !(o.qty > 0 && o.unit === 'm')) qty = base.qty;
    // 등기구는 개수로 센다 — 평수 숫자를 개수로 읽지 않는다
    if (def.partialId === 'lighting' && !(o.qty > 0 && ['개', '대'].includes(o.unit))) qty = base.qty;
    // "거실·안방 샷시" — 창은 방·베란다마다 하나씩이다
    if (def.partialId === 'window' && !(o.qty > 0 && ['짝', '개'].includes(o.unit))) {
      const rooms = (parsed.text.match(/거실|안방|작은방|큰방|아이방|베란다|발코니/g) || []).length;
      if (rooms > 1) qty = Math.min(6, rooms);
    }
    // 수량을 말하지 않아 기본값으로 잡았는지 표시 — 단일 면적 품목 게이트가 본다 (라운드18)
    const qtyExplicit = def.partialId === 'tile'
      ? (o.qty > 0 && o.unit === '㎡') || (o.qty > 0 && o.unit === '평' && /타일[^,.]{0,4}\d+(?:\.\d+)?\s*평/.test(parsed.text))
      : o.qty > 0 && ['개', '대', '짝', 'm', '칸', '틀', '평', '㎡', '개소'].includes(o.unit)
        && !(def.partialId === 'window' && !['짝', '개'].includes(o.unit))
        && !(def.partialId === 'molding' && o.unit !== 'm')
        && !(def.partialId === 'lighting' && !['개', '대'].includes(o.unit));
    out.push({ id: def.partialId, qty: Math.round(qty * 10) / 10, unit: base.unit, ...(qtyExplicit ? {} : { qtyDefaulted: true }) });
  });
  return out;
}

function itemUnitOfPartial(id) {
  const map = {
    sign: '개', sink: '개', builtin: '개', aircon: '대', airconOutdoor: '대', partition: 'm', window: '짝',
    ceiling: '평', deck: '식', furniture: '개', floor: '평', decoTile: '평', woodFloor: '평', wallpaper: '평',
    bathroom: '칸', shelf: '개', door: '개', lighting: '개', masonry: '개소', bathtub: '개', showerbooth: '개', molding: 'm', tile: '평', shoecabinet: '개',
  };
  return map[id] || '개';
}

// ── 세부 공종(복합) ──────────────────────────────────────
const SUB_SCOPE_OF = {
  demolition: 'demolition',
  wallpaper: 'wallpaper',
  bathroom: 'bathroom',
  kitchen: 'kitchen',
  tilewaterproof: 'tilewaterproof', // 라운드34: 복합 세부 공종으로 계산한다
  plaster: 'plaster',
  carpentry: 'carpentry',
  electric: 'electric',
  plumbing: 'plumbing',
  film: 'film',
  paint: 'paint',
  window: 'window',
  groundwork: 'groundwork',
  waste: 'demolition',
};

const FULL_PACKAGE = ['demolition', 'wallpaper', 'floor', 'bathroom', 'kitchen', 'entrance', 'plaster'];
function subScopesOf(parsed, trade, requestText = '') {
  const scopes = parsed.facts.fullInterior ? [...FULL_PACKAGE] : [];
  parsed.ops.forEach((o) => {
    if (o.action === 'remove') {
      scopes.push('demolition');
      const base = o.baseScope || o.itemScope;
      // 칸막이(가벽) 철거는 목공 시공이 아니다 — 복합에 목공을 얹으면
      // 가벽 신설 비용이 붙는다 (라운드34 홀드아웃 회귀)
      if (base && o.itemId !== 'partition' && ['groundwork', 'electric', 'plumbing', 'plaster', 'carpentry'].includes(base)) scopes.push(SUB_SCOPE_OF[base] || null);
      return;
    }
    else if (o.scope === 'wallpaper') {
      // 바닥만 새로 까는 일과 도배를 나눈다
      if (['floor', 'woodFloor', 'decoTile', 'epoxy'].includes(o.itemId)) scopes.push('floor');
      else scopes.push('wallpaper');
    } else if (o.scope === 'repair') scopes.push('paint');
    else scopes.push(SUB_SCOPE_OF[o.scope] || null);
  });
  parsed.mentions.forEach((m) => {
    if (m.item?.id === 'entrance' || m.item?.id === 'showcase') scopes.push('entrance');
  });
  if (/현관|중문|신발장/.test(requestText)) scopes.push('entrance');
  if (/바닥|장판|마루|데코타일/.test(requestText)) scopes.push('floor');
  const out = unique(scopes);
  return out;
}

// 복합 한쪽 누락 보완 (라운드34 P1-2) — '철거하고 목공 가벽까지', '도배 몰딩',
// '주방 교체하고 타일도'처럼 얹힌 시공 공종이 파서에서 제거 동작으로 전파되거나
// 언급으로만 남아 한쪽이 견적에서 사라졌다. 제거 동사가 붙은 얹힘(조명까지
// 떼어주세요)은 철거 범위로 두고, 시공 의도가 있는 얹힘만 복합 공종으로 올린다.
function additiveBuildScopes(text, trade, f) {
  const t = String(text || '');
  const out = [];
  const removed = (noun) => new RegExp(`(?:${noun})(?:\\s*벽)?(?:까지|도)?\\s*(?:같이|함께)?\\s*(?:철거|제거|뜯|떼|걷|벗|해체|허물|부수)`).test(t);
  if (trade === 'demolition' && f.pyung >= 6 && !wholeScopeFinishAdditive(t)) {
    if (/욕실|화장실/.test(t) && /리모델링|올\s*수리|올수리|교체|시공|새로/.test(t)) out.push('bathroom');
    if (/목공/.test(t) || ((/가벽|칸막이/.test(t)) && !removed('가벽|칸막이'))) out.push('carpentry');
    else if (/몰딩|걸레받이/.test(t) && !removed('몰딩|걸레받이')) out.push('carpentry');
    if (/전기|조명/.test(t) && !removed('조명|등기구')) out.push('electric');
    if (/창호|샷시/.test(t) && /교체|시공|설치|새로|까지/.test(t) && !removed('창호|샷시')) out.push('window');
    if (/타일/.test(t) && /시공|교체|붙여|까지|도\s*해/.test(t) && !removed('타일') && !/욕실|화장실/.test(t)) out.push('tilewaterproof');
  }
  // 평수 전체 철거가 선언됐는데 시공 공종이 이긴 경우 — 철거를 복합에 되살린다
  if (['bathroom', 'kitchen', 'wallpaper'].includes(trade) && wholeScopeDeclaration(t) > 0 && /철거|해체/.test(t)) out.push('demolition');
  if (trade === 'wallpaper' && /몰딩|걸레받이/.test(t) && !removed('몰딩|걸레받이')) out.push('carpentry');
  if (trade === 'kitchen' && /타일/.test(t) && /도|까지|하고|시공|교체|붙여/.test(t) && !removed('타일')) out.push('tilewaterproof');
  // 욕실 리모델링 + 도배 (라운드37) — '리모델링'이 동작 사전에 없어 욕실이
  // 뒤의 도배 동작에 묶여 도배만으로 열렸다(24평 105만). 욕실 공사를 말하고
  // 남기라는 말이 없으면 욕실을 복합에 되살린다. 칸수를 안 말한 경우도
  // 1칸 가정으로 계산하되 classify가 가정 안내를 낸다.
  if (trade === 'wallpaper' && /욕실|화장실/.test(t)
    && /리모델링|올\s*수리|올수리|공사|교체|시공/.test(t)
    && !/(?:욕실|화장실)(?:은|는|을|를)?\s*(?:그대로|유지|남겨|안\s*건드|기존)/.test(t)
    && !/도배\s*만/.test(t)) out.push('bathroom');
  // 주방 리모델링 + 도배 (라운드39 교차검수 P1) — 욕실+도배(라운드37)와 같은
  // 누락이 주방 쪽에도 있었다("주방 3.2m 리모델링하고 도배도"가 도배만 105만).
  if (trade === 'wallpaper' && /주방|부엌|싱크대/.test(t)
    && /리모델링|올\s*수리|올수리|공사|교체|시공/.test(t)
    && !/(?:주방|부엌|싱크대)(?:은|는|을|를)?\s*(?:그대로|유지|남겨|안\s*건드|기존)/.test(t)
    && !/도배\s*만/.test(t)) out.push('kitchen');
  // 철거 + 주방 시공 (라운드39) — "24평 철거하고 주방 3.2m 해주세요"는 주방
  // 길이를 말했는데 철거만으로 읽혔다. 길이·교체·리모델링 신호가 있고 주방을
  // 남기거나 뜯기만 한다는 말이 없을 때만 주방을 복합에 얹는다.
  if (trade === 'demolition' && f.pyung >= 6 && /주방|부엌|싱크대/.test(t)
    && (/리모델링|올\s*수리|올수리/.test(t)
      || /(?:주방|부엌|싱크대)[^,.]{0,14}(?:교체|시공|새로)/.test(t)
      || /(?:주방|부엌)\s*\d+(?:\.\d+)?\s*(?:m|미터)/.test(t))
    && !/(?:주방|부엌|싱크대)(?:은|는|을|를)?\s*(?:그대로|유지|남겨|안\s*건드|기존)/.test(t)
    && !/(?:주방|부엌|싱크대)[^,.]{0,10}철거\s*만/.test(t)) out.push('kitchen');
  if (trade === 'bathroom' && /주방|부엌|싱크대/.test(t)
    && (/교체|시공|새로/.test(t) || /(?:주방|부엌)\s*\d+(?:\.\d+)?\s*(?:m|미터)/.test(t)
      || /(?:주방|부엌)[^,.]{0,14}(?:리모델링|올\s*수리|올수리)/.test(t))
    && !/(?:주방|부엌|싱크대)(?:은|는|을|를)?\s*(?:그대로|유지|남겨|안\s*건드|기존)/.test(t)) out.push('kitchen');
  if (trade === 'kitchen' && /욕실|화장실/.test(t) && /리모델링|올\s*수리|올수리|교체|시공/.test(t)) out.push('bathroom');
  return unique(out);
}

export function buildJobSpec(rawText, { sheet = null, signals = null } = {}) {
  const text = String(rawText || '');
  // Tier 1(요청서 라벨·머리글) / Tier 2(자유 서술) — 양식이면 라벨이 확정 의도다
  const tiers = readTiers(text);
  let parsed = parseText(text);
  // 배경으로 본 구간에만 내용이 있었다면(“폐기물 처리 전에 견적만…”) 배경 판정을 접고 전문장으로 다시 읽는다
  if (parsed.background.spans.length && !parsed.ops.length && !parsed.mentions.length) {
    parsed = parseText(text, { ignoreBackground: true });
  }
  const requestText = parsed.foreground || parsed.text;
  const sig = signals || {};
  const mode = detectMode(parsed, sig, requestText);
  const narrativeTrade = chooseTrade(parsed, mode, requestText);
  let trade = applyDeclared(narrativeTrade, tiers.declaredTrade, parsed, mode);
  const f = parsed.facts;

  // '올수리'는 전체 인테리어다 — 단 "욕실 올수리"처럼 한 공간만 새로 하는 말이면 아니다.
  // 공간 이름이 리모델링 바로 앞에 붙으면(욕실 리모델링·주방 올수리) 그 공간
  // 공사다 — 칸수를 안 말했다고 집 전체(2,835만)로 올리지 않는다 (라운드37).
  const spaceScopedRemodel = (/(?:욕실|화장실|주방|부엌)\s*(?:전체\s*)?(?:\d+\s*칸|한\s*칸|두\s*칸|세\s*칸|\d+(?:\.\d+)?\s*(?:m|미터))?\s*(?:전체\s*)?(?:리모델링|올\s*수리|올수리)/.test(requestText)
    // 라운드311: '욕실 2개 리모델링'·'화장실 2곳 올수리'도 공간 공사다 (개·곳 표기)
    || /(?:욕실|화장실|주방|부엌)\s*\d+\s*(?:개|곳)\s*(?:전체\s*)?(?:리모델링|올\s*수리|올수리)/.test(requestText))
    && !/집\s*전체|전체\s*인테리어|전체\s*공사|풀\s*인테리어/.test(requestText);
  if (!f.fullInterior && /올\s*수리|올수리|리모델링/.test(requestText) && !spaceScopedRemodel
    && !/욕실\s*(?:1|한|두|2)|화장실\s*(?:1|한|두|2)|주방\s*만|부엌\s*만/.test(requestText)) {
    f.fullInterior = true;
    if (trade === 'unclassified') trade = 'combined';
  }
  // 라운드311: '32평 리모델링 주방 포함'·'인테리어 24평 화장실 포함'이 주방/욕실
  // 한 공종으로만 열려 전체 공사비가 빠지던 과소 차단. 평수를 말한 전체 선언이면
  // 세부 공종 언급이 있어도 복합이다 (공간 한정 리모델링은 위에서 제외).
  if ((f.fullInterior || (/인테리어/.test(requestText) && /포함|전체/.test(requestText)))
    && f.pyung >= 6 && !spaceScopedRemodel
    && ['bathroom', 'kitchen', 'wallpaper', 'tilewaterproof', 'unclassified'].includes(trade)) {
    f.fullInterior = true;
    trade = 'combined';
  }
  // '24평 전체 리모델링하고 도배도' — 전체 선언이 있는데 도배만으로 열리던
  // 과소 경로 (라운드37). 공간 전체(욕실 전체 리모델링)는 제외한다.
  if (/전체\s*(?:리모델링|올\s*수리|올수리)/.test(requestText)
    // 라운드311: '화장실 2칸 전체 리모델링'처럼 칸수가 끼어도 공간 전체 공사다
    && !/(?:욕실|화장실|주방|부엌)\s*(?:\d+\s*(?:칸|개|곳)\s*)?전체\s*(?:리모델링|올\s*수리|올수리)/.test(requestText)
    && ['wallpaper', 'bathroom', 'kitchen', 'tilewaterproof', 'unclassified'].includes(trade)) {
    f.fullInterior = true;
    trade = 'combined';
  }

  // 가벽(경량벽체) 요청 — 뜯는 말이 없으면 목공 현장이다
  const partInfo = parsePartition(parsed);
  const wantsPartition = /가벽|칸막이|경량\s*벽체|경량벽체|룸\s*(?:만들|나누)|방\s*(?:만들|나누)/.test(requestText);
  const removingPartition = parsed.ops.some((o) => o.itemId === 'partition' && o.action === 'remove');
  if (wantsPartition && !removingPartition && ['unclassified', 'demolition', 'carpentry'].includes(trade)) trade = 'carpentry';
  if (sig.partition && !sig.removal && ['unclassified', 'demolition', 'carpentry'].includes(trade)) trade = 'carpentry';

  // 욕실 한 칸을 올수리하며 타일·방수·도기를 말한 것은 복합이 아니라 욕실 공사다
  // 단 평수 전체 철거가 따로 선언된 현장은 욕실 공사로 내리지 않는다 (라운드34 P1-2:
  // '24평 철거하고 욕실 1칸 리모델링까지'가 욕실만으로 열려 철거비가 빠졌다)
  // 라운드311: 전체 인테리어 선언(fullInterior)이 있으면 욕실 언급만으로 강등하지
  // 않는다 — '32평 전체 리모델링 욕실 2개'가 욕실 2칸 778만으로 열리던 과소.
  if (trade === 'combined' && !f.fullInterior && /욕실|화장실/.test(requestText) && !(f.pyung >= 6 && wholeScopeDeclaration(requestText) > 0)) {
    const scopes = unique(parsed.ops.map((o) => (o.action === 'remove' ? 'demolition' : o.scope)));
    const bathFamily = scopes.every((sc) => ['bathroom', 'tilewaterproof', 'demolition', 'plumbing', 'repair'].includes(sc));
    if (bathFamily && scopes.some((sc) => sc === 'bathroom' || sc === 'tilewaterproof')) trade = 'bathroom';
  }

  // 누수로 천장을 뜯는 일은 평수 철거가 아니라 부분 수선이다
  if (['demolition', 'combined', 'repair'].includes(trade) && /누수|물\s*(?:이|가|좀)?\s*새/.test(requestText) && /천장/.test(requestText) && !f.pyung && !f.sqm) {
    trade = 'repair';
  }
  let size = chooseSize(trade, parsed, parsed.ops, mode);
  const isPartialDemo = trade === 'demolition' && !f.wholeStrip && parsed.ops.some((o) => o.action === 'remove' && itemById(o.itemId)?.partialId);
  if (!size.value && !size.resolved && trade !== 'unclassified' && trade !== 'waste' && !isPartialDemo) {
    const def = DEFAULT_SCALE[trade];
    if (def && !['carpentry', 'electric', 'plumbing', 'repair'].includes(trade)) size = { value: def.value, unit: def.unit, defaulted: true };
  }

  let subScopes = subScopesOf(parsed, trade, requestText);
  // 철거+욕실+주방처럼 복합이 이미 잡혔는데 한 공종이 파서에서 사라진 경우
  // (라운드37 — 욕실 올수리가 철거 동작에 묶여 주방만 남던 것) 얹힌 공종을
  // 복합에 되살린다. 남기라는 말이 있으면 되살리지 않는다.
  if (trade === 'combined' && subScopes.includes('demolition') && f.pyung >= 6) {
    if (!subScopes.includes('bathroom') && /욕실|화장실/.test(requestText)
      && /리모델링|올\s*수리|올수리|교체|시공|새로/.test(requestText)
      && !/(?:욕실|화장실)(?:은|는|을|를)?\s*(?:그대로|유지|남겨|안\s*건드|기존)/.test(requestText)) subScopes.push('bathroom');
    if (!subScopes.includes('kitchen') && /싱크대|주방|부엌/.test(requestText)
      && (/교체|시공|새로|리모델링|올\s*수리|올수리/.test(requestText)
        || /(?:주방|부엌)\s*\d+(?:\.\d+)?\s*(?:m|미터)/.test(requestText))
      && !/(?:싱크대|주방)(?:은|는|을|를)?\s*(?:그대로|유지|남겨|안\s*건드|기존)/.test(requestText)) subScopes.push('kitchen');
    if (!subScopes.includes('wallpaper') && /도배/.test(requestText)
      && !/도배(?:는|은|를|을)?\s*(?:안\s*해|그대로|유지|남겨)/.test(requestText)) subScopes.push('wallpaper');
  }
  const extraScopes = additiveBuildScopes(requestText, trade, f);
  if (extraScopes.length && trade !== 'combined' && ['demolition', 'wallpaper', 'kitchen', 'bathroom'].includes(trade)) {
    const base = trade;
    trade = 'combined';
    subScopes = unique([base, ...subScopes, ...extraScopes]);
    // 철거가 되살아난 복합은 규모가 칸·m이 아니라 평수다
    if (extraScopes.includes('demolition') && f.pyung > 0) size = { value: f.pyung, unit: '평' };
  }
  // 뜯는 품목이 정해져 있으면 부분 철거다 — '전체 철거'라는 말이 붙어도
  // 마감재 한 가지만(장판·데코타일·텍스)이면 그 면적만 뜯는 현장이다.
  const partial = trade === 'demolition' ? partialItems(parsed) : [];
  const demoOnly = isDemoOnlyText(requestText);

  // 현장 성격
  // 장소 추론은 place.js 단일 판정 (라운드32) — 오피스텔(애매)·모르는 업종은 ''로 두고
  // 답처럼 굳히지 않는다. classify가 placeInferred에만 넣는다.
  const inferredPlace = inferPlace(parsed.text);
  const place = inferredPlace === 'commercial' || inferredPlace === 'residential' ? inferredPlace : '';

  return {
    mode,
    trade,
    // 요청서 라벨로 정한 공종과, 자유 서술만으로 정했을 때의 공종 — 화면·시험이 둘을 비교해 설명한다
    declared: tiers.declaredTrade,
    narrativeTrade,
    tiers,
    // 요청서의 부속·조건 라벨 값 (폐기물 포함 여부·면적·현장 조건) — 공종은 정하지 않는다
    attributes: tiers.attributes,
    tradeLabel: SCOPE_LABEL[trade] || '',
    size,
    parsed,
    facts: f,
    partial,
    subScopes,
    demoOnly,
    place,
    partition: wantsPartition ? partInfo : null,
    // 설정 스위치·문서가 쓰는 플래그
    flags: {
      fullInterior: f.fullInterior,
      wholeStrip: f.wholeStrip,
      structural: f.structural,
      silk: f.silk,
      floorThick: f.floorThick,
      tile600: f.tile600,
      american: f.american,
      paintElastic: f.paintElastic,
      paintWater: f.paintWater,
      paintWall: f.paintWall,
      paintCeiling: f.paintCeiling,
      hood: f.hood,
      epoxy: f.epoxy,
      centralDoor: /중문|3연동/.test(parsed.text),
      mosquito: /방충망/.test(parsed.text),
      tileRemain: /덧방/.test(parsed.text),
      counterOnly: parsed.ops.some((o) => o.itemId === 'counter' && o.only),
      sinkOnly: parsed.ops.every((o) => o.itemId !== 'sink') && parsed.ops.some((o) => o.itemId === 'counter'),
      insulation: /이보드|단열|결로/.test(parsed.text),
      heating: /난방/.test(parsed.text),
      tileWithPlaster: /미장/.test(parsed.text) && /타일/.test(parsed.text),
    },
  };
}
