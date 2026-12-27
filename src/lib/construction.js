// 시공 식별 질문의 상태·전환 규칙 (라운드34 교차검수 P1).
// EstimateTab 버튼, classify의 자연 문장 반영, pricing의 세부 범위 판단이
// 같은 정의를 본다. 예전에는 버튼마다 patch 모양이 달라 덧방+올수리 동시
// 하이라이트, 도기만 모드의 죽은 포함 토글, 모드를 오갈 때 남는 프리미엄·
// 부분방수·제외 플래그 같은 상태 이월이 생겼다.

import { kitchenDemoOnly } from './scope.js';

const clean = (text) => String(text || '').toLowerCase().replace(/\s+/g, ' ');

// "도기만 교체, 타일은 그대로요" — 타일을 남긴다는 말은 도기만과 모순이 아니다.
// 타일 교체·시공·덧방·철거처럼 타일 공사를 한다는 말이 있을 때만 도기만이 아니다.
// "양변기·세면대만"은 도기 풀세트(거울장·천장·환풍까지)가 아니라 그 두 개만이라
// 라운드37부터 singleFixtureOf가 따로 읽는다 (예전에는 풀세트 186만으로 열렸다).
export function isFixtureOnlyText(text = '') {
  const t = clean(text);
  const fixtureOnly = /도기\s*만/.test(t);
  if (!fixtureOnly) return false;
  if (/올수리|올\s*수리|리모델링|전체\s*(?:교체|철거|공사)/.test(t)) return false;
  // 타일 공사를 긍정으로 말한 경우만 막는다. "타일은 그대로/안 건드려요/
  // 타일 공사는 안 해요" 같은 유지·부정은 통과시킨다.
  const tileWork = /타일(?:은|는|을|를|도)?\s*(?:교체|시공|덧방|철거|해체|새로|붙이|갈아|바꾸)/.test(t)
    || /(?:새\s*)?타일\s*(?:로|으로)\s*(?:교체|시공|바꾸)/.test(t)
    || /덧방/.test(t)
    || /방수\s*(?:공사|시공|해\s*주세요|해주세요|까지)/.test(t);
  return !tileWork;
}

// 변기만·세면대만·변기+세면대만 단독 교체 (라운드37).
// 근거: 자재 양변기 25만·세면대 20만은 A등급 줄단위 견적 3건(X3-002·X4-021·
// X2-F08)과 단가 DB(BTH-TOILET 25만·BTH-BASIN 20만)가 일치한다. 설치는
// 설비공 일당 32만(BTH-PLUMBER·X4-003 설비공 2일 64만)의 반일, 기존 도기
// 반출 5만/칸은 도기만 모드와 같은 값이다. 단독 교체 총액 실사례는 풀에 없어
// 자재 등급이 다르면(저가형·직접 구매) 금액이 달라진다는 안내를 함께 낸다.
// 다른 공사(타일·도배·싱크대 등)가 섞이거나 철거만 말하면 단독 모델이 아니다.
const KOR_QTY = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6 };
export function singleFixtureOf(text = '', opts = {}) {
  const t = clean(text);
  // 라운드504: 동사 없는 bare 품목("욕실 변기"·"세면대")이 욕실 전체
  // 389만·부분수선으로 열렸다. 욕조 bare(475)와 같은 단독 교체로 읽는다.
  const bareFixture = /^\s*(?:[가-힣]{2,6}\s+)?(?:양변기|변기|세면대|세면기)\s*(?:\d+\s*개)?\s*$/.test(t); // 라운드526: 드레스룸 변기 등 공간 접두 허용
  if (!bareFixture && !/교체|설치|갈아|바꾸|바꿔|바꿀|새로|새\s*걸로|새것/.test(t)) return null;
  if (/리모델링|올\s*수리|올수리|덧방|도기\s*만/.test(t)) return null;
  if (/철거하고[^,.]{0,24}새로|철거\s*후[^,.]{0,16}(?:새로|시공)/.test(t)) return null; // 라운드681 욕실 철거+새로=리모델링
  // 타일·방수 공사를 긍정으로 말하면 단독이 아니다 ("타일은 그대로"는 통과)
  if (/타일(?:은|는|을|를|도)?\s*(?:교체|시공|덧방|철거|해체|새로|붙이|갈아|바꾸)|방수\s*(?:공사|시공|해\s*주세요|해주세요|까지)/.test(t)) return null;
  if (/거울장|거울\s*수납장|돔천장|천장\s*교체|욕조|샤워부스|젠다이|파티션/.test(t)) return null;
  // 복합 현장에서는 도배·싱크대 같은 다른 공종이 함께 있어도 욕실 세부 범위는
  // 단독 도기다 (라운드37 — 도배+변기만이 욕실 올수리로 열리던 것).
  if (!opts.allowOtherScopes && /도배|장판|싱크대|창호|샷시|필름|몰딩/.test(t)) return null;
  if (/수전[^,.]{0,8}(?:교체|설치|갈아|바꾸|새로)/.test(t)) return null;
  const toiletOnly = /(?:양변기|변기)\s*(?:\d+\s*개|한\s*개|두\s*개|세\s*개|네\s*개)?\s*만/.test(t)
    || /(?:양변기|변기)[^,.]{0,10}세면(?:대|기)\s*만/.test(t);
  const basinOnly = /세면(?:대|기)\s*(?:\d+\s*개|한\s*개|두\s*개|세\s*개|네\s*개)?\s*만/.test(t)
    || /세면(?:대|기)[^,.]{0,10}(?:양변기|변기)\s*만/.test(t);
  // '만'이 없어도 품목+교체만 말한 문장은 단독 교체다 ("욕실 1칸 변기 교체"가
  // 부분 수선 자재 5만으로 열리던 것). 다른 공사가 섞이면 위에서 이미 걸러진다.
  const toiletMention = /양변기|변기/.test(t);
  const basinMention = /세면대|세면기/.test(t);
  if (!toiletOnly && !basinOnly && !toiletMention && !basinMention) return null;
  // 반대쪽 도기를 남긴다고 했으면 그쪽은 교체 대상이 아니다
  // 라운드655: '변기 교체 안 하고 세면대만'이 둘 다 교체(101만)로 열렸다 —
  // 교체 부정도 남기는 것으로 읽는다.
  const toiletKeep = /(?:양변기|변기)(?:은|는|을|를)?\s*(?:교체\s*)?(?:그대로|유지|남겨|안\s*건드|기존|안\s*(?:하고|해요|합니다|바꾸|갈아)|빼고|제외)/.test(t);
  const basinKeep = /세면(?:대|기)(?:은|는|을|를)?\s*(?:교체\s*)?(?:그대로|유지|남겨|안\s*건드|기존|안\s*(?:하고|해요|합니다|바꾸|갈아)|빼고|제외)/.test(t);
  // 반대쪽을 '도'로 얹어 교체까지 말하면 '만' 한정을 뒤집는다 (라운드39 교차검수
  // P1 — "변기만 교체하고 세면대도 교체"가 변기만 71만으로 열리던 과소).
  const toiletAdd = /(?:양변기|변기)도[^,.]{0,10}(?:교체|설치|갈아|바꾸|바꿔|새로)/.test(t);
  const basinAdd = /세면(?:대|기)도[^,.]{0,10}(?:교체|설치|갈아|바꾸|바꿔|새로)/.test(t);
  const wantToilet = (toiletOnly || toiletMention) && !toiletKeep && (toiletOnly || !basinOnly || toiletAdd);
  const wantBasin = (basinOnly || basinMention) && !basinKeep && (basinOnly || !toiletOnly || basinAdd);
  if (!wantToilet && !wantBasin) return null;
  const fixture = wantToilet && wantBasin ? 'both' : wantToilet ? 'toilet' : 'basin';
  // 개수: 품목 뒤 개수가 우선, 없으면 욕실 칸수, 둘 다 없으면 1개 함의
  // 라운드313: '변기 교체 3개'처럼 품목과 개수 사이에 동사가 있으면 개수가
  // 소실돼 1개 가격·제목으로 나가던 것 (라운드304 방문 개수와 같은 패턴)
  const qtyM = t.match(/(?:양변기|변기|세면대|세면기)\s*(?:교체|설치|갈아|바꾸|새로)?\s*(\d+|한|두|세|네|다섯|여섯)\s*개/);
  const kansM = t.match(/(?:욕실|화장실)[^,.]{0,6}?(\d+|한|두|세|네)\s*칸/)
    || t.match(/(\d+|한|두|세|네)\s*칸\s*(?:욕실|화장실)/);
  const toNum = (v) => (v ? (KOR_QTY[v] || Number(v) || 0) : 0);
  const qty = toNum(qtyM?.[1]);
  const kans = toNum(kansM?.[1]);
  const count = qty || kans || 1;
  if (!(count >= 1 && count <= 20)) return null;
  return { fixture, count, implied: !qty && !kans };
}

// 샤워부스·욕조 단독 설치/교체 (라운드314) — 품목 하나가 욕실 1칸 올수리
// 389만으로 열리던 과대. 타일 공사·리모델링·다른 도기가 섞이면 단독이 아니다.
export function singleBathItemOf(text = '') {
  const t = clean(text);
  // 라운드475: 동사 없는 bare 품목("욕실 욕조"·"욕조")도 단독 교체로 읽는다.
  // 공간명+품목만 말했는데 욕실 전체 389만으로 열리던 과대였다.
  const bareItem = /^\s*(?:욕실|화장실)?\s*(?:욕조|샤워\s*부스|샤워부스)\s*(?:\d+\s*개)?\s*$/.test(t);
  if (!bareItem && !/교체|설치|갈아|바꾸|바꿔|바꿀|새로|새\s*걸로|새것/.test(t)) return null;
  if (/철거|해체|리모델링|올\s*수리|올수리|덧방|도기\s*만/.test(t)) return null;
  if (/타일(?:은|는|을|를|도)?\s*(?:교체|시공|덧방|철거|해체|새로|붙이|갈아|바꾸)|방수\s*(?:공사|시공|해\s*주세요|해주세요|까지)/.test(t)) return null;
  if (/변기|세면대|세면기|수전|거울장|돔천장|젠다이|도배|장판|싱크대|창호|샷시/.test(t)) return null;
  const booth = /샤워\s*부스|샤워부스/.test(t);
  const tub = /욕조/.test(t);
  if (booth === tub) return null; // 둘 다면 단독 품목이 아니다
  const item = booth ? '샤워\\s*부스' : '욕조';
  const qtyM = t.match(new RegExp(`(?:${item})\\s*(?:교체|설치|갈아|바꾸|새로)?\\s*(\\d+|한|두|세|네|다섯|여섯)\\s*개`));
  const kansM = t.match(/(?:욕실|화장실)[^,.]{0,6}?(\d+|한|두|세|네)\s*칸/)
    || t.match(/(\d+|한|두|세|네)\s*칸\s*(?:욕실|화장실)/);
  const toNum = (v) => (v ? (KOR_QTY[v] || Number(v) || 0) : 0);
  const qty = toNum(qtyM?.[1]);
  const kans = toNum(kansM?.[1]);
  const count = qty || kans || 1;
  if (!(count >= 1 && count <= 20)) return null;
  return { fixture: booth ? 'showerbooth' : 'bathtub', count, implied: !qty && !kans };
}

export function isTileOnlyText(text = '') {
  const t = clean(text);
  if (!/타일\s*만/.test(t)) return false;
  // "하나는 타일만, 하나는 올수리"는 혼합이라 타일만 단일 모드가 아니다.
  if (/하나는[^.\n]{0,24}타일/.test(t) && /올수리|올\s*수리|전체/.test(t)) return false;
  return true;
}

export function isCounterOnlyText(text = '') {
  const t = clean(text);
  const sinkAndCounter = /(?:싱크대|씽크대)\s*(?:\+|랑|와|과|및|,|·)\s*(?:인조대리석\s*)?상판|상판\s*(?:\+|랑|와|과|및|,|·)\s*(?:싱크대|씽크대)/.test(t);
  return /상판/.test(t)
    && /교체|갈아|바꾸|바꿔|새/.test(t)
    && !sinkAndCounter
    && !/상판까지|상판도|상판\s*포함|상부장|하부장|싱크대\s*(전체|통째)|싱크대.{0,6}전부/.test(t)
    && (/상판\s*만/.test(t) || !/싱크대|씽크대/.test(t)
      || /(?:싱크대|씽크대)\s*(?:인조대리석\s*)?상판/.test(t)
      || /싱크대[^,.]{0,8}(?:그대로|유지|재사용|기존)/.test(t));
}

// 사다리차를 세울 수 없다는 선언. "필요 없어요"나 가능 여부 질문은 선언이 아니다.
export function isLadderBlockedText(text = '') {
  const t = clean(text);
  if (!/사다리차/.test(t)) return false;
  return /사다리차[^,.]{0,16}?(?:진입\s*(?:불가|안\s*돼|안\s*되|못)|설치\s*(?:불가|못)|못\s*(?:들어|세워|들어가|올라)|들어오지\s*못|세울\s*수\s*없|설치할\s*수\s*없|진입이\s*안|못\s*씁니다|사용\s*(?:불가|못))/.test(t)
    || /(?:진입|설치)\s*불가[^,.]{0,10}?사다리차/.test(t);
}

export function effectiveBathroomMode(c) {
  // 질문에서 방식을 답했으면 그 답이 원문보다 우선한다 — "변기만" 글에서
  // 올수리 버튼을 눌러도 원문이 단독 모드로 되살리면 안 된다 (라운드37).
  if (c?.bathroom?.methodAnswered === true) {
    if (['singleFixture', 'fixtureOnly', 'tileOnly'].includes(c?.bathroom?.mode)) return c.bathroom.mode;
    if (c?.bathroom?.method === 'overlay' || c?.tileRemain) return 'overlay';
    return 'full';
  }
  if (c?.bathroom?.mode === 'singleFixture') return 'singleFixture';
  if (c?.bathroom?.mode === 'fixtureOnly') return 'fixtureOnly';
  if (c?.bathroom?.mode === 'tileOnly') return 'tileOnly';
  const notes = `${c?.notes || ''} ${c?.supplement || ''}`;
  if (singleFixtureOf(notes) || singleBathItemOf(notes)) return 'singleFixture';
  if (isFixtureOnlyText(notes)) return 'fixtureOnly';
  if (isTileOnlyText(notes)) return 'tileOnly';
  if (c?.bathroom?.method === 'overlay' || c?.tileRemain) return 'overlay';
  return 'full';
}

export function effectiveWallpaperTier(c) {
  const tier = c?.wallpaper?.baseTier;
  return ['mid', 'full'].includes(tier) ? tier : 'basic';
}

function hasWallpaperQuestion(c, trade) {
  const scopes = Array.isArray(c?.subScopes) ? c.subScopes : [];
  const notesText = `${c?.notes || ''} ${c?.rawInput || ''}`;
  return (trade === 'wallpaper' || scopes.includes('wallpaper')) && /도배|벽지|실크|합지/.test(notesText);
}

function hasBathroomQuestion(c, trade) {
  const scopes = Array.isArray(c?.subScopes) ? c.subScopes : [];
  return trade === 'bathroom' || scopes.includes('bathroom');
}

// 철거+욕실 복합에서 욕실 철거비가 전체 철거와 겹칠 수 있는 상태인지.
export function sharedDemolitionApplicable(c, trade) {
  const scopes = Array.isArray(c?.subScopes) ? c.subScopes : [];
  if (trade !== 'combined' || !scopes.includes('demolition') || !scopes.includes('bathroom')) return false;
  const mode = effectiveBathroomMode(c);
  if (!['full', 'tileOnly'].includes(mode)) return false;
  // 철거 제외로 계산 중이어도 공유 답이 없으면 왜 뺐는지 확인이 필요하다.
  // (답한 것에서 되돌렸을 때 질문이 사라지지 않게 한다.)
  return true;
}

// 철거+주방 복합에서 기존 싱크대 철거·반출비(45만)가 전체 철거와 겹칠 수
// 있는 상태인지 (라운드37 — 욕실 공유 질문과 같은 방식). 상판만 교체는
// 반출비가 10만이라 이 질문의 대상이 아니다.
export function sharedKitchenDemolitionApplicable(c, trade) {
  const scopes = Array.isArray(c?.subScopes) ? c.subScopes : [];
  if (trade !== 'combined' || !scopes.includes('demolition') || !scopes.includes('kitchen')) return false;
  if (c?.kitchen?.mode === 'counterOnly' || isCounterOnlyText(`${c?.notes || ''} ${c?.supplement || ''}`)) return false;
  if (c?.kitchen?.scope === 'demo') return false;
  return true;
}

// 포함 토글이 실제로 가격을 바꾸는 축만 돌려준다 (죽은 토글 제거).
// 라운드74: 올수리 폐기물은 '철거 및 폐기' 줄(80만/칸)에 이미 들어 있어
// 폐기물 토글이 금액을 바꾸지 못했다(죽은 토글). 올수리는 철거·폐기 한 축과
// 방수 축만 묻고, 타일만은 기존 타일 해체(45만/칸)와 폐기물(12만/칸)이
// 따로 가격을 바꾸므로 둘 다 묻는다.
export function applicableBathroomIncludes(c) {
  const mode = effectiveBathroomMode(c);
  if (mode === 'full') return ['demolition', 'waterproof'];
  if (mode === 'tileOnly') return ['demolition', 'waste'];
  return ['waste'];
}

// 포함 축 이름 — 방식마다 같은 플래그의 뜻이 다르다 (라운드74).
export function bathroomIncludeLabel(c, key) {
  const mode = effectiveBathroomMode(c);
  if (key === 'demolition') return mode === 'tileOnly' ? '기존 타일 해체' : '철거·폐기물';
  if (key === 'waterproof') return '방수';
  return '폐기물 반출';
}

const TIER_LABEL = { basic: '기본 바탕', mid: '띄움·부직포 바탕', full: '풀공정 초배' };
const MODE_LABEL = { full: '올수리', overlay: '덧방', tileOnly: '타일만 교체', fixtureOnly: '도기만 교체', singleFixture: '변기·세면대만 교체' };
const includeKey = { demolition: 'includeDemolition', waterproof: 'includeWaterproof', waste: 'includeWaste' };

// 시공 질문 그룹(개수·배지용)과 답한 것 목록(되돌리기용)을 한곳에서 만든다.
// 기본값으로 계산 중이어도 답한 것으로 치지 않는다 — answered 플래그가 있어야
// 답한 것이다. 자연 문장으로 확정된 경우 classify가 answered를 세운다.
export function constructionQuestions(c, trade = c?.trade) {
  const hasWall = hasWallpaperQuestion(c, trade);
  const hasBath = hasBathroomQuestion(c, trade);
  const groups = [];
  const answered = [];
  if (hasWall) {
    const tierAnswered = c?.wallpaper?.baseTierAnswered === true;
    groups.push({ id: 'wallpaperBase', label: '도배 바탕', answered: tierAnswered });
    if (tierAnswered) answered.push({ id: 'wallpaperBase', axis: '도배 바탕', label: TIER_LABEL[effectiveWallpaperTier(c)] });
    if (c?.wallpaper?.moldRemoval === true) answered.push({ id: 'wallpaperMold', axis: '곰팡이 제거', label: '있음' });
  }
  if (hasBath) {
    const mode = effectiveBathroomMode(c);
    const methodAnswered = c?.bathroom?.methodAnswered === true;
    groups.push({ id: 'bathroomMethod', label: '욕실 방식', answered: methodAnswered });
    if (methodAnswered) answered.push({ id: 'bathroomMethod', axis: '욕실 방식', label: MODE_LABEL[mode] });
    if (mode !== 'fixtureOnly' && c?.bathroom?.premium === 'premium600') {
      answered.push({ id: 'bathroomPremium', axis: '욕실 자재', label: '600각 프리미엄' });
    }
    if (mode === 'fixtureOnly' && c?.bathroom?.partialWaterproof === true) {
      answered.push({ id: 'bathroomPartialWaterproof', axis: '부분방수', label: '포함' });
    }
    const includeAnswered = c?.bathroom?.includeAnswered === true;
    groups.push({ id: 'bathroomInclude', label: '욕실 포함 범위', answered: includeAnswered });
    if (includeAnswered) {
      const parts = applicableBathroomIncludes(c)
        .map((k) => `${bathroomIncludeLabel(c, k)} ${c?.bathroom?.[includeKey[k]] === false ? '제외' : '포함'}`);
      answered.push({ id: 'bathroomInclude', axis: '욕실 포함 범위', label: parts.join(' · ') });
    }
    if (sharedDemolitionApplicable(c, trade)) {
      const shared = c?.bathroom?.sharedDemolition || '';
      groups.push({ id: 'sharedDemolition', label: '욕실 철거 공유', answered: ['included', 'separate'].includes(shared) });
      if (shared === 'included') answered.push({ id: 'sharedDemolition', axis: '욕실 철거', label: '전체 철거에 포함' });
      else if (shared === 'separate') answered.push({ id: 'sharedDemolition', axis: '욕실 철거', label: '별도로 계산' });
    }
    // 욕실 면적 (정확도 4단계) — 선택 입력이라 필수 게이트가 아니다.
    // optional 그룹은 unansweredCount(배지 참고 개수)에 세지 않고, 답하면
    // 면적 곡선으로 금액이 조정되며 안 답하면 현행 칸당 금액 그대로다.
    // 도기만·단독 도기는 면적이 금액을 바꾸지 않아(부분방수 제외) 묻지 않는다.
    if (!['fixtureOnly', 'singleFixture'].includes(mode)) {
      const areaKnown = c?.bathroom?.areaAnswered === true && Number(c?.bathroom?.areaSqm) > 0;
      groups.push({ id: 'bathroomArea', label: '욕실 면적', answered: areaKnown || c?.bathroom?.areaUnknown === true, optional: true });
      if (areaKnown) answered.push({ id: 'bathroomArea', axis: '욕실 면적', label: `한 칸 약 ${c.bathroom.areaSqm}㎡` });
    }
  }
  const scopesAll = Array.isArray(c?.subScopes) ? c.subScopes : [];
  const hasKitchen = (trade === 'kitchen' || scopesAll.includes('kitchen')) && !kitchenDemoOnly(c);
  if (hasKitchen) {
    const lenAnswered = c?.kitchen?.lengthAnswered === true && Number(c?.kitchen?.lengthM) > 0;
    groups.push({ id: 'kitchenLength', label: '주방 길이', answered: lenAnswered });
    if (lenAnswered) answered.push({ id: 'kitchenLength', axis: '주방 길이', label: `${c.kitchen.lengthM}m` });
  }
  const hasKitchenShared = sharedKitchenDemolitionApplicable(c, trade);
  if (hasKitchenShared) {
    const sharedK = c?.kitchen?.sharedDemolition || '';
    groups.push({ id: 'sharedKitchenDemolition', label: '싱크대 철거 공유', answered: ['included', 'separate'].includes(sharedK) });
    if (sharedK === 'included') answered.push({ id: 'sharedKitchenDemolition', axis: '싱크대 철거', label: '전체 철거에 포함' });
    else if (sharedK === 'separate') answered.push({ id: 'sharedKitchenDemolition', axis: '싱크대 철거', label: '별도로 계산' });
  }
  return {
    hasWall,
    hasBath,
    hasKitchen,
    hasKitchenShared,
    hasConstructionQ: hasWall || hasBath || hasKitchenShared || hasKitchen,
    groups,
    // optional(욕실 면적) 그룹은 선택 입력이라 참고 개수에 세지 않는다.
    unansweredCount: groups.filter((g) => !g.answered && !g.optional).length,
    answered,
  };
}

// 버튼 한 번의 상태 전환. 모드가 바뀌면 그 모드에서 죽은 값(프리미엄·부분방수·
// 포함 제외 플래그·공유 답)을 정리해 다음 모드로 이월되지 않게 한다.
export function constructionPatch(c, action) {
  const wp = { ...(c?.wallpaper || {}) };
  const bath = { ...(c?.bathroom || {}) };
  const kitchen = { ...(c?.kitchen || {}) };
  if (typeof action === 'string' && action.startsWith('kitchenLength:') && action !== 'kitchenLength:unknown') {
    const m = Number(action.slice('kitchenLength:'.length));
    if (Number.isFinite(m) && m >= 0.5 && m <= 12) {
      return { kitchen: { ...kitchen, lengthM: m, lengthAnswered: true, lengthUnknown: false } };
    }
    return {};
  }
  // 욕실 면적 (정확도 4단계) — 한 칸 면적 ㎡. 프리셋(bathArea:3.6 등)과
  // 가로×세로 실측(bathAreaDims:1.8x2.5)을 같은 areaSqm으로 저장한다.
  // 방식이 바뀌어도 면적은 그대로 둔다(면적은 방식과 무관한 현장 사실).
  if (typeof action === 'string' && action.startsWith('bathAreaDims:')) {
    const [w, d] = action.slice('bathAreaDims:'.length).split('x').map(Number);
    if (Number.isFinite(w) && Number.isFinite(d) && w >= 0.5 && w <= 8 && d >= 0.5 && d <= 8) {
      const sqm = Math.round(w * d * 100) / 100;
      return { bathroom: { ...bath, widthM: w, depthM: d, areaSqm: sqm, areaAnswered: true, areaUnknown: false } };
    }
    return {};
  }
  if (typeof action === 'string' && action.startsWith('bathArea:') && action !== 'bathArea:unknown') {
    const sqm = Number(action.slice('bathArea:'.length));
    if (Number.isFinite(sqm) && sqm >= 1 && sqm <= 30) {
      return { bathroom: { ...bath, widthM: 0, depthM: 0, areaSqm: sqm, areaAnswered: true, areaUnknown: false } };
    }
    return {};
  }
  switch (action) {
    case 'wpTier:basic':
    case 'wpTier:mid':
    case 'wpTier:full':
      return { wallpaper: { ...wp, baseTier: action.slice('wpTier:'.length), baseTierAnswered: true } };
    case 'wpMold':
      return { wallpaper: { ...wp, moldRemoval: wp.moldRemoval !== true } };
    case 'bathMethod:full':
    case 'bathMethod:overlay':
    case 'bathMethod:tileOnly':
    case 'bathMethod:fixtureOnly': {
      const nextMode = action.slice('bathMethod:'.length);
      const prevMode = effectiveBathroomMode(c);
      const modeChanged = nextMode !== prevMode;
      const next = {
        ...bath,
        mode: nextMode === 'fixtureOnly' || nextMode === 'tileOnly' ? nextMode : '',
        method: nextMode === 'overlay' ? 'overlay' : 'full',
        methodAnswered: true,
        methodSource: 'parent',
        // 도기만에서만 쓰는 부분방수, 도기만에서 죽은 프리미엄은 모드 밖으로 새지 않는다.
        partialWaterproof: nextMode === 'fixtureOnly' ? bath.partialWaterproof === true : false,
        premium: nextMode === 'fixtureOnly' ? '' : bath.premium || '',
        // 단독 도기 품목·개수는 그 모드에서만 뜻이 있다 (라운드37)
        fixture: '',
        fixtureCount: 0,
      };
      if (modeChanged) {
        // 포함 범위는 방식마다 뜻이 달라진다 — 이전 방식의 제외를 새 방식에 얹지 않는다.
        next.includeDemolition = true;
        next.includeWaterproof = true;
        next.includeWaste = true;
        next.includeAnswered = false;
        next.sharedDemolition = '';
      }
      return { bathroom: next, tileRemain: nextMode === 'overlay' };
    }
    case 'bathMethod:toiletOnly':
    case 'bathMethod:basinOnly':
    case 'bathMethod:bothFixtures': {
      // 단독 도기 (라운드66) — 답사 탭도 2단계와 같은 전환 규칙을 쓴다.
      const fixture = action === 'bathMethod:toiletOnly' ? 'toilet' : action === 'bathMethod:basinOnly' ? 'basin' : 'both';
      return {
        bathroom: {
          ...bath, mode: 'singleFixture', method: 'full', methodAnswered: true, methodSource: 'parent',
          fixture, fixtureCount: bath.fixtureCount || 1,
          partialWaterproof: false, premium: '',
          includeDemolition: true, includeWaterproof: true, includeWaste: true,
          includeAnswered: false, sharedDemolition: '',
        },
        tileRemain: false,
      };
    }
    case 'bathMethod:unknown':
      // 모름으로 돌리면 계산도 모름이어야 한다 — 덧방(tileRemain)·제외 플래그 잔존 금지 (라운드66)
      return {
        bathroom: {
          ...bath, mode: '', method: 'unknown', methodAnswered: false,
          fixture: '', fixtureCount: 0, partialWaterproof: false, premium: '',
          includeDemolition: true, includeWaterproof: true, includeWaste: true,
          includeAnswered: false, sharedDemolition: '',
        },
        tileRemain: false,
      };
    case 'wpTier:unknown':
      return { wallpaper: { ...wp, baseTier: 'unknown', baseTierAnswered: false } };
    case 'kitchenLength:unknown':
      return { kitchen: { ...kitchen, lengthM: 0, lengthAnswered: false, lengthUnknown: true } };
    case 'bathArea:unknown':
      // 모름이면 현행 칸당 금액으로 돌아간다 (면적 값 자체를 지운다).
      return { bathroom: { ...bath, widthM: 0, depthM: 0, areaSqm: 0, areaAnswered: false, areaUnknown: true } };
    case 'bathPremium':
      if (['fixtureOnly', 'singleFixture'].includes(effectiveBathroomMode(c))) return {};
      return { bathroom: { ...bath, premium: bath.premium === 'premium600' ? '' : 'premium600' } };
    case 'bathPartialWaterproof':
      if (effectiveBathroomMode(c) !== 'fixtureOnly') return {};
      return { bathroom: { ...bath, partialWaterproof: bath.partialWaterproof !== true } };
    case 'bathInclude:demolition':
    case 'bathInclude:waterproof':
    case 'bathInclude:waste': {
      const key = action.slice('bathInclude:'.length);
      if (!applicableBathroomIncludes(c).includes(key)) return {};
      const field = includeKey[key];
      const nextValue = bath[field] === false ? true : false;
      // 라운드38: 토글 한 번으로 그룹을 확정하지 않는다 — 여러 항목을 눌러 본 뒤
      // '이대로 맞아요'(bathInclude:confirm)로 확정해야 다음 질문으로 넘어간다.
      const next = { ...bath, [field]: nextValue };
      // 철거 포함 토글은 공유 철거 질문의 답이기도 하다.
      if (key === 'demolition' && sharedDemolitionApplicable(c, c?.trade)) {
        next.sharedDemolition = nextValue ? 'separate' : 'included';
      }
      return { bathroom: next };
    }
    case 'bathInclude:confirm':
      return { bathroom: { ...bath, includeAnswered: true } };
    case 'sharedDemolition:included':
    case 'sharedDemolition:separate': {
      const value = action.slice('sharedDemolition:'.length);
      // 라운드74: 공유 철거 답은 철거 축만 정한다. 방수 포함 여부는 포함 범위
      // 질문에서 따로 확인해야 하므로 includeAnswered를 대신 세우지 않는다.
      return {
        bathroom: {
          ...bath,
          sharedDemolition: value,
          includeDemolition: value === 'separate',
        },
      };
    }
    case 'sharedKitchenDemolition:included':
    case 'sharedKitchenDemolition:separate': {
      const value = action.slice('sharedKitchenDemolition:'.length);
      return {
        kitchen: {
          ...kitchen,
          sharedDemolition: value,
          includeDemolition: value === 'separate',
        },
      };
    }
    default:
      return {};
  }
}

export function applyConstructionPatch(c, action) {
  const patch = constructionPatch(c, action);
  return { ...c, ...patch };
}

// 답한 것 목록의 '바꾸기' — 선택값은 지금 계산 그대로 두고 답 여부만 되돌려
// 질문 개수에 다시 뜨게 한다. 같은 버튼을 다시 누르면 다시 답한 것이 된다.
export function resetConstructionAnswer(c, id) {
  const wp = { ...(c?.wallpaper || {}) };
  const bath = { ...(c?.bathroom || {}) };
  const kitchen = { ...(c?.kitchen || {}) };
  switch (id) {
    case 'wallpaperBase':
      return { wallpaper: { ...wp, baseTierAnswered: false } };
    case 'wallpaperMold':
      return { wallpaper: { ...wp, moldRemoval: false } };
    case 'bathroomMethod':
      return { bathroom: { ...bath, methodAnswered: false } };
    case 'bathroomPremium':
      return { bathroom: { ...bath, premium: '' } };
    case 'bathroomPartialWaterproof':
      return { bathroom: { ...bath, partialWaterproof: false } };
    case 'bathroomInclude':
      return { bathroom: { ...bath, includeAnswered: false, sharedDemolition: '' } };
    case 'sharedDemolition':
      return { bathroom: { ...bath, sharedDemolition: '', includeAnswered: false } };
    case 'sharedKitchenDemolition':
      return { kitchen: { ...kitchen, sharedDemolition: '' } };
    case 'kitchenLength':
      return { kitchen: { ...kitchen, lengthM: 0, lengthAnswered: false, lengthUnknown: false } };
    case 'bathroomArea':
      return { bathroom: { ...bath, widthM: 0, depthM: 0, areaSqm: 0, areaAnswered: false, areaUnknown: false } };
    default:
      return {};
  }
}

// 답별 금액 미리보기 — 버튼을 누르기 전에 바뀔 금액을 같은 계산으로 보여준다.
// computeEstimate를 인자로 받아 순환 import를 피한다.
export function constructionPricePreview(c, computeEstimate, actions) {
  const out = {};
  for (const action of actions || []) {
    try {
      const variant = applyConstructionPatch(c, action);
      out[action] = Math.round(computeEstimate(variant).appClientPrice);
    } catch (e) {
      out[action] = null;
    }
  }
  return out;
}
