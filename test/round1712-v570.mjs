// 전수 119차 저장·병합 축 회귀 (음료 종류 어휘군: 카푸치노·녹차·홍차·사이다·밀크셰이크·
// 스무디·레모네이드·콤부차·위스키·진토닉·모히토·프로세코·탄산수·생수·마키아토·플랫화이트·콜드브루·
// 디카페인·허브차·보리차·옥수수차·둥굴레차·유자차·생강차·대추차·식혜·미숫가루·
// 두유·요거트·에이드, espresso·americano·cappuccino·smoothie·milkshake·lemonade·kombucha·
// mojito·gintonic·prosecco·whisky·vodka·cocktail·highball·tequila·brandy·
// cognac·sake·baijiu·makgeolli·cheongju·whiskey·mocha·macchiato·coldbrew·
// decaf·yogurt; 삭제 은유 김빠진·김빠져버린·김빠져있는·비워버린·비워져버린·drained·emptied.
// 부분 매칭 경계: 녹차샵·레모네이드샵·카푸치노샵·에이드끈·espressoshop·yogurtcup는 금액/메모를 깨지 않음):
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

for(const k of ['loginEspresso','seedEspresso','authEspresso','magicEspresso','loginAmericano','seedAmericano','authCappuccino','loginSmoothie','seedMilkshake','magicMilkshake','loginLemonade','authLemonade','credentialEspresso','sessionAmericano','loginGintonic','authProsecco',
 '접속카푸치노','로그인카푸치노','공유카푸치노','인증카푸치노','시드카푸치노','매직카푸치노','접속녹차','인증녹차','공유녹차','접속홍차','인증홍차','접속사이다','공유사이다','인증사이다','접속스무디','매직카푸치노','공유디카페인','접속레모네이드','인증위스키']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginEspressoName','authAmericanoName','접속카푸치노이름','인증녹차이름','espressoName','카푸치노이름','photoEspressoName','사진카푸치노이름','loginLemonadeName','공유프로세코이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 카푸치노 '+V,'인증 녹차 '+V,'공유 홍차 '+V,'매직 사이다 '+V,'접속 스무디 '+V,'login espresso '+V,'seed americano '+V,'auth cappuccino '+V,'magic smoothie '+V,'login milkshake '+V,'credential espresso '+V,'login mojito '+V,'접속 모히토 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 카푸치노 위치','매직 사이다 안내','login espresso name','login americano guide','인증 녹차 안내','카푸치노 비치 일정 잡음','입금 탄산수 안내','프로세코 안내 문구','녹차 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedEspresso','paidEspresso','depositEspresso','settlementEspresso','cashEspresso','grossEspresso','receivedAmericano','paidAmericano','grossAmericano','settlementAmericano','receivedCappuccino','paidCappuccino',
 '입금프로세코','수금프로세코','받은프로세코','결제프로세코','정산프로세코','현금프로세코','입금탄산수','수금탄산수','결제생수','정산생수','입금생수','거래콜드브루']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedEspresso:100},{입금프로세코:100},{입금탄산수:100},{smoothie:100},{milkshake:100},{lemonade:100},{프로세코:100},{탄산수:100},{생수:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 프로세코','프로세코 100만원','프로세코: 100만원','100만원 탄산수','탄산수 100만원','생수 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidSmoothie','depositSmoothie','receivedSmoothie','paymentSmoothie','입금마키아토','수금마키아토','거래마키아토','결제마키아토',
 'paymentMilkshake','depositMilkshake','입금스무디','거래스무디']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['smoothie',{smoothie:OLD}],['마키아토',{마키아토:OLD}],['milkshake',{milkshake:OLD}],['스무디',{스무디:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentLemonade','depositLemonade','transferLemonade','receiptLemonade','입금진토닉','결제진토닉','거래진토닉','수금진토닉',
 'paymentLemonadeNote','depositLemonadeNote','입금프로세코','거래프로세코','paymentKombucha','수금프로세코']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentAmericano','depositAmericano','receiptAmericano','transactionAmericano','입금탄산수','거래플랫화이트','전표탄산수','수금탄산수']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['americano',{americano:'p1'}],['탄산수',{탄산수:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsEspresso','cashAmericano','moneyCappuccino','fundsSmoothie',
 '자금카푸치노','돈녹차','현금홍차','입금사이다','수금프로세코','거래탄산수']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['espressoItems','espressoRows','americanoItems','카푸치노항목','카푸치노기록','프로세코항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장탄산수','공사탄산수','작업탄산수','siteAmericano','projectAmericano','jobAmericano','caseAmericano']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{drainedMoment:NEW},{김빠진시점:NEW},{김빠진일시:NEW},
 {isDrained:true},{drained:true},{isDrainedout:true},
 {김빠진:true},{status:'김빠진'},{status:'김빠진완료'},{status:'drained'},{status:'drainedout'},
 {김빠진플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['drainedSiteHandle','drainedCaseAmericano',
 '김빠져버린현장핸들','김빠져있는현장핸들','김빠진현장별칭',
 'drainedAmericano','김빠진현장탄산수','김빠져버린현장탄산수','김빠져있는현장탄산수']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidEspresso:['c9']},{cancelEspresso:['c9']},{trashAmericano:['c9']},{removalCappuccino:['c9']},{deletedSmoothie:['c9']},
 {삭제카푸치노:['c9']},{김빠져버린카푸치노:['c9']},{삭제녹차:['c9']},{김빠져버린녹차:['c9']},{취소홍차:['c9']},{무효사이다:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['espresso','americano','cappuccino','smoothie','milkshake','lemonade','kombucha','mojito','카푸치노','녹차','홍차','사이다','생수','마키아토','진토닉','스무디']){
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
 {거래처프로세코:'새업체',대표프로세코:'홍길동',연락프로세코:'010-9999-8888',주소프로세코:'안동시 새길 1'},
 {업체프로세코:'새업체',대표프로세코명:'홍길동',업체연락프로세코:'010-9999-8888',업체사업장프로세코:'안동시 새길 1'},
 {상호탄산수:'새업체',대표자탄산수:'홍길동',전화탄산수:'010-9999-8888',소재탄산수:'안동시 새길 1'},
 {supplierEspresso:'새업체',ownerEspresso:'홍길동',phoneEspresso:'010-9999-8888',addressEspresso:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierAmericano',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체카푸치노',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사녹차',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierCappuccino',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체홍차',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처사이다',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={espresso:x};return x};
for(const [label,log] of [
 ['espressoMap',{espresso:{p1:base}}],['americanoArr',{americano:[base]}],['카푸치노Map',{카푸치노:{p1:base}}],['녹차Arr',{녹차:[base]}],
 ['rowEspresso',[{espresso:base,meta:{x:1}}]],['rowAmericano',[{americano:base,meta:{x:1}}]],['row카푸치노',[{카푸치노:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleEspressoWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['espressoJson',JSON.stringify({espresso:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무녹차','녹차전','홍차없음','무녹차상태','녹차전입니다','무녹차 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 프로세코','프로세코 0만원','무녹차','녹차전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageAmericano','photoAmericano','fileAmericano','attachmentAmericano','사진탄산수','이미지탄산수','첨부탄산수','사진카푸치노','첨부카푸치노']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['espresso','americano','cappuccino','카푸치노','녹차','홍차','사이다','프로세코']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidEspresso','trashAmericano','deletedSmoothie','삭제카푸치노','삭제녹차','취소홍차']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
for(const k of ['접속허브차','인증콤부차']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const w of ['허브차','콤부차']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapSan '+w, s.id==='c1'&&paidOf(s)===100);
}

// 2군 음료 종류(보리차·옥수수차·둥굴레차·유자차·생강차·대추차·식혜·미숫가루·두유·요거트): 프로브 문맥 안에서만 사용
for(const k of ['접속보리차','인증옥수수차','공유둥굴레차','매직유자차','접속생강차','인증대추차','loginWhisky','seedWhisky']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey2 '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['접속보리차이름','보리차이름','사진옥수수차이름','whiskyName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey2 '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 보리차 '+V,'인증 옥수수차 '+V,'공유 둥굴레차 '+V]){
  const r=redactSecretsInText(t); chk('memoNum '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['보리차 답사 일정 잡음','입금 옥수수차 안내','둥굴레차 안내 문구','생수 2명 인부 3명','보리차 위치 확인']){
  chk('memoNormalNum '+t, redactSecretsInText(t)===t);
}
for(const f of ['입금보리차','수금옥수수차','결제둥굴레차','정산유자차','receivedWhisky','paidWhisky']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSanNum '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMergeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{보리차:100},{옥수수차:100},{whisky:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObjNum '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMergeNum '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 보리차','보리차 100만원','100만원 옥수수차','옥수수차: 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStrNum '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['입금생강차','결제대추차']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinctNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const f of ['입금식혜','거래미숫가루']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['입금두유','거래요거트']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdNum '+f, paidOf(M(cur,inc))===100);
}
for(const f of ['자금보리차','돈옥수수차']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMergeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSanNum '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['보리차항목','옥수수차기록']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMergeNum '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSanNum '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장보리차','현장옥수수차']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseIdNum '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSanNum '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const w of ['보리차','옥수수차','둥굴레차']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapSanNum '+w, s.id==='c1'&&paidOf(s)===100);
}
{
  const r=parseBackupText(JSON.stringify({유자차:[caseObj]}));
  chk('backupWrapArrNum 유자차', !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const s2=supplierFromBackup({업체보리차:{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}},{name:'옛업체',account:'KEEP'});
  chk('supplierWrapNum 업체보리차 -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.account==='KEEP'));
}
for(const [label,log] of [['보리차Map',{보리차:{p1:base}}],['옥수수차Arr',{옥수수차:[base]}]]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSanNum '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMergeNum '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무보리차','보리차전']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFillNum '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.notes==='중요메모');
}
for(const f of ['사진보리차','첨부옥수수차']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddrNum '+f, (M(cur,inc).photos||[]).length===2);
}
for(const raw of [{삭제보리차:['c9']},{김빠져버린옥수수차:['c9']},{취소둥굴레차:['c9']}]){
  chk('delWrapNum '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMergeNum '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}

// 영문 2군 음료 종류 + 김빠진/비워버린 삭제 은유
for(const k of ['loginCocktail','seedHighball','authTequila','magicBrandy','loginCognac','seedSake','authBaijiu','loginMakgeolli','seedCheongju','magicWhiskey','loginVodka']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyEn '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginCocktailName','cocktailName','highballName','lemonadeName','milkshakeName','kombuchaName','사진카푸치노이름','생수이름']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKeyEn '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['login cocktail '+V,'auth highball '+V,'접속 생수 '+V,'인증 프로세코 '+V]){
  const r=redactSecretsInText(t); chk('memoEn '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['카푸치노 선생님 답사 일정 잡음','생수 인건비 안내 문구','프로세코 근무 일정 잡음','cocktail visit schedule note','입금 생수 안내']){
  chk('memoNormalEn '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedCocktail','paidHighball','depositTequila','settlementBrandy','receivedCognac','paidSake','receivedBaijiu','paidMakgeolli','receivedCheongju','paidWhiskey','receivedVodka']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSanEn '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMergeEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{cocktail:100},{highball:100},{tequila:100},{brandy:100},{vodka:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObjEn '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMergeEn '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentCocktail','depositHighball','입금콤부차','거래위스키']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupeEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinctEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const f of ['paymentCocktailNote','depositVodka','입금플랫화이트','거래콜드브루']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupeEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentCocktail','입금디카페인','거래허브차']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdEn '+f, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsCocktail','cashHighball','자금콤부차','돈위스키']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSanEn '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['cocktailItems','highballRows','콤부차항목','위스키기록']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasEn '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSanEn '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['siteCocktail','projectHighball','현장콤부차','공사위스키']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseIdEn '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSanEn '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{emptiedMoment:NEW},{비워버린시점:NEW},{비워져버린일시:NEW},{isEmptied:true},{emptied:true},{비워버린:true},{status:'비워버린'},{status:'비워져버린완료'},{status:'emptied'},{비워버린플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagRet '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagRetSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['emptiedSiteHandle','비워버린현장핸들','emptiedCocktail','비워버린현장콤부차']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseRet '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseRetProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidCocktail:['c9']},{trashHighball:['c9']},{삭제콤부차:['c9']},{비워버린위스키:['c9']}]){
  chk('delWrapEn '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMergeEn '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
for(const w of ['cocktail','highball','tequila','brandy','vodka','콤부차','위스키','플랫화이트']){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const r=parseBackupText(JSON.stringify({cases:[{[w]:inner}]}));
  chk('caseWrapEn '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const s3=sanitizeStoredCase({[w]:inner});
  chk('caseWrapSanEn '+w, s3.id==='c1'&&paidOf(s3)===100);
  const r2=parseBackupText(JSON.stringify({[w]:[inner]}));
  chk('backupWrapEn '+w, !!(r2&&r2.rawCases.length===1&&paidOf(sanitizeStoredCase(r2.rawCases[0]))===100));
}
for(const [w,pub] of [['supplierCocktail',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],['업체콤부차',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}]]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrapEn '+w, !!(s2&&s2.name==='새업체'&&s2.account==='KEEP'));
}
for(const [label,log] of [['cocktailMap',{cocktail:{p1:base}}],['콤부차Arr',{콤부차:[base]}]]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerEn '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMergeEn '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const f of ['imageCocktail','사진콤부차','첨부위스키']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddrEn '+f, (M(cur,inc).photos||[]).length===2);
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'카푸치노 답사 현장',notes:'프로세코 안내와 카푸치노 위치 확인, 생수 2명 인부 3명'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('카푸치노 답사 현장')&&js.includes('프로세코 안내')&&js.includes('생수 2명 인부 3명'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}

// 부분 매칭 경계: 녹차샵·레모네이드샵·espressoshop가 금액 문자열/메모/이름 칸을 깨지 않음
for(const amt of ['녹차샵 100만원','100만원 녹차샵','레모네이드샵 100만원','100만원 레모네이드샵','레모네이드샵: 100만원','espressoshop 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtBoundary '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const t of ['녹차샵 답사 일정 잡음','레모네이드샵 안내 문구','espressoshop shop guide','입금 녹차샵 안내']){
  chk('memoBoundary '+t, redactSecretsInText(t)===t);
}
for(const k of ['녹차샵이름','레모네이드샵이름','espressoshopName','loginEspressoshopName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalBoundary '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}

// 에이드·밀크셰이크·macchiato·coldbrew·decaf + 비밀 경계(녹차샵·레모네이드샵·espressoshop는 비밀 표지 아님)
for(const k of ['접속에이드','인증밀크셰이크','loginMacchiato','seedColdbrew','authDecaf']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretMacchiato '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['접속녹차샵','접속레모네이드샵','loginEspressoshop','에이드이름','coldbrewName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalMacchiatoBoundary '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 에이드 '+V,'login coldbrew '+V,'seed macchiato '+V]){
  const r=redactSecretsInText(t); chk('memoMacchiato '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const f of ['입금에이드','receivedColdbrew','paidMacchiato','입금밀크셰이크']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtMacchiato '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMacchiatoMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const w of ['에이드','coldbrew','macchiato','decaf']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapMacchiato '+w, s.id==='c1'&&paidOf(s)===100);
  const r=parseBackupText(JSON.stringify({[w]:[caseObj]}));
  chk('backupWrapMacchiato '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
}
for(const raw of [{삭제에이드:['c9']},{김빠져버린에이드:['c9']},{voidColdbrew:['c9']}]){
  chk('delWrapMacchiato '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
}

// 맨몸 yogurt·에이드 + 부분 매칭 경계(카푸치노샵·에이드끈·espressoshop·yogurtcup)
for(const k of ['loginYogurt','seedYogurt','authYogurt','loginYogurt','접속에이드','인증에이드']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretYogurt '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginYogurtName','yogurtName','에이드이름','접속카푸치노샵','접속에이드끈','loginEspressoshop','yogurtcupName','loginYogurtcupName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalYogurtBoundary '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['login yogurt '+V,'접속 에이드 '+V,'login yogurt '+V]){
  const r=redactSecretsInText(t); chk('memoYogurt '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['카푸치노샵 안내 문구','에이드끈 답사 일정 잡음','espressoshop guide','yogurtcup guide','입금 에이드끈 안내']){
  chk('memoYogurtBoundary '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedYogurt','paidYogurt','입금에이드','수금에이드']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtYogurt '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtYogurtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{yogurt:100},{에이드:100},{yogurt:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtYogurtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 에이드','에이드 100만원','카푸치노샵 100만원','100만원 카푸치노샵','에이드끈 100만원','100만원 에이드끈','espressoshop 100만원','yogurtcup 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtYogurtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const w of ['yogurt','yogurt','에이드']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapYogurt '+w, s.id==='c1'&&paidOf(s)===100);
  const r=parseBackupText(JSON.stringify({[w]:[caseObj]}));
  chk('backupWrapYogurt '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
}
for(const raw of [{삭제에이드:['c9']},{김빠져버린에이드:['c9']},{voidYogurt:['c9']} ]){
  chk('delWrapYogurt '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
}

// 에이드장 경계: 에이드(?!장) — 복합어는 금액/메모/이름 칸을 깨지 않음
for(const amt of ['에이드장 100만원','100만원 에이드장','에이드장: 100만원','yogurtbar 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtYogurtbar '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const t of ['에이드장 답사 일정 잡음','입금 에이드장 안내','yogurtbar guide']){
  chk('memoYogurtbar '+t, redactSecretsInText(t)===t);
}
for(const k of ['에이드장이름','yogurtbarName','접속에이드끈','loginYogurtcupName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalYogurtbar '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1712 저장·병합 축 ${n}개 통과`);
