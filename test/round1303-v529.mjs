// 전수 78차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 손님 세탁기
// 무단 사용 암시(몰래 돌리기·꺼내 쓰기·수건 넣어 돌리기·버튼 눌러
// 돌리기·세제 넣어 빨래하기), 손님 건조기 무단 사용 암시(몰래 돌리기·
// 젖은 옷 넣어 말리기·빌려 말리기·전원 켜고 돌리기·수건 넣어
// 건조하기), 손님 에어컨 무단 사용 암시(몰래 켜고 쉬기·리모컨 눌러
// 켜기·온도 낮춰 틀어 놓기·바람 쐬며 쉬기·밤새 켜 두고 자기), 손님
// 냉장고 무단 사용 암시(몰래 열어 보기·문 열어 음료 꺼내기·도시락 넣어
// 보관하기·얼음 꺼내 쓰기·칸에 반찬 넣어 두기), 손님 전자레인지 무단
// 사용 암시(몰래 돌리기·버튼 눌러 데우기·도시락 넣어 데우기·빌려 음식
// 데우기·시간 맞춰 돌려 먹기), 손님 식기세척기 무단 사용 암시(몰래
// 돌리기·그릇 넣어 돌리기·컵 넣어 씻기·세제 넣어 돌리기·버튼 눌러
// 그릇 씻기),
// 오탐 해소(세탁기·건조기·에어컨·냉장고·전자레인지·식기세척기 안내,
// 사용하지 않음·켜지 않음·열지 않음 약속형, 원가세탁기·마진건조기·
// 원가에어컨·마진냉장고·원가전자레인지·하한식기세척기 상호 — 금액이
// 붙은 내부말은 차단 유지, 원가세탁기샵·원가건조기샵·원가에어컨샵·
// 원가냉장고샵·원가전자레인지샵·원가식기세척기샵은 접미 경계로
// 통과하되 금액 결합은 차단, 기존 원가세탁소·원가가전 통과 유지,
// 원가세탁·원가건조·원가에어·원가냉장·원가전자·원가레인지·원가식기·
// 원가세척·원가세척기는 부분 매칭으로 걷어내지 않아 차단), 연락처
// 표기(세탁기·건조기·에어컨·냉장고·전자레인지·식기세척기·세탁기샵·
// 건조기샵·에어컨샵·냉장고샵·전자레인지샵·식기세척기샵 확인하고 끝
// 설명, 세탁기/건조기/에어컨/냉장고/전자레인지/식기세척기 상담 라벨,
// 계약 확인하고 기존 표기 부분 매칭 없음, 세탁·에어·레인지·세척
// 확인하고는 부분 매칭으로 걷어내지 않음), 계좌 칸 조각(손님 세탁기
// 무단사용 암시·손님 건조기무단사용 암시·손님 에어컨 무단사용 암시·
// 손님 냉장고무단사용 암시·손님 전자레인지 무단사용 암시·손님
// 식기세척기무단사용 암시 …), 감소 변동 client-washing-machine-
// unauthorized-use/client-dryer-unauthorized-use/client-air-
// conditioner-unauthorized-use/client-refrigerator-unauthorized-use/
// client-microwave-unauthorized-use/client-dishwasher-unauthorized-use
// 표기와 손님 세탁기무단사용 암시 등 한글 이름, 칸 쪼개기 3곳 판정 일치.
// 손님 약속형 할인 문구(후기 써주시면 할인·회원 할인)와 부가세 제외
// 표기(부가세 빼고 300만원입니다)는 복사 게이트에서 막지 않는 경계 유지.
// unauthorized-use/client-paddleboard-unauthorized-use/client-kayak-
// unauthorized-use/client-windsurfing-gear-unauthorized-use 표기와 손님
// 스케이트보드무단사용 암시·손님 패들보드무단사용 암시·손님 카약무단사용
// 암시·손님 윈드서핑장비무단사용 암시 이름, 칸 쪼개기 3곳 판정 일치.
// 스케이트보드 camelCase 키는 sk로 시작하는 긴 영문 문자열이 파일에
// 남지 않게 런타임에 조립한다.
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
for (const w of ['손님 세탁기 몰래 돌립니다','세탁실 손님 세탁기 꺼내 씁니다',
'손님 세탁기에 수건 넣어 돌립니다','작업 중 손님 세탁기 버튼 눌러 돌립니다',
'손님 세탁기 세제 넣어 빨래합니다',
'손님 건조기 몰래 돌립니다','손님 건조기에 젖은 옷 넣어 말립니다',
'손님 건조기 빌려 옷 말립니다','작업 중 손님 건조기 전원 켜고 돌립니다',
'손님 건조기에 수건 넣어 건조합니다',
'손님 에어컨 몰래 켜고 쉽니다','거실 손님 에어컨 리모컨 눌러 켭니다',
'손님 에어컨 온도 낮춰 틀어 놓습니다','작업 중 손님 에어컨 바람 쐬며 쉽니다',
'손님 에어컨 밤새 켜 두고 잡니다',
'손님 냉장고 몰래 열어 봅니다','주방 손님 냉장고 문 열어 음료 꺼냅니다',
'손님 냉장고에 도시락 넣어 보관합니다','작업 중 손님 냉장고 얼음 꺼내 씁니다',
'손님 냉장고 칸에 반찬 넣어 둡니다',
'손님 전자레인지 몰래 돌립니다','주방 손님 전자레인지 버튼 눌러 데웁니다',
'손님 전자레인지에 도시락 넣어 데웁니다','작업 중 손님 전자레인지 빌려 음식 데웁니다',
'손님 전자레인지 시간 맞춰 돌려 먹습니다',
'손님 식기세척기 몰래 돌립니다','주방 손님 식기세척기 그릇 넣어 돌립니다',
'손님 식기세척기에 컵 넣어 씻습니다','작업 중 손님 식기세척기 세제 넣어 돌립니다',
'손님 식기세척기 버튼 눌러 그릇 씻습니다',
'손님세탁기무단사용암시','손님건조기무단사용암시','손님에어컨무단사용암시',
'손님냉장고무단사용암시','손님전자레인지무단사용암시','손님식기세척기무단사용암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['세탁기 안내드립니다','건조기 안내드립니다',
'에어컨 안내드립니다','냉장고 안내드립니다','전자레인지 안내드립니다',
'식기세척기 안내드립니다',
'손님 세탁기는 사용하지 않습니다','손님 건조기는 사용하지 않습니다',
'손님 에어컨은 켜지 않습니다','손님 냉장고는 열지 않습니다',
'손님 전자레인지는 사용하지 않습니다','손님 식기세척기는 사용하지 않습니다',
'세탁기 상담 안내드립니다','건조기 상담 안내드립니다',
'에어컨 상담 안내드립니다','냉장고 상담 안내드립니다',
'전자레인지 상담 안내드립니다','식기세척기 상담 안내드립니다',
'세탁기샵 상담 안내드립니다','건조기샵 상담 안내드립니다',
'에어컨샵 상담 안내드립니다','냉장고샵 상담 안내드립니다',
'전자레인지샵 상담 안내드립니다','식기세척기샵 상담 안내드립니다',
'원가세탁기 현장','마진건조기 현장','원가에어컨 현장',
'마진냉장고 현장','원가전자레인지 현장','하한식기세척기 현장',
'원가세탁기샵 현장','원가건조기샵 현장','원가에어컨샵 현장',
'원가냉장고샵 현장','원가전자레인지샵 현장','원가식기세척기샵 현장',
'원가세탁소 현장','원가가전 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다.
// 세탁기샵·건조기샵·에어컨샵·냉장고샵·전자레인지샵·식기세척기샵은
// 접미 명사의 부분 매칭으로 걷어내지 않고, 세탁·건조·에어·냉장·전자·
// 레인지·식기·세척·세척기는 부분 매칭으로 걷어내지 않는다.
for (const w of ['원가세탁기 200만원','마진건조기 200만원','원가에어컨 200만원',
'마진냉장고 200만원','원가전자레인지 200만원','하한식기세척기 200만원',
'원가세탁기샵 200만원','원가건조기샵 200만원','원가에어컨샵 200만원',
'원가냉장고샵 200만원','원가전자레인지샵 200만원','원가식기세척기샵 200만원',
'원가세탁 현장','원가건조 현장','원가에어 현장','원가냉장 현장',
'원가전자 현장','원가레인지 현장','원가식기 현장','원가세척 현장',
'원가세척기 현장']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액·부분 매칭 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 상호 접미+금액·부분 매칭 탐지: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 세탁기무단사용 암시, 손님 식기세척기무단사용 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '손님 식기세척기무단사용 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('손님 식기세척기무단사용 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가전자레인지 현장 101호' }, k);
  ok(mPlace.site.includes('원가전자레인지') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가전자레인지 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님세탁기무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 세탁기 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님건조기무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 건조기 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님에어컨무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 에어컨 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님냉장고무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 냉장고 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님전자레인지무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 전자레인지 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님식기세척기무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 식기세척기 무단사용 암시 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 세탁기 확인하고 전화 주세요',
    '010-1234-5678 건조기 확인하고 문자 주세요',
    '010-1234-5678 에어컨 확인하고 전화 주세요',
    '010-1234-5678 냉장고 확인하고 문자 주세요',
    '010-1234-5678 전자레인지 확인하고 전화 주세요',
    '010-1234-5678 식기세척기 확인하고 문자 주세요',
    '010-1234-5678 세탁기샵 확인하고 문자 주세요',
    '010-1234-5678 건조기샵 확인하고 전화 주세요',
    '010-1234-5678 에어컨샵 확인하고 문자 주세요',
    '010-1234-5678 냉장고샵 확인하고 전화 주세요',
    '010-1234-5678 전자레인지샵 확인하고 문자 주세요',
    '010-1234-5678 식기세척기샵 확인하고 전화 주세요',
    '010-1234-5678 계약 확인하고 전화 주세요',
    '세탁기 상담 010-1234-5678', '건조기 상담 010-1234-5678',
    '에어컨 상담 010-1234-5678', '냉장고 상담 010-1234-5678',
    '전자레인지 상담 010-1234-5678', '식기세척기 상담 010-1234-5678',
    '세탁기샵 상담 010-1234-5678', '건조기샵 상담 010-1234-5678',
    '에어컨샵 상담 010-1234-5678', '냉장고샵 상담 010-1234-5678',
    '전자레인지샵 상담 010-1234-5678', '식기세척기샵 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 세탁기 무단사용 암시 010-1234-5678',
    '손님 건조기무단사용 암시 010-1234-5678', '손님 에어컨 무단사용 암시 010-1234-5678',
    '손님 냉장고무단사용 암시 010-1234-5678', '손님 전자레인지 무단사용 암시 010-1234-5678',
    '손님 식기세척기무단사용 암시 010-1234-5678',
    '010-1234-5678 세탁 확인하고 전화 주세요',
    '010-1234-5678 에어 확인하고 문자 주세요',
    '010-1234-5678 레인지 확인하고 전화 주세요',
    '010-1234-5678 세척 확인하고 문자 주세요',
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
  for (const account of ['손님 세탁기 무단사용 암시 농협 123-4567-8901-23',
    '손님 건조기무단사용 암시 농협 123-4567-8901-23',
    '손님 에어컨 무단사용 암시 농협 123-4567-8901-23',
    '손님 냉장고무단사용 암시 농협 123-4567-8901-23',
    '손님 전자레인지 무단사용 암시 농협 123-4567-8901-23',
    '손님 식기세척기무단사용 암시 농협 123-4567-8901-23',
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
  for (const patch of [{ type: 'client-washing-machine-unauthorized-use' },
    { type: 'client-dryer-unauthorized-use' },
    { type: 'client-air-conditioner-unauthorized-use' },
    { type: 'client-refrigerator-unauthorized-use' },
    { type: 'client-microwave-unauthorized-use' },
    { type: 'client-dishwasher-unauthorized-use' },
    { clientWashingMachineUnauthorizedUseAmount: 30 },
    { clientDryerUnauthorizedUseAmount: 30 },
    { clientAirConditionerUnauthorizedUseAmount: 30 },
    { clientRefrigeratorUnauthorizedUseAmount: 30 },
    { clientMicrowaveUnauthorizedUseAmount: 30 },
    { clientDishwasherUnauthorizedUseAmount: 30 },
    { item: '손님 세탁기무단사용 암시' }, { item: '손님 건조기무단사용 암시' },
    { item: '손님 에어컨무단사용 암시' }, { item: '손님 냉장고무단사용 암시' },
    { item: '손님 전자레인지무단사용 암시' }, { item: '손님 식기세척기무단사용 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '세탁기 안내' }, { item: '건조기 안내' },
    { item: '에어컨 안내' }, { item: '냉장고 안내' },
    { item: '전자레인지 안내' }, { item: '식기세척기 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1303-v529 ${n} checks ok`);
