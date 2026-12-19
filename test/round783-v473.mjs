// 전수 26차 축3 회귀: amountMismatch 누락=불일치(vatAmount·지급 일부·
// planSum 누락, 음수 비율, planInvalid 문자열), docGate 예외 fail-closed,
// 내부말 동의어(단가표·기준가·계산가·앱가·책정가, 최소 받아야·적어도·
// 못해도·아무리 깎아도·지켜야 할 선, 남는 게·남겨야·떨어지는 게·벌어가는·
// 챙겨가는·우리 수입·돈벌이·밑천, 쿠션을/잡비를/예비로/여유로/완충/
// 관리비로%, 내부적으로/내부 계산, 브로커비·소개 몫, 하루값·밥값·점심값·
// 새참값), 영문 복합어(grossmargin 등)·floor is·our share·take-home,
// 보여주기 leaves 렌더 순서(상호+공종 쪼개기), 타입 변형(needsCheck 문자열·
// stage 표기), coherenceSignature 충돌, 번체/일문/로마자/초성/끼우기,
// 오탐 해소(이름+대표님/사장님/원장님, 원가식당·하한역 지명, 신호등
// 맞은편, 로스트치킨, 손해배상, 최소 공사기간, 쿠션 넣어주세요, 차액
// 잔금정산, 할인 상담), 추가작업 중복기록 오탐.
import assert from 'node:assert';
import { copyGateForText } from '../src/lib/copyGuard.js';
import {
  buildQuote, quoteText, docGate, contractText, changeMessage, finalQuoteReady,
  coherenceSignature, materialSpecText, orderMessage, dispatchMessage, estimateSms,
} from '../src/lib/docs.js';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { makeGateBypass, gateBypassValid, gateBypassSignature } from '../src/lib/gateBypass.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const mk = (txt = '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다') => {
  const r = classifyRequest(txt);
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
for (const w of ['밑천 200만원', '들어간 돈 200만원', '들어가는 돈 200만원',
  '나가는 돈 200만원', '실비 200만원', '최소 200만원은 받아야 합니다',
  '최소로 받아야 200만원', '적어도 200만원은 받아야', '못해도 200만원',
  '아무리 깎아도 200만원 아래로는 안 됩니다', '이 아래로는 못 해요 200만원',
  '지켜야 할 선 200만원', '넘기면 안 되는 선 200만원', '남는 게 40만원입니다',
  '남는 건 40만원', '남는 장사 40만원', '떨어지는 게 40만원', '손에 남는 돈 40만원',
  '손에 쥐는 돈 40만원', '벌어가는 돈 40만원', '벌어갈 돈 40만원',
  '챙겨가는 금액 40만원', '가져가는 금액 40만원', '우리 수입 40만원',
  '돈벌이 40만원', '목표로 300만원 잡았습니다', '목표로 잡은 금액 300만원',
  '여유 금액 30만원', '여유로 잡은 30만원', '여유 있게 잡았어요 30만원',
  '쿠션을 넣어 30만원', '잡비를 넣어놨습니다 30만원', '잡비로 넣어둔 30만원',
  '예비로 30만원 넣어놨습니다', '완충 금액 30만원', '관리비로 5% 넣었습니다',
  '단가표대로 200만원', '우리 단가표 기준 200만원', '기준가 200만원',
  '기준 금액 200만원', '계산가 280만원, 부른 금액 300만원', '앱 계산가 280만원',
  '앱가 280만원', '시스템가 280만원', '책정가 280만원', '산정가 280만원',
  '내부적으로 200만원으로 정했습니다', '내부에서 정한 금액 200만원',
  '내부 계산 200만원', '내부 검토 금액 200만원', '브로커비 10만원',
  '중간에 떼주는 돈 10만원', '소개해준 분한테 10만원', '그 사람 몫 10만원',
  '밥값 1만원', '점심값 1만원', '새참값 1만원', '인부 하루값 25만원',
  '기술자 하루값 25만원', '최저로 받아야 300만원', '최소한 받아야 할 금액 300만원',
  '남겨야 40만원', '남겨야 하는 돈 40만원', '떼고 남는 금액 40만원',
  '업체가 가져가는 금액 40만원', '우리한테 떨어지는 금액 40만원', '수입 40만원',
  '기준 단가 20만원', '표준 단가 20만원', '우리 기준 200만원', '앱 기준 200만원',
  '계산 기준 200만원', '최저가액 300만원', '연 12명 투입', '총 투입 인원 12명',
  '폐기율 10%', '인양비 30만원', '상차비 30만원', '인력 하루 단가 25만원']) {
  ok(copyGateForText(w).ok === false, `내부말 차단: ${w}`);
}
// B. 영문 복합어·표기 변형 차단
for (const w of ['floor is 300', 'minimum is 300', 'target is 300', 'reserve is 30',
  'allowance is 30', 'costs are 200', 'our share 40만원', 'company share 40',
  'my share 40만원', 'the cut is 40만원', 'take-home 40만원', 'take home pay 40',
  'our take 40만원', 'company cut 40', 'gross margin 20%', 'net margin 20%',
  'profit margin 20%', 'grossmargin 20%', 'netprofit 40', 'grossprofit 40',
  'operatingprofit 40', 'pretaxprofit 40', 'marginrate 20%', 'profitrate 20%',
  'markuprate 20%', 'costrate 70%', 'reserveprice 300', 'allowanceprice 30',
  'totalmargin 40', 'ourmargin 40', 'mymargin 40', 'companymargin 40',
  'safetymargin 40', 'profitamount 40', 'marginamount 40', 'costamount 200',
  'flooramount 300', 'minimumamount 300', 'targetamount 300', 'safetyamount 300',
  'defenseamount 300', 'bottomprice 300', 'lowestprice 300', 'minimumfloor 300',
  'safetyline 300', 'defenseline 300', 'redlineprice 300', 'kickbackamount 10',
  'commissionamount 10', 'referralamount 10', 'wholesaleamount 200',
  'purchaseamount 200', 'supplieramount 200', 'reserve price 300',
  '底價 300万', '批發價 300万', '進價 300万', '最低價 300万', '純利 40万',
  '淨利 40万', '虧損 40万', '最低価格 300万円', '下請け金額 200万円', '底値 300万円',
  'sonik 40만원', 'hahan 300만원', 'anjeonseon 300만원', 'mokpyoga 300만원',
  'ㅎㅎ 300만원', 'ㅇㅈㅅ 300만원', 'ㅁㅍㄱ 300만원', 'ㅇㄱ은 200만원',
  'ㅁㅈ는 40만원', '원abcdefghijklm가 200만원', '원 진짜 가 200만원',
  '마 진짜 진 40만원']) {
  ok(copyGateForText(w).ok === false, `표기 변형 차단: ${w}`);
}
// C. 정상 말 오탐 해소
for (const w of ['이익훈 대표님 현장입니다', '수익재 대표님', '이윤아 대표님',
  '이윤아 원장님', '손실장 대표님', '이익훈 사장님', '수익재 사장님',
  '이윤아 사장님', '손실장 사장님', '원가식당 앞 현장입니다', '원가병원 앞',
  '원가학교 앞', '하한초등학교 앞', '원가역 앞', '하한역 앞', '본전역 앞',
  '원가네 식당 앞입니다', '마진네 가게 공사', '하한네 마을 현장',
  '안전선네 반찬가게', '목표 가게 공사입니다', '신호등 맞은편 현장입니다',
  '신호등 아래 현장', '신호등 지나서 현장', '신호등 쪽 현장',
  '신호등 건너편 현장', '신호등 앞쪽 현장', '로스트치킨 가게 철거입니다',
  '로스구이 식당 철거', '양중 작업 포함입니다', '양중 장비 사용', '양중기 사용',
  '손해배상 조항을 확인해 주세요', '손해사정사 확인이 필요합니다',
  '최소 공사 기간은 3일입니다', '쿠션 넣어주세요', '자재 여유분 포함입니다',
  '차액은 잔금에서 정산합니다', '차액 정산 안내', '할인 가능 금액은 상담 후 알려드립니다',
  '내부 철거 공사입니다', '식당 식대 포함 메뉴', '교통비 지원 안내',
  '잡비 포함 금액입니다', '고정비 포함 임대료', '카드 수수료 안내',
  '여유 있게 일정 잡았습니다', '목표 완료일은 내일입니다', '예비 자재 포함입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
}
// 인부 안내에서는 밥값·하루값이 받는 사람 정보다.
ok(copyGateForText('밥값 1만원', { client: false }).ok === true, '인부 안내 밥값 통과');

// D. amountMismatch 누락=불일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(finalQuoteReady(c, k).ready === true, '정상 확정 유지');
  ok(docGate(c, k, 'quote').ok === true, '정상 견적 게이트 유지');
  const cases = [
    ['vatAmount 누락', { ...k, vatAmount: undefined }],
    ['vatAmount null', { ...k, vatAmount: null }],
    ['vatAmount 누락+합계 어긋남', { ...k, vatAmount: undefined, finalPrice: k.clientPrice + 30 }],
    ['지급 전체 누락', { ...k, payments: undefined }],
    ['지급 단계 null', { ...k, payments: { deposit: null, mid: { ratio: 40, amount: 0 }, balance: { ratio: 30, amount: 0 } } }],
    ['지급 일부 금액 누락', { ...k, payments: { deposit: { ratio: 30, amount: 1 }, mid: { ratio: 40 }, balance: { ratio: 30, amount: 1 } } }],
    ['지급 일부 금액 null', { ...k, payments: { deposit: { ratio: 30, amount: 1 }, mid: { ratio: 40, amount: null }, balance: { ratio: 30, amount: 1 } } }],
    ['planSum 누락', { ...k, planSum: undefined }],
    ['planSum 문자열 깨짐', { ...k, planSum: 'abc' }],
    ['음수 비율', {
      ...k, planSum: undefined,
      payments: {
        deposit: { ratio: 60, amount: Math.round(k.finalPrice * 0.6) },
        mid: { ratio: 60, amount: Math.round(k.finalPrice * 0.6) },
        balance: { ratio: -20, amount: -Math.round(k.finalPrice * 0.2) },
      },
    }],
    ['비율 합계 90', {
      ...k,
      payments: {
        deposit: { ratio: 30, amount: Math.round(k.finalPrice * 0.3) },
        mid: { ratio: 40, amount: Math.round(k.finalPrice * 0.4) },
        balance: { ratio: 20, amount: k.finalPrice - Math.round(k.finalPrice * 0.3) - Math.round(k.finalPrice * 0.4) },
      },
    }],
    ['비율과 어긋난 지급 금액', {
      ...k,
      payments: {
        deposit: { ratio: 30, amount: 1 },
        mid: { ratio: 40, amount: k.finalPrice - 2 },
        balance: { ratio: 30, amount: 1 },
      },
    }],
    ['planInvalid 문자열', { ...k, planInvalid: 'true' }],
    ['planInvalid 1', { ...k, planInvalid: 1 }],
  ];
  for (const [label, kk] of cases) {
    ok(finalQuoteReady(c, kk).ready === false, `확정 금지: ${label}`);
    ok(docGate(c, kk, 'quote').ok === false, `견적 게이트 차단: ${label}`);
  }
  // 지급 단계 null이어도 문서 생성은 죽지 않고 게이트가 막는다.
  const kNull = cases[4][1];
  ok(buildQuote(c, kNull).title.includes('견적서'), '지급 null 문서 생성 무예외');
  ok(docGate({ ...c, clientName: '홍길동', businessName: '우리집', contractDate: '2026-12-19' }, kNull, 'contract').ok === false,
    '지급 null 계약 게이트 차단');
  ok(!contractText({ ...c, clientName: '홍길동', businessName: '우리집', contractDate: '2026-12-19' }, kNull).includes('NaN'),
    '지급 null 계약서 NaN 없음');
}

// E. docGate 예외 fail-closed + 타입 변형
{
  const c = mk(); const k = fullCalc(c);
  const evil = { ...c };
  Object.defineProperty(evil, 'clientName', { get() { throw new Error('boom'); } });
  ok(docGate(evil, k, 'contract').ok === false, '게이트 예외 fail-closed');
  ok(finalQuoteReady({ ...c, finalQuote: true, needsCheck: 'true' }, k).ready === false, 'needsCheck 문자열 확정 금지');
  ok(finalQuoteReady({ ...c, finalQuote: true, needsCheck: 1 }, k).ready === false, 'needsCheck 1 확정 금지');
  ok(finalQuoteReady({ ...c, finalQuote: true, needsCheck: 'false' }, k).ready === true, 'needsCheck false 표기 확정 유지');
  ok(finalQuoteReady({ ...c, finalQuote: true, stage: 'Prelim' }, k).ready === false, 'stage Prelim 확정 금지');
  ok(finalQuoteReady({ ...c, finalQuote: true, stage: 'prelim ' }, k).ready === false, 'stage prelim 공백 확정 금지');
  ok(finalQuoteReady({ ...c, finalQuote: 'true' }, k).ready === true, 'finalQuote 문자열 확정 인정');
  ok(docGate({ ...c, finalQuote: 'true' }, { ...k, identifyComplete: false }, 'quote').ok === false,
    'finalQuote 문자열 식별 게이트');
  ok(finalQuoteReady({ ...c, finalQuote: true }, { ...k, belowFloor: 'false' }).ready === true, 'belowFloor false 표기 확정 유지');
  ok(finalQuoteReady({ ...c, finalQuote: true }, { ...k, belowFloor: 0 }).ready === true, 'belowFloor 0 확정 유지');
  ok(docGate({ ...c, sizeUnknown: 'false' }, k, 'quote').ok === true, 'sizeUnknown false 표기 게이트 유지');
  // 규모 빈값은 플래그가 없어도 가정 규모다.
  ok(docGate({ ...c, sizeValue: '', sizeUnit: '' }, k, 'quote').ok === false, '규모 빈값 견적 차단');
  ok(docGate({ ...c, sizeValue: 0, sizeUnit: '모름' }, k, 'estimate').ok === false, '규모 0/모름 문자 차단');
  ok(buildQuote({ ...c, sizeValue: '', sizeUnit: '' }, k).summary.includes('규모 미정'), '규모 빈값 요약 추정 표시');
  // 핵심 제외 동의어·conditional 문자열
  for (const cat of ['인건비', '인력비', '운반비', '처리비', '노무비', '폐기물처리']) {
    const kk = { ...k, items: [...(k.items || []), { id: 'x1', name: cat, category: cat, amount: 50, excluded: true }] };
    ok(docGate(c, kk, 'quote').ok === false, `핵심 제외 차단: ${cat}`);
  }
  const kkCond = { ...k, items: [...(k.items || []), { id: 'x1', name: '노무비', category: '노무', amount: 50, excluded: true, conditional: 'false' }] };
  ok(docGate(c, kkCond, 'quote').ok === false, 'conditional false 표기 핵심 제외 차단');
  // dispatch 공사기간 음수
  ok(docGate({ ...c, startDate: '2027-01-10', location: '안동 101동', lifting: { floor: 2, elevator: 'yes' }, workDays: -5 }, k, 'dispatch')
    .missing.some((m) => m.includes('공사기간')), 'dispatch workDays 음수 차단');
  // coherenceSignature 충돌 해소
  const sig1 = coherenceSignature({ ...c, title: '현장', sizeValue: '2', sizeUnit: '4평' }, { ...k, clientPrice: 300.1 });
  const sig2 = coherenceSignature({ ...c, title: '현장', sizeValue: '24', sizeUnit: '평' }, { ...k, clientPrice: 300.4 });
  ok(sig1 !== sig2, 'coherenceSignature 충돌 해소');
}

// F. 새 내부말 전 경로 동기화
{
  const c = mk(); const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '단가표대로 200만원, 최소 200만원은 받아야 합니다').ok === false,
    '견적 글 새 내부말 차단');
  const cName = { ...c, clientName: '단가표대로 정한 손님', businessName: '우리집', contractDate: '2026-12-19' };
  ok(docGate(cName, k, 'contract').ok === false, '계약 손님 이름 새 내부말 차단');
  ok(!contractText(cName, k).includes('단가표'), '계약서 새 내부말 정화');
  const spec = materialSpecText(c, k, '자재', ['단가표대로 200만원', '내부적으로 정한 규격', '최소 200만원은 받아야']);
  ok(spec === '자재', '자재 사양 새 내부말 줄 제거');
  const kDisp = { ...k, clientSummary: '단가표대로 200만원, 최소 200만원은 받아야' };
  ok(!dispatchMessage(c, kDisp).includes('단가표'), '배차 문자 새 내부말 정화');
  const kOrd = { ...k, items: [{ id: 'm1', name: '단가표 자재', category: '자재', amount: 50, detail: '최소 200만원은 받아야' }] };
  const ord = orderMessage(c, kOrd);
  ok(!ord.includes('단가표') && !ord.includes('받아'), '발주 문자 품명·detail 새 내부말 정화');
  const sms = estimateSms(c, k, [{ trade: k.trade, region: '원', title: '가나다' }], true);
  ok(!sms.includes('원 가나다') && copyGateForText(sms).ok === true, '강점 사례 칸 쪼개기 정화');
  const cEx = { ...c, excludedScopes: ['x:내부적으로 정한 공사', 'x:예비로 잡은 공사', 'x:단가표대로 공사'] };
  ok(!buildQuote(cEx, k).excluded.some((x) => /내부적으로|예비로|단가표/.test(x)), '제외 범위 새 내부말 정화');
  const kExtra = {
    ...k,
    items: [...(k.items || []), {
      id: 'e1', name: '내부적으로 정한 추가', clientName: '내부적으로 정한 추가',
      isExtraLine: true, agreed: true, clientDelta: 30, amount: 30, category: '추가',
    }],
    clientPrice: k.clientPrice + 30, finalPrice: k.finalPrice + 30,
    payments: {
      deposit: { ratio: 30, amount: Math.round((k.finalPrice + 30) * 0.3) },
      mid: { ratio: 40, amount: Math.round((k.finalPrice + 30) * 0.4) },
      balance: { ratio: 30, amount: (k.finalPrice + 30) - Math.round((k.finalPrice + 30) * 0.3) - Math.round((k.finalPrice + 30) * 0.4) },
    },
  };
  ok(!quoteText(buildQuote(c, kExtra), kExtra).includes('내부적으로'), '추가 줄 새 내부말 정화');
}

// G. 보여주기 렌더 순서·오탐
{
  const c = mk(); const k = fullCalc(c);
  // 상호 '우리원' + 공종 제목 '가나다 공사' 쪼개기 — 제목이 일반 문구로 바뀐다.
  const m1 = buildShowModel(
    { ...c, trade: 'custom', tradeName: '가나다 공사', businessName: '우리원' },
    { ...k, trade: 'custom' });
  ok(m1.supplierName === '우리원' && m1.title === '현장 견적' && showModelLeaks(m1).length === 0,
    '보여주기 상호+공종 쪼개기 정화');
  const m2 = buildShowModel({ ...c, clientName: '이익훈 대표', location: '신호등 맞은편' }, k);
  ok(m2.client === '이익훈 대표' && m2.site === '신호등 맞은편', '보여주기 이름·위치 오탐 해소');
  const m3 = buildShowModel({ ...c, location: '내부 철거 현장' }, k);
  ok(m3.site === '내부 철거 현장' && showModelLeaks(m3).length === 0, '보여주기 내부 철거 유지');
  const m4 = buildShowModel({ ...c, clientName: '단가표대로 정한 손님', location: '최소 200만원은 받아야 하는 현장' }, k);
  ok(!JSON.stringify(m4).includes('단가표') && !JSON.stringify(m4).includes('받아')
    && showModelLeaks(m4).length === 0, '보여주기 새 내부말 정화');
  ok(showModelLeaks({ supplierName: '우리원', title: '가나다 공사 견적서' }).length > 0,
    '보여주기 누출 검사 렌더 순서');
}

// H. 우회 서명 미바인딩·타입 충돌
{
  const c = mk(); const k = fullCalc(c);
  c.gateBypass = makeGateBypass(c, k, '사유');
  for (const f of ['clientEmail', 'memo', 'customClauses', 'quoteVersions', 'docNote', 'vatRate']) {
    ok(gateBypassValid({ ...c, [f]: '변경' }, k, 'quote') === false, `우회 무효 케이스: ${f}`);
  }
  for (const f of ['scopeLines', 'design', 'waste', 'discount', 'vatRate', 'subtotal']) {
    ok(gateBypassValid(c, { ...k, [f]: '변경' }, 'quote') === false, `우회 무효 계산: ${f}`);
  }
  const items = (k.items || []).map((i, idx) => (idx === 0
    ? { ...i, spec: '변경', note: '변경', clientDesc: '변경', process: '변경' } : i));
  ok(gateBypassValid(c, { ...k, items }, 'quote') === false, '우회 무효: 줄 spec/note/clientDesc/process');
  const at = '2026-12-19T00:00:00Z';
  ok(gateBypassSignature({ ...c, survey: { when: new Date('2026-01-01'), m: new Map([['a', 1]]), s: new Set([1]) } }, k, 'quote', { reason: '사유', at })
    !== gateBypassSignature({ ...c, survey: { when: new Date('2027-06-06'), m: new Map([['b', 999]]), s: new Set([999]) } }, k, 'quote', { reason: '사유', at }),
  '우회 서명 Date/Map/Set 구분');
  ok(gateBypassSignature({ ...c, bufferRate: -0 }, k, 'quote', { reason: '사유', at })
    !== gateBypassSignature({ ...c, bufferRate: 0 }, k, 'quote', { reason: '사유', at }),
  '우회 서명 -0/0 구분');
  ok(gateBypassSignature({ ...c, notes: 123n }, k, 'quote', { reason: '사유', at })
    !== gateBypassSignature({ ...c, notes: '123' }, k, 'quote', { reason: '사유', at }),
  '우회 서명 BigInt/문자열 구분');
  ok(gateBypassValid(c, k, 'quote') === true, '우회 유효 유지');
}

// I. 추가작업 중복기록 오탐
{
  const c = mk(); const k = fullCalc(c);
  const log = { id: 'a', item: '추가 타일', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase' };
  const cDup = { ...c, changeLogs: [log, { ...log, id: 'b', agreed: false }] };
  ok(docGate(cDup, k, 'change', changeMessage(cDup, log)).ok === true, '추가작업 중복기록 합의본 통과');
  const cUn = { ...c, changeLogs: [{ ...log, agreed: false }] };
  ok(docGate(cUn, k, 'change', changeMessage(cUn, log)).ok === false, '추가작업 미합의만 있으면 차단');
}

console.log(`round783-v473 ${n} checks ok`);
