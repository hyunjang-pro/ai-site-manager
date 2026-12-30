// 전수 94차 저장·병합 축 회귀 (미술·회화 은유 어휘군, 기존 src/ 전체 grep 0건 확인:
// 이젤·큐레이터·화랑·팔레트·화실·프레스코·물감·유화·수채화·초상화·풍경화·벽화·정물화·소묘·박락·
// easel·gallery·curator·atelier·fresco·mural·impasto·defaced·gouache·etching
// (캔버스·스케치·전시·붓·화폭·구도·채색·아크릴·파스텔·갤러리·스튜디오·작업실·canvas·palette·
// paintbrush·tempera·perspective·docent 등 src 기존 사용어와 훼손 등 문서게이트 겹침 단어는 제외·대체):
// 비밀 키 새 접미사(loginEasel·seedGallery·magicEasel·authAtelier·
// 접속이젤·인증큐레이터·공유화랑·매직팔레트),
// 메모 표지(접속 이젤·매직 팔레트·인증 큐레이터·login easel·magic atelier),
// 금액 칸·객체·문자열(receivedEasel·grossGallery·입금물감·
// 입금유화·{atelier:100}·100만원 물감·물감 100만원·유화 100만원),
// 날짜·메모·id 칸(paymentAtelier·입금초상화·입금풍경화·paymentMural·입금벽화·
// 입금정물화·paymentImpasto·입금소묘),
// 목록 별칭(fundsEasel·cashGallery·입금팔레트·자금이젤·easelItems·이젤항목·이젤기록),
// 현장 id 칸(현장소묘·siteImpasto),
// 삭제 표시(박락시점·박락일시·isDefaced·status 박락),
// 삭제 현장 칸(박락된현장핸들·defacedImpasto·박락현장소묘),
// 삭제 래퍼(voidEasel·deletedAtelier·삭제이젤·박락된큐레이터),
// 래퍼(easel·gallery·curator·atelier·fresco·mural·이젤·큐레이터·화랑·팔레트·화실·프레스코),
// 업체 칸·래퍼(거래처물감·상호유화·supplierEasel·supplierGallery·업체이젤),
// 기록 컨테이너({easel:{p1:입금}}·여덟 겹 배열·여덟 겹 easel 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무팔레트·팔레트전·큐레이터없음), 사진 주소 칸(imageImpasto·사진소묘·사진이젤),
// 저장본 래퍼(voidEasel·삭제이젤),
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

for(const k of ['loginEasel','seedEasel','authEasel','magicEasel','loginGallery','seedGallery','authCurator','loginAtelier','seedFresco','magicFresco','loginMural','authMural','credentialEasel','sessionGallery',
 '접속이젤','로그인이젤','공유이젤','인증이젤','시드이젤','매직이젤','접속큐레이터','인증큐레이터','공유큐레이터','접속화랑','인증화랑','접속팔레트','공유팔레트','인증팔레트','접속물감','매직물감','공유유화']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginEaselName','authGalleryName','접속이젤이름','인증큐레이터이름','easelName','이젤이름','photoEaselName','사진이젤이름','loginMuralName','공유유화이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 이젤 '+V,'인증 큐레이터 '+V,'공유 화랑 '+V,'매직 팔레트 '+V,'접속 물감 '+V,'login easel '+V,'seed gallery '+V,'auth curator '+V,'magic atelier '+V,'login fresco '+V,'credential easel '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 이젤 위치','매직 팔레트 안내','login easel name','login gallery guide','인증 큐레이터 안내','이젤 비치 일정 잡음','입금 소묘 안내','물감 안내 문구','큐레이터 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedEasel','paidEasel','depositEasel','settlementEasel','cashEasel','grossEasel','receivedGallery','paidGallery','depositGallery','settlementGallery','receivedCurator','paidCurator',
 '입금물감','수금물감','받은물감','결제물감','정산물감','현금물감','입금유화','수금유화','결제수채화','정산수채화','입금수채화','거래수채화']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedEasel:100},{입금물감:100},{입금유화:100},{atelier:100},{fresco:100},{mural:100},{물감:100},{유화:100},{수채화:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 물감','물감 100만원','물감: 100만원','100만원 유화','유화 100만원','수채화 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidAtelier','depositAtelier','receivedAtelier','paymentAtelier','입금초상화','수금초상화','거래초상화','결제초상화',
 'paymentFresco','depositFresco','입금풍경화','거래풍경화']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['atelier',{atelier:OLD}],['초상화',{초상화:OLD}],['fresco',{fresco:OLD}],['풍경화',{풍경화:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentMural','depositMural','transferMural','receiptMural','입금벽화','결제벽화','거래벽화','수금벽화',
 'paymentMuralNote','depositMuralNote','입금정물화','거래정물화','paymentEtching','수금정물화']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentImpasto','depositImpasto','receiptImpasto','transactionImpasto','입금소묘','거래소묘','전표소묘','수금소묘']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['gouache',{gouache:'p1'}],['소묘',{소묘:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsEasel','cashGallery','moneyCurator','fundsAtelier',
 '자금이젤','돈큐레이터','현금화랑','입금팔레트','수금물감','거래유화']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['easelItems','easelRows','galleryItems','이젤항목','이젤기록','물감항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장소묘','공사소묘','작업소묘','siteImpasto','projectImpasto','jobImpasto','caseImpasto']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{defacedMoment:NEW},{박락시점:NEW},{박락일시:NEW},
 {isDefaced:true},{defaced:true},
 {박락:true},{status:'박락'},{status:'박락완료'},{status:'defaced'},
 {박락플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['defacedSiteHandle','defacedCaseImpasto',
 '박락된현장핸들','박락되어진현장핸들','박락된현장별칭',
 'defacedImpasto','박락현장소묘','박락된현장소묘']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidEasel:['c9']},{cancelEasel:['c9']},{trashGallery:['c9']},{removalCurator:['c9']},{deletedAtelier:['c9']},
 {삭제이젤:['c9']},{박락된이젤:['c9']},{삭제큐레이터:['c9']},{박락된큐레이터:['c9']},{취소화랑:['c9']},{무효팔레트:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['easel','gallery','curator','atelier','fresco','mural','이젤','큐레이터','화랑','팔레트','화실','프레스코']){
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
 {거래처물감:'새업체',대표물감:'홍길동',연락물감:'010-9999-8888',주소물감:'안동시 새길 1'},
 {업체물감:'새업체',대표물감명:'홍길동',업체연락물감:'010-9999-8888',업체사업장물감:'안동시 새길 1'},
 {상호유화:'새업체',대표자유화:'홍길동',전화유화:'010-9999-8888',소재유화:'안동시 새길 1'},
 {supplierEasel:'새업체',ownerEasel:'홍길동',phoneEasel:'010-9999-8888',addressEasel:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierGallery',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체이젤',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사큐레이터',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierCurator',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체화랑',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처팔레트',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={easel:x};return x};
for(const [label,log] of [
 ['easelMap',{easel:{p1:base}}],['galleryArr',{gallery:[base]}],['이젤Map',{이젤:{p1:base}}],['큐레이터Arr',{큐레이터:[base]}],
 ['rowEasel',[{easel:base,meta:{x:1}}]],['rowGallery',[{gallery:base,meta:{x:1}}]],['row이젤',[{이젤:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleEaselWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['easelJson',JSON.stringify({easel:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무팔레트','팔레트전','큐레이터없음','무팔레트상태','팔레트전입니다','무팔레트 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 물감','물감 0만원','무팔레트','팔레트전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageImpasto','photoImpasto','fileImpasto','attachmentImpasto','사진소묘','이미지소묘','첨부소묘','사진이젤','첨부이젤']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['easel','gallery','curator','이젤','큐레이터','화랑','팔레트','물감']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidEasel','trashGallery','deletedAtelier','삭제이젤','삭제큐레이터','취소화랑']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'이젤 답사 현장',notes:'물감 안내와 이젤 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('이젤 답사 현장')&&js.includes('물감 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1462 저장·병합 축 ${n}개 통과`);
