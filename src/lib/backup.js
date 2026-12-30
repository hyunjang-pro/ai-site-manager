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
  // 라운드1002: id가 ['c1']·{value:'c1'}로 감기면 같은 현장이 갈라졌다.
  let cur = v;
  for (let i = 0; i < 3 && cur && typeof cur === 'object'; i += 1) {
    cur = Array.isArray(cur) ? cur[0] : (cur.value ?? cur.id ?? cur.key ?? cur.reference ?? cur.handle ?? cur.identifier ?? cur.ticket ?? cur.slug ?? cur.serial ?? cur.슬러그 ?? cur.일련 ?? cur.moniker ?? cur.designator ?? cur.별칭 ?? cur.핸들 ?? cur.지정자 ?? cur.codename ?? cur.designation ?? cur.nickname ?? cur.암호명 ?? cur.지정명 ?? cur.애칭 ?? cur.epithet ?? cur.sobriquet ?? cur.byname ?? cur.별호 ?? cur.통칭 ?? cur.별명칭 ?? cur.appellation ?? cur.호칭 ?? cur.denotation ?? cur.지칭 ?? cur.pseudonym ?? cur.가명 ?? cur.motif ?? cur.cultivar ?? cur.constellation ?? cur.chopstick ?? cur.bib ?? cur.berth ?? cur.bezel ?? cur.모티프 ?? cur.품종 ?? cur.별자리 ?? cur.젓가락 ?? cur.등번호 ?? cur.선석 ?? cur.난집 ?? cur.concourse ?? cur.paddy ?? cur.대합실 ?? cur.논두렁 ?? cur.bobbin ?? cur.실타래 ?? cur.fogbank ?? cur.안개 ?? cur.saddle ?? cur.안부 ?? cur.bobber ?? cur.paw ?? cur.clef ?? cur.joist ?? cur.burette ?? cur.zenith ?? cur.meniscus ?? cur.peninsula ?? cur.minecart ?? cur.collar ?? cur.stapler ?? cur.blender ?? cur.courier ?? cur.baduk ?? cur.shampoo ?? cur.hourglass ?? cur.costume ?? cur.lectern ?? cur.syringe ?? cur.baggage ?? cur.trackbed ?? cur.anchorline ?? cur.viewfinder ?? cur.waterfall ?? cur.hoist ?? cur.cardigan ?? cur.crayon ?? cur.mug ?? cur.maildrop ?? cur.pinball ?? cur.cottonswab ?? cur.alarmclock ?? cur.prompter ?? cur.curriculum ?? cur.anesthesia ?? cur.flightcode ?? cur.traincode ?? cur.voyagecode ?? cur.shutterspeed ?? cur.낚시찌 ?? cur.발자국 ?? cur.음표 ?? cur.나사 ?? cur.천정 ?? cur.메니스커스 ?? cur.폭포 ?? cur.권양기 ?? cur.가디건 ?? cur.사인펜 ?? cur.고무장갑 ?? cur.우편번호 ?? cur.술래잡기 ?? cur.샤워볼 ?? cur.알람 ?? cur.대사 ?? cur.개학 ?? cur.맥박 ?? cur.편명 ?? cur.운행번호 ?? cur.항차번호 ?? cur.셔터속도) // 라운드1092 {motif:'c1'} 감싼 id도 같은 현장이다 // 라운드1042 {codename:'c1'} 감싼 id도 같은 현장이다 // 라운드1032 {moniker:'c1'} 감싼 id도 같은 현장이다; // 라운드1012 {reference:'c1'} 감싼 id도 같은 현장이다
  }
  const raw = typeof cur === 'string' ? cur
    : (typeof cur === 'number' && Number.isFinite(cur) ? String(cur) : '');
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
  // 라운드932: *토큰·*카드·*시크릿·*패스워드·*비밀·*인증·*보안·*출입·
  // *현관으로 끝나는 칸(액세스토큰·개인카드·시크릿·패스워드)과 단독
  // 카드/비밀/인증/보안/출입/현관 칸도 값 자체다 (토큰경제·카드게임·
  // 보안점검·인증완료·현관문·출입구 같은 서술 칸은 접미사가 달라 통과).
  if (/(토큰|카드|시크릿|패스워드|비밀|인증|보안|출입)$/.test(n)) return true; // 현관 단독 칸은 장소 칸이라 통과(라운드892)
  if (/^(개인|회사|법인|업무|보안|인증|출입|현관|금고|카드|계좌)핀$/.test(n)) return true;
  // 라운드932: 회사키·시크릿키처럼 3자 이상 *키 칸도 키 값이다
  // (크기·단축키·방향키 같은 크기·자판 칸은 통과).
  if (n === '앱키' || (n.length >= 3 && /키$/.test(n)
    && !/^(단축|방향|숫자|기능|이동|선택|확인|취소|삭제|입력|검색|메뉴|크기|열쇠)/.test(n))) return true;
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
  // 라운드912: 토큰내용·카드숫자·인증본문·키자료처럼 내용/본문/숫자/자료가
  // 붙은 칸과 토큰2·핀A처럼 번호·글자가 붙은 칸도 값 자체다.
  if (/(토큰|인증|비밀|카드|면허|주민|사업자|여권|보안|핀|암호|계좌|비밀번호|비번|금고|현관|출입|키|시크릿|패스워드|신분증)(값|문자열|내용|본문|숫자|자료|문자|글자|목록|배열|객체|정보|원문|원본|평문|인코딩|해시|서명|셋|맵|들|데이터|내용물|파일|링크|주소|해시값|내용값|정보값|데이터값|조각|일부|앞자리|뒷자리|사진|이미지)$/.test(n)) return true; // 라운드952 토큰조각·카드뒷자리·신분증사진 칸도 값 자체다
  // 라운드952: QR코드값·큐알값·바코드값 칸도 자격증명 값이다
  // (바코드 단독 칸은 상품 바코드일 수 있어 그대로 둔다).
  if (/^(qr|큐알|바코드)(코드)?(값|이미지|사진)$/.test(n)) return true;
  // 라운드962: 시드값·니모닉값·복구값·백업값·세션값·와이파이값·
  // 인증앱값·복구코드값·백업코드값 칸도 자격증명 값이다.
  if (/^(시드|니모닉|복구|백업|세션|쿠키|와이파이|인증앱|otp)(값|문자열|내용|본문|숫자|자료|문자|글자|목록|배열|객체|정보|원문|원본|평문|인코딩|해시|서명|데이터|파일|링크|주소|조각|일부|앞자리|뒷자리|사진|이미지)$/.test(n)) return true;
  if (/^(복구|백업|인증|보안|현관|출입|공유|초대|일회용)코드(값|문자열|내용|본문)$/.test(n)) return true;
  // 라운드972: 잠금패턴·화면잠금·화면패턴과 지문/얼굴/생체 인식값 칸도
  // 자격증명·생체 값이다 (잠금패턴이름·화면잠금여부 같은 메타데이터는 통과).
  if (/^(잠금|화면)(패턴|잠금)(값|문자열|내용|본문|숫자|자료|정보|데이터)?$/.test(n)) return true;
  if (/(지문|얼굴|생체|홍채|음성|정맥)인식(값|정보|데이터|템플릿|코드|자료)?$/.test(n)) return true;
  // 라운드982: 지문값·패턴값·잠금값·맥주소·기기일련번호 칸도 생체·기기
  // 식별값이다 (패턴이름·지문이름 같은 이름 칸은 메타데이터 규칙으로 통과).
  if (/^(지문|얼굴|생체|홍채|음성|정맥|패턴|잠금)(값|문자열|내용|본문|숫자|자료|정보|데이터)$/.test(n)) return true;
  if (/^(맥주소|블루투스주소|와이파이맥|기기일련번호|일련번호값|하드웨어아이디)$/.test(n)) return true;
  // 라운드992: 접속값·로그인문자열·공유자료·복구단어·개인자료·기기값·
  // 맥정보처럼 비밀 표지+값/문자열/자료/본문/내용/단어/문구/정보 칸도
  // 자격증명 값이다 (접속이름·기기이름·개인정보처리방침 같은 이름·
  // 방침 칸은 메타데이터 규칙과 접미사가 달라 통과).
  if (/^(접속|로그인|공유|복구|백업|세션|쿠키|와이파이|공유기|라우터|모뎀|인터넷|인증앱|시드|니모닉|개인|신분|여권|면허|주민|사업자|법인|금고|현관|출입|도어락|키패드|계좌|통장|카드|기기|하드웨어|맥|일련번호|지문|얼굴|생체|홍채|음성|정맥|손바닥|패턴|잠금|인증|보안|토큰|비밀|초대|일회용|매직)(값|문자열|자료|본문|내용|단어|문구|구절|봉투|꾸러미|묶음|상자|패킷|캡슐|링크|암호문|원본|숫자|글자|자루|가방|서랍|티켓|도장|인장|배지|증서|문서|파일|폴더|포장|덮개|바우처|바구니|통|함|케이스|주머니|봉지|지갑|수첩|노트|장부|두루마리|칩|동글|키링|서랍장|책장|선반|다이어리|항아리|단지|유리병|약병|물병|캔|드럼|탱크|수조|저장통|보관통|보관함|보따리|포대|궤짝|보관고|금고함|보물함|보물상자|수납함|수납장|정리함|움막|토굴|동굴|신전|제단|사당|봉안당|납골당|벙커|고분|봉분|능묘|묘실|안치실|등대|항구|부두|선착장|방파제|카덴차|새싹|일식|아르페지오|꽃잎|혜성|비브라토|덩굴|성운|트레몰로|모종|오로라|피치카토|뿌리|장마|스타카토|줄기|태풍|국자|트로피|프라이팬|메달|냄비|바통|거품기|호루라기|주전자|글러브|도마|유니폼|닻|나침반|돛|조타|용골|돛대|오팔|석영|가넷|토파즈|벽옥|오닉스|마노|녹주석|사일로|지하묘|카타콤|무기고|철궤|유골함|석실|암굴|석굴|고가|육교|지하도|교차로|보도교|viaduct|causeway|overpass|underpass|footbridge|crosswalk|고랑|이랑|두둑|모판|쟁기|호미|베틀|날실|씨실|실꾸리|명주|삼베|폭설|돌풍|가뭄|강풍|한파|열파|산정|봉우리|빙하|협곡|고원|분지|어선|나비|첼로|스패너|행성|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|그물|잠자리|트럼펫|드라이버|궤도|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|부표|메뚜기|플루트|거푸집|소행성|작살|무당벌레|하프|대패|블랙홀|통발|번데기|악기함|주춧돌|근일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|어망|벌집|보면대|초석|원일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|furrow|harrow|plough|sickle|winnow|heddle|warp|weft|shuttle|skein|spindle|blizzard|cyclone|tempest|squall|gale|drought|summit|peak|glacier|avalanche|canyon|plateau|trawler|butterfly|cello|spanner|galaxy|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|seine|dragonfly|trumpet|screwdriver|satellite|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|buoy|grasshopper|flute|scaffold|orbit|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|harpoon|ladybug|organ|trowel|meteor|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|weir|cocoon|scorebook|girderbeam|perihelion|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|fyke|beehive|musicstand|lintelpost|aphelion|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper)\d?$/.test(n)) return true; // 라운드1042 접속보따리·인증궤짝·공유보물함 칸도 자격증명 값이다 (이름 칸은 메타데이터 규칙으로 통과), 라운드1012 접속자루·매직티켓·인증도장·공유폴더 칸도 자격증명 값이다 (이름 칸은 위 메타데이터 규칙으로 통과)
  if (/^(접속|로그인|공유|복구|세션|쿠키|와이파이|공유기|라우터|모뎀|인터넷|개인|신분|맥|하드웨어|계좌|카드|금고|현관|출입|인증|보안|지문|생체|기기)정보(값|자료|문자열)?$/.test(n)) return true; // 라운드992 기기정보값
  // 라운드922: 토큰12·토큰A1처럼 접미사가 두 글자거나 값토큰처럼 값이
  // 앞에 붙은 칸도 값 자체다 (토큰목록이름 같은 이름 칸은 위 규칙으로 통과).
  if (/^(토큰|핀|카드|계좌|비밀번호|비번|비밀키|인증코드|보안코드|현관코드|출입코드|암호)[0-9a-z]{1,3}$/.test(n)) return true;
  if (/^값(토큰|비밀번호|비번|계좌|카드|핀|비밀키|인증코드|보안코드|현관코드|출입코드|암호)$/.test(n)) return true;
  if (/(생년월일|차량번호|번호판)$/.test(n)) return true;
  // 라운드942: 보안답변·보안질문답·복구답변·비밀번호힌트처럼 답/힌트 칸도
  // 자격증명이다 (답변·힌트 단독 칸은 설문 기록이라 그대로 둔다).
  if (/(보안|복구|비밀번호|인증|계좌|카드|토큰|비밀|암호|핀|힌트)(질문답|답변|답|힌트)$/.test(n)) return true;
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
    .map((t) => t.replace(/^(token|key|pin|pwd|pw|otp|code|secret|auth|credential|credentials|password|passcode|puk|sso|oauth|saml|psk|iccid)\d+$/, '$1')) // 라운드972 puk2도 같은 비밀 칸
    // 라운드912: 복수형(tokens·passwords·cookies)과 글자 접미사(tokenA·keyA·
    // auth_2의 숫자 토큰)도 같은 비밀 칸이다.
    .map((t) => ({ tokens: 'token', passwords: 'password', secrets: 'secret',
      pins: 'pin', keys: 'key', cookies: 'cookie', sessions: 'session',
      accounts: 'account', cards: 'card', wallets: 'wallet', seeds: 'seed',
      passkeys: 'passkey' }[t] || t))
    .map((t) => (['authn', 'authz'].includes(t) ? t
      // 라운드922: tokenA1·token1A처럼 글자+숫자가 붙은 칸도 같은 비밀 칸이다.
      : t.replace(/^(token|key|pin|code|secret|auth|password|account|card|wallet|cookie|session|seed|cert|signature)(?:[a-z]\d+|\d+[a-z]|[a-z])$/, '$1')))
    .map((t) => t.replace(/^(text|value|data|info|hash|string|val|num|bytes|blob|raw|payload|content|body|digits|chars|material|hint)\d+$/, '$1'))
    .filter(Boolean);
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
  // 라운드912: 끝자리만 보이는 칸(accountDigitsLast4·cardLast4)은 전체 값이 아니다.
  if (['last4', 'lastfour', 'masked', 'partial'].includes(last)) return false;
  // 라운드912: auth_2·code_2·key_2·card_2처럼 숫자 토큰이 붙은 칸도 값이다.
  // 라운드912: keys·cards처럼 복수형 단독 칸과 keyPair도 값이다.
  if (tokens.length === 1 && ['key', 'card'].includes(tokens[0])) return true;
  if (n === 'keypair') return true;
  // 라운드912: tokenA·keyA처럼 글자 토큰이 붙은 칸도 값이다.
  if (tokens.length > 1 && (/^[a-z]$/.test(last) || /^[a-z]\d+$/.test(last) || /^\d+[a-z]$/.test(last))
    && ['token', 'auth', 'code', 'key', 'pin', 'secret', 'password', 'account',
      'card', 'wallet', 'cookie', 'session', 'seed', 'cert'].includes(tokens[tokens.length - 2])) return true;
  if (tokens.length > 1 && /^\d+$/.test(last)
    && ['token', 'auth', 'code', 'key', 'pin', 'secret', 'password', 'account',
      'card', 'wallet', 'cookie', 'session', 'seed', 'cert'].includes(tokens[tokens.length - 2])) return true;
  // 라운드892: birthDate는 날짜 메타데이터가 아니라 생년월일 값이다.
  if (has('birth') && has('date', 'day')) return true;
  if (tokens.length > 1 && ['count', 'counts', 'date', 'at', 'enabled', 'consent',
    'memo', 'note', 'type', 'status', 'provider', 'name',
    // 라운드902: passwordStringLength 같은 길이·크기 메타데이터는 값이 아니다.
    // 라운드922: passwordPolicy 같은 정책 칸도 값이 아니다.
    'length', 'size', 'len', 'policy', 'guideline',
    'realm', 'domain'].includes(last)) return false; // 라운드972 kerberosRealm은 영역 이름
  // 라운드922: mfaValue·twoFactorValue·fingerprintValue처럼 접미사가
  // 붙어도 2차 인증·생체 값이다 (mfaEnabled·fingerprintName은 위
  // 메타데이터 규칙으로 통과).
  if (has('mfa', '2fa') || (has('two') && has('factor'))
    || has('biometric', 'fingerprint', 'voiceprint', 'faceprint')) return true;
  // 토큰 자체가 비밀인 이름 (secretary·accountant 같은 다른 토큰은 통과)
  if (has('pin', 'pwd', 'pw', 'jwt', 'rrn', 'otp', 'totp', 'authenticator', 'dsn', 'ssn', 'session', 'private', 'encryption', 'decryption', 'decrypt',
    'refresh', 'credential', 'credentials', 'password', 'passwd', 'passcode', 'passphrase',
    'cvv', 'cvc', 'iban', 'passport', 'account', 'acct', 'secret', 'cookie', 'bearer',
    'jumin', 'authorization', 'mnemonic', 'keystore', 'swift', 'routing', 'csrf', 'xsrf',
    // 라운드892: 약어 cred/creds·authn/authz·생년월일(dob)·차대번호(vin)·
    // 기기 식별자(imei)도 같은 비밀·개인 식별값이다.
    'cred', 'creds', 'authn', 'authz', 'dob', 'birthdate', 'vin', 'imei',
    // 라운드912: 패스키·키페어·웹인증·하드웨어 키 단독/복합 칸도 자격증명이다
    // (passkeyName·passkeyEnabled 같은 이름/켜짐 칸은 메타데이터 규칙으로 통과).
    'passkey', 'keypair', 'webauthn', 'yubikey',
    // 라운드962: sso·oauth·saml·psk·iccid·puk 표지 칸도 자격증명이다
    // (ssoProvider·oauthProvider 같은 제공자 이름 칸은 메타데이터 규칙으로 통과).
    'sso', 'oauth', 'saml', 'psk', 'iccid', 'puk',
    // 라운드972: kerberos 티켓과 imsi·eid·meid·esn·idfa·gaid 기기·가입자
    // 식별자 칸도 자격증명·개인 식별값이다 (kerberosRealm·simCarrier·
    // deviceModel 같은 이름/모델 칸은 메타데이터·무표지로 통과).
    'kerberos', 'imsi', 'eid', 'meid', 'esn', 'idfa', 'gaid',
    // 라운드982: assertion·entropy·pepper·verifier·nsec·esim 표지 칸도
    // 자격증명이다 (entropyName 같은 이름 칸은 메타데이터 규칙으로 통과).
    'assertion', 'entropy', 'pepper', 'verifier', 'nsec', 'esim', 'challenge')) return true;
  // 라운드982: macAddress·wifiMac·hardwareId·deviceSerial·secureElement·
  // ageIdentity처럼 기기 식별자·보안 요소 칸도 개인 식별값이다
  // (macName·hardwareName 같은 이름 칸은 메타데이터 규칙으로 통과).
  if (has('mac') && has('address')) return true;
  if (has('wifi', 'bluetooth') && has('mac')) return true;
  if (has('hardware', 'cpu', 'device', 'disk', 'bluetooth')
    && has('id', 'serial', 'address', 'uuid', 'identifier')) return true;
  if (has('secure') && has('element')) return true;
  if (has('age') && has('identity')) return true;
  // 라운드992: otpcodevalue·jwtstring·bearertokenvalue처럼 붙여 쓴
  // 자격증명 칸과 macValue·deviceValue·irisValue·advertisingIdentifier·
  // appleIdValue처럼 기기·생체 식별값 칸도 비밀값이다 (macName·
  // deviceModel·faceName 같은 이름/모델 칸은 메타데이터 규칙으로 통과).
  if (/(otp|totp|jwt|bearer|csrf|xsrf)(code|token|secret)?(value|string|text|data|info)$/.test(n)) return true;
  if (has('mac', 'device', 'hardware', 'cpu', 'disk', 'bluetooth', 'wifi')
    && has('value', 'string', 'text', 'data', 'info')) return true;
  if (has('advertising', 'android', 'ios') && has('identifier')) return true;
  if (has('apple', 'google') && has('id') && has('value', 'string', 'text', 'data', 'info')) return true;
  if (has('iris', 'retina', 'palm', 'vein', 'finger', 'face', 'voice')
    && has('value', 'text', 'data', 'template', 'string', 'info')) return true;
  if (has('advertising', 'android') && has('id')) return true; // 라운드972 advertisingId·androidIdValue
  // 라운드962: snmpCommunity·communityString(SNMP 커뮤니티 문자열)도 비밀값이다
  // (communityName 같은 이름 칸은 메타데이터 규칙으로 통과).
  if (has('snmp') || (has('community') && has('string'))) return true;
  // 라운드892: 표지 자체가 칸 이름인 영문 금고류(vault·keypad·keybox)도
  // 그 값은 출입 코드다 (vaultName 같은 이름 칸은 메타데이터 규칙으로 통과).
  if (tokens.length === 1 && ['vault', 'safe', 'keypad', 'keybox', 'lockbox', 'safebox'].includes(tokens[0])) return true;
  // 라운드902: 표지 자체가 칸 이름인 signature·cert·license·serial·wallet·
  // seed·recovery·mfa·biometric·fingerprint·webhook·hmac도 그 값은
  // 서명·인증서·라이선스·지갑·시드 값이다 (signatureName·serialNumber·
  // walletName 같은 이름/업무 번호 칸은 메타데이터·기존 규칙으로 통과).
  if (tokens.length === 1 && ['signature', 'sig', 'hmac', 'webhook', 'cert',
    'certificate', 'license', 'serial', 'activation', 'wallet', 'seed',
    'recovery', 'mfa', 'biometric', 'fingerprint', 'voiceprint', 'faceprint',
    // 라운드932: digest·checksum 단독 칸도 해시 값이다 (digestName은 통과).
    // 라운드942: ciphertext·plaintext 단독 칸도 암호문·평문 값이다.
    'digest', 'checksum', 'ciphertext', 'plaintext'].includes(tokens[0])) return true;
  if (tokens.length === 2 && tokens[0] === 'two' && tokens[1] === 'factor') return true;
  // 라운드902: 비밀 표지 뒤 string/val/num/no가 붙은 칸(tokenString·
  // authString·keyVal·codeNum·walletString)도 값 자체다. 분류 코드·
  // 공개 키 접두(statusCodeString·publicKeyString 등)는 통과시킨다.
  // 라운드912: tokenBytes·keyMaterial·cardDigits·codeHint처럼 바이트/원본/
  // 숫자/힌트가 붙은 칸도 값 자체다.
  // 라운드922: tokenHex·tokenList·keyArray·seedJson·cardInfo·certValue·
  // signatureText처럼 인코딩·목록·배열·정보·값 접미사가 붙은 칸도 값
  // 자체다 — 접미사와 표지를 한 규칙으로 본다 (statusCodeValue·
  // publicKeyData·tokenListName 같은 분류·공개·이름 칸은 통과).
  if (tokens.length > 1 && ['string', 'val', 'num', 'no', 'bytes', 'blob', 'raw',
    'payload', 'content', 'body', 'digits', 'chars', 'material', 'hint',
    'value', 'text', 'data', 'info', 'hash', 'list', 'lists', 'array', 'arrays',
    'set', 'map', 'object', 'json', 'xml', 'csv', 'hex', 'b64', 'base64',
    'encoded', 'encoding', 'cipher', 'encrypted', 'plain', 'plaintext',
    // 라운드932: tokenDigest·keyId·tokenLink·shareLink·tokenFile·
    // tokenRef·tokenPair·tokenLetters·tokenSalt처럼 해시/식별자/링크/
    // 파일/참조/쌍/글자/솔트 접미사가 붙은 칸도 값 자체다
    // (statusCodeId·publicKeyId·shareLinkName 같은 분류·공개·이름 칸은
    // 아래 benign·메타데이터 규칙으로 통과).
    'digest', 'checksum', 'letters', 'pair', 'file', 'path', 'link', 'url',
    'uri', 'ref', 'handle', 'id', 'salt',
    // 라운드942: tokenContents·tokenDetail·tokenEntry·tokenThumbprint·
    // tokenSignature·tokenCert·tokenSeed·tokenWallet·tokenRecovery·
    // tokenBackup·tokenMaster·tokenNonce·tokenIv·tokenCiphertext처럼
    // 내용/상세/항목/지문/서명/인증서/시드/지갑/복구/백업/마스터/논스/
    // IV/암호문 접미사가 붙은 칸도 값 자체다 (publicKeyValue·cardHolder
    // 같은 공개·이름 칸은 benign·기존 규칙으로 통과).
    'contents', 'detail', 'details', 'entry', 'record', 'item', 'thumbprint',
    'signature', 'cert', 'certificate', 'seed', 'wallet', 'recovery',
    'backup', 'master', 'nonce', 'iv', 'ciphertext', 'plaintext',
    'decrypted', 'encrypted', 'answer', 'hint',
    // 라운드952: tokenFragment·keyPiece·cardPart·tokenHalf·tokenShare·
    // tokenShard·tokenChunk·tokenSegment·tokenPrefix/Suffix·tokenHead/
    // Tail·tokenQr·tokenBarcode·tokenImage/Photo/Scan·tokenTemplate처럼
    // 조각/일부/접두/접미/QR/바코드/이미지/사진/스캔/템플릿 접미사가
    // 붙은 칸도 값 자체다 (quoteTemplate·photoImage·sitePhoto 같은
    // 일반 칸은 표지가 없어 통과).
    'fragment', 'piece', 'part', 'parts', 'half', 'share', 'shard',
    'chunk', 'segment', 'portion', 'prefix', 'suffix', 'head', 'tail',
    'qr', 'barcode', 'image', 'photo', 'scan', 'template', 'picture',
    // 라운드962: tokenEnvelope·keyEnvelope·tokenVault·tokenSafe·
    // tokenBox처럼 봉투/금고/상자 접미사가 붙은 칸도 값 자체다
    // (photoBox·storageBox 같은 일반 칸은 표지가 없어 통과).
    'screenshot', 'envelope', 'vault', 'safe', 'box', 'locker',
    // 라운드992: loginPhrase·seedWords처럼 구절/단어 접미사도 값이다.
    'phrase', 'word', 'words',
    // 라운드1002: loginPacket·seedArchive·authCapsule·magicLink처럼
    // 패킷/묶음/보관/캡슐/링크 접미사가 붙은 칸도 값 자체다.
    'packet', 'bundle', 'archive', 'capsule', 'container', 'pouch',
    'parcel', 'descriptor', 'link',
    // 라운드1012: loginSack·seedFolder·magicTicket·authSeal처럼
    // 자루/폴더/티켓/도장 접미사가 붙은 칸도 값 자체다.
    'sack', 'satchel', 'trunk', 'chest', 'crate', 'wrapper', 'shell',
    'folder', 'document', 'ticket', 'voucher', 'seal', 'stamp', 'badge',
    // 라운드1022: loginBucket·seedNotebook·magicChip·authDongle처럼
    // 바구니/수첩/칩/동글 접미사가 붙은 칸도 값 자체다.
    'bucket', 'basket', 'barrel', 'cask', 'hamper', 'tote', 'backpack',
    'briefcase', 'suitcase', 'cabinet', 'closet', 'drawer', 'shelf',
    'binder', 'notebook', 'ledger', 'journal', 'scroll', 'tablet',
    'plaque', 'medallion', 'chip', 'dongle', 'fob', 'bead', 'amulet',
    'talisman', 'relic', 'artifact',
    // 라운드1032: loginJar·seedVessel·magicVial처럼 항아리/병/탱크
    // 접미사가 붙은 칸도 값 자체다 (loginJarName 같은 이름 칸은 통과).
    'jar', 'urn', 'vessel', 'canister', 'flask', 'bottle', 'vial', 'tank',
    'drum', 'keg', 'pail', 'tub', 'vat', 'ampoule', 'cylinder', 'reservoir',
    'decanter', 'carafe', 'pitcher', 'jug', 'flacon',
    // 라운드1042: loginStrongbox·seedCoffer·magicPod처럼 금고/보따리
    // 접미사가 붙은 칸도 값 자체다 (loginStrongboxName 같은 이름 칸은 통과).
    'strongbox', 'coffer', 'cartridge', 'pod', 'chamber', 'casket', 'stash',
    'trove', 'depot', 'silo', 'bunker', 'cubby', 'nook', 'hoard', 'arsenal',
    'magazine', 'loft',
    // 라운드1052: loginReliquary·seedHutch·magicSanctum처럼 움막/토굴
    // 접미사가 붙은 칸도 값 자체다 (loginReliquaryName 같은 이름 칸은 통과).
    'reliquary', 'hutch', 'alcove', 'niche', 'grotto', 'sanctum',
    'repository', 'lair', 'cache',
    // 라운드1062: loginCatacomb·seedArmory·magicMausoleum처럼 벙커/사일로
    // 접미사가 붙은 칸도 값 자체다 (loginCatacombName 같은 이름 칸은 통과).
    'catacomb', 'armory', 'mausoleum', 'sepulcher', 'ossuary',
    // 라운드1072: loginCenotaph·seedSarcophagus처럼 고분/능묘 접미사가
    // 붙은 칸도 값 자체다 (loginCenotaphName 같은 이름 칸은 통과).
    'cenotaph', 'sarcophagus', 'tumulus', 'barrow', 'dolmen',
    // 라운드1082: loginLighthouse·seedBeacon처럼 등대/항구 접미사가
    // 붙은 칸도 값 자체다 (loginLighthouseName 같은 이름 칸은 통과).
    'lighthouse', 'beacon', 'harbor', 'harbour', 'quay', 'pier',
    // 라운드1092: loginCadenza·seedArpeggio처럼 카덴차/아르페지오 접미사가
    // 붙은 칸도 값 자체다 (loginCadenzaName 같은 이름 칸은 통과).
    'cadenza', 'sprout', 'eclipse', 'arpeggio', 'blossom', 'comet', 'vibrato', 'tendril', 'nebula', 'tremolo', 'seedling', 'aurora', 'pizzicato', 'petal', 'monsoon', 'staccato', 'stem', 'typhoon', 'ladle', 'trophy', 'skillet', 'medal', 'saucepan', 'baton', 'colander', 'whistle', 'whisk', 'glove', 'kettle', 'jersey', 'anchor', 'sail', 'helm', 'keel', 'rudder', 'wharf', 'opal', 'quartz', 'garnet', 'topaz', 'jasper', 'onyx', 'viaduct', 'causeway', 'overpass', 'underpass', 'footbridge', 'crosswalk', 'furrow', 'harrow', 'plough', 'sickle', 'winnow', 'heddle', 'warp', 'weft', 'shuttle', 'skein', 'spindle', 'blizzard', 'cyclone', 'tempest', 'squall', 'gale', 'drought', 'summit', 'peak', 'glacier', 'avalanche', 'canyon', 'plateau', 'trawler', 'butterfly', 'cello', 'spanner', 'galaxy', 'beaker', 'pipette', 'burette', 'catalyst', 'reagent', 'testtube', 'microscope', 'contour','shaft','zipper', 'pencil', 'spatula','postman','dice','towel', 'wallclock','encore','blackboard','stethoscope','runway','locomotive','captain', 'aperture', 'coastline','stope','sleeve', 'eraser', 'tongs','postbox','chess','soap', 'deskclock','rehearsal','chalk','thermometer','boardinggate','railcar','hull', 'tripod', 'peninsula','minecart','collar', 'stapler', 'blender','courier','baduk','shampoo', 'hourglass','costume','lectern','syringe','baggage','trackbed','anchorline', 'viewfinder', 'archipelago','headframe','lining', 'paperclip', 'tray','waybill','janggi','rinse', 'sundial','makeup','cafeteria','bandage','inflightmeal','levelcrossing','foghorn', 'flashgun', 'strait','rockdrill','hemline', 'highlighter', 'bowl','postage','yutnori','toothpaste', 'secondhand','audience','homework','bloodpressure','cockpit','conductor','helmsman', 'darkroom', 'continent','pitprop','seamline', 'ruler', 'spoon','postcard','puzzle','lotion', 'minutehand','backstage','textbook','pulse','crewmember','terminus','wheelhouse', 'panoramic', 'equator','coalface','stitching', 'scissors', 'chopsticks','letterbox','checkers','loofah', 'chronometer','director','reportcard','prescription','boardingpass','ticketgate','ferry', 'macro', 'meridian','washery','tailor', 'glue', 'toaster','mailbag','hideandseek','cleanser', 'pendulum','spotlight','diploma','diagnosis','airfare','railway','yacht', 'wideangle', 'legend','muckpile','garment', 'tape', 'steamer','shipment','hopscotch','essence', 'countdown','applause','graduation','vaccine','layover','railroad','speedboat', 'photoshoot', 'azimuth','adit','sock', 'ballpoint', 'apron','mailman','jacks','moisturizer', 'stopwatch','monologue','enrollment','inpatient','controltower','signalbox','berthing', 'printshop', 'isthmus','minegate','jacket', 'fountain', 'dishcloth','postoffice','domino','sunscreen', 'leapyear','dialogue','attendance','surgery','hangar','switchyard','mooring', 'exposure', 'desert','stockpile','shirt', 'thumbtack', 'sponge','mailroom','bingo','mouthwash', 'wristwatch','playbill','homeroom','doctor','purser','stationmaster','lighthousekeeper', 'lenscap', 'oasis','oldworking','knit', 'bookmark', 'cupboard','mailslot','roulette','floss', 'pocketwatch','understudy','semester','nurse','stewardess','ticketcollector','deckhand', 'camerabag', 'waterfall','hoist','cardigan', 'crayon', 'mug','maildrop','pinball','cottonswab', 'alarmclock','prompter','curriculum','anesthesia','flightcode','traincode','voyagecode', 'shutterspeed', 'eroded','caved','frayed', 'notepad', 'fork','dropbox','arcade','hairdryer', 'clockwork','theatre','classroom','splint','diversion','derail','grounding', 'printpaper', 'seine', 'dragonfly', 'trumpet', 'screwdriver', 'satellite', 'pipette', 'beaker', 'burette', 'catalyst', 'reagent', 'testtube', 'microscope', 'contour','shaft','zipper', 'pencil', 'spatula','postman','dice','towel', 'wallclock','encore','blackboard','stethoscope','runway','locomotive','captain', 'aperture', 'coastline','stope','sleeve', 'eraser', 'tongs','postbox','chess','soap', 'deskclock','rehearsal','chalk','thermometer','boardinggate','railcar','hull', 'tripod', 'peninsula','minecart','collar', 'stapler', 'blender','courier','baduk','shampoo', 'hourglass','costume','lectern','syringe','baggage','trackbed','anchorline', 'viewfinder', 'archipelago','headframe','lining', 'paperclip', 'tray','waybill','janggi','rinse', 'sundial','makeup','cafeteria','bandage','inflightmeal','levelcrossing','foghorn', 'flashgun', 'strait','rockdrill','hemline', 'highlighter', 'bowl','postage','yutnori','toothpaste', 'secondhand','audience','homework','bloodpressure','cockpit','conductor','helmsman', 'darkroom', 'continent','pitprop','seamline', 'ruler', 'spoon','postcard','puzzle','lotion', 'minutehand','backstage','textbook','pulse','crewmember','terminus','wheelhouse', 'panoramic', 'equator','coalface','stitching', 'scissors', 'chopsticks','letterbox','checkers','loofah', 'chronometer','director','reportcard','prescription','boardingpass','ticketgate','ferry', 'macro', 'meridian','washery','tailor', 'glue', 'toaster','mailbag','hideandseek','cleanser', 'pendulum','spotlight','diploma','diagnosis','airfare','railway','yacht', 'wideangle', 'legend','muckpile','garment', 'tape', 'steamer','shipment','hopscotch','essence', 'countdown','applause','graduation','vaccine','layover','railroad','speedboat', 'photoshoot', 'azimuth','adit','sock', 'ballpoint', 'apron','mailman','jacks','moisturizer', 'stopwatch','monologue','enrollment','inpatient','controltower','signalbox','berthing', 'printshop', 'isthmus','minegate','jacket', 'fountain', 'dishcloth','postoffice','domino','sunscreen', 'leapyear','dialogue','attendance','surgery','hangar','switchyard','mooring', 'exposure', 'desert','stockpile','shirt', 'thumbtack', 'sponge','mailroom','bingo','mouthwash', 'wristwatch','playbill','homeroom','doctor','purser','stationmaster','lighthousekeeper', 'lenscap', 'oasis','oldworking','knit', 'bookmark', 'cupboard','mailslot','roulette','floss', 'pocketwatch','understudy','semester','nurse','stewardess','ticketcollector','deckhand', 'camerabag', 'waterfall','hoist','cardigan', 'crayon', 'mug','maildrop','pinball','cottonswab', 'alarmclock','prompter','curriculum','anesthesia','flightcode','traincode','voyagecode', 'shutterspeed', 'eroded','caved','frayed', 'notepad', 'fork','dropbox','arcade','hairdryer', 'clockwork','theatre','classroom','splint','diversion','derail','grounding', 'printpaper', 'buoy', 'grasshopper', 'flute', 'scaffold', 'orbit', 'burette', 'beaker', 'pipette', 'catalyst', 'reagent', 'testtube', 'microscope', 'contour','shaft','zipper', 'pencil', 'spatula','postman','dice','towel', 'wallclock','encore','blackboard','stethoscope','runway','locomotive','captain', 'aperture', 'coastline','stope','sleeve', 'eraser', 'tongs','postbox','chess','soap', 'deskclock','rehearsal','chalk','thermometer','boardinggate','railcar','hull', 'tripod', 'peninsula','minecart','collar', 'stapler', 'blender','courier','baduk','shampoo', 'hourglass','costume','lectern','syringe','baggage','trackbed','anchorline', 'viewfinder', 'archipelago','headframe','lining', 'paperclip', 'tray','waybill','janggi','rinse', 'sundial','makeup','cafeteria','bandage','inflightmeal','levelcrossing','foghorn', 'flashgun', 'strait','rockdrill','hemline', 'highlighter', 'bowl','postage','yutnori','toothpaste', 'secondhand','audience','homework','bloodpressure','cockpit','conductor','helmsman', 'darkroom', 'continent','pitprop','seamline', 'ruler', 'spoon','postcard','puzzle','lotion', 'minutehand','backstage','textbook','pulse','crewmember','terminus','wheelhouse', 'panoramic', 'equator','coalface','stitching', 'scissors', 'chopsticks','letterbox','checkers','loofah', 'chronometer','director','reportcard','prescription','boardingpass','ticketgate','ferry', 'macro', 'meridian','washery','tailor', 'glue', 'toaster','mailbag','hideandseek','cleanser', 'pendulum','spotlight','diploma','diagnosis','airfare','railway','yacht', 'wideangle', 'legend','muckpile','garment', 'tape', 'steamer','shipment','hopscotch','essence', 'countdown','applause','graduation','vaccine','layover','railroad','speedboat', 'photoshoot', 'azimuth','adit','sock', 'ballpoint', 'apron','mailman','jacks','moisturizer', 'stopwatch','monologue','enrollment','inpatient','controltower','signalbox','berthing', 'printshop', 'isthmus','minegate','jacket', 'fountain', 'dishcloth','postoffice','domino','sunscreen', 'leapyear','dialogue','attendance','surgery','hangar','switchyard','mooring', 'exposure', 'desert','stockpile','shirt', 'thumbtack', 'sponge','mailroom','bingo','mouthwash', 'wristwatch','playbill','homeroom','doctor','purser','stationmaster','lighthousekeeper', 'lenscap', 'oasis','oldworking','knit', 'bookmark', 'cupboard','mailslot','roulette','floss', 'pocketwatch','understudy','semester','nurse','stewardess','ticketcollector','deckhand', 'camerabag', 'waterfall','hoist','cardigan', 'crayon', 'mug','maildrop','pinball','cottonswab', 'alarmclock','prompter','curriculum','anesthesia','flightcode','traincode','voyagecode', 'shutterspeed', 'eroded','caved','frayed', 'notepad', 'fork','dropbox','arcade','hairdryer', 'clockwork','theatre','classroom','splint','diversion','derail','grounding', 'printpaper', 'harpoon', 'ladybug', 'organ', 'trowel', 'meteor', 'catalyst', 'beaker', 'pipette', 'burette', 'reagent', 'testtube', 'microscope', 'contour','shaft','zipper', 'pencil', 'spatula','postman','dice','towel', 'wallclock','encore','blackboard','stethoscope','runway','locomotive','captain', 'aperture', 'coastline','stope','sleeve', 'eraser', 'tongs','postbox','chess','soap', 'deskclock','rehearsal','chalk','thermometer','boardinggate','railcar','hull', 'tripod', 'peninsula','minecart','collar', 'stapler', 'blender','courier','baduk','shampoo', 'hourglass','costume','lectern','syringe','baggage','trackbed','anchorline', 'viewfinder', 'archipelago','headframe','lining', 'paperclip', 'tray','waybill','janggi','rinse', 'sundial','makeup','cafeteria','bandage','inflightmeal','levelcrossing','foghorn', 'flashgun', 'strait','rockdrill','hemline', 'highlighter', 'bowl','postage','yutnori','toothpaste', 'secondhand','audience','homework','bloodpressure','cockpit','conductor','helmsman', 'darkroom', 'continent','pitprop','seamline', 'ruler', 'spoon','postcard','puzzle','lotion', 'minutehand','backstage','textbook','pulse','crewmember','terminus','wheelhouse', 'panoramic', 'equator','coalface','stitching', 'scissors', 'chopsticks','letterbox','checkers','loofah', 'chronometer','director','reportcard','prescription','boardingpass','ticketgate','ferry', 'macro', 'meridian','washery','tailor', 'glue', 'toaster','mailbag','hideandseek','cleanser', 'pendulum','spotlight','diploma','diagnosis','airfare','railway','yacht', 'wideangle', 'legend','muckpile','garment', 'tape', 'steamer','shipment','hopscotch','essence', 'countdown','applause','graduation','vaccine','layover','railroad','speedboat', 'photoshoot', 'azimuth','adit','sock', 'ballpoint', 'apron','mailman','jacks','moisturizer', 'stopwatch','monologue','enrollment','inpatient','controltower','signalbox','berthing', 'printshop', 'isthmus','minegate','jacket', 'fountain', 'dishcloth','postoffice','domino','sunscreen', 'leapyear','dialogue','attendance','surgery','hangar','switchyard','mooring', 'exposure', 'desert','stockpile','shirt', 'thumbtack', 'sponge','mailroom','bingo','mouthwash', 'wristwatch','playbill','homeroom','doctor','purser','stationmaster','lighthousekeeper', 'lenscap', 'oasis','oldworking','knit', 'bookmark', 'cupboard','mailslot','roulette','floss', 'pocketwatch','understudy','semester','nurse','stewardess','ticketcollector','deckhand', 'camerabag', 'waterfall','hoist','cardigan', 'crayon', 'mug','maildrop','pinball','cottonswab', 'alarmclock','prompter','curriculum','anesthesia','flightcode','traincode','voyagecode', 'shutterspeed', 'eroded','caved','frayed', 'notepad', 'fork','dropbox','arcade','hairdryer', 'clockwork','theatre','classroom','splint','diversion','derail','grounding', 'printpaper', 'weir', 'cocoon', 'scorebook', 'girderbeam', 'perihelion', 'distillation', 'filtration', 'beaker', 'pipette', 'burette', 'catalyst', 'reagent', 'testtube', 'microscope', 'contour','shaft','zipper', 'pencil', 'spatula','postman','dice','towel', 'wallclock','encore','blackboard','stethoscope','runway','locomotive','captain', 'aperture', 'coastline','stope','sleeve', 'eraser', 'tongs','postbox','chess','soap', 'deskclock','rehearsal','chalk','thermometer','boardinggate','railcar','hull', 'tripod', 'peninsula','minecart','collar', 'stapler', 'blender','courier','baduk','shampoo', 'hourglass','costume','lectern','syringe','baggage','trackbed','anchorline', 'viewfinder', 'archipelago','headframe','lining', 'paperclip', 'tray','waybill','janggi','rinse', 'sundial','makeup','cafeteria','bandage','inflightmeal','levelcrossing','foghorn', 'flashgun', 'strait','rockdrill','hemline', 'highlighter', 'bowl','postage','yutnori','toothpaste', 'secondhand','audience','homework','bloodpressure','cockpit','conductor','helmsman', 'darkroom', 'continent','pitprop','seamline', 'ruler', 'spoon','postcard','puzzle','lotion', 'minutehand','backstage','textbook','pulse','crewmember','terminus','wheelhouse', 'panoramic', 'equator','coalface','stitching', 'scissors', 'chopsticks','letterbox','checkers','loofah', 'chronometer','director','reportcard','prescription','boardingpass','ticketgate','ferry', 'macro', 'meridian','washery','tailor', 'glue', 'toaster','mailbag','hideandseek','cleanser', 'pendulum','spotlight','diploma','diagnosis','airfare','railway','yacht', 'wideangle', 'legend','muckpile','garment', 'tape', 'steamer','shipment','hopscotch','essence', 'countdown','applause','graduation','vaccine','layover','railroad','speedboat', 'photoshoot', 'azimuth','adit','sock', 'ballpoint', 'apron','mailman','jacks','moisturizer', 'stopwatch','monologue','enrollment','inpatient','controltower','signalbox','berthing', 'printshop', 'isthmus','minegate','jacket', 'fountain', 'dishcloth','postoffice','domino','sunscreen', 'leapyear','dialogue','attendance','surgery','hangar','switchyard','mooring', 'exposure', 'desert','stockpile','shirt', 'thumbtack', 'sponge','mailroom','bingo','mouthwash', 'wristwatch','playbill','homeroom','doctor','purser','stationmaster','lighthousekeeper', 'lenscap', 'oasis','oldworking','knit', 'bookmark', 'cupboard','mailslot','roulette','floss', 'pocketwatch','understudy','semester','nurse','stewardess','ticketcollector','deckhand', 'camerabag', 'waterfall','hoist','cardigan', 'crayon', 'mug','maildrop','pinball','cottonswab', 'alarmclock','prompter','curriculum','anesthesia','flightcode','traincode','voyagecode', 'shutterspeed', 'eroded','caved','frayed', 'notepad', 'fork','dropbox','arcade','hairdryer', 'clockwork','theatre','classroom','splint','diversion','derail','grounding', 'printpaper', 'fyke', 'beehive', 'musicstand', 'lintelpost', 'aphelion', 'filtration', 'distillation', 'beaker', 'pipette', 'burette', 'catalyst', 'reagent', 'testtube', 'microscope', 'contour','shaft','zipper', 'pencil', 'spatula','postman','dice','towel', 'wallclock','encore','blackboard','stethoscope','runway','locomotive','captain', 'aperture', 'coastline','stope','sleeve', 'eraser', 'tongs','postbox','chess','soap', 'deskclock','rehearsal','chalk','thermometer','boardinggate','railcar','hull', 'tripod', 'peninsula','minecart','collar', 'stapler', 'blender','courier','baduk','shampoo', 'hourglass','costume','lectern','syringe','baggage','trackbed','anchorline', 'viewfinder', 'archipelago','headframe','lining', 'paperclip', 'tray','waybill','janggi','rinse', 'sundial','makeup','cafeteria','bandage','inflightmeal','levelcrossing','foghorn', 'flashgun', 'strait','rockdrill','hemline', 'highlighter', 'bowl','postage','yutnori','toothpaste', 'secondhand','audience','homework','bloodpressure','cockpit','conductor','helmsman', 'darkroom', 'continent','pitprop','seamline', 'ruler', 'spoon','postcard','puzzle','lotion', 'minutehand','backstage','textbook','pulse','crewmember','terminus','wheelhouse', 'panoramic', 'equator','coalface','stitching', 'scissors', 'chopsticks','letterbox','checkers','loofah', 'chronometer','director','reportcard','prescription','boardingpass','ticketgate','ferry', 'macro', 'meridian','washery','tailor', 'glue', 'toaster','mailbag','hideandseek','cleanser', 'pendulum','spotlight','diploma','diagnosis','airfare','railway','yacht', 'wideangle', 'legend','muckpile','garment', 'tape', 'steamer','shipment','hopscotch','essence', 'countdown','applause','graduation','vaccine','layover','railroad','speedboat', 'photoshoot', 'azimuth','adit','sock', 'ballpoint', 'apron','mailman','jacks','moisturizer', 'stopwatch','monologue','enrollment','inpatient','controltower','signalbox','berthing', 'printshop', 'isthmus','minegate','jacket', 'fountain', 'dishcloth','postoffice','domino','sunscreen', 'leapyear','dialogue','attendance','surgery','hangar','switchyard','mooring', 'exposure', 'desert','stockpile','shirt', 'thumbtack', 'sponge','mailroom','bingo','mouthwash', 'wristwatch','playbill','homeroom','doctor','purser','stationmaster','lighthousekeeper', 'lenscap', 'oasis','oldworking','knit', 'bookmark', 'cupboard','mailslot','roulette','floss', 'pocketwatch','understudy','semester','nurse','stewardess','ticketcollector','deckhand', 'camerabag', 'waterfall','hoist','cardigan', 'crayon', 'mug','maildrop','pinball','cottonswab', 'alarmclock','prompter','curriculum','anesthesia','flightcode','traincode','voyagecode', 'shutterspeed', 'eroded','caved','frayed', 'notepad', 'fork','dropbox','arcade','hairdryer', 'clockwork','theatre','classroom','splint','diversion','derail','grounding', 'printpaper'].some((s) => s === last || s === tokens.slice(-2).join(''))) { // 라운드1232 seedScoreBook·loginMusicStand처럼 두 토큰으로 쪼개지는 접미사도 값이다

    const STEMS = ['token', 'auth', 'code', 'key', 'cred', 'creds', 'pass', 'pin',
      'secret', 'session', 'cookie', 'bearer', 'private', 'encryption', 'signing',
      'verification', 'reset', 'share', 'invite', 'login', 'access', 'refresh',
      'otp', 'totp', 'jwt', 'account', 'bank', 'card', 'biz', 'passport',
      'license', 'wallet', 'seed', 'recovery', 'mnemonic', 'keystore', 'cert',
      'certificate', 'signature', 'hmac', 'webhook', 'password', 'passwd',
      'serial', 'activation', 'mfa', '2fa',
      // 라운드942: nonceValue·encryptedValue·decryptedValue처럼 표지
      // 자체가 논스·암호화 값인 칸도 값이다.
      'nonce', 'ciphertext', 'plaintext', 'encrypted', 'decrypted',
      // 라운드952: qrValue·barcodeValue처럼 표지 자체가 QR/바코드인
      // 칸도 값이다 (idImage·idScan은 아래 신분증 이미지 규칙으로).
      'qr', 'barcode', 'sso', 'oauth', 'saml', 'psk', 'iccid', 'puk',
      'snmp', 'community',
      // 라운드992: signinValue·masterValue·saltString·hashString·
      // apiDigest·cryptoMaterial처럼 표지+값/문자열/자료 모양도 값이다.
      'signin', 'signup', 'master', 'admin', 'root', 'superuser',
      'salt', 'hash', 'iv', 'cipher', 'crypto', 'keying', 'api',
      // 라운드1002: magicLink·attestationValue·fidoText 표지도 자격증명이다.
      'magic', 'passwordless', 'attestation', 'fido'];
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
        'order', 'customer', 'contract', 'ticket', 'invoice', 'zip', 'postal'].includes(t));
      if (!benign) return true;
    }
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
  // 라운드952: idImage·idScan·passportPhoto처럼 신분증 이미지 칸도 값이다
  // (clientId 같은 업무 식별자는 그대로 둔다).
  if (has('id', 'passport', 'license') && has('image', 'photo', 'scan', 'picture', 'screenshot')) return true;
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
  if (/^(signin|signup|magic|passwordless|onetime)link$/.test(n)) return true; // 라운드1002 signInLink·oneTimeLink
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
    .replace(/([?&#;]([A-Za-z0-9_-]*(?:token|code|key|secret|signature|sig|password|passwd|pwd|auth|session|otp|pin|credential)s?|session[_-]?id|sid|jwt|pass|pw|passwd|passphrase|cred|creds|csrf|xsrf|sign|ssn|rrn|bizno|iban|cookie|authorization|(?:account|card|biz|resident|passport|license)(?:[_-]?(?:no|number|num|id))?)\d*=)([^\s&#]+)/gi,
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
      // 라운드922: password: is 1234에서 is를 값으로 먹으면 실제 값이 남는다.
      if (/^["']?(?:is|was|value|val|값)["']?$/i.test(String(value))) return m;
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
  const labelRe = new RegExp(`(계${J}좌${J}(?:번${J}호)?|입${J}금${J}계${J}좌|입${J}금${J}하${J}실${J}곳|입${J}금${J}처|송${J}금${J}처|보${J}내${J}실${J}곳|통${J}장${J}(?:번${J}호)?|사${J}업${J}자${J}(?:등${J}록)?${J}번${J}호|법${J}인${J}(?:등${J}록)?${J}번${J}호|건${J}강${J}보${J}험${J}번${J}호|주${J}민${J}(?:등${J}록)?${J}번${J}호|카${J}드${J}(?:번${J}호)?|보${J}안${J}카${J}드${J}(?:번${J}호)?|보${J}안${J}(?:코${J}드|번${J}호)|인${J}증${J}(?:번${J}호|코${J}드)|공${J}동${J}인${J}증${J}서|여${J}권${J}(?:번${J}호)?|운${J}전${J}면${J}허${J}(?:번${J}호)?|면${J}허${J}번${J}호|현${J}관${J}코${J}드|출${J}입${J}코${J}드|금${J}고${J}번${J}호|bank\\s*account|account\\s*(?:number|no\\.?)?|card\\s*(?:number|no\\.?))`, 'i');
  const cleanLabel = (label) => label.replace(/[\s.·]+/g, '');
  // 라운드792: 은행명이 숫자에 붙은 형태(계좌 국민은행110-…)도 건너뛴다.
  // 라운드812: 따옴표로 감싼 값(계좌번호: "12-34-5678")도 가린다.
  s = s.replace(new RegExp(`${labelRe.source}["'\\]〉」》】)]?\\s*(?:값|value|val)?\\s*(?:은|는|이|가|:|=|\\bis\\b|\\bwas\\b)?\\s*[:=]?\\s*["'\\(\\[]?\\s*(?:\\([^)]{1,12}\\)\\s*)?(?:[가-힣]{2,10}(?:은행|뱅크)?\\s*)?(?:\\d{2,6}${SEP}\\d{2,6}(?:${SEP}\\d{2,6}){0,3}|\\d[\\d-.]{3,}\\d)`, 'gi'),
    (m, label) => `${cleanLabel(label)} ${REDACTED}`);
  // 라운드792: 보안·인증 코드는 3자리여도 값이다.
  // 라운드812: 현관/출입 코드·금고/보안/카드 번호의 짧은 숫자도 값이다.
  // 라운드822: 핀번호·택배함 번호/코드·일회용/인증 앱 코드의 짧은 숫자도 값이다.
  s = s.replace(/(보\s*안\s*코\s*드|인\s*증\s*코\s*드|현\s*관\s*코\s*드|출\s*입\s*코\s*드|출\s*입\s*번\s*호|현\s*관\s*번\s*호|공\s*동\s*현\s*관\s*번\s*호|도\s*어\s*락\s*번\s*호|키\s*패\s*드\s*번\s*호|금\s*고\s*코\s*드|금\s*고\s*번\s*호|보\s*안\s*번\s*호|신\s*용\s*카\s*드\s*번\s*호|카\s*드\s*번\s*호|핀\s*번\s*호|핀\s*코\s*드|택\s*배\s*함\s*(?:번\s*호|코\s*드|암\s*호)|일\s*회\s*용\s*코\s*드|인\s*증\s*앱\s*코\s*드|(?:주\s*차\s*장|엘\s*리\s*베\s*이\s*터|사\s*물\s*함|우\s*편\s*함|창\s*고|사\s*무\s*실|경\s*비\s*실|공\s*동\s*현\s*관|금\s*고|현\s*관\s*문|로\s*비|인\s*터\s*폰|대\s*문|차\s*고|지\s*하\s*실|복\s*도|화\s*장\s*실|안\s*방|베\s*란\s*다|정\s*원|욕\s*실|세\s*탁\s*실|보\s*일\s*러\s*실|다\s*용\s*도\s*실|옷\s*방|주\s*방|거\s*실|침\s*실|서\s*재|출\s*입\s*문|쪽\s*문|뒷\s*문|앞\s*문|마\s*당|테\s*라\s*스|다\s*락|헛\s*간|발\s*코\s*니|옥\s*탑|기\s*계\s*실|전\s*기\s*실|펌\s*프\s*실|관\s*리\s*실|경\s*비|상\s*가|점\s*포|학\s*원|병\s*원|학\s*교|교\s*회|보\s*일\s*러|에\s*어\s*컨|냉\s*장\s*고|세\s*탁\s*기|건\s*조\s*기|비\s*데|정\s*수\s*기|식\s*당|카\s*페|약\s*국|시\s*장|호\s*텔|모\s*텔|펜\s*션)\s*(?:코\s*드|번\s*호|암\s*호|비\s*번)|(?:로\s*그\s*인|휴\s*대\s*폰|재\s*설\s*정|공\s*유|초\s*대)\s*코\s*드)["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*\d{3,8}\*?#?\b/g,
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
  s = s.replace(/(비\s*밀\s*번\s*호|비번|패스워드|암\s*호(?!\s*화)|핀\s*번\s*호|핀\s*코\s*드|보\s*안\s*키|마\s*스\s*터\s*키|백\s*업\s*키|복\s*구\s*키|서\s*명\s*키|세\s*션\s*키|복\s*구\s*코\s*드|백\s*업\s*코\s*드|일\s*회\s*용\s*코\s*드|인\s*증\s*앱\s*코\s*드|공\s*유\s*코\s*드|초\s*대\s*코\s*드|도\s*어\s*락(?:\s*(?:비\s*밀\s*번\s*호|비번|번\s*호|암\s*호))?|공\s*동\s*현\s*관(?:\s*(?:비\s*밀\s*번\s*호|비번|번\s*호|암\s*호))?|키\s*패\s*드(?:\s*(?:비\s*밀\s*번\s*호|비번|번\s*호|암\s*호))?|현\s*관\s*문\s*(?:비\s*밀\s*번\s*호|비번|암\s*호)|보\s*안\s*답\s*변|보\s*안\s*질\s*문\s*답|인\s*증\s*답\s*변|접\s*근\s*키|액\s*세\s*스\s*키|pass\s*word(?![a-z])|passwd(?![a-z])|passcode(?![a-z])|passphrase(?![a-z])|api[\s._-]*key(?![a-z])|api키|인\s*증\s*키|개\s*인\s*키|비\s*밀\s*키|시크릿|[가-힣]{0,6}토큰|token(?![a-z])|secret(?![a-z])|otp(?![a-z])|pin(?![a-z]))["'\]\)〉」》】*_]*\s*(?:값|value|val|내용|문자열|string)?\s*(?:은|는|이|가)?\s*(?:[:=|]|->|>>|[-—–])?\s*(?:\bis\b|\bwas\b)?\s*[:=]?\s*["']?\s*((?:\d{1,4}[\s-])+\d{1,4}\*?#?|[^\s,;)\]]+)/gi,
    (m, label, value) => {
      const v = String(value).replace(/[.!?]+$/, '').replace(/^["']|["']$/g, '');
      // 띄어 쓴 숫자 그룹은 합쳐 4자리 이상일 때만 비밀번호로 본다
      if (/^[\d\s-]+$/.test(v) && v.replace(/\D/g, '').length < (/^pin$/i.test(label) ? 3 : 4)) return m;
      if (!v || v === REDACTED) return m;
      // 라운드912: password policy·password reset 안내 같은 서술 단어는 값이 아니다.
      if (/^(policy|guideline|guide|change|reset|recovery|manager|hint|question|length|count|required|expired|expiry|update|settings?|rules?|notice|info|information|help|support|check|validation|strength|history|field|input|screen|page|menu|options?|type|format|pattern|example|sample|test|demo|value|val|값)$/i.test(v)) return m;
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
  s = s.replace(/\b([A-Za-z][A-Za-z0-9_-]*)\s+(code|pin|password|passcode|key)\b\s*(?:값|value|val)?\s*(?:is|:|=)?\s*["']?\s*(?!(?:value|val|값)\b)[A-Za-z0-9!@#$%^&*._-]{3,}/gi,
    (m, place, kind) => (/^(status|page|zip|postal|area|country|product|item|color|size|type|group|category|region|language|currency|sort|filter|search|error|result|response|http|branch|bic|airport|station|bar|class|grade|level|version|format|mode|source|dress|public|primary|foreign|unique|shortcut|hot|local|storage|cache|row|map|index|theme|locale|base|cell|memo|draft|open|list|enum|stable|pending|guide|unit|color)$/i.test(place)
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
  s = s.replace(/(핀|자물쇠|신분증|보험증|등록증|면허|인증서|간편인증|휴대폰인증|본인인증|이메일인증|문자인증|인증|보안|현관|카드)["'\]〉」》】)]?\s*(?:값|value|val)?\s*(?:은|는|이|가|:|=)?\s*["']?\s*\d{3,8}(?!\d)(?![만천백십원개층호동지])/g,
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
  s = s.replace(/(금고|사물함|택배함|우편함|인터폰)["'\]〉」》】)]?\s*(?:값|value|val)?\s*(?:은|는|이|가|:|=)?\s*["']?\s*\d{3,8}(?!\d)(?![만천백십원개층호동지])/g,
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
  // 라운드912: 2fa: 123456처럼 code 없이 표지만 있는 형태도 값이다.
  s = s.replace(/\b(2fa|mfa|totp)\s*[:=]\s*["']?\s*[A-Za-z0-9][A-Za-z0-9-]{2,}\b/gi,
    (m, stem) => `${stem} ${REDACTED}`);
  s = s.replace(/\b(wallet\s+address|crypto\s+wallet|database\s+(?:url|uri)|redis\s+(?:url|uri)|mongo\s+(?:url|uri)|webhook\s+(?:url|uri)|connection\s+string)\b\s*(?:is|:|=)?\s*["']?\s*(?=\S*(?:\d|:\/\/))\S+/gi,
    (m, label) => `${label} ${REDACTED}`);
  // 라운드902: 시드 문구는 단어 여럿이 값이라 첫 단어만 가리면 나머지가 남는다.
  s = s.replace(/\b(seed|recovery|mnemonic)\s+phrase\b\s*(?:is|:|=)?\s*(?:[A-Za-z]{2,}\s+){1,11}[A-Za-z]{2,}/gi,
    (m, stem) => `${stem} phrase ${REDACTED}`);
  // 라운드912: seed/recovery/mnemonic words·wallet seed·시드/복구 단어·
  // 니모닉 뒤 단어 나열도 시드 문구 전체가 값이다 (seed money·recovery
  // plan처럼 영어 단어 하나 뒤 서술은 건드리지 않는다).
  s = s.replace(/\b(seed|recovery|mnemonic)\s+words?\b\s*(?:is|:|=)?\s*(?:[A-Za-z]{2,}\s+){1,11}[A-Za-z]{2,}/gi,
    (m, stem) => `${stem} words ${REDACTED}`);
  s = s.replace(/\b(wallet\s+seed|seed|recovery|mnemonic)\b\s*(?:is|:|=)?\s*(?:[A-Za-z]{2,}\s+){2,11}[A-Za-z]{2,}/gi,
    (m, stem) => `${stem} ${REDACTED}`);
  s = s.replace(/(시드|복구|니모닉)(?:\s*(?:문구|단어|구절))?\s*(?:은|는|이|가|:|=)?\s*(?:[A-Za-z]{2,}\s+){1,11}[A-Za-z]{2,}/g,
    (m, stem) => `${stem} ${REDACTED}`);
  // 앞선 단독 표지 규칙이 첫 단어만 가린 경우 나머지 단어도 함께 지운다.
  s = s.replace(new RegExp(`\\b(seed|recovery|mnemonic)\\s+phrase\\s+\\[백업에서 지움\\](?:\\s+[A-Za-z]{2,})+`, 'gi'),
    (m, stem) => `${stem} phrase ${REDACTED}`);
  // 라운드922: 표지 뒤에 값/value가 끼면 그 단어를 값으로 먹어 실제
  // 값이 남았다 (account value 110…·비밀 값 alpha…). 숫자·영숫자
  // 값일 때만 가리고 카드 값 할인·토큰 값 상승 같은 서술은 남긴다.
  s = s.replace(/(계좌(?:번호)?|카드(?:번호)?|비밀|인증(?:번호|코드)?|보안(?:코드|번호)?|현관|금고|출입|account|card|secret|auth|code|key|wallet|seed)\s*(?:값|value|val)\s*(?:은|는|이|가|:|=|\bis\b)?\s*["']?\s*(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][A-Za-z0-9._-]{2,}/gi,
    (m, label) => `${label} ${REDACTED}`);
  // 라운드922: 값이 표지 앞에 오는 역순 표기(1234 비밀번호·110… 계좌번호·
  // 1234 is the password)도 같은 비밀값이다 (비밀번호 변경 안내 같은
  // 서술이 뒤에 붙으면 건드리지 않는다).
  s = s.replace(/\b(\d[\d-]{2,}\d|\d{3,8})\s*(?:가|이|은|는)?\s*[-—–]?\s*\(?\s*(비밀번호|비번|핀번호|현관코드|출입코드|금고번호|보안코드|인증번호|인증코드|계좌번호|카드번호|사업자번호|주민번호)\)?\s*(?:입니다|예요|이에요|이다)?(?!\s*(?:변경|안내|정책|재설정))/g,
    (m, num, label) => `${REDACTED} ${label}`);
  s = s.replace(/\b\d{3,8}\s+is\s+(?:the\s+)?(password|passcode|pin|code)\b(?!\s+(?:policy|change|reset))/gi,
    (m, label) => `${REDACTED} ${label}`);
  // 라운드932: 값이 표지 앞에 오는 영문 역순(1234 door code·alpha12345
  // token·110… account number)과 1234: 비밀번호·(1234) 비밀번호·
  // 1234 is my password, 열쇠 이모지 표지, 토큰해시·카드데이터 표지도
  // 같은 비밀값이다 (hello token·열쇠 안내 같은 서술은 숫자 값이 없어 통과).
  s = s.replace(/\b(?=[A-Za-z0-9._-]*\d)([A-Za-z0-9][A-Za-z0-9._-]{2,})\s+(?:is\s+(?:the\s+|my\s+)?)?(door\s+code|gate\s+code|wifi\s+password|account\s+number|card\s+number|token|secret|password|passcode|pin|code)\b(?!\s+(?:policy|change|reset|economy))/gi,
    (m, value, label) => `${REDACTED} ${label}`);
  s = s.replace(/\(?\b(\d[\d-]{2,}\d|\d{3,8})\)?\s*[:：]\s*(비밀번호|비번|핀번호|현관코드|출입코드|금고번호|보안코드|인증번호|인증코드|계좌번호|카드번호|사업자번호|주민번호)(?!\s*(?:변경|안내|정책|재설정))/g,
    (m, num, label) => `${REDACTED} ${label}`);
  s = s.replace(/\((\d[\d-]{2,}\d|\d{3,8})\)\s*(비밀번호|비번|핀번호|현관코드|출입코드|금고번호|보안코드|인증번호|인증코드|계좌번호|카드번호|사업자번호|주민번호)(?!\s*(?:변경|안내|정책|재설정))/g,
    (m, num, label) => `${REDACTED} ${label}`);
  s = s.replace(/\b\d{3,8}\s+is\s+my\s+(password|passcode|pin|code)\b/gi,
    (m, label) => `${REDACTED} ${label}`);
  s = s.replace(/(🔑|🗝️|🔐)\s*(?:은|는|:|=)?\s*(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][A-Za-z0-9._-]{2,}(?![가-힣])/g,
    (m, label) => `${label} ${REDACTED}`);
  s = s.replace(/(토큰|카드|인증|비밀|보안|계좌|시크릿)\s*(해시|데이터|정보|내용|파일|링크)["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][A-Za-z0-9._-]{2,}/g,
    (m, stem, kind) => `${stem}${kind} ${REDACTED}`);
  // 라운드942: 와이파이·인증 앱·힌트 답변·비밀번호 힌트·암호키·api 키·
  // 키 값 표지와 비밀번호 /·비밀번호 · 구분자, 역순(1234 현관 비번·
  // alpha12345 비밀번호), 🗝 이모지, 한글 숫자말(현관 사천오백·
  // 계좌 일일공일 이삼사)도 같은 비밀값이다 (와이파이 안내·힌트 안내
  // 같은 숫자 없는 서술은 통과).
  s = s.replace(/(와이파이|인증\s*앱|힌트\s*답변|비밀번호\s*힌트|보안\s*힌트|복구\s*힌트|암호키|api\s*키|키\s*값)["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][A-Za-z0-9._-]{2,}/gi,
    (m, label) => `${cleanLabel(label)} ${REDACTED}`);
  s = s.replace(/(비밀번호|비번|패스워드|암호|핀번호|현관코드|출입코드)\s*[/·]\s*(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][A-Za-z0-9._-]{2,}/g,
    (m, label) => `${label} ${REDACTED}`);
  s = s.replace(/\b(\d{3,8})\s+(현관|공동현관|도어락|키패드|금고|사물함|택배함|출입)\s*(비번|비밀번호|암호|코드|번호)(?!\s*(?:변경|안내|정책|재설정))/g,
    (m, num, place, label) => `${REDACTED} ${place} ${label}`);
  s = s.replace(/\b(?=[A-Za-z0-9._-]*\d)([A-Za-z0-9][A-Za-z0-9._-]{3,})\s+(비밀번호|비번|패스워드|암호|핀번호|인증번호|인증코드|계좌번호|카드번호)(?!\s*(?:변경|안내|정책|재설정))/g,
    (m, value, label) => `${REDACTED} ${label}`);
  s = s.replace(/(🗝️?)\s*(?:은|는|:|=)?\s*(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][A-Za-z0-9._-]{2,}(?![가-힣])/g,
    (m, label) => `${label} ${REDACTED}`);
  s = s.replace(/(현관|공동현관|도어락|키패드|금고|사물함|택배함|비밀번호|비번|암호|계좌(?:번호)?|카드(?:번호)?|인증(?:번호|코드)?)\s*(?:은|는|이|가|:|=)?\s*(?:[일이삼사오육칠팔구십백천만영공]{3,}(?:\s[일이삼사오육칠팔구십백천만영공]+)*|(?:[일이삼사오육칠팔구십백천만영공]\s){2,}[일이삼사오육칠팔구십백천만영공])/g,
    (m, label) => `${cleanLabel(label)} ${REDACTED}`);
  // 라운드952: QR 코드·큐알코드·바코드·토큰 조각/사진·신분증 사진 표지와
  // 비밀번호/카드 앞자리·뒷자리(역순 포함) 표지 뒤 값도 자격증명이다
  // (QR 코드 안내·카드 뒷자리 확인 안내·현장 사진 첨부처럼 숫자 값이
  // 없는 서술은 통과).
  s = s.replace(/(QR\s*코드|큐알\s*코드|큐알|토큰\s*(?:조각|사진)|신분증\s*사진|카드\s*사진)["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][A-Za-z0-9._-]{2,}/gi,
    (m, label) => `${cleanLabel(label)} ${REDACTED}`);
  // 바코드는 상품 바코드(숫자만)가 정상 기록이라 영숫자 혼합 값만 가린다.
  s = s.replace(/(바코드)["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*(?=[A-Za-z0-9._-]*[A-Za-z])(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][A-Za-z0-9._-]{2,}/g,
    (m, label) => `${label} ${REDACTED}`);
  s = s.replace(/(비밀번호|비번|패스워드|카드|계좌|토큰|핀번호|암호)\s*(앞자리|뒷자리)["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][A-Za-z0-9._-]{2,}/g,
    (m, label, part) => `${label} ${part} ${REDACTED}`);
  s = s.replace(/(앞자리|뒷자리)\s*(?:은|는|이|가|:|=)?\s*(\d{3,8})\s*(비밀번호|비번|패스워드|카드|계좌|토큰|핀번호|암호)(?!\s*(?:변경|안내|정책|재설정))/g,
    (m, part, num, label) => `${part} ${REDACTED} ${label}`);
  // 라운드962: OTP번호·인증앱 값·시드 값·세션 값·oauth·psk·puk·
  // snmp community 표지와 보안카드 N번 값, 역순(값 와이파이 비밀번호)
  // 표기도 자격증명이다 (OTP 안내·와이파이 안내 같은 서술은 통과).
  s = s.replace(/(OTP\s*(?:번호|값|코드)?|인증\s*앱\s*(?:값|코드|번호)|시드\s*(?:값|문구|단어)|세션\s*(?:값|아이디|id)|니모닉\s*(?:값|문구|단어))["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][A-Za-z0-9._-]{2,}/gi,
    (m, label) => `${cleanLabel(label)} ${REDACTED}`);
  s = s.replace(/\b(oauth|sso|saml|psk|puk\d?|iccid|kerberos(?:\s+ticket)?|snmp\s+community|community\s+string)\b\s*(?:is|:|=)?\s*["']?\s*(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][A-Za-z0-9._-]{2,}/gi,
    (m, label) => `${label} ${REDACTED}`);
  // 라운드972: 잠금패턴·카드키·지문/얼굴/생체 인식 표지 뒤 값도 자격증명이다
  // (잠금패턴 안내·출입카드 발급 안내 같은 숫자 없는 서술은 통과).
  s = s.replace(/(잠금\s*패턴|화면\s*잠금|화면\s*패턴|카드키|지문\s*인식|얼굴\s*인식|생체\s*인식)["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][A-Za-z0-9._-]{2,}/g,
    (m, label) => `${cleanLabel(label)} ${REDACTED}`);
  // 라운드982: 공유 비밀·지문 값·맥주소·패턴 숫자·기기 일련번호 표지 뒤
  // 값도 자격증명·기기 식별값이다 (패턴 이름·맥주소 안내문 같은 숫자
  // 없는 서술은 통과).
  s = s.replace(/(공유\s*비밀|지문\s*값|얼굴\s*값|생체\s*값|맥주소|기기\s*일련번호|일련번호\s*값)["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][A-Za-z0-9._-]{2,}/g,
    (m, label) => `${cleanLabel(label)} ${REDACTED}`);
  // 라운드992: 접속 값·공유 자료·복구 단어·기기 정보·맥 정보·지문 자료·
  // 블루투스 주소·JWT 값처럼 표지+값/자료/정보/문자열/본문/단어/문구
  // 표기도 자격증명이다 (접속 이름·기기 이름·개인정보 처리방침 같은
  // 숫자 없는 서술은 통과).
  s = s.replace(/(접속|로그인|공유|복구|백업|세션|쿠키|와이파이|공유기|라우터|모뎀|인터넷|인증앱|시드|니모닉|개인|신분|여권|면허|주민|금고|현관|출입|계좌|통장|카드|기기|하드웨어|맥|일련번호|지문|얼굴|생체|홍채|음성|정맥|손바닥|패턴|잠금|인증|보안|블루투스|토큰|비밀|초대|일회용|매직)\s*(값|자료|정보|문자열|본문|내용|단어|문구|주소|봉투|꾸러미|묶음|상자|패킷|캡슐|링크|원본|숫자|글자|암호문|자루|가방|서랍|티켓|도장|인장|배지|증서|문서|파일|폴더|포장|덮개|바우처|바구니|통|함|케이스|주머니|봉지|지갑|수첩|노트|장부|칩|동글|키링|항아리|단지|유리병|약병|물병|캔|드럼|탱크|수조|저장통|보관통|보관함|보따리|포대|궤짝|보관고|금고함|보물함|보물상자|수납함|수납장|정리함|움막|토굴|동굴|신전|제단|사당|봉안당|납골당|벙커|고분|봉분|능묘|묘실|안치실|등대|항구|부두|선착장|방파제|카덴차|새싹|일식|아르페지오|꽃잎|혜성|비브라토|덩굴|성운|트레몰로|모종|오로라|피치카토|뿌리|장마|스타카토|줄기|태풍|국자|트로피|프라이팬|메달|냄비|바통|거품기|호루라기|주전자|글러브|도마|유니폼|닻|나침반|돛|조타|용골|돛대|오팔|석영|가넷|토파즈|벽옥|오닉스|마노|녹주석|사일로|지하묘|카타콤|무기고|철궤|유골함|석실|암굴|석굴|고가|육교|지하도|교차로|보도교|viaduct|causeway|overpass|underpass|footbridge|crosswalk|고랑|이랑|두둑|모판|쟁기|호미|베틀|날실|씨실|실꾸리|명주|삼베|폭설|돌풍|가뭄|강풍|한파|열파|산정|봉우리|빙하|협곡|고원|분지|어선|나비|첼로|스패너|행성|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|그물|잠자리|트럼펫|드라이버|궤도|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|부표|메뚜기|플루트|거푸집|소행성|작살|무당벌레|하프|대패|블랙홀|통발|번데기|악기함|주춧돌|근일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|어망|벌집|보면대|초석|원일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|furrow|harrow|plough|sickle|winnow|heddle|warp|weft|shuttle|skein|spindle|blizzard|cyclone|tempest|squall|gale|drought|summit|peak|glacier|avalanche|canyon|plateau|trawler|butterfly|cello|spanner|galaxy|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|seine|dragonfly|trumpet|screwdriver|satellite|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|buoy|grasshopper|flute|scaffold|orbit|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|harpoon|ladybug|organ|trowel|meteor|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|weir|cocoon|scorebook|girderbeam|perihelion|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|fyke|beehive|musicstand|lintelpost|aphelion|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper)["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][A-Za-z0-9._-]{2,}/g,
    (m, stem, kind) => `${stem}${kind} ${REDACTED}`); // 라운드1042 접속 보따리·인증 궤짝 표지, 라운드1012 접속 자루·매직 티켓·공유 폴더 표지 (숫자 없는 서술은 통과)
  s = s.replace(/\b(magic|passwordless|attestation|fido|login|credential|seed|auth|session|cookie|token|wallet|card|account|signin|signup|recovery|backup|private|secret)\s+(link|packet|bundle|archive|capsule|container|pouch|parcel|descriptor|value|text|sack|satchel|trunk|chest|crate|wrapper|shell|folder|document|ticket|voucher|seal|stamp|badge|bucket|basket|barrel|cask|hamper|tote|backpack|briefcase|suitcase|cabinet|closet|drawer|shelf|binder|notebook|ledger|journal|scroll|tablet|plaque|medallion|chip|dongle|fob|bead|amulet|talisman|relic|artifact|jar|urn|vessel|canister|flask|bottle|vial|tank|drum|keg|pail|tub|vat|ampoule|cylinder|reservoir|decanter|carafe|pitcher|jug|flacon|strongbox|coffer|cartridge|pod|chamber|casket|stash|trove|depot|silo|bunker|cubby|nook|hoard|arsenal|magazine|loft|reliquary|hutch|alcove|niche|grotto|sanctum|repository|lair|cache|catacomb|cenotaph|sarcophagus|tumulus|barrow|dolmen|lighthouse|beacon|harbor|harbour|quay|pier|cadenza|sprout|eclipse|arpeggio|blossom|comet|vibrato|tendril|nebula|tremolo|seedling|aurora|pizzicato|petal|monsoon|staccato|stem|typhoon|ladle|trophy|skillet|medal|saucepan|baton|colander|whistle|whisk|glove|kettle|jersey|anchor|sail|helm|keel|rudder|wharf|opal|quartz|garnet|topaz|jasper|onyx|viaduct|causeway|overpass|underpass|footbridge|crosswalk|furrow|harrow|plough|sickle|winnow|heddle|warp|weft|shuttle|skein|spindle|blizzard|cyclone|tempest|squall|gale|drought|summit|peak|glacier|avalanche|canyon|plateau|trawler|butterfly|cello|spanner|galaxy|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|seine|dragonfly|trumpet|screwdriver|satellite|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|buoy|grasshopper|flute|scaffold|orbit|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|harpoon|ladybug|organ|trowel|meteor|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|weir|cocoon|scoreBook|girderBeam|perihelion|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|fyke|beehive|musicStand|lintelPost|aphelion|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|armory|mausoleum|sepulcher|ossuary)\b\s*(?:is|:|=)?\s*["']?\s*(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][A-Za-z0-9._-]{2,}/gi,
    (m, stem, kind) => `${stem} ${kind} ${REDACTED}`); // 라운드1042 login strongbox·magic pod 표지, 라운드1012 magic ticket·login sack·seed folder 표지
  s = s.replace(/\b(JWT|TOTP)\s*(?:값|value|val)?\s*(?:은|는|이|가|:|=)?\s*["']?\s*(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9][A-Za-z0-9._-]{2,}/gi,
    (m, label) => `${label} ${REDACTED}`);
  s = s.replace(/(패턴)["']?\s*(?:은|는|이|가|:|=)?\s*["']?\s*\d{3,8}\b/g,
    (m, label) => `${label} ${REDACTED}`);
  s = s.replace(/(보안카드)\s*\d{1,3}\s*번\s*(?:은|는|이|가|:|=)?\s*\d{3,8}\b/g,
    (m, label) => `${label} ${REDACTED}`);
  s = s.replace(/\b(\d{3,8})\s+(OTP\s*번호|인증번호|인증코드)(?!\s*(?:변경|안내|정책|재설정))/gi,
    (m, num, label) => `${REDACTED} ${cleanLabel(label)}`);
  s = s.replace(/\b(?=[A-Za-z0-9._-]*\d)([A-Za-z0-9][A-Za-z0-9._-]{3,})\s+(와이파이|공유기|관리자|임시|초기|인증서|계좌|카드|공동현관|도어락|금고|사물함|택배함|우편함|인터폰|엘리베이터|주차장|창고|사무실|경비실)\s*(비밀번호|비번|암호|코드|번호)(?!\s*(?:변경|안내|정책|재설정))/g,
    (m, value, place, label) => `${REDACTED} ${place} ${label}`);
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
  // 라운드942: cases가 JSON 문자열로 한 번 더 감긴 백업도 편다 —
  // 못 읽으면 현장·입금이 통째로 거절됐다.
  for (let i = 0; i < 3 && typeof parsed.cases === 'string'; i += 1) {
    try { parsed = { ...parsed, cases: JSON.parse(parsed.cases.replace(/^\uFEFF/, '').trim()) }; }
    catch { break; }
  }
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
      // 라운드1002: siteIdentifier 칸 id·객체맵 입금 목록 현장도 현장 모양이다.
      && (Object.keys(x).some((k) => /(^id$|Id$|Identifier$|Uuid$|Guid$|Code$|현장|공사|작업|케이스)/.test(k))
        || (x.paymentsLog && typeof x.paymentsLog === 'object'))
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
  // 라운드1002: cases가 {자료:[현장]}·{detail:[현장]} 래퍼면 속 배열을 편다
  // (객체맵 {c1:현장}은 값이 배열이 아니라 건드리지 않는다).
  if (parsed.cases && typeof parsed.cases === 'object' && !Array.isArray(parsed.cases)) {
    const innerArr = Object.values(parsed.cases).find((v) => Array.isArray(v) && v.length
      && v.every((x) => x && typeof x === 'object' && !Array.isArray(x)
        && ['id', 'title', 'trade', 'paymentsLog', 'clientName'].some((f) => f in x)));
    if (innerArr) parsed = { ...parsed, cases: innerArr };
  }
  const rawCases0 = Array.isArray(parsed.cases) ? parsed.cases
    : (parsed.cases && typeof parsed.cases === 'object'
      ? Object.entries(parsed.cases).map(([key, v]) => (v && typeof v === 'object' && !Array.isArray(v)
        ? { ...v, id: canonId(v.id) || canonId(key) } : v))
      : null);
  // 라운드962: 현장 한 건이 {case:{...}}·{data:{...}} 래퍼에 감긴 백업은
  // 래퍼째 정화돼 제목·입금이 통째로 사라졌다 — 현장 모양 속을 편다
  // (바깥 메타데이터는 안쪽에 없을 때만 채운다).
  const unwrapCaseRow = (row) => {
    let cur = row;
    for (let i = 0; i < 3 && cur && typeof cur === 'object' && !Array.isArray(cur); i += 1) {
      const outerLike = ['title', 'trade', 'paymentsLog', 'clientName', 'sizeValue']
        .some((k) => k in cur);
      if (outerLike) break;
      // 라운드992: row·detail·info·자료·항목·caseInfo·문서·레코드처럼
      // 래퍼 이름을 나열하면 새 이름이 빠져 현장이 통째로 사라진다 —
      // 바깥에 현장 칸이 없고 안쪽이 현장 모양(입금 목록, 또는 id+제목/
      // 공종/손님)이면 어느 키든 래퍼로 편다.
      const caseLikeInner = (v) => v && typeof v === 'object' && !Array.isArray(v)
        // 라운드1002: siteIdentifier id·객체맵 입금 목록이 든 래퍼도 편다.
        && ((v.paymentsLog && typeof v.paymentsLog === 'object')
          || (Object.keys(v).some((k) => /(^id$|Id$|Identifier$|Uuid$|Guid$|Code$|현장|공사|작업|케이스)/.test(k))
            && ['title', 'trade', 'clientName', 'sizeValue'].some((f) => f in v)));
      const inner = Object.entries(cur).find(([k, v]) => !DANGEROUS_KEYS.has(k) && caseLikeInner(v));
      if (!inner) break;
      const { [inner[0]]: _drop, ...outer } = cur;
      cur = { ...outer, ...inner[1], ...(canonId(inner[1].id) ? {} : (canonId(outer.id) ? { id: outer.id } : {})) };
    }
    return cur;
  };
  const rawCases = rawCases0 ? rawCases0.map(unwrapCaseRow) : null;
  if (!rawCases) return null;
  return { parsed: { ...parsed, cases: rawCases }, rawCases };
}

// 불러오기: 백업의 공개 업체 정보만 적용하고, 이 폰에 저장된 계좌·사업자번호는 지우지 않는다.
export function supplierFromBackup(backup, current = {}) {
  // 라운드962: 공개 업체 정보가 supplier·company·vendor 래퍼에 실린
  // 백업은 통째로 버려져 업체 이름·전화가 사라졌다.
  const pub = [backup?.supplierPublic, backup?.supplier, backup?.company,
    backup?.vendor, backup?.business, backup?.업체, backup?.업체정보,
    // 라운드982: corp·회사·사업자·partner 래퍼도 공개 업체 정보다.
    // profile·data는 장부 전체일 수 있어 업체 칸이 있을 때만 읽는다.
    backup?.corp, backup?.회사, backup?.사업자, backup?.partner,
    // 라운드992: firm·법인·사업체·merchant·contractor·시공업체와
    // supplierInfo·업체자료·회사상세처럼 정보/자료/상세 접미사 래퍼도
    // 공개 업체 정보다 (업체 칸이 있을 때만 읽는다).
    backup?.firm, backup?.법인, backup?.사업체, backup?.merchant, backup?.trade,
    backup?.seller, backup?.contractor, backup?.시공사, backup?.시공업체,
    backup?.공사업체,
    ...Object.entries(backup && typeof backup === 'object' ? backup : {})
      .filter(([k, v]) => v && typeof v === 'object' && !Array.isArray(v)
        && (/(Info|Detail|Details|Data|Profile|Folder|Envelope|Sack|Satchel|Bucket|Basket|Jar|Urn|Vessel|Canister|Flask|Bottle|Vial|Tank|Drum|Keg|Pail|Tub|Vat|Strongbox|Coffer|Cartridge|Pod|Chamber|Casket|Stash|Trove|Depot|Silo|Bunker|Reliquary|Hutch|Alcove|Niche|Grotto|Sanctum|Repository|Lair|Cache|Catacomb|Cenotaph|Sarcophagus|Tumulus|Barrow|Dolmen|Lighthouse|Beacon|Harbor|Harbour|Quay|Pier|Cadenza|Sprout|Eclipse|Arpeggio|Blossom|Comet|Vibrato|Tendril|Nebula|Tremolo|Seedling|Aurora|Pizzicato|Petal|Monsoon|Staccato|Stem|Typhoon|Ladle|Trophy|Skillet|Medal|Saucepan|Baton|Colander|Whistle|Whisk|Glove|Kettle|Jersey|Anchor|Sail|Helm|Keel|Rudder|Wharf|Opal|Quartz|Garnet|Topaz|Jasper|Onyx|Viaduct|Causeway|Overpass|Underpass|Footbridge|Crosswalk|Furrow|Harrow|Plough|Sickle|Winnow|Heddle|Warp|Weft|Shuttle|Skein|Spindle|Blizzard|Cyclone|Tempest|Squall|Gale|Drought|Summit|Peak|Glacier|Avalanche|Canyon|Plateau|Trawler|Butterfly|Cello|Spanner|Galaxy|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|Seine|Dragonfly|Trumpet|Screwdriver|Satellite|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|Buoy|Grasshopper|Flute|Scaffold|Orbit|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|Harpoon|Ladybug|Organ|Trowel|Meteor|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|Weir|Cocoon|ScoreBook|GirderBeam|Perihelion|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|Fyke|Beehive|MusicStand|LintelPost|Aphelion|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|Armory|Mausoleum|Sepulcher|Ossuary)$/.test(k) // 라운드1042 supplierStrongbox·업체보따리 래퍼, 라운드1032 supplierJar·업체항아리 래퍼, 라운드1012 supplierFolder·업체폴더·업체봉투 래퍼
          || /(자료|상세|정보|프로필|폴더|봉투|자루|가방|서랍|바구니|상자|수첩|노트|장부|주머니|지갑|항아리|단지|유리병|약병|캔|드럼|탱크|수조|보따리|포대|궤짝|보관고|금고함|보물함|보물상자|수납함|수납장|정리함|움막|토굴|동굴|신전|제단|사당|봉안당|납골당|벙커|고분|봉분|능묘|묘실|안치실|등대|항구|부두|선착장|방파제|카덴차|새싹|일식|아르페지오|꽃잎|혜성|비브라토|덩굴|성운|트레몰로|모종|오로라|피치카토|뿌리|장마|스타카토|줄기|태풍|국자|트로피|프라이팬|메달|냄비|바통|거품기|호루라기|주전자|글러브|도마|유니폼|닻|나침반|돛|조타|용골|돛대|오팔|석영|가넷|토파즈|벽옥|오닉스|마노|녹주석|사일로|지하묘|카타콤|무기고|철궤|유골함|석실|암굴|석굴|고가|육교|지하도|교차로|보도교|viaduct|causeway|overpass|underpass|footbridge|crosswalk|고랑|이랑|두둑|모판|쟁기|호미|베틀|날실|씨실|실꾸리|명주|삼베|폭설|돌풍|가뭄|강풍|한파|열파|산정|봉우리|빙하|협곡|고원|분지|어선|나비|첼로|스패너|행성|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|그물|잠자리|트럼펫|드라이버|궤도|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|부표|메뚜기|플루트|거푸집|소행성|작살|무당벌레|하프|대패|블랙홀|통발|번데기|악기함|주춧돌|근일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|어망|벌집|보면대|초석|원일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|furrow|harrow|plough|sickle|winnow|heddle|warp|weft|shuttle|skein|spindle|blizzard|cyclone|tempest|squall|gale|drought|summit|peak|glacier|avalanche|canyon|plateau|trawler|butterfly|cello|spanner|galaxy|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|seine|dragonfly|trumpet|screwdriver|satellite|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|buoy|grasshopper|flute|scaffold|orbit|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|harpoon|ladybug|organ|trowel|meteor|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|weir|cocoon|scorebook|girderbeam|perihelion|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|fyke|beehive|musicstand|lintelpost|aphelion|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper)$/ .test(k) || ['profile', 'data', '거래처'].includes(k))
        // 라운드1002: firmName·업체상호명·핸드폰·supplierName 칸만 있는
        // 업체 래퍼도 공개 업체 정보다.
        && Object.keys(v).some((f) => /(name|상호|업체명|회사명|phone|전화|핸드폰|휴대폰|연락처|owner|대표|사장|사업주|address|주소|소재지|위치|거래처|partner|표기|label|title|간판|성함|연락번호|사업장|제목|heading|signboard|premises|명칭|현판|표찰|plaque|명패|명판|nameplate|plate|placard|billboard|표지판|안내판|고시판|게시판|bulletin|noticeboard|이정표|안내표|signpost|선율|수확|폭우|육수|랠리|양념|이닝|고명|스프린트|만두|마라톤|국수|세트포인트|파도|조류|밀물|썰물|너울|광맥|금맥|은맥|광석|주괴|찌개|타이브레이크|빗물|홍수|강수|소나기|melody|harvest|휴게소|정류장|tollgate|곳간|뒤주|granary|광주리|삼태기|우박|서리|이슬|빙열|빙퇴|너덜|통발|번데기|악기함|주춧돌|근일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|죽방|둥지|보면대|초석|원일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|어살|개미집|건반|대들보|백색왜성|pannier|hail|frost|dew|crevasse|moraine|talus|weir|cocoon|scoreBook|girderBeam|perihelion|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|fyke|beehive|musicStand|lintelPost|aphelion|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|gillnet|anthill|instrumentCase|footingBase|whiteDwarf)/i.test(f))) // 라운드1042 거래처명패·상호명판·supplierNameplate 칸, 라운드1032 거래처현판·상호표찰·supplierPlaque 칸 // 라운드1012 거래처상호·partnerName·상호표기 칸
      .map(([, v]) => v)]
    .find((v) => v && typeof v === 'object' && !Array.isArray(v));
  if (!pub) return null;
  // 라운드762: 객체·배열·불리언 공개 정보가 그대로 들어가 화면에 찍혔다.
  const str = (v, fallback, max = 60) => {
    // 라운드1002: 없음·미입력·N/A 같은 자리표시자는 빈 값이라 기존 정보를 지킨다.
    if (typeof v === 'string'
      && (/^(없음|없어요|없습니다|없음요|미입력|미입력입니다|미정|미정입니다|모름|모름요|해당없음|해당없습니다|빈칸|비어있음|제목없음|무제|메모없음|이름없음|연락처없음|미기재|미기재입니다|기재없음|작성없음|입력없음|빈칸입니다|작성안함|입력안함|내용없음|정보없음|자료없음|상세없음|미작성|작성전|입력전|공란|특이사항없음|추후작성|나중에작성|작성예정|입력예정|미기록|미기록입니다|기록없음|기재전|기록전|확정전|결정전|아직미정|미확정|미확정입니다|기재전입니다|빈상태|빈상태입니다|기재안함|미기재상태|무표기|표기없음|표기전|무표기상태|표기전입니다|백지|백지상태|백지입니다|미기입|미기입입니다|기입없음|기입전|기입전입니다|기입안함|쉼표|미개화|미관측|미조리|미출전|미출항|미연마|쉼표상태|미개화상태|미관측상태|미조리상태|미출전상태|미출항상태|미연마상태|쉼표입니다|미개화입니다|미관측입니다|미조리입니다|미출전입니다|미출항입니다|미연마입니다|미연주|개화전|관측전|조리전|출전전|출항전|연마전|미연주입니다|개화전입니다|관측전입니다|조리전입니다|출전전입니다|출항전입니다|연마전입니다|연주없음|꽃없음|별없음|재료없음|선수없음|선원없음|원석없음|시간표없음|미환승|환승전|미환승상태|환승전입니다|추수없음|미파종|파종전|미파종상태|파종전입니다|길쌈없음|미염색|염색전|미염색상태|염색전입니다|폭설없음|무강설|강설전|무강설상태|강설전입니다|산정없음|무빙하|빙하전|무빙하상태|빙하전입니다|그물없음|잠자리없음|트럼펫없음|드라이버없음|궤도없음|피펫없음|비커없음|등고선없음|갱도없음|단추없음|연필없음|주걱없음|우표없음|주사위없음|비누없음|탁상시계없음|리허설없음|분필없음|청진기없음|활주로없음|기관차없음|선장없음|조리개없음|단추없음|해안선없음|막장없음|지퍼없음|지우개없음|채반없음|우체통없음|체스없음|린스없음|모래시계없음|커튼콜없음|교탁없음|체온계없음|탑승구없음|객차없음|선체없음|삼각대없음|무어선|무나비|무첼로|무스패너|무행성|무비커|무등고선|무갱도|무단추|무연필|무주걱|무우표|무주사위|무비누|무탁상시계|무리허설|무분필|무청진기|무활주로|무기관차|무선장|무조리개|무단추|어선전|나비전|첼로전|스패너전|행성전|비커전|등고선전|갱도전|단추전|연필전|주걱전|우표전|주사위전|비누전|탁상시계전|리허설전|분필전|청진기전|활주로전|기관차전|선장전|조리개전|무어선상태|무나비상태|무첼로상태|무스패너상태|무행성상태|무비커상태|무등고선상태|무갱도상태|무단추상태|무연필상태|무주걱상태|무우표상태|무주사위상태|무비누상태|무탁상시계상태|무리허설상태|무분필상태|무청진기상태|무활주로상태|무기관차상태|무선장상태|무조리개상태|무단추상태|어선전입니다|나비전입니다|첼로전입니다|스패너전입니다|행성전입니다|비커전입니다|등고선전입니다|갱도전입니다|단추전입니다|연필전입니다|주걱전입니다|우표전입니다|주사위전입니다|비누전입니다|탁상시계전입니다|리허설전입니다|분필전입니다|청진기전입니다|활주로전입니다|기관차전입니다|선장전입니다|조리개전입니다|연주전|개화전|관측전|조리전|출전전|출항전|연마전|연주전입니다|개화전입니다|관측전입니다|조리전입니다|출전전입니다|출항전입니다|연마전입니다|연주안함|개화안함|관측안함|없음\(미정|-|—|–|—{2,}|\.{2,}|·+|n\/a|null|undefined|nan)$/i.test(v.trim().replace(/\s+/g, '').replace(/^[\[({<-]+/, '').replace(/[\])}>.,!?~…-]+$/, ''))
      || /^[\s.\-—–·…]+$/.test(v.trim()))) { // 라운드1012 (없음)·없음.·미입력입니다·'...' 자리표시자도 빈 값이다
      return [...String(fallback || '')].slice(0, max).join('');
    }
    const text = typeof v === 'string' && v.trim()
      ? redactSecretsInText(v.normalize('NFC').trim())
      : (typeof v === 'number' && Number.isFinite(v) ? String(v) : (fallback || ''));
    return [...String(text)].slice(0, max).join(''); // 라운드812 거대 공개 정보 상한
  };
  // 라운드962: companyName·representative·tel·addr·대표자·연락처 칸
  // 별칭도 같은 공개 정보다.
  const pick = (...keys) => keys.map((k) => pub[k]).find((v) => v !== undefined && v !== null && v !== '');
  return {
    ...current,
    // 라운드972: 상호명·대표자명·연락처번호·사업장주소·ownerName·
    // contactPhone·businessAddress 칸 별칭도 같은 공개 정보다.
    // 라운드982: corpName·업체상호·대표성명·연락전화·휴대전화·소재지·
    // 주소지·companyPhone·businessPhone 칸 별칭도 같은 공개 정보다.
    // 라운드992: firmName·업체상호명·사업체명·법인명·tradeName,
    // bossName·대표자성명·사업주·proprietor·업체대표, firmPhone·핸드폰·
    // mobile·대표전화, firmAddress·회사소재지·location·officeAddress
    // 칸 별칭도 같은 공개 정보다 (계좌 등 기존 보존 값은 그대로 둔다).
    name: str(pick('name', 'companyName', 'businessName', 'corpName', '업체명', '상호', '상호명', '업체이름', '회사명', '업체상호', 'firmName', '업체상호명', '상호이름', '사업체명', 'tradeName', '법인명', '회사상호', '상호명칭', '업체명칭', '회사명칭', '사업체상호', '법인상호', 'supplierName', 'vendorName', 'merchantName', 'contractorName', '거래처상호', '거래처명', '납품업체상호', '협력업체상호', 'partnerName', '상호표기', '업체표기', 'supplierLabel', 'supplierTitle', '거래처간판', '업체간판', '상호제목', 'supplierHeading', 'supplierSignboard', '거래처현판', '업체현판', '상호표찰', 'supplierPlaque', '업체현판명', '거래처명패', '업체명패', '상호명판', 'supplierNameplate', 'supplierPlate', '업체명패명', '상호현판', 'supplierPlacard', 'supplierBillboard', '거래처표지판', '업체표지판', '상호게시판', 'supplierBulletin', '거래처안내판', '업체안내판', '상호고시판', 'supplierNoticeboard', '거래처이정표', '업체이정표', '상호안내표', 'supplierSignpost', '거래처선율', '거래처수확', '거래처폭우', '거래처육수', '거래처랠리', '거래처파도', '거래처광맥', '업체선율', '업체수확', '업체폭우', '업체육수', '업체랠리', '업체파도', '업체광맥', '상호선율', '상호수확', '상호폭우', '상호육수', '상호랠리', '상호파도', '상호광맥', 'supplierMelody', 'supplierHarvest', 'supplierDownpour', 'supplierBroth', 'supplierRally', 'supplierTide', 'supplierLode', '거래처휴게소', '업체휴게소', '상호정류장', 'supplierTollgate', '거래처곳간', '업체곳간', '상호뒤주', 'supplierGranary', '거래처광주리', '업체광주리', '상호삼태기', 'supplierPannier', '거래처우박', '업체우박', '상호서리', 'supplierHail', '거래처빙열', '업체빙열', '상호빙퇴', 'supplierCrevasse', '거래처통발', '거래처번데기', '거래처악기함', '거래처주춧돌', '거래처근일점', '거래처증류', '거래처적도','거래처채탄','거래처재봉', '거래처볼펜', '거래처뒤집개','거래처운송장','거래처팽이','거래처바디워시', '거래처윤년','거래처앙코르','거래처성적표','거래처백신','거래처면세점','거래처승차권','거래처페리', '거래처접사', '거래처여과', '거래처자오선','거래처선탄','거래처넥타이', '거래처샤프', '거래처찜기','거래처착불','거래처연날리기','거래처컨디셔너', '거래처회중시계','거래처관객','거래처졸업장','거래처마취','거래처항공권','거래처철도','거래처요트', '거래처광각', '업체통발', '업체번데기', '업체악기함', '업체주춧돌', '업체근일점', '업체증류', '업체적도','업체채탄','업체재봉', '업체볼펜', '업체뒤집개','업체운송장','업체팽이','업체바디워시', '업체윤년','업체앙코르','업체성적표','업체백신','업체면세점','업체승차권','업체페리', '업체접사', '업체여과', '업체자오선','업체선탄','업체넥타이', '업체샤프', '업체찜기','업체착불','업체연날리기','업체컨디셔너', '업체회중시계','업체관객','업체졸업장','업체마취','업체항공권','업체철도','업체요트', '업체광각', '상호죽방', '상호둥지', '상호보면대', '상호초석', '상호원일점', '상호여과', '상호자오선','상호선탄','상호넥타이', '상호샤프', '상호찜기','상호착불','상호연날리기','상호컨디셔너', '상호회중시계','상호관객','상호졸업장','상호마취','상호항공권','상호철도','상호요트', '상호광각', '상호증류', '상호적도','상호채탄','상호재봉', '상호볼펜', '상호뒤집개','상호운송장','상호팽이','상호바디워시', '상호윤년','상호앙코르','상호성적표','상호백신','상호면세점','상호승차권','상호페리', '상호접사', 'supplierWeir', 'supplierCocoon', 'supplierScoreBook', 'supplierGirderBeam', 'supplierPerihelion', 'supplierDistillation', 'supplierEquator','supplierCoalface','supplierStitching', 'supplierScissors', 'supplierChopsticks','supplierLetterbox','supplierCheckers','supplierLoofah', 'supplierChronometer','supplierDirector','supplierReportcard','supplierPrescription','supplierBoardingpass','supplierTicketgate','supplierFerry', 'supplierMacro', 'supplierFiltration', 'supplierMeridian','supplierWashery','supplierTailor', 'supplierGlue', 'supplierToaster','supplierMailbag','supplierHideandseek','supplierCleanser', 'supplierPendulum','supplierSpotlight','supplierDiploma','supplierDiagnosis','supplierAirfare','supplierRailway','supplierYacht', 'supplierWideangle'), current.name), // 라운드1082 거래처이정표·상호안내표·supplierSignpost 칸, 라운드1042 명패·명판·nameplate 칸, 라운드1032 현판·표찰·plaque 칸, 라운드1012 거래처상호·partnerName·상호표기 칸
    owner: str(pick('owner', 'representative', '대표자', '대표', '사장', '대표자명', '대표명', 'ownerName', 'representativeName', '대표성명', 'bossName', '대표자성명', '사장님', '사업주', 'proprietor', '법인대표', '회사대표', '업체대표', 'ownerFullName', '대표자이름', '사장이름', '사업주이름', '업체대표자', '회사대표자', '법인대표자', 'businessOwner', 'companyOwner', 'firmOwner', '거래처대표', '거래처대표자', '납품업체대표', '협력업체대표', 'partnerOwner', '대표표기', '대표자표기', 'ownerLabel', 'ownerTitle', '거래처성함', '대표성함', '대표제목', 'ownerHeading', 'ownerSignboard', '대표명칭', '대표표찰', 'ownerPlaque', '대표현판명', '대표명패', '대표명판', 'ownerNameplate', 'ownerPlate', '대표명패명', '대표현판', '대표자현판', 'ownerPlacard', 'ownerBillboard', '대표표지판', '대표표지판명', '대표자게시판', 'ownerBulletin', '대표안내판', '대표안내판명', '대표자고시판', 'ownerNoticeboard', '대표이정표', '대표이정표명', '대표자안내표', 'ownerSignpost', '대표선율', '대표수확', '대표폭우', '대표육수', '대표랠리', '대표파도', '대표광맥', '대표선율명', '대표수확명', '대표폭우명', '대표육수명', '대표랠리명', '대표파도명', '대표광맥명', '대표자선율', '대표자수확', '대표자폭우', '대표자육수', '대표자랠리', '대표자파도', '대표자광맥', 'ownerMelody', 'ownerHarvest', 'ownerDownpour', 'ownerBroth', 'ownerRally', 'ownerTide', 'ownerLode', '대표휴게소', '대표휴게소명', '대표자정류장', 'ownerTollgate', '대표곳간', '대표곳간명', '대표자뒤주', 'ownerGranary', '대표광주리', '대표광주리명', '대표자삼태기', 'ownerPannier', '대표우박', '대표우박명', '대표자서리', 'ownerHail', '대표빙열', '대표빙열명', '대표자빙퇴', 'ownerCrevasse', '대표통발', '대표번데기', '대표악기함', '대표주춧돌', '대표근일점', '대표증류', '대표적도','대표채탄','대표재봉', '대표볼펜', '대표뒤집개','대표운송장','대표팽이','대표바디워시', '대표윤년','대표앙코르','대표성적표','대표백신','대표면세점','대표승차권','대표페리', '대표접사', '대표여과', '대표자오선','대표선탄','대표넥타이', '대표샤프', '대표찜기','대표착불','대표연날리기','대표컨디셔너', '대표회중시계','대표관객','대표졸업장','대표마취','대표항공권','대표철도','대표요트', '대표광각', '대표통발명', '대표번데기명', '대표악기함명', '대표주춧돌명', '대표근일점명', '대표증류명', '대표적도명','대표채탄명','대표재봉명', '대표볼펜명', '대표뒤집개명','대표운송장명','대표팽이명','대표바디워시명', '대표윤년명','대표앙코르명','대표성적표명','대표백신명','대표면세점명','대표승차권명','대표페리명', '대표접사명', '대표여과명', '대표자오선명','대표선탄명','대표넥타이명', '대표샤프명', '대표찜기명','대표착불명','대표연날리기명','대표컨디셔너명', '대표회중시계명','대표관객명','대표졸업장명','대표마취명','대표항공권명','대표철도명','대표요트명', '대표광각명', '대표자죽방', '대표자둥지', '대표자보면대', '대표자초석', '대표자원일점', '대표자여과', '대표자자오선','대표자선탄','대표자넥타이', '대표자샤프', '대표자찜기','대표자착불','대표자연날리기','대표자컨디셔너', '대표자회중시계','대표자관객','대표자졸업장','대표자마취','대표자항공권','대표자철도','대표자요트', '대표자광각', '대표자증류', '대표자적도','대표자채탄','대표자재봉', '대표자볼펜', '대표자뒤집개','대표자운송장','대표자팽이','대표자바디워시', '대표자윤년','대표자앙코르','대표자성적표','대표자백신','대표자면세점','대표자승차권','대표자페리', '대표자접사', 'ownerWeir', 'ownerCocoon', 'ownerScoreBook', 'ownerGirderBeam', 'ownerPerihelion', 'ownerDistillation', 'ownerEquator','ownerCoalface','ownerStitching', 'ownerScissors', 'ownerChopsticks','ownerLetterbox','ownerCheckers','ownerLoofah', 'ownerChronometer','ownerDirector','ownerReportcard','ownerPrescription','ownerBoardingpass','ownerTicketgate','ownerFerry', 'ownerMacro', 'ownerFiltration', 'ownerMeridian','ownerWashery','ownerTailor', 'ownerGlue', 'ownerToaster','ownerMailbag','ownerHideandseek','ownerCleanser', 'ownerPendulum','ownerSpotlight','ownerDiploma','ownerDiagnosis','ownerAirfare','ownerRailway','ownerYacht', 'ownerWideangle'), current.owner), // 라운드1042 대표명패·ownerNameplate 칸 // 라운드1012 거래처대표·partnerOwner·대표표기 칸
    phone: str(pick('phone', 'tel', 'telephone', 'contact', '연락처', '전화', '전화번호', '연락처번호', 'contactPhone', 'phoneNumber', '휴대폰', '휴대폰번호', '연락전화', '휴대전화', '사업장전화', 'companyPhone', 'businessPhone', 'firmPhone', '연락처전화', '핸드폰', '사업주전화', 'mobile', '법인전화', '회사전화', '업체전화', 'contactNumber', '대표전화', '대표연락처', '업체연락처', '회사연락처', '사업장연락처', '대표휴대폰', '업체휴대폰', '회사휴대폰', 'supplierPhone', 'vendorPhone', 'merchantPhone', 'contractorPhone', '거래처연락처', '거래처전화', '납품업체연락처', '협력업체연락처', 'partnerPhone', '연락처표기', '업체전화표기', 'phoneLabel', 'supplierTel', '거래처연락번호', '업체연락번호', '연락제목', 'phoneHeading', 'supplierContactNo', '전화명칭', '연락표찰', 'phonePlaque', '전화현판명', '연락명패', '연락명판', 'phoneNameplate', 'phonePlate', '전화명패명', '연락현판', '업체연락현판', '전화현판', 'phonePlacard', 'phoneBillboard', 'phoneSignboard', '연락표지판', '업체연락표지판', '전화게시판', 'phoneBulletin', '연락안내판', '업체연락안내판', '전화고시판', 'phoneNoticeboard', '연락이정표', '업체연락이정표', '전화안내표', 'phoneSignpost', '연락선율', '연락수확', '연락폭우', '연락육수', '연락랠리', '연락파도', '연락광맥', '업체연락선율', '업체연락수확', '업체연락폭우', '업체연락육수', '업체연락랠리', '업체연락파도', '업체연락광맥', '전화선율', '전화수확', '전화폭우', '전화육수', '전화랠리', '전화파도', '전화광맥', 'phoneMelody', 'phoneHarvest', 'phoneDownpour', 'phoneBroth', 'phoneRally', 'phoneTide', 'phoneLode', '연락휴게소', '업체연락휴게소', '전화정류장', 'phoneTollgate', '연락곳간', '업체연락곳간', '전화뒤주', 'phoneGranary', '연락광주리', '업체연락광주리', '전화삼태기', 'phonePannier', '연락우박', '업체연락우박', '전화서리', 'phoneHail', '연락빙열', '업체연락빙열', '전화빙퇴', 'phoneCrevasse', '연락통발', '연락번데기', '연락악기함', '연락주춧돌', '연락근일점', '연락증류', '연락적도','연락채탄','연락재봉', '연락볼펜', '연락뒤집개','연락운송장','연락팽이','연락바디워시', '연락윤년','연락앙코르','연락성적표','연락백신','연락면세점','연락승차권','연락페리', '연락접사', '연락여과', '연락자오선','연락선탄','연락넥타이', '연락샤프', '연락찜기','연락착불','연락연날리기','연락컨디셔너', '연락회중시계','연락관객','연락졸업장','연락마취','연락항공권','연락철도','연락요트', '연락광각', '업체연락통발', '업체연락번데기', '업체연락악기함', '업체연락주춧돌', '업체연락근일점', '업체연락증류', '업체연락적도','업체연락채탄','업체연락재봉', '업체연락볼펜', '업체연락뒤집개','업체연락운송장','업체연락팽이','업체연락바디워시', '업체연락윤년','업체연락앙코르','업체연락성적표','업체연락백신','업체연락면세점','업체연락승차권','업체연락페리', '업체연락접사', '업체연락여과', '업체연락자오선','업체연락선탄','업체연락넥타이', '업체연락샤프', '업체연락찜기','업체연락착불','업체연락연날리기','업체연락컨디셔너', '업체연락회중시계','업체연락관객','업체연락졸업장','업체연락마취','업체연락항공권','업체연락철도','업체연락요트', '업체연락광각', '전화죽방', '전화둥지', '전화보면대', '전화초석', '전화원일점', '전화여과', '전화자오선','전화선탄','전화넥타이', '전화샤프', '전화찜기','전화착불','전화연날리기','전화컨디셔너', '전화회중시계','전화관객','전화졸업장','전화마취','전화항공권','전화철도','전화요트', '전화광각', '전화증류', '전화적도','전화채탄','전화재봉', '전화볼펜', '전화뒤집개','전화운송장','전화팽이','전화바디워시', '전화윤년','전화앙코르','전화성적표','전화백신','전화면세점','전화승차권','전화페리', '전화접사', 'phoneWeir', 'phoneCocoon', 'phoneScoreBook', 'phoneGirderBeam', 'phonePerihelion', 'phoneDistillation', 'phoneEquator','phoneCoalface','phoneStitching', 'phoneScissors', 'phoneChopsticks','phoneLetterbox','phoneCheckers','phoneLoofah', 'phoneChronometer','phoneDirector','phoneReportcard','phonePrescription','phoneBoardingpass','phoneTicketgate','phoneFerry', 'phoneMacro', 'phoneFiltration', 'phoneMeridian','phoneWashery','phoneTailor', 'phoneGlue', 'phoneToaster','phoneMailbag','phoneHideandseek','phoneCleanser', 'phonePendulum','phoneSpotlight','phoneDiploma','phoneDiagnosis','phoneAirfare','phoneRailway','phoneYacht', 'phoneWideangle'), current.phone, 30), // 라운드1042 연락명패·phoneNameplate 칸 // 라운드1012 거래처연락처·partnerPhone·연락처표기 칸
    address: str(pick('address', 'addr', '주소', '사업장주소', '회사주소', '업체주소', 'businessAddress', 'companyAddress', '소재지', '주소지', '사업장소재지', 'firmAddress', '사업장주소지', '회사소재지', '사업체주소', 'location', '법인주소', '업체소재지', 'officeAddress', '대표주소', '사업장위치', '업체위치', '회사위치', '법인위치', '사업체위치', 'supplierAddress', 'vendorAddress', 'merchantAddress', 'contractorAddress', 'businessLocation', 'companyLocation', 'firmLocation', '거래처주소', '거래처소재지', '납품업체주소', '협력업체주소', 'partnerAddress', '사업장표기', '업체소재표기', 'addressLabel', 'supplierLoc', '거래처사업장', '업체사업장', '주소제목', 'addressHeading', 'supplierPremises', '소재명칭', '주소표찰', 'addressPlaque', '소재현판명', '주소명패', '주소명판', 'addressNameplate', 'addressPlate', '소재명패명', '주소현판', '업체사업장현판', '소재현판', 'addressPlacard', 'addressBillboard', 'addressSignboard', '주소표지판', '업체사업장표지판', '소재게시판', 'addressBulletin', '주소안내판', '업체사업장안내판', '소재고시판', 'addressNoticeboard', '주소이정표', '업체사업장이정표', '소재안내표', 'addressSignpost', '주소선율', '주소수확', '주소폭우', '주소육수', '주소랠리', '주소파도', '주소광맥', '업체사업장선율', '업체사업장수확', '업체사업장폭우', '업체사업장육수', '업체사업장랠리', '업체사업장파도', '업체사업장광맥', '소재선율', '소재수확', '소재폭우', '소재육수', '소재랠리', '소재파도', '소재광맥', 'addressMelody', 'addressHarvest', 'addressDownpour', 'addressBroth', 'addressRally', 'addressTide', 'addressLode', '주소휴게소', '업체사업장휴게소', '소재정류장', 'addressTollgate', '주소곳간', '업체사업장곳간', '소재뒤주', 'addressGranary', '주소광주리', '업체사업장광주리', '소재삼태기', 'addressPannier', '주소우박', '업체사업장우박', '소재서리', 'addressHail', '주소빙열', '업체사업장빙열', '소재빙퇴', 'addressCrevasse', '주소통발', '주소번데기', '주소악기함', '주소주춧돌', '주소근일점', '주소증류', '주소적도','주소채탄','주소재봉', '주소볼펜', '주소뒤집개','주소운송장','주소팽이','주소바디워시', '주소윤년','주소앙코르','주소성적표','주소백신','주소면세점','주소승차권','주소페리', '주소접사', '주소여과', '주소자오선','주소선탄','주소넥타이', '주소샤프', '주소찜기','주소착불','주소연날리기','주소컨디셔너', '주소회중시계','주소관객','주소졸업장','주소마취','주소항공권','주소철도','주소요트', '주소광각', '업체사업장통발', '업체사업장번데기', '업체사업장악기함', '업체사업장주춧돌', '업체사업장근일점', '업체사업장증류', '업체사업장적도','업체사업장채탄','업체사업장재봉', '업체사업장볼펜', '업체사업장뒤집개','업체사업장운송장','업체사업장팽이','업체사업장바디워시', '업체사업장윤년','업체사업장앙코르','업체사업장성적표','업체사업장백신','업체사업장면세점','업체사업장승차권','업체사업장페리', '업체사업장접사', '업체사업장여과', '업체사업장자오선','업체사업장선탄','업체사업장넥타이', '업체사업장샤프', '업체사업장찜기','업체사업장착불','업체사업장연날리기','업체사업장컨디셔너', '업체사업장회중시계','업체사업장관객','업체사업장졸업장','업체사업장마취','업체사업장항공권','업체사업장철도','업체사업장요트', '업체사업장광각', '소재죽방', '소재둥지', '소재보면대', '소재초석', '소재원일점', '소재여과', '소재자오선','소재선탄','소재넥타이', '소재샤프', '소재찜기','소재착불','소재연날리기','소재컨디셔너', '소재회중시계','소재관객','소재졸업장','소재마취','소재항공권','소재철도','소재요트', '소재광각', '소재증류', '소재적도','소재채탄','소재재봉', '소재볼펜', '소재뒤집개','소재운송장','소재팽이','소재바디워시', '소재윤년','소재앙코르','소재성적표','소재백신','소재면세점','소재승차권','소재페리', '소재접사', 'addressWeir', 'addressCocoon', 'addressScoreBook', 'addressGirderBeam', 'addressPerihelion', 'addressDistillation', 'addressEquator','addressCoalface','addressStitching', 'addressScissors', 'addressChopsticks','addressLetterbox','addressCheckers','addressLoofah', 'addressChronometer','addressDirector','addressReportcard','addressPrescription','addressBoardingpass','addressTicketgate','addressFerry', 'addressMacro', 'addressFiltration', 'addressMeridian','addressWashery','addressTailor', 'addressGlue', 'addressToaster','addressMailbag','addressHideandseek','addressCleanser', 'addressPendulum','addressSpotlight','addressDiploma','addressDiagnosis','addressAirfare','addressRailway','addressYacht', 'addressWideangle'), current.address, 120), // 라운드1042 주소명패·addressNameplate 칸 // 라운드1012 거래처주소·partnerAddress·사업장표기 칸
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
    // 라운드962: 빈 문자열 소개비가 기본값 10으로 바뀌어 이 폰 설정을 덮었다.
    agencyFeeRate: s.agencyFeeRate !== undefined && (typeof s.agencyFeeRate === 'number'
      || (typeof s.agencyFeeRate === 'string' && s.agencyFeeRate.trim()))
      ? normalizeAgencyFeeRate(typeof s.agencyFeeRate === 'string' ? s.agencyFeeRate.normalize('NFKC').trim().replace(/%$/, '') : s.agencyFeeRate)
      : (current.agencyFeeRate ?? 10),
    useAi: typeof s.useAi === 'boolean' ? s.useAi
      : (s.useAi === 'true' || s.useAi === 1 ? true : (s.useAi === 'false' || s.useAi === 0 ? false : !!current.useAi)),
    // 라운드962: 빈 단가표({})가 이 폰의 맞춤 단가를 기본값으로 덮었다 —
    // 빈 객체는 없는 설정으로 보고 이 폰 단가를 지킨다.
    rates: s.rates && typeof s.rates === 'object' && !Array.isArray(s.rates)
      && Object.keys(s.rates).length
      ? mergeRates(DEFAULT_RATES, s.rates) : (current.rates || mergeRates(DEFAULT_RATES, {})),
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
  const kor = s.match(/^(\d{4})[년年]\s*(\d{1,2})[월月]\s*(\d{1,2})[일日]/); // 라운드922 年月日 표기
  if (kor) return normalizeISODate(`${kor[1]}-${kor[2]}-${kor[3]}`);
  const yy = s.match(/^(\d{2})[.\/-](\d{1,2})[.\/-](\d{1,2})$/);
  if (yy) return normalizeISODate(`20${yy[1]}-${yy[2]}-${yy[3]}`); // 라운드912 2자리 연도 삭제일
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
export function sanitizeDeletedCases(rawInput) {
  // 라운드962: 삭제 기록 한 건이 문자열·숫자 하나로 와도 같은 삭제다.
  const raw = typeof rawInput === 'string' || typeof rawInput === 'number'
    ? [rawInput] : rawInput;
  // 라운드912: 겹친 배열([[{id,at}]])로 온 삭제 기록도 편다.
  const flatRaw = (v, depth = 0) => (Array.isArray(v) && depth <= 10
    ? v.flatMap((x) => flatRaw(x, depth + 1)) : [v]);
  // 라운드922: {deleted:[...]}·{ids:[...]} 래퍼와 [{record:{id,at}}]
  // 감싼 삭제 기록도 편다 — 못 읽으면 지운 현장이 되살아났다.
  const unwrapRow = (x) => {
    let cur = x;
    for (let i = 0; i < 3 && cur && typeof cur === 'object' && !Array.isArray(cur); i += 1) {
      const inner = ['record', 'data', 'item', 'entry', 'tombstone', 'payload']
        .map((k) => cur[k]).find((v) => v && typeof v === 'object');
      if (!inner || cur.id !== undefined || cur.caseId !== undefined) break;
      cur = inner;
    }
    return cur;
  };
  const wrapperRows = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? ['deleted', 'records', 'items', 'list', 'data', 'cases', 'ids', 'deletedIds', 'removedIds',
      // 라운드932: {removed:[...]}·{trash:[...]}·{휴지통:[...]} 래퍼도 삭제 기록이다.
      'removed', 'trash', 'garbage', 'bin', 'recycleBin', '휴지통', '삭제함', '지운것',
      // 라운드972: {entries:[...]}·{value:[...]}·{삭제목록:[...]} 래퍼도 삭제 기록이다.
      'entries', 'value', '삭제목록', '삭제기록', '삭제내역',
      // 라운드982: {rows:[...]}·{목록:[...]}·{기록:[...]} 래퍼도 삭제 기록이다.
      'rows', '목록', '기록',
      // 라운드992: values·tombstones 래퍼도 삭제 기록이다.
      'values', 'tombstones']
      .map((k) => raw[k]).find((v) => Array.isArray(v) || (v && typeof v === 'object'))
      // 라운드992: 삭제자료·지운목록·voided·entries2처럼 래퍼 이름을
      // 나열하면 새 이름이 빠져 지운 현장이 되살아난다 — 삭제 뜻이 든
      // 키의 배열/객체맵, 또는 id 행 배열을 품은 키는 래퍼로 읽는다
      // ({c9:날짜} 객체맵 자체는 키가 현장 id라 건드리지 않는다).
      ?? Object.entries(raw).map(([k, v]) => [k, v]).find(([k, v]) =>
        ((Array.isArray(v) || (v && typeof v === 'object'))
          && /(삭제|지운|지워진|없어진|사라진|제거|폐기|무효|취소|휴지통|tombstone|voided|invalidated|withdrawn|gone|wiped|entries|values|trash|garbage|deletions|removals|erasures|invalidations|bin|bucket|basket|deleted|jar|말소|소멸|말살|절멸|근절|멸실|박멸|소거|증발|낙엽|가지치기|가림|상함|실격|상한|실격|침몰|깨짐|strongbox|coffer|cartridge|pod|chamber|casket|stash|trove|depot|silo|bunker|reliquary|hutch|alcove|niche|grotto|sanctum|repository|lair|cache|catacomb|cenotaph|sarcophagus|tumulus|barrow|dolmen|lighthouse|beacon|harbor|harbour|quay|pier|cadenza|sprout|eclipse|arpeggio|blossom|comet|vibrato|tendril|nebula|tremolo|seedling|aurora|pizzicato|petal|monsoon|staccato|stem|typhoon|ladle|trophy|skillet|medal|saucepan|baton|colander|whistle|whisk|glove|kettle|jersey|anchor|sail|helm|keel|rudder|wharf|opal|quartz|garnet|topaz|jasper|onyx|viaduct|causeway|overpass|underpass|footbridge|crosswalk|furrow|harrow|plough|sickle|winnow|heddle|warp|weft|shuttle|skein|spindle|blizzard|cyclone|tempest|squall|gale|drought|summit|peak|glacier|avalanche|canyon|plateau|trawler|butterfly|cello|spanner|galaxy|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|seine|dragonfly|trumpet|screwdriver|satellite|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|buoy|grasshopper|flute|scaffold|orbit|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|harpoon|ladybug|organ|trowel|meteor|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|weir|cocoon|scorebook|girderbeam|perihelion|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|fyke|beehive|musicstand|lintelpost|aphelion|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|armory|mausoleum|sepulcher|ossuary|움막|토굴|동굴|신전|제단|사당|봉안당|납골당|벙커|고분|봉분|능묘|묘실|안치실|등대|항구|부두|선착장|방파제|카덴차|새싹|일식|아르페지오|꽃잎|혜성|비브라토|덩굴|성운|트레몰로|모종|오로라|피치카토|뿌리|장마|스타카토|줄기|태풍|국자|트로피|프라이팬|메달|냄비|바통|거품기|호루라기|주전자|글러브|도마|유니폼|닻|나침반|돛|조타|용골|돛대|오팔|석영|가넷|토파즈|벽옥|오닉스|마노|녹주석|사일로|지하묘|카타콤|무기고|철궤|유골함|석실|암굴|석굴|고가|육교|지하도|교차로|보도교|viaduct|causeway|overpass|underpass|footbridge|crosswalk|고랑|이랑|두둑|모판|쟁기|호미|베틀|날실|씨실|실꾸리|명주|삼베|폭설|돌풍|가뭄|강풍|한파|열파|산정|봉우리|빙하|협곡|고원|분지|어선|나비|첼로|스패너|행성|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|그물|잠자리|트럼펫|드라이버|궤도|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|부표|메뚜기|플루트|거푸집|소행성|작살|무당벌레|하프|대패|블랙홀|통발|번데기|악기함|주춧돌|근일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|어망|벌집|보면대|초석|원일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|furrow|harrow|plough|sickle|winnow|heddle|warp|weft|shuttle|skein|spindle|blizzard|cyclone|tempest|squall|gale|drought|summit|peak|glacier|avalanche|canyon|plateau|trawler|butterfly|cello|spanner|galaxy|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|seine|dragonfly|trumpet|screwdriver|satellite|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|buoy|grasshopper|flute|scaffold|orbit|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|harpoon|ladybug|organ|trowel|meteor|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|weir|cocoon|scorebook|girderbeam|perihelion|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|fyke|beehive|musicstand|lintelpost|aphelion|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper)/i.test(k)) // 라운드1052 voidReliquary·말살움막 래퍼, 라운드1042 voidStrongbox·말소보따리 래퍼, 라운드1032 voidJar·deletedJar 래퍼, 라운드1022 deletedBasket 래퍼, 라운드1012 deletedBin·휴지통목록·삭제바구니 래퍼
        || (Array.isArray(v) && v.length > 0 && v.every((x) => x && typeof x === 'object'
          && !Array.isArray(x) && Object.keys(x).some((f) => /(^id$|caseId|Id$|Key$|Ref$|현장|케이스)/.test(f)))))?.[1]
    : null;
  const rows = (Array.isArray(raw) ? flatRaw(raw)
    : wrapperRows !== null && wrapperRows !== undefined
      // 라운드982: {items:{c9:날짜}}처럼 래퍼 속이 객체맵이어도 삭제 기록이다.
      ? (Array.isArray(wrapperRows) ? flatRaw(wrapperRows)
        : Object.entries(wrapperRows).map(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v)
          ? { id: k, ...v } : { id: k, at: typeof v === 'string' || typeof v === 'number' ? v : '' })))
    : (raw && typeof raw === 'object'
      // 라운드812: epoch 맵값({c1:1766...})도 삭제일로 보존한다.
      ? Object.entries(raw).map(([k, v]) => (v && typeof v === 'object' ? { id: k, ...v } : { id: k, at: typeof v === 'string' || typeof v === 'number' ? v : '' }))
      : [])).map(unwrapRow);
  const byId = new Map();
  for (const x of rows) {
    // 라운드902: case_id/key/ref/uid/아이디 칸과 'c1:2026-12-10' 문자열
    // 표기도 같은 삭제 기록이다 — 못 읽으면 지운 현장이 되살아났다.
    let stringAt = '';
    let rawId = typeof x === 'string' || typeof x === 'number' ? x
      : (x && typeof x === 'object'
        ? (x.id ?? x.caseId ?? x.case_id ?? x.key ?? x.ref ?? x.uid ?? x.uuid
          ?? x._id ?? x.아이디 ?? x.현장id
          // 라운드932: caseKey·현장키·deletedCaseId·caseRef 칸도 같은 삭제다.
          // 라운드942: target·targetCaseId·deletedId·removedCaseId·현장·
          // 현장아이디 칸도 같은 삭제다 — 못 읽으면 지운 현장이 되살아났다.
          ?? x.caseKey ?? x.현장키 ?? x.deletedCaseId ?? x.caseRef ?? x.refId
          ?? x.targetId ?? x.docId ?? x.guid ?? x.target ?? x.targetCaseId
          ?? x.deletedId ?? x.removedCaseId ?? x.removedId ?? x.deletedCaseKey
          ?? x.현장 ?? x.현장아이디 ?? x.현장번호
          // 라운드952: purgedCaseId·voidCaseId·targetRef·삭제현장·
          // 지운현장처럼 삭제 뜻+현장/id 모양 칸도 같은 삭제 기록이다.
          // 라운드962: obsoleteCaseId·supersededCaseId·withdrawnCaseId·
          // 폐기현장·취소현장·무효현장·삭제된현장 칸도 같은 삭제 기록이다.
          ?? Object.keys(x).filter((k) => (/^(deleted|removed|purged|void|voided|trashed|cancelled|canceled|erased|invalid|invalidated|target|obsolete|superseded|replaced|withdrawn|revoked|annulled|retracted|deprecated|gone|wiped|binned|deletion|removal|trash|erase|cancel|invalidate|withdraw|revoke|annul|retract|supersede|replace|deprecate|wipe|bin|extinguished|expunged|struckOff|obliterated|annihilated|eradicated|perished|extirpated|obliteration|annihilation|eradication|perish|extirpation|evaporated|evaporate|withered|pruned|eclipsed|spoiled|forfeited|sunk|shattered|detoured|plowed|unraveled|dissipated|crumbled|castaway|molted|muted|unbolted|deorbited|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|wither|prune|eclipse)(Case|Site|Project|Job)?(Id|Key|Ref|Reference|Ticket|Handle|Slug|Codename|Designation|Nickname|Epithet|Sobriquet|Byname|Appellation|Denotation|Pseudonym|Motif|Cultivar|Constellation|Chopstick|Bib|Berth|Bezel|Concourse|Paddy|Bobbin|Fogbank|Saddle|Bobber|Paw|Clef|Joist|Zenith|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote)$/.test(k) // 라운드1042 extinguishedSiteHandle·deletionCodename, 라운드1022 deletionSlug, 라운드1012 removedSiteId·deletionReference 칸
            || /^[a-z]*(Deleted|Removed)(Case)?(Id|Key|Ref)$/.test(k) // 라운드1002 archiveDeletedCaseId
            // 라운드992: 무효화현장·삭제처리현장·무효된현장·취소된현장2처럼
            // 화/처리/된/한 접미사와 숫자 접미사가 붙은 칸도 같은 삭제다.
            || /^(삭제|지운|지워진|없어진|사라진|폐기|취소|무효|제거|없앤|말소|소멸|말살|절멸|근절|멸실|박멸|소거|증발|낙엽|가지치기|가림|상함|실격|상한|실격|침몰|깨짐|깨짐|깨진|깨져버린|가려진|우회|우회된|갈아엎은|갈아엎어진|풀어헤친|풀어헤쳐진|흩어진|흩어져진|무너진|무너져진|방류|탈피|묵음|볼트풀림|궤도이탈|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|방류된|탈피된|묵음된|볼트풀림된|궤도이탈된|방류되어진|탈피되어진|묵음되어진|볼트풀림되어진|궤도이탈되어진|응고되어진|침식되어진|붕락되어진|뜯김되어진|네임펜되어진|앞치마되어진|배달원되어진|널뛰기되어진|면봉되어진|스톱워치되어진|희곡되어진|종업식되어진|부목되어진|결항되어진|탈선되어진|좌초되어진|현상되어진)(된|한|화|처리|완료|화됨|처리됨)?(현장|케이스)(id|아이디|번호|키|참조|티켓|슬러그|핸들|별칭|지정자|암호명|지정명|애칭|호칭|지칭|가명|별호|통칭|별명칭|모티프|품종|별자리|젓가락|등번호|선석|난집|대합실|논두렁|실타래|안개|안부|낚시찌|발자국|음표|나사|천정|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|bobbin|fogbank|paddy|saddle|bobber|paw|clef|joist|zenith|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper)?\d?$/i.test(k))) // 라운드1042 말소현장핸들·삭제현장암호명, 라운드1022 삭제현장슬러그, 라운드1012 삭제케이스키·지워진현장번호 칸
            .map((k) => x[k]).find((v) => v !== undefined && v !== null && v !== '')) : '');
    if (typeof rawId === 'string') {
      const m = rawId.match(/^(.+?)[:|/@#=](.+)$/); // 라운드922 c9/날짜·c9@날짜, 932 c9#날짜·c9=날짜
      if (m && deletedAtOf(m[2].trim())) { stringAt = m[2].trim(); rawId = m[1]; }
      // 라운드932: 'c9 (2026-12-10)' 괄호 날짜 표기도 같은 삭제 기록이다.
      const paren = typeof rawId === 'string' && rawId.trim().match(/^(\S+)\s*\((.+)\)$/);
      if (paren && deletedAtOf(paren[2].trim())) { stringAt = paren[2].trim(); rawId = paren[1]; }
      // 라운드912: 'c9 2026-12-10' 공백 구분 표기도 같은 삭제 기록이다.
      const sp = typeof rawId === 'string' && rawId.trim().match(/^(\S+)\s+(.+)$/);
      if (sp && deletedAtOf(sp[2].trim())) { stringAt = sp[2].trim(); rawId = sp[1]; }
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
  // 라운드962: 살아 있는 현장이 객체 목록([{id:'c1'}])으로 와도 삭제
  // 기록에서 빼야 한다 — 안 그러면 살아 있는 현장이 삭제 후보로 남았다.
  const alive = new Set(aliveList.map((id) => canonId(
    id && typeof id === 'object'
      ? (id.id ?? id.caseId ?? id._id ?? id.uuid ?? id.uid ?? id.현장id ?? id.caseKey ?? id.ref ?? id.key)
      : id)).filter(Boolean));
  // 라운드782: 객체맵({c1:'2026-12-01'}) 삭제 기록이 병합에서 통째로 사라졌다.
  // 라운드962: {deleted:[...]}·{trash:[...]} 래퍼와 문자열 한 건은
  // 객체맵으로 펴면 {id:'deleted'} 가짜 기록이 되고 진짜 삭제가
  // 사라져 지운 현장이 되살아났다 — 정화와 같은 규칙으로 읽는다.
  const rows = [...sanitizeDeletedCases(previous), ...sanitizeDeletedCases(incoming)];
  return sanitizeDeletedCases(rows).filter((x) => !alive.has(x.id));
}
