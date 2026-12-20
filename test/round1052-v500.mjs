// 전수 53차 저장·병합 축 회귀: 비밀 키 새 접미사(loginReliquary·seedHutch·
// magicSanctum·authAlcove·접속움막·인증토굴·공유신전·접속봉안당),
// 메모 표지(접속 움막·매직 신전·인증 사당·login reliquary·magic grotto),
// 금액 칸·객체·문자열(receivedConsideration·grossConsideration·입금대가·
// 입금보상금·{consideration:100}·100만원 대가·대가 100만원·보상액 100만원),
// 날짜·메모·id 칸(paymentCalendarMark·paymentAlmanac·입금달력표시·입금역서·
// paymentAfterword·입금후기·입금에필로그·paymentEpithet·입금별호·
// paymentSobriquet·입금통칭), 목록 별칭(cashAlmanac·moneyYearbook·
// 입금편년·자금연감·auxiliaryRecords·보조항목), 현장 id 칸(현장별호·
// siteEpithet·현장통칭), 삭제 표시(말살시점·절멸일시·isObliterated·
// status 말살됨), 삭제 현장 칸(말살현장핸들·obliterationEpithet·삭제현장별호),
// 삭제 래퍼(voidReliquary·deletedSanctum·말살움막), 래퍼(reliquary·hutch·
// 움막·토굴), 업체 칸·래퍼(거래처현판·상호현판·supplierPlacard·
// supplierReliquary·업체움막), 기록 컨테이너({reliquary:{p1:입금}}·
// 일곱 겹 JSON·BOM 다섯 겹 JSON), 빈값 경계(미입력·입력없음·작성전입니다·
// 입력전입니다·공란), 사진 주소 칸(imageCoordinates·imageDesignator·
// 사진좌표값·사진별호), 저장본 래퍼(voidReliquary·삭제움막),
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

// secret keys new containers EN/KO
for(const k of ['loginReliquary','seedReliquary','authReliquary','magicReliquary','loginHutch','seedHutch','loginAlcove','authAlcove','loginNiche','seedNiche','loginGrotto','magicGrotto','loginSanctum','seedSanctum','loginRepository','authRepository','loginLair','seedLair','loginCache','authCache','magicCache','credentialReliquary','sessionHutch',
 '접속움막','로그인움막','공유움막','인증움막','시드움막','매직움막','접속토굴','인증토굴','공유토굴','접속동굴','인증동굴','접속신전','공유신전','인증신전','접속제단','매직제단','접속사당','인증사당','접속봉안당','공유봉안당','접속납골당','인증납골당']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginReliquaryName','authHutchName','접속움막이름','인증토굴이름','reliquaryName','움막이름','photoReliquaryName','사진움막이름','loginSanctumName','공유신전이름']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 움막 '+V,'인증 토굴 '+V,'공유 동굴 '+V,'매직 신전 '+V,'접속 제단 '+V,'인증 사당 '+V,'login reliquary '+V,'seed hutch '+V,'auth alcove '+V,'magic grotto '+V,'login sanctum '+V,'credential repository '+V,'login cache '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 움막 위치','매직 신전 안내','login reliquary name','login sanctum guide','인증 토굴 안내','움막 풀어봄 주의','입금 별호 안내']){
  chk('memoNormal '+t, redactSecretsInText(t)===t, redactSecretsInText(t));
}
// amount consideration family
for(const f of ['receivedConsideration','paidConsideration','depositConsideration','remittedConsideration','settlementConsideration','collectionConsideration','cashConsideration','moneyConsideration','grossConsideration','netConsideration',
 '입금대가','수금대가','받은대가','결제대가','정산대가','송금대가','현금대가','거래대가','입금보상액','수금보상액','결제보상액','정산보상액','입금보상금','수금보상금']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))));
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedConsideration:100},{입금대가:100},{입금보상액:100},{consideration:100},{compensation:100},{대가:100},{보상액:100},{보상금:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))));
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 대가','대가 100만원','대가: 100만원','100만원 보상액','보상액 100만원','100만원 보상금','보상금 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))));
}
// date calendarMark/almanac
for(const f of ['paidCalendarMark','depositCalendarMark','receivedCalendarMark','paymentCalendarMark','입금달력표시','수금달력표시','거래달력표시','결제달력표시',
 'paymentAlmanacDate','depositAlmanacDate','입금역서일','거래역서일','paymentAlmanac','입금역서']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))));
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['calendarMark',{calendarMark:OLD}],['달력표시',{달력표시:OLD}],['almanacDate',{almanacDate:OLD}],['역서일',{역서일:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD, JSON.stringify(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog));
}
// memo epithet? memo new: afterword / 후기? check: paymentAfterword, 입금후기, paymentEpilogue, 입금에필로그, paymentColophon, 입금판권주석?
for(const f of ['paymentAfterword','depositAfterword','transferAfterword','receiptAfterword','입금후기','결제후기','거래후기','수금후기',
 'paymentEpilogue','depositEpilogue','입금에필로그','거래에필로그','paymentColophon','depositColophon','입금판권메모','거래판권메모']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))));
}
// record id epithet/별호
for(const f of ['paymentEpithet','depositEpithet','receiptEpithet','transactionEpithet','입금별호','거래별호','전표별호',
 'paymentSobriquet','depositSobriquet','입금별명칭','거래별명칭','paymentByname','depositByname','입금통칭','거래통칭']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100, String(paidOf(M(cur,inc))));
}
for(const [label,idv] of [['epithet',{epithet:'p1'}],['별호',{별호:'p1'}],['sobriquet',{sobriquet:'p1'}],['byname',{byname:'p1'}],['통칭',{통칭:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100, String(paidOf(M(cur,inc))));
}
// list aliases almanac/편년
for(const f of ['cashAlmanac','moneyAlmanac','fundsAlmanac','cashAnnals','moneyAnnals','fundsAnnals','cashYearbook','moneyYearbook',
 '자금편년','돈편년','현금편년','입금편년','수금편년','거래편년','자금연감','현금연감','입금연감','수금연감']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))));
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100, String(paidOf(sanitizeStoredCase(inc))));
}
for(const f of ['auxiliaryRecords','auxiliaryRows','additionalAuxiliary','부가보조행','별도보조행','보조항목','부속항목','auxiliaryItems','supplementItems']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1, JSON.stringify(M({id:'c1',title:'A',extraLines:[]},inc).extraLines));
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
// case id epithet
for(const f of ['현장별호','공사별호','작업별호','siteEpithet','projectEpithet','jobEpithet','caseEpithet',
 '현장통칭','공사통칭','siteByname','projectByname','caseByname','현장별명칭','siteSobriquet','projectSobriquet']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100, 'len='+out.length);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1', sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id);
}
// deleted flag obliterated/말살
for(const flag of [{obliterationMoment:NEW},{annihilationMoment:NEW},{말살시점:NEW},{절멸시점:NEW},{말살일시:NEW},{절멸일시:NEW},
 {isObliterated:true},{obliterated:true},{isAnnihilated:true},{annihilated:true},
 {말살됨:true},{절멸됨:true},{status:'말살됨'},{status:'말살완료'},{status:'절멸됨'},{status:'obliterated'},{status:'annihilated'},
 {말살플래그:true},{절멸플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0, String(paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))));
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0, String(paidOf(sanitizeStoredCase(c))));
}
for(const f of ['obliteratedSiteHandle','annihilatedSiteHandle','obliteratedCaseEpithet',
 '말살현장핸들','절멸현장핸들','말살된현장핸들','말살현장별칭','절멸현장별칭',
 'obliterationEpithet','annihilationEpithet','삭제현장별호','지워진현장별호']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9', JSON.stringify(sanitizeDeletedCases(del)));
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidReliquary:['c9']},{cancelReliquary:['c9']},{trashHutch:['c9']},{removalAlcove:['c9']},{deletedSanctum:['c9']},
 {삭제움막:['c9']},{말살움막:['c9']},{삭제토굴:['c9']},{말살토굴:['c9']},{취소동굴:['c9']},{무효신전:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'), JSON.stringify(sanitizeDeletedCases(raw)));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['reliquary','hutch','alcove','niche','grotto','sanctum','repository','lair','cache','움막','토굴','동굴','신전','제단','사당','봉안당','납골당']){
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
// supplier plaque? check new: 명패 done, 간판 done -> 현판 / placard / tablet done? supplierPlacard, 업체현판
for(const pub of [
 {거래처현판:'새업체',대표현판:'홍길동',연락현판:'010-9999-8888',주소현판:'안동시 새길 1'},
 {업체현판:'새업체',대표현판명:'홍길동',업체연락현판:'010-9999-8888',업체사업장현판:'안동시 새길 1'},
 {상호현판:'새업체',대표자현판:'홍길동',전화현판:'010-9999-8888',소재현판:'안동시 새길 1'},
 {supplierPlacard:'새업체',ownerPlacard:'홍길동',phonePlacard:'010-9999-8888',addressPlacard:'안동시 새길 1'},
 {supplierBillboard:'새업체',ownerBillboard:'홍길동',phoneBillboard:'010-9999-8888',addressBillboard:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierReliquary',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체움막',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사토굴',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierHutch',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체신전',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처동굴',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [label,log] of [
 ['reliquaryMap',{reliquary:{p1:base}}],['hutchArr',{hutch:[base]}],['움막Map',{움막:{p1:base}}],['토굴Arr',{토굴:[base]}],
 ['rowReliquary',[{reliquary:base,meta:{x:1}}]],['rowHutch',[{hutch:base,meta:{x:1}}]],['row움막',[{움막:base,meta:{x:1}}]],
 ['septupleJson',JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify([base])))))))],
 ['bomQuintJson',JSON.stringify('\ufeff'+JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify([base])))))],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100, String(paidOf(sanitizeStoredCase(inc))));
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))));
}
for(const ph of ['미입력','입력없음','작성전입니다','입력전입니다','미작성','작성없음','공란','빈칸입니다','미입력입니다','입력 없음','작성 전']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph+' -> '+JSON.stringify({t:out.title,c:out.clientName,p:out.clientPhone,l:out.location,n:out.notes}),
    out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 대가','대가 0만원','미입력','입력없음']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100, String(paidOf(M(cur,inc))));
}
for(const f of ['imageCoordinates','photoCoordinates','fileCoordinates','attachmentCoordinates','imageDesignator','photoDesignator','사진좌표값','이미지좌표값','첨부좌표값','사진지정자','이미지지정자','사진별호','imageEpithet','photoEpithet']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2, JSON.stringify(out.photos));
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['reliquary','hutch','alcove','움막','토굴','동굴','신전','사당','봉안당','납골당']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100, JSON.stringify(s.cases.map(c=>c.id)));
  }
  for(const w of ['voidReliquary','trashHutch','deletedSanctum','삭제움막','삭제토굴','취소동굴']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'), JSON.stringify(loadState().deletedCases));
  }
}
console.log(`round1052 저장·병합 축 ${n}개 통과`);
