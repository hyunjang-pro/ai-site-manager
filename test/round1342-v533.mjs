// 전수 82차 저장·병합 축 회귀 (목욕·위생 은유 어휘군, 기존 src/ 전체 grep 0건 확인:
// 비누·린스·치약·드라이어·때수건·대야·바디워시·컨디셔너·토너·에센스·핸드크림·바디로션·입욕제·샤워볼·면봉·
// towel·soap·shampoo·rinse·toothpaste·lotion·loofah·cleanser·essence·moisturizer·sunscreen·mouthwash·floss·cottonswab·hairdryer;
// 수건·샴푸·샤워기·욕조·세면대·거울·빗·면도기·로션·칫솔·목욕·수건걸이·화장실·세수·양치·수세미·바가지·
// shower·bathtub·sink·mirror·comb·razor·toothbrush·bath·sponge·dryer·basin·faucet·conditioner·toner·bidet·sauna·onsen은
// 욕실 공사 품목 등 src 기존 사용이라 제외·대체):
// 비밀 키 새 접미사(loginTowel·seedSoap·magicShampoo·authRinse·
// 접속비누·인증린스·공유치약·매직드라이어),
// 메모 표지(접속 비누·매직 드라이어·인증 린스·login towel·magic shampoo),
// 금액 칸·객체·문자열(receivedLoofah·grossCleanser·입금바디워시·
// 입금컨디셔너·{rinse:100}·100만원 바디워시·바디워시 100만원·컨디셔너 100만원),
// 날짜·메모·id 칸(paymentMoisturizer·입금에센스·입금핸드크림·paymentMouthwash·입금바디로션·
// 입금입욕제·paymentCottonswab·입금샤워볼),
// 목록 별칭(fundsTowel·cashSoap·입금드라이어·자금비누·towelItems·비누항목·비누기록),
// 현장 id 칸(현장샤워볼·siteCottonswab),
// 삭제 표시(면봉시점·면봉일시·isHairdryer·status 면봉),
// 삭제 현장 칸(면봉된현장핸들·hairdryerCottonswab·면봉현장샤워볼),
// 삭제 래퍼(voidTowel·deletedRinse·삭제비누·면봉된린스),
// 래퍼(towel·soap·shampoo·rinse·toothpaste·lotion·비누·린스·치약·드라이어·때수건·대야),
// 업체 칸·래퍼(거래처바디워시·상호컨디셔너·supplierLoofah·supplierTowel·업체비누),
// 기록 컨테이너({towel:{p1:입금}}·여덟 겹 배열·여덟 겹 비누 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무비누·비누전·린스없음), 사진 주소 칸(imageCottonswab·사진샤워볼·사진비누),
// 저장본 래퍼(voidTowel·삭제비누),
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

for(const k of ['loginTowel','seedTowel','authTowel','magicTowel','loginSoap','seedSoap','authShampoo','loginRinse','seedLoofah','magicLoofah','loginCleanser','authCleanser','credentialTowel','sessionSoap',
 '접속비누','로그인비누','공유비누','인증비누','시드비누','매직비누','접속린스','인증린스','공유린스','접속치약','인증치약','접속드라이어','공유드라이어','인증드라이어','접속바디워시','매직바디워시','공유컨디셔너']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginTowelName','authSoapName','접속비누이름','인증린스이름','towelName','비누이름','photoTowelName','사진비누이름','loginCleanserName','공유컨디셔너이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 비누 '+V,'인증 린스 '+V,'공유 치약 '+V,'매직 드라이어 '+V,'접속 바디워시 '+V,'login towel '+V,'seed soap '+V,'auth shampoo '+V,'magic rinse '+V,'login loofah '+V,'credential towel '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 비누 위치','매직 드라이어 안내','login towel name','login soap guide','인증 린스 안내','비누 비치 일정 잡음','입금 샤워볼 안내','바디워시 안내 문구','린스 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedLoofah','paidLoofah','depositLoofah','settlementLoofah','cashLoofah','grossLoofah','receivedCleanser','paidCleanser','depositCleanser','settlementCleanser','receivedEssence','paidEssence',
 '입금바디워시','수금바디워시','받은바디워시','결제바디워시','정산바디워시','현금바디워시','입금컨디셔너','수금컨디셔너','결제토너','정산토너','입금토너','거래토너']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedLoofah:100},{입금바디워시:100},{입금컨디셔너:100},{rinse:100},{toothpaste:100},{lotion:100},{바디워시:100},{컨디셔너:100},{토너:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 바디워시','바디워시 100만원','바디워시: 100만원','100만원 컨디셔너','컨디셔너 100만원','토너 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidMoisturizer','depositMoisturizer','receivedMoisturizer','paymentMoisturizer','입금에센스','수금에센스','거래에센스','결제에센스',
 'paymentSunscreen','depositSunscreen','입금핸드크림','거래핸드크림']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['moisturizer',{moisturizer:OLD}],['에센스',{에센스:OLD}],['sunscreen',{sunscreen:OLD}],['핸드크림',{핸드크림:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentMouthwash','depositMouthwash','transferMouthwash','receiptMouthwash','입금바디로션','결제바디로션','거래바디로션','수금바디로션',
 'paymentMouthwashNote','depositMouthwashNote','입금입욕제','거래입욕제','paymentFloss','수금입욕제']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentCottonswab','depositCottonswab','receiptCottonswab','transactionCottonswab','입금샤워볼','거래샤워볼','전표샤워볼','수금샤워볼']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['shampoo',{shampoo:'p1'}],['샤워볼',{샤워볼:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsTowel','cashSoap','moneyShampoo','fundsRinse',
 '자금비누','돈린스','현금치약','입금드라이어','수금바디워시','거래컨디셔너']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['towelItems','towelRows','soapItems','비누항목','비누기록','바디워시항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장샤워볼','공사샤워볼','작업샤워볼','siteCottonswab','projectCottonswab','jobCottonswab','caseCottonswab']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{hairdryerMoment:NEW},{면봉시점:NEW},{면봉일시:NEW},
 {isHairdryer:true},{hairdryer:true},
 {면봉:true},{status:'면봉'},{status:'면봉완료'},{status:'hairdryer'},
 {면봉플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['hairdryerSiteHandle','hairdryerCaseCottonswab',
 '면봉된현장핸들','면봉되어진현장핸들','면봉된현장별칭',
 'hairdryerCottonswab','면봉현장샤워볼','면봉된현장샤워볼']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidTowel:['c9']},{cancelTowel:['c9']},{trashSoap:['c9']},{removalShampoo:['c9']},{deletedRinse:['c9']},
 {삭제비누:['c9']},{면봉된비누:['c9']},{삭제린스:['c9']},{면봉된린스:['c9']},{취소치약:['c9']},{무효드라이어:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['towel','soap','shampoo','rinse','toothpaste','lotion','비누','린스','치약','드라이어','때수건','대야']){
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
 {거래처바디워시:'새업체',대표바디워시:'홍길동',연락바디워시:'010-9999-8888',주소바디워시:'안동시 새길 1'},
 {업체바디워시:'새업체',대표바디워시명:'홍길동',업체연락바디워시:'010-9999-8888',업체사업장바디워시:'안동시 새길 1'},
 {상호컨디셔너:'새업체',대표자컨디셔너:'홍길동',전화컨디셔너:'010-9999-8888',소재컨디셔너:'안동시 새길 1'},
 {supplierLoofah:'새업체',ownerLoofah:'홍길동',phoneLoofah:'010-9999-8888',addressLoofah:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierTowel',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체비누',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사린스',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierSoap',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체치약',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처드라이어',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={towel:x};return x};
for(const [label,log] of [
 ['towelMap',{towel:{p1:base}}],['soapArr',{soap:[base]}],['비누Map',{비누:{p1:base}}],['린스Arr',{린스:[base]}],
 ['rowTowel',[{towel:base,meta:{x:1}}]],['rowSoap',[{soap:base,meta:{x:1}}]],['row비누',[{비누:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleTowelWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['towelJson',JSON.stringify({towel:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무비누','비누전','린스없음','무비누상태','비누전입니다','무비누 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 바디워시','바디워시 0만원','무비누','비누전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageCottonswab','photoCottonswab','fileCottonswab','attachmentCottonswab','사진샤워볼','이미지샤워볼','첨부샤워볼','사진비누','첨부비누']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['towel','soap','shampoo','비누','린스','치약','드라이어','바디워시']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidTowel','trashSoap','deletedRinse','삭제비누','삭제린스','취소치약']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'비누 답사 현장',notes:'바디워시 안내와 비누 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('비누 답사 현장')&&js.includes('바디워시 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1342 저장·병합 축 ${n}개 통과`);
