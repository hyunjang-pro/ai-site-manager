// 전수 96차 저장·병합 축 회귀 (서커스·마술 은유 어휘군, 기존 src/ 전체 grep 0건 확인:
// 서커스·마술·광대·저글링·텀블링·공중그네·링마스터·저글러·요술·환술·외발자전거·줄타기·
// 불쇼·일루전·탈출쇼·곡예사·낙하·circus·magician·juggler·trapeze·clown·illusion·
// ringmaster·unicycle·tightrope·acrobat·fallen
// (magic·wand·지팡이·사라짐·tumble 등 src 기존 사용어/부분문자열은 제외·대체)):
// 비밀 키 새 접미사(loginCircus·seedMagician·magicCircus·authTrapeze·loginRingmaster·
// 접속서커스·인증마술·공유광대·매직저글링·접속링마스터·인증저글러),
// 메모 표지(접속 서커스·매직 저글링·인증 마술·login circus·magic trapeze·login ringmaster·접속 링마스터),
// 금액 칸·객체·문자열(receivedCircus·grossMagician·입금요술·
// 입금환술·{trapeze:100}·100만원 요술·요술 100만원·환술 100만원),
// 날짜·메모·id 칸(paymentTrapeze·입금줄타기·입금불쇼·paymentIllusion·입금일루전·
// 입금탈출쇼·paymentAcrobat·입금곡예사),
// 목록 별칭(fundsCircus·cashMagician·입금저글링·자금서커스·circusItems·서커스항목·서커스기록),
// 현장 id 칸(현장곡예사·siteAcrobat),
// 삭제 표시(낙하시점·낙하일시·isFallen·status 낙하),
// 삭제 현장 칸(낙하된현장핸들·fallenAcrobat·낙하현장곡예사),
// 삭제 래퍼(voidCircus·deletedTrapeze·삭제서커스·낙하된마술),
// 래퍼(circus·magician·juggler·trapeze·clown·illusion·ringmaster·unicycle·
// 서커스·마술·광대·저글링·텀블링·공중그네·링마스터·저글러),
// 업체 칸·래퍼(거래처요술·상호환술·supplierCircus·supplierMagician·업체서커스),
// 기록 컨테이너({circus:{p1:입금}}·여덟 겹 배열·여덟 겹 circus 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무저글링·저글링전·마술없음), 사진 주소 칸(imageAcrobat·사진곡예사·사진서커스),
// 저장본 래퍼(voidCircus·삭제서커스),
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

for(const k of ['loginCircus','seedCircus','authCircus','magicCircus','loginMagician','seedMagician','authJuggler','loginTrapeze','seedClown','magicClown','loginIllusion','authIllusion','credentialCircus','sessionMagician','loginRingmaster','authUnicycle',
 '접속서커스','로그인서커스','공유서커스','인증서커스','시드서커스','매직서커스','접속마술','인증마술','공유마술','접속광대','인증광대','접속저글링','공유저글링','인증저글링','접속요술','매직요술','공유환술','접속링마스터','인증저글러']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginCircusName','authMagicianName','접속서커스이름','인증마술이름','circusName','서커스이름','photoCircusName','사진서커스이름','loginIllusionName','공유환술이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 서커스 '+V,'인증 마술 '+V,'공유 광대 '+V,'매직 저글링 '+V,'접속 요술 '+V,'login circus '+V,'seed magician '+V,'auth juggler '+V,'magic trapeze '+V,'login clown '+V,'credential circus '+V,'login ringmaster '+V,'접속 링마스터 '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 서커스 위치','매직 저글링 안내','login circus name','login magician guide','인증 마술 안내','서커스 비치 일정 잡음','입금 곡예사 안내','요술 안내 문구','마술 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedCircus','paidCircus','depositCircus','settlementCircus','cashCircus','grossCircus','receivedMagician','paidMagician','depositMagician','settlementMagician','receivedJuggler','paidJuggler',
 '입금요술','수금요술','받은요술','결제요술','정산요술','현금요술','입금환술','수금환술','결제외발자전거','정산외발자전거','입금외발자전거','거래외발자전거']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedCircus:100},{입금요술:100},{입금환술:100},{trapeze:100},{clown:100},{illusion:100},{요술:100},{환술:100},{외발자전거:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 요술','요술 100만원','요술: 100만원','100만원 환술','환술 100만원','외발자전거 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidTrapeze','depositTrapeze','receivedTrapeze','paymentTrapeze','입금줄타기','수금줄타기','거래줄타기','결제줄타기',
 'paymentClown','depositClown','입금불쇼','거래불쇼']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['trapeze',{trapeze:OLD}],['줄타기',{줄타기:OLD}],['clown',{clown:OLD}],['불쇼',{불쇼:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentIllusion','depositIllusion','transferIllusion','receiptIllusion','입금일루전','결제일루전','거래일루전','수금일루전',
 'paymentIllusionNote','depositIllusionNote','입금탈출쇼','거래탈출쇼','paymentTightrope','수금탈출쇼']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentAcrobat','depositAcrobat','receiptAcrobat','transactionAcrobat','입금곡예사','거래곡예사','전표곡예사','수금곡예사']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['tightrope',{tightrope:'p1'}],['곡예사',{곡예사:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsCircus','cashMagician','moneyJuggler','fundsTrapeze',
 '자금서커스','돈마술','현금광대','입금저글링','수금요술','거래환술']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['circusItems','circusRows','magicianItems','서커스항목','서커스기록','요술항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장곡예사','공사곡예사','작업곡예사','siteAcrobat','projectAcrobat','jobAcrobat','caseAcrobat']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{fallenMoment:NEW},{낙하시점:NEW},{낙하일시:NEW},
 {isFallen:true},{fallen:true},
 {낙하:true},{status:'낙하'},{status:'낙하완료'},{status:'fallen'},
 {낙하플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['fallenSiteHandle','fallenCaseAcrobat',
 '낙하된현장핸들','낙하되어진현장핸들','낙하된현장별칭',
 'fallenAcrobat','낙하현장곡예사','낙하된현장곡예사']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidCircus:['c9']},{cancelCircus:['c9']},{trashMagician:['c9']},{removalJuggler:['c9']},{deletedTrapeze:['c9']},
 {삭제서커스:['c9']},{낙하된서커스:['c9']},{삭제마술:['c9']},{낙하된마술:['c9']},{취소광대:['c9']},{무효저글링:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['circus','magician','juggler','trapeze','clown','illusion','ringmaster','unicycle','서커스','마술','광대','저글링','텀블링','공중그네','링마스터','저글러']){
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
 {거래처요술:'새업체',대표요술:'홍길동',연락요술:'010-9999-8888',주소요술:'안동시 새길 1'},
 {업체요술:'새업체',대표요술명:'홍길동',업체연락요술:'010-9999-8888',업체사업장요술:'안동시 새길 1'},
 {상호환술:'새업체',대표자환술:'홍길동',전화환술:'010-9999-8888',소재환술:'안동시 새길 1'},
 {supplierCircus:'새업체',ownerCircus:'홍길동',phoneCircus:'010-9999-8888',addressCircus:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierMagician',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체서커스',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사마술',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierJuggler',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체광대',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처저글링',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={circus:x};return x};
for(const [label,log] of [
 ['circusMap',{circus:{p1:base}}],['magicianArr',{magician:[base]}],['서커스Map',{서커스:{p1:base}}],['마술Arr',{마술:[base]}],
 ['rowCircus',[{circus:base,meta:{x:1}}]],['rowMagician',[{magician:base,meta:{x:1}}]],['row서커스',[{서커스:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleCircusWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['circusJson',JSON.stringify({circus:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무저글링','저글링전','마술없음','무저글링상태','저글링전입니다','무저글링 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 요술','요술 0만원','무저글링','저글링전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageAcrobat','photoAcrobat','fileAcrobat','attachmentAcrobat','사진곡예사','이미지곡예사','첨부곡예사','사진서커스','첨부서커스']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['circus','magician','juggler','서커스','마술','광대','저글링','요술']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidCircus','trashMagician','deletedTrapeze','삭제서커스','삭제마술','취소광대']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'서커스 답사 현장',notes:'요술 안내와 서커스 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('서커스 답사 현장')&&js.includes('요술 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1482 저장·병합 축 ${n}개 통과`);
