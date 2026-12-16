// 장부 백업 파일 (라운드62) — 공급자 비밀 정보 분리.
// 백업 파일이 카톡·메일로 새면 손님 정보뿐 아니라 계좌·사업자번호·API 키까지
// 같이 나간다. 백업에는 API 키와 공급자 계좌·사업자번호를 넣지 않는다.
// (그 값들은 이 폰 설정에만 있고, 새 폰에서는 직접 다시 넣는다.)
export function buildBackup(state, supplier = {}) {
  const safe = JSON.parse(JSON.stringify(state || {}));
  if (safe.settings) delete safe.settings.apiKey;
  const sup = supplier && typeof supplier === 'object' ? supplier : {};
  safe.supplierPublic = {
    name: sup.name || '',
    owner: sup.owner || '',
    phone: sup.phone || '',
    address: sup.address || '',
  };
  safe.backupMeta = {
    exportedAt: new Date().toISOString(),
    secretsExcluded: ['settings.apiKey', 'supplier.account', 'supplier.bizNo'],
    note: 'AI 키·입금 계좌·사업자번호는 백업에 넣지 않았습니다. 새 폰 설정에서 직접 넣어 주세요.',
  };
  return safe;
}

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
