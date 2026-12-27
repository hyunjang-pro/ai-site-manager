// 전수 72차 저장·병합 축 회귀 (건축·공구 어휘군, 기존 코드 grep 0건 확인:
// 스패너·드라이버·거푸집·대패·서까래·곡괭이·나사·초석·주춧돌·볼트풀림·대들보·
// 회랑·첨탑·펜치·spanner·screwdriver·scaffold·trowel·chisel·blueprint·
// lintelPost·girderBeam·footingBase·unbolted·truss·cornice·parapet·dome·joist):
// 비밀 키 새 접미사(loginSpanner·seedScrewdriver·magicScaffold·authTrowel·
// 접속스패너·인증드라이버·공유거푸집·매직대패),
// 메모 표지(접속 스패너·매직 대패·인증 드라이버·login spanner·magic scaffold),
// 금액 칸·객체·문자열(receivedGirderBeam·grossLintelPost·입금주춧돌·
// 입금초석·{girderBeam:100}·100만원 주춧돌·주춧돌 100만원·초석 100만원),
// 날짜·메모·id 칸(paymentTruss·입금첨탑·입금회랑·paymentParapet·입금곡괭이·
// 입금펜치·paymentJoist·입금나사),
// 목록 별칭(fundsSpanner·cashScrewdriver·입금대패·자금스패너·spannerItems·스패너항목·스패너기록),
// 현장 id 칸(현장나사·siteJoist),
// 삭제 표시(볼트풀림시점·볼트풀림일시·isUnbolted·status 볼트풀림),
// 삭제 현장 칸(볼트풀림된현장핸들·unboltedJoist·볼트풀림현장나사),
// 삭제 래퍼(voidSpanner·deletedTrowel·삭제스패너·볼트풀림된드라이버),
// 래퍼(spanner·screwdriver·scaffold·trowel·chisel·blueprint·스패너·드라이버·거푸집·대패·서까래·대들보),
// 업체 칸·래퍼(거래처주춧돌·상호초석·supplierGirderBeam·supplierSpanner·업체스패너),
// 기록 컨테이너({spanner:{p1:입금}}·여덟 겹 배열·여덟 겹 스패너 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무스패너·스패너전·드라이버없음), 사진 주소 칸(imageJoist·사진나사·사진스패너),
// 저장본 래퍼(voidSpanner·삭제스패너),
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

for(const k of ['loginSpanner','seedSpanner','authSpanner','magicSpanner','loginScrewdriver','seedScrewdriver','authScaffold','loginTrowel','seedGirderBeam','magicGirderBeam','loginLintelPost','authLintelPost','credentialSpanner','sessionScrewdriver',
 '접속스패너','로그인스패너','공유스패너','인증스패너','시드스패너','매직스패너','접속드라이버','인증드라이버','공유드라이버','접속거푸집','인증거푸집','접속대패','공유대패','인증대패','접속주춧돌','매직주춧돌','공유초석']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginSpannerName','authScrewdriverName','접속스패너이름','인증드라이버이름','spannerName','스패너이름','photoSpannerName','사진스패너이름','loginLintelPostName','공유초석이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 스패너 '+V,'인증 드라이버 '+V,'공유 거푸집 '+V,'매직 대패 '+V,'접속 주춧돌 '+V,'login spanner '+V,'seed screwdriver '+V,'auth scaffold '+V,'magic trowel '+V,'login girderbeam '+V,'credential spanner '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 스패너 위치','매직 대패 안내','login spanner name','login screwdriver guide','인증 드라이버 안내','스패너 도색 일정 잡음','입금 나사 안내','주춧돌 안내 문구','드라이버 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedGirderBeam','paidGirderBeam','depositGirderBeam','settlementGirderBeam','cashGirderBeam','grossGirderBeam','receivedLintelPost','paidLintelPost','depositLintelPost','settlementLintelPost','receivedFootingBase','paidFootingBase',
 '입금주춧돌','수금주춧돌','받은주춧돌','결제주춧돌','정산주춧돌','현금주춧돌','입금초석','수금초석','결제대들보','정산대들보','입금대들보','거래대들보']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedGirderBeam:100},{입금주춧돌:100},{입금초석:100},{girderBeam:100},{lintelPost:100},{footingBase:100},{주춧돌:100},{초석:100},{대들보:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 주춧돌','주춧돌 100만원','주춧돌: 100만원','100만원 초석','초석 100만원','대들보 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidTruss','depositTruss','receivedTruss','paymentTruss','입금첨탑','수금첨탑','거래첨탑','결제첨탑',
 'paymentCornice','depositCornice','입금회랑','거래회랑']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['truss',{truss:OLD}],['첨탑',{첨탑:OLD}],['cornice',{cornice:OLD}],['회랑',{회랑:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentParapet','depositParapet','transferParapet','receiptParapet','입금곡괭이','결제곡괭이','거래곡괭이','수금곡괭이',
 'paymentParapetNote','depositParapetNote','입금펜치','거래펜치','paymentDome','수금펜치']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentJoist','depositJoist','receiptJoist','transactionJoist','입금나사','거래나사','전표나사','수금나사']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['joist',{joist:'p1'}],['나사',{나사:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsSpanner','cashScrewdriver','moneyScaffold','fundsTrowel',
 '자금스패너','돈드라이버','현금거푸집','입금대패','수금주춧돌','거래초석']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['spannerItems','spannerRows','screwdriverItems','스패너항목','스패너기록','주춧돌항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장나사','공사나사','작업나사','siteJoist','projectJoist','jobJoist','caseJoist']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{unboltedMoment:NEW},{볼트풀림시점:NEW},{볼트풀림일시:NEW},
 {isUnbolted:true},{unbolted:true},
 {볼트풀림:true},{status:'볼트풀림'},{status:'볼트풀림완료'},{status:'unbolted'},
 {볼트풀림플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['unboltedSiteHandle','unboltedCaseJoist',
 '볼트풀림된현장핸들','볼트풀림되어진현장핸들','볼트풀림된현장별칭',
 'unboltedJoist','볼트풀림현장나사','볼트풀림된현장나사']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidSpanner:['c9']},{cancelSpanner:['c9']},{trashScrewdriver:['c9']},{removalScaffold:['c9']},{deletedTrowel:['c9']},
 {삭제스패너:['c9']},{볼트풀림된스패너:['c9']},{삭제드라이버:['c9']},{볼트풀림된드라이버:['c9']},{취소거푸집:['c9']},{무효대패:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['spanner','screwdriver','scaffold','trowel','chisel','blueprint','스패너','드라이버','거푸집','대패','서까래','대들보']){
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
 {거래처주춧돌:'새업체',대표주춧돌:'홍길동',연락주춧돌:'010-9999-8888',주소주춧돌:'안동시 새길 1'},
 {업체주춧돌:'새업체',대표주춧돌명:'홍길동',업체연락주춧돌:'010-9999-8888',업체사업장주춧돌:'안동시 새길 1'},
 {상호초석:'새업체',대표자초석:'홍길동',전화초석:'010-9999-8888',소재초석:'안동시 새길 1'},
 {supplierGirderBeam:'새업체',ownerGirderBeam:'홍길동',phoneGirderBeam:'010-9999-8888',addressGirderBeam:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierSpanner',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체스패너',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사드라이버',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierScrewdriver',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체거푸집',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처대패',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={spanner:x};return x};
for(const [label,log] of [
 ['spannerMap',{spanner:{p1:base}}],['screwdriverArr',{screwdriver:[base]}],['스패너Map',{스패너:{p1:base}}],['드라이버Arr',{드라이버:[base]}],
 ['rowSpanner',[{spanner:base,meta:{x:1}}]],['rowScrewdriver',[{screwdriver:base,meta:{x:1}}]],['row스패너',[{스패너:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleSpannerWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['spannerJson',JSON.stringify({spanner:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무스패너','스패너전','드라이버없음','무스패너상태','스패너전입니다','무스패너 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 주춧돌','주춧돌 0만원','무스패너','스패너전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageJoist','photoJoist','fileJoist','attachmentJoist','사진나사','이미지나사','첨부나사','사진스패너','첨부스패너']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['spanner','screwdriver','scaffold','스패너','드라이버','거푸집','대패','주춧돌']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidSpanner','trashScrewdriver','deletedTrowel','삭제스패너','삭제드라이버','취소거푸집']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'스패너 답사 현장',notes:'주춧돌 안내와 스패너 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('스패너 답사 현장')&&js.includes('주춧돌 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1242 저장·병합 축 ${n}개 통과`);
