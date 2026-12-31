// 전수 112차 저장·병합 축 회귀 (색상·무늬 어휘군: 빨강·파랑·노랑·초록·보라·분홍·하양·검정·
// 회색·갈색·하늘색·남색·베이지·줄무늬·물방울무늬·체크무늬·꽃무늬·연두·자주,
// crimson·azure·violet·beige·striped·checkered·magenta·turquoise·lavender·scarlet·bleached·바랜·바래진;
// 회색→회·검정→검·체크무늬→체크·checkered→check 등 기존 어휘와 부분 매칭되는 단어는 이 프로브 문맥 안에서만 사용):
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

for(const k of ['loginCrimson','seedCrimson','authCrimson','magicCrimson','loginAzure','seedAzure','authViolet','loginBeige','seedStriped','magicStriped','loginCheckered','authCheckered','credentialCrimson','sessionAzure','loginTurquoise','authLavender',
 '접속빨강','로그인빨강','공유빨강','인증빨강','시드빨강','매직빨강','접속파랑','인증파랑','공유파랑','접속노랑','인증노랑','접속초록','공유초록','인증초록','접속보라','매직분홍','공유꽃무늬','접속하양','인증검정']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginCrimsonName','authAzureName','접속빨강이름','인증파랑이름','crimsonName','빨강이름','photoCrimsonName','사진빨강이름','loginCheckeredName','공유회색이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 빨강 '+V,'인증 파랑 '+V,'공유 노랑 '+V,'매직 초록 '+V,'접속 보라 '+V,'login crimson '+V,'seed azure '+V,'auth violet '+V,'magic beige '+V,'login striped '+V,'credential crimson '+V,'login magenta '+V,'접속 줄무늬 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 빨강 위치','매직 초록 안내','login crimson name','login azure guide','인증 파랑 안내','빨강 비치 일정 잡음','입금 갈색 안내','회색 안내 문구','파랑 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedCrimson','paidCrimson','depositCrimson','settlementCrimson','cashCrimson','grossCrimson','receivedAzure','paidAzure','grossAzure','settlementAzure','receivedViolet','paidViolet',
 '입금회색','수금회색','받은회색','결제회색','정산회색','현금회색','입금갈색','수금갈색','결제하늘색','정산하늘색','입금하늘색','거래체크무늬']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedCrimson:100},{입금회색:100},{입금갈색:100},{beige:100},{striped:100},{checkered:100},{회색:100},{갈색:100},{하늘색:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 회색','회색 100만원','회색: 100만원','100만원 갈색','갈색 100만원','하늘색 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidBeige','depositBeige','receivedBeige','paymentBeige','입금남색','수금남색','거래남색','결제남색',
 'paymentStriped','depositStriped','입금보라','거래보라']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['beige',{beige:OLD}],['남색',{남색:OLD}],['striped',{striped:OLD}],['보라',{보라:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentCheckered','depositCheckered','transferCheckered','receiptCheckered','입금베이지','결제베이지','거래베이지','수금베이지',
 'paymentCheckeredNote','depositCheckeredNote','입금회색','거래회색','paymentScarlet','수금회색']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentAzure','depositAzure','receiptAzure','transactionAzure','입금갈색','거래물방울무늬','전표갈색','수금갈색']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['azure',{azure:'p1'}],['갈색',{갈색:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsCrimson','cashAzure','moneyViolet','fundsBeige',
 '자금빨강','돈파랑','현금노랑','입금초록','수금회색','거래갈색']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['crimsonItems','crimsonRows','azureItems','빨강항목','빨강기록','회색항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장갈색','공사갈색','작업갈색','siteAzure','projectAzure','jobAzure','caseAzure']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{bleachedMoment:NEW},{바랜시점:NEW},{바랜일시:NEW},
 {isBleached:true},{bleached:true},{isBleachedout:true},
 {바랜:true},{status:'바랜'},{status:'바랜완료'},{status:'bleached'},{status:'bleachedout'},
 {바랜플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['bleachedSiteHandle','bleachedCaseAzure',
 '바래진현장핸들','바래져있는현장핸들','바랜현장별칭',
 'bleachedAzure','바랜현장갈색','바래진현장갈색','바래져있는현장갈색']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidCrimson:['c9']},{cancelCrimson:['c9']},{trashAzure:['c9']},{removalViolet:['c9']},{deletedBeige:['c9']},
 {삭제빨강:['c9']},{바래진빨강:['c9']},{삭제파랑:['c9']},{바래진파랑:['c9']},{취소노랑:['c9']},{무효초록:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['crimson','azure','violet','beige','striped','checkered','scarlet','magenta','빨강','파랑','노랑','초록','하늘색','남색','베이지','보라']){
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
 {거래처회색:'새업체',대표회색:'홍길동',연락회색:'010-9999-8888',주소회색:'안동시 새길 1'},
 {업체회색:'새업체',대표회색명:'홍길동',업체연락회색:'010-9999-8888',업체사업장회색:'안동시 새길 1'},
 {상호갈색:'새업체',대표자갈색:'홍길동',전화갈색:'010-9999-8888',소재갈색:'안동시 새길 1'},
 {supplierCrimson:'새업체',ownerCrimson:'홍길동',phoneCrimson:'010-9999-8888',addressCrimson:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierAzure',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체빨강',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사파랑',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierViolet',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체노랑',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처초록',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={crimson:x};return x};
for(const [label,log] of [
 ['crimsonMap',{crimson:{p1:base}}],['azureArr',{azure:[base]}],['빨강Map',{빨강:{p1:base}}],['파랑Arr',{파랑:[base]}],
 ['rowCrimson',[{crimson:base,meta:{x:1}}]],['rowAzure',[{azure:base,meta:{x:1}}]],['row빨강',[{빨강:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleCrimsonWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['crimsonJson',JSON.stringify({crimson:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무파랑','파랑전','노랑없음','무파랑상태','파랑전입니다','무파랑 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 회색','회색 0만원','무파랑','파랑전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageAzure','photoAzure','fileAzure','attachmentAzure','사진갈색','이미지갈색','첨부갈색','사진빨강','첨부빨강']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['crimson','azure','violet','빨강','파랑','노랑','초록','회색']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidCrimson','trashAzure','deletedBeige','삭제빨강','삭제파랑','취소노랑']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
for(const k of ['접속연두','인증자주']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const w of ['연두','자주']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapSan '+w, s.id==='c1'&&paidOf(s)===100);
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'빨강 답사 현장',notes:'회색 안내와 빨강 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('빨강 답사 현장')&&js.includes('회색 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1642 저장·병합 축 ${n}개 통과`);
