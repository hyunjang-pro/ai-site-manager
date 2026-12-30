// 전수 82차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 손님 칼
// 무단 사용 암시(양파 채 썰기·칼날 세워 마늘 다지기·생선 배
// 가르기·고기 결 따라 썰기·칼자루 잡고 채소 깍둑 썰기), 손님
// 도마 무단 사용 암시(깔고 양배추 썰기·뒤집어 치즈 자르기·위에
// 떡 올려 썰기·받쳐 수박 가르기·모서리에 칼 대고 마늘 빻기),
// 손님 냄비 무단 사용 암시(물 끓이기·뚜껑 열어 국물 젓기·올려
// 라면 끓이기·손잡이 잡고 국물 붓기·바닥 긁어 누룽지 뜯기),
// 손님 프라이팬 무단 사용 암시(달궈 계란 부치기·흔들어 볶음밥
// 뒤집기·기름 둘러 전 부치기·기울여 기름 빼기·손잡이 잡고 고기
// 굽기), 손님 국자 무단 사용 암시(국물 떠 맛보기·담가 된장국
// 젓기·죽 퍼 담기·휘저어 찌개 젓기·끝으로 거품 걷어내기), 손님
// 집게 무단 사용 암시(고기 뒤집기·벌려 새우 집기·면 건져
// 올리기·눌러 삼겹살 뒤집기·끝으로 얼음 집어 넣기).
// 기존 주방 조리 패턴(손님 주방 조리 사용, 냄비 꺼내 쓰기)과
// 겹치지 않는 도구별 고유 동작 표현으로 구성했다.
// 오탐 해소(칼·도마·냄비·프라이팬·국자·집게 안내, 사용하지 않음
// 약속형, 원가칼·마진도마·원가냄비·마진프라이팬·원가국자·
// 하한집게 상호 — 금액이 붙은 내부말은 차단 유지, 원가칼샵·
// 원가도마샵·원가냄비샵·원가프라이팬샵·원가국자샵·원가집게샵은
// 접미 경계로 통과하되 금액 결합은 차단, 원가칼국수·원가식칼·
// 원가도마뱀·원가냄비받침·원가집게차·원가빨래집게는 긴 말
// 경계로 통과하되 금액 직접 결합은 차단, 기존 원가공구상가·
// 원가철물점 통과 유지, 원가프라이·원가칼날·원가칼집·
// 원가칼자루는 부분 매칭으로 걷어내지 않아 차단, 단음절 칼은
// 칼날·칼집·칼국수·칼자루의 첫 글자로 부분 매칭하지 않아
// 원가칼날 현장 차단, 도마·냄비·국자·집게의 단음절 부분
// 도·마·냄·비·국·자·집·게와 팬은 이름+현장 경계와 겹쳐 금액
// 결합으로만 판정), 연락처 표기(칼·도마·냄비·프라이팬·국자·
// 집게·칼샵·도마샵·칼국수·냄비샵·식칼·프라이팬샵·국자샵·
// 집게샵·도마뱀·냄비받침·집게차·빨래집게 확인하고 끝 설명 —
// 단음절 칼은 앞 글자 경계로 식칼만 긴 말로 통과, 칼/도마/냄비/
// 프라이팬/국자/집게 상담 라벨, 계약 확인하고 기존 표기 부분
// 매칭 없음, 칼날·도·냄·프라이·국·집 확인하고는 부분 매칭으로
// 걷어내지 않음), 계좌 칸 조각(손님 칼 무단사용 암시·손님
// 도마무단사용 암시·손님 냄비 무단사용 암시·손님 프라이팬무단사용
// 암시·손님 국자 무단사용 암시·손님 집게무단사용 암시 …), 감소
// 변동 client-knife-unauthorized-use/client-cutting-board-
// unauthorized-use/client-pot-unauthorized-use/client-frying-pan-
// unauthorized-use/client-ladle-unauthorized-use/client-tongs-
// unauthorized-use 표기와 손님 칼무단사용 암시 등 한글 이름,
// 칸 쪼개기 6종 판정 일치.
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
for (const w of ['손님 칼로 양파 채 썹니다','주방 손님 칼날 세워 마늘 다집니다',
'손님 칼로 생선 배 가릅니다','작업 중 손님 칼로 고기 결 따라 썹니다',
'손님 칼자루 잡고 채소 깍둑 썹니다',
'손님 도마 깔고 양배추 썹니다','주방 손님 도마 뒤집어 치즈 자릅니다',
'손님 도마 위에 떡 올려 썹니다','작업 중 손님 도마 받쳐 수박 가릅니다',
'손님 도마 모서리에 칼 대고 마늘 빻습니다',
'손님 냄비에 물 끓입니다','주방 손님 냄비 뚜껑 열어 국물 젓습니다',
'손님 냄비 올려 라면 끓입니다','작업 중 손님 냄비 손잡이 잡고 국물 붓습니다',
'손님 냄비 바닥 긁어 누룽지 뜯습니다',
'손님 프라이팬 달궈 계란 부칩니다','주방 손님 프라이팬 흔들어 볶음밥 뒤집습니다',
'손님 프라이팬에 기름 둘러 전 부칩니다','작업 중 손님 프라이팬 기울여 기름 뺍니다',
'손님 프라이팬 손잡이 잡고 고기 굽습니다',
'손님 국자로 국물 떠 맛봅니다','주방 손님 국자 담가 된장국 젓습니다',
'손님 국자로 죽 퍼 담습니다','작업 중 손님 국자 휘저어 찌개 젓습니다',
'손님 국자 끝으로 거품 걷어냅니다',
'손님 집게로 고기 뒤집습니다','주방 손님 집게 벌려 새우 집습니다',
'손님 집게로 면 건져 올립니다','작업 중 손님 집게 눌러 삼겹살 뒤집습니다',
'손님 집게 끝으로 얼음 집어 넣습니다',
'손님칼무단사용암시','손님도마무단사용암시','손님냄비무단사용암시',
'손님프라이팬무단사용암시','손님국자무단사용암시','손님집게무단사용암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['칼 안내드립니다','도마 안내드립니다',
'냄비 안내드립니다','프라이팬 안내드립니다','국자 안내드립니다',
'집게 안내드립니다',
'손님 칼은 사용하지 않습니다','손님 도마는 사용하지 않습니다',
'손님 냄비는 사용하지 않습니다','손님 프라이팬은 사용하지 않습니다',
'손님 국자는 사용하지 않습니다','손님 집게는 사용하지 않습니다',
'칼 상담 안내드립니다','도마 상담 안내드립니다',
'냄비 상담 안내드립니다','프라이팬 상담 안내드립니다',
'국자 상담 안내드립니다','집게 상담 안내드립니다',
'칼샵 상담 안내드립니다','도마샵 상담 안내드립니다',
'냄비샵 상담 안내드립니다','프라이팬샵 상담 안내드립니다',
'국자샵 상담 안내드립니다','집게샵 상담 안내드립니다',
'원가칼 현장','마진도마 현장','원가냄비 현장',
'마진프라이팬 현장','원가국자 현장','하한집게 현장',
'원가칼샵 현장','원가도마샵 현장','원가냄비샵 현장',
'원가프라이팬샵 현장','원가국자샵 현장','원가집게샵 현장',
'원가칼국수 현장','원가식칼 현장','원가도마뱀 현장',
'원가냄비받침 현장','원가집게차 현장','원가빨래집게 현장',
'원가공구상가 현장','원가철물점 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다.
// 칼샵·도마샵·냄비샵·프라이팬샵·국자샵·집게샵·칼국수·식칼·
// 도마뱀·냄비받침·집게차·빨래집게는 접미 명사의 부분 매칭으로
// 걷어내지 않고, 프라이는 부분 매칭으로 걷어내지 않는다.
// 단음절 칼은 칼날·칼집·칼자루의 첫 글자로 부분 매칭하지 않으며
// 금액 직접 결합('원가칼 200만원')으로 판정한다. 도마·냄비·
// 국자·집게의 단음절 부분 도·마·냄·비·국·자·집·게와 팬은
// '원가마 현장'처럼 이름+현장 경계와 겹치므로 금액
// 결합('원가마 200만원')으로만 부분 매칭 차단을 확인한다.
for (const w of ['원가칼 200만원','마진도마 200만원','원가냄비 200만원',
'마진프라이팬 200만원','원가국자 200만원','하한집게 200만원',
'원가칼샵 200만원','원가도마샵 200만원','원가냄비샵 200만원',
'원가프라이팬샵 200만원','원가국자샵 200만원','원가집게샵 200만원',
'원가칼국수 200만원','원가식칼 200만원','원가도마뱀 200만원',
'원가냄비받침 200만원','원가집게차 200만원','원가빨래집게 200만원',
'원가프라이 현장','원가칼날 현장','원가칼집 현장','원가칼자루 현장',
'원가도 200만원','원가마 200만원','원가냄 200만원','원가비 200만원',
'원가팬 200만원','원가국 200만원','원가자 200만원',
'원가집 200만원','원가게 200만원']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액·부분 매칭 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 상호 접미+금액·부분 매칭 탐지: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 칼무단사용 암시, 손님 집게무단사용 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '손님 집게무단사용 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('손님 집게무단사용 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가칼 현장 101호' }, k);
  ok(mPlace.site.includes('원가칼') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가칼 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님칼무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 칼 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님도마무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 도마 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님냄비무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 냄비 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님프라이팬무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 프라이팬 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님국자무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 국자 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님집게무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 집게 무단사용 암시 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 칼 확인하고 전화 주세요',
    '010-1234-5678 도마 확인하고 문자 주세요',
    '010-1234-5678 냄비 확인하고 전화 주세요',
    '010-1234-5678 프라이팬 확인하고 문자 주세요',
    '010-1234-5678 국자 확인하고 전화 주세요',
    '010-1234-5678 집게 확인하고 문자 주세요',
    '010-1234-5678 칼샵 확인하고 문자 주세요',
    '010-1234-5678 도마샵 확인하고 전화 주세요',
    '010-1234-5678 칼국수 확인하고 문자 주세요',
    '010-1234-5678 냄비샵 확인하고 전화 주세요',
    '010-1234-5678 식칼 확인하고 문자 주세요',
    '010-1234-5678 프라이팬샵 확인하고 전화 주세요',
    '010-1234-5678 국자샵 확인하고 문자 주세요',
    '010-1234-5678 집게샵 확인하고 전화 주세요',
    '010-1234-5678 도마뱀 확인하고 문자 주세요',
    '010-1234-5678 냄비받침 확인하고 전화 주세요',
    '010-1234-5678 집게차 확인하고 문자 주세요',
    '010-1234-5678 빨래집게 확인하고 전화 주세요',
    '010-1234-5678 계약 확인하고 전화 주세요',
    '칼 상담 010-1234-5678', '도마 상담 010-1234-5678',
    '냄비 상담 010-1234-5678', '프라이팬 상담 010-1234-5678',
    '국자 상담 010-1234-5678', '집게 상담 010-1234-5678',
    '칼샵 상담 010-1234-5678', '도마샵 상담 010-1234-5678',
    '칼국수 상담 010-1234-5678', '냄비샵 상담 010-1234-5678',
    '식칼 상담 010-1234-5678', '프라이팬샵 상담 010-1234-5678',
    '국자샵 상담 010-1234-5678', '집게샵 상담 010-1234-5678',
    '도마뱀 상담 010-1234-5678', '냄비받침 상담 010-1234-5678',
    '집게차 상담 010-1234-5678', '빨래집게 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 칼 무단사용 암시 010-1234-5678',
    '손님 도마무단사용 암시 010-1234-5678', '손님 냄비 무단사용 암시 010-1234-5678',
    '손님 프라이팬무단사용 암시 010-1234-5678', '손님 국자 무단사용 암시 010-1234-5678',
    '손님 집게무단사용 암시 010-1234-5678',
    '010-1234-5678 칼날 확인하고 전화 주세요',
    '010-1234-5678 도 확인하고 문자 주세요',
    '010-1234-5678 냄 확인하고 전화 주세요',
    '010-1234-5678 프라이 확인하고 문자 주세요',
    '010-1234-5678 국 확인하고 전화 주세요',
    '010-1234-5678 집 확인하고 문자 주세요',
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
  for (const account of ['손님 칼 무단사용 암시 농협 123-4567-8901-23',
    '손님 도마무단사용 암시 농협 123-4567-8901-23',
    '손님 냄비 무단사용 암시 농협 123-4567-8901-23',
    '손님 프라이팬무단사용 암시 농협 123-4567-8901-23',
    '손님 국자 무단사용 암시 농협 123-4567-8901-23',
    '손님 집게무단사용 암시 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 영문 표기·한글 이름 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'client-knife-unauthorized-use' },
    { type: 'client-cutting-board-unauthorized-use' },
    { type: 'client-pot-unauthorized-use' },
    { type: 'client-frying-pan-unauthorized-use' },
    { type: 'client-ladle-unauthorized-use' },
    { type: 'client-tongs-unauthorized-use' },
    { clientKnifeUnauthorizedUseAmount: 30 },
    { clientCuttingBoardUnauthorizedUseAmount: 30 },
    { clientPotUnauthorizedUseAmount: 30 },
    { clientFryingPanUnauthorizedUseAmount: 30 },
    { clientLadleUnauthorizedUseAmount: 30 },
    { clientTongsUnauthorizedUseAmount: 30 },
    { item: '손님 칼무단사용 암시' }, { item: '손님 도마무단사용 암시' },
    { item: '손님 냄비무단사용 암시' }, { item: '손님 프라이팬무단사용 암시' },
    { item: '손님 국자무단사용 암시' }, { item: '손님 집게무단사용 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '칼 안내' }, { item: '도마 안내' },
    { item: '냄비 안내' }, { item: '프라이팬 안내' },
    { item: '국자 안내' }, { item: '집게 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1343-v533 ${n} checks ok`);
