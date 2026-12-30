// 전수 83차 저장·병합 축 회귀 (시계·시간 은유 어휘군, 기존 src/ 전체 grep 0건 확인:
// 탁상시계·모래시계·해시계·초침·분침·시침·윤년·회중시계·손목시계·괘종시계·전자시계·시계추·진자·알람·스톱워치·
// wallclock·deskclock·hourglass·sundial·secondhand·minutehand·chronometer·pendulum·countdown·stopwatch·leapyear·wristwatch·pocketwatch·alarmclock·clockwork;
// 벽시계·달력·절기·타이머·카운트다운·timer·calendar는
// 일정·날짜 기능 등 src 기존 사용이라 제외·대체):
// 비밀 키 새 접미사(loginWallclock·seedDeskclock·magicHourglass·authSundial·
// 접속탁상시계·인증모래시계·공유해시계·매직초침),
// 메모 표지(접속 탁상시계·매직 초침·인증 모래시계·login wallclock·magic hourglass),
// 금액 칸·객체·문자열(receivedChronometer·grossPendulum·입금윤년·
// 입금회중시계·{sundial:100}·100만원 윤년·윤년 100만원·회중시계 100만원),
// 날짜·메모·id 칸(paymentStopwatch·입금괘종시계·입금전자시계·paymentWristwatch·입금시계추·
// 입금진자·paymentAlarmclock·입금알람),
// 목록 별칭(fundsWallclock·cashDeskclock·입금초침·자금탁상시계·wallclockItems·탁상시계항목·탁상시계기록),
// 현장 id 칸(현장알람·siteAlarmclock),
// 삭제 표시(스톱워치시점·스톱워치일시·isClockwork·status 스톱워치),
// 삭제 현장 칸(스톱워치된현장핸들·clockworkAlarmclock·스톱워치현장알람),
// 삭제 래퍼(voidWallclock·deletedSundial·삭제탁상시계·스톱워치된모래시계),
// 래퍼(wallclock·deskclock·hourglass·sundial·secondhand·minutehand·탁상시계·모래시계·해시계·초침·분침·시침),
// 업체 칸·래퍼(거래처윤년·상호회중시계·supplierChronometer·supplierWallclock·업체탁상시계),
// 기록 컨테이너({wallclock:{p1:입금}}·여덟 겹 배열·여덟 겹 탁상시계 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무탁상시계·탁상시계전·모래시계없음), 사진 주소 칸(imageAlarmclock·사진알람·사진탁상시계),
// 저장본 래퍼(voidWallclock·삭제탁상시계),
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

for(const k of ['loginWallclock','seedWallclock','authWallclock','magicWallclock','loginDeskclock','seedDeskclock','authHourglass','loginSundial','seedChronometer','magicChronometer','loginPendulum','authPendulum','credentialWallclock','sessionDeskclock',
 '접속탁상시계','로그인탁상시계','공유탁상시계','인증탁상시계','시드탁상시계','매직탁상시계','접속모래시계','인증모래시계','공유모래시계','접속해시계','인증해시계','접속초침','공유초침','인증초침','접속윤년','매직윤년','공유회중시계']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginWallclockName','authDeskclockName','접속탁상시계이름','인증모래시계이름','wallclockName','탁상시계이름','photoWallclockName','사진탁상시계이름','loginPendulumName','공유회중시계이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 탁상시계 '+V,'인증 모래시계 '+V,'공유 해시계 '+V,'매직 초침 '+V,'접속 윤년 '+V,'login wallclock '+V,'seed deskclock '+V,'auth hourglass '+V,'magic sundial '+V,'login chronometer '+V,'credential wallclock '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 탁상시계 위치','매직 초침 안내','login wallclock name','login deskclock guide','인증 모래시계 안내','탁상시계 비치 일정 잡음','입금 알람 안내','윤년 안내 문구','모래시계 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedChronometer','paidChronometer','depositChronometer','settlementChronometer','cashChronometer','grossChronometer','receivedPendulum','paidPendulum','depositPendulum','settlementPendulum','receivedCountdown','paidCountdown',
 '입금윤년','수금윤년','받은윤년','결제윤년','정산윤년','현금윤년','입금회중시계','수금회중시계','결제손목시계','정산손목시계','입금손목시계','거래손목시계']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedChronometer:100},{입금윤년:100},{입금회중시계:100},{sundial:100},{secondhand:100},{minutehand:100},{윤년:100},{회중시계:100},{손목시계:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 윤년','윤년 100만원','윤년: 100만원','100만원 회중시계','회중시계 100만원','손목시계 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidStopwatch','depositStopwatch','receivedStopwatch','paymentStopwatch','입금괘종시계','수금괘종시계','거래괘종시계','결제괘종시계',
 'paymentLeapyear','depositLeapyear','입금전자시계','거래전자시계']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['stopwatch',{stopwatch:OLD}],['괘종시계',{괘종시계:OLD}],['leapyear',{leapyear:OLD}],['전자시계',{전자시계:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentWristwatch','depositWristwatch','transferWristwatch','receiptWristwatch','입금시계추','결제시계추','거래시계추','수금시계추',
 'paymentWristwatchNote','depositWristwatchNote','입금진자','거래진자','paymentPocketwatch','수금진자']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentAlarmclock','depositAlarmclock','receiptAlarmclock','transactionAlarmclock','입금알람','거래알람','전표알람','수금알람']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['hourglass',{hourglass:'p1'}],['알람',{알람:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsWallclock','cashDeskclock','moneyHourglass','fundsSundial',
 '자금탁상시계','돈모래시계','현금해시계','입금초침','수금윤년','거래회중시계']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['wallclockItems','wallclockRows','deskclockItems','탁상시계항목','탁상시계기록','윤년항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장알람','공사알람','작업알람','siteAlarmclock','projectAlarmclock','jobAlarmclock','caseAlarmclock']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{clockworkMoment:NEW},{스톱워치시점:NEW},{스톱워치일시:NEW},
 {isClockwork:true},{clockwork:true},
 {스톱워치:true},{status:'스톱워치'},{status:'스톱워치완료'},{status:'clockwork'},
 {스톱워치플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['clockworkSiteHandle','clockworkCaseAlarmclock',
 '스톱워치된현장핸들','스톱워치되어진현장핸들','스톱워치된현장별칭',
 'clockworkAlarmclock','스톱워치현장알람','스톱워치된현장알람']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidWallclock:['c9']},{cancelWallclock:['c9']},{trashDeskclock:['c9']},{removalHourglass:['c9']},{deletedSundial:['c9']},
 {삭제탁상시계:['c9']},{스톱워치된탁상시계:['c9']},{삭제모래시계:['c9']},{스톱워치된모래시계:['c9']},{취소해시계:['c9']},{무효초침:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['wallclock','deskclock','hourglass','sundial','secondhand','minutehand','탁상시계','모래시계','해시계','초침','분침','시침']){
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
 {거래처윤년:'새업체',대표윤년:'홍길동',연락윤년:'010-9999-8888',주소윤년:'안동시 새길 1'},
 {업체윤년:'새업체',대표윤년명:'홍길동',업체연락윤년:'010-9999-8888',업체사업장윤년:'안동시 새길 1'},
 {상호회중시계:'새업체',대표자회중시계:'홍길동',전화회중시계:'010-9999-8888',소재회중시계:'안동시 새길 1'},
 {supplierChronometer:'새업체',ownerChronometer:'홍길동',phoneChronometer:'010-9999-8888',addressChronometer:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierWallclock',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체탁상시계',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사모래시계',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierDeskclock',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체해시계',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처초침',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={wallclock:x};return x};
for(const [label,log] of [
 ['wallclockMap',{wallclock:{p1:base}}],['deskclockArr',{deskclock:[base]}],['탁상시계Map',{탁상시계:{p1:base}}],['모래시계Arr',{모래시계:[base]}],
 ['rowWallclock',[{wallclock:base,meta:{x:1}}]],['rowDeskclock',[{deskclock:base,meta:{x:1}}]],['row탁상시계',[{탁상시계:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleWallclockWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['wallclockJson',JSON.stringify({wallclock:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무탁상시계','탁상시계전','모래시계없음','무탁상시계상태','탁상시계전입니다','무탁상시계 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 윤년','윤년 0만원','무탁상시계','탁상시계전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageAlarmclock','photoAlarmclock','fileAlarmclock','attachmentAlarmclock','사진알람','이미지알람','첨부알람','사진탁상시계','첨부탁상시계']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['wallclock','deskclock','hourglass','탁상시계','모래시계','해시계','초침','윤년']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidWallclock','trashDeskclock','deletedSundial','삭제탁상시계','삭제모래시계','취소해시계']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'탁상시계 답사 현장',notes:'윤년 안내와 탁상시계 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('탁상시계 답사 현장')&&js.includes('윤년 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1352 저장·병합 축 ${n}개 통과`);
