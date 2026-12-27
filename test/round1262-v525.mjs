// 전수 74차 저장·병합 축 회귀 (화학·실험 어휘군, 기존 src grep 0건 확인:
// 비커·플라스크·시험관·피펫·뷰렛·촉매·시약·증류·침전·여과·승화·알칼리·
// 메니스커스·응고·발효·현미경·beaker·testtube·pipette·burette·catalyst·
// reagent·distillation·precipitate·filtration·sublimation·alkali·meniscus·
// solidified·fermentation·microscope; 적정·산도·중화·flask·용해는 기존
// 사용済라 제외):
// 비밀 키 새 접미사(loginBeaker·seedPipette·magicBurette·authCatalyst·
// 접속비커·인증피펫·공유뷰렛·매직촉매),
// 메모 표지(접속 비커·매직 촉매·인증 피펫·login beaker·magic burette),
// 금액 칸·객체·문자열(receivedDistillation·grossFiltration·입금증류·
// 입금여과·{distillation:100}·100만원 증류·증류 100만원·여과 100만원),
// 날짜·메모·id 칸(paymentSublimation·입금승화·입금발효·paymentAlkali·입금알칼리·
// 입금침전·paymentMeniscus·입금메니스커스),
// 목록 별칭(fundsBeaker·cashPipette·입금촉매·자금비커·beakerItems·비커항목·비커기록),
// 현장 id 칸(현장메니스커스·siteMeniscus),
// 삭제 표시(응고시점·응고일시·isSolidified·status 응고),
// 삭제 현장 칸(응고된현장핸들·solidifiedMeniscus·응고현장메니스커스),
// 삭제 래퍼(voidBeaker·deletedCatalyst·삭제비커·응고된피펫),
// 래퍼(beaker·pipette·burette·catalyst·reagent·testtube·비커·피펫·뷰렛·촉매·시험관·시약),
// 업체 칸·래퍼(거래처증류·상호여과·supplierDistillation·supplierBeaker·업체비커),
// 기록 컨테이너({beaker:{p1:입금}}·여덟 겹 배열·여덟 겹 비커 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무비커·비커전·피펫없음), 사진 주소 칸(imageMeniscus·사진메니스커스·사진비커),
// 저장본 래퍼(voidBeaker·삭제비커),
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

for(const k of ['loginBeaker','seedBeaker','authBeaker','magicBeaker','loginPipette','seedPipette','authBurette','loginCatalyst','seedDistillation','magicDistillation','loginFiltration','authFiltration','credentialBeaker','sessionPipette',
 '접속비커','로그인비커','공유비커','인증비커','시드비커','매직비커','접속피펫','인증피펫','공유피펫','접속뷰렛','인증뷰렛','접속촉매','공유촉매','인증촉매','접속증류','매직증류','공유여과']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginBeakerName','authPipetteName','접속비커이름','인증피펫이름','beakerName','비커이름','photoBeakerName','사진비커이름','loginFiltrationName','공유여과이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 비커 '+V,'인증 피펫 '+V,'공유 뷰렛 '+V,'매직 촉매 '+V,'접속 증류 '+V,'login beaker '+V,'seed pipette '+V,'auth burette '+V,'magic catalyst '+V,'login distillation '+V,'credential beaker '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 비커 위치','매직 촉매 안내','login beaker name','login pipette guide','인증 피펫 안내','비커 도색 일정 잡음','입금 메니스커스 안내','증류 안내 문구','피펫 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedDistillation','paidDistillation','depositDistillation','settlementDistillation','cashDistillation','grossDistillation','receivedFiltration','paidFiltration','depositFiltration','settlementFiltration','receivedMicroscope','paidMicroscope',
 '입금증류','수금증류','받은증류','결제증류','정산증류','현금증류','입금여과','수금여과','결제현미경','정산현미경','입금현미경','거래현미경']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedDistillation:100},{입금증류:100},{입금여과:100},{catalyst:100},{reagent:100},{testtube:100},{증류:100},{여과:100},{현미경:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 증류','증류 100만원','증류: 100만원','100만원 여과','여과 100만원','현미경 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidSublimation','depositSublimation','receivedSublimation','paymentSublimation','입금승화','수금승화','거래승화','결제승화',
 'paymentFermentation','depositFermentation','입금발효','거래발효']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['sublimation',{sublimation:OLD}],['승화',{승화:OLD}],['fermentation',{fermentation:OLD}],['발효',{발효:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentAlkali','depositAlkali','transferAlkali','receiptAlkali','입금알칼리','결제알칼리','거래알칼리','수금알칼리',
 'paymentAlkaliNote','depositAlkaliNote','입금침전','거래침전','paymentPrecipitate','수금침전']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentMeniscus','depositMeniscus','receiptMeniscus','transactionMeniscus','입금메니스커스','거래메니스커스','전표메니스커스','수금메니스커스']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['burette',{burette:'p1'}],['메니스커스',{메니스커스:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsBeaker','cashPipette','moneyBurette','fundsCatalyst',
 '자금비커','돈피펫','현금뷰렛','입금촉매','수금증류','거래여과']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['beakerItems','beakerRows','pipetteItems','비커항목','비커기록','증류항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장메니스커스','공사메니스커스','작업메니스커스','siteMeniscus','projectMeniscus','jobMeniscus','caseMeniscus']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{solidifiedMoment:NEW},{응고시점:NEW},{응고일시:NEW},
 {isSolidified:true},{solidified:true},
 {응고:true},{status:'응고'},{status:'응고완료'},{status:'solidified'},
 {응고플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['solidifiedSiteHandle','solidifiedCaseMeniscus',
 '응고된현장핸들','응고되어진현장핸들','응고된현장별칭',
 'solidifiedMeniscus','응고현장메니스커스','응고된현장메니스커스']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidBeaker:['c9']},{cancelBeaker:['c9']},{trashPipette:['c9']},{removalBurette:['c9']},{deletedCatalyst:['c9']},
 {삭제비커:['c9']},{응고된비커:['c9']},{삭제피펫:['c9']},{응고된피펫:['c9']},{취소뷰렛:['c9']},{무효촉매:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['beaker','pipette','burette','catalyst','reagent','testtube','비커','피펫','뷰렛','촉매','시험관','시약']){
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
 {거래처증류:'새업체',대표증류:'홍길동',연락증류:'010-9999-8888',주소증류:'안동시 새길 1'},
 {업체증류:'새업체',대표증류명:'홍길동',업체연락증류:'010-9999-8888',업체사업장증류:'안동시 새길 1'},
 {상호여과:'새업체',대표자여과:'홍길동',전화여과:'010-9999-8888',소재여과:'안동시 새길 1'},
 {supplierDistillation:'새업체',ownerDistillation:'홍길동',phoneDistillation:'010-9999-8888',addressDistillation:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierBeaker',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체비커',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사피펫',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierPipette',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체뷰렛',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처촉매',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={beaker:x};return x};
for(const [label,log] of [
 ['beakerMap',{beaker:{p1:base}}],['pipetteArr',{pipette:[base]}],['비커Map',{비커:{p1:base}}],['피펫Arr',{피펫:[base]}],
 ['rowBeaker',[{beaker:base,meta:{x:1}}]],['rowPipette',[{pipette:base,meta:{x:1}}]],['row비커',[{비커:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleBeakerWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['beakerJson',JSON.stringify({beaker:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무비커','비커전','피펫없음','무비커상태','비커전입니다','무비커 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 증류','증류 0만원','무비커','비커전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageMeniscus','photoMeniscus','fileMeniscus','attachmentMeniscus','사진메니스커스','이미지메니스커스','첨부메니스커스','사진비커','첨부비커']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['beaker','pipette','burette','비커','피펫','뷰렛','촉매','증류']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidBeaker','trashPipette','deletedCatalyst','삭제비커','삭제피펫','취소뷰렛']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'비커 답사 현장',notes:'증류 안내와 비커 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('비커 답사 현장')&&js.includes('증류 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1262 저장·병합 축 ${n}개 통과`);
