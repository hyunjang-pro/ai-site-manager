// 전수 75차 저장·병합 축 회귀 (지리·지도 어휘군, 기존 src grep 0건 확인:
// 등고선·지도책·대륙·해안선·반도·군도·해협·적도·오아시스·자오선·방위·사막·
// 폭포·침식·지협·범례·contour·continent·coastline·peninsula·archipelago·
// strait·equator·oasis·meridian·azimuth·desert·waterfall·
// eroded·isthmus·legend; 지도·나침반·경도·위도·좌표는 기존
// 사용済라 제외):
// 비밀 키 새 접미사(loginContour·seedCoastline·magicPeninsula·authArchipelago·
// 접속등고선·인증해안선·공유반도·매직군도),
// 메모 표지(접속 등고선·매직 군도·인증 해안선·login contour·magic peninsula),
// 금액 칸·객체·문자열(receivedEquator·grossMeridian·입금적도·
// 입금자오선·{equator:100}·100만원 적도·적도 100만원·자오선 100만원),
// 날짜·메모·id 칸(paymentAzimuth·입금방위·입금지협·paymentDesert·입금사막·
// 입금오아시스·paymentWaterfall·입금폭포),
// 목록 별칭(fundsContour·cashCoastline·입금군도·자금등고선·contourItems·등고선항목·등고선기록),
// 현장 id 칸(현장폭포·siteWaterfall),
// 삭제 표시(침식시점·침식일시·isEroded·status 침식),
// 삭제 현장 칸(침식된현장핸들·erodedWaterfall·침식현장폭포),
// 삭제 래퍼(voidContour·deletedArchipelago·삭제등고선·침식된해안선),
// 래퍼(contour·coastline·peninsula·archipelago·strait·continent·등고선·해안선·반도·군도·대륙·해협),
// 업체 칸·래퍼(거래처적도·상호자오선·supplierEquator·supplierContour·업체등고선),
// 기록 컨테이너({contour:{p1:입금}}·여덟 겹 배열·여덟 겹 등고선 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무등고선·등고선전·해안선없음), 사진 주소 칸(imageWaterfall·사진폭포·사진등고선),
// 저장본 래퍼(voidContour·삭제등고선),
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

for(const k of ['loginContour','seedContour','authContour','magicContour','loginCoastline','seedCoastline','authPeninsula','loginArchipelago','seedEquator','magicEquator','loginMeridian','authMeridian','credentialContour','sessionCoastline',
 '접속등고선','로그인등고선','공유등고선','인증등고선','시드등고선','매직등고선','접속해안선','인증해안선','공유해안선','접속반도','인증반도','접속군도','공유군도','인증군도','접속적도','매직적도','공유자오선']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginContourName','authCoastlineName','접속등고선이름','인증해안선이름','contourName','등고선이름','photoContourName','사진등고선이름','loginMeridianName','공유자오선이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 등고선 '+V,'인증 해안선 '+V,'공유 반도 '+V,'매직 군도 '+V,'접속 적도 '+V,'login contour '+V,'seed coastline '+V,'auth peninsula '+V,'magic archipelago '+V,'login equator '+V,'credential contour '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 등고선 위치','매직 군도 안내','login contour name','login coastline guide','인증 해안선 안내','등고선 도색 일정 잡음','입금 폭포 안내','적도 안내 문구','해안선 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedEquator','paidEquator','depositEquator','settlementEquator','cashEquator','grossEquator','receivedMeridian','paidMeridian','depositMeridian','settlementMeridian','receivedLegend','paidLegend',
 '입금적도','수금적도','받은적도','결제적도','정산적도','현금적도','입금자오선','수금자오선','결제범례','정산범례','입금범례','거래범례']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedEquator:100},{입금적도:100},{입금자오선:100},{archipelago:100},{strait:100},{continent:100},{적도:100},{자오선:100},{범례:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 적도','적도 100만원','적도: 100만원','100만원 자오선','자오선 100만원','범례 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidAzimuth','depositAzimuth','receivedAzimuth','paymentAzimuth','입금방위','수금방위','거래방위','결제방위',
 'paymentIsthmus','depositIsthmus','입금지협','거래지협']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['azimuth',{azimuth:OLD}],['방위',{방위:OLD}],['isthmus',{isthmus:OLD}],['지협',{지협:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentDesert','depositDesert','transferDesert','receiptDesert','입금사막','결제사막','거래사막','수금사막',
 'paymentDesertNote','depositDesertNote','입금오아시스','거래오아시스','paymentOasis','수금오아시스']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentWaterfall','depositWaterfall','receiptWaterfall','transactionWaterfall','입금폭포','거래폭포','전표폭포','수금폭포']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['peninsula',{peninsula:'p1'}],['폭포',{폭포:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsContour','cashCoastline','moneyPeninsula','fundsArchipelago',
 '자금등고선','돈해안선','현금반도','입금군도','수금적도','거래자오선']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['contourItems','contourRows','coastlineItems','등고선항목','등고선기록','적도항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장폭포','공사폭포','작업폭포','siteWaterfall','projectWaterfall','jobWaterfall','caseWaterfall']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{erodedMoment:NEW},{침식시점:NEW},{침식일시:NEW},
 {isEroded:true},{eroded:true},
 {침식:true},{status:'침식'},{status:'침식완료'},{status:'eroded'},
 {침식플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['erodedSiteHandle','erodedCaseWaterfall',
 '침식된현장핸들','침식되어진현장핸들','침식된현장별칭',
 'erodedWaterfall','침식현장폭포','침식된현장폭포']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidContour:['c9']},{cancelContour:['c9']},{trashCoastline:['c9']},{removalPeninsula:['c9']},{deletedArchipelago:['c9']},
 {삭제등고선:['c9']},{침식된등고선:['c9']},{삭제해안선:['c9']},{침식된해안선:['c9']},{취소반도:['c9']},{무효군도:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['contour','coastline','peninsula','archipelago','strait','continent','등고선','해안선','반도','군도','대륙','해협']){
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
 {거래처적도:'새업체',대표적도:'홍길동',연락적도:'010-9999-8888',주소적도:'안동시 새길 1'},
 {업체적도:'새업체',대표적도명:'홍길동',업체연락적도:'010-9999-8888',업체사업장적도:'안동시 새길 1'},
 {상호자오선:'새업체',대표자자오선:'홍길동',전화자오선:'010-9999-8888',소재자오선:'안동시 새길 1'},
 {supplierEquator:'새업체',ownerEquator:'홍길동',phoneEquator:'010-9999-8888',addressEquator:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierContour',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체등고선',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사해안선',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierCoastline',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체반도',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처군도',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={contour:x};return x};
for(const [label,log] of [
 ['contourMap',{contour:{p1:base}}],['coastlineArr',{coastline:[base]}],['등고선Map',{등고선:{p1:base}}],['해안선Arr',{해안선:[base]}],
 ['rowContour',[{contour:base,meta:{x:1}}]],['rowCoastline',[{coastline:base,meta:{x:1}}]],['row등고선',[{등고선:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleContourWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['contourJson',JSON.stringify({contour:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무등고선','등고선전','해안선없음','무등고선상태','등고선전입니다','무등고선 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 적도','적도 0만원','무등고선','등고선전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageWaterfall','photoWaterfall','fileWaterfall','attachmentWaterfall','사진폭포','이미지폭포','첨부폭포','사진등고선','첨부등고선']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['contour','coastline','peninsula','등고선','해안선','반도','군도','적도']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidContour','trashCoastline','deletedArchipelago','삭제등고선','삭제해안선','취소반도']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'등고선 답사 현장',notes:'적도 안내와 등고선 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('등고선 답사 현장')&&js.includes('적도 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1272 저장·병합 축 ${n}개 통과`);
