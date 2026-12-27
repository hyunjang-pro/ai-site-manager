// 전수 67차 저장·병합 축 회귀 (날씨 어휘군): 비밀 키 새 접미사
// (loginBlizzard·seedCyclone·magicSquall·authTempest·접속폭설·인증돌풍·
// 공유가뭄·매직강풍), 메모 표지(접속 폭설·매직 강풍·인증 돌풍·
// login blizzard·magic squall), 금액 칸·객체·문자열(receivedHail·
// grossFrost·입금우박·입금서리·{hail:100}·100만원 우박·
// 우박 100만원·서리 100만원), 날짜·메모·id 칸(paymentSnowfall·입금강설·
// 입금융설·paymentThunder·입금천둥·입금번개·paymentFogbank·입금안개),
// 목록 별칭(fundsBlizzard·cashCyclone·입금강풍·자금폭설·blizzardItems·
// 폭설항목·폭설기록), 현장 id 칸(현장안개·siteFogbank), 삭제 표시
// (흩어진시점·흩어진일시·isDissipated·status 흩어짐), 삭제 현장 칸
// (흩어진현장핸들·dissipatedFogbank·삭제현장안개), 삭제 래퍼(voidBlizzard·
// deletedSquall·삭제폭설·흩어진돌풍), 래퍼(blizzard·cyclone·tempest·
// squall·gale·drought·폭설·돌풍·가뭄·강풍·한파·열파), 업체 칸·래퍼
// (거래처우박·상호서리·supplierHail·supplierBlizzard·업체폭설),
// 기록 컨테이너({blizzard:{p1:입금}}·스물세 겹 JSON·BOM 스무 겹 JSON),
// 빈값 경계(무강설·강설전·폭설없음), 사진 주소 칸(imageFogbank·
// 사진안개·사진폭설), 저장본 래퍼(voidBlizzard·삭제폭설),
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

for(const k of ['loginBlizzard','seedBlizzard','authBlizzard','magicBlizzard','loginCyclone','seedCyclone','authTempest','loginSquall','seedGale','magicGale','loginDrought','authDrought','credentialBlizzard','sessionCyclone',
 '접속폭설','로그인폭설','공유폭설','인증폭설','시드폭설','매직폭설','접속돌풍','인증돌풍','공유돌풍','접속가뭄','인증가뭄','접속강풍','공유강풍','인증강풍','접속한파','매직한파','공유열파']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginBlizzardName','authCycloneName','접속폭설이름','인증돌풍이름','blizzardName','폭설이름','photoBlizzardName','사진폭설이름','loginDroughtName','공유가뭄이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 폭설 '+V,'인증 돌풍 '+V,'공유 가뭄 '+V,'매직 강풍 '+V,'접속 한파 '+V,'login blizzard '+V,'seed cyclone '+V,'auth tempest '+V,'magic squall '+V,'login drought '+V,'credential blizzard '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 폭설 위치','매직 강풍 안내','login blizzard name','login cyclone guide','인증 돌풍 안내','폭설 도색 일정 잡음','입금 안개 안내','우박 안내 문구','돌풍 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedHail','paidHail','depositHail','settlementHail','cashHail','grossHail','receivedFrost','paidFrost','depositFrost','settlementFrost','receivedDew','paidDew',
 '입금우박','수금우박','받은우박','결제우박','정산우박','현금우박','입금서리','수금서리','결제이슬','정산이슬','입금이슬','거래이슬']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedHail:100},{입금우박:100},{입금서리:100},{hail:100},{frost:100},{dew:100},{우박:100},{서리:100},{이슬:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 우박','우박 100만원','우박: 100만원','100만원 서리','서리 100만원','이슬 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidSnowfall','depositSnowfall','receivedSnowfall','paymentSnowfall','입금강설','수금강설','거래강설','결제강설',
 'paymentSnowmelt','depositSnowmelt','입금융설','거래융설']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['snowfall',{snowfall:OLD}],['강설',{강설:OLD}],['snowmelt',{snowmelt:OLD}],['융설',{융설:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentThunder','depositThunder','transferThunder','receiptThunder','입금천둥','결제천둥','거래천둥','수금천둥',
 'paymentThunderNote','depositThunderNote','입금번개','거래번개','paymentLightning','수금번개']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentFogbank','depositFogbank','receiptFogbank','transactionFogbank','입금안개','거래안개','전표안개','수금안개']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['fogbank',{fogbank:'p1'}],['안개',{안개:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsBlizzard','cashCyclone','moneyTempest','fundsSquall',
 '자금폭설','돈돌풍','현금가뭄','입금강풍','수금한파','거래열파']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['blizzardItems','blizzardRows','cycloneItems','폭설항목','폭설기록','우박항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장안개','공사안개','작업안개','siteFogbank','projectFogbank','jobFogbank','caseFogbank']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{dissipatedMoment:NEW},{흩어진시점:NEW},{흩어진일시:NEW},
 {isDissipated:true},{dissipated:true},
 {흩어짐:true},{status:'흩어짐'},{status:'흩어짐완료'},{status:'dissipated'},
 {흩어지기플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['dissipatedSiteHandle','dissipatedCaseFogbank',
 '흩어진현장핸들','흩어져진현장핸들','흩어진현장별칭',
 'dissipatedFogbank','삭제현장안개','지워진현장안개']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidBlizzard:['c9']},{cancelBlizzard:['c9']},{trashCyclone:['c9']},{removalTempest:['c9']},{deletedSquall:['c9']},
 {삭제폭설:['c9']},{흩어진폭설:['c9']},{삭제돌풍:['c9']},{흩어진돌풍:['c9']},{취소가뭄:['c9']},{무효강풍:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['blizzard','cyclone','tempest','squall','gale','drought','폭설','돌풍','가뭄','강풍','한파','열파']){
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
 {거래처우박:'새업체',대표우박:'홍길동',연락우박:'010-9999-8888',주소우박:'안동시 새길 1'},
 {업체우박:'새업체',대표우박명:'홍길동',업체연락우박:'010-9999-8888',업체사업장우박:'안동시 새길 1'},
 {상호서리:'새업체',대표자서리:'홍길동',전화서리:'010-9999-8888',소재서리:'안동시 새길 1'},
 {supplierHail:'새업체',ownerHail:'홍길동',phoneHail:'010-9999-8888',addressHail:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierBlizzard',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체폭설',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사돌풍',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierCyclone',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체가뭄',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처강풍',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nest=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=JSON.stringify(x);return x};
for(const [label,log] of [
 ['blizzardMap',{blizzard:{p1:base}}],['cycloneArr',{cyclone:[base]}],['폭설Map',{폭설:{p1:base}}],['돌풍Arr',{돌풍:[base]}],
 ['rowBlizzard',[{blizzard:base,meta:{x:1}}]],['rowCyclone',[{cyclone:base,meta:{x:1}}]],['row폭설',[{폭설:base,meta:{x:1}}]],
 ['vigintitripleJson',nest([base],23)],
 ['bomVigupleJson',JSON.stringify(String.fromCharCode(0xfeff)+nest([base],19))],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무강설','강설전','폭설없음','무강설상태','강설전입니다','무강설 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 우박','우박 0만원','무강설','강설전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageFogbank','photoFogbank','fileFogbank','attachmentFogbank','사진안개','이미지안개','첨부안개','사진폭설','첨부폭설']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['blizzard','cyclone','tempest','폭설','돌풍','가뭄','강풍','한파']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidBlizzard','trashCyclone','deletedSquall','삭제폭설','삭제돌풍','취소가뭄']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'폭설 답사 현장',notes:'우박 안내와 폭설 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('폭설 답사 현장')&&js.includes('우박 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1192 저장·병합 축 ${n}개 통과`);
