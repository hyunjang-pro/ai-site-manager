// 전수 64차 저장·병합 축 회귀 (교통·길 어휘군): 비밀 키 새 접미사
// (loginViaduct·seedCauseway·magicOverpass·authUnderpass·접속고가·
// 인증육교·공유지하도·매직교차로), 메모 표지(접속 고가·매직 교차로·
// 인증 육교·login viaduct·magic causeway), 금액 칸·객체·문자열
// (receivedTollgate·grossTollgate·입금휴게소·입금정류장·{tollgate:100}·
// 100만원 휴게소·휴게소 100만원·정류장 100만원), 날짜·메모·id 칸
// (paymentJunction·입금환승·입금승강장·paymentTimetable·입금시간표·
// 입금노선도·paymentConcourse·입금대합실), 목록 별칭(fundsCauseway·
// cashViaduct·입금지하도·자금지하도·viaductItems·고가항목·고가기록),
// 현장 id 칸(현장대합실·siteConcourse), 삭제 표시(우회시점·우회일시·
// isDetoured·status 우회), 삭제 현장 칸(우회현장핸들·detouredConcourse·
// 삭제현장대합실), 삭제 래퍼(voidViaduct·deletedUnderpass·삭제고가·
// 우회육교), 래퍼(viaduct·causeway·overpass·underpass·고가·육교·
// 지하도·교차로), 업체 칸·래퍼(거래처휴게소·상호정류장·
// supplierTollgate·supplierViaduct·업체고가), 기록 컨테이너
// ({viaduct:{p1:입금}}·열아홉 겹 JSON·BOM 열일곱 겹 JSON),
// 빈값 경계(미환승·환승전·시간표없음), 사진 주소 칸(imageConcourse·
// 사진대합실·사진고가), 저장본 래퍼(voidViaduct·삭제고가),
// 퍼널 미러 양쪽 축·스냅샷 합집합(이중합산 없음)·욕실 면적/주방 길이
// 비선택 쪽 소실 복구, 정상 보존(이름 칸·서술 메모·기존 계좌) 오탐 확인.
import { buildBackup, backupHasSecrets, redactSecretsInText, parseBackupText, sanitizeDeletedCases, mergeDeletedCases, supplierFromBackup } from '../src/lib/backup.js';
import { applyMerge, analyzeMerge } from '../src/lib/merge.js';
import { sanitizeStoredCase, loadState } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';
import { funnelCaseAggregate } from '../src/lib/metrics.js';
const M=(cur,inc,c={},o={})=>applyMerge([cur],[inc],c,o)[0];
const OLD='2026-12-01',NEW='2026-12-10';
const base={id:'p1',amount:100,date:OLD,memo:'계약금'};
const nb={amount:100,date:OLD,memo:'계약금'};
const V=['ZZ','VALUE','12345'].join('');
import assert from 'node:assert';
let n=0; const fails=[];
const chk=(label,cond,extra='')=>{ n+=1; if(!cond) fails.push(label+' '+extra); };

for(const k of ['loginViaduct','seedViaduct','authViaduct','magicViaduct','loginCauseway','seedCauseway','authOverpass','loginOverpass','seedUnderpass','magicUnderpass','loginFootbridge','authFootbridge','credentialViaduct','sessionCauseway','loginCrosswalk','magicCrosswalk',
 '접속고가','로그인고가','공유고가','인증고가','시드고가','매직고가','접속육교','인증육교','공유육교','접속지하도','인증지하도','접속교차로','공유교차로','인증교차로','접속보도교','매직보도교','공유보도교']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginViaductName','authCausewayName','접속고가이름','인증육교이름','viaductName','고가이름','photoViaductName','사진고가이름','loginFootbridgeName','공유지하도이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 고가 '+V,'인증 육교 '+V,'공유 지하도 '+V,'매직 교차로 '+V,'접속 보도교 '+V,'login viaduct '+V,'seed causeway '+V,'auth overpass '+V,'magic underpass '+V,'login footbridge '+V,'credential viaduct '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 고가 위치','매직 교차로 안내','login viaduct name','login causeway guide','인증 육교 안내','고가 도색 일정 잡음','입금 대합실 안내','휴게소 안내 문구','육교 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedTollgate','paidTollgate','depositTollgate','settlementTollgate','cashTollgate','grossTollgate','receivedReststop','paidReststop','depositBusstop','settlementBusstop','receivedFaregate','paidFaregate','receivedDepotgate','paidDepotgate',
 '입금톨게이트','수금톨게이트','받은톨게이트','결제톨게이트','정산톨게이트','현금톨게이트','입금휴게소','수금휴게소','결제정류장','정산정류장','입금차고지','거래차고지']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedTollgate:100},{입금휴게소:100},{입금정류장:100},{tollgate:100},{reststop:100},{busstop:100},{faregate:100},{휴게소:100},{정류장:100},{차고지:100},{톨게이트:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 휴게소','휴게소 100만원','휴게소: 100만원','100만원 정류장','정류장 100만원','차고지 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidJunction','depositJunction','receivedJunction','paymentJunction','입금환승','수금환승','거래환승','결제환승',
 'paymentRoundabout','depositRoundabout','입금승강장','거래승강장','입금개찰구']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['junction',{junction:OLD}],['환승',{환승:OLD}],['roundabout',{roundabout:OLD}],['승강장',{승강장:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentTimetable','depositTimetable','transferTimetable','receiptTimetable','입금시간표','결제시간표','거래시간표','수금시간표',
 'paymentTimetableNote','depositTimetableNote','입금노선도','거래노선도']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentConcourse','depositConcourse','receiptConcourse','transactionConcourse','입금대합실','거래대합실','전표대합실','수금대합실']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['concourse',{concourse:'p1'}],['대합실',{대합실:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsCauseway','cashViaduct','moneyOverpass','fundsUnderpass',
 '자금지하도','돈지하도','현금지하도','입금지하도','수금교차로','거래교차로']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['viaductItems','viaductRows','causewayItems','고가항목','고가기록','휴게소항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장대합실','공사대합실','작업대합실','siteConcourse','projectConcourse','jobConcourse','caseConcourse']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{detouredMoment:NEW},{우회시점:NEW},{우회일시:NEW},
 {isDetoured:true},{detoured:true},
 {우회:true},{status:'우회'},{status:'우회완료'},{status:'detoured'},
 {우회플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['detouredSiteHandle','detouredCaseConcourse',
 '우회현장핸들','우회된현장핸들','우회현장별칭',
 'detouredConcourse','삭제현장대합실','지워진현장대합실']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidViaduct:['c9']},{cancelViaduct:['c9']},{trashCauseway:['c9']},{removalOverpass:['c9']},{deletedUnderpass:['c9']},
 {삭제고가:['c9']},{우회고가:['c9']},{삭제육교:['c9']},{우회육교:['c9']},{취소지하도:['c9']},{무효교차로:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['viaduct','causeway','overpass','underpass','footbridge','crosswalk','고가','육교','지하도','교차로','보도교','환승역']){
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
 {거래처휴게소:'새업체',대표휴게소:'홍길동',연락휴게소:'010-9999-8888',주소휴게소:'안동시 새길 1'},
 {업체휴게소:'새업체',대표휴게소명:'홍길동',업체연락휴게소:'010-9999-8888',업체사업장휴게소:'안동시 새길 1'},
 {상호정류장:'새업체',대표자정류장:'홍길동',전화정류장:'010-9999-8888',소재정류장:'안동시 새길 1'},
 {supplierTollgate:'새업체',ownerTollgate:'홍길동',phoneTollgate:'010-9999-8888',addressTollgate:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierViaduct',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체고가',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사육교',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierCauseway',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체지하도',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처교차로',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nest=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=JSON.stringify(x);return x};
for(const [label,log] of [
 ['viaductMap',{viaduct:{p1:base}}],['causewayArr',{causeway:[base]}],['고가Map',{고가:{p1:base}}],['육교Arr',{육교:[base]}],
 ['rowViaduct',[{viaduct:base,meta:{x:1}}]],['rowCauseway',[{causeway:base,meta:{x:1}}]],['row고가',[{고가:base,meta:{x:1}}]],
 ['nondecupleJson',nest([base],19)],
 ['bomSeptendecupleJson',JSON.stringify(String.fromCharCode(0xfeff)+nest([base],16))],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['미환승','환승전','시간표없음','미환승상태','환승전입니다','미환승 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 휴게소','휴게소 0만원','미환승','환승전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageConcourse','photoConcourse','fileConcourse','attachmentConcourse','사진대합실','이미지대합실','첨부대합실','사진고가','첨부고가']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['viaduct','causeway','overpass','고가','육교','지하도','교차로','보도교']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidViaduct','trashCauseway','deletedUnderpass','삭제고가','삭제육교','취소지하도']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// 퍼널 미러: 양쪽 축·스냅샷 합집합, 이중합산 없음
{
  const snap1={value:'tentative',identifyComplete:false,bypass:false,axes:{duration:'guessed'},missing:[],amountMan:300,at:'2026-12-01T09:00:00.000Z'};
  const snap2={value:'final',identifyComplete:true,bypass:false,axes:{duration:'answered',waste:'answered'},missing:[],amountMan:330,at:'2026-12-05T09:00:00.000Z'};
  const cur={id:'c1',title:'A',notes:'이 폰',updatedAt:NEW,paymentsLog:[base],
    identifyFunnel:{v:2,axes:{duration:{status:'guessed',answer:'oneDay',at:'2026-12-01T09:00:00.000Z'}},snapshots:[snap1],updatedAt:'2026-12-01T09:00:00.000Z'}};
  const inc={id:'c1',title:'A',notes:'다른 쪽',updatedAt:OLD,paymentsLog:[base],
    identifyFunnel:{v:2,axes:{duration:{status:'answered',answer:'twoDay',expectedDays:2,at:'2026-12-05T09:00:00.000Z'},
      waste:{status:'answered',at:'2026-12-05T09:00:00.000Z'},
      bathroomArea:{status:'answered',areaSqm:6,at:'2026-12-05T09:00:00.000Z'}},
      snapshots:[snap1,snap2],updatedAt:'2026-12-05T09:00:00.000Z'}};
  const out=M(cur,inc,{c1:'current'});
  chk('funnelAxesUnion', out.identifyFunnel?.axes?.waste?.status==='answered'
    && out.identifyFunnel?.axes?.bathroomArea?.areaSqm===6);
  chk('funnelAxisLatestWins', out.identifyFunnel?.axes?.duration?.status==='answered'
    && out.identifyFunnel?.axes?.duration?.expectedDays===2);
  chk('funnelSnapshotsUnionDedupe', out.identifyFunnel?.snapshots?.length===2
    && out.identifyFunnel.snapshots[1].amountMan===330);
  const agg=funnelCaseAggregate([out]);
  chk('funnelNoDoubleCount', agg.snapshot.cases===1 && agg.byAxis.duration?.total===1
    && agg.byAxis.waste?.total===1 && agg.byAxis.bathroomArea?.total===1);
  // 고른 쪽에 미러가 없어도 비선택 쪽 미러 보존 (명시 선택 포함)
  const out2=M({id:'c1',title:'A',notes:'이 폰',updatedAt:NEW,paymentsLog:[base]},inc,{c1:'current'});
  chk('funnelOnlyOtherKept', out2.identifyFunnel?.axes?.waste?.status==='answered'
    && out2.identifyFunnel?.snapshots?.length===2);
  // 같은 축 동시각 충돌은 고른 쪽 유지
  const tieCur={id:'c1',title:'A',notes:'x',paymentsLog:[base],
    identifyFunnel:{v:2,axes:{duration:{status:'guessed',at:'2026-12-03T09:00:00.000Z'}},snapshots:[]}};
  const tieInc={id:'c1',title:'A',notes:'y',paymentsLog:[base],
    identifyFunnel:{v:2,axes:{duration:{status:'answered',at:'2026-12-03T09:00:00.000Z'}},snapshots:[]}};
  chk('funnelAxisTieChosen', M(tieCur,tieInc,{c1:'current'}).identifyFunnel.axes.duration.status==='guessed');
  // 스냅샷 상한 5건: 양쪽 5건씩이면 최신 5건만
  const mkSnap=(d)=>({value:'tentative',identifyComplete:false,bypass:false,axes:{},missing:[],amountMan:100+d,at:`2026-12-${String(d).padStart(2,'0')}T09:00:00.000Z`});
  const capCur={id:'c1',title:'A',notes:'x',paymentsLog:[base],
    identifyFunnel:{v:2,axes:{},snapshots:[1,2,3,4,5].map(mkSnap)}};
  const capInc={id:'c1',title:'A',notes:'y',paymentsLog:[base],
    identifyFunnel:{v:2,axes:{},snapshots:[6,7,8,9,10].map(mkSnap)}};
  const capOut=M(capCur,capInc);
  chk('funnelSnapshotCap5', capOut.identifyFunnel.snapshots.length===5
    && capOut.identifyFunnel.snapshots[0].amountMan===106
    && capOut.identifyFunnel.snapshots[4].amountMan===110);
  // 한쪽 안에 같은 id 복사본 둘 — 축 합집합
  const dup=applyMerge([
    {id:'c1',title:'A',paymentsLog:[base],identifyFunnel:{v:2,axes:{duration:{status:'guessed',at:'2026-12-01T09:00:00.000Z'}},snapshots:[snap1]}},
    {id:'c1',title:'A',paymentsLog:[base],identifyFunnel:{v:2,axes:{waste:{status:'answered',at:'2026-12-02T09:00:00.000Z'}},snapshots:[snap2]}},
  ],[]);
  chk('funnelDedupeUnion', dup.length===1 && dup[0].identifyFunnel?.axes?.duration?.status==='guessed'
    && dup[0].identifyFunnel?.axes?.waste?.status==='answered'
    && dup[0].identifyFunnel?.snapshots?.length===2);
}
// 욕실 면적·주방 길이: 비선택 쪽 소실 복구
{
  const bathOther={method:'full',methodAnswered:true,areaSqm:6,areaAnswered:true,areaUnknown:false,widthM:2,depthM:3};
  // 고른 쪽 최신·명시 선택이어도 면적 미답이면 다른 쪽 답을 채운다
  const out=M({id:'c1',title:'A',notes:'x',updatedAt:NEW,paymentsLog:[base],bathroom:{method:'full',methodAnswered:true}},
    {id:'c1',title:'A',notes:'y',updatedAt:OLD,paymentsLog:[base],bathroom:bathOther},{c1:'current'});
  chk('bathAreaFillExplicit', out.bathroom?.areaSqm===6 && out.bathroom?.areaAnswered===true
    && out.bathroom?.widthM===2 && out.bathroom?.depthM===3);
  // 고른 쪽 areaAnswered:false·areaSqm:0 기본값이 다른 쪽 답을 막지 않는다
  const out2=M({id:'c1',title:'A',notes:'x',updatedAt:OLD,paymentsLog:[base],
      bathroom:{method:'full',areaSqm:0,areaAnswered:false,areaUnknown:false,widthM:0,depthM:0}},
    {id:'c1',title:'A',notes:'y',updatedAt:NEW,paymentsLog:[base],bathroom:bathOther});
  chk('bathAreaFillOverDefault', out2.bathroom?.areaSqm===6 && out2.bathroom?.areaAnswered===true);
  // 고른 쪽 명시 모름(areaUnknown) + 명시 선택은 존중한다
  const out3=M({id:'c1',title:'A',notes:'x',updatedAt:NEW,paymentsLog:[base],
      bathroom:{method:'full',areaSqm:0,areaAnswered:false,areaUnknown:true}},
    {id:'c1',title:'A',notes:'y',updatedAt:OLD,paymentsLog:[base],bathroom:bathOther},{c1:'current'});
  chk('bathAreaUnknownRespected', out3.bathroom?.areaUnknown===true && !(Number(out3.bathroom?.areaSqm)>0));
  // 양쪽 다 답한 면적 충돌은 고른 쪽 유지 + 사유에 값 표시
  const bothCur={id:'c1',title:'A',paymentsLog:[base],bathroom:{method:'full',areaSqm:4.5,areaAnswered:true}};
  const bothInc={id:'c1',title:'A',paymentsLog:[base],bathroom:{method:'full',areaSqm:6,areaAnswered:true}};
  chk('bathAreaBothChosen', M(bothCur,bothInc,{c1:'current'}).bathroom.areaSqm===4.5);
  const reasons=analyzeMerge([bothCur],[bothInc]).conflicts[0]?.reasons||[];
  chk('bathAreaReason', reasons.some(r=>r.label.includes('욕실 면적')&&r.label.includes('4.5')&&r.label.includes('6')),
    JSON.stringify(reasons));
  // 주방 길이도 같은 규칙
  const kOut=M({id:'c1',title:'A',notes:'x',updatedAt:NEW,paymentsLog:[base],kitchen:{method:'full'}},
    {id:'c1',title:'A',notes:'y',updatedAt:OLD,paymentsLog:[base],
      kitchen:{method:'full',lengthM:3.2,lengthAnswered:true,lengthUnknown:false}},{c1:'current'});
  chk('kitchenLengthFill', kOut.kitchen?.lengthM===3.2 && kOut.kitchen?.lengthAnswered===true);
  // 저장 정화: 단위 붙은 면적·문자열 불리언
  const s=sanitizeStoredCase({id:'c1',title:'A',bathroom:{method:'full',areaSqm:'6㎡',areaAnswered:'true',areaUnknown:'false',widthM:'2m',depthM:'3m'}});
  chk('bathAreaSanitize', s.bathroom.areaSqm===6 && s.bathroom.areaAnswered===true
    && s.bathroom.areaUnknown===false && s.bathroom.widthM===2 && s.bathroom.depthM===3,
    JSON.stringify(s.bathroom));
  // 욕실 면적만 있는 현장은 삭제 전파로 사라지지 않는다
  const kept=applyMerge([{id:'c1',bathroom:{areaSqm:6,areaAnswered:true}}],[],{},{deletedThere:[{id:'c1',at:NEW}]});
  chk('bathAreaOnlyNotDeleted', kept.length===1);
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'고가 답사 현장',notes:'휴게소 안내와 고가 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('고가 답사 현장')&&js.includes('휴게소 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1162 저장·병합 축 ${n}개 통과`);
