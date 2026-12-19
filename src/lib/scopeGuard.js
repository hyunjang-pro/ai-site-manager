// 부정·부분 범위 확인 게이트 (라운드14) — 패턴 암기가 아니라 "포함 범위와 충돌하는 신호"를 잡는다.
//
// 라운드13까지는 알려진 부정 문구("장판은 안 해요")만 정확히 반영해서, 표현을 바꾸면
// ("장판은 다음에 할게요", "실크는 싫고 합지로", "폐기물은 저희가 치울게요") 같은 오독이
// 게이트 열린 채 다시 나갔다. 여기서는 순서를 뒤집는다:
//   1) stripNegatedScope가 정확히 지운 부정은 그대로 통과(가격이 맞다).
//   2) 부정·연기·직접처리·유지·부분 신호가 있는데 그 대상이 지금 견적의 포함 범위에
//      여전히 들어 있으면, 표현이 처음 보는 것이어도 확인 질문으로 게이트를 닫는다.
//   3) 공간·부위·부분품목만("천장만", "거실만", "줄눈만")처럼 전체 규모 가격으로
//      계산되는데 범위가 좁혀진 신호도 같은 방식으로 막는다.
// 정상 문장(일정·부가세 별도·엘베 없이·수량만 등)은 신호로 세지 않아 과차단을 줄인다.
import { josa } from './josa.js';
import { MOVE_KEEP_STEM_SRC, KEEP_STATE_STEM_SRC, WASTE_SELF_STEM_SRC, PLAIN_STEM_SRC, PRED_END_SRC, PROHIBIT_SRC, prohibitDecisions, prohibitTargets, maskMartialHall, maskWholeScopeOverride, normalizeNumerals, normalizeTypos } from './engine/text.js';
// 확인 질문 조사 — '은(는)' 표기를 그대로 노출하지 않고 받침에 맞게 붙인다 (라운드18 P2)
const jp = (word, pair) => josa(word, pair).slice(String(word).length);
//
// 라운드15 — 교차검수 r14 P1 잔여: 확인 게이트가 포함 범위 목록과의 충돌만 봐서, 목록 밖
// 대상(간판·화장실·바닥·상부장)을 남기거나 사전에 없는 부분 표현(둘 중·한쪽만·방 2개만)을
// 쓰면 게이트가 열린 채 틀렸다. 순서를 한 번 더 뒤집는다:
//   4) 부정·유지·부분 신호가 있는데 표적을 특정하지 못하거나(사전 밖 대상) 표적이
//      이 공종의 전체 범위(universe) 안에 있는데 가격·문자가 그만큼 좁혀지지 않았으면
//      기본 차단한다. 정확히 반영된 경우(폐기물 제외·둘 중 선택·모델링된 X만과
//      모순 없는 유지)만 통과한다.
//   5) 대신 정상 문장 과차단 프로브(일정·잔금·부가세·엘베·가구/에어컨/후드 유지·
//      주말만/현금만 등)로 균형을 고정한다 — 회귀 test/round15-v331.mjs.

// 개념 사전 — 별칭 → 개념. kind: scope(공종 범위) material(자재 선택) space(공간)
// part(부위) sub(부분품목) method(공법) waste(폐기물)
const CONCEPTS = [
  ['wallpaper', '도배', 'scope', /도배|벽지/],
  ['silk', '실크 도배', 'material', /실크/],
  ['hapji', '합지 도배', 'material', /합지/],
  ['floor', '장판', 'scope', /장판/],
  ['wood', '마루', 'scope', /강마루|원목마루|마루/],
  ['demolition', '철거', 'scope', /철거/],
  ['overlay', '덧방', 'method', /덧방/],
  ['fulldemo', '올철거', 'method', /올철거/],
  ['waste', '폐기물', 'waste', /폐기물|폐자재|반출|잔재|쓰레기/],
  ['tile', '타일', 'scope', /타일/],
  ['grout', '줄눈', 'sub', /줄눈/],
  ['waterproof', '방수', 'scope', /방수/],
  ['bathroom', '욕실', 'space', /욕실(?!\s*문)|화장실(?!\s*문)/], // 라운드791: 욕실문 속 욕실이 공간으로 읽혀 '욕실만' 게이트
  ['kitchen', '주방', 'space', /주방|부엌/],
  ['sink', '싱크대', 'scope', /싱크대|씽크대/],
  ['counter', '상판', 'sub', /상판/],
  ['window', '창호', 'scope', /창호|샷시|샤시|창문/],
  ['door', '문', 'scope', /문짝|문틀|방문|현관문|욕실문|화장실문|중문|(?<![가-힣])문(?![가-힣])/] /* 라운드791: 욕실문만 '욕실만' 게이트 과차단 */,
  ['doorframe', '문틀', 'sub', /문틀/],
  ['molding', '몰딩·걸레받이', 'sub', /몰딩|걸레받이/],
  ['film', '필름', 'scope', /필름|시트지/],
  ['paint', '페인트', 'scope', /페인트|도장/],
  ['ceiling', '천장', 'part', /천장/],
  ['wall', '벽', 'part', /(?<![가-힣])벽(?![가-힣])|벽면/],
  ['floorpart', '바닥', 'part', /바닥/],
  ['living', '거실', 'space', /거실/],
  ['master', '안방', 'space', /안방/],
  ['room', '방', 'space', /(?<![가-힣])방(?=\s*(?:하나|한|두|세|\d|만|은|는|이|가|도))/],
  ['entrance', '현관', 'space', /현관/],
  ['balcony', '베란다', 'space', /베란다|발코니/],
  ['furniture', '가구', 'sub', /가구|침대|소파|장롱|(?<!아일랜드\s?)식탁|책상|서랍장|책장|피아노|화장대|옷장|테이블|의자/],
  ['fixtureonly', '집기', 'sub', /집기|비품/],
  ['aircon', '에어컨', 'sub', /에어컨|에어콘/],
  ['sign', '간판', 'sub', /간판/],
  ['builtin', '붙박이장', 'sub', /붙박이장|붙박이|수납장/],
  ['partition', '가벽', 'scope', /가벽|칸막이/],
  ['insulation', '단열', 'scope', /단열|이보드/],
  ['electric', '전기·조명', 'scope', /전기|조명|전등|등기구|콘센트|스위치/], // 라운드771: 스위치만 과차단 해소
  ['plumbing', '배관', 'scope', /배관|수도|보일러/],
  ['meter', '수도계량기', 'sub', /수도계량기|계량기|가스계량기/],
  ['masonry', '조적기둥·벽', 'sub', /조적기둥|조적벽|벽기둥/],
  ['faucet', '수전', 'sub', /수전|수도꼭지|샤워기/],
  ['toilet', '변기', 'sub', /양변기|변기/],
  ['fixtures', '도기', 'sub', /도기/],
  ['basin', '세면대', 'sub', /세면대|세면기/],
  ['silicone', '실리콘', 'sub', /실리콘|코킹/],
  ['mosquito', '방충망', 'sub', /방충망/],
  ['doorlock', '도어락', 'sub', /도어락/],
  ['glass', '유리', 'sub', /유리/],
  ['glassdoor', '유리문', 'sub', /유리문/],
  ['outdoor', '실외기', 'sub', /실외기/],
  ['boiler', '보일러', 'sub', /보일러/],
  ['marble', '대리석', 'sub', /대리석/],
  ['duct', '덕트', 'sub', /덕트/],
  ['sprinkler', '스프링클러', 'sub', /스프링클러/],
  ['firedoor', '방화문', 'sub', /방화문/],
  ['railing', '난간', 'sub', /난간/],
  ['ventilator', '환풍기', 'sub', /환풍기/],
  ['cooktop', '쿡탑·인덕션', 'sub', /쿡탑|인덕션/],
  ['artwall', '아트월', 'sub', /아트월/],
  ['bedroom', '침실', 'space', /침실|작은방|큰방|드레스룸|팬트리|다용도실|세탁실/],
  ['upper', '상부장', 'sub', /상부장/],
  ['lower', '하부장', 'sub', /하부장/],
  ['showerbooth', '샤워부스', 'sub', /샤워부스|샤워\s*부스/],
  ['bathtub', '욕조', 'sub', /욕조/],
  ['shoecabinet', '신발장', 'sub', /신발장/],
  ['mirror', '거울', 'sub', /거울/],
  ['shelf', '선반', 'sub', /선반/],
  ['island', '아일랜드', 'sub', /아일랜드\s*식탁|아일랜드/],
  ['hood', '후드', 'accessory', /후드/],
  ['curtain', '커튼', 'accessory', /커튼|블라인드/],
  ['appliance', '가전', 'accessory', /냉장고|세탁기|건조기/],
  ['expansion', '확장', 'nonscope', /확장/],
  ['material', '자재', 'material', /(?<!폐)자재/], // 폐자재 속 자재는 자재비가 아니다 (라운드27)
];
const conceptOf = (id) => CONCEPTS.find(([c]) => c === id);
function conceptsIn(text) {
  // 무도장 업종 속 '도장'은 페인트 개념이 아니다 (라운드33) — 표적 표기는 원문 유지
  const t = maskMartialHall(String(text || ''));
  return CONCEPTS.filter(([, , , re]) => re.test(t)).map(([id]) => id);
}

// 공종별 "가격에 들어가는 구성" — 부정 대상이 여기 있는데 안 빠졌으면 충돌이다.
function includedConcepts({ trade, workText, subScopes = [], wasteExcluded, partialItems = [] }) {
  const mentioned = new Set(conceptsIn(workText));
  const inc = new Set();
  const add = (...ids) => ids.forEach((i) => inc.add(i));
  switch (trade) {
    case 'wallpaper':
      // 언급된 것만 가격에 들어간다 (도배만=도배, 장판만=장판, 둘 다 언급=둘 다)
      if (mentioned.has('wallpaper') || mentioned.has('silk') || mentioned.has('hapji')) add('wallpaper');
      if (mentioned.has('silk')) add('silk');
      if (mentioned.has('floor')) add('floor');
      if (mentioned.has('wood')) add('wood');
      if (!inc.size) add('wallpaper', 'floor');
      break;
    case 'demolition':
      add('demolition');
      if (!wasteExcluded) add('waste');
      partialItems.forEach((i) => { if (conceptOf(i)) add(i); });
      break;
    case 'bathroom':
      if (/(?:양변기|변기|세면대|세면기)[^,.]{0,14}만/.test(workText)
        && /교체|설치|갈아|바꾸|새로/.test(workText)
        && !/도기\s*만|타일(?:은|는|을|를|도)?\s*(?:교체|시공|덧방|철거|새로|붙이)|덧방|올수리|리모델링/.test(workText)) {
        // 변기만·세면대만 단독 모델 (라운드37) — 말한 품목만 가격에 들어간다
        add('bathroom');
        if (/양변기|변기/.test(workText)) add('toilet');
        if (/세면대|세면기/.test(workText)) add('basin');
      } else if (/도기\s*만/.test(workText)
        && !/타일(?:은|는|을|를|도)?\s*(?:교체|시공|덧방|철거|새로|붙이)|덧방|올수리|리모델링/.test(workText)) {
        add('bathroom', 'fixtures', 'toilet', 'basin');
      } else if (/타일\s*만/.test(workText)) add('bathroom', 'tile');
      else if (/덧방/.test(workText)) {
        add('bathroom', 'tile', 'overlay');
        ['fixtures', 'toilet', 'basin', 'faucet'].forEach((i) => { if (mentioned.has(i)) add(i); });
      } else add('bathroom', 'tile', 'toilet', 'basin', 'fixtures', 'waterproof');
      if (mentioned.has('overlay')) add('overlay');
      if (mentioned.has('fulldemo')) add('fulldemo');
      break;
    case 'kitchen':
      if (/상판\s*만/.test(workText)) add('kitchen', 'counter');
      else add('kitchen', 'sink', 'counter');
      break;
    case 'combined': {
      // 세부 범위(상판만·타일만·도기만)는 복합에서도 그 범위만 가격에 들어간다
      // (라운드34 교차검수 P1 — 포함 목록이 전체로 잡혀 유지 신호와 충돌하던 것).
      const fixtureOnly = /도기\s*만/.test(workText)
        && !/타일(?:은|는|을|를|도)?\s*(?:교체|시공|덧방|철거|새로|붙이)|덧방|올수리|리모델링/.test(workText);
      const singleFixture = !fixtureOnly && /(?:양변기|변기|세면대|세면기)[^,.]{0,14}만/.test(workText)
        && /교체|설치|갈아|바꾸|새로/.test(workText)
        && !/타일(?:은|는|을|를|도)?\s*(?:교체|시공|덧방|철거|새로|붙이)|덧방|올수리|리모델링/.test(workText);
      const tileOnly = /타일\s*만/.test(workText) && !fixtureOnly;
      const counterOnly = /상판\s*만/.test(workText);
      const map = {
        demolition: ['demolition', 'waste'], wallpaper: ['wallpaper'], floor: ['floor', 'wood'],
        bathroom: singleFixture ? ['bathroom', 'toilet', 'basin']
          : fixtureOnly ? ['bathroom', 'fixtures', 'toilet', 'basin']
          : tileOnly ? ['bathroom', 'tile']
          : /덧방/.test(workText) ? ['bathroom', 'tile', 'overlay']
          : ['bathroom', 'tile', 'toilet', 'basin', 'fixtures', 'waterproof'],
        kitchen: counterOnly ? ['kitchen', 'counter'] : ['kitchen', 'sink', 'counter'],
        window: ['window'], carpentry: ['door', 'molding', 'partition'], electric: ['electric'],
        film: ['film'], paint: ['paint'], entrance: ['entrance'], plaster: ['floorpart'],
        tilewaterproof: ['tile', 'waterproof'],
      };
      (subScopes || []).forEach((sc) => (map[sc] || []).forEach((i) => inc.add(i)));
      if (!inc.size) mentioned.forEach((i) => inc.add(i));
      break;
    }
    case 'window': add('window'); break;
    case 'carpentry': add('door', 'molding', 'partition'); break;
    case 'electric': add('electric'); break;
    case 'plumbing': add('plumbing', 'faucet'); break;
    case 'tilewaterproof': add('tile', 'waterproof'); break;
    case 'film': add('film'); break;
    case 'paint': add('paint'); break;
    case 'waste': add('waste'); break;
    default:
      mentioned.forEach((i) => inc.add(i));
  }
  // 자재비는 모든 시공 견적에 들어간다 — "자재는 직접 준비"는 가격과 충돌한다
  if (!['waste', 'labor', 'unclassified'].includes(trade)) inc.add('material');
  return inc;
}

// 'X만'으로 좁혀도 가격이 그 범위대로 나오는 조합 (모델링된 제한)
const MODELED_ONLY = {
  wallpaper: ['wallpaper', 'floor', 'wood', 'living', 'master', 'bedroom'], // 거실만·안방만 도배는 방 규모로 모델링된다 (라운드751 과차단) · 라운드801: 작은방·큰방·침실만도 같은 방 규모 모델이라 게이트 면제
  demolition: ['demolition', 'waste', 'furniture', 'fixtureonly', 'aircon', 'sign', 'builtin', 'sink', 'window', 'door', 'partition', 'floor', 'wallpaper', 'wood', 'tile', 'bathtub', 'showerbooth'],
  bathroom: ['tile', 'overlay', 'bathroom', 'fixtures', 'toilet', 'basin', 'bathtub', 'showerbooth'], // 변기만·세면대만·욕조만 단독 모델 (라운드37·761)
  kitchen: ['sink', 'counter', 'kitchen'],
  window: ['window'],
  carpentry: ['door', 'partition', 'shoecabinet', 'builtin', 'molding', 'shelf', 'doorlock'], // 신발장만·붙박이장만·몰딩만은 개소·평수 모델 (라운드751)
  electric: ['electric', 'ventilator'], // 환풍기만 개소 모델 (라운드761)
  plumbing: ['plumbing', 'faucet', 'toilet', 'basin', 'boiler'], // 샤워기·수전만 = 개소 부분품목 가격 (라운드15 과차단 완화)
  tilewaterproof: ['tile', 'waterproof'],
  film: ['film'],
  waste: ['waste'],
  repair: ['silicone', 'mosquito', 'door', 'paint', 'film', 'toilet', 'basin', 'faucet', 'mirror', 'doorlock', 'grout', 'shoecabinet', 'builtin', 'shelf', 'bathtub', 'showerbooth', 'ventilator', 'hood', 'cooktop', 'counter'], // 거울만·도어락만·인덕션만·상판만 개소 모델 (라운드751·761)
};

// 복합은 포함 공종에 따라 모델링된 'X만'이 달라진다 — 주방이 있으면 상판만,
// 욕실이 있으면 타일만·도기만, 도배가 있으면 도배만처럼 세부 범위가 가격에
// 그대로 반영되는 조합만 통과시킨다.
function allowedOnlyIds(trade, subScopes = []) {
  if (trade !== 'combined') return MODELED_ONLY[trade] || [];
  const map = {
    demolition: ['demolition', 'waste'], wallpaper: ['wallpaper'], floor: ['floor', 'wood'],
    bathroom: ['bathroom', 'tile', 'fixtures', 'overlay', 'toilet', 'basin'],
    kitchen: ['kitchen', 'sink', 'counter'], window: ['window'],
    carpentry: ['door', 'partition', 'molding'], electric: ['electric'], film: ['film'],
    paint: ['paint'], entrance: ['entrance'], plaster: ['floorpart'],
    tilewaterproof: ['tile', 'waterproof'],
  };
  const out = new Set();
  (subScopes || []).forEach((sc) => (map[sc] || []).forEach((i) => out.add(i)));
  return [...out];
}

// 공종별 전체 범위(universe) — 이 안의 대상을 남기거나 빼면 전체 규모 가격·문자와
// 어긋난다. 포함 가격 목록(includedConcepts)보다 넓다: 간판·화장실·바닥은 전체철거
// 가격에 줄로 안 잡혀도 "전체 철거" 문자와 충돌한다. 반대로 가구·에어컨·후드·조명처럼
// 이동·부속품이거나 그 공종 일이 아닌 대상은 넣지 않는다(정상 문장 과차단 방지).
const TRADE_UNIVERSE = {
  demolition: ['demolition', 'waste', 'sign', 'outdoor', 'boiler', 'plumbing', 'meter', 'masonry', 'glass', 'glassdoor', 'marble', 'duct', 'sprinkler', 'firedoor', 'railing', 'ventilator', 'cooktop', 'artwall', 'bedroom', 'electric', 'bathroom', 'kitchen', 'sink', 'counter', 'upper', 'lower', 'window', 'door', 'doorframe', 'partition', 'ceiling', 'wall', 'floorpart', 'floor', 'wallpaper', 'wood', 'tile', 'waterproof', 'builtin', 'shoecabinet', 'molding', 'balcony', 'entrance', 'living', 'master', 'room', 'fixtures', 'toilet', 'basin', 'showerbooth', 'bathtub', 'insulation', 'film', 'paint', 'shelf', 'island', 'doorlock', 'mosquito'],
  wallpaper: ['wallpaper', 'floor', 'wood', 'silk', 'hapji', 'ceiling', 'wall', 'floorpart', 'living', 'master', 'room', 'bedroom', 'balcony', 'entrance', 'artwall'],
  bathroom: ['bathroom', 'tile', 'waterproof', 'toilet', 'basin', 'faucet', 'fixtures', 'grout', 'silicone', 'ceiling', 'wall', 'floorpart', 'door', 'window', 'showerbooth', 'bathtub', 'mirror', 'marble', 'ventilator', 'glass'],
  kitchen: ['kitchen', 'sink', 'counter', 'upper', 'lower', 'tile', 'wall', 'island', 'shelf', 'cooktop', 'faucet', 'marble'],
  window: ['window', 'glass', 'glassdoor', 'railing'],
  carpentry: ['door', 'doorframe', 'molding', 'partition', 'builtin', 'shoecabinet', 'shelf'],
  electric: ['electric'],
  plumbing: ['plumbing', 'faucet', 'toilet', 'basin', 'bathtub'],
  tilewaterproof: ['tile', 'waterproof', 'grout', 'silicone', 'ceiling', 'wall', 'floorpart', 'bathroom', 'kitchen', 'balcony', 'entrance', 'living', 'room'],
  film: ['film', 'door', 'window', 'sink', 'builtin', 'molding', 'shoecabinet'],
  paint: ['paint', 'ceiling', 'wall', 'door', 'molding', 'balcony', 'living', 'room'],
  plaster: ['floorpart', 'wall'],
  waste: ['waste'],
  labor: [],
  repair: [],
};
function universeOf(trade, subScopes = []) {
  if (trade === 'combined') {
    const map = { demolition: 'demolition', wallpaper: 'wallpaper', floor: 'wallpaper', bathroom: 'bathroom', kitchen: 'kitchen', window: 'window', carpentry: 'carpentry', electric: 'electric', film: 'film', paint: 'paint', entrance: 'tilewaterproof', plaster: 'plaster' };
    const out = new Set();
    (subScopes || []).forEach((sc) => (TRADE_UNIVERSE[map[sc]] || []).forEach((i) => out.add(i)));
    if (!out.size) ['wallpaper', 'floor', 'bathroom', 'kitchen', 'ceiling', 'wall', 'floorpart', 'living', 'room', 'tile', 'waterproof'].forEach((i) => out.add(i));
    return out;
  }
  return new Set(TRADE_UNIVERSE[trade] || []);
}
// X만으로 좁힌 범위 안에 들어 있는 부위 — "도배만 + 천장 그대로"는 모순이라 차단,
// "타일만 + 도기 그대로"는 모순이 아니라 통과다.
const PART_OF = {
  ceiling: ['wallpaper', 'bathroom', 'paint'],
  wall: ['wallpaper', 'bathroom', 'paint', 'tile'],
  floorpart: ['floor', 'wood', 'bathroom'],
  counter: ['sink', 'kitchen'],
  upper: ['sink', 'kitchen'],
  lower: ['sink', 'kitchen'],
  waterproof: ['bathroom'],
  tile: ['bathroom'],
  toilet: ['bathroom'],
  basin: ['bathroom'],
  faucet: ['bathroom', 'kitchen'],
  fixtures: ['bathroom'],
  grout: ['tile', 'bathroom'],
  doorframe: ['door'],
  glass: ['window'],
  glassdoor: ['window', 'door'],
  outdoor: ['aircon'],
  boiler: ['plumbing'],
  bathtub: ['bathroom'],
  showerbooth: ['bathroom'],
  silk: ['wallpaper'],
  hapji: ['wallpaper'],
};
// 빼면 가격이 그만큼 정확히 줄어드는 제외 — 정확 반영이라 통과한다.
const EXCLUSION_MODELED = {
  wallpaper: ['wallpaper', 'floor', 'wood', 'silk', 'hapji'],
  demolition: ['waste'],
  bathroom: [],
  kitchen: [],
  combined: ['waste'],
};
// 이동·부속품 유지/제외는 전체 가격·문자와 충돌하지 않는다.
const ACCESSORY_IDS = ['furniture', 'aircon', 'hood', 'curtain'];
// 신호가 있어도 범위와 무관한 정상 낱말 (일정·돈·접근 조건·부속품)
const BENIGN_SIGNAL_NOUNS = /^(잔금|계약금|중도금|돈|금액|가격|비용|열어|닫아|손댈|손대|손볼|건드릴|고칠|바꿀|부가세|세금|일정|날짜|주말|평일|토요일|일요일|공휴일|엘베|엘리베이터|짐|주차|사다리차|가구|에어컨|에어콘|조명|후드|커튼|블라인드|냉장고|세탁기|확장|이사|입주|계약|상담|견적|사진|연락|전화|방문|확인|포함|걱정|문제|상관|필요|시간|오전|오후|저녁|아침|밤|야간|오늘|내일|모레|현금|카드|계좌|이체|송금|입금|결제|할인|서비스|무료|추가|변경|취소|연기|미리|먼저|업체|수거업체|처리업체|지인|아는|나중|다음|추후|명절|처리|반출|수거|트럭|대상|범위|창고|공동수거장|수거장|새집|마당|옥상|주차장|어르신|동네|마을|고물상|사촌|이웃|창고에)$/;
// 'X만'이어도 범위 제한이 아닌 낱말 (일정·결제·일반 동사)
// 라운드821 전수30차: 쓸만해요·할만해요의 '만'은 범위 제한이 아니라 술어다.
const BENIGN_ONLY_WORDS = /^(쓸|할|볼|주말|평일|토요일|일요일|현금|카드|계좌|이체|오늘|내일|모레|오전|오후|저녁|아침|지금|여기|저기|이것|그것|저것|하나|전부|모두|뜯기|해체|시공|교체|설치|공사|작업|수리|보수|청소|정리|확인|상담|견적|사진|전화|연락|방문|이사|입주|계약|결제|입금|송금|할인|무료|서비스|추가|변경|하루|이틀|사흘|나흘|일주일|한달|두달|반나절|오전중|오후중|실내|내부)$/;

const MARKERS = [
  ['negate', /말고|빼고|빼주세요|빼\s*주세요|제외|안\s*(?:해요|합니다|해|함|하고|할래요|할게요|하겠습니다|하려고)|(?<![가-힣])하지\s*(?:않|마세요|말)|싫고|싫어요|싫습니다|필요\s*없|생략|건너뛰|포함하지|포함\s*안|안\s*해도|하지\s*않아도|안\s*(?:치워도|버려도|처리해도|반출해도|가져가도|실어가도)\s*(?:돼|되|괜찮)|부담(?:돼서|되서|스러워서|이라)|비싸서|패스(?:할게요|해주세요|하고)|(?<![가-힣])(?!(?:걱정|연락|신경|부담|문의|상담|생각|늦|무리|서두르)하?지\s)[가-힣]{1,7}지\s*(?:마세요|말고|말아)/],
  ['defer', /다음에|나중에|추후|보류|미룰|미루|미뤄|다음\s*기회|다음번에|나중으로|연기(?:할게요|해주세요|하고)|(?:명절|설|추석)\s*(?:지나고|지나서|후|뒤)(?:에)?\s*(?:할게요|할래요|하려고|하겠습니다|할\s*거예요)|(?:한|두|세|몇)\s*(?:달|주)\s*(?:있다가|지나서|지나고)\s*(?:할게요|할래요|하려고|하겠습니다|할\s*거예요)|나중에\s*따로\s*(?:할게요|하겠습니다|할래요)|따로\s*(?:할게요|하겠습니다|할래요)|(?:다음\s*(?:주|달|해)|내년|(?:봄|여름|가을|겨울)(?:에|쯤)?|(?:이사|입주|계약)\s*(?:후|뒤|하고\s*나서|끝나고|끝나면)|몇\s*(?:주|달)\s*(?:뒤|후)|(?:한|두|세)\s*(?:주|달)\s*(?:뒤|후)|연말|연초|돈\s*(?:모아서|모으고|모이면|생기면)|(?:애들|아이들|애)?\s*방학(?:\s*때|에|하면|하고)?|월급\s*(?:받으면|나오면|들어오면)|보너스\s*받으면|여유\s*(?:생기면|되면)|형편\s*(?:되면|나아지면|풀리면)|시간\s*(?:되면|나면))(?:에|쯤)?\s*(?:할게요|할래요|하려고|하겠습니다|미룰게요|할\s*거예요)/],
  ['self', /(?:저희가|우리가|제가|본인이|직접|알아서|저희\s*쪽에서|우리\s*쪽에서)\s*(?:알아서\s*)?(?:치우|버리|처리|할게|하겠|준비|구매|사둘|사올|구해|정리|반출|실어|가져가|운반|떼어\s*(?:갈게요|가겠습니다|놓을게요)|빼\s*(?:놓을게요|둘게요)|빼놓을게요|치워\s*(?:놓을게요|둘게요)|옮겨\s*(?:놓을게요|둘게요|갈게요))|(?:저희\s*|우리\s*|아는\s*|지인\s*)?(?:트럭|용달|차)(?:으로|로)\s*(?:뺄게요|빼겠습니다|실어|가져갈게요|옮길게요|처리할게요|나를게요|치울게요)|실어\s*(?:갈게요|나를게요|나르겠습니다)|(?:업체|수거\s*업체|처리\s*업체)\s*(?:부르지|호출하지)\s*(?:마세요|말고)|(?:업체|수거\s*업체|처리\s*업체)?\s*(?:따로|별도로)\s*(?:업체\s*)?(?:부를게요|부르겠습니다|호출할게요|맡길게요|시킬게요)|떼어\s*(?:갈게요|가겠습니다|놓을게요|둘게요)|빼놓을게요|봉투에\s*(?:담아|담아서|넣어)|처리했어요|처리했습니다|불렀어요|불렀습니다|쌓아둘게요|쌓아뒀어요|갖다\s*놓을게요|가져가신대요|맡겼어요|계약했어요|책임(?:질게요|지겠습니다|지기로\s*했어요|져줄게요|져준대요)|알아봐(?:놨어요|놓았어요|뒀어요)|(?:구해|정해|예약해|섭외해)(?:놨어요|놓았어요|뒀어요)|(?:관리실|관리사무소|관리소)(?:에서|이|가)?\s*(?:처리해준대요|치워준대요|가져가기로\s*했어요|처리하기로\s*했어요|치워주기로\s*했어요|맡기로\s*했어요)/],
  ['keep', new RegExp(`(?:${MOVE_KEEP_STEM_SRC}|${KEEP_STATE_STEM_SRC})${PRED_END_SRC}|(?:${PLAIN_STEM_SRC})(?:다|대요|답니다)|${PROHIBIT_SRC}|` + /그대로요|그대로\s*(?:두고|사용|쓰고|유지|해\s*주세요|해주세요|예요|입니다|놔두[가-힣]*|놔둬\s*(?:주세요|줘|요)?)|그대로(?=[\s,.]|$)|유지(?:하고|해\s*주세요|해주세요)|살려\s*(?:두고|주세요)|남겨\s*(?:두고|두세요|두셔도\s*(?:돼요|됩니다)|주세요)|남겨두(?:세요|셔도\s*(?:돼요|됩니다))|남기고|남겨놓고|살리고|살려놓고|(?:계속|다시|그대로|기존대로)\s*(?:쓸|사용)|쓸\s*(?:거예요|거에요|겁니다|게요)|사용할\s*(?:거예요|겁니다)|손대지|손\s*안\s*대|건드리지|건들지|안\s*건드려도|놔두[가-힣]*|놔둬\s*(?:주세요|줘|요)?|내버려\s*두[가-힣]*|그냥\s*(?:두세요|두고|놔두[가-힣]*|놔둬\s*(?:주세요|줘)?)|두세요|둬\s*주세요|깨지\s*마세요|깨뜨리지|부수지\s*(?:마세요|말고)|뜯지\s*(?:마세요|말고)|손보지\s*(?:마세요|말고|말아)|망가뜨리지|망가트리지|훼손(?:하지|시키지)|상하게\s*하지|흠집\s*(?:내지|나지)|보존|지켜\s*(?:주세요|줘)|보호해\s*주세요|못\s*(?:건드|뜯|손대)|기존[^,.]{0,8}(?:사용|써\s*주세요|쓸게요|쓸래요)|재사용|재활용(?:할|해서|하려고)?|다시\s*활용|안\s*(?!(?:열리|열려|닫히|닫혀|돼|되|맞|보이|들리|잠겨|풀려|켜져|꺼져))[가-힣]{1,8}\s*(?:거예요|거에요|겁니다)|안\s*(?!(?:열리|열려|닫히|닫혀|돼|되|맞|보이|들리|잠겨|풀려|켜져|꺼져))[가-힣]{1,7}(?:게요|겠습니다|어요|아요|습니다|니다)/.source)],
  ['separate', /별도|없이|따로\s*(?:계산|청구|해\s*주세요|해주세요|해요|할게요|하겠습니다|할래요)/],
];
const MARKER_LABEL = {
  negate: '안 하기로 한 범위',
  defer: '다음에 하기로 한 범위',
  self: '직접 처리하기로 한 범위',
  keep: '그대로 두기로 한 범위',
  separate: '별도·없이로 말한 범위',
};

function splitSignalClauses(text) {
  return String(text || '')
    .split(/[,.;\n]|\s+하고\s+|\s+그리고\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// 원문 신호와 포함 범위를 대조한다. 반환: { unresolved: [{kind, concept, question}], signals: [...] }
export function analyzeScopeSignals({ text = '', workText = '', negated = [], trade = '', subScopes = [], wasteExcluded = false, partialOn = false, partialItems = [] } = {}) {
  // 라운드801 전수28차: 'X만 말고 Y도'는 제외가 아니라 X+Y 둘 다다 — 부정 신호로 읽지 않는다.
  // 라운드831 전수31차: '모두요'의 두요를 유지 술어(두+요)로 오인해
  // '도배 장판 모두요 24평'이 장판 유지 게이트로 막혔다 — 합산 종결로 맞춘다.
  text = String(text || '').replace(/([가-힣]{2,})만\s*말고\s*([가-힣]{2,})도(?=\s|$|해|교체|설치|시공)/g, '$1이랑 $2 ')
    .replace(/(모두|전부)요(?=\s|$)/g, '$1 해주세요')
    .replace(/둘\s*다요(?=\s|$)/g, '둘 다 해주세요');
  const unresolved = [];
  const signals = [];
  const seen = new Set();
  const push = (kind, conceptId, question) => {
    const key = `${kind}:${conceptId}`;
    if (seen.has(key)) return;
    seen.add(key);
    unresolved.push({ kind, concept: conceptId, question });
  };
  const included = includedConcepts({ trade, workText, subScopes, wasteExcluded, partialItems });
  const mentionedWork = new Set(conceptsIn(workText));
  const negatedConcepts = new Set();
  (negated || []).forEach((w) => conceptsIn(w).forEach((c) => negatedConcepts.add(c)));

  // 표적 표기는 손님이 쓴 낱말대로 (라운드24 P2: 벽지만 말했는데 '도배'로 표시 금지)
  const label = (id) => {
    if (id === 'wallpaper' && /벽지/.test(String(text || '')) && !/도배/.test(String(text || ''))) return '벽지';
    return conceptOf(id)?.[1] || id;
  };
  const conflictQuestion = (kind, id) =>
    `'${label(id)}'${jp(label(id), '은/는')} ${MARKER_LABEL[kind] || '범위'}로 말씀하셨는데, 지금 견적에는 '${label(id)}'${jp(label(id), '이/가')} 들어가 있습니다. 빼고 계산할지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.`;

  // 전체 선언이 부분·한정 부정을 뒤집는 구절은 신호로 세지 않는다 (라운드35).
  // "싱크대만 철거하면 안 돼요 24평 전체 다"·"부분 철거 아니고 전체 철거예요"의
  // 유지·부분 오인을 걷어내되, 다른 유지 신호(싱크대는 남겨주세요)는 그대로 막는다.
  // 오타 품목명은 분류·가격과 같은 표로 맞춰 읽는다 (라운드781) —
  // '싱크데만·세면데만·신발짱만'이 사전 밖 'X만' 게이트로 막히던 과차단 방지.
  const t = normalizeTypos(maskWholeScopeOverride(String(text || '')));
  const universe = universeOf(trade, subScopes);
  // 모델링된 제한(X만·수량만)이 있으면 그 밖 대상의 유지·제외는 모순이 아니다.
  // 단 제한 범위 안의 부위(도배만인데 천장 그대로)는 모순이라 차단한다.
  // 라운드801: 침실·작은방·큰방만 도배는 평수를 안 말했을 때만 방 규모로
  // 모델링된다 — 집 평수(24평)를 말하면 전체 규모 가격과 어긋나 게이트 유지.
  const allowedOnly = allowedOnlyIds(trade, subScopes)
    .filter((id) => id !== 'bedroom' || !/\d+(?:\.\d+)?\s*(?:평|㎡)/.test(t));
  // 도기만은 풀세트, 변기만·세면대만·변기+세면대만은 단독 모델로 각각 모델링된다 (라운드37).
  const fixtureOnlyPhrase = (/도기\s*만/.test(t)
    || (/(?:양변기|변기|세면대|세면기)[^,.]{0,14}만/.test(t) && /교체|설치|갈아|바꾸|새로/.test(t)))
    && !/타일(?:은|는|을|를|도)?\s*(?:교체|시공|덧방|철거|새로|붙이)|덧방|올수리|리모델링/.test(t);
  const modeledOnlyIds = () => {
    const ids = [];
    const re = /([가-힣]{1,6})만(?=[\s,.요]|$|하고|해|교체|시공|철거)/g;
    let mm;
    while ((mm = re.exec(t))) {
      const found = conceptsIn(mm[1]).filter((id) => allowedOnly.includes(id));
      ids.push(...found);
    }
    return ids;
  };
  const quantityOnly = /\d+\s*(?:짝|틀)만/.test(normalizeNumerals(t));
  const modeledIds = modeledOnlyIds();
  const hasQuantityRestriction = /\d+\s*(?:짝|틀|칸|개|개소)만/.test(normalizeNumerals(t)) || modeledIds.length > 0;
  const modeledConsistent = (id) => {
    if (partialOn && trade === 'demolition' && !partialItems.includes(id)) return true;
    if (!modeledIds.length && !quantityOnly) return false;
    if (modeledIds.includes(id)) return false;
    // '도배만'인데 욕실이 복합 가격에 들어가 있으면 욕실 유지는 모순이다
    // (라운드37 — 도배만+욕실 그대로가 도배+욕실 가격으로 열리던 것).
    if (trade === 'combined' && included.has(id)
      && ['bathroom', 'kitchen', 'wallpaper', 'demolition'].includes(id)) return false;
    return !(PART_OF[id] || []).some((parent) => modeledIds.includes(parent));
  };
  const exclusionModeled = (id) => (EXCLUSION_MODELED[trade] || []).includes(id)
    || (id === 'waste' && wasteExcluded)
    || (['silk', 'hapji'].includes(id) && trade === 'wallpaper');
  // 라운드751 잔여 과차단: 문 개념이 현관문·중문·방문을 한 덩어리로 봐서
  // '현관문 놔두고 중문만 설치'(85만 정확)가 keep:door 게이트로 막혔다.
  // 유지·제외 대상 하위품목이 작업 글에 없고 다른 하위품목만 있으면 반영된 것이다.
  const doorSubtypeSettled = (clause) => {
    const target = (String(clause || '').match(/현관문|중문|방문/) || [])[0];
    if (!target) return false;
    const workDoors = [...new Set(workText.match(/현관문|중문|방문/g) || [])];
    // 라운드771: '중문은 안 하셔도 돼요 신발장만'처럼 지워진 하위품목이
    // 작업 글에 없으면 반영된 것이다 (다른 문이 없어도).
    if ((negated || []).includes(target) && !workDoors.includes(target)) return true;
    return workDoors.length > 0 && !workDoors.includes(target);
  };
  const universeQuestion = (kind, id) =>
    `'${label(id)}'${jp(label(id), '은/는')} ${MARKER_LABEL[kind] || '범위'}로 말씀하셨는데, 지금 금액·문자는 전체 범위 기준이라 '${label(id)}'${jp(label(id), '을/를')} 남기는 내용이 반영되지 않았습니다. 어디까지 하는지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.`;

  // ── 0) 금지·유지 결정 구문 백스톱 (라운드26) ──
  // "안 하기로/하지 않기로/그대로 두기로" 구문은 주어 명사가 사전에 없어도
  // (후드·등·새시) 확인 게이트로 닫고, 표적은 손님이 쓴 주어 그대로 말한다
  // (중문을 '문', 새시를 '철거'로 어긋나게 말하던 P2 해소). 정확히 반영된
  // 제외(도배 현장 장판·폐기물 제외)와 그 공종 일이 아닌 부속품 유지
  // (주방 후드·도배 에어컨)는 통과시킨다.
  const handledDecisionSubjects = new Set();
  const handledDecisionConcepts = new Set();
  for (const d of prohibitDecisions(t)) {
    if (d.benign || d.person) continue;
    const ids = conceptsIn(d.subject);
    const id = ids[0] || '';
    if (id && negatedConcepts.has(id) && !mentionedWork.has(id) && exclusionModeled(id)) continue;
    if (id && modeledConsistent(id)) continue;
    if (id === 'door' && doorSubtypeSettled(d.subject)) continue;
    if (id && (conceptOf(id)[2] === 'accessory' || ACCESSORY_IDS.includes(id))
      && !['demolition', 'combined'].includes(trade)) continue;
    handledDecisionSubjects.add(d.subject);
    if (id) handledDecisionConcepts.add(id);
    signals.push({ kind: 'keep', concept: id || `unknown:${d.subject}`, clause: d.clause });
    push('keep', id || `unknown:${d.subject}`,
      `'${d.subject}'${jp(d.subject, '은/는')} 그대로 두기로 한 범위로 말씀하셨는데, 지금 금액·문자는 전체 범위 기준이라 '${d.subject}'${jp(d.subject, '을/를')} 남기는 내용이 반영되지 않았습니다. 어디까지 하는지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.`);
  }

  // ── 0-2) 금지 표적 보존 (라운드30, crossreview-r29 P1) ──
  // "에어컨은 건드리지 마세요"·"식기세척기는 빼면 안 돼요"·"비데는 떼면 안 돼요"는
  // 주어가 사전 밖이어도 표적을 그대로 짚어 확인 게이트로 닫는다. 설치형 설비
  // (에어컨)는 철거 범위에 들어갈 수 있어 부속품 면제를 받지 않는다. 냉장고·건조기
  // 같은 이동 가전과 그 공종 일이 아닌 부속품 유지는 기존대로 통과한다.
  for (const subject of prohibitTargets(t)) {
    if (handledDecisionSubjects.has(subject)) continue;
    const ids = conceptsIn(subject);
    const id = ids[0] || '';
    if (id && modeledConsistent(id)) continue;
    if (id === 'door' && doorSubtypeSettled(subject)) continue;
    if (id && negatedConcepts.has(id) && !mentionedWork.has(id) && exclusionModeled(id)) continue;
    const installedFixture = /에어컨|에어콘|식기세척기|비데/.test(subject);
    // 무거운 이동 가구 (라운드31 P2 → 라운드32 확장): 피아노·김치냉장고·안마의자·장롱에
    // 냉장고·소파·세탁기·침대까지, '건드리지/손대지 마세요' 금지 형태는 부속품 면제로
    // 무반영 열리지 않는다 — 파손·반출 동선 위험을 표적 짚어 확인한다.
    // '냉장고는 그대로 두고 철거해주세요' 같은 유지+진행 문장은 금지 표적이 아니라 기존대로 열린다.
    const heavyMovable = /피아노|김치냉장고|안마의자|장롱|금고|냉장고|소파|세탁기|침대/.test(subject);
    if (id && (conceptOf(id)[2] === 'accessory' || ACCESSORY_IDS.includes(id))
      && !((installedFixture || heavyMovable) && ['demolition', 'combined'].includes(trade))) continue;
    if (partialOn && trade === 'demolition' && !installedFixture && !heavyMovable) continue;
    handledDecisionSubjects.add(subject);
    if (id) handledDecisionConcepts.add(id);
    signals.push({ kind: 'keep', concept: id || `unknown:${subject}`, clause: subject });
    push('keep', id || `unknown:${subject}`,
      `'${subject}'${jp(subject, '은/는')} 건드리지 말라고 하셨는데, 지금 금액·문자는 전체 범위 기준이라 '${subject}'${jp(subject, '을/를')} 남기는 내용이 반영되지 않았습니다. 어디까지 하는지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.`);
  }

  // ── 1) 부정·연기·직접처리·유지·별도 신호 × 포함 범위 ──
  // 표적은 신호 낱말에 가장 가까운 개념 하나다. 절 전체의 개념을 다 표적으로 삼으면
  // "폐기물 포함하지 마세요"에서 철거까지, "마루 그대로 두고 도배만"에서 도배까지
  // 충돌로 잡혀 정상 문장이 막힌다.
  const conceptSpans = (clause) => {
    const spans = [];
    for (const [id, , , re] of CONCEPTS) {
      const rx = new RegExp(re.source, 'g');
      let mm;
      while ((mm = rx.exec(clause))) spans.push({ id, start: mm.index, end: mm.index + mm[0].length });
    }
    return spans.sort((a, b) => a.start - b.start);
  };
  for (const clause of splitSignalClauses(t)) {
    // 조건문 과차단 방지 (라운드31 P2): '돈이 더 들면 안 돼요'류 돈·일정 조건은
    // 범위 부정이 아니다 — 철거를 표적으로 잡아 막지 않는다.
    if (/(?:돈|비용|가격|금액|예산)[^,.]{0,16}(?:들면|들어가면|비싸면|넘으면|초과하면|많이\s*들)/.test(clause)) continue;
    if (/(?:일정|날짜|공사\s*기간|기간)[^,.]{0,16}(?:밀리면|늦어지면|어긋나면|틀어지면|변경되면)/.test(clause)) continue;
    for (const [kind, re] of MARKERS) {
      const mm = re.exec(clause);
      if (!mm) continue;
      // 결정 구문으로 이미 표적을 정확히 잡은 절은 다시 읽지 않는다 (라운드26)
      if (['keep', 'negate'].includes(kind)
        && [...handledDecisionSubjects].some((s) => clause.includes(s))) continue;
      // '다음 주에 해주세요'는 일정이라 연기 마커(할게요형)에 안 걸린다.
      // '장판은 다음 주에 할게요'는 범위 연기라 strip이 지우거나 여기서 막는다 (라운드18).
      const spans = conceptSpans(clause).filter((sp) => {
        if (kind === 'separate') return ['scope', 'material', 'waste', 'method'].includes(conceptOf(sp.id)[2]);
        return true;
      });
      if (!spans.length) continue;
      // '폐기물은 수거 안 해도'·'폐기물 버리는 건 저희가'처럼 사이에 낀 낱말도 표적 연결로 본다 (라운드17)
      // 라운드22: 간격에 장소·주체·부사(새집에·창고에·어르신이·그냥)가 끼어도 표적 연결이다.
      // 표적은 신호에 가장 가까운 개념 하나라, 앞 개념까지 잘못 잡히지 않는다.
      const gapClean = (a, b) => { const g = clause.slice(a, b);
        return g.length <= 32 && !/[,./\n]|해\s*주세요|해주세요|포함해서|포함해|요\s|이사|잔금|부가세|계약금|중도금|금액|가격|비용|일정|날짜|주말|현금|카드|계좌|이체|입금|결제|할인|상담|견적|사진|연락|전화|방문|확인|걱정|문제|필요|시간|오전|오후|저녁|아침|오늘|내일|모레|드릴|드려|나머지|리모델링|칸만|짝만|개만|[가-힣](?<!값|비)(?:은|는)\s/.test(g); };
      // '가벽은 철거하면 안 돼요'에서 신호 낱말 자체(철거)를 표적으로 잡으면 질문이 엉뚱해진다 (라운드22)
      const markerIsVerb = /^(?:철거|해체|제거|교체|반출|수거|회수|보관|재설치)/.test(clause.slice(mm.index));
      const before = spans.filter((sp) => sp.start <= mm.index && sp.end <= mm.index + 2 && gapClean(Math.min(sp.end, mm.index), mm.index)
        && !(markerIsVerb && sp.start >= mm.index - 1));
      const after = kind === 'defer' ? spans.filter((sp) => sp.start >= mm.index + mm[0].length && gapClean(mm.index + mm[0].length, sp.start)) : [];
      // 표적 우선순위 (라운드23): 은/는/을/를/도 조사가 붙은 주어·목적어 개념이
      // 에/으로 장소 개념이나 조사 없는 개념보다 우선한다.
      // ("신발장은 현관에 그대로"→신발장, "가벽은 철거 범위 밖"→가벽)
      const particleRank = (sp) => {
        const tail = clause.slice(sp.end, sp.end + 3);
        if (/^(은|는|을|를|도)(?=[\s,.]|$)/.test(tail)) return 0;
        if (/^(에|으로|로)(?=[\s,.]|$)/.test(tail) || conceptOf(sp.id)[2] === 'space') return 2;
        return 1;
      };
      const ranked = [...before].sort((a, b) => particleRank(a) - particleRank(b) || b.start - a.start);
      const target = ranked.length ? ranked[0] : after[0];
      if (!target) continue;
      const id = target.id;
      signals.push({ kind, concept: id, clause });
      const conceptKind = conceptOf(id)[2];
      // 공유 철거 별도 선언 (라운드37) — 싱크대·욕실 철거를 별도로 계산한다는
      // 답은 공유 질문으로 모델링되므로 범위 충돌이 아니다.
      if (kind === 'separate' && trade === 'combined'
        && /(?:싱크대|주방|욕실|화장실)\s*철거[^,.]{0,10}(?:별도|따로)/.test(clause)) continue;
      // 확장(범위 밖 공사) 부정, 가구·에어컨·후드·커튼 유지는 전체 가격과 충돌하지 않는다
      if (conceptKind === 'nonscope' || conceptKind === 'accessory' || ACCESSORY_IDS.includes(id)) continue;
      const stripped = negatedConcepts.has(id) && !mentionedWork.has(id);
      if (id === 'door' && doorSubtypeSettled(clause)) continue;
      // 베란다·현관은 도배·장판 평수에 안 들어가는 공간이라 빼도 가격이 같다 (라운드751)
      if (['balcony', 'entrance'].includes(id) && trade === 'wallpaper' && negatedConcepts.has(id) && !mentionedWork.has(id)) continue;
      // 안방 빼고 거실·작은방만 말하면 방 규모로 이미 좁혀졌다 (라운드751)
      if (id === 'master' && trade === 'wallpaper' && negatedConcepts.has(id) && !mentionedWork.has(id) && /거실|작은방|큰방/.test(workText)) continue;
      if (id === 'material') { push(kind, id, conflictQuestion(kind, id)); continue; }
      if (included.has(id) && !modeledConsistent(id)) { push(kind, id, conflictQuestion(kind, id)); continue; }
      if (stripped && exclusionModeled(id)) continue;
      if (modeledConsistent(id)) continue;
      // 포함 목록에 없어도 이 공종 전체 범위 안의 대상을 남기면 전체 가격·문자와 어긋난다
      // (간판 남겨주세요·화장실 그대로·바닥 살려주세요·천장 손대지 마세요 — 라운드15)
      if (universe.has(id)) push(kind, id, universeQuestion(kind, id));
    }
  }

  // ── 2) 부분 제한 'X만' — 공간·부위·부분품목으로 좁혔는데 전체 규모 가격인 경우 ──
  const onlyRe = /([가-힣]{1,6})만(?=[\s,.요]|$|하고|해|교체|시공|철거|해주세요)/g;
  let m;
  while ((m = onlyRe.exec(t))) {
    const word = m[1].replace(/(?:으로|로|에|은|는|을|를|도)$/, '');
    // 수량·기간 '만'은 범위 제한이 아니다 (1칸만, 하루만, 24평만, 하나만 단독)
    if (/\d/.test(word) || /^(하루|이틀|오늘|내일|하나|한|두|세|칸|평|개|짝|틀|명|톤|장|면|대|곳|군데|식|롤|층)$/.test(word)) continue;
    // 한글 수량 제한('다섯짝만'·'한칸만')도 수량 제한이지 부분 범위가 아니다 (라운드35)
    if (/^(?:한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|스무|스물|서른|마흔)(?:짝|틀|칸|개|개소|명|톤|장|면|대|곳|군데|식|롤|층|평)$/.test(word)) continue;
    const ids = conceptsIn(word);
    // 공간 한정 '욕실/주방 리모델링만'은 그 공간 공사로 모델링된다 (라운드39
    // P2 과차단 — 욕실 1칸 리모델링만이 전체 규모 오인으로 막혔다). 맨몸
    // '리모델링만'·'전체 리모델링만'과 철거를 안 한다는 말이 섞인 경우
    // (덧방인지 갈리는데 전체 가격)는 기존대로 막는다.
    if (word === '리모델링'
      && /(?:욕실|화장실|주방|부엌)[^,;]{0,14}리모델링\s*만/.test(t)
      && ['bathroom', 'kitchen', 'combined'].includes(trade)
      && !/철거(?:는|은)?\s*(?:안|하지|없이)|철거\s*안\s*해/.test(t)) continue;
    if (!ids.length) {
      // 사전 밖 대상의 'X만' — 한쪽만·침실만·샤워부스만처럼 범위가 좁혀졌는데
      // 전체 가격이면 기본 차단한다. 일정·결제·일반 동사 '만'은 정상이라 통과.
      const tail = word.replace(/^(?:거실|안방|작은방|큰방|주방|욕실|화장실|현관|베란다|발코니)/, '');
      if (!BENIGN_ONLY_WORDS.test(word) && !BENIGN_ONLY_WORDS.test(tail)
        && !['repair', 'labor', 'waste', 'unclassified'].includes(trade) && !partialOn) {
        push('partial', `unknown:${word}`, `'${word}만' 하는 현장으로 보입니다. 지금 금액은 전체 규모 기준이라, 어디까지 하는지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.`);
      }
      continue;
    }
    const id = ids[0];
    if (fixtureOnlyPhrase && ['fixtures', 'toilet', 'basin'].includes(id)) continue;
    const kind = conceptOf(id)[2];
    if (!['space', 'part', 'sub'].includes(kind) && !allowedOnly.includes(id)) {
      // 모델링 안 된 공종 범위 제한 (예: 복합인데 도배만)도 충돌
      if (kind === 'scope' || kind === 'method') {
        push('partial', id, `'${label(id)}만'으로 말씀하셨는데 지금 견적 범위가 그보다 넓습니다. 어디까지 하는지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.`);
      }
      continue;
    }
    if (allowedOnly.includes(id)) continue;
    // 부분 철거 품목이 정해진 현장은 품목이 곧 범위다. 단 천장만·벽만·바닥만 같은
    // 부위 제한은 평수 전체 철거와 섞여 읽히므로 품목으로 잡혀도 확인한다 (라운드13 S7).
    if (partialOn && trade === 'demolition' && kind !== 'part') continue;
    push('partial', id, `'${label(id)}만' 하는 현장으로 보입니다. 지금 금액은 전체 규모 기준이라, 어디까지 하는지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.`);
  }
  // 방 하나만·방 2개만·방 두개만 — 공간 수량 제한 (전체 평수 가격과 어긋난다)
  if (/방\s*(?:하나|\d+\s*개|한\s*개|두\s*개|세\s*개|네\s*개|다섯\s*개|\d+)만/.test(t) && !partialOn
    && !['repair', 'labor', 'waste'].includes(trade)) {
    push('partial', 'room', `'방 일부만' 하는 현장으로 보입니다. 지금 금액은 전체 규모 기준이라, 어느 방인지·몇 평인지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.`);
  }

  // ── 3) 비율·일부 표현 ──
  if (!partialOn && trade !== 'repair' && /(절반|반만|반\s*정도|일부(?!러)|부분\s*(?:철거|시공|공사|교체|도배|장판)|한쪽만|한쪽\s*(?:벽|면)|벽\s*한쪽|한\s*면만|반쪽)/.test(t)) {
    push('fraction', trade, '일부만 하는 현장으로 보입니다. 어디까지 하는지 확인해 주세요. 확인 전에는 전체 금액으로 보낼 수 없습니다.');
  }
  // 둘 중/셋 중 선택인데 고른 품목을 특정하지 못함 (둘 중 하나만) — 기본 차단
  if (((/(?:둘|셋|두\s*개|세\s*개)\s*중(?:에|에서)?/.test(t) && /만/.test(t))
    || /중(?:에|에서)?\s*[가-힣]{2,6}만/.test(t)) && !(negated || []).length
    && !/\d+\s*(?:칸|개|짝|틀)\s*중/.test(t)) {
    push('selection', trade, '둘 중 하나만 하기로 하셨는데 어느 쪽인지 특정되지 않았습니다. 어느 품목만 하는지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.');
  }

  // ── 4) 부분품목만 언급됐는데 전체 방 가격인 경우 (줄눈 시공 욕실 1칸 등) ──
  const SUB_ONLY = ['grout', 'silicone', 'faucet', 'toilet', 'basin', 'mosquito', 'glass', 'doorframe', 'mirror', 'showerbooth', 'bathtub', 'hood', 'upper', 'lower', 'shelf', 'island'];
  if (['bathroom', 'kitchen', 'combined', 'window'].includes(trade)) {
    const workIds = conceptsIn(workText).filter((id) => !['bathroom', 'kitchen', 'material'].includes(id)); // 라운드751: 과거 배경 품목 제외
    const subMentioned = workIds.filter((id) => SUB_ONLY.includes(id) && !allowedOnly.includes(id)
      && !(fixtureOnlyPhrase && ['fixtures', 'toilet', 'basin'].includes(id)));
    const wholeMentioned = workIds.filter((id) => !SUB_ONLY.includes(id) && ['scope', 'method'].includes(conceptOf(id)[2]));
    if (subMentioned.length && !wholeMentioned.length && !/리모델링|전체|올철거|덧방/.test(t)) {
      const id = subMentioned[0];
      push('subonly', id, `'${label(id)}' 작업만 말씀하셨는데 지금 금액은 전체 공사 기준입니다. '${label(id)}'만 하는 게 맞는지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.`);
    }
  }

  // ── 5) 욕실·주방 올철거 — 철거만인지 새로 시공까지인지 갈린다 ──
  if (['bathroom', 'kitchen'].includes(trade) && /올철거|전체\s*철거/.test(t)
    && !negatedConcepts.has('fulldemo') && !/덧방/.test(workText)
    && !/철거만/.test(t) && !/시공|리모델링|교체|타일|도기|새로|다시|설치/.test(t)) {
    push('method', 'fulldemo', '올철거라고 하셨는데, 철거만 하는 건지 새로 시공까지 하는 건지 확인해 주세요. 금액이 크게 달라집니다. 확인 전에는 견적을 보낼 수 없습니다.');
  }

  // ── 6) 표적 특정 실패·사전 밖 대상의 부정·유지·별도 신호 — 기본 차단 (라운드15) ──
  // "샤워부스는 그대로", "보양 없이", "운반은 따로 계산"처럼 개념 사전에 없는 대상에
  // 신호가 붙으면, 가격·문자가 반영됐는지 알 수 없으므로 확인 질문으로 닫는다.
  // 일정·돈·접근 조건·부속품 낱말은 정상 문장이라 통과시킨다(과차단 프로브로 고정).
  if (!['repair', 'labor'].includes(trade)) {
    const UNKNOWN_SIGNAL = [
      ['keep', /([가-힣]{2,8}?)(?:은|는|을|를|도)?\s*(?:그대로|남겨\s*(?:두고|두세요|두셔도\s*(?:돼요|됩니다)|주세요)|남겨두(?:세요|셔도\s*(?:돼요|됩니다))|남기고|남겨놓고|살리고|살려\s*(?:두고|주세요)|(?:계속|다시|그대로)\s*(?:쓸\s*(?:거예요|게요)|사용)|쓸\s*(?:거예요|게요)|손대지|손\s*안\s*대|건드리지|건들지|안\s*건드려도|놔두[가-힣]*|놔둬\s*(?:주세요|줘|요)?|내버려\s*두[가-힣]*|그냥\s*(?:두세요|두고|놔두[가-힣]*|놔둬\s*(?:주세요|줘)?)|두세요|깨지\s*마세요|깨뜨리지|부수지\s*(?:마세요|말고)|뜯지\s*(?:마세요|말고)|손보지\s*(?:마세요|말고)|망가뜨리지\s*(?:마세요|말고)|훼손(?:하지|시키지)\s*(?:마세요|말고)|보존(?:해\s*주세요|해주세요|하고)?|지켜\s*(?:주세요|줘)|보호해\s*주세요|재사용|재활용(?:할|해서|하려고)?|안\s*(?!(?:열리|닫히|돼|되|맞|보이|들리))[가-힣]{1,8}\s*(?:거예요|거에요|겁니다)|기존[^,.]{0,6}?(?:써\s*주세요|사용|쓸게요)|유지(?:하고|해\s*주세요|해주세요)|(?:챙겨갈|챙겨가|들고\s*나갈|들고\s*나가|남겨둘|남겨두|쌓아둘|갖다\s*놓을|옮겨둘|옮겨두)[가-힣\s]{0,6}?(?:게요|거예요|거에요|요)|두셔도\s*(?:돼요|됩니다)|안\s*[가-힣]{1,4}셔도\s*(?:돼요|됩니다)|(?:교체|철거|해체|제거)\s*대상이\s*아니(?:에요|예요|다|입니다)|(?:철거|교체|해체|제거)하면\s*안\s*(?:돼요|됩니다))/g],
      ['negate', /([가-힣]{2,8}?)(?:은|는|을|를|도)?\s*(?:안\s*(?:해요|합니다|하고|할래요|할게요|하겠습니다|치워도\s*(?:돼요|됩니다)|버려도\s*(?:돼요|됩니다)|처리해도\s*(?:돼요|됩니다))|하지\s*(?:않[가-힣]*|마세요)|빼고|빼주세요|제외(?:입니다|예요|하고)?|싫고|싫어요|필요\s*없[가-힣]*|생략|건너뛰[가-힣]*|부담(?:돼서|되서|스러워서)|비싸서|패스(?:할게요|해주세요)|(?!(?:걱정|연락|신경|부담|문의|상담|생각|늦|무리|서두르)하?지\s)[가-힣]{1,7}지\s*(?:마세요|말고|말아)|(?:[가-힣]{1,8}\s*)?(?:안\s*[가-힣]{1,7}기로|[가-힣]{1,8}지\s*않기로)\s*(?:했어요|했습니다|정했어요|결정했어요))/g],
      ['defer', /([가-힣]{2,8}?)(?:은|는|을|를|도)?\s*(?:(?:다음에|나중에|추후에|다음번에|나중으로|다음\s*(?:주|달|해)에|내년에|(?:봄|여름|가을|겨울)에|(?:명절|설|추석)\s*(?:지나고|지나서|후|뒤)|(?:한|두|세|몇)\s*(?:달|주)\s*(?:있다가|지나서|지나고)|나중에\s*따로|따로|(?:이사|입주|계약)\s*(?:후|뒤|끝나고|끝나면)에?|돈\s*(?:모아서|모으고|모이면|생기면)|(?:애들|아이들|애)?\s*방학(?:\s*때|에|하면)?|월급\s*(?:받으면|나오면)|여유\s*(?:생기면|되면)|형편\s*(?:되면|나아지면))\s*(?:할게요|할래요|하려고|미룰게요|미루려고)|(?:보류|연기)(?:할게요|해주세요|하고))/g],
      ['self', /([가-힣]{2,8}?)(?:은|는|을|를|도)?\s*(?:저희가|우리가|제가|직접|알아서|저희\s*쪽에서|우리\s*쪽에서|저희\s*트럭으로|트럭으로)\s*(?:알아서\s*)?(?:처리|치우|버리|준비|구매|사둘|사올|구해|정리|반출|실어|가져가|운반|떼어\s*(?:갈게요|놓을게요)|빼놓을게요|빼\s*(?:놓을게요|둘게요))/g],
      ['separate', /([가-힣]{2,8}?)(?:은|는|을|를|도)?\s*(?:별도(?:입니다|예요|로)?|없이|따로\s*(?:계산|청구|해\s*주세요|해주세요|해요|할게요|하겠습니다|할래요))/g],
    ];
    for (const clause of splitSignalClauses(t)) {
      for (const [kind, re] of UNKNOWN_SIGNAL) {
        let mm;
        const rx = new RegExp(re.source, 'g');
        while ((mm = rx.exec(clause))) {
          let noun = mm[1].replace(/^(?:그리고|하고|또|및)\s*/, '');
          // 앞말이 붙어 캡처되면 마지막 낱말만 표적으로 본다 ("24평 도배 장판 천장은"→천장)
          noun = noun.split(/\s+/).pop().replace(/(?:으로|로|에|에서|은|는|을|를|도|이|가)$/, '');
          if (!noun || noun.length < 2) continue;
          if (handledDecisionSubjects.has(noun)) continue;
          if (BENIGN_SIGNAL_NOUNS.test(noun)) continue;
          // 폐기물 직접처리 절의 장소·주체(창고에 쌓아둘게요)는 유지 미지신호가 아니다 (라운드22)
          if (kind === 'keep' && /폐기물|쓰레기|잔재/.test(clause)) continue;
          if (conceptsIn(noun).length) continue; // 아는 개념은 섹션1이 판단했다
          if (kind === 'defer' && modeledIds.length
            && [...negatedConcepts].some((cid) => exclusionModeled(cid))) continue;
          if (noun === '나머지' && hasQuantityRestriction) continue; // 2짝만·1칸만 + 나머지는 그대로
          // 공간 한정 리모델링만 + 나머지는 그대로도 같은 한정이다 (라운드39)
          if (noun === '나머지' && /(?:욕실|화장실|주방|부엌)[^,;]{0,14}리모델링\s*만/.test(t)
            && ['bathroom', 'kitchen', 'combined'].includes(trade)) continue;
          if (kind === 'separate' && /(?:비|값|비용|요금|료)$/.test(noun)) continue; // 운반비 별도 등 돈 구조
          if (partialOn && trade === 'demolition') continue; // 품목 철거는 품목 밖 유지가 정상
          signals.push({ kind, concept: `unknown:${noun}`, clause });
          push(kind, `unknown:${noun}`,
            `'${noun}'${jp(noun, '은/는')} ${MARKER_LABEL[kind] || '범위'}로 말씀하셨는데, 지금 견적에 그 내용이 반영됐는지 확인할 수 없습니다. 어디까지 하는지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.`);
        }
      }
    }
    // 표적 없이 신호만 있는 경우 ("24평 철거, 손대지 마세요")도 기본 차단
    for (const clause of splitSignalClauses(t)) {
      if (/^(?:손대지|건드리지|건들지|손\s*안\s*대고|놔두세요|깨지\s*마세요)/.test(clause) && !conceptsIn(clause).length) {
        push('keep', 'unknown:target', '무엇을 손대지 말라는 것인지 특정되지 않았습니다. 남길 범위를 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.');
      }
    }
  }

  // ── 7) 구조 규칙 백스톱 (라운드21, crossreview-r20 P1) ──
  // stripNegatedScope가 구조로 정확히 지운 경우는 통과시키고, 지우지 못한 변형
  // (연기인데 '해 주세요'형, 폐기물인데 '…한대요'형, 유지인데 거리가 먼 제외형)은
  // 명사 목록이 아니라 주어+동사 구조로 잡아 확인 게이트를 닫는다.
  if (!['repair', 'labor'].includes(trade)) {
    const subjectClauses = [];
    for (const [id, , , re] of CONCEPTS) {
      const rx = new RegExp(`(?:${re.source})(?:은|는|을|를|도)\\s+`, 'g');
      let mm;
      while ((mm = rx.exec(t))) {
        const rest = t.slice(mm.index + mm[0].length, mm.index + mm[0].length + 44);
        const clause = rest.split(/[,.\n]/)[0];
        subjectClauses.push({ id, clause });
      }
      // 조사 없는 맨몸 형태 ("신발장 가져갈게요"·"간판 제외해주세요")도 주어로 읽는다
      const rx2 = new RegExp(`(?:${re.source})\\s+(?=(?:${MOVE_KEEP_STEM_SRC}|${KEEP_STATE_STEM_SRC}|${PROHIBIT_SRC}|제외|존치|남겨야|유지해\\s*주세요|유지해주세요))`, 'g');
      while ((mm = rx2.exec(t))) {
        const rest = t.slice(mm.index + mm[0].length, mm.index + mm[0].length + 44);
        subjectClauses.push({ id, clause: rest.split(/[,.\n]/)[0] });
      }
    }
    for (const { id, clause } of subjectClauses) {
      if (handledDecisionConcepts.has(id)) continue;
      const conceptKind = conceptOf(id)[2];
      if (conceptKind === 'nonscope' || conceptKind === 'accessory' || ACCESSORY_IDS.includes(id)) continue;
      const stripped = negatedConcepts.has(id) && !mentionedWork.has(id);
      const settled = (stripped && exclusionModeled(id)) || modeledConsistent(id);
      // 라운드781: '중문은 패스할게요 신발장만' — 지워진 문 하위품목은
      // 연기 백스톱에서도 반영된 것이다 (7-3과 같은 면제).
      if (id === 'door' && doorSubtypeSettled(t)) continue;
      // 7-1) 연기: 'X만' 한정 뒤 다른 공종 주어 + 미래형/생활사건 절
      const deferSettled = stripped && exclusionModeled(id);
      if (modeledIds.length && !modeledIds.includes(id) && !deferSettled
        && (included.has(id) || universe.has(id))
        && /(?:할게요|할래요|하려고|하겠습니다|할\s*거예요|미룰게요|깔게요|붙일게요)/.test(clause)
        && !/(?:포함|같이|함께)/.test(clause)) {
        signals.push({ kind: 'defer', concept: id, clause });
        push('defer', id, conflictQuestion('defer', id));
        continue;
      }
      if (modeledIds.length && !modeledIds.includes(id) && !deferSettled
        && included.has(id)
        && /(?:고|면|서|후|뒤|때)\s*(?:해\s*주세요|해주세요|해요|합니다)/.test(clause)
        && !/(?:포함|같이|함께)/.test(clause)) {
        signals.push({ kind: 'defer', concept: id, clause });
        push('defer', id, `'${label(id)}'${jp(label(id), '은/는')} 나중 일정으로 말씀하셨는데, 지금 견적에는 '${label(id)}'${jp(label(id), '이/가')} 들어가 있습니다. 이번에 함께 하는지, 나중에 따로 하는지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.`);
        continue;
      }
      // 7-2) 폐기물 직접처리: 폐기물 주어 + 처리·이동 동사(요청형·포함 제외)
      if (id === 'waste' && !wasteExcluded && included.has('waste')
        && new RegExp(`(?:${WASTE_SELF_STEM_SRC})${PRED_END_SRC}|(?:${PLAIN_STEM_SRC})(?:다|대요|답니다)|신고|계약|하기로|약속|선정|정해졌|결제|납부|내놓|싣고|실어\s*가|한대요|준대요|간대요|긴대요|운대요|린대요`).test(clause)
        && !/(?:해\s*주세요|해주세요|포함|주세요|부탁드)/.test(clause)) {
        signals.push({ kind: 'self', concept: id, clause });
        push('self', id, conflictQuestion('self', id));
        continue;
      }
      // 7-3) 부분품목 유지: 품목 주어 + 이동·제외·존치·남겨야 동사
      if (id === 'door' && doorSubtypeSettled(t)) continue;
      // 라운드761: '베란다 제외하고 도배'·'안방 제외하고 거실 도배'는 섹션1
      // 면제를 받았는데 맨몸 주어 백스톱이 다시 막았다 — 같은 면제를 적용한다.
      if (['balcony', 'entrance'].includes(id) && trade === 'wallpaper' && stripped) continue;
      if (id === 'master' && trade === 'wallpaper' && stripped && /거실|작은방|큰방/.test(workText)) continue;
      if (!settled && (included.has(id) || universe.has(id))
        && new RegExp(`(?:${MOVE_KEEP_STEM_SRC}|${KEEP_STATE_STEM_SRC})${PRED_END_SRC}|(?:${PLAIN_STEM_SRC})(?:다|대요|답니다)|${PROHIBIT_SRC}|제외|존치|남겨야|유지해\s*주세요|유지해주세요|보존해\s*주세요`).test(clause)
        && !/(?:철거하고|해체하고|제거하고)/.test(clause)) {
        signals.push({ kind: 'keep', concept: id, clause });
        push('keep', id, included.has(id) && !modeledConsistent(id) ? conflictQuestion('keep', id) : universeQuestion('keep', id));
      }
    }
  }

  // ── 8) 폐기물 완료·책임 절 백스톱 (라운드26) ──
  // strip이 정확히 반영한 경우(wasteExcluded)는 통과. 반영 못 한 변형
  // (포함+완료처럼 뜻이 갈리는 경우 포함)은 주어 명사구·행위자와 무관하게
  // 절 단위로 잡아 확인 게이트를 닫는다. 요청형(예약해주세요)은 우리 일이다.
  if (!wasteExcluded && included.has('waste')) {
    for (const clause of splitSignalClauses(t)) {
      if (!/(?:폐기물|폐자재|쓰레기|잔재)/.test(clause)) continue;
      // 요청·질문·안심 표현은 우리 일이다 ("처리해주세요·얼마예요·걱정 마세요")
      if (/주세요|부탁|가능할까요|얼마|어떻게|인가요|까요|걱정|신경\s*쓰지/.test(clause)) continue;
      const completion = /[가-힣]{1,12}(?:해\s*)?(?:놨|놓았|뒀|두었)(?:어요|습니다|어|다|대요)?/.test(clause)
        || /(?:예약|신청|계약|섭외|선정|접수|결제|납부|송금|입금)(?:했어요|했습니다|했대요|하셨어요|됐어요|됐습니다)/.test(clause)
        || /(?:끝났어요|끝났습니다|마쳤어요|완료됐어요|완료했습니다|정해졌어요|확정됐어요|결정됐어요)/.test(clause);
      // 서술부 백스톱 일반화 (라운드27): 책임 동사가 무엇이든 결정 구문
      // (기로/걸로·방향으로)이면, strip이 정확 반영 못 한 경우(포함+결정 등)
      // 확인 게이트로 닫는다. 동사·어미 나열이 아니라 구문 형태를 읽는다.
      const decision = /[가-힣]{1,10}기로/.test(clause)
        || /[가-힣]{1,10}(?:는|은)\s*(?:걸로|것으로|방향으로|쪽으로|식으로)/.test(clause);
      const responsibility = /[가-힣]{1,10}(?:준대요|실\s*거예요|실\s*겁니다|겠습니다|게요)/.test(clause);
      // 행위자·수단 + 선언 술어 ("동생이 해줘요·업체에서 해요·외주로 돌려요") —
      // 기로가 없어도 비요청 책임 서술이라 게이트로 닫는다. 추상 주어
      // (비용이 많이 들어요·시간이 걸려요)는 책임 서술이 아니다.
      const actorM = /([가-힣]{2,8})(?:이|가|에서|쪽에서|으로|로)\s+[^,.]{0,24}?(?:요|습니다|대요|거예요|겁니다)\s*$/.exec(clause.trim());
      const actorDeclarative = !!actorM
        && !/^(비용|시간|돈|양|가격|처리|반출|수거|견적|포함|걱정|문제)$/.test(actorM[1])
        && /(?:처리|반출|수거|비용|업체|값)/.test(clause.slice(0, clause.indexOf(actorM[0]) + actorM[1].length + 8));
      if (!completion && !decision && !responsibility && !actorDeclarative) continue;
      signals.push({ kind: 'self', concept: 'waste', clause });
      push('self', 'waste', conflictQuestion('self', 'waste'));
      break;
    }
  }

  // ── 9) 라운드39 교차검수 P1 — 섞인 품목·공간 설명이 가격과 갈리는 경우 ──
  // (가) 수전만 설비 가격으로 읽혔는데 변기·세면대 교체까지 말한 경우:
  // 도기값이 빠져 과소로 열린다("수전만 바꾸고 변기도 바꿔주세요" 51만).
  // 단독 도기 모델로 잡힌 경우(trade bathroom)는 여기서 막지 않는다.
  if (trade === 'plumbing'
    && /(?:수전|수도꼭지|샤워기)/.test(workText)
    && /(?:양변기|변기|세면대|세면기)(?!\s*수전)(?:도|만|랑|와|과)?[^,.]{0,12}(?:교체|설치|갈아|바꾸|바꿔|새로)/.test(workText) // 라운드348: '세면대 수전 교체'는 도기 교체가 아니다 · 라운드751: 과거 배경 도기는 제외
    && !/(?:양변기|변기|세면대|세면기)(?:은|는|을|를)?\s*(?:그대로|유지|남겨|안\s*건드|기존)/.test(t)) {
    signals.push({ kind: 'subonly', concept: 'faucet', clause: t });
    push('subonly', 'faucet', '수전과 함께 변기·세면대 교체까지 말씀하셨는데 지금 금액은 수전만 기준입니다. 도기까지 함께 하는지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.');
  }
  // (나) 욕실 칸수가 공간 설명으로만 적혔는데 복합 욕실 공사 가격으로 열린
  // 경우("24평 도배 해주세요 욕실 1칸 있어요" 475만 과대), 반대로 욕실
  // 공사를 말한 것 같은데 도배만 가격인 경우("욕실 1칸 도배도 해주세요"
  // 105만 과소 의심) — 욕실 공사 동사가 없으면 어느 쪽이든 확인한다.
  // '욕실 1칸 있는 집 도배'처럼 공간 설명이 분명하고 욕실이 가격에 안
  // 들어간 경우는 통과한다.
  const bathWorkVerb = /리모델링|올\s*수리|올수리|덧방|타일|도기|변기|세면대|수전|욕조|샤워|방수/.test(t)
    || /(?:욕실|화장실)[^,.]{0,10}(?:공사|교체|시공|철거|수리)/.test(t)
    // 라운드751: '주방 그대로 욕실만 해주세요'는 욕실 공사 요청이지 공간 설명이 아니다
    || /(?:욕실|화장실)\s*(?:(?:\d+|한|두|세|네)\s*칸\s*)?(?:만\s*(?:새로\s*)?|둘\s*다\s*|다\s*|새로\s*)?(?:해\s*주세요|해주세요|만요)/.test(t) // 라운드771: 욕실 두 칸 다 · 라운드781: 욕실 새로 해주세요
    // 욕실+주방 복합에서 교체 동사가 주방 쪽에 붙은 경우("욕실 1칸이랑 주방
    // 싱크대 교체" 라운드35)는 욕실 공사도 함께 말한 것으로 본다.
    || (trade === 'combined' && (subScopes || []).includes('bathroom')
      && (subScopes || []).includes('kitchen') && /교체|시공|새로|해\s*주세요|해주세요/.test(t) && !/있어요|있습니다|있는\s*집/.test(t)); // 라운드781
  const bathSpaceOnly = /(?:욕실|화장실)\s*(?:\d+|한|두|세|네)?\s*칸?\s*(?:이|가)?\s*(?:있어요|있습니다|있는|있고|있음)/.test(t);
  const explicitBathWork = /리모델링|올\s*수리|올수리|덧방|타일|도기|변기|세면대|수전|욕조|샤워|방수/.test(t)
    || /(?:욕실|화장실)[^,.]{0,10}(?:공사|교체|시공|철거|수리)/.test(t)
    || /(?:욕실|화장실)\s*(?:(?:\d+|한|두|세|네)\s*칸\s*)?(?:만\s*(?:새로\s*)?|둘\s*다\s*|다\s*|새로\s*)?(?:해\s*주세요|해주세요|만요)/.test(t) // 라운드771: 욕실 두 칸 다 · 라운드781: 욕실 새로 해주세요;
  if (/욕실|화장실/.test(t) && (!bathWorkVerb || (bathSpaceOnly && !explicitBathWork))
    && !/(?:욕실|화장실)(?:은|는|을|를)?\s*(?:그대로|유지|남겨|안\s*건드|기존)/.test(t)) {
    const bathInPrice = trade === 'bathroom' || (subScopes || []).includes('bathroom');
    if (bathInPrice) {
      signals.push({ kind: 'partial', concept: 'bathroom', clause: t });
      push('partial', 'bathroom', '욕실은 공간 설명으로만 적혀 있는데 지금 견적에는 욕실 공사비가 들어가 있습니다. 욕실 공사까지 하는지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.');
    } else if (trade === 'wallpaper' && !bathSpaceOnly
      && /(?:욕실|화장실)\s*(?:\d+|한|두|세|네)\s*칸/.test(t)) {
      signals.push({ kind: 'partial', concept: 'bathroom', clause: t });
      push('partial', 'bathroom', '욕실 칸수를 말씀하셨는데 지금 금액은 도배만 기준입니다. 욕실 공사까지 하는지, 공간 설명인지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.');
    }
  }

  return { unresolved, signals, included: [...included] };
}

// 공종별 규모 상식 게이트 — 단위·규모가 공종과 안 맞으면 오타·집 평수 오독으로 보고 확인한다.
// (창호 24평 = 집 평수를 창 면적으로 환산해 3,181만원이 나가던 경로)
export function scaleSanityQuestion(trade, sizeValue, sizeUnit) {
  const n = parseFloat(sizeValue) || 0;
  if (!(n > 0)) return null;
  const q = (why) => `규모가 ${sizeValue}${sizeUnit}로 잡혔습니다. ${why} 확인 전에는 견적을 보낼 수 없습니다.`;
  if (trade === 'window') {
    if (sizeUnit === '평') return q('창호는 집 평수가 아니라 몇 짝인지, 몇 ㎡인지로 계산합니다. 창이 몇 짝인지 확인해 주세요.');
    if (sizeUnit === '㎡' && n > 40) return q('창호 면적이 아주 큽니다. 오타가 아닌지 확인해 주세요.');
    if ((sizeUnit === '짝' || sizeUnit === '개소' || sizeUnit === '개') && n > 20) return q('창 개수가 아주 많습니다. 오타가 아닌지 확인해 주세요.');
  }
  if (trade === 'kitchen' && sizeUnit === 'm' && n > 10) return q('싱크대 길이가 아주 깁니다. 오타가 아닌지 확인해 주세요.');
  if (trade === 'bathroom' && sizeUnit === '칸' && n > 4) return q('욕실 칸수가 아주 많습니다. 오타가 아닌지 확인해 주세요.');
  if (trade === 'tilewaterproof' && ((sizeUnit === '㎡' && n > 130) || (sizeUnit === '평' && n > 40))) return q('타일 면적이 아주 큽니다. 오타가 아닌지 확인해 주세요.');
  if (trade === 'film' && ((sizeUnit === '㎡' && n > 150) || (sizeUnit === '평' && n > 60))) return q('필름 면적이 아주 큽니다. 오타가 아닌지 확인해 주세요.');
  if (trade === 'carpentry' && ((sizeUnit === '개소' && n > 30) || (sizeUnit === 'm' && n > 60))) return q('목공 규모가 아주 큽니다. 오타가 아닌지 확인해 주세요.');
  if (['electric', 'plumbing', 'repair'].includes(trade) && sizeUnit === '개소' && n > 50) return q('개소 수가 아주 많습니다. 오타가 아닌지 확인해 주세요.');
  if (trade === 'waste' && sizeUnit === '톤' && n > 25) return q('폐기물 양이 아주 많습니다. 오타가 아닌지 확인해 주세요.');
  if (trade === 'labor' && sizeUnit === '명' && n > 50) return q('인원이 아주 많습니다. 오타가 아닌지 확인해 주세요.');
  if (sizeUnit === '평' && n > 150) return q('평수가 아주 큽니다. 오타가 아닌지 확인해 주세요.');
  return null;
}

// 규모 경계값 경고 (라운드15 P2) — 상한 바로 아래(창호 20짝·욕실 4칸·주방 10m·
// 타일 130㎡·폐기물 25톤)는 실제로 가능한 규모라 차단하지 않지만, 오타 한 자리
// (2짝→20짝)가 그대로 나가지 않게 경고+확인 필요로 표시한다. 게이트는 열려 있다.
export function scaleBoundaryWarning(trade, sizeValue, sizeUnit) {
  const n = parseFloat(sizeValue) || 0;
  if (!(n > 0)) return null;
  const q = (why) => `규모가 ${sizeValue}${sizeUnit}입니다. ${why} 오타가 아닌지 한 번만 확인해 주세요.`;
  if (trade === 'window' && (sizeUnit === '짝' || sizeUnit === '개소' || sizeUnit === '개') && n > 15) return q('창 개수가 많습니다.');
  if (trade === 'window' && sizeUnit === '㎡' && n > 30) return q('창호 면적이 큽니다.');
  if (trade === 'kitchen' && sizeUnit === 'm' && n > 7.5) return q('싱크대 길이가 깁니다.');
  if (trade === 'bathroom' && sizeUnit === '칸' && n > 3) return q('욕실 칸수가 많습니다.');
  if (trade === 'tilewaterproof' && sizeUnit === '㎡' && n > 97) return q('타일 면적이 큽니다.');
  if (trade === 'film' && sizeUnit === '㎡' && n > 112) return q('필름 면적이 큽니다.');
  if (trade === 'waste' && sizeUnit === '톤' && n > 18) return q('폐기물 양이 많습니다.');
  if (trade === 'labor' && sizeUnit === '명' && n > 37) return q('인원이 많습니다.');
  if (['carpentry', 'electric', 'plumbing', 'repair'].includes(trade) && sizeUnit === '개소' && n > 37) return q('개소 수가 많습니다.');
  return null;
}
