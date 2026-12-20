// 전수 50차 저장·병합 축 회귀: 비밀 키 새 접미사(loginBucket·seedNotebook·
// magicChip·authDongle·접속바구니·접속통·인증칩·공유주머니·접속지갑),
// 메모 표지(접속 바구니·매직 칩·공유 주머니·login bucket·magic chip),
// 금액 칸·객체·문자열(receivedTally·grossTally·입금집계·입금소계·
// {tally:100}·100만원어치·입금:100만원·[입금] 100만원·총 100만원),
// 날짜·메모·id 칸(paymentCalendar·paidOnText·입금에포크·입금달력·
// 입금캡션·입금주석·paymentGloss·paymentSlug·입금일련·paymentOrdinal),
// 목록 별칭(cashLedger·moneyTrail·자금흐름), 현장 id 칸
// (현장슬러그·siteSlug·현장일련), 삭제 표시(deletionTimestamp·삭제일시),
// 삭제 현장 칸(deletionSlug·삭제현장슬러그), 삭제 래퍼
// (deletedBasket·삭제상자·삭제함), 래퍼(bucket·basket·바구니·상자),
// 업체 칸·래퍼(거래처간판·supplierHeading·supplierBucket·업체수첩),
// 기록 컨테이너({bucket:{p1:입금}}·사중 JSON·BOM 문자열), 빈값 경계
// (미기재·기재없음·작성 안 함·내용없음·- 없음 -), 사진 주소 칸
// (imageLocation·imageRef·사진참조·사진위치값), 저장본 래퍼
// (voidBin·deletedBasket·삭제상자), 정상 보존(이름 칸·서술 메모·기존 계좌) 확인.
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

// secret keys new container/object suffixes
for(const k of [
 'loginBucket','seedBucket','authBucket','credentialBucket','sessionBucket','loginBasket','seedBasket','authBasket',
 'loginBarrel','seedBarrel','loginCask','loginHamper','loginTote','seedTote','loginBackpack','loginBriefcase','loginSuitcase',
 'loginCabinet','seedCabinet','authCabinet','loginCloset','loginDrawer','seedDrawer','loginShelf','loginBinder','seedBinder',
 'loginNotebook','seedNotebook','loginLedger','seedLedger','loginJournal','loginScroll','loginTablet','loginPlaque','loginMedallion',
 'loginChip','authChip','seedChip','credentialChip','loginDongle','authDongle','seedDongle','loginFob','authFob','seedFob',
 'loginBead','loginAmulet','loginTalisman','loginRelic','loginArtifact','magicBucket','magicBasket','magicChip','magicDongle',
 '접속바구니','로그인바구니','공유바구니','복구바구니','인증바구니','세션바구니','토큰바구니','시드바구니',
 '접속통','로그인통','공유통','복구통','인증통','세션통',
 '접속함','로그인함','공유함','복구함','인증함','세션함','시드함',
 '접속케이스','로그인케이스','공유케이스','인증케이스','시드케이스',
 '접속주머니','로그인주머니','공유주머니','인증주머니','접속봉지','로그인봉지','공유봉지',
 '접속지갑','로그인지갑','공유지갑','인증지갑','시드지갑',
 '접속수첩','로그인수첩','인증수첩','시드수첩','접속노트','로그인노트','인증노트','시드노트',
 '접속장부','로그인장부','인증장부','시드장부','접속두루마리','로그인두루마리',
 '접속칩','로그인칩','인증칩','시드칩','접속동글','로그인동글','인증동글','접속키링','로그인키링','인증키링','공유키링',
 '접속서랍장','로그인책장','인증책장','접속선반','로그인선반','접속다이어리','시드다이어리',
]){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginBucketName','authChipName','seedNotebookName','magicDongleName','접속바구니이름','접속통이름','접속지갑이름','시드수첩이름','인증칩이름','공유주머니이름','loginCabinetName','credentialBasketName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of [
 '접속 바구니 '+V,'로그인 통 '+V,'인증 함 '+V,'매직 칩 '+V,'접속 지갑 '+V,'공유 주머니 '+V,'로그인 수첩 '+V,'공유 노트 '+V,'접속 장부 '+V,'인증 동글 '+V,'복구 케이스 '+V,'접속 봉지 '+V,
 'login bucket '+V,'seed basket '+V,'auth barrel '+V,'credential tote '+V,'session backpack '+V,'login cabinet '+V,'magic chip '+V,'auth dongle '+V,'login notebook '+V,'seed ledger '+V,'credential binder '+V,'login fob '+V,'attestation chip '+V,
]){
  const r=redactSecretsInText(t);
  chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 바구니 위치','매직 칩 안내','공유 주머니 이름','login bucket name','login notebook guide','인증 동글 안내','접속 지갑 색상','seed ledger title']){
  chk('memoNormal '+t+' -> '+redactSecretsInText(t), redactSecretsInText(t)===t);
}
// amount fields
for(const f of ['receivedTally','paidTally','depositTally','remittedTally','settlementTally','collectionTally','cashTally','moneyTally',
 'receivedAggregate','paidAggregate','depositAggregate','receivedCumulative','paidCumulative','depositCumulative',
 'receivedSubtotal','paidSubtotal','depositSubtotal','grossTally','netTally',
 '입금집계','수금집계','받은집계','결제집계','정산집계','송금집계','현금집계','금액집계','거래집계',
 '입금총액','수금총액','받은총액','결제총액','정산총액','송금총액',
 '입금소계','수금소계','결제소계','정산소계','입금누적액','수금누적액','입금합계액','수금합계액']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))));
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedTally:100},{입금집계:100},{입금총액:100},{tally:100},{aggregate:100},{집계:100},{총액:100},{소계:100},{subtotal:100},{cumulative:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))));
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원어치','100만원 상당','100만원 입금됨','입금:100만원','입금 100만원','₩1,000,000원','1,000,000원 입금','100만원(입금)','[입금] 100만원','100만원 / 현금','현금 100만원','100만원·현금','100만원, 현금','총 100만원','합계 100만원','100만원 합계','100만원 총액']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))));
}
// date
for(const f of ['paidDayValue','depositDayValue','receivedDayValue','paymentDayValue','입금날짜값','수금날짜값','거래날짜값','결제날짜값',
 'paymentEpoch','depositEpoch','receivedEpoch','paidEpoch','입금에포크','거래에포크','결제에포크',
 'paymentCalendar','depositCalendar','receivedCalendar','입금달력','거래달력','결제달력',
 'paidOnText','depositOnText','paymentOnText','입금일텍스트','거래일텍스트',
 'paymentSecond','depositSecond','입금초','거래초']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))));
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['calendar',{calendar:OLD}],['날짜값',{날짜값:OLD}],['epochText',{epochText:OLD}],['dayValue',{dayValue:OLD}],['달력',{달력:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))));
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD, JSON.stringify(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog));
}
// memo fields
for(const f of ['paymentCaption','depositCaption','transferCaption','receiptCaption','입금캡션','결제캡션','거래캡션','수금캡션',
 'paymentAnnotation','depositAnnotation','입금주석','결제주석','거래주석','메모주석',
 'paymentGloss','depositGloss','입금풀이','거래풀이',
 '입금설명줄','결제설명줄','거래설명줄','메모설명줄','paymentDescriptionLine','depositDescriptionLine',
 '입금첨언','결제첨언','거래첨언','paymentAside','입금곁글','거래곁글']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))));
}
// id fields
for(const f of ['paymentSlug','depositSlug','receiptSlug','transactionSlug','입금슬러그','거래슬러그','전표슬러그',
 'paymentSerial','depositSerial','receiptSerial','입금일련','거래일련','전표일련','입금일련값','거래일련값',
 'paymentOrdinal','depositOrdinal','입금순번값','거래순번값',
 'paymentKey','depositKey','receiptKey','입금키','거래키','전표키',
 'paymentToken','depositToken','입금토큰','거래토큰']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100, String(paidOf(M(cur,inc))));
}
for(const [label,idv] of [['slug',{slug:'p1'}],['serial',{serial:'p1'}],['일련',{일련:'p1'}],['슬러그',{슬러그:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100, String(paidOf(M(cur,inc))));
}
// list aliases
for(const f of ['cashLedger','moneyLedger','fundsLedger','cashTrail','moneyTrail','fundsTrail','cashRegister','moneyRegister',
 '자금장부','돈장부','현금장부','입금장부','수금장부','거래장부','자금흐름','현금흐름','입금흐름','수금흐름','돈흐름']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))));
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100, String(paidOf(sanitizeStoredCase(inc))));
}
for(const f of ['addonRows','extraWorkRows','additionalRows','부가행','별도행','추가행','부대행','추가작업행','별도작업행']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1, JSON.stringify(M({id:'c1',title:'A',extraLines:[]},inc).extraLines));
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
// case id
for(const f of ['현장슬러그','공사슬러그','작업슬러그','siteSlug','projectSlug','jobSlug','caseSlug',
 '현장일련','공사일련','siteSerial','projectSerial','caseSerial',
 '현장키','공사키','siteKey','projectKey','caseKey']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100, 'len='+out.length+' paid='+(out[0]?paidOf(out[0]):'-'));
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1', sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id);
}
// deletion flags
for(const flag of [{deletionFlag:true},{removalFlag:true},{voidFlag:true},{erasureFlag:true},{invalidFlag:true},
 {삭제플래그:true},{취소플래그:true},{무효플래그:true},{폐기플래그:true},
 {isVoid:true},{voided:true},{invalidated:true},{cancelled:true},{canceled:true},{isCancelled:true},
 {deleted:'취소됨'},{status:'취소됨'},{status:'무효'},{status:'폐기됨'},{status:'void'},{status:'cancelled'},
 {deletionTimestamp:NEW},{removalTimestamp:NEW},{deletedTimestamp:NEW},{삭제시각:NEW},{지운시각:NEW},{취소시각:NEW},{무효시각:NEW},{삭제일시:NEW},{지운일시:NEW}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0, String(paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))));
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0, String(paidOf(sanitizeStoredCase(c))));
}
// deleted case fields
for(const f of ['voidedSiteId','cancelledSiteId','invalidSiteId','voidedCaseKey','cancelledCaseKey','trashCaseKey',
 '삭제현장키','지워진현장키','삭제된현장키','취소현장아이디','무효현장아이디',
 'deletionSlug','trashSlug','removedSlug','삭제현장슬러그','지워진현장슬러그']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9', JSON.stringify(sanitizeDeletedCases(del)));
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidBin:['c9']},{cancelBin:['c9']},{trashBucket:['c9']},{removalBasket:['c9']},{deletedBasket:['c9']},
 {삭제상자:['c9']},{지워진상자:['c9']},{삭제함:['c9']},{지워진함:['c9']},{취소통:['c9']},{무효통:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'), JSON.stringify(sanitizeDeletedCases(raw)));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
// wrappers
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['bucket','basket','tote','barrel','cabinet','drawer','binder','notebook','바구니','통','상자','케이스','주머니','지갑','수첩','노트','장부','함']){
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
 {거래처간판:'새업체',거래처성함:'홍길동',거래처연락번호:'010-9999-8888',거래처사업장:'안동시 새길 1'},
 {업체간판:'새업체',대표성함:'홍길동',업체연락번호:'010-9999-8888',업체사업장:'안동시 새길 1'},
 {상호제목:'새업체',대표제목:'홍길동',연락제목:'010-9999-8888',주소제목:'안동시 새길 1'},
 {supplierHeading:'새업체',ownerHeading:'홍길동',phoneHeading:'010-9999-8888',addressHeading:'안동시 새길 1'},
 {supplierSignboard:'새업체',ownerSignboard:'홍길동',supplierContactNo:'010-9999-8888',supplierPremises:'안동시 새길 1'},
 {업체명칭:'새업체',대표명칭:'홍길동',전화명칭:'010-9999-8888',소재명칭:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierBucket',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체바구니',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사상자',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierBasket',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체수첩',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처수첩',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
// record containers
for(const [label,log] of [
 ['bucketMap',{bucket:{p1:base}}],['basketArr',{basket:[base]}],['바구니Map',{바구니:{p1:base}}],['상자Arr',{상자:[base]}],
 ['rowBucket',[{bucket:base,meta:{x:1}}]],['rowBasket',[{basket:base,meta:{x:1}}]],['row바구니',[{바구니:base,meta:{x:1}}]],
 ['quadJson',JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify([base]))))],
 ['bomStringJson',JSON.stringify('\ufeff'+JSON.stringify([base]))],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100, String(paidOf(sanitizeStoredCase(inc))));
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))));
}
// empty placeholders
for(const ph of ['미기재','기재없음','작성없음','입력없음','빈칸입니다','- 없음 -','없음(미정)','미기재입니다','기재 없음','작성 안 함','입력 안함','내용없음','정보없음','자료없음','상세없음']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph+' -> '+JSON.stringify({t:out.title,c:out.clientName,p:out.clientPhone,l:out.location,n:out.notes}),
    out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원어치','0원 상당','₩0원','미기재','기재없음']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100, String(paidOf(M(cur,inc))));
}
// photo
for(const f of ['imageLocation','photoLocation','fileLocation','imageLink','photoLink','fileLink','attachmentLink','imageRef','photoRef','fileRef','사진링크','이미지링크','첨부링크','사진참조','이미지참조','사진위치값','이미지위치값']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2, JSON.stringify(out.photos));
}
// storage
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['bucket','basket','tote','바구니','상자','주머니','지갑','수첩','장부','함']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100, JSON.stringify(s.cases.map(c=>c.id)));
  }
  for(const w of ['voidBin','trashBucket','deletedBasket','삭제상자','삭제함','취소통']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'), JSON.stringify(loadState().deletedCases));
  }
}
console.log(`round1022 저장·병합 축 ${n}개 통과`);
