// 전수 49차 저장·병합 축 회귀: 비밀 키 새 접미사(loginSack·seedFolder·
// magicTicket·authSeal·접속자루·매직티켓·인증도장·공유폴더·접속문서),
// 메모 표지(접속 자루·매직 티켓·공유 폴더·login sack·magic ticket),
// 금액 칸·객체·문자열(receivedFigure·grossPaid·입금합산·입금누계·
// {figure:100}·100만원정·금 100만원·KRW 표기), 날짜·메모·id 칸
// (paymentDayText·paidInstant·paymentUnix·입금순간·입금꼬리표·
// paymentLabel·paymentTicket·paymentReference·입금티켓·입금식별번호),
// 목록 별칭(cashMovements·fundsLog·자금이동·현금변동), 현장 id 칸
// (현장티켓·siteReference·현장핸들), 삭제 표시(deletionMarker·
// 삭제표식·deleted:'[삭제]'·status 지워짐·deletionMoment·삭제순간),
// 삭제 현장 칸(removedSiteId·deletionReference·삭제케이스키), 삭제 래퍼
// (deletedBin·휴지통목록·삭제바구니), 래퍼(folder·envelope·자루·봉투),
// 업체 칸·래퍼(거래처상호·partnerName·상호표기·supplierFolder·업체폴더),
// 기록 컨테이너({folder:{p1:입금}}·삼중 JSON·BOM), 빈값 경계
// ((없음)·미입력입니다·해당 없음·제목없음·무제·0만원), 사진 주소 칸
// (imageHref·imageSrc·imagePath·사진경로·사진주소), 저장본 래퍼
// (trashBin·recycleBin·삭제통), 정상 보존(이름 칸·서술 메모·기존 계좌) 확인.
import { buildBackup, backupHasSecrets, redactSecretsInText, parseBackupText, sanitizeDeletedCases, mergeDeletedCases, supplierFromBackup } from '../src/lib/backup.js';
import { applyMerge } from '../src/lib/merge.js';
import { sanitizeStoredCase, loadState } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';
const M=(cur,inc,c={},o={})=>applyMerge([cur],[inc],c,o)[0];
const OLD='2026-12-01',NEW='2026-12-10';
const base={id:'p1',amount:100,date:OLD,memo:'계약금'};
const nb={amount:100,date:OLD,memo:'계약금'};
const V=['ZZ','VALUE','12345'].join('');
import assert from 'node:assert';
let n=0; const chk=(label,cond,extra='')=>{ assert.ok(cond,label+' '+extra); n+=1; };

for(const k of [
 'loginSack','seedSack','authSack','credentialSack','sessionSack','loginSatchel','seedSatchel','authSatchel',
 'loginTrunk','seedTrunk','authTrunk','credentialChest','loginChest','sessionChest','loginCrate','seedCrate','authCrate',
 'loginWrapper','seedWrapper','authWrapper','credentialWrapper','loginShell','seedShell','credentialShell',
 'loginFolder','seedFolder','authFolder','credentialFolder','loginDocument','seedDocument','credentialDocument','authDocument',
 'loginTicket','sessionTicket','authTicket','credentialTicket','recoveryTicket','shareTicket','inviteTicket','magicTicket','passwordlessTicket','attestationTicket','fidoTicket','seedTicket','walletTicket','cardTicket',
 'loginVoucher','seedVoucher','authVoucher','credentialVoucher','recoveryVoucher','magicVoucher',
 'loginSeal','seedSeal','authSeal','credentialSeal','sessionSeal','loginStamp','credentialStamp','authStamp',
 'loginBadge','sessionBadge','authBadge','credentialBadge','magicBadge',
 'loginBytes','credentialBytes','seedBytes','loginChunk','seedChunk','authChunk','loginSegment','seedSegment',
 '접속자루','로그인자루','공유자루','복구자루','인증자루','세션자루','토큰자루','시드자루',
 '접속가방','로그인가방','공유가방','복구가방','인증가방','세션가방',
 '접속서랍','로그인서랍','인증서랍','세션서랍','토큰서랍','공유서랍',
 '접속티켓','로그인티켓','공유티켓','복구티켓','인증티켓','세션티켓','매직티켓','초대티켓','일회용티켓','토큰티켓',
 '접속도장','로그인도장','인증도장','공유도장','접속인장','공유인장','인증인장','세션인장',
 '접속배지','세션배지','인증배지','로그인배지','접속증서','인증증서','공유증서',
 '접속문서','로그인문서','공유문서','복구문서','인증문서','세션문서','시드문서',
 '접속파일','로그인파일','공유파일','복구파일','인증파일','세션파일',
 '접속폴더','로그인폴더','시드폴더','인증폴더','공유폴더',
 '접속포장','로그인포장','공유포장','인증포장','접속덮개','로그인덮개','인증덮개',
 '접속바우처','로그인바우처','공유바우처','복구바우처','인증바우처',
]){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginSackName','loginTicketName','authSealName','seedFolderName','magicTicketName','접속자루이름','매직티켓이름','접속문서이름','공유폴더이름','인증도장이름','loginWrapperName','credentialChestName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of [
 '접속 자루 '+V,'로그인 가방 '+V,'인증 서랍 '+V,'매직 티켓 '+V,'접속 도장 '+V,'공유 인장 '+V,'로그인 티켓 '+V,'공유 폴더 '+V,'접속 문서 '+V,'인증 배지 '+V,'복구 바우처 '+V,'접속 포장 '+V,
 'login sack '+V,'seed satchel '+V,'auth trunk '+V,'credential chest '+V,'session crate '+V,'login ticket '+V,'magic ticket '+V,'auth seal '+V,'login wrapper '+V,'seed folder '+V,'credential document '+V,'login voucher '+V,'attestation ticket '+V,
]){
  const r=redactSecretsInText(t);
  chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 자루 위치','매직 티켓 안내','공유 폴더 이름','login ticket name','login sack guide','인증 도장 안내']){
  chk('memoNormal '+t+' -> '+redactSecretsInText(t), redactSecretsInText(t)===t);
}
// amount fields
for(const f of ['receivedFigure','paidFigure','depositFigure','remittedFigure','settlementFigure','collectionFigure','cashFigure','moneyFigure',
 'receivedNumeral','paidNumeral','depositNumeral','receivedQty','paidQty','depositQty','cashQty','moneyQty',
 'grossReceived','netReceived','grossPaid','netPaid','grossDeposit','netDeposit','grossSettlement','netSettlement','grossCollection','netCollection',
 '입금수치','수금수치','받은수치','결제수치','정산수치','송금수치','현금수치','금액수치',
 '입금합산','수금합산','받은합산','결제합산','정산합산','송금합산','이체합산','거래합산',
 '입금누계','수금누계','받은누계','결제누계','정산누계','송금누계','거래누계',
 '입금누적','수금누적','받은누적','결제누적','정산누적','입금총량','수금총량','현금총량','입금수량','수금수량']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))));
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedFigure:100},{입금수치:100},{입금합산:100},{grossReceived:100},{figure:100},{numeral:100},{수치:100},{합산:100},{data:100},{qty:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))));
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const [label,amt] of [['nestedArray',[[100]]],['valueArray',{value:[100]}],['arrayObjAmt',[{amount:100}]]]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtContainerSan '+label, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))));
}
for(const amt of ['100만원(현금)','[100만원]','100만원!','100만원~','₩100만','100만 원','100만원정','100만원 정','금 100만원','금액: 100만원','100만원 수령','수령 100만원','+100만원','KRW 1,000,000','1,000,000 KRW','100만KRW','100만원 받았다','100만원+']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))));
}
// date
for(const f of ['paymentDayText','depositDayText','receivedDateText','paymentDateValue','depositDateValue','receivedDateValue','paymentDateText',
 '입금연월일값','수금연월일값','거래연월일값','입금일자텍스트','거래일자텍스트',
 'paidInstant','depositInstant','receivedInstant','paymentInstant','settledInstant','collectionInstant',
 '입금순간','수금순간','거래순간','결제순간','정산순간','수령순간',
 'paymentUnix','depositUnix','receivedUnix','paymentUnixTime','depositUnixTime','입금유닉스','거래유닉스','결제유닉스',
 'paymentMillis','depositMillis','receivedMillis','입금밀리초','거래밀리초',
 'paidCalendarDay','depositCalendarDate','paymentCalendarDate','입금달력일','거래달력일']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))));
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['dayText',{dayText:OLD}],['dateText',{dateText:OLD}],['timestamp',{timestamp:OLD}],['epoch',{epoch:OLD}],['instant',{instant:OLD}],['moment',{moment:OLD}],['ymd',{ymd:OLD}],['연월일',{연월일:OLD}],['순간',{순간:OLD}],['nestedArray',[[OLD]]],['valueArray',{value:[OLD]}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))));
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD, JSON.stringify(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog));
}
// memo fields
for(const f of ['입금꼬리표','결제꼬리표','거래꼬리표','메모꼬리표','수금꼬리표','정산꼬리표',
 '입금라벨','결제라벨','거래라벨','수금라벨','paymentLabel','depositLabel','transferLabel','receiptLabel',
 'paymentSubtitle','depositSubtitle','입금부제','거래부제','결제부제',
 'paymentFootnote','depositFootnote','입금각주','거래각주','결제각주',
 '입금덧글','결제덧글','메모덧글','거래덧글','paymentPostscript','입금추신','거래추신',
 'paymentMemoLine','depositMemoLine','paymentNoteLine','입금메모줄','거래메모줄','입금비고줄','결제메모줄']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))));
}
// id fields
for(const f of ['paymentTicket','depositTicket','receiptTicket','transactionTicket','transferTicket','ledgerTicket',
 '입금티켓','거래티켓','전표티켓','수금티켓','결제티켓',
 'paymentVoucher','depositVoucher','receiptVoucher','입금바우처','거래바우처','전표바우처',
 'paymentHandle','depositHandle','receiptHandle','입금핸들','거래핸들',
 'paymentReference','depositReference','transactionReference','receiptReference','입금참조','거래참조','전표참조','수금참조',
 'paymentIdentifier','depositIdentifier','transactionIdentifier','입금식별번호','거래식별번호','전표식별번호','수금식별번호',
 'paymentUuid','depositUuid','paymentGuid','depositGuid','paymentUid','depositUid','입금유아이디','거래유아이디']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100, String(paidOf(M(cur,inc))));
}
for(const [label,idv] of [['reference',{reference:'p1'}],['handle',{handle:'p1'}],['identifier',{identifier:'p1'}],['nestedArray',[['p1']]],['valueArray',{value:['p1']}],['ticket',{ticket:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100, String(paidOf(M(cur,inc))));
}
// list aliases
for(const f of ['cashMovements','moneyMovements','fundsLog','fundsHistory','moneyFlow','fundsFlow','cashMovementLog','fundMovements',
 '자금이동','돈이동','현금이동','입금이동','수금이동','자금변동','현금변동','입금변동','수금변동','거래이동','입출금이동','입출금변동']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))));
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100, String(paidOf(sanitizeStoredCase(inc))));
}
for(const f of ['addonLines','extraWorkLines','additionalLines','부가줄','별도줄','추가줄','부대줄','추가작업줄','별도작업내역','부대작업내역']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1, JSON.stringify(M({id:'c1',title:'A',extraLines:[]},inc).extraLines));
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
// case id
for(const f of ['현장티켓','공사티켓','작업티켓','siteTicket','projectTicket','jobTicket','caseTicket',
 '현장참조','공사참조','siteReference','projectReference','caseReference',
 '현장식별번호','공사식별번호','작업식별번호','siteIdentifier','projectIdentifier',
 '현장핸들','공사핸들','siteHandle','projectHandle','caseHandle']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100, 'len='+out.length+' paid='+(out[0]?paidOf(out[0]):'-'));
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1', sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id);
}
// deletion flags
for(const flag of [{deletionMarker:true},{removalMarker:true},{deletedMarker:true},{tombstoneMarker:true},{voidMarker:true},
 {삭제표식:true},{취소표식:true},{무효표식:true},{폐기표식:true},{제거표식:true},
 {deletionIndicator:true},{removalIndicator:true},{삭제지표:true},{취소지표:true},{삭제흔적:true},{지운흔적:true},
 {deleted:'삭제됨.'},{deleted:'[삭제]'},{deleted:'(삭제)'},{deleted:'yes.'},{deleted:'TRUE.'},{isRemoved:'삭제'},{removed:'TRUE'},{removed:'삭제'},
 {status:'deleted.'},{status:'[deleted]'},{status:'삭제됨'},{status:'지워짐'},{status:'없어짐'},{status:'사라짐'},
 {deletionMoment:NEW},{removalMoment:NEW},{deletedInstant:NEW},{deletionInstant:NEW},{삭제순간:NEW},{지운순간:NEW},{취소순간:NEW},{무효순간:NEW}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0, String(paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))));
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0, String(paidOf(sanitizeStoredCase(c))));
}
// deleted case fields
for(const f of ['removedSiteId','erasedSiteId','deletedSiteId','trashSiteId','removedCaseKey','deletedCaseKey','erasedCaseKey',
 '삭제현장아이디','지워진현장아이디','삭제된현장번호','지워진현장번호','삭제현장번호','지워진케이스번호','삭제케이스키','지워진케이스키',
 'deletionReference','trashReference','removedReference']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9', JSON.stringify(sanitizeDeletedCases(del)));
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{trashBin:['c9']},{recycleBin:['c9']},{deletedBin:['c9']},{removalBin:['c9']},{deletedBucket:['c9']},{removalBucket:['c9']},
 {삭제통:['c9']},{지워진통:['c9']},{휴지통목록:['c9']},{휴지통:['c9']},{삭제바구니:['c9']},{지워진바구니:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'), JSON.stringify(sanitizeDeletedCases(raw)));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
// wrappers
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['folder','envelope','sack','satchel','자루','가방','서랍','봉투','폴더']){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const r=parseBackupText(JSON.stringify({cases:[{[w]:inner}]}));
  chk('caseWrapBackup '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100), JSON.stringify(r?.rawCases));
  const s=sanitizeStoredCase({[w]:inner});
  chk('caseWrapSan '+w, s.id==='c1'&&paidOf(s)===100, s.id+'/'+paidOf(s));
  const r2=parseBackupText(JSON.stringify({[w]:[inner]}));
  chk('backupWrapArr '+w, !!(r2&&r2.rawCases.length===1&&paidOf(sanitizeStoredCase(r2.rawCases[0]))===100), JSON.stringify(r2?.rawCases));
  const r3=parseBackupText(JSON.stringify({cases:{[w]:[caseObj]}}));
  chk('backupCasesWrap '+w, !!(r3&&r3.rawCases.length===1&&r3.rawCases[0].id==='c1'), JSON.stringify(r3?.rawCases));
}
// supplier
for(const pub of [
 {거래처상호:'새업체',거래처대표:'홍길동',거래처연락처:'010-9999-8888',거래처주소:'안동시 새길 1'},
 {거래처명:'새업체',거래처대표자:'홍길동',거래처전화:'010-9999-8888',거래처소재지:'안동시 새길 1'},
 {납품업체상호:'새업체',납품업체대표:'홍길동',납품업체연락처:'010-9999-8888',납품업체주소:'안동시 새길 1'},
 {협력업체상호:'새업체',협력업체대표:'홍길동',협력업체연락처:'010-9999-8888',협력업체주소:'안동시 새길 1'},
 {partnerName:'새업체',partnerOwner:'홍길동',partnerPhone:'010-9999-8888',partnerAddress:'안동시 새길 1'},
 {상호표기:'새업체',대표표기:'홍길동',연락처표기:'010-9999-8888',사업장표기:'안동시 새길 1'},
 {업체표기:'새업체',대표자표기:'홍길동',업체전화표기:'010-9999-8888',업체소재표기:'안동시 새길 1'},
 {supplierLabel:'새업체',ownerLabel:'홍길동',phoneLabel:'010-9999-8888',addressLabel:'안동시 새길 1'},
 {supplierTitle:'새업체',ownerTitle:'홍길동',supplierTel:'010-9999-8888',supplierLoc:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierFolder',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체폴더',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사폴더',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierEnvelope',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체봉투',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처정보',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['partnerInfo',{partnerName:'새업체',partnerOwner:'홍길동',partnerPhone:'010-9999-8888',partnerAddress:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
// record containers
for(const [label,log] of [
 ['folderMap',{folder:{p1:base}}],['envelopeArr',{envelope:[base]}],['자루Map',{자루:{p1:base}}],['봉투Arr',{봉투:[base]}],
 ['rowFolder',[{folder:base,meta:{x:1}}]],['rowEnvelope',[{envelope:base,meta:{x:1}}]],['row자루',[{자루:base,meta:{x:1}}]],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['bomJson','\ufeff'+JSON.stringify([base])],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100, String(paidOf(sanitizeStoredCase(inc))));
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))));
}
// empty placeholders
for(const ph of ['없음.','(없음)','[없음]','없음요','미입력입니다','모름요','N/A.','null.','해당 없음','비어 있음','빈 칸','제목없음','무제','메모없음','장소미정','주소미정','이름없음','연락처없음','미정입니다','없습니다','해당없습니다','— —','··']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph+' -> '+JSON.stringify({t:out.title,c:out.clientName,p:out.clientPhone,l:out.location,n:out.notes}),
    out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원','0원','₩0',[0],{value:0},'없음','0.00만원']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100, String(paidOf(M(cur,inc))));
}
// photo
for(const f of ['imageHref','photoHref','fileHref','attachmentHref','downloadHref','mediaHref','assetHref','imageSrc','photoSrc','fileSrc','mediaSrc','imagePath','photoPath','filePath','사진경로','이미지경로','첨부경로','사진주소','이미지주소','첨부주소']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2, JSON.stringify(out.photos));
}
// storage
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['folder','envelope','sack','자루','가방','서랍','봉투','폴더']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100, JSON.stringify(s.cases.map(c=>c.id)));
  }
  for(const w of ['trashBin','recycleBin','deletedBin','삭제통','휴지통','휴지통목록','deletedBucket']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'), JSON.stringify(loadState().deletedCases));
  }
}
console.log(`round1012 저장·병합 축 ${n}개 통과`);
