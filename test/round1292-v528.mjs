// 전수 77차 저장·병합 축 회귀 (섬유·의류 은유 어휘군, 기존 src grep 0건 확인:
// 단추·지퍼·소매·옷깃·안감·겉감·재봉·넥타이·스카프·양말·재킷·셔츠·니트·가디건·뜯김·
// zipper·sleeve·collar·lining·hemline·seamline·stitching·tailor·garment·sock·
// jacket·shirt·knit·cardigan·frayed;
// 직조 어휘(베틀·날실·씨실·실꾸리·명주·삼베·warp·weft·shuttle·skein·spindle 등)와
// 겹치는 단어는 제외, 기존 사용済 장갑·코트·치마·후드·라벨·button·label·patch도 제외):
// 비밀 키 새 접미사(loginZipper·seedSleeve·magicCollar·authLining·
// 접속단추·인증지퍼·공유소매·매직옷깃),
// 메모 표지(접속 단추·매직 옷깃·인증 지퍼·login zipper·magic collar),
// 금액 칸·객체·문자열(receivedStitching·grossTailor·입금재봉·
// 입금넥타이·{stitching:100}·100만원 재봉·재봉 100만원·넥타이 100만원),
// 날짜·메모·id 칸(paymentSock·입금양말·입금재킷·paymentShirt·입금셔츠·
// 입금니트·paymentCardigan·입금가디건),
// 목록 별칭(fundsZipper·cashSleeve·입금옷깃·자금단추·zipperItems·단추항목·단추기록),
// 현장 id 칸(현장가디건·siteCardigan),
// 삭제 표시(뜯김시점·뜯김일시·isFrayed·status 뜯김),
// 삭제 현장 칸(뜯김된현장핸들·frayedCardigan·뜯김현장가디건),
// 삭제 래퍼(voidZipper·deletedLining·삭제단추·뜯김된지퍼),
// 래퍼(zipper·sleeve·collar·lining·hemline·seamline·단추·지퍼·소매·옷깃·겉감·안감),
// 업체 칸·래퍼(거래처재봉·상호넥타이·supplierStitching·supplierZipper·업체단추),
// 기록 컨테이너({zipper:{p1:입금}}·여덟 겹 배열·여덟 겹 단추 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무단추·단추전·지퍼없음), 사진 주소 칸(imageCardigan·사진가디건·사진단추),
// 저장본 래퍼(voidZipper·삭제단추),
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

for(const k of ['loginZipper','seedZipper','authZipper','magicZipper','loginSleeve','seedSleeve','authCollar','loginLining','seedStitching','magicStitching','loginTailor','authTailor','credentialZipper','sessionSleeve',
 '접속단추','로그인단추','공유단추','인증단추','시드단추','매직단추','접속지퍼','인증지퍼','공유지퍼','접속소매','인증소매','접속옷깃','공유옷깃','인증옷깃','접속재봉','매직재봉','공유넥타이']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginZipperName','authSleeveName','접속단추이름','인증지퍼이름','zipperName','단추이름','photoZipperName','사진단추이름','loginTailorName','공유넥타이이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 단추 '+V,'인증 지퍼 '+V,'공유 소매 '+V,'매직 옷깃 '+V,'접속 재봉 '+V,'login zipper '+V,'seed sleeve '+V,'auth collar '+V,'magic lining '+V,'login stitching '+V,'credential zipper '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 단추 위치','매직 옷깃 안내','login zipper name','login sleeve guide','인증 지퍼 안내','단추 도색 일정 잡음','입금 가디건 안내','재봉 안내 문구','지퍼 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedStitching','paidStitching','depositStitching','settlementStitching','cashStitching','grossStitching','receivedTailor','paidTailor','depositTailor','settlementTailor','receivedGarment','paidGarment',
 '입금재봉','수금재봉','받은재봉','결제재봉','정산재봉','현금재봉','입금넥타이','수금넥타이','결제스카프','정산스카프','입금스카프','거래스카프']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedStitching:100},{입금재봉:100},{입금넥타이:100},{lining:100},{hemline:100},{seamline:100},{재봉:100},{넥타이:100},{스카프:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 재봉','재봉 100만원','재봉: 100만원','100만원 넥타이','넥타이 100만원','스카프 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidSock','depositSock','receivedSock','paymentSock','입금양말','수금양말','거래양말','결제양말',
 'paymentJacket','depositJacket','입금재킷','거래재킷']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['sock',{sock:OLD}],['양말',{양말:OLD}],['jacket',{jacket:OLD}],['재킷',{재킷:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentShirt','depositShirt','transferShirt','receiptShirt','입금셔츠','결제셔츠','거래셔츠','수금셔츠',
 'paymentShirtNote','depositShirtNote','입금니트','거래니트','paymentKnit','수금니트']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentCardigan','depositCardigan','receiptCardigan','transactionCardigan','입금가디건','거래가디건','전표가디건','수금가디건']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['collar',{collar:'p1'}],['가디건',{가디건:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsZipper','cashSleeve','moneyCollar','fundsLining',
 '자금단추','돈지퍼','현금소매','입금옷깃','수금재봉','거래넥타이']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['zipperItems','zipperRows','sleeveItems','단추항목','단추기록','재봉항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장가디건','공사가디건','작업가디건','siteCardigan','projectCardigan','jobCardigan','caseCardigan']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{frayedMoment:NEW},{뜯김시점:NEW},{뜯김일시:NEW},
 {isFrayed:true},{frayed:true},
 {뜯김:true},{status:'뜯김'},{status:'뜯김완료'},{status:'frayed'},
 {뜯김플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['frayedSiteHandle','frayedCaseCardigan',
 '뜯김된현장핸들','뜯김되어진현장핸들','뜯김된현장별칭',
 'frayedCardigan','뜯김현장가디건','뜯김된현장가디건']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidZipper:['c9']},{cancelZipper:['c9']},{trashSleeve:['c9']},{removalCollar:['c9']},{deletedLining:['c9']},
 {삭제단추:['c9']},{뜯김된단추:['c9']},{삭제지퍼:['c9']},{뜯김된지퍼:['c9']},{취소소매:['c9']},{무효옷깃:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['zipper','sleeve','collar','lining','hemline','seamline','단추','지퍼','소매','옷깃','겉감','안감']){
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
 {거래처재봉:'새업체',대표재봉:'홍길동',연락재봉:'010-9999-8888',주소재봉:'안동시 새길 1'},
 {업체재봉:'새업체',대표재봉명:'홍길동',업체연락재봉:'010-9999-8888',업체사업장재봉:'안동시 새길 1'},
 {상호넥타이:'새업체',대표자넥타이:'홍길동',전화넥타이:'010-9999-8888',소재넥타이:'안동시 새길 1'},
 {supplierStitching:'새업체',ownerStitching:'홍길동',phoneStitching:'010-9999-8888',addressStitching:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierZipper',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체단추',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사지퍼',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierSleeve',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체소매',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처옷깃',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={zipper:x};return x};
for(const [label,log] of [
 ['zipperMap',{zipper:{p1:base}}],['sleeveArr',{sleeve:[base]}],['단추Map',{단추:{p1:base}}],['지퍼Arr',{지퍼:[base]}],
 ['rowZipper',[{zipper:base,meta:{x:1}}]],['rowSleeve',[{sleeve:base,meta:{x:1}}]],['row단추',[{단추:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleZipperWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['zipperJson',JSON.stringify({zipper:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무단추','단추전','지퍼없음','무단추상태','단추전입니다','무단추 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 재봉','재봉 0만원','무단추','단추전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageCardigan','photoCardigan','fileCardigan','attachmentCardigan','사진가디건','이미지가디건','첨부가디건','사진단추','첨부단추']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['zipper','sleeve','collar','단추','지퍼','소매','옷깃','재봉']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidZipper','trashSleeve','deletedLining','삭제단추','삭제지퍼','취소소매']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'단추 답사 현장',notes:'재봉 안내와 단추 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('단추 답사 현장')&&js.includes('재봉 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1292 저장·병합 축 ${n}개 통과`);
