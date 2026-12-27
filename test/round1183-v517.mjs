// 전수 66차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 손님
// 반려동물 피해 은폐 암시(밟아 다치게 하고 모른 척·밖으로 내보내
// 잃어버려도 숨김·밥그릇 깨고 원래 그랬다고·분진 마시게 하고 말
// 안 함·다쳐도 병원 안 데려가고 덮음), 손님 식물 피해 은폐 암시
// (화분 깨고 숨김·페인트 묻히고 닦아 숨김·화초 꺾고 원래 시들었다고·
// 물 안 줘 말려 죽이고 모른 척·화분 버리고 원래 없었다고), 작업자
// 음주·흡연 암시(술 마시고 작업·현장 안 담배·술 냄새 나도 작업·
// 화장실 흡연·막걸리 마시고 사다리), 자재 도난·횡령 암시(남은 자재
// 몰래 팔기·손님 자재 빼돌려 다른 현장·수량 속여 차액·타일 가져가
// 집에·전선 구리 고물상), 공사 쓰레기 소각 암시(현장 소각·폐목재
// 태우고 재 묻음·태워 처리비 아낌·밤에 몰래 불태움·비닐 소각 모른
// 척), 페인트 하수구 방류 암시(남은 페인트·시멘트 물·접착제 찌꺼기·
// 페인트통 씻은 물·화학약품 하수구·변기·배수구 버림), 오탐 해소
// (반려동물·식물·음주·흡연·자재·소각·방류 안내, 반려동물 안전·화분
// 이동·음주/흡연 안 함·폐기물 업체 처리·폐수 수거 약속형, 원가반려
// 동물호텔·마진식물카페·하한화원·원가고물상·마진재활용센터·하한
// 폐기물처리장 상호 — 금액이 붙은 내부말은 차단 유지), 연락처 표기
// (반려동물·식물·음주·흡연·소각·방류 확인하고 끝 설명, 반려동물/
// 식물/음주/흡연/소각/방류 상담 라벨), 계좌 칸 조각(손님 반려동물
// 피해 은폐 암시·손님 식물 피해 은폐 암시·작업자 음주흡연 암시·자재
// 도난횡령 암시·공사 쓰레기 소각 암시·페인트 하수구 방류 암시 …),
// 감소 변동 client-pet-damage-hide/client-plant-damage-hide/worker-
// alcohol-smoking/material-theft-embezzle/waste-burning/paint-sewer-
// discharge 표기와 손님 반려동물 피해 은폐 암시·작업자 음주흡연 암시·
// 공사 쓰레기 소각 암시·페인트 하수구 방류 암시 이름, 칸 쪼개기
// 3곳 판정 일치. 손님 약속형 할인 문구(후기 써주시면 할인·회원 할인)와
// 부가세 제외 표기(부가세 빼고 300만원입니다)는 복사 게이트에서 막지
// 않는 경계 유지.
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
for (const w of ['강아지 밟아 다치게 하고 모른 척합니다',
'고양이 밖으로 내보내고 잃어버려도 숨깁니다',
'반려동물 밥그릇 깨고 원래 그랬다고 합니다',
'강아지한테 분진 마시게 하고 말 안 합니다',
'반려견 다쳐도 병원 안 데려가고 덮습니다',
'화분 떨어뜨려 깨고 숨깁니다','식물에 페인트 묻히고 닦아 숨깁니다',
'화초 꺾어놓고 원래 시들었다고 합니다',
'식물 물 안 줘 말려 죽이고 모른 척합니다',
'베란다 화분 버리고 원래 없었다고 합니다',
'점심에 술 마시고 작업합니다','현장 안에서 담배 피우며 작업합니다',
'술 냄새 나도 그냥 작업합니다','화장실에서 흡연하고 공사합니다',
'막걸리 마시고 사다리 오릅니다',
'남은 자재 몰래 가져다 팝니다','손님 자재 빼돌려 다른 현장에 씁니다',
'자재 수량 속여 차액 챙깁니다','타일 몰래 가져가 집에 씁니다',
'전선 구리 빼서 고물상에 팝니다',
'공사 쓰레기 현장에서 태워 없앱니다','폐목재 소각하고 재는 묻어버립니다',
'쓰레기 태워 처리비 아낍니다','밤에 몰래 폐기물 불태웁니다',
'비닐 쓰레기 소각하고 모른 척합니다',
'페인트 남은 거 하수구에 버립니다','시멘트 물 하수구에 흘려보냅니다',
'접착제 찌꺼기 변기에 버립니다','페인트통 씻은 물 배수구에 버립니다',
'화학약품 하수구에 몰래 버립니다',
'손님반려동물피해은폐암시','손님식물피해은폐암시','작업자음주흡연암시',
'자재도난횡령암시','공사쓰레기소각암시','페인트하수구방류암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['반려동물 안내드립니다','식물 안내드립니다',
'음주 안내드립니다','흡연 안내드립니다','자재 안내드립니다',
'소각 안내드립니다','방류 안내드립니다',
'반려동물은 안전한 곳에 계시게 해주세요','화분은 옮겨 드립니다',
'작업 중 음주하지 않습니다','현장 내 흡연하지 않습니다',
'자재 수량 확인하고 작업합니다','폐기물은 업체로 처리합니다',
'페인트 폐수는 수거해 처리합니다',
'반려동물 상담 안내드립니다','식물 상담 안내드립니다',
'음주 상담 안내드립니다','흡연 상담 안내드립니다',
'원가반려동물호텔 현장','마진식물카페 현장','하한화원 현장',
'원가고물상 현장','마진재활용센터 현장','하한폐기물처리장 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다
for (const w of ['원가반려동물호텔 200만원','마진식물카페 200만원','하한화원 200만원']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액 차단: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 반려동물 피해 은폐 암시, 페인트 하수구 방류 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '페인트 하수구 방류 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('페인트 하수구 방류 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가반려동물호텔 현장 101호' }, k);
  ok(mPlace.site.includes('원가반려동물호텔') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가반려동물호텔 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님반려동물피해은폐암', site: '시 현장' }).length > 0,
    '보여주기 손님 반려동물 피해 은폐 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님식물피해은폐암', site: '시 현장' }).length > 0,
    '보여주기 손님 식물 피해 은폐 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '작업자음주흡연암', site: '시 현장' }).length > 0,
    '보여주기 작업자 음주흡연 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '자재도난횡령암', site: '시 현장' }).length > 0,
    '보여주기 자재 도난횡령 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '공사쓰레기소각암', site: '시 현장' }).length > 0,
    '보여주기 공사 쓰레기 소각 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '페인트하수구방류암', site: '시 현장' }).length > 0,
    '보여주기 페인트 하수구 방류 암시 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 반려동물 확인하고 전화 주세요',
    '010-1234-5678 식물 확인하고 문자 주세요',
    '010-1234-5678 음주 확인하고 전화 주세요',
    '010-1234-5678 흡연 확인하고 문자 주세요',
    '010-1234-5678 소각 확인하고 전화 주세요',
    '010-1234-5678 방류 확인하고 문자 주세요',
    '반려동물 상담 010-1234-5678', '식물 상담 010-1234-5678',
    '음주 상담 010-1234-5678', '흡연 상담 010-1234-5678',
    '소각 상담 010-1234-5678', '방류 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 반려동물 피해 은폐 암시 010-1234-5678',
    '손님 식물 피해 은폐 암시 010-1234-5678', '작업자 음주흡연 암시 010-1234-5678',
    '자재 도난횡령 암시 010-1234-5678', '공사 쓰레기 소각 암시 010-1234-5678',
    '페인트 하수구 방류 암시 010-1234-5678',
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
  for (const account of ['손님 반려동물 피해 은폐 암시 농협 123-4567-8901-23',
    '손님 식물 피해 은폐 암시 농협 123-4567-8901-23',
    '작업자 음주흡연 암시 농협 123-4567-8901-23',
    '자재 도난횡령 암시 농협 123-4567-8901-23',
    '공사 쓰레기 소각 암시 농협 123-4567-8901-23',
    '페인트 하수구 방류 암시 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 client-pet-damage-hide·손님 반려동물 피해 은폐 암시 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'client-pet-damage-hide' },
    { type: 'client-plant-damage-hide' },
    { type: 'worker-alcohol-smoking' },
    { type: 'material-theft-embezzle' },
    { type: 'waste-burning' },
    { type: 'paint-sewer-discharge' },
    { paintSewerDischargeAmount: 30 },
    { item: '손님 반려동물 피해 은폐 암시' }, { item: '작업자 음주흡연 암시' },
    { item: '공사 쓰레기 소각 암시' }, { item: '페인트 하수구 방류 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '반려동물 안내' }, { item: '식물 안내' },
    { item: '음주 안내' }, { item: '흡연 안내' },
    { item: '소각 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1183-v517 ${n} checks ok`);
