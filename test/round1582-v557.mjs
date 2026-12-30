// 전수 106차 저장·병합 축 회귀 (버섯 어휘군, 기존 src/ 전체 grep 0건 확인:
// 표고·느타리·새송이·양송이·포자·균사·균모·자실체·균근·균핵·
// 곰팡핀·눅눅한·shiitake·enoki·morel·maitake·porcini·truffle·
// portobello·chanterelle·cremini·moldy·musty
// (버섯·곰팡이 등 src 기존 사용어는 제외)):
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

for(const k of ['loginShiitake','seedShiitake','authShiitake','magicShiitake','loginEnoki','seedEnoki','authMorel','loginMaitake','seedPorcini','magicPorcini','loginTruffle','authTruffle','credentialShiitake','sessionEnoki','loginChanterelle','authCremini',
 '접속표고','로그인표고','공유표고','인증표고','시드표고','매직표고','접속느타리','인증느타리','공유느타리','접속새송이','인증새송이','접속양송이','공유양송이','인증양송이','접속자실체','매직자실체','공유균근','접속균핵','인증균모']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginShiitakeName','authEnokiName','접속표고이름','인증느타리이름','shiitakeName','표고이름','photoShiitakeName','사진표고이름','loginTruffleName','공유균근이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 표고 '+V,'인증 느타리 '+V,'공유 새송이 '+V,'매직 양송이 '+V,'접속 자실체 '+V,'login shiitake '+V,'seed enoki '+V,'auth morel '+V,'magic maitake '+V,'login porcini '+V,'credential shiitake '+V,'login chanterelle '+V,'접속 균핵 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 표고 위치','매직 양송이 안내','login shiitake name','login enoki guide','인증 느타리 안내','표고 비치 일정 잡음','입금 균핵 안내','균근 안내 문구','느타리 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedShiitake','paidShiitake','depositShiitake','settlementShiitake','cashShiitake','grossShiitake','receivedEnoki','paidEnoki','grossEnoki','settlementEnoki','receivedMorel','paidMorel',
 '입금균근','수금균근','받은균근','결제균근','정산균근','현금균근','입금균핵','수금균핵','결제포자','정산포자','입금포자','거래포자']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedShiitake:100},{입금균근:100},{입금균핵:100},{maitake:100},{porcini:100},{truffle:100},{균근:100},{균핵:100},{포자:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 균근','균근 100만원','균근: 100만원','100만원 균핵','균핵 100만원','포자 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidMaitake','depositMaitake','receivedMaitake','paymentMaitake','입금균사','수금균사','거래균사','결제균사',
 'paymentPorcini','depositPorcini','입금자실체','거래자실체']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['maitake',{maitake:OLD}],['균사',{균사:OLD}],['porcini',{porcini:OLD}],['자실체',{자실체:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentTruffle','depositTruffle','transferTruffle','receiptTruffle','입금균모','결제균모','거래균모','수금균모',
 'paymentTruffleNote','depositTruffleNote','입금균근','거래균근','paymentPortobello','수금균근']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentEnoki','depositEnoki','receiptEnoki','transactionEnoki','입금균핵','거래균핵','전표균핵','수금균핵']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['enoki',{enoki:'p1'}],['균핵',{균핵:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsShiitake','cashEnoki','moneyMorel','fundsMaitake',
 '자금표고','돈느타리','현금새송이','입금양송이','수금균근','거래균핵']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['shiitakeItems','shiitakeRows','enokiItems','표고항목','표고기록','균근항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장균핵','공사균핵','작업균핵','siteEnoki','projectEnoki','jobEnoki','caseEnoki']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{moldyMoment:NEW},{곰팡핀시점:NEW},{곰팡핀일시:NEW},
 {isMoldy:true},{moldy:true},{isMusty:true},
 {곰팡핀:true},{status:'곰팡핀'},{status:'곰팡핀완료'},{status:'moldy'},{status:'musty'},
 {곰팡핀플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['moldySiteHandle','moldyCaseEnoki',
 '곰팡핀된현장핸들','곰팡핀되어진현장핸들','곰팡핀현장별칭',
 'moldyEnoki','곰팡핀현장균핵','곰팡핀된현장균핵','눅눅한현장균핵']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidShiitake:['c9']},{cancelShiitake:['c9']},{trashEnoki:['c9']},{removalMorel:['c9']},{deletedMaitake:['c9']},
 {삭제표고:['c9']},{곰팡핀된표고:['c9']},{삭제느타리:['c9']},{곰팡핀된느타리:['c9']},{취소새송이:['c9']},{무효양송이:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['shiitake','enoki','morel','maitake','porcini','truffle','portobello','chanterelle','표고','느타리','새송이','양송이','포자','균사','균모','자실체']){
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
 {거래처균근:'새업체',대표균근:'홍길동',연락균근:'010-9999-8888',주소균근:'안동시 새길 1'},
 {업체균근:'새업체',대표균근명:'홍길동',업체연락균근:'010-9999-8888',업체사업장균근:'안동시 새길 1'},
 {상호균핵:'새업체',대표자균핵:'홍길동',전화균핵:'010-9999-8888',소재균핵:'안동시 새길 1'},
 {supplierShiitake:'새업체',ownerShiitake:'홍길동',phoneShiitake:'010-9999-8888',addressShiitake:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierEnoki',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체표고',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사느타리',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierMorel',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체새송이',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처양송이',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={shiitake:x};return x};
for(const [label,log] of [
 ['shiitakeMap',{shiitake:{p1:base}}],['enokiArr',{enoki:[base]}],['표고Map',{표고:{p1:base}}],['느타리Arr',{느타리:[base]}],
 ['rowShiitake',[{shiitake:base,meta:{x:1}}]],['rowEnoki',[{enoki:base,meta:{x:1}}]],['row표고',[{표고:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleShiitakeWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['shiitakeJson',JSON.stringify({shiitake:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무느타리','느타리전','새송이없음','무느타리상태','느타리전입니다','무느타리 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 균근','균근 0만원','무느타리','느타리전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageEnoki','photoEnoki','fileEnoki','attachmentEnoki','사진균핵','이미지균핵','첨부균핵','사진표고','첨부표고']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['shiitake','enoki','morel','표고','느타리','새송이','양송이','균근']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidShiitake','trashEnoki','deletedMaitake','삭제표고','삭제느타리','취소새송이']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'표고 답사 현장',notes:'균근 안내와 표고 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('표고 답사 현장')&&js.includes('균근 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1582 저장·병합 축 ${n}개 통과`);
