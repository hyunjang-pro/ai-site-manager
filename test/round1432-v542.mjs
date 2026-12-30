// 전수 91차 저장·병합 축 회귀 (요리·베이킹 은유 어휘군, 기존 src/ 전체 grep 0건 확인:
// 반죽·효모·밀가루·설탕·후추·베이킹·생크림·바닐라·초콜릿·머핀·크루아상·바게트·브라우니·사워도우·팬케이크·
// dough·yeast·flour·sugar·baking·seasoning·batter·glaze·frosting·muffin·croissant·baguette·brownie·
// sourdough·pancake (오븐·버터·양념·계량·발효·크림·우유·oven·butter·recipe·measure 등
// src 기존 사용어와 주방용품 겹침 단어는 제외·대체):
// 비밀 키 새 접미사(loginDough·seedYeast·magicFlour·authSugar·
// 접속반죽·인증효모·공유밀가루·매직설탕),
// 메모 표지(접속 반죽·매직 설탕·인증 효모·login dough·magic flour),
// 금액 칸·객체·문자열(receivedBatter·grossGlaze·입금생크림·
// 입금바닐라·{sugar:100}·100만원 생크림·생크림 100만원·바닐라 100만원),
// 날짜·메모·id 칸(paymentMuffin·입금머핀·입금크루아상·paymentBaguette·입금바게트·
// 입금브라우니·paymentSourdough·입금사워도우),
// 목록 별칭(fundsDough·cashYeast·입금설탕·자금반죽·doughItems·반죽항목·반죽기록),
// 현장 id 칸(현장사워도우·siteSourdough),
// 삭제 표시(팬케이크시점·팬케이크일시·isPancake·status 팬케이크),
// 삭제 현장 칸(팬케이크된현장핸들·pancakeSourdough·팬케이크현장사워도우),
// 삭제 래퍼(voidDough·deletedSugar·삭제반죽·팬케이크된효모),
// 래퍼(dough·yeast·flour·sugar·baking·seasoning·반죽·효모·밀가루·설탕·베이킹·후추),
// 업체 칸·래퍼(거래처생크림·상호바닐라·supplierBatter·supplierDough·업체반죽),
// 기록 컨테이너({dough:{p1:입금}}·여덟 겹 배열·여덟 겹 dough 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무반죽·반죽전·효모없음), 사진 주소 칸(imageSourdough·사진사워도우·사진반죽),
// 저장본 래퍼(voidDough·삭제반죽),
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

for(const k of ['loginDough','seedDough','authDough','magicDough','loginYeast','seedYeast','authFlour','loginSugar','seedBatter','magicBatter','loginGlaze','authGlaze','credentialDough','sessionYeast',
 '접속반죽','로그인반죽','공유반죽','인증반죽','시드반죽','매직반죽','접속효모','인증효모','공유효모','접속밀가루','인증밀가루','접속설탕','공유설탕','인증설탕','접속생크림','매직생크림','공유바닐라']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginDoughName','authYeastName','접속반죽이름','인증효모이름','doughName','반죽이름','photoDoughName','사진반죽이름','loginGlazeName','공유바닐라이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 반죽 '+V,'인증 효모 '+V,'공유 밀가루 '+V,'매직 설탕 '+V,'접속 생크림 '+V,'login dough '+V,'seed yeast '+V,'auth flour '+V,'magic sugar '+V,'login batter '+V,'credential dough '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 반죽 위치','매직 설탕 안내','login dough name','login yeast guide','인증 효모 안내','반죽 비치 일정 잡음','입금 사워도우 안내','생크림 안내 문구','효모 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedBatter','paidBatter','depositBatter','settlementBatter','cashBatter','grossBatter','receivedGlaze','paidGlaze','depositGlaze','settlementGlaze','receivedFrosting','paidFrosting',
 '입금생크림','수금생크림','받은생크림','결제생크림','정산생크림','현금생크림','입금바닐라','수금바닐라','결제초콜릿','정산초콜릿','입금초콜릿','거래초콜릿']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedBatter:100},{입금생크림:100},{입금바닐라:100},{sugar:100},{baking:100},{seasoning:100},{생크림:100},{바닐라:100},{초콜릿:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 생크림','생크림 100만원','생크림: 100만원','100만원 바닐라','바닐라 100만원','초콜릿 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidMuffin','depositMuffin','receivedMuffin','paymentMuffin','입금머핀','수금머핀','거래머핀','결제머핀',
 'paymentCroissant','depositCroissant','입금크루아상','거래크루아상']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['muffin',{muffin:OLD}],['머핀',{머핀:OLD}],['croissant',{croissant:OLD}],['크루아상',{크루아상:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentBaguette','depositBaguette','transferBaguette','receiptBaguette','입금바게트','결제바게트','거래바게트','수금바게트',
 'paymentBaguetteNote','depositBaguetteNote','입금브라우니','거래브라우니','paymentBrownie','수금브라우니']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentSourdough','depositSourdough','receiptSourdough','transactionSourdough','입금사워도우','거래사워도우','전표사워도우','수금사워도우']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['flour',{flour:'p1'}],['사워도우',{사워도우:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsDough','cashYeast','moneyFlour','fundsSugar',
 '자금반죽','돈효모','현금밀가루','입금설탕','수금생크림','거래바닐라']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['doughItems','doughRows','yeastItems','반죽항목','반죽기록','생크림항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장사워도우','공사사워도우','작업사워도우','siteSourdough','projectSourdough','jobSourdough','caseSourdough']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{pancakeMoment:NEW},{팬케이크시점:NEW},{팬케이크일시:NEW},
 {isPancake:true},{pancake:true},
 {팬케이크:true},{status:'팬케이크'},{status:'팬케이크완료'},{status:'pancake'},
 {팬케이크플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['pancakeSiteHandle','pancakeCaseSourdough',
 '팬케이크된현장핸들','팬케이크되어진현장핸들','팬케이크된현장별칭',
 'pancakeSourdough','팬케이크현장사워도우','팬케이크된현장사워도우']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidDough:['c9']},{cancelDough:['c9']},{trashYeast:['c9']},{removalFlour:['c9']},{deletedSugar:['c9']},
 {삭제반죽:['c9']},{팬케이크된반죽:['c9']},{삭제효모:['c9']},{팬케이크된효모:['c9']},{취소밀가루:['c9']},{무효설탕:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['dough','yeast','flour','sugar','baking','seasoning','반죽','효모','밀가루','설탕','베이킹','후추']){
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
 {거래처생크림:'새업체',대표생크림:'홍길동',연락생크림:'010-9999-8888',주소생크림:'안동시 새길 1'},
 {업체생크림:'새업체',대표생크림명:'홍길동',업체연락생크림:'010-9999-8888',업체사업장생크림:'안동시 새길 1'},
 {상호바닐라:'새업체',대표자바닐라:'홍길동',전화바닐라:'010-9999-8888',소재바닐라:'안동시 새길 1'},
 {supplierBatter:'새업체',ownerBatter:'홍길동',phoneBatter:'010-9999-8888',addressBatter:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierDough',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체반죽',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사효모',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierYeast',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체밀가루',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처설탕',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={dough:x};return x};
for(const [label,log] of [
 ['doughMap',{dough:{p1:base}}],['yeastArr',{yeast:[base]}],['반죽Map',{반죽:{p1:base}}],['효모Arr',{효모:[base]}],
 ['rowDough',[{dough:base,meta:{x:1}}]],['rowYeast',[{yeast:base,meta:{x:1}}]],['row반죽',[{반죽:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleDoughWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['doughJson',JSON.stringify({dough:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무반죽','반죽전','효모없음','무반죽상태','반죽전입니다','무반죽 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 생크림','생크림 0만원','무반죽','반죽전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageSourdough','photoSourdough','fileSourdough','attachmentSourdough','사진사워도우','이미지사워도우','첨부사워도우','사진반죽','첨부반죽']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['dough','yeast','flour','반죽','효모','밀가루','설탕','생크림']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidDough','trashYeast','deletedSugar','삭제반죽','삭제효모','취소밀가루']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'반죽 답사 현장',notes:'생크림 안내와 반죽 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('반죽 답사 현장')&&js.includes('생크림 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1432 저장·병합 축 ${n}개 통과`);
