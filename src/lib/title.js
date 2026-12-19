// 현장 제목 만들기 — storage(초기 청크)가 classify 전체(분류 엔진)를 끌어오지
// 않도록 제목 헬퍼만 분리했다 (라운드23 초기청크 축소). classify.js가 재수출한다.
import { TRADES } from './constants.js';
import { partialOf, PARTIAL_ITEMS } from './partial.js';
import { stripNegatedScope, normalizeTypos } from './engine/text.js';

export const PARTIAL_LABEL = Object.fromEntries(Object.entries(PARTIAL_ITEMS).map(([id, def]) => [id, def.label]));

// 머리글에 쓰는 짧은 이름 — '장판·마루 34평 + 욕실·화장실 2칸 …'처럼 길면 폰에서 안 읽힌다.
const PARTIAL_SHORT = {
  sign: '간판',
  sink: '싱크대',
  builtin: '붙박이',
  aircon: '에어컨',
  airconOutdoor: '실외기',
  partition: '가벽',
  window: '샷시',
  ceiling: '텍스',
  deck: '데크',
  furniture: '가구',
  floor: '장판',
  woodFloor: '마루',
  decoTile: '데코타일',
  wallpaper: '벽지',
  bathroom: '욕실',
  shelf: '선반',
  door: '문짝',
  lighting: '등기구',
  masonry: '조적기둥',
  molding: '몰딩',
  tile: '타일',
  shoecabinet: '신발장',
  bathtub: '욕조',
  showerbooth: '샤워부스',
  fixture: '도기',
  glass: '유리',
};

// 부분 철거 제목 — "안동 34평 장판·욕실2·샷시·싱크대 철거"처럼 무엇을 뜯는지 바로 보이게
export function partialTitle(items = [], { region = '', pyung = 0 } = {}) {
  const names = items.map((it) => {
    const label = PARTIAL_SHORT[it.id] || PARTIAL_LABEL[it.id] || '철거';
    const qty = Number(it.qty) || 1;
    // 현장 평수를 이미 제목에 넣었으면 장판 34평을 또 붙이지 않는다
    if (it.unit === '평' && pyung) return label;
    if (qty > 1) return `${label}${qty}${it.unit === 'm' ? 'm' : ''}`;
    return label;
  });
  const cap = names.join('·').length <= 18 ? names.length : 4;
  const head = names.slice(0, cap).join('·');
  const rest = names.length > cap ? ` 외 ${names.length - cap}` : '';
  return [region, pyung ? `${pyung}평` : '', `${head}${rest} 철거`].filter(Boolean).join(' ');
}

// 도배 단독 제목 (라운드23 P2) — 도배만인데 '도배·장판'으로 뜨면 범위 오해가 생긴다
export function wallpaperLabel(raw = '') {
  const t = stripNegatedScope(normalizeTypos(String(raw || ''))).text; // 라운드801: 장반·도베 오타 제목-가격 불일치
  const wall = /도배|벽지|실크|합지/.test(t);
  const floor = /장판|마루|데코타일/.test(t);
  if (wall && !floor) return '도배';
  if (floor && !wall) return /장판|데코타일/.test(t) ? '장판' : '마루';
  return /마루/.test(t) && !/장판/.test(t) ? '도배·마루' : '도배·장판'; // 359 마루 제목 오표기
}
export const TRADE_TITLE = {
  demolition: '철거',
  wallpaper: '도배·장판',
  bathroom: '욕실',
  kitchen: '주방',
  tilewaterproof: '타일·방수',
  plaster: '바닥 미장',
  carpentry: '목공·문·몰딩',
  electric: '전기·조명',
  plumbing: '설비·배관',
  film: '필름·시트지',
  groundwork: '기초·토목',
  window: '창호',
  waste: '폐기물 처리',
  labor: '인력 지원',
  repair: '부분 수선',
  combined: '전체 인테리어',
  custom: '현장',
};

// 복합 현장의 제목 — 철거+정지를 '전체 인테리어'라고 부르면 현장과 안 맞는다.
const SCOPE_TITLE = {
  demolition: '철거',
  groundwork: '기초·정지',
  // 라운드336: wallpaper 범위는 도배만 계산하는데 제목이 '도배·장판'이라
  // 장판을 안 말한 현장(도배·페인트 등) 문서에 장판이 약속처럼 찍혔다.
  wallpaper: '도배',
  floor: '장판',
  paint: '도장',
  bathroom: '욕실',
  kitchen: '주방',
  entrance: '현관',
  plaster: '바닥 미장',
  carpentry: '문·몰딩',
  electric: '전기·조명',
  window: '창호',
  film: '필름',
  tilewaterproof: '타일·방수',
  plumbing: '설비',
};
export function combinedTitle(scopes = []) {
  const names = scopes.filter((s) => SCOPE_TITLE[s]).map((s) => SCOPE_TITLE[s]);
  if (!names.length) return '전체 인테리어';
  // 라운드336: 철거+도배+장판 3범위를 '전체 인테리어'로 부르면 욕실·주방까지
  // 포함된 것으로 오해한다. 전체 인테리어는 범위가 넓을 때만 쓴다.
  const interiorish = scopes.some((s) => ['wallpaper', 'bathroom', 'kitchen', 'entrance'].includes(s));
  if (interiorish && names.length >= 5) return '전체 인테리어';
  return names.slice(0, 4).join('·');
}

// 현장 제목 자동 만들기 — 공종을 바꾸면 제목도 같이 맞춘다(사용자가 직접 고친 제목은 건드리지 않는다).
export function autoCaseTitle(c, tradeOverride, scopesOverride) {
  const trade = tradeOverride || c?.trade;
  const region = c?.region && c.region !== '기타' ? c.region : '';
  const size = c?.sizeValue ? `${c.sizeValue}${c.sizeUnit || ''}` : '';
  // 가벽·칸막이 목공 — '8m 철거'가 아니라 '8m 가벽·룸3 목공'으로 부른다
  if (c?.partition && (trade === 'carpentry' || c?.trade === 'carpentry')) {
    const p = c.partition;
    return [region, p.meters ? `${p.meters}m` : '', `가벽${p.rooms ? `·룸${p.rooms}` : ''} 목공`].filter(Boolean).join(' ');
  }
  const scopes = scopesOverride || (Array.isArray(c?.subScopes) ? c.subScopes : []);
  // 부분 철거는 '2개 철거' 대신 '간판 2개 철거' — 무엇을 뜯는지 제목에 남긴다
  const partial = trade === 'demolition' ? partialOf(c) : { on: false };
  if (partial.on && Array.isArray(partial.items) && partial.items.length) {
    const pyung = parseFloat(c?.sizeValue) || 0;
    return partialTitle(partial.items, { region, pyung: c?.sizeUnit === '평' ? pyung : 0 });
  }
  const label = trade === 'combined' ? combinedTitle(scopes) : trade === 'wallpaper' ? wallpaperLabel(`${c?.notes || ''} ${c?.rawInput || ''}`) : TRADE_TITLE[trade] || TRADES[trade]?.short || '현장';
  return [region, size, label].filter(Boolean).join(' ') || '새 현장';
}
