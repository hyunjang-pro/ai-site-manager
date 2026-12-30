// 전수 109차 저장·병합 축 회귀 (고생물·화석 어휘군, 기존 src/ 전체 grep 0건 확인:
// 공룡·화석·암모나이트·삼엽충·매머드·티라노사우루스·트리케라톱스·스테고사우루스·브라키오사우루스·벨로시랩터·
// 멸종한·화석화된·dinosaur·fossil·ammonite·trilobite·mammoth·tyrannosaurus·
// triceratops·stegosaurus·brachiosaurus·fossilized·fossilised
// (extinct는 src 기존 extinction/extinguished와 겹쳐 제외)):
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

for(const k of ['loginDinosaur','seedDinosaur','authDinosaur','magicDinosaur','loginFossil','seedFossil','authAmmonite','loginTrilobite','seedMammoth','magicMammoth','loginTyrannosaurus','authTyrannosaurus','credentialDinosaur','sessionFossil','loginStegosaurus','authBrachiosaurus',
 '접속공룡','로그인공룡','공유공룡','인증공룡','시드공룡','매직공룡','접속화석','인증화석','공유화석','접속암모나이트','인증암모나이트','접속삼엽충','공유삼엽충','인증삼엽충','접속스테고사우루스','매직스테고사우루스','공유브라키오사우루스','접속벨로시랩터','인증트리케라톱스']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginDinosaurName','authFossilName','접속공룡이름','인증화석이름','dinosaurName','공룡이름','photoDinosaurName','사진공룡이름','loginTyrannosaurusName','공유브라키오사우루스이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 공룡 '+V,'인증 화석 '+V,'공유 암모나이트 '+V,'매직 삼엽충 '+V,'접속 스테고사우루스 '+V,'login dinosaur '+V,'seed fossil '+V,'auth ammonite '+V,'magic trilobite '+V,'login mammoth '+V,'credential dinosaur '+V,'login stegosaurus '+V,'접속 벨로시랩터 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 공룡 위치','매직 삼엽충 안내','login dinosaur name','login fossil guide','인증 화석 안내','공룡 비치 일정 잡음','입금 벨로시랩터 안내','브라키오사우루스 안내 문구','화석 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedDinosaur','paidDinosaur','depositDinosaur','settlementDinosaur','cashDinosaur','grossDinosaur','receivedFossil','paidFossil','grossFossil','settlementFossil','receivedAmmonite','paidAmmonite',
 '입금브라키오사우루스','수금브라키오사우루스','받은브라키오사우루스','결제브라키오사우루스','정산브라키오사우루스','현금브라키오사우루스','입금벨로시랩터','수금벨로시랩터','결제매머드','정산매머드','입금매머드','거래매머드']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedDinosaur:100},{입금브라키오사우루스:100},{입금벨로시랩터:100},{trilobite:100},{mammoth:100},{tyrannosaurus:100},{브라키오사우루스:100},{벨로시랩터:100},{매머드:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 브라키오사우루스','브라키오사우루스 100만원','브라키오사우루스: 100만원','100만원 벨로시랩터','벨로시랩터 100만원','매머드 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidTrilobite','depositTrilobite','receivedTrilobite','paymentTrilobite','입금티라노사우루스','수금티라노사우루스','거래티라노사우루스','결제티라노사우루스',
 'paymentMammoth','depositMammoth','입금스테고사우루스','거래스테고사우루스']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['trilobite',{trilobite:OLD}],['티라노사우루스',{티라노사우루스:OLD}],['mammoth',{mammoth:OLD}],['스테고사우루스',{스테고사우루스:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentTyrannosaurus','depositTyrannosaurus','transferTyrannosaurus','receiptTyrannosaurus','입금트리케라톱스','결제트리케라톱스','거래트리케라톱스','수금트리케라톱스',
 'paymentTyrannosaurusNote','depositTyrannosaurusNote','입금브라키오사우루스','거래브라키오사우루스','paymentTriceratops','수금브라키오사우루스']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentFossil','depositFossil','receiptFossil','transactionFossil','입금벨로시랩터','거래벨로시랩터','전표벨로시랩터','수금벨로시랩터']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['fossil',{fossil:'p1'}],['벨로시랩터',{벨로시랩터:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsDinosaur','cashFossil','moneyAmmonite','fundsTrilobite',
 '자금공룡','돈화석','현금암모나이트','입금삼엽충','수금브라키오사우루스','거래벨로시랩터']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['dinosaurItems','dinosaurRows','fossilItems','공룡항목','공룡기록','브라키오사우루스항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장벨로시랩터','공사벨로시랩터','작업벨로시랩터','siteFossil','projectFossil','jobFossil','caseFossil']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{fossilizedMoment:NEW},{멸종한시점:NEW},{멸종한일시:NEW},
 {isFossilized:true},{fossilized:true},{isFossilised:true},
 {멸종한:true},{status:'멸종한'},{status:'멸종한완료'},{status:'fossilized'},{status:'fossilised'},
 {멸종한플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['fossilizedSiteHandle','fossilizedCaseFossil',
 '멸종한된현장핸들','멸종한되어진현장핸들','멸종한현장별칭',
 'fossilizedFossil','멸종한현장벨로시랩터','멸종한된현장벨로시랩터','화석화된현장벨로시랩터']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidDinosaur:['c9']},{cancelDinosaur:['c9']},{trashFossil:['c9']},{removalAmmonite:['c9']},{deletedTrilobite:['c9']},
 {삭제공룡:['c9']},{멸종한된공룡:['c9']},{삭제화석:['c9']},{멸종한된화석:['c9']},{취소암모나이트:['c9']},{무효삼엽충:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['dinosaur','fossil','ammonite','trilobite','mammoth','tyrannosaurus','triceratops','stegosaurus','공룡','화석','암모나이트','삼엽충','매머드','티라노사우루스','트리케라톱스','스테고사우루스']){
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
 {거래처브라키오사우루스:'새업체',대표브라키오사우루스:'홍길동',연락브라키오사우루스:'010-9999-8888',주소브라키오사우루스:'안동시 새길 1'},
 {업체브라키오사우루스:'새업체',대표브라키오사우루스명:'홍길동',업체연락브라키오사우루스:'010-9999-8888',업체사업장브라키오사우루스:'안동시 새길 1'},
 {상호벨로시랩터:'새업체',대표자벨로시랩터:'홍길동',전화벨로시랩터:'010-9999-8888',소재벨로시랩터:'안동시 새길 1'},
 {supplierDinosaur:'새업체',ownerDinosaur:'홍길동',phoneDinosaur:'010-9999-8888',addressDinosaur:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierFossil',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체공룡',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사화석',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierAmmonite',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체암모나이트',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처삼엽충',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={dinosaur:x};return x};
for(const [label,log] of [
 ['dinosaurMap',{dinosaur:{p1:base}}],['fossilArr',{fossil:[base]}],['공룡Map',{공룡:{p1:base}}],['화석Arr',{화석:[base]}],
 ['rowDinosaur',[{dinosaur:base,meta:{x:1}}]],['rowFossil',[{fossil:base,meta:{x:1}}]],['row공룡',[{공룡:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleDinosaurWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['dinosaurJson',JSON.stringify({dinosaur:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무화석','화석전','암모나이트없음','무화석상태','화석전입니다','무화석 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 브라키오사우루스','브라키오사우루스 0만원','무화석','화석전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageFossil','photoFossil','fileFossil','attachmentFossil','사진벨로시랩터','이미지벨로시랩터','첨부벨로시랩터','사진공룡','첨부공룡']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['dinosaur','fossil','ammonite','공룡','화석','암모나이트','삼엽충','브라키오사우루스']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidDinosaur','trashFossil','deletedTrilobite','삭제공룡','삭제화석','취소암모나이트']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'공룡 답사 현장',notes:'브라키오사우루스 안내와 공룡 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('공룡 답사 현장')&&js.includes('브라키오사우루스 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1612 저장·병합 축 ${n}개 통과`);
