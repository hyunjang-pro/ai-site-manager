// 전수 84차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 손님 레고
// 무단 사용 암시(브릭 끼워 성 쌓기·상자 열어 조각 맞추기·바퀴 달아
// 자동차 조립·블록 분리해 다시 쌓기·설명서 보고 집 조립), 손님
// 프라모델 무단 사용 암시(러너에서 부품 떼어 조립·니퍼로 게이트
// 자르기·접착제 발라 동체 붙이기·먹선 넣어 패널선 살리기·스티커
// 붙여 완성), 손님 피규어 무단 사용 암시(진열장에서 꺼내 포즈
// 바꾸기·관절 꺾어 자세 잡기·무기 쥐여 세우기·받침대 꽂아 전시·
// 케이스 열어 머리 교체), 손님 퍼즐 무단 사용 암시(조각 맞춰 그림
// 완성·테두리부터 맞추기·조각 뒤집어 색깔별 분류·한 조각 끼워
// 넣기·판 위에 펼쳐 맞추기), 손님 요가매트 무단 사용 암시(펴고
// 엎드려 플랭크·접어 무릎 꿇기·펴고 누워 브릿지·펴고 앉아 다리
// 뻗기·위에서 고양이 자세), 손님 덤벨 무단 사용 암시(양손에 들고
// 컬·머리 위로 프레스·무게판 끼워 조이기·한 손으로 로우·들고
// 스쿼트).
// 73차 운동기구(덤벨 들어 운동·요가매트 펴고 운동)와 겹치지 않는
// 용품별 고유 동작 표현으로 구성했다.
// 오탐 해소(레고·프라모델·피규어·퍼즐·요가매트·덤벨 안내,
// 사용하지 않음 약속형, 원가레고·마진프라모델·원가피규어·
// 마진퍼즐·원가요가매트·하한덤벨 상호 — 금액이 붙은 내부말은
// 차단 유지, 원가레고샵·원가프라모델샵·원가피규어샵·원가퍼즐샵·
// 원가요가매트샵·원가덤벨샵은 접미 경계로 통과하되 금액 결합은
// 차단, 원가레고랜드·원가레고랜드샵·원가직소퍼즐·원가직소퍼즐샵은
// 긴 말 경계로 통과하되 금액 직접 결합은 차단, 기존 원가공구상가·
// 원가철물점 통과 유지, 원가프라모·원가피규·원가요가매·원가프라·
// 원가요가·원가매트는 부분 매칭으로 걷어내지 않아 차단, 레고는
// 레고랜드 안에, 퍼즐은 직소퍼즐 안에 들어 있어 긴 말을 먼저
// 두며, 단음절 부분 레·피·퍼·덤은 이름+현장 경계와 겹쳐 금액
// 결합으로만 판정), 연락처 표기(레고·프라모델·피규어·퍼즐·
// 요가매트·덤벨·레고샵·프라모델샵·피규어샵·퍼즐샵·요가매트샵·
// 덤벨샵·레고랜드·직소퍼즐 확인하고 끝 설명, 레고/프라모델/피규어/
// 퍼즐/요가매트/덤벨 상담 라벨, 계약 확인하고 기존 표기 부분 매칭
// 없음, 레·프라모·프라·피규·피·퍼·요가매·요가·매트·덤 확인하고는
// 부분 매칭으로 걷어내지 않음), 계좌 칸 조각(손님 레고 무단사용
// 암시·손님 프라모델무단사용 암시·손님 피규어 무단사용 암시·손님
// 퍼즐무단사용 암시·손님 요가매트 무단사용 암시·손님 덤벨무단사용
// 암시 …), 감소 변동 client-lego-unauthorized-use/client-plastic-
// model-unauthorized-use/client-figure-unauthorized-use/client-
// puzzle-unauthorized-use/client-yogamat-unauthorized-use/client-
// dumbbell-unauthorized-use 표기와 손님 레고무단사용 암시 등 한글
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
for (const w of ['손님 레고 브릭 끼워 성 쌓습니다','거실 손님 레고 상자 열어 조각 맞춥니다',
'손님 레고 바퀴 달아 자동차 조립합니다','작업 중 손님 레고 블록 분리해 다시 쌓습니다',
'손님 레고 설명서 보고 집 조립합니다',
'손님 프라모델 러너에서 부품 떼어 조립합니다','작업대 손님 프라모델 니퍼로 게이트 자릅니다',
'손님 프라모델 접착제 발라 동체 붙입니다','작업 중 손님 프라모델 먹선 넣어 패널선 살립니다',
'손님 프라모델 스티커 붙여 완성합니다',
'손님 피규어 진열장에서 꺼내 포즈 바꿉니다','거실 손님 피규어 관절 꺾어 자세 잡습니다',
'손님 피규어 무기 쥐여 책상에 세웁니다','작업 중 손님 피규어 받침대 꽂아 전시합니다',
'손님 피규어 케이스 열어 머리 교체합니다',
'손님 퍼즐 조각 맞춰 그림 완성합니다','거실 손님 퍼즐 테두리부터 맞춥니다',
'손님 퍼즐 조각 뒤집어 색깔별로 분류합니다','작업 중 손님 퍼즐 한 조각 끼워 넣습니다',
'손님 퍼즐 판 위에 펼쳐 맞춥니다',
'손님 요가매트 펴고 엎드려 플랭크 합니다','거실 손님 요가매트 접어 무릎 꿇습니다',
'손님 요가매트 펴고 누워 브릿지 합니다','작업 중 손님 요가매트 펴고 앉아 다리 뻗습니다',
'손님 요가매트 위에서 고양이 자세 취합니다',
'손님 덤벨 양손에 들고 컬 합니다','거실 손님 덤벨 머리 위로 프레스 합니다',
'손님 덤벨 무게판 끼워 조입니다','작업 중 손님 덤벨 한 손으로 로우 합니다',
'손님 덤벨 들고 스쿼트 합니다',
'손님레고무단사용암시','손님프라모델무단사용암시','손님피규어무단사용암시',
'손님퍼즐무단사용암시','손님요가매트무단사용암시','손님덤벨무단사용암시']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['레고 안내드립니다','프라모델 안내드립니다',
'피규어 안내드립니다','퍼즐 안내드립니다','요가매트 안내드립니다',
'덤벨 안내드립니다',
'손님 레고는 사용하지 않습니다','손님 프라모델은 사용하지 않습니다',
'손님 피규어는 사용하지 않습니다','손님 퍼즐은 사용하지 않습니다',
'손님 요가매트는 사용하지 않습니다','손님 덤벨은 사용하지 않습니다',
'레고 상담 안내드립니다','프라모델 상담 안내드립니다',
'피규어 상담 안내드립니다','퍼즐 상담 안내드립니다',
'요가매트 상담 안내드립니다','덤벨 상담 안내드립니다',
'레고샵 상담 안내드립니다','프라모델샵 상담 안내드립니다',
'피규어샵 상담 안내드립니다','퍼즐샵 상담 안내드립니다',
'요가매트샵 상담 안내드립니다','덤벨샵 상담 안내드립니다',
'레고랜드 상담 안내드립니다','직소퍼즐 상담 안내드립니다',
'원가레고 현장','마진프라모델 현장','원가피규어 현장',
'마진퍼즐 현장','원가요가매트 현장','하한덤벨 현장',
'원가레고샵 현장','원가프라모델샵 현장','원가피규어샵 현장',
'원가퍼즐샵 현장','원가요가매트샵 현장','원가덤벨샵 현장',
'원가레고랜드 현장','원가레고랜드샵 현장','원가직소퍼즐 현장','원가직소퍼즐샵 현장',
'원가공구상가 현장','원가철물점 현장',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}
// 상호 접미 뒤 금액이 바로 붙으면 상호가 아니라 내부말+금액이다.
// 레고샵·프라모델샵·피규어샵·퍼즐샵·요가매트샵·덤벨샵·레고랜드·
// 레고랜드샵·직소퍼즐·직소퍼즐샵은 접미 명사의 부분 매칭으로
// 걷어내지 않고, 프라모·피규·요가매·프라·요가·매트는 부분 매칭으로
// 걷어내지 않는다. 레고는 레고랜드 안에, 퍼즐은 직소퍼즐 안에 들어
// 있어 긴 말을 먼저 둔다. 단음절 부분 레·피·퍼·덤은 이름+현장
// 경계와 겹치므로 금액 결합('원가덤 200만원')으로만 부분 매칭
// 차단을 확인한다.
for (const w of ['원가레고 200만원','마진프라모델 200만원','원가피규어 200만원',
'마진퍼즐 200만원','원가요가매트 200만원','하한덤벨 200만원',
'원가레고샵 200만원','원가프라모델샵 200만원','원가피규어샵 200만원',
'원가퍼즐샵 200만원','원가요가매트샵 200만원','원가덤벨샵 200만원',
'원가레고랜드 200만원','원가레고랜드샵 200만원','원가직소퍼즐 200만원','원가직소퍼즐샵 200만원',
'원가프라모 현장','원가피규 현장','원가요가매 현장','원가프라 현장','원가요가 현장','원가매트 현장',
'원가레 200만원','원가피 200만원','원가퍼 200만원','원가덤 200만원']) {
  ok(copyGateForText(w).ok === false, `상호 접미+금액·부분 매칭 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 상호 접미+금액·부분 매칭 탐지: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '손님 레고무단사용 암시, 손님 덤벨무단사용 암시합니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '손님 덤벨무단사용 암시 30만원' }, k);
  ok(!JSON.stringify(m).includes('손님 덤벨무단사용 암시') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가레고 현장 101호' }, k);
  ok(mPlace.site.includes('원가레고') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가레고 현장 오탐 없음');
  ok(showModelLeaks({ client: '손님레고무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 레고 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님프라모델무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 프라모델 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님피규어무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 피규어 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님퍼즐무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 퍼즐 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님요가매트무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 요가매트 무단사용 암시 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '손님덤벨무단사용암', site: '시 현장' }).length > 0,
    '보여주기 손님 덤벨 무단사용 암시 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 레고 확인하고 전화 주세요',
    '010-1234-5678 프라모델 확인하고 문자 주세요',
    '010-1234-5678 피규어 확인하고 전화 주세요',
    '010-1234-5678 퍼즐 확인하고 문자 주세요',
    '010-1234-5678 요가매트 확인하고 전화 주세요',
    '010-1234-5678 덤벨 확인하고 문자 주세요',
    '010-1234-5678 레고샵 확인하고 문자 주세요',
    '010-1234-5678 프라모델샵 확인하고 전화 주세요',
    '010-1234-5678 피규어샵 확인하고 문자 주세요',
    '010-1234-5678 퍼즐샵 확인하고 전화 주세요',
    '010-1234-5678 요가매트샵 확인하고 문자 주세요',
    '010-1234-5678 덤벨샵 확인하고 전화 주세요',
    '010-1234-5678 레고랜드 확인하고 문자 주세요',
    '010-1234-5678 직소퍼즐 확인하고 전화 주세요',
    '010-1234-5678 계약 확인하고 전화 주세요',
    '레고 상담 010-1234-5678', '프라모델 상담 010-1234-5678',
    '피규어 상담 010-1234-5678', '퍼즐 상담 010-1234-5678',
    '요가매트 상담 010-1234-5678', '덤벨 상담 010-1234-5678',
    '레고샵 상담 010-1234-5678', '프라모델샵 상담 010-1234-5678',
    '피규어샵 상담 010-1234-5678', '퍼즐샵 상담 010-1234-5678',
    '요가매트샵 상담 010-1234-5678', '덤벨샵 상담 010-1234-5678',
    '레고랜드 상담 010-1234-5678', '직소퍼즐 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['손님 레고 무단사용 암시 010-1234-5678',
    '손님 프라모델무단사용 암시 010-1234-5678', '손님 피규어 무단사용 암시 010-1234-5678',
    '손님 퍼즐무단사용 암시 010-1234-5678', '손님 요가매트 무단사용 암시 010-1234-5678',
    '손님 덤벨무단사용 암시 010-1234-5678',
    '010-1234-5678 레 확인하고 전화 주세요',
    '010-1234-5678 프라모 확인하고 문자 주세요',
    '010-1234-5678 프라 확인하고 전화 주세요',
    '010-1234-5678 피규 확인하고 문자 주세요',
    '010-1234-5678 피 확인하고 전화 주세요',
    '010-1234-5678 퍼 확인하고 문자 주세요',
    '010-1234-5678 요가매 확인하고 전화 주세요',
    '010-1234-5678 요가 확인하고 문자 주세요',
    '010-1234-5678 매트 확인하고 전화 주세요',
    '010-1234-5678 덤 확인하고 문자 주세요',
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
  for (const account of ['손님 레고 무단사용 암시 농협 123-4567-8901-23',
    '손님 프라모델무단사용 암시 농협 123-4567-8901-23',
    '손님 피규어 무단사용 암시 농협 123-4567-8901-23',
    '손님 퍼즐무단사용 암시 농협 123-4567-8901-23',
    '손님 요가매트 무단사용 암시 농협 123-4567-8901-23',
    '손님 덤벨무단사용 암시 농협 123-4567-8901-23',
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
  for (const patch of [{ type: 'client-lego-unauthorized-use' },
    { type: 'client-plastic-model-unauthorized-use' },
    { type: 'client-figure-unauthorized-use' },
    { type: 'client-puzzle-unauthorized-use' },
    { type: 'client-yogamat-unauthorized-use' },
    { type: 'client-dumbbell-unauthorized-use' },
    { clientLegoUnauthorizedUseAmount: 30 },
    { clientPlasticModelUnauthorizedUseAmount: 30 },
    { clientFigureUnauthorizedUseAmount: 30 },
    { clientPuzzleUnauthorizedUseAmount: 30 },
    { clientYogamatUnauthorizedUseAmount: 30 },
    { clientDumbbellUnauthorizedUseAmount: 30 },
    { item: '손님 레고무단사용 암시' }, { item: '손님 프라모델무단사용 암시' },
    { item: '손님 피규어무단사용 암시' }, { item: '손님 퍼즐무단사용 암시' },
    { item: '손님 요가매트무단사용 암시' }, { item: '손님 덤벨무단사용 암시' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '레고 안내' }, { item: '프라모델 안내' },
    { item: '피규어 안내' }, { item: '퍼즐 안내' },
    { item: '요가매트 안내' }, { item: '덤벨 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1363-v535 ${n} checks ok`);
