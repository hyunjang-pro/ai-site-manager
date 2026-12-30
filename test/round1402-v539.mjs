// 전수 88차 저장·병합 축 회귀 (철도·기차 은유 어휘군, 기존 src/ 전체 grep 0건 확인:
// 기관차·객차·선로·건널목·기관사·종착역·승차권·철도·매표소·신호기·분기기·역장·역무원·운행번호·탈선·
// locomotive·railcar·trackbed·levelcrossing·conductor·terminus·ticketgate·railway·railroad·
// signalbox·switchyard·stationmaster·ticketcollector·traincode·derail;
// 승강장·차장·기차·개찰구·레일·대합실·터널·동차·열차·train·station·platform·rail은
// src 기존 사용이라 제외·대체):
// 비밀 키 새 접미사(loginLocomotive·seedRailcar·magicTrackbed·authLevelcrossing·
// 접속기관차·인증객차·공유선로·매직건널목),
// 메모 표지(접속 기관차·매직 건널목·인증 객차·login locomotive·magic trackbed),
// 금액 칸·객체·문자열(receivedTicketgate·grossRailway·입금승차권·
// 입금철도·{levelcrossing:100}·100만원 승차권·승차권 100만원·철도 100만원),
// 날짜·메모·id 칸(paymentSignalbox·입금신호기·입금분기기·paymentStationmaster·입금역장·
// 입금역무원·paymentTraincode·입금운행번호),
// 목록 별칭(fundsLocomotive·cashRailcar·입금건널목·자금기관차·locomotiveItems·기관차항목·기관차기록),
// 현장 id 칸(현장운행번호·siteTraincode),
// 삭제 표시(탈선시점·탈선일시·isDerail·status 탈선),
// 삭제 현장 칸(탈선된현장핸들·derailTraincode·탈선현장운행번호),
// 삭제 래퍼(voidLocomotive·deletedLevelcrossing·삭제기관차·탈선된객차),
// 래퍼(locomotive·railcar·trackbed·levelcrossing·conductor·terminus·기관차·객차·선로·건널목·기관사·종착역),
// 업체 칸·래퍼(거래처승차권·상호철도·supplierTicketgate·supplierLocomotive·업체기관차),
// 기록 컨테이너({locomotive:{p1:입금}}·여덟 겹 배열·여덟 겹 locomotive 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무기관차·기관차전·객차없음), 사진 주소 칸(imageTraincode·사진운행번호·사진기관차),
// 저장본 래퍼(voidLocomotive·삭제기관차),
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

for(const k of ['loginLocomotive','seedLocomotive','authLocomotive','magicLocomotive','loginRailcar','seedRailcar','authTrackbed','loginLevelcrossing','seedTicketgate','magicTicketgate','loginRailway','authRailway','credentialLocomotive','sessionRailcar',
 '접속기관차','로그인기관차','공유기관차','인증기관차','시드기관차','매직기관차','접속객차','인증객차','공유객차','접속선로','인증선로','접속건널목','공유건널목','인증건널목','접속승차권','매직승차권','공유철도']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginLocomotiveName','authRailcarName','접속기관차이름','인증객차이름','locomotiveName','기관차이름','photoLocomotiveName','사진기관차이름','loginRailwayName','공유철도이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 기관차 '+V,'인증 객차 '+V,'공유 선로 '+V,'매직 건널목 '+V,'접속 승차권 '+V,'login locomotive '+V,'seed railcar '+V,'auth trackbed '+V,'magic levelcrossing '+V,'login ticketgate '+V,'credential locomotive '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 기관차 위치','매직 건널목 안내','login locomotive name','login railcar guide','인증 객차 안내','기관차 비치 일정 잡음','입금 운행번호 안내','승차권 안내 문구','객차 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedTicketgate','paidTicketgate','depositTicketgate','settlementTicketgate','cashTicketgate','grossTicketgate','receivedRailway','paidRailway','depositRailway','settlementRailway','receivedRailroad','paidRailroad',
 '입금승차권','수금승차권','받은승차권','결제승차권','정산승차권','현금승차권','입금철도','수금철도','결제매표소','정산매표소','입금매표소','거래매표소']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedTicketgate:100},{입금승차권:100},{입금철도:100},{levelcrossing:100},{conductor:100},{terminus:100},{승차권:100},{철도:100},{매표소:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 승차권','승차권 100만원','승차권: 100만원','100만원 철도','철도 100만원','매표소 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidSignalbox','depositSignalbox','receivedSignalbox','paymentSignalbox','입금신호기','수금신호기','거래신호기','결제신호기',
 'paymentSwitchyard','depositSwitchyard','입금분기기','거래분기기']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['signalbox',{signalbox:OLD}],['신호기',{신호기:OLD}],['switchyard',{switchyard:OLD}],['분기기',{분기기:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentStationmaster','depositStationmaster','transferStationmaster','receiptStationmaster','입금역장','결제역장','거래역장','수금역장',
 'paymentStationmasterNote','depositStationmasterNote','입금역무원','거래역무원','paymentTicketcollector','수금역무원']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentTraincode','depositTraincode','receiptTraincode','transactionTraincode','입금운행번호','거래운행번호','전표운행번호','수금운행번호']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['trackbed',{trackbed:'p1'}],['운행번호',{운행번호:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsLocomotive','cashRailcar','moneyTrackbed','fundsLevelcrossing',
 '자금기관차','돈객차','현금선로','입금건널목','수금승차권','거래철도']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['locomotiveItems','locomotiveRows','railcarItems','기관차항목','기관차기록','승차권항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장운행번호','공사운행번호','작업운행번호','siteTraincode','projectTraincode','jobTraincode','caseTraincode']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{derailMoment:NEW},{탈선시점:NEW},{탈선일시:NEW},
 {isDerail:true},{derail:true},
 {탈선:true},{status:'탈선'},{status:'탈선완료'},{status:'derail'},
 {탈선플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['derailSiteHandle','derailCaseTraincode',
 '탈선된현장핸들','탈선되어진현장핸들','탈선된현장별칭',
 'derailTraincode','탈선현장운행번호','탈선된현장운행번호']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidLocomotive:['c9']},{cancelLocomotive:['c9']},{trashRailcar:['c9']},{removalTrackbed:['c9']},{deletedLevelcrossing:['c9']},
 {삭제기관차:['c9']},{탈선된기관차:['c9']},{삭제객차:['c9']},{탈선된객차:['c9']},{취소선로:['c9']},{무효건널목:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['locomotive','railcar','trackbed','levelcrossing','conductor','terminus','기관차','객차','선로','건널목','기관사','종착역']){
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
 {거래처승차권:'새업체',대표승차권:'홍길동',연락승차권:'010-9999-8888',주소승차권:'안동시 새길 1'},
 {업체승차권:'새업체',대표승차권명:'홍길동',업체연락승차권:'010-9999-8888',업체사업장승차권:'안동시 새길 1'},
 {상호철도:'새업체',대표자철도:'홍길동',전화철도:'010-9999-8888',소재철도:'안동시 새길 1'},
 {supplierTicketgate:'새업체',ownerTicketgate:'홍길동',phoneTicketgate:'010-9999-8888',addressTicketgate:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierLocomotive',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체기관차',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사객차',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierRailcar',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체선로',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처건널목',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={locomotive:x};return x};
for(const [label,log] of [
 ['locomotiveMap',{locomotive:{p1:base}}],['railcarArr',{railcar:[base]}],['기관차Map',{기관차:{p1:base}}],['객차Arr',{객차:[base]}],
 ['rowLocomotive',[{locomotive:base,meta:{x:1}}]],['rowRailcar',[{railcar:base,meta:{x:1}}]],['row기관차',[{기관차:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleLocomotiveWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['locomotiveJson',JSON.stringify({locomotive:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무기관차','기관차전','객차없음','무기관차상태','기관차전입니다','무기관차 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 승차권','승차권 0만원','무기관차','기관차전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageTraincode','photoTraincode','fileTraincode','attachmentTraincode','사진운행번호','이미지운행번호','첨부운행번호','사진기관차','첨부기관차']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['locomotive','railcar','trackbed','기관차','객차','선로','건널목','승차권']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidLocomotive','trashRailcar','deletedLevelcrossing','삭제기관차','삭제객차','취소선로']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'기관차 답사 현장',notes:'승차권 안내와 기관차 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('기관차 답사 현장')&&js.includes('승차권 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1402 저장·병합 축 ${n}개 통과`);
