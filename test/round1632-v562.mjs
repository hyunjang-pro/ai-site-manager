// 전수 111차 저장·병합 축 회귀 (신체부위 어휘군: 머리·어깨·팔꿈치·손목·손가락·무릎·발목·
// 발가락·허리·목덜미·등짝·가슴팍·배꼽·이마·턱·볼·귀·코·입술·눈썹,
// elbow·wrist·ankle·knee·shoulder·forehead·eyebrow·fingertip·eyelid·nostril·curled·굽은·굽혀진;
// 기존 문서게이트/분류 경계와 겹치는 단어는 이 프로브 문맥 안에서만 사용):
// 비밀 키·메모 표지·금액/날짜/메모/id 칸·목록 별칭·현장 id·삭제 표시·래퍼·업체 칸·
// 기록 컨테이너·자리표시자·사진 주소 칸·저장본 래퍼 프로브와
// 정상 보존(이름 칸·서술 메모·업체 계좌 보존+백업 제외) 오탐 확인.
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

for(const k of ['loginElbow','seedElbow','authElbow','magicElbow','loginWrist','seedWrist','authAnkle','loginKnee','seedShoulder','magicShoulder','loginForehead','authForehead','credentialElbow','sessionWrist','loginNostril','authEyelid',
 '접속팔꿈치','로그인팔꿈치','공유팔꿈치','인증팔꿈치','시드팔꿈치','매직팔꿈치','접속손목','인증손목','공유손목','접속발목','인증발목','접속무릎','공유무릎','인증무릎','접속손가락','매직입술','공유귓불','접속목덜미','인증등짝']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginElbowName','authWristName','접속팔꿈치이름','인증손목이름','elbowName','팔꿈치이름','photoElbowName','사진팔꿈치이름','loginForeheadName','공유발가락이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 팔꿈치 '+V,'인증 손목 '+V,'공유 발목 '+V,'매직 무릎 '+V,'접속 손가락 '+V,'login elbow '+V,'seed wrist '+V,'auth ankle '+V,'magic knee '+V,'login shoulder '+V,'credential elbow '+V,'login fingertip '+V,'접속 턱끝 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 팔꿈치 위치','매직 무릎 안내','login elbow name','login wrist guide','인증 손목 안내','팔꿈치 비치 일정 잡음','입금 허리 안내','발가락 안내 문구','손목 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedElbow','paidElbow','depositElbow','settlementElbow','cashElbow','grossElbow','receivedWrist','paidWrist','grossWrist','settlementWrist','receivedAnkle','paidAnkle',
 '입금발가락','수금발가락','받은발가락','결제발가락','정산발가락','현금발가락','입금허리','수금허리','결제어깨','정산어깨','입금어깨','거래가슴팍']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedElbow:100},{입금발가락:100},{입금허리:100},{knee:100},{shoulder:100},{forehead:100},{발가락:100},{허리:100},{어깨:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 발가락','발가락 100만원','발가락: 100만원','100만원 허리','허리 100만원','어깨 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidKnee','depositKnee','receivedKnee','paymentKnee','입금이마','수금이마','거래이마','결제이마',
 'paymentShoulder','depositShoulder','입금손가락','거래손가락']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['knee',{knee:OLD}],['이마',{이마:OLD}],['shoulder',{shoulder:OLD}],['손가락',{손가락:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentForehead','depositForehead','transferForehead','receiptForehead','입금눈썹','결제눈썹','거래눈썹','수금눈썹',
 'paymentForeheadNote','depositForeheadNote','입금발가락','거래발가락','paymentEyebrow','수금발가락']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentWrist','depositWrist','receiptWrist','transactionWrist','입금허리','거래배꼽','전표허리','수금허리']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['wrist',{wrist:'p1'}],['허리',{허리:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsElbow','cashWrist','moneyAnkle','fundsKnee',
 '자금팔꿈치','돈손목','현금발목','입금무릎','수금발가락','거래허리']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['elbowItems','elbowRows','wristItems','팔꿈치항목','팔꿈치기록','발가락항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장허리','공사허리','작업허리','siteWrist','projectWrist','jobWrist','caseWrist']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{curledMoment:NEW},{굽은시점:NEW},{굽은일시:NEW},
 {isCurled:true},{curled:true},{isCurledup:true},
 {굽은:true},{status:'굽은'},{status:'굽은완료'},{status:'curled'},{status:'curledup'},
 {굽은플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['curledSiteHandle','curledCaseWrist',
 '굽혀진현장핸들','굽혀져있는현장핸들','굽은현장별칭',
 'curledWrist','굽은현장허리','굽혀진현장허리','굽혀져있는현장허리']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidElbow:['c9']},{cancelElbow:['c9']},{trashWrist:['c9']},{removalAnkle:['c9']},{deletedKnee:['c9']},
 {삭제팔꿈치:['c9']},{굽혀진팔꿈치:['c9']},{삭제손목:['c9']},{굽혀진손목:['c9']},{취소발목:['c9']},{무효무릎:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['elbow','wrist','ankle','knee','shoulder','forehead','eyebrow','fingertip','팔꿈치','손목','발목','무릎','어깨','이마','눈썹','손가락']){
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
 {거래처발가락:'새업체',대표발가락:'홍길동',연락발가락:'010-9999-8888',주소발가락:'안동시 새길 1'},
 {업체발가락:'새업체',대표발가락명:'홍길동',업체연락발가락:'010-9999-8888',업체사업장발가락:'안동시 새길 1'},
 {상호허리:'새업체',대표자허리:'홍길동',전화허리:'010-9999-8888',소재허리:'안동시 새길 1'},
 {supplierElbow:'새업체',ownerElbow:'홍길동',phoneElbow:'010-9999-8888',addressElbow:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierWrist',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체팔꿈치',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사손목',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierAnkle',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체발목',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처무릎',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={elbow:x};return x};
for(const [label,log] of [
 ['elbowMap',{elbow:{p1:base}}],['wristArr',{wrist:[base]}],['팔꿈치Map',{팔꿈치:{p1:base}}],['손목Arr',{손목:[base]}],
 ['rowElbow',[{elbow:base,meta:{x:1}}]],['rowWrist',[{wrist:base,meta:{x:1}}]],['row팔꿈치',[{팔꿈치:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleElbowWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['elbowJson',JSON.stringify({elbow:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무손목','손목전','발목없음','무손목상태','손목전입니다','무손목 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 발가락','발가락 0만원','무손목','손목전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageWrist','photoWrist','fileWrist','attachmentWrist','사진허리','이미지허리','첨부허리','사진팔꿈치','첨부팔꿈치']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['elbow','wrist','ankle','팔꿈치','손목','발목','무릎','발가락']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidElbow','trashWrist','deletedKnee','삭제팔꿈치','삭제손목','취소발목']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'팔꿈치 답사 현장',notes:'발가락 안내와 팔꿈치 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('팔꿈치 답사 현장')&&js.includes('발가락 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1632 저장·병합 축 ${n}개 통과`);
