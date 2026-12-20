// 전수 51차 저장·병합 축 회귀: 비밀 키 새 접미사(loginJar·seedVessel·
// magicVial·authCanister·접속항아리·인증유리병·공유캔·접속저장통),
// 메모 표지(접속 항아리·매직 약병·공유 캔·login jar·magic vial),
// 금액 칸·객체·문자열(receivedReadout·grossReadout·입금계측·입금판독·
// {readout:100}·100만원 입금 완료·입금액 100만원·100만원짜리·받은 돈 100만원),
// 날짜·메모·id 칸(paymentMomentText·paymentOccasion·입금시점텍스트·
// 입금기회·paymentSideNote·입금곁메모·입금여백글·paymentMoniker·입금별칭·
// paymentDesignator·입금지정자), 목록 별칭(cashChronicle·moneyTimeline·
// 입금연표·자금타임라인·부가기록), 현장 id 칸(현장별칭·siteMoniker·
// 현장지정자), 삭제 표시(삭제시점·취소시점), 삭제 현장 칸(삭제현장핸들·
// 삭제현장별칭), 삭제 래퍼(voidJar·deletedJar·삭제항아리), 래퍼
// (jar·vessel·항아리·단지), 업체 칸·래퍼(거래처현판·상호표찰·
// supplierPlaque·supplierJar·업체항아리), 기록 컨테이너({jar:{p1:입금}}·
// 다섯 겹 JSON·BOM 삼중 JSON), 빈값 경계(미작성·작성전·입력전·공란·
// 특이사항없음·추후작성), 사진 주소 칸(imageEndpoint·imageOrigin·
// 사진엔드포인트·사진원본주소·imageHost), 저장본 래퍼(voidJar·삭제항아리),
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

for(const k of [
 'loginJar','seedJar','authJar','credentialJar','sessionJar','magicJar','loginUrn','seedUrn','authUrn','loginVessel','seedVessel','magicVessel',
 'loginCanister','seedCanister','authCanister','loginFlask','seedFlask','loginBottle','authBottle','loginVial','seedVial','magicVial',
 'loginTank','seedTank','loginDrum','authDrum','loginKeg','loginPail','seedPail','loginTub','loginVat','seedVat',
 'loginAmpoule','loginCylinder','loginReservoir','loginDecanter','loginCarafe','loginPitcher','loginJug','seedJug','loginFlacon',
 '접속항아리','로그인항아리','공유항아리','복구항아리','인증항아리','시드항아리','매직항아리',
 '접속단지','로그인단지','공유단지','인증단지','시드단지',
 '접속유리병','로그인유리병','공유유리병','인증유리병','접속약병','로그인약병','인증약병','시드약병',
 '접속물병','공유물병','인증물병','접속캔','로그인캔','공유캔','인증캔','시드캔',
 '접속드럼','로그인드럼','인증드럼','접속탱크','공유탱크','인증탱크','접속수조','로그인수조','인증수조',
 '접속저장통','로그인저장통','인증저장통','접속보관통','공유보관통','접속보관함','인증보관함',
]){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginJarName','authVialName','seedCanisterName','magicFlaskName','접속항아리이름','접속단지이름','인증유리병이름','시드약병이름','공유캔이름','loginTankName','credentialDrumName','jarName','항아리이름','photoJarName','사진항아리이름']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of [
 '접속 항아리 '+V,'로그인 단지 '+V,'인증 유리병 '+V,'매직 약병 '+V,'공유 캔 '+V,'접속 드럼 '+V,'인증 탱크 '+V,'복구 수조 '+V,'접속 저장통 '+V,
 'login jar '+V,'seed urn '+V,'auth vessel '+V,'credential canister '+V,'session flask '+V,'magic vial '+V,'login tank '+V,'auth drum '+V,'login keg '+V,'seed pail '+V,'attestation jar '+V,
]){
  const r=redactSecretsInText(t);
  chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 항아리 위치','매직 약병 안내','공유 캔 이름','login jar name','login vessel guide','인증 탱크 안내','접속 단지 색상','seed canister title','항아리 깨짐 주의','입금 각주 안내']){
  chk('memoNormal '+t+' -> '+redactSecretsInText(t), redactSecretsInText(t)===t);
}
for(const f of ['receivedReadout','paidReadout','depositReadout','remittedReadout','settlementReadout','collectionReadout','cashReadout','moneyReadout',
 'receivedGauge','paidGauge','depositGauge','receivedMeter','paidMeter','depositMeter',
 'receivedReading','paidReading','depositReading','grossReadout','netReadout',
 '입금계측','수금계측','받은계측','결제계측','정산계측','송금계측','현금계측','금액계측',
 '입금판독','수금판독','결제판독','정산판독','입금미터','수금미터','입금게이지','수금게이지']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedReadout:100},{입금계측:100},{입금판독:100},{readout:100},{gauge:100},{meter:100},{reading:100},{계측:100},{판독:100},{미터:100},{게이지:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 입금 완료','입금액 100만원','₩100만','100만 원','100만원짜리','100만원 송금','송금 100만원','100만원 수령','수령액: 100만원','100만원 받음','받은 돈 100만원','100만원(현금 수령)']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidMoment','depositMoment','receivedMoment','paymentMoment','입금시점','수금시점','거래시점','결제시점',
 'paymentInstant','depositInstant','receivedInstant','입금순간','거래순간','결제순간',
 'paidMomentText','depositMomentText','paymentMomentText','입금시점텍스트','거래시점텍스트',
 'paymentOccasion','depositOccasion','입금기회','거래기회']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['moment',{moment:OLD}],['시점',{시점:OLD}],['instant',{instant:OLD}],['순간',{순간:OLD}],['momentText',{momentText:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentFootnote','depositFootnote','transferFootnote','receiptFootnote','입금각주','결제각주','거래각주','수금각주',
 'paymentPostscript','depositPostscript','입금추신','결제추신','거래추신','메모추신',
 'paymentSideNote','depositSideNote','입금곁메모','거래곁메모','결제곁메모',
 '입금여백글','결제여백글','거래여백글','paymentMarginalNote','depositMarginalNote']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentHandle','depositHandle','receiptHandle','transactionHandle','입금핸들','거래핸들','전표핸들',
 'paymentMoniker','depositMoniker','receiptMoniker','입금별칭','거래별칭','전표별칭','입금별칭값','거래별칭값',
 'paymentDesignator','depositDesignator','입금지정자','거래지정자',
 'paymentCallSign','depositCallSign','입금호출부호','거래호출부호']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['handle',{handle:'p1'}],['moniker',{moniker:'p1'}],['별칭',{별칭:'p1'}],['핸들',{핸들:'p1'}],['designator',{designator:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['cashChronicle','moneyChronicle','fundsChronicle','cashTimeline','moneyTimeline','fundsTimeline','cashAnnals','moneyAnnals',
 '자금연표','돈연표','현금연표','입금연표','수금연표','거래연표','자금타임라인','현금타임라인','입금타임라인','수금타임라인','돈타임라인']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['addonRecords','extraWorkRecords','additionalRecords','부가기록','별도기록','추가기록','부대기록','추가작업기록','별도작업기록','addonEntries','extraWorkEntries']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장핸들','공사핸들','작업핸들','siteHandle','projectHandle','jobHandle','caseHandle',
 '현장별칭','공사별칭','siteMoniker','projectMoniker','caseMoniker',
 '현장지정자','공사지정자','siteDesignator','projectDesignator','caseDesignator']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{deletionMoment:NEW},{removalMoment:NEW},{deletedMoment:NEW},{삭제시점:NEW},{지운시점:NEW},{취소시점:NEW},{무효시점:NEW},
 {isErased:true},{erased:true},{isWiped:true},{wiped:true},{isAnnulled:true},{annulled:true},{isRevoked:true},{revoked:true},
 {삭제됨:true},{지워짐:true},{status:'지워짐'},{status:'삭제완료'},{status:'erased'},{status:'annulled'},{status:'revoked'}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['voidedSiteHandle','cancelledSiteHandle','invalidSiteHandle','voidedCaseHandle','trashCaseHandle',
 '삭제현장핸들','지워진현장핸들','삭제된현장핸들','취소현장핸들','무효현장핸들',
 'deletionHandle','trashHandle','removedHandle','삭제현장별칭','지워진현장별칭']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidJar:['c9']},{cancelJar:['c9']},{trashJar:['c9']},{removalJar:['c9']},{deletedJar:['c9']},
 {삭제항아리:['c9']},{지워진항아리:['c9']},{삭제단지:['c9']},{지워진단지:['c9']},{취소캔:['c9']},{무효캔:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['jar','urn','vessel','canister','flask','bottle','vial','tank','drum','keg','pail','tub','vat','항아리','단지','유리병','약병','캔','드럼','탱크','수조']){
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
 {거래처현판:'새업체',거래처성함:'홍길동',거래처연락번호:'010-9999-8888',거래처사업장:'안동시 새길 1'},
 {업체현판:'새업체',대표성함:'홍길동',업체연락번호:'010-9999-8888',업체사업장:'안동시 새길 1'},
 {상호표찰:'새업체',대표표찰:'홍길동',연락표찰:'010-9999-8888',주소표찰:'안동시 새길 1'},
 {supplierPlaque:'새업체',ownerPlaque:'홍길동',phonePlaque:'010-9999-8888',addressPlaque:'안동시 새길 1'},
 {supplierLabel:'새업체',ownerLabel:'홍길동',phoneLabel:'010-9999-8888',addressLabel:'안동시 새길 1'},
 {업체현판명:'새업체',대표현판명:'홍길동',전화현판명:'010-9999-8888',소재현판명:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierJar',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체항아리',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사단지',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierVessel',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체캔',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처탱크',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [label,log] of [
 ['jarMap',{jar:{p1:base}}],['vesselArr',{vessel:[base]}],['항아리Map',{항아리:{p1:base}}],['단지Arr',{단지:[base]}],
 ['rowJar',[{jar:base,meta:{x:1}}]],['rowVessel',[{vessel:base,meta:{x:1}}]],['row항아리',[{항아리:base,meta:{x:1}}]],
 ['quintJson',JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify([base])))))],
 ['bomTripleJson',JSON.stringify('\ufeff'+JSON.stringify(JSON.stringify([base])))],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['미작성','작성전','입력전','미입력','공란','빈칸','해당없음','특이사항없음','미정입니다','추후작성','나중에작성','작성예정','입력예정']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph+' -> '+JSON.stringify({t:out.title,c:out.clientName,p:out.clientPhone,l:out.location,n:out.notes}),
    out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 입금 완료','₩0만','미작성','미입력']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageEndpoint','photoEndpoint','fileEndpoint','attachmentEndpoint','imageOrigin','photoOrigin','fileOrigin','사진엔드포인트','이미지엔드포인트','첨부엔드포인트','사진원본주소','이미지원본주소','imageHost','photoHost','사진호스트','이미지호스트']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['jar','vessel','canister','항아리','단지','유리병','캔','드럼','탱크','수조']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidJar','trashJar','deletedJar','삭제항아리','삭제단지','취소캔']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
console.log(`round1032 저장·병합 축 ${n}개 통과`);
