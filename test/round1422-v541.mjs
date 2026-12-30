// 전수 90차 저장·병합 축 회귀 (사진·카메라 은유 어휘군, 기존 src/ 전체 grep 0건 확인:
// 조리개·삼각대·뷰파인더·플래시·암실·파노라마·접사·광각·셀카·인화·초점·렌즈캡·카메라백·셔터속도·현상·
// aperture·tripod·viewfinder·flashgun·darkroom·panoramic·macro·wideangle·photoshoot·
// printshop·exposure·lenscap·camerabag·shutterspeed·printpaper;
// 렌즈·셔터·필름·노출·앨범·카메라·사진·감도·망원·lens·snapshot·negative는
// src 기존 사용이라 제외·대체):
// 비밀 키 새 접미사(loginAperture·seedTripod·magicViewfinder·authFlashgun·
// 접속조리개·인증삼각대·공유뷰파인더·매직플래시),
// 메모 표지(접속 조리개·매직 플래시·인증 삼각대·login aperture·magic viewfinder),
// 금액 칸·객체·문자열(receivedMacro·grossWideangle·입금접사·
// 입금광각·{flashgun:100}·100만원 접사·접사 100만원·광각 100만원),
// 날짜·메모·id 칸(paymentPrintshop·입금인화·입금초점·paymentLenscap·입금렌즈캡·
// 입금카메라백·paymentShutterspeed·입금셔터속도),
// 목록 별칭(fundsAperture·cashTripod·입금플래시·자금조리개·apertureItems·조리개항목·조리개기록),
// 현장 id 칸(현장셔터속도·siteShutterspeed),
// 삭제 표시(현상시점·현상일시·isPrintpaper·status 현상),
// 삭제 현장 칸(현상된현장핸들·printpaperShutterspeed·현상현장셔터속도),
// 삭제 래퍼(voidAperture·deletedFlashgun·삭제조리개·현상된삼각대),
// 래퍼(aperture·tripod·viewfinder·flashgun·darkroom·panoramic·조리개·삼각대·뷰파인더·플래시·암실·파노라마),
// 업체 칸·래퍼(거래처접사·상호광각·supplierMacro·supplierAperture·업체조리개),
// 기록 컨테이너({aperture:{p1:입금}}·여덟 겹 배열·여덟 겹 aperture 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무조리개·조리개전·삼각대없음), 사진 주소 칸(imageShutterspeed·사진셔터속도·사진조리개),
// 저장본 래퍼(voidAperture·삭제조리개),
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

for(const k of ['loginAperture','seedAperture','authAperture','magicAperture','loginTripod','seedTripod','authViewfinder','loginFlashgun','seedMacro','magicMacro','loginWideangle','authWideangle','credentialAperture','sessionTripod',
 '접속조리개','로그인조리개','공유조리개','인증조리개','시드조리개','매직조리개','접속삼각대','인증삼각대','공유삼각대','접속뷰파인더','인증뷰파인더','접속플래시','공유플래시','인증플래시','접속접사','매직접사','공유광각']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginApertureName','authTripodName','접속조리개이름','인증삼각대이름','apertureName','조리개이름','photoApertureName','사진조리개이름','loginWideangleName','공유광각이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 조리개 '+V,'인증 삼각대 '+V,'공유 뷰파인더 '+V,'매직 플래시 '+V,'접속 접사 '+V,'login aperture '+V,'seed tripod '+V,'auth viewfinder '+V,'magic flashgun '+V,'login macro '+V,'credential aperture '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 조리개 위치','매직 플래시 안내','login aperture name','login tripod guide','인증 삼각대 안내','조리개 비치 일정 잡음','입금 셔터속도 안내','접사 안내 문구','삼각대 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedMacro','paidMacro','depositMacro','settlementMacro','cashMacro','grossMacro','receivedWideangle','paidWideangle','depositWideangle','settlementWideangle','receivedPhotoshoot','paidPhotoshoot',
 '입금접사','수금접사','받은접사','결제접사','정산접사','현금접사','입금광각','수금광각','결제셀카','정산셀카','입금셀카','거래셀카']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedMacro:100},{입금접사:100},{입금광각:100},{flashgun:100},{darkroom:100},{panoramic:100},{접사:100},{광각:100},{셀카:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 접사','접사 100만원','접사: 100만원','100만원 광각','광각 100만원','셀카 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidPrintshop','depositPrintshop','receivedPrintshop','paymentPrintshop','입금인화','수금인화','거래인화','결제인화',
 'paymentExposure','depositExposure','입금초점','거래초점']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['printshop',{printshop:OLD}],['인화',{인화:OLD}],['exposure',{exposure:OLD}],['초점',{초점:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentLenscap','depositLenscap','transferLenscap','receiptLenscap','입금렌즈캡','결제렌즈캡','거래렌즈캡','수금렌즈캡',
 'paymentLenscapNote','depositLenscapNote','입금카메라백','거래카메라백','paymentCamerabag','수금카메라백']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentShutterspeed','depositShutterspeed','receiptShutterspeed','transactionShutterspeed','입금셔터속도','거래셔터속도','전표셔터속도','수금셔터속도']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['viewfinder',{viewfinder:'p1'}],['셔터속도',{셔터속도:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsAperture','cashTripod','moneyViewfinder','fundsFlashgun',
 '자금조리개','돈삼각대','현금뷰파인더','입금플래시','수금접사','거래광각']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['apertureItems','apertureRows','tripodItems','조리개항목','조리개기록','접사항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장셔터속도','공사셔터속도','작업셔터속도','siteShutterspeed','projectShutterspeed','jobShutterspeed','caseShutterspeed']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{printpaperMoment:NEW},{현상시점:NEW},{현상일시:NEW},
 {isPrintpaper:true},{printpaper:true},
 {현상:true},{status:'현상'},{status:'현상완료'},{status:'printpaper'},
 {현상플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['printpaperSiteHandle','printpaperCaseShutterspeed',
 '현상된현장핸들','현상되어진현장핸들','현상된현장별칭',
 'printpaperShutterspeed','현상현장셔터속도','현상된현장셔터속도']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidAperture:['c9']},{cancelAperture:['c9']},{trashTripod:['c9']},{removalViewfinder:['c9']},{deletedFlashgun:['c9']},
 {삭제조리개:['c9']},{현상된조리개:['c9']},{삭제삼각대:['c9']},{현상된삼각대:['c9']},{취소뷰파인더:['c9']},{무효플래시:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['aperture','tripod','viewfinder','flashgun','darkroom','panoramic','조리개','삼각대','뷰파인더','플래시','암실','파노라마']){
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
 {거래처접사:'새업체',대표접사:'홍길동',연락접사:'010-9999-8888',주소접사:'안동시 새길 1'},
 {업체접사:'새업체',대표접사명:'홍길동',업체연락접사:'010-9999-8888',업체사업장접사:'안동시 새길 1'},
 {상호광각:'새업체',대표자광각:'홍길동',전화광각:'010-9999-8888',소재광각:'안동시 새길 1'},
 {supplierMacro:'새업체',ownerMacro:'홍길동',phoneMacro:'010-9999-8888',addressMacro:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierAperture',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체조리개',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사삼각대',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierTripod',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체뷰파인더',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처플래시',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={aperture:x};return x};
for(const [label,log] of [
 ['apertureMap',{aperture:{p1:base}}],['tripodArr',{tripod:[base]}],['조리개Map',{조리개:{p1:base}}],['삼각대Arr',{삼각대:[base]}],
 ['rowAperture',[{aperture:base,meta:{x:1}}]],['rowTripod',[{tripod:base,meta:{x:1}}]],['row조리개',[{조리개:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleApertureWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['apertureJson',JSON.stringify({aperture:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무조리개','조리개전','삼각대없음','무조리개상태','조리개전입니다','무조리개 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 접사','접사 0만원','무조리개','조리개전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageShutterspeed','photoShutterspeed','fileShutterspeed','attachmentShutterspeed','사진셔터속도','이미지셔터속도','첨부셔터속도','사진조리개','첨부조리개']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['aperture','tripod','viewfinder','조리개','삼각대','뷰파인더','플래시','접사']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidAperture','trashTripod','deletedFlashgun','삭제조리개','삭제삼각대','취소뷰파인더']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'조리개 답사 현장',notes:'접사 안내와 조리개 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('조리개 답사 현장')&&js.includes('접사 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1422 저장·병합 축 ${n}개 통과`);
