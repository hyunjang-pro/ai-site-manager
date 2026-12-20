// 전수 50차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 회계
// 내부액(감가상각비·충당금·매출채권·매입채무·재고자산·운전자본·
// 이자/금융비용·퇴직급여·영업외비용·판매비와관리비), 입찰 내부가
// (사정률·낙찰률·투찰률·예가·복수예비가격·추정가격·설계금액·
// 공사예정금액·예정가·기초가격), 배수·절반·열에 하나 비율 완곡
// (비용의 두 배로 받습니다·절반은 남습니다·열에 하나는 남습니다·
// 3분의 1은 남습니다), 역순 표기(가원·진마·한하·돈는남·비개소·
// 선전안·가표목·료수수·비비예), 마크다운·HTML·엔티티·링크·이모지·
// 화살표 금액 연결(**업체 제시가** 200만원·업체 제시가 💰200만원·
// 양보 상한→30만원), 숫자 표기(남는 거 ½·업체 제시가 ٢٠٠만원·
// २००만원·๒๐๐만원·ⅭⅭ만원·할인폭 ⅩⅤ%), 윗선·결재·회의 승인
// 금액, 신호등 은유(초록불/노란불/빨간불+금액·선언), 오탐 해소
// (충당금/낙찰 안내·절반은 계약금·열에 하나는 불량·가원 현장·
// 대표님 승인 후 진행·초록불에 건너세요·신호등 초록불 안내 —
// 금액이 붙은 역순·은유는 차단 유지), 연락처 표기(점심시간 지나고·
// 회의실 나오면·운전/작업 끝나고·현장 도착하면·출발 전에·공사
// 시작 전에 끝 설명, 공사/하자 문의 라벨), 계좌 칸 조각(충당금·
// 사정률·절반은 남습니다·윗선·초록불·가원 200만원 농협 …), 감소
// 변동 vip/loyalty/returning/repeat/members-only/subscriber/
// employee/staff/insider/wholesale price·friends-and-family 표기와
// 단골/재방문 우대·회원/구독자 전용가 이름, 칸 쪼개기 3곳 판정
// 일치. 손님 약속형 할인 문구(회원 할인·가격 인하 해드립니다)는
// 복사 게이트에서 막지 않는 경계 유지.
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
for (const w of ['감가상각비 30만원', '대손충당금 10만원',
  '퇴직급여충당금 50만원', '수선충당금 20만원', '하자보수충당금 20만원',
  '충당금 30만원', '매출채권 200만원', '매입채무 200만원',
  '재고자산 200만원', '운전자본 200만원', '이자비용 30만원',
  '금융비용 30만원', '대손상각비 10만원', '퇴직급여 50만원',
  '판매비와관리비 30만원', '영업외비용 30만원',
  '사정률 98%', '낙찰률 87%', '투찰률 88%', '예가 200만원',
  '복수예비가격 200만원', '추정가격 200만원', '설계금액 200만원',
  '공사예정금액 200만원', '사정금액 200만원', '예정가 200만원',
  '기초가격 200만원', '설계가격 200만원',
  '비용의 두 배로 받습니다', '자재값의 세 배로 받습니다',
  '인건비의 두 배로 청구합니다', '들어간 비용의 두 배입니다',
  '비용 두 배로 받습니다', '절반은 남습니다', '반은 남습니다',
  '반절은 남습니다', '반은 저희가 가져갑니다',
  '열에 하나는 남습니다', '열에 둘 남습니다', '열 중 둘은 남습니다',
  '열 개 중 하나는 남습니다', '백에 열다섯은 남습니다',
  '3분의 1은 남습니다', '삼분의 일은 남습니다',
  '절반은 남는 구조입니다',
  '가원 200만원', '진마 15%', '한하 200만원', '돈는남 30만원',
  '비개소 10만원', '선전안 200만원', '가표목 300만원',
  '익순 40만원', '익차 40만원', '료수수 10만원', '비비예 30만원',
  '**업체 제시가** 200만원', '업체 제시가 **200만원**',
  '`업체 제시가` 200만원', '업체 제시가<br>200만원',
  '<b>업체 제시가</b> 200만원', '업체 제시가 💰200만원',
  '양보 상한 💵30만원', '남는 거 💰30만원',
  '업체 제시가 → 200만원', '양보 상한→30만원',
  '업체 제시가≈200만원', '업체 제시가*200만원',
  '업체 제시가#200만원', '업체 제시가&nbsp;200만원',
  '업체 제시가 ⇒ 200만원', '남는 거 → 30만원',
  '[업체 제시가](https://example.com) 200만원',
  '업체 제시가 ➜200만원', '업체 제시가 +200만원',
  '업체 제시가 @200만원', '&#50896;&#44032; 200만원',
  '업체&#32;제시가&#32;200만원',
  '&lt;b&gt;업체 제시가&lt;/b&gt; 200만원',
  '남는 거 ½입니다', '남는 거 ⅓입니다', '남는 거 ¼입니다',
  '남는 거 ¾입니다', '업체 제시가 ٢٠٠만원', '양보 상한 ٣٠만원',
  '업체 제시가 २००만원', '업체 제시가 ๒๐๐만원',
  '업체 제시가 ۲۰۰만원', '업체 제시가 ২০০만원',
  '업체 제시가 ⅭⅭ만원', '할인폭 ⅩⅤ%', '양보 상한 ⅩⅩⅩ만원',
  '할인폭 Ⅹ%', '업체 제시가 Ⅼ만원',
  '윗선에서 정한 금액 300만원', '위에서 정해준 가격 300만원',
  '결재 받은 금액 300만원', '대표님 승인 금액 300만원',
  '본사 승인 가격 300만원', '회의에서 정한 금액 300만원',
  '내부 회의 결과 300만원', '상부 지시 금액 300만원',
  '사장님 지시 금액 300만원', '윗선 금액 300만원',
  '결재 금액 300만원', '윗분 승인 금액 300만원',
  '임원 승인 금액 300만원', '간부회의에서 정한 금액 300만원',
  '초록불입니다 300만원', '노란불입니다 300만원',
  '초록불 300만원입니다', '빨간불 300만원입니다',
  '초록불이라 이 가격에 보냅니다', '노란불이라 깎기 어렵습니다']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['감가상각 안내', '충당금 안내', '매출채권 안내',
  '낙찰 안내', '사정률 안내', '낙찰률 안내', '추정가격 안내',
  '설계금액 안내', '예가 안내',
  '절반은 계약금으로 받습니다', '절반은 잔금입니다',
  '반은 선금으로 주세요', '열에 하나는 불량입니다',
  '열에 아홉은 만족합니다', '열 중 하나는 예비 자재입니다',
  '비용의 두 배가 듭니다', '두 배로 튼튼합니다',
  '자재는 두 배로 넣었습니다',
  '가원 현장', '진마 현장', '한하 현장',
  '가원인테리어 총금액 300만원입니다',
  '가원 총금액 300만원입니다', '진마 총금액 300만원입니다',
  '가원 현장 총금액 300만원입니다',
  '**총금액** 300만원입니다', '총금액 💰300만원입니다',
  '총금액 → 300만원입니다', '<b>총금액</b> 300만원입니다',
  '총금액&nbsp;300만원입니다',
  '[총금액](https://example.com) 300만원입니다',
  '총금액 ٢٠٠만원입니다', '총금액 +300만원입니다',
  '대표님 승인 후 진행합니다', '회의 일정 안내', '결재 안내',
  '사장님 지시로 일정 조정합니다', '회의에서 정한 일정입니다',
  '결재 후 안내드립니다', '윗선 안내',
  '초록불에 건너세요', '빨간불에 멈추세요', '초록불 안내',
  '신호등 초록불 안내', '신호등 빨간불 안내', '신호등 불빛 안내',
  '생년월일 1990년 1월 1일', '견적번호 Q-261220-001',
  '총금액 300만원입니다',
  '회원 할인 30만원 해드립니다', '가격 인하 20만원 해드립니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '충당금 30만원, 절반은 남습니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '충당금 30만원' }, k);
  ok(!JSON.stringify(m).includes('충당금') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '가원 현장 101호' }, k);
  ok(mPlace.site.includes('가원') && showModelLeaks(mPlace).length === 0,
    '보여주기 가원 현장 오탐 없음');
  ok(showModelLeaks({ client: '충당금', site: '30만원 현장' }).length > 0,
    '보여주기 충당금 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '절반은', site: '남습니다 현장' }).length > 0,
    '보여주기 절반은 남습니다 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '가원', site: '200만원 현장' }).length > 0,
    '보여주기 가원 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '초록불', site: '300만원 현장' }).length > 0,
    '보여주기 초록불 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 점심시간 지나고 전화 주세요',
    '010-1234-5678 회의실 나오면 전화 주세요',
    '010-1234-5678 운전 끝나고 문자 주세요',
    '010-1234-5678 작업 끝나고 전화 주세요',
    '010-1234-5678 현장 도착하면 전화 주세요',
    '010-1234-5678 도착하시면 전화 주세요',
    '010-1234-5678 출발 전에 전화 주세요',
    '010-1234-5678 출발하시기 전에 연락 주세요',
    '010-1234-5678 공사 시작 전에 전화 주세요',
    '010-1234-5678 식사 끝나고 전화 주세요',
    '견적 담당 010-1234-5678', '공사 문의 010-1234-5678',
    '현장 문의 010-1234-5678', '하자 문의 010-1234-5678',
    '010.1234.5678', '+82-10-1234-5678', '0082-10-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['충당금 010-1234-5678',
    '절반은 남습니다 010-1234-5678', '윗선 010-1234-5678',
    '초록불 010-1234-5678', '010_12345_56789',
    '010-abcd-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === false, `내부말·깨진 연락처 견적 차단: ${phone}`);
  }
  setSupplier({});
  for (const account of ['농협_123-4567-8901-23',
    '농협:123-4567-8901-23', '(농협)123-4567-8901-23',
    '🏦농협 123-4567-8901-23', '계좌 농협 123-4567-8901-23',
    '농협 123.4567.8901.23', '농협 123 4567 8901 23',
    '농협1234567890123']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === true, `정상 계좌 견적 유지: ${account}`);
  }
  for (const account of ['충당금 농협 123-4567-8901-23',
    '사정률 농협 123-4567-8901-23',
    '낙찰률 농협 123-4567-8901-23',
    '절반은 남습니다 농협 123-4567-8901-23',
    '열에 하나 농협 123-4567-8901-23',
    '윗선 농협 123-4567-8901-23',
    '초록불 농협 123-4567-8901-23',
    '감가상각비 농협 123-4567-8901-23',
    '매출채권 농협 123-4567-8901-23',
    '추정가격 농협 123-4567-8901-23',
    '가원 200만원 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 vip-price·우대·전용가 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'vip-price' },
    { type: 'loyalty-price' }, { type: 'returning-customer' },
    { type: 'repeat-customer' }, { type: 'members-only' },
    { type: 'subscriber-price' }, { type: 'employee-price' },
    { type: 'staff-price' }, { type: 'insider-price' },
    { type: 'wholesale-price' }, { type: 'friends-and-family' },
    { item: '단골 우대' }, { item: '재방문 우대' },
    { item: '회원 전용가' }, { item: '구독자 전용가' },
    { item: 'VIP 우대' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '우대동 가벽' }, { item: '회원동 가벽' },
    { item: '전용가동 가벽' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1023-v497 ${n} checks ok`);
