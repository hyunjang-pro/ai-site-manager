// 전수 120차 저장·병합 축 회귀 (나무·숲 종류 어휘군, src 전체 grep 0건 확인한 미사용만:
// 소나무·참나무·은행나무·단풍나무·벚나무·자작나무·대나무·편백·측백·느티나무·
// 플라타너스·메타세쿼이아·전나무·잣나무·삼나무·향나무·오동나무·버드나무·포플러·
// 아카시아·라일락·유칼립투스·올리브나무·야자수·종려나무·침엽수·활엽수·상록수·
// 묘목·조경수·임목·노거수, ginkgo·maple·birch·bamboo·cypress·zelkova·metasequoia·
// cedar·juniper·poplar·willow·lilac·acacia·eucalyptus·olive·coconut·avocado·
// conifer·evergreen·sapling·grove·woodland·redwood·sequoia·spruce·beech·
// chestnut·hazel·alder·hawthorn·rowan·sycamore;
// 삭제 은유 베어버린·잘라버린·꺾어버린·뽑아버린·말라버린·베어져버린·잘려버린·
// 꺾여버린·뽑혀버린·felled·uprooted·chopped·lopped·axed.
// 부분 매칭 경계: 소나무샵·자작나무샵·소나무끈·소나무장·ginkgoshop·mapleshop·
// ginkgocup는 비밀 표지/금액/메모를 깨지 않음):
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
const KO=['소나무','참나무','은행나무','단풍나무','벚나무','자작나무','대나무','편백','측백','느티나무','플라타너스','메타세쿼이아','전나무','잣나무','삼나무','향나무','오동나무','버드나무','포플러','아카시아','라일락','유칼립투스','올리브나무','야자수','종려나무','침엽수','활엽수','상록수','묘목','조경수','임목','노거수'];
const EN=['ginkgo','maple','birch','bamboo','cypress','zelkova','metasequoia','cedar','juniper','poplar','willow','lilac','acacia','eucalyptus','olive','coconut','avocado','conifer','evergreen','sapling','grove','woodland','redwood','sequoia','spruce','beech','chestnut','hazel','alder','hawthorn','rowan','sycamore'];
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
for(const k of ['인증소나무','공유자작나무','매직대나무','시드편백','인증메타세쿼이아','seedGinkgo','authMaple','magicBirch','credentialBamboo','sessionCypress']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyVar '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
// 정상 키 보존 + 부분 매칭 경계 (샵/끈/장·shop/cup 복합어는 비밀 아님)
for(const k of ['소나무이름','자작나무이름','접속소나무이름','사진대나무이름','ginkgoName','mapleName','loginGinkgoName','계좌이름','accountName','secretaryName',
 '접속소나무샵','접속자작나무샵','접속소나무끈','loginGinkgoshop','loginMapleshop','소나무샵이름','ginkgoshopName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
// 메모 표지
for(const t of ['접속 소나무 '+V,'인증 자작나무 '+V,'공유 대나무 '+V,'매직 편백 '+V,'login ginkgo '+V,'seed maple '+V,'auth birch '+V,'magic bamboo '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['소나무 답사 일정 잡음','입금 자작나무 안내','대나무 안내 문구','소나무 2명 인부 3명','ginkgo visit schedule note',
 '소나무샵 답사 일정 잡음','자작나무샵 안내 문구','입금 소나무끈 안내','ginkgoshop guide','mapleshop guide']){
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
for(const f of ['수금소나무','결제자작나무','정산대나무','현금편백','거래메타세쿼이아','paidGinkgo','depositMaple','settlementBirch','cashBamboo','grossCypress']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtVar '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{소나무:100},{자작나무:100},{ginkgo:100},{maple:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 소나무','소나무 100만원','소나무: 100만원','100만원 자작나무','자작나무 100만원',
 '소나무샵 100만원','100만원 소나무샵','자작나무샵 100만원','소나무끈 100만원','100만원 소나무장','ginkgoshop 100만원','ginkgocup 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// 날짜 칸·중복 제거/구분 + 날짜 컨테이너
for(const f of ['입금소나무','결제자작나무','paymentGinkgo','depositMaple','receivedBirch']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['ginkgo',{ginkgo:OLD}],['소나무',{소나무:OLD}],['maple',{maple:OLD}],['자작나무',{자작나무:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
// 메모 칸
for(const f of ['입금소나무','거래자작나무','paymentGinkgo','paymentGinkgoNote','depositMaple']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// 기록 id 칸 + id 컨테이너
for(const f of ['입금소나무','거래자작나무','전표대나무','paymentGinkgo','depositMaple','receiptBirch']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['ginkgo',{ginkgo:'p1'}],['소나무',{소나무:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
// 목록 별칭·추가 항목 별칭
for(const f of ['자금소나무','돈자작나무','현금대나무','fundsGinkgo','cashMaple','moneyBirch']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['소나무항목','자작나무기록','ginkgoItems','ginkgoRows','mapleItems']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
// 현장 id 칸
for(const f of ['현장소나무','공사자작나무','작업대나무','siteGinkgo','projectMaple','jobBirch','caseBamboo']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
// 삭제 표시 (나무 은유)
for(const flag of [{felledMoment:NEW},{베어버린시점:NEW},{베어버린일시:NEW},{isFelled:true},{felled:true},{isFelledout:true},
 {베어버린:true},{잘라버린:true},{꺾어버린:true},{뽑아버린:true},{말라버린:true},{베어져버린:true},{잘려버린:true},
 {status:'베어버린'},{status:'베어버린완료'},{status:'felled'},{status:'felledout'},{status:'uprooted'},{베어버린플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['felledSiteHandle','베어버린현장핸들','베어져버린현장핸들','felledGinkgo','베어버린현장소나무','베어져버린현장소나무','uprootedSiteHandle','뽑아버린현장핸들']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidGinkgo:['c9']},{trashMaple:['c9']},{deletedBirch:['c9']},{felledGinkgo:['c9']},
 {삭제소나무:['c9']},{베어버린소나무:['c9']},{삭제자작나무:['c9']},{베어져버린자작나무:['c9']},{취소대나무:['c9']},{무효편백:['c9']}]){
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
for(const w of ['소나무','자작나무','대나무','ginkgo','maple','birch']){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const r=parseBackupText(JSON.stringify({cases:[{[w]:inner}]}));
  chk('caseWrapBackup '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const r3=parseBackupText(JSON.stringify({cases:{[w]:[caseObj]}}));
  chk('backupCasesWrap '+w, !!(r3&&r3.rawCases.length===1&&r3.rawCases[0].id==='c1'));
}
// 업체 칸·래퍼
for(const pub of [
 {거래처소나무:'새업체',대표소나무:'홍길동',연락소나무:'010-9999-8888',주소소나무:'안동시 새길 1'},
 {업체소나무:'새업체',대표소나무명:'홍길동',업체연락소나무:'010-9999-8888',업체사업장소나무:'안동시 새길 1'},
 {상호자작나무:'새업체',대표자자작나무:'홍길동',전화자작나무:'010-9999-8888',소재자작나무:'안동시 새길 1'},
 {supplierGinkgo:'새업체',ownerGinkgo:'홍길동',phoneGinkgo:'010-9999-8888',addressGinkgo:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const w of ['supplierGinkgo','supplierMaple','업체소나무','업체자작나무','업체대나무','회사소나무','거래처소나무']){
  const s2=supplierFromBackup({[w]:{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
// 기록 컨테이너
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={ginkgo:x};return x};
for(const [label,log] of [
 ['ginkgoMap',{ginkgo:{p1:base}}],['mapleArr',{maple:[base]}],['소나무Map',{소나무:{p1:base}}],['자작나무Arr',{자작나무:[base]}],
 ['rowGinkgo',[{ginkgo:base,meta:{x:1}}]],['row소나무',[{소나무:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleGinkgoWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['ginkgoJson',JSON.stringify({ginkgo:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
// 빈값 경계 (자리표시자·0원)
for(const ph of ['무소나무','소나무전','무소나무상태','소나무전입니다','무자작나무','자작나무전']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 소나무','소나무 0만원','무소나무','소나무전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,{id:'c1',title:'A',paymentsLog:[base]}))===100);
}
// 사진 주소 칸
for(const f of ['imageGinkgo','photoMaple','fileBirch','attachmentBamboo','사진소나무','이미지자작나무','첨부대나무','사진편백']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddr '+f, (M(cur,inc).photos||[]).length===2);
}
// 저장본 래퍼
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['ginkgo','maple','소나무','자작나무','대나무','편백']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidGinkgo','trashMaple','deletedBirch','삭제소나무','삭제자작나무','취소대나무']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// 오탐: 기존 계좌 보존, 서술 메모 백업 유지, 업체 계좌 백업 제외
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'소나무 답사 현장',notes:'자작나무 안내와 소나무 위치 확인, 대나무 2명 인부 3명'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('소나무 답사 현장')&&js.includes('자작나무 안내')&&js.includes('대나무 2명 인부 3명'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1722 저장·병합 축 ${n}개 통과`);
