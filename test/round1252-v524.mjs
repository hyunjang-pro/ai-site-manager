// 전수 73차 저장·병합 축 회귀 (우주·천문 어휘군, 기존 src grep 0건 확인:
// 행성·궤도·소행성·블랙홀·초신성·은하수·
// 근일점·원일점·백색왜성·추분·월식·황도·코로나·천정·궤도이탈·galaxy·satellite·
// orbit·meteor·asteroid·supernova·perihelion·aphelion·whiteDwarf·lunar·solar·
// corona·sunspot·zenith·deorbited; 일식·혜성·성운·오로라·망원경·천문대는 기존
// 사용済라 제외):
// 비밀 키 새 접미사(loginGalaxy·seedSatellite·magicOrbit·authMeteor·
// 접속행성·인증궤도·공유소행성·매직블랙홀),
// 메모 표지(접속 행성·매직 블랙홀·인증 궤도·login galaxy·magic orbit),
// 금액 칸·객체·문자열(receivedPerihelion·grossAphelion·입금근일점·
// 입금원일점·{perihelion:100}·100만원 근일점·근일점 100만원·원일점 100만원),
// 날짜·메모·id 칸(paymentLunar·입금추분·입금월식·paymentCorona·입금황도·
// 입금코로나·paymentZenith·입금천정),
// 목록 별칭(fundsGalaxy·cashSatellite·입금블랙홀·자금행성·galaxyItems·행성항목·행성기록),
// 현장 id 칸(현장천정·siteZenith),
// 삭제 표시(궤도이탈시점·궤도이탈일시·isDeorbited·status 궤도이탈),
// 삭제 현장 칸(궤도이탈된현장핸들·deorbitedZenith·궤도이탈현장천정),
// 삭제 래퍼(voidGalaxy·deletedMeteor·삭제행성·궤도이탈된궤도),
// 래퍼(galaxy·satellite·orbit·meteor·asteroid·supernova·행성·궤도·소행성·블랙홀·초신성·은하수),
// 업체 칸·래퍼(거래처근일점·상호원일점·supplierPerihelion·supplierGalaxy·업체행성),
// 기록 컨테이너({galaxy:{p1:입금}}·여덟 겹 배열·여덟 겹 행성 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무행성·행성전·궤도없음), 사진 주소 칸(imageZenith·사진천정·사진행성),
// 저장본 래퍼(voidGalaxy·삭제행성),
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

for(const k of ['loginGalaxy','seedGalaxy','authGalaxy','magicGalaxy','loginSatellite','seedSatellite','authOrbit','loginMeteor','seedPerihelion','magicPerihelion','loginAphelion','authAphelion','credentialGalaxy','sessionSatellite',
 '접속행성','로그인행성','공유행성','인증행성','시드행성','매직행성','접속궤도','인증궤도','공유궤도','접속소행성','인증소행성','접속블랙홀','공유블랙홀','인증블랙홀','접속근일점','매직근일점','공유원일점']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginGalaxyName','authSatelliteName','접속행성이름','인증궤도이름','galaxyName','행성이름','photoGalaxyName','사진행성이름','loginAphelionName','공유원일점이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 행성 '+V,'인증 궤도 '+V,'공유 소행성 '+V,'매직 블랙홀 '+V,'접속 근일점 '+V,'login galaxy '+V,'seed satellite '+V,'auth orbit '+V,'magic meteor '+V,'login perihelion '+V,'credential galaxy '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 행성 위치','매직 블랙홀 안내','login galaxy name','login satellite guide','인증 궤도 안내','행성 도색 일정 잡음','입금 천정 안내','근일점 안내 문구','궤도 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedPerihelion','paidPerihelion','depositPerihelion','settlementPerihelion','cashPerihelion','grossPerihelion','receivedAphelion','paidAphelion','depositAphelion','settlementAphelion','receivedWhiteDwarf','paidWhiteDwarf',
 '입금근일점','수금근일점','받은근일점','결제근일점','정산근일점','현금근일점','입금원일점','수금원일점','결제백색왜성','정산백색왜성','입금백색왜성','거래백색왜성']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedPerihelion:100},{입금근일점:100},{입금원일점:100},{girderBeam:100},{lintelPost:100},{footingBase:100},{근일점:100},{원일점:100},{백색왜성:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 근일점','근일점 100만원','근일점: 100만원','100만원 원일점','원일점 100만원','백색왜성 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidLunar','depositLunar','receivedLunar','paymentLunar','입금추분','수금추분','거래추분','결제추분',
 'paymentSolar','depositSolar','입금월식','거래월식']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['lunar',{lunar:OLD}],['추분',{추분:OLD}],['solar',{solar:OLD}],['월식',{월식:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentCorona','depositCorona','transferCorona','receiptCorona','입금황도','결제황도','거래황도','수금황도',
 'paymentCoronaNote','depositCoronaNote','입금코로나','거래코로나','paymentSunspot','수금코로나']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentZenith','depositZenith','receiptZenith','transactionZenith','입금천정','거래천정','전표천정','수금천정']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['joist',{joist:'p1'}],['천정',{천정:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsGalaxy','cashSatellite','moneyOrbit','fundsMeteor',
 '자금행성','돈궤도','현금소행성','입금블랙홀','수금근일점','거래원일점']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['galaxyItems','galaxyRows','satelliteItems','행성항목','행성기록','근일점항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장천정','공사천정','작업천정','siteZenith','projectZenith','jobZenith','caseZenith']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{deorbitedMoment:NEW},{궤도이탈시점:NEW},{궤도이탈일시:NEW},
 {isDeorbited:true},{deorbited:true},
 {궤도이탈:true},{status:'궤도이탈'},{status:'궤도이탈완료'},{status:'deorbited'},
 {궤도이탈플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['deorbitedSiteHandle','deorbitedCaseZenith',
 '궤도이탈된현장핸들','궤도이탈되어진현장핸들','궤도이탈된현장별칭',
 'deorbitedZenith','궤도이탈현장천정','궤도이탈된현장천정']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidGalaxy:['c9']},{cancelGalaxy:['c9']},{trashSatellite:['c9']},{removalOrbit:['c9']},{deletedMeteor:['c9']},
 {삭제행성:['c9']},{궤도이탈된행성:['c9']},{삭제궤도:['c9']},{궤도이탈된궤도:['c9']},{취소소행성:['c9']},{무효블랙홀:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['galaxy','satellite','orbit','meteor','asteroid','supernova','행성','궤도','소행성','블랙홀','초신성','은하수']){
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
 {거래처근일점:'새업체',대표근일점:'홍길동',연락근일점:'010-9999-8888',주소근일점:'안동시 새길 1'},
 {업체근일점:'새업체',대표근일점명:'홍길동',업체연락근일점:'010-9999-8888',업체사업장근일점:'안동시 새길 1'},
 {상호원일점:'새업체',대표자원일점:'홍길동',전화원일점:'010-9999-8888',소재원일점:'안동시 새길 1'},
 {supplierPerihelion:'새업체',ownerPerihelion:'홍길동',phonePerihelion:'010-9999-8888',addressPerihelion:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierGalaxy',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체행성',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사궤도',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierSatellite',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체소행성',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처블랙홀',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={galaxy:x};return x};
for(const [label,log] of [
 ['galaxyMap',{galaxy:{p1:base}}],['satelliteArr',{satellite:[base]}],['행성Map',{행성:{p1:base}}],['궤도Arr',{궤도:[base]}],
 ['rowGalaxy',[{galaxy:base,meta:{x:1}}]],['rowSatellite',[{satellite:base,meta:{x:1}}]],['row행성',[{행성:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleGalaxyWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['galaxyJson',JSON.stringify({galaxy:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무행성','행성전','궤도없음','무행성상태','행성전입니다','무행성 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 근일점','근일점 0만원','무행성','행성전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageZenith','photoZenith','fileZenith','attachmentZenith','사진천정','이미지천정','첨부천정','사진행성','첨부행성']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['galaxy','satellite','orbit','행성','궤도','소행성','블랙홀','근일점']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidGalaxy','trashSatellite','deletedMeteor','삭제행성','삭제궤도','취소소행성']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'행성 답사 현장',notes:'근일점 안내와 행성 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('행성 답사 현장')&&js.includes('근일점 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1252 저장·병합 축 ${n}개 통과`);
