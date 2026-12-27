// 전수 79차 저장·병합 축 회귀 (주방용품 은유 어휘군, 기존 src grep 0건 확인:
// 주걱·채반·믹서·쟁반·숟가락·국그릇·뒤집개·찜기·압력솥·전기밥솥·토스터·커피포트·수세미·고무장갑·앞치마·
// spatula·tongs·blender·tray·bowl·spoon·chopsticks·toaster·steamer·apron·
// dishcloth·sponge·cupboard·mug·fork;
// 냄비·프라이팬·도마·집게·오븐·밥그릇·접시·젓가락·행주·찬장·싱크대·수도꼭지·양념통·
// pot·pan·skillet·colander·oven·plate·whisk·kettle·sink·faucet·ladle·saucepan은 src 기존 사용이라 제외):
// 비밀 키 새 접미사(loginSpatula·seedTongs·magicBlender·authTray·
// 접속주걱·인증채반·공유믹서·매직쟁반),
// 메모 표지(접속 주걱·매직 쟁반·인증 채반·login spatula·magic blender),
// 금액 칸·객체·문자열(receivedChopsticks·grossToaster·입금뒤집개·
// 입금찜기·{tray:100}·100만원 뒤집개·뒤집개 100만원·찜기 100만원),
// 날짜·메모·id 칸(paymentApron·입금전기밥솥·입금토스터·paymentSponge·입금커피포트·
// 입금수세미·paymentMug·입금고무장갑),
// 목록 별칭(fundsSpatula·cashTongs·입금쟁반·자금주걱·spatulaItems·주걱항목·주걱기록),
// 현장 id 칸(현장고무장갑·siteMug),
// 삭제 표시(앞치마시점·앞치마일시·isFork·status 앞치마),
// 삭제 현장 칸(앞치마된현장핸들·forkMug·앞치마현장고무장갑),
// 삭제 래퍼(voidSpatula·deletedTray·삭제주걱·앞치마된채반),
// 래퍼(spatula·tongs·blender·tray·bowl·spoon·주걱·채반·믹서·쟁반·국그릇·숟가락),
// 업체 칸·래퍼(거래처뒤집개·상호찜기·supplierChopsticks·supplierSpatula·업체주걱),
// 기록 컨테이너({spatula:{p1:입금}}·여덟 겹 배열·여덟 겹 주걱 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무주걱·주걱전·채반없음), 사진 주소 칸(imageMug·사진고무장갑·사진주걱),
// 저장본 래퍼(voidSpatula·삭제주걱),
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

for(const k of ['loginSpatula','seedSpatula','authSpatula','magicSpatula','loginTongs','seedTongs','authBlender','loginTray','seedChopsticks','magicChopsticks','loginToaster','authToaster','credentialSpatula','sessionTongs',
 '접속주걱','로그인주걱','공유주걱','인증주걱','시드주걱','매직주걱','접속채반','인증채반','공유채반','접속믹서','인증믹서','접속쟁반','공유쟁반','인증쟁반','접속뒤집개','매직뒤집개','공유찜기']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginSpatulaName','authTongsName','접속주걱이름','인증채반이름','spatulaName','주걱이름','photoSpatulaName','사진주걱이름','loginToasterName','공유찜기이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 주걱 '+V,'인증 채반 '+V,'공유 믹서 '+V,'매직 쟁반 '+V,'접속 뒤집개 '+V,'login spatula '+V,'seed tongs '+V,'auth blender '+V,'magic tray '+V,'login chopsticks '+V,'credential spatula '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 주걱 위치','매직 쟁반 안내','login spatula name','login tongs guide','인증 채반 안내','주걱 도색 일정 잡음','입금 고무장갑 안내','뒤집개 안내 문구','채반 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedChopsticks','paidChopsticks','depositChopsticks','settlementChopsticks','cashChopsticks','grossChopsticks','receivedToaster','paidToaster','depositToaster','settlementToaster','receivedSteamer','paidSteamer',
 '입금뒤집개','수금뒤집개','받은뒤집개','결제뒤집개','정산뒤집개','현금뒤집개','입금찜기','수금찜기','결제압력솥','정산압력솥','입금압력솥','거래압력솥']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedChopsticks:100},{입금뒤집개:100},{입금찜기:100},{tray:100},{bowl:100},{spoon:100},{뒤집개:100},{찜기:100},{압력솥:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 뒤집개','뒤집개 100만원','뒤집개: 100만원','100만원 찜기','찜기 100만원','압력솥 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidApron','depositApron','receivedApron','paymentApron','입금전기밥솥','수금전기밥솥','거래전기밥솥','결제전기밥솥',
 'paymentDishcloth','depositDishcloth','입금토스터','거래토스터']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['apron',{apron:OLD}],['전기밥솥',{전기밥솥:OLD}],['dishcloth',{dishcloth:OLD}],['토스터',{토스터:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentSponge','depositSponge','transferSponge','receiptSponge','입금커피포트','결제커피포트','거래커피포트','수금커피포트',
 'paymentSpongeNote','depositSpongeNote','입금수세미','거래수세미','paymentCupboard','수금수세미']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentMug','depositMug','receiptMug','transactionMug','입금고무장갑','거래고무장갑','전표고무장갑','수금고무장갑']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['blender',{blender:'p1'}],['고무장갑',{고무장갑:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsSpatula','cashTongs','moneyBlender','fundsTray',
 '자금주걱','돈채반','현금믹서','입금쟁반','수금뒤집개','거래찜기']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['spatulaItems','spatulaRows','tongsItems','주걱항목','주걱기록','뒤집개항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장고무장갑','공사고무장갑','작업고무장갑','siteMug','projectMug','jobMug','caseMug']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{forkMoment:NEW},{앞치마시점:NEW},{앞치마일시:NEW},
 {isFork:true},{fork:true},
 {앞치마:true},{status:'앞치마'},{status:'앞치마완료'},{status:'fork'},
 {앞치마플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['forkSiteHandle','forkCaseMug',
 '앞치마된현장핸들','앞치마되어진현장핸들','앞치마된현장별칭',
 'forkMug','앞치마현장고무장갑','앞치마된현장고무장갑']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidSpatula:['c9']},{cancelSpatula:['c9']},{trashTongs:['c9']},{removalBlender:['c9']},{deletedTray:['c9']},
 {삭제주걱:['c9']},{앞치마된주걱:['c9']},{삭제채반:['c9']},{앞치마된채반:['c9']},{취소믹서:['c9']},{무효쟁반:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['spatula','tongs','blender','tray','bowl','spoon','주걱','채반','믹서','쟁반','국그릇','숟가락']){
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
 {거래처뒤집개:'새업체',대표뒤집개:'홍길동',연락뒤집개:'010-9999-8888',주소뒤집개:'안동시 새길 1'},
 {업체뒤집개:'새업체',대표뒤집개명:'홍길동',업체연락뒤집개:'010-9999-8888',업체사업장뒤집개:'안동시 새길 1'},
 {상호찜기:'새업체',대표자찜기:'홍길동',전화찜기:'010-9999-8888',소재찜기:'안동시 새길 1'},
 {supplierChopsticks:'새업체',ownerChopsticks:'홍길동',phoneChopsticks:'010-9999-8888',addressChopsticks:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierSpatula',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체주걱',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사채반',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierTongs',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체믹서',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처쟁반',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={spatula:x};return x};
for(const [label,log] of [
 ['spatulaMap',{spatula:{p1:base}}],['tongsArr',{tongs:[base]}],['주걱Map',{주걱:{p1:base}}],['채반Arr',{채반:[base]}],
 ['rowSpatula',[{spatula:base,meta:{x:1}}]],['rowTongs',[{tongs:base,meta:{x:1}}]],['row주걱',[{주걱:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleSpatulaWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['spatulaJson',JSON.stringify({spatula:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무주걱','주걱전','채반없음','무주걱상태','주걱전입니다','무주걱 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 뒤집개','뒤집개 0만원','무주걱','주걱전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageMug','photoMug','fileMug','attachmentMug','사진고무장갑','이미지고무장갑','첨부고무장갑','사진주걱','첨부주걱']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['spatula','tongs','blender','주걱','채반','믹서','쟁반','뒤집개']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidSpatula','trashTongs','deletedTray','삭제주걱','삭제채반','취소믹서']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'주걱 답사 현장',notes:'뒤집개 안내와 주걱 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('주걱 답사 현장')&&js.includes('뒤집개 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1312 저장·병합 축 ${n}개 통과`);
