// 전수 121차 저장·병합 축 회귀 (해산물 어휘군, src 전체 grep 0건 확인한 미사용만:
// 꽃게·대게·문어·낙지·조개·전복·홍합·바지락·가리비·해삼·
// 멍게·성게·해파리·다시마·미역·파래·톳·매생이·청각·
// 우뭇가사리·한천·어묵·맛살·게맛살·새우젓·멸치액젓·굴소스·해물탕·
// 조개구이·꼬막·골뱅이·키조개, shrimp·crab·squid·octopus·oyster·abalone·mussel·
// scallop·seaweed·kelp·wakame·hijiki·surimi·anchovy·sardine·pollock·halibut·
// flounder·catfish·bass·perch·herring·prawn·lobster·crayfish·cuttlefish·
// jellyfish·urchin·limpet·whelk·cockle·geoduck;
// 삭제 은유 삶아버린·쪄버린·구워버린·튀겨버린·데쳐버린·삶아져버린·쪄져버린·
// 구워져버린·튀겨져버린·boiled·steamed·grilled·fried·blanched.
// 부분 매칭 경계: 꽃게샵·전복샵·꽃게끈·꽃게장·shrimpshop·crabshop·
// shrimpcup는 비밀 표지/금액/메모를 깨지 않음):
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
const KO=['꽃게','대게','문어','낙지','조개','전복','홍합','바지락','가리비','해삼','멍게','성게','해파리','다시마','미역','파래','톳','매생이','청각','우뭇가사리','한천','어묵','맛살','게맛살','새우젓','멸치액젓','굴소스','해물탕','조개구이','꼬막','골뱅이','키조개'];
const EN=['shrimp','crab','squid','octopus','oyster','abalone','mussel','scallop','seaweed','kelp','wakame','hijiki','surimi','anchovy','sardine','pollock','halibut','flounder','catfish','bass','perch','herring','prawn','lobster','crayfish','cuttlefish','jellyfish','urchin','limpet','whelk','cockle','geoduck'];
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
for(const k of ['인증꽃게','공유전복','매직홍합','시드바지락','인증성게','seedShrimp','authCrab','magicSquid','credentialOctopus','sessionOyster']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyVar '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
// 정상 키 보존 + 부분 매칭 경계 (샵/끈/장·shop/cup 복합어는 비밀 아님)
for(const k of ['꽃게이름','전복이름','접속꽃게이름','사진홍합이름','shrimpName','crabName','loginShrimpName','계좌이름','accountName','secretaryName',
 '접속꽃게샵','접속전복샵','접속꽃게끈','loginShrimpshop','loginCrabshop','꽃게샵이름','shrimpshopName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
// 메모 표지
for(const t of ['접속 꽃게 '+V,'인증 전복 '+V,'공유 홍합 '+V,'매직 바지락 '+V,'login shrimp '+V,'seed crab '+V,'auth squid '+V,'magic octopus '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['꽃게 답사 일정 잡음','입금 전복 안내','홍합 안내 문구','꽃게 2명 인부 3명','shrimp visit schedule note',
 '꽃게샵 답사 일정 잡음','전복샵 안내 문구','입금 꽃게끈 안내','shrimpshop guide','crabshop guide']){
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
for(const f of ['수금꽃게','결제전복','정산홍합','현금바지락','거래성게','paidShrimp','depositCrab','settlementSquid','cashOctopus','grossOyster']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtVar '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{꽃게:100},{전복:100},{shrimp:100},{crab:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 꽃게','꽃게 100만원','꽃게: 100만원','100만원 전복','전복 100만원',
 '꽃게샵 100만원','100만원 꽃게샵','전복샵 100만원','꽃게끈 100만원','100만원 꽃게장','shrimpshop 100만원','shrimpcup 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// 날짜 칸·중복 제거/구분 + 날짜 컨테이너
for(const f of ['입금꽃게','결제전복','paymentShrimp','depositCrab','receivedSquid']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['shrimp',{shrimp:OLD}],['꽃게',{꽃게:OLD}],['crab',{crab:OLD}],['전복',{전복:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
// 메모 칸
for(const f of ['입금꽃게','거래전복','paymentShrimp','paymentShrimpNote','depositCrab']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// 기록 id 칸 + id 컨테이너
for(const f of ['입금꽃게','거래전복','전표홍합','paymentShrimp','depositCrab','receiptSquid']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['shrimp',{shrimp:'p1'}],['꽃게',{꽃게:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
// 목록 별칭·추가 항목 별칭
for(const f of ['자금꽃게','돈전복','현금홍합','fundsShrimp','cashCrab','moneySquid']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['꽃게항목','전복기록','shrimpItems','shrimpRows','crabItems']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
// 현장 id 칸
for(const f of ['현장꽃게','공사전복','작업홍합','siteShrimp','projectCrab','jobSquid','caseOctopus']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
// 삭제 표시 (해산물 조리 은유)
for(const flag of [{boiledMoment:NEW},{삶아버린시점:NEW},{삶아버린일시:NEW},{isBoiled:true},{boiled:true},{isBoiledout:true},
 {삶아버린:true},{쪄버린:true},{구워버린:true},{튀겨버린:true},{데쳐버린:true},{삶아져버린:true},{쪄져버린:true},
 {status:'삶아버린'},{status:'삶아버린완료'},{status:'boiled'},{status:'boiledout'},{status:'steamed'},{삶아버린플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['boiledSiteHandle','삶아버린현장핸들','삶아져버린현장핸들','boiledShrimp','삶아버린현장꽃게','삶아져버린현장꽃게','steamedSiteHandle','튀겨버린현장핸들']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidShrimp:['c9']},{trashCrab:['c9']},{deletedSquid:['c9']},{boiledShrimp:['c9']},
 {삭제꽃게:['c9']},{삶아버린꽃게:['c9']},{삭제전복:['c9']},{삶아져버린전복:['c9']},{취소홍합:['c9']},{무효바지락:['c9']}]){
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
for(const w of ['꽃게','전복','홍합','shrimp','crab','squid']){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const r=parseBackupText(JSON.stringify({cases:[{[w]:inner}]}));
  chk('caseWrapBackup '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const r3=parseBackupText(JSON.stringify({cases:{[w]:[caseObj]}}));
  chk('backupCasesWrap '+w, !!(r3&&r3.rawCases.length===1&&r3.rawCases[0].id==='c1'));
}
// 업체 칸·래퍼
for(const pub of [
 {거래처꽃게:'새업체',대표꽃게:'홍길동',연락꽃게:'010-9999-8888',주소꽃게:'안동시 새길 1'},
 {업체꽃게:'새업체',대표꽃게명:'홍길동',업체연락꽃게:'010-9999-8888',업체사업장꽃게:'안동시 새길 1'},
 {상호전복:'새업체',대표자전복:'홍길동',전화전복:'010-9999-8888',소재전복:'안동시 새길 1'},
 {supplierShrimp:'새업체',ownerShrimp:'홍길동',phoneShrimp:'010-9999-8888',addressShrimp:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const w of ['supplierShrimp','supplierCrab','업체꽃게','업체전복','업체홍합','회사꽃게','거래처꽃게']){
  const s2=supplierFromBackup({[w]:{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
// 기록 컨테이너
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={shrimp:x};return x};
for(const [label,log] of [
 ['shrimpMap',{shrimp:{p1:base}}],['crabArr',{crab:[base]}],['꽃게Map',{꽃게:{p1:base}}],['전복Arr',{전복:[base]}],
 ['rowShrimp',[{shrimp:base,meta:{x:1}}]],['row꽃게',[{꽃게:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleShrimpWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['shrimpJson',JSON.stringify({shrimp:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
// 빈값 경계 (자리표시자·0원)
for(const ph of ['무꽃게','꽃게전','무꽃게상태','꽃게전입니다','무전복','전복전']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 꽃게','꽃게 0만원','무꽃게','꽃게전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,{id:'c1',title:'A',paymentsLog:[base]}))===100);
}
// 사진 주소 칸
for(const f of ['imageShrimp','photoCrab','fileSquid','attachmentOctopus','사진꽃게','이미지전복','첨부홍합','사진바지락']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddr '+f, (M(cur,inc).photos||[]).length===2);
}
// 저장본 래퍼
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['shrimp','crab','꽃게','전복','홍합','바지락']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidShrimp','trashCrab','deletedSquid','삭제꽃게','삭제전복','취소홍합']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// 오탐: 기존 계좌 보존, 서술 메모 백업 유지, 업체 계좌 백업 제외
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'꽃게 답사 현장',notes:'전복 안내와 꽃게 위치 확인, 홍합 2명 인부 3명'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('꽃게 답사 현장')&&js.includes('전복 안내')&&js.includes('홍합 2명 인부 3명'));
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
console.log(`round1732 저장·병합 축 ${n}개 통과`);
