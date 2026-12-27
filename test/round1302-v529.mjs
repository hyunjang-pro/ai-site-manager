// 전수 78차 저장·병합 축 회귀 (문구·사무용품 은유 어휘군, 기존 src grep 0건 확인:
// 연필·지우개·스테이플러·포스트잇·가위·형광펜·볼펜·샤프·만년필·압정·책갈피·크레파스·필통·사인펜·네임펜·
// pencil·eraser·stapler·paperclip·highlighter·ruler·scissors·glue·tape·ballpoint·
// fountain·thumbtack·bookmark·crayon·notepad;
// 클립·테이프·스탬프·자·풀·sticky·stamp는 src 기존 사용이라 제외):
// 비밀 키 새 접미사(loginPencil·seedEraser·magicStapler·authPaperclip·
// 접속연필·인증지우개·공유스테이플러·매직포스트잇),
// 메모 표지(접속 연필·매직 포스트잇·인증 지우개·login pencil·magic stapler),
// 금액 칸·객체·문자열(receivedScissors·grossGlue·입금볼펜·
// 입금샤프·{paperclip:100}·100만원 볼펜·볼펜 100만원·샤프 100만원),
// 날짜·메모·id 칸(paymentBallpoint·입금압정·입금책갈피·paymentThumbtack·입금크레파스·
// 입금필통·paymentCrayon·입금사인펜),
// 목록 별칭(fundsPencil·cashEraser·입금포스트잇·자금연필·pencilItems·연필항목·연필기록),
// 현장 id 칸(현장사인펜·siteCrayon),
// 삭제 표시(네임펜시점·네임펜일시·isNotepad·status 네임펜),
// 삭제 현장 칸(네임펜된현장핸들·notepadCrayon·네임펜현장사인펜),
// 삭제 래퍼(voidPencil·deletedPaperclip·삭제연필·네임펜된지우개),
// 래퍼(pencil·eraser·stapler·paperclip·highlighter·ruler·연필·지우개·스테이플러·포스트잇·형광펜·가위),
// 업체 칸·래퍼(거래처볼펜·상호샤프·supplierScissors·supplierPencil·업체연필),
// 기록 컨테이너({pencil:{p1:입금}}·여덟 겹 배열·여덟 겹 연필 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무연필·연필전·지우개없음), 사진 주소 칸(imageCrayon·사진사인펜·사진연필),
// 저장본 래퍼(voidPencil·삭제연필),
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

for(const k of ['loginPencil','seedPencil','authPencil','magicPencil','loginEraser','seedEraser','authStapler','loginPaperclip','seedScissors','magicScissors','loginGlue','authGlue','credentialPencil','sessionEraser',
 '접속연필','로그인연필','공유연필','인증연필','시드연필','매직연필','접속지우개','인증지우개','공유지우개','접속스테이플러','인증스테이플러','접속포스트잇','공유포스트잇','인증포스트잇','접속볼펜','매직볼펜','공유샤프']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginPencilName','authEraserName','접속연필이름','인증지우개이름','pencilName','연필이름','photoPencilName','사진연필이름','loginGlueName','공유샤프이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 연필 '+V,'인증 지우개 '+V,'공유 스테이플러 '+V,'매직 포스트잇 '+V,'접속 볼펜 '+V,'login pencil '+V,'seed eraser '+V,'auth stapler '+V,'magic paperclip '+V,'login scissors '+V,'credential pencil '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 연필 위치','매직 포스트잇 안내','login pencil name','login eraser guide','인증 지우개 안내','연필 도색 일정 잡음','입금 사인펜 안내','볼펜 안내 문구','지우개 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedScissors','paidScissors','depositScissors','settlementScissors','cashScissors','grossScissors','receivedGlue','paidGlue','depositGlue','settlementGlue','receivedTape','paidTape',
 '입금볼펜','수금볼펜','받은볼펜','결제볼펜','정산볼펜','현금볼펜','입금샤프','수금샤프','결제만년필','정산만년필','입금만년필','거래만년필']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedScissors:100},{입금볼펜:100},{입금샤프:100},{paperclip:100},{highlighter:100},{ruler:100},{볼펜:100},{샤프:100},{만년필:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 볼펜','볼펜 100만원','볼펜: 100만원','100만원 샤프','샤프 100만원','만년필 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidBallpoint','depositBallpoint','receivedBallpoint','paymentBallpoint','입금압정','수금압정','거래압정','결제압정',
 'paymentFountain','depositFountain','입금책갈피','거래책갈피']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['ballpoint',{ballpoint:OLD}],['압정',{압정:OLD}],['fountain',{fountain:OLD}],['책갈피',{책갈피:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentThumbtack','depositThumbtack','transferThumbtack','receiptThumbtack','입금크레파스','결제크레파스','거래크레파스','수금크레파스',
 'paymentThumbtackNote','depositThumbtackNote','입금필통','거래필통','paymentBookmark','수금필통']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentCrayon','depositCrayon','receiptCrayon','transactionCrayon','입금사인펜','거래사인펜','전표사인펜','수금사인펜']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['stapler',{stapler:'p1'}],['사인펜',{사인펜:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsPencil','cashEraser','moneyStapler','fundsPaperclip',
 '자금연필','돈지우개','현금스테이플러','입금포스트잇','수금볼펜','거래샤프']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['pencilItems','pencilRows','eraserItems','연필항목','연필기록','볼펜항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장사인펜','공사사인펜','작업사인펜','siteCrayon','projectCrayon','jobCrayon','caseCrayon']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{notepadMoment:NEW},{네임펜시점:NEW},{네임펜일시:NEW},
 {isNotepad:true},{notepad:true},
 {네임펜:true},{status:'네임펜'},{status:'네임펜완료'},{status:'notepad'},
 {네임펜플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['notepadSiteHandle','notepadCaseCrayon',
 '네임펜된현장핸들','네임펜되어진현장핸들','네임펜된현장별칭',
 'notepadCrayon','네임펜현장사인펜','네임펜된현장사인펜']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidPencil:['c9']},{cancelPencil:['c9']},{trashEraser:['c9']},{removalStapler:['c9']},{deletedPaperclip:['c9']},
 {삭제연필:['c9']},{네임펜된연필:['c9']},{삭제지우개:['c9']},{네임펜된지우개:['c9']},{취소스테이플러:['c9']},{무효포스트잇:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['pencil','eraser','stapler','paperclip','highlighter','ruler','연필','지우개','스테이플러','포스트잇','형광펜','가위']){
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
 {거래처볼펜:'새업체',대표볼펜:'홍길동',연락볼펜:'010-9999-8888',주소볼펜:'안동시 새길 1'},
 {업체볼펜:'새업체',대표볼펜명:'홍길동',업체연락볼펜:'010-9999-8888',업체사업장볼펜:'안동시 새길 1'},
 {상호샤프:'새업체',대표자샤프:'홍길동',전화샤프:'010-9999-8888',소재샤프:'안동시 새길 1'},
 {supplierScissors:'새업체',ownerScissors:'홍길동',phoneScissors:'010-9999-8888',addressScissors:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierPencil',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체연필',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사지우개',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierEraser',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체스테이플러',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처포스트잇',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={pencil:x};return x};
for(const [label,log] of [
 ['pencilMap',{pencil:{p1:base}}],['eraserArr',{eraser:[base]}],['연필Map',{연필:{p1:base}}],['지우개Arr',{지우개:[base]}],
 ['rowPencil',[{pencil:base,meta:{x:1}}]],['rowEraser',[{eraser:base,meta:{x:1}}]],['row연필',[{연필:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octuplePencilWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['pencilJson',JSON.stringify({pencil:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무연필','연필전','지우개없음','무연필상태','연필전입니다','무연필 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 볼펜','볼펜 0만원','무연필','연필전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageCrayon','photoCrayon','fileCrayon','attachmentCrayon','사진사인펜','이미지사인펜','첨부사인펜','사진연필','첨부연필']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['pencil','eraser','stapler','연필','지우개','스테이플러','포스트잇','볼펜']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidPencil','trashEraser','deletedPaperclip','삭제연필','삭제지우개','취소스테이플러']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'연필 답사 현장',notes:'볼펜 안내와 연필 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('연필 답사 현장')&&js.includes('볼펜 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1302 저장·병합 축 ${n}개 통과`);
