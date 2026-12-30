// 전수 97차 저장·병합 축 회귀 (수영·잠수 은유 어휘군, 기존 src/ 전체 grep 0건 확인:
// 스노클·오리발·수경·접영·배영·평영·자유형·킥판·물갈퀴·잠수복·웨트슈트·풀부이·
// 물안경·스타트대·터치패드·수영선수·잠수부·잠긴·가라앉은·swimming·swimmer·snorkel·
// goggles·backstroke·freestyle·breaststroke·kickboard·flippers·wetsuit·pullbuoy·
// sunken·submerged
// (수영·다이빙·잠수·diver·pool·lane 등 src 기존 사용어/부분문자열은 제외·대체)):
// 비밀 키 새 접미사(loginSwimming·seedSwimmer·magicSwimming·authGoggles·loginKickboard·
// 접속스노클·인증오리발·공유수경·매직접영·접속물갈퀴·인증물안경),
// 메모 표지(접속 스노클·매직 접영·인증 오리발·login swimming·magic goggles·login kickboard·접속 물갈퀴),
// 금액 칸·객체·문자열(receivedSwimming·grossSwimming·입금풀부이·
// 입금물갈퀴·{goggles:100}·100만원 풀부이·풀부이 100만원·물갈퀴 100만원),
// 날짜·메모·id 칸(paymentGoggles·입금터치패드·입금웨트슈트·paymentFreestyle·입금물안경·
// 입금잠수복·paymentSwimmer·입금수영선수),
// 목록 별칭(fundsSwimming·cashSwimmer·입금접영·자금스노클·swimmingItems·스노클항목·스노클기록),
// 현장 id 칸(현장수영선수·siteSwimmer),
// 삭제 표시(잠긴시점·잠긴일시·isSunken·status 잠긴),
// 삭제 현장 칸(잠긴현장핸들·sunkenSwimmer·잠긴현장수영선수),
// 삭제 래퍼(voidSwimming·deletedGoggles·삭제스노클·잠긴오리발),
// 래퍼(swimming·swimmer·snorkel·goggles·backstroke·freestyle·breaststroke·kickboard·
// 스노클·오리발·수경·접영·배영·평영·자유형·킥판),
// 업체 칸·래퍼(거래처풀부이·상호물갈퀴·supplierSwimming·supplierSwimmer·업체스노클),
// 기록 컨테이너({swimming:{p1:입금}}·여덟 겹 배열·여덟 겹 swimming 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무오리발·오리발전·수경없음), 사진 주소 칸(imageSwimmer·사진수영선수·사진스노클),
// 저장본 래퍼(voidSwimming·삭제스노클),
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

for(const k of ['loginSwimming','seedSwimming','authSwimming','magicSwimming','loginSwimmer','seedSwimmer','authSnorkel','loginGoggles','seedBackstroke','magicBackstroke','loginFreestyle','authFreestyle','credentialSwimming','sessionSwimmer','loginKickboard','authFlippers',
 '접속스노클','로그인스노클','공유스노클','인증스노클','시드스노클','매직스노클','접속오리발','인증오리발','공유오리발','접속수경','인증수경','접속접영','공유접영','인증접영','접속킥판','매직킥판','공유풀부이','접속물갈퀴','인증물안경']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginSwimmingName','authSwimmerName','접속스노클이름','인증오리발이름','swimmingName','스노클이름','photoSwimmingName','사진스노클이름','loginFreestyleName','공유풀부이이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 스노클 '+V,'인증 오리발 '+V,'공유 수경 '+V,'매직 접영 '+V,'접속 킥판 '+V,'login swimming '+V,'seed swimmer '+V,'auth snorkel '+V,'magic goggles '+V,'login backstroke '+V,'credential swimming '+V,'login kickboard '+V,'접속 물갈퀴 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 스노클 위치','매직 접영 안내','login swimming name','login swimmer guide','인증 오리발 안내','스노클 비치 일정 잡음','입금 수영선수 안내','풀부이 안내 문구','오리발 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedSwimming','paidSwimming','depositSwimming','settlementSwimming','cashSwimming','grossSwimming','receivedSwimmer','paidSwimmer','grossSwimmer','settlementSwimmer','receivedSnorkel','paidSnorkel',
 '입금풀부이','수금풀부이','받은풀부이','결제풀부이','정산풀부이','현금풀부이','입금물갈퀴','수금물갈퀴','결제스타트대','정산스타트대','입금스타트대','거래스타트대']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedSwimming:100},{입금풀부이:100},{입금물갈퀴:100},{goggles:100},{backstroke:100},{freestyle:100},{풀부이:100},{물갈퀴:100},{스타트대:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 풀부이','풀부이 100만원','풀부이: 100만원','100만원 물갈퀴','물갈퀴 100만원','스타트대 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidGoggles','depositGoggles','receivedGoggles','paymentGoggles','입금터치패드','수금터치패드','거래터치패드','결제터치패드',
 'paymentBackstroke','depositBackstroke','입금웨트슈트','거래웨트슈트']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['goggles',{goggles:OLD}],['터치패드',{터치패드:OLD}],['backstroke',{backstroke:OLD}],['웨트슈트',{웨트슈트:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentFreestyle','depositFreestyle','transferFreestyle','receiptFreestyle','입금물안경','결제물안경','거래물안경','수금물안경',
 'paymentFreestyleNote','depositFreestyleNote','입금잠수복','거래잠수복','paymentWetsuit','수금잠수복']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentSwimmer','depositSwimmer','receiptSwimmer','transactionSwimmer','입금수영선수','거래수영선수','전표수영선수','수금수영선수']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['swimmer',{swimmer:'p1'}],['수영선수',{수영선수:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsSwimming','cashSwimmer','moneySnorkel','fundsGoggles',
 '자금스노클','돈오리발','현금수경','입금접영','수금풀부이','거래물갈퀴']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['swimmingItems','swimmingRows','swimmerItems','스노클항목','스노클기록','풀부이항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장수영선수','공사수영선수','작업수영선수','siteSwimmer','projectSwimmer','jobSwimmer','caseSwimmer']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{sunkenMoment:NEW},{잠긴시점:NEW},{잠긴일시:NEW},
 {isSunken:true},{sunken:true},{isSubmerged:true},
 {잠긴:true},{status:'잠긴'},{status:'잠긴완료'},{status:'sunken'},{status:'submerged'},
 {잠긴플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['sunkenSiteHandle','sunkenCaseSwimmer',
 '잠긴된현장핸들','잠긴되어진현장핸들','잠긴현장별칭',
 'sunkenSwimmer','잠긴현장수영선수','잠긴된현장수영선수','가라앉은현장수영선수']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidSwimming:['c9']},{cancelSwimming:['c9']},{trashSwimmer:['c9']},{removalSnorkel:['c9']},{deletedGoggles:['c9']},
 {삭제스노클:['c9']},{잠긴된스노클:['c9']},{삭제오리발:['c9']},{잠긴된오리발:['c9']},{취소수경:['c9']},{무효접영:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['swimming','swimmer','snorkel','goggles','backstroke','freestyle','breaststroke','kickboard','스노클','오리발','수경','접영','배영','평영','자유형','킥판']){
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
 {거래처풀부이:'새업체',대표풀부이:'홍길동',연락풀부이:'010-9999-8888',주소풀부이:'안동시 새길 1'},
 {업체풀부이:'새업체',대표풀부이명:'홍길동',업체연락풀부이:'010-9999-8888',업체사업장풀부이:'안동시 새길 1'},
 {상호물갈퀴:'새업체',대표자물갈퀴:'홍길동',전화물갈퀴:'010-9999-8888',소재물갈퀴:'안동시 새길 1'},
 {supplierSwimming:'새업체',ownerSwimming:'홍길동',phoneSwimming:'010-9999-8888',addressSwimming:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierSwimmer',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체스노클',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사오리발',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierSnorkel',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체수경',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처접영',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={swimming:x};return x};
for(const [label,log] of [
 ['swimmingMap',{swimming:{p1:base}}],['swimmerArr',{swimmer:[base]}],['스노클Map',{스노클:{p1:base}}],['오리발Arr',{오리발:[base]}],
 ['rowSwimming',[{swimming:base,meta:{x:1}}]],['rowSwimmer',[{swimmer:base,meta:{x:1}}]],['row스노클',[{스노클:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleSwimmingWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['swimmingJson',JSON.stringify({swimming:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무오리발','오리발전','수경없음','무오리발상태','오리발전입니다','무오리발 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 풀부이','풀부이 0만원','무오리발','오리발전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageSwimmer','photoSwimmer','fileSwimmer','attachmentSwimmer','사진수영선수','이미지수영선수','첨부수영선수','사진스노클','첨부스노클']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['swimming','swimmer','snorkel','스노클','오리발','수경','접영','풀부이']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidSwimming','trashSwimmer','deletedGoggles','삭제스노클','삭제오리발','취소수경']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'스노클 답사 현장',notes:'풀부이 안내와 스노클 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('스노클 답사 현장')&&js.includes('풀부이 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1492 저장·병합 축 ${n}개 통과`);
