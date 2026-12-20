// 전수 57차 저장·병합 축 회귀: 비밀 키 새 접미사(loginCadenza·seedArpeggio·
// magicVibrato·authTremolo·접속카덴차·인증아르페지오·공유비브라토·접속트레몰로),
// 메모 표지(접속 카덴차·매직 비브라토·인증 아르페지오·login cadenza·magic vibrato),
// 금액 칸·객체·문자열(receivedSerenade·grossSerenade·입금선율·
// 입금화음·{serenade:100}·100만원 선율·선율 100만원·화음 100만원),
// 날짜·메모·id 칸(paymentTempo·입금박자·입금템포·
// paymentLibretto·입금가사·입금악보주·paymentMotif·입금모티프),
// 목록 별칭(fundsRepertoire·cashRepertoire·입금레퍼토리·자금레퍼토리·
// accompanimentItems·반주항목·반주기록), 현장 id 칸(현장모티프·siteMotif),
// 삭제 표시(낙엽시점·낙엽일시·isWithered·status 낙엽됨),
// 삭제 현장 칸(낙엽현장핸들·witherMotif·삭제현장모티프),
// 삭제 래퍼(voidCadenza·deletedArpeggio·삭제카덴차·낙엽아르페지오),
// 래퍼(cadenza·arpeggio·카덴차·아르페지오·비브라토·트레몰로),
// 업체 칸·래퍼(거래처선율·상호선율·supplierMelody·
// supplierCadenza·업체카덴차),
// 기록 컨테이너({cadenza:{p1:입금}}·열한 겹 JSON·BOM 아홉 겹 JSON),
// 빈값 경계(쉼표·미연주·연주없음·쉼표상태·연주전입니다),
// 사진 주소 칸(imageMotif·사진모티프·사진선율),
// 저장본 래퍼(voidCadenza·삭제카덴차),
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

for(const k of ['loginCadenza','seedCadenza','authCadenza','magicCadenza','loginArpeggio','seedArpeggio','authVibrato','loginVibrato','seedTremolo','magicTremolo','loginPizzicato','authPizzicato','credentialCadenza','sessionArpeggio',
 '접속카덴차','로그인카덴차','공유카덴차','인증카덴차','시드카덴차','매직카덴차','접속아르페지오','인증아르페지오','공유아르페지오','접속비브라토','인증비브라토','접속트레몰로','공유트레몰로','인증트레몰로','접속피치카토','매직피치카토','공유스타카토']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginCadenzaName','authArpeggioName','접속카덴차이름','인증아르페지오이름','cadenzaName','카덴차이름','photoCadenzaName','사진카덴차이름','loginPizzicatoName','공유비브라토이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 카덴차 '+V,'인증 아르페지오 '+V,'공유 비브라토 '+V,'매직 트레몰로 '+V,'접속 피치카토 '+V,'login cadenza '+V,'seed arpeggio '+V,'auth vibrato '+V,'magic tremolo '+V,'login pizzicato '+V,'credential cadenza '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 카덴차 위치','매직 비브라토 안내','login cadenza name','login arpeggio guide','인증 아르페지오 안내','카덴차 도색 일정 잡음','입금 모티프 안내','선율 안내 문구','아르페지오 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedSerenade','paidSerenade','depositSerenade','settlementSerenade','cashSerenade','grossSerenade','receivedNocturne','paidNocturne','depositRhapsody','settlementRhapsody','receivedBallade','paidBallade',
 '입금선율','수금선율','받은선율','결제선율','정산선율','현금선율','입금화음','수금화음','결제악장','정산악장','입금야상곡','거래야상곡','입금소야곡','정산소야곡']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedSerenade:100},{입금선율:100},{입금화음:100},{serenade:100},{nocturne:100},{rhapsody:100},{ballade:100},{선율:100},{화음:100},{악장:100},{야상곡:100},{소야곡:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 선율','선율 100만원','선율: 100만원','100만원 화음','화음 100만원','악장 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidTempo','depositTempo','receivedTempo','paymentTempo','입금박자','수금박자','거래박자','결제박자',
 'paymentMetronome','depositMetronome','입금템포','거래템포','입금메트로놈']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['tempo',{tempo:OLD}],['박자',{박자:OLD}],['metronome',{metronome:OLD}],['템포',{템포:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentLibretto','depositLibretto','transferLibretto','receiptLibretto','입금가사','결제가사','거래가사','수금가사',
 'paymentLyric','depositLyric','입금악보주','거래악보주']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentMotif','depositMotif','receiptMotif','transactionMotif','입금모티프','거래모티프','전표모티프','수금모티프']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['motif',{motif:'p1'}],['모티프',{모티프:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsRepertoire','cashRepertoire','moneyRepertoire','fundsSetlist',
 '자금레퍼토리','돈레퍼토리','현금레퍼토리','입금레퍼토리','수금연주목록','거래연주목록']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['accompanimentItems','accompanimentRows','harmonyItems','반주항목','반주기록','화음항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장모티프','공사모티프','작업모티프','siteMotif','projectMotif','jobMotif','caseMotif']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{witherMoment:NEW},{낙엽시점:NEW},{낙엽일시:NEW},
 {isWithered:true},{withered:true},
 {낙엽됨:true},{status:'낙엽됨'},{status:'낙엽완료'},{status:'withered'},
 {낙엽플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['witheredSiteHandle','witheredCaseMotif',
 '낙엽현장핸들','낙엽된현장핸들','낙엽현장별칭',
 'witherMotif','삭제현장모티프','지워진현장모티프']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidCadenza:['c9']},{cancelCadenza:['c9']},{trashArpeggio:['c9']},{removalVibrato:['c9']},{deletedTremolo:['c9']},
 {삭제카덴차:['c9']},{낙엽카덴차:['c9']},{삭제아르페지오:['c9']},{낙엽아르페지오:['c9']},{취소비브라토:['c9']},{무효트레몰로:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['cadenza','arpeggio','vibrato','tremolo','pizzicato','카덴차','아르페지오','비브라토','트레몰로','피치카토']){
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
 {거래처선율:'새업체',대표선율:'홍길동',연락선율:'010-9999-8888',주소선율:'안동시 새길 1'},
 {업체선율:'새업체',대표선율명:'홍길동',업체연락선율:'010-9999-8888',업체사업장선율:'안동시 새길 1'},
 {상호선율:'새업체',대표자선율:'홍길동',전화선율:'010-9999-8888',소재선율:'안동시 새길 1'},
 {supplierMelody:'새업체',ownerMelody:'홍길동',phoneMelody:'010-9999-8888',addressMelody:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierCadenza',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체카덴차',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사아르페지오',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierArpeggio',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체비브라토',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처트레몰로',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [label,log] of [
 ['cadenzaMap',{cadenza:{p1:base}}],['arpeggioArr',{arpeggio:[base]}],['카덴차Map',{카덴차:{p1:base}}],['아르페지오Arr',{아르페지오:[base]}],
 ['rowCadenza',[{cadenza:base,meta:{x:1}}]],['rowArpeggio',[{arpeggio:base,meta:{x:1}}]],['row카덴차',[{카덴차:base,meta:{x:1}}]],
 ['undecupleJson',JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify([base])))))))))))],
 ['bomNonupleJson',JSON.stringify('\ufeff'+JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify([base])))))))))],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['쉼표','미연주','연주없음','쉼표상태','연주전입니다','연주 없음']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 선율','선율 0만원','쉼표','미연주']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageMotif','photoMotif','fileMotif','attachmentMotif','사진모티프','이미지모티프','첨부모티프','사진선율','첨부선율']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['cadenza','arpeggio','vibrato','카덴차','아르페지오','비브라토','트레몰로','피치카토']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidCadenza','trashArpeggio','deletedTremolo','삭제카덴차','삭제아르페지오','취소비브라토']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'카덴차 답사 현장',notes:'선율 안내와 카덴차 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('카덴차 답사 현장')&&js.includes('선율 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1092 저장·병합 축 ${n}개 통과`);
