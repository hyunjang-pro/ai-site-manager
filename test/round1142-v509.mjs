// 전수 62차 저장·병합 축 회귀 (바다·항해 어휘군): 비밀 키 새 접미사
// (loginAnchor·seedSail·magicHelm·authKeel·접속닻·인증나침반·
// 공유돛·접속조타), 메모 표지(접속 닻·매직 돛·인증 나침반·
// login anchor·magic sail), 금액 칸·객체·문자열(receivedTide·
// grossTide·입금파도·입금조류·{tide:100}·100만원 파도·파도 100만원·
// 조류 100만원), 날짜·메모·id 칸(paymentSailing·입금출항·입금입항·
// paymentLogbook·입금항해일지·입금항로도·paymentBerth·입금선석),
// 목록 별칭(fundsDockyard·cashDockyard·입금항만·자금항만·
// anchorItems·닻항목·닻기록), 현장 id 칸(현장선석·siteBerth),
// 삭제 표시(침몰시점·침몰일시·isSunk·status 침몰),
// 삭제 현장 칸(침몰현장핸들·sunkBerth·삭제현장선석),
// 삭제 래퍼(voidAnchor·deletedSail·삭제닻·침몰나침반),
// 래퍼(anchor·sail·helm·keel·닻·나침반·돛·조타),
// 업체 칸·래퍼(거래처파도·상호파도·supplierTide·supplierAnchor·업체닻),
// 기록 컨테이너({anchor:{p1:입금}}·열여섯 겹 JSON·BOM 열네 겹 JSON),
// 빈값 경계(미출항·출항전·선원없음·미출항상태·출항전입니다),
// 사진 주소 칸(imageBerth·사진선석·사진파도),
// 저장본 래퍼(voidAnchor·삭제닻),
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

for(const k of ['loginAnchor','seedAnchor','authAnchor','magicAnchor','loginSail','seedSail','authHelm','loginHelm','seedKeel','magicKeel','loginRudder','authRudder','credentialAnchor','sessionSail','loginWharf','magicWharf',
 '접속닻','로그인닻','공유닻','인증닻','시드닻','매직닻','접속나침반','인증나침반','공유나침반','접속돛','인증돛','접속조타','공유조타','인증조타','접속용골','매직용골','공유돛대']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginAnchorName','authSailName','접속닻이름','인증나침반이름','anchorName','닻이름','photoAnchorName','사진닻이름','loginRudderName','공유돛이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 닻 '+V,'인증 나침반 '+V,'공유 돛 '+V,'매직 조타 '+V,'접속 용골 '+V,'login anchor '+V,'seed sail '+V,'auth helm '+V,'magic keel '+V,'login rudder '+V,'credential anchor '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 닻 위치','매직 돛 안내','login anchor name','login sail guide','인증 나침반 안내','닻 도색 일정 잡음','입금 선석 안내','파도 안내 문구','나침반 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedTide','paidTide','depositTide','settlementTide','cashTide','grossTide','receivedSwell','paidSwell','depositSurf','settlementSurf','receivedBreaker','paidBreaker','receivedUndertow','paidUndertow',
 '입금파도','수금파도','받은파도','결제파도','정산파도','현금파도','입금조류','수금조류','결제밀물','정산밀물','입금썰물','거래썰물','입금너울','정산너울']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedTide:100},{입금파도:100},{입금조류:100},{tide:100},{swell:100},{surf:100},{breaker:100},{undertow:100},{파도:100},{조류:100},{밀물:100},{썰물:100},{너울:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 파도','파도 100만원','파도: 100만원','100만원 조류','조류 100만원','밀물 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidSailing','depositSailing','receivedSailing','paymentSailing','입금출항','수금출항','거래출항','결제출항',
 'paymentDeparture','depositDeparture','입금입항','거래입항','입금출범']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['sailing',{sailing:OLD}],['출항',{출항:OLD}],['departure',{departure:OLD}],['입항',{입항:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentLogbook','depositLogbook','transferLogbook','receiptLogbook','입금항해일지','결제항해일지','거래항해일지','수금항해일지',
 'paymentLogbookNote','depositLogbookNote','입금항로도','거래항로도']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentBerth','depositBerth','receiptBerth','transactionBerth','입금선석','거래선석','전표선석','수금선석']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['berth',{berth:'p1'}],['선석',{선석:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsDockyard','cashDockyard','moneyDockyard','fundsShipyard',
 '자금항만','돈항만','현금항만','입금항만','수금조선소','거래조선소']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['anchorItems','anchorRows','sailItems','닻항목','닻기록','파도항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장선석','공사선석','작업선석','siteBerth','projectBerth','jobBerth','caseBerth']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{sunkMoment:NEW},{침몰시점:NEW},{침몰일시:NEW},
 {isSunk:true},{sunk:true},
 {침몰:true},{status:'침몰'},{status:'침몰완료'},{status:'sunk'},
 {침몰플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['sunkSiteHandle','sunkCaseBerth',
 '침몰현장핸들','침몰된현장핸들','침몰현장별칭',
 'sunkBerth','삭제현장선석','지워진현장선석']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidAnchor:['c9']},{cancelAnchor:['c9']},{trashSail:['c9']},{removalHelm:['c9']},{deletedKeel:['c9']},
 {삭제닻:['c9']},{침몰닻:['c9']},{삭제나침반:['c9']},{침몰나침반:['c9']},{취소돛:['c9']},{무효조타:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['anchor','sail','helm','keel','rudder','wharf','닻','나침반','돛','조타','용골','돛대']){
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
 {거래처파도:'새업체',대표파도:'홍길동',연락파도:'010-9999-8888',주소파도:'안동시 새길 1'},
 {업체파도:'새업체',대표파도명:'홍길동',업체연락파도:'010-9999-8888',업체사업장파도:'안동시 새길 1'},
 {상호파도:'새업체',대표자파도:'홍길동',전화파도:'010-9999-8888',소재파도:'안동시 새길 1'},
 {supplierTide:'새업체',ownerTide:'홍길동',phoneTide:'010-9999-8888',addressTide:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierAnchor',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체닻',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사나침반',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierSail',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체돛',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처조타',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nest=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=JSON.stringify(x);return x};
for(const [label,log] of [
 ['anchorMap',{anchor:{p1:base}}],['sailArr',{sail:[base]}],['닻Map',{닻:{p1:base}}],['나침반Arr',{나침반:[base]}],
 ['rowAnchor',[{anchor:base,meta:{x:1}}]],['rowSail',[{sail:base,meta:{x:1}}]],['row닻',[{닻:base,meta:{x:1}}]],
 ['sedecupleJson',nest([base],16)],
 ['bomQuattuordecupleJson',JSON.stringify(String.fromCharCode(0xfeff)+nest([base],13))],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['미출항','출항전','선원없음','미출항상태','출항전입니다','미출항 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 파도','파도 0만원','미출항','출항전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageBerth','photoBerth','fileBerth','attachmentBerth','사진선석','이미지선석','첨부선석','사진파도','첨부파도']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['anchor','sail','helm','닻','나침반','돛','조타','용골']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidAnchor','trashSail','deletedKeel','삭제닻','삭제나침반','취소돛']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'닻 답사 현장',notes:'파도 안내와 닻 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('닻 답사 현장')&&js.includes('파도 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1142 저장·병합 축 ${n}개 통과`);
