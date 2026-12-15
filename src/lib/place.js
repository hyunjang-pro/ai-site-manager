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

// 식별 게이트 단일 판정 — docs(docGate)와 EstimateTab(확인 카드)이 같은 값을 본다.
// 20평+ 철거에서 폐기물·지원금·장소 축 중 무엇을 꼭 물어야 하는지 정한다.
// 범위를 확인한 현장(집기만·마감만·뜯기만·복구까지)은 범위 자체가 식별이라 면제.
export function identifyGate(c, trade, calc = null) {
  const v = parseFloat(c?.sizeValue) || 0;
  const pyung = v > 0 ? (c?.sizeUnit === '㎡' ? v / 3.3 : c?.sizeUnit === '평' ? v : 0) : 0;
  const place = resolvePlace(c);
  const durationShort = ['oneDay', 'twoDay'].includes(c?.demolition?.durationKind);
  const scopeIdentified = c?.demolition?.scopeConfirmed === true
    || c?.demolition?.mode === 'partial'
    || calc?.demolitionKind === 'partial';
  const base = trade === 'demolition' && pyung >= 20 && !scopeIdentified;
  const wasteAnswered = c?.survey?.wasteExcluded === true || c?.survey?.wasteIncluded === true;
  const subsidyAnswered = ['gross', 'net', 'none'].includes(c?.survey?.subsidyBasis);
  return {
    pyung,
    place,
    durationShort,
    scopeIdentified,
    // 모르는 업종·오피스텔 — 장소부터 묻는다. 답하면 상가일 때만 지원금 축이 선다.
    placeGate: base && place.needsQuestion,
    // 폐기물 축: 상가(답·추론)이거나 하루/이틀 저가 프로필일 때. 주거 무응답은 면제(기존).
    wasteGate: base && !wasteAnswered && (place.isCommercial || durationShort),
    // 지원금 축: 상가로 판정된 현장만. 주거·모르는 장소에는 점포철거비를 묻지 않는다.
    subsidyGate: base && !subsidyAnswered && place.isCommercial,
  };
}
