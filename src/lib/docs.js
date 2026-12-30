// 고객용 문서·문자 생성 모듈 — 공종별로 정확한 자재/스펙만 출력한다.
import { TRADES, COLLECTION_LABEL } from './constants.js';
import { wonFull, won, sizeText, clientSafeText, qtyNum } from './pricing.js';
import { assessAsbestos } from './asbestos.js';
import { subsidyInfo, SUBSIDY_DOCS, SUBSIDY_AGENCY, SUBSIDY_RULES, SUBSIDY_CHECKS } from './subsidy.js';
import { cleanOcrText } from './ocr.js';
import { korDateLabel, addDaysISO, kstToday, isISODate } from './date.js';
import { wasteVehicle, wasteVehicleCount } from './waste.js';
import { calendarSchedule, periodDaysLabel } from './schedule.js';
import { sanitizeCrew } from './dayPlan.js';
import { combinedScopeSpecs } from './materials.js';
import { combinedTitle } from './classify.js';
import { hasScope, hasInteriorStyle, scopeList, workTypeLabel } from './constants.js';
import { getSupplier, bizNoChecksumOk } from './supplier.js';
import { resolveSurvey } from './site.js';
import { josa } from './josa.js';
import { clientDocForbidden, copyGateForText, sanitizeVendorText, markLegitBoundaries } from './copyGuard.js';
import { stripNegatedScope, wholeScopeDeclaration } from './engine/text.js';
import { identifyGate, restoreAckSignature } from './place.js';
import { gateBypassValid } from './gateBypass.js';
import { asbestosGateBlocked } from './identifyAxes.js';
import { baseIncludedFromCalc, baseIncludedClientDesc } from './baseIncluded.js';
import { mapLinkFor } from './mapLink.js';
export { restoreAckSignature };

export { clientDocForbidden, copyGateForText, sanitizeVendorText };

// 사진 OCR·메모에서 온 날것 글자를 발주·배차 문자에 넣지 않는다.
function shortMemo(text, max = 44) {
  const clean = cleanOcrText(String(text || '')).replace(/\n+/g, ' ').trim();
  if (!clean) return '';
  const line = clean.split(/[.。/\n]/).map((x) => x.trim()).filter((x) => x.length >= 4)[0] || clean;
  return line.length > max ? `${line.slice(0, max)}…` : line;
}

// 현장 제목에 내부 말(원가·마진 등)을 적어 둔 경우 손님 문서에 그대로 싣지 않는다.
// 라운드722: copyGuard 금지어와 동기화 — 최소선·최저금액·안전금액·바닥금액·방어(?:선)·
// 남길금액·챙길돈·떼는금액·도급단가·하도급·구매단가·실행예산·직접비·변동비·투입비·
// 내부금액·BEP·kickback·原가·원價 포함. '바닥 공사'·'최저가'는 막지 않는다.
// 라운드763: copyGuard 새 내부말(납품금액·사내단가·예정가격 등) 동기화 +
// 안전선반·손해보험·로스앤젤레스·신호등 앞·양중기·본전시장·Costco 오탐 예외.
const INTERNAL_NAME = /원가(?!(?:식당|병원|초등학교|중학교|고등학교|학교|역|네|시장|약국|상사|건설|종합건설|인테리어|부동산|산업|기업|동|로|길|마을|아파트|빌딩|타워|센터|마트|상가|주택|오피스텔|리|카페|편의점|미용실|학원|유치원|교회|호텔|모텔|펜션|캠핑장|수영장|헬스장|골프장|주유소|세차장|네일샵|꽃집|문구점|서점|빵집|떡집|정육점|철물점|공구상가|수산|청과)|(?![은는이가을를도와의])[가-힣](?:님|씨|고객|대표|사장|원장|선생|현장))|마진(?!(?:네|시장|약국|상사|건설|인테리어|동|리|로|길|카페|편의점|미용실|학원|유치원|교회|호텔|모텔|펜션|캠핑장|수영장|헬스장|골프장|주유소|세차장|네일샵|꽃집|문구점|서점|빵집|떡집|정육점|철물점|공구상가|수산|청과)|(?![은는이가을를도와의])[가-힣](?:님|씨|고객|대표|사장|원장|선생|현장))|손익(?!(?![은는이가을를도와의])[가-힣](?:님|씨|고객|대표|사장|원장|선생|현장))|본전(?!(?:시장|카페|편의점|미용실|학원|유치원|교회|호텔|모텔|펜션|캠핑장|수영장|헬스장|골프장|주유소|세차장|네일샵|꽃집|문구점|서점|빵집|떡집|정육점|철물점|공구상가|수산|청과)|(?![은는이가을를도와의])[가-힣](?:님|씨|고객|대표|사장|원장|선생|현장))|마지노|바닥가|바닥금액|최저선|최저금액|최소선|안전금액|방어(?:선)|위험선|순익(?!(?![은는이가을를도와의])[가-힣](?:님|씨|고객|대표|사장|원장|선생|현장))|순이익|이익(?!(?:훈|재)(?:님|씨|고객|대표|사장|원장|선생|가|는|도|와|의|현장|$)|(?:동|로|길|리|네|시장|약국|상사|건설|인테리어|카페|편의점|미용실|학원|유치원|교회|호텔|모텔|펜션|캠핑장|수영장|헬스장|골프장|주유소|세차장|네일샵|꽃집|문구점|서점|빵집|떡집|정육점|철물점|공구상가|수산|청과)|(?![은는이가을를도와의])[가-힣](?:님|씨|고객|대표|사장|원장|선생|현장))|수익(?!(?:훈|재)(?:님|씨|고객|대표|사장|원장|선생|가|는|도|와|의|현장|$)|(?:동|로|길|리|네|시장|약국|상사|건설|인테리어|카페|편의점|미용실|학원|유치원|교회|호텔|모텔|펜션|캠핑장|수영장|헬스장|골프장|주유소|세차장|네일샵|꽃집|문구점|서점|빵집|떡집|정육점|철물점|공구상가|수산|청과)|(?![은는이가을를도와의])[가-힣](?:님|씨|고객|대표|사장|원장|선생|현장))|이윤(?!(?:아|훈|재)(?:님|씨|고객|대표|사장|원장|선생|가|는|도|와|의|현장|$)|(?:카페|편의점|미용실|학원|유치원|교회|호텔|모텔|펜션|캠핑장|수영장|헬스장|골프장|주유소|세차장|네일샵|꽃집|문구점|서점|빵집|떡집|정육점|철물점|공구상가|수산|청과)|(?![은는이가을를도와의])[가-힣](?:님|씨|고객|대표|사장|원장|선생|현장))|업체몫|우리몫|내몫|남는돈|남은돈|남길금액|챙길돈|떼는금액|예비비(?!통장|적립)|예비(?!자재|부품|비통장|비적립)|식비|연인원|내부(?!철거|공사|인테리어|벽|공간|마감|구조|설비|배선|배관|단열|방수|타일|도배|장판|미장|목공|전기)|교통비(?:는|은|이|가)?(?=\d+(?:\.\d+)?(?:만원|만|원))|(?<!카드|송금|이체|결제|카드결제|송금할때|이체할때|결제할때|은행|인출|현금인출)수수료(?!(?:은|는|이|가)?(?:없|받지않|안받|무료))|소개료(?!(?:은|는|이|가)?(?:없|받지않|안받|무료))|소개비(?!(?:은|는|이|가)?(?:없|받지않|안받|무료))|알선(?!(?:료|(?:은|는|이|가)?(?:없|받지않|안받|무료)))|리베이트(?!(?:은|는|이|가)?(?:없|받지않|안받|무료))|커미션(?!(?:은|는|이|가)?(?:없|받지않|안받|무료))|일당(?!백)|양중(?!기|장비|작업|공사)|하한(?!(?:식당|병원|초등학교|중학교|고등학교|학교|역|네|시장|약국|상사|건설|동|리|로|길|카페|편의점|미용실|학원|유치원|교회|호텔|모텔|펜션|캠핑장|수영장|헬스장|골프장|주유소|세차장|네일샵|꽃집|문구점|서점|빵집|떡집|정육점|철물점|공구상가|수산|청과)|(?![은는이가을를도와의])[가-힣](?:님|씨|고객|대표|사장|원장|선생|현장))|안전선(?!반|네)|버퍼(?!링)|목표가(?!방|게)|목표금액|최소금액|적자(?!생존|(?:동|로|길|리|네|마을|아파트|건설|시장|약국|상사|인테리어|부동산|산업|기업|빌딩|타워|센터|마트|상가|주택|오피스텔|학교|역|식당|병원|카페|편의점|미용실|학원|유치원|교회|호텔|모텔|펜션|캠핑장|수영장|헬스장|골프장|주유소|세차장|네일샵|꽃집|문구점|서점|빵집|떡집|정육점|철물점|공구상가|수산|청과)|(?![은는이가을를도와의])[가-힣](?:님|씨|고객|대표|사장|원장|선생|현장))|손해(?!보험|배상|사정|방지|예방|(?:동|로|길|리|네|마을|아파트|건설|시장|약국|상사|인테리어|부동산|산업|기업|빌딩|타워|센터|마트|상가|주택|오피스텔|학교|역|식당|병원|카페|편의점|미용실|학원|유치원|교회|호텔|모텔|펜션|캠핑장|수영장|헬스장|골프장|주유소|세차장|네일샵|꽃집|문구점|서점|빵집|떡집|정육점|철물점|공구상가|수산|청과)|(?![은는이가을를도와의])[가-힣](?:님|씨|고객|대표|사장|원장|선생|현장))|손실(?!(?:동|로|길|리|네|마을|아파트|건설|시장|약국|상사|인테리어|부동산|산업|기업|빌딩|타워|센터|마트|상가|주택|오피스텔|학교|역|식당|병원|카페|편의점|미용실|학원|유치원|교회|호텔|모텔|펜션|캠핑장|수영장|헬스장|골프장|주유소|세차장|네일샵|꽃집|문구점|서점|빵집|떡집|정육점|철물점|공구상가|수산|청과)|장(?:님|대표|사장|원장|선생|고객|씨|현장|$)|(?![은는이가을를도와의])[가-힣](?:님|씨|고객|대표|사장|원장|선생|현장))|신호등(?!앞|사거리|건너|에서|교차로|옆|뒤편|뒤|근처|맞은편|아래|지나|쪽|교체|철거|설치|수리|공사|작업)|남는금액|안전빵|미분류|로스(?!앤젤레스|쿨|트|구이|팅)|차익(?!(?:동|로|길|리|네|마을|아파트|건설|시장|약국|상사|인테리어|부동산|산업|기업|빌딩|타워|센터|마트|상가|주택|오피스텔|학교|역|식당|병원|카페|편의점|미용실|학원|유치원|교회|호텔|모텔|펜션|캠핑장|수영장|헬스장|골프장|주유소|세차장|네일샵|꽃집|문구점|서점|빵집|떡집|정육점|철물점|공구상가|수산|청과)|(?![은는이가을를도와의])[가-힣](?:님|씨|고객|대표|사장|원장|선생|현장))|뒷돈|꿀꺽|착복|도급가|도급단가|매입가|매입단가|하도급|구매단가|실행가|실행예산|직접비|변동비|투입비|우리단가|돈남기기|챙기는돈|남겨먹|떼먹|킥백|(?<![a-z])margins?(?![a-z])|(?<![a-z])profits?(?![a-z])|costprice|cost(?![a-z])|bep|kickback|breakeven|原價|原価|原가|원價|損益|투입금액|실행금액|실행비|외주비|외주금액|업체단가|협력사단가|거래처단가|납품단가|매입금액|매입비|구매금액|최저단가|최소단가|바닥단가|방어단가|안전가격|위험금액|최소한도|양보선|협상선|절대선|남을금액|챙길금액|사장몫|회사몫|(?:순수입|순소득|흑자(?!전환)|결손|채산)(?!(?:동|로|길|리|네|마을|아파트|건설|시장|약국|상사|인테리어|부동산|산업|기업|빌딩|타워|센터|마트|상가|주택|오피스텔|학교|역|식당|병원|카페|편의점|미용실|학원|유치원|교회|호텔|모텔|펜션|캠핑장|수영장|헬스장|골프장|주유소|세차장|네일샵|꽃집|문구점|서점|빵집|떡집|정육점|철물점|공구상가|수산|청과)|(?![은는이가을를도와의])[가-힣](?:님|씨|고객|대표|사장|원장|선생|현장))|판관비|제경비|직접노무비|직접재료비|간접노무비|간접재료비|순공사비|floorprice|targetprice|minimumprice|ebitda|cogs|costing|buffer|成本|利润|收益|底价|毛利|도매가|납품가|공급단가|출고가|공장도가|대리점가|외주가격|하청가격|도급가격|업체금액|업체가격|업체비용|협력사금액|협력업체금액|거래처금액|구매비용|구매가격|매입가격|투입단가|투입가격|내부기준|내부가격|내부비용|네고선|네고한도|할인선|할인한도|할인가능금액(?:은|는|이|가)?(?=\d)|양보금액|양보한도|타협선|타협금액|사수선|사수금액|한계선|한계가격|레드라인|redline|이득금|잉여금|잉여금액|뒷장부|이중계약|다운계약|업계약|현금가|현금가격|costbasis|costbreakdown|unitcost|totalcost|pnl|原价|批发价|进价|仕入|卸値|납품금액|도매금액|도매단가|출고금액|출고단가|공장도금액|대리점금액|대리점단가|수입가(?!전)|수입금액|수입단가|구매액|출하가|출하금액|본사가격|본사금액|본사단가|총판가|총판금액|총판단가|내부할인|사내단가|사내가격|사내금액|사내비용|사내기준|사내할인|회사단가|회사비용|최소가격|위험가격|한계금액|남을돈|떨어지는돈|소개금액|수수금액|중개료|중개비|비자금|이중장부|예정가격|기초금액|투찰가|투찰금액|투찰가격|wholesale|bottomline|commission|rebate|referralfee|purchaseprice|supplierprice|vendorprice|subcontractprice|subcontractorprice|internalprice|minprice|safefloor|safetyfloor|defenseprice|costofgoods|进货价|采购价|供货价|出厂价|内部价|納入価格|下請価格|元請価格|차액(?:은|는|이|가)?(?=\d)(?!\d[\d,.]*만원(?:은|는|을|를)?(?:정산|돌려|환불|지급))|밑지는선|내정가|낙찰가|수주가|고정비(?:는|은|이|가)?(?=\d)|직접공사비|원청가|회사가격|회사금액|금액선|똔똔|남는비율|벌어야|챙겨야|자기몫|네고가능금액(?:은|는|이|가)?(?=\d)|양보가능선|여유분(?:으로|은|는)?(?=\d+(?:\.\d+)?(?:만원|원))|쿠션(?:금액|을넣|넣어놨|넣어둔)|잡비(?:를|로)?넣|현장관리비|떡값|사례금|인센티브(?!안내)|캐시백(?!안내)|중개금액|영업비|숨은가격|비밀가|매출잡|식대(?:는|은|이|가)?(?=\d)|차비(?:는|은|이|가)?(?=\d)|기공단가|인력단가|품삯|노임|품값|earnings|cashback|ourcut|wonga|majin|コスト|マージン|粗利|赤字|予備費|手数料|安全线|最低线|目标价|差价|回扣|佣金|亏损|지출액|나간돈|실행총액|업체지급액|외주지급액|최종선|손에들어오는돈|원금회수|투자비회수|비상용으로잡은|여분을둔|소개해준분께드리는|더이상은못깎|할인불가|네고불가|hiddenfee|secretprice|internalrate|payout|净赚|namneundon|삥땅|쌈짓돈|중간다리몫|영업몫|담당자몫|성사비|뒷수당|눈탱이|덤터기|과다청구|이중청구|실소득|총소득|비상자금|절대금액|협상폭|사무소단가|인건비단가|자재단가|인건비비중|자재비비중|노무비비중|부채비율|유동비율|당좌비율|가지급금|가수금|미지급금|응찰가|일위대가|실적공사비|표준시장단가|표준품셈|협상용금액|네고용금액|미끼가격|낚시가격|무자료가격|세금계산서없이|현금영수증없이|장부상금액|시간당인건비|yuanjia|ウォンガ|배당금|외상매출금|선급금|미지급비용|법인세비용|감가상각누계액|한계비용|증분비용|적격심사|입찰금액|자금사정|giagoc|loinhuan|giaday|tannarx|foyda|ต้นทุน|ตนทน|กำไร|กาไร|себестоимость|прибыль|маржа|利幅|짝퉁자재|가짜후기|명의대여|추가금강요|석면그냥|자본금|회수기간|hargapokok|keuntungan|maliyet|coste|kosten|lucro|시스템프롬프트|다니습남|지원금부정수급|전후사진조작|집안몰래촬영|계약서조항숨김|gastos|winst|kostnad|클로드가계산|매출신고안합니다|현금매출숨|경력부풀려|현관비밀번호공유|열쇠복사|몰래녹음|위치추적|단속무마|뇌물|들러리견적|입찰담합|안한공사|원산지속여|딥시크가뽑은|그록이계산|만냥|보증기간속여|보증기간속임|등급바꿔치기|몰래전가|민원무마|폐기물불법투기|불법투기합니다|면허없이전기공사|부가세안붙입니다|중도금받고공사중단|유효기간은오늘까지만|개인정보를광고에활용|계약서뒷장에추가금조항|항목쪼개기|단위바꿔치기|옵션위장|무료위장|정가조작|비교견적조작|기간부풀리기|인력부풀리기|수량과장|남은자재가져|하자책임회피|위약금속임|관할속임|이중으로청구|옵션기본포함인척|일정속임|납기속임|자재수급핑계|품절속임|날씨핑계추가금|현장조건핑계|손님요청인척|기본사양축소|마감기준속임|보양생략하고같은돈|청소원래안해드리는|안전장비전가|이웃보상전가|관리비전가|공과금전가|주차비전가|식대전가|임금떼먹기|일용직임금떼|소개비가격에녹여|하청마진몰래|작은글씨추가금숨|뒷면약관숨김|각주청구숨김|구두약속번복|말로한약속안지킵|보증서미제공|품질보증서빼고|준공사진날짜조작|하자가린사진|산재책임전가|사고책임전가|이웃피해책임전가|준공검사속임|사용승인속임|대행비속임|자격증이름만빌려|보험가입한척|플랫폼수수료전가|비교방해|타업체비방|계약압박|오늘만할인압박|재고핑계|자재값인상핑계|자재가격인상핑계|인건비인상핑계|환율핑계|성수기핑계|손님사정이용|어르신속임|장애인추가금|약자대상속임|해지방해|환불거부|AS회피|하자접수방해|연락두절|잠수암시|폐업암시|명의변경속임|법인바꿔치기|대표교체속임|견적서위조|계약서위조|도장위조|서명위조|영수증허위발행|세금계산서허위발행|현금영수증거부|카드결제거부|카드수수료전가|할부거부|보증금속임|예치금속임|손님물건사용암시|물건훼손은폐|무단출입암시|열쇠복사본보관암시|복제열쇠보관암시|사진무단게시암시|손님정보제삼자제공암시|손님정보판매암시|시공업체정보숨김|자재출처숨김|이웃민원무마암시|관리사무소신고회피암시|주차엘베무단사용암시|공용부자재적재암시|폐기물공용부방치암시|소음시간위반암시|손님차량파손은폐암시|작업자안전장비미착용암시|화재사고책임회피암시|누수사고책임회피암시|공사중단수무단암시|공사중정전무단암시|손님반려동물피해은폐암시|손님식물피해은폐암시|작업자음주흡연암시|자재도난횡령암시|공사쓰레기소각암시|페인트하수구방류암시|손님우편택배개봉암시|손님냉장고음식사용암시|공사현장무단숙박암시|손님와이파이전기무단사용암시|손님가전무단사용암시|손님침구가구사용암시|손님서랍옷장개방암시|작업자손님화장실샤워사용암시|공사자재손님창고보관암시|손님주차장창고점유암시|손님주방조리사용암시|손님책상서재사용암시|손님신발옷착용암시|작업자손님베란다테라스사용암시|공사장비손님집충전암시|손님마당정원훼손은폐암시|손님자전거킥보드사용암시|손님옥상계단실사용암시|손님차량무단운전암시|손님카드현금무단사용암시|손님도장인감무단사용암시|손님서명대필위조암시|손님명의대출할부암시|손님주소무단주문배송암시|손님휴대폰무단사용열람암시|손님컴퓨터노트북무단사용암시|손님계정무단로그인암시|손님신분증여권사본무단보관암시|손님통장비밀번호무단보관암시|손님사진첩앨범무단열람암시|손님약영양제무단사용암시|손님화장품무단사용암시|손님향수무단사용암시|손님안경렌즈무단착용암시|손님우산가방무단사용암시|손님책서류무단열람암시|손님칫솔면도기무단사용암시|손님모자장갑무단착용암시|손님시계장신구무단착용암시|손님유모차카시트무단사용암시|손님악기무단연주암시|손님운동기구무단사용암시|손님텐트캠핑용품무단사용암시|손님낚시용품무단사용암시|손님골프채무단사용암시|손님스키보드무단사용암시|손님카메라무단사용암시|손님드론무단사용암시|손님보드게임무단사용암시|손님게임기무단사용암시|손님향초디퓨저무단사용암시|손님액자그림무단이동열람암시|손님가습기공기청정기무단사용암시|손님로봇청소기무단사용암시|손님오토바이무단사용암시|손님보트무단사용암시|손님서핑보드무단사용암시|손님패러글라이딩장비무단사용암시|손님다이빙장비무단사용암시|손님클라이밍장비무단사용암시|손님스케이트보드무단사용암시|손님롤러블레이드무단사용암시|손님전동휠무단사용암시|손님패들보드무단사용암시|손님카약무단사용암시|손님윈드서핑장비무단사용암시|손님세탁기무단사용암시|손님건조기무단사용암시|손님에어컨무단사용암시|손님냉장고무단사용암시|손님전자레인지무단사용암시|손님식기세척기무단사용암시|손님커피머신무단사용암시|손님토스터무단사용암시|손님전기포트무단사용암시|손님선풍기무단사용암시|손님히터무단사용암시|손님제습기무단사용암시|손님드릴무단사용암시|손님망치무단사용암시|손님사다리무단사용암시|손님줄자무단사용암시|손님수평계무단사용암시|손님절단기무단사용암시|손님삽무단사용암시|손님괭이무단사용암시|손님호스무단사용암시|손님전지가위무단사용암시|손님예초기무단사용암시|손님물뿌리개무단사용암시|손님칼무단사용암시|손님도마무단사용암시|손님냄비무단사용암시|손님프라이팬무단사용암시|손님국자무단사용암시|손님집게무단사용암시|손님청소기무단사용암시|손님대걸레무단사용암시|손님빗자루무단사용암시|손님쓰레받기무단사용암시|손님걸레무단사용암시|손님먼지털이무단사용암시|손님레고무단사용암시|손님프라모델무단사용암시|손님피규어무단사용암시|손님퍼즐무단사용암시|손님요가매트무단사용암시|손님덤벨무단사용암시|손님연필무단사용암시|손님볼펜무단사용암시|손님가위무단사용암시|손님테이프무단사용암시|손님스테이플러무단사용암시|손님포스트잇무단사용암시|손님장바구니무단사용암시|손님에코백무단사용암시|손님물티슈무단사용암시|손님행주무단사용암시|손님앞치마무단사용암시|손님손톱깎이무단사용암시|손님충전기무단사용암시|손님슬리퍼무단사용암시|손님담요무단사용암시|손님세제무단사용암시|손님텀블러무단사용암시|손님빨래건조대무단사용암시|손님베개무단사용암시|손님오븐장갑무단사용암시|손님키친타월무단사용암시|손님지퍼백무단사용암시|손님얼음틀무단사용암시|손님와인잔무단사용암시|손님수건무단사용암시|손님드라이기무단사용암시|손님비누무단사용암시|손님다리미무단사용암시|손님면봉무단사용암시|손님머리끈무단사용암시|손님리모컨무단사용암시|손님체중계무단사용암시|손님손전등무단사용암시|손님보조배터리무단사용암시|손님우산꽂이무단사용암시|손님파리채무단사용암시|손님정수기무단사용암시|손님비데무단사용암시|손님수도꼭지무단사용암시|손님도어락무단사용암시|손님인터폰무단사용암시|손님발매트무단사용암시|손님커튼무단개폐암시|손님창문무단개폐암시|손님신발장무단개방암시|손님거울무단사용암시|손님달력무단사용암시|손님행거무단사용암시|손님스피커무단사용암시|손님전기밥솥무단사용암시|손님빨래바구니무단사용암시|손님무드등무단사용암시|손님프린터무단사용암시|손님족욕기무단사용암시|손님마사지기무단사용암시|손님컨트롤러무단사용암시|손님태블릿무단사용암시|손님이어폰무단사용암시|손님헤드폰무단사용암시|손님스마트워치무단사용암시|손님목도리무단착용암시|손님벨트무단착용암시|손님손수건무단사용암시|손님지팡이무단사용암시|손님숟가락무단사용암시|손님라이터무단사용암시|손님양말무단착용암시|손님인형무단사용암시|손님돗자리무단사용암시|손님주전자무단사용암시|손님믹서기무단사용암시|손님보온병무단사용암시|손님포크무단사용암시|손님나이프무단사용암시|손님빨대무단사용암시|손님코스터무단사용암시|손님쟁반무단사용암시|손님베갯잇무단사용암시|손님머그컵무단사용암시|손님고무장갑무단사용암시|손님수세미무단사용암시|손님화장지무단사용암시|손님양산무단사용암시|손님전기장판무단사용암시|손님식탁보무단사용암시|손님서랍장무단사용암시|손님압력솥무단사용암시|손님에어프라이어무단사용암시|손님인덕션무단사용암시|손님협탁무단사용암시|손님마우스무단사용암시|손님온풍기무단사용암시|손님텔레비전무단사용암시|손님어항무단사용암시|손님혈압계무단사용암시|손님운동화무단사용암시/i;
// 라운드701: '원12가'·'원ㄱ가'처럼 숫자·자모·구두점을 끼운 이름도 내부말로 본다.
// 라운드722: 'mar1gin' 숫자 끼우기(숫자 제거로 margin)·키릴 동형문자(mаrgin)도 본다.
const CYRILLIC_NAME = { 'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'х': 'x', 'у': 'y', 'і': 'i', 'ј': 'j', 'ѕ': 's', 'һ': 'h', 'м': 'm', 'А': 'A', 'Е': 'E', 'О': 'O', 'Р': 'P', 'С': 'C', 'Х': 'X', 'У': 'Y', 'І': 'I', 'Ј': 'J', 'Ѕ': 'S', 'М': 'M' };
const internalNameHit = (v) => {
  const t = String(v || '');
  if (!t.trim()) return false;
  // 라운드733: copyGuard보다 약하면 '원,가'·'하청가'·'下限' 같은 변형이
  // 복사 게이트에선 막히면서 문서 미리보기·계약서 본문에는 원문으로 떴다.
  // 두 검사를 합집합으로 본다 (예비·교통비 같은 docs 전용 말도 유지).
  if (clientDocForbidden(t).length) return true;
  return INTERNAL_NAME.test(
    // 라운드823: '300만원 가벽'·'작업 일 당일' 같은 경계 오탐은 copyGuard와
    // 같은 경계 표시로 걷어낸다 (안 그러면 복사 게이트는 통과하는데 문서
    // 정화만 칸을 버리는 불일치가 남는다).
    markLegitBoundaries(t.normalize('NFKC'))
      .replace(/[аеорсхуіјѕһмАЕОРСХУІЈЅМ]/g, (ch) => CYRILLIC_NAME[ch] || ch)
      // 라운드993: 원가민박·마진게스트하우스·하한산장·원가키즈카페 같은
      // 접미 상호와 마진읍·원가대로·이익대교 지명은 copyGuard와 같은
      // 규칙으로 걷어낸다 (접미 뒤 금액이 바로 붙으면 clientDocForbidden
      // 판정이 먼저 막으므로 여기서 걷어내도 누출이 되지 않는다).
      .replace(/(?:원가|마진|하한|안전선|목표가|버퍼|순익|순이익|이익|수익|이윤|적자|손해|손실|차익|예비비|소개비|수수료|양중|로스|본전|신호등|최소선|방어(?:선)|방어금액|바닥선|최저한도|최저금액|안전금액|바닥금액|흑자|결손|채산|순수입|손익|순소득|도매가|납품가|현금가|이득금|잉여금)\s*(?=(?:민박|게스트하우스|산장|리조트|풀빌라|글램핑장|키즈카페|스터디카페|셀프빨래방|코인노래방|노래방|당구장|볼링장|무인카페|무인편의점|셀프사진관|파티룸|스터디룸|애견카페|고양이카페|만화카페|보드카페|방탈출카페|동물카페|반려동물호텔|식물카페|화원|고물상|재활용센터|폐기물처리장|우체국|택배|숙박업소|와이파이|가전|가구|서랍(?!장)|옷장|화장실|샤워|창고|주방|책상|서재|신발(?!주걱|장)|베란다|테라스|충전(?!선|기(?:샵)?\s*\d)|마당|정원|자전거|킥보드|옥상|계단실|차량|카드|현금|도장|인감|서명|대출|할부|주소|주문|배송|휴대폰|스마트폰|휴대전화|컴퓨터|노트북|계정|로그인|신분증|여권|사본|통장|비밀번호|사진첩|앨범|약(?!속|정)|영양제|화장품|향수|안경|렌즈|우산(?!꽂이)|가방|책(?!정|임)|서류|칫솔|면도기|모자(?!라|란|람|이크)|장갑(?!차)|시계(?!열|추)|장신구|유모차|카시트|악기|운동기구|텐트|캠핑용품|낚시용품|골프채|스키장|스키(?!장)|보드(?!카페|게임)|카메라|드론|보드게임카페|보드게임(?!카페)|게임기|향초공방|향초(?!공방)|디퓨저|액자공방|액자(?!공방)|그림책방|그림(?!책방|자)|가습기|공기청정기|로봇청소기샵|로봇청소기(?!샵)|오토바이샵|오토바이(?!샵)|보트하우스|모터보트|보트(?!하우스)|서핑보드샵|서핑보드(?!샵)|패러글라이딩체험장|패러글라이딩장비|패러글라이딩(?!체험장|장비)|다이빙장비|다이빙샵|스쿠버다이빙|다이빙(?!장비|샵)|클라이밍센터|클라이밍장비|클라이밍(?!센터|장비)|스케이트보드샵|스케이트보드(?!샵)|롤러블레이드샵|롤러블레이드(?!샵)|전동휠샵|전동휠(?!샵)|패들보드샵|패들보드(?!샵)|카약체험장|카약샵|카약(?!체험장|샵)|윈드서핑체험장|윈드서핑장비|윈드서핑샵|윈드서핑(?!체험장|장비|샵)|세탁기샵|세탁기(?!샵)|건조기샵|건조기(?!샵)|에어컨샵|에어컨(?!샵)|냉장고샵|냉장고(?!샵)|전자레인지샵|전자레인지(?!샵)|식기세척기샵|식기세척기(?!샵)|커피머신샵|커피머신(?!샵)|토스터샵|토스터(?!샵)|전기포트샵|전기포트(?!샵)|선풍기샵|선풍기(?!샵)|히터샵|히터(?!샵)|제습기샵|제습기(?!샵)|드릴샵|드릴(?!샵)|망치샵|망치(?!샵)|사다리차|사다리샵|사다리(?!샵|차)|줄자샵|줄자(?!샵)|수평계샵|수평계(?!샵)|절단기샵|절단기(?!샵)|전지가위샵|전지가위(?!샵)|물뿌리개샵|물뿌리개(?!샵)|예초기샵|예초기(?!샵)|괭이샵|괭이(?!샵)|호스텔|호스샵|호스(?!샵|텔)|모종삽샵|모종삽(?!샵)|삽샵|삽(?![샵입화질목])|직수정수기샵|직수정수기(?!샵)|정수기샵|정수기(?!샵)|온수비데샵|온수비데(?!샵)|비데샵|비데(?!샵)|거위목수도꼭지샵|거위목수도꼭지(?!샵)|수도꼭지샵|수도꼭지(?!샵)|지문도어락샵|지문도어락(?!샵)|도어락샵|도어락(?!샵)|비디오인터폰샵|비디오인터폰(?!샵)|인터폰샵|인터폰(?!샵)|규조토발매트샵|규조토발매트(?!샵)|발매트샵|발매트(?!샵)|무선마사지기샵|무선마사지기(?!샵)|마사지기샵|마사지기(?!샵)|듀얼컨트롤러샵|듀얼컨트롤러(?!샵)|컨트롤러샵|컨트롤러(?!샵)|폴더블태블릿샵|폴더블태블릿(?!샵)|태블릿샵|태블릿(?!샵)|유선이어폰샵|유선이어폰(?!샵)|이어폰샵|이어폰(?!샵)|노이즈캔슬링헤드폰샵|노이즈캔슬링헤드폰(?!샵)|헤드폰샵|헤드폰(?!샵)|셀룰러스마트워치샵|셀룰러스마트워치(?!샵)|스마트워치샵|스마트워치(?!샵)|니트목도리샵|니트목도리(?!샵)|목도리샵|목도리(?!샵)|가죽벨트샵|가죽벨트(?!샵)|벨트샵|벨트(?!샵)|자수손수건샵|자수손수건(?!샵)|손수건샵|손수건(?!샵)|등산지팡이샵|등산지팡이(?!샵)|지팡이샵|지팡이(?!샵)|나무숟가락샵|나무숟가락(?!샵)|숟가락샵|숟가락(?!샵)|가스라이터샵|가스라이터(?!샵)|라이터샵|라이터(?!샵)|발목양말샵|발목양말(?!샵|목|장)|양말샵|양말(?!샵|목|장)|봉제인형샵|봉제인형(?!샵|극|뽑기)|인형샵|인형(?!샵|극|뽑기)|접이식돗자리샵|접이식돗자리(?!샵|장|집)|돗자리샵|돗자리(?!샵|장|집)|양은주전자샵|양은주전자(?!샵|받침|뚜껑)|주전자샵|주전자(?!샵|받침|뚜껑)|핸드믹서기샵|핸드믹서기(?!샵|통|날)|믹서기샵|믹서기(?!샵|통|날)|대용량보온병샵|대용량보온병(?!샵|마개|뚜껑)|보온병샵|보온병(?!샵|마개|뚜껑)|스테인리스포크샵|스테인리스포크(?!샵|꽂이|받침)|포크샵|포크(?!샵|꽂이|받침)|버터나이프샵|버터나이프(?!샵|집|날)|나이프샵|나이프(?!샵|집|날)|종이빨대샵|종이빨대(?!샵|꽂이|케이스)|빨대샵|빨대(?!샵|꽂이|케이스)|실리콘코스터샵|실리콘코스터(?!샵|세트|케이스)|코스터샵|코스터(?!샵|세트|케이스)|원목쟁반샵|원목쟁반(?!샵|받침|세트)|쟁반샵|쟁반(?!샵|받침|세트)|순면베갯잇샵|순면베갯잇(?!샵|세트|커버)|베갯잇샵|베갯잇(?!샵|세트|커버)|린넨식탁보샵|린넨식탁보(?!샵|세트|케이스)|식탁보샵|식탁보(?!샵|세트|케이스)|원목서랍장샵|원목서랍장(?!샵|손잡이|세트)|서랍장샵|서랍장(?!샵|손잡이|세트)|스테인리스압력솥샵|스테인리스압력솥(?!샵|뚜껑|세트)|압력솥샵|압력솥(?!샵|뚜껑|세트)|대용량에어프라이어샵|대용량에어프라이어(?!샵|커버|세트)|에어프라이어샵|에어프라이어(?!샵|커버|세트)|전기인덕션샵|전기인덕션(?!샵|커버|받침)|인덕션샵|인덕션(?!샵|커버|받침)|대리석협탁샵|대리석협탁(?!샵|받침|세트)|협탁샵|협탁(?!샵|받침|세트)|무선마우스샵|무선마우스(?!샵|패드|세트)|마우스샵|마우스(?!샵|패드|세트)|세라믹온풍기샵|세라믹온풍기(?!샵|커버|세트)|온풍기샵|온풍기(?!샵|커버|세트)|벽걸이텔레비전샵|벽걸이텔레비전(?!샵|받침|커버)|텔레비전샵|텔레비전(?!샵|받침|커버)|유리어항샵|유리어항(?!샵|받침|세트)|어항샵|어항(?!샵|받침|세트)|손목혈압계샵|손목혈압계(?!샵|케이스|세트)|혈압계샵|혈압계(?!샵|케이스|세트)|러닝운동화샵|러닝운동화(?!샵|케이스|세트)|운동화샵|운동화(?!샵|케이스|세트)|도자기머그컵샵|도자기머그컵(?!샵|받침|세트)|머그컵샵|머그컵(?!샵|받침|세트)|천연고무장갑샵|천연고무장갑(?!샵|걸이|세트)|고무장갑샵|고무장갑(?!샵|걸이|세트)|스펀지수세미샵|스펀지수세미(?!샵|걸이|세트)|수세미샵|수세미(?!샵|걸이|세트)|두루마리화장지샵|두루마리화장지(?!샵|걸이|케이스)|화장지샵|화장지(?!샵|걸이|케이스)|접이식양산샵|접이식양산(?!샵|꽂이|케이스)|양산샵|양산(?!샵|꽂이|케이스)|온열전기장판샵|온열전기장판(?!샵|커버|세트)|전기장판샵|전기장판(?!샵|커버|세트)|블루투스스피커샵|블루투스스피커(?!샵)|스피커샵|스피커(?!샵)|압력전기밥솥샵|압력전기밥솥(?!샵)|전기밥솥샵|전기밥솥(?!샵)|라탄빨래바구니샵|라탄빨래바구니(?!샵)|빨래바구니샵|빨래바구니(?!샵)|터치무드등샵|터치무드등(?!샵)|무드등샵|무드등(?!샵)|레이저프린터샵|레이저프린터(?!샵)|프린터샵|프린터(?!샵)|버블족욕기샵|버블족욕기(?!샵)|족욕기샵|족욕기(?!샵)|암막커튼샵|암막커튼(?!샵)|커튼샵|커튼(?!샵|봉)|이중창문샵|이중창문(?!샵)|창문샵|창문(?!샵|당|틀)|붙박이신발장샵|붙박이신발장(?!샵)|신발장샵|신발장(?!샵)|전신거울샵|전신거울(?!샵)|거울샵|거울(?!샵)|벽걸이달력샵|벽걸이달력(?!샵)|달력샵|달력(?!샵)|철제행거샵|철제행거(?!샵)|행거샵|행거(?!샵)|무선리모컨샵|무선리모컨(?!샵)|리모컨샵|리모컨(?!샵)|디지털체중계샵|디지털체중계(?!샵)|체중계샵|체중계(?!샵)|방수손전등샵|방수손전등(?!샵)|손전등샵|손전등(?!샵)|고속보조배터리샵|고속보조배터리(?!샵)|보조배터리샵|보조배터리(?!샵)|원목우산꽂이샵|원목우산꽂이(?!샵)|우산꽂이샵|우산꽂이(?!샵)|신발주걱샵|신발주걱(?!샵)|투명파리채샵|투명파리채(?!샵)|파리채샵|파리채(?!샵)|대형수건샵|대형수건(?!샵)|수건샵|수건(?!샵)|접이식드라이기샵|접이식드라이기(?!샵)|드라이기샵|드라이기(?!샵)|천연비누샵|천연비누(?!샵)|비누샵|비누(?!샵)|스팀다리미샵|스팀다리미(?!샵)|다리미샵|다리미(?!샵)|대용량면봉샵|대용량면봉(?!샵)|면봉샵|면봉(?!샵)|실크머리끈샵|실크머리끈(?!샵)|머리끈샵|머리끈(?!샵)|메모리폼베개샵|메모리폼베개(?!샵)|베개샵|베개(?!샵)|실리콘오븐장갑샵|실리콘오븐장갑(?!샵)|오븐장갑샵|오븐장갑(?!샵)|대용량키친타월샵|대용량키친타월(?!샵)|키친타월샵|키친타월(?!샵)|대형지퍼백샵|대형지퍼백(?!샵)|지퍼백샵|지퍼백(?!샵)|사각얼음틀샵|사각얼음틀(?!샵)|얼음틀샵|얼음틀(?!샵)|크리스털와인잔샵|크리스털와인잔(?!샵)|와인잔샵|와인잔(?!샵)|고속충전기샵|고속충전기(?!샵)|충전기샵|충전기(?!샵)|욕실슬리퍼샵|욕실슬리퍼(?!샵)|슬리퍼샵|슬리퍼(?!샵)|극세사담요샵|극세사담요(?!샵)|담요샵|담요(?!샵)|세탁세제샵|세탁세제(?!샵)|세제샵|세제(?!샵)|스테인리스텀블러샵|스테인리스텀블러(?!샵)|텀블러샵|텀블러(?!샵)|접이식빨래건조대샵|접이식빨래건조대(?!샵)|빨래건조대샵|빨래건조대(?!샵)|접이식장바구니샵|접이식장바구니(?!샵)|장바구니샵|장바구니(?!샵)|캔버스에코백샵|캔버스에코백(?!샵)|에코백샵|에코백(?!샵)|아기물티슈샵|아기물티슈(?!샵)|물티슈샵|물티슈(?!샵)|행주걸이샵|행주걸이(?!샵)|행주샵|행주(?!샵|걸이)|방수앞치마샵|방수앞치마(?!샵)|앞치마샵|앞치마(?!샵)|손톱깎이세트샵|손톱깎이세트(?!샵)|손톱깎이샵|손톱깎이(?!샵|세트)|색연필샵|색연필(?!샵)|연필샵|연필(?!샵)|볼펜심샵|볼펜심(?!샵)|볼펜샵|볼펜(?!샵|심)|가위샵|가위(?!샵)|마스킹테이프샵|마스킹테이프(?!샵)|테이프샵|테이프(?!샵)|스테이플러심샵|스테이플러심(?!샵)|스테이플러샵|스테이플러(?!샵|심)|포스트잇노트샵|포스트잇노트(?!샵)|포스트잇샵|포스트잇(?!샵|노트)|레고랜드샵|레고랜드(?!샵)|레고샵|레고(?!샵|랜드)|프라모델샵|프라모델(?!샵)|피규어샵|피규어(?!샵)|직소퍼즐샵|직소퍼즐(?!샵)|퍼즐샵|퍼즐(?!샵)|요가매트샵|요가매트(?!샵)|덤벨샵|덤벨(?!샵)|먼지털이샵|먼지털이(?!샵)|쓰레받기샵|쓰레받기(?!샵)|대걸레샵|대걸레(?!샵)|걸레받이샵|걸레받이(?!샵)|걸레샵|걸레(?!샵|받이)|빗자루샵|빗자루(?!샵)|청소기샵|청소기(?!샵)|프라이팬샵|프라이팬(?!샵)|냄비받침샵|냄비받침(?!샵)|냄비샵|냄비(?!샵|받침)|도마뱀샵|도마뱀(?!샵)|도마샵|도마(?!샵|뱀)|집게차|빨래집게샵|빨래집게(?!샵)|집게샵|집게(?!샵|차)|국자샵|국자(?!샵)|식칼샵|식칼(?!샵)|칼샵|칼(?![샵날집국자])|공유오피스|코워킹스페이스|사우나|찜질방|목욕탕|이발소|안경점|슈퍼|과일가게|채소가게|생선가게|커피숍|찻집|국밥집|고깃집|횟집|분식|떡볶이|김밥|치킨|피자|족발|중국집|일식|양식|뷔페|칼국수|냉면|막국수|삼계탕|추어탕|해장국|순대국|감자탕|설렁탕|곰탕|육개장|부대찌개|김치찌개|된장찌개|국밥|찌개|면옥|밥집|주점|포차|호프|베이커리|디저트|브런치|스터디|독서실|피시방|코인|세탁소|수선집|열쇠|공인중개사|중개사|법무사|세무사|회계사|치과|한의원|동물병원|어린이집|대학교|터널|시청|구청|군청|도청|주민센터|보건소|소방서|경찰서|도서관|체육관|운동장|공원|광장|터미널|정류장|주차장|휴게소|전망대|등대)(?!\s*\d[\d,.]*\s*(?:만원|만|원|%)))/g, '')
      .replace(/(?:원가|마진|하한|순익|순이익|이익|수익|이윤|적자|손해|손실|차익|본전|흑자|결손|채산|순수입|손익|순소득)\s*(?=(?:읍|면|군|시|구|대로|대교)(?:\s*\d+\s*(?:호|번지|번길|층)|\s*(?:현장|앞|에서|주소|근처|쪽|공사|안내|건물|마을|회관|집|가게|호|번지|번길|층|입니다|이에요|예요|$)))/g, '')
      .replace(/[\s\dㄱ-ㅎㅏ-ㅣ._\-/:]/g, '')
  );
};
// 손님·업체 글에 실리는 칸 정화 — 내부말이 섞인 칸은 일반 문구/빈 값으로 바꾼다.
const safeText = (v, fallback = '') => {
  const t = String(v || '').trim();
  return t && !internalNameHit(t) ? t : fallback;
};
// 라운드803: 줄을 쪼개면 내부말이 되는 조합(자재 사양 '김원' 다음 줄
// '가나다 타일')은 칸별 검사로는 안 잡혀 복사 게이트에서 막다른 길이 됐다.
// 화면 순서대로 이어 붙여 검사하고, 이어 붙였을 때만 금지어가 되는 뒤
// 줄은 뺀다 (보여주기 모드와 같은 규칙).
const dropSplitLines = (list) => {
  let acc = '';
  return (Array.isArray(list) ? list : []).filter((x) => {
    const t = String(x || '');
    // 라운드883: 줄을 공백 없이 붙이면 김마진 같은 이름의 성 앞 경계가
    // 지워져 오탐됐다. 공백을 넣어 붙여도 정규화가 지우므로 줄 쪼개기는 잡힌다.
    if (t && acc && internalNameHit(`${acc} ${t}`)) return false;
    acc = acc ? `${acc} ${t}` : t;
    return true;
  });
};
const bizNameOf = (c, fallback = '') => {
  const sup = getSupplier();
  return safeText(sup.name, '') || safeText(c?.businessName, '') || fallback;
};

// 라운드773: 규모·식별·하한·금액 판정은 플래그 하나만 믿지 않는다.
// 케이스(c)와 계산(calc) 어느 쪽에 미정 표시가 있어도, 서로 어긋나도
// 확정·발송을 막는 fail-closed 판정을 한곳에 둔다.
// 라운드783: 타입 변형 정규화 — needsCheck 'true'/1, stage 'Prelim'/'prelim ',
// belowFloor 'false'/0, finalQuote 'true' 같은 표기가 판정을 피해 가지 않게 한다.
// flagOn은 차단 플래그용(모르는 값은 켜진 것으로 본다), flagTrue는 확정·합의처럼
// 켜졌다고 믿어야 여는 값용(명확히 참인 표기만 받는다).
const flagOn = (v) => {
  if (v === undefined || v === null || v === false || v === 0) return false;
  if (typeof v === 'string') return !['', 'false', 'no', '0'].includes(v.trim().toLowerCase());
  return true;
};
const flagTrue = (v) => v === true || v === 1
  || (typeof v === 'string' && ['true', 'yes', '1'].includes(v.trim().toLowerCase()));
const stageOf = (c) => String(c?.stage || '').trim().toLowerCase();
// 숫자·숫자 문자열만 금액으로 받는다 (true·[30]·{}·''는 누락으로 본다).
const numStrict = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && /^-?\d+(?:\.\d+)?$/.test(v.trim())) return Number(v.trim());
  return null;
};
const sizeBlocked = (c, calc) => flagOn(calc?.sizeUnknown) || flagOn(calc?.sizeUnconfirmed)
  || flagOn(calc?.sizeEstimated) || flagOn(c?.sizeUnknown) || flagOn(c?.sizeUnconfirmed)
  || flagOn(c?.sizeEstimated);
// 라운드793: 단위가 아는 단위가 아니거나(광년·pyung·평형) 규모가 가족
// 현장 상한을 한참 넘으면(99999평·9999칸) 문서에는 '규모 미정'으로
// 찍히는데 게이트만 통과해 가정 금액이 그대로 복사됐다. pricing
// sizeText와 같은 단위 목록으로 보고, 상한 초과도 규모 미정으로 본다.
// 단위 목록은 constants SIZE_UNITS(평·㎡·m·칸·개·개소·톤·명·일)에
// 분류가 품목 철거에서 쓰는 대(실외기 1대)·짝을 더한 것이다.
const SIZE_UNIT_CAPS = { '평': 5000, '㎡': 16500, m: 5000, '개소': 5000, '개': 5000, '톤': 5000, '칸': 1000, '명': 1000, '짝': 5000, '대': 5000, '일': 1000 };
const sizeEmpty = (c) => {
  const v = c?.sizeValue;
  const num = typeof v === 'number' ? v : parseFloat(String(v ?? '').trim());
  // 단위는 sizeText와 똑같이 정확히 맞아야 한다 ('평 '처럼 공백이 붙으면
  // 문서에는 규모 미정으로 찍히는데 게이트만 통과하던 구멍).
  const unit = String(c?.sizeUnit || '');
  if (!(Number.isFinite(num) && num > 0)) return true;
  const cap = SIZE_UNIT_CAPS[unit];
  return cap === undefined || num > cap;
};
// 규모 플래그가 없어도 규모 칸이 비면 가정 규모 금액이다.
const sizeUnknownDoc = (c, calc) => sizeBlocked(c, calc) || sizeEmpty(c);
const identifyMissingOf = (calc) => {
  const m = calc?.identifyMissing;
  if (Array.isArray(m)) return m.filter((x) => x !== undefined && x !== null && String(x).trim() !== '');
  if (typeof m === 'string') return m.trim() ? [m] : [];
  if (m && typeof m === 'object') return Object.keys(m).filter((k) => m[k]);
  return m ? [m] : [];
};
const identifyInconsistent = (calc) => flagTrue(calc?.identifyComplete) && identifyMissingOf(calc).length > 0;
const floorInconsistent = (calc) => {
  const price = Number(calc?.clientPrice);
  if (!(price > 0) || !Number.isFinite(price)) return false;
  const floor = Number(calc?.effectiveFloorPrice ?? calc?.floorPrice);
  if (!Number.isFinite(floor) || floor <= 0) return true;
  // 라운드783: belowFloor 'false'/0/'true'/1 표기도 금액·하한과 맞춰 본다.
  const below = calc?.belowFloor;
  const belowBool = typeof below === 'boolean' ? below
    : flagTrue(below) ? true
      : (below === 0 || (typeof below === 'string' && ['false', 'no', '0'].includes(below.trim().toLowerCase()))) ? false
        : null;
  if (belowBool === null) return true;
  return belowBool !== (price < floor);
};
// 라운드783: 누락은 불일치다 — vatAmount·지급 단계 일부·planSum이 비면
// 합계가 맞는 것처럼 보여도 확정·발송하지 않는다. 음수·100% 초과 비율,
// 비율과 어긋난 지급 금액, planInvalid 문자열 표기도 불일치로 본다.
const amountMismatch = (c, calc) => {
  const price = numStrict(calc?.clientPrice);
  const final = numStrict(calc?.finalPrice);
  if (price === null || final === null) return true;
  const vat = numStrict(calc?.vatAmount);
  if (vat === null) return true;
  // 라운드793: 만원 단위 소수 금액(300.5만)은 내역 줄 합(301만)·합계
  // (300.5만)·지원금 총액(301만)이 서로 달라 손님 문서 안에서 금액이
  // 어긋난다. 만원 단위 정수로 맞춘 뒤 보내게 한다.
  if (!Number.isInteger(price) || !Number.isInteger(final) || !Number.isInteger(vat)) return true;
  const expectedVat = flagTrue(c?.includeVat) ? Math.round(price * 0.1) : 0;
  // 라운드803: 허용오차가 쌓이면 공급가 300+부가세 31≠합계 332, 지급합
  // 333인 문서가 게이트를 통과했다. 정상 계산(pricing)은 부가세 반올림·
  // 합계·지급합이 정확히 맞으므로 정수 금액은 정확히 맞아야 한다.
  if (vat !== expectedVat) return true;
  if (final !== price + vat) return true;
  const planSum = numStrict(calc?.planSum);
  if (planSum === null || Math.abs(planSum - 100) > 0.05) return true;
  if (flagOn(calc?.planInvalid)) return true;
  const pay = calc?.payments;
  if (!pay || typeof pay !== 'object' || Array.isArray(pay)) return true;
  // 라운드793: 계약금·중도금·잔금 말고 다른 지급 단계가 섞여 있으면
  // 문서 지급 조건(3단계)과 실제 지급 계획이 달라 불일치로 본다.
  if (Object.keys(pay).some((key) => !['deposit', 'mid', 'balance'].includes(key))) return true;
  let ratioSum = 0;
  let amountSum = 0;
  for (const key of ['deposit', 'mid', 'balance']) {
    const stage = pay[key];
    if (!stage || typeof stage !== 'object') return true;
    const ratio = numStrict(stage.ratio);
    const amount = numStrict(stage.amount);
    if (ratio === null || amount === null) return true;
    if (!Number.isInteger(amount)) return true;
    if (ratio < 0 || ratio > 100 || amount < 0) return true;
    // 비율은 입력·계산 모두 소수 첫째 자리까지다 — 33.333% 같은 표기가
    // 지급 조건에 그대로 찍히지 않게 한다.
    if (Math.abs(ratio * 10 - Math.round(ratio * 10)) > 1e-9) return true;
    // 단계 금액은 반올림·잔금 나머지로 최대 1만원까지만 어긋날 수 있다.
    // 비율 0인데 금액 2만원인 단계가 지급 조건에서 사라지던 구멍도 막는다.
    if (Math.abs(amount - (final * ratio) / 100) > 1) return true;
    ratioSum += ratio;
    amountSum += amount;
  }
  if (Math.abs(ratioSum - 100) > 0.1) return true;
  if (amountSum !== final) return true;
  // 라운드823: 합의 추가 줄 금액이 음수이거나 합계(공급가)를 넘으면 내역
  // 줄합이 합계와 어긋난 견적서·지원금 내역서가 게이트를 통과했다.
  // pricing은 추가 줄 금액을 0 이상으로 접으므로, 어긋난 계산은 막는다.
  const agreedExtras = (Array.isArray(calc?.items) ? calc.items : [])
    .filter((i) => i && flagTrue(i.isExtraLine) && flagTrue(i.agreed) && !flagOn(i.excluded));
  let extraSum = 0;
  for (const i of agreedExtras) {
    const d = numStrict(i.clientDelta);
    // 라운드833: 소수 합의금(30.5만)은 내역 줄(31만 반올림)과 합의금이
    // 어긋나고, pricing 상한(1억원)을 넘는 합의금은 계산 오염이다.
    if (d === null || d < 0 || !Number.isInteger(d) || d > 10000) return true;
    extraSum += d;
  }
  if (extraSum > price) return true;
  return false;
};
// 노무·폐기물 핵심 항목 제외 판정 — 인건비·인력비·운반비·처리비 동의어와
// conditional 'false' 표기도 같은 판정을 쓴다 (라운드783).
const criticalExcludedOf = (calc) => (Array.isArray(calc?.items) ? calc.items : [])
  .filter((i) => i && flagOn(i.excluded) && !flagTrue(i.conditional)
    && (/노무|폐기물|인건비|인력비|운반비|처리비/.test(`${i.category || ''} ${i.name || ''}`)
      || ['labor', 'waste', 'transport'].includes(i.axis)));
const workDaysInvalid = (c) => {
  const v = c?.workDays;
  if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '')) return false;
  if (typeof v !== 'number' && !(typeof v === 'string' && /^\d+(?:\.\d+)?$/.test(v.trim()))) return true;
  const n = Number(v);
  return !(Number.isFinite(n) && n > 0 && n <= 365);
};
const finiteOr0 = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
export function clientSafeTitle(c) {
  let t = String(c?.title || '').trim();
  if (!t || internalNameHit(t)) return '현장';
  // 가정 규모 현장의 제목에 남은 가정 규격('3.2m 주방')을 손님 글에 싣지 않는다 (라운드12)
  if (c?.sizeEstimated) t = t.replace(/\d+(?:\.\d+)?\s*(?:평|㎡|칸|개소|톤|명|m)/g, '').replace(/\s{2,}/g, ' ').trim();
  return t || '현장';
}
const placeOf = (c) => (c?.location && !internalNameHit(c.location) ? c.location : clientSafeTitle(c)); // 라운드701 장소 칸 내부말 누출 방지

// 규모 미정 본문에서 가정 규격을 걷어낸다 (라운드12) — '규모 미정(추정) · 13.2㎡ 타일 ·
// 타일 7.7만/㎡'처럼 가정 면적·단가가 손님 문자에 확정처럼 남지 않게 한다.
export function stripAssumedSpec(text) {
  return String(text || '')
    .split('·')
    .map((part) => part.trim())
    .filter((part) => part && !/규모 미정|규모 미입력/.test(part) && !/\d[\d.,]*\s*만\s*(\/|원|$)/.test(part))
    .map((part) => part.replace(/\d+(?:\.\d+)?\s*(?:평|㎡|칸|개소|톤|명|m)/g, '').replace(/\s{2,}/g, ' ').trim())
    .filter(Boolean)
    .join(' · ');
}

// 직접 입력한 공종 이름은 문서 제목·문자에 그대로 쓴다.
export function tradeLabelOf(c, calcOrTrade) {
  const trade = typeof calcOrTrade === 'string' ? calcOrTrade : calcOrTrade?.trade || c?.trade;
  const custom = String(c?.tradeName || '').trim();
  // 라운드722: 직접 입력 공종명에 내부말(최소선 300 공사)이 있으면 제목에 싣지 않는다.
  if (custom && (trade === 'custom' || trade === 'unclassified')) return internalNameHit(custom) ? '공사' : custom;
  // 복합은 실제 켜 둔 공종으로 부른다 — 철거+정지 견적서가 '복합 인테리어'가 되면 안 된다
  if (trade === 'combined') return combinedTitle(scopeList(c));
  if (trade === 'unclassified') return '공사';
  return (TRADES[trade] || TRADES.unclassified).label;
}

export function tradeShortOf(c, calcOrTrade) {
  const trade = typeof calcOrTrade === 'string' ? calcOrTrade : calcOrTrade?.trade || c?.trade;
  const custom = String(c?.tradeName || '').trim();
  // 라운드722: 직접 입력 공종명에 내부말(최소선 300 공사)이 있으면 제목에 싣지 않는다.
  if (custom && (trade === 'custom' || trade === 'unclassified')) return internalNameHit(custom) ? '공사' : custom;
  if (trade === 'combined') return combinedTitle(scopeList(c));
  if (trade === 'unclassified') return '공사';
  return (TRADES[trade] || TRADES.unclassified).short;
}

const EXCLUDED = {
  demolition: [
    '가전·가구 등 생활폐기물 내보내기(철거 전 손님 준비)',
    '유리·간판·에어컨 실외기 철거',
    '석면 발견 시 조사·해체·처리',
    '구조 보강·구조도면 작성',
    '전기·수도·가스 관청 인입공사',
  ],
  wallpaper: [
    '곰팡이·누수 보수 및 균열 보수',
    '가구 이동·가전 분리',
    '전기 배선·조명 교체',
    '문·몰딩 교체',
  ],
  bathroom: [
    '급수·배수 배관 교체(오래된 배관)',
    '환풍기·욕실 환기 설비',
    '구조체 균열 보수',
    '욕실 가구·거울·선반',
    '바닥 콘크리트 두께 조정',
  ],
  kitchen: [
    '후드·가스레인지·식기세척기 등 가전',
    '급수·배수·가스 배관 옮기기',
    '벽체 철거·구조 변경',
  ],
  carpentry: ['도장·페인트 마감', '가구 속 수납 설계', '전기·조명 배선', '철거 후 구조 보강'],
  electric: ['한전 인입·계량기 증설', '소방 설비', '통신·인터넷 배선', '관공서 허가'],
  plumbing: ['상수도 끌어오는 공사', '가스 배관 옮기기', '보일러 본체 교체', '건물 배관 전체 교체'],
  film: ['유리 교체·샷시 시공', '철거·바탕 보수', '외부 간판 필름'],
  groundwork: ['인허가·측량', '구조 설계·감리', '지하 매설물 이설', '폐기물 처리 허가'],
  combined: [
    '석면 발견 시 조사·해체·처리',
    '가전·가구 등 생활폐기물',
    '전기·수도·가스 승압 및 인입공사',
  ],
  unclassified: ['공종 확정 후 별도 협의'],
};

// 제외항목은 고정 문구가 아니라 실제 포함 범위와 맞춰 만든다 (라운드41).
// 포함된 간판·실외기·환풍기 등을 제외로 적으면 문서 안에서 모순이 된다.
export function excludedFor(c, calc, trade) {
  const base = [...(EXCLUDED[trade] || EXCLUDED.unclassified)];
  const includedText = [
    ...(Array.isArray(calc?.items) ? calc.items : []).filter((i) => i && !flagOn(i.excluded) && Number(i.amount) !== 0).map((i) => `${i.name || ''} ${i.detail || ''}`),
    calc?.clientSummary || '', calc?.targetSummary || '',
  ].join(' ');
  const includedPatterns = [
    [/간판/, /간판/],
    [/에어컨 실외기/, /실외기/],
    [/환풍기/, /환풍기|환기 설비/],
    [/욕실 가구·거울·선반/, /욕실 가구|거울|선반/],
    [/후드·가스레인지/, /후드|가스레인지/],
  ];
  let out = base.filter((line) => !includedPatterns.some(([lineRe, incRe]) => lineRe.test(line) && incRe.test(includedText)));
  if (c?.survey?.wasteExcluded === true) out.unshift('철거 폐기물 반출·처리(별도)');
  const scopeNames = { window: '창호', bathroom: '욕실', kitchen: '주방', wallpaper: '도배', demolition: '철거', carpentry: '목공', electric: '전기', plumbing: '설비', film: '필름', entrance: '현관' };
  (Array.isArray(c?.excludedScopes) ? c.excludedScopes : []).forEach((scope) => {
    const label = scopeNames[scope] || String(scope || '').replace(/^x:/, '');
    // 라운드722: 제외 범위 이름에 내부말이 있으면 문서에 싣지 않는다.
    if (label && !internalNameHit(label) && !out.some((line) => line.includes(label))) out.push(`${label} 공사`);
  });
  // 라운드722: 항목 제외로 뺀 줄은 문서 제외사항에 명시한다 — 손님이 포함된 줄로
  // 읽지 않게. 내부말이 섞인 이름은 일반 문구로 바꾼다.
  (Array.isArray(calc?.items) ? calc.items : []).filter((i) => i && flagOn(i.excluded) && !flagTrue(i.conditional)).forEach((i) => {
    const name = internalNameHit(i.name) ? '일부 항목' : clientSafeText(String(i.name || '일부 항목')).trim();
    const line = `${name} (합계 제외)`;
    if (name && !out.includes(line)) out.push(line);
  });
  return [...new Set(out)];
}

// 고객용 견적서 내역 — 실제 업체 견적서처럼 재료비·노무비·경비(폐기물·운반·식비·차비)를 나눠 쓴다.
// 금액은 '내가 부른 금액'(없으면 앱 계산가)을 원가 비중대로 나눈 값이라,
// 각 줄 금액의 합계는 공급가액과 1만원 단위까지 정확히 일치하고 원가·마진은 역산할 수 없다.
// 손님 문서에는 식비·교통비·연인원을 따로 적지 않는다 (일당 역산·내부 사정 노출 방지).
// 식비·교통비는 인건비 줄에 합쳐서만 보인다.
const CLIENT_COST_GROUPS = [
  { key: 'material', name: '자재비', desc: '마감재·작은 자재 (아래 사용 자재 참조)', unit: '식' },
  { key: 'labor', name: '공사 인력비', desc: '기술자·보조 인력 투입', unit: '식' },
  { key: 'waste', name: '폐기물 처리·운반비', desc: '철거 폐기물 상차·운반·처리', unit: '대' },
  { key: 'equip', name: '장비·운반비', desc: '사다리차·집게차·자재 운반', unit: '식' },
  { key: 'extra', name: '현장 조건 반영', desc: '가리기·신고·거주 중 관리 등', unit: '식' },
];

export function allocateClientLines(trade, calc, c) {
  const agreedExtras = (Array.isArray(calc?.items) ? calc.items : []).filter((i) => i && flagTrue(i.isExtraLine) && flagTrue(i.agreed) && !flagOn(i.excluded));
  const extraDelta = agreedExtras.reduce((sum, i) => sum + finiteOr0(i.clientDelta), 0);
  // 라운드773: Infinity 금액이 줄 금액으로 그대로 나가지 않게 한다.
  const price = Math.max(0, Math.round(finiteOr0(calc?.clientPrice)) - extraDelta);
  const items = (Array.isArray(calc?.items) ? calc.items : []).filter((i) => i && !flagOn(i.excluded) && !flagTrue(i.conditional) && !flagTrue(i.isExtraLine) && Number.isFinite(Number(i.amount)) && Number(i.amount) !== 0);
  // 공고는 설계내역서 확인 전 — 항목을 나눠 쓰면 엉뚱한 비중이 생긴다
  // 합의한 추가 작업 줄 — 이름에 내부 말이 있어도 줄을 버리지 않는다(버리면 줄합이 손님 가격와 어긋난다).
  // 내부 말은 안전한 이름으로 바꿔 금액만 남긴다.
  const extraClientLines = agreedExtras.map((i) => {
    let name = String(i.clientName || i.name || '추가 작업');
    if (internalNameHit(name) || /석면|최소(반영|출동|공사)/.test(name.replace(/\s+/g, ''))) name = '추가 작업';
    const amount = Math.round(finiteOr0(i.clientDelta));
    return { id: i.id, name: name === '추가 작업' ? '추가 작업' : `추가 작업 · ${name}`, desc: '손님과 합의한 추가 작업', amount, qty: 1, unit: '식', unitPrice: amount };
  });
  // 라운드823: 줄합 = 손님 가격 불변식은 조기 반환(공고·나눌 줄 없음)
  // 경로에서도 지킨다 — 합의 추가 줄 합이 공급가를 넘으면 줄합이 합계와
  // 어긋난 견적서가 그대로 나갔다 (게이트도 같은 상태로 막는다).
  const withLineInvariant = (allocated) => {
    const target = Math.round(finiteOr0(calc?.clientPrice));
    const diff = target - allocated.reduce((sum, l) => sum + (Number(l.amount) || 0), 0);
    if (diff !== 0 && allocated.length) {
      const big = allocated.reduce((a, l) => (Math.abs(l.amount) > Math.abs(a.amount) ? l : a), allocated[0]);
      if (big.amount + diff >= 0) {
        big.amount += diff;
        big.unitPrice = Math.round((big.amount / (big.qty || 1)) * 10) / 10;
      } else {
        allocated.push({ id: 'adjust', name: '공사 일체 조정', desc: '합의 금액 기준', amount: diff, qty: 1, unit: '식', unitPrice: diff });
      }
    }
    return allocated;
  };
  if (calc?.isBid) {
    const work = workTypeLabel(c?.bid?.workTypes) || '공고 공사';
    return withLineInvariant([
      {
        id: 'total',
        name: `${work} 일체`,
        desc: '설계내역서·물량 확정 후 세부 내역 제시',
        amount: price,
        qty: 1,
        unit: '식',
        unitPrice: price,
      },
      ...extraClientLines,
    ]);
  }

  const sumBy = (pred) => items.filter(pred).reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const money = (i) => (Number(i.amount) || 0) > 0;
  const catOf = (i) => String(i.category || '');
  const weights = {
    material: sumBy((i) => catOf(i) === '자재' && money(i)),
    // 식비·교통비(crew_cost)는 따로 보여 주지 않고 인력비에 합친다
    labor: sumBy((i) => catOf(i) === '노무'),
    waste: sumBy((i) => (catOf(i) === '폐기물' || catOf(i) === '추가(폐기물)') && money(i)),
    equip: sumBy((i) => (catOf(i) === '장비' || catOf(i) === '추가(운반)') && money(i)),
    extra: sumBy((i) => /^추가\((현장|디테일|규제|구조|공고)\)$/.test(catOf(i)) && money(i)),
  };
  const live = CLIENT_COST_GROUPS.filter((g) => weights[g.key] > 0);
  if (!live.length || price <= 0) {
    return withLineInvariant([{ id: 'total', name: '공사 일체', desc: '현장 조건에 맞춘 공사', amount: price, qty: 1, unit: '식', unitPrice: price }, ...extraClientLines]);
  }

  const totalWeight = live.reduce((s, g) => s + weights[g.key], 0);
  const raw = live.map((g) => (weights[g.key] / totalWeight) * price);
  const amounts = raw.map((v) => Math.floor(v));
  // 단수 조정 — 내림한 나머지 만원은 소수부가 큰 줄부터 1만원씩 더해 합계를 정확히 맞춘다
  const rest = Math.max(0, price - amounts.reduce((s, v) => s + v, 0));
  const order = raw.map((v, i) => ({ i, frac: v - Math.floor(v) })).sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < rest; k += 1) amounts[order[k % order.length].i] += 1;

  // 폐기물 차량 대수는 실제로 계산한 대수를 쓴다 (c.waste.trucks가 비어 있어도 1대처럼 보이지 않게)
  // 라운드803: 차량 대수 오타(9999대·2.7대)가 견적서 수량·단가로 그대로
  // 나갔다 — pricing 차량 상한(100대)과 같은 기준으로 정수 대수만 쓴다.
  const trucks = Math.min(100, Math.max(1, Math.ceil(Number(calc?.wasteTrucks) || Number(c?.waste?.trucks) || 1)));
  const baseIncluded = baseIncludedFromCalc(calc, c);
  const hasBaseIncluded = !!baseIncluded;
  const descOf = (key) => {
    // 연인원·일당은 적지 않는다 (인건비 ÷ 연인원으로 일당이 역산된다)
    if (key === 'labor') return '기술자·보조 인력 투입';
    if (key === 'waste') return `폐기물 상차·운반·처리 (${trucks}대 기준)`;
    if (key === 'equip') return '사다리차·집게차·자재 운반';
    if (key === 'extra') {
      // 내부 항목명('소규모 현장 최소 반영'·'최소 출동비' 등)은 손님 문서에 적지 않는다 — 고정 문구만.
      // 라운드73: 기본 포함 공정(문·몰딩·도장·전기·설비·조명)이 이 줄에 섞여
      // 총액의 절반 가까이 되는데 '현장 조건'이라 적으면 손님이 오해한다.
      return hasBaseIncluded
        ? `${baseIncludedClientDesc(baseIncluded)} · 현장 조건 포함`
        : '현장 조건(운반·가리기·신고 등) 반영';
    }
    return null;
  };
  // 수량·단가는 실제로 믿을 수 있는 곳(폐기물 차량 대수)만 적는다.
  // 인건비·식비는 품삯 총액이라 '일식'으로 두고, 연인원은 설명에 적는다.
  const qtyOf = (key) => (key === 'waste' ? trucks : 1);
  const unitOf = (key) => (key === 'waste' ? '대' : '식');

  const allocated = live
    .map((g, i) => ({
      id: g.key,
      name: g.key === 'extra' && hasBaseIncluded ? '기본 포함 공정·현장 조건' : g.name,
      desc: descOf(g.key) || g.desc,
      amount: amounts[i],
      qty: qtyOf(g.key),
      unit: unitOf(g.key),
      unitPrice: Math.round((amounts[i] / qtyOf(g.key)) * 10) / 10,
    }))
    .filter((l) => l.amount !== 0);
  // 라운드73 줄 비중: 총액의 2%도 안 되는 '현장 조건 반영' 잔줄은 손님이
  // 그 줄만 깎아 달라는 다툼거리만 되고 공사 내용 설명이 안 된다. 가장 큰
  // 줄에 합쳐 줄합은 그대로 둔다 (금액 자체는 바뀌지 않는다).
  const tinyExtra = allocated.find((l) => l.id === 'extra' && allocated.length > 2
    && l.amount > 0 && l.amount <= 5 && price > 0 && l.amount / price < 0.02);
  if (tinyExtra) {
    const big = allocated.filter((l) => l !== tinyExtra)
      .reduce((a, l) => (l.amount > a.amount ? l : a));
    big.amount += tinyExtra.amount;
    big.unitPrice = Math.round((big.amount / (big.qty || 1)) * 10) / 10;
    allocated.splice(allocated.indexOf(tinyExtra), 1);
  }
  allocated.push(...extraClientLines);
  return withLineInvariant(allocated);
}

// 복합 현장 견적서에 '무엇이 포함됐는지' 공정 이름으로 적는다 (금액은 위 내역표에)
const SCOPE_TITLES = {
  demolition: ['철거·해체', '기존 마감 철거·폐기물 내보내기'],
  groundwork: ['기초·정지', '터파기·다짐·되메우기'],
  wallpaper: ['도배·장판', '기존 벽지 제거·초배·도배·장판'],
  floor: ['바닥 (장판·데코타일·강마루)', '기존 바닥 철거·바닥재 시공·걸레받이'],
  paint: ['도장·페인트', '퍼티·하도·본도 2회'],
  bathroom: ['욕실 리모델링', '철거·방수·타일·도기 교체'],
  kitchen: ['주방 (싱크대·상판)', '싱크대·상판·수전·후드'],
  entrance: ['현관 (중문·신발장·타일)', '중문·신발장·현관 타일'],
  plaster: ['바닥 미장', '몰탈 미장·굳히기'],
  carpentry: ['문·몰딩', '문틀·몰딩·걸레받이'],
  electric: ['전기·조명', '스위치·콘센트·조명'],
  window: ['창호', '창호 교체·단열'],
};


// 공정별 금액 — 손님 가격을 실제 견적 줄 비중으로만 나눈다.
// 공정으로 나눌 근거가 없는 줄은 '공통'으로 묶고, 임의로 균등 배분하지 않는다.
const PROCESS_PATTERNS = [
  ['bathroom', /욕실|방수|도기|타일공|bath_/],
  ['kitchen', /싱크대|상판|주방|후드|kitchen_/],
  ['entrance', /현관|중문|신발장/],
  ['groundwork', /터파기|기초|정지|다짐|되메우기|굴삭|골재|잔토|ground/],
  ['plaster', /미장|몰탈|plaster/],
  ['paint', /도장|페인트|퍼티|paint/],
  ['window', /창호|샷시|window/],
  ['electric', /전기|조명|스위치|콘센트|배선|electric/],
  ['carpentry', /문틀|몰딩|목공|가벽|석고|carpentry/],
  ['floor', /장판|데코타일|강마루|바닥재|floor/],
  ['wallpaper', /벽지|도배|초배|wallpaper|labor_wall|submat/],
  ['demolition', /철거|해체|폐기물|demolition|partial_/],
];

export function allocateProcessLines(calc, c) {
  const price = Math.round(finiteOr0(calc?.clientPrice));
  if (!(price > 0)) return [];
  const trade = calc?.trade || c?.trade || 'unclassified';
  if (calc?.isBid) {
    return [{ key: 'bid', name: workTypeLabel(c?.bid?.workTypes) || '공고 공사', desc: '설계내역서·물량 확정 후 세부 내역 제시', amount: price }];
  }
  const agreedExtras = (Array.isArray(calc?.items) ? calc.items : []).filter((i) => i && flagTrue(i.isExtraLine) && flagTrue(i.agreed) && !flagOn(i.excluded));
  const extraTotal = agreedExtras.reduce((s, i) => s + Math.round(finiteOr0(i.clientDelta)), 0);
  const basePrice = price - extraTotal;
  const selected = trade === 'combined' && Array.isArray(c?.subScopes)
    ? c.subScopes.filter((sc) => SCOPE_TITLES[sc])
    : [];
  let groups;
  if (!selected.length && trade !== 'combined') {
    groups = [{ key: trade, name: tradeShortOf(c, calc), desc: clientScopeText(c, calc), weight: 1 }];
  } else {
    const weights = new Map();
    const items = (Array.isArray(calc?.items) ? calc.items : []).filter((i) => i && !flagOn(i.excluded) && !flagTrue(i.conditional) && !flagTrue(i.isExtraLine) && Number.isFinite(Number(i.amount)) && Number(i.amount) !== 0);
    items.forEach((i) => {
      const text = `${i.id || ''} ${i.name || ''}`;
      let key = 'common';
      // 라운드73: '올수리 기본 포함 공정(문·몰딩·도장·전기·설비·조명)' 한 줄이
      // 이름 속 '도장'에 걸려 도장 공정 44%로 보이던 왜곡 — 묶음 그대로 적는다.
      if (/기본 포함 공정/.test(text)) {
        key = 'baseIncluded';
      } else if (!/^(lift|protect|deposit|crew_cost|schedule_labor|residential)$/.test(String(i.id || ''))) {
        // 운반·가리기·신고·식비·일수 조정은 특정 공정으로 지어내지 않는다.
        const hit = PROCESS_PATTERNS.find(([, re]) => re.test(text));
        if (hit) key = hit[0];
      }
      weights.set(key, (weights.get(key) || 0) + Number(i.amount));
    });
    const orderedKeys = [...selected, ...PROCESS_PATTERNS.map(([k]) => k).filter((k) => weights.has(k) && !selected.includes(k)), 'baseIncluded', 'common'];
    groups = orderedKeys
      .filter((key, idx, arr) => arr.indexOf(key) === idx)
      .map((key) => ({
        key,
        name: key === 'common' ? '공통' : key === 'baseIncluded' ? '기본 포함 공정' : SCOPE_TITLES[key][0],
        desc: key === 'common' ? '운반·가리기·현장 관리' : key === 'baseIncluded' ? baseIncludedClientDesc(baseIncludedFromCalc(calc, c)) : SCOPE_TITLES[key][1],
        weight: weights.get(key) || 0,
      }))
      .filter((g) => g.weight !== 0 || selected.includes(g.key));
  }
  const totalWeight = groups.reduce((s, g) => s + g.weight, 0);
  if (!groups.length || !totalWeight) {
    return [{ key: trade, name: tradeShortOf(c, calc), desc: clientScopeText(c, calc), amount: price }];
  }
  const amounts = groups.map((g) => (g.weight ? Math.round((g.weight / totalWeight) * basePrice) : null));
  const allocated = amounts.reduce((s, v) => s + (v || 0), 0);
  const diff = basePrice - allocated;
  if (diff !== 0) {
    let big = -1;
    amounts.forEach((v, i) => { if (v != null && (big < 0 || Math.abs(v) > Math.abs(amounts[big]))) big = i; });
    if (big >= 0) amounts[big] += diff;
  }
  const out = groups.map((g, i) => ({ key: g.key, name: g.name, desc: g.desc, amount: amounts[i] }));
  agreedExtras.forEach((i) => {
    let name = String(i.clientName || i.name || '추가 작업');
    if (internalNameHit(name) || /석면|최소(반영|출동|공사)/.test(name.replace(/\s+/g, ''))) name = '추가 작업';
    out.push({ key: `extra-${i.id || name}`, name: name === '추가 작업' ? '추가 작업' : `추가 작업 · ${name}`, desc: '손님과 합의한 추가 작업', amount: Math.round(finiteOr0(i.clientDelta)) });
  });
  return out;
}

// 확정 견적 판정 단일화 (라운드733 → 743 확장) — 견적서 제목·확정 특약·
// 보여주기 가견적 표시·안내 문자가 전부 이 판정을 본다. 게이트(docGate)가
// 막는 상태(규모 추정·공종 미정·석면 조사 전·노무/폐기물 제외·규모-가격
// 정합 미확인·기간/날짜 오류·극소 금액)에서는 문서 자체도 확정처럼
// 보이지 않게 한다. coherenceIssues/coherenceSignature는 아래에 선언돼
// 있지만 함수 선언이라 호출 시점에 쓸 수 있다.
function finalQuoteReadyInner(c, calc) {
  const trade = calc?.trade || c?.trade || 'unclassified';
  const blockers = [];
  if (!flagTrue(c?.finalQuote)) blockers.push('아직 최종 견적으로 확정하지 않았어요');
  if (!flagTrue(calc?.identifyComplete)) blockers.push('현장 확인이 아직 끝나지 않았어요');
  // 라운드773: 식별 완료라면서 남은 확인 목록이 있으면 확정하지 않는다.
  if (identifyInconsistent(calc)) blockers.push('현장 확인이 아직 끝나지 않았어요');
  if (stageOf(c) === 'prelim') blockers.push('아직 가견적 단계예요');
  if (flagOn(calc?.belowFloor)) blockers.push('금액 확인이 아직 끝나지 않았어요');
  // 라운드773: belowFloor가 비었거나 금액·하한과 어긋나면 확정하지 않는다.
  if (floorInconsistent(calc)) blockers.push('금액 확인이 아직 끝나지 않았어요');
  if (amountMismatch(c, calc)) blockers.push('금액 확인이 아직 끝나지 않았어요');
  // 라운드773: 규모 플래그는 케이스·계산 어느 쪽에 있어도, 규모 칸이
  // 비어 있어도 최종 확정하지 않는다.
  if (sizeBlocked(c, calc) || sizeEmpty(c)) blockers.push('공사 규모가 아직 정해지지 않았어요');
  if (c?.scopeCheck?.question) blockers.push('공사 범위 확인이 아직 끝나지 않았어요');
  // 라운드803: docGate만 막고 확정 판정은 통과하던 상태(부른 금액 깨짐·
  // 장소/폐기물/지원금/원복 기준선 식별 게이트·원복 부분 힌트)에서도
  // 최종 견적서 제목·확정 문구·보여주기 확정 표시가 나갔다 — 같은 판정을 쓴다.
  const calledSet = c?.calledPrice !== null && c?.calledPrice !== undefined && String(c.calledPrice).trim() !== '';
  if (calledSet && !(Number(c.calledPrice) >= 1)) blockers.push('금액 확인이 아직 끝나지 않았어요');
  const idGateFinal = identifyGate(c, trade, calc);
  if (idGateFinal.placeGate || idGateFinal.wasteGate || idGateFinal.subsidyGate || idGateFinal.baselineGate) {
    blockers.push('현장 확인이 아직 끝나지 않았어요');
  }
  if (trade === 'demolition'
    && /원상복구|원복/.test(`${c?.notes || ''} ${c?.rawInput || ''}`)
    && /가벽|텍스|샷시/.test(`${c?.notes || ''} ${c?.rawInput || ''}`)
    && c?.demolition?.scopeConfirmed !== true && c?.demolition?.restoreScopeChecked !== true) {
    blockers.push('공사 범위 확인이 아직 끝나지 않았어요');
  }
  // 라운드753: 범위 미확인(needsCheck)인데 최종 제목·확정 특약이 나가고
  // 안내 문자에만 '범위 확인 후 다시 말씀'이 붙던 모순을 막는다.
  if (flagOn(c?.needsCheck)) blockers.push('공사 범위 확인이 아직 끝나지 않았어요');
  const rawIssue0 = c?.quoteIssuedAt || c?.createdAt || '';
  if (rawIssue0 && !isISODate(rawIssue0)) blockers.push('견적 발행 날짜 확인이 필요해요');
  // 라운드763: 미래 발행일은 오늘로 당겨 표시만 할 뿐 확정 판정은 통과해
  // 유효기간이 실제보다 길게 잡힌 최종 견적서가 나갔다.
  if (rawIssue0 && isISODate(rawIssue0) && String(rawIssue0) > kstToday()) blockers.push('견적 발행 날짜가 미래예요');
  const rawIssue = c?.quoteIssuedAt || c?.createdAt || kstToday();
  const issueDate = String(rawIssue) > kstToday() ? kstToday() : rawIssue;
  const validUntil = addDaysISO(issueDate, 14);
  if (!validUntil || validUntil < kstToday()) blockers.push(`견적 유효기간(${validUntil || '날짜 확인 필요'})이 지났어요`);
  // 라운드763: planSum NaN은 Math.abs(NaN-100)>0.05가 거짓이라 통과했다.
  // 라운드783: planSum 누락·planInvalid 'true' 표기도 지급 비율 미확인이다.
  if (numStrict(calc?.planSum) === null || Math.abs(numStrict(calc?.planSum) - 100) > 0.05 || flagOn(calc?.planInvalid)) {
    blockers.push('지급 비율 확인이 필요해요');
  }
  // 라운드763: 경고·줄 목록이 배열이 아닌 오염값이면 .filter에서 죽어
  // 확정 판정 자체가 무너졌다 — 배열로 접어 검사한다.
  const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []);
  const severe = asList(calc?.lineEditSevereWarnings).length
    ? asList(calc?.lineEditSevereWarnings)
    : asList(calc?.lineEditWarnings).filter((w) => /0원으로|음수|극단적으로/.test(String(w)));
  if (severe.length) blockers.push('금액 줄 확인이 필요해요');
  if (trade === 'unclassified') blockers.push('어떤 공사인지 아직 정해지지 않았어요');
  if (asbestosGateBlocked(c, trade)) blockers.push('석면 조사 확인이 아직 끝나지 않았어요');
  if (criticalExcludedOf(calc).length) blockers.push('제외한 항목 확인이 필요해요');
  if (c?.coherenceAck !== coherenceSignature(c, calc) && coherenceIssues(c, calc).length) {
    blockers.push('규모와 금액이 맞는지 확인이 필요해요');
  }
  const bandMax = Number(calc?.marketBand?.max) || Number(calc?.sanity?.band?.max) || 0;
  const price = Number(calc?.clientPrice) || 0;
  if (!calc?.isBid && bandMax > 0 && price > Math.max(bandMax * 4, bandMax + 5000)) {
    blockers.push('금액이 규모와 맞는지 확인이 필요해요');
  }
  // 라운드763: 음수·0 공사기간이 적혀 있어도 확정 판정을 통과했다.
  if (workDaysInvalid(c)) blockers.push('공사기간 확인이 필요해요');
  const start = c?.startDate || c?.dispatch?.date || '';
  if (start && !isISODate(start)) blockers.push('착공 날짜 확인이 필요해요');
  // 라운드753: 이미 지난 착공일의 기간이 최종 견적서에 확정처럼 실렸다.
  if (start && isISODate(start) && start < kstToday()) blockers.push('착공 날짜가 이미 지났어요');
  // 라운드763: Infinity 금액은 >=1을 통과해 최종 제목이 붙었다.
  if (!Number.isFinite(Number(calc?.clientPrice)) || !Number.isFinite(Number(calc?.finalPrice))
    || !(Number(calc?.clientPrice) >= 1) || !(Number(calc?.finalPrice) >= 1)) blockers.push('금액이 아직 정해지지 않았어요');
  return { ready: blockers.length === 0, blockers, validUntil };
}

// 라운드783: 확정 판정 자체가 던지면 확정으로 보지 않는다 (fail-closed).
export function finalQuoteReady(c, calc) {
  try {
    return finalQuoteReadyInner(c, calc);
  } catch {
    return { ready: false, blockers: ['금액 확인이 아직 끝나지 않았어요'], validUntil: '' };
  }
}

export function buildQuote(c, calc, design, waste) {
  const trade = calc?.trade || c?.trade || 'unclassified';
  const info = TRADES[trade] || TRADES.unclassified;
  const label = tradeLabelOf(c, trade);
  const asb = assessAsbestos(c?.asbestos || {});
  const lines = allocateClientLines(trade, calc, c);
  const scopeSpecs =
    trade === 'combined' && Array.isArray(c?.subScopes) && c.subScopes.length
      ? combinedScopeSpecs(design?.presetId, c.subScopes, calc?.materialSet?.tier || '표준')
      : [];
  // 자재를 안 쓰는 현장(철거·폐기물·인력)에 "사용 자재: 데코타일 기본"이 적히면
  // 손님은 자재까지 포함된 줄 읽는다 — 자재비가 잡힌 현장만 자재 목록을 넣는다.
  const hasMaterials = (Array.isArray(calc?.items) ? calc.items : []).some((i) => i && i.category === '자재' && Number(i.amount) > 0);
  // 라운드753: 자재 사양·선택 마감 원문에 내부말이 섞이거나 규모 미정인데
  // 수량(20롤)이 확정처럼 견적서에 실리던 경로를 자재 복사와 같은 규칙으로 막는다.
  const stripSpecQty = (t) => (sizeUnknownDoc(c, calc)
    ? t.replace(/\d+(?:\.\d+)?\s*(?:평|㎡|롤|개소|개|장|포|통|세트|칸|톤|명|m|박스|병|줄)/g, '').replace(/\s{2,}/g, ' ').trim()
    : t);
  const materialSpecs = hasMaterials
    ? dropSplitLines((scopeSpecs.length ? scopeSpecs : calc?.materialSet?.spec?.length ? calc.materialSet.spec : design?.combo || [])
      .map((x) => stripSpecQty(String(x || '').trim()))
      .filter((x) => x && !internalNameHit(x))
      .slice(0, 14))
    : [];

  // 라운드733·743: 확정 특약·최종 제목은 finalQuoteReady 단일 판정을 본다.
  const finalReady = finalQuoteReady(c, calc);
  const isFinalQuote = finalReady.ready;

  const clauses = [];
  if (sizeUnknownDoc(c, calc)) clauses.push('현장 규모가 아직 정해지지 않아, 본 금액은 규모를 가정한 추정입니다. 규모 확인 후 확정 금액을 다시 말씀드립니다.');
  const bundleInfo = baseIncludedFromCalc(calc, c);
  if (bundleInfo) clauses.push(`기본 포함 공정(${bundleInfo.processes.join('·')})은 한 묶음 금액입니다. 공정마다 금액을 나눠 정한 것이 아니므로, 하지 않는 공정이 있으면 그 공정만 빼는 방식이 아니라 범위를 확인해 다시 계산합니다.`);
  clauses.push(
    // 라운드701: 단계만 답사·계약으로 바꿔도 식별 전이면 확정 견적 문구가
    // 나갔다. 최종 견적 표시+식별 완료일 때만 확정으로 적는다.
    // 라운드722: 하한 아래 금액에 확정 특약을 붙이지 않는다.
    isFinalQuote
      ? '본 금액은 현장 본 기준 확정 견적입니다. 자재 수급 상황 변동 시 사전 협의합니다.'
      : '본 금액은 가견적이며, 현장 답사 후 확정됩니다(자재 수급·현장 여건에 따라 ±5% 조정 가능).'
  );
  clauses.push(
    '처음 견적에 없는 추가 작업은 사진·사유·금액·일정 4가지를 문자나 서면으로 합의한 뒤 진행합니다. 말로만 정하면 나중에 금액 다툼이 생길 수 있습니다.'
  );
  if (trade === 'demolition') {
    clauses.push('폐기물 처리비는 차량 대수 기준으로 계산했습니다. 더 나오면 차 한 대 값만큼 추가되며, 작업 전에 먼저 알려드립니다.');
    clauses.push('철거 전 6부위(바닥·벽·천장·복도·승강기·인접세대)를 촬영해 보관하며, 공사 전 존재하던 파손은 배상 범위에서 제외됩니다.');
  }
  if (hasScope(c, 'bathroom')) {
    clauses.push('방수 시공 후 물을 채워 48시간 누수 확인을 거쳐 아래층 누수 확인 후 타일 시공합니다. 물을 채운 사진 3장(수위선·24시간·물 빼기 직전)을 보관합니다.');
    clauses.push('타일 시공 후 3일, 줄눈 시공 후 7일은 보행을 금지합니다. 보행 금지 기간 중 사용으로 발생한 파손은 하자 보수 대상이 아닙니다.');
    clauses.push('방수 하자보수 책임 기간은 3년입니다.');
  }
  // 복합·철거·토목 현장에 실제로 들어가는 공정만 특약을 넣는다
  if (trade !== 'demolition' && hasScope(c, 'demolition')) {
    clauses.push('철거 폐기물은 종류별로 나눠 내보내고, 계량증명서·처리확인서를 공사 완료 후 전달합니다.');
    clauses.push('철거 전 6부위(바닥·벽·천장·복도·승강기·인접세대)를 촬영해 보관하며, 공사 전 존재하던 파손은 배상 범위에서 제외됩니다.');
  }
  if (hasScope(c, 'groundwork')) {
    clauses.push('터파기 전 지하 매설물(배관·전선) 위치를 확인하며, 도면·지자체 확인으로 파악되지 않은 매설물 손상은 상호 협의해 처리합니다.');
    clauses.push('남는 흙과 골재는 허가업체를 통해 내보내고 들여오며, 처리 확인서를 보관합니다.');
    clauses.push('되메우기 후 지반 침하는 6개월간 보수합니다(구조물 하중 부위 제외).');
  }
  if (trade === 'wallpaper') {
    clauses.push('기존 벽지 제거 후 벽 상태에 따라 초배를 추가할 수 있으며, 추가 시 사전 고지합니다.');
  }
  if (trade === 'kitchen') {
    clauses.push('상판을 자른 뒤에는 수전 구멍 위치를 바꿀 수 없습니다. 현장에서 확정하고 주문합니다.');
  }
  if (asb.suspected) clauses.push(asb.clause);

  // 현장 변동은 원가 변동액·사유 원문을 손님 문서에 싣지 않는다.
  // 합의한 변동만 안전한 이름으로, 나머지는 '반영됨' 한 줄로만 보인다.
  const rawChangeLogs = Array.isArray(calc?.changeLogs) ? calc.changeLogs.filter((x) => x && typeof x === 'object') : [];
  const changeLines = [];
  // 라운드813: 변동 줄을 쪼개면 내부말이 되는 조합(김원 다음 줄 가나다
  // 작업)은 칸별 검사로는 안 잡혀 견적서 복사가 막다른 길이 됐다 — 화면
  // 순서대로 이어 붙여 검사하고 뒤 줄은 일반 문구로 바꾼다.
  let changeAcc = '';
  rawChangeLogs.forEach((l) => {
    if (flagTrue(l.agreed)) {
      let item = clientSafeText(String(l.item || '추가 작업'));
      if (!item || internalNameHit(item) || /석면|최소/.test(item)) item = '합의한 현장 변동';
      if (changeAcc && internalNameHit(changeAcc + item)) item = '합의한 현장 변동';
      changeAcc += item;
      changeLines.push({ item, agreed: true });
    }
  });
  if (rawChangeLogs.some((l) => !flagTrue(l.agreed))) changeLines.push({ item: '답사 후 현장 변동 반영됨', agreed: false });

  // 손님 문서에는 내부 원가·양중비 같은 우리 사정이 들어가지 않는다.
  const notes = [];
  if (c?.survey?.loadBearingWall) notes.push('내력벽 철거는 구조검토 없이 착공할 수 없습니다. 착공 전 구조기술사 검토가 필요합니다.');
  if (design?.detailRows?.length) {
    const labels = dropSplitLines(design.detailRows.map((d) => safeText(d?.label, '')).filter(Boolean));
    const dDays = Number(design.days);
    if (labels.length) notes.push(`선택 마감(${labels.join(', ')}) 포함${Number.isFinite(dDays) && dDays > 0 && dDays <= 365 ? ` — 공사 기간 ${dDays}일이 추가됩니다` : ''}.`);
  }

  // 공사 범위 줄에도 내부 요약 원문을 그대로 싣지 않는다 — 손님용으로 걸러낸 문장만
  const safeSummary = (() => {
    let t = clientSafeText(calc?.clientSummary || calc?.targetSummary || '');
    if (/\d단계에서|포함 공종을|켜면 정확해집니다|넣으면 정확해집니다|가산출/.test(t) || internalNameHit(t)) {
      t = '포함 범위를 확인한 뒤 확정합니다.';
    }
    if (sizeUnknownDoc(c, calc)) t = stripAssumedSpec(t);
    return t;
  })();
  const baseLines = safeSummary ? [{ name: '공사 범위', detail: safeSummary, amount: null }] : [];
  const scopeLines = allocateProcessLines(calc, c).map((sl) => ({
    ...sl,
    name: internalNameHit(sl.name) ? '공사' : sl.name,
    desc: internalNameHit(sl.desc) ? '' : sl.desc,
  }));

  // 라운드783: 지급 단계가 null·일부 누락이어도 문서 생성이 죽지 않는다
  // (금액 불일치는 amountMismatch 게이트가 막는다).
  const payStage = (v) => ({
    ratio: numStrict(v?.ratio) ?? 0,
    amount: numStrict(v?.amount) ?? 0,
  });
  const pay = {
    deposit: payStage(calc?.payments?.deposit),
    mid: payStage(calc?.payments?.mid),
    balance: payStage(calc?.payments?.balance),
  };
  const depositRatio = pay.deposit.ratio;
  const midRatio = pay.mid.ratio;
  const balanceRatio = pay.balance.ratio;

  // 견적서 기본정보 — 실제 업체 견적서처럼 견적번호·유효기간·공사기간을 적는다
  // 라운드161: 불러온 저장본·기기 시계 오류로 발행일이 미래면 작성일이 미래인
  // 견적서가 나가고 유효기간도 그만큼 늘어난다 — 오늘로 당긴다.
  const rawIssue = c?.quoteIssuedAt || c?.createdAt || kstToday();
  // 라운드753: 깨진 발행일이 작성일·견적번호에 원문으로 실렸다.
  const issueDate = isISODate(rawIssue) && String(rawIssue) <= kstToday() ? rawIssue : kstToday();
  const sched = calendarSchedule(c, calc, design?.days || 0);
  const startISO = c?.startDate || c?.dispatch?.date || '';
  // 라운드773: 착공일 칸 원문(내부말 등)이 기간 문구에 그대로 실리지 않게 한다.
  const periodText = startISO && isISODate(startISO)
    ? `${korDateLabel(startISO)} ~ ${korDateLabel(addDaysISO(startISO, sched.calendarDays - 1))} (${periodDaysLabel(sched)})`
    : startISO
      ? `착공일 확인 필요 (${periodDaysLabel(sched)})`
      : `${periodDaysLabel(sched)} (일정 협의)`;
  const idHash = Array.from(String(c?.id || c?.title || 'ASM')).reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 1000, 7);
  const quoteNo = `Q-${String(issueDate).replace(/-/g, '').slice(2, 8)}-${String(idHash).padStart(3, '0')}`;

  return {
    // 라운드722: 변동 기록만으로 '최종 견적서'가 되지 않는다 — 최종 표시+식별 완료일 때만.
    title: (() => {
      const base = c?.bid?.title && !internalNameHit(c.bid.title) ? String(c.bid.title).slice(0, 40) : label;
      return `${base} ${isFinalQuote ? '최종 견적서' : '견적서'}`;
    })(),
    // 라운드743: 보여주기 모드가 같은 확정 판정을 쓰도록 문서에 실어 둔다.
    isFinalQuote,
    finalBlockers: finalReady.blockers,
    client: (c?.bid?.org && !internalNameHit(c.bid.org) ? c.bid.org : '') || (c?.clientName && !internalNameHit(c.clientName) ? c.clientName : '고객'),
    // 라운드793: 손님 '김원' + 현장 '가나다동'처럼 칸을 쪼개면 내부말이
    // 되는 조합은 복사 게이트에서 막혀 손님 이름을 고치라는 막다른
    // 길이 됐다. 보여주기 모드와 같이 뒤 칸을 일반 문구로 바꾼다.
    site: (() => {
      const clientField = (c?.bid?.org && !internalNameHit(c.bid.org) ? c.bid.org : '') || (c?.clientName && !internalNameHit(c.clientName) ? c.clientName : '고객');
      const siteField = c?.bid
        ? c.bid.site && c.bid.site !== c.bid.org && !internalNameHit(c.bid.site)
          ? c.bid.site
          : '공고 현장(발주처 확인)'
        : placeOf(c);
      return internalNameHit(clientField + siteField) && !internalNameHit(siteField) ? '현장' : siteField;
    })(),
    size: sizeText(c),
    date: issueDate,
    baseLines,
    scopeLines,
    lines,
    materialSpecs,
    summary: sizeUnknownDoc(c, calc) && safeSummary ? `규모 미정 — 아래 금액은 규모를 가정한 추정입니다. ${safeSummary}` : safeSummary,
    changeLines,
    quoteNo,
    issueDate,
    validUntil: addDaysISO(issueDate, 14),
    periodText,
    basePrice: finiteOr0(calc?.baseClientPrice),
    appPrice: finiteOr0(calc?.appClientPrice ?? calc?.clientPrice),
    calledPrice: calc?.calledPrice ?? null,
    adjustmentTotal: finiteOr0(calc?.adjustmentTotal),
    subtotal: finiteOr0(calc?.clientPrice),
    vat: finiteOr0(calc?.vatAmount),
    total: finiteOr0(calc?.finalPrice),
    // 부가세 토글과 문서 표기를 일치시킨다 — 별도면 '포함 시 총액'까지 적어 모호함을 없앤다
    vatIncluded: flagTrue(c?.includeVat),
    // 라운드158: '세금계산서 발행' 체크가 어디에도 안 나타나 손님과 약속이 문서에 없었다
    vatNote: (flagTrue(c?.includeVat)
      ? '부가세 포함 금액입니다.'
      : `부가세 별도 금액입니다. 세금계산서 발행 시 부가세 10%가 더해져 총 ${wonFull(Math.round((calc?.clientPrice || 0) * 1.1))}입니다.`)
      + (flagTrue(c?.taxInvoice) ? ' 세금계산서를 발행해 드립니다.' : ''),
    excluded: excludedFor(c, calc, trade),
    clauses,
    notes,
    asbestos: asb,
    paymentPlan: { deposit: depositRatio, mid: midRatio, balance: balanceRatio },
    payments: pay,
    supplier: (() => {
      const sup = getSupplier();
      return {
        name: safeText(sup.name, '') || safeText(c?.businessName, ''),
        owner: safeText(sup.owner, ''),
        bizNo: safeText(sup.bizNo, ''),
        phone: safeText(sup.phone, ''),
        address: safeText(sup.address, ''),
        account: safeText(sup.account, ''),
      };
    })(),
    paymentText: (() => {
      // 실제 단계 구성으로 문구를 만든다 — 계약금 0·중도금 50을 '완료 후 전액'이라 쓰면 안 된다 (라운드13 QA)
      // 라운드101: 비율·금액만 적으면 손님은 언제 내는지 모른다 — 단계마다 시점을 붙인다.
      const stages = [
        ['계약금', depositRatio, pay.deposit.amount, '계약할 때'],
        ['중도금', midRatio, pay.mid.amount, '공사 중간에'],
        ['잔금', balanceRatio, pay.balance.amount, '공사 끝나고 확인한 뒤'],
      ].filter(([, ratio, amount]) => ratio > 0 && amount > 0);
      if (!stages.length) return `완료 후 전액 ${won(calc?.finalPrice || 0)} 수금 (공사 끝나고 확인한 뒤)`;
      if (stages.length === 1 && stages[0][0] === '잔금') return `선금 없음 · 완료 후 전액 ${won(stages[0][2])} 수금 (공사 끝나고 확인한 뒤)`;
      const head = depositRatio === 0 ? '계약금 없음 · ' : '';
      return `${head}${stages.map(([label, ratio, amount, when]) => `${label} ${ratio}%(${won(amount)}, ${when})`).join(' · ')}`;
    })(),
    wasteSummary: '',
    subsidyLines: subsidyDisplayLines(c, calc),
  };
}

const TINY_PRICE_TEXT = '[금액 확인 필요]\n금액이 비어 있거나 1만원보다 작아 견적서를 만들 수 없습니다. 내가 부를 금액을 만원 단위로 먼저 넣어 주세요.';

export function quoteText(doc, calc) {
  if (!Number.isFinite(Number(doc?.total)) || !(Number(doc?.total) >= 1)) return TINY_PRICE_TEXT;
  const lines = [];
  lines.push(`[${doc.title}]`);
  lines.push(`${doc.client} / ${doc.site} / ${doc.size}`);
  lines.push(`작성일: ${doc.date} · 견적번호 ${doc.quoteNo} · 유효기간 ${doc.validUntil}까지`);
  lines.push(`공사기간: ${doc.periodText}`);
  // 라운드73 금액 위계: 합계가 내역 아래 묻히면 손님은 공정별 금액이나
  // 공급가를 총액으로 읽는다. 합계·부가세·유효기간·지급 조건을 맨 위에 둔다.
  lines.push('');
  lines.push(`■ 합계`);
  lines.push(` 합계: ${wonFull(doc.total)}${doc.vatIncluded ? ' (부가세 포함)' : ' (부가세 별도)'}`);
  lines.push(` 공급가: ${wonFull(doc.subtotal)}`);
  if (doc.vat) lines.push(` 부가세(10%): ${wonFull(doc.vat)}`);
  if (doc.vatNote) lines.push(` ${doc.vatNote}`);
  (doc.subsidyLines || []).forEach((l) => lines.push(` ${l}`));
  lines.push(` 지급 조건: ${doc.paymentText}`);
  lines.push(` 이 견적은 ${doc.validUntil}까지 유효합니다. 그 날짜가 지나면 금액을 다시 확인한 뒤 진행합니다.`);
  lines.push('');
  lines.push(`■ 공사 범위 (합계에 포함된 것)`);
  lines.push(doc.summary || doc.baseLines.map((b) => b.detail).filter(Boolean).join(' '));
  if (doc.scopeLines?.length) {
    lines.push('');
    lines.push('■ 공정별 금액');
    doc.scopeLines.forEach((s) => {
      lines.push(` · ${s.name}${s.amount != null ? ` — ${Math.round(s.amount).toLocaleString('ko-KR')}만원` : ''}${s.desc ? ` (${s.desc})` : ''}`);
    });
  }
  lines.push('');
  lines.push(`■ 공사 내역 (위 합계를 나눈 것입니다 — 따로 더하지 마세요)`);
  doc.lines.forEach((l) =>
    lines.push(
      ` · ${l.name} — ${l.amount}만원${l.desc ? ` (${l.desc})` : ''}${l.qty ? ` [${l.qty}${l.unit || ''} × ${l.unitPrice}만]` : ''}`
    )
  );
  if (doc.materialSpecs?.length) {
    lines.push('');
    lines.push(`■ 사용 자재`);
    doc.materialSpecs.forEach((s) => lines.push(` · ${s}`));
  }
  lines.push('');
  lines.push(`■ 제외 사항 (합계에 포함되지 않은 것)`);
  doc.excluded.forEach((e) => lines.push(` · ${e}`));
  lines.push('');
  lines.push(`■ 특약`);
  doc.clauses.forEach((cl, i) => lines.push(` ${i + 1}. ${cl}`));
  if (doc.changeLines.length) {
    lines.push('');
    lines.push('■ 현장 변동 반영 내역');
    doc.changeLines.forEach((l) => lines.push(` · ${l.item}`));
    lines.push(' 답사 후 현장 변동(추가·감소)은 위 공사 내역 금액에 반영되어 있습니다.');
  }
  if (doc.notes.length) {
    lines.push('');
    lines.push('■ 현장 안내');
    doc.notes.forEach((n) => lines.push(` · ${n}`));
  }
  const sup = doc.supplier || {};
  const supplierLines = [
    sup.name ? `상호: ${sup.name}` : '',
    sup.owner ? `대표: ${sup.owner}` : '',
    sup.bizNo ? `사업자등록번호: ${sup.bizNo}` : '',
    sup.phone ? `연락처: ${sup.phone}` : '',
    sup.address ? `주소: ${sup.address}` : '',
    sup.account ? `입금 계좌: ${sup.account}` : '',
  ].filter(Boolean);
  if (supplierLines.length) {
    lines.push('');
    lines.push('■ 업체 정보');
    supplierLines.forEach((l) => lines.push(` ${l}`));
  }
  return lines.join('\n');
}

// 발송 직전 제목·가격-입력 규모 정합 게이트 (라운드28, crossreview-r27 구조 가드 2)
// 분류가 어떤 어휘에서 틀리든, 입력에 평수+전체 공종 선언이 있는데 제목이
// 품목 철거이거나 가격이 전체 기준에 한참 못 미치면(과소), 반대로 규모 대비
// 가격이 비정상적으로 크면(과대) 발송 전에 확인을 받는다. 확인은
// coherenceAck 서명(제목·가격·규모·공종)으로 남겨, 값을 고치면 다시 묻는다.
// 원복 기준선 미확인 서명 (라운드31) — 기준선 답 없이 보내려면 지금 가격·규모에 대한
// 확인 서명이 있어야 하고, 가격·규모가 바뀌면 서명은 무효다.
export function coherenceSignature(c, calc) {
  // 라운드783: 구분자 결합 충돌('2'+'4평'='24'+'평', 300.1=300.4 반올림)을
  // 구조화 서명으로 막는다 — 값이 바뀌면 확인을 다시 받는다.
  // 라운드793: 판정 입력(요청 원문·메모·부분모드·시세 밴드·낮은 가격
  // 설명 축)이 서명에 없어, 확인을 한 번 누른 뒤 원문·밴드가 바뀌어
  // 새 정합 문제가 생겨도 옛 확인으로 게이트가 열렸다. 판정이 보는
  // 값을 전부 묶는다.
  const price = numStrict(calc?.clientPrice);
  const band = calc?.marketBand || calc?.sanity?.band || {};
  return JSON.stringify(['coherence-v3', String(c?.title || ''),
    price === null ? ['missing', String(calc?.clientPrice ?? '')] : ['n', price],
    [typeof c?.sizeValue, String(c?.sizeValue ?? '')],
    String(c?.sizeUnit || ''), String(calc?.trade || c?.trade || ''),
    String(c?.rawInput || ''), String(c?.notes || ''),
    String(c?.demolition?.mode || ''), String(calc?.demolitionKind || ''),
    String(c?.demolition?.scopeKind || ''), c?.demolition?.scopeConfirmed === true,
    c?.survey?.wasteExcluded === true, String(c?.survey?.subsidyBasis || ''),
    [numStrict(band.min), numStrict(band.max)],
    // 라운드823: 공고(isBid) 상태로 남긴 확인을 일반 견적에 재사용하거나
    // 케이스 공종만 바꾼 상태에 옛 확인이 붙지 않게 함께 묶는다.
    flagTrue(calc?.isBid), String(c?.trade || '')]);
}
export function coherenceIssues(c, calc) {
  const issues = [];
  const price = Number(calc?.clientPrice) || 0;
  if (!(price > 0)) return issues;
  const trade = calc?.trade || c?.trade || '';
  const input = String(c?.rawInput || c?.notes || ''); // 같은 글 중복 결합이 선언을 만들지 않게
  const declaredPyung = wholeScopeDeclaration(input);
  const title = String(c?.title || '');
  // ㎡ 제목·규모도 평으로 환산해 게이트에 넣는다 (라운드30 — 132㎡ 우회 차단)
  const titlePyung = (() => {
    const pm = title.match(/(\d+(?:\.\d+)?)\s*평/);
    if (pm) return parseFloat(pm[1]) || 0;
    const sm = title.match(/(\d+(?:\.\d+)?)\s*(?:㎡|m2|제곱미터)/);
    return sm ? Math.round(((parseFloat(sm[1]) || 0) / 3.3) * 10) / 10 : 0;
  })();
  const sizePyungOf = () => {
    const v = parseFloat(c?.sizeValue) || 0;
    if (!(v > 0)) return 0;
    if (c?.sizeUnit === '평') return v;
    if (c?.sizeUnit === '㎡') return Math.round((v / 3.3) * 10) / 10;
    return 0;
  };
  const band = calc?.marketBand || calc?.sanity?.band || {};
  const bandMin = Number(band.min) || 0;
  const bandMax = Number(band.max) || 0;
  const partialMode = c?.demolition?.mode === 'partial' || calc?.demolitionKind === 'partial';
  // 부정된 '만 철거'(파티션만 철거하는 게 아니에요)는 부분 제한이 아니라 전체 선언이다 (라운드29)
  const negatedOnly = /만\s*(?:철거|해체|제거|뜯|떼)[^.!?\n]{0,12}(?:아니|아닙|말고|하면\s*안|하지\s*마)/.test(input)
    || /(?:부분|일부)\s*(?:만|철거)[^.!?\n]{0,12}(?:아니|아닙)/.test(input);
  // 면제 축소 (라운드30, crossreview-r29 P1): 품목 명사·수량이 입력에 있다는 것만으로는
  // 정당한 부분철거로 보지 않는다 — "파티션 철거" 한 줄을 수동 24평 케이스에 붙이면
  // 구조 신호가 꺼지던 구멍이다. 면제는 명시적 '만' 제한, 부분/일부 선언, 그리고
  // 규모 바로 뒤에 품목이 붙은 문장("24평 간판 철거")만 받는다. 그 외 수동 부분
  // 케이스는 확인 1회(서명)로 해소된다 — 과차단 비용이 과소 발송 비용보다 싸다.
  const sizeAdjacentItem = !declaredPyung
    && /(\d+(?:\.\d+)?)\s*(?:평(?:형|대|타입)?|㎡|m2|제곱미터)\s*(?:아파트|상가|사무실|주택|빌라|오피스텔|가게|매장|학원|식당|카페)?\s*(?:등기구|분합창|조적기둥|몰딩|걸레받이|샷시|샤시|창호|싱크대|붙박이장|붙박이|가벽|칸막이|파티션|에어컨|간판|신발장|수납장|장판|타일|욕조|변기|세면대|보일러|후드|거울|선반|중문|현관문|문짝|조명|덕트|환풍기|아트월|텍스|칠판|데코타일|에폭시|바닥재|벽재|천장재|마감재|내장재|단열재|조명기구)/.test(input);
  const explicitOnly = !negatedOnly && (/[가-힣]{1,8}\s*만\s*(?:철거|해체|제거|뜯|떼)/.test(input)
    || /부분\s*철거|일부\s*(?:만|철거)/.test(input) || sizeAdjacentItem);
  // 전체 선언인데 품목 제목·부분 가격으로 내려간 경우 (과소 하이재크의 마지막 확인)
  if (declaredPyung >= 6 && trade === 'demolition' && partialMode && !explicitOnly) {
    issues.push(`입력은 ${declaredPyung}평 전체 철거로 보이는데 제목이 '${title}'이고 금액이 ${Math.round(price)}만원입니다. 전체 철거가 맞는지, 품목만 철거하는 게 맞는지 확인해 주세요. 확인 전에는 보낼 수 없습니다.`);
  }
  // 구조 신호 (라운드29, crossreview-r28 P1): 선언 정규식 하나에 게이트가 매달리지 않게
  // 규모+부분모드+가격비율로도 확인을 요구한다. rawInput을 지워도, 평형 표기여도 잡힌다.
  // 전체 마감철거+폐기물 별도여도 평당 6만 안팎이라 평당 4만 아래 부분가격은 규모와 안 맞는다.
  // 정당한 품목만 철거(명시적 '만')는 면제, 그 외 수동 부분 케이스는 확인 1회(서명)로 해소된다.
  const scalePyung = Math.max(sizePyungOf(), titlePyung, declaredPyung);
  if (trade === 'demolition' && partialMode && !explicitOnly && scalePyung >= 10
    && price < scalePyung * 4.5 && !issues.length) {
    issues.push(`${scalePyung}평 규모인데 제목이 '${title}'이고 금액이 ${Math.round(price)}만원(평당 ${(price / scalePyung).toFixed(1)}만원)입니다. 전체 철거가 맞는지, 품목만 철거하는 게 맞는지 확인해 주세요. 확인 전에는 보낼 수 없습니다.`);
  }
  // 제목 평수와 입력 전체 선언 평수가 어긋난 경우
  if (declaredPyung >= 6 && titlePyung > 0 && Math.abs(titlePyung - declaredPyung) / declaredPyung > 0.2) {
    issues.push(`입력 평수(${declaredPyung}평)와 제목 평수(${titlePyung}평)가 다릅니다. 어느 쪽이 맞는지 확인해 주세요. 확인 전에는 보낼 수 없습니다.`);
  }
  // 규모 대비 비정상 과소 — 전체 규모 제목인데 시세 하한의 절반 아래
  // 식별 답(폐기물 별도·지원금 차감·집기만 확인)이 있으면 낮은 가격이 설명되므로 면제한다.
  const sizePyung = sizePyungOf();
  const lowPriceExplained = c?.survey?.wasteExcluded === true || c?.survey?.subsidyBasis === 'net'
    || calc?.demolitionKind === 'fixture'
    || (c?.demolition?.scopeKind === 'fixture' && c?.demolition?.scopeConfirmed === true);
  if (!partialMode && sizePyung >= 10 && trade === 'demolition' && price < sizePyung * 4.5 && !lowPriceExplained) {
    // 구조 신호: 전체 제목인데 평당 4.5만 아래 — 폐기물 별도·지원금 차감·집기만 중 하나인지 확인
    // (라운드29 평당 4만 경계에서 96만이 열리던 것을 라운드30에 4.5만으로 올렸다)
    issues.push(`금액이 ${Math.round(price)}만원으로 ${sizePyung}평 전체 철거 기준(평당 4.5만원, 시세 하한의 절반)에도 못 미칩니다. 폐기물 별도·지원금을 뺀 금액·집기만 철거 중 무엇인지 확인해 주세요. 확인 전에는 보낼 수 없습니다.`);
  } else if (!partialMode && sizePyung >= 10 && ['demolition', 'wallpaper', 'combined'].includes(trade)
    && bandMin > 0 && price < bandMin * 0.55) {
    issues.push(`금액이 ${Math.round(price)}만원으로, ${sizePyung}평 규모 시세 하한(${Math.round(bandMin)}만원)의 절반에도 못 미칩니다. 범위가 빠졌거나 금액 오타가 아닌지 확인해 주세요. 확인 전에는 보낼 수 없습니다.`);
  }
  // 규모 대비 비정상 과대 — 기존 상한 게이트(4배)보다 앞에서 확인한다
  if (bandMax > 0 && price > Math.max(bandMax * 3, bandMax + 5000)) {
    issues.push(`금액이 ${Math.round(price).toLocaleString('ko-KR')}만원으로, 이 공종·규모 시세 상한(${Math.round(bandMax).toLocaleString('ko-KR')}만원)의 3배를 넘습니다. 추가 작업·금액 오타가 아닌지 확인해 주세요. 확인 전에는 보낼 수 없습니다.`);
  } else if (sizePyung > 0 && price > Math.max(sizePyung * 400, 10000)) {
    // 라운드813: 시세 밴드가 비어 있으면(계산 오염·백업 복원) 24평에
    // 999,999만원이 확정 견적·계약서로 그대로 나갔다. 밴드가 없어도
    // 규모 대비 극단 금액은 확인 서명 없이는 보내지 않는다 (평당
    // 400만원·최소 1억원까지는 올수리도 닿지 않는 넉넉한 상한이다).
    issues.push(`금액이 ${Math.round(price).toLocaleString('ko-KR')}만원으로, ${sizePyung}평 규모와 한참 다릅니다. 금액 오타(만원 단위)가 아닌지 확인해 주세요. 확인 전에는 보낼 수 없습니다.`);
  }
  return issues;
}

// 문서·문자 복사 게이트 — 상태에 맞지 않거나 필수 칸이 비면 복사·인쇄를 막는다.
// 기계치가 지어낸 날짜·계약이 들어간 문서를 그대로 보내는 사고를 막기 위한 장치다.
// 라운드763: 경고 목록이 배열이 아닌 오염값이면 게이트가 죽지 않게 접는다.
const severeWarningsOf = (calc) => {
  const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []);
  return asList(calc?.lineEditSevereWarnings).length
    ? asList(calc?.lineEditSevereWarnings)
    : asList(calc?.lineEditWarnings).filter((w) => /0원으로|음수|극단적으로/.test(String(w)));
};

function docGateInner(c, calc, kind, text = '') {
  const missing = [];
  // 라운드743: 모르는 문서 종류는 검사 없이 통과하지 않는다(fail-closed).
  const KNOWN_KINDS = ['quote', 'estimate', 'subsidy', 'contract', 'cert', 'notice', 'neighbor',
    'dispatch', 'water', 'walk', 'order', 'material', 'change', 'subsidyNotice', 'subsidyAgency'];
  if (!KNOWN_KINDS.includes(kind)) missing.push('알 수 없는 문서 종류라 보낼 수 없습니다. 문서 종류를 다시 확인해 주세요.');
  // 금액이 0·음수·비유한인 견적서·문자는 보내지 않는다 (금액 지우다 0이 남는 실수 차단)
  if (['quote', 'estimate', 'subsidy', 'contract'].includes(kind)) {
    const finalPrice = Number(calc?.finalPrice);
    const clientPrice = Number(calc?.clientPrice);
    const calledSet = c?.calledPrice !== null && c?.calledPrice !== undefined && String(c.calledPrice).trim() !== '';
    if (!Number.isFinite(finalPrice) || !Number.isFinite(clientPrice) || finalPrice <= 0 || clientPrice <= 0 || (calledSet && !(Number(c.calledPrice) > 0))) {
      missing.push('금액이 0원이거나 비어 있어 보낼 수 없습니다. 내가 부를 금액을 먼저 넣어 주세요.');
    } else if (finalPrice < 1 || clientPrice < 1 || (calledSet && Number(c.calledPrice) < 1)) {
      // 0.001만원(10원) 같은 극소 금액 — 만원 단위 입력 실수로 보고 막는다 (라운드10)
      missing.push('금액이 1만원보다 작습니다. 만원 단위로 넣었는지 확인해 주세요. (예: 300만원이면 300)');
    }
  }
  // 가격 상식 상한 (라운드14) — 백업 오염·합산 폭주로 시세 밴드를 한참 넘는 금액이
  // 복사 가능 상태로 나가지 않게 한다. 공고(수주금액 기준)는 밴드 비교 대상이 아니다.
  if (['quote', 'estimate'].includes(kind) && !calc?.isBid) {
    const bandMax = Number(calc?.marketBand?.max) || Number(calc?.sanity?.band?.max) || 0;
    const price = Number(calc?.clientPrice) || 0;
    if (bandMax > 0 && price > Math.max(bandMax * 4, bandMax + 5000)) {
      missing.push(`금액이 ${Math.round(price).toLocaleString('ko-KR')}만원으로, 이 공종·규모 시세 상한(${Math.round(bandMax).toLocaleString('ko-KR')}만원)을 한참 넘습니다. 추가 작업·줄 편집 금액에 오타나 깨진 값이 없는지 확인해 주세요. 확인 전에는 보낼 수 없습니다.`);
    }
  }
  // 규모 미정 — 가정 규모·가정 규격으로 만든 금액을 확정처럼 보내지 않는다.
  // 라운드9 복합·기타 → 라운드10 도배·철거 → 라운드11 전 공종(타일·주방·욕실·목공 등 포함)
  // → 라운드12 실접수 경로 연결(분류가 채운 가정 규모도 sizeUnknown/sizeEstimated로 막는다).
  // 추정 안내는 문자·견적서 본문에 그대로 남지만, 복사·발송은 규모 확인 뒤에만 열린다.
  // 라운드773: 규모 플래그는 케이스·계산 어느 쪽에 있어도 막는다.
  // 라운드783: 규모 칸이 비어 있어도 가정 규모 금액이라 같은 게이트를 건다.
  const sizeGateBlocked = sizeUnknownDoc(c, calc);
  if (['quote', 'estimate'].includes(kind) && sizeGateBlocked) {
    missing.push('규모가 아직 정해지지 않았습니다. 몇 평·몇 칸·길이가 얼마인지 확인한 뒤 보내세요. 지금 금액은 규모를 가정한 추정입니다.');
  }
  if (kind === 'order' && sizeGateBlocked) {
    missing.push('규모가 정해지지 않아 발주 수량을 확정할 수 없습니다. 몇 평인지 확인한 뒤 발주하세요.');
  }
  // 줄 편집 0원·음수 (라운드15 P2) — 경고만으로는 실수 편집이 그대로 나갔다.
  // 0원·음수 줄이 있으면 견적서·문자·발주를 막는다. 큰 폭 편집은 경고+신호등으로 둔다
  // (의도적 금액 조정까지 막으면 실사용이 막힌다). 무료로 해줄 줄은 줄을 지우는 쪽이 맞다.
  if (['quote', 'estimate', 'order'].includes(kind)) {
    const severe = severeWarningsOf(calc);
    if (severe.length) {
      missing.push(`금액 줄을 0원·음수·극단적인 금액으로 고친 상태입니다: ${severe.join(' ')} 2단계에서 금액을 되돌리거나 맞는 금액을 넣어 주세요. 확인 전에는 보낼 수 없습니다.`);
    }
  }
  // 범위·규모 확인 질문이 남아 있으면 발송 차단 (라운드13 QA: 부분 철거·규모 오타·애매한 부정)
  if (['quote', 'estimate', 'order'].includes(kind) && c?.scopeCheck?.question) {
    missing.push(c.scopeCheck.question);
  }
  // 제목·가격-입력 규모 정합 (라운드28) — 확인 서명이 지금 값과 같을 때만 통과
  if (['quote', 'estimate', 'order'].includes(kind) && !calc?.isBid
    && c?.coherenceAck !== coherenceSignature(c, calc)) {
    missing.push(...coherenceIssues(c, calc));
  }
  // 공종 미정 — 규모만 있어도 확정 견적으로 보내지 않는다 (내부 라벨 노출 방지)
  if (['quote', 'estimate', 'order'].includes(kind) && (calc?.trade || c?.trade) === 'unclassified') {
    missing.push('공종이 아직 정해지지 않았습니다. 1단계에서 어떤 공사인지 먼저 골라 주세요.');
  }
  // 지급 비율 합계가 100%가 아니면 견적서 지급 조건이 틀어진다
  if (['quote', 'estimate', 'contract'].includes(kind)
    && (numStrict(calc?.planSum) === null || Math.abs(numStrict(calc?.planSum) - 100) > 0.05)) {
    missing.push(`계약금·중도금·잔금 비율 합계가 ${calc?.planSum ?? '확인 필요'}%입니다. 4단계에서 합쳐서 100%로 맞춰 주세요.`);
  }
  // 라운드733: 60/60/-20처럼 음수 비율로 합계만 100으로 위장한 지급 계획 차단
  if (['quote', 'estimate', 'contract'].includes(kind) && flagOn(calc?.planInvalid)) {
    missing.push('계약금·중도금·잔금 비율에 음수나 100%를 넘는 값이 있습니다. 4단계에서 각 비율을 0~100%로 맞춰 주세요.');
  }
  // 식별 질문 게이트 재설계 (라운드29 분리 → 라운드30 트리거):
  //  - 기간 답을 건너뛰면 게이트가 꺼지던 우회를 막는다: 상가 30평+는 기간 무응답이어도
  //    폐기물·지원금 두 축을 처음부터 묻는다(답할수록 질문이 늘어나는 연쇄 해소).
  //  - 주거 현장에는 점포철거비 지원금 질문을 걸지 않는다(오발 제거). 폐기물 축은
  //    저가 프로필(하루/이틀)이 실제로 적용될 때만 주거에도 건다.
  //  - ㎡ 규모도 평으로 환산해 같은 구간에 넣는다. 범위를 확인한 현장(집기만·마감만·
  //    뜯기만·복구까지)은 범위 자체가 식별이라 이 게이트에서 면제한다.
  // 장소·식별 게이트 단일 판정 (라운드32): docs·EstimateTab·pricing·subsidy가
  // place.js 한 곳을 본다. 모르는 업종·오피스텔은 장소 질문으로 보내고, 추론값은
  // 부모님 답처럼 굳지 않는다.
  const idGate = identifyGate(c, calc?.trade || c?.trade, calc);
  if (['quote', 'estimate', 'order'].includes(kind) && idGate.placeGate) {
    missing.push('가게인지 집인지 아직 확인되지 않았습니다. 2단계 확인할 것에서 장소 질문에 답해 주세요. 확인 전에는 이 금액으로 보낼 수 없습니다.');
  }
  if (['quote', 'estimate', 'order'].includes(kind) && idGate.wasteGate) {
    missing.push('뜯은 쓰레기(폐기물)를 누가 치우는지 아직 확인되지 않았습니다. 2단계 확인할 것에서 폐기물 질문에 답해 주세요.');
  }
  if (['quote', 'estimate', 'order'].includes(kind) && idGate.subsidyGate) {
    missing.push('손님이 나라 지원금(점포철거비)을 받는지, 견적서에 총액으로 적을지 아직 확인되지 않았습니다. 2단계 확인할 것에서 지원금 질문에 답해 주세요.');
  }
  // 원복 부분 힌트(가벽·텍스·샷시) 범위 재확인 전 발송 차단
  if (['quote', 'estimate'].includes(kind) && (calc?.trade || c?.trade) === 'demolition'
    && /원상복구|원복/.test(`${c?.notes || ''} ${c?.rawInput || ''}`)
    && /가벽|텍스|샷시/.test(`${c?.notes || ''} ${c?.rawInput || ''}`)
    && c?.demolition?.scopeConfirmed !== true && c?.demolition?.restoreScopeChecked !== true) {
    missing.push('일부만 복구하는 현장으로 보입니다. 전부 복구하는 게 맞는지 2단계 확인할 것에서 답해 주세요.');
  }
  // 원복 미확인 게이트 (라운드31, crossreview-r30 P1): 원복 문장인데 기준선 답이
  // 없으면 발송을 막는다. 범위 미확인 가격(29평 282만)과 범위 확인 가격(443만)의
  // 간극이 그대로 나가지 않게 한다. 기준선 답 또는 확인 서명으로 해소된다.
  // 범위를 복구 아닌 쪽(집기만·마감만·뜯기만)으로 확인한 현장은 기준선이 필요 없다.
  // 판정은 place.js identifyGate 단일 (라운드33 P2-6: 복구 범위 확정 시
  // '원상복구' 단어가 없어도 기준선을 꼭 묻는다)
  if (['quote', 'estimate', 'order'].includes(kind) && idGate.baselineGate) {
    missing.push('원래대로 돌려놓을 기준이 아직 정해지지 않았습니다. 배관·전기 자리까지인지, 벽·천장·바닥 마감까지인지 2단계 확인할 것에서 답해 주세요. 답하기 전에는 이 금액으로 보낼 수 없습니다.');
  }
  // 라운드773: 식별 완료 표시와 남은 확인 목록이 어긋나거나, belowFloor가
  // 비었거나 금액·하한과 어긋나거나, 합계·부가세·지급 금액이 서로 다르면
  // 우회 사유로도 열지 않는다 (계산 자체가 어긋난 상태다).
  if (['quote', 'estimate', 'contract', 'subsidy'].includes(kind) && identifyInconsistent(calc)) {
    missing.push('현장 식별이 끝나지 않았습니다. 남은 확인 항목을 먼저 확인해 주세요. 확인 전에는 보낼 수 없습니다.');
  }
  if (['quote', 'estimate', 'contract', 'subsidy'].includes(kind) && floorInconsistent(calc)) {
    missing.push('금액이 하한과 맞는지 확인되지 않았습니다. 금액을 다시 계산한 뒤 보내세요. 확인 전에는 보낼 수 없습니다.');
  }
  if (['quote', 'estimate', 'contract', 'subsidy'].includes(kind) && amountMismatch(c, calc)) {
    missing.push('합계·부가세·지급 금액이 서로 다릅니다. 금액을 다시 확인한 뒤 보내세요. 확인 전에는 보낼 수 없습니다.');
  }
  // 소프트 게이트 (라운드51): 가견적은 구간 표시로 허용, 최종 견적 단계에서만
  // 식별 미완을 막는다. 사유를 남긴 우회(gateBypass.reason)는 기록으로 허용한다.
  if (['quote', 'estimate'].includes(kind) && flagTrue(c?.finalQuote) && !flagTrue(calc?.identifyComplete)
    && !gateBypassValid(c, calc, kind)) {
    missing.push('아직 현장 식별이 끝나지 않아 최종 견적으로 보낼 수 없습니다. 답사에서 바탕·범위·폐기물을 확인하거나, 확인 전 가견적으로 보내세요. 급하면 우회 사유를 남겨 주세요.');
  }
  // 하한 아래 발송 (시뮬레이션 2축 확정): 명시 확인(우회 사유 기록) 없이는 막는다.
  if (['quote', 'estimate'].includes(kind) && flagOn(calc?.belowFloor)
    && !gateBypassValid(c, calc, kind)) {
    missing.push(`지금 금액이 하한 ${Math.round(calc.effectiveFloorPrice || calc.floorPrice).toLocaleString('ko-KR')}만원 아래예요. 이대로 보내면 적자 위험이 있습니다. 금액을 올리거나, 우회 사유를 남긴 뒤 보내세요.`);
  }
  // 석면 기관조사 대상 (라운드66 P0-5): 조사 완료 확인 전 최종 확정 발송 금지.
  // 우회 사유로도 열리지 않는다 — 법규·안전 축이다. 가견적은 특약과 함께 허용.
  if (['quote', 'estimate'].includes(kind) && flagTrue(c?.finalQuote) && asbestosGateBlocked(c, calc?.trade || c?.trade)) {
    missing.push('석면 기관조사 대상 현장입니다. 조사 완료를 답사 석면 확인에서 표시하기 전에는 최종 견적으로 보낼 수 없습니다. 조사·해체 비용과 일정은 별도입니다.');
  }
  // 유효기간 지난 견적 — 견적서뿐 아니라 같은 금액의 안내 문자도 막는다 (라운드10)
  if (kind === 'quote' || kind === 'estimate') {
    try {
      const doc = buildQuote(c, calc);
      if (doc.validUntil && doc.validUntil < kstToday()) {
        missing.push(`견적 유효기간(${doc.validUntil})이 지났습니다. 아래 '오늘 날짜로 다시 발행' 버튼을 누른 뒤 보내세요.`);
      }
    } catch (e) {
      // 라운드783: 문서 생성이 죽으면 유효기간 확인 불가 — 통과시키지 않는다.
      missing.push('견적서를 만들 수 없어 보낼 수 없습니다. 금액·날짜를 다시 확인한 뒤 보내세요.');
    }
  }
  const start = c?.startDate || c?.dispatch?.date || '';
  if (['quote', 'estimate', 'notice', 'dispatch', 'neighbor'].includes(kind) && start) {
    const okDate = /^\d{4}-\d{2}-\d{2}$/.test(start) && !Number.isNaN(Date.parse(`${start}T00:00:00Z`)) && new Date(`${start}T00:00:00Z`).toISOString().slice(0, 10) === start;
    if (!okDate) missing.push('착공 날짜가 올바른 날짜가 아닙니다. 5단계 시공에서 날짜를 다시 넣어 주세요.');
  }
  // 라운드773: 이미 지난 착공일·음수/문자 공사기간이 견적서·문자로 나가지 않게 한다.
  if (['quote', 'estimate'].includes(kind) && start && isISODate(start) && start < kstToday()) {
    missing.push('착공 날짜가 이미 지났습니다. 5단계 시공에서 날짜를 다시 확인해 주세요.');
  }
  if (!['walk', 'water'].includes(kind) && workDaysInvalid(c)) {
    missing.push('공사기간이 올바른 일수(1~365일)가 아닙니다. 기간을 다시 확인해 주세요.');
  }
  // 라운드722: 노무·폐기물 항목 제외는 문서 제외사항 명시만으로 열지 않는다 —
  // 핵심 항목을 빼고 싼 금액으로 보내는 경로라 우회 사유를 따로 남겨야 한다.
  if (['quote', 'estimate', 'contract'].includes(kind)) {
    const criticalExcluded = criticalExcludedOf(calc);
    if (criticalExcluded.length && !gateBypassValid(c, calc, kind)) {
      missing.push(`노무·폐기물 항목(${criticalExcluded.map((i) => i.name).join(', ')})을 합계에서 제외했습니다. 제외 사항에 명시했지만, 손님이 포함된 줄로 읽을 수 있어 우회 사유를 남긴 뒤 보내세요.`);
    }
  }
  const sup = getSupplier();
  // 라운드823: 연락처 모양 검사는 계약서만이 아니다 — 안내문·이웃 문자·
  // 배차·지원금 서류도 깨진 번호('abc')·내부말 번호가 그대로 실리면
  // 받는 사람이 연락할 수 없는데 게이트만 통과했다.
  const badPhone = (v) => {
    // 라운드863: 전각 숫자(０１０-…)는 NFKC로 모아 같은 판정을 받고,
    // 내선 x2·#2 표기도 내선으로 본다. 반대로 010-1234-56789처럼
    // 휴대폰 자릿수가 넘친 번호는 국제번호 상한(15자리)에 숨어 통과했다.
    // 라운드873: '전화 010-…'·'대표전화 054-…' 라벨과 끝의 '번'은 정상
    // 표기라 걷어내고 본다. 반대로 접두별 자릿수(02는 9~10자리, 지역·
    // 070은 10~11자리, 0507은 11~12자리, 대표번호는 8자리)를 넘친
    // 번호(02-1234-56789·1588-12345·054-12-3456)는 국제번호 상한에
    // 숨어 통과했다 — 접두가 정하는 자릿수로 본다.
    // 라운드883: 대표번호·문의전화·상담전화·연락번호·전화문의·고객센터·
    // 휴대폰번호 라벨과 '(사무실)'·'(본사)' 같은 괄호 설명, 쉼표·빗금으로
    // 적은 두 번호, 0082 국제접속·82 뒤 0을 붙인 휴대폰 표기도 정상
    // 연락처다 — 라벨·설명을 걷어내고 번호마다 접두 자릿수로 본다.
    // 반대로 라벨 뒤 깨진 번호(대표번호 1588-12345·문의 999-…)와 두
    // 번호 중 하나가 깨진 경우는 그대로 막는다.
    // 라운드893: 문의처·담당자·담당전화·직통번호·사무실전화·휴대전화·
    // 모바일·HP 라벨, 사무실/대표 앞 설명, 가운뎃점·파이프·줄바꿈·공백
    // 없는 빗금으로 적은 두 번호, '(2층 사무실)'처럼 숫자 낀 괄호 설명,
    // 현장담당·담당자·사장님 끝 설명도 정상 연락처다. 전체를 한 번호로
    // 먼저 보고(010/1234/5678 빗금 구분), 안 맞으면 구분자로 쪼개
    // 번호마다 본다. 반대로 +82 뒤 국내번호 자릿수가 넘친 번호
    // (+82-010-1234-56789)는 국제번호 상한에 숨어 통과하던 것을 막고,
    // 0082 뒤 0을 붙인 휴대폰 표기(0082-010-…)는 82 표기와 같은 판정.
    const badOnePhone = (part) => {
      // 라운드903: '010-… 오전/오후/평일'·'010-…로 전화 주세요' 끝 설명도
      // 정상 연락처다. 반대로 '내선 abc'처럼 내선 뒤가 숫자가 아니면 깨진
      // 번호다 (내선 표기를 통째로 걷어내며 통과하던 구멍).
      if (/(?:내선번호\s*[A-Za-z가-힣]|내선(?!\s*번호)\s*[A-Za-z가-힣]|ext\.?\s*[A-Za-z가-힣])/i.test(String(part || ''))) return true;
      // 라운드913: '전화번호는 010-…'·'담당자 전화 010-…'·'현장 소장
      // 010-…'·'Mobile/Cell/Contact 010-…' 라벨, '오전 9시부터'·
      // '09:00~18:00'·'24시간'·'문자/카톡 가능'·'문의 주세요' 끝 설명,
      // '(12)' 내선 괄호도 정상 연락처다. 반대로 '(abc)'처럼 뜻 없는
      // 영문 괄호는 설명으로 걷어내지 않는다 ('(office)'는 설명이다).
      // 라운드923: '공사담당/고객상담/견적문의/예약문의 010-…' 라벨,
      // '주말/야간/새벽/언제든/상시/톡 가능'·'문자주세요'·'연락 바랍니다'
      // 끝 설명, 이름이 붙은 연락처(김철수 010-…·010-… 김철수·홍길동
      // 대표 010-…)도 정상 연락처다. 반대로 영문 꼬리(abc)는 그대로 막는다.
      const s = String(part || '').normalize('NFKC').trim()
        // 라운드993: '+82 (10) 1234-5678'의 괄호 숫자는 내선이 아니라
        // 국가번호 뒤 휴대폰 접두라 걷어내지 않고 숫자로 남긴다.
        .replace(/\(([^)]*)\)/g, (m, inner, offset, whole) => (/^\s*\d{1,4}\s*$/.test(inner) && /(?:\+82|0082|82)\s*$/.test(whole.slice(0, offset)) ? inner
          : /[가-힣]/.test(inner)
          || /^\s*(?:office|home|mobile|cell|work|main|direct|tel|phone|ext\.?\s*\d+|x\s*\d+)\s*$/i.test(inner)
          // 숫자 괄호는 번호 뒤 내선일 때만 걷어낸다 — '(010)1234-5678'의
          // 앞자리 괄호는 지역·휴대폰 접두라 걷어내면 번호가 깨진다.
          || (offset > 0 && /^\s*\d{1,4}\s*$/.test(inner)) ? ' ' : m))
        // 라운드943: '문자/카톡/통화 전용 010-…' 앞 설명도 정상 연락처다.
        .replace(/^(?:(?:(?:문자|카톡|카카오톡|톡|통화)\s*(?:전용|가능)|대표전화|대표번호|문의전화|문의처|상담전화|공사담당|현장담당|고객상담|견적\s*문의|예약\s*문의|상담\s*문의|공사\s*문의|하자\s*문의|철거\s*문의|인테리어\s*문의|보수\s*문의|A\/S\s*문의|AS\s*문의|(?:철거|인테리어|보수|현장|무료|전화|카톡|문자|A\/S|AS|석면|방수|타일|도배|욕실|주방|목공|전기|설비|페인트|창호|샤시|싱크대|붙박이장|조명|커튼|마루|장판|미장|조적|해체|폐기물|누수|곰팡이|결로|단열|방음|도장|용접|배관|보일러|에어컨|환기|조경|데크|옥상|외벽|하자보증|보증|민원|계약|추가공사|개인정보|견적|항목|옵션|기간|수량|하자|일정|납기|자재|날씨|사양|마감|청소|보양|계약서|약속|보증서|준공|사고|검사|대행|보험|비교|타업체|재고|환율|성수기|어르신|해지|환불|하자|연락|폐업|명의|법인|대표|견적서|계약서|도장|서명|영수증|세금계산서|현금영수증|카드|할부|보증금|예치금|물건|출입|열쇠|사진|정보|(?<!타)업체|구입처|민원|관리사무소|주차|엘리베이터|공용부|소음|차량|안전장비|화재|누수|단수|정전|반려동물|식물|음주|흡연|소각|방류|우편물|택배|냉장고|숙박|와이파이|가전|침구|서랍(?!장)|옷장|화장실|샤워|창고|주차장|책상|서재|신발(?!주걱|장)|베란다|테라스|충전(?!기|선)|마당|정원|자전거|킥보드|계단실|현금|인감|대출|주소|주문|배송|컴퓨터|노트북|계정|로그인|신분증|여권|통장|비밀번호|사진첩|앨범|약|영양제|화장품|향수|안경|렌즈|우산(?!꽂이)|가방|책|서류|칫솔|면도기|모자|장갑|시계|장신구|유모차|카시트|악기|운동기구|텐트|캠핑용품|낚시용품|골프채|스키장|스키|보드|카메라|드론|보드게임카페|보드게임|게임기|향초공방|향초|디퓨저|액자공방|액자|그림책방|그림|가습기|공기청정기|로봇청소기샵|로봇청소기(?!샵)|오토바이샵|오토바이|보트하우스|모터보트|보트|서핑보드샵|서핑보드|패러글라이딩체험장|패러글라이딩장비|패러글라이딩|다이빙장비|다이빙샵|스쿠버다이빙|다이빙|클라이밍센터|클라이밍장비|클라이밍|스케이트보드샵|스케이트보드|롤러블레이드샵|롤러블레이드|전동휠샵|전동휠|패들보드샵|패들보드|카약체험장|카약샵|카약|윈드서핑체험장|윈드서핑장비|윈드서핑샵|윈드서핑|세탁기샵|세탁기|건조기샵|건조기|에어컨샵|에어컨|냉장고샵|냉장고|전자레인지샵|전자레인지|식기세척기샵|식기세척기|커피머신샵|커피머신|토스터샵|토스터|전기포트샵|전기포트|선풍기샵|선풍기|히터샵|히터|제습기샵|제습기|드릴샵|드릴|망치샵|망치|사다리차|사다리샵|사다리|줄자샵|줄자|수평계샵|수평계|절단기샵|절단기|전지가위샵|전지가위|물뿌리개샵|물뿌리개|예초기샵|예초기|괭이샵|괭이|호스텔|호스샵|호스|모종삽샵|모종삽|삽샵|삽|직수정수기샵|직수정수기|정수기샵|정수기|온수비데샵|온수비데|비데샵|비데|거위목수도꼭지샵|거위목수도꼭지|수도꼭지샵|수도꼭지|지문도어락샵|지문도어락|도어락샵|도어락|비디오인터폰샵|비디오인터폰|인터폰샵|인터폰|규조토발매트샵|규조토발매트|발매트샵|발매트|무선마사지기샵|무선마사지기|마사지기샵|마사지기|듀얼컨트롤러샵|듀얼컨트롤러|컨트롤러샵|컨트롤러|폴더블태블릿샵|폴더블태블릿|태블릿샵|태블릿|유선이어폰샵|유선이어폰|이어폰샵|이어폰|노이즈캔슬링헤드폰샵|노이즈캔슬링헤드폰|헤드폰샵|헤드폰|셀룰러스마트워치샵|셀룰러스마트워치|스마트워치샵|스마트워치|니트목도리샵|니트목도리|목도리샵|목도리|가죽벨트샵|가죽벨트|벨트샵|벨트|자수손수건샵|자수손수건|손수건샵|손수건|등산지팡이샵|등산지팡이|지팡이샵|지팡이|나무숟가락샵|나무숟가락|숟가락샵|숟가락|가스라이터샵|가스라이터|라이터샵|라이터|발목양말샵|발목양말|양말샵|양말|봉제인형샵|봉제인형|인형샵|인형|접이식돗자리샵|접이식돗자리|돗자리샵|돗자리|양은주전자샵|양은주전자|주전자샵|주전자|핸드믹서기샵|핸드믹서기|믹서기샵|믹서기|대용량보온병샵|대용량보온병|보온병샵|보온병|스테인리스포크샵|스테인리스포크|포크샵|포크|버터나이프샵|버터나이프|나이프샵|나이프|종이빨대샵|종이빨대|빨대샵|빨대|실리콘코스터샵|실리콘코스터|코스터샵|코스터|원목쟁반샵|원목쟁반|쟁반샵|쟁반|순면베갯잇샵|순면베갯잇|베갯잇샵|베갯잇|린넨식탁보샵|린넨식탁보|식탁보샵|식탁보|원목서랍장샵|원목서랍장|서랍장샵|서랍장|스테인리스압력솥샵|스테인리스압력솥|압력솥샵|압력솥|대용량에어프라이어샵|대용량에어프라이어|에어프라이어샵|에어프라이어|전기인덕션샵|전기인덕션|인덕션샵|인덕션|대리석협탁샵|대리석협탁|협탁샵|협탁|무선마우스샵|무선마우스|마우스샵|마우스|세라믹온풍기샵|세라믹온풍기|온풍기샵|온풍기|벽걸이텔레비전샵|벽걸이텔레비전|텔레비전샵|텔레비전|유리어항샵|유리어항|어항샵|어항|손목혈압계샵|손목혈압계|혈압계샵|혈압계|러닝운동화샵|러닝운동화|운동화샵|운동화|도자기머그컵샵|도자기머그컵|머그컵샵|머그컵|천연고무장갑샵|천연고무장갑|고무장갑샵|고무장갑|스펀지수세미샵|스펀지수세미|수세미샵|수세미|두루마리화장지샵|두루마리화장지|화장지샵|화장지|접이식양산샵|접이식양산|양산샵|양산|온열전기장판샵|온열전기장판|전기장판샵|전기장판|블루투스스피커샵|블루투스스피커|스피커샵|스피커|압력전기밥솥샵|압력전기밥솥|전기밥솥샵|전기밥솥|라탄빨래바구니샵|라탄빨래바구니|빨래바구니샵|빨래바구니|터치무드등샵|터치무드등|무드등샵|무드등|레이저프린터샵|레이저프린터|프린터샵|프린터|버블족욕기샵|버블족욕기|족욕기샵|족욕기|암막커튼샵|암막커튼|커튼샵|커튼|이중창문샵|이중창문|창문샵|창문|붙박이신발장샵|붙박이신발장|신발장샵|신발장|전신거울샵|전신거울|거울샵|거울|벽걸이달력샵|벽걸이달력|달력샵|달력|철제행거샵|철제행거|행거샵|행거|무선리모컨샵|무선리모컨|리모컨샵|리모컨|디지털체중계샵|디지털체중계|체중계샵|체중계|방수손전등샵|방수손전등|손전등샵|손전등|고속보조배터리샵|고속보조배터리|보조배터리샵|보조배터리|원목우산꽂이샵|원목우산꽂이|우산꽂이샵|우산꽂이|신발주걱샵|신발주걱|투명파리채샵|투명파리채|파리채샵|파리채|대형수건샵|대형수건|수건샵|수건|접이식드라이기샵|접이식드라이기|드라이기샵|드라이기|천연비누샵|천연비누|비누샵|비누|스팀다리미샵|스팀다리미|다리미샵|다리미|대용량면봉샵|대용량면봉|면봉샵|면봉|실크머리끈샵|실크머리끈|머리끈샵|머리끈|메모리폼베개샵|메모리폼베개|베개샵|베개|실리콘오븐장갑샵|실리콘오븐장갑|오븐장갑샵|오븐장갑|대용량키친타월샵|대용량키친타월|키친타월샵|키친타월|대형지퍼백샵|대형지퍼백|지퍼백샵|지퍼백|사각얼음틀샵|사각얼음틀|얼음틀샵|얼음틀|크리스털와인잔샵|크리스털와인잔|와인잔샵|와인잔|고속충전기샵|고속충전기|충전기샵|충전기|욕실슬리퍼샵|욕실슬리퍼|슬리퍼샵|슬리퍼|극세사담요샵|극세사담요|담요샵|담요|세탁세제샵|세탁세제|세제샵|세제|스테인리스텀블러샵|스테인리스텀블러|텀블러샵|텀블러|접이식빨래건조대샵|접이식빨래건조대|빨래건조대샵|빨래건조대|접이식장바구니샵|접이식장바구니|장바구니샵|장바구니|캔버스에코백샵|캔버스에코백|에코백샵|에코백|아기물티슈샵|아기물티슈|물티슈샵|물티슈|행주걸이샵|행주걸이|행주샵|행주|방수앞치마샵|방수앞치마|앞치마샵|앞치마|손톱깎이세트샵|손톱깎이세트|손톱깎이샵|손톱깎이|색연필샵|색연필|연필샵|연필|볼펜심샵|볼펜심|볼펜샵|볼펜|가위샵|가위|마스킹테이프샵|마스킹테이프|테이프샵|테이프|스테이플러심샵|스테이플러심|스테이플러샵|스테이플러|포스트잇노트샵|포스트잇노트|포스트잇샵|포스트잇|레고랜드샵|레고랜드|레고샵|레고|프라모델샵|프라모델|피규어샵|피규어|직소퍼즐샵|직소퍼즐|퍼즐샵|퍼즐|요가매트샵|요가매트|덤벨샵|덤벨|먼지털이샵|먼지털이|쓰레받기샵|쓰레받기|대걸레샵|대걸레|걸레받이샵|걸레받이|걸레샵|걸레|빗자루샵|빗자루|청소기샵|청소기|프라이팬샵|프라이팬|냄비받침샵|냄비받침|냄비샵|냄비|도마뱀샵|도마뱀|도마샵|도마|집게차|빨래집게샵|빨래집게|집게샵|집게|국자샵|국자|식칼샵|식칼|칼국수|칼샵|칼)\s*상담|연락번호|전화문의|전화번호|고객센터|휴대폰번호|핸드폰번호|담당전화|담당자|직통번호|직통|사무실전화|본사전화|현장전화|휴대전화|현장소장|소장님|소장|대표님|사장님|전화|연락처|연락|휴대폰|핸드폰|모바일|문의|상담|사무실|본사|현장|대표|담당|mobile|cell|contact|call|telephone|h\.p|hp|tel|phone|t)(?:은|는|이|가)?\.?\s*[:：]?\s*)+/i, '')
        // 라운드1033: '병원 다녀오면 전화 주세요'·'수업 끝나고 전화
        // 주세요'·'상담 중이라 문자 주세요'·'예배 중에는 문자 주세요'·
        // '아이 픽업 끝나고 전화 주세요'·'장례식장이라 문자 주세요'
        // 끝 설명도 정상 연락처다.
        .replace(/\s*(?:병원\s*다녀오면|수업\s*끝나고|아이\s*픽업\s*끝나고|픽업\s*끝나고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        .replace(/\s*(?:상담|예배)\s*중(?:에는|이면|이라|이라서)?\s*(?:문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다)\s*$/, '')
        .replace(/\s*장례식장이라\s*(?:문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다)\s*$/, '')
        // 라운드1043: '점심시간 끝나고 전화 주세요'·'회의 마치고 전화
        // 주세요'·'현장 마치고 문자 주세요'·'상담 끝나면 전화 주세요'·
        // '예배 끝나고 전화 주세요'·'아이 하원 끝나고 전화 주세요'·
        // '병원 진료 끝나고 문자 주세요' 끝 설명도 정상 연락처다.
        .replace(/\s*(?:점심시간\s*끝나고|회의\s*마치고|현장\s*마치고|작업\s*마치고|운전\s*마치고|식사\s*마치고|수업\s*마치고|상담\s*끝나면|예배\s*끝나고|아이\s*하원\s*끝나고|하원\s*끝나고|병원\s*진료\s*끝나고|진료\s*끝나고|운동\s*끝나고|학원\s*끝나고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1053: '현장 정리하고 전화 주세요'·'차량 이동하고 문자
        // 주세요'·'점심 드시고 전화 주세요'·'식사하시고 문자 주세요'·
        // '퇴근하시고 전화 주세요'·'회의 끝나고 전화 주세요'·'예배
        // 마치고 전화 주세요'·'운동 마치고 문자 주세요' 끝 설명도
        // 정상 연락처다.
        .replace(/\s*(?:현장\s*정리하고|차량\s*이동하고|점심\s*드시고|식사하시고|퇴근하시고|회의\s*끝나고|예배\s*마치고|운동\s*마치고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1063: '장 보고 전화 주세요'·'아이 재우고 문자 주세요'·
        // '약 먹고 전화 주세요'·'산책 다녀와서 전화 주세요'·'교회
        // 다녀와서 문자 주세요'·'병원 진료 받고 전화 주세요'·'은행
        // 다녀와서 전화 주세요'·'시장 다녀와서 문자 주세요' 끝 설명도
        // 정상 연락처다.
        .replace(/\s*(?:장\s*보고|아이\s*재우고|약\s*먹고|산책\s*다녀와서|교회\s*다녀와서|병원\s*진료\s*받고|진료\s*받고|은행\s*다녀와서|시장\s*다녀와서)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1073: '아이 등원시키고 전화 주세요'·'강아지 산책시키고
        // 문자 주세요'·'빨래 널고 전화 주세요'·'설거지 마치고 문자
        // 주세요'·'청소 마치고 전화 주세요'·'밥 먹고 전화 주세요'·
        // '커피 마시고 문자 주세요'·'샤워하고 전화 주세요' 끝 설명도
        // 정상 연락처다.
        .replace(/\s*(?:아이\s*등원시키고|등원시키고|강아지\s*산책시키고|산책시키고|빨래\s*널고|설거지\s*마치고|청소\s*마치고|밥\s*먹고|커피\s*마시고|샤워하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1163: '민원 확인하고 전화 주세요'·'관리사무소
        // 확인하고 문자 주세요'·'주차 확인하고 전화 주세요'·
        // '엘리베이터 확인하고 문자 주세요'·'공용부 확인하고 전화
        // 주세요'·'폐기물 확인하고 문자 주세요'·'소음 확인하고
        // 전화 주세요' 끝 설명도 연락처 표기다.
        .replace(/\s*(?:민원\s*확인하고|관리사무소\s*확인하고|주차\s*확인하고|엘리베이터\s*확인하고|공용부\s*확인하고|폐기물\s*확인하고|소음\s*확인하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1173: '차량 확인하고 전화 주세요'·'안전장비 확인하고
        // 문자 주세요'·'화재 확인하고 전화 주세요'·'누수 확인하고
        // 문자 주세요'·'단수 확인하고 전화 주세요'·'정전 확인하고
        // 문자 주세요' 끝 설명도 연락처 표기다.
        .replace(/\s*(?:차량\s*확인하고|안전장비\s*확인하고|화재\s*확인하고|누수\s*확인하고|단수\s*확인하고|정전\s*확인하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1183: '반려동물 확인하고 전화 주세요'·'식물 확인하고
        // 문자 주세요'·'음주 확인하고 전화 주세요'·'흡연 확인하고 문자
        // 주세요'·'소각 확인하고 전화 주세요'·'방류 확인하고 문자
        // 주세요' 끝 설명도 연락처 표기다.
        .replace(/\s*(?:반려동물\s*확인하고|식물\s*확인하고|음주\s*확인하고|흡연\s*확인하고|소각\s*확인하고|방류\s*확인하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1193: '우편물 확인하고 전화 주세요'·'택배 확인하고
        // 문자 주세요'·'냉장고 확인하고 전화 주세요'·'숙박 확인하고
        // 문자 주세요'·'와이파이 확인하고 전화 주세요'·'전기 확인하고
        // 문자 주세요'·'가전 확인하고 전화 주세요'·'침구 확인하고
        // 문자 주세요' 끝 설명도 연락처 표기다.
        .replace(/\s*(?:우편물\s*확인하고|택배\s*확인하고|냉장고\s*확인하고|숙박\s*확인하고|와이파이\s*확인하고|(?<!충)전기\s*확인하고|가전\s*확인하고|침구\s*확인하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1203: '서랍 확인하고 전화 주세요'·'옷장 확인하고
        // 문자 주세요'·'화장실 확인하고 전화 주세요'·'샤워 확인하고
        // 문자 주세요'·'창고 확인하고 전화 주세요'·'주차장 확인하고
        // 문자 주세요'·'주방 확인하고 전화 주세요'·'책상 확인하고
        // 문자 주세요' 끝 설명도 연락처 표기다.
        .replace(/\s*(?:서랍\s*확인하고|옷장\s*확인하고|화장실\s*확인하고|샤워\s*확인하고|창고\s*확인하고|주차장\s*확인하고|주방\s*확인하고|책상\s*확인하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1213: '신발 확인하고 전화 주세요'·'베란다 확인하고
        // 문자 주세요'·'테라스 확인하고 전화 주세요'·'충전 확인하고
        // 문자 주세요'·'마당 확인하고 전화 주세요'·'정원 확인하고
        // 문자 주세요'·'자전거 확인하고 전화 주세요'·'킥보드 확인하고
        // 문자 주세요'·'옥상 확인하고 전화 주세요'·'계단실 확인하고
        // 문자 주세요' 끝 설명도 연락처 표기다.
        .replace(/\s*(?:신발\s*확인하고|베란다\s*확인하고|테라스\s*확인하고|충전\s*확인하고|마당\s*확인하고|정원\s*확인하고|자전거\s*확인하고|킥보드\s*확인하고|옥상\s*확인하고|계단실\s*확인하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1223: '현금 확인하고 전화 주세요'·'인감 확인하고
        // 문자 주세요'·'대출 확인하고 전화 주세요'·'주소 확인하고
        // 문자 주세요'·'주문 확인하고 전화 주세요'·'배송 확인하고
        // 문자 주세요' 끝 설명도 연락처 표기다.
        .replace(/\s*(?:현금\s*확인하고|인감\s*확인하고|대출\s*확인하고|주소\s*확인하고|주문\s*확인하고|배송\s*확인하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1233: '휴대폰 확인하고 전화 주세요'·'컴퓨터 확인하고
        // 문자 주세요'·'노트북 확인하고 전화 주세요'·'계정 확인하고
        // 문자 주세요'·'로그인 확인하고 전화 주세요'·'신분증 확인하고
        // 문자 주세요'·'여권 확인하고 전화 주세요'·'통장 확인하고
        // 문자 주세요'·'비밀번호 확인하고 전화 주세요'·'사진첩 확인하고
        // 문자 주세요'·'앨범 확인하고 전화 주세요' 끝 설명도 연락처 표기다.
        .replace(/\s*(?:휴대폰\s*확인하고|컴퓨터\s*확인하고|노트북\s*확인하고|계정\s*확인하고|로그인\s*확인하고|신분증\s*확인하고|여권\s*확인하고|통장\s*확인하고|비밀번호\s*확인하고|사진첩\s*확인하고|앨범\s*확인하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1243: '약 확인하고 전화 주세요'·'영양제 확인하고 문자
        // 주세요'·'화장품 확인하고 전화 주세요'·'향수 확인하고 문자
        // 주세요'·'안경 확인하고 전화 주세요'·'렌즈 확인하고 문자
        // 주세요'·'우산 확인하고 전화 주세요'·'가방 확인하고 문자
        // 주세요'·'책 확인하고 전화 주세요'·'서류 확인하고 문자 주세요'
        // 끝 설명도 연락처 표기다.
        .replace(/\s*(?:(?<![가-힣])약\s*확인하고|영양제\s*확인하고|화장품\s*확인하고|향수\s*확인하고|안경\s*확인하고|렌즈\s*확인하고|우산\s*확인하고|가방\s*확인하고|(?<![가-힣])책\s*확인하고|서류\s*확인하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1253: '칫솔 확인하고 전화 주세요'·'면도기 확인하고 문자
        // 주세요'·'모자 확인하고 전화 주세요'·'장갑 확인하고 문자
        // 주세요'·'시계 확인하고 전화 주세요'·'장신구 확인하고 문자
        // 주세요'·'유모차 확인하고 전화 주세요'·'카시트 확인하고 문자
        // 주세요'·'악기 확인하고 전화 주세요'·'운동기구 확인하고 문자
        // 주세요' 끝 설명도 연락처 표기다.
        .replace(/\s*(?:칫솔\s*확인하고|면도기\s*확인하고|모자\s*확인하고|(?<!오븐)장갑\s*확인하고|시계\s*확인하고|장신구\s*확인하고|유모차\s*확인하고|카시트\s*확인하고|악기\s*확인하고|운동기구\s*확인하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1263: '텐트 확인하고 전화 주세요'·'캠핑용품 확인하고
        // 문자 주세요'·'낚시용품 확인하고 전화 주세요'·'골프채 확인하고
        // 문자 주세요'·'스키 확인하고 전화 주세요'·'보드 확인하고 문자
        // 주세요'·'카메라 확인하고 전화 주세요'·'드론 확인하고 문자
        // 주세요' 끝 설명도 연락처 표기다. 스키·보드는 스키장·보드카페
        // 확인하고를 부분 매칭하지 않게 뒤에 공백+확인하고를 요구한다.
        .replace(/\s*(?:텐트\s*확인하고|캠핑용품\s*확인하고|낚시용품\s*확인하고|골프채\s*확인하고|스키\s*확인하고|보드\s*확인하고|카메라\s*확인하고|드론\s*확인하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1283: '오토바이 확인하고 전화 주세요'·'보트 확인하고
        // 문자 주세요'·'서핑보드 확인하고 전화 주세요'·'패러글라이딩장비
        // 확인하고 문자 주세요'·'다이빙장비 확인하고 전화 주세요'·
        // '클라이밍장비 확인하고 문자 주세요' 끝 설명도 연락처 표기다.
        // 오토바이샵·보트하우스·모터보트·서핑보드샵·패러글라이딩체험장·
        // 다이빙샵·스쿠버다이빙·클라이밍센터는 긴 말을 먼저 두고,
        // 서핑보드는 보드로, 모터보트는 보트로 부분 매칭하지 않는다.
        // 라운드1273: '보드게임 확인하고 전화 주세요'·'게임기 확인하고
        // 문자 주세요'·'향초 확인하고 전화 주세요'·'디퓨저 확인하고 문자
        // 주세요'·'액자 확인하고 전화 주세요'·'그림 확인하고 문자 주세요'·
        // '가습기 확인하고 전화 주세요'·'공기청정기 확인하고 문자 주세요'·
        // '로봇청소기 확인하고 전화 주세요' 끝 설명도 연락처 표기다.
        // 보드게임카페·향초공방·액자공방·그림책방은 긴 말을 먼저 두고,
        // 그림자 확인하고는 그림으로 부분 매칭하지 않는다.
        // 라운드1293: '스케이트보드 확인하고 전화 주세요'·'롤러블레이드
        // 확인하고 문자 주세요'·'전동휠 확인하고 전화 주세요'·'패들보드
        // 확인하고 문자 주세요'·'카약 확인하고 전화 주세요'·'윈드서핑장비
        // 확인하고 문자 주세요' 끝 설명도 연락처 표기다.
        // 스케이트보드샵·롤러블레이드샵·전동휠샵·패들보드샵·카약체험장·
        // 윈드서핑체험장은 긴 말을 먼저 두고, 스케이트보드·패들보드는
        // 보드로, 스케이트·서핑은 부분 매칭하지 않는다.
        // 라운드1303: '세탁기 확인하고 전화 주세요'·'건조기 확인하고
        // 문자 주세요'·'에어컨 확인하고 전화 주세요'·'냉장고 확인하고
        // 문자 주세요'·'전자레인지 확인하고 전화 주세요'·'식기세척기
        // 확인하고 문자 주세요' 끝 설명도 연락처 표기다.
        // 세탁기샵·건조기샵·에어컨샵·냉장고샵·전자레인지샵·식기세척기샵은
        // 긴 말을 먼저 두고, 세탁·건조·에어·냉장·전자·레인지·식기·세척은
        // 부분 매칭하지 않는다.
        // 라운드1313: '커피머신 확인하고 전화 주세요'·'토스터 확인하고
        // 문자 주세요'·'전기포트 확인하고 전화 주세요'·'선풍기 확인하고
        // 문자 주세요'·'히터 확인하고 전화 주세요'·'제습기 확인하고
        // 문자 주세요' 끝 설명도 연락처 표기다.
        // 커피머신샵·토스터샵·전기포트샵·선풍기샵·히터샵·제습기샵은
        // 긴 말을 먼저 두고, 커피·머신·토스·전기·포트·선풍·히·제습은
        // 부분 매칭하지 않는다.
        // 라운드1323: '드릴 확인하고 전화 주세요'·'망치 확인하고
        // 문자 주세요'·'사다리 확인하고 전화 주세요'·'줄자 확인하고
        // 문자 주세요'·'수평계 확인하고 전화 주세요'·'절단기
        // 확인하고 문자 주세요' 끝 설명도 연락처 표기다.
        // 드릴샵·망치샵·사다리차·사다리샵·줄자샵·수평계샵·절단기샵은
        // 긴 말을 먼저 두고, 드·망·사다·줄·수평·절단은 부분
        // 매칭하지 않는다.
        // 라운드1343: '칼 확인하고 전화 주세요'·'도마 확인하고 문자
        // 주세요'·'냄비 확인하고 전화 주세요'·'프라이팬 확인하고
        // 문자 주세요'·'국자 확인하고 전화 주세요'·'집게 확인하고
        // 문자 주세요' 끝 설명도 연락처 표기다.
        // 칼샵·도마샵·냄비샵·프라이팬샵·국자샵·집게샵·식칼·
        // 칼국수·도마뱀·냄비받침·집게차·빨래집게는 긴 말을 먼저
        // 두고, 단음절 칼은 앞 글자가 붙은 말(식칼 제외)의 끝
        // 글자로 부분 매칭하지 않게 앞 글자 경계를 두며,
        // 칼날·도·냄·프라이·국·집은 부분 매칭하지 않는다.
        // 라운드1363: '레고 확인하고 전화 주세요'·'프라모델 확인하고
        // 문자 주세요'·'피규어 확인하고 전화 주세요'·'퍼즐 확인하고
        // 문자 주세요'·'요가매트 확인하고 전화 주세요'·'덤벨 확인하고
        // 문자 주세요' 끝 설명도 연락처 표기다. 레고샵·프라모델샵·
        // 피규어샵·퍼즐샵·요가매트샵·덤벨샵·레고랜드·직소퍼즐은
        // 긴 말을 먼저 두고(레고는 레고랜드 안, 퍼즐은 직소퍼즐 안),
        // 레·프라모·프라·피규·피·퍼·요가매·요가·매트·덤은 부분
        // 매칭하지 않는다. 단음절 부분은 앞 글자가 붙은 말의 끝
        // 글자로도 부분 매칭하지 않는다.
        // 라운드1353: '청소기 확인하고 전화 주세요'·'대걸레 확인하고
        // 문자 주세요'·'빗자루 확인하고 전화 주세요'·'쓰레받기 확인하고
        // 문자 주세요'·'걸레 확인하고 전화 주세요'·'먼지털이 확인하고
        // 문자 주세요' 끝 설명도 연락처 표기다. 청소기샵·대걸레샵·
        // 빗자루샵·쓰레받기샵·걸레샵·먼지털이샵·로봇청소기샵·걸레받이는
        // 긴 말을 먼저 두고(걸레는 대걸레·걸레받이 안, 청소기는
        // 로봇청소기 안), 먼지·대걸·빗자·쓰레받·먼지털·걸은 부분
        // 매칭하지 않는다(청소 확인하고는 기존 표기 그대로 통과).
        // 라운드1333: '삽 확인하고 전화 주세요'·'괭이 확인하고 문자
        // 주세요'·'호스 확인하고 전화 주세요'·'전지가위 확인하고
        // 문자 주세요'·'예초기 확인하고 전화 주세요'·'물뿌리개
        // 확인하고 문자 주세요' 끝 설명도 연락처 표기다.
        // 삽샵·괭이샵·호스텔·호스샵·모종삽샵·모종삽·전지가위샵·
        // 예초기샵·물뿌리개샵은 긴 말을 먼저 두고, 단음절 삽은 앞
        // 글자가 붙은 말(모종삽 제외)의 끝 글자로 부분 매칭하지
        // 않게 앞 글자 경계를 두며, 괭·호·전지·예초·물뿌리·삽입은
        // 부분 매칭하지 않는다.
        // 라운드1373: '연필 확인하고 전화 주세요'·'볼펜 확인하고
        // 문자 주세요'·'가위 확인하고 전화 주세요'·'테이프 확인하고
        // 문자 주세요'·'스테이플러 확인하고 전화 주세요'·'포스트잇
        // 확인하고 문자 주세요' 끝 설명도 연락처 표기다. 연필샵·
        // 볼펜샵·가위샵·테이프샵·스테이플러샵·포스트잇샵·색연필·
        // 볼펜심·전지가위·마스킹테이프·스테이플러심·포스트잇노트는
        // 긴 말을 먼저 두고(연필은 색연필 안, 가위는 전지가위 안,
        // 테이프는 마스킹테이프 안), 단음절·부분 말(연·필·볼·펜·가·
        // 위·테이·테·스테이플·스·러·포스트·포·잇)은 부분 매칭으로
        // 걷어내지 않는다. 연필·가위·테이프 단독은 앞 글자 경계를
        // 두어 색연필·전지가위·마스킹테이프 안쪽에서 부분 매칭하지
        // 않는다.
        // 라운드1383: '장바구니 확인하고 전화 주세요'·'에코백 확인하고
        // 문자 주세요'·'물티슈 확인하고 전화 주세요'·'행주 확인하고
        // 문자 주세요'·'앞치마 확인하고 전화 주세요'·'손톱깎이
        // 확인하고 문자 주세요' 끝 설명도 연락처 표기다. 장바구니샵·
        // 에코백샵·물티슈샵·행주샵·앞치마샵·손톱깎이샵·접이식장바구니·
        // 캔버스에코백·아기물티슈·행주걸이·방수앞치마·손톱깎이세트는
        // 긴 말을 먼저 두고(장바구니는 접이식장바구니 안, 에코백은
        // 캔버스에코백 안, 물티슈는 아기물티슈 안, 앞치마는 방수앞치마
        // 안), 단음절·부분 말(장·바구니·백·에코·물·티슈·행·주·앞·
        // 치마·손톱·깎이)은 부분 매칭으로 걷어내지 않는다. 장바구니·
        // 에코백·물티슈·앞치마 단독은 앞 글자 경계를 두어 긴 말 안쪽에서
        // 부분 매칭하지 않는다.
        // 라운드1393: '충전기 확인하고 전화 주세요'·'슬리퍼 확인하고
        // 문자 주세요'·'담요 확인하고 전화 주세요'·'세제 확인하고
        // 문자 주세요'·'텀블러 확인하고 전화 주세요'·'빨래건조대
        // 확인하고 문자 주세요' 끝 설명도 연락처 표기다. 충전기샵·
        // 슬리퍼샵·담요샵·세제샵·텀블러샵·빨래건조대샵·고속충전기·
        // 욕실슬리퍼·극세사담요·세탁세제·스테인리스텀블러·
        // 접이식빨래건조대는 긴 말을 먼저 두고(충전기는 고속충전기 안,
        // 슬리퍼는 욕실슬리퍼 안, 담요는 극세사담요 안, 세제는 세탁세제
        // 안, 텀블러는 스테인리스텀블러 안, 빨래건조대는
        // 접이식빨래건조대 안), 단음절·부분 말(충·고속·슬·슬리·담·
        // 극세사·세·세탁·텀·텀블·빨·빨래)은 부분 매칭으로 걷어내지
        // 않는다. 충전기·슬리퍼·담요·세제·텀블러·빨래건조대 단독은
        // 앞 글자 경계를 두어 긴 말 안쪽에서 부분 매칭하지 않고,
        // 기존 전기 확인하고도 충 뒤에서는 부분 매칭하지 않는다.
        // 라운드1403: '베개 확인하고 전화 주세요'·'오븐장갑 확인하고
        // 문자 주세요'·'키친타월 확인하고 전화 주세요'·'지퍼백 확인하고
        // 문자 주세요'·'얼음틀 확인하고 전화 주세요'·'와인잔 확인하고
        // 문자 주세요' 끝 설명도 연락처 표기다. 베개샵·오븐장갑샵·
        // 키친타월샵·지퍼백샵·얼음틀샵·와인잔샵·메모리폼베개·
        // 실리콘오븐장갑·대용량키친타월·대형지퍼백·사각얼음틀·
        // 크리스털와인잔은 긴 말을 먼저 두고(베개는 메모리폼베개 안,
        // 오븐장갑은 실리콘오븐장갑 안, 키친타월은 대용량키친타월 안,
        // 지퍼백은 대형지퍼백 안, 얼음틀은 사각얼음틀 안, 와인잔은
        // 크리스털와인잔 안), 단음절·부분 말(베·메모리폼·오·오븐·
        // 실리콘·키·키친·대용량·지·지퍼·대형·얼·얼음·사각·와·와인·
        // 크리스털)은 부분 매칭으로 걷어내지 않는다. 베개·오븐장갑·
        // 키친타월·지퍼백·얼음틀·와인잔 단독은 앞 글자 경계를 두어 긴
        // 말 안쪽에서 부분 매칭하지 않고, 기존 장갑 확인하고도 오븐
        // 뒤에서는 부분 매칭하지 않는다.
        // 라운드1413: '수건 확인하고 전화 주세요'·'드라이기 확인하고
        // 문자 주세요'·'비누 확인하고 전화 주세요'·'다리미 확인하고
        // 문자 주세요'·'면봉 확인하고 전화 주세요'·'머리끈 확인하고
        // 문자 주세요' 끝 설명도 연락처 표기다. 수건샵·드라이기샵·
        // 비누샵·다리미샵·면봉샵·머리끈샵·대형수건·접이식드라이기·
        // 천연비누·스팀다리미·대용량면봉·실크머리끈은 긴 말을 먼저
        // 두고(수건은 대형수건 안, 드라이기는 접이식드라이기 안, 비누는
        // 천연비누 안, 다리미는 스팀다리미 안, 면봉은 대용량면봉 안,
        // 머리끈은 실크머리끈 안), 단음절·부분 말(수·대형·드·접이식·
        // 비·천연·다·스팀·면·대용량·머·실크·목욕·목욕타월·고데·
        // 고데기·샴푸·분무·분무기·화장·화장솜·헤어·헤어핀)은 부분
        // 매칭으로 걷어내지 않는다. 수건·드라이기·비누·다리미·면봉·
        // 머리끈 단독은 앞 글자 경계를 두어 긴 말 안쪽에서 부분
        // 매칭하지 않는다.
        // 라운드1433: '정수기 확인하고 전화 주세요'·'비데 확인하고
        // 문자 주세요'·'수도꼭지 확인하고 전화 주세요'·'도어락
        // 확인하고 문자 주세요'·'인터폰 확인하고 전화 주세요'·
        // '발매트 확인하고 문자 주세요' 끝 설명도 연락처 표기다.
        // 정수기샵·비데샵·수도꼭지샵·도어락샵·인터폰샵·발매트샵·
        // 직수정수기·온수비데·거위목수도꼭지·지문도어락·비디오인터폰·
        // 규조토발매트는 긴 말을 먼저 두고(정수기는 직수정수기 안,
        // 비데는 온수비데 안, 수도꼭지는 거위목수도꼭지 안, 도어락은
        // 지문도어락 안, 인터폰은 비디오인터폰 안, 발매트는
        // 규조토발매트 안), 단음절·부분 말(정·직수·비·온수·수·거위목·
        // 도·지문·인·비디오·발·규조토·코크·물받이·노즐·수압·필터·
        // 헤드·밸브·건전지·경보음·수화기·현관매트·매트)은 부분
        // 매칭으로 걷어내지 않는다(기존 계약·요가매트·청소기 확인하고는
        // 유지). 정수기·비데·수도꼭지·도어락·인터폰·발매트 단독은 앞
        // 글자 경계를 두어 긴 말 안쪽에서 부분 매칭하지 않는다.
        // 라운드1423: '리모컨 확인하고 전화 주세요'·'체중계 확인하고
        // 문자 주세요'·'손전등 확인하고 전화 주세요'·'보조배터리
        // 확인하고 문자 주세요'·'우산꽂이 확인하고 전화 주세요'·
        // '파리채 확인하고 문자 주세요' 끝 설명도 연락처 표기다.
        // 리모컨샵·체중계샵·손전등샵·보조배터리샵·우산꽂이샵·
        // 파리채샵·무선리모컨·디지털체중계·방수손전등·고속보조배터리·
        // 원목우산꽂이·투명파리채는 긴 말을 먼저 두고(리모컨은
        // 무선리모컨 안, 체중계는 디지털체중계 안, 손전등은 방수손전등
        // 안, 보조배터리는 고속보조배터리 안, 우산꽂이는 원목우산꽂이
        // 안, 파리채는 투명파리채 안), 단음절·부분 말(리·무선·체·
        // 디지털·손·방수·보·고속·우·원목·파·투명·셋톱·셋톱박스·체온·
        // 체온계·랜턴·멀티·멀티탭·신발주걱·주걱·모기·모기향)은 부분
        // 매칭으로 걷어내지 않는다(기존 우산·신발 확인하고는 유지). 리모컨·체중계·
        // 손전등·보조배터리·우산꽂이·파리채 단독은 앞 글자 경계를 두어
        // 긴 말 안쪽에서 부분 매칭하지 않는다.
        // 라운드1443: '커튼 확인하고 전화 주세요'·'창문 확인하고
        // 문자 주세요'·'신발장 확인하고 전화 주세요'·'거울 확인하고
        // 문자 주세요'·'달력 확인하고 전화 주세요'·'행거 확인하고
        // 문자 주세요' 끝 설명도 연락처 표기다.
        // 커튼샵·창문샵·신발장샵·거울샵·달력샵·행거샵·암막커튼·
        // 이중창문·붙박이신발장·전신거울·벽걸이달력·철제행거는 긴 말을
        // 먼저 두고(커튼은 암막커튼 안, 창문은 이중창문 안, 신발장은
        // 붙박이신발장 안, 거울은 전신거울 안, 달력은 벽걸이달력 안,
        // 행거는 철제행거 안), 단음절·부분 말(커·암막·창·이중·신·
        // 붙박이·거·전신·달·벽걸이·행·철제·블라인드·커튼봉·방충망·
        // 창문당·창문틀·작업화·선반·화장대·옷매무새·메모·메모지·
        // 옷걸이)은 부분 매칭으로 걷어내지 않는다(기존 계약·신발·청소기
        // 확인하고는 유지). 커튼·창문·신발장·거울·달력·행거 단독은 앞
        // 글자 경계를 두어 긴 말 안쪽에서 부분 매칭하지 않는다.
        // 라운드1453: '스피커 확인하고 전화 주세요'·'전기밥솥 확인하고
        // 문자 주세요'·'빨래바구니 확인하고 전화 주세요'·'무드등
        // 확인하고 문자 주세요'·'프린터 확인하고 전화 주세요'·'족욕기
        // 확인하고 문자 주세요' 끝 설명도 연락처 표기다.
        // 스피커샵·전기밥솥샵·빨래바구니샵·무드등샵·프린터샵·족욕기샵·
        // 블루투스스피커·압력전기밥솥·라탄빨래바구니·터치무드등·
        // 레이저프린터·버블족욕기는 긴 말을 먼저 두고(스피커는
        // 블루투스스피커 안, 전기밥솥은 압력전기밥솥 안, 빨래바구니는
        // 라탄빨래바구니 안, 무드등은 터치무드등 안, 프린터는
        // 레이저프린터 안, 족욕기는 버블족욕기 안), 단음절·부분 말(스·
        // 블루투스·전·압력·빨·라탄·무·터치·프·레이저·족·버블·사운드바·
        // 전원선·밥주걱·내솥·밥솥·세탁망·바구니·빨래·밝기·충전선·용지·
        // 토너·잉크·카트리지·배수구)은 부분 매칭으로 걷어내지
        // 않는다(기존 계약·신발·청소기·전기 확인하고는 유지). 스피커·
        // 전기밥솥·빨래바구니·무드등·프린터·족욕기 단독은 앞 글자
        // 경계를 두어 긴 말 안쪽에서 부분 매칭하지 않는다.
        // 라운드1463: '마사지기 확인하고 전화 주세요'·'컨트롤러
        // 확인하고 문자 주세요'·'태블릿 확인하고 전화 주세요'·
        // '이어폰 확인하고 문자 주세요'·'헤드폰 확인하고 전화
        // 주세요'·'스마트워치 확인하고 문자 주세요' 끝 설명도
        // 연락처 표기다. 마사지기샵·컨트롤러샵·태블릿샵·이어폰샵·
        // 헤드폰샵·스마트워치샵·무선마사지기·듀얼컨트롤러·
        // 폴더블태블릿·유선이어폰·노이즈캔슬링헤드폰·
        // 셀룰러스마트워치는 긴 말을 먼저 두고(마사지기는
        // 무선마사지기 안, 컨트롤러는 듀얼컨트롤러 안, 태블릿은
        // 폴더블태블릿 안, 이어폰은 유선이어폰 안, 헤드폰은
        // 노이즈캔슬링헤드폰 안, 스마트워치는 셀룰러스마트워치 안),
        // 단음절·부분 말(마·무선·마사지건·마사지·어깨·종아리·헤드·
        // 컨·듀얼·조이스틱·버튼·캐릭터·건전지·태·폴더블·터치펜·
        // 터치·화면·케이스·이·유선·이어팁·통화·단자·헤·
        // 노이즈캔슬링·헤드밴드·라디오·쿠션·스·셀룰러·스트랩·심박·
        // 알림·크래들·전화)은 부분 매칭으로 걷어내지 않는다(기존
        // 계약·신발·청소기·전기 확인하고는 유지). 마사지기·
        // 컨트롤러·태블릿·이어폰·헤드폰·스마트워치 단독은 앞 글자
        // 경계를 두어 긴 말 안쪽에서 부분 매칭하지 않는다.
        // 라운드1473: '목도리 확인하고 전화 주세요'·'벨트 확인하고
        // 문자 주세요'·'손수건 확인하고 전화 주세요'·'지팡이
        // 확인하고 문자 주세요'·'숟가락 확인하고 전화 주세요'·
        // '라이터 확인하고 문자 주세요' 끝 설명도 연락처 표기다.
        // 목도리샵·벨트샵·손수건샵·지팡이샵·숟가락샵·라이터샵·
        // 니트목도리·가죽벨트·자수손수건·등산지팡이·나무숟가락·
        // 가스라이터는 긴 말을 먼저 두고(목도리는 니트목도리 안,
        // 벨트는 가죽벨트 안, 손수건은 자수손수건 안, 지팡이는
        // 등산지팡이 안, 숟가락은 나무숟가락 안, 라이터는
        // 가스라이터 안), 단음절·부분 말(목·니트·스카프·어깨·먼지·
        // 끝자락·벨·가죽·넥타이·허리·바지·자재·버클·손·자수·땀·
        // 얼굴·이마·모서리·지·등산·계단·바닥·손잡이·천장·고무팁·
        // 숟·나무·젓가락·반찬·통조림·라·가스·담배·촛불·부싯돌·
        // 불꽃·끈·가스통)은 부분 매칭으로 걷어내지 않는다(기존
        // 계약·신발·청소기·전기 확인하고는 유지). 목도리·벨트·
        // 손수건·지팡이·숟가락·라이터 단독은 앞 글자 경계를 두어
        // 긴 말·안전벨트·수건 안쪽에서 부분 매칭하지 않는다.
        // 라운드1483: '양말 확인하고 전화 주세요'·'인형 확인하고
        // 문자 주세요'·'돗자리 확인하고 전화 주세요'·'주전자
        // 확인하고 문자 주세요'·'믹서기 확인하고 전화 주세요'·
        // '보온병 확인하고 문자 주세요' 끝 설명도 연락처 표기다.
        // 양말샵·인형샵·돗자리샵·주전자샵·믹서기샵·보온병샵·
        // 발목양말·봉제인형·접이식돗자리·양은주전자·핸드믹서기·
        // 대용량보온병은 긴 말을 먼저 두고(양말은 발목양말 안,
        // 인형은 봉제인형 안, 돗자리는 접이식돗자리 안, 주전자는
        // 양은주전자 안, 믹서기는 핸드믹서기 안, 보온병은
        // 대용량보온병 안), 단음절·부분 말(양·발목·뒤꿈치·인·봉제·
        // 무릎·창틀·머리·팔·돗·접이식·자리·끈·주·양은·뚜껑·믹·
        // 핸드·과일·얼음·반죽·페인트·칼날·보·대용량·보온·마개·
        // 발·컵·물·차)은 부분 매칭으로 걷어내지 않는다(기존
        // 계약·신발·청소기·전기 확인하고는 유지). 양말·인형·
        // 돗자리·주전자·믹서기·보온병 단독은 앞 글자 경계를 두어
        // 긴 말 안쪽에서 부분 매칭하지 않는다.
        // 라운드1493: '포크 확인하고 전화 주세요'·'나이프 확인하고
        // 문자 주세요'·'빨대 확인하고 전화 주세요'·'코스터
        // 확인하고 문자 주세요'·'쟁반 확인하고 전화 주세요'·
        // '베갯잇 확인하고 문자 주세요' 끝 설명도 연락처 표기다.
        // 포크샵·나이프샵·빨대샵·코스터샵·쟁반샵·베갯잇샵·
        // 스테인리스포크·버터나이프·종이빨대·실리콘코스터·
        // 원목쟁반·순면베갯잇은 긴 말을 먼저 두고(포크는
        // 스테인리스포크 안, 나이프는 버터나이프 안, 빨대는
        // 종이빨대 안, 코스터는 실리콘코스터 안, 쟁반은 원목쟁반
        // 안, 베갯잇은 순면베갯잇 안), 단음절·부분 말(포·
        // 스테인리스·파스타·샐러드·고기·통조림·이빨·나·버터·빵·
        // 치즈·잼·박스·손잡이·빨·종이·음료·주스·우유·물감·끝·코·
        // 실리콘·컵·잔·화분·먼지·모서리·쟁·원목·찻잔·간식·떡·
        // 자재·테두리·베·순면·얼굴·머리·선반·지퍼)은 부분
        // 매칭으로 걷어내지 않는다(기존 계약·신발·청소기·전기
        // 확인하고는 유지). 포크·나이프·빨대·코스터·쟁반·베갯잇
        // 단독은 앞 글자 경계를 두어 긴 말 안쪽에서 부분 매칭하지
        // 않는다.
        // 라운드1503: '머그컵 확인하고 전화 주세요'·'고무장갑
        // 확인하고 문자 주세요'·'수세미 확인하고 전화 주세요'·
        // '화장지 확인하고 문자 주세요'·'양산 확인하고 전화
        // 주세요'·'전기장판 확인하고 문자 주세요' 끝 설명도
        // 연락처 표기다. 머그컵샵·고무장갑샵·수세미샵·화장지샵·
        // 양산샵·전기장판샵·도자기머그컵·천연고무장갑·
        // 스펀지수세미·두루마리화장지·접이식양산·온열전기장판은
        // 긴 말을 먼저 두고(머그컵은 도자기머그컵 안, 고무장갑은
        // 천연고무장갑 안, 수세미는 스펀지수세미 안, 화장지는
        // 두루마리화장지 안, 양산은 접이식양산 안, 전기장판은
        // 온열전기장판 안), 단음절·부분 말(머·도자기·커피·우유·
        // 손잡이·고·천연·설거지·그릇·양손·페인트·손목·고무·수·
        // 스펀지·싱크대·얼룩·모서리·화·두루마리·얼굴·먼지·양·
        // 접이식·햇빛·현관·머리·전·온열·침실·코드·머그·수세·
        // 화장·전기·장판)은 부분 매칭으로 걷어내지 않는다(기존
        // 계약·신발·청소기·전기 확인하고는 유지). 머그컵·
        // 고무장갑·수세미·화장지·양산·전기장판 단독은 앞 글자
        // 경계를 두어 긴 말 안쪽에서 부분 매칭하지 않는다.
        // 라운드1513: '식탁보 확인하고 전화 주세요'·'서랍장
        // 확인하고 문자 주세요'·'압력솥 확인하고 전화 주세요'·
        // '에어프라이어 확인하고 문자 주세요'·'인덕션 확인하고
        // 전화 주세요'·'협탁 확인하고 문자 주세요' 끝 설명도
        // 연락처 표기다. 식탁보샵·서랍장샵·압력솥샵·
        // 에어프라이어샵·인덕션샵·협탁샵·린넨식탁보·원목서랍장·
        // 스테인리스압력솥·대용량에어프라이어·전기인덕션·
        // 대리석협탁은 긴 말을 먼저 두고(식탁보는 린넨식탁보 안,
        // 서랍장은 원목서랍장 안, 압력솥은 스테인리스압력솥 안,
        // 에어프라이어는 대용량에어프라이어 안, 인덕션은
        // 전기인덕션 안, 협탁은 대리석협탁 안), 단음절·부분 말(식·
        // 린넨·무릎·어깨·모서리·서·원목·작업복·손잡이·침실·압·
        // 스테인리스·고구마·계란·압력·에·대용량·감자·만두·바스켓·
        // 에어·프라이어·인·전기·라면·두부·유리판·인덕·협·대리석·
        // 다리·음료·머리맡·동전·바퀴·거실·식탁)은 부분 매칭으로
        // 걷어내지 않는다(기존 계약·신발·청소기·전기 확인하고는
        // 유지). 식탁보·서랍장·압력솥·에어프라이어·인덕션·협탁
        // 단독은 앞 글자 경계를 두어 긴 말 안쪽에서 부분 매칭하지
        // 않는다.
        // 라운드1523: '마우스 확인하고 전화 주세요'·'온풍기
        // 확인하고 문자 주세요'·'텔레비전 확인하고 전화 주세요'·
        // '어항 확인하고 문자 주세요'·'혈압계 확인하고 전화
        // 주세요'·'운동화 확인하고 문자 주세요' 끝 설명도 연락처
        // 표기다. 마우스샵·온풍기샵·텔레비전샵·어항샵·혈압계샵·
        // 운동화샵·무선마우스·세라믹온풍기·벽걸이텔레비전·
        // 유리어항·손목혈압계·러닝운동화는 긴 말을 먼저 두고
        // (마우스는 무선마우스 안, 온풍기는 세라믹온풍기 안,
        // 텔레비전은 벽걸이텔레비전 안, 어항은 유리어항 안,
        // 혈압계는 손목혈압계 안, 운동화는 러닝운동화 안),
        // 단음절·부분 말(마·무선·화면·게임·배터리·마우·연결·온·
        // 세라믹·온풍·다리·필터·거실·텔·벽걸이·텔레비·뉴스·채널·
        // 영화·야구·케이블·어·유리·금붕어·물고기·여과기·창가·혈·
        // 손목·혈압·맥박·커프·동료·침실·운·러닝·운동·복도)은
        // 부분 매칭으로 걷어내지 않는다(기존 계약·신발·청소기·
        // 전기·그림·책상·사다리 확인하고는 유지). 마우스·
        // 온풍기·텔레비전·어항·혈압계·운동화 단독은 앞 글자
        // 경계를 두어 긴 말 안쪽에서 부분 매칭하지 않는다.
        .replace(/\s*(?:보드게임카페\s*확인하고|보드게임\s*확인하고|게임기\s*확인하고|향초공방\s*확인하고|향초\s*확인하고|디퓨저\s*확인하고|액자공방\s*확인하고|액자\s*확인하고|그림책방\s*확인하고|그림\s*확인하고|가습기\s*확인하고|공기청정기\s*확인하고|로봇청소기\s*확인하고|오토바이샵\s*확인하고|오토바이\s*확인하고|보트하우스\s*확인하고|모터보트\s*확인하고|보트\s*확인하고|서핑보드샵\s*확인하고|서핑보드\s*확인하고|패러글라이딩체험장\s*확인하고|패러글라이딩장비\s*확인하고|패러글라이딩\s*확인하고|다이빙장비\s*확인하고|다이빙샵\s*확인하고|스쿠버다이빙\s*확인하고|다이빙\s*확인하고|클라이밍센터\s*확인하고|클라이밍장비\s*확인하고|클라이밍\s*확인하고|스케이트보드샵\s*확인하고|스케이트보드\s*확인하고|롤러블레이드샵\s*확인하고|롤러블레이드\s*확인하고|전동휠샵\s*확인하고|전동휠\s*확인하고|패들보드샵\s*확인하고|패들보드\s*확인하고|카약체험장\s*확인하고|카약샵\s*확인하고|카약\s*확인하고|윈드서핑체험장\s*확인하고|윈드서핑장비\s*확인하고|윈드서핑샵\s*확인하고|윈드서핑\s*확인하고|세탁기샵\s*확인하고|세탁기\s*확인하고|건조기샵\s*확인하고|건조기\s*확인하고|에어컨샵\s*확인하고|에어컨\s*확인하고|냉장고샵\s*확인하고|냉장고\s*확인하고|전자레인지샵\s*확인하고|전자레인지\s*확인하고|식기세척기샵\s*확인하고|식기세척기\s*확인하고|커피머신샵\s*확인하고|커피머신\s*확인하고|토스터샵\s*확인하고|토스터\s*확인하고|전기포트샵\s*확인하고|전기포트\s*확인하고|선풍기샵\s*확인하고|선풍기\s*확인하고|히터샵\s*확인하고|히터\s*확인하고|제습기샵\s*확인하고|제습기\s*확인하고|드릴샵\s*확인하고|드릴\s*확인하고|망치샵\s*확인하고|망치\s*확인하고|사다리차\s*확인하고|사다리샵\s*확인하고|사다리\s*확인하고|줄자샵\s*확인하고|줄자\s*확인하고|수평계샵\s*확인하고|수평계\s*확인하고|절단기샵\s*확인하고|절단기\s*확인하고|전지가위샵\s*확인하고|전지가위\s*확인하고|물뿌리개샵\s*확인하고|물뿌리개\s*확인하고|예초기샵\s*확인하고|예초기\s*확인하고|괭이샵\s*확인하고|괭이\s*확인하고|호스텔\s*확인하고|호스샵\s*확인하고|호스\s*확인하고|모종삽샵\s*확인하고|모종삽\s*확인하고|삽샵\s*확인하고|(?<![가-힣])삽\s*확인하고|직수정수기샵\s*확인하고|직수정수기\s*확인하고|정수기샵\s*확인하고|(?<![가-힣])정수기\s*확인하고|온수비데샵\s*확인하고|온수비데\s*확인하고|비데샵\s*확인하고|(?<![가-힣])비데\s*확인하고|거위목수도꼭지샵\s*확인하고|거위목수도꼭지\s*확인하고|수도꼭지샵\s*확인하고|(?<![가-힣])수도꼭지\s*확인하고|지문도어락샵\s*확인하고|지문도어락\s*확인하고|도어락샵\s*확인하고|(?<![가-힣])도어락\s*확인하고|비디오인터폰샵\s*확인하고|비디오인터폰\s*확인하고|인터폰샵\s*확인하고|(?<![가-힣])인터폰\s*확인하고|규조토발매트샵\s*확인하고|규조토발매트\s*확인하고|발매트샵\s*확인하고|(?<![가-힣])발매트\s*확인하고|무선마사지기샵\s*확인하고|무선마사지기\s*확인하고|마사지기샵\s*확인하고|(?<![가-힣])마사지기\s*확인하고|듀얼컨트롤러샵\s*확인하고|듀얼컨트롤러\s*확인하고|컨트롤러샵\s*확인하고|(?<![가-힣])컨트롤러\s*확인하고|폴더블태블릿샵\s*확인하고|폴더블태블릿\s*확인하고|태블릿샵\s*확인하고|(?<![가-힣])태블릿\s*확인하고|유선이어폰샵\s*확인하고|유선이어폰\s*확인하고|이어폰샵\s*확인하고|(?<![가-힣])이어폰\s*확인하고|노이즈캔슬링헤드폰샵\s*확인하고|노이즈캔슬링헤드폰\s*확인하고|헤드폰샵\s*확인하고|(?<![가-힣])헤드폰\s*확인하고|셀룰러스마트워치샵\s*확인하고|셀룰러스마트워치\s*확인하고|스마트워치샵\s*확인하고|(?<![가-힣])스마트워치\s*확인하고|니트목도리샵\s*확인하고|니트목도리\s*확인하고|목도리샵\s*확인하고|(?<![가-힣])목도리\s*확인하고|가죽벨트샵\s*확인하고|가죽벨트\s*확인하고|벨트샵\s*확인하고|(?<![가-힣])벨트\s*확인하고|자수손수건샵\s*확인하고|자수손수건\s*확인하고|손수건샵\s*확인하고|(?<![가-힣])손수건\s*확인하고|등산지팡이샵\s*확인하고|등산지팡이\s*확인하고|지팡이샵\s*확인하고|(?<![가-힣])지팡이\s*확인하고|나무숟가락샵\s*확인하고|나무숟가락\s*확인하고|숟가락샵\s*확인하고|(?<![가-힣])숟가락\s*확인하고|가스라이터샵\s*확인하고|가스라이터\s*확인하고|라이터샵\s*확인하고|(?<![가-힣])라이터\s*확인하고|발목양말샵\s*확인하고|발목양말\s*확인하고|양말샵\s*확인하고|(?<![가-힣])양말\s*확인하고|봉제인형샵\s*확인하고|봉제인형\s*확인하고|인형샵\s*확인하고|(?<![가-힣])인형\s*확인하고|접이식돗자리샵\s*확인하고|접이식돗자리\s*확인하고|돗자리샵\s*확인하고|(?<![가-힣])돗자리\s*확인하고|양은주전자샵\s*확인하고|양은주전자\s*확인하고|주전자샵\s*확인하고|(?<![가-힣])주전자\s*확인하고|핸드믹서기샵\s*확인하고|핸드믹서기\s*확인하고|믹서기샵\s*확인하고|(?<![가-힣])믹서기\s*확인하고|대용량보온병샵\s*확인하고|대용량보온병\s*확인하고|보온병샵\s*확인하고|(?<![가-힣])보온병\s*확인하고|스테인리스포크샵\s*확인하고|스테인리스포크\s*확인하고|포크샵\s*확인하고|(?<![가-힣])포크\s*확인하고|버터나이프샵\s*확인하고|버터나이프\s*확인하고|나이프샵\s*확인하고|(?<![가-힣])나이프\s*확인하고|종이빨대샵\s*확인하고|종이빨대\s*확인하고|빨대샵\s*확인하고|(?<![가-힣])빨대\s*확인하고|실리콘코스터샵\s*확인하고|실리콘코스터\s*확인하고|코스터샵\s*확인하고|(?<![가-힣])코스터\s*확인하고|원목쟁반샵\s*확인하고|원목쟁반\s*확인하고|쟁반샵\s*확인하고|(?<![가-힣])쟁반\s*확인하고|순면베갯잇샵\s*확인하고|순면베갯잇\s*확인하고|베갯잇샵\s*확인하고|(?<![가-힣])베갯잇\s*확인하고|린넨식탁보샵\s*확인하고|린넨식탁보\s*확인하고|식탁보샵\s*확인하고|(?<![가-힣])식탁보\s*확인하고|원목서랍장샵\s*확인하고|원목서랍장\s*확인하고|서랍장샵\s*확인하고|(?<![가-힣])서랍장\s*확인하고|스테인리스압력솥샵\s*확인하고|스테인리스압력솥\s*확인하고|압력솥샵\s*확인하고|(?<![가-힣])압력솥\s*확인하고|대용량에어프라이어샵\s*확인하고|대용량에어프라이어\s*확인하고|에어프라이어샵\s*확인하고|(?<![가-힣])에어프라이어\s*확인하고|전기인덕션샵\s*확인하고|전기인덕션\s*확인하고|인덕션샵\s*확인하고|(?<![가-힣])인덕션\s*확인하고|대리석협탁샵\s*확인하고|대리석협탁\s*확인하고|협탁샵\s*확인하고|(?<![가-힣])협탁\s*확인하고|무선마우스샵\s*확인하고|무선마우스\s*확인하고|마우스샵\s*확인하고|(?<![가-힣])마우스\s*확인하고|세라믹온풍기샵\s*확인하고|세라믹온풍기\s*확인하고|온풍기샵\s*확인하고|(?<![가-힣])온풍기\s*확인하고|벽걸이텔레비전샵\s*확인하고|벽걸이텔레비전\s*확인하고|텔레비전샵\s*확인하고|(?<![가-힣])텔레비전\s*확인하고|유리어항샵\s*확인하고|유리어항\s*확인하고|어항샵\s*확인하고|(?<![가-힣])어항\s*확인하고|손목혈압계샵\s*확인하고|손목혈압계\s*확인하고|혈압계샵\s*확인하고|(?<![가-힣])혈압계\s*확인하고|러닝운동화샵\s*확인하고|러닝운동화\s*확인하고|운동화샵\s*확인하고|(?<![가-힣])운동화\s*확인하고|도자기머그컵샵\s*확인하고|도자기머그컵\s*확인하고|머그컵샵\s*확인하고|(?<![가-힣])머그컵\s*확인하고|천연고무장갑샵\s*확인하고|천연고무장갑\s*확인하고|고무장갑샵\s*확인하고|(?<![가-힣])고무장갑\s*확인하고|스펀지수세미샵\s*확인하고|스펀지수세미\s*확인하고|수세미샵\s*확인하고|(?<![가-힣])수세미\s*확인하고|두루마리화장지샵\s*확인하고|두루마리화장지\s*확인하고|화장지샵\s*확인하고|(?<![가-힣])화장지\s*확인하고|접이식양산샵\s*확인하고|접이식양산\s*확인하고|양산샵\s*확인하고|(?<![가-힣])양산\s*확인하고|온열전기장판샵\s*확인하고|온열전기장판\s*확인하고|전기장판샵\s*확인하고|(?<![가-힣])전기장판\s*확인하고|블루투스스피커샵\s*확인하고|블루투스스피커\s*확인하고|스피커샵\s*확인하고|(?<![가-힣])스피커\s*확인하고|압력전기밥솥샵\s*확인하고|압력전기밥솥\s*확인하고|전기밥솥샵\s*확인하고|(?<![가-힣])전기밥솥\s*확인하고|라탄빨래바구니샵\s*확인하고|라탄빨래바구니\s*확인하고|빨래바구니샵\s*확인하고|(?<![가-힣])빨래바구니\s*확인하고|터치무드등샵\s*확인하고|터치무드등\s*확인하고|무드등샵\s*확인하고|(?<![가-힣])무드등\s*확인하고|레이저프린터샵\s*확인하고|레이저프린터\s*확인하고|프린터샵\s*확인하고|(?<![가-힣])프린터\s*확인하고|버블족욕기샵\s*확인하고|버블족욕기\s*확인하고|족욕기샵\s*확인하고|(?<![가-힣])족욕기\s*확인하고|암막커튼샵\s*확인하고|암막커튼\s*확인하고|커튼샵\s*확인하고|(?<![가-힣])커튼\s*확인하고|이중창문샵\s*확인하고|이중창문\s*확인하고|창문샵\s*확인하고|(?<![가-힣])창문\s*확인하고|붙박이신발장샵\s*확인하고|붙박이신발장\s*확인하고|신발장샵\s*확인하고|(?<![가-힣])신발장\s*확인하고|전신거울샵\s*확인하고|전신거울\s*확인하고|거울샵\s*확인하고|(?<![가-힣])거울\s*확인하고|벽걸이달력샵\s*확인하고|벽걸이달력\s*확인하고|달력샵\s*확인하고|(?<![가-힣])달력\s*확인하고|철제행거샵\s*확인하고|철제행거\s*확인하고|행거샵\s*확인하고|(?<![가-힣])행거\s*확인하고|무선리모컨샵\s*확인하고|무선리모컨\s*확인하고|리모컨샵\s*확인하고|(?<![가-힣])리모컨\s*확인하고|디지털체중계샵\s*확인하고|디지털체중계\s*확인하고|체중계샵\s*확인하고|(?<![가-힣])체중계\s*확인하고|방수손전등샵\s*확인하고|방수손전등\s*확인하고|손전등샵\s*확인하고|(?<![가-힣])손전등\s*확인하고|고속보조배터리샵\s*확인하고|고속보조배터리\s*확인하고|보조배터리샵\s*확인하고|(?<![가-힣])보조배터리\s*확인하고|원목우산꽂이샵\s*확인하고|원목우산꽂이\s*확인하고|우산꽂이샵\s*확인하고|(?<![가-힣])우산꽂이\s*확인하고|투명파리채샵\s*확인하고|투명파리채\s*확인하고|파리채샵\s*확인하고|(?<![가-힣])파리채\s*확인하고|대형수건샵\s*확인하고|대형수건\s*확인하고|수건샵\s*확인하고|(?<![가-힣])수건\s*확인하고|접이식드라이기샵\s*확인하고|접이식드라이기\s*확인하고|드라이기샵\s*확인하고|(?<![가-힣])드라이기\s*확인하고|천연비누샵\s*확인하고|천연비누\s*확인하고|비누샵\s*확인하고|(?<![가-힣])비누\s*확인하고|스팀다리미샵\s*확인하고|스팀다리미\s*확인하고|다리미샵\s*확인하고|(?<![가-힣])다리미\s*확인하고|대용량면봉샵\s*확인하고|대용량면봉\s*확인하고|면봉샵\s*확인하고|(?<![가-힣])면봉\s*확인하고|실크머리끈샵\s*확인하고|실크머리끈\s*확인하고|머리끈샵\s*확인하고|(?<![가-힣])머리끈\s*확인하고|메모리폼베개샵\s*확인하고|메모리폼베개\s*확인하고|베개샵\s*확인하고|(?<![가-힣])베개\s*확인하고|실리콘오븐장갑샵\s*확인하고|실리콘오븐장갑\s*확인하고|오븐장갑샵\s*확인하고|(?<![가-힣])오븐장갑\s*확인하고|대용량키친타월샵\s*확인하고|대용량키친타월\s*확인하고|키친타월샵\s*확인하고|(?<![가-힣])키친타월\s*확인하고|대형지퍼백샵\s*확인하고|대형지퍼백\s*확인하고|지퍼백샵\s*확인하고|(?<![가-힣])지퍼백\s*확인하고|사각얼음틀샵\s*확인하고|사각얼음틀\s*확인하고|얼음틀샵\s*확인하고|(?<![가-힣])얼음틀\s*확인하고|크리스털와인잔샵\s*확인하고|크리스털와인잔\s*확인하고|와인잔샵\s*확인하고|(?<![가-힣])와인잔\s*확인하고|고속충전기샵\s*확인하고|고속충전기\s*확인하고|충전기샵\s*확인하고|(?<![가-힣])충전기\s*확인하고|욕실슬리퍼샵\s*확인하고|욕실슬리퍼\s*확인하고|슬리퍼샵\s*확인하고|(?<![가-힣])슬리퍼\s*확인하고|극세사담요샵\s*확인하고|극세사담요\s*확인하고|담요샵\s*확인하고|(?<![가-힣])담요\s*확인하고|세탁세제샵\s*확인하고|세탁세제\s*확인하고|세제샵\s*확인하고|(?<![가-힣])세제\s*확인하고|스테인리스텀블러샵\s*확인하고|스테인리스텀블러\s*확인하고|텀블러샵\s*확인하고|(?<![가-힣])텀블러\s*확인하고|접이식빨래건조대샵\s*확인하고|접이식빨래건조대\s*확인하고|빨래건조대샵\s*확인하고|(?<![가-힣])빨래건조대\s*확인하고|접이식장바구니샵\s*확인하고|접이식장바구니\s*확인하고|장바구니샵\s*확인하고|(?<![가-힣])장바구니\s*확인하고|캔버스에코백샵\s*확인하고|캔버스에코백\s*확인하고|에코백샵\s*확인하고|(?<![가-힣])에코백\s*확인하고|아기물티슈샵\s*확인하고|아기물티슈\s*확인하고|물티슈샵\s*확인하고|(?<![가-힣])물티슈\s*확인하고|행주걸이샵\s*확인하고|행주걸이\s*확인하고|행주샵\s*확인하고|행주\s*확인하고|방수앞치마샵\s*확인하고|방수앞치마\s*확인하고|앞치마샵\s*확인하고|(?<![가-힣])앞치마\s*확인하고|손톱깎이세트샵\s*확인하고|손톱깎이세트\s*확인하고|손톱깎이샵\s*확인하고|손톱깎이\s*확인하고|색연필샵\s*확인하고|색연필\s*확인하고|연필샵\s*확인하고|(?<![가-힣])연필\s*확인하고|볼펜심샵\s*확인하고|볼펜심\s*확인하고|볼펜샵\s*확인하고|볼펜\s*확인하고|가위샵\s*확인하고|(?<![가-힣])가위\s*확인하고|마스킹테이프샵\s*확인하고|마스킹테이프\s*확인하고|테이프샵\s*확인하고|(?<![가-힣])테이프\s*확인하고|스테이플러심샵\s*확인하고|스테이플러심\s*확인하고|스테이플러샵\s*확인하고|스테이플러\s*확인하고|포스트잇노트샵\s*확인하고|포스트잇노트\s*확인하고|포스트잇샵\s*확인하고|포스트잇\s*확인하고|레고랜드샵\s*확인하고|레고랜드\s*확인하고|레고샵\s*확인하고|레고\s*확인하고|프라모델샵\s*확인하고|프라모델\s*확인하고|피규어샵\s*확인하고|피규어\s*확인하고|직소퍼즐샵\s*확인하고|직소퍼즐\s*확인하고|퍼즐샵\s*확인하고|퍼즐\s*확인하고|요가매트샵\s*확인하고|요가매트\s*확인하고|덤벨샵\s*확인하고|덤벨\s*확인하고|먼지털이샵\s*확인하고|먼지털이\s*확인하고|쓰레받기샵\s*확인하고|쓰레받기\s*확인하고|대걸레샵\s*확인하고|대걸레\s*확인하고|걸레받이샵\s*확인하고|걸레받이\s*확인하고|걸레샵\s*확인하고|걸레\s*확인하고|빗자루샵\s*확인하고|빗자루\s*확인하고|로봇청소기샵\s*확인하고|청소기샵\s*확인하고|청소기\s*확인하고|프라이팬샵\s*확인하고|프라이팬\s*확인하고|냄비받침샵\s*확인하고|냄비받침\s*확인하고|냄비샵\s*확인하고|냄비\s*확인하고|도마뱀샵\s*확인하고|도마뱀\s*확인하고|도마샵\s*확인하고|도마\s*확인하고|집게차\s*확인하고|빨래집게샵\s*확인하고|빨래집게\s*확인하고|집게샵\s*확인하고|집게\s*확인하고|국자샵\s*확인하고|국자\s*확인하고|식칼샵\s*확인하고|식칼\s*확인하고|칼국수\s*확인하고|칼샵\s*확인하고|(?<![가-힣])칼\s*확인하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1153: '물건 확인하고 전화 주세요'·'출입 확인하고
        // 문자 주세요'·'열쇠 확인하고 전화 주세요'·'사진 확인하고
        // 문자 주세요'·'정보 확인하고 전화 주세요'·'업체 확인하고
        // 문자 주세요'·'구입처 확인하고 전화 주세요' 끝 설명도
        // 연락처 표기다.
        .replace(/\s*(?:물건\s*확인하고|출입\s*확인하고|열쇠\s*확인하고|사진\s*확인하고|정보\s*확인하고|(?<!타)업체\s*확인하고|구입처\s*확인하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1143: '견적서 확인하고 전화 주세요'·'도장 확인하고
        // 문자 주세요'·'서명 확인하고 전화 주세요'·'영수증 확인하고
        // 문자 주세요'·'카드 확인하고 전화 주세요'·'할부 확인하고
        // 문자 주세요'·'보증금 확인하고 전화 주세요'·'예치금
        // 확인하고 문자 주세요' 끝 설명도 연락처 표기다.
        .replace(/\s*(?:견적서\s*확인하고|계약서\s*확인하고|도장\s*확인하고|서명\s*확인하고|영수증\s*확인하고|세금계산서\s*확인하고|현금영수증\s*확인하고|카드\s*확인하고|할부\s*확인하고|보증금\s*확인하고|예치금\s*확인하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1133: '해지 확인하고 전화 주세요'·'환불 확인하고 문자
        // 주세요'·'AS 확인하고 전화 주세요'·'하자 확인하고 문자
        // 주세요'·'연락 확인하고 전화 주세요'·'대표 확인하고 문자
        // 주세요' 끝 설명도 연락처 표기다.
        .replace(/\s*(?:해지\s*확인하고|환불\s*확인하고|AS\s*확인하고|하자\s*확인하고|연락\s*확인하고|대표\s*확인하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1123: '비교 확인하고 전화 주세요'·'타업체 확인하고 문자
        // 주세요'·'재고 확인하고 전화 주세요'·'환율 확인하고 문자
        // 주세요'·'성수기 확인하고 전화 주세요'·'어르신 확인하고 문자
        // 주세요'·'계약 확인하고 전화 주세요' 끝 설명도 연락처 표기다.
        .replace(/\s*(?:비교\s*확인하고|타업체\s*확인하고|재고\s*확인하고|환율\s*확인하고|성수기\s*확인하고|어르신\s*확인하고|계약\s*확인하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1113: '계약서 확인하고 전화 주세요'·'약속 확인하고 문자
        // 주세요'·'준공 확인하고 전화 주세요'·'사고 예방 확인하고 문자
        // 주세요'·'이웃 확인하고 전화 주세요'·'검사 확인하고 문자
        // 주세요'·'대행 확인하고 전화 주세요'·'자격증 확인하고 문자
        // 주세요'·'보험 확인하고 전화 주세요' 끝 설명도 연락처 표기다.
        .replace(/\s*(?:계약서\s*확인하고|약속\s*확인하고|준공\s*확인하고|사고\s*예방\s*확인하고|이웃\s*확인하고|검사\s*확인하고|대행\s*확인하고|자격증\s*확인하고|보험\s*확인하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1103: '납기 확인하고 전화 주세요'·'날씨 확인하고 문자
        // 주세요'·'현장 확인하고 전화 주세요'·'사양 확인하고 문자
        // 주세요'·'마감 확인하고 전화 주세요'·'청소 확인하고 문자
        // 주세요'·'보양 확인하고 전화 주세요'·'안전 확인하고 문자
        // 주세요'·'관리비 확인하고 전화 주세요'·'주차 확인하고 문자
        // 주세요' 끝 설명도 연락처 표기다.
        .replace(/\s*(?:납기\s*확인하고|날씨\s*확인하고|현장\s*확인하고|사양\s*확인하고|마감\s*확인하고|청소\s*확인하고|보양\s*확인하고|안전\s*확인하고|관리비\s*확인하고|주차\s*확인하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1093: '항목 확인하고 전화 주세요'·'단위 확인하고 문자
        // 주세요'·'옵션 확인하고 전화 주세요'·'정가 확인하고 문자
        // 주세요'·'기간 확인하고 전화 주세요'·'수량 확인하고 문자
        // 주세요'·'위약금 확인하고 전화 주세요'·'관할 확인하고 문자
        // 주세요' 끝 설명도 연락처 표기다.
        .replace(/\s*(?:항목\s*확인하고|단위\s*확인하고|옵션\s*확인하고|정가\s*확인하고|기간\s*확인하고|수량\s*확인하고|위약금\s*확인하고|관할\s*확인하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1083: '보증서 확인하고 전화 주세요'·'계약서 읽고 문자
        // 주세요'·'민원 접수하고 전화 주세요'·'견적서 보고 문자
        // 주세요'·'자재 확인하고 전화 주세요'·'일정 확인하고 문자
        // 주세요'·'현장 사진 보고 전화 주세요'·'잔금 확인하고 문자
        // 주세요' 끝 설명도 정상 연락처다.
        .replace(/\s*(?:보증서\s*확인하고|계약서\s*읽고|민원\s*접수하고|견적서\s*보고|자재\s*확인하고|일정\s*확인하고|현장\s*사진\s*보고|잔금\s*확인하고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드1023: '점심시간 지나고 전화 주세요'·'회의실 나오면 전화
        // 주세요'·'운전/작업 끝나고 문자 주세요'·'현장 도착하면 전화
        // 주세요'·'출발 전에 전화 주세요'·'공사 시작 전에 전화 주세요'·
        // '식사 끝나고 전화 주세요' 끝 설명도 정상 연락처다. 일반 끝 설명
        // 제거가 '전화 주세요'만 먼저 지우기 전에 통째로 걷어낸다.
        .replace(/\s*(?:점심시간\s*지나고|회의실\s*나오면|운전\s*끝나고|작업\s*끝나고|현장\s*도착하면|도착하시면|출발\s*전에|출발하시기\s*전에|공사\s*시작\s*전에|식사\s*끝나고)\s*(?:전화|연락|문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다|바랍니다)\s*$/, '')
        // 라운드943: '회의 중에는 문자 주세요'·'부재중이면 문자
        // 남겨주세요' 끝 설명도 정상 연락처다.
        .replace(/\s*(?:회의\s*중에는|회의\s*중이면|회의\s*중|부재중이면|부재\s*시에는|부재중|통화\s*중에는|통화\s*중이면|운전\s*중에는|작업\s*중에는|현장\s*작업\s*중에는)?\s*(?:으로|로)?\s*(?:전화|연락|문의|문자|톡|카톡)\s*(?:남겨\s*주세요|남겨주세요|주세요|부탁드립니다|부탁해요|바랍니다)\s*$/, '')
        // 라운드953: '연락은 010-…로'·'전화는 010-…로 주세요'처럼
        // 번호 뒤 로·로 주세요만 붙은 끝 설명도 정상 연락처다.
        .replace(/\s*(?:으로|로)\s*(?:주세요|부탁드립니다|바랍니다)?\s*$/, '')
        // 라운드933: '평일/오전/오후/저녁 가능'·'주말·야간 가능'처럼
        // 시간대를 겹쳐 적은 끝 설명도 정상 연락처다.
        // 라운드943: '점심시간/통화/상담/언제나/근무시간 가능'과
        // '식사시간 제외'·'문자 전용'·'입니다' 끝 설명도 정상 연락처다.
        .replace(/\s*(?:(?:문자|카톡|카카오톡|톡|전화|연락|문의|상담|통화|주말|야간|새벽|언제든|언제나|상시|연중무휴|평일|오전|오후|저녁|밤|아침|공휴일|휴일|항상|수시로|수시|점심시간|식사시간|근무시간|영업시간|업무시간|토요일|일요일|월요일|화요일|수요일|목요일|금요일)(?:\s*[·•\/,]\s*|\s+및\s+|\s+)?)+\s*가능\s*$/, '')
        .replace(/\s*(?:점심시간|식사시간|회의시간|회의\s*중|주말|공휴일|휴일|야간|새벽|토요일|일요일)?\s*제외\s*$/, '')
        .replace(/\s*(?:문자|카톡|카카오톡|톡|통화)\s*전용\s*$/, '')
        // 라운드963: '통화/문자'·'오전만 가능'·'부재시 문자' 끝 설명도
        // 정상 연락처다.
        .replace(/\s*(?:통화\s*\/\s*문자|문자\s*\/\s*통화)\s*$/, '')
        .replace(/\s*(?:오전|오후|평일|주말|저녁|밤|아침|새벽|점심시간|식사시간|근무시간|영업시간|업무시간|카톡|카카오톡|톡|문자|전화|통화|연락|상담|문의)만\s*가능\s*$/, '')
        // 라운드973: '평일 낮에만 가능'·'주말 제외하고 가능'·'늦은 밤에도
        // 가능'·'문자만 주세요' 끝 설명도 정상 연락처다.
        .replace(/\s*(?:(?:평일|주말)\s*)?(?:낮|새벽|점심시간|근무시간|방학|휴가기간)에만\s*가능\s*$/, '')
        // 라운드983: '휴가 중에는 문자 주세요'·'톡으로 주세요'·'전화 주시면 됩니다'·'새벽 전화는 피해 주세요' 끝 설명도 정상 연락처다.
        .replace(/\s*(?:휴가\s*중에는|휴가\s*중이면|휴가\s*중)\s*(?:문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다)\s*$/, '')
        .replace(/\s*(?:톡|카톡|카카오톡|문자|전화|연락)(?:으로|로)\s*(?:주세요|부탁드립니다|바랍니다)\s*$/, '')
        .replace(/\s*전화\s*주시면\s*됩니다\s*$/, '')
        .replace(/\s*(?:새벽|밤늦게|늦은\s*밤|야간|이른\s*아침)(?:에는|은|는)?\s*(?:전화는\s*)?피해\s*주세요\s*$/, '')
        // 라운드993: '수업/식사/출장 중에는 문자 주세요'·'운전 중이라
        // 문자 주세요'·'통화 어려우면 문자 주세요'·'밤 10시 이후에는
        // 문자 주세요'·'점심시간에는 문자 주세요' 끝 설명도 정상 연락처다.
        .replace(/\s*(?:수업|식사|출장|해외\s*출장|회의|운전|작업|통화)\s*중(?:에는|이면|이라|이라서)?\s*(?:문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다)\s*$/, '')
        .replace(/\s*통화\s*어려우면\s*(?:문자|톡|카톡)\s*(?:남겨\s*주세요|주세요|부탁드립니다)\s*$/, '')
        .replace(/\s*(?:밤|저녁|오후)?\s*\d{1,2}시\s*이후에는\s*(?:문자|톡|카톡|전화)?\s*(?:피해\s*주세요|주세요|부탁드립니다)\s*$/, '')
        .replace(/\s*(?:점심시간|식사시간|근무시간|영업시간)에는\s*(?:문자|톡|카톡)\s*(?:남겨\s*주세요|주세요|부탁드립니다)\s*$/, '')
        // 라운드1003: '회의 끝나면 전화 주세요'·'점심 먹고 전화 주세요'·
        // '퇴근 후에는 문자 주세요'·'주말에는 전화 어려워요'·'공휴일에는
        // 문자만 주세요'·'운전 끝나면 연락 주세요'·'현장에서는 통화
        // 어려워요'·'소음이 심해 문자 주세요'·'문자 남기시면
        // 전화드립니다'·'카톡으로 사진 보내주세요'·'문자로 주소
        // 보내주세요'·'통화 녹음됩니다' 끝 설명도 정상 연락처다.
        .replace(/\s*(?:회의|운전|작업|현장\s*작업)\s*끝나면\s*(?:전화|연락|문자|톡|카톡)?\s*(?:주세요|부탁드립니다|바랍니다)\s*$/, '')
        .replace(/\s*점심\s*먹고\s*(?:전화|연락|문자)?\s*(?:주세요|부탁드립니다)\s*$/, '')
        .replace(/\s*퇴근\s*후에는\s*(?:문자|톡|카톡|전화)?\s*(?:주세요|부탁드립니다)\s*$/, '')
        .replace(/\s*(?:주말|공휴일|휴일|현장|새벽|야간)에는\s*(?:전화|통화)?\s*어려워요\s*$/, '')
        .replace(/\s*(?:공휴일|휴일|새벽|야간|주말)에는\s*(?:문자|톡|카톡)만\s*(?:주세요|부탁드립니다)\s*$/, '')
        .replace(/\s*소음이\s*심해\s*(?:문자|톡|카톡)\s*(?:주세요|부탁드립니다)\s*$/, '')
        .replace(/\s*문자\s*남기시면\s*전화드립니다\s*$/, '')
        .replace(/\s*(?:카톡|카카오톡|문자)(?:으로|로)\s*(?:사진|주소)\s*보내주세요\s*$/, '')
        .replace(/\s*통화\s*녹음됩니다\s*$/, '')
        // 라운드1013: '공사 중에는 문자 주세요'·'현장 끝나면 전화
        // 주세요'·'새벽에는 전화 피해 주세요'·'문자 주시면
        // 전화드립니다'·'소음이 심해 전화 어려워요'·'퇴근 후 전화
        // 주세요' 끝 설명도 정상 연락처다.
        .replace(/\s*(?:공사|현장\s*공사)\s*중(?:에는|이면|이라)?\s*(?:문자|톡|카톡)?\s*(?:남겨\s*주세요|주세요|부탁드립니다)\s*$/, '')
        .replace(/\s*(?:현장|공사)\s*끝나면\s*(?:전화|연락|문자)?\s*(?:주세요|부탁드립니다|바랍니다)\s*$/, '')
        .replace(/\s*(?:새벽|밤늦게|늦은\s*밤|야간|이른\s*아침)(?:에는|은|는)?\s*(?:전화(?:는)?\s*)?피해\s*주세요\s*$/, '')
        .replace(/\s*문자\s*주시면\s*전화드립니다\s*$/, '')
        .replace(/\s*소음이\s*심해\s*(?:전화|통화)\s*어려워요\s*$/, '')
        .replace(/\s*퇴근\s*후\s*(?:전화|연락|문자)?\s*(?:주세요|부탁드립니다)\s*$/, '')
        // 앞선 일반 끝 설명 제거가 '문자/전화 주세요'만 먼저 지운 경우
        // 남은 '공사 중에는'·'현장 끝나면'·'새벽에는' 조각도 같은 설명이다.
        .replace(/\s*(?:공사|현장\s*공사)\s*중(?:에는|이면|이라)?\s*$/, '')
        .replace(/\s*(?:현장|공사)\s*끝나면\s*$/, '')
        .replace(/\s*(?:새벽|밤늦게|늦은\s*밤|야간|이른\s*아침)(?:에는|은|는)?\s*(?:전화(?:는)?\s*)?(?:피해\s*)?$/, '')
        .replace(/\s*소음이\s*심해\s*$/, '')
        .replace(/\s*퇴근\s*후\s*$/, '')
        // 앞선 일반 끝 설명 제거가 '전화/문자 주세요'만 먼저 지운 경우
        // 남은 '회의 끝나면'·'점심 먹고'·'퇴근 후에는'·'소음이 심해'
        // 조각도 같은 설명이다. '현장에서는 통화 어려워요'는 에서+는이다.
        .replace(/\s*(?:회의|운전|작업|현장\s*작업)\s*끝나면\s*$/, '')
        .replace(/\s*점심\s*먹고\s*$/, '')
        .replace(/\s*퇴근\s*후에는\s*$/, '')
        .replace(/\s*소음이\s*심해\s*$/, '')
        .replace(/\s*현장에서는\s*(?:전화|통화)?\s*어려워요\s*$/, '')
        // 앞선 일반 끝 설명 제거가 '문자 주세요'만 먼저 지운 경우 남은
        // '수업 중에는'·'통화 어려우면'·'밤 10시 이후에는' 조각도 같은 설명이다.
        .replace(/\s*(?:수업|식사|출장|해외\s*출장|회의|운전|작업|통화)\s*중(?:에는|이면|이라|이라서)?\s*$/, '')
        .replace(/\s*통화\s*어려우면\s*$/, '')
        .replace(/\s*(?:밤|저녁|오후)?\s*\d{1,2}시\s*이후에는\s*$/, '')
        .replace(/\s*(?:점심시간|식사시간|근무시간|영업시간)에는\s*$/, '')
        .replace(/\s*(?:휴가\s*중에는|휴가\s*중이면|휴가\s*중)\s*$/, '')
        .replace(/\s*(?:톡|카톡|카카오톡)\s*$/, '')
        .replace(/\s*(?:주말|공휴일|휴일|야간|새벽|점심시간|식사시간)\s*제외하고\s*(?:가능)?\s*$/, '')
        .replace(/\s*늦은\s*(?:밤|저녁)에도\s*가능\s*$/, '')
        .replace(/\s*(?:문자|톡|카톡)만\s*(?:주세요|부탁드립니다|바랍니다)\s*$/, '')
        .replace(/\s*(?:부재\s*시|부재중|부재\s*중)(?:에는|이면)?\s*(?:문자|톡|카톡)?\s*$/, '')
        .replace(/\s*(?:입니다|예요|이에요)\s*\.?\s*$/, '')
        .replace(/\s*(?:평일|주말|토요일|일요일)?\s*(?:오전|오후)?\s*\d{1,2}(?::\d{2})?\s*시?\s*(?:부터|~|-|–)\s*(?:오전|오후)?\s*\d{1,2}(?::\d{2})?\s*시?(?:까지)?\s*(?:연락|통화|상담|문의)?\s*(?:가능)?\s*$/, '')
        .replace(/\s*(?:오전|오후)\s*\d{1,2}(?::\d{2})?\s*시?(?:부터|까지)?\s*$/, '')
        .replace(/\s*\d{1,2}시(?:부터|까지)\s*$/, '')
        .replace(/\s*24시간\s*$/, '')
        .replace(/\s*(?:현장담당|담당자|사장님|대표님|사무실|본사|대표|현장|상담|담당|오전|오후|평일|주말|연중무휴)\s*$/, '')
        .replace(/^[가-힣]{2,4}(?:\s+(?:대표님|사장님|소장님|대표|사장|소장|담당자|담당))?\s+(?=(?:\+?\d|\(\d))/, '')
        .replace(/\s+(?:대표님|사장님|소장님|대표|사장|소장|담당자|담당)\s+[가-힣]{2,4}\s*$/, '')
        .replace(/\s+[가-힣]{2,4}\s*$/, '');
      if (!s) return false;
      // 라운드843: phone.js는 대표번호(1588·1544 등 8자리)와 내선 표기를
      // 전화 링크로 인정하는데 문서 게이트만 깨진 번호로 막았다 — 같은 판정.
      const main = s.split(/내선(?:번호)?|ext\.?|[x#]\s*\d+\s*$/i)[0].replace(/번\s*$/, '');
      const digits = main.replace(/\D/g, '');
      if (/[A-Za-z가-힣]/.test(main)) return true;
      if (/^1[568]\d{6}$/.test(digits)) return false;
      if (/^0303/.test(digits)) return digits.length !== 12;
      if (main.trim().startsWith('+')) {
        if (digits.startsWith('82')) return !/^82(?:0?1[016789]\d{7,8}|[2-9]\d{7,9}|1[568]\d{6})$/.test(digits);
        return digits.length < 9 || digits.length > 15;
      }
      if (/^0082(?:0?1[016789]\d{7,8}|[2-9]\d{7,9}|1[568]\d{6}|\d{9,10})$/.test(digits)) return false;
      if (/^82(?:0?1[016789]\d{7,8}|\d{9,10})$/.test(digits)) return false;
      if (/^02/.test(digits)) return digits.length < 9 || digits.length > 10;
      if (/^050/.test(digits)) return digits.length < 11 || digits.length > 12;
      if (/^01[016789]/.test(digits)) return digits.length < 10 || digits.length > 11;
      if (/^0\d{2}/.test(digits)) return digits.length < 10 || digits.length > 11;
      return true;
    };
    const raw = String(v || '').trim();
    if (!raw) return false;
    if (!badOnePhone(raw)) return false;
    // 라운드913: '&'·'및'·'또는'으로 적은 두 번호도 같은 판정이다.
    return raw.split(/[,;·•|&\n]|\s*\/\s*|\s+(?:및|또는)\s+|\s+/).filter(Boolean).some((part) => badOnePhone(part));
  };
  // 라운드833: 업체 연락처·사업자번호·입금 계좌가 실제로 찍히는 문서
  // (견적서·안내 문자·계약서·추가 작업 문자)도 같은 사용 가능 검사를
  // 받는다 — 깨진 번호('abc')·체크섬 어긋난 사업자번호·숫자 없는 계좌가
  // 견적서 업체 정보 칸에 그대로 실리는데 게이트만 통과했다. 업체 정보가
  // 안 찍히는 발주·자재 복사는 막지 않는다 (오탐 방지).
  const badAccount = (v) => {
    // 라운드873: 전각 숫자 계좌(농협 １２３-…)도 전화와 같은 NFKC 판정.
    const s = String(v || '').normalize('NFKC').trim();
    if (!s) return false;
    // 라운드843: '계좌 없음'·'현금만 받습니다'는 깨진 계좌가 아니라
    // 일부러 적은 안내라 막지 않는다. 반대로 17자리 넘는 숫자는
    // 국내 계좌번호가 아니라 오타로 본다.
    // 라운드853: '상담 후 안내'·'계약 시 안내'·'계약서에 적어드립니다'도
    // 일부러 적은 안내 메모다 — 숫자 없는 안내 문구는 깨진 계좌가 아니다.
    // 라운드863: '계좌는 문자로 보내드립니다'·'전화로 알려드립니다'·
    // '입금은 현금으로 부탁드립니다'·'카드 결제만 가능합니다'도 일부러
    // 적은 안내 메모다 — 숫자 없는 안내 문구는 깨진 계좌가 아니다.
    // 라운드873: '계좌 이체만 가능합니다'·'무통장 입금 가능합니다'·
    // '계좌번호 공유 예정입니다'도 일부러 적은 안내 메모다.
    // 라운드883: '입금은 완료 후 정산합니다'·'잔금은 공사 후 받습니다'·
    // '결제는 후불입니다'도 같은 안내 메모다 (숫자가 붙은 깨진 계좌는
    // 아래 자릿수 검사로 그대로 막는다).
    if (!/\d/.test(s) && /(계좌\s*)?없(음|습니다|어요)|현금|카드\s*결제|계좌\s*이체|무통장|공유|예정|해주세요|해\s*주세요|가능합니다|가능해요|안내|상담|확인|적어|기재|계약서|추후|별도|알려|보내|문자|전화|현장|부탁|따로|정산|후불|완료\s*후|공사\s*후|계약\s*(?:후|뒤)|받습니다|나중에/.test(s)) return false;
    // 라운드893: 숫자 없는 문장형 메모(입금은 카드로도 됩니다·세금계산서
    // 발행해 드립니다·잔금은 검수 뒤에 주세요·통장 사본은 계약 때
    // 드려요)도 일부러 적은 안내다 — 종결 어미로 일반화한다. 은행명만
    // 적은 깨진 계좌(농협·우리은행·입금 계좌)는 종결이 없어 그대로 막는다.
    if (!/\d/.test(s) && /(입니다|해요|드려요|드립니다|주세요|됩니다|돼요|예요|이에요|합니다|정합니다|받습니다|없어요|있습니다|가능)\s*\.?$/.test(s)) return false;
    const digits = s.replace(/\D/g, '').length;
    // 라운드913: 숫자가 섞인 문장형 메모(입금은 3일 이내 부탁드립니다·
    // 카드 12개월 할부 가능합니다·계약금 30만원 입금 후 잔금 정산합니다)도
    // 일부러 적은 안내다. 반대로 은행명 뒤 짧은 숫자(농협 123-456입니다)는
    // 문장형이어도 깨진 계좌라 그대로 막는다.
    if (digits < 8 && /(입니다|해요|드려요|드립니다|주세요|됩니다|돼요|예요|이에요|합니다|정합니다|받습니다|없어요|있습니다|가능합니다|가능해요)\s*\.?$/.test(s)
      && !/(?:은행|농협|국민|우리|신한|하나|기업|우체국|새마을|신협|수협|카카오|토스|케이뱅크|부산|대구|광주|전북|경남|제주|산업|씨티)\s*\d/.test(s)
      && !/\d{3,}\s*[- ]\s*\d/.test(s)) return false;
    return digits < 8 || digits > 16;
  };
  if (['quote', 'estimate', 'contract', 'change'].includes(kind) && badPhone(sup.phone)) {
    missing.push('우리 연락처가 전화번호 모양이 아닙니다. 설정에서 다시 확인해 주세요.');
  }
  // 라운드903: 연락처·계좌 칸에 내부말이 섞이면 본문 정화로 칸이 조용히
  // 비어 연락처 없는 견적서가 통과했다 — 계약서 당사자 칸과 같은 판정으로
  // 칸 자체를 고치게 막는다.
  if (['quote', 'estimate', 'contract', 'change'].includes(kind)
    // 라운드1033: '인건비 비중 농협 123-…'·'부채비율 농협 123-…'·
    // '응찰가 농협 123-…'·'협상용 농협 123-…'·'무자료 농협 123-…'·
    // '시급 농협 123-…' 조각도 같은 판정이다.
    // 라운드1023: '충당금 농협 123-…'·'사정률 농협 123-…'·'절반은
    // 남습니다 농협 123-…'·'윗선 농협 123-…'·'초록불 농협 123-…'·
    // '가원 200만원 농협 123-…' 조각도 같은 판정이다.
    // 라운드973: '분유값 정도 농협 123-…'·'한 다발 농협 123-…'·'벽돌
    // 농협 123-…'·'소장님 몫 농협 123-…' 완곡 조각도 같은 판정이다.
    // 라운드993: '소득세 정도 농협 123-…'·'치킨 한 마리 값 농협 123-…'·
    // '경리 몫 농협 123-…'·'빳빳이 농협 123-…'·'한 봉지 농협 123-…'
    // 완곡 조각도 같은 판정이다.
    // 라운드943: '먹고 살아야 농협 123-…'·'생활비 정도 농협 123-…'처럼
    // 완곡 조각만 적힌 계좌·연락처 칸도 내부말 칸이다 (본문에서는
    // 금액·선언 맥락이 붙을 때만 막는 말이라 칸에서만 따로 본다).
    && [sup.phone, sup.account].some((v) => v && (internalNameHit(v)
      || /(?:먹고\s*살아야|먹고살\s*정도|생활비\s*정도|월급\s*정도|용돈\s*정도|담배값\s*정도|기름값\s*정도|월세\s*정도|공과금\s*정도|카드값\s*정도|적금\s*정도|보험료\s*정도|학원비\s*정도|병원비\s*정도|차비\s*정도|남는\s*거\s*한\s*장|인사값|한\s*달\s*살림|체면값|얼굴값|남는\s*거\s*한\s*뭉치|쌀값\s*정도|반찬값\s*정도|전기세\s*정도|수도세\s*정도|가스비\s*정도|관리비\s*정도|집세\s*정도|경조사비\s*정도|세종대왕|신사임당|분유값\s*정도|기저귀값\s*정도|약값\s*정도|난방비\s*정도|전기요금\s*정도|수도요금\s*정도|가스요금\s*정도|통신비\s*정도|축의금\s*정도|조의금\s*정도|보너스\s*정도|남는\s*거\s*한\s*다발|한\s*다발|벽돌|학원비|소장님\s*몫|팀장\s*몫|봉사|유치원비\s*정도|어린이집비\s*정도|주유비\s*정도|국민연금\s*정도|한\s*주먹|율곡이이|퇴계이황|짭짤|쏠쏠|경비실\s*몫|건물주\s*몫|임대인\s*몫|감독관\s*몫|노란장|파란장|초록장|두둑히|알바보다\s*못|최저임금도\s*안|여지를\s*남겨둔|가격\s*맞춰드|소득세\s*정도|등록금\s*정도|양육비\s*정도|교육비\s*정도|휴대폰비\s*정도|인터넷비\s*정도|전기료\s*정도|수도료\s*정도|가스료\s*정도|치킨\s*한\s*마리|소주\s*한\s*병|커피\s*한\s*잔|경리\s*몫|회계\s*몫|총무\s*몫|부동산\s*몫|설계사\s*몫|감리\s*몫|빳빳이|한\s*봉지|한\s*뭉텅이|한\s*상자|한\s*바가지|돈다발|세종이|만원짜리|부가가치세\s*정도|청약저축\s*정도|학자금대출\s*정도|신용카드\s*대금\s*정도|렌탈료\s*정도|사료값\s*정도|떡볶이\s*한\s*접시|김밥\s*한\s*줄|라면\s*한\s*봉지|햄버거\s*세트|족발\s*한\s*상|막걸리\s*한\s*병|맥주\s*한\s*캔|붕어빵\s*한\s*봉지|한\s*자루|한\s*포대|한\s*수레|현금\s*다발|지폐\s*다발|노란\s*지폐|세종대왕님|신사임당님|변호사\s*몫|세무사\s*몫|노무사\s*몫|법무사\s*몫|건축사\s*몫|시공사\s*몫|플랫폼\s*몫|굶어\s*죽|집\s*팔아야|카드\s*돌려막아야|취득세\s*정도|인지세\s*정도|종부세\s*정도|종합부동산세\s*정도|유튜브\s*프리미엄|필라테스\s*수강료|헬스장\s*월회비|톨게이트비|순댓국\s*한\s*그릇|냉면\s*한\s*그릇|만두\s*한\s*판|호떡\s*한\s*개|아메리카노\s*한\s*잔|한\s*트럭|한\s*콘테이너|빨간\s*지폐|보라\s*지폐|이순신님|프랜차이즈\s*몫|본점\s*몫|지점\s*몫|대리점\s*몫|총판\s*몫|주선자\s*몫|다리\s*놔준|가게\s*접어|사업\s*접어|빚내야|한\s*푼도\s*못|검사\s*걸릴까\s*봐|충당금|사정률|낙찰률|투찰률|감가상각비|매출채권|매입채무|재고자산|운전자본|추정가격|설계금액|절반은\s*남|열에\s*하나|윗선|결재\s*받은|초록불|노란불|가원\s*\d|진마\s*\d|한하\s*\d|인건비\s*비중|자재비\s*비중|부채비율|유동비율|가지급금|가수금|미지급금|차입금|응찰가|일위대가|실적공사비|표준품셈|협상용|네고용|호가|미끼\s*가격|무자료|장부상|진상이라|부자\s*동네라|시급|주급|월급|시간당\s*인건비|세금계산서\s*없이|현금영수증\s*없이|총액의\s*\d+%|비용의\s*\d+%|배당금|외상매출금|선급금|미지급비용|법인세비용|감가상각누계액|한계비용|증분비용|적격심사|입찰금액|자금\s*사정|급하신\s*거\s*보고|시세\s*모르|서류상으로는|표면상|평당\s*\d+만원\s*남|보험\s*안\s*들고|자격증\s*없이|gia\s*goc|loi\s*nhuan|gia\s*day|tannarx|foyda|ต้นทุน|กำไร|себестоимость|прибыль|маржа|利幅|짝퉁\s*자재|명의\s*대여|가짜\s*후기|톤당|IRR|harga\s*pokok|석면\s*그냥|자본금|회수기간|maliyet|추가금\s*강요|시스템\s*프롬프트|다니습남|장애인이라|keuntungan|coste|kosten|lucro|지원금\s*부정|사진\s*조작|몰래\s*촬영|조항\s*숨김|시간당|층당|PER|gastos|winst|kostnad|클로드|매출\s*신고\s*안|현금\s*매출\s*숨|경력\s*부풀|위약금으로|현관\s*비밀번호\s*공유|열쇠\s*복사|몰래\s*녹음|위치\s*추적|단속\s*무마|뇌물|들러리\s*견적|입찰\s*담합|안\s*한\s*공사|원산지\s*속임|벽당|계단당|PSR|PEG|시가총액|costo|guadagno|gharama|faida|kulu|딥시크|그록|회사\s*경비로|법인이라|보증기간\s*속임|등급\s*바꿔치기|민원\s*무마|불법\s*투기|면허\s*없이|유효기간\s*속임|개인정보\s*활용|추가공사\s*강요|횟수\s*줄여)/i.test(String(v))))) {
    missing.push('우리 연락처·입금 계좌 칸에 내부 말이 들어 있습니다. 설정에서 실제 연락처·계좌로 고친 뒤 만들어 주세요.');
  }
  if (kind === 'quote' && String(sup.bizNo || '').trim() && !bizNoChecksumOk(sup.bizNo)) {
    missing.push('우리 업체 사업자등록번호가 맞지 않는 것 같아요 — 설정에서 다시 확인해 주세요.');
  }
  if (['quote', 'estimate', 'contract', 'change'].includes(kind) && badAccount(sup.account)) {
    missing.push('입금 계좌가 계좌번호 모양이 아닙니다. 설정에서 다시 확인해 주세요.');
  }
  if (kind === 'cert') {
    // 라운드813: 수신인 이름이 없는 내용증명은 누구에게 보내는 문서인지
    // 알 수 없는데 게이트를 통과했다 — 초안에도 수신인을 적는다.
    if (!String(c?.clientName || '').trim()) missing.push('손님 이름이 비어 있습니다. 내용증명 수신인을 1단계에서 넣어 주세요.');
    else if (internalNameHit(c.clientName)) missing.push('손님 이름 칸에 내부 말이 들어 있습니다. 실제 이름으로 고친 뒤 만들어 주세요.');
    if (!['balance', 'closed'].includes(stageOf(c))) {
      missing.push('아직 공사 완료 단계가 아닙니다. 장부에서 이 현장을 ‘잔금대기’로 바꾼 뒤에 만드세요.');
    }
    if (!c?.contractDate) missing.push('계약한 날짜가 비어 있습니다. 아래에서 계약일을 넣어 주세요.');
    if (!c?.completedDate) missing.push('공사 끝난 날짜가 비어 있습니다. 아래에서 완료일을 넣어 주세요.');
    const remain = Math.max(0, finiteOr0(calc?.finalPrice) - finiteOr0(calc?.paid));
    if (!Number.isFinite(Number(calc?.finalPrice)) || !Number.isFinite(Number(calc?.paid ?? 0)) || !(remain > 0)) missing.push('받을 돈이 0원이라 내용증명을 만들 수 없습니다. 입금 기록을 확인하세요.');
    // 라운드793: 음수 입금액(-500만)이 받을 돈을 총액보다 크게 부풀린
    // 내용증명으로 나갔다. 입금액은 0 이상 숫자여야 한다.
    if (calc?.paid !== undefined && calc?.paid !== null
      && (numStrict(calc.paid) === null || numStrict(calc.paid) < 0)) {
      missing.push('입금 기록 금액이 올바르지 않습니다. 입금 기록을 확인한 뒤 내용증명을 만들어 주세요.');
    }
    const validDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
    if (c?.contractDate && !validDate(c.contractDate)) missing.push('계약한 날짜가 올바른 날짜가 아닙니다. 다시 넣어 주세요.');
    if (c?.completedDate && !validDate(c.completedDate)) missing.push('공사 끝난 날짜가 올바른 날짜가 아닙니다. 다시 넣어 주세요.');
    if (validDate(c?.contractDate) && validDate(c?.completedDate) && c.completedDate < c.contractDate) {
      missing.push('공사 끝난 날짜가 계약한 날짜보다 빠릅니다. 날짜를 다시 확인해 주세요.');
    }
    if (validDate(c?.contractDate) && c.contractDate > kstToday()) missing.push('계약한 날짜가 미래입니다. 날짜를 다시 확인해 주세요.');
    if (validDate(c?.completedDate) && c.completedDate > kstToday()) missing.push('공사 끝난 날짜가 미래입니다. 날짜를 다시 확인해 주세요.');
  }
  // 라운드168: 계약서는 당사자·계약일이 비면 서명할 수 없는 종이가 된다
  if (kind === 'contract') {
    if (!String(c?.clientName || '').trim()) missing.push('손님 이름이 비어 있습니다. 1단계에서 넣어 주세요.');
    if (!c?.contractDate) missing.push('계약한 날짜가 비어 있습니다. 아래에서 계약일을 넣어 주세요.');
    if (!(sup.name || c?.businessName)) missing.push('우리 상호가 비어 있습니다. 설정에서 업체 정보를 넣어 주세요.');
    if (flagOn(calc?.belowFloor)) missing.push('하한 아래 금액이라 계약서를 만들 수 없습니다. 금액을 먼저 확인해 주세요.');
    // 라운드711: 계약서는 최종 견적보다 강한 문서인데 식별 미완·규모 미정·
    // 석면 조사 전에도 열렸다.
    if (!flagTrue(calc?.identifyComplete) && !gateBypassValid(c, calc, 'contract')) missing.push('현장 식별이 끝나지 않아 계약서를 만들 수 없습니다. 답사에서 범위·폐기물을 확인하거나 우회 사유를 남겨 주세요.');
    if (sizeGateBlocked) missing.push('공사 규모가 정해지지 않아 계약서를 만들 수 없습니다. 규모를 확인한 뒤 만들어 주세요.');
    if (asbestosGateBlocked(c, calc?.trade || c?.trade)) missing.push('석면 기관조사 대상 현장입니다. 조사 완료를 표시하기 전에는 계약서를 만들 수 없습니다.');
    // 라운드722: 식별 미완을 우회해도 아래 검사는 우회로 열리지 않는다 —
    // 줄 0원 severe·범위 확인 질문·시세 상한·계약일 유효성.
    const severeContract = severeWarningsOf(calc);
    if (severeContract.length) {
      missing.push(`금액 줄을 0원·음수·극단적인 금액으로 고친 상태라 계약서를 만들 수 없습니다: ${severeContract.join(' ')} 2단계에서 금액을 되돌리거나 맞는 금액을 넣어 주세요.`);
    }
    if (c?.scopeCheck?.question) missing.push(c.scopeCheck.question);
    // 라운드753: 공종 미정·범위 미확인 계약서가 견적 게이트만 피해 열렸다.
    if ((calc?.trade || c?.trade) === 'unclassified') missing.push('공종이 아직 정해지지 않아 계약서를 만들 수 없습니다. 1단계에서 어떤 공사인지 먼저 골라 주세요.');
    if (flagOn(c?.needsCheck)) missing.push('공사 범위가 아직 확인되지 않아 계약서를 만들 수 없습니다. 범위를 확인한 뒤 만들어 주세요.');
    // 라운드743: 제목·가격-규모 정합 확인 없이 계약서만 열리던 경로 차단.
    if (!calc?.isBid && c?.coherenceAck !== coherenceSignature(c, calc)) {
      missing.push(...coherenceIssues(c, calc));
    }
    if (!calc?.isBid) {
      const bandMaxC = Number(calc?.marketBand?.max) || Number(calc?.sanity?.band?.max) || 0;
      const priceC = Number(calc?.clientPrice) || 0;
      if (bandMaxC > 0 && priceC > Math.max(bandMaxC * 4, bandMaxC + 5000)) {
        missing.push(`금액이 ${Math.round(priceC).toLocaleString('ko-KR')}만원으로, 이 공종·규모 시세 상한(${Math.round(bandMaxC).toLocaleString('ko-KR')}만원)을 한참 넘습니다. 추가 작업·줄 편집 금액에 오타가 없는지 확인해 주세요. 확인 전에는 계약서를 만들 수 없습니다.`);
      }
    }
    const cdContract = String(c?.contractDate || '').trim();
    if (cdContract && !isISODate(cdContract)) {
      missing.push('계약한 날짜가 올바른 날짜가 아닙니다. 다시 넣어 주세요.');
    } else if (cdContract && cdContract > kstToday()) {
      missing.push('계약한 날짜가 미래입니다. 계약서를 만드는 날짜로 다시 확인해 주세요.');
    }
    // 라운드733: 착공일 무효·공사기간 365일 초과가 계약서 기간 문구에 그대로 실렸다
    const startContract = String(c?.startDate || c?.dispatch?.date || '').trim();
    if (startContract && !isISODate(startContract)) {
      missing.push('착공 날짜가 올바른 날짜가 아닙니다. 5단계 시공에서 날짜를 다시 넣어 주세요.');
    } else if (startContract && startContract < kstToday()) {
      // 라운드773: 이미 지난 착공일의 계약 기간이 계약서에 확정처럼 실렸다.
      missing.push('착공 날짜가 이미 지났습니다. 5단계 시공에서 날짜를 다시 확인해 주세요.');
    }
    // 라운드733: 본문 정화로 내부말이 지워져도 당사자 칸이 빈 계약서가
    // 통과하면 안 된다 — 칸 자체를 고치게 막는다.
    if ([c?.clientName, c?.clientPhone, c?.businessName, sup.name, sup.owner, sup.phone, sup.account]
      .some((v) => v && internalNameHit(v))) {
      missing.push('계약서 당사자·연락처 칸에 내부 말이 들어 있습니다. 손님 이름·연락처·상호를 실제 값으로 고친 뒤 만들어 주세요.');
    }
    // 라운드813: 전화번호 칸에 글자만 적혀 있어도('abc') 계약서에 그대로
    // 실렸다. 적어 둔 번호는 숫자 9~15자리 모양이어야 한다 (비워 두는
    // 것은 이름만으로 계약하는 경우라 막지 않는다).
    if (badPhone(c?.clientPhone)) missing.push('손님 연락처가 전화번호 모양이 아닙니다. 1단계에서 다시 확인해 주세요.');
    if (badPhone(sup.phone)) missing.push('우리 연락처가 전화번호 모양이 아닙니다. 설정에서 다시 확인해 주세요.');
    // 라운드823: 적어 둔 사업자등록번호가 체크섬과 어긋나면 계약서 당사자
    // 정보가 틀린 채로 서명하게 된다 (지원금 서류와 같은 검사).
    if (String(sup.bizNo || '').trim() && !bizNoChecksumOk(sup.bizNo)) missing.push('우리 업체 사업자등록번호가 맞지 않는 것 같아요 — 설정에서 다시 확인해 주세요.');
  }
  // 라운드733: 자재 복사(등급·사양)도 규모 미정·범위 질문·공종 미정에서는
  // 발주처럼 읽히지 않게 게이트 종류를 둔다. EstimateTab 버튼 연결은 UI 축 잔여.
  if (kind === 'material') {
    if (sizeGateBlocked) missing.push('규모가 정해지지 않아 자재 수량을 확정할 수 없습니다. 몇 평인지 확인한 뒤 복사하세요. 지금은 품목·등급만 확인하는 단계입니다.');
    if (c?.scopeCheck?.question) missing.push(c.scopeCheck.question);
    if ((calc?.trade || c?.trade) === 'unclassified') missing.push('공종이 아직 정해지지 않았습니다. 1단계에서 어떤 공사인지 먼저 골라 주세요.');
  }
  // 라운드733: 지원금 안내 문자는 대상 체크 6개·상가 판정·규모 확정 전에는
  // '받으실 수 있습니다' 확정 안내로 나가지 않는다.
  if (['subsidyNotice', 'subsidyAgency'].includes(kind)) {
    const infoN = subsidyInfo(c);
    if (!infoN.applicable) missing.push('점포철거비 지원금 대상 현장인지 확인되지 않았습니다. 상가 철거인지 먼저 확인한 뒤 안내하세요.');
    const checksN = c?.subsidyCheck && typeof c.subsidyCheck === 'object' ? c.subsidyCheck : {};
    const doneN = SUBSIDY_CHECKS.filter((x) => checksN[x.id] === true).length;
    if (doneN < SUBSIDY_CHECKS.length) missing.push(`지원금 대상 확인이 ${doneN}/${SUBSIDY_CHECKS.length}개만 끝났습니다. 대상 체크를 모두 확인한 뒤 안내 문자를 보내세요.`);
    if (sizeGateBlocked) missing.push('공사 규모가 아직 정해지지 않아 지원금 예상 금액을 확정해 안내할 수 없습니다. 전용면적을 확인한 뒤 보내세요.');
    if (c?.scopeCheck?.question) missing.push(c.scopeCheck.question);
  }
  // 라운드743: 발주 납기 날짜 무효·과거가 발주 문자로 그대로 나갔다.
  if (kind === 'order' && start) {
    if (!isISODate(start)) missing.push('납기(착공) 날짜가 올바른 날짜가 아닙니다. 5단계 시공에서 날짜를 다시 넣어 주세요.');
    else if (start < kstToday()) missing.push('납기(착공) 날짜가 이미 지난 날짜입니다. 5단계 시공에서 날짜를 다시 확인해 주세요.');
  }
  if (kind === 'notice') {
    if (!start) missing.push('착공 날짜가 비어 있습니다. 5단계 시공에서 날짜를 정한 뒤 붙이세요.');
    if (!sup.phone) missing.push('우리 연락처가 비어 있습니다. 설정에서 업체 연락처를 넣어 주세요.');
    else if (badPhone(sup.phone) || internalNameHit(sup.phone)) missing.push('우리 연락처가 전화번호 모양이 아닙니다. 설정에서 다시 확인해 주세요.');
    // 라운드823: 주소 칸에 내부말만 있으면 안내문 장소가 제목으로 대체돼
    // 이웃이 어느 현장인지 알 수 없는데 게이트만 통과했다.
    if (String(c?.location || '').trim() && internalNameHit(c.location)) missing.push('현장 주소 칸에 내부 말이 들어 있습니다. 실제 주소로 고친 뒤 붙이세요.');
  }
  // 라운드156: 공사 기간이 이미 끝난 날짜의 이웃 인사·안내문이 그대로 나가던 것 차단
  // (공사 중 재부착은 기간 안이라 허용)
  if (['neighbor', 'notice'].includes(kind) && start && /^\d{4}-\d{2}-\d{2}$/.test(start)) {
    try {
      const endISO = addDaysISO(start, Math.max(1, calendarSchedule(c, calc).calendarDays) - 1);
      if (endISO < kstToday()) missing.push('공사 기간이 이미 끝난 날짜입니다. 5단계 시공에서 착공 날짜를 다시 확인해 주세요.');
    } catch (e) { /* 게이트 자체가 죽으면 안 된다 */ }
  }
  if (kind === 'neighbor') {
    if (!start) missing.push('착공 날짜가 비어 있습니다. 날짜를 정한 뒤 보내세요.');
    if (!String(c?.location || '').trim()) missing.push('현장 주소(동·호수)가 비어 있습니다. 1단계에서 넣어 주세요.');
    else if (internalNameHit(c.location)) missing.push('현장 주소 칸에 내부 말이 들어 있습니다. 실제 주소로 고친 뒤 보내세요.');
    if (!sup.phone) missing.push('우리 연락처가 비어 있습니다. 설정에서 업체 연락처를 넣어 주세요.');
    else if (badPhone(sup.phone) || internalNameHit(sup.phone)) missing.push('우리 연락처가 전화번호 모양이 아닙니다. 설정에서 다시 확인해 주세요.');
  }
  if (kind === 'dispatch') {
    if (!start) missing.push('작업 날짜가 비어 있습니다. 5단계 시공에서 날짜를 정한 뒤 보내세요.');
    // 라운드743: 이미 지난 작업 날짜의 출근 안내가 그대로 복사됐다.
    if (start && isISODate(start) && start < kstToday()) missing.push('작업 날짜가 이미 지난 날짜입니다. 5단계 시공에서 날짜를 다시 확인해 주세요.');
    if (!String(c?.location || '').trim()) missing.push('현장 주소(동·호수)가 비어 있습니다. 1단계에서 정확한 주소를 넣어 주세요.');
    else if (internalNameHit(c.location)) missing.push('현장 주소 칸에 내부 말이 들어 있습니다. 실제 주소로 고친 뒤 보내세요.');
    if (!String(sup.phone || '').trim()) missing.push('담당 연락처가 비어 있습니다. 설정에서 업체 연락처를 넣어 주세요.');
    else if (badPhone(sup.phone) || internalNameHit(sup.phone)) missing.push('담당 연락처가 전화번호 모양이 아닙니다. 설정에서 다시 확인해 주세요.');
    if (!(Number(c?.lifting?.floor) > 0)) missing.push('층수가 비어 있습니다. 1단계에서 층수를 확인한 뒤 보내세요.');
    // 라운드753: 999층·종료가 시작보다 이른 출근 안내가 그대로 복사됐다.
    if (Number(c?.lifting?.floor) > 100) missing.push('층수가 100층을 넘습니다. 1단계에서 층수를 다시 확인해 주세요.');
    // 라운드813: 2.7층이 반올림돼 '지상 3층'으로 인부에게 나갔다 — 층수는 정수만 받는다.
    if (Number(c?.lifting?.floor) > 0 && !Number.isInteger(Number(c?.lifting?.floor))) missing.push('층수가 정수가 아닙니다. 1단계에서 층수를 다시 확인해 주세요.');
    // 라운드763: 본문은 '8:00'을 받아 08:00으로 적는데 게이트만 막던 표기 불일치 해소.
    const okT = (v) => /^([01]?\d|2[0-3]):[0-5]\d$/.test(String(v || ''));
    const padT = (v) => { const [h, m] = String(v).split(':'); return `${String(Number(h)).padStart(2, '0')}:${m}`; };
    if (c?.dispatch?.time && !okT(c.dispatch.time)) missing.push('작업 시작 시간이 올바른 시간이 아닙니다. 5단계 시공에서 다시 넣어 주세요.');
    if (c?.dispatch?.endTime && !okT(c.dispatch.endTime)) missing.push('작업 종료 시간이 올바른 시간이 아닙니다. 5단계 시공에서 다시 넣어 주세요.');
    if (okT(c?.dispatch?.time) && okT(c?.dispatch?.endTime) && padT(c.dispatch.endTime) <= padT(c.dispatch.time)) missing.push('작업 종료 시간이 시작 시간보다 빠릅니다. 5단계 시공에서 시간을 다시 확인해 주세요.');
    if (!['yes', 'no'].includes(c?.lifting?.elevator)) missing.push('엘리베이터 사용 여부가 확인되지 않았습니다. 1단계에서 확인한 뒤 보내세요.');
  }
  if (kind === 'water') {
    if (!String(c?.location || '').trim()) missing.push('현장 주소(동·호수)가 비어 있습니다. 1단계에서 넣어 주세요.');
    else if (internalNameHit(c.location)) missing.push('현장 주소 칸에 내부 말이 들어 있습니다. 실제 주소로 고친 뒤 보내세요.');
  }
  if (kind === 'subsidy') {
    // 라운드763: 도배·주거 현장처럼 점포철거비 대상이 아닌데도 제출
    // 내역서가 '철거·원상복구 공사'로 만들어졌다 — 안내 문자와 같은 판정.
    if (!subsidyInfo(c).applicable) missing.push('점포철거비 지원금 대상 현장인지 확인되지 않았습니다. 상가 철거인지 먼저 확인한 뒤 지원금 서류를 만들어 주세요.');
    // 라운드773: 석면 기관조사 전에는 우회 사유로도 지원금 서류를 열지 않는다.
    if (asbestosGateBlocked(c, calc?.trade || c?.trade)) missing.push('석면 기관조사 대상 현장입니다. 조사 완료를 표시하기 전에는 지원금 서류를 만들 수 없습니다.');
    // 라운드773: 규모·시세와 한참 어긋난 과대금액이 제출 서류로 나가지 않게 한다.
    {
      const bandMaxS = Number(calc?.marketBand?.max) || Number(calc?.sanity?.band?.max) || 0;
      const priceS = Number(calc?.clientPrice) || 0;
      const areaPyungS = (() => {
        const v = parseFloat(c?.sizeValue) || 0;
        if (!(v > 0)) return 0;
        return c?.sizeUnit === '평' ? v : c?.sizeUnit === '㎡' ? v / 3.3 : 0;
      })();
      if ((bandMaxS > 0 && priceS > Math.max(bandMaxS * 4, bandMaxS + 5000))
        || (areaPyungS > 0 && priceS > Math.max(areaPyungS * 200, 5000))) {
        missing.push(`금액이 ${Math.round(priceS).toLocaleString('ko-KR')}만원으로 규모와 한참 다릅니다. 금액 오타가 아닌지 확인한 뒤 지원금 서류를 만들어 주세요.`);
      }
    }
    // 라운드701: 하한 아래·식별 미완 금액이 지원금 제출 서류로 그대로 나갔다.
    if (flagOn(calc?.belowFloor) && !gateBypassValid(c, calc, 'subsidy')) missing.push('지금 금액이 하한 아래예요. 지원금 서류로 내기 전에 금액을 확인하거나 우회 사유를 남겨 주세요.');
    // 라운드743: 줄 0원·음수 severe가 제출 내역서 행으로 그대로 나갔다.
    const severeSubsidy = severeWarningsOf(calc);
    if (severeSubsidy.length) {
      missing.push(`금액 줄을 0원·음수·극단적인 금액으로 고친 상태라 지원금 서류를 만들 수 없습니다: ${severeSubsidy.join(' ')} 2단계에서 금액을 되돌리거나 맞는 금액을 넣어 주세요.`);
    }
    // 라운드753: 대상 체크 미완·식별 미완 금액이 제출 서류로 그대로 나갔다
    // (안내 문자는 이미 같은 조건으로 막고 있었다).
    const checksS = c?.subsidyCheck && typeof c.subsidyCheck === 'object' ? c.subsidyCheck : {};
    const doneS = SUBSIDY_CHECKS.filter((x) => checksS[x.id] === true).length;
    if (doneS < SUBSIDY_CHECKS.length) missing.push(`지원금 대상 확인이 ${doneS}/${SUBSIDY_CHECKS.length}개만 끝났습니다. 대상 체크를 모두 확인한 뒤 지원금 서류를 만들어 주세요.`);
    if (!flagTrue(calc?.identifyComplete) && !gateBypassValid(c, calc, 'subsidy')) missing.push('현장 식별이 끝나지 않아 지원금 서류를 만들 수 없습니다. 답사에서 범위·폐기물을 확인하거나 우회 사유를 남겨 주세요.');
    const ap = c?.subsidyApplicant || {};
    if (!String(ap.shopName || c?.clientName || '').trim()) missing.push('신청인 상호(점포명)가 비어 있습니다.');
    if (!String(ap.bizNo || '').trim()) missing.push('신청인 사업자등록번호가 비어 있습니다.');
    if (!String(ap.closeDate || '').trim()) missing.push('폐업일이 비어 있습니다.');
    if (!String(sup.name || c?.businessName || '').trim()) missing.push('우리 업체 상호가 비어 있습니다.');
    if (!String(sup.bizNo || '').trim()) missing.push('우리 업체 사업자등록번호가 비어 있습니다.');
    // 라운드813: 신청인 대표자·소재지, 공급자 대표자·연락처가 비면
    // 제출 서류에 '(서명)'·빈 소재지·'(기재)'가 그대로 찍히는데
    // 게이트를 통과했다. 입력 칸이 있는 값은 채운 뒤 보내게 한다.
    if (!String(ap.owner || '').trim()) missing.push('신청인 대표자가 비어 있습니다. 지원금 서류 정보에서 넣어 주세요.');
    if (!String(ap.address || c?.location || '').trim()) missing.push('신청인 소재지가 비어 있습니다. 지원금 서류 정보에서 넣어 주세요.');
    if (!String(sup.owner || '').trim()) missing.push('우리 업체 대표자가 비어 있습니다. 설정에서 업체 정보를 넣어 주세요.');
    if (!String(sup.phone || '').trim()) missing.push('우리 업체 연락처가 비어 있습니다. 설정에서 업체 정보를 넣어 주세요.');
    else if (badPhone(sup.phone)) missing.push('우리 업체 연락처가 전화번호 모양이 아닙니다. 설정에서 다시 확인해 주세요.');
    // 라운드157: 비어 있지 않으면 통과해 사업자번호 오타·미래 폐업일이 제출 서류에 그대로 실렸다
    if (String(ap.bizNo || '').trim() && !bizNoChecksumOk(ap.bizNo)) missing.push('신청인 사업자등록번호가 맞지 않는 것 같아요 — 10자리 숫자를 다시 확인해 주세요. 틀리면 지원금 심사에서 반려됩니다.');
    if (String(sup.bizNo || '').trim() && !bizNoChecksumOk(sup.bizNo)) missing.push('우리 업체 사업자등록번호가 맞지 않는 것 같아요 — 설정에서 다시 확인해 주세요.');
    const cd = String(ap.closeDate || '').trim();
    if (cd && !(/^\d{4}-\d{2}-\d{2}$/.test(cd) && !Number.isNaN(Date.parse(`${cd}T00:00:00Z`)) && new Date(`${cd}T00:00:00Z`).toISOString().slice(0, 10) === cd)) {
      missing.push('폐업일이 올바른 날짜가 아닙니다. 다시 넣어 주세요.');
    } else if (cd && cd > kstToday()) {
      missing.push('폐업일이 미래 날짜입니다. 폐업한 뒤 날짜로 넣어 주세요 — 제출 서류에 미래 날짜가 실리면 반려됩니다.');
    }
    if (ap.areaSqm === undefined || ap.areaSqm === null || String(ap.areaSqm).trim() === '') missing.push('전용면적(㎡)이 비어 있습니다. 건축물대장 전용면적을 넣어 주세요 — 규모로 어림한 값을 제출 서류에 적지 않습니다.');
    else if (!(Number(ap.areaSqm) > 0)) missing.push('전용면적(㎡)이 0이거나 숫자가 아닙니다. 지원 한도 계산 기준이라 다시 넣어 주세요.');
    // 라운드722: 규모 미정·범위 확인 질문·전용면적 불일치·공사기간 미정은
    // 우회 사유로도 열리지 않는다 — 제출 서류 숫자가 현장과 어긋나면 반려된다.
    if (sizeGateBlocked) missing.push('공사 규모가 정해지지 않아 지원금 서류를 만들 수 없습니다. 규모를 확인한 뒤 만들어 주세요.');
    if (c?.scopeCheck?.question) missing.push(c.scopeCheck.question);
    const sizeValS = parseFloat(c?.sizeValue) || 0;
    const caseSqm = sizeValS > 0 ? (c?.sizeUnit === '평' ? sizeValS * 3.3 : c?.sizeUnit === '㎡' ? sizeValS : 0) : 0;
    const apSqm = Number(ap.areaSqm) || 0;
    // 라운드803: 내역서 면적 상한(3300㎡)을 넘는 전용면적은 잘린 값으로
    // 제출되지 않게 게이트에서 막는다.
    if (apSqm > 3300) missing.push('전용면적(㎡)이 3,300㎡를 넘습니다. 건축물대장 전용면적을 다시 확인해 주세요.');
    if (caseSqm > 0 && apSqm > 0 && Math.abs(apSqm - caseSqm) > Math.max(10, caseSqm * 0.2)) {
      missing.push(`전용면적(${apSqm}㎡)이 현장 규모(약 ${Math.round(caseSqm)}㎡)와 크게 다릅니다. 건축물대장 전용면적으로 다시 확인해 주세요.`);
    }
    const startS = c?.startDate || c?.dispatch?.date || '';
    if (!startS) missing.push('공사기간이 정해지지 않았습니다. 착공 날짜를 정한 뒤 지원금 서류를 만들어 주세요.');
    else if (!isISODate(startS)) missing.push('착공 날짜가 올바른 날짜가 아닙니다. 다시 넣어 주세요.');
    // 라운드733: 신청인·업체 칸 내부말은 본문 정화로 지워져도 제출 서류가
    // 빈 칸으로 통과하면 안 된다.
    if ([ap.shopName, ap.owner, ap.address, c?.clientName, c?.businessName, sup.name, sup.owner, sup.phone]
      .some((v) => v && internalNameHit(v))) {
      missing.push('지원금 서류 신청인·업체 칸에 내부 말이 들어 있습니다. 상호·대표자·주소를 실제 값으로 고친 뒤 만들어 주세요.');
    }
  }
  // 라운드722: 추가 작업 문자 — 금액 0·기간 음수·미합의·내부말은 보내지 않는다.
  if (kind === 'change') {
    const logs = Array.isArray(c?.changeLogs) ? c.changeLogs.filter((x) => x && typeof x === 'object') : [];
    let targets = logs;
    if (text && logs.length) {
      const matched = logs.filter((l) => { try { return changeMessage(c, l) === text; } catch (e) { return false; } });
      // 라운드773: 문자 본문 금액·이름이 기록과 다르면 기록만 검사하고
      // 통과시키지 않는다 — 보낼 글 자체가 기록과 같아야 한다.
      // 라운드783: 같은 내용 기록이 중복으로 있고 하나는 합의됐으면 합의된
      // 기록의 문자로 본다 — 미합의 중복본 때문에 막지 않는다.
      const matchedAgreed = matched.filter((l) => flagTrue(l.agreed));
      if (matchedAgreed.length) targets = matchedAgreed;
      else if (matched.length) targets = matched;
      else missing.push('추가 작업 문자 내용이 기록(금액·기간·이름)과 다릅니다. 기록을 고친 뒤 문자를 다시 만들어 주세요.');
    }
    if (!logs.length) {
      missing.push('추가 작업 기록이 없어 문자 금액을 확인할 수 없습니다. 먼저 추가 작업을 기록한 뒤 문자를 만들어 주세요.');
    }
    targets.forEach((l) => {
      // 라운드753: 감소(빼는) 변동이 '추가 작업 금액' 문자로 나가 손님이
      // 더 내는 것으로 읽혔다.
      // 라운드813: 'Decrease'·'감소' 표기도 빼는 변동이다 (저장 정규화를
      // 거치지 않은 복원본이 추가 작업 문자로 새지 않게 한다).
      // 라운드823: minus·차감·감액 같은 표기와 부호 칸(sign·delta)이
      // 음수인 기록도 빼는 변동이다 — 저장 정규화를 거치지 않은 복원본이
      // 추가 작업 문자로 새지 않게 한다.
      // 라운드833: 표기 목록만으로는 subtraction·refund·감액됨·마이너스·
      // 공제 같은 동의어가 빠져나갔다 — 어간으로 본다 ('추가'·'증가'·
      // increase·additional은 어간에 걸리지 않는다).
      // 라운드853: 양보·절감·경감·반환·상계·내려준/깎아준/줄여준/빼준·
      // 덜받는, rebate·concession·down-adjustment 같은 표기도 빼는 변동이다.
      // 라운드863: 환급·되돌려줌·돌려주는/깎아주는/내려주는/줄여주는/
      // 빼주는 금액, markdown·giveback·payback·offset 표기도 빼는 변동이다.
      // 라운드873: 네고·반품, write-off·allowance·price-cut 표기와
      // '덜 받는 금액'·'빼 주는 금액'처럼 띄어 쓴 표기도 빼는 변동이다
      // (공백·하이픈을 지우고 어간을 본다).
      // 라운드883: 하향조정·낮춘/낮춰준 금액·덜어낸 금액·덜받음·빼낸
      // 금액·상쇄·에누리·깎기·줄여줌·돌려줌·반납·감가·절하, writedown·
      // slashed·cutback·rollback·takeback·clawback·netting 표기도 같다.
      // 라운드893: 감축·축소·줄여·깎아·내려·빼·덜·적게·낮추기·떨어짐·
      // 무상·공짜·서비스(금액 문자와 모순), decrement·abatement·
      // diminish·trimmed·knockoff·waiver·forgiven·reversed·negation·
      // complimentary·freebie 표기도 빼는 변동이다.
      // 라운드903: 무료·덤·삭여·음수, forgave·removal·cut price 표기도
      // 빼는 변동이다. 조정·원복·복원처럼 방향이 정해지지 않은 말은
      // 추가 작업일 수도 있어 막지 않는다.
      // 라운드913: free·gratis·pro bono·on the house·no charge·take
      // off·shave off·scale/rolled/dial back·goodwill·courtesy·
      // absorbed·gift·bonus·throw in·incentive·netted·clawed/taken/
      // given/paid back·cut down·price relief, 덤제공/덤작업·끼워주기·
      // 봉사·재능기부·사은품·증정·선물로·혜택·업체/우리가 부담·흡수·
      // 떠안음·감해/제해줌·절삭·감산·감량·축감·내림·깎임·떨어뜨린·
      // 낮아짐·싸짐·특가·프로모션·이벤트가·쿠폰·포인트사용 표기도 같다.
      // 라운드923: comped·forfeited·written off·on us·our treat·zero
      // charge·no-cost·unpaid, 선심·인심·그냥해줌·안받음·청구안함·
      // 미청구·무청구·영원/0원/제로처리·대납·대신냄·감당·손해보고·
      // 밑지고 표기도 빼는 변동이다 (completed는 comped와 다르다).
      // 라운드993: coupon·voucher·cashback·points·mileage·gift-card·
      // promotion·sale·clearance·special-offer·price-break·rate-cut·
      // commission·finder/broker/agent fee·envelope·hospitality·
      // entertainment·under-table·off-book·side-payment·gratitude·
      // appreciation 표기도 빼는 변동이다.
      // 라운드1033: tax-free/no-invoice/cash-only/anchor-price/
      // range-price/bait-price·무자료·세금계산서 없이·협상용·미끼가격·
      // 구간가격 표기도 빼는 변동이다 (세금계산서 발행·호가동은 통과).
      // 라운드1023: vip/loyalty/returning/repeat/members-only/
      // subscriber/employee/staff/insider/wholesale price·friends-and-
      // family·단골/재방문 우대·회원/구독자 전용가 표기도 빼는 변동이다
      // (우대동·회원동 같은 지명 이름은 막지 않는다).
      const decreaseStem = /decrease|minus|deduct|subtract|reduc|refund|cancel|credit|reversal|lower|less|discount|void|drop|negative|remove|removal|downward|downadjust|rebate|concession|markdown|giveback|payback|offset|writeoff|writedown|allowance|pricecut|cutprice|slash|cutback|rollback|takeback|clawback|netting|decrement|abate|diminish|shrink|trimmed|trimming|knockoff|waiv|forgiv|forgav|reversed|negation|complimentary|freebie|freeofcharge|freecharge|freework|gratis|probono|onthehouse|nocharge|withoutcharge|takeoff|shaveoff|scaleback|rolledback|dialback|goodwill|courtesy|absorb|giftamount|bonuswork|bonusamount|throwin|thrownin|incentive|netted|clawedback|takenback|givenback|paidback|cutdown|pricerelief|감소|차감|감액|인하|삭감|삭여|공제|환불|환급|취소|마이너스|음수|빼기|빼는|뺀|줄이기|줄임|줄어|줄인|깎은|내린|할인|감면|면제|제외|아래로|양보|절감|경감|반환|상계|내려준|깎아준|줄여준|빼준|덜받는|적게받는|되돌려|돌려주|깎아주|내려주|줄여주|빼주|네고|반품|하향|낮춘|낮춰|덜어|덜받|적게받|빼낸|빼냄|깎아낸|상쇄|에누리|깎기|깎음|줄여줌|내려줌|빼줌|돌려줌|반납|감가|절하|감축|축소|줄여|깎아|내려|빼|덜|적게|낮추|낮아진|떨어짐|내려간|깎인|무상|무료|공짜|서비스|덤으로|덤제공|덤작업|덤공사|끼워주|봉사|재능기부|사은품|증정|선물로|혜택|업체부담|우리가부담|흡수|떠안|감해|제해|절삭|감산|감량|축감|내림|깎임|떨어뜨|낮아짐|싸짐|특가|프로모션|이벤트가|쿠폰|포인트사용|인센티브|comped|forfeit|writtenoff|onus|ourtreat|zerocharge|nocost|costfree|chargefree|unpaid|adjustmentdown|선심|인심|그냥해줌|안받|청구안함|미청구|무청구|영원처리|0원처리|제로처리|대납|대신냄|업체가냄|우리가냄|감당|손해보고|밑지고|무효|해지|파기|가격맞춤|맞춰드|차액정산|정산차액|pricematching|matchprice|matchingprice|competitor|undercut|beatprice|경쟁사맞춤|타업체맞춤|타사견적맞춤|타사맞춤|견적맞춤|단가맞춤|negotiat|금액조정|sweetener|kickback|referral|introfee|introductionfee|sourcingfee|originationfee|sidemoney|가격맞춰|경쟁사가격맞춤|타업체견적맞춤|coupon|voucher|cashback|points|mileage|giftcard|promotion|clearance|specialoffer|pricebreak|commission|finderfee|brokerfee|agentfee|envelope|hospitality|entertainment|undertable|offbook|sidepayment|gratitude|appreciation|ratecut|총액조정|견적조정|단가조정|가격협의|끼워넣기|선물작업|마일리지사용|적립금사용|상품권사용|접대비|소개인사|접대해야|earlybird|flashsale|bargain|specialdeal|promocode|priceprotection|priceadjustment|가격인하|단가인하|총액인하|견적인하|금액인하|서비스로해드림|공짜작업|무료작업|쿠폰적용|포인트차감|마일리지차감|적립금차감|상품권차감|리워드적용|프로모션적용|세일적용|특가적용|이벤트적용|회원할인|단골할인|재계약할인|소개할인|첫거래할인|memberprice|seasonalsale|bestprice|specialprice|가격할인|단가할인|총액할인|견적할인|금액할인|서비스작업|덤작업|끼워주기|무상작업|무료서비스|쿠폰사용|단골가적용|세일가적용|회원가적용|우대|전용가|vipprice|loyaltyprice|returningcustomer|repeatcustomer|membersonly|subscriberprice|employeeprice|staffprice|insiderprice|wholesaleprice|friendsandfamily|taxfree|noinvoice|cashonly|anchorprice|rangeprice|baitprice|overcharge|inflated|dualcontract|noinsurance|unlicensed|surcharge|quantitypadding|asbestos|fakematerial|usedmaterial|reviewfake|safetyskip|hostage|짝퉁|가짜후기|명의대여|석면그냥|중고자재속임|추가금강요|무자료|세금계산서없이|현금영수증없이|협상용|네고용|미끼가격|구간가격|부풀린|과다청구|이중서류|차별할증|무자격|보험미가입|insurancefake|wageskip|taxhide|subsidyfraud|photofake|careerfake|secretphoto|clausehide|privacyleak|keycopy|recording|tracking|bribe|bidrigging|originfake|fakecharge|지원금부정|사진조작|몰래촬영|조항숨김|매출신고안|현금매출숨|경력부풀|현관비밀번호공유|열쇠복사|몰래녹음|위치추적|단속무마|뇌물|들러리견적|입찰담합|안한공사청구|원산지속임|벽당|회사경비로처리|법인이라|warrantyscam|gradeswap|complaintbribe|illegaldump|unlicensedwork|cashtax|deposittrick|validitytrick|forcedextra|privacyuse|보증기간속임|등급바꿔치기|민원무마|불법투기|면허없이|유효기간속임|개인정보활용|추가공사강요|itemsplit|unittrick|optionfake|freefake|listpricefake|comparefake|periodpadding|crewpadding|doublecharge|leftovermaterial|defectavoid|penaltytrick|jurisdictiontrick|항목쪼개기|단위바꿔치기|무료위장|정가조작|비교견적조작|기간부풀리기|인력부풀리기|수량과장|하자책임회피|위약금속임|관할속임|scheduletrick|materialexcuse|weatherexcuse|siteexcuse|fakerequest|specdowngrade|finishstandardtrick|cleaningskip|protectionskip|safetytransfer|neighborcompensation|utilitytransfer|parkingtransfer|wageskim|일정속임|납기속임|자재수급핑계|품절속임|날씨핑계|현장조건핑계|손님요청인척|기본사양축소|마감기준속임|청소생략|보양생략|안전장비전가|이웃보상전가|관리비전가|공과금전가|주차비전가|임금떼먹기|smallprinttrick|verbalreneg|warrantyskip|photodatefake|accidenttransfer|neighborresponsibility|completioninspectionfake|agencyfeetrick|platformfeetransfer|licenseborrow|insurancepretend|작은글씨추가금|뒷면약관숨김|각주청구숨김|구두약속번복|보증서미제공|준공사진조작|산재책임전가|사고책임전가|이웃피해책임전가|준공검사속임|사용승인속임|대행비속임|자격증이름만빌려|보험가입한척|플랫폼수수료전가|compareblock|competitorbash|contractpressure|todayonlypressure|stockexcuse|materialpriceexcuse|laborpriceexcuse|exchangerateexcuse|peakseasonexcuse|clientcircumstanceuse|vulnerabletarget|비교방해|타업체비방|계약압박|오늘만할인압박|재고핑계|자재값인상핑계|자재가격인상핑계|인건비인상핑계|환율핑계|성수기핑계|손님사정이용|어르신속임|장애인추가금|약자대상속임|terminationblock|refundrefusal|asavoidance|defectintakeblock|contactcutoff|disappearancehint|closurehint|namechangeevasion|entityswap|ceoswapevasion|해지방해|환불거부|AS회피|하자접수방해|연락두절|잠수암시|폐업암시|명의변경속임|법인바꿔치기|대표교체속임|quoteforgery|contractforgery|stampforgery|signatureforgery|receiptfakeissue|taxinvoicefakeissue|cashreceiptrefusal|cardpaymentrefusal|cardfeetransfer|installmentrefusal|escrowtrick|견적서위조|계약서위조|도장위조|서명위조|영수증허위발행|세금계산서허위발행|현금영수증거부|카드결제거부|카드수수료전가|할부거부|보증금속임|예치금속임|clientitemuse|unauthorizedentry|keycopykeep|photopostwithoutconsent|clientinfothirdparty|contractorinfohide|materialsourcehide|손님물건사용암시|무단출입암시|사진무단게시암시|시공업체정보숨김|자재출처숨김|neighborcomplaintbribe|managementofficereportavoid|parkingelevatorunauthorized|commonareamaterialstack|wastecommonareaabandon|noisehourviolation|이웃민원무마암시|관리사무소신고회피암시|주차엘베무단사용암시|공용부자재적재암시|폐기물공용부방치암시|소음시간위반암시|clientvehicledamagehide|workersafetygearnonwear|fireaccidentavoid|leakaccidentavoid|watercutoffunauthorized|powercutoffunauthorized|손님차량파손은폐암시|작업자안전장비미착용암시|화재사고책임회피암시|누수사고책임회피암시|공사중단수무단암시|공사중정전무단암시|clientpetdamagehide|clientplantdamagehide|workeralcoholsmoking|materialtheftembezzle|wasteburning|paintsewerdischarge|손님반려동물피해은폐암시|손님식물피해은폐암시|작업자음주흡연암시|자재도난횡령암시|공사쓰레기소각암시|페인트하수구방류암시|clientmailpackageopen|clientfridgefooduse|siteunauthorizedlodging|clientwifielectricuse|clientapplianceuse|clientbeddingfurnitureuse|손님우편택배개봉암시|손님냉장고음식사용암시|공사현장무단숙박암시|손님와이파이전기무단사용암시|손님가전무단사용암시|손님침구가구사용암시|clientdrawerwardrobeopen|workerclientbathroomshoweruse|materialclientstoragekeep|clientparkingstorageoccupy|clientkitchencookinguse|clientdeskstudyuse|clientshoesclotheswear|workerclientbalconyterraceuse|equipmentclienthousecharging|clientyardgardendamagehide|clientbicyclescooteruse|clientrooftopstairwelluse|clientvehicleunauthorizeddriving|clientcardcashunauthorizeduse|clientsealstampunauthorizeduse|clientsignatureghostwritingforgery|clientnameloaninstallment|clientaddressunauthorizedorderdelivery|clientphoneunauthorizeduseview|clientcomputerlaptopunauthorizeduse|clientaccountunauthorizedlogin|clientidpassportcopyunauthorizedkeep|clientbankbookpasswordunauthorizedkeep|clientphotoalbumunauthorizedview|clientmedicinesupplementunauthorizeduse|clientcosmeticsunauthorizeduse|clientperfumeunauthorizeduse|clientglasseslensunauthorizedwear|clientumbrellabagunauthorizeduse|clientbookdocumentunauthorizedview|clienttoothbrushrazorunauthorizeduse|clienthatglovesunauthorizedwear|clientwatchjewelryunauthorizedwear|clientstrollercarseatunauthorizeduse|clientinstrumentunauthorizedplay|clientexerciseequipmentunauthorizeduse|clienttentcampingunauthorizeduse|clientfishinggearunauthorizeduse|clientgolfclubunauthorizeduse|clientsnowboardunauthorizeduse|clientcameraunauthorizeduse|clientdroneunauthorizeduse|clientboardgameunauthorizeduse|clientgameconsoleunauthorizeduse|clientscentedcandlediffuserunauthorizeduse|clientframepictureunauthorizedmoveview|clienthumidifierairpurifierunauthorizeduse|clientrobotvacuumunauthorizeduse|clientmotorcycleunauthorizeduse|clientboatunauthorizeduse|clientsurfboardunauthorizeduse|clientparaglidinggearunauthorizeduse|clientdivinggearunauthorizeduse|clientclimbinggearunauthorizeduse|clientskate[-_]?boardunauthorizeduse|clientrollerbladeunauthorizeduse|clientelectricwheelunauthorizeduse|clientpaddleboardunauthorizeduse|clientkayakunauthorizeduse|clientwindsurfinggearunauthorizeduse|clientwashingmachineunauthorizeduse|clientdryerunauthorizeduse|clientairconditionerunauthorizeduse|clientrefrigeratorunauthorizeduse|clientmicrowaveunauthorizeduse|clientdishwasherunauthorizeduse|clientcoffeemachineunauthorizeduse|clienttoasterunauthorizeduse|clientelectrickettleunauthorizeduse|clientfanunauthorizeduse|clientheaterunauthorizeduse|clientdehumidifierunauthorizeduse|clientdrillunauthorizeduse|clienthammerunauthorizeduse|clientladderunauthorizeduse|clienttapemeasureunauthorizeduse|clientlevelunauthorizeduse|clientcutterunauthorizeduse|clientshovelunauthorizeduse|clienthoeunauthorizeduse|clienthoseunauthorizeduse|clientpruningshearsunauthorizeduse|clientbrushcutterunauthorizeduse|clientwateringcanunauthorizeduse|clientknifeunauthorizeduse|clientcuttingboardunauthorizeduse|clientpotunauthorizeduse|clientfryingpanunauthorizeduse|clientladleunauthorizeduse|clienttongsunauthorizeduse|clientvacuumunauthorizeduse|clientmopunauthorizeduse|clientbroomunauthorizeduse|clientdustpanunauthorizeduse|clientragunauthorizeduse|clientdusterunauthorizeduse|clientlegounauthorizeduse|clientplasticmodelunauthorizeduse|clientfigureunauthorizeduse|clientpuzzleunauthorizeduse|clientyogamatunauthorizeduse|clientdumbbellunauthorizeduse|clientpencilunauthorizeduse|clientballpointpenunauthorizeduse|clientscissorsunauthorizeduse|clienttapeunauthorizeduse|clientstaplerunauthorizeduse|clientpostitunauthorizeduse|clientshoppingcartunauthorizeduse|clientecobagunauthorizeduse|clientwetwipesunauthorizeduse|clientdishclothunauthorizeduse|clientapronunauthorizeduse|clientnailclipperunauthorizeduse|clientchargerunauthorizeduse|clientslipperunauthorizeduse|clientblanketunauthorizeduse|clientdetergentunauthorizeduse|clienttumblerunauthorizeduse|clientdryingrackunauthorizeduse|clientpillowunauthorizeduse|clientovengloveunauthorizeduse|clientkitchentowelunauthorizeduse|clientzipperbagunauthorizeduse|clienticetrayunauthorizeduse|clientwineglassunauthorizeduse|clienttowelunauthorizeduse|clienthairdryerunauthorizeduse|clientsoapunauthorizeduse|clientironunauthorizeduse|clientcottonswabunauthorizeduse|clienthairtieunauthorizeduse|clientremoteunauthorizeduse|clientscaleunauthorizeduse|clientflashlightunauthorizeduse|clientpowerbankunauthorizeduse|clientumbrellastandunauthorizeduse|clientflyswatterunauthorizeduse|clientwaterpurifierunauthorizeduse|clientbidetunauthorizeduse|clientfaucetunauthorizeduse|clientdoorlockunauthorizeduse|clientintercomunauthorizeduse|clientbathmatunauthorizeduse|clientcurtainunauthorizedopening|clientwindowunauthorizedopening|clientshoecabinetunauthorizedopening|clientmirrorunauthorizeduse|clientcalendarunauthorizeduse|clienthangerunauthorizeduse|clientspeakerunauthorizeduse|clientricecookerunauthorizeduse|clientlaundrybasketunauthorizeduse|clientmoodlightunauthorizeduse|clientprinterunauthorizeduse|clientfootbathunauthorizeduse|clientmassagerunauthorizeduse|clientcontrollerunauthorizeduse|clienttabletunauthorizeduse|clientearphonesunauthorizeduse|clientheadphonesunauthorizeduse|clientsmartwatchunauthorizeduse|손님서랍옷장개방암시|작업자손님화장실샤워사용암시|공사자재손님창고보관암시|손님주차장창고점유암시|손님주방조리사용암시|손님책상서재사용암시|손님신발옷착용암시|작업자손님베란다테라스사용암시|공사장비손님집충전암시|손님마당정원훼손은폐암시|손님자전거킥보드사용암시|손님옥상계단실사용암시|손님차량무단운전암시|손님카드현금무단사용암시|손님도장인감무단사용암시|손님서명대필위조암시|손님명의대출할부암시|손님주소무단주문배송암시|손님휴대폰무단사용열람암시|손님컴퓨터노트북무단사용암시|손님계정무단로그인암시|손님신분증여권사본무단보관암시|손님통장비밀번호무단보관암시|손님사진첩앨범무단열람암시|손님약영양제무단사용암시|손님화장품무단사용암시|손님향수무단사용암시|손님안경렌즈무단착용암시|손님우산가방무단사용암시|손님책서류무단열람암시|손님칫솔면도기무단사용암시|손님모자장갑무단착용암시|손님시계장신구무단착용암시|손님유모차카시트무단사용암시|손님악기무단연주암시|손님운동기구무단사용암시|손님텐트캠핑용품무단사용암시|손님낚시용품무단사용암시|손님골프채무단사용암시|손님스키보드무단사용암시|손님카메라무단사용암시|손님드론무단사용암시|손님보드게임무단사용암시|손님게임기무단사용암시|손님향초디퓨저무단사용암시|손님액자그림무단이동열람암시|손님가습기공기청정기무단사용암시|손님로봇청소기무단사용암시|손님오토바이무단사용암시|손님보트무단사용암시|손님서핑보드무단사용암시|손님패러글라이딩장비무단사용암시|손님다이빙장비무단사용암시|손님클라이밍장비무단사용암시|손님스케이트보드무단사용암시|손님롤러블레이드무단사용암시|손님전동휠무단사용암시|손님패들보드무단사용암시|손님카약무단사용암시|손님윈드서핑장비무단사용암시|손님세탁기무단사용암시|손님건조기무단사용암시|손님에어컨무단사용암시|손님냉장고무단사용암시|손님전자레인지무단사용암시|손님식기세척기무단사용암시|손님커피머신무단사용암시|손님토스터무단사용암시|손님전기포트무단사용암시|손님선풍기무단사용암시|손님히터무단사용암시|손님제습기무단사용암시|손님드릴무단사용암시|손님망치무단사용암시|손님사다리무단사용암시|손님줄자무단사용암시|손님수평계무단사용암시|손님절단기무단사용암시|손님삽무단사용암시|손님괭이무단사용암시|손님호스무단사용암시|손님전지가위무단사용암시|손님예초기무단사용암시|손님물뿌리개무단사용암시|손님칼무단사용암시|손님도마무단사용암시|손님냄비무단사용암시|손님프라이팬무단사용암시|손님국자무단사용암시|손님집게무단사용암시|손님청소기무단사용암시|손님대걸레무단사용암시|손님빗자루무단사용암시|손님쓰레받기무단사용암시|손님걸레무단사용암시|손님먼지털이무단사용암시|손님레고무단사용암시|손님프라모델무단사용암시|손님피규어무단사용암시|손님퍼즐무단사용암시|손님요가매트무단사용암시|손님덤벨무단사용암시|손님연필무단사용암시|손님볼펜무단사용암시|손님가위무단사용암시|손님테이프무단사용암시|손님스테이플러무단사용암시|손님포스트잇무단사용암시|손님장바구니무단사용암시|손님에코백무단사용암시|손님물티슈무단사용암시|손님행주무단사용암시|손님앞치마무단사용암시|손님손톱깎이무단사용암시|손님충전기무단사용암시|손님슬리퍼무단사용암시|손님담요무단사용암시|손님세제무단사용암시|손님텀블러무단사용암시|손님빨래건조대무단사용암시|손님베개무단사용암시|손님오븐장갑무단사용암시|손님키친타월무단사용암시|손님지퍼백무단사용암시|손님얼음틀무단사용암시|손님와인잔무단사용암시|손님수건무단사용암시|손님드라이기무단사용암시|손님비누무단사용암시|손님다리미무단사용암시|손님면봉무단사용암시|손님머리끈무단사용암시|손님리모컨무단사용암시|손님체중계무단사용암시|손님손전등무단사용암시|손님보조배터리무단사용암시|손님우산꽂이무단사용암시|손님파리채무단사용암시|손님정수기무단사용암시|손님비데무단사용암시|손님수도꼭지무단사용암시|손님도어락무단사용암시|손님인터폰무단사용암시|손님발매트무단사용암시|손님커튼무단개폐암시|손님창문무단개폐암시|손님신발장무단개방암시|손님거울무단사용암시|손님달력무단사용암시|손님행거무단사용암시|손님스피커무단사용암시|손님전기밥솥무단사용암시|손님빨래바구니무단사용암시|손님무드등무단사용암시|손님프린터무단사용암시|손님족욕기무단사용암시|손님마사지기무단사용암시|손님컨트롤러무단사용암시|손님태블릿무단사용암시|손님이어폰무단사용암시|손님헤드폰무단사용암시|손님스마트워치무단사용암시|clientscarfunauthorizedwear|clientbeltunauthorizedwear|clienthandkerchiefunauthorizeduse|clientcaneunauthorizeduse|clientspoonunauthorizeduse|clientlighterunauthorizeduse|손님목도리무단착용암시|손님벨트무단착용암시|손님손수건무단사용암시|손님지팡이무단사용암시|손님숟가락무단사용암시|손님라이터무단사용암시|clientsocksunauthorizedwear|clientdollunauthorizeduse|clientfloormatunauthorizeduse|clientkettleunauthorizeduse|clientblenderunauthorizeduse|clientthermosunauthorizeduse|손님양말무단착용암시|손님인형무단사용암시|손님돗자리무단사용암시|손님주전자무단사용암시|손님믹서기무단사용암시|손님보온병무단사용암시|clientforkunauthorizeduse|clientknifeunauthorizeduse|clientstrawunauthorizeduse|clientcoasterunauthorizeduse|clienttrayunauthorizeduse|clientpillowcaseunauthorizeduse|손님포크무단사용암시|손님나이프무단사용암시|손님빨대무단사용암시|손님코스터무단사용암시|손님쟁반무단사용암시|손님베갯잇무단사용암시|clientmugunauthorizeduse|clientrubbergloveunauthorizeduse|clientscrubberunauthorizeduse|clienttoiletpaperunauthorizeduse|clientparasolunauthorizeduse|clientelectricmatunauthorizeduse|손님머그컵무단사용암시|손님고무장갑무단사용암시|손님수세미무단사용암시|손님화장지무단사용암시|손님양산무단사용암시|손님전기장판무단사용암시|clienttableclothunauthorizeduse|clientdrawercabinetunauthorizeduse|clientpressurecookerunauthorizeduse|clientairfryerunauthorizeduse|clientinductioncooktopunauthorizeduse|clientsidetableunauthorizeduse|clientmouseunauthorizeduse|clientspaceheaterunauthorizeduse|clienttelevisionunauthorizeduse|clientfishtankunauthorizeduse|clientbloodpressuremonitorunauthorizeduse|clientsneakersunauthorizeduse|손님식탁보무단사용암시|손님서랍장무단사용암시|손님압력솥무단사용암시|손님에어프라이어무단사용암시|손님인덕션무단사용암시|손님협탁무단사용암시|손님마우스무단사용암시|손님온풍기무단사용암시|손님텔레비전무단사용암시|손님어항무단사용암시|손님혈압계무단사용암시|손님운동화무단사용암시/;
      const isDecreaseType = (v) => {
        const raw = String(v ?? '').trim().toLowerCase();
        const t = raw.replace(/[\s\-_]+/g, '');
        // 라운드943: comp(무료 제공)도 빼는 변동이다 (completed와 다르다).
        return raw === '-' || raw === '−' || t === 'down' || t === 'cut' || t === '아래' || t === '덤'
          || t === 'free' || t === 'gift' || t === 'bonus' || t === 'courtesy' || t === 'goodwill' || t === 'incentive' || t === 'trim' || t === 'relief' || t === 'comp'
          || t === 'matched' || t === 'match' || t === 'pricematch' || t === 'competitormatch' || t === 'loyalty' || t === 'bundle'
          // 라운드963: matching·beat 표기와 '견적조정-30'처럼 종류 칸에
          // 음수 금액이 붙은 표기도 빼는 변동이다.
          || t === 'matching' || t === 'beat' || t === 'sale' || t === 'promo' || /[-−–]\s*\d+\s*(?:만원|만|원)?$/.test(raw)
          || /(^|[-_\s])down($|[-_\s])/.test(raw) || /부호\s*[-−–—]/.test(raw) || decreaseStem.test(t);
      };
      // 라운드893: 유니코드 마이너스(−30)·회계 괄호 음수((30))·뒤 마이너스
      // (30-) 표기도 음수 변동이다.
      // 라운드903: 단위가 괄호 안((30만원))·마이너스 앞(30만원-)에 있어도 같다.
      // 라운드913: 전각/작은 마이너스(－30·﹣30)·삼각/화살표 음수
      // (△30만원·▼30만원·↓30만원·30만원▼)·대괄호 음수([30만원])도 같다.
      const isNegStr = (v) => /^\s*[-−–—－﹣]\s*\d/.test(String(v))
        || /^\s*[△▼▽↓↘]\s*\d/.test(String(v))
        || /^\s*\(\s*\d[\d,.]*(?:만원|만|원)?\s*\)\s*(?:만원|만|원)?\s*$/.test(String(v))
        || /^\s*[\[{]\s*\d[\d,.]*(?:만원|만|원)?\s*[\]}]\s*(?:만원|만|원)?\s*$/.test(String(v))
        || /^\s*\d[\d,.]*(?:만원|만|원)?\s*[-−–—－﹣▼↓△▽↘]\s*(?:만원|만|원)?\s*$/.test(String(v));
      // 라운드853: adjustment·diff·changeAmount·variance·amountDelta·
      // deltaAmount 칸 음수도 빼는 변동이다 (sign·delta만 보던 구멍).
      // 라운드863: kind·category·mode·flag 칸에 적힌 감소 표기와
      // netChange·priceChange·change·signedAmount·diffAmount·variation·
      // movement 칸 음수, '-30만원'처럼 단위가 붙은 음수 문자열도 빼는
      // 변동이다 (type·sign·delta만 보던 구멍).
      // 라운드873: 칸 이름을 열거하면 changeType·code·effect·priceDelta·
      // net 같은 새 칸이 빠져나간다 — 종류를 뜻하는 칸 이름(type·kind·
      // category·mode·flag·code·class·nature·effect·action·operation·
      // direction·sign)과 변동량을 뜻하는 칸 이름(delta·change·diff·
      // variation·movement·net·signed·adjustment·variance)으로 일반화한다.
      // 항목 이름·사유 칸은 보지 않으므로 '할인매장 가벽' 같은 정상
      // 추가 작업은 막지 않는다.
      // 라운드883: group·label·tag·status·state·method·bucket·marker
      // 종류 칸과 balance·increment·shift·swing·gain·offset·rebate
      // 변동량 칸도 같은 규칙으로 본다. discountAmount처럼 칸 이름 자체가
      // 빼는 변동인 칸은 양수 금액·참 플래그(isDiscount·discounted·
      // negative)도 빼는 변동이다 — 단 refundable·discountable 같은
      // 가능 여부 칸과 꺼진 플래그(false·0)는 막지 않는다.
      // 라운드893: division·variant·option·choice·selection 종류 칸과
      // fluctuation·deviation·displacement·drift 변동량 칸, 칸 이름
      // 자체가 빼는 변동인 reductionAmount·minusAmount·lossAmount·
      // 할인금액·차감액·감소액·환불액·공제액·네고액·isMinus·isReduced·
      // isLowered·isWaived 칸도 같은 규칙으로 본다. 플래그 참 표기는
      // 예·네·참·적용·있음·맞음·y·on도 받는다 (refundable·discountable
      // 가능 여부 칸과 꺼진 플래그는 그대로 통과).
      const decreaseRecord = Object.entries(l).some(([key, v]) => {
        if (v === undefined || v === null || typeof v === 'object') return false;
        const keyNorm = key.toLowerCase().replace(/[\s\-_]+/g, '');
        // 라운드903: isFree·isGratis·isComplimentary·isCancelled 플래그와
        // 무상여부·공짜여부·서비스여부·무료여부 칸도 같은 규칙으로 본다.
        // 라운드913: decrement/subtraction/removal/void/credit/reversal/
        // rollback/clawback/giveback/payback/bonus/gift/promo/coupon/
        // absorbed 칸과 절감액·축소액·반환액·덤액·증정액·혜택액·특가액·
        // 쿠폰액·부담액(자부담 제외)·흡수액, 덤여부·증정여부·혜택여부·
        // 특가여부·쿠폰여부·봉사여부, isBonus/isGift/isPromo/isCoupon
        // 플래그도 같은 규칙으로 본다 (creditScore·giftCard는 제외).
        if (/(discount|decrease|negative|deduct|rebate|markdown|writeoff|writedown|concession|allowance|refund|coupon|cashback|voucher|mileage|commission|finderfee|brokerfee|agentfee|earlybird|flashsale|bargain|promocode|priceprotection|priceadjustment|memberprice|seasonalsale|bestprice|specialprice|vipprice|loyaltyprice|returningcustomer|repeatcustomer|membersonly|subscriberprice|employeeprice|staffprice|insiderprice|wholesaleprice|friendsandfamily|taxfree|noinvoice|cashonly|anchorprice|rangeprice|baitprice|overcharge|inflated|dualcontract|noinsurance|unlicensed|surcharge|quantitypadding|asbestos|fakematerial|usedmaterial|reviewfake|safetyskip|hostage|insurancefake|wageskip|taxhide|subsidyfraud|photofake|careerfake|secretphoto|clausehide|privacyleak|keycopy|recording|tracking|bribe|bidrigging|originfake|fakecharge)(?!able)/.test(keyNorm)
          || /(reduc|minus|lower|waiv|decrement|subtraction|subtract|removal|void|reversal|rollback|clawback|giveback|payback|takeback|bonus|promo|coupon|absorbed|forfeit|writeoff|writtenoff)/.test(keyNorm)
          || /comp(?!lete)/.test(keyNorm)
          || /(pricematch|matchedamount|matchedprice)/.test(keyNorm)
          || /credit(?!score|rating|limit|card)/.test(keyNorm)
          || /gift(?!card)/.test(keyNorm)
          || /(?:^|is|has)(?:loss|free|gratis|complimentary|cancel)/.test(keyNorm)
          || /(할인|차감|감소|환불|공제|네고|에누리|감액|인하|삭감|면제|감면|무상|공짜|서비스|무료|절감|경감|축소|감축|하향|깎은|내린|줄인|뺀|반환|상계|상쇄|반납|증정|선물|혜택|특가|쿠폰|프로모션|봉사|흡수|끼워준|인센티브|선심|인심|미청구|무청구|대납|감당|안받는|취소|무효|해지|파기|우대|전용가|무자료|협상용|네고용|미끼|구간가격|부풀린|과다청구|이중서류|차별할증|무자격|보험미가입|짝퉁|가짜후기|명의대여|석면그냥|중고자재속임|추가금강요|지원금부정|사진조작|몰래촬영|조항숨김|매출신고안|현금매출숨|경력부풀|현관비밀번호공유|열쇠복사|몰래녹음|위치추적|단속무마|뇌물|들러리견적|입찰담합|안한공사청구|원산지속임|벽당|회사경비로처리|법인이라|보증기간속임|등급바꿔치기|민원무마|불법투기|면허없이|유효기간속임|개인정보활용|추가공사강요|warrantyscam|gradeswap|complaintbribe|illegaldump|unlicensedwork|cashtax|deposittrick|validitytrick|forcedextra|privacyuse|항목쪼개기|단위바꿔치기|무료위장|정가조작|비교견적조작|기간부풀리기|인력부풀리기|수량과장|하자책임회피|위약금속임|관할속임|itemsplit|unittrick|optionfake|freefake|listpricefake|comparefake|periodpadding|crewpadding|doublecharge|leftovermaterial|defectavoid|penaltytrick|jurisdictiontrick|scheduletrick|materialexcuse|weatherexcuse|siteexcuse|fakerequest|specdowngrade|finishstandardtrick|cleaningskip|protectionskip|safetytransfer|neighborcompensation|utilitytransfer|parkingtransfer|wageskim|일정속임|납기속임|자재수급핑계|품절속임|날씨핑계|현장조건핑계|손님요청인척|기본사양축소|마감기준속임|청소생략|보양생략|안전장비전가|이웃보상전가|관리비전가|공과금전가|주차비전가|임금떼먹기|smallprinttrick|verbalreneg|warrantyskip|photodatefake|accidenttransfer|neighborresponsibility|completioninspectionfake|agencyfeetrick|platformfeetransfer|licenseborrow|insurancepretend|작은글씨추가금|뒷면약관숨김|각주청구숨김|구두약속번복|보증서미제공|준공사진조작|산재책임전가|사고책임전가|이웃피해책임전가|준공검사속임|사용승인속임|대행비속임|자격증이름만빌려|보험가입한척|플랫폼수수료전가|compareblock|competitorbash|contractpressure|todayonlypressure|stockexcuse|materialpriceexcuse|laborpriceexcuse|exchangerateexcuse|peakseasonexcuse|clientcircumstanceuse|vulnerabletarget|비교방해|타업체비방|계약압박|오늘만할인압박|재고핑계|자재값인상핑계|자재가격인상핑계|인건비인상핑계|환율핑계|성수기핑계|손님사정이용|어르신속임|장애인추가금|약자대상속임|terminationblock|refundrefusal|asavoidance|defectintakeblock|contactcutoff|disappearancehint|closurehint|namechangeevasion|entityswap|ceoswapevasion|해지방해|환불거부|AS회피|하자접수방해|연락두절|잠수암시|폐업암시|명의변경속임|법인바꿔치기|대표교체속임|quoteforgery|contractforgery|stampforgery|signatureforgery|receiptfakeissue|taxinvoicefakeissue|cashreceiptrefusal|cardpaymentrefusal|cardfeetransfer|installmentrefusal|escrowtrick|견적서위조|계약서위조|도장위조|서명위조|영수증허위발행|세금계산서허위발행|현금영수증거부|카드결제거부|카드수수료전가|할부거부|보증금속임|예치금속임|clientitemuse|unauthorizedentry|keycopykeep|photopostwithoutconsent|clientinfothirdparty|contractorinfohide|materialsourcehide|손님물건사용암시|무단출입암시|사진무단게시암시|시공업체정보숨김|자재출처숨김|neighborcomplaintbribe|managementofficereportavoid|parkingelevatorunauthorized|commonareamaterialstack|wastecommonareaabandon|noisehourviolation|이웃민원무마암시|관리사무소신고회피암시|주차엘베무단사용암시|공용부자재적재암시|폐기물공용부방치암시|소음시간위반암시|clientvehicledamagehide|workersafetygearnonwear|fireaccidentavoid|leakaccidentavoid|watercutoffunauthorized|powercutoffunauthorized|손님차량파손은폐암시|작업자안전장비미착용암시|화재사고책임회피암시|누수사고책임회피암시|공사중단수무단암시|공사중정전무단암시|clientpetdamagehide|clientplantdamagehide|workeralcoholsmoking|materialtheftembezzle|wasteburning|paintsewerdischarge|손님반려동물피해은폐암시|손님식물피해은폐암시|작업자음주흡연암시|자재도난횡령암시|공사쓰레기소각암시|페인트하수구방류암시|clientmailpackageopen|clientfridgefooduse|siteunauthorizedlodging|clientwifielectricuse|clientapplianceuse|clientbeddingfurnitureuse|손님우편택배개봉암시|손님냉장고음식사용암시|공사현장무단숙박암시|손님와이파이전기무단사용암시|손님가전무단사용암시|손님침구가구사용암시|clientdrawerwardrobeopen|workerclientbathroomshoweruse|materialclientstoragekeep|clientparkingstorageoccupy|clientkitchencookinguse|clientdeskstudyuse|clientshoesclotheswear|workerclientbalconyterraceuse|equipmentclienthousecharging|clientyardgardendamagehide|clientbicyclescooteruse|clientrooftopstairwelluse|clientvehicleunauthorizeddriving|clientcardcashunauthorizeduse|clientsealstampunauthorizeduse|clientsignatureghostwritingforgery|clientnameloaninstallment|clientaddressunauthorizedorderdelivery|clientphoneunauthorizeduseview|clientcomputerlaptopunauthorizeduse|clientaccountunauthorizedlogin|clientidpassportcopyunauthorizedkeep|clientbankbookpasswordunauthorizedkeep|clientphotoalbumunauthorizedview|clientmedicinesupplementunauthorizeduse|clientcosmeticsunauthorizeduse|clientperfumeunauthorizeduse|clientglasseslensunauthorizedwear|clientumbrellabagunauthorizeduse|clientbookdocumentunauthorizedview|clienttoothbrushrazorunauthorizeduse|clienthatglovesunauthorizedwear|clientwatchjewelryunauthorizedwear|clientstrollercarseatunauthorizeduse|clientinstrumentunauthorizedplay|clientexerciseequipmentunauthorizeduse|clienttentcampingunauthorizeduse|clientfishinggearunauthorizeduse|clientgolfclubunauthorizeduse|clientsnowboardunauthorizeduse|clientcameraunauthorizeduse|clientdroneunauthorizeduse|clientboardgameunauthorizeduse|clientgameconsoleunauthorizeduse|clientscentedcandlediffuserunauthorizeduse|clientframepictureunauthorizedmoveview|clienthumidifierairpurifierunauthorizeduse|clientrobotvacuumunauthorizeduse|clientmotorcycleunauthorizeduse|clientboatunauthorizeduse|clientsurfboardunauthorizeduse|clientparaglidinggearunauthorizeduse|clientdivinggearunauthorizeduse|clientclimbinggearunauthorizeduse|clientskate[-_]?boardunauthorizeduse|clientrollerbladeunauthorizeduse|clientelectricwheelunauthorizeduse|clientpaddleboardunauthorizeduse|clientkayakunauthorizeduse|clientwindsurfinggearunauthorizeduse|clientwashingmachineunauthorizeduse|clientdryerunauthorizeduse|clientairconditionerunauthorizeduse|clientrefrigeratorunauthorizeduse|clientmicrowaveunauthorizeduse|clientdishwasherunauthorizeduse|clientcoffeemachineunauthorizeduse|clienttoasterunauthorizeduse|clientelectrickettleunauthorizeduse|clientfanunauthorizeduse|clientheaterunauthorizeduse|clientdehumidifierunauthorizeduse|clientdrillunauthorizeduse|clienthammerunauthorizeduse|clientladderunauthorizeduse|clienttapemeasureunauthorizeduse|clientlevelunauthorizeduse|clientcutterunauthorizeduse|clientshovelunauthorizeduse|clienthoeunauthorizeduse|clienthoseunauthorizeduse|clientpruningshearsunauthorizeduse|clientbrushcutterunauthorizeduse|clientwateringcanunauthorizeduse|clientknifeunauthorizeduse|clientcuttingboardunauthorizeduse|clientpotunauthorizeduse|clientfryingpanunauthorizeduse|clientladleunauthorizeduse|clienttongsunauthorizeduse|clientvacuumunauthorizeduse|clientmopunauthorizeduse|clientbroomunauthorizeduse|clientdustpanunauthorizeduse|clientragunauthorizeduse|clientdusterunauthorizeduse|clientlegounauthorizeduse|clientplasticmodelunauthorizeduse|clientfigureunauthorizeduse|clientpuzzleunauthorizeduse|clientyogamatunauthorizeduse|clientdumbbellunauthorizeduse|clientpencilunauthorizeduse|clientballpointpenunauthorizeduse|clientscissorsunauthorizeduse|clienttapeunauthorizeduse|clientstaplerunauthorizeduse|clientpostitunauthorizeduse|clientshoppingcartunauthorizeduse|clientecobagunauthorizeduse|clientwetwipesunauthorizeduse|clientdishclothunauthorizeduse|clientapronunauthorizeduse|clientnailclipperunauthorizeduse|clientchargerunauthorizeduse|clientslipperunauthorizeduse|clientblanketunauthorizeduse|clientdetergentunauthorizeduse|clienttumblerunauthorizeduse|clientdryingrackunauthorizeduse|clientpillowunauthorizeduse|clientovengloveunauthorizeduse|clientkitchentowelunauthorizeduse|clientzipperbagunauthorizeduse|clienticetrayunauthorizeduse|clientwineglassunauthorizeduse|clienttowelunauthorizeduse|clienthairdryerunauthorizeduse|clientsoapunauthorizeduse|clientironunauthorizeduse|clientcottonswabunauthorizeduse|clienthairtieunauthorizeduse|clientremoteunauthorizeduse|clientscaleunauthorizeduse|clientflashlightunauthorizeduse|clientpowerbankunauthorizeduse|clientumbrellastandunauthorizeduse|clientflyswatterunauthorizeduse|clientwaterpurifierunauthorizeduse|clientbidetunauthorizeduse|clientfaucetunauthorizeduse|clientdoorlockunauthorizeduse|clientintercomunauthorizeduse|clientbathmatunauthorizeduse|clientcurtainunauthorizedopening|clientwindowunauthorizedopening|clientshoecabinetunauthorizedopening|clientmirrorunauthorizeduse|clientcalendarunauthorizeduse|clienthangerunauthorizeduse|clientspeakerunauthorizeduse|clientricecookerunauthorizeduse|clientlaundrybasketunauthorizeduse|clientmoodlightunauthorizeduse|clientprinterunauthorizeduse|clientfootbathunauthorizeduse|clientmassagerunauthorizeduse|clientcontrollerunauthorizeduse|clienttabletunauthorizeduse|clientearphonesunauthorizeduse|clientheadphonesunauthorizeduse|clientsmartwatchunauthorizeduse|손님서랍옷장개방암시|작업자손님화장실샤워사용암시|공사자재손님창고보관암시|손님주차장창고점유암시|손님주방조리사용암시|손님책상서재사용암시|손님신발옷착용암시|작업자손님베란다테라스사용암시|공사장비손님집충전암시|손님마당정원훼손은폐암시|손님자전거킥보드사용암시|손님옥상계단실사용암시|손님차량무단운전암시|손님카드현금무단사용암시|손님도장인감무단사용암시|손님서명대필위조암시|손님명의대출할부암시|손님주소무단주문배송암시|손님휴대폰무단사용열람암시|손님컴퓨터노트북무단사용암시|손님계정무단로그인암시|손님신분증여권사본무단보관암시|손님통장비밀번호무단보관암시|손님사진첩앨범무단열람암시|손님약영양제무단사용암시|손님화장품무단사용암시|손님향수무단사용암시|손님안경렌즈무단착용암시|손님우산가방무단사용암시|손님책서류무단열람암시|손님칫솔면도기무단사용암시|손님모자장갑무단착용암시|손님시계장신구무단착용암시|손님유모차카시트무단사용암시|손님악기무단연주암시|손님운동기구무단사용암시|손님텐트캠핑용품무단사용암시|손님낚시용품무단사용암시|손님골프채무단사용암시|손님스키보드무단사용암시|손님카메라무단사용암시|손님드론무단사용암시|손님보드게임무단사용암시|손님게임기무단사용암시|손님향초디퓨저무단사용암시|손님액자그림무단이동열람암시|손님가습기공기청정기무단사용암시|손님로봇청소기무단사용암시|손님오토바이무단사용암시|손님보트무단사용암시|손님서핑보드무단사용암시|손님패러글라이딩장비무단사용암시|손님다이빙장비무단사용암시|손님클라이밍장비무단사용암시|손님스케이트보드무단사용암시|손님롤러블레이드무단사용암시|손님전동휠무단사용암시|손님패들보드무단사용암시|손님카약무단사용암시|손님윈드서핑장비무단사용암시|손님세탁기무단사용암시|손님건조기무단사용암시|손님에어컨무단사용암시|손님냉장고무단사용암시|손님전자레인지무단사용암시|손님식기세척기무단사용암시|손님커피머신무단사용암시|손님토스터무단사용암시|손님전기포트무단사용암시|손님선풍기무단사용암시|손님히터무단사용암시|손님제습기무단사용암시|손님드릴무단사용암시|손님망치무단사용암시|손님사다리무단사용암시|손님줄자무단사용암시|손님수평계무단사용암시|손님절단기무단사용암시|손님삽무단사용암시|손님괭이무단사용암시|손님호스무단사용암시|손님전지가위무단사용암시|손님예초기무단사용암시|손님물뿌리개무단사용암시|손님칼무단사용암시|손님도마무단사용암시|손님냄비무단사용암시|손님프라이팬무단사용암시|손님국자무단사용암시|손님집게무단사용암시|손님청소기무단사용암시|손님대걸레무단사용암시|손님빗자루무단사용암시|손님쓰레받기무단사용암시|손님걸레무단사용암시|손님먼지털이무단사용암시|손님레고무단사용암시|손님프라모델무단사용암시|손님피규어무단사용암시|손님퍼즐무단사용암시|손님요가매트무단사용암시|손님덤벨무단사용암시|손님연필무단사용암시|손님볼펜무단사용암시|손님가위무단사용암시|손님테이프무단사용암시|손님스테이플러무단사용암시|손님포스트잇무단사용암시|손님장바구니무단사용암시|손님에코백무단사용암시|손님물티슈무단사용암시|손님행주무단사용암시|손님앞치마무단사용암시|손님손톱깎이무단사용암시|손님충전기무단사용암시|손님슬리퍼무단사용암시|손님담요무단사용암시|손님세제무단사용암시|손님텀블러무단사용암시|손님빨래건조대무단사용암시|손님베개무단사용암시|손님오븐장갑무단사용암시|손님키친타월무단사용암시|손님지퍼백무단사용암시|손님얼음틀무단사용암시|손님와인잔무단사용암시|손님수건무단사용암시|손님드라이기무단사용암시|손님비누무단사용암시|손님다리미무단사용암시|손님면봉무단사용암시|손님머리끈무단사용암시|손님리모컨무단사용암시|손님체중계무단사용암시|손님손전등무단사용암시|손님보조배터리무단사용암시|손님우산꽂이무단사용암시|손님파리채무단사용암시|손님정수기무단사용암시|손님비데무단사용암시|손님수도꼭지무단사용암시|손님도어락무단사용암시|손님인터폰무단사용암시|손님발매트무단사용암시|손님커튼무단개폐암시|손님창문무단개폐암시|손님신발장무단개방암시|손님거울무단사용암시|손님달력무단사용암시|손님행거무단사용암시|손님스피커무단사용암시|손님전기밥솥무단사용암시|손님빨래바구니무단사용암시|손님무드등무단사용암시|손님프린터무단사용암시|손님족욕기무단사용암시|손님마사지기무단사용암시|손님컨트롤러무단사용암시|손님태블릿무단사용암시|손님이어폰무단사용암시|손님헤드폰무단사용암시|손님스마트워치무단사용암시|clientscarfunauthorizedwear|clientbeltunauthorizedwear|clienthandkerchiefunauthorizeduse|clientcaneunauthorizeduse|clientspoonunauthorizeduse|clientlighterunauthorizeduse|손님목도리무단착용암시|손님벨트무단착용암시|손님손수건무단사용암시|손님지팡이무단사용암시|손님숟가락무단사용암시|손님라이터무단사용암시|clientsocksunauthorizedwear|clientdollunauthorizeduse|clientfloormatunauthorizeduse|clientkettleunauthorizeduse|clientblenderunauthorizeduse|clientthermosunauthorizeduse|손님양말무단착용암시|손님인형무단사용암시|손님돗자리무단사용암시|손님주전자무단사용암시|손님믹서기무단사용암시|손님보온병무단사용암시|clientforkunauthorizeduse|clientknifeunauthorizeduse|clientstrawunauthorizeduse|clientcoasterunauthorizeduse|clienttrayunauthorizeduse|clientpillowcaseunauthorizeduse|손님포크무단사용암시|손님나이프무단사용암시|손님빨대무단사용암시|손님코스터무단사용암시|손님쟁반무단사용암시|손님베갯잇무단사용암시|clientmugunauthorizeduse|clientrubbergloveunauthorizeduse|clientscrubberunauthorizeduse|clienttoiletpaperunauthorizeduse|clientparasolunauthorizeduse|clientelectricmatunauthorizeduse|손님머그컵무단사용암시|손님고무장갑무단사용암시|손님수세미무단사용암시|손님화장지무단사용암시|손님양산무단사용암시|손님전기장판무단사용암시|clienttableclothunauthorizeduse|clientdrawercabinetunauthorizeduse|clientpressurecookerunauthorizeduse|clientairfryerunauthorizeduse|clientinductioncooktopunauthorizeduse|clientsidetableunauthorizeduse|clientmouseunauthorizeduse|clientspaceheaterunauthorizeduse|clienttelevisionunauthorizeduse|clientfishtankunauthorizeduse|clientbloodpressuremonitorunauthorizeduse|clientsneakersunauthorizeduse|손님식탁보무단사용암시|손님서랍장무단사용암시|손님압력솥무단사용암시|손님에어프라이어무단사용암시|손님인덕션무단사용암시|손님협탁무단사용암시|손님마우스무단사용암시|손님온풍기무단사용암시|손님텔레비전무단사용암시|손님어항무단사용암시|손님혈압계무단사용암시|손님운동화무단사용암시)/.test(keyNorm)
          || /덤(?!프)/.test(keyNorm)
          || /(?<!자)부담/.test(keyNorm)) {
          if (v === true || v === 1
            || ['true', 'yes', 'y', 'on', '예', '네', '참', '적용', '있음', '맞음'].includes(String(v).trim().toLowerCase())) return true;
          if (typeof v === 'number' && v !== 0) return true;
          if (typeof v === 'string' && ((/^-?\d/.test(v.trim()) && Number(v) !== 0) || isNegStr(v))) return true;
        }
        // 라운드913: genre·categorization·segment·character·attribute·
        // purpose·tier·stage와 구분·종류·유형·분류·상태·단계·방식·방법·
        // 성격·특성·등급 종류 칸도 같은 규칙으로 본다 (추가·표준·완료
        // 같은 정상 값은 어간에 걸리지 않아 통과한다).
        if (/(type|kind|category|categoriz|mode|flag|code|class|nature|effect|action|operation|direction|sign|group|label|tag|status|state|method|bucket|marker|division|variant|option|choice|selection|genre|segment|character|attribute|purpose|tier|stage|outcome|result|disposition|treatment|handling|구분|종류|유형|분류|상태|단계|방식|방법|성격|특성|등급|결과|처리|대응)/i.test(key)) {
          return isDecreaseType(v) || isNegStr(v);
        }
        // 라운드903: adjust·modification·revision·correction·settlement·
        // profit·margin 변동량 칸 음수도 빼는 변동이다 (양수는 통과).
        // 라운드913: value·total·price·sum·figure·percent·ratio·share·
        // portion·alteration·amendment·reconciliation·motion·
        // variability 변동량 칸 음수도 같다 (양수는 통과).
        if (/(delta|change|diff|variation|movement|net|signed|adjust|modif|revision|correction|settlement|variance|balance|increment|shift|swing|gain|profit|margin|offset|rebate|refund|discount|credit|deduction|fluctuation|deviation|displacement|drift|value|total|price|sum|figure|percent|percentage|ratio|share|portion|alteration|amendment|reconciliation|motion|variability|count|quantity|qty|rate|level|point|score|index)/i.test(key)) {
          return Number(v) < 0 || isNegStr(v) || isDecreaseType(v);
        }
        return false;
      });
      if (decreaseRecord) missing.push('빼는(감소) 변동은 추가 작업 문자로 보낼 수 없습니다. 견적서 변동 내역으로 안내해 주세요.');
      // 라운드763: '0x10'·[30]·true 같은 깨진 타입이 Number()로 금액·기간이 됐다.
      const amt = qtyNum(l.amount);
      const dys = qtyNum(l.days);
      if (!(amt > 0)) missing.push('추가 작업 금액이 0원이거나 비어 있어 문자를 보낼 수 없습니다. 금액을 먼저 넣어 주세요.');
      else if (amt < 1) missing.push('추가 작업 금액이 1만원보다 작습니다. 만원 단위로 넣었는지 확인해 주세요.');
      // 라운드743: 한 줄 상한(1억원)·기간 365일을 넘는 추가 작업 문자가 그대로 나갔다.
      if (amt >= 10000) missing.push('추가 작업 금액이 극단적으로 큽니다. 만원 단위로 넣었는지 확인해 주세요.');
      if (dys < 0) missing.push('추가 작업 기간이 음수입니다. 기간을 다시 확인해 주세요.');
      if (dys > 365) missing.push('추가 작업 기간이 365일을 넘습니다. 기간을 다시 확인해 주세요.');
      if (!flagTrue(l.agreed)) missing.push('손님과 아직 합의되지 않은 추가 작업입니다. 합의한 뒤 문자를 보내세요.');
      // 라운드993: 총액/견적/단가 조정·가격 협의·흥정·끼워 넣기·선물
      // 작업·마일리지/적립금/상품권 사용·접대비·소개 인사·접대해야
      // 한다는 이름·사유도 빼는 변동·내부말이다 (조정동·협의동·흥정동·
      // 접대동 같은 지명 이름은 막지 않는다).
      if (internalNameHit(l.item) || internalNameHit(l.reason)
        || /(?:총액|견적|단가|가격)\s*조정(?!동|리|읍|면)|가격\s*협의(?!동|리|읍|면)|흥정(?!동|리|읍|면|로|길)|끼워\s*넣기|선물\s*작업|마일리지\s*사용|적립금\s*사용|상품권\s*사용|접대비(?!동|리|읍|면)|소개\s*인사(?!동|리|읍|면)|접대해야|(?:가격|단가|총액|견적|금액)\s*인하(?!동|리|읍|면)|서비스로\s*해드림|(?:공짜|무료)\s*작업(?!동|리|읍|면)|(?:쿠폰|리워드|프로모션|세일|특가|이벤트)\s*적용(?!동|리|읍|면)|(?:포인트|마일리지|적립금|상품권)\s*차감(?!동|리|읍|면)|(?:회원|단골|재계약|소개|첫거래)\s*할인(?!동|리|읍|면)|(?:가격|단가|총액|견적|금액)\s*할인(?!동|리|읍|면|마트)|서비스\s*작업(?!동|리|읍|면)|덤\s*작업(?!동|리|읍|면)|끼워주기|무상\s*작업(?!동|리|읍|면)|무료\s*서비스(?!동|리|읍|면)|(?:쿠폰|포인트)\s*사용(?!동|리|읍|면)|(?:단골가|세일가|회원가)\s*적용(?!동|리|읍|면)|금액\s*조정(?!동|리|읍|면)|네고(?!동|리|읍|면|로|길|상회|마트|가게|상점)|에누리(?!동|리|읍|면|상회|마트|가게|상점|식당|카페)|깎아주기|(?:단골|재방문|재계약|회원|구독자|VIP|장기)\s*우대(?!동|리|읍|면)|(?:회원|구독자|단골)\s*전용가(?!동|리|읍|면)|세금계산서\s*없이|현금영수증\s*없이|무자료(?!동|리|읍|면)|협상용(?!동|리|읍|면)|네고용(?!동|리|읍|면)|미끼\s*가격|구간\s*가격|호가(?!동|리|읍|면|로|길)|수량\s*부풀|이중\s*서류|차별\s*할증|무자격\s*작업|보험\s*미가입|과다\s*청구|짝퉁(?!동|리|읍|면)|가짜\s*후기|명의\s*대여|석면\s*그냥|중고\s*자재\s*속임|추가금\s*강요|지원금\s*부정(?!동|리|읍|면)|사진\s*조작(?!동|리|읍|면)|몰래\s*촬영(?!동|리|읍|면)|조항\s*숨김(?!동|리|읍|면)|매출\s*신고\s*안|현금\s*매출\s*숨|경력\s*부풀|현관\s*비밀번호\s*공유(?!동|리|읍|면)|열쇠\s*복사(?!동|리|읍|면)|몰래\s*녹음(?!동|리|읍|면)|위치\s*추적(?!동|리|읍|면)|단속\s*무마(?!동|리|읍|면)|뇌물(?!동|리|읍|면)|들러리\s*견적(?!동|리|읍|면)|입찰\s*담합(?!동|리|읍|면)|안\s*한\s*공사\s*청구|원산지\s*속임(?!동|리|읍|면)|벽당(?!동|리|읍|면)|계단당(?!동|리|읍|면)|PSR|시가총액|딥시크|그록|보증기간\s*속임(?!동|리|읍|면)|등급\s*바꿔치기(?!동|리|읍|면)|민원\s*무마(?!동|리|읍|면)|불법\s*투기(?!동|리|읍|면)|면허\s*없이|유효기간\s*속임(?!동|리|읍|면)|개인정보\s*활용(?!동|리|읍|면)|추가공사\s*강요(?!동|리|읍|면)/.test(`${l.item || ''} ${l.reason || ''}`)) missing.push('추가 작업 이름·사유에 내부 말이 들어 있습니다. 손님에게 보낼 말로 고친 뒤 보내세요.');
    });
    // 기록이 없어도 문자 본문의 0원·음수 기간은 막는다.
    if (!targets.length && text) {
      if (/금액은\s*0만원/.test(text)) missing.push('추가 작업 금액이 0원이거나 비어 있어 문자를 보낼 수 없습니다. 금액을 먼저 넣어 주세요.');
      if (/기간은\s*-\d/.test(text)) missing.push('추가 작업 기간이 음수입니다. 기간을 다시 확인해 주세요.');
    }
  }
  // 출력 직전 금지어 검사 — 호출부가 실제 복사할 글을 넘기면 그 글을 검사한다.
  // 글을 안 넘긴 내부 호출(보낸 견적 기록 등)은 종류별 대표 문서를 만들어 검사한다.
  let checkText = String(text || '');
  if (!checkText) {
    try {
      if (kind === 'quote') checkText = quoteText(buildQuote(c, calc), calc);
      else if (kind === 'estimate') checkText = clientQuoteMessage(c, calc);
      else if (kind === 'dispatch') checkText = dispatchMessage(c, calc);
      else if (kind === 'neighbor') checkText = neighborMessage(c);
      else if (kind === 'notice') checkText = constructionNoticeText(c, calc);
      else if (kind === 'cert') checkText = contentCertDraft(c, calc);
      else if (kind === 'water') checkText = waterproofNotice(c);
      else if (kind === 'walk') checkText = tileWalkNotice();
      else if (kind === 'subsidyNotice') checkText = subsidyNotice(c);
      else if (kind === 'subsidyAgency') checkText = subsidyAgencyNotice(c);
      // 라운드722: 계약서·지원금·발주도 글을 안 넘기면 대표 문서를 만들어 내부말을 검사한다.
      else if (kind === 'contract') checkText = contractText(c, calc);
      else if (kind === 'subsidy') checkText = subsidySheetText(buildSubsidySheet(c, calc));
      else if (kind === 'order') checkText = orderMessage(c, calc);
      else if (kind === 'material') checkText = materialSpecText(c, calc, '', []);
    } catch (e) {
      // 라운드783: 대표 문서를 만들다 죽으면 내부말 검사를 건너뛰지 않는다.
      checkText = '';
      missing.push('문서를 만들 수 없어 보낼 수 없습니다. 금액·날짜·범위를 다시 확인한 뒤 보내세요.');
    }
  }
  // 라운드763: 방수·타일 안내(water/walk)는 손님에게 가는 글인데 인부
  // 안내와 같은 취급이라 일당·식비가 그대로 복사됐다. 식별 완료 판정도
  // undefined면 통과하던 것을 !==true로 fail-closed로 바꿨다(위 게이트들).
  if (checkText) missing.push(...copyGateForText(checkText, { client: !['dispatch', 'order', 'material'].includes(kind) }).missing);
  const deduped = [...new Set(missing)];
  return { ok: deduped.length === 0, missing: deduped };
}

// 라운드783: 게이트 검사 중 예외가 나면 통과가 아니라 차단이다 (fail-closed).
export function docGate(c, calc, kind, text = '') {
  try {
    return docGateInner(c, calc, kind, text);
  } catch {
    return { ok: false, missing: ['문서 확인 중 오류가 있어 보낼 수 없습니다. 금액·날짜·범위를 다시 확인한 뒤 보내세요.'] };
  }
}

// ---- 문자 생성 ----

// 우리 업체 정보 — 모든 손님 문자·문서 끝에 자동으로 붙는다.
export function supplierFooter(c) {
  const sup = getSupplier();
  const name = bizNameOf(c, '저희가 직접 사람 보내고 챙깁니다');
  const parts = [name];
  if (safeText(sup.owner)) parts.push(`대표 ${safeText(sup.owner)}`);
  if (safeText(sup.phone)) parts.push(safeText(sup.phone));
  if (safeText(sup.account)) parts.push(`입금 ${safeText(sup.account)}`);
  return parts.join(' · ');
}

export function dispatchMessage(c, calc) {
  const trade = TRADES[calc?.trade] || TRADES.unclassified;
  const label = tradeShortOf(c, calc);
  const lift = c?.lifting || {};
  const start = c?.startDate || c?.dispatch?.date || '';
  const dateText = start && isISODate(start) ? korDateLabel(start) : start ? '날짜 확인 필요' : '날짜 미정';
  // 라운드287: 깨진 저장값 25:70·99:99가 인부 문자에 그대로 나갔다
  const okTime = (v) => { const m = String(v || '').match(/^(\d{1,2}):(\d{2})$/); return m && Number(m[1]) <= 23 && Number(m[2]) <= 59 ? `${String(Number(m[1])).padStart(2, '0')}:${m[2]}` : ''; };
  const time = okTime(c?.dispatch?.time) || '08:00';
  const place = safeText(c?.location, '') || placeOf(c);
  const sup = getSupplier();
  const contact = safeText(sup.phone, '');
  const meeting = safeText(c?.dispatch?.meeting, '');
  const parking = safeText(c?.dispatch?.parking, '');
  // 인부가 제일 궁금해하는 것 — 종료 시간·일당·지급일. 적어 둔 것만 넣고 지어내지 않는다 (라운드11)
  const endTime = okTime(c?.dispatch?.endTime);
  const dayPay = Number(c?.dispatch?.dayPay) > 0 ? Math.min(200, Math.round(Number(c.dispatch.dayPay) * 10) / 10) : 0; // 라운드247: 22.5만원이 23만원으로 바뀌지 않게
  const payDay = safeText(c?.dispatch?.payDay, '');
  const floorNum = Number(lift.floor);
  const floorText = Number.isInteger(floorNum) && floorNum >= 1 && floorNum <= 100 ? `지상 ${floorNum}층` : '층수 확인 필요';
  const eveText =
    lift.elevator === 'yes'
      ? '엘리베이터 사용'
      : lift.elevator === 'no'
      ? '엘리베이터 없음(계단 운반)'
      : '엘리베이터 확인 필요';
  const crew = sanitizeCrew(c?.crew).length ? sanitizeCrew(c?.crew) : sanitizeCrew(defaultCrew(calc?.trade, c, calc));
  // 라운드803: 인원 역할 칸 원문(원가 담당)이 배차 문자 미리보기에 그대로
  // 떴다 — 내부말 역할은 일반 문구로 바꾼다.
  const people = crew.map((p) => {
    const role = safeText(p.role, '작업 인원');
    return p.unit === '대' ? `${role} ${p.count}대` : `${role} ${p.count}명`;
  }).join(', ');

  const workLine = {
    demolition: '철거·해체 후 마대 상차',
    wallpaper: '기존 벽지 제거 후 도배·장판',
    bathroom: '욕실 철거·방수·타일',
    kitchen: '기존 싱크대 철거 후 상판·수납 설치',
    tilewaterproof: '타일·방수 시공',
    plaster: '바닥 미장·굳히기',
    window: '창호 철거·교체',
    carpentry: '가벽·문틀 세우고 석고·마감',
    electric: '배선·조명 설치',
    plumbing: '배관·수전 교체',
    film: '필름·시트지 시공',
    waste: '폐기물 수거·상차·운반',
    labor: '일용 인력 지원',
    repair: '부분 수선',
    combined: undefined,
  }[calc?.trade] || combinedWorkLine(c) || '현장 작업';

  // 현장마다 다른 핵심 디테일 — 원문(숨고 요청서)을 그대로 넣지 않고 정리된 내용만 쓴다.
  let detail = trade.label;
  if (calc?.trade === 'waste') {
    const v = wasteVehicle(c);
    detail = `${v.label} ${v.tons}톤 1대 · 종류별 분리 후 상차`;
  } else if (calc?.trade === 'labor') {
    detail = `일용 인력 ${Number(c?.sizeValue) > 0 ? Number(c.sizeValue) : 1}명 × ${Number(c?.laborDays) > 0 ? Number(c.laborDays) : 1}일`; // 라운드763: 규모 칸 원문 누출 방지
  } else if (calc?.clientSummary) {
    detail = internalNameHit(calc.clientSummary) ? trade.label : calc.clientSummary;
  }

  const prep =
    calc?.trade === 'waste'
      ? '작업장갑·안전화·마대(종류별)·계량증명서 챙길 것'
      : calc?.trade === 'labor'
      ? '기초안전보건교육 이수증·안전화·장갑'
      : calc?.trade === 'demolition'
      ? '기초안전보건교육 이수증·안전화·장갑·마대·커터날'
      : '기초안전보건교육 이수증·안전화·장갑·보양재';

  const closing =
    calc?.trade === 'waste'
      ? '마치면 수거 전·후 사진과 계량증명서 사진도 꼭 남겨주세요.'
      : '마치면 작업 전·후 사진을 같은 자리에서 남겨주세요.';

  return [
    start ? `[${dateText} 작업 안내]` : '[작업 날짜 미정 — 정해지면 다시 보냅니다]',
    '',
    `· 날짜·시간: ${start ? `${dateText} ${time}${endTime ? `~${endTime}` : ''}` : '날짜 미정 (정해지면 다시 보냅니다)'}`,
    ...(dayPay || payDay ? [`· 일당·지급: ${[dayPay ? `일당 ${dayPay.toLocaleString('ko-KR')}만원` : '', payDay ? `지급 ${payDay}` : ''].filter(Boolean).join(' · ')}`] : []),
    `· 현장 주소: ${place} (${floorText} · ${eveText})`,
    // 라운드162: 인부가 주소만 보고 헤매지 않게 지도 링크를 함께 보낸다
    ...(mapLinkFor(c) ? [`· 지도: ${mapLinkFor(c)}`] : []),
    ...(meeting ? [`· 집결 장소: ${meeting}`] : []),
    ...(parking ? [`· 주차: ${parking}`] : []),
    `· 담당 연락처: ${contact || '연락처 미입력'}`,
    `· 작업: ${label} — ${workLine}`,
    `· 내용: ${detail}`,
    `· 인원: ${people}`,
    `· 준비물: ${prep}`,
    '',
    '못 오시거나 늦으실 것 같으면 전날 미리 연락 주세요.',
    closing,
  ].join('\n');
}

// 엘리베이터·현관에 붙이는 A4 공사 안내문 (인쇄·PDF용)
// 이웃 게시용 공사 안내문 — 이웃이 읽는 문서다. 금액·원가·수주 메모는 절대 넣지 않는다.
const NOTICE_SCOPE = {
  demolition: '철거·해체',
  groundwork: '기초·정지(터파기·다짐)',
  wallpaper: '도배·장판',
  bathroom: '욕실 리모델링',
  kitchen: '주방 리모델링',
  entrance: '현관 공사',
  plaster: '바닥 미장',
  carpentry: '문·몰딩 보수',
  electric: '전기·조명',
  plumbing: '설비·배관',
  film: '필름·시트지',
  window: '창호 교체',
  tilewaterproof: '타일·방수',
  repair: '부분 수선',
  waste: '폐기물 수거·내보내기',
  labor: '인력 지원',
};

function noticeScope(c, calc) {
  const trade = calc?.trade || c?.trade;
  // 관공서 공고는 공고의 공사 종류를 그대로 쓴다
  const bidType = c?.bid ? workTypeLabel(c.bid.workTypes) : '';
  if (bidType) return `${bidType} 작업`;
  if (trade === 'combined') {
    const names = scopeList(c)
      // 라운드763: 직접 입력 공종(x:원가작업)이 이웃 안내문에 그대로 실렸다.
      .map((s) => NOTICE_SCOPE[s] || (s.startsWith('x:') && !internalNameHit(s.slice(2)) ? s.slice(2) : ''))
      .filter(Boolean);
    if (names.length) return `${Array.from(new Set(names)).slice(0, 4).join(' · ')} 작업`;
    return hasInteriorStyle(c) ? '실내 인테리어 공사' : '철거·정리 공사';
  }
  const word = NOTICE_SCOPE[trade] || '현장 작업';
  return /리모델링|작업$/.test(word) ? word : `${word} 작업`;
}

export function constructionNotice(c, calc) {
  // 착공일을 오늘로 지어내지 않는다. 비어 있으면 '미정'으로 보이고 복사가 막힌다(docGate).
  const start = c?.startDate || c?.dispatch?.date || '';
  const sched = calendarSchedule(c, calc);
  const days = sched.calendarDays;
  const end = start ? addDaysISO(start, days - 1) : '';
  const place = placeOf(c);
  // 라운드287: 깨진 저장값 25:70·99:99가 인부 문자에 그대로 나갔다
  const okTime = (v) => { const m = String(v || '').match(/^(\d{1,2}):(\d{2})$/); return m && Number(m[1]) <= 23 && Number(m[2]) <= 59 ? `${String(Number(m[1])).padStart(2, '0')}:${m[2]}` : ''; };
  const time = okTime(c?.dispatch?.time) || '08:00';
  // 라운드156: 종료 시간을 정해 둬도 안내문은 17:00 고정이라 이웃과 약속이 어긋났다
  const rawEnd = String(c?.dispatch?.endTime || '').trim();
  // 라운드537: 18시에 시작하는데 종료가 17:00 고정으로 나가던 것 — 시작보다 늦게 잡는다.
  const endTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(rawEnd) && rawEnd > time ? rawEnd
    : time < '17:00' ? '17:00' : `${String(Math.min(23, Number(time.slice(0, 2)) + 1)).padStart(2, '0')}:00`;
  const trade = calc?.trade || c?.trade;
  const indoor = trade !== 'groundwork' && (trade !== 'combined' || hasInteriorStyle(c));
  // 공사 내용은 공종·세부 공종에서만 만든다 (견적 요약에는 공고 원가 메모가 섞여 있다)
  const scope = noticeScope(c, calc).replace(/\d[\d,.]*\s*만\s*원?/g, '').trim();
  const startLabel = start && isISODate(start) ? korDateLabel(start) : start ? '착공일 확인 필요' : '착공일 미정';
  const endLabel = end && isISODate(end) ? korDateLabel(end) : '';
  const loud = trade === 'demolition' || trade === 'waste';
  const noisyDay = !indoor
    ? `${startLabel} 오전은 장비 소음·먼지가 가장 큰 날입니다. 작업은 ${time}부터 시작합니다.`
    : loud
    ? `${startLabel} 오전은 소음·분진이 가장 큰 날입니다. 작업은 ${time}부터 시작합니다.`
    : `${startLabel}부터 ${days}일간 작업합니다. 작업 시간은 ${time}~${endTime}입니다.`;

  return {
    title: '공 사 안 내',
    site: place,
    period: !start || !isISODate(start) ? `${startLabel} (${periodDaysLabel(sched)} 예정)` : days > 1 ? `${startLabel} ~ ${endLabel} (${periodDaysLabel(sched)})` : `${startLabel} (${periodDaysLabel(sched)})`,
    hours: `${time} ~ ${endTime}`,
    scope,
    company: (() => {
      const sup = getSupplier();
      const nm = bizNameOf(c, '저희가 직접 사람 보내고 챙깁니다');
      return safeText(sup.owner) && nm !== '저희가 직접 사람 보내고 챙깁니다' ? `${nm} (대표 ${safeText(sup.owner)})` : nm;
    })(),
    lines: indoor
      ? [
          noisyDay,
          '엘리베이터·복도·현관은 덮개로 가린 뒤 사용하고, 작업이 끝나면 원래대로 정리합니다.',
          '공용부에 짐을 쌓아두지 않습니다. 통행이 불편하면 바로 치우겠습니다.',
          '주차·통행·소음 때문에 불편하시면 아래 번호로 연락 주세요. 바로 조정하겠습니다.',
        ]
      : [
          noisyDay,
          '작업 구역에는 안전 펜스를 세우고 통행로를 비워 두겠습니다.',
          '먼지가 날 때는 물을 뿌리고 덮개를 씌워 이웃에 퍼지지 않게 하겠습니다.',
          '장비·자재는 작업 구역 안에만 두고, 공사가 끝나면 바닥을 정리하겠습니다.',
          '통행·소음·먼지 때문에 불편하시면 아래 번호로 연락 주세요. 바로 조정하겠습니다.',
        ],
    contact: (() => {
      const sup = getSupplier();
      return safeText(sup.phone) ? `${safeText(sup.phone)} (현장 담당)` : '연락처를 설정에서 넣어 주세요';
    })(),
  };
}

export function constructionNoticeText(c, calc) {
  const n = constructionNotice(c, calc);
  return [
    `[${n.title}]`,
    '',
    `공사 장소: ${n.site}`,
    `공사 기간: ${n.period}`,
    `공사 시간: ${n.hours}`,
    `공사 내용: ${n.scope}`,
    `시공: ${n.company}`,
    '',
    '이웃 여러분께',
    ...n.lines.map((l) => `· ${l}`),
    '',
    `문의: ${n.contact}`,
  ].join('\n');
}

// 직접 사람 보내고 챙기는 강점 + 보관함의 유사 완료 사례 1줄 (손님 문자에 선택적으로)
export function strengthLines(c, calc, completedCases = []) {
  const lines = [];
  lines.push('저희가 인력사무소를 직접 운영해서 중간 업체 없이 진행하고, 현장 인력도 저희가 직접 챙깁니다.');
  const sameTrade = (completedCases || []).filter((x) => x.trade === calc?.trade);
  const pick = sameTrade[0];
  if (pick) {
    const where = safeText(pick.region, '') + (safeText(pick.title) ? ` ${safeText(pick.title)}` : '');
    // 라운드783: 지역 '원' + 제목 '가나다'처럼 칸을 쪼개면 내부말이 되는 사례는 싣지 않는다.
    if (where.trim() && !internalNameHit(where)) {
      lines.push(`최근에도 ${where.trim()} 현장을 같은 방식으로 마쳤습니다.`);
    }
  }
  return lines;
}

// 숨고에서 온 요청인지 — 캡처 사진 글자(ocrRaw)·원문·메모에 숨고 흔적이 실제로 있을 때만 숨고용 문구를 쓴다.
// 카톡·전화·직접 입력으로 온 일반 문의는 숨고라고 부르면 안 된다(사용자 제보 #22480).
export function isSoomgoCase(c) {
  // 정리본에서 '숨고' UI 글자를 지워도 출처는 유지된다 (요청서 파서가 잡아 둔 source)
  if (c?.source === 'soomgo') return true;
  const text = [c?.rawInput, c?.ocrRaw, c?.notes, c?.supplement, c?.title, c?.location]
    .filter(Boolean)
    .join(' ');
  // 숨고 요청서 양식(서비스 분야 + 공급면적·공간 유형)은 숨고 글자가 지워져도 숨고 요청이다.
  // 예전에 저장된 현장(source 없음)도 이 모양이면 숨고 보낼 글로 나간다.
  if (/서비스\s*분야/.test(text) && /공급\s*면적|공간\s*유형/.test(text)) return true;
  return /숨고|순고|soomgo|SUMGGO|요청서|견적\s*보낸\s*고수|고수\s*\d+\s*명|채팅\s*하기/i.test(text);
}

// 현장이 업장(상가·식당·카페·사무실·간판 등)이면 '사장님', 집·빌라·아파트 같은 주거 현장이면 '고객님'.
export function clientHonorific(c, calc) {
  // 앱이 붙인 공종 이름('상가·주택 철거')까지 보고 '사장님'을 고르면 아파트 철거에도 사장님이 된다.
  // 손님이 실제로 적어 준 말(요청문·메모·제목)만 본다.
  // 가구 전언의 카페 사장님·학원이 현장 업장으로 읽혀 호칭이 바뀌지 않게 격리 (라운드26)
  const text = stripNegatedScope([c?.title, c?.location, c?.rawInput, c?.notes, c?.tradeName].filter(Boolean).join(' ')).text;
  const home = /아파트|오피스텔|빌라|원룸|투룸|기숙사|주택|단독|전원|농가|한옥|주거/i;
  const shopHouse = /상가주택|상가\s*건물|1층\s*상가|근린상가/i;
  if (home.test(text) && !shopHouse.test(text)) return '고객님';
  const business = /상가|상점|점포|매장|가게|식당|음식점|외식|분식|치킨|주점|호프|카페|커피|베이커리|제과|사무실|사무소|학원|병원|의원|약국|공장|창고|물류|간판|숍|상회|편의점|마트|미용실|네일|헤어|은행|관공서|교회|성당|빌딩|상업\s*공간|근린/i;
  return business.test(text) ? '사장님' : '고객님';
}

// 가견적 변동 안내 — 사진을 받았는지에 따라 한 문장을 바꿔 넣는다.
export function tentativePriceNotice(c) {
  const hasPhoto = Array.isArray(c?.photos) && c.photos.length > 0;
  return hasPhoto
    ? '주신 사진과 내용으로 낸 가견적이라, 현장을 보면 비용이 줄어들 수도, 늘어날 수도 있습니다.'
    : '아직 현장 사진이 없어서 주신 내용만으로 낸 가견적입니다. 현장을 보면 비용이 줄어들 수도, 늘어날 수도 있습니다.';
}

// 손님에게 보이는 '무엇을 하는 공사인지' 한 줄 — 앱 내부 요약(원가·일수)을 그대로 쓰지 않는다.
export function clientScopeText(c, calc) {
  const trade = calc?.trade || c?.trade;
  const size = sizeText(c);
  const pyung = size.replace(/[^\d.]/g, '');
  const items = (Array.isArray(calc?.items) ? calc.items : []).filter((i) => i && !flagOn(i.excluded) && Number(i.amount) !== 0);
  const scopeNames = { bathroom: '욕실', kitchen: '주방', wallpaper: '도배', floor: '바닥', paint: '도장', entrance: '현관', demolition: '철거', plaster: '바닥 미장', carpentry: '문·몰딩', electric: '전기·조명', plumbing: '설비', film: '필름', window: '창호', groundwork: '기초·정지' };

  if (trade === 'demolition') {
    const partialRows = (Array.isArray(calc?.items) ? calc.items : []).filter((i) => i && String(i.id || '').startsWith('partial_') && /철거$/.test(i.name || ''));
    if (partialRows.length) {
      const parts = partialRows.map((i) => { const nm = String(i.name).replace(/\s*철거$/, ''); return internalNameHit(nm) ? '일부 항목' : nm; }); // 라운드763
      return `${josa(Array.from(new Set(parts)).join(', '), '을/를')} 뜯어내는 작업`;
    }
    if (/마감재\(천장·바닥\)/.test(calc?.targetSummary || '')) return '천장·바닥 마감재를 걷어내는 작업';
    if (!pyung) return '현장 규모를 보고 정하는 철거·원상복구 작업';
    return `${pyung}평 전체를 철거하고 천장·벽·바닥 마감까지 정리하는 작업`;
  }
  if (trade === 'bathroom') {
    const demo = /시공 없음/.test(calc?.targetSummary || '');
    // 규모 미정이면 가정 칸수(1칸)를 확정처럼 적지 않는다 (라운드11)
    const kans = sizeUnknownDoc(c, calc) ? null : (c?.sizeUnit === '칸' ? c.sizeValue : '1');
    if (demo) return kans ? `욕실 ${kans}칸 타일·도기·천장을 뜯어내는 작업` : '욕실 타일·도기·천장을 뜯어내는 작업';
    if (/덧방/.test(calc?.targetSummary || '')) return kans ? `욕실 ${kans}칸 기존 타일 위에 덧방으로 새 타일을 붙이는 작업 (도기·수전은 기존 사용)` : '욕실 기존 타일 위에 덧방으로 새 타일을 붙이는 작업 (도기·수전은 기존 사용)';
    // 타일만 교체 — 방수·도기까지 새로 한다고 말하지 않는다 (라운드15: 방수 안 하고 타일만)
    if (/타일만/.test(calc?.targetSummary || '')) return kans ? `욕실 ${kans}칸 타일만 새로 붙이는 작업 (도기·수전은 기존 사용)` : '욕실 타일만 새로 붙이는 작업 (도기·수전은 기존 사용)';
    // 변기만·세면대만 단독 (라운드37) — 올수리처럼 말하지 않는다
    const singleM = (calc?.targetSummary || '').match(/^(양변기·세면대|양변기|세면대|샤워부스|욕조)만 교체 (\d+)개/);
    if (singleM) return `${singleM[1]}만 새것으로 교체하는 작업 (${singleM[2]}개, 타일·다른 도기는 기존 사용)`;
    if (/도기만 교체/.test(calc?.targetSummary || '')) return kans ? `욕실 ${kans}칸 도기만 새것으로 교체하는 작업 (타일은 기존 사용)` : '욕실 도기만 새것으로 교체하는 작업 (타일은 기존 사용)';
    const hasFixture = items.some((i) => i.id === 'fixture');
    return kans
      ? `욕실 ${kans}칸을 철거하고 방수·타일${hasFixture ? '·도기' : ''}까지 새로 하는 작업`
      : `욕실을 철거하고 방수·타일${hasFixture ? '·도기' : ''}까지 새로 하는 작업`;
  }
  if (trade === 'kitchen') {
    const demo = /시공 없음/.test(calc?.targetSummary || '');
    if (demo) return '싱크대와 상판을 뜯어내는 작업';
    if (/상판만/.test(calc?.targetSummary || '')) return '싱크대 상판만 새로 교체하는 작업 (하부장은 기존 사용)';
    // 후드 기존 것 사용을 말했으면 문자에도 반영한다 — 금액은 후드 교체 없이 잡힌 값이다 (라운드17)
    const hoodKeep = /후드[^,.]{0,12}(?:기존|재사용|그대로|쓸게요|사용)/.test(`${c?.notes || ''} ${c?.rawInput || ''}`)
      ? ' (후드는 기존 것 사용)' : '';
    // 규모 미정이면 가정 규격(3.2m)을 본문에 확정처럼 적지 않는다 (라운드11)
    if (sizeUnknownDoc(c, calc) || c?.sizeUnit !== 'm' || !c?.sizeValue) return `싱크대를 새로 설치하는 작업${hoodKeep}`;
    return `싱크대 ${c.sizeValue}m를 새로 설치하는 작업${hoodKeep}`;
  }
  if (trade === 'carpentry' && c?.partition) {
    const p = c.partition;
    const wall = p.meters ? `가벽(경량벽체) ${p.meters}m를 세우고` : '가벽을 세우고';
    const rooms = p.rooms ? `룸 ${p.rooms}개` : '칸막이 공간';
    const doors = p.doors ? `문 ${p.doors}개` : '문';
    return `${wall} ${josa(rooms, '으로/로')} 나누고 ${josa(doors, '을/를')} 다는 작업`;
  }
  if (trade === 'carpentry') {
    // '문 3개'는 개소 규모다 — 평으로 바꿔 적지 않는다 (라운드12)
    if (!sizeUnknownDoc(c, calc) && (c?.sizeUnit === '개소' || c?.sizeUnit === '개') && c?.sizeValue) return `문·몰딩·목공 ${c.sizeValue}개소 작업`;
    if (!sizeUnknownDoc(c, calc) && c?.sizeUnit === 'm' && c?.sizeValue) return `문·몰딩·목공 ${c.sizeValue}m 작업`;
    return `${!sizeUnknownDoc(c, calc) && pyung && c?.sizeUnit === '평' ? `${pyung}평 ` : ''}문·몰딩·목공 작업`;
  }
  if (trade === 'tilewaterproof') {
    // 규모 미정이면 가정 면적(13.2㎡)을 본문에 남기지 않는다 (라운드12)
    if (sizeUnknownDoc(c, calc)) return '타일·방수 시공 작업';
    const ts = clientSafeText(calc?.targetSummary || '타일·방수 시공 작업');
    return internalNameHit(ts) ? '타일·방수 시공 작업' : ts; // 라운드763
  }
  if (trade === 'waste') return !sizeUnknownDoc(c, calc) && c?.sizeValue ? `${josa(`폐기물 ${c.sizeValue}${c?.sizeUnit === '톤' ? '톤' : ''}`, '을/를')} 수거해 처리하는 작업` : '폐기물을 수거해 처리하는 작업';
  if (trade === 'wallpaper') {
    const hasWall = items.some((i) => i && i.id === 'wallpaper');
    const hasFloor = items.some((i) => i && i.id === 'floor');
    const what = hasWall && !hasFloor ? '도배' : hasFloor && !hasWall ? '장판' : '도배·장판';
    return !sizeUnknownDoc(c, calc) && pyung ? `${pyung}평 ${what} 작업` : `${what} 작업`;
  }
  if (['plumbing', 'repair'].includes(trade)) {
    const itemOnly = `${c?.notes || ''} ${c?.rawInput || ''}`.match(/(샤워기|수전|변기|세면대|수도꼭지)\s*만/);
    if (itemOnly) return `${itemOnly[1]}만 교체하는 작업`;
  }
  if (trade === 'labor') return sizeUnknownDoc(c, calc) ? '인력을 보내는 일' : `인력 ${c?.sizeValue || 1}명을 ${c?.laborDays || 1}일 보내는 일`;
  if (trade === 'combined') {
    const names = (c?.subScopes || []).map((s) => scopeNames[s] || (s.startsWith('x:') && !internalNameHit(s.slice(2)) ? s.slice(2) : '')).filter(Boolean);
    if (names.length) return `${Array.from(new Set(names)).join('·')}까지 함께 하는 작업`;
    // 포함 공종이 안 정해진 복합 — 가정 규모·내부 지시문을 손님 글에 싣지 않는다
    return '포함 범위를 확인한 뒤 정하는 작업';
  }
  if (trade === 'custom' || trade === 'unclassified') {
    return safeText(c?.tradeName) ? `${safeText(c.tradeName).slice(0, 24)} 작업` : '범위를 확인한 뒤 정하는 작업';
  }
  const fallbackRaw = clientSafeText(calc?.targetSummary || tradeLabelOf(c, calc));
  const fallback = internalNameHit(fallbackRaw) ? tradeLabelOf(c, calc) : fallbackRaw; // 라운드763
  return sizeUnknownDoc(c, calc) ? stripAssumedSpec(fallback) || tradeLabelOf(c, calc) : fallback;
}

// 견적 보내기 보낼 글 — 숨고 요청서면 숨고 문구, 일반 문의면 고객님/사장님 호칭.
// 금액은 내가 부른 금액 기준, 내부 원가·순익은 절대 넣지 않는다.
// 받는 사람이 읽는 글이다 — 인사 → 대략 금액 → 포함 내역 → 다음 안내 순서로, 보고서 같은 목록 대신
// 현장 경험 많은 사장님이 카톡으로 쓰는 말투로 짧게 쓴다.
// 지원금 총액/차감 분리 표시 (라운드30, crossreview-r29 P1) — 지원금 답이 게이트 열쇠로만
// 쓰이고 가격·문서에 닿지 않던 것을 고친다. 차감액을 지어내지 않는다: 총액 기준이면
// 총액과 예상 한도를, 차감 후 금액이면 그 사실과 한도를 나눠 적는다.
export function subsidyDisplayLines(c, calc) {
  const basis = c?.survey?.subsidyBasis;
  if (!['gross', 'net', 'none'].includes(basis)) return [];
  if ((calc?.trade || c?.trade) !== 'demolition') return [];
  const price = Math.round(Number(calc?.clientPrice) || 0);
  if (!(price > 0)) return [];
  // 주거 현장에는 지원금 분리 표시를 붙이지 않는다 (라운드31 P1): 답이 채워져 있어도
  // 점포철거비 대상 판정(applicable)이 아니면 손님 문서에 약속을 싣지 않는다.
  const info = subsidyInfo(c);
  if (!info.applicable) return [];
  const limit = Math.min(info.limit, price); // 표시 한도가 공급가액을 넘지 않게 (라운드45 검수 P1)
  if (basis === 'gross') {
    return [
      `총공사비: ${wonFull(price)} (위 합계와 같은 금액, 지원금 빼기 전)`,
      `점포철거비 예상 한도: 최대 ${limit}만원 (심사 후 별도 지급, 공급가액 범위 안에서 결정)`,
      `실제 부담은 심사 결과에 따라 달라집니다. 부가세는 지원되지 않으며, 전용면적·신청 시점 조건을 확인해야 합니다. (${SUBSIDY_RULES.asOf} 기준)`,
    ];
  }
  if (basis === 'net') {
    return [
      `총공사비: ${wonFull(price)} (위 합계와 같은 금액)`,
      `점포철거비 예상 한도: 최대 ${limit}만원 (심사 후 별도 지급)`,
      `실제 부담은 심사 결과에 따라 달라집니다. 부가세는 지원되지 않으며, 지원금을 뺀 금액으로 말씀드린 경우에도 계약서에는 총공사비와 지원금을 나눠 적습니다. (${SUBSIDY_RULES.asOf} 기준)`,
    ];
  }
  return [`지원금 없이 총액 ${wonFull(price)}입니다.`];
}


export function clientQuoteMessage(c, calc) {
  if (!Number.isFinite(Number(calc?.finalPrice)) || !(Number(calc?.finalPrice) >= 1)) return TINY_PRICE_TEXT;
  const sup = getSupplier();
  const biz = bizNameOf(c, '철거·인테리어');
  const soomgo = isSoomgoCase(c);
  // 숨고 채팅은 항상 ‘고객님’, 직접 문의는 업장이면 ‘사장님’·주거면 ‘고객님’
  const who = soomgo ? '고객님' : clientHonorific(c, calc);
  const fullLabel = tradeLabelOf(c, calc);
  let label = fullLabel === '상가·주택 철거' ? '철거' : fullLabel;
  if (calc?.trade === 'carpentry' && c?.partition) label = '가벽(파티션)';
  const trade = calc?.trade;
  const scope = clientScopeText(c, calc);
  const isDemoJob = /시공 없음/.test(calc?.targetSummary || '');
  if (isDemoJob && trade === 'bathroom') label = '욕실 철거';
  if (isDemoJob && trade === 'kitchen') label = '주방 철거';
  if (trade === 'demolition' && String(scope).includes('를 뜯어내는')) label = '부분 철거';
  if (trade === 'wallpaper') {
    const hasWall = (Array.isArray(calc?.items) ? calc.items : []).some((i) => i && i.id === 'wallpaper' && !flagOn(i.excluded));
    const hasFloor = (Array.isArray(calc?.items) ? calc.items : []).some((i) => i && i.id === 'floor' && !flagOn(i.excluded));
    if (hasWall && !hasFloor) label = '도배';
    else if (hasFloor && !hasWall) label = /마루/.test(`${c?.notes || ''} ${calc?.targetSummary || ''}`) ? '마루' : '장판';
  }
  const size = sizeText(c);
  const sizeLabel = /미정/.test(size) ? '' : `${size} `;
  const place = safeText(c?.location, '') || safeText(c?.region, '');
  const price = Math.round(Number(calc?.finalPrice) || 0);
  const items = (Array.isArray(calc?.items) ? calc.items : []).filter((i) => i && !flagOn(i.excluded) && Number(i.amount) !== 0);
  const has = (pred) => items.some(pred);
  const goods = [
    has((i) => i.category === '폐기물') ? '폐기물 내보내기·처리' : '',
    has((i) => i.category === '자재') ? '자재' : '',
    has((i) => i.category === '노무') ? '인력' : '',
    Number(calc?.lifting?.cost) > 0 ? '운반' : '',
  ].filter(Boolean);
  const includeLine = goods.length ? `${goods.join('·')}까지 다 포함한 금액입니다.` : '부가세를 뺀 금액입니다.';
  // '1.5일'은 사장님이 쓰는 말이 아니다 — 반나절·하루·하루 반나절로 바꿔 쓴다.
  const sched = calendarSchedule(c, calc);
  const rawDays = sched.calendarDays;
  const dayText = rawDays <= 0.5 ? '반나절' : rawDays <= 1 ? '하루' : rawDays <= 1.5 ? '하루 반나절' : rawDays % 1 ? `${Math.floor(rawDays)}~${Math.ceil(rawDays)}일` : `${Math.round(rawDays)}일`;
  // 라운드143: 달력일만 말하면 대기일이 작업일처럼 읽힌다 — 견적서 기간 표기와 같은 분리로 적는다.
  const cureNote = sched.cureDays > 0 ? ` (작업 ${sched.workDays}일 + 굳히기·담수 대기 ${sched.cureDays}일)` : '';
  const vat = flagTrue(c?.includeVat) ? '부가세 포함' : `부가세 별도, 포함하면 ${won(Math.round(price * 1.1))}`;
  // 라운드793: 장소 '원' + 공종 '가나다 공사'처럼 칸을 쪼개면 내부말이
  // 되는 조합은 장소 칸을 빼고 보낸다 (복사 게이트 막다른 길 방지).
  const where = place && !internalNameHit(`${place}${sizeLabel}${label}`) ? `${place} ` : '';
  const ask = soomgo ? '숨고 채팅으로' : '문자나 전화로';
  const lines = [
    `안녕하세요. ${who}, ${biz}입니다.`,
    '',
    `${where}${sizeLabel}${label} — ${soomgo ? '요청서에 적어 주신' : '문의해 주신'} 내용으로는 ${won(price)} 정도로 보고 있습니다. (${vat})`,
    `${scope}이고, ${includeLine}`,
    ...subsidyDisplayLines(c, calc),
  ];
  if (trade === 'labor') {
    lines.push('인건비와 4대보험까지 넣은 금액이라, 인원이나 날짜가 바뀌면 그만큼 조정됩니다.');
  } else {
    lines.push(`기간은 ${dayText} 정도 생각하고 있고${cureNote}, 현장 사정에 따라 하루 이틀은 달라질 수 있습니다.`);
  }
  // 규모 미정 안내는 맨 뒤가 아니라 금액 바로 앞에 둔다 — 가정 금액이 확정처럼 읽히지 않게 (라운드11)
  if (sizeUnknownDoc(c, calc)) {
    lines.splice(2, 0, '아직 규모를 몰라서, 아래 금액은 규모를 가정한 추정입니다. 몇 평·몇 칸인지 알려주시면 그 기준으로 다시 말씀드리겠습니다.');
  }
  // 라운드743: 확정 견적 상태에서도 '가견적이라 다시 말씀드리겠다'고 나가
  // 확정 금액이 다시 열리는 문자가 됐다 — 확정 판정과 같은 말을 쓴다.
  if (finalQuoteReady(c, calc).ready) {
    lines.push('', '현장 확인 후 확정해 드린 금액입니다. 처음 견적에 없는 추가 작업은 사진·사유·금액·일정을 먼저 합의한 뒤 진행합니다.');
    lines.push(`편하실 때 ${ask} 연락 주시면 일정부터 맞춰 드리겠습니다.`);
  } else {
    lines.push('', tentativePriceNotice(c));
    lines.push(`편하실 때 ${ask} 연락 주시면 현장에서 직접 보고 정확한 금액으로 다시 말씀드리겠습니다. 방문 견적은 비용 안 받습니다.`);
  }
  if (['demolition', 'bathroom'].includes(trade) || /시공 없음/.test(calc?.targetSummary || '')) {
    lines.push('철거 도중에 나오는 가전·가구 같은 생활폐기물이나 석면은 상황 봐서 미리 말씀드리고 따로 처리합니다.');
  }
  // 범위가 자세히 없는 요청(부분 인테리어만 적힘) — 금액을 확정한 것처럼 쓰지 않는다
  if (flagOn(c?.needsCheck) && (trade === 'custom' || !sizeUnknownDoc(c, calc))) {
    lines.push('요청서에 시공 범위가 자세히 안 적혀 있어서, 무엇을 어디까지 하는지 확인한 뒤 정확한 금액으로 다시 말씀드리겠습니다.');
  }
  if ((trade === 'bathroom' || trade === 'tilewaterproof') && !/시공 없음|타일만|덧방/.test(calc?.targetSummary || '')) {
    lines.push('방수는 물 채워서 누수 확인까지 하고 타일을 올립니다.');
  }
  return lines.filter((x, i, arr) => !(x === '' && arr[i - 1] === '')).join('\n');
}

// 견적 안내 문자 — 손님에게 바로 보낼 수 있는 짧은 문자
export function estimateSms(c, calc, completedCases = [], useStrength = true) {
  if (!Number.isFinite(Number(calc?.finalPrice)) || !(Number(calc?.finalPrice) >= 1)) return TINY_PRICE_TEXT;
  const trade = calc?.trade;
  const isDemoJob = /시공 없음/.test(calc?.targetSummary || '');
  let label = tradeLabelOf(c, calc) === '상가·주택 철거' ? '철거' : tradeLabelOf(c, calc);
  if (isDemoJob && trade === 'bathroom') label = '욕실 철거';
  if (isDemoJob && trade === 'kitchen') label = '주방 철거';
  const scope = clientScopeText(c, calc);
  if (trade === 'demolition' && String(scope).includes('를 뜯어내는')) label = '부분 철거';
  if (trade === 'wallpaper') {
    const hasWall = (Array.isArray(calc?.items) ? calc.items : []).some((i) => i && i.id === 'wallpaper' && !flagOn(i.excluded));
    const hasFloor = (Array.isArray(calc?.items) ? calc.items : []).some((i) => i && i.id === 'floor' && !flagOn(i.excluded));
    if (hasWall && !hasFloor) label = '도배';
    else if (hasFloor && !hasWall) label = /마루/.test(`${c?.notes || ''} ${calc?.targetSummary || ''}`) ? '마루' : '장판';
  }
  const price = Math.round(calc?.finalPrice || 0);
  let place = placeOf(c);
  if (trade === 'wallpaper' && ['도배', '장판', '마루'].includes(label)) place = place.replace('도배·장판', label);
  const who = clientHonorific(c, calc);
  const sup = getSupplier();
  const biz = bizNameOf(c, '철거·인테리어');
  const vat = flagTrue(c?.includeVat) ? '부가세 포함' : `부가세 별도, 포함하면 ${won(Math.round(price * 1.1))}`;
  const items = (Array.isArray(calc?.items) ? calc.items : []).filter((i) => i && !flagOn(i.excluded) && Number(i.amount) !== 0);
  const has = (pred) => items.some(pred);
  const goods = [
    has((i) => i.category === '폐기물') ? '폐기물 내보내기' : '',
    has((i) => i.category === '자재') ? '자재' : '',
    has((i) => i.category === '노무') ? '인력' : '',
    Number(calc?.lifting?.cost) > 0 ? '운반' : '',
  ].filter(Boolean);
  const smsSched = calendarSchedule(c, calc);
  const smsPeriod = trade === 'labor'
    ? ''
    : `기간은 ${smsSched.calendarDays}일 정도 생각하고 있습니다${smsSched.cureDays > 0 ? ` (작업 ${smsSched.workDays}일 + 굳히기·담수 대기 ${smsSched.cureDays}일)` : ''}.`;
  // 제목이 '안동 주방'이고 공종 이름이 '주방·싱크대'면 '안동 주방 주방·싱크대'로 겹치지 않게 (라운드12)
  const labelTokens = label.split(/[·\s()]+/).filter((x) => x.length >= 2);
  const labelHead = label.split(/[·\s]/)[0];
  const sharedTokens = labelTokens.filter((x) => place.includes(x));
  const placeLineRaw = place.includes(label) || sharedTokens.length >= 2
    ? place
    : label.includes(place) && place.length >= 2
    ? label
    : labelHead && place.includes(labelHead)
    ? `${place}${label.slice(labelHead.length)}`
    : `${place} ${label}`;
  // 라운드793: 장소 '안동원' + 공종 '가나다 공사' 칸 쪼개기는 공종만 남긴다.
  const placeLine = internalNameHit(placeLineRaw) && !internalNameHit(label) ? label : placeLineRaw;
  const lines = [
    `[${label} 견적] 안녕하세요. ${who}, ${biz}입니다.`,
    // 규모 미정 안내는 금액보다 앞에 둔다 (라운드11)
    ...(sizeUnknownDoc(c, calc) ? ['아직 규모를 몰라서, 아래 금액은 규모를 가정한 추정입니다. 몇 평·몇 칸인지 알려주시면 다시 말씀드리겠습니다.'] : []),
    `${placeLine} 건을 ${won(price)}으로 보고 있습니다. (${vat})`,
    `${scope}이고, ${goods.length ? `${goods.join('·')}까지 포함했습니다.` : '부가세를 뺀 금액입니다.'} ${finalQuoteReady(c, calc).ready ? '현장 확인 후 확정해 드린 금액입니다.' : '현장 한번 보고 정확한 금액으로 다시 말씀드리겠습니다. 방문 견적은 무료입니다.'}`,
    ...subsidyDisplayLines(c, calc),
    ...(smsPeriod ? [smsPeriod] : []),
  ];
  if (useStrength) lines.push('', ...strengthLines(c, calc, completedCases));
  lines.push('', '궁금하신 점은 편하게 연락 주세요.');
  const footer = supplierFooter(c);
  if (footer) lines.push(`· ${footer}`);
  return lines.join('\n');
}

// 복합 현장의 작업 줄 — 켜 둔 세부 공종만 적는다 (철거+정지에 '도배·타일' 금지)
function combinedWorkLine(c) {
  const names = {
    demolition: '철거·해체 후 마대 상차',
    groundwork: '터파기·정지·다짐',
    wallpaper: '기존 벽지 제거 후 도배·장판',
    floor: '바닥재 철거·시공',
    paint: '퍼티·도장',
    bathroom: '욕실 철거·방수·타일',
    kitchen: '기존 싱크대 철거 후 상판·수납 설치',
    entrance: '현관 중문·신발장·타일',
    plaster: '바닥 미장·굳히기',
    carpentry: '문틀·몰딩·문 교체',
    electric: '전기·조명 배선',
    plumbing: '배관·수전 교체',
    film: '필름·시트지 시공',
    window: '창호 철거·교체',
    tilewaterproof: '타일·방수 시공',
    repair: '부분 수선',
    waste: '폐기물 수거·상차·운반',
    labor: '일용 인력 지원',
  };
  const list = scopeList(c).map((s) => names[s]).filter(Boolean);
  const custom = scopeList(c).filter((s) => s.startsWith('x:') && !internalNameHit(s.slice(2))).map((s) => s.slice(2));
  return [...list, ...custom].join(' → ');
}

export function defaultCrew(trade, c, calc) {
  const size = parseFloat(c?.sizeValue) || 0;
  const unit = c?.sizeUnit || '평';
  const pyung = unit === '평' ? size : unit === '㎡' ? size / 3.3 : unit === '칸' ? size * 1.8 : size || 15;
  // 가벽·칸막이(경량벽체) — '철거 기공·보조 인부'가 아니라 목수+보조가 나가는 현장이다
  if (trade === 'carpentry' && c?.partition) {
    const crew = Number(calc?.crewPlan?.crew) || 2;
    return crew > 1 ? [{ role: '목수', count: 1 }, { role: '보조', count: crew - 1 }] : [{ role: '목수', count: 1 }];
  }
  if (trade === 'carpentry') return [{ role: '목수', count: 1 }, { role: '보조', count: 1 }];
  if (trade === 'electric') return [{ role: '전기 기공', count: 1 }];
  if (trade === 'plumbing') return [{ role: '설비 기공', count: 1 }];
  if (trade === 'film') return [{ role: '필름 기공', count: 1 }];
  if (trade === 'bathroom') return [{ role: '타일 기공', count: 1 }, { role: '보조', count: 1 }];
  if (trade === 'kitchen') return [{ role: '설치 기공', count: 2 }];
  if (trade === 'wallpaper') return [{ role: '도배 기공', count: 1 }, { role: '보조', count: 1 }];
  if (trade === 'tilewaterproof') return [{ role: '타일 기공', count: 1 }, { role: '보조', count: 1 }];
  if (trade === 'plaster') return [{ role: '미장 기공', count: 1 }, { role: '보조', count: 1 }];
  if (trade === 'window') return [{ role: '창호 기공', count: 2 }];
  if (trade === 'repair') return [{ role: '수선 기공', count: 1 }];
  if (trade === 'labor') {
    const people = unit === '명' && size > 0 ? size : Math.max(1, parseInt(size, 10) || 1);
    return [{ role: '일용 인력', count: people }];
  }
  if (trade === 'waste') {
    const tons = unit === '톤' && size > 0 ? size : Math.max(0.5, +(pyung * 0.18).toFixed(1));
    const truck = tons >= 8 ? '2.5톤 차량' : '1톤 차량';
    return [{ role: '상차 인부', count: tons >= 5 ? 2 : 1 }, { role: truck, count: wasteVehicleCount(tons, tons >= 8 ? 2.5 : 1), unit: '대' }];
  }
  if (trade === 'groundwork') {
    return [{ role: '굴삭기 기사', count: 1, unit: '명' }, { role: '다짐·보조', count: pyung >= 20 ? 2 : 1, unit: '명' }];
  }
  if (trade === 'combined') {
    const scopes = scopeList(c);
    if (scopes.length && !scopes.some((x) => ['wallpaper', 'bathroom', 'kitchen', 'entrance', 'plaster', 'carpentry'].includes(x))) {
      const crew = [];
      if (scopes.includes('demolition')) crew.push({ role: '철거 기공', count: 1 }, { role: '보조 인부', count: pyung >= 12 ? 2 : 1 });
      if (scopes.includes('groundwork')) crew.push({ role: '굴삭기 기사', count: 1 }, { role: '다짐·보조', count: 1 });
      if (crew.length) return crew;
    }
  }
  // 철거·복합(인테리어) — 견적이 고른 '추천 인원'을 그대로 쓴다 (4단계 '2명 1일'과 5단계 배정 인원이 다르면 안 된다)
  if (trade === 'demolition' && calc?.crewPlan?.crew) {
    const n = Math.max(1, Math.min(6, Number(calc.crewPlan.crew) || 1));
    return n > 1 ? [{ role: '철거 기공', count: 1 }, { role: '보조 인부', count: n - 1 }] : [{ role: '철거 기공', count: 1 }];
  }
  const helper = pyung >= 12 ? 2 : 1;
  return [{ role: '철거 기공', count: 1 }, { role: '보조 인부', count: helper }];
}

// 발주 전용 detail — 자재상에게 우리 내부 단가·로스율·계산식을 보내지 않는다.
// 품명·규격·수량만 남긴다. 예) "벽 55.2평 ÷ 5평/롤 × 1.15(손실) × 4.2만" → "" (수량은 품명에 있음)
//     "싱크대 3.2m × 38만/m" → "싱크대 3.2m"
export function orderSafeDetail(detail) {
  let t = String(detail || '');
  t = t.replace(/\([^)]*(?:만|원가|로스|손실|단가)[^)]*\)/g, ' ');
  // 계산식 조각(÷, × 숫자, × N만)부터 끝까지 걷어낸다
  t = t.split(/÷|×\s*\d|\*\s*\d/)[0];
  t = t.replace(/\d[\d.,]*\s*만\s*(?:\/\S+)?/g, ' ');
  t = t.replace(/로스|손실|원가|단가표|단가|마진|내부적으로|기준가|계산가|책정가|남긴\s*돈|버는\s*돈|사무소\s*몫|비공개\s*금액|대외비|검은돈|공수\s*단가/g, ' ');
  return t.replace(/\s{2,}/g, ' ').replace(/[\s·\-—]+$/g, '').trim();
}

export function orderMessage(c, calc, design) {
  const combo = Array.isArray(design?.combo) ? design.combo : [];
  const sizeUnknown = !!sizeUnknownDoc(c, calc);
  const lines = [`[자재 발주] ${placeOf(c)} / ${sizeText(c)}`];
  if (sizeUnknown) lines.push('규모 확인 전이라 수량은 아직 정하지 않았습니다. 품목만 먼저 확인해 주세요.');
  // 라운드722: 제외한 자재·합의 전(conditional) 추가 자재는 발주 문자에 넣지 않는다.
  const materialItems = (Array.isArray(calc?.items) ? calc.items : []).filter((i) => i && i.category === '자재' && Number(i.amount) > 0 && !flagOn(i.excluded) && !flagTrue(i.conditional));
  // 라운드803: 품명 '김원' + 규격 '가나다'처럼 칸을 쪼개면 내부말이 되는
  // 조합은 복사 게이트에서 막다른 길이 됐다 — 이어 붙여 검사해 일반
  // 문구로 바꾼다.
  let orderAcc = lines.join('');
  const pushOrderLine = (line) => {
    const out = internalNameHit(orderAcc + line) ? '· 자재 항목' : line;
    lines.push(out);
    orderAcc += out;
  };
  materialItems.forEach((it) => {
    if (sizeUnknown) {
      // 가정 규모로 계산한 수량(롤·평수)이 발주 문자로 나가지 않게 품명만 남긴다
      pushOrderLine(`· ${String(internalNameHit(it.name) ? '자재 항목' : it.name || '').replace(/\d+(?:\.\d+)?\s*(?:평|㎡|롤|개소|개|장|포|통|세트|칸|톤|명|m)/g, '').trim()}`);
      return;
    }
    // 라운드783: 품명만 보고 detail 원문(최소 받아야 등)을 실으면 발주
    // 문자에 내부말이 남는다 — 원문 판정을 병행한다.
    const detail = internalNameHit(it.detail) ? '' : orderSafeDetail(it.detail);
    const safeName = internalNameHit(it.name) ? '자재 항목' : it.name;
    pushOrderLine(detail ? `· ${safeName} — ${detail}` : `· ${safeName}`);
  });
  // 선택 사양은 인테리어·마감 현장만 — 철거·정지에 '합지·타일'이 붙으면 안 된다
  if (combo.length && hasInteriorStyle(c)) {
    lines.push('', '[선택 사양]');
    combo.forEach((x) => {
      // 라운드763: 규모 미정인데 선택 사양 수량(20롤)이 발주 문자로 나갔고,
      // 단가 제거 뒤에는 내부말 판정을 피하는 줄도 원문으로 먼저 거른다.
      let t = orderSafeDetail(x);
      if (sizeUnknown) t = t.replace(/\d+(?:\.\d+)?\s*(?:평|㎡|롤|개소|개|장|포|통|세트|칸|톤|명|m|박스|병|줄)/g, '').replace(/\s{2,}/g, ' ').trim();
      if (t && !internalNameHit(x) && !internalNameHit(t)) pushOrderLine(`· ${t}`);
    });
  }
  const unload = c?.lifting?.elevator === 'no' ? '계단 운반(사다리차)' : c?.lifting?.elevator === 'yes' ? '엘리베이터 사용' : '하차 방법은 전화로 확인해 주세요';
  // 라운드743: 없는 날짜(2099-99-99)가 납기로 그대로 나가지 않게 한다.
  const orderStart = c?.startDate || c?.dispatch?.date || '';
  lines.push('', `납기: ${orderStart ? (isISODate(orderStart) ? orderStart : '날짜 확인 필요') : '착공 전'} 오전 / 하차: ${unload}`);
  return sanitizeVendorText(lines.join('\n'));
}

// 자재 복사 글 (라운드733) — 규모 미정이면 수량 확정처럼 읽히지 않게
// '품목·등급만 확인' 문구를 앞에 붙이고 내부말 줄은 걷어낸다.
// EstimateTab 자재 복사 버튼이 이 함수를 쓰도록 연결하는 것은 UI 축 잔여다.
export function materialSpecText(c, calc, label, specLines) {
  const sizeUnknown = sizeUnknownDoc(c, calc);
  const lines = [];
  // 라운드743: 규모 미정인데 사양 줄의 수량(20롤·24평)이 그대로 복사됐다 —
  // 안내 문구만 붙이고 수량은 품목에서 걷어낸다.
  const stripQty = (t) => (sizeUnknown
    ? t.replace(/\d+(?:\.\d+)?\s*(?:평|㎡|롤|개소|개|장|포|통|세트|칸|톤|명|m|박스|병|줄)/g, '').replace(/\s{2,}/g, ' ').replace(/[\s·\-—]+$/g, '').trim()
    : t);
  const head = stripQty(safeText(label, ''));
  if (head) lines.push(head);
  if (sizeUnknown) lines.push('규모 확인 전이라 수량은 아직 정하지 않았습니다. 품목·등급만 먼저 확인해 주세요.');
  (Array.isArray(specLines) ? specLines : []).forEach((x) => {
    const t = stripQty(orderSafeDetail(x));
    if (t && !internalNameHit(x) && !internalNameHit(t)) lines.push(t); // 라운드763: 원문 판정 병행
  });
  // 라운드803: 제목 '김원' + 사양 '가나다 타일' 칸 쪼개기는 뒤 줄을 뺀다.
  const splitSafe = dropSplitLines(lines);
  lines.length = 0;
  lines.push(...splitSafe);
  return sanitizeVendorText(lines.join('\n'));
}

export function changeMessage(c, log) {
  const amount = Math.max(0, qtyNum(log?.amount)); // 라운드763: 진법·깨진 타입 금액 거부
  const biz = bizNameOf(c, '');
  const who = clientHonorific(c, { trade: c?.trade });
  const days = qtyNum(log?.days);
  return [
    `${who}, 안녕하세요. ${biz ? `${biz}입니다. ` : ''}${placeOf(c)} 작업하다가 미리 말씀드릴 게 있어 연락드립니다.`,
    '',
    `${internalNameHit(log?.item) ? '추가 작업' : log?.item || '추가 작업'} 건입니다. ${josa(internalNameHit(log?.reason) ? '현장 상태 때문' : log?.reason || '현장 상태 때문', '이라/라')} 같이 해야 하는 상황입니다.`,
    `금액은 ${amount.toLocaleString('ko-KR')}만원이고${days ? `, 기간은 ${days}일 더 걸립니다` : ''}. 처음 견적에 없던 부분이라 먼저 여쭤봅니다.`,
    '',
    '해도 괜찮으시면 바로 진행하고, 사진과 함께 정리해 보내드리겠습니다.',
    '',
    supplierFooter(c),
  ].join('\n');
}

export function neighborMessage(c) {
  const start = c?.startDate || c?.dispatch?.date || '';
  const sup = getSupplier();
  const who = safeText(sup.phone) ? josa(safeText(sup.phone), '으로/로') : '아래 번호로';
  const when = start && isISODate(start) ? `${korDateLabel(start)}부터` : '착공 날짜가 정해지면 다시 알려드리겠습니다. 그날부터';
  // 라운드156: 도배·필름 현장에도 '철거하는 날 소음'이라 보내던 것 — 공종에 맞는 인사로
  const loud = c?.trade === 'demolition' || c?.trade === 'waste' || (c?.subScopes || []).includes('demolition');
  const noise = loud ? '소음이 큰 날은 철거하는 날이라 미리 인사드려요.' : '작업 소리가 날 수 있어 미리 인사드려요.';
  return `안녕하세요, ${placeOf(c)} 공사 맡은 ${bizNameOf(c, '현장 담당')}입니다. ${when} 공사 들어갑니다. ${noise} 불편하시면 ${who} 연락 주세요. 최대한 조정하겠습니다.`;
}

export function waterproofNotice(c) {
  return [
    `${placeOf(c)} 방수 확인 때문에 연락드립니다.`,
    '오늘부터 48시간 물을 채워 두고 아래층에 누수가 없는지 확인합니다.',
    '수위선, 24시간 뒤, 물 빼기 직전에 사진을 남기고 확인이 끝나면 바로 타일 시공을 시작합니다.',
    '아래층에 물 새는 기미가 보이면 바로 알려 주세요.',
  ].join('\n');
}

export function tileWalkNotice() {
  return '타일은 시공 후 3일, 줄눈은 7일 동안 밟지 않게 해주세요. 그 기간에 밟아서 생긴 파손은 하자 보수로 봐드리기 어렵습니다. 방수 하자 보수는 3년입니다.';
}

export function contentCertDraft(c, calc) {
  const total = Number.isFinite(Number(calc?.finalPrice)) ? Number(calc.finalPrice) : 0;
  // 라운드793: 음수·깨진 입금액이 받을 돈을 총액보다 크게 만들지 않게
  // 입금액을 0~총액으로 접는다 (게이트도 같은 상태로 막는다).
  const paidRaw = numStrict(calc?.paid);
  const paid = Math.min(Math.max(0, total), Math.max(0, paidRaw ?? 0));
  const remain = Math.max(0, total - paid);
  // 받을 돈이 없으면 법적 조치 문구를 만들지 않는다 (완납 현장 오발송 차단)
  if (!(remain > 0)) return '받을 돈이 0원이라 내용증명을 만들 수 없습니다. 입금 기록을 먼저 확인하세요.';
  // 라운드268: 내용증명 기한은 한국 날짜 기준 — 기기 시간대가 다르면 하루 어긋났다
  const dueISO = addDaysISO(kstToday(), 14);
  const fmt = () => { const [y, m, d] = dueISO.split('-').map(Number); return `${y}. ${m}. ${d}.`; };
  // 계약일·완료일은 입력한 값만 쓴다. 현장 만든 날짜를 계약일로 지어내지 않는다.
  const contract = c?.contractDate && isISODate(c.contractDate) ? korDateLabel(c.contractDate) : '(계약일 입력 필요)';
  const completed = c?.completedDate && isISODate(c.completedDate) ? korDateLabel(c.completedDate) : '(완료일 입력 필요)';
  return [
    `[내용증명 초안]`,
    `수신: ${safeText(c?.clientName, '(손님 이름 입력 필요)')}`,
    `1. ${contract} 체결한 공사계약(총 ${wonFull(total)})에 따라 ${completed} 공사를 완료하였습니다.`,
    `2. 귀하는 ${wonFull(remain)}을 지급하지 않고 있습니다.`,
    `3. ${fmt()}까지 입금하여 주시기 바랍니다.`,
    `4. 미이행 시 지급명령 및 민사소송 등 법적 조치를 진행하겠습니다.`,
  ].join('\n');
}

// 공사계약서 문안 (라운드168) — 계약일 칸과 완료확인서는 있는데 정작
// 공사계약서(범위·금액·기간·지급·변경·하자·서명란)를 만들 곳이 없었다.
// 지원금 서류에도 공사계약서가 필수라 구두 계약으로 남으면 서류가 막힌다.
// 견적서와 같은 줄·합계·특약을 쓰므로 금액이 서로 어긋나지 않는다.
// 비어 있는 값은 지어내지 않고 (입력 필요)로 남긴다. 원가·마진 없음.
export function contractText(c, calc, design, waste) {
  const doc = buildQuote(c, calc, design, waste);
  if (!Number.isFinite(Number(doc?.total)) || !(Number(doc?.total) >= 1)) return '[금액 확인 필요]\n금액이 비어 있어 계약서를 만들 수 없습니다. 내가 부를 금액을 만원 단위로 먼저 넣어 주세요.';
  const sup = doc.supplier || {};
  const contractDate = c?.contractDate && isISODate(c.contractDate) ? korDateLabel(c.contractDate) : '(계약일 입력 필요)';
  const clientNm = safeText(c?.clientName, '');
  const clientPh = safeText(c?.clientPhone, '');
  const lines = [
    '[공사계약서]',
    '',
    `발주자(손님): ${clientNm || '(손님 이름 입력 필요)'}${clientPh ? ` · ${clientPh}` : ''}`,
    `시공자: ${sup.name || '(상호 입력 필요)'}${sup.owner ? ` · 대표 ${sup.owner}` : ''}${sup.bizNo ? ` · 사업자등록번호 ${sup.bizNo}` : ''}${sup.phone ? ` · ${sup.phone}` : ''}`,
    `공사 장소: ${doc.site}`,
    `공사 내용: ${doc.title.replace(/\s*(최종\s*)?견적서$/, '')} (${doc.size})`,
    `계약일: ${contractDate}`,
    `공사 기간: ${doc.periodText}`,
    '',
    '■ 공사 범위·금액',
  ];
  doc.lines.forEach((l) => lines.push(` · ${l.name} — ${l.amount}만원${l.desc ? ` (${l.desc})` : ''}`));
  lines.push(
    ` 합계: ${wonFull(doc.total)}${doc.vatIncluded ? ' (부가세 포함)' : ' (부가세 별도)'}`,
    ` 공급가: ${wonFull(doc.subtotal)}${doc.vat ? ` · 부가세(10%): ${wonFull(doc.vat)}` : ''}`,
    ` ${doc.vatNote}`,
    '',
    '■ 대금 지급',
    ` ${doc.paymentText}`,
    ...(sup.account ? [` 입금 계좌: ${sup.account}`] : []),
    '',
    '■ 제외 사항 (합계에 포함되지 않은 것)',
  );
  (doc.excluded || []).forEach((e) => { if (!internalNameHit(e)) lines.push(` · ${e}`); });
  lines.push('', '■ 특약');
  // 가견적 안내 특약은 계약서에 넣지 않는다 — 계약 금액이 추정으로 읽힌다.
  (doc.clauses || []).filter((cl) => !/가견적|확정 견적입니다/.test(cl))
    .forEach((cl, i) => lines.push(` ${i + 1}. ${cl}`));
  lines.push(
    '',
    '위 내용으로 공사계약을 체결하고, 계약서 2부를 만들어 각자 1부씩 보관합니다.',
    '',
    `${contractDate}`,
    '',
    `발주자: ${clientNm || '(손님 이름)'} (서명)`,
    `시공자: ${sup.name || '(상호)'}${sup.owner ? ` 대표 ${sup.owner}` : ''} (서명·직인)`,
  );
  return lines.join('\n');
}

export function collectionLabel(c) {
  return COLLECTION_LABEL[c?.collection] || '계약금 대기';
}

// 지원금 확정 안내 판정 (라운드733·743) — 대상 체크·상가 판정뿐 아니라
// 규모 확정·범위 질문 해소·석면 조사까지 끝나야 '받으실 수 있습니다'로 적는다.
function subsidyConfirmed(c) {
  const checks = c?.subsidyCheck && typeof c.subsidyCheck === 'object' ? c.subsidyCheck : {};
  const done = SUBSIDY_CHECKS.filter((x) => checks[x.id] === true).length;
  // 라운드793: 게이트(docGate subsidyNotice)는 규모 플래그·범위 미확인을
  // 막는데 안내 문구 판정은 sizeValue만 봐서, 게이트를 안 거치는 복사
  // 버튼(2단계·문서 탭 지원금 블록)으로 '받으실 수 있습니다' 확정
  // 안내가 규모 미정·범위 미확인 상태에서도 나갔다. 같은 판정을 쓴다.
  return subsidyInfo(c).applicable && done >= SUBSIDY_CHECKS.length && !sizeUnknownDoc(c, null)
    && !flagOn(c?.needsCheck)
    && !c?.scopeCheck?.question && !asbestosGateBlocked(c, c?.trade || 'demolition');
}

export function subsidyNotice(c) {
  const info = subsidyInfo(c);
  const confirmed = subsidyConfirmed(c);
  if (!confirmed) {
    return [
      `사장님, 가게 정리하실 때 철거비를 나라에서 일부 돌려받을 수 있는 제도가 있습니다. 다만 대상인지 먼저 확인이 필요합니다.`,
      `평당 20만원, 최대 600만원까지입니다. 부가세는 지원되지 않습니다. (${SUBSIDY_RULES.asOf} 기준, 전용면적·신청 시점 조건 확인 필요)`,
      `이 현장이 대상인지와 예상 금액은 전용면적과 아래 조건을 확인한 뒤 정확히 말씀드리겠습니다.`,
      '',
      `받으시려면 사업을 60일 이상 하셨고, 유상으로 빌린 상가여야 합니다. 철거는 사업자등록 업체에 맡기셔야 하고요(자력 철거·현금 거래는 안 됩니다).`,
      `서류는 임대차계약서, 폐업사실증명, 공사계약서, 세금계산서, 이체확인증, 철거 전후 사진입니다. 소상공인24(sbiz24.kr)나 1533-0100으로 신청하시면 됩니다.`,
    ].join('\n');
  }
  return [
    `사장님, 가게 정리하실 때 철거비를 나라에서 일부 돌려받으실 수 있습니다.`,
    `평당 20만원, 최대 600만원까지입니다. 부가세는 지원되지 않습니다. (${SUBSIDY_RULES.asOf} 기준, 전용면적·신청 시점 조건 확인 필요)`,
    info.pyung ? `이 현장(전용면적 ${info.pyung}평)이면 약 ${wonFull(info.limit)}까지 받으실 수 있습니다.` : `최대 600만원까지 받으실 수 있습니다.`,
    '',
    `받으시려면 사업을 60일 이상 하셨고, 유상으로 빌린 상가여야 합니다. 철거는 사업자등록 업체에 맡기셔야 하고요(자력 철거·현금 거래는 안 됩니다).`,
    `서류는 임대차계약서, 폐업사실증명, 공사계약서, 세금계산서, 이체확인증, 철거 전후 사진입니다. 소상공인24(sbiz24.kr)나 1533-0100으로 신청하시면 됩니다.`,
    '',
    `공사내역서와 세금계산서는 저희가 바로 발행해 드리고, 전후 사진도 같은 자리에서 찍어 두겠습니다.`,
    `${SUBSIDY_AGENCY.freeNote} ${SUBSIDY_AGENCY.paidNote}`,
  ].join('\n');
}

// 대행만 맡기는 경우의 안내 문자 (서류 대행비 10~20만원 안내 포함)
export function subsidyAgencyNotice(c) {
  const confirmedA = subsidyConfirmed(c);
  return [
    `[점포철거 서류 대행 안내]`,
    confirmedA
      ? `사장님, 철거지원금 서류(공사계약서·세금계산서·전후사진) 준비와 신청까지 도와드립니다.`
      : `사장님, 철거지원금 대상인지 먼저 확인한 뒤 서류(공사계약서·세금계산서·전후사진) 준비와 신청을 도와드립니다.`,
    `· 공사를 저희에게 맡기시면 서류 대행은 무료입니다.`,
    `· 서류 대행만 따로 맡기시면 ${SUBSIDY_AGENCY.paidNote}`,
    `· 먼저 확인하실 것: 유상 임차 상가인지, 건축물대장 용도가 상가인지, 폐업 후 신청인지`,
    `필요하시면 지금 바로 서류 목록을 정리해 보내드리겠습니다.`,
  ].join('\n');
}

// ---- 점포철거비 지원금 제출용 공사내역서 ----
// 공단은 지정 서식을 두지 않고, 아래 항목이 문서로 확인되면 된다.
// (신청인·사업장 정보 / 시공업체 정보와 직인 / 공사 장소·기간 / 품명·규격·수량·단가·금액 /
//  공급가액·부가세·총액 / 철거 전후 사진) — 내부 원가·마진은 넣지 않는다.
export function buildSubsidySheet(c, calc) {
  const trade = calc?.trade || c?.trade || 'demolition';
  const lines = allocateClientLines(trade, calc, c);
  const sizeVal = parseFloat(c?.sizeValue) || 0;
  const unit = c?.sizeUnit || '평';
  // 라운드274: 지원금 내역서 수량은 pricing 상한(1000평)을 안 거쳐
  // 9999평·999999㎡ 오타가 제출 서류 수량으로 그대로 나갔다.
  // 라운드803: 행 수량 면적은 석면 면적이 아니라 신청인 전용면적을
  // 우선한다. 상한(1000평·3300㎡) 넘는 전용면적은 게이트가 막아, 제출
  // 서류 면적이 잘린 값으로 복사되지 않게 한다.
  const pyung = Math.min(1000, unit === '평' ? sizeVal : unit === '㎡' ? sizeVal / 3.3 : sizeVal * 1.8 || 15);
  const applicantAreaSqm = Math.min(3300, Math.max(0, Number(c?.subsidyApplicant?.areaSqm) || 0));
  const areaSqm = applicantAreaSqm > 0 ? applicantAreaSqm
    : Math.min(3300, Math.max(0, Number(c?.asbestos?.areaSqm) || Math.round(pyung * 3.3)));
  const tons = Math.min(500, unit === '톤' && sizeVal > 0 ? sizeVal : Math.max(0.5, +(pyung * 0.09).toFixed(1)));

  const qtyFor = (line) => {
    if (/폐기물/.test(line.name)) return { qty: tons, unit: '톤' };
    if (trade === 'waste') return { qty: tons, unit: '톤' };
    if (/타일|방수|미장/.test(line.name)) return { qty: Math.max(1, areaSqm), unit: '㎡' };
    if (/철거|해체/.test(line.name)) return { qty: Math.max(1, areaSqm), unit: '㎡' };
    if (/창호/.test(line.name)) return { qty: Math.max(1, areaSqm), unit: '㎡' };
    if (/도배|장판/.test(line.name)) return { qty: Math.max(1, Math.round(pyung)), unit: '평' };
    return { qty: 1, unit: '식' };
  };

  const rows = lines.map((l, i) => {
    const { qty, unit: u } = qtyFor(l);
    const supply = Math.round(Number(l.amount) || 0) * 10000;
    const unitPrice = qty > 0 ? Math.round(supply / qty) : supply;
    return {
      no: i + 1,
      name: l.name,
      spec: l.desc || '',
      qty,
      unit: u,
      unitPrice,
      supply,
    };
  });

  const supplyTotal = Math.round(finiteOr0(calc?.clientPrice) * 10000);
  const vat = Math.round(supplyTotal * 0.1);

  return {
    title: '공사내역서 (점포철거비 지원금 제출용)',
    workName: `${placeOf(c)} 철거·원상복구 공사`,
    site: safeText(c?.location, '') || (clientSafeTitle(c) === '현장' ? '' : clientSafeTitle(c)),
    period: (() => {
      const start = c?.startDate || c?.dispatch?.date || '';
      if (!start) return '미정';
      // 라운드297: 없는 날짜(2월 30일)가 제출 서류에 원문 그대로 나가던 것
      if (!isISODate(start)) return '날짜 확인 필요';
      const sched = calendarSchedule(c, calc);
      return `${start} ~ ${addDaysISO(start, sched.calendarDays - 1)} (${periodDaysLabel(sched)})`;
    })(),
    applicant: {
      shopName: safeText(c?.subsidyApplicant?.shopName, '') || safeText(c?.clientName, ''),
      owner: safeText(c?.subsidyApplicant?.owner, ''),
      bizNo: safeText(c?.subsidyApplicant?.bizNo, ''),
      closeDate: safeText(c?.subsidyApplicant?.closeDate, ''),
      address: safeText(c?.subsidyApplicant?.address, '') || safeText(c?.location, ''),
      areaSqm: applicantAreaSqm > 0 ? applicantAreaSqm : areaSqm,
    },
    supplier: (() => {
      const saved = getSupplier();
      return {
        name: safeText(saved.name, '') || safeText(c?.businessName, ''),
        owner: safeText(saved.owner, ''),
        bizNo: safeText(saved.bizNo, ''),
        phone: safeText(saved.phone, ''),
        address: safeText(saved.address, ''),
      };
    })(),
    rows,
    totals: { supply: supplyTotal, vat, total: supplyTotal + vat },
    note: '지원금은 전자세금계산서의 공급가액 기준으로 지급되며 부가세는 지원되지 않습니다. 공사내역서·세금계산서·이체확인증의 금액이 서로 같아야 합니다.',
    photos: [
      '철거 전 6부위(바닥·벽·천장·복도·승강기·인접세대) 동일 각도 촬영',
      '철거 후 같은 자리·같은 각도 촬영',
      '자재·폐기물 내보내기 전후 사진',
    ],
    signNote: '위 공사내역이 사실임을 확인합니다. (시공업체 대표자 직인 또는 서명)',
  };
}

export function subsidySheetText(sheet) {
  const L = [];
  L.push(`[${sheet.title}]`);
  L.push(`공사명: ${sheet.workName}`);
  L.push(`공사장소: ${sheet.site}`);
  L.push(`공사기간: ${sheet.period}`);
  L.push('');
  L.push('■ 신청인(공급받는 자)');
  L.push(` 상호(점포명): ${sheet.applicant.shopName} / 대표자: ${sheet.applicant.owner || '(서명)'}`);
  L.push(` 사업자등록번호: ${sheet.applicant.bizNo || '(기재)'} / 폐업일: ${sheet.applicant.closeDate || '(기재)'}`);
  L.push(` 소재지: ${sheet.applicant.address}`);
  L.push(` 전용면적: ${sheet.applicant.areaSqm}㎡`);
  L.push('');
  L.push('■ 공급자(시공업체)');
  L.push(` 상호: ${sheet.supplier.name} / 대표자: ${sheet.supplier.owner || '(서명·직인)'}`);
  L.push(` 사업자등록번호: ${sheet.supplier.bizNo || '(기재)'} / 연락처: ${sheet.supplier.phone || '(기재)'}`);
  L.push('');
  L.push('■ 공사 세부 내역');
  L.push(' 연번 | 품명 | 규격 | 수량 | 단위 | 단가 | 공급가액');
  sheet.rows.forEach((r) => {
    L.push(` ${r.no} | ${r.name} | ${r.spec} | ${r.qty} | ${r.unit} | ${r.unitPrice.toLocaleString('ko-KR')} | ${r.supply.toLocaleString('ko-KR')}`);
  });
  L.push('');
  L.push(` 공급가액: ${sheet.totals.supply.toLocaleString('ko-KR')}원`);
  L.push(` 부가세(10%): ${sheet.totals.vat.toLocaleString('ko-KR')}원 (지원 대상 아님)`);
  L.push(` 총합계: ${sheet.totals.total.toLocaleString('ko-KR')}원`);
  L.push('');
  L.push(sheet.note);
  L.push('');
  L.push('■ 첨부 사진');
  sheet.photos.forEach((p) => L.push(` · ${p}`));
  L.push('');
  L.push(sheet.signNote);
  return L.join('\n');
}
