// 손님께 보여주기 모드 (라운드61) — 캡처·화면 노출 P1 해소.
// 내부 화면(원가·하한·안전선·목표가·남는 돈)을 손님 앞에서 그대로 보여주면
// 캡처 한 장으로 내부 숫자가 나간다. 이 모드는 손님 문서(buildQuote)에서
// 손님에게 보여도 되는 필드만 골라 새 객체로 만든다 — 내부 필드는 복사 자체를 안 한다.
import { buildQuote } from './docs.js';
import { clientDocForbidden } from './copyGuard.js';

// 라운드711: 손님 이름·상호·제외 사항 칸에 내부말을 적어 두면 보여주기
// 화면에 그대로 떴다. 금지어가 섞인 칸은 일반 문구로 바꾼다.
const safeField = (v, fallback) => {
  const t = String(v || '');
  return t && clientDocForbidden(t).length === 0 ? t : fallback;
};

export const SHOW_MODE_FORBIDDEN = [
  '원가', '하한', '안전선', '목표가', '남는 돈', '순익', '마진', '버퍼',
  '적자', '신호등', '내부', '예비비', 'floorPrice', 'safeFloor', 'netProfit',
  '손실', '남은돈', '실행가', '매입단가', '로스', '차익', '도급가', 'margin', 'profit',
  // 라운드722: copyGuard·docs와 동기화
  '최소선', '최저금액', '안전금액', '바닥금액', '방어'+'선', '남길 금액', '챙길 돈',
  '떼는 금액', '도급단가', '하도급', '구매단가', '실행예산', '직접비', '변동비',
  '투입비', '내부금액', 'BEP', 'kickback', 'cost',
  // 라운드733: copyGuard·docs와 동기화
  '방어금액', '바닥선', '최저한도', '간접비', '일반관리비', '공과잡비',
  '하청가', '하청금액', '하청단가', '도급금액', '외주단가', '페이백', '뒷거래',
  'contingency', 'overhead', '下限', '安全線', '最低線', '利潤',
  // 라운드743: copyGuard·docs와 동기화
  '투입금액', '실행금액', '외주비', '업체단가', '매입금액', '최저단가', '바닥단가',
  '안전가격', '최소한도', '양보선', '협상선', '남을금액', '챙길금액', '사장몫', '회사몫',
  '순수입', '흑자', '판관비', '제경비', '직접노무비', '간접재료비',
  'floorprice', 'ebitda', 'cogs', 'buffer', '成本', '利润', '底价', '毛利',
  // 라운드753: copyGuard·docs와 동기화
  '도매가', '납품가', '공급단가', '출고가', '공장도가', '대리점가', '외주가격',
  '업체금액', '업체가격', '협력사금액', '거래처금액', '구매비용', '투입단가',
  '내부기준', '내부가격', '네고선', '할인한도', '양보금액', '타협선', '사수금액',
  '한계선', '레드라인', 'redline', '이득금', '잉여금', '뒷장부', '다운계약',
  '현금가', 'costbasis', 'pnl', '原价', '批发价', '仕入',
  // 라운드763: copyGuard·docs와 동기화
  '납품금액', '도매금액', '도매단가', '출고단가', '대리점금액', '수입가',
  '구매액', '출하가', '본사가격', '총판가', '내부할인', '사내단가', '사내기준',
  '회사단가', '회사비용', '최소가격', '위험가격', '한계금액', '남을돈',
  '소개금액', '수수금액', '중개료', '비자금', '이중장부', '예정가격',
  '기초금액', '투찰금액', 'wholesale', 'commission', 'rebate', '进货价', '下請価格',
];

// 손님 문서에서 보여줄 것만 추린다. supplier 계좌·사업자번호도 화면에서는 뺀다
// (견적서 종이에는 들어가지만, 폰 화면 캡처로 계좌가 퍼지는 경로는 막는다).
export function buildShowModel(c, calc, design, waste) {
  const doc = buildQuote(c, calc, design, waste);
  const lines = (doc.lines || [])
    .filter((l) => l && l.name)
    // 라운드73: 견적 줄 설명은 desc에 있는데 detail만 읽어 화면에서 사라졌다.
    .map((l) => ({ name: safeField(l.name, '공사 항목'), detail: safeField(l.desc || l.detail || '', ''), amount: Number(l.amount) || 0 }));
  return {
    title: safeField(doc.title, '현장 견적'),
    client: safeField(doc.client, ''),
    site: safeField(doc.site, ''),
    size: safeField(doc.size, '규모 미정'),
    summary: safeField(doc.summary || '', ''),
    lines,
    excluded: Array.isArray(doc.excluded) ? doc.excluded.map((x) => safeField(x, '별도 협의')).filter(Boolean) : [],
    // 라운드137 문서 일관성: 견적서·복사 글에 있는 지원금 분리 표시와 특약이
    // 보여주기 화면에만 빠져 손님이 다른 조건으로 읽던 것을 맞춘다.
    subsidyLines: Array.isArray(doc.subsidyLines) ? doc.subsidyLines.map((x) => safeField(String(x), '')).filter(Boolean) : [],
    clauses: Array.isArray(doc.clauses) ? doc.clauses.map((x) => safeField(String(x), '')).filter(Boolean) : [],
    periodText: safeField(doc.periodText, ''),
    paymentText: safeField(doc.paymentText, ''),
    validUntil: doc.validUntil || '',
    vatIncluded: !!doc.vatIncluded,
    vatNote: safeField(doc.vatNote, ''),
    total: Number(doc.total) || 0,
    subtotal: Number(doc.subtotal) || 0,
    vat: Number(doc.vat) || 0,
    supplierName: safeField(doc.supplier?.name || '', ''),
    supplierPhone: safeField(doc.supplier?.phone || '', ''),
    // 게이트 (라운드66 P0-4): 확정 합계처럼 캡처되는 경로를 막는다.
    // 라운드743: 견적서 확정 판정(finalQuoteReady)과 같은 판정을 쓴다 —
    // 최종 표시가 없거나 규모 추정·공종 미정·석면·제외 항목·정합 미확인이
    // 남아 있으면 가견적으로 표시한다.
    isPrelim: doc.isFinalQuote !== true,
    prelimReasons: Array.isArray(doc.finalBlockers) ? doc.finalBlockers : [],
  };
}

// 보여주기 모델 전체를 문자열로 펴서 금지어가 섞였는지 검사한다 (테스트용).
// 라운드763: 안전선반·로스앤젤레스·신호등 앞·목표가방 같은 정상 말이
// 부분 문자열만으로 누출로 잡히지 않게 copyGuard와 같은 예외를 둔다.
const LEAK_EXCEPTIONS = {
  '안전선': /안전선(?!반)/,
  '로스': /로스(?!앤젤레스|쿨)/,
  '신호등': /신호등(?!앞|사거리|건너|에서|교차로)/,
  '목표가': /목표가(?!방)/,
};
export function showModelLeaks(model) {
  const text = JSON.stringify(model || {});
  return SHOW_MODE_FORBIDDEN.filter((w) => (LEAK_EXCEPTIONS[w] ? LEAK_EXCEPTIONS[w].test(text) : text.includes(w)));
}
