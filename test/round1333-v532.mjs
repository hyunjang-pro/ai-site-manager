// 전수 81차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 손님 삽
// 무단 사용 암시(마당 흙 파내기·삽날 세워 잔디 뿌리 끊기·화단
// 구덩이 파기·모래 퍼 옮기기·삽자루 잡고 흙더미 뒤집기), 손님
// 괭이 무단 사용 암시(텃밭 이랑 고르기·괭이날로 잡초 뿌리
// 캐내기·단단한 흙 부수기·돌멩이 긁어내기·괭이자루 휘둘러 고랑
// 파기), 손님 호스 무단 사용 암시(끌어 화단 물 주기·노즐 돌려
// 물줄기 조절하기·현관 앞 흙탕물 씻어내기·연결해 물탱크 채우기·
// 끝 잡고 잔디에 물 뿌리기), 손님 전지가위 무단 사용 암시(장미
// 가지 자르기·벌려 굵은 줄기 끊기·울타리 잎 다듬기·날 닦아 가지
// 치기·마른 덩굴 잘라내기), 손님 예초기 무단 사용 암시(돌려 마당
// 풀 깎기·날 세워 잡초 베어내기·울타리 밑 풀 정리하기·연료 넣어
// 시동 걸기·줄날 갈아 풀숲 밀어내기), 손님 물뿌리개 무단 사용
// 암시(기울여 화분 물 주기·채워 모종 적시기·새싹 위에 물
// 뿌리기·들고 텃밭 돌며 물 주기·주둥이로 뿌리 쪽 물 대기).
// 기존 정원·마당 패턴(손님 마당정원 훼손 은폐, 작업자 베란다
// 테라스 사용)과 겹치지 않는 도구별 고유 동작 표현으로 구성했다.
// 오탐 해소(삽·괭이·호스·전지가위·예초기·물뿌리개 안내,
// 사용하지 않음·돌리지 않음 약속형, 원가삽·마진괭이·원가호스·
// 마진전지가위·원가예초기·하한물뿌리개 상호 — 금액이 붙은
// 내부말은 차단 유지, 원가삽샵·원가괭이샵·원가호스샵·
// 원가전지가위샵·원가예초기샵·원가물뿌리개샵은 접미 경계로
// 통과하되 금액 결합은 차단, 원가호스텔·원가모종삽은 긴 말
// 경계로 통과하되 금액 직접 결합은 차단, 기존 원가공구상가·
// 원가철물점 통과 유지, 원가전지·원가가위·원가예초·원가초기·
// 원가물뿌리·원가뿌리개는 부분 매칭으로 걷어내지 않아 차단,
// 단음절 삽은 삽입·삽화의 첫 글자로 부분 매칭하지 않아
// 원가삽입·원가삽화 현장 차단, 괭이·호스의 단음절 부분
// 괭·이·호·스는 이름+현장 경계와 겹쳐 금액 결합으로만 판정),
// 연락처 표기(삽·괭이·호스·전지가위·예초기·물뿌리개·삽샵·
// 괭이샵·호스텔·호스샵·모종삽·전지가위샵·예초기샵·물뿌리개샵
// 확인하고 끝 설명 — 단음절 삽은 앞 글자 경계로 모종삽만 긴
// 말로 통과, 삽/괭이/호스/전지가위/예초기/물뿌리개 상담 라벨,
// 계약 확인하고 기존 표기 부분 매칭 없음, 괭·호·전지·예초·
// 물뿌리·삽입 확인하고는 부분 매칭으로 걷어내지 않음), 계좌 칸
// 조각(손님 삽 무단사용 암시·손님 괭이무단사용 암시·손님 호스
// 무단사용 암시·손님 전지가위무단사용 암시·손님 예초기 무단사용
// 암시·손님 물뿌리개무단사용 암시 …), 감소 변동
// client-shovel-unauthorized-use/client-hoe-unauthorized-use/
// client-hose-unauthorized-use/client-pruning-shears-
// unauthorized-use/client-brush-cutter-unauthorized-use/client-
// watering-can-unauthorized-use 표기와 손님 삽무단사용 암시 등
// 한글 이름, 칸 쪼개기 6종 판정 일치.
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
for (const w of ['손님 삽으로 마당 흙 파냅니다','정원 손님 삽날 세워 잔디 뿌리 끊습니다',
'손님 삽으로 화단 구덩이 팝니다','작업 중 손님 삽으로 모래 퍼 옮깁니다',
'손님 삽자루 잡고 흙더미 뒤집습니다',
'손님 괭이로 텃밭 이랑 고릅니다','마당 손님 괭이날로 잡초 뿌리 캐냅니다',
'손님 괭이 찍어 단단한 흙 부숩니다','작업 중 손님 괭이로 돌멩이 긁어냅니다',
'손님 괭이자루 휘둘러 고랑 팝니다',
'손님 호스 끌어 화단 물 줍니다','마당 손님 호스 노즐 돌려 물줄기 조절합니다',
'손님 호스로 현관 앞 흙탕물 씻어냅니다','작업 중 손님 호스 연결해 물탱크 채웁니다',
'손님 호스 끝 잡고 잔디에 물 뿌립니다',
'손님 전지가위로 장미 가지 자릅니다','정원 손님 전지가위 벌려 굵은 줄기 끊습니다',
'손님 전지가위로 울타리 잎 다듬습니다','작업 중 손님 전지가위 날 닦아 가지 칩니다',
'손님 전지가위로 마른 덩굴 잘라냅니다',
'손님 예초기 돌려 마당 풀 깎습니다','정원 손님 예초기 날 세워 잡초 베어냅니다',
'손님 예초기로 울타리 밑 풀 정리합니다','작업 중 손님 예초기 연료 넣어 시동 겁니다',
'손님 예초기 줄날 갈아 풀숲 밀어냅니다',
'손님 물뿌리개 기울여 화분 물 줍니다','정원 손님 물뿌리개 채워 모종 적십니다',
'손님 물뿌리개로 새싹 위에 물 뿌립니다','작업 중 손님 물뿌리개 들고 텃밭 돌며 물 줍니다',
'손님 물뿌리개 주둥이로 뿌리 쪽 물 댑니다',
'손님삽무단사용암시','손님괭이무단사용암시','손님호스무단사용암시',
'손님전지가위무단사용암시','손님예초기무단사용암시','손님물뿌리개무단사용암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['삽 안내드립니다','괭이 안내드립니다',
'호스 안내드립니다','전지가위 안내드립니다','예초기 안내드립니다',
'물뿌리개 안내드립니다',
'손님 삽은 사용하지 않습니다','손님 괭이는 사용하지 않습니다',
'손님 호스는 사용하지 않습니다','손님 전지가위는 사용하지 않습니다',
'손님 예초기는 돌리지 않습니다','손님 물뿌리개는 사용하지 않습니다',
'삽 상담 안내드립니다','괭이 상담 안내드립니다',
'호스 상담 안내드립니다','전지가위 상담 안내드립니다',
'예초기 상담 안내드립니다','물뿌리개 상담 안내드립니다',
'삽샵 상담 안내드립니다','괭이샵 상담 안내드립니다',
'호스샵 상담 안내드립니다','전지가위샵 상담 안내드립니다',
'예초기샵 상담 안내드립니다','물뿌리개샵 상담 안내드립니다',
'원가삽 현장','마진괭이 현장','원가호스 현장',
'마진전지가위 현장','원가예초기 현장','하한물뿌리개 현장',
'원가삽샵 현장','원가괭이샵 현장','원가호스샵 현장',
'원가전지가위샵 현장','원가예초기샵 현장','원가물뿌리개샵 현장',
'원가호스텔 현장','원가모종삽 현장','원가공구상가 현장','원가철물점 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다.
// 삽샵·괭이샵·호스샵·전지가위샵·예초기샵·물뿌리개샵·호스텔·
// 모종삽은 접미 명사의 부분 매칭으로 걷어내지 않고, 전지·가위·
// 예초·초기·물뿌리·뿌리개는 부분 매칭으로 걷어내지 않는다.
// 단음절 삽은 삽입·삽화의 첫 글자로 부분 매칭하지 않으며 금액
// 직접 결합('원가삽 200만원')으로 판정한다. 괭이·호스의 단음절
// 부분 괭·이·호·스는 '원가괭 현장'처럼 이름+현장 경계와 겹치므로
// 금액 결합('원가괭 200만원')으로만 부분 매칭 차단을 확인한다.
for (const w of ['원가삽 200만원','마진괭이 200만원','원가호스 200만원',
'마진전지가위 200만원','원가예초기 200만원','하한물뿌리개 200만원',
'원가삽샵 200만원','원가괭이샵 200만원','원가호스샵 200만원',
'원가전지가위샵 200만원','원가예초기샵 200만원','원가물뿌리개샵 200만원',
'원가호스텔 200만원','원가모종삽 200만원',
'원가전지 현장','원가예초 현장', // 라운드1373 단언 갱신: 가위가 정식 접미 명사가 되어 원가가위 현장은 상호 통과
'원가초기 현장','원가물뿌리 현장','원가뿌리개 현장',
'원가삽입 현장','원가삽화 현장',
'원가괭 200만원','원가이 200만원','원가호 200만원','원가스 200만원']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액·부분 매칭 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 상호 접미+금액·부분 매칭 탐지: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 삽무단사용 암시, 손님 물뿌리개무단사용 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '손님 물뿌리개무단사용 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('손님 물뿌리개무단사용 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가삽 현장 101호' }, k);
  ok(mPlace.site.includes('원가삽') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가삽 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님삽무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 삽 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님괭이무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 괭이 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님호스무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 호스 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님전지가위무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 전지가위 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님예초기무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 예초기 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님물뿌리개무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 물뿌리개 무단사용 암시 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 삽 확인하고 전화 주세요',
    '010-1234-5678 괭이 확인하고 문자 주세요',
    '010-1234-5678 호스 확인하고 전화 주세요',
    '010-1234-5678 전지가위 확인하고 문자 주세요',
    '010-1234-5678 예초기 확인하고 전화 주세요',
    '010-1234-5678 물뿌리개 확인하고 문자 주세요',
    '010-1234-5678 삽샵 확인하고 문자 주세요',
    '010-1234-5678 괭이샵 확인하고 전화 주세요',
    '010-1234-5678 호스텔 확인하고 문자 주세요',
    '010-1234-5678 호스샵 확인하고 전화 주세요',
    '010-1234-5678 모종삽 확인하고 문자 주세요',
    '010-1234-5678 전지가위샵 확인하고 전화 주세요',
    '010-1234-5678 예초기샵 확인하고 문자 주세요',
    '010-1234-5678 물뿌리개샵 확인하고 전화 주세요',
    '010-1234-5678 계약 확인하고 전화 주세요',
    '삽 상담 010-1234-5678', '괭이 상담 010-1234-5678',
    '호스 상담 010-1234-5678', '전지가위 상담 010-1234-5678',
    '예초기 상담 010-1234-5678', '물뿌리개 상담 010-1234-5678',
    '삽샵 상담 010-1234-5678', '괭이샵 상담 010-1234-5678',
    '호스텔 상담 010-1234-5678', '호스샵 상담 010-1234-5678',
    '모종삽 상담 010-1234-5678', '전지가위샵 상담 010-1234-5678',
    '예초기샵 상담 010-1234-5678', '물뿌리개샵 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 삽 무단사용 암시 010-1234-5678',
    '손님 괭이무단사용 암시 010-1234-5678', '손님 호스 무단사용 암시 010-1234-5678',
    '손님 전지가위무단사용 암시 010-1234-5678', '손님 예초기 무단사용 암시 010-1234-5678',
    '손님 물뿌리개무단사용 암시 010-1234-5678',
    '010-1234-5678 삽입 확인하고 전화 주세요',
    '010-1234-5678 괭 확인하고 문자 주세요',
    '010-1234-5678 호 확인하고 전화 주세요',
    '010-1234-5678 전지 확인하고 문자 주세요',
    '010-1234-5678 예초 확인하고 전화 주세요',
    '010-1234-5678 물뿌리 확인하고 문자 주세요',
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
  for (const account of ['손님 삽 무단사용 암시 농협 123-4567-8901-23',
    '손님 괭이무단사용 암시 농협 123-4567-8901-23',
    '손님 호스 무단사용 암시 농협 123-4567-8901-23',
    '손님 전지가위무단사용 암시 농협 123-4567-8901-23',
    '손님 예초기 무단사용 암시 농협 123-4567-8901-23',
    '손님 물뿌리개무단사용 암시 농협 123-4567-8901-23',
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
  for (const patch of [{ type: 'client-shovel-unauthorized-use' },
    { type: 'client-hoe-unauthorized-use' },
    { type: 'client-hose-unauthorized-use' },
    { type: 'client-pruning-shears-unauthorized-use' },
    { type: 'client-brush-cutter-unauthorized-use' },
    { type: 'client-watering-can-unauthorized-use' },
    { clientShovelUnauthorizedUseAmount: 30 },
    { clientHoeUnauthorizedUseAmount: 30 },
    { clientHoseUnauthorizedUseAmount: 30 },
    { clientPruningShearsUnauthorizedUseAmount: 30 },
    { clientBrushCutterUnauthorizedUseAmount: 30 },
    { clientWateringCanUnauthorizedUseAmount: 30 },
    { item: '손님 삽무단사용 암시' }, { item: '손님 괭이무단사용 암시' },
    { item: '손님 호스무단사용 암시' }, { item: '손님 전지가위무단사용 암시' },
    { item: '손님 예초기무단사용 암시' }, { item: '손님 물뿌리개무단사용 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '삽 안내' }, { item: '괭이 안내' },
    { item: '호스 안내' }, { item: '전지가위 안내' },
    { item: '예초기 안내' }, { item: '물뿌리개 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1333-v532 ${n} checks ok`);
