// 전수 56차 저장·병합 축 회귀: 비밀 키 새 접미사(loginLighthouse·seedBeacon·
// magicQuay·authPier·접속등대·인증항구·공유부두·접속방파제),
// 메모 표지(접속 등대·매직 부두·인증 항구·login lighthouse·magic quay),
// 금액 칸·객체·문자열(receivedLargesse·grossLargesse·입금격려금·
// 입금축하금·{largesse:100}·100만원 격려금·격려금 100만원·축하금 100만원),
// 날짜·메모·id 칸(paymentEphemeris·입금천문력·입금성력·
// paymentScholium·입금방주·입금난외주·paymentPseudonym·입금가명),
// 목록 별칭(fundsManifest·cashManifest·입금적하목록·자금명부·sidecarRecords·
// 곁수레항목·부수항목), 현장 id 칸(현장가명·sitePseudonym),
// 삭제 표시(증발시점·증발일시·isEvaporated·status 증발됨),
// 삭제 현장 칸(증발현장핸들·evaporatePseudonym·삭제현장가명),
// 삭제 래퍼(voidLighthouse·deletedQuay·삭제등대·증발항구),
// 래퍼(lighthouse·beacon·등대·항구·부두·선착장·방파제),
// 업체 칸·래퍼(거래처이정표·상호안내표·supplierSignpost·
// supplierLighthouse·업체등대),
// 기록 컨테이너({lighthouse:{p1:입금}}·열 겹 JSON·BOM 여덟 겹 JSON),
// 빈값 경계(백지·미기입·기입없음·백지상태·기입전입니다),
// 사진 주소 칸(imagePseudonym·사진가명·사진이정표),
// 저장본 래퍼(voidLighthouse·삭제등대),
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

for(const k of ['loginLighthouse','seedLighthouse','authLighthouse','magicLighthouse','loginBeacon','seedBeacon','authHarbor','loginHarbor','seedQuay','magicQuay','loginPier','authPier','credentialLighthouse','sessionBeacon',
 '접속등대','로그인등대','공유등대','인증등대','시드등대','매직등대','접속항구','인증항구','공유항구','접속부두','인증부두','접속선착장','공유선착장','인증선착장','접속방파제','매직방파제','공유방파제']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginLighthouseName','authBeaconName','접속등대이름','인증항구이름','lighthouseName','등대이름','photoLighthouseName','사진등대이름','loginPierName','공유부두이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 등대 '+V,'인증 항구 '+V,'공유 부두 '+V,'매직 선착장 '+V,'접속 방파제 '+V,'login lighthouse '+V,'seed beacon '+V,'auth harbor '+V,'magic quay '+V,'login pier '+V,'credential lighthouse '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 등대 위치','매직 부두 안내','login lighthouse name','login beacon guide','인증 항구 안내','등대 도색 일정 잡음','입금 가명 안내','격려금 안내 문구','항구 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedLargesse','paidLargesse','depositLargesse','settlementLargesse','cashLargesse','grossLargesse','receivedDouceur','paidDouceur','depositLagniappe','settlementLagniappe','receivedWindfall','paidWindfall',
 '입금격려금','수금격려금','받은격려금','결제격려금','정산격려금','현금격려금','입금축하금','수금축하금','결제위로금','정산위로금','입금노잣돈','거래노잣돈','입금호의금','정산호의금']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedLargesse:100},{입금격려금:100},{입금축하금:100},{largesse:100},{douceur:100},{lagniappe:100},{windfall:100},{격려금:100},{축하금:100},{위로금:100},{노잣돈:100},{호의금:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 격려금','격려금 100만원','격려금: 100만원','100만원 축하금','축하금 100만원','위로금 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidEphemeris','depositEphemeris','receivedEphemeris','paymentEphemeris','입금천문력','수금천문력','거래천문력','결제천문력',
 'paymentSidereal','depositSidereal','입금성력','거래성력']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['ephemeris',{ephemeris:OLD}],['천문력',{천문력:OLD}],['sidereal',{sidereal:OLD}],['성력',{성력:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentScholium','depositScholium','transferScholium','receiptScholium','입금방주','결제방주','거래방주','수금방주',
 'paymentScholia','depositScholia','입금난외주','거래주해서']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentPseudonym','depositPseudonym','receiptPseudonym','transactionPseudonym','입금가명','거래가명','전표가명','수금가명']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['pseudonym',{pseudonym:'p1'}],['가명',{가명:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsManifest','cashManifest','moneyManifest','fundsRoster',
 '자금적하목록','돈적하목록','현금적하목록','입금적하목록','수금명부','거래명부']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['sidecarRecords','sidecarRows','appendageItems','곁수레항목','부수항목','곁수레기록']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장가명','공사가명','작업가명','sitePseudonym','projectPseudonym','jobPseudonym','casePseudonym']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{evaporateMoment:NEW},{증발시점:NEW},{증발일시:NEW},
 {isEvaporated:true},{evaporated:true},
 {증발됨:true},{status:'증발됨'},{status:'증발완료'},{status:'evaporated'},
 {증발플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['evaporatedSiteHandle','evaporatedCasePseudonym',
 '증발현장핸들','증발된현장핸들','증발현장별칭',
 'evaporatePseudonym','삭제현장가명','지워진현장가명']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidLighthouse:['c9']},{cancelLighthouse:['c9']},{trashBeacon:['c9']},{removalHarbor:['c9']},{deletedQuay:['c9']},
 {삭제등대:['c9']},{증발등대:['c9']},{삭제항구:['c9']},{증발항구:['c9']},{취소부두:['c9']},{무효선착장:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['lighthouse','beacon','harbor','quay','pier','등대','항구','부두','선착장','방파제']){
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
 {거래처이정표:'새업체',대표이정표:'홍길동',연락이정표:'010-9999-8888',주소이정표:'안동시 새길 1'},
 {업체이정표:'새업체',대표이정표명:'홍길동',업체연락이정표:'010-9999-8888',업체사업장이정표:'안동시 새길 1'},
 {상호안내표:'새업체',대표자안내표:'홍길동',전화안내표:'010-9999-8888',소재안내표:'안동시 새길 1'},
 {supplierSignpost:'새업체',ownerSignpost:'홍길동',phoneSignpost:'010-9999-8888',addressSignpost:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierLighthouse',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체등대',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사항구',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierBeacon',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체부두',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처선착장',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [label,log] of [
 ['lighthouseMap',{lighthouse:{p1:base}}],['beaconArr',{beacon:[base]}],['등대Map',{등대:{p1:base}}],['항구Arr',{항구:[base]}],
 ['rowLighthouse',[{lighthouse:base,meta:{x:1}}]],['rowBeacon',[{beacon:base,meta:{x:1}}]],['row등대',[{등대:base,meta:{x:1}}]],
 ['decupleJson',JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify([base]))))))))))],
 ['bomOctupleJson',JSON.stringify('\ufeff'+JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify([base]))))))))],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['백지','미기입','기입없음','백지상태','기입전입니다','기입 없음']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 격려금','격려금 0만원','백지','미기입']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imagePseudonym','photoPseudonym','filePseudonym','attachmentPseudonym','사진가명','이미지가명','첨부가명','사진이정표','첨부이정표']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['lighthouse','beacon','harbor','등대','항구','부두','선착장','방파제']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidLighthouse','trashBeacon','deletedQuay','삭제등대','삭제항구','취소부두']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'등대 답사 현장',notes:'격려금 안내와 등대 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('등대 답사 현장')&&js.includes('격려금 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1082 저장·병합 축 ${n}개 통과`);
