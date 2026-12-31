// 전수 127차 저장·병합 축 회귀 (버섯·균류 어휘군, src/test grep 0건 확인한 미사용만:
// 표고버섯·느타리버섯·팽이버섯·새송이버섯·양송이버섯·흰목이버섯·검은목이버섯·목이버섯·석이버섯·송이버섯·능이버섯·싸리버섯·노루궁뎅이버섯·꽃송이버섯·상황버섯·영지버섯·
// 차가버섯·동충하초·만가닥버섯·잎새버섯·아위버섯·미루나무버섯·잣버섯·벚꽃버섯·갈색버섯·황금팽이·백목이·흑목이·건표고·생표고·건목이·건석이, oystermushroom,kingoyster,buttonmushroom,woodear,rockear,matsutake,hedgehogmushroom,coralmushroom,lionsmane,cauliflowermushroom,sanghwang,shiitakemushroom,reishimushroom,chagamushroom,maitakemushroom,portobellomushroom·
// creminimushroom,morelmushroom,porcinimushroom,trufflemushroom,enokimushroom,cordyceps,shimeji,eringi,poplarmushroom,cherrymushroom,brownmushroom,snowfungus,mushroomcap,mycelium,reishi,chaga;
// 표고·느타리·팽이·새송이·양송이·목이·석이·송이·능이·상황·shiitake·enoki·maitake·portobello·cremini·morel·chanterelle·porcini·truffle는 기존 사용분이라 제외.
// 삭제 은유 채취해버린·갓떼어버린·포자날려버린·균사끊어버린·버섯따버린·뿌리뽑아버린·밑동잘라버린·
// foraged·plucked·foragedaway·pluckedaway·harvestedaway·gatheredaway.
// 부분 매칭 경계: 표고버섯통·느타리버섯통·표고버섯병·표고버섯봉지·oystermushroomjar·kingoysterjar·
// oystermushroombottle는 비밀 표지/금액/메모를 깨지 않음):
// 백업 비밀·메모 표지·금액/날짜/메모/id 칸·목록 별칭·현장 id·삭제 표시/래퍼·업체 칸·
// 기록 컨테이너·빈값 경계 프로브와 정상 보존 오탐 확인.
import { buildBackup, backupHasSecrets, redactSecretsInText, parseBackupText, sanitizeDeletedCases, mergeDeletedCases, supplierFromBackup } from '../src/lib/backup.js';
import { applyMerge } from '../src/lib/merge.js';
import { sanitizeStoredCase, loadState } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';
import assert from 'node:assert';
const M=(cur,inc,c={},o={})=>applyMerge([cur],[inc],c,o)[0];
const OLD='2026-12-01',NEW='2026-12-10';
const base={id:'p1',amount:100,date:OLD,memo:'계약금'};
const nb={amount:100,date:OLD,memo:'계약금'};
const V=['ZZ','VALUE','12345'].join('');
let n=0; const fails=[];
const chk=(label,cond,extra='')=>{ n+=1; if(!cond) fails.push(label+' '+extra); };
const KO=['표고버섯','느타리버섯','팽이버섯','새송이버섯','양송이버섯','흰목이버섯','검은목이버섯','목이버섯','석이버섯','송이버섯','능이버섯','싸리버섯','노루궁뎅이버섯','꽃송이버섯','상황버섯','영지버섯','차가버섯','동충하초','만가닥버섯','잎새버섯','아위버섯','미루나무버섯','잣버섯','벚꽃버섯','갈색버섯','황금팽이','백목이','흑목이','건표고','생표고','건목이','건석이'];
const EN=['oystermushroom','kingoyster','buttonmushroom','woodear','rockear','matsutake','hedgehogmushroom','coralmushroom','lionsmane','cauliflowermushroom','sanghwang','shiitakemushroom','reishimushroom','chagamushroom','maitakemushroom','portobellomushroom','creminimushroom','morelmushroom','porcinimushroom','trufflemushroom','enokimushroom','cordyceps','shimeji','eringi','poplarmushroom','cherrymushroom','brownmushroom','snowfungus','mushroomcap','mycelium','reishi','chaga'];
const Cap=w=>w[0].toUpperCase()+w.slice(1);

// 백업 비밀 키 (전 어휘) + 표지 변형
for(const w of KO){
  const k='접속'+w, bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const w of EN){
  const k='login'+Cap(w), bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['인증표고버섯','공유느타리버섯','매직팽이버섯','시드새송이버섯','인증양송이버섯','seedOystermushroom','authKingoyster','magicButtonmushroom','credentialWoodear','sessionRockear']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyVar '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
// 정상 키 보존 + 부분 매칭 경계 (통/병/장·jar/bottle 복합어는 비밀 아님)
for(const k of ['표고버섯이름','느타리버섯이름','접속표고버섯이름','사진팽이버섯이름','oystermushroomName','kingoysterName','loginOystermushroomName','계좌이름','accountName','secretaryName',
 '접속표고버섯통','접속느타리버섯통','접속표고버섯병','loginOystermushroomjar','loginKingoysterjar','표고버섯통이름','oystermushroomjarName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
// 메모 표지
for(const t of ['접속 표고버섯 '+V,'인증 느타리버섯 '+V,'공유 팽이버섯 '+V,'매직 새송이버섯 '+V,'login oystermushroom '+V,'seed kingoyster '+V,'auth buttonmushroom '+V,'magic woodear '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['표고버섯 답사 일정 잡음','입금 느타리버섯 안내','팽이버섯 안내 문구','표고버섯 2명 인부 3명','oystermushroom visit schedule note',
 '표고버섯통 답사 일정 잡음','느타리버섯통 안내 문구','입금 표고버섯병 안내','oystermushroomjar guide','kingoysterjar guide']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
// 금액 칸 (전 어휘 입금/received) + 변형·객체·문자열
for(const w of KO){
  const v={id:'p1',['입금'+w]:100,date:OLD,memo:'계약금'};
  chk('amtSan 입금'+w, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge 입금'+w, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const w of EN){
  const v={id:'p1',['received'+Cap(w)]:100,date:OLD,memo:'계약금'};
  chk('amtSan received'+Cap(w), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge received'+Cap(w), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['수금표고버섯','결제느타리버섯','정산팽이버섯','현금새송이버섯','거래양송이버섯','paidOystermushroom','depositKingoyster','settlementButtonmushroom','cashWoodear','grossRockear']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtVar '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{표고버섯:100},{느타리버섯:100},{oystermushroom:100},{kingoyster:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 표고버섯','표고버섯 100만원','표고버섯: 100만원','100만원 느타리버섯','느타리버섯 100만원',
 '표고버섯통 100만원','100만원 표고버섯통','느타리버섯통 100만원','표고버섯병 100만원','100만원 표고버섯봉지','oystermushroomjar 100만원','oystermushroombottle 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// 날짜 칸·중복 제거/구분 + 날짜 컨테이너
for(const f of ['입금표고버섯','결제느타리버섯','paymentOystermushroom','depositKingoyster','receivedButtonmushroom']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['oystermushroom',{oystermushroom:OLD}],['표고버섯',{표고버섯:OLD}],['kingoyster',{kingoyster:OLD}],['느타리버섯',{느타리버섯:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
// 메모 칸
for(const f of ['입금표고버섯','거래느타리버섯','paymentOystermushroom','paymentOystermushroomNote','depositKingoyster']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// 기록 id 칸 + id 컨테이너
for(const f of ['입금표고버섯','거래느타리버섯','전표팽이버섯','paymentOystermushroom','depositKingoyster','receiptButtonmushroom']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['oystermushroom',{oystermushroom:'p1'}],['표고버섯',{표고버섯:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
// 목록 별칭·추가 항목 별칭
for(const f of ['자금표고버섯','돈느타리버섯','현금팽이버섯','fundsOystermushroom','cashKingoyster','moneyButtonmushroom']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['표고버섯항목','느타리버섯기록','oystermushroomItems','oystermushroomRows','kingoysterItems']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
// 현장 id 칸
for(const f of ['현장표고버섯','공사느타리버섯','작업팽이버섯','siteOystermushroom','projectKingoyster','jobButtonmushroom','caseWoodear']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
// 삭제 표시 (도정·탈곡 은유)
for(const flag of [{foragedMoment:NEW},{채취해버린시점:NEW},{채취해버린일시:NEW},{isForaged:true},{foraged:true},{isForagedaway:true},
 {채취해버린:true},{갓떼어버린:true},{포자날려버린:true},{균사끊어버린:true},{버섯따버린:true},{뿌리뽑아버린:true},{밑동잘라버린:true},
 {status:'채취해버린'},{status:'채취해버린완료'},{status:'foraged'},{status:'foragedaway'},{status:'plucked'},{채취해버린플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['foragedSiteHandle','채취해버린현장핸들','뿌리뽑아버린현장핸들','foragedOystermushroom','채취해버린현장표고버섯','뿌리뽑아버린현장표고버섯','pluckedSiteHandle','균사끊어버린현장핸들']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidOystermushroom:['c9']},{trashKingoyster:['c9']},{deletedButtonmushroom:['c9']},{foragedOystermushroom:['c9']},
 {삭제표고버섯:['c9']},{채취해버린표고버섯:['c9']},{삭제느타리버섯:['c9']},{뿌리뽑아버린느타리버섯:['c9']},{취소팽이버섯:['c9']},{무효새송이버섯:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
// 현장/백업 래퍼 (전 어휘 sanitize + 백업 배열, 일부 전체 경로)
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of [...KO,...EN]){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const s=sanitizeStoredCase({[w]:inner});
  chk('caseWrapSan '+w, s.id==='c1'&&paidOf(s)===100);
  const r2=parseBackupText(JSON.stringify({[w]:[inner]}));
  chk('backupWrapArr '+w, !!(r2&&r2.rawCases.length===1&&paidOf(sanitizeStoredCase(r2.rawCases[0]))===100));
}
for(const w of ['표고버섯','느타리버섯','팽이버섯','oystermushroom','kingoyster','buttonmushroom']){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const r=parseBackupText(JSON.stringify({cases:[{[w]:inner}]}));
  chk('caseWrapBackup '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const r3=parseBackupText(JSON.stringify({cases:{[w]:[caseObj]}}));
  chk('backupCasesWrap '+w, !!(r3&&r3.rawCases.length===1&&r3.rawCases[0].id==='c1'));
}
// 업체 칸·래퍼
for(const pub of [
 {거래처표고버섯:'새업체',대표표고버섯:'홍길동',연락표고버섯:'010-9999-8888',주소표고버섯:'안동시 새길 1'},
 {업체표고버섯:'새업체',대표표고버섯명:'홍길동',업체연락표고버섯:'010-9999-8888',업체사업장표고버섯:'안동시 새길 1'},
 {상호느타리버섯:'새업체',대표자느타리버섯:'홍길동',전화느타리버섯:'010-9999-8888',소재느타리버섯:'안동시 새길 1'},
 {supplierOystermushroom:'새업체',ownerOystermushroom:'홍길동',phoneOystermushroom:'010-9999-8888',addressOystermushroom:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const w of ['supplierOystermushroom','supplierKingoyster','업체표고버섯','업체느타리버섯','업체팽이버섯','회사표고버섯','거래처표고버섯']){
  const s2=supplierFromBackup({[w]:{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
// 기록 컨테이너
const jarArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const jarWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={oystermushroom:x};return x};
for(const [label,log] of [
 ['oystermushroomMap',{oystermushroom:{p1:base}}],['kingoysterArr',{kingoyster:[base]}],['표고버섯Map',{표고버섯:{p1:base}}],['느타리버섯Arr',{느타리버섯:[base]}],
 ['rowOystermushroom',[{oystermushroom:base,meta:{x:1}}]],['row표고버섯',[{표고버섯:base,meta:{x:1}}]],
 ['octupleArray',jarArr(base,8)],
 ['octupleOystermushroomWrap',jarWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['oystermushroomJson',JSON.stringify({oystermushroom:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
// 빈값 경계 (자리표시자·0원)
for(const ph of ['무표고버섯','표고버섯전','무표고버섯상태','표고버섯전입니다','무느타리버섯','느타리버섯전']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 표고버섯','표고버섯 0만원','무표고버섯','표고버섯전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,{id:'c1',title:'A',paymentsLog:[base]}))===100);
}
// 사진 주소 칸
for(const f of ['imageOystermushroom','photoKingoyster','fileButtonmushroom','attachmentWoodear','사진표고버섯','이미지느타리버섯','첨부팽이버섯','사진새송이버섯']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddr '+f, (M(cur,inc).photos||[]).length===2);
}
// 저장본 래퍼
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['oystermushroom','kingoyster','표고버섯','느타리버섯','팽이버섯','새송이버섯']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidOystermushroom','trashKingoyster','deletedButtonmushroom','삭제표고버섯','삭제느타리버섯','취소팽이버섯']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// 오탐: 기존 계좌 보존, 서술 메모 백업 유지, 업체 계좌 백업 제외
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'표고버섯 답사 현장',notes:'느타리버섯 안내와 표고버섯 위치 확인, 팽이버섯 2명 인부 3명'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('표고버섯 답사 현장')&&js.includes('느타리버섯 안내')&&js.includes('팽이버섯 2명 인부 3명'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}

// 확장 프로브 (전 어휘 변형)
for(const w of KO){
  const k='공유'+w, bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyVar2 '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
  const v={id:'p1',['결제'+w]:100,date:OLD,memo:'계약금'};
  chk('amtVar2 결제'+w, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  const inc={id:'c1',title:'A',[w+'항목']:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAlias2 '+w+'항목', (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
}
for(const w of EN){
  const k='auth'+Cap(w), bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyVar2 '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
  const v={id:'p1',['deposit'+Cap(w)]:100,date:OLD,memo:'계약금'};
  chk('amtVar2 deposit'+Cap(w), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  const inc={id:'c1',title:'A',[w+'Rows']:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAlias2 '+w+'Rows', (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1792 저장·병합 축 ${n}개 통과`);
