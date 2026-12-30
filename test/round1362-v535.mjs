// 전수 84차 저장·병합 축 회귀 (극장·무대 은유 어휘군, 기존 src/ 전체 grep 0건 확인:
// 리허설·커튼콜·객석·무대뒤·연출·대본·앙코르·관객·박수·막간·연극·분장·의상·대사·희곡·
// encore·rehearsal·costume·makeup·audience·backstage·director·spotlight·applause·monologue·dialogue·playbill·understudy·prompter·theatre;
// 막·장면·소품·조명·배우·커튼·stage·scene·curtain·prop·script·actor·theater는
// 일정·날짜·커튼 시공 등 src 기존 사용이라 제외·대체):
// 비밀 키 새 접미사(loginEncore·seedRehearsal·magicCostume·authMakeup·
// 접속리허설·인증커튼콜·공유객석·매직무대뒤),
// 메모 표지(접속 리허설·매직 무대뒤·인증 커튼콜·login encore·magic costume),
// 금액 칸·객체·문자열(receivedDirector·grossSpotlight·입금앙코르·
// 입금관객·{makeup:100}·100만원 앙코르·앙코르 100만원·관객 100만원),
// 날짜·메모·id 칸(paymentMonologue·입금막간·입금연극·paymentPlaybill·입금분장·
// 입금의상·paymentPrompter·입금대사),
// 목록 별칭(fundsEncore·cashRehearsal·입금무대뒤·자금리허설·encoreItems·리허설항목·리허설기록),
// 현장 id 칸(현장대사·sitePrompter),
// 삭제 표시(희곡시점·희곡일시·isTheatre·status 희곡),
// 삭제 현장 칸(희곡된현장핸들·theatrePrompter·희곡현장대사),
// 삭제 래퍼(voidEncore·deletedMakeup·삭제리허설·희곡된커튼콜),
// 래퍼(encore·rehearsal·costume·makeup·audience·backstage·리허설·커튼콜·객석·무대뒤·연출·대본),
// 업체 칸·래퍼(거래처앙코르·상호관객·supplierDirector·supplierEncore·업체리허설),
// 기록 컨테이너({encore:{p1:입금}}·여덟 겹 배열·여덟 겹 리허설 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무리허설·리허설전·커튼콜없음), 사진 주소 칸(imagePrompter·사진대사·사진리허설),
// 저장본 래퍼(voidEncore·삭제리허설),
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

for(const k of ['loginEncore','seedEncore','authEncore','magicEncore','loginRehearsal','seedRehearsal','authCostume','loginMakeup','seedDirector','magicDirector','loginSpotlight','authSpotlight','credentialEncore','sessionRehearsal',
 '접속리허설','로그인리허설','공유리허설','인증리허설','시드리허설','매직리허설','접속커튼콜','인증커튼콜','공유커튼콜','접속객석','인증객석','접속무대뒤','공유무대뒤','인증무대뒤','접속앙코르','매직앙코르','공유관객']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginEncoreName','authRehearsalName','접속리허설이름','인증커튼콜이름','encoreName','리허설이름','photoEncoreName','사진리허설이름','loginSpotlightName','공유관객이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 리허설 '+V,'인증 커튼콜 '+V,'공유 객석 '+V,'매직 무대뒤 '+V,'접속 앙코르 '+V,'login encore '+V,'seed rehearsal '+V,'auth costume '+V,'magic makeup '+V,'login director '+V,'credential encore '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 리허설 위치','매직 무대뒤 안내','login encore name','login rehearsal guide','인증 커튼콜 안내','리허설 비치 일정 잡음','입금 대사 안내','앙코르 안내 문구','커튼콜 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedDirector','paidDirector','depositDirector','settlementDirector','cashDirector','grossDirector','receivedSpotlight','paidSpotlight','depositSpotlight','settlementSpotlight','receivedApplause','paidApplause',
 '입금앙코르','수금앙코르','받은앙코르','결제앙코르','정산앙코르','현금앙코르','입금관객','수금관객','결제박수','정산박수','입금박수','거래박수']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedDirector:100},{입금앙코르:100},{입금관객:100},{makeup:100},{audience:100},{backstage:100},{앙코르:100},{관객:100},{박수:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 앙코르','앙코르 100만원','앙코르: 100만원','100만원 관객','관객 100만원','박수 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidMonologue','depositMonologue','receivedMonologue','paymentMonologue','입금막간','수금막간','거래막간','결제막간',
 'paymentDialogue','depositDialogue','입금연극','거래연극']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['monologue',{monologue:OLD}],['막간',{막간:OLD}],['dialogue',{dialogue:OLD}],['연극',{연극:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentPlaybill','depositPlaybill','transferPlaybill','receiptPlaybill','입금분장','결제분장','거래분장','수금분장',
 'paymentPlaybillNote','depositPlaybillNote','입금의상','거래의상','paymentUnderstudy','수금의상']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentPrompter','depositPrompter','receiptPrompter','transactionPrompter','입금대사','거래대사','전표대사','수금대사']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['costume',{costume:'p1'}],['대사',{대사:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsEncore','cashRehearsal','moneyCostume','fundsMakeup',
 '자금리허설','돈커튼콜','현금객석','입금무대뒤','수금앙코르','거래관객']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['encoreItems','encoreRows','rehearsalItems','리허설항목','리허설기록','앙코르항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장대사','공사대사','작업대사','sitePrompter','projectPrompter','jobPrompter','casePrompter']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{theatreMoment:NEW},{희곡시점:NEW},{희곡일시:NEW},
 {isTheatre:true},{theatre:true},
 {희곡:true},{status:'희곡'},{status:'희곡완료'},{status:'theatre'},
 {희곡플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['theatreSiteHandle','theatreCasePrompter',
 '희곡된현장핸들','희곡되어진현장핸들','희곡된현장별칭',
 'theatrePrompter','희곡현장대사','희곡된현장대사']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidEncore:['c9']},{cancelEncore:['c9']},{trashRehearsal:['c9']},{removalCostume:['c9']},{deletedMakeup:['c9']},
 {삭제리허설:['c9']},{희곡된리허설:['c9']},{삭제커튼콜:['c9']},{희곡된커튼콜:['c9']},{취소객석:['c9']},{무효무대뒤:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['encore','rehearsal','costume','makeup','audience','backstage','리허설','커튼콜','객석','무대뒤','연출','대본']){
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
 {거래처앙코르:'새업체',대표앙코르:'홍길동',연락앙코르:'010-9999-8888',주소앙코르:'안동시 새길 1'},
 {업체앙코르:'새업체',대표앙코르명:'홍길동',업체연락앙코르:'010-9999-8888',업체사업장앙코르:'안동시 새길 1'},
 {상호관객:'새업체',대표자관객:'홍길동',전화관객:'010-9999-8888',소재관객:'안동시 새길 1'},
 {supplierDirector:'새업체',ownerDirector:'홍길동',phoneDirector:'010-9999-8888',addressDirector:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierEncore',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체리허설',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사커튼콜',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierRehearsal',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체객석',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처무대뒤',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={encore:x};return x};
for(const [label,log] of [
 ['encoreMap',{encore:{p1:base}}],['rehearsalArr',{rehearsal:[base]}],['리허설Map',{리허설:{p1:base}}],['커튼콜Arr',{커튼콜:[base]}],
 ['rowEncore',[{encore:base,meta:{x:1}}]],['rowRehearsal',[{rehearsal:base,meta:{x:1}}]],['row리허설',[{리허설:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleEncoreWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['encoreJson',JSON.stringify({encore:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무리허설','리허설전','커튼콜없음','무리허설상태','리허설전입니다','무리허설 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 앙코르','앙코르 0만원','무리허설','리허설전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imagePrompter','photoPrompter','filePrompter','attachmentPrompter','사진대사','이미지대사','첨부대사','사진리허설','첨부리허설']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['encore','rehearsal','costume','리허설','커튼콜','객석','무대뒤','앙코르']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidEncore','trashRehearsal','deletedMakeup','삭제리허설','삭제커튼콜','취소객석']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'리허설 답사 현장',notes:'앙코르 안내와 리허설 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('리허설 답사 현장')&&js.includes('앙코르 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1362 저장·병합 축 ${n}개 통과`);
