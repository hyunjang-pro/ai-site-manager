// 전수 123차 저장·병합 축 회귀 (조류 어휘군, src 전체 grep 0건 확인한 미사용만:
// 참새·까마귀·까치·독수리·부엉이·펭귄·타조·백조·갈매기·황새·
// 두루미·꿩·메추리·카나리아·종달새·뻐꾸기·딱따구리·물총새·해오라기·
// 왜가리·원앙·청둥오리·기러기·솔개·말똥가리·새매·황조롱이·수리부엉이·
// 펠리컨·플라밍고·알바트로스·키위새, sparrow·magpie·pigeon·eagle·falcon·penguin·ostrich·
// peacock·swan·goose·seagull·stork·pheasant·quail·parrot·canary·lark·
// cuckoo·woodpecker·kingfisher·heron·mandarin·mallard·buzzard·kestrel·pelican·
// flamingo·albatross·cassowary·dodo·hummingbird·spoonbill;
// 삭제 은유 접어버린·날아가버린·묻어버린·덮어버린·치워버린·접혀버린·사라져버린·
// 숨겨버린·쓸어버린·flown·departed·buriedaway·sweptaway·coveredaway.
// 부분 매칭 경계: 참새둥지·펭귄둥지·참새깃털·참새알·sparrownest·magpienest·
// sparrowegg는 비밀 표지/금액/메모를 깨지 않음):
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
const KO=['참새','까마귀','까치','독수리','부엉이','펭귄','타조','백조','갈매기','황새','두루미','꿩','메추리','카나리아','종달새','뻐꾸기','딱따구리','물총새','해오라기','왜가리','원앙','청둥오리','기러기','솔개','말똥가리','새매','황조롱이','수리부엉이','펠리컨','플라밍고','알바트로스','키위새'];
const EN=['sparrow','magpie','pigeon','eagle','falcon','penguin','ostrich','peacock','swan','goose','seagull','stork','pheasant','quail','parrot','canary','lark','cuckoo','woodpecker','kingfisher','heron','mandarin','mallard','buzzard','kestrel','pelican','flamingo','albatross','cassowary','dodo','hummingbird','spoonbill'];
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
for(const k of ['인증참새','공유펭귄','매직타조','시드백조','인증꿩','seedSparrow','authMagpie','magicPigeon','credentialEagle','sessionFalcon']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyVar '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
// 정상 키 보존 + 부분 매칭 경계 (둥지/깃털/장·nest/egg 복합어는 비밀 아님)
for(const k of ['참새이름','펭귄이름','접속참새이름','사진타조이름','sparrowName','magpieName','loginSparrowName','계좌이름','accountName','secretaryName',
 '접속참새둥지','접속펭귄둥지','접속참새깃털','loginSparrownest','loginMagpienest','참새둥지이름','sparrownestName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
// 메모 표지
for(const t of ['접속 참새 '+V,'인증 펭귄 '+V,'공유 타조 '+V,'매직 백조 '+V,'login sparrow '+V,'seed magpie '+V,'auth pigeon '+V,'magic eagle '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['참새 답사 일정 잡음','입금 펭귄 안내','타조 안내 문구','참새 2명 인부 3명','sparrow visit schedule note',
 '참새둥지 답사 일정 잡음','펭귄둥지 안내 문구','입금 참새깃털 안내','sparrownest guide','magpienest guide']){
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
for(const f of ['수금참새','결제펭귄','정산타조','현금백조','거래꿩','paidSparrow','depositMagpie','settlementPigeon','cashEagle','grossFalcon']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtVar '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{참새:100},{펭귄:100},{sparrow:100},{magpie:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 참새','참새 100만원','참새: 100만원','100만원 펭귄','펭귄 100만원',
 '참새둥지 100만원','100만원 참새둥지','펭귄둥지 100만원','참새깃털 100만원','100만원 참새알','sparrownest 100만원','sparrowegg 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// 날짜 칸·중복 제거/구분 + 날짜 컨테이너
for(const f of ['입금참새','결제펭귄','paymentSparrow','depositMagpie','receivedPigeon']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['sparrow',{sparrow:OLD}],['참새',{참새:OLD}],['magpie',{magpie:OLD}],['펭귄',{펭귄:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
// 메모 칸
for(const f of ['입금참새','거래펭귄','paymentSparrow','paymentSparrowNote','depositMagpie']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// 기록 id 칸 + id 컨테이너
for(const f of ['입금참새','거래펭귄','전표타조','paymentSparrow','depositMagpie','receiptPigeon']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['sparrow',{sparrow:'p1'}],['참새',{참새:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
// 목록 별칭·추가 항목 별칭
for(const f of ['자금참새','돈펭귄','현금타조','fundsSparrow','cashMagpie','moneyPigeon']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['참새항목','펭귄기록','sparrowItems','sparrowRows','magpieItems']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
// 현장 id 칸
for(const f of ['현장참새','공사펭귄','작업타조','siteSparrow','projectMagpie','jobPigeon','caseEagle']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
// 삭제 표시 (조류 접힘·날아감 은유)
for(const flag of [{flownMoment:NEW},{접어버린시점:NEW},{접어버린일시:NEW},{isFlown:true},{flown:true},{isFlownaway:true},
 {접어버린:true},{날아가버린:true},{묻어버린:true},{덮어버린:true},{치워버린:true},{접혀버린:true},{사라져버린:true},
 {status:'접어버린'},{status:'접어버린완료'},{status:'flown'},{status:'flownaway'},{status:'departed'},{접어버린플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['flownSiteHandle','접어버린현장핸들','접혀버린현장핸들','flownSparrow','접어버린현장참새','접혀버린현장참새','departedSiteHandle','덮어버린현장핸들']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidSparrow:['c9']},{trashMagpie:['c9']},{deletedPigeon:['c9']},{flownSparrow:['c9']},
 {삭제참새:['c9']},{접어버린참새:['c9']},{삭제펭귄:['c9']},{접혀버린펭귄:['c9']},{취소타조:['c9']},{무효백조:['c9']}]){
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
for(const w of ['참새','펭귄','타조','sparrow','magpie','pigeon']){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const r=parseBackupText(JSON.stringify({cases:[{[w]:inner}]}));
  chk('caseWrapBackup '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const r3=parseBackupText(JSON.stringify({cases:{[w]:[caseObj]}}));
  chk('backupCasesWrap '+w, !!(r3&&r3.rawCases.length===1&&r3.rawCases[0].id==='c1'));
}
// 업체 칸·래퍼
for(const pub of [
 {거래처참새:'새업체',대표참새:'홍길동',연락참새:'010-9999-8888',주소참새:'안동시 새길 1'},
 {업체참새:'새업체',대표참새명:'홍길동',업체연락참새:'010-9999-8888',업체사업장참새:'안동시 새길 1'},
 {상호펭귄:'새업체',대표자펭귄:'홍길동',전화펭귄:'010-9999-8888',소재펭귄:'안동시 새길 1'},
 {supplierSparrow:'새업체',ownerSparrow:'홍길동',phoneSparrow:'010-9999-8888',addressSparrow:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const w of ['supplierSparrow','supplierMagpie','업체참새','업체펭귄','업체타조','회사참새','거래처참새']){
  const s2=supplierFromBackup({[w]:{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
// 기록 컨테이너
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={sparrow:x};return x};
for(const [label,log] of [
 ['sparrowMap',{sparrow:{p1:base}}],['magpieArr',{magpie:[base]}],['참새Map',{참새:{p1:base}}],['펭귄Arr',{펭귄:[base]}],
 ['rowSparrow',[{sparrow:base,meta:{x:1}}]],['row참새',[{참새:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleSparrowWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['sparrowJson',JSON.stringify({sparrow:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
// 빈값 경계 (자리표시자·0원)
for(const ph of ['무참새','참새전','무참새상태','참새전입니다','무펭귄','펭귄전']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 참새','참새 0만원','무참새','참새전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,{id:'c1',title:'A',paymentsLog:[base]}))===100);
}
// 사진 주소 칸
for(const f of ['imageSparrow','photoMagpie','filePigeon','attachmentEagle','사진참새','이미지펭귄','첨부타조','사진백조']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddr '+f, (M(cur,inc).photos||[]).length===2);
}
// 저장본 래퍼
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['sparrow','magpie','참새','펭귄','타조','백조']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidSparrow','trashMagpie','deletedPigeon','삭제참새','삭제펭귄','취소타조']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// 오탐: 기존 계좌 보존, 서술 메모 백업 유지, 업체 계좌 백업 제외
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'참새 답사 현장',notes:'펭귄 안내와 참새 위치 확인, 타조 2명 인부 3명'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('참새 답사 현장')&&js.includes('펭귄 안내')&&js.includes('타조 2명 인부 3명'));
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
console.log(`round1752 저장·병합 축 ${n}개 통과`);
