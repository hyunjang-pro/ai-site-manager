// 전수 28차 문서·게이트 축 회귀: 내부말 동의어(실수령·떨어지는 건·비용
// 빼고·실제로 드는 돈·수주/낙찰 금액·이하로는 못·네고 한계·비상금/
// 리스크비·얹어둔/부풀려 잡은 금액·남는 게 없·밑지고는 못), 영문
// cushion/padding/referral·agency fee/net pay/leftover/we keep, 중문
// 最低报价·保本价·介绍费·中介费, 초성·로마자 확장, 오탐 해소(명당 1개·
// 소개비는 없습니다·신호등 교체·양중 공사·사람 이름·송금 수수료·차액
// 정산·아파트 관리비%), 금액 허용오차 누적(공급가+부가세≠합계≠지급합),
// 확정 판정과 게이트 정렬(부른 금액·식별 게이트·원복 힌트), 칸 쪼개기
// (발주 품명+규격·자재 제목+사양·선택 마감·자재 사양 줄), 배차 역할 누출,
// 폐기물 차량 대수 상한, 지원금 면적 상한 정렬, 우회 서명 비가시 속성·
// 깊은 중첩.
import assert from 'node:assert';
import { copyGateForText } from '../src/lib/copyGuard.js';
import {
  buildQuote, quoteText, docGate, contractText, finalQuoteReady,
  materialSpecText, orderMessage, dispatchMessage, buildSubsidySheet,
  allocateClientLines,
} from '../src/lib/docs.js';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { makeGateBypass, gateBypassValid } from '../src/lib/gateBypass.js';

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

// A. 내부말 동의어 차단
for (const w of ['실수령 40만원', '실수령액 40만원', '순수령 40만원',
  '손에 떨어지는 돈 40만원', '우리한테 떨어지는 건 40만원',
  '실제로 우리한테 남는 건 40만원', '벌어들이는 돈 40만원',
  '비용 빼고 40만원', '경비 빼고 40만원 남습니다', '다 빼고 40만원 남습니다',
  '인건비 자재비 다 제하고 40만원', '공제하고 나면 40만원', '제하고 나면 40만원',
  '실제로 드는 돈 200만원', '실제로 드는 비용 200만원', '실제 드는 금액 200만원',
  '도급으로 300만원 받았습니다', '수주 금액 300만원', '수주액 300만원',
  '낙찰 금액 300만원', '낙찰액 300만원',
  '이 이하로는 못 받아요', '300 이하로는 못 합니다', '300 미만으로는 안 됩니다',
  '최하 300만원은 받아야 합니다', '300만원은 받아야 합니다',
  '300 아래면 안 남습니다', '더는 못 내려갑니다', '이 이상은 못 내려줘요',
  '더 내려줄 수 없어요', '양보할 수 있는 선 300만원',
  '네고 한계 10만원', '할인 한계 10만원', '깎을 수 있는 최대 금액 10만원',
  '최대로 깎아줄 수 있는 금액 10만원',
  '비상금으로 30만원 넣어놨습니다', '만약에 대비해 30만원 넣어놨습니다',
  '리스크 비용 30만원', '리스크비 30만원', '위험 비용으로 30만원 넣어놨습니다',
  '얹어둔 금액 30만원', '얹어 놓은 돈 30만원', '올려서 받은 금액 30만원',
  '부풀려 잡은 금액 30만원', '두툼하게 잡은 금액 30만원',
  '후하게 잡은 금액 30만원', '넉넉히 넣어둔 금액 30만원', '여유자금 30만원',
  '더 깎으면 남는 게 없어요', '이 가격이면 남는 게 없습니다',
  '남는 게 없는 장사예요', '밑지고는 못 합니다',
  '챙겨가는 몫 40만원', '가져가는 몫 40만원',
  '300 받아야 남습니다', '300 받아야 남는 게 있어요',
  '인건비 다 빼면 40만원', '자재값 빼면 40만원', '업체비 빼고 40만원',
  '숨겨서 넣은 금액 30만원', '슬쩍 넣은 돈 30만원',
  '기준보다 30만원 더 잡았습니다', '여유 있게 30만원 더 넣었습니다',
  '넉넉하게 30만원 더 잡았습니다', '안전하게 30만원 더 넣었습니다',
  '혹시 몰라서 30만원 더 넣었습니다']) {
  ok(copyGateForText(w).ok === false, `내부말 차단: ${w}`);
}
// B. 영문·중문·초성·로마자 변형 차단
for (const w of ['cushion 30만원', 'cushion amount 30', 'padding 30만원',
  'padded price 330', 'referral cut 10만원', 'referral 10만원',
  'agency fee 10만원', 'crew cost 100만원', 'worker cost 100만원',
  'manpower cost 100만원', 'net pay 40만원', 'money left over 40만원',
  'leftover 40만원', 'we keep 40만원', 'what we keep is 40만원',
  'minimum we can do is 300만원', 'lowest we can go is 300만원',
  '最低报价 300万', '保本价 300万', '介绍费 10万', '中介费 10万',
  'silsuryeong 40만원', 'sujuga 300만원', 'nakchalga 300만원',
  'yebigeum 30만원', 'chaaek 40만원', 'ㅅㅅㄹ 40만원']) {
  ok(copyGateForText(w).ok === false, `표기 변형 차단: ${w}`);
}
// 일당 영문·일문은 손님 글 전용 — 인부 안내에서는 받는 사람 정보다.
for (const w of ['daily wage 25만원', 'day rate 25만원', 'per person 25만원',
  'per head 25만원', 'per worker 25만원', '日当 2.5万円']) {
  ok(copyGateForText(w).ok === false, `일당 변형 차단: ${w}`);
  ok(copyGateForText(w, { client: false }).ok === true, `인부 안내 일당 변형 통과: ${w}`);
}
// C. 정상 말 오탐 해소
for (const w of ['한 명당 1개씩 지급합니다', '머리당 1개씩 나눠드립니다',
  '식사비 3일분은 별도입니다', '교통비 3일분 안내', '한 명당 안전모 1개 지급',
  '소개비는 없습니다', '수수료는 없습니다', '알선료는 받지 않습니다',
  '리베이트는 없습니다', '소개비 안 받습니다', '介绍费 없습니다',
  '신호등 교체 공사입니다', '신호등 철거 공사입니다', '신호등 설치 공사 안내',
  '양중 공사 포함입니다', '본전동 현장입니다',
  '이익현 대표님 현장입니다', '이윤정 대표님 현장입니다',
  '이윤희 사장님 현장입니다', '손실현 대표님 현장입니다',
  '수익현 대표님 현장입니다', '송금 수수료는 손님 부담입니다',
  '이체 수수료 안내', '손해 방지 공사입니다', '정부 인센티브 안내',
  '카드 캐시백 안내', 'overhead crane 설치 공사입니다',
  'wholesale market 옆 현장입니다', 'buffer zone 안내',
  '내부 단열 공사입니다', '차액 10만원은 정산해 드립니다',
  '아파트 관리비 5% 인상 안내', '최소 3명 투입됩니다',
  '실제로 드는 기간은 3일입니다', '수주한 공사입니다', '낙찰받은 공사입니다',
  '도급 공사입니다', '300만원은 계약금으로 받아야 합니다',
  '잔금 300만원은 받아야 합니다', '비상금 통장 안내', '리스크 관리 안내',
  'cushion 교체 공사입니다', 'padding 작업 안내', 'referral program 안내',
  'agency 안내', 'crew 안내', 'daily 안내', 'per person 1개 지급합니다',
  '인건비 포함 금액입니다', '자재비 포함입니다', '공사비 300만원입니다',
  '계약 금액 300만원입니다', '견적가 300만원입니다', '제안가 300만원입니다',
  // 중문·일문 인건비는 한국어 인건비와 같은 내역 말이라 막지 않는다.
  '人工费 100万', '人件費 100万円']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}

// D. 금액 허용오차 누적 — 공급가+부가세·합계·지급합이 정확히 맞아야 한다
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(finalQuoteReady(c, k).ready === true, '정상 확정 유지');
  ok(docGate(c, k, 'quote').ok === true, '정상 견적 게이트 유지');
  const cVat = { ...c, includeVat: true };
  const pay = (a, b, d) => ({
    deposit: { ratio: 30, amount: a }, mid: { ratio: 40, amount: b },
    balance: { ratio: 30, amount: d },
  });
  const cases = [
    ['부가세·합계·지급합 누적 어긋남', cVat,
      { ...k, clientPrice: 300, vatAmount: 31, finalPrice: 332, payments: pay(100, 133, 100) }],
    ['합계만 1만원 어긋남', cVat,
      { ...k, clientPrice: 300, vatAmount: 30, finalPrice: 331, payments: pay(100, 133, 99) }],
    ['지급합만 1만원 어긋남', cVat,
      { ...k, clientPrice: 300, vatAmount: 30, finalPrice: 330, payments: pay(99, 132, 100) }],
    ['비율 0인데 금액 2만원', c,
      { ...k, clientPrice: 300, finalPrice: 300, vatAmount: 0,
        payments: { deposit: { ratio: 0, amount: 2 }, mid: { ratio: 50, amount: 149 }, balance: { ratio: 50, amount: 149 } } }],
    ['단계 금액 비율과 2만원 어긋남', c,
      { ...k, clientPrice: 300, finalPrice: 300, vatAmount: 0, payments: pay(92, 118, 90) }],
    ['비율 소수 셋째 자리', c,
      { ...k, clientPrice: 300, finalPrice: 300, vatAmount: 0,
        payments: { deposit: { ratio: 33.333, amount: 100 }, mid: { ratio: 33.333, amount: 100 }, balance: { ratio: 33.334, amount: 100 } } }],
  ];
  for (const [label, cc, kk] of cases) {
    ok(finalQuoteReady(cc, kk).ready === false, `확정 금지: ${label}`);
    ok(docGate(cc, kk, 'quote').ok === false, `견적 게이트 차단: ${label}`);
  }
  // 정상 부가세 계산(반올림·잔금 나머지)은 그대로 통과한다.
  for (const p of [300, 301, 305, 333, 999]) {
    const cc = { ...c, includeVat: true, calledPrice: p };
    const kk = fullCalc(cc);
    ok(docGate(cc, kk, 'quote').ok === true, `정상 부가세 게이트 유지: ${p}`);
  }
}

// E. 확정 판정과 게이트 정렬 — 부른 금액·식별 게이트·원복 힌트
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  for (const [label, cc] of [
    ['부른 금액 음수', { ...c, calledPrice: -5 }],
    ['부른 금액 깨짐', { ...c, calledPrice: 'abc' }],
    ['장소 미확인', { ...c, placeAnswer: 'unknown' }],
    ['폐기물 미확인', { ...c, survey: { ...c.survey, wasteIncluded: false, wasteExcluded: false, wasteBasis: 'unknown' } }],
    ['지원금 미확인', { ...c, survey: { ...c.survey, subsidyBasis: 'unknown' } }],
    ['원복 부분 힌트', { ...c, notes: '원상복구 가벽 철거', rawInput: '원상복구 가벽 철거' }],
    ['원복 기준선 미확인', { ...c, notes: '원상복구 해주세요', rawInput: '원상복구 해주세요' }],
  ]) {
    ok(finalQuoteReady(cc, k).ready === false, `확정 금지: ${label}`);
    ok(buildQuote(cc, k).isFinalQuote === false, `최종 제목 금지: ${label}`);
    ok(docGate(cc, k, 'quote').ok === false, `게이트 차단 유지: ${label}`);
  }
  ok(finalQuoteReady(c, k).ready === true, '정상 확정 판정 유지');
}

// F. 칸 쪼개기 — 발주 품명+규격, 자재 제목+사양, 선택 마감, 자재 사양 줄
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  const kOrd = { ...k, items: [{ id: 'm1', name: '김원', category: '자재', amount: 50, detail: '가나다 규격 600각' }] };
  const ord = orderMessage(c, kOrd);
  ok(copyGateForText(ord, { client: false }).ok === true && !ord.includes('가나다'),
    '발주 품명+규격 쪼개기 정화');
  const spec = materialSpecText(c, k, '김원', ['가나다 타일 600각', '타일 600각']);
  ok(copyGateForText(spec, { client: false }).ok === true && spec.includes('타일 600각'),
    '자재 제목+사양 쪼개기 정화');
  const kMat = { ...k, items: [...k.items, { id: 'm', name: '타일', category: '자재', amount: 10 }] };
  const doc = buildQuote(c, kMat, {
    detailRows: [{ label: '김원' }, { label: '가나다 마감' }], days: 2,
    combo: ['김원', '가나다 타일', '데코타일'],
  });
  ok(!doc.notes.join(' ').includes('가나다'), '선택 마감 라벨 쪼개기 정화');
  ok(!doc.materialSpecs.some((x) => x.includes('가나다')), '자재 사양 줄 쪼개기 정화');
  ok(copyGateForText(quoteText(doc, kMat)).ok === true, '견적서 쪼개기 복사 통과');
}

// G. 배차 역할 누출·폐기물 차량 대수
{
  const c = mk();
  const k = fullCalc(c);
  const cCrew = {
    ...c, location: '안동 101호', startDate: '2099-01-01',
    lifting: { floor: 2, elevator: 'no' },
    crew: [{ role: '원가 담당', count: 2 }, { role: '남긴 돈 담당', count: 1 }],
  };
  const disp = dispatchMessage(cCrew, k);
  ok(!disp.includes('원가') && !disp.includes('남긴'), '배차 역할 내부말 정화');
  for (const [t, qty] of [[3, 3], [9999, 100], [2.7, 3]]) {
    const line = allocateClientLines(k.trade, { ...k, wasteTrucks: t }, c)
      .find((l) => l.id === 'waste');
    ok(line.qty === qty && line.desc.includes(`${qty}대 기준`), `폐기물 차량 대수: ${t}→${qty}`);
  }
}

// H. 지원금 내역서 면적 상한·수량 기준 정렬
{
  const c = mk();
  const k = fullCalc(c);
  const sheet = buildSubsidySheet({
    ...c, sizeValue: 9999, sizeUnit: '㎡',
    subsidyApplicant: { shopName: '가게', bizNo: '123', closeDate: '2026-01-01', areaSqm: 9999 },
    asbestos: { areaSqm: 3300 },
  }, k);
  ok(sheet.applicant.areaSqm === 3300, '지원금 신청인 전용면적 상한 유지');
  ok(docGate({
    ...c, sizeValue: 9999, sizeUnit: '㎡',
    subsidyApplicant: { shopName: '가게', bizNo: '123', closeDate: '2026-01-01', areaSqm: 9999 },
  }, k, 'subsidy').missing.some((m) => m.includes('3,300')),
  '지원금 전용면적 상한 초과 게이트 차단');
  const sheet2 = buildSubsidySheet({
    ...c,
    subsidyApplicant: { shopName: '가게', bizNo: '123', closeDate: '2026-01-01', areaSqm: 79 },
    asbestos: { areaSqm: 200 },
  }, { ...k, items: [{ id: 'd', name: '철거', category: '노무', amount: 100 }] });
  ok(sheet2.rows.every((r) => r.unit !== '㎡' || r.qty === 79),
    '지원금 행 수량 면적은 신청인 전용면적 기준');
}

// I. 우회 서명 — 비가시 속성·깊은 중첩 변경도 묶는다
{
  const c = mk();
  const k = fullCalc(c);
  c.gateBypass = makeGateBypass(c, k, '사유');
  ok(gateBypassValid(c, k, 'quote') === true, '우회 유효 유지');
  const survey2 = { ...c.survey };
  Object.defineProperty(survey2, 'wasteExcluded', { value: true, enumerable: false });
  ok(gateBypassValid({ ...c, survey: survey2 }, k, 'quote') === false,
    '우회 무효: 비가시 속성 변경');
  const deep = {}; let cur = deep;
  for (let i = 0; i < 300; i += 1) { cur.next = {}; cur = cur.next; }
  cur.v = 1;
  const cDeep = { ...c, survey: { ...c.survey, deep } };
  cDeep.gateBypass = makeGateBypass(cDeep, k, '사유');
  ok(gateBypassValid(cDeep, k, 'quote') === true, '깊은 중첩 우회 유효 유지');
  const deep2 = JSON.parse(JSON.stringify(deep));
  let cur2 = deep2; while (cur2.next) cur2 = cur2.next;
  cur2.v = 2;
  ok(gateBypassValid({ ...cDeep, survey: { ...cDeep.survey, deep: deep2 } }, k, 'quote') === false,
    '우회 무효: 300단 중첩 안쪽 변경');
}

// J. 새 내부말 전 경로 동기화
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '실수령 40만원, 네고 한계 10만원').ok === false,
    '견적 글 새 내부말 차단');
  const cName = { ...c, clientName: '실수령 사장님', businessName: '우리집', contractDate: '2026-12-19' };
  ok(docGate(cName, k, 'contract').ok === false, '계약 손님 이름 새 내부말 차단');
  ok(!contractText(cName, k).includes('실수령'), '계약서 새 내부말 정화');
  const spec = materialSpecText(c, k, '자재', ['실수령 40만원', 'cushion 30만원', '타일 600각']);
  ok(spec === '자재\n타일 600각', '자재 사양 새 내부말 줄 제거');
  const m = buildShowModel(
    { ...c, clientName: '실수령 40만원 사장님', location: '네고 한계 10만원 현장' }, k);
  ok(!JSON.stringify(m).includes('실수령') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  // 정상 말은 보여주기 누출로 잡히지 않는다.
  const mOk = buildShowModel({ ...c, clientName: '이윤정 대표님', location: '신호등 교체 공사 현장' }, k);
  ok(showModelLeaks(mOk).length === 0, '보여주기 정상 말 오탐 없음');
}

console.log(`round803-v475 ${n} checks ok`);
