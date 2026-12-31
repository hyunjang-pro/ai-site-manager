// 전수 126차 저장·병합 축 회귀 (곡물·잡곡 어휘군, src/test grep 0건 확인한 미사용만:
// 백미·찹쌀·멥쌀·보리쌀·찰보리·귀리·율무·녹두·강낭콩·검은콩·서리태·렌틸콩·병아리콩·퀴노아·아마란스·메밀·
// 좁쌀·검정쌀·적미·흑미·홍미·찰옥수수·오곡·잡곡·곡물·쌀알·보리알·밀알·옥수수알·콩알·오트밀·테프, brownrice,whiterice,glutinousrice,barleyrice,oatgroats,sorghum,milletseed,jobstears,redbean,mungbean,kidneybean,blackbean,lentil,chickpea,quinoa,amaranth·
// buckwheat,foxtailmillet,proso,milletgrain,blackrice,redrice,cornkernel,ricegrain,barleygrain,wheatgrain,oatgrain,teff,kamut,farro,spelt,ryegrain;
// 현미·수수·기장·차조·파로·갈아버린·hulled는 기존 사용분이라 제외.
// 삭제 은유 도정해버린·탈곡해버린·방아찧어버린·키질해버린·체쳐버린·껍질벗겨버린·정미해버린·
// milled·threshed·milledaway·threshedaway·winnowedaway·polishedaway.
// 부분 매칭 경계: 백미통·찹쌀통·백미병·백미봉지·brownricejar·whitericejar·
// brownricebottle는 비밀 표지/금액/메모를 깨지 않음):
// 백업 비밀·메모 표지·금액/날짜/메모/id 칸·목록 별칭·현장 id·삭제 표시/래퍼·업체 칸·
// 기록 컨테이너·빈값 경계 프로브와 정상 보존 오탐 확인.
import { buildBackup, backupHasSecrets, redactSecretsInText, parseBackupText, sanitizeDeletedCases, mergeDeletedCases, supplierFromBackup } from '../src/lib/backup.js';
import { applyMerge } from '../src/lib/merge.js';
import { sanitizeStoredCase, loadState } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';
import assert from 'node:assert';
const M=(cur,inc,c={},o={})=>applyMerge([cur],[inc],c,o)[0];
const OLD='2026-12-01',NEW='2026-12-10';
const base={id:'p1',amount:100,date:OLD,memo:'계약금'};
const nb={amount:100,date:OLD,memo:'계약금'};
const V=['ZZ','VALUE','12345'].join('');
let n=0; const fails=[];
const chk=(label,cond,extra='')=>{ n+=1; if(!cond) fails.push(label+' '+extra); };
const KO=['백미','찹쌀','멥쌀','보리쌀','찰보리','귀리','율무','녹두','강낭콩','검은콩','서리태','렌틸콩','병아리콩','퀴노아','아마란스','메밀','좁쌀','검정쌀','적미','흑미','홍미','찰옥수수','오곡','잡곡','곡물','쌀알','보리알','밀알','옥수수알','콩알','오트밀','테프'];
const EN=['brownrice','whiterice','glutinousrice','barleyrice','oatgroats','sorghum','milletseed','jobstears','redbean','mungbean','kidneybean','blackbean','lentil','chickpea','quinoa','amaranth','buckwheat','foxtailmillet','proso','milletgrain','blackrice','redrice','cornkernel','ricegrain','barleygrain','wheatgrain','oatgrain','teff','kamut','farro','spelt','ryegrain'];
const Cap=w=>w[0].toUpperCase()+w.slice(1);

// 백업 비밀 키 (전 어휘) + 표지 변형
for(const w of KO){
  const k='접속'+w, bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const w of EN){
  const k='login'+Cap(w), bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['인증백미','공유찹쌀','매직멥쌀','시드보리쌀','인증찰보리','seedBrownrice','authWhiterice','magicGlutinousrice','credentialBarleyrice','sessionOatgroats']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyVar '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
// 정상 키 보존 + 부분 매칭 경계 (통/병/장·jar/bottle 복합어는 비밀 아님)
for(const k of ['백미이름','찹쌀이름','접속백미이름','사진멥쌀이름','brownriceName','whitericeName','loginBrownriceName','계좌이름','accountName','secretaryName',
 '접속백미통','접속찹쌀통','접속백미병','loginBrownricejar','loginWhitericejar','백미통이름','brownricejarName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
// 메모 표지
for(const t of ['접속 백미 '+V,'인증 찹쌀 '+V,'공유 멥쌀 '+V,'매직 보리쌀 '+V,'login brownrice '+V,'seed whiterice '+V,'auth glutinousrice '+V,'magic barleyrice '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['백미 답사 일정 잡음','입금 찹쌀 안내','멥쌀 안내 문구','백미 2명 인부 3명','brownrice visit schedule note',
 '백미통 답사 일정 잡음','찹쌀통 안내 문구','입금 백미병 안내','brownricejar guide','whitericejar guide']){
  chk('memoNormal '+t, redactSecretsInText(t)===t);
}
// 금액 칸 (전 어휘 입금/received) + 변형·객체·문자열
for(const w of KO){
  const v={id:'p1',['입금'+w]:100,date:OLD,memo:'계약금'};
  chk('amtSan 입금'+w, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge 입금'+w, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const w of EN){
  const v={id:'p1',['received'+Cap(w)]:100,date:OLD,memo:'계약금'};
  chk('amtSan received'+Cap(w), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtMerge received'+Cap(w), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const f of ['수금백미','결제찹쌀','정산멥쌀','현금보리쌀','거래찰보리','paidBrownrice','depositWhiterice','settlementGlutinousrice','cashBarleyrice','grossOatgroats']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtVar '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{백미:100},{찹쌀:100},{brownrice:100},{whiterice:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 백미','백미 100만원','백미: 100만원','100만원 찹쌀','찹쌀 100만원',
 '백미통 100만원','100만원 백미통','찹쌀통 100만원','백미병 100만원','100만원 백미봉지','brownricejar 100만원','brownricebottle 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// 날짜 칸·중복 제거/구분 + 날짜 컨테이너
for(const f of ['입금백미','결제찹쌀','paymentBrownrice','depositWhiterice','receivedGlutinousrice']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['brownrice',{brownrice:OLD}],['백미',{백미:OLD}],['whiterice',{whiterice:OLD}],['찹쌀',{찹쌀:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
// 메모 칸
for(const f of ['입금백미','거래찹쌀','paymentBrownrice','paymentBrownriceNote','depositWhiterice']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// 기록 id 칸 + id 컨테이너
for(const f of ['입금백미','거래찹쌀','전표멥쌀','paymentBrownrice','depositWhiterice','receiptGlutinousrice']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['brownrice',{brownrice:'p1'}],['백미',{백미:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
// 목록 별칭·추가 항목 별칭
for(const f of ['자금백미','돈찹쌀','현금멥쌀','fundsBrownrice','cashWhiterice','moneyGlutinousrice']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['백미항목','찹쌀기록','brownriceItems','brownriceRows','whitericeItems']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
// 현장 id 칸
for(const f of ['현장백미','공사찹쌀','작업멥쌀','siteBrownrice','projectWhiterice','jobGlutinousrice','caseBarleyrice']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
// 삭제 표시 (도정·탈곡 은유)
for(const flag of [{milledMoment:NEW},{도정해버린시점:NEW},{도정해버린일시:NEW},{isMilled:true},{milled:true},{isMilledaway:true},
 {도정해버린:true},{탈곡해버린:true},{방아찧어버린:true},{키질해버린:true},{체쳐버린:true},{껍질벗겨버린:true},{정미해버린:true},
 {status:'도정해버린'},{status:'도정해버린완료'},{status:'milled'},{status:'milledaway'},{status:'threshed'},{도정해버린플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['milledSiteHandle','도정해버린현장핸들','껍질벗겨버린현장핸들','milledBrownrice','도정해버린현장백미','껍질벗겨버린현장백미','threshedSiteHandle','키질해버린현장핸들']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidBrownrice:['c9']},{trashWhiterice:['c9']},{deletedGlutinousrice:['c9']},{milledBrownrice:['c9']},
 {삭제백미:['c9']},{도정해버린백미:['c9']},{삭제찹쌀:['c9']},{껍질벗겨버린찹쌀:['c9']},{취소멥쌀:['c9']},{무효보리쌀:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
// 현장/백업 래퍼 (전 어휘 sanitize + 백업 배열, 일부 전체 경로)
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of [...KO,...EN]){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const s=sanitizeStoredCase({[w]:inner});
  chk('caseWrapSan '+w, s.id==='c1'&&paidOf(s)===100);
  const r2=parseBackupText(JSON.stringify({[w]:[inner]}));
  chk('backupWrapArr '+w, !!(r2&&r2.rawCases.length===1&&paidOf(sanitizeStoredCase(r2.rawCases[0]))===100));
}
for(const w of ['백미','찹쌀','멥쌀','brownrice','whiterice','glutinousrice']){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const r=parseBackupText(JSON.stringify({cases:[{[w]:inner}]}));
  chk('caseWrapBackup '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const r3=parseBackupText(JSON.stringify({cases:{[w]:[caseObj]}}));
  chk('backupCasesWrap '+w, !!(r3&&r3.rawCases.length===1&&r3.rawCases[0].id==='c1'));
}
// 업체 칸·래퍼
for(const pub of [
 {거래처백미:'새업체',대표백미:'홍길동',연락백미:'010-9999-8888',주소백미:'안동시 새길 1'},
 {업체백미:'새업체',대표백미명:'홍길동',업체연락백미:'010-9999-8888',업체사업장백미:'안동시 새길 1'},
 {상호찹쌀:'새업체',대표자찹쌀:'홍길동',전화찹쌀:'010-9999-8888',소재찹쌀:'안동시 새길 1'},
 {supplierBrownrice:'새업체',ownerBrownrice:'홍길동',phoneBrownrice:'010-9999-8888',addressBrownrice:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const w of ['supplierBrownrice','supplierWhiterice','업체백미','업체찹쌀','업체멥쌀','회사백미','거래처백미']){
  const s2=supplierFromBackup({[w]:{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
// 기록 컨테이너
const jarArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const jarWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={brownrice:x};return x};
for(const [label,log] of [
 ['brownriceMap',{brownrice:{p1:base}}],['whitericeArr',{whiterice:[base]}],['백미Map',{백미:{p1:base}}],['찹쌀Arr',{찹쌀:[base]}],
 ['rowBrownrice',[{brownrice:base,meta:{x:1}}]],['row백미',[{백미:base,meta:{x:1}}]],
 ['octupleArray',jarArr(base,8)],
 ['octupleBrownriceWrap',jarWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['brownriceJson',JSON.stringify({brownrice:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
// 빈값 경계 (자리표시자·0원)
for(const ph of ['무백미','백미전','무백미상태','백미전입니다','무찹쌀','찹쌀전']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 백미','백미 0만원','무백미','백미전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,{id:'c1',title:'A',paymentsLog:[base]}))===100);
}
// 사진 주소 칸
for(const f of ['imageBrownrice','photoWhiterice','fileGlutinousrice','attachmentBarleyrice','사진백미','이미지찹쌀','첨부멥쌀','사진보리쌀']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddr '+f, (M(cur,inc).photos||[]).length===2);
}
// 저장본 래퍼
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['brownrice','whiterice','백미','찹쌀','멥쌀','보리쌀']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidBrownrice','trashWhiterice','deletedGlutinousrice','삭제백미','삭제찹쌀','취소멥쌀']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// 오탐: 기존 계좌 보존, 서술 메모 백업 유지, 업체 계좌 백업 제외
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'백미 답사 현장',notes:'찹쌀 안내와 백미 위치 확인, 멥쌀 2명 인부 3명'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('백미 답사 현장')&&js.includes('찹쌀 안내')&&js.includes('멥쌀 2명 인부 3명'));
  chk('backupSupplierAccountExcluded', !js.includes('SECRETACC'));
}

// 확장 프로브 (전 어휘 변형)
for(const w of KO){
  const k='공유'+w, bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyVar2 '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
  const v={id:'p1',['결제'+w]:100,date:OLD,memo:'계약금'};
  chk('amtVar2 결제'+w, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  const inc={id:'c1',title:'A',[w+'항목']:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAlias2 '+w+'항목', (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
}
for(const w of EN){
  const k='auth'+Cap(w), bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyVar2 '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
  const v={id:'p1',['deposit'+Cap(w)]:100,date:OLD,memo:'계약금'};
  chk('amtVar2 deposit'+Cap(w), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  const inc={id:'c1',title:'A',[w+'Rows']:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAlias2 '+w+'Rows', (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
}
assert.equal(fails.length,0,'실패 '+fails.length+'/'+n+'\n'+fails.join('\n'));
console.log(`round1782 저장·병합 축 ${n}개 통과`);
