// 전수 122차 저장·병합 축 회귀 (포유류 어휘군, src 전체 grep 0건 확인한 미사용만:
// 호랑이·표범·치타·늑대·여우·판다·코끼리·기린·하마·코뿔소·
// 얼룩말·캥거루·코알라·수달·비버·다람쥐·청설모·너구리·오소리·
// 족제비·담비·삵·스라소니·하이에나·자칼·코요테·순록·바이슨·
// 물소·낙타·당나귀·노새, tiger·leopard·cheetah·wolf·fox·panda·elephant·
// giraffe·hippo·rhino·zebra·kangaroo·koala·otter·beaver·squirrel·chipmunk·
// raccoon·badger·weasel·marten·lynx·hyena·jackal·coyote·reindeer·
// moose·bison·llama·alpaca·buffalo·donkey;
// 삭제 은유 흩어버린·날려버린·녹여버린·얼려버린·말려버린·흩어져버린·날려져버린·
// 녹여져버린·얼려져버린·scattered·blownaway·soakedup·driedout·meltedaway.
// 부분 매칭 경계: 호랑이샵·판다샵·호랑이끈·호랑이장·tigershop·leopardshop·
// tigercup는 비밀 표지/금액/메모를 깨지 않음):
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
const KO=['호랑이','표범','치타','늑대','여우','판다','코끼리','기린','하마','코뿔소','얼룩말','캥거루','코알라','수달','비버','다람쥐','청설모','너구리','오소리','족제비','담비','삵','스라소니','하이에나','자칼','코요테','순록','바이슨','물소','낙타','당나귀','노새'];
const EN=['tiger','leopard','cheetah','wolf','fox','panda','elephant','giraffe','hippo','rhino','zebra','kangaroo','koala','otter','beaver','squirrel','chipmunk','raccoon','badger','weasel','marten','lynx','hyena','jackal','coyote','reindeer','moose','bison','llama','alpaca','buffalo','donkey'];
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
for(const k of ['인증호랑이','공유판다','매직코끼리','시드기린','인증캥거루','seedTiger','authLeopard','magicCheetah','credentialWolf','sessionFox']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyVar '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
// 정상 키 보존 + 부분 매칭 경계 (샵/끈/장·shop/cup 복합어는 비밀 아님)
for(const k of ['호랑이이름','판다이름','접속호랑이이름','사진코끼리이름','tigerName','leopardName','loginTigerName','계좌이름','accountName','secretaryName',
 '접속호랑이샵','접속판다샵','접속호랑이끈','loginTigershop','loginLeopardshop','호랑이샵이름','tigershopName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
// 메모 표지
for(const t of ['접속 호랑이 '+V,'인증 판다 '+V,'공유 코끼리 '+V,'매직 기린 '+V,'login tiger '+V,'seed leopard '+V,'auth cheetah '+V,'magic wolf '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['호랑이 답사 일정 잡음','입금 판다 안내','코끼리 안내 문구','호랑이 2명 인부 3명','tiger visit schedule note',
 '호랑이샵 답사 일정 잡음','판다샵 안내 문구','입금 호랑이끈 안내','tigershop guide','leopardshop guide']){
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
for(const f of ['수금호랑이','결제판다','정산코끼리','현금기린','거래캥거루','paidTiger','depositLeopard','settlementCheetah','cashWolf','grossFox']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtVar '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{호랑이:100},{판다:100},{tiger:100},{leopard:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 호랑이','호랑이 100만원','호랑이: 100만원','100만원 판다','판다 100만원',
 '호랑이샵 100만원','100만원 호랑이샵','판다샵 100만원','호랑이끈 100만원','100만원 호랑이장','tigershop 100만원','tigercup 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// 날짜 칸·중복 제거/구분 + 날짜 컨테이너
for(const f of ['입금호랑이','결제판다','paymentTiger','depositLeopard','receivedCheetah']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['tiger',{tiger:OLD}],['호랑이',{호랑이:OLD}],['leopard',{leopard:OLD}],['판다',{판다:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
// 메모 칸
for(const f of ['입금호랑이','거래판다','paymentTiger','paymentTigerNote','depositLeopard']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// 기록 id 칸 + id 컨테이너
for(const f of ['입금호랑이','거래판다','전표코끼리','paymentTiger','depositLeopard','receiptCheetah']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['tiger',{tiger:'p1'}],['호랑이',{호랑이:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
// 목록 별칭·추가 항목 별칭
for(const f of ['자금호랑이','돈판다','현금코끼리','fundsTiger','cashLeopard','moneyCheetah']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['호랑이항목','판다기록','tigerItems','tigerRows','leopardItems']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
// 현장 id 칸
for(const f of ['현장호랑이','공사판다','작업코끼리','siteTiger','projectLeopard','jobCheetah','caseWolf']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
// 삭제 표시 (포유류 흩어짐 은유)
for(const flag of [{scatteredMoment:NEW},{흩어버린시점:NEW},{흩어버린일시:NEW},{isScattered:true},{scattered:true},{isScatteredout:true},
 {흩어버린:true},{날려버린:true},{녹여버린:true},{얼려버린:true},{말려버린:true},{흩어져버린:true},{날려져버린:true},
 {status:'흩어버린'},{status:'흩어버린완료'},{status:'scattered'},{status:'scatteredout'},{status:'blownaway'},{흩어버린플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['scatteredSiteHandle','흩어버린현장핸들','흩어져버린현장핸들','scatteredTiger','흩어버린현장호랑이','흩어져버린현장호랑이','blownawaySiteHandle','얼려버린현장핸들']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidTiger:['c9']},{trashLeopard:['c9']},{deletedCheetah:['c9']},{scatteredTiger:['c9']},
 {삭제호랑이:['c9']},{흩어버린호랑이:['c9']},{삭제판다:['c9']},{흩어져버린판다:['c9']},{취소코끼리:['c9']},{무효기린:['c9']}]){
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
for(const w of ['호랑이','판다','코끼리','tiger','leopard','cheetah']){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const r=parseBackupText(JSON.stringify({cases:[{[w]:inner}]}));
  chk('caseWrapBackup '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const r3=parseBackupText(JSON.stringify({cases:{[w]:[caseObj]}}));
  chk('backupCasesWrap '+w, !!(r3&&r3.rawCases.length===1&&r3.rawCases[0].id==='c1'));
}
// 업체 칸·래퍼
for(const pub of [
 {거래처호랑이:'새업체',대표호랑이:'홍길동',연락호랑이:'010-9999-8888',주소호랑이:'안동시 새길 1'},
 {업체호랑이:'새업체',대표호랑이명:'홍길동',업체연락호랑이:'010-9999-8888',업체사업장호랑이:'안동시 새길 1'},
 {상호판다:'새업체',대표자판다:'홍길동',전화판다:'010-9999-8888',소재판다:'안동시 새길 1'},
 {supplierTiger:'새업체',ownerTiger:'홍길동',phoneTiger:'010-9999-8888',addressTiger:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const w of ['supplierTiger','supplierLeopard','업체호랑이','업체판다','업체코끼리','회사호랑이','거래처호랑이']){
  const s2=supplierFromBackup({[w]:{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
// 기록 컨테이너
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={tiger:x};return x};
for(const [label,log] of [
 ['tigerMap',{tiger:{p1:base}}],['leopardArr',{leopard:[base]}],['호랑이Map',{호랑이:{p1:base}}],['판다Arr',{판다:[base]}],
 ['rowTiger',[{tiger:base,meta:{x:1}}]],['row호랑이',[{호랑이:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleTigerWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['tigerJson',JSON.stringify({tiger:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
// 빈값 경계 (자리표시자·0원)
for(const ph of ['무호랑이','호랑이전','무호랑이상태','호랑이전입니다','무판다','판다전']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 호랑이','호랑이 0만원','무호랑이','호랑이전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,{id:'c1',title:'A',paymentsLog:[base]}))===100);
}
// 사진 주소 칸
for(const f of ['imageTiger','photoLeopard','fileCheetah','attachmentWolf','사진호랑이','이미지판다','첨부코끼리','사진기린']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddr '+f, (M(cur,inc).photos||[]).length===2);
}
// 저장본 래퍼
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['tiger','leopard','호랑이','판다','코끼리','기린']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidTiger','trashLeopard','deletedCheetah','삭제호랑이','삭제판다','취소코끼리']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// 오탐: 기존 계좌 보존, 서술 메모 백업 유지, 업체 계좌 백업 제외
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'호랑이 답사 현장',notes:'판다 안내와 호랑이 위치 확인, 코끼리 2명 인부 3명'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('호랑이 답사 현장')&&js.includes('판다 안내')&&js.includes('코끼리 2명 인부 3명'));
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
console.log(`round1742 저장·병합 축 ${n}개 통과`);
