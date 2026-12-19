// 장부 백업 파일 (라운드62) — 공급자 비밀 정보 분리.
// 백업 파일이 카톡·메일로 새면 손님 정보뿐 아니라 계좌·사업자번호·API 키까지
// 같이 나간다. 백업에는 API 키와 공급자 계좌·사업자번호를 넣지 않는다.
// (그 값들은 이 폰 설정에만 있고, 새 폰에서는 직접 다시 넣는다.)
// 라운드131: 비밀값은 settings.apiKey만이 아니다 — 현장 안 지원금 신청자
// 사업자번호(cases[].subsidyApplicant.bizNo)처럼 장부 깊숙이 들어 있는 값도
// 백업에 그대로 실려 나갔다. 안내 문구는 "사업자번호는 넣지 않았습니다"였으므로
// 키 이름 기준으로 재귀 제거해 문구와 실제 파일을 일치시킨다.
import { DEFAULT_RATES, mergeRates } from './rates.js';
import { normalizeAgencyFeeRate } from './share.js';
import { normalizeISODate } from './date.js';
// 라운드762: 표기 변형 id·위험 키·BigInt/Date 값이 백업을 갈라거나 죽였다.
const canonId = (v) => {
  const raw = typeof v === 'string' ? v
    : (typeof v === 'number' && Number.isFinite(v) ? String(v) : '');
  const t = raw.normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  const chars = [...t];
  if (chars.length <= 300) return t;
  const suffix = t.match(/-(\d{1,6})$/);
  return suffix ? chars.slice(0, 300 - suffix[0].length).join('') + suffix[0] : chars.slice(0, 300).join('');
};
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

// 라운드534: 키 이름이 달라도 비밀값은 백업에 실리지 않게 넓힌다.
const SECRET_KEYS = new Set(['apiKey', 'geminiKey', 'account', 'bizNo', 'pin', 'password', 'token', 'secret']);
// 라운드562: 키 이름 변형(geminiApiKey·api_key·accessToken·accountNo·bizNumber·
// pinCode)이 정확 일치 검사를 빠져나가 백업에 실렸다. 정규화한 이름으로 패턴 판정한다.
function isSecretKey(k) {
  if (SECRET_KEYS.has(k)) return true;
  // 라운드782: 포함 기준 판정이 accountantName(account)·secretaryName(secret)·
  // tokenCount(token) 같은 정상 키를 지웠고, session·securityCode·
  // routingNumber·swiftCode·driverLicense·private·encryption·refresh·
  // cardExpiry는 빠져나갔다 — camelCase 토큰 단위로 판정한다.
  const n = String(k).normalize('NFKC').toLowerCase().replace(/[^a-z0-9가-힣]/g, '');
  // 라운드852: 계좌이름·사업자이름처럼 이름/위치/종류 칸은 값이 아니다
  // (계좌번호이름처럼 번호·코드 뒤에 붙은 이름은 그대로 비밀 칸이다).
  if (/(이름|명칭|위치|종류|상태|여부)$/.test(n)
    && !/(번호|코드|암호|비번|비밀번호)(이름|명칭|위치|종류|상태|여부)$/.test(n)) return false;
  // 라운드802: 인증코드·보안코드·통장번호·현관비번·비번 칸이 빠져나갔다.
  // 라운드812: 카드번호·법인번호·금고번호·현관/출입코드·보안번호·공인/금융
  // 인증서·건강보험번호·간편인증번호 칸도 같은 비밀값이다 (카드이름·현관문·
  // 출입구·보안점검 같은 정상 칸은 통과).
  // 라운드822: 암호(암호화는 제외)·핀번호·보안/접근/마스터/복구/백업/서명/
  // 세션키·택배함 번호 칸도 비밀값이다 (암호화여부·접근성·마스터플랜은 통과).
  // 라운드862: 회원·보험·연금·신분증·생체·열쇠·잠금·승인·쿠폰 번호/코드/키와
  // 스마트키도 개인·가치 식별값이다 (계약·주문·송장·예약 번호 같은 업무
  // 기록 번호는 그대로 둔다).
  if (/(회원|멤버십|적립|보험|연금|신분증|학생증|사원증|출입증|지문|얼굴|생체|홍채|음성|정맥|열쇠|자물쇠|잠금|해제|개방|입장|승인|쿠폰|상품권|포인트|마일리지|차키)(번호|코드|키)|스마트키/.test(n)) return true;
  // 라운드882: 건강보험증번호·주민등록증번호처럼 증이 낀 번호 칸도 개인 식별값이다.
  if (/(보험증|등록증|면허증)(번호|코드)/.test(n)) return true;
  // 라운드892: 표지 자체가 칸 이름인 경우(핀·열쇠·금고·신분증·인증서·
  // 간편인증·차키)도 그 값은 코드·번호다 (금고위치·열쇠이름 같은
  // 이름/위치 칸은 위 메타데이터 규칙으로 통과).
  if (['핀', '열쇠', '자물쇠', '신분증', '보험증', '등록증', '면허', '금고',
    '사물함', '택배함', '우편함', '인터폰', '차키',
    '인증서', '간편인증', '생년월일', '차량번호', '번호판', '외국인번호',
    // 라운드902: 토큰·인증앱 단독 칸과 토큰값·인증값·비밀값·카드값처럼
    // 값/문자열이 붙은 칸도 값 자체다.
    '토큰', '인증앱'].includes(n)) return true;
  if (/(토큰|인증|비밀|카드|면허|주민|사업자|여권|보안|핀|암호|계좌|비밀번호|비번)(값|문자열)$/.test(n)) return true;
  if (/(생년월일|차량번호|번호판)$/.test(n)) return true;
  // 라운드872: 사원·직원·환자·진료·처방·손바닥 번호와 학번, 장소+열쇠
  // (현관열쇠·금고열쇠) 칸도 개인·출입 식별값이다 (고객·계약 번호는 업무 기록).
  if (/(사원|직원|환자|진료|처방|손바닥)(번호|코드|키)/.test(n) || n === '학번'
    || (/열쇠$/.test(n) && n.length > 2)) return true;
  if (n === 'pass' || n === 'code') return true; // 라운드872 이름 자체가 pass/code인 칸
  // 라운드862: 장소·가전 이름을 일일이 나열하면 새 *코드(도서관코드·
  // 카메라코드)가 빠져나간다 — *코드는 기본 비밀값으로 보고 분류 코드
  // (상태·상품·지역·우편 등)만 통과시킨다 (*Key 일반화와 같은 규칙).
  if (/코드$/.test(n) && n.length > 2
    && !/^(상태|분류|상품|품목|색상|사이즈|종류|지역|국가|우편|페이지|오류|에러|결과|그룹|단위|통화|언어|정렬|검색|필터|은행|지점|공항|역|바|유니)코드$/.test(n)) return true;
  if (/(계좌|사업자|주민|비밀번호|비번|인증키|인증코드|비밀키|개인키|보안카드|보안코드|보안번호|인증번호|공동인증서|공인인증서|금융인증서|간편인증번호|api키|여권|운전면허|면허번호|도어락|공동현관|현관비번|현관코드|출입번호|출입코드|키패드|통장|카드번호|신용카드|체크카드|법인번호|법인등록|금고번호|건강보험번호|암호화키|암호(?!화)|핀번호|핀코드|보안키|접근키|액세스키|마스터키|복구키|백업키|서명키|세션키|택배함번호|택배함코드|택배함암호|(?:금고|사물함|우편함|창고|사무실|주차장|엘리베이터|경비실|현관문|로비|옥상|계단실|인터폰|공동현관|지하실|복도|화장실|다용도실|보일러실|세탁실|베란다|대문|쪽문|뒷문|앞문|출입문|안방|주방|욕실|침실|서재|옷방|차고|마당|테라스|거실|카드|다락|헛간|발코니|옥탑|기계실|전기실|펌프실|관리실|경비|상가|점포|학원|병원|학교|교회|보일러|에어컨|냉장고|세탁기|건조기|식기세척기|인덕션|오븐|전자레인지|청소기|공기청정기|가습기|제습기|선풍기|히터|온수기|정수기|비데|샤워|변기|싱크대|가스레인지|후드|식당|카페|약국|시장|호텔|모텔|펜션|민박|콘도|리조트|수영장|헬스장|사우나|미용실|이발소)(?:코드|번호|암호|비번)|(?:지문|얼굴|생체|홍채|음성|정맥)(?:정보|데이터|인증|코드)|외국인등록번호|(?:국민연금|고용보험|의료보험|산재보험)번호)/.test(n)) return true;
  const tokens = String(k).normalize('NFKC')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
    // 라운드822: loginToken2·apiKey2·pin2처럼 숫자 붙은 이름도 같은 비밀 칸이다
    // (gateCode2 같은 정상 이름은 건드리지 않는다).
    .map((t) => t.replace(/^(token|key|pin|pwd|pw|otp|code|secret|auth|credential|credentials|password|passcode)\d+$/, '$1')).filter(Boolean);
  // 라운드852: gateCode2는 기존대로 정상 이름이다 — 숫자 접미사 정규화로
  // 출입 코드로 오인하지 않게 이 조합만 되돌린다.
  if (tokens.length === 2 && tokens[0] === 'gate' && tokens[1] === 'code'
    && /code\d+$/i.test(String(k).normalize('NFKC').replace(/[^a-z0-9]/gi, ''))) return false;
  const has = (...ts) => ts.some((t) => tokens.includes(t));
  // 라운드802: 카드 유효기간(cardExpiryDate)은 날짜 메타데이터가 아니라 카드 값이다.
  // (서류 만료일 expiryDate는 정상 기록이라 그대로 둔다.)
  if (has('card') && has('expiry', 'exp', 'cvc', 'cvv')) return true;
  // 라운드792: 개수·날짜·켜짐 같은 메타데이터 칸(passwordChangedAt·pinCount·
  // sessionCount·cookieConsent·privateMemo)은 값이 아니라 백업에서 지우지 않는다.
  const last = tokens[tokens.length - 1];
  // 라운드892: birthDate는 날짜 메타데이터가 아니라 생년월일 값이다.
  if (has('birth') && has('date', 'day')) return true;
  if (tokens.length > 1 && ['count', 'counts', 'date', 'at', 'enabled', 'consent',
    'memo', 'note', 'type', 'status', 'provider', 'name',
    // 라운드902: passwordStringLength 같은 길이·크기 메타데이터는 값이 아니다.
    'length', 'size', 'len'].includes(last)) return false;
  // 토큰 자체가 비밀인 이름 (secretary·accountant 같은 다른 토큰은 통과)
  if (has('pin', 'pwd', 'pw', 'jwt', 'rrn', 'otp', 'totp', 'authenticator', 'dsn', 'ssn', 'session', 'private', 'encryption', 'decryption', 'decrypt',
    'refresh', 'credential', 'credentials', 'password', 'passwd', 'passcode', 'passphrase',
    'cvv', 'cvc', 'iban', 'passport', 'account', 'acct', 'secret', 'cookie', 'bearer',
    'jumin', 'authorization', 'mnemonic', 'keystore', 'swift', 'routing', 'csrf', 'xsrf',
    // 라운드892: 약어 cred/creds·authn/authz·생년월일(dob)·차대번호(vin)·
    // 기기 식별자(imei)도 같은 비밀·개인 식별값이다.
    'cred', 'creds', 'authn', 'authz', 'dob', 'birthdate', 'vin', 'imei')) return true;
  // 라운드892: 표지 자체가 칸 이름인 영문 금고류(vault·keypad·keybox)도
  // 그 값은 출입 코드다 (vaultName 같은 이름 칸은 메타데이터 규칙으로 통과).
  if (tokens.length === 1 && ['vault', 'safe', 'keypad', 'keybox', 'lockbox', 'safebox'].includes(tokens[0])) return true;
  // 라운드902: 표지 자체가 칸 이름인 signature·cert·license·serial·wallet·
  // seed·recovery·mfa·biometric·fingerprint·webhook·hmac도 그 값은
  // 서명·인증서·라이선스·지갑·시드 값이다 (signatureName·serialNumber·
  // walletName 같은 이름/업무 번호 칸은 메타데이터·기존 규칙으로 통과).
  if (tokens.length === 1 && ['signature', 'sig', 'hmac', 'webhook', 'cert',
    'certificate', 'license', 'serial', 'activation', 'wallet', 'seed',
    'recovery', 'mfa', 'biometric', 'fingerprint', 'voiceprint', 'faceprint'].includes(tokens[0])) return true;
  if (tokens.length === 2 && tokens[0] === 'two' && tokens[1] === 'factor') return true;
  // 라운드902: 비밀 표지 뒤 string/val/num/no가 붙은 칸(tokenString·
  // authString·keyVal·codeNum·walletString)도 값 자체다. 분류 코드·
  // 공개 키 접두(statusCodeString·publicKeyString 등)는 통과시킨다.
  if (tokens.length > 1 && ['string', 'val', 'num', 'no'].includes(last)) {
    const STEMS = ['token', 'auth', 'code', 'key', 'cred', 'creds', 'pass', 'pin',
      'secret', 'session', 'cookie', 'bearer', 'private', 'encryption', 'signing',
      'verification', 'reset', 'share', 'invite', 'login', 'access', 'refresh',
      'otp', 'totp', 'jwt', 'account', 'bank', 'card', 'biz', 'passport',
      'license', 'wallet', 'seed', 'recovery', 'mnemonic', 'keystore', 'cert',
      'certificate', 'signature', 'hmac', 'webhook', 'password', 'passwd'];
    const stemIdx = tokens.findIndex((t) => STEMS.includes(t));
    if (stemIdx >= 0) {
      const benign = stemIdx > 0 && tokens.slice(0, stemIdx).every((t) => [
        'public', 'sort', 'region', 'content', 'trade', 'rate', 'month', 'photo',
        'version', 'category', 'cache', 'primary', 'foreign', 'unique', 'row',
        'item', 'map', 'group', 'index', 'search', 'filter', 'storage', 'theme',
        'locale', 'language', 'currency', 'type', 'status', 'base', 'cell',
        'memo', 'draft', 'open', 'list', 'page', 'zip', 'postal', 'area',
        'country', 'product', 'color', 'size', 'group', 'error', 'result',
        'response', 'http', 'branch', 'bic', 'airport', 'station', 'bar',
        'class', 'grade', 'level', 'format', 'mode', 'model', 'device',
        'order', 'customer', 'contract', 'ticket', 'invoice'].includes(t));
      if (!benign) return true;
    }
  }
  // 라운드892: tokenText·authData·codeValue·keyHash처럼 비밀 표지 뒤에
  // value/text/data/info/hash가 붙은 칸도 값 자체다 (publicKeyData 같은
  // 공개·분류 키는 접두가 전부 정상 접두일 때 통과).
  if (tokens.length > 1 && ['value', 'text', 'data', 'info', 'hash'].includes(last)
    && has('token', 'auth', 'code', 'cred', 'creds', 'pass', 'key')) {
    const stemIdx = tokens.findIndex((t) => ['token', 'auth', 'code', 'cred', 'creds', 'pass', 'key'].includes(t));
    const benignStem = (tokens[stemIdx] === 'key' && stemIdx > 0
      && tokens.slice(0, stemIdx).every((t) => ['public', 'sort', 'region', 'content', 'trade', 'rate', 'month',
        'photo', 'version', 'category', 'cache', 'primary', 'foreign', 'unique', 'row', 'item',
        'map', 'group', 'index', 'search', 'filter', 'storage', 'theme', 'locale', 'language',
        'currency', 'type', 'status', 'base', 'cell', 'memo', 'draft', 'open', 'list'].includes(t)))
      || (tokens[stemIdx] === 'code' && stemIdx > 0
        && tokens.slice(0, stemIdx).every((t) => ['status', 'page', 'zip', 'postal', 'area', 'country',
          'product', 'item', 'color', 'size', 'type', 'group', 'category', 'region', 'language',
          'currency', 'sort', 'filter', 'search', 'error', 'result', 'response', 'http', 'branch',
          'bic', 'airport', 'station', 'bar', 'class', 'grade', 'level', 'version', 'format', 'mode'].includes(t)));
    if (!benignStem) return true;
  }
  // 라운드892: 생년월일·차량/번호판/운전 식별번호와 보안 질문 답 변형도
  // 개인 식별값이다 (modelNumber·birthday 같은 일반 칸은 통과).
  if (has('birth') && has('date', 'day')) return true;
  if (has('driver', 'vehicle', 'plate') && has('number', 'no', 'num', 'id')) return true;
  if (has('hint', 'recovery') && has('answer', 'question')) return true;
  // 라운드802: 주민/개인 식별번호·2차 인증 코드·보안 질문 답·출입 코드·
  // 라이선스 키·지갑 주소·연결 문자열·웹훅 URL이 이름 변형으로 빠져나갔다.
  // (clientName·licensePlate·walletName·gateCode2 같은 정상 이름은 통과)
  if (has('resident', 'national', 'personal') && has('id', 'no', 'number', 'num')) return true;
  if (has('id') && has('number', 'num')) return true;
  if (has('factor', '2fa', 'mfa') && has('code', 'token', 'secret', 'key')) return true;
  if (has('security') && has('answer', 'question')) return true;
  if (has('lock', 'gate', 'entry', 'access', 'admin', 'master', 'entrance', 'building',
    'room', 'safe', 'vault', 'alarm', 'keypad', 'door',
    // 라운드822: 와이파이·사무실·창고·사물함·우편함·엘베·택배함 코드도 출입 비밀이다.
    'wifi', 'office', 'storage', 'locker', 'mailbox', 'elevator', 'parcel',
    // 라운드832: 주차장·지하·로비·인터폰·세대·층·옥상·열쇠함 코드와
    // 로그인/휴대폰/재설정/공유/초대 코드도 같은 출입·인증 비밀이다.
    'garage', 'basement', 'lobby', 'intercom', 'apartment', 'complex', 'unit',
    'floor', 'parking', 'rooftop', 'stairwell', 'hallway', 'keybox', 'lockbox',
    'safebox', 'doorlock', 'login', 'signin', 'phone', 'mobile', 'reset',
    'share', 'invite', 'card', 'atm', 'bank', 'sign',
    // 라운드842: 복도·화장실·주방·베란다·정원·창고 등 장소 코드와
    // 생체(지문·얼굴) 코드도 같은 출입·인증 비밀이다.
    'corridor', 'toilet', 'kitchen', 'bedroom', 'balcony', 'terrace', 'garden',
    'yard', 'closet', 'pantry', 'laundry', 'boiler', 'utility', 'restroom',
    'pool', 'gym', 'sauna', 'warehouse', 'container', 'fence', 'driveway',
    'stair', 'biometric', 'fingerprint', 'face',
    // 라운드852: 다락·헛간·상점·학교·교회 등 장소와 가전 코드도 같은 비밀이다.
    'attic', 'cellar', 'shed', 'porch', 'deck', 'studio', 'shop', 'store',
    'clinic', 'school', 'church', 'hall', 'lounge', 'barn', 'cabin', 'villa',
    'motel', 'hotel', 'restaurant', 'cafe', 'pharmacy', 'market', 'mall',
    'spa', 'salon', 'fridge', 'refrigerator', 'washer', 'dryer', 'dishwasher',
    'oven', 'microwave', 'aircon', 'heater', 'bidet', 'purifier', 'vault',
    'alarm', 'lock')
    && has('code', 'pin', 'password', 'passcode')) return true;
  if (has('key', 'lock', 'safe') && has('box') && has('code', 'pin', 'password', 'passcode')) return true;
  if (has('salt', 'hash') && has('value')) return true;
  if (n === 'csrf' || n === 'nonce') return true;
  // 라운드822: 인증/메일/확인/일회용 코드와 dbPass·userPass식 pass 칸.
  if (has('verification', 'auth', 'email', 'confirm') && has('code')) return true;
  if (has('one') && has('time') && has('code')) return true;
  if (has('db', 'user', 'login', 'admin', 'wifi', 'account', 'mail', 'smtp', 'ftp', 'ssh')
    && has('pass')) return true;
  // 라운드812: 인증 번호·사업자/법인/부가세 식별자·건강보험번호도 비밀값이다.
  if (has('verification', 'auth') && has('number', 'no', 'num', 'pin')) return true;
  if (has('business', 'biz', 'corp', 'corporate', 'vat')
    && has('id', 'no', 'number', 'num', 'reg', 'registration')) return true;
  if (has('health') && has('insurance') && has('number', 'no', 'num', 'id')) return true;
  // 라운드852: 회원·보험·연금 번호와 납세자/외국인등록/사회보장 식별자도 개인 식별값이다.
  if (has('membership', 'insurance', 'pension', 'taxpayer', 'alien', 'social')
    && has('number', 'no', 'num', 'id', 'registration', 'security')) return true;
  if (has('seed') && has('crypto', 'wallet', 'private', 'master', 'recovery', 'backup')) return true;
  if (has('license', 'activation', 'serial') && has('key', 'code')) return true; // 라운드852 productCode(SKU)는 정상, productKey는 아래 키 규칙으로 비밀
  if (has('crypto') && has('wallet')) return true;
  if (has('wallet') && has('address', 'seed', 'key')) return true;
  if (has('webhook', 'database', 'db') && has('url', 'uri')) return true;
  if (has('connection') && has('string')) return true;
  if (has('signing') && has('cert', 'certificate')) return true;
  if (n === 'salt' || n === 'hash') return true;
  // 라운드792: *Token으로 끝나는 이름(verificationToken·resetToken·shareToken)은
  // 토큰 값이다. tokenCount 같은 개수 칸은 위 메타데이터 규칙으로 통과한다.
  if (last === 'token') return true;
  if (has('token') && has('access', 'auth', 'refresh', 'api', 'session', 'id', 'value', 'key')) return true;
  if (has('auth') && has('code', 'key', 'token', 'id', 'header')) return true;
  if (tokens.length === 2 && tokens[1] === 'auth') return true; // xAuth
  // 라운드792: 자격증명 접두사+Key(sshKey·firebaseKey·serviceRoleKey·anonKey)와
  // 키 링크(keyLink — AI 키가 담긴 링크), 도어 코드, 복구·백업 코드, 시드 문구.
  // 라운드852: 제공자 이름을 일일이 나열하면 새 제공자 키(groqKey 등)가
  // 빠져나간다 — *Key는 기본 비밀값으로 보고, 앱에서 쓰는 정상 식별 키
  // (regionKey·sortKey·publicKey 등)만 통과시킨다.
  const BENIGN_KEY_PREFIX = new Set(['public', 'sort', 'region', 'content', 'trade', 'rate', 'month',
    'photo', 'version', 'category', 'cache', 'primary', 'foreign', 'unique',
    'row', 'item', 'map', 'group', 'index', 'search', 'filter', 'storage',
    'theme', 'locale', 'language', 'currency', 'type', 'status', 'base',
    'cell', 'memo', 'draft', 'open', 'list', 'include', 'keep', 'enum',
    'stable', 'pending', 'guide', 'gate', 'rows', 'unit', 'size', 'color',
    'hot', 'shortcut', 'local']);
  if (last === 'key' && tokens.length > 1
    && !tokens.slice(0, -1).every((t) => BENIGN_KEY_PREFIX.has(t))) return true;
  // 라운드862: 장소·역할·기기 이름을 나열하면 guestCode·cameraCode·
  // tenantCode 같은 새 *Code가 빠져나간다 — *Code도 기본 비밀값으로 보고
  // 분류 코드(status·zip·product 등)와 공개 은행 코드(branch·bic)만
  // 통과시킨다. unitCode(세대 코드)는 기존대로 비밀이다.
  const BENIGN_CODE_PREFIX = new Set(['status', 'page', 'zip', 'postal', 'area',
    'country', 'product', 'item', 'color', 'size', 'type', 'group', 'category',
    'region', 'language', 'currency', 'sort', 'filter', 'search', 'error',
    'result', 'response', 'http', 'branch', 'bic', 'bsb', 'ifsc', 'airport',
    'station', 'bar', 'class', 'grade', 'level', 'version', 'format', 'mode']);
  if (last === 'code' && tokens.length > 1
    && !tokens.slice(0, -1).every((t) => BENIGN_CODE_PREFIX.has(t))) return true;
  // 라운드862: dbPass·wifiPass만 보던 pass 칸도 serverPass·appPass·
  // routerPass로 빠져나갔다 — *Pass는 기본 비밀번호로 보고 bypass·
  // hallPass 같은 통행권 이름만 통과시킨다.
  const BENIGN_PASS_PREFIX = new Set(['by', 'hall', 'bus', 'season', 'day',
    'free', 'boarding', 'press', 'mountain', 'ski', 'lift']);
  if (last === 'pass' && tokens.length > 1
    && !tokens.slice(0, -1).every((t) => BENIGN_PASS_PREFIX.has(t))) return true;
  // 라운드862: 개인 데이터·생체 식별자(personalData·faceId·fingerprintId)도
  // 개인 식별값이다 (userId·clientId 같은 업무 식별자는 그대로 둔다).
  if (has('personal') && has('data', 'id', 'info', 'information')) return true;
  if (has('face', 'fingerprint', 'biometric', 'iris', 'voice', 'retina', 'palm', 'vein', 'finger')
    && has('id', 'data', 'code', 'template', 'print', 'scan')) return true; // 라운드902 retinaScan 등
  // 라운드872: 사원·학생·환자·쿠폰·상품권·포인트류 번호/식별자도 개인·가치
  // 식별값이다 (주문·티켓·고객 번호 같은 업무 기록 번호는 그대로 둔다).
  if (has('employee', 'student', 'patient', 'coupon', 'voucher', 'loyalty',
    'points', 'mileage', 'staff', 'worker',
    // 라운드882: member·voter·security·bank 번호도 개인·계좌 식별값이다
    // (bankName·cardName 같은 이름 칸은 메타데이터 규칙으로 통과).
    'member', 'voter', 'security', 'bank')
    && has('number', 'no', 'num', 'id')) return true;
  if (has('key') && has('link', 'url', 'file', 'path')) return true;
  // 라운드812: 인증서 파일·시드 단어·접근 값 칸도 비밀값이다.
  if (has('cert', 'certificate') && has('file', 'path')) return true;
  if (has('seed', 'recovery', 'mnemonic', 'backup') && has('word', 'words')) return true; // 라운드902 recoveryWords
  if (has('wallet') && has('value', 'string', 'val')) return true; // 라운드902 walletValue
  // 라운드902: redis/mongo/amqp/smtp 같은 연결 URL·URI도 자격증명이 든 값이다
  // (databaseName·redisName 같은 이름 칸은 메타데이터 규칙으로 통과).
  if (has('redis', 'mongo', 'mongodb', 'amqp', 'smtp', 'mysql', 'postgres',
    'postgresql', 'mariadb', 'kafka', 'rabbit', 'rabbitmq', 'ftp', 'sftp',
    'ldap', 'database', 'db', 'webhook') && has('url', 'uri')) return true;
  if (has('access', 'auth', 'session', 'refresh', 'bearer') && has('value')) return true;
  if (has('access') && has('key')) return true; // access_key_id
  if (has('door') && has('code', 'password', 'pin')) return true;
  if (has('seed', 'recovery', 'backup') && has('phrase', 'code', 'codes')) return true;
  if (n === 'key' || n === 'auth') return true;
  // 붙여 쓴 복합 이름
  return /(apikey|geminikey|accesstoken|refreshtoken|authtoken|privatekey|encryptionkey|masterkey|accesskey|authkey|authcode|pincode|pinnumber|accountnumber|accountno|bankbook|bankno|acctnumber|acctno|bizno|biznumber|bizreg|businessreg|businessnumber|businessregistration|registrationno|corpno|corpreg|vatno|taxnumber|taxid|residentno|residentnumber|residentid|nationalid|personalid|idnumber|jumin|verificationcode|smscode|otpcode|twofactorcode|securityanswer|lockcode|gatecode|entrycode|accesscode|admincode|mastercode|licensekey|productkey|activationkey|webhookurl|databaseurl|connectionstring|cardnumber|cardno|creditcard|cardexpiry|cardexpirydate|cardexp|securitycode|routingnumber|swiftcode|driverlicense|licensenumber|licenseno|passportno|ssnno|ssnnumber|passphrase|keylink|doorcode|entrancecode|buildingcode|roomcode|safecode|vaultcode|alarmcode|keypadcode|verificationnumber|authpin|authnumber|businessid|bizid|corpid|vatid|vatnumber|decryptkey|decryptionkey|hmackey|sslkey|tlskey|keyfile|keypath|certfile|seedwords|accessvalue|healthinsurancenumber|garagecode|basementcode|lobbycode|intercomcode|apartmentcode|complexcode|unitcode|floorcode|parkingcode|rooftopcode|keyboxcode|lockboxcode|safeboxcode|doorlockcode|logincode|signincode|phonecode|mobilecode|resetcode|sharecode|invitecode|cardcode|atmcode|stripekey|servicekey|saltvalue|hashvalue|anthropickey|claudekey|coherekey|mistralkey|deepseekkey|kakaokey|naverkey|tosskey|databasekey|rediskey|appkey|consumerkey|developerkey|projectkey|merchantkey|vendorkey|partnerkey|workspacekey|tenantkey|corridorcode|toiletcode|kitchencode|balconycode|terracecode|gardencode|yardcode|closetcode|pantrycode|laundrycode|boilercode|utilitycode|poolcode|gymcode|saunacode|warehousecode|containercode|fencecode|drivewaycode|staircode|biometriccode|fingerprintcode|facecode|atticcode|cellarcode|shedcode|porchcode|deckcode|studiocode|shopcode|storecode|cliniccode|schoolcode|churchcode|hallcode|loungecode|groqkey|xaikey|perplexitykey|replicatekey|openrouterkey|togetherkey|voyagekey|pineconekey|vercelkey|netlifykey|clerkkey|sentrykey|posthogkey|mixpanelkey|segmentkey|amplitudekey|mapskey|placeskey|youtubekey|spotifykey|notionkey|airtablekey|shopifykey|paypalkey|squarekey|billingkey|paymentkey)$/.test(n)
    || /(apikey|privatekey|encryptionkey|cardnumber|creditcard|businessreg|bizreg|corpreg|password|passwd|passcode|passphrase|bankbook|authorization)/.test(n);
}
// 라운드732: 비밀값은 키 이름만이 아니라 노트·메모 속 문장으로도 들어온다
// ("계좌 110-…로 보내세요", "현관 비밀번호 1234"). 키 제거만으로는 그대로
// 백업 파일에 실렸다. 표지가 붙은 값·알려진 키 형태·주민/사업자/카드 번호
// 형태를 문장 안에서 가리고, 검사(backupHasSecrets)도 같은 판정을 쓴다.
// 손님 전화번호·금액·날짜는 백업에 남는 것이 안내 문구와 같으므로 건드리지 않는다.
const REDACTED = '[백업에서 지움]';
// 라운드782: data: 접두 뒤 본문이 실제 base64인지 검증한다. 가짜 접두
// (data:image/png;base64,계좌번호 …)와 짧은 base64로 감싼 비밀 문장이
// 면제를 우회했다 — 본문이 base64가 아니거나, 짧은 본문을 풀었을 때
// 비밀 표지가 있으면 가린다. 큰 사진 본문은 풀지 않고 면제한다.
const dataUrlSecret = (text) => {
  const m = text.match(/^data:([^,]*);base64,([\s\S]*)$/i);
  if (!m) return false;
  const body = m[2].trim();
  if (!/^[0-9A-Za-z+/=_-]+$/.test(body) || body.length % 4 === 1) return null; // 가짜 본문
  if (body.length > 8192) return false; // 사진 본문
  try {
    const bin = atob(body.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    const decoded = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    return redactInner(decoded, 1) !== decoded;
  } catch { return null; }
};
// 라운드792: base64·hex로 감싼 비밀 문장(표지 없는 인코딩 토큰)도 푼 뒤
// 같은 판정으로 검사한다. 사진 본문처럼 이진으로 풀리거나 비밀 표지가
// 없으면 그대로 둔다. 토큰 길이를 제한해 큰 본문을 풀지 않는다.
const decodedSecretToken = (token, depth) => {
  if (depth >= 2 || token.length > 4096) return false;
  try {
    let bytes;
    if (/^[0-9a-fA-F]+$/.test(token) && token.length % 2 === 0 && token.length >= 32) {
      bytes = Uint8Array.from(token.match(/../g), (h) => parseInt(h, 16));
    } else {
      const b64 = token.replace(/-/g, '+').replace(/_/g, '/');
      if (b64.length % 4 === 1) return false;
      const bin = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='));
      bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    }
    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const printable = [...decoded].filter((ch) => ch >= ' ' || ch === '\n' || ch === '\t').length;
    if (!decoded || printable / decoded.length < 0.9) return false;
    return redactInner(decoded, depth + 1) !== decoded;
  } catch { return false; }
};
function redactInner(text, depth = 0) {
  if (typeof text !== 'string' || !text) return text;
  if (/^data:[^,]*;base64,/i.test(text)) {
    const verdict = dataUrlSecret(text);
    if (verdict === false) return text; // 실제 사진 등 base64 본문 면제
    if (verdict === true) return REDACTED;
    // 가짜 본문이면 접두를 떼고 나머지 문장을 검사한다
    const rest = text.replace(/^data:[^,]*;base64,/i, '');
    const redacted = redactInner(rest, depth);
    return redacted === rest ? text : redacted;
  }
  // 라운드772·782: 제로폭 문자·전각 표기(ａｐｉｋｅｙ＝·110－1234)로 패턴을
  // 우회했다. 정규화한 사본으로 판정하고, 비밀값이 없을 때만 원문을 돌려준다.
  const original = text;
  const normalized = text.replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
    .replace(/\u3000/g, ' ');
  let s = normalized;
  // 알려진 키 형태 (라운드782: hf_·JWT·PEM 개인키 추가)
  s = s.replace(/-----BEGIN [A-Z ]*PRIVATE KEY(?: BLOCK)?-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY(?: BLOCK)?-----|$)/g, REDACTED)
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, REDACTED)
    .replace(/\bsk-(?:proj-|ant-)?[0-9A-Za-z_-]{16,}\b/g, REDACTED)
    // 라운드822: GitHub OAuth(gho_/ghu_/ghs_/ghr_)·Slack 앱(xapp-)·Google
    // 클라이언트 시크릿(GOCSPX-)·AWS 임시 자격증명(ASIA)·PyPI·Databricks 키.
    .replace(/\bgh[opusr]_[0-9A-Za-z]{20,}\b/g, REDACTED)
    .replace(/\bxapp-\d-[0-9A-Za-z-]{10,}\b/g, REDACTED)
    .replace(/\bGOCSPX-[0-9A-Za-z_-]{16,}\b/g, REDACTED)
    .replace(/\bASIA[0-9A-Z]{16}\b/g, REDACTED)
    .replace(/\bpypi-[0-9A-Za-z_-]{20,}\b/g, REDACTED)
    .replace(/\bdapi[0-9a-f]{32,}\b/g, REDACTED)
    .replace(/\bgithub_pat_[0-9A-Za-z_]{20,}\b/g, REDACTED)
    .replace(/\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g, REDACTED)
    .replace(/\bAKIA[0-9A-Z]{16}\b/g, REDACTED)
    .replace(/\bhf_[0-9A-Za-z]{20,}\b/g, REDACTED)
    // 라운드802: 결제·배포 서비스 키 접두사(sk_live_·whsec_·glpat-·npm_·
    // shpat_·SG.)가 메모에 적히면 그대로 백업에 실렸다.
    .replace(/\b(?:sk|rk)_(?:live|test)_[0-9A-Za-z]{16,}\b/g, REDACTED)
    .replace(/\bwhsec_[0-9A-Za-z]{16,}\b/g, REDACTED)
    .replace(/\bglpat-[0-9A-Za-z_-]{16,}\b/g, REDACTED)
    .replace(/\bnpm_[0-9A-Za-z]{20,}\b/g, REDACTED)
    .replace(/\bshp(?:at|ca|pa|ss)_[0-9A-Za-z]{16,}\b/g, REDACTED)
    .replace(/\bSG\.[0-9A-Za-z_-]{16,}\.[0-9A-Za-z_-]{16,}\b/g, REDACTED)
    .replace(/\bdop_v1_[0-9a-f]{32,}\b/g, REDACTED)
    // 라운드832: Resend·Netlify·Render·Tavily·age 비밀키·이더리움 개인키 형태.
    .replace(/\bre_[0-9A-Za-z]{16,}\b/g, REDACTED)
    .replace(/\bnfp_[0-9A-Za-z]{20,}\b/g, REDACTED)
    .replace(/\brnd_[0-9A-Za-z]{16,}\b/g, REDACTED)
    .replace(/\btvly-[0-9A-Za-z]{16,}\b/g, REDACTED)
    .replace(/\bAGE-SECRET-KEY-1[0-9A-Z]{50,}\b/g, REDACTED)
    .replace(/\b0x[0-9a-fA-F]{64}\b/g, REDACTED)
    // 라운드812: 그 밖의 서비스 키 접두사·텔레그램 봇 토큰·웹훅 URL·쿠키 헤더.
    .replace(/\bgsk_[0-9A-Za-z]{20,}\b/g, REDACTED)
    .replace(/\bxai-[0-9A-Za-z_-]{20,}\b/g, REDACTED)
    .replace(/\bsbp_[0-9A-Za-z]{20,}\b/g, REDACTED)
    .replace(/\bpplx-[0-9A-Za-z_-]{20,}\b/g, REDACTED)
    .replace(/\br8_[0-9A-Za-z]{20,}\b/g, REDACTED)
    .replace(/\bya29\.[0-9A-Za-z_-]{20,}\b/g, REDACTED)
    .replace(/\b\d{8,10}:[0-9A-Za-z_-]{35}\b/g, REDACTED)
    .replace(/https?:\/\/hooks\.slack\.com\/services\/\S+/gi, REDACTED)
    .replace(/https?:\/\/(?:discord(?:app)?\.com)\/api\/webhooks\/\S+/gi, REDACTED)
    .replace(/((?:set-)?cookie\s*:\s*[^=;\s]+)=[^;\s]+/gi, `$1=${REDACTED}`)
    .replace(/\beyJ[0-9A-Za-z_-]{8,}\.eyJ[0-9A-Za-z_-]{8,}\.[0-9A-Za-z_-]{8,}\b/g, REDACTED)
    .replace(/\bBearer\s+[0-9A-Za-z._-]{10,}/gi, `Bearer ${REDACTED}`)
    // 라운드792: URL 사용자정보(https://user:pass@host)와 Authorization 스킴 값
    // 라운드822: redis://:비밀번호@host처럼 사용자명이 빈 연결 문자열도 가린다.
    .replace(/(\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@]*:)[^\s/@]+(@)/gi, `$1${REDACTED}$2`)
    .replace(/(\bauthorization\s*[:=]\s*(?:basic|digest|token|bearer)\s+)[^\s,;]+/gi, `$1${REDACTED}`)
    // 라운드772·782: URL 쿼리·프래그먼트(?pwd=·#access_token=·client_secret=)
    // 라운드812: 서명·접근키 파라미터(?signature=·?accessKey=·?x-api-key=)도 가린다.
    // 라운드822: 서명 URL(X-Amz-Signature·X-Goog-Signature)과 이름 끝에
    // token/code/key/secret/signature가 붙은 파라미터(authCode·shareKey·
    // resetToken)도 값이다. 개수·날짜·이름 같은 메타데이터 파라미터는 남긴다.
    .replace(/([?&#;]([A-Za-z0-9_-]*(?:token|code|key|secret|signature|sig|password|passwd|pwd|auth|session|otp|pin|credential)s?|session[_-]?id|sid|jwt|pass|csrf|xsrf|sign|ssn|rrn|bizno|iban|cookie|authorization|(?:account|card|biz|resident|passport|license)(?:[_-]?(?:no|number|num|id))?)\d*=)([^\s&#]+)/gi,
      (m, head, name, value) => (value.startsWith('[백업')
        || /(count|counts|date|at|enabled|consent|memo|note|type|status|provider|name)$/i.test(name)
        ? m : `${head}${REDACTED}`));
  // 라운드812: 환경변수·JSON식 대입(aws_secret_access_key = …·"password": "…")은
  // 표지 뒤 접미사·따옴표 때문에 값만 남았다. 이름 전체를 보고 값을 가리되
  // 개수·날짜·이름 같은 메타데이터 대입(tokenCount=5)은 남긴다.
  s = s.replace(/([A-Za-z0-9_-]*(?:secret|password|passwd|passcode|passphrase|pwd|token|api[_-]?key|access[_-]?key|private[_-]?key|encryption[_-]?key|decryption[_-]?key|signing[_-]?key|master[_-]?key|auth[_-]?key|session[_-]?key|credential)[A-Za-z0-9_-]*["']?\s*[:=]\s*)("[^"]*"|'[^']*'|[^\s,;)\]]+)/gi,
    (m, head, value) => {
      const name = head.replace(/["']?\s*[:=]\s*$/, '');
      if (String(value).includes(REDACTED) || String(value).startsWith('[백업')) return m;
      if (/secretary|accountant/i.test(name)) return m;
      if (/(count|counts|date|at|enabled|consent|memo|note|type|status|provider|name)$/i.test(name)) return m;
      return `${head}${REDACTED}`;
    });
  // 라운드822: DB_PASS=·REDIS_PASS=처럼 _PASS/_PWD로 끝나는 대입도 비밀번호다
  // (compass= 같은 일반 단어는 구분자가 없어 건드리지 않는다).
  s = s.replace(/([A-Za-z0-9_-]*[_-](?:pass|pwd)["']?\s*[:=]\s*)("[^"]*"|'[^']*'|[^\s,;)\]]+)/gi,
    (m, head, value) => (String(value).includes(REDACTED) || String(value).startsWith('[백업')
      ? m : `${head}${REDACTED}`));
  // 라운드842: DOOR_CODE=·LOGIN_CODE=·DOOR_PIN=·DB_AUTH=·SESSION_COOKIE=·
  // APP_SALT=처럼 구분자 뒤 코드/핀/인증/쿠키/솔트 대입도 비밀값이다
  // (status_code=200 같은 상태 코드 대입은 남긴다).
  s = s.replace(/([A-Za-z0-9_-]*[_-](?:code|pin|auth|cookie|salt)["']?\s*[:=]\s*)("[^"]*"|'[^']*'|[^\s,;)\]]+)/gi,
    (m, head, value) => (String(value).includes(REDACTED) || String(value).startsWith('[백업')
      || /(?:status|error|result|response|http|page|zip|postal|area|country|product|item|color|size|type|group|category|region|language|currency|unit|sort|filter|search)[_-]code/i.test(head) ? m : `${head}${REDACTED}`)); // 라운드852 page_code·zip_code 같은 분류 코드는 정상
  // 라운드832: STRIPE_KEY=·"clientKey": 처럼 구분자/카멜 경계 뒤 Key로 끝나는
  // 대입은 제공자 이름을 몰라도 키 값이다 (monkey=·keyboard=는 경계가 없어 통과).
  s = s.replace(/([A-Za-z0-9_-]*(?:[_-](?:key|KEY)|[a-z0-9]Key)["']?\s*[:=]\s*)("[^"]*"|'[^']*'|[^\s,;)\]]+)/g,
    (m, head, value) => (String(value).includes(REDACTED) || String(value).startsWith('[백업')
      || /(count|date|at|enabled|name)["']?\s*[:=]/i.test(head) ? m : `${head}${REDACTED}`));
  // 번호 형태 자체가 비밀인 것 — 구분자는 - . 공백 / _ – — 전부
  // (라운드782: 슬래시·언더스코어·en-dash 구분이 빠져나갔다)
  const SEP = '[-. /_\\u2013\\u2014]';
  s = s.replace(new RegExp(`\\b\\d{6}${SEP}[1-4]\\d{6}\\b`, 'g'), REDACTED) // 주민등록번호 형태
    .replace(new RegExp(`\\b\\d{3}${SEP}\\d{2}${SEP}\\d{5}\\b`, 'g'), REDACTED) // 사업자등록번호 형태
    .replace(new RegExp(`\\b\\d{4}${SEP}\\d{4}${SEP}\\d{4}${SEP}\\d{4}\\b`, 'g'), REDACTED) // 카드번호 형태
    .replace(new RegExp(`\\b3[47]\\d{2}${SEP}\\d{6}${SEP}\\d{5}\\b`, 'g'), REDACTED); // 아멕스 4-6-5
  // 표지 없는 15·16자리 카드번호는 Luhn 검사를 통과할 때만 가린다
  s = s.replace(/\b\d{15,16}\b/g, (m) => {
    let sum = 0;
    for (let i = 0; i < m.length; i += 1) {
      let d = Number(m[m.length - 1 - i]);
      if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
      sum += d;
    }
    return sum % 10 === 0 && /^[3-6]/.test(m) ? REDACTED : m;
  });
  // 라운드812: IBAN은 mod-97 검사를 통과할 때만 가린다 (주문번호 오탐 방지).
  s = s.replace(/\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/g, (m) => {
    const rearranged = m.slice(4) + m.slice(0, 4);
    let rem = 0;
    for (const ch of rearranged) {
      const digits = ch >= 'A' && ch <= 'Z' ? String(ch.charCodeAt(0) - 55) : ch;
      for (const d of digits) rem = (rem * 10 + Number(d)) % 97;
    }
    return rem === 1 ? REDACTED : m;
  });
  // 라운드792: 표지 없는 계좌 형태(3~6자리-2~6자리-4~7자리, 총 11자리 이상)도
  // 가린다. 손님 전화(010-xxxx-xxxx)·날짜·사업자(3-2-5)는 제외한다.
  s = s.replace(/\b(\d{3,6})[-.](\d{2,6})[-.](\d{4,7})\b/g, (m, a, b, c) => {
    const digits = a.length + b.length + c.length;
    if (digits < 11 || /^01[016789]$/.test(a)) return m;
    return REDACTED;
  });
  // 라운드802: 띄어 쓴 계좌 형태(110 123 456789)도 가린다. 전화번호
  // (010 1234 5678)·날짜·짧은 금액 그룹은 총 자릿수·앞자리로 제외한다.
  s = s.replace(/\b(\d{3,6}) (\d{2,6}) (\d{4,7})\b/g, (m, a, b, c) => {
    const digits = a.length + b.length + c.length;
    if (digits < 12 || /^01[016789]$/.test(a) || /^(19|20)\d{2}$/.test(a)) return m;
    return REDACTED;
  });
  // 라운드822: 은행명만 붙은 계좌(신한은행으로 110-123-4567)와 번호 뒤에
  // 표지가 오는 법인/주민 번호도 가린다.
  s = s.replace(/([가-힣]{2,10}(?:은행|뱅크)(?:으로|로)?\s*)(\d{2,6}[-.]\d{2,6}(?:[-.]\d{2,6}){0,2})/g,
    (m, bank, num) => {
      const groups = num.split(/[-.]/);
      const digits = groups.join('').length;
      const dateLike = groups.length === 3 && /^(19|20)\d{2}$/.test(groups[0])
        && Number(groups[1]) <= 12 && Number(groups[2]) <= 31;
      return digits >= 10 && !dateLike ? `${bank}${REDACTED}` : m;
    });
  s = s.replace(/\b\d{6}[-.]?\d{7}(?=\s*(?:법인(?:등록)?번호|주민(?:등록)?번호))/g, REDACTED);
  // 라운드802: 카드 CVC·유효기간 표지 뒤 값도 가린다 (카드 표지가
  // '유효기간' 글자를 값으로 먹어 날짜가 남던 경로 포함).
  s = s.replace(/\b(cvc|cvv)\s*(?:은|는|이|가|:|=)?\s*\d{3,4}\b/gi, (m, label) => `${label} ${REDACTED}`);
  s = s.replace(/(유\s*효\s*기\s*간)\s*(?:은|는|이|가|:|=)?\s*\d{2}\s*[/.]\s*\d{2,4}\b/g,
    (m, label) => `${label.replace(/[\s.·]+/g, '')} ${REDACTED}`);
  // 라운드792: 송금·입금 표지 뒤 구분자 계좌 형태만 가린다 (입금 금액은 남긴다).
  s = s.replace(/(송금|입금)\s*(?:은|는|이|가|:|=)?\s*(?:[가-힣]{2,10}(?:은행|뱅크)?\s*)?(\d{2,6}[-.]\d{2,6}(?:[-.]\d{2,6}){0,2})/g,
    (m, label, num) => {
      const groups = num.split(/[-.]/);
      const digits = groups.join('').length;
      const dateLike = groups.length === 3 && /^(19|20)\d{2}$/.test(groups[0])
        && Number(groups[1]) <= 12 && Number(groups[2]) <= 31;
      return digits >= 9 && !dateLike ? `${label} ${REDACTED}` : m;
    });
  // 표지 + 숫자값 (계좌·사업자·주민·카드·보안카드·인증번호·면허) — 공백 그룹 포함
  // 라운드772·782: 은행명이 끼거나(계좌번호(국민)110-…·계좌번호 국민은행 …),
  // 표지를 점으로 끊거나(계.좌.번.호), 입금하실 곳 같은 표지로 빠져나갔다.
  // 표지 글자 사이 구분자(공백·점)를 허용하고 괄호 은행명·은행명 토막을 건너뛴다.
  const J = '[\\s.·]*';
  const labelRe = new RegExp(`(계${J}좌${J}(?:번${J}호)?|입${J}금${J}계${J}좌|입${J}금${J}하${J}실${J}곳|입${J}금${J}처|송${J}금${J}처|보${J}내${J}실${J}곳|통${J}장${J}(?:번${J}호)?|사${J}업${J}자${J}(?:등${J}록)?${J}번${J}호|법${J}인${J}(?:등${J}록)?${J}번${J}호|건${J}강${J}보${J}험${J}번${J}호|주${J}민${J}(?:등${J}록)?${J}번${J}호|카${J}드${J}(?:번${J}호)?|보${J}안${J}카${J}드${J}(?:번${J}호)?|보${J}안${J}(?:코${J}드|번${J}호)|인${J}증${J}(?:번${J}호|코${J}드)|공${J}동${J}인${J}증${J}서|여${J}권${J}(?:번${J}호)?|운${J}전${J}면${J}허${J}(?:번${J}호)?|면${J}허${J}번${J}호|현${J}관${J}코${J}드|출${J}입${J}코${J}드|금${J}고${J}번${J}호|bank\\s*account|account\\s*(?:number|no\\.?)?)`, 'i');
  const cleanLabel = (label) => label.replace(/[\s.·]+/g, '');
  // 라운드792: 은행명이 숫자에 붙은 형태(계좌 국민은행110-…)도 건너뛴다.
  // 라운드812: 따옴표로 감싼 값(계좌번호: "12-34-5678")도 가린다.
  s = s.replace(new RegExp(`${labelRe.source}["']?\\s*(?:은|는|이|가|:|=)?\\s*["']?\\s*(?:\\([^)]{1,12}\\)\\s*)?(?:[가-힣]{2,10}(?:은행|뱅크)?\\s*)?(?:\\d{2,6}${SEP}\\d{2,6}(?:${SEP}\\d{2,6}){0,3}|\\d[\\d-.]{3,}\\d)`, 'gi'),
    (m, label) => `${cleanLabel(label)} ${REDACTED}`);
  // 라운드792: 보안·인증 코드는 3자리여도 값이다.
  // 라운드812: 현관/출입 코드·금고/보안/카드 번호의 짧은 숫자도 값이다.
  // 라운드822: 핀번호·택배함 번호/코드·일회용/인증 앱 코드의 짧은 숫자도 값이다.
  s = s.replace(/(보\s*안\s*코\s*드|인\s*증\s*코\s*드|현\s*관\s*코\s*드|출\s*입\s*코\s*드|금\s*고\s*번\s*호|보\s*안\s*번\s*호|신\s*용\s*카\s*드\s*번\s*호|카\s*드\s*번\s*호|핀\s*번\s*호|핀\s*코\s*드|택\s*배\s*함\s*(?:번\s*호|코\s*드|암\s*호)|일\s*회\s*용\s*코\s*드|인\s*증\s*앱\s*코\s*드|(?:주\s*차\s*장|엘\s*리\s*베\s*이\s*터|사\s*물\s*함|우\s*편\s*함|창\s*고|사\s*무\s*실|경\s*비\s*실|공\s*동\s*현\s*관|금\s*고|현\s*관\s*문|로\s*비|인\s*터\s*폰|대\s*문|차\s*고|지\s*하\s*실|복\s*도|화\s*장\s*실|안\s*방|베\s*란\s*다|정\s*원|욕\s*실|세\s*탁\s*실|보\s*일\s*러\s*실|다\s*용\s*도\s*실|옷\s*방|주\s*방|거\s*실|침\s*실|서\s*재|출\s*입\s*문|쪽\s*문|뒷\s*문|앞\s*문|마\s*당|테\s*라\s*스|다\s*락|헛\s*간|발\s*코\s*니|옥\s*탑|기\s*계\s*실|전\s*기\s*실|펌\s*프\s*실|관\s*리\s*실|경\s*비|상\s*가|점\s*포|학\s*원|병\s*원|학\s*교|교\s*회|보\s*일\s*러|에\s*어\s*컨|냉\s*장\s*고|세\s*탁\s*기|건\s*조\s*기|비\s*데|정\s*수\s*기|식\s*당|카\s*페|약\s*국|시\s*장|호\s*텔|모\s*텔|펜\s*션)\s*(?:코\s*드|번\s*호|암\s*호|비\s*번)|(?:로\s*그\s*인|휴\s*대\s*폰|재\s*설\s*정|공\s*유|초\s*대)\s*코\s*드)["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*\d{3,8}\*?#?\b/g,
    (m, label) => `${cleanLabel(label)} ${REDACTED}`);
  // 여권번호 영숫자 값 (M12345678)
  s = s.replace(new RegExp(`(여${J}권${J}(?:번${J}호)?)\\s*(?:은|는|이|가|:|=)?\\s*[A-Za-z]\\d{7,9}\\b`, 'g'),
    (m, label) => `${cleanLabel(label)} ${REDACTED}`);
  // 표지 + 토큰값 (비밀번호·키·토큰) — '비밀번호는 안 적음' 같은 한국어
  // 서술은 값이 아니므로 가리지 않는다. 단 한글 숫자말 비밀번호
  // (비밀번호는 사천오백육십)는 값이다(라운드782). 영문 표지 뒤에 글자가
  // 바로 붙으면(secretaryName) 표지가 아니다.
  // 라운드792: 도어락·공동현관·키패드 표지와 띄어 쓴 숫자 비밀번호(1 2 3 4·12 34).
  // 라운드812: 보안 답변·접근/액세스 키 표지와 따옴표 JSON식 값도 가린다.
  // 라운드822: 암호(암호화 제외)·핀번호·보안/마스터/백업/복구/서명/세션키·
  // 복구/백업/일회용 코드 표지도 같은 값이다 (암호화 완료·복구 계획은 통과).
  // 라운드872: 영문 표지 뒤 is/was를 값으로 먹어 실제 값(password is 1234)이
  // 남았고 pin 단독 표지도 없었다 — is/was를 건너뛰고 pin을 표지에 넣는다.
  s = s.replace(/(비\s*밀\s*번\s*호|비번|패스워드|암\s*호(?!\s*화)|핀\s*번\s*호|핀\s*코\s*드|보\s*안\s*키|마\s*스\s*터\s*키|백\s*업\s*키|복\s*구\s*키|서\s*명\s*키|세\s*션\s*키|복\s*구\s*코\s*드|백\s*업\s*코\s*드|일\s*회\s*용\s*코\s*드|인\s*증\s*앱\s*코\s*드|공\s*유\s*코\s*드|초\s*대\s*코\s*드|도\s*어\s*락(?:\s*(?:비\s*밀\s*번\s*호|비번|번\s*호|암\s*호))?|공\s*동\s*현\s*관(?:\s*(?:비\s*밀\s*번\s*호|비번|번\s*호|암\s*호))?|키\s*패\s*드(?:\s*(?:비\s*밀\s*번\s*호|비번|번\s*호|암\s*호))?|현\s*관\s*문\s*(?:비\s*밀\s*번\s*호|비번|암\s*호)|보\s*안\s*답\s*변|보\s*안\s*질\s*문\s*답|인\s*증\s*답\s*변|접\s*근\s*키|액\s*세\s*스\s*키|pass\s*word(?![a-z])|passwd(?![a-z])|passcode(?![a-z])|passphrase(?![a-z])|api[\s._-]*key(?![a-z])|api키|인\s*증\s*키|개\s*인\s*키|비\s*밀\s*키|토큰|token(?![a-z])|secret(?![a-z])|otp(?![a-z])|pin(?![a-z]))["']?\s*(?:은|는|이|가|:|=|\bis\b|\bwas\b)?\s*["']?\s*((?:\d{1,4}[\s-])+\d{1,4}\*?#?|[^\s,;)\]]+)/gi,
    (m, label, value) => {
      const v = String(value).replace(/[.!?]+$/, '').replace(/^["']|["']$/g, '');
      // 띄어 쓴 숫자 그룹은 합쳐 4자리 이상일 때만 비밀번호로 본다
      if (/^[\d\s-]+$/.test(v) && v.replace(/\D/g, '').length < (/^pin$/i.test(label) ? 3 : 4)) return m;
      if (!v || v === REDACTED) return m;
      // 라운드802: 숫자 없는 짧은 영문 비밀번호(비밀번호는 abc)도 값이다.
      if (/^(비\s*밀\s*번\s*호|비번|패스워드|암\s*호|핀\s*번\s*호|핀\s*코\s*드|보\s*안\s*키|마\s*스\s*터\s*키|백\s*업\s*키|복\s*구\s*키|서\s*명\s*키|세\s*션\s*키|복\s*구\s*코\s*드|백\s*업\s*코\s*드|공\s*유\s*코\s*드|초\s*대\s*코\s*드|보\s*안\s*답\s*변|보\s*안\s*질\s*문\s*답|인\s*증\s*답\s*변|접\s*근\s*키|액\s*세\s*스\s*키|pass\s*word|passwd|passcode|passphrase)$/i.test(label)
        && /^[A-Za-z0-9!@#$%^&*._-]{3,}$/.test(v)) {
        return `${cleanLabel(label)} ${REDACTED}`;
      }
      if (/^[가-힣]+$/.test(v)) {
        return /^[일이삼사오육칠팔구십백천만영공]{2,}$/.test(v)
          ? `${cleanLabel(label)} ${REDACTED}` : m;
      }
      if (!/\d/.test(v) && v.length < 6) return m;
      // 라운드902: token economy·secret recipe 같은 일반 서술은 값이 아니다 —
      // 토큰/시크릿 표지는 숫자·기호가 있거나 긴 값일 때만 가린다.
      if (/^(token|secret|otp|pin)$/i.test(label) && /^[A-Za-z]+$/.test(v) && v.length < 10) return m;
      return `${cleanLabel(label)} ${REDACTED}`;
    });
  // 라운드852: 영문 장소·보안 표지(attic code·vault pin·wifi password)도
  // 같은 출입 비밀이다 (status code·zip code 같은 분류 코드는 목록에 없어 통과).
  // 라운드862: 장소 이름을 나열하면 guest code·camera code·sim pin 같은
  // 새 표지가 빠져나간다 — 어떤 단어든 code/pin/password 표지 뒤 값은
  // 비밀로 보고 분류 표지(status·zip·error 등)만 통과시킨다.
  // 라운드872: wifi key·door key·guest key처럼 key 표지도 같은 비밀이다
  // (public/primary/sort key 같은 분류·공개 키는 통과).
  s = s.replace(/\b([A-Za-z][A-Za-z0-9_-]*)\s+(code|pin|password|passcode|key)\b\s*(?:is|:|=)?\s*["']?\s*[A-Za-z0-9!@#$%^&*._-]{3,}/gi,
    (m, place, kind) => (/^(status|page|zip|postal|area|country|product|item|color|size|type|group|category|region|language|currency|sort|filter|search|error|result|response|http|branch|bic|airport|station|bar|class|grade|level|version|format|mode|source|dress|public|primary|foreign|unique|shortcut|hot|local|storage|cache|row|map|index|theme|locale|base|cell|memo|draft|open|list|enum|stable|pending|guide|gate|unit|color)$/i.test(place)
      ? m : `${place} ${kind} ${REDACTED}`));
  // 라운드872: 단독 code 표지(code: 1234)와 사원·환자류 영문 번호 표지도
  // 값이다 (status code: 200 같은 분류 코드는 앞 단어로 구분해 남긴다).
  s = s.replace(/(^|[\s,;])(?:([A-Za-z][A-Za-z0-9_-]*)\s+)?(code)\s*[:=]\s*["']?\s*[A-Za-z0-9][A-Za-z0-9-]{2,}\b/gi,
    (m, pre, place, kind) => (/^(status|page|zip|postal|area|country|product|item|color|size|type|group|category|region|language|currency|sort|filter|search|error|result|response|http|branch|bic|airport|station|bar|class|grade|level|version|format|mode|source|dress)$/i.test(place || '')
      ? m : `${pre}${place ? `${place} ` : ''}${kind} ${REDACTED}`));
  s = s.replace(/\b(employee|student|patient|coupon|voucher|loyalty|staff|worker|points|mileage|member|voter|gift\s+card|debit\s+card|insurance\s+card|health\s+card|credit\s+card|prepaid\s+card)\s+(number|no\.?|id)\b\s*(?:is|:|=)?\s*["']?\s*[A-Za-z0-9][A-Za-z0-9-]{2,}\b/gi,
    (m, label, kind) => `${label} ${kind} ${REDACTED}`);
  // 라운드882: gift card 단독 표지 뒤 값도 상품권 번호다.
  s = s.replace(/\bgift\s+card\b\s*(?:is|:|=)?\s*["']?\s*[A-Za-z0-9][A-Za-z0-9-]{3,}\b/gi,
    () => `gift card ${REDACTED}`);
  // 라운드892: 단독 표지 뒤 숫자·코드 값(핀 1234·현관 1234·인증 123456·
  // 신분증/보험증/면허 번호·vault/safe/door/gate 숫자·wifi 코드)도
  // 출입·개인 식별값이다 (1234호·1234만원·인증 완료 같은 위치·금액·
  // 서술은 건드리지 않는다).
  s = s.replace(/(핀|자물쇠|신분증|보험증|등록증|면허|인증서|간편인증|휴대폰인증|본인인증|이메일인증|문자인증|인증|보안|현관|카드)["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*\d{3,8}(?!\d)(?![만천백십원개층호동지])/g,
    (m, label) => `${label} ${REDACTED}`);
  s = s.replace(/(인증서|간편인증)["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][A-Za-z0-9._-]{3,}/g,
    (m, label) => `${label} ${REDACTED}`);
  s = s.replace(/\b(vault|safe|lock|keypad|alarm|door|gate|entrance|keybox|lockbox|safebox)\b\s*(?:is|:|=)?\s*["']?\s*\d{3,8}\b/gi,
    (m, label) => `${label} ${REDACTED}`);
  s = s.replace(/\bwifi\b\s*(?:is|:|=)?\s*["']?\s*(?=[A-Za-z0-9!@#$%^&*._-]*\d)[A-Za-z0-9!@#$%^&*._-]{4,}/gi,
    () => `wifi ${REDACTED}`);
  // 라운드892: 약어·영문 표지(cred·credentials·auth·jwt·ssn·passport·
  // license number·imei)와 차량번호·생년월일 표지 뒤 값도 비밀값이다
  // (auth completed 같은 숫자 없는 서술은 값으로 보지 않는다).
  s = s.replace(/\b(cred|credentials|auth|jwt)\b\s*(?:is|:|=)?\s*["']?\s*(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][A-Za-z0-9._-]{3,}/gi,
    (m, label) => `${label} ${REDACTED}`);
  s = s.replace(/\b(ssn|passport|imei)\b\s*(?:is|:|=)?\s*["']?\s*[A-Za-z0-9][A-Za-z0-9-]{3,}\b/gi,
    (m, label) => `${label} ${REDACTED}`);
  s = s.replace(/\b(driver\s+license|license\s+(?:number|no\.?|id)|vehicle\s+(?:number|no\.?|id)|plate\s+(?:number|no\.?|id))\b\s*(?:is|:|=)?\s*["']?\s*[A-Za-z0-9][A-Za-z0-9-]{2,}\b/gi,
    (m, label) => `${label} ${REDACTED}`);
  s = s.replace(/(차량번호|번호판)["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*\d{2,3}[가-힣]\d{4}\b/g,
    (m, label) => `${label} ${REDACTED}`);
  s = s.replace(/(생년월일|date\s+of\s+birth|dob)["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*\d{4}[-./]\d{1,2}[-./]\d{1,2}\b/gi,
    (m, label) => `${label} ${REDACTED}`);
  // 라운드862: 한글 *코드 숫자값(도서관 코드 1234)과 회원·보험·신분증·
  // 생체·열쇠·승인·쿠폰 번호, 스마트키·차키 값도 같은 비밀이다
  // (상태·상품·지역 코드와 계약·주문 번호 같은 업무 기록은 남긴다).
  s = s.replace(/([가-힣]{2,10})\s*코드["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*\d{3,8}\*?#?\b/g,
    (m, place) => (/^(상태|분류|상품|품목|색상|사이즈|종류|지역|국가|우편|페이지|오류|에러|결과|그룹|단위|통화|언어|정렬|검색|필터|은행|지점|공항|역|바|유니)$/.test(place)
      ? m : `${place}코드 ${REDACTED}`));
  s = s.replace(/(회원|멤버십|적립|보험증|등록증|보험|연금|신분증|학생증|사원증|출입증|지문|얼굴|생체|홍채|열쇠|자물쇠|잠금|해제|개방|입장|승인|쿠폰|상품권|포인트|마일리지|사원|직원|환자|진료|처방|손바닥)\s*(번호|코드|키)["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*[A-Za-z0-9][A-Za-z0-9-]{2,}\b/g,
    (m, label, kind) => `${label}${kind} ${REDACTED}`);
  s = s.replace(/(스마트키|차키)(?:\s*번호)?["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*[A-Za-z0-9][A-Za-z0-9-]{2,}\b/g,
    (m, label) => `${label} ${REDACTED}`);
  // 라운드872: 학번·장소+열쇠(현관열쇠)·와이파이 키처럼 키/열쇠 표지 값도
  // 같은 비밀이다 (단축키 F5 같은 짧은 표기는 값 길이가 모자라 통과).
  s = s.replace(/(학번|[가-힣]{2,10}열쇠|열쇠)["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*[A-Za-z0-9][A-Za-z0-9-]{2,}\b/g,
    (m, label) => `${label} ${REDACTED}`);
  s = s.replace(/([가-힣]{2,10})\s+키["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*[A-Za-z0-9][A-Za-z0-9-]{3,}\b/g,
    (m, place) => `${place} 키 ${REDACTED}`);
  // 라운드882: sessionId:/session=/cookie= 대입과 auth header·seed/recovery
  // phrase 표지 값도 비밀값이다 (sessionCount 같은 개수 칸은 이름이 달라 통과).
  // cookie:/session: 뒤 일반 단어(cookie: chocolate chip)는 값이 아니므로
  // cookie·session은 = 대입만, sessionId·auth header는 := 둘 다 본다.
  s = s.replace(/\b(session[_-]?id|auth[_-]?header)\s*[:=]\s*["']?\s*[A-Za-z0-9][A-Za-z0-9._-]{2,}/gi,
    (m, label) => `${label} ${REDACTED}`);
  s = s.replace(/\b(session|cookie)\s*=\s*["']?\s*[A-Za-z0-9][A-Za-z0-9._-]{2,}/gi,
    (m, label) => `${label} ${REDACTED}`);
  s = s.replace(/\b(session\s+id|auth\s+header|seed\s+phrase|recovery\s+phrase|mnemonic\s+phrase)\b\s*(?:is|:|=)?\s*["']?\s*[A-Za-z0-9][A-Za-z0-9._-]{2,}/gi,
    (m, label) => `${label} ${REDACTED}`);
  // 라운드882: 금고·사물함·택배함·우편함·인터폰 단독 표지 뒤 숫자도
  // 출입 코드다 (1234호·1234만원 같은 위치·금액 표기는 건드리지 않는다).
  s = s.replace(/(금고|사물함|택배함|우편함|인터폰)["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*\d{3,8}(?!\d)(?![만천백십원개층호동지])/g,
    (m, label) => `${label} ${REDACTED}`);
  // 라운드902: code is·pin no·wifi pw/pass·secret token·2fa code·
  // wallet address·database/redis/webhook url·connection string 표지도
  // 같은 비밀값이다 (status code is 200·hall pass 같은 분류·통행권은 통과).
  s = s.replace(/(^|[,;:]\s*|[가-힣]\s+)code\s+is\s+["']?\s*[A-Za-z0-9][A-Za-z0-9-]{2,}\b/gi,
    (m, pre) => `${pre}code ${REDACTED}`);
  s = s.replace(/\bpin\s+(?:number|no\.?|num)\b\s*(?:is|:|=)?\s*["']?\s*\d{3,8}\b/gi,
    () => `pin ${REDACTED}`);
  s = s.replace(/\b([A-Za-z][A-Za-z0-9_-]*)\s+(pw|pass)\b\s*(?:is|:|=)?\s*["']?\s*[A-Za-z0-9!@#$%^&*._-]{3,}/gi,
    (m, place, kind) => (/^(hall|boarding|bus|season|day|free|press|mountain|ski|lift|by)$/i.test(place)
      ? m : `${place} ${kind} ${REDACTED}`));
  s = s.replace(/\b(access|refresh|auth|bearer|session|api|secret|private|login|share|reset|verification|invite|jwt|id|csrf|xsrf)\s+token\b\s*(?:is|:|=)?\s*["']?\s*(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][A-Za-z0-9._-]{3,}/gi,
    (m, stem) => `${stem} token ${REDACTED}`);
  s = s.replace(/\b(2fa|mfa|totp)\s+code\b\s*(?:is|:|=)?\s*["']?\s*[A-Za-z0-9][A-Za-z0-9-]{2,}\b/gi,
    (m, stem) => `${stem} code ${REDACTED}`);
  s = s.replace(/\b(wallet\s+address|crypto\s+wallet|database\s+(?:url|uri)|redis\s+(?:url|uri)|mongo\s+(?:url|uri)|webhook\s+(?:url|uri)|connection\s+string)\b\s*(?:is|:|=)?\s*["']?\s*(?=\S*(?:\d|:\/\/))\S+/gi,
    (m, label) => `${label} ${REDACTED}`);
  // 라운드902: 시드 문구는 단어 여럿이 값이라 첫 단어만 가리면 나머지가 남는다.
  s = s.replace(/\b(seed|recovery|mnemonic)\s+phrase\b\s*(?:is|:|=)?\s*(?:[A-Za-z]{2,}\s+){1,11}[A-Za-z]{2,}/gi,
    (m, stem) => `${stem} phrase ${REDACTED}`);
  // 앞선 단독 표지 규칙이 첫 단어만 가린 경우 나머지 단어도 함께 지운다.
  s = s.replace(new RegExp(`\\b(seed|recovery|mnemonic)\\s+phrase\\s+\\[백업에서 지움\\](?:\\s+[A-Za-z]{2,})+`, 'gi'),
    (m, stem) => `${stem} phrase ${REDACTED}`);
  // 라운드792: 인코딩 토큰(base64·hex) 안에 비밀 문장이 있으면 토큰째 가린다.
  if (depth < 2) {
    s = s.replace(/\b[0-9A-Za-z+/=_-]{24,4096}\b/g, (token) => (
      decodedSecretToken(token, depth) ? REDACTED : token));
  }
  // 정규화만 있고 비밀값이 없으면 원문 그대로 (검사 오탐 방지)
  return s === normalized ? original : s;
}
export function redactSecretsInText(text) {
  return redactInner(text, 0);
}
const hasSecretText = (text) => typeof text === 'string' && redactSecretsInText(text) !== text;

// 라운드732: 깊은 중첩(수천 단계)·순환 참조에서 JSON 왕복/재귀가 RangeError·
// TypeError로 죽어 백업 자체가 안 됐다. 깊이 상한 + 순환 차단으로 복제하며,
// 상한 너머는 생략 표시로 바꿔 그 안의 비밀값도 함께 나가지 않게 한다.
const MAX_DEPTH = 80;
function stripSecrets(value, depth = 0, path = new Set()) {
  if (typeof value === 'string') return redactSecretsInText(value.normalize('NFC'));
  if (typeof value === 'bigint') return String(value);
  if (typeof value === 'function' || typeof value === 'symbol') return undefined;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString();
  if (!value || typeof value !== 'object') return value;
  if (depth > MAX_DEPTH) return '[깊은 중첩 생략]';
  if (path.has(value)) return null;
  path.add(value);
  let out;
  if (Array.isArray(value)) {
    // 라운드782: getter가 던지는 오염 입력에서 백업 전체가 죽었다 — 항목별로 건너뛴다.
    out = value.map((_, i) => {
      try { return stripSecrets(value[i], depth + 1, path); } catch { return undefined; }
    });
  } else {
    out = {};
    for (const k of Object.keys(value)) {
      // 라운드772: 키 이름 자체가 비밀값(AIza…를 키로 쓴 경우)이면 항목째 뺀다.
      if (isSecretKey(k) || DANGEROUS_KEYS.has(k) || hasSecretText(k)) continue;
      let v;
      try { v = value[k]; } catch { continue; } // 라운드782 getter 오염 항목만 제외
      // 라운드782: NFC/NFD 키가 정규화에서 충돌해 한쪽 값이 소실됐다 —
      // 충돌하면 원본 표기 키를 그대로 남겨 둘 다 보존한다.
      const nfcKey = k.normalize('NFC');
      const outKey = nfcKey in out && nfcKey !== k ? k : nfcKey;
      out[outKey] = stripSecrets(v, depth + 1, path);
    }
  }
  path.delete(value);
  return out;
}

export function buildBackup(state, supplier = {}) {
  const safe = stripSecrets(state && typeof state === 'object' ? state : {});
  const sup = supplier && typeof supplier === 'object' ? supplier : {};
  const pub = (key) => {
    try { const v = sup[key]; return typeof v === 'string' ? redactSecretsInText(v) : ''; }
    catch { return ''; }
  };
  safe.supplierPublic = {
    name: pub('name'),
    owner: pub('owner'),
    phone: pub('phone'),
    address: pub('address'),
  };
  safe.backupMeta = {
    exportedAt: new Date().toISOString(),
    secretsExcluded: ['settings.apiKey', 'supplier.account', 'supplier.bizNo', 'cases[].subsidyApplicant.bizNo'],
    note: 'AI 키·입금 계좌·사업자번호(지원금 신청자 포함)는 백업에 넣지 않았고, 메모 속 계좌·비밀번호 표기도 지웠습니다. 새 폰에서 직접 다시 넣어 주세요.',
  };
  return safe;
}

// 라운드72 평문 경고: 백업 파일은 암호가 걸려 있지 않다. AI 키·계좌·
// 사업자번호는 빼지만 손님 이름·전화·주소·금액은 그대로 들어 있다.
export const BACKUP_PLAINTEXT_WARNING =
  '이 파일에는 암호가 없습니다. 손님 이름·전화번호·주소와 현장 금액이 그대로 들어 있으니, 카톡·메일로 다른 사람에게 보내지 마세요. AI 키·입금 계좌·사업자번호는 파일에 넣지 않았습니다.';

const hasSecretValue = (v, depth = 0, path = new Set()) => {
  if (typeof v === 'string') return v.trim() !== '';
  if (typeof v === 'number') return Number.isFinite(v) && v !== 0;
  if (typeof v === 'bigint') return v !== 0n;
  if (!v || typeof v !== 'object' || depth > MAX_DEPTH || path.has(v)) return false;
  path.add(v);
  let found = false;
  try {
    const vals = Array.isArray(v) ? v : Object.keys(v).map((k) => { try { return v[k]; } catch { return undefined; } });
    found = vals.some((x) => hasSecretValue(x, depth + 1, path));
  } catch { found = false; }
  path.delete(v);
  return found;
};

export function backupHasSecrets(backup) {
  // 라운드723: 제거(stripSecrets)와 검사가 어긋나면 새 변형이 검사를 통과해
  // 나간다 — 같은 isSecretKey 판정으로 재귀 검사한다. 숫자 값 비밀(pin 123)도
  // 걸리고, shipping 같은 부분일치 오탐은 없다. 빈 값·배열·객체 자체는
  // 비밀이 아니므로 값까지 내려가 본다 (backupMeta.secretsExcluded 오탐 방지).
  // 라운드732: 깊은 중첩·순환에서도 죽지 않게 스택으로 걷고, 노트 속
  // 비밀값 표기도 제거와 같은 판정으로 잡는다.
  const seen = new Set();
  const stack = [backup || {}];
  while (stack.length) {
    const value = stack.pop();
    if (typeof value === 'string') {
      if (hasSecretText(value)) return true;
      continue;
    }
    if (!value || typeof value !== 'object' || seen.has(value)) continue;
    seen.add(value);
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i += 1) {
        try { stack.push(value[i]); } catch { /* getter 오염 항목 건너뜀 */ }
      }
      continue;
    }
    for (const k of Object.keys(value)) {
      let v;
      try { v = value[k]; } catch { continue; } // 라운드782 getter 오염에서 검사 안 죽음
      if (!isSecretKey(k) && hasSecretText(k)) return true; // 라운드772 키 이름 자체가 비밀값 (secretsExcluded 같은 이름 오탐 제외)
      // 라운드772: pin:[1234]처럼 배열·객체에 감싼 비밀값이 검사를 빠져나갔다.
      // 단 backupMeta.secretsExcluded(뺀 항목 이름 목록)는 값이 아니다.
      if (isSecretKey(k) && k !== 'secretsExcluded' && hasSecretValue(v)) return true;
      stack.push(v);
    }
  }
  return false;
}

// 라운드792: 백업 파일 표기 변형 — BOM(메모장 저장)·이중 인코딩된 JSON
// 문자열·현장 배열만 있는 파일·객체맵 현장이 불러오기에서 통째로 거절됐다.
// 읽을 수 있는 모양은 여기서 펴고, 현장 정화는 호출 쪽이 한다.
export function parseBackupText(txt) {
  if (typeof txt !== 'string' || !txt.trim()) return null;
  let parsed;
  try {
    parsed = JSON.parse(txt.replace(/^\uFEFF/, '').trim());
    // 라운드802: 여러 번 감싼 JSON 문자열도 푼다 (이중 인코딩에서 한 번 더).
    for (let i = 0; i < 4 && typeof parsed === 'string'; i += 1) {
      parsed = JSON.parse(parsed.replace(/^\uFEFF/, '').trim());
    }
  } catch {
    // 라운드902: 한 줄에 현장 하나씩 적은 NDJSON 백업이 통째로 거절됐다.
    const lines = txt.replace(/^\uFEFF/, '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    if (lines.length < 2) return null;
    try {
      const rows = lines.map((x) => JSON.parse(x));
      if (!rows.every((x) => x && typeof x === 'object' && !Array.isArray(x))) return null;
      parsed = { cases: rows };
    } catch { return null; }
  }
  if (Array.isArray(parsed)) parsed = { cases: parsed };
  if (!parsed || typeof parsed !== 'object') return null;
  // 라운드812: 감싼 모양({data:{cases}}·{state:{cases}})과 현장 한 건만 있는
  // 파일({id,title,paymentsLog})이 통째로 거절돼 입금이 사라졌다.
  for (let i = 0; i < 3 && parsed && typeof parsed === 'object' && !Array.isArray(parsed.cases)
    && !(parsed.cases && typeof parsed.cases === 'object'); i += 1) {
    const inner = ['data', 'state', 'backup', 'ledger', '장부', 'case', '현장']
      .map((k) => parsed[k]).find((v) => v && typeof v === 'object');
    if (!inner) break;
    parsed = Array.isArray(inner) ? { cases: inner } : inner;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  // 라운드832: {items:[현장…]}·{현장목록:[…]}·{records:[…]} 감싼 배열도
  // 원소가 현장 모양이면 장부다 — 통째로 거절돼 입금이 사라졌다.
  // 라운드852: 감싼 키 이름을 일일이 나열하면 새 이름(entries·데이터·
  // payload 등)이 빠져나간다 — 어느 키든 현장 모양 배열이면 장부로 읽고,
  // 한 단계 더 감싼 객체({data:{items:[…]}})도 같은 판정으로 찾는다.
  if (!Array.isArray(parsed.cases) && !(parsed.cases && typeof parsed.cases === 'object')) {
    const caseLike = (x) => x && typeof x === 'object' && !Array.isArray(x)
      && (x.id !== undefined || Array.isArray(x.paymentsLog))
      && ['title', 'trade', 'paymentsLog', 'clientName', 'sizeValue'].some((k) => k in x);
    const findWrapped = (obj, depth) => {
      if (!obj || typeof obj !== 'object' || Array.isArray(obj) || depth > 3) return null;
      if (Array.isArray(obj.cases)) return { cases: obj.cases, inner: obj };
      if (obj.cases && typeof obj.cases === 'object') return { cases: obj.cases, inner: obj };
      for (const v of Object.values(obj)) {
        if (Array.isArray(v) && v.length > 0 && v.every(caseLike)) return { cases: v, inner: obj };
      }
      for (const v of Object.values(obj)) {
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          const hit = findWrapped(v, depth + 1);
          if (hit) return hit;
        }
      }
      return null;
    };
    const wrapped = findWrapped(parsed, 0);
    if (wrapped) parsed = { ...parsed, ...wrapped.inner, cases: wrapped.cases };
  }
  const looksLikeCase = (parsed.id !== undefined
    && ['title', 'trade', 'paymentsLog', 'clientName', 'sizeValue'].some((k) => k in parsed))
    || Array.isArray(parsed.paymentsLog);
  if (!('cases' in parsed) && looksLikeCase) parsed = { cases: [parsed] };
  const rawCases = Array.isArray(parsed.cases) ? parsed.cases
    : (parsed.cases && typeof parsed.cases === 'object'
      ? Object.entries(parsed.cases).map(([key, v]) => (v && typeof v === 'object' && !Array.isArray(v)
        ? { ...v, id: canonId(v.id) || canonId(key) } : v))
      : null);
  if (!rawCases) return null;
  return { parsed: { ...parsed, cases: rawCases }, rawCases };
}

// 불러오기: 백업의 공개 업체 정보만 적용하고, 이 폰에 저장된 계좌·사업자번호는 지우지 않는다.
export function supplierFromBackup(backup, current = {}) {
  const pub = backup?.supplierPublic;
  if (!pub || typeof pub !== 'object' || Array.isArray(pub)) return null;
  // 라운드762: 객체·배열·불리언 공개 정보가 그대로 들어가 화면에 찍혔다.
  const str = (v, fallback, max = 60) => {
    const text = typeof v === 'string' && v.trim()
      ? redactSecretsInText(v.normalize('NFC').trim())
      : (typeof v === 'number' && Number.isFinite(v) ? String(v) : (fallback || ''));
    return [...String(text)].slice(0, max).join(''); // 라운드812 거대 공개 정보 상한
  };
  return {
    ...current,
    name: str(pub.name, current.name),
    owner: str(pub.owner, current.owner),
    phone: str(pub.phone, current.phone, 30),
    address: str(pub.address, current.address, 120),
  };
}

// 라운드277: 파일 통째 교체 불러오기에서 설정이 정화 없이 그대로 들어가
// 소개비 999%·깨진 단가표·문자열 아닌 지역명이 세션 내내 살아 있었다
// (앱을 다시 켜면 loadState가 고치지만 그 전까지 금액이 틀어진다).
// 알려진 설정만, 안전한 모양으로만 받는다. API 키는 받지 않는다.
export function sanitizeImportedSettings(raw, current = {}) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  // 라운드792: 지역·상호 칸에 적힌 계좌·비밀번호 표기도 들여오지 않는다.
  const str = (v, fallback, max = 60) => (typeof v === 'string' && v.trim()
    ? [...redactSecretsInText(v.normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '').trim())].slice(0, max).join('') : fallback);
  return {
    ...current,
    region: str(s.region, current.region || '안동', 20),
    businessName: str(s.businessName, current.businessName || ''),
    // 라운드732: 불리언·배열 소개비(true→1%·[5]→5%)가 그대로 들어갔다.
    // 라운드812: 전각 숫자·% 소개비('５%')도 읽는다. (useAi는 기존대로
    // 불리언·true/false·1/0만 받고 그 밖의 문자열은 깨진 값으로 본다.)
    agencyFeeRate: s.agencyFeeRate !== undefined && (typeof s.agencyFeeRate === 'number' || typeof s.agencyFeeRate === 'string')
      ? normalizeAgencyFeeRate(typeof s.agencyFeeRate === 'string' ? s.agencyFeeRate.normalize('NFKC').trim().replace(/%$/, '') : s.agencyFeeRate)
      : (current.agencyFeeRate ?? 10),
    useAi: typeof s.useAi === 'boolean' ? s.useAi
      : (s.useAi === 'true' || s.useAi === 1 ? true : (s.useAi === 'false' || s.useAi === 0 ? false : !!current.useAi)),
    rates: s.rates && typeof s.rates === 'object' ? mergeRates(DEFAULT_RATES, s.rates) : (current.rates || mergeRates(DEFAULT_RATES, {})),
    apiKey: current.apiKey || '',
  };
}

// 라운드732: 삭제 기록 200건 상한을 넘으면 오래된 삭제가 잊혀 지운 현장이
// 다른 폰 백업에서 되살아났다. 기록은 {id,at}뿐이라 상한을 2000으로 올리고,
// 상한을 넘을 때만 날짜 오래된 것부터 버린다(순서는 유지).
export const DELETED_CASES_CAP = 2000;
// 라운드762: epoch·한국어 날짜·YYYYMMDD 삭제일이 버려져 순서 판정이 틀어졌다.
const deletedAtOf = (v) => {
  if (v instanceof Date && Number.isFinite(v.getTime())) return v.toISOString();
  if (typeof v === 'number' && Number.isFinite(v)) {
    if (/^\d{8}$/.test(String(v))) return deletedAtOf(String(v));
    if (Math.abs(v) >= 1e12) return new Date(v).toISOString();
    if (Math.abs(v) >= 1e9) return new Date(v * 1000).toISOString();
    return '';
  }
  if (typeof v !== 'string' || !v.trim()) return '';
  const s = v.trim().normalize('NFKC');
  if (/^\d{10}$/.test(s)) return new Date(Number(s) * 1000).toISOString();
  if (/^\d{13}$/.test(s)) return new Date(Number(s)).toISOString();
  const ymd = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (ymd) return normalizeISODate(`${ymd[1]}-${ymd[2]}-${ymd[3]}`);
  const kor = s.match(/^(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일/);
  if (kor) return normalizeISODate(`${kor[1]}-${kor[2]}-${kor[3]}`);
  const compact = s.replace(/\s*([.\/-])\s*/g, '$1').replace(/\.$/, '');
  const iso = normalizeISODate(compact);
  if (iso && /^\d{4}[.\/-]\d{1,2}[.\/-]\d{1,2}$/.test(compact)) return iso;
  const t = Date.parse(s);
  return Number.isFinite(t) && /T|:/.test(s) ? new Date(t).toISOString() : iso;
};
const deletedTsOf = (at) => {
  if (!at) return null;
  const t = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(at) ? `${at}T00:00:00+09:00` : at);
  return Number.isFinite(t) ? t : null;
};
export function sanitizeDeletedCases(raw) {
  const rows = Array.isArray(raw) ? raw
    : (raw && typeof raw === 'object'
      // 라운드812: epoch 맵값({c1:1766...})도 삭제일로 보존한다.
      ? Object.entries(raw).map(([k, v]) => (v && typeof v === 'object' ? { id: k, ...v } : { id: k, at: typeof v === 'string' || typeof v === 'number' ? v : '' }))
      : []);
  const byId = new Map();
  for (const x of rows) {
    // 라운드902: case_id/key/ref/uid/아이디 칸과 'c1:2026-12-10' 문자열
    // 표기도 같은 삭제 기록이다 — 못 읽으면 지운 현장이 되살아났다.
    let stringAt = '';
    let rawId = typeof x === 'string' || typeof x === 'number' ? x
      : (x && typeof x === 'object'
        ? (x.id ?? x.caseId ?? x.case_id ?? x.key ?? x.ref ?? x.uid ?? x.uuid
          ?? x.아이디 ?? x.현장id) : '');
    if (typeof rawId === 'string') {
      const m = rawId.match(/^(.+?)[:|](.+)$/);
      if (m && deletedAtOf(m[2].trim())) { stringAt = m[2].trim(); rawId = m[1]; }
    }
    // 라운드742·762: 숫자·표기 변형 id 삭제 기록이 버려져 지운 현장이 되살아났다.
    const id = canonId(rawId);
    if (!id) continue;
    // 라운드892: removedAt·date·time 칸의 삭제일도 읽는다 — 날짜를 잃으면
    // 상한 절단·재생성 판정에서 지운 현장이 되살아났다.
    const rawAt = stringAt || (x && typeof x === 'object'
      ? (x.at ?? x.deletedAt ?? x.removedAt ?? x.date ?? x.time ?? x.timestamp ?? x.ts
        ?? x.deleted_at ?? x.removed_at ?? x.when ?? x.deletedOn ?? x.삭제일 ?? x.삭제시각) : '');
    const at = deletedAtOf(rawAt); // 점 표기·없는 날짜·epoch 정리
    const prev = byId.get(id);
    if (!prev) { byId.set(id, { id, at }); continue; }
    // 라운드782: 같은 날짜 재삭제도 다시 지운 것이므로 뒤로 옮긴다 —
    // 날짜가 같다고 앞에 남으면 상한 절단에서 재삭제가 잊혔다.
    const keepAt = (deletedTsOf(at) ?? -Infinity) >= (deletedTsOf(prev.at) ?? -Infinity) ? at : prev.at;
    byId.delete(id);
    byId.set(id, { id, at: keepAt });
  }
  const out = [...byId.values()];
  if (out.length <= DELETED_CASES_CAP) return out;
  // 라운드742·782: 날짜 없는 표시는 우선 지키되(742), 날짜 없는 표시
  // 2000건이 최신 날짜 있는 삭제를 밀어내면 안 된다(782) — 날짜 없는
  // 표시에 예약 슬롯(상한의 10%)을 주고 나머지는 날짜 최신순으로 채운다.
  const dated = out.map((x, i) => [x, i]).filter(([x]) => deletedTsOf(x.at) !== null)
    .sort((a, b) => (deletedTsOf(a[0].at) - deletedTsOf(b[0].at)) || a[1] - b[1]);
  const undated = out.map((x, i) => [x, i]).filter(([x]) => deletedTsOf(x.at) === null);
  const reserve = Math.min(undated.length, Math.floor(DELETED_CASES_CAP / 10));
  const keep = new Set([
    ...dated.slice(-(DELETED_CASES_CAP - reserve)),
    ...undated.slice(-reserve),
  ].map(([x]) => x));
  if (keep.size < DELETED_CASES_CAP) {
    for (const [x] of [...undated].reverse()) {
      if (keep.size >= DELETED_CASES_CAP) break;
      keep.add(x);
    }
  }
  return out.filter((x) => keep.has(x));
}

// 라운드772: 병합 핸들러가 [...이전, ...새것]에서 첫 등장만 남기고 뒤에서
// 자르면, 다시 지운 현장(cX)과 새 삭제가 상한 절단으로 함께 잊혀 지운
// 현장이 되살아났다. 병합은 이 함수로 한다 — 재삭제는 최신 날짜로 갱신돼
// 뒤로 가고, 살아 있는 현장은 삭제 기록에서 빠진다.
// (App.jsx·SettingsModal의 인라인 식을 이걸로 바꿔야 실제 화면에 닿는다.)
export function mergeDeletedCases(previous, incoming, aliveIds) {
  const aliveList = aliveIds instanceof Set || Array.isArray(aliveIds) ? [...aliveIds]
    : (aliveIds && typeof aliveIds === 'object' ? Object.keys(aliveIds) : []);
  const alive = new Set(aliveList.map((id) => canonId(id)).filter(Boolean));
  // 라운드782: 객체맵({c1:'2026-12-01'}) 삭제 기록이 병합에서 통째로 사라졌다.
  const rowsOf = (v) => (Array.isArray(v) ? v
    : (v && typeof v === 'object'
      ? Object.entries(v).map(([k, val]) => (val && typeof val === 'object'
        ? { id: k, ...val } : { id: k, at: typeof val === 'string' || typeof val === 'number' ? val : '' }))
      : []));
  const rows = [...rowsOf(previous), ...rowsOf(incoming)];
  return sanitizeDeletedCases(rows).filter((x) => !alive.has(x.id));
}
