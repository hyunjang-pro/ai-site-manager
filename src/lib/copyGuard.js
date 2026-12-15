// 복사 직전 금지어 검사 — 손님·업체에게 나가는 글에 내부 계산 말이 섞이면 복사를 막는다.
// 석면 같은 안전·법규 문구는 금지어가 아니다. 지원금 내역서의 '단가'도 제출 서식이라 막지 않는다.
const FORBIDDEN = [
  ['원가', /원가/],
  ['마진', /마진/],
  ['순익', /순익/],
  ['남는 돈', /남는\s*돈/],
  ['예비비', /예비비|예비\s*비용/],
  ['소개비·알선료', /소개비|알선료|알선/],
  ['양중', /양중/],
  ['최소 반영·출동', /최소\s*(?:반영|출동|공사)/],
  ['하한', /하한/],
  ['로스율', /로스/],
  ['내부 단가', /청구\s*\d[\d,.]*\s*만\s*\/\s*일|내부\s*단가/],
  // 앱 사용 지시문이 손님 글에 새는 경로 (규모 미정 복합 문자 '포함 공종을 1단계에서 켜면…')
  ['내부 지시문', /\d단계에서|포함 공종을|켜면 정확해집니다|넣으면 정확해집니다|가산출/],
];

export function clientDocForbidden(text) {
  const t = String(text || '');
  return FORBIDDEN.filter(([, re]) => re.test(t)).map(([label]) => label);
}

export function copyGateForText(text) {
  const found = clientDocForbidden(text);
  return {
    ok: found.length === 0,
    missing: found.length
      ? [`보낼 글에 내부 말이 들어 있어 복사를 막았습니다: ${found.join(', ')}. 2단계 금액·추가 작업 이름을 고친 뒤 다시 복사하세요.`]
      : [],
    forbidden: found,
  };
}

// 업체 발주 글 정리 — 품명·규격·수량은 남기고 내부 계산식·로스율·D-day 표기만 걷어낸다.
export function sanitizeVendorText(text) {
  return String(text || '')
    .replace(/\s*\(\s*로스\s*\d+(?:\.\d+)?%\s*\)/g, '')
    .replace(/로스\s*\d+(?:\.\d+)?%/g, '')
    .replace(/\bD-(\d+)\b/g, (_, n) => (Number(n) === 1 ? '공사 전날' : `공사 ${n}일 전`))
    .replace(/\bD-day\b/gi, '공사 당일')
    .replace(/하차 방법 확인 필요/g, '하차 방법은 전화로 확인해 주세요')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}
