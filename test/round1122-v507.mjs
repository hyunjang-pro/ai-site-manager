// 전수 60차 저장·병합 축 회귀 (요리·주방 어휘군): 비밀 키 새 접미사
// (loginLadle·seedSkillet·magicSaucepan·authColander·접속국자·인증프라이팬·
// 공유냄비·접속거품기), 메모 표지(접속 국자·매직 냄비·인증 프라이팬·
// login ladle·magic saucepan), 금액 칸·객체·문자열(receivedBroth·
// grossBroth·입금육수·입금양념·{broth:100}·100만원 육수·육수 100만원·
// 양념 100만원), 날짜·메모·id 칸(paymentBrunch·입금브런치·입금연회·
// paymentRecipe·입금조리법·입금맛보기·paymentChopstick·입금젓가락),
// 목록 별칭(fundsCanteen·cashCanteen·입금구내식당·자금구내식당·
// ladleItems·국자항목·국자기록), 현장 id 칸(현장젓가락·siteChopstick),
// 삭제 표시(상함시점·상함일시·isSpoiled·status 상함),
// 삭제 현장 칸(상함현장핸들·spoiledChopstick·삭제현장젓가락),
// 삭제 래퍼(voidLadle·deletedSkillet·삭제국자·상함프라이팬),
// 래퍼(ladle·skillet·saucepan·colander·국자·프라이팬·냄비·거품기),
// 업체 칸·래퍼(거래처육수·상호육수·supplierBroth·supplierLadle·업체국자),
// 기록 컨테이너({ladle:{p1:입금}}·열네 겹 JSON·BOM 열두 겹 JSON),
// 빈값 경계(미조리·조리전·재료없음·미조리상태·조리전입니다),
// 사진 주소 칸(imageChopstick·사진젓가락·사진육수),
// 저장본 래퍼(voidLadle·삭제국자),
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

for(const k of ['loginLadle','seedLadle','authLadle','magicLadle','loginSkillet','seedSkillet','authSaucepan','loginSaucepan','seedColander','magicColander','loginWhisk','authWhisk','credentialLadle','sessionSkillet','loginKettle','magicKettle',
 '접속국자','로그인국자','공유국자','인증국자','시드국자','매직국자','접속프라이팬','인증프라이팬','공유프라이팬','접속냄비','인증냄비','접속거품기','공유거품기','인증거품기','접속주전자','매직주전자','공유도마']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginLadleName','authSkilletName','접속국자이름','인증프라이팬이름','ladleName','국자이름','photoLadleName','사진국자이름','loginWhiskName','공유냄비이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 국자 '+V,'인증 프라이팬 '+V,'공유 냄비 '+V,'매직 거품기 '+V,'접속 주전자 '+V,'login ladle '+V,'seed skillet '+V,'auth saucepan '+V,'magic colander '+V,'login whisk '+V,'credential ladle '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 국자 위치','매직 냄비 안내','login ladle name','login skillet guide','인증 프라이팬 안내','국자 도색 일정 잡음','입금 젓가락 안내','육수 안내 문구','프라이팬 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedBroth','paidBroth','depositBroth','settlementBroth','cashBroth','grossBroth','receivedMarinade','paidMarinade','depositGarnish','settlementGarnish','receivedDumpling','paidDumpling','receivedNoodle','paidStew',
 '입금육수','수금육수','받은육수','결제육수','정산육수','현금육수','입금양념','수금양념','결제고명','정산고명','입금만두','거래만두','입금국수','정산찌개']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedBroth:100},{입금육수:100},{입금양념:100},{broth:100},{marinade:100},{garnish:100},{dumpling:100},{noodle:100},{stew:100},{육수:100},{양념:100},{고명:100},{만두:100},{국수:100},{찌개:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 육수','육수 100만원','육수: 100만원','100만원 양념','양념 100만원','고명 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidBrunch','depositBrunch','receivedBrunch','paymentBrunch','입금브런치','수금브런치','거래브런치','결제브런치',
 'paymentBanquet','depositBanquet','입금연회','거래연회','입금만찬']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['brunch',{brunch:OLD}],['브런치',{브런치:OLD}],['banquet',{banquet:OLD}],['연회',{연회:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentRecipe','depositRecipe','transferRecipe','receiptRecipe','입금조리법','결제조리법','거래조리법','수금조리법',
 'paymentRecipeNote','depositRecipeNote','입금맛보기','거래맛보기']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentChopstick','depositChopstick','receiptChopstick','transactionChopstick','입금젓가락','거래젓가락','전표젓가락','수금젓가락']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['chopstick',{chopstick:'p1'}],['젓가락',{젓가락:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsCanteen','cashCanteen','moneyCanteen','fundsBistro',
 '자금구내식당','돈구내식당','현금구내식당','입금구내식당','수금분식집','거래분식집']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['ladleItems','ladleRows','skilletItems','국자항목','국자기록','육수항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장젓가락','공사젓가락','작업젓가락','siteChopstick','projectChopstick','jobChopstick','caseChopstick']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{spoiledMoment:NEW},{상함시점:NEW},{상함일시:NEW},
 {isSpoiled:true},{spoiled:true},
 {상함:true},{status:'상함'},{status:'상함완료'},{status:'spoiled'},
 {상함플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['spoiledSiteHandle','spoiledCaseChopstick',
 '상함현장핸들','상한현장핸들','상함현장별칭',
 'spoiledChopstick','삭제현장젓가락','지워진현장젓가락']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidLadle:['c9']},{cancelLadle:['c9']},{trashSkillet:['c9']},{removalSaucepan:['c9']},{deletedColander:['c9']},
 {삭제국자:['c9']},{상함국자:['c9']},{삭제프라이팬:['c9']},{상함프라이팬:['c9']},{취소냄비:['c9']},{무효거품기:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['ladle','skillet','saucepan','colander','whisk','kettle','국자','프라이팬','냄비','거품기','주전자','도마']){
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
 {거래처육수:'새업체',대표육수:'홍길동',연락육수:'010-9999-8888',주소육수:'안동시 새길 1'},
 {업체육수:'새업체',대표육수명:'홍길동',업체연락육수:'010-9999-8888',업체사업장육수:'안동시 새길 1'},
 {상호육수:'새업체',대표자육수:'홍길동',전화육수:'010-9999-8888',소재육수:'안동시 새길 1'},
 {supplierBroth:'새업체',ownerBroth:'홍길동',phoneBroth:'010-9999-8888',addressBroth:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierLadle',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체국자',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사프라이팬',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierSkillet',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체냄비',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처거품기',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nest=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=JSON.stringify(x);return x};
for(const [label,log] of [
 ['ladleMap',{ladle:{p1:base}}],['skilletArr',{skillet:[base]}],['국자Map',{국자:{p1:base}}],['프라이팬Arr',{프라이팬:[base]}],
 ['rowLadle',[{ladle:base,meta:{x:1}}]],['rowSkillet',[{skillet:base,meta:{x:1}}]],['row국자',[{국자:base,meta:{x:1}}]],
 ['quattuordecupleJson',nest([base],14)],
 ['bomDuodecupleJson',JSON.stringify(String.fromCharCode(0xfeff)+nest([base],11))],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['미조리','조리전','재료없음','미조리상태','조리전입니다','미조리 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 육수','육수 0만원','미조리','조리전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageChopstick','photoChopstick','fileChopstick','attachmentChopstick','사진젓가락','이미지젓가락','첨부젓가락','사진육수','첨부육수']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['ladle','skillet','saucepan','국자','프라이팬','냄비','거품기','주전자']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidLadle','trashSkillet','deletedColander','삭제국자','삭제프라이팬','취소냄비']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'국자 답사 현장',notes:'육수 안내와 국자 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('국자 답사 현장')&&js.includes('육수 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1122 저장·병합 축 ${n}개 통과`);
