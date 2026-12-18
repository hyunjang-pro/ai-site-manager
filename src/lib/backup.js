// 장부 백업 파일 (라운드62) — 공급자 비밀 정보 분리.
// 백업 파일이 카톡·메일로 새면 손님 정보뿐 아니라 계좌·사업자번호·API 키까지
// 같이 나간다. 백업에는 API 키와 공급자 계좌·사업자번호를 넣지 않는다.
// (그 값들은 이 폰 설정에만 있고, 새 폰에서는 직접 다시 넣는다.)
// 라운드131: 비밀값은 settings.apiKey만이 아니다 — 현장 안 지원금 신청자
// 사업자번호(cases[].subsidyApplicant.bizNo)처럼 장부 깊숙이 들어 있는 값도
// 백업에 그대로 실려 나갔다. 안내 문구는 "사업자번호는 넣지 않았습니다"였으므로
// 키 이름 기준으로 재귀 제거해 문구와 실제 파일을 일치시킨다.
const SECRET_KEYS = new Set(['apiKey', 'account', 'bizNo']);
function stripSecrets(value) {
  if (Array.isArray(value)) return value.map(stripSecrets);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (SECRET_KEYS.has(k)) continue;
      out[k] = stripSecrets(v);
    }
    return out;
  }
  return value;
}

export function buildBackup(state, supplier = {}) {
  const safe = stripSecrets(JSON.parse(JSON.stringify(state || {})));
  const sup = supplier && typeof supplier === 'object' ? supplier : {};
  safe.supplierPublic = {
    name: sup.name || '',
    owner: sup.owner || '',
    phone: sup.phone || '',
    address: sup.address || '',
  };
  safe.backupMeta = {
    exportedAt: new Date().toISOString(),
    secretsExcluded: ['settings.apiKey', 'supplier.account', 'supplier.bizNo', 'cases[].subsidyApplicant.bizNo'],
    note: 'AI 키·입금 계좌·사업자번호(지원금 신청자 포함)는 백업에 넣지 않았습니다. 새 폰에서 직접 다시 넣어 주세요.',
  };
  return safe;
}

// 라운드72 평문 경고: 백업 파일은 암호가 걸려 있지 않다. AI 키·계좌·
// 사업자번호는 빼지만 손님 이름·전화·주소·금액은 그대로 들어 있다.
export const BACKUP_PLAINTEXT_WARNING =
  '이 파일에는 암호가 없습니다. 손님 이름·전화번호·주소와 현장 금액이 그대로 들어 있으니, 카톡·메일로 다른 사람에게 보내지 마세요. AI 키·입금 계좌·사업자번호는 파일에 넣지 않았습니다.';

export function backupHasSecrets(backup) {
  const text = JSON.stringify(backup || {});
  return /"apiKey"\s*:\s*"[^"]+"/.test(text)
    || /"account"\s*:\s*"[^"]+"/.test(text)
    || /"bizNo"\s*:\s*"[^"]+"/.test(text);
}

// 불러오기: 백업의 공개 업체 정보만 적용하고, 이 폰에 저장된 계좌·사업자번호는 지우지 않는다.
export function supplierFromBackup(backup, current = {}) {
  const pub = backup?.supplierPublic;
  if (!pub || typeof pub !== 'object') return null;
  return {
    ...current,
    name: pub.name || current.name || '',
    owner: pub.owner || current.owner || '',
    phone: pub.phone || current.phone || '',
    address: pub.address || current.address || '',
  };
}
