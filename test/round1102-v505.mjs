// 전수 58차 저장·병합 축 회귀 (식물·정원 어휘군): 비밀 키 새 접미사
// (loginSprout·seedBlossom·magicTendril·authSeedling·접속새싹·인증꽃잎·
// 공유덩굴·접속모종), 메모 표지(접속 새싹·매직 덩굴·인증 꽃잎·
// login sprout·magic tendril), 금액 칸·객체·문자열(receivedHarvest·
// grossHarvest·입금수확·입금열매·{harvest:100}·100만원 수확·수확 100만원·
// 열매 100만원), 날짜·메모·id 칸(paymentSolstice·입금절기·입금계절·
// paymentBloom·입금꽃말·입금개화·paymentCultivar·입금품종),
// 목록 별칭(fundsOrchard·cashOrchard·입금과수원·자금과수원·
// flowerbedItems·화단항목·화단기록), 현장 id 칸(현장품종·siteCultivar),
// 삭제 표시(가지치기시점·가지치기일시·isPruned·status 가지치기됨),
// 삭제 현장 칸(가지치기현장핸들·pruneCultivar·삭제현장품종),
// 삭제 래퍼(voidSprout·deletedBlossom·삭제새싹·가지치기꽃잎),
// 래퍼(sprout·blossom·tendril·seedling·새싹·꽃잎·덩굴·모종),
// 업체 칸·래퍼(거래처수확·상호수확·supplierHarvest·supplierSprout·업체새싹),
// 기록 컨테이너({sprout:{p1:입금}}·열두 겹 JSON·BOM 열 겹 JSON),
// 빈값 경계(미개화·개화전·꽃없음·미개화상태·개화전입니다),
// 사진 주소 칸(imageCultivar·사진품종·사진수확),
// 저장본 래퍼(voidSprout·삭제새싹),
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

for(const k of ['loginSprout','seedSprout','authSprout','magicSprout','loginBlossom','seedBlossom','authTendril','loginTendril','seedSeedling','magicSeedling','loginPetal','authPetal','credentialSprout','sessionBlossom',
 '접속새싹','로그인새싹','공유새싹','인증새싹','시드새싹','매직새싹','접속꽃잎','인증꽃잎','공유꽃잎','접속덩굴','인증덩굴','접속모종','공유모종','인증모종','접속뿌리','매직뿌리','공유줄기']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginSproutName','authBlossomName','접속새싹이름','인증꽃잎이름','sproutName','새싹이름','photoSproutName','사진새싹이름','loginPetalName','공유덩굴이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 새싹 '+V,'인증 꽃잎 '+V,'공유 덩굴 '+V,'매직 모종 '+V,'접속 뿌리 '+V,'login sprout '+V,'seed blossom '+V,'auth tendril '+V,'magic seedling '+V,'login petal '+V,'credential sprout '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 새싹 위치','매직 덩굴 안내','login sprout name','login blossom guide','인증 꽃잎 안내','새싹 도색 일정 잡음','입금 품종 안내','수확 안내 문구','꽃잎 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedHarvest','paidHarvest','depositHarvest','settlementHarvest','cashHarvest','grossHarvest','receivedBounty','paidBounty','depositCrop','settlementCrop','receivedFruit','paidFruit',
 '입금수확','수금수확','받은수확','결제수확','정산수확','현금수확','입금열매','수금열매','결제결실','정산결실','입금작물','거래작물','입금과실','정산과실']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedHarvest:100},{입금수확:100},{입금열매:100},{harvest:100},{bounty:100},{crop:100},{fruit:100},{수확:100},{열매:100},{결실:100},{작물:100},{과실:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 수확','수확 100만원','수확: 100만원','100만원 열매','열매 100만원','결실 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidSolstice','depositSolstice','receivedSolstice','paymentSolstice','입금절기','수금절기','거래절기','결제절기',
 'paymentEquinox','depositEquinox','입금계절','거래계절','입금춘분']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['solstice',{solstice:OLD}],['절기',{절기:OLD}],['equinox',{equinox:OLD}],['계절',{계절:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentBloom','depositBloom','transferBloom','receiptBloom','입금꽃말','결제꽃말','거래꽃말','수금꽃말',
 'paymentBloomNote','depositBloomNote','입금개화','거래개화']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentCultivar','depositCultivar','receiptCultivar','transactionCultivar','입금품종','거래품종','전표품종','수금품종']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['cultivar',{cultivar:'p1'}],['품종',{품종:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsOrchard','cashOrchard','moneyOrchard','fundsGreenhouse',
 '자금과수원','돈과수원','현금과수원','입금과수원','수금온실','거래온실']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['flowerbedItems','flowerbedRows','greenhouseItems','화단항목','화단기록','열매항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장품종','공사품종','작업품종','siteCultivar','projectCultivar','jobCultivar','caseCultivar']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{pruneMoment:NEW},{가지치기시점:NEW},{가지치기일시:NEW},
 {isPruned:true},{pruned:true},
 {가지치기됨:true},{status:'가지치기됨'},{status:'가지치기완료'},{status:'pruned'},
 {가지치기플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['prunedSiteHandle','prunedCaseCultivar',
 '가지치기현장핸들','가지치기된현장핸들','가지치기현장별칭',
 'pruneCultivar','삭제현장품종','지워진현장품종']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidSprout:['c9']},{cancelSprout:['c9']},{trashBlossom:['c9']},{removalTendril:['c9']},{deletedSeedling:['c9']},
 {삭제새싹:['c9']},{가지치기새싹:['c9']},{삭제꽃잎:['c9']},{가지치기꽃잎:['c9']},{취소덩굴:['c9']},{무효모종:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['sprout','blossom','tendril','seedling','petal','새싹','꽃잎','덩굴','모종','뿌리']){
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
 {거래처수확:'새업체',대표수확:'홍길동',연락수확:'010-9999-8888',주소수확:'안동시 새길 1'},
 {업체수확:'새업체',대표수확명:'홍길동',업체연락수확:'010-9999-8888',업체사업장수확:'안동시 새길 1'},
 {상호수확:'새업체',대표자수확:'홍길동',전화수확:'010-9999-8888',소재수확:'안동시 새길 1'},
 {supplierHarvest:'새업체',ownerHarvest:'홍길동',phoneHarvest:'010-9999-8888',addressHarvest:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierSprout',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체새싹',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사꽃잎',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierBlossom',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체덩굴',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처모종',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nest=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=JSON.stringify(x);return x};
for(const [label,log] of [
 ['sproutMap',{sprout:{p1:base}}],['blossomArr',{blossom:[base]}],['새싹Map',{새싹:{p1:base}}],['꽃잎Arr',{꽃잎:[base]}],
 ['rowSprout',[{sprout:base,meta:{x:1}}]],['rowBlossom',[{blossom:base,meta:{x:1}}]],['row새싹',[{새싹:base,meta:{x:1}}]],
 ['duodecupleJson',nest([base],12)],
 ['bomDecupleJson',JSON.stringify(String.fromCharCode(0xfeff)+nest([base],9))],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['미개화','개화전','꽃없음','미개화상태','개화전입니다','미개화 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 수확','수확 0만원','미개화','개화전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageCultivar','photoCultivar','fileCultivar','attachmentCultivar','사진품종','이미지품종','첨부품종','사진수확','첨부수확']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['sprout','blossom','tendril','새싹','꽃잎','덩굴','모종','뿌리']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidSprout','trashBlossom','deletedSeedling','삭제새싹','삭제꽃잎','취소덩굴']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'새싹 답사 현장',notes:'수확 안내와 새싹 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('새싹 답사 현장')&&js.includes('수확 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1102 저장·병합 축 ${n}개 통과`);
