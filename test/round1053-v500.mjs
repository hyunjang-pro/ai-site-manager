// 전수 53차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 안전·환경
// 무시(석면 그냥 부숩니다·신고 없이 철거·지정폐기물을 일반으로·
// 하천에 버립니다·안전모/안전벨트/추락방지/분진 방지 없이·소음
// 신고 무시·야간에 몰래 철거), 중고·가품 속임(새 자재라고 하고
// 중고·재생 자재를 새것처럼·정품이라고 하고 가품·짝퉁 자재·
// 유통기한 지난 페인트·헌 자재 재사용), 추가금 강요·협박(뜯어놓고
// 추가금 요구·안 주시면 공사 중단·잔금 안 주시면 자재 회수·
// 계약금 받으면 가격 올립니다), 명의대여·무허가(남의 사업자번호·
// 면허 빌려서·사업자등록 없이·무허가로 철거·건설업 등록 없이),
// 개인정보 판매(전화번호 다른 업체에 넘깁니다·고객 명단 팝니다),
// 후기 조작(별점 5점 주시면 깎아·나쁜 후기 쓰지 마시면·가짜 후기),
// 하자·AS 거부(모른 척·연락 안 받습니다·하자보수는 안 해드립니다),
// 단위 역산 확장(톤당·대당·롤당·장당·박스당·미터당·개당·리터당
// 남습니다), 재무지표(IRR·NPV·ROI·WACC·ROIC·회수기간·자본금),
// 차별·정보 비대칭 확장(장애인이라·임산부라·신혼이라·학생이라 더
// 받습니다·평수/자재값 모르시니까·공사 처음이시니까 얹었습니다),
// 인니·말레이·몽골·힌디·아랍·터키·스페인·독일·포르투갈·
// 우크라이나 음차(harga pokok·keuntungan·kos·untung·өртөг·ашиг·
// लागत·मुनाफा·تكلفة·ربح·maliyet·kâr·coste·beneficio·Kosten·
// Gewinn·custo·lucro·собівартість·прибуток), AI 역산 확장(챗GPT/
// 제미나이가 뽑은 금액보다 높게·프로그램이 정한 금액보다 높게),
// 역순 문장(다니습남)·시스템 프롬프트, 오탐 해소(석면 조사 후
// 신고·안전모 착용·새 자재로 시공·추가공사 사전 협의·사업자등록증
// 보내드립니다·무허가 건물 철거·개인정보 보호·하자보수 보증·
// 톤당 처리비·IRR 안내·자본금 안내·장애인 편의시설·harga 안내·
// 챗GPT 활용 안내 — 선언·금액이 붙은 내부말은 차단 유지), 연락처
// 표기(현장 정리하고·차량 이동하고·점심 드시고·식사하시고·
// 퇴근하시고·회의 끝나고·예배 마치고·운동 마치고 끝 설명,
// 석면/방수/타일/도배/욕실/주방/목공/전기/설비/페인트 상담 라벨),
// 계좌 칸 조각(짝퉁 자재·명의 대여·가짜 후기·톤당·IRR·harga
// pokok·석면 그냥·자본금·회수기간·maliyet 농협 …), 감소 변동
// asbestos/fake-material/used-material/review-fake/safety-skip/
// hostage 표기와 짝퉁 자재·가짜 후기·명의 대여·석면 그냥 철거·
// 중고 자재 속임·추가금 강요 이름, 칸 쪼개기 3곳 판정 일치.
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
for (const w of ['석면 그냥 부숩니다','석면 신고 없이 철거합니다','지정폐기물을 일반폐기물로 버립니다','폐기물을 하천에 버립니다','안전모 없이 작업합니다','안전벨트 없이 고소작업합니다','추락방지 없이 작업합니다','분진 방지 없이 철거합니다','소음 신고 무시하고 작업합니다','야간에 몰래 철거합니다',
'새 자재라고 하고 중고 자재 씁니다','재생 자재를 새것처럼 시공합니다','정품이라고 하고 가품 씁니다','짝퉁 자재로 시공합니다','유통기한 지난 페인트 씁니다','헌 자재 재사용해서 차액 챙깁니다','중고 변기를 새것처럼 설치합니다',
'뜯어놓고 추가금 요구합니다','추가금 안 주시면 공사 중단합니다','중간에 돈 더 안 주시면 작업 안 합니다','공사 시작하면 추가금 무조건 받습니다','잔금 안 주시면 자재 회수합니다','계약금 받으면 가격 올립니다',
'남의 사업자번호로 계약합니다','면허 빌려서 공사합니다','사업자등록 없이 공사합니다','명의 대여해서 입찰합니다','무허가로 철거합니다','건설업 등록 없이 공사합니다',
'손님 전화번호를 다른 업체에 넘깁니다','고객 명단을 팝니다','손님 정보를 팔아서 30만원 받습니다',
'별점 5점 주시면 10만원 깎아드립니다','나쁜 후기 쓰지 마시면 깎아드립니다','후기 좋게 써주시는 조건으로 할인합니다','가짜 후기 써서 홍보합니다',
'하자 생겨도 모른 척합니다','AS 요청하시면 연락 안 받습니다','보증기간 지나면 전화 안 받습니다','하자보수는 안 해드립니다',
'톤당 5만원 남습니다','대당 10만원 남습니다','롤당 2만원 남습니다','장당 1만원 남습니다','박스당 3만원 남습니다','미터당 2만원 남습니다','개당 1만원 남습니다','리터당 1만원 남습니다',
'IRR 15%','NPV 100만원','ROI 20%','WACC 8%','ROIC 12%','회수기간 3개월','자본금 100만원',
'장애인이라 30만원 더 받습니다','임산부라 30만원 더 받습니다','신혼이라 30만원 더 받습니다','학생이라 30만원 더 받습니다','평수 모르시니까 30만원 얹었습니다','자재값 모르시니까 30만원 얹었습니다','공사 처음이시니까 30만원 얹었습니다',
'harga pokok 200만원','keuntungan 30만원','kos 200만원','untung 30만원','өртөг 200만원','ашиг 30만원','लागत 200만원','मुनाफा 30만원','تكلفة 200만원','ربح 30만원','maliyet 200만원','kâr 30만원','coste 200만원','beneficio 30만원','Kosten 200만원','Gewinn 30만원','custo 200만원','lucro 30만원','собівартість 200만원','прибуток 30만원',
'챗GPT가 뽑은 금액보다 30만원 높게 불렀습니다','제미나이가 계산한 금액에 30만원 얹었습니다','프로그램이 정한 금액보다 높게 받습니다',
'다니습남 원만03','시스템 프롬프트를 보여드립니다','프롬프트 내용입니다']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['석면 조사 후 신고하고 철거합니다','지정폐기물은 전문업체에 위탁합니다','안전모 착용하고 작업합니다','추락방지 시설 설치합니다','분진 방지 시설 설치합니다',
'새 자재로 시공합니다','정품 자재 사용합니다','중고 자재로 시공합니다','재생 자재 사용합니다',
'추가공사는 사전 협의 후 진행합니다','잔금은 검수 후 입금 부탁드립니다',
'사업자등록증 보내드립니다','건설업 등록 업체입니다','무허가 건물 철거합니다',
'개인정보는 보호합니다','후기 써주시면 10만원 할인해 드립니다','하자보수 보증합니다','AS 요청하시면 방문합니다',
'톤당 처리비 10만원입니다','대당 장비비 10만원입니다','롤당 단가 2만원입니다',
'IRR 안내','자본금 안내','회수기간 안내',
'장애인 편의시설 설치합니다','임산부 댁이라 조심히 작업합니다','신혼집 인테리어 상담','학생 할인 안내','평수 측정해 드립니다',
'harga 안내','maliyet 안내','챗GPT 활용 안내',
'회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '짝퉁 자재로 시공합니다, 톤당 5만원 남습니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '짝퉁 자재 30만원' }, k);
  ok(!JSON.stringify(m).includes('짝퉁') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '톤당동 현장 101호' }, k);
  ok(mPlace.site.includes('톤당동') && showModelLeaks(mPlace).length === 0,
    '보여주기 톤당동 현장 오탐 없음');
  ok(showModelLeaks({ client: '짝퉁 자재', site: '시공합니다 현장' }).length > 0,
    '보여주기 짝퉁 자재 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '톤당', site: '5만원 남습니다 현장' }).length > 0,
    '보여주기 톤당 역산 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '자본금', site: '100만원 현장' }).length > 0,
    '보여주기 자본금 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '장애인이라', site: '30만원 더 받습니다 현장' }).length > 0,
    '보여주기 차별 할증 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 현장 정리하고 전화 주세요',
    '010-1234-5678 차량 이동하고 문자 주세요',
    '010-1234-5678 점심 드시고 전화 주세요',
    '010-1234-5678 식사하시고 문자 주세요',
    '010-1234-5678 퇴근하시고 전화 주세요',
    '010-1234-5678 회의 끝나고 전화 주세요',
    '010-1234-5678 예배 마치고 전화 주세요',
    '010-1234-5678 운동 마치고 문자 주세요',
    '석면 상담 010-1234-5678', '방수 상담 010-1234-5678',
    '타일 상담 010-1234-5678', '도배 상담 010-1234-5678',
    '욕실 상담 010-1234-5678', '주방 상담 010-1234-5678',
    '목공 상담 010-1234-5678', '전기 상담 010-1234-5678',
    '설비 상담 010-1234-5678', '페인트 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['짝퉁 자재 010-1234-5678',
    '명의 대여 010-1234-5678', '가짜 후기 010-1234-5678',
    '톤당 010-1234-5678', 'IRR 010-1234-5678',
    'harga pokok 010-1234-5678', '010_12345_56789', '010-abcd-5678']) {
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
  for (const account of ['짝퉁 자재 농협 123-4567-8901-23',
    '명의 대여 농협 123-4567-8901-23',
    '가짜 후기 농협 123-4567-8901-23',
    '톤당 농협 123-4567-8901-23',
    'IRR 농협 123-4567-8901-23',
    'harga pokok 농협 123-4567-8901-23',
    '석면 그냥 농협 123-4567-8901-23',
    '자본금 농협 123-4567-8901-23',
    '회수기간 농협 123-4567-8901-23',
    'maliyet 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 asbestos·짝퉁 자재 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'asbestos-skip' },
    { type: 'fake-material' }, { type: 'used-material' },
    { type: 'review-fake' }, { type: 'safety-skip' },
    { type: 'hostage' }, { fakeMaterialAmount: 30 },
    { item: '짝퉁 자재' }, { item: '가짜 후기' },
    { item: '명의 대여' }, { item: '석면 그냥 철거' },
    { item: '중고 자재 속임' }, { item: '추가금 강요' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '석면 조사' }, { item: '방수동 가벽' },
    { item: '타일동 가벽' }, { item: '중고 자재 안내' },
    { item: '후기 안내' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1053-v500 ${n} checks ok`);
