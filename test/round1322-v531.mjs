// 전수 80차 저장·병합 축 회귀 (우편·배송 은유 어휘군, 기존 src grep 0건 확인:
// 우표·우체통·집배원·배송함·엽서·속달·운송장·착불·등기우편·소포상자·택배기사·집배낭·배송지·우편번호·배달원·
// postman·postbox·courier·waybill·postage·postcard·letterbox·mailbag·shipment·mailman·
// postoffice·mailroom·mailslot·maildrop·dropbox;
// 소포·등기·송장·배달·택배상자·우편물·우편함·우체국·소인·택배·우편·배송·봉투·
// parcel·stamp·mailbox·package·envelope·delivery·tracking·dispatch·postal은 src 기존 사용이라 제외):
// 비밀 키 새 접미사(loginPostman·seedPostbox·magicCourier·authWaybill·
// 접속우표·인증우체통·공유집배원·매직배송함),
// 메모 표지(접속 우표·매직 배송함·인증 우체통·login postman·magic courier),
// 금액 칸·객체·문자열(receivedLetterbox·grossMailbag·입금운송장·
// 입금착불·{waybill:100}·100만원 운송장·운송장 100만원·착불 100만원),
// 날짜·메모·id 칸(paymentMailman·입금소포상자·입금택배기사·paymentMailroom·입금집배낭·
// 입금배송지·paymentMaildrop·입금우편번호),
// 목록 별칭(fundsPostman·cashPostbox·입금배송함·자금우표·postmanItems·우표항목·우표기록),
// 현장 id 칸(현장우편번호·siteMaildrop),
// 삭제 표시(배달원시점·배달원일시·isDropbox·status 배달원),
// 삭제 현장 칸(배달원된현장핸들·dropboxMaildrop·배달원현장우편번호),
// 삭제 래퍼(voidPostman·deletedWaybill·삭제우표·배달원된우체통),
// 래퍼(postman·postbox·courier·waybill·postage·postcard·우표·우체통·집배원·배송함·엽서·속달),
// 업체 칸·래퍼(거래처운송장·상호착불·supplierLetterbox·supplierPostman·업체우표),
// 기록 컨테이너({postman:{p1:입금}}·여덟 겹 배열·여덟 겹 우표 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무우표·우표전·우체통없음), 사진 주소 칸(imageMaildrop·사진우편번호·사진우표),
// 저장본 래퍼(voidPostman·삭제우표),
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

for(const k of ['loginPostman','seedPostman','authPostman','magicPostman','loginPostbox','seedPostbox','authCourier','loginWaybill','seedLetterbox','magicLetterbox','loginMailbag','authMailbag','credentialPostman','sessionPostbox',
 '접속우표','로그인우표','공유우표','인증우표','시드우표','매직우표','접속우체통','인증우체통','공유우체통','접속집배원','인증집배원','접속배송함','공유배송함','인증배송함','접속운송장','매직운송장','공유착불']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginPostmanName','authPostboxName','접속우표이름','인증우체통이름','postmanName','우표이름','photoPostmanName','사진우표이름','loginMailbagName','공유착불이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 우표 '+V,'인증 우체통 '+V,'공유 집배원 '+V,'매직 배송함 '+V,'접속 운송장 '+V,'login postman '+V,'seed postbox '+V,'auth courier '+V,'magic waybill '+V,'login letterbox '+V,'credential postman '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 우표 위치','매직 배송함 안내','login postman name','login postbox guide','인증 우체통 안내','우표 도색 일정 잡음','입금 우편번호 안내','운송장 안내 문구','우체통 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedLetterbox','paidLetterbox','depositLetterbox','settlementLetterbox','cashLetterbox','grossLetterbox','receivedMailbag','paidMailbag','depositMailbag','settlementMailbag','receivedShipment','paidShipment',
 '입금운송장','수금운송장','받은운송장','결제운송장','정산운송장','현금운송장','입금착불','수금착불','결제등기우편','정산등기우편','입금등기우편','거래등기우편']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedLetterbox:100},{입금운송장:100},{입금착불:100},{waybill:100},{postage:100},{postcard:100},{운송장:100},{착불:100},{등기우편:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 운송장','운송장 100만원','운송장: 100만원','100만원 착불','착불 100만원','등기우편 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidMailman','depositMailman','receivedMailman','paymentMailman','입금소포상자','수금소포상자','거래소포상자','결제소포상자',
 'paymentPostoffice','depositPostoffice','입금택배기사','거래택배기사']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['mailman',{mailman:OLD}],['소포상자',{소포상자:OLD}],['postoffice',{postoffice:OLD}],['택배기사',{택배기사:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentMailroom','depositMailroom','transferMailroom','receiptMailroom','입금집배낭','결제집배낭','거래집배낭','수금집배낭',
 'paymentMailroomNote','depositMailroomNote','입금배송지','거래배송지','paymentMailslot','수금배송지']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentMaildrop','depositMaildrop','receiptMaildrop','transactionMaildrop','입금우편번호','거래우편번호','전표우편번호','수금우편번호']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['courier',{courier:'p1'}],['우편번호',{우편번호:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsPostman','cashPostbox','moneyCourier','fundsWaybill',
 '자금우표','돈우체통','현금집배원','입금배송함','수금운송장','거래착불']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['postmanItems','postmanRows','postboxItems','우표항목','우표기록','운송장항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장우편번호','공사우편번호','작업우편번호','siteMaildrop','projectMaildrop','jobMaildrop','caseMaildrop']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{dropboxMoment:NEW},{배달원시점:NEW},{배달원일시:NEW},
 {isDropbox:true},{dropbox:true},
 {배달원:true},{status:'배달원'},{status:'배달원완료'},{status:'dropbox'},
 {배달원플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['dropboxSiteHandle','dropboxCaseMaildrop',
 '배달원된현장핸들','배달원되어진현장핸들','배달원된현장별칭',
 'dropboxMaildrop','배달원현장우편번호','배달원된현장우편번호']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidPostman:['c9']},{cancelPostman:['c9']},{trashPostbox:['c9']},{removalCourier:['c9']},{deletedWaybill:['c9']},
 {삭제우표:['c9']},{배달원된우표:['c9']},{삭제우체통:['c9']},{배달원된우체통:['c9']},{취소집배원:['c9']},{무효배송함:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['postman','postbox','courier','waybill','postage','postcard','우표','우체통','집배원','배송함','엽서','속달']){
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
 {거래처운송장:'새업체',대표운송장:'홍길동',연락운송장:'010-9999-8888',주소운송장:'안동시 새길 1'},
 {업체운송장:'새업체',대표운송장명:'홍길동',업체연락운송장:'010-9999-8888',업체사업장운송장:'안동시 새길 1'},
 {상호착불:'새업체',대표자착불:'홍길동',전화착불:'010-9999-8888',소재착불:'안동시 새길 1'},
 {supplierLetterbox:'새업체',ownerLetterbox:'홍길동',phoneLetterbox:'010-9999-8888',addressLetterbox:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierPostman',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체우표',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사우체통',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierPostbox',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체집배원',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처배송함',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={postman:x};return x};
for(const [label,log] of [
 ['postmanMap',{postman:{p1:base}}],['postboxArr',{postbox:[base]}],['우표Map',{우표:{p1:base}}],['우체통Arr',{우체통:[base]}],
 ['rowPostman',[{postman:base,meta:{x:1}}]],['rowPostbox',[{postbox:base,meta:{x:1}}]],['row우표',[{우표:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octuplePostmanWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['postmanJson',JSON.stringify({postman:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무우표','우표전','우체통없음','무우표상태','우표전입니다','무우표 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 운송장','운송장 0만원','무우표','우표전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageMaildrop','photoMaildrop','fileMaildrop','attachmentMaildrop','사진우편번호','이미지우편번호','첨부우편번호','사진우표','첨부우표']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['postman','postbox','courier','우표','우체통','집배원','배송함','운송장']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidPostman','trashPostbox','deletedWaybill','삭제우표','삭제우체통','취소집배원']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'우표 답사 현장',notes:'운송장 안내와 우표 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('우표 답사 현장')&&js.includes('운송장 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1322 저장·병합 축 ${n}개 통과`);
