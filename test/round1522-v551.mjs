// 전수 100차 저장·병합 축 회귀 (캠핑·야영 은유 어휘군, 기존 src/ 전체 grep 0건 확인:
// 캠프파이어·모닥불·침낭·코펠·화롯대·장작·캠퍼·타프·야영객·아이스박스·버너·쿨러·수통·
// 숯불·불멍·불씨·철수된·해산된·campfire·hammock·lantern·campsite·bonfire·sleepingbag·
// camper·firewood·kindling·campout·decamped·doused
// (텐트·해먹·랜턴·배낭·캠핑장·tent·backpack·tarp 등 src 기존 사용어/부분문자열은 제외)):
// 비밀 키·메모 표지·금액/날짜/메모/id 칸·목록 별칭·현장 id·삭제 표시·래퍼·업체 칸·
// 기록 컨테이너·자리표시자·사진 주소 칸·저장본 래퍼 프로브와
// 정상 보존(이름 칸·서술 메모·업체 계좌 보존+백업 제외) 오탐 확인.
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

for(const k of ['loginCampfire','seedCampfire','authCampfire','magicCampfire','loginHammock','seedHammock','authLantern','loginCampsite','seedBonfire','magicBonfire','loginSleepingbag','authSleepingbag','credentialCampfire','sessionHammock','loginFirewood','authKindling',
 '접속캠프파이어','로그인캠프파이어','공유캠프파이어','인증캠프파이어','시드캠프파이어','매직캠프파이어','접속모닥불','인증모닥불','공유모닥불','접속침낭','인증침낭','접속코펠','공유코펠','인증코펠','접속타프','매직타프','공유야영객','접속아이스박스','인증숯불']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginCampfireName','authHammockName','접속캠프파이어이름','인증모닥불이름','campfireName','캠프파이어이름','photoCampfireName','사진캠프파이어이름','loginSleepingbagName','공유야영객이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 캠프파이어 '+V,'인증 모닥불 '+V,'공유 침낭 '+V,'매직 코펠 '+V,'접속 타프 '+V,'login campfire '+V,'seed hammock '+V,'auth lantern '+V,'magic campsite '+V,'login bonfire '+V,'credential campfire '+V,'login firewood '+V,'접속 아이스박스 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 캠프파이어 위치','매직 코펠 안내','login campfire name','login hammock guide','인증 모닥불 안내','캠프파이어 비치 일정 잡음','입금 불씨 안내','야영객 안내 문구','모닥불 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedCampfire','paidCampfire','depositCampfire','settlementCampfire','cashCampfire','grossCampfire','receivedHammock','paidHammock','grossHammock','settlementHammock','receivedLantern','paidLantern',
 '입금야영객','수금야영객','받은야영객','결제야영객','정산야영객','현금야영객','입금아이스박스','수금아이스박스','결제버너','정산버너','입금버너','거래버너']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedCampfire:100},{입금야영객:100},{입금아이스박스:100},{campsite:100},{bonfire:100},{sleepingbag:100},{야영객:100},{아이스박스:100},{버너:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 야영객','야영객 100만원','야영객: 100만원','100만원 아이스박스','아이스박스 100만원','버너 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidCampsite','depositCampsite','receivedCampsite','paymentCampsite','입금쿨러','수금쿨러','거래쿨러','결제쿨러',
 'paymentBonfire','depositBonfire','입금수통','거래수통']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['campsite',{campsite:OLD}],['쿨러',{쿨러:OLD}],['bonfire',{bonfire:OLD}],['수통',{수통:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentSleepingbag','depositSleepingbag','transferSleepingbag','receiptSleepingbag','입금숯불','결제숯불','거래숯불','수금숯불',
 'paymentSleepingbagNote','depositSleepingbagNote','입금불멍','거래불멍','paymentCampout','수금불멍']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentHammock','depositHammock','receiptHammock','transactionHammock','입금불씨','거래불씨','전표불씨','수금불씨']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['hammock',{hammock:'p1'}],['불씨',{불씨:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsCampfire','cashHammock','moneyLantern','fundsCampsite',
 '자금캠프파이어','돈모닥불','현금침낭','입금코펠','수금야영객','거래아이스박스']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['campfireItems','campfireRows','hammockItems','캠프파이어항목','캠프파이어기록','야영객항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장불씨','공사불씨','작업불씨','siteHammock','projectHammock','jobHammock','caseHammock']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{decampedMoment:NEW},{철수된시점:NEW},{철수된일시:NEW},
 {isDecamped:true},{decamped:true},{isDoused:true},
 {철수된:true},{status:'철수된'},{status:'철수된완료'},{status:'decamped'},{status:'doused'},
 {철수된플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['decampedSiteHandle','decampedCaseHammock',
 '철수된된현장핸들','철수된되어진현장핸들','철수된현장별칭',
 'decampedHammock','철수된현장불씨','철수된된현장불씨','해산된현장불씨']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidCampfire:['c9']},{cancelCampfire:['c9']},{trashHammock:['c9']},{removalLantern:['c9']},{deletedCampsite:['c9']},
 {삭제캠프파이어:['c9']},{철수된된캠프파이어:['c9']},{삭제모닥불:['c9']},{철수된된모닥불:['c9']},{취소침낭:['c9']},{무효코펠:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['campfire','hammock','lantern','campsite','bonfire','sleepingbag','camper','firewood','캠프파이어','모닥불','침낭','코펠','화롯대','장작','캠퍼','타프']){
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
 {거래처야영객:'새업체',대표야영객:'홍길동',연락야영객:'010-9999-8888',주소야영객:'안동시 새길 1'},
 {업체야영객:'새업체',대표야영객명:'홍길동',업체연락야영객:'010-9999-8888',업체사업장야영객:'안동시 새길 1'},
 {상호아이스박스:'새업체',대표자아이스박스:'홍길동',전화아이스박스:'010-9999-8888',소재아이스박스:'안동시 새길 1'},
 {supplierCampfire:'새업체',ownerCampfire:'홍길동',phoneCampfire:'010-9999-8888',addressCampfire:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierHammock',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체캠프파이어',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사모닥불',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierLantern',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체침낭',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처코펠',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={campfire:x};return x};
for(const [label,log] of [
 ['campfireMap',{campfire:{p1:base}}],['hammockArr',{hammock:[base]}],['캠프파이어Map',{캠프파이어:{p1:base}}],['모닥불Arr',{모닥불:[base]}],
 ['rowCampfire',[{campfire:base,meta:{x:1}}]],['rowHammock',[{hammock:base,meta:{x:1}}]],['row캠프파이어',[{캠프파이어:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleCampfireWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['campfireJson',JSON.stringify({campfire:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무모닥불','모닥불전','침낭없음','무모닥불상태','모닥불전입니다','무모닥불 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 야영객','야영객 0만원','무모닥불','모닥불전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageHammock','photoHammock','fileHammock','attachmentHammock','사진불씨','이미지불씨','첨부불씨','사진캠프파이어','첨부캠프파이어']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['campfire','hammock','lantern','캠프파이어','모닥불','침낭','코펠','야영객']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidCampfire','trashHammock','deletedCampsite','삭제캠프파이어','삭제모닥불','취소침낭']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'캠프파이어 답사 현장',notes:'야영객 안내와 캠프파이어 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('캠프파이어 답사 현장')&&js.includes('야영객 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1522 저장·병합 축 ${n}개 통과`);
