// 전수 70차 저장·병합 축 회귀 (곤충·동물 어휘군, 기존 코드 grep 0건 확인):
// 비밀 키 새 접미사(loginButterfly·seedDragonfly·magicGrasshopper·
// authLadybug·접속나비·인증잠자리·공유메뚜기·매직무당벌레),
// 메모 표지(접속 나비·매직 무당벌레·인증 잠자리·login butterfly·
// magic grasshopper), 금액 칸·객체·문자열(receivedCocoon·grossBeehive·
// 입금번데기·입금둥지·{cocoon:100}·100만원 번데기·번데기 100만원·
// 둥지 100만원), 날짜·메모·id 칸(paymentAntenna·입금더듬이·입금날개·
// paymentNectar·입금꽃가루·입금꿀단지·paymentPaw·입금발자국),
// 목록 별칭(fundsButterfly·cashDragonfly·입금무당벌레·자금나비·
// butterflyItems·나비항목·나비기록), 현장 id 칸(현장발자국·sitePaw),
// 삭제 표시(탈피시점·탈피일시·isMolted·status 탈피), 삭제 현장 칸
// (탈피된현장핸들·moltedPaw·탈피현장발자국), 삭제 래퍼(voidButterfly·
// deletedDragonfly·삭제나비·탈피된잠자리), 래퍼(butterfly·dragonfly·
// grasshopper·ladybug·cocoon·beehive·나비·잠자리·메뚜기·무당벌레·
// 번데기·벌집), 업체 칸·래퍼(거래처번데기·상호둥지·supplierCocoon·
// supplierButterfly·업체나비), 기록 컨테이너({butterfly:{p1:입금}}·
// 여덟 겹 배열·여덟 겹 나비 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무나비·나비전·잠자리없음), 사진 주소 칸(imagePaw·
// 사진발자국·사진나비), 저장본 래퍼(voidButterfly·삭제나비),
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

for(const k of ['loginButterfly','seedButterfly','authButterfly','magicButterfly','loginDragonfly','seedDragonfly','authGrasshopper','loginLadybug','seedCocoon','magicCocoon','loginBeehive','authBeehive','credentialButterfly','sessionDragonfly',
 '접속나비','로그인나비','공유나비','인증나비','시드나비','매직나비','접속잠자리','인증잠자리','공유잠자리','접속메뚜기','인증메뚜기','접속무당벌레','공유무당벌레','인증무당벌레','접속번데기','매직번데기','공유벌집']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginButterflyName','authDragonflyName','접속나비이름','인증잠자리이름','butterflyName','나비이름','photoButterflyName','사진나비이름','loginBeehiveName','공유벌집이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 나비 '+V,'인증 잠자리 '+V,'공유 메뚜기 '+V,'매직 무당벌레 '+V,'접속 번데기 '+V,'login butterfly '+V,'seed dragonfly '+V,'auth grasshopper '+V,'magic ladybug '+V,'login cocoon '+V,'credential butterfly '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 나비 위치','매직 무당벌레 안내','login butterfly name','login dragonfly guide','인증 잠자리 안내','나비 도색 일정 잡음','입금 발자국 안내','번데기 안내 문구','잠자리 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedCocoon','paidCocoon','depositCocoon','settlementCocoon','cashCocoon','grossCocoon','receivedBeehive','paidBeehive','depositBeehive','settlementBeehive','receivedAnthill','paidAnthill',
 '입금번데기','수금번데기','받은번데기','결제번데기','정산번데기','현금번데기','입금둥지','수금둥지','결제개미집','정산개미집','입금개미집','거래개미집']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedCocoon:100},{입금번데기:100},{입금둥지:100},{cocoon:100},{beehive:100},{anthill:100},{번데기:100},{둥지:100},{개미집:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 번데기','번데기 100만원','번데기: 100만원','100만원 둥지','둥지 100만원','개미집 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidAntenna','depositAntenna','receivedAntenna','paymentAntenna','입금더듬이','수금더듬이','거래더듬이','결제더듬이',
 'paymentBurrow','depositBurrow','입금날개','거래날개']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['antenna',{antenna:OLD}],['더듬이',{더듬이:OLD}],['burrow',{burrow:OLD}],['날개',{날개:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentNectar','depositNectar','transferNectar','receiptNectar','입금꽃가루','결제꽃가루','거래꽃가루','수금꽃가루',
 'paymentNectarNote','depositNectarNote','입금꿀단지','거래꿀단지','paymentPollen','수금꿀단지']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentPaw','depositPaw','receiptPaw','transactionPaw','입금발자국','거래발자국','전표발자국','수금발자국']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['paw',{paw:'p1'}],['발자국',{발자국:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsButterfly','cashDragonfly','moneyGrasshopper','fundsLadybug',
 '자금나비','돈잠자리','현금메뚜기','입금무당벌레','수금번데기','거래벌집']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['butterflyItems','butterflyRows','dragonflyItems','나비항목','나비기록','번데기항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장발자국','공사발자국','작업발자국','sitePaw','projectPaw','jobPaw','casePaw']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{moltedMoment:NEW},{탈피시점:NEW},{탈피일시:NEW},
 {isMolted:true},{molted:true},
 {탈피:true},{status:'탈피'},{status:'탈피완료'},{status:'molted'},
 {탈피플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['moltedSiteHandle','moltedCasePaw',
 '탈피된현장핸들','탈피되어진현장핸들','탈피된현장별칭',
 'moltedPaw','탈피현장발자국','탈피된현장발자국']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidButterfly:['c9']},{cancelButterfly:['c9']},{trashDragonfly:['c9']},{removalGrasshopper:['c9']},{deletedLadybug:['c9']},
 {삭제나비:['c9']},{탈피된나비:['c9']},{삭제잠자리:['c9']},{탈피된잠자리:['c9']},{취소메뚜기:['c9']},{무효무당벌레:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['butterfly','dragonfly','grasshopper','ladybug','cocoon','beehive','나비','잠자리','메뚜기','무당벌레','번데기','벌집']){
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
 {거래처번데기:'새업체',대표번데기:'홍길동',연락번데기:'010-9999-8888',주소번데기:'안동시 새길 1'},
 {업체번데기:'새업체',대표번데기명:'홍길동',업체연락번데기:'010-9999-8888',업체사업장번데기:'안동시 새길 1'},
 {상호둥지:'새업체',대표자둥지:'홍길동',전화둥지:'010-9999-8888',소재둥지:'안동시 새길 1'},
 {supplierCocoon:'새업체',ownerCocoon:'홍길동',phoneCocoon:'010-9999-8888',addressCocoon:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierButterfly',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체나비',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사잠자리',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierDragonfly',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체메뚜기',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처무당벌레',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={butterfly:x};return x};
for(const [label,log] of [
 ['butterflyMap',{butterfly:{p1:base}}],['dragonflyArr',{dragonfly:[base]}],['나비Map',{나비:{p1:base}}],['잠자리Arr',{잠자리:[base]}],
 ['rowButterfly',[{butterfly:base,meta:{x:1}}]],['rowDragonfly',[{dragonfly:base,meta:{x:1}}]],['row나비',[{나비:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleButterflyWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['butterflyJson',JSON.stringify({butterfly:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무나비','나비전','잠자리없음','무나비상태','나비전입니다','무나비 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 번데기','번데기 0만원','무나비','나비전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imagePaw','photoPaw','filePaw','attachmentPaw','사진발자국','이미지발자국','첨부발자국','사진나비','첨부나비']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['butterfly','dragonfly','grasshopper','나비','잠자리','메뚜기','무당벌레','번데기']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidButterfly','trashDragonfly','deletedLadybug','삭제나비','삭제잠자리','취소메뚜기']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'나비 답사 현장',notes:'번데기 안내와 나비 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('나비 답사 현장')&&js.includes('번데기 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1222 저장·병합 축 ${n}개 통과`);
