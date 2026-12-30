// 전수 105차 저장·병합 축 회귀 (채소 어휘군, 기존 src/ 전체 grep 0건 확인:
// 오이·호박·상추·깻잎·숙주·연근·우엉·도라지·미나리·셀러리·시금치·
// 물러진·무른·kale·leek·beet·turnip·okra·celery·garlic·onion·
// broccoli·mushy·soggy
// (채소·야채·부추·콩나물 등 src 기존 사용어는 제외)):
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

for(const k of ['loginKale','seedKale','authKale','magicKale','loginLeek','seedLeek','authBeet','loginTurnip','seedOkra','magicOkra','loginCelery','authCelery','credentialKale','sessionLeek','loginOnion','authBroccoli',
 '접속오이','로그인오이','공유오이','인증오이','시드오이','매직오이','접속호박','인증호박','공유호박','접속상추','인증상추','접속깻잎','공유깻잎','인증깻잎','접속도라지','매직도라지','공유미나리','접속셀러리','인증우엉']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginKaleName','authLeekName','접속오이이름','인증호박이름','kaleName','오이이름','photoKaleName','사진오이이름','loginCeleryName','공유미나리이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 오이 '+V,'인증 호박 '+V,'공유 상추 '+V,'매직 깻잎 '+V,'접속 도라지 '+V,'login kale '+V,'seed leek '+V,'auth beet '+V,'magic turnip '+V,'login okra '+V,'credential kale '+V,'login onion '+V,'접속 셀러리 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 오이 위치','매직 깻잎 안내','login kale name','login leek guide','인증 호박 안내','오이 비치 일정 잡음','입금 셀러리 안내','미나리 안내 문구','호박 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedKale','paidKale','depositKale','settlementKale','cashKale','grossKale','receivedLeek','paidLeek','grossLeek','settlementLeek','receivedBeet','paidBeet',
 '입금미나리','수금미나리','받은미나리','결제미나리','정산미나리','현금미나리','입금셀러리','수금셀러리','결제숙주','정산숙주','입금숙주','거래숙주']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedKale:100},{입금미나리:100},{입금셀러리:100},{turnip:100},{okra:100},{celery:100},{미나리:100},{셀러리:100},{숙주:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 미나리','미나리 100만원','미나리: 100만원','100만원 셀러리','셀러리 100만원','숙주 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidTurnip','depositTurnip','receivedTurnip','paymentTurnip','입금연근','수금연근','거래연근','결제연근',
 'paymentOkra','depositOkra','입금도라지','거래도라지']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['turnip',{turnip:OLD}],['연근',{연근:OLD}],['okra',{okra:OLD}],['도라지',{도라지:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentCelery','depositCelery','transferCelery','receiptCelery','입금우엉','결제우엉','거래우엉','수금우엉',
 'paymentCeleryNote','depositCeleryNote','입금미나리','거래미나리','paymentGarlic','수금미나리']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentLeek','depositLeek','receiptLeek','transactionLeek','입금셀러리','거래셀러리','전표셀러리','수금셀러리']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['leek',{leek:'p1'}],['셀러리',{셀러리:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsKale','cashLeek','moneyBeet','fundsTurnip',
 '자금오이','돈호박','현금상추','입금깻잎','수금미나리','거래셀러리']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['kaleItems','kaleRows','leekItems','오이항목','오이기록','미나리항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장셀러리','공사셀러리','작업셀러리','siteLeek','projectLeek','jobLeek','caseLeek']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{mushyMoment:NEW},{물러진시점:NEW},{물러진일시:NEW},
 {isMushy:true},{mushy:true},{isSoggy:true},
 {물러진:true},{status:'물러진'},{status:'물러진완료'},{status:'mushy'},{status:'soggy'},
 {물러진플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['mushySiteHandle','mushyCaseLeek',
 '물러진된현장핸들','물러진되어진현장핸들','물러진현장별칭',
 'mushyLeek','물러진현장셀러리','물러진된현장셀러리','무른현장셀러리']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidKale:['c9']},{cancelKale:['c9']},{trashLeek:['c9']},{removalBeet:['c9']},{deletedTurnip:['c9']},
 {삭제오이:['c9']},{물러진된오이:['c9']},{삭제호박:['c9']},{물러진된호박:['c9']},{취소상추:['c9']},{무효깻잎:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['kale','leek','beet','turnip','okra','celery','garlic','onion','오이','호박','상추','깻잎','숙주','연근','우엉','도라지']){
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
 {거래처미나리:'새업체',대표미나리:'홍길동',연락미나리:'010-9999-8888',주소미나리:'안동시 새길 1'},
 {업체미나리:'새업체',대표미나리명:'홍길동',업체연락미나리:'010-9999-8888',업체사업장미나리:'안동시 새길 1'},
 {상호셀러리:'새업체',대표자셀러리:'홍길동',전화셀러리:'010-9999-8888',소재셀러리:'안동시 새길 1'},
 {supplierKale:'새업체',ownerKale:'홍길동',phoneKale:'010-9999-8888',addressKale:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierLeek',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체오이',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사호박',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierBeet',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체상추',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처깻잎',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={kale:x};return x};
for(const [label,log] of [
 ['kaleMap',{kale:{p1:base}}],['leekArr',{leek:[base]}],['오이Map',{오이:{p1:base}}],['호박Arr',{호박:[base]}],
 ['rowKale',[{kale:base,meta:{x:1}}]],['rowLeek',[{leek:base,meta:{x:1}}]],['row오이',[{오이:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleKaleWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['kaleJson',JSON.stringify({kale:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무호박','호박전','상추없음','무호박상태','호박전입니다','무호박 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 미나리','미나리 0만원','무호박','호박전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageLeek','photoLeek','fileLeek','attachmentLeek','사진셀러리','이미지셀러리','첨부셀러리','사진오이','첨부오이']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['kale','leek','beet','오이','호박','상추','깻잎','미나리']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidKale','trashLeek','deletedTurnip','삭제오이','삭제호박','취소상추']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'오이 답사 현장',notes:'미나리 안내와 오이 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('오이 답사 현장')&&js.includes('미나리 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1572 저장·병합 축 ${n}개 통과`);
