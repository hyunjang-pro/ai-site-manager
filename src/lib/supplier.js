// 우리 시공업체 정보 — 한 번 저장하면 다음 현장 서류에 자동으로 채운다 (이 브라우저에만 저장)
const KEY = 'aiSiteManager.supplier';
export const EMPTY_SUPPLIER = { name: '', owner: '', bizNo: '', phone: '', address: '', account: '' };

export function getSupplier() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...EMPTY_SUPPLIER };
    const parsed = JSON.parse(raw);
    // 라운드249: 깨진 저장값(숫자·배열·숫자 필드)이 문서 생성에서
    // trim 오류로 화면을 죽이지 않게 문자열 필드만 받아들인다.
    const out = { ...EMPTY_SUPPLIER };
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      for (const k of Object.keys(EMPTY_SUPPLIER)) {
        if (typeof parsed[k] === 'string') out[k] = parsed[k];
        else if (typeof parsed[k] === 'number' && Number.isFinite(parsed[k])) out[k] = String(parsed[k]);
      }
    }
    return out;
  } catch (e) {
    return { ...EMPTY_SUPPLIER };
  }
}

export function saveSupplier(info) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...EMPTY_SUPPLIER, ...info }));
    return true;
  } catch (e) {
    return false;
  }
}

// 업체 정보 검증 (라운드144) — 사업자번호 한 자리 오타가 견적서·지원금 내역서에
// 그대로 실려 반려·신뢰 하락으로 이어지던 것을 저장 전에 알려 준다. 막지는 않는다
// (부모님이 번호를 모르면 저장을 못 하는 막다른 길이 되므로 경고만 한다).
export function bizNoChecksumOk(value) {
  const d = String(value || '').replace(/\D/g, '');
  if (d.length !== 10) return false;
  const w = [1, 3, 7, 1, 3, 7, 1, 3, 5];
  let sum = 0;
  for (let i = 0; i < 9; i += 1) sum += Number(d[i]) * w[i];
  sum += Math.floor((Number(d[8]) * 5) / 10);
  return (10 - (sum % 10)) % 10 === Number(d[9]);
}

export function validateSupplier(info = {}) {
  const warnings = [];
  const biz = String(info.bizNo || '').trim();
  if (biz && !bizNoChecksumOk(biz)) {
    warnings.push({ field: 'bizNo', message: '사업자등록번호가 맞지 않는 것 같아요 — 10자리 숫자를 한 번 더 확인해 주세요. 이 번호가 견적서·지원금 내역서에 그대로 나갑니다.' });
  }
  const phone = String(info.phone || '').trim();
  const phoneDigits = phone.replace(/\D/g, '');
  if (phone && !(phoneDigits.length >= 9 && phoneDigits.length <= 11 && phoneDigits.startsWith('0'))) {
    warnings.push({ field: 'phone', message: '연락처 자릿수가 맞지 않는 것 같아요 — 손님 문자·견적서에 이 번호가 나갑니다.' });
  }
  const account = String(info.account || '').trim();
  if (account && account.replace(/\D/g, '').length < 8) {
    warnings.push({ field: 'account', message: '입금 계좌 숫자가 짧은 것 같아요 — 계좌번호를 한 번 더 확인해 주세요.' });
  }
  return warnings;
}
