// 전수 101차 저장·병합 축 회귀 (스키·겨울 은유 어휘군, 기존 src/ 전체 grep 0건 확인:
// 슬로프·곤돌라·활강·설원·고글·리프트권·스키어·카빙·왁싱·제설기·스키복·슬라럼·스키폴·
// 눈썰매·설질·압설·운휴된·하차한·gondola·chairlift·piste·slalom·mogul·snowfield·
// carving·waxing·snowmaking·downhillrun·offpiste·pisteclosed
// (스노보드·스키장·snowboard·slope·goggles 등 src 기존 사용어/부분문자열은 제외)):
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

for(const k of ['loginGondola','seedGondola','authGondola','magicGondola','loginChairlift','seedChairlift','authPiste','loginSlalom','seedMogul','magicMogul','loginSnowfield','authSnowfield','credentialGondola','sessionChairlift','loginWaxing','authSnowmaking',
 '접속슬로프','로그인슬로프','공유슬로프','인증슬로프','시드슬로프','매직슬로프','접속곤돌라','인증곤돌라','공유곤돌라','접속활강','인증활강','접속설원','공유설원','인증설원','접속카빙','매직카빙','공유왁싱','접속제설기','인증눈썰매']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginGondolaName','authChairliftName','접속슬로프이름','인증곤돌라이름','gondolaName','슬로프이름','photoGondolaName','사진슬로프이름','loginSnowfieldName','공유왁싱이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 슬로프 '+V,'인증 곤돌라 '+V,'공유 활강 '+V,'매직 설원 '+V,'접속 카빙 '+V,'login gondola '+V,'seed chairlift '+V,'auth piste '+V,'magic slalom '+V,'login mogul '+V,'credential gondola '+V,'login waxing '+V,'접속 제설기 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 슬로프 위치','매직 설원 안내','login gondola name','login chairlift guide','인증 곤돌라 안내','슬로프 비치 일정 잡음','입금 압설 안내','왁싱 안내 문구','곤돌라 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedGondola','paidGondola','depositGondola','settlementGondola','cashGondola','grossGondola','receivedChairlift','paidChairlift','grossChairlift','settlementChairlift','receivedPiste','paidPiste',
 '입금왁싱','수금왁싱','받은왁싱','결제왁싱','정산왁싱','현금왁싱','입금제설기','수금제설기','결제스키복','정산스키복','입금스키복','거래스키복']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedGondola:100},{입금왁싱:100},{입금제설기:100},{slalom:100},{mogul:100},{snowfield:100},{왁싱:100},{제설기:100},{스키복:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 왁싱','왁싱 100만원','왁싱: 100만원','100만원 제설기','제설기 100만원','스키복 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidSlalom','depositSlalom','receivedSlalom','paymentSlalom','입금슬라럼','수금슬라럼','거래슬라럼','결제슬라럼',
 'paymentMogul','depositMogul','입금스키폴','거래스키폴']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['slalom',{slalom:OLD}],['슬라럼',{슬라럼:OLD}],['mogul',{mogul:OLD}],['스키폴',{스키폴:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentSnowfield','depositSnowfield','transferSnowfield','receiptSnowfield','입금눈썰매','결제눈썰매','거래눈썰매','수금눈썰매',
 'paymentSnowfieldNote','depositSnowfieldNote','입금설질','거래설질','paymentDownhillrun','수금설질']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentChairlift','depositChairlift','receiptChairlift','transactionChairlift','입금압설','거래압설','전표압설','수금압설']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['chairlift',{chairlift:'p1'}],['압설',{압설:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsGondola','cashChairlift','moneyPiste','fundsSlalom',
 '자금슬로프','돈곤돌라','현금활강','입금설원','수금왁싱','거래제설기']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['gondolaItems','gondolaRows','chairliftItems','슬로프항목','슬로프기록','왁싱항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장압설','공사압설','작업압설','siteChairlift','projectChairlift','jobChairlift','caseChairlift']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{offpisteMoment:NEW},{운휴된시점:NEW},{운휴된일시:NEW},
 {isOffpiste:true},{offpiste:true},{isPisteclosed:true},
 {운휴된:true},{status:'운휴된'},{status:'운휴된완료'},{status:'offpiste'},{status:'pisteclosed'},
 {운휴된플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['offpisteSiteHandle','offpisteCaseChairlift',
 '운휴된된현장핸들','운휴된되어진현장핸들','운휴된현장별칭',
 'offpisteChairlift','운휴된현장압설','운휴된된현장압설','하차한현장압설']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidGondola:['c9']},{cancelGondola:['c9']},{trashChairlift:['c9']},{removalPiste:['c9']},{deletedSlalom:['c9']},
 {삭제슬로프:['c9']},{운휴된된슬로프:['c9']},{삭제곤돌라:['c9']},{운휴된된곤돌라:['c9']},{취소활강:['c9']},{무효설원:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['gondola','chairlift','piste','slalom','mogul','snowfield','carving','waxing','슬로프','곤돌라','활강','설원','고글','리프트권','스키어','카빙']){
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
 {거래처왁싱:'새업체',대표왁싱:'홍길동',연락왁싱:'010-9999-8888',주소왁싱:'안동시 새길 1'},
 {업체왁싱:'새업체',대표왁싱명:'홍길동',업체연락왁싱:'010-9999-8888',업체사업장왁싱:'안동시 새길 1'},
 {상호제설기:'새업체',대표자제설기:'홍길동',전화제설기:'010-9999-8888',소재제설기:'안동시 새길 1'},
 {supplierGondola:'새업체',ownerGondola:'홍길동',phoneGondola:'010-9999-8888',addressGondola:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierChairlift',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체슬로프',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사곤돌라',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierPiste',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체활강',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처설원',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={gondola:x};return x};
for(const [label,log] of [
 ['gondolaMap',{gondola:{p1:base}}],['chairliftArr',{chairlift:[base]}],['슬로프Map',{슬로프:{p1:base}}],['곤돌라Arr',{곤돌라:[base]}],
 ['rowGondola',[{gondola:base,meta:{x:1}}]],['rowChairlift',[{chairlift:base,meta:{x:1}}]],['row슬로프',[{슬로프:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleGondolaWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['gondolaJson',JSON.stringify({gondola:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무곤돌라','곤돌라전','활강없음','무곤돌라상태','곤돌라전입니다','무곤돌라 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 왁싱','왁싱 0만원','무곤돌라','곤돌라전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageChairlift','photoChairlift','fileChairlift','attachmentChairlift','사진압설','이미지압설','첨부압설','사진슬로프','첨부슬로프']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['gondola','chairlift','piste','슬로프','곤돌라','활강','설원','왁싱']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidGondola','trashChairlift','deletedSlalom','삭제슬로프','삭제곤돌라','취소활강']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'슬로프 답사 현장',notes:'왁싱 안내와 슬로프 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('슬로프 답사 현장')&&js.includes('왁싱 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1532 저장·병합 축 ${n}개 통과`);
