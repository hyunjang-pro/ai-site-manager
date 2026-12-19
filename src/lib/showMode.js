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
    size: doc.size,
    summary: safeField(doc.summary || '', ''),
    lines,
    excluded: Array.isArray(doc.excluded) ? doc.excluded.map((x) => safeField(x, '별도 협의')).filter(Boolean) : [],
    // 라운드137 문서 일관성: 견적서·복사 글에 있는 지원금 분리 표시와 특약이
    // 보여주기 화면에만 빠져 손님이 다른 조건으로 읽던 것을 맞춘다.
    subsidyLines: Array.isArray(doc.subsidyLines) ? doc.subsidyLines.map((x) => safeField(String(x), '')).filter(Boolean) : [],
    clauses: Array.isArray(doc.clauses) ? doc.clauses.map((x) => safeField(String(x), '')).filter(Boolean) : [],
    periodText: doc.periodText,
    paymentText: doc.paymentText,
    validUntil: doc.validUntil || '',
    vatIncluded: !!doc.vatIncluded,
    vatNote: doc.vatNote,
    total: Number(doc.total) || 0,
    subtotal: Number(doc.subtotal) || 0,
    vat: Number(doc.vat) || 0,
    supplierName: safeField(doc.supplier?.name || '', ''),
    supplierPhone: safeField(doc.supplier?.phone || '', ''),
    // 게이트 (라운드66 P0-4): 단계와 무관하게 식별 미완·규모 미정·하한 아래면
    // 가견적으로 표시한다. 확정 합계처럼 캡처되는 경로를 막는다.
    // 라운드733: 범위 확인 질문·유효기간 만료·지급 비율 불일치·줄 0원 severe가
    // 남아 있어도 확정처럼 캡처되던 경로를 가견적 표시로 막는다.
    isPrelim: c?.stage === 'prelim' || calc?.identifyComplete === false
      || calc?.sizeUnknown === true || calc?.belowFloor === true
      || !!c?.scopeCheck?.question
      || (!!doc.validUntil && doc.validUntil < new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10))
      || (calc?.planSum !== undefined && Math.abs(calc.planSum - 100) > 0.05)
      || calc?.planInvalid === true
      || !!(calc?.lineEditSevereWarnings?.length
        || (calc?.lineEditWarnings || []).some((w) => /0원으로|음수|극단적으로/.test(w))),
    prelimReasons: [
      ...(calc?.identifyComplete === false ? ['현장 확인이 아직 끝나지 않았어요'] : []),
      ...(calc?.sizeUnknown === true ? ['공사 규모가 아직 정해지지 않았어요'] : []),
      ...(c?.scopeCheck?.question ? ['공사 범위 확인이 아직 끝나지 않았어요'] : []),
      ...(doc.validUntil && doc.validUntil < new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)
        ? [`견적 유효기간(${doc.validUntil})이 지났어요`] : []),
      ...((calc?.planSum !== undefined && Math.abs(calc.planSum - 100) > 0.05) || calc?.planInvalid === true
        ? ['지급 비율 확인이 필요해요'] : []),
    ],
  };
}

// 보여주기 모델 전체를 문자열로 펴서 금지어가 섞였는지 검사한다 (테스트용).
export function showModelLeaks(model) {
  const text = JSON.stringify(model || {});
  return SHOW_MODE_FORBIDDEN.filter((w) => text.includes(w));
}
