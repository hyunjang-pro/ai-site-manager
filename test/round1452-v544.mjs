// 전수 93차 저장·병합 축 회귀 (도서관·책 은유 어휘군, 기존 src/ 전체 grep 0건 확인:
// 열람실·사서·색인·장서·목차·부록·신간·전집·총서·단행본·문고본·양장본·책등·띠지·절판·
// bookshelf·readingroom·librarian·catalog·appendix·dustjacket·hardcover·outofprint·monograph
// (서가·대출·도서관·표지·책갈피·목록·반납·책장·책상·서재·사전·후기·제본·잡지·overdue·collection·
// journal 등 src 기존 사용어와 책서류 문서게이트 겹침 단어는 제외·대체):
// 비밀 키 새 접미사(loginBookshelf·seedReadingroom·magicBookshelf·authCatalog·
// 접속열람실·인증사서·공유색인·매직장서),
// 메모 표지(접속 열람실·매직 장서·인증 사서·login bookshelf·magic catalog),
// 금액 칸·객체·문자열(receivedBookshelf·grossReadingroom·입금신간·
// 입금전집·{catalog:100}·100만원 신간·신간 100만원·전집 100만원),
// 날짜·메모·id 칸(paymentCatalog·입금단행본·입금문고본·paymentDustjacket·입금양장본·
// 입금책등·paymentHardcover·입금띠지),
// 목록 별칭(fundsBookshelf·cashReadingroom·입금장서·자금열람실·bookshelfItems·열람실항목·열람실기록),
// 현장 id 칸(현장띠지·siteHardcover),
// 삭제 표시(절판시점·절판일시·isOutofprint·status 절판),
// 삭제 현장 칸(절판된현장핸들·outofprintHardcover·절판현장띠지),
// 삭제 래퍼(voidBookshelf·deletedCatalog·삭제열람실·절판된사서),
// 래퍼(bookshelf·readingroom·librarian·catalog·appendix·dustjacket·열람실·사서·색인·장서·목차·부록),
// 업체 칸·래퍼(거래처신간·상호전집·supplierBookshelf·supplierReadingroom·업체열람실),
// 기록 컨테이너({bookshelf:{p1:입금}}·여덟 겹 배열·여덟 겹 bookshelf 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무장서·장서전·사서없음), 사진 주소 칸(imageHardcover·사진띠지·사진열람실),
// 저장본 래퍼(voidBookshelf·삭제열람실),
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

for(const k of ['loginBookshelf','seedBookshelf','authBookshelf','magicBookshelf','loginReadingroom','seedReadingroom','authLibrarian','loginCatalog','seedAppendix','magicAppendix','loginDustjacket','authDustjacket','credentialBookshelf','sessionReadingroom',
 '접속열람실','로그인열람실','공유열람실','인증열람실','시드열람실','매직열람실','접속사서','인증사서','공유사서','접속색인','인증색인','접속장서','공유장서','인증장서','접속신간','매직신간','공유전집']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginBookshelfName','authReadingroomName','접속열람실이름','인증사서이름','bookshelfName','열람실이름','photoBookshelfName','사진열람실이름','loginDustjacketName','공유전집이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 열람실 '+V,'인증 사서 '+V,'공유 색인 '+V,'매직 장서 '+V,'접속 신간 '+V,'login bookshelf '+V,'seed readingroom '+V,'auth librarian '+V,'magic catalog '+V,'login appendix '+V,'credential bookshelf '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 열람실 위치','매직 장서 안내','login bookshelf name','login readingroom guide','인증 사서 안내','열람실 비치 일정 잡음','입금 띠지 안내','신간 안내 문구','사서 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedBookshelf','paidBookshelf','depositBookshelf','settlementBookshelf','cashBookshelf','grossBookshelf','receivedReadingroom','paidReadingroom','depositReadingroom','settlementReadingroom','receivedLibrarian','paidLibrarian',
 '입금신간','수금신간','받은신간','결제신간','정산신간','현금신간','입금전집','수금전집','결제총서','정산총서','입금총서','거래총서']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedBookshelf:100},{입금신간:100},{입금전집:100},{catalog:100},{appendix:100},{dustjacket:100},{신간:100},{전집:100},{총서:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 신간','신간 100만원','신간: 100만원','100만원 전집','전집 100만원','총서 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidCatalog','depositCatalog','receivedCatalog','paymentCatalog','입금단행본','수금단행본','거래단행본','결제단행본',
 'paymentAppendix','depositAppendix','입금문고본','거래문고본']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['catalog',{catalog:OLD}],['단행본',{단행본:OLD}],['appendix',{appendix:OLD}],['문고본',{문고본:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentDustjacket','depositDustjacket','transferDustjacket','receiptDustjacket','입금양장본','결제양장본','거래양장본','수금양장본',
 'paymentDustjacketNote','depositDustjacketNote','입금책등','거래책등','paymentPreface','수금책등']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentHardcover','depositHardcover','receiptHardcover','transactionHardcover','입금띠지','거래띠지','전표띠지','수금띠지']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['monograph',{monograph:'p1'}],['띠지',{띠지:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsBookshelf','cashReadingroom','moneyLibrarian','fundsCatalog',
 '자금열람실','돈사서','현금색인','입금장서','수금신간','거래전집']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['bookshelfItems','bookshelfRows','readingroomItems','열람실항목','열람실기록','신간항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장띠지','공사띠지','작업띠지','siteHardcover','projectHardcover','jobHardcover','caseHardcover']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{outofprintMoment:NEW},{절판시점:NEW},{절판일시:NEW},
 {isOutofprint:true},{outofprint:true},
 {절판:true},{status:'절판'},{status:'절판완료'},{status:'outofprint'},
 {절판플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['outofprintSiteHandle','outofprintCaseHardcover',
 '절판된현장핸들','절판되어진현장핸들','절판된현장별칭',
 'outofprintHardcover','절판현장띠지','절판된현장띠지']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidBookshelf:['c9']},{cancelBookshelf:['c9']},{trashReadingroom:['c9']},{removalLibrarian:['c9']},{deletedCatalog:['c9']},
 {삭제열람실:['c9']},{절판된열람실:['c9']},{삭제사서:['c9']},{절판된사서:['c9']},{취소색인:['c9']},{무효장서:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['bookshelf','readingroom','librarian','catalog','appendix','dustjacket','열람실','사서','색인','장서','목차','부록']){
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
 {거래처신간:'새업체',대표신간:'홍길동',연락신간:'010-9999-8888',주소신간:'안동시 새길 1'},
 {업체신간:'새업체',대표신간명:'홍길동',업체연락신간:'010-9999-8888',업체사업장신간:'안동시 새길 1'},
 {상호전집:'새업체',대표자전집:'홍길동',전화전집:'010-9999-8888',소재전집:'안동시 새길 1'},
 {supplierBookshelf:'새업체',ownerBookshelf:'홍길동',phoneBookshelf:'010-9999-8888',addressBookshelf:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierReadingroom',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체열람실',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사사서',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierLibrarian',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체색인',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처장서',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={bookshelf:x};return x};
for(const [label,log] of [
 ['bookshelfMap',{bookshelf:{p1:base}}],['readingroomArr',{readingroom:[base]}],['열람실Map',{열람실:{p1:base}}],['사서Arr',{사서:[base]}],
 ['rowBookshelf',[{bookshelf:base,meta:{x:1}}]],['rowReadingroom',[{readingroom:base,meta:{x:1}}]],['row열람실',[{열람실:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleBookshelfWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['bookshelfJson',JSON.stringify({bookshelf:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무장서','장서전','사서없음','무장서상태','장서전입니다','무장서 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 신간','신간 0만원','무장서','장서전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageHardcover','photoHardcover','fileHardcover','attachmentHardcover','사진띠지','이미지띠지','첨부띠지','사진열람실','첨부열람실']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['bookshelf','readingroom','librarian','열람실','사서','색인','장서','신간']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidBookshelf','trashReadingroom','deletedCatalog','삭제열람실','삭제사서','취소색인']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'열람실 답사 현장',notes:'신간 안내와 열람실 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('열람실 답사 현장')&&js.includes('신간 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1452 저장·병합 축 ${n}개 통과`);
