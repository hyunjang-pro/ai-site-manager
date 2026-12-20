// 전수 54차 저장·병합 축 회귀: 비밀 키 새 접미사(loginCatacomb·seedArmory·
// magicMausoleum·authSepulcher·접속벙커·인증사일로·공유카타콤·접속무기고),
// 메모 표지(접속 벙커·매직 카타콤·인증 철궤·login catacomb·magic sepulcher),
// 금액 칸·객체·문자열(receivedRemuneration·grossRemuneration·입금수당·
// 입금사례금·{remuneration:100}·100만원 수당·수당 100만원·사례금 100만원),
// 날짜·메모·id 칸(paymentDateline·입금일자표식·입금표식일·
// paymentAddendum·입금주해·입금여백메모·paymentAppellation·입금호칭),
// 목록 별칭(cashChronicle·moneyDaybook·입금연표·자금연표·ancillaryRecords·
// 부수항목·곁다리항목), 현장 id 칸(현장호칭·siteAppellation),
// 삭제 표시(근절시점·박멸일시·isEradicated·status 근절됨),
// 삭제 현장 칸(근절현장핸들·eradicationAppellation·삭제현장호칭),
// 삭제 래퍼(voidCatacomb·deletedSepulcher·삭제벙커·근절사일로),
// 래퍼(catacomb·armory·벙커·사일로), 업체 칸·래퍼(거래처표지판·
// 상호게시판·supplierBulletin·supplierCatacomb·업체벙커),
// 기록 컨테이너({catacomb:{p1:입금}}·여덟 겹 JSON·BOM 여섯 겹 JSON),
// 빈값 경계(미기재·기재없음·기재전입니다·빈상태입니다·기재안함),
// 사진 주소 칸(imageReference·사진참조값·사진호칭·imageAppellation),
// 저장본 래퍼(voidCatacomb·삭제벙커),
// 정상 보존(이름 칸·서술 메모·기존 계좌) 확인.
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
let n=0; const chk=(label,cond,extra='')=>{ assert.ok(cond,label+' '+extra); n+=1; };

// secret containers: catacomb/armory/mausoleum/sepulcher/ossuary + KO
for(const k of ['loginCatacomb','seedCatacomb','authCatacomb','magicCatacomb','loginArmory','seedArmory','authArmory','loginMausoleum','seedMausoleum','magicMausoleum','loginSepulcher','authSepulcher','loginOssuary','seedOssuary','credentialCatacomb','sessionArmory',
 '접속벙커','로그인벙커','공유벙커','인증벙커','시드벙커','매직벙커','접속사일로','인증사일로','공유사일로','접속지하묘','인증지하묘','접속카타콤','공유카타콤','인증카타콤','접속무기고','매직무기고','접속철궤','공유철궤','접속유골함','인증유골함','접속석실','공유석실','접속암굴','인증석굴']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginCatacombName','authArmoryName','접속벙커이름','인증사일로이름','catacombName','벙커이름','photoCatacombName','사진벙커이름','loginMausoleumName','공유카타콤이름']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 벙커 '+V,'인증 사일로 '+V,'공유 지하묘 '+V,'매직 카타콤 '+V,'접속 무기고 '+V,'인증 철궤 '+V,'login catacomb '+V,'seed armory '+V,'auth mausoleum '+V,'magic sepulcher '+V,'login ossuary '+V,'credential catacomb '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 벙커 위치','매직 카타콤 안내','login catacomb name','login mausoleum guide','인증 사일로 안내','벙커 풀어봄 주의','입금 호칭 안내']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
// amount remuneration/stipend/honorarium/수당/사례금
for(const f of ['receivedRemuneration','paidRemuneration','depositRemuneration','settlementRemuneration','cashRemuneration','grossRemuneration','receivedStipend','paidStipend','depositHonorarium','settlementHonorarium','receivedEmolument','paidDisbursement',
 '입금수당','수금수당','받은수당','결제수당','정산수당','현금수당','입금사례금','수금사례금','결제사례금','정산사례금','입금수수료','거래수수료']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedRemuneration:100},{입금수당:100},{입금사례금:100},{remuneration:100},{stipend:100},{honorarium:100},{수당:100},{사례금:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 수당','수당 100만원','수당: 100만원','100만원 사례금','사례금 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// date dateline/표식
for(const f of ['paidDateline','depositDateline','receivedDateline','paymentDateline','입금일자표식','수금일자표식','거래일자표식','결제일자표식',
 'paymentDatelineDate','depositDatelineDate','입금표식일','거래표식일']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['dateline',{dateline:OLD}],['일자표식',{일자표식:OLD}],['datelineDate',{datelineDate:OLD}],['표식일',{표식일:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
// memo addendum/주해/여백메모
for(const f of ['paymentAddendum','depositAddendum','transferAddendum','receiptAddendum','입금주해','결제주해','거래주해','수금주해',
 'paymentMarginalia','depositMarginalia','입금여백메모','거래여백메모']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// record id appellation/호칭
for(const f of ['paymentAppellation','depositAppellation','receiptAppellation','transactionAppellation','입금호칭','거래호칭','전표호칭','수금호칭']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['appellation',{appellation:'p1'}],['호칭',{호칭:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
// list aliases chronicle/daybook/연표
for(const f of ['cashChronicle','moneyChronicle','fundsChronicle','cashDaybook','moneyDaybook','fundsDaybook',
 '자금연표','돈연표','현금연표','입금연표','수금연표','거래연표']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['ancillaryRecords','ancillaryRows','ancillaryItems','부수항목','부수행','곁다리항목','부수기록']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
// case id appellation/호칭
for(const f of ['현장호칭','공사호칭','작업호칭','siteAppellation','projectAppellation','jobAppellation','caseAppellation']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
// deleted flag eradicated/근절/박멸/소거
for(const flag of [{eradicationMoment:NEW},{extirpationMoment:NEW},{근절시점:NEW},{박멸시점:NEW},{근절일시:NEW},{박멸일시:NEW},{소거시점:NEW},
 {isEradicated:true},{eradicated:true},{isExtirpated:true},{extirpated:true},
 {근절됨:true},{박멸됨:true},{소거됨:true},{status:'근절됨'},{status:'근절완료'},{status:'박멸됨'},{status:'소거됨'},{status:'eradicated'},{status:'extirpated'},
 {근절플래그:true},{박멸플래그:true},{소거플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['eradicatedSiteHandle','extirpatedSiteHandle','eradicatedCaseAppellation',
 '근절현장핸들','박멸현장핸들','근절된현장핸들','근절현장별칭','박멸현장별칭',
 'eradicationAppellation','extirpationAppellation','삭제현장호칭','지워진현장호칭']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidCatacomb:['c9']},{cancelCatacomb:['c9']},{trashArmory:['c9']},{removalMausoleum:['c9']},{deletedSepulcher:['c9']},
 {삭제벙커:['c9']},{근절벙커:['c9']},{삭제사일로:['c9']},{근절사일로:['c9']},{취소지하묘:['c9']},{무효카타콤:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['catacomb','armory','mausoleum','sepulcher','ossuary','벙커','사일로','지하묘','카타콤','무기고','철궤','유골함','석실','암굴','석굴']){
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
// supplier 표지판/signboard/bulletin/게시판
for(const pub of [
 {거래처표지판:'새업체',대표표지판:'홍길동',연락표지판:'010-9999-8888',주소표지판:'안동시 새길 1'},
 {업체표지판:'새업체',대표표지판명:'홍길동',업체연락표지판:'010-9999-8888',업체사업장표지판:'안동시 새길 1'},
 {상호게시판:'새업체',대표자게시판:'홍길동',전화게시판:'010-9999-8888',소재게시판:'안동시 새길 1'},
 {supplierSignboard:'새업체',ownerSignboard:'홍길동',phoneSignboard:'010-9999-8888',addressSignboard:'안동시 새길 1'},
 {supplierBulletin:'새업체',ownerBulletin:'홍길동',phoneBulletin:'010-9999-8888',addressBulletin:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierCatacomb',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체벙커',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사사일로',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierArmory',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체카타콤',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처지하묘',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [label,log] of [
 ['catacombMap',{catacomb:{p1:base}}],['armoryArr',{armory:[base]}],['벙커Map',{벙커:{p1:base}}],['사일로Arr',{사일로:[base]}],
 ['rowCatacomb',[{catacomb:base,meta:{x:1}}]],['rowArmory',[{armory:base,meta:{x:1}}]],['row벙커',[{벙커:base,meta:{x:1}}]],
 ['octupleJson',JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify([base]))))))))],
 ['bomSextupleJson',JSON.stringify('\ufeff'+JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify([base]))))))],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['미기재','기재없음','기재전입니다','미기재입니다','기재 전','비어있음','빈상태입니다','기재안함','미기재 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 수당','수당 0만원','미기재','기재없음']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageReference','photoReference','fileReference','attachmentReference','사진참조값','이미지참조값','첨부참조값','사진호칭','imageAppellation','photoAppellation']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['catacomb','armory','mausoleum','벙커','사일로','지하묘','카타콤','무기고','철궤','유골함']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidCatacomb','trashArmory','deletedSepulcher','삭제벙커','삭제사일로','취소지하묘']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
console.log(`round1062 저장·병합 축 ${n}개 통과`);
