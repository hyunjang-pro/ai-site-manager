// 전수 118차 저장·병합 축 회귀 (꽃·식물 종류 어휘군: 카네이션·동백·벚꽃·매화·라넌큘러스·
// 진달래·목련·철쭉·무궁화·데이지·프리지아·달리아·작약·모란·연꽃·민들레·리시안셔스·
// 팬지·베고니아·포인세티아·금잔화·봉선화·채송화·델피니움·앵초·히비스커스·클레마티스·
// 글라디올러스·아네모네·생화, carnation·camellia·hydrangea·daisy·cosmos·dahlia·peony·
// lotus·jasmine·magnolia·azalea·forsythia·pansy·begonia·marigold·zinnia·
// petunia·freesia·anemone·ranunculus·delphinium·gladiolus·hibiscus·clematis·bouquet·
// vase·tulip·tulip; 삭제 은유 시든·시들어버린·시들어있는·시들어진·시들어져버린·wilted·faded.
// 부분 매칭 경계: 동백샵·목련샵·카네이션샵·생화끈·carnationshop·tulipbulb는 금액/메모를 깨지 않음):
// 비밀 키·메모 표지·금액/날짜/메모/id 칸·목록 별칭·현장 id·삭제 표시·래퍼·업체 칸·
// 기록 컨테이너·자리표시자·사진 주소 칸·저장본 래퍼 프로브와
// 정상 보존(이름 칸·서술 메모·수량 서술·업체 계좌 보존+백업 제외) 오탐 확인.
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

for(const k of ['loginCarnation','seedCarnation','authCarnation','magicCarnation','loginCamellia','seedCamellia','authHydrangea','loginDaisy','seedCosmos','magicCosmos','loginDahlia','authDahlia','credentialCarnation','sessionCamellia','loginJasmine','authMagnolia',
 '접속카네이션','로그인카네이션','공유카네이션','인증카네이션','시드카네이션','매직카네이션','접속동백','인증동백','공유동백','접속벚꽃','인증벚꽃','접속매화','공유매화','인증매화','접속진달래','매직카네이션','공유팬지','접속목련','인증무궁화']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginCarnationName','authCamelliaName','접속카네이션이름','인증동백이름','carnationName','카네이션이름','photoCarnationName','사진카네이션이름','loginDahliaName','공유달리아이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 카네이션 '+V,'인증 동백 '+V,'공유 벚꽃 '+V,'매직 매화 '+V,'접속 진달래 '+V,'login carnation '+V,'seed camellia '+V,'auth hydrangea '+V,'magic daisy '+V,'login cosmos '+V,'credential carnation '+V,'login lotus '+V,'접속 프리지아 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 카네이션 위치','매직 매화 안내','login carnation name','login camellia guide','인증 동백 안내','카네이션 비치 일정 잡음','입금 작약 안내','달리아 안내 문구','동백 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedCarnation','paidCarnation','depositCarnation','settlementCarnation','cashCarnation','grossCarnation','receivedCamellia','paidCamellia','grossCamellia','settlementCamellia','receivedHydrangea','paidHydrangea',
 '입금달리아','수금달리아','받은달리아','결제달리아','정산달리아','현금달리아','입금작약','수금작약','결제모란','정산모란','입금모란','거래리시안셔스']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedCarnation:100},{입금달리아:100},{입금작약:100},{daisy:100},{cosmos:100},{dahlia:100},{달리아:100},{작약:100},{모란:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 달리아','달리아 100만원','달리아: 100만원','100만원 작약','작약 100만원','모란 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidDaisy','depositDaisy','receivedDaisy','paymentDaisy','입금연꽃','수금연꽃','거래연꽃','결제연꽃',
 'paymentCosmos','depositCosmos','입금진달래','거래진달래']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['daisy',{daisy:OLD}],['연꽃',{연꽃:OLD}],['cosmos',{cosmos:OLD}],['진달래',{진달래:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentDahlia','depositDahlia','transferDahlia','receiptDahlia','입금데이지','결제데이지','거래데이지','수금데이지',
 'paymentDahliaNote','depositDahliaNote','입금달리아','거래달리아','paymentPeony','수금달리아']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentCamellia','depositCamellia','receiptCamellia','transactionCamellia','입금작약','거래민들레','전표작약','수금작약']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['camellia',{camellia:'p1'}],['작약',{작약:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsCarnation','cashCamellia','moneyHydrangea','fundsDaisy',
 '자금카네이션','돈동백','현금벚꽃','입금매화','수금달리아','거래작약']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['carnationItems','carnationRows','camelliaItems','카네이션항목','카네이션기록','달리아항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장작약','공사작약','작업작약','siteCamellia','projectCamellia','jobCamellia','caseCamellia']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{wiltedMoment:NEW},{시든시점:NEW},{시든일시:NEW},
 {isWilted:true},{wilted:true},{isWiltedout:true},
 {시든:true},{status:'시든'},{status:'시든완료'},{status:'wilted'},{status:'wiltedout'},
 {시든플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['wiltedSiteHandle','wiltedCaseCamellia',
 '시들어버린현장핸들','시들어있는현장핸들','시든현장별칭',
 'wiltedCamellia','시든현장작약','시들어버린현장작약','시들어있는현장작약']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidCarnation:['c9']},{cancelCarnation:['c9']},{trashCamellia:['c9']},{removalHydrangea:['c9']},{deletedDaisy:['c9']},
 {삭제카네이션:['c9']},{시들어버린카네이션:['c9']},{삭제동백:['c9']},{시들어버린동백:['c9']},{취소벚꽃:['c9']},{무효매화:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['carnation','camellia','hydrangea','daisy','cosmos','dahlia','peony','lotus','카네이션','동백','벚꽃','매화','모란','연꽃','데이지','진달래']){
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
 {거래처달리아:'새업체',대표달리아:'홍길동',연락달리아:'010-9999-8888',주소달리아:'안동시 새길 1'},
 {업체달리아:'새업체',대표달리아명:'홍길동',업체연락달리아:'010-9999-8888',업체사업장달리아:'안동시 새길 1'},
 {상호작약:'새업체',대표자작약:'홍길동',전화작약:'010-9999-8888',소재작약:'안동시 새길 1'},
 {supplierCarnation:'새업체',ownerCarnation:'홍길동',phoneCarnation:'010-9999-8888',addressCarnation:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierCamellia',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체카네이션',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사동백',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierHydrangea',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체벚꽃',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처매화',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={carnation:x};return x};
for(const [label,log] of [
 ['carnationMap',{carnation:{p1:base}}],['camelliaArr',{camellia:[base]}],['카네이션Map',{카네이션:{p1:base}}],['동백Arr',{동백:[base]}],
 ['rowCarnation',[{carnation:base,meta:{x:1}}]],['rowCamellia',[{camellia:base,meta:{x:1}}]],['row카네이션',[{카네이션:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleCarnationWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['carnationJson',JSON.stringify({carnation:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무동백','동백전','벚꽃없음','무동백상태','동백전입니다','무동백 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 달리아','달리아 0만원','무동백','동백전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageCamellia','photoCamellia','fileCamellia','attachmentCamellia','사진작약','이미지작약','첨부작약','사진카네이션','첨부카네이션']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['carnation','camellia','hydrangea','카네이션','동백','벚꽃','매화','달리아']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidCarnation','trashCamellia','deletedDaisy','삭제카네이션','삭제동백','취소벚꽃']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
for(const k of ['접속베고니아','인증철쭉']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const w of ['베고니아','철쭉']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapSan '+w, s.id==='c1'&&paidOf(s)===100);
}

// 2군 생화 종류(포인세티아·금잔화·봉선화·채송화·델피니움·앵초·히비스커스·클레마티스·글라디올러스·아네모네): 프로브 문맥 안에서만 사용
for(const k of ['접속포인세티아','인증금잔화','공유봉선화','매직채송화','접속델피니움','인증앵초','loginAzalea','seedAzalea']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey2 '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['접속포인세티아이름','포인세티아이름','사진금잔화이름','azaleaName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey2 '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 포인세티아 '+V,'인증 금잔화 '+V,'공유 봉선화 '+V]){
  const r=redactSecretsInText(t); chk('memoNum '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['포인세티아 답사 일정 잡음','입금 금잔화 안내','봉선화 안내 문구','모란 2명 인부 3명','포인세티아 위치 확인']){
  chk('memoNormalNum '+t, redactSecretsInText(t)===t);
}
for(const f of ['입금포인세티아','수금금잔화','결제봉선화','정산채송화','receivedAzalea','paidAzalea']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSanNum '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMergeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{포인세티아:100},{금잔화:100},{azalea:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObjNum '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMergeNum '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 포인세티아','포인세티아 100만원','100만원 금잔화','금잔화: 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStrNum '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['입금델피니움','결제앵초']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinctNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const f of ['입금히비스커스','거래클레마티스']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['입금글라디올러스','거래아네모네']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdNum '+f, paidOf(M(cur,inc))===100);
}
for(const f of ['자금포인세티아','돈금잔화']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMergeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSanNum '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['포인세티아항목','금잔화기록']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMergeNum '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSanNum '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장포인세티아','현장금잔화']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseIdNum '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSanNum '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const w of ['포인세티아','금잔화','봉선화']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapSanNum '+w, s.id==='c1'&&paidOf(s)===100);
}
{
  const r=parseBackupText(JSON.stringify({채송화:[caseObj]}));
  chk('backupWrapArrNum 채송화', !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const s2=supplierFromBackup({업체포인세티아:{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}},{name:'옛업체',account:'KEEP'});
  chk('supplierWrapNum 업체포인세티아 -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.account==='KEEP'));
}
for(const [label,log] of [['포인세티아Map',{포인세티아:{p1:base}}],['금잔화Arr',{금잔화:[base]}]]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSanNum '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMergeNum '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무포인세티아','포인세티아전']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFillNum '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.notes==='중요메모');
}
for(const f of ['사진포인세티아','첨부금잔화']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddrNum '+f, (M(cur,inc).photos||[]).length===2);
}
for(const raw of [{삭제포인세티아:['c9']},{시들어버린금잔화:['c9']},{취소봉선화:['c9']}]){
  chk('delWrapNum '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMergeNum '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}

// 영문 2군 생화 종류 + 시든/시들어진 삭제 은유
for(const k of ['loginPansy','seedBegonia','authMarigold','magicZinnia','loginPetunia','seedFreesia','authAnemone','loginRanunculus','seedDelphinium','magicGladiolus','loginForsythia']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyEn '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginPansyName','pansyName','begoniaName','dahliaName','cosmosName','peonyName','사진카네이션이름','모란이름']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKeyEn '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['login pansy '+V,'auth begonia '+V,'접속 모란 '+V,'인증 달리아 '+V]){
  const r=redactSecretsInText(t); chk('memoEn '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['카네이션 선생님 답사 일정 잡음','모란 인건비 안내 문구','달리아 근무 일정 잡음','pansy visit schedule note','입금 모란 안내']){
  chk('memoNormalEn '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedPansy','paidBegonia','depositMarigold','settlementZinnia','receivedPetunia','paidFreesia','receivedAnemone','paidRanunculus','receivedDelphinium','paidGladiolus','receivedForsythia']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSanEn '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMergeEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{pansy:100},{begonia:100},{marigold:100},{zinnia:100},{forsythia:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObjEn '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMergeEn '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentPansy','depositBegonia','입금철쭉','거래무궁화']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupeEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinctEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const f of ['paymentPansyNote','depositForsythia','입금민들레','거래리시안셔스']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupeEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentPansy','입금팬지','거래베고니아']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdEn '+f, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsPansy','cashBegonia','자금철쭉','돈무궁화']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSanEn '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['pansyItems','begoniaRows','철쭉항목','무궁화기록']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasEn '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSanEn '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['sitePansy','projectBegonia','현장철쭉','공사무궁화']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseIdEn '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSanEn '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{fadedMoment:NEW},{시들어진시점:NEW},{시들어져버린일시:NEW},{isFaded:true},{faded:true},{시들어진:true},{status:'시들어진'},{status:'시들어져버린완료'},{status:'faded'},{시들어진플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagRet '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagRetSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['fadedSiteHandle','시들어진현장핸들','fadedPansy','시들어진현장철쭉']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseRet '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseRetProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidPansy:['c9']},{trashBegonia:['c9']},{삭제철쭉:['c9']},{시들어진무궁화:['c9']}]){
  chk('delWrapEn '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMergeEn '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
for(const w of ['pansy','begonia','marigold','zinnia','forsythia','철쭉','무궁화','민들레']){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const r=parseBackupText(JSON.stringify({cases:[{[w]:inner}]}));
  chk('caseWrapEn '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const s3=sanitizeStoredCase({[w]:inner});
  chk('caseWrapSanEn '+w, s3.id==='c1'&&paidOf(s3)===100);
  const r2=parseBackupText(JSON.stringify({[w]:[inner]}));
  chk('backupWrapEn '+w, !!(r2&&r2.rawCases.length===1&&paidOf(sanitizeStoredCase(r2.rawCases[0]))===100));
}
for(const [w,pub] of [['supplierPansy',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],['업체철쭉',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}]]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrapEn '+w, !!(s2&&s2.name==='새업체'&&s2.account==='KEEP'));
}
for(const [label,log] of [['pansyMap',{pansy:{p1:base}}],['철쭉Arr',{철쭉:[base]}]]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerEn '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMergeEn '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const f of ['imagePansy','사진철쭉','첨부무궁화']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddrEn '+f, (M(cur,inc).photos||[]).length===2);
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'카네이션 답사 현장',notes:'달리아 안내와 카네이션 위치 확인, 모란 2명 인부 3명'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('카네이션 답사 현장')&&js.includes('달리아 안내')&&js.includes('모란 2명 인부 3명'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}

// 부분 매칭 경계: 동백샵·목련샵·carnationshop가 금액 문자열/메모/이름 칸을 깨지 않음
for(const amt of ['동백샵 100만원','100만원 동백샵','목련샵 100만원','100만원 목련샵','목련샵: 100만원','carnationshop 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtBoundary '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const t of ['동백샵 답사 일정 잡음','목련샵 안내 문구','carnationshop shop guide','입금 동백샵 안내']){
  chk('memoBoundary '+t, redactSecretsInText(t)===t);
}
for(const k of ['동백샵이름','목련샵이름','carnationshopName','loginCarnationshopName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalBoundary '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}

// 생화·라넌큘러스·clematis·bouquet·vase + 비밀 경계(동백샵·목련샵·carnationshop는 비밀 표지 아님)
for(const k of ['접속생화','인증라넌큘러스','loginClematis','seedBouquet','authVase']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretClematis '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['접속동백샵','접속목련샵','loginCarnationshop','생화이름','bouquetName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalClematisBoundary '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 생화 '+V,'login bouquet '+V,'seed clematis '+V]){
  const r=redactSecretsInText(t); chk('memoClematis '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const f of ['입금생화','receivedBouquet','paidClematis','입금라넌큘러스']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtClematis '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtClematisMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const w of ['생화','bouquet','clematis','vase']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapClematis '+w, s.id==='c1'&&paidOf(s)===100);
  const r=parseBackupText(JSON.stringify({[w]:[caseObj]}));
  chk('backupWrapClematis '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
}
for(const raw of [{삭제생화:['c9']},{시들어버린생화:['c9']},{voidBouquet:['c9']}]){
  chk('delWrapClematis '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
}

// 맨몸 tulip·tulip·생화 + 부분 매칭 경계(카네이션샵·생화끈·carnationshop·tulipbulb)
for(const k of ['loginTulip','seedTulip','authTulip','loginTulip','접속생화','인증생화']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretTulip '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginTulipName','tulipName','생화이름','접속카네이션샵','접속생화끈','loginCarnationshop','tulipbulbName','loginTulipbulbName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalTulipBoundary '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['login tulip '+V,'접속 생화 '+V,'login tulip '+V]){
  const r=redactSecretsInText(t); chk('memoTulip '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['카네이션샵 안내 문구','생화끈 답사 일정 잡음','carnationshop guide','tulipbulb guide','입금 생화끈 안내']){
  chk('memoTulipBoundary '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedTulip','paidTulip','입금생화','수금생화']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtTulip '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtTulipMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{tulip:100},{생화:100},{tulip:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtTulipObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 생화','생화 100만원','카네이션샵 100만원','100만원 카네이션샵','생화끈 100만원','100만원 생화끈','carnationshop 100만원','tulipbulb 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtTulipStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const w of ['tulip','tulip','생화']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapTulip '+w, s.id==='c1'&&paidOf(s)===100);
  const r=parseBackupText(JSON.stringify({[w]:[caseObj]}));
  chk('backupWrapTulip '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
}
for(const raw of [{삭제생화:['c9']},{시들어버린생화:['c9']},{voidTulip:['c9']} ]){
  chk('delWrapTulip '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
}

// 생화장 경계: 생화(?!장) — 가구 어휘는 금액/메모/이름 칸을 깨지 않음
for(const amt of ['생화장 100만원','100만원 생화장','생화장: 100만원','tulipgarden 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtTulipgarden '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const t of ['생화장 답사 일정 잡음','입금 생화장 안내','tulipgarden guide']){
  chk('memoTulipgarden '+t, redactSecretsInText(t)===t);
}
for(const k of ['생화장이름','tulipgardenName','접속생화끈','loginTulipbulbName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalTulipgarden '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1702 저장·병합 축 ${n}개 통과`);
