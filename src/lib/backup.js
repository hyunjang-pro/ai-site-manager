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

// 라운드534: 키 이름이 달라도 비밀값은 백업에 실리지 않게 넓힌다.
const SECRET_KEYS = new Set(['apiKey', 'geminiKey', 'account', 'bizNo', 'pin', 'password', 'token', 'secret']);
// 라운드562: 키 이름 변형(geminiApiKey·api_key·accessToken·accountNo·bizNumber·
// pinCode)이 정확 일치 검사를 빠져나가 백업에 실렸다. 정규화한 이름으로 패턴 판정한다.
function isSecretKey(k) {
  if (SECRET_KEYS.has(k)) return true;
  const n = String(k).toLowerCase().replace(/[_-]/g, '');
  // 라운드664: apiKeyValue·credential·privateKey·accountNumber·juminNo 같은
  // 변형이 접미사 검사를 빠져나가 백업에 실렸다 — 포함 기준으로 넓힌다.
  // 라운드691: 한국어 키(계좌번호·사업자번호·주민번호·비밀번호·인증키)와
  // acctNo·businessRegistrationNumber·authKey·sessionId·otp 같은 변형이
  // 빠져나가 백업에 실렸다.
  // 라운드723: 사업자등록번호·개인키·api키·보안카드번호와 authCode·passcode·
  // acctNumber·businessRegNumber·corpRegNo·encryptionKey 등이 빠져나갔다.
  if (/(계좌|사업자|주민|비밀번호|인증키|비밀키|개인키|보안카드|인증번호|공동인증서|api키)/i.test(String(k))) return true;
  if (/(apikey|geminikey|accesstoken|refreshtoken|authtoken|password|passwd|passcode|secret|credential|privatekey|encryptionkey|masterkey|pincode|pinnumber|account|bankbook|bankno|acct|bizno|biznumber|bizreg|businessreg|businessnumber|businessregistration|registrationno|corpno|corpreg|vatno|taxnumber|taxid|residentno|residentnumber|jumin|authkey|authcode|accesskey|sessionid|cookie|bearer|verificationcode|smscode|otpcode)/.test(n)) return true;
  // pin·pwd·jwt·rrn·otp 같은 짧은 이름은 토큰 단위로만 본다 —
  // 'shipping'의 pin 부분일치 오탐 방지 (라운드723).
  const tokens = String(k).replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  // 'key' 토큰은 keyLog(열쇠 기록)까지 지워 버려 넣지 않는다 — apiKey·
  // encryptionKey 등 실제 비밀키는 위 포함 패턴이 잡는다.
  return tokens.some((t) => ['pin', 'pwd', 'jwt', 'rrn', 'otp', 'ssn', 'token', 'auth'].includes(t))
    || n === 'key'
    || /(ssnno|ssnnumber)$/.test(n); // businessName의 ssn 오탐 방지
}
function stripSecrets(value) {
  if (Array.isArray(value)) return value.map(stripSecrets);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (isSecretKey(k)) continue;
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
  // 라운드723: 제거(stripSecrets)와 검사가 어긋나면 새 변형이 검사를 통과해
  // 나간다 — 같은 isSecretKey 판정으로 재귀 검사한다. 숫자 값 비밀(pin 123)도
  // 걸리고, shipping 같은 부분일치 오탐은 없다. 빈 값·배열·객체 자체는
  // 비밀이 아니므로 값까지 내려가 본다 (backupMeta.secretsExcluded 오탐 방지).
  const walk = (value) => {
    if (Array.isArray(value)) return value.some(walk);
    if (!value || typeof value !== 'object') return false;
    return Object.entries(value).some(([k, v]) => {
      if (isSecretKey(k) && ((typeof v === 'string' && v.trim() !== '') || (typeof v === 'number' && Number.isFinite(v) && v !== 0))) return true;
      return walk(v);
    });
  };
  return walk(backup || {});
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

// 라운드277: 파일 통째 교체 불러오기에서 설정이 정화 없이 그대로 들어가
// 소개비 999%·깨진 단가표·문자열 아닌 지역명이 세션 내내 살아 있었다
// (앱을 다시 켜면 loadState가 고치지만 그 전까지 금액이 틀어진다).
// 알려진 설정만, 안전한 모양으로만 받는다. API 키는 받지 않는다.
export function sanitizeImportedSettings(raw, current = {}) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const str = (v, fallback, max = 60) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : fallback);
  return {
    ...current,
    region: str(s.region, current.region || '안동', 20),
    businessName: str(s.businessName, current.businessName || ''),
    agencyFeeRate: s.agencyFeeRate !== undefined ? normalizeAgencyFeeRate(s.agencyFeeRate) : (current.agencyFeeRate ?? 10),
    useAi: typeof s.useAi === 'boolean' ? s.useAi : !!current.useAi,
    rates: s.rates && typeof s.rates === 'object' ? mergeRates(DEFAULT_RATES, s.rates) : (current.rates || mergeRates(DEFAULT_RATES, {})),
    apiKey: current.apiKey || '',
  };
}

export function sanitizeDeletedCases(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const x of raw) {
    const rawId = typeof x === 'string' ? x : (x && typeof x === 'object' ? x.id : '');
    const id = typeof rawId === 'string' ? rawId.trim() : '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const at = x && typeof x === 'object' && typeof x.at === 'string' && /^\d{4}-\d{2}-\d{2}/.test(x.at) ? x.at.slice(0, 10) : '';
    out.push({ id, at });
  }
  return out.slice(-200);
}
