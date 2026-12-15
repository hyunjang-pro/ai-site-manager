// 문장 → 절(clause) → 토큰(품목·수량·동작) 으로 나누는 바닥층.
// 예전에는 공종마다 정규식이 따로 문장 전체를 훑어서 "주방" 하나가 싱크대 교체로,
// "타일" 하나가 욕실 올수리로 튀었다. 여기서는 **절 단위**로 잘라 두고,
// 그 안에서 품목·수량·동작을 짝지어 읽는다. (인접어 판단의 기준 좌표가 된다)
//
// 단위: 평 · ㎡ · m · 칸 · 개/개소/곳 · 짝 · 대 · 명 · 일 · 톤 · 층 · 식 · 롤

const KOR_DIGIT = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };

// 수량 뒤에 붙는 단위 — 한글 수사('두 칸')를 숫자로 바꿔 두면 뒤 단계가 한 가지 형태만 읽으면 된다.
const QUANTITY_UNITS = ['명', '개소', '군데', '곳', '개', '칸', '짝', '대', '일', '층', '톤', '식', '롤', '장', '면', 'm', '미터'];

export function normalizeText(raw = '') {
  return String(raw || '')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/[\u00a0\u3000]/g, ' ')
    .trim();
}

// '두 칸' → '2칸', '세명' → '3명'. 단위가 붙은 수사만 바꾼다.
// ('한 차'는 트럭 한 대라는 뜻이라 톤수 계산 쪽에서 따로 읽는다)
export function normalizeNumerals(text = '') {
  let out = String(text || '');
  const unitAlt = QUANTITY_UNITS.join('|');
  out = out.replace(new RegExp(`(한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\\s*(${unitAlt})(?=$|만|씩|[^가-힣])`, 'g'), (m, k, u) => {
    const n = KOR_DIGIT[k];
    // '세'는 '세입자' 같은 말과 겹치지 않게 단위가 바로 붙은 경우만 이미 걸러졌다
    return n ? `${n}${u}` : m;
  });
  // "화장실이 두갠데" — 구어체 개수
  out = out.replace(/(한|두|세|네|다섯|여섯)\s*[갠개]\b/g, (m, k) => `${KOR_DIGIT[k]}개`);
  // "방 하나" · "욕실 하나"
  out = out.replace(/(방|욕실|화장실|창|문|베란다|발코니)\s*(?:이|가)?\s*(한|두|세|네)\s*(?:개|칸|짝)?/g, (m, w, k) => `${w} ${KOR_DIGIT[k]}개`);
  return out;
}

// 절 나누기 — 쉼표·가운뎃점·덧셈·줄바꿈, 그리고 접속 조사(랑·와·과·및·하고)에서 끊는다.
// 끊는 이유: "장판 제거, 화장실 2개 철거"처럼 품목마다 동작이 다른 문장에서
// 앞 절의 동작(제거)이 뒤 절(철거)로 새지 않게 하기 위해서다.
// '·'는 품목 목록('타일·도기')이라 절을 끊지 않는다 — 목록 뒤의 동작이 모두에 걸린다
const CONNECTOR = /(\s*(?:,|\+|;|\/|\n|\s및\s|\s랑\s|\s이랑\s|\s와\s|\s과\s|\s하고\s|\s그리고\s|\s한데\s)\s*)/;

export function splitClauses(text = '') {
  const normalized = normalizeText(text);
  const parts = [];
  let cursor = 0;
  const raw = normalized;
  // 접속 조사는 공백으로 둘러싸인 것만 끊는다 ('결과'·'물과' 같은 단어 보호)
  const re = new RegExp(CONNECTOR.source, 'g');
  let m;
  while ((m = re.exec(raw))) {
    const head = raw.slice(cursor, m.index);
    if (head.trim()) parts.push(head.trim());
    cursor = m.index + m[0].length;
    if (m[0].includes('\n')) {
      // 줄바꿈은 절 경계로만 쓰고, 다음 줄이 이어지는 문장이면 뒤에서 합친다
    }
  }
  const tail = raw.slice(cursor);
  if (tail.trim()) parts.push(tail.trim());
  if (!parts.length) return normalized ? [normalized] : [];
  // 한두 글자 조각('등', '그')은 버린다 — 품목이 아니다
  return parts.filter((p) => /[가-힣0-9]/.test(p)).map((p) => p.trim());
}

// 문장 안 위치를 유지한 채 절 목록을 돌려준다 (품목과 수량의 거리 계산용)
export function clauseSpans(text = '') {
  const normalized = normalizeText(text);
  const spans = [];
  let start = 0;
  const re = new RegExp(CONNECTOR.source, 'g');
  let m;
  while ((m = re.exec(normalized))) {
    spans.push({ text: normalized.slice(start, m.index), start, end: m.index });
    start = m.index + m[0].length;
  }
  spans.push({ text: normalized.slice(start), start, end: normalized.length });
  return spans
    .map((s) => ({ ...s, text: s.text.trim() }))
    .filter((s) => s.text.length > 0)
    .map((s) => ({ ...s, start: s.start + (normalized.slice(s.start, s.end).length - normalized.slice(s.start, s.end).trimStart().length) }));
}

// '하루·이틀·사흘·나흘' 같은 날 수사 — 인력 지원 일수로 읽는다
const KOR_DAYS = { 하루: 1, 이틀: 2, 사흘: 3, 나흘: 4, 닷새: 5, 엿새: 6, 이레: 7 };
export function korDays(text = '') {
  const m = /(하루|이틀|사흘|나흘|닷새|엿새|이레)/.exec(String(text || ''));
  return m ? KOR_DAYS[m[1]] : 0;
}

export function korNumber(word) {
  if (!word) return 0;
  const n = Number(word);
  if (Number.isFinite(n)) return n;
  return KOR_DIGIT[word] || 0;
}

// 숫자 + 단위를 모두 찾는다. 같은 숫자가 여러 단위에 걸릴 수 있으므로(예: '2.5톤 1대')
// 단위별로 따로 뽑고, 품목과의 거리로 짝을 정한다.
const UNIT_PATTERNS = [
  { key: 'pyung', re: /(\d+(?:\.\d+)?)\s*평(?:대)?/g, unit: '평' },
  { key: 'sqm', re: /(\d+(?:\.\d+)?)\s*(?:㎡|m2|m²|제곱미터)/g, unit: '㎡' },
  { key: 'meter', re: /(\d+(?:\.\d+)?)\s*(?:m|미터)(?!\s*[2²])/g, unit: 'm' },
  { key: 'kan', re: /(\d+)\s*칸/g, unit: '칸' },
  { key: 'count', re: /(\d+(?:\.\d+)?)\s*(?:개소|군데|곳|개)(?![가-힣])/g, unit: '개' },
  { key: 'pair', re: /(\d+)\s*(?:짝|틀)(?:만)?(?![가-힣])/g, unit: '짝' }, // '2짝만'도 짝수다 (라운드15 과차단)
  { key: 'unit', re: /(\d+)\s*대(?![가-힣])/g, unit: '대' },
  { key: 'ton', re: /(\d+(?:\.\d+)?)\s*톤/g, unit: '톤' },
  { key: 'floor', re: /(\d+)\s*층/g, unit: '층' },
  { key: 'day', re: /(\d+)\s*일(?![가-힣])/g, unit: '일' },
  { key: 'people', re: /(\d+)\s*명/g, unit: '명' },
  { key: 'car', re: /(\d+)\s*차(?![가-힣])/g, unit: '차' },
  { key: 'sheet', re: /(\d+)\s*식(?![가-힣])/g, unit: '식' },
  { key: 'roll', re: /(\d+)\s*롤/g, unit: '롤' },
];

export function findQuantities(text = '') {
  const t = normalizeNumerals(normalizeText(text));
  const out = [];
  for (const { key, re, unit } of UNIT_PATTERNS) {
    const rx = new RegExp(re.source, 'g');
    let m;
    while ((m = rx.exec(t))) {
      out.push({ key, unit, value: parseFloat(m[1]), start: m.index, end: m.index + m[0].length });
    }
  }
  // "반차"는 0.5톤
  const half = /반\s*차/.exec(t);
  if (half) out.push({ key: 'ton', unit: '톤', value: 0.5, start: half.index, end: half.index + half[0].length, half: true });
  return out.sort((a, b) => a.start - b.start);
}

// 톤 범위 — '1톤~2.5톤차', '1~2.5톤', '1톤에서 2.5톤'
// 숨고 요청서는 '폐기물 양 1톤~2.5톤차'처럼 차량 범위를 적는다. 점 하나를 집으면 작은 차가 잡혀
// 비용을 빠뜨리므로, 범위를 읽어 큰 차로 잡고 범위 자체는 안내에 남긴다.
export function findTonRange(text = '') {
  const t = normalizeNumerals(normalizeText(text));
  const m = /(\d+(?:\.\d+)?)\s*(?:톤)?\s*(?:~|∼|-|–|에서|부터)\s*(\d+(?:\.\d+)?)\s*톤/.exec(t);
  if (!m) return null;
  const min = parseFloat(m[1]);
  const max = parseFloat(m[2]);
  if (!(min > 0) || !(max > 0) || max <= min) return null;
  return { min, max, start: m.index, end: m.index + m[0].length };
}

export function distanceToRange(pos, range) {
  if (pos < range.start) return range.start - pos;
  if (pos > range.end) return pos - range.end;
  return 0;
}

// 부정 범위 걷어내기 (라운드13 QA + 라운드14 확인 게이트) — "장판은 안 해요", "실크 말고 합지",
// "장판은 다음에 할게요", "실크는 싫고 합지로", "폐기물은 저희가 치울게요", "마루는 그대로 두고 도배만"에서
// 안 하기로 한 품목 낱말을 지워, 분류·가격이 그 품목을 포함해 계산하지 않게 한다.
// 지운 낱말은 negated로 돌려준다. 여기서 못 지운 부정·부분 신호는 scopeGuard가
// 포함 범위와 대조해 확인 게이트로 막는다(패턴 암기만으로 새 표현을 놓치지 않기 위해서다).
const SCOPE_NOUN_SRC =
  '수도계량기|계량기|아일랜드\\s*식탁|현관문|중문|등기구|분합창|조적기둥|에어컨\\s*실외기|냉장고|세탁기|커튼|후드|상부장|하부장|샤워부스|욕조|신발장|수납장|거울|선반|아일랜드|폐기물|반출|잔재|쓰레기|집기|도배|벽지|실크|합지|장판|강마루|마루|철거|덧방|올철거|타일|줄눈|방수|욕실|화장실|주방|싱크대|씽크대|상판|창호|샷시|샤시|창문|유리문|유리|방화문|문짝|문틀|몰딩|걸레받이|필름|페인트|도장|천장|바닥|벽|가구|에어컨|실외기|간판|붙박이장|붙박이|가벽|단열|조명|전기|배관|보일러|수전|변기|세면대|도기|자재|거실|안방|침실|작은방|큰방|현관|베란다|발코니|대리석|덕트|스프링클러|난간|환풍기|쿡탑|인덕션|아트월|전광판|드레스룸|팬트리|다용도실|세탁실';
export function stripNegatedScope(raw = '') {
  const negated = [];
  let t = String(raw || '');
  const cut = (re) => {
    t = t.replace(re, (m, token) => {
      if (token) negated.push(token);
      return ' ';
    });
  };
  const N = `(${SCOPE_NOUN_SRC})`;
  // "도배 장판 둘 다 안 하고 철거만" — 둘 다/전부 안 하면 앞에 나열된 품목을 모두 버린다
  t = t.replace(/([^,.\n]*?)(?:둘\s*다|전부|모두|다)\s*(?:안\s*(?:하고|해요|합니다|함|할래요)|하지\s*않[가-힣]*)/g, (m, head) => {
    const nouns = head.match(new RegExp(SCOPE_NOUN_SRC, 'g')) || [];
    if (!nouns.length) return m;
    nouns.forEach((n) => negated.push(n));
    return head.replace(new RegExp(SCOPE_NOUN_SRC, 'g'), ' ');
  });
  // "도배 장판 둘 중 도배만요" — 둘/셋 중 하나만 고른 문장은 고른 것만 남긴다 (라운드15).
  // 고른 품목을 특정 못 하면(둘 중 하나만) 여기서 지우지 않고 scopeGuard가 차단한다.
  t = t.replace(/([^,.\n]*?)(?:(?:둘|셋|두\s*개|세\s*개)\s*)?중(?:에|에서)?\s*([가-힣]{2,6})만(?:요)?/g, (m, head, chosen) => {
    const nouns = head.match(new RegExp(SCOPE_NOUN_SRC, 'g')) || [];
    const chosenNoun = (chosen.match(new RegExp(SCOPE_NOUN_SRC)) || [])[0];
    if (!chosenNoun || !nouns.includes(chosenNoun) || nouns.length < 2) return m;
    nouns.filter((n) => n !== chosenNoun).forEach((n) => negated.push(n));
    return `${head.replace(new RegExp(SCOPE_NOUN_SRC, 'g'), ' ')} ${chosenNoun}만 `;
  });
  // 베란다 확장 안 해요 — 확장은 견적 범위에 없는 공사라 부정하면 그냥 빼고 읽는다.
  // (긍정 "베란다 확장 해주세요"는 건드리지 않는다 — scopeGuard/규모 게이트가 막는다)
  t = t.replace(/(?:베란다|발코니)?\s*(확장)(?:은|는|을|를)?\s*(?:안\s*(?:해요|합니다|해|하고|할래요)|하지\s*(?:않[가-힣]*|마세요))/g, (m, token) => {
    negated.push(token);
    return ' ';
  });
  // 폐기물 반출/처리/값은 제외·별도 — 사이에 낀 낱말 때문에 부정을 놓치지 않는다
  cut(/(폐기물)(?:\s*(?:반출|처리|값|비용|비))?(?:은|는|을|를)?\s*(?:제외(?:하고|해\s*주세요|해주세요|입니다|예요)?|별도(?:로|입니다|예요)?|빼고|빼주세요)(?=[\s,.]|$)/g);
  cut(/(반출)(?:은|는|을|를)?\s*(?:제외(?:입니다|예요|하고)?|별도(?:입니다|예요)?|빼고)(?=[\s,.]|$)/g);
  // X는 부담돼서/비싸서 Y로 — 이유를 대며 뺀 자재·품목 (라운드16: 실크 부담돼서 합지)
  cut(new RegExp(`${N}(?:은|는|이|가)?\\s*(?:가격이?\\s*)?(?:부담(?:돼서|되서|스러워서|이라서|이라|스러워)|비싸서|돈이\\s*부담돼서)`, 'g'));
  // X 말고 Y — X를 버리고 Y만 남긴다
  cut(/([가-힣A-Za-z0-9.]+)\s*말고(?:는)?\s*/g);
  // X은/는 안 해요·안 함·하지 않아요
  cut(/([가-힣]{2,}?)(?:은|는|을|를|도)?\s+(?:안\s*(?:해요|합니다|해|함|하고|할래요|할게요|하겠습니다|하려고요?|할\s*거예요|할\s*겁니다|치워도\s*(?:돼요|됩니다|괜찮아요)|버려도\s*(?:돼요|됩니다|괜찮아요)|처리해도\s*(?:돼요|됩니다|괜찮아요)|반출해도\s*(?:돼요|됩니다|괜찮아요))|하지\s*(?:않[가-힣]*|마세요|말아[가-힣]*)|안해요|안합니다|안함)(?=[\s,.]|$)/g);
  // X 빼고/빼주세요
  cut(/([가-힣]{2,}?)(?:은|는|을|를)?\s*(?:빼고|빼주세요|빼줘|빼\s*주세요)(?=[\s,.]|$)/g);
  // X은/는 싫고/싫어요 — "실크는 싫고 합지로"
  cut(new RegExp(`${N}(?:은|는|이|가)?\\s*(?:싫고|싫어요|싫습니다|싫어해요|싫어합니다)`, 'g'));
  // X은/는 다음에/나중에/추후에 할게요·미룰게요 — 일정이 아니라 범위 제외로 읽는 형태만
  // ("다음 주에 해주세요" 같은 일정 표현은 건드리지 않는다)
  cut(new RegExp(`${N}(?:은|는|을|를)?\\s*(?:다음에|나중에|추후에|다음번에|나중으로|다음\s*기회에)\\s*(?:할게요|할래요|하려고요?|하겠습니다|미룰게요|미루려고요?|할\s*거예요|하고)`, 'g'));
  cut(new RegExp(`(?:다음에|나중에|추후에)\\s*${N}(?:은|는|을|를)?\\s*(?:할게요|할래요|하려고요?|하겠습니다|미룰게요)`, 'g'));
  cut(new RegExp(`${N}(?:은|는|을|를)?\\s*(?:보류|연기)(?:할게요|해주세요|하고|하겠습니다)`, 'g'));
  // X은 다음 달에/내년에 할게요 — 일정이 아니라 범위 연기 (라운드17: 장판 다음 달 연기 오독).
  // '다음 달에 해주세요' 같은 일정 표현은 건드리지 않는다(할게요형만).
  cut(new RegExp(`${N}(?:은|는|을|를)?\\s*(?:다음\\s*달|내년|다음\\s*해|몇\\s*달\\s*(?:뒤|후)|한\\s*달\\s*(?:뒤|후)|두\\s*달\\s*(?:뒤|후))(?:에)?\\s*(?:할게요|할래요|하려고요?|하겠습니다|미룰게요|미루려고요?|할\\s*거예요|하고)`, 'g'));
  // X 포함하지 마세요/포함 안 해주세요/포함하지 말고
  cut(new RegExp(`${N}(?:은|는|을|를)?\\s*(?:포함하지\\s*(?:마세요|말아[가-힣]*|말고)|포함\\s*안\\s*(?:해요|합니다|해\\s*주세요|해주세요)|포함\\s*빼고)`, 'g'));
  // X 제외/별도 — "폐기물 제외", "폐기물 별도"(부가세 별도는 품목이 아니라 안 건드린다)
  cut(new RegExp(`${N}(?:은|는|을|를)?\\s*(?:제외(?:하고|해\\s*주세요|해주세요|입니다|예요)?|별도(?:로|입니다|예요)?)(?=[\\s,.]|$)`, 'g'));
  // X 그대로 두고/유지하고/살려두고/남겨두고/손대지 말고
  cut(new RegExp(`${N}(?:은|는|을|를)?\\s*(?:그대로\\s*(?:두고|사용|쓰고|유지|해\\s*주세요|해주세요|예요|입니다)|그대로(?=[\\s,.]|$)|유지(?:하고|해\\s*주세요|해주세요)?|살려\\s*(?:두고|주세요)|남겨\\s*(?:두고|주세요)|손대지\\s*(?:말고|마세요|말아[가-힣]*)|건드리지\\s*(?:말고|마세요|말아[가-힣]*|않아도\\s*(?:돼요|됩니다))|건들지\\s*(?:말고|마세요|말아[가-힣]*)|안\\s*건드려도\\s*(?:돼요|됩니다)|손\\s*안\\s*대(?:고|세요|주세요|도\\s*돼요|도\\s*됩니다)|놔두(?:세요|고)|놔둬\\s*주세요|내버려\\s*두(?:세요|고)|그냥\\s*(?:두세요|두고|놔두세요|놔두고)|두세요|둬\\s*주세요|깨지\\s*마세요|깨뜨리지\\s*(?:마세요|말고)|부수지\\s*(?:마세요|말고)|뜯지\\s*(?:마세요|말고)|손보지\\s*(?:마세요|말고|말아[가-힣]*)|망가뜨리지\\s*(?:마세요|말고|말아[가-힣]*)|망가트리지\\s*(?:마세요|말고)|훼손(?:하지|시키지)\\s*(?:마세요|말고)|떼지\\s*(?:마세요|말고|말아[가-힣]*)|빼지\\s*(?:마세요|말고|말아[가-힣]*)|뜯어내지\\s*(?:마세요|말고)|철거하지\\s*(?:마세요|말고)|해체하지\\s*(?:마세요|말고)|제거하지\\s*(?:마세요|말고)|없애지\\s*(?:마세요|말고)|치우지\\s*(?:마세요|말고)|버리지\\s*(?:마세요|말고)|가져가지\\s*(?:마세요|말고)|실어가지\\s*(?:마세요|말고)|수거하지\\s*(?:마세요|말고)|보존(?:해\\s*주세요|해주세요|하고)?|지켜\\s*(?:주세요|줘)|보호해\\s*주세요|재사용(?:해\\s*주세요|해주세요|하고|할게요)?|기존[^,.]{0,6}?(?:써\\s*주세요|사용해\\s*주세요|쓰고|사용하고|쓸게요|쓸래요|사용할게요|사용하겠습니다|쓰겠습니다))`, 'g'));
  // X은/는 저희가/우리가/제가/직접 치울게요·버릴게요·처리할게요·할게요 (손님이 직접 처리)
  cut(new RegExp(`${N}(?:\\s*(?:처리|반출|수거))?(?:은|는|을|를)?\\s*(?:저희가|우리가|제가|본인이|직접|알아서|저희\\s*쪽에서|우리\\s*쪽에서|저희\\s*쪽이|우리\\s*쪽이)\\s*(?:알아서\\s*)?(?:치울게요|치우겠습니다|치웁니다|버릴게요|버립니다|처리할게요|처리하겠습니다|처리합니다|처리해요|정리할게요|반출할게요|할게요|하겠습니다|준비할게요|사둘게요|사올게요)`, 'g'));
  // X 버리는/치우는/수거하는 건 저희가 할게요 — 직접처리 우회 표현 (라운드17)
  cut(new RegExp(`${N}(?:은|는|을|를)?\\s*(?:버리는|치우는|수거하는|처리하는|반출하는|정리하는)\\s*(?:건|것은|거는|것)\\s*(?:저희가|우리가|제가|본인이|직접|저희\\s*쪽에서|우리\\s*쪽에서)\\s*(?:알아서\\s*)?(?:할게요|하겠습니다|합니다|해요|할래요)`, 'g'));
  // X 필요 없어요/안 해도 돼요/하지 않아도 돼요/생략해 주세요
  // '폐기물은 수거 안 해도 돼요'처럼 사이에 수거·반출·처리 낱말이 끼어도 읽는다 (라운드17)
  cut(new RegExp(`${N}(?:은|는|이|가)?\\s*(?:필요\\s*(?:없어요|없습니다|없고)|(?:수거|반출|처리|치우기|버리기)?\\s*안\\s*해도\\s*(?:돼요|됩니다|되요)|하지\\s*않아도\\s*(?:돼요|됩니다)|생략(?:해\\s*주세요|해주세요|하고)?|건너뛰어\\s*주세요)`, 'g'));
  // X 없이 — 품목 낱말일 때만 ("엘베 없이", "짐 없이"는 품목이 아니라 그대로 둔다)
  cut(new RegExp(`${N}\\s*없이(?=[\\s,.]|$)`, 'g'));
  return { text: t.replace(/[ \t]{2,}/g, ' '), negated };
}
