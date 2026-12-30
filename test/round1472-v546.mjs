// 전수 95차 저장·병합 축 회귀 (무용·발레 은유 어휘군, 기존 src/ 전체 grep 0건 확인:
// 토슈즈·레오타드·턴아웃·아라베스크·피루엣·그랑제떼·안무·무용수·발레리나·투투·아다지오·
// 알레그로·파드되·파드샤·샹즈망·바뜨망·푸에테·실족·leotard·turnout·arabesque·pirouette·
// jete·choreo·dancer·ballerina·tutu·tendu·battement·adagio·allegro·fouette·stumbled
// (발레·무용·바레·pointe·barre·plie·variation·dance 등 src 기존 사용어/부분문자열은 제외·대체)):
// 비밀 키 새 접미사(loginPirouette·seedArabesque·magicPirouette·authLeotard·loginDancer·
// 접속피루엣·인증안무·공유아라베스크·매직그랑제떼·접속무용수·인증발레리나),
// 메모 표지(접속 피루엣·매직 그랑제떼·인증 안무·login pirouette·magic leotard·login dancer·접속 무용수),
// 금액 칸·객체·문자열(receivedPirouette·grossArabesque·입금토슈즈·
// 입금턴아웃·{leotard:100}·100만원 토슈즈·토슈즈 100만원·턴아웃 100만원),
// 날짜·메모·id 칸(paymentLeotard·입금파드되·입금파드샤·paymentAdagio·입금아다지오·
// 입금샹즈망·paymentBattement·입금바뜨망),
// 목록 별칭(fundsPirouette·cashArabesque·입금그랑제떼·자금피루엣·pirouetteItems·피루엣항목·피루엣기록),
// 현장 id 칸(현장바뜨망·siteBattement),
// 삭제 표시(실족시점·실족일시·isStumbled·status 실족),
// 삭제 현장 칸(실족된현장핸들·stumbledBattement·실족현장바뜨망),
// 삭제 래퍼(voidPirouette·deletedLeotard·삭제피루엣·실족된안무),
// 래퍼(pirouette·arabesque·choreo·leotard·tutu·adagio·dancer·ballerina·
// 피루엣·안무·아라베스크·그랑제떼·레오타드·투투·무용수·발레리나),
// 업체 칸·래퍼(거래처토슈즈·상호턴아웃·supplierPirouette·supplierArabesque·업체피루엣),
// 기록 컨테이너({pirouette:{p1:입금}}·여덟 겹 배열·여덟 겹 pirouette 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무그랑제떼·그랑제떼전·안무없음), 사진 주소 칸(imageBattement·사진바뜨망·사진피루엣),
// 저장본 래퍼(voidPirouette·삭제피루엣),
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

for(const k of ['loginPirouette','seedPirouette','authPirouette','magicPirouette','loginArabesque','seedArabesque','authChoreo','loginLeotard','seedTutu','magicTutu','loginAdagio','authAdagio','credentialPirouette','sessionArabesque','loginDancer','authBallerina',
 '접속피루엣','로그인피루엣','공유피루엣','인증피루엣','시드피루엣','매직피루엣','접속안무','인증안무','공유안무','접속아라베스크','인증아라베스크','접속그랑제떼','공유그랑제떼','인증그랑제떼','접속토슈즈','매직토슈즈','공유턴아웃','접속무용수','인증발레리나']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginPirouetteName','authArabesqueName','접속피루엣이름','인증안무이름','pirouetteName','피루엣이름','photoPirouetteName','사진피루엣이름','loginAdagioName','공유턴아웃이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 피루엣 '+V,'인증 안무 '+V,'공유 아라베스크 '+V,'매직 그랑제떼 '+V,'접속 토슈즈 '+V,'login pirouette '+V,'seed arabesque '+V,'auth choreo '+V,'magic leotard '+V,'login tutu '+V,'credential pirouette '+V,'login dancer '+V,'접속 무용수 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 피루엣 위치','매직 그랑제떼 안내','login pirouette name','login arabesque guide','인증 안무 안내','피루엣 비치 일정 잡음','입금 바뜨망 안내','토슈즈 안내 문구','안무 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedPirouette','paidPirouette','depositPirouette','settlementPirouette','cashPirouette','grossPirouette','receivedArabesque','paidArabesque','depositArabesque','settlementArabesque','receivedChoreo','paidChoreo',
 '입금토슈즈','수금토슈즈','받은토슈즈','결제토슈즈','정산토슈즈','현금토슈즈','입금턴아웃','수금턴아웃','결제알레그로','정산알레그로','입금알레그로','거래알레그로']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedPirouette:100},{입금토슈즈:100},{입금턴아웃:100},{leotard:100},{tutu:100},{adagio:100},{토슈즈:100},{턴아웃:100},{알레그로:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 토슈즈','토슈즈 100만원','토슈즈: 100만원','100만원 턴아웃','턴아웃 100만원','알레그로 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidLeotard','depositLeotard','receivedLeotard','paymentLeotard','입금파드되','수금파드되','거래파드되','결제파드되',
 'paymentTutu','depositTutu','입금파드샤','거래파드샤']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['leotard',{leotard:OLD}],['파드되',{파드되:OLD}],['tutu',{tutu:OLD}],['파드샤',{파드샤:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentAdagio','depositAdagio','transferAdagio','receiptAdagio','입금아다지오','결제아다지오','거래아다지오','수금아다지오',
 'paymentAdagioNote','depositAdagioNote','입금샹즈망','거래샹즈망','paymentFouette','수금샹즈망']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentBattement','depositBattement','receiptBattement','transactionBattement','입금바뜨망','거래바뜨망','전표바뜨망','수금바뜨망']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['fouette',{fouette:'p1'}],['바뜨망',{바뜨망:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsPirouette','cashArabesque','moneyChoreo','fundsLeotard',
 '자금피루엣','돈안무','현금아라베스크','입금그랑제떼','수금토슈즈','거래턴아웃']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['pirouetteItems','pirouetteRows','arabesqueItems','피루엣항목','피루엣기록','토슈즈항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장바뜨망','공사바뜨망','작업바뜨망','siteBattement','projectBattement','jobBattement','caseBattement']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{stumbledMoment:NEW},{실족시점:NEW},{실족일시:NEW},
 {isStumbled:true},{stumbled:true},
 {실족:true},{status:'실족'},{status:'실족완료'},{status:'stumbled'},
 {실족플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['stumbledSiteHandle','stumbledCaseBattement',
 '실족된현장핸들','실족되어진현장핸들','실족된현장별칭',
 'stumbledBattement','실족현장바뜨망','실족된현장바뜨망']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidPirouette:['c9']},{cancelPirouette:['c9']},{trashArabesque:['c9']},{removalChoreo:['c9']},{deletedLeotard:['c9']},
 {삭제피루엣:['c9']},{실족된피루엣:['c9']},{삭제안무:['c9']},{실족된안무:['c9']},{취소아라베스크:['c9']},{무효그랑제떼:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['pirouette','arabesque','choreo','leotard','tutu','adagio','dancer','ballerina','피루엣','안무','아라베스크','그랑제떼','레오타드','투투','무용수','발레리나']){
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
 {거래처토슈즈:'새업체',대표토슈즈:'홍길동',연락토슈즈:'010-9999-8888',주소토슈즈:'안동시 새길 1'},
 {업체토슈즈:'새업체',대표토슈즈명:'홍길동',업체연락토슈즈:'010-9999-8888',업체사업장토슈즈:'안동시 새길 1'},
 {상호턴아웃:'새업체',대표자턴아웃:'홍길동',전화턴아웃:'010-9999-8888',소재턴아웃:'안동시 새길 1'},
 {supplierPirouette:'새업체',ownerPirouette:'홍길동',phonePirouette:'010-9999-8888',addressPirouette:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierArabesque',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체피루엣',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사안무',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierChoreo',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체아라베스크',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처그랑제떼',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={pirouette:x};return x};
for(const [label,log] of [
 ['pirouetteMap',{pirouette:{p1:base}}],['arabesqueArr',{arabesque:[base]}],['피루엣Map',{피루엣:{p1:base}}],['안무Arr',{안무:[base]}],
 ['rowPirouette',[{pirouette:base,meta:{x:1}}]],['rowArabesque',[{arabesque:base,meta:{x:1}}]],['row피루엣',[{피루엣:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octuplePirouetteWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['pirouetteJson',JSON.stringify({pirouette:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무그랑제떼','그랑제떼전','안무없음','무그랑제떼상태','그랑제떼전입니다','무그랑제떼 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 토슈즈','토슈즈 0만원','무그랑제떼','그랑제떼전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageBattement','photoBattement','fileBattement','attachmentBattement','사진바뜨망','이미지바뜨망','첨부바뜨망','사진피루엣','첨부피루엣']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['pirouette','arabesque','choreo','피루엣','안무','아라베스크','그랑제떼','토슈즈']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidPirouette','trashArabesque','deletedLeotard','삭제피루엣','삭제안무','취소아라베스크']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'피루엣 답사 현장',notes:'토슈즈 안내와 피루엣 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('피루엣 답사 현장')&&js.includes('토슈즈 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1472 저장·병합 축 ${n}개 통과`);
