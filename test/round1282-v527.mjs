// 전수 76차 저장·병합 축 회귀 (광산·채굴 은유 어휘군, 기존 src grep 0건 확인:
// 갱도·막장·광차·권양탑·착암기·갱목·채탄·선탄·버럭·입갱·갱구·적치장·폐갱·
// 권양기·붕락·shaft·stope·minecart·headframe·rockdrill·pitprop·coalface·
// washery·muckpile·adit·minegate·stockpile·oldworking·hoist·caved;
// 광산·광맥·채광은 기존 사용済라 제외, 광물보석 어휘와 겹치는 단어도 제외):
// 비밀 키 새 접미사(loginShaft·seedStope·magicMinecart·authHeadframe·
// 접속갱도·인증막장·공유광차·매직권양탑),
// 메모 표지(접속 갱도·매직 권양탑·인증 막장·login shaft·magic minecart),
// 금액 칸·객체·문자열(receivedCoalface·grossWashery·입금채탄·
// 입금선탄·{coalface:100}·100만원 채탄·채탄 100만원·선탄 100만원),
// 날짜·메모·id 칸(paymentAdit·입금입갱·입금갱구·paymentStockpile·입금적치장·
// 입금폐갱·paymentHoist·입금권양기),
// 목록 별칭(fundsShaft·cashStope·입금권양탑·자금갱도·shaftItems·갱도항목·갱도기록),
// 현장 id 칸(현장권양기·siteHoist),
// 삭제 표시(붕락시점·붕락일시·isCaved·status 붕락),
// 삭제 현장 칸(붕락된현장핸들·cavedHoist·붕락현장권양기),
// 삭제 래퍼(voidShaft·deletedHeadframe·삭제갱도·붕락된막장),
// 래퍼(shaft·stope·minecart·headframe·rockdrill·pitprop·갱도·막장·광차·권양탑·갱목·착암기),
// 업체 칸·래퍼(거래처채탄·상호선탄·supplierCoalface·supplierShaft·업체갱도),
// 기록 컨테이너({shaft:{p1:입금}}·여덟 겹 배열·여덟 겹 갱도 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무갱도·갱도전·막장없음), 사진 주소 칸(imageHoist·사진권양기·사진갱도),
// 저장본 래퍼(voidShaft·삭제갱도),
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

for(const k of ['loginShaft','seedShaft','authShaft','magicShaft','loginStope','seedStope','authMinecart','loginHeadframe','seedCoalface','magicCoalface','loginWashery','authWashery','credentialShaft','sessionStope',
 '접속갱도','로그인갱도','공유갱도','인증갱도','시드갱도','매직갱도','접속막장','인증막장','공유막장','접속광차','인증광차','접속권양탑','공유권양탑','인증권양탑','접속채탄','매직채탄','공유선탄']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginShaftName','authStopeName','접속갱도이름','인증막장이름','shaftName','갱도이름','photoShaftName','사진갱도이름','loginWasheryName','공유선탄이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 갱도 '+V,'인증 막장 '+V,'공유 광차 '+V,'매직 권양탑 '+V,'접속 채탄 '+V,'login shaft '+V,'seed stope '+V,'auth minecart '+V,'magic headframe '+V,'login coalface '+V,'credential shaft '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 갱도 위치','매직 권양탑 안내','login shaft name','login stope guide','인증 막장 안내','갱도 도색 일정 잡음','입금 권양기 안내','채탄 안내 문구','막장 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedCoalface','paidCoalface','depositCoalface','settlementCoalface','cashCoalface','grossCoalface','receivedWashery','paidWashery','depositWashery','settlementWashery','receivedMuckpile','paidMuckpile',
 '입금채탄','수금채탄','받은채탄','결제채탄','정산채탄','현금채탄','입금선탄','수금선탄','결제버럭','정산버럭','입금버럭','거래버럭']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedCoalface:100},{입금채탄:100},{입금선탄:100},{headframe:100},{rockdrill:100},{pitprop:100},{채탄:100},{선탄:100},{버럭:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 채탄','채탄 100만원','채탄: 100만원','100만원 선탄','선탄 100만원','버럭 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidAdit','depositAdit','receivedAdit','paymentAdit','입금입갱','수금입갱','거래입갱','결제입갱',
 'paymentMinegate','depositMinegate','입금갱구','거래갱구']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['adit',{adit:OLD}],['입갱',{입갱:OLD}],['minegate',{minegate:OLD}],['갱구',{갱구:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentStockpile','depositStockpile','transferStockpile','receiptStockpile','입금적치장','결제적치장','거래적치장','수금적치장',
 'paymentStockpileNote','depositStockpileNote','입금폐갱','거래폐갱','paymentOldworking','수금폐갱']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentHoist','depositHoist','receiptHoist','transactionHoist','입금권양기','거래권양기','전표권양기','수금권양기']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['minecart',{minecart:'p1'}],['권양기',{권양기:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsShaft','cashStope','moneyMinecart','fundsHeadframe',
 '자금갱도','돈막장','현금광차','입금권양탑','수금채탄','거래선탄']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['shaftItems','shaftRows','stopeItems','갱도항목','갱도기록','채탄항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장권양기','공사권양기','작업권양기','siteHoist','projectHoist','jobHoist','caseHoist']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{cavedMoment:NEW},{붕락시점:NEW},{붕락일시:NEW},
 {isCaved:true},{caved:true},
 {붕락:true},{status:'붕락'},{status:'붕락완료'},{status:'caved'},
 {붕락플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['cavedSiteHandle','cavedCaseHoist',
 '붕락된현장핸들','붕락되어진현장핸들','붕락된현장별칭',
 'cavedHoist','붕락현장권양기','붕락된현장권양기']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidShaft:['c9']},{cancelShaft:['c9']},{trashStope:['c9']},{removalMinecart:['c9']},{deletedHeadframe:['c9']},
 {삭제갱도:['c9']},{붕락된갱도:['c9']},{삭제막장:['c9']},{붕락된막장:['c9']},{취소광차:['c9']},{무효권양탑:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['shaft','stope','minecart','headframe','rockdrill','pitprop','갱도','막장','광차','권양탑','갱목','착암기']){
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
 {거래처채탄:'새업체',대표채탄:'홍길동',연락채탄:'010-9999-8888',주소채탄:'안동시 새길 1'},
 {업체채탄:'새업체',대표채탄명:'홍길동',업체연락채탄:'010-9999-8888',업체사업장채탄:'안동시 새길 1'},
 {상호선탄:'새업체',대표자선탄:'홍길동',전화선탄:'010-9999-8888',소재선탄:'안동시 새길 1'},
 {supplierCoalface:'새업체',ownerCoalface:'홍길동',phoneCoalface:'010-9999-8888',addressCoalface:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierShaft',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체갱도',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사막장',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierStope',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체광차',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처권양탑',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={shaft:x};return x};
for(const [label,log] of [
 ['shaftMap',{shaft:{p1:base}}],['stopeArr',{stope:[base]}],['갱도Map',{갱도:{p1:base}}],['막장Arr',{막장:[base]}],
 ['rowShaft',[{shaft:base,meta:{x:1}}]],['rowStope',[{stope:base,meta:{x:1}}]],['row갱도',[{갱도:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleShaftWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['shaftJson',JSON.stringify({shaft:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무갱도','갱도전','막장없음','무갱도상태','갱도전입니다','무갱도 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 채탄','채탄 0만원','무갱도','갱도전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageHoist','photoHoist','fileHoist','attachmentHoist','사진권양기','이미지권양기','첨부권양기','사진갱도','첨부갱도']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['shaft','stope','minecart','갱도','막장','광차','권양탑','채탄']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidShaft','trashStope','deletedHeadframe','삭제갱도','삭제막장','취소광차']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'갱도 답사 현장',notes:'채탄 안내와 갱도 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('갱도 답사 현장')&&js.includes('채탄 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1282 저장·병합 축 ${n}개 통과`);
