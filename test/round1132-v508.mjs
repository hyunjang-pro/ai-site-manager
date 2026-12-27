// 전수 61차 저장·병합 축 회귀 (스포츠 어휘군): 비밀 키 새 접미사
// (loginTrophy·seedMedal·magicBaton·authWhistle·접속트로피·인증메달·
// 공유바통·접속호루라기), 메모 표지(접속 트로피·매직 바통·인증 메달·
// login trophy·magic baton), 금액 칸·객체·문자열(receivedRally·
// grossRally·입금랠리·입금이닝·{rally:100}·100만원 랠리·랠리 100만원·
// 이닝 100만원), 날짜·메모·id 칸(paymentKickoff·입금킥오프·입금매치데이·
// paymentPlaybook·입금작전판·입금스코어북·paymentBib·입금등번호),
// 목록 별칭(fundsStadium·cashStadium·입금경기장·자금경기장·
// trophyItems·트로피항목·트로피기록), 현장 id 칸(현장등번호·siteBib),
// 삭제 표시(실격시점·실격일시·isForfeited·status 실격),
// 삭제 현장 칸(실격현장핸들·forfeitedBib·삭제현장등번호),
// 삭제 래퍼(voidTrophy·deletedMedal·삭제트로피·실격메달),
// 래퍼(trophy·medal·baton·whistle·트로피·메달·바통·호루라기),
// 업체 칸·래퍼(거래처랠리·상호랠리·supplierRally·supplierTrophy·업체트로피),
// 기록 컨테이너({trophy:{p1:입금}}·열다섯 겹 JSON·BOM 열세 겹 JSON),
// 빈값 경계(미출전·출전전·선수없음·미출전상태·출전전입니다),
// 사진 주소 칸(imageBib·사진등번호·사진랠리),
// 저장본 래퍼(voidTrophy·삭제트로피),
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

for(const k of ['loginTrophy','seedTrophy','authTrophy','magicTrophy','loginMedal','seedMedal','authBaton','loginBaton','seedWhistle','magicWhistle','loginGlove','authGlove','credentialTrophy','sessionMedal','loginJersey','magicJersey',
 '접속트로피','로그인트로피','공유트로피','인증트로피','시드트로피','매직트로피','접속메달','인증메달','공유메달','접속바통','인증바통','접속호루라기','공유호루라기','인증호루라기','접속글러브','매직글러브','공유유니폼']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginTrophyName','authMedalName','접속트로피이름','인증메달이름','trophyName','트로피이름','photoTrophyName','사진트로피이름','loginGloveName','공유바통이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 트로피 '+V,'인증 메달 '+V,'공유 바통 '+V,'매직 호루라기 '+V,'접속 글러브 '+V,'login trophy '+V,'seed medal '+V,'auth baton '+V,'magic whistle '+V,'login glove '+V,'credential trophy '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 트로피 위치','매직 바통 안내','login trophy name','login medal guide','인증 메달 안내','트로피 도색 일정 잡음','입금 등번호 안내','랠리 안내 문구','메달 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedRally','paidRally','depositRally','settlementRally','cashRally','grossRally','receivedInning','paidInning','depositSprint','settlementSprint','receivedMarathon','paidMarathon','receivedSetpoint','paidSetpoint',
 '입금랠리','수금랠리','받은랠리','결제랠리','정산랠리','현금랠리','입금이닝','수금이닝','결제스프린트','정산스프린트','입금마라톤','거래마라톤','입금세트포인트','정산세트포인트']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedRally:100},{입금랠리:100},{입금이닝:100},{rally:100},{inning:100},{sprint:100},{marathon:100},{setpoint:100},{랠리:100},{이닝:100},{스프린트:100},{마라톤:100},{세트포인트:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 랠리','랠리 100만원','랠리: 100만원','100만원 이닝','이닝 100만원','스프린트 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidKickoff','depositKickoff','receivedKickoff','paymentKickoff','입금킥오프','수금킥오프','거래킥오프','결제킥오프',
 'paymentMatchday','depositMatchday','입금매치데이','거래매치데이','입금픽스처']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['kickoff',{kickoff:OLD}],['킥오프',{킥오프:OLD}],['matchday',{matchday:OLD}],['매치데이',{매치데이:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentPlaybook','depositPlaybook','transferPlaybook','receiptPlaybook','입금작전판','결제작전판','거래작전판','수금작전판',
 'paymentPlaybookNote','depositPlaybookNote','입금스코어북','거래스코어북']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentBib','depositBib','receiptBib','transactionBib','입금등번호','거래등번호','전표등번호','수금등번호']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['bib',{bib:'p1'}],['등번호',{등번호:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsStadium','cashStadium','moneyStadium','fundsArena',
 '자금경기장','돈경기장','현금경기장','입금경기장','수금아레나','거래아레나']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['trophyItems','trophyRows','medalItems','트로피항목','트로피기록','랠리항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장등번호','공사등번호','작업등번호','siteBib','projectBib','jobBib','caseBib']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{forfeitedMoment:NEW},{실격시점:NEW},{실격일시:NEW},
 {isForfeited:true},{forfeited:true},
 {실격:true},{status:'실격'},{status:'실격완료'},{status:'forfeited'},
 {실격플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['forfeitedSiteHandle','forfeitedCaseBib',
 '실격현장핸들','실격된현장핸들','실격현장별칭',
 'forfeitedBib','삭제현장등번호','지워진현장등번호']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidTrophy:['c9']},{cancelTrophy:['c9']},{trashMedal:['c9']},{removalBaton:['c9']},{deletedWhistle:['c9']},
 {삭제트로피:['c9']},{실격트로피:['c9']},{삭제메달:['c9']},{실격메달:['c9']},{취소바통:['c9']},{무효호루라기:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['trophy','medal','baton','whistle','glove','jersey','트로피','메달','바통','호루라기','글러브','유니폼']){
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
 {거래처랠리:'새업체',대표랠리:'홍길동',연락랠리:'010-9999-8888',주소랠리:'안동시 새길 1'},
 {업체랠리:'새업체',대표랠리명:'홍길동',업체연락랠리:'010-9999-8888',업체사업장랠리:'안동시 새길 1'},
 {상호랠리:'새업체',대표자랠리:'홍길동',전화랠리:'010-9999-8888',소재랠리:'안동시 새길 1'},
 {supplierRally:'새업체',ownerRally:'홍길동',phoneRally:'010-9999-8888',addressRally:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierTrophy',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체트로피',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사메달',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierMedal',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체바통',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처호루라기',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nest=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=JSON.stringify(x);return x};
for(const [label,log] of [
 ['trophyMap',{trophy:{p1:base}}],['medalArr',{medal:[base]}],['트로피Map',{트로피:{p1:base}}],['메달Arr',{메달:[base]}],
 ['rowTrophy',[{trophy:base,meta:{x:1}}]],['rowMedal',[{medal:base,meta:{x:1}}]],['row트로피',[{트로피:base,meta:{x:1}}]],
 ['quindecupleJson',nest([base],15)],
 ['bomTredecupleJson',JSON.stringify(String.fromCharCode(0xfeff)+nest([base],12))],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['미출전','출전전','선수없음','미출전상태','출전전입니다','미출전 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 랠리','랠리 0만원','미출전','출전전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageBib','photoBib','fileBib','attachmentBib','사진등번호','이미지등번호','첨부등번호','사진랠리','첨부랠리']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['trophy','medal','baton','트로피','메달','바통','호루라기','글러브']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidTrophy','trashMedal','deletedWhistle','삭제트로피','삭제메달','취소바통']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'트로피 답사 현장',notes:'랠리 안내와 트로피 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('트로피 답사 현장')&&js.includes('랠리 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1132 저장·병합 축 ${n}개 통과`);
