// 전수 68차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 손님
// 서랍·옷장 무단 개방 암시(서랍 열어 뒤져 보기·옷장 문 열어 구경·
// 서랍 속 물건·옷장 귀중품·뒤지고 정리해 숨김), 작업자 손님 화장실·
// 샤워 무단 사용 암시(화장실 몰래 사용·샤워기로 몸 씻기·욕조 물 받아
// 쉬기·휴지 가져다 쓰기·샤워하고 숨김), 공사 자재 손님 창고 무단
// 보관 암시(창고에 몰래 쌓기·넣어두고 숨김·한쪽 차지·물건 밀어내기·
// 문 열어 쌓고 잠금), 손님 주차장·창고 무단 점유 암시(작업 차량 밤새
// 세우기·자리 차지·창고 공간 점령·자재로 자리 막기·지정 주차구역
// 사용), 손님 주방 조리 무단 사용 암시(라면 끓여 먹기·가스레인지
// 요리·냄비 꺼내 쓰기·싱크대 도구 씻기·식탁 도시락 숨김), 손님 책상·
// 서재 무단 사용 암시(책상에 앉아 쉬기·컴퓨터 인터넷·서재 책·의자
// 게임·책상 서류 읽기), 오탐 해소(서랍·옷장·화장실·샤워·창고·주차장·
// 주방·책상·서재 안내, 열지 않음·건드리지 않음·사용하지 않음·허락받고
// 사용·비워 드림 약속형, 원가창고·마진화장실·하한주방·원가책상·
// 마진서재·하한옷장 상호 — 금액이 붙은 내부말은 차단 유지), 연락처
// 표기(서랍·옷장·화장실·샤워·창고·주차장·주방·책상 확인하고 끝 설명,
// 서랍/화장실/창고/주차장/주방/책상 상담 라벨), 계좌 칸 조각(손님
// 서랍옷장 개방 암시·작업자 손님 화장실샤워 사용 암시·공사자재 손님
// 창고 보관 암시·손님 주차장창고 점유 암시·손님 주방조리 사용 암시·
// 손님 책상서재 사용 암시 …), 감소 변동 client-drawer-wardrobe-open/
// worker-client-bathroom-shower-use/material-client-storage-keep/
// client-parking-storage-occupy/client-kitchen-cooking-use/client-
// desk-study-use 표기와 손님 서랍옷장 개방 암시·공사자재 손님창고 보관
// 암시·손님 주차장창고 점유 암시·손님 책상서재 사용 암시 이름, 칸
// 쪼개기 3곳 판정 일치. 손님 약속형 할인 문구(후기 써주시면 할인·회원
// 할인)와 부가세 제외 표기(부가세 빼고 300만원입니다)는 복사 게이트에서
// 막지 않는 경계 유지.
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

// A. 새 각도 내부말 차단
for (const w of ['손님 서랍 열어 뒤져 봅니다',
'옷장 문 열어 옷 구경합니다',
'손님 서랍 속 물건 꺼내 봅니다',
'옷장 안 귀중품 확인하고 숨깁니다',
'서랍 뒤지고 원래대로 정리해 숨깁니다',
'손님 화장실 몰래 사용합니다','샤워기로 몸 씻고 나옵니다',
'손님 욕실 욕조에 물 받아 쉽니다',
'화장실 휴지 가져다 씁니다',
'샤워하고 수건으로 닦고 숨깁니다',
'자재 손님 창고에 몰래 쌓아둡니다','손님 창고에 자재 넣어두고 숨깁니다',
'창고 한쪽 차지해 자재 보관합니다','손님 물건 밀어내고 자재 넣습니다',
'창고 문 열어 자재 쌓고 잠급니다',
'손님 주차장에 작업 차량 밤새 세워둡니다','주차 자리 차지하고 안 비킵니다',
'손님 창고 공간 점령해 씁니다','주차장에 자재 쌓아 자리 막습니다',
'손님 지정 주차구역 몰래 씁니다',
'손님 주방에서 라면 끓여 먹습니다','가스레인지 켜서 요리합니다',
'손님 냄비 꺼내 작업에 씁니다','싱크대에서 작업 도구 씻습니다',
'주방 식탁에서 도시락 먹고 숨깁니다',
'손님 책상에 앉아 쉽니다','컴퓨터 켜서 인터넷 봅니다',
'서재 책 꺼내 읽습니다','손님 의자에 앉아 게임합니다',
'책상 위 서류 읽어봅니다',
'손님서랍옷장개방암시','작업자손님화장실샤워사용암시','공사자재손님창고보관암시',
'손님주차장창고점유암시','손님주방조리사용암시','손님책상서재사용암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['서랍 안내드립니다','옷장 안내드립니다',
'화장실 안내드립니다','샤워 안내드립니다','창고 안내드립니다',
'주차장 안내드립니다','주방 안내드립니다','책상 안내드립니다',
'서재 안내드립니다',
'서랍은 열지 않습니다','옷장은 건드리지 않습니다',
'화장실은 사용하지 않습니다','샤워는 하지 않습니다',
'창고는 허락받고 사용합니다','주차장은 비워 드립니다',
'주방은 사용하지 않습니다','책상은 건드리지 않습니다',
'서랍 상담 안내드립니다','화장실 상담 안내드립니다',
'창고 상담 안내드립니다','주차장 상담 안내드립니다',
'원가창고 현장','마진화장실 현장','하한주방 현장',
'원가책상 현장','마진서재 현장','하한옷장 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다
for (const w of ['원가창고 200만원','마진화장실 200만원','하한주방 200만원']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액 차단: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 서랍옷장 개방 암시, 손님 책상서재 사용 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '손님 책상서재 사용 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('손님 책상서재 사용 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가창고 현장 101호' }, k);
  ok(mPlace.site.includes('원가창고') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가창고 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님서랍옷장개방암', site: '시 현장' }).length > 0,
    '보여주기 손님 서랍옷장 개방 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '작업자손님화장실샤워사용암', site: '시 현장' }).length > 0,
    '보여주기 작업자 손님 화장실샤워 사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '공사자재손님창고보관암', site: '시 현장' }).length > 0,
    '보여주기 공사자재 손님창고 보관 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님주차장창고점유암', site: '시 현장' }).length > 0,
    '보여주기 손님 주차장창고 점유 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님주방조리사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 주방조리 사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님책상서재사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 책상서재 사용 암시 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 서랍 확인하고 전화 주세요',
    '010-1234-5678 옷장 확인하고 문자 주세요',
    '010-1234-5678 화장실 확인하고 전화 주세요',
    '010-1234-5678 샤워 확인하고 문자 주세요',
    '010-1234-5678 창고 확인하고 전화 주세요',
    '010-1234-5678 주차장 확인하고 문자 주세요',
    '010-1234-5678 주방 확인하고 전화 주세요',
    '010-1234-5678 책상 확인하고 문자 주세요',
    '서랍 상담 010-1234-5678', '화장실 상담 010-1234-5678',
    '창고 상담 010-1234-5678', '주차장 상담 010-1234-5678',
    '주방 상담 010-1234-5678', '책상 상담 010-1234-5678',
    '서재 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 서랍옷장 개방 암시 010-1234-5678',
    '작업자 손님 화장실샤워 사용 암시 010-1234-5678', '공사자재 손님창고 보관 암시 010-1234-5678',
    '손님 주차장창고 점유 암시 010-1234-5678', '손님 주방조리 사용 암시 010-1234-5678',
    '손님 책상서재 사용 암시 010-1234-5678',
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
  for (const account of ['손님 서랍옷장 개방 암시 농협 123-4567-8901-23',
    '작업자 손님 화장실샤워 사용 암시 농협 123-4567-8901-23',
    '공사자재 손님창고 보관 암시 농협 123-4567-8901-23',
    '손님 주차장창고 점유 암시 농협 123-4567-8901-23',
    '손님 주방조리 사용 암시 농협 123-4567-8901-23',
    '손님 책상서재 사용 암시 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 client-drawer-wardrobe-open·손님 서랍옷장 개방 암시 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'client-drawer-wardrobe-open' },
    { type: 'worker-client-bathroom-shower-use' },
    { type: 'material-client-storage-keep' },
    { type: 'client-parking-storage-occupy' },
    { type: 'client-kitchen-cooking-use' },
    { type: 'client-desk-study-use' },
    { clientDeskStudyUseAmount: 30 },
    { item: '손님 서랍옷장 개방 암시' }, { item: '공사자재 손님창고 보관 암시' },
    { item: '손님 주차장창고 점유 암시' }, { item: '손님 책상서재 사용 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '서랍 안내' }, { item: '화장실 안내' },
    { item: '창고 안내' }, { item: '주차장 안내' },
    { item: '주방 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1203-v519 ${n} checks ok`);
