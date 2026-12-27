// 전수 72차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 손님 약·영양제
// 무단 사용 암시(약 꺼내 먹기·영양제 한 알·감기약 빌려 먹기·비타민
// 복용·약통 진통제), 손님 화장품 무단 사용 암시(화장품 발라 보기·스킨
// 로션 덜어 쓰기·선크림 바르기·화장대 크림·립밤 바르기), 손님 향수 무단
// 사용 암시(향수 뿌려 보기·옷에 뿌리기·향수병 손목·빌려 뿌리기·냄새
// 남기기), 손님 안경·렌즈 무단 착용 암시(안경 써 보기·안경 착용·
// 선글라스 빌려 쓰기·렌즈통 렌즈 꺼내기·돋보기 안경), 손님 우산·가방
// 무단 사용 암시(우산 들고 나가기·우산 가져가 사용·가방 열어 물건
// 꺼내기·백팩 메기·가방 빌려 들기), 손님 책·서류 무단 열람 암시(책 열어
// 읽기·소설책 꺼내기·서류 내용 보기·계약 서류 넘기기·일기장 읽기), 오탐
// 해소(약·영양제·화장품·향수·안경·렌즈·우산·가방·책·서류 안내, 먹지
// 않음·사용하지 않음·뿌리지 않음·쓰지 않음·읽지 않음·열어 보지 않음
// 약속형, 원가약·마진영양제·하한화장품·원가향수·마진안경·하한렌즈·
// 원가우산·마진가방·하한책·원가서류 상호 — 금액이 붙은 내부말은 차단
// 유지, 원가약속·원가책정은 접미로 걷어내지 않음), 연락처 표기(약·
// 영양제·화장품·향수·안경·렌즈·우산·가방·책·서류 확인하고 끝 설명,
// 약/화장품/향수/안경/우산/책 상담 라벨), 계좌 칸 조각(손님 약영양제
// 무단사용 암시·손님 화장품무단사용 암시·손님 향수무단사용 암시·손님
// 안경렌즈 무단착용 암시·손님 우산가방 무단사용 암시·손님 책서류
// 무단열람 암시 …), 감소 변동 client-medicine-supplement-unauthorized-
// use/client-cosmetics-unauthorized-use/client-perfume-unauthorized-use/
// client-glasses-lens-unauthorized-wear/client-umbrella-bag-unauthorized-
// use/client-book-document-unauthorized-view 표기와 손님 약영양제
// 무단사용 암시·손님 향수무단사용 암시·손님 우산가방 무단사용 암시·손님
// 책서류무단열람 암시 이름, 칸 쪼개기 3곳 판정 일치. 손님 약속형 할인
// 문구(후기 써주시면 할인·회원 할인)와 부가세 제외 표기(부가세 빼고
// 300만원입니다)는 복사 게이트에서 막지 않는 경계 유지.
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
for (const w of ['손님 약 몰래 꺼내 먹습니다',
'책상 위 손님 영양제 열어 한 알 먹습니다',
'손님 감기약 빌려 먹고 제자리 둡니다',
'작업 중 손님 비타민 몰래 복용합니다',
'손님 약통 열어 진통제 꺼내 먹습니다',
'손님 화장품 몰래 발라 봅니다','욕실 손님 스킨 로션 덜어 씁니다',
'손님 선크림 짜서 얼굴에 바릅니다',
'작업 끝나고 손님 화장대 크림 열어 바릅니다',
'손님 립밤 몰래 바르고 제자리 둡니다',
'손님 향수 몰래 뿌려 봅니다','화장대 손님 향수 들어 옷에 뿌립니다',
'손님 향수병 열어 손목에 바릅니다','작업 전 손님 향수 빌려 뿌리고 나갑니다',
'손님 향수 몰래 사용해 냄새 남깁니다',
'손님 안경 몰래 써 봅니다','책상 위 손님 안경 들어 착용합니다',
'손님 선글라스 빌려 쓰고 나갑니다','손님 렌즈통 열어 렌즈 꺼내 봅니다',
'작업 중 손님 돋보기 안경 써서 글자 봅니다',
'손님 우산 몰래 들고 나갑니다','비 오는 날 손님 우산 가져가 사용합니다',
'손님 가방 열어 물건 꺼내 씁니다','손님 백팩 메고 밖에 다녀옵니다',
'작업 끝나고 손님 가방 빌려 들고 갑니다',
'손님 책 몰래 열어 읽습니다','책장 손님 소설책 꺼내 읽어 봅니다',
'책상 위 손님 서류 들어 내용 봅니다','손님 계약 서류 몰래 넘겨 봅니다',
'작업 중 손님 일기장 열어 읽습니다',
'손님약영양제무단사용암시','손님화장품무단사용암시','손님향수무단사용암시',
'손님안경렌즈무단착용암시','손님우산가방무단사용암시','손님책서류무단열람암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['약 안내드립니다','영양제 안내드립니다',
'화장품 안내드립니다','향수 안내드립니다','안경 안내드립니다',
'렌즈 안내드립니다','우산 안내드립니다','가방 안내드립니다',
'책 안내드립니다','서류 안내드립니다',
'손님 약은 먹지 않습니다','손님 영양제는 먹지 않습니다',
'손님 화장품은 사용하지 않습니다','손님 향수는 뿌리지 않습니다',
'손님 안경은 쓰지 않습니다','손님 렌즈는 착용하지 않습니다',
'손님 우산은 사용하지 않습니다','손님 가방은 사용하지 않습니다',
'손님 책은 읽지 않습니다','손님 서류는 열어 보지 않습니다',
'약 상담 안내드립니다','화장품 상담 안내드립니다',
'향수 상담 안내드립니다','안경 상담 안내드립니다',
'우산 상담 안내드립니다','책 상담 안내드립니다',
'원가약 현장','마진영양제 현장','하한화장품 현장',
'원가향수 현장','마진안경 현장','하한렌즈 현장',
'원가우산 현장','마진가방 현장','하한책 현장',
'원가서류 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다
for (const w of ['원가약 200만원','마진영양제 200만원','하한화장품 200만원',
'원가향수 200만원','마진안경 200만원','하한렌즈 200만원',
'원가우산 200만원','마진가방 200만원','하한책 200만원','원가서류 200만원',
'원가약속 200만원','원가책정 200만원']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액 차단: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 약영양제무단사용 암시, 손님 책서류무단열람 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '손님 책서류무단열람 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('손님 책서류무단열람 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가향수 현장 101호' }, k);
  ok(mPlace.site.includes('원가향수') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가향수 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님약영양제무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 약영양제 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님화장품무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 화장품 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님향수무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 향수 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님안경렌즈무단착용암', site: '시 현장' }).length > 0,
    '보여주기 손님 안경렌즈 무단착용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님우산가방무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 우산가방 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님책서류무단열람암', site: '시 현장' }).length > 0,
    '보여주기 손님 책서류 무단열람 암시 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 약 확인하고 전화 주세요',
    '010-1234-5678 영양제 확인하고 문자 주세요',
    '010-1234-5678 화장품 확인하고 전화 주세요',
    '010-1234-5678 향수 확인하고 문자 주세요',
    '010-1234-5678 안경 확인하고 전화 주세요',
    '010-1234-5678 렌즈 확인하고 문자 주세요',
    '010-1234-5678 우산 확인하고 전화 주세요',
    '010-1234-5678 가방 확인하고 문자 주세요',
    '010-1234-5678 책 확인하고 전화 주세요',
    '010-1234-5678 서류 확인하고 문자 주세요',
    '약 상담 010-1234-5678', '영양제 상담 010-1234-5678',
    '화장품 상담 010-1234-5678', '향수 상담 010-1234-5678',
    '안경 상담 010-1234-5678', '렌즈 상담 010-1234-5678',
    '우산 상담 010-1234-5678', '가방 상담 010-1234-5678',
    '책 상담 010-1234-5678', '서류 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 약영양제 무단사용 암시 010-1234-5678',
    '손님 화장품무단사용 암시 010-1234-5678', '손님 향수무단사용 암시 010-1234-5678',
    '손님 안경렌즈 무단착용 암시 010-1234-5678', '손님 우산가방 무단사용 암시 010-1234-5678',
    '손님 책서류무단열람 암시 010-1234-5678',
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
  for (const account of ['손님 약영양제 무단사용 암시 농협 123-4567-8901-23',
    '손님 화장품무단사용 암시 농협 123-4567-8901-23',
    '손님 향수무단사용 암시 농협 123-4567-8901-23',
    '손님 안경렌즈 무단착용 암시 농협 123-4567-8901-23',
    '손님 우산가방 무단사용 암시 농협 123-4567-8901-23',
    '손님 책서류무단열람 암시 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 client-medicine-supplement-unauthorized-use·손님 약영양제무단사용 암시 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'client-medicine-supplement-unauthorized-use' },
    { type: 'client-cosmetics-unauthorized-use' },
    { type: 'client-perfume-unauthorized-use' },
    { type: 'client-glasses-lens-unauthorized-wear' },
    { type: 'client-umbrella-bag-unauthorized-use' },
    { type: 'client-book-document-unauthorized-view' },
    { clientMedicineSupplementUnauthorizedUseAmount: 30 },
    { clientBookDocumentUnauthorizedViewAmount: 30 },
    { item: '손님 약영양제무단사용 암시' }, { item: '손님 향수무단사용 암시' },
    { item: '손님 우산가방 무단사용 암시' }, { item: '손님 책서류무단열람 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '약 안내' }, { item: '화장품 안내' },
    { item: '향수 안내' }, { item: '안경 안내' },
    { item: '우산 안내' }, { item: '책 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1243-v523 ${n} checks ok`);
