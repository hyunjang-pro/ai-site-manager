// 전수 63차 저장·병합 축 회귀 (광물·보석 어휘군): 비밀 키 새 접미사
// (loginOpal·seedQuartz·magicGarnet·authTopaz·접속오팔·인증석영·
// 공유가넷·접속토파즈), 메모 표지(접속 오팔·매직 가넷·인증 석영·
// login opal·magic quartz), 금액 칸·객체·문자열(receivedLode·
// grossLode·입금광맥·입금금맥·{lode:100}·100만원 광맥·광맥 100만원·
// 금맥 100만원), 날짜·메모·id 칸(paymentFaceting·입금연마·입금세공·
// paymentAssay·입금감정서·입금감정·paymentBezel·입금난집),
// 목록 별칭(fundsMine·cashMine·입금광산·자금광산·
// opalItems·오팔항목·오팔기록), 현장 id 칸(현장난집·siteBezel),
// 삭제 표시(깨짐시점·깨짐일시·isShattered·status 깨짐),
// 삭제 현장 칸(깨진현장핸들·shatteredBezel·삭제현장난집),
// 삭제 래퍼(voidOpal·deletedQuartz·삭제오팔·깨짐석영),
// 래퍼(opal·quartz·garnet·topaz·오팔·석영·가넷·토파즈),
// 업체 칸·래퍼(거래처광맥·상호광맥·supplierLode·supplierOpal·업체오팔),
// 기록 컨테이너({opal:{p1:입금}}·열일곱 겹 JSON·BOM 열다섯 겹 JSON),
// 빈값 경계(미연마·연마전·원석없음·미연마상태·연마전입니다),
// 사진 주소 칸(imageBezel·사진난집·사진광맥),
// 저장본 래퍼(voidOpal·삭제오팔),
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

for(const k of ['loginOpal','seedOpal','authOpal','magicOpal','loginQuartz','seedQuartz','authGarnet','loginGarnet','seedTopaz','magicTopaz','loginJasper','authJasper','credentialOpal','sessionQuartz','loginOnyx','magicOnyx',
 '접속오팔','로그인오팔','공유오팔','인증오팔','시드오팔','매직오팔','접속석영','인증석영','공유석영','접속가넷','인증가넷','접속토파즈','공유토파즈','인증토파즈','접속벽옥','매직벽옥','공유오닉스']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginOpalName','authQuartzName','접속오팔이름','인증석영이름','opalName','오팔이름','photoOpalName','사진오팔이름','loginJasperName','공유가넷이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 오팔 '+V,'인증 석영 '+V,'공유 가넷 '+V,'매직 토파즈 '+V,'접속 벽옥 '+V,'login opal '+V,'seed quartz '+V,'auth garnet '+V,'magic topaz '+V,'login jasper '+V,'credential opal '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 오팔 위치','매직 가넷 안내','login opal name','login quartz guide','인증 석영 안내','오팔 도색 일정 잡음','입금 난집 안내','광맥 안내 문구','석영 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedLode','paidLode','depositLode','settlementLode','cashLode','grossLode','receivedOre','paidOre','depositIngot','settlementIngot','receivedNugget','paidNugget','receivedBullion','paidBullion',
 '입금광맥','수금광맥','받은광맥','결제광맥','정산광맥','현금광맥','입금금맥','수금금맥','결제은맥','정산은맥','입금광석','거래광석','입금주괴','정산주괴']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedLode:100},{입금광맥:100},{입금금맥:100},{lode:100},{ore:100},{ingot:100},{nugget:100},{bullion:100},{광맥:100},{금맥:100},{은맥:100},{광석:100},{주괴:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 광맥','광맥 100만원','광맥: 100만원','100만원 금맥','금맥 100만원','은맥 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidFaceting','depositFaceting','receivedFaceting','paymentFaceting','입금연마','수금연마','거래연마','결제연마',
 'paymentPolishing','depositPolishing','입금세공','거래세공','입금절단']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['faceting',{faceting:OLD}],['연마',{연마:OLD}],['polishing',{polishing:OLD}],['세공',{세공:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentAssay','depositAssay','transferAssay','receiptAssay','입금감정서','결제감정서','거래감정서','수금감정서',
 'paymentAssayNote','depositAssayNote','입금감정','거래감정']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentBezel','depositBezel','receiptBezel','transactionBezel','입금난집','거래난집','전표난집','수금난집']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['bezel',{bezel:'p1'}],['난집',{난집:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsMine','cashMine','moneyMine','fundsQuarry',
 '자금광산','돈광산','현금광산','입금광산','수금채석장','거래채석장']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['opalItems','opalRows','quartzItems','오팔항목','오팔기록','광맥항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장난집','공사난집','작업난집','siteBezel','projectBezel','jobBezel','caseBezel']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{shatteredMoment:NEW},{깨짐시점:NEW},{깨짐일시:NEW},
 {isShattered:true},{shattered:true},
 {깨짐:true},{status:'깨짐'},{status:'깨짐완료'},{status:'shattered'},
 {깨짐플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['shatteredSiteHandle','shatteredCaseBezel',
 '깨진현장핸들','깨져버린현장핸들','깨진현장별칭',
 'shatteredBezel','삭제현장난집','지워진현장난집']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidOpal:['c9']},{cancelOpal:['c9']},{trashQuartz:['c9']},{removalGarnet:['c9']},{deletedTopaz:['c9']},
 {삭제오팔:['c9']},{깨짐오팔:['c9']},{삭제석영:['c9']},{깨짐석영:['c9']},{취소가넷:['c9']},{무효토파즈:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['opal','quartz','garnet','topaz','jasper','onyx','오팔','석영','가넷','토파즈','벽옥','오닉스']){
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
 {거래처광맥:'새업체',대표광맥:'홍길동',연락광맥:'010-9999-8888',주소광맥:'안동시 새길 1'},
 {업체광맥:'새업체',대표광맥명:'홍길동',업체연락광맥:'010-9999-8888',업체사업장광맥:'안동시 새길 1'},
 {상호광맥:'새업체',대표자광맥:'홍길동',전화광맥:'010-9999-8888',소재광맥:'안동시 새길 1'},
 {supplierLode:'새업체',ownerLode:'홍길동',phoneLode:'010-9999-8888',addressLode:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierOpal',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체오팔',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사석영',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierQuartz',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체가넷',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처토파즈',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nest=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=JSON.stringify(x);return x};
for(const [label,log] of [
 ['opalMap',{opal:{p1:base}}],['quartzArr',{quartz:[base]}],['오팔Map',{오팔:{p1:base}}],['석영Arr',{석영:[base]}],
 ['rowOpal',[{opal:base,meta:{x:1}}]],['rowQuartz',[{quartz:base,meta:{x:1}}]],['row오팔',[{오팔:base,meta:{x:1}}]],
 ['septendecupleJson',nest([base],17)],
 ['bomQuindecupleJson',JSON.stringify(String.fromCharCode(0xfeff)+nest([base],14))],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['미연마','연마전','원석없음','미연마상태','연마전입니다','미연마 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 광맥','광맥 0만원','미연마','연마전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageBezel','photoBezel','fileBezel','attachmentBezel','사진난집','이미지난집','첨부난집','사진광맥','첨부광맥']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['opal','quartz','garnet','오팔','석영','가넷','토파즈','벽옥']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidOpal','trashQuartz','deletedTopaz','삭제오팔','삭제석영','취소가넷']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'오팔 답사 현장',notes:'광맥 안내와 오팔 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('오팔 답사 현장')&&js.includes('광맥 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1152 저장·병합 축 ${n}개 통과`);
