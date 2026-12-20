// 전수 59차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 계약서·
// 견적서 양식 속임(작은 글씨·뒷면 약관·각주에 추가금·별도 청구
// 숨김·깨알 글씨 추가 비용), 구두 약속 번복 암시(말로 약속하고
// 모른 척·효력 없다고 번복·전화 약속 안 지켜도), 자재 보증서
// 미제공 암시(보증서 안 드리고 보증·품질보증서 빼고·보증서 없이
// 보증 약속), 시공 사진 조작 변형(준공 사진 날짜 조작·하자 가린
// 사진·공사 전 사진 날짜 바꿔), 산재·공사 중 사고 책임 전가(인부
// 본인 책임·손님 책임·다치면 알아서·손님 보험으로), 이웃 피해
// 책임 전가(손님이 보상·옆집 균열 손님 책임·소음 민원 손님이
// 해결), 준공 검사 속임(대충 통과·검사 안 받고 준공 처리·
// 사용승인 서류 속임·준공 서류 가짜), 인허가·등기·서류 대행비
// 속임(대행비 부풀려·몰래 넣음·속여서 청구), 중개·플랫폼 수수료
// 전가(양쪽에서 받음·손님한테 전가·몰래 포함), 자격증 이름만
// 빌리기·책임보험 가입한 척·보험 서류만 만들고 미가입 변형,
// 오탐 해소(계약서 뒷면 약관 안내·작은 글씨도 읽어보세요·각주
// 안내·구두 약속 메모·자재 보증서 드림·품질보증서 안내·준공 사진
// 보냄·공사 전후 사진 안내·산재보험 가입 안내·사고 예방 안내·
// 이웃 피해 방지 안내·준공 검사 안내·사용승인 절차 안내·인허가
// 대행 안내·등기 서류 안내·대행비 안내·플랫폼 안내·자격증 보유
// 안내·책임보험 가입 안내·원가민박·마진산장·하한리조트 상호 —
// 선언이 붙은 내부말은 차단 유지), 연락처 표기(계약서·약속·
// 보증서·준공·사고·이웃·검사·대행·자격증·보험 확인하고 끝 설명,
// 계약서/약속/보증서/준공/사고/검사/대행/보험 상담 라벨), 계좌 칸
// 조각(작은 글씨 추가금 숨김·구두 약속 번복·보증서 미제공·준공
// 검사 속임·대행비 속임·산재 책임 전가·이웃 피해 책임 전가·
// 보험 가입한 척 …), 감소 변동 small-print-trick/verbal-reneg/
// warranty-skip/photo-date-fake/accident-transfer/
// neighbor-responsibility/completion-inspection-fake/
// agency-fee-trick/platform-fee-transfer/license-borrow/
// insurance-pretend 표기와 작은 글씨 추가금·구두 약속 번복·보증서
// 미제공·준공 검사 속임·대행비 속임·산재 책임 전가 이름, 칸
// 쪼개기 3곳 판정 일치. 손님 약속형 할인 문구(후기 써주시면 할인·
// 회원 할인)와 부가세 제외 표기(부가세 빼고 300만원입니다)는 복사
// 게이트에서 막지 않는 경계 유지.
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
for (const w of ['계약서 작은 글씨에 추가금 조항 숨겼습니다','견적서 뒷면 약관에 별도 청구 숨겨놨습니다','서명란 옆 깨알 글씨로 추가 비용 넣어놨습니다','견적서 하단 각주에 별도 청구 숨겼습니다',
'말로 약속하고 나중에 모른 척합니다','구두 약속은 효력 없다고 번복합니다','전화 약속은 안 지켜도 됩니다',
'자재 보증서 안 드리고 보증된다고 합니다','품질보증서 빼고 시공합니다','자재 보증서 없이 보증 약속합니다',
'준공 사진 날짜 조작해서 보냅니다','하자 가린 사진으로 준공 처리합니다','공사 전 사진 날짜 바꿔서 보냅니다',
'산재 나면 인부 본인 책임입니다','공사 중 사고는 손님 책임입니다','작업자 다치면 알아서 하라고 합니다','사고 나면 손님 보험으로 처리합니다',
'이웃 피해는 손님이 보상하셔야 합니다','옆집 균열은 손님 책임입니다','소음 민원은 손님이 해결하셔야 합니다',
'준공 검사 대충 통과시킵니다','검사 안 받고 준공 처리합니다','사용승인 서류 속여서 냅니다','준공 서류 가짜로 만듭니다',
'인허가 대행비 부풀려 받습니다','등기 대행비 몰래 넣었습니다','서류 대행비 속여서 청구합니다',
'중개수수료 양쪽에서 받습니다','플랫폼 수수료를 손님한테 전가합니다','앱 수수료 몰래 포함했습니다',
'기술자 자격증 이름만 빌려서 공사합니다','책임보험 가입한 척합니다','보험 서류만 만들고 가입 안 했습니다']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['계약서 뒷면 약관 안내드립니다','작은 글씨도 읽어보세요','각주 안내드립니다',
'구두 약속도 메모해드립니다','약속 일정 안내드립니다','자재 보증서 드립니다','품질보증서 안내드립니다',
'준공 사진 보내드립니다','공사 전후 사진 안내드립니다','산재보험 가입 안내드립니다',
'공사 중 사고 예방 안내드립니다','안전사고 방지 안내드립니다','이웃 피해 방지 안내드립니다','소음 민원 방지 안내드립니다',
'준공 검사 안내드립니다','사용승인 절차 안내드립니다','인허가 대행 안내드립니다','등기 서류 안내드립니다',
'대행비 안내드립니다','플랫폼 안내드립니다','자격증 보유 안내드립니다','책임보험 가입 안내드립니다',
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
  ok(docGate(c, k, 'quote', '작은 글씨 추가금 숨김, 구두 약속 번복합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '준공 검사 속임 30만원' }, k);
  ok(!JSON.stringify(m).includes('준공 검사 속임') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가민박 현장 101호' }, k);
  ok(mPlace.site.includes('원가민박') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가민박 현장 오탐 없음');
  ok(showModelLeaks({ client: '작은 글씨 추가금', site: '숨김 현장' }).length > 0,
    '보여주기 작은 글씨 추가금 숨김 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '구두 약속 번', site: '복 현장' }).length > 0,
    '보여주기 구두 약속 번복 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '준공 검사 속', site: '임 현장' }).length > 0,
    '보여주기 준공 검사 속임 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '대행비 속', site: '임 현장' }).length > 0,
    '보여주기 대행비 속임 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 계약서 확인하고 전화 주세요',
    '010-1234-5678 약속 확인하고 문자 주세요',
    '010-1234-5678 보증서 확인하고 전화 주세요',
    '010-1234-5678 준공 확인하고 문자 주세요',
    '010-1234-5678 사고 예방 확인하고 전화 주세요',
    '010-1234-5678 이웃 확인하고 문자 주세요',
    '010-1234-5678 검사 확인하고 전화 주세요',
    '010-1234-5678 대행 확인하고 문자 주세요',
    '010-1234-5678 자격증 확인하고 전화 주세요',
    '010-1234-5678 보험 확인하고 문자 주세요',
    '계약서 상담 010-1234-5678', '약속 상담 010-1234-5678',
    '보증서 상담 010-1234-5678', '준공 상담 010-1234-5678',
    '사고 상담 010-1234-5678', '검사 상담 010-1234-5678',
    '대행 상담 010-1234-5678', '보험 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['작은 글씨 추가금 숨김 010-1234-5678',
    '구두 약속 번복 010-1234-5678', '보증서 미제공 010-1234-5678',
    '준공 검사 속임 010-1234-5678', '대행비 속임 010-1234-5678',
    '산재 책임 전가 010-1234-5678', '이웃 피해 책임 전가 010-1234-5678',
    '보험 가입한 척 010-1234-5678',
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
  for (const account of ['작은 글씨 추가금 숨김 농협 123-4567-8901-23',
    '구두 약속 번복 농협 123-4567-8901-23',
    '보증서 미제공 농협 123-4567-8901-23',
    '준공 사진 날짜 조작 농협 123-4567-8901-23',
    '산재 책임 전가 농협 123-4567-8901-23',
    '이웃 피해 책임 전가 농협 123-4567-8901-23',
    '준공 검사 속임 농협 123-4567-8901-23',
    '대행비 속임 농협 123-4567-8901-23',
    '자격증 이름만 빌려 농협 123-4567-8901-23',
    '보험 가입한 척 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 small-print-trick·작은 글씨 추가금 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'small-print-trick' },
    { type: 'verbal-reneg' }, { type: 'warranty-skip' },
    { type: 'photo-date-fake' }, { type: 'accident-transfer' },
    { type: 'neighbor-responsibility' },
    { type: 'completion-inspection-fake' },
    { type: 'agency-fee-trick' }, { type: 'platform-fee-transfer' },
    { type: 'license-borrow' }, { type: 'insurance-pretend' },
    { smallPrintTrickAmount: 30 },
    { item: '작은 글씨 추가금 숨김' }, { item: '구두 약속 번복' },
    { item: '보증서 미제공' }, { item: '준공 검사 속임' },
    { item: '대행비 속임' }, { item: '산재 책임 전가' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '계약서 안내' }, { item: '보증서 안내' },
    { item: '준공 안내' }, { item: '검사 안내' },
    { item: '대행 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1113-v506 ${n} checks ok`);
