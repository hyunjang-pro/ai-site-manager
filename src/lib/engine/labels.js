// 요청서(숨고·크몽·당근) 라벨의 **층(역할)** — 한 곳에서만 정한다.
// ─────────────────────────────────────────────────────────────
// 2026-11-29 제보: 숨고 철거 요청서(10평대 주거 내부 철거 · 폐기물 처리 여부 네 ·
//   서비스 범위 계단 있음 폐기물 수거 차량 진입 가능)가 **폐기물 1톤 53만**으로 나갔다.
//
// 원인은 한 가지가 아니었다. 양식의 칸을 모두 같은 무게로 읽고 있었다:
//   ① '서비스 범위' 칸의 값(**폐기물 수거 차량 진입 가능** = 차가 들어온다는 현장 조건)을
//      폐기물 서비스 요청으로 세었다.
//   ② '폐기물 처리 여부: 네'(철거에 딸린 선택지)를 폐기물 공종 선언으로 세었다.
//   ③ 그렇게 만들어진 '폐기물 철거' 한 줄이 문장 해석에도 일(work)로 올라가
//      철거 쪽 판단까지 덮었다.
//
// 그래서 라벨을 세 층으로 나눈다:
//   service   — 주공종: '무슨 일을 시키는지' 손님이 고른 칸 (희망 서비스·서비스 분야·상단 분류)
//   condition — 부속·조건: 그 일에 딸린 선택·현장 조건 (폐기물 처리 여부·서비스 범위·서비스 대상·
//               폐기물 양·공실/계약 상태·층수·엘리베이터·예산…). **공종을 정하지 못하고 일로도 세지 않는다.**
//   measure   — 면적·규격: 라벨은 조건이지만 값은 내용이다 ('공급면적 욕실 벽 타일 15㎡').
//               라벨 이름만 빼고 값을 공종 판단에 넘긴다.
//   content   — 그 밖의 줄
//
// 이 파일은 tiers.js(요청서 확정 분류)와 parse.js(문장 해석)가 함께 쓴다 —
// 두 곳이 서로 다른 규칙을 들고 있으면 같은 요청서가 화면마다 다른 금액이 된다.

// ── 주공종 라벨 ──────────────────────────────────────────────
const SERVICE_LABEL =
  /^(?:희망\s*서비스|서비스\s*분야|서비스\s*종류|서비스\s*항목|서비스\s*내용|공사\s*종류|공사\s*분야|공사\s*내용|시공\s*분야|시공\s*종류|요청\s*서비스|원하는\s*서비스|필요한\s*서비스|받고\s*싶은\s*서비스|의뢰\s*내용)\s*(?:[:：]|_+|\||-{1,2})?\s*(.*)$/;

// ── 부속·조건 라벨 (공종을 정하지 못한다) ────────────────────
// 이름을 하나씩 적는다 — '서비스 범위'(조건)와 '서비스 분야'(주공종)처럼 한 글자 차이라
// 끝말 규칙('…범위')으로는 갈라지지 않는다.
// 뒤에 오는 구분자와 값을 같이 잡는다 — 라벨인지 문장인지는 그 값의 생김새로 갈린다.
const CONDITION_LABEL = new RegExp(
  '^(?:' +
    [
      '서비스\\s*범위',
      '서비스\\s*대상',
      '서비스\\s*지역',
      '서비스\\s*기간',
      '서비스\\s*날짜',
      '서비스\\s*시간',
      '폐기물\\s*처리\\s*여부',
      '폐기물\\s*처리',
      '폐기물\\s*타입',
      '폐기물\\s*종류',
      '폐기물\\s*양',
      '폐기물\\s*수량',
      '재활용\\s*가능\\s*여부',
      '수거\\s*가능\\s*여부',
      '처리\\s*가능\\s*여부',
      '공실\\s*상태',
      '계약\\s*상태',
      '입주\\s*상태',
      '영업\\s*상태',
      '현장\\s*상태',
      '현장\\s*조건',
      '작업\\s*조건',
      '층수',
      '엘리베이터',
      '엘베',
      '승강기',
      '예산\\s*범위',
      '희망\\s*예산',
      '예산',
      '예상\\s*비용',
      '방문\\s*희망일',
      '방문일',
      '착공\\s*희망일',
      '주차\\s*여부',
      '전기\\s*사용',
      '수도\\s*사용',
      '소방\\s*시설',
      '보험\\s*가입',
      '업종',
      '공간\\s*유형',
      '시설\\s*유형',
      '마감\\s*상태',
      '배관\\s*상태',
      '누수\\s*여부',
      '곰팡이\\s*여부',
      '반려동물',
    ].join('|') +
    ')(\\s*(?:[:：]|_+|\\||-{1,2})\\s*|\\s+|$)([\\s\\S]*)$'
);

// 조건 칸의 값으로 보이는가 — '네', '짐 있음', '계단 있음 폐기물 수거 차량 진입 가능'
// 문장('전에 철거부터 15평', '견적 먼저 주세요')은 조건이 아니다.
const CONDITION_VALUE_WORD =
  /있|없|가능|불가|진입|계단|엘리베|엘베|층|주차|짐|공실|입주|영업|거주|주거|상가|상업|사무|기타|생활|음식|가구|가전|폐기물|재활용|수거|네|예|아니|아파트|빌라|주택|단독|오피스텔|원룸|투룸|한옥|건물|매장|상점|식당|카페|제과|베이커리|학원|병원|약국|공장|창고|숍|미용|편의점|호프|주점|숙박/;
const PROSE_VALUE = /전에|후에|부터|먼저|하려|주세요|합니다|해주|견적|부탁|싶|는데|어요|니다/;
function looksLikeConditionValue(value = '') {
  const v = String(value || '').trim();
  if (!v) return true;
  if (YES_NO_VALUE.test(v)) return true;
  if (/^\d+(?:[.~]\d+)*\s*(?:톤|㎥|차)/.test(v)) return true; // '폐기물 양 1톤~2.5톤차'
  if (PROSE_VALUE.test(v)) return false;
  // '엘베 없는 5층 24평 철거' — 조건 낱말로 시작해도 규모+공사 동작이 있으면 본문이다 (라운드13)
  if (/(?:철거|도배|장판|타일|교체|설치|시공|리모델링)/.test(v) && /\d+\s*(?:평|칸|㎡)/.test(v)) return false;
  // 라운드291: 규모 없이 공사 명사로 끝나는 줄('엘리베이터 없는 5층 상가 철거'·
  // '84타입 아파트 전체 도배 장판')도 본문이다. 조건 칸 값은 '네·있음·진입 가능'처럼
  // 상태로 끝나지 공사 이름으로 끝나지 않는데, 이 줄을 통째로 지워 공종이 미분류가 됐다.
  if (/(?:철거|원상복구|해체|도배|장판|타일|교체|설치|시공|리모델링)\s*$/.test(v)) return false;
  return CONDITION_VALUE_WORD.test(v);
}

// ── 면적·규격 라벨 (값이 곧 내용이다) ─────────────────────────
const MEASURE_LABEL =
  /^(?:철거\s*면적|공급\s*면적|시공\s*면적|공사\s*면적|실\s*면적|면적|규격|평수|규모|철거\s*범위|시공\s*범위|공사\s*범위|수량)\s*(?:[:：]|_+|\||-{1,2})?\s*(.*)$/;

// 끝말로도 조건 라벨을 잡는다 — '폐기물처리여부'처럼 띄어쓰기가 깨진 OCR,
// '철거 후 처리 방법'처럼 목록에 없는 새 라벨까지.
const CONDITION_TAIL =
  /(?:여부|타입|수량|상태|층수|엘리베이터|엘베|승강기|예산|비용|방문\s*희망일|방문일|날짜|조건|업종|유형|처리\s*방법|수거\s*방법|기간)$/;

// 값이 '예/아니오' 답뿐인 줄 — 선택지에 답한 칸이다 ('폐기물처리여 네.'처럼 라벨이 깨져도 알아본다)
export const YES_NO_VALUE = /^(?:네|예|아니요|아니오|없음|있음|불필요|필요|가능|불가|가능함|불가능|상관\s*없음|무관)\s*[.!]?$/;

// '라벨 _ 값' · '라벨: 값' · '라벨   값' · '라벨 값'
export function splitLabelValue(s = '') {
  const line = String(s || '').trim();
  const sep = line.match(/^(.{2,16}?)\s*(?:[:：]|_+|\||—|–)\s*(\S[\s\S]*)$/);
  if (sep) return { label: sep[1].replace(/\s+/g, ''), value: sep[2].trim() };
  const wide = line.match(/^(.{2,14}?)\s{2,}(\S[\s\S]*)$/);
  if (wide) return { label: wide[1].replace(/\s+/g, ''), value: wide[2].trim() };
  const thin = line.match(/^(.{2,14}?)\s+(\S[\s\S]*)$/);
  if (thin) return { label: thin[1].replace(/\s+/g, ''), value: thin[2].trim() };
  return null;
}

// 한 줄의 역할과 라벨/값
//  role: 'service' | 'condition' | 'measure' | 'content'
export function labelInfo(line = '') {
  const s = String(line || '').trim();
  if (!s) return { role: 'content', label: '', value: '' };
  const svc = s.match(SERVICE_LABEL);
  if (svc && (svc[0].length < s.length || svc[1])) {
    return { role: 'service', label: s.slice(0, s.length - svc[1].length).trim(), value: (svc[1] || '').trim() };
  }
  const cond = s.match(CONDITION_LABEL);
  if (cond) {
    const label = s.slice(0, s.length - (cond[1] || '').length - (cond[2] || '').length).trim();
    const value = (cond[2] || '').trim();
    const explicitSep = /[:：_|]|-{1,2}/.test(cond[1] || '');
    // 라운드315: '폐기물 처리 5톤'은 조건 칸이 아니라 톤수를 말한 수거 의뢰다.
    // '폐기물 양 1톤'(양 라벨)·'폐기물 처리 여부 네'는 조건으로 유지한다.
    const wasteWork = /^폐기물\s*처리$/.test(label) && !explicitSep && /^\d+(?:\.\d+)?\s*(?:톤|㎥|차)/.test(value);
    if (!wasteWork && (explicitSep || looksLikeConditionValue(value))) return { role: 'condition', label, value };
  }
  const meas = s.match(MEASURE_LABEL);
  if (meas && (meas[0].length < s.length || meas[1])) {
    return { role: 'measure', label: s.slice(0, s.length - meas[1].length).trim(), value: (meas[1] || '').trim() };
  }
  // 이름이 목록에 없어도 '…여부 xxx'처럼 조건 낱말로 끝나면 조건 라벨
  const pair = splitLabelValue(s);
  if (pair) {
    const endsCondition = CONDITION_TAIL.test(pair.label) && !/분야|종류\s*$/.test(pair.label);
    const workWithSize = (/(?:철거|도배|장판|타일|교체|설치|시공|리모델링)/.test(pair.value) && /\d+\s*(?:평|칸|㎡)/.test(pair.value))
      || /(?:철거|원상복구|해체|도배|장판|타일|교체|설치|시공|리모델링)\s*$/.test(pair.value.trim()); // 라운드291
    if (!workWithSize && (YES_NO_VALUE.test(pair.value) || endsCondition)) return { role: 'condition', label: pair.label, value: pair.value };
  }
  return { role: 'content', label: '', value: s };
}

export function labelRole(line = '') {
  return labelInfo(line).role;
}

// 조건 줄의 글자 구간 — parse.js가 이 줄을 일(work)로 세지 않게 잘라 낸다.
// 위치(offset)를 유지해야 수량·평수 짝짓기가 어긋나지 않는다.
//
// 정리본은 여러 줄을 '요청: … / …' 한 줄로 묶기도 하고, '폐기물처리여 네.'처럼
// 답이 문장 중간에 섞이기도 한다. 그래서 세 겹으로 본다:
//   ① 줄 전체가 조건 칸   ② ' / '로 묶인 조각이 조건 칸   ③ 문장 속 '폐기물 처리 여부 네' 답구
const ANSWER_PHRASE =
  /(?:폐기물\s*처리|재활용\s*가능|수거\s*가능|처리\s*가능|철거\s*가능)\s*여?\s*(?:네|예|아니요|아니오|없음|있음|불필요|필요)\s*[.!]?/g;

export function conditionLineSpans(text = '') {
  const s = String(text || '');
  const spans = [];
  let cursor = 0;
  for (const line of s.split('\n')) {
    const start = cursor;
    const end = cursor + line.length;
    cursor = end + 1;
    const t = line.trim();
    if (!t) continue;
    if (labelInfo(t).role === 'condition') {
      spans.push({ start, end });
      continue;
    }
    // ' / '로 묶인 조각 — 정리본·한 줄 요약에서 조건 칸이 본문과 붙어 있을 때
    let segStart = 0;
    const segments = t.split(/\s\/\s/);
    segments.forEach((seg, i) => {
      const at = start + line.indexOf(seg, segStart);
      segStart = line.indexOf(seg, segStart) + seg.length;
      if (!seg.trim()) return;
      if (labelInfo(seg.trim()).role === 'condition') spans.push({ start: at, end: at + seg.length });
    });
  }
  // 문장 속 답구 ('… 내부철거 … 폐기물처리여 네 …')
  const re = new RegExp(ANSWER_PHRASE.source, 'g');
  let m;
  while ((m = re.exec(s))) spans.push({ start: m.index, end: m.index + m[0].length });
  return spans.sort((a, b) => a.start - b.start || b.end - a.end);
}

// 조건·답 칸의 글자를 지운 같은 길이의 글자 — 표시용 정리본은 그대로 두고,
// 금액·공법 판단(견적 엔진의 문장 읽기)에서만 쓴다. 위치(offset)는 유지된다.
export function stripConditionText(text = '') {
  const s = String(text || '');
  if (!s) return s;
  const spans = conditionLineSpans(s);
  if (!spans.length) return s;
  let out = '';
  let cursor = 0;
  for (const sp of spans) {
    if (sp.end <= cursor) continue;
    if (sp.start > cursor) out += s.slice(cursor, sp.start);
    out += ' '.repeat(Math.max(0, sp.end - Math.max(cursor, sp.start)));
    cursor = Math.max(cursor, sp.end);
  }
  return out + s.slice(cursor);
}
