// 전수 102차 저장·병합 축 회귀 (화장품·미용 은유 어휘군, 기존 src/ 전체 grep 0건 확인:
// 립스틱·마스카라·아이섀도·블러셔·파운데이션·립글로스·매니큐어·뷰러·속눈썹·퍼프·
// 번진·닦아낸·lipstick·mascara·blusher·foundation·lipgloss·manicure·rouge·
// powderpuff·lashcurler·wipedoff·smudged
// (화장실·향수·파우더·화장솜 등 src 기존 사용어/부분문자열은 제외)):
// 비밀 키·메모 표지·금액/날짜/메모/id 칸·목록 별칭·현장 id·삭제 표시·래퍼·업체 칸·
// 기록 컨테이너·자리표시자·사진 주소 칸·저장본 래퍼 프로브와
// 정상 보존(이름 칸·서술 메모·업체 계좌 보존+백업 제외) 오탐 확인.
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

for(const k of ['loginLipstick','seedLipstick','authLipstick','magicLipstick','loginMascara','seedMascara','authBlusher','loginFoundation','seedLipgloss','magicLipgloss','loginManicure','authManicure','credentialLipstick','sessionMascara','loginPowderpuff','authLashcurler',
 '접속립스틱','로그인립스틱','공유립스틱','인증립스틱','시드립스틱','매직립스틱','접속마스카라','인증마스카라','공유마스카라','접속아이섀도','인증아이섀도','접속블러셔','공유블러셔','인증블러셔','접속뷰러','매직뷰러','공유속눈썹','접속퍼프','인증매니큐어']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginLipstickName','authMascaraName','접속립스틱이름','인증마스카라이름','lipstickName','립스틱이름','photoLipstickName','사진립스틱이름','loginManicureName','공유속눈썹이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 립스틱 '+V,'인증 마스카라 '+V,'공유 아이섀도 '+V,'매직 블러셔 '+V,'접속 뷰러 '+V,'login lipstick '+V,'seed mascara '+V,'auth blusher '+V,'magic foundation '+V,'login lipgloss '+V,'credential lipstick '+V,'login powderpuff '+V,'접속 퍼프 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 립스틱 위치','매직 블러셔 안내','login lipstick name','login mascara guide','인증 마스카라 안내','립스틱 비치 일정 잡음','입금 퍼프 안내','속눈썹 안내 문구','마스카라 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedLipstick','paidLipstick','depositLipstick','settlementLipstick','cashLipstick','grossLipstick','receivedMascara','paidMascara','grossMascara','settlementMascara','receivedBlusher','paidBlusher',
 '입금속눈썹','수금속눈썹','받은속눈썹','결제속눈썹','정산속눈썹','현금속눈썹','입금퍼프','수금퍼프','결제파운데이션','정산파운데이션','입금파운데이션','거래파운데이션']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedLipstick:100},{입금속눈썹:100},{입금퍼프:100},{foundation:100},{lipgloss:100},{manicure:100},{속눈썹:100},{퍼프:100},{파운데이션:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 속눈썹','속눈썹 100만원','속눈썹: 100만원','100만원 퍼프','퍼프 100만원','파운데이션 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidFoundation','depositFoundation','receivedFoundation','paymentFoundation','입금립글로스','수금립글로스','거래립글로스','결제립글로스',
 'paymentLipgloss','depositLipgloss','입금뷰러','거래뷰러']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['foundation',{foundation:OLD}],['립글로스',{립글로스:OLD}],['lipgloss',{lipgloss:OLD}],['뷰러',{뷰러:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentManicure','depositManicure','transferManicure','receiptManicure','입금매니큐어','결제매니큐어','거래매니큐어','수금매니큐어',
 'paymentManicureNote','depositManicureNote','입금속눈썹','거래속눈썹','paymentRouge','수금속눈썹']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentMascara','depositMascara','receiptMascara','transactionMascara','입금퍼프','거래퍼프','전표퍼프','수금퍼프']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['mascara',{mascara:'p1'}],['퍼프',{퍼프:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsLipstick','cashMascara','moneyBlusher','fundsFoundation',
 '자금립스틱','돈마스카라','현금아이섀도','입금블러셔','수금속눈썹','거래퍼프']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['lipstickItems','lipstickRows','mascaraItems','립스틱항목','립스틱기록','속눈썹항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장퍼프','공사퍼프','작업퍼프','siteMascara','projectMascara','jobMascara','caseMascara']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{wipedoffMoment:NEW},{번진시점:NEW},{번진일시:NEW},
 {isWipedoff:true},{wipedoff:true},{isSmudged:true},
 {번진:true},{status:'번진'},{status:'번진완료'},{status:'wipedoff'},{status:'smudged'},
 {번진플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['wipedoffSiteHandle','wipedoffCaseMascara',
 '번진된현장핸들','번진되어진현장핸들','번진현장별칭',
 'wipedoffMascara','번진현장퍼프','번진된현장퍼프','닦아낸현장퍼프']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidLipstick:['c9']},{cancelLipstick:['c9']},{trashMascara:['c9']},{removalBlusher:['c9']},{deletedFoundation:['c9']},
 {삭제립스틱:['c9']},{번진된립스틱:['c9']},{삭제마스카라:['c9']},{번진된마스카라:['c9']},{취소아이섀도:['c9']},{무효블러셔:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['lipstick','mascara','blusher','foundation','lipgloss','manicure','rouge','powderpuff','립스틱','마스카라','아이섀도','블러셔','파운데이션','립글로스','매니큐어','뷰러']){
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
 {거래처속눈썹:'새업체',대표속눈썹:'홍길동',연락속눈썹:'010-9999-8888',주소속눈썹:'안동시 새길 1'},
 {업체속눈썹:'새업체',대표속눈썹명:'홍길동',업체연락속눈썹:'010-9999-8888',업체사업장속눈썹:'안동시 새길 1'},
 {상호퍼프:'새업체',대표자퍼프:'홍길동',전화퍼프:'010-9999-8888',소재퍼프:'안동시 새길 1'},
 {supplierLipstick:'새업체',ownerLipstick:'홍길동',phoneLipstick:'010-9999-8888',addressLipstick:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierMascara',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체립스틱',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사마스카라',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierBlusher',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체아이섀도',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처블러셔',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={lipstick:x};return x};
for(const [label,log] of [
 ['lipstickMap',{lipstick:{p1:base}}],['mascaraArr',{mascara:[base]}],['립스틱Map',{립스틱:{p1:base}}],['마스카라Arr',{마스카라:[base]}],
 ['rowLipstick',[{lipstick:base,meta:{x:1}}]],['rowMascara',[{mascara:base,meta:{x:1}}]],['row립스틱',[{립스틱:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleLipstickWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['lipstickJson',JSON.stringify({lipstick:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무마스카라','마스카라전','아이섀도없음','무마스카라상태','마스카라전입니다','무마스카라 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 속눈썹','속눈썹 0만원','무마스카라','마스카라전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageMascara','photoMascara','fileMascara','attachmentMascara','사진퍼프','이미지퍼프','첨부퍼프','사진립스틱','첨부립스틱']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['lipstick','mascara','blusher','립스틱','마스카라','아이섀도','블러셔','속눈썹']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidLipstick','trashMascara','deletedFoundation','삭제립스틱','삭제마스카라','취소아이섀도']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'립스틱 답사 현장',notes:'속눈썹 안내와 립스틱 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('립스틱 답사 현장')&&js.includes('속눈썹 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1542 저장·병합 축 ${n}개 통과`);
