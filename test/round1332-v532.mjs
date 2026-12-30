// 전수 81차 저장·병합 축 회귀 (놀이·게임 은유 어휘군, 기존 src grep 0건 확인:
// 주사위·체스·바둑·윷놀이·퍼즐·카드놀이·팽이·연날리기·숨바꼭질·공기놀이·제기차기·딱지치기·구슬치기·술래잡기·널뛰기·
// dice·chess·baduk·janggi·yutnori·puzzle·checkers·hideandseek·hopscotch·jacks·domino·bingo·roulette·pinball·arcade;
// 장기·고누·보드게임·top·kite·marble·boardgame·swing·slide는 src 기존 사용이라 제외,
// cardgame은 기존 정상 키 cardGame 보존(round932)과 충돌해 checkers로 대체):
// 비밀 키 새 접미사(loginDice·seedChess·magicBaduk·authJanggi·
// 접속주사위·인증체스·공유바둑·매직윷놀이),
// 메모 표지(접속 주사위·매직 윷놀이·인증 체스·login dice·magic baduk),
// 금액 칸·객체·문자열(receivedCheckers·grossHideandseek·입금팽이·
// 입금연날리기·{janggi:100}·100만원 팽이·팽이 100만원·연날리기 100만원),
// 날짜·메모·id 칸(paymentJacks·입금공기놀이·입금제기차기·paymentBingo·입금딱지치기·
// 입금구슬치기·paymentPinball·입금술래잡기),
// 목록 별칭(fundsDice·cashChess·입금윷놀이·자금주사위·diceItems·주사위항목·주사위기록),
// 현장 id 칸(현장술래잡기·sitePinball),
// 삭제 표시(널뛰기시점·널뛰기일시·isArcade·status 널뛰기),
// 삭제 현장 칸(널뛰기된현장핸들·arcadePinball·널뛰기현장술래잡기),
// 삭제 래퍼(voidDice·deletedJanggi·삭제주사위·널뛰기된체스),
// 래퍼(dice·chess·baduk·janggi·yutnori·puzzle·주사위·체스·바둑·윷놀이·퍼즐·카드놀이),
// 업체 칸·래퍼(거래처팽이·상호연날리기·supplierCheckers·supplierDice·업체주사위),
// 기록 컨테이너({dice:{p1:입금}}·여덟 겹 배열·여덟 겹 주사위 래퍼·BOM 이중 JSON·삼중 JSON),
// 빈값 경계(무주사위·주사위전·체스없음), 사진 주소 칸(imagePinball·사진술래잡기·사진주사위),
// 저장본 래퍼(voidDice·삭제주사위),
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

for(const k of ['loginDice','seedDice','authDice','magicDice','loginChess','seedChess','authBaduk','loginJanggi','seedCheckers','magicCheckers','loginHideandseek','authHideandseek','credentialDice','sessionChess',
 '접속주사위','로그인주사위','공유주사위','인증주사위','시드주사위','매직주사위','접속체스','인증체스','공유체스','접속바둑','인증바둑','접속윷놀이','공유윷놀이','인증윷놀이','접속팽이','매직팽이','공유연날리기']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginDiceName','authChessName','접속주사위이름','인증체스이름','diceName','주사위이름','photoDiceName','사진주사위이름','loginHideandseekName','공유연날리기이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 주사위 '+V,'인증 체스 '+V,'공유 바둑 '+V,'매직 윷놀이 '+V,'접속 팽이 '+V,'login dice '+V,'seed chess '+V,'auth baduk '+V,'magic janggi '+V,'login checkers '+V,'credential dice '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 주사위 위치','매직 윷놀이 안내','login dice name','login chess guide','인증 체스 안내','주사위 도색 일정 잡음','입금 술래잡기 안내','팽이 안내 문구','체스 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedCheckers','paidCheckers','depositCheckers','settlementCheckers','cashCheckers','grossCheckers','receivedHideandseek','paidHideandseek','depositHideandseek','settlementHideandseek','receivedHopscotch','paidHopscotch',
 '입금팽이','수금팽이','받은팽이','결제팽이','정산팽이','현금팽이','입금연날리기','수금연날리기','결제숨바꼭질','정산숨바꼭질','입금숨바꼭질','거래숨바꼭질']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedCheckers:100},{입금팽이:100},{입금연날리기:100},{janggi:100},{yutnori:100},{puzzle:100},{팽이:100},{연날리기:100},{숨바꼭질:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 팽이','팽이 100만원','팽이: 100만원','100만원 연날리기','연날리기 100만원','숨바꼭질 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidJacks','depositJacks','receivedJacks','paymentJacks','입금공기놀이','수금공기놀이','거래공기놀이','결제공기놀이',
 'paymentDomino','depositDomino','입금제기차기','거래제기차기']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['jacks',{jacks:OLD}],['공기놀이',{공기놀이:OLD}],['domino',{domino:OLD}],['제기차기',{제기차기:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentBingo','depositBingo','transferBingo','receiptBingo','입금딱지치기','결제딱지치기','거래딱지치기','수금딱지치기',
 'paymentBingoNote','depositBingoNote','입금구슬치기','거래구슬치기','paymentRoulette','수금구슬치기']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentPinball','depositPinball','receiptPinball','transactionPinball','입금술래잡기','거래술래잡기','전표술래잡기','수금술래잡기']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['baduk',{baduk:'p1'}],['술래잡기',{술래잡기:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsDice','cashChess','moneyBaduk','fundsJanggi',
 '자금주사위','돈체스','현금바둑','입금윷놀이','수금팽이','거래연날리기']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['diceItems','diceRows','chessItems','주사위항목','주사위기록','팽이항목']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장술래잡기','공사술래잡기','작업술래잡기','sitePinball','projectPinball','jobPinball','casePinball']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{arcadeMoment:NEW},{널뛰기시점:NEW},{널뛰기일시:NEW},
 {isArcade:true},{arcade:true},
 {널뛰기:true},{status:'널뛰기'},{status:'널뛰기완료'},{status:'arcade'},
 {널뛰기플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['arcadeSiteHandle','arcadeCasePinball',
 '널뛰기된현장핸들','널뛰기되어진현장핸들','널뛰기된현장별칭',
 'arcadePinball','널뛰기현장술래잡기','널뛰기된현장술래잡기']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidDice:['c9']},{cancelDice:['c9']},{trashChess:['c9']},{removalBaduk:['c9']},{deletedJanggi:['c9']},
 {삭제주사위:['c9']},{널뛰기된주사위:['c9']},{삭제체스:['c9']},{널뛰기된체스:['c9']},{취소바둑:['c9']},{무효윷놀이:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['dice','chess','baduk','janggi','yutnori','puzzle','주사위','체스','바둑','윷놀이','퍼즐','카드놀이']){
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
 {거래처팽이:'새업체',대표팽이:'홍길동',연락팽이:'010-9999-8888',주소팽이:'안동시 새길 1'},
 {업체팽이:'새업체',대표팽이명:'홍길동',업체연락팽이:'010-9999-8888',업체사업장팽이:'안동시 새길 1'},
 {상호연날리기:'새업체',대표자연날리기:'홍길동',전화연날리기:'010-9999-8888',소재연날리기:'안동시 새길 1'},
 {supplierCheckers:'새업체',ownerCheckers:'홍길동',phoneCheckers:'010-9999-8888',addressCheckers:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierDice',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체주사위',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사체스',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierChess',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체바둑',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처윷놀이',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
const nestArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const nestWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={dice:x};return x};
for(const [label,log] of [
 ['diceMap',{dice:{p1:base}}],['chessArr',{chess:[base]}],['주사위Map',{주사위:{p1:base}}],['체스Arr',{체스:[base]}],
 ['rowDice',[{dice:base,meta:{x:1}}]],['rowChess',[{chess:base,meta:{x:1}}]],['row주사위',[{주사위:base,meta:{x:1}}]],
 ['octupleArray',nestArr(base,8)],
 ['octupleDiceWrap',nestWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['diceJson',JSON.stringify({dice:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무주사위','주사위전','체스없음','무주사위상태','주사위전입니다','무주사위 상태']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 팽이','팽이 0만원','무주사위','주사위전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imagePinball','photoPinball','filePinball','attachmentPinball','사진술래잡기','이미지술래잡기','첨부술래잡기','사진주사위','첨부주사위']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['dice','chess','baduk','주사위','체스','바둑','윷놀이','팽이']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidDice','trashChess','deletedJanggi','삭제주사위','삭제체스','취소바둑']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'주사위 답사 현장',notes:'팽이 안내와 주사위 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('주사위 답사 현장')&&js.includes('팽이 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1332 저장·병합 축 ${n}개 통과`);
