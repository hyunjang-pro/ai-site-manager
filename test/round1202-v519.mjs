// 전수 68차 저장·병합 축 회귀 (산악·지형 어휘군): 비밀 키 새 접미사
// (loginSummit·seedPeak·magicGlacier·authAvalanche·접속산정·인증봉우리·
// 공유빙하·매직협곡), 메모 표지(접속 산정·매직 협곡·인증 봉우리·
// login summit·magic glacier), 금액 칸·객체·문자열(receivedCrevasse·
// grossMoraine·입금빙열·입금빙퇴·{crevasse:100}·100만원 빙열·
// 빙열 100만원·빙퇴 100만원), 날짜·메모·id 칸(paymentBasecamp·입금베이스캠프·
// 입금비박·paymentCairn·입금돌탑·입금표지석·paymentSaddle·입금안부),
// 목록 별칭(fundsSummit·cashPeak·입금협곡·자금산정·summitItems·
// 산정항목·산정기록), 현장 id 칸(현장안부·siteSaddle), 삭제 표시
// (무너진시점·무너진일시·isCrumbled·status 무너짐), 삭제 현장 칸
// (무너진현장핸들·crumbledSaddle·삭제현장안부), 삭제 래퍼(voidSummit·
// deletedGlacier·삭제산정·무너진봉우리), 래퍼(summit·peak·glacier·
// avalanche·canyon·plateau·산정·봉우리·빙하·협곡·고원·분지), 업체 칸·래퍼
// (거래처빙열·상호빙퇴·supplierCrevasse·supplierSummit·업체산정),
// 기록 컨테이너({summit:{p1:입금}}·스물다섯 겹 JSON·BOM 스물한 겹 JSON),
// 빈값 경계(무빙하·빙하전·산정없음), 사진 주소 칸(imageSaddle·
// 사진안부·사진산정), 저장본 래퍼(voidSummit·삭제산정),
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

for(const k of ['loginSummit','seedSummit','authSummit','magicSummit','loginPeak','seedPeak','authGlacier','loginAvalanche','seedCanyon','magicCanyon','loginPlateau','authPlateau','credentialSummit','sessionPeak',
 '접속산정','로그인산정','공유산정','인증산정','시드산정','매직산정','접속봉우리','인증봉우리','공유봉우리','접속빙하','인증빙하','접속협곡','공유협곡','인증협곡','접속고원','매직고원','공유분지']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginSummitName','authPeakName','접속산정이름','인증봉우리이름','summitName','산정이름','photoSummitName','사진산정이름','loginPlateauName','공유분지이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 산정 '+V,'인증 봉우리 '+V,'공유 빙하 '+V,'매직 협곡 '+V,'접속 고원 '+V,'login summit '+V,'seed peak '+V,'auth glacier '+V,'magic avalanche '+V,'login plateau '+V,'credential summit '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 산정 위치','매직 협곡 안내','login summit name','login peak guide','인증 봉우리 안내','산정 도색 일정 잡음','입금 안부 안내','빙열 안내 문구','봉우리 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedCrevasse','paidCrevasse','depositCrevasse','settlementCrevasse','cashCrevasse','grossCrevasse','receivedMoraine','paidMoraine','depositMoraine','settlementMoraine','receivedTalus','paidTalus',
 '입금빙열','수금빙열','받은빙열','결제빙열','정산빙열','현금빙열','입금빙퇴','수금빙퇴','결제너덜','정산너덜','입금너덜','거래너덜']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedCrevasse:100},{입금빙열:100},{입금빙퇴:100},{crevasse:100},{moraine:100},{talus:100},{빙열:100},{빙퇴:100},{너덜:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 빙열','빙열 100만원','빙열: 100만원','100만원 빙퇴','빙퇴 100만원','너덜 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidBasecamp','depositBasecamp','receivedBasecamp','paymentBasecamp','입금베이스캠프','수금베이스캠프','거래베이스캠프','결제베이스캠프',
 'paymentBivouac','depositBivouac','입금비박','거래비박']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['basecamp',{basecamp:OLD}],['베이스캠프',{베이스캠프:OLD}],['bivouac',{bivouac:OLD}],['비박',{비박:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentCairn','depositCairn','transferCairn','receiptCairn','입금돌탑','결제돌탑','거래돌탑','수금돌탑',
 'paymentCairnNote','depositCairnNote','입금표지석','거래표지석','paymentTrailmark','수금표지석']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentSaddle','depositSaddle','receiptSaddle','transactionSaddle','입금안부','거래안부','전표안부','수금안부']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['saddle',{saddle:'p1'}],['안부',{안부:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsSummit','cashPeak','moneyGlacier','fundsAvalanche',
 '자금산정','돈봉우리','현금빙하','입금협곡','수금고원','거래분지']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['summitItems','summitRows','peakItems','산정항목','산정기록','빙열항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장안부','공사안부','작업안부','siteSaddle','projectSaddle','jobSaddle','caseSaddle']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{crumbledMoment:NEW},{무너진시점:NEW},{무너진일시:NEW},
 {isCrumbled:true},{crumbled:true},
 {무너짐:true},{status:'무너짐'},{status:'무너짐완료'},{status:'crumbled'},
 {무너지기플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['crumbledSiteHandle','crumbledCaseSaddle',
 '무너진현장핸들','무너져진현장핸들','무너진현장별칭',
 'crumbledSaddle','삭제현장안부','지워진현장안부']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidSummit:['c9']},{cancelSummit:['c9']},{trashPeak:['c9']},{removalGlacier:['c9']},{deletedAvalanche:['c9']},
 {삭제산정:['c9']},{무너진산정:['c9']},{삭제봉우리:['c9']},{무너진봉우리:['c9']},{취소빙하:['c9']},{무효협곡:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['summit','peak','glacier','avalanche','canyon','plateau','산정','봉우리','빙하','협곡','고원','분지']){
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
 {거래처빙열:'새업체',대표빙열:'홍길동',연락빙열:'010-9999-8888',주소빙열:'안동시 새길 1'},
 {업체빙열:'새업체',대표빙열명:'홍길동',업체연락빙열:'010-9999-8888',업체사업장빙열:'안동시 새길 1'},
 {상호빙퇴:'새업체',대표자빙퇴:'홍길동',전화빙퇴:'010-9999-8888',소재빙퇴:'안동시 새길 1'},
 {supplierCrevasse:'새업체',ownerCrevasse:'홍길동',phoneCrevasse:'010-9999-8888',addressCrevasse:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierSummit',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체산정',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사봉우리',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierPeak',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체빙하',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처협곡',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nest=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=JSON.stringify(x);return x};
for(const [label,log] of [
 ['summitMap',{summit:{p1:base}}],['peakArr',{peak:[base]}],['산정Map',{산정:{p1:base}}],['봉우리Arr',{봉우리:[base]}],
 ['rowSummit',[{summit:base,meta:{x:1}}]],['rowPeak',[{peak:base,meta:{x:1}}]],['row산정',[{산정:base,meta:{x:1}}]],
 ['vigintiquintupleJson',nest([base],25)],
 ['bomVigintiunupleJson',JSON.stringify(String.fromCharCode(0xfeff)+nest([base],21))],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무빙하','빙하전','산정없음','무빙하상태','빙하전입니다','무빙하 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 빙열','빙열 0만원','무빙하','빙하전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageSaddle','photoSaddle','fileSaddle','attachmentSaddle','사진안부','이미지안부','첨부안부','사진산정','첨부산정']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['summit','peak','glacier','산정','봉우리','빙하','협곡','고원']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidSummit','trashPeak','deletedAvalanche','삭제산정','삭제봉우리','취소빙하']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'산정 답사 현장',notes:'빙열 안내와 산정 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('산정 답사 현장')&&js.includes('빙열 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1202 저장·병합 축 ${n}개 통과`);
