// 전수 65차 저장·병합 축 회귀 (농업 어휘군): 비밀 키 새 접미사
// (loginFurrow·seedHarrow·magicPlough·authSickle·접속고랑·인증이랑·
// 공유두둑·매직모판), 메모 표지(접속 고랑·매직 모판·인증 이랑·
// login furrow·magic harrow), 금액 칸·객체·문자열(receivedGranary·
// grossStorehouse·입금곳간·입금뒤주·{granary:100}·100만원 곳간·
// 곳간 100만원·뒤주 100만원), 날짜·메모·id 칸(paymentSowing·입금파종·
// 입금추수·paymentThreshing·입금모내기·입금볍씨·paymentPaddy·입금논두렁),
// 목록 별칭(fundsHarrow·cashFurrow·입금두둑·자금두둑·furrowItems·
// 고랑항목·고랑기록), 현장 id 칸(현장논두렁·sitePaddy), 삭제 표시
// (갈아엎은시점·갈아엎은일시·isPlowed·status 갈아엎음), 삭제 현장 칸
// (갈아엎은현장핸들·plowedPaddy·삭제현장논두렁), 삭제 래퍼(voidFurrow·
// deletedHarrow·삭제고랑·갈아엎은이랑), 래퍼(furrow·harrow·plough·
// sickle·winnow·고랑·이랑·두둑·모판·쟁기·호미), 업체 칸·래퍼
// (거래처곳간·상호뒤주·supplierGranary·supplierFurrow·업체고랑),
// 기록 컨테이너({furrow:{p1:입금}}·스물 겹 JSON·BOM 열여덟 겹 JSON),
// 빈값 경계(미파종·파종전·추수없음), 사진 주소 칸(imagePaddy·
// 사진논두렁·사진고랑), 저장본 래퍼(voidFurrow·삭제고랑),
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

for(const k of ['loginFurrow','seedFurrow','authFurrow','magicFurrow','loginHarrow','seedHarrow','authPlough','loginPlough','seedSickle','magicSickle','loginWinnow','authWinnow','credentialFurrow','sessionHarrow',
 '접속고랑','로그인고랑','공유고랑','인증고랑','시드고랑','매직고랑','접속이랑','인증이랑','공유이랑','접속두둑','인증두둑','접속모판','공유모판','인증모판','접속쟁기','매직쟁기','공유호미']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginFurrowName','authHarrowName','접속고랑이름','인증이랑이름','furrowName','고랑이름','photoFurrowName','사진고랑이름','loginWinnowName','공유두둑이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 고랑 '+V,'인증 이랑 '+V,'공유 두둑 '+V,'매직 모판 '+V,'접속 쟁기 '+V,'login furrow '+V,'seed harrow '+V,'auth plough '+V,'magic sickle '+V,'login winnow '+V,'credential furrow '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 고랑 위치','매직 모판 안내','login furrow name','login harrow guide','인증 이랑 안내','고랑 도색 일정 잡음','입금 논두렁 안내','곳간 안내 문구','이랑 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedGranary','paidGranary','depositGranary','settlementGranary','cashGranary','grossGranary','receivedStorehouse','paidStorehouse','depositStorehouse','settlementStorehouse',
 '입금곳간','수금곳간','받은곳간','결제곳간','정산곳간','현금곳간','입금뒤주','수금뒤주','결제쌀독','정산쌀독','입금곡간','거래곡간']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedGranary:100},{입금곳간:100},{입금뒤주:100},{granary:100},{storehouse:100},{곳간:100},{뒤주:100},{쌀독:100},{곡간:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 곳간','곳간 100만원','곳간: 100만원','100만원 뒤주','뒤주 100만원','쌀독 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidSowing','depositSowing','receivedSowing','paymentSowing','입금파종','수금파종','거래파종','결제파종',
 'paymentReaping','depositReaping','입금추수','거래추수']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['sowing',{sowing:OLD}],['파종',{파종:OLD}],['reaping',{reaping:OLD}],['추수',{추수:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentThreshing','depositThreshing','transferThreshing','receiptThreshing','입금모내기','결제모내기','거래모내기','수금모내기',
 'paymentThreshingNote','depositThreshingNote','입금볍씨','거래볍씨']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentPaddy','depositPaddy','receiptPaddy','transactionPaddy','입금논두렁','거래논두렁','전표논두렁','수금논두렁']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['paddy',{paddy:'p1'}],['논두렁',{논두렁:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsHarrow','cashFurrow','moneyPlough','fundsSickle',
 '자금두둑','돈두둑','현금두둑','입금두둑','수금모판','거래모판']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['furrowItems','furrowRows','harrowItems','고랑항목','고랑기록','곳간항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장논두렁','공사논두렁','작업논두렁','sitePaddy','projectPaddy','jobPaddy','casePaddy']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{plowedMoment:NEW},{갈아엎은시점:NEW},{갈아엎은일시:NEW},
 {isPlowed:true},{plowed:true},
 {갈아엎음:true},{status:'갈아엎음'},{status:'갈아엎음완료'},{status:'plowed'},
 {갈아엎기플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['plowedSiteHandle','plowedCasePaddy',
 '갈아엎은현장핸들','갈아엎어진현장핸들','갈아엎은현장별칭',
 'plowedPaddy','삭제현장논두렁','지워진현장논두렁']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidFurrow:['c9']},{cancelFurrow:['c9']},{trashHarrow:['c9']},{removalPlough:['c9']},{deletedSickle:['c9']},
 {삭제고랑:['c9']},{갈아엎은고랑:['c9']},{삭제이랑:['c9']},{갈아엎은이랑:['c9']},{취소두둑:['c9']},{무효모판:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['furrow','harrow','plough','sickle','winnow','고랑','이랑','두둑','모판','쟁기','호미']){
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
 {거래처곳간:'새업체',대표곳간:'홍길동',연락곳간:'010-9999-8888',주소곳간:'안동시 새길 1'},
 {업체곳간:'새업체',대표곳간명:'홍길동',업체연락곳간:'010-9999-8888',업체사업장곳간:'안동시 새길 1'},
 {상호뒤주:'새업체',대표자뒤주:'홍길동',전화뒤주:'010-9999-8888',소재뒤주:'안동시 새길 1'},
 {supplierGranary:'새업체',ownerGranary:'홍길동',phoneGranary:'010-9999-8888',addressGranary:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierFurrow',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체고랑',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사이랑',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierHarrow',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체두둑',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처모판',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nest=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=JSON.stringify(x);return x};
for(const [label,log] of [
 ['furrowMap',{furrow:{p1:base}}],['harrowArr',{harrow:[base]}],['고랑Map',{고랑:{p1:base}}],['이랑Arr',{이랑:[base]}],
 ['rowFurrow',[{furrow:base,meta:{x:1}}]],['rowHarrow',[{harrow:base,meta:{x:1}}]],['row고랑',[{고랑:base,meta:{x:1}}]],
 ['vigintupleJson',nest([base],20)],
 ['bomOctodecupleJson',JSON.stringify(String.fromCharCode(0xfeff)+nest([base],17))],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['미파종','파종전','추수없음','미파종상태','파종전입니다','미파종 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 곳간','곳간 0만원','미파종','파종전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imagePaddy','photoPaddy','filePaddy','attachmentPaddy','사진논두렁','이미지논두렁','첨부논두렁','사진고랑','첨부고랑']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['furrow','harrow','plough','고랑','이랑','두둑','모판','쟁기']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidFurrow','trashHarrow','deletedSickle','삭제고랑','삭제이랑','취소두둑']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'고랑 답사 현장',notes:'곳간 안내와 고랑 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('고랑 답사 현장')&&js.includes('곳간 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1172 저장·병합 축 ${n}개 통과`);
