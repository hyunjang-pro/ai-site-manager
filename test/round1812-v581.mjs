// 전수 129차 저장·병합 축 회귀 (해조류·김미역류 어휘군, src/test grep 0건 확인한 미사용만:
// 마른김·구운김·조미김·김자반·파래김·돌김·곱창김·재래김·미역줄기·자른미역·건미역·생미역·미역귀·다시마채·쌈다시마·톳나물·
// 모자반·꼬시래기·한천가루·청각나물·매생이국·감태나물·곰피나물·실파래·갈파래·대황나물·서실나물·비단풀·김부각·미역국·다시마국·파래무침, laver,dulse,mozuku,agaragar,carrageenan,spirulina,chlorella,seagrape,ogonori,gracilaria,ulva,codium,sargassum,ecklonia,undaria,porphyra·
// pyropia,gelidium,chondrus,palmaria,alaria,laminaria,saccharina,fucus,ascophyllum,enteromorpha,monostroma,capsosiphon,caulerpa,halimeda,norisheet,seamoss;
// 미역·다시마·톳·파래·매생이·감태·곰피·청각·우뭇가사리·seaweed·kelp·wakame·hijiki·arame·kombu는 기존 사용분이라 제외.
// 삭제 은유 물미역건져버린·김말아버린·미역불려버린·다시마우려버린·톳데쳐버린·파래무쳐버린·해초말려버린·
// rehydrated·desalted·rehydratedaway·desaltedaway·sundriedaway·saltcuredaway.
// 부분 매칭 경계: 마른김통·구운김통·마른김병·마른김봉지·laverjar·dulsejar·
// laverbottle는 비밀 표지/금액/메모를 깨지 않음):
// 백업 비밀·메모 표지·금액/날짜/메모/id 칸·목록 별칭·현장 id·삭제 표시/래퍼·업체 칸·
// 기록 컨테이너·빈값 경계 프로브와 정상 보존 오탐 확인.
import { buildBackup, backupHasSecrets, redactSecretsInText, parseBackupText, sanitizeDeletedCases, mergeDeletedCases, supplierFromBackup } from '../src/lib/backup.js';
import { applyMerge } from '../src/lib/merge.js';
import { sanitizeStoredCase, loadState } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';
import assert from 'node:assert';
const M=(cur,inc,c={},o={})=>applyMerge([cur],[inc],c,o)[0];
const OLD='2026-12-01',NEW='2026-12-10';
const base={id:'p1',amount:100,date:OLD,memo:'계약금'};
const nb={amount:100,date:OLD,memo:'계약금'};
const V=['ZZ','VALUE','12345'].join('');
let n=0; const fails=[];
const chk=(label,cond,extra='')=>{ n+=1; if(!cond) fails.push(label+' '+extra); };
const KO=['마른김','구운김','조미김','김자반','파래김','돌김','곱창김','재래김','미역줄기','자른미역','건미역','생미역','미역귀','다시마채','쌈다시마','톳나물','모자반','꼬시래기','한천가루','청각나물','매생이국','감태나물','곰피나물','실파래','갈파래','대황나물','서실나물','비단풀','김부각','미역국','다시마국','파래무침'];
const EN=['laver','dulse','mozuku','agaragar','carrageenan','spirulina','chlorella','seagrape','ogonori','gracilaria','ulva','codium','sargassum','ecklonia','undaria','porphyra','pyropia','gelidium','chondrus','palmaria','alaria','laminaria','saccharina','fucus','ascophyllum','enteromorpha','monostroma','capsosiphon','caulerpa','halimeda','norisheet','seamoss'];
const Cap=w=>w[0].toUpperCase()+w.slice(1);

// 백업 비밀 키 (전 어휘) + 표지 변형
for(const w of KO){
  const k='접속'+w, bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const w of EN){
  const k='login'+Cap(w), bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['인증마른김','공유구운김','매직조미김','시드김자반','인증파래김','seedLaver','authDulse','magicMozuku','credentialAgaragar','sessionCarrageenan']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyVar '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
// 정상 키 보존 + 부분 매칭 경계 (통/병/장·jar/bottle 복합어는 비밀 아님)
for(const k of ['마른김이름','구운김이름','접속마른김이름','사진조미김이름','laverName','dulseName','loginLaverName','계좌이름','accountName','secretaryName',
 '접속마른김통','접속구운김통','접속마른김병','loginLaverjar','loginDulsejar','마른김통이름','laverjarName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
// 메모 표지
for(const t of ['접속 마른김 '+V,'인증 구운김 '+V,'공유 조미김 '+V,'매직 김자반 '+V,'login laver '+V,'seed dulse '+V,'auth mozuku '+V,'magic agaragar '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['마른김 답사 일정 잡음','입금 구운김 안내','조미김 안내 문구','마른김 2명 인부 3명','laver visit schedule note',
 '마른김통 답사 일정 잡음','구운김통 안내 문구','입금 마른김병 안내','laverjar guide','dulsejar guide']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
// 금액 칸 (전 어휘 입금/received) + 변형·객체·문자열
for(const w of KO){
  const v={id:'p1',['입금'+w]:100,date:OLD,memo:'계약금'};
  chk('amtSan 입금'+w, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge 입금'+w, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const w of EN){
  const v={id:'p1',['received'+Cap(w)]:100,date:OLD,memo:'계약금'};
  chk('amtSan received'+Cap(w), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge received'+Cap(w), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['수금마른김','결제구운김','정산조미김','현금김자반','거래파래김','paidLaver','depositDulse','settlementMozuku','cashAgaragar','grossCarrageenan']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtVar '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{마른김:100},{구운김:100},{laver:100},{dulse:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 마른김','마른김 100만원','마른김: 100만원','100만원 구운김','구운김 100만원',
 '마른김통 100만원','100만원 마른김통','구운김통 100만원','마른김병 100만원','100만원 마른김봉지','laverjar 100만원','laverbottle 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// 날짜 칸·중복 제거/구분 + 날짜 컨테이너
for(const f of ['입금마른김','결제구운김','paymentLaver','depositDulse','receivedMozuku']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['laver',{laver:OLD}],['마른김',{마른김:OLD}],['dulse',{dulse:OLD}],['구운김',{구운김:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
// 메모 칸
for(const f of ['입금마른김','거래구운김','paymentLaver','paymentLaverNote','depositDulse']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// 기록 id 칸 + id 컨테이너
for(const f of ['입금마른김','거래구운김','전표조미김','paymentLaver','depositDulse','receiptMozuku']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['laver',{laver:'p1'}],['마른김',{마른김:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
// 목록 별칭·추가 항목 별칭
for(const f of ['자금마른김','돈구운김','현금조미김','fundsLaver','cashDulse','moneyMozuku']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['마른김항목','구운김기록','laverItems','laverRows','dulseItems']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
// 현장 id 칸
for(const f of ['현장마른김','공사구운김','작업조미김','siteLaver','projectDulse','jobMozuku','caseAgaragar']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
// 삭제 표시 (해조 은유)
for(const flag of [{rehydratedMoment:NEW},{물미역건져버린시점:NEW},{물미역건져버린일시:NEW},{isRehydrated:true},{rehydrated:true},{isRehydratedaway:true},
 {물미역건져버린:true},{김말아버린:true},{미역불려버린:true},{다시마우려버린:true},{톳데쳐버린:true},{파래무쳐버린:true},{해초말려버린:true},
 {status:'물미역건져버린'},{status:'물미역건져버린완료'},{status:'rehydrated'},{status:'rehydratedaway'},{status:'desalted'},{물미역건져버린플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['rehydratedSiteHandle','물미역건져버린현장핸들','파래무쳐버린현장핸들','rehydratedLaver','물미역건져버린현장마른김','파래무쳐버린현장마른김','desaltedSiteHandle','다시마우려버린현장핸들']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidLaver:['c9']},{trashDulse:['c9']},{deletedMozuku:['c9']},{rehydratedLaver:['c9']},
 {삭제마른김:['c9']},{물미역건져버린마른김:['c9']},{삭제구운김:['c9']},{파래무쳐버린구운김:['c9']},{취소조미김:['c9']},{무효김자반:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
// 현장/백업 래퍼 (전 어휘 sanitize + 백업 배열, 일부 전체 경로)
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of [...KO,...EN]){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const s=sanitizeStoredCase({[w]:inner});
  chk('caseWrapSan '+w, s.id==='c1'&&paidOf(s)===100);
  const r2=parseBackupText(JSON.stringify({[w]:[inner]}));
  chk('backupWrapArr '+w, !!(r2&&r2.rawCases.length===1&&paidOf(sanitizeStoredCase(r2.rawCases[0]))===100));
}
for(const w of ['마른김','구운김','조미김','laver','dulse','mozuku']){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const r=parseBackupText(JSON.stringify({cases:[{[w]:inner}]}));
  chk('caseWrapBackup '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const r3=parseBackupText(JSON.stringify({cases:{[w]:[caseObj]}}));
  chk('backupCasesWrap '+w, !!(r3&&r3.rawCases.length===1&&r3.rawCases[0].id==='c1'));
}
// 업체 칸·래퍼
for(const pub of [
 {거래처마른김:'새업체',대표마른김:'홍길동',연락마른김:'010-9999-8888',주소마른김:'안동시 새길 1'},
 {업체마른김:'새업체',대표마른김명:'홍길동',업체연락마른김:'010-9999-8888',업체사업장마른김:'안동시 새길 1'},
 {상호구운김:'새업체',대표자구운김:'홍길동',전화구운김:'010-9999-8888',소재구운김:'안동시 새길 1'},
 {supplierLaver:'새업체',ownerLaver:'홍길동',phoneLaver:'010-9999-8888',addressLaver:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const w of ['supplierLaver','supplierDulse','업체마른김','업체구운김','업체조미김','회사마른김','거래처마른김']){
  const s2=supplierFromBackup({[w]:{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
// 기록 컨테이너
const jarArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const jarWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={laver:x};return x};
for(const [label,log] of [
 ['laverMap',{laver:{p1:base}}],['dulseArr',{dulse:[base]}],['마른김Map',{마른김:{p1:base}}],['구운김Arr',{구운김:[base]}],
 ['rowLaver',[{laver:base,meta:{x:1}}]],['row마른김',[{마른김:base,meta:{x:1}}]],
 ['octupleArray',jarArr(base,8)],
 ['octupleLaverWrap',jarWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['laverJson',JSON.stringify({laver:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
// 빈값 경계 (자리표시자·0원)
for(const ph of ['무마른김','마른김전','무마른김상태','마른김전입니다','무구운김','구운김전']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 마른김','마른김 0만원','무마른김','마른김전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,{id:'c1',title:'A',paymentsLog:[base]}))===100);
}
// 사진 주소 칸
for(const f of ['imageLaver','photoDulse','fileMozuku','attachmentAgaragar','사진마른김','이미지구운김','첨부조미김','사진김자반']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddr '+f, (M(cur,inc).photos||[]).length===2);
}
// 저장본 래퍼
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['laver','dulse','마른김','구운김','조미김','김자반']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidLaver','trashDulse','deletedMozuku','삭제마른김','삭제구운김','취소조미김']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// 오탐: 기존 계좌 보존, 서술 메모 백업 유지, 업체 계좌 백업 제외
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'마른김 답사 현장',notes:'구운김 안내와 마른김 위치 확인, 조미김 2명 인부 3명'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('마른김 답사 현장')&&js.includes('구운김 안내')&&js.includes('조미김 2명 인부 3명'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}

// 확장 프로브 (전 어휘 변형)
for(const w of KO){
  const k='공유'+w, bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyVar2 '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
  const v={id:'p1',['결제'+w]:100,date:OLD,memo:'계약금'};
  chk('amtVar2 결제'+w, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  const inc={id:'c1',title:'A',[w+'항목']:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAlias2 '+w+'항목', (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
}
for(const w of EN){
  const k='auth'+Cap(w), bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyVar2 '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
  const v={id:'p1',['deposit'+Cap(w)]:100,date:OLD,memo:'계약금'};
  chk('amtVar2 deposit'+Cap(w), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  const inc={id:'c1',title:'A',[w+'Rows']:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAlias2 '+w+'Rows', (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1812 저장·병합 축 ${n}개 통과`);
