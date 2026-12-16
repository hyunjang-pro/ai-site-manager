// 장소 판정 단일화 (라운드32, crossreview-r31 P1) — 예전에는 classify(lexicon PLACES)·
// docs(gateCommercial)·pricing·subsidy(HOME/STORE_TEXT)·EstimateTab 복제본까지 최소
// 5곳이 각자 어휘 목록으로 판정해 서로 어긋났다. 오피스텔은 '오피스' 부분일치로 상가가
// 되고, 어휘 밖 업종(분식집·헬스장 등 35종 중 25종)은 "상가 아님"으로 통과했다.
//
// 원칙 셋:
//  1) 판정은 이 파일 한 곳에서만 한다. 다른 모듈은 resolvePlace/identifyGate만 본다.
//  2) 추론값(placeInferred)과 부모님이 답한 값(placeAnswer, 옛 c.place 포함)을 분리한다.
//     추론은 답처럼 굳지 않는다 — 답이 추론·노트 글자를 이기고, 추론만으로는
//     지원금 약속을 손님 문서에 싣지 않는다(상가 추론일 때만 표시, 모르면 표시 없음).
//  3) 모르는 업종·애매한 장소(오피스텔)는 "상가 아님"이 아니라 장소 질문으로 보낸다.
//     어휘를 늘리는 방식이 아니라 기본값을 바꾼 것이다.

// 상가 어휘 — 5곳 목록의 합집합. '오피스'는 오피스텔 부분일치를 끊는다(?!텔).
export const COMMERCIAL_TEXT =
  /상가|상점|매장|식당|음식점|카페|사무실|(?<!관리)사무소|오피스(?!텔)|근린|상업|학원|병원|의원|약국|공장|창고|숍|미용실|네일|편의점|호프|주점|베이커리|제과|마트|은행|노래방|가게|점포|피시방|PC방|당구장|세탁소|부동산|문구점|철물점/;
// 주거 어휘 — 오피스텔은 업무용일 수도 있어 여기 넣지 않는다(애매로 분리).
// '집' 단독은 분식집·집기 부분일치 때문에 쓰지 않는다.
export const RESIDENTIAL_TEXT =
  /아파트|주택|빌라|원룸|투룸|쓰리룸|단독|전원|농가|한옥|기숙사|주거|구옥/;

// 가구 전언의 목적지(카페·학원·창고…)가 현장 장소로 읽히지 않게 격리한다 (라운드26~27).
const TRANSFER_PLACE =
  /(?:창고|카페|식당|학원|성당|쉼터|사무실|세탁소|교회|절|어린이집|유치원)(?:로|으로|에|에서)?\s*(?:사장님|주인|선생님)?(?:이|가|은|는)?\s*(?:옮기|옮길|옮겨|보관|쌓아|넣어|둘|실어|가져|보내)[가-힣]*/g;

export function maskTransferPlaces(text = '') {
  return String(text || '').replace(TRANSFER_PLACE, '보관장소');
}

// 문장에서 장소를 추론한다. 답이 아니라 추론이다.
// 반환 kind: 'commercial' | 'residential' | 'ambiguous'(오피스텔 등) | 'unknown'
export function inferPlace(text = '') {
  const t = maskTransferPlaces(text);
  // 상가주택·근린상가처럼 상가가 섞인 건물은 상가로 본다 (기존 subsidy 규칙 유지)
  if (/상가주택|상가\s*건물|1층\s*상가|근린상가|상가\s*임대/.test(t)) return 'commercial';
  const commercial = COMMERCIAL_TEXT.test(t);
  const residential = RESIDENTIAL_TEXT.test(t);
  if (/오피스텔/.test(t)) {
    // 오피스텔은 용도가 갈린다 — 업무용·점포 사용이 명시되면 상가, 주거 사용이
    // 명시되면 주거, 그 외에는 묻지 않고 단정하지 않는다(장소 질문).
    if (/업무용|사무용|사무실로\s*(?:쓰|사용)|점포로\s*(?:쓰|사용)|상가로\s*(?:쓰|사용)/.test(t)) return 'commercial';
    if (/주거용|살던|거주|집으로\s*(?:쓰|사용)/.test(t)) return 'residential';
    if (commercial && !residential) return 'commercial';
    if (residential && !commercial) return 'residential';
    return 'ambiguous';
  }
  // 상가·주거 글자가 함께 있으면 기존 동작대로 상가를 우선한다(아파트 1층 상가 등).
  if (commercial) return 'commercial';
  if (residential) return 'residential';
  return 'unknown';
}

const validPlace = (v) => (v === 'commercial' || v === 'residential' ? v : '');

// 현장의 장소 판정 — 답(placeAnswer, 옛 저장값 c.place 포함)이 추론을 이긴다.
// classify가 자동으로 채우는 값은 placeInferred에만 들어가므로 답으로 굳지 않는다.
export function resolvePlace(c, extraText = '') {
  const answer = validPlace(c?.placeAnswer) || validPlace(c?.place);
  // extraText를 주면 그 본문(부정 절을 걷어낸 ownNotes 등)만 읽는다 — 원본 노트를
  // 다시 읽으면 걷어낸 부정·전언이 되살아난다.
  const text = (extraText
    ? [extraText, c?.spaceType, c?.placeText, c?.location]
    : [c?.notes, c?.rawInput, c?.spaceType, c?.placeText, c?.title, c?.location]
  ).filter(Boolean).join(' ');
  const inferred = validPlace(c?.placeInferred) || inferPlace(text);
  const kind = answer || (inferred === 'commercial' || inferred === 'residential' ? inferred : 'unknown');
  return {
    kind, // 'commercial' | 'residential' | 'unknown'
    answer, // 부모님이 답한 값 (''이면 아직 안 답함)
    inferred, // 추론값 ('ambiguous'/'unknown' 포함)
    ambiguous: !answer && inferred === 'ambiguous',
    source: answer ? 'answer' : kind !== 'unknown' ? 'inferred' : 'unknown',
    // 모르는 업종·오피스텔은 장소 질문으로 보낸다 (기본값 전환)
    needsQuestion: !answer && kind === 'unknown',
    isCommercial: kind === 'commercial',
    isResidential: kind === 'residential',
  };
}

// 원복 기준선 미확인 서명 — 기준선 답 없이 보내려면 지금 가격·규모에 대한
// 확인 서명이 있어야 하고, 가격·규모가 바뀌면 서명은 무효다. (docs가 재수출)
export function restoreAckSignature(c, calc) {
  return `restore|${Math.round(Number(calc?.clientPrice) || 0)}|${c?.sizeValue || ''}${c?.sizeUnit || ''}`;
}

// 식별 게이트 단일 판정 — docs(docGate)·EstimateTab(확인 카드)·budget(신호등)이
// 같은 값을 본다. 20평+ 철거에서 장소·폐기물·지원금·원복 기준선 축 중 무엇을
// 꼭 물어야 하는지 정한다.
//
// 라운드33 (identification-questions-2026-12-16 P1-1·3, P2-6):
//  - 범위 답(집기만/마감만/뜯기만/복구까지)은 폐기물·지원금 게이트를 면제하지
//    않는다. 서로 다른 축이다. 면제는 장소 축에만 남긴다(범위를 알면 장소는
//    덜 중요 — 단 '아직 몰라요'로 답한 장소는 면제하지 않는다).
//  - 품목만 철거(partial)는 범위 자체가 품목 한정이라 기존대로 면제한다.
//  - '아직 몰라요'(unknown)는 답으로 저장되지만 꼭 축에서는 발송을 막는다.
//    추측으로 눌러 금액을 확정하는 것보다 막고 물어볼 문자를 주는 쪽이 낫다.
//  - 원복 기준선은 '원상복구' 단어가 없어도 복구 범위가 확정되면 꼭 묻는다.
export function identifyGate(c, trade, calc = null) {
  const v = parseFloat(c?.sizeValue) || 0;
  const pyung = v > 0 ? (c?.sizeUnit === '㎡' ? v / 3.3 : c?.sizeUnit === '평' ? v : 0) : 0;
  const place = resolvePlace(c);
  const durationShort = ['oneDay', 'twoDay'].includes(c?.demolition?.durationKind);
  const partialMode = c?.demolition?.mode === 'partial' || calc?.demolitionKind === 'partial';
  const scopeIdentified = c?.demolition?.scopeConfirmed === true || partialMode;
  const base = trade === 'demolition' && pyung >= 20 && !partialMode;
  const wasteAnswered = c?.survey?.wasteExcluded === true || c?.survey?.wasteIncluded === true;
  const subsidyAnswered = ['gross', 'net', 'none'].includes(c?.survey?.subsidyBasis);
  const unknown = {
    place: c?.placeAnswer === 'unknown',
    scope: c?.demolition?.scopeKind === 'unknown',
    waste: c?.survey?.wasteBasis === 'unknown',
    subsidy: c?.survey?.subsidyBasis === 'unknown',
    baseline: c?.demolition?.restoreBaseline === 'unknown',
    duration: c?.demolition?.durationKind === 'unknown',
    breaking: c?.demolition?.breaking === 'unknown',
  };
  // 원복 기준선 게이트 — 원복 문장이거나 복구 범위가 확정된 현장.
  // 범위를 복구 아닌 쪽으로 확인한 현장은 기준선이 필요 없다.
  const restoreWord = /원상복구|원복/.test(`${c?.notes || ''} ${c?.rawInput || ''}`);
  const restoreScopeOther = c?.demolition?.scopeConfirmed === true
    && ['fixture', 'finish', 'strip', 'partial'].includes(c?.demolition?.scopeKind);
  const baselineAnswered = ['fixture', 'finish'].includes(c?.demolition?.restoreBaseline);
  const baselineAcked = !baselineAnswered
    && c?.demolition?.restoreBaselineAck === restoreAckSignature(c, calc);
  const baselineGate = trade === 'demolition' && !partialMode && !restoreScopeOther
    && (restoreWord || (c?.demolition?.scopeConfirmed === true && c?.demolition?.scopeKind === 'restore'))
    && !baselineAnswered && !baselineAcked;
  return {
    pyung,
    place,
    durationShort,
    scopeIdentified,
    partialMode,
    unknown,
    wasteAnswered,
    subsidyAnswered,
    baselineAnswered,
    baselineAcked,
    baselineGate,
    // 모르는 업종·오피스텔 — 장소부터 묻는다. 범위 확인 시 면제(장소 축만),
    // 단 '아직 몰라요' 답은 면제하지 않는다.
    placeGate: base && (unknown.place || (place.needsQuestion && !scopeIdentified)),
    // 폐기물 축: 상가(답·추론)이거나 하루/이틀 저가 프로필일 때. 주거 무응답은
    // 면제(기존). 범위 답과 무관하게 유지한다.
    wasteGate: base && !wasteAnswered && (place.isCommercial || durationShort),
    // 지원금 축: 상가로 판정된 현장만. 주거·모르는 장소에는 점포철거비를 묻지 않는다.
    subsidyGate: base && !subsidyAnswered && place.isCommercial,
  };
}

// 신호등 초록 강등 사유 (라운드33 P1-2) — 꼭 축 무답/모름·범위 미확인·규모
// 미정이면 세 신호등(2단계·4단계·AI) 모두 초록을 주지 않는다. 발송이 막힌
// 상태에서 "이 금액으로 보내도 좋습니다"가 뜨는 모순을 없앤다.
export function identifyBlockers(c, calc) {
  const trade = calc?.trade || c?.trade;
  if (trade !== 'demolition') {
    return calc?.sizeUnknown ? ['규모가 아직 정해지지 않았어요 — 규모를 확인한 뒤 금액을 확정하세요.'] : [];
  }
  const g = identifyGate(c, trade, calc);
  const reasons = [];
  if (calc?.sizeUnknown) reasons.push('규모가 아직 정해지지 않았어요 — 몇 평인지 확인한 뒤 금액을 확정하세요.');
  if (g.placeGate) reasons.push(g.unknown.place
    ? '가게인지 집인지 아직 몰라요 — 장소를 확인한 뒤 보내세요.'
    : '가게인지 집인지 아직 확인되지 않았어요 — 장소 질문에 답해 주세요.');
  if (!g.scopeIdentified && (calc?.calibrationVersion || 1) >= 2) {
    reasons.push(g.unknown.scope
      ? '어디까지 해드리는 일인지 아직 몰라요 — 범위를 확인한 뒤 금액을 확정하세요.'
      : '철거 범위 확인 전 금액이에요 — 뜯기만인지 복구까지인지 먼저 확인하세요.');
  }
  if (g.baselineGate) reasons.push(g.unknown.baseline
    ? '원래대로 돌려놓을 기준을 아직 몰라요 — 임대인 기준을 확인한 뒤 보내세요.'
    : '원복 기준이 아직 정해지지 않았어요 — 설비까지인지 마감까지인지 답해 주세요.');
  else if (g.baselineAcked) reasons.push('원복 기준을 모른 채 이 금액으로 보내는 상태예요 — 나중에 금액이 바뀔 수 있어요.');
  if (g.wasteGate) reasons.push(g.unknown.waste
    ? '뜯은 쓰레기(폐기물)를 누가 치우는지 아직 몰라요 — 폐기물 포함으로 계산 중이라 확인하면 금액이 바뀔 수 있어요.'
    : '폐기물까지 맡는지 아직 확인되지 않았어요 — 폐기물 질문에 답해 주세요.');
  if (g.subsidyGate) reasons.push(g.unknown.subsidy
    ? '손님이 지원금을 받는지 아직 몰라요 — 확인한 뒤 견적서 표시를 정하세요.'
    : '지원금 표시 방식이 아직 확인되지 않았어요 — 지원금 질문에 답해 주세요.');
  return reasons;
}
