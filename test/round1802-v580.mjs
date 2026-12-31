// 전수 128차 저장·병합 축 회귀 (장류·젓갈류 어휘군, src/test grep 0건 확인한 미사용만:
// 어리굴젓·곤쟁이젓·중하젓·쌈장·청국장·춘장·대하젓·토장·집장·담북장·보리장·밀장·콩장·어간장·성게젓·명란젓·
// 오징어젓·낙지젓·조개젓·굴젓·멸치젓·갈치젓·황석어젓·조기젓·창란젓·아가미젓·비계젓·꼴뚜기젓·밴댕이젓·전어젓·새뱅이젓·토하젓, eoriguljeot,gonjaengijeot,junghajeot,ssamjang,cheonggukjang,chunjang,daehajeot,tojang,jipjang,dambukjang,borijang,miljang,kongjang,eoganjang,seonggejeot,myeongranjeot·
// ojingeojeot,nakjijeot,jogaejeot,guljeot,myeolchijeot,galchijeot,hwangseogeojeot,jogijeot,changranjeot,agamijeot,bigyejeot,kkolttugijeot,baendaengijeot,jeoneojeot,saebaengijeot,tohajeot;
// 된장·고추장·간장·막장·액젓·삭혀버린·절여버린·담가버린·pickled·saltedaway는 기존 사용분이라 제외.
// 삭제 은유 염장해버린·발효시켜버린·숙성시켜버린·장독덮어버린·항아리묻어버린·곰삭혀버린·독묻어버린·
// fermented·brined·fermentedaway·brinedaway·curedaway·maturedaway.
// 부분 매칭 경계: 어리굴젓통·곤쟁이젓통·어리굴젓병·어리굴젓봉지·eoriguljeotjar·gonjaengijeotjar·
// eoriguljeotbottle는 비밀 표지/금액/메모를 깨지 않음):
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
const KO=['어리굴젓','곤쟁이젓','중하젓','쌈장','청국장','춘장','대하젓','토장','집장','담북장','보리장','밀장','콩장','어간장','성게젓','명란젓','오징어젓','낙지젓','조개젓','굴젓','멸치젓','갈치젓','황석어젓','조기젓','창란젓','아가미젓','비계젓','꼴뚜기젓','밴댕이젓','전어젓','새뱅이젓','토하젓'];
const EN=['eoriguljeot','gonjaengijeot','junghajeot','ssamjang','cheonggukjang','chunjang','daehajeot','tojang','jipjang','dambukjang','borijang','miljang','kongjang','eoganjang','seonggejeot','myeongranjeot','ojingeojeot','nakjijeot','jogaejeot','guljeot','myeolchijeot','galchijeot','hwangseogeojeot','jogijeot','changranjeot','agamijeot','bigyejeot','kkolttugijeot','baendaengijeot','jeoneojeot','saebaengijeot','tohajeot'];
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
for(const k of ['인증어리굴젓','공유곤쟁이젓','매직중하젓','시드쌈장','인증청국장','seedEoriguljeot','authGonjaengijeot','magicJunghajeot','credentialSsamjang','sessionCheonggukjang']){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKeyVar '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
// 정상 키 보존 + 부분 매칭 경계 (통/병/장·jar/bottle 복합어는 비밀 아님)
for(const k of ['어리굴젓이름','곤쟁이젓이름','접속어리굴젓이름','사진중하젓이름','eoriguljeotName','gonjaengijeotName','loginEoriguljeotName','계좌이름','accountName','secretaryName',
 '접속어리굴젓통','접속곤쟁이젓통','접속어리굴젓병','loginEoriguljeotjar','loginGonjaengijeotjar','어리굴젓통이름','eoriguljeotjarName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
// 메모 표지
for(const t of ['접속 어리굴젓 '+V,'인증 곤쟁이젓 '+V,'공유 중하젓 '+V,'매직 쌈장 '+V,'login eoriguljeot '+V,'seed gonjaengijeot '+V,'auth junghajeot '+V,'magic ssamjang '+V]){
  const r=redactSecretsInText(t); chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['어리굴젓 답사 일정 잡음','입금 곤쟁이젓 안내','중하젓 안내 문구','어리굴젓 2명 인부 3명','eoriguljeot visit schedule note',
 '어리굴젓통 답사 일정 잡음','곤쟁이젓통 안내 문구','입금 어리굴젓병 안내','eoriguljeotjar guide','gonjaengijeotjar guide']){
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
for(const f of ['수금어리굴젓','결제곤쟁이젓','정산중하젓','현금쌈장','거래청국장','paidEoriguljeot','depositGonjaengijeot','settlementJunghajeot','cashSsamjang','grossCheonggukjang']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtVar '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{어리굴젓:100},{곤쟁이젓:100},{eoriguljeot:100},{gonjaengijeot:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of ['100만원 어리굴젓','어리굴젓 100만원','어리굴젓: 100만원','100만원 곤쟁이젓','곤쟁이젓 100만원',
 '어리굴젓통 100만원','100만원 어리굴젓통','곤쟁이젓통 100만원','어리굴젓병 100만원','100만원 어리굴젓봉지','eoriguljeotjar 100만원','eoriguljeotbottle 100만원']){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// 날짜 칸·중복 제거/구분 + 날짜 컨테이너
for(const f of ['입금어리굴젓','결제곤쟁이젓','paymentEoriguljeot','depositGonjaengijeot','receivedJunghajeot']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['eoriguljeot',{eoriguljeot:OLD}],['어리굴젓',{어리굴젓:OLD}],['gonjaengijeot',{gonjaengijeot:OLD}],['곤쟁이젓',{곤쟁이젓:OLD}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('dateContainerSan '+label, sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD);
}
// 메모 칸
for(const f of ['입금어리굴젓','거래곤쟁이젓','paymentEoriguljeot','paymentEoriguljeotNote','depositGonjaengijeot']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// 기록 id 칸 + id 컨테이너
for(const f of ['입금어리굴젓','거래곤쟁이젓','전표중하젓','paymentEoriguljeot','depositGonjaengijeot','receiptJunghajeot']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100);
}
for(const [label,idv] of [['eoriguljeot',{eoriguljeot:'p1'}],['어리굴젓',{어리굴젓:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100);
}
// 목록 별칭·추가 항목 별칭
for(const f of ['자금어리굴젓','돈곤쟁이젓','현금중하젓','fundsEoriguljeot','cashGonjaengijeot','moneyJunghajeot']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100);
}
for(const f of ['어리굴젓항목','곤쟁이젓기록','eoriguljeotItems','eoriguljeotRows','gonjaengijeotItems']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
// 현장 id 칸
for(const f of ['현장어리굴젓','공사곤쟁이젓','작업중하젓','siteEoriguljeot','projectGonjaengijeot','jobJunghajeot','caseSsamjang']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100);
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1');
}
// 삭제 표시 (도정·탈곡 은유)
for(const flag of [{fermentedMoment:NEW},{염장해버린시점:NEW},{염장해버린일시:NEW},{isFermented:true},{fermented:true},{isFermentedaway:true},
 {염장해버린:true},{발효시켜버린:true},{숙성시켜버린:true},{장독덮어버린:true},{항아리묻어버린:true},{곰삭혀버린:true},{독묻어버린:true},
 {status:'염장해버린'},{status:'염장해버린완료'},{status:'fermented'},{status:'fermentedaway'},{status:'brined'},{염장해버린플래그:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0);
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0);
}
for(const f of ['fermentedSiteHandle','염장해버린현장핸들','곰삭혀버린현장핸들','fermentedEoriguljeot','염장해버린현장어리굴젓','곰삭혀버린현장어리굴젓','brinedSiteHandle','장독덮어버린현장핸들']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9');
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
for(const raw of [{voidEoriguljeot:['c9']},{trashGonjaengijeot:['c9']},{deletedJunghajeot:['c9']},{fermentedEoriguljeot:['c9']},
 {삭제어리굴젓:['c9']},{염장해버린어리굴젓:['c9']},{삭제곤쟁이젓:['c9']},{곰삭혀버린곤쟁이젓:['c9']},{취소중하젓:['c9']},{무효쌈장:['c9']}]){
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
for(const w of ['어리굴젓','곤쟁이젓','중하젓','eoriguljeot','gonjaengijeot','junghajeot']){
  const inner={id:'c1',title:'A',paymentsLog:{p1:base}};
  const r=parseBackupText(JSON.stringify({cases:[{[w]:inner}]}));
  chk('caseWrapBackup '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100));
  const r3=parseBackupText(JSON.stringify({cases:{[w]:[caseObj]}}));
  chk('backupCasesWrap '+w, !!(r3&&r3.rawCases.length===1&&r3.rawCases[0].id==='c1'));
}
// 업체 칸·래퍼
for(const pub of [
 {거래처어리굴젓:'새업체',대표어리굴젓:'홍길동',연락어리굴젓:'010-9999-8888',주소어리굴젓:'안동시 새길 1'},
 {업체어리굴젓:'새업체',대표어리굴젓명:'홍길동',업체연락어리굴젓:'010-9999-8888',업체사업장어리굴젓:'안동시 새길 1'},
 {상호곤쟁이젓:'새업체',대표자곤쟁이젓:'홍길동',전화곤쟁이젓:'010-9999-8888',소재곤쟁이젓:'안동시 새길 1'},
 {supplierEoriguljeot:'새업체',ownerEoriguljeot:'홍길동',phoneEoriguljeot:'010-9999-8888',addressEoriguljeot:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const w of ['supplierEoriguljeot','supplierGonjaengijeot','업체어리굴젓','업체곤쟁이젓','업체중하젓','회사어리굴젓','거래처어리굴젓']){
  const s2=supplierFromBackup({[w]:{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
// 기록 컨테이너
const jarArr=(v,k)=>{let x=v;for(let i=0;i<k;i++)x=[x];return x};
const jarWrap=(v,k)=>{let x=v;for(let i=0;i<k;i++)x={eoriguljeot:x};return x};
for(const [label,log] of [
 ['eoriguljeotMap',{eoriguljeot:{p1:base}}],['gonjaengijeotArr',{gonjaengijeot:[base]}],['어리굴젓Map',{어리굴젓:{p1:base}}],['곤쟁이젓Arr',{곤쟁이젓:[base]}],
 ['rowEoriguljeot',[{eoriguljeot:base,meta:{x:1}}]],['row어리굴젓',[{어리굴젓:base,meta:{x:1}}]],
 ['octupleArray',jarArr(base,8)],
 ['octupleEoriguljeotWrap',jarWrap([base],8)],
 ['bomDoubleJson',JSON.stringify(String.fromCharCode(0xfeff)+JSON.stringify(JSON.stringify([base])))],
 ['tripleJson',JSON.stringify(JSON.stringify(JSON.stringify([base])))],
 ['eoriguljeotJson',JSON.stringify({eoriguljeot:[base]})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100);
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100);
}
// 빈값 경계 (자리표시자·0원)
for(const ph of ['무어리굴젓','어리굴젓전','무어리굴젓상태','어리굴젓전입니다','무곤쟁이젓','곤쟁이젓전']){
  const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
  const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
  const out=M(cur,inc);
  chk('placeholderFill '+ph, out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
}
for(const amt of ['0만원 어리굴젓','어리굴젓 0만원','무어리굴젓','어리굴젓전']){
  const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
  chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,{id:'c1',title:'A',paymentsLog:[base]}))===100);
}
// 사진 주소 칸
for(const f of ['imageEoriguljeot','photoGonjaengijeot','fileJunghajeot','attachmentSsamjang','사진어리굴젓','이미지곤쟁이젓','첨부중하젓','사진쌈장']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  chk('photoAddr '+f, (M(cur,inc).photos||[]).length===2);
}
// 저장본 래퍼
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['eoriguljeot','gonjaengijeot','어리굴젓','곤쟁이젓','중하젓','쌈장']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:{[w]:[caseObj]}});
    const s=loadState();
    chk('storageCases '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100);
  }
  for(const w of ['voidEoriguljeot','trashGonjaengijeot','deletedJunghajeot','삭제어리굴젓','삭제곤쟁이젓','취소중하젓']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({cases:[caseObj],[w]:[{id:'c9',at:NEW}]});
    chk('storageDel '+w, loadState().deletedCases.some(x=>x.id==='c9'));
  }
}
// 오탐: 기존 계좌 보존, 서술 메모 백업 유지, 업체 계좌 백업 제외
{
  const s2=supplierFromBackup({supplier:{name:'새업체'}},{name:'옛업체',account:'KEEPACC',bizNo:'KEEPBIZ'});
  chk('supplierKeepAccount '+JSON.stringify(s2), !!(s2&&s2.account==='KEEPACC'));
  const bk=buildBackup({cases:[{id:'c1',title:'어리굴젓 답사 현장',notes:'곤쟁이젓 안내와 어리굴젓 위치 확인, 중하젓 2명 인부 3명'}],settings:{}},{name:'업체',account:'SECRETACC'});
  const js=JSON.stringify(bk);
  chk('backupDescriptiveKept', js.includes('어리굴젓 답사 현장')&&js.includes('곤쟁이젓 안내')&&js.includes('중하젓 2명 인부 3명'));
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
console.log(`round1802 저장·병합 축 ${n}개 통과`);
