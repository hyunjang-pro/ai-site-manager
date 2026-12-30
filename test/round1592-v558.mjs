// 전수 107차 저장·병합 축 회귀 (파충류·양서류 어휘군, 기존 src/ 전체 grep 0건 확인:
// 카멜레온·이구아나·게코·악어·거북·개구리·도롱뇽·올챙이·살모사·코브라·
// 허물벗은·동면한·gecko·chameleon·iguana·crocodile·alligator·turtle·
// frog·salamander·tadpole·hibernating·shedskin
// (도마뱀·두꺼비·toad 등 src 기존 사용어는 제외)):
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

for(const k of ['loginGecko','seedGecko','authGecko','magicGecko','loginChameleon','seedChameleon','authIguana','loginCrocodile','seedAlligator','magicAlligator','loginTurtle','authTurtle','credentialGecko','sessionChameleon','loginSalamander','authTadpole',
 '접속카멜레온','로그인카멜레온','공유카멜레온','인증카멜레온','시드카멜레온','매직카멜레온','접속이구아나','인증이구아나','공유이구아나','접속게코','인증게코','접속악어','공유악어','인증악어','접속올챙이','매직올챙이','공유살모사','접속코브라','인증도롱뇽']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginGeckoName','authChameleonName','접속카멜레온이름','인증이구아나이름','geckoName','카멜레온이름','photoGeckoName','사진카멜레온이름','loginTurtleName','공유살모사이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 카멜레온 '+V,'인증 이구아나 '+V,'공유 게코 '+V,'매직 악어 '+V,'접속 올챙이 '+V,'login gecko '+V,'seed chameleon '+V,'auth iguana '+V,'magic crocodile '+V,'login alligator '+V,'credential gecko '+V,'login salamander '+V,'접속 코브라 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 카멜레온 위치','매직 악어 안내','login gecko name','login chameleon guide','인증 이구아나 안내','카멜레온 비치 일정 잡음','입금 코브라 안내','살모사 안내 문구','이구아나 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedGecko','paidGecko','depositGecko','settlementGecko','cashGecko','grossGecko','receivedChameleon','paidChameleon','grossChameleon','settlementChameleon','receivedIguana','paidIguana',
 '입금살모사','수금살모사','받은살모사','결제살모사','정산살모사','현금살모사','입금코브라','수금코브라','결제거북','정산거북','입금거북','거래거북']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedGecko:100},{입금살모사:100},{입금코브라:100},{crocodile:100},{alligator:100},{turtle:100},{살모사:100},{코브라:100},{거북:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 살모사','살모사 100만원','살모사: 100만원','100만원 코브라','코브라 100만원','거북 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidCrocodile','depositCrocodile','receivedCrocodile','paymentCrocodile','입금개구리','수금개구리','거래개구리','결제개구리',
 'paymentAlligator','depositAlligator','입금올챙이','거래올챙이']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['crocodile',{crocodile:OLD}],['개구리',{개구리:OLD}],['alligator',{alligator:OLD}],['올챙이',{올챙이:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentTurtle','depositTurtle','transferTurtle','receiptTurtle','입금도롱뇽','결제도롱뇽','거래도롱뇽','수금도롱뇽',
 'paymentTurtleNote','depositTurtleNote','입금살모사','거래살모사','paymentFrog','수금살모사']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentChameleon','depositChameleon','receiptChameleon','transactionChameleon','입금코브라','거래코브라','전표코브라','수금코브라']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['chameleon',{chameleon:'p1'}],['코브라',{코브라:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsGecko','cashChameleon','moneyIguana','fundsCrocodile',
 '자금카멜레온','돈이구아나','현금게코','입금악어','수금살모사','거래코브라']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['geckoItems','geckoRows','chameleonItems','카멜레온항목','카멜레온기록','살모사항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장코브라','공사코브라','작업코브라','siteChameleon','projectChameleon','jobChameleon','caseChameleon']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{hibernatingMoment:NEW},{허물벗은시점:NEW},{허물벗은일시:NEW},
 {isHibernating:true},{hibernating:true},{isShedskin:true},
 {허물벗은:true},{status:'허물벗은'},{status:'허물벗은완료'},{status:'hibernating'},{status:'shedskin'},
 {허물벗은플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['hibernatingSiteHandle','hibernatingCaseChameleon',
 '허물벗은된현장핸들','허물벗은되어진현장핸들','허물벗은현장별칭',
 'hibernatingChameleon','허물벗은현장코브라','허물벗은된현장코브라','동면한현장코브라']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidGecko:['c9']},{cancelGecko:['c9']},{trashChameleon:['c9']},{removalIguana:['c9']},{deletedCrocodile:['c9']},
 {삭제카멜레온:['c9']},{허물벗은된카멜레온:['c9']},{삭제이구아나:['c9']},{허물벗은된이구아나:['c9']},{취소게코:['c9']},{무효악어:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['gecko','chameleon','iguana','crocodile','alligator','turtle','frog','salamander','카멜레온','이구아나','게코','악어','거북','개구리','도롱뇽','올챙이']){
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
 {거래처살모사:'새업체',대표살모사:'홍길동',연락살모사:'010-9999-8888',주소살모사:'안동시 새길 1'},
 {업체살모사:'새업체',대표살모사명:'홍길동',업체연락살모사:'010-9999-8888',업체사업장살모사:'안동시 새길 1'},
 {상호코브라:'새업체',대표자코브라:'홍길동',전화코브라:'010-9999-8888',소재코브라:'안동시 새길 1'},
 {supplierGecko:'새업체',ownerGecko:'홍길동',phoneGecko:'010-9999-8888',addressGecko:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierChameleon',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체카멜레온',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사이구아나',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierIguana',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체게코',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처악어',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={gecko:x};return x};
for(const [label,log] of [
 ['geckoMap',{gecko:{p1:base}}],['chameleonArr',{chameleon:[base]}],['카멜레온Map',{카멜레온:{p1:base}}],['이구아나Arr',{이구아나:[base]}],
 ['rowGecko',[{gecko:base,meta:{x:1}}]],['rowChameleon',[{chameleon:base,meta:{x:1}}]],['row카멜레온',[{카멜레온:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleGeckoWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['geckoJson',JSON.stringify({gecko:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무이구아나','이구아나전','게코없음','무이구아나상태','이구아나전입니다','무이구아나 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 살모사','살모사 0만원','무이구아나','이구아나전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageChameleon','photoChameleon','fileChameleon','attachmentChameleon','사진코브라','이미지코브라','첨부코브라','사진카멜레온','첨부카멜레온']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['gecko','chameleon','iguana','카멜레온','이구아나','게코','악어','살모사']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidGecko','trashChameleon','deletedCrocodile','삭제카멜레온','삭제이구아나','취소게코']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'카멜레온 답사 현장',notes:'살모사 안내와 카멜레온 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('카멜레온 답사 현장')&&js.includes('살모사 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1592 저장·병합 축 ${n}개 통과`);
