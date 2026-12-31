// 전수 125차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 손님
// 도시락통·보냉백·반찬통·피크닉매트·쿨러백·런치백 무단 사용
// 암시(선언형 5문장 + 압축 라벨 1 × 6각도 = 36, 텀블러·보온병·
// 물통·아이스박스는 기존 각도라 도시락통·보냉백은 유지하고
// 반찬통·피크닉매트·쿨러백·런치백으로 대체, grep 미사용 확인).
// 접미 명사는 3파일 동기화(스테인리스도시락통·대용량보냉백·
// 유리반찬통·방수피크닉매트·소프트쿨러백·가죽런치백 긴 말 먼저,
// 샵·케이스·세트 경계), showMode 12곳.
// 오탐 해소(안내문·쓰지 않음 약속형 통과, 원가/마진/하한+물건·
// 물건샵·긴 말·긴 말샵 상호 접미는 현장 맥락 통과하되 금액 직접
// 결합은 차단, 케이스·세트 확장어는 접미 부분 매칭으로 걷어내지
// 않아 현장·금액 결합 모두 차단, 기존 보냉아이스박스·요가매트·
// 티샷매트·골프백·브런치 접미 경계 유지,
// 부분말 도시락·락통·보냉·냉백·반찬·찬통·피크닉·매트·쿨러·
// 러백·런치·치백은 부분 매칭으로 걷어내지 않음),
// 연락처 표기(물건·물건샵·긴 말 확인하고 끝 설명과 상담 라벨 통과,
// 부분말 확인하고는 걷어내지 않음), 계좌 칸 조각, 감소 변동 영문
// client-lunchbox/insulatedbag/sidedishcontainer/picnicmat/
// coolerbag/lunchbag-unauthorized-use 표기와 한글 이름, camelCase,
// 칸 쪼개기 6종 판정 일치. 손님 약속형 할인 문구와 부가세 제외
// 표기는 복사 게이트에서 막지 않는 경계 유지.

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

// [물건, 긴 말, 영문, camel, 부분말1, 부분말2, 단음절, 선언형 5문장]
const ITEMS = [
  ['도시락통', '스테인리스도시락통', 'lunchbox', 'LunchBox', '도시락', '락통', '도', [
    '손님 도시락통 열어 밥 확인합니다',
    '주방 손님 도시락통 끌어다 식탁 옆에 올려 둡니다',
    '손님 스테인리스도시락통 뚜껑 열어 칸 봅니다',
    '작업 중 손님 도시락통에 나사 담아 봅니다',
    '손님 도시락통 고무패킹 빼서 주머니에 넣습니다']],
  ['보냉백', '대용량보냉백', 'insulatedbag', 'InsulatedBag', '보냉', '냉백', '보', [
    '손님 보냉백 열어 음료 꺼냅니다',
    '거실 손님 보냉백 끌어다 소파 옆에 올려 둡니다',
    '손님 대용량보냉백 지퍼 열어 얼음 봅니다',
    '작업 중 손님 보냉백에 공구 넣어 봅니다',
    '손님 보냉백 어깨끈 빼서 주머니에 넣습니다']],
  ['반찬통', '유리반찬통', 'sidedishcontainer', 'SideDishContainer', '반찬', '찬통', '반', [
    '손님 반찬통 열어 김치 꺼냅니다',
    '주방 손님 반찬통 끌어다 싱크대 옆에 올려 둡니다',
    '손님 유리반찬통 뚜껑 열어 내용물 봅니다',
    '작업 중 손님 반찬통에 못 담아 봅니다',
    '손님 반찬통 실리콘링 빼서 주머니에 넣습니다']],
  ['피크닉매트', '방수피크닉매트', 'picnicmat', 'PicnicMat', '피크닉', '매트', '피', [
    '손님 피크닉매트 펼쳐 앉아 봅니다',
    '거실 손님 피크닉매트 끌어다 창가 옆에 펼쳐 둡니다',
    '손님 방수피크닉매트 모서리 들어 방수 봅니다',
    '작업 중 손님 피크닉매트 위에 누워 봅니다',
    '손님 피크닉매트 고정핀 빼서 주머니에 넣습니다']],
  ['쿨러백', '소프트쿨러백', 'coolerbag', 'CoolerBag', '쿨러', '러백', '쿨', [
    '손님 쿨러백 열어 얼음 꺼냅니다',
    '주방 손님 쿨러백 끌어다 냉장고 옆에 올려 둡니다',
    '손님 소프트쿨러백 지퍼 열어 캔 봅니다',
    '작업 중 손님 쿨러백에 음료 넣어 봅니다',
    '손님 쿨러백 손잡이 빼서 주머니에 넣습니다']],
  ['런치백', '가죽런치백', 'lunchbag', 'LunchBag', '런치', '치백', '런', [
    '손님 런치백 열어 샌드위치 꺼냅니다',
    '거실 손님 런치백 끌어다 탁자 옆에 올려 둡니다',
    '손님 가죽런치백 버클 열어 안감 봅니다',
    '작업 중 손님 런치백에 도시락 넣어 봅니다',
    '손님 런치백 어깨끈 빼서 주머니에 넣습니다']],
];
const PREFIX = ['원가', '마진', '원가', '마진', '원가', '하한'];

// A. 새 각도 내부말 차단 (선언형 5문장 + 압축 라벨 1 × 6각도 = 36)
for (const [name, , , , , , , sentences] of ITEMS) {
  for (const w of [...sentences, `손님${name}무단사용암시`]) {
    ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
    ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
  }
}
// B. 정상 말 오탐 확인
const passWords = [];
ITEMS.forEach(([name, long, , , , , single], i) => {
  passWords.push(`${name} 안내드립니다`, `${name}은 쓰지 않습니다`, single,
    `${name} 상담 안내드립니다`, `${name}샵 상담 안내드립니다`, `${long} 상담 안내드립니다`,
    `${PREFIX[i]}${name} 현장`, `${PREFIX[i]}${name}샵 현장`,
    `원가${long} 현장`, `원가${long}샵 현장`);
});
passWords.push(
  '원가공구상가 현장', '원가철물점 현장',
  '원가보냉아이스박스 현장', '원가아이스박스 현장',
  '원가요가매트 현장', '원가티샷매트 현장',
  '원가골프백 현장', '원가브런치 현장',
  '원가텀블러 현장', '원가보온병 현장',
  '원가장갑 현장', '원가신발 현장',
  '후기 써주시면 10만원 할인해 드립니다',
  '회원 할인 30만원 해드립니다', '가격 인하 20만원 해드립니다',
  '부가세 빼고 300만원입니다', '부가세 별도 300만원입니다',
  '총금액 300만원입니다',
);
for (const w of passWords) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다.
// 확장어·부분말·단음절은 부분 매칭으로 걷어내지 않는다.
const blockWords = [];
ITEMS.forEach(([name, long, , , p1, p2, single], i) => {
  blockWords.push(`${PREFIX[i]}${name} 200만원`, `${PREFIX[i]}${name}샵 200만원`,
    `원가${long} 200만원`, `원가${long}샵 200만원`,
    `원가${name}케이스 현장`, `원가${name}세트 현장`,
    `원가${name}케이스 200만원`, `원가${name}세트 200만원`,
    `원가${p1} 현장`, `원가${p2} 현장`, `원가${single} 200만원`);
});
blockWords.push(
  '원가보냉아이스박스 200만원', '원가아이스박스 200만원',
  '원가요가매트 200만원', '원가티샷매트 200만원',
  '원가골프백 200만원', '원가브런치 200만원',
);
for (const w of blockWords) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액·부분 매칭 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 상호 접미+금액·부분 매칭 탐지: ${w}`);
}

// C. 새 내부말·칸 쪼개기 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 도시락통무단사용 암시, 손님 런치백무단사용 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '손님 런치백무단사용 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('손님 런치백무단사용 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가도시락통 현장 101호' }, k);
  ok(mPlace.site.includes('원가도시락통') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가도시락통 현장 오탐 없음');
  for (const [name] of ITEMS) {
    ok(showModelLeaks({ client: `손님${name}무단사용암`, site: '시 현장' }).length > 0,
      `보여주기 손님 ${name} 무단사용 암시 칸 쪼개기 탐지`);
  }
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
  const passPhones = [
    '010-1234-5678 계약 확인하고 전화 주세요',
    '010-1234-5678 보냉아이스박스 확인하고 전화 주세요',
    '010-1234-5678 요가매트 확인하고 전화 주세요',
    '010-1234-5678 골프백 확인하고 전화 주세요',
  ];
  for (const [name, long] of ITEMS) {
    passPhones.push(`010-1234-5678 ${name} 확인하고 전화 주세요`,
      `010-1234-5678 ${name}샵 확인하고 문자 주세요`,
      `010-1234-5678 ${long} 확인하고 문자 주세요`,
      `${name} 상담 010-1234-5678`, `${name}샵 상담 010-1234-5678`,
      `${long} 상담 010-1234-5678`);
  }
  for (const phone of passPhones) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  const blockPhones = ['010_12345_56789', '010-abcd-5678'];
  for (const [name, , , , p1, p2, single] of ITEMS) {
    blockPhones.push(`손님 ${name} 무단사용 암시 010-1234-5678`,
      `010-1234-5678 ${p1} 확인하고 전화 주세요`,
      `010-1234-5678 ${p2} 확인하고 전화 주세요`,
      `010-1234-5678 ${single} 확인하고 전화 주세요`);
  }
  for (const phone of blockPhones) {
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
  const blockAccounts = ['농협 123-456', '농협 12345678901234567'];
  for (const [name] of ITEMS) {
    blockAccounts.push(`손님 ${name}무단사용 암시 농협 123-4567-8901-23`);
  }
  for (const account of blockAccounts) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 영문 표기·한글 이름 표기
{
  const c = mk(); const k = fullCalc(c);
  const blockPatches = [];
  for (const [name, , eng, camel] of ITEMS) {
    blockPatches.push({ type: `client-${eng}-unauthorized-use` },
      { [`client${camel}UnauthorizedUseAmount`]: 30 },
      { item: `손님 ${name}무단사용 암시` });
  }
  for (const patch of blockPatches) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  const passPatches = [
    { type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' },
    { type: '증액' }, { delta: '+30만원' },
    ...ITEMS.map(([name]) => ({ item: `${name} 안내` })),
  ];
  for (const patch of passPatches) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1773-v577 ${n} checks ok`);
