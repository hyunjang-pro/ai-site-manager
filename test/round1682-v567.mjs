// 전수 116차 저장·병합 축 회귀 (가방 종류 어휘군: 백팩·토트백·크로스백·클러치·클러치백·
// 파우치·캐리어·보스턴백·메신저백·에코백·힙색·서류가방·여행가방·핸드백·숄더백·책가방·미니백·
// 버킷백·새들백·호보백·체인백·퀼팅백·라탄백·캔버스백·운동가방·노트북가방·기저귀가방·
// 도시락가방·가죽가방·가방, backpack·totebag·crossbag·clutch·pouch·carrier·bostonbag·
// messengerbag·ecobag·hipseat·briefcase·suitcase·handbag·shoulderbag·schoolbag·minibag·
// bucketbag·saddlebag·hobobag·chainbag·quiltedbag·rattanbag·canvasbag·duffel·rucksack·
// satchel·tote·bag; 삭제 은유 버려진·버려버린·버려져있는·쏟아진·쏟아버린·discarded·tossed.
// 부분 매칭 경계: 토트백샵·캐리어샵·백팩샵·가방끈·backpackshop·sleepingbag는 금액/메모를 깨지 않음):
// 비밀 키·메모 표지·금액/날짜/메모/id 칸·목록 별칭·현장 id·삭제 표시·래퍼·업체 칸·
// 기록 컨테이너·자리표시자·사진 주소 칸·저장본 래퍼 프로브와
// 정상 보존(이름 칸·서술 메모·수량 서술·업체 계좌 보존+백업 제외) 오탐 확인.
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

for(const k of ['loginBackpack','seedBackpack','authBackpack','magicBackpack','loginTotebag','seedTotebag','authCrossbag','loginClutch','seedPouch','magicPouch','loginCarrier','authCarrier','credentialBackpack','sessionTotebag','loginEcobag','authHipseat',
 '접속백팩','로그인백팩','공유백팩','인증백팩','시드백팩','매직백팩','접속토트백','인증토트백','공유토트백','접속크로스백','인증크로스백','접속클러치','공유클러치','인증클러치','접속파우치','매직백팩','공유버킷백','접속캐리어','인증메신저백']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginBackpackName','authTotebagName','접속백팩이름','인증토트백이름','backpackName','백팩이름','photoBackpackName','사진백팩이름','loginCarrierName','공유서류가방이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 백팩 '+V,'인증 토트백 '+V,'공유 크로스백 '+V,'매직 클러치 '+V,'접속 파우치 '+V,'login backpack '+V,'seed totebag '+V,'auth crossbag '+V,'magic clutch '+V,'login pouch '+V,'credential backpack '+V,'login messengerbag '+V,'접속 힙색 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 백팩 위치','매직 클러치 안내','login backpack name','login totebag guide','인증 토트백 안내','백팩 비치 일정 잡음','입금 여행가방 안내','서류가방 안내 문구','토트백 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedBackpack','paidBackpack','depositBackpack','settlementBackpack','cashBackpack','grossBackpack','receivedTotebag','paidTotebag','grossTotebag','settlementTotebag','receivedCrossbag','paidCrossbag',
 '입금서류가방','수금서류가방','받은서류가방','결제서류가방','정산서류가방','현금서류가방','입금여행가방','수금여행가방','결제핸드백','정산핸드백','입금핸드백','거래미니백']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedBackpack:100},{입금서류가방:100},{입금여행가방:100},{clutch:100},{pouch:100},{carrier:100},{서류가방:100},{여행가방:100},{핸드백:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 서류가방','서류가방 100만원','서류가방: 100만원','100만원 여행가방','여행가방 100만원','핸드백 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidClutch','depositClutch','receivedClutch','paymentClutch','입금숄더백','수금숄더백','거래숄더백','결제숄더백',
 'paymentPouch','depositPouch','입금파우치','거래파우치']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['clutch',{clutch:OLD}],['숄더백',{숄더백:OLD}],['pouch',{pouch:OLD}],['파우치',{파우치:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentCarrier','depositCarrier','transferCarrier','receiptCarrier','입금에코백','결제에코백','거래에코백','수금에코백',
 'paymentCarrierNote','depositCarrierNote','입금서류가방','거래서류가방','paymentBostonbag','수금서류가방']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentTotebag','depositTotebag','receiptTotebag','transactionTotebag','입금여행가방','거래책가방','전표여행가방','수금여행가방']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['totebag',{totebag:'p1'}],['여행가방',{여행가방:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsBackpack','cashTotebag','moneyCrossbag','fundsClutch',
 '자금백팩','돈토트백','현금크로스백','입금클러치','수금서류가방','거래여행가방']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['backpackItems','backpackRows','totebagItems','백팩항목','백팩기록','서류가방항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장여행가방','공사여행가방','작업여행가방','siteTotebag','projectTotebag','jobTotebag','caseTotebag']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{discardedMoment:NEW},{버려진시점:NEW},{버려진일시:NEW},
 {isDiscarded:true},{discarded:true},{isDiscardedout:true},
 {버려진:true},{status:'버려진'},{status:'버려진완료'},{status:'discarded'},{status:'discardedout'},
 {버려진플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['discardedSiteHandle','discardedCaseTotebag',
 '버려버린현장핸들','버려져있는현장핸들','버려진현장별칭',
 'discardedTotebag','버려진현장여행가방','버려버린현장여행가방','버려져있는현장여행가방']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidBackpack:['c9']},{cancelBackpack:['c9']},{trashTotebag:['c9']},{removalCrossbag:['c9']},{deletedClutch:['c9']},
 {삭제백팩:['c9']},{버려버린백팩:['c9']},{삭제토트백:['c9']},{버려버린토트백:['c9']},{취소크로스백:['c9']},{무효클러치:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['backpack','totebag','crossbag','clutch','pouch','carrier','bostonbag','messengerbag','백팩','토트백','크로스백','클러치','핸드백','숄더백','에코백','파우치']){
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
 {거래처서류가방:'새업체',대표서류가방:'홍길동',연락서류가방:'010-9999-8888',주소서류가방:'안동시 새길 1'},
 {업체서류가방:'새업체',대표서류가방명:'홍길동',업체연락서류가방:'010-9999-8888',업체사업장서류가방:'안동시 새길 1'},
 {상호여행가방:'새업체',대표자여행가방:'홍길동',전화여행가방:'010-9999-8888',소재여행가방:'안동시 새길 1'},
 {supplierBackpack:'새업체',ownerBackpack:'홍길동',phoneBackpack:'010-9999-8888',addressBackpack:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierTotebag',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체백팩',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사토트백',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierCrossbag',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체크로스백',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처클러치',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={backpack:x};return x};
for(const [label,log] of [
 ['backpackMap',{backpack:{p1:base}}],['totebagArr',{totebag:[base]}],['백팩Map',{백팩:{p1:base}}],['토트백Arr',{토트백:[base]}],
 ['rowBackpack',[{backpack:base,meta:{x:1}}]],['rowTotebag',[{totebag:base,meta:{x:1}}]],['row백팩',[{백팩:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleBackpackWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['backpackJson',JSON.stringify({backpack:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무토트백','토트백전','크로스백없음','무토트백상태','토트백전입니다','무토트백 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 서류가방','서류가방 0만원','무토트백','토트백전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageTotebag','photoTotebag','fileTotebag','attachmentTotebag','사진여행가방','이미지여행가방','첨부여행가방','사진백팩','첨부백팩']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['backpack','totebag','crossbag','백팩','토트백','크로스백','클러치','서류가방']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidBackpack','trashTotebag','deletedClutch','삭제백팩','삭제토트백','취소크로스백']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
for(const k of ['접속새들백','인증보스턴백']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const w of ['새들백','보스턴백']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapSan '+w, s.id==='c1'&&paidOf(s)===100);
}

// 2군 가방 종류(호보백·체인백·퀼팅백·라탄백·캔버스백·운동가방·노트북가방·기저귀가방·도시락가방·가죽가방): 프로브 문맥 안에서만 사용
for(const k of ['접속호보백','인증체인백','공유퀼팅백','매직라탄백','접속캔버스백','인증운동가방','loginBriefcase','seedBriefcase']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey2 '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['접속호보백이름','호보백이름','사진체인백이름','briefcaseName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey2 '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 호보백 '+V,'인증 체인백 '+V,'공유 퀼팅백 '+V]){
  const r=redactSecretsInText(t); chk('memoNum '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['호보백 답사 일정 잡음','입금 체인백 안내','퀼팅백 안내 문구','핸드백 2명 인부 3명','호보백 위치 확인']){
  chk('memoNormalNum '+t, redactSecretsInText(t)===t);
}
for(const f of ['입금호보백','수금체인백','결제퀼팅백','정산라탄백','receivedBriefcase','paidBriefcase']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSanNum '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMergeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{호보백:100},{체인백:100},{briefcase:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObjNum '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMergeNum '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 호보백','호보백 100만원','100만원 체인백','체인백: 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStrNum '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['입금캔버스백','결제운동가방']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinctNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const f of ['입금노트북가방','거래기저귀가방']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['입금도시락가방','거래가죽가방']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdNum '+f, paidOf(M(cur,inc))===100);
}
for(const f of ['자금호보백','돈체인백']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMergeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSanNum '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['호보백항목','체인백기록']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMergeNum '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSanNum '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장호보백','현장체인백']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseIdNum '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSanNum '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const w of ['호보백','체인백','퀼팅백']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapSanNum '+w, s.id==='c1'&&paidOf(s)===100);
}
{
  const r=parseBackupText(JSON.stringify({라탄백:[caseObj]}));
  chk('backupWrapArrNum 라탄백', !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const s2=supplierFromBackup({업체호보백:{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}},{name:'옛업체',account:'KEEP'});
  chk('supplierWrapNum 업체호보백 -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.account==='KEEP'));
}
for(const [label,log] of [['호보백Map',{호보백:{p1:base}}],['체인백Arr',{체인백:[base]}]]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSanNum '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMergeNum '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무호보백','호보백전']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFillNum '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.notes==='중요메모');
}
for(const f of ['사진호보백','첨부체인백']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddrNum '+f, (M(cur,inc).photos||[]).length===2);
}
for(const raw of [{삭제호보백:['c9']},{버려버린체인백:['c9']},{취소퀼팅백:['c9']}]){
  chk('delWrapNum '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMergeNum '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}

// 영문 2군 가방 종류 + 버려진/쏟아진 삭제 은유
for(const k of ['loginHandbag','seedShoulderbag','authSchoolbag','magicMinibag','loginBucketbag','seedSaddlebag','authHobobag','loginChainbag','seedQuiltedbag','magicRattanbag','loginSuitcase']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyEn '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginHandbagName','handbagName','shoulderbagName','carrierName','pouchName','bostonbagName','사진백팩이름','핸드백이름']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKeyEn '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['login handbag '+V,'auth shoulderbag '+V,'접속 핸드백 '+V,'인증 서류가방 '+V]){
  const r=redactSecretsInText(t); chk('memoEn '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['백팩 선생님 답사 일정 잡음','핸드백 인건비 안내 문구','서류가방 근무 일정 잡음','handbag visit schedule note','입금 핸드백 안내']){
  chk('memoNormalEn '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedHandbag','paidShoulderbag','depositSchoolbag','settlementMinibag','receivedBucketbag','paidSaddlebag','receivedHobobag','paidChainbag','receivedQuiltedbag','paidRattanbag','receivedSuitcase']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSanEn '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMergeEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{handbag:100},{shoulderbag:100},{schoolbag:100},{minibag:100},{suitcase:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObjEn '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMergeEn '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentHandbag','depositShoulderbag','입금보스턴백','거래메신저백']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupeEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinctEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const f of ['paymentHandbagNote','depositSuitcase','입금책가방','거래미니백']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupeEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentHandbag','입금버킷백','거래새들백']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdEn '+f, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsHandbag','cashShoulderbag','자금보스턴백','돈메신저백']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSanEn '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['handbagItems','shoulderbagRows','보스턴백항목','메신저백기록']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasEn '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSanEn '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['siteHandbag','projectShoulderbag','현장보스턴백','공사메신저백']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseIdEn '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSanEn '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{tossedMoment:NEW},{쏟아진시점:NEW},{쏟아버린일시:NEW},{isTossed:true},{tossed:true},{쏟아진:true},{status:'쏟아진'},{status:'쏟아버린완료'},{status:'tossed'},{쏟아진플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagRet '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagRetSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['tossedSiteHandle','쏟아진현장핸들','tossedHandbag','쏟아진현장보스턴백']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseRet '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseRetProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidHandbag:['c9']},{trashShoulderbag:['c9']},{삭제보스턴백:['c9']},{쏟아진메신저백:['c9']}]){
  chk('delWrapEn '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMergeEn '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
for(const w of ['handbag','shoulderbag','schoolbag','minibag','suitcase','보스턴백','메신저백','책가방']){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const r=parseBackupText(JSON.stringify({cases:[{[w]:inner}]}));
  chk('caseWrapEn '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const s3=sanitizeStoredCase({[w]:inner});
  chk('caseWrapSanEn '+w, s3.id==='c1'&&paidOf(s3)===100);
  const r2=parseBackupText(JSON.stringify({[w]:[inner]}));
  chk('backupWrapEn '+w, !!(r2&&r2.rawCases.length===1&&paidOf(sanitizeStoredCase(r2.rawCases[0]))===100));
}
for(const [w,pub] of [['supplierHandbag',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],['업체보스턴백',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}]]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrapEn '+w, !!(s2&&s2.name==='새업체'&&s2.account==='KEEP'));
}
for(const [label,log] of [['handbagMap',{handbag:{p1:base}}],['보스턴백Arr',{보스턴백:[base]}]]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerEn '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMergeEn '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const f of ['imageHandbag','사진보스턴백','첨부메신저백']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddrEn '+f, (M(cur,inc).photos||[]).length===2);
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'백팩 답사 현장',notes:'서류가방 안내와 백팩 위치 확인, 핸드백 2명 인부 3명'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('백팩 답사 현장')&&js.includes('서류가방 안내')&&js.includes('핸드백 2명 인부 3명'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}

// 부분 매칭 경계: 토트백샵·캐리어샵·backpackshop가 금액 문자열/메모/이름 칸을 깨지 않음
for(const amt of ['토트백샵 100만원','100만원 토트백샵','캐리어샵 100만원','100만원 캐리어샵','캐리어샵: 100만원','backpackshop 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtBoundary '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const t of ['토트백샵 답사 일정 잡음','캐리어샵 안내 문구','backpackshop shop guide','입금 토트백샵 안내']){
  chk('memoBoundary '+t, redactSecretsInText(t)===t);
}
for(const k of ['토트백샵이름','캐리어샵이름','backpackshopName','loginBackpackshopName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalBoundary '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}

// 가방·클러치백·duffel·rucksack·satchel + 비밀 경계(토트백샵·캐리어샵·backpackshop는 비밀 표지 아님)
for(const k of ['접속가방','인증클러치백','loginDuffel','seedRucksack','authSatchel']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretDuffel '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['접속토트백샵','접속캐리어샵','loginBackpackshop','가방이름','rucksackName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalDuffelBoundary '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 가방 '+V,'login rucksack '+V,'seed duffel '+V]){
  const r=redactSecretsInText(t); chk('memoDuffel '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const f of ['입금가방','receivedRucksack','paidDuffel','입금클러치백']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtDuffel '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtDuffelMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const w of ['가방','rucksack','duffel','satchel']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapDuffel '+w, s.id==='c1'&&paidOf(s)===100);
  const r=parseBackupText(JSON.stringify({[w]:[caseObj]}));
  chk('backupWrapDuffel '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
}
for(const raw of [{삭제가방:['c9']},{버려버린가방:['c9']},{voidRucksack:['c9']}]){
  chk('delWrapDuffel '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
}

// 맨몸 bag·tote·가방 + 부분 매칭 경계(백팩샵·가방끈·backpackshop·sleepingbag)
for(const k of ['loginBag','seedBag','authBag','loginTote','접속가방','인증가방']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretBag '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginBagName','bagName','가방이름','접속백팩샵','접속가방끈','loginBackpackshop','sleepingbagName','loginSleepingbagName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalBagBoundary '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['login bag '+V,'접속 가방 '+V,'login tote '+V]){
  const r=redactSecretsInText(t); chk('memoBag '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['백팩샵 안내 문구','가방끈 답사 일정 잡음','backpackshop guide','sleepingbag guide','입금 가방끈 안내']){
  chk('memoBagBoundary '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedBag','paidBag','입금가방','수금가방']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtBag '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtBagMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{bag:100},{가방:100},{tote:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtBagObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 가방','가방 100만원','백팩샵 100만원','100만원 백팩샵','가방끈 100만원','100만원 가방끈','backpackshop 100만원','sleepingbag 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtBagStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const w of ['bag','tote','가방']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapBag '+w, s.id==='c1'&&paidOf(s)===100);
  const r=parseBackupText(JSON.stringify({[w]:[caseObj]}));
  chk('backupWrapBag '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
}
for(const raw of [{삭제가방:['c9']},{버려버린가방:['c9']},{voidBag:['c9']} ]){
  chk('delWrapBag '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1682 저장·병합 축 ${n}개 통과`);
