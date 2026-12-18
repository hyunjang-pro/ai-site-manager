// 손님께 보여주기 모드 (라운드61) — 캡처·화면 노출 P1 해소.
// 내부 화면(원가·하한·안전선·목표가·남는 돈)을 손님 앞에서 그대로 보여주면
// 캡처 한 장으로 내부 숫자가 나간다. 이 모드는 손님 문서(buildQuote)에서
// 손님에게 보여도 되는 필드만 골라 새 객체로 만든다 — 내부 필드는 복사 자체를 안 한다.
import { buildQuote } from './docs.js';

export const SHOW_MODE_FORBIDDEN = [
  '원가', '하한', '안전선', '목표가', '남는 돈', '순익', '마진', '버퍼',
  '적자', '신호등', '내부', '예비비', 'floorPrice', 'safeFloor', 'netProfit',
];

// 손님 문서에서 보여줄 것만 추린다. supplier 계좌·사업자번호도 화면에서는 뺀다
// (견적서 종이에는 들어가지만, 폰 화면 캡처로 계좌가 퍼지는 경로는 막는다).
export function buildShowModel(c, calc, design, waste) {
  const doc = buildQuote(c, calc, design, waste);
  const lines = (doc.lines || [])
    .filter((l) => l && l.name)
    // 라운드73: 견적 줄 설명은 desc에 있는데 detail만 읽어 화면에서 사라졌다.
    .map((l) => ({ name: String(l.name), detail: String(l.desc || l.detail || ''), amount: Number(l.amount) || 0 }));
  return {
    title: doc.title,
    client: doc.client,
    site: doc.site,
    size: doc.size,
    summary: doc.summary || '',
    lines,
    excluded: Array.isArray(doc.excluded) ? doc.excluded.map(String) : [],
    // 라운드137 문서 일관성: 견적서·복사 글에 있는 지원금 분리 표시와 특약이
    // 보여주기 화면에만 빠져 손님이 다른 조건으로 읽던 것을 맞춘다.
    subsidyLines: Array.isArray(doc.subsidyLines) ? doc.subsidyLines.map(String) : [],
    clauses: Array.isArray(doc.clauses) ? doc.clauses.map(String) : [],
    periodText: doc.periodText,
    paymentText: doc.paymentText,
    validUntil: doc.validUntil || '',
    vatIncluded: !!doc.vatIncluded,
    vatNote: doc.vatNote,
    total: Number(doc.total) || 0,
    subtotal: Number(doc.subtotal) || 0,
    vat: Number(doc.vat) || 0,
    supplierName: doc.supplier?.name || '',
    supplierPhone: doc.supplier?.phone || '',
    // 게이트 (라운드66 P0-4): 단계와 무관하게 식별 미완·규모 미정·하한 아래면
    // 가견적으로 표시한다. 확정 합계처럼 캡처되는 경로를 막는다.
    isPrelim: c?.stage === 'prelim' || calc?.identifyComplete === false
      || calc?.sizeUnknown === true || calc?.belowFloor === true,
    prelimReasons: [
      ...(calc?.identifyComplete === false ? ['현장 확인이 아직 끝나지 않았어요'] : []),
      ...(calc?.sizeUnknown === true ? ['공사 규모가 아직 정해지지 않았어요'] : []),
    ],
  };
}

// 보여주기 모델 전체를 문자열로 펴서 금지어가 섞였는지 검사한다 (테스트용).
export function showModelLeaks(model) {
  const text = JSON.stringify(model || {});
  return SHOW_MODE_FORBIDDEN.filter((w) => text.includes(w));
}
