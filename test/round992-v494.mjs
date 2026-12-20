// 전수 47차 저장·병합 축 회귀: 비밀 키 새 접미사·표지(signin/master/
// salt/hash/apiDigest·loginPhrase·otpcodevalue·macValue·deviceValue·
// irisValue·advertisingIdentifier·접속값·공유문자열·복구단어·개인자료·
// 기기정보값), 메모 표지(접속 값·공유 자료·복구 단어·기기 정보·맥 정보·
// 지문 자료·블루투스 주소·JWT 값), 금액 칸·객체(inflowValue·cashSum·
// wonValue·받은합계·결제액수·입금총합·받은현금·{paidValue}/{입금합계}/
// {합계}/{amt}/{입금값}·금액 문자열), 날짜·메모 칸(입금시점·입금연월일·
// paidMoment·paidYmd·수금날·입금설명·paymentDesc·paymentText·메모본문),
// 목록 별칭(입금히스토리·입금자료·paymentsData·입금행·addedWork·추가행),
// 현장 id 칸(siteIdentifier·siteUuid·jobCode·현장참조·현장식별자·
// 현장코드), 삭제 표시(무효화됨·삭제처리·삭제표시·isDeletedFlag·
// archivedDeleted·tombstoned·상태 폐기처리), 삭제 현장 칸(무효화현장·
// 삭제처리현장·취소된현장2), 삭제 래퍼(values·tombstones·삭제자료·
// 지운목록·voided·entries2), 현장 래퍼(row·detail·info·자료·항목·
// caseInfo·문서·레코드), 업체 래퍼·칸(firm·법인·merchant·contractor·
// 시공업체·supplierInfo·업체자료·firmName·bossName·핸드폰·mobile·
// location), 저장본 래퍼(detail·info·자료·values·목록·기록·cases
// {items}/{rows}/{목록}·지운목록·voidedCases), 기록 컨테이너(맵·JSON
// 문자열·래퍼·단일 객체), 빈값·0·null 덮어쓰기, 정상 보존(macName·
// deviceModel·접속 이름·개인정보 처리방침·다른 입금·계좌) 확인.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText, parseBackupText, sanitizeDeletedCases, mergeDeletedCases, supplierFromBackup } from '../src/lib/backup.js';
import { applyMerge } from '../src/lib/merge.js';
import { sanitizeStoredCase, loadState } from '../src/lib/storage.js';
import { paidOf } from '../src/lib/payments.js';
const M=(cur,inc,c={},o={})=>applyMerge([cur],[inc],c,o)[0];
const OLD='2026-12-01',NEW='2026-12-10';
const base={id:'p1',amount:100,date:OLD,memo:'계약금'};
const nb={amount:100,date:OLD,memo:'계약금'};
let n=0; const chk=(label,cond,extra='')=>{ assert.ok(cond,label+' '+extra); n+=1; };
const V='ZZVALUE12345';

// 1 secret keys new suffixes / stems
for(const k of [
 // *Phrase/*Word/*Words/*Digest/*Hash/*Cipher/*Salt stems new
 'loginPhrase','recoveryDigest','authHash','keyDigest','tokenCipher','seedCipher','walletDigest','cardHash','accountHash','pinHash','passwordDigest','secretDigest','credentialDigest','sessionDigest','cookieDigest','authDigest','apiDigest','signingDigest','verificationHash','resetDigest',
 // *Blob/*Bytes/*Raw new stems
 'loginBlob','authBlob','credentialBlob','seedBlob','walletBlob','cardBlob','accountBlob',
 // *Envelope/*Vault stems
 'loginEnvelope','credentialEnvelope','seedVault','walletVault','cardVault','authVault','sessionVault','cookieVault',
 // new stems: otp/totp/jwt/bearer/csrf/xsrf/dsn/iban/passport/ssn/dob/vin/imei + suffix
 'otpValue','otpString','totpValue','jwtValue','jwtString','bearerValue','bearerString','csrfValue','xsrfValue','dsnValue','ibanValue','passportValue','ssnValue','dobValue','vinValue','imeiValue','imsiValue','eidValue','meidValue','esnValue','idfaValue','gaidValue','iccidValue','pukValue','kerberosValue','ssoValue','oauthValue','samlValue','pskValue','assertionText','entropyText','pepperText','verifierText','challengeText','nsecText','esimText',
 // standalone-ish new: totp/jwt/csrf as single? already has() ; try compound lowercase concatenated
 'otpcodevalue','jwtstring','bearertokenvalue','csrfstring','totpsecretvalue',
 // new credential nouns
 'keyMaterialValue','authMaterial','signingMaterial','cryptoMaterial','keyingMaterial','secretMaterial','credentialMaterial',
 'privateMaterial','encryptionMaterial','decryptionMaterial',
 'authHeaderValue','authorizationHeader','cookieHeader','sessionHeader',
 'refreshValue','accessValue2','loginValue','signinValue','signupValue',
 'masterValue','adminValue','rootValue','superuserValue','serviceAccountValue','serviceAccountKey','serviceAccountJson','serviceAccountFile',
 'clientSecretValue','clientCredential','appSecret','appCredential','consumerSecret','developerSecret','merchantSecret','vendorSecret','partnerSecret','workspaceSecret','tenantSecret','projectSecret',
 'webhookValue','webhookString','hmacValue','hmacString','signatureValue2','signingValue',
 'saltString','hashString','nonceString','ivString','cipherString',
 // Korean new
 '접속값','로그인값','인증문자열','보안문자열','공유문자열','복구문자열','백업문자열','세션문자열','쿠키문자열','토큰문자열','키문자열','암호문자열','비밀번호문자열','비번문자열','계좌문자열','카드문자열',
 '접속정보','로그인정보','인증본문','보안본문','공유본문','복구본문','세션본문','쿠키본문',
 '접속자료','로그인자료','인증자료','보안자료','공유자료','복구자료','세션자료',
 '접속내용','로그인내용','공유내용','복구내용','세션내용',
 '와이파이정보','공유기정보','라우터정보','모뎀정보','인터넷정보',
 '지문자료','얼굴자료','생체자료','홍채자료','음성자료','패턴자료','잠금자료','지문본문','패턴본문','잠금본문','지문문자열','패턴문자열',
 '맥자료','기기자료','하드웨어자료','일련번호자료','맥정보','기기정보값',
 '인증앱문자열','인증앱자료','인증앱본문','otp값','totp값','jwt값','시드문자열','니모닉문자열','시드자료','니모닉자료','시드본문','니모닉본문',
 '복구단어','백업단어','시드단어','니모닉단어','복구문구','백업문구','시드문구','니모닉문구','인증문구','보안문구','공유문구','접속문구','로그인문구',
 '개인자료','개인본문','개인문자열','신분자료','신분본문','여권자료','면허자료','주민자료','사업자자료','법인자료',
 '금고자료','현관자료','출입자료','도어락자료','키패드자료','금고본문','현관본문','출입본문',
 '계좌자료','통장자료','카드자료2','계좌본문','통장본문',
 // suffix *Text/*Info/*Data new stems
 'loginText','signinText','credentialText','seedText','walletText','cardText','accountText','pinText','authText2','sessionText','cookieText','bearerText','otpText','totpText',
 'loginInfo','signinInfo','credentialInfo','seedInfo','walletInfo','cardInfo2','accountInfo','pinInfo','sessionInfo','cookieInfo',
 'loginData','signinData','credentialData','seedData','walletData','cardData2','accountData','pinData','sessionData','cookieData',
 // *Record/*Entry/*Item new stems
 'loginRecord','credentialRecord','seedRecord','walletRecord','cardRecord','accountRecord','sessionRecord','cookieRecord',
 // device identifiers new
 'serialValue','serialString','serialText','deviceValue','hardwareValue','cpuValue','diskValue','bluetoothValue','wifiValue','macValue','macString','macText','macData','macInfo',
 'deviceUuid','hardwareUuid','cpuUuid','diskUuid','bluetoothUuid','deviceIdentifier','hardwareIdentifier','cpuIdentifier','diskIdentifier',
 'advertisingIdentifier','androidIdentifier','iosIdentifier','appleIdValue','googleIdValue',
 // biometric new
 'irisValue','retinaValue','palmValue','veinValue','fingerValue','faceValue','voiceValue','biometricText','fingerprintText','irisText','faceText','voiceText',
 'irisData','retinaData','palmData','veinData','faceData','voiceData','irisTemplate','retinaTemplate','palmTemplate','faceTemplate','voiceTemplate',
]){
  const bk=buildBackup({cases:[],settings:{},[k]:V});
  chk('secretKey '+k, !JSON.stringify(bk).includes(V) && backupHasSecrets({[k]:V})===true);
}
// normal preserve
for(const k of ['loginName','signinName','credentialName','seedName','walletName','cardName','accountName','pinName','sessionName','cookieName','otpName','jwtName','macTitle','deviceTitle','hardwareTitle','serialName','irisName','faceName','voiceName','접속이름','로그인이름','공유이름','복구이름','세션이름','쿠키이름','와이파이이름','지문명칭','패턴명칭','잠금명칭','기기이름','맥이름','시드이름','니모닉이름','개인정보처리방침','접속위치','로그인위치','공유위치','기기위치','맥위치','hardwareModel','deviceModel','cpuModel','diskModel','bluetoothName','wifiName','advertisingName','androidName','serviceAccountName','clientName','appName','consumerName','merchantName','webhookName','hmacName','saltName','hashName','nonceName']){
  const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
  chk('normalKey '+k, JSON.stringify(bk).includes('NORMALVALUE'), JSON.stringify(bk).slice(0,200));
}
// memo markers new
for(const t of [
 '접속 값 '+V,'로그인 값 '+V,'공유 값 '+V,'복구 값 '+V,'세션 값 '+V,'쿠키 값 '+V,'와이파이 값 '+V,'공유기 값 '+V,'라우터 값 '+V,
 '인증앱 값 '+V,'시드 값 '+V,'니모닉 값 '+V,'복구 단어 '+V,'시드 단어 '+V,'니모닉 단어 '+V,'복구 문구 '+V,'시드 문구 '+V,
 '접속 정보 '+V,'로그인 정보 '+V,'공유 정보 '+V,'기기 정보 '+V,'맥 정보 '+V,'하드웨어 정보 '+V,
 '지문 자료 '+V,'얼굴 자료 '+V,'생체 자료 '+V,'패턴 자료 '+V,'잠금 자료 '+V,'홍채 값 '+V,'음성 값 '+V,'정맥 값 '+V,'손바닥 값 '+V,
 'OTP 값 '+V,'TOTP 값 '+V,'JWT 값 '+V,'otp '+V,'totp '+V,
 '개인 자료 '+V,'신분 자료 '+V,'여권 자료 '+V,'면허 자료 '+V,'주민 자료 '+V,
 '금고 자료 '+V,'현관 자료 '+V,'출입 자료 '+V,'도어락 값 '+V,'키패드 값 '+V,
 '계좌 자료 '+V,'통장 자료 '+V,'카드 자료 '+V,
 '접속 문자열 '+V,'로그인 문자열 '+V,'공유 문자열 '+V,'인증 문자열 '+V,'보안 문자열 '+V,
 '와이파이 정보 '+V,'공유기 정보 '+V,'라우터 정보 '+V,'모뎀 정보 '+V,
 '기기 값 '+V,'하드웨어 값 '+V,'일련번호 자료 '+V,'맥 자료 '+V,'블루투스 주소 '+V,'블루투스 값 '+V,
 '인증 본문 '+V,'보안 본문 '+V,'공유 본문 '+V,'복구 본문 '+V,'세션 본문 '+V,
]){
  const r=redactSecretsInText(t);
  chk('memo '+t+' -> '+r, r!==t && !r.includes('ZZVALUE'));
}
for(const t of ['접속 이름 안내','로그인 이름표','공유 이름','복구 이름','세션 이름','기기 이름','맥 이름','지문 명칭','패턴 명칭','와이파이 이름','공유기 이름표','개인정보 처리방침 안내','접속 위치 확인','기기 위치','시드 이름','니모닉 이름','계좌 이름 안내','카드 이름표','금고 위치','현관 위치']){
  chk('memoNormal '+t+' -> '+redactSecretsInText(t), redactSecretsInText(t)===t);
}

// amount fields new
for(const f of ['paidValue','receivedValue','depositSum','sumDeposit','totalDeposit','cashReceived','moneyIn','inflowValue','inflowSum','입금합계','수금합계','받은합계','수령합계','결제합계','송금합계','이체합계','정산합계','입금액수','수금액수','받은액수','수령액수','결제액수','입금총합','수금총합','받은총액','수령총액','결제총액','송금총액','이체총액','정산총액','입금된돈','받은현금','수령현금','입금현금','cashSum','sumCash','totalCash','moneySum','sumMoney','totalMoney','wonValue','krwValue','wonSum','krwSum','amountWon','valueKrw','금액합계','총금액','합계금액',]){
  const v={id:'p1',[f]:100,date:OLD,memo:'계약금'};
  chk('amtSan '+f, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))));
  chk('amtMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// amount objects new
for(const amt of [{paidValue:100},{receivedValue:100},{depositSum:100},{입금합계:100},{수령합계:100},{totalWon:100},{sumWon:100},{wonTotal:100},{krwTotal:100},{totalKrw:100},{금액합계:100},{총금액:100},{합계:100},{total:100},{sum:100},{value:100},{amt:100},{moneyValue:100},{cashValue:100},{won:100},{krw:100},{원:100},{금액값:100},{입금값:100},{수령값:100}]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtObj '+JSON.stringify(amt), paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))));
  chk('amtObjMerge '+JSON.stringify(amt), paidOf(M({id:'c1',title:'A',paymentsLog:[]},{id:'c1',title:'A',paymentsLog:[v]}))===100);
}
// amount string variants
for(const [amt,exp] of [['100만원',100],['100만 원',100],['1,000,000원',100],['1000000원',100],['₩1000000',100],['100.0',100],[' 100 ',100],['+100',100],['일백만원',100],['100만',100],['1백만',100],['1000000',100]]){
  const v={id:'p1',amount:amt,date:OLD,memo:'계약금'};
  chk('amtStr '+amt, paidOf(sanitizeStoredCase({id:'c1',title:'A',paymentsLog:[v]}))===exp);
}
// date fields new dedupe
for(const f of ['입금시각','수금시각','결제시각','송금시각','이체시각','정산시각','거래시각','수령시각','받은시각','입금시점','결제시점','송금시점','거래시점','paidMoment','depositMoment','receivedMoment','transferMoment','settledMoment','paymentMoment','입금연월일','결제연월일','거래연월일','수령연월일','paidYmd','depositYmd','receivedYmd','transferYmd','paymentYmd','입금날','수금날','결제날','송금날','이체날','정산날','거래날','수령날짜','받은날짜','입금일자값','결제일자값']){
  const v={id:'p1',amount:100,[f]:OLD,memo:'계약금'};
  chk('dateDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))));
  // distinct date should preserve as separate
  const v2={id:'p9',amount:100,[f]:NEW,memo:'잔금'};
  chk('dateDistinct '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v2]}))===200);
}
// memo fields new
for(const f of ['입금설명','결제설명','송금설명','이체설명','수령설명','정산설명','거래설명','입금비고','결제비고','송금비고','수령비고','입금적요','결제적요','송금적요','paymentDesc','depositDesc','transferDesc','receivedDesc','paymentRemark','depositRemark','transferRemark','입금문구','결제문구','송금문구','paymentText','depositText','transferText','memoText','noteText','commentText','remarkText','descText','입금글','결제글','메모글','비고글','paymentContent','depositContent','입금본문','메모본문','비고본문']){
  const v={id:'p1',amount:100,date:OLD,[f]:'계약금'};
  chk('memoDedupe '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[nb]},{id:'c1',title:'A',paymentsLog:[v]}))));
}
// record id fields new
for(const f of ['depositRef','paymentRef','receiptRef','ledgerRef','txnRef','transactionRef','입금참조','결제참조','송금참조','거래참조','전표참조','depositNo','paymentNo','receiptNo','ledgerNo','txnNo','transactionNo','depositNum','paymentNum','receiptNum','입금식별자','결제식별자','거래식별자','전표식별자','depositIdentifier','paymentIdentifier','transactionIdentifier','입금키값','결제키값','거래키값','depositUuid','paymentUuid','transactionUuid','입금uuid','결제uuid']){
  const cur={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  const inc={id:'c1',title:'A',paymentsLog:[{[f]:'p1',amount:100,date:OLD,memo:'계약금'}]};
  chk('recId '+f, paidOf(M(cur,inc))===100, String(paidOf(M(cur,inc))));
  chk('recIdSan '+f, paidOf(sanitizeStoredCase(cur))===100);
}
// list aliases new
for(const f of ['depositHistory','transferHistory','receiptHistory','ledgerEntries','paymentEntries','depositEntries','입금히스토리','결제히스토리','수금내역','입금내역목록','결제목록','송금목록','이체목록','수령목록','정산기록','정산내역','정산목록','거래기록','거래내역','거래목록','입금자료','결제자료','수금자료','paymentsData','depositData','paymentRows','depositRows','receiptRows','입금행','결제행','paymentItems','depositItems','receiptItems','입금항목','결제항목','수금항목']){
  const inc={id:'c1',title:'A',[f]:[base]};
  chk('listAliasMerge '+f, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))));
  chk('listAliasSan '+f, paidOf(sanitizeStoredCase(inc))===100, String(paidOf(sanitizeStoredCase(inc))));
}
for(const f of ['extraWorkItems','additionalItems','addedWork','addedItems','추가작업항목','부대공사','별도공사','추가내역','부가내역','extraRows','additionalRows','addRows','추가행','extraEntries','additionalEntries']){
  const inc={id:'c1',title:'A',[f]:[{id:'e1',label:'추가',amount:50}]};
  chk('extraAliasMerge '+f, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1, JSON.stringify(M({id:'c1',title:'A',extraLines:[]},inc).extraLines));
  chk('extraAliasSan '+f, (sanitizeStoredCase(inc).extraLines||[]).length===1);
}
// case id fields new
for(const f of ['siteRef','projectRef','jobRef','workRef','현장참조','공사참조','작업참조','siteIdentifier','projectIdentifier','jobIdentifier','현장식별자','공사식별자','작업식별자','caseIdentifier','siteUuid','projectUuid','jobUuid','현장uuid','공사uuid','caseUuid','siteGuid','projectGuid','현장guid','caseGuid','현장식별번호','공사식별번호','siteCode2','projectCode2','jobCode','workCode','현장코드','공사코드','작업코드','caseCode']){
  const out=applyMerge([{id:'c1',title:'A',paymentsLog:[base]}],[{[f]:'c1',title:'A',paymentsLog:[base]}]);
  chk('caseId '+f, out.length===1 && paidOf(out[0])===100, 'len='+out.length+' paid='+(out[0]?paidOf(out[0]):'-'));
  chk('caseIdSan '+f, sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id==='c1', sanitizeStoredCase({[f]:'c1',title:'A',paymentsLog:[base]}).id);
}
// deletion flags new
for(const flag of [{voided:true},{invalidated:true},{annulled:true},{revoked:true},{retracted:true},{withdrawn:true},{superseded:true},{obsolete:true},{deprecated:true},{gone:true},{wiped:true},{binned:true},{archivedDeleted:true},
 {isVoided:true},{isInvalidated:true},{isAnnulled:true},{isRevoked:true},{isWithdrawn:true},{isSuperseded:true},{isObsolete:true},{isGone:true},{isWiped:true},
 {status:'voided'},{status:'invalidated'},{status:'annulled'},{status:'revoked'},{status:'withdrawn'},{status:'superseded'},{status:'obsolete'},{status:'gone'},{status:'wiped'},
 {voidedAt:NEW},{invalidatedAt:NEW},{annulledAt:NEW},{revokedAt:NEW},{withdrawnAt:NEW},{supersededAt:NEW},{wipedAt:NEW},{goneAt:NEW},
 {무효화됨:true},{취소화됨:true},{폐기화됨:true},{삭제화됨:true},{제거화됨:true},{무효처리:true},{취소처리:true},{폐기처리:true},{삭제처리:true},{제거처리:true},
 {상태:'무효화'},{상태:'취소됨'},{상태:'삭제처리'},{상태:'폐기처리'},{삭제상태:'무효'},{삭제상태:'폐기'},{삭제상태:'취소'},
 {lifecycle:'voided'},{lifecycle:'invalidated'},{visibility:'gone'},{visibility:'wiped'},{visibility:'voided'},
 {deletedFlag:true},{removedFlag:true},{isDeletedFlag:true},{삭제표시:true},{제거표시:true},{무효표시:true},{tombstone:true},{isTombstone:true},{tombstoned:true}]){
  const c={id:'c1',title:'A',paymentsLog:[{...base,...flag}]};
  chk('delFlagMerge '+JSON.stringify(flag), paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))===0, String(paidOf(M(c,{id:'c1',title:'A',paymentsLog:[base]}))));
  chk('delFlagSan '+JSON.stringify(flag), paidOf(sanitizeStoredCase(c))===0, String(paidOf(sanitizeStoredCase(c))));
}
// deleted case id fields new
for(const f of ['voidedCaseId','invalidatedCaseId','annulledCaseId','revokedCaseId','withdrawnCaseId','supersededCaseId','obsoleteCaseId','goneCaseId','wipedCaseId','binnedCaseId','deprecatedCaseId','retractedCaseId',
 '무효화현장','취소화현장','폐기화현장','삭제화현장','무효처리현장','취소처리현장','폐기처리현장','삭제처리현장','제거처리현장','무효된현장','취소된현장2','폐기된현장2',
 'voidedId','invalidatedId','annulledId','revokedId','withdrawnId','supersededId','goneId','wipedId']){
  const del=[{[f]:'c9',at:NEW}];
  chk('delCaseField '+f, sanitizeDeletedCases(del)[0]?.id==='c9', JSON.stringify(sanitizeDeletedCases(del)));
  chk('delCaseProp '+f, applyMerge([{id:'c9',title:'A'}],[],{},{deletedThere:del}).length===0);
}
// deleted wrappers new
for(const raw of [{entries2:[{id:'c9',at:NEW}]},{values:[{id:'c9',at:NEW}]},{삭제자료:[{id:'c9',at:NEW}]},{삭제항목:[{id:'c9',at:NEW}]},{지운목록:[{id:'c9',at:NEW}]},{지운기록:[{id:'c9',at:NEW}]},{제거목록:[{id:'c9',at:NEW}]},{폐기목록:[{id:'c9',at:NEW}]},{무효목록:[{id:'c9',at:NEW}]},{voided:[{id:'c9',at:NEW}]},{invalidated:[{id:'c9',at:NEW}]},{withdrawn:[{id:'c9',at:NEW}]},{gone:[{id:'c9',at:NEW}]},{wiped:[{id:'c9',at:NEW}]},{tombstones:[{id:'c9',at:NEW}]},{삭제자료:{c9:NEW}},{values:{c9:NEW}},{tombstones:{c9:NEW}}]){
  chk('delWrap '+JSON.stringify(raw), sanitizeDeletedCases(raw).some(x=>x.id==='c9'), JSON.stringify(sanitizeDeletedCases(raw)));
  chk('delWrapMerge '+JSON.stringify(raw), mergeDeletedCases([],raw,[]).some(x=>x.id==='c9'));
}
// case wrappers new
const caseObj={id:'c1',title:'A',paymentsLog:[base]};
for(const w of ['row','entry2','detail','details','info','자료','항목','세부','상세','현장자료','공사자료','작업자료','현장항목','공사항목','caseInfo','siteInfo','jobInfo','workInfo','projectInfo','caseDetail','siteDetail','현장세부','공사세부','object','obj','doc','document','문서','레코드','현장레코드']){
  const obj={cases:[{[w]:caseObj}]};
  const r=parseBackupText(JSON.stringify(obj));
  chk('caseWrapBackup '+w, !!(r&&r.rawCases.length===1&&r.rawCases[0].id==='c1'&&paidOf(sanitizeStoredCase(r.rawCases[0]))===100), JSON.stringify(r?.rawCases));
  const s=sanitizeStoredCase({[w]:caseObj});
  chk('caseWrapSan '+w, s.id==='c1'&&paidOf(s)===100, s.id+'/'+paidOf(s));
}
// backup top wrappers new (via findWrapped generic may pass)
for(const w of ['자료2','항목','세부','상세','문서','레코드','detail','details','info','object','doc','document','rows','entries','values','목록','기록','내역']){
  const r=parseBackupText(JSON.stringify({[w]:{cases:[caseObj]}}));
  chk('backupWrap '+w, !!(r&&r.rawCases.length===1&&r.rawCases[0].id==='c1'), JSON.stringify(r?.rawCases));
  const r2=parseBackupText(JSON.stringify({[w]:[caseObj]}));
  chk('backupWrapArr '+w, !!(r2&&r2.rawCases.length===1&&r2.rawCases[0].id==='c1'), JSON.stringify(r2?.rawCases));
}
// supplier aliases new
for(const pub of [
 {firmName:'새업체',bossName:'홍길동',firmPhone:'010-9999-8888',firmAddress:'안동시 새길 1'},
 {업체상호명:'새업체',대표자성명:'홍길동',연락처전화:'010-9999-8888',사업장주소지:'안동시 새길 1'},
 {상호이름:'새업체',사장님:'홍길동',핸드폰:'010-9999-8888',회사소재지:'안동시 새길 1'},
 {사업체명:'새업체',사업주:'홍길동',사업주전화:'010-9999-8888',사업체주소:'안동시 새길 1'},
 {tradeName:'새업체',proprietor:'홍길동',mobile:'010-9999-8888',location:'안동시 새길 1'},
 {법인명:'새업체',법인대표:'홍길동',법인전화:'010-9999-8888',법인주소:'안동시 새길 1'},
 {회사상호:'새업체',회사대표:'홍길동',회사전화:'010-9999-8888',회사소재지:'안동시 새길 1'},
 {업체대표:'홍길동',name:'새업체',업체전화:'010-9999-8888',업체소재지:'안동시 새길 1'},
 {ownerFullName:'홍길동',name:'새업체',contactNumber:'010-9999-8888',officeAddress:'안동시 새길 1'},
 {대표전화:'010-9999-8888',name:'새업체',owner:'홍길동',대표주소:'안동시 새길 1'},
]){
  const s2=supplierFromBackup({supplier:pub},{name:'옛업체',account:'KEEP'});
  chk('supplier '+JSON.stringify(pub)+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.owner==='홍길동'&&s2.phone==='010-9999-8888'&&s2.address==='안동시 새길 1'&&s2.account==='KEEP'));
}
for(const w of ['firm','업체자료','회사자료','사업자자료','법인','사업체','trade','proprietorInfo','supplierInfo','companyInfo','업체상세','회사상세','supplierDetail','companyDetail','merchant','seller','contractor','시공사','시공업체','공사 업체'.replace(' ','')]){
  const s2=supplierFromBackup({[w]:{name:'새업체',owner:'홍길동',phone:'010-9999-8888',address:'안동시 새길 1'}},{name:'옛업체',account:'KEEP'});
  chk('supplierWrap '+w+' -> '+JSON.stringify(s2), !!(s2&&s2.name==='새업체'&&s2.account==='KEEP'));
}
// record container variants: paymentsLog as map / JSON string / nested
for(const [label,log] of [
 ['mapId',{p1:base}],
 ['mapIdx',{0:base}],
 ['jsonStr',JSON.stringify([base])],
 ['jsonStrObj',JSON.stringify(base)],
 ['nestedArr',[[base]]],
 ['wrapperItems',{items:[base]}],
 ['wrapperRows',{rows:[base]}],
 ['wrapperList',{list:[base]}],
 ['wrapperData',{data:[base]}],
 ['wrapper목록',{목록:[base]}],
 ['wrapper기록',{기록:[base]}],
 ['wrapperEntries',{entries:[base]}],
 ['wrapperValues',{values:[base]}],
 ['singleObj',base],
 ['jsonStrMap',JSON.stringify({p1:base})],
]){
  const inc={id:'c1',title:'A',paymentsLog:log};
  chk('logContainerSan '+label, paidOf(sanitizeStoredCase(inc))===100, String(paidOf(sanitizeStoredCase(inc))));
  chk('logContainerMerge '+label, paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))===100, String(paidOf(M({id:'c1',title:'A',paymentsLog:[]},inc))));
}
// extraLines containers similarly
for(const [label,log] of [
 ['mapId',{e1:{id:'e1',label:'추가',amount:50}}],
 ['jsonStr',JSON.stringify([{id:'e1',label:'추가',amount:50}])],
 ['wrapperItems',{items:[{id:'e1',label:'추가',amount:50}]}],
 ['wrapperRows',{rows:[{id:'e1',label:'추가',amount:50}]}],
 ['singleObj',{id:'e1',label:'추가',amount:50}],
]){
  const inc={id:'c1',title:'A',extraLines:log};
  chk('extraContainerSan '+label, (sanitizeStoredCase(inc).extraLines||[]).length===1, JSON.stringify(sanitizeStoredCase(inc).extraLines));
  chk('extraContainerMerge '+label, (M({id:'c1',title:'A',extraLines:[]},inc).extraLines||[]).length===1);
}
// empty/0/null overwrite boundaries
{
  const cur={id:'c1',title:'A현장',phone:'010-1111-2222',memo:'중요메모',paymentsLog:[base],extraLines:[{id:'e1',label:'추가',amount:50}],sizeValue:30,clientName:'김철수'};
  for(const inc of [
    {id:'c1',title:0,phone:0,memo:0,clientName:0,sizeValue:0},
    {id:'c1',title:false,phone:false,memo:false,clientName:false},
    {id:'c1',title:[],phone:[],memo:[],clientName:[]},
    {id:'c1',title:{},phone:{},memo:{},clientName:{}},
    {id:'c1',paymentsLog:[{id:'p1',amount:null,date:null,memo:null}]},
    {id:'c1',paymentsLog:[{id:'p1',amount:'',date:'',memo:''}]},
    {id:'c1',paymentsLog:[{id:'p1',amount:false,date:false,memo:false}]},
    {id:'c1',extraLines:[{id:'e1',label:'',amount:0}]},
    {id:'c1',extraLines:[{id:'e1',label:null,amount:null}]},
    {id:'c1',extraLines:[]},
    {id:'c1',paymentsLog:'[]'},
    {id:'c1',paymentsLog:{}},
    {id:'c1',title:'\u200b',phone:'\u200b',memo:'\u200b'},
    {id:'c1',title:'-',phone:'-',memo:'-'},
    {id:'c1',title:'없음',phone:'없음',memo:'없음'},
  ]){
    const out=M(cur,inc);
    chk('emptyOverwrite2 '+JSON.stringify(inc)+' -> '+JSON.stringify({t:out.title,p:out.phone,m:out.memo,c:out.clientName,paid:paidOf(out),extra:out.extraLines}),
      out.title==='A현장'&&paidOf(out)===100&&(out.extraLines||[]).length===1);
  }
}
// storage wrappers new + deleted containers
{
  const store={}; globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const K='aiSiteManager.v1';
  for(const w of ['detail','info','자료','항목','문서','rows','entries','values','목록','기록']){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({[w]:{cases:[caseObj]}});
    const s=loadState();
    chk('storageWrap '+w, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100, JSON.stringify(s.cases.map(c=>c.id)));
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify({[w]:[caseObj]});
    const s2=loadState();
    chk('storageWrapArr '+w, s2.cases.length===1&&s2.cases[0].id==='c1', JSON.stringify(s2.cases.map(c=>c.id)));
  }
  for(const [label,val] of [
    ['삭제자료',{cases:[caseObj],deletedCases:{삭제자료:[{id:'c9',at:NEW}]}}],
    ['tombstones',{cases:[caseObj],deletedCases:{tombstones:[{id:'c9',at:NEW}]}}],
    ['지운목록',{cases:[caseObj],지운목록:[{id:'c9',at:NEW}]}],
    ['제거목록',{cases:[caseObj],제거목록:[{id:'c9',at:NEW}]}],
    ['voidedCases',{cases:[caseObj],voidedCases:[{id:'c9',at:NEW}]}],
    ['tombstoneCases',{cases:[caseObj],tombstoneCases:[{id:'c9',at:NEW}]}],
    ['삭제현장목록',{cases:[caseObj],삭제현장목록:[{id:'c9',at:NEW}]}],
  ]){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify(val);
    chk('storageDel '+label, loadState().deletedCases.some(x=>x.id==='c9'), JSON.stringify(loadState().deletedCases));
  }
  // cases as map / json string in storage
  for(const [label,val] of [
    ['casesMap',{cases:{c1:caseObj}}],
    ['casesJsonStr',{cases:JSON.stringify([caseObj])}],
    ['casesWrapperItems',{cases:{items:[caseObj]}}],
    ['casesWrapperRows',{cases:{rows:[caseObj]}}],
    ['casesWrapper목록',{cases:{목록:[caseObj]}}],
  ]){
    for(const k of Object.keys(store)) delete store[k];
    store[K]=JSON.stringify(val);
    const s=loadState();
    chk('storageCases '+label, s.cases.length===1&&s.cases[0].id==='c1'&&paidOf(s.cases[0])===100, JSON.stringify(s.cases));
  }
}

{
  // 서술 메모·이름 칸 오탐 확인
  for(const t of ['접속 정보 확인','로그인 정보 안내','공유 자료 전달','기기 정보 확인','카드 정보 확인','개인 정보 처리방침','인증 정보 확인 완료','와이파이 정보 안내','지문 자료 없음','복구 단어 안내','기기 값 확인','맥 정보 안내문','JWT 안내','접속 이름 안내']){
    chk('memoNormal2 '+t, redactSecretsInText(t)===t);
  }
  for(const k of ['deviceModel','hardwareModel','macName','faceName','loginName','signinName','masterName','saltName','apiName','기기이름','맥이름','접속이름','개인정보처리방침','기기위치']){
    const bk=buildBackup({cases:[],settings:{},[k]:'NORMALVALUE'});
    chk('normalKey2 '+k, JSON.stringify(bk).includes('NORMALVALUE'));
  }
  const s=supplierFromBackup({firm:{firmName:'새업체',bossName:'홍길동',firmPhone:'010-9999-8888',firmAddress:'안동시 새길 1'}},{name:'옛업체',account:'KEEPACC'});
  chk('supplierKeep', s.name==='새업체'&&s.account==='KEEPACC');
  const distinct=M({id:'c1',title:'A',paymentsLog:[nb]},
    {id:'c1',title:'A',paymentsLog:[{id:'p9',amount:100,입금시점:NEW,입금설명:'잔금'}]});
  chk('다른 입금 보존 (입금시점/입금설명 칸)', paidOf(distinct)===200);
}
console.log(`round992 저장·병합 축 ${n}개 통과`);
