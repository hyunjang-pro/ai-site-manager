// 숨고·카톡·메모·스크린샷 글자를 붙여넣으면 공종과 변수를 먼저 잡아준다.
// ─────────────────────────────────────────────────────────────
// v3.19 — 분류는 더 이상 이 파일의 if 사슬이 하지 않는다.
//   문장 해석은 engine/parse.js(절·품목·동작·수량),
//   의도·공종 결정은 engine/jobspec.js(4가지 모드 → 공종 → 규모)가 맡고,
//   여기서는 그 명세를 **화면·저장이 쓰는 patch 모양**으로 옮기고 안내 문구만 만든다.
//   (예전: 공종마다 정규식을 다시 훑는 if 사슬 → 새 문장이 오면 한 낱말이 공종을 독식)
import { REGIONS, TRADES } from './constants.js';
import { detectPartial, partialOf, PARTIAL_ITEMS, negatedPartialItems } from './partial.js';
import { parseRequestSheet, sheetToText, requestSignals, preservationGate, sheetValue } from './request.js';
import { buildJobSpec } from './engine/jobspec.js';
import { itemById } from './engine/lexicon.js';
import { wasteQuoteMan, WASTE_VEHICLES } from './waste.js';
import { josa } from './josa.js';
import { stripNegatedScope, prohibitDecisions, maskMartialHall, expandRestoreAbbrev, wholeNoSizeAdditive, maskWholeScopeOverride, normalizeNumerals, normalizeTypos } from './engine/text.js';
import { analyzeScopeSignals, scaleSanityQuestion, scaleBoundaryWarning } from './scopeGuard.js';
import { PARTIAL_LABEL, partialTitle, wallpaperLabel, combinedTitle, TRADE_TITLE } from './title.js';
import { isFixtureOnlyText, isTileOnlyText, isCounterOnlyText, isLadderBlockedText, singleFixtureOf, singleBathItemOf } from './construction.js';
export { autoCaseTitle, wallpaperLabel, combinedTitle, partialTitle } from './title.js';

// 미분류 후보 — 일상어 부분 문자열로 가장 가까운 공종 2~3개를 고른다.
const CANDIDATE_WORDS = [
  [/누수|물이\s*새|배관|수도|보일러|하수/, ['plumbing', 'tilewaterproof', 'repair']],
  [/문|창|샷시|창호/, ['carpentry', 'window', 'repair']],
  [/전등|조명|전기|콘센트|인터폰/, ['electric', 'repair']],
  [/욕실|화장실|샤워|변기/, ['bathroom', 'plumbing', 'repair']],
  [/주방|싱크대|부엌/, ['kitchen', 'plumbing']],
  [/도배|벽지|장판|마루|바닥/, ['wallpaper', 'repair']],
  [/타일|방수|줄눈/, ['tilewaterproof', 'bathroom']],
  [/철거|뜯|해체/, ['demolition', 'waste']],
  [/폐기물|쓰레기|짐\s*정리/, ['waste', 'demolition']],
  [/페인트|도장|필름|시트지/, ['film', 'repair']],
  [/상담|견적|문의|점검/, ['repair', 'combined', 'demolition']],
];
export function tradeCandidates(text = '') {
  const t = String(text || '');
  for (const [re, trades] of CANDIDATE_WORDS) if (re.test(t)) return trades.slice(0, 3);
  return ['repair', 'combined'];
}

export function classifyRequest(rawText = '', opts = {}) {
  const text = String(rawText || '')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
  // 요청서(숨고·카톡 양식)면 라벨과 값을 나눠 읽는다.
  const sheet = opts.sheet || parseRequestSheet(text);
  const signals = requestSignals(sheet, text);
  // 라벨을 뺀 실제 내용 — 점의 의미 판단(공실/거주/누수 등)에 쓴다
  const LABEL_WORDS = /(공실|계약|입주)\s*상태|서비스\s*분야|공간\s*유형|공급\s*면적|문의\s*\/?\s*희망사항/g;
  const contentT = signals.hasForm
    ? signals.contentText.toLowerCase().replace(/\s+/g, ' ')
    : text.toLowerCase().replace(LABEL_WORDS, ' ').replace(/\s+/g, ' ');

  // ── 부정·부분수량·단위 전처리 (라운드13 QA) ──────────────
  // "장판은 안 해요/실크 말고 합지/폐기물 빼고"는 안 하기로 한 품목을 지우고 읽는다.
  // 원문(rawInput·notes)은 그대로 남기고, 해석에만 지운 글을 쓴다.
  // 전체 선언이 부분·한정 부정을 뒤집는 구절("싱크대만 철거하면 안 돼요 24평
  // 전체 다"·"부분 철거 아니고 전체 철거예요")은 해석에서 걷어낸다 (라운드35).
  const maskedText = maskWholeScopeOverride(text);
  // 라운드681: 일상어 정규화(아래)는 부정 절단보다 먼저 한다 — 절단이 먼저면
  // '싱크대만 남기고 철거'가 '싱크대만 철거'로 잘려 반전을 못 되돌린다.
  let workText = maskedText;
  // 라운드721: 숨고 양식 — 서비스 분야가 '욕실 리모델링'이어도 희망사항이
  // '변기만 교체하고 싶어요'면 한정 품목이 전체를 이긴다(413만→71만).
  // 희망사항에 다른 공사가 섞이면 양식 전체를 그대로 읽는다.
  if (signals.hasForm && signals.wish
    && /^\s*(?:양변기|변기|세면대|세면기)(?:\s*(?:이랑|랑|와|과)\s*(?:양변기|변기|세면대|세면기))?\s*만\s*(?:교체|바꾸|갈아|새로)/.test(signals.wish)
    && !/타일|도배|장판|철거|리모델링|싱크대|주방|욕실\s*(?:공사|전체|올수리)/.test(signals.wish)) {
    workText = signals.wish;
  }
  const KOR_NUM = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6 };
  // 라운드331: '새시'는 샷시의 흔한 표기 변형인데 사전에 없어 '새시 교체 24평'이
  // 미분류 기본값(355만)으로 열렸다. 해석 글에서만 샷시로 맞춰 읽는다.
  workText = workText.replace(/새시/g, '샷시');
  // 라운드871 전수35차: 방문(visit)은 문이 아니다 — '방문해 주세요
  // 도어락'이 방문 교체로 정규화돼 87만, '방문 예약했어요 신발장'
  // 87만으로 열렸다. 품목+해주세요 정규화 전에 끊는다(방문 손잡이·
  // 경첩·레일 같은 문 부속은 남는다).
  workText = workText
    .replace(/방문해\s*주세요/g, '와 주세요').replace(/방문해\s*줘/g, '와 줘')
    .replace(/방문\s*(?:상담|예약|일정)/g, '상담')
    .replace(/방문(?:객|자)(?:이|가|은|는|수|\s|$)/g, '손님 ');
  // 라운드881 전수36차: 배경 언급·보유 선언·일상 동사 정규화 — 분류와
  // 가격(notes)이 같은 표를 써야 한쪽에서 되살아나지 않는다.
  // 배경: '타일 학원 수강 중이에요 신발장' 630만, '도배 학원 다녀요
  // 신발장' 476만, '싱크대 공장에서 일해요 신발장' 715만, '벽지 샘플
  // 받았어요 신발장' 454만, '욕실 청소했어요 신발장' 722만 게이트처럼
  // 학원·가게·공장·회사·샘플·견본·그림/사진·청소 완료 배경이 공종으로
  // 얹혔다. 보유·구매 배경도 같다 — '집에 신발장 있어요 도어락' 84만,
  // '중문 있어요 신발장' 127만, '신발장 사왔어요 도어락 해주세요' 84만
  // 합산. 다른 품목 요청이 뒤에 있을 때만 보유 절을 걷어낸다(자재
  // 제공 '신발장 있어요 설치해주세요'는 아래 게이트가 닫는다).
  // 일상 동사·규격·단위: '중문 달고 싶어요' 42만(설치 85만), '거울
  // 걸고 싶어요' 미분류 264만 게이트, '후드 달고 싶어요' 주방 358만
  // 게이트, '거울 600 해주세요' 미분류 264만 게이트, '중문 1200
  // 해주세요' 42만, '방문 900 해주세요' 미분류, '콘센트 5구' 49만
  // (5개 82만), '방 세 칸 도배 장판' 집 전체 215만(방 세 개 152만),
  // '현관만 타일' 175만 게이트(현관 타일만 81만), '샤워기 헤드만·
  // 조명 전구만 교체' 전체 가격+게이트 잔존, '물이 새요 봐주세요'
  // 미분류 264만 게이트, 포함항목 제외 '변기는 안 바꿀래요 욕실'
  // 변기만 71만으로 붕괴·'타일은 안 붙일래요 욕실' 389만 무게이트.
  const norm881 = (t0) => {
    let t = t0
      .replace(/후드집업/g, '옷').replace(/거울공주/g, '동화')
      .replace(/방수포\s*(?:덮었어요|덮어놨어요|덮어뒀어요)/g, '덮개 덮었어요')
      .replace(/(?:타일|도배|장판|마루|페인트|도장|필름|방수|배관|철거|싱크대|욕실|주방|벽지|조명|거울|중문|신발장|도어락|후드|변기|세면대|수전|수도꼭지|보일러|창호|샷시|몰딩)\s*(?:학원|가게|공장|회사)(?:에서|에)?\s*(?:수강\s*중이에요|수강하고\s*있어요|다녀요|다닙니다|다녀왔어요|일해요|일합니다|구경했어요|구경하고\s*왔어요|봤어요)/g, ' ')
      .replace(/(?:벽지|장판|마루|타일|페인트|도배)\s*(?:샘플|견본)(?:을|를)?\s*(?:받았어요|봤어요|보고|골랐어요)/g, ' ')
      .replace(/(?:타일|도배|장판|마루|페인트|싱크대|욕실|주방|벽지|조명|거울|중문|신발장|도어락|후드|변기|세면대|수전|수도꼭지|보일러|창문)\s*(?:그림|사진|영상|동화|책)(?:을|를)?\s*(?:그렸어요|찍었어요|봤어요|읽었어요)/g, ' ')
      .replace(/(?:도장|철거|타일|도배|장판|방수|페인트)?공사\s*현장(?:을|를)?\s*(?:지나갔어요|지나가다\s*봤어요|구경했어요|봤어요)/g, ' ')
      .replace(/(?:욕실|화장실|주방|거실|보일러실|집|방)\s*청소(?:했어요|했습니다|하고\s*나서)/g, ' ')
      .replace(/(?:집에\s*)?(?:신발장|도어락|중문|거울|현관문|방문|붙박이장|후드|비데|변기|세면대)(?:은|는|이|가)?\s*있어요(?=[^,.]{0,24}(?:신발장|도어락|중문|거울|현관문|방문|붙박이장|후드|비데|변기|세면대|도배|장판)\s*(?:해\s*주세요|해주세요|교체해주세요|설치해주세요))/g, ' ')
      .replace(/(?:신발장|도어락|중문|거울|후드|비데|붙박이장)(?:은|는|을|를)?\s*(?:사왔어요|사놨어요|샀어요)(?=\s*(?:신발장|도어락|중문|거울|후드|비데|붙박이장|현관문|방문)\s*(?:해\s*주세요|해주세요))/g, ' ')
      .replace(/(중문|현관문|방문|신발장|도어락|거울|후드|비데|환풍기|조명|전등|콘센트|스위치|샤워기|수전|방충망|붙박이장|선반|수건걸이|휴지걸이)(?:을|를|은|는)?\s*(?:달고|걸고|놓고|붙이고)\s*싶어요/g, '$1 설치해주세요')
      .replace(/(거울|중문|현관문|방문)\s*\d{3,4}(?:짜리)?\s*(?:해\s*주세요|해주세요)/g, '$1 교체해주세요')
      .replace(/(콘센트|스위치|조명|전등)\s*(\d+|한|두|세|네|다섯|여섯)\s*구(?=\s*(?:해\s*주세요|해주세요|교체|설치|시공|만|이랑|랑|,|$))/g, '$1 $2개')
      .replace(/방\s*(\d+|한|두|세|네|다섯|여섯)\s*칸(?=\s*(?:도배|장판|마루))/g, '방 $1개')
      .replace(/(현관|베란다|발코니|주방|부엌)만\s*타일/g, '$1 타일만')
      .replace(/타일만\s*(현관|베란다|발코니|주방|부엌)/g, '$1 타일만')
      .replace(/(?:샤워기\s*헤드|조명\s*전구|전등\s*전구)만\s*(?:교체|설치)(?:해\s*주세요|해주세요)?/g, '부속 수선');
    // 포함항목 제외 선언은 전체 공사 가격을 유지하고 아래 게이트가 닫는다
    // — 제외 품목 절이 남으면 '변기는 안 바꿀래요 욕실'이 변기만으로 붕괴한다.
    if (/욕실|화장실|주방/.test(t)) {
      t = t.replace(/(?:변기|세면대|도기|타일|싱크대|후드)(?:은|는)?\s*안\s*(?:바꿀래요|붙일래요|할래요|교체할래요|바꿀게요)/g, ' ');
    }
    // 증상 단독 '물이 새요'는 누수 점검이다 — 다른 공사가 섞이면 건드리지 않는다.
    if (!/도배|장판|타일|욕실|화장실|주방|철거|리모델링|인테리어/.test(t)) {
      t = t.replace(/물이\s*(?:새요|샙니다|새서|똑똑\s*떨어져요|떨어져요|고여요)/g, '누수 점검');
    }
    return t;
  };
  // 오타 정규화는 분류·가격(notes)·범위 게이트가 같은 표를 쓴다 (라운드781).
  // 한쪽만 맞추면 '싱크데만·세면데만·신발짱만'이 가격은 맞는데 게이트로
  // 막히고, '장빤만'은 가격 엔진이 원문을 다시 읽어 도배까지 얹었다.
  workText = norm881(normalizeTypos(workText));
  // 라운드791 전수27차: 전용/공급 면적 표기 — '전용 84·전용면적 84㎡'가
  // 규모 소실(24평 기본 215만)이나 실면적 84㎡(223만)로 읽혔다. 전용면적은
  // 타입과 같은 평형 환산(÷2.47), 단위 없는 공급면적 숫자는 ㎡로 읽는다.
  // 라운드821 전수30차: 소수 평수 — '24.5평 장판만'이 235만(24평 114만),
  // '34.5평 장판만' 342만으로 열렸다. 가격 엔진이 노트 글 속 '4.5'를
  // 4.5T 장판 두께로 읽은 것이다. 규모(19.9평 지원금 경계 등)는 소수
  // 그대로 두고, 노트 표기만 반올림해 두께 오독을 막는다(4.5T는 유지).
  const convertArea = (t) => t
    .replace(/전용\s*(?:면적)?\s*(\d+(?:\.\d+)?)\s*(?:㎡|m2|제곱미터)?(?![\d평])/g, (m, n) => {
      const v = Number(n);
      return v >= 30 && v <= 300 ? `${Math.round(v / 2.47)}평` : m;
    })
    .replace(/공급\s*(?:면적)?\s*(\d+(?:\.\d+)?)(?!\s*(?:㎡|m2|제곱미터|평))/g, (m, n) => {
      const v = Number(n);
      return v >= 30 && v <= 400 ? `${v}㎡` : m;
    });
  let notesText = convertArea(normalizeTypos(text))
    .replace(/(\d+\.\d+)\s*평/g, (m, n) => `${Math.round(Number(n))}평`)
    .replace(/(\d+(?:\.\d+)?)\s*[A-Za-z]?\s*타입/g, (m, n) => {
      const v = Number(n);
      return v >= 30 && v <= 300 ? `${Math.round(v / 2.47)}평` : m;
    })
    // 라운드861: 가격 엔진이 노트 원문을 다시 읽어 '중문 레일만 교체'가
    // 중문 전체 85만으로 되살아났다 — 노트 표기도 부분 수선으로 맞춘다.
    .replace(/(중문|현관문|방문)\s*레일만\s*(?:교체|설치)/g, '$1 레일 수선')
    // 라운드871: 손잡이·문짝·경첩만/변기 물통·세면대 팝업만도 노트
    // 원문 재읽기로 전체 가격이 되살아나지 않게 부분 수선으로 맞춘다.
    .replace(/(중문|현관문|방문|신발장|싱크대|붙박이장)\s*(?:손잡이|문짝|경첩)만\s*(?:교체|설치)/g, '$1 부속 수선')
    .replace(/(?:변기\s*물통|세면대\s*팝업)만\s*(?:교체|설치)/g, '부속 수선');
  // 라운드881: 배경·보유·일상 동사 정규화도 노트에 같은 표를 쓴다 —
  // 안 그러면 가격 엔진이 원문 배경을 다시 읽어 공종을 되살린다.
  notesText = norm881(notesText);
  // 라운드781: '84타입 도배 장판 해주세요·59타입 도배만'이 평형 환산 규모는
  // 읽히는데 공종이 미분류로 떨어졌다 — 타입 표기를 환산 평형으로 바꿔 읽는다
  // (힌트는 원문 기준으로 따로 알린다). 폐기물 차량 '1타입' 등은 범위 밖이라 유지.
  workText = convertArea(workText)
    .replace(/(\d+(?:\.\d+)?)\s*[A-Za-z]?\s*타입/g, (m, n) => {
      const v = Number(n);
      return v >= 30 && v <= 300 ? `${Math.round(v / 2.47)}평` : m;
    })
    .replace(/(\d+(?:\.\d+)?)\s*형(?![가-힣])/g, (m, n) => {
      const v = Number(n);
      return v >= 40 && v <= 300 ? `${Math.round(v / 2.47)}평` : m;
    });
  // 라운드731: 주소 숫자 — '3층 302호 도배·장판 24평'이 층수만으로 엘리베이터
  // 없음 운반비(인력 반출+보양)를 얹어 270만으로 열렸다(같은 글 '3층 도배'는
  // 215만). 동·층·호는 주소일 뿐 운반 조건이 아니다 — 엘베·사다리 언급이
  // 따로 없으면 해석 글에서 걷어낸다.
  if (!/엘리베이터|엘베|사다리/.test(workText)) {
    workText = workText
      .replace(/\d+\s*동\s*\d+\s*층\s*\d+\s*호/g, ' ')
      .replace(/\d+\s*층\s*\d+\s*호/g, ' ')
      .replace(/\d+\s*동\s*\d+\s*호/g, ' ');
  }
  // 라운드681 전수16차: 손님 일상 동사 정규화 — '후드 바꿔주세요'가 주방 전체
  // 358만, '변기 바꿔주세요'가 부분수선 42만으로 갈리던 동사 어휘 구멍.
  workText = workText
    .replace(/바꿀래요|바꿀래/g, '교체할래요')
    .replace(/바꿀게요/g, '교체할게요')
    .replace(/바꿔야/g, '교체해야')
    .replace(/바꾸고/g, '교체하고')
    .replace(/바꿔/g, '교체해')
    .replace(/갈아주세요|갈아줘/g, '교체해주세요')
    .replace(/달아주세요|달아줘/g, '설치해주세요');
  // 라운드751 전수23차: 품목만 말하고 '해주세요/만요'로 끝내는 일상 요청은
  // 교체 동사가 없어 단독·합산 모델을 빠져나갔다 — '중문만 해주세요' 42만
  // (설치 85만), '변기만 해주세요' 42만(71만), '후드만 해주세요' 주방 전체
  // 358만, '중문이랑 신발장 둘 다 해주세요' 42만(127만). 품목이 분명한
  // 경우만 교체 요청으로 맞춰 읽는다(공간·공종명은 건드리지 않는다).
  // 라운드771 전수25차: '중문만 해주세요 24평 아파트'가 집 평수·아파트
  // 보양/관리비까지 얹혀 96만(단독 85만)으로 열렸다. 개소 품목만 하는
  // 현장은 평수가 규모가 아니므로 평수 선언을 걷어내고 보양·관리비
  // 자동 얹힘도 끈다 (변기만 아파트 보양 미포함과 같은 취급).
  let singleItemHouseDesc = false;
  if (/(?:중문|현관문|방문|신발장|도어락|방충망|후드|비데|환풍기|거울|조명|콘센트|스위치|샤워기|수전)만/.test(workText)
    && /\d+\s*평|아파트/.test(workText)
    && !/도배|장판|마루|타일|철거|해체|리모델링|인테리어|올수리|몰딩|걸레받이|페인트|도장|필름|창호|샷시|싱크대|빼고|제외|말고|남기/.test(workText)) {
    singleItemHouseDesc = true;
    workText = workText.replace(/\d+\s*평\s*(?:아파트|상가|주택|빌라|오피스텔)?(?:인데|예요|입니다|에요)?/g, ' ');
  }
  // 라운드801 전수28차: '신발장도 도어락도 해주세요'는 둘 다인데 도어락만
  // 42만으로 열렸다 — 도 얹힘 나열을 이랑 나열로 맞춰 합산 모델에 태운다.
  workText = workText.replace(/([가-힣]{2,})도\s+([가-힣]{2,})도\s*(해\s*주세요|해주세요)/g, '$1이랑 $2 $3')
    // 'X만 말고 Y도'도 같은 둘 다다 — 부정 절단 전에 맞춰야 교체 동사가 붙는다.
    .replace(/([가-힣]{2,})만\s*말고\s*([가-힣]{2,})도(?=\s|$|해|교체|설치|시공)/g, '$1이랑 $2 ');
  // 라운드811 전수29차: 합산 어순 — '신발장에 도어락까지'·'신발장이랑
  // 도어락이랑 해주세요'·'신발장 도어락 거울까지'가 마지막 품목만 42만으로
  // 열렸다(84·126만). 품목 나열의 에/까지/종결 이랑을 이랑 나열로 맞춘다.
  // 공간명(주방에 싱크대까지)은 품목 목록 밖이라 건드리지 않는다.
  // '24평 철거 붙박이장까지'는 설치 합산이 아니라 철거 포함 범위다 (243만).
  if (!/철거|해체|뜯어|떼어/.test(workText)) {
    const ITEM811 = '신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|수전|샤워기|비데|환풍기|조명|전등|콘센트|스위치|방충망|수건걸이|휴지걸이|도배|장판|몰딩|걸레받이';
    workText = workText
      .replace(new RegExp(`(${ITEM811})에\\s+(${ITEM811})까지`, 'g'), '$1이랑 $2')
      .replace(new RegExp(`(${ITEM811})까지(?=\\s*(?:해\\s*주세요|해주세요|교체|설치|시공|\\d+\\s*평))`, 'g'), '$1')
      .replace(new RegExp(`(${ITEM811})이랑(?=\\s*(?:해\\s*주세요|해주세요|교체해주세요|교체해\\s*주세요|설치해주세요|다\\s*해))`, 'g'), '$1');
  }
  // 라운드821 전수30차: 합산 어순 계속 — '신발장하고 도어락하고·신발장과
  // 도어락과 해주세요'가 마지막 품목만 42만으로 열렸다(84만). 종결
  // 하고/과/와 나열도 이랑 나열로 맞춘다. 수량 단위 세트/장/대도 같은
  // 부류다 — '도어락 2세트' 42만(2개 55만)·'거울 두 장' 미분류 264만·
  // '변기 2대' 71만(2개 141만)으로 수량이 소실됐다.
  if (!/철거|해체|뜯어|떼어/.test(workText)) {
    const ITEM821 = '신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|수전|샤워기|비데|환풍기|조명|전등|콘센트|스위치|방충망|수건걸이|휴지걸이|도배|장판|몰딩|걸레받이';
    workText = workText
      .replace(new RegExp(`(${ITEM821})(?:하고|과|와)\\s+(${ITEM821})(?:하고|과|와)(?=\\s*(?:해\\s*주세요|해주세요|교체|설치|시공|\\d+\\s*평))`, 'g'), '$1이랑 $2')
      .replace(new RegExp(`(${ITEM821})\\s*(\\d+|한|두|세|네|다섯|여섯)\\s*(?:세트|장|대)(?=\\s*(?:해\\s*주세요|해주세요|교체|설치|시공|만|이랑|랑|와|과|,|$))`, 'g'), '$1 $2개');
  }
  // 라운드831 전수31차: 합산 어순 계속 — '신발장 도어락 모두/전부
  // 해주세요'·'중문 신발장 모두 해주세요'·'신발장이랑 도어락 둘 다요'·
  // '신발장하고 도어락도 해주세요'가 마지막 품목만 42만으로 열렸다
  // (84·127만). 나열 뒤 모두/전부/둘 다 종결과 하고+도 얹힘도 이랑
  // 나열로 맞춘다. 조명·전등의 등 수량도 같은 소실 부류다 —
  // '조명 4등' 49만(4개 64만)으로 개수가 사라졌다.
  if (!/철거|해체|뜯어|떼어/.test(workText)) {
    const ITEM831 = '신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|수전|샤워기|비데|환풍기|조명|전등|콘센트|스위치|방충망|수건걸이|휴지걸이|도배|장판|몰딩|걸레받이';
    workText = workText
      .replace(new RegExp(`((?:${ITEM831})(?:\\s+(?:${ITEM831}))+\\s*(?:모두|전부)(?:요)?)(?=\\s*(?:해\\s*주세요|해주세요|교체|설치|시공|\\d+\\s*평|$))`, 'g'),
        (m) => `${m.replace(/\s*(?:모두|전부)(?:요)?$/, '').trim().split(/\s+/).join('이랑 ')} 해주세요`)
      .replace(new RegExp(`((?:${ITEM831})(?:이랑|랑)?(?:\\s+(?:${ITEM831}))+\\s*둘\\s*다요)(?=\\s|$)`, 'g'),
        (m) => `${m.replace(/\s*둘\s*다요$/, '').trim()} 해주세요`)
      .replace(new RegExp(`(${ITEM831})하고\\s+(${ITEM831})도요(?=\\s|$)`, 'g'), '$1이랑 $2 해주세요')
      .replace(new RegExp(`(${ITEM831})하고\\s+(${ITEM831})도(?=\\s*(?:해\\s*주세요|해주세요|교체|설치|시공|\\d+\\s*평))`, 'g'), '$1이랑 $2')
      .replace(/(조명|전등)\s*(\d+|한|두|세|네|다섯|여섯)\s*등(?=\s*(?:해\s*주세요|해주세요|교체|설치|시공|만|이랑|랑|,|$))/g, '$1 $2개');
  }
  // 라운드831 전수31차: 드레스룸은 붙박이장 사전어라 '드레스룸만 장판'이
  // 문·몰딩·장판 복합 379만 게이트로 열렸다 — 방 한정 마감재 요청은
  // 작은방 한정과 같은 규모로 읽는다(붙박이장이 따로 말해지면 건드리지 않음).
  // 라운드851 전수33차: 파우더룸도 같은 방 한정이다 — '파우더룸만
  // 도배' 105만 게이트, '파우더룸 도배' 105만으로 집 전체 규모였다.
  workText = workText.replace(/(?:드레스룸|파우더룸|보일러실)\s*(만\s*)?(도배|장판)(?=\s*(?:해\s*주세요|해주세요|$))/g, '작은방 $1$2'); // 라운드861: 보일러실 장판이 보일러까지 얹혀 136만
  // '싱크대 들어내주세요'는 주방 전체 358만이 아니라 싱크대 철거다.
  workText = workText
    .replace(/(싱크대|붙박이장|신발장|욕조|가구|집기)\s*들어\s*내(?:주세요|줘|주십시오)/g, '$1 철거해주세요')
    // '거울은 사놨으니 달아만 주세요' 미분류 264만 — 달아만은 설치 요청이다.
    // '거울은/을 설치·교체해주세요'도 조사 때문에 미분류였다.
    .replace(/달아만\s*주세요/g, '설치해주세요')
    // 라운드851 전수33차: 붙여만도 같은 설치 요청이다 — '거울 준비했어요
    // 붙여만 주세요'가 거울 설치 42만이 아니라 미분류 264만 게이트였다.
    .replace(/붙여만\s*주세요/g, '설치해주세요')
    .replace(/거울(?:은|는|을|를)\s*(설치|교체)/g, '거울 $1')
    .replace(/(거울|중문|신발장|도어락|후드|변기|세면대)(?:은|는|을|를)?\s*사놨으니\s*(설치해주세요|교체해주세요)/g, '$1 $2')
    // 라운드841 전수32차: 자재 사놨어요+설치만/교체만 — '비데 사놨어요
    // 설치만'이 비데 설치(42만)가 아니라 미분류 264만 게이트로 열렸다.
    // 품목+설치 요청으로 맞추고 자재비 확인은 아래 게이트가 닫는다.
    // 라운드881 전수36차: 미래형 자재 제공+설치 — '신발장은 제가
    // 준비할게요 설치해주세요'가 미분류 264만 게이트로 열렸다.
    .replace(/(비데|샤워기|환풍기|콘센트|수전|후드|변기|세면대|조명|신발장|중문|도어락|거울)(?:은|는|을|를)?\s*(?:제가\s*|직접\s*)?(?:사놨어요|사놨습니다|준비했어요|구매했어요|주문했어요|주문해놨어요|주문해뒀어요|준비할게요|준비하겠습니다|살게요|사올게요|사다\s*놓을게요|구매할게요)\s*(?:설치만|교체만|붙여만|달아만|설치해주세요|교체해주세요)(?:\s*해\s*주세요|\s*해주세요)?/g, '$1 설치해주세요')
    // 라운드821: 견적 배경은 '만'이 살아 있을 때 먼저 걷어낸다 — 아래
    // 품목+해주세요 정규화가 '도어락만 해주세요'의 만을 지워 부정 절단이
    // 견적 배경을 놓치고 합산으로 되살렸다(신발장 견적+도어락만 84만).
    .replace(/(?:도배|장판|마루|타일|욕실|화장실|주방|싱크대|중문|신발장|도어락|거울|변기|세면대|후드|붙박이장|몰딩|걸레받이)(?:은|는|을|를)?\s*견적(?:은|는)?\s*(?:받았어요|받았습니다|받았고)(?=[^,.]{0,30}만(?:요|해|교체|새로|\s|$))/g, ' ');
  {
    const ITEM751 = '현관문|욕실문|화장실문|중문|신발장|방문|붙박이장|변기|세면대|후드|가스레인지|인덕션|쿡탑|식기세척기|보일러|온수기|수전|샤워기|거울|도어락|방충망|수건걸이|휴지걸이|비데|환풍기|조명|전등|콘센트|스위치|욕조|샤워부스|선반|몰딩|걸레받이|싱크대|상판';
    workText = workText
      .replace(new RegExp(`(${ITEM751})(\\s*(?:\\d+|한|두|세|네|다섯|여섯)\\s*(?:개|대|짝|틀)|\\s*(?:하나|둘|셋))?\\s*(만요|만\\s*(?:새로\\s*)?(?:둘\\s*다|다)?\\s*해\\s*주세요|(?:둘\\s*다|다)\\s*해\\s*주세요|해\\s*주세요)`, 'g'),
        (m, item, qty, tail) => `${item}${qty || ''}${tail.startsWith('만') && ['변기', '세면대'].includes(item) ? '만' : ''} 교체해주세요`)
      // '욕실만 해주세요/욕실만요'는 공간 설명이 아니라 욕실 공사 요청이다
      // (389만인데 공간 설명 오인 게이트로 막혔다).
      .replace(/(욕실|화장실)(\s*(?:\d+|한|두|세|네)\s*칸)?\s*(?:만요|만\s*(?:새로\s*)?해\s*주세요|(?:둘\s*다|다)\s*해\s*주세요|새로\s*해\s*주세요|해\s*주세요)/g, '$1$2 리모델링 해주세요') // 라운드771: 욕실 두 칸 다 해주세요 · 라운드781: 욕실 새로 해주세요
      .replace(/(욕실|화장실)\s+문\s*(?:만요|만\s*해\s*주세요|해\s*주세요)/g, '$1문 교체해주세요') // 라운드791: 띄운 욕실 문만
      .replace(/필름\s*해\s*주세요/g, '필름 시공해주세요')
      // 라운드871 전수35차: 품목 단독 가격 문의 — '중문 얼마예요' 42만
      // (설치 85만), '변기 얼마예요' 42만(71만), '후드 얼마예요' 주방
      // 전체 358만 게이트, '거울 얼마예요' 미분류 264만 게이트로
      // 동사 없는 가격 문의가 단독 모델을 빠져나갔다. 교체 요청과
      // 같은 규모로 읽는다(평수 공종 문의는 건드리지 않는다).
      .replace(new RegExp(`(${ITEM751})(\\s*(?:\\d+|한|두|세|네|다섯|여섯)\\s*(?:개|대|짝|틀))?\\s*(?:은|는|이|가)?\\s*(?:얼마(?:예요|인가요|일까요|쯤\\s*해요|해요)?|가격(?:이)?\\s*(?:궁금해요|궁금합니다|알려주세요))(?=\\s|$|[?.!])`, 'g'),
        (m, item, qty) => `${item}${qty || ''}${['변기', '세면대'].includes(item) ? '만' : ''} 교체해주세요`);
  }
  // '~만 남기고 철거' 반전 — 남길 품목만 철거하는 것으로 읽어 243만→20~25만.
  if (/철거|인테리어|원상복구/.test(workText)) {
    workText = workText.replace(/(싱크대|샷시|욕실|화장실|주방|도배|장판|마루|타일|가구|집기|에어컨|보일러|창호|천장|바닥)\s*만\s*(?:남기고|남겨\s*주세요|남겨주세요|두고)/g, '$1 제외하고')
      .replace(/(싱크대|샷시|욕실|화장실|주방|가구|집기)(?:은|는)\s*남겨\s*주세요/g, '$1 제외하고');
  }
  // 층수가 수량으로 읽히던 오독 — '2층 변기 교체' 109만(기대 71). 층 표기는
  // 문장 끝으로 옮겨 운반 조건으로만 읽히게 한다 ('2층 엘리베이터 없고'는 유지).
  // 라운드731: '엘리베이터 없는 4층 철거'는 엘베 없음을 명시했는데 층수가
  // 지워져 운반비가 빠졌다(243만) — 엘베 없음이 명시되면 층수를 남긴다.
  if (!/엘리베이터\s*(?:없|없는|없고)|엘베\s*(?:없|없는|없고)/.test(workText)) {
    workText = workText.replace(/(\d+)\s*층\s+(?=(?:변기|세면대|도배|장판|욕실|화장실|철거|주방|싱크대|타일|마루|인테리어))/g, '')
      .replace(/(변기|세면대)\s*교체\s*(\d+)\s*층\s*(?:화장실|욕실)?/g, '$1 교체');
  }
  // '전체' 없는 평수 인테리어 붕괴 — '32평 인테리어' 841만 vs 전체 3,805만.
  // 세부 공종을 말하지 않았으면 전체 인테리어로 읽는다 (제외 선언은 유지).
  if (/\d+\s*평\s*인테리어/.test(workText) && !/도배|장판|욕실|화장실|타일|마루|필름|페인트|창호|싱크대|철거/.test(workText)) {
    workText = workText.replace(/(\d+\s*평)\s*인테리어/, '$1 전체 인테리어');
  }
  // 화장실 개수 선언을 공사 범위로 오독 — '도배 장판 화장실은 2개예요'에
  // 욕실공사가 얹혀 684만. 욕실 공사를 말하지 않았으면 개수 선언을 걷어낸다.
  if (/도배|장판/.test(workText) && !/철거|해체/.test(workText) && !/(?:욕실|화장실)[^,.]{0,10}(?:리모델링|교체|공사|철거|새로)/.test(workText)) {
    workText = workText.replace(/(?:화장실|욕실)(?:은|는)?\s*\d+\s*개(?:예요|입니다|에요)?/g, ' ');
  }
  // 단독 품목+평수 과대 — '수전만 교체 24평' 486만(기대 51). 단독 한정
  // 품목이면 평수 선언을 걷어낸다.
  if (/(?:수전|후드|변기|세면대|가스레인지)만/.test(workText) && !/도배|장판|욕실\s*리모델링|전체|철거|인테리어/.test(workText)) {
    workText = workText.replace(/\d+\s*평\s*(?:아파트|상가|주택)?(?:인데|예요|입니다)?/g, ' ');
  }
  // 라운드741: '타일은 안 바꾸고 도기만 교체 변기 세면대'는 도기만 낱말이
  // 욕실 규모미정(186만)으로 열렸다 — 품목을 나열했으면 도기는 총칭일 뿐이다.
  if (/변기/.test(workText) && /세면대/.test(workText)) workText = workText.replace(/도기만/g, '');
  // '변기 세면대는 철거해놨어요 새걸로 설치만' — 과거 철거+새 설치는 교체다.
  // 과거 절단이 품목을 지워 변기만(71만)으로 열리던 과소.
  workText = workText
    .replace(/(변기|세면대)\s*(?:이랑|랑|와|과)?\s*(변기|세면대)(?:은|는)?\s*철거해놨어요\s*새걸로\s*설치만/g, '$1 $2 교체')
    .replace(/(변기|세면대)(?:은|는)?\s*철거해놨어요\s*새걸로\s*설치만/g, '$1 교체')
    // '천장에서 물이 떨어져요/새요'는 누수 점검인데 미분류 264·307만 게이트였다.
    .replace(/(천장|벽)(?:에서|에)?\s*물이\s*(?:떨어져요|떨어집니다|새요|샙니다|샘)/g, '$1 누수 점검')
    // 라운드771: '싱크대 아래 물이 새요'가 주방 전체 400만으로 열렸다 —
    // 증상형은 누수 점검·부분 수선으로 읽고 게이트로 닫는다.
    .replace(/(?:싱크대\s*(?:아래|밑|하부|안쪽)|싱크대|수전|배수구|하수구)(?:에서|에|쪽에서)?\s*물이\s*(?:새요|샙니다|새서|떨어져요|떨어집니다|고여요|고입니다)/g, '누수 점검');
  workText = workText
    // '변기 교체 말고 세면대만' — 부정된 변기가 살아남던 것
    .replace(/(변기|세면대|후드|싱크대|도배|장판|타일|욕실|주방)(?:\s*교체)?\s*말고/g, '$1 제외하고')
    // '욕실 리모델링 견적인데 변기만요' — 한정 품목이 전체를 이긴다
    .replace(/욕실\s*리모델링[^,.]{0,12}?(변기|세면대)만(?:요|교체해\s*주세요|해\s*주세요)?/g, '$1만 교체')
    // 타일 몇 장만 — 부분 타일 수선
    .replace(/타일[^,.]{0,14}?몇\s*장만/g, '타일 몇 개만')
    // 욕실 철거만 (시공은 다른 업체) / 욕실 1칸만 철거 어순
    .replace(/욕실\s*철거만\s*해\s*주세요[^,.]*/g, '욕실 철거만 1칸')
    .replace(/욕실\s*(\d+)\s*칸만\s*철거/g, '욕실 철거만 $1칸')
    // 도배 뜯고 새로 = 도배 새로 (철거 복합 아님)
    .replace(/도배\s*뜯고\s*새로/g, '도배 새로')
    // '주방이랑 욕실은 빼고요' 제외 어순
    .replace(/(?:주방|욕실|화장실)이랑\s*(주방|욕실|화장실)(?:은|는)\s*빼고(?:요)?/g, '$1은 빼고')
    // 싱크대 뜯고 새걸로 설치 = 싱크대 교체
    .replace(/싱크대\s*뜯고\s*새걸로/g, '싱크대 교체')
    // 라운드721: 욕실 철거가 이미 끝났고 타일·도기 시공만 남으면 욕실
    // 리모델링 시공 단계다 — 철거 완료 절단이 욕실을 복합(612만)으로 흩었다.
    .replace(/(욕실|화장실)\s*철거(?:는|은)?\s*(?:이미\s*)?(?:끝났어요|끝났습니다|끝났고|완료됐어요|완료했어요|해놨어요)[^,.]*?(?:시공만|시공해\s*주세요|시공해주세요)\s*(\d+\s*칸)?/g,
      (m, room, kans) => `${room} 리모델링 ${kans || '1칸'}`)
    // 욕실 철거하고 타일·도기 새로 = 욕실 리모델링
    .replace(/욕실\s*철거하고[^,.]{0,24}?새로[^,.]*/g, '욕실 리모델링')
    // 상판만 교체 + 싱크대 어순
    .replace(/상판만\s*교체(?:해\s*주세요)?\s*싱크대/g, '싱크대 상판만 교체')
    // 변기·세면대 개수 명시 한정 — 한 품목 누락 방지
    .replace(/변기\s*\d+\s*개\s*세면대\s*\d+\s*개만\s*교체/g, '변기랑 세면대 교체')
    // 타일 몇 장만 붙이기 = 타일 부분 보수
    .replace(/(?:욕실\s*)?타일[^,.]{0,14}?몇\s*개만[^,.]*/g, '타일 깨진 거 몇 개만 교체')
    // 싱크대 서랍만·상부장만 = 부분 수선 (주방 전체 아님)
    .replace(/싱크대\s*서랍만\s*교체/g, '싱크대 서랍 수선')
    .replace(/상부장만\s*(?:새로\s*)?설치/g, '상부장 수선')
    // 라운드851 전수33차: 상부장만/하부장만/싱크볼만 교체도 부분
    // 수선이다 — '상부장 교체' 42만인데 '상부장만 교체' 358만 게이트,
    // '하부장만 교체 3m' 341만 게이트, '싱크볼만 교체' 358만 게이트로
    // '만'이 붙으면 주방 전체로 열렸다.
    .replace(/(상부장|하부장|싱크볼)만\s*(?:새로\s*)?(?:교체|설치)(?:해\s*주세요|해주세요)?/g, '$1 수선')
    // 라운드861 전수34차: 부분 부속만 교체 — '세면대 수전만 교체'
    // 115만(수전만 51만), '중문 레일만 교체' 85만(중문 전체),
    // '문턱만 제거' 철거 178만 게이트로 부속 한정이 전체로 열렸다.
    .replace(/(?:세면대|싱크대|욕실)\s*수전만\s*(?:교체|설치)(?:해\s*주세요|해주세요)?/g, '수전 교체해주세요')
    .replace(/(중문|현관문|방문)\s*레일만\s*(?:교체|설치)(?:해\s*주세요|해주세요)?/g, '$1 레일 수선')
    .replace(/문턱만\s*(?:제거|철거|떼어내)(?:해\s*주세요|해주세요)?/g, '문턱 수선')
    // 라운드871 전수35차: 부속 한정 계속 — '중문 손잡이만/경첩만 교체'
    // 중문 전체 85만, '붙박이장 문짝만' 62만, '변기 물통만' 71만 게이트,
    // '세면대 팝업만' 64만 게이트로 부속이 전체로 열렸다.
    .replace(/(중문|현관문|방문|신발장|싱크대|붙박이장)\s*(?:손잡이|문짝|경첩)만\s*(?:교체|설치)(?:해\s*주세요|해주세요)?/g, '$1 부속 수선')
    .replace(/(?:변기\s*물통|세면대\s*팝업)만\s*(?:교체|설치)(?:해\s*주세요|해주세요)?/g, '부속 수선')
    // 거울 붙여주세요는 설치 요청이다 — '거울 3개 붙여주세요'가
    // 미분류 264만 게이트였다 (붙여만은 라운드851에서 정규화).
    .replace(/(거울)(\s*\d+\s*개)?\s*붙여(?:주세요|줘|주십시오)/g, '$1$2 설치해주세요')
    // 제외 어미 정규화 — '빼고요'·'평인데'가 제외 절단을 막았다
    .replace(/빼고요/g, '빼고')
    .replace(/(\d+\s*평)인데/g, '$1');
  const neg = stripNegatedScope(workText);
  workText = neg.text;
  // 분류 가드 (라운드33): 무도장 업종의 '도장'을 페인트 품목으로 읽지 않고,
  // '원복' 약어를 원상복구로 읽는다. 부정 절단 뒤라 '원복은 안 해요'는 되살아나지 않는다.
  workText = expandRestoreAbbrev(maskMartialHall(workText));
  workText = workText
    .replace(/(\d+)\s*(칸|개|평|짝)\s*중\s*(?:에\s*)?(\d+)\s*\2\s*만/g, '$3$2만')
    .replace(/(한|두|세|네|다섯|여섯)\s*(칸|개)\s*중\s*(?:에\s*)?(한|두|세|네)\s*\2\s*만/g, (m, a, u, b) => `${KOR_NUM[b]}${u}만`)
    // 라운드657: '욕실 2칸인데 한 칸만'이 2칸 전체(778만)로 열렸다.
    .replace(/(\d+|한|두|세|네|다섯|여섯)\s*(칸|개)\s*(?:인데|이지만|중에서|중에)\s*(?:그중\s*)?(\d+|한|두|세|네)\s*\2\s*만/g, (m, a, u, b) => `${KOR_NUM[b] || b}${u}만`)
    .replace(/(\d+(?:\.\d+)?)\s*cm/gi, (m, n) => (Number(n) >= 100 ? `${Math.round(Number(n)) / 100}m` : m))
    // 라운드293: '싱크대 3200mm'가 3200m로 읽혀 규모가 폭발했다. mm·센치도
    // cm와 같은 기준으로 m로 바꾼다 (타일 600mm처럼 작은 규격은 그대로 둔다).
    .replace(/(\d+(?:\.\d+)?)\s*mm/gi, (m, n) => (Number(n) >= 1000 ? `${Math.round(Number(n)) / 1000}m` : m))
    .replace(/(\d+(?:\.\d+)?)\s*(?:센티미터|센치|센티)/g, (m, n) => (Number(n) >= 100 ? `${Math.round(Number(n)) / 100}m` : m));
  // ── 문장 해석 + 의도·공종 결정 (구조화 엔진) ──────────────
  const spec = buildJobSpec(workText, { sheet, signals });
  const parsed = spec.parsed;
  const facts = spec.facts;
  const t = parsed.text;

  let trade = spec.trade;
  if (trade === 'unclassified' && signals.interiorDeclared) trade = 'custom';
  // "폐기물값은 따로 계산해주세요"는 폐기물 처리 의뢰가 아니다 — 폐기물 공종으로
  // 오분류해 차량 가격을 만들지 않고, 공종 미정+확인 질문으로 막는다 (라운드15).
  const wasteSeparateBilling = /폐기물(?:값|비용|비)?(?:은|는|을|를)?\s*따로\s*(?:계산|청구)/.test(text)
    && !/\d+(?:\.\d+)?\s*톤|수거해\s*주세요|치워\s*주세요|처리해\s*주세요/.test(text);
  // 철거 의뢰에 딸린 폐기물 표현(처리까지 포함·직접 하겠습니다·실어가지 마세요)이
  // 폐기물 공종으로 오분류되지 않게 한다 (라운드17 P1-2). '폐기물만 수거'는 폐기물 공종 유지.
  const wasteSubordinate = /철거|해체|원상복구|원복/.test(text)
    && /폐기물|쓰레기|잔재/.test(text)
    && !/(?:폐기물|쓰레기|집기)[^.]{0,14}만|수거만|치우기만/.test(text)
    && (/포함|직접|저희가|우리가|안\s*해도|실어가지|가져가지|수거\s*안|버리는\s*건|처리까지|따로\s*계산|업체\s*(?:부르지|호출하지)|쓰레기\s*봉투|봉투에\s*담아|트럭으로|실어\s*(?:갈게요|나를게요)|따로\s*할게요|가져갈게요/.test(text) || /\d+(?:\.\d+)?\s*평/.test(text));
  if (trade === 'waste' && (wasteSeparateBilling || wasteSubordinate)) {
    // 철거 맥락이면 철거 공종으로 되돌리고, 폐기물 따로 계산은 확인 질문으로 막는다
    trade = /철거|해체|원상복구|원복/.test(text) ? 'demolition' : 'unclassified';
  }

  // 집기만/가구만 반출 (라운드30 P2): 폐기물 수거가 아니라 철거의 집기만 범위다.
  // "집기만 빼고 철거"·"가구만 남겨주세요"·"가구만 반출하고 나머지는 철거"는 전체 맥락이라 제외.
  // '치워주세요'는 규모가 있을 때만 집기만 범위다 — 규모 없는 '집기만 치워주세요'는
  // 폐기물 양 확인 경로를 유지한다 (라운드16 회귀).
  const fixtureOnlyText = (/(?:집기|가구|비품)\s*만\s*(?:빼|치우|반출|수거|정리|내보내|옮기)/.test(text)
    || (/(?:집기|가구|비품)\s*만\s*치워/.test(text) && !!(facts.pyung || facts.sqm)))
    && !/(?:집기|가구|비품)\s*만\s*(?:빼고|남기|남겨|두고)/.test(text)
    && !/(?:나머지|그\s*외|이외)[^,.]{0,12}(?:철거|해체)/.test(text);
  if (fixtureOnlyText) trade = 'demolition';

  // 변기만·세면대만·변기+세면대만 단독 교체 (라운드37) — 부분 수선 일반
  // 모델(자재 5만)로 열리던 것을 욕실 단독 도기 모델로 올린다. 복합이면
  // 욕실 세부 범위로 남기고, 단독이면 욕실 공종으로 잡는다.
  // 라운드314: 샤워부스·욕조 단독 설치/교체도 같은 단독 모델로 연다
  // 라운드681: 일상 동사 정규화·부정 절단이 반영된 workText를 먼저 본다
  // ('변기 바꿔주세요'·'욕실 철거하고 새로'가 원문 도기 한정으로 떨어지던 것).
  // 라운드721: '타일만 새로 하고 변기 세면대는 재사용/그대로'는 타일만
  // 교체(248만)인데, 재사용 도기를 단독 교체(71만)로 읽어 반전됐다.
  // 어순이 반대('변기 세면대는 그대로 두고 타일만')여도 같다.
  const tileOnlyFixtureKeep = /타일\s*만/.test(text)
    && /(?:변기|세면대|세면기|도기)[^,.]{0,20}(?:재사용|그대로|유지|놔두|놔주|기존\s*(?:거|것)?\s*(?:사용|쓸)|새로\s*(?:갈았|바꿨|했)|갈았어요|바꿨어요|했어요)/.test(text); // 라운드751: 과거 도기 배경
  // 라운드871: 변기 물통만·세면대 팝업만은 부속 수선인데 원문 단독
  // 도기 탐지가 되살려 71·64만 게이트로 열렸다.
  const partOnlyFixture = /(?:변기\s*물통|세면대\s*팝업)만\s*(?:교체|설치)/.test(text);
  const singleFixture = tileOnlyFixtureKeep || partOnlyFixture ? null
    : singleFixtureOf(workText) || singleBathItemOf(workText)
    || (!/리모델링/.test(workText) ? singleFixtureOf(text) || singleBathItemOf(text) : null)
    || (trade === 'combined' ? singleFixtureOf(workText, { allowOtherScopes: true }) : null);
  // 라운드526: '드레스룸 변기'처럼 공간 접두 bare 도기는 복합으로 열려
  // 359만이 됐다 — 품목만 말한 문장은 단독 도기다.
  const bareFixtureText = /^\s*(?:[가-힣]{2,6}\s+)?(?:양변기|변기|세면대|세면기)\s*(?:\d+\s*개)?\s*$/.test(text);
  if (singleFixture && (['repair', 'plumbing', 'unclassified'].includes(trade) || bareFixtureText)) trade = 'bathroom';

  const hints = [];
  // 라운드731: 타입 표기는 평형으로 환산해 읽었음을 알린다 (59타입=24평형).
  {
    const typeM = text.match(/(\d+)\s*[A-Za-z]?\s*(타입|형)(?![가-힣])/);
    if (typeM && Number(typeM[1]) <= 300 && (typeM[2] === '타입' ? Number(typeM[1]) >= 30 : Number(typeM[1]) >= 40)) {
      hints.push(`${typeM[1]}타입을 ${Math.round(Number(typeM[1]) / 2.47)}평형으로 환산해 계산했습니다 — 전용면적 기준이면 평수를 고쳐 주세요.`);
    }
  }
  const extraWorks = [];
  const excludedWorks = [];
  const excludedScopes = Array.from(new Set(parsed.excluded.scopes || []));
  if (parsed.excluded.removal) excludedWorks.push('철거');
  if (excludedScopes.includes('window')) excludedWorks.push('창호');
  if (/바닥.{0,8}미장|미장.{0,8}필요|평평하지\s*않/.test(t)) extraWorks.push('바닥 미장');
  if (/난방/.test(t)) extraWorks.push('난방 보강');
  if (/타일/.test(t) && trade === 'plaster') extraWorks.push('타일');

  // ── 규모 ────────────────────────────────────────────────
  let sizeValue = spec.size.value === '' ? '' : spec.size.value;
  let sizeUnit = spec.size.unit || TRADES[trade]?.defaultUnit || '평';
  if (sizeValue === '' || sizeValue === 0) {
    sizeValue = '';
    // 길이·개소로 계산하는 공종은 평 기본값을 쓰지 않는다
    if (['carpentry', 'electric', 'plumbing', 'repair'].includes(trade)) {
      sizeUnit = TRADES[trade]?.defaultUnit || '모름';
    }
  }
  // 부분 철거에서 평수가 있으면 현장 넓이로 남긴다
  // 품목만 뜯는 요청('싱크대만 철거해서 버려주세요')은 구조화 파서가 놓칠 수 있어
  // 부분 철거 탐지를 한 번 더 본다 — 안 그러면 기본 15평 전체 철거로 확정 표시된다.
  // '부분철거/내부철거'라고 적고 품목을 나열했는데 시공 말이 없으면 복합 인테리어가 아니라
  // 부분철거다 (라운드17 extra2 L04 — 마루·확장 낱말에 복합으로 새던 경로)
  let forcedPartial = null;
  if (trade !== 'demolition' && /부분\s*철거|내부\s*철거/.test(maskedText)
    && !/시공|교체|설치|새로|깔아|붙여|리모델링|인테리어/.test(text)) {
    const det = detectPartial(workText);
    if (det.on && det.items.length >= 3) { trade = 'demolition'; forcedPartial = det; }
  }
  const detectedPartial = forcedPartial || (trade === 'demolition' && !spec.partial.length ? detectPartial(workText) : null);
  let partialItemsFound = fixtureOnlyText ? [] : forcedPartial?.on ? forcedPartial.items : spec.partial.length ? spec.partial : detectedPartial?.on ? detectedPartial.items : [];
  // 부분품목 부정 동시검사 (라운드18) — 분류된 품목에 부정 신호가 붙었으면 그 품목은
  // 철거 대상이 아니다. strip이 지우지 못한 활용형(떼어내지 등)이 여기서 걸린다.
  // 전부 부정되면 부분철거가 아니고(전체 철거+유지), 긍정·부정이 겹치면 확인 게이트로 닫는다.
  let partialNegatedIds = [];
  let partialConflictIds = [];
  if (trade === 'demolition' && partialItemsFound.length) {
    const negCheck = negatedPartialItems(text, partialItemsFound);
    partialNegatedIds = negCheck.negated;
    partialConflictIds = negCheck.conflict;
    if (partialNegatedIds.length) {
      partialItemsFound = partialItemsFound.filter((i) => !partialNegatedIds.includes(i.id));
      if (!partialItemsFound.length && facts.pyung) { sizeValue = facts.pyung; sizeUnit = '평'; }
    }
  }
  // 욕실·화장실은 장소 맥락 — 욕조·샤워부스 품목이 있으면 욕실 1칸으로 겹쳐 세지 않는다 (라운드18)
  if (partialItemsFound.some((i) => ['bathtub', 'showerbooth'].includes(i.id))) {
    partialItemsFound = partialItemsFound.filter((i) => !(i.id === 'bathroom' && i.qtyDefaulted));
  }
  let partial = trade === 'demolition' && partialItemsFound.length ? { on: true, items: partialItemsFound, access: facts.access, exterior: partialItemsFound.some((i) => PARTIAL_ITEMS[i.id]?.exterior) } : { on: false };
  // 규모 없는 전체 선언+품목 얹힘 (라운드34 P1-1) — '아파트 철거 붙박이장까지',
  // '철거 붙박이장까지'는 전체 철거에 품목을 얹은 문장인데, 평수가 없다는 이유로
  // 품목 부분가격(21~45만)으로 열렸다. '전체 철거 붙박이장까지'(규모 미정 차단)와
  // 같은 취급으로 맞춘다: 부분철거로 내리지 않고 규모 미정으로 게이트를 닫는다.
  // 품목이 철거 앞에 오는 부분 목록('간판 철거 붙박이장까지')은 건드리지 않는다.
  const wholeNoSize = trade === 'demolition' && wholeNoSizeAdditive(text);
  if (wholeNoSize && partial.on) {
    partial = { on: false };
    sizeValue = '';
    sizeUnit = '평';
    hints.push('전체 철거에 품목을 얹은 요청으로 읽었습니다 — 몇 평인지 확인해야 금액이 정해집니다. 지금 금액은 규모를 가정한 추정입니다.');
  }
  // 규모를 말하지 않은 문의에 기본 평수(15평·24평 등)를 확정처럼 붙이지 않는다.
  // 내부 계산은 추정 규모로 하되, 화면·제목·보낼 글에는 '규모 미정·추정'으로 드러낸다.
  // 폐기물 따로 계산 문구 때문에 공종을 되돌린 경우 규모도 평수로 되돌린다
  if ((wasteSeparateBilling || wasteSubordinate) && trade === 'demolition' && facts.pyung) {
    sizeValue = facts.pyung;
    sizeUnit = '평';
  }
  if (fixtureOnlyText && (facts.pyung || facts.sqm)) {
    sizeValue = facts.pyung || facts.sqm;
    sizeUnit = facts.pyung ? '평' : '㎡';
  }
  // 단독 도기는 개수가 규모다 — 칸수를 말했으면 그만큼, 안 말했으면 1개 함의
  // (현관문 1개 함의와 같은 방식: 막지 않되 개수를 알린다).
  if (singleFixture && trade === 'bathroom') {
    sizeValue = singleFixture.count;
    sizeUnit = '개소';
  }
  // 욕실+주방 복합 규모 앵커 (라운드35 과차단 ①) — 평수가 없어도 욕실 칸수나
  // 주방 길이를 말했으면 그게 이 복합의 규모다. 그동안 복합은 평수만 규모로
  // 봐서 "욕실 1칸 리모델링하고 주방 싱크대도 교체"가 규모 미정으로 막혔다.
  // 한쪽만 말한 경우 다른 쪽은 표준값(욕실 1칸·주방 3.2m)으로 계산하되
  // 가정임을 안내·확인 필요로 드러낸다. 욕실·주방 둘뿐인 복합에만 적용한다 —
  // 창호·타일처럼 면적 가정이 크게 벌어지는 공종이 섞이면 기존대로 막는다.
  let combinedAnchorDesc = '';
  let combinedAssumedNote = '';
  if (trade === 'combined' && !facts.fullInterior && !facts.pyung && !facts.sqm) {
    const scopes0 = Array.from(new Set(spec.subScopes || []));
    if (scopes0.length === 2 && scopes0.includes('bathroom') && scopes0.includes('kitchen')) {
      const norm = normalizeNumerals(workText);
      const kansM = norm.match(/(?:욕실|화장실)[^,.]{0,6}?(\d+)\s*칸/) || norm.match(/(\d+)\s*칸\s*(?:욕실|화장실)/);
      const metersM = norm.match(/(?:싱크대|주방|부엌)[^,.]{0,12}?(\d+(?:\.\d+)?)\s*(?:m|미터)(?![2²])/)
        || norm.match(/(\d+(?:\.\d+)?)\s*(?:m|미터)(?![2²])[^,.]{0,8}?(?:싱크대|주방|부엌)/);
      const kans = kansM ? Number(kansM[1]) : 0;
      const meters = metersM ? Number(metersM[1]) : 0;
      // 단독 공종 상식 상한(욕실 4칸·싱크대 10m)을 넘는 규모는 앵커로 열지 않는다
      if ((kans > 0 || meters > 0) && kans <= 4 && meters <= 10) {
        sizeValue = kans > 0 ? kans : meters;
        sizeUnit = kans > 0 ? '칸' : 'm';
        combinedAnchorDesc = `욕실 ${kans || 1}칸${kans ? '' : ' (가정)'} · 주방 ${meters || 3.2}m${meters ? '' : ' (가정)'}`;
        if (!kans || !meters) {
          combinedAssumedNote = !meters
            ? '주방 길이를 말하지 않아 싱크대 3.2m로 가정해 계산했습니다 — 실제 길이가 다르면 금액이 달라지니 보내기 전에 확인해 주세요.'
            : '욕실 칸수를 말하지 않아 1칸으로 가정해 계산했습니다 — 실제 칸수가 다르면 금액이 달라지니 보내기 전에 확인해 주세요.';
          hints.push(combinedAssumedNote);
        }
      }
    }
  }
  let sizeDefaulted = (wholeNoSize || !!spec.size.defaulted) && !combinedAnchorDesc && !fixtureOnlyText && !(singleFixture && trade === 'bathroom') && !((wasteSeparateBilling || wasteSubordinate) && trade === 'demolition' && facts.pyung);
  // 창호는 '몇 짝'으로 센다 — "창문 3짝 교체"를 규모 미정으로 막지 않는다 (라운드14 과차단)
  if (trade === 'window' && sizeDefaulted) {
    const pairM = normalizeNumerals(text).match(/(\d+)\s*(?:짝|틀)(?:만)?(?![가-힣])/); // '창문 2짝만'·'다섯짝'도 짝수 확정 (라운드15·35)
    if (pairM) { sizeValue = pairM[1]; sizeUnit = '짝'; sizeDefaulted = false; }
  }
  // 주방 길이를 말했는데 싱크대 낱말이 없어 규모 미정으로 막히던 것 (라운드39
  // P2 — "주방 전체 리모델링 3.2m"·"주방 리모델링 삼미터"). 주방·부엌에 붙은
  // 길이는 싱크대 길이로 읽는다. 상한(10m 초과)은 규모 상식 게이트가 막는다.
  if (trade === 'kitchen' && sizeDefaulted) {
    const normK = normalizeNumerals(text);
    const km = normK.match(/(?:주방|부엌)[^,.]{0,16}?(\d+(?:\.\d+)?)\s*(?:m|미터)(?![2²])/)
      || normK.match(/(\d+(?:\.\d+)?)\s*(?:m|미터)(?![2²])[^,.]{0,8}?(?:주방|부엌)/);
    if (km && Number(km[1]) > 0) { sizeValue = Number(km[1]); sizeUnit = 'm'; sizeDefaulted = false; }
  }
  // 수전만·샤워기만 단독 교체 (라운드39 P2) — 개수를 말하면 그 개수, 욕실
  // 칸수를 말하면 칸수, 둘 다 없으면 1개 함의로 연다(변기만과 같은 방식).
  // 변기·세면대·타일 공사가 섞이면 단독이 아니므로 기존 게이트에 맡긴다
  // ("수전만 바꾸고 변기도 바꿔주세요"가 수전 51만으로 열리던 과소는
  // scopeGuard가 확인 질문으로 막는다).
  let faucetImplied = false;
  if (trade === 'plumbing' && sizeDefaulted
    && /(?:수전|수도꼭지|샤워기|샤워\s*수전)/.test(text)
    && /교체|설치|갈아|바꾸|새로|새\s*걸로/.test(text)
    && !/변기|세면대|세면기|도기|타일|욕조|배관|보일러|누수/.test(text)) {
    const normF = normalizeNumerals(text);
    const qtyF = normF.match(/(?:수전|수도꼭지|샤워기)\s*(\d+)\s*개/);
    const kansF = normF.match(/(?:욕실|화장실)[^,.]{0,6}?(\d+)\s*칸/) || normF.match(/(\d+)\s*칸\s*(?:욕실|화장실)/);
    const nF = qtyF ? Number(qtyF[1]) : kansF ? Number(kansF[1]) : 1;
    if (nF >= 1 && nF <= 20) {
      sizeValue = nF; sizeUnit = '개소'; sizeDefaulted = false;
      faucetImplied = !qtyF && !kansF;
      if (faucetImplied) hints.push('수전 1개로 잡았습니다. 2개 이상이면 개수를 적어 주세요. (예: 수전 2개만 교체)');
    }
  }
  // 라운드312: '보일러 교체 24평'의 평수는 집 면적(보일러 용량 표기)이지
  // 배관 공사 면적이 아니다 — 평수로 스케일해 486만이 나가던 과대 차단.
  // 배관·누수 공사가 함께 말해지면 그쪽 규모 판단을 따른다.
  if (trade === 'plumbing' && /(?:보일러|온수기)/.test(text)
    && /교체|설치|갈아|바꾸|새로|새\s*걸로/.test(text)
    && !/배관|누수|하수|수도\s*(?:공사|교체)|난방\s*(?:공사|배관)/.test(text)) {
    const normB = normalizeNumerals(text);
    const qtyB = normB.match(/(?:보일러|온수기)\s*(?:교체|설치|갈아|바꾸)?\s*(\d+)\s*(?:대|개)/);
    const nB = qtyB ? Number(qtyB[1]) : 1;
    if (nB >= 1 && nB <= 20) {
      if (facts.pyung || facts.sqm) hints.push('평수는 집 면적(보일러 용량)으로 읽었습니다 — 보일러 대수로 계산합니다. 배관 공사까지면 따로 적어 주세요.');
      sizeValue = nB; sizeUnit = '개소'; sizeDefaulted = false;
    }
  }
  // 라운드317: 도배 부분 규모 — '방 1개 도배'·'거실 도배만'·'천장 도배만 24평'이
  // 집 전체 24평 기본값(105만)으로 열리던 과대. 부분 면적으로 추정하고 알린다.
  let roomScopeResolved = false;
  if (trade === 'wallpaper') {
    const normW = normalizeNumerals(workText); // 라운드881: '방 세 칸'→'방 세개' 정규화 반영 (원문이면 집 전체 215만)
    if (/천장\s*(?:도배\s*)?만|천장만\s*도배/.test(text) && (facts.pyung || facts.sqm)) {
      const py = facts.pyung || Math.round(facts.sqm / 3.3);
      sizeValue = Math.max(3, Math.round(py / 3)); sizeUnit = '평'; sizeDefaulted = false;
      hints.push(`천장만 도배로 읽어 집 전체의 약 1/3 면적(${sizeValue}평)으로 추정했습니다 — 실제 천장 면적이 다르면 평수를 고쳐 주세요.`);
    } else if (!facts.pyung && !facts.sqm) {
      // 라운드811 전수29차: 방 이름+수량 — '작은방 두 개만 도배'가 1개
      // 가격(77만), '침실 두 개만 도배'가 집 전체(105만)로 열렸다.
      // 라운드831 전수31차: 팬트리·알파룸·게스트룸 등 방 이름+수량도
      // 같은 방 규모다 ('팬트리 두 개만 도배' 집 전체 105만 무게이트).
      const namedRoomsM = normW.match(/(작은방|아이방|안방|큰방|침실|서재|공부방|놀이방|손님방|부모님방|드레스룸|팬트리|펜트리|알파룸|게스트룸|다용도실|세탁실|창고|다락|옥탑방)\s*(\d+)\s*개/);
      const roomsM = normW.match(/방\s*(\d+)\s*개/) || normW.match(/(\d+)\s*개\s*방/);
      if (namedRoomsM && Number(namedRoomsM[2]) >= 2 && Number(namedRoomsM[2]) <= 6 && !/거실/.test(workText)) {
        const per = /안방|큰방|침실/.test(namedRoomsM[1]) ? 5 : 4;
        sizeValue = Number(namedRoomsM[2]) * per; sizeUnit = '평'; sizeDefaulted = false; roomScopeResolved = true;
        hints.push(`${namedRoomsM[1]} ${namedRoomsM[2]}개만으로 읽어 방당 약 ${per}평(${sizeValue}평)으로 추정했습니다 — 거실까지면 전체 평수를 적어 주세요.`);
      } else if (roomsM && Number(roomsM[1]) >= 1 && Number(roomsM[1]) <= 6 && !/거실/.test(workText)) {
        sizeValue = Number(roomsM[1]) * 4; sizeUnit = '평'; sizeDefaulted = false; roomScopeResolved = true;
        hints.push(`방 ${roomsM[1]}개만으로 읽어 방당 약 4평(${sizeValue}평)으로 추정했습니다 — 거실까지면 전체 평수를 적어 주세요.`);
      } else if (/거실\s*(?:벽\s*)?(?:도배\s*)?만|거실만\s*도배|거실\s*벽\s*도배/.test(text)) {
        sizeValue = 8; sizeUnit = '평'; sizeDefaulted = false; roomScopeResolved = true;
        hints.push('거실만 도배로 읽어 약 8평으로 추정했습니다 — 실제 면적이 다르면 평수를 고쳐 주세요.');
      } else if (/(?:안방|큰방|침실)\s*(?:도배\s*)?만|(?:안방|큰방|침실)만\s*도배/.test(text)) {
        // 라운드801 전수28차: 큰방·침실은 안방 동의어인데 집 전체(105만)
        // 게이트로 열렸다 — 같은 방 규모로 모델링한다.
        sizeValue = 5; sizeUnit = '평'; sizeDefaulted = false; roomScopeResolved = true;
        hints.push('안방만 도배로 읽어 약 5평으로 추정했습니다 — 실제 면적이 다르면 평수를 고쳐 주세요.');
      } else if (/(?:작은방|아이방|서재|공부방|놀이방|손님방|부모님방|드레스룸|파우더룸|팬트리|펜트리|알파룸|게스트룸|다용도실|세탁실|창고|다락|옥탑방)\s*(?:(?:도배|장판)\s*)?만|(?:작은방|아이방|서재|공부방|놀이방|손님방|부모님방|드레스룸|파우더룸|팬트리|펜트리|알파룸|게스트룸|다용도실|세탁실|창고|다락|옥탑방)만\s*(?:도배|장판)|(?:옥탑방|보일러실|다락방)\s*(?:도배|장판)(?:\s*해\s*주세요|\s*해주세요|\s*$)/.test(text)) {
        // 라운드861 전수34차: 만 없는 방 한정 — '옥탑방 도배·보일러실
        // 도배'가 평수 없이 집 전체 105만 무게이트로 열렸다.
        // 라운드831 전수31차: 펜트리(팬트리 표기 변형)·알파룸·게스트룸·
        // 창고·다락·옥탑방 한정도 작은방 규모다 — 집 전체 105·114만
        // 게이트로 열리던 방 이름 부류를 넓힌다 (장판 한정 포함).
        sizeValue = 4; sizeUnit = '평'; sizeDefaulted = false; roomScopeResolved = true;
        hints.push('작은방만으로 읽어 약 4평으로 추정했습니다 — 실제 면적이 다르면 평수를 고쳐 주세요.');
      } else if (/(주방|부엌|현관|베란다|발코니|복도|계단실)\s*(?:도배|장판)?\s*만|(주방|부엌|현관|베란다|발코니|복도|계단실)만\s*(?:도배|장판)/.test(text)) {
        // 라운드811 전수29차: '주방만 도배'(105만 게이트)·'현관만 장판'
        // (114만 게이트)은 평수 없는 공간 한정인데 집 전체 규모로 열렸다.
        // '주방 도배'(약 4평 77만)와 같은 공간 규모로 읽는다. 평수가
        // 적힌 '주방만 도배 24평'은 이 블록 밖이라 게이트를 유지한다.
        // 라운드841 전수32차: 복도·계단실 한정도 같은 공간 규모다 —
        // '복도만 도배' 105만 게이트, '복도만 장판' 114만 게이트였다
        // ('복도 도배만'은 3평 74만으로 이미 읽혔다).
        const place = (text.match(/주방|부엌|현관|베란다|발코니|복도|계단실/) || ['주방'])[0];
        sizeValue = place === '현관' || place === '복도' ? 3 : 4; sizeUnit = '평'; sizeDefaulted = false; roomScopeResolved = true;
        hints.push(`${place}만으로 읽어 약 ${sizeValue}평으로 추정했습니다 — 실제 면적이 다르면 평수를 고쳐 주세요.`);
      }
    }
  }
  // 라운드318: 창호 부분 — '베란다 샷시 교체 24평'·'거실만 24평'이 집 전체
  // 창호(821만)로 열리던 과대. 해당 공간 창 짝수로 추정하고 알린다.
  if (trade === 'window' && (facts.pyung || facts.sqm) && !/전체|집\s*전부|모두|전부/.test(text)) {
    const partWin = /베란다|발코니/.test(text) ? ['베란다', 3]
      : /거실/.test(text) ? ['거실', 3]
      : /안방/.test(text) ? ['안방', 1]
      : /작은방|아이방/.test(text) ? ['작은방', 1] : null;
    if (partWin) {
      sizeValue = partWin[1]; sizeUnit = '짝'; sizeDefaulted = false;
      hints.push(`${partWin[0]} 창만으로 읽어 ${partWin[1]}짝으로 추정했습니다 — 집 전체 창호면 '전체'라고 적거나 짝수를 고쳐 주세요.`);
    }
  }
  // 라운드303: '단열 시공 방 1개'의 1을 1m로 확정하던 오독 차단.
  // 방 개수는 길이가 아니다 — m 표기가 따로 없으면 규모 미정으로 둔다.
  if (trade === 'carpentry' && sizeUnit === 'm' && sizeValue !== '' && /단열|이보드|결로/.test(text)
    && /방\s*\d+\s*개/.test(text) && !/\d+(?:\.\d+)?\s*(?:m|미터)/.test(text)) {
    sizeValue = '';
    hints.push('단열은 방 개수가 아니라 벽 길이(m)·면적으로 계산합니다 — 답사 때 벽 길이를 재서 적어 주세요.');
  }
  // 1개 함의 교체·설치 (라운드18 과차단) — 현관문·중문·신발장·방문은 집에 하나인 품목이라
  // 수량을 안 말해도 1개로 읽되, 규모확인 경고로 "2개 이상이면 개수를 적어 달라"고 알린다.
  // 다른 공사 범위가 섞였거나 평수가 있으면 적용하지 않는다(범위 게이트가 판단한다).
  let singletonImplied = '';
  // 수량을 말한 단일 품목 교체(신발장 2개 등)도 규모로 읽는다 — 규모확인 경로 (라운드18)
  if (['carpentry', 'repair'].includes(trade) && !facts.pyung && !facts.sqm) {
    const sq = normalizeNumerals(workText).match(/(?:현관문|중문|신발장|방문)\s*(?:교체|설치|달아|달기|제작|새로)?\s*(\d+)\s*(?:개|짝|틀)/); // 라운드304: '방문 교체 3개' 개수 소실 · 라운드751: '방문 두 개' 한글 수량
    if (sq && /(?:교체|설치|달아|달기|제작|새로)/.test(workText)
      && !/도배|장판|타일|싱크대|욕실|화장실|주방|필름|창호|샷시|몰딩|걸레받이|붙박이|선반|가벽|칸막이|페인트|도장|방수|전기|조명|배관|철거/.test(workText)) { // 라운드881: 배경 낱말(타일 학원)이 1개 함의를 막아 목공 1m 59만으로 열렸다
      sizeValue = Number(sq[1]);
      sizeUnit = '개소';
      sizeDefaulted = false;
    }
  }
  if (['carpentry', 'repair'].includes(trade) && !facts.pyung && !facts.sqm
    && !/\d+\s*(?:개|짝|틀|칸|평|㎡|m)/.test(text)
    && !/(?:한|두|세|네|다섯|여섯)\s*(?:개|짝|틀)/.test(text) // 라운드751: 한글 수량을 1개로 덮지 않는다
    && !/도배|장판|타일|싱크대|욕실|화장실|주방|필름|창호|샷시|몰딩|걸레받이|붙박이|선반|가벽|칸막이|페인트|도장|방수|전기|조명|배관|철거/.test(workText)) { // 라운드881: 배경 낱말(타일 학원)이 1개 함의를 막아 목공 1m 59만으로 열렸다
    // 라운드741: 부정·과거로 지운 품목은 세지 않는다 — '중문은 빼고 신발장만'
    // ·'현관문은 놔두고 중문만'이 두 품목으로 세어져 게이트로 막혔다.
    const singletons = [...new Set((workText.match(/현관문|중문|신발장|방문/g) || []))];
    if (singletons.length === 1 && /(?:교체|설치|달아|달기|제작|새로)/.test(workText)) { // 라운드751: 갈아주세요→교체 정규화 반영
      singletonImplied = singletons[0];
      sizeValue = 1;
      sizeUnit = '개소';
      sizeDefaulted = false;
    }
  }
  const areaDefaulted = sizeDefaulted && ['평', '㎡'].includes(sizeUnit);
  const unitDefaulted = sizeDefaulted && !areaDefaulted;
  const inquiryOnly = /평당|얼마|가격|비용|궁금|문의|상담|점검/.test(t) && !facts.pyung && !facts.sqm;
  // '-5평' 같은 음수 규모를 5평으로 바꿔 읽지 않는다 — 규모 미정으로 둔다
  const negativeSize = /-\s*\d+(?:\.\d+)?\s*(?:평|㎡|칸|톤)/.test(text);
  let sizeNeedsCheck = false;
  if (negativeSize && !partial.on) {
    sizeValue = '';
    sizeUnit = '모름';
    sizeNeedsCheck = true;
    hints.push('규모 숫자가 이상합니다(음수) — 몇 평인지 다시 확인하세요.');
  } else if (areaDefaulted && !partial.on) {
    sizeValue = '';
    sizeUnit = '모름';
    sizeNeedsCheck = true;
    // 라운드305: '담장 철거 10m'·'콘크리트 깨기 5루베'처럼 길이·부피로 말한
    // 규모를 버리지 않는다. 평으로 바꿀 수 없으니 숫자를 힌트에 남기고 확인을 받는다.
    const lenVol = text.match(/(\d+(?:\.\d+)?)\s*(루베|㎥|m3|미터|m)(?![a-zA-Z㎡])/);
    hints.push(lenVol
      ? `규모를 ${lenVol[1]}${lenVol[2] === 'm' ? 'm' : lenVol[2]}로 말씀하셨습니다 — 평으로 바로 바꿀 수 없어 지금 금액은 가정한 추정입니다. 답사 때 높이·두께와 폐기물 양을 확인해 규모를 다시 적어 주세요.`
      : '규모를 말하지 않은 문의입니다 — 몇 평인지, 어떤 공간인지 먼저 확인하세요. 지금 금액은 규모를 가정한 추정입니다.');
  } else if (partial.on && sizeDefaulted) {
    // 부분 철거는 품목이 곧 규모다 — 없는 평수를 제목·문서에 붙이지 않는다
    sizeValue = '';
    sizeUnit = '모름';
  } else if (unitDefaulted) {
    // 가정 규모(주방 3.2m·욕실 1칸·전기 1개소 등)를 확정 규모처럼 남기지 않는다 (라운드12).
    // 예전에는 가정값을 sizeValue에 그대로 둬서 calc.sizeUnknown이 꺼지고, 전 공종으로
    // 넓힌 손님 문자·견적서 게이트가 실접수 경로에서 주방·욕실을 못 막았다.
    // 면적형(areaDefaulted)과 똑같이 비워 규모 미정으로 두고, 내부 계산은 공종 기본값으로
    // 추정한다. 실제 규모를 입력하면 그때 게이트가 풀린다.
    const assumed = `${sizeValue}${sizeUnit}`;
    sizeValue = '';
    sizeUnit = '모름';
    sizeNeedsCheck = true;
    hints.push(`규모를 말하지 않아 ${assumed}로 가정해 계산했습니다 — 실제 규모를 확인하세요. 확인 전에는 손님 문자·견적서를 보낼 수 없습니다.`);
  }
  // 규모 상한 — '99999평' 같은 오타가 억 단위 견적이 되지 않게. 150평 넘으면 경고, 1000평 넘으면 규모 미정.
  const sizeNum = parseFloat(sizeValue) || 0;
  const pyungLike = sizeUnit === '평' ? sizeNum : sizeUnit === '㎡' ? sizeNum / 3.3 : 0;
  if (pyungLike > 1000) {
    sizeValue = '';
    sizeUnit = '모름';
    sizeNeedsCheck = true;
    hints.push('규모 숫자가 너무 큽니다 — 오타인지 확인하세요. 몇 평인지 다시 알려주세요.');
  } else if (pyungLike > 150) {
    sizeNeedsCheck = true;
    hints.push(`규모가 ${Math.round(pyungLike)}평으로 큽니다 — 오타가 아닌지 확인하세요.`);
  }
  if (inquiryOnly && (areaDefaulted || trade === 'unclassified')) {
    sizeNeedsCheck = true;
    hints.push('현장·규모가 정해지지 않은 가격 문의로 보입니다 — 확정 견적처럼 보내지 말고 규모부터 물어보세요.');
  }
  if (/누수|점검/.test(t) && ['unclassified', 'bathroom', 'repair'].includes(trade) && !facts.pyung) {
    sizeNeedsCheck = true;
    hints.push('점검만인지, 공사까지인지 확인하세요 — 확인 전에는 공사 견적으로 확정하지 마세요.');
  }
  if (partial.on && sizeValue && sizeUnit !== '평') {
    // 품목 단위가 섞였으면 숫자를 합치지 않는다
  }

  // ── 현장 조건 ───────────────────────────────────────────
  const floor = facts.floor || 0;
  const basement = !!facts.basement;
  const elevator = facts.elevator;

  const survey = {};
  if (/텍스|슬레이트/.test(contentT)) {
    hints.push('천장 텍스·슬레이트 — 석면 조사 대상인지 확인하세요.');
    survey.asbestosRisk = true;
  }
  // 라운드331: '석면 철거 24평'이 일반 철거가(243만)로 그대로 열렸다. 석면을
  // 명시한 현장은 조사·신고·전용 처리비가 붙어 일반 철거가와 다르다.
  if (/석면/.test(contentT)) {
    hints.push('석면이 명시된 현장 — 석면 조사·작업 신고와 전용 처리비가 필요합니다. 지금 금액은 일반 철거 기준이라 그대로 보내면 안 됩니다.');
    survey.asbestosRisk = true;
  }
  if (/누수|물이\s*샘|곰팡이|물\s*(?:이|가|좀)?\s*새/.test(contentT)) {
    hints.push('누수·곰팡이 — 방수 범위와 아래층 피해를 먼저 확인하세요.');
    // 라운드721: 곰팡이 제거만 단독은 누수 보수·방수비(30만)를 자동 포함하지
    // 않는다 — 원인이 누수인지 현장 확인 뒤에 넣는다(부분 수선 42만 유지).
    const moldOnly = /곰팡이\s*(?:제거|방제|청소)/.test(contentT)
      && !/누수|물이\s*샘|물\s*(?:이|가|좀)?\s*새|결로|도배|단열|방수/.test(contentT);
    // 라운드781: '변기에서 물이 새요 봐주세요' 같은 증상 점검만이면 누수
    // 보수·방수비를 자동 포함하지 않는다 — 원인 확인 게이트 뒤에 넣는다.
    const leakSymptomOnly = /누수|물이\s*샘|물\s*(?:이|가|좀)?\s*새/.test(contentT) && !/곰팡이/.test(contentT)
      && !/교체|설치|공사|시공|방수|도배|장판|타일|리모델링|인테리어|철거|뜯|해체|결로|단열/.test(contentT);
    if (!moldOnly && !leakSymptomOnly) survey.existingLeak = true;
  }
  if (elevator === 'no') hints.push('엘리베이터 없음 — 계단 운반비가 붙습니다.');
  if (elevator === 'yes') hints.push('엘리베이터 운반 가능 — 양중비를 낮출 수 있습니다.');

  // ── 요청서의 부속·조건 라벨 ───────────────────────────────
  // '폐기물 처리 여부: 네'는 공종이 아니라 철거에 딸린 선택지다 — 공종은 희망 서비스가 정하고,
  // 이 답은 견적에 폐기물을 넣을지(빼지)만 정한다.
  const attrs = spec.attributes || {};
  if (trade === 'demolition' && attrs.waste === 'included') {
    hints.push("요청서에 '폐기물 처리 여부: 네' — 철거와 함께 폐기물 반출·처리까지 넣었습니다.");
    survey.wasteIncluded = true;
    survey.wasteBasis = 'included';
    survey.wasteAutoFilled = true;
  }
  if (trade === 'demolition' && attrs.waste === 'excluded') {
    hints.push("요청서에 '폐기물 처리 여부: 아니요' — 폐기물 반출·처리 비용은 빼고 계산했습니다. 손님이 직접 처리하는지 확인하세요.");
    survey.wasteExcluded = true;
    survey.wasteBasis = 'excluded';
    survey.wasteAutoFilled = true;
  }
  if (attrs.accessText && /계단/.test(attrs.accessText) && !floor && !['waste', 'labor'].includes(trade)) {
    hints.push('현장 조건에 계단이 있습니다 — 2층 이상이면 인력 반출비가 붙습니다. 층수를 넣으면 금액이 맞아집니다.');
  }
  if (facts.urgent) hints.push('일정이 급함 — 인력·자재 수급부터 확인하세요.');
  // 입주·공실은 라벨이 아니라 값으로 판단한다
  const occupiedNow = signals.hasForm ? signals.occupied : facts.occupied;
  const vacantNow = signals.hasForm ? signals.vacant : facts.vacant;
  if (occupiedNow) {
    hints.push(
      signals.commercial
        ? '현재 입주·영업 중 — 손님이 쓰는 공간이라 보양·먼지막이와 공사 시간(영업 전·후)을 미리 협의하세요.'
        : '거주 중 시공 — 보양·먼지막이 비용이 붙습니다.'
    );
    survey.residential = true;
  }
  if (vacantNow) hints.push('공실 — 보양·먼지막이를 최소화할 수 있습니다.');
  if (signals.stuff && !occupiedNow) hints.push('공실인데 짐이 있음 — 짐 이동·보관 비용과 작업 공간을 먼저 확인하세요.');
  if (/보양|먼지막이|가림/.test(t)) survey.protectLevel = true;
  // 폐기물 자동 채움 제한 (라운드33 P1-4): 단어 언급만으로 포함 답 처리하지 않는다.
  // "폐기물 걱정 마세요"·"폐기물 얼마예요"는 결정이 아니다 — 요청·선언 형태
  // ("같이 치워주세요", "반출 포함")만 채우고, 채운 사실은 화면에 표시한다.
  // 폐기물 별도 구어 (라운드34 P2) — '폐기물은 따로요', '폐기물 처리는 건물
  // 쪽에서 합니다'는 별도 처리 선언인데 포함 가격으로 열렸다. '따로 계산'(비용
  // 분리 청구)은 처리 주체 선언이 아니라서 제외한다.
  if (trade === 'demolition' && !survey.wasteIncluded && !survey.wasteExcluded
    && !/폐기물(?:값|비용|비)?(?:은|는|을|를)?\s*따로\s*(?:계산|청구)/.test(text)
    && (/(?:폐기물|쓰레기|잔재)(?:은|는|을|를)?\s*따로(?:요|예요|이에요|입니다|로\s*(?:해요|합니다|할게요|처리|부탁))(?![가-힣])/.test(text)
      // 라운드656: '폐기물 포함 아니에요 별도입니다'·'폐기물비는 따로입니다'가
      // 포함 가격으로 열렸다.
      || /(?:폐기물|쓰레기|잔재)(?:\s*(?:처리|반출))?\s*포함\s*(?:아니|안\s*(?:됩니다|돼요|되요|해요))/.test(text)
      || /(?:폐기물|쓰레기|잔재)(?:값|비용|비)(?:은|는)?\s*(?:따로|별도)(?:요|예요|이에요|입니다)?(?![가-힣])/.test(text)
      || /(?:폐기물|쓰레기|잔재)(?:\s*(?:처리|반출|수거))?(?:은|는)?\s*(?:건물|관리실|관리사무소|임대인|집주인|건물주)(?:\s*쪽)?(?:에서|이|가)?\s*(?:처리|합니다|해요|맡|치워|가져)/.test(text))) {
    survey.wasteExcluded = true;
    survey.wasteBasis = 'excluded';
    survey.wasteAutoFilled = true;
    hints.push('손님 글에서 폐기물은 따로 처리하는 것으로 읽었습니다 — 폐기물 반출·처리 비용은 빼고 계산했습니다. 다르면 2단계 확인할 것에서 바꿔 주세요.');
  }
  if (!survey.wasteIncluded && !survey.wasteExcluded) {
    const wasteClauses = String(text || '').split(/[,.;\n]/).filter((cl) => /폐기물|쓰레기|잔재|마대|반출/.test(cl));
    const wasteRequested = wasteClauses.some((cl) =>
      !/걱정|얼마|가능한가요|가능한지|가능할까요|되나요|인가요|인지|어떻게|누가|궁금/.test(cl)
      && !/포함\s*(?:아니|안\s*(?:됩니다|돼요|되요))/.test(cl)
      && (/(?:폐기물|쓰레기|잔재|마대|반출)[^,.]{0,16}?(?:포함|까지\s*(?:맡|해|치워|처리|반출|부탁)|(?:같이|함께)\s*(?:치워|처리|반출|가져|실어)|(?:치워|처리|반출|가져가|실어가|맡아)\s*(?:주세요|줘|부탁|해요|합니다|드려|줄))/.test(cl)
        || /(?:반출|처리)\s*포함/.test(cl)));
    if (wasteRequested) {
      survey.wasteIncluded = true;
      survey.wasteBasis = 'included';
      survey.wasteAutoFilled = true;
      hints.push('손님 글에서 폐기물까지 맡는 것으로 읽었습니다 — 다르면 2단계 확인할 것에서 바꿔 주세요.');
    }
  }
  if (/혼합\s*폐기물|섞어|섞어서/.test(t)) survey.wasteMixed = true;
  // 주말 문의형 (라운드28 P2) — "주말에도 가능한가요"는 가능 여부 문의라
  // 할증을 붙이지 않는다. 주말 작업 확정·요청·주말만 가능은 그대로 할증이다.
  if (facts.weekend) {
    const weekendClauses = text.split(/[,.;\n]/).filter((cl) => /주말|토요일|일요일|공휴일/.test(cl));
    const weekendConfirmed = weekendClauses.some((cl) =>
      /주말에만|주말만|토요일에만|일요일에만/.test(cl)
      || /(?:주말|토요일|일요일|공휴일)[^,.]{0,14}?(?:작업|공사|철거|시공|진행|시작)(?:해\s*주세요|해주세요|부탁|확정|합니다|해요)?/.test(cl)
        && !/가능한가요|가능한지|가능할까요|되나요|되시는지|될까요|할\s*수\s*있나요|궁금/.test(cl)
      || /(?:주말|토요일|일요일|공휴일)(?:에|에도)?\s*(?:해\s*주세요|해주세요|부탁|와\s*주세요|오세요)/.test(cl));
    const weekendInquiry = weekendClauses.some((cl) =>
      /가능한가요|가능한지|가능할까요|되나요|되시는지|될까요|할\s*수\s*있나요|할\s*수\s*있는지|궁금|가능하세요|되세요|\?/.test(cl));
    const weekendBenign = weekendClauses.length > 0 && weekendClauses.every((cl) =>
      /이사|입주|계약|잔금|방문|상담|견적|사진|연락/.test(cl) && !/작업|공사|철거|시공|해\s*주세요|해주세요/.test(cl));
    if (!weekendBenign && (weekendConfirmed || !weekendInquiry)) survey.noWeekend = true;
    else hints.push('주말 작업 가능 여부를 묻는 문의로 읽어 주말 할증은 넣지 않았습니다. 주말로 확정되면 1단계에서 주말 작업을 켜 주세요.');
  }
  if (facts.night) survey.workTimeLimit = true;
  const noSiteCare = partial.on || !!singleFixture || ['waste', 'labor', 'groundwork'].includes(trade);
  if (!noSiteCare && /아파트|오피스텔|상가|사무실/.test(contentT)) {
    survey.protectLevel = true;
  }
  if (!noSiteCare && /아파트|오피스텔|관리사무소/.test(contentT)) survey.adminDeposit = true;
  if (singleItemHouseDesc) { survey.protectLevel = false; survey.adminDeposit = false; } // 라운드771: 단독 품목만+집 설명
  // 관리실 폐기물 백스톱 (라운드25) — 관리실/관리사무소가 폐기물 처리 주체로만
  // 언급된 문장은 공용부 현장이라는 뜻이 아니다. 그 언급만으로 보양·신고비가
  // 붙으면 폐기물 제외 가격(151만)이 161~172만으로 어긋난다. 아파트·상가 같은
  // 독립 맥락이나 명시적 신고 요청이 있으면 부대비용을 그대로 둔다.
  const wasteNegated = neg.negated.some((w) => /폐기물|폐자재|반출|잔재|쓰레기/.test(w));
  const mgmtWasteHandler = /(?:관리실|관리사무소|관리소)(?:에서|이|가)?\s*(?:처리|치워|가져|수거|반출|맡아|맡)/.test(text)
    || /(?:폐기물|쓰레기|잔재)[^,.]{0,20}?(?:관리실|관리사무소|관리소)/.test(text);
  // 독립 맥락은 제거된 절(가구 전언의 카페·학원 등)이 아니라 남은 본문으로 본다 (라운드26)
  const independentSiteContext = /아파트|오피스텔|상가|사무실|빌라|매장|식당|카페|학원|병원|빌딩/.test(workText);
  const explicitAdminRequest = /(?:관리사무소|관리실)\s*신고|신고(?:도|를)?\s*(?:해\s*주세요|해주세요|부탁)|공사\s*승인/.test(text);
  if (wasteNegated && mgmtWasteHandler && !independentSiteContext && !explicitAdminRequest) {
    survey.adminDeposit = false;
    if (!/보양|먼지막이|가림/.test(t)) survey.protectLevel = false;
  }
  if (vacantNow) survey.residential = false;
  if (elevator === 'yes') survey.materialLift = false;

  // 세부 공종 (복합)
  const subScopes = Array.from(new Set(trade === 'combined' ? spec.subScopes : []));
  if (trade === 'combined' && !subScopes.length && facts.fullInterior) {
    subScopes.push('demolition', 'wallpaper', 'floor', 'bathroom', 'kitchen', 'entrance', 'plaster');
  }
  // 뜯기만 하는 현장은 철거(·정지)만 포함으로 남긴다
  let finalScopes =
    ['demolition', 'waste', 'labor'].includes(trade) ? subScopes.filter((s) => ['demolition', 'groundwork'].includes(s)) : subScopes;
  // 욕실 타일만인데 타일·방수 공종이 따로 붙으면 같은 타일을 두 번 계산한다.
  // 주방 벽타일·면적을 따로 말한 경우에만 별도 타일 공종으로 남긴다.
  if (trade === 'combined' && finalScopes.includes('bathroom') && finalScopes.includes('tilewaterproof')
    && isTileOnlyText(text)
    && !/주방[^,.]{0,12}타일|벽타일|바닥타일|타일[^,.]{0,12}\d+\s*㎡/.test(text)) {
    finalScopes = finalScopes.filter((sc) => sc !== 'tilewaterproof');
  }

  // 복합 욕실 칸수 가정 표시 (라운드37) — 칸수를 안 말하면 1칸으로 계산하되
  // 가정임을 드러낸다 (라운드35 주방 길이 가정과 같은 방식).
  if (trade === 'combined' && finalScopes.includes('bathroom') && !singleFixture && !facts.fullInterior
    && !/(?:욕실|화장실)[^,.]{0,6}?(?:\d+|한|두|세|네)\s*칸|(?:\d+|한|두|세|네)\s*칸\s*(?:욕실|화장실)/.test(normalizeNumerals(text))) {
    hints.push('욕실 칸수를 말하지 않아 1칸으로 가정해 계산했습니다 — 실제 칸수가 다르면 금액이 달라지니 보내기 전에 확인해 주세요.');
  }
  if (excludedScopes.length) hints.push(`${excludedScopes.join(', ')} 제외 — 견적에서 빼고 손님에게 확인하세요.`);
  if (excludedWorks.length) hints.push(`${excludedWorks.join(', ')} 제외 — 견적에서 빼고 손님에게 확인하세요.`);
  if (extraWorks.includes('바닥 미장')) hints.push('바닥 미장 추가 — 미장·굳히기(양생) 일수를 공정에 넣으세요.');

  const budgetMatch =
    t.match(/예산\s*[:：]?\s*([\d,]+)\s*만\s*원?\s*(미만|이하|내외)?/) ||
    (sheetValue(sheet, 'budget') || '').match(/([\d,]+)\s*만\s*원?\s*(미만|이하|내외)?/);
  if (budgetMatch) hints.push(`손님 예산 ${budgetMatch[1]}만원${budgetMatch[2] || ''} — 이 안에서 범위를 잡으세요.`);
  if (/방\s*\d|욕실\s*\d|부엌|현관/.test(t)) hints.push('공간 구성이 적혀 있습니다 — 답사 때 방·욕실·주방 수를 확인하세요.');

  // ── 요청서 라벨(Tier 1)과 자유 서술(Tier 2) ─────────────────
  // 라벨이 공종을 정했고 본문만 보면 다른 공종이 나올 때, 왜 라벨을 따랐는지 한 줄로 남긴다.
  const bgWords = (parsed.background?.words || []).filter((w) => /철거|해체|인터리어|리모델링|타일|도배|장판|필름|목공/.test(w));
  if (spec.declared && spec.declared !== spec.narrativeTrade && trade === spec.declared) {
    hints.push(
      `요청서에 ${josa(`'${TRADES[spec.declared]?.label || spec.declared}'`, '으로/로')} 적혀 있어 그 기준으로 잡았습니다` +
        (bgWords.length ? ` — 본문의 '${bgWords[0]}' — 시점·조건 설명으로 봤습니다.` : '.')
    );
  } else if (bgWords.length) {
    // 라벨이 없거나 같아도, 본문의 배경 낱말을 빼고 계산했다는 사실은 알려 준다
    hints.push(`본문의 '${bgWords.join('·')}' — '전·예정·제외'처럼 배경을 말하는 자리라 공종에서 뺐습니다.`);
  }

  // ── 폐기물 양이 범위로 적힌 경우 ───────────────────────────
  const tonRange = facts.tonRange;
  if (trade === 'waste' && tonRange) {
    hints.push(
      `폐기물 양이 ${tonRange.min}톤~${tonRange.max}톤차로 적혀 있습니다 — 큰 차(${tonRange.max}톤) 기준으로 잡았고, ` +
        `현장 양 보고 ${WASTE_VEHICLES.map((v) => `${v.short} ${wasteQuoteMan(null, v.id)}만`).join(' · ')} 중에서 고르세요.`
    );
  }

  // ── 음식물·액체류 혼합 위험 ───────────────────────────────
  if (/음식물|식자재|음식\s*쓰레기|액체|폐유|튀김유|기름\s*때|조리/.test(`${contentT} ${t}`)) { // 라운드302: 곰팡이는 음식물 폐기물이 아니다
    hints.push('음식물·액체류는 일반 사업장 폐기물과 분리 필요 (미분리 시 수거 거부·추가 비용)');
    survey.foodLiquid = true;
  }

  // 가벽·칸막이(경량벽체) — 면적이 아니라 길이(m)와 칸 수로 견적한다
  const partitionInfo =
    spec.partition && (spec.partition.meters || spec.partition.rooms || signals.dims?.meters || signals.dims?.rooms)
      ? {
          meters: spec.partition.meters || signals.dims?.meters || 0,
          rooms: spec.partition.rooms || signals.dims?.rooms || 0,
          doors: spec.partition.doors || signals.dims?.doors || spec.partition.rooms || signals.dims?.rooms || 0,
          height: 2.4,
        }
      : null;
  if (partitionInfo) {
    hints.push(
      `가벽(경량벽체) ${partitionInfo.meters || '?'}m${partitionInfo.rooms ? ` · 룸·문 ${partitionInfo.rooms}개` : ''} — 석고 2겹·방음재 여부와 천장 고정(슬라브) 상태를 확인하세요.`
    );
    if (signals.commercial) hints.push('상업공간 — 영업 중 소음·먼지, 기존 전기·조명 위치를 먼저 확인하세요.');
  }
  if (sheet.repairs?.length) {
    hints.push(`사진 글자 보정: ${sheet.repairs.map((r) => `${r.label} ${r.notes.join(', ')}`).join(' / ')} — 원본과 한 번 맞춰 보세요.`);
  }

  // ── 지역 ───────────────────────────────────────────────
  let region = '';
  for (const r of REGIONS) {
    if (r !== '기타' && t.includes(r.toLowerCase())) {
      region = r;
      break;
    }
  }
  const locMatch = text.match(/(?:경북|경상북도)\s*([가-힣]+시)(?:\s*([가-힣0-9]+(?:동|읍|면)))?/);
  const location = locMatch ? `경북 ${locMatch[1]}${locMatch[2] ? ` ${locMatch[2]}` : ''}` : '';
  const phoneMatch = text.match(/(01[016789])[-.\s]?(\d{3,4})[-.\s]?(\d{4})/);

  // ── 타일·방수 모드 / 미장 ────────────────────────────────
  let tileMode = trade === 'tilewaterproof'
    ? (/방수\s*만/.test(t) && !/타일\s*(?:시공|교체)/.test(t) ? 'waterproof'
      : /타일\s*만/.test(t) && !/방수/.test(t) ? 'tile'
      : /방수/.test(t) && /타일/.test(t) ? 'both' : /방수|누수/.test(t) ? 'waterproof' : 'tile')
    : undefined;

  // ── 폐기물 차량 ─────────────────────────────────────────
  const livingWaste = trade === 'waste' && /생활\s*폐기물|가구|침대|소파|장롱|냉장고|세탁기|이사|살림|가전/.test(t);
  const storeCleanout = /집기|비품|폐업/.test(t) && /상가|매장|음식점|식당|카페|사무실|공장|가게|점포|상점|마트|편의점|학원/.test(t);
  let wasteVehicle = 'ton1';
  if (trade === 'waste') {
    if (facts.halfTruck) wasteVehicle = 'half';
    else if (Number(sizeValue) > 1.5) wasteVehicle = 'ton25';
    else if (Number(sizeValue) > 0.7) wasteVehicle = 'ton1';
    else if (sizeValue === '' || Number(sizeValue) === 0) wasteVehicle = storeCleanout ? 'ton25' : 'ton1';
    else wasteVehicle = 'half';
    if (facts.halfTruck) {
      sizeValue = '0.5';
      sizeUnit = '톤';
    }
    // 양을 안 말한 폐기물(unitDefaulted)은 가정 톤수를 규모로 다시 채우지 않는다 (라운드12).
    // 차량 선택(wasteVehicle)은 추정 계산용으로만 남고, 규모는 미정으로 게이트가 막는다.
    if ((!sizeValue || Number(sizeValue) === 0) && !unitDefaulted) {
      sizeValue = String({ half: 0.5, ton1: 1, ton25: 2.5 }[wasteVehicle] || 1);
      sizeUnit = '톤';
    }
  }
  const wasteVehicleLabel = { half: '반차(0.5톤)', ton1: '1톤 1차', ton25: '2.5톤' }[wasteVehicle] || '';

  // ── 라운드321~329 단독 품목·복합 소실·일상어 오독 차단 ──────
  // 공간명(주방·욕실)이 붙은 품목 하나가 그 공간 전체 공사로 열리거나,
  // 두 공종을 말했는데 한쪽이 소실되거나, 일상어(잡부·청소·가구 폐기)가
  // 미분류 기본값으로 열리던 실제 결함만 바로잡는다. 매칭은 부정 제거된
  // workText 기준이라 '후드 제외' 같은 문장은 건드리지 않는다.
  let forcedTitle = '';
  let forcedKnown = false;
  let forcedScopeQuestion = '';
  let forcedFull = false;
  // 라운드731: 단독 품목 합산 — 두 품목을 말했는데 한쪽만으로 열리던 과소를
  // 합의 추가줄(견적서에 품목 줄로 표시)로 얹는다. comboResolved는 합산으로
  // 범위가 확정된 문장이라 scopeGuard의 '수전만' 게이트를 다시 닫지 않는다.
  let forcedExtraLines = [];
  let comboResolved = false;
  {
    const wt = workText.toLowerCase();
    const py = facts.pyung || (facts.sqm ? Math.round(facts.sqm / 3.3) : 0);
    const qtyAfter = (itemRe) => {
      const m = normalizeNumerals(wt).match(new RegExp(`(?:${itemRe})\\s*(?:교체|설치|제작|시공|이전|청소|세척|갈아|바꾸|새로)?\\s*(\\d+)\\s*(?:개|대|짝|틀|곳)`)); // 라운드751: 한글 수량
      const n = m ? Number(m[1]) : 1;
      return n >= 1 && n <= 50 ? n : 1;
    };
    const otherWork = /도배|장판|마루|타일|방수|철거|해체|창호|샷시|리모델링|인테리어|올수리|몰딩|걸레받이|붙박이|가벽|칸막이|페인트|도장|단열|미장/;
    const force = (newTrade, value, unit, title, hint, check = false) => {
      trade = newTrade;
      sizeValue = value;
      sizeUnit = unit;
      forcedTitle = title;
      forcedKnown = value !== '';
      if (check) sizeNeedsCheck = true;
      if (partial.on) partial = { on: false };
      finalScopes = [];
      subScopes.splice(0, subScopes.length);
      if (hint) hints.push(hint);
    };
    const forceCombined = (scopes, title, hint, check = false) => {
      trade = 'combined';
      sizeValue = py;
      sizeUnit = '평';
      forcedTitle = title;
      forcedKnown = true;
      if (check) sizeNeedsCheck = true;
      if (partial.on) partial = { on: false };
      finalScopes = scopes.slice();
      subScopes.splice(0, subScopes.length, ...scopes);
      if (hint) hints.push(hint);
    };

    // 731 단독 품목·부분 규모 잔여 — 변기 부속만, 문 필름·도장 개수, 비데·
    // 보일러 철거만, 벽 하나, 천막·담장·컨테이너 철거, 벽 한쪽·방 하나·
    // 투룸 도배, 거실 확장, 베란다 도장 평수 과대. 기존 분기보다 먼저 읽는다.
    // 라운드771 전수25차: 증상형 요청이 전체 공사로 열리거나 미분류로
    // 떨어졌다 — '창문이 안 닫혀요 고쳐주세요' 창호 전체 274만 무게이트,
    // '후드에서 소리가 나요' 주방 358만, '바닥 삐걱·벽 금·천장 얼룩'
    // 미분류, '하수구 냄새' 51만 무게이트. 교체·공사를 말하지 않았으면
    // 부분 수선·점검 1곳으로 읽고 원인·범위 확인 게이트로 닫는다.
    // 라운드781 전수26차: 주어·증상을 쌍으로 열거하지 않고 부류로 읽는다 —
    // 문/창(안 닫힘·덜컹·손잡이 파손), 기기(안 켜짐·안 돌아감·소리·깜빡임),
    // 표면(울렁·들뜸·갈라짐·누렇게), 물(샘·고임·안 빠짐·수압). 품목명
    // (마루·타일)이 문장에 있다는 이유만으로 증상을 놓치지 않는다.
    const symptomOf = () => {
      if (/교체|설치|새로|시공|공사|리모델링|인테리어|올수리|철거|해체|단열|방수/.test(wt)) return null; /* 라운드791: 결로+단열 요청 과차단 방지 */
      if (/경첩\s*만/.test(wt)) return null; // 경첩만 고쳐달라는 범위 확정 요청 (라운드761 무게이트 유지)
      if (/(?:도배|장판|필름|페인트)[^,.]{0,12}해\s*주세요/.test(wt) && py) return null; // 라운드861: '장판 울퉁불퉁해요 도배 장판 24평 해주세요' 전체 공사를 증상으로 가로채지 않는다
      const qtyOf = (subject) => {
        const m = normalizeNumerals(wt).match(new RegExp(`${subject}\\s*(\\d+)\\s*(?:개|곳|짝|군데)`))
          || wt.match(new RegExp(`${subject}\\s*(한|두|세|네|다섯)\\s*(?:개|곳|짝|군데)`));
        const n = m ? (Number(m[1]) || { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5 }[m[1]] || 1) : 1;
        return n >= 1 && n <= 10 ? n : 1;
      };
      // 물·배수 증상 (주어 없는 '누수 점검만'은 문의 후보 기존 판정 유지)
      // 라운드791 전수27차: 배수 느림·막힘·물방울도 물 증상 부류다 —
      // '싱크대 배수가 느려요·변기가 막혔어요·욕실 천장 물방울'이 무게이트나
      // 욕실 전체(389만)로 열렸다.
      // 라운드811 전수29차: 온수·냉수 증상 — '온수가 안 나와요·차갑게
      // 나와요'가 미분류 기본값 264만 게이트로 열렸다. 급수 증상 부류다.
      // 라운드831 전수31차: 배수·하수 주어도 물 증상 부류다 —
      // '배수가 안 돼요·배수가 막혔어요' 51만 무게이트, '하수가 안
      // 빠져요' 미분류 264만 게이트로 열렸다.
      // 라운드841 전수32차: 뚝뚝도 똑똑과 같은 물방울 부류다 — '천장에서
      // 물이 뚝뚝 떨어져요'가 미분류 264만 게이트로 열렸다.
      // 라운드851 전수33차: 수도꼭지·보일러·에어컨 배관·변기 물통 주어와
      // 줄줄/콸콸 샘·물이 차오름·물이 약함도 물 증상이다 — 무게이트
      // 42~51만 확정 수선으로 열렸다.
      const water = wt.match(/(온수|냉수|변기\s*물통|변기|세면대|수도꼭지|수전|샤워기|싱크대|보일러|에어컨\s*배관|배관|욕실\s*바닥|욕실\s*천장|천장|하수구|배수구|배수|하수|베란다|발코니|욕실)(?:에서|에|아래|밑|쪽|이|가|은|는)?[^,.]{0,10}?(?:물이\s*(?:똑똑\s*|뚝뚝\s*|줄줄\s*|콸콸\s*)?(?:새|고여|떨어|차올라|약해|안\s*(?:빠져|내려))|물방울이?\s*떨어|물\s*(?:이|가)?\s*(?:새요|샙니다|고여요)|안\s*(?:빠져요|내려가요|나와요|나옵니다|돼요|됩니다)|차갑게(?:만)?\s*나|미지근(?:하게|해요)|배수가?\s*(?:느려|안\s*돼|막혔)|막혔어요|막혔습니다|역류(?:해요|합니다|해서)?|물이\s*계속\s*(?:흘러|나와|새)|수압이?\s*(?:약|낮)|냄새|악취)/);
      if (water) {
        const subject = water[1].replace(/\s+/g, ' ');
        return ['plumbing', `${subject} 점검`, `${subject} 물 증상`, qtyOf(subject.replace(' ', '\\s*'))];
      }
      // 라운드801 전수28차: 주어 없는 물 증상 — '수압이 약해요·물이 졸졸
      // 나와요·물이 안 나와요'가 미분류 기본값(264만) 게이트로 열렸다.
      if (/수압이?\s*(?:약|낮)|물이?\s*(?:졸졸|약하게|조금씩)\s*나|물이?\s*안\s*나(?:와요|옵니다|와)|물이?\s*차갑게(?:만)?\s*나|물이?\s*안\s*(?:빠져|내려가)/.test(wt)
        && !/도배|장판|타일|리모델링|인테리어|철거|교체|설치/.test(wt)) {
        return ['plumbing', '수압 점검', '수압·급수 증상', 1];
      }
      // 기기 작동 증상
      // 라운드791: 헐거움·불꽃·안 돼요·흔들림도 기기 증상이다 (콘센트 헐거움·
      // 스위치 불꽃·인터폰 안 돼요·후드 흔들림 358만 무게이트/과대).
      // 라운드811 전수29차: 가구 흔들림 — '싱크대가 흔들려요'가 주방 전체
      // 358만 무게이트, '신발장이 흔들려요' 무게이트 교체로 열렸다.
      // 라운드841 전수32차: 차단기·두꺼비집 내려감/떨어짐, 전기 자꾸
      // 나감, 난방·온돌 안 됨/안 들어옴도 기기 증상이다 — '차단기가 자꾸
      // 내려가요' 49만 무게이트, '전기가 자꾸 나가요·난방이 안 돼요'
      // 미분류 264만 게이트로 열렸다.
      // 라운드851 전수33차: 수도꼭지·수전 헐거움/흔들림, 보일러 에러코드,
      // 도어락 지문 안 됨, 인터폰 화면 까매짐, 전등 나감, 콘센트 탄 냄새,
      // 스위치 뜨거움, 후드 기름 뚝뚝도 기기 증상이다 — 무게이트 42~51만
      // 확정이나 주방 전체 358만 게이트로 열렸다.
      const device = wt.match(/(싱크대|신발장|붙박이장|수납장|후드|환풍기|에어컨|보일러|난방|온돌|차단기|두꺼비집|분전함|전기|조명|전등|스위치|콘센트|도어락|인터폰|수도꼭지|수전|변기|세면대)(?:에서|에|이|가|은|는)?\s*(?:안\s*(?:켜져|돌아가|눌려|열려|잠겨|작동|돼요|됩니다|나와요|들어와요|들어옵니다)|작동이\s*안|화면이\s*(?:안\s*나와|까매|까맣)|지문이?\s*안|에러\s*코드|소리가?\s*(?:나|커|심|크|안\s*들려)|안\s*들려요|소음이?\s*(?:나|심|커)|깜빡|고장|녹았|그을렸|탔어요|배터리[^,.]{0,8}닳|자꾸\s*꺼져|꺼져요|탄\s*냄새|냄새가\s*나|뜨거워|뜨겁|헐거워|헐겁|불꽃|흔들려|흔들립니다|기름이\s*(?:뚝뚝\s*|똑똑\s*)?떨어|나갔어요|나갔습니다|자꾸\s*(?:내려가|떨어져|나가)|내려가요|내려갑니다|떨어져요|나가(?:요|서))/); // 라운드801: 환풍기 소음 미분류 264만
      if (device) {
        const subject = device[1];
        const tradeOf = ['보일러', '난방', '온돌', '수도꼭지', '수전'].includes(subject) ? 'plumbing'
          : ['조명', '전등', '스위치', '콘센트', '차단기', '두꺼비집', '분전함', '전기'].includes(subject) ? 'electric' : 'repair';
        return [tradeOf, `${subject} 점검`, `${subject} 증상`, qtyOf(subject)];
      }
      // 문·창 증상 (부속 파손 포함)
      // 라운드791: 가구 문·서랍(싱크대 문 안 닫힘 358만 주방 전체)과
      // 바람 유입(창틀 바람 274만 창호 전체)·삐걱도 문·창 증상 부류다.
      // 라운드851 전수33차: 창틀·샷시 뒤틀림/휨도 문·창 증상이다 —
      // 창호 전체 274만 무게이트로 열렸다.
      const door = wt.match(/(창문|창틀|샷시|샤시|현관문|방문|중문|싱크대\s*문짝|싱크대\s*문|싱크대\s*서랍|붙박이장\s*문|신발장\s*문|수납장\s*문|문짝|창)(?:이|가|은|는|에서)?\s*(?:틈(?:으로|에서)?\s*)?(?:(?:\d+|한|두|세|네|다섯)\s*(?:개|짝)(?:이|가)?\s*)?(?:안\s*(?:닫혀|열려|잠겨)|덜컹|뻑뻑|흔들|처졌|떨어졌|뒤틀렸|뒤틀려|휘었|휘어|삐걱|바람이?\s*(?:들어와|새요|샙니다|들어옵니다)|손잡이(?:가|이)?\s*(?:부러졌|고장|빠졌)|고장)/)
        || wt.match(/(손잡이)(?:가|이)?\s*(?:부러졌|고장|빠졌|흔들려|흔들립니다|헐거워)/)
        // 라운드801 전수28차: 맨몸 '문이 덜컹/안 닫혀요'와 경첩 파손이
        // 미분류(264만)거나 무게이트 목공으로 열렸다 — 문 증상 부류다.
        || wt.match(/(?:^|\s)(문)(?:이|가)\s*(?:안\s*(?:닫혀|열려|잠겨)|덜컹|뻑뻑|흔들|처졌|삐걱|고장)/)
        || wt.match(/(경첩)(?:이|가)?\s*(?:빠졌|부러졌|고장|헐거워|떨어졌)/);
      if (door) {
        const subject = door[1].replace(/\s+/g, ' ');
        return ['repair', `${subject} 부분 수선`, `${subject} 증상`, qtyOf(subject.replace(' ', '\\s*'))];
      }
      // 라운드841 전수32차: 바닥이 차가워요는 난방 증상이다 — 미분류
      // 174만 게이트로 열렸다. 난방 점검 1곳으로 읽는다.
      if (/바닥(?:이|가)?\s*차가워/.test(wt)) {
        return ['plumbing', '난방 점검', '난방 증상', 1];
      }
      // 표면 증상
      // 라운드791: 도배지(도배 전체 105만)·거울/유리 깨짐(철거 111·178만)·
      // 결로도 표면 증상이다.
      // 라운드811 전수29차: 마감재 울음 — '도배가 울었어요' 105만·'장판이
      // 울었어요' 114만 전체 시공 무게이트였다. 울렁과 같은 표면 증상이다.
      // 라운드821 전수30차: 샤워기·수전 깨짐도 표면 증상이다 (철거 178만·무게이트 방지).
      // 라운드841 전수32차: 도배·벽지가 떴어요도 들뜸 부류다 — '도배가
      // 떴어요·도배지가 떴어요'가 도배 전체 105만 무게이트로 열렸다.
      // 라운드851 전수33차: 천장 축 처짐/내려앉음, 바닥 들썩임, 타일
      // 떨어짐도 표면 증상이다 — 미분류 264·174만 게이트나 타일 전체
      // 게이트로 열렸다.
      const surface = wt.match(/(마루|바닥|도배지|벽지|도배|장판|타일|천장|거울|유리|창문|방충망|베란다|벽|샤워기|수전)(?:이|가|은|는|에|에서)?\s*(?:헤드|손잡이)?(?:이|가)?\s*(?:소리가?\s*)?(?:한쪽(?:만)?(?:이|가)?\s*)?(?:축\s*)?(?:울퉁불퉁|울었|울어요|울고|울렁|들썩|들떴|들뜨|들떠|떴어요|떴습니다|떠서|처졌|처져|내려앉았|내려앉아|떨어졌|갈라졌|갈라져|금이|금\s*갔|크랙|누렇게|누런|얼룩|물자국|곰팡이|삐걱|꺼져|깨졌|찢어졌|젖었|벗겨졌|결로가?\s*(?:심해|생겼|심합니다))/);
      if (surface) {
        const subject = surface[1];
        return ['repair', `${subject} 부분 수선`, `${subject} 증상`, qtyOf(subject)];
      }
      return null;
    };
    const symptom = symptomOf();
    if (symptom) {
      for (let i = hints.length - 1; i >= 0; i -= 1) {
        if (/규모를 말하지 않아|3\.2m로 가정|1칸으로 가정/.test(hints[i])) hints.splice(i, 1);
      }
      force(symptom[0], symptom[3], '개소', `${symptom[1]} ${symptom[3]}곳`,
        `${symptom[2]}만 말씀하셔서 부분 수선·점검 ${symptom[3]}곳으로 읽었습니다 — 전체 교체·공사가 아닙니다.`, true);
      forcedScopeQuestion = `${symptom[2]}의 원인과 수선 범위를 먼저 확인해 주세요. 지금 금액은 부분 수선·점검 ${symptom[3]}곳 기준이라, 교체나 공사까지 필요하면 금액이 달라집니다. 확인 전에는 견적을 보낼 수 없습니다.`;
    } else if (/(?:양변기|변기)\s*(?:뚜껑|커버|시트|물탱크|부속)/.test(wt)
      && !/도배|장판|타일|리모델링|인테리어|올수리|철거/.test(wt)
      && !/(?:양변기|변기)\s*(?:교체|설치)/.test(wt.replace(/(?:양변기|변기)\s*(?:뚜껑|커버|시트|물탱크|부속)(?:\s*(?:만|교체|설치|갈아|바꾸))?/g, ' '))) {
      const part = (wt.match(/뚜껑|커버|시트|물탱크|부속/) || ['뚜껑'])[0];
      const n = qtyAfter('뚜껑|커버|시트|물탱크|부속');
      force('repair', n, '개소', `변기 ${part} 교체 ${n}개`,
        `변기 ${part}만 교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 변기 전체 교체가 아닙니다.`, true);
    } else if (/(?:필름|시트지|페인트|도장)/.test(wt) && /(?:현관문|중문|방문|문짝|문\s*\d+\s*(?:개|짝)|문\s*(?:필름|시트지|페인트|도장))/.test(wt)
      && !/외벽|담장|옥상|베란다|발코니|도배|장판|타일|철거|리모델링|인테리어|올수리|창호|샷시|싱크대\s*(?:교체|설치|전체)/.test(wt)
      && (/\d+\s*(?:개|짝|틀)/.test(normalizeNumerals(wt)) || !py)) {
      // 문 필름·도장은 짝수가 규모다 — '방문 필름 3개'가 1개값(45만)으로,
      // '필름 시공 문 3개'가 복합(335만)으로 열리던 것. 양면+문틀 3.6㎡/짝.
      const wtN = normalizeNumerals(wt);
      const countM = wtN.match(/(?:현관문|중문|방문|문짝|문)\s*(\d+)\s*(?:개|짝|틀)/)
        || wtN.match(/(?:필름|시트지|페인트|도장)\s*(?:시공)?\s*(\d+)\s*(?:개|짝|틀)/);
      const doorTypes = [...new Set(wt.match(/현관문|중문|방문|문짝/g) || [])];
      // 라운드741: '방문 필름 2개랑 현관문 필름'에서 현관문 1짝이 빠졌다 (42만)
      const doors = countM ? Math.min(50, Number(countM[1]) + Math.max(0, doorTypes.length - 1)) : Math.max(1, doorTypes.length);
      const kind = /필름|시트지/.test(wt) ? '필름' : /페인트/.test(wt) ? '페인트' : '도장';
      const label = doorTypes.length === 1 ? doorTypes[0] : '문';
      force('film', +(doors * 3.6).toFixed(1), '㎡', `${label} ${kind} ${doors}짝`,
        `문 ${doors}짝 ${kind}으로 읽어 양면+문틀 표면적(${+(doors * 3.6).toFixed(1)}㎡)으로 계산했습니다 — 문 크기가 다르면 면적을 고쳐 주세요.`, !countM);
    } else if (/(?:비데|수건걸이|휴지걸이|후드|변기|세면대|거울(?!장)|중문|현관문|방문|신발장|도어락|방충망|환풍기|수전|샤워기)\s*(?:만\s*)?(?:철거|제거|떼어|떼|빼|뜯어|벗겨)/.test(wt) // 라운드801: 중문 뜯어주세요가 설치 42만으로 반전
      && !/설치|교체|새로|도배|타일|리모델링|인테리어|같이|함께|포함해서/.test(wt)
      && !/\d+\s*평[^,.]{0,12}(?:철거|해체)/.test(wt)
      && !(/\d+\s*평/.test(wt) && /철거/.test(wt))) {
      // 라운드781: 품목 떼어/철거만을 품목집합으로 읽는다 — '후드·변기·거울
      // 떼어주세요'가 전체 철거(178·111만), '중문 떼어주세요'가 설치 제목으로
      // 열리던 반전 방지. 전체 철거에 얹힌 떼어(같이·평수 맥락)는 건드리지 않는다.
      const items = [...new Set(wt.match(/비데|수건걸이|휴지걸이|후드|변기|세면대|거울(?!장)|중문|현관문|방문|신발장|도어락|방충망|환풍기|수전|샤워기/g) || [])];
      const qtyM = normalizeNumerals(wt).match(/(?:철거|제거|떼어|떼)\s*(\d+)\s*(?:개|짝|대|곳)/)
        || normalizeNumerals(wt).match(new RegExp(`(?:${items.join('|')})\\s*(\\d+)\\s*(?:개|짝|대|곳)`));
      const count = Math.max(1, items.length, qtyM ? Math.min(10, Number(qtyM[1])) : 1);
      force('repair', count, '개소', `${items.join('·')} 철거`,
        `${items.join('·')}만 철거하는 현장으로 읽어 품목 수 기준으로 계산합니다 — 전체 철거가 아닙니다. 반출과 배관·전기 마감까지 포함인지 확인해 주세요.`, true);
    } else if (/(?:보일러|온수기)\s*(?:만\s*)?(?:철거|제거|떼어)/.test(wt)
      && !/설치|교체|새로|도배|타일|리모델링|인테리어|배관\s*(?:공사|교체)/.test(wt)) {
      const item = /온수기/.test(wt) && !/보일러/.test(wt) ? '온수기' : '보일러';
      force('plumbing', 1, '개소', `${item} 철거`,
        `${item}만 철거·반출하는 현장으로 읽어 1개소 기준으로 계산합니다 — 새 기기 설치까지면 금액이 달라집니다.`, true);
    } else if (/(?<!가)벽\s*(?:하나|1개|한개|두개|2개|두\s*개)\s*(?:만\s*)?(?:철거|제거|뜯어|없애)/.test(wt)
      && !/내력벽|구조벽|전체|원상복구|인테리어|리모델링|도배|타일/.test(wt)) {
      const n = /두개|2개|두\s*개/.test(wt) ? 2 : 1;
      const meters = 3 * n;
      force('demolition', meters, 'm', `벽 ${n}개 철거`,
        `벽 ${n}개만 철거하는 현장으로 읽어 길이를 약 ${meters}m로 추정했습니다 — 내력벽이면 철거할 수 없으니 구조를 먼저 확인해 주세요. 실제 길이가 다르면 고쳐 주세요.`, true);
      partial = { on: true, items: [{ id: 'partition', qty: meters, unit: 'm', qtyDefaulted: true }], access: facts.access, exterior: false };
    } else if (/(?:천막|담장|컨테이너)\s*(?:\d+\s*(?:개|대|m|미터|평))?\s*(?:철거|해체|제거)/.test(wt)
      && !/전체\s*철거|원상복구|인테리어|리모델링|도배|타일|욕실|주방/.test(wt)) {
      // 규모를 안 말하면 기본 철거값(178만)이 확정처럼 열리던 것 — 구조·규모
      // 확인 게이트로 닫는다. 말한 규모는 힌트에 남긴다.
      const item = (wt.match(/천막|담장|컨테이너/) || ['구조물'])[0];
      const scaleM = wt.match(/(\d+(?:\.\d+)?)\s*(개|대|m|미터|평)/);
      force('demolition', '', '모름', `${item} 철거`,
        scaleM
          ? `${item} 철거 규모를 ${scaleM[1]}${scaleM[2]}로 말씀하셨습니다 — 높이·재질·폐기물 양을 확인해야 금액이 정해집니다. 지금 금액은 가정한 추정입니다.`
          : `${item} 철거 규모를 말하지 않아 지금 금액은 가정한 추정입니다 — 길이·개수·높이를 확인해 주세요.`, true);
      forcedScopeQuestion = `${item} 철거로 읽었습니다. 규모(길이·개수·높이)와 재질·폐기물 반출 범위를 확인해 주세요. 지금 금액은 규모를 가정한 추정이라 확인 전에는 견적을 보낼 수 없습니다.`;
    } else if (/(?:벽지|벽면|벽)\s*한\s*(?:쪽|면)|한쪽\s*벽|한면만/.test(wt)
      && /도배|벽지/.test(wt)
      && !/전체|집\s*전부|장판|마루|타일|철거|인테리어|리모델링|올수리/.test(wt)) {
      force('repair', 1, '개소', '벽 한쪽 도배',
        '벽 한쪽만 도배하는 현장으로 읽어 1개소 기준으로 계산합니다 — 방·집 전체 도배면 금액이 달라지니 범위를 확인해 주세요.', true);
      forcedScopeQuestion = '벽 한쪽만 도배하는 것으로 읽었습니다. 한쪽 벽만인지, 방 전체인지 확인해 주세요. 지금 금액은 한쪽 벽 기준입니다. 확인 전에는 견적을 보낼 수 없습니다.';
    } else if (trade === 'wallpaper' && !py && /(?:투룸|쓰리룸|포룸)/.test(wt)
      && !/욕실|화장실|주방|싱크대|창호|샷시|타일|철거|인테리어|리모델링/.test(wt)) {
      const room = /포룸/.test(wt) ? ['포룸', 30] : /쓰리룸/.test(wt) ? ['쓰리룸', 24] : ['투룸', 18];
      const kinds = /도배|벽지/.test(wt) && /장판|마루/.test(wt) ? '도배·장판' : /장판/.test(wt) ? '장판' : '도배';
      force('wallpaper', room[1], '평', `${room[0]} ${kinds}`,
        `${room[0]}으로 읽어 약 ${room[1]}평으로 추정했습니다 — 실제 평수가 다르면 평수를 고쳐 주세요.`, true);
    } else if (trade === 'wallpaper' && !py && /방\s*(?:하나|1개|한개)\s*만?\s*(?:도배|장판|벽지)/.test(wt)
      && !/거실|욕실|주방|타일|철거|인테리어|리모델링/.test(wt)) {
      const kinds = /도배|벽지/.test(wt) && /장판/.test(wt) ? '도배·장판' : /장판/.test(wt) ? '장판' : '도배';
      force('wallpaper', 4, '평', `방 하나 ${kinds}`,
        '방 하나만으로 읽어 약 4평으로 추정했습니다 — 거실까지면 전체 평수를 적어 주세요.', true);
      comboResolved = true;
    } else if (/(?:베란다|발코니)\s*확장\s*(?:철거|제거|원상복구|복구)/.test(wt)
      && !/도배|장판|타일|욕실|주방|인테리어|리모델링/.test(wt)) {
      // 확장 시공이 아니라 확장한 것을 뜯어 원상복구하는 일 — 확장 시공
      // 최소값(61만)으로 반전되던 것.
      force('demolition', py || '', py ? '평' : '모름', py ? `${py}평 베란다 확장 철거` : '베란다 확장 철거',
        '베란다 확장 부분을 철거·원상복구하는 현장으로 읽었습니다 — 창호·단열·바닥 복구 범위에 따라 금액이 달라지니 확인해 주세요. 지금 금액은 철거 기준입니다.', true);
      forcedScopeQuestion = '베란다 확장 철거·원상복구로 읽었습니다. 창호 재설치·단열·바닥 복구까지 포함인지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.';
    } else if (/거실\s*확장/.test(wt)
      && !/도배|장판|타일|욕실|주방|인테리어|리모델링|올수리|창호|샷시|철거/.test(wt)) {
      const extPy = py ? Math.max(2, Math.round(py / 8)) : '';
      force('carpentry', extPy, extPy ? '평' : '모름', py ? `${py}평 거실 확장` : '거실 확장',
        `거실 확장으로 읽어 확장 면적을 약 ${extPy || '몇'}평으로 추정했습니다 — 단열·창호·바닥 난방 포함 여부에 따라 금액이 크게 달라지니 범위를 확인해 주세요. 지금 금액은 최소 추정입니다.`, true);
      forcedScopeQuestion = '거실 확장으로 읽었습니다. 단열·창호·바닥 난방까지 포함인지 확인해 주세요. 지금 금액은 최소 추정이라 확인 전에는 견적을 보낼 수 없습니다.';
    } else if (/(?:베란다|발코니)\s*(?:페인트|도장)/.test(wt)
      && !/확장|타일|도배|장판|철거|인테리어|리모델링/.test(wt)) {
      // 집 평수 전체를 베란다 면적으로 계산해 372만으로 열리던 과대.
      force('film', 10, '㎡', '베란다 페인트 약 10㎡',
        py ? `베란다 페인트로 읽어 면적 약 10㎡로 추정했습니다(${py}평은 집 전체 면적으로 봤습니다) — 실제 면적이 다르면 고쳐 주세요.`
          : '베란다 페인트로 읽어 면적 약 10㎡로 추정했습니다 — 실제 면적이 다르면 고쳐 주세요.', true);
    }
    // 721 경첩·곰팡이·잡초·주방 타일만 단독 — 공간명·'제거' 낱말이 전체
    // 공사·철거로 튀던 과대/오분류. '경첩 교체 6개'(목공 개수)는 건드리지 않는다.
    // 라운드751: 손잡이만·배수구만은 부속 교체인데 문·세면대 전체로 열렸다.
    else if (/(?:방문|현관문|중문|신발장|싱크대)?\s*손잡이\s*(?:만\s*)?(?:교체|설치|수리)/.test(wt)
      && !/도배|장판|타일|철거|리모델링|인테리어|(?:방문|현관문|중문)\s*(?:교체|설치)/.test(wt.replace(/손잡이\s*(?:만\s*)?(?:교체|설치|수리)/, ''))) {
      const n = qtyAfter('손잡이');
      force('repair', n, '개소', `손잡이 교체 ${n}개`,
        '손잡이만 교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 문짝 교체까지면 금액이 달라지니 확인해 주세요.', true);
    } else if (/(?:세면대|싱크대)?\s*배수구\s*(?:만\s*)?(?:교체|설치|수리)/.test(wt)
      && !/도배|장판|타일|철거|리모델링|인테리어|(?:세면대|싱크대)\s*(?:교체|설치)/.test(wt.replace(/배수구\s*(?:만\s*)?(?:교체|설치|수리)/, ''))) {
      const n = qtyAfter('배수구');
      force('repair', n, '개소', `배수구 교체 ${n}개`,
        '배수구만 교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 배관 공사까지면 금액이 달라지니 확인해 주세요.', true);
    }
    // 라운드761: '싱크대 경첩이 삐걱거려요 갈아주세요' 복합 650만·'방문 처졌어요
    // 경첩만 고쳐주세요' 게이트 — 경첩 상태 서술·고쳐 동사도 경첩 수리다.
    else if (/(?:싱크대\s*)?경첩\s*(?:수리|조정|고쳐)|경첩만\s*(?:교체|수리|고쳐)|싱크대\s*경첩\s*(?:만\s*)?(?:교체|수리)|경첩(?:이|가)?\s*(?:삐걱|헐거|처졌|망가졌|부러졌)/.test(wt)
      && !/도배|장판|타일|철거|해체|리모델링|인테리어|싱크대\s*(?:교체|설치|전체)|주방\s*(?:공사|리모델링|전체)/.test(wt)) {
      const n = Math.min(50, Number((wt.match(/경첩[^,.]{0,8}?(\d+)\s*개/) || [])[1]) || 1);
      force('repair', n, '개소', `${/싱크대/.test(wt) ? '싱크대 ' : ''}경첩 수리 ${n}개`,
        '경첩 수리만으로 읽어 개수 기준으로 계산합니다 — 문짝 교체까지면 금액이 달라지니 확인해 주세요.', true);
    } else if (/곰팡이\s*(?:제거|방제|청소)|곰팡이(?:가|이)?\s*(?:폈|피었|생겼)/.test(wt) // 라운드761: '욕실 한쪽 곰팡이 폈어요 닦아주세요' 435만
      && !/도배|장판|단열|결로|타일|철거|해체|리모델링|인테리어|방수\s*(?:공사|시공)/.test(wt)) {
      // 규모(몇 곳·면적)를 안 말하면 1개소로 확정하지 않는다 (라운드13 규모미정 유지)
      force('repair', '', '모름', '곰팡이 제거',
        '곰팡이 제거만으로 읽어 부분 수선으로 계산합니다 — 범위를 말하지 않아 지금 금액은 1곳 가정입니다. 누수·결로 원인이 있으면 도배·단열까지 필요할 수 있어 현장에서 원인과 범위를 확인해 주세요.', true);
      // 라운드761: 욕실 곰팡이는 가격 엔진이 원문의 욕실을 읽어 가산한다
      // (42만→71만) — 범위 확인 없이 보내지 않게 게이트로 닫는다.
      if (/욕실|화장실/.test(wt)) {
        forcedScopeQuestion = '욕실 곰팡이 제거만 하는 것으로 읽었습니다. 곰팡이 제거만인지, 타일·도배까지인지 확인해 주세요. 지금 금액은 부분 수선 기준입니다. 확인 전에는 견적을 보낼 수 없습니다.';
      }
    } else if (/잡초\s*(?:제거|뽑|정리|작업)/.test(wt)
      && !/철거|해체|도배|타일|인테리어|리모델링/.test(wt)) {
      force('unclassified', '', '모름', '잡초 제거',
        '잡초 제거는 철거 공종이 아닙니다 — 마당 면적과 폐기물(풀·흙) 반출 여부를 확인한 뒤 금액을 정해 주세요.', true);
      forcedScopeQuestion = '잡초 제거로 읽었습니다. 철거 견적이 아니라 마당 정리 작업이라, 면적과 풀·흙 반출 여부를 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.';
    } else if (/(?:주방|부엌)\s*(?:벽\s*)?타일\s*만|타일\s*만[^,.]{0,12}(?:주방|부엌)/.test(wt)
      && !/싱크대\s*(?:교체|설치|전체)|주방\s*(?:공사|리모델링|전체)|도배|장판|철거|욕실|화장실/.test(wt)) {
      tileMode = 'tile';
      force('tilewaterproof', 6, '㎡', '주방 타일 시공',
        '주방 타일만 교체로 읽어 벽면 약 6㎡로 추정했습니다 — 실제 면적이 다르면 ㎡를 고쳐 주세요. 싱크대 교체까지면 금액이 크게 달라집니다.', true);
    } else if (/(?:욕실|화장실)\s*(바닥|벽)\s*만/.test(wt)
      && !/변기|세면대|리모델링|올수리|도배|장판|철거|주방|싱크대/.test(wt)) {
      // 라운드781: '욕실 바닥만·벽만 해주세요'가 욕실 전체(389만)로 열렸다 —
      // 부위 부분공사 금액으로 읽고 타일·방수·도기 범위는 게이트로 확인한다.
      const part = (wt.match(/(?:욕실|화장실)\s*(바닥|벽)\s*만/) || [])[1] || '바닥';
      tileMode = part === '바닥' ? 'both' : 'tile';
      const area = part === '바닥' ? 4 : 10;
      force('tilewaterproof', area, '㎡', `욕실 ${part} 부분 공사`,
        `욕실 ${part}만 부분 공사로 읽어 약 ${area}㎡로 추정했습니다 — 욕실 전체 공사가 아닙니다. 실제 면적이 다르면 ㎡를 고쳐 주세요.`, true);
      forcedScopeQuestion = `욕실 ${part}만 하는 것으로 읽었습니다. 타일만인지, 방수·도기 교체까지인지 확인해 주세요. 지금 금액은 ${part} 부분 공사 기준입니다. 확인 전에는 견적을 보낼 수 없습니다.`;
    }
    // 341 수납장 공간명 과대 — '욕실 수납장 교체'가 욕실·주방 복합(721만),
    // '주방 수납장 교체'가 주방 전체(358만), 거울장·수건장·안전바·개수대가
    // 욕실 전체·미분류로 열리던 과대. 공간명은 장소일 뿐 공사 범위가 아니다.
    else if (/(?:욕실|화장실|주방|부엌)\s*(?:수납장|거울장|수건장|안전바)\s*(?:교체|설치|갈아|바꾸|새로)/.test(wt)
      || /(?:수납장|거울장|수건장|안전바|개수대)\s*(?:교체|갈아|바꾸|새로)/.test(wt) || /안전바\s*(?:설치|달아)/.test(wt)
      && !/싱크대\s*(?:교체|설치|전체|통째)|주방\s*(?:공사|리모델링|전체)|욕실\s*(?:공사|리모델링|올수리)|변기|세면대|타일|도배|철거|올수리|리모델링/.test(wt)) {
      const item = (wt.match(/수납장|거울장|수건장|안전바|개수대/) || ['수납장'])[0];
      const n = qtyAfter('수납장|거울장|수건장|안전바|개수대');
      force('repair', n, '개소', `${item} 교체 ${n}개`,
        `${item}만 교체·설치하는 현장으로 읽었습니다 — 욕실·주방 전체 공사가 아니라고 보고 개수 기준으로 계산합니다. 크기·자재에 따라 금액이 달라지니 확인해 주세요.`, true);
    }
    // 342 도배지 철거 복합 과대 — '도배지 철거 24평'이 도배 시공까지 얹은
    // 복합(370만)으로 열렸다. 장판·마루 철거와 같은 부분철거 품목으로 연다.
    else if (/(?:도배지|벽지)\s*만?\s*(?:철거|제거|뜯어|떼어|벗겨|걷어)/.test(wt) // 라운드801: 벽지 벗겨/걷어가 도배 시공으로 반전
      && !/도배|인테리어|리모델링|장판|타일|욕실|주방|싱크대/.test(wt.replace(/(?:도배지|벽지)\s*(?:철거|제거|뜯어|떼어|벗겨|걷어)/, ''))) {
      force('demolition', py || '', py ? '평' : '모름', py ? `${py}평 도배지 철거` : '도배지 철거',
        py ? '도배지 철거만으로 읽어 평수 기준으로 계산합니다 — 새 도배까지면 금액이 달라지니 확인해 주세요.'
          : '도배지 철거만으로 읽었습니다 — 몇 평인지 넣으면 금액이 맞아집니다.', true);
      partial = { on: true, items: [{ id: 'wallpaper', qty: py || 15, unit: '평', ...(py ? {} : { qtyDefaulted: true }) }], access: facts.access, exterior: false };
    }
    // 342 타일 철거 단독 — '타일 철거 욕실'이 욕실 공사(117만)로 열리던 과대.
    else if (/(?<!데코)타일\s*(?:철거|제거|뜯어)/.test(wt)
      && !/타일\s*(?:시공|교체|새로)|욕실\s*(?:공사|리모델링|올수리)|도기|변기|세면대|도배|인테리어|리모델링/.test(wt.replace(/타일\s*(?:철거|제거|뜯어)/, ''))) {
      const sq = Number((wt.match(/(\d+(?:\.\d+)?)\s*(?:평|㎡|m2)/) || [])[1]) || 0;
      const qty = sq ? Math.max(1, Math.round(sq)) : 3;
      force('demolition', qty, '평', `타일 철거 ${qty}평`,
        sq ? '타일 철거만으로 읽어 면적 기준으로 계산합니다 — 새 타일 시공까지면 금액이 달라지니 확인해 주세요.'
          : '타일 철거만으로 읽어 욕실 한 칸 면적(약 3평)으로 추정했습니다 — 실제 면적이 다르면 고쳐 주세요.', true);
      partial = { on: true, items: [{ id: 'tile', qty, unit: '평', ...(sq ? {} : { qtyDefaulted: true }) }], access: facts.access, exterior: false };
    }
    // 342 샷시 철거 평수 과소 — '샷시 철거 24평'이 1짝(20만)으로 열려 집 전체
    // 창호 철거 금액이 빠지던 과소. 평수에서 짝수를 추정해 확인 필요로 연다.
    else if (trade === 'demolition' && py >= 10 && /(?:샷시|샤시|창호)\s*(?:철거|제거|뜯어)/.test(wt)
      && !/창호\s*(?:교체|설치|시공)|샷시\s*(?:교체|설치|시공)|도배|장판|타일|욕실|주방|싱크대|인테리어|리모델링/.test(wt)) {
      const pairs = Math.max(3, Math.round(py / 4));
      force('demolition', py, '평', `${py}평 샷시 철거`,
        `집 전체 샷시 철거로 읽어 약 ${pairs}짝으로 추정했습니다 — 실제 짝수가 다르면 금액이 달라지니 확인해 주세요.`, true);
      partial = { on: true, items: [{ id: 'window', qty: pairs, unit: '짝', qtyDefaulted: true }], access: facts.access, exterior: false };
    }
    // 라운드741 일상어 단독 — '수건걸이가 떨어졌어요 다시 달아주세요'가
    // 미분류 264만 게이트, '거울 2개 교체'가 미분류 264만으로 열렸다.
    // 라운드761: '수건걸이/거울이 흔들려요 다시 달아주세요' 미분류 264만 게이트
    else if (/(?:수건걸이|휴지걸이|거울)(?:이|가)?\s*(?:떨어졌|빠졌|부러졌|흔들려|흔들립니다)|(?:수건걸이|휴지걸이)(?:만)?\s*(?:다시\s*)?(?:달아|설치|교체)/.test(wt)
      && !/도배|장판|타일|철거|리모델링|인테리어|욕실\s*(?:공사|전체|올수리)/.test(wt)) {
      const item = (wt.match(/수건걸이|휴지걸이|거울/) || ['수건걸이'])[0];
      force('repair', 1, '개소', `${item} 재부착 1개`,
        `${item}만 다시 다는 현장으로 읽어 1개소 기준으로 계산합니다 — 벽 보강까지면 금액이 달라지니 확인해 주세요.`, true);
    } else if (/거울\s*\d+\s*개\s*(?:교체|설치|달아)/.test(normalizeNumerals(wt))
      && !/도배|장판|타일|철거|리모델링|인테리어|욕실\s*(?:공사|전체|올수리)|수납장|거울장/.test(wt)) {
      const n = Math.min(20, Number((normalizeNumerals(wt).match(/거울\s*(\d+)\s*개/) || [])[1]) || 1);
      force('repair', n, '개소', `거울 교체 ${n}개`,
        `거울 ${n}개 교체로 읽어 개수 기준으로 계산합니다 — 크기·자재에 따라 금액이 달라지니 확인해 주세요.`, true);
    }
    // 343 부분 보수 과대 — 타일 깨진 곳·벽지 부분·마루 보수가 공간/집 전체
    // 공사(313만·105만·351만)로 열리던 과대. 부분 보수는 수선 개소로 연다.
    // 라운드741: '벽지가 들떴어요 붙여주세요'(105만 무게이트)·'장판이
    // 찢어졌어요 한쪽만'(114만)·'마루가 들떴어요 부분만'(351만)도 부분 보수다.
    // 라운드761: 어순 변형 '장판 한쪽이 들떴어요'(114만)·'도배 한쪽만 젖었어요'
    // (105만)·'마루 한 장만 깨졌어요'(70만)·'실리콘 갈라졌어요 욕실'(389만)·
    // '줄눈 깨졌어요'·'페인트 한쪽 벗겨졌어요'(42만 무게이트)도 부분 보수다.
    else if (/(?:타일[^,.]{0,10}(?:부분|깨진|깨졌|떨어졌|금이|보수)|(?:부분|깨진)[^,.]{0,8}타일|벽지\s*부분|도배\s*부분\s*보수|마루\s*(?:부분\s*)?(?:보수|교체)|장판\s*부분\s*(?:보수|교체)|창문\s*(?:수리|보수)|창\s*(?:수리|보수)|(?:벽지|도배|장판|마루)(?:이|가)?\s*(?:한쪽만|한쪽|부분만|일부만)?\s*(?:들떴|찢어졌|벌어졌|일어났|떨어졌)|(?:벽지|도배|장판|마루|페인트)\s*(?:한쪽|부분|일부)(?:만)?(?:이|가)?\s*(?:들떴|찢어졌|젖었|깨졌|벗겨졌|갈라졌)|(?:마루|장판|타일)\s*한\s*장만\s*(?:깨졌|들떴|갈아)|실리콘(?:이|가)?\s*(?:갈라졌|떨어졌|벗겨졌)|줄눈(?:이|가)?\s*(?:깨졌|갈라졌|떨어졌))/.test(wt)
      && !/올수리|리모델링|인테리어|전체|도배\s*장판|욕실\s*공사|주방\s*공사/.test(wt)
      && !(/장판/.test(wt) && /마루/.test(wt) && py)) { // 354 장판·마루 동시+평수는 바닥 전체 교체
      const item = /실리콘/.test(wt) ? '실리콘 부분 보수' : /줄눈/.test(wt) ? '줄눈 부분 보수'
        : /페인트/.test(wt) ? '페인트 부분 보수'
        : /타일/.test(wt) ? '타일 부분 보수' : /벽지|도배/.test(wt) ? '벽지 부분 보수'
        : /마루/.test(wt) ? '마루 부분 보수' : /장판/.test(wt) ? '장판 부분 보수' : '창문 수리';
      force('repair', 1, '개소', item,
        `${item}만으로 읽어 1개소 기준으로 계산합니다 — 보수 범위가 넓으면 개소수를 고쳐 주세요. 전체 교체까지면 금액이 크게 달라집니다.`, true);
      forcedScopeQuestion = `${item}만 하는 것으로 읽었습니다. 부분 보수만인지, 전체 교체까지인지 확인해 주세요. 지금 금액은 부분 보수 기준입니다. 확인 전에는 견적을 보낼 수 없습니다.`;
    }
    // 344 창호 제외 전체 강등 — '창호 제외 인테리어 24평'이 전체 인테리어
    // (2,835만)가 아닌 맞춤 기본값(681만)으로 열리던 과소(P0). 제외는 창호뿐이다.
    else if (py && /(?:창호|샷시|샤시)[^,.]{0,6}(?:제외|빼고|없이)/.test(text)
      && /(?:인테리어|리모델링|올수리)/.test(wt) && !/욕실\s*제외|주방\s*제외|도배\s*제외/.test(text)) {
      forcedFull = true;
      forceCombined(['demolition', 'wallpaper', 'floor', 'bathroom', 'kitchen', 'entrance', 'plaster'],
        `${py}평 전체 인테리어`,
        '창호만 빼고 전체 인테리어로 읽었습니다 — 상가·사무실이면 포함 범위(욕실·주방 등)가 다를 수 있어 보내기 전에 확인해 주세요.', true);
    }
    // 344 에어컨 철거 후 재설치 소실 — 철거만(21만)으로 열려 재설치 금액이 빠지던 과소.
    else if (/에어컨[^,.]{0,10}(?:철거|떼어|분리)[^,.]{0,10}(?:재설치|다시\s*설치|재시공)/.test(wt)
      && !/도배|장판|타일|욕실|주방|인테리어|리모델링/.test(wt)) {
      const n = qtyAfter('에어컨');
      force('repair', n, '개소', `에어컨 철거 후 재설치 ${n}대`,
        '에어컨 철거 후 재설치로 읽어 대수 기준으로 계산합니다 — 배관 연장·냉매 충전이 필요하면 금액이 달라집니다.', true);
    }
    // 326 철거 후 인테리어 — 철거만으로 열려 인테리어 금액이 통째로 빠지던 과소(P0)
    else if (trade === 'demolition' && py
      && /철거\s*(?:후|하고|다음|뒤)[^,.]{0,10}(?:인테리어|리모델링|올수리)/.test(wt)
      && !/도배|장판|타일|욕실|주방|싱크대|창호/.test(wt.replace(/철거\s*(?:후|하고|다음|뒤)[^,.]{0,10}(?:인테리어|리모델링|올수리)/, ''))) {
      forcedFull = true;
      forceCombined(['demolition', 'wallpaper', 'floor', 'bathroom', 'kitchen', 'entrance', 'plaster'],
        `${py}평 전체 인테리어`,
        '철거 후 인테리어까지 맡는 현장으로 읽어 전체 인테리어 범위로 계산했습니다 — 상가·사무실이면 포함 범위(욕실·주방 등)가 다를 수 있어 보내기 전에 확인해 주세요.', true);
    }
    // 325 복합 소실 — 두 공종을 말했는데 한쪽만으로 열리던 과소(P0)
    else if (py && trade === 'bathroom' && /주방|부엌|싱크대/.test(wt) && !/싱크대\s*철거|주방\s*철거/.test(wt)) {
      forceCombined(['bathroom', 'kitchen'], `${py}평 욕실·주방`,
        '욕실과 주방을 함께 하는 현장으로 읽었습니다 — 주방 길이를 말하지 않아 싱크대 3.2m 가정입니다. 실제 길이가 다르면 금액이 달라지니 확인해 주세요.', true);
    } else if (py && trade === 'kitchen' && /욕실|화장실/.test(wt) && !/욕실\s*철거|화장실\s*철거/.test(wt)) {
      forceCombined(['bathroom', 'kitchen'], `${py}평 욕실·주방`,
        '주방과 욕실을 함께 하는 현장으로 읽었습니다 — 욕실 칸수를 말하지 않아 1칸 가정입니다. 실제 칸수가 다르면 금액이 달라지니 확인해 주세요.', true);
    } else if (py && trade === 'wallpaper' && /창호|샷시|샤시/.test(wt)) {
      const scopes = ['wallpaper'];
      if (/장판|마루|바닥/.test(wt)) scopes.push('floor');
      scopes.push('window');
      forceCombined(scopes, `${py}평 ${scopes.includes('floor') ? '도배·장판·창호' : '도배·창호'}`,
        '창호까지 함께 하는 현장으로 읽어 창호 금액을 넣었습니다 — 창 짝수·등급에 따라 금액이 달라지니 확인해 주세요.', true);
    }
    // 338 가전 청소 — '에어컨 청소 2대'가 철거(178만), '세탁기 청소'가 청소
    // 인원 2명 확정(52만)으로 열리던 오분류. 가전 청소는 단독 수선으로 연다.
    else if (/(?:에어컨|세탁기|건조기|냉장고|보일러|환풍기|후드)\s*(?:청소|세척)/.test(wt)
      && !/철거|도배|장판|타일|욕실\s*(?:공사|리모델링)|주방\s*(?:공사|리모델링)|인테리어|이사\s*청소|입주\s*청소|준공\s*청소/.test(wt)) {
      const item = (wt.match(/에어컨|세탁기|건조기|냉장고|보일러|환풍기|후드/) || ['가전'])[0];
      const n = qtyAfter('에어컨|세탁기|건조기|냉장고|보일러|환풍기|후드');
      force('repair', n, '개소', `${item} 청소 ${n}대`,
        `${item} 청소만으로 읽어 대수 기준으로 계산합니다 — 분해 세척인지 필터 청소인지에 따라 금액이 달라지니 확인해 주세요.`, true);
    }
    // 323 청소 — 미분류 기본값(24평 355만)으로 열리던 과대. 청소 인원으로 환산한다.
    else if (['unclassified', 'custom'].includes(trade)
      && /(?:이사|입주|준공|상가|사무실|매장)?\s*청소/.test(wt)
      && !otherWork.test(wt) && !/욕실|주방|싱크대|정화조|하수구|배관/.test(wt)) {
      const people = py ? Math.max(1, Math.ceil(py / 15)) : 2;
      const kind = /준공/.test(wt) ? '준공 청소' : /입주/.test(wt) ? '입주 청소' : /이사/.test(wt) ? '이사 청소' : '청소';
      force('labor', people, '명', py ? `${py}평 ${kind}` : kind,
        py
          ? `${kind}로 읽어 청소 인원 ${people}명(15평당 1명 추정)으로 계산했습니다 — 오염도·짐 양에 따라 인원이 달라지니 확인해 주세요.`
          : `${kind}로 읽어 청소 인원 2명으로 가정했습니다 — 평수를 넣으면 인원이 맞아집니다.`, true);
    }
    // 321 단독 품목 공간명 과대 — 주방 수전·욕실 환풍기·필름 방문·LED·에어컨 이전
    else if (/수전|수도꼭지/.test(wt) && /교체|설치|갈아|바꾸/.test(wt)
      && !/싱크대\s*(?:교체|설치|전체)|주방\s*(?:공사|리모델링)|욕실\s*(?:공사|리모델링)|변기|세면대|타일|배관|보일러|누수/.test(wt)
      && trade !== 'plumbing') {
      const n = qtyAfter('수전|수도꼭지');
      force('plumbing', n, '개소', `수전 교체 ${n}개`, '수전만 교체하는 현장으로 읽었습니다 — 싱크대·욕실 전체 공사가 아니라고 보고 개수 기준으로 계산합니다.');
    } else if (/환풍기/.test(wt) && /교체|설치|갈아|바꾸/.test(wt) && !otherWork.test(wt) && !/변기|세면대|싱크대/.test(wt)) {
      const n = qtyAfter('환풍기');
      force('electric', n, '개소', `환풍기 교체 ${n}개`, '환풍기만 교체하는 현장으로 읽었습니다 — 욕실 전체 공사가 아니라고 보고 개수 기준으로 계산합니다.');
    } else if (/필름|시트지/.test(wt) && /(?:방문|현관문|중문|문짝)/.test(wt) && !/도배|장판|타일|싱크대\s*교체|욕실|화장실|올수리|리모델링|창호|샷시|철거/.test(wt) && trade === 'combined') {
      const doors = qtyAfter('방문|현관문|중문|문짝');
      force('film', +(doors * 3.6).toFixed(1), '㎡', `문 필름 ${doors}짝`,
        `문 ${doors}짝 필름으로 읽어 양면+문틀 표면적(${+(doors * 3.6).toFixed(1)}㎡)으로 계산했습니다 — 문 크기가 다르면 면적을 고쳐 주세요.`, true);
    } else if (/(?:led|엘이디)\s*(?:등|조명)?\s*(?:교체|설치|갈아|바꾸)/i.test(wt) && !otherWork.test(wt)) {
      const n = qtyAfter('led\\s*(?:등|조명)?|엘이디\\s*(?:등|조명)?');
      force('electric', n, '개소', `LED등 교체 ${n}개`, 'LED등만 교체하는 현장으로 읽어 개수 기준으로 계산합니다.');
    } else if (/(?:에어컨|실외기)\s*(?:이전|옮기|옮겨|이동)/.test(wt) && !/철거|해체/.test(wt)) {
      const n = qtyAfter('에어컨|실외기');
      force('repair', n, '개소', `에어컨 이전 ${n}대`, '에어컨 이전 설치로 읽었습니다 — 철거가 아니라고 보고 대수 기준으로 계산합니다. 배관 연장·냉매 충전이 필요하면 금액이 달라집니다.', true);
    }
    // 322 주방 단독 품목 — 후드 하나가 주방 전체(358만), 가스레인지·인덕션은 미분류(264만)
    else if (/(?:후드|가스레인지|인덕션|쿡탑|식기세척기)/.test(wt)
      && /교체|설치|갈아|바꾸|새로/.test(wt)
      // 라운드671: '싱크대 3m 후드 포함 교체'·'싱크대랑 후드 교체'가 후드만
      // 42만으로 열렸다 — 싱크대 언급+교체면 주방 공사다.
      && !/싱크대|주방\s*(?:공사|리모델링|전체)|상판|상부장|하부장|타일|도배|철거/.test(wt)) {
      const item = /후드/.test(wt) ? '후드' : /가스레인지/.test(wt) ? '가스레인지' : /인덕션/.test(wt) ? '인덕션' : /쿡탑/.test(wt) ? '쿡탑' : '식기세척기';
      const n = qtyAfter('후드|가스레인지|인덕션|쿡탑|식기세척기');
      force('repair', n, '개소', `${item} 교체 ${n}개`,
        `${item}만 교체·설치하는 현장으로 읽었습니다 — 주방 전체 공사가 아니라고 보고 개수 기준으로 계산합니다. 자재 등급(저가형·직접 구매)에 따라 금액이 달라지니 확인해 주세요.`, true);
    }
    // 327 창호 부속 과대 — 커튼·블라인드·유리가 창호 전체(274만)로 열리던 것
    else if (/(?:커튼|커텐|블라인드|롤스크린|창유리|유리\s*교체)/.test(wt)
      && /교체|설치|달아|갈아|바꾸|새로/.test(wt)
      && !/창호|샷시|샤시|창문\s*(?:교체|설치)|도배|장판|타일|철거/.test(wt)) {
      const item = /블라인드/.test(wt) ? '블라인드' : /롤스크린/.test(wt) ? '롤스크린' : /유리/.test(wt) ? '유리' : '커튼';
      const n = qtyAfter('커튼|커텐|블라인드|롤스크린|창유리|유리');
      force('repair', n, '개소', `${item} ${item === '유리' ? '교체' : '설치'} ${n}개`,
        `${item}만 ${item === '유리' ? '교체' : '설치'}하는 현장으로 읽었습니다 — 창호 전체 공사가 아니라고 보고 개수 기준으로 계산합니다. 크기·자재에 따라 금액이 달라지니 확인해 주세요.`, true);
    }
    // 328 인력·폐기 일상어 — 잡부·용역·작업자, 가구·가전 폐기
    else if (/(?:잡부|용역|작업자)\s*\d+\s*명/.test(wt) && !/철거\s*\d+\s*평|도배|타일|욕실|주방/.test(wt)) {
      const n = Number((wt.match(/(?:잡부|용역|작업자)\s*(\d+)\s*명/) || [])[1]) || 1;
      force('labor', Math.min(n, 100), '명', `${Math.min(n, 100)}명 인력 지원`, '인력 지원으로 읽어 명수 기준으로 계산합니다.');
    } else if (/(?:장롱|침대|소파|가구|냉장고|세탁기|건조기|매트리스|책상|의자|식탁|서랍장|옷장|피아노|화장대)\s*(?:폐기|버리|버려|치워|수거|처리)/.test(wt)
      && !/철거|도배|장판|타일|욕실|주방|인테리어/.test(wt)) {
      force('waste', '', '톤', '가구·가전 폐기',
        '가구·가전 폐기 수거로 읽었습니다 — 양(몇 톤·차량 크기)을 넣으면 금액이 확정됩니다. 양을 모르면 사진으로 먼저 확인하세요.', true);
    }
    // 329 제작 가구·정수기·오븐 — 미분류(264만)나 주방 전체로 열리던 것
    else if (/(?:책장|카운터|진열장|냉장고장|키큰장|화장대|수납장|계산대)\s*(?:제작|설치|만들)/.test(wt)
      && !/싱크대|주방\s*(?:공사|리모델링)|도배|타일|철거|욕실/.test(wt)) {
      const item = (wt.match(/책장|카운터|진열장|냉장고장|키큰장|화장대|수납장|계산대/) || ['가구'])[0];
      const n = qtyAfter('책장|카운터|진열장|냉장고장|키큰장|화장대|수납장|계산대');
      force('carpentry', n, '개소', `${item} 제작 ${n}개`,
        `${item} 제작으로 읽어 개수 기준으로 계산합니다 — 크기·자재에 따라 금액이 크게 달라지니 답사 때 치수를 확인해 주세요.`, true);
    } else if (/정수기\s*(?:설치|이전|교체)/.test(wt) && !otherWork.test(wt)) {
      force('plumbing', 1, '개소', '정수기 설치 1개', '정수기 설치만으로 읽어 1개소 기준으로 계산합니다.');
    } else if (/오븐\s*(?:설치|교체)/.test(wt) && !/싱크대|주방\s*(?:공사|리모델링)|타일|철거/.test(wt)) {
      force('repair', 1, '개소', '오븐 설치 1개', '오븐만 설치하는 현장으로 읽었습니다 — 자재 등급에 따라 금액이 달라지니 확인해 주세요.', true);
    }
    // 332 욕실 부속 단독 — 거울·욕실장·선반·돔천장 하나가 욕실 전체(313만),
    // 파티션이 복합(657만), 줄눈만이 욕실 1칸(389만)으로 열리던 과대.
    else if (/(?:욕실\s*)?(?:거울|욕실장|슬라이드장|선반|돔천장|파티션)\s*(?:만\s*)?(?:다시\s*)?(?:교체|설치|달아|갈아|바꾸|새로)/.test(wt)
      && !/변기|세면대|타일|도기|수전|욕조|샤워부스|올수리|리모델링|철거|도배/.test(wt)) {
      const item = (wt.match(/거울|욕실장|슬라이드장|선반|돔천장|파티션/) || ['욕실 부속'])[0];
      const n = qtyAfter('거울|욕실장|슬라이드장|선반|돔천장|파티션');
      force('repair', n, '개소', `${item} 교체 ${n}개`,
        `${item}만 교체·설치하는 현장으로 읽었습니다 — 욕실 전체 공사가 아니라고 보고 개수 기준으로 계산합니다. 자재 등급에 따라 금액이 달라지니 확인해 주세요.`, true);
    } else if (/줄눈/.test(wt) && !/타일\s*(?:시공|교체|공사)|도기|변기|세면대|올수리|리모델링|철거|도배/.test(wt)) {
      const kans = Number((wt.match(/(?:욕실|화장실)[^,.]{0,6}?(\d+)\s*칸/) || [])[1]) || 1;
      force('repair', kans, '개소', `줄눈 시공 ${kans}칸`,
        '줄눈만 시공하는 현장으로 읽어 칸수 기준으로 계산합니다 — 타일 교체까지면 금액이 달라지니 확인해 주세요.', true);
      forcedScopeQuestion = '줄눈만 시공하는 것으로 읽었습니다. 타일 교체·방수까지인지, 줄눈만인지 확인해 주세요. 지금 금액은 줄눈만 기준입니다. 확인 전에는 견적을 보낼 수 없습니다.';
    } else if (/실리콘\s*(?:만\s*)?(?:다시\s*)?(?:쏴|쏘|재시공|교체|작업|보수|발라|해)|실리콘만/.test(wt) && !/타일\s*(?:시공|교체)|변기|세면대|올수리|리모델링|철거|도배|창호|샷시/.test(wt)) {
      // 라운드721: '실리콘만 다시 쏴주세요 욕실'이 욕실 전체(389만)였다.
      forcedScopeQuestion = '실리콘만 다시 시공하는 것으로 읽었습니다. 타일·도기 교체까지인지, 실리콘만인지 확인해 주세요. 지금 금액은 실리콘만 기준입니다. 확인 전에는 견적을 보낼 수 없습니다.';
      force('repair', 1, '개소', '실리콘 재시공',
        '실리콘 재시공만으로 읽어 1개소 기준으로 계산합니다 — 범위가 넓으면 개소수를 고쳐 주세요.', true);
    }
    // 333 주방 부속 단독 — 상부장·하부장·싱크볼 하나가 주방 전체(358만),
    // 아일랜드 제작이 주방 전체로 열리던 과대.
    else if (/(?:상부장|하부장|싱크볼)\s*(?:교체|설치|갈아|바꾸|새로)/.test(wt)
      && !/싱크대\s*(?:교체|설치|전체|통째)|주방\s*(?:공사|리모델링|전체)|상판|타일|도배|철거/.test(wt)) {
      const item = (wt.match(/상부장|하부장|싱크볼/) || ['주방 부속'])[0];
      const n = qtyAfter('상부장|하부장|싱크볼');
      force('repair', n, '개소', `${item} 교체 ${n}개`,
        `${item}만 교체하는 현장으로 읽었습니다 — 주방 전체 공사가 아니라고 보고 개수 기준으로 계산합니다. 길이·자재에 따라 금액이 달라지니 확인해 주세요.`, true);
    } else if (/아일랜드\s*(?:식탁\s*)?(?:제작|설치|만들)/.test(wt)
      && !/싱크대\s*(?:교체|설치|전체)|주방\s*(?:공사|리모델링|전체)|타일|도배|철거|욕실/.test(wt)) {
      force('carpentry', 1, '개소', '아일랜드 제작 1개',
        '아일랜드 제작으로 읽어 개수 기준으로 계산합니다 — 크기·자재(상판 포함 여부)에 따라 금액이 크게 달라지니 답사 때 치수를 확인해 주세요.', true);
    }
    // 334 일상어 단독 품목 1 — 비데·수건걸이·휴지걸이·비디오폰·실링팬·매립등·
    // 분배기·급탕기가 미분류 기본값(264만)으로 열리던 것.
    else if (/(?:비데|수건걸이|휴지걸이)(?:\s*(?:\d+|한|두|세|네|다섯)\s*(?:개|대|짝))?\s*(?:교체|설치|갈아|바꾸|새로)/.test(wt) /* 라운드791: 비데 두 개·수건걸이 두 개 미분류 264만 */ && !otherWork.test(wt) && !/변기\s*(?:교체|설치)|세면대|타일/.test(wt)) {
      const item = (wt.match(/비데|수건걸이|휴지걸이/) || ['욕실 부속'])[0];
      const n = qtyAfter('비데|수건걸이|휴지걸이');
      force('repair', n, '개소', `${item} 교체 ${n}개`, `${item}만 교체·설치하는 현장으로 읽어 개수 기준으로 계산합니다.`);
    } else if (/(?:비디오폰|실링팬|매립등|간접조명)\s*(?:교체|설치|달아|갈아|바꾸|새로)/.test(wt) && !otherWork.test(wt)) {
      const item = (wt.match(/비디오폰|실링팬|매립등|간접조명/) || ['조명'])[0];
      const n = qtyAfter('비디오폰|실링팬|매립등|간접조명');
      force('electric', n, '개소', `${item} 설치 ${n}개`, `${item}만 설치·교체하는 현장으로 읽어 개수 기준으로 계산합니다.`);
    } else if (/(?:분배기|급탕기)\s*(?:교체|설치|갈아|바꾸|새로)/.test(wt) && !/배관\s*(?:공사|교체)|누수|보일러\s*(?:교체|설치)|타일|도배|철거/.test(wt)) {
      const item = (wt.match(/분배기|급탕기/) || ['설비'])[0];
      const n = qtyAfter('분배기|급탕기');
      force('plumbing', n, '개소', `${item} 교체 ${n}개`, `${item}만 교체하는 현장으로 읽어 개수 기준으로 계산합니다.`);
    }
    // 335 일상어 단독 품목 2 — 대문·담장·울타리·캐노피·천장 공사·폐콘크리트가
    // 미분류 기본값으로 열리던 것. 규모를 모르면 확인 필요로 연다.
    else if (/대문\s*(?:교체|설치|달아|갈아|바꾸|새로)/.test(wt) && !otherWork.test(wt)) {
      const n = qtyAfter('대문');
      force('carpentry', n, '개소', `대문 교체 ${n}개`,
        '대문만 교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 크기·자재에 따라 금액이 달라지니 확인해 주세요.', true);
    } else if (/(?:담장|울타리|캐노피|어닝)\s*(?:공사|설치|교체|시공|만들)/.test(wt) && !/철거|도배|타일|욕실|주방|인테리어/.test(wt)) {
      const item = (wt.match(/담장|울타리|캐노피|어닝/) || ['외부 공사'])[0];
      const meters = Number((wt.match(/(\d+(?:\.\d+)?)\s*(?:m|미터)(?![2²])/) || [])[1]) || 0;
      force('carpentry', meters || '', meters ? 'm' : '모름', meters ? `${item} ${meters}m` : item,
        meters ? `${item} 길이 기준으로 계산합니다 — 높이·자재에 따라 금액이 달라지니 확인해 주세요.`
          : `${item} 공사 규모를 말하지 않아 금액은 가정한 추정입니다 — 길이(m)를 넣으면 금액이 맞아집니다.`, true);
    } else if (/(?:(?:석고보드|마이톤|텍스)?\s*천장\s*(?:공사|시공|교체)|(?:석고보드|마이톤|텍스)\s*천장)/.test(wt)
      && !/철거|도배|장판|타일|욕실|주방|인테리어|리모델링/.test(wt)) {
      force('carpentry', py || '', py ? '평' : '모름', py ? `${py}평 천장 공사` : '천장 공사',
        py ? '천장 공사만으로 읽어 평수 기준으로 계산합니다 — 자재(석고·마이톤·텍스)와 기존 천장 철거 포함 여부에 따라 금액이 달라지니 확인해 주세요.'
          : '천장 공사 규모를 말하지 않아 금액은 가정한 추정입니다 — 몇 평인지 넣으면 금액이 맞아집니다.', true);
    } else if (/폐\s*콘크리트|폐콘크리트/.test(wt) && !/철거\s*\d+\s*평|도배|타일\s*시공/.test(wt)) {
      const tons = Number((wt.match(/(\d+(?:\.\d+)?)\s*톤/) || [])[1]) || 0;
      force('waste', tons || '', '톤', tons ? `폐콘크리트 ${tons}톤` : '폐콘크리트 수거',
        tons ? '폐콘크리트 수거로 읽어 톤수 기준으로 계산합니다 — 상차 장비가 필요하면 금액이 달라집니다.'
          : '폐콘크리트 수거로 읽었습니다 — 양(몇 톤)을 넣으면 금액이 확정됩니다.', true);
    }
    // 336 복합 소실 확장 — 도배와 함께 말한 타일·욕실·주방·전기·목공,
    // 창호와 함께 말한 주방이 한쪽만으로 열리던 과소(324 확장, 어순 무관).
    else if (py && trade === 'wallpaper' && /타일/.test(wt.replace(/데코타일/g, '')) && !/타일\s*철거|욕실|화장실/.test(wt)) {
      const scopes = ['wallpaper'];
      if (/장판|마루|바닥/.test(wt)) scopes.push('floor');
      scopes.push('tilewaterproof');
      forceCombined(scopes, `${py}평 ${scopes.includes('floor') ? '도배·장판·타일' : '도배·타일'}`,
        '타일까지 함께 하는 현장으로 읽어 타일 금액을 넣었습니다 — 타일 면적에 따라 금액이 달라지니 확인해 주세요.', true);
    } else if (py && trade === 'wallpaper' && /(?:욕실|화장실)/.test(wt) && !/욕실\s*철거|화장실\s*철거|(?:욕실|화장실)[^,.]{0,10}(?:있는|있어요|있습니다|있는\s*집|그대로|유지|남기|두고)/.test(wt)) {
      const scopes = ['wallpaper'];
      if (/장판|마루|바닥/.test(wt)) scopes.push('floor');
      scopes.push('bathroom');
      forceCombined(scopes, `${py}평 ${scopes.includes('floor') ? '도배·장판·욕실' : '도배·욕실'}`,
        '욕실까지 함께 하는 현장으로 읽어 욕실 금액을 넣었습니다 — 욕실 칸수를 말하지 않아 1칸 가정입니다. 실제 칸수가 다르면 금액이 달라지니 확인해 주세요.', true);
      forcedScopeQuestion = '욕실 공사와 도배를 함께 하는 것으로 읽었습니다. 욕실 벽 도배만인지, 욕실 공사까지인지 확인해 주세요. 지금 금액은 욕실 공사 포함 기준입니다. 확인 전에는 견적을 보낼 수 없습니다.';
    } else if (py && trade === 'wallpaper' && /(?:주방|부엌|싱크대)/.test(wt) && !/싱크대\s*철거|주방\s*철거|(?:주방|부엌|싱크대)[^,.]{0,10}(?:있는|있어요|있습니다|있는\s*집|그대로|유지|남기|두고)/.test(wt)) {
      const scopes = ['wallpaper'];
      if (/장판|마루|바닥/.test(wt)) scopes.push('floor');
      scopes.push('kitchen');
      forceCombined(scopes, `${py}평 ${scopes.includes('floor') ? '도배·장판·주방' : '도배·주방'}`,
        '주방까지 함께 하는 현장으로 읽어 주방 금액을 넣었습니다 — 주방 길이를 말하지 않아 싱크대 3.2m 가정입니다. 실제 길이가 다르면 금액이 달라지니 확인해 주세요.', true);
      forcedScopeQuestion = '주방 공사와 도배를 함께 하는 것으로 읽었습니다. 주방 벽 도배만인지, 싱크대 교체까지인지 확인해 주세요. 지금 금액은 주방 공사 포함 기준입니다. 확인 전에는 견적을 보낼 수 없습니다.';
    } else if (py && trade === 'wallpaper' && /(?:전기(?!\s*(?:요금|세|료))|배선|조명\s*공사)/.test(wt)) {
      const scopes = ['wallpaper'];
      if (/장판|마루|바닥/.test(wt)) scopes.push('floor');
      scopes.push('electric');
      forceCombined(scopes, `${py}평 ${scopes.includes('floor') ? '도배·장판·전기' : '도배·전기'}`,
        '전기 공사까지 함께 하는 현장으로 읽어 전기 금액을 넣었습니다 — 배선 범위에 따라 금액이 달라지니 확인해 주세요.', true);
    } else if (py && trade === 'wallpaper' && /(?:목공|몰딩|걸레받이)/.test(wt) && !/몰딩\s*철거/.test(wt)) {
      const scopes = ['wallpaper'];
      if (/장판|마루|바닥/.test(wt)) scopes.push('floor');
      scopes.push('carpentry');
      forceCombined(scopes, `${py}평 ${scopes.includes('floor') ? '도배·장판·목공' : '도배·목공'}`,
        '목공까지 함께 하는 현장으로 읽어 목공 금액을 넣었습니다 — 목공 범위에 따라 금액이 달라지니 확인해 주세요.', true);
    } else if (py && trade === 'window' && /(?:주방|부엌|싱크대)/.test(wt) && !/싱크대\s*철거|주방\s*철거/.test(wt)) {
      forceCombined(['kitchen', 'window'], `${py}평 주방·창호`,
        '주방과 창호를 함께 하는 현장으로 읽었습니다 — 주방 길이를 말하지 않아 싱크대 3.2m 가정입니다. 실제 길이가 다르면 금액이 달라지니 확인해 주세요.', true);
    }
    // 337 개수 오독 — 손잡이 개수가 m로, 창 개수가 규모 미정으로, 마대 포대수가
    // 양 미정으로 열리던 것. 인터폰·도어락·붙박이장은 1개 함의로 연다.
    else if (/손잡이\s*(?:교체|설치|갈아|바꾸)/.test(wt) && !otherWork.test(wt)) {
      const n = qtyAfter('손잡이');
      force('carpentry', n, '개소', `손잡이 교체 ${n}개`, '손잡이만 교체하는 현장으로 읽어 개수 기준으로 계산합니다.');
    } else if (trade === 'window' && /(?:창문|창)\s*(?:교체|설치)/.test(wt) && /\d+\s*개/.test(wt) && !py) {
      const n = Number((wt.match(/(\d+)\s*개/) || [])[1]) || 1;
      force('window', n, '짝', `창 교체 ${n}짝`, '창 개수를 짝수로 읽어 계산합니다 — 창 크기가 크면 금액이 달라지니 확인해 주세요.', true);
    } else if (/마대/.test(wt) && /\d+\s*(?:포대|자루|개)/.test(wt) && !/철거|도배|타일|인테리어/.test(wt)) {
      const bags = Number((wt.match(/(\d+)\s*(?:포대|자루|개)/) || [])[1]) || 0;
      const tons = Math.max(0.5, Math.round(bags * 0.02 * 2) / 2);
      force('waste', tons, '톤', `폐기물 마대 ${bags}포대`,
        `마대 ${bags}포대를 약 ${tons}톤으로 추정해 계산했습니다(포대당 약 20kg 가정) — 실제 무게가 다르면 금액이 달라지니 확인해 주세요.`, true);
    } else if (/(?:인터폰|도어락|붙박이장)\s*(?:교체|설치|제작|달아|갈아|바꾸|새로)/.test(wt)
      && !/붙박이장[^,.]{0,8}\d+(?:\.\d+)?\s*m/.test(wt) // 라운드393: 길이를 말하면 m 기준 분기로
      && !/도배|장판|타일|싱크대|욕실|주방|창호|샷시|철거|리모델링|인테리어|몰딩|가벽|칸막이|페인트|방수|단열|미장/.test(wt) && !py) {
      const item = (wt.match(/인터폰|도어락|붙박이장/) || ['품목'])[0];
      const n = qtyAfter('인터폰|도어락|붙박이장');
      const implied = !/\d+\s*(?:개|대|짝|틀|곳)/.test(wt);
      force(item === '인터폰' ? 'electric' : 'carpentry', n, '개소', `${item} ${item === '붙박이장' ? '설치' : '교체'} ${n}개`,
        implied ? `${item} 1개로 잡았습니다. 2개 이상이거나 크기가 크면 개수를 적어 주세요.`
          : `${item}만 ${item === '붙박이장' ? '설치' : '교체'}하는 현장으로 읽어 개수 기준으로 계산합니다.`, implied);
    }
    // 338 제거는 철거다 — 도배지·필름 제거가 시공 복합(236~290만)으로 열리던 것.
    else if (/(?:도배지|벽지|필름|시트지)\s*(?:제거|뜯어|떼어|벗겨|걷어)/.test(wt)
      && !/도배|필름\s*시공|인테리어|리모델링/.test(wt.replace(/(?:도배지|벽지|필름|시트지)\s*(?:제거|뜯어|떼어|벗겨|걷어)[^,.]*/g, ''))) {
      const item = (wt.match(/도배지|벽지|필름|시트지/) || ['마감재'])[0];
      force('demolition', py || '', py ? '평' : '모름', py ? `${py}평 ${item} 제거` : `${item} 제거`,
        py ? `${item} 제거만으로 읽어 평수 기준으로 계산합니다 — 새 시공까지면 금액이 달라지니 확인해 주세요.`
          : `${item} 제거만으로 읽었습니다 — 몇 평인지 넣으면 금액이 맞아집니다.`, true);
    }
    // 339 부분 공간+평수 — '안방 거실 도배 24평'이 집 전체(105만)로,
    // '거실 주방 도배'가 규모 미정으로, '원룸 도배 장판'이 큰 기본값으로 열리던 과대.
    // 라운드841 전수32차: 방 구성 설명+평수는 집 전체다 — '방 3개 거실
    // 도배 장판 24평'이 거실만 8평 134만 무게이트로 축소되고 장판까지
    // 사라졌다(215만). 방 2개 이상+거실이 함께면 부분 축소를 하지 않는다.
    else if (trade === 'wallpaper' && py && !/전체|집\s*전부|모두|전부|철거/.test(wt)
      && !/방\s*[2-6]\s*개|방[2-6](?!\d)/.test(normalizeNumerals(wt))
      && /(?:안방|거실|작은방|아이방)/.test(wt) && !/(?:욕실|화장실|주방|싱크대|창호|샷시|타일)/.test(wt)) {
      const roomPy = [['안방', 5], ['거실', 8], ['작은방', 4], ['아이방', 4]].filter(([name]) => wt.includes(name));
      const est = roomPy.reduce((s, [, v]) => s + v, 0);
      if (est && est < py) {
        const kinds = /도배|벽지/.test(wt) ? '도배' : /장판/.test(wt) ? '장판' : /마루/.test(wt) ? '마루' : '도배';
        force('wallpaper', est, '평', `${roomPy.map(([name]) => name).join('·')} ${kinds}`,
          `${roomPy.map(([name]) => name).join('·')}만으로 읽어 약 ${est}평으로 추정했습니다(${py}평은 집 전체 면적으로 봤습니다) — 집 전체면 전체 평수를 적어 주세요.`, true);
      }
    } else if (trade === 'wallpaper' && !py && /거실/.test(wt) && /(?:주방|부엌)/.test(wt)
      && /도배|벽지/.test(wt) && !/(?:욕실|화장실|싱크대|창호|샷시|타일|철거)/.test(wt)) {
      force('wallpaper', 11, '평', '거실·주방 도배',
        '거실·주방만 도배로 읽어 약 11평으로 추정했습니다 — 집 전체면 전체 평수를 적어 주세요.', true);
    } else if (trade === 'wallpaper' && !py && /원룸/.test(wt) && !/(?:욕실|화장실|주방|싱크대|창호|샷시|타일|철거|인테리어)/.test(wt)) {
      const kinds = /도배|벽지/.test(wt) && /장판|마루/.test(wt) ? '도배·장판' : /장판/.test(wt) ? '장판' : '도배';
      force('wallpaper', 7, '평', `원룸 ${kinds}`,
        '원룸으로 읽어 약 7평으로 추정했습니다 — 실제 평수가 다르면 평수를 고쳐 주세요.', true);
    }
    // 346 일상어 미분류 1 — 누수 탐지·벽 누수가 미분류 기본값(307만)으로
    // 열리던 것. 누수는 설비 확인부터다.
    else if (/누수/.test(wt) && !/타일|방수|욕실\s*(?:공사|리모델링|올수리)|도배|철거|인테리어|일부\s*보수|부분\s*보수|점검만|상담/.test(wt)) {
      force('plumbing', 1, '개소', '누수 탐지·수리',
        '누수 탐지·수리로 읽어 1개소 기준으로 계산합니다 — 배관 교체·방수까지면 금액이 크게 달라지니 원인 확인 후 범위를 정해 주세요.', true);
      forcedScopeQuestion = '누수 탐지·수리만으로 읽었습니다. 배관 교체나 방수 공사까지인지 확인해 주세요. 지금 금액은 탐지·부분 수리 기준입니다. 확인 전에는 견적을 보낼 수 없습니다.';
    }
    // 346 일상어 미분류 2 — 아트월·난간·파고라·건조대·문선·트랩·접지·방음이
    // 미분류 기본값(264만)으로 열리던 것. 규모를 모르면 확인 필요로 연다.
    else if (/(?:아트월|난간|핸드레일|파고라|정자|건조대|빨래건조대|문선)\s*(?:공사|시공|설치|교체|달아|갈아|바꾸|새로|만들)?/.test(wt)
      && /(?:시공|설치|교체|공사|달아|만들)/.test(wt) && !otherWork.test(wt) && !/욕실|주방|싱크대/.test(wt)) {
      const item = (wt.match(/아트월|핸드레일|난간|파고라|정자|빨래건조대|건조대|문선/) || ['품목'])[0];
      const n = qtyAfter('아트월|핸드레일|난간|파고라|정자|빨래건조대|건조대|문선');
      force(item === '건조대' || item === '빨래건조대' ? 'repair' : 'carpentry', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치·시공으로 읽어 개수 기준으로 계산합니다 — 크기·자재에 따라 금액이 크게 달라지니 답사 때 치수를 확인해 주세요.`, true);
    } else if (/(?:트랩|역류\s*방지\s*밸브|밸브)\s*(?:교체|설치|갈아|바꾸|새로)/.test(wt) && !otherWork.test(wt)) {
      const item = /트랩/.test(wt) ? '트랩' : '밸브';
      const n = qtyAfter('트랩|밸브');
      force('plumbing', n, '개소', `${item} 교체 ${n}개`, `${item}만 교체하는 현장으로 읽어 개수 기준으로 계산합니다.`);
    } else if (/접지\s*(?:공사|시공)/.test(wt) && !otherWork.test(wt)) {
      force('electric', 1, '개소', '접지 공사',
        '접지 공사로 읽어 1개소 기준으로 계산합니다 — 접지봉·배선 범위에 따라 금액이 달라지니 확인해 주세요.', true);
    } else if (/(?:조적|벽돌\s*쌓기|철골|경량철골|방음|흡음재)/.test(wt)
      && /(?:공사|시공|설치|쌓기)/.test(wt) && !/도배|장판|타일|욕실|주방|인테리어|리모델링|철거/.test(wt)) {
      const item = (wt.match(/조적|벽돌 쌓기|경량철골|철골|방음|흡음재/) || ['전문 공사'])[0];
      force('repair', 1, '개소', `${item} 시공`,
        `${item} 시공으로 읽었습니다 — 전문 공사라 규모·자재를 확인해야 금액이 정해집니다. 지금 금액은 최소 추정입니다.`, true);
      forcedScopeQuestion = `${item} 시공으로 읽었습니다. 규모(면적·길이)와 자재를 확인해 주세요. 지금 금액은 최소 추정이라 확인 전에는 견적을 보낼 수 없습니다.`;
    }
    // 346 에폭시 제목 오표기 — '에폭시 시공 20평'이 도배·장판(192만)으로
    // 열리던 것. 바닥 도장 면적 모델로 연다.
    else if (/에폭시/.test(wt) && /(?:시공|코팅|공사|칠|바닥|주차장)/.test(wt)
      && !/철거|제거|도배|장판|타일|욕실|주방|인테리어|리모델링/.test(wt)) {
      force('repair', py || '', py ? '평' : '모름', py ? `${py}평 에폭시 시공` : '에폭시 시공',
        py ? '에폭시 바닥 시공으로 읽어 평수 기준으로 계산합니다 — 바탕 상태·두께에 따라 금액이 달라지니 확인해 주세요.'
          : '에폭시 시공 규모를 말하지 않아 금액은 가정한 추정입니다 — 몇 평인지 넣으면 금액이 맞아집니다.', true);
    }
    // 347 폐자재 톤수 — '폐자재 처리 3톤'이 미분류(264만)로 열리던 것.
    else if (/폐자재/.test(wt) && !/철거\s*\d+\s*평|도배|타일\s*시공|인테리어/.test(wt)) {
      const tons = Number((wt.match(/(\d+(?:\.\d+)?)\s*톤/) || [])[1]) || 0;
      force('waste', tons || '', '톤', tons ? `폐자재 ${tons}톤` : '폐자재 수거',
        tons ? '폐자재 수거로 읽어 톤수 기준으로 계산합니다 — 상차 장비가 필요하면 금액이 달라집니다.'
          : '폐자재 수거로 읽었습니다 — 양(몇 톤)을 넣으면 금액이 확정됩니다.', true);
    }
    // 347 가전 설치·이전 오독 — '세탁기 설치'가 폐기물(53만), 냉장고·피아노·
    // 가구 이전이 미분류(264만)로 열리던 것.
    else if (/(?:세탁기|건조기|냉장고)\s*(?:설치|이전\s*설치|이전)/.test(wt)
      && !/철거|폐기|도배|타일|욕실|주방\s*(?:공사|리모델링)|인테리어/.test(wt)) {
      const item = (wt.match(/세탁기|건조기|냉장고/) || ['가전'])[0];
      const n = qtyAfter('세탁기|건조기|냉장고');
      force('repair', n, '개소', `${item} ${/이전/.test(wt) ? '이전 설치' : '설치'} ${n}대`,
        `${item} ${/이전/.test(wt) ? '이전 설치' : '설치'}로 읽어 대수 기준으로 계산합니다 — 배관·배선 연장이 필요하면 금액이 달라집니다.`, true);
    } else if (/(?:피아노|가구)\s*(?:이전|옮기|옮겨)/.test(wt) && !/철거|폐기|도배|타일|인테리어/.test(wt)) {
      const item = /피아노/.test(wt) ? '피아노' : '가구';
      force('repair', 1, '개소', `${item} 이전`,
        `${item} 이전으로 읽어 1개소 기준으로 계산합니다 — 거리·층수·양에 따라 금액이 달라지니 확인해 주세요.`, true);
    }
    // 347 정화조 청소 — 청소 인원 확정(52만)이 아니라 설비 작업이다.
    else if (/정화조\s*(?:청소|준설)/.test(wt) && !otherWork.test(wt)) {
      force('plumbing', 1, '개소', '정화조 청소',
        '정화조 청소로 읽어 1개소 기준으로 계산합니다 — 용량·차량 진입 여부에 따라 금액이 달라지니 확인해 주세요.', true);
    }
    // 348 개수 오독 — 경첩 개수가 m로 읽히고, 샤워헤드·세면대 수전이
    // 규모 미정으로 막히던 것.
    else if (/경첩\s*(?:교체|설치|갈아|바꾸)/.test(wt) && !otherWork.test(wt)) {
      const n = qtyAfter('경첩');
      force('carpentry', n, '개소', `경첩 교체 ${n}개`, '경첩만 교체하는 현장으로 읽어 개수 기준으로 계산합니다.');
    } else if (/(?:샤워헤드|샤워\s*헤드|세면대\s*수전|욕조\s*수전)\s*(?:교체|설치|갈아|바꾸|새로)/.test(wt)
      && !/변기|타일|도기|욕조\s*(?:교체|설치)|세면대\s*(?:교체|설치)|올수리|리모델링|철거|도배/.test(wt)) {
      const item = /샤워/.test(wt) ? '샤워헤드' : '수전';
      const n = qtyAfter('샤워헤드|샤워\s*헤드|수전');
      force('plumbing', n, '개소', `${item} 교체 ${n}개`,
        `${item}만 교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 2개 이상이면 개수를 적어 주세요.`, !/\d+\s*개/.test(wt));
    }
    // 351 시스템·천장형 에어컨 철거 오독(P0) — '시스템 에어컨 24평'·'천장형
    // 에어컨'이 설치 맥락인데 철거(243만·178만)로 열렸다. 철거 동사가 없으면
    // 설치 대수로 연다.
    else if (/(?:시스템\s*에어컨|천장형\s*에어컨|벽걸이\s*에어컨|스탠드\s*에어컨)/.test(wt)
      && !/철거|떼어|분리|해체|도배|장판|타일|욕실|주방|인테리어|리모델링/.test(wt)) {
      const said = qtyAfter('에어컨');
      const n = said > 1 ? said : py ? Math.max(1, Math.round(py / 12)) : 1;
      force('repair', n, '개소', `에어컨 설치 ${n}대`,
        `에어컨 설치로 읽어 ${n}대 기준으로 계산합니다 — 철거가 아니라고 보았습니다. 대수·배관 길이에 따라 금액이 달라지니 확인해 주세요.`, true);
    }
    // 352 타일·방수 집 평수 과대 — '바닥 타일 24평' 1,053만·'옥상 방수 30평'
    // 512만처럼 집 평수 전체를 시공 면적으로 계산했다. 시공 면적을 추정하고
    // 확인 게이트를 건다.
    else if (trade === 'tilewaterproof' && py >= 8 && /(?:바닥|거실|포세린)\s*(?:타일|방수)|옥상[^,.]{0,8}방수|타일\s*시공|방수\s*공사/.test(wt)
      && !/욕실|화장실|주방|현관|베란다/.test(wt)) {
      const sqm = Math.max(10, Math.round(py * 3.3 * (/옥상/.test(wt) ? 0.85 : 0.6))); // 옥상은 평수 자체가 옥상 면적에 가깝다
      force('tilewaterproof', sqm, '㎡', `${py}평 타일·방수`,
        `집 평수 전체가 아니라 시공 면적 약 ${sqm}㎡로 추정했습니다 — 실제 시공 면적이 다르면 ㎡를 고쳐 주세요.`, true);
    }
    // 354 타입 표기 전체 인테리어 강등(P0 과소) — '인테리어 84타입 전체'가
    // 맞춤 기본값(711만)으로, '34평형 인테리어 전체'는 전체(4,045만)로 갈렸다.
    else if (py && /(?:인테리어|리모델링|올수리)/.test(wt) && /전체|올수리|통째/.test(wt)
      && trade === 'custom' && !/욕실\s*제외|주방\s*제외|도배\s*제외/.test(text)) {
      forcedFull = true;
      forceCombined(['demolition', 'wallpaper', 'floor', 'bathroom', 'kitchen', 'entrance', 'plaster'],
        `${py}평 전체 인테리어`,
        '전체 인테리어로 읽었습니다 — 상가·사무실이면 포함 범위(욕실·주방 등)가 다를 수 있어 보내기 전에 확인해 주세요.', true);
    }
    // 356 욕실 타일만 과대 — '욕실 타일 교체 1칸'이 욕실 전체(313만)로 열렸다.
    // 도기 언급이 없으면 타일 면적 기준으로 연다.
    else if (/(?:욕실|화장실)\s*타일\s*(?:교체|시공|새로)/.test(wt)
      && !/변기|세면대|도기|수전|욕조|올수리|리모델링|도배|주방/.test(wt)) {
      const kans = Number((wt.match(/(\d+)\s*칸/) || [])[1]) || 1;
      force('tilewaterproof', kans * 12, '㎡', `욕실 타일 교체 ${kans}칸`,
        '욕실 타일만 교체하는 현장으로 읽어 칸당 타일 면적 약 12㎡로 추정했습니다 — 도기·수전까지 바꾸면 금액이 달라지니 확인해 주세요.', true);
    }
    // 356 실리콘·환풍기 공간명 과대 — '실리콘 시공 욕실' 욕실 전체(313만),
    // '주방 환풍기' 주방 전체(358만)로 열리던 것.
    else if (/실리콘\s*(?:시공|재시공|작업)/.test(wt)
      && !/타일\s*(?:시공|교체)|변기|세면대|올수리|리모델링|도배|철거/.test(wt)) {
      force('repair', 1, '개소', '실리콘 시공 1곳',
        '실리콘 시공만으로 읽어 1곳 기준으로 계산합니다 — 범위가 넓으면 개소수를 고쳐 주세요.', true);
    } else if (/(?:주방|부엌|욕실|화장실)\s*환풍기/.test(wt)
      && !/싱크대|주방\s*(?:공사|리모델링)|욕실\s*(?:공사|리모델링)|타일|도배|철거/.test(wt)) {
      const n = qtyAfter('환풍기');
      force('electric', n, '개소', `환풍기 교체 ${n}개`,
        '환풍기만 교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 주방·욕실 전체 공사가 아닙니다.', true);
    }
    // 357 인력 인원 표현 — '철거 인원 3명'·'도배 인원 2명'이 철거·도배
    // 현장으로 열렸다. 인원을 말하면 인력 지원이다.
    else if (/(?:철거|도배|타일|목공|미장|설비|전기)\s*인원\s*(\d+)\s*명/.test(wt)
      && !/평|㎡|타입|욕실|주방|싱크대/.test(wt)) {
      const n = Number(wt.match(/인원\s*(\d+)\s*명/)[1]);
      force('labor', n, '명', `${n}명 인력 지원`,
        `인력 ${n}명 지원으로 읽었습니다 — 공사를 맡는 현장이 아니라 사람만 보내는 기준으로 계산합니다.`, true);
    }
    // 357 칸막이 철거 평수 과대 — '칸막이 철거 24평'이 집 전체 철거(243만)로
    // 열렸다. 가벽 철거와 같은 부분 품목으로 추정한다.
    else if (/칸막이\s*(?:철거|제거|뜯어)/.test(wt) && py
      && !/전체\s*철거|원상복구|원복|인테리어|리모델링|도배|타일|욕실|주방|상가|학원|사무실|매장|카페|식당|병원|공장|점포/.test(wt)) { // 상업 공간 칸막이는 원복 규모라 제외
      const meters = Math.max(3, Math.round(py / 3));
      force('demolition', meters, 'm', `칸막이 철거 약 ${meters}m`,
        `칸막이만 철거하는 현장으로 읽어 길이를 약 ${meters}m로 추정했습니다 — 실제 길이가 다르면 고쳐 주세요. 전체 철거면 금액이 크게 달라집니다.`, true);
      partial = { on: true, items: [{ id: 'partition', qty: meters, unit: 'm', qtyDefaulted: true }], access: facts.access, exterior: false };
    }
    // 358 일상어 미분류 — 모기장·TV장·거실장·석고보드 벽·벽체·폴딩도어가
    // 미분류 기본값(264만)이나 창호 전체(274만)로 열리던 것.
    else if (/모기장\s*(?:교체|설치|갈아|새로)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어/.test(wt)) {
      const n = qtyAfter('모기장');
      force('repair', n, '개소', `모기장 교체 ${n}개`,
        '모기장(방충망)만 교체하는 현장으로 읽어 개수 기준으로 계산합니다.', true);
    } else if (/(?:tv장|거실장|티비장)\s*(?:제작|설치|교체)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const mLen = Number((wt.match(/(\d+(?:\.\d+)?)\s*m/) || [])[1]) || 0;
      const n = qtyAfter('tv장|거실장|티비장');
      force('carpentry', mLen || n, mLen ? 'm' : '개소', mLen ? `거실장 제작 ${mLen}m` : `거실장 제작 ${n}개`,
        '거실장 제작으로 읽어 개수 기준으로 계산합니다 — 치수·자재에 따라 금액이 달라지니 확인해 주세요.', true);
    } else if (/(?:석고보드\s*벽|석고보드|벽체)\s*(?:시공|공사|설치)/.test(wt) && !/경량/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링|천장/.test(wt)) {
      const meters = py ? Math.max(3, Math.round(py / 2)) : 6;
      force('carpentry', meters, 'm', `벽체 시공 약 ${meters}m`,
        `벽체 시공으로 읽어 길이를 약 ${meters}m로 추정했습니다 — 실제 길이가 다르면 고쳐 주세요.`, true);
    } else if (/폴딩\s*도어/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|창호\s*(?:교체|전체)/.test(wt)) {
      const mLen = Number((wt.match(/(\d+(?:\.\d+)?)\s*m/) || [])[1]) || 0;
      force('carpentry', mLen || 1, mLen ? 'm' : '개소', mLen ? `폴딩도어 ${mLen}m` : '폴딩도어 설치 1개',
        '폴딩도어 설치로 읽었습니다 — 창호 전체 공사가 아니라고 보고 계산합니다. 폭·자재에 따라 금액이 달라지니 확인해 주세요.', true);
    }
    // 354 장판·마루 교체 — '장판 마루 교체 24평'이 부분 보수(42만)나 장판
    // (114만)으로 열렸다. 바닥 전체 교체로 열고 재질을 확인한다.
    else if (/장판/.test(wt) && /마루/.test(wt) && /교체|시공|새로/.test(wt) && py
      && !/도배|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      force('wallpaper', py, '평', `${py}평 마루 교체`,
        '바닥 전체 교체로 읽어 마루 기준으로 계산했습니다 — 장판으로 하면 금액이 크게 낮아지니 재질을 확인해 주세요.', true);
    }
    // 359 단열 평수 과대 — '단열 시공 24평'이 목공 m 환산(466만)으로 열렸다.
    // 외벽 한 면 길이로 추정한다.
    else if (/단열/.test(wt) && py && trade === 'carpentry'
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링|창호|샷시/.test(wt)) {
      const meters = Math.max(4, Math.round(py * 0.7));
      force('carpentry', meters, 'm', `${py}평 단열 시공`,
        `단열 시공으로 읽어 외벽 길이를 약 ${meters}m로 추정했습니다 — 시공 벽면이 다르면 길이를 고쳐 주세요. 도배 마감은 별도입니다.`, true);
    }
    // 361 천장 계열 오독 — '석고 천장'이 철거(178만), '천장 석고보드'·'우물천장'·
    // '천장 선풍기'·'실링팬'(동사 없음)이 미분류 기본값(264만)으로 열렸다.
    else if (/(?:석고\s*천장|천장\s*석고|우물\s*천장)/.test(wt)
      && !/철거|해체|도배|장판|타일|욕실|주방|인테리어|리모델링/.test(wt)) {
      const item = /우물/.test(wt) ? '우물천장' : '석고 천장';
      force('carpentry', py || '', py ? '평' : '모름', py ? `${py}평 ${item} 공사` : `${item} 공사`,
        py ? `${item} 공사로 읽어 평수 기준으로 계산합니다 — 철거가 아니라고 보았습니다. 조명·몰딩 포함 여부에 따라 금액이 달라지니 확인해 주세요.`
          : `${item} 공사로 읽었습니다 — 몇 평인지 넣으면 금액이 맞아집니다. 지금 금액은 규모를 가정한 추정입니다.`, true);
    } else if (/(?:천장\s*선풍기|실링팬)/.test(wt)
      && !/철거|도배|장판|타일|욕실|주방|인테리어|리모델링/.test(wt)) {
      const n = qtyAfter('천장\\s*선풍기|실링팬');
      force('electric', n, '개소', `실링팬 설치 ${n}개`,
        '실링팬(천장 선풍기) 설치로 읽어 개수 기준으로 계산합니다 — 천장 보강이 필요하면 금액이 달라집니다.', true);
    }
    // 362 철거만 복합·욕실 과대 — '도배 철거 24평'이 도배 시공까지 얹은
    // 복합(370만), '욕실 철거 1칸'이 욕실 공사(117만)로 열렸다. 철거만이면
    // 부분철거 품목으로 연다.
    else if (/도배\s*만?\s*(?:철거|제거|뜯어|떼어|벗겨|걷어)/.test(wt) // 라운드801: 도배 벗겨 105만·걷어 370만 시공 반전
      && !/시공|교체|설치|새로|인테리어|리모델링|장판|타일|욕실|주방|싱크대/.test(wt.replace(/도배\s*만?\s*(?:철거|제거|뜯어|떼어|벗겨|걷어)/, ''))) {
      force('demolition', py || '', py ? '평' : '모름', py ? `${py}평 도배 철거` : '도배 철거',
        py ? '도배 제거만으로 읽어 평수 기준으로 계산합니다 — 새 도배까지면 금액이 달라지니 확인해 주세요.'
          : '도배 제거만으로 읽었습니다 — 몇 평인지 넣으면 금액이 맞아집니다.', true);
      partial = { on: true, items: [{ id: 'wallpaper', qty: py || 15, unit: '평', qtyDefaulted: !py }], access: facts.access, exterior: false };
    } else if (/(?:욕실|화장실)\s*(?:철거|해체)/.test(wt)
      && !/시공|교체|설치|새로|올수리|리모델링|인테리어|도배|주방|싱크대|폐기물|톤/.test(wt)
      && !/남기|남겨|두고|빼고/.test(text)) { // '철거 전에 폐기물 1톤'은 폐기물 의뢰, '샤워부스는 남기고'는 유지 범위 게이트(부정 제거 전 원문 검사)
      const kans = Number((wt.match(/(\d+)\s*칸/) || [])[1]) || 1;
      force('demolition', kans, '칸', `욕실 철거 ${kans}칸`,
        '욕실 철거만으로 읽어 칸수 기준으로 계산합니다 — 새 욕실 시공까지면 금액이 크게 달라지니 확인해 주세요.', true);
      partial = { on: true, items: [{ id: 'bathroom', qty: kans, unit: '칸', qtyDefaulted: !/\d+\s*칸/.test(wt) }], access: facts.access, exterior: false };
    }
    // 363 부분 타일·방수 페인트 과대 — '현관 타일'·'베란다 타일'이 타일
    // 기본 면적(175만), '방수 페인트'가 타일·방수·도장 복합(318만)으로 열렸다.
    else if (/(?:현관|베란다|발코니)\s*타일|타일\s*(?:현관|베란다)\s*만/.test(wt)
      && !/욕실|화장실|주방|도배|장판|철거|인테리어|리모델링|올수리/.test(wt)) {
      const place = /현관/.test(wt) ? '현관' : '베란다';
      const sqm = place === '현관' ? 5 : 8;
      force('tilewaterproof', sqm, '㎡', `${place} 타일 시공`,
        `${place} 타일만으로 읽어 시공 면적 약 ${sqm}㎡로 추정했습니다 — 실제 면적이 다르면 ㎡를 고쳐 주세요.`, true);
    } else if (/방수\s*(?:페인트|도장)/.test(wt)
      && !/타일|욕실|화장실|주방|도배|철거|인테리어|리모델링/.test(wt)) {
      force('repair', py || '', py ? '평' : '모름', py ? `${py}평 방수 페인트` : '방수 페인트 시공',
        py ? '방수 페인트 도장으로 읽어 평수 기준으로 계산합니다 — 타일·방수 공사 전체가 아니라고 보았습니다. 바탕 상태에 따라 금액이 달라지니 확인해 주세요.'
          : '방수 페인트 시공으로 읽었습니다 — 몇 평인지 넣으면 금액이 맞아집니다.', true);
    }
    // 364 일상어 미분류 1 — 피아노 운반·안전망·팬트리·홈바·흡음 패널·
    // 전기레인지·천장 건조대가 미분류 기본값(264만)으로 열렸다.
    else if (/피아노\s*(?:운반|옮기|옮겨|이전)/.test(wt) && !/철거|폐기|도배|타일|인테리어/.test(wt)) {
      force('repair', 1, '개소', '피아노 운반',
        '피아노 운반으로 읽어 1개소 기준으로 계산합니다 — 거리·층수·엘리베이터 여부에 따라 금액이 달라지니 확인해 주세요.', true);
    } else if (/(?:안전망|방범망)\s*(?:설치|시공|교체)/.test(wt) && !otherWork.test(wt)) {
      const n = qtyAfter('안전망|방범망');
      force('repair', n, '개소', `안전망 설치 ${n}개`,
        '안전망 설치로 읽어 개수 기준으로 계산합니다 — 창호 전체 공사가 아닙니다. 창 크기에 따라 금액이 달라집니다.', true);
    } else if (/(?:팬트리|홈바|흡음\s*패널)\s*(?:시공|설치|제작|공사)?/.test(wt)
      && /(?:시공|설치|제작|공사)/.test(wt) && !/도배|장판|타일|욕실|주방\s*(?:공사|리모델링)|철거|인테리어|리모델링/.test(wt)) {
      const item = (wt.match(/팬트리|홈바|흡음\s*패널/) || ['품목'])[0].replace(/\s+/g, '');
      const n = qtyAfter('팬트리|홈바|흡음\\s*패널');
      force(item === '흡음패널' ? 'repair' : 'carpentry', n, '개소', `${item} 시공 ${n}개`,
        `${item} 시공으로 읽어 개수 기준으로 계산합니다 — 치수·자재에 따라 금액이 크게 달라지니 답사 때 확인해 주세요.`, true);
    } else if (/전기\s*레인지\s*(?:설치|교체|갈아|바꾸|새로)/.test(wt) && !otherWork.test(wt)) {
      const n = qtyAfter('전기\\s*레인지');
      force('repair', n, '개소', `전기레인지 설치 ${n}개`,
        '전기레인지 설치로 읽어 개수 기준으로 계산합니다 — 전용 배선 공사가 필요하면 금액이 달라집니다.', true);
    } else if (/천장\s*(?:빨래\s*)?건조대/.test(wt) && !otherWork.test(wt)) {
      const n = qtyAfter('건조대');
      force('repair', n, '개소', `천장 건조대 설치 ${n}개`,
        '천장 건조대 설치로 읽어 개수 기준으로 계산합니다.', true);
    }
    // 365 일상어 미분류 2 — 동파 수리·층간소음 매트·인조잔디·조경·포장이
    // 미분류 기본값(264만·355만)으로 열렸다.
    else if (/동파/.test(wt) && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      force('plumbing', 1, '개소', '동파 수리',
        '동파 수리로 읽어 1개소 기준으로 계산합니다 — 배관 교체 범위가 넓으면 금액이 크게 달라지니 확인해 주세요.', true);
    } else if (/(?:층간소음\s*매트|바닥\s*매트|인조잔디|인조\s*잔디)/.test(wt)
      && !/도배|장판|마루|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = /잔디/.test(wt) ? '인조잔디' : '바닥 매트';
      force('repair', py || '', py ? '평' : '모름', py ? `${py}평 ${item} 시공` : `${item} 시공`,
        py ? `${item} 시공으로 읽어 평수 기준으로 계산합니다 — 자재 등급에 따라 금액이 달라지니 확인해 주세요.`
          : `${item} 시공으로 읽었습니다 — 몇 평인지 넣으면 금액이 맞아집니다.`, true);
    } else if (/(?:조경|마당\s*포장|콘크리트\s*포장|아스팔트\s*포장|바닥\s*포장)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = /조경/.test(wt) ? '조경' : '포장';
      force('repair', py || '', py ? '평' : '모름', py ? `${py}평 ${item} 공사` : `${item} 공사`,
        `${item} 공사로 읽었습니다 — 전문 공사라 면적·자재를 확인해야 금액이 정해집니다. 지금 금액은 최소 추정입니다.`, true);
      forcedScopeQuestion = `${item} 공사로 읽었습니다. 면적과 자재·범위를 확인해 주세요. 지금 금액은 최소 추정이라 확인 전에는 견적을 보낼 수 없습니다.`;
    }
    // 366 지붕 계열 미분류 — 지붕 수리·기와·슬레이트·징크·칼라강판·판넬이
    // 미분류 기본값(264만)으로 열렸다. 슬레이트 철거는 석면 경로라 제외한다.
    else if (/(?:지붕\s*(?:수리|공사|교체|시공)|기와\s*(?:교체|수리|공사)|슬레이트\s*지붕|징크\s*지붕|칼라강판|샌드위치\s*판넬|판넬\s*(?:시공|창고|공사))/.test(wt)
      && !/철거|해체|도배|장판|타일|욕실|주방|인테리어|리모델링/.test(wt)) {
      const item = /판넬/.test(wt) ? '판넬' : /기와/.test(wt) ? '기와' : '지붕';
      force('repair', py || '', py ? '평' : '모름', py ? `${py}평 ${item} 공사` : `${item} 공사`,
        `${item} 공사로 읽었습니다 — 전문 공사라 면적·자재·높이를 확인해야 금액이 정해집니다. 지금 금액은 최소 추정입니다.`, true);
      forcedScopeQuestion = `${item} 공사로 읽었습니다. 면적·자재·작업 높이를 확인해 주세요. 지금 금액은 최소 추정이라 확인 전에는 견적을 보낼 수 없습니다.`;
    }
    // 367 셔터·창고·비계 미분류 — 셔터·차고문·창고 제작·컨테이너·비계·
    // 경사로·계단 난간이 미분류 기본값(264만)으로 열렸다.
    else if (/(?:셔터|차고문|롤링도어)\s*(?:수리|교체|설치|공사)/.test(wt) && !otherWork.test(wt)) {
      const item = /차고문/.test(wt) ? '차고문' : '셔터';
      const n = qtyAfter('셔터|차고문|롤링도어');
      force('repair', n, '개소', `${item} ${/수리/.test(wt) ? '수리' : '교체'} ${n}개`,
        `${item} ${/수리/.test(wt) ? '수리' : '교체'}로 읽어 개수 기준으로 계산합니다 — 크기·모터 여부에 따라 금액이 크게 달라지니 확인해 주세요.`, true);
    } else if (/(?:창고\s*제작|컨테이너\s*(?:설치|제작)|조립식\s*창고|가설\s*건물|비계\s*(?:설치|공사)|경사로\s*(?:설치|시공|공사)|계단\s*난간)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = (wt.match(/창고 제작|컨테이너|조립식 창고|가설 건물|비계|경사로|계단 난간/) || ['전문 공사'])[0];
      force('repair', 1, '개소', `${item} 공사`,
        `${item} 공사로 읽었습니다 — 전문 공사라 규모·자재를 확인해야 금액이 정해집니다. 지금 금액은 최소 추정입니다.`, true);
      forcedScopeQuestion = `${item} 공사로 읽었습니다. 규모와 자재·범위를 확인해 주세요. 지금 금액은 최소 추정이라 확인 전에는 견적을 보낼 수 없습니다.`;
    }
    // 368 확장 미분류·창틀 과대 — 베란다·발코니 확장이 미분류(174만·355만),
    // 창틀 교체·방범창이 창호 전체(274만)로 열렸다.
    else if (/(?:베란다|발코니)\s*확장/.test(wt)
      && !/도배|장판|타일|욕실|주방|인테리어|리모델링|올수리|창호|샷시|㎡/.test(wt)) { // '확장 창호 8㎡'는 창호 의뢰
      const extPy = py ? Math.max(2, Math.round(py / 8)) : '';
      force('carpentry', extPy, extPy ? '평' : '모름', py ? `${py}평 베란다 확장` : '베란다 확장',
        `베란다 확장으로 읽어 확장 면적을 약 ${extPy || '몇'}평으로 추정했습니다(${py ? `${py}평은 집 전체 면적` : '규모 미정'}) — 단열·창호·바닥 난방 포함 여부에 따라 금액이 크게 달라지니 범위를 확인해 주세요. 지금 금액은 최소 추정입니다.`, true);
      forcedScopeQuestion = '베란다 확장으로 읽었습니다. 단열·창호·바닥 난방까지 포함인지 확인해 주세요. 지금 금액은 최소 추정이라 확인 전에는 견적을 보낼 수 없습니다.';
    } else if (/창틀\s*(?:교체|설치|갈아|바꾸)/.test(wt) && !/샷시|창호\s*(?:교체|전체)|도배|타일|철거|인테리어/.test(wt)) {
      const n = qtyAfter('창틀');
      force('window', n, '짝', `창틀 교체 ${n}짝`,
        '창틀만 교체하는 현장으로 읽어 짝수 기준으로 계산합니다 — 집 전체 창호 공사가 아닙니다. 짝수가 다르면 고쳐 주세요.', true);
    } else if (/방범창\s*(?:설치|시공|교체)/.test(wt) && !otherWork.test(wt)) {
      const n = qtyAfter('방범창');
      force('repair', n, '개소', `방범창 설치 ${n}개`,
        '방범창 설치로 읽어 개수 기준으로 계산합니다 — 창호 전체 공사가 아닙니다. 창 크기에 따라 금액이 달라집니다.', true);
    }
    // 371 상판·수납 공간명 과대 — '욕실 상판'·'세면대 상판'이 욕실·주방
    // 복합(721만), '싱크대 상판'·'싱크대 하부장'·'주방 수납'·'현관 수납장'이
    // 주방 전체(358만), '욕실 수납'이 욕실 전체(389만)로 열렸다.
    else if (/(?:욕실|화장실|세면대)\s*상판/.test(wt)
      && !/변기|도기|타일|올수리|리모델링|도배|철거/.test(wt)) {
      const n = qtyAfter('상판');
      force('repair', n, '개소', `욕실 상판 교체 ${n}개`,
        '욕실 상판만 교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 욕실·주방 전체 공사가 아닙니다. 치수·자재에 따라 금액이 달라지니 확인해 주세요.', true);
    } else if (/(?:싱크대|주방)\s*(?:상판|하부장|상부장)/.test(wt)
      && !isCounterOnlyText(wt) // '주방 상판만 교체'는 카운터 전용 모델(133만) 유지 · 라운드761: '상판만 해주세요'는 정규화된 wt로 봐야 42만 부분수선으로 안 떨어진다
      && !/싱크대\s*(?:교체|전체|통째)|주방\s*(?:공사|리모델링|전체)|도배|타일|욕실|철거|인테리어/.test(wt)) {
      const item = (wt.match(/상판|하부장|상부장/) || ['상판'])[0];
      const n = qtyAfter('상판|하부장|상부장');
      force('repair', n, '개소', `싱크대 ${item} 교체 ${n}개`,
        `싱크대 ${item}만 교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 주방 전체 공사가 아닙니다. 길이·자재에 따라 금액이 크게 달라지니 확인해 주세요.`, true);
    } else if (/(?:대리석\s*상판|인조대리석)/.test(wt)
      && !isCounterOnlyText(text)
      && !/싱크대\s*(?:교체|전체)|주방\s*(?:공사|리모델링)|욕실|도배|타일|철거|인테리어/.test(wt)) {
      const n = qtyAfter('상판|인조대리석');
      force('repair', n, '개소', `대리석 상판 교체 ${n}개`,
        '상판만 교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 치수·자재에 따라 금액이 크게 달라지니 확인해 주세요.', true);
    } else if (/(?:주방|욕실|화장실|현관|베란다|세탁실)\s*수납(?:장)?\s*(?:교체|설치|제작)?/.test(wt)
      && !/싱크대\s*(?:교체|전체|통째)|주방\s*(?:공사|리모델링|전체)|욕실\s*(?:공사|리모델링|올수리)|변기|세면대|타일|도배|철거|올수리|리모델링/.test(wt)) {
      const n = qtyAfter('수납장|수납');
      force('repair', n, '개소', `수납장 교체 ${n}개`,
        '수납장만 교체·설치하는 현장으로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다. 크기·자재에 따라 금액이 달라지니 확인해 주세요.', true);
    }
    // 372 블라인드·커튼 종류 창호 과대 — 암막커튼·롤/허니콤/우드/콤비/
    // 버티컬 블라인드·전동 커튼이 창호 전체(274만)로 열렸다.
    else if (/(?:암막\s*커튼|방염\s*커튼|전동\s*(?:커튼|블라인드)|롤\s*블라인드|허니콤|우드\s*블라인드|콤비\s*블라인드|버티컬|롤스크린|블라인드|커튼)/.test(wt) && !/커튼박스/.test(wt)
      && !/샷시|창호\s*(?:교체|전체)|도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = /커튼/.test(wt) ? '커튼' : '블라인드';
      const n = qtyAfter('커튼|블라인드|롤스크린|허니콤|버티컬');
      force('repair', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치로 읽어 개수 기준으로 계산합니다 — 창호 전체 공사가 아닙니다. 창 크기에 따라 금액이 달라집니다.`, true);
    }
    // 373 가구 제작 미분류 — 소파·침대·헤드보드·책상·식탁·벤치 제작,
    // 행거·옷걸이 설치가 미분류 기본값(264만·174만)으로 열렸다.
    else if (/(?:붙박이\s*소파|소파|침대|헤드보드|책상|식탁|벤치)\s*(?:제작|설치|공사)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = (wt.match(/소파|침대|헤드보드|책상|식탁|벤치/) || ['가구'])[0];
      const n = qtyAfter('소파|침대|헤드보드|책상|식탁|벤치');
      force('carpentry', n, '개소', `${item} 제작 ${n}개`,
        `${item} 제작으로 읽어 개수 기준으로 계산합니다 — 치수·자재에 따라 금액이 크게 달라지니 답사 때 확인해 주세요.`, true);
    } else if (/(?:행거|옷걸이)\s*(?:설치|달아|교체)/.test(wt) && !otherWork.test(wt)) {
      const n = qtyAfter('행거|옷걸이');
      force('repair', n, '개소', `행거 설치 ${n}개`, '행거 설치로 읽어 개수 기준으로 계산합니다.', true);
    }
    // 374 보안·계량 전기 미분류 — CCTV·보안 카메라·화재/가스 경보기·
    // 계량기·두꺼비집·스마트홈이 미분류 기본값(264만)으로 열렸다.
    else if (/(?:cctv|보안\s*카메라|현관\s*카메라|화재\s*경보기|가스\s*경보기|스마트홈|두꺼비집|전기\s*계량기|가스\s*계량기|계량기\s*교체)/i.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = /cctv|카메라/i.test(wt) ? 'CCTV' : /경보기/.test(wt) ? '경보기' : /계량기/.test(wt) ? '계량기' : /두꺼비집/.test(wt) ? '분전함' : '스마트홈';
      const n = qtyAfter('cctv|카메라|경보기|계량기|두꺼비집');
      force('electric', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치·교체로 읽어 개수 기준으로 계산합니다 — 배선 범위에 따라 금액이 달라지니 확인해 주세요.`, true);
    }
    // 375 청소 오독 — '유리 청소'·'창문 청소'가 창호 전체(274만), '간판
    // 청소'·'어닝 청소'가 철거(151만·178만), '덕트 청소'가 주방 전체(358만)로 열렸다.
    else if (/(?:유리|창문|간판|어닝|덕트|닥트|외벽|창틀)\s*청소/.test(wt)
      && !/철거|도배|장판|타일|욕실|주방\s*(?:공사|리모델링)|인테리어|리모델링|샷시/.test(wt)) {
      const item = (wt.match(/유리|창문|간판|어닝|덕트|닥트|외벽|창틀/) || ['청소'])[0];
      force('labor', py || 1, py ? '평' : '명', `${item} 청소`,
        `${item} 청소로 읽었습니다 — 철거·창호 공사가 아니라고 보고 청소 기준으로 계산합니다. 면적·높이에 따라 금액이 달라지니 확인해 주세요.`, true);
    }
    // 376 덕트·환기 기기 — 후드/배기/환기 덕트가 주방 전체(358만),
    // 전열교환기·공기청정기·제습기 설치가 미분류(264만)로 열렸다.
    else if (/(?:후드|배기|환기|주방)\s*(?:덕트|닥트)/.test(wt)
      && !/싱크대\s*(?:교체|전체)|주방\s*(?:공사|리모델링|전체)|도배|타일|욕실|철거|인테리어/.test(wt)) {
      const n = qtyAfter('덕트|닥트');
      force('repair', n, '개소', `덕트 공사 ${n}곳`,
        '덕트 공사만으로 읽어 개소 기준으로 계산합니다 — 주방 전체 공사가 아닙니다. 길이·타공 여부에 따라 금액이 달라지니 확인해 주세요.', true);
    } else if (/(?:전열교환기|공기청정기|제습기)\s*(?:설치|교체)/.test(wt) && !otherWork.test(wt)) {
      const item = (wt.match(/전열교환기|공기청정기|제습기/) || ['기기'])[0];
      const n = qtyAfter('전열교환기|공기청정기|제습기');
      force('electric', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치로 읽어 개수 기준으로 계산합니다 — 타공·배선 범위에 따라 금액이 달라집니다.`, true);
    }
    // 377 계단·다락·지하 미분류 — 계단 공사/설치·나선계단·다락·복층·
    // 지하실·주차장 공사가 미분류 기본값(264만)으로 열렸다.
    else if (/(?:계단\s*(?:공사|설치|제작)|나선\s*계단|철제\s*계단|목재\s*계단|다락(?:방)?\s*공사|복층\s*공사|지하(?:실)?\s*공사|반지하\s*공사|필로티\s*공사|주차장\s*(?:공사|바닥))/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = /계단/.test(wt) ? '계단' : /다락/.test(wt) ? '다락' : /복층/.test(wt) ? '복층' : /주차장/.test(wt) ? '주차장' : '지하';
      force('repair', 1, '개소', `${item} 공사`,
        `${item} 공사로 읽었습니다 — 전문 공사라 규모·자재·구조를 확인해야 금액이 정해집니다. 지금 금액은 최소 추정입니다.`, true);
      forcedScopeQuestion = `${item} 공사로 읽었습니다. 규모와 구조·자재 범위를 확인해 주세요. 지금 금액은 최소 추정이라 확인 전에는 견적을 보낼 수 없습니다.`;
    }
    // 378 부분 공간 기본값 과대 — 거실/다용도실/세탁실 타일(175만),
    // 현관/베란다 도배·주방/욕실/베란다 장판(105~114만), 주방 문(358만)이
    // 공간 전체 기본값으로 열렸다.
    else if (/(?:거실|다용도실|세탁실)\s*타일/.test(wt)
      && !/욕실|화장실|주방|도배|장판|철거|인테리어|리모델링|올수리/.test(wt)) {
      const place = (wt.match(/거실|다용도실|세탁실/) || ['공간'])[0];
      const sqm = place === '거실' ? 12 : 6;
      force('tilewaterproof', sqm, '㎡', `${place} 타일 시공`,
        `${place} 타일만으로 읽어 시공 면적 약 ${sqm}㎡로 추정했습니다 — 실제 면적이 다르면 ㎡를 고쳐 주세요.`, true);
    } else if (/(?:현관|베란다|발코니|복도|계단|창고)\s*도배/.test(wt)
      && !/전체|집\s*전부|장판|마루|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const place = (wt.match(/현관|베란다|발코니|복도|계단|창고/) || ['공간'])[0];
      force('wallpaper', 3, '평', `${place} 도배`,
        `${place}만 도배로 읽어 약 3평으로 추정했습니다 — 집 전체 도배면 전체 평수를 적어 주세요.`, true);
    } else if (/(?:주방|욕실|화장실|베란다|발코니|현관)\s*장판/.test(wt)
      && !/전체|집\s*전부|도배|마루|타일|철거|인테리어|리모델링/.test(wt)) {
      const place = (wt.match(/주방|욕실|화장실|베란다|발코니|현관/) || ['공간'])[0];
      force('wallpaper', 3, '평', `${place} 장판`,
        `${place}만 장판으로 읽어 약 3평으로 추정했습니다 — 집 전체 장판이면 전체 평수를 적어 주세요.`, true);
    } else if (/(?:주방|부엌)\s*문\s*(?:교체|설치)?/.test(wt)
      && !/싱크대|주방\s*(?:공사|리모델링|전체)|도배|타일|욕실|철거|인테리어/.test(wt)) {
      const n = qtyAfter('문');
      force('carpentry', n, '개소', `주방 문 교체 ${n}개`,
        '주방 문만 교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 주방 전체 공사가 아닙니다.', true);
    }
    // 381 욕실 부속 공간명 과대 — '욕조 수전'이 욕실·설비 복합(414만),
    // 욕실 거울·선반·수건걸이·휴지걸이·비데가 욕실 전체(389만), 주방
    // 수건걸이·비데가 주방 전체(358만)로 열렸다.
    else if (/욕조\s*수전/.test(wt)
      && !/욕조\s*(?:교체|설치|철거)|변기|세면대|타일|올수리|리모델링|도배/.test(wt)) {
      const n = qtyAfter('수전');
      force('plumbing', n, '개소', `욕조 수전 교체 ${n}개`,
        '욕조 수전만 교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 욕실 전체 공사가 아닙니다.', true);
    } else if (/(?:욕실|화장실|주방|부엌)\s*(?:거울|선반|수건걸이|휴지걸이|비데)/.test(wt)
      && !/변기|세면대|도기|타일|싱크대|올수리|리모델링|도배|철거/.test(wt)) {
      const item = (wt.match(/거울|선반|수건걸이|휴지걸이|비데/) || ['부속'])[0];
      const n = qtyAfter('거울|선반|수건걸이|휴지걸이|비데');
      force('repair', n, '개소', `${item} 교체 ${n}개`,
        `${item}만 교체·설치하는 현장으로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
    }
    // 382 거울·유리 미분류/창호 과대 — 현관 거울·전신 거울·거울 시공이
    // 미분류(174만·264만), 유리 시공·강화유리가 창호 전체(274만)로 열렸다.
    else if (/(?:현관\s*거울|전신\s*거울|거울\s*(?:시공|설치|제작)|유리\s*시공|강화\s*유리)/.test(wt)
      && !/샷시|창호\s*(?:교체|전체)|도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = /유리/.test(wt) && !/거울/.test(wt) ? '유리' : '거울';
      const n = qtyAfter('거울|유리');
      force('repair', n, '개소', `${item} 시공 ${n}개`,
        `${item} 시공으로 읽어 개수 기준으로 계산합니다 — 창호 전체 공사가 아닙니다. 치수에 따라 금액이 달라지니 확인해 주세요.`, true);
    }
    // 383 가구장 제작 미분류 — 서랍장·옷장·장롱·이불장·현관장·냉장고장·
    // 세탁기장이 미분류(264만), '화장대 교체'가 폐기물(53만)로 열렸다.
    else if (/(?:서랍장|옷장|장롱|이불장|현관장|냉장고장|김치냉장고장|세탁기장|건조기장|화장대)\s*(?:제작|설치|교체|공사)?/.test(wt)
      && /(?:제작|설치|교체|공사|장$|장\s)/.test(wt)
      && !/도배|장판|타일|욕실|주방\s*(?:공사|리모델링)|철거|폐기|인테리어|리모델링/.test(wt)) {
      const item = (wt.match(/서랍장|옷장|장롱|이불장|현관장|김치냉장고장|냉장고장|세탁기장|건조기장|화장대/) || ['가구장'])[0];
      const n = qtyAfter('서랍장|옷장|장롱|이불장|현관장|냉장고장|세탁기장|건조기장|화장대');
      force('carpentry', n, '개소', `${item} 제작 ${n}개`,
        `${item} 제작·교체로 읽어 개수 기준으로 계산합니다 — 치수·자재에 따라 금액이 크게 달라지니 답사 때 확인해 주세요.`, true);
    }
    // 384 함·점검구 미분류 — 계량기함·통신함·단자함·점검구·환기구·
    // 급기구·배기구가 미분류 기본값(264만)으로 열렸다.
    else if (/(?:계량기함|통신함|단자함|점검구|환기구|급기구|배기구)\s*(?:설치|교체|공사)?/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = (wt.match(/계량기함|통신함|단자함|점검구|환기구|급기구|배기구/) || ['설비'])[0];
      const n = qtyAfter('계량기함|통신함|단자함|점검구|환기구|급기구|배기구');
      force(/점검구|환기구|급기구|배기구/.test(item) ? 'repair' : 'electric', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치·교체로 읽어 개수 기준으로 계산합니다 — 배선·타공 범위에 따라 금액이 달라집니다.`, true);
    }
    // 385 센서등·비상등 미분류 — 현관 센서등·센서등·비상등·유도등이
    // 미분류 기본값(174만·264만)으로 열렸다.
    else if (/(?:센서등|비상등|유도등)\s*(?:설치|교체|공사)?/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = (wt.match(/센서등|비상등|유도등/) || ['조명'])[0];
      const n = qtyAfter('센서등|비상등|유도등');
      force('electric', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치·교체로 읽어 개수 기준으로 계산합니다 — 배선 범위에 따라 금액이 달라집니다.`, true);
    }
    // 386 소방 계열 미분류 — 소화기·소화전·스프링클러·소방 공사·감지기·
    // 가스 누설 경보기가 미분류 기본값(264만)으로 열렸다.
    else if (/(?:소화기|소화전|스프링클러|소방\s*(?:공사|설비)|화재\s*수신기|연기\s*감지기|열\s*감지기|감지기|가스\s*누설|일산화탄소\s*경보기)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = (wt.match(/소화기|소화전|스프링클러|소방|화재 수신기|감지기|경보기/) || ['소방'])[0];
      const n = qtyAfter('소화기|소화전|스프링클러|감지기|경보기');
      force('electric', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치로 읽어 개수 기준으로 계산합니다 — 소방 전문 공사라 배관·배선 범위를 확인해야 금액이 정해집니다. 지금 금액은 최소 추정입니다.`, true);
      forcedScopeQuestion = `${item} 설치로 읽었습니다. 소방 설비 범위와 인허가 필요 여부를 확인해 주세요. 지금 금액은 최소 추정이라 확인 전에는 견적을 보낼 수 없습니다.`;
    }
    // 387 열선·보일러실 조명 — 열선 설치·히팅 케이블이 미분류(264만),
    // '보일러실 조명'이 설비·전기 복합(113만)으로 열렸다.
    else if (/(?:열선|히팅\s*케이블)\s*(?:설치|공사|시공)?/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링|동파/.test(wt)) {
      const n = qtyAfter('열선|히팅\\s*케이블');
      force('electric', n, '개소', `열선 설치 ${n}곳`,
        '동파 방지 열선 설치로 읽어 개소 기준으로 계산합니다 — 배관 길이에 따라 금액이 달라지니 확인해 주세요.', true);
    } else if (/보일러실\s*(?:조명|등|전등)/.test(wt) && !/보일러\s*(?:교체|설치)|배관|누수|도배|타일|철거/.test(wt)) {
      const n = qtyAfter('조명|전등');
      force('electric', n, '개소', `조명 교체 ${n}개`,
        '보일러실 조명만 교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 보일러 공사가 아닙니다.', true);
    }
    // 388 바닥재 종류 오독 — PVC·비닐·카펫 타일이 타일·방수(175만),
    // 카펫·러그 시공·셀프 레벨링·콘크리트 바닥이 미분류로 열렸다.
    else if (/(?:pvc\s*타일|비닐\s*타일|카펫\s*타일|타일\s*카펫|카펫\s*시공|러그\s*시공)/i.test(wt)
      && !/도배|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = /카펫|러그/.test(wt) ? '카펫' : '데코타일';
      force('wallpaper', py || '', py ? '평' : '모름', py ? `${py}평 ${item} 시공` : `${item} 시공`,
        py ? `${item} 시공으로 읽어 평수 기준으로 계산합니다 — 타일·방수 공사가 아닙니다. 자재 등급에 따라 금액이 달라집니다.`
          : `${item} 시공으로 읽었습니다 — 몇 평인지 넣으면 금액이 맞아집니다.`, true);
    } else if (/(?:셀프\s*레벨링|콘크리트\s*바닥|시멘트\s*바닥|바닥\s*보강)/.test(wt)
      && !/도배|장판|마루|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = /레벨링/.test(wt) ? '셀프 레벨링' : /보강/.test(wt) ? '바닥 보강' : '바닥 미장';
      force('plaster', py || '', py ? '평' : '모름', py ? `${py}평 ${item}` : item,
        py ? `${item}으로 읽어 평수 기준으로 계산합니다 — 바탕 상태·두께에 따라 금액이 달라지니 확인해 주세요.`
          : `${item}으로 읽었습니다 — 몇 평인지 넣으면 금액이 맞아집니다.`, true);
    }
    // 389 문 종류·방음 bare — 유리문·강화 유리문이 창호 전체(274만),
    // 자동문·접이식 문·자바라 문·층간/벽/천장 방음이 미분류로 열렸다.
    else if (/(?:유리문|강화\s*유리문|자동문|접이식\s*문|자바라\s*문)\s*(?:설치|교체|수리|공사)?/.test(wt)
      && !/샷시|창호\s*(?:교체|전체)|도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = (wt.match(/유리문|자동문|접이식 문|자바라 문/) || ['문'])[0];
      const n = qtyAfter('유리문|자동문|접이식\\s*문|자바라\\s*문');
      force('carpentry', n, '개소', `${item} ${/수리/.test(wt) ? '수리' : '설치'} ${n}개`,
        `${item} ${/수리/.test(wt) ? '수리' : '설치'}로 읽어 개수 기준으로 계산합니다 — 창호 전체 공사가 아닙니다. 크기·자재에 따라 금액이 크게 달라지니 확인해 주세요.`, true);
    } else if (/(?:층간|바닥|벽|천장)\s*방음/.test(wt)
      && !/도배|장판|마루|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      force('repair', py || '', py ? '평' : '모름', py ? `${py}평 방음 시공` : '방음 시공',
        '방음 시공으로 읽었습니다 — 전문 공사라 면적·자재를 확인해야 금액이 정해집니다. 지금 금액은 최소 추정입니다.', true);
      forcedScopeQuestion = '방음 시공으로 읽었습니다. 면적과 자재·범위를 확인해 주세요. 지금 금액은 최소 추정이라 확인 전에는 견적을 보낼 수 없습니다.';
    }
    // 391 후드·신발장·식탁 공간명 과대 — '주방 후드'가 주방 전체(358만),
    // '욕실 신발장'이 욕실 전체(389만), '주방 식탁 제작'이 주방 전체로 열렸다.
    else if (/(?:주방|부엌)\s*후드/.test(wt)
      && !/싱크대|주방\s*(?:공사|리모델링|전체)|도배|타일|욕실|철거|인테리어/.test(wt)) {
      const n = qtyAfter('후드');
      force('repair', n, '개소', `후드 교체 ${n}개`,
        '후드만 교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 주방 전체 공사가 아닙니다.', true);
    } else if (/(?:욕실|화장실)\s*신발장/.test(wt)
      && !/변기|세면대|도기|타일|올수리|리모델링|도배|철거/.test(wt)) {
      const n = qtyAfter('신발장');
      force('carpentry', n, '개소', `신발장 제작 ${n}개`,
        '신발장만 제작·교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 욕실 전체 공사가 아닙니다.', true);
    } else if (/(?:주방|부엌)\s*(?:식탁|소파|책상|벤치)\s*(?:제작|설치|교체)?/.test(wt) && !/식탁등/.test(wt)
      && !/싱크대\s*(?:교체|전체)|주방\s*(?:공사|리모델링|전체)|도배|타일|욕실|철거|인테리어/.test(wt)) {
      const item = (wt.match(/식탁|소파|책상|벤치/) || ['가구'])[0];
      const n = qtyAfter('식탁|소파|책상|벤치');
      force('carpentry', n, '개소', `${item} 제작 ${n}개`,
        `${item} 제작으로 읽어 개수 기준으로 계산합니다 — 주방 전체 공사가 아닙니다. 치수·자재에 따라 금액이 달라집니다.`, true);
    }
    // 392 공간+가구 bare 미분류 — 거실 소파·안방 침대/화장대·작은방 책상·
    // 현관 벤치·시스템 행거가 미분류 기본값(174만·264만)으로 열렸다.
    else if (/(?:거실|안방|작은방|아이방|현관|베란다|옥상|마당|정원|테라스|시스템|드레스룸)\s*(?:소파|침대|책상|식탁|벤치|화장대|행거|가구)/.test(wt)
      && !/도배|장판|타일|욕실|주방\s*(?:공사|리모델링)|철거|인테리어|리모델링/.test(wt)) {
      const item = (wt.match(/소파|침대|책상|식탁|벤치|화장대|행거|가구/) || ['가구'])[0];
      const n = qtyAfter('소파|침대|책상|식탁|벤치|화장대|행거|가구');
      force(item === '행거' ? 'repair' : 'carpentry', n, '개소', `${item} 제작 ${n}개`,
        `${item} 제작·설치로 읽어 개수 기준으로 계산합니다 — 치수·자재에 따라 금액이 크게 달라지니 답사 때 확인해 주세요.`, true);
    }
    // 393 가구 길이(m) 소실 — '붙박이장 제작 3m' 42만, '신발장 2m 제작'
    // 42만 확정, '책장 2m'·'거실장 3m'·'행거 2m' 미분류, '수납장 2m'가
    // 주방(257만)으로 열렸다. 길이를 말하면 m 기준으로 연다.
    else if (/(?:붙박이장|신발장|책장|수납장|거실장|tv장|티비장|행거|옷장|선반)\s*(?:제작|설치|공사)?\s*(\d+(?:\.\d+)?)\s*m/.test(wt)
      && !/도배|장판|타일|욕실|주방\s*(?:공사|리모델링)|철거|인테리어|리모델링/.test(wt)) {
      const item = (wt.match(/붙박이장|신발장|책장|수납장|거실장|tv장|티비장|행거|옷장|선반/) || ['가구'])[0];
      const meters = Number(wt.match(/(\d+(?:\.\d+)?)\s*m/)[1]);
      if (meters >= 0.5 && meters <= 20) {
        force('carpentry', meters, 'm', `${item} 제작 ${meters}m`,
          `${item} 제작으로 읽어 길이 ${meters}m 기준으로 계산합니다 — 자재·내부 구성에 따라 금액이 크게 달라지니 확인해 주세요.`, true);
      }
    }
    // 394 옥상·마당 공사 미분류 — 옥상 공사·루프탑·마당 공사·텃밭이
    // 미분류(264만), '옥상 타일'이 타일 기본 면적(175만)으로 열렸다.
    else if (/(?:옥상\s*(?:공사|정원|텃밭)|루프탑\s*공사|마당\s*공사|텃밭\s*공사|정원\s*공사)/.test(wt)
      && !/도배|장판|욕실|주방|철거|인테리어|리모델링|방수/.test(wt)) {
      const item = /옥상|루프탑/.test(wt) ? '옥상' : /텃밭/.test(wt) ? '텃밭' : /정원/.test(wt) ? '정원' : '마당';
      force('repair', py || '', py ? '평' : '모름', py ? `${py}평 ${item} 공사` : `${item} 공사`,
        `${item} 공사로 읽었습니다 — 전문 공사라 면적·범위를 확인해야 금액이 정해집니다. 지금 금액은 최소 추정입니다.`, true);
      forcedScopeQuestion = `${item} 공사로 읽었습니다. 면적과 공사 범위를 확인해 주세요. 지금 금액은 최소 추정이라 확인 전에는 견적을 보낼 수 없습니다.`;
    } else if (/옥상\s*타일/.test(wt) && !/욕실|주방|도배|철거|인테리어|리모델링/.test(wt)) {
      const sqm = py ? Math.max(10, Math.round(py * 3.3 * 0.85)) : 12;
      force('tilewaterproof', sqm, '㎡', '옥상 타일 시공',
        `옥상 타일 시공으로 읽어 면적 약 ${sqm}㎡로 추정했습니다 — 실제 면적이 다르면 ㎡를 고쳐 주세요.`, true);
    }
    // 395 펜스·토목 미분류 — 펜스·메쉬 펜스·목재/철제 울타리·담벼락·
    // 석축·파일·흙막이가 미분류 기본값(264만)으로 열렸다.
    else if (/(?:메쉬\s*펜스|펜스|목재\s*울타리|철제\s*울타리|담벼락|석축|파일\s*공사|흙막이)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = (wt.match(/펜스|울타리|담벼락|석축|파일|흙막이/) || ['전문 공사'])[0];
      force(/파일|흙막이|석축/.test(item) ? 'groundwork' : 'carpentry', 1, '개소', `${item} 공사`,
        `${item} 공사로 읽었습니다 — 전문 공사라 길이·높이·자재를 확인해야 금액이 정해집니다. 지금 금액은 최소 추정입니다.`, true);
      forcedScopeQuestion = `${item} 공사로 읽었습니다. 길이·높이와 자재 범위를 확인해 주세요. 지금 금액은 최소 추정이라 확인 전에는 견적을 보낼 수 없습니다.`;
    }
    // 396 난방 계열 미분류 — 난방 공사·온돌·바닥 난방·라디에이터·
    // 컨벡터·팬코일·히트펌프·지열이 미분류 기본값(174만·264만)으로 열렸다.
    else if (/(?:난방\s*공사|온돌\s*공사|바닥\s*난방|전기\s*온돌|온수\s*패널|라디에이터|컨벡터|팬코일|히트펌프|지열)/.test(wt)
      && !/도배|장판|마루|타일|욕실|주방|철거|인테리어|리모델링|보일러\s*(?:교체|설치)/.test(wt)) {
      const item = (wt.match(/라디에이터|컨벡터|팬코일|히트펌프|지열|온돌|난방/) || ['난방'])[0];
      const n = qtyAfter('라디에이터|컨벡터|팬코일|히트펌프');
      force('plumbing', /라디에이터|컨벡터|팬코일/.test(item) ? n : (py || ''), /라디에이터|컨벡터|팬코일/.test(item) ? '개소' : (py ? '평' : '모름'),
        /라디에이터|컨벡터|팬코일/.test(item) ? `${item} 설치 ${n}개` : `${item} 공사`,
        `${item} 공사로 읽었습니다 — 전문 공사라 면적·배관 범위를 확인해야 금액이 정해집니다. 지금 금액은 최소 추정입니다.`, true);
      forcedScopeQuestion = `${item} 공사로 읽었습니다. 면적과 배관·기기 범위를 확인해 주세요. 지금 금액은 최소 추정이라 확인 전에는 견적을 보낼 수 없습니다.`;
    }
    // 397 태양광·충전기·발전기·펌프 미분류 — 태양광/태양열·ESS·전기차
    // 충전기·배전반·변압기·발전기·UPS·모터·펌프가 미분류(264만)로 열렸다.
    else if (/(?:태양광|태양열|ess|전기차\s*충전기|완속\s*충전기|급속\s*충전기|충전기\s*설치|배전반|수배전반|변압기|발전기|ups|인버터|모터\s*교체|펌프\s*교체|가압\s*펌프|수중\s*펌프)/i.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = (wt.match(/태양광|태양열|충전기|배전반|변압기|발전기|인버터|모터|펌프/i) || ['전기 설비'])[0];
      const n = qtyAfter('태양광|태양열|충전기|배전반|변압기|발전기|인버터|모터|펌프');
      force(/펌프|모터/.test(item) ? 'plumbing' : 'electric', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치·교체로 읽어 개수 기준으로 계산합니다 — 전문 설비라 용량·배선 범위를 확인해야 금액이 정해집니다. 지금 금액은 최소 추정입니다.`, true);
      forcedScopeQuestion = `${item} 설치로 읽었습니다. 용량과 배선·인허가 범위를 확인해 주세요. 지금 금액은 최소 추정이라 확인 전에는 견적을 보낼 수 없습니다.`;
    }
    // 398 석재·벽돌·블록 미분류 — 화강석·천연석·파벽돌·고벽돌·블록
    // 공사·ALC 블록이 미분류(264만), 유리 블록이 창호(274만)로 열렸다.
    else if (/(?:화강석|천연석|인조석|파벽돌|고벽돌|점토\s*벽돌|시멘트\s*벽돌|alc\s*블록|경량\s*블록|유리\s*블록|유리\s*벽돌|블록\s*(?:공사|쌓기))/i.test(wt)
      && !/도배|장판|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = (wt.match(/화강석|천연석|인조석|파벽돌|고벽돌|벽돌|블록/i) || ['석재'])[0];
      force('repair', py || '', py ? '평' : '모름', py ? `${py}평 ${item} 시공` : `${item} 시공`,
        `${item} 시공으로 읽었습니다 — 전문 공사라 면적·자재를 확인해야 금액이 정해집니다. 지금 금액은 최소 추정입니다.`, true);
      forcedScopeQuestion = `${item} 시공으로 읽었습니다. 면적과 자재 범위를 확인해 주세요. 지금 금액은 최소 추정이라 확인 전에는 견적을 보낼 수 없습니다.`;
    } else if (/모노륨/.test(wt) && !/도배|타일|욕실|주방|철거|인테리어/.test(wt)) {
      force('wallpaper', py || '', py ? '평' : '모름', py ? `${py}평 모노륨 시공` : '모노륨 시공',
        '모노륨(장판) 시공으로 읽어 평수 기준으로 계산합니다 — 몇 평인지 넣으면 금액이 맞아집니다.', true);
    }
    // 401 싱크볼·개수대 공간명 과대 — 주방 싱크볼·개수대가 주방 전체
    // (358만), 욕실 개수대가 욕실·주방 복합(721만)으로 열렸다.
    else if (/(?:주방|부엌|욕실|화장실|세탁|다용도실?)\s*(?:싱크볼|개수대)/.test(wt)
      && !/싱크대\s*(?:교체|전체|통째)|주방\s*(?:공사|리모델링|전체)|욕실\s*(?:공사|리모델링|올수리)|변기|세면대|타일|도배|철거/.test(wt)) {
      const item = /싱크볼/.test(wt) ? '싱크볼' : '개수대';
      const n = qtyAfter('싱크볼|개수대');
      force('repair', n, '개소', `${item} 교체 ${n}개`,
        `${item}만 교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
    }
    // 402 수납장·팬트리·홈바 bare 공간명 — 거실/안방/작은방 수납장이
    // 주방 전체(358만), 주방 팬트리·홈바가 주방 전체, 욕실 팬트리·홈바가
    // 욕실 전체(389만), 현관 팬트리·거실 홈바가 미분류로 열렸다.
    else if (/(?:거실|안방|작은방|아이방)\s*수납장/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const n = qtyAfter('수납장');
      force('repair', n, '개소', `수납장 교체 ${n}개`,
        '수납장만 교체·설치하는 현장으로 읽어 개수 기준으로 계산합니다 — 주방 공사가 아닙니다.', true);
    } else if (/(?:주방|부엌|욕실|화장실|현관|거실|베란다|팬트리|홈바)\s*(?:팬트리|홈바)/.test(wt)
      && !/싱크대\s*(?:교체|전체)|주방\s*(?:공사|리모델링|전체)|욕실\s*(?:공사|리모델링|올수리)|변기|세면대|타일|도배|철거|인테리어/.test(wt)) {
      const item = /홈바/.test(wt) ? '홈바' : '팬트리';
      const n = qtyAfter('팬트리|홈바');
      force('carpentry', n, '개소', `${item} 시공 ${n}개`,
        `${item} 시공으로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다. 치수·자재에 따라 금액이 달라집니다.`, true);
    }
    // 403 아일랜드 과대 — 주방/거실 아일랜드·아일랜드 상판이 주방 전체
    // (358만), 아일랜드 수전이 주방·설비 복합(407만)으로 열렸다.
    else if (/아일랜드\s*수전/.test(wt) && !/싱크대|주방\s*(?:공사|리모델링)|도배|타일|욕실|철거/.test(wt)) {
      const n = qtyAfter('수전');
      force('plumbing', n, '개소', `아일랜드 수전 교체 ${n}개`,
        '아일랜드 수전만 교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 주방 전체 공사가 아닙니다.', true);
    } else if (/(?:주방|거실)?\s*아일랜드(?:\s*상판)?/.test(wt)
      && !/싱크대\s*(?:교체|전체)|주방\s*(?:공사|리모델링|전체)|도배|타일|욕실|철거|인테리어/.test(wt)) {
      const n = qtyAfter('아일랜드');
      force('carpentry', n, '개소', `아일랜드 제작 ${n}개`,
        '아일랜드 제작으로 읽어 개수 기준으로 계산합니다 — 주방 전체 공사가 아닙니다. 치수·상판 자재에 따라 금액이 크게 달라지니 확인해 주세요.', true);
    }
    // 404 식탁등 오독 — '주방 식탁등'이 식탁 제작(목공), '식탁등 설치'가
    // 폐기물(53만), 펜던트등이 미분류(264만)로 열렸다.
    else if (/(?:식탁등|펜던트등|펜던트\s*조명)/.test(wt)
      && !/도배|장판|타일|욕실|주방\s*(?:공사|리모델링)|철거|인테리어|리모델링/.test(wt)) {
      const item = /식탁등/.test(wt) ? '식탁등' : '펜던트등';
      const n = qtyAfter('식탁등|펜던트등');
      force('electric', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치·교체로 읽어 개수 기준으로 계산합니다 — 배선 범위에 따라 금액이 달라집니다.`, true);
    }
    // 405 트랩·환기구·점검구 공간명 과대 — 욕실/주방 트랩·환기구·점검구가
    // 공간 전체(358~389만), 세탁 트랩이 미분류로 열렸다.
    else if (/(?:욕실|화장실|주방|부엌|세탁)\s*(?:트랩|환기구|점검구)/.test(wt)
      && !/변기|세면대|도기|타일|싱크대|올수리|리모델링|도배|철거/.test(wt)) {
      const item = (wt.match(/트랩|환기구|점검구/) || ['부속'])[0];
      const n = qtyAfter('트랩|환기구|점검구');
      force(item === '트랩' ? 'plumbing' : 'repair', n, '개소', `${item} 교체 ${n}개`,
        `${item}만 교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
    }
    // 406 실리콘·코킹 공간명 과대 — 욕실 실리콘·코킹이 욕실 전체(389만),
    // 타일 코킹이 타일·방수(175만)로 열렸다.
    else if (/(?:욕실|화장실)\s*(?:실리콘|코킹)|타일\s*코킹/.test(wt)
      && !/타일\s*(?:시공|교체)|변기|세면대|올수리|리모델링|도배|철거/.test(wt)) {
      force('repair', 1, '개소', '실리콘·코킹 시공 1곳',
        '실리콘·코킹 시공만으로 읽어 1곳 기준으로 계산합니다 — 범위가 넓으면 개소수를 고쳐 주세요.', true);
    }
    // 407 문 부속 공간명 과대 — 욕실 손잡이·경첩·문선·몰딩·걸레받이가
    // 욕실 전체(389만), 싱크대 손잡이가 주방 전체(358만), 문 스토퍼·
    // 현관 문선이 미분류로 열렸다.
    else if (/(?:욕실|화장실)\s*(?:손잡이|경첩|문선|몰딩|걸레받이)|싱크대\s*손잡이/.test(wt)
      && !/변기|세면대|도기|타일|싱크대\s*(?:교체|전체)|올수리|리모델링|도배|철거/.test(wt)) {
      const item = (wt.match(/손잡이|경첩|문선|몰딩|걸레받이/) || ['부속'])[0];
      const n = qtyAfter('손잡이|경첩|문선|몰딩|걸레받이');
      force('carpentry', n, '개소', `${item} 교체 ${n}개`,
        `${item}만 교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
    } else if (/(?:문\s*스토퍼|현관\s*문선)/.test(wt) && !otherWork.test(wt)) {
      const item = /스토퍼/.test(wt) ? '도어 스토퍼' : '문선';
      const n = qtyAfter('스토퍼|문선');
      force('carpentry', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치로 읽어 개수 기준으로 계산합니다.`, true);
    }
    // 408 에어컨 대수 제목 — '에어컨 3대 설치'가 부분 수선으로 나가던 제목 오표기.
    else if (/에어컨\s*(\d+)\s*대\s*(?:설치|이전)/.test(wt)
      && !/철거|도배|장판|타일|욕실|주방|인테리어|리모델링/.test(wt)) {
      const n = Number(wt.match(/에어컨\s*(\d+)\s*대/)[1]);
      if (n >= 1 && n <= 20) {
        force('repair', n, '개소', `에어컨 설치 ${n}대`,
          `에어컨 ${n}대 설치로 읽어 대수 기준으로 계산합니다 — 배관 길이에 따라 금액이 달라지니 확인해 주세요.`, true);
      }
    }
    // 411 욕실 샤워부스·파티션·해바라기샤워·온풍기 공간명 과대 — 샤워부스·
    // 해바라기샤워·온풍기가 욕실 전체(389만), 파티션이 욕실·문·몰딩 복합
    // (657만)으로 열렸다.
    else if (/(?:욕실|화장실)?\s*(?:샤워부스|샤워\s*파티션|해바라기\s*샤워|욕실\s*온풍기)|(?:욕실|화장실)\s*파티션/.test(wt)
      && !/변기|세면대|도기|타일|올수리|리모델링|도배|철거|인테리어/.test(wt)) {
      const item = /온풍기/.test(wt) ? '욕실 온풍기' : /해바라기/.test(wt) ? '해바라기샤워' : /파티션/.test(wt) ? '샤워 파티션' : '샤워부스';
      const n = qtyAfter('샤워부스|파티션|샤워|온풍기');
      force(item === '욕실 온풍기' ? 'electric' : 'repair', n, '개소', item === '샤워부스' ? `샤워부스만 설치 ${n}개` : `${item} 설치 ${n}개`,
        `${item}만 설치·교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 욕실 전체 공사가 아닙니다.`, true);
    }
    // 412 주방 가전 공간명·bare 과대 — 인덕션·가스레인지·쿡탑·식기세척기·
    // 정수기·음식물처리기·렌지후드가 주방 전체(358만)로 열렸다.
    else if (/(?:주방|부엌)?\s*(?:인덕션|가스레인지|쿡탑|식기세척기|정수기|음식물처리기|렌지후드)/.test(wt)
      && !/싱크대\s*(?:교체|전체|통째)|주방\s*(?:공사|리모델링|전체)|도배|타일|욕실|철거|인테리어/.test(wt)) {
      const item = (wt.match(/인덕션|가스레인지|쿡탑|식기세척기|정수기|음식물처리기|렌지후드/) || ['가전'])[0];
      const n = qtyAfter('인덕션|가스레인지|쿡탑|식기세척기|정수기|음식물처리기|렌지후드');
      force('repair', n, '개소', `${item} 설치 ${n}개`,
        `${item}만 설치·교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 주방 전체 공사가 아닙니다. 배관·전기 연결 범위에 따라 금액이 달라집니다.`, true);
    }
    // 413 거실 TV 벽걸이 철거 오독·아트월·TV장 미분류 — 벽걸이 TV 설치가
    // 철거(178만), 아트월·TV장이 미분류(264만)로 열렸다.
    else if (/(?:tv|티비)\s*벽걸이|벽걸이\s*(?:tv|티비)/i.test(wt)
      && !/철거|해체|도배|장판|타일|욕실|주방|인테리어|리모델링/.test(wt)) {
      const n = qtyAfter('벽걸이');
      force('repair', n, '개소', `TV 벽걸이 설치 ${n}개`,
        'TV 벽걸이 설치로 읽어 개수 기준으로 계산합니다 — 벽 보강이 필요하면 금액이 달라집니다.', true);
    } else if (/(?:거실\s*)?(?:아트월|tv장|티비장)/i.test(wt)
      && !/도배|장판|마루|타일|욕실|주방|철거|뜯|해체|제거|인테리어|리모델링/.test(wt)) {
      const item = /아트월/.test(wt) ? '아트월' : 'TV장';
      const n = qtyAfter('아트월|tv장|티비장');
      force('carpentry', n, '개소', `${item} 시공 ${n}개`,
        `${item} 시공으로 읽어 개수 기준으로 계산합니다 — 자재·치수에 따라 금액이 크게 달라지니 확인해 주세요.`, true);
    }
    // 414 빨래건조대 미분류·창문 방충망 창호 과대 — 빨래건조대가 미분류
    // (174만), 창문 방충망이 창호 전체(274만)로 열렸다.
    else if (/빨래\s*건조대|건조대\s*(?:설치|교체)/.test(wt) && !otherWork.test(wt)) {
      const n = qtyAfter('건조대');
      force('repair', n, '개소', `빨래건조대 설치 ${n}개`,
        '빨래건조대 설치로 읽어 개수 기준으로 계산합니다.', true);
    } else if (/(?:창문|창|베란다|거실|안방|작은방)\s*방충망/.test(wt)
      && !/샷시|창호\s*(?:교체|전체)|도배|타일|욕실|주방|철거|인테리어/.test(wt)) {
      const n = qtyAfter('방충망');
      force('repair', n, '개소', `방충망 교체 ${n}개`,
        '방충망만 교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 창호 전체 교체가 아닙니다.', true);
    }
    // 415 파우더룸 화장대·아이방 책장·침대 프레임 미분류(264만).
    else if (/(?:파우더룸|드레스룸)\s*화장대|(?:아이방|작은방|안방|거실)\s*책장|침대\s*프레임/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = /화장대/.test(wt) ? '화장대' : /책장/.test(wt) ? '책장' : '침대 프레임';
      const n = qtyAfter('화장대|책장|프레임');
      force('carpentry', n, '개소', `${item} 제작 ${n}개`,
        `${item} 제작으로 읽어 개수 기준으로 계산합니다 — 치수·자재에 따라 금액이 달라집니다.`, true);
    }
    // 416 현관 중문·도어락 제목·규모 오표기 — 중문이 부분 수선, 도어락이
    // 목공 m 규모로 나가던 것.
    else if (/(?:현관\s*)?중문/.test(wt)
      && !/도배|장판|타일|욕실|화장실|주방|철거|인테리어|리모델링|올수리|신발장|필름|시트지/.test(wt)) {
      const n = qtyAfter('중문');
      force('repair', n, '개소', `중문 설치 ${n}개`,
        '중문 설치로 읽어 개수 기준으로 계산합니다 — 형태·자재에 따라 금액이 크게 달라지니 확인해 주세요.', true);
    } else if (/(?:현관\s*)?도어락/.test(wt) && !otherWork.test(wt)) {
      const n = qtyAfter('도어락');
      force('repair', n, '개소', `도어락 설치 ${n}개`,
        '도어락 설치·교체로 읽어 개수 기준으로 계산합니다.', true);
    }
    // 417 거실 거울 미분류·선반 공간명 규모 오표기 — 거실 거울이 미분류
    // (264만), 거실·안방·현관·세탁실 선반이 목공 m 규모로 열렸다.
    else if (/(?:거실|안방|작은방|아이방|드레스룸)\s*거울/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const n = qtyAfter('거울');
      force('repair', n, '개소', `거울 시공 ${n}개`,
        '거울만 시공하는 현장으로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.', true);
    } else if (/(?:거실|안방|작은방|아이방|현관|세탁실|베란다|다용도실|창고)\s*선반/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const n = qtyAfter('선반');
      force('carpentry', n, '개소', `선반 제작 ${n}개`,
        '선반 제작으로 읽어 개수 기준으로 계산합니다 — 길이·자재에 따라 금액이 달라집니다.', true);
    }
    // 418 수도배관 도배 오독('수도배관' 속 '도배' 부분 문자열이 원인)·에어컨 단내림 철거 오독 — 수도배관 교체가
    // 도배(105만), 단내림(천장 목공)이 철거(178만)로 열렸다.
    else if (/수도\s*배관/.test(wt) && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt.replace(/수도배관/g, ''))) {
      force('plumbing', 1, '개소', '수도배관 교체 1곳',
        '수도배관 교체로 읽어 1곳 기준으로 계산합니다 — 배관 길이에 따라 금액이 크게 달라지니 확인해 주세요.', true);
    } else if (/단내림/.test(wt) && !/철거|해체|도배|장판|타일|욕실|주방|인테리어/.test(wt)) {
      const n = qtyAfter('단내림');
      force('carpentry', n, '개소', `에어컨 단내림 ${n}개`,
        '에어컨 단내림(천장 목공)으로 읽어 개수 기준으로 계산합니다 — 철거가 아닙니다.', true);
    }
    // 421 미닫이문·여닫이문 bare 미분류(264만).
    else if (/(?:미닫이문|여닫이문|미닫이\s*도어|여닫이\s*도어)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링|필름/.test(wt)) {
      const item = /미닫이/.test(wt) ? '미닫이문' : '여닫이문';
      const n = qtyAfter('미닫이문|여닫이문|도어');
      force('carpentry', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치·교체로 읽어 개수 기준으로 계산합니다 — 자재에 따라 금액이 달라집니다.`, true);
    }
    // 422 번호키·월패드 미분류(264만).
    else if (/(?:번호키|월패드)/.test(wt) && !otherWork.test(wt)) {
      const item = /월패드/.test(wt) ? '월패드' : '번호키';
      const n = qtyAfter('번호키|월패드');
      force(item === '월패드' ? 'electric' : 'repair', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치·교체로 읽어 개수 기준으로 계산합니다.`, true);
    }
    // 423 등박스 미분류·커튼박스 커튼 오독 — 등박스가 미분류(264만),
    // 커튼박스(천장 목공)가 커튼 설치로 열렸다.
    else if (/(?:등박스|커튼박스)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = /커튼박스/.test(wt) ? '커튼박스' : '등박스';
      const n = qtyAfter('등박스|커튼박스');
      force('carpentry', n, '개소', `${item} 시공 ${n}개`,
        `${item} 시공(천장 목공)으로 읽어 개수 기준으로 계산합니다 — 커튼·조명 자체가 아닙니다.`, true);
    }
    // 424 공간 천장 과대·미분류 — 욕실 천장 389만·주방 천장 358만·
    // 거실 천장 미분류 264만.
    else if (/(?:욕실|화장실|주방|부엌|거실|안방|작은방|아이방|현관|베란다)\s*천장/.test(wt)
      && !/돔천장|우물|변기|세면대|싱크대|타일|도배|장판|철거|인테리어|리모델링|올수리/.test(wt)) {
      const place = (wt.match(/욕실|화장실|주방|부엌|거실|안방|작은방|아이방|현관|베란다/) || [''])[0];
      force('carpentry', 1, '개소', `${place} 천장 공사 1곳`,
        `${place} 천장만 공사하는 현장으로 읽어 1곳 기준으로 계산합니다 — 공간 전체 공사가 아닙니다. 면적·자재에 따라 금액이 달라집니다.`, true);
    }
    // 425 욕실 바닥타일 과대·주방 벽타일 규모 미정 — 바닥타일만인데 욕실
    // 313만, 벽타일은 규모 모름 160만으로 열렸다.
    else if (/(?:욕실|화장실)\s*바닥\s*타일/.test(wt)
      && !/변기|세면대|도기|올수리|리모델링|도배|철거|인테리어/.test(wt)) {
      const sqm = Number((wt.match(/(\d+(?:\.\d+)?)\s*(?:㎡|m2|제곱)/) || [])[1]) || 4;
      force('tilewaterproof', sqm, '㎡', `욕실 바닥타일 시공 ${sqm === 4 ? '약 ' : ''}${sqm}㎡`,
        '욕실 바닥타일만 시공하는 현장으로 읽었습니다 — 욕실 전체 공사가 아닙니다. 실제 면적이 다르면 고쳐 주세요.', true);
    } else if (/(?:주방|부엌)\s*벽\s*타일/.test(wt)
      && !/싱크대\s*(?:교체|전체)|주방\s*(?:공사|리모델링|전체)|도배|철거|인테리어/.test(wt)) {
      const sqm = Number((wt.match(/(\d+(?:\.\d+)?)\s*(?:㎡|m2|제곱)/) || [])[1]) || 6;
      force('tilewaterproof', sqm, '㎡', `주방 벽타일 시공 ${sqm === 6 ? '약 ' : ''}${sqm}㎡`,
        '주방 벽타일만 시공하는 현장으로 읽었습니다 — 주방 전체 공사가 아닙니다. 실제 면적이 다르면 고쳐 주세요.', true);
    }
    // 426 페인트 제목 오표기 — 외벽·담장·현관문·방문 페인트가 부분 수선
    // 제목으로 나갔다.
    else if (/(?:외벽|담장|현관문|방문|대문|옥상|베란다)\s*(?:페인트|도장)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링|방수/.test(wt)) {
      const place = (wt.match(/외벽|담장|현관문|방문|대문|옥상|베란다/) || [''])[0];
      force('film', py ? py * 3.3 : 10, '㎡', py ? `${place} 페인트 ${py}평` : `${place} 페인트 약 10㎡`,
        `${place} 페인트·도장으로 읽어 면적 기준으로 계산합니다 — 실제 면적이 다르면 고쳐 주세요.`, true);
    }
    // 427 곰팡이 제거·결로 단열 제목 오표기 — 부분 수선·목공 m 규모.
    else if (/곰팡이\s*(?:제거|처리|청소)/.test(wt) && !/도배|장판|타일|욕실|주방|철거|인테리어/.test(wt)) {
      force('repair', '', '모름', '곰팡이 제거',
        '곰팡이 제거로 읽었습니다 — 범위를 모르니 규모를 확인해 주세요.', true);
    } else if (/결로/.test(wt) && /단열/.test(wt) && !/도배|장판|타일|욕실|주방|철거|인테리어/.test(wt)) {
      force('repair', '', '모름', '결로 단열 공사',
        '결로 단열 공사로 읽었습니다 — 벽 면적을 모르니 규모를 확인해 주세요.', true);
    }
    // 428 주방·욕실 도배 규모 미정 — 부분 공간인데 규모 모름 105만.
    else if (trade === 'wallpaper' && !py && /(?:주방|부엌|욕실|화장실)\s*(?:도배|벽지)/.test(wt)
      && !/싱크대|변기|세면대|타일|철거|인테리어|리모델링|전체/.test(wt)) {
      const place = /주방|부엌/.test(wt) ? '주방' : '욕실';
      const est = place === '주방' ? 4 : 3;
      force('wallpaper', est, '평', `${place} 도배 약 ${est}평`,
        `${place}만 도배하는 현장으로 읽어 약 ${est}평으로 추정했습니다 — 집 전체면 전체 평수를 적어 주세요.`, true);
    }
    // 431 키큰장·베란다 창고 bare 미분류(264만).
    else if (/(?:키큰장|베란다\s*창고|다용도실\s*창고)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = /키큰장/.test(wt) ? '키큰장' : '베란다 창고';
      const n = qtyAfter('키큰장|창고');
      force('carpentry', n, '개소', `${item} 제작 ${n}개`,
        `${item} 제작으로 읽어 개수 기준으로 계산합니다 — 치수·자재에 따라 금액이 달라집니다.`, true);
    }
    // 432 다락 사다리·옥상 난간·현관 디딤석 미분류(174~264만).
    else if (/(?:다락\s*사다리|옥상\s*난간|현관\s*디딤석|디딤석)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = /사다리/.test(wt) ? '다락 사다리' : /난간/.test(wt) ? '옥상 난간' : '디딤석';
      const n = qtyAfter('사다리|난간|디딤석');
      force('repair', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치로 읽어 개수 기준으로 계산합니다 — 자재에 따라 금액이 달라집니다.`, true);
    }
    // 433 카페 카운터·테이블·사무실 책상 미분류(287만).
    else if (/(?:카페|상가|매장)\s*(?:카운터|테이블)|사무실\s*(?:책상|테이블)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링|원상복구/.test(wt)) {
      const item = /카운터/.test(wt) ? '카운터' : /책상/.test(wt) ? '책상' : '테이블';
      const n = qtyAfter('카운터|테이블|책상');
      force('carpentry', n, '개소', `${item} 제작 ${n}개`,
        `${item} 제작으로 읽어 개수 기준으로 계산합니다 — 치수·자재에 따라 금액이 크게 달라지니 확인해 주세요.`, true);
    }
    // 434 상가 간판 철거 오독·셔터 미분류 — 간판 제작·설치가 철거(178만),
    // 상가·창고 셔터가 미분류(264~287만)로 열렸다.
    else if (/(?:상가|매장|카페|가게)?\s*간판/.test(wt)
      && !/철거|해체|떼어|제거|도배|타일|욕실|주방|인테리어|원상복구/.test(wt)) {
      const n = qtyAfter('간판');
      force('repair', n, '개소', `간판 설치 ${n}개`,
        '간판 제작·설치로 읽어 개수 기준으로 계산합니다 — 철거가 아닙니다. 크기·조명에 따라 금액이 크게 달라지니 확인해 주세요.', true);
    } else if (/(?:상가|창고|매장|차고)\s*셔터/.test(wt)
      && !/철거|해체|도배|타일|욕실|주방|인테리어|원상복구/.test(wt)) {
      const n = qtyAfter('셔터');
      force('repair', n, '개소', `셔터 설치 ${n}개`,
        '셔터 설치·교체로 읽어 개수 기준으로 계산합니다 — 크기에 따라 금액이 크게 달라지니 확인해 주세요.', true);
    }
    // 435 화장실·욕실 칸막이 복합 과대 — 칸막이만인데 욕실·문·몰딩 복합
    // 517만(2칸 816만)으로 열렸다.
    else if (/(?:화장실|욕실)\s*칸막이/.test(wt)
      && !/변기|세면대|도기|타일|올수리|리모델링|도배|철거|인테리어/.test(wt)) {
      const kan = Number((wt.match(/칸막이\s*(\d+)\s*칸/) || [])[1]) || 0;
      const meters = kan ? kan * 1.5 : 3;
      force('carpentry', meters, 'm', `화장실 칸막이 약 ${meters}m`,
        `화장실 칸막이만 시공하는 현장으로 읽어 약 ${meters}m로 추정했습니다 — 욕실 전체 공사가 아닙니다. 실제 길이가 다르면 고쳐 주세요.`, true);
    }
    // 436 공간 문 미분류 — 다용도실·세탁실·창고·베란다 문이 미분류
    // (174~264만)로 열렸다.
    else if (/(?:다용도실|세탁실|창고|베란다|드레스룸|팬트리)\s*문/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링|필름/.test(wt)) {
      const place = (wt.match(/다용도실|세탁실|창고|베란다|드레스룸|팬트리/) || [''])[0];
      const n = qtyAfter('문');
      force('carpentry', n, '개소', `${place} 문 설치 ${n}개`,
        `${place} 문 설치·교체로 읽어 개수 기준으로 계산합니다.`, true);
    }
    // 437 공간 확장 미분류·과대 — 거실·방 확장이 미분류(264만), 욕실·주방
    // 확장이 공간 전체(358~389만)로 열렸다. 확장은 구조 확인이 먼저다.
    else if (/(?:거실|안방|작은방|아이방|욕실|화장실|주방|부엌|방)\s*확장/.test(wt)
      && !/도배|장판|타일|철거|인테리어|리모델링|올수리|싱크대|변기|세면대/.test(wt)) {
      const place = (wt.match(/거실|안방|작은방|아이방|욕실|화장실|주방|부엌|방/) || [''])[0];
      force('carpentry', '', '모름', `${place} 확장 공사`,
        `${place} 확장 공사로 읽었습니다 — 구조·단열·창호 범위를 모르니 규모를 확인해 주세요. 공간 전체 리모델링이 아닙니다.`, true);
    }
    // 438 주차장 차선 제목 오표기 — 부분 수선 제목으로 나갔다.
    else if (/주차장\s*차선|차선\s*(?:도색|공사|시공)/.test(wt)
      && !/철거|도배|타일|욕실|주방|인테리어/.test(wt)) {
      force('repair', '', '모름', '주차장 차선 도색',
        '주차장 차선 도색으로 읽었습니다 — 면적을 모르니 규모를 확인해 주세요.', true);
    }
    // 442 욕실 수건장·슬라이딩장, 주방 키큰장·조리대 공간명 과대 — 품목
    // 하나가 욕실 전체(389만)·주방 전체(358만)로 열렸다.
    else if (/(?:욕실|화장실)\s*(?:수건장|슬라이딩장)|(?:주방|부엌)\s*(?:키큰장|조리대)/.test(wt)
      && !/변기|세면대|도기|타일|싱크대\s*(?:교체|전체)|올수리|리모델링|도배|철거|인테리어/.test(wt)) {
      const item = (wt.match(/수건장|슬라이딩장|키큰장|조리대/) || ['수납'])[0];
      const n = qtyAfter('수건장|슬라이딩장|키큰장|조리대');
      force('carpentry', n, '개소', `${item} 제작 ${n}개`,
        `${item}만 제작·교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다. 치수·자재에 따라 금액이 달라집니다.`, true);
    }
    // 443 상업 공간 거울 미분류 — 미용실·헬스장·댄스학원·필라테스 거울이
    // 미분류(264~287만)로 열렸다.
    else if (/(?:미용실|헬스장|댄스학원|필라테스|요가원|네일샵|피부샵|사무실|학원|카페|상가)\s*거울/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링|원상복구/.test(wt)) {
      const n = qtyAfter('거울');
      force('repair', n, '개소', `거울 시공 ${n}개`,
        '거울만 시공하는 현장으로 읽어 개수 기준으로 계산합니다 — 크기에 따라 금액이 크게 달라지니 확인해 주세요.', true);
    }
    // 444 벽난로·온풍기·벽걸이 선풍기 — 벽난로·온풍기가 미분류(264만),
    // 벽걸이 선풍기가 철거(178만)로 열렸다.
    else if (/(?:벽난로|온풍기|벽걸이\s*선풍기|산업용\s*선풍기)/.test(wt)
      && !/철거|해체|도배|장판|타일|욕실|주방|인테리어|리모델링/.test(wt)) {
      const item = /벽난로/.test(wt) ? '벽난로' : /온풍기/.test(wt) ? '온풍기' : '벽걸이 선풍기';
      const n = qtyAfter('벽난로|온풍기|선풍기');
      force('electric', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치로 읽어 개수 기준으로 계산합니다 — 철거가 아닙니다. 연도·전기 용량에 따라 금액이 달라집니다.`, true);
    }
    // 445 간접등·무드등·펜던트 공간명 과대 — 간접등·무드등이 미분류(264만),
    // 주방 펜던트가 주방 전체(358만)로 열렸다.
    else if (/(?:간접등|무드등|펜던트(?:등)?)/.test(wt)
      && !/도배|장판|타일|욕실|철거|인테리어|리모델링|싱크대/.test(wt)) {
      const item = /무드등/.test(wt) ? '무드등' : /펜던트/.test(wt) ? '펜던트등' : '간접등';
      const n = qtyAfter('간접등|무드등|펜던트');
      force('electric', n, '개소', `${item} 설치 ${n}개`,
        `${item}만 설치·교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
    }
    // 446 부분 공간 마루 전체 과대 — 현관·주방·욕실·베란다 마루가 집 전체
    // 마루(351만)로 열렸다 (장판 부분 공간 전례).
    else if (/(?:현관|주방|부엌|욕실|화장실|베란다|세탁실|다용도실)\s*마루/.test(wt)
      && !/도배|장판|타일|철거|인테리어|리모델링|전체|싱크대|변기/.test(wt)) {
      const place = (wt.match(/현관|주방|부엌|욕실|화장실|베란다|세탁실|다용도실/) || [''])[0];
      const est = place === '현관' ? 2 : place === '욕실' || place === '화장실' ? 2 : 4;
      force('wallpaper', est, '평', `${place} 마루 약 ${est}평`,
        `${place}만 마루 시공하는 현장으로 읽어 약 ${est}평으로 추정했습니다 — 집 전체가 아닙니다. 실제 면적이 다르면 고쳐 주세요.`, true);
    }
    // 447 상가 어닝 철거 오독·차양·그늘막·캐노피 미분류 — 상가 어닝이
    // 철거(184만), 차양·그늘막·캐노피가 미분류(174~287만)로 열렸다.
    else if (/(?:어닝|차양|그늘막|캐노피)/.test(wt)
      && !/철거|해체|떼어|제거|도배|타일|욕실|주방|인테리어|원상복구/.test(wt)) {
      const item = /캐노피/.test(wt) ? '캐노피' : /그늘막/.test(wt) ? '그늘막' : /차양/.test(wt) ? '차양' : '어닝';
      const n = qtyAfter('어닝|차양|그늘막|캐노피');
      force('repair', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치로 읽어 개수 기준으로 계산합니다 — 철거가 아닙니다. 크기에 따라 금액이 크게 달라지니 확인해 주세요.`, true);
    }
    // 448 환풍기·덕트 공간명 과대 — 세탁실·벽 환풍기가 미분류(264만),
    // 창문 환풍기가 창호(274만), 욕실 덕트가 욕실 전체(389만), 덕트 공사가
    // 주방 전체(358만)로 열렸다.
    else if (/(?:세탁실|다용도실|창문|벽|거실|안방)\s*환풍기|(?:욕실|화장실)\s*덕트|덕트\s*(?:공사|설치|시공)/.test(wt)
      && !/변기|세면대|타일|올수리|리모델링|도배|철거|인테리어|싱크대/.test(wt)) {
      const item = /덕트/.test(wt) ? '덕트 공사' : '환풍기';
      const n = qtyAfter('환풍기|덕트');
      force('electric', n, '개소', item === '덕트 공사' ? `덕트 공사 ${n}곳` : `환풍기 교체 ${n}개`,
        `${item}만 공사하는 현장으로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다. 배관 길이에 따라 금액이 달라집니다.`, true);
    }
    // 451 유리 파티션·회의실 파티션 제목 오표기 — 목공·문·몰딩으로 나가던 것.
    else if (/(?:유리\s*파티션|회의실\s*파티션|사무실\s*파티션)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링|원상복구/.test(wt)) {
      const meters = Number((wt.match(/(\d+(?:\.\d+)?)\s*m(?![a-z])/) || [])[1]) || 3;
      force('carpentry', meters, 'm', `유리 파티션 약 ${meters}m`,
        `유리 파티션만 시공하는 현장으로 읽어 약 ${meters}m로 추정했습니다 — 실제 길이가 다르면 고쳐 주세요.`, true);
    }
    // 452 상업 칸막이 제목 오표기 — 학원·사무실·식당 칸막이가 목공·문·몰딩
    // 제목으로 나가고 길이 확인 안내가 없었다.
    else if (/(?:학원|사무실|식당|병원|카페|상가|스터디카페|회의실)\s*칸막이/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링|원상복구|보수|수리|부분/.test(wt)) {
      const meters = Number((wt.match(/(\d+(?:\.\d+)?)\s*m(?![a-z])/) || [])[1]) || 6;
      force('carpentry', meters, 'm', `칸막이 시공 약 ${meters}m`,
        `칸막이만 시공하는 현장으로 읽어 약 ${meters}m로 추정했습니다 — 실제 길이가 다르면 고쳐 주세요.`, true);
    }
    // 453 데크 제목 오표기 — 마당·테라스·옥상·루프탑 데크가 목공·문·몰딩
    // 제목으로 나가고 면적 확인 안내가 없었다.
    else if (/(?:마당|테라스|옥상|루프탑|베란다|상가|카페)?\s*데크/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링|원상복구/.test(wt)) {
      const sqm = Number((wt.match(/(\d+(?:\.\d+)?)\s*(?:㎡|m2|제곱)/) || [])[1]) || 10;
      force('carpentry', sqm, '㎡', `데크 시공 약 ${sqm}㎡`,
        `데크만 시공하는 현장으로 읽어 약 ${sqm}㎡로 추정했습니다 — 실제 면적·자재가 다르면 고쳐 주세요.`, true);
    }
    // 454 잔디·주차장 포장·자갈·디딤돌 미분류(264만).
    else if (/(?:잔디|주차장\s*(?:블록\s*)?포장|자갈|디딤돌|보도블록)/.test(wt)
      && !/철거|도배|타일|욕실|주방|인테리어|리모델링/.test(wt)) {
      const item = /잔디/.test(wt) ? '잔디 시공' : /자갈/.test(wt) ? '자갈 깔기' : /디딤돌/.test(wt) ? '디딤돌 시공' : '블록 포장';
      force('repair', '', '모름', item,
        `${item}으로 읽었습니다 — 면적을 모르니 규모를 확인해 주세요.`, true);
    }
    // 455 연못·분수·징검다리·카페 테라스 미분류(264~287만).
    else if (/(?:연못|분수|징검다리|카페\s*테라스|테라스\s*공사)/.test(wt)
      && !/철거|도배|타일|욕실|주방|인테리어|리모델링|원상복구/.test(wt)) {
      const item = /연못/.test(wt) ? '연못 공사' : /분수/.test(wt) ? '분수 설치' : /징검다리/.test(wt) ? '징검다리 시공' : '테라스 공사';
      force('repair', '', '모름', item,
        `${item}으로 읽었습니다 — 규모를 모르니 확인해 주세요. 전문 공사일 수 있습니다.`, true);
    }
    // 456 방화문·도어클로저 제목·개수 소실 — 방화문이 목공·문·몰딩 제목,
    // 도어클로저 3개가 1개 값(42만)으로 열렸다.
    else if (/(?:방화문|도어클로저|도어\s*클로저)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = /클로저/.test(wt) ? '도어클로저' : '방화문';
      const n = qtyAfter('방화문|도어클로저|클로저');
      force('carpentry', n, '개소', `${item} 교체 ${n}개`,
        `${item} 교체로 읽어 개수 기준으로 계산합니다 — 규격에 따라 금액이 달라집니다.`, true);
    }
    // 457 파라솔 미분류(264만).
    else if (/파라솔/.test(wt) && !otherWork.test(wt)) {
      const n = qtyAfter('파라솔');
      force('repair', n, '개소', `파라솔 설치 ${n}개`,
        '파라솔 설치로 읽어 개수 기준으로 계산합니다 — 크기에 따라 금액이 달라집니다.', true);
    }
    // 458 부분 공간 장판·바닥타일 규모 — 세탁실·다용도실 장판이 114만,
    // 주방·거실 바닥타일이 규모 미정 160~175만으로 열렸다.
    else if (/(?:세탁실|다용도실)\s*장판/.test(wt)
      && !/도배|타일|욕실|주방|철거|인테리어|리모델링|전체/.test(wt)) {
      const place = /세탁실/.test(wt) ? '세탁실' : '다용도실';
      force('wallpaper', 3, '평', `${place} 장판 약 3평`,
        `${place}만 장판 시공하는 현장으로 읽어 약 3평으로 추정했습니다 — 실제 면적이 다르면 고쳐 주세요.`, true);
    } else if (/(?:주방|부엌|거실)\s*바닥\s*타일/.test(wt)
      && !/싱크대|도배|철거|인테리어|리모델링|전체/.test(wt)) {
      const place = /거실/.test(wt) ? '거실' : '주방';
      const sqm = Number((wt.match(/(\d+(?:\.\d+)?)\s*(?:㎡|m2|제곱)/) || [])[1]) || (place === '거실' ? 12 : 8);
      force('tilewaterproof', sqm, '㎡', `${place} 바닥타일 시공 약 ${sqm}㎡`,
        `${place} 바닥타일만 시공하는 현장으로 읽어 약 ${sqm}㎡로 추정했습니다 — 실제 면적이 다르면 고쳐 주세요.`, true);
    }
    // 461 히터 공간명 과대·미분류 — 욕실 히터 389만·주방 히터 358만,
    // 거실·상가 히터 미분류 264~287만으로 열렸다.
    else if (/히터/.test(wt)
      && !/도배|장판|타일|철거|인테리어|리모델링|올수리|싱크대|변기/.test(wt)) {
      const n = qtyAfter('히터');
      force('electric', n, '개소', `히터 설치 ${n}개`,
        '히터만 설치·교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다. 전기 용량을 확인해 주세요.', true);
    }
    // 462 소파·사이드·콘솔 테이블 미분류(264만).
    else if (/(?:소파\s*테이블|사이드\s*테이블|콘솔\s*테이블)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = /콘솔/.test(wt) ? '콘솔 테이블' : /사이드/.test(wt) ? '사이드 테이블' : '소파 테이블';
      const n = qtyAfter('테이블');
      force('carpentry', n, '개소', `${item} 제작 ${n}개`,
        `${item} 제작으로 읽어 개수 기준으로 계산합니다 — 치수·자재에 따라 금액이 달라집니다.`, true);
    }
    // 463 화장대 거울·벽시계·액자 미분류(264만).
    else if (/(?:화장대\s*거울|벽시계|액자)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = /벽시계/.test(wt) ? '벽시계' : /액자/.test(wt) ? '액자' : '화장대 거울';
      const n = qtyAfter('거울|벽시계|액자');
      force('repair', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치로 읽어 개수 기준으로 계산합니다 — 크기에 따라 금액이 달라집니다.`, true);
    }
    // 464 신발장 벤치·화분 선반 제목 오표기(목공·문·몰딩).
    else if (/(?:신발장\s*벤치|화분\s*선반)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const item = /벤치/.test(wt) ? '신발장 벤치' : '화분 선반';
      const n = qtyAfter('벤치|선반');
      force('carpentry', n, '개소', `${item} 제작 ${n}개`,
        `${item} 제작으로 읽어 개수 기준으로 계산합니다 — 치수·자재에 따라 금액이 달라집니다.`, true);
    }
    // 465 건식 욕실 제목 오표기 — '욕실' 제목만 나가 건식 전환 범위인지
    // 알 수 없었다. 건식 전환은 방수·배수 범위 확인이 먼저다.
    else if (/(?:건식\s*(?:욕실|화장실)|(?:욕실|화장실)\s*건식)/.test(wt)
      && !/도배|장판|철거|인테리어|리모델링|올수리/.test(wt)) {
      force('bathroom', 1, '칸', '건식 욕실 공사 1칸',
        '건식 욕실 전환으로 읽어 1칸 기준으로 계산합니다 — 방수·배수·샤워 공간 분리 범위를 확인해 주세요.', true);
    }
    // 466 실리콘 제목 오표기 — 샷시·외벽·옥상 실리콘이 부분 수선 제목.
    else if (/(?:샷시|창문|외벽|옥상|창틀)\s*(?:실리콘|코킹)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링|창호\s*교체/.test(wt)) {
      const place = (wt.match(/샷시|창문|외벽|옥상|창틀/) || [''])[0];
      force('repair', '', '모름', `${place} 실리콘 재시공`,
        `${place} 실리콘 재시공으로 읽었습니다 — 길이를 모르니 규모를 확인해 주세요. 창호 교체가 아닙니다.`, true);
    }
    // 467 러그·매트 미분류·공간명 과대 — 러그·발매트 미분류 264만,
    // 주방 매트 358만·욕실 매트 389만으로 열렸다.
    else if (/(?:러그|발매트|(?:현관|주방|욕실|화장실|거실|침실)\s*매트)/.test(wt)
      && !/도배|장판|타일|철거|인테리어|리모델링|싱크대|변기/.test(wt)) {
      const item = /러그/.test(wt) ? '러그' : '매트';
      const n = qtyAfter('러그|매트');
      force('repair', n, '개소', `${item} 시공 ${n}개`,
        `${item}만 시공하는 현장으로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다. 크기에 따라 금액이 달라집니다.`, true);
    }
    // 468 커튼 레일·샤워 커튼·침대 헤드·가구 리폼 — 창문 레일이 창호
    // 274만, 욕실 커튼이 욕실 389만, 헤드보드·가구 리폼이 미분류 264만.
    else if (/(?:커튼\s*레일|블라인드\s*레일|창문\s*레일|샤워\s*커튼|(?:욕실|화장실)\s*커튼|침대\s*헤드|헤드보드|(?:소파|의자|가구|식탁|책상)\s*리폼)/.test(wt)
      && !/도배|장판|타일|철거|인테리어|리모델링|올수리|싱크대|변기/.test(wt)) {
      const item = /리폼/.test(wt) ? '가구 리폼' : /헤드/.test(wt) ? '침대 헤드' : /커튼/.test(wt) && !/레일/.test(wt) ? '샤워 커튼' : '커튼 레일';
      const n = qtyAfter('레일|커튼|헤드|리폼');
      force(item === '가구 리폼' || item === '침대 헤드' ? 'carpentry' : 'repair', n, '개소',
        item === '가구 리폼' ? `가구 리폼 ${n}개` : `${item} 설치 ${n}개`,
        `${item}만 공사하는 현장으로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다. 상태·자재에 따라 금액이 달라집니다.`, true);
    }
    // 471 장식장·진열장·진열대 미분류(264~287만).
    else if (/(?:장식장|진열장|진열대)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링|원상복구|폐기물|수거|집기/.test(wt)) {
      const item = /진열대/.test(wt) ? '진열대' : /진열장/.test(wt) ? '진열장' : '장식장';
      const n = qtyAfter('장식장|진열장|진열대');
      force('carpentry', n, '개소', `${item} 제작 ${n}개`,
        `${item} 제작으로 읽어 개수 기준으로 계산합니다 — 치수·자재에 따라 금액이 크게 달라지니 확인해 주세요.`, true);
    }
    // 472 상업 가구 미분류 — 회의실 테이블·학원 책상·병원 침대가 미분류
    // (264~287만)로 열렸다.
    else if (/(?:회의실|사무실|학원|병원|카페|식당|상가)\s*(?:테이블|책상|침대)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링|원상복구|폐기물|수거|집기/.test(wt)) {
      const item = /침대/.test(wt) ? '침대' : /책상/.test(wt) ? '책상' : '테이블';
      const n = qtyAfter('테이블|책상|침대');
      force('carpentry', n, '개소', `${item} 제작 ${n}개`,
        `${item} 제작으로 읽어 개수 기준으로 계산합니다 — 치수·자재에 따라 금액이 달라집니다.`, true);
    }
    // 473 의자 bare 미분류 — 미용실·식당·카페·거실 의자가 미분류
    // (264~287만)로 열렸다.
    else if (/(?:미용실|식당|카페|거실|안방|사무실|학원|상가)?\s*의자/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링|원상복구|리폼|폐기물|수거|집기|이전/.test(wt)) {
      const n = qtyAfter('의자');
      force('carpentry', n, '개소', `의자 제작 ${n}개`,
        '의자 제작·교체로 읽어 개수 기준으로 계산합니다 — 자재에 따라 금액이 달라집니다.', true);
    }
    // 474 협탁 미분류(264만).
    else if (/협탁/.test(wt) && !otherWork.test(wt) && !/폐기물|수거|집기/.test(wt)) {
      const n = qtyAfter('협탁');
      force('carpentry', n, '개소', `협탁 제작 ${n}개`,
        '협탁 제작으로 읽어 개수 기준으로 계산합니다 — 치수·자재에 따라 금액이 달라집니다.', true);
    }
    // 475 욕실 욕조 bare 과대 — '욕조 교체'는 79만인데 '욕실 욕조'는
    // 욕실 전체(389만)로 열렸다.
    else if (/(?:욕실|화장실)\s*욕조/.test(wt)
      && !/변기|세면대|도기|타일|올수리|리모델링|도배|철거|인테리어|폐기물|수거/.test(wt)) {
      const n = qtyAfter('욕조');
      force('bathroom', n, '개소', `욕조만 교체 ${n}개`,
        '욕조만 교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 욕실 전체 공사가 아닙니다. 배수·방수 범위를 확인해 주세요.', true);
    }
    // 476 주방 실링팬·욕실 온열등 공간명 과대 — 주방 전체(358만)·욕실
    // 전체(389만)로 열렸다.
    else if (/(?:주방|부엌|욕실|화장실|거실|안방)\s*(?:실링팬|온열등)/.test(wt)
      && !/도배|장판|타일|철거|인테리어|리모델링|올수리|싱크대|변기|폐기물|수거/.test(wt)) {
      const item = /온열등/.test(wt) ? '온열등' : '실링팬';
      const n = qtyAfter('실링팬|온열등');
      force('electric', n, '개소', `${item} 설치 ${n}개`,
        `${item}만 설치·교체하는 현장으로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
    }
    // 477 공간 에어컨 철거 오독 — '거실 에어컨'이 철거(178만)로 열렸다.
    // 철거·해체·떼어내기가 명시된 경우만 기존 철거 경로를 유지한다.
    else if (/(?:거실|안방|작은방|아이방|침실|주방|사무실|상가|카페)\s*에어컨/.test(wt)
      && !/철거|해체|떼어|제거|도배|장판|타일|욕실|인테리어|리모델링|원상복구|폐기물|수거|집기/.test(wt)) {
      const n = qtyAfter('에어컨');
      force('repair', n, '개소', `에어컨 설치 ${n}대`,
        '에어컨 설치·교체로 읽어 대수 기준으로 계산합니다 — 철거가 아닙니다. 배관 길이에 따라 금액이 달라집니다.', true);
    }
    // 478 베란다 난간·옥상·지하실·다락·옥탑 문 미분류(174~264만).
    else if (/(?:베란다|테라스|옥상)\s*난간|(?:옥상|지하실|다락|옥탑|계단실)\s*문/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링/.test(wt)) {
      const isRail = /난간/.test(wt);
      const place = (wt.match(/베란다|테라스|옥상|지하실|다락|옥탑|계단실/) || [''])[0];
      const n = qtyAfter('난간|문');
      force(isRail ? 'repair' : 'carpentry', n, '개소',
        isRail ? `${place} 난간 설치 ${n}개` : `${place} 문 설치 ${n}개`,
        `${place} ${isRail ? '난간' : '문'} 설치·교체로 읽어 개수 기준으로 계산합니다 — 자재에 따라 금액이 달라집니다.`, true);
    }
    // 481 욕실·주방 유리문·접이식문 공간명 과대 — 욕실 전체(389만)·주방
    // 전체(358만)·창호(274만)로 열렸다.
    else if (/(?:욕실|화장실|주방|부엌)\s*(?:유리문|접이식문|접이문|폴딩도어)/.test(wt)
      && !/변기|세면대|타일|올수리|리모델링|도배|철거|인테리어|싱크대|폐기물|수거/.test(wt)) {
      const item = /폴딩/.test(wt) ? '폴딩도어' : /접이/.test(wt) ? '접이식문' : '유리문';
      const n = qtyAfter('유리문|접이식문|접이문|폴딩도어');
      force('carpentry', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치·교체로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
    }
    // 482 방충문 미분류·욕실 방충망 과대 — 방충문이 미분류(174~264만),
    // 욕실 방충망이 욕실 전체(389만)로 열렸다.
    else if (/방충문|(?:욕실|화장실|주방|현관)\s*방충망/.test(wt)
      && !/변기|세면대|타일|올수리|리모델링|도배|철거|인테리어|싱크대|폐기물|수거/.test(wt)) {
      const item = /방충문/.test(wt) ? '방충문' : '방충망';
      const n = qtyAfter('방충문|방충망');
      force('repair', n, '개소', `${item} 교체 ${n}개`,
        `${item} 교체로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
    }
    // 483 휴지걸이 bare 미분류·욕실 칫솔꽂이 과대(389만).
    else if (/(?:^|\s)휴지걸이|(?:욕실|화장실)\s*(?:칫솔꽂이|휴지걸이)/.test(wt)
      && !/변기|세면대|타일|올수리|리모델링|도배|철거|인테리어|폐기물|수거/.test(wt)) {
      const item = /칫솔/.test(wt) ? '칫솔꽂이' : '휴지걸이';
      const n = qtyAfter('휴지걸이|칫솔꽂이');
      force('repair', n, '개소', `${item} 교체 ${n}개`,
        `${item} 교체로 읽어 개수 기준으로 계산합니다 — 욕실 전체 공사가 아닙니다.`, true);
    }
    // 484 주방 소품 공간명 과대 — 양념통·칼꽂이·행주걸이가 주방 전체
    // (358만)로 열렸다.
    else if (/(?:주방|부엌)\s*(?:양념통|칼꽂이|행주걸이|수저통|조리도구\s*걸이)/.test(wt)
      && !/싱크대|타일|올수리|리모델링|도배|철거|인테리어|폐기물|수거/.test(wt)) {
      const item = (wt.match(/양념통|칼꽂이|행주걸이|수저통/) || ['주방 소품'])[0];
      const n = qtyAfter('양념통|칼꽂이|행주걸이|수저통');
      force('repair', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치로 읽어 개수 기준으로 계산합니다 — 주방 전체 공사가 아닙니다.`, true);
    }
    // 485 우산꽂이·택배함·우편함 미분류(174~287만).
    else if (/(?:우산꽂이|택배함|우편함)/.test(wt)
      && !/도배|장판|타일|욕실|주방|철거|인테리어|리모델링|원상복구|폐기물|수거|집기/.test(wt)) {
      const item = /택배함/.test(wt) ? '택배함' : /우편함/.test(wt) ? '우편함' : '우산꽂이';
      const n = qtyAfter('우산꽂이|택배함|우편함');
      force('repair', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치로 읽어 개수 기준으로 계산합니다 — 크기에 따라 금액이 달라집니다.`, true);
    }
    // 486 욕실 빨래바구니 공간명 과대(389만).
    else if (/(?:욕실|화장실|세탁실)\s*빨래바구니/.test(wt)
      && !/변기|세면대|타일|올수리|리모델링|도배|철거|인테리어|폐기물|수거/.test(wt)) {
      const n = qtyAfter('빨래바구니');
      force('repair', n, '개소', `빨래바구니 설치 ${n}개`,
        '빨래바구니 설치로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.', true);
    }
    // 487 공간 바닥 과대·미분류 — 욕실 바닥 389만·주방 바닥 358만·거실
    // 바닥 미분류로 열렸다. 면적을 모르니 규모 확인 게이트를 유지한다.
    else if (/(?:욕실|화장실|주방|부엌|거실|현관|베란다|안방|작은방|아이방|세탁실)\s*바닥\s*(?:공사|시공|교체)?\s*$/.test(wt.trim())
      && !/타일|도배|장판|마루|철거|인테리어|리모델링|올수리|싱크대|변기|폐기물|수거/.test(wt)) {
      const place = (wt.match(/욕실|화장실|주방|부엌|거실|현관|베란다|안방|작은방|아이방|세탁실/) || [''])[0];
      force('repair', '', '모름', `${place} 바닥 공사`,
        `${place} 바닥만 공사하는 현장으로 읽었습니다 — 면적을 모르니 규모를 확인해 주세요. 공간 전체 공사가 아닙니다.`, true);
    }
    // 488 공간 벽 과대·미분류 — 욕실 벽 389만·주방 벽 358만·거실 벽
    // 미분류로 열렸다. 면적을 모르니 규모 확인 게이트를 유지한다.
    else if (/(?:욕실|화장실|주방|부엌|거실|현관|베란다|안방|작은방|아이방|세탁실)\s*벽\s*(?:공사|시공|교체)?\s*$/.test(wt.trim())
      && !/타일|도배|장판|철거|인테리어|리모델링|올수리|싱크대|변기|폐기물|수거|벽지/.test(wt)) {
      const place = (wt.match(/욕실|화장실|주방|부엌|거실|현관|베란다|안방|작은방|아이방|세탁실/) || [''])[0];
      force('repair', '', '모름', `${place} 벽 공사`,
        `${place} 벽만 공사하는 현장으로 읽었습니다 — 면적을 모르니 규모를 확인해 주세요. 공간 전체 공사가 아닙니다.`, true);
    }
    // 491 욕실·주방 블라인드 공간명 과대 — 욕실 전체(389만)·창호(274만)로
    // 열렸다.
    else if (/(?:욕실|화장실|주방|부엌)\s*블라인드/.test(wt)
      && !/변기|세면대|타일|올수리|리모델링|도배|철거|인테리어|싱크대|폐기물|수거|레일/.test(wt)) {
      const n = qtyAfter('블라인드');
      force('repair', n, '개소', `블라인드 설치 ${n}개`,
        '블라인드 설치로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.', true);
    }
    // 492 욕실 타일 bare 과대 — 타일만인데 욕실 313만으로 열렸다. 벽·바닥
    // 합쳐 약 12㎡로 추정하고 실제 면적 확인을 붙인다.
    else if (/(?:욕실|화장실)\s*타일\s*(?:공사|시공|교체)?\s*$/.test(wt.trim())
      && !/변기|세면대|도기|올수리|리모델링|도배|철거|인테리어|폐기물|수거/.test(wt)) {
      const sqm = Number((wt.match(/(\d+(?:\.\d+)?)\s*(?:㎡|m2|제곱)/) || [])[1]) || 12;
      force('tilewaterproof', sqm, '㎡', `욕실 타일 시공 약 ${sqm}㎡`,
        `욕실 타일만 시공하는 현장으로 읽어 약 ${sqm}㎡로 추정했습니다 — 욕실 전체 공사가 아닙니다. 실제 면적이 다르면 고쳐 주세요.`, true);
    }
    // 493 공간 페인트 제목 오표기 — 부분 수선 제목으로 나가고 면적 기준이
    // 없었다.
    else if (/(?:욕실|화장실|주방|부엌|거실|현관|안방|작은방|아이방)\s*(?:페인트|도장)/.test(wt)
      && !/도배|장판|타일|철거|인테리어|리모델링|올수리|싱크대|변기|폐기물|수거|방수/.test(wt)) {
      const place = (wt.match(/욕실|화장실|주방|부엌|거실|현관|안방|작은방|아이방/) || [''])[0];
      force('film', py ? py * 3.3 : 15, '㎡', py ? `${place} 페인트 ${py}평` : `${place} 페인트 약 15㎡`,
        `${place} 페인트·도장으로 읽어 면적 기준으로 계산합니다 — 실제 면적이 다르면 고쳐 주세요.`, true);
    }
    // 494 공간·방문·싱크대 필름 제목 오표기 — 필름·시트지 제목만 나갔다.
    else if (/(?:욕실|화장실|주방|부엌|거실|현관|안방|방문|싱크대|현관문|중문)\s*(?:필름|시트지)/.test(wt)
      && !py
      && !/도배|장판|타일|철거|인테리어|리모델링|올수리|변기|폐기물|수거|샷시|문짝|리폼|창호/.test(wt)) {
      const place = (wt.match(/욕실|화장실|주방|부엌|거실|현관|안방|방문|싱크대|현관문|중문/) || [''])[0];
      const n = qtyAfter('필름|시트지');
      force('film', n, '개소', `${place} 필름 시공 ${n}개`,
        `${place} 필름 시공으로 읽어 개수 기준으로 계산합니다 — 면적에 따라 금액이 달라집니다.`, true);
    }
    // 495 공간 문 과대·미분류 — 욕실 문 389만, 거실·안방·현관 문 미분류.
    else if (/(?:욕실|화장실|거실|안방|현관|작은방|아이방|침실)\s*문\s*(?:교체|설치|공사)?\s*$/.test(wt.trim())
      && !/변기|세면대|타일|올수리|리모델링|도배|철거|인테리어|필름|폐기물|수거|방문|중문|신발장/.test(wt)) { // 라운드751: 방문+현관문 합산을 현관문만으로 덮지 않는다
      const place = (wt.match(/욕실|화장실|거실|안방|현관|작은방|아이방|침실/) || [''])[0];
      const n = qtyAfter('문');
      force('carpentry', n, '개소', `${place} 문 설치 ${n}개`,
        `${place} 문 설치·교체로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
    }
    // 496 거실 상판·욕실/거실 후드 공간명 과대 — 주방 전체(358만)·욕실
    // 전체(389만)로 열렸다.
    else if (/(?:거실|안방)\s*상판|(?:욕실|화장실|거실|안방)\s*후드/.test(wt)
      && !/싱크대|변기|세면대|타일|올수리|리모델링|도배|철거|인테리어|폐기물|수거/.test(wt)) {
      const item = /상판/.test(wt) ? '상판' : '후드';
      const n = qtyAfter('상판|후드');
      force('repair', n, '개소', `${item} 교체 ${n}개`,
        `${item} 교체로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
    }
    // 497 공간 온수 과대 — 욕실 온수 389만·주방 온수 358만으로 열렸다.
    else if (/(?:욕실|화장실|주방|부엌|거실|안방)\s*온수\s*(?:공사|설치|교체)?\s*$/.test(wt.trim())
      && !/변기|세면대|타일|올수리|리모델링|도배|철거|인테리어|싱크대|폐기물|수거/.test(wt)) {
      const place = (wt.match(/욕실|화장실|주방|부엌|거실|안방/) || [''])[0];
      force('plumbing', 1, '개소', `${place} 온수 공사 1곳`,
        `${place} 온수 공사로 읽어 1곳 기준으로 계산합니다 — 공간 전체 공사가 아닙니다. 배관 길이에 따라 금액이 달라집니다.`, true);
    }
    // 498 공간 난방 과대·미분류 — 욕실 난방 389만·주방 난방 358만·거실
    // 난방 미분류로 열렸다. 면적을 모르니 규모 확인 게이트를 유지한다.
    else if (/(?:욕실|화장실|주방|부엌|거실|안방|작은방|아이방|베란다|현관)\s*난방\s*(?:공사|시공)?\s*$/.test(wt.trim())
      && !/변기|세면대|타일|올수리|리모델링|도배|철거|인테리어|싱크대|폐기물|수거/.test(wt)) {
      const place = (wt.match(/욕실|화장실|주방|부엌|거실|안방|작은방|아이방|베란다|현관/) || [''])[0];
      force('plumbing', '', '모름', `${place} 난방 공사`,
        `${place} 난방 공사로 읽었습니다 — 면적을 모르니 규모를 확인해 주세요. 공간 전체 공사가 아닙니다.`, true);
    }
    // 505 욕실·주방 소품 bare 공간명 과대 — 유리·수건·칫솔·발판·휴지가
    // 욕실 전체 389만, 행주·도마가 주방 전체 358만으로 열렸다.
    else if (/(?:욕실|화장실)\s*(?:유리|수건|칫솔|발판|휴지)|(?:주방|부엌)\s*(?:행주|도마|휴지)/.test(wt)
      && !/변기|세면대|타일|올수리|리모델링|도배|철거|인테리어|싱크대|폐기물|수거|유리문|파티션|걸이|꽂이/.test(wt)) {
      const item = (wt.match(/유리|수건|칫솔|발판|휴지|행주|도마/) || ['소품'])[0];
      const n = qtyAfter('유리|수건|칫솔|발판|휴지|행주|도마');
      force('repair', n, '개소', `${item} 교체 ${n}개`,
        `${item} 교체·설치로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
    }
    // 506 방 공간 미분류·철거 오독 — 방 천장·바닥·벽·문·난방·온수·침대가
    // 미분류 174~264만, 방 에어컨이 철거 178만으로 열렸다.
    else if (/^\s*방\s*(?:천장|바닥|벽|문|난방|온수|침대|에어컨)\s*(?:공사|시공|교체|설치)?\s*$/.test(wt.trim())
      && !/도배|장판|타일|철거|인테리어|리모델링|올수리|폐기물|수거/.test(wt)) {
      const item = (wt.match(/천장|바닥|벽|문|난방|온수|침대|에어컨/) || [''])[0];
      if (item === '에어컨') force('repair', 1, '개소', '에어컨 설치 1대', '에어컨 설치로 읽어 1대 기준으로 계산합니다 — 철거가 아닙니다.', true);
      else if (item === '침대') force('carpentry', 1, '개소', '침대 제작 1개', '침대 제작·설치로 읽어 개수 기준으로 계산합니다.', true);
      else if (item === '문') force('carpentry', 1, '개소', '방 문 설치 1개', '방 문 설치·교체로 읽어 개수 기준으로 계산합니다.', true);
      else if (item === '난방' || item === '온수') force('plumbing', item === '난방' ? '' : 1, item === '난방' ? '모름' : '개소', `방 ${item} 공사${item === '온수' ? ' 1곳' : ''}`, `방 ${item} 공사로 읽었습니다 — 규모를 확인해 주세요.`, true);
      else force('repair', '', '모름', `방 ${item} 공사`, `방 ${item}만 공사하는 현장으로 읽었습니다 — 면적을 모르니 규모를 확인해 주세요.`, true);
    }
    // 507 방 페인트·마루 부분 과대 — 방 페인트가 부분수선 제목, 방 마루가
    // 집 전체 351만으로 열렸다.
    else if (/^\s*방\s*(?:페인트|도장|마루)\s*(?:공사|시공)?\s*$/.test(wt.trim())
      && !/도배|장판|타일|철거|인테리어|리모델링|올수리|폐기물|수거/.test(wt)) {
      if (/마루/.test(wt)) force('wallpaper', 4, '평', '방 마루 약 4평', '방 하나 마루로 읽어 약 4평으로 추정했습니다 — 집 전체가 아닙니다. 실제 면적이 다르면 고쳐 주세요.', true);
      else force('film', 15, '㎡', '방 페인트 약 15㎡', '방 페인트·도장으로 읽어 면적 기준으로 계산합니다 — 실제 면적이 다르면 고쳐 주세요.', true);
    }
    // 508 주방 커튼 창호 과대·제목 오표기 묶음 — 주방 커튼 274만, 주방
    // 실리콘·현관 신발장·주방/거실 파티션이 일반 제목, 욕실 에어컨 389만.
    else if (/(?:주방|부엌)\s*커튼|(?:욕실|화장실)\s*에어컨/.test(wt)
      && !/변기|세면대|타일|올수리|리모델링|도배|철거|인테리어|싱크대|폐기물|수거|레일|박스/.test(wt)) {
      const item = /에어컨/.test(wt) ? '에어컨' : '커튼';
      const n = qtyAfter('커튼|에어컨');
      force('repair', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
    }
    else if (/(?:주방|부엌)\s*실리콘|현관\s*신발장|(?:주방|부엌|거실)\s*파티션/.test(wt)
      && !/변기|세면대|타일|올수리|리모델링|도배|철거|인테리어|폐기물|수거|유리/.test(wt)) {
      const item = /실리콘/.test(wt) ? '실리콘' : /신발장/.test(wt) ? '신발장' : '파티션';
      const n = qtyAfter('실리콘|신발장|파티션');
      force(item === '실리콘' ? 'repair' : 'carpentry', n, '개소',
        item === '실리콘' ? `실리콘·코킹 시공 ${n}곳` : `${item} 제작 ${n}개`,
        `${item} 시공으로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
    }
    // 511 침실·세탁실·다용도실 천장/바닥/벽 미분류 174~264만.
    else if (/(?:침실|세탁실|다용도실)\s*(?:천장|바닥|벽)\s*(?:공사|시공|교체)?\s*$/.test(wt.trim())
      && !/도배|장판|타일|철거|인테리어|리모델링|올수리|폐기물|수거|벽지/.test(wt)) {
      const place = (wt.match(/침실|세탁실|다용도실/) || [''])[0];
      const item = (wt.match(/천장|바닥|벽/) || [''])[0];
      force('repair', '', '모름', `${place} ${item} 공사`,
        `${place} ${item}만 공사하는 현장으로 읽었습니다 — 면적을 모르니 규모를 확인해 주세요.`, true);
    }
    // 512 현관·베란다 온수 미분류, 베란다 에어컨 철거 오독 151만.
    else if (/(?:현관|베란다|발코니)\s*(?:온수|에어컨)\s*(?:공사|설치|교체)?\s*$/.test(wt.trim())
      && !/도배|장판|타일|철거|인테리어|리모델링|올수리|폐기물|수거/.test(wt)) {
      const place = (wt.match(/현관|베란다|발코니/) || [''])[0];
      if (/에어컨/.test(wt)) force('repair', 1, '개소', '에어컨 설치 1대', '에어컨 설치로 읽어 1대 기준으로 계산합니다 — 철거가 아닙니다.', true);
      else force('plumbing', 1, '개소', `${place} 온수 공사 1곳`, `${place} 온수 공사로 읽어 1곳 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
    }
    // 513 욕실·주방 가구 공간명 과대 — 옷장·침대·소파·식탁·책상·의자·
    // 테이블·장식장·진열장·화장대가 욕실 389만·주방 358만으로 열렸다.
    else if (/(?:욕실|화장실|주방|부엌)\s*(?:옷장|침대|소파|식탁|책상|의자|테이블|장식장|진열장|진열대|화장대)/.test(wt)
      && !/변기|세면대|타일|올수리|리모델링|도배|철거|인테리어|싱크대|폐기물|수거|이전|폐기/.test(wt)) {
      const item = (wt.match(/옷장|침대|소파|식탁|책상|의자|테이블|장식장|진열장|진열대|화장대/) || ['가구'])[0];
      const n = qtyAfter('옷장|침대|소파|식탁|책상|의자|테이블|장식장|진열장|진열대|화장대');
      force('carpentry', n, '개소', `${item} 제작 ${n}개`,
        `${item} 제작·설치로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
    }
    // 514 가전 공간명 과대·미분류 — TV·냉장고·세탁기·건조기·정수기가
    // 욕실 389만·주방 358만·미분류 174~264만으로 열렸다.
    else if (/(?:욕실|화장실|주방|부엌|거실|베란다|발코니|안방)\s*(?:TV|티비|냉장고|세탁기|건조기|정수기)/i.test(wt)
      && !/변기|세면대|타일|올수리|리모델링|도배|철거|인테리어|싱크대|폐기물|수거|이전|폐기|장$/.test(wt)) {
      const item = (wt.match(/TV|티비|냉장고|세탁기|건조기|정수기/i) || ['가전'])[0];
      const n = qtyAfter('TV|티비|냉장고|세탁기|건조기|정수기');
      force('repair', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
    }
    // 515 주방 가전 공간명 과대 — 인덕션·쿡탑·오븐·식기세척기가 욕실
    // 389만·욕실주방 복합 721만·주방 358만으로 열렸다.
    else if (/(?:욕실|화장실|주방|부엌|거실)\s*(?:인덕션|쿡탑|오븐|식기세척기)/.test(wt)
      && !/변기|세면대|타일|올수리|리모델링|도배|철거|인테리어|싱크대|폐기물|수거|이전|폐기/.test(wt)) {
      const item = (wt.match(/인덕션|쿡탑|오븐|식기세척기/) || ['가전'])[0];
      const n = qtyAfter('인덕션|쿡탑|오븐|식기세척기');
      force('repair', n, '개소', `${item} 설치 ${n}개`,
        `${item} 설치로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
    }
    // 516 거실·현관 소품 bare 미분류 — 발판·우산 등이 미분류로 열리던 잔여.
    else if (/(?:거실|현관|안방)\s*(?:발판|수건|칫솔|휴지|행주|도마)/.test(wt)
      && !/도배|장판|타일|철거|인테리어|리모델링|올수리|폐기물|수거|걸이|꽂이/.test(wt)) {
      const item = (wt.match(/발판|수건|칫솔|휴지|행주|도마/) || ['소품'])[0];
      const n = qtyAfter('발판|수건|칫솔|휴지|행주|도마');
      force('repair', n, '개소', `${item} 교체 ${n}개`,
        `${item} 교체·설치로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
    }
    // 521~526 공간+품목 bare 일반형 — 팬트리·창고·지하실·다락·옥상·마당·
    // 복도·계단·사무실·상가·카페 등 공간을 하나씩 열거하는 대신, 공간명+
    // 품목만 말한 문장은 품목 기준으로 읽는다. 미분류 174~287만·주방
    // 358만·창호 274만·집 전체 마루 351만으로 열리던 부류 전체를 막는다.
    else if (/^(?:[가-힣A-Za-z0-9]+\s+)?(?:천장|바닥|벽|문|난방|온수|에어컨|냉장고|세탁기|건조기|정수기|TV|티비|환풍기|유리|거울|침대|소파|식탁|책상|테이블|수납장|마루|콘센트|스위치)\s*(?:공사|시공|교체|설치)?\s*$/.test(wt.trim())
      && !/도배|장판|타일|철거|인테리어|리모델링|올수리|폐기물|수거|벽지|유리문|파티션|거울장|TV장|티비장/.test(wt)) {
      const item = (wt.match(/천장|바닥|벽|문|난방|온수|에어컨|냉장고|세탁기|건조기|정수기|TV|티비|환풍기|유리|거울|침대|소파|식탁|책상|테이블|수납장|마루|콘센트|스위치/i) || [''])[0];
      const place = wt.trim().split(/\s+/)[0] === item ? '' : wt.trim().split(/\s+/)[0];
      const label = place ? `${place} ${item}` : item;
      if (['천장', '바닥', '벽'].includes(item)) {
        force('repair', '', '모름', `${label} 공사`, `${label}만 공사하는 현장으로 읽었습니다 — 면적을 모르니 규모를 확인해 주세요. 공간 전체 공사가 아닙니다.`, true);
      } else if (item === '문') {
        force('carpentry', 1, '개소', `${label} 설치 1개`, `${label} 설치·교체로 읽어 개수 기준으로 계산합니다.`, true);
      } else if (item === '난방') {
        force('plumbing', '', '모름', `${label} 공사`, `${label} 공사로 읽었습니다 — 면적을 모르니 규모를 확인해 주세요.`, true);
      } else if (item === '온수') {
        force('plumbing', 1, '개소', `${label} 공사 1곳`, `${label} 공사로 읽어 1곳 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
      } else if (['침대', '소파', '식탁', '책상', '테이블', '수납장'].includes(item)) {
        force('carpentry', 1, '개소', `${item} 제작 1개`, `${item} 제작·설치로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
      } else if (item === '마루') {
        force('wallpaper', 4, '평', `${label} 약 4평`, `${label}만으로 읽어 약 4평으로 추정했습니다 — 집·매장 전체가 아닙니다. 실제 면적이 다르면 고쳐 주세요.`, true);
      } else if (['콘센트', '스위치', '환풍기'].includes(item)) {
        force('electric', 1, '개소', `${item} 교체 1개`, `${item} 교체로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
      } else {
        force('repair', 1, '개소', `${item} 설치 1개`, `${item} 설치·교체로 읽어 개수 기준으로 계산합니다 — 공간 전체 공사가 아닙니다.`, true);
      }
    }
    // 328 부분 공간 도배·장판·마루 — 방 하나가 집 전체 기본값으로 열리던 과대 (317 확장)
    else if (trade === 'wallpaper' && !/전체|집\s*전부|모두|전부|철거/.test(wt)) {
      if (/벽\s*(?:도배\s*)?만|벽만\s*도배/.test(wt) && py) {
        sizeValue = Math.max(4, Math.round((py * 2) / 3));
        sizeUnit = '평';
        forcedKnown = true;
        hints.push(`벽만 도배로 읽어 집 전체의 약 2/3 면적(${sizeValue}평)으로 추정했습니다 — 실제 벽 면적이 다르면 평수를 고쳐 주세요.`);
      } else if (!py) {
        // 라운드811 전수29차: 방 이름 뒤 수량 — '작은방 두 개만 도배'가
        // 1개 규모(4평 77만)로 덮였다. 수량만큼 곱한다.
        const roomPy = [['안방', 5], ['거실', 8], ['작은방', 4], ['아이방', 4]]
          .filter(([name]) => wt.includes(name))
          .map(([name, v]) => {
            const m = normalizeNumerals(wt).match(new RegExp(`${name}\\s*(\\d+)\\s*개`));
            const n = m ? Math.min(6, Math.max(1, Number(m[1]))) : 1;
            return [name, v * n, n];
          });
        const kinds = /도배|벽지/.test(wt) ? '도배' : /장판/.test(wt) ? '장판' : /마루/.test(wt) ? '마루' : '';
        if (roomPy.length && kinds && !/욕실|주방|싱크대|창호|샷시/.test(wt)) {
          // 라운드741: '거실이랑 방 2개 도배'에서 방 2개가 빠졌다 (8평 82만)
          const roomsM = normalizeNumerals(wt).match(/방\s*(\d+)\s*개/); // 라운드771: '방 세 개 거실' 방 개수 소실
          const roomN = roomsM && roomPy.some(([name]) => name === '거실') ? Math.min(6, Number(roomsM[1])) : 0;
          const est = roomPy.reduce((s, [, v]) => s + v, 0) + roomN * 4;
          const label = [...roomPy.map(([name, , n]) => (n > 1 ? `${name} ${n}개` : name)), ...(roomN ? [`방 ${roomN}개`] : [])].join('·');
          sizeValue = est;
          sizeUnit = '평';
          forcedKnown = true;
          forcedTitle = `${label} ${kinds}`;
          hints.push(`${label}만으로 읽어 약 ${est}평으로 추정했습니다 — 집 전체면 전체 평수를 적어 주세요.`);
        }
      }
    }
  }

  // ── 라운드731 단독 품목 합산·본체 누락·확장 누락 ──────────────────
  // 두 품목을 말했는데 한쪽만으로 열리던 과소(후드+가스레인지 42만)를
  // 합의 추가줄로 얹어 단독가 합으로 맞춘다. 추가줄은 견적서에 품목 줄로
  // 표시되고 원가(amount)·손님 몫(clientDelta)이 따로 잡힌다. 부분수선
  // 최소하한이 있던 베이스(42만)는 합산 시 하한이 사라져 2만 모자라므로
  // 그만큼 clientDelta에 얹어 단독가 합과 일치시킨다.
  {
    const wt2 = workText.toLowerCase();
    const py2 = facts.pyung || (facts.sqm ? Math.round(facts.sqm / 3.3) : 0);
    const addExtra = (name, amount, clientDelta, axis = 'material') => {
      forcedExtraLines.push({
        id: `classify-combo-${forcedExtraLines.length + 1}`,
        name, clientName: name, axis, amount, clientDelta, agreed: true,
        reason: '손님 글에 함께 적힌 품목',
      });
    };
    const smallOnly = !/도배|장판|마루|타일|철거|해체|리모델링|인테리어|올수리|창호|샷시/.test(wt2);
    const swapVerb = /교체|설치|시공|필름|시트지|새로|갈아|바꾸|달아/.test(wt2);
    if (smallOnly && swapVerb) {
      const appliances = ['후드', '가스레인지', '인덕션', '쿡탑', '식기세척기'].filter((a) => wt2.includes(a));
      // 라운드791 전수27차: 신발장 단독 분기(수량 전용)가 품목집합 분기보다
      // 앞에 있어 '신발장이랑 거울·비데·후드·변기'가 한 품목만으로 열리거나
      // 복합 424만으로 튀었다 — 다른 단독 품목이 있으면 집합 분기에 넘긴다.
      const shoeQty791 = Math.min(10, Number((normalizeNumerals(wt2).match(/신발장\s*(\d+)\s*개/) || [])[1]) || 1);
      const otherSingleton791 = /변기|세면대|비데|수전|샤워기|후드|가스레인지|인덕션|쿡탑|식기세척기|거울(?!장)|수건걸이|휴지걸이|도어락|방충망|환풍기|조명|전등|콘센트|스위치|붙박이장/.test(wt2); // 라운드801: 붙박이장+신발장 합산 소실
      // 라운드761: '욕조랑 변기 둘 다 해주세요'·'샤워부스랑 세면대 둘 다
      // 해주세요'가 욕실 전체 389만 게이트로 열렸다 — 단독가 합으로 연다.
      if (/(?:욕조|샤워부스)/.test(wt2) && /(?:변기|세면대)/.test(wt2)
        && !/타일|리모델링|올수리|덧방/.test(wt2)) {
        trade = 'repair'; sizeValue = 1; sizeUnit = '개소'; forcedKnown = true;
        const parts = [];
        if (/욕조/.test(wt2)) { addExtra('욕조 교체', 25, 37); parts.push('욕조'); } else parts.push('샤워부스');
        if (/변기/.test(wt2)) { addExtra('변기 교체', 47, 73); parts.push('변기'); } // 합산 하한 소실 2만 포함
        if (/세면대/.test(wt2)) { addExtra('세면대 교체', 42, 66); parts.push('세면대'); }
        forcedTitle = `${parts.join('·')} 교체`;
        hints.push(`${parts.join('·')}를 함께 교체하는 현장으로 읽어 품목마다 금액을 얹었습니다 — 욕실 전체 공사가 아닙니다.`);
        comboResolved = true;
      } else if (/싱크대/.test(wt2) && appliances.length && ['kitchen', 'plumbing'].includes(trade) && !/상판/.test(wt2)) {
        // 싱크대 길이가 후드 언급에 소실되던 것('싱크대랑 후드 교체 3m' 358만)
        const mLen = Number((wt2.match(/(\d+(?:\.\d+)?)\s*(?:m|미터)(?![2²])/) || [])[1]) || 0;
        if (mLen > 0 && mLen <= 10 && (!sizeValue || sizeUnit !== 'm')) { // 라운드751: 수전 공종 1개소로 잡힌 규모 교정
          sizeValue = mLen; sizeUnit = 'm'; forcedKnown = true; sizeNeedsCheck = false;
        }
        trade = 'kitchen';
        appliances.forEach((a) => addExtra(`${a} 교체`, 20, 42));
        // 라운드751: 싱크대·후드·수전에서 수전이 빠져 51만(수전만)으로 열렸다
        if (/수전/.test(wt2)) addExtra('수전 교체', 36, 51);
        forcedTitle = `싱크대·${appliances.join('·')}${/수전/.test(wt2) ? '·수전' : ''} 교체`;
        hints.push(`싱크대와 ${appliances.join('·')}를 함께 교체하는 현장으로 읽어 ${appliances.join('·')} 금액을 따로 얹었습니다 — 싱크대 기본형에는 포함되지 않습니다.`);
        comboResolved = true;
      } else if (/상판/.test(wt2) && /수전/.test(wt2) && trade === 'plumbing') {
        addExtra('싱크대 상판 교체', 94, 133);
        // 라운드741: 세 품목이면 세 번째가 빠졌다 — 상판·후드·수전 184만(후드 누락)
        if (/후드/.test(wt2)) addExtra('후드 교체', 20, 42);
        forcedTitle = /후드/.test(wt2) ? '싱크대 상판·후드·수전 교체' : '싱크대 상판·수전 교체';
        hints.push('상판과 수전을 함께 교체하는 현장으로 읽어 상판 금액을 따로 얹었습니다.');
        comboResolved = true;
      } else if (/수전/.test(wt2) && appliances.length && trade === 'plumbing' && !/변기|세면대|상판|싱크대/.test(wt2)) {
        // 라운드741: '수전이랑 후드랑 가스레인지 교체'가 수전만 51만으로 열렸다.
        appliances.forEach((a) => addExtra(`${a} 교체`, 20, 42));
        forcedTitle = `수전·${appliances.join('·')} 교체`;
        hints.push(`수전과 ${appliances.join('·')}를 함께 교체하는 현장으로 읽어 품목마다 금액을 얹었습니다.`);
        comboResolved = true;
      } else if (appliances.length >= 2 && trade === 'repair' && !/싱크대/.test(wt2)) {
        appliances.slice(1).forEach((a) => addExtra(`${a} 교체`, 20, 44));
        forcedTitle = `${appliances.join('·')} 교체`;
        hints.push(`${appliances.join('·')}를 함께 교체하는 현장으로 읽어 품목마다 금액을 얹었습니다 — 한 품목만이면 금액이 달라집니다.`);
        comboResolved = true;
      } else if (/수전/.test(wt2) && /후드/.test(wt2) && trade === 'repair') {
        addExtra('수전 교체', 36, 53);
        forcedTitle = '후드·수전 교체';
        hints.push('후드와 수전을 함께 교체하는 현장으로 읽어 수전 금액을 따로 얹었습니다.');
        comboResolved = true;
      } else if (/수전/.test(wt2) && appliances.length && trade === 'repair'
        && !/변기|세면대|싱크대|상판/.test(wt2)) {
        // 라운드761: '가스레인지랑 수전 둘 다 해주세요'가 가스레인지만 42만으로
        // 열렸다. 합산 시 부분수선 하한 2만이 사라져 clientDelta에 얹는다.
        addExtra('수전 교체', 36, 53);
        forcedTitle = `${appliances.join('·')}·수전 교체`;
        hints.push(`${appliances.join('·')}와 수전을 함께 교체하는 현장으로 읽어 수전 금액을 따로 얹었습니다.`);
        comboResolved = true;
      } else if (/(?:뚜껑|커버|시트)/.test(wt2) && /비데/.test(wt2) && trade === 'repair') {
        addExtra('비데 교체', 20, 44);
        forcedTitle = '변기 뚜껑·비데 교체';
        comboResolved = true;
      } else if (/변기/.test(wt2) && /세면대/.test(wt2) && /(?:수전|샤워기)/.test(wt2)) {
        if (trade === 'bathroom') {
          if (/수전/.test(wt2)) addExtra('수전 교체', 36, 51);
          if (/샤워기/.test(wt2)) addExtra('샤워기 교체', 36, 51);
        } else if (trade === 'plumbing') {
          addExtra('양변기·세면대 교체', 67, 101);
          // 라운드741: 수전·샤워기 둘 다면 샤워기가 빠졌다 (152만→203만)
          if (/수전/.test(wt2) && /샤워기/.test(wt2)) addExtra('샤워기 교체', 36, 51);
        }
        if (forcedExtraLines.length) {
          if (!sizeValue || sizeUnit === '모름') { sizeValue = 1; sizeUnit = '개소'; forcedKnown = true; }
          forcedTitle = /수전/.test(wt2) && /샤워기/.test(wt2) ? '변기·세면대·수전·샤워기 교체' : '변기·세면대·수전 교체';
          hints.push('변기·세면대와 수전을 함께 교체하는 현장으로 읽어 품목마다 금액을 얹었습니다.');
          comboResolved = true;
        }
      } else if (/세면대/.test(wt2) && /수전/.test(wt2) && !/변기/.test(wt2)) {
        if (trade === 'plumbing') addExtra('세면대 교체', 42, 64);
        else if (trade === 'bathroom') addExtra('수전 교체', 36, 51);
        // 라운드751: 샤워기까지 말했는데 빠져 115만으로 열렸다 (166만)
        if (/샤워기/.test(wt2)) addExtra('샤워기 교체', 36, 51);
        if (forcedExtraLines.length) { if (!sizeValue || sizeUnit === '모름') { sizeValue = 1; sizeUnit = '개소'; forcedKnown = true; } forcedTitle = /샤워기/.test(wt2) ? '세면대·수전·샤워기 교체' : '세면대·수전 교체'; comboResolved = true; }
      } else if (/변기/.test(wt2) && /수전/.test(wt2) && !/세면대|뚜껑|커버|시트/.test(wt2)) {
        if (trade === 'plumbing') addExtra('변기 교체', 47, 71);
        else if (trade === 'bathroom') addExtra('수전 교체', 36, 51);
        // 라운드761: '변기랑 비데랑 수전 다 해주세요'에서 비데가 빠졌다 (122만).
        if (/비데/.test(wt2)) addExtra('비데 교체', 20, 42);
        if (forcedExtraLines.length) { if (!sizeValue || sizeUnit === '모름') { sizeValue = 1; sizeUnit = '개소'; forcedKnown = true; } forcedTitle = /비데/.test(wt2) ? '변기·비데·수전 교체' : '변기·수전 교체'; comboResolved = true; }
      } else if (/변기/.test(wt2) && /샤워기/.test(wt2) && trade === 'bathroom') {
        addExtra('샤워기 교체', 36, 51);
        forcedTitle = '변기·샤워기 교체';
        comboResolved = true;
      } else if (/세면대/.test(wt2) && /샤워기/.test(wt2) && trade === 'bathroom') {
        addExtra('샤워기 교체', 36, 51);
        forcedTitle = '세면대·샤워기 교체';
        hints.push('세면대와 샤워기를 함께 교체하는 현장으로 읽어 샤워기 금액을 따로 얹었습니다.');
        comboResolved = true;
      } else if (/수전/.test(wt2) && /샤워기/.test(wt2) && trade === 'plumbing') {
        addExtra('샤워기 교체', 36, 51);
        forcedTitle = '수전·샤워기 교체';
        comboResolved = true;
      } else if (/비데/.test(wt2) && /수전/.test(wt2) && trade === 'plumbing') {
        addExtra('비데 교체', 20, 42);
        forcedTitle = '비데·수전 교체';
        comboResolved = true;
      } else if (/변기/.test(wt2) && /비데/.test(wt2) && trade === 'bathroom' && !/세면대|뚜껑|커버|시트/.test(wt2)) {
        // 라운드751: 비데·변기가 변기만 71만으로 열렸다 (113만)
        addExtra('비데 교체', 20, 42);
        forcedTitle = '변기·비데 교체';
        comboResolved = true;
      } else if (/변기/.test(wt2) && /비데/.test(wt2) && trade === 'repair') {
        addExtra('변기 교체', 47, 73);
        forcedTitle = '변기·비데 교체';
        hints.push('변기와 비데를 함께 교체하는 현장으로 읽어 변기 금액을 따로 얹었습니다.');
        comboResolved = true;
      } else if (/중문/.test(wt2) && /신발장/.test(wt2) && !/필름|시트지|페인트|도장/.test(wt2)) {
        trade = 'repair'; sizeValue = 1; sizeUnit = '개소'; forcedKnown = true;
        addExtra('신발장 교체', 20, 42, 'material');
        // 라운드741: 세 품목·개수가 빠졌다 — 중문·현관문·신발장 127만,
        // 방문 2개·중문·신발장 127만, 신발장 2개·중문 127만.
        const shoeN = Math.min(10, Number((normalizeNumerals(wt2).match(/신발장\s*(\d+)\s*개/) || [])[1]) || 1);
        for (let i = 1; i < shoeN; i += 1) addExtra('신발장 교체 (추가)', 20, 42, 'material');
        const titleParts2 = ['중문'];
        if (/현관문/.test(wt2)) { addExtra('현관문 교체', 32, 45); titleParts2.push('현관문'); }
        if (/방문/.test(wt2)) {
          const n = Math.min(10, Number((normalizeNumerals(wt2).match(/방문\s*(\d+)\s*(?:개|짝)/) || [])[1]) || 1);
          addExtra(`방문 교체 ${n}개`, n === 1 ? 32 : n === 2 ? 54 : 32 * n, n === 1 ? 45 : n === 2 ? 76 : 45 * n - 23);
          titleParts2.push(`방문 ${n}개`);
        }
        // 라운드751: '둘 다 해주세요'면 가격 엔진이 원문을 다시 읽어 중문 베이스가
        // 40만으로 잡힌다 — 교체·설치 동사가 원문에 없으면 차액을 얹는다.
        if (!/교체|설치/.test(notesText)) addExtra('중문 교체', 25, 45); // 라운드881: 노트 정규화(달고 싶어요·규격 숫자)로 베이스가 85만이면 차액을 또 얹지 않는다
        titleParts2.push(shoeN > 1 ? `신발장 ${shoeN}개` : '신발장');
        forcedTitle = `${titleParts2.join('·')} 교체`;
        comboResolved = true;
      } else if (/현관문/.test(wt2) && /신발장/.test(wt2) && !/필름|시트지|페인트|도장/.test(wt2)) {
        trade = 'carpentry'; sizeValue = 1; sizeUnit = '개소'; forcedKnown = true;
        addExtra('신발장 교체', 20, 42);
        forcedTitle = '현관문·신발장 교체';
        comboResolved = true;
      } else if (/중문/.test(wt2) && /방문/.test(wt2) && !/필름|시트지|페인트|도장/.test(wt2)) {
        const n = Math.min(10, Number((normalizeNumerals(wt2).match(/방문\s*(\d+)\s*(?:개|짝)/) || [])[1]) || 1);
        addExtra(`방문 교체 ${n}개`, n === 1 ? 32 : n === 2 ? 54 : 32 * n, n === 1 ? 45 : n === 2 ? 76 : 45 * n - 23);
        forcedTitle = `중문·방문 ${n}개 교체`;
        hints.push(`중문과 방문 ${n}개를 함께 교체하는 현장으로 읽어 방문 금액을 따로 얹었습니다.`);
        comboResolved = true;
      } else if (/현관문/.test(wt2) && /중문/.test(wt2) && !/필름|시트지|페인트|도장/.test(wt2)) {
        addExtra('현관문 교체', 32, 45);
        forcedTitle = '현관문·중문 교체';
        hints.push('현관문과 중문을 함께 교체하는 현장으로 읽어 현관문 금액을 따로 얹었습니다.');
        comboResolved = true;
      } else if (/방문/.test(wt2) && /현관문/.test(wt2) && !/필름|시트지|페인트|도장/.test(wt2)) {
        addExtra('현관문 교체', 32, 45);
        forcedTitle = '방문·현관문 교체';
        comboResolved = true;
      } else if (/도어락/.test(wt2) && /현관문/.test(wt2) && !/필름|시트지|페인트|도장/.test(wt2)) {
        addExtra('현관문 교체', 32, 47);
        // 라운드741: 도어락·방충망·현관문에서 방충망이 빠졌다 (87만)
        if (/방충망/.test(wt2)) addExtra('방충망 교체', 20, 42);
        forcedTitle = /방충망/.test(wt2) ? '현관문·도어락·방충망 교체' : '현관문·도어락 교체';
        comboResolved = true;
      } else if (/환풍기/.test(wt2) && /조명/.test(wt2) && trade === 'electric') {
        addExtra('조명 교체', 35, 49, 'labor');
        // 라운드741: 환풍기·조명·거울에서 거울이 빠졌다 (98만)
        if (/거울/.test(wt2) && !/거울장/.test(wt2)) addExtra('거울 교체', 20, 42);
        forcedTitle = /거울/.test(wt2) && !/거울장/.test(wt2) ? '환풍기·조명·거울 교체' : '환풍기·조명 교체';
        comboResolved = true;
      } else if (/인터폰/.test(wt2) && /도어락/.test(wt2) && trade === 'electric') {
        addExtra('도어락 교체', 20, 42);
        forcedTitle = '인터폰·도어락 교체';
        comboResolved = true;
      } else if (/싱크대\s*(?:필름|시트지)/.test(wt2) && trade === 'film' && /(?:방문|현관문|중문|문짝)/.test(wt2)) {
        addExtra('싱크대 필름 시공', 20, 44);
        hints.push('싱크대 필름과 문 필름을 함께 시공하는 현장으로 읽어 싱크대 필름 금액을 따로 얹었습니다.');
        comboResolved = true;
      } else if (/싱크대\s*(?:필름|시트지)/.test(wt2) && trade === 'film' && /(?:신발장|붙박이장)\s*(?:필름|시트지)/.test(wt2)) {
        // 라운드741: 싱크대 필름·신발장 필름이 한쪽만 45만으로 열렸다.
        const item = /신발장/.test(wt2) ? '신발장' : '붙박이장';
        addExtra(`${item} 필름 시공`, 20, 44);
        forcedTitle = `싱크대·${item} 필름 시공`;
        hints.push(`싱크대 필름과 ${item} 필름을 함께 시공하는 현장으로 읽어 ${item} 필름 금액을 따로 얹었습니다.`);
        comboResolved = true;
      } else if (/도어락/.test(wt2) && /방충망/.test(wt2) && !/현관문|중문|방문/.test(wt2)) {
        // 라운드741: 도어락·방충망이 한쪽만 42만으로 열렸다.
        trade = 'repair'; sizeValue = 1; sizeUnit = '개소'; forcedKnown = true;
        addExtra('방충망 교체', 20, 44);
        forcedTitle = '도어락·방충망 교체';
        comboResolved = true;
      } else if (/(?:거울|수건걸이|휴지걸이)/.test(wt2)
        && ['거울', '수건걸이', '휴지걸이'].filter((a) => wt2.includes(a)).length >= 2
        && !/거울장|수납장|변기|세면대|타일|리모델링/.test(wt2)) {
        // 라운드741: 욕실 거울·수건걸이·휴지걸이가 한 품목 42만으로 열렸다.
        const items = ['거울', '수건걸이', '휴지걸이'].filter((a) => wt2.includes(a));
        trade = 'repair'; sizeValue = 1; sizeUnit = '개소'; forcedKnown = true;
        items.slice(1).forEach((a) => addExtra(`${a} 교체`, 20, 44));
        forcedTitle = `${items.join('·')} 교체`;
        hints.push(`${items.join('·')}를 함께 교체하는 현장으로 읽어 품목마다 금액을 얹었습니다.`);
        comboResolved = true;
      } else if (/샤워부스/.test(wt2) && /욕조/.test(wt2) && !/타일|리모델링|변기|세면대/.test(wt2)) {
        // 라운드741: 샤워부스·욕조가 부스만 42만 무게이트로 열렸다 (욕조 단독 79만).
        trade = 'repair'; sizeValue = 1; sizeUnit = '개소'; forcedKnown = true;
        addExtra('욕조 교체', 47, 79);
        forcedTitle = '샤워부스·욕조 교체';
        hints.push('샤워부스와 욕조를 함께 교체하는 현장으로 읽어 욕조 금액을 따로 얹었습니다 — 배관·방수 범위에 따라 금액이 달라지니 확인해 주세요.');
        comboResolved = true;
      } else if (/변기/.test(wt2) && /세면대/.test(wt2) && /비데/.test(wt2) && trade === 'bathroom') {
        // 라운드741: 변기·비데·세면대에서 비데가 빠졌다 (101만).
        addExtra('비데 교체', 20, 42);
        forcedTitle = '변기·세면대·비데 교체';
        comboResolved = true;
      } else if (trade === 'electric'
        && ['조명', '전등', '콘센트', '스위치'].filter((a) => wt2.includes(a)).length >= 2
        && !/환풍기|인터폰|도어락/.test(wt2)) {
        // 라운드741: 조명·콘센트·스위치가 1개소 49만, 전등 3개·콘센트 2개가
        // 2개소 54만으로 열렸다 — 전기 소품목은 총 개수가 규모다.
        const wtN2 = normalizeNumerals(wt2);
        const items = ['조명', '전등', '콘센트', '스위치'].filter((a) => wt2.includes(a));
        const total = items.reduce((s, a) => s + Math.min(20, Number((wtN2.match(new RegExp(`${a}\\s*(\\d+)\\s*개`)) || [])[1]) || 1), 0);
        sizeValue = total; sizeUnit = '개소'; forcedKnown = true; sizeNeedsCheck = false;
        forcedTitle = `${items.join('·')} 교체 ${total}개소`;
        hints.push(`전기 소품목 ${total}개소로 읽어 개수 기준으로 계산했습니다 — 배선까지면 금액이 달라지니 확인해 주세요.`);
        comboResolved = true;
      } else if (/중문/.test(wt2) && /도어락/.test(wt2) && !/신발장|현관문|방문|필름|시트지/.test(wt2)) {
        // 라운드761: '중문이랑 도어락 둘 다 해주세요'가 중문만 85만으로 열렸다.
        trade = 'repair'; sizeValue = 1; sizeUnit = '개소'; forcedKnown = true;
        addExtra('도어락 교체', 20, 42);
        if (!/교체|설치/.test(notesText)) addExtra('중문 교체', 25, 45); // 라운드881: 노트 정규화(달고 싶어요·규격 숫자)로 베이스가 85만이면 차액을 또 얹지 않는다
        forcedTitle = '중문·도어락 교체';
        comboResolved = true;
      } else if (/신발장/.test(wt2) && /도어락/.test(wt2) && !/중문|현관문|방문|필름|시트지/.test(wt2)) {
        // 라운드761: '신발장이랑 도어락 둘 다 해주세요'가 도어락만 42만으로 열렸다.
        trade = 'repair'; sizeValue = 1; sizeUnit = '개소'; forcedKnown = true;
        addExtra('신발장 교체', 20, 44); // 합산 하한 소실 2만 포함
        // 라운드791: 신발장 두 개+도어락에서 수량이 빠졌다 (84만)
        for (let i = 1; i < shoeQty791; i += 1) addExtra('신발장 교체 (추가)', 20, 42);
        forcedTitle = shoeQty791 > 1 ? `신발장 ${shoeQty791}개·도어락 교체` : '신발장·도어락 교체';
        comboResolved = true;
      } else if (/방충망/.test(wt2) && /현관문/.test(wt2) && !/도어락|중문|신발장|필름|시트지/.test(wt2)) {
        // 라운드761: '방충망이랑 현관문 둘 다 해주세요'가 현관문만 45만으로 열렸다.
        addExtra('방충망 교체', 20, 42);
        forcedTitle = '현관문·방충망 교체';
        comboResolved = true;
      } else if (/도어락/.test(wt2) && /비데/.test(wt2) && !/변기|세면대|수전|필름|시트지/.test(wt2)) {
        // 라운드771: '도어락이랑 비데 해주세요'가 도어락만 42만으로 열렸다 (84만).
        trade = 'repair'; sizeValue = 1; sizeUnit = '개소'; forcedKnown = true;
        addExtra('비데 교체', 20, 44); // 합산 하한 소실 2만 포함
        forcedTitle = '도어락·비데 교체';
        hints.push('도어락과 비데를 함께 교체하는 현장으로 읽어 비데 금액을 따로 얹었습니다.');
        comboResolved = true;
      } else if (/방충망/.test(wt2) && /방문/.test(wt2) && !/중문|현관문|신발장|필름|시트지/.test(wt2)) {
        // 라운드771: '방충망이랑 방문 해주세요'가 방충망만 42만으로 열렸다 (87만).
        trade = 'repair'; sizeValue = 1; sizeUnit = '개소'; forcedKnown = true;
        addExtra('방문 교체', 32, 47); // 합산 하한 소실 2만 포함
        forcedTitle = '방충망·방문 교체';
        hints.push('방충망과 방문을 함께 교체하는 현장으로 읽어 방문 금액을 따로 얹었습니다.');
        comboResolved = true;
      } else if (/환풍기/.test(wt2) && /거울/.test(wt2) && !/거울장|조명|변기|세면대|타일|리모델링/.test(wt2)) {
        // 라운드771: '환풍기랑 거울 해주세요'가 환풍기만 49만으로 열렸다 (91만).
        trade = 'electric'; sizeValue = 1; sizeUnit = '개소'; forcedKnown = true;
        addExtra('거울 교체', 20, 42);
        forcedTitle = '환풍기·거울 교체';
        hints.push('환풍기와 거울을 함께 교체하는 현장으로 읽어 거울 금액을 따로 얹었습니다.');
        comboResolved = true;
      } else if (/방문/.test(wt2) && /신발장/.test(wt2) && !/중문|현관문|필름|시트지/.test(wt2)) {
        // 라운드761: '방문이랑 신발장 둘 다 해주세요'가 42만으로 열렸다.
        addExtra('방문 교체', 32, 47); // 합산 하한 소실 2만 포함
        forcedTitle = '방문·신발장 교체';
        comboResolved = true;
      } else if (/신발장/.test(wt2) && !/중문|현관문|방문|필름|시트지/.test(wt2) && (shoeQty791 > 1 || !otherSingleton791)) {
        // 라운드751: 신발장 2개 단독이 1개값 42만으로 열렸다 — 개수만큼 얹는다.
        const shoeN2 = Math.min(10, Number((normalizeNumerals(wt2).match(/신발장\s*(\d+)\s*개/) || [])[1]) || 1);
        if (shoeN2 > 1) {
          trade = 'carpentry'; sizeValue = 1; sizeUnit = '개소'; forcedKnown = true;
          for (let i = 1; i < shoeN2; i += 1) addExtra('신발장 교체 (추가)', 20, 42);
          forcedTitle = `신발장 교체 ${shoeN2}개`;
          comboResolved = true;
        }
      } else if (/붙박이장\s*(?:\d+|한|두|세|네|다섯|여섯)\s*개/.test(normalizeNumerals(wt2))
        && !/중문|현관문|방문|신발장|필름|시트지|제작/.test(wt2)
        && !/변기|세면대|비데|수전|샤워기|후드|거울(?!장)|수건걸이|휴지걸이|도어락|방충망|환풍기|조명|전등|콘센트|스위치/.test(wt2)) {
        // 라운드801 전수28차: 붙박이장 수량 명시가 규모 미정(62만)으로
        // 열려 한 개·두 개·세 개가 같은 값이었다 — 신발장과 같은 개소 모델.
        const builtinN = Math.min(10, Number((normalizeNumerals(wt2).match(/붙박이장\s*(\d+)\s*개/) || [])[1]) || 1);
        trade = 'carpentry'; sizeValue = 1; sizeUnit = '개소'; forcedKnown = true;
        for (let i = 1; i < builtinN; i += 1) addExtra('붙박이장 교체 (추가)', 20, 42);
        forcedTitle = `붙박이장 교체 ${builtinN}개`;
        comboResolved = true;
      } else if (/변기/.test(wt2) && /세면대/.test(wt2) && !/비데|수전|샤워기|타일|리모델링|덧방/.test(wt2)
        && /중문|현관문|방문|신발장|거울(?!장)|수건걸이|휴지걸이|도어락|방충망|환풍기|조명|전등|콘센트|스위치|후드|가스레인지|인덕션|쿡탑|식기세척기|붙박이장/.test(wt2)) {
        // 라운드791 전수27차: 도기 세트(101만)에 제3 품목이 붙으면 집합
        // 분기의 dogiSet 제외 때문에 거울·환풍기가 소실되고, 도어락은
        // 도기 세트까지 사라졌다(42만). 세트 베이스에 품목만 얹는다.
        const DOGI_EXTRA = {
          중문: [85, 59], 현관문: [45, 32], 방문: [45, 32], 신발장: [42, 20],
          거울: [42, 20], 수건걸이: [42, 20], 휴지걸이: [42, 20], 도어락: [42, 20],
          방충망: [42, 20], 환풍기: [49, 35], 조명: [49, 35], 전등: [49, 35], 붙박이장: [42, 20], // 라운드801
          콘센트: [49, 35], 스위치: [49, 35], 후드: [42, 20], 가스레인지: [42, 20],
          인덕션: [42, 20], 쿡탑: [42, 20], 식기세척기: [42, 20],
        };
        trade = 'bathroom'; sizeValue = 1; sizeUnit = '개소'; forcedKnown = true;
        if (partial.on) partial = { on: false };
        finalScopes = [];
        subScopes.splice(0, subScopes.length);
        const extraNames = [];
        for (const [name, [price, amount]] of Object.entries(DOGI_EXTRA)) {
          const present = name === '거울' ? /거울(?!장)/.test(wt2) : wt2.includes(name);
          if (!present) continue;
          const q = Math.min(10, Number((normalizeNumerals(wt2).match(new RegExp(`${name}\\s*(\\d+)\\s*(?:개|짝|대|곳)`)) || [])[1]) || 1);
          addExtra(`${name} 교체${q > 1 ? ` ${q}개` : ''}`, amount * q, price * q);
          extraNames.push(q > 1 ? `${name} ${q}개` : name);
        }
        forcedTitle = `변기·세면대·${extraNames.join('·')} 교체`;
        hints.push(`변기·세면대와 ${extraNames.join('·')}를 함께 교체하는 현장으로 읽어 품목마다 금액을 얹었습니다 — 욕실 전체 공사가 아닙니다.`);
        comboResolved = true;
      } else if (!forcedScopeQuestion
        && !/싱크대|상판|보일러|온수기|필름|시트지|페인트|도장|욕조|샤워부스|수납장|거울장|붙박이(?!장)|붙박이장\s*(?:제작|공사)?\s*\d|뚜껑|커버|인터폰|선반|몰딩|걸레받이|실리콘|줄눈/.test(wt2)) { // 라운드801: 붙박이장도 단독 품목집합 (제작 길이형만 제외)
        // 라운드781 전수26차: 단독 품목 합산을 쌍 열거가 아니라 품목집합으로
        // 읽는다 — '후드랑 비데·거울이랑 조명·방문이랑 도어락·세면대랑 비데'처럼
        // 앞 분기에 없는 조합이 한 품목만으로 열리던 소실 방지. 단독가를
        // 품목마다 얹고 베이스(부분수선 1개소, 중문 설치면 85만)를 한 번 뺀다.
        // 전기 소품목끼리는 개소 합산(54만)이 설계라 여기서 다루지 않는다.
        const SINGLETONS = [
          ['중문', 85, 59, 85], ['현관문', 45, 32, 31], ['방문', 45, 32, 31], ['신발장', 42, 20, 42],
          ['변기', 71, 47, 71], ['세면대', 64, 42, 64], ['비데', 42, 20, 42],
          ['수전', 51, 36, 51], ['샤워기', 51, 36, 51],
          ['후드', 42, 20, 42], ['가스레인지', 42, 20, 42], ['인덕션', 42, 20, 42],
          ['쿡탑', 42, 20, 42], ['식기세척기', 42, 20, 42],
          ['거울', 42, 20, 42], ['수건걸이', 42, 20, 42], ['휴지걸이', 42, 20, 42],
          ['도어락', 42, 20, 42], ['방충망', 42, 20, 42],
          ['환풍기', 49, 35, 49], ['조명', 49, 35, 49], ['전등', 49, 35, 49],
          ['콘센트', 49, 35, 49], ['스위치', 49, 35, 49], ['붙박이장', 42, 20, 42], // 라운드801
        ];
        const wtN3 = normalizeNumerals(wt2);
        const found = SINGLETONS
          .map(([name, price, amount, addl]) => {
            const idx = name === '거울' ? wt2.search(/거울(?!장)/) : wt2.indexOf(name);
            if (idx < 0) return null;
            const qtyM = wtN3.match(new RegExp(`${name}\\s*(\\d+)\\s*(?:개|짝|대|곳)`));
            const qty = Math.min(10, Math.max(1, qtyM ? Number(qtyM[1]) : 1));
            return {
              name, idx, qty,
              delta: price + (qty - 1) * addl,
              amount: amount + (qty - 1) * Math.round(amount * addl / price),
            };
          })
          .filter(Boolean)
          .sort((a, b) => a.idx - b.idx);
        const electricOnly = found.every((f) => ['환풍기', '조명', '전등', '콘센트', '스위치'].includes(f.name));
        // 변기+세면대는 도기 세트 조정가(101만) 기존 경로 유지
        const dogiSet = found.some((f) => f.name === '변기') && found.some((f) => f.name === '세면대');
        if (found.length >= 2 && !electricOnly && !dogiSet) {
          trade = 'repair'; sizeValue = 1; sizeUnit = '개소'; forcedKnown = true;
          if (partial.on) partial = { on: false };
          finalScopes = [];
          subScopes.splice(0, subScopes.length);
          // 베이스 금액은 가장 큰 품목 줄에서 한 번만 뺀다 (이중 계산 방지)
          const baseClient = found.some((f) => f.name === '중문') && /교체|설치|갈아|바꾸/.test(notesText) ? 85 : 42; // 라운드881: 노트 기준
          const baseItem = found.reduce((a, b) => (b.delta > a.delta ? b : a), found[0]);
          for (const f of found) {
            let { delta, amount } = f;
            if (f === baseItem) {
              amount = Math.round(amount * Math.max(0, delta - baseClient) / delta);
              delta -= baseClient - 2; // 합산 시 부분수선 최소하한 소실 2만 보정 (기존 쌍 분기와 동일)
            }
            if (delta !== 0) addExtra(`${f.name} 교체${f.qty > 1 ? ` ${f.qty}개` : ''}`, amount, delta);
          }
          forcedTitle = `${found.map((f) => (f.qty > 1 ? `${f.name} ${f.qty}개` : f.name)).join('·')} 교체`;
          hints.push(`${found.map((f) => f.name).join('·')}를 함께 교체하는 현장으로 읽어 품목마다 금액을 얹었습니다 — 한 품목만이면 금액이 달라집니다.`);
          comboResolved = true;
        }
      }
      // 라운드751: '중문만 해주세요'는 원문에 교체·설치 동사가 없어 가격 엔진이
      // 중문을 42만으로 잡는다(설치 85만) — 단독일 때 차액을 얹는다.
      // 라운드761: 오타 '중뭉 설치해주세요'도 엔진이 품목을 못 읽어 42만이다.
      if (/중문/.test(wt2) && !/신발장|현관문|방문|필름|시트지|철거|떼어|제거/.test(wt2)
        && (!/교체|설치/.test(notesText) || /중뭉/.test(text)) && !forcedExtraLines.length) { // 라운드881: 노트에 설치·교체가 있으면 베이스 85만
        trade = 'repair'; sizeValue = 1; sizeUnit = '개소'; forcedKnown = true;
        addExtra('중문 교체', 25, 45);
        // 라운드791: '중문 두 짝 해주세요'가 1짝값 85만으로 열렸다 — 짝수만큼 얹는다
        const midQty791 = Math.min(10, Number((normalizeNumerals(wt2).match(/중문\s*(\d+)\s*(?:개|짝|틀)/) || [])[1]) || 1);
        if (midQty791 > 1) addExtra(`중문 교체 (추가 ${midQty791 - 1}짝)`, 59 * (midQty791 - 1), 84 * (midQty791 - 1));
        forcedTitle = `중문 설치 ${midQty791}개`;
        comboResolved = true;
      }
      // 라운드761: 오타 '현관뭉 교체해주세요'는 엔진이 목공 1개소 42만으로
      // 잡는다(현관문 교체 45만) — 단독일 때 차액을 얹는다.
      if (/현관뭉/.test(text) && !/중문|신발장|방문|필름|시트지/.test(wt2)
        && !forcedExtraLines.length) {
        trade = 'carpentry'; sizeValue = 1; sizeUnit = '개소'; forcedKnown = true;
        addExtra('현관문 교체', 2, 5); // 합산 하한 소실 2만 포함
        forcedTitle = '현관문 교체 1개';
        comboResolved = true;
      }
      // 라운드781: 쌍 분기가 먼저 잡혀 세 번째 품목이 빠지는 경우
      // ('후드랑 비데랑 도어락'에서 후드 소실) — 제목에 없는 단독 품목을
      // 잔여로 얹어 품목집합 합산을 완성한다.
      if (comboResolved && forcedExtraLines.length && forcedTitle
        && !/보일러|온수기|필름|시트지|페인트|도장|수납장|거울장|붙박이(?!장)|붙박이장\s*(?:제작|공사)?\s*\d|인터폰|선반|몰딩|걸레받이|실리콘|줄눈/.test(wt2)) { // 라운드801
        const RESIDUAL = {
          중문: [85, 59], 현관문: [45, 32], 방문: [45, 32], 신발장: [42, 20],
          변기: [71, 47], 세면대: [64, 42], 비데: [42, 20], 수전: [51, 36], 샤워기: [51, 36],
          후드: [42, 20], 가스레인지: [42, 20], 인덕션: [42, 20], 쿡탑: [42, 20], 식기세척기: [42, 20],
          거울: [42, 20], 수건걸이: [42, 20], 휴지걸이: [42, 20], 도어락: [42, 20], 방충망: [42, 20],
          환풍기: [49, 35], 조명: [49, 35], 전등: [49, 35], 콘센트: [49, 35], 스위치: [49, 35], 붙박이장: [42, 20], // 라운드801
        };
        // 라운드791: 쌍 분기가 잡혀도 중문·신발장 수량은 빠졌다
        // ('중문 두 짝이랑 신발장' 127만) — 제목에 품목이 있어도 수량분을 얹는다.
        for (const [name, unitDelta, unitAmount] of [['중문', 84, 59], ['신발장', 42, 20]]) {
          const q = Math.min(10, Number((normalizeNumerals(wt2).match(new RegExp(`${name}\\s*(\\d+)\\s*(?:개|짝|틀)`)) || [])[1]) || 1);
          if (q > 1 && forcedTitle.includes(name)
            && !forcedTitle.includes(`${name} ${q}개`) && !forcedTitle.includes(`${name} 교체 ${q}개`)
            && !forcedExtraLines.some((l) => l.name.startsWith(name) && l.name.includes('추가'))) {
            addExtra(`${name} 교체 (추가 ${q - 1}개)`, unitAmount * (q - 1), unitDelta * (q - 1));
            hints.push(`${name} ${q}개로 읽어 추가 ${q - 1}개 금액을 따로 얹었습니다.`);
          }
        }
        for (const [name, [price, amount]] of Object.entries(RESIDUAL)) {
          const present = name === '거울' ? /거울(?!장)/.test(wt2) : wt2.includes(name);
          if (!present || forcedTitle.includes(name)) continue;
          addExtra(`${name} 교체`, amount, price);
          forcedTitle = forcedTitle.replace(/\s*교체$/, '') + `·${name} 교체`;
          hints.push(`${name}도 함께 교체하는 현장으로 읽어 ${name} 금액을 따로 얹었습니다.`);
        }
      }
    }
    // 보일러·온수기 교체 과소 — 설비 1개소(51만)에는 기기 본체값이 없다.
    // 본체·연통·설치를 추가줄로 얹는다 (보일러 51→121만 · 온수기 51→81만).
    if (trade === 'plumbing' && /(?:보일러|온수기)/.test(wt2)
      && /교체|설치|새로|갈아|바꾸/.test(wt2)
      && !/철거|제거|수리|점검|청소|배관\s*(?:공사|교체)|누수/.test(wt2)
      && !/보일러실/.test(wt2)) {
      const units = Math.min(10, Number(sizeValue) || 1);
      const hasBoiler = /보일러/.test(wt2);
      const hasHeater = /온수기/.test(wt2);
      const hasDistributor = /분배기/.test(wt2);
      if (hasBoiler && hasDistributor && !hasHeater) {
        addExtra('보일러 교체 (본체·설치 포함)', 85, 121);
        forcedTitle = '보일러·분배기 교체';
      } else {
        if (hasBoiler) addExtra(`보일러 본체·연통·설치${units > 1 ? ` ${units}대` : ''}`, 45 * units, 70 * units);
        if (hasHeater) addExtra(`온수기 본체·설치${units > 1 && !hasBoiler ? ` ${units}대` : ''}`, hasBoiler ? 57 : 21 * units, hasBoiler ? 81 : 30 * units);
        // 라운드741: 보일러·수전에서 수전이 빠졌다 (121만)
        if (/수전/.test(wt2)) addExtra('수전 교체', 36, 51);
        // 라운드761: '보일러랑 샤워기 둘 다 해주세요'에서 샤워기가 빠졌다 (121만).
        if (/샤워기/.test(wt2)) addExtra('샤워기 교체', 36, 51);
        forcedTitle = hasBoiler && hasHeater ? '보일러·온수기 교체'
          : hasBoiler ? `보일러 교체 ${units}대` : `온수기 교체 ${units}대`;
      }
      hints.push('기기 본체·연통·설치비를 포함해 계산했습니다 — 저가형이거나 자재를 직접 사 오시면 금액이 달라지니 확인해 주세요.');
      comboResolved = true;
    }
    // 도장 공종 — 부분수선 제목·79만(24평)으로 열리던 과소. 퍼티·보양·2회
    // 도장 몫을 얹어 복합 도장 범위(24평 약 115만)와 맞춘다.
    if (trade === 'repair' && py2 >= 8 && /(?:도장|페인트)/.test(wt2)
      && !/외벽|옥상|담장|방수|에폭시|탄성|베란다|발코니|방문|현관문|중문|도배|장판|타일|철거|리모델링|인테리어/.test(wt2)
      && !(/천장/.test(wt2) && !/벽/.test(wt2))
      && !forcedExtraLines.length) {
      addExtra('도장 퍼티·보양·2회 도장', Math.round(py2 * 1.0), Math.round(py2 * 1.5), 'labor');
      forcedTitle = `${py2}평 도장`;
      hints.push('실내 도장으로 읽어 퍼티·보양·2회 도장까지 포함해 계산했습니다 — 바탕 상태와 색상에 따라 금액이 달라지니 확인해 주세요.');
      comboResolved = true;
    }
    // 베란다·거실 확장 누락 — 도배·장판·창호·욕실과 함께 말하면 확장이
    // 통째로 빠지던 과소. 확장 최소 추정 + 범위 확인 게이트로 얹는다.
    if (/(?:베란다|발코니|거실)\s*확장/.test(wt2)
      && !/확장된|확장한|이미\s*확장|확장\s*(?:철거|제거|원상복구|복구)/.test(wt2)
      && trade !== 'carpentry' && !forcedTitle.includes('확장 철거')) {
      const extPy = py2 ? Math.max(2, Math.round(py2 / 8)) : 3;
      const extClient = 17 * extPy + 10;
      addExtra('베란다 확장 (최소 추정)', Math.round(extClient * 0.7), extClient, 'labor');
      if (!forcedScopeQuestion) {
        forcedScopeQuestion = '베란다 확장이 함께 적혀 있습니다. 단열·창호·바닥 난방까지 포함인지 확인해 주세요. 지금 금액은 확장 최소 추정을 얹은 것이라 확인 전에는 견적을 보낼 수 없습니다.';
      }
      hints.push(`베란다 확장을 확장 면적 약 ${extPy}평 최소 추정으로 얹었습니다 — 단열·창호·난방 범위에 따라 금액이 크게 달라집니다.`);
      comboResolved = true;
    }
    // 라운드741: '3층 건물 전체 철거 60평'이 구조물 철거가(2,103만)로
    // 무게이트로 열렸다 — 인테리어 철거와 다른 공사라 확인 없이 보내면 안 된다.
    if (trade === 'demolition' && /(?:건물\s*전체|전체\s*건물)\s*(?:철거|해체)/.test(wt2)) {
      if (!forcedScopeQuestion) {
        forcedScopeQuestion = '건물 전체 철거로 읽었습니다. 구조물 철거는 인테리어 철거와 달라 해체 계획·신고·폐기물 처리 범위를 먼저 확인해야 합니다. 지금 금액은 구조물 기준 추정이라 확인 전에는 견적을 보낼 수 없습니다.';
      }
      hints.push('건물 전체 철거로 읽어 구조물 철거 기준으로 계산했습니다 — 실내 철거만이면 금액이 크게 달라지니 범위를 확인해 주세요.');
    }
  }

  // ── 안내 행 ────────────────────────────────────────────
  const rows = [
    {
      label: '공종',
      value: trade === 'combined' ? `복합 (${combinedTitle(Array.from(new Set(subScopes)))})` : TRADES[trade]?.label || '미분류',
    },
  ];
  if (sizeValue) rows.push({ label: '규모', value: combinedAnchorDesc || `${sizeValue}${sizeUnit}` });
  else if ((areaDefaulted || unitDefaulted || negativeSize) && !partial.on) rows.push({ label: '규모', value: '미정 — 확인 필요' });
  if (partitionInfo) {
    rows.push({
      label: '가벽',
      value: `${partitionInfo.meters ? `${partitionInfo.meters}m` : '길이 확인 필요'}${partitionInfo.rooms ? ` · 룸·문 ${partitionInfo.rooms}개` : ''}`,
    });
  }
  if (signals.space) rows.push({ label: '공간', value: signals.space });
  if (signals.service) rows.push({ label: '요청', value: signals.service });
  if (region || location) rows.push({ label: '지역', value: location || region });
  if (floor) rows.push({ label: '층 / 엘베', value: `${floor}층 · ${elevator === 'no' ? '없음' : elevator === 'yes' ? '있음' : '확인 필요'}` });
  // 폐기물은 톤당 단가가 아니라 차량 실비(반차 26 · 1톤 42.5 · 2.5톤 75만)로 계산한다 (v3.20)
  if (trade === 'waste') {
    const rangeNote = facts.tonRange ? ` · 요청서 ${facts.tonRange.min}톤~${facts.tonRange.max}톤` : '';
    rows.push({ label: '처리', value: `${wasteVehicleLabel || '1톤 1차'}${unitDefaulted ? ' (가정 — 양 확인 필요)' : ''} · 차량 실비 기준(상차·운반·처리 포함)${rangeNote}` });
  }
  if (trade === 'labor') rows.push({ label: '청구 기준', value: '1명 1일 26만원(원가 19만)' });
  if (trade === 'plaster' && extraWorks.length) rows.push({ label: '추가', value: extraWorks.join(' · ') });
  if (excludedWorks.length) rows.push({ label: '제외', value: excludedWorks.join(' · ') });

  // ── 제목 ───────────────────────────────────────────────
  const titleParts = [];
  if (region) titleParts.push(region);
  else if (locMatch?.[2]) titleParts.push(locMatch[2]);
  if (sizeValue) titleParts.push(`${sizeValue}${sizeUnit}`);
  titleParts.push(
    partitionInfo
      ? `가벽${partitionInfo.rooms ? `·룸${partitionInfo.rooms}` : ''} 목공`
      : trade === 'combined'
      ? combinedTitle(Array.from(new Set(subScopes)))
      : trade === 'wallpaper' ? wallpaperLabel(text) : TRADE_TITLE[trade] || '현장'
  );
  let suggestTitle = trade === 'unclassified' ? '새 현장' : titleParts.join(' ');
  if (partial.on) suggestTitle = partialTitle(partial.items, { region, pyung: sizeUnit === '평' ? parseFloat(sizeValue) || 0 : 0 });
  if (fixtureOnlyText) suggestTitle = sizeValue ? `${sizeValue}${sizeUnit} 집기만 철거` : '집기만 철거';
  if (singleFixture && trade === 'bathroom') {
    const label = singleFixture.fixture === 'both' ? '양변기·세면대만' : singleFixture.fixture === 'basin' ? '세면대만' : singleFixture.fixture === 'showerbooth' ? '샤워부스만' : singleFixture.fixture === 'bathtub' ? '욕조만' : '변기만';
    suggestTitle = `${label} 교체 ${singleFixture.count}개`;
  }
  if (forcedTitle) suggestTitle = region && !forcedTitle.startsWith(region) ? `${region} ${forcedTitle}` : forcedTitle; // 라운드321~329

  // ── patch ─────────────────────────────────────────────
  const patch = {
    trade,
    sizeValue: sizeValue === '' ? '' : String(sizeValue),
    sizeUnit: sizeUnit || TRADES[trade]?.defaultUnit || '평',
    rawInput: text,
    notes: notesText,
    parseHints: hints,
    survey,
    lifting: { floor: floor || '', elevator, ...(basement ? { basement: true } : {}), ...(isLadderBlockedText(text) ? { ladderAllowed: 'no' } : {}) },
    extraWorks,
    excludedWorks,
    subScopes: finalScopes,
    excludedScopes,
    ...(partitionInfo ? { partition: partitionInfo } : {}),
    ...(signals.space ? { spaceType: signals.space } : {}),
    // 현장 성격·서비스 대상 — 가격(상가 원상복구 하한)은 살리고 공법 판단에서는 지운다
    // 자동 추론은 placeInferred에만 — 부모님 답(placeAnswer/c.place)과 분리 (라운드32)
    ...(spec.place ? { placeInferred: spec.place } : {}),
    ...(attrs.placeText ? { placeText: attrs.placeText } : {}),
    ...(attrs.accessText ? { accessText: attrs.accessText } : {}),
    ...(sheet.source ? { source: sheet.source } : {}),
    ...(signals.service ? { serviceType: signals.service } : {}),
    ...(signals.budget || budgetMatch ? { clientBudget: (budgetMatch || [])[1] ? `${budgetMatch[1]}만원${budgetMatch[2] || ''}` : '' } : {}),
  };
  if (forcedExtraLines.length) patch.extraLines = forcedExtraLines;
  if (region) patch.region = region;
  if (location) patch.location = location;
  if (phoneMatch) patch.clientPhone = `${phoneMatch[1]}-${phoneMatch[2]}-${phoneMatch[3]}`;
  if (trade === 'labor') {
    // 인원을 안 말했으면 가정 1명을 규모로 채우지 않는다 — 규모 미정으로 게이트가 막는다 (라운드12)
    if (!unitDefaulted || forcedKnown) {
      patch.sizeValue = String(forcedKnown && sizeValue ? sizeValue : facts.people || 1);
      patch.sizeUnit = '명';
    }
    patch.laborDays = Math.max(1, facts.days || 1);
  }
  if (trade === 'waste') patch.wasteVehicle = wasteVehicle || 'ton1';
  if (partial.on) {
    patch.demolition = { mode: 'partial', items: partial.items, access: partial.access, exterior: partial.exterior };
    patch.sizeUnit = sizeUnit;
  }
  if (fixtureOnlyText) {
    patch.demolition = { scopeKind: 'fixture', scopeConfirmed: true };
    if (facts.pyung || facts.sqm) { delete patch.sizeUnknown; patch.sizeValue = String(sizeValue); patch.sizeUnit = sizeUnit; }
    else { patch.sizeValue = ''; patch.sizeUnit = '평'; patch.sizeUnknown = true; patch.needsCheck = true; }
    hints.push('집기만 빼는 현장으로 읽었습니다 — 전체 철거가 아니라 집기 반출 범위로 계산합니다.');
  }

  // ── 식별 답 문장 채우기 (라운드30) ──
  // 기간·지원금 기준·원복 기준선을 손님 문장에서 읽어 답으로 채운다. 질문이 답을
  // 기다리는데 문장에 이미 답이 있으면 같은 질문을 다시 묻지 않는다.
  if (trade === 'demolition' && !partial.on) {
    // 기간 요청형 (라운드34 P1-3) — '하루에 다 끝내주세요'는 마감 희망이지
    // 범위 정보가 아니다. 기간 답으로 채우면 범위 확인 없이 마감만 프로필
    // 저가로 강등된다. 요청형이면 기간을 채우지 않고 질문으로 남긴다.
    const deadlineWish = /(?:하루|이틀|1\s*일|2\s*일)(?:이면|면|에|만에|안으로|내로|정도)?\s*(?:다\s*)?(?:끝내|마쳐|완료해|끝내야|마쳐야)(?:\s*(?:주세요|줘|부탁|해요|해야|합시다|주세요\.))/.test(text)
      || /(?:하루|이틀)(?:에|만에|안으로|내로)\s*(?:다\s*)?(?:끝내|마쳐)/.test(text) && /(?:주세요|부탁)/.test(text);
    const durationKind = deadlineWish ? '' : /(?:하루|1\s*일|일\s*일)(?:이면|면|에|걸|만에|안으로|정도|내로)/.test(text) || /하루\s*(?:끝|걸|면|요)?\s*$/.test(text)
      ? 'oneDay'
      : /(?:이틀|2\s*일|이\s*일)(?:이면|면|에|걸|만에|안으로|정도|내로)/.test(text) || /이틀\s*(?:끝|걸|면|요)?\s*$/.test(text)
      ? 'twoDay'
      : /며칠|사흘|나흘|[3-9]\s*일\s*(?:걸|이면|면|정도|소요)/.test(text) ? 'multiDay' : '';
    if (durationKind) patch.demolition = { ...(patch.demolition || {}), durationKind };
    if (deadlineWish) hints.push('하루에 끝내 달라는 요청으로 읽었습니다 — 뜯는 범위는 별개라 기간·범위 확인 질문으로 남겼습니다.');
    if (/원상복구|원복/.test(text)) {
      const restoreBaseline = /설비[^,.]{0,16}(?:원래대로|원위치|복구|되돌)|원래대로[^,.]{0,10}설비|설비까지/.test(text)
        ? 'fixture'
        : /마감[^,.]{0,10}(?:복구|원래대로)|마감만\s*복구/.test(text) ? 'finish' : '';
      if (restoreBaseline) {
        patch.demolition = { ...(patch.demolition || {}), scopeKind: 'restore', scopeConfirmed: true, restoreBaseline };
      }
    }
  }
  // 지원금 문장 채움 경계 (라운드31): 조사(은/는)가 끼어도, 지원금 낱말 없이
  // '총공사비로 적어주세요'라고 해도 답으로 채운다.
  if (/지원금(?:은|는|이|가)?\s*(?:빼고|차감하고|제외하고|뺀)|차감\s*(?:후|하고)\s*(?:금액|견적)/.test(text)) survey.subsidyBasis = 'net';
  else if (/지원금(?:은|는|이|가)?\s*(?:빼기\s*전|신청)|총액으로|총공사비로/.test(text)) survey.subsidyBasis = 'gross';
  else if (/지원금(?:은|는|이|가)?\s*(?:없|못\s*받|해당\s*없|신청\s*안|안\s*받)/.test(text)) survey.subsidyBasis = 'none';
  if (facts.fullInterior || forcedFull) patch.fullInterior = true;
  if (spec.flags.tileRemain) patch.tileRemain = true;
  if (trade === 'tilewaterproof') patch.tileWork = { mode: tileMode };
  if (trade === 'plaster') patch.plaster = { heating: extraWorks.includes('난방 보강'), tile: extraWorks.includes('타일') };
  // 철거만 / 시공까지 — 계산 단계가 문장을 다시 읽지 않게 여기서 확정한다
  if (['bathroom', 'kitchen'].includes(trade)) {
    patch[trade] = { scope: spec.demoOnly ? 'demo' : 'remodel', method: 'full' };
  }
  // 시공 세부 범위·식별 답 문장 채우기 (라운드34 교차검수 P1) — 단독뿐 아니라
  // 복합에서도 '상판만·타일만·도기만·덧방'을 확정해 전체 공종으로 강제되지
  // 않게 하고, 질문 카드에서 답한 것으로 표시한다.
  {
    const scopesNow = patch.subScopes || [];
    const hasBathScope = trade === 'bathroom' || scopesNow.includes('bathroom');
    const hasKitchenScope = trade === 'kitchen' || scopesNow.includes('kitchen');
    const hasWallScope = trade === 'wallpaper' || scopesNow.includes('wallpaper');
    if (hasBathScope) {
      const bath = {
        scope: trade === 'bathroom' && spec.demoOnly ? 'demo' : 'remodel',
        method: 'full', mode: '', premium: '', partialWaterproof: false,
        ...(patch.bathroom || {}),
      };
      if (singleFixture) {
        bath.mode = 'singleFixture';
        bath.fixture = singleFixture.fixture;
        bath.fixtureCount = singleFixture.count;
        bath.methodAnswered = true;
        const label = singleFixture.fixture === 'both' ? '양변기·세면대' : singleFixture.fixture === 'basin' ? '세면대' : singleFixture.fixture === 'showerbooth' ? '샤워부스' : singleFixture.fixture === 'bathtub' ? '욕조' : '변기';
        hints.push(`${label}만 교체하는 현장으로 읽었습니다 — ${label} 자재(대림급 기준)+설치+기존 도기 반출로 계산합니다. 저가형이거나 자재를 직접 사 오시면 금액이 달라지니 확인해 주세요.`);
        if (singleFixture.implied) { patch.needsCheck = true; hints.push(`${label} 1개로 잡았습니다. 2개 이상이면 개수를 적어 주세요. (예: ${label} 2개만 교체)`); }
      } else if (isFixtureOnlyText(text)) {
        bath.mode = 'fixtureOnly';
        bath.methodAnswered = true;
        hints.push('도기만 교체하는 현장으로 읽었습니다 — 타일 시공 없이 도기 풀세트+설치로 계산합니다.');
      } else if (isTileOnlyText(text)) {
        bath.mode = 'tileOnly';
        bath.methodAnswered = true;
        hints.push('욕실 타일만 교체하는 현장으로 읽었습니다 — 도기·수전은 기존 사용으로 계산합니다.');
      } else if (/덧방/.test(text)) {
        bath.method = 'overlay';
        bath.methodAnswered = true;
        bath.methodSource = 'inferred';
        patch.tileRemain = true;
        hints.push('덧방으로 읽었습니다 — 기존 타일 철거·방수 없이 계산합니다.');
      } else if (/올수리|올\s*수리/.test(text)) {
        bath.method = 'full';
        bath.methodAnswered = true;
      }
      // 철거+욕실 공유 공정 — 문장에서 포함/별도를 말했으면 답으로 채운다.
      if (scopesNow.includes('demolition') && scopesNow.includes('bathroom')) {
        if (/(?:욕실|화장실)\s*철거[^,.]{0,16}(?:전체\s*철거에\s*)?포함|전체\s*철거에[^,.]{0,16}(?:욕실|화장실)\s*철거\s*포함/.test(text)) {
          bath.sharedDemolition = 'included';
          bath.includeDemolition = false;
          hints.push('욕실 철거가 전체 철거에 포함된 것으로 읽어 욕실 철거비를 따로 더하지 않았습니다.');
        } else if (/(?:욕실|화장실)\s*철거[^,.]{0,10}(?:별도|따로)/.test(text)) {
          bath.sharedDemolition = 'separate';
          bath.includeDemolition = true;
        }
      }
      // 욕실 포함 범위 문장 채움 (라운드74) — 축마다 포함/제외를 명시했을 때만
      // 답으로 친다. '올수리' 한마디는 방수·철거 포함 확인이 아니다.
      if (bath.methodAnswered === true) {
        const modeNow = bath.mode || (bath.method === 'overlay' ? 'overlay' : 'full');
        const axes = modeNow === 'full' ? ['demolition', 'waterproof']
          : modeNow === 'tileOnly' ? ['demolition', 'waste'] : ['waste'];
        const said = {};
        const allIn = /(철거|방수|폐기물)[^,.]{0,24}(전부|모두|다)\s*(포함|해서|해\s*주세요|해주세요)/.test(text)
          || /(욕실|화장실)[^,.]{0,16}(전부|모두)\s*포함/.test(text);
        const axisSay = (reIn, reOut) => (reOut.test(text) ? false : reIn.test(text) ? true : null);
        said.demolition = axisSay(
          /철거[^,.]{0,12}(포함|까지\s*(해|포함)|해\s*주세요|해주세요)/,
          /철거[^,.]{0,12}(제외|별도|빼고|안\s*해|하지\s*않|저희가|직접\s*(할|해|뜯))|철거는\s*(저희|손님|직접)/
        );
        said.waterproof = axisSay(
          /방수[^,.]{0,12}(포함|까지\s*(해|포함)|해\s*주세요|해주세요|공사|시공)/,
          /방수[^,.]{0,12}(제외|별도|빼고|안\s*해|하지\s*않|필요\s*없)/
        );
        said.waste = axisSay(
          /폐기물[^,.]{0,12}(포함|까지\s*(해|포함)|반출|치워|처리해)/,
          /폐기물[^,.]{0,12}(제외|별도|빼고|저희가|직접\s*(치|버))/
        );
        if (allIn) axes.forEach((k) => { if (said[k] === null) said[k] = true; });
        const fieldOf = { demolition: 'includeDemolition', waterproof: 'includeWaterproof', waste: 'includeWaste' };
        axes.forEach((k) => { if (said[k] !== null && bath[fieldOf[k]] === undefined) bath[fieldOf[k]] = said[k]; });
        if (axes.every((k) => said[k] !== null)) bath.includeAnswered = true;
      }
      patch.bathroom = bath;
    }
    // 철거+주방 공유 공정 — 문장에서 포함/별도를 말했으면 답으로 채운다 (라운드37).
    if (scopesNow.includes('demolition') && scopesNow.includes('kitchen')) {
      const kitchenPatch = { ...(patch.kitchen || { scope: 'remodel', method: 'full', mode: '' }) };
      if (/(?:싱크대|주방)\s*철거[^,.]{0,16}(?:전체\s*철거에\s*)?포함|전체\s*철거에[^,.]{0,16}(?:싱크대|주방)\s*철거\s*포함/.test(text)) {
        kitchenPatch.sharedDemolition = 'included';
        kitchenPatch.includeDemolition = false;
        patch.kitchen = kitchenPatch;
        hints.push('싱크대 철거가 전체 철거에 포함된 것으로 읽어 싱크대 철거·반출비를 따로 더하지 않았습니다.');
      } else if (/(?:싱크대|주방)\s*철거[^,.]{0,10}(?:별도|따로)/.test(text)) {
        kitchenPatch.sharedDemolition = 'separate';
        kitchenPatch.includeDemolition = true;
        patch.kitchen = kitchenPatch;
      }
    }
    if (hasKitchenScope && isCounterOnlyText(workText)) { // 라운드761: '상판만 해주세요' 정규화 글로 판정 (원문이면 주방 전체 358만)
      patch.kitchen = { scope: trade === 'kitchen' && spec.demoOnly ? 'demo' : 'remodel', method: 'full', mode: 'counterOnly' };
      hints.push('주방 상판만 교체하는 현장으로 읽었습니다 — 상·하부장은 기존 사용으로 계산합니다.');
      // 라운드781: '싱크대 상판만 교체해주세요'는 길이를 말하지 않아 3.2m
      // 가정 금액이 무게이트로 나갔다 — 교체 명시+길이 미정이면 확인한다.
      // ('상판만 해주세요' 무게이트는 라운드761에서 정한 대로 유지)
      if (/상판만\s*교체/.test(text) && !/\d+(?:\.\d+)?\s*(?:m|미터)(?![2²])/.test(normalizeNumerals(text)) && !forcedScopeQuestion) {
        forcedScopeQuestion = '싱크대 상판만 교체하는 것으로 읽었습니다. 상판 길이를 말하지 않아 3.2m로 가정해 계산했습니다 — 실제 길이를 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.';
      }
    }
    if (hasWallScope) {
      const tier = /풀공정/.test(text) ? 'full' : /띄움|부직포\s*바탕/.test(text) ? 'mid' : /기본\s*바탕/.test(text) ? 'basic' : '';
      if (tier) {
        patch.wallpaper = { baseTier: tier, baseTierAnswered: true, moldRemoval: /곰팡이\s*(?:제거|방제)/.test(text) };
        hints.push(`도배 바탕을 ${tier === 'full' ? '풀공정 초배' : tier === 'mid' ? '띄움·부직포 바탕' : '기본 바탕'}로 읽었습니다.`);
      }
    }
  }
  // 규모를 못 읽은 요청 — 무엇이든 15평으로 잡지 않는다
  if (!sizeValue || sizeValue === '0') {
    if (['carpentry', 'electric', 'plumbing', 'repair'].includes(trade)) {
      patch.sizeUnconfirmed = true;
      patch.sizeUnknown = true;
    } else {
      const roomWords = /욕실|화장실|주방|부엌|베란다|발코니|현관|원룸|투룸|방\s*\d|방 하나|데코타일|텍스|가벽|장판|마루|바닥|싱크대|붙박이|간판|창호|샷시|문짝|몰딩|타일/;
      const placeWords = /상가|상점|매장|식당|음식점|카페|사무실|공장|창고|학원|병원|약국|관공서|학교|빌딩|건물|아파트|빌라|주택|오피스텔|층|평수/;
      patch.scaleHint = placeWords.test(contentT) ? 'place' : roomWords.test(contentT) ? 'room' : '';
      patch.sizeUnknown = true;
    }
  }
  if (sizeNeedsCheck) patch.needsCheck = true;
  if (combinedAssumedNote) patch.needsCheck = true; // 복합 한쪽 가정은 확인 필요로 표시 (라운드35)
  if (hints.some((h) => /욕실 칸수를 말하지 않아 1칸으로 가정/.test(h))) patch.needsCheck = true;
  if (unitDefaulted && !forcedKnown) {
    // 가정 규모 표시를 게이트가 보는 플래그까지 연결한다 (라운드12) — sizeEstimated만으로는
    // 게이트가 안 막혔다. 규모를 실제로 입력하면 mergeCasePatch가 이 플래그들을 지운다.
    patch.sizeEstimated = true;
    patch.sizeUnknown = true;
    patch.needsCheck = true;
  }
  if (partial.on) {
    delete patch.sizeUnknown; // 품목이 규모인 부분 철거
    // 전수26차 통합: 욕조·샤워부스만 철거는 품목 수량이 규모인데 sizeValue가
    // 비어 문서 게이트가 규모 미정으로 막았다 — 품목 수량을 규모로 채운다.
    if (!patch.sizeValue && patch.demolition?.items?.length
      && patch.demolition.items.every((x) => ['bathtub', 'showerbooth'].includes(x.id))) {
      patch.sizeValue = String(patch.demolition.items.reduce((a, x) => a + (Number(x.qty) || 1), 0));
      patch.sizeUnit = '개';
    }
  }
  if (patch.sizeUnknown) patch.needsCheck = true; // 규모 미정은 확인 필요로도 표시한다 (라운드12)
  if (trade === 'custom') {
    patch.tradeName = signals.service || '부분 인테리어';
    patch.needsCheck = true;
    patch.scaleHint = 'room';
    patch.sizeUnknown = true;
    hints.push('요청서에 무엇을 시공하는지 자세히 없습니다 — 첫 통화에서 범위를 확인한 뒤 금액을 정하세요.');
  }

  // ── 부정·부분 범위·규모 상식 확인 (라운드13 QA) ──────────
  // 정확히 반영한 부정은 알리고, 반영이 애매하면 확인 질문+게이트로 막는다.
  const KNOWN_NEG = /지원금|총액|소파|식탁|침대|책상|서랍장|장롱|책장|피아노|화장대|옷장|테이블|의자|바닥재|벽재|천장재|마감재|내장재|단열재|조명기구|도어락|방충망|건조기|일요일|토요일|주말|평일|잔금|계약금|중도금|부가세|엘베|주차|냉장고|세탁기|커튼|후드|수도계량기|계량기|현관문|중문|등기구|분합창|조적기둥|아일랜드|장판|도배|벽지|실크|합지|강마루|마루|폐기물|반출|잔재|쓰레기|집기|보일러|유리문|유리|대리석|실외기|덕트|스프링클러|방화문|난간|환풍기|쿡탑|인덕션|아트월|전광판|걸레받이|침실|작은방|큰방|드레스룸|팬트리|다용도실|세탁실|확장|상부장|하부장|샤워부스|욕조|신발장|수납장|거울|선반|아일랜드|철거|해체|제거|분해|타일|줄눈|욕실|화장실|주방|싱크대|상판|창호|샷시|창문|문|몰딩|필름|페인트|방수|덧방|올철거|천장|바닥|벽|가구|에어컨|간판|붙박이|조명|전기|배관|수전|변기|세면대|도기|비데|샤워기|수건걸이|휴지걸이|가스레인지|인덕션|쿡탑|자재|거실|안방|현관|베란다|가벽|단열/;
  // 지원금 기준 문장("지원금 빼고 말한 금액")은 범위 부정이 아니다 (라운드30)
  const negWords = (survey.subsidyBasis ? neg.negated.filter((w) => !/지원금/.test(w)) : neg.negated).filter((w) => !(neg.transferred || []).includes(w));
  if (negWords.length) {
    // 라운드771: '24평 철거 싱크대 남겨주세요'는 힌트가 '빼고 계산'인데
    // 게이트는 '전체 기준이라 미반영'이라 모순이었다 — 전체 철거 유지
    // 범위는 빼고 계산한 게 아니므로 게이트와 같은 말로 알린다.
    if (trade === 'demolition' && !partial.on && negWords.some((w) => !/폐기물|폐자재|반출|잔재|쓰레기|지원금|가구|집기|냉장고|세탁기|소파|식탁|침대|피아노|책상|장롱|옷장|테이블|의자|커튼|에어컨|건조기|실외기|도배|장판|벽지|마루|필름|페인트|주말|일요일|토요일|평일|잔금|계약금|중도금|부가세|엘베|주차|총액|후드|쿡탑|인덕션|가스레인지|식기세척기|책장|화장대|서랍장|수납장|비데|제습기|공기청정기/.test(w))) {
      hints.push(`'${negWords.join('·')}'${josa(negWords.join('·'), '은/는').slice(negWords.join('·').length)} 남기기로 읽었습니다 — 지금 금액은 전체 철거 기준이라, 빼는 범위를 확인한 뒤 금액을 조정해 주세요.`);
      // 전수25차 통합: 전체 철거에서 품목을 남기면 금액이 전체 기준이라
      // 미반영이다 — 알려진 품목(현관문 등)이어도 확인 게이트로 닫는다.
      // 폐기물 제외는 실비 분리로 정확히 반영되므로 제외한다.
      if (!/건드리지\s*마세요|건들지\s*마세요|빼면\s*안\s*돼요|떼면\s*안\s*돼요/.test(text) && negWords.some((w) => !/폐기물|폐자재|반출|잔재|쓰레기|지원금|가구|집기|냉장고|세탁기|소파|식탁|침대|피아노|책상|장롱|옷장|테이블|의자|커튼|에어컨|건조기|실외기|도배|장판|벽지|마루|필름|페인트|주말|일요일|토요일|평일|잔금|계약금|중도금|부가세|엘베|주차|총액|후드|쿡탑|인덕션|가스레인지|식기세척기|책장|화장대|서랍장|수납장|비데|제습기|공기청정기/.test(w))) {
        const decisionWords = prohibitDecisions(text).map((d) => d.subject).filter((w) => w && !negWords.includes(w));
        const gateWords = negWords.filter((w) => !/폐기물|폐자재|반출|잔재|쓰레기|지원금|가구|집기|냉장고|세탁기|소파|식탁|침대|피아노|책상|장롱|옷장|테이블|의자|커튼|에어컨|건조기|실외기|도배|장판|벽지|마루|필름|페인트|주말|일요일|토요일|평일|잔금|계약금|중도금|부가세|엘베|주차|총액|후드|쿡탑|인덕션|가스레인지|식기세척기|책장|화장대|서랍장|수납장|비데|제습기|공기청정기|거실|안방|침실|작은방|큰방|현관|베란다/.test(w));
        const keepWords = [...decisionWords, ...gateWords].map((w) => `'${w}'`).join('·');
        patch.scopeCheck = { question: `${keepWords}은 그대로 두기로 한 범위로 말씀하셨는데, 지금 금액·문자는 전체 범위 기준이라 남기는 내용이 반영되지 않았습니다. 어디까지 하는지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.` };
        patch.needsCheck = true;
      }
    } else {
      // 라운드781: 후드 제외는 싱크대 기본형에 후드 교체가 원래 없어 금액이
      // 그대로다 — '빼고 계산'이라고 하면 금액이 줄었을 것으로 오해한다.
      if (trade === 'kitchen' && negWords.length === 1 && negWords[0] === '후드'
        && !/후드[^,.]{0,12}(?:기존|재사용|그대로|쓸게요|사용)/.test(text)) {
        hints.push("'후드'는 빼고 하는 것으로 읽었습니다 — 싱크대 기본형에는 후드 교체가 들어 있지 않아 금액은 그대로입니다. 후드까지 교체하면 금액이 달라지니 확인해 주세요.");
      } else {
        hints.push(`'${negWords.join('·')}'${josa(negWords.join('·'), '은/는').slice(negWords.join('·').length)} 안 하기로 읽어 빼고 계산했습니다. 다르면 1단계에서 고쳐 주세요.`);
      }
    }
    if (neg.negated.some((w) => /폐기물|폐자재|반출|잔재|쓰레기/.test(w))) { survey.wasteExcluded = true; survey.wasteBasis = 'excluded'; survey.wasteIncluded = false; }
    // 결정 구문 주어(등·새시 등 사전 밖 명사)는 scopeGuard 구문 백스톱이 표적을
    // 정확히 짚어 게이트를 닫으므로 여기서 뭉뚱그린 질문으로 덮지 않는다 (라운드26)
    const decisionSubjects = new Set(prohibitDecisions(text).map((d) => d.subject));
    // 전언·도장재 제거로 격리한 주어(제습기·탄성코트)는 범위 부정이 아니다 (라운드27)
    (neg.transferred || []).forEach((w) => decisionSubjects.add(w));
    if (negWords.some((w) => !KNOWN_NEG.test(w) && !decisionSubjects.has(w)) && /철거|도배|장판|타일|욕실|주방|교체|설치|시공/.test(text)) {
      patch.scopeCheck = { question: '안 하기로 한 범위가 어디까지인지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.' };
    }
    // 표적 없는 유지 신호로 철거 자체가 지워진 경우 — 무엇을 남길지 특정해 묻는다 (라운드16)
    if (!patch.scopeCheck && neg.negated.some((w) => /철거/.test(w))
      && /손\s*안\s*대|손대지|건들지|건드리지|놔두|그대로|남겨|보존/.test(text)) {
      patch.scopeCheck = { question: '무엇을 손대지 말고 남길지 특정되지 않았습니다. 남길 범위를 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.' };
    }
  }
  // 부정·부분 확인 게이트 (라운드14) — 정확히 반영 못 한 부정·연기·직접처리·부분 신호가
  // 포함 범위와 충돌하면 표현이 처음 보는 것이어도 확인 질문으로 게이트를 닫는다.
  if (!patch.scopeCheck) {
    const guard = analyzeScopeSignals({
      text, workText, negated: neg.negated, trade,
      subScopes: patch.subScopes, wasteExcluded: survey.wasteExcluded === true,
      partialOn: partial.on, partialItems: partial.on ? partial.items.map((i) => i.id) : [],
    });
    // 지원금 기준 문장의 "빼고"는 철거 범위 부정이 아니다 (라운드30)
    let unresolved = survey.subsidyBasis
      ? guard.unresolved.filter((u) => !((u.concept === 'demolition' || u.concept === 'unknown:지원금') && /지원금/.test(text)))
      : guard.unresolved;
    // 라운드731: 합산으로 품목 범위가 확정된 문장은 '수전만' 게이트를 다시
    // 닫지 않는다 — 다른 미해결 신호(부정·유지 등)는 그대로 막는다.
    if (comboResolved) {
      unresolved = unresolved.filter((u) => !/수전|샤워기|변기|세면대|후드|가스레인지|인덕션|쿡탑|식기세척기|중문|방문|현관문|욕실문|비데|보일러|온수기|거울|수건걸이|휴지걸이|도어락|방충망|환풍기|조명|전등|콘센트|스위치|신발장|방 일부만/.test(u.question)); // 라운드791: 도기+거울 합산 게이트 과차단
    }
    // 라운드811 전수29차: 방·공간 한정 규모를 모델링했으면 '방 일부만·
    // 주방만' 게이트를 다시 닫지 않는다 — 가격은 이미 공간 규모다.
    if (roomScopeResolved) {
      unresolved = unresolved.filter((u) => !/방 일부만|주방만|부엌만|현관만|베란다만|발코니만|거실만|안방만|작은방만|아이방만|서재만|공부방만|놀이방만|손님방만|부모님방만|드레스룸만|다용도실만|세탁실만|팬트리만|펜트리만|알파룸만|게스트룸만|창고만|다락만|옥탑방만|복도만|계단실만|파우더룸만|'복만'|큰방만|침실만/.test(u.question)); // 라운드821: 아이방만·서재만 게이트 과차단 · 라운드831: 알파룸·게스트룸·창고·다락·옥탑방·펜트리 · 라운드841: 복도·계단실 ('복만'은 복도만에서 잘린 질문)
    }
    // 라운드851 전수33차: 부분 수선·상태 양호·복합어 마스킹으로 이미
    // 반영한 신호는 게이트를 다시 닫지 않는다 — '상부장만 교체' 42만
    // 게이트, '교체할 필요 없어요' 114만 게이트, '걷어차지 마세요'
    // 42만 게이트가 가격 반영 뒤에도 막혔다.
    if (/(?:상부장|하부장)만\s*(?:새로\s*)?(?:교체|설치)/.test(text) && !/싱크대|주방/.test(text)) { // 주방·싱크대 길이 맥락은 기존 확인 게이트 유지 (round15)
      unresolved = unresolved.filter((u) => !/상부장만|하부장만/.test(u.question));
    }
    if (/필요(?:는|가)?\s*없(?:어요|습니다)/.test(text)) {
      unresolved = unresolved.filter((u) => !/'교체할'|'교체'|'바꿀'|'고칠'/.test(u.question));
    }
    if (/(?:해체|제거|분해)(?:은|는)\s*안\s*(?:해요|합니다|할게요|할래요)/.test(text)) {
      unresolved = unresolved.filter((u) => !/'해체'|'제거'|'분해'/.test(u.question));
    }
    if (/걷어차/.test(text)) {
      unresolved = unresolved.filter((u) => !/'걷어'/.test(u.question));
    }
    // 라운드861 전수34차: 복합어·제외 선언 반영 뒤 게이트 잔존 —
    // '뜯어말리지 마세요' 42만·'이번에 안 합니다/접어두세요' 114만
    // 게이트가 가격 반영 뒤에도 막혔다.
    if (/뜯어말리/.test(text)) unresolved = unresolved.filter((u) => !/'뜯어'/.test(u.question));
    if (/이번(?:에|에는)?\s*안\s*(?:합니다|해요|할게요)/.test(text)) unresolved = unresolved.filter((u) => !/'이번'/.test(u.question));
    if (/접어\s*(?:두세요|두고|둘게요)/.test(text)) unresolved = unresolved.filter((u) => !/'접어'/.test(u.question));
    if (/철회(?:할게요|하겠습니다|해\s*주세요|해주세요)/.test(text)) unresolved = unresolved.filter((u) => !/'철회'|다음에 하기로/.test(u.question));
    // 라운드881 전수36차: 제외 선언 반영 뒤 게이트 잔존 — '싱크대는
    // 손대지 마세요 도배 24평'·'욕실은 건드리지 마세요 도배 24평'은
    // 도배만 105만으로 이미 반영됐는데 게이트가 남았고, '걸레받이는
    // 안 할래요 도배 24평'도 도배만에 걸레받이가 없는데 막혔다.
    // 제외 대상이 포함된 공사(주방·욕실·몰딩 나열)를 함께 말하면 유지한다.
    if (trade === 'wallpaper' && /(?:싱크대|욕실|화장실|주방)(?:은|는)?\s*(?:손대지|건드리지)\s*마/.test(text)
      && !/(?:주방|욕실|화장실)\s*(?:공사|리모델링|교체|해\s*주세요|해주세요)/.test(text)) {
      unresolved = unresolved.filter((u) => !/건드리지 말라고/.test(u.question));
    }
    if (/(?:걸레받이|몰딩)(?:은|는)?\s*안\s*할래요/.test(text)
      && !/(?:도배|장판)[^,.]{0,12}(?:몰딩|걸레받이)/.test(text)) {
      unresolved = unresolved.filter((u) => !/'걸레받'은 안 하기로|'몰딩'은 안 하기로/.test(u.question));
    }
    // 라운드881: 공간만 타일은 공간 타일만 규모로 이미 반영됐다 —
    // '현관만 타일' 81만·'주방만 타일' 91만·'발코니만 타일' 115만에
    // '전체 규모 기준' 게이트가 잔존했다.
    if (/(?:현관|베란다|발코니|주방|부엌)만\s*타일|타일만\s*(?:현관|베란다|발코니|주방|부엌)/.test(text)) {
      unresolved = unresolved.filter((u) => !/'(?:현관|베란다|발코니|주방|부엌)만'/.test(u.question));
    }
    if (unresolved.length) {
      patch.scopeCheck = { question: unresolved[0].question, signals: unresolved.map((u) => `${u.kind}:${u.concept}`) };
      hints.push(`범위 확인 필요 — ${unresolved.map((u) => u.question).join(' ')}`);
    }
  }
  // 규모 상식 범위 — 공종별 단위·규모 게이트 (창호 24평·주방 32m·욕실 10칸·240평 등)
  if (!patch.scopeCheck) {
    const scaleQ = scaleSanityQuestion(trade, patch.sizeValue, patch.sizeUnit);
    if (scaleQ) patch.scopeCheck = { question: scaleQ };
  }
  // 빈집 철거 확인 (라운드16 P1-2) — '빈집'은 공실 상태 안내일 수도, 건물째 철거일
  // 수도 있다. 구조 철거로 자동 확정(853만)하지 않고 실내 기준 가격 + 확인 질문으로 닫는다.
  // 실내·원복·아파트 등 맥락이 분명하거나 건물째·단독주택 등 구조 표현이 분명하면 묻지 않는다.
  if (!patch.scopeCheck && trade === 'demolition' && /빈\s*집/.test(text)
    && !/실내|내부|원상복구|원복|아파트|빌라|오피스텔|상가|사무실|마감|인테리어|건물째|집째|건물\s*(?:철거|완파|전체|해체)|완파|단독주택|구옥|지붕\s*철거/.test(text)) {
    patch.scopeCheck = { question: "'빈집' 철거라고 하셨는데, 건물째 뜯는 건지 실내만 철거하는 건지 확인해 주세요. 지금 금액은 실내 철거 기준입니다. 건물째 철거면 1단계에서 건물 전체 해체로 바꿔 주세요. 확인 전에는 견적을 보낼 수 없습니다.", signals: ['structural:빈집'] };
    hints.push('빈집 철거 — 건물째인지 실내만인지 확인 필요 (지금 금액은 실내 기준)');
  }
  // 석면 명시 현장 (라운드331) — 일반 철거가로 확정해 보내지 않게 확인 게이트로 닫는다.
  if (!patch.scopeCheck && /석면/.test(text) && trade === 'demolition') {
    patch.scopeCheck = { question: '석면이 있는 현장입니다. 석면 조사·작업 신고를 했는지, 석면 전용 처리비가 포함인지 확인해 주세요. 지금 금액은 일반 철거 기준입니다. 확인 전에는 견적을 보낼 수 없습니다.', signals: ['asbestos:explicit'] };
  }
  // 장빤 오타 (라운드761) — '장빤 깔아주세요'처럼 한정이 없으면 도배까지인지
  // 갈려 확인 게이트로 닫는다. 라운드781: notes 오타 정규화로 가격은 장판만
  // 기준이 됐고, '장빤만'처럼 한정한 문장은 범위 확정이라 열려도 된다.
  if (!patch.scopeCheck && trade === 'wallpaper' && /장빤/.test(text) && !/장빤\s*만/.test(text) && !/도배|벽지/.test(text)) {
    patch.scopeCheck = { question: '장판만 하는 것으로 읽었습니다. 지금 금액에는 도배까지 들어가 있을 수 있어, 도배도 함께 하는지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.', signals: ['partial:장빤'] };
    hints.push('장판만인지 도배까지인지 확인 필요 — 지금 금액은 도배·장판 기준일 수 있습니다');
  }
  // 내력벽·구조벽 철거 (라운드721) — 구조 안전·허가 확인 없이 벽체 철거가로
  // 확정해 보내면 안 된다. 가능 여부 문의든 요청이든 확인 게이트로 닫는다.
  if (!patch.scopeCheck && /내력벽|구조벽|내력\s*기둥|구조\s*기둥/.test(text)
    && /철거|해체|제거|뚫|터서|터는|확장|없애/.test(text)) {
    patch.scopeCheck = { question: '내력벽·구조벽으로 보입니다. 구조 도면으로 내력벽인지, 철거·개구가 가능한지(보강·허가 포함) 먼저 확인해 주세요. 지금 금액은 일반 벽체 철거 기준이라 그대로 보내면 안 됩니다. 확인 전에는 견적을 보낼 수 없습니다.', signals: ['structural:내력벽'] };
    hints.push('내력벽 철거 — 구조 확인 필요 (지금 금액은 일반 벽체 기준)');
  }
  // 시스템에어컨 철거 대수 (라운드721) — 평수만 있고 대수가 없으면 1대값
  // (21만)으로 무게이트 확정되던 과소. 천장형은 방마다 여러 대일 수 있다.
  if (!patch.scopeCheck && /시스템\s*에어컨|천장형\s*에어컨/.test(text)
    && /철거|해체|제거|떼어/.test(text)
    && !/\d+\s*대/.test(normalizeNumerals(text))) {
    patch.scopeCheck = { question: '시스템에어컨 철거 대수를 말하지 않았습니다. 실내기가 몇 대인지 확인해 주세요. 지금 금액은 1대 기준이라 대수가 많으면 금액이 달라집니다. 확인 전에는 견적을 보낼 수 없습니다.', signals: ['partial-qty:시스템에어컨'] };
    hints.push('시스템에어컨 철거 대수 확인 필요 — 지금 금액은 1대 기준');
  }
  // 미분류 개방 차단 (라운드331 P0) — 공종을 못 잡았는데 평수만 있으면
  // '천장 공사 24평'·'베란다 확장 24평'이 미분류 기본값 355만으로 문서 게이트까지
  // 통과해 그대로 보낼 수 있었다. 공종 미정은 규모와 무관하게 확인 게이트로 닫는다.
  if (!patch.scopeCheck && trade === 'unclassified') {
    patch.scopeCheck = { question: '어떤 공사인지 자동으로 잡지 못했습니다. 아래 후보에서 공종을 골라 주세요. 지금 금액은 공종·범위를 가정한 추정이라 그대로 보내면 안 됩니다. 확인 전에는 견적을 보낼 수 없습니다.', signals: ['unclassified:gate'] };
    patch.needsCheck = true;
  }
  // 재설치 요청 (라운드23) — 간판 재설치를 우리에게 맡기는 말은 철거 가격에 없는
  // 별도 작업이라, 도장·철거 복합 가격으로 열지 않고 확인 게이트로 닫는다.
  if (!patch.scopeCheck && /(?:재설치|다시\s*설치|이전\s*설치)(?:해\s*주세요|해주세요|해줘|부탁)/.test(text)) {
    patch.scopeCheck = { question: '재설치까지 맡기시는 것으로 보입니다. 재설치할 품목과 새 위치를 확인해 주세요. 지금 금액에는 재설치 비용이 들어 있지 않습니다. 확인 전에는 견적을 보낼 수 없습니다.', signals: ['reinstall:request'] };
    hints.push('재설치 요청 — 품목·위치 확인 필요 (지금 금액에 미포함)');
  }
  // 라운드821 전수30차: 자재 제공 설치만 — '변기는 사놨어요 설치만'이
  // 자재 포함 71만, '중문은 사놨어요 설치만' 85만으로 확정처럼 열렸다.
  // 지금 금액은 자재 포함 기준이라 확인 게이트로 닫는다.
  if (!patch.scopeCheck
    // 라운드841 전수32차: 교체만·몰딩만·장판만 종결도 자재 제공이다 —
    // '수전 사놨어요 교체만' 51만, '몰딩은 준비했어요 몰딩만' 90만으로
    // 자재 포함 금액이 확정처럼 열렸다.
    // 라운드851 전수33차: 주문했어요/주문해놨어요+설치만(중문 85만·
    // 신발장 42만 무게이트), 자재는 제가 살게요·재료는 준비할게요·
    // 제품은 있어요 설치만, 페인트 사놨어요 칠만도 자재 제공이다.
    && (/(?:사놨어요|사놨습니다|사놨으니|사뒀어요|구매했어요|준비했어요|준비됐어요|주문했어요|주문해놨어요|주문해뒀어요|주문했습니다)[^,.]{0,16}(?:설치만|시공만|붙여만|달아만|도배만|교체만|몰딩만|장판만|걸레받이만|칠만|칠해주기만|발라만|깔아만)/.test(text)
      || /자재(?:는|가)?\s*(?:있어요|있습니다|준비됐어요|준비했어요)/.test(text)
      // 라운드861 전수34차: 자재 댈게요·재료 직접 구할게요·부품 있어요·
      // 제품 구매 완료+설치만·페인트 준비+칠해주기만도 자재 제공인데
      // 자재 포함 금액이 무게이트 확정으로 열렸다 (105·42만).
      || /(?:자재|재료)(?:는|가)?\s*(?:제가\s*|직접\s*)?(?:살게요|사올게요|준비할게요|준비하겠습니다|구매할게요|댈게요|대겠습니다|구할게요|구해올게요|구해둘게요)/.test(text)
      || /(?:제품|물건|부품)(?:은|는|이|가)?\s*(?:있어요|있습니다|사놨어요|사뒀어요|준비했어요|준비됐어요|구매\s*완료(?:했어요|했습니다|예요|입니다)?)/.test(text)
      // 라운드871 전수35차: 만 없는 자재 제공 — '자재 사뒀어요 도배
      // 24평·벽지 준비했어요 도배·장판 사놨어요 깔아주세요·타일
      // 사왔어요 욕실·신발장/도어락/중문 사놨어요 설치해주세요'가
      // 자재 포함 금액 무게이트 확정으로 열렸다. 사옴·준비+시공
      // 동사면 만 유무와 무관하게 자재 제공이다.
      || /(?:사놨어요|사놨습니다|사뒀어요|사왔어요|사왔습니다|구매했어요|구매했습니다|준비했어요|준비됐어요|주문했어요|주문해놨어요|주문해뒀어요)[^,.]{0,20}(?:설치|교체|시공|도배|장판|타일|칠|깔아|붙여|달아|욕실|주방)(?:해\s*주세요|해주세요|해줘|부탁)?/.test(text)
      || /(?:자재|재료|벽지|장판|타일|페인트)(?:는|가|을|를)?\s*(?:사뒀어요|사놨어요|사왔어요|구매했어요|준비했어요|준비됐어요)/.test(text)
      // 라운드881 전수36차: 미래형·보유형 자재 제공 — '벽지는 제가
      // 살게요 도배' 105만, '타일은 사다 놓을게요 욕실' 313만, '도어락은
      // 사다 놓을게요 설치' 42만, '페인트는 집에 있어요 칠해주세요'
      // 42만, '벽지 있어요 도배' 105만, '신발장 있어요 설치해주세요'
      // 42만이 자재 포함 금액 무게이트 확정으로 열렸다.
      || /(?:벽지|장판|타일|페인트|자재|재료|신발장|도어락|중문|변기|세면대|후드|거울|비데|수전|샤워기|조명)(?:은|는|을|를)?\s*(?:제가\s*|직접\s*)?(?:살게요|사올게요|사다\s*놓을게요|사다\s*둘게요|준비할게요|준비하겠습니다|구매할게요)/.test(text)
      || /(?:페인트|벽지|장판|타일)(?:은|는)?\s*(?:집에\s*)?있어요[^,.]{0,16}(?:칠|도배|깔아|붙여|욕실|해\s*주세요|해주세요)/.test(text)
      || /(?:신발장|도어락|중문|거울|후드|비데|변기|세면대)(?:은|는)?\s*있어요\s*(?:설치|교체|달아|붙여)/.test(text))) {
    patch.scopeCheck = { question: '자재를 직접 준비하신 것으로 보입니다. 지금 금액은 자재비가 들어간 기준이라, 자재비를 빼고 설치비만으로 조정할지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.', signals: ['material:customer-supplied'] };
    hints.push('자재 직접 준비 — 자재비 제외 여부 확인 필요 (지금 금액은 자재 포함 기준)');
  }
  // 라운드821 전수30차: 선택 미정 — '마루랑 장판 중 고민이에요'가 장판
  // 114만, '실크랑 합지 중 뭐가 나아요'가 실크 148만으로 확정처럼
  // 열렸다. 고르지 않은 선택은 확인 게이트로 닫는다.
  if (!patch.scopeCheck && trade !== 'unclassified'
    && !/(?:고민|검토)\s*(?:없이|말고|하지\s*마)/.test(text)
    && (/(?:중|중에|사이에서)\s*(?:고민|뭐가\s*나|어느\s*게\s*나|어느\s*쪽)/.test(text)
      || /고민(?:이에요|입니다|\s*중(?:이에요|입니다)|하고\s*있어요)/.test(text)
      // 라운드851 전수33차: 고민 중이에요(띄움)·정하지 못했어요·미정이에요,
      // 이든/이든지 쌍, 둘 중 하나·어느 쪽이든·아무거나, 상황 봐서 품목도,
      // 품목도 할 수도 있어요도 선택 미정이다 — 한쪽 가정 42만이나 합산
      // 127·215만이 확정처럼 열렸다.
      || /(?:정하지\s*못했|결정\s*(?:못\s*했|안\s*했|하지\s*못했)|아직\s*(?:정하지|결정하지)|미정(?:이에요|입니다|이예요))/.test(text)
      || /(?:신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|도배|장판|마루|타일|욕실|화장실|주방|싱크대|몰딩|걸레받이|페인트)(?:이든|든|이든지|든지)\s*(?:신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|도배|장판|마루|타일|욕실|화장실|주방|싱크대|몰딩|걸레받이|페인트)(?:이든|든|이든지|든지)?/.test(text)
      || /(?:신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|도배|장판|마루|타일|욕실|화장실|주방|싱크대|몰딩|걸레받이|페인트)[^,.]{0,20}?(?:신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|도배|장판|마루|타일|욕실|화장실|주방|싱크대|몰딩|걸레받이|페인트)[^,.]{0,12}?(?:둘\s*중\s*(?:하나|한\s*개)|어느\s*쪽이든|아무거나)/.test(text)
      || /(?:상황\s*(?:봐서|보고)|봐서)\s*(?:추가로\s*)?(?:신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|도배|장판|마루|타일|욕실|화장실|주방|싱크대|몰딩|걸레받이|페인트)도/.test(text)
      || /(?:신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|도배|장판|마루|타일|욕실|화장실|주방|싱크대|몰딩|걸레받이|페인트)도\s*(?:추가)?할\s*수도/.test(text)
      // 라운드831 전수31차: 이나/아니면 선택도 미정이다 — '신발장이나
      // 도어락 해주세요'가 둘 합산 84만, '도배나 장판' 215만으로
      // 고르지 않은 선택지가 확정처럼 열렸다. 품목 쌍일 때만 묻는다
      // ('가격이나 일정'은 품목이 아니라 건드리지 않는다).
      || /(?:신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|도배|장판|마루|타일|욕실|화장실|주방|싱크대|몰딩|걸레받이|페인트)(?:이나|나|\s+아니면)\s*(?:신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|도배|장판|마루|타일|욕실|화장실|주방|싱크대|몰딩|걸레받이|페인트)/.test(text)
      // 라운드841 전수32차: 또는 쌍·할지/인지 미정·조건부 추가도 같은
      // 선택 미정이다 — '신발장 또는 도어락' 84만, '도배 또는 장판'
      // 215만, '신발장 할지 도어락 할지 모르겠어요' 42만, '가능하면
      // 중문도 해주세요 신발장' 127만, '예산 되면 신발장도 추가' 84만이
      // 고르지 않은 선택·조건부 품목까지 확정처럼 열렸다. '가능하면
      // 빨리/이번 주', '예산 되면 연락주세요'는 품목이 아니라 건드리지
      // 않는다 (품목+도 얹힘이 있을 때만 묻는다).
      || /(?:신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|도배|장판|마루|타일|욕실|화장실|주방|싱크대|몰딩|걸레받이|페인트)\s+또는\s+(?:신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|도배|장판|마루|타일|욕실|화장실|주방|싱크대|몰딩|걸레받이|페인트)/.test(text)
      || /(?:신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|도배|장판|마루|타일|욕실|화장실|주방|싱크대|몰딩|걸레받이|페인트)\s*할지\s*(?:(?:신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|도배|장판|마루|타일|욕실|화장실|주방|싱크대|몰딩|걸레받이|페인트)\s*할지|말지)/.test(text)
      || /(?:신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|도배|장판|마루|타일|욕실|화장실|주방|싱크대|몰딩|걸레받이|페인트)인지\s+(?:신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|도배|장판|마루|타일|욕실|화장실|주방|싱크대|몰딩|걸레받이|페인트)인지/.test(text)
      || /(?:가능하면|예산(?:이)?\s*되면|여유\s*되면|형편\s*되면|되면)\s*(?:추가로\s*)?(?:신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|도배|장판|마루|타일|욕실|화장실|주방|싱크대|몰딩|걸레받이|페인트)도/.test(text)
      // 라운드861 전수34차: 확정 아니에요·미확정·정해지지 않았어요·
      // 봐가면서·형편 봐서·품목은 예산 되면/돈 남으면·혹은 쌍도 선택
      // 미정인데 합산 127·215만이 무게이트 확정으로 열렸다.
      || /(?:확정\s*(?:아니에요|아닙니다|안\s*됐어요)|미확정|정해지지\s*않았|결정되지\s*않았)/.test(text)
      // 라운드871 전수35차: 생각 중·검토 중/해볼게요·망설이고·상의/
      // 의논 중도 같은 미정이다 — '중문은 생각 중이에요 신발장' 합산
      // 127만이 무게이트 확정으로 열렸다.
      || /(?:생각\s*중(?:이에요|입니다)|검토\s*(?:중(?:이에요|입니다)|해볼게요|해보겠습니다)|망설이(?:고\s*있어요|고\s*있습니다|는\s*중)|(?:상의|의논)\s*(?:중(?:이에요|입니다)|해볼게요|해보겠습니다))/.test(text)
      || /(?:봐가면서|형편\s*(?:봐서|보고))(?![^,.]{0,14}(?:할게요|하겠습니다|할래요))/.test(text)
      // 조건부 품목은 우리에게 맡기는 해주세요형만 미정이다 — '장판은
      // 여유 생기면 할게요 도배만'은 연기 제외라 게이트로 닫지 않는다
      // (round20 정확반영 회귀).
      || /(?:신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|도배|장판|마루|타일|욕실|화장실|주방|싱크대|몰딩|걸레받이|페인트)(?:은|는)\s*(?:예산|돈|형편|여유)(?:이|가)?\s*(?:되면|남으면|생기면|풀리면|나아지면)[^,.]{0,12}(?:해\s*주세요|해주세요|부탁)/.test(text)
      || /(?:신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|도배|장판|마루|타일|욕실|화장실|주방|싱크대|몰딩|걸레받이|페인트)\s+혹은\s+(?:신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|도배|장판|마루|타일|욕실|화장실|주방|싱크대|몰딩|걸레받이|페인트)/.test(text)
      // 라운드881 전수36차: 결정 연기·할까 말까·못 정함·추가 미정 —
      // '신발장은 추후 결정할게요 도어락' 합산 84만, '장판은 할까 말까
      // 해요 도배' 215만, '몰딩은 아직 못 정했어요 도배' 202만, '중문
      // 추가할지 모르겠어요 신발장' 127만이 무게이트 확정으로 열렸다.
      // 일정 연기('일정은 나중에 결정')와 색상 미정('도배 색상은 아직
      // 못 정했어요')은 품목이 아니라 건드리지 않는다.
      || /(?:신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|도배|장판|마루|타일|욕실|화장실|주방|싱크대|몰딩|걸레받이|페인트)(?:은|는)?\s*(?:추후|나중에|다음에)(?:에)?\s*결정(?:할게요|하겠습니다|해요)/.test(text)
      || /할까\s*말까/.test(text)
      || /(?:몰딩|걸레받이|중문|신발장|도어락|거울|후드|도배|장판|마루|타일|욕실|주방|싱크대|변기|세면대|페인트|붙박이장)(?:은|는)?\s*아직\s*못\s*정했/.test(text)
      || /(?:신발장|도어락|거울|중문|현관문|방문|붙박이장|변기|세면대|후드|도배|장판|마루|타일|욕실|주방|싱크대|몰딩|걸레받이|페인트)(?:을|를|은|는)?\s*(?:추가할지|할지)\s*모르겠/.test(text))) {
    patch.scopeCheck = { question: '아직 고르지 않으신 선택지가 있는 것으로 보입니다. 어느 쪽으로 할지 확인해 주세요. 지금 금액은 한쪽을 가정한 추정이라 그대로 보내면 안 됩니다. 확인 전에는 견적을 보낼 수 없습니다.', signals: ['choice:undecided'] };
    hints.push('선택 미정 — 어느 쪽인지 확인 필요 (지금 금액은 한쪽 가정)');
  }
  // 라운드851 전수33차: 두 집·집 두 채·2세대는 한 집 금액으로 확정하면
  // 절반만 받는 사고다 — '두 집 도배 장판 24평'이 한 집 215만 무게이트였다.
  if (!patch.scopeCheck && trade !== 'unclassified'
    && /(?:두\s*집|집\s*두\s*채|두\s*세대|2\s*세대|양쪽\s*집)/.test(text)) {
    patch.scopeCheck = { question: '두 집(두 세대) 공사인 것으로 보입니다. 집마다 평수와 범위가 같은지 확인해 주세요. 지금 금액은 한 집 기준이라 그대로 보내면 안 됩니다. 확인 전에는 견적을 보낼 수 없습니다.', signals: ['units:two-homes'] };
    hints.push('두 집 공사 — 집별 평수·범위 확인 필요 (지금 금액은 한 집 기준)');
  }
  // 라운드861 전수34차: 세 집·복층·1층 2층·본가와 자취방·가게와 집도
  // 한 곳 금액으로 확정하면 절반만 받는 사고다 — 한 집 215·105만
  // 무게이트였다. 지하실 평수 없는 도배도 집 전체 기본값이라 묻는다.
  if (!patch.scopeCheck && trade !== 'unclassified'
    && !/(?:한\s*채|한\s*집|한\s*곳|한\s*세대)만/.test(text)
    && /(?:(?:두|세|네|다섯)\s*(?:채|세대|곳)|(?:세|네|다섯)\s*집|집\s*(?:세|네)\s*채|[3-9]\s*세대|복층|\d+\s*층(?:와|과|이랑|랑)?\s*\d+\s*층|위층\s*(?:와|과|이랑|랑)?\s*아래층|아래층\s*(?:와|과|이랑|랑)?\s*위층|윗집\s*(?:와|과|이랑|랑)?\s*아랫집|아랫집\s*(?:와|과|이랑|랑)?\s*윗집|옆집도\s*(?:같이|함께)|\d+\s*호점\s*(?:와|과|이랑|랑)?\s*\d+\s*호점|\d+\s*호\s*(?:와|과|이랑|랑)?\s*\d+\s*호|(?:원룸|상가|오피스텔|사무실|점포)\s*(?:두|세|네|2|3|4)\s*(?:개|칸)|(?:본가|처가|친정|시댁|할머니댁|할아버지댁|외갓집|자취방|가게|사무실|매장|점포|본점|지점|어머니댁|부모님댁|저희집|우리집|집)(?:와|과|이랑|랑)\s*(?:본가|처가|친정|시댁|할머니댁|할아버지댁|외갓집|자취방|가게|사무실|매장|점포|본점|지점|어머니댁|부모님댁|저희집|우리집|집))/.test(text)) {
    // 라운드871 전수35차: 처가와 본가·1호점 2호점·위층 아래층·본점과
    // 지점·어머니댁과 저희집·부모님댁과 우리집·1층과 2층·매장과 집·
    // 두 채도 한 곳 105·126만 무게이트였다.
    // 라운드881 전수36차: 친정과 시댁·할머니댁과 저희집·빌라 101호
    // 102호·옆집도 같이·윗집 아랫집·원룸 두 개·상가 두 칸·두 곳도
    // 한 곳 80~126만 무게이트였다.
    patch.scopeCheck = { question: '두 곳 이상(복층·여러 세대) 공사인 것으로 보입니다. 곳마다 평수와 범위가 같은지 확인해 주세요. 지금 금액은 한 곳 기준이라 그대로 보내면 안 됩니다. 확인 전에는 견적을 보낼 수 없습니다.', signals: ['units:multi-place'] };
    hints.push('여러 곳 공사 — 곳별 평수·범위 확인 필요 (지금 금액은 한 곳 기준)');
  }
  if (!patch.scopeCheck && trade === 'wallpaper' && /지하실/.test(text) && !/\d+\s*(?:평|㎡|제곱미터)/.test(text)) {
    patch.scopeCheck = { question: '지하실 평수를 말하지 않았습니다. 지하실 면적을 확인해 주세요. 지금 금액은 집 전체 기본 평수 기준이라 그대로 보내면 안 됩니다. 확인 전에는 견적을 보낼 수 없습니다.', signals: ['units:basement-size'] };
    hints.push('지하실 평수 확인 필요 — 지금 금액은 기본 평수 기준');
  }
  // 폐기물 처리 포함 선언 — '폐기물 처리 포함 도배 장판 24평'이 처리비
  // 없이 215만 무게이트였다. 철거 공종은 처리비가 이미 모델에 있어 제외.
  if (!patch.scopeCheck && trade !== 'unclassified' && trade !== 'demolition'
    && /폐기물\s*(?:처리)?\s*포함/.test(text)) {
    patch.scopeCheck = { question: '폐기물 처리까지 포함인 것으로 보입니다. 폐기물 양과 처리비를 확인해 주세요. 지금 금액에는 폐기물 처리비가 들어 있지 않습니다. 확인 전에는 견적을 보낼 수 없습니다.', signals: ['waste:included-declared'] };
    hints.push('폐기물 처리 포함 — 처리비 확인 필요 (지금 금액에 미포함)');
  }
  // 라운드871 전수35차: 견적만 선언 — '견적만 받아볼게요 도배 장판
  // 24평'이 계약 확정처럼 215만 무게이트로 열렸다. 견적만은 범위
  // 확정 전이라 확인 게이트로 닫는다.
  if (!patch.scopeCheck && trade !== 'unclassified'
    && /견적만\s*(?:받아|부탁|알려|먼저)/.test(text)) {
    patch.scopeCheck = { question: '견적만 먼저 받아보시는 것으로 보입니다. 실제 공사 범위와 일정이 정해졌는지 확인해 주세요. 지금 금액은 가정한 범위 기준이라 그대로 보내면 안 됩니다. 확인 전에는 견적을 보낼 수 없습니다.', signals: ['quote:only'] };
    hints.push('견적만 요청 — 범위·일정 확정 여부 확인 필요');
  }
  // 라운드881 전수36차: 포함항목 제외 선언 — '타일은 안 붙일래요 욕실'
  // 389만, '싱크대는 안 바꿀래요 주방' 358만, '도기는 안 바꿀래요
  // 욕실' 389만이 제외 미반영 무게이트였고, '변기는 안 바꿀래요 욕실'
  // 은 변기만 71만으로 붕괴했다(위 정규화가 전체 가격으로 되돌림).
  // 전체 기준 가격 + 확인 게이트로 닫는다.
  if (!patch.scopeCheck && trade !== 'unclassified'
    && /(?:변기|세면대|도기|타일|싱크대|후드)(?:은|는)?\s*안\s*(?:바꿀래요|붙일래요|할래요|교체할래요|바꿀게요)/.test(text)
    && /욕실|화장실|주방/.test(text)) {
    patch.scopeCheck = { question: '전체 공사 중 일부 품목은 안 바꾸는 것으로 보입니다. 지금 금액은 전체 공사 기준이라, 빼는 품목만큼 조정할지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.', signals: ['scope:included-item-excluded'] };
    hints.push('포함항목 제외 선언 — 제외 품목 조정 여부 확인 필요 (지금 금액은 전체 기준)');
  }
  // 유지·제외 구어 (라운드34 P2) — '후드는 제외해주세요', '주방은 안 건드려요',
  // '후드만 빼고 해주세요'가 반영 없이 전체 가격으로 열렸다. 기존 제외 철학과
  // 같게 전체 기준 가격 + 확인 질문으로 닫고, 제외 대상을 기록에 남긴다.
  if (!patch.scopeCheck && trade === 'demolition' && !partial.on) {
    const keepM = text.match(/([가-힣]{2,8})(?:은|는|을|를|만)?\s*(?:제외(?:해\s*주세요|해주세요|해요|합니다|해\s*줘)|안\s*건드려요|안\s*건드립니다)/)
      || text.match(/([가-힣]{2,8})만\s*빼고\s*(?:해\s*주세요|해주세요|해요|부탁)/);
    const keepTarget = keepM && !/^(폐기물|지원금|부가세|철거|전체|전부)$/.test(keepM[1]) ? keepM[1] : '';
    if (keepTarget) {
      if (!patch.excludedWorks.includes(keepTarget)) patch.excludedWorks.push(keepTarget);
      patch.scopeCheck = { question: `'${keepTarget}'${josa(keepTarget, '은/는').slice(keepTarget.length)} 빼고 하는 것으로 읽었습니다. 지금 금액은 전체 철거 기준이라, 빼는 범위를 확인한 뒤 금액을 조정해 주세요. 확인 전에는 견적을 보낼 수 없습니다.`, signals: [`keep-exclusion:${keepTarget}`] };
      hints.push(`'${keepTarget}' 제외·유지 — 범위 확인 필요 (지금 금액은 전체 기준)`);
    }
  }
  // 사다리차 진입 불가 (라운드34 교차검수 P1) — 무반영으로 열리지 않게 한다.
  // 층수·엘베를 알면 특수 양중 할증이 가격에 들어가고, 1층·엘베 사용 현장은
  // 영향이 없다. 둘 다 모르면 인력 반출비를 정할 수 없어 확인 게이트로 닫는다.
  if (isLadderBlockedText(text) && !['labor', 'waste'].includes(trade)) {
    const ladderPriced = floor >= 2 && elevator === 'no';
    const ladderNoEffect = (floor > 0 && floor <= 1 && !basement) || elevator === 'yes';
    if (ladderPriced) {
      hints.push('사다리차 진입 불가로 읽어 특수 양중 할증을 견적에 넣었습니다. 인력 반출로 바꾸려면 1단계 양중에서 고쳐 주세요.');
    } else if (ladderNoEffect) {
      hints.push('사다리차 진입 불가로 읽었습니다 — 1층·엘리베이터 사용 현장이라 양중비에는 영향이 없습니다.');
    } else if (!patch.scopeCheck) {
      patch.scopeCheck = {
        question: '사다리차가 들어갈 수 없는 현장입니다. 몇 층인지, 엘리베이터를 쓸 수 있는지 확인해 주세요. 지금 금액에는 인력 반출·특수 양중비가 들어 있지 않습니다. 확인 전에는 견적을 보낼 수 없습니다.',
        signals: ['ladder:blocked'],
      };
      hints.push('사다리차 진입 불가 — 층수·엘베 확인 필요 (지금 금액에 양중 할증 미반영)');
    } else {
      hints.push('사다리차 진입 불가 — 층수·엘베를 확인해 인력 반출·특수 양중비를 넣어야 합니다.');
    }
  }
  // 부분철거 수량 기본값 과소 확인 (라운드17) — 품목을 여럿 나열했는데 수량을 안 말하면
  // 각 1개로 잡혀 실제보다 싸게 나간다(extra2 L04·L06). 개수 품목 4종 이상이 기본값이면 묻는다.
  if (!patch.scopeCheck && trade === 'demolition' && partial.on) {
    const countable = partial.items.filter((i) => ['개', '짝', '대', '칸', '개소'].includes(i.unit) && (Number(i.qty) || 0) <= 1);
    const explicitQty = (text.match(/\d+\s*(?:개|짝|대|칸|개소|틀)/g) || []).length;
    if (countable.length >= 4 && explicitQty < countable.length - 1) {
      const names = countable.map((i) => PARTIAL_LABEL[i.id] || i.id).join('·');
      patch.scopeCheck = { question: `철거 품목(${names}) 수량을 말하지 않아 각 1개로 잡았습니다. 품목마다 몇 개씩인지 확인해 주세요. 수량이 많으면 금액이 달라집니다. 확인 전에는 견적을 보낼 수 없습니다.`, signals: ['partial-qty:default'] };
      hints.push('부분철거 품목 수량 확인 필요 — 각 1개 기본값으로 계산 중');
    }
  }
  // 부분품목 긍정·부정 겹침 (라운드18) — 같은 품목을 뜯으라는 말과 남기라는 말이 함께면 확인한다
  if (!patch.scopeCheck && partialConflictIds.length) {
    const names = partialConflictIds.map((id) => PARTIAL_LABEL[id] || id).join('·');
    patch.scopeCheck = { question: `'${names}'${josa(names, '을/를').slice(names.length)} 철거한다는 말과 남긴다는 말이 함께 있습니다. 철거하는지 남기는지 확인해 주세요. 확인 전에는 견적을 보낼 수 없습니다.`, signals: ['partial-negation:conflict'] };
    hints.push(`부분품목 긍정·부정 겹침 — ${names} 철거 여부 확인 필요`);
  }
  if (partialNegatedIds.length) {
    const names = partialNegatedIds.map((id) => PARTIAL_LABEL[id] || id);
    if (!names.some((n) => neg.negated.some((w) => n.startsWith(w)))) {
      hints.push(`'${names.join('·')}'${josa(names.join('·'), '은/는').slice(names.join('·').length)} 남기는 것으로 읽어 철거 품목에서 뺐습니다. 다르면 1단계에서 고쳐 주세요.`);
    }
  }
  // 면적·길이 품목 수량 기본값 게이트 (라운드18 타일 → 라운드19 천장·가벽·몰딩 확장) —
  // 면적(평)·길이(m)로 세는 품목은 수량을 안 말하면 기본값(타일 3평·천장 5평·가벽 3m)이
  // 확정 가격으로 나간다. 개수 품목 1개 함의와 달리 면적·길이는 기본값과 실제가 몇 배씩
  // 벌어질 수 있어, 단일 품목이든 섞여 있든 기본값으로 잡힌 면적·길이 품목이 있으면 확인한다.
  // 현장 평수 맥락이 있으면(24평 몰딩 등) 규모로 가늠할 수 있어 막지 않는다.
  if (!patch.scopeCheck && trade === 'demolition' && partial.on && !facts.pyung) {
    const measureDefaulted = partial.items.filter((i) => i.qtyDefaulted && ['평', 'm'].includes(i.unit));
    if (measureDefaulted.length) {
      const desc = measureDefaulted.map((i) => `'${PARTIAL_LABEL[i.id] || i.id}' ${i.qty}${i.unit}`).join('·');
      const ask = measureDefaulted.some((i) => i.unit === '평') && measureDefaulted.some((i) => i.unit === 'm')
        ? '면적은 몇 평(또는 몇 ㎡), 길이는 몇 m인지'
        : measureDefaulted[0].unit === '평' ? '몇 평(또는 몇 ㎡)인지' : '길이가 몇 m인지';
      // '천장 몰딩'은 몰딩만인지 천장까지인지 갈린다 — 질문에서 천장을 누락하지 않는다 (라운드20 P2)
      const ceilingMolding = /천장\s*몰딩/.test(text) && !partial.items.some((i) => i.id === 'ceiling')
        ? " '천장 몰딩'이 몰딩만 뜯는 건지 천장까지 뜯는 건지도 함께 확인해 주세요."
        : '';
      patch.scopeCheck = { question: `${desc} 철거 규모를 말하지 않아 기본값으로 잡았습니다. ${ask} 확인해 주세요.${ceilingMolding} 규모에 따라 금액이 달라집니다. 확인 전에는 견적을 보낼 수 없습니다.`, signals: ['partial-qty:measure-default'] };
      hints.push(`면적·길이 품목 규모 확인 필요 — ${desc} 기본값으로 계산 중`);
    }
  }
  // 부분철거라고 했는데 품목을 특정 못 한 경우 — 전체철거가로 보내지 않고 확인한다 (라운드17)
  if (!patch.scopeCheck && trade === 'demolition' && !partial.on
    && (/부분\s*철거|내부\s*철거/.test(maskedText)
      || /([가-힣]{2,8})\s*\d+\s*(?:개|개소|짝|대|곳)\s*(?:철거|해체|제거|뜯어)/.test(text))) {
    const counted = text.match(/([가-힣]{2,8})\s*\d+\s*(?:개|개소|짝|대|곳)\s*(?:철거|해체|제거|뜯어)/);
    const knownWhole = counted && /욕실|화장실|방|창|문|평|층|상가|사무실/.test(counted[1]);
    if (/부분\s*철거|내부\s*철거/.test(maskedText) || (counted && !knownWhole)) {
      patch.scopeCheck = { question: '일부만 철거하는 현장으로 보입니다. 어떤 품목을 몇 개 철거하는지 확인해 주세요. 지금 금액은 전체 철거 기준이라 그대로 보내면 안 됩니다. 확인 전에는 견적을 보낼 수 없습니다.', signals: ['partial:unrecognized'] };
      hints.push('부분철거 품목 미특정 — 전체철거 금액으로 보내지 않게 확인 필요');
    }
  }
  // 규모 경계값 경고 (라운드15 P2, 라운드16: 범위 질문이 있어도 숨기지 않는다)
  {
    const boundaryWarn = scaleBoundaryWarning(trade, patch.sizeValue, patch.sizeUnit);
    if (boundaryWarn) {
      patch.scaleWarning = boundaryWarn;
      patch.needsCheck = true;
      hints.push(boundaryWarn);
    }
  }
  // 1개 함의 규모확인 경로 (라운드18) — 막지 않되 1개로 잡았음을 알리고 개수 입력 경로를 준다
  if (singletonImplied && !patch.scaleWarning) {
    patch.scaleWarning = `'${singletonImplied}' 1개로 잡았습니다. 2개 이상이거나 크기가 크면 개수를 적어 주세요. (예: ${singletonImplied} 2개 교체)`;
    patch.needsCheck = true;
    hints.push(patch.scaleWarning);
  }
  if (faucetImplied && !patch.scaleWarning) {
    patch.scaleWarning = '수전 1개로 잡았습니다. 2개 이상이면 개수를 적어 주세요. (예: 수전 2개만 교체)';
    patch.needsCheck = true;
  }
  // 오분류 차단 완화 안내 (라운드16 P2) — 왜 막혔는지·무엇을 넣으면 되는지 방향 제시
  if (trade === 'waste' && /집기/.test(text) && patch.sizeUnknown) {
    hints.push('집기 치우기는 폐기물 수거로 잡았습니다 — 집기 양(몇 톤·차량 크기)을 넣으면 금액이 확정됩니다. 양을 모르면 사진으로 먼저 확인하세요.');
  }
  if (neg.negated.some((w) => /수전/.test(w))) {
    hints.push("'수전'은 기존 것을 쓰는 것으로 읽었습니다 — 싱크대·욕실 가격에 수전이 들어 있는지 확인 질문으로 막아 두었습니다. 확인했어요를 누르면 지금 금액으로 보낼 수 있습니다.");
  }
  if (neg.negated.some((w) => /수납장/.test(w))) {
    hints.push("'수납장'은 재사용으로 읽어 빼고 계산했습니다. 다르면 1단계에서 고쳐 주세요.");
  }
  // 후드 기존 것 사용 — 주방 기본형은 후드 교체를 포함하지 않으므로 금액은 그대로,
  // 손님 문자에 '후드는 기존 것 사용'으로 반영한다 (라운드17 정확반영)
  if (trade === 'kitchen' && /후드[^,.]{0,12}(?:기존|재사용|그대로|쓸게요|사용)/.test(text)) {
    hints.push("'후드'는 기존 것을 쓰는 것으로 읽었습니다 — 지금 금액은 후드 교체 없이 잡았고, 손님 문자에도 그렇게 적었습니다.");
  }
  if (!patch.scopeCheck && forcedScopeQuestion) {
    patch.scopeCheck = { question: forcedScopeQuestion, signals: ['forced:scope-confirm'] };
  }
  if (patch.scopeCheck) patch.needsCheck = true;
  // 문의·상담·점검만 — 공종을 지어내지 않고 후보를 골라 달라고 안내한다
  const inquiry = trade === 'unclassified' && /상담|견적만|점검|문의|가능할까요|얼마/.test(text);
  if (inquiry) {
    patch.inquiryOnly = true;
    patch.needsCheck = true;
    hints.push('공사 범위가 정해지지 않은 문의로 받았습니다 — 어떤 공사인지 아래 후보에서 골라 주세요. 확인 전에는 금액을 보낼 수 없습니다.');
  }
  const candidates = trade === 'unclassified' ? tradeCandidates(text) : [];

  // 정리본 — 원문 순서·라벨을 그대로 살리고 이 한 줄만 덧붙인다
  const autoLine = autoClassLine({ trade, partitionInfo, sizeValue, sizeUnit, tradeName: patch.tradeName });
  const summaryText = sheetToText(sheet, { autoLine }) || autoLine;
  const guard = preservationGate({ sheet, summary: summaryText, trade, tradeName: TRADES[trade]?.label || '' });
  const confidence = trade === 'unclassified' || patch.sizeUnknown || (sizeNeedsCheck && inquiryOnly) ? 'low' : sizeNeedsCheck || parsed.ops.length + parsed.mentions.length >= 2 ? 'medium' : 'high';
  if (confidence === 'low') rows.push({ label: '확인', value: '신뢰도 낮음 — 규모·범위를 먼저 확인하세요' });

  return {
    trade,
    patch,
    rows,
    hints,
    title: suggestTitle,
    sheet,
    signals,
    spec,
    autoLine,
    summary: summaryText,
    guard,
    confidence,
    candidates,
    inquiryOnly: inquiry,
    detected: trade !== 'unclassified',
  };
}

// 정리본 끝에 붙는 한 줄 — 사장님이 '앱이 뭐로 잡았는지' 바로 보게
export function autoClassLine({ trade, partitionInfo, sizeValue, sizeUnit, tradeName } = {}) {
  const label = TRADES[trade]?.short || tradeName || '';
  if (!label) return '';
  const bits = [trade === 'custom' && tradeName ? tradeName : TRADES[trade]?.label || label];
  if (partitionInfo) {
    bits.push(`가벽 ${partitionInfo.meters ? `${partitionInfo.meters}m` : '길이 확인 필요'}${partitionInfo.rooms ? ` · 룸 ${partitionInfo.rooms}개` : ''}`);
  } else if (sizeValue) {
    bits.push(`${sizeValue}${sizeUnit || ''}`);
  }
  return `※ 자동 분류: ${bits.join(' · ')}`;
}

// 사진·메모에서 읽은 글자를 '받은 내용' 칸에 넣기 좋은 짧은 요약으로 정리한다.
export function summarizeRequest(text, res) {
  const r = res || classifyRequest(text);
  const sheet = r.sheet || parseRequestSheet(text);
  const autoLine = r.autoLine || autoClassLine({ trade: r.trade, partitionInfo: r.patch?.partition, sizeValue: r.patch?.sizeValue, sizeUnit: r.patch?.sizeUnit });
  if (sheet && sheet.hasForm) {
    const body = sheetToText(sheet, { autoLine });
    if (body) return body;
  }

  const clean = String(text || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join(' ');
  if (!clean) return '';
  const t = clean.toLowerCase();
  const row = (label) => r.rows.find((x) => x.label === label)?.value || '';
  const lines = [];
  const push = (label, value) => {
    if (value) lines.push(`${label}: ${value}`);
  };

  // 숨고 요청서의 '문의/희망사항'은 그 자체가 핵심 요구다 — 자르지 않고 맨 위에 통째로 올린다.
  const wish = clean.match(/(?:문의\s*\/\s*희망사항|문의\/?희망사항|희망사항|요청사항)\s*[:：]?\s*([\s\S]+)/);
  if (wish) {
    const body = wish[1]
      .split(/\n(?:고객\s*정보|견적|서비스|면적|예산|추가\s*서비스)\b|\s(?:고객\s*정보|삭제하기|신고하기|견적을?\s*작성)/)[0]
      .replace(/\s+/g, ' ')
      .trim();
    if (body) push('희망사항', body);
  }

  if (r.patch?.partition) {
    const p = r.patch.partition;
    push('가벽', `가벽 ${p.meters ? `${p.meters}m` : '(길이 확인 필요)'}${p.rooms ? ` · 룸·문 ${p.rooms}개` : ''}`);
  }
  push('지역', row('지역'));
  push('면적', row('규모'));

  const spaces = [
    ...new Set(
      (clean.match(/거실|방\s*\d|욕실|화장실|주방|부엌|베란다|발코니|현관|상가|사무실|원룸/g) || []).map((s) =>
        s.replace(/\s+/g, '').replace(/\d/g, '').replace('화장실', '욕실').replace('부엌', '주방')
      )
    ),
  ];
  if (spaces.length) push('공간', spaces.slice(0, 6).join('·'));
  push('공종', r.trade && r.trade !== 'unclassified' ? TRADES[r.trade]?.label || '' : '');

  const budget = clean.match(/예산\s*([\d,]+)\s*만\s*원?\s*(미만|이하|내외)?/);
  if (budget) push('예산', `${budget[1]}만원${budget[2] || ''}`);
  if (/공실|빈집|비어\s*있/.test(t)) push('현장 상태', '공실');
  else if (/거주|살고|사람이\s*삼/.test(t)) push('현장 상태', '거주 중');
  if (row('층 / 엘베')) push('층·엘베', row('층 / 엘베'));
  if (r.patch?.subScopes?.length) {
    const label = { bathroom: '욕실', kitchen: '주방', wallpaper: '도배', floor: '바닥', paint: '도장', entrance: '현관', demolition: '철거', plaster: '바닥 미장', groundwork: '기초·정지', window: '창호', carpentry: '문·몰딩', electric: '전기·조명', film: '필름' };
    push('포함', r.patch.subScopes.map((x) => label[x] || String(x).replace(/^x:/, '')).join('·'));
  }
  if (r.patch?.excludedWorks?.length) push('제외', r.patch.excludedWorks.join('·'));
  if (r.patch?.extraWorks?.length) push('추가', r.patch.extraWorks.join('·'));

  // 요청사항 — 원문에서 핵심이 되는 첫 줄들만 짧게
  const wants = clean
    .split(/\n|(?<!\d)\.(?!\d)/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4)
    .slice(0, 2)
    .join(' / ');
  if (wants && !wish) push('요청', wants);
  if (autoLine) lines.push(autoLine);

  return lines.join('\n') || clean.slice(0, 120);
}
