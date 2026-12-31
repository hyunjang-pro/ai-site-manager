// 전수 124차 저장·병합 축 회귀 (향신료·양념 어휘군, src 전체 grep 0건 확인한 미사용만:
// 계피·강황·커민·넛메그·사프란·카다멈·정향·팔각·로즈메리·오레가노·
// 바질·파슬리·세이지·타라곤·머스터드·와사비·겨자·초피·들깨·
// 참깨·깨소금·맛소금·식초·참기름·들기름·물엿·조청·카레가루·
// 칠리가루·양파가루·마늘가루·울금, turmeric·cumin·nutmeg·vanilla·saffron·cardamom·clove·
// anise·rosemary·thyme·oregano·basil·parsley·cilantro·dill·tarragon·mustard·
// wasabi·cinnamon·paprika·chili·curry·vinegar·sesame·perilla·ginger·
// fennel·coriander·fenugreek·sumac·mace·allspice;
// 삭제 은유 절여버린·볶아버린·졸여버린·무쳐버린·삭혀버린·담가버린·갈아버린·
// 으깨버린·버무려버린·pickled·marinated·seasonedaway·spicedaway·simmeredaway.
// 부분 매칭 경계: 계피통·카다멈통·계피병·계피봉지·turmericjar·cuminjar·
// turmericbottle는 비밀 표지/금액/메모를 깨지 않음):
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
const KO=['계피','강황','커민','넛메그','사프란','카다멈','정향','팔각','로즈메리','오레가노','바질','파슬리','세이지','타라곤','머스터드','와사비','겨자','초피','들깨','참깨','깨소금','맛소금','식초','참기름','들기름','물엿','조청','카레가루','칠리가루','양파가루','마늘가루','울금'];
const EN=['turmeric','cumin','nutmeg','vanilla','saffron','cardamom','clove','anise','rosemary','thyme','oregano','basil','parsley','cilantro','dill','tarragon','mustard','wasabi','cinnamon','paprika','chili','curry','vinegar','sesame','perilla','ginger','fennel','coriander','fenugreek','sumac','mace','allspice'];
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
for(const k of ['인증계피','공유카다멈','매직정향','시드팔각','인증파슬리','seedTurmeric','authCumin','magicNutmeg','credentialVanilla','sessionSaffron']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyVar '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
// 정상 키 보존 + 부분 매칭 경계 (통/병/장·jar/bottle 복합어는 비밀 아님)
for(const k of ['계피이름','카다멈이름','접속계피이름','사진정향이름','turmericName','cuminName','loginTurmericName','계좌이름','accountName','secretaryName',
 '접속계피통','접속카다멈통','접속계피병','loginTurmericjar','loginCuminjar','계피통이름','turmericjarName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
// 메모 표지
for(const t of ['접속 계피 '+V,'인증 카다멈 '+V,'공유 정향 '+V,'매직 팔각 '+V,'login turmeric '+V,'seed cumin '+V,'auth nutmeg '+V,'magic vanilla '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['계피 답사 일정 잡음','입금 카다멈 안내','정향 안내 문구','계피 2명 인부 3명','turmeric visit schedule note',
 '계피통 답사 일정 잡음','카다멈통 안내 문구','입금 계피병 안내','turmericjar guide','cuminjar guide']){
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
for(const f of ['수금계피','결제카다멈','정산정향','현금팔각','거래파슬리','paidTurmeric','depositCumin','settlementNutmeg','cashVanilla','grossSaffron']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtVar '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{계피:100},{카다멈:100},{turmeric:100},{cumin:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 계피','계피 100만원','계피: 100만원','100만원 카다멈','카다멈 100만원',
 '계피통 100만원','100만원 계피통','카다멈통 100만원','계피병 100만원','100만원 계피봉지','turmericjar 100만원','turmericbottle 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// 날짜 칸·중복 제거/구분 + 날짜 컨테이너
for(const f of ['입금계피','결제카다멈','paymentTurmeric','depositCumin','receivedNutmeg']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['turmeric',{turmeric:OLD}],['계피',{계피:OLD}],['cumin',{cumin:OLD}],['카다멈',{카다멈:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
// 메모 칸
for(const f of ['입금계피','거래카다멈','paymentTurmeric','paymentTurmericNote','depositCumin']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// 기록 id 칸 + id 컨테이너
for(const f of ['입금계피','거래카다멈','전표정향','paymentTurmeric','depositCumin','receiptNutmeg']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['turmeric',{turmeric:'p1'}],['계피',{계피:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
// 목록 별칭·추가 항목 별칭
for(const f of ['자금계피','돈카다멈','현금정향','fundsTurmeric','cashCumin','moneyNutmeg']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['계피항목','카다멈기록','turmericItems','turmericRows','cuminItems']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
// 현장 id 칸
for(const f of ['현장계피','공사카다멈','작업정향','siteTurmeric','projectCumin','jobNutmeg','caseVanilla']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
// 삭제 표시 (양념 절임·볶음 은유)
for(const flag of [{pickledMoment:NEW},{절여버린시점:NEW},{절여버린일시:NEW},{isPickled:true},{pickled:true},{isPickledaway:true},
 {절여버린:true},{볶아버린:true},{졸여버린:true},{무쳐버린:true},{삭혀버린:true},{담가버린:true},{갈아버린:true},
 {status:'절여버린'},{status:'절여버린완료'},{status:'pickled'},{status:'pickledaway'},{status:'marinated'},{절여버린플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['pickledSiteHandle','절여버린현장핸들','담가버린현장핸들','pickledTurmeric','절여버린현장계피','담가버린현장계피','marinatedSiteHandle','무쳐버린현장핸들']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidTurmeric:['c9']},{trashCumin:['c9']},{deletedNutmeg:['c9']},{pickledTurmeric:['c9']},
 {삭제계피:['c9']},{절여버린계피:['c9']},{삭제카다멈:['c9']},{담가버린카다멈:['c9']},{취소정향:['c9']},{무효팔각:['c9']}]){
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
for(const w of ['계피','카다멈','정향','turmeric','cumin','nutmeg']){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const r=parseBackupText(JSON.stringify({cases:[{[w]:inner}]}));
  chk('caseWrapBackup '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const r3=parseBackupText(JSON.stringify({cases:{[w]:[caseObj]}}));
  chk('backupCasesWrap '+w, !!(r3&&r3.rawCases.length===1&&r3.rawCases[0].id==='c1'));
}
// 업체 칸·래퍼
for(const pub of [
 {거래처계피:'새업체',대표계피:'홍길동',연락계피:'010-9999-8888',주소계피:'안동시 새길 1'},
 {업체계피:'새업체',대표계피명:'홍길동',업체연락계피:'010-9999-8888',업체사업장계피:'안동시 새길 1'},
 {상호카다멈:'새업체',대표자카다멈:'홍길동',전화카다멈:'010-9999-8888',소재카다멈:'안동시 새길 1'},
 {supplierTurmeric:'새업체',ownerTurmeric:'홍길동',phoneTurmeric:'010-9999-8888',addressTurmeric:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const w of ['supplierTurmeric','supplierCumin','업체계피','업체카다멈','업체정향','회사계피','거래처계피']){
  const s2=supplierFromBackup({[w]:{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
// 기록 컨테이너
const jarArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const jarWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={turmeric:x};return x};
for(const [label,log] of [
 ['turmericMap',{turmeric:{p1:base}}],['cuminArr',{cumin:[base]}],['계피Map',{계피:{p1:base}}],['카다멈Arr',{카다멈:[base]}],
 ['rowTurmeric',[{turmeric:base,meta:{x:1}}]],['row계피',[{계피:base,meta:{x:1}}]],
 ['octupleArray',jarArr(base,8)],
 ['octupleTurmericWrap',jarWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['turmericJson',JSON.stringify({turmeric:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
// 빈값 경계 (자리표시자·0원)
for(const ph of ['무계피','계피전','무계피상태','계피전입니다','무카다멈','카다멈전']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 계피','계피 0만원','무계피','계피전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,{id:'c1',title:'A',paymentsLog:[base]}))===100);
}
// 사진 주소 칸
for(const f of ['imageTurmeric','photoCumin','fileNutmeg','attachmentVanilla','사진계피','이미지카다멈','첨부정향','사진팔각']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddr '+f, (M(cur,inc).photos||[]).length===2);
}
// 저장본 래퍼
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['turmeric','cumin','계피','카다멈','정향','팔각']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidTurmeric','trashCumin','deletedNutmeg','삭제계피','삭제카다멈','취소정향']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// 오탐: 기존 계좌 보존, 서술 메모 백업 유지, 업체 계좌 백업 제외
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'계피 답사 현장',notes:'카다멈 안내와 계피 위치 확인, 정향 2명 인부 3명'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('계피 답사 현장')&&js.includes('카다멈 안내')&&js.includes('정향 2명 인부 3명'));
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
console.log(`round1762 저장·병합 축 ${n}개 통과`);
