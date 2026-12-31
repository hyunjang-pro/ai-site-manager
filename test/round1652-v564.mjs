// 전수 113차 저장·병합 축 회귀 (숫자·도형 어휘군: 하나·둘·셋·넷·다섯·여섯·일곱·여덟·아홉·열·
// 동그라미·세모·네모·별모양·하트모양·마름모·타원·반원·사각형·삼각형·오각형·육각형·직사각형·정사각형·
// 부채꼴·사다리꼴·평행사변형·원형·타원형, circle·triangle·square·diamond·hexagon·pentagon·rectangle·
// semicircle·rhombus·octagon·squashed·뭉개진;
// 타원/반원/원형→원, 직사각형/정사각형→사각형, semicircle→circle, oval→removal 등 기존 어휘와
// 부분 매칭되는 단어와 숫자 단어(금액·수량 파싱 충돌 가능)는 이 프로브 문맥 안에서만 사용):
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

for(const k of ['loginCircle','seedCircle','authCircle','magicCircle','loginTriangle','seedTriangle','authSquare','loginDiamond','seedHexagon','magicHexagon','loginPentagon','authPentagon','credentialCircle','sessionTriangle','loginRhombus','authOctagon',
 '접속동그라미','로그인동그라미','공유동그라미','인증동그라미','시드동그라미','매직동그라미','접속세모','인증세모','공유세모','접속네모','인증네모','접속별모양','공유별모양','인증별모양','접속마름모','매직하트모양','공유평행사변형','접속타원','인증반원']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginCircleName','authTriangleName','접속동그라미이름','인증세모이름','circleName','동그라미이름','photoCircleName','사진동그라미이름','loginPentagonName','공유사각형이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 동그라미 '+V,'인증 세모 '+V,'공유 네모 '+V,'매직 별모양 '+V,'접속 마름모 '+V,'login circle '+V,'seed triangle '+V,'auth square '+V,'magic diamond '+V,'login hexagon '+V,'credential circle '+V,'login semicircle '+V,'접속 정사각형 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 동그라미 위치','매직 별모양 안내','login circle name','login triangle guide','인증 세모 안내','동그라미 비치 일정 잡음','입금 삼각형 안내','사각형 안내 문구','세모 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedCircle','paidCircle','depositCircle','settlementCircle','cashCircle','grossCircle','receivedTriangle','paidTriangle','grossTriangle','settlementTriangle','receivedSquare','paidSquare',
 '입금사각형','수금사각형','받은사각형','결제사각형','정산사각형','현금사각형','입금삼각형','수금삼각형','결제오각형','정산오각형','입금오각형','거래사다리꼴']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedCircle:100},{입금사각형:100},{입금삼각형:100},{diamond:100},{hexagon:100},{pentagon:100},{사각형:100},{삼각형:100},{오각형:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 사각형','사각형 100만원','사각형: 100만원','100만원 삼각형','삼각형 100만원','오각형 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidDiamond','depositDiamond','receivedDiamond','paymentDiamond','입금육각형','수금육각형','거래육각형','결제육각형',
 'paymentHexagon','depositHexagon','입금마름모','거래마름모']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['diamond',{diamond:OLD}],['육각형',{육각형:OLD}],['hexagon',{hexagon:OLD}],['마름모',{마름모:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentPentagon','depositPentagon','transferPentagon','receiptPentagon','입금직사각형','결제직사각형','거래직사각형','수금직사각형',
 'paymentPentagonNote','depositPentagonNote','입금사각형','거래사각형','paymentRectangle','수금사각형']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentTriangle','depositTriangle','receiptTriangle','transactionTriangle','입금삼각형','거래부채꼴','전표삼각형','수금삼각형']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['triangle',{triangle:'p1'}],['삼각형',{삼각형:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsCircle','cashTriangle','moneySquare','fundsDiamond',
 '자금동그라미','돈세모','현금네모','입금별모양','수금사각형','거래삼각형']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['circleItems','circleRows','triangleItems','동그라미항목','동그라미기록','사각형항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장삼각형','공사삼각형','작업삼각형','siteTriangle','projectTriangle','jobTriangle','caseTriangle']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{squashedMoment:NEW},{뭉개진시점:NEW},{뭉개진일시:NEW},
 {isSquashed:true},{squashed:true},{isSquashedout:true},
 {뭉개진:true},{status:'뭉개진'},{status:'뭉개진완료'},{status:'squashed'},{status:'squashedout'},
 {뭉개진플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['squashedSiteHandle','squashedCaseTriangle',
 '뭉개져버린현장핸들','뭉개져있는현장핸들','뭉개진현장별칭',
 'squashedTriangle','뭉개진현장삼각형','뭉개져버린현장삼각형','뭉개져있는현장삼각형']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidCircle:['c9']},{cancelCircle:['c9']},{trashTriangle:['c9']},{removalSquare:['c9']},{deletedDiamond:['c9']},
 {삭제동그라미:['c9']},{뭉개져버린동그라미:['c9']},{삭제세모:['c9']},{뭉개져버린세모:['c9']},{취소네모:['c9']},{무효별모양:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['circle','triangle','square','diamond','hexagon','pentagon','rectangle','semicircle','동그라미','세모','네모','별모양','오각형','육각형','직사각형','마름모']){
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
 {거래처사각형:'새업체',대표사각형:'홍길동',연락사각형:'010-9999-8888',주소사각형:'안동시 새길 1'},
 {업체사각형:'새업체',대표사각형명:'홍길동',업체연락사각형:'010-9999-8888',업체사업장사각형:'안동시 새길 1'},
 {상호삼각형:'새업체',대표자삼각형:'홍길동',전화삼각형:'010-9999-8888',소재삼각형:'안동시 새길 1'},
 {supplierCircle:'새업체',ownerCircle:'홍길동',phoneCircle:'010-9999-8888',addressCircle:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierTriangle',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체동그라미',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사세모',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierSquare',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체네모',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처별모양',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={circle:x};return x};
for(const [label,log] of [
 ['circleMap',{circle:{p1:base}}],['triangleArr',{triangle:[base]}],['동그라미Map',{동그라미:{p1:base}}],['세모Arr',{세모:[base]}],
 ['rowCircle',[{circle:base,meta:{x:1}}]],['rowTriangle',[{triangle:base,meta:{x:1}}]],['row동그라미',[{동그라미:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleCircleWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['circleJson',JSON.stringify({circle:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무세모','세모전','네모없음','무세모상태','세모전입니다','무세모 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 사각형','사각형 0만원','무세모','세모전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageTriangle','photoTriangle','fileTriangle','attachmentTriangle','사진삼각형','이미지삼각형','첨부삼각형','사진동그라미','첨부동그라미']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['circle','triangle','square','동그라미','세모','네모','별모양','사각형']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidCircle','trashTriangle','deletedDiamond','삭제동그라미','삭제세모','취소네모']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
for(const k of ['접속원형','인증타원형']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const w of ['원형','타원형']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapSan '+w, s.id==='c1'&&paidOf(s)===100);
}

// 숫자 단어: 금액·수량 파싱과 충돌 가능하므로 프로브 문맥(비밀 접두·금액 칸 접미·래퍼 키 등) 안에서만 사용
for(const k of ['접속하나','인증둘','공유셋','매직넷','접속다섯','인증여섯','loginOval','seedOval']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyNum '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['접속하나이름','하나이름','사진둘이름','ovalName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKeyNum '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 하나 '+V,'인증 둘 '+V,'공유 셋 '+V]){
  const r=redactSecretsInText(t); chk('memoNum '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['하나 답사 일정 잡음','입금 둘 안내','셋 안내 문구','자재 둘 인부 셋','하나 위치 확인']){
  chk('memoNormalNum '+t, redactSecretsInText(t)===t);
}
for(const f of ['입금하나','수금둘','결제셋','정산넷','receivedOval','paidOval']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSanNum '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMergeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{하나:100},{둘:100},{oval:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObjNum '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMergeNum '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 하나','하나 100만원','100만원 둘','둘: 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStrNum '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['입금다섯','결제여섯']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinctNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const f of ['입금일곱','거래여덟']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['입금아홉','거래열']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdNum '+f, paidOf(M(cur,inc))===100);
}
for(const f of ['자금하나','돈둘']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMergeNum '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSanNum '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['하나항목','둘기록']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMergeNum '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSanNum '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장하나','현장둘']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseIdNum '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSanNum '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const w of ['하나','둘','셋']){
  const s=sanitizeStoredCase({[w]:{id:'c1',title:'A',paymentsLog:[base]}});
  chk('caseWrapSanNum '+w, s.id==='c1'&&paidOf(s)===100);
}
{
  const r=parseBackupText(JSON.stringify({넷:[caseObj]}));
  chk('backupWrapArrNum 넷', !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const s2=supplierFromBackup({업체하나:{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}},{name:'옛업체',account:'KEEP'});
  chk('supplierWrapNum 업체하나 -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.account==='KEEP'));
}
for(const [label,log] of [['하나Map',{하나:{p1:base}}],['둘Arr',{둘:[base]}]]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSanNum '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMergeNum '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무하나','하나전']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFillNum '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.notes==='중요메모');
}
for(const f of ['사진하나','첨부둘']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddrNum '+f, (M(cur,inc).photos||[]).length===2);
}
for(const raw of [{삭제하나:['c9']},{뭉개져버린둘:['c9']},{취소셋:['c9']}]){
  chk('delWrapNum '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMergeNum '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'동그라미 답사 현장',notes:'사각형 안내와 동그라미 위치 확인, 자재 둘 인부 셋'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('동그라미 답사 현장')&&js.includes('사각형 안내')&&js.includes('자재 둘 인부 셋'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1652 저장·병합 축 ${n}개 통과`);
