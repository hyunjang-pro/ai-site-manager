// 전수 59차 저장·병합 축 회귀 (천문·날씨 어휘군): 비밀 키 새 접미사
// (loginEclipse·seedComet·magicNebula·authAurora·접속일식·인증혜성·
// 공유성운·접속오로라), 메모 표지(접속 일식·매직 성운·인증 혜성·
// login eclipse·magic nebula), 금액 칸·객체·문자열(receivedDownpour·
// grossDownpour·입금폭우·입금빗물·{downpour:100}·100만원 폭우·폭우 100만원·
// 빗물 100만원), 날짜·메모·id 칸(paymentMoonphase·입금월령·입금성력·
// paymentRainbow·입금무지개·입금관측·paymentConstellation·입금별자리),
// 목록 별칭(fundsObservatory·cashObservatory·입금천문대·자금천문대·
// telescopeItems·망원경항목·망원경기록), 현장 id 칸(현장별자리·siteConstellation),
// 삭제 표시(가림시점·가림일시·isEclipsed·status 가려짐),
// 삭제 현장 칸(가림현장핸들·eclipseConstellation·삭제현장별자리),
// 삭제 래퍼(voidEclipse·deletedComet·삭제일식·가림혜성),
// 래퍼(eclipse·comet·nebula·aurora·일식·혜성·성운·오로라),
// 업체 칸·래퍼(거래처폭우·상호폭우·supplierDownpour·supplierEclipse·업체일식),
// 기록 컨테이너({eclipse:{p1:입금}}·열세 겹 JSON·BOM 열한 겹 JSON),
// 빈값 경계(미관측·관측전·별없음·미관측상태·관측전입니다),
// 사진 주소 칸(imageConstellation·사진별자리·사진폭우),
// 저장본 래퍼(voidEclipse·삭제일식),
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

for(const k of ['loginEclipse','seedEclipse','authEclipse','magicEclipse','loginComet','seedComet','authNebula','loginNebula','seedAurora','magicAurora','loginMonsoon','authMonsoon','credentialEclipse','sessionComet',
 '접속일식','로그인일식','공유일식','인증일식','시드일식','매직일식','접속혜성','인증혜성','공유혜성','접속성운','인증성운','접속오로라','공유오로라','인증오로라','접속장마','매직장마','공유태풍']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginEclipseName','authCometName','접속일식이름','인증혜성이름','eclipseName','일식이름','photoEclipseName','사진일식이름','loginMonsoonName','공유성운이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 일식 '+V,'인증 혜성 '+V,'공유 성운 '+V,'매직 오로라 '+V,'접속 장마 '+V,'login eclipse '+V,'seed comet '+V,'auth nebula '+V,'magic aurora '+V,'login monsoon '+V,'credential eclipse '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 일식 위치','매직 성운 안내','login eclipse name','login comet guide','인증 혜성 안내','일식 도색 일정 잡음','입금 별자리 안내','폭우 안내 문구','혜성 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedDownpour','paidDownpour','depositDownpour','settlementDownpour','cashDownpour','grossDownpour','receivedRainfall','paidRainfall','depositDeluge','settlementDeluge','receivedCloudburst','paidCloudburst',
 '입금폭우','수금폭우','받은폭우','결제폭우','정산폭우','현금폭우','입금빗물','수금빗물','결제홍수','정산홍수','입금강수','거래강수','입금소나기','정산소나기']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedDownpour:100},{입금폭우:100},{입금빗물:100},{downpour:100},{rainfall:100},{deluge:100},{cloudburst:100},{폭우:100},{빗물:100},{홍수:100},{강수:100},{소나기:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 폭우','폭우 100만원','폭우: 100만원','100만원 빗물','빗물 100만원','홍수 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidMoonphase','depositMoonphase','receivedMoonphase','paymentMoonphase','입금월령','수금월령','거래월령','결제월령',
 'paymentStarphase','depositStarphase','입금성력','거래성력','입금보름']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['moonphase',{moonphase:OLD}],['월령',{월령:OLD}],['starphase',{starphase:OLD}],['성력',{성력:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentRainbow','depositRainbow','transferRainbow','receiptRainbow','입금무지개','결제무지개','거래무지개','수금무지개',
 'paymentRainbowNote','depositRainbowNote','입금관측','거래관측']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentConstellation','depositConstellation','receiptConstellation','transactionConstellation','입금별자리','거래별자리','전표별자리','수금별자리']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['constellation',{constellation:'p1'}],['별자리',{별자리:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsObservatory','cashObservatory','moneyObservatory','fundsPlanetarium',
 '자금천문대','돈천문대','현금천문대','입금천문대','수금천체관','거래천체관']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['telescopeItems','telescopeRows','planetariumItems','망원경항목','망원경기록','빗물항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장별자리','공사별자리','작업별자리','siteConstellation','projectConstellation','jobConstellation','caseConstellation']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{eclipseMoment:NEW},{가림시점:NEW},{가림일시:NEW},
 {isEclipsed:true},{eclipsed:true},
 {가려짐:true},{status:'가려짐'},{status:'가림완료'},{status:'eclipsed'},
 {가림플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['eclipsedSiteHandle','eclipsedCaseConstellation',
 '가림현장핸들','가려진현장핸들','가림현장별칭',
 'eclipseConstellation','삭제현장별자리','지워진현장별자리']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidEclipse:['c9']},{cancelEclipse:['c9']},{trashComet:['c9']},{removalNebula:['c9']},{deletedAurora:['c9']},
 {삭제일식:['c9']},{가림일식:['c9']},{삭제혜성:['c9']},{가림혜성:['c9']},{취소성운:['c9']},{무효오로라:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['eclipse','comet','nebula','aurora','monsoon','일식','혜성','성운','오로라','장마']){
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
 {거래처폭우:'새업체',대표폭우:'홍길동',연락폭우:'010-9999-8888',주소폭우:'안동시 새길 1'},
 {업체폭우:'새업체',대표폭우명:'홍길동',업체연락폭우:'010-9999-8888',업체사업장폭우:'안동시 새길 1'},
 {상호폭우:'새업체',대표자폭우:'홍길동',전화폭우:'010-9999-8888',소재폭우:'안동시 새길 1'},
 {supplierDownpour:'새업체',ownerDownpour:'홍길동',phoneDownpour:'010-9999-8888',addressDownpour:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierEclipse',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체일식',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사혜성',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierComet',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체성운',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처오로라',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nest=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=JSON.stringify(x);return x};
for(const [label,log] of [
 ['eclipseMap',{eclipse:{p1:base}}],['cometArr',{comet:[base]}],['일식Map',{일식:{p1:base}}],['혜성Arr',{혜성:[base]}],
 ['rowEclipse',[{eclipse:base,meta:{x:1}}]],['rowComet',[{comet:base,meta:{x:1}}]],['row일식',[{일식:base,meta:{x:1}}]],
 ['tridecupleJson',nest([base],13)],
 ['bomUndecupleJson',JSON.stringify(String.fromCharCode(0xfeff)+nest([base],10))],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['미관측','관측전','별없음','미관측상태','관측전입니다','미관측 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 폭우','폭우 0만원','미관측','관측전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageConstellation','photoConstellation','fileConstellation','attachmentConstellation','사진별자리','이미지별자리','첨부별자리','사진폭우','첨부폭우']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['eclipse','comet','nebula','일식','혜성','성운','오로라','장마']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidEclipse','trashComet','deletedAurora','삭제일식','삭제혜성','취소성운']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'일식 답사 현장',notes:'폭우 안내와 일식 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('일식 답사 현장')&&js.includes('폭우 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1112 저장·병합 축 ${n}개 통과`);
