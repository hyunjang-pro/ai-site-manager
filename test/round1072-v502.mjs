// 전수 55차 저장·병합 축 회귀: 비밀 키 새 접미사(loginCenotaph·seedSarcophagus·
// magicBarrow·authDolmen·접속고분·인증봉분·공유묘실·접속안치실),
// 메모 표지(접속 고분·매직 묘실·인증 봉분·login cenotaph·magic barrow),
// 금액 칸·객체·문자열(receivedGratuity·grossGratuity·입금사례비·
// 입금수고비·{gratuity:100}·100만원 사례비·사례비 100만원·수고비 100만원),
// 날짜·메모·id 칸(paymentDateSeal·입금일자도장·입금날짜각인·
// paymentCodicil·입금추기·입금덧붙인말·paymentDenotation·입금지칭),
// 목록 별칭(fundsRegister·cashAnnals·입금실록·자금실록·adjunctRecords·
// 부속곁항목·곁항목), 현장 id 칸(현장지칭·siteDenotation),
// 삭제 표시(멸실시점·멸실일시·isPerished·status 멸실됨),
// 삭제 현장 칸(멸실현장핸들·perishDenotation·삭제현장지칭),
// 삭제 래퍼(voidCenotaph·deletedBarrow·삭제고분·멸실봉분),
// 래퍼(cenotaph·sarcophagus·고분·봉분·능묘·묘실·안치실),
// 업체 칸·래퍼(거래처안내판·상호고시판·supplierNoticeboard·
// supplierCenotaph·업체고분),
// 기록 컨테이너({cenotaph:{p1:입금}}·아홉 겹 JSON·BOM 일곱 겹 JSON),
// 빈값 경계(무표기·표기없음·표기전·무표기상태·표기전입니다),
// 사진 주소 칸(imageDenotation·사진지칭·사진소재값),
// 저장본 래퍼(voidCenotaph·삭제고분),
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
let n=0; const chk=(label,cond,extra='')=>{ assert.ok(cond,label+' '+extra); n+=1; };

for(const k of ['loginCenotaph','seedCenotaph','authCenotaph','magicCenotaph','loginSarcophagus','seedSarcophagus','authTumulus','loginTumulus','seedBarrow','magicBarrow','loginDolmen','authDolmen','credentialCenotaph','sessionSarcophagus',
 '접속고분','로그인고분','공유고분','인증고분','시드고분','매직고분','접속봉분','인증봉분','공유봉분','접속능묘','인증능묘','접속묘실','공유묘실','인증묘실','접속안치실','매직안치실','공유안치실']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['loginCenotaphName','authSarcophagusName','접속고분이름','인증봉분이름','cenotaphName','고분이름','photoCenotaphName','사진고분이름','loginDolmenName','공유묘실이름','계좌이름','accountName','secretaryName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
for(const t of ['접속 고분 '+V,'인증 봉분 '+V,'공유 능묘 '+V,'매직 묘실 '+V,'접속 안치실 '+V,'login cenotaph '+V,'seed sarcophagus '+V,'auth tumulus '+V,'magic barrow '+V,'login dolmen '+V,'credential cenotaph '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 고분 위치','매직 묘실 안내','login cenotaph name','login sarcophagus guide','인증 봉분 안내','고분 풀어봄 주의','입금 지칭 안내','사례비 안내 문구','고분 답사 일정 잡음']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
for(const f of ['receivedGratuity','paidGratuity','depositGratuity','settlementGratuity','cashGratuity','grossGratuity','receivedPerquisite','paidPerquisite','depositRetainer','settlementRetainer','receivedBounty','paidBounty',
 '입금사례비','수금사례비','받은사례비','결제사례비','정산사례비','현금사례비','입금수고비','수금수고비','결제봉사료','정산봉사료','입금대가금','거래대가금','입금보수금','정산보수금']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedGratuity:100},{입금사례비:100},{입금수고비:100},{gratuity:100},{perquisite:100},{retainer:100},{bounty:100},{사례비:100},{수고비:100},{봉사료:100},{대가금:100},{보수금:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 사례비','사례비 100만원','사례비: 100만원','100만원 수고비','수고비 100만원','봉사료 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paidDateSeal','depositDateSeal','receivedDateSeal','paymentDateSeal','입금일자도장','수금일자도장','거래일자도장','결제일자도장',
 'paymentTimeSeal','depositChronomark','입금날짜각인','거래일시도장']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['dateSeal',{dateSeal:OLD}],['일자도장',{일자도장:OLD}],['timeSeal',{timeSeal:OLD}],['날짜각인',{날짜각인:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
for(const f of ['paymentCodicil','depositCodicil','transferCodicil','receiptCodicil','입금추기','결제추기','거래추기','수금추기',
 'paymentPostscriptum','depositPostscriptum','입금덧붙인말','거래보충기재']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['paymentDenotation','depositDenotation','receiptDenotation','transactionDenotation','입금지칭','거래지칭','전표지칭','수금지칭']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['denotation',{denotation:'p1'}],['지칭',{지칭:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
for(const f of ['fundsRegister','cashAnnals','moneyAnnals','fundsAnnals',
 '자금실록','돈실록','현금실록','입금실록','수금실록','거래실록']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['adjunctRecords','adjunctRows','adjunctItems','부속곁항목','곁항목','부속곁기록']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
for(const f of ['현장지칭','공사지칭','작업지칭','siteDenotation','projectDenotation','jobDenotation','caseDenotation']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
for(const flag of [{perishMoment:NEW},{멸실시점:NEW},{멸실일시:NEW},
 {isPerished:true},{perished:true},
 {멸실됨:true},{status:'멸실됨'},{status:'멸실완료'},{status:'perished'},
 {멸실플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['perishedSiteHandle','perishedCaseDenotation',
 '멸실현장핸들','멸실된현장핸들','멸실현장별칭',
 'perishDenotation','삭제현장지칭','지워진현장지칭']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidCenotaph:['c9']},{cancelCenotaph:['c9']},{trashSarcophagus:['c9']},{removalTumulus:['c9']},{deletedBarrow:['c9']},
 {삭제고분:['c9']},{멸실고분:['c9']},{삭제봉분:['c9']},{멸실봉분:['c9']},{취소능묘:['c9']},{무효묘실:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['cenotaph','sarcophagus','tumulus','barrow','dolmen','고분','봉분','능묘','묘실','안치실']){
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
 {거래처안내판:'새업체',대표안내판:'홍길동',연락안내판:'010-9999-8888',주소안내판:'안동시 새길 1'},
 {업체안내판:'새업체',대표안내판명:'홍길동',업체연락안내판:'010-9999-8888',업체사업장안내판:'안동시 새길 1'},
 {상호고시판:'새업체',대표자고시판:'홍길동',전화고시판:'010-9999-8888',소재고시판:'안동시 새길 1'},
 {supplierNoticeboard:'새업체',ownerNoticeboard:'홍길동',phoneNoticeboard:'010-9999-8888',addressNoticeboard:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierCenotaph',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체고분',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사봉분',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['supplierSarcophagus',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['업체묘실',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['거래처능묘',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [label,log] of [
 ['cenotaphMap',{cenotaph:{p1:base}}],['sarcophagusArr',{sarcophagus:[base]}],['고분Map',{고분:{p1:base}}],['봉분Arr',{봉분:[base]}],
 ['rowCenotaph',[{cenotaph:base,meta:{x:1}}]],['rowSarcophagus',[{sarcophagus:base,meta:{x:1}}]],['row고분',[{고분:base,meta:{x:1}}]],
 ['nonupleJson',JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify([base])))))))))],
 ['bomSeptupleJson',JSON.stringify('\ufeff'+JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify([base])))))))],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
for(const ph of ['무표기','표기없음','표기전','무표기상태','표기전입니다','표기 없음']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 사례비','사례비 0만원','무표기','표기없음']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[base]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100);
}
for(const f of ['imageDenotation','photoDenotation','fileDenotation','attachmentDenotation','사진지칭','이미지지칭','첨부지칭','사진소재값','첨부소재값']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2);
}
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['cenotaph','sarcophagus','tumulus','고분','봉분','능묘','묘실','안치실']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidCenotaph','trashSarcophagus','deletedBarrow','삭제고분','삭제봉분','취소능묘']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// false-positive: existing account preserved, descriptive memo kept in backup
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'고분 답사 현장',notes:'사례비 안내와 고분 위치 확인'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('고분 답사 현장')&&js.includes('사례비 안내'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}
console.log(`round1072 저장·병합 축 ${n}개 통과`);
