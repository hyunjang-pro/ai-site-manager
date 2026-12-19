// 손님께 보여주기 모드 (라운드61) — 캡처·화면 노출 P1 해소.
// 내부 화면(원가·하한·안전선·목표가·남는 돈)을 손님 앞에서 그대로 보여주면
// 캡처 한 장으로 내부 숫자가 나간다. 이 모드는 손님 문서(buildQuote)에서
// 손님에게 보여도 되는 필드만 골라 새 객체로 만든다 — 내부 필드는 복사 자체를 안 한다.
import { buildQuote } from './docs.js';
import { clientDocForbidden } from './copyGuard.js';

// 라운드711: 손님 이름·상호·제외 사항 칸에 내부말을 적어 두면 보여주기
// 화면에 그대로 떴다. 금지어가 섞인 칸은 일반 문구로 바꾼다.
const safeField = (v, fallback) => {
  const t = String(v || '');
  return t && clientDocForbidden(t).length === 0 ? t : fallback;
};

export const SHOW_MODE_FORBIDDEN = [
  '원가', '하한', '안전선', '목표가', '남는 돈', '순익', '마진', '버퍼',
  '적자', '신호등', '내부', '예비비', 'floorPrice', 'safeFloor', 'netProfit',
  '손실', '남은돈', '실행가', '매입단가', '로스', '차익', '도급가', 'margin', 'profit',
  // 라운드722: copyGuard·docs와 동기화
  '최소선', '최저금액', '안전금액', '바닥금액', '방어'+'선', '남길 금액', '챙길 돈',
  '떼는 금액', '도급단가', '하도급', '구매단가', '실행예산', '직접비', '변동비',
  '투입비', '내부금액', 'BEP', 'kickback', 'cost',
  // 라운드733: copyGuard·docs와 동기화
  '방어금액', '바닥선', '최저한도', '간접비', '일반관리비', '공과잡비',
  '하청가', '하청금액', '하청단가', '도급금액', '외주단가', '페이백', '뒷거래',
  'contingency', 'overhead', '下限', '安全線', '最低線', '利潤',
  // 라운드743: copyGuard·docs와 동기화
  '투입금액', '실행금액', '외주비', '업체단가', '매입금액', '최저단가', '바닥단가',
  '안전가격', '최소한도', '양보선', '협상선', '남을금액', '챙길금액', '사장몫', '회사몫',
  '순수입', '흑자', '판관비', '제경비', '직접노무비', '간접재료비',
  'floorprice', 'ebitda', 'cogs', 'buffer', '成本', '利润', '底价', '毛利',
  // 라운드753: copyGuard·docs와 동기화
  '도매가', '납품가', '공급단가', '출고가', '공장도가', '대리점가', '외주가격',
  '업체금액', '업체가격', '협력사금액', '거래처금액', '구매비용', '투입단가',
  '내부기준', '내부가격', '네고선', '할인한도', '양보금액', '타협선', '사수금액',
  '한계선', '레드라인', 'redline', '이득금', '잉여금', '뒷장부', '다운계약',
  '현금가', 'costbasis', 'pnl', '原价', '批发价', '仕入',
  // 라운드763: copyGuard·docs와 동기화
  '납품금액', '도매금액', '도매단가', '출고단가', '대리점금액', '수입가',
  '구매액', '출하가', '본사가격', '총판가', '내부할인', '사내단가', '사내기준',
  '회사단가', '회사비용', '최소가격', '위험가격', '한계금액', '남을돈',
  '소개금액', '수수금액', '중개료', '비자금', '이중장부', '예정가격',
  '기초금액', '투찰금액', 'wholesale', 'commission', 'rebate', '进货价', '下請価格',
  // 라운드773: copyGuard·docs와 동기화
  '차액', '밑지는선', '내정가', '낙찰가', '수주가', '고정비', '직접공사비',
  '원청가', '회사가격', '금액선', '똔똔이', '남는 비율', '벌어야', '챙겨야',
  '자기 몫', '네고 가능 금액', '양보 가능선', '여유분', '떡값', '사례금',
  '인센티브', '캐시백', '중개 금액', '영업비', '숨은 가격', '비밀가',
  '매출 잡힘', '식대', '차비', '교통비', '기공 단가', '인력 단가', '품삯',
  '노임', '품값', 'earnings', 'cashback', 'our cut', 'wonga', 'majin',
  'コスト', 'マージン', '粗利', '赤字', '予備費', '手数料',
  '安全线', '最低线', '目标价', '差价', '回扣', '佣金', '亏损',
  // 라운드783: copyGuard·docs와 동기화
  '단가표', '기준가', '계산가', '앱가', '책정가', '산정가', '내부적으로',
  '내부계산', '브로커비', '하루값', '밥값', '점심값', '새참값', '밑천',
  '들어간돈', '남는게', '떨어지는게', '벌어가는', '챙겨가는', '우리수입',
  '돈벌이', '완충', '예비로', '여유로', '쿠션을', '잡비를', 'grossmargin',
  'netprofit', 'ourshare', 'takehome', '底價', '批發價', '純利', '最低価格',
  '下請け', '底値',
  // 라운드793: copyGuard·docs와 동기화
  '남긴돈', '버는돈', '챙기는금액', '사무소몫', '비공개금액', '대외비',
  '검은돈', '공수단가', '식사비', '한명당', '넉넉하게잡은금액',
  '여유를둔금액', '우리끼리정한금액', '업체에주는돈', 'profitable',
  'reservationprice', 'walkaway', '底线', '红线', '提成', '抽成',
  '紹介料', '最低金額', '目標金額', '儲け',
  // 라운드803: copyGuard·docs와 동기화
  '실수령', '순수령', '벌어들이는돈', '비용빼고', '실제로드는돈',
  '수주금액', '낙찰금액', '이하로는못', '네고한계', '할인한계',
  '비상금으로', '리스크비', '얹어둔금액', '부풀려잡은금액', '남는게없',
  'cushion', 'padding', 'referralcut', 'agencyfee', 'netpay',
  'leftover', 'wekeep', '最低报价', '保本价', '介绍费', '中介费',
  '日当', 'dailywage', 'dayrate', 'perperson', 'silsuryeong',
  // 라운드813: copyGuard·docs와 동기화
  '손에들어오는돈', '원금회수', '투자비회수', '지출액', '나간돈',
  '실행총액', '업체지급액', '외주지급액', '더이상은못깎', '최종선',
  '비상용으로잡은', '여분을둔', '리스크대비금액', '위험대비금액', '소개해준분께드리는',
  'hiddenfee', 'secretprice', 'internalrate', 'payout', 'expense',
  '净赚', 'namneundon', 'dailyrate', 'laborrate', 'manday', '日工资',
  // 라운드823: copyGuard·docs와 동기화
  '남는몫', '투입된돈', '들어간총액', '지급해야할돈', '나갈금액',
  '인건비총액', '노무비총액', '구입가', '더내려갈수없', '양보할수없',
  '협상불가', '가격조정불가', '최대한깎은', '바닥까지내린', '완충자금',
  '위험부담금', '소개자몫', '몰래얹은', '녹여둔금액', '업체견적',
  '협력사견적', '받은견적', '지출총액', '남는장사', '돈이안남',
  'costtous', 'supplierquote', 'dealerprice', 'tradeprice',
  'bestandfinal', 'bufferamount', 'hiddencharge', 'secretfee',
  'nettake', 'ourearnings', 'wepocket',
  // 라운드833: copyGuard·docs와 동기화
  '실투입액', '투입총액', '실지출', '총지출', '우리쪽몫', '이쪽몫',
  '떼어먹는금액', '할인여지없', '최선가격', '최선금액',
  '여유를넣어둔', '안전하게넣어둔', '중개한분몫', '거래처견적', '업체에서받은금액',
  '인건비합계', '노무비합계', '자재비합계', '남는게별로', '밑지고하',
  'secretcharge', 'internalfee',
  // 라운드843: copyGuard·docs와 동기화
  '들어간금액', '나간금액', '지급한금액', '실제비용', '협상여지없',
  '조정할여지없', '할인폭없', '최저가격', '남겨야하는금액', '사례비',
  '브로커몫', '업체에서부른금액', '공장단가', '자재상단가',
  '인건비총합', '노무비총합', '자재비총합', '자재비총액', '인건비소계',
  '여유분으로넣어둔', '숨겨놓은금액', '숨은비용', 'netamount',
  'grossamount', 'bestpricewecando', 'cantgolower', 'priceisfirm',
  'weonga',
  // 라운드853: copyGuard·docs와 동기화
  '남는액', '남길액', '최저수령액', '할인폭', '네고폭', '양보폭',
  '깎아드릴수있는한도', '협력사에서받은금액', '업체제시금액', '매입처단가',
  '인건비합산', '재료비총액', '재료비합계', '나갈금액', '빠지는금액',
  '지출할금액', '숨겨둔비용', '감춰둔금액', '여유분으로잡아둔',
  '비상용으로넣어둔', '상납금', '내려드릴수없', '할인은어렵',
  '이가격이최선', '최저로맞춘가격', '남겨야할금액',
  'discountlimit', 'maximumdiscount', 'minimumacceptable',
  'bottomdollar', 'takeitorleaveit', 'iik', 'suik', 'jeokja',
  // 라운드863: copyGuard·docs와 동기화
  '벌어먹는금액', '최소수령가', '최저받을금액', '최소받을금액',
  '양보가능한금액', '협상가능한금액', '업체가부른금액', '협력사가부른금액',
  '업체에서내놓은금액', '제조사단가', '메이커단가', '인건비합산액',
  '자재비합산액', '지출액총합', '나가는액', '빠져나가는액', '지급액합계',
  '업체지급총액', '감춰놓은비용', '숨겨놓은비용', '묻어둔금액',
  '녹여넣은금액', '여윳돈으로넣어둔', '비상자금으로잡아둔', '중개인몫',
  '이이상깎을수없', '가격을더낮출수없', '최저로내려드린가격',
  '가장낮게맞춘가격', '바닥으로맞춘금액', '남아야할금액',
  'negotiationlimit', 'discountceiling', 'minimumcharge',
  'lowestwecanaccept', 'bestwecando', 'firmprice', 'nofurtherdiscount',
  'majinnyul', 'sonikbungi', 'hahanseon', 'mokpyo',
  '일인당금액', '인당단가', '머리당단가', '폐자재율',
  // 라운드873: copyGuard·docs와 동기화
  '최소청구액', '최저청구금액', '받을수있는최저액', '양보상한액',
  '할인상한액', '네고상한', '도매상단가', '업체가내놓은단가',
  '협력사제시단가', '지출합산액', '지급합산액', '지출합계액', '나간액',
  '빠져나간액', '들어간액', '떨어지는액', '숨겨넣은금액', '감춰넣은비용',
  '소개인몫', '더이상은안깎', '최저로드리는가격', '가장싸게맞춘가격',
  '제일낮게맞춘금액', 'discountcap', 'cannotgobelow', 'noroomtomove',
  'finalandfirm', 'minimumfee', 'floorcharge', 'majinyul',
  'sonikbungijeom', '사람당단가', '인원당금액', '공수당단가',
  // 라운드883: copyGuard·docs와 동기화
  '최소보장액', '최저보장금액', '최소보장가격', '할인최대액', '네고최대치',
  '양보한계액', '최대할인액', '업체제시가', '협력사제시가', '자재상가격',
  '자재상금액', '지급합계액', '지출총합액', '나간비용', '지출한금액',
  '지출한비용', '지급한비용', '쓴비용', '끼워넣은금액', '묻어넣은금액',
  '소개인에게드리는돈', '중개인에게드리는돈', '가격조정은안됩니다',
  '절대못깎', '최저로해드리는가격', '가장싸게해드리는금액',
  'concessionlimit', 'maxconcession', 'negotiationceiling',
  'reservationamount', 'susuryo', '인부당단가', '작업자당금액',
  '기술자당단가', '목수당금액',
  // 라운드893: copyGuard·docs와 동기화
  '남는거', '떨어지는거', '챙기는거', '먹는거', '우리가먹는돈', '빼가는돈',
  '챙겨줄돈', '실익', '실속', '벌이', '협상상한액', '협상상한선',
  '지켜야할금액', '넘기면안되는금액', '넘어가면안되는선', '안남습니다',
  '남지않습니다', '투자비도못뽑', '원금도못뽑', '사례로드리는', '접대비',
  '감사비', '판촉비', '영업수당', '소개수당', '지출합계', '지급합계',
  '지출총합', '인건비합계액', '자재비합계액', '투입비용', '나간총액',
  '빠진금액', '사용한금액', '최소보장단가', '할인최대단가', '양보상한단가',
  '도매상가격', '제조사가격', 'susulyo', 'sogaeryo', 'junggeryo',
  'namneungeo', 'meokneundon', 'silik', 'silsok', 'brokerfee',
  'finderfee', 'middlemancut', 'leftovermoney', 'paddingamount',
  'cushionmoney', 'bestandfinaloffer', 'nomorediscount', 'marginratio',
  'profitratio', 'costratio', 'waiveramount',
  // 라운드903: copyGuard·docs와 동기화
  '마크업', '주머니에들어오는돈', '주머니로가는돈', '손에잡히는돈',
  '벌어먹고사는돈', '먹고사는돈', '가격에얹은돈', '견적에녹인금액',
  '덧붙인금액', '플러스로잡은금액', '여분으로잡은금액', '끼워둔금액',
  '중간에서먹는돈', '중간상인몫', '광고비', '마케팅비', '홍보비',
  '가맹비', '로열티', '촌지', '봉투값', '인사비', '급행료', '편의비',
  '활동비', '슬러시펀드', '공작금', '로비자금', '수고비', '수고료',
  '기회비용', '매몰비용', '인건비율', '자재비율', '관리비율', '여유율',
  '예비율', '완충율', '쿠션율', '할증률', '가산율', '공임',
  '남는장사', '밑지는가격', '가장낮은금액', '최대한낮춘금액',
  '낮출수없는가격', '여지는없습니다', '금액이바닥입니다',
  '지켜야하는선', '넘으면안되는금액', '하루인건비', '예비자재비',
  '여유자재비', '안전액', '목표액', '방어액', '최저액', '최소액',
  '바닥액', '한계액', '양보액', '네고액', '소개액', '중개액',
  '사례액', 'brokeragefee', 'paybackamount', 'nodiscount',
  'discountimpossible', 'negotiationimpossible', 'cannotlowerprice',
  'namneunmok', 'chaenggyeodon',
];

// 손님 문서에서 보여줄 것만 추린다. supplier 계좌·사업자번호도 화면에서는 뺀다
// (견적서 종이에는 들어가지만, 폰 화면 캡처로 계좌가 퍼지는 경로는 막는다).
export function buildShowModel(c, calc, design, waste) {
  // 라운드783: 문서 생성이 죽으면 확정 화면을 띄우지 않는다 (fail-closed).
  let doc;
  try {
    doc = buildQuote(c, calc, design, waste) || {};
  } catch {
    doc = {};
  }
  const lines = (doc.lines || [])
    .filter((l) => l && l.name)
    // 라운드73: 견적 줄 설명은 desc에 있는데 detail만 읽어 화면에서 사라졌다.
    .map((l) => ({ name: safeField(l.name, '공사 항목'), detail: safeField(l.desc || l.detail || '', ''), amount: Number.isFinite(Number(l.amount)) ? Number(l.amount) : 0 }));
  const model = {
    title: safeField(doc.title, '현장 견적'),
    client: safeField(doc.client, ''),
    site: safeField(doc.site, ''),
    size: safeField(doc.size, '규모 미정'),
    summary: safeField(doc.summary || '', ''),
    lines,
    excluded: Array.isArray(doc.excluded) ? doc.excluded.map((x) => safeField(x, '별도 협의')).filter(Boolean) : [],
    // 라운드137 문서 일관성: 견적서·복사 글에 있는 지원금 분리 표시와 특약이
    // 보여주기 화면에만 빠져 손님이 다른 조건으로 읽던 것을 맞춘다.
    subsidyLines: Array.isArray(doc.subsidyLines) ? doc.subsidyLines.map((x) => safeField(String(x), '')).filter(Boolean) : [],
    clauses: Array.isArray(doc.clauses) ? doc.clauses.map((x) => safeField(String(x), '')).filter(Boolean) : [],
    periodText: safeField(doc.periodText, ''),
    paymentText: safeField(doc.paymentText, ''),
    // 라운드773: 유효기간 칸 원문이 그대로 실리지 않게 날짜 모양만 남긴다.
    validUntil: /^\d{4}-\d{2}-\d{2}$/.test(String(doc.validUntil || '')) ? doc.validUntil : '',
    vatIncluded: !!doc.vatIncluded,
    vatNote: safeField(doc.vatNote, ''),
    total: Number.isFinite(Number(doc.total)) ? Number(doc.total) : 0,
    subtotal: Number.isFinite(Number(doc.subtotal)) ? Number(doc.subtotal) : 0,
    vat: Number.isFinite(Number(doc.vat)) ? Number(doc.vat) : 0,
    supplierName: safeField(doc.supplier?.name || '', ''),
    supplierPhone: safeField(doc.supplier?.phone || '', ''),
    // 게이트 (라운드66 P0-4): 확정 합계처럼 캡처되는 경로를 막는다.
    // 라운드743: 견적서 확정 판정(finalQuoteReady)과 같은 판정을 쓴다 —
    // 최종 표시가 없거나 규모 추정·공종 미정·석면·제외 항목·정합 미확인이
    // 남아 있으면 가견적으로 표시한다.
    isPrelim: doc.isFinalQuote !== true,
    prelimReasons: Array.isArray(doc.finalBlockers) ? doc.finalBlockers.map((x) => safeField(String(x), '')).filter(Boolean) : [],
  };
  // 라운드773: 칸 쪼개기(제목 '원' + 손님 '가 200만원')는 칸별 검사로는
  // 안 잡힌다. 화면 순서대로 이어 붙여 검사하고, 이어 붙였을 때만
  // 금지어가 되는 칸은 일반 문구로 바꾼다.
  const leaves = [];
  const leaf = (get, set, fallback) => leaves.push({ get, set, fallback });
  // 라운드783: 칸 쪼개기 검사는 실제 렌더 순서대로 이어 붙인다 — 상호 '우리원'
  // 다음 제목 '가나다 공사'가 오면 원가가 되는데, 옛 순서는 상호가 맨 뒤라
  // 놓쳤다. 고정 문구가 사이에 끼어도 칸 쪼개기는 fail-closed로 본다
  // (손님 '원' + 현장 '가 200만원' 기존 판정 유지).
  leaf(() => model.supplierName, (v) => { model.supplierName = v; }, '');
  leaf(() => model.title, (v) => { model.title = v; }, '현장 견적');
  leaf(() => model.client, (v) => { model.client = v; }, '');
  leaf(() => model.site, (v) => { model.site = v; }, '');
  leaf(() => model.size, (v) => { model.size = v; }, '규모 미정');
  model.prelimReasons.forEach((_, i) => leaf(
    () => model.prelimReasons[i], (v) => { model.prelimReasons[i] = v; }, ''));
  leaf(() => model.summary, (v) => { model.summary = v; }, '');
  leaf(() => model.vatNote, (v) => { model.vatNote = v; }, '');
  model.subsidyLines.forEach((_, i) => leaf(
    () => model.subsidyLines[i], (v) => { model.subsidyLines[i] = v; }, ''));
  leaf(() => model.periodText, (v) => { model.periodText = v; }, '');
  leaf(() => model.paymentText, (v) => { model.paymentText = v; }, '');
  leaf(() => model.validUntil, (v) => { model.validUntil = v; }, '');
  model.lines.forEach((l) => {
    leaf(() => l.name, (v) => { l.name = v; }, '공사 항목');
    leaf(() => l.detail, (v) => { l.detail = v; }, '');
  });
  model.excluded.forEach((_, i) => leaf(
    () => model.excluded[i], (v) => { model.excluded[i] = v; }, '별도 협의'));
  model.clauses.forEach((_, i) => leaf(
    () => model.clauses[i], (v) => { model.clauses[i] = v; }, ''));
  leaf(() => model.supplierPhone, (v) => { model.supplierPhone = v; }, '');
  let acc = '';
  leaves.forEach(({ get, set, fallback }) => {
    let v = String(get() || '');
    // 라운드883: 칸을 공백 없이 붙이면 앞 칸 끝 글자가 김마진 같은 이름의
    // 성 앞 경계를 지워 이름이 내부말로 오탐됐다. 공백을 넣어 붙여도
    // copyGuard 정규화가 공백을 지우므로 칸 쪼개기(원+가)는 그대로 잡힌다.
    if (v && acc && clientDocForbidden(`${acc} ${v}`).length && clientDocForbidden(v).length === 0) {
      set(fallback);
      v = fallback;
    }
    acc = acc ? `${acc} ${v}` : v;
  });
  model.excluded = model.excluded.filter(Boolean);
  model.subsidyLines = model.subsidyLines.filter(Boolean);
  model.clauses = model.clauses.filter(Boolean);
  model.prelimReasons = model.prelimReasons.filter(Boolean);
  return model;
}

// 보여주기 모델 전체를 문자열로 펴서 금지어가 섞였는지 검사한다 (테스트용).
// 라운드763: 안전선반·로스앤젤레스·신호등 앞·목표가방 같은 정상 말이
// 부분 문자열만으로 누출로 잡히지 않게 copyGuard와 같은 예외를 둔다.
// 라운드893: 금액이 붙을 때만 내부말인 말의 누출 판정 — 콜론·괄호·약/
// 대략 끼우기와 한글 숫자 금액도 copyGuard와 같은 판정으로 본다.
const amtRe = (body) => new RegExp(`${body}(?:은|는|이|가)?\\s*(?:[:：=(\\[]\\s*)?(?:약|대략|대충|거의)?\\s*(?:\\d|[일이삼사오육칠팔구십백천]{2,}|[일이삼사오육칠팔구십백천]+(?:만원|만|원|퍼센트))`, 'i');
const LEAK_EXCEPTIONS = {
  '안전선': /안전선(?!\s*(?:반|네))/,
  '로스': /로스(?!\s*(?:앤젤레스|쿨|트|구이|팅))/,
  '신호등': /신호등(?!\s*(?:앞|사거리|건너|에서|교차로|옆|뒤편|뒤|근처|맞은편|아래|지나|쪽|교체|철거|설치|수리|공사|작업))/,
  '목표가': /목표가(?!\s*(?:방|게|벽|구|전|스|량|설|림|로|위|죽|습|지|장))/,
  // 라운드773: 원가시장·마진시장·하한리·손실장님·nonprofit·marginal은 누출이 아니다.
  // 라운드823: '300만원가벽'처럼 금액 뒤 가벽·가구도 원가가 아니다.
  '원가': /(?<!\d만)원가(?!\s*(?:시장|약국|상사|건설|종합건설|인테리어|부동산|산업|기업|동|로|길|마을|아파트|빌딩|타워|센터|마트|상가|주택|오피스텔|리|식당|병원|초등학교|중학교|고등학교|학교|역|네|사장님|대표님|고객님|원장님|선생님)|(?![은는이가을를도와의])[가-힣]\s*(?:님|씨|고객|대표|사장|원장|선생|현장))|(?<=\d만)원가(?![벽구전스격량설림로위죽습지장방늠])/,
  '마진': /마진(?!\s*(?:시장|약국|상사|건설|인테리어|동|리|네|로|길|사장님|대표님|고객님|원장님|선생님)|(?![은는이가을를도와의])[가-힣]\s*(?:님|씨|고객|대표|사장|원장|선생|현장))/,
  '하한': /하한(?!\s*(?:시장|약국|상사|건설|인테리어|동|리|네|로|길|식당|병원|초등학교|중학교|고등학교|학교|역|사장님|대표님|고객님|원장님|선생님)|(?![은는이가을를도와의])[가-힣]\s*(?:님|씨|고객|대표|사장|원장|선생|현장))/,
  '손실': /손실(?!\s*(?:동|로|길|리|네|마을|아파트|건설|시장|약국|상사|인테리어|부동산|산업|기업|빌딩|타워|센터|마트|상가|주택|오피스텔|학교|역|식당|병원|사장님|대표님|고객님|원장님|선생님)|장(?:님|대표|사장|원장|선생|고객|씨|현장|$)|(?![은는이가을를도와의])[가-힣](?:님|씨|고객|대표|사장|원장|선생|현장))/,
  // 라운드783: 내부 철거·내부 공사는 내부말이 아니다.
  '내부': /내부(?!\s*(?:철거|공사|인테리어|벽|공간|마감|구조|설비|단열|방수|타일|도배|장판|미장|목공|전기))/,
  // 라운드803: cushion 교체·leftover 자재 같은 정상 영문은 누출이 아니다.
  'cushion': /cushion(?:amount)?(?=\s*\d)/i,
  'padding': /padding(?=\s*\d)/i,
  'leftover': /leftover(?=\s*\d)/i,
  'perperson': /perperson(?=\s*\d)/i,
  'margin': /(?<![a-z])margins?(?![a-z])/i,
  'profit': /(?<![a-z])profits?(?![a-z])/i,
  // 라운드813: 버퍼링·인센티브 안내·캐시백 안내·예비비 통장은 누출이 아니다.
  '버퍼': /버퍼(?!링)/,
  '인센티브': /(?<!정부|지자체)인센티브(?!\s*안내(?!\d))/,
  '캐시백': /(?<!카드)캐시백(?!\s*안내(?!\d))/,
  '예비비': /예비비(?!\s*(?:통장|적립))/,
  'expense': /expenses?/i,
  // 라운드823: 최소 선반·방어 선반은 내부 숫자가 아니다.
  '최소선': /최소선(?!\s*(?:반|행))/,
  ['방어'+'선']: /방어(?:선)(?!\s*(?:반|행))/,
  // 라운드843: 사례비 안내·숨은 비용 없음·실제 비용 상담 안내는 누출이 아니다.
  '사례비': /사례비(?:는|은|이|가)?\s*(?=\d)/,
  '숨은비용': /숨은\s*비용(?:은|는|이|가)?\s*(?=\d)/,
  '실제비용': /실제\s*비용(?:은|는|이|가)?\s*(?=\d)/,
  // 라운드853: 할인폭이 큽니다·나갈 금액 상담 안내·숨겨둔 비용 없음은 누출이 아니다.
  '할인폭': /할인\s*폭(?:은|는|이|가)?\s*(?=\d)/,
  '네고폭': /네고\s*폭(?:은|는|이|가)?\s*(?=\d)/,
  '양보폭': /양보\s*폭(?:은|는|이|가)?\s*(?=\d)/,
  '나갈금액': /나갈\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  '빠지는금액': /빠지는\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  '지출할금액': /지출할\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  '숨겨둔비용': /숨겨둔\s*비용(?:은|는|이|가)?\s*(?=\d)/,
  '감춰둔금액': /감춰둔\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  '재료비총액': /재료비\s*총액(?:는|은|이|가)?\s*(?=\d)/,
  '재료비합계': /재료비\s*합계(?:는|은|이|가)?\s*(?=\d)/,
  '인건비합산': /인건비\s*합산(?:는|은|이|가)?\s*(?=\d)/,
  '협력사에서받은금액': /협력사에서\s*받은\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  '업체제시금액': /업체\s*제시\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  '최저가격': /최저\s*가격(?:입니다|이에요|예요|은|는|이|가)?\s*(?=\d|입니다|이에요|예요|$)/,
  // 라운드863: 금액이 붙을 때만 내부말인 말은 상담 안내 문구에서 누출이 아니다.
  '최저받을금액': /최저\s*받을\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  '최소받을금액': /최소\s*받을\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  '양보가능한금액': /양보\s*가능한\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  '협상가능한금액': /협상\s*가능한\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  '업체가부른금액': /업체가\s*부른\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  '협력사가부른금액': /협력사가\s*부른\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  '업체에서내놓은금액': /업체에서\s*내놓은\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  '인건비합산액': /인건비\s*합산액(?:는|은|이|가)?\s*(?=\d)/,
  '자재비합산액': /자재비\s*합산액(?:는|은|이|가)?\s*(?=\d)/,
  '지출액총합': /지출액\s*총합(?:은|는|이|가)?\s*(?=\d)/,
  '나가는액': /나가는\s*액(?:은|는|이|가)?\s*(?=\d)/,
  '빠져나가는액': /빠져나가는\s*액(?:은|는|이|가)?\s*(?=\d)/,
  '지급액합계': /지급액\s*합계(?:는|은|이|가)?\s*(?=\d)/,
  '업체지급총액': /업체\s*지급\s*총액(?:은|는|이|가)?\s*(?=\d)/,
  '감춰놓은비용': /감춰놓은\s*비용(?:은|는|이|가)?\s*(?=\d)/,
  '숨겨놓은비용': /숨겨놓은\s*비용(?:은|는|이|가)?\s*(?=\d)/,
  '묻어둔금액': /묻어둔\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  'minimumcharge': /minimum\s*charge\s*(?=\d|만원|원)/i,
  '일인당금액': /일인당\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  '인당단가': /인당\s*단가(?:는|은|이|가)?\s*(?=\d)/,
  '머리당단가': /머리당\s*단가(?:는|은|이|가)?\s*(?=\d)/,
  '폐자재율': /폐자재율(?:은|는|이|가)?\s*(?=\d)/,
  // 라운드873: 순익찬·차익현 같은 이름은 누출이 아니고, 금액이 붙을
  // 때만 내부말인 말은 상담 안내 문구에서 누출이 아니다.
  '순익': /순익(?!\s*(?:사장님|대표님|고객님|원장님|선생님)|(?![은는이가을를도와의])[가-힣]\s*(?:님|씨|고객|대표|사장|원장|선생|현장))/,
  '차익': /차익(?!\s*(?:동|로|길|리|네|마을|아파트|건설|시장|약국|상사|인테리어|부동산|산업|기업|빌딩|타워|센터|마트|상가|주택|오피스텔|학교|역|식당|병원|사장님|대표님|고객님|원장님|선생님)|(?![은는이가을를도와의])[가-힣]\s*(?:님|씨|고객|대표|사장|원장|선생|현장))/,
  '최소청구액': /최소\s*청구액(?:은|는|이|가)?\s*(?=\d)/,
  '최저청구금액': /최저\s*청구금액(?:은|는|이|가)?\s*(?=\d)/,
  '받을수있는최저액': /받을\s*수\s*있는\s*최저액(?:은|는|이|가)?\s*(?=\d)/,
  '양보상한액': /양보\s*상한액(?:은|는|이|가)?\s*(?=\d)/,
  '할인상한액': /할인\s*상한액(?:은|는|이|가)?\s*(?=\d)/,
  '네고상한': /네고\s*상한(?:액|선)?(?:은|는|이|가)?\s*(?=\d)/,
  '업체가내놓은단가': /업체가\s*내놓은\s*단가(?:는|은|이|가)?\s*(?=\d)/,
  '협력사제시단가': /협력사\s*제시\s*단가(?:는|은|이|가)?\s*(?=\d)/,
  '지출합산액': /지출\s*합산액(?:은|는|이|가)?\s*(?=\d)/,
  '지급합산액': /지급\s*합산액(?:은|는|이|가)?\s*(?=\d)/,
  '지출합계액': /지출\s*합계액(?:은|는|이|가)?\s*(?=\d)/,
  '나간액': /나간\s*액(?:은|는|이|가)?\s*(?=\d)/,
  '빠져나간액': /빠져나간\s*액(?:은|는|이|가)?\s*(?=\d)/,
  '들어간액': /들어간\s*액(?:은|는|이|가)?\s*(?=\d)/,
  '떨어지는액': /떨어지는\s*액(?:은|는|이|가)?\s*(?=\d)/,
  '숨겨넣은금액': /숨겨\s*넣은\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  '감춰넣은비용': /감춰\s*넣은\s*비용(?:은|는|이|가)?\s*(?=\d)/,
  'discountcap': /discount\s*cap\s*(?=\d|만원|원)/i,
  'minimumfee': /minimum\s*fee\s*(?=\d|만원|원)/i,
  'floorcharge': /floor\s*charge\s*(?=\d|만원|원)/i,
  '사람당단가': /사람당\s*단가(?:는|은|이|가)?\s*(?=\d)/,
  '인원당금액': /인원당\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  '공수당단가': /공수당\s*단가(?:는|은|이|가)?\s*(?=\d)/,
  // 라운드883: 금액이 붙을 때만 내부말인 말은 상담 안내 문구에서 누출이
  // 아니고, 김마진·이차익 같은 이름과 차익동·손실건설 같은 지명·상호도
  // 누출이 아니다 (위 마진·순익·차익·손실·원가·하한 예외 동기화).
  '최소보장액': /최소\s*보장액(?:은|는|이|가)?\s*(?=\d)/,
  '최저보장금액': /최저\s*보장금액(?:은|는|이|가)?\s*(?=\d)/,
  '최소보장가격': /최소\s*보장\s*가격(?:은|는|이|가)?\s*(?=\d)/,
  '할인최대액': /할인\s*최대액(?:은|는|이|가)?\s*(?=\d)/,
  '네고최대치': /네고\s*최대치(?:는|은|이|가)?\s*(?=\d)/,
  '양보한계액': /양보\s*한계액(?:은|는|이|가)?\s*(?=\d)/,
  '최대할인액': /최대\s*할인액(?:은|는|이|가)?\s*(?=\d)/,
  '업체제시가': /업체\s*제시가(?:는|은|이|가)?\s*(?=\d)/,
  '협력사제시가': /협력사\s*제시가(?:는|은|이|가)?\s*(?=\d)/,
  '자재상가격': /자재상\s*가격(?:은|는|이|가)?\s*(?=\d)/,
  '자재상금액': /자재상\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  '지급합계액': /지급\s*합계액(?:은|는|이|가)?\s*(?=\d)/,
  '지출총합액': /지출\s*총합액(?:은|는|이|가)?\s*(?=\d)/,
  '나간비용': /나간\s*비용(?:은|는|이|가)?\s*(?=\d)/,
  '지출한금액': /지출한\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  '지출한비용': /지출한\s*비용(?:은|는|이|가)?\s*(?=\d)/,
  '지급한비용': /지급한\s*비용(?:은|는|이|가)?\s*(?=\d)/,
  '쓴비용': /쓴\s*비용(?:은|는|이|가)?\s*(?=\d)/,
  '끼워넣은금액': /끼워\s*넣은\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  '묻어넣은금액': /묻어\s*넣은\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  'reservationamount': /reservation\s*amount\s*(?=\d|만원|원)/i,
  '인부당단가': /인부당\s*단가(?:는|은|이|가)?\s*(?=\d)/,
  '작업자당금액': /작업자당\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  '기술자당단가': /기술자당\s*단가(?:는|은|이|가)?\s*(?=\d)/,
  '목수당금액': /목수당\s*금액(?:은|는|이|가)?\s*(?=\d)/,
  // 라운드893: 금액이 붙을 때만 내부말인 말은 안내 문구에서 누출이
  // 아니고, 김실속·실속인테리어 같은 이름·상호도 누출이 아니다.
  '남는거': /남는\s*거(?:은|는|이|가)?\s*(?:[:：=(\[]\s*)?(?:약|대략|대충)?\s*(?:\d[\d,.]*(?:만원|만|원|%)|\d{2,}(?![\d,.]*(?:개|명|장|건|곳|군데|층|평|일|대|칸|톤|부|짝))|[일이삼사오육칠팔구십백천]+(?:만원|만|원|퍼센트))|남는\s*거(?:은|는|이|가)?\s*없/,
  '떨어지는거': /떨어지는\s*거(?:은|는|이|가)?\s*(?:[:：=(\[]\s*)?(?:약|대략|대충)?\s*(?:\d[\d,.]*(?:만원|만|원|%)|\d{2,}(?![\d,.]*(?:개|명|장|건|곳|군데|층|평|일|대|칸|톤|부|짝))|[일이삼사오육칠팔구십백천]+(?:만원|만|원|퍼센트))|떨어지는\s*거(?:은|는|이|가)?\s*없/,
  '챙기는거': /챙기는\s*거(?:은|는|이|가)?\s*(?:[:：=(\[]\s*)?(?:약|대략|대충)?\s*(?:\d[\d,.]*(?:만원|만|원|%)|\d{2,}(?![\d,.]*(?:개|명|장|건|곳|군데|층|평|일|대|칸|톤|부|짝))|[일이삼사오육칠팔구십백천]+(?:만원|만|원|퍼센트))|챙기는\s*거(?:은|는|이|가)?\s*없/,
  '먹는거': /먹는\s*거(?:은|는|이|가)?\s*(?:[:：=(\[]\s*)?(?:약|대략|대충)?\s*(?:\d[\d,.]*(?:만원|만|원|%)|\d{2,}(?![\d,.]*(?:개|명|장|건|곳|군데|층|평|일|대|칸|톤|부|짝))|[일이삼사오육칠팔구십백천]+(?:만원|만|원|퍼센트))|먹는\s*거(?:은|는|이|가)?\s*없/,
  '실익': amtRe(String.raw`실익`),
  '실속': amtRe(String.raw`실속`),
  '벌이': amtRe(String.raw`벌이`),
  '협상상한액': amtRe(String.raw`협상\s*상한액`),
  '협상상한선': amtRe(String.raw`협상\s*상한선`),
  '접대비': amtRe(String.raw`접대비`),
  '감사비': amtRe(String.raw`감사비`),
  '판촉비': amtRe(String.raw`판촉비`),
  '영업수당': amtRe(String.raw`영업수당`),
  '소개수당': amtRe(String.raw`소개수당`),
  '지출합계': amtRe(String.raw`지출\s*합계(?:액)?`),
  '지급합계': amtRe(String.raw`지급\s*합계(?:액)?`),
  '지출총합': amtRe(String.raw`지출\s*총합(?:액)?`),
  '인건비합계액': amtRe(String.raw`인건비\s*합계액`),
  '자재비합계액': amtRe(String.raw`자재비\s*합계액`),
  '투입비용': amtRe(String.raw`투입\s*비용`),
  '나간총액': amtRe(String.raw`나간\s*총액`),
  '빠진금액': amtRe(String.raw`빠진\s*금액`),
  '사용한금액': amtRe(String.raw`사용한\s*금액`),
  '최소보장단가': amtRe(String.raw`최소\s*보장\s*단가`),
  '할인최대단가': amtRe(String.raw`할인\s*최대\s*단가`),
  '양보상한단가': amtRe(String.raw`양보\s*상한\s*단가`),
  '도매상가격': amtRe(String.raw`도매상\s*가격`),
  '제조사가격': amtRe(String.raw`제조사\s*가격`),
  // 라운드903: 금액이 붙을 때만 내부말인 말은 안내 문구에서 누출이
  // 아니고, 김마크업·마크업인테리어·김공임 같은 이름·상호도 누출이 아니다.
  '마크업': amtRe(String.raw`마크업(?:율|률|액|금액)?`),
  '광고비': amtRe(String.raw`광고비`),
  '마케팅비': amtRe(String.raw`마케팅비`),
  '홍보비': amtRe(String.raw`홍보비`),
  '가맹비': amtRe(String.raw`가맹비`),
  '로열티': amtRe(String.raw`로열티`),
  '촌지': amtRe(String.raw`촌지`),
  '봉투값': amtRe(String.raw`봉투값`),
  '인사비': amtRe(String.raw`인사비`),
  '급행료': amtRe(String.raw`급행료`),
  '편의비': amtRe(String.raw`편의비`),
  '활동비': amtRe(String.raw`활동비`),
  '슬러시펀드': amtRe(String.raw`슬러시펀드`),
  '공작금': amtRe(String.raw`공작금`),
  '로비자금': amtRe(String.raw`로비자금`),
  '수고비': amtRe(String.raw`수고비`),
  '수고료': amtRe(String.raw`수고료`),
  '기회비용': amtRe(String.raw`기회비용`),
  '매몰비용': amtRe(String.raw`매몰비용`),
  '인건비율': amtRe(String.raw`인건비율`),
  '자재비율': amtRe(String.raw`자재비율`),
  '관리비율': amtRe(String.raw`관리비율`),
  '여유율': amtRe(String.raw`여유율`),
  '예비율': amtRe(String.raw`예비율`),
  '완충율': amtRe(String.raw`완충율`),
  '쿠션율': amtRe(String.raw`쿠션율`),
  '할증률': amtRe(String.raw`할증률`),
  '가산율': amtRe(String.raw`가산율`),
  '공임': amtRe(String.raw`공임(?:비)?`),
  '하루인건비': amtRe(String.raw`하루\s*인건비`),
  '예비자재비': amtRe(String.raw`예비\s*자재비`),
  '여유자재비': amtRe(String.raw`여유\s*자재비`),
  '안전액': amtRe(String.raw`안전액`),
  '목표액': amtRe(String.raw`목표액`),
  '방어액': amtRe(String.raw`방어액`),
  '최저액': amtRe(String.raw`최저액`),
  '최소액': amtRe(String.raw`최소액`),
  '바닥액': amtRe(String.raw`바닥액`),
  '한계액': amtRe(String.raw`한계액`),
  '양보액': amtRe(String.raw`양보액`),
  '네고액': amtRe(String.raw`네고액`),
  '소개액': amtRe(String.raw`소개액`),
  '중개액': amtRe(String.raw`중개액`),
  '사례액': amtRe(String.raw`사례액`),
  '가장낮은금액': amtRe(String.raw`가장\s*낮은\s*금액`),
};
export function showModelLeaks(model) {
  // 라운드783: 칸 쪼개기(상호 원+제목 가)도 실제 렌더 순서로 이어 붙여
  // 검사한다. 모델 밖 칸은 뒤에 붙이고, 순환 참조가 있어도 죽지 않는다.
  const m = model && typeof model === 'object' ? model : {};
  const leaves = [];
  const push = (v) => { if (typeof v === 'string' && v) leaves.push(v); };
  push(m.supplierName);
  push(m.title);
  push(m.client);
  push(m.site);
  push(m.size);
  (Array.isArray(m.prelimReasons) ? m.prelimReasons : []).forEach((x, i) => push(x));
  push(m.summary);
  push(m.vatNote);
  (Array.isArray(m.subsidyLines) ? m.subsidyLines : []).forEach((x) => push(x));
  push(m.periodText);
  push(m.paymentText);
  push(m.validUntil);
  (Array.isArray(m.lines) ? m.lines : []).forEach((l, i) => {
    push(l?.name);
    push(l?.detail);
  });
  (Array.isArray(m.excluded) ? m.excluded : []).forEach((x, i) => push(x));
  (Array.isArray(m.clauses) ? m.clauses : []).forEach((x, i) => push(x));
  push(m.supplierPhone);
  const known = new Set(['supplierName', 'title', 'client', 'site', 'size', 'prelimReasons',
    'summary', 'vatNote', 'subsidyLines', 'periodText', 'paymentText', 'validUntil',
    'lines', 'excluded', 'clauses', 'supplierPhone']);
  const seen = new Set();
  const walk = (v) => {
    if (typeof v === 'string') { if (v) leaves.push(v); return; }
    if (!v || typeof v !== 'object' || seen.has(v)) return;
    seen.add(v);
    if (Array.isArray(v)) v.forEach(walk);
    else Object.entries(v).forEach(([k, x]) => { if (!known.has(k)) walk(x); });
  };
  walk(m);
  let json = '';
  try { json = JSON.stringify(m); } catch { json = ''; }
  const text = leaves.join('') + json;
  const hits = SHOW_MODE_FORBIDDEN.filter((w) => (LEAK_EXCEPTIONS[w] ? LEAK_EXCEPTIONS[w].test(text) : text.includes(w)));
  clientDocForbidden(leaves.join(' ')).forEach((label) => { if (!hits.includes(label)) hits.push(label); });
  return hits;
}
