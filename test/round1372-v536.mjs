// 전수 85차 저장·병합 축 회귀 (학교·교실 은유 어휘군, 기존 src/ 전체 grep 0건 확인:
// 분필·교탁·급식·종례·조례·시험지·성적표·졸업장·입학식·교과서·출석부·담임·학기·개학·종업식·
// blackboard·chalk·lectern·cafeteria·homework·textbook·reportcard·diploma·graduation·enrollment·attendance·homeroom·semester·curriculum·classroom;
// 칠판·사물함·숙제·교실·방학·교복·운동장·도서관·locker·principal은
// src 기존 사용이라 제외·대체):
// 비밀 키 새 접미사(loginBlackboard·seedChalk·magicLectern·authCafeteria·
// 접속분필·인증교탁·공유급식·매직종례),
// 메모 표지(접속 분필·매직 종례·인증 교탁·login blackboard·magic lectern),
// 금액 칸·객체·문자열(receivedReportcard·grossDiploma·입금성적표·
// 입금졸업장·{cafeteria:100}·100만원 성적표·성적표 100만원·졸업장 100만원),
// 날짜·메모·id 칸(paymentEnrollment·입금교과서·입금출석부·paymentHomeroom·입금담임·
// 입금학기·paymentCurriculum·입금개학),
// 목록 별칭(fundsBlackboard·cashChalk·입금종례·자금분필·blackboardItems·분필항목·분필기록),
// 현장 id 칸(현장개학·siteCurriculum),
// 삭제 표시(종업식시점·종업식일시·isClassroom·status 종업식),
// 삭제 현장 칸(종업식된현장핸들·classroomCurriculum·종업식현장개학),
// 삭제 래퍼(voidBlackboard·deletedCafeteria·삭제분필·종업식된교탁),
// 래퍼(blackboard·chalk·lectern·cafeteria·homework·textbook·분필·교탁·급식·종례·조례·시험지),
// 업체 칸·래퍼(거래처성적표·상호졸업장·supplierReportcard·supplierBlackboard·업체분필),
// 기록 컨테이너({blackboard:{p1:입금}}·여덟 겹 배열·여덟 겹 blackboard 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무분필·분필전·교탁없음), 사진 주소 칸(imageCurriculum·사진개학·사진분필),
// 저장본 래퍼(voidBlackboard·삭제분필),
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

for(const k of ['loginBlackboard','seedBlackboard','authBlackboard','magicBlackboard','loginChalk','seedChalk','authLectern','loginCafeteria','seedReportcard','magicReportcard','loginDiploma','authDiploma','credentialBlackboard','sessionChalk',
 '접속분필','로그인분필','공유분필','인증분필','시드분필','매직분필','접속교탁','인증교탁','공유교탁','접속급식','인증급식','접속종례','공유종례','인증종례','접속성적표','매직성적표','공유졸업장']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginBlackboardName','authChalkName','접속분필이름','인증교탁이름','blackboardName','분필이름','photoBlackboardName','사진분필이름','loginDiplomaName','공유졸업장이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 분필 '+V,'인증 교탁 '+V,'공유 급식 '+V,'매직 종례 '+V,'접속 성적표 '+V,'login blackboard '+V,'seed chalk '+V,'auth lectern '+V,'magic cafeteria '+V,'login reportcard '+V,'credential blackboard '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 분필 위치','매직 종례 안내','login blackboard name','login chalk guide','인증 교탁 안내','분필 비치 일정 잡음','입금 개학 안내','성적표 안내 문구','교탁 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedReportcard','paidReportcard','depositReportcard','settlementReportcard','cashReportcard','grossReportcard','receivedDiploma','paidDiploma','depositDiploma','settlementDiploma','receivedGraduation','paidGraduation',
 '입금성적표','수금성적표','받은성적표','결제성적표','정산성적표','현금성적표','입금졸업장','수금졸업장','결제입학식','정산입학식','입금입학식','거래입학식']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedReportcard:100},{입금성적표:100},{입금졸업장:100},{cafeteria:100},{homework:100},{textbook:100},{성적표:100},{졸업장:100},{입학식:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 성적표','성적표 100만원','성적표: 100만원','100만원 졸업장','졸업장 100만원','입학식 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidEnrollment','depositEnrollment','receivedEnrollment','paymentEnrollment','입금교과서','수금교과서','거래교과서','결제교과서',
 'paymentAttendance','depositAttendance','입금출석부','거래출석부']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['enrollment',{enrollment:OLD}],['교과서',{교과서:OLD}],['attendance',{attendance:OLD}],['출석부',{출석부:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentHomeroom','depositHomeroom','transferHomeroom','receiptHomeroom','입금담임','결제담임','거래담임','수금담임',
 'paymentHomeroomNote','depositHomeroomNote','입금학기','거래학기','paymentSemester','수금학기']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentCurriculum','depositCurriculum','receiptCurriculum','transactionCurriculum','입금개학','거래개학','전표개학','수금개학']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['lectern',{lectern:'p1'}],['개학',{개학:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsBlackboard','cashChalk','moneyLectern','fundsCafeteria',
 '자금분필','돈교탁','현금급식','입금종례','수금성적표','거래졸업장']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['blackboardItems','blackboardRows','chalkItems','분필항목','분필기록','성적표항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장개학','공사개학','작업개학','siteCurriculum','projectCurriculum','jobCurriculum','caseCurriculum']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{classroomMoment:NEW},{종업식시점:NEW},{종업식일시:NEW},
 {isClassroom:true},{classroom:true},
 {종업식:true},{status:'종업식'},{status:'종업식완료'},{status:'classroom'},
 {종업식플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['classroomSiteHandle','classroomCaseCurriculum',
 '종업식된현장핸들','종업식되어진현장핸들','종업식된현장별칭',
 'classroomCurriculum','종업식현장개학','종업식된현장개학']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidBlackboard:['c9']},{cancelBlackboard:['c9']},{trashChalk:['c9']},{removalLectern:['c9']},{deletedCafeteria:['c9']},
 {삭제분필:['c9']},{종업식된분필:['c9']},{삭제교탁:['c9']},{종업식된교탁:['c9']},{취소급식:['c9']},{무효종례:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['blackboard','chalk','lectern','cafeteria','homework','textbook','분필','교탁','급식','종례','조례','시험지']){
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
 {거래처성적표:'새업체',대표성적표:'홍길동',연락성적표:'010-9999-8888',주소성적표:'안동시 새길 1'},
 {업체성적표:'새업체',대표성적표명:'홍길동',업체연락성적표:'010-9999-8888',업체사업장성적표:'안동시 새길 1'},
 {상호졸업장:'새업체',대표자졸업장:'홍길동',전화졸업장:'010-9999-8888',소재졸업장:'안동시 새길 1'},
 {supplierReportcard:'새업체',ownerReportcard:'홍길동',phoneReportcard:'010-9999-8888',addressReportcard:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierBlackboard',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체분필',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사교탁',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierChalk',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체급식',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처종례',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={blackboard:x};return x};
for(const [label,log] of [
 ['blackboardMap',{blackboard:{p1:base}}],['chalkArr',{chalk:[base]}],['분필Map',{분필:{p1:base}}],['교탁Arr',{교탁:[base]}],
 ['rowBlackboard',[{blackboard:base,meta:{x:1}}]],['rowChalk',[{chalk:base,meta:{x:1}}]],['row분필',[{분필:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleBlackboardWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['blackboardJson',JSON.stringify({blackboard:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무분필','분필전','교탁없음','무분필상태','분필전입니다','무분필 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 성적표','성적표 0만원','무분필','분필전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageCurriculum','photoCurriculum','fileCurriculum','attachmentCurriculum','사진개학','이미지개학','첨부개학','사진분필','첨부분필']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['blackboard','chalk','lectern','분필','교탁','급식','종례','성적표']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidBlackboard','trashChalk','deletedCafeteria','삭제분필','삭제교탁','취소급식']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'분필 답사 현장',notes:'성적표 안내와 분필 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('분필 답사 현장')&&js.includes('성적표 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1372 저장·병합 축 ${n}개 통과`);
