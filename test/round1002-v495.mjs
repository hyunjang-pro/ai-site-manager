// 전수 48차 저장·병합 축 회귀: 비밀 키 새 접미사·표지(loginPacket·
// seedArchive·authCapsule·magicLink·attestationValue·접속봉투·공유꾸러미·
// 복구묶음·인증상자·세션패킷·매직링크·접속원본·로그인숫자), 메모 표지
// (접속 봉투·매직 링크·토큰 암호문·magic link·login packet), 금액 칸·객체·
// 컨테이너(receivedTotal·remittedSum·settlementValue·입금총계·[100]·
// 중첩 객체·현금 100만원 표기), 날짜·메모·id 칸(입금일값·paymentTimestamp·
// 날짜 객체/배열·입금쪽지·paymentAnnotation·remittanceId·paymentCode·
// 송금번호·id 배열/객체), 목록 별칭(cashflow·현금흐름·자금내역·addedRows·
// 별도내역), 현장 id 칸(현장고유번호·siteUniqueId·현장일련번호), 삭제 표시
// (removalFlag·삭제플래그·삭제유무·deletionStatus·deleted:'삭제'/'TRUE'·
// deletionAt·삭제된시각·status soft-deleted/삭제완료), 삭제 현장 칸
// (deletionCaseId·archiveDeletedCaseId·지워진현장·삭제완료현장), 삭제 래퍼
// (trashList·deletions·지워진목록 문자열 행), 현장 래퍼(siteIdentifier id·
// 객체맵 입금), 업체 래퍼·칸(supplierInfo firmName·업체프로필·상호명칭·
// supplierName·대표연락처·사업장위치·자리표시자 기존 정보 보존), 기록
// 컨테이너({자료:{p1:입금}}·이중 JSON·packet 래퍼+meta), 빈값·0·null
// (자리표시자 채움·같은 id 금액 0 채움), 사진 주소 칸(imageLink·
// downloadUrl·사진링크), 저장본 래퍼(cases {자료:[현장]}·trashList 삭제
// 기록), 정상 보존(이름 칸·서술 메모·기존 계좌) 확인.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText, parseBackupText, sanitizeDeletedCases, mergeDeletedCases, supplierFromBackup } from '../src/lib/backup.js';
import { applyMerge } from '../src/lib/merge.js';
import { sanitizeStoredCase, loadState } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';
const M=(cur,inc,c={},o={})=>applyMerge([cur],[inc],c,o)[0];
const OLD='2026-12-01',NEW='2026-12-10';
const base={id:'p1',amount:100,date:OLD,memo:'계약금'};
const nb={amount:100,date:OLD,memo:'계약금'};
const V=['ZZ','VALUE','12345'].join(''); // 키 모양 픽스처 금지 — 런타임 조립
let n=0; const chk=(label,cond,extra='')=>{ assert.ok(cond,label+' '+extra); n+=1; };

// secret keys
for(const k of [
 'loginPacket','credentialPacket','seedPacket','walletPacket','cardPacket','authPacket','sessionPacket','cookiePacket','tokenPacket',
 'loginBundle','credentialBundle','seedBundle','walletBundle','authBundle','sessionBundle',
 'loginArchive','credentialArchive','seedArchive','walletArchive','authArchive','cardArchive','accountArchive',
 'loginCapsule','credentialCapsule','seedCapsule','authCapsule','sessionCapsule',
 'loginContainer','credentialContainer','seedContainer','authContainer',
 'loginPouch','credentialPouch','seedPouch','magicLink','magicLinkValue','magicValue','passwordlessValue','passwordlessLink',
 'oneTimeLink','signInLink','attestationValue','attestationText','fidoValue','fidoText','webauthnValue2',
 'credentialDescriptor','authDescriptor','loginDescriptor','keyDescriptor','tokenDescriptor',
 'loginParcel','seedParcel','credentialParcel','authParcel',
 // Korean 봉투/꾸러미/묶음/상자/패킷/캡슐/링크/암호문/원본/숫자/글자
 '접속봉투','로그인봉투','공유봉투','복구봉투','인증봉투','세션봉투','쿠키봉투','토큰봉투','비밀봉투','카드봉투','계좌봉투','시드봉투','개인봉투','기기봉투','지문봉투','백업봉투','보안봉투','현관봉투','금고봉투',
 '접속꾸러미','로그인꾸러미','공유꾸러미','복구꾸러미','인증꾸러미','세션꾸러미','시드꾸러미',
 '접속묶음','로그인묶음','공유묶음','복구묶음','인증묶음','세션묶음','토큰묶음','카드묶음',
 '접속상자','로그인상자','공유상자','복구상자','인증상자','세션상자','토큰상자','비밀상자',
 '접속패킷','로그인패킷','공유패킷','인증패킷','세션패킷','토큰패킷',
 '접속캡슐','로그인캡슐','공유캡슐','인증캡슐','시드캡슐',
 '접속링크','로그인링크','공유링크','인증링크','복구링크','초대링크','일회용링크','매직링크','세션링크','쿠키링크','토큰링크','비밀링크',
 '접속암호문','로그인암호문','공유암호문','인증암호문','토큰암호문','카드암호문','계좌암호문','시드암호문','세션암호문',
 '접속원본','로그인원본','공유원본','복구원본','세션원본','쿠키원본','개인원본','기기원본','지문원본',
 '접속숫자','로그인숫자','공유숫자','복구숫자','세션숫자','쿠키숫자','기기숫자','맥숫자','인증숫자','보안숫자',
 '접속글자','로그인글자','공유글자','복구글자','세션글자','인증글자','기기글자',
]){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
for(const k of ['magicName','attestationName','fidoName','loginPacketName','credentialBundleName','접속봉투이름','매직링크이름','공유링크이름','접속패킷이름','토큰봉투명칭','기기봉투위치','loginArchiveName','seedCapsuleName','passwordlessName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'));
}
// memo
for(const t of [
 '접속 봉투 '+V,'로그인 봉투 '+V,'공유 봉투 '+V,'복구 봉투 '+V,'인증 봉투 '+V,'세션 봉투 '+V,'토큰 봉투 '+V,'카드 봉투 '+V,
 '접속 링크 '+V,'로그인 링크 '+V,'공유 링크 '+V,'인증 링크 '+V,'복구 링크 '+V,'매직 링크 '+V,'초대 링크 '+V,'일회용 링크 '+V,
 '접속 패킷 '+V,'로그인 꾸러미 '+V,'접속 묶음 '+V,'로그인 상자 '+V,'접속 원본 '+V,'로그인 숫자 '+V,'공유 숫자 '+V,'접속 암호문 '+V,'토큰 암호문 '+V,'카드 암호문 '+V,
 'magic link '+V,'attestation value '+V,'fido value '+V,'login packet '+V,'credential bundle '+V,'seed archive '+V,'auth capsule '+V,'passwordless link '+V,
]){
  const r=redactSecretsInText(t);
  chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['매직 링크 안내','접속 봉투 위치','로그인 패킷 안내','공유 링크 이름','접속 원본 확인','magic link guide','login packet name']){
  chk('memoNormal '+t+' -> '+redactSecretsInText(t), redactSecretsInText(t)===t);
}
// amount fields
for(const f of ['receivedTotal','paidTotal','depositTotal','transferTotal','cashTotal','moneyTotal','incomeTotal','inflowTotal','settledTotal','collectedTotal',
 'remittedSum','wiredSum','creditedSum','bankedSum','clearedSum','earningsSum','proceedsSum','revenueSum','collectionSum','settlementSum',
 'earningsValue','proceedsValue','creditValue','remittanceValue','collectionValue','settlementValue','cashflowValue','cashflowSum','inflowAmount2',
 '입금총계','수금총계','받은총계','결제총계','송금총계','이체총계','정산총계','수령총계','거래총계','현금총계','금액총계',
 '입금계','수금계','결제계','정산계','수령계']){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))));
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const amt of [{receivedTotal:100},{paidTotal:100},{remittedSum:100},{settlementValue:100},{입금총계:100},{수령총계:100},{earningsValue:100},{collectionValue:100},{cashflowValue:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100);
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// amount container variants
for(const [label,amt] of [['array',[100]],['arrayStr',['100만원']],['objArray',[{value:100}]],['nestedObj',{value:{value:100}}],['nestedAmt',{amount:{amount:100}}]]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtContainerSan '+label, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))));
  chk('amtContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
for(const [amt,exp] of [['100.00만원',100],['₩1,000,000원',100],['1000000₩',100],['100만₩',100],['100만원 (현금)',100],['현금 100만원',100],['입금 100만원',100],['100만원 입금',100],['100만원.',100],['100만원,',100],['(100만원)',100]]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===exp, String(paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))));
}
// date fields / containers
for(const f of ['입금일값','수금일값','결제일값','송금일값','거래일값','수령일값','입금시각값','수금시각값','입금시점값',
 'paidDayValue','depositDayValue','receivedDayValue','paymentTimestamp','depositTimestamp','receivedTimestamp','transferTimestamp','settledTimestamp','collectionTimestamp',
 'paidEpoch','depositEpoch','receivedEpoch','입금타임스탬프','거래타임스탬프','결제타임스탬프']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))));
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
for(const [label,d] of [['objValue',{value:OLD}],['objDate',{date:OLD}],['objIso',{iso:OLD}],['objText',{text:OLD}],['array',[OLD]],['objAt',{at:OLD}],['nested',{value:{value:OLD}}]]){
  const v={id:'p1',amount:100,date:d,memo:'계약금'};
  chk('dateContainerDedupe '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))));
  chk('dateContainerSan '+label, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100 && sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog[0]?.date===OLD, JSON.stringify(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}).paymentsLog));
}
// memo fields
for(const f of ['입금쪽지','결제쪽지','송금쪽지','이체쪽지','수령쪽지','정산쪽지','거래쪽지','메모쪽지','비고쪽지',
 'paymentMemoText','depositNoteText','transferMemoText','paymentAnnotation','depositAnnotation','paymentCaption','depositCaption','paymentHeading','paymentTag','depositTag',
 '입금태그','결제태그','거래태그','입금제목','수금제목','결제제목','거래제목','수령제목','입금메모내용','결제메모내용','입금메모글','입금메모본문']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))));
}
// record id fields: same id, memo differs (correction) -> 1건
for(const f of ['remittanceId','remittedId','wiredId','creditedId','bankedId','clearedId','earningsId','proceedsId','revenueId','collectionId','inflowId','cashflowId','moneyId',
 '송금번호','이체번호','결제번호','수령번호','받은번호','송금키','이체키','결제키','수령키','송금아이디','이체아이디','결제아이디',
 'paymentCode','depositCode','receiptCode','transactionCode','ledgerCode','transferCode','입금코드','결제코드','거래코드','전표코드','수금코드',
 'paymentSerial','depositSerial','receiptSerial','입금일련번호','거래일련번호','전표일련번호','paymentSeq','depositSeq','입금순번','거래순번']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100, String(paidOf(M(cur,inc))));
}
// id container
for(const [label,idv] of [['array',['p1']],['objValue',{value:'p1'}],['objId',{id:'p1'}]]){
  const cur={id:'c1',title:'A',paymentsLog:[{id:idv,amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:100,date:OLD,memo:'계약금수정'}]};
  chk('recIdContainer '+label, paidOf(M(cur,inc))===100, String(paidOf(M(cur,inc))));
}
// list aliases
for(const f of ['cashflow','cashflows','inflows','inflowLog','moneyLog','wonLog','revenueLog','earningsLog','proceedsLog','settlementLog','collectionLog','remittanceLog','wiredLog','creditedLog',
 '현금흐름','자금흐름','입금흐름','수금흐름','돈흐름','자금기록','자금내역','자금목록','현금흐름기록','입출금흐름','거래흐름','정산흐름']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))));
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100, String(paidOf(sanitizeStoredCase(inc))));
}
for(const f of ['addonItems','addonRows','addedRows','extraWorkRows','additionalWorkItems','부가행','별도내역','별도항목','부대내역','부대항목','별도행','부대행목록','추가작업행','부가작업행']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1, JSON.stringify(M({id:'c1',title:'A',extraLines:[]},inc).extraLines));
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
// case id fields
for(const f of ['현장고유번호','공사고유번호','작업고유번호','현장고유키','공사고유키','siteUniqueId','projectUniqueId','jobUniqueId','caseUniqueId','workUniqueId',
 '현장일련번호','공사일련번호','작업일련번호','siteSerial','projectSerial','jobSerial','caseSerial','workSerial','현장순번','공사순번','작업순번','siteSeq','caseSeq','jobSeq','projectSeq']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100, 'len='+out.length+' paid='+(out[0]?paidOf(out[0]):'-'));
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1', sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id);
}
// deletion flags
for(const flag of [{deleteFlag:true},{removalFlag:true},{voidFlag:true},{invalidFlag:true},{obsoleteFlag:true},{goneFlag:true},{wipedFlag:true},{tombstoneFlag:true},{cancelFlag:true},
 {삭제플래그:true},{취소플래그:true},{무효플래그:true},{폐기플래그:true},{제거플래그:true},
 {삭제유무:true},{취소유무:true},{무효유무:true},{폐기유무:true},{제거유무:true},
 {deletionStatus:'deleted'},{recordStatus:'deleted'},{상태값:'삭제'},{삭제여부값:'삭제'},{phase:'deleted'},{stage:'deleted'},{disposition:'deleted'},{existence:'deleted'},{presence:'gone'},
 {deleted:'삭제'},{deleted:'삭제됨'},{isDeleted:'삭제'},{deleted:'O'},{deleted:'o'},{deleted:'✓'},{deleted:'✔'},{deleted:'TRUE'},{deleted:'True'},{deleted:'true '},{deleted:'YES'},{deleted:'Yes'},{deleted:2},
 {deletionAt:NEW},{removalAt:NEW},{voidAt:NEW},{invalidAt:NEW},{tombstoneAt:NEW},{deleteAt:NEW},{removeAt:NEW},{cancelAt:NEW},
 {삭제된시각:NEW},{지운시각:NEW},{취소시각:NEW},{무효시각:NEW},{폐기시각:NEW},{제거시각:NEW},
 {status:'delete'},{status:'remove'},{status:'trash'},{status:'soft-deleted'},{status:'softDeleted'},{status:'archived-deleted'},
 {status:'삭제완료'},{status:'취소완료'},{status:'무효완료'},{status:'폐기완료'},{status:'제거완료'},{status:'지움완료'}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0, String(paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))));
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0, String(paidOf(sanitizeStoredCase(c))));
}
// deleted case id fields
for(const f of ['deletionCaseId','removalCaseId','trashCaseId','eraseCaseId','cancelCaseId','invalidateCaseId','withdrawCaseId','revokeCaseId','annulCaseId','retractCaseId','supersedeCaseId','replaceCaseId','deprecateCaseId','wipeCaseId','binCaseId','archiveDeletedCaseId',
 '지워진현장','없어진현장','사라진현장','삭제완료현장','취소완료현장','무효완료현장','폐기완료현장','제거완료현장','지워진케이스','삭제완료케이스']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9', JSON.stringify(sanitizeDeletedCases(del)));
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
// deleted wrappers with string rows
for(const raw of [{trashList:['c9']},{garbageList:['c9']},{binList:['c9']},{deletions:['c9']},{removals:['c9']},{erasures:['c9']},{invalidations:['c9']},
 {지워진목록:['c9']},{없어진목록:['c9']},{사라진목록:['c9']},{삭제완료목록:['c9']},{취소완료목록:['c9']}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'), JSON.stringify(sanitizeDeletedCases(raw)));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
// case wrappers inner id alias + log map
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['row','detail','자료','항목']){
  const inner={siteIdentifier:'c1',title:'A',paymentsLog:{p1:base}};
  const r=parseBackupText(JSON.stringify({cases:[{[w]:inner}]}));
  chk('caseWrapBackupAlias '+w, !!(r&&r.rawCases.length===1&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100&&sanitizeStoredCase(r.rawCases[0]).id==='c1'), JSON.stringify(r?.rawCases));
  const s=sanitizeStoredCase({[w]:inner});
  chk('caseWrapSanAlias '+w, s.id==='c1'&&paidOf(s)===100, s.id+'/'+paidOf(s));
  const r2=parseBackupText(JSON.stringify({[w]:[inner]}));
  chk('backupWrapArrAlias '+w, !!(r2&&r2.rawCases.length===1&&paidOf(sanitizeStoredCase(r2.rawCases[0]))===100), JSON.stringify(r2?.rawCases));
}
// supplier
for(const pub of [
 {상호명칭:'새업체',대표자이름:'홍길동',대표연락처:'010-9999-8888',사업장위치:'안동시 새길 1'},
 {업체명칭:'새업체',사장이름:'홍길동',업체연락처:'010-9999-8888',업체위치:'안동시 새길 1'},
 {회사명칭:'새업체',사업주이름:'홍길동',회사연락처:'010-9999-8888',회사위치:'안동시 새길 1'},
 {사업체상호:'새업체',업체대표자:'홍길동',사업장연락처:'010-9999-8888',사업체위치:'안동시 새길 1'},
 {법인상호:'새업체',법인대표자:'홍길동',대표휴대폰:'010-9999-8888',법인위치:'안동시 새길 1'},
 {supplierName:'새업체',businessOwner:'홍길동',supplierPhone:'010-9999-8888',supplierAddress:'안동시 새길 1'},
 {vendorName:'새업체',companyOwner:'홍길동',vendorPhone:'010-9999-8888',vendorAddress:'안동시 새길 1'},
 {merchantName:'새업체',firmOwner:'홍길동',merchantPhone:'010-9999-8888',merchantAddress:'안동시 새길 1'},
 {contractorName:'새업체',owner:'홍길동',contractorPhone:'010-9999-8888',contractorAddress:'안동시 새길 1'},
 {name:'새업체',owner:'홍길동',업체휴대폰:'010-9999-8888',businessLocation:'안동시 새길 1'},
 {name:'새업체',owner:'홍길동',회사휴대폰:'010-9999-8888',companyLocation:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const [w,pub] of [
 ['supplierInfo',{firmName:'새업체',bossName:'홍길동',firmPhone:'010-9999-8888',firmAddress:'안동시 새길 1'}],
 ['업체자료',{업체상호명:'새업체',대표자성명:'홍길동',핸드폰:'010-9999-8888',회사소재지:'안동시 새길 1'}],
 ['업체프로필',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['회사프로필',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['사업자프로필',{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}],
 ['vendorInfo',{vendorName:'새업체',companyOwner:'홍길동',vendorPhone:'010-9999-8888',vendorAddress:'안동시 새길 1'}],
 ['merchantInfo',{merchantName:'새업체',firmOwner:'홍길동',merchantPhone:'010-9999-8888',merchantAddress:'안동시 새길 1'}],
]){
  const s2=supplierFromBackup({[w]:pub},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
// supplier placeholder empty
{
  const s2=supplierFromBackup({supplier:{name:'없음',owner:'-',phone:'미입력',address:'N/A'}},{name:'옛업체',owner:'옛대표',phone:'010-1111-2222',address:'옛주소',account:'KEEP'});
  chk('supplierPlaceholder '+JSON.stringify(s2), s2.name==='옛업체'&&s2.owner==='옛대표'&&s2.phone==='010-1111-2222'&&s2.address==='옛주소');
}
// record containers
for(const [label,log] of [
 ['wrapper자료Map',{자료:{p1:base}}],['wrapper기록Map',{기록:{p1:base}}],['wrapper내역Map',{내역:{p1:base}}],['wrapper항목Map',{항목:{p1:base}}],['wrapper문서Map',{문서:{p1:base}}],
 ['doubleJson',JSON.stringify(JSON.stringify([base]))],['doubleJsonObj',JSON.stringify(JSON.stringify(base))],
 ['rowPacket',[{packet:base,meta:{x:1}}]],['row자료Meta',[{자료:base,meta:{x:1}}]],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100, String(paidOf(sanitizeStoredCase(inc))));
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))));
}
// empty placeholder chosen, other real
{
  for(const ph of ['없음','미정','미입력','모름','N/A','n/a','null','undefined','NaN','—','–','...','·','해당없음','없어요','비어있음','빈칸','-','0']){
    const cur={id:'c1',title:ph,clientName:ph,clientPhone:ph,location:ph,notes:ph,paymentsLog:[base]};
    const inc={id:'c1',title:'A현장',clientName:'김철수',clientPhone:'010-1111-2222',location:'안동',notes:'중요메모',paymentsLog:[base]};
    const out=M(cur,inc);
    chk('placeholderFill '+ph+' -> '+JSON.stringify({t:out.title,c:out.clientName,p:out.clientPhone,l:out.location,n:out.notes}),
      out.title==='A현장'&&out.clientName==='김철수'&&out.clientPhone==='010-1111-2222'&&out.location==='안동'&&out.notes==='중요메모');
  }
  // same id payment amount 0/null chosen, other real
  for(const amt of [0,'0',null,'',false]){
    const cur={id:'c1',title:'A',paymentsLog:[{id:'p1',amount:amt,date:OLD,memo:'계약금'}]};
    const inc={id:'c1',title:'A',paymentsLog:[base]};
    chk('payAmountEmpty '+JSON.stringify(amt), paidOf(M(cur,inc))===100, String(paidOf(M(cur,inc))));
  }
  for(const amt of [0,'0',null,'',false]){
    const cur={id:'c1',title:'A',extraLines:[{id:'e1',label:'추가',amount:amt}]};
    const inc={id:'c1',title:'A',extraLines:[{id:'e1',label:'추가',amount:50}]};
    const out=M(cur,inc);
    chk('extraAmountEmpty '+JSON.stringify(amt), (out.extraLines||[])[0]?.amount===50, JSON.stringify(out.extraLines));
  }
}
// photo addr fields
for(const f of ['imageLink','photoLink','fileLink','attachmentLink','downloadUrl','mediaUrl','assetUrl','blobUrl','objectUrl','사진링크','이미지링크','첨부링크','다운로드주소','mediaLink','assetLink']){
  const cur={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-one'}]};
  const inc={id:'c1',title:'A',photos:[{name:'현장사진',[f]:'addr-two'}]};
  const out=M(cur,inc);
  chk('photoAddr '+f, (out.photos||[]).length===2, JSON.stringify(out.photos));
}
// storage wrappers
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const [label,val] of [
    ['cases자료',{cases:{자료:[caseObj]}}],['cases항목',{cases:{항목:[caseObj]}}],['cases문서',{cases:{문서:[caseObj]}}],['casesdetail',{cases:{detail:[caseObj]}}],['casesinfo',{cases:{info:[caseObj]}}],
  ]){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify(val);
    const s=loadState();
    chk('storageCases '+label, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100, JSON.stringify(s.cases.map(c=>c.id)));
  }
  for(const [label,val] of [
    ['trashList',{cases:[caseObj],trashList:[{id:'c9',at:NEW}]}],
    ['deletions',{cases:[caseObj],deletions:[{id:'c9',at:NEW}]}],
    ['removals',{cases:[caseObj],removals:[{id:'c9',at:NEW}]}],
    ['삭제완료목록',{cases:[caseObj],삭제완료목록:[{id:'c9',at:NEW}]}],
    ['지워진목록',{cases:[caseObj],지워진목록:[{id:'c9',at:NEW}]}],
    ['없어진목록',{cases:[caseObj],없어진목록:[{id:'c9',at:NEW}]}],
    ['사라진목록',{cases:[caseObj],사라진목록:[{id:'c9',at:NEW}]}],
    ['garbageList',{cases:[caseObj],garbageList:[{id:'c9',at:NEW}]}],
  ]){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify(val);
    chk('storageDel '+label, loadState().deletedCases.some(x=>x.id==='c9'), JSON.stringify(loadState().deletedCases));
  }
  // backup cases wrapper map
  for(const w of ['자료','항목','문서','detail','info']){
    const r=parseBackupText(JSON.stringify({cases:{[w]:[caseObj]}}));
    chk('backupCasesWrap '+w, !!(r&&r.rawCases.length===1&&r.rawCases[0].id==='c1'), JSON.stringify(r?.rawCases));
  }
}
console.log(`round1002 저장·병합 축 ${n}개 통과`);
