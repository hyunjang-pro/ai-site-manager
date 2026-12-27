// 전수 71차 저장·병합 축 회귀 (악기·음악 어휘군, 기존 코드 grep 0건 확인:
// 첼로·트럼펫·플루트·하프·오르간·멜로디·음표·보면대·악기함·묵음·건반·
// 합주·리듬·후렴·음자리표·cello·trumpet·flute·organ·violin·piano·
// musicStand·scoreBook·muted·rhythm·tune·refrain·clef):
// 비밀 키 새 접미사(loginCello·seedTrumpet·magicFlute·authOrgan·
// 접속첼로·인증트럼펫·공유플루트·매직하프),
// 메모 표지(접속 첼로·매직 하프·인증 트럼펫·login cello·magic flute),
// 금액 칸·객체·문자열(receivedScoreBook·grossMusicStand·입금악기함·
// 입금보면대·{scoreBook:100}·100만원 악기함·악기함 100만원·보면대 100만원),
// 날짜·메모·id 칸(paymentRhythm·입금리듬·입금합주·paymentTune·입금멜로디·
// 입금후렴·paymentClef·입금음표),
// 목록 별칭(fundsCello·cashTrumpet·입금하프·자금첼로·celloItems·첼로항목·첼로기록),
// 현장 id 칸(현장음표·siteClef),
// 삭제 표시(묵음시점·묵음일시·isMuted·status 묵음),
// 삭제 현장 칸(묵음된현장핸들·mutedClef·묵음현장음표),
// 삭제 래퍼(voidCello·deletedOrgan·삭제첼로·묵음된트럼펫),
// 래퍼(cello·trumpet·flute·organ·violin·piano·첼로·트럼펫·플루트·하프·오르간·건반),
// 업체 칸·래퍼(거래처악기함·상호보면대·supplierScoreBook·supplierCello·업체첼로),
// 기록 컨테이너({cello:{p1:입금}}·여덟 겹 배열·여덟 겹 첼로 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무첼로·첼로전·트럼펫없음), 사진 주소 칸(imageClef·사진음표·사진첼로),
// 저장본 래퍼(voidCello·삭제첼로),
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

for(const k of ['loginCello','seedCello','authCello','magicCello','loginTrumpet','seedTrumpet','authFlute','loginOrgan','seedScoreBook','magicScoreBook','loginMusicStand','authMusicStand','credentialCello','sessionTrumpet',
 '접속첼로','로그인첼로','공유첼로','인증첼로','시드첼로','매직첼로','접속트럼펫','인증트럼펫','공유트럼펫','접속플루트','인증플루트','접속하프','공유하프','인증하프','접속악기함','매직악기함','공유보면대']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginCelloName','authTrumpetName','접속첼로이름','인증트럼펫이름','celloName','첼로이름','photoCelloName','사진첼로이름','loginMusicStandName','공유보면대이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 첼로 '+V,'인증 트럼펫 '+V,'공유 플루트 '+V,'매직 하프 '+V,'접속 악기함 '+V,'login cello '+V,'seed trumpet '+V,'auth flute '+V,'magic organ '+V,'login scorebook '+V,'credential cello '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 첼로 위치','매직 하프 안내','login cello name','login trumpet guide','인증 트럼펫 안내','첼로 도색 일정 잡음','입금 음표 안내','악기함 안내 문구','트럼펫 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedScoreBook','paidScoreBook','depositScoreBook','settlementScoreBook','cashScoreBook','grossScoreBook','receivedMusicStand','paidMusicStand','depositMusicStand','settlementMusicStand','receivedInstrumentCase','paidInstrumentCase',
 '입금악기함','수금악기함','받은악기함','결제악기함','정산악기함','현금악기함','입금보면대','수금보면대','결제건반','정산건반','입금건반','거래건반']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedScoreBook:100},{입금악기함:100},{입금보면대:100},{scoreBook:100},{musicStand:100},{instrumentCase:100},{악기함:100},{보면대:100},{건반:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 악기함','악기함 100만원','악기함: 100만원','100만원 보면대','보면대 100만원','건반 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidRhythm','depositRhythm','receivedRhythm','paymentRhythm','입금리듬','수금리듬','거래리듬','결제리듬',
 'paymentEnsemble','depositEnsemble','입금합주','거래합주']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['rhythm',{rhythm:OLD}],['리듬',{리듬:OLD}],['ensemble',{ensemble:OLD}],['합주',{합주:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentTune','depositTune','transferTune','receiptTune','입금멜로디','결제멜로디','거래멜로디','수금멜로디',
 'paymentTuneNote','depositTuneNote','입금후렴','거래후렴','paymentRefrain','수금후렴']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentClef','depositClef','receiptClef','transactionClef','입금음표','거래음표','전표음표','수금음표']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['clef',{clef:'p1'}],['음표',{음표:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsCello','cashTrumpet','moneyFlute','fundsOrgan',
 '자금첼로','돈트럼펫','현금플루트','입금하프','수금악기함','거래보면대']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['celloItems','celloRows','trumpetItems','첼로항목','첼로기록','악기함항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장음표','공사음표','작업음표','siteClef','projectClef','jobClef','caseClef']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{mutedMoment:NEW},{묵음시점:NEW},{묵음일시:NEW},
 {isMuted:true},{muted:true},
 {묵음:true},{status:'묵음'},{status:'묵음완료'},{status:'muted'},
 {묵음플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['mutedSiteHandle','mutedCaseClef',
 '묵음된현장핸들','묵음되어진현장핸들','묵음된현장별칭',
 'mutedClef','묵음현장음표','묵음된현장음표']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidCello:['c9']},{cancelCello:['c9']},{trashTrumpet:['c9']},{removalFlute:['c9']},{deletedOrgan:['c9']},
 {삭제첼로:['c9']},{묵음된첼로:['c9']},{삭제트럼펫:['c9']},{묵음된트럼펫:['c9']},{취소플루트:['c9']},{무효하프:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['cello','trumpet','flute','organ','violin','piano','첼로','트럼펫','플루트','하프','오르간','건반']){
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
 {거래처악기함:'새업체',대표악기함:'홍길동',연락악기함:'010-9999-8888',주소악기함:'안동시 새길 1'},
 {업체악기함:'새업체',대표악기함명:'홍길동',업체연락악기함:'010-9999-8888',업체사업장악기함:'안동시 새길 1'},
 {상호보면대:'새업체',대표자보면대:'홍길동',전화보면대:'010-9999-8888',소재보면대:'안동시 새길 1'},
 {supplierScoreBook:'새업체',ownerScoreBook:'홍길동',phoneScoreBook:'010-9999-8888',addressScoreBook:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierCello',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체첼로',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사트럼펫',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierTrumpet',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체플루트',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처하프',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={cello:x};return x};
for(const [label,log] of [
 ['celloMap',{cello:{p1:base}}],['trumpetArr',{trumpet:[base]}],['첼로Map',{첼로:{p1:base}}],['트럼펫Arr',{트럼펫:[base]}],
 ['rowCello',[{cello:base,meta:{x:1}}]],['rowTrumpet',[{trumpet:base,meta:{x:1}}]],['row첼로',[{첼로:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleCelloWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['celloJson',JSON.stringify({cello:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무첼로','첼로전','트럼펫없음','무첼로상태','첼로전입니다','무첼로 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 악기함','악기함 0만원','무첼로','첼로전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageClef','photoClef','fileClef','attachmentClef','사진음표','이미지음표','첨부음표','사진첼로','첨부첼로']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['cello','trumpet','flute','첼로','트럼펫','플루트','하프','악기함']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidCello','trashTrumpet','deletedOrgan','삭제첼로','삭제트럼펫','취소플루트']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'첼로 답사 현장',notes:'악기함 안내와 첼로 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('첼로 답사 현장')&&js.includes('악기함 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1232 저장·병합 축 ${n}개 통과`);
