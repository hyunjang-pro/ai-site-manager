// 전수 108차 저장·병합 축 회귀 (신화생물 어휘군, 기존 src/ 전체 grep 0건 확인:
// 유니콘·페가수스·그리핀·피닉스·켄타우로스·미노타우로스·사이렌·스핑크스·히드라·크라켄·
// 석화한·봉인한·griffin·unicorn·pegasus·phoenix·centaur·minotaur·
// siren·sphinx·hydra·petrified·bewitched
// (dragon 등 src 기존 사용어는 제외)):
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

for(const k of ['loginGriffin','seedGriffin','authGriffin','magicGriffin','loginUnicorn','seedUnicorn','authPegasus','loginPhoenix','seedCentaur','magicCentaur','loginMinotaur','authMinotaur','credentialGriffin','sessionUnicorn','loginSphinx','authHydra',
 '접속유니콘','로그인유니콘','공유유니콘','인증유니콘','시드유니콘','매직유니콘','접속페가수스','인증페가수스','공유페가수스','접속그리핀','인증그리핀','접속피닉스','공유피닉스','인증피닉스','접속스핑크스','매직스핑크스','공유히드라','접속크라켄','인증사이렌']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginGriffinName','authUnicornName','접속유니콘이름','인증페가수스이름','griffinName','유니콘이름','photoGriffinName','사진유니콘이름','loginMinotaurName','공유히드라이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 유니콘 '+V,'인증 페가수스 '+V,'공유 그리핀 '+V,'매직 피닉스 '+V,'접속 스핑크스 '+V,'login griffin '+V,'seed unicorn '+V,'auth pegasus '+V,'magic phoenix '+V,'login centaur '+V,'credential griffin '+V,'login sphinx '+V,'접속 크라켄 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 유니콘 위치','매직 피닉스 안내','login griffin name','login unicorn guide','인증 페가수스 안내','유니콘 비치 일정 잡음','입금 크라켄 안내','히드라 안내 문구','페가수스 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedGriffin','paidGriffin','depositGriffin','settlementGriffin','cashGriffin','grossGriffin','receivedUnicorn','paidUnicorn','grossUnicorn','settlementUnicorn','receivedPegasus','paidPegasus',
 '입금히드라','수금히드라','받은히드라','결제히드라','정산히드라','현금히드라','입금크라켄','수금크라켄','결제켄타우로스','정산켄타우로스','입금켄타우로스','거래켄타우로스']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedGriffin:100},{입금히드라:100},{입금크라켄:100},{phoenix:100},{centaur:100},{minotaur:100},{히드라:100},{크라켄:100},{켄타우로스:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 히드라','히드라 100만원','히드라: 100만원','100만원 크라켄','크라켄 100만원','켄타우로스 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidPhoenix','depositPhoenix','receivedPhoenix','paymentPhoenix','입금미노타우로스','수금미노타우로스','거래미노타우로스','결제미노타우로스',
 'paymentCentaur','depositCentaur','입금스핑크스','거래스핑크스']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['phoenix',{phoenix:OLD}],['미노타우로스',{미노타우로스:OLD}],['centaur',{centaur:OLD}],['스핑크스',{스핑크스:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentMinotaur','depositMinotaur','transferMinotaur','receiptMinotaur','입금사이렌','결제사이렌','거래사이렌','수금사이렌',
 'paymentMinotaurNote','depositMinotaurNote','입금히드라','거래히드라','paymentSiren','수금히드라']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentUnicorn','depositUnicorn','receiptUnicorn','transactionUnicorn','입금크라켄','거래크라켄','전표크라켄','수금크라켄']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['unicorn',{unicorn:'p1'}],['크라켄',{크라켄:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsGriffin','cashUnicorn','moneyPegasus','fundsPhoenix',
 '자금유니콘','돈페가수스','현금그리핀','입금피닉스','수금히드라','거래크라켄']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['griffinItems','griffinRows','unicornItems','유니콘항목','유니콘기록','히드라항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장크라켄','공사크라켄','작업크라켄','siteUnicorn','projectUnicorn','jobUnicorn','caseUnicorn']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{petrifiedMoment:NEW},{석화한시점:NEW},{석화한일시:NEW},
 {isPetrified:true},{petrified:true},{isBewitched:true},
 {석화한:true},{status:'석화한'},{status:'석화한완료'},{status:'petrified'},{status:'bewitched'},
 {석화한플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['petrifiedSiteHandle','petrifiedCaseUnicorn',
 '석화한된현장핸들','석화한되어진현장핸들','석화한현장별칭',
 'petrifiedUnicorn','석화한현장크라켄','석화한된현장크라켄','봉인한현장크라켄']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidGriffin:['c9']},{cancelGriffin:['c9']},{trashUnicorn:['c9']},{removalPegasus:['c9']},{deletedPhoenix:['c9']},
 {삭제유니콘:['c9']},{석화한된유니콘:['c9']},{삭제페가수스:['c9']},{석화한된페가수스:['c9']},{취소그리핀:['c9']},{무효피닉스:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['griffin','unicorn','pegasus','phoenix','centaur','minotaur','siren','sphinx','유니콘','페가수스','그리핀','피닉스','켄타우로스','미노타우로스','사이렌','스핑크스']){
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
 {거래처히드라:'새업체',대표히드라:'홍길동',연락히드라:'010-9999-8888',주소히드라:'안동시 새길 1'},
 {업체히드라:'새업체',대표히드라명:'홍길동',업체연락히드라:'010-9999-8888',업체사업장히드라:'안동시 새길 1'},
 {상호크라켄:'새업체',대표자크라켄:'홍길동',전화크라켄:'010-9999-8888',소재크라켄:'안동시 새길 1'},
 {supplierGriffin:'새업체',ownerGriffin:'홍길동',phoneGriffin:'010-9999-8888',addressGriffin:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierUnicorn',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체유니콘',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사페가수스',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierPegasus',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체그리핀',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처피닉스',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={griffin:x};return x};
for(const [label,log] of [
 ['griffinMap',{griffin:{p1:base}}],['unicornArr',{unicorn:[base]}],['유니콘Map',{유니콘:{p1:base}}],['페가수스Arr',{페가수스:[base]}],
 ['rowGriffin',[{griffin:base,meta:{x:1}}]],['rowUnicorn',[{unicorn:base,meta:{x:1}}]],['row유니콘',[{유니콘:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleGriffinWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['griffinJson',JSON.stringify({griffin:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무페가수스','페가수스전','그리핀없음','무페가수스상태','페가수스전입니다','무페가수스 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 히드라','히드라 0만원','무페가수스','페가수스전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageUnicorn','photoUnicorn','fileUnicorn','attachmentUnicorn','사진크라켄','이미지크라켄','첨부크라켄','사진유니콘','첨부유니콘']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['griffin','unicorn','pegasus','유니콘','페가수스','그리핀','피닉스','히드라']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidGriffin','trashUnicorn','deletedPhoenix','삭제유니콘','삭제페가수스','취소그리핀']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'유니콘 답사 현장',notes:'히드라 안내와 유니콘 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('유니콘 답사 현장')&&js.includes('히드라 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1602 저장·병합 축 ${n}개 통과`);
