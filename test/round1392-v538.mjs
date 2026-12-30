// 전수 87차 저장·병합 축 회귀 (항공·공항 은유 어휘군, 기존 src/ 전체 grep 0건 확인:
// 활주로·탑승구·수하물·기내식·조종석·승무원·면세점·항공권·보안검색·관제탑·격납고·사무장·계기판·편명·결항·
// runway·boardinggate·baggage·inflightmeal·cockpit·crewmember·boardingpass·airfare·layover·controltower·hangar·purser·stewardess·flightcode·diversion;
// 공항·게이트·좌석·여권·기장·안전벨트·비상구·엔진·드론·터미널·마일리지·캐리어·
// airport·gate·ticket·mileage·engine·drone·carrier·economy·airline·takeoff·checkin·customs·plane·wing·rudder·apron은
// src 기존 사용이라 제외·대체):
// 비밀 키 새 접미사(loginRunway·seedBoardinggate·magicBaggage·authInflightmeal·
// 접속활주로·인증탑승구·공유수하물·매직기내식),
// 메모 표지(접속 활주로·매직 기내식·인증 탑승구·login runway·magic baggage),
// 금액 칸·객체·문자열(receivedBoardingpass·grossAirfare·입금면세점·
// 입금항공권·{inflightmeal:100}·100만원 면세점·면세점 100만원·항공권 100만원),
// 날짜·메모·id 칸(paymentControltower·입금관제탑·입금격납고·paymentPurser·입금사무장·
// 입금계기판·paymentFlightcode·입금편명),
// 목록 별칭(fundsRunway·cashBoardinggate·입금기내식·자금활주로·runwayItems·활주로항목·활주로기록),
// 현장 id 칸(현장편명·siteFlightcode),
// 삭제 표시(결항시점·결항일시·isDiversion·status 결항),
// 삭제 현장 칸(결항된현장핸들·diversionFlightcode·결항현장편명),
// 삭제 래퍼(voidRunway·deletedInflightmeal·삭제활주로·결항된탑승구),
// 래퍼(runway·boardinggate·baggage·inflightmeal·cockpit·crewmember·활주로·탑승구·수하물·기내식·조종석·승무원),
// 업체 칸·래퍼(거래처면세점·상호항공권·supplierBoardingpass·supplierRunway·업체활주로),
// 기록 컨테이너({runway:{p1:입금}}·여덟 겹 배열·여덟 겹 runway 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무활주로·활주로전·탑승구없음), 사진 주소 칸(imageFlightcode·사진편명·사진활주로),
// 저장본 래퍼(voidRunway·삭제활주로),
// 정상 보존(이름 칸·서술 메모·기존 계좌) 오탐 확인.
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
let n=0; const fails=[];
const chk=(label,cond,extra='')=>{ n+=1; if(!cond) fails.push(label+' '+extra); };

for(const k of ['loginRunway','seedRunway','authRunway','magicRunway','loginBoardinggate','seedBoardinggate','authBaggage','loginInflightmeal','seedBoardingpass','magicBoardingpass','loginAirfare','authAirfare','credentialRunway','sessionBoardinggate',
 '접속활주로','로그인활주로','공유활주로','인증활주로','시드활주로','매직활주로','접속탑승구','인증탑승구','공유탑승구','접속수하물','인증수하물','접속기내식','공유기내식','인증기내식','접속면세점','매직면세점','공유항공권']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginRunwayName','authBoardinggateName','접속활주로이름','인증탑승구이름','runwayName','활주로이름','photoRunwayName','사진활주로이름','loginAirfareName','공유항공권이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 활주로 '+V,'인증 탑승구 '+V,'공유 수하물 '+V,'매직 기내식 '+V,'접속 면세점 '+V,'login runway '+V,'seed boardinggate '+V,'auth baggage '+V,'magic inflightmeal '+V,'login boardingpass '+V,'credential runway '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 활주로 위치','매직 기내식 안내','login runway name','login boardinggate guide','인증 탑승구 안내','활주로 비치 일정 잡음','입금 편명 안내','면세점 안내 문구','탑승구 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedBoardingpass','paidBoardingpass','depositBoardingpass','settlementBoardingpass','cashBoardingpass','grossBoardingpass','receivedAirfare','paidAirfare','depositAirfare','settlementAirfare','receivedLayover','paidLayover',
 '입금면세점','수금면세점','받은면세점','결제면세점','정산면세점','현금면세점','입금항공권','수금항공권','결제보안검색','정산보안검색','입금보안검색','거래보안검색']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedBoardingpass:100},{입금면세점:100},{입금항공권:100},{inflightmeal:100},{cockpit:100},{crewmember:100},{면세점:100},{항공권:100},{보안검색:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 면세점','면세점 100만원','면세점: 100만원','100만원 항공권','항공권 100만원','보안검색 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidControltower','depositControltower','receivedControltower','paymentControltower','입금관제탑','수금관제탑','거래관제탑','결제관제탑',
 'paymentHangar','depositHangar','입금격납고','거래격납고']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['controltower',{controltower:OLD}],['관제탑',{관제탑:OLD}],['hangar',{hangar:OLD}],['격납고',{격납고:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentPurser','depositPurser','transferPurser','receiptPurser','입금사무장','결제사무장','거래사무장','수금사무장',
 'paymentPurserNote','depositPurserNote','입금계기판','거래계기판','paymentStewardess','수금계기판']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentFlightcode','depositFlightcode','receiptFlightcode','transactionFlightcode','입금편명','거래편명','전표편명','수금편명']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['baggage',{baggage:'p1'}],['편명',{편명:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsRunway','cashBoardinggate','moneyBaggage','fundsInflightmeal',
 '자금활주로','돈탑승구','현금수하물','입금기내식','수금면세점','거래항공권']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['runwayItems','runwayRows','boardinggateItems','활주로항목','활주로기록','면세점항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장편명','공사편명','작업편명','siteFlightcode','projectFlightcode','jobFlightcode','caseFlightcode']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{diversionMoment:NEW},{결항시점:NEW},{결항일시:NEW},
 {isDiversion:true},{diversion:true},
 {결항:true},{status:'결항'},{status:'결항완료'},{status:'diversion'},
 {결항플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['diversionSiteHandle','diversionCaseFlightcode',
 '결항된현장핸들','결항되어진현장핸들','결항된현장별칭',
 'diversionFlightcode','결항현장편명','결항된현장편명']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidRunway:['c9']},{cancelRunway:['c9']},{trashBoardinggate:['c9']},{removalBaggage:['c9']},{deletedInflightmeal:['c9']},
 {삭제활주로:['c9']},{결항된활주로:['c9']},{삭제탑승구:['c9']},{결항된탑승구:['c9']},{취소수하물:['c9']},{무효기내식:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['runway','boardinggate','baggage','inflightmeal','cockpit','crewmember','활주로','탑승구','수하물','기내식','조종석','승무원']){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const r=parseBackupText(JSON.stringify({cases:[{[w]:inner}]}));
  chk('caseWrapBackup '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const s=sanitizeStoredCase({[w]:inner});
  chk('caseWrapSan '+w, s.id==='c1'&&paidOf(s)===100);
  const r2=parseBackupText(JSON.stringify({[w]:[inner]}));
  chk('backupWrapArr '+w, !!(r2&&r2.rawCases.length===1&&paidOf(sanitizeStoredCase(r2.rawCases[0]))===100));
  const r3=parseBackupText(JSON.stringify({cases:{[w]:[caseObj]}}));
  chk('backupCasesWrap '+w, !!(r3&&r3.rawCases.length===1&&r3.rawCases[0].id==='c1'));
}
for(const pub of [
 {거래처면세점:'새업체',대표면세점:'홍길동',연락면세점:'010-9999-8888',주소면세점:'안동시 새길 1'},
 {업체면세점:'새업체',대표면세점명:'홍길동',업체연락면세점:'010-9999-8888',업체사업장면세점:'안동시 새길 1'},
 {상호항공권:'새업체',대표자항공권:'홍길동',전화항공권:'010-9999-8888',소재항공권:'안동시 새길 1'},
 {supplierBoardingpass:'새업체',ownerBoardingpass:'홍길동',phoneBoardingpass:'010-9999-8888',addressBoardingpass:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierRunway',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체활주로',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사탑승구',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierBoardinggate',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체수하물',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처기내식',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={runway:x};return x};
for(const [label,log] of [
 ['runwayMap',{runway:{p1:base}}],['boardinggateArr',{boardinggate:[base]}],['활주로Map',{활주로:{p1:base}}],['탑승구Arr',{탑승구:[base]}],
 ['rowRunway',[{runway:base,meta:{x:1}}]],['rowBoardinggate',[{boardinggate:base,meta:{x:1}}]],['row활주로',[{활주로:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleRunwayWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['runwayJson',JSON.stringify({runway:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무활주로','활주로전','탑승구없음','무활주로상태','활주로전입니다','무활주로 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 면세점','면세점 0만원','무활주로','활주로전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageFlightcode','photoFlightcode','fileFlightcode','attachmentFlightcode','사진편명','이미지편명','첨부편명','사진활주로','첨부활주로']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['runway','boardinggate','baggage','활주로','탑승구','수하물','기내식','면세점']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidRunway','trashBoardinggate','deletedInflightmeal','삭제활주로','삭제탑승구','취소수하물']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'활주로 답사 현장',notes:'면세점 안내와 활주로 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('활주로 답사 현장')&&js.includes('면세점 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1392 저장·병합 축 ${n}개 통과`);
