// 전수 114차 저장·병합 축 회귀 (직업명 어휘군: 의사·간호사·교사·경찰·소방관·군인·농부·어부·
// 요리사·미용사·운전기사·택배기사·경비원·청소부·목수·배관공·전기공·용접공·화가·가수·배우·작가·
// 기자·변호사·판사·검사·약사·수의사·회계사, teacher·police·firefighter·farmer·chef·guard·painter·
// singer·writer·soldier·fisherman·lawyer·doctor·nurse·driver·actor·journalist·carpenter·plumber·
// electrician·welder·hairdresser; 삭제 은유 해고된·해고돼버린·해고돼있는·은퇴한·퇴직한·fired·retired.
// 수의사→의사, 운전기사/택배기사→기사, 간호사/택배기사/가수/판사/doctor/nurse/driver/actor 등
// 기존 어휘와 부분 매칭되는 단어는 이 프로브 문맥 안에서만 사용):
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

for(const k of ['loginTeacher','seedTeacher','authTeacher','magicTeacher','loginPolice','seedPolice','authFirefighter','loginFarmer','seedChef','magicChef','loginGuard','authGuard','credentialTeacher','sessionPolice','loginWriter','authSoldier',
 '접속의사','로그인의사','공유의사','인증의사','시드의사','매직의사','접속교사','인증교사','공유교사','접속경찰','인증경찰','접속소방관','공유소방관','인증소방관','접속농부','매직군인','공유화가','접속어부','인증미용사']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginTeacherName','authPoliceName','접속의사이름','인증교사이름','teacherName','의사이름','photoTeacherName','사진의사이름','loginGuardName','공유경비원이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 의사 '+V,'인증 교사 '+V,'공유 경찰 '+V,'매직 소방관 '+V,'접속 농부 '+V,'login teacher '+V,'seed police '+V,'auth firefighter '+V,'magic farmer '+V,'login chef '+V,'credential teacher '+V,'login singer '+V,'접속 택배기사 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 의사 위치','매직 소방관 안내','login teacher name','login police guide','인증 교사 안내','의사 비치 일정 잡음','입금 청소부 안내','경비원 안내 문구','교사 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedTeacher','paidTeacher','depositTeacher','settlementTeacher','cashTeacher','grossTeacher','receivedPolice','paidPolice','grossPolice','settlementPolice','receivedFirefighter','paidFirefighter',
 '입금경비원','수금경비원','받은경비원','결제경비원','정산경비원','현금경비원','입금청소부','수금청소부','결제목수','정산목수','입금목수','거래용접공']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedTeacher:100},{입금경비원:100},{입금청소부:100},{farmer:100},{chef:100},{guard:100},{경비원:100},{청소부:100},{목수:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 경비원','경비원 100만원','경비원: 100만원','100만원 청소부','청소부 100만원','목수 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidFarmer','depositFarmer','receivedFarmer','paymentFarmer','입금배관공','수금배관공','거래배관공','결제배관공',
 'paymentChef','depositChef','입금농부','거래농부']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['farmer',{farmer:OLD}],['배관공',{배관공:OLD}],['chef',{chef:OLD}],['농부',{농부:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentGuard','depositGuard','transferGuard','receiptGuard','입금운전기사','결제운전기사','거래운전기사','수금운전기사',
 'paymentGuardNote','depositGuardNote','입금경비원','거래경비원','paymentPainter','수금경비원']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentPolice','depositPolice','receiptPolice','transactionPolice','입금청소부','거래전기공','전표청소부','수금청소부']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['police',{police:'p1'}],['청소부',{청소부:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsTeacher','cashPolice','moneyFirefighter','fundsFarmer',
 '자금의사','돈교사','현금경찰','입금소방관','수금경비원','거래청소부']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['teacherItems','teacherRows','policeItems','의사항목','의사기록','경비원항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장청소부','공사청소부','작업청소부','sitePolice','projectPolice','jobPolice','casePolice']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{firedMoment:NEW},{해고된시점:NEW},{해고된일시:NEW},
 {isFired:true},{fired:true},{isFiredout:true},
 {해고된:true},{status:'해고된'},{status:'해고된완료'},{status:'fired'},{status:'firedout'},
 {해고된플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['firedSiteHandle','firedCasePolice',
 '해고돼버린현장핸들','해고돼있는현장핸들','해고된현장별칭',
 'firedPolice','해고된현장청소부','해고돼버린현장청소부','해고돼있는현장청소부']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidTeacher:['c9']},{cancelTeacher:['c9']},{trashPolice:['c9']},{removalFirefighter:['c9']},{deletedFarmer:['c9']},
 {삭제의사:['c9']},{해고돼버린의사:['c9']},{삭제교사:['c9']},{해고돼버린교사:['c9']},{취소경찰:['c9']},{무효소방관:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['teacher','police','firefighter','farmer','chef','guard','painter','singer','의사','교사','경찰','소방관','목수','배관공','운전기사','농부']){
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
 {거래처경비원:'새업체',대표경비원:'홍길동',연락경비원:'010-9999-8888',주소경비원:'안동시 새길 1'},
 {업체경비원:'새업체',대표경비원명:'홍길동',업체연락경비원:'010-9999-8888',업체사업장경비원:'안동시 새길 1'},
 {상호청소부:'새업체',대표자청소부:'홍길동',전화청소부:'010-9999-8888',소재청소부:'안동시 새길 1'},
 {supplierTeacher:'새업체',ownerTeacher:'홍길동',phoneTeacher:'010-9999-8888',addressTeacher:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierPolice',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체의사',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사교사',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierFirefighter',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체경찰',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처소방관',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={teacher:x};return x};
for(const [label,log] of [
 ['teacherMap',{teacher:{p1:base}}],['policeArr',{police:[base]}],['의사Map',{의사:{p1:base}}],['교사Arr',{교사:[base]}],
 ['rowTeacher',[{teacher:base,meta:{x:1}}]],['rowPolice',[{police:base,meta:{x:1}}]],['row의사',[{의사:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleTeacherWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['teacherJson',JSON.stringify({teacher:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무교사','교사전','경찰없음','무교사상태','교사전입니다','무교사 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 경비원','경비원 0만원','무교사','교사전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imagePolice','photoPolice','filePolice','attachmentPolice','사진청소부','이미지청소부','첨부청소부','사진의사','첨부의사']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['teacher','police','firefighter','의사','교사','경찰','소방관','경비원']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidTeacher','trashPolice','deletedFarmer','삭제의사','삭제교사','취소경찰']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
for(const k of ['접속가수','인증요리사']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const w of ['가수','요리사']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapSan '+w, s.id==='c1'&&paidOf(s)===100);
}

// 2군 직업명(배우·작가·기자·변호사·판사·검사·간호사·약사·수의사·회계사): 프로브 문맥 안에서만 사용
for(const k of ['접속배우','인증작가','공유기자','매직변호사','접속판사','인증검사','loginFisherman','seedFisherman']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey2 '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['접속배우이름','배우이름','사진작가이름','fishermanName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey2 '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 배우 '+V,'인증 작가 '+V,'공유 기자 '+V]){
  const r=redactSecretsInText(t); chk('memoNum '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['배우 답사 일정 잡음','입금 작가 안내','기자 안내 문구','목수 2명 인부 3명','배우 위치 확인']){
  chk('memoNormalNum '+t, redactSecretsInText(t)===t);
}
for(const f of ['입금배우','수금작가','결제기자','정산변호사','receivedFisherman','paidFisherman']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSanNum '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMergeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{배우:100},{작가:100},{fisherman:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObjNum '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMergeNum '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 배우','배우 100만원','100만원 작가','작가: 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStrNum '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['입금판사','결제검사']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinctNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const f of ['입금간호사','거래약사']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['입금수의사','거래회계사']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdNum '+f, paidOf(M(cur,inc))===100);
}
for(const f of ['자금배우','돈작가']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMergeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSanNum '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['배우항목','작가기록']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMergeNum '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSanNum '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장배우','현장작가']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseIdNum '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSanNum '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const w of ['배우','작가','기자']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapSanNum '+w, s.id==='c1'&&paidOf(s)===100);
}
{
  const r=parseBackupText(JSON.stringify({변호사:[caseObj]}));
  chk('backupWrapArrNum 변호사', !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const s2=supplierFromBackup({업체배우:{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}},{name:'옛업체',account:'KEEP'});
  chk('supplierWrapNum 업체배우 -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.account==='KEEP'));
}
for(const [label,log] of [['배우Map',{배우:{p1:base}}],['작가Arr',{작가:[base]}]]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSanNum '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMergeNum '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무배우','배우전']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFillNum '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.notes==='중요메모');
}
for(const f of ['사진배우','첨부작가']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddrNum '+f, (M(cur,inc).photos||[]).length===2);
}
for(const raw of [{삭제배우:['c9']},{해고돼버린작가:['c9']},{취소기자:['c9']}]){
  chk('delWrapNum '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMergeNum '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}

// 영문 2군 직업명 + 은퇴/퇴직 삭제 은유
for(const k of ['loginDoctor','seedNurse','authDriver','magicActor','loginJournalist','seedCarpenter','authPlumber','loginElectrician','seedWelder','magicHairdresser','loginLawyer']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyEn '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginDoctorName','doctorName','nurseName','guardName','chefName','painterName','사진의사이름','목수이름']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKeyEn '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['login doctor '+V,'auth nurse '+V,'접속 목수 '+V,'인증 경비원 '+V]){
  const r=redactSecretsInText(t); chk('memoEn '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['의사 선생님 답사 일정 잡음','목수 인건비 안내 문구','경비원 근무 일정 잡음','doctor visit schedule note','입금 목수 안내']){
  chk('memoNormalEn '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedDoctor','paidNurse','depositDriver','settlementActor','receivedJournalist','paidCarpenter','receivedPlumber','paidElectrician','receivedWelder','paidHairdresser','receivedLawyer']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSanEn '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMergeEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{doctor:100},{nurse:100},{driver:100},{actor:100},{lawyer:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObjEn '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMergeEn '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentDoctor','depositNurse','입금요리사','거래미용사']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupeEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinctEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const f of ['paymentDoctorNote','depositLawyer','입금전기공','거래용접공']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupeEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentDoctor','입금화가','거래가수']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdEn '+f, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsDoctor','cashNurse','자금요리사','돈미용사']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSanEn '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['doctorItems','nurseRows','요리사항목','미용사기록']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasEn '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSanEn '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['siteDoctor','projectNurse','현장요리사','공사미용사']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseIdEn '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSanEn '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{retiredMoment:NEW},{은퇴한시점:NEW},{퇴직한일시:NEW},{isRetired:true},{retired:true},{은퇴한:true},{status:'은퇴한'},{status:'퇴직한완료'},{status:'retired'},{은퇴한플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagRet '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagRetSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['retiredSiteHandle','은퇴한현장핸들','retiredDoctor','은퇴한현장요리사']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseRet '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseRetProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidDoctor:['c9']},{trashNurse:['c9']},{삭제요리사:['c9']},{은퇴한미용사:['c9']}]){
  chk('delWrapEn '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMergeEn '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
for(const w of ['doctor','nurse','driver','actor','lawyer','요리사','미용사','전기공']){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const r=parseBackupText(JSON.stringify({cases:[{[w]:inner}]}));
  chk('caseWrapEn '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const s3=sanitizeStoredCase({[w]:inner});
  chk('caseWrapSanEn '+w, s3.id==='c1'&&paidOf(s3)===100);
  const r2=parseBackupText(JSON.stringify({[w]:[inner]}));
  chk('backupWrapEn '+w, !!(r2&&r2.rawCases.length===1&&paidOf(sanitizeStoredCase(r2.rawCases[0]))===100));
}
for(const [w,pub] of [['supplierDoctor',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],['업체요리사',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}]]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrapEn '+w, !!(s2&&s2.name==='새업체'&&s2.account==='KEEP'));
}
for(const [label,log] of [['doctorMap',{doctor:{p1:base}}],['요리사Arr',{요리사:[base]}]]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerEn '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMergeEn '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const f of ['imageDoctor','사진요리사','첨부미용사']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddrEn '+f, (M(cur,inc).photos||[]).length===2);
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'의사 답사 현장',notes:'경비원 안내와 의사 위치 확인, 목수 2명 인부 3명'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('의사 답사 현장')&&js.includes('경비원 안내')&&js.includes('목수 2명 인부 3명'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1662 저장·병합 축 ${n}개 통과`);
