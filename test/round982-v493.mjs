// 전수 46차 저장·병합 축 회귀: 비밀 키 표지(assertion·entropy·pepper·
// verifier·nsec·esim·challenge·macAddress·wifiMac·hardwareId·
// deviceSerial·secureElement·ageIdentity·지문값·패턴값·잠금값·맥주소·
// 기기일련번호), 메모 표지(공유 비밀·지문 값·맥주소·패턴 숫자·기기
// 일련번호), 기록 칸 변형(paidSum/sumPaid/totalPaid·cashIn 금액 칸·
// {wonAmount}/{금액원}/{입금액} 금액 객체·결제일·*날짜·*Day 날짜 칸·
// 비고란·paymentNote·입금메모·noteField 메모 칸), 추가작업 별칭
// (addWork·additions·부대작업·별도작업), 현장 id 칸(siteKey·jobId·
// 공사id·caseNo·공사번호), 삭제 표시(제거됨·무효됨·삭제상태), 현장
// 삭제 칸(삭제한현장·제거한현장), 삭제 기록 래퍼({rows}/{목록}/{기록}·
// {items:{id:날짜}} 맵), 백업/저장본 래퍼({공사}/{작업}/{caseData}/
// {내용} 현장·삭제 rows/지운현장목록/삭제된현장 저장본), 업체 래퍼·
// 칸 별칭(corp·회사·사업자·partner·profile·data·corpName·업체상호·
// 대표성명·연락전화·휴대전화·소재지·companyPhone), 빈값 덮어쓰기,
// 정상 보존(sharedName·macName·패턴 이름·다른 입금) 확인.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText, parseBackupText, sanitizeDeletedCases, mergeDeletedCases, supplierFromBackup } from '../src/lib/backup.js';
import { applyMerge } from '../src/lib/merge.js';
import { sanitizeStoredCase, loadState } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';
const M=(cur,inc,c={},o={})=>applyMerge([cur],[inc],c,o)[0];
const OLD='2026-12-01',NEW='2026-12-10';
const base={id:'p1',amount:100,date:OLD,memo:'계약금'};
const nb={amount:100,date:OLD,memo:'계약금'};
let n=0; const chk=(label,cond)=>{ assert.ok(cond,label); n+=1; };

// secret keys
for(const k of ['sharedSecret','presharedKey','wifiPskValue','wpaKey','eapPassword','radiusSecret','ldapPassword','clientAssertion','assertionValue','macKey','signingSecret','webhookSecret','keystorePassword','truststorePassword','pgpPrivateKey','gpgKey','ageIdentity','nsecValue','entropyValue','pepperValue','verifierValue','challengeResponse','secureElement','esimProfile','simPin','hardwareTokenValue','deviceSerial','macAddress','bluetoothAddress','wifiMac','hardwareId','cpuId','diskSerial','공유비밀','접속암호','로그인암호','인증암호','보안암호','마스터암호','복구암호','백업암호','서명암호','세션암호','지문값','얼굴값','생체값','홍채값','음성값','패턴값','잠금값','맥주소','기기일련번호','일련번호값','접속키','로그인키값','인증키값','보안키값','공유키','사전공유키','와이파이암호','인터넷암호','공유기암호','공유기비밀번호','라우터비밀번호','모뎀비밀번호','iptv비밀번호']){
  const bk=buildBackup({cases:[],settings:{},[k]:'ZZVALUE12345'});
  chk('secretKey '+k, !JSON.stringify(bk).includes('ZZVALUE12345') && backupHasSecrets({[k]:'ZZVALUE12345'})===true);
}
// normal keys preserve
for(const k of ['sharedName','macName','deviceName','patternName','암호화방식','접속상태','로그인상태','지문이름','패턴이름','공유기이름','라우터이름','일련번호이름','hardwareName','entropyName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
// memo markers
for(const t of ['공유 비밀 ZZVALUE12345','접속 암호 ZZVALUE12345','로그인 암호 ZZVALUE12345','지문 값 ZZVALUE12345','맥주소 ZZVALUE12345','공유기 비밀번호 ZZVALUE12345','라우터 비밀번호 ZZVALUE12345','와이파이 암호 ZZVALUE12345','인증 암호 ZZVALUE12345','보안 암호 ZZVALUE12345','마스터 암호 ZZVALUE12345','패턴 12369','잠금 패턴 12369','화면 패턴 12369','기기 일련번호 ZZVALUE12345']){
  const r=redactSecretsInText(t);
  chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE') && !/12369/.test(r));
}
for(const t of ['공유기 이름 안내','라우터 점검','접속 상태 확인','패턴 이름','지문 이름표','맥주소 안내문']){
  chk('memoNormal '+t+' -> '+redactSecretsInText(t), redactSecretsInText(t)===t);
}
// amount fields
for(const f of ['receivedAmount','grossAmount','netReceived','paidSum','sumPaid','totalPaid','수령액','수령금액','받은금액','받은돈','입금된금액','정산금액','결제금액','송금액','이체금액','amountReceived','moneyReceived','cashIn','inflowAmount','depositValue','입금액','수금액','받은행금액','총입금액','입금총액','수금총액']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// amount objects
for(const amt of [{received:100},{wonAmount:100},{금액원:100},{원금액:100},{valueWon:100},{krwAmount:100},{money:100},{cash:100},{입금액:100},{수령액:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// date fields dedupe
for(const f of ['수령일','받은날','입금날짜','결제일','송금일','이체일','정산날짜','거래날짜','receivedDay','paidDay','depositDay','transferDay','settledDay','입금일자','수금일','수금일자','결제일자','송금일자']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// memo fields dedupe
for(const f of ['비고란','적요란','메모란','설명란','paymentNote','depositMemo','transferMemo','입금메모','결제메모','수령내용','입금내용','결제내용','송금메모','이체메모','noteField','memoField','commentField']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// record id fields: same id diff memo? id match should dedupe/update not double
for(const f of ['depositId','paymentKey','receiptKey','ledgerKey','txnKey','전표id','입금id','결제번호','송금번호','이체번호','수령번호','입금번호','수금번호','거래키','전표키']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
// list aliases
for(const f of ['receipts','depositLog','transferLog','paymentHistory','입금장부','수금장부','결제기록','송금기록','이체기록','수령기록','입금목록','수금목록','결제내역','송금내역']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['addWork','추가공사','부대작업','별도작업','추가항목','부가항목','extraItems','additionalWork','additions']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
// case id fields
for(const f of ['siteKey','projectKey','jobId','jobKey','workId','현장키','공사id','작업id','caseNo','현장No','공사번호','작업번호','siteNo','projectNo']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
// deletion flags
for(const flag of [{erased:true},{purged:true},{trashed:true},{isErased:true},{isPurged:true},{isTrashed:true},{삭제됨:true},{지워짐:true},{제거됨:true},{폐기됨:true},{취소됨:true},{무효됨:true},{status:'erased'},{status:'purged'},{status:'trashed'},{erasedAt:NEW},{purgedAt:NEW},{trashedAt:NEW},{삭제상태:'삭제'},{상태:'삭제됨'},{상태:'폐기'},{lifecycle:'erased'},{visibility:'trashed'}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
// deleted case id fields
for(const f of ['erasedCaseId','purgedCaseId','trashedCaseId','지운현장','삭제한현장','제거한현장','없앤케이스','지운케이스','삭제케이스','제거케이스']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
// deleted wrappers
for(const raw of [{items:[{id:'c9',at:NEW}]},{rows:[{id:'c9',at:NEW}]},{list:[{id:'c9',at:NEW}]},{data:[{id:'c9',at:NEW}]},{records:[{id:'c9',at:NEW}]},{목록:[{id:'c9',at:NEW}]},{기록:[{id:'c9',at:NEW}]},{items:{c9:NEW}}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
// case wrappers
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['data','record','item','현장','공사','작업','caseData','siteData','payload','body','content','내용','정보']){
  const obj={cases:[{[w]:caseObj}]};
  const r=parseBackupText(JSON.stringify(obj));
  chk('caseWrapBackup '+w, !!(r&&r.rawCases.length===1&&r.rawCases[0].id==='c1'&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const s=sanitizeStoredCase({[w]:caseObj});
  chk('caseWrapSan '+w, s.id==='c1'&&paidOf(s)===100);
}
// backup top wrappers
for(const w of ['data','payload','backup','state','snapshot','export','body','content','백업','자료']){
  const r=parseBackupText(JSON.stringify({[w]:{cases:[caseObj]}}));
  chk('backupWrap '+w, !!(r&&r.rawCases.length===1&&r.rawCases[0].id==='c1'));
}
// supplier aliases
for(const pub of [
 {companyName:'새업체',ownerName:'홍길동',companyPhone:'010-9999-8888',companyAddress:'안동시 새길 1'},
 {corpName:'새업체',대표성명:'홍길동',연락전화:'010-9999-8888',소재지:'안동시 새길 1'},
 {업체상호:'새업체',대표:'홍길동',휴대전화:'010-9999-8888',주소지:'안동시 새길 1'},
 {회사명:'새업체',대표자:'홍길동',사업장전화:'010-9999-8888',사업장소재지:'안동시 새길 1'},
 {businessPhone:'010-9999-8888',name:'새업체',owner:'홍길동',address:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
// supplier wrappers
for(const w of ['company','corp','업체','회사','사업자','vendor','partner','profile','data']){
  const s2=supplierFromBackup({[w]:{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.account==='KEEP'));
}
// empty overwrite
{
  const cur={id:'c1',title:'A현장',phone:'010-1111-2222',memo:'중요메모',paymentsLog:[base],extraLines:[{id:'e1',label:'추가',amount:50}]};
  for(const inc of [{id:'c1',title:'',phone:'',memo:'',paymentsLog:[],extraLines:[]},
                    {id:'c1',title:null,phone:null,memo:null,paymentsLog:null},
                    {id:'c1',title:'   ',phone:'  ',paymentsLog:[{id:'p1',amount:0,date:'',memo:''}]}]){
    const out=M(cur,inc);
    chk('emptyOverwrite '+JSON.stringify(inc)+' -> '+JSON.stringify({t:out.title,p:out.phone,m:out.memo,paid:paidOf(out)}),
      out.title==='A현장'&&paidOf(out)===100);
  }
}
{
  const distinct=M({id:'c1',title:'A',paymentsLog:[nb]},
    {id:'c1',title:'A',paymentsLog:[{id:'p9',amount:100,결제일:NEW,paymentNote:'잔금'}]});
  chk('다른 입금 보존 (결제일/paymentNote 칸)', paidOf(distinct)===200);
}
// storage wrappers
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['data','payload','state','backup','body','content']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({[w]:{cases:[caseObj]}});
    const s=loadState();
    chk('storageWrap '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const [label,val] of [
    ['삭제items',{cases:[caseObj],deletedCases:{items:[{id:'c9',at:NEW}]}}],
    ['삭제rows',{cases:[caseObj],deletedCases:{rows:[{id:'c9',at:NEW}]}}],
    ['지운현장목록',{cases:[caseObj],지운현장목록:[{id:'c9',at:NEW}]}],
    ['삭제된현장',{cases:[caseObj],삭제된현장:[{id:'c9',at:NEW}]}],
  ]){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify(val);
    chk('storageDel '+label, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
console.log(`round982 저장·병합 축 ${n}개 통과`);
