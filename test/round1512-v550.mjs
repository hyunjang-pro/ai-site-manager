// 전수 99차 저장·병합 축 회귀 (구기종목 은유 어휘군, 기존 src/ 전체 grep 0건 확인:
// 야구·농구·배구·배드민턴·골키퍼·투수·타자·포수·유격수·외야수·내야수·공격수·수비수·
// 프리킥·코너킥·페널티킥·퇴장된·몰수된·dugout·referee·bullpen·fairway·putter·
// shuttlecock·striker·goalkeeper·touchdown·homerun·ejected·benched
// (골프·볼링·당구·축구·테니스·세이브·서브·랠리·pitcher 등 src 기존 사용어/부분문자열은 제외)):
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

for(const k of ['loginDugout','seedDugout','authDugout','magicDugout','loginReferee','seedReferee','authBullpen','loginFairway','seedPutter','magicPutter','loginShuttlecock','authShuttlecock','credentialDugout','sessionReferee','loginGoalkeeper','authTouchdown',
 '접속야구','로그인야구','공유야구','인증야구','시드야구','매직야구','접속농구','인증농구','공유농구','접속배구','인증배구','접속배드민턴','공유배드민턴','인증배드민턴','접속포수','매직포수','공유유격수','접속외야수','인증프리킥']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginDugoutName','authRefereeName','접속야구이름','인증농구이름','dugoutName','야구이름','photoDugoutName','사진야구이름','loginShuttlecockName','공유유격수이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 야구 '+V,'인증 농구 '+V,'공유 배구 '+V,'매직 배드민턴 '+V,'접속 포수 '+V,'login dugout '+V,'seed referee '+V,'auth bullpen '+V,'magic fairway '+V,'login putter '+V,'credential dugout '+V,'login goalkeeper '+V,'접속 외야수 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 야구 위치','매직 배드민턴 안내','login dugout name','login referee guide','인증 농구 안내','야구 비치 일정 잡음','입금 페널티킥 안내','유격수 안내 문구','농구 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedDugout','paidDugout','depositDugout','settlementDugout','cashDugout','grossDugout','receivedReferee','paidReferee','grossReferee','settlementReferee','receivedBullpen','paidBullpen',
 '입금유격수','수금유격수','받은유격수','결제유격수','정산유격수','현금유격수','입금외야수','수금외야수','결제내야수','정산내야수','입금내야수','거래내야수']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedDugout:100},{입금유격수:100},{입금외야수:100},{fairway:100},{putter:100},{shuttlecock:100},{유격수:100},{외야수:100},{내야수:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 유격수','유격수 100만원','유격수: 100만원','100만원 외야수','외야수 100만원','내야수 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidFairway','depositFairway','receivedFairway','paymentFairway','입금공격수','수금공격수','거래공격수','결제공격수',
 'paymentPutter','depositPutter','입금수비수','거래수비수']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['fairway',{fairway:OLD}],['공격수',{공격수:OLD}],['putter',{putter:OLD}],['수비수',{수비수:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentShuttlecock','depositShuttlecock','transferShuttlecock','receiptShuttlecock','입금프리킥','결제프리킥','거래프리킥','수금프리킥',
 'paymentShuttlecockNote','depositShuttlecockNote','입금코너킥','거래코너킥','paymentHomerun','수금코너킥']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentReferee','depositReferee','receiptReferee','transactionReferee','입금페널티킥','거래페널티킥','전표페널티킥','수금페널티킥']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['referee',{referee:'p1'}],['페널티킥',{페널티킥:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsDugout','cashReferee','moneyBullpen','fundsFairway',
 '자금야구','돈농구','현금배구','입금배드민턴','수금유격수','거래외야수']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['dugoutItems','dugoutRows','refereeItems','야구항목','야구기록','유격수항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장페널티킥','공사페널티킥','작업페널티킥','siteReferee','projectReferee','jobReferee','caseReferee']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{ejectedMoment:NEW},{퇴장된시점:NEW},{퇴장된일시:NEW},
 {isEjected:true},{ejected:true},{isBenched:true},
 {퇴장된:true},{status:'퇴장된'},{status:'퇴장된완료'},{status:'ejected'},{status:'benched'},
 {퇴장된플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['ejectedSiteHandle','ejectedCaseReferee',
 '퇴장된된현장핸들','퇴장된되어진현장핸들','퇴장된현장별칭',
 'ejectedReferee','퇴장된현장페널티킥','퇴장된된현장페널티킥','몰수된현장페널티킥']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidDugout:['c9']},{cancelDugout:['c9']},{trashReferee:['c9']},{removalBullpen:['c9']},{deletedFairway:['c9']},
 {삭제야구:['c9']},{퇴장된된야구:['c9']},{삭제농구:['c9']},{퇴장된된농구:['c9']},{취소배구:['c9']},{무효배드민턴:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['dugout','referee','bullpen','fairway','putter','shuttlecock','striker','goalkeeper','야구','농구','배구','배드민턴','골키퍼','투수','타자','포수']){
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
 {거래처유격수:'새업체',대표유격수:'홍길동',연락유격수:'010-9999-8888',주소유격수:'안동시 새길 1'},
 {업체유격수:'새업체',대표유격수명:'홍길동',업체연락유격수:'010-9999-8888',업체사업장유격수:'안동시 새길 1'},
 {상호외야수:'새업체',대표자외야수:'홍길동',전화외야수:'010-9999-8888',소재외야수:'안동시 새길 1'},
 {supplierDugout:'새업체',ownerDugout:'홍길동',phoneDugout:'010-9999-8888',addressDugout:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierReferee',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체야구',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사농구',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierBullpen',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체배구',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처배드민턴',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={dugout:x};return x};
for(const [label,log] of [
 ['dugoutMap',{dugout:{p1:base}}],['refereeArr',{referee:[base]}],['야구Map',{야구:{p1:base}}],['농구Arr',{농구:[base]}],
 ['rowDugout',[{dugout:base,meta:{x:1}}]],['rowReferee',[{referee:base,meta:{x:1}}]],['row야구',[{야구:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleDugoutWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['dugoutJson',JSON.stringify({dugout:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무농구','농구전','배구없음','무농구상태','농구전입니다','무농구 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 유격수','유격수 0만원','무농구','농구전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageReferee','photoReferee','fileReferee','attachmentReferee','사진페널티킥','이미지페널티킥','첨부페널티킥','사진야구','첨부야구']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['dugout','referee','bullpen','야구','농구','배구','배드민턴','유격수']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidDugout','trashReferee','deletedFairway','삭제야구','삭제농구','취소배구']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'야구 답사 현장',notes:'유격수 안내와 야구 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('야구 답사 현장')&&js.includes('유격수 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1512 저장·병합 축 ${n}개 통과`);
