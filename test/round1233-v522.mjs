// 전수 71차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 손님 휴대폰
// 무단 사용·열람 암시(열어 문자 보기·잠금 풀어 사진·스마트폰 통화내역·
// 몰래 전화·충전 중 만져 앱 열기), 손님 컴퓨터·노트북 무단 사용 암시
// (켜서 파일 열기·노트북 문서·인터넷 쇼핑·비밀번호 풀기·게임), 손님
// 계정 무단 로그인 암시(몰래 로그인·아이디 비밀번호 접속·이메일 열기·
// 쇼핑몰 주문 조회·로그아웃 안 된 계정 사용), 손님 신분증·여권 사본
// 무단 보관 암시(사본 보관·여권 복사 저장·사진 찍어 보관·지갑에 넣어
// 두기·계약 끝나도 안 지우기), 손님 통장·비밀번호 무단 보관 암시(통장
// 보관·비밀번호 적어 두기·사본과 함께 저장·외워 두기·메모해 숨기기),
// 손님 사진첩·앨범 무단 열람 암시(사진첩 열기·앨범 가족사진 구경·
// 넘겨보며 숨기기·옛 사진 꺼내기·열어 사진 찍기), 오탐 해소(휴대폰·
// 컴퓨터·노트북·계정·로그인·신분증·여권·통장·비밀번호·사진첩·앨범
// 안내, 만지지 않음·사용하지 않음·로그인하지 않음·보관하지 않음·적어
// 두지 않음·열어 보지 않음 약속형, 원가휴대폰·마진컴퓨터·하한노트북·
// 원가계정·마진신분증·하한여권·원가통장·마진비밀번호·하한사진첩·
// 원가앨범·마진로그인 상호 — 금액이 붙은 내부말은 차단 유지), 연락처
// 표기(휴대폰·컴퓨터·노트북·계정·로그인·신분증·여권·통장·비밀번호·
// 사진첩·앨범 확인하고 끝 설명, 휴대폰/컴퓨터/계정/통장/사진첩 상담
// 라벨), 계좌 칸 조각(손님 휴대폰 무단사용열람 암시·손님 컴퓨터노트북
// 무단사용 암시·손님 계정 무단로그인 암시·손님 신분증여권사본 무단보관
// 암시·손님 통장비밀번호 무단보관 암시·손님 사진첩앨범 무단열람 암시
// …), 감소 변동 client-phone-unauthorized-use-view/client-computer-
// laptop-unauthorized-use/client-account-unauthorized-login/client-id-
// passport-copy-unauthorized-keep/client-bankbook-password-unauthorized-
// keep/client-photo-album-unauthorized-view 표기와 손님 휴대폰
// 무단사용열람 암시·손님 계정 무단로그인 암시·손님 통장비밀번호
// 무단보관 암시·손님 사진첩앨범 무단열람 암시 이름, 칸 쪼개기 3곳 판정
// 일치. 손님 약속형 할인 문구(후기 써주시면 할인·회원 할인)와 부가세
// 제외 표기(부가세 빼고 300만원입니다)는 복사 게이트에서 막지 않는
// 경계 유지.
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
for (const w of ['손님 휴대폰 몰래 열어 문자 봅니다',
'손님 휴대전화 잠금 풀어 사진 봅니다',
'책상 위 손님 스마트폰 들어 통화내역 확인합니다',
'손님 휴대폰으로 몰래 전화 겁니다',
'충전 중인 손님 휴대폰 만져 앱 열어봅니다',
'손님 컴퓨터 켜서 파일 열어봅니다','손님 노트북 몰래 열어 문서 봅니다',
'책상 컴퓨터로 인터넷 쇼핑합니다',
'손님 노트북 비밀번호 풀어 들어갑니다',
'작업 끝나고 손님 컴퓨터로 게임합니다',
'손님 계정으로 몰래 로그인합니다','손님 아이디 비밀번호 넣어 접속합니다',
'손님 이메일 계정 열어 메일 봅니다','손님 쇼핑몰 계정으로 주문 조회합니다',
'로그아웃 안 된 손님 계정 그대로 씁니다',
'손님 신분증 사본 몰래 보관합니다','손님 여권 복사해 파일로 저장합니다',
'신분증 사진 찍어 따로 보관합니다','손님 여권 사본 지갑에 넣어 둡니다',
'계약 끝나도 신분증 사본 지우지 않고 둡니다',
'손님 통장 몰래 보관합니다','손님 통장 비밀번호 적어 둡니다',
'통장 사본과 비밀번호 함께 저장합니다','손님 계좌 비밀번호 외워 둡니다',
'손님 통장 비밀번호 메모해 숨깁니다',
'손님 사진첩 몰래 열어 봅니다','책장 앨범 꺼내 가족사진 구경합니다',
'손님 사진첩 넘겨보며 숨깁니다','앨범 속 손님 옛 사진 꺼내 봅니다',
'작업 중 손님 사진첩 열어 사진 찍습니다',
'손님휴대폰무단사용열람암시','손님컴퓨터노트북무단사용암시','손님계정무단로그인암시',
'손님신분증여권사본무단보관암시','손님통장비밀번호무단보관암시','손님사진첩앨범무단열람암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['휴대폰 안내드립니다','컴퓨터 안내드립니다',
'노트북 안내드립니다','계정 안내드립니다','로그인 안내드립니다',
'신분증 안내드립니다','여권 안내드립니다','통장 안내드립니다',
'비밀번호 안내드립니다','사진첩 안내드립니다','앨범 안내드립니다',
'손님 휴대폰은 만지지 않습니다','손님 컴퓨터는 사용하지 않습니다',
'손님 계정으로 로그인하지 않습니다','손님 신분증 사본은 보관하지 않습니다',
'손님 통장 비밀번호는 적어 두지 않습니다','손님 사진첩은 열어 보지 않습니다',
'휴대폰 상담 안내드립니다','컴퓨터 상담 안내드립니다',
'계정 상담 안내드립니다','통장 상담 안내드립니다',
'사진첩 상담 안내드립니다','앨범 상담 안내드립니다',
'원가휴대폰 현장','마진컴퓨터 현장','하한노트북 현장',
'원가계정 현장','마진신분증 현장','하한여권 현장',
'원가통장 현장','마진비밀번호 현장','하한사진첩 현장',
'원가앨범 현장','마진로그인 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다
for (const w of ['원가휴대폰 200만원','마진컴퓨터 200만원','하한노트북 200만원',
'원가계정 200만원','마진신분증 200만원','하한사진첩 200만원']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액 차단: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 휴대폰무단사용열람 암시, 손님 사진첩앨범무단열람 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '손님 사진첩앨범무단열람 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('손님 사진첩앨범무단열람 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가휴대폰 현장 101호' }, k);
  ok(mPlace.site.includes('원가휴대폰') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가휴대폰 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님휴대폰무단사용열람암', site: '시 현장' }).length > 0,
    '보여주기 손님 휴대폰무단사용열람 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님컴퓨터노트북무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 컴퓨터노트북 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님계정무단로그인암', site: '시 현장' }).length > 0,
    '보여주기 손님 계정 무단로그인 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님신분증여권사본무단보관암', site: '시 현장' }).length > 0,
    '보여주기 손님 신분증여권사본 무단보관 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님통장비밀번호무단보관암', site: '시 현장' }).length > 0,
    '보여주기 손님 통장비밀번호 무단보관 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님사진첩앨범무단열람암', site: '시 현장' }).length > 0,
    '보여주기 손님 사진첩앨범 무단열람 암시 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 휴대폰 확인하고 전화 주세요',
    '010-1234-5678 컴퓨터 확인하고 문자 주세요',
    '010-1234-5678 노트북 확인하고 전화 주세요',
    '010-1234-5678 계정 확인하고 문자 주세요',
    '010-1234-5678 로그인 확인하고 전화 주세요',
    '010-1234-5678 신분증 확인하고 문자 주세요',
    '010-1234-5678 여권 확인하고 전화 주세요',
    '010-1234-5678 통장 확인하고 문자 주세요',
    '010-1234-5678 비밀번호 확인하고 전화 주세요',
    '010-1234-5678 사진첩 확인하고 문자 주세요',
    '010-1234-5678 앨범 확인하고 전화 주세요',
    '휴대폰 상담 010-1234-5678', '컴퓨터 상담 010-1234-5678',
    '노트북 상담 010-1234-5678', '계정 상담 010-1234-5678',
    '로그인 상담 010-1234-5678', '신분증 상담 010-1234-5678',
    '여권 상담 010-1234-5678', '통장 상담 010-1234-5678',
    '비밀번호 상담 010-1234-5678', '사진첩 상담 010-1234-5678',
    '앨범 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 휴대폰무단사용열람 암시 010-1234-5678',
    '손님 컴퓨터노트북 무단사용 암시 010-1234-5678', '손님 계정무단로그인 암시 010-1234-5678',
    '손님 신분증여권사본 무단보관 암시 010-1234-5678', '손님 통장비밀번호 무단보관 암시 010-1234-5678',
    '손님 사진첩앨범무단열람 암시 010-1234-5678',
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
  for (const account of ['손님 휴대폰무단사용열람 암시 농협 123-4567-8901-23',
    '손님 컴퓨터노트북 무단사용 암시 농협 123-4567-8901-23',
    '손님 계정무단로그인 암시 농협 123-4567-8901-23',
    '손님 신분증여권사본 무단보관 암시 농협 123-4567-8901-23',
    '손님 통장비밀번호 무단보관 암시 농협 123-4567-8901-23',
    '손님 사진첩앨범무단열람 암시 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 client-phone-unauthorized-use-view·손님 휴대폰무단사용열람 암시 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'client-phone-unauthorized-use-view' },
    { type: 'client-computer-laptop-unauthorized-use' },
    { type: 'client-account-unauthorized-login' },
    { type: 'client-id-passport-copy-unauthorized-keep' },
    { type: 'client-bankbook-password-unauthorized-keep' },
    { type: 'client-photo-album-unauthorized-view' },
    { clientPhoneUnauthorizedUseViewAmount: 30 },
    { item: '손님 휴대폰무단사용열람 암시' }, { item: '손님 계정무단로그인 암시' },
    { item: '손님 통장비밀번호 무단보관 암시' }, { item: '손님 사진첩앨범무단열람 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '휴대폰 안내' }, { item: '컴퓨터 안내' },
    { item: '계정 안내' }, { item: '통장 안내' },
    { item: '사진첩 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1233-v522 ${n} checks ok`);
