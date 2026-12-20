// 전수 52차 저장·병합 축 회귀: 비밀 키 새 접미사(loginStrongbox·seedCoffer·
// magicPod·authChamber·접속보따리·인증궤짝·공유보물함·접속수납함),
// 메모 표지(접속 보따리·매직 보관고·공유 금고함·login strongbox·magic pod),
// 금액 칸·객체·문자열(receivedPrincipal·grossPrincipal·입금원금·입금액면·
// {principal:100}·100만원 원금·원금 100만원·액면가 100만원·상당액 100만원),
// 날짜·메모·id 칸(paymentDateStamp·paymentChronology·입금날짜표시·입금연대·
// paymentEndnote·입금미주·입금곁주석·paymentCodename·입금암호명·
// paymentDesignation·입금지정명), 목록 별칭(cashChronology·moneyDaybook·
// 입금연대기·자금대장·보조기록·부속행), 현장 id 칸(현장암호명·siteCodename·
// 현장지정명), 삭제 표시(말소시점·소멸일시·isExtinguished·status 말소됨),
// 삭제 현장 칸(말소현장핸들·deletionCodename·삭제현장암호명), 삭제 래퍼
// (voidStrongbox·deletedChamber·말소보따리), 래퍼(strongbox·coffer·보따리·궤짝),
// 업체 칸·래퍼(거래처명패·상호명판·supplierNameplate·supplierStrongbox·업체보따리),
// 기록 컨테이너({strongbox:{p1:입금}}·여섯 겹 JSON·BOM 네 겹 JSON), 빈값 경계
// (미기록·기록없음·기재전·확정전·미확정입니다), 사진 주소 칸(imageLocator·
// imagePointer·사진로케이터·사진주소값), 저장본 래퍼(voidStrongbox·삭제보따리),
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
 'loginStrongbox','seedStrongbox','authStrongbox','credentialStrongbox','sessionStrongbox','magicStrongbox',
 'loginCoffer','seedCoffer','authCoffer','loginCartridge','seedCartridge','magicCartridge',
 'loginPod','seedPod','authPod','loginChamber','seedChamber','magicChamber',
 'loginCasket','seedCasket','loginStash','authStash','loginTrove','seedTrove',
 'loginDepot','seedDepot','loginSilo','authSilo','loginBunker','seedBunker',
 'loginCubby','loginNook','loginHoard','loginArsenal','loginMagazine','loginLoft',
 '접속보따리','로그인보따리','공유보따리','복구보따리','인증보따리','시드보따리','매직보따리',
 '접속포대','로그인포대','공유포대','인증포대','시드포대',
 '접속궤짝','로그인궤짝','공유궤짝','인증궤짝','시드궤짝',
 '접속보관고','로그인보관고','인증보관고','접속금고함','로그인금고함','인증금고함',
 '접속보물함','공유보물함','인증보물함','접속수납함','로그인수납함','인증수납함',
 '접속수납장','공유수납장','접속정리함','인증정리함','접속보물상자','로그인보물상자',
]){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginStrongboxName','authCofferName','seedCartridgeName','magicPodName','접속보따리이름','접속궤짝이름','인증수납함이름','시드포대이름','공유보물함이름','loginChamberName','credentialStashName','strongboxName','보따리이름','photoStrongboxName','사진보따리이름']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of [
 '접속 보따리 '+V,'로그인 포대 '+V,'인증 궤짝 '+V,'매직 보관고 '+V,'공유 금고함 '+V,'접속 보물함 '+V,'인증 수납함 '+V,'복구 정리함 '+V,'접속 보물상자 '+V,
 'login strongbox '+V,'seed coffer '+V,'auth cartridge '+V,'credential pod '+V,'session chamber '+V,'magic casket '+V,'login stash '+V,'auth trove '+V,'login depot '+V,'seed silo '+V,'attestation strongbox '+V,'login bunker '+V,
]){
  const r=redactSecretsInText(t);
  chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 보따리 위치','매직 보관고 안내','공유 금고함 이름','login strongbox name','login chamber guide','인증 수납함 안내','접속 궤짝 색상','seed coffer title','보따리 풀어봄 주의','입금 미주 안내']){
  chk('memoNormal '+t+' -> '+redactSecretsInText(t), redactSecretsInText(t)===t);
}
for(const f of ['receivedPrincipal','paidPrincipal','depositPrincipal','remittedPrincipal','settlementPrincipal','collectionPrincipal','cashPrincipal','moneyPrincipal',
 'receivedFaceValue','paidFaceValue','depositFaceValue','receivedDenomination','paidDenomination',
 'grossPrincipal','netPrincipal','grossFaceValue','netFaceValue',
 '입금원금','수금원금','받은원금','결제원금','정산원금','송금원금','현금원금','금액원금','거래원금',
 '입금액면','수금액면','결제액면','정산액면','입금액면가','수금액면가','입금명목액','수금명목액']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))));
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedPrincipal:100},{입금원금:100},{입금액면:100},{principal:100},{faceValue:100},{denomination:100},{원금:100},{액면:100},{액면가:100},{명목액:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))));
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 원금','원금 100만원','원금: 100만원','100만원 액면','액면가 100만원','액면 100만원','100만원 명목','명목액 100만원','100만원 상당액','상당액 100만원','100만원 기준액','기준액 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))));
}
for(const f of ['paidDateStamp','depositDateStamp','receivedDateStamp','paymentDateStamp','입금날짜표시','수금날짜표시','거래날짜표시','결제날짜표시',
 'paymentDayStamp','depositDayStamp','입금일표시','거래일표시',
 'paymentYearMonthDay','depositYearMonthDay','입금연월일','거래연월일','결제연월일',
 'paymentChronology','depositChronology','입금연대','거래연대']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))));
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['dateStamp',{dateStamp:OLD}],['날짜표시',{날짜표시:OLD}],['연월일',{연월일:OLD}],['dayStamp',{dayStamp:OLD}],['일표시',{일표시:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD, JSON.stringify(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog));
}
for(const f of ['paymentEndnote','depositEndnote','transferEndnote','receiptEndnote','입금미주','결제미주','거래미주','수금미주',
 'paymentSideComment','depositSideComment','입금곁주석','거래곁주석','결제곁주석',
 'paymentMarginalia','depositMarginalia','입금여백주석','결제여백주석','거래여백주석',
 '입금끝메모','결제끝메모','거래끝메모','paymentTailNote','depositTailNote']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))));
}
for(const f of ['paymentCodename','depositCodename','receiptCodename','transactionCodename','입금암호명','거래암호명','전표암호명',
 'paymentDesignation','depositDesignation','receiptDesignation','입금지정명','거래지정명','전표지정명',
 'paymentNickname','depositNickname','입금애칭','거래애칭',
 'paymentCallName','depositCallName','입금호칭','거래호칭']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100, String(paidOf(M(cur,inc))));
}
for(const [label,idv] of [['codename',{codename:'p1'}],['designation',{designation:'p1'}],['암호명',{암호명:'p1'}],['지정명',{지정명:'p1'}],['nickname',{nickname:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100, String(paidOf(M(cur,inc))));
}
for(const f of ['cashChronology','moneyChronology','fundsChronology','cashDaybook','moneyDaybook','fundsDaybook','cashRegisterBook','moneyRegisterBook',
 '자금연대기','돈연대기','현금연대기','입금연대기','수금연대기','거래연대기','자금대장','현금대장','입금대장','수금대장','돈대장']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))));
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100, String(paidOf(sanitizeStoredCase(inc))));
}
for(const f of ['supplementRecords','ancillaryRecords','additionalSupplement','부가보조기록','별도보조기록','보조기록','부속기록','보조행','부속행','supplementRows','ancillaryRows']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1, JSON.stringify(M({id:'c1',title:'A',extraLines:[]},inc).extraLines));
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장암호명','공사암호명','작업암호명','siteCodename','projectCodename','jobCodename','caseCodename',
 '현장지정명','공사지정명','siteDesignation','projectDesignation','caseDesignation',
 '현장애칭','공사애칭','siteNickname','projectNickname','caseNickname',
 '현장호칭','siteCallName','projectCallName']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100, 'len='+out.length);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1', sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id);
}
for(const flag of [{erasureMoment:NEW},{extinctionMoment:NEW},{struckOffMoment:NEW},{말소시점:NEW},{소멸시점:NEW},{말소일시:NEW},{소멸일시:NEW},
 {isExtinguished:true},{extinguished:true},{isStruckOff:true},{struckOff:true},{isExpunged:true},{expunged:true},
 {말소됨:true},{소멸됨:true},{status:'말소됨'},{status:'말소완료'},{status:'소멸됨'},{status:'extinguished'},{status:'expunged'},{status:'struckOff'},
 {말소플래그:true},{소멸플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0, String(paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))));
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0, String(paidOf(sanitizeStoredCase(c))));
}
for(const f of ['extinguishedSiteHandle','expungedSiteHandle','struckOffCaseHandle','extinguishedCaseCodename',
 '말소현장핸들','소멸현장핸들','말소된현장핸들','말소현장별칭','소멸현장별칭',
 'deletionCodename','trashCodename','removedCodename','삭제현장암호명','지워진현장암호명']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9', JSON.stringify(sanitizeDeletedCases(del)));
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidStrongbox:['c9']},{cancelStrongbox:['c9']},{trashCoffer:['c9']},{removalPod:['c9']},{deletedChamber:['c9']},
 {삭제보따리:['c9']},{말소보따리:['c9']},{삭제궤짝:['c9']},{말소궤짝:['c9']},{취소포대:['c9']},{무효수납함:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'), JSON.stringify(sanitizeDeletedCases(raw)));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['strongbox','coffer','cartridge','pod','chamber','casket','stash','trove','depot','silo','bunker','보따리','포대','궤짝','보관고','금고함','보물함','수납함','수납장','정리함']){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const r=parseBackupText(JSON.stringify({cases:[{[w]:inner}]}));
  chk('caseWrapBackup '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100), JSON.stringify(r?.rawCases));
  const s=sanitizeStoredCase({[w]:inner});
  chk('caseWrapSan '+w, s.id==='c1'&&paidOf(s)===100, s.id+'/'+paidOf(s));
  const r2=parseBackupText(JSON.stringify({[w]:[inner]}));
  chk('backupWrapArr '+w, !!(r2&&r2.rawCases.length===1&&paidOf(sanitizeStoredCase(r2.rawCases[0]))===100), JSON.stringify(r2?.rawCases));
  const r3=parseBackupText(JSON.stringify({cases:{[w]:[caseObj]}}));
  chk('backupCasesWrap '+w, !!(r3&&r3.rawCases.length===1&&r3.rawCases[0].id==='c1'), JSON.stringify(r3?.rawCases));
}
for(const pub of [
 {거래처명패:'새업체',대표명패:'홍길동',연락명패:'010-9999-8888',주소명패:'안동시 새길 1'},
 {업체명패:'새업체',대표성함:'홍길동',업체연락번호:'010-9999-8888',업체사업장:'안동시 새길 1'},
 {상호명판:'새업체',대표명판:'홍길동',연락명판:'010-9999-8888',주소명판:'안동시 새길 1'},
 {supplierNameplate:'새업체',ownerNameplate:'홍길동',phoneNameplate:'010-9999-8888',addressNameplate:'안동시 새길 1'},
 {supplierPlate:'새업체',ownerPlate:'홍길동',phonePlate:'010-9999-8888',addressPlate:'안동시 새길 1'},
 {업체명패명:'새업체',대표명패명:'홍길동',전화명패명:'010-9999-8888',소재명패명:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierStrongbox',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체보따리',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사궤짝',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierCoffer',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체수납함',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처보관고',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [label,log] of [
 ['strongboxMap',{strongbox:{p1:base}}],['cofferArr',{coffer:[base]}],['보따리Map',{보따리:{p1:base}}],['궤짝Arr',{궤짝:[base]}],
 ['rowStrongbox',[{strongbox:base,meta:{x:1}}]],['rowCoffer',[{coffer:base,meta:{x:1}}]],['row보따리',[{보따리:base,meta:{x:1}}]],
 ['sextupleJson',JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify([base]))))))],
 ['bomQuadJson',JSON.stringify('\ufeff'+JSON.stringify(JSON.stringify(JSON.stringify([base]))))],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100, String(paidOf(sanitizeStoredCase(inc))));
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))));
}
for(const ph of ['미기록','기록없음','기재전','기록전','확정전','결정전','비어있음','비어 있음','아직미정','미확정입니다','미기록입니다','기록 없음','기재 전']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph+' -> '+JSON.stringify({t:out.title,c:out.clientName,p:out.clientPhone,l:out.location,n:out.notes}),
    out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 원금','원금 0만원','미기록','기록없음']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100, String(paidOf(M(cur,inc))));
}
for(const f of ['imageLocator','photoLocator','fileLocator','attachmentLocator','imagePointer','photoPointer','filePointer','사진로케이터','이미지로케이터','첨부로케이터','사진포인터','이미지포인터','사진주소값','이미지주소값','imageAddressValue','photoAddressValue']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2, JSON.stringify(out.photos));
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['strongbox','coffer','pod','보따리','궤짝','포대','보관고','수납함','금고함','정리함']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100, JSON.stringify(s.cases.map(c=>c.id)));
  }
  for(const w of ['voidStrongbox','trashCoffer','deletedChamber','삭제보따리','삭제궤짝','취소포대']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'), JSON.stringify(loadState().deletedCases));
  }
}
console.log(`round1042 저장·병합 축 ${n}개 통과`);
