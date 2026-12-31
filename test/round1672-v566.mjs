// 전수 115차 저장·병합 축 회귀 (과자·간식 어휘군: 과자·사탕·초콜릿·젤리·쿠키·케이크·
// 아이스크림·팝콘·견과류·건조과일·마카롱·도넛·머핀·푸딩·캐러멜·크래커·비스킷·와플·츄러스·
// 프레첼·나초·땅콩·호두·아몬드·캐슈넛·건포도·마시멜로·롤리팝, candy·cookie·popcorn·muffin·
// donut·waffle·pretzel·caramel·cracker·biscuit·lollipop·macaron·chocolate·jelly·pudding·nacho·
// peanut·walnut·almond·cashew·raisin·marshmallow; 삭제 은유 녹은·녹아버린·녹아있는·다먹은·
// 먹어버린·melted·eaten. 부분 매칭 경계: 사탕수수·케이크샵·cheesecake는 금액/메모를 깨지 않음):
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

for(const k of ['loginCandy','seedCandy','authCandy','magicCandy','loginCookie','seedCookie','authPopcorn','loginMuffin','seedDonut','magicDonut','loginWaffle','authWaffle','credentialCandy','sessionCookie','loginCracker','authBiscuit',
 '접속과자','로그인과자','공유과자','인증과자','시드과자','매직과자','접속사탕','인증사탕','공유사탕','접속초콜릿','인증초콜릿','접속젤리','공유젤리','인증젤리','접속쿠키','매직군인','공유비스킷','접속케이크','인증팝콘']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginCandyName','authCookieName','접속과자이름','인증사탕이름','candyName','과자이름','photoCandyName','사진과자이름','loginWaffleName','공유마카롱이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 과자 '+V,'인증 사탕 '+V,'공유 초콜릿 '+V,'매직 젤리 '+V,'접속 쿠키 '+V,'login candy '+V,'seed cookie '+V,'auth popcorn '+V,'magic muffin '+V,'login donut '+V,'credential candy '+V,'login caramel '+V,'접속 건조과일 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 과자 위치','매직 젤리 안내','login candy name','login cookie guide','인증 사탕 안내','과자 비치 일정 잡음','입금 도넛 안내','마카롱 안내 문구','사탕 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedCandy','paidCandy','depositCandy','settlementCandy','cashCandy','grossCandy','receivedCookie','paidCookie','grossCookie','settlementCookie','receivedPopcorn','paidPopcorn',
 '입금마카롱','수금마카롱','받은마카롱','결제마카롱','정산마카롱','현금마카롱','입금도넛','수금도넛','결제머핀','정산머핀','입금머핀','거래크래커']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedCandy:100},{입금마카롱:100},{입금도넛:100},{muffin:100},{donut:100},{waffle:100},{마카롱:100},{도넛:100},{머핀:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 마카롱','마카롱 100만원','마카롱: 100만원','100만원 도넛','도넛 100만원','머핀 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidMuffin','depositMuffin','receivedMuffin','paymentMuffin','입금푸딩','수금푸딩','거래푸딩','결제푸딩',
 'paymentDonut','depositDonut','입금쿠키','거래쿠키']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['muffin',{muffin:OLD}],['푸딩',{푸딩:OLD}],['donut',{donut:OLD}],['쿠키',{쿠키:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentWaffle','depositWaffle','transferWaffle','receiptWaffle','입금견과류','결제견과류','거래견과류','수금견과류',
 'paymentWaffleNote','depositWaffleNote','입금마카롱','거래마카롱','paymentPretzel','수금마카롱']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentCookie','depositCookie','receiptCookie','transactionCookie','입금도넛','거래캐러멜','전표도넛','수금도넛']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['cookie',{cookie:'p1'}],['도넛',{도넛:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsCandy','cashCookie','moneyPopcorn','fundsMuffin',
 '자금과자','돈사탕','현금초콜릿','입금젤리','수금마카롱','거래도넛']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['candyItems','candyRows','cookieItems','과자항목','과자기록','마카롱항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장도넛','공사도넛','작업도넛','siteCookie','projectCookie','jobCookie','caseCookie']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{meltedMoment:NEW},{녹은시점:NEW},{녹은일시:NEW},
 {isMelted:true},{melted:true},{isMeltedout:true},
 {녹은:true},{status:'녹은'},{status:'녹은완료'},{status:'melted'},{status:'meltedout'},
 {녹은플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['meltedSiteHandle','meltedCaseCookie',
 '녹아버린현장핸들','녹아있는현장핸들','녹은현장별칭',
 'meltedCookie','녹은현장도넛','녹아버린현장도넛','녹아있는현장도넛']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidCandy:['c9']},{cancelCandy:['c9']},{trashCookie:['c9']},{removalPopcorn:['c9']},{deletedMuffin:['c9']},
 {삭제과자:['c9']},{녹아버린과자:['c9']},{삭제사탕:['c9']},{녹아버린사탕:['c9']},{취소초콜릿:['c9']},{무효젤리:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['candy','cookie','popcorn','muffin','donut','waffle','pretzel','caramel','과자','사탕','초콜릿','젤리','머핀','푸딩','견과류','쿠키']){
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
 {거래처마카롱:'새업체',대표마카롱:'홍길동',연락마카롱:'010-9999-8888',주소마카롱:'안동시 새길 1'},
 {업체마카롱:'새업체',대표마카롱명:'홍길동',업체연락마카롱:'010-9999-8888',업체사업장마카롱:'안동시 새길 1'},
 {상호도넛:'새업체',대표자도넛:'홍길동',전화도넛:'010-9999-8888',소재도넛:'안동시 새길 1'},
 {supplierCandy:'새업체',ownerCandy:'홍길동',phoneCandy:'010-9999-8888',addressCandy:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierCookie',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체과자',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사사탕',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierPopcorn',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체초콜릿',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처젤리',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={candy:x};return x};
for(const [label,log] of [
 ['candyMap',{candy:{p1:base}}],['cookieArr',{cookie:[base]}],['과자Map',{과자:{p1:base}}],['사탕Arr',{사탕:[base]}],
 ['rowCandy',[{candy:base,meta:{x:1}}]],['rowCookie',[{cookie:base,meta:{x:1}}]],['row과자',[{과자:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleCandyWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['candyJson',JSON.stringify({candy:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무사탕','사탕전','초콜릿없음','무사탕상태','사탕전입니다','무사탕 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 마카롱','마카롱 0만원','무사탕','사탕전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageCookie','photoCookie','fileCookie','attachmentCookie','사진도넛','이미지도넛','첨부도넛','사진과자','첨부과자']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['candy','cookie','popcorn','과자','사탕','초콜릿','젤리','마카롱']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidCandy','trashCookie','deletedMuffin','삭제과자','삭제사탕','취소초콜릿']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
for(const k of ['접속와플','인증아이스크림']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const w of ['와플','아이스크림']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapSan '+w, s.id==='c1'&&paidOf(s)===100);
}

// 2군 직업명(츄러스·프레첼·나초·땅콩·호두·아몬드·캐슈넛·건포도·마시멜로·롤리팝): 프로브 문맥 안에서만 사용
for(const k of ['접속츄러스','인증프레첼','공유나초','매직땅콩','접속호두','인증아몬드','loginLollipop','seedLollipop']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey2 '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['접속츄러스이름','츄러스이름','사진프레첼이름','lollipopName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey2 '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 츄러스 '+V,'인증 프레첼 '+V,'공유 나초 '+V]){
  const r=redactSecretsInText(t); chk('memoNum '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['츄러스 답사 일정 잡음','입금 프레첼 안내','나초 안내 문구','머핀 2명 인부 3명','츄러스 위치 확인']){
  chk('memoNormalNum '+t, redactSecretsInText(t)===t);
}
for(const f of ['입금츄러스','수금프레첼','결제나초','정산땅콩','receivedLollipop','paidLollipop']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSanNum '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMergeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{츄러스:100},{프레첼:100},{lollipop:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObjNum '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMergeNum '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 츄러스','츄러스 100만원','100만원 프레첼','프레첼: 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStrNum '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['입금호두','결제아몬드']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinctNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const f of ['입금캐슈넛','거래건포도']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['입금마시멜로','거래롤리팝']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdNum '+f, paidOf(M(cur,inc))===100);
}
for(const f of ['자금츄러스','돈프레첼']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMergeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSanNum '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['츄러스항목','프레첼기록']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMergeNum '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSanNum '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장츄러스','현장프레첼']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseIdNum '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSanNum '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const w of ['츄러스','프레첼','나초']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapSanNum '+w, s.id==='c1'&&paidOf(s)===100);
}
{
  const r=parseBackupText(JSON.stringify({땅콩:[caseObj]}));
  chk('backupWrapArrNum 땅콩', !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const s2=supplierFromBackup({업체츄러스:{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}},{name:'옛업체',account:'KEEP'});
  chk('supplierWrapNum 업체츄러스 -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.account==='KEEP'));
}
for(const [label,log] of [['츄러스Map',{츄러스:{p1:base}}],['프레첼Arr',{프레첼:[base]}]]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSanNum '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMergeNum '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무츄러스','츄러스전']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFillNum '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.notes==='중요메모');
}
for(const f of ['사진츄러스','첨부프레첼']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddrNum '+f, (M(cur,inc).photos||[]).length===2);
}
for(const raw of [{삭제츄러스:['c9']},{녹아버린프레첼:['c9']},{취소나초:['c9']}]){
  chk('delWrapNum '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMergeNum '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}

// 영문 2군 직업명 + 은퇴/퇴직 삭제 은유
for(const k of ['loginChocolate','seedJelly','authPudding','magicNacho','loginPeanut','seedWalnut','authAlmond','loginCashew','seedRaisin','magicMarshmallow','loginMacaron']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyEn '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginChocolateName','chocolateName','jellyName','waffleName','donutName','pretzelName','사진과자이름','머핀이름']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKeyEn '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['login chocolate '+V,'auth jelly '+V,'접속 머핀 '+V,'인증 마카롱 '+V]){
  const r=redactSecretsInText(t); chk('memoEn '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['과자 선생님 답사 일정 잡음','머핀 인건비 안내 문구','마카롱 근무 일정 잡음','chocolate visit schedule note','입금 머핀 안내']){
  chk('memoNormalEn '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedChocolate','paidJelly','depositPudding','settlementNacho','receivedPeanut','paidWalnut','receivedAlmond','paidCashew','receivedRaisin','paidMarshmallow','receivedMacaron']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSanEn '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMergeEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{chocolate:100},{jelly:100},{pudding:100},{nacho:100},{macaron:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObjEn '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMergeEn '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentChocolate','depositJelly','입금아이스크림','거래팝콘']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupeEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinctEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const f of ['paymentChocolateNote','depositMacaron','입금캐러멜','거래크래커']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupeEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentChocolate','입금비스킷','거래와플']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdEn '+f, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsChocolate','cashJelly','자금아이스크림','돈팝콘']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSanEn '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['chocolateItems','jellyRows','아이스크림항목','팝콘기록']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasEn '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSanEn '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['siteChocolate','projectJelly','현장아이스크림','공사팝콘']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseIdEn '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSanEn '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{eatenMoment:NEW},{다먹은시점:NEW},{먹어버린일시:NEW},{isEaten:true},{eaten:true},{다먹은:true},{status:'다먹은'},{status:'먹어버린완료'},{status:'eaten'},{다먹은플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagRet '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagRetSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['eatenSiteHandle','다먹은현장핸들','eatenChocolate','다먹은현장아이스크림']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseRet '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseRetProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidChocolate:['c9']},{trashJelly:['c9']},{삭제아이스크림:['c9']},{다먹은팝콘:['c9']}]){
  chk('delWrapEn '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMergeEn '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
for(const w of ['chocolate','jelly','pudding','nacho','macaron','아이스크림','팝콘','캐러멜']){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const r=parseBackupText(JSON.stringify({cases:[{[w]:inner}]}));
  chk('caseWrapEn '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const s3=sanitizeStoredCase({[w]:inner});
  chk('caseWrapSanEn '+w, s3.id==='c1'&&paidOf(s3)===100);
  const r2=parseBackupText(JSON.stringify({[w]:[inner]}));
  chk('backupWrapEn '+w, !!(r2&&r2.rawCases.length===1&&paidOf(sanitizeStoredCase(r2.rawCases[0]))===100));
}
for(const [w,pub] of [['supplierChocolate',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],['업체아이스크림',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}]]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrapEn '+w, !!(s2&&s2.name==='새업체'&&s2.account==='KEEP'));
}
for(const [label,log] of [['chocolateMap',{chocolate:{p1:base}}],['아이스크림Arr',{아이스크림:[base]}]]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerEn '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMergeEn '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const f of ['imageChocolate','사진아이스크림','첨부팝콘']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddrEn '+f, (M(cur,inc).photos||[]).length===2);
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'과자 답사 현장',notes:'마카롱 안내와 과자 위치 확인, 머핀 2명 인부 3명'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('과자 답사 현장')&&js.includes('마카롱 안내')&&js.includes('머핀 2명 인부 3명'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}

// 부분 매칭 경계: 사탕수수·케이크샵·cheesecake가 금액 문자열/메모/이름 칸을 깨지 않음
for(const amt of ['사탕수수 100만원','100만원 사탕수수','케이크샵 100만원','100만원 케이크샵','케이크샵: 100만원','cheesecake 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtBoundary '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const t of ['사탕수수 답사 일정 잡음','케이크샵 안내 문구','cheesecake shop guide','입금 사탕수수 안내']){
  chk('memoBoundary '+t, redactSecretsInText(t)===t);
}
for(const k of ['사탕수수이름','케이크샵이름','cheesecakeName','loginCheesecakeName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalBoundary '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}

// 간식·껌·snack·cake·icecream + 비밀 경계(사탕수수·케이크샵·cheesecake는 비밀 표지 아님)
for(const k of ['접속간식','인증껌','loginSnack','seedCake','authIcecream']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretSnack '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['접속사탕수수','접속케이크샵','loginCheesecake','간식이름','cakeName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalSnackBoundary '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 간식 '+V,'login cake '+V,'seed snack '+V]){
  const r=redactSecretsInText(t); chk('memoSnack '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const f of ['입금간식','receivedCake','paidSnack','입금껌']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSnack '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtSnackMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const w of ['간식','cake','snack','icecream']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapSnack '+w, s.id==='c1'&&paidOf(s)===100);
  const r=parseBackupText(JSON.stringify({[w]:[caseObj]}));
  chk('backupWrapSnack '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
}
for(const raw of [{삭제간식:['c9']},{녹아버린간식:['c9']},{voidCake:['c9']}]){
  chk('delWrapSnack '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1672 저장·병합 축 ${n}개 통과`);
