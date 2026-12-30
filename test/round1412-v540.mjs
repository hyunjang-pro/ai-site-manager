// 전수 89차 저장·병합 축 회귀 (선박·항해 은유 어휘군, 기존 src/ 전체 grep 0건 확인:
// 선장·선체·닻줄·뱃고동·키잡이·조타실·페리·요트·쾌속선·정박·계류·등대지기·갑판장·항차번호·좌초·
// captain·hull·anchorline·foghorn·helmsman·wheelhouse·ferry·yacht·speedboat·
// berthing·mooring·lighthousekeeper·deckhand·voyagecode·grounding;
// 선원·돛·항구·부두·방파제·선착장·선수·항해·출항·입항·돛대·어선·전함·보트·카약·항로·수로·해협·
// 파도·조류·밀물·썰물·deck·cabin·sail·harbor·pier·dock·bow·voyage·departure·rope·mast·raft·
// carrier·boat·kayak·strait·tide·wave·current와 사용済 닻은 src 기존 사용이라 제외·대체):
// 비밀 키 새 접미사(loginCaptain·seedHull·magicAnchorline·authFoghorn·
// 접속선장·인증선체·공유닻줄·매직뱃고동),
// 메모 표지(접속 선장·매직 뱃고동·인증 선체·login captain·magic anchorline),
// 금액 칸·객체·문자열(receivedFerry·grossYacht·입금페리·
// 입금요트·{foghorn:100}·100만원 페리·페리 100만원·요트 100만원),
// 날짜·메모·id 칸(paymentBerthing·입금정박·입금계류·paymentLighthousekeeper·입금등대지기·
// 입금갑판장·paymentVoyagecode·입금항차번호),
// 목록 별칭(fundsCaptain·cashHull·입금뱃고동·자금선장·captainItems·선장항목·선장기록),
// 현장 id 칸(현장항차번호·siteVoyagecode),
// 삭제 표시(좌초시점·좌초일시·isGrounding·status 좌초),
// 삭제 현장 칸(좌초된현장핸들·groundingVoyagecode·좌초현장항차번호),
// 삭제 래퍼(voidCaptain·deletedFoghorn·삭제선장·좌초된선체),
// 래퍼(captain·hull·anchorline·foghorn·helmsman·wheelhouse·선장·선체·닻줄·뱃고동·키잡이·조타실),
// 업체 칸·래퍼(거래처페리·상호요트·supplierFerry·supplierCaptain·업체선장),
// 기록 컨테이너({captain:{p1:입금}}·여덟 겹 배열·여덟 겹 captain 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무선장·선장전·선체없음), 사진 주소 칸(imageVoyagecode·사진항차번호·사진선장),
// 저장본 래퍼(voidCaptain·삭제선장),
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

for(const k of ['loginCaptain','seedCaptain','authCaptain','magicCaptain','loginHull','seedHull','authAnchorline','loginFoghorn','seedFerry','magicFerry','loginYacht','authYacht','credentialCaptain','sessionHull',
 '접속선장','로그인선장','공유선장','인증선장','시드선장','매직선장','접속선체','인증선체','공유선체','접속닻줄','인증닻줄','접속뱃고동','공유뱃고동','인증뱃고동','접속페리','매직페리','공유요트']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginCaptainName','authHullName','접속선장이름','인증선체이름','captainName','선장이름','photoCaptainName','사진선장이름','loginYachtName','공유요트이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 선장 '+V,'인증 선체 '+V,'공유 닻줄 '+V,'매직 뱃고동 '+V,'접속 페리 '+V,'login captain '+V,'seed hull '+V,'auth anchorline '+V,'magic foghorn '+V,'login ferry '+V,'credential captain '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 선장 위치','매직 뱃고동 안내','login captain name','login hull guide','인증 선체 안내','선장 비치 일정 잡음','입금 항차번호 안내','페리 안내 문구','선체 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedFerry','paidFerry','depositFerry','settlementFerry','cashFerry','grossFerry','receivedYacht','paidYacht','depositYacht','settlementYacht','receivedSpeedboat','paidSpeedboat',
 '입금페리','수금페리','받은페리','결제페리','정산페리','현금페리','입금요트','수금요트','결제쾌속선','정산쾌속선','입금쾌속선','거래쾌속선']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedFerry:100},{입금페리:100},{입금요트:100},{foghorn:100},{helmsman:100},{wheelhouse:100},{페리:100},{요트:100},{쾌속선:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 페리','페리 100만원','페리: 100만원','100만원 요트','요트 100만원','쾌속선 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidBerthing','depositBerthing','receivedBerthing','paymentBerthing','입금정박','수금정박','거래정박','결제정박',
 'paymentMooring','depositMooring','입금계류','거래계류']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['berthing',{berthing:OLD}],['정박',{정박:OLD}],['mooring',{mooring:OLD}],['계류',{계류:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentLighthousekeeper','depositLighthousekeeper','transferLighthousekeeper','receiptLighthousekeeper','입금등대지기','결제등대지기','거래등대지기','수금등대지기',
 'paymentLighthousekeeperNote','depositLighthousekeeperNote','입금갑판장','거래갑판장','paymentDeckhand','수금갑판장']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentVoyagecode','depositVoyagecode','receiptVoyagecode','transactionVoyagecode','입금항차번호','거래항차번호','전표항차번호','수금항차번호']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['anchorline',{anchorline:'p1'}],['항차번호',{항차번호:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsCaptain','cashHull','moneyAnchorline','fundsFoghorn',
 '자금선장','돈선체','현금닻줄','입금뱃고동','수금페리','거래요트']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['captainItems','captainRows','hullItems','선장항목','선장기록','페리항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장항차번호','공사항차번호','작업항차번호','siteVoyagecode','projectVoyagecode','jobVoyagecode','caseVoyagecode']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{groundingMoment:NEW},{좌초시점:NEW},{좌초일시:NEW},
 {isGrounding:true},{grounding:true},
 {좌초:true},{status:'좌초'},{status:'좌초완료'},{status:'grounding'},
 {좌초플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['groundingSiteHandle','groundingCaseVoyagecode',
 '좌초된현장핸들','좌초되어진현장핸들','좌초된현장별칭',
 'groundingVoyagecode','좌초현장항차번호','좌초된현장항차번호']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidCaptain:['c9']},{cancelCaptain:['c9']},{trashHull:['c9']},{removalAnchorline:['c9']},{deletedFoghorn:['c9']},
 {삭제선장:['c9']},{좌초된선장:['c9']},{삭제선체:['c9']},{좌초된선체:['c9']},{취소닻줄:['c9']},{무효뱃고동:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['captain','hull','anchorline','foghorn','helmsman','wheelhouse','선장','선체','닻줄','뱃고동','키잡이','조타실']){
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
 {거래처페리:'새업체',대표페리:'홍길동',연락페리:'010-9999-8888',주소페리:'안동시 새길 1'},
 {업체페리:'새업체',대표페리명:'홍길동',업체연락페리:'010-9999-8888',업체사업장페리:'안동시 새길 1'},
 {상호요트:'새업체',대표자요트:'홍길동',전화요트:'010-9999-8888',소재요트:'안동시 새길 1'},
 {supplierFerry:'새업체',ownerFerry:'홍길동',phoneFerry:'010-9999-8888',addressFerry:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierCaptain',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체선장',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사선체',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierHull',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체닻줄',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처뱃고동',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={captain:x};return x};
for(const [label,log] of [
 ['captainMap',{captain:{p1:base}}],['hullArr',{hull:[base]}],['선장Map',{선장:{p1:base}}],['선체Arr',{선체:[base]}],
 ['rowCaptain',[{captain:base,meta:{x:1}}]],['rowHull',[{hull:base,meta:{x:1}}]],['row선장',[{선장:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleCaptainWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['captainJson',JSON.stringify({captain:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무선장','선장전','선체없음','무선장상태','선장전입니다','무선장 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 페리','페리 0만원','무선장','선장전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageVoyagecode','photoVoyagecode','fileVoyagecode','attachmentVoyagecode','사진항차번호','이미지항차번호','첨부항차번호','사진선장','첨부선장']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['captain','hull','anchorline','선장','선체','닻줄','뱃고동','페리']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidCaptain','trashHull','deletedFoghorn','삭제선장','삭제선체','취소닻줄']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'선장 답사 현장',notes:'페리 안내와 선장 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('선장 답사 현장')&&js.includes('페리 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1412 저장·병합 축 ${n}개 통과`);
