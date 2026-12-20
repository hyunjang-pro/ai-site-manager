// 전수 52차 문서·게이트 축 회귀: 새 각도 invent 프로브 — 차별·정보
// 비대칭 할증 사유(급하신 거 보고·시세 모르실 것 같아·견적 처음
// 받아보시는 것 같아·다른 견적 없으신 거 보고·돈 많아 보이셔서·
// 여자 혼자 사셔서·어르신이라·외국인이라 더 받습니다·저희밖에
// 없어서 비싸게), 수량·품질 속임(폐기물 5톤으로 계산했지만
// 실제로는 3톤·인원 5명으로 계산했지만 실제로는 3명·작업일수
// 부풀려·견적은 A등급 실제로는 B등급 자재·안 보이는 곳은 싼
// 자재·보이는 데만 좋은 자재·싼 자재 써서 차액·폐기물 몰래
// 버립니다·실제 비용보다 높게 청구·든 돈보다 더 받습니다), 이중
// 서류(서류상으로는 300만원 실제로는 280만원·표면상·겉으로는·
// 계약서는 따로 씁시다·계약서는 300만원으로 쓰고 실제로는),
// 단위 역산(평당·㎡당·제곱미터당·하루에·공정마다·철거에서
// 남습니다), 회계·원가계산 3탄(배당금·외상매출금·선급금·
// 미지급비용·법인세비용·감가상각누계액·한계비용·증분비용·
// BOM 단가·OP·적격심사·입찰금액), 권한 한계(제가 결정할 수
// 있는 금액·제 권한으로는·본사 승인 필요·여쭤봐야 깎을 수·
// 제 선에서는), 목표 매출·앱 역산(매출 목표 때문에 받아야·
// 자금 사정상·앱이 계산한 금액에 얹었습니다·AI가 뽑은 금액보다
// 높게·지난 현장보다 더 남깁니다), 세금 전가·무자격(소득세까지
// 얹어·세금 몫으로 얹었습니다·산재보험료 손님한테 얹었습니다·
// 하자보수 충당으로 넣어놨습니다·보험 안 들고·자격증 없이·
// 산재 안 들어갑니다), 베트남·태국·러시아·우즈베크 음차
// (gia goc·loi nhuan·gia day·ต้นทุน·กำไร·себестоимость·
// прибыль·маржа·tannarx·foyda·利幅), 오탐 해소(급하신 일정
// 맞춰드립니다·어르신 댁이라 조심히·외국인 상담·폐기물 5톤
// 처리합니다·평당 단가 100만원·배당금 안내·입찰 안내·자격증
// 보유·보험 가입 안내·앱으로 계산한 총금액·지난 현장 사진 —
// 금액·선언이 붙은 내부말은 차단 유지), 연락처 표기(점심시간
// 끝나고·회의 마치고·현장 마치고·상담 끝나면·예배 끝나고·
// 아이 하원 끝나고·병원 진료 끝나고 끝 설명, 철거/인테리어/
// 보수/현장/무료 상담 라벨), 계좌 칸 조각(배당금·입찰금액·
// 자금 사정·급하신 거 보고·서류상으로는·gia goc 농협 …),
// 감소 변동 overcharge/inflated/dual-contract/no-insurance/
// unlicensed/surcharge 표기와 수량 부풀리기·이중 서류·차별
// 할증·무자격 작업 이름, 칸 쪼개기 3곳 판정 일치.
// 손님 약속형 할인 문구(회원 할인·가격 인하 해드립니다)와
// 부가세 제외 표기(부가세 빼고 300만원입니다)는 복사
// 게이트에서 막지 않는 경계 유지.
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
for (const w of ['급하신 거 보고 30만원 더 얹었습니다','시세 모르실 것 같아 30만원 얹었습니다','견적 처음 받아보시는 것 같아 30만원 얹었습니다','다른 견적 없으신 거 보고 30만원 얹었습니다','돈 많아 보이셔서 30만원 더 받습니다','여자 혼자 사셔서 30만원 더 받습니다','어르신이라 30만원 더 받습니다','외국인이라 30만원 더 받습니다','이 동네 저희밖에 없어서 비싸게 받습니다','비교 안 하실 것 같아 30만원 얹었습니다','호구로 보고 30만원 얹었습니다','급한 거 알고 20만원 더 받습니다','경쟁업체가 없어서 비싸게 받습니다',
'폐기물 5톤으로 계산했지만 실제로는 3톤입니다','인원 5명으로 계산했지만 실제로는 3명 투입합니다','작업일수 부풀려서 계산했습니다','자재 수량 부풀렸습니다','견적은 A등급 자재 실제로는 B등급 자재 씁니다','안 보이는 곳은 싼 자재로 시공합니다','보이는 데만 좋은 자재 씁니다','싼 자재 써서 차액을 챙깁니다','폐기물 일부는 몰래 버립니다','자재 10% 더 계산해서 남는 건 저희가 가져갑니다','실제 비용보다 30만원 높게 청구합니다','든 돈보다 30만원 더 받습니다','폐기물 처리비 실제로는 50만원인데 80만원 청구합니다',
'서류상으로는 300만원 실제로는 280만원입니다','표면상 300만원 속으로는 280만원입니다','겉으로는 300만원 실제로는 280만원입니다','계약서는 따로 씁시다 280만원입니다','계약서는 300만원으로 쓰고 실제로는 280만원 받습니다',
'평당 5만원 남습니다','㎡당 2만원 남습니다','제곱미터당 2만원 남습니다','하루에 30만원 남습니다','공정마다 10만원씩 남습니다','철거에서 30만원 남고 인테리어에서 20만원 남습니다',
'배당금 50만원','외상매출금 100만원','선급금 50만원','미지급비용 30만원','법인세비용 20만원','감가상각누계액 50만원','한계비용 10만원','증분비용 20만원','BOM 단가 30만원','OP 40만원','적격심사 점수 90점','입찰금액 280만원',
'280만원까지는 제가 결정할 수 있습니다','제 권한으로는 280만원까지 가능합니다','280만원 이하는 본사 승인 필요합니다','사장님께 여쭤봐야 깎을 수 있습니다','제 선에서는 280만원까지입니다',
'이번 달 매출 목표 때문에 300만원 받아야 합니다','자금 사정상 선금 50% 받아야 합니다','앱이 계산한 금액에 30만원 얹었습니다','AI가 뽑은 금액보다 30만원 높게 불렀습니다','지난 현장보다 30만원 더 남깁니다',
'소득세까지 얹어 받습니다','세금 몫으로 30만원 얹었습니다','산재보험료 손님한테 얹었습니다','하자보수 충당으로 30만원 넣어놨습니다','보험 안 들고 합니다','자격증 없이 합니다','산재 안 들어갑니다','무자격으로 작업합니다','보험 미가입 상태입니다',
'gia goc 200만원','loi nhuan 30만원','gia day 280만원','ต้นทุน 200만원','กำไร 30만원','себестоимость 200만원','прибыль 30만원','маржа 15%','tannarx 200만원','foyda 30만원','利幅 15%']) {
  ok(copyGateForText(w).ok === false, `새 각도 내부말 차단: ${w}`);
  ok(showModelLeaks({ client: w }).length > 0, `보여주기 새 각도 누출 탐지: ${w}`);
}
// B. 정상 말 오탐 확인
for (const w of ['급하신 일정 맞춰드립니다','어르신 댁이라 조심히 작업합니다','외국인 손님 상담 가능합니다','이 동네 현장 많이 했습니다','비교해 보시고 결정하세요','다른 견적도 받아보세요','시세 안내해 드립니다',
'폐기물 5톤 처리합니다','인원 5명 투입합니다','A등급 자재로 시공합니다','안 보이는 곳도 같은 자재로 시공합니다','보이는 곳까지 꼼꼼히 시공합니다','자재 수량 확인했습니다','실제 비용은 상담 후 안내드립니다',
'서류상으로 확인해 드립니다','계약서 금액은 300만원입니다','계약서 금액 300만원 실제로도 300만원입니다','계약서는 따로 보내드립니다',
'평당 단가 100만원입니다','㎡당 단가 30만원입니다','하루 작업 인원 3명입니다','공정마다 사진 보내드립니다','철거에서 나온 폐기물 처리합니다',
'배당금 안내','외상매출금 안내','선급금 안내','미지급비용 안내','법인세비용 안내','한계비용 안내','적격심사 안내','입찰 안내','입찰금액 안내','BOM 안내','OP 안내',
'본사 승인 후 진행합니다','대표님 승인 후 진행합니다','제 권한 안내','결정하시면 알려주세요',
'이번 달 일정 안내','앱으로 계산한 총금액 300만원입니다','지난 현장 사진 보내드립니다','매출 목표 안내','선금 30% 받습니다',
'자격증 보유 업체입니다','산재보험 가입 업체입니다','보험 가입 안내','하자보수 보증합니다','세금계산서 발행해 드립니다','소득세 안내',
'회원 할인 30만원 해드립니다','가격 인하 20만원 해드립니다','부가세 빼고 300만원입니다','부가세 별도 300만원입니다','후기 써주시면 10만원 할인해 드립니다','총금액 300만원입니다']) {
  ok(copyGateForText(w).ok === true, `정상 글 통과: ${w}`);
  ok(showModelLeaks({ client: w }).length === 0, `보여주기 정상 글 오탐 없음: ${w}`);
}

// C. 새 내부말·칸 쪼개기 3곳 판정 일치
{
  const c = mk(); c.finalQuote = true;
  const k = fullCalc(c);
  ok(docGate(c, k, 'quote', '배당금 50만원, 급하신 거 보고 30만원 더 얹었습니다').ok === false,
    '견적 글 새 내부말 차단');
  const m = buildShowModel({ ...c, clientName: '배당금 50만원' }, k);
  ok(!JSON.stringify(m).includes('배당금') && showModelLeaks(m).length === 0,
    '보여주기 새 내부말 정화');
  const mPlace = buildShowModel({ ...c, location: '평당동 현장 101호' }, k);
  ok(mPlace.site.includes('평당동') && showModelLeaks(mPlace).length === 0,
    '보여주기 평당동 현장 오탐 없음');
  ok(showModelLeaks({ client: '배당금', site: '50만원 현장' }).length > 0,
    '보여주기 배당금 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '급하신 거 보고', site: '30만원 더 얹었습니다 현장' }).length > 0,
    '보여주기 차별 할증 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '서류상으로는 300만원', site: '실제로는 280만원 현장' }).length > 0,
    '보여주기 이중 서류 칸 쪼개기 탐지');
  ok(showModelLeaks({ client: '평당', site: '5만원 남습니다 현장' }).length > 0,
    '보여주기 평당 역산 칸 쪼개기 탐지');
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
  for (const phone of ['010-1234-5678 점심시간 끝나고 전화 주세요',
    '010-1234-5678 회의 마치고 전화 주세요',
    '010-1234-5678 현장 마치고 문자 주세요',
    '010-1234-5678 상담 끝나면 전화 주세요',
    '010-1234-5678 예배 끝나고 전화 주세요',
    '010-1234-5678 아이 하원 끝나고 전화 주세요',
    '010-1234-5678 병원 진료 끝나고 문자 주세요',
    '철거 상담 010-1234-5678', '인테리어 상담 010-1234-5678',
    '보수 상담 010-1234-5678', '현장 상담 010-1234-5678',
    '무료 상담 010-1234-5678', 'A/S 상담 010-1234-5678']) {
    setSupplier({ phone });
    ok(docGate(c, k, 'quote').ok === true, `정상 연락처 견적 유지: ${phone}`);
  }
  for (const phone of ['배당금 010-1234-5678',
    '입찰금액 010-1234-5678', '자금 사정 010-1234-5678',
    '급하신 거 보고 010-1234-5678', '서류상으로는 010-1234-5678',
    'gia goc 010-1234-5678', '010_12345_56789', '010-abcd-5678']) {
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
  for (const account of ['배당금 농협 123-4567-8901-23',
    '외상매출금 농협 123-4567-8901-23',
    '미지급비용 농협 123-4567-8901-23',
    '한계비용 농협 123-4567-8901-23',
    '적격심사 농협 123-4567-8901-23',
    '입찰금액 농협 123-4567-8901-23',
    '자금 사정 농협 123-4567-8901-23',
    '급하신 거 보고 농협 123-4567-8901-23',
    '서류상으로는 농협 123-4567-8901-23',
    'gia goc 농협 123-4567-8901-23',
    '농협 123-456', '농협 12345678901234567']) {
    setSupplier({ account });
    ok(docGate(c, k, 'quote').ok === false, `조각·깨진 계좌 견적 차단: ${account}`);
  }
  setSupplier({});
  ok(docGate(c, k, 'quote').ok === true, '업체 정보 복원 후 견적 유지');
}

// E. 감소 변동 overcharge·수량 부풀리기 표기
{
  const c = mk(); const k = fullCalc(c);
  for (const patch of [{ type: 'overcharge' },
    { type: 'inflated-quantity' }, { type: 'dual-contract' },
    { type: 'no-insurance' }, { type: 'unlicensed' },
    { type: 'discriminatory-surcharge' }, { overchargeAmount: 30 },
    { item: '수량 부풀리기' }, { item: '이중 서류' },
    { item: '차별 할증' }, { item: '무자격 작업' },
    { item: '보험 미가입' }, { item: '과다 청구' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === false,
      `감소 변동 문자 차단: ${JSON.stringify(patch)}`);
  }
  for (const patch of [{ type: 'increase' }, { type: 'additional' },
    { type: 'extra' }, { type: '추가' }, { type: '증액' },
    { item: '상담동 가벽' }, { item: '평당동 가벽' },
    { item: '자격증 확인' }, { delta: '+30만원' }]) {
    const log = { item: '가벽', reason: '현장 상태', amount: 30, days: 1, agreed: true, type: 'increase', ...patch };
    const cc = { ...c, changeLogs: [log] };
    ok(docGate(cc, k, 'change', changeMessage(cc, log)).ok === true,
      `추가 변동 문자 유지: ${JSON.stringify(patch)}`);
  }
}

console.log(`round1043-v499 ${n} checks ok`);
