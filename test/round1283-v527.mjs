// 전수 76차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 손님 오토바이
// 무단 사용 암시(오토바이 타고 나가기·시동 걸어 타기·빌려 타기·헬멧
// 쓰고 타기·열쇠 꽂아 시동 걸기), 손님 보트 무단 사용 암시(보트 띄워
// 타기·시동 걸어 나가기·빌려 타기·노 저어 나가기·연료 넣어 운항하기),
// 손님 서핑보드 무단 사용 암시(서핑보드 들고 나가기·꺼내 타기·빌려
// 나가기·왁스 발라 타기·바다에 띄워 타기), 손님 패러글라이딩 장비 무단
// 사용 암시(장비 꺼내 쓰기·캐노피 펼쳐 보기·빌려 나가기·하네스 차고
// 뛰기·메고 산 오르기), 손님 다이빙 장비 무단 사용 암시(장비 꺼내 쓰기·
// 슈트 입어 보기·빌려 나가기·마스크 쓰고 잠수하기·산소통 메고
// 들어가기), 손님 클라이밍 장비 무단 사용 암시(장비 꺼내 쓰기·신발 신어
// 보기·빌려 나가기·로프 매고 오르기·하네스 차고 벽 타기),
// 오탐 해소(오토바이·보트·서핑보드·패러글라이딩·다이빙·클라이밍 안내,
// 타지 않음·사용하지 않음 약속형, 원가오토바이·원가보트·마진서핑보드·
// 하한패러글라이딩장비·원가다이빙장비·마진클라이밍장비 상호 — 금액이
// 붙은 내부말은 차단 유지, 원가오토바이샵·원가보트하우스·원가모터보트·
// 원가서핑보드샵·원가패러글라이딩체험장·원가다이빙샵·원가스쿠버다이빙·
// 원가클라이밍센터는 접미 경계로 통과하되 금액 결합은 차단, 서핑보드는
// 기존 보드 접미로 부분 매칭하지 않고 원가서핑·원가글라이딩·원가모터·
// 원가스쿠버는 부분 매칭으로 걷어내지 않아 차단), 연락처 표기(오토바이·
// 보트·서핑보드·패러글라이딩장비·다이빙장비·클라이밍장비·오토바이샵·
// 보트하우스·모터보트·서핑보드샵·패러글라이딩체험장·다이빙샵·
// 스쿠버다이빙·클라이밍센터 확인하고 끝 설명, 오토바이/보트/서핑보드/
// 패러글라이딩/다이빙/클라이밍 상담 라벨, 계약 확인하고 기존 표기 부분
// 매칭 없음, 서핑 확인하고는 부분 매칭으로 걷어내지 않음), 계좌 칸
// 조각(손님 오토바이 무단사용 암시·손님 보트무단사용 암시·손님 서핑보드
// 무단사용 암시·손님 패러글라이딩장비무단사용 암시·손님 다이빙장비
// 무단사용 암시·손님 클라이밍장비무단사용 암시 …), 감소 변동
// client-motorcycle-unauthorized-use/client-boat-unauthorized-use/
// client-surfboard-unauthorized-use/client-paragliding-gear-
// unauthorized-use/client-diving-gear-unauthorized-use/client-climbing-
// gear-unauthorized-use 표기와 손님 오토바이무단사용 암시·손님
// 서핑보드무단사용 암시·손님 다이빙장비무단사용 암시·손님
// 클라이밍장비무단사용 암시 이름, 칸 쪼개기 3곳 판정 일치.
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
for (const w of ['손님 오토바이 몰래 타고 나갑니다',
'주차장 손님 오토바이 시동 걸어 탑니다',
'손님 오토바이 빌려 타고 나갑니다',
'작업 중 손님 오토바이 헬멧 쓰고 탑니다',
'손님 오토바이 열쇠 꽂아 시동 겁니다',
'손님 보트 몰래 띄워 탑니다','선착장 손님 보트 시동 걸어 나갑니다',
'손님 보트 빌려 타고 나갑니다',
'작업 중 손님 보트 노 저어 나갑니다',
'손님 보트 연료 넣어 운항합니다',
'손님 서핑보드 몰래 들고 나갑니다','창고 손님 서핑보드 꺼내 탑니다',
'손님 서핑보드 빌려 들고 나갑니다','작업 중 손님 서핑보드 왁스 발라 탑니다',
'손님 서핑보드 바다에 띄워 탑니다',
'손님 패러글라이딩 장비 몰래 꺼내 씁니다','창고 손님 패러글라이딩 캐노피 펼쳐 봅니다',
'손님 패러글라이딩 장비 빌려 들고 나갑니다','작업 중 손님 패러글라이딩 하네스 차고 뜁니다',
'손님 패러글라이딩 장비 메고 산에 오릅니다',
'손님 다이빙 장비 몰래 꺼내 씁니다','창고 손님 다이빙 슈트 입어 봅니다',
'손님 다이빙 장비 빌려 들고 나갑니다','작업 중 손님 다이빙 마스크 쓰고 잠수합니다',
'손님 다이빙 장비 산소통 메고 들어갑니다',
'손님 클라이밍 장비 몰래 꺼내 씁니다','창고 손님 클라이밍 신발 신어 봅니다',
'손님 클라이밍 장비 빌려 들고 나갑니다','작업 중 손님 클라이밍 로프 매고 오릅니다',
'손님 클라이밍 장비 하네스 차고 벽 탑니다',
'손님오토바이무단사용암시','손님보트무단사용암시','손님서핑보드무단사용암시',
'손님패러글라이딩장비무단사용암시','손님다이빙장비무단사용암시','손님클라이밍장비무단사용암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['오토바이 안내드립니다','보트 안내드립니다',
'서핑보드 안내드립니다','패러글라이딩 장비 안내드립니다','패러글라이딩 안내드립니다',
'다이빙 장비 안내드립니다','다이빙 안내드립니다','클라이밍 장비 안내드립니다',
'클라이밍 안내드립니다',
'손님 오토바이는 타지 않습니다','손님 보트는 타지 않습니다',
'손님 서핑보드는 사용하지 않습니다','손님 패러글라이딩 장비는 사용하지 않습니다',
'손님 패러글라이딩은 하지 않습니다','손님 다이빙 장비는 사용하지 않습니다',
'손님 다이빙은 하지 않습니다','손님 클라이밍 장비는 사용하지 않습니다',
'손님 클라이밍은 하지 않습니다',
'오토바이 상담 안내드립니다','보트 상담 안내드립니다',
'서핑보드 상담 안내드립니다','패러글라이딩장비 상담 안내드립니다',
'패러글라이딩 상담 안내드립니다','다이빙장비 상담 안내드립니다',
'다이빙 상담 안내드립니다','클라이밍장비 상담 안내드립니다',
'클라이밍 상담 안내드립니다',
'오토바이샵 상담 안내드립니다','보트하우스 상담 안내드립니다',
'모터보트 상담 안내드립니다','서핑보드샵 상담 안내드립니다',
'패러글라이딩체험장 상담 안내드립니다','다이빙샵 상담 안내드립니다',
'스쿠버다이빙 상담 안내드립니다','클라이밍센터 상담 안내드립니다',
'원가오토바이 현장','원가보트 현장','마진서핑보드 현장',
'하한패러글라이딩장비 현장','원가패러글라이딩 현장','마진다이빙장비 현장',
'하한다이빙 현장','원가클라이밍장비 현장','마진클라이밍 현장',
'원가오토바이샵 현장','원가보트하우스 현장','원가모터보트 현장',
'원가서핑보드샵 현장','원가패러글라이딩체험장 현장','원가다이빙샵 현장',
'원가스쿠버다이빙 현장','원가클라이밍센터 현장','원가보드 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다.
// 오토바이샵·보트하우스·모터보트·서핑보드샵·패러글라이딩체험장·
// 다이빙샵·스쿠버다이빙·클라이밍센터는 접미 명사의 부분 매칭으로
// 걷어내지 않고, 서핑보드는 기존 보드 접미로, 서핑·글라이딩·모터·
// 스쿠버는 부분 매칭으로 걷어내지 않는다.
for (const w of ['원가오토바이 200만원','원가보트 200만원','마진서핑보드 200만원',
'하한패러글라이딩장비 200만원','원가패러글라이딩 200만원','마진다이빙장비 200만원',
'하한다이빙 200만원','원가클라이밍장비 200만원','마진클라이밍 200만원',
'원가오토바이샵 200만원','원가보트하우스 200만원','원가모터보트 200만원',
'원가서핑보드샵 200만원','원가패러글라이딩체험장 200만원','원가다이빙샵 200만원',
'원가스쿠버다이빙 200만원','원가클라이밍센터 200만원',
'원가서핑 현장','원가글라이딩 현장','원가모터 현장','원가스쿠버 현장']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액·부분 매칭 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 상호 접미+금액·부분 매칭 탐지: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 오토바이무단사용 암시, 손님 클라이밍장비무단사용 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '손님 클라이밍장비무단사용 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('손님 클라이밍장비무단사용 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가서핑보드 현장 101호' }, k);
  ok(mPlace.site.includes('원가서핑보드') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가서핑보드 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님오토바이무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 오토바이 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님보트무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 보트 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님서핑보드무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 서핑보드 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님패러글라이딩장비무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 패러글라이딩장비 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님다이빙장비무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 다이빙장비 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님클라이밍장비무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 클라이밍장비 무단사용 암시 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 오토바이 확인하고 전화 주세요',
    '010-1234-5678 보트 확인하고 문자 주세요',
    '010-1234-5678 서핑보드 확인하고 전화 주세요',
    '010-1234-5678 패러글라이딩장비 확인하고 문자 주세요',
    '010-1234-5678 패러글라이딩 확인하고 전화 주세요',
    '010-1234-5678 다이빙장비 확인하고 문자 주세요',
    '010-1234-5678 다이빙 확인하고 전화 주세요',
    '010-1234-5678 클라이밍장비 확인하고 문자 주세요',
    '010-1234-5678 클라이밍 확인하고 전화 주세요',
    '010-1234-5678 오토바이샵 확인하고 문자 주세요',
    '010-1234-5678 보트하우스 확인하고 전화 주세요',
    '010-1234-5678 모터보트 확인하고 문자 주세요',
    '010-1234-5678 서핑보드샵 확인하고 전화 주세요',
    '010-1234-5678 패러글라이딩체험장 확인하고 문자 주세요',
    '010-1234-5678 다이빙샵 확인하고 전화 주세요',
    '010-1234-5678 스쿠버다이빙 확인하고 문자 주세요',
    '010-1234-5678 클라이밍센터 확인하고 전화 주세요',
    '010-1234-5678 계약 확인하고 전화 주세요',
    '오토바이 상담 010-1234-5678', '보트 상담 010-1234-5678',
    '서핑보드 상담 010-1234-5678', '패러글라이딩장비 상담 010-1234-5678',
    '패러글라이딩 상담 010-1234-5678', '다이빙장비 상담 010-1234-5678',
    '다이빙 상담 010-1234-5678', '클라이밍장비 상담 010-1234-5678',
    '클라이밍 상담 010-1234-5678',
    '오토바이샵 상담 010-1234-5678', '보트하우스 상담 010-1234-5678',
    '모터보트 상담 010-1234-5678', '서핑보드샵 상담 010-1234-5678',
    '패러글라이딩체험장 상담 010-1234-5678', '다이빙샵 상담 010-1234-5678',
    '스쿠버다이빙 상담 010-1234-5678', '클라이밍센터 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 오토바이 무단사용 암시 010-1234-5678',
    '손님 보트무단사용 암시 010-1234-5678', '손님 서핑보드 무단사용 암시 010-1234-5678',
    '손님 패러글라이딩장비무단사용 암시 010-1234-5678', '손님 다이빙장비무단사용 암시 010-1234-5678',
    '손님 클라이밍장비무단사용 암시 010-1234-5678',
    '010-1234-5678 서핑 확인하고 전화 주세요',
    '010-1234-5678 모터 확인하고 문자 주세요',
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
  for (const account of ['손님 오토바이 무단사용 암시 농협 123-4567-8901-23',
    '손님 보트무단사용 암시 농협 123-4567-8901-23',
    '손님 서핑보드 무단사용 암시 농협 123-4567-8901-23',
    '손님 패러글라이딩장비무단사용 암시 농협 123-4567-8901-23',
    '손님 다이빙장비무단사용 암시 농협 123-4567-8901-23',
    '손님 클라이밍장비무단사용 암시 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 client-motorcycle-unauthorized-use·손님 오토바이무단사용 암시 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'client-motorcycle-unauthorized-use' },
    { type: 'client-boat-unauthorized-use' },
    { type: 'client-surfboard-unauthorized-use' },
    { type: 'client-paragliding-gear-unauthorized-use' },
    { type: 'client-diving-gear-unauthorized-use' },
    { type: 'client-climbing-gear-unauthorized-use' },
    { clientMotorcycleUnauthorizedUseAmount: 30 },
    { clientBoatUnauthorizedUseAmount: 30 },
    { clientSurfboardUnauthorizedUseAmount: 30 },
    { clientParaglidingGearUnauthorizedUseAmount: 30 },
    { clientDivingGearUnauthorizedUseAmount: 30 },
    { clientClimbingGearUnauthorizedUseAmount: 30 },
    { item: '손님 오토바이무단사용 암시' }, { item: '손님 서핑보드무단사용 암시' },
    { item: '손님 다이빙장비무단사용 암시' }, { item: '손님 클라이밍장비무단사용 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '오토바이 안내' }, { item: '보트 안내' },
    { item: '서핑보드 안내' }, { item: '패러글라이딩 장비 안내' },
    { item: '다이빙 장비 안내' }, { item: '클라이밍 장비 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1283-v527 ${n} checks ok`);
