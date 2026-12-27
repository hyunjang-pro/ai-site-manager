// 전수 66차 저장·병합 축 회귀 (직조 어휘군): 비밀 키 새 접미사
// (loginHeddle·seedWarp·magicShuttle·authSkein·접속베틀·인증날실·
// 공유씨실·매직실꾸리), 메모 표지(접속 베틀·매직 실꾸리·인증 날실·
// login heddle·magic shuttle), 금액 칸·객체·문자열(receivedPannier·
// grossCreel·입금광주리·입금삼태기·{pannier:100}·100만원 광주리·
// 광주리 100만원·삼태기 100만원), 날짜·메모·id 칸(paymentWeaving·입금길쌈·
// 입금실잣기·paymentDyeing·입금염색·입금쪽염·paymentBobbin·입금실타래),
// 목록 별칭(fundsWarp·cashHeddle·입금씨실·자금씨실·heddleItems·
// 베틀항목·베틀기록), 현장 id 칸(현장실타래·siteBobbin), 삭제 표시
// (풀어헤친시점·풀어헤친일시·isUnraveled·status 풀어헤침), 삭제 현장 칸
// (풀어헤친현장핸들·unraveledBobbin·삭제현장실타래), 삭제 래퍼(voidHeddle·
// deletedWarp·삭제베틀·풀어헤친날실), 래퍼(heddle·warp·weft·shuttle·
// skein·spindle·베틀·날실·씨실·실꾸리·명주·삼베), 업체 칸·래퍼
// (거래처광주리·상호삼태기·supplierPannier·supplierHeddle·업체베틀),
// 기록 컨테이너({heddle:{p1:입금}}·스물한 겹 JSON·BOM 열아홉 겹 JSON),
// 빈값 경계(미염색·염색전·길쌈없음), 사진 주소 칸(imageBobbin·
// 사진실타래·사진베틀), 저장본 래퍼(voidHeddle·삭제베틀),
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

for(const k of ['loginHeddle','seedHeddle','authHeddle','magicHeddle','loginWarp','seedWarp','authWeft','loginShuttle','seedSkein','magicSkein','loginSpindle','authSpindle','credentialHeddle','sessionWarp',
 '접속베틀','로그인베틀','공유베틀','인증베틀','시드베틀','매직베틀','접속날실','인증날실','공유날실','접속씨실','인증씨실','접속실꾸리','공유실꾸리','인증실꾸리','접속명주','매직명주','공유삼베']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginHeddleName','authWarpName','접속베틀이름','인증날실이름','heddleName','베틀이름','photoHeddleName','사진베틀이름','loginSpindleName','공유씨실이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 베틀 '+V,'인증 날실 '+V,'공유 씨실 '+V,'매직 실꾸리 '+V,'접속 명주 '+V,'login heddle '+V,'seed warp '+V,'auth weft '+V,'magic shuttle '+V,'login spindle '+V,'credential heddle '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 베틀 위치','매직 실꾸리 안내','login heddle name','login warp guide','인증 날실 안내','베틀 도색 일정 잡음','입금 실타래 안내','광주리 안내 문구','날실 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedPannier','paidPannier','depositPannier','settlementPannier','cashPannier','grossPannier','receivedCreel','paidCreel','depositCreel','settlementCreel','receivedTrug','paidTrug',
 '입금광주리','수금광주리','받은광주리','결제광주리','정산광주리','현금광주리','입금삼태기','수금삼태기','결제망태기','정산망태기','입금망태기','거래망태기']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedPannier:100},{입금광주리:100},{입금삼태기:100},{pannier:100},{creel:100},{trug:100},{광주리:100},{삼태기:100},{망태기:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 광주리','광주리 100만원','광주리: 100만원','100만원 삼태기','삼태기 100만원','망태기 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidWeaving','depositWeaving','receivedWeaving','paymentWeaving','입금길쌈','수금길쌈','거래길쌈','결제길쌈',
 'paymentSpinning','depositSpinning','입금실잣기','거래실잣기']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['weaving',{weaving:OLD}],['길쌈',{길쌈:OLD}],['spinning',{spinning:OLD}],['실잣기',{실잣기:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentDyeing','depositDyeing','transferDyeing','receiptDyeing','입금염색','결제염색','거래염색','수금염색',
 'paymentDyeingNote','depositDyeingNote','입금쪽염','거래쪽염','paymentMordant','입금염료']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentBobbin','depositBobbin','receiptBobbin','transactionBobbin','입금실타래','거래실타래','전표실타래','수금실타래']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['bobbin',{bobbin:'p1'}],['실타래',{실타래:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsWarp','cashHeddle','moneyWeft','fundsSkein',
 '자금씨실','돈씨실','현금씨실','입금씨실','수금실꾸리','거래실꾸리']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['heddleItems','heddleRows','warpItems','베틀항목','베틀기록','광주리항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장실타래','공사실타래','작업실타래','siteBobbin','projectBobbin','jobBobbin','caseBobbin']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{unraveledMoment:NEW},{풀어헤친시점:NEW},{풀어헤친일시:NEW},
 {isUnraveled:true},{unraveled:true},
 {풀어헤침:true},{status:'풀어헤침'},{status:'풀어헤침완료'},{status:'unraveled'},
 {풀어헤치기플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['unraveledSiteHandle','unraveledCaseBobbin',
 '풀어헤친현장핸들','풀어헤쳐진현장핸들','풀어헤친현장별칭',
 'unraveledBobbin','삭제현장실타래','지워진현장실타래']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidHeddle:['c9']},{cancelHeddle:['c9']},{trashWarp:['c9']},{removalWeft:['c9']},{deletedSkein:['c9']},
 {삭제베틀:['c9']},{풀어헤친베틀:['c9']},{삭제날실:['c9']},{풀어헤친날실:['c9']},{취소씨실:['c9']},{무효실꾸리:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['heddle','warp','weft','shuttle','skein','spindle','베틀','날실','씨실','실꾸리','명주','삼베']){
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
 {거래처광주리:'새업체',대표광주리:'홍길동',연락광주리:'010-9999-8888',주소광주리:'안동시 새길 1'},
 {업체광주리:'새업체',대표광주리명:'홍길동',업체연락광주리:'010-9999-8888',업체사업장광주리:'안동시 새길 1'},
 {상호삼태기:'새업체',대표자삼태기:'홍길동',전화삼태기:'010-9999-8888',소재삼태기:'안동시 새길 1'},
 {supplierPannier:'새업체',ownerPannier:'홍길동',phonePannier:'010-9999-8888',addressPannier:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierHeddle',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체베틀',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사날실',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierWarp',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체씨실',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처실꾸리',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nest=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=JSON.stringify(x);return x};
for(const [label,log] of [
 ['heddleMap',{heddle:{p1:base}}],['warpArr',{warp:[base]}],['베틀Map',{베틀:{p1:base}}],['날실Arr',{날실:[base]}],
 ['rowHeddle',[{heddle:base,meta:{x:1}}]],['rowWarp',[{warp:base,meta:{x:1}}]],['row베틀',[{베틀:base,meta:{x:1}}]],
 ['vigintiunupleJson',nest([base],21)],
 ['bomNovemdecupleJson',JSON.stringify(String.fromCharCode(0xfeff)+nest([base],18))],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['미염색','염색전','길쌈없음','미염색상태','염색전입니다','미염색 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 광주리','광주리 0만원','미염색','염색전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageBobbin','photoBobbin','fileBobbin','attachmentBobbin','사진실타래','이미지실타래','첨부실타래','사진베틀','첨부베틀']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['heddle','warp','weft','베틀','날실','씨실','실꾸리','명주']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidHeddle','trashWarp','deletedSkein','삭제베틀','삭제날실','취소씨실']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'베틀 답사 현장',notes:'광주리 안내와 베틀 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('베틀 답사 현장')&&js.includes('광주리 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1182 저장·병합 축 ${n}개 통과`);
