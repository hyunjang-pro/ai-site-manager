// 전수 117차 저장·병합 축 회귀 (신발 종류 어휘군: 운동화·구두·슬리퍼·샌들·하이힐·
// 부츠·로퍼·스니커즈·워커·등산화·실내화·장화·고무신·짚신·단화·러닝화·농구화·
// 축구화·야구화·테니스화·배드민턴화·볼링화·탁구화·클라이밍화·안전화·방한화·털신·
// 꽃신·나막신·신발, sneaker·loafer·sandal·slipper·boot·pump·oxford·
// derby·brogue·geta·clog·wellington·flipflop·espadrille·moccasin·monkstrap·
// chelsea·chukka·stiletto·wedge·kittenheel·huarache·zori·babouche·sabot·
// creeper·shoe·shoe; 삭제 은유 벗어둔·벗어던진·벗어놓은·벗겨진·벗겨버린·kickedoff·slippedoff.
// 부분 매칭 경계: 구두샵·로퍼샵·운동화샵·신발끈·sneakershop·shoehorn는 금액/메모를 깨지 않음):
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

for(const k of ['loginSneaker','seedSneaker','authSneaker','magicSneaker','loginLoafer','seedLoafer','authSandal','loginSlipper','seedBoot','magicBoot','loginPump','authPump','credentialSneaker','sessionLoafer','loginBrogue','authGeta',
 '접속운동화','로그인운동화','공유운동화','인증운동화','시드운동화','매직운동화','접속구두','인증구두','공유구두','접속슬리퍼','인증슬리퍼','접속샌들','공유샌들','인증샌들','접속부츠','매직운동화','공유축구화','접속로퍼','인증워커']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginSneakerName','authLoaferName','접속운동화이름','인증구두이름','sneakerName','운동화이름','photoSneakerName','사진운동화이름','loginPumpName','공유장화이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 운동화 '+V,'인증 구두 '+V,'공유 슬리퍼 '+V,'매직 샌들 '+V,'접속 부츠 '+V,'login sneaker '+V,'seed loafer '+V,'auth sandal '+V,'magic slipper '+V,'login boot '+V,'credential sneaker '+V,'login derby '+V,'접속 실내화 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 운동화 위치','매직 샌들 안내','login sneaker name','login loafer guide','인증 구두 안내','운동화 비치 일정 잡음','입금 고무신 안내','장화 안내 문구','구두 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedSneaker','paidSneaker','depositSneaker','settlementSneaker','cashSneaker','grossSneaker','receivedLoafer','paidLoafer','grossLoafer','settlementLoafer','receivedSandal','paidSandal',
 '입금장화','수금장화','받은장화','결제장화','정산장화','현금장화','입금고무신','수금고무신','결제짚신','정산짚신','입금짚신','거래농구화']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedSneaker:100},{입금장화:100},{입금고무신:100},{slipper:100},{boot:100},{pump:100},{장화:100},{고무신:100},{짚신:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 장화','장화 100만원','장화: 100만원','100만원 고무신','고무신 100만원','짚신 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidSlipper','depositSlipper','receivedSlipper','paymentSlipper','입금단화','수금단화','거래단화','결제단화',
 'paymentBoot','depositBoot','입금부츠','거래부츠']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['slipper',{slipper:OLD}],['단화',{단화:OLD}],['boot',{boot:OLD}],['부츠',{부츠:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentPump','depositPump','transferPump','receiptPump','입금등산화','결제등산화','거래등산화','수금등산화',
 'paymentPumpNote','depositPumpNote','입금장화','거래장화','paymentOxford','수금장화']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentLoafer','depositLoafer','receiptLoafer','transactionLoafer','입금고무신','거래러닝화','전표고무신','수금고무신']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['loafer',{loafer:'p1'}],['고무신',{고무신:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsSneaker','cashLoafer','moneySandal','fundsSlipper',
 '자금운동화','돈구두','현금슬리퍼','입금샌들','수금장화','거래고무신']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['sneakerItems','sneakerRows','loaferItems','운동화항목','운동화기록','장화항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장고무신','공사고무신','작업고무신','siteLoafer','projectLoafer','jobLoafer','caseLoafer']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{kickedoffMoment:NEW},{벗어둔시점:NEW},{벗어둔일시:NEW},
 {isKickedoff:true},{kickedoff:true},{isKickedoffout:true},
 {벗어둔:true},{status:'벗어둔'},{status:'벗어둔완료'},{status:'kickedoff'},{status:'kickedoffout'},
 {벗어둔플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['kickedoffSiteHandle','kickedoffCaseLoafer',
 '벗어던진현장핸들','벗어놓은현장핸들','벗어둔현장별칭',
 'kickedoffLoafer','벗어둔현장고무신','벗어던진현장고무신','벗어놓은현장고무신']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidSneaker:['c9']},{cancelSneaker:['c9']},{trashLoafer:['c9']},{removalSandal:['c9']},{deletedSlipper:['c9']},
 {삭제운동화:['c9']},{벗어던진운동화:['c9']},{삭제구두:['c9']},{벗어던진구두:['c9']},{취소슬리퍼:['c9']},{무효샌들:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['sneaker','loafer','sandal','slipper','boot','pump','oxford','derby','운동화','구두','슬리퍼','샌들','짚신','단화','등산화','부츠']){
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
 {거래처장화:'새업체',대표장화:'홍길동',연락장화:'010-9999-8888',주소장화:'안동시 새길 1'},
 {업체장화:'새업체',대표장화명:'홍길동',업체연락장화:'010-9999-8888',업체사업장장화:'안동시 새길 1'},
 {상호고무신:'새업체',대표자고무신:'홍길동',전화고무신:'010-9999-8888',소재고무신:'안동시 새길 1'},
 {supplierSneaker:'새업체',ownerSneaker:'홍길동',phoneSneaker:'010-9999-8888',addressSneaker:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierLoafer',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체운동화',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사구두',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierSandal',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체슬리퍼',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처샌들',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={sneaker:x};return x};
for(const [label,log] of [
 ['sneakerMap',{sneaker:{p1:base}}],['loaferArr',{loafer:[base]}],['운동화Map',{운동화:{p1:base}}],['구두Arr',{구두:[base]}],
 ['rowSneaker',[{sneaker:base,meta:{x:1}}]],['rowLoafer',[{loafer:base,meta:{x:1}}]],['row운동화',[{운동화:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleSneakerWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['sneakerJson',JSON.stringify({sneaker:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무구두','구두전','슬리퍼없음','무구두상태','구두전입니다','무구두 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 장화','장화 0만원','무구두','구두전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageLoafer','photoLoafer','fileLoafer','attachmentLoafer','사진고무신','이미지고무신','첨부고무신','사진운동화','첨부운동화']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['sneaker','loafer','sandal','운동화','구두','슬리퍼','샌들','장화']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidSneaker','trashLoafer','deletedSlipper','삭제운동화','삭제구두','취소슬리퍼']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
for(const k of ['접속야구화','인증스니커즈']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const w of ['야구화','스니커즈']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapSan '+w, s.id==='c1'&&paidOf(s)===100);
}

// 2군 신발 종류(테니스화·배드민턴화·볼링화·탁구화·클라이밍화·안전화·방한화·털신·꽃신·나막신): 프로브 문맥 안에서만 사용
for(const k of ['접속테니스화','인증배드민턴화','공유볼링화','매직탁구화','접속클라이밍화','인증안전화','loginClog','seedClog']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey2 '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['접속테니스화이름','테니스화이름','사진배드민턴화이름','clogName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey2 '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 테니스화 '+V,'인증 배드민턴화 '+V,'공유 볼링화 '+V]){
  const r=redactSecretsInText(t); chk('memoNum '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['테니스화 답사 일정 잡음','입금 배드민턴화 안내','볼링화 안내 문구','짚신 2명 인부 3명','테니스화 위치 확인']){
  chk('memoNormalNum '+t, redactSecretsInText(t)===t);
}
for(const f of ['입금테니스화','수금배드민턴화','결제볼링화','정산탁구화','receivedClog','paidClog']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSanNum '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMergeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{테니스화:100},{배드민턴화:100},{clog:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObjNum '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMergeNum '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 테니스화','테니스화 100만원','100만원 배드민턴화','배드민턴화: 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStrNum '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['입금클라이밍화','결제안전화']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinctNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const f of ['입금방한화','거래털신']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['입금꽃신','거래나막신']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdNum '+f, paidOf(M(cur,inc))===100);
}
for(const f of ['자금테니스화','돈배드민턴화']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMergeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSanNum '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['테니스화항목','배드민턴화기록']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMergeNum '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSanNum '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장테니스화','현장배드민턴화']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseIdNum '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSanNum '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const w of ['테니스화','배드민턴화','볼링화']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapSanNum '+w, s.id==='c1'&&paidOf(s)===100);
}
{
  const r=parseBackupText(JSON.stringify({탁구화:[caseObj]}));
  chk('backupWrapArrNum 탁구화', !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const s2=supplierFromBackup({업체테니스화:{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}},{name:'옛업체',account:'KEEP'});
  chk('supplierWrapNum 업체테니스화 -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.account==='KEEP'));
}
for(const [label,log] of [['테니스화Map',{테니스화:{p1:base}}],['배드민턴화Arr',{배드민턴화:[base]}]]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSanNum '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMergeNum '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무테니스화','테니스화전']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFillNum '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.notes==='중요메모');
}
for(const f of ['사진테니스화','첨부배드민턴화']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddrNum '+f, (M(cur,inc).photos||[]).length===2);
}
for(const raw of [{삭제테니스화:['c9']},{벗어던진배드민턴화:['c9']},{취소볼링화:['c9']}]){
  chk('delWrapNum '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMergeNum '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}

// 영문 2군 신발 종류 + 벗어둔/벗겨진 삭제 은유
for(const k of ['loginFlipflop','seedEspadrille','authMoccasin','magicMonkstrap','loginChelsea','seedChukka','authStiletto','loginWedge','seedKittenheel','magicHuarache','loginWellington']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyEn '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginFlipflopName','flipflopName','espadrilleName','pumpName','bootName','oxfordName','사진운동화이름','짚신이름']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKeyEn '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['login flipflop '+V,'auth espadrille '+V,'접속 짚신 '+V,'인증 장화 '+V]){
  const r=redactSecretsInText(t); chk('memoEn '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['운동화 선생님 답사 일정 잡음','짚신 인건비 안내 문구','장화 근무 일정 잡음','flipflop visit schedule note','입금 짚신 안내']){
  chk('memoNormalEn '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedFlipflop','paidEspadrille','depositMoccasin','settlementMonkstrap','receivedChelsea','paidChukka','receivedStiletto','paidWedge','receivedKittenheel','paidHuarache','receivedWellington']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSanEn '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMergeEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{flipflop:100},{espadrille:100},{moccasin:100},{monkstrap:100},{wellington:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObjEn '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMergeEn '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentFlipflop','depositEspadrille','입금스니커즈','거래워커']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupeEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinctEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const f of ['paymentFlipflopNote','depositWellington','입금러닝화','거래농구화']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupeEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentFlipflop','입금축구화','거래야구화']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdEn '+f, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsFlipflop','cashEspadrille','자금스니커즈','돈워커']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasEn '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSanEn '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['flipflopItems','espadrilleRows','스니커즈항목','워커기록']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasEn '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSanEn '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['siteFlipflop','projectEspadrille','현장스니커즈','공사워커']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseIdEn '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSanEn '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{slippedoffMoment:NEW},{벗겨진시점:NEW},{벗겨버린일시:NEW},{isSlippedoff:true},{slippedoff:true},{벗겨진:true},{status:'벗겨진'},{status:'벗겨버린완료'},{status:'slippedoff'},{벗겨진플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagRet '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagRetSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['slippedoffSiteHandle','벗겨진현장핸들','slippedoffFlipflop','벗겨진현장스니커즈']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseRet '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseRetProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidFlipflop:['c9']},{trashEspadrille:['c9']},{삭제스니커즈:['c9']},{벗겨진워커:['c9']}]){
  chk('delWrapEn '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMergeEn '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
for(const w of ['flipflop','espadrille','moccasin','monkstrap','wellington','스니커즈','워커','러닝화']){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const r=parseBackupText(JSON.stringify({cases:[{[w]:inner}]}));
  chk('caseWrapEn '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const s3=sanitizeStoredCase({[w]:inner});
  chk('caseWrapSanEn '+w, s3.id==='c1'&&paidOf(s3)===100);
  const r2=parseBackupText(JSON.stringify({[w]:[inner]}));
  chk('backupWrapEn '+w, !!(r2&&r2.rawCases.length===1&&paidOf(sanitizeStoredCase(r2.rawCases[0]))===100));
}
for(const [w,pub] of [['supplierFlipflop',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],['업체스니커즈',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}]]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrapEn '+w, !!(s2&&s2.name==='새업체'&&s2.account==='KEEP'));
}
for(const [label,log] of [['flipflopMap',{flipflop:{p1:base}}],['스니커즈Arr',{스니커즈:[base]}]]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerEn '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMergeEn '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const f of ['imageFlipflop','사진스니커즈','첨부워커']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddrEn '+f, (M(cur,inc).photos||[]).length===2);
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'운동화 답사 현장',notes:'장화 안내와 운동화 위치 확인, 짚신 2명 인부 3명'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('운동화 답사 현장')&&js.includes('장화 안내')&&js.includes('짚신 2명 인부 3명'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}

// 부분 매칭 경계: 구두샵·로퍼샵·sneakershop가 금액 문자열/메모/이름 칸을 깨지 않음
for(const amt of ['구두샵 100만원','100만원 구두샵','로퍼샵 100만원','100만원 로퍼샵','로퍼샵: 100만원','sneakershop 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtBoundary '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const t of ['구두샵 답사 일정 잡음','로퍼샵 안내 문구','sneakershop shop guide','입금 구두샵 안내']){
  chk('memoBoundary '+t, redactSecretsInText(t)===t);
}
for(const k of ['구두샵이름','로퍼샵이름','sneakershopName','loginSneakershopName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalBoundary '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}

// 신발·하이힐·babouche·sabot·creeper + 비밀 경계(구두샵·로퍼샵·sneakershop는 비밀 표지 아님)
for(const k of ['접속신발','인증하이힐','loginBabouche','seedSabot','authCreeper']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretBabouche '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['접속구두샵','접속로퍼샵','loginSneakershop','신발이름','sabotName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalBaboucheBoundary '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 신발 '+V,'login sabot '+V,'seed babouche '+V]){
  const r=redactSecretsInText(t); chk('memoBabouche '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const f of ['입금신발','receivedSabot','paidBabouche','입금하이힐']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtBabouche '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtBaboucheMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const w of ['신발','sabot','babouche','creeper']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapBabouche '+w, s.id==='c1'&&paidOf(s)===100);
  const r=parseBackupText(JSON.stringify({[w]:[caseObj]}));
  chk('backupWrapBabouche '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
}
for(const raw of [{삭제신발:['c9']},{벗어던진신발:['c9']},{voidSabot:['c9']}]){
  chk('delWrapBabouche '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
}

// 맨몸 shoe·shoe·신발 + 부분 매칭 경계(운동화샵·신발끈·sneakershop·shoehorn)
for(const k of ['loginShoe','seedShoe','authShoe','loginShoe','접속신발','인증신발']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretShoe '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginShoeName','shoeName','신발이름','접속운동화샵','접속신발끈','loginSneakershop','shoehornName','loginShoehornName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalShoeBoundary '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['login shoe '+V,'접속 신발 '+V,'login shoe '+V]){
  const r=redactSecretsInText(t); chk('memoShoe '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['운동화샵 안내 문구','신발끈 답사 일정 잡음','sneakershop guide','shoehorn guide','입금 신발끈 안내']){
  chk('memoShoeBoundary '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedShoe','paidShoe','입금신발','수금신발']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtShoe '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtShoeMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{shoe:100},{신발:100},{shoe:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtShoeObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 신발','신발 100만원','운동화샵 100만원','100만원 운동화샵','신발끈 100만원','100만원 신발끈','sneakershop 100만원','shoehorn 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtShoeStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const w of ['shoe','shoe','신발']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapShoe '+w, s.id==='c1'&&paidOf(s)===100);
  const r=parseBackupText(JSON.stringify({[w]:[caseObj]}));
  chk('backupWrapShoe '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
}
for(const raw of [{삭제신발:['c9']},{벗어던진신발:['c9']},{voidShoe:['c9']} ]){
  chk('delWrapShoe '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
}

// 신발장 경계: 신발(?!장) — 가구 어휘는 금액/메모/이름 칸을 깨지 않음
for(const amt of ['신발장 100만원','100만원 신발장','신발장: 100만원','shoecabinet 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtShoecabinet '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const t of ['신발장 답사 일정 잡음','입금 신발장 안내','shoecabinet guide']){
  chk('memoShoecabinet '+t, redactSecretsInText(t)===t);
}
for(const k of ['신발장이름','shoecabinetName','접속신발끈','loginShoehornName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalShoecabinet '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1692 저장·병합 축 ${n}개 통과`);
