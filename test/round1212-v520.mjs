// 전수 69차 저장·병합 축 회귀 (어업 어휘군): 비밀 키 새 접미사
// (loginTrawler·seedSeine·magicBuoy·authHarpoon·접속어선·인증그물·
// 공유부표·매직작살), 메모 표지(접속 어선·매직 작살·인증 그물·
// login trawler·magic buoy), 금액 칸·객체·문자열(receivedWeir·
// grossFyke·입금통발·입금죽방·{weir:100}·100만원 통발·
// 통발 100만원·죽방 100만원), 날짜·메모·id 칸(paymentLongline·입금주낙·
// 입금연승·paymentTackle·입금미끼·입금떡밥·paymentBobber·입금낚시찌),
// 목록 별칭(fundsTrawler·cashSeine·입금작살·자금어선·trawlerItems·
// 어선항목·어선기록), 현장 id 칸(현장낚시찌·siteBobber), 삭제 표시
// (방류시점·방류일시·isCastaway·status 방류), 삭제 현장 칸
// (방류된현장핸들·castawayBobber·방류현장낚시찌), 삭제 래퍼(voidTrawler·
// deletedSeine·삭제어선·방류된그물), 래퍼(trawler·seine·buoy·
// harpoon·weir·fyke·어선·그물·부표·작살·통발·어망), 업체 칸·래퍼
// (거래처통발·상호죽방·supplierWeir·supplierTrawler·업체어선),
// 기록 컨테이너({trawler:{p1:입금}}·여덟 겹 배열·여덟 겹 어선 래퍼·BOM 이중 JSON),
// 빈값 경계(무어선·어선전·그물없음), 사진 주소 칸(imageBobber·
// 사진낚시찌·사진어선), 저장본 래퍼(voidTrawler·삭제어선),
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

for(const k of ['loginTrawler','seedTrawler','authTrawler','magicTrawler','loginSeine','seedSeine','authBuoy','loginHarpoon','seedWeir','magicWeir','loginFyke','authFyke','credentialTrawler','sessionSeine',
 '접속어선','로그인어선','공유어선','인증어선','시드어선','매직어선','접속그물','인증그물','공유그물','접속부표','인증부표','접속작살','공유작살','인증작살','접속통발','매직통발','공유어망']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginTrawlerName','authSeineName','접속어선이름','인증그물이름','trawlerName','어선이름','photoTrawlerName','사진어선이름','loginFykeName','공유어망이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 어선 '+V,'인증 그물 '+V,'공유 부표 '+V,'매직 작살 '+V,'접속 통발 '+V,'login trawler '+V,'seed seine '+V,'auth buoy '+V,'magic harpoon '+V,'login fyke '+V,'credential trawler '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 어선 위치','매직 작살 안내','login trawler name','login seine guide','인증 그물 안내','어선 도색 일정 잡음','입금 낚시찌 안내','통발 안내 문구','그물 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedWeir','paidWeir','depositWeir','settlementWeir','cashWeir','grossWeir','receivedFyke','paidFyke','depositFyke','settlementFyke','receivedGillnet','paidGillnet',
 '입금통발','수금통발','받은통발','결제통발','정산통발','현금통발','입금죽방','수금죽방','결제어살','정산어살','입금어살','거래어살']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedWeir:100},{입금통발:100},{입금죽방:100},{weir:100},{fyke:100},{gillnet:100},{통발:100},{죽방:100},{어살:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 통발','통발 100만원','통발: 100만원','100만원 죽방','죽방 100만원','어살 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidLongline','depositLongline','receivedLongline','paymentLongline','입금주낙','수금주낙','거래주낙','결제주낙',
 'paymentTrotline','depositTrotline','입금연승','거래연승']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['longline',{longline:OLD}],['주낙',{주낙:OLD}],['trotline',{trotline:OLD}],['연승',{연승:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentTackle','depositTackle','transferTackle','receiptTackle','입금미끼','결제미끼','거래미끼','수금미끼',
 'paymentTackleNote','depositTackleNote','입금떡밥','거래떡밥','paymentLure','수금떡밥']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentBobber','depositBobber','receiptBobber','transactionBobber','입금낚시찌','거래낚시찌','전표낚시찌','수금낚시찌']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['bobber',{bobber:'p1'}],['낚시찌',{낚시찌:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsTrawler','cashSeine','moneyBuoy','fundsHarpoon',
 '자금어선','돈그물','현금부표','입금작살','수금통발','거래어망']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['trawlerItems','trawlerRows','seineItems','어선항목','어선기록','통발항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장낚시찌','공사낚시찌','작업낚시찌','siteBobber','projectBobber','jobBobber','caseBobber']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{castawayMoment:NEW},{방류시점:NEW},{방류일시:NEW},
 {isCastaway:true},{castaway:true},
 {방류:true},{status:'방류'},{status:'방류완료'},{status:'castaway'},
 {방류플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['castawaySiteHandle','castawayCaseBobber',
 '방류된현장핸들','방류되어진현장핸들','방류된현장별칭',
 'castawayBobber','방류현장낚시찌','방류된현장낚시찌']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidTrawler:['c9']},{cancelTrawler:['c9']},{trashSeine:['c9']},{removalBuoy:['c9']},{deletedHarpoon:['c9']},
 {삭제어선:['c9']},{방류된어선:['c9']},{삭제그물:['c9']},{방류된그물:['c9']},{취소부표:['c9']},{무효작살:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['trawler','seine','buoy','harpoon','weir','fyke','어선','그물','부표','작살','통발','어망']){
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
 {거래처통발:'새업체',대표통발:'홍길동',연락통발:'010-9999-8888',주소통발:'안동시 새길 1'},
 {업체통발:'새업체',대표통발명:'홍길동',업체연락통발:'010-9999-8888',업체사업장통발:'안동시 새길 1'},
 {상호죽방:'새업체',대표자죽방:'홍길동',전화죽방:'010-9999-8888',소재죽방:'안동시 새길 1'},
 {supplierWeir:'새업체',ownerWeir:'홍길동',phoneWeir:'010-9999-8888',addressWeir:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierTrawler',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체어선',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사그물',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierSeine',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체부표',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처작살',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={trawler:x};return x};
for(const [label,log] of [
 ['trawlerMap',{trawler:{p1:base}}],['seineArr',{seine:[base]}],['어선Map',{어선:{p1:base}}],['그물Arr',{그물:[base]}],
 ['rowTrawler',[{trawler:base,meta:{x:1}}]],['rowSeine',[{seine:base,meta:{x:1}}]],['row어선',[{어선:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleTrawlerWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무어선','어선전','그물없음','무어선상태','어선전입니다','무어선 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 통발','통발 0만원','무어선','어선전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageBobber','photoBobber','fileBobber','attachmentBobber','사진낚시찌','이미지낚시찌','첨부낚시찌','사진어선','첨부어선']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['trawler','seine','buoy','어선','그물','부표','작살','통발']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidTrawler','trashSeine','deletedHarpoon','삭제어선','삭제그물','취소부표']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'어선 답사 현장',notes:'통발 안내와 어선 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('어선 답사 현장')&&js.includes('통발 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1212 저장·병합 축 ${n}개 통과`);
