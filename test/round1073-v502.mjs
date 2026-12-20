// 전수 55차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 비밀번호·
// 열쇠·녹음·추적(현관 비밀번호 공유·열쇠 복사·동의 없는 녹음·위치
// 추적·CCTV 영상 공유), 뇌물·단속 무마(단속 공무원에게 상품권·
// 인허가 빨리 받으려고 돈·단속 무마), 들러리 견적·입찰 담합, 안 한
// 공사 청구(자재 안 쓰고 쓴 것처럼·인부 안 왔는데 온 것처럼),
// 원산지·인증 속임(중국산을 국산이라고·KS 인증 없는 자재를 인증
// 자재라고), 단위 역산 확장(벽당·계단당·베란다당·거실당·현관당·
// 복도당 남습니다), 재무지표 3탄(PSR·PEG·시가총액·기업가치 금액),
// 차별·정보 비대칭 확장(회사 경비로 처리하시니까·법인이라·보험금
// 으로 하시니까·지원금 받으시니까·서울이라·지방이라·미혼이라·
// 부모님 돈이라 더 받습니다), 이탈리아·스와힐리·히브리·조지아·
// 아르메니아·아제르·카자흐·키르기스·타지크·네팔·싱할라·에스토니아·
// 라트비아·리투아니아·슬로베니아·알바니아·마케도니아·아이슬란드
// 음차(costo·guadagno·gharama·faida·kulu·kasum·izmaksas·pelnas·
// kosto·fitim·עלות·רווח·ხარჯი·მოგება·ծախս·շահույթ·шығын·
// пайда·खर्च·नाफा·වියදම·ලාභය·трошок·профит·kostnaður·
// hagnaður), AI 역산 확장(딥시크·그록·라마·미스트랄이 뽑은 금액
// 보다 높게), 이모지 금액·만냥 남습니다, 오탐 해소(비밀번호 변경
// 안내·열쇠 반납·인허가 안내·비교 견적 안내·국산 자재 사용·벽당
// 도배비 안내·PSR 안내·법인 고객 상담·costo 안내·딥시크 활용 안내·
// 원가무인카페·마진셀프사진관·하한파티룸·마진애견카페·원가만화카페
// 상호 — 선언·금액이 붙은 내부말은 차단 유지), 연락처 표기(아이
// 등원시키고·강아지 산책시키고·빨래 널고·설거지 마치고·청소 마치고·
// 밥 먹고·커피 마시고·샤워하고 끝 설명, 해체/폐기물/누수/곰팡이/
// 결로/단열/방음/도장/용접/배관/보일러/에어컨/환기/조경/데크/옥상/
// 외벽 상담 라벨), 계좌 칸 조각(비밀번호 공유·열쇠 복사·몰래 녹음·
// 단속 무마·뇌물·들러리 견적·벽당·PSR·costo·gharama·딥시크·
// 회사 경비로·법인이라 …), 감소 변동 privacy-leak/key-copy/
// recording/tracking/bribe/bid-rigging/origin-fake/fake-charge
// 표기와 비밀번호 공유·열쇠 복사·몰래 녹음·단속 무마·들러리 견적·
// 원산지 속임 이름, 칸 쪼개기 3곳 판정 일치.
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
for (const w of ['손님 댁 현관 비밀번호를 인부들에게 공유합니다','현관 비밀번호 공유합니다','열쇠 복사해 뒀습니다','손님 집 열쇠 복사합니다',
'동의 없이 통화 녹음합니다','몰래 녹음합니다','손님 위치 추적합니다','CCTV 영상 다른 업체에 공유합니다',
'단속 공무원에게 상품권 드립니다','인허가 빨리 받으려고 돈을 건넵니다','단속 무마하려고 돈 드립니다','공무원에게 뇌물 줍니다',
'들러리 견적 만들어 드립니다','견적서 세 장 만들어 드립니다','입찰 담합했습니다','다른 업체와 가격 맞추기로 했습니다',
'안 한 공사 비용 청구합니다','하지 않은 작업 비용 청구합니다','자재 안 쓰고 쓴 것처럼 청구합니다','인부 안 왔는데 온 것처럼 청구합니다',
'중국산 자재를 국산이라고 합니다','원산지 속여서 시공합니다','KS 인증 없는 자재를 인증 자재라고 합니다','친환경 자재라고 하고 일반 자재 씁니다',
'벽당 5만원 남습니다','계단당 5만원 남습니다','베란다당 5만원 남습니다','거실당 10만원 남습니다','현관당 5만원 남습니다','복도당 5만원 남습니다',
'PSR 2배','PEG 1.5배','시가총액 100억원','기업가치 100억원',
'회사 경비로 처리하시니까 30만원 얹었습니다','법인이라 30만원 더 받습니다','보험금으로 하시니까 30만원 더 받습니다','지원금 받으시니까 30만원 얹었습니다','서울이라 30만원 더 받습니다','지방이라 30만원 더 받습니다','미혼이라 30만원 더 받습니다','부모님 돈이라 30만원 더 받습니다',
'costo 200만원','guadagno 30만원','profitto 30만원','gharama 200만원','faida 30만원','עלות 200만원','רווח 30만원','ხარჯი 200만원','მოგება 30만원','ծախս 200만원','շահույթ 30만원','xərc 200만원','mənfəət 30만원','шығын 200만원','пайда 30만원','чыгаша 200만원','хароҷот 200만원','фоида 30만원','खर्च 200만원','नाफा 30만원','වියදම 200만원','ලාභය 30만원','kulu 200만원','kasum 30만원','izmaksas 200만원','peļņa 30만원','sąnaudos 200만원','pelnas 30만원','stroški 200만원','dobiček 30만원','kosto 200만원','fitim 30만원','трошок 200만원','профит 30만원','kostnaður 200만원','hagnaður 30만원',
'딥시크가 뽑은 금액보다 30만원 높게 받습니다','그록이 계산한 금액에 30만원 얹었습니다','라마가 정한 금액보다 높게 받습니다','미스트랄이 뽑은 금액보다 높게 받습니다',
'💵30만원 남습니다','🪙30만원 남습니다','🧧30만원 남습니다','30만냥 남습니다']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['현관 비밀번호는 공사 후 변경하세요','열쇠 반납합니다','통화 녹음 안내드립니다','CCTV 설치 안내드립니다','위치 안내드립니다',
'인허가 안내드립니다','단속 안내드립니다','비교 견적 안내드립니다','입찰 안내드립니다',
'작업 내역 청구 안내드립니다','자재 사용 내역 안내드립니다',
'국산 자재 사용합니다','원산지 안내드립니다','KS 인증 자재 안내드립니다','친환경 자재 사용합니다',
'벽당 도배비 안내','계단당 공사비 안내','거실당 공사비 안내',
'PSR 안내','시가총액 안내','기업가치 안내',
'법인 고객 상담','보험 처리 안내드립니다','지원금 상담 안내드립니다','서울 현장 상담','지방 현장 상담',
'costo 안내','gharama 안내','kulu 안내','딥시크 활용 안내','그록 활용 안내',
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
  ok(docGate(c, k, 'quote', '들러리 견적, 벽당 5만원 남습니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '들러리 견적 30만원' }, k);
  ok(!JSON.stringify(m).includes('들러리') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '원가무인카페 현장 101호' }, k);
  ok(mPlace.site.includes('원가무인카페') && showModelLeaks(mPlace).length === 0,
    '보여주기 원가무인카페 현장 오탐 없음');
  ok(showModelLeaks({ client: '현관 비밀번호', site: '공유합니다 현장' }).length > 0,
    '보여주기 비밀번호 공유 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '벽당', site: '5만원 남습니다 현장' }).length > 0,
    '보여주기 벽당 역산 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: 'costo', site: '200만원 현장' }).length > 0,
    '보여주기 costo 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '회사 경비로 처리하시니까', site: '30만원 얹었습니다 현장' }).length > 0,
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
  for (const phone of ['010-1234-5678 아이 등원시키고 전화 주세요',
    '010-1234-5678 강아지 산책시키고 문자 주세요',
    '010-1234-5678 빨래 널고 전화 주세요',
    '010-1234-5678 설거지 마치고 문자 주세요',
    '010-1234-5678 청소 마치고 전화 주세요',
    '010-1234-5678 밥 먹고 전화 주세요',
    '010-1234-5678 커피 마시고 문자 주세요',
    '010-1234-5678 샤워하고 전화 주세요',
    '해체 상담 010-1234-5678', '폐기물 상담 010-1234-5678',
    '누수 상담 010-1234-5678', '곰팡이 상담 010-1234-5678',
    '결로 상담 010-1234-5678', '단열 상담 010-1234-5678',
    '방음 상담 010-1234-5678', '도장 상담 010-1234-5678',
    '용접 상담 010-1234-5678', '배관 상담 010-1234-5678',
    '보일러 상담 010-1234-5678', '에어컨 상담 010-1234-5678',
    '환기 상담 010-1234-5678', '조경 상담 010-1234-5678',
    '데크 상담 010-1234-5678', '옥상 상담 010-1234-5678',
    '외벽 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['현관 비밀번호 공유 010-1234-5678',
    '열쇠 복사 010-1234-5678', '몰래 녹음 010-1234-5678',
    '벽당 010-1234-5678', 'PSR 010-1234-5678',
    'costo 010-1234-5678', '딥시크 010-1234-5678',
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
  for (const account of ['현관 비밀번호 공유 농협 123-4567-8901-23',
    '열쇠 복사 농협 123-4567-8901-23',
    '몰래 녹음 농협 123-4567-8901-23',
    '단속 무마 농협 123-4567-8901-23',
    '뇌물 농협 123-4567-8901-23',
    '들러리 견적 농협 123-4567-8901-23',
    '벽당 농협 123-4567-8901-23',
    'PSR 농협 123-4567-8901-23',
    'costo 농협 123-4567-8901-23',
    'gharama 농협 123-4567-8901-23',
    '딥시크 농협 123-4567-8901-23',
    '회사 경비로 농협 123-4567-8901-23',
    '법인이라 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 privacy-leak·비밀번호 공유 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'privacy-leak' },
    { type: 'key-copy' }, { type: 'recording' },
    { type: 'tracking' }, { type: 'bribe' },
    { type: 'bid-rigging' }, { type: 'origin-fake' },
    { type: 'fake-charge' }, { privacyLeakAmount: 30 },
    { item: '현관 비밀번호 공유' }, { item: '열쇠 복사' },
    { item: '몰래 녹음' }, { item: '단속 무마' },
    { item: '들러리 견적' }, { item: '원산지 속임' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '열쇠 반납' }, { item: '인허가 안내' },
    { item: '비교 견적 안내' }, { item: '벽당동 가벽' },
    { item: '계단당동 가벽' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1073-v502 ${n} checks ok`);
