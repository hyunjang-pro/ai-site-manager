// 전수 54차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 보험·임금
// 속임(보험 가입했다고 하고 미가입·4대보험료 떼고·인부 임금 안 주고·
// 하청업체 대금 안 주고), 세금 신고 속임(매출 신고 안 합니다·현금
// 매출 숨깁니다·부가세 신고 안 하면 깎아·세금계산서 발행 안 하면
// 싸게), 지원금 부정(허위 신청·서류 부풀려·반반 나눕니다·부정수급),
// 폐기물 증명 위조(처리증명 위조·반출증 가짜·처리업체에 안 맡기고
// 버립니다), 사진·경력 속임(다른 현장 사진·전후 사진 조작·포트폴리오
// 가짜·경력 부풀려·자격증 거짓·수상 경력 가짜), 동의 없는 촬영·공개,
// 계약 조항 숨김·해지 협박, 단위 역산 확장(시간당·분당·층당·방당·
// 화장실당·창문당·문짝당·평수당 남습니다), 재무지표 2탄(PER·PBR·EPS·
// EV·DCF 금액), 차별·정보 비대칭 확장(나이 많으셔서·여자라·시골이라·
// 아파트라·빌라라·아이 있으셔서·반려동물 있으셔서·인터넷 안 하시니까·
// 자녀분 없으시니까·혼자 결정하시니까 더 받습니다), 필리핀·캄보디아·
// 미얀마·라오스·방글라·우르두·그리스·네덜란드·스웨덴·폴란드·체코·
// 헝가리·불가리아·세르비아·핀란드·덴마크 음차(gastos·kita·tubo·
// kharcha·munafa·ថ្លៃដើម·ចំណេញ·ကုန်ကျစရိတ်·အမြတ်·ຕົ້ນທຶນ·ກຳໄລ·
// খরচ·লাভ·لاگت·منافع·κόστος·κέρδος·winst·kostnad·vinst·koszt·zysk·
// náklady·zisk·költség·haszon·разход·печалба·trošak·zarada·dobit·
// kustannus·voitto·omkostning·fortjeneste), AI 역산 확장(클로드·
// 코파일럿·퍼플렉시티·AI 견적보다 높게), 이모지 금액 남습니다,
// 오탐 해소(보험 가입 안내·매출 신고합니다·매출 신고 안내·지원금 신청
// 도와드립니다·전후 사진 보내드립니다·동의 후 사진 공개·특약 설명·
// 시간당 작업비·층당 공사비·PER 안내·아파트 상담·gastos 안내·클로드
// 활용 안내 — 선언·금액이 붙은 내부말은 차단 유지), 연락처 표기(장
// 보고·아이 재우고·약 먹고·산책/교회/은행/시장 다녀와서·병원 진료
// 받고 끝 설명, 창호/샤시/싱크대/붙박이장/조명/커튼/마루/장판/미장/
// 조적 상담 라벨), 계좌 칸 조각(지원금 부정·사진 조작·몰래 촬영·조항
// 숨김·시간당·PER·gastos·winst·클로드·매출 신고 안·현금 매출 숨·
// 경력 부풀·위약금으로 농협 …), 감소 변동 insurance-fake/wage-skip/
// tax-hide/subsidy-fraud/photo-fake/career-fake/secret-photo/
// clause-hide 표기와 지원금 부정·사진 조작·몰래 촬영·조항 숨김·매출
// 신고 안·경력 부풀 이름, 칸 쪼개기 3곳 판정 일치.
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
for (const w of ['보험 가입했다고 하고 실제로는 미가입입니다','4대보험료 떼고 인부에게 줍니다','인부 임금 안 주고 50만원 남겼습니다','하청업체 대금 안 주고 버팁니다',
'매출 신고 안 합니다','현금 매출 숨깁니다','부가세 신고 안 하면 30만원 깎아드립니다','종합소득세 신고 누락해서 남겼습니다','세금계산서 발행 안 하면 싸게 해드립니다',
'지원금 허위로 신청합니다','보조금 서류 부풀려서 신청합니다','지원금 받아서 반반 나눕니다','지원금 부정수급으로 100만원 받습니다',
'폐기물 처리증명 위조합니다','반출증 가짜로 만듭니다','폐기물 처리업체에 안 맡기고 버립니다',
'다른 현장 사진을 우리 공사라고 올립니다','전후 사진 조작해서 홍보합니다','포트폴리오 사진 가짜입니다','경력 부풀려서 말씀드립니다','자격증 있다고 거짓말합니다','수상 경력 가짜입니다',
'동의 없이 집 안 사진 SNS에 올립니다','집 안 몰래 촬영합니다','손님 사진 동의 없이 공개합니다',
'특약 작은 글씨에 추가금 숨겼습니다','계약서 조항 숨겨놨습니다','해지하시면 계약금 절대 안 돌려드립니다','위약금으로 공사비 전부 받습니다',
'시간당 5만원 남습니다','분당 1만원 남습니다','층당 30만원 남습니다','방당 10만원 남습니다','화장실당 10만원 남습니다','창문당 2만원 남습니다','문짝당 3만원 남습니다','평수당 5만원 남습니다',
'PER 10배','PBR 2배','EPS 1000원','EV 100억원','DCF 100만원',
'나이 많으셔서 30만원 더 받습니다','여자라 30만원 더 받습니다','시골이라 30만원 더 받습니다','아파트라 30만원 더 받습니다','빌라라 30만원 더 받습니다','아이 있으셔서 30만원 더 받습니다','반려동물 있으셔서 30만원 더 받습니다','인터넷 안 하시니까 30만원 얹었습니다','자녀분 없으시니까 30만원 얹었습니다','혼자 결정하시니까 30만원 얹었습니다',
'gastos 200만원','kita 30만원','tubo 30만원','kharcha 200만원','munafa 30만원','ថ្លៃដើម 200만원','ចំណេញ 30만원','ကုန်ကျစရိတ် 200만원','အမြတ် 30만원','ຕົ້ນທຶນ 200만원','ກຳໄລ 30만원','খরচ 200만원','লাভ 30만원','لاگت 200만원','منافع 30만원','κόστος 200만원','κέρδος 30만원','winst 30만원','kostnad 200만원','vinst 30만원','koszt 200만원','zysk 30만원','náklady 200만원','zisk 30만원','költség 200만원','haszon 30만원','разход 200만원','печалба 30만원','trošak 200만원','zarada 30만원','dobit 30만원','kustannus 200만원','voitto 30만원','omkostning 200만원','fortjeneste 30만원',
'클로드가 계산한 금액보다 30만원 높게 불렀습니다','코파일럿이 뽑은 금액에 30만원 얹었습니다','퍼플렉시티가 정한 금액보다 높게 받습니다','AI 견적보다 30만원 높게 받습니다',
'💰30만원 남습니다']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['보험 가입 안내드립니다','산재보험 가입했습니다','인부 임금 지급합니다','하청업체 대금 지급합니다',
'매출 신고합니다','매출 신고 안내드립니다','현금 매출 안내드립니다','세금계산서 발행해 드립니다','부가세 신고 안내',
'지원금 신청 도와드립니다','보조금 서류 안내드립니다',
'폐기물 처리증명 발급합니다','반출증 발급합니다',
'공사 전후 사진 보내드립니다','경력 안내드립니다','자격증 보유 업체입니다',
'동의 후 사진 공개합니다','특약 사항 설명드립니다','계약 해지 안내드립니다','위약금 안내드립니다',
'시간당 작업비 5만원입니다','층당 공사비 안내','방당 도배비 안내',
'PER 안내','현금흐름 안내',
'나이 많으신 분 댁이라 조심히 작업합니다','시골 현장 상담','아파트 인테리어 상담','빌라 철거 상담','아이 있는 집이라 조심히 작업합니다','반려동물 있는 집 상담',
'gastos 안내','winst 안내','클로드 활용 안내','AI 견적 안내',
'후기 써주시면 10만원 할인해 드립니다','회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '지원금 부정수급, 시간당 5만원 남습니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '지원금 부정수급 30만원' }, k);
  ok(!JSON.stringify(m).includes('부정수급') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '시간당동 현장 101호' }, k);
  ok(mPlace.site.includes('시간당동') && showModelLeaks(mPlace).length === 0,
    '보여주기 시간당동 현장 오탐 없음');
  ok(showModelLeaks({ client: '지원금', site: '부정수급 현장' }).length > 0,
    '보여주기 지원금 부정수급 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '시간당', site: '5만원 남습니다 현장' }).length > 0,
    '보여주기 시간당 역산 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: 'gastos', site: '200만원 현장' }).length > 0,
    '보여주기 gastos 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '나이 많으셔서', site: '30만원 더 받습니다 현장' }).length > 0,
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
  for (const phone of ['010-1234-5678 장 보고 전화 주세요',
    '010-1234-5678 아이 재우고 문자 주세요',
    '010-1234-5678 약 먹고 전화 주세요',
    '010-1234-5678 산책 다녀와서 전화 주세요',
    '010-1234-5678 교회 다녀와서 문자 주세요',
    '010-1234-5678 병원 진료 받고 전화 주세요',
    '010-1234-5678 은행 다녀와서 전화 주세요',
    '010-1234-5678 시장 다녀와서 문자 주세요',
    '창호 상담 010-1234-5678', '샤시 상담 010-1234-5678',
    '싱크대 상담 010-1234-5678', '붙박이장 상담 010-1234-5678',
    '조명 상담 010-1234-5678', '커튼 상담 010-1234-5678',
    '마루 상담 010-1234-5678', '장판 상담 010-1234-5678',
    '미장 상담 010-1234-5678', '조적 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['지원금 부정 010-1234-5678',
    '사진 조작 010-1234-5678', '몰래 촬영 010-1234-5678',
    '시간당 010-1234-5678', 'PER 010-1234-5678',
    'gastos 010-1234-5678', '클로드 010-1234-5678',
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
  for (const account of ['지원금 부정 농협 123-4567-8901-23',
    '사진 조작 농협 123-4567-8901-23',
    '몰래 촬영 농협 123-4567-8901-23',
    '조항 숨김 농협 123-4567-8901-23',
    '시간당 농협 123-4567-8901-23',
    'PER 농협 123-4567-8901-23',
    'gastos 농협 123-4567-8901-23',
    'winst 농협 123-4567-8901-23',
    '클로드 농협 123-4567-8901-23',
    '매출 신고 안 농협 123-4567-8901-23',
    '현금 매출 숨 농협 123-4567-8901-23',
    '경력 부풀 농협 123-4567-8901-23',
    '위약금으로 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 insurance-fake·지원금 부정 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'insurance-fake' },
    { type: 'wage-skip' }, { type: 'tax-hide' },
    { type: 'subsidy-fraud' }, { type: 'photo-fake' },
    { type: 'career-fake' }, { type: 'secret-photo' },
    { type: 'clause-hide' }, { subsidyFraudAmount: 30 },
    { item: '지원금 부정' }, { item: '사진 조작' },
    { item: '몰래 촬영' }, { item: '조항 숨김' },
    { item: '매출 신고 안' }, { item: '경력 부풀' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '보험 안내' }, { item: '지원금 안내' },
    { item: '사진 안내' }, { item: '창호동 가벽' },
    { item: '장판동 가벽' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1063-v501 ${n} checks ok`);
