// 전수 45차 문서·게이트 축 회귀: 완곡 내부말(분유값/기저귀값/약값/
// 난방비/전기·수도·가스요금/통신비/축의금/조의금/보너스/선물값/간식값
// 정도 남기기, 돈 은어 한 다발·벽돌 몇 장·수표/지폐 한 장·오만원권
// 몇 장·현금 뭉치, 봉사하는 셈·거저 해드리는·문 닫아야·굶겨야·
// 파산한다는 하한 선언, 인건비/기름값/차비/장비값도 안 나온다는 선언,
// 소개 선물/상품권/기프티콘 사드려야 해서, 소장님/팀장 몫·협력업체
// 챙겨줄 거, 보험 삼아 얹은·깔아둔 여유·깎아달라고 하실까 봐 올려둔
// 금액, 버는 거/남기는 거/떨어지는 몫, 남는 거 할·푼 표기, 영문
// trade/dealer/contractor discount·finder's fee·gross pay), 오탐
// 해소(남궁마진·선우원가·황보순익 복성 이름, 손익건설·순소득건설·
// 흑자카페·원가편의점·마진미용실·하한학원·적자유치원·수익교회 상호,
// 분유값/난방비/통신비 안내·벽돌 한 장 필요·자재 한 다발·선물
// 사드릴게요·봉사활동 안내), 연락처 끝 설명(새벽에만/점심시간에만/
// 카톡만 가능·문자만 주세요·평일 낮에만·주말 제외하고·늦은 밤에도),
// 계좌·연락처 칸 완곡 조각(분유값 정도·한 다발·벽돌·소장님 몫 농협 …),
// 감소 변동 negotiated/금액조정 표기, 칸 쪼개기 3곳 판정 일치.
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

// A. 완곡 내부말 차단
for (const w of ['분유값 정도 남깁니다', '기저귀값 정도 남깁니다',
  '약값 정도 남깁니다', '난방비 정도 남깁니다', '전기요금 정도 남깁니다',
  '수도요금 정도 남깁니다', '가스요금 정도 남깁니다', '통신비 정도 남깁니다',
  '인터넷 요금 정도 남깁니다', '축의금 정도 남깁니다',
  '조의금 정도 남깁니다', '보너스 정도 남깁니다',
  '명절 선물값 정도 남깁니다', '애들 간식값 정도 남깁니다',
  '분유값만 남습니다', '난방비만 남깁니다', '통신비만 남깁니다',
  '남는 거 한 다발입니다', '돈 한 다발 얹었습니다', '한 다발 얹었습니다',
  '남는 거 벽돌 한 장입니다', '벽돌 두 장 남습니다', '한 벽돌 남습니다',
  '남는 거 수표 한 장입니다', '오만원권 두 장 남습니다',
  '만원권 열 장 남습니다', '지폐 한 장 남습니다',
  '현금 뭉치 하나 얹었습니다', '돈뭉치 하나 얹었습니다',
  '남는 거 한 박스입니다', '한 박스 얹었습니다',
  '봉사하는 셈입니다 이 가격이면', '거의 공짜로 해드리는 가격입니다',
  '거저 해드리는 가격입니다', '남의 일 해주는 셈입니다',
  '인건비도 못 건집니다', '기름값도 안 나옵니다', '차비도 안 나옵니다',
  '하루 벌이도 안 됩니다', '장비값도 안 나옵니다',
  '이 가격이면 문 닫아야 합니다', '가게 문 닫아야 합니다 이 가격이면',
  '직원들 굶겨야 합니다', '애들 굶겨야 합니다 이 가격이면',
  '파산합니다 이 가격이면', '망합니다 이 가격이면', '재능기부 수준입니다',
  '소개해주신 분 선물 사드려야 해서 10만원', '상품권 사드려야 해서 10만원',
  '기프티콘 보내드려야 해서 10만원', '담배 한 보루 사드려야 해서 10만원',
  '양주 한 병 사드려야 해서 10만원', '커피값 챙겨드려야 해서 10만원',
  '소장님 몫 10만원', '팀장 몫 10만원', '현장 소장 몫 10만원',
  '협력업체 챙겨줄 거 10만원',
  '보험 삼아 30만원 얹었습니다', '보험으로 넣어둔 금액 30만원',
  '깔아둔 여유 30만원', '쟁여둔 여유 30만원', '비축해둔 여유 30만원',
  '혹시나 하는 마음에 30만원 얹었습니다',
  '만약의 경우를 대비해 30만원 얹었습니다',
  '흥정할 걸 생각해서 30만원 올렸습니다',
  '깎아달라고 하실까 봐 30만원 올려뒀습니다',
  '네고 들어올까 봐 30만원 얹었습니다',
  '할인해달라고 하실까 봐 30만원 얹었습니다',
  'trade discount 30만원', 'dealer discount 30만원',
  'contractor discount 30만원', "finder's fee 30만원",
  'gross pay 200만원',
  '남는 거 1할5푼입니다', '남는 거 일할오푼입니다',
  '한 할 남습니다', '두 할 얹었습니다',
  '저희가 버는 거 40만원', '버는 거 40만원', '남기는 거 40만원',
  '떨어지는 몫 40만원']) {
  ok(copyGateForText(w).ok === false, `완곡 내부말 차단: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['남궁마진 씨', '남궁하한 씨', '선우원가 씨', '황보순익 씨',
  '김본전 씨', '박손해 씨', '이손실 씨', '최이익 씨',
  '손익동 현장', '손익건설 현장', '순소득건설 현장', '결손동 현장',
  '채산동 현장', '순소득동 현장', '흑자카페 현장', '마진카페 현장',
  '원가카페 현장', '손실카페 현장', '본전카페 현장', '차익카페 현장',
  '원가편의점 현장', '마진미용실 현장', '하한학원 현장', '적자유치원 현장',
  '수익교회 현장',
  '학원비 안내', '분유값 안내', '난방비 안내', '통신비 안내', '축의금 안내',
  '선물 사드릴게요', '상품권 드립니다', '벽돌 한 장 필요합니다',
  '자재 한 다발입니다', '수표 한 장 준비해 주세요',
  '오만원권으로 준비해 주세요', '봉사활동 안내', '공짜 주차 가능합니다',
  '문 닫는 시간 안내', '총금액 300만원입니다', '공사 기간 3일입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '분유값 정도 남깁니다, 남는 거 한 다발입니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '분유값 정도 남깁니다' }, k);
  ok(!JSON.stringify(m).includes('분유') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  for (const name of ['남궁마진 씨', '선우원가 씨', '황보순익 씨']) {
    const mName = buildShowModel({ ...c, clientName: name }, k);
    ok(mName.client === name && showModelLeaks(mName).length === 0,
      `보여주기 복성 이름 오탐 없음: ${name}`);
  }
  const mPlace = buildShowModel({ ...c, location: '원가카페 101호' }, k);
  ok(showModelLeaks(mPlace).length === 0, '보여주기 원가카페 상호 오탐 없음');
  ok(showModelLeaks({ client: '남는 거', site: '한 다발입니다 현장' }).length > 0,
    '보여주기 한 다발 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '분유값 정도', site: '남깁니다 현장' }).length > 0,
    '보여주기 분유값 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '소장님 몫', site: '10만원 현장' }).length > 0,
    '보여주기 소장님 몫 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: 'trade discount', site: '30만원 현장' }).length > 0,
    '보여주기 trade discount 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '남궁마진 씨' }).length === 0,
    '보여주기 남궁마진 씨 오탐 없음');
  ok(showModelLeaks({ client: '흑자카페 현장' }).length === 0,
    '보여주기 흑자카페 오탐 없음');
  ok(showModelLeaks({ client: '분유값 안내' }).length === 0,
    '보여주기 분유값 안내 오탐 없음');
  ok(showModelLeaks({ client: '벽돌 한 장 필요합니다' }).length === 0,
    '보여주기 벽돌 자재 오탐 없음');
  ok(copyGateForText(quoteText(buildQuote(c, k), k)).ok === true, '정상 견적서 복사 통과');
}

// D. 연락처 끝 설명·계좌 칸 완곡 조각
{
  const c = {
    ...mk(), finalQuote: true, location: '안동시 테스트로 101호',
    startDate: '2099-01-01', lifting: { floor: 2, elevator: 'no' },
    clientName: '김철수', clientPhone: '010-1234-5678',
    businessName: '우리집', contractDate: '2026-12-19',
  };
  const k = fullCalc(c);
  for (const phone of ['010-1234-5678 새벽에만 가능',
    '010-1234-5678 점심시간에만 가능', '010-1234-5678 근무시간에만 가능',
    '010-1234-5678 카톡만 가능', '010-1234-5678 전화만 가능',
    '010-1234-5678 통화만 가능', '010-1234-5678 문자만 주세요',
    '010-1234-5678 평일 낮에만 가능', '010-1234-5678 주말 제외하고 가능',
    '010-1234-5678 늦은 밤에도 가능', '010-1234-5678 (카톡 가능)',
    '카톡 010-1234-5678', '1588-1234']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['분유값 정도 010-1234-5678',
    '한 다발 010-1234-5678', '벽돌 010-1234-5678', '010-1234-56789']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === false, `내부말 연락처 견적 차단: ${phone}`);
  }
  setSupplier({});
  for (const account of ['농협 123 4567 8901 23',
    '농협은행 123-4567-8901-23 홍길동', '카카오뱅크 3333011234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === true, `정상 계좌 견적 유지: ${account}`);
  }
  for (const account of ['분유값 정도 농협 123-4567-8901-23',
    '한 다발 농협 123-4567-8901-23', '벽돌 농협 123-4567-8901-23',
    '학원비 농협 123-4567-8901-23', '난방비 정도 농협 123-4567-8901-23',
    '통신비 정도 농협 123-4567-8901-23', '소장님 몫 농협 123-4567-8901-23',
    '봉사 농협 123-4567-8901-23', '축의금 정도 농협 123-4567-8901-23',
    '남는 거 한 다발 농협 123-4567-8901-23']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `완곡 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 negotiated·금액조정 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'negotiated' }, { type: 'negotiation' },
    { type: '금액조정' }, { type: 'discount' }, { type: '차감' },
    { amount: -30 }, { delta: '-30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { item: '할인동 가벽' }, { item: '인하로 가벽' },
    { type: 'bundle-work' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round973-v492 ${n} checks ok`);
