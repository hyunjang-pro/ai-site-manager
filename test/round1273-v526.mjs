// 전수 75차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 손님 보드게임
// 무단 사용 암시(보드게임 꺼내 놀기·펼쳐 한 판·빌려 나가기·말 옮겨
// 놀기·상자 열어 카드 꺼내기), 손님 게임기 무단 사용 암시(게임기 켜고
// 놀기·게임패드 들어 게임·빌려 나가기·휴대용 게임기 꺼내 놀기·충전해
// 놀기), 손님 향초·디퓨저 무단 사용 암시(향초 켜고 냄새 맡기·디퓨저
// 열어 향 맡기·향초 빌려 나가기·디퓨저 스틱 꽂아 사용·향초에 불 붙여
// 켜기), 손님 액자·그림 무단 이동·열람 암시(액자 내려 뒤집어 보기·그림
// 떼어 옮겨 두기·액자 빌려 나가기·그림 들어 가까이 보기·액자 열어 사진
// 꺼내 보기), 손님 가습기·공기청정기 무단 사용 암시(가습기 켜고 사용·
// 공기청정기 틀어 놓고 쉬기·가습기 빌려 나가기·공기청정기 풍량 올려
// 사용·가습기에 물 채워 켜기), 손님 로봇청소기 무단 사용 암시(로봇
// 청소기 돌려 청소·켜고 사용·빌려 나가기·충전해 돌리기·앱 열어 조종),
// 오탐 해소(보드게임·게임기·향초·디퓨저·액자·그림·가습기·공기청정기·
// 로봇청소기 안내, 사용하지 않음·켜지 않음·옮기지 않음·돌리지 않음
// 약속형, 원가보드게임·원가게임기·마진향초·하한디퓨저·원가액자·마진
// 그림·하한가습기·원가공기청정기·마진로봇청소기 상호 — 금액이 붙은
// 내부말은 차단 유지, 원가보드게임카페·원가향초공방·원가액자공방·
// 원가그림책방은 접미 경계로 통과하되 금액 결합은 차단, 원가그림자는
// 그림으로 부분 매칭하지 않아 차단), 연락처 표기(보드게임·게임기·향초·
// 디퓨저·액자·그림·가습기·공기청정기·로봇청소기·보드게임카페·향초공방·
// 액자공방·그림책방 확인하고 끝 설명, 보드게임/게임기/향초/디퓨저/액자/
// 그림/가습기/공기청정기/로봇청소기 상담 라벨, 계약 확인하고 기존 표기
// 부분 매칭 없음, 그림자 확인하고는 부분 매칭으로 걷어내지 않음), 계좌
// 칸 조각(손님 보드게임 무단사용 암시·손님 게임기무단사용 암시·손님
// 향초디퓨저 무단사용 암시·손님 액자그림무단이동열람 암시·손님
// 가습기공기청정기무단사용 암시·손님 로봇청소기무단사용 암시 …), 감소
// 변동 client-board-game-unauthorized-use/client-game-console-
// unauthorized-use/client-scented-candle-diffuser-unauthorized-use/
// client-frame-picture-unauthorized-move-view/client-humidifier-air-
// purifier-unauthorized-use/client-robot-vacuum-unauthorized-use 표기와
// 손님 보드게임무단사용 암시·손님 향초디퓨저무단사용 암시·손님
// 액자그림무단이동열람 암시·손님 로봇청소기무단사용 암시 이름, 칸
// 쪼개기 3곳 판정 일치.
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
for (const w of ['손님 보드게임 몰래 꺼내 놉니다',
'거실 손님 보드게임 펼쳐 한 판 합니다',
'손님 보드게임 빌려 들고 나갑니다',
'작업 중 손님 보드게임 말 옮겨 놉니다',
'손님 보드게임 상자 열어 카드 꺼냅니다',
'손님 게임기 몰래 켜고 놉니다','거실 손님 게임패드 들어 게임합니다',
'손님 게임기 빌려 들고 나갑니다',
'작업 중 손님 휴대용 게임기 꺼내 놉니다',
'손님 게임기 충전해 계속 놉니다',
'손님 향초 몰래 켜고 냄새 맡습니다','화장대 손님 디퓨저 열어 향 맡습니다',
'손님 향초 빌려 들고 나갑니다','작업 중 손님 디퓨저 스틱 꽂아 사용합니다',
'손님 향초에 불 붙여 켭니다',
'손님 액자 몰래 내려 뒤집어 봅니다','벽 손님 그림 떼어 옮겨 둡니다',
'손님 액자 빌려 들고 나갑니다','작업 중 손님 그림 들어 가까이 봅니다',
'손님 액자 열어 사진 꺼내 봅니다',
'손님 가습기 몰래 켜고 사용합니다','거실 손님 공기청정기 틀어 놓고 쉽니다',
'손님 가습기 빌려 들고 나갑니다','작업 중 손님 공기청정기 풍량 올려 사용합니다',
'손님 가습기에 물 채워 켭니다',
'손님 로봇청소기 몰래 돌려 청소합니다','거실 손님 로봇청소기 켜고 사용합니다',
'손님 로봇청소기 빌려 들고 나갑니다','작업 중 손님 로봇청소기 충전해 돌립니다',
'손님 로봇청소기 앱 열어 조종합니다',
'손님보드게임무단사용암시','손님게임기무단사용암시','손님향초디퓨저무단사용암시',
'손님액자그림무단이동열람암시','손님가습기공기청정기무단사용암시','손님로봇청소기무단사용암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['보드게임 안내드립니다','게임기 안내드립니다',
'향초 안내드립니다','디퓨저 안내드립니다','액자 안내드립니다',
'그림 안내드립니다','가습기 안내드립니다','공기청정기 안내드립니다',
'로봇청소기 안내드립니다',
'손님 보드게임은 사용하지 않습니다','손님 게임기는 사용하지 않습니다',
'손님 향초는 켜지 않습니다','손님 디퓨저는 사용하지 않습니다',
'손님 액자는 옮기지 않습니다','손님 그림은 옮기지 않습니다',
'손님 가습기는 켜지 않습니다','손님 공기청정기는 켜지 않습니다',
'손님 로봇청소기는 돌리지 않습니다',
'보드게임 상담 안내드립니다','게임기 상담 안내드립니다',
'향초 상담 안내드립니다','디퓨저 상담 안내드립니다',
'액자 상담 안내드립니다','그림 상담 안내드립니다',
'가습기 상담 안내드립니다','공기청정기 상담 안내드립니다',
'로봇청소기 상담 안내드립니다',
'보드게임카페 상담 안내드립니다','향초공방 상담 안내드립니다',
'액자공방 상담 안내드립니다','그림책방 상담 안내드립니다',
'원가보드게임 현장','원가게임기 현장','마진향초 현장',
'하한디퓨저 현장','원가액자 현장','마진그림 현장',
'하한가습기 현장','원가공기청정기 현장','마진로봇청소기 현장',
'원가보드게임카페 현장','원가향초공방 현장','원가액자공방 현장','원가그림책방 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다.
// 보드게임카페·향초공방·액자공방·그림책방은 접미 명사의 부분 매칭으로
// 걷어내지 않고, 그림자는 그림으로 걷어내지 않는다.
for (const w of ['원가보드게임 200만원','원가게임기 200만원','마진향초 200만원',
'하한디퓨저 200만원','원가액자 200만원','마진그림 200만원',
'하한가습기 200만원','원가공기청정기 200만원','마진로봇청소기 200만원',
'원가보드게임카페 200만원','원가향초공방 200만원','원가액자공방 200만원','원가그림책방 200만원',
'원가그림자 현장']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액·부분 매칭 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 상호 접미+금액·부분 매칭 탐지: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 보드게임무단사용 암시, 손님 로봇청소기무단사용 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '손님 로봇청소기무단사용 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('손님 로봇청소기무단사용 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가로봇청소기 현장 101호' }, k);
  ok(mPlace.site.includes('원가로봇청소기') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가로봇청소기 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님보드게임무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 보드게임 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님게임기무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 게임기 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님향초디퓨저무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 향초디퓨저 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님액자그림무단이동열람암', site: '시 현장' }).length > 0,
    '보여주기 손님 액자그림 무단이동열람 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님가습기공기청정기무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 가습기공기청정기 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님로봇청소기무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 로봇청소기 무단사용 암시 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 보드게임 확인하고 전화 주세요',
    '010-1234-5678 게임기 확인하고 문자 주세요',
    '010-1234-5678 향초 확인하고 전화 주세요',
    '010-1234-5678 디퓨저 확인하고 문자 주세요',
    '010-1234-5678 액자 확인하고 전화 주세요',
    '010-1234-5678 그림 확인하고 문자 주세요',
    '010-1234-5678 가습기 확인하고 전화 주세요',
    '010-1234-5678 공기청정기 확인하고 문자 주세요',
    '010-1234-5678 로봇청소기 확인하고 전화 주세요',
    '010-1234-5678 보드게임카페 확인하고 문자 주세요',
    '010-1234-5678 향초공방 확인하고 전화 주세요',
    '010-1234-5678 액자공방 확인하고 문자 주세요',
    '010-1234-5678 그림책방 확인하고 전화 주세요',
    '010-1234-5678 계약 확인하고 전화 주세요',
    '보드게임 상담 010-1234-5678', '게임기 상담 010-1234-5678',
    '향초 상담 010-1234-5678', '디퓨저 상담 010-1234-5678',
    '액자 상담 010-1234-5678', '그림 상담 010-1234-5678',
    '가습기 상담 010-1234-5678', '공기청정기 상담 010-1234-5678',
    '로봇청소기 상담 010-1234-5678',
    '보드게임카페 상담 010-1234-5678', '향초공방 상담 010-1234-5678',
    '액자공방 상담 010-1234-5678', '그림책방 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 보드게임 무단사용 암시 010-1234-5678',
    '손님 게임기무단사용 암시 010-1234-5678', '손님 향초디퓨저 무단사용 암시 010-1234-5678',
    '손님 액자그림무단이동열람 암시 010-1234-5678', '손님 가습기공기청정기무단사용 암시 010-1234-5678',
    '손님 로봇청소기무단사용 암시 010-1234-5678',
    '010-1234-5678 그림자 확인하고 전화 주세요',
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
  for (const account of ['손님 보드게임 무단사용 암시 농협 123-4567-8901-23',
    '손님 게임기무단사용 암시 농협 123-4567-8901-23',
    '손님 향초디퓨저 무단사용 암시 농협 123-4567-8901-23',
    '손님 액자그림무단이동열람 암시 농협 123-4567-8901-23',
    '손님 가습기공기청정기무단사용 암시 농협 123-4567-8901-23',
    '손님 로봇청소기무단사용 암시 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 client-board-game-unauthorized-use·손님 보드게임무단사용 암시 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'client-board-game-unauthorized-use' },
    { type: 'client-game-console-unauthorized-use' },
    { type: 'client-scented-candle-diffuser-unauthorized-use' },
    { type: 'client-frame-picture-unauthorized-move-view' },
    { type: 'client-humidifier-air-purifier-unauthorized-use' },
    { type: 'client-robot-vacuum-unauthorized-use' },
    { clientBoardGameUnauthorizedUseAmount: 30 },
    { clientGameConsoleUnauthorizedUseAmount: 30 },
    { clientScentedCandleDiffuserUnauthorizedUseAmount: 30 },
    { clientFramePictureUnauthorizedMoveViewAmount: 30 },
    { clientHumidifierAirPurifierUnauthorizedUseAmount: 30 },
    { clientRobotVacuumUnauthorizedUseAmount: 30 },
    { item: '손님 보드게임무단사용 암시' }, { item: '손님 향초디퓨저무단사용 암시' },
    { item: '손님 액자그림무단이동열람 암시' }, { item: '손님 로봇청소기무단사용 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '보드게임 안내' }, { item: '게임기 안내' },
    { item: '향초 안내' }, { item: '액자 안내' },
    { item: '가습기 안내' }, { item: '로봇청소기 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1273-v526 ${n} checks ok`);
