// 전수 110차 저장·병합 축 회귀 (가구 어휘군: 소파·식탁·책상·침대·옷장·서랍장·책장·신발장·
// 화장대·협탁·의자·테이블·선반·수납장·장롱·거울·조명스탠드, sofa·wardrobe·bookcase·dresser·
// bunkbed·diningtable·writingdesk·shoecabinet·vanity·mirror·lampstand·folded·접힌·접혀진;
// 기존 문서게이트/분류 경계와 겹치는 단어는 이 프로브 문맥 안에서만 사용):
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

for(const k of ['loginSofa','seedSofa','authSofa','magicSofa','loginWardrobe','seedWardrobe','authBookcase','loginDresser','seedBunkbed','magicBunkbed','loginDiningtable','authDiningtable','credentialSofa','sessionWardrobe','loginLampstand','authMirror',
 '접속소파','로그인소파','공유소파','인증소파','시드소파','매직소파','접속옷장','인증옷장','공유옷장','접속책장','인증책장','접속서랍장','공유서랍장','인증서랍장','접속신발장','매직조명스탠드','공유거울','접속의자','인증테이블']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginSofaName','authWardrobeName','접속소파이름','인증옷장이름','sofaName','소파이름','photoSofaName','사진소파이름','loginDiningtableName','공유화장대이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 소파 '+V,'인증 옷장 '+V,'공유 책장 '+V,'매직 서랍장 '+V,'접속 신발장 '+V,'login sofa '+V,'seed wardrobe '+V,'auth bookcase '+V,'magic dresser '+V,'login bunkbed '+V,'credential sofa '+V,'login shoecabinet '+V,'접속 장롱 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 소파 위치','매직 서랍장 안내','login sofa name','login wardrobe guide','인증 옷장 안내','소파 비치 일정 잡음','입금 협탁 안내','화장대 안내 문구','옷장 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedSofa','paidSofa','depositSofa','settlementSofa','cashSofa','grossSofa','receivedWardrobe','paidWardrobe','grossWardrobe','settlementWardrobe','receivedBookcase','paidBookcase',
 '입금화장대','수금화장대','받은화장대','결제화장대','정산화장대','현금화장대','입금협탁','수금협탁','결제침대','정산침대','입금침대','거래선반']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedSofa:100},{입금화장대:100},{입금협탁:100},{dresser:100},{bunkbed:100},{diningtable:100},{화장대:100},{협탁:100},{침대:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 화장대','화장대 100만원','화장대: 100만원','100만원 협탁','협탁 100만원','침대 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidDresser','depositDresser','receivedDresser','paymentDresser','입금식탁','수금식탁','거래식탁','결제식탁',
 'paymentBunkbed','depositBunkbed','입금신발장','거래신발장']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['dresser',{dresser:OLD}],['식탁',{식탁:OLD}],['bunkbed',{bunkbed:OLD}],['신발장',{신발장:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentDiningtable','depositDiningtable','transferDiningtable','receiptDiningtable','입금책상','결제책상','거래책상','수금책상',
 'paymentDiningtableNote','depositDiningtableNote','입금화장대','거래화장대','paymentWritingdesk','수금화장대']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentWardrobe','depositWardrobe','receiptWardrobe','transactionWardrobe','입금협탁','거래수납장','전표협탁','수금협탁']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['wardrobe',{wardrobe:'p1'}],['협탁',{협탁:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsSofa','cashWardrobe','moneyBookcase','fundsDresser',
 '자금소파','돈옷장','현금책장','입금서랍장','수금화장대','거래협탁']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['sofaItems','sofaRows','wardrobeItems','소파항목','소파기록','화장대항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장협탁','공사협탁','작업협탁','siteWardrobe','projectWardrobe','jobWardrobe','caseWardrobe']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{foldedMoment:NEW},{접힌시점:NEW},{접힌일시:NEW},
 {isFolded:true},{folded:true},{isFoldedup:true},
 {접힌:true},{status:'접힌'},{status:'접힌완료'},{status:'folded'},{status:'foldedup'},
 {접힌플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['foldedSiteHandle','foldedCaseWardrobe',
 '접힌된현장핸들','접힌되어진현장핸들','접힌현장별칭',
 'foldedWardrobe','접힌현장협탁','접힌된현장협탁','접혀진현장협탁']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidSofa:['c9']},{cancelSofa:['c9']},{trashWardrobe:['c9']},{removalBookcase:['c9']},{deletedDresser:['c9']},
 {삭제소파:['c9']},{접힌된소파:['c9']},{삭제옷장:['c9']},{접힌된옷장:['c9']},{취소책장:['c9']},{무효서랍장:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['sofa','wardrobe','bookcase','dresser','bunkbed','diningtable','writingdesk','shoecabinet','소파','옷장','책장','서랍장','침대','식탁','책상','신발장']){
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
 {거래처화장대:'새업체',대표화장대:'홍길동',연락화장대:'010-9999-8888',주소화장대:'안동시 새길 1'},
 {업체화장대:'새업체',대표화장대명:'홍길동',업체연락화장대:'010-9999-8888',업체사업장화장대:'안동시 새길 1'},
 {상호협탁:'새업체',대표자협탁:'홍길동',전화협탁:'010-9999-8888',소재협탁:'안동시 새길 1'},
 {supplierSofa:'새업체',ownerSofa:'홍길동',phoneSofa:'010-9999-8888',addressSofa:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierWardrobe',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체소파',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사옷장',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierBookcase',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체책장',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처서랍장',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={sofa:x};return x};
for(const [label,log] of [
 ['sofaMap',{sofa:{p1:base}}],['wardrobeArr',{wardrobe:[base]}],['소파Map',{소파:{p1:base}}],['옷장Arr',{옷장:[base]}],
 ['rowSofa',[{sofa:base,meta:{x:1}}]],['rowWardrobe',[{wardrobe:base,meta:{x:1}}]],['row소파',[{소파:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleSofaWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['sofaJson',JSON.stringify({sofa:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무옷장','옷장전','책장없음','무옷장상태','옷장전입니다','무옷장 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 화장대','화장대 0만원','무옷장','옷장전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageWardrobe','photoWardrobe','fileWardrobe','attachmentWardrobe','사진협탁','이미지협탁','첨부협탁','사진소파','첨부소파']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['sofa','wardrobe','bookcase','소파','옷장','책장','서랍장','화장대']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidSofa','trashWardrobe','deletedDresser','삭제소파','삭제옷장','취소책장']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'소파 답사 현장',notes:'화장대 안내와 소파 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('소파 답사 현장')&&js.includes('화장대 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1622 저장·병합 축 ${n}개 통과`);
