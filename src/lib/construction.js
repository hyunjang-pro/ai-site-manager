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

// 규모 식별 축 신설 (정확도 착수 2탄, 2026-12-23) — 욕실 칸수·도배 방 개수·
// 천장 포함·주방 형태. 회의 결론: 면적보다 먼저였어야 할 칸수, 평수만으로
// 벽 면적을 추정하는 도배, 길이가 같아도 구성이 다른 주방이 규모 변수 병목.
// 가견적 꼭 질문 부담을 늘리지 않으려고 답사 단계에만 행을 두고, 완료 판정
// (최종 게이트)만 기간 축 전례를 따른다: 무답·모름은 미완료, 추측 답은
// 값 자체를 인정하고 퍼널에 guessed로 남긴다. 가격 계수·가격 반영은 바꾸지
// 않는다 — 기록과 표시까지만이고, 금액 반영은 섀도 수치로만 보고한다.
// 이미 규모(칸)·원문에 적힌 값은 정보가 존재하므로 답으로 인정한다
// (주방 길이의 원문 인정과 같은 패턴 — 거짓 미완료 방지).
const notesOf = (c) => `${c?.notes || ''} ${c?.rawInput || ''}`;
const korNum = (v) => (v ? (KOR_QTY[v] || Number(v) || 0) : 0);

export function bathroomKansKnown(c, { sizeVal = Number(c?.sizeValue) || 0, sizeUnit = c?.sizeUnit || '' } = {}) {
  if (c?.bathroom?.kansAnswered === true && Number(c?.bathroom?.kans) > 0) return Number(c.bathroom.kans);
  if (sizeUnit === '칸' && sizeVal > 0) return sizeVal;
  const m = notesOf(c).match(/(?:욕실|화장실)[^,.]{0,6}?(\d+|한|두|세|네)\s*칸/)
    || notesOf(c).match(/(\d+|한|두|세|네)\s*칸\s*(?:욕실|화장실)/);
  return korNum(m?.[1]);
}
// 지금 금액이 몇 칸 기준인지 (표시용 섀도 대조 — 가격 로직 자체는 무변경).
// 단독 욕실은 규모(칸), 복합은 원문 칸수, 둘 다 없으면 1칸 가정이다.
export function bathroomKansPriced(c, opts = {}) {
  const sizeVal = opts.sizeVal ?? (Number(c?.sizeValue) || 0);
  const sizeUnit = opts.sizeUnit ?? (c?.sizeUnit || '');
  if (sizeUnit === '칸' && sizeVal > 0) return sizeVal;
  const m = notesOf(c).match(/(?:욕실|화장실)[^,.]{0,6}?(\d+)\s*칸/);
  return m ? Number(m[1]) : 1;
}
export function wallpaperRoomsKnown(c) {
  if (c?.wallpaper?.roomsAnswered === true && Number(c?.wallpaper?.rooms) > 0) return Number(c.wallpaper.rooms);
  const t = notesOf(c);
  const m = t.match(/방\s*(\d+|한|두|세|네)\s*개/) || t.match(/(\d+)\s*룸/);
  if (m) return korNum(m[1]);
  if (/원룸/.test(t)) return 1;
  if (/투룸/.test(t)) return 2;
  if (/쓰리룸/.test(t)) return 3;
  return 0;
}
// 천장 여부 미명시 문구 (정확도 착수 14탄, 2026-12-24) — '천장 포함
// 여부 미명시'의 '천장 포함'을 포함 답으로 읽던 오인 수정. 미명시·
// 미기록·확인 불가 문구는 답이 아니므로 포함/제외 판정 전에 걷어낸다.
// 문구를 지우는 방식이라 같은 글에 실제 명시(천장까지·천장 도배 명시
// 등)가 따로 있으면 그 명시는 그대로 답으로 남는다. 쉼표 너머의
// 다른 항목 미명시(폐기물 포함 여부 미명시 등)는 건드리지 않는다.
const CEILING_UNKNOWN_WORD = '(?:미명시|미기록|미확인|확인\\s*불가|확인\\s*안\\s*됨|불명|알\\s*수\\s*없음)';
export const WALLPAPER_CEILING_UNKNOWN_RE = new RegExp(
  `천장\\s*(?:포함|제외|도배|까지|빼고)?\\s*(?:인지|여부)(?:는|은|와|과)?[^,.]{0,16}?${CEILING_UNKNOWN_WORD}`
  + `|천장\\s*(?:포함|제외|도배|까지)?\\s*${CEILING_UNKNOWN_WORD}`);
export function wallpaperCeilingKnown(c) {
  if (c?.wallpaper?.ceilingAnswered === true
    && ['included', 'excluded'].includes(c?.wallpaper?.ceiling)) return c.wallpaper.ceiling;
  const t = notesOf(c).replace(new RegExp(WALLPAPER_CEILING_UNKNOWN_RE.source, 'g'), ' ');
  if (/천장\s*(?:은|는)?\s*(?:빼고|제외|안\s*(?:해|하|건드)|그대로|유지)/.test(t)) return 'excluded';
  if (/천장\s*(?:까지|포함|도\s*같이|도\s*해|도배)/.test(t)) return 'included';
  return '';
}
export const KITCHEN_SHAPES = ['straight', 'lShape', 'uShape', 'island'];
export const KITCHEN_SHAPE_LABEL = { straight: '일자', lShape: 'ㄱ자', uShape: 'ㄷ자', island: '아일랜드' };
export function kitchenShapeKnown(c) {
  if (c?.kitchen?.shapeAnswered === true && KITCHEN_SHAPES.includes(c?.kitchen?.shape)) return c.kitchen.shape;
  const t = notesOf(c);
  if (/아일랜드/.test(t)) return 'island';
  if (/ㄷ\s*자/.test(t)) return 'uShape';
  if (/ㄱ\s*자/.test(t)) return 'lShape';
  if (/일자\s*(?:형|주방|싱크대)?/.test(t) && /일자/.test(t)) return 'straight';
  return '';
}
// 주방 형태 축 적용 여부 — 철거만·상판만 교체는 형태가 규모 변수가 아니다.
export function kitchenShapeApplicable(c, trade = c?.trade) {
  const scopes = Array.isArray(c?.subScopes) ? c.subScopes : [];
  if (!(trade === 'kitchen' || scopes.includes('kitchen'))) return false;
  if (kitchenDemoOnly(c)) return false;
  if (c?.kitchen?.mode === 'counterOnly' || isCounterOnlyText(`${c?.notes || ''} ${c?.supplement || ''}`)) return false;
  return true;
}

// 품수·차량 식별 축 신설 (정확도 착수 3탄, 2026-12-23) — 회의 1·2순위.
// 기간 단독은 인원을 늘려 빨리 끝낸 무거운 현장을 가볍게 읽고(기간 대리
// 실패), 폐기물은 톤수×단가 상쇄 플러그라 성상을 모르면 못 고친다.
// 부모님이 이미 머릿속으로 계산하는 숫자(몇 명이 며칠·차 몇 대·성상)를
// 답사 단계에서만 받아 기록한다. 가견적 꼭 질문·금액·발송은 비차단,
// 무답·모름은 최종만 막고 사유 우회 출구는 그대로다(기간 축 전례).
// 가격 계수·금액 반영은 하지 않는다 — 답이 지금 금액 가정과 다르면
// demolitionIdentifyShadow로 과소/과대 규모만 정량화해 보고한다.
// 이미 원문·기존 입력(폐기물 차량 대수 칸·중량 토글)에 있는 값은 답 인정.
export const WASTE_CHARACTERS = ['heavy', 'light', 'mixed'];
export const WASTE_CHARACTER_LABEL = { heavy: '벽돌·콘크리트 많음', light: '목재·석고 많음', mixed: '반반' };
const DAY_WORD = { 하루: 1, 이틀: 2, 사흘: 3, 나흘: 4 };
export function demolitionLaborKnown(c) {
  const d = c?.demolition || {};
  if (d.laborAnswered === true && Number(d.laborPeople) > 0 && Number(d.laborDays) > 0) {
    const people = Number(d.laborPeople); const days = Number(d.laborDays);
    return { people, days, manDays: people * days };
  }
  const t = notesOf(c);
  const total = t.match(/연인원\s*(\d+(?:\.\d+)?)\s*명?/) || t.match(/(\d+(?:\.\d+)?)\s*품(?![질목])/);
  const pair = t.match(/(\d+|한|두|세|네|다섯|여섯)\s*명[^,.]{0,10}?(하루|이틀|사흘|나흘|(\d+(?:\.\d+)?|한|두|세|네|다섯)\s*일)/)
    || t.match(/(하루|이틀|사흘|나흘|(\d+(?:\.\d+)?|한|두|세|네|다섯)\s*일)[^,.]{0,10}?(\d+|한|두|세|네|다섯|여섯)\s*명/);
  if (pair) {
    const peopleFirst = /명/.test(pair[0].slice(0, pair[0].search(/하루|이틀|사흘|나흘|\d+\s*일|한\s*일|두\s*일|세\s*일|네\s*일|다섯\s*일/)));
    const people = korNum(peopleFirst ? pair[1] : pair[3]);
    const days = DAY_WORD[peopleFirst ? pair[2] : pair[1]] || korNum(peopleFirst ? pair[3] : pair[2]);
    if (people > 0 && days > 0) return { people, days, manDays: people * days };
  }
  if (total && Number(total[1]) > 0) return { people: 0, days: 0, manDays: Number(total[1]) };
  return { people: 0, days: 0, manDays: 0 };
}
export function wasteVehiclesKnown(c) {
  const d = c?.demolition || {};
  if (d.wasteVehiclesAnswered === true && Number(d.wasteVehicleCount) > 0) return Number(d.wasteVehicleCount);
  // 기존 폐기물 차량 대수 칸(c.waste.trucks)은 이미 금액에 닿는 입력이라 답이다.
  const trucks = parseInt(c?.waste?.trucks, 10);
  if (trucks > 0) return Math.min(100, trucks);
  const t = notesOf(c);
  const m = t.match(/(?:폐기물|쓰레기|반출)[^,.]{0,10}?(?:차\s*)?(\d+|한|두|세|네|다섯)\s*(?:대|차)/)
    || t.match(/차\s*(\d+|한|두|세|네|다섯)\s*대/)
    || t.match(/(\d+|한|두|세|네|다섯)\s*차(?:는|가|쯤|정도|나올|분량)/);
  return korNum(m?.[1]);
}
export function wasteCharacterKnown(c) {
  const d = c?.demolition || {};
  if (d.wasteCharacterAnswered === true && WASTE_CHARACTERS.includes(d.wasteCharacter)) return d.wasteCharacter;
  if (c?.waste?.heavy === true) return 'heavy';
  const t = notesOf(c);
  if (/(?:벽돌|콘크리트|조적)[^,.]{0,8}?(?:많|위주|대부분|주로)/.test(t)) return 'heavy';
  if (/(?:목재|석고|경량벽|가벽)[^,.]{0,8}?(?:많|위주|대부분|주로)/.test(t)) return 'light';
  if (/성상[^,.]{0,6}?반반|반반[^,.]{0,6}?(?:벽돌|콘크리트|목재|석고)/.test(t)) return 'mixed';
  return '';
}
// 섀도 정량화 (가격 반영 아님) — 답을 지금 단가에 그대로 대입하면 노무·
// 폐기물 줄이 얼마나 달라지는지 원가 줄 기준으로만 잰다. 손님가 환산
// (마진·예비비·평당 하한)은 하지 않는다. calc는 computeEstimate 결과.
export function demolitionIdentifyShadow(c, calc, rates = {}) {
  const skilled = Number(rates?.labor?.demolition) || 22;
  const helper = Number(rates?.labor?.helper) || 17;
  const truckMixed = Number(rates?.waste?.truckMixed) || 35;
  const truckHeavy = Number(rates?.waste?.truckHeavy) || 52;
  const items = Array.isArray(calc?.items) ? calc.items : [];
  const laborItem = items.find((i) => i.id === 'labor');
  const wasteItem = items.find((i) => i.id === 'waste');
  const pricedTrucks = Number(String(wasteItem?.name || '').match(/\((\d+)대/)?.[1]) || 0;
  const pricedUnit = pricedTrucks > 0 && Number(wasteItem?.amount) > 0
    ? Math.round(Number(wasteItem.amount) / pricedTrucks) : truckMixed;
  const labor = demolitionLaborKnown(c);
  const vehicles = wasteVehiclesKnown(c);
  const character = wasteCharacterKnown(c);
  const pricedManDays = Number(calc?.crewPlan?.crew) > 0 && Number(calc?.crewPlan?.days) > 0
    ? Number(calc.crewPlan.crew) * Number(calc.crewPlan.days) : 0;
  const answerLaborCost = labor.people > 0 && labor.days > 0
    ? Math.round(labor.days * (skilled + helper * (labor.people - 1))) : null;
  const pricedLaborCost = Number(laborItem?.amount) > 0 ? Number(laborItem.amount) : null;
  return {
    labor: {
      answerManDays: labor.manDays || null,
      pricedManDays: pricedManDays || null,
      answerCostMan: answerLaborCost,
      pricedCostMan: pricedLaborCost,
      diffMan: answerLaborCost !== null && pricedLaborCost !== null ? answerLaborCost - pricedLaborCost : null,
    },
    vehicles: {
      answer: vehicles || null,
      priced: pricedTrucks || null,
      unitMan: pricedUnit,
      diffMan: vehicles > 0 && pricedTrucks > 0 ? (vehicles - pricedTrucks) * pricedUnit : null,
    },
    character: {
      answer: character || null,
      // 현행 가정은 혼합·목재 단가다. 중량 성상이면 대당 단가 차이만큼,
      // 경량·반반은 현행 가정과 같아 차이 0으로 본다(섀도 가설).
      diffMan: character === 'heavy' && pricedTrucks > 0 && c?.waste?.heavy !== true
        ? pricedTrucks * (truckHeavy - pricedUnit) : character ? 0 : null,
    },
  };
}

// 벽·마감 식별 축 신설 (정확도 착수 4탄, 2026-12-23) — 도메인 회의 물량 축.
// 철거 필수 축에 물량(칸막이 벽 양·종류, 바닥·천장 마감)이 하나도 없어
// 톤수와 품수를 동시에 움직이는 변수가 가정값으로 메워졌다. 답사 단계에서만
// 묻고(가견적 꼭 질문 부담·답사 전엔 부모님도 모르는 값), 무답·모름은
// 최종만 막고 사유 우회 출구는 그대로다(기간·품수 축 전례). 가격 계수·
// 금액 반영은 하지 않는다 — 섀도는 demolitionWallShadow로만 정량화한다.
// 조건부 분기: 벽은 벽을 뜯는 범위(뜯기·복구·건물 전체)에서만, 마감재는
// 마감을 뜯는 범위(마감만·뜯기·복구·건물 전체)에서만 묻는다. 집기만
// 빼는 범위와 범위 미확정에서는 묻지 않는다(범위 답이 먼저다).
// 부분철거 제외: 품목 선택·수량이 벽·마감 물량을 이미 품목별로 정하고,
// 기간·품수 축과 같은 블록 제외 구조라 부분철거에는 이 축을 얹지 않는다.
export const WALL_KINDS = ['partition', 'masonry', 'concrete', 'mixed', 'none'];
export const WALL_KIND_LABEL = {
  partition: '가벽(석고·목재)', masonry: '조적(벽돌·블록)', concrete: '콘크리트',
  mixed: '섞여 있어요', none: '칸막이 벽 없음',
};
export const FINISH_KINDS = ['wallpaper', 'tile', 'stone', 'wood', 'mixed'];
export const FINISH_KIND_LABEL = {
  wallpaper: '도배·장판 위주', tile: '타일 많음', stone: '대리석·석재',
  wood: '목재·접착 마루', mixed: '섞여 있어요',
};
export function demolitionWallApplicable(c) {
  return c?.demolition?.scopeConfirmed === true
    && ['strip', 'restore', 'structural'].includes(c?.demolition?.scopeKind);
}
export function demolitionFinishApplicable(c) {
  return c?.demolition?.scopeConfirmed === true
    && ['finish', 'strip', 'restore', 'structural'].includes(c?.demolition?.scopeKind);
}
export function demolitionWallKnown(c) {
  const d = c?.demolition || {};
  if (d.wallAnswered === true && WALL_KINDS.includes(d.wallKind)) return d.wallKind;
  const t = notesOf(c);
  if (/(?:칸막이|가벽|벽)[^,.]{0,6}?(?:없|없는)/.test(t) || /칸막이\s*없/.test(t)) return 'none';
  if (/(?:벽|칸막이)[^,.]{0,8}?섞|섞[^,.]{0,8}?(?:가벽|조적|콘크리트)/.test(t)) return 'mixed';
  if (/콘크리트\s*(?:벽|칸막이)|옹벽/.test(t)) return 'concrete';
  if (/조적\s*(?:벽|칸막이)?|벽돌\s*(?:벽|칸막이)|블록\s*(?:벽|칸막이)/.test(t)) return 'masonry';
  if (/가벽|석고\s*(?:벽|칸막이|보드\s*벽)|경량\s*(?:벽|칸막이)|목재\s*칸막이|통통/.test(t)) return 'partition';
  return '';
}
export function demolitionFinishKnown(c) {
  const d = c?.demolition || {};
  if (d.finishAnswered === true && FINISH_KINDS.includes(d.finishKind)) return d.finishKind;
  const t = notesOf(c);
  if (/마감[^,.]{0,8}?섞|섞[^,.]{0,8}?(?:타일|대리석|도배|목재)/.test(t)) return 'mixed';
  if (/대리석|석재\s*마감|화강석/.test(t)) return 'stone';
  if (/타일[^,.]{0,8}?(?:많|위주|마감)|(?:벽|바닥)\s*타일/.test(t)) return 'tile';
  if (/접착\s*마루|원목\s*마루|목재\s*마감|우드\s*마감/.test(t)) return 'wood';
  if (/(?:도배|벽지|장판)[^,.]{0,8}?(?:위주|마감|많)/.test(t)) return 'wallpaper';
  return '';
}
// 섀도 정량화 (가격 반영 아님) — 현행 금액 가정은 혼합·목재 폐기물 단가다.
// 조적·콘크리트 벽이나 타일·석재 마감이면 중량 단가와의 차이만큼 폐기물
// 줄이 과소 방향으로 벌어진다(기존 단가 대입, 새 계수 없음). 품수 증가분은
// 벽·마감별 기존 단가가 없어 정량화하지 않는다(하한으로만 읽는다).
// 성상 축 섀도와 같은 차량·같은 단가 차이를 가리키므로 합산하면 이중합산이다.
export function demolitionWallShadow(c, calc, rates = {}) {
  const truckMixed = Number(rates?.waste?.truckMixed) || 35;
  const truckHeavy = Number(rates?.waste?.truckHeavy) || 52;
  const items = Array.isArray(calc?.items) ? calc.items : [];
  const wasteItem = items.find((i) => i.id === 'waste');
  const pricedTrucks = Number(String(wasteItem?.name || '').match(/\((\d+)대/)?.[1]) || 0;
  const pricedUnit = pricedTrucks > 0 && Number(wasteItem?.amount) > 0
    ? Math.round(Number(wasteItem.amount) / pricedTrucks) : truckMixed;
  const heavyDiff = pricedTrucks > 0 && c?.waste?.heavy !== true
    ? pricedTrucks * (truckHeavy - pricedUnit) : pricedTrucks > 0 ? 0 : null;
  const wall = demolitionWallKnown(c);
  const finish = demolitionFinishKnown(c);
  const wallHeavy = ['masonry', 'concrete'].includes(wall);
  const finishHeavy = ['tile', 'stone'].includes(finish);
  return {
    wall: { answer: wall || null, pricedTrucks: pricedTrucks || null,
      diffMan: wall ? (wallHeavy ? heavyDiff : 0) : null },
    finish: { answer: finish || null, pricedTrucks: pricedTrucks || null,
      diffMan: finish ? (finishHeavy ? heavyDiff : 0) : null },
    // 둘 다 무거워도 같은 차량 단가 차이라 한 번만 센다.
    combinedDiffMan: wall || finish ? (wallHeavy || finishHeavy ? heavyDiff : 0) : null,
    overlapsCharacterShadow: true,
  };
}

// 부가공정·등급 식별 축 신설 (정확도 착수 5탄, 2026-12-23) — 도메인 회의
// 시공 과소(-33.5%)의 큰 몫은 단가표가 아니라 범위·등급 미식별이다:
// 걸레받이·보양 같은 엔진 범위 밖 부가공정이 실제 소계에 섞이고, 욕실
// 등급은 이름만 바뀌고 원가가 같았다(DB 티어 차이 45%). 이미 있는 축은
// 다시 묻지 않는다 — 욕실 덧방 여부(방식 축)·방수 포함(포함 범위 축)·
// 도배 바탕 티어·욕실 600각 프리미엄 토글이 그 몫을 담당한다. 없는 것만
// 답사 단계에 신설한다: 공종별 부가공정 포함 여부와 자재 등급(기본/중급/
// 고급). 공종 조건부라 해당 공종이 아니면 뜨지 않고, 가견적 꼭 질문·금액·
// 발송은 비차단, 무답·모름은 최종만 막고 사유 우회 출구는 그대로다
// (기간·품수·벽 축 전례). 가격 계수·금액 반영은 하지 않는다 — 답이 지금
// 금액 가정과 다르면 finishIdentifyShadow로 과소/과대 규모만 정량화한다
// (기존 단가 대입만, 단가 없는 항목은 미정량으로 명시).
export const WALLPAPER_EXTRAS = ['molding', 'baseboard', 'protect'];
export const WALLPAPER_EXTRA_LABEL = { molding: '몰딩', baseboard: '걸레받이', protect: '보양' };
export const BATHROOM_EXTRAS = ['zentai', 'booth', 'tub'];
export const BATHROOM_EXTRA_LABEL = { zentai: '젠다이', booth: '샤워부스', tub: '욕조' };
export const KITCHEN_EXTRAS = ['hood', 'bowl', 'wallTile', 'countertop'];
export const KITCHEN_EXTRA_LABEL = { hood: '후드', bowl: '싱크볼', wallTile: '벽타일', countertop: '상판' };
export const MATERIAL_GRADES = ['basic', 'mid', 'high'];
export const MATERIAL_GRADE_LABEL = { basic: '기본 자재', mid: '중급 자재', high: '고급 자재' };
const EXTRA_DEFS = {
  wallpaper: { items: WALLPAPER_EXTRAS, labels: WALLPAPER_EXTRA_LABEL, field: 'wallpaper',
    patterns: { molding: /몰딩/, baseboard: /걸레받이/, protect: /보양/ } },
  bathroom: { items: BATHROOM_EXTRAS, labels: BATHROOM_EXTRA_LABEL, field: 'bathroom',
    patterns: { zentai: /젠다이/, booth: /샤워\s*부스/, tub: /욕조/ } },
  kitchen: { items: KITCHEN_EXTRAS, labels: KITCHEN_EXTRA_LABEL, field: 'kitchen',
    patterns: { hood: /후드/, bowl: /싱크볼/, wallTile: /벽\s*타일/, countertop: /상판/ } },
};
const EXTRA_NEGATED = (itemRe) => new RegExp(
  `${itemRe.source}[^,.]{0,8}?(?:그대로|유지|안\\s*(?:해|하|건드)|제외|빼고|기존|재사용|없)`);
export function wallpaperExtrasApplicable(c, trade = c?.trade) {
  const scopes = Array.isArray(c?.subScopes) ? c.subScopes : [];
  const t = notesOf(c);
  return scopes.includes('wallpaper') || scopes.includes('floor')
    || (trade === 'wallpaper' && /도배|벽지|실크|합지|장판|마루|데코타일/.test(t));
}
export function bathroomExtrasApplicable(c, trade = c?.trade) {
  const scopes = Array.isArray(c?.subScopes) ? c.subScopes : [];
  if (!(trade === 'bathroom' || scopes.includes('bathroom'))) return false;
  // 방식 답이 먼저다 — 도기만·단독 도기는 젠다이·부스·욕조가 부가공정이
  // 아니라 그 자체가 공사 범위라 묻지 않는다.
  if (c?.bathroom?.methodAnswered !== true) return false;
  return ['full', 'overlay', 'tileOnly'].includes(effectiveBathroomMode(c));
}
export function kitchenExtrasApplicable(c, trade = c?.trade) {
  return kitchenShapeApplicable(c, trade);
}
export function materialGradeApplicable(c, trade = c?.trade) {
  const scopes = Array.isArray(c?.subScopes) ? c.subScopes : [];
  if (wallpaperExtrasApplicable(c, trade) || kitchenExtrasApplicable(c, trade)) return true;
  if ((trade === 'bathroom' || scopes.includes('bathroom'))
    && effectiveBathroomMode(c) !== 'singleFixture') return true;
  return false;
}
// 부가공정 답 — 답한 목록(없음 포함) 또는 원문 긍정 언급을 인정한다.
// 무답·모름은 null(미완료). 원문 언급은 정보가 존재하므로 거짓 미완료를
// 만들지 않는다(주방 길이·벽 종류 원문 인정과 같은 패턴). 부정 언급
// ("욕조 그대로", "후드 기존 사용")은 포함 답이 아니다.
export function extrasKnown(c, kind) {
  const def = EXTRA_DEFS[kind];
  if (!def) return null;
  const obj = c?.[def.field] || {};
  if (obj.extrasAnswered === true && Array.isArray(obj.extras)) {
    return obj.extras.filter((x) => def.items.includes(x));
  }
  const t = notesOf(c);
  if (/부가\s*공정\s*(?:은|는)?\s*(?:없|안\s*해)/.test(t)) return [];
  const mentioned = def.items.filter((item) => def.patterns[item].test(t)
    && !EXTRA_NEGATED(def.patterns[item]).test(t));
  return mentioned.length ? mentioned : null;
}
export function materialGradeKnown(c) {
  if (c?.survey?.materialGradeAnswered === true
    && MATERIAL_GRADES.includes(c?.survey?.materialGrade)) return c.survey.materialGrade;
  // 600각 프리미엄 토글은 이미 고급 등급 답이다(금액에도 연결돼 있다).
  if (c?.bathroom?.premium === 'premium600') return 'high';
  const t = notesOf(c);
  if (/고급\s*(?:자재|등급|형)|프리미엄|600\s*각|포세린/.test(t)) return 'high';
  if (/중급/.test(t)) return 'mid';
  if (/기본\s*(?:형|등급|자재)|보급형|저가형/.test(t)) return 'basic';
  return '';
}
// 섀도 정량화 (가격 반영 아님) — 답한 부가공정을 기존 단가에 그대로
// 대입해 지금 금액 가정과의 차이만 잰다. 이미 금액 줄에 들어간 항목
// (원문 걸레받이·후드, 싱크대 가격에 포함된 상판)은 차이 0이고, 답이
// '포함 안 함'인데 금액에 들어가 있으면 과대 방향 음수다. 단가가 없는
// 항목(젠다이·싱크볼)은 미정량으로 남긴다 — 새 계수를 만들지 않는다.
// 등급은 욕실 프리미엄(600각) 기존 차이로만 잰다: 타일 85-35, 도기
// 145-50, 부자재 15, 타일 노무 183-2일×35 = 칸당 273만. 도배·주방
// 등급 차이는 기존 단가가 없어 미정량이다.
export function finishIdentifyShadow(c, calc, rates = {}, trade = c?.trade) {
  const items = Array.isArray(calc?.items) ? calc.items : [];
  const priced = (re) => items.find((i) => re.test(String(i.name || '')));
  const sizeVal = Number(c?.sizeValue) || 0;
  const pyung = c?.sizeUnit === '평' ? sizeVal : c?.sizeUnit === '㎡' ? sizeVal / 3.305785 : 0;
  const kans = bathroomKansPriced(c);
  const carpenter = Number(rates?.labor?.carpenter) || 30;
  const plumber = Number(rates?.labor?.plumber) || 32;
  const protect = Number(rates?.site?.protect) || 8;
  const unitOf = {
    wallpaper: {
      // 몰딩: 둘레 평수×2.2m, 자재 0.5만/m + 목수 하루 45m (몰딩 단독 모델)
      molding: pyung > 0 ? Math.round(pyung * 2.2 * 0.5 + (pyung * 2.2 / 45) * carpenter) : null,
      // 걸레받이: 평수×3m×0.65만 (원문 언급 시 이미 금액 줄)
      baseboard: pyung > 0 ? Math.round(pyung * 3 * 0.65) : null,
      protect,
    },
    bathroom: {
      zentai: null, // 기존 단가 없음 — 미정량
      booth: Math.round((40 + plumber * 0.5) * kans), // 자재 40 + 설치 반일
      tub: Math.round((30 + plumber * 0.5) * kans), // 자재 30 + 설치 반일
    },
    kitchen: {
      hood: 23, // 후드·덕트 15 + 설치 8 (원문 언급 시 이미 금액 줄)
      bowl: null, // 기존 단가 없음 — 미정량
      wallTile: Math.round((3.2 + 4.5) * 12), // 타일 자재+시공 ㎡단가 × 주방 벽 1면 12㎡
      countertop: Number(priced(/상판/)?.amount) || null, // 싱크대 가격에 이미 포함
    },
  };
  const pricedRe = {
    wallpaper: { molding: /몰딩/, baseboard: /걸레받이/, protect: /^보양/ },
    bathroom: { zentai: /젠다이/, booth: /샤워부스/, tub: /욕조/ },
    kitchen: { hood: /후드/, bowl: /싱크볼/, wallTile: /벽타일/, countertop: /상판/ },
  };
  const shadowOf = (kind) => {
    const answer = extrasKnown(c, kind);
    if (!answer) return { answer: null, diffMan: null, unquantified: [] };
    let diff = 0;
    const unquantified = [];
    for (const item of EXTRA_DEFS[kind].items) {
      const unit = unitOf[kind][item];
      const already = !!priced(pricedRe[kind][item]);
      const included = answer.includes(item);
      if (unit === null) {
        if (included && !already) unquantified.push(EXTRA_DEFS[kind].labels[item]);
        continue;
      }
      diff += (included ? unit : 0) - (already ? unit : 0);
    }
    return { answer, diffMan: diff, unquantified };
  };
  const grade = materialGradeKnown(c);
  const premiumPriced = c?.bathroom?.premium === 'premium600';
  const bathApplicable = (trade === 'bathroom'
    || (Array.isArray(c?.subScopes) && c.subScopes.includes('bathroom')))
    && effectiveBathroomMode(c) !== 'singleFixture';
  return {
    wallpaper: shadowOf('wallpaper'),
    bathroom: shadowOf('bathroom'),
    kitchen: shadowOf('kitchen'),
    grade: {
      answer: grade || null,
      // 현행 가정은 기본~중급(프리미엄 토글 시 고급). 답이 가정과 다르면
      // 욕실 칸당 273만 차이 방향으로 벌어진다.
      diffMan: !grade ? null
        : !bathApplicable ? null
        : grade === 'high' && !premiumPriced ? 273 * kans
        : grade !== 'high' && premiumPriced ? -273 * kans
        : 0,
      unquantified: grade && !bathApplicable ? ['도배·주방 등급 차이'] : [],
    },
  };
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
    // 방 개수·천장 (규모 축, 답사 단계) — 가견적 질문으로 펼치지 않고
    // 참고 개수에도 세지 않는다(surveyOnly). 최종 게이트만 막는다.
    const rooms = wallpaperRoomsKnown(c);
    groups.push({ id: 'wallpaperRooms', label: '도배 방 개수', answered: rooms > 0, surveyOnly: true });
    if (rooms > 0) answered.push({ id: 'wallpaperRooms', axis: '도배 방 개수', label: `방 ${rooms}개` });
    const ceiling = wallpaperCeilingKnown(c);
    groups.push({ id: 'wallpaperCeiling', label: '도배 천장', answered: !!ceiling, surveyOnly: true });
    if (ceiling) answered.push({ id: 'wallpaperCeiling', axis: '도배 천장', label: ceiling === 'included' ? '천장 포함' : '천장 제외' });
    // 부가공정 (착수 5탄, 답사 단계) — 몰딩·걸레받이·보양 포함 여부.
    const wpExtras = extrasKnown(c, 'wallpaper');
    groups.push({ id: 'wallpaperExtras', label: '도배 부가공정', answered: !!wpExtras, surveyOnly: true });
    if (wpExtras) answered.push({ id: 'wallpaperExtras', axis: '도배 부가공정', label: wpExtras.length ? wpExtras.map((x) => WALLPAPER_EXTRA_LABEL[x]).join('·') : '없음' });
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
    // 칸수 (규모 축, 답사 단계) — 면적과 공존한다. 단독 도기는 개수가
    // 규모라 칸수를 묻지 않는다. 금액은 아직 규모·원문 칸수 기준이라
    // 답과 다르면 표시로만 알린다(가격 반영은 섀도 보고 후 결정).
    if (mode !== 'singleFixture') {
      const kans = bathroomKansKnown(c);
      groups.push({ id: 'bathroomKans', label: '욕실 칸수', answered: kans > 0, surveyOnly: true });
      if (kans > 0) answered.push({ id: 'bathroomKans', axis: '욕실 칸수', label: `${kans}칸` });
    }
    // 부가공정 (착수 5탄) — 젠다이·샤워부스·욕조. 덧방·방수는 기존 축.
    if (bathroomExtrasApplicable(c, trade)) {
      const bathExtras = extrasKnown(c, 'bathroom');
      groups.push({ id: 'bathroomExtras', label: '욕실 부가공정', answered: !!bathExtras, surveyOnly: true });
      if (bathExtras) answered.push({ id: 'bathroomExtras', axis: '욕실 부가공정', label: bathExtras.length ? bathExtras.map((x) => BATHROOM_EXTRA_LABEL[x]).join('·') : '없음' });
    }
  }
  const scopesAll = Array.isArray(c?.subScopes) ? c.subScopes : [];
  const hasKitchen = (trade === 'kitchen' || scopesAll.includes('kitchen')) && !kitchenDemoOnly(c);
  if (hasKitchen) {
    const lenAnswered = c?.kitchen?.lengthAnswered === true && Number(c?.kitchen?.lengthM) > 0;
    groups.push({ id: 'kitchenLength', label: '주방 길이', answered: lenAnswered });
    if (lenAnswered) answered.push({ id: 'kitchenLength', axis: '주방 길이', label: `${c.kitchen.lengthM}m` });
    if (kitchenShapeApplicable(c, trade)) {
      const shape = kitchenShapeKnown(c);
      groups.push({ id: 'kitchenShape', label: '주방 형태', answered: !!shape, surveyOnly: true });
      if (shape) answered.push({ id: 'kitchenShape', axis: '주방 형태', label: KITCHEN_SHAPE_LABEL[shape] });
      // 부가공정 (착수 5탄) — 후드·싱크볼·벽타일·상판 포함 여부.
      const kitchenExtras = extrasKnown(c, 'kitchen');
      groups.push({ id: 'kitchenExtras', label: '주방 부가공정', answered: !!kitchenExtras, surveyOnly: true });
      if (kitchenExtras) answered.push({ id: 'kitchenExtras', axis: '주방 부가공정', label: kitchenExtras.length ? kitchenExtras.map((x) => KITCHEN_EXTRA_LABEL[x]).join('·') : '없음' });
    }
  }
  const hasKitchenShared = sharedKitchenDemolitionApplicable(c, trade);
  if (hasKitchenShared) {
    const sharedK = c?.kitchen?.sharedDemolition || '';
    groups.push({ id: 'sharedKitchenDemolition', label: '싱크대 철거 공유', answered: ['included', 'separate'].includes(sharedK) });
    if (sharedK === 'included') answered.push({ id: 'sharedKitchenDemolition', axis: '싱크대 철거', label: '전체 철거에 포함' });
    else if (sharedK === 'separate') answered.push({ id: 'sharedKitchenDemolition', axis: '싱크대 철거', label: '별도로 계산' });
  }
  // 자재 등급 (착수 5탄, 답사 단계) — 시공 공종이 있을 때만. 도배 바탕
  // 티어·욕실 600각 토글과 별개 축이다(자재 자체의 등급).
  if (materialGradeApplicable(c, trade)) {
    const grade = materialGradeKnown(c);
    groups.push({ id: 'materialGrade', label: '자재 등급', answered: !!grade, surveyOnly: true });
    if (grade) answered.push({ id: 'materialGrade', axis: '자재 등급', label: MATERIAL_GRADE_LABEL[grade] });
  }
  return {
    hasWall,
    hasBath,
    hasKitchen,
    hasKitchenShared,
    hasConstructionQ: hasWall || hasBath || hasKitchenShared || hasKitchen,
    groups,
    // optional(욕실 면적)·surveyOnly(규모 축) 그룹은 가견적 참고 개수에
    // 세지 않는다 — 규모 축은 답사에서 답하고 최종 게이트만 막는다.
    unansweredCount: groups.filter((g) => !g.answered && !g.optional && !g.surveyOnly).length,
    answered,
  };
}

// 버튼 한 번의 상태 전환. 모드가 바뀌면 그 모드에서 죽은 값(프리미엄·부분방수·
// 포함 제외 플래그·공유 답)을 정리해 다음 모드로 이월되지 않게 한다.
export function constructionPatch(c, action) {
  const wp = { ...(c?.wallpaper || {}) };
  const bath = { ...(c?.bathroom || {}) };
  const kitchen = { ...(c?.kitchen || {}) };
  const demo = { ...(c?.demolition || {}) };
  // 품수·차량 축 (정확도 착수 3탄) — 기록·표시 전용, 가격 반영 없음.
  if (typeof action === 'string' && action.startsWith('demoLabor:') && action !== 'demoLabor:unknown') {
    const [people, days] = action.slice('demoLabor:'.length).split('x').map(Number);
    if (Number.isInteger(people) && people >= 1 && people <= 30
      && Number.isFinite(days) && days >= 0.5 && days <= 30) {
      return { demolition: { ...demo, laborPeople: people, laborDays: days, laborAnswered: true, laborUnknown: false } };
    }
    return {};
  }
  if (typeof action === 'string' && action.startsWith('wasteVehicles:') && action !== 'wasteVehicles:unknown') {
    const count = Number(action.slice('wasteVehicles:'.length));
    if (Number.isInteger(count) && count >= 1 && count <= 100) {
      return { demolition: { ...demo, wasteVehicleCount: count, wasteVehiclesAnswered: true, wasteVehiclesUnknown: false } };
    }
    return {};
  }
  if (typeof action === 'string' && action.startsWith('wasteCharacter:') && action !== 'wasteCharacter:unknown') {
    const character = action.slice('wasteCharacter:'.length);
    if (WASTE_CHARACTERS.includes(character)) {
      return { demolition: { ...demo, wasteCharacter: character, wasteCharacterAnswered: true, wasteCharacterUnknown: false } };
    }
    return {};
  }
  // 벽·마감 축 (정확도 착수 4탄) — 기록·표시 전용, 가격 반영 없음.
  if (typeof action === 'string' && action.startsWith('demoWall:') && action !== 'demoWall:unknown') {
    const kind = action.slice('demoWall:'.length);
    if (WALL_KINDS.includes(kind)) {
      return { demolition: { ...demo, wallKind: kind, wallAnswered: true, wallUnknown: false } };
    }
    return {};
  }
  if (typeof action === 'string' && action.startsWith('demoFinish:') && action !== 'demoFinish:unknown') {
    const kind = action.slice('demoFinish:'.length);
    if (FINISH_KINDS.includes(kind)) {
      return { demolition: { ...demo, finishKind: kind, finishAnswered: true, finishUnknown: false } };
    }
    return {};
  }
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
  // 규모 축 (정확도 착수 2탄) — 기록·표시 전용, 가격 반영 없음.
  // 모름으로 돌리면 값을 지운다(모름은 완료로 인정하지 않는 기간 축 전례).
  if (typeof action === 'string' && action.startsWith('bathKans:') && action !== 'bathKans:unknown') {
    const kans = Number(action.slice('bathKans:'.length));
    if (Number.isInteger(kans) && kans >= 1 && kans <= 20) {
      return { bathroom: { ...bath, kans, kansAnswered: true, kansUnknown: false } };
    }
    return {};
  }
  if (typeof action === 'string' && action.startsWith('wpRooms:') && action !== 'wpRooms:unknown') {
    const rooms = Number(action.slice('wpRooms:'.length));
    if (Number.isInteger(rooms) && rooms >= 1 && rooms <= 20) {
      return { wallpaper: { ...wp, rooms, roomsAnswered: true, roomsUnknown: false } };
    }
    return {};
  }
  if (typeof action === 'string' && action.startsWith('kitchenShape:') && action !== 'kitchenShape:unknown') {
    const shape = action.slice('kitchenShape:'.length);
    if (KITCHEN_SHAPES.includes(shape)) {
      return { kitchen: { ...kitchen, shape, shapeAnswered: true, shapeUnknown: false } };
    }
    return {};
  }
  // 부가공정·등급 축 (정확도 착수 5탄) — 기록·표시 전용, 가격 반영 없음.
  // 부가공정은 포함 목록을 '-'로 이어 적고, 없음은 none이다.
  for (const [prefix, kind] of [['wpExtras:', 'wallpaper'], ['bathExtras:', 'bathroom'], ['kitchenExtras:', 'kitchen']]) {
    if (typeof action === 'string' && action.startsWith(prefix) && action !== `${prefix}unknown`) {
      const raw = action.slice(prefix.length);
      const def = EXTRA_DEFS[kind];
      const list = raw === 'none' ? [] : raw.split('-');
      if (list.every((x) => def.items.includes(x)) && new Set(list).size === list.length) {
        const obj = kind === 'wallpaper' ? wp : kind === 'bathroom' ? bath : kitchen;
        return { [def.field]: { ...obj, extras: list, extrasAnswered: true, extrasUnknown: false } };
      }
      return {};
    }
  }
  if (typeof action === 'string' && action.startsWith('materialGrade:') && action !== 'materialGrade:unknown') {
    const grade = action.slice('materialGrade:'.length);
    if (MATERIAL_GRADES.includes(grade)) {
      return { survey: { ...(c?.survey || {}), materialGrade: grade, materialGradeAnswered: true, materialGradeUnknown: false } };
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
    case 'bathKans:unknown':
      return { bathroom: { ...bath, kans: 0, kansAnswered: false, kansUnknown: true } };
    case 'wpRooms:unknown':
      return { wallpaper: { ...wp, rooms: 0, roomsAnswered: false, roomsUnknown: true } };
    case 'wpCeiling:included':
    case 'wpCeiling:excluded':
      return { wallpaper: { ...wp, ceiling: action.slice('wpCeiling:'.length), ceilingAnswered: true, ceilingUnknown: false } };
    case 'wpCeiling:unknown':
      return { wallpaper: { ...wp, ceiling: '', ceilingAnswered: false, ceilingUnknown: true } };
    case 'kitchenShape:unknown':
      return { kitchen: { ...kitchen, shape: '', shapeAnswered: false, shapeUnknown: true } };
    case 'demoLabor:unknown':
      return { demolition: { ...demo, laborPeople: 0, laborDays: 0, laborAnswered: false, laborUnknown: true } };
    case 'wasteVehicles:unknown':
      return { demolition: { ...demo, wasteVehicleCount: 0, wasteVehiclesAnswered: false, wasteVehiclesUnknown: true } };
    case 'wasteCharacter:unknown':
      return { demolition: { ...demo, wasteCharacter: '', wasteCharacterAnswered: false, wasteCharacterUnknown: true } };
    case 'demoWall:unknown':
      return { demolition: { ...demo, wallKind: '', wallAnswered: false, wallUnknown: true } };
    case 'demoFinish:unknown':
      return { demolition: { ...demo, finishKind: '', finishAnswered: false, finishUnknown: true } };
    case 'wpExtras:unknown':
      return { wallpaper: { ...wp, extras: [], extrasAnswered: false, extrasUnknown: true } };
    case 'bathExtras:unknown':
      return { bathroom: { ...bath, extras: [], extrasAnswered: false, extrasUnknown: true } };
    case 'kitchenExtras:unknown':
      return { kitchen: { ...kitchen, extras: [], extrasAnswered: false, extrasUnknown: true } };
    case 'materialGrade:unknown':
      return { survey: { ...(c?.survey || {}), materialGrade: '', materialGradeAnswered: false, materialGradeUnknown: true } };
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
  const demo = { ...(c?.demolition || {}) };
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
    case 'bathroomKans':
      return { bathroom: { ...bath, kans: 0, kansAnswered: false, kansUnknown: false } };
    case 'wallpaperRooms':
      return { wallpaper: { ...wp, rooms: 0, roomsAnswered: false, roomsUnknown: false } };
    case 'wallpaperCeiling':
      return { wallpaper: { ...wp, ceiling: '', ceilingAnswered: false, ceilingUnknown: false } };
    case 'kitchenShape':
      return { kitchen: { ...kitchen, shape: '', shapeAnswered: false, shapeUnknown: false } };
    case 'demolitionLabor':
      return { demolition: { ...demo, laborPeople: 0, laborDays: 0, laborAnswered: false, laborUnknown: false } };
    case 'wasteVehicles':
      return { demolition: { ...demo, wasteVehicleCount: 0, wasteVehiclesAnswered: false, wasteVehiclesUnknown: false } };
    case 'wasteCharacter':
      return { demolition: { ...demo, wasteCharacter: '', wasteCharacterAnswered: false, wasteCharacterUnknown: false } };
    case 'demolitionWall':
      return { demolition: { ...demo, wallKind: '', wallAnswered: false, wallUnknown: false } };
    case 'demolitionFinish':
      return { demolition: { ...demo, finishKind: '', finishAnswered: false, finishUnknown: false } };
    case 'wallpaperExtras':
      return { wallpaper: { ...wp, extras: [], extrasAnswered: false, extrasUnknown: false } };
    case 'bathroomExtras':
      return { bathroom: { ...bath, extras: [], extrasAnswered: false, extrasUnknown: false } };
    case 'kitchenExtras':
      return { kitchen: { ...kitchen, extras: [], extrasAnswered: false, extrasUnknown: false } };
    case 'materialGrade':
      return { survey: { ...(c?.survey || {}), materialGrade: '', materialGradeAnswered: false, materialGradeUnknown: false } };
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
