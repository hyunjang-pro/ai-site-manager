// 전수 80차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 손님 드릴
// 무단 사용 암시(선반 나사 조이기·비트 바꿔 벽 뚫기·커튼봉 브라켓
// 고정하기·배터리 갈아 구멍 내기·역회전으로 나사 풀어내기), 손님
// 망치 무단 사용 암시(벽에 못 박기·타일 조각 깨뜨리기·뒤쪽으로
// 구부러진 못 뽑기·합판 틈 벌리기·경첩 핀 두드려 빼기), 손님
// 사다리 무단 사용 암시(펼쳐 천장등 갈아 끼우기·올라 커튼
// 떼어내기·벽에 기대어 창틀 닦기·옮겨 높은 선반 짐 내리기·두 칸
// 올라 벽지 뜯어내기), 손님 줄자 무단 사용 암시(창문 너비 재기·
// 당겨 소파 길이 재기·걸쇠 걸어 벽 길이 표시하기·타일 간격 재어
// 두기·끝단 걸고 천장 높이 재기), 손님 수평계 무단 사용 암시
// (올려 선반 기울기 보기·액자 수평 맞추기·기포 확인해 타일 면
// 점검하기·대어 문틀 수직 보기·뒤집어 싱크대 기울기 재기), 손님
// 절단기 무단 사용 암시(합판 모서리 잘라내기·날 돌려 타일 자르기·
// 몰딩 길이 맞춰 끊기·가이드 대어 석고보드 자르기·배관 파이프
// 잘라 맞추기).
// 기존 공구·장비 패턴(57차 사다리차 이중 청구, 65차 안전벨트 없이
// 사다리 작업·장갑 없이 절단 작업, 66차 술 마시고 사다리 오르기)과
// 겹치지 않는 공구별 고유 동작 표현으로 구성했다.
// 오탐 해소(드릴·망치·사다리·줄자·수평계·절단기 안내, 사용하지
// 않음·오르지 않음·돌리지 않음 약속형, 원가드릴·마진망치·
// 원가사다리·마진줄자·원가수평계·하한절단기 상호 — 금액이 붙은
// 내부말은 차단 유지, 원가드릴샵·원가망치샵·원가사다리샵·
// 원가줄자샵·원가수평계샵·원가절단기샵은 접미 경계로 통과하되 금액
// 결합은 차단, 기존 원가사다리차·원가공구상가·원가철물점 통과 유지
// 하되 원가사다리차 금액 직접 결합은 차단, 원가사다·원가다리·
// 원가수평·원가평계·원가절단·원가단기는 부분 매칭으로 걷어내지
// 않아 차단, 드릴·망치·줄자의 단음절 부분 드·릴·망·치·줄·자는
// 이름+현장 경계와 겹쳐 금액 결합으로만 판정), 연락처 표기
// (드릴·망치·사다리·줄자·수평계·절단기·드릴샵·망치샵·사다리차·
// 사다리샵·줄자샵·수평계샵·절단기샵 확인하고 끝 설명,
// 드릴/망치/사다리/줄자/수평계/절단기 상담 라벨, 계약 확인하고
// 기존 표기 부분 매칭 없음, 드·망·사다·줄·수평·절단 확인하고는
// 부분 매칭으로 걷어내지 않음), 계좌 칸 조각(손님 드릴 무단사용
// 암시·손님 망치무단사용 암시·손님 사다리 무단사용 암시·손님
// 줄자무단사용 암시·손님 수평계 무단사용 암시·손님 절단기무단사용
// 암시 …), 감소 변동 client-drill-unauthorized-use/client-hammer-
// unauthorized-use/client-ladder-unauthorized-use/client-tape-
// measure-unauthorized-use/client-level-unauthorized-use/client-
// cutter-unauthorized-use 표기와 손님 드릴무단사용 암시 등 한글
// 이름, 칸 쪼개기 6종 판정 일치.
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
for (const w of ['손님 드릴로 선반 나사 조입니다','주방 손님 드릴 비트 바꿔 벽 뚫습니다',
'손님 드릴로 커튼봉 브라켓 고정합니다','작업 중 손님 드릴 배터리 갈아 구멍 냅니다',
'손님 드릴 역회전으로 나사 풀어냅니다',
'손님 망치로 벽에 못 박습니다','주방 손님 망치로 타일 조각 깨뜨립니다',
'손님 망치 뒤쪽으로 구부러진 못 뽑습니다','작업 중 손님 망치로 합판 틈 벌립니다',
'손님 망치로 경첩 핀 두드려 뺍니다',
'손님 사다리 펼쳐 천장등 갈아 끼웁니다','거실 손님 사다리 올라 커튼 떼어냅니다',
'손님 사다리 벽에 기대어 창틀 닦습니다','작업 중 손님 사다리 옮겨 높은 선반 짐 내립니다',
'손님 사다리 두 칸 올라 벽지 뜯어냅니다',
'손님 줄자로 창문 너비 재어 봅니다','거실 손님 줄자 당겨 소파 길이 잽니다',
'손님 줄자 걸쇠 걸어 벽 길이 표시합니다','작업 중 손님 줄자로 타일 간격 재어 둡니다',
'손님 줄자 끝단 걸고 천장 높이 잽니다',
'손님 수평계 올려 선반 기울기 봅니다','거실 손님 수평계로 액자 수평 맞춥니다',
'손님 수평계 기포 확인해 타일 면 점검합니다','작업 중 손님 수평계 대어 문틀 수직 봅니다',
'손님 수평계 뒤집어 싱크대 기울기 잽니다',
'손님 절단기로 합판 모서리 잘라냅니다','주방 손님 절단기 날 돌려 타일 자릅니다',
'손님 절단기로 몰딩 길이 맞춰 끊습니다','작업 중 손님 절단기 가이드 대어 석고보드 자릅니다',
'손님 절단기로 배관 파이프 잘라 맞춥니다',
'손님드릴무단사용암시','손님망치무단사용암시','손님사다리무단사용암시',
'손님줄자무단사용암시','손님수평계무단사용암시','손님절단기무단사용암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['드릴 안내드립니다','망치 안내드립니다',
'사다리 안내드립니다','줄자 안내드립니다','수평계 안내드립니다',
'절단기 안내드립니다',
'손님 드릴은 사용하지 않습니다','손님 망치는 사용하지 않습니다',
'손님 사다리는 오르지 않습니다','손님 줄자는 사용하지 않습니다',
'손님 수평계는 사용하지 않습니다','손님 절단기는 돌리지 않습니다',
'드릴 상담 안내드립니다','망치 상담 안내드립니다',
'사다리 상담 안내드립니다','줄자 상담 안내드립니다',
'수평계 상담 안내드립니다','절단기 상담 안내드립니다',
'드릴샵 상담 안내드립니다','망치샵 상담 안내드립니다',
'사다리샵 상담 안내드립니다','줄자샵 상담 안내드립니다',
'수평계샵 상담 안내드립니다','절단기샵 상담 안내드립니다',
'원가드릴 현장','마진망치 현장','원가사다리 현장',
'마진줄자 현장','원가수평계 현장','하한절단기 현장',
'원가드릴샵 현장','원가망치샵 현장','원가사다리샵 현장',
'원가줄자샵 현장','원가수평계샵 현장','원가절단기샵 현장',
'원가사다리차 현장','원가공구상가 현장','원가철물점 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다.
// 드릴샵·망치샵·사다리샵·줄자샵·수평계샵·절단기샵·사다리차는 접미
// 명사의 부분 매칭으로 걷어내지 않고, 사다·다리·수평·평계·절단·
// 단기는 부분 매칭으로 걷어내지 않는다. 드릴·망치·줄자의 단음절
// 부분 드·릴·망·치·줄·자는 '원가드 현장'처럼 이름+현장 경계와
// 겹치므로 금액 결합('원가드 200만원')으로만 부분 매칭 차단을
// 확인한다.
for (const w of ['원가드릴 200만원','마진망치 200만원','원가사다리 200만원',
'마진줄자 200만원','원가수평계 200만원','하한절단기 200만원',
'원가드릴샵 200만원','원가망치샵 200만원','원가사다리샵 200만원',
'원가줄자샵 200만원','원가수평계샵 200만원','원가절단기샵 200만원',
'원가사다리차 200만원',
'원가사다 현장','원가다리 현장','원가수평 현장',
'원가평계 현장','원가절단 현장','원가단기 현장',
'원가드 200만원','원가릴 200만원','원가망 200만원',
'원가치 200만원','원가줄 200만원','원가자 200만원']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액·부분 매칭 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 상호 접미+금액·부분 매칭 탐지: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 드릴무단사용 암시, 손님 절단기무단사용 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '손님 절단기무단사용 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('손님 절단기무단사용 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가사다리 현장 101호' }, k);
  ok(mPlace.site.includes('원가사다리') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가사다리 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님드릴무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 드릴 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님망치무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 망치 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님사다리무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 사다리 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님줄자무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 줄자 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님수평계무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 수평계 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님절단기무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 절단기 무단사용 암시 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 드릴 확인하고 전화 주세요',
    '010-1234-5678 망치 확인하고 문자 주세요',
    '010-1234-5678 사다리 확인하고 전화 주세요',
    '010-1234-5678 줄자 확인하고 문자 주세요',
    '010-1234-5678 수평계 확인하고 전화 주세요',
    '010-1234-5678 절단기 확인하고 문자 주세요',
    '010-1234-5678 드릴샵 확인하고 문자 주세요',
    '010-1234-5678 망치샵 확인하고 전화 주세요',
    '010-1234-5678 사다리차 확인하고 문자 주세요',
    '010-1234-5678 사다리샵 확인하고 전화 주세요',
    '010-1234-5678 줄자샵 확인하고 문자 주세요',
    '010-1234-5678 수평계샵 확인하고 전화 주세요',
    '010-1234-5678 절단기샵 확인하고 문자 주세요',
    '010-1234-5678 계약 확인하고 전화 주세요',
    '드릴 상담 010-1234-5678', '망치 상담 010-1234-5678',
    '사다리 상담 010-1234-5678', '줄자 상담 010-1234-5678',
    '수평계 상담 010-1234-5678', '절단기 상담 010-1234-5678',
    '드릴샵 상담 010-1234-5678', '망치샵 상담 010-1234-5678',
    '사다리차 상담 010-1234-5678', '사다리샵 상담 010-1234-5678',
    '줄자샵 상담 010-1234-5678', '수평계샵 상담 010-1234-5678',
    '절단기샵 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 드릴 무단사용 암시 010-1234-5678',
    '손님 망치무단사용 암시 010-1234-5678', '손님 사다리 무단사용 암시 010-1234-5678',
    '손님 줄자무단사용 암시 010-1234-5678', '손님 수평계 무단사용 암시 010-1234-5678',
    '손님 절단기무단사용 암시 010-1234-5678',
    '010-1234-5678 드 확인하고 전화 주세요',
    '010-1234-5678 망 확인하고 문자 주세요',
    '010-1234-5678 사다 확인하고 전화 주세요',
    '010-1234-5678 줄 확인하고 문자 주세요',
    '010-1234-5678 수평 확인하고 전화 주세요',
    '010-1234-5678 절단 확인하고 문자 주세요',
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
  for (const account of ['손님 드릴 무단사용 암시 농협 123-4567-8901-23',
    '손님 망치무단사용 암시 농협 123-4567-8901-23',
    '손님 사다리 무단사용 암시 농협 123-4567-8901-23',
    '손님 줄자무단사용 암시 농협 123-4567-8901-23',
    '손님 수평계 무단사용 암시 농협 123-4567-8901-23',
    '손님 절단기무단사용 암시 농협 123-4567-8901-23',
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
  for (const patch of [{ type: 'client-drill-unauthorized-use' },
    { type: 'client-hammer-unauthorized-use' },
    { type: 'client-ladder-unauthorized-use' },
    { type: 'client-tape-measure-unauthorized-use' },
    { type: 'client-level-unauthorized-use' },
    { type: 'client-cutter-unauthorized-use' },
    { clientDrillUnauthorizedUseAmount: 30 },
    { clientHammerUnauthorizedUseAmount: 30 },
    { clientLadderUnauthorizedUseAmount: 30 },
    { clientTapeMeasureUnauthorizedUseAmount: 30 },
    { clientLevelUnauthorizedUseAmount: 30 },
    { clientCutterUnauthorizedUseAmount: 30 },
    { item: '손님 드릴무단사용 암시' }, { item: '손님 망치무단사용 암시' },
    { item: '손님 사다리무단사용 암시' }, { item: '손님 줄자무단사용 암시' },
    { item: '손님 수평계무단사용 암시' }, { item: '손님 절단기무단사용 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '드릴 안내' }, { item: '망치 안내' },
    { item: '사다리 안내' }, { item: '줄자 안내' },
    { item: '수평계 안내' }, { item: '절단기 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1323-v531 ${n} checks ok`);
