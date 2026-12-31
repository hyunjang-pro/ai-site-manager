// 전수 125차 저장·병합 축 회귀 (견과류·건과일 어휘군, src/test grep 0건 확인한 미사용만:
// 피스타치오·헤이즐넛·마카다미아·피칸·브라질너트·코코넛·건무화과·건크랜베리·건블루베리·곶감·프룬·레이즌·도토리·은행알·개암·사차인치·
// 타이거넛·로터스씨·연자육·해바라기씨·수박씨·참외씨·멜론씨·건라임·건자몽·건석류·건용과·건두리안·건리치·건람부탄·건파파야·건구아바, pistachio,hazelnut,macadamia,pecan,pinenut,brazilnut,currant,sultana,cranberry,blueberry,driedmango,driedapricot,driedfig,driedcherry,driedbanana,driedkiwi·
// driedpeach,driedapple,persimmon,acorn,ginkgonut,tigernut,lotusseed,pumpkinseed,watermelonseed,melonseed,driedlemon,driedorange,driedlime,driedgrapefruit,gojiberry,schisandra;
// 호두·아몬드·캐슈넛·잣·땅콩·건포도·walnut·almond·cashew·chestnut·peanut·coconut·raisin·prune은 기존 사용분이라 제외.
// 삭제 은유 껍질까버린·쪼개버린·건조시켜버린·탈수시켜버린·부숴버린·빻아버린·두드려버린·
// 소금쳐버린·설탕입혀버린·shelled·cracked·shelledaway·roastedaway·toastedaway·saltedaway.
// 부분 매칭 경계: 피스타치오통·헤이즐넛통·피스타치오병·피스타치오봉지·pistachiojar·hazelnutjar·
// pistachiobottle는 비밀 표지/금액/메모를 깨지 않음):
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
const KO=['피스타치오','헤이즐넛','마카다미아','피칸','브라질너트','코코넛','건무화과','건크랜베리','건블루베리','곶감','프룬','레이즌','도토리','은행알','개암','사차인치','타이거넛','로터스씨','연자육','해바라기씨','수박씨','참외씨','멜론씨','건라임','건자몽','건석류','건용과','건두리안','건리치','건람부탄','건파파야','건구아바'];
const EN=['pistachio','hazelnut','macadamia','pecan','pinenut','brazilnut','currant','sultana','cranberry','blueberry','driedmango','driedapricot','driedfig','driedcherry','driedbanana','driedkiwi','driedpeach','driedapple','persimmon','acorn','ginkgonut','tigernut','lotusseed','pumpkinseed','watermelonseed','melonseed','driedlemon','driedorange','driedlime','driedgrapefruit','gojiberry','schisandra'];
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
for(const k of ['인증피스타치오','공유헤이즐넛','매직마카다미아','시드피칸','인증브라질너트','seedPistachio','authHazelnut','magicMacadamia','credentialPecan','sessionPinenut']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyVar '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
// 정상 키 보존 + 부분 매칭 경계 (통/병/장·jar/bottle 복합어는 비밀 아님)
for(const k of ['피스타치오이름','헤이즐넛이름','접속피스타치오이름','사진마카다미아이름','pistachioName','hazelnutName','loginPistachioName','계좌이름','accountName','secretaryName',
 '접속피스타치오통','접속헤이즐넛통','접속피스타치오병','loginPistachiojar','loginHazelnutjar','피스타치오통이름','pistachiojarName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
// 메모 표지
for(const t of ['접속 피스타치오 '+V,'인증 헤이즐넛 '+V,'공유 마카다미아 '+V,'매직 피칸 '+V,'login pistachio '+V,'seed hazelnut '+V,'auth macadamia '+V,'magic pecan '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['피스타치오 답사 일정 잡음','입금 헤이즐넛 안내','마카다미아 안내 문구','피스타치오 2명 인부 3명','pistachio visit schedule note',
 '피스타치오통 답사 일정 잡음','헤이즐넛통 안내 문구','입금 피스타치오병 안내','pistachiojar guide','hazelnutjar guide']){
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
for(const f of ['수금피스타치오','결제헤이즐넛','정산마카다미아','현금피칸','거래브라질너트','paidPistachio','depositHazelnut','settlementMacadamia','cashPecan','grossPinenut']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtVar '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{피스타치오:100},{헤이즐넛:100},{pistachio:100},{hazelnut:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 피스타치오','피스타치오 100만원','피스타치오: 100만원','100만원 헤이즐넛','헤이즐넛 100만원',
 '피스타치오통 100만원','100만원 피스타치오통','헤이즐넛통 100만원','피스타치오병 100만원','100만원 피스타치오봉지','pistachiojar 100만원','pistachiobottle 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// 날짜 칸·중복 제거/구분 + 날짜 컨테이너
for(const f of ['입금피스타치오','결제헤이즐넛','paymentPistachio','depositHazelnut','receivedMacadamia']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['pistachio',{pistachio:OLD}],['피스타치오',{피스타치오:OLD}],['hazelnut',{hazelnut:OLD}],['헤이즐넛',{헤이즐넛:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
// 메모 칸
for(const f of ['입금피스타치오','거래헤이즐넛','paymentPistachio','paymentPistachioNote','depositHazelnut']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// 기록 id 칸 + id 컨테이너
for(const f of ['입금피스타치오','거래헤이즐넛','전표마카다미아','paymentPistachio','depositHazelnut','receiptMacadamia']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['pistachio',{pistachio:'p1'}],['피스타치오',{피스타치오:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
// 목록 별칭·추가 항목 별칭
for(const f of ['자금피스타치오','돈헤이즐넛','현금마카다미아','fundsPistachio','cashHazelnut','moneyMacadamia']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['피스타치오항목','헤이즐넛기록','pistachioItems','pistachioRows','hazelnutItems']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
// 현장 id 칸
for(const f of ['현장피스타치오','공사헤이즐넛','작업마카다미아','sitePistachio','projectHazelnut','jobMacadamia','casePecan']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
// 삭제 표시 (양념 절임·볶음 은유)
for(const flag of [{shelledMoment:NEW},{껍질까버린시점:NEW},{껍질까버린일시:NEW},{isShelled:true},{shelled:true},{isShelledaway:true},
 {껍질까버린:true},{쪼개버린:true},{건조시켜버린:true},{탈수시켜버린:true},{부숴버린:true},{빻아버린:true},{두드려버린:true},
 {status:'껍질까버린'},{status:'껍질까버린완료'},{status:'shelled'},{status:'shelledaway'},{status:'cracked'},{껍질까버린플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['shelledSiteHandle','껍질까버린현장핸들','빻아버린현장핸들','shelledPistachio','껍질까버린현장피스타치오','빻아버린현장피스타치오','crackedSiteHandle','탈수시켜버린현장핸들']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidPistachio:['c9']},{trashHazelnut:['c9']},{deletedMacadamia:['c9']},{shelledPistachio:['c9']},
 {삭제피스타치오:['c9']},{껍질까버린피스타치오:['c9']},{삭제헤이즐넛:['c9']},{빻아버린헤이즐넛:['c9']},{취소마카다미아:['c9']},{무효피칸:['c9']}]){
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
for(const w of ['피스타치오','헤이즐넛','마카다미아','pistachio','hazelnut','macadamia']){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const r=parseBackupText(JSON.stringify({cases:[{[w]:inner}]}));
  chk('caseWrapBackup '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const r3=parseBackupText(JSON.stringify({cases:{[w]:[caseObj]}}));
  chk('backupCasesWrap '+w, !!(r3&&r3.rawCases.length===1&&r3.rawCases[0].id==='c1'));
}
// 업체 칸·래퍼
for(const pub of [
 {거래처피스타치오:'새업체',대표피스타치오:'홍길동',연락피스타치오:'010-9999-8888',주소피스타치오:'안동시 새길 1'},
 {업체피스타치오:'새업체',대표피스타치오명:'홍길동',업체연락피스타치오:'010-9999-8888',업체사업장피스타치오:'안동시 새길 1'},
 {상호헤이즐넛:'새업체',대표자헤이즐넛:'홍길동',전화헤이즐넛:'010-9999-8888',소재헤이즐넛:'안동시 새길 1'},
 {supplierPistachio:'새업체',ownerPistachio:'홍길동',phonePistachio:'010-9999-8888',addressPistachio:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const w of ['supplierPistachio','supplierHazelnut','업체피스타치오','업체헤이즐넛','업체마카다미아','회사피스타치오','거래처피스타치오']){
  const s2=supplierFromBackup({[w]:{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
// 기록 컨테이너
const jarArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const jarWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={pistachio:x};return x};
for(const [label,log] of [
 ['pistachioMap',{pistachio:{p1:base}}],['hazelnutArr',{hazelnut:[base]}],['피스타치오Map',{피스타치오:{p1:base}}],['헤이즐넛Arr',{헤이즐넛:[base]}],
 ['rowPistachio',[{pistachio:base,meta:{x:1}}]],['row피스타치오',[{피스타치오:base,meta:{x:1}}]],
 ['octupleArray',jarArr(base,8)],
 ['octuplePistachioWrap',jarWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['pistachioJson',JSON.stringify({pistachio:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
// 빈값 경계 (자리표시자·0원)
for(const ph of ['무피스타치오','피스타치오전','무피스타치오상태','피스타치오전입니다','무헤이즐넛','헤이즐넛전']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 피스타치오','피스타치오 0만원','무피스타치오','피스타치오전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,{id:'c1',title:'A',paymentsLog:[base]}))===100);
}
// 사진 주소 칸
for(const f of ['imagePistachio','photoHazelnut','fileMacadamia','attachmentPecan','사진피스타치오','이미지헤이즐넛','첨부마카다미아','사진피칸']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddr '+f, (M(cur,inc).photos||[]).length===2);
}
// 저장본 래퍼
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['pistachio','hazelnut','피스타치오','헤이즐넛','마카다미아','피칸']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidPistachio','trashHazelnut','deletedMacadamia','삭제피스타치오','삭제헤이즐넛','취소마카다미아']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// 오탐: 기존 계좌 보존, 서술 메모 백업 유지, 업체 계좌 백업 제외
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'피스타치오 답사 현장',notes:'헤이즐넛 안내와 피스타치오 위치 확인, 마카다미아 2명 인부 3명'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('피스타치오 답사 현장')&&js.includes('헤이즐넛 안내')&&js.includes('마카다미아 2명 인부 3명'));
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
console.log(`round1772 저장·병합 축 ${n}개 통과`);
