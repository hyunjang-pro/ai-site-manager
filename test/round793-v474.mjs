// 전수 27차 문서·게이트 축 회귀: 내부말 동의어(남긴/버는/챙기는 돈,
// 받을 수 있는 최소·깎을 한계, 여유를 둔/넉넉하게 잡은 금액, 우리끼리·
// 비공개 금액, 업체에 주는 돈·사무소 몫, 공수·들어간 비용·나갈 돈,
// 식사비·명당), 영문 profitable/reservation/walk-away/net·gross,
// 중문 底线·提成, 일문 紹介料·儲け, 초성·로마자 확장, 오탐 해소
// (기준 금액 상담 후·소개비 없는 직거래·남긴 자재·일정 넉넉하게),
// 금액 불일치(알 수 없는 지급 단계·만원 소수 금액), 규모 단위·상한
// (광년·pyung·99999평), 정합 확인 서명 판정 입력 바인딩, 우회 서명
// 타입 변형, 지원금 확정 안내 판정 정렬, 칸 쪼개기(김원+가나다동,
// 안동원+가나다 공사), 내용증명 음수 입금액.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { copyGateForText } from '../src/lib/copyGuard.js';
import {
  buildQuote, quoteText, docGate, contractText, finalQuoteReady,
  coherenceSignature, materialSpecText, orderMessage, dispatchMessage,
  estimateSms, clientQuoteMessage, subsidyNotice, subsidyAgencyNotice,
  contentCertDraft,
} from '../src/lib/docs.js';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { makeGateBypass, gateBypassValid } from '../src/lib/gateBypass.js';
import { SUBSIDY_CHECKS } from '../src/lib/subsidy.js';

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
for (const w of ['남긴 돈 40만원', '남긴 금액 40만원', '남길 수 있는 돈 40만원',
  '버는 돈 40만원', '버는 금액 40만원', '벌 수 있는 돈 40만원',
  '챙기는 금액 40만원', '챙긴 돈 40만원', '챙길 수 있는 돈 40만원',
  '가져갈 수 있는 돈 40만원', '떨어질 돈 40만원', '주머니로 들어오는 돈 40만원',
  '내 주머니 40만원', '남기려면 340만원은 받아야', '벌려면 340만원',
  '최저로 받을 수 있는 금액 300만원', '더 이상 깎을 수 없는 금액 300만원',
  '깎을 수 있는 한계 10만원', '양보할 수 있는 최대 10만원', '최대 할인 금액 10만원',
  '깎아줄 수 있는 금액 10만원', '내려줄 수 있는 한계 10만원',
  '바닥으로 300만원', '바닥이 300만원입니다', '안전하게 받을 금액 300만원',
  '목표로 하는 금액 300만원', '여유를 둔 금액 30만원', '여유 두고 잡은 금액 30만원',
  '넉넉하게 잡은 금액 30만원', '금액을 넉넉하게 잡았습니다', '빠듯하게 잡은 금액 30만원',
  '예비용으로 30만원', '예비로 둔 돈 30만원', '만약을 위해 30만원 넣어놨습니다',
  '혹시 몰라 30만원 더 잡아놨습니다', '쿠션을 둔 금액 30만원',
  '잡비 명목으로 30만원', '관리비 명목으로 5%', '우리끼리 정한 금액 300만원',
  '우리만 아는 금액 300만원', '손님한테 말하면 안 되는 금액 300만원',
  '비공개 금액 300만원', '비공개 가격 300만원', '대외비 300만원', '검은돈 10만원',
  '소개한 사람에게 주는 돈 10만원', '업체에 주는 돈 200만원', '업체에 줄 돈 200만원',
  '인력사무소에 주는 돈 200만원', '사무소 몫 10만원', '인력사무소 몫 10만원',
  '원청 금액 300만원', '원청에서 받는 돈 300만원', '하청업체에 200만원 줍니다',
  '외주업체에 주는 금액 200만원', '1공수 25만원', '공수 단가 25만원', '공수 25만원',
  '식사비 1만원', '인부 한 명당 25만원', '한 사람당 25만원', '머리당 25만원',
  '적어도 200은 받아야 합니다', '못해도 200은 받아야', '최소 200은 받아야 합니다',
  '최저 200은 받아야', '200 아래로는 안 됩니다', '이 밑으로는 못 합니다',
  '밑으로는 안 됩니다', '더는 못 깎아요', '안전하게 300만원은 받아야',
  '실제로 들어가는 비용 200만원', '들어간 비용 200만원', '나갈 돈 200만원',
  '빠져나가는 돈 200만원', '세금 빼고 40만원', '부가세 빼면 40만원 남습니다',
  '인건비 빼고 40만원', '자재 구입비 100만원', '자재 구매비 100만원',
  '인건비로 100만원 나갑니다', '노무비로 100만원 지출됩니다',
  '자재값으로 100만원 나갑니다', '숨겨둔 금액 30만원', '숨은 금액 30만원',
  '몰래 30만원 더 넣었습니다', '슬쩍 30만원 얹었습니다', '얹은 금액 30만원',
  '올려받은 금액 30만원', '부풀린 금액 30만원', '부풀려서 330만원',
  '우리 평당가 15만원', '업체 평당가 15만원']) {
  ok(copyGateForText(w).ok === false, `내부말 차단: ${w}`);
}
// B. 영문·중문·일문·초성·로마자 변형 차단
for (const w of ['profitable 40만원', 'profitability 20%', 'reservation price 300',
  'walk-away price 300', 'walkaway 300', 'net 40만원', 'gross 300만원',
  '底线 300万', '红线 300万', '提成 10万', '抽成 10万', '赚钱 40万',
  '紹介料 10万円', '最低金額 300万円', '目標金額 300万円', '儲け 40万円',
  'ㅂㅍ 30만원', 'ㅇㅂㅂ 30만원', 'ㅅㄱㅂ 10만원', 'ㅇㄷ 25만원',
  'ㅊㅇ 40만원', 'ㅂㅈ 300만원', 'beopeo 30만원', 'yebibi 30만원',
  'sogaebi 10만원', 'ildang 25만원', 'bonjeon 300만원', 'sonsil 40만원',
  'chaik 40만원']) {
  ok(copyGateForText(w).ok === false, `표기 변형 차단: ${w}`);
}
// C. 정상 말 오탐 해소
for (const w of ['남긴 자재는 반납합니다', '남은 자재는 회수합니다',
  '일정을 넉넉하게 잡았습니다', '여유 있게 일정 잡았습니다', '쿠션 넣어주세요',
  '쿠션을 둔 소파 교체 공사입니다', '소파 쿠션 교체 공사입니다',
  '목표 완료일은 내일입니다', '내부 철거 공사입니다', '평당 20만원까지 지원됩니다',
  '평당가로 계산하면 300만원입니다', '자재 구입비는 별도입니다',
  '인건비 포함 금액입니다', '노무비 포함입니다', '간식비는 별도입니다',
  '사무소 앞 현장입니다', '인력사무소 옆 건물입니다', '원청 건물 철거입니다',
  '공수 기간은 3일입니다', '최대 할인 금액은 상담 후 알려드립니다',
  '할인은 10만원까지 가능합니다', '네고는 10만원까지 가능합니다',
  '비공개 개인정보는 수집하지 않습니다', '우리끼리 알아서 정리하겠습니다',
  '혹시 몰라 사진 찍어뒀습니다', '만약을 위해 보험에 가입했습니다',
  '예비용으로 자재를 준비했습니다', '안전하게 작업하겠습니다',
  '바닥 공사 포함입니다', '바닥이 울퉁불퉁합니다', '바닥으로 3cm 내려갑니다',
  '이익훈 대표님 현장입니다', '손해배상 조항 확인해 주세요',
  '신호등 맞은편 현장입니다', '지출 증빙 서류를 드립니다',
  '실제 비용이 늘면 미리 말씀드립니다', '추가 비용은 없습니다',
  '세금계산서 발행해 드립니다', '부가세 포함 금액입니다',
  '계약금 30% 중도금 40% 잔금 30%', '폐기물 처리비 포함입니다',
  '운반비 포함입니다', '소개해 주셔서 감사합니다', '소개로 오신 손님입니다',
  '소개한 사람에게 감사 인사를 전했습니다', '업체에 문의해 주세요',
  '협력사에 발주했습니다', '기준 금액은 상담 후 정합니다',
  '산정 금액은 상담 후 알려드립니다', '책정 금액은 상담 후 정합니다',
  '기준 금액 200만원', '표준 공사 기간은 3일입니다', '계산해 보니 300만원입니다',
  '여유 자재 포함입니다', '예비 자재 포함입니다', '여유분 자재 포함입니다',
  '관리비 포함 임대료입니다', '아파트 관리비 안내', '잡비 포함 금액입니다',
  '교통비 지원 안내', '점심시간은 12시입니다', '하루 작업 인원 3명입니다',
  '최소 공사 기간은 3일입니다', '최소 3일은 걸립니다', '적어도 3일은 걸립니다',
  '소개비 없는 직거래입니다', '수수료 없이 진행합니다', '알선 없이 직접 합니다',
  '카드 수수료 안내', 'net 공사 안내', 'internet 300만원 요금 안내']) {
  ok(copyGateForText(w).ok === (w !== '기준 금액 200만원'), `정상 글 판정: ${w}`);
}
// 인부 안내에서는 식사비·명당 금액이 받는 사람 정보다.
ok(copyGateForText('식사비 1만원', { client: false }).ok === true, '인부 안내 식사비 통과');
ok(copyGateForText('한 명당 25만원', { client: false }).ok === true, '인부 안내 명당 통과');

// D. 금액 불일치 — 알 수 없는 지급 단계·만원 소수 금액
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(finalQuoteReady(c, k).ready === true, '정상 확정 유지');
  ok(docGate(c, k, 'quote').ok === true, '정상 견적 게이트 유지');
  const cases = [
    ['알 수 없는 지급 단계', { ...k, payments: { ...k.payments, extra: { ratio: 50, amount: 999 } } }],
    ['소수 공급가', {
      ...k, clientPrice: 300.5, finalPrice: 300.5, vatAmount: 0,
      payments: {
        deposit: { ratio: 30, amount: 90 }, mid: { ratio: 40, amount: 120 },
        balance: { ratio: 30, amount: 91 },
      },
    }],
    ['소수 지급 금액', {
      ...k,
      payments: {
        deposit: { ratio: 30, amount: k.payments.deposit.amount + 0.5 },
        mid: k.payments.mid, balance: k.payments.balance,
      },
    }],
  ];
  for (const [label, kk] of cases) {
    ok(finalQuoteReady(c, kk).ready === false, `확정 금지: ${label}`);
    ok(docGate(c, kk, 'quote').ok === false, `견적 게이트 차단: ${label}`);
  }
}

// E. 규모 단위·상한 — 문서에 규모 미정으로 찍히는 상태는 게이트도 막는다
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  for (const [v, u] of [[24, '광년'], [24, 'pyung'], [24, '평형'], [24, '평 '],
    [99999, '평'], [99999, '㎡'], [9999, '칸'], [99999, '명'], [99999, '톤'], [99999, 'm']]) {
    const cc = { ...c, sizeValue: v, sizeUnit: u };
    ok(docGate(cc, k, 'quote').ok === false, `규모 게이트 차단: ${v}${u}`);
    ok(finalQuoteReady(cc, k).ready === false, `규모 확정 금지: ${v}${u}`);
  }
  ok(docGate(c, k, 'quote').ok === true, '정상 규모 게이트 유지');
  // 품목 철거 규모 단위(실외기 1대)는 규모 미정이 아니다.
  ok(!docGate({ ...c, sizeValue: 1, sizeUnit: '대' }, k, 'quote').missing
    .some((m) => m.includes('규모가 아직 정해지지')), '실외기 1대 규모 오탐 없음');
}

// F. 정합 확인 서명 — 판정 입력이 바뀌면 옛 확인으로 열리지 않는다
{
  const c = mk(); const k = fullCalc(c);
  const acked = { ...c, coherenceAck: coherenceSignature(c, k) };
  ok(docGate(acked, k, 'quote').ok === true, '정합 확인 후 게이트 유지');
  const kBand = { ...k, marketBand: { min: k.clientPrice * 3, max: k.clientPrice * 4 } };
  ok(docGate(acked, kBand, 'quote').ok === false, '시세 밴드 변경 후 옛 정합 확인 무효');
  ok(coherenceSignature(c, k) !== coherenceSignature({ ...c, rawInput: '다른 요청 원문' }, k),
    '요청 원문 변경 서명 구분');
  ok(coherenceSignature(c, k) !== coherenceSignature({ ...c, demolition: { ...c.demolition, mode: 'partial' } }, k),
    '부분모드 변경 서명 구분');
  ok(coherenceSignature(c, k) !== coherenceSignature(
    { ...c, survey: { ...c.survey, wasteExcluded: true } }, k), '폐기물 설명 축 변경 서명 구분');
}

// G. 우회 서명 타입 변형 충돌 해소
{
  const c = mk(); const k = fullCalc(c);
  c.gateBypass = makeGateBypass(c, k, '사유');
  ok(gateBypassValid(c, k, 'quote') === true, '우회 유효 유지');
  for (const f of ['taxInvoice', 'fullInterior', 'archived', 'smsStrength', 'sizeEstimated']) {
    ok(gateBypassValid({ ...c, [f]: 'true' }, k, 'quote') === false, `우회 무효 케이스 타입 변형: ${f}`);
  }
  ok(gateBypassValid(c, { ...k, isBid: 'true' }, 'quote') === false, '우회 무효: isBid 타입 변형');
  ok(gateBypassValid(c, { ...k, calledPrice: 300 }, 'quote') === false, '우회 무효: 계산 부른 금액');
  const items = (k.items || []).map((i, idx) => (idx === 0 ? { ...i, edited: 'true', isAdjust: 'true' } : i));
  ok(gateBypassValid(c, { ...k, items }, 'quote') === false, '우회 무효: 줄 편집 타입 변형');
}

// H. 지원금 확정 안내 — 게이트와 같은 판정 (규모 플래그·범위 미확인)
{
  const c = mk();
  c.subsidyCheck = {};
  SUBSIDY_CHECKS.forEach((x) => { c.subsidyCheck[x.id] = true; });
  ok(subsidyNotice(c).includes('받으실 수 있습니다'), '지원금 확정 안내 유지');
  for (const patch of [{ sizeUnknown: true }, { sizeUnconfirmed: true }, { needsCheck: true }]) {
    ok(!subsidyNotice({ ...c, ...patch }).includes('받으실 수 있습니다'),
      `지원금 확정 안내 금지: ${Object.keys(patch)[0]}`);
    ok(subsidyAgencyNotice({ ...c, ...patch }).includes('먼저 확인한 뒤'),
      `대행 확정 안내 금지: ${Object.keys(patch)[0]}`);
  }
}

// I. 칸 쪼개기 — 견적서 손님+현장, 견적 문자 장소+공종
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  const cSplit = { ...c, clientName: '김원', location: '가나다동 101호' };
  const doc = buildQuote(cSplit, k);
  ok(doc.client === '김원' && doc.site === '현장', '견적서 손님+현장 쪼개기 정화');
  ok(copyGateForText(quoteText(doc, k)).ok === true, '견적서 쪼개기 복사 통과');
  ok(docGate(cSplit, k, 'quote', quoteText(doc, k)).ok === true, '견적서 쪼개기 게이트 통과');
  const sms = estimateSms(
    { ...c, location: '안동원', trade: 'custom', tradeName: '가나다 공사' },
    { ...k, trade: 'custom' }, [], false);
  ok(copyGateForText(sms).ok === true && !sms.includes('안동원 가나다'), '견적 문자 장소+공종 쪼개기 정화');
  const msg = clientQuoteMessage(
    { ...c, location: '원', sizeValue: '', sizeUnit: '', trade: 'custom', tradeName: '가나다 공사' },
    { ...k, trade: 'custom' });
  ok(copyGateForText(msg).ok === true && !msg.includes('원 가나다'), '안내 문자 장소+공종 쪼개기 정화');
}

// J. 내용증명 — 음수·깨진 입금액이 받을 돈을 부풀리지 않는다
{
  const c = { ...mk(), stage: 'balance', contractDate: '2026-11-01', completedDate: '2026-11-20', clientName: '김철수' }; // 라운드813: 내용증명 수신인 필수
  const k = fullCalc(c);
  const kNeg = { ...k, finalPrice: 300, paid: -500 };
  ok(docGate(c, kNeg, 'cert').ok === false, '내용증명 음수 입금액 차단');
  ok(!contentCertDraft(c, kNeg).includes('8,000,000'), '내용증명 받을 돈 부풀림 없음');
  ok(docGate(c, { ...k, finalPrice: 300, paid: 'abc' }, 'cert').ok === false, '내용증명 깨진 입금액 차단');
  ok(docGate(c, { ...k, finalPrice: 300, paid: 100.5 }, 'cert').ok === true, '내용증명 소수 입금액 유지');
}

// K. 새 내부말 전 경로 동기화
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '남긴 돈 40만원, 사무소 몫 10만원').ok === false, '견적 글 새 내부말 차단');
  const cName = { ...c, clientName: '남긴 돈 사장님', businessName: '우리집', contractDate: '2026-12-19' };
  ok(docGate(cName, k, 'contract').ok === false, '계약 손님 이름 새 내부말 차단');
  ok(!contractText(cName, k).includes('남긴'), '계약서 새 내부말 정화');
  const spec = materialSpecText(c, k, '자재', ['남긴 돈 40만원', '사무소 몫 10만원', '타일 600각']);
  ok(spec === '자재\n타일 600각', '자재 사양 새 내부말 줄 제거');
  const kDisp = { ...k, clientSummary: '남긴 돈 40만원, 사무소 몫 10만원' };
  ok(!dispatchMessage(c, kDisp).includes('남긴'), '배차 문자 새 내부말 정화');
  const kOrd = { ...k, items: [{ id: 'm1', name: '타일', category: '자재', amount: 50, detail: '남긴 돈 40만원' }] };
  ok(!orderMessage(c, kOrd).includes('남긴'), '발주 문자 detail 새 내부말 정화');
  const cEx = { ...c, excludedScopes: ['x:남긴 돈 공사', 'x:사무소 몫 공사'] };
  ok(!buildQuote(cEx, k).excluded.some((x) => /남긴|사무소/.test(x)), '제외 범위 새 내부말 정화');
  const sms = estimateSms({ ...c, location: '남긴 돈 40만원 현장' }, k, [], false);
  ok(!sms.includes('남긴') && copyGateForText(sms).ok === true, '견적 문자 장소 새 내부말 정화');
  const m = buildShowModel({ ...c, clientName: '남긴 돈 40만원 사장님', location: '사무소 몫 10만원 현장' }, k);
  ok(m.client === '고객' && !JSON.stringify(m).includes('사무소') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  // 방수·보행 안내 복사도 손님 글 게이트를 쓴다 (인부 안내만 client:false).
  const docTabSrc = readFileSync(new URL('../src/components/tabs/DocTab.jsx', import.meta.url), 'utf8');
  ok(docTabSrc.includes("client: activeLetter.id !== 'dispatch'"), 'DocTab 방수·보행 복사 게이트');
}

console.log(`round793-v474 ${n} checks ok`);
