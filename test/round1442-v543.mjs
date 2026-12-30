// 전수 92차 저장·병합 축 회귀 (요리·원예 은유 어휘군, 기존 src/ 전체 grep 0건 확인:
// 비료·퇴비·접목·분갈이·물주기·원예·분재·난초·튤립·수국·코스모스·제라늄·허브·로즈마리·라벤더·
// fertilizer·compost·grafting·repotting·mulch·topsoil·planter·seedbed·trellis·pergola·hedge·shrub·flowerpot·
// bonsai·orchid (화분·모종·전지·수확·텃밭·정원·가지치기·garden·seedling·harvest·greenhouse 등
// src 기존 사용어와 농업 겹침 단어는 제외·대체):
// 비밀 키 새 접미사(loginFertilizer·seedCompost·magicGrafting·authRepotting·
// 접속비료·인증퇴비·공유접목·매직분갈이),
// 메모 표지(접속 비료·매직 분갈이·인증 퇴비·login fertilizer·magic grafting),
// 금액 칸·객체·문자열(receivedPlanter·grossSeedbed·입금분재·
// 입금난초·{repotting:100}·100만원 분재·분재 100만원·난초 100만원),
// 날짜·메모·id 칸(paymentPergola·입금수국·입금코스모스·paymentShrub·입금제라늄·
// 입금허브·paymentBonsai·입금로즈마리),
// 목록 별칭(fundsFertilizer·cashCompost·입금분갈이·자금비료·fertilizerItems·비료항목·비료기록),
// 현장 id 칸(현장로즈마리·siteBonsai),
// 삭제 표시(라벤더시점·라벤더일시·isOrchid·status 라벤더),
// 삭제 현장 칸(라벤더된현장핸들·orchidBonsai·라벤더현장로즈마리),
// 삭제 래퍼(voidFertilizer·deletedRepotting·삭제비료·라벤더된퇴비),
// 래퍼(fertilizer·compost·grafting·repotting·mulch·topsoil·비료·퇴비·접목·분갈이·원예·물주기),
// 업체 칸·래퍼(거래처분재·상호난초·supplierPlanter·supplierFertilizer·업체비료),
// 기록 컨테이너({fertilizer:{p1:입금}}·여덟 겹 배열·여덟 겹 fertilizer 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무비료·비료전·퇴비없음), 사진 주소 칸(imageBonsai·사진로즈마리·사진비료),
// 저장본 래퍼(voidFertilizer·삭제비료),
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

for(const k of ['loginFertilizer','seedFertilizer','authFertilizer','magicFertilizer','loginCompost','seedCompost','authGrafting','loginRepotting','seedPlanter','magicPlanter','loginSeedbed','authSeedbed','credentialFertilizer','sessionCompost',
 '접속비료','로그인비료','공유비료','인증비료','시드비료','매직비료','접속퇴비','인증퇴비','공유퇴비','접속접목','인증접목','접속분갈이','공유분갈이','인증분갈이','접속분재','매직분재','공유난초']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginFertilizerName','authCompostName','접속비료이름','인증퇴비이름','fertilizerName','비료이름','photoFertilizerName','사진비료이름','loginSeedbedName','공유난초이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 비료 '+V,'인증 퇴비 '+V,'공유 접목 '+V,'매직 분갈이 '+V,'접속 분재 '+V,'login fertilizer '+V,'seed compost '+V,'auth grafting '+V,'magic repotting '+V,'login planter '+V,'credential fertilizer '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 비료 위치','매직 분갈이 안내','login fertilizer name','login compost guide','인증 퇴비 안내','비료 비치 일정 잡음','입금 로즈마리 안내','분재 안내 문구','퇴비 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedPlanter','paidPlanter','depositPlanter','settlementPlanter','cashPlanter','grossPlanter','receivedSeedbed','paidSeedbed','depositSeedbed','settlementSeedbed','receivedTrellis','paidTrellis',
 '입금분재','수금분재','받은분재','결제분재','정산분재','현금분재','입금난초','수금난초','결제튤립','정산튤립','입금튤립','거래튤립']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedPlanter:100},{입금분재:100},{입금난초:100},{repotting:100},{mulch:100},{topsoil:100},{분재:100},{난초:100},{튤립:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 분재','분재 100만원','분재: 100만원','100만원 난초','난초 100만원','튤립 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidPergola','depositPergola','receivedPergola','paymentPergola','입금수국','수금수국','거래수국','결제수국',
 'paymentHedge','depositHedge','입금코스모스','거래코스모스']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['pergola',{pergola:OLD}],['수국',{수국:OLD}],['hedge',{hedge:OLD}],['코스모스',{코스모스:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentShrub','depositShrub','transferShrub','receiptShrub','입금제라늄','결제제라늄','거래제라늄','수금제라늄',
 'paymentShrubNote','depositShrubNote','입금허브','거래허브','paymentFlowerpot','수금허브']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentBonsai','depositBonsai','receiptBonsai','transactionBonsai','입금로즈마리','거래로즈마리','전표로즈마리','수금로즈마리']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['grafting',{grafting:'p1'}],['로즈마리',{로즈마리:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsFertilizer','cashCompost','moneyGrafting','fundsRepotting',
 '자금비료','돈퇴비','현금접목','입금분갈이','수금분재','거래난초']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['fertilizerItems','fertilizerRows','compostItems','비료항목','비료기록','분재항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장로즈마리','공사로즈마리','작업로즈마리','siteBonsai','projectBonsai','jobBonsai','caseBonsai']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{orchidMoment:NEW},{라벤더시점:NEW},{라벤더일시:NEW},
 {isOrchid:true},{orchid:true},
 {라벤더:true},{status:'라벤더'},{status:'라벤더완료'},{status:'orchid'},
 {라벤더플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['orchidSiteHandle','orchidCaseBonsai',
 '라벤더된현장핸들','라벤더되어진현장핸들','라벤더된현장별칭',
 'orchidBonsai','라벤더현장로즈마리','라벤더된현장로즈마리']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidFertilizer:['c9']},{cancelFertilizer:['c9']},{trashCompost:['c9']},{removalGrafting:['c9']},{deletedRepotting:['c9']},
 {삭제비료:['c9']},{라벤더된비료:['c9']},{삭제퇴비:['c9']},{라벤더된퇴비:['c9']},{취소접목:['c9']},{무효분갈이:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['fertilizer','compost','grafting','repotting','mulch','topsoil','비료','퇴비','접목','분갈이','원예','물주기']){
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
 {거래처분재:'새업체',대표분재:'홍길동',연락분재:'010-9999-8888',주소분재:'안동시 새길 1'},
 {업체분재:'새업체',대표분재명:'홍길동',업체연락분재:'010-9999-8888',업체사업장분재:'안동시 새길 1'},
 {상호난초:'새업체',대표자난초:'홍길동',전화난초:'010-9999-8888',소재난초:'안동시 새길 1'},
 {supplierPlanter:'새업체',ownerPlanter:'홍길동',phonePlanter:'010-9999-8888',addressPlanter:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierFertilizer',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체비료',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사퇴비',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierCompost',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체접목',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처분갈이',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={fertilizer:x};return x};
for(const [label,log] of [
 ['fertilizerMap',{fertilizer:{p1:base}}],['compostArr',{compost:[base]}],['비료Map',{비료:{p1:base}}],['퇴비Arr',{퇴비:[base]}],
 ['rowFertilizer',[{fertilizer:base,meta:{x:1}}]],['rowCompost',[{compost:base,meta:{x:1}}]],['row비료',[{비료:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleFertilizerWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['fertilizerJson',JSON.stringify({fertilizer:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무비료','비료전','퇴비없음','무비료상태','비료전입니다','무비료 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 분재','분재 0만원','무비료','비료전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageBonsai','photoBonsai','fileBonsai','attachmentBonsai','사진로즈마리','이미지로즈마리','첨부로즈마리','사진비료','첨부비료']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['fertilizer','compost','grafting','비료','퇴비','접목','분갈이','분재']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidFertilizer','trashCompost','deletedRepotting','삭제비료','삭제퇴비','취소접목']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'비료 답사 현장',notes:'분재 안내와 비료 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('비료 답사 현장')&&js.includes('분재 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1442 저장·병합 축 ${n}개 통과`);
