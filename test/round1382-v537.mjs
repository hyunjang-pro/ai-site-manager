// 전수 86차 저장·병합 축 회귀 (병원·의료 은유 어휘군, 기존 src/ 전체 grep 0건 확인:
// 청진기·체온계·붕대·병실·수술·회진·백신·마취·소독·병동·응급실·간호사·혈압·맥박·부목·
// stethoscope·thermometer·syringe·bandage·bloodpressure·pulse·prescription·diagnosis·vaccine·inpatient·surgery·doctor·nurse·anesthesia·splint;
// 진료·처방·검사·약국·주사·입원·퇴원·환자·의사·clinic·ward·discharge·patient·hospital·treatment는
// src 기존 사용이라 제외·대체):
// 비밀 키 새 접미사(loginStethoscope·seedThermometer·magicSyringe·authBandage·
// 접속청진기·인증체온계·공유붕대·매직병실),
// 메모 표지(접속 청진기·매직 병실·인증 체온계·login stethoscope·magic syringe),
// 금액 칸·객체·문자열(receivedPrescription·grossDiagnosis·입금백신·
// 입금마취·{bandage:100}·100만원 백신·백신 100만원·마취 100만원),
// 날짜·메모·id 칸(paymentInpatient·입금병동·입금응급실·paymentDoctor·입금간호사·
// 입금혈압·paymentAnesthesia·입금맥박),
// 목록 별칭(fundsStethoscope·cashThermometer·입금병실·자금청진기·stethoscopeItems·청진기항목·청진기기록),
// 현장 id 칸(현장맥박·siteAnesthesia),
// 삭제 표시(부목시점·부목일시·isSplint·status 부목),
// 삭제 현장 칸(부목된현장핸들·splintAnesthesia·부목현장맥박),
// 삭제 래퍼(voidStethoscope·deletedBandage·삭제청진기·부목된체온계),
// 래퍼(stethoscope·thermometer·syringe·bandage·bloodpressure·pulse·청진기·체온계·붕대·병실·수술·회진),
// 업체 칸·래퍼(거래처백신·상호마취·supplierPrescription·supplierStethoscope·업체청진기),
// 기록 컨테이너({stethoscope:{p1:입금}}·여덟 겹 배열·여덟 겹 stethoscope 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무청진기·청진기전·체온계없음), 사진 주소 칸(imageAnesthesia·사진맥박·사진청진기),
// 저장본 래퍼(voidStethoscope·삭제청진기),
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

for(const k of ['loginStethoscope','seedStethoscope','authStethoscope','magicStethoscope','loginThermometer','seedThermometer','authSyringe','loginBandage','seedPrescription','magicPrescription','loginDiagnosis','authDiagnosis','credentialStethoscope','sessionThermometer',
 '접속청진기','로그인청진기','공유청진기','인증청진기','시드청진기','매직청진기','접속체온계','인증체온계','공유체온계','접속붕대','인증붕대','접속병실','공유병실','인증병실','접속백신','매직백신','공유마취']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginStethoscopeName','authThermometerName','접속청진기이름','인증체온계이름','stethoscopeName','청진기이름','photoStethoscopeName','사진청진기이름','loginDiagnosisName','공유마취이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 청진기 '+V,'인증 체온계 '+V,'공유 붕대 '+V,'매직 병실 '+V,'접속 백신 '+V,'login stethoscope '+V,'seed thermometer '+V,'auth syringe '+V,'magic bandage '+V,'login prescription '+V,'credential stethoscope '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 청진기 위치','매직 병실 안내','login stethoscope name','login thermometer guide','인증 체온계 안내','청진기 비치 일정 잡음','입금 맥박 안내','백신 안내 문구','체온계 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedPrescription','paidPrescription','depositPrescription','settlementPrescription','cashPrescription','grossPrescription','receivedDiagnosis','paidDiagnosis','depositDiagnosis','settlementDiagnosis','receivedVaccine','paidVaccine',
 '입금백신','수금백신','받은백신','결제백신','정산백신','현금백신','입금마취','수금마취','결제소독','정산소독','입금소독','거래소독']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedPrescription:100},{입금백신:100},{입금마취:100},{bandage:100},{bloodpressure:100},{pulse:100},{백신:100},{마취:100},{소독:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 백신','백신 100만원','백신: 100만원','100만원 마취','마취 100만원','소독 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidInpatient','depositInpatient','receivedInpatient','paymentInpatient','입금병동','수금병동','거래병동','결제병동',
 'paymentSurgery','depositSurgery','입금응급실','거래응급실']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['inpatient',{inpatient:OLD}],['병동',{병동:OLD}],['surgery',{surgery:OLD}],['응급실',{응급실:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentDoctor','depositDoctor','transferDoctor','receiptDoctor','입금간호사','결제간호사','거래간호사','수금간호사',
 'paymentDoctorNote','depositDoctorNote','입금혈압','거래혈압','paymentNurse','수금혈압']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentAnesthesia','depositAnesthesia','receiptAnesthesia','transactionAnesthesia','입금맥박','거래맥박','전표맥박','수금맥박']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['syringe',{syringe:'p1'}],['맥박',{맥박:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsStethoscope','cashThermometer','moneySyringe','fundsBandage',
 '자금청진기','돈체온계','현금붕대','입금병실','수금백신','거래마취']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['stethoscopeItems','stethoscopeRows','thermometerItems','청진기항목','청진기기록','백신항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장맥박','공사맥박','작업맥박','siteAnesthesia','projectAnesthesia','jobAnesthesia','caseAnesthesia']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{splintMoment:NEW},{부목시점:NEW},{부목일시:NEW},
 {isSplint:true},{splint:true},
 {부목:true},{status:'부목'},{status:'부목완료'},{status:'splint'},
 {부목플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['splintSiteHandle','splintCaseAnesthesia',
 '부목된현장핸들','부목되어진현장핸들','부목된현장별칭',
 'splintAnesthesia','부목현장맥박','부목된현장맥박']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidStethoscope:['c9']},{cancelStethoscope:['c9']},{trashThermometer:['c9']},{removalSyringe:['c9']},{deletedBandage:['c9']},
 {삭제청진기:['c9']},{부목된청진기:['c9']},{삭제체온계:['c9']},{부목된체온계:['c9']},{취소붕대:['c9']},{무효병실:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['stethoscope','thermometer','syringe','bandage','bloodpressure','pulse','청진기','체온계','붕대','병실','수술','회진']){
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
 {거래처백신:'새업체',대표백신:'홍길동',연락백신:'010-9999-8888',주소백신:'안동시 새길 1'},
 {업체백신:'새업체',대표백신명:'홍길동',업체연락백신:'010-9999-8888',업체사업장백신:'안동시 새길 1'},
 {상호마취:'새업체',대표자마취:'홍길동',전화마취:'010-9999-8888',소재마취:'안동시 새길 1'},
 {supplierPrescription:'새업체',ownerPrescription:'홍길동',phonePrescription:'010-9999-8888',addressPrescription:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierStethoscope',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체청진기',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사체온계',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierThermometer',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체붕대',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처병실',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={stethoscope:x};return x};
for(const [label,log] of [
 ['stethoscopeMap',{stethoscope:{p1:base}}],['thermometerArr',{thermometer:[base]}],['청진기Map',{청진기:{p1:base}}],['체온계Arr',{체온계:[base]}],
 ['rowStethoscope',[{stethoscope:base,meta:{x:1}}]],['rowThermometer',[{thermometer:base,meta:{x:1}}]],['row청진기',[{청진기:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleStethoscopeWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['stethoscopeJson',JSON.stringify({stethoscope:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무청진기','청진기전','체온계없음','무청진기상태','청진기전입니다','무청진기 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 백신','백신 0만원','무청진기','청진기전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageAnesthesia','photoAnesthesia','fileAnesthesia','attachmentAnesthesia','사진맥박','이미지맥박','첨부맥박','사진청진기','첨부청진기']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['stethoscope','thermometer','syringe','청진기','체온계','붕대','병실','백신']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidStethoscope','trashThermometer','deletedBandage','삭제청진기','삭제체온계','취소붕대']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'청진기 답사 현장',notes:'백신 안내와 청진기 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('청진기 답사 현장')&&js.includes('백신 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1382 저장·병합 축 ${n}개 통과`);
