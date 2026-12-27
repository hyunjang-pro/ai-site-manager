// 전수 63차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 공사 중
// 손님 물건 사용·훼손 암시(물건·가구 몰래/마음대로 사용·냉장고
// 음식 먹음·망가뜨려도 모른 척·집 전기 몰래 끌어다 씀), 손님 집
// 무단 출입 암시(없을 때·허락 없이·부재중 몰래·모르게 들어감·
// 무단으로 출입), 열쇠 복제·보관 암시 변형(복사본 만들어 보관·
// 공동현관 비밀번호 몰래 보관·반납 안 하고 보관·복제 열쇠 가지고
// 있음), 공사 사진 SNS 무단 게시 암시(동의/허락 없이 올림·몰래
// 게시·내부 사진 광고 사용), 손님 정보 제3자 제공 변형(연락처·
// 주소 다른 업체에 넘김/알려줌·제삼자에게 제공·전화번호 팔아넘김),
// 시공 업체 정보 숨김(실제 시공 업체 알려주지 않음·작업 업체 이름
// 비밀·어느 업체인지 숨김·하청 업체 정보 공개 안 함), 자재 출처
// 숨김 변형(출처 알려주지 않음·어디서 산 자재인지 비밀·구입처
// 숨김·브랜드 말하지 않음), 오탐 해소(물건 보양·가구 이동·출입·
// 열쇠 반납·비밀번호 변경·사진 게시 동의·개인정보·연락처·정보
// 제공 동의·시공 업체·협력 업체·자재 출처·브랜드·구입처 안내·
// 동의 후 사진 게시·허락받고 출입·몰래 사용하지 않습니다·허락
// 없이 출입하지 않습니다·사진 동의 없이 게시하지 않습니다·열쇠
// 복사본 보관하지 않습니다·제삼자에게 제공하지 않습니다·출처/
// 업체 정보 숨기지 않습니다 약속형·원가민박·마진산장·하한리조트
// 상호 — 선언이 붙은 내부말은 차단 유지), 연락처 표기(물건·출입·
// 열쇠·사진·정보·업체·자재·구입처 확인하고 끝 설명, 물건/출입/
// 열쇠/사진/정보/업체/자재/구입처 상담 라벨), 계좌 칸 조각(손님
// 물건 사용 암시·무단 출입 암시·사진 무단 게시 암시·손님 정보
// 제삼자 제공 암시·시공 업체 정보 숨김·자재 출처 숨김 …), 감소
// 변동 client-item-use/unauthorized-entry/key-copy-keep/
// photo-post-without-consent/client-info-third-party/
// contractor-info-hide/material-source-hide 표기와 손님 물건 사용
// 암시·무단 출입 암시·사진 무단 게시 암시·시공 업체 정보 숨김·
// 자재 출처 숨김 이름, 칸 쪼개기 3곳 판정 일치. 손님 약속형 할인
// 문구(후기 써주시면 할인·회원 할인)와 부가세 제외 표기(부가세
// 빼고 300만원입니다)는 복사 게이트에서 막지 않는 경계 유지.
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
for (const w of ['손님 물건 몰래 사용합니다','고객 가구 마음대로 사용합니다',
'손님 냉장고 음식 먹습니다','손님 물건 훼손해도 모른 척합니다',
'물건 망가뜨려도 모른 척합니다','손님 집 전기 몰래 끌어다 씁니다',
'손님 없을 때 몰래 들어갑니다','고객 집에 허락 없이 들어갑니다',
'부재중 몰래 출입합니다','손님 모르게 집에 들어갑니다','무단으로 출입합니다',
'열쇠 복사본 만들어 보관합니다','공동현관 비밀번호 몰래 보관합니다',
'열쇠 반납 안 하고 보관합니다','복제 열쇠 가지고 있습니다',
'공사 사진 동의 없이 SNS에 올립니다','손님 집 사진 몰래 게시합니다',
'현장 사진 허락 없이 인스타에 올립니다','고객 집 내부 사진 광고에 사용합니다',
'손님 연락처 다른 업체에 넘깁니다','고객 정보 제삼자에게 제공합니다',
'손님 주소 다른 업체에 알려줍니다','고객 전화번호 팔아넘깁니다',
'손님 정보 팔아서 돈 받습니다',
'실제 시공하는 업체는 알려주지 않습니다','작업 업체 이름은 비밀로 합니다',
'어느 업체가 오는지 숨깁니다','하청 업체 정보 공개 안 합니다',
'자재 출처는 알려주지 않습니다','어디서 산 자재인지 비밀로 합니다',
'자재 구입처 숨깁니다','자재 브랜드는 말하지 않습니다',
'손님물건사용암시','물건훼손은폐','무단출입암시','열쇠복사본보관암시',
'복제열쇠보관암시','사진무단게시암시','손님정보제삼자제공암시',
'손님정보판매암시','시공업체정보숨김','자재출처숨김']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['손님 물건은 보양해 드립니다','가구 이동 안내드립니다',
'물건 보관 안내드립니다','출입 안내드립니다','방문 전 연락드립니다',
'허락받고 출입합니다','열쇠 반납 안내드립니다','비밀번호 변경 안내드립니다',
'공사 사진 안내드립니다','사진 게시 동의 안내드립니다','동의 후 사진 게시합니다',
'개인정보 안내드립니다','연락처 안내드립니다','정보 제공 동의 안내드립니다',
'시공 업체 안내드립니다','협력 업체 안내드립니다','자재 출처 안내드립니다',
'자재 브랜드 안내드립니다','구입처 안내드립니다',
'손님 물건 몰래 사용하지 않습니다','허락 없이 출입하지 않습니다',
'사진 동의 없이 게시하지 않습니다','열쇠 복사본 보관하지 않습니다',
'고객 정보 제삼자에게 제공하지 않습니다','자재 출처 숨기지 않습니다',
'시공 업체 정보 숨기지 않습니다',
'물건 상담 안내드립니다','출입 상담 안내드립니다','사진 상담 안내드립니다',
'원가민박 현장','마진산장 현장','하한리조트 현장','원가스터디룸 현장','마진애견카페 현장','원가만화카페 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다
for (const w of ['원가민박 200만원','마진산장 200만원','하한리조트 200만원']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액 차단: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 물건 사용 암시, 무단 출입 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '무단 출입 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('무단 출입 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가민박 현장 101호' }, k);
  ok(mPlace.site.includes('원가민박') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가민박 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님물건사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 물건 사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '무단출입암', site: '시 현장' }).length > 0,
    '보여주기 무단 출입 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '사진무단게시암', site: '시 현장' }).length > 0,
    '보여주기 사진 무단 게시 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '시공업체정보숨', site: '김 현장' }).length > 0,
    '보여주기 시공 업체 정보 숨김 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '자재출처숨', site: '김 현장' }).length > 0,
    '보여주기 자재 출처 숨김 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 물건 확인하고 전화 주세요',
    '010-1234-5678 출입 확인하고 문자 주세요',
    '010-1234-5678 열쇠 확인하고 전화 주세요',
    '010-1234-5678 사진 확인하고 문자 주세요',
    '010-1234-5678 정보 확인하고 전화 주세요',
    '010-1234-5678 업체 확인하고 문자 주세요',
    '010-1234-5678 자재 확인하고 전화 주세요',
    '010-1234-5678 구입처 확인하고 문자 주세요',
    '물건 상담 010-1234-5678', '출입 상담 010-1234-5678',
    '열쇠 상담 010-1234-5678', '사진 상담 010-1234-5678',
    '정보 상담 010-1234-5678', '업체 상담 010-1234-5678',
    '자재 상담 010-1234-5678', '구입처 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 물건 사용 암시 010-1234-5678',
    '무단 출입 암시 010-1234-5678', '열쇠 복사본 보관 암시 010-1234-5678',
    '사진 무단 게시 암시 010-1234-5678', '손님 정보 제삼자 제공 암시 010-1234-5678',
    '시공 업체 정보 숨김 010-1234-5678', '자재 출처 숨김 010-1234-5678',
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
  for (const account of ['손님 물건 사용 암시 농협 123-4567-8901-23',
    '물건 훼손 은폐 농협 123-4567-8901-23',
    '무단 출입 암시 농협 123-4567-8901-23',
    '열쇠 복사본 보관 암시 농협 123-4567-8901-23',
    '복제 열쇠 보관 암시 농협 123-4567-8901-23',
    '사진 무단 게시 암시 농협 123-4567-8901-23',
    '손님 정보 제삼자 제공 암시 농협 123-4567-8901-23',
    '손님 정보 판매 암시 농협 123-4567-8901-23',
    '시공 업체 정보 숨김 농협 123-4567-8901-23',
    '자재 출처 숨김 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 client-item-use·손님 물건 사용 암시 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'client-item-use' },
    { type: 'unauthorized-entry' }, { type: 'key-copy-keep' },
    { type: 'photo-post-without-consent' },
    { type: 'client-info-third-party' },
    { type: 'contractor-info-hide' }, { type: 'material-source-hide' },
    { unauthorizedEntryAmount: 30 },
    { item: '손님 물건 사용 암시' }, { item: '무단 출입 암시' },
    { item: '사진 무단 게시 암시' }, { item: '시공 업체 정보 숨김' },
    { item: '자재 출처 숨김' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '물건 안내' }, { item: '출입 안내' },
    { item: '사진 안내' }, { item: '업체 안내' },
    { item: '자재 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1153-v510 ${n} checks ok`);
