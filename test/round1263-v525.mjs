// 전수 74차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 손님 텐트·
// 캠핑용품 무단 사용 암시(텐트 펴고 자기·캠핑용품 꺼내 사용·텐트 빌려
// 나가기·캠핑의자 펴고 쉬기·캠핑테이블 펴고 밥 먹기), 손님 낚시용품
// 무단 사용 암시(낚싯대 들고 나가기·낚시용품 꺼내 사용·낚싯대 빌려
// 낚시·루어 꺼내 사용·낚시가방 열어 미끼 꺼내기), 손님 골프채 무단
// 사용 암시(골프채 휘둘러 보기·골프백 열어 채 꺼내기·골프채 빌려
// 나가기·퍼터 들어 연습·골프채로 빈 스윙 연습), 손님 스키·보드 무단
// 사용 암시(스키 타고 나가기·보드 꺼내 사용·스키부츠 신고 나가기·
// 스노보드 들어 타 보기·보드 바인딩 채우고 타 보기), 손님 카메라 무단
// 사용 암시(카메라 들어 찍기·카메라 켜고 촬영·카메라 빌려 나가기·렌즈
// 갈아 끼워 찍기·카메라 메모리 열어 사진 보기), 손님 드론 무단 사용
// 암시(드론 띄워 보기·드론 꺼내 조종·드론 빌려 날리기·드론 충전해
// 띄우기·드론 조종기 들어 날리기), 오탐 해소(텐트·캠핑용품·낚시용품·
// 골프채·스키·보드·카메라·드론 안내, 사용하지 않음·타지 않음·띄우지
// 않음 약속형, 원가텐트·원가캠핑용품·마진낚시용품·하한골프채·원가스키·
// 마진보드·하한카메라·원가드론 상호 — 금액이 붙은 내부말은 차단 유지,
// 원가스키장·원가보드카페·원가캠핑장·원가골프장은 접미 경계로 통과하되
// 금액 결합은 차단), 연락처 표기(텐트·캠핑용품·낚시용품·골프채·스키·
// 보드·카메라·드론 확인하고 끝 설명, 텐트/낚시용품/골프채/스키/카메라/
// 드론 상담 라벨, 계약 확인하고 기존 표기 부분 매칭 없음), 계좌 칸
// 조각(손님 텐트캠핑용품 무단사용 암시·손님 낚시용품무단사용 암시·손님
// 골프채 무단사용 암시·손님 스키보드무단사용 암시·손님 카메라무단사용
// 암시·손님 드론무단사용 암시 …), 감소 변동 client-tent-camping-
// unauthorized-use/client-fishing-gear-unauthorized-use/client-golf-
// club-unauthorized-use/client-snow-board-unauthorized-use/client-
// camera-unauthorized-use/client-drone-unauthorized-use 표기와 손님
// 텐트캠핑용품무단사용 암시·손님 골프채무단사용 암시·손님 스키보드
// 무단사용 암시·손님 드론무단사용 암시 이름, 칸 쪼개기 3곳 판정 일치.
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
for (const w of ['손님 텐트 몰래 펴고 잡니다',
'창고 손님 캠핑용품 꺼내 사용합니다',
'손님 텐트 빌려 들고 나갑니다',
'작업 중 손님 캠핑의자 펴고 쉽니다',
'손님 캠핑테이블 펴고 밥 먹습니다',
'손님 낚싯대 몰래 들고 나갑니다','창고 손님 낚시용품 꺼내 사용합니다',
'손님 낚싯대 빌려 낚시합니다',
'작업 중 손님 루어 꺼내 사용합니다',
'손님 낚시가방 열어 미끼 꺼냅니다',
'손님 골프채 몰래 휘둘러 봅니다','현관 손님 골프백 열어 채 꺼냅니다',
'손님 골프채 빌려 들고 나갑니다','작업 중 손님 퍼터 들어 연습합니다',
'손님 골프채로 빈 스윙 연습합니다',
'손님 스키 몰래 타고 나갑니다','창고 손님 보드 꺼내 사용합니다',
'손님 스키부츠 신고 나갑니다','작업 중 손님 스노보드 들어 타 봅니다',
'손님 보드 바인딩 채우고 타 봅니다',
'손님 카메라 몰래 들어 찍습니다','책상 위 손님 카메라 켜고 촬영합니다',
'손님 카메라 빌려 들고 나갑니다','작업 중 손님 렌즈 갈아 끼워 찍습니다',
'손님 카메라 메모리 열어 사진 봅니다',
'손님 드론 몰래 띄워 봅니다','창고 손님 드론 꺼내 조종합니다',
'손님 드론 빌려 날려 봅니다','작업 중 손님 드론 충전해 띄웁니다',
'손님 드론 조종기 들어 날립니다',
'손님텐트캠핑용품무단사용암시','손님낚시용품무단사용암시','손님골프채무단사용암시',
'손님스키보드무단사용암시','손님카메라무단사용암시','손님드론무단사용암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['텐트 안내드립니다','캠핑용품 안내드립니다',
'낚시용품 안내드립니다','골프채 안내드립니다','스키 안내드립니다',
'보드 안내드립니다','카메라 안내드립니다','드론 안내드립니다',
'손님 텐트는 사용하지 않습니다','손님 캠핑용품은 사용하지 않습니다',
'손님 낚시용품은 사용하지 않습니다','손님 골프채는 사용하지 않습니다',
'손님 스키는 타지 않습니다','손님 보드는 타지 않습니다',
'손님 카메라는 사용하지 않습니다','손님 드론은 띄우지 않습니다',
'텐트 상담 안내드립니다','낚시용품 상담 안내드립니다',
'골프채 상담 안내드립니다','스키 상담 안내드립니다',
'카메라 상담 안내드립니다','드론 상담 안내드립니다',
'원가텐트 현장','원가캠핑용품 현장','마진낚시용품 현장',
'하한골프채 현장','원가스키 현장','마진보드 현장',
'하한카메라 현장','원가드론 현장',
'원가스키장 현장','원가보드카페 현장','원가캠핑장 현장','원가골프장 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다.
// 스키장·보드카페·캠핑장·골프장은 접미 명사의 부분 매칭으로 걷어내지 않는다.
for (const w of ['원가텐트 200만원','원가캠핑용품 200만원','마진낚시용품 200만원',
'하한골프채 200만원','원가스키 200만원','마진보드 200만원',
'하한카메라 200만원','원가드론 200만원',
'원가스키장 200만원','원가보드카페 200만원','원가캠핑장 200만원','원가골프장 200만원']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액 차단: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 텐트캠핑용품무단사용 암시, 손님 드론무단사용 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '손님 드론무단사용 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('손님 드론무단사용 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가카메라 현장 101호' }, k);
  ok(mPlace.site.includes('원가카메라') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가카메라 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님텐트캠핑용품무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 텐트캠핑용품 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님낚시용품무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 낚시용품 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님골프채무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 골프채 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님스키보드무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 스키보드 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님카메라무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 카메라 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님드론무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 드론 무단사용 암시 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 텐트 확인하고 전화 주세요',
    '010-1234-5678 캠핑용품 확인하고 문자 주세요',
    '010-1234-5678 낚시용품 확인하고 전화 주세요',
    '010-1234-5678 골프채 확인하고 문자 주세요',
    '010-1234-5678 스키 확인하고 전화 주세요',
    '010-1234-5678 보드 확인하고 문자 주세요',
    '010-1234-5678 카메라 확인하고 전화 주세요',
    '010-1234-5678 드론 확인하고 문자 주세요',
    '010-1234-5678 계약 확인하고 전화 주세요',
    '텐트 상담 010-1234-5678', '캠핑용품 상담 010-1234-5678',
    '낚시용품 상담 010-1234-5678', '골프채 상담 010-1234-5678',
    '스키 상담 010-1234-5678', '보드 상담 010-1234-5678',
    '카메라 상담 010-1234-5678', '드론 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 텐트캠핑용품 무단사용 암시 010-1234-5678',
    '손님 낚시용품무단사용 암시 010-1234-5678', '손님 골프채 무단사용 암시 010-1234-5678',
    '손님 스키보드무단사용 암시 010-1234-5678', '손님 카메라무단사용 암시 010-1234-5678',
    '손님 드론무단사용 암시 010-1234-5678',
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
  for (const account of ['손님 텐트캠핑용품 무단사용 암시 농협 123-4567-8901-23',
    '손님 낚시용품무단사용 암시 농협 123-4567-8901-23',
    '손님 골프채 무단사용 암시 농협 123-4567-8901-23',
    '손님 스키보드무단사용 암시 농협 123-4567-8901-23',
    '손님 카메라무단사용 암시 농협 123-4567-8901-23',
    '손님 드론무단사용 암시 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 client-tent-camping-unauthorized-use·손님 텐트캠핑용품무단사용 암시 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'client-tent-camping-unauthorized-use' },
    { type: 'client-fishing-gear-unauthorized-use' },
    { type: 'client-golf-club-unauthorized-use' },
    { type: 'client-snow-board-unauthorized-use' },
    { type: 'client-camera-unauthorized-use' },
    { type: 'client-drone-unauthorized-use' },
    { clientTentCampingUnauthorizedUseAmount: 30 },
    { clientCameraUnauthorizedUseAmount: 30 },
    { item: '손님 텐트캠핑용품무단사용 암시' }, { item: '손님 골프채무단사용 암시' },
    { item: '손님 스키보드 무단사용 암시' }, { item: '손님 드론무단사용 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '텐트 안내' }, { item: '낚시용품 안내' },
    { item: '골프채 안내' }, { item: '스키 안내' },
    { item: '카메라 안내' }, { item: '드론 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1263-v525 ${n} checks ok`);
