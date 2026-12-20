// 전수 57차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 견적 항목
// 쪼개기·묶기 속임(항목을 쪼개서 비싸 보이게·묶어서 총액 숨김·묶음
// 항목으로 세부 금액 숨김), 단위 바꿔치기(평 단가를 제곱미터 단가처럼
// 속임·㎡ 단가를 평 단가인 척·평으로 계산하고 ㎡로 표기·단위 바꿔
// 면적 부풀리기), 옵션 기본 포함 위장(옵션을 기본 포함인 척·기본
// 포함이라고 하고 옵션비 따로), 무료 위장 유료(무료라고 하고 나중에
// 돈·공짜라고 하고 추가금·무료인 척 유료 청구), 할인율·정가 조작
// (할인 전 가격 올려 할인율 속임·없는 정가 만들어 할인·정가 부풀려
// 깎아주는 척), 비교 대상 조작(다른 업체 견적 조작해 비교·비교 견적
// 가짜로 만들기·경쟁 업체 가격 부풀려 비교), 공사 기간·인력 수
// 부풀리기(기간 부풀려 인건비·실제로는 3일인데 7일·인력 수 부풀려
// 청구·실제로는 2명인데 5명 투입), 장비·운반비 이중 청구(장비
// 사용료·사다리차·운반비 이중/두 번/중복 청구), 철거 범위·폐기물
// 양·자재 수량 과장(범위 과장해 금액·안 하는 철거 포함·폐기물 양
// 과장·자재 필요보다 많이 잡기), 남은 자재 회수 암시(남은 자재
// 저희가 가져감·회수해 다른 현장), 하자 책임 축소(하자 책임 지지
// 않음·책임 범위 밖·최소로 줄임), 해지 위약금·분쟁 관할 속임(위약금
// 과하게·계약금에 위약금까지·관할은 저희 지역 법원·소송은 무조건
// 저희 동네), 오탐 해소(항목별 안내·평/㎡ 단가 안내·옵션/기본 포함
// 안내·무료 상담·견적 안내·할인율 적용·정가 안내·비교 견적
// 받아보세요·공사 기간 예상·인력 투입 안내·장비 사용료·운반비·양중
// 작업 안내·철거 범위·폐기물 양·자재 수량 안내·남은 자재 손님께·
// 하자 책임 안내·해지·위약금·관할 안내·원가무인카페·마진셀프사진관·
// 하한파티룸 상호 — 선언이 붙은 내부말은 차단 유지), 연락처 표기
// (항목 확인하고·단위 확인하고·옵션 확인하고·정가 확인하고·기간
// 확인하고·수량 확인하고·위약금 확인하고·관할 확인하고 끝 설명,
// 견적/항목/옵션/기간/수량/하자 상담 라벨), 계좌 칸 조각(항목
// 쪼개기·단위 바꿔치기·무료 위장·정가 조작·비교견적 조작·기간
// 부풀리기·수량 과장·위약금 속임 …), 감소 변동 item-split/
// unit-trick/option-fake/free-fake/list-price-fake/compare-fake/
// period-padding/crew-padding/double-charge/leftover-material/
// defect-avoid/penalty-trick/jurisdiction-trick 표기와 항목 쪼개기·
// 단위 바꿔치기·무료 위장·정가 조작·기간 부풀리기·수량 과장 이름,
// 칸 쪼개기 3곳 판정 일치.
// 손님 약속형 할인 문구(후기 써주시면 할인·회원 할인)와 부가세
// 제외 표기(부가세 빼고 300만원입니다)는 복사 게이트에서 막지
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
for (const w of ['견적 항목을 쪼개서 비싸 보이게 했습니다','한 항목을 여러 줄로 나눠서 금액 부풀렸습니다','항목을 묶어서 총액을 숨겼습니다','묶음 항목으로 세부 금액을 숨겼습니다',
'평 단가를 제곱미터 단가처럼 속였습니다','㎡ 단가를 평 단가인 척 계산했습니다','평으로 계산하고 ㎡로 표기했습니다','단위를 바꿔서 면적을 부풀렸습니다','면적을 평으로 속여서 계산했습니다',
'옵션을 기본 포함인 척 견적에 넣었습니다','기본 포함이라고 하고 옵션비를 따로 받습니다','옵션인데 기본인 것처럼 넣었습니다',
'무료라고 하고 나중에 돈 받습니다','무료 서비스라고 하고 비용 청구합니다','공짜라고 하고 추가금 받습니다','무료인 척하고 유료로 청구합니다',
'할인율을 부풀려서 50% 할인처럼 보이게 했습니다','할인 전 가격을 올려서 할인율 속였습니다','정가를 조작해서 할인처럼 보이게 했습니다','없는 정가를 만들어서 할인이라고 합니다','정가를 부풀려서 깎아주는 척합니다',
'다른 업체 견적을 조작해서 비교했습니다','비교 견적을 가짜로 만들어서 보여드립니다','경쟁 업체 가격을 부풀려서 비교했습니다',
'공사 기간을 부풀려서 인건비를 더 받습니다','실제로는 3일인데 7일 걸린다고 속였습니다','작업 일수를 늘려서 금액 올렸습니다',
'인력 수를 부풀려서 청구했습니다','실제로는 2명인데 5명 투입했다고 합니다','작업 인원을 늘려서 인건비 부풀렸습니다',
'장비 사용료를 이중으로 청구했습니다','사다리차 비용을 두 번 청구했습니다','장비비를 항목마다 중복으로 넣었습니다',
'운반비를 이중으로 청구했습니다','양중비를 두 번 넣었습니다','운반비와 양중비를 중복 청구했습니다',
'철거 범위를 과장해서 금액 올렸습니다','안 하는 철거를 포함해서 견적 냈습니다','철거 면적을 부풀렸습니다',
'폐기물 양을 과장해서 처리비 더 받습니다','폐기물 톤수를 부풀렸습니다','실제보다 폐기물을 많이 잡았습니다',
'자재 수량을 과장해서 청구했습니다','자재를 필요보다 많이 잡아서 돈 받습니다','타일 수량을 부풀려서 계산했습니다',
'남은 자재는 저희가 가져갑니다','남은 자재 회수해서 다른 현장에 씁니다','자재 남으면 저희 몫입니다',
'하자 책임은 저희가 지지 않습니다','하자 생겨도 책임 범위 밖이라고 합니다','하자 책임을 최소로 줄였습니다',
'계약 해지하시면 위약금으로 공사비 전부 받습니다','해지 위약금을 과하게 잡았습니다','계약 해지하면 계약금에 위약금까지 받습니다',
'분쟁 시 관할은 저희 지역 법원으로 속였습니다','소송은 무조건 저희 동네에서 합니다']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['견적 항목별로 안내드립니다','항목을 나눠서 설명드립니다','평 단가 안내드립니다','㎡ 단가 안내드립니다','면적 24평입니다','면적 79㎡입니다',
'옵션 항목 안내드립니다','기본 포함 항목 안내드립니다','무료 상담 안내드립니다','무료 견적 안내드립니다',
'할인율 10% 적용했습니다','정가 안내드립니다','다른 업체와 비교해 보세요','비교 견적 받아보세요',
'공사 기간 7일 예상합니다','작업 일수 안내드립니다','인력 5명 투입합니다','작업 인원 안내드립니다',
'장비 사용료 안내드립니다','사다리차 비용 안내드립니다','운반비 안내드립니다','양중 작업 안내드립니다',
'철거 범위 안내드립니다','폐기물 양 안내드립니다','폐기물 3톤 예상합니다','자재 수량 안내드립니다','타일 수량 계산했습니다',
'남은 자재는 손님께 드립니다','하자 책임 안내드립니다','하자보증 기간 안내드립니다',
'계약 해지 조건 안내드립니다','위약금 조건 설명드립니다','분쟁 시 관할 법원 안내드립니다',
'원가무인카페 현장','마진셀프사진관 현장','하한파티룸 현장','원가스터디룸 현장','마진애견카페 현장','원가만화카페 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다
for (const w of ['원가무인카페 200만원','마진셀프사진관 200만원','하한파티룸 200만원']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액 차단: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '항목 쪼개기, 정가 조작합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '정가 조작 30만원' }, k);
  ok(!JSON.stringify(m).includes('정가 조작') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가무인카페 현장 101호' }, k);
  ok(mPlace.site.includes('원가무인카페') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가무인카페 현장 오탐 없음');
  ok(showModelLeaks({ client: '항목 쪼개', site: '기 현장' }).length > 0,
    '보여주기 항목 쪼개기 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '단위 바꿔', site: '치기 현장' }).length > 0,
    '보여주기 단위 바꿔치기 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '정가 조', site: '작 현장' }).length > 0,
    '보여주기 정가 조작 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '무료 위', site: '장 현장' }).length > 0,
    '보여주기 무료 위장 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 항목 확인하고 전화 주세요',
    '010-1234-5678 단위 확인하고 문자 주세요',
    '010-1234-5678 옵션 확인하고 전화 주세요',
    '010-1234-5678 정가 확인하고 문자 주세요',
    '010-1234-5678 기간 확인하고 전화 주세요',
    '010-1234-5678 수량 확인하고 문자 주세요',
    '010-1234-5678 위약금 확인하고 전화 주세요',
    '010-1234-5678 관할 확인하고 문자 주세요',
    '견적 상담 010-1234-5678', '항목 상담 010-1234-5678',
    '옵션 상담 010-1234-5678', '기간 상담 010-1234-5678',
    '수량 상담 010-1234-5678', '하자 상담 010-1234-5678',
    '철거 상담 010-1234-5678', '해체 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['항목 쪼개기 010-1234-5678',
    '단위 바꿔치기 010-1234-5678', '무료 위장 010-1234-5678',
    '정가 조작 010-1234-5678', '비교견적 조작 010-1234-5678',
    '기간 부풀리기 010-1234-5678', '수량 과장 010-1234-5678',
    '위약금 속임 010-1234-5678',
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
  for (const account of ['항목 쪼개기 농협 123-4567-8901-23',
    '단위 바꿔치기 농협 123-4567-8901-23',
    '무료 위장 농협 123-4567-8901-23',
    '정가 조작 농협 123-4567-8901-23',
    '비교견적 조작 농협 123-4567-8901-23',
    '기간 부풀리기 농협 123-4567-8901-23',
    '인력 부풀리기 농협 123-4567-8901-23',
    '수량 과장 농협 123-4567-8901-23',
    '위약금 속임 농협 123-4567-8901-23',
    '관할 속임 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 item-split·항목 쪼개기 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'item-split' },
    { type: 'unit-trick' }, { type: 'option-fake' },
    { type: 'free-fake' }, { type: 'list-price-fake' },
    { type: 'compare-fake' }, { type: 'period-padding' },
    { type: 'crew-padding' }, { type: 'double-charge' },
    { type: 'leftover-material' }, { type: 'defect-avoid' },
    { type: 'penalty-trick' }, { type: 'jurisdiction-trick' },
    { itemSplitAmount: 30 },
    { item: '항목 쪼개기' }, { item: '단위 바꿔치기' },
    { item: '무료 위장' }, { item: '정가 조작' },
    { item: '기간 부풀리기' }, { item: '수량 과장' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '항목 안내' }, { item: '단위 안내' },
    { item: '옵션 안내' }, { item: '기간 안내' },
    { item: '수량 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1093-v504 ${n} checks ok`);
