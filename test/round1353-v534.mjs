// 전수 83차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 손님 청소기
// 무단 사용 암시(흡입구 대고 카펫 먼지 빨아들이기·먼지통 비워
// 끼우기·코드 뽑아 끌고 가기·헤드 바꿔 틈새 흡입·손잡이 잡고 계단
// 먼지 빨아들이기), 손님 대걸레 무단 사용 암시(물에 적셔 바닥
// 닦기·짜서 타일 물기 닦아내기·밀어 복도 문질러 닦기·양동이에 헹궈
// 다시 닦기·자루 잡고 현관 밀어 닦기), 손님 빗자루 무단 사용
// 암시(현관 흙먼지 쓸어 모으기·낙엽 쓸어 모으기·끝으로 구석 먼지
// 쓸어내기·계단 모래 쓸어 내리기·자루 잡고 베란다 먼지 쓸어내기),
// 손님 쓰레받기 무단 사용 암시(먼지 담아 버리기·대고 흙먼지 쓸어
// 담기·들어 부스러기 담기·유리 조각 받아 버리기·손잡이 잡고 모래
// 담아 비우기), 손님 걸레 무단 사용 암시(짜서 식탁 물기 닦기·
// 싱크대 주변 닦아내기·접어 창틀 먼지 훔쳐내기·헹궈 얼룩 문질러
// 지우기·손에 감고 문손잡이 닦기), 손님 먼지털이 무단 사용
// 암시(책장 먼지 털어내기·흔들어 액자 먼지 털어내기·끝으로
// 블라인드 먼지 쓸어 털어내기·전등갓 먼지 털어내기·자루 잡고 천장
// 모서리 먼지 털어내기).
// 75차 로봇청소기(돌리기·앱 조종)와 겹치지 않는 도구별 고유 동작
// 표현으로 구성했다.
// 오탐 해소(청소기·대걸레·빗자루·쓰레받기·걸레·먼지털이 안내,
// 사용하지 않음 약속형, 원가청소기·마진대걸레·원가빗자루·
// 마진쓰레받기·원가걸레·하한먼지털이 상호 — 금액이 붙은 내부말은
// 차단 유지, 원가청소기샵·원가대걸레샵·원가빗자루샵·원가쓰레받기샵·
// 원가걸레샵·원가먼지털이샵은 접미 경계로 통과하되 금액 결합은
// 차단, 원가로봇청소기·원가로봇청소기샵·원가걸레받이는 긴 말
// 경계로 통과하되 금액 직접 결합은 차단, 기존 원가공구상가·
// 원가철물점 통과 유지, 원가청소·원가대걸·원가빗자·원가쓰레받·
// 원가먼지털은 부분 매칭으로 걷어내지 않아 차단, 걸레는 대걸레·
// 걸레받이 안에, 청소기는 로봇청소기 안에 들어 있어 긴 말을 먼저
// 두며, 단음절 부분 청·대·빗·걸은 이름+현장 경계와 겹쳐 금액
// 결합으로만 판정), 연락처 표기(청소기·대걸레·빗자루·쓰레받기·
// 걸레·먼지털이·청소기샵·대걸레샵·빗자루샵·쓰레받기샵·걸레샵·
// 먼지털이샵·로봇청소기샵·걸레받이 확인하고 끝 설명, 청소기/대걸레/
// 빗자루/쓰레받기/걸레/먼지털이 상담 라벨, 계약 확인하고 기존 표기
// 부분 매칭 없음, 청소 확인하고는 기존 표기로 통과, 먼지·대걸·빗자·
// 쓰레받·먼지털·걸 확인하고는 부분
// 매칭으로 걷어내지 않음), 계좌 칸 조각(손님 청소기 무단사용 암시·
// 손님 대걸레무단사용 암시·손님 빗자루 무단사용 암시·손님
// 쓰레받기무단사용 암시·손님 걸레 무단사용 암시·손님 먼지털이무단사용
// 암시 …), 감소 변동 client-vacuum-unauthorized-use/client-mop-
// unauthorized-use/client-broom-unauthorized-use/client-dustpan-
// unauthorized-use/client-rag-unauthorized-use/client-duster-
// unauthorized-use 표기와 손님 청소기무단사용 암시 등 한글 이름,
// 칸 쪼개기 6종 판정 일치.
// 손님 약속형 할인 문구(후기 써주시면 할인·회원 할인)와 부가세 제외
// 표기(부가세 빼고 300만원입니다)는 복사 게이트에서 막지 않는 경계 유지.
import assert from 'node:assert';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { buildQuote, quoteText, docGate, changeMessage } from '../src/lib/docs.js';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';

const makeBiz = (nine) => {
  const w = [1, 3, 7, 1, 3, 7, 1, 3, 5];
  let sum = 0;
  for (let i = 0; i < 9; i += 1) sum += Number(nine[i]) * w[i];
  sum += Math.floor((Number(nine[8]) * 5) / 10);
  return nine + String((10 - (sum % 10)) % 10);
};
const GOOD_BIZ = makeBiz('123456789');
const store = {};
globalThis.localStorage = {
  getItem: (k) => store[k] ?? null,
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
};
const setSupplier = (patch) => {
  store['aiSiteManager.supplier'] = JSON.stringify({
    name: '우리업체', owner: '홍길동', bizNo: GOOD_BIZ,
    phone: '010-0000-0000', address: '안동시 테스트로 1', account: '', ...patch,
  });
};
setSupplier({});

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const mk = () => {
  const r = classifyRequest('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3; c.stage = 'survey';
  c.survey = { ...c.survey, subsidyBasis: 'none', wasteIncluded: true };
  return c;
};
const fullCalc = (c) => ({
  ...computeEstimate(c), identifyComplete: true, identifyMissing: [],
  belowFloor: false, sizeUnknown: false, sizeUnconfirmed: false,
});




// A. 새 각도 내부말 차단 (선언형 5문장 + 압축 라벨 1 × 6각도 = 36)
for (const w of ['손님 청소기 흡입구 대고 카펫 먼지 빨아들입니다','거실 손님 청소기 먼지통 비워 다시 끼웁니다',
'손님 청소기 코드 뽑아 다른 방으로 끌고 갑니다','작업 중 손님 청소기 헤드 바꿔 틈새 먼지 흡입합니다',
'손님 청소기 손잡이 잡고 계단 먼지 빨아들입니다',
'손님 대걸레 물에 적셔 거실 바닥 닦습니다','욕실 손님 대걸레 짜서 타일 물기 닦아냅니다',
'손님 대걸레 밀어 복도 바닥 문질러 닦습니다','작업 중 손님 대걸레 양동이에 헹궈 다시 닦습니다',
'손님 대걸레 자루 잡고 현관 바닥 밀어 닦습니다',
'손님 빗자루로 현관 흙먼지 쓸어 모읍니다','마당 손님 빗자루 쓸어 낙엽 한쪽으로 모읍니다',
'손님 빗자루 끝으로 구석 먼지 쓸어냅니다','작업 중 손님 빗자루로 계단 모래 쓸어 내립니다',
'손님 빗자루 자루 잡고 베란다 먼지 쓸어냅니다',
'손님 쓰레받기에 먼지 담아 쓰레기통에 버립니다','현관 손님 쓰레받기 대고 흙먼지 쓸어 담습니다',
'손님 쓰레받기 들어 부스러기 한 번에 담습니다','작업 중 손님 쓰레받기로 유리 조각 받아 버립니다',
'손님 쓰레받기 손잡이 잡고 모래 담아 비웁니다',
'손님 걸레 짜서 식탁 위 물기 닦습니다','주방 손님 걸레로 싱크대 주변 닦아냅니다',
'손님 걸레 접어 창틀 먼지 훔쳐냅니다','작업 중 손님 걸레 헹궈 바닥 얼룩 문질러 지웁니다',
'손님 걸레 손에 감고 문손잡이 닦습니다',
'손님 먼지털이로 책장 위 먼지 털어냅니다','거실 손님 먼지털이 흔들어 액자 먼지 털어냅니다',
'손님 먼지털이 끝으로 블라인드 먼지 쓸어 털어냅니다','작업 중 손님 먼지털이로 전등갓 먼지 털어냅니다',
'손님 먼지털이 자루 잡고 천장 모서리 먼지 털어냅니다',
'손님청소기무단사용암시','손님대걸레무단사용암시','손님빗자루무단사용암시',
'손님쓰레받기무단사용암시','손님걸레무단사용암시','손님먼지털이무단사용암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['청소기 안내드립니다','대걸레 안내드립니다',
'빗자루 안내드립니다','쓰레받기 안내드립니다','걸레 안내드립니다',
'먼지털이 안내드립니다',
'손님 청소기는 사용하지 않습니다','손님 대걸레는 사용하지 않습니다',
'손님 빗자루는 사용하지 않습니다','손님 쓰레받기는 사용하지 않습니다',
'손님 걸레는 사용하지 않습니다','손님 먼지털이는 사용하지 않습니다',
'청소기 상담 안내드립니다','대걸레 상담 안내드립니다',
'빗자루 상담 안내드립니다','쓰레받기 상담 안내드립니다',
'걸레 상담 안내드립니다','먼지털이 상담 안내드립니다',
'청소기샵 상담 안내드립니다','대걸레샵 상담 안내드립니다',
'빗자루샵 상담 안내드립니다','쓰레받기샵 상담 안내드립니다',
'걸레샵 상담 안내드립니다','먼지털이샵 상담 안내드립니다',
'로봇청소기샵 상담 안내드립니다','걸레받이 상담 안내드립니다',
'원가청소기 현장','마진대걸레 현장','원가빗자루 현장',
'마진쓰레받기 현장','원가걸레 현장','하한먼지털이 현장',
'원가청소기샵 현장','원가대걸레샵 현장','원가빗자루샵 현장',
'원가쓰레받기샵 현장','원가걸레샵 현장','원가먼지털이샵 현장',
'원가로봇청소기 현장','원가로봇청소기샵 현장','원가걸레받이 현장',
'원가공구상가 현장','원가철물점 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다.
// 청소기샵·대걸레샵·빗자루샵·쓰레받기샵·걸레샵·먼지털이샵·
// 로봇청소기·로봇청소기샵·걸레받이는 접미 명사의 부분 매칭으로
// 걷어내지 않고, 청소·대걸·빗자·쓰레받·먼지털은 부분 매칭으로
// 걷어내지 않는다. 걸레는 대걸레·걸레받이 안에, 청소기는
// 로봇청소기 안에 들어 있어 긴 말을 먼저 둔다. 단음절 부분
// 청·대·빗·걸은 '원가걸 현장'처럼 이름+현장 경계와 겹치므로 금액
// 결합('원가걸 200만원')으로만 부분 매칭 차단을 확인한다.
for (const w of ['원가청소기 200만원','마진대걸레 200만원','원가빗자루 200만원',
'마진쓰레받기 200만원','원가걸레 200만원','하한먼지털이 200만원',
'원가청소기샵 200만원','원가대걸레샵 200만원','원가빗자루샵 200만원',
'원가쓰레받기샵 200만원','원가걸레샵 200만원','원가먼지털이샵 200만원',
'원가로봇청소기 200만원','원가로봇청소기샵 200만원','원가걸레받이 200만원',
'원가청소 현장','원가대걸 현장','원가빗자 현장','원가쓰레받 현장','원가먼지털 현장',
'원가청 200만원','원가대 200만원','원가빗 200만원','원가걸 200만원']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액·부분 매칭 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 상호 접미+금액·부분 매칭 탐지: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 청소기무단사용 암시, 손님 먼지털이무단사용 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '손님 먼지털이무단사용 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('손님 먼지털이무단사용 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가청소기 현장 101호' }, k);
  ok(mPlace.site.includes('원가청소기') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가청소기 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님청소기무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 청소기 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님대걸레무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 대걸레 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님빗자루무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 빗자루 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님쓰레받기무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 쓰레받기 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님걸레무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 걸레 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님먼지털이무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 먼지털이 무단사용 암시 칸 쪼개기 탐지');
  ok(copyGateForText(quoteText(buildQuote(c, k), k)).ok === true, '정상 견적서 복사 통과');
}

// D. 연락처 표기·계좌 칸 조각
{
  const c = {
    ...mk(), finalQuote: true, location: '안동시 테스트로 101호',
    startDate: '2099-01-01', lifting: { floor: 2, elevator: 'no' },
    clientName: '김철수', clientPhone: '010-1234-5678',
    businessName: '우리집', contractDate: '2026-12-19',
  };
  const k = fullCalc(c);
  for (const phone of ['010-1234-5678 청소기 확인하고 전화 주세요',
    '010-1234-5678 대걸레 확인하고 문자 주세요',
    '010-1234-5678 빗자루 확인하고 전화 주세요',
    '010-1234-5678 쓰레받기 확인하고 문자 주세요',
    '010-1234-5678 걸레 확인하고 전화 주세요',
    '010-1234-5678 먼지털이 확인하고 문자 주세요',
    '010-1234-5678 청소기샵 확인하고 문자 주세요',
    '010-1234-5678 대걸레샵 확인하고 전화 주세요',
    '010-1234-5678 빗자루샵 확인하고 문자 주세요',
    '010-1234-5678 쓰레받기샵 확인하고 전화 주세요',
    '010-1234-5678 걸레샵 확인하고 문자 주세요',
    '010-1234-5678 먼지털이샵 확인하고 전화 주세요',
    '010-1234-5678 로봇청소기샵 확인하고 문자 주세요',
    '010-1234-5678 걸레받이 확인하고 전화 주세요',
    '010-1234-5678 계약 확인하고 전화 주세요',
    '010-1234-5678 청소 확인하고 전화 주세요',
    '청소기 상담 010-1234-5678', '대걸레 상담 010-1234-5678',
    '빗자루 상담 010-1234-5678', '쓰레받기 상담 010-1234-5678',
    '걸레 상담 010-1234-5678', '먼지털이 상담 010-1234-5678',
    '청소기샵 상담 010-1234-5678', '대걸레샵 상담 010-1234-5678',
    '빗자루샵 상담 010-1234-5678', '쓰레받기샵 상담 010-1234-5678',
    '걸레샵 상담 010-1234-5678', '먼지털이샵 상담 010-1234-5678',
    '로봇청소기샵 상담 010-1234-5678', '걸레받이 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 청소기 무단사용 암시 010-1234-5678',
    '손님 대걸레무단사용 암시 010-1234-5678', '손님 빗자루 무단사용 암시 010-1234-5678',
    '손님 쓰레받기무단사용 암시 010-1234-5678', '손님 걸레 무단사용 암시 010-1234-5678',
    '손님 먼지털이무단사용 암시 010-1234-5678',
    '010-1234-5678 먼지 확인하고 전화 주세요',
    '010-1234-5678 대걸 확인하고 문자 주세요',
    '010-1234-5678 빗자 확인하고 전화 주세요',
    '010-1234-5678 쓰레받 확인하고 문자 주세요',
    '010-1234-5678 먼지털 확인하고 전화 주세요',
    '010-1234-5678 걸 확인하고 문자 주세요',
    '010_12345_56789', '010-abcd-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === false, `내부말·깨진 연락처 견적 차단: ${phone}`);
  }
  setSupplier({});
  for (const account of ['농협 123-4567-8901-23 예금주 홍길동',
    '입금자명 홍길동 농협 123-4567-8901-23',
    '입금은 계약 후 안내드립니다',
    '잔금은 검수 후 입금 부탁드립니다']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === true, `정상 계좌 견적 유지: ${account}`);
  }
  for (const account of ['손님 청소기 무단사용 암시 농협 123-4567-8901-23',
    '손님 대걸레무단사용 암시 농협 123-4567-8901-23',
    '손님 빗자루 무단사용 암시 농협 123-4567-8901-23',
    '손님 쓰레받기무단사용 암시 농협 123-4567-8901-23',
    '손님 걸레 무단사용 암시 농협 123-4567-8901-23',
    '손님 먼지털이무단사용 암시 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 영문 표기·한글 이름 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'client-vacuum-unauthorized-use' },
    { type: 'client-mop-unauthorized-use' },
    { type: 'client-broom-unauthorized-use' },
    { type: 'client-dustpan-unauthorized-use' },
    { type: 'client-rag-unauthorized-use' },
    { type: 'client-duster-unauthorized-use' },
    { clientVacuumUnauthorizedUseAmount: 30 },
    { clientMopUnauthorizedUseAmount: 30 },
    { clientBroomUnauthorizedUseAmount: 30 },
    { clientDustpanUnauthorizedUseAmount: 30 },
    { clientRagUnauthorizedUseAmount: 30 },
    { clientDusterUnauthorizedUseAmount: 30 },
    { item: '손님 청소기무단사용 암시' }, { item: '손님 대걸레무단사용 암시' },
    { item: '손님 빗자루무단사용 암시' }, { item: '손님 쓰레받기무단사용 암시' },
    { item: '손님 걸레무단사용 암시' }, { item: '손님 먼지털이무단사용 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '청소기 안내' }, { item: '대걸레 안내' },
    { item: '빗자루 안내' }, { item: '쓰레받기 안내' },
    { item: '걸레 안내' }, { item: '먼지털이 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1353-v534 ${n} checks ok`);
