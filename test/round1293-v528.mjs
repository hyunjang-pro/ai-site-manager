// 전수 77차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 손님 스케이트보드
// 무단 사용 암시(타고 나가기·꺼내 타기·빌려 타기·발로 밀어 타기·바퀴
// 굴려 타기), 손님 롤러블레이드 무단 사용 암시(신고 나가기·꺼내 신기·
// 빌려 신기·신고 굴러 나가기·끈 조여 신기), 손님 전동휠 무단 사용 암시
// (타고 나가기·꺼내 타기·빌려 타기·전원 켜고 타기·충전해 타기), 손님
// 패들보드 무단 사용 암시(들고 나가기·꺼내 타기·빌려 나가기·노 저어
// 타기·바다에 띄워 타기), 손님 카약 무단 사용 암시(띄워 타기·꺼내
// 타기·빌려 타기·노 저어 나가기·강에 띄워 타기), 손님 윈드서핑 장비
// 무단 사용 암시(장비 꺼내 쓰기·돛 펼쳐 보기·빌려 나가기·돛 잡고
// 타기·장비 메고 바다 나가기),
// 오탐 해소(스케이트보드·롤러블레이드·전동휠·패들보드·카약·윈드서핑
// 안내, 타지 않음·사용하지 않음 약속형, 원가스케이트보드·마진롤러블레이드·
// 원가전동휠·마진패들보드·원가카약·하한윈드서핑장비 상호 — 금액이 붙은
// 내부말은 차단 유지, 원가스케이트보드샵·원가롤러블레이드샵·원가전동휠샵·
// 원가패들보드샵·원가카약체험장·원가카약샵·원가윈드서핑체험장·
// 원가윈드서핑샵은 접미 경계로 통과하되 금액 결합은 차단, 스케이트보드·
// 패들보드는 기존 보드 접미로 부분 매칭하지 않고 원가스케이트·원가롤러·
// 원가블레이드·원가전동·원가패들·원가윈드·원가서핑은 부분 매칭으로
// 걷어내지 않아 차단), 연락처 표기(스케이트보드·롤러블레이드·전동휠·
// 패들보드·카약·윈드서핑장비·스케이트보드샵·롤러블레이드샵·전동휠샵·
// 패들보드샵·카약체험장·카약샵·윈드서핑체험장·윈드서핑샵 확인하고 끝
// 설명, 스케이트보드/롤러블레이드/전동휠/패들보드/카약/윈드서핑 상담
// 라벨, 계약 확인하고 기존 표기 부분 매칭 없음, 스케이트·서핑 확인하고는
// 부분 매칭으로 걷어내지 않음), 계좌 칸 조각(손님 스케이트보드 무단사용
// 암시·손님 롤러블레이드무단사용 암시·손님 전동휠 무단사용 암시·손님
// 패들보드무단사용 암시·손님 카약 무단사용 암시·손님 윈드서핑장비
// 무단사용 암시 …), 감소 변동 client-skateboard-unauthorized-use/
// client-rollerblade-unauthorized-use/client-electric-wheel-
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
for (const w of ['손님 스케이트보드 몰래 타고 나갑니다',
'현관 손님 스케이트보드 꺼내 탑니다',
'손님 스케이트보드 빌려 타고 나갑니다',
'작업 중 손님 스케이트보드 발로 밀어 탑니다',
'손님 스케이트보드 바퀴 굴려 타고 나갑니다',
'손님 롤러블레이드 몰래 신고 나갑니다','현관 손님 롤러블레이드 꺼내 신습니다',
'손님 롤러블레이드 빌려 신고 나갑니다',
'작업 중 손님 롤러블레이드 신고 굴러 나갑니다',
'손님 롤러블레이드 끈 조여 신고 나갑니다',
'손님 전동휠 몰래 타고 나갑니다','현관 손님 전동휠 꺼내 탑니다',
'손님 전동휠 빌려 타고 나갑니다','작업 중 손님 전동휠 전원 켜고 탑니다',
'손님 전동휠 충전해 타고 나갑니다',
'손님 패들보드 몰래 들고 나갑니다','창고 손님 패들보드 꺼내 탑니다',
'손님 패들보드 빌려 들고 나갑니다','작업 중 손님 패들보드 노 저어 탑니다',
'손님 패들보드 바다에 띄워 탑니다',
'손님 카약 몰래 띄워 탑니다','선착장 손님 카약 꺼내 탑니다',
'손님 카약 빌려 타고 나갑니다','작업 중 손님 카약 노 저어 나갑니다',
'손님 카약 강에 띄워 탑니다',
'손님 윈드서핑 장비 몰래 꺼내 씁니다','창고 손님 윈드서핑 돛 펼쳐 봅니다',
'손님 윈드서핑 장비 빌려 들고 나갑니다','작업 중 손님 윈드서핑 돛 잡고 탑니다',
'손님 윈드서핑 장비 메고 바다에 나갑니다',
'손님스케이트보드무단사용암시','손님롤러블레이드무단사용암시','손님전동휠무단사용암시',
'손님패들보드무단사용암시','손님카약무단사용암시','손님윈드서핑장비무단사용암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['스케이트보드 안내드립니다','롤러블레이드 안내드립니다',
'전동휠 안내드립니다','패들보드 안내드립니다','카약 안내드립니다',
'윈드서핑 장비 안내드립니다','윈드서핑 안내드립니다',
'손님 스케이트보드는 타지 않습니다','손님 롤러블레이드는 신지 않습니다',
'손님 전동휠은 타지 않습니다','손님 패들보드는 사용하지 않습니다',
'손님 카약은 타지 않습니다','손님 윈드서핑 장비는 사용하지 않습니다',
'손님 윈드서핑은 하지 않습니다',
'스케이트보드 상담 안내드립니다','롤러블레이드 상담 안내드립니다',
'전동휠 상담 안내드립니다','패들보드 상담 안내드립니다',
'카약 상담 안내드립니다','윈드서핑장비 상담 안내드립니다',
'윈드서핑 상담 안내드립니다',
'스케이트보드샵 상담 안내드립니다','롤러블레이드샵 상담 안내드립니다',
'전동휠샵 상담 안내드립니다','패들보드샵 상담 안내드립니다',
'카약체험장 상담 안내드립니다','카약샵 상담 안내드립니다',
'윈드서핑체험장 상담 안내드립니다','윈드서핑샵 상담 안내드립니다',
'원가스케이트보드 현장','마진롤러블레이드 현장','원가전동휠 현장',
'마진패들보드 현장','원가카약 현장','하한윈드서핑장비 현장',
'원가윈드서핑 현장',
'원가스케이트보드샵 현장','원가롤러블레이드샵 현장','원가전동휠샵 현장',
'원가패들보드샵 현장','원가카약체험장 현장','원가카약샵 현장',
'원가윈드서핑체험장 현장','원가윈드서핑샵 현장','원가보드 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다.
// 스케이트보드샵·롤러블레이드샵·전동휠샵·패들보드샵·카약체험장·
// 윈드서핑체험장은 접미 명사의 부분 매칭으로 걷어내지 않고,
// 스케이트보드·패들보드는 기존 보드 접미로, 스케이트·롤러·블레이드·
// 전동·패들·윈드·서핑은 부분 매칭으로 걷어내지 않는다.
for (const w of ['원가스케이트보드 200만원','마진롤러블레이드 200만원','원가전동휠 200만원',
'마진패들보드 200만원','원가카약 200만원','하한윈드서핑장비 200만원',
'원가윈드서핑 200만원',
'원가스케이트보드샵 200만원','원가롤러블레이드샵 200만원','원가전동휠샵 200만원',
'원가패들보드샵 200만원','원가카약체험장 200만원','원가카약샵 200만원',
'원가윈드서핑체험장 200만원','원가윈드서핑샵 200만원',
'원가스케이트 현장','원가롤러 현장','원가블레이드 현장','원가전동 현장',
'원가패들 현장','원가윈드 현장','원가서핑 현장']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액·부분 매칭 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 상호 접미+금액·부분 매칭 탐지: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 스케이트보드무단사용 암시, 손님 윈드서핑장비무단사용 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '손님 윈드서핑장비무단사용 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('손님 윈드서핑장비무단사용 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가패들보드 현장 101호' }, k);
  ok(mPlace.site.includes('원가패들보드') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가패들보드 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님스케이트보드무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 스케이트보드 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님롤러블레이드무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 롤러블레이드 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님전동휠무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 전동휠 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님패들보드무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 패들보드 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님카약무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 카약 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님윈드서핑장비무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 윈드서핑장비 무단사용 암시 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 스케이트보드 확인하고 전화 주세요',
    '010-1234-5678 롤러블레이드 확인하고 문자 주세요',
    '010-1234-5678 전동휠 확인하고 전화 주세요',
    '010-1234-5678 패들보드 확인하고 문자 주세요',
    '010-1234-5678 카약 확인하고 전화 주세요',
    '010-1234-5678 윈드서핑장비 확인하고 문자 주세요',
    '010-1234-5678 윈드서핑 확인하고 전화 주세요',
    '010-1234-5678 스케이트보드샵 확인하고 문자 주세요',
    '010-1234-5678 롤러블레이드샵 확인하고 전화 주세요',
    '010-1234-5678 전동휠샵 확인하고 문자 주세요',
    '010-1234-5678 패들보드샵 확인하고 전화 주세요',
    '010-1234-5678 카약체험장 확인하고 문자 주세요',
    '010-1234-5678 카약샵 확인하고 전화 주세요',
    '010-1234-5678 윈드서핑체험장 확인하고 문자 주세요',
    '010-1234-5678 윈드서핑샵 확인하고 전화 주세요',
    '010-1234-5678 계약 확인하고 전화 주세요',
    '스케이트보드 상담 010-1234-5678', '롤러블레이드 상담 010-1234-5678',
    '전동휠 상담 010-1234-5678', '패들보드 상담 010-1234-5678',
    '카약 상담 010-1234-5678', '윈드서핑장비 상담 010-1234-5678',
    '윈드서핑 상담 010-1234-5678',
    '스케이트보드샵 상담 010-1234-5678', '롤러블레이드샵 상담 010-1234-5678',
    '전동휠샵 상담 010-1234-5678', '패들보드샵 상담 010-1234-5678',
    '카약체험장 상담 010-1234-5678', '카약샵 상담 010-1234-5678',
    '윈드서핑체험장 상담 010-1234-5678', '윈드서핑샵 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 스케이트보드 무단사용 암시 010-1234-5678',
    '손님 롤러블레이드무단사용 암시 010-1234-5678', '손님 전동휠 무단사용 암시 010-1234-5678',
    '손님 패들보드무단사용 암시 010-1234-5678', '손님 카약 무단사용 암시 010-1234-5678',
    '손님 윈드서핑장비무단사용 암시 010-1234-5678',
    '010-1234-5678 스케이트 확인하고 전화 주세요',
    '010-1234-5678 서핑 확인하고 문자 주세요',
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
  for (const account of ['손님 스케이트보드 무단사용 암시 농협 123-4567-8901-23',
    '손님 롤러블레이드무단사용 암시 농협 123-4567-8901-23',
    '손님 전동휠 무단사용 암시 농협 123-4567-8901-23',
    '손님 패들보드무단사용 암시 농협 123-4567-8901-23',
    '손님 카약 무단사용 암시 농협 123-4567-8901-23',
    '손님 윈드서핑장비무단사용 암시 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 영문 표기·손님 스케이트보드무단사용 암시 표기
{
  const c = mk(); const k = fullCalc(c);
  const skateKey = ['client', 'Skate', 'board', 'Unauthorized', 'Use', 'Amount'].join('');
  for (const patch of [{ type: 'client-skateboard-unauthorized-use' },
    { type: 'client-rollerblade-unauthorized-use' },
    { type: 'client-electric-wheel-unauthorized-use' },
    { type: 'client-paddleboard-unauthorized-use' },
    { type: 'client-kayak-unauthorized-use' },
    { type: 'client-windsurfing-gear-unauthorized-use' },
    { [skateKey]: 30 },
    { clientRollerbladeUnauthorizedUseAmount: 30 },
    { clientElectricWheelUnauthorizedUseAmount: 30 },
    { clientPaddleboardUnauthorizedUseAmount: 30 },
    { clientKayakUnauthorizedUseAmount: 30 },
    { clientWindsurfingGearUnauthorizedUseAmount: 30 },
    { item: '손님 스케이트보드무단사용 암시' }, { item: '손님 패들보드무단사용 암시' },
    { item: '손님 카약무단사용 암시' }, { item: '손님 윈드서핑장비무단사용 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '스케이트보드 안내' }, { item: '롤러블레이드 안내' },
    { item: '전동휠 안내' }, { item: '패들보드 안내' },
    { item: '카약 안내' }, { item: '윈드서핑 장비 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1293-v528 ${n} checks ok`);
