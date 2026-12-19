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
  const raw = typeof v === 'string' ? v
    : (typeof v === 'number' && Number.isFinite(v) ? String(v) : '');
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
  // 라운드772: api.key·pass word·인증 키·비밀 번호처럼 구분자·공백이 낀
  // 키 이름이 정규화를 빠져나갔다 — 영숫자·한글만 남기고 본다.
  const n = String(k).toLowerCase().replace(/[^a-z0-9가-힣]/g, '');
  // 라운드664: apiKeyValue·credential·privateKey·accountNumber·juminNo 같은
  // 변형이 접미사 검사를 빠져나가 백업에 실렸다 — 포함 기준으로 넓힌다.
  // 라운드691: 한국어 키(계좌번호·사업자번호·주민번호·비밀번호·인증키)와
  // acctNo·businessRegistrationNumber·authKey·sessionId·otp 같은 변형이
  // 빠져나가 백업에 실렸다.
  // 라운드723: 사업자등록번호·개인키·api키·보안카드번호와 authCode·passcode·
  // acctNumber·businessRegNumber·corpRegNo·encryptionKey 등이 빠져나갔다.
  if (/(계좌|사업자|주민|비밀번호|인증키|비밀키|개인키|보안카드|인증번호|공동인증서|api키|여권)/i.test(n)) return true;
  // 라운드772: cardNumber·creditCard·cvv·iban·passportNo가 빠져나갔다.
  if (/(apikey|geminikey|accesstoken|refreshtoken|authtoken|password|passwd|passcode|secret|credential|privatekey|encryptionkey|masterkey|pincode|pinnumber|account|bankbook|bankno|acct|bizno|biznumber|bizreg|businessreg|businessnumber|businessregistration|registrationno|corpno|corpreg|vatno|taxnumber|taxid|residentno|residentnumber|jumin|authkey|authcode|accesskey|sessionid|cookie|bearer|verificationcode|smscode|otpcode|cardnumber|cardno|creditcard|cvv|cvc|iban|passport)/.test(n)) return true;
  // pin·pwd·jwt·rrn·otp 같은 짧은 이름은 토큰 단위로만 본다 —
  // 'shipping'의 pin 부분일치 오탐 방지 (라운드723).
  const tokens = String(k).replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  // 'key' 토큰은 keyLog(열쇠 기록)까지 지워 버려 넣지 않는다 — apiKey·
  // encryptionKey 등 실제 비밀키는 위 포함 패턴이 잡는다.
  return tokens.some((t) => ['pin', 'pwd', 'jwt', 'rrn', 'otp', 'ssn', 'token', 'auth'].includes(t))
    || n === 'key'
    || /(ssnno|ssnnumber)$/.test(n); // businessName의 ssn 오탐 방지
}
// 라운드732: 비밀값은 키 이름만이 아니라 노트·메모 속 문장으로도 들어온다
// ("계좌 110-…로 보내세요", "현관 비밀번호 1234"). 키 제거만으로는 그대로
// 백업 파일에 실렸다. 표지가 붙은 값·알려진 키 형태·주민/사업자/카드 번호
// 형태를 문장 안에서 가리고, 검사(backupHasSecrets)도 같은 판정을 쓴다.
// 손님 전화번호·금액·날짜는 백업에 남는 것이 안내 문구와 같으므로 건드리지 않는다.
const REDACTED = '[백업에서 지움]';
export function redactSecretsInText(text) {
  if (typeof text !== 'string' || !text) return text;
  // 라운드772: 'data:text/plain,계좌번호 …'처럼 data: 접두만 붙이면 가림을
  // 통째로 우회했다 — 실제 사진 등 base64 본문만 면제한다.
  if (/^data:[^,]*;base64,/i.test(text)) return text; // 사진 본문 — 패턴 오탐 방지
  // 라운드772: 제로폭 문자를 키 중간에 끼우면(AIza\u200bSy…) 패턴이 안 맞았다.
  // 지운 사본으로 판정하고, 비밀값이 없을 때만 원문을 그대로 돌려준다.
  const original = text;
  let s = text.replace(/[\u200B-\u200D\uFEFF]/g, '');
  // 알려진 키 형태
  s = s.replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, REDACTED)
    .replace(/\bsk-(?:proj-)?[0-9A-Za-z_-]{16,}\b/g, REDACTED)
    .replace(/\bghp_[0-9A-Za-z]{20,}\b/g, REDACTED)
    .replace(/\bgithub_pat_[0-9A-Za-z_]{20,}\b/g, REDACTED)
    .replace(/\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g, REDACTED)
    .replace(/\bAKIA[0-9A-Z]{16}\b/g, REDACTED)
    .replace(/\bBearer\s+[0-9A-Za-z._-]{10,}/gi, `Bearer ${REDACTED}`)
    // 라운드772: URL 쿼리(?api_key=…)에 실린 키가 그대로 나갔다.
    .replace(/([?&](?:api[_-]?key|access[_-]?token|auth[_-]?token|token|secret|password|passwd|auth|key)=)[^\s&#]+/gi,
      `$1${REDACTED}`);
  // 번호 형태 자체가 비밀인 것
  // 라운드762: 공백으로 띄어 쓴 카드·사업자 번호와 전각 숫자가 그대로 나갔다.
  // 라운드772: 점으로 구분한 카드(1234.5678.…)·사업자(123.45.67890) 번호도 나갔다.
  s = s.replace(/\b\d{6}[-.][1-4]\d{6}\b/g, REDACTED) // 주민등록번호 형태
    .replace(/\b\d{3}[-. ]\d{2}[-. ]\d{5}\b/g, REDACTED) // 사업자등록번호 형태
    .replace(/\b\d{4}[-. ]\d{4}[-. ]\d{4}[-. ]\d{4}\b/g, REDACTED) // 카드번호 형태
    .replace(/[０-９]{4}[-. ][０-９]{4}[-. ][０-９]{4}[-. ][０-９]{4}/g, REDACTED);
  // 표지 + 숫자값 (계좌·사업자·주민·카드·보안카드·인증번호) — 공백 그룹 포함
  // 라운드772: 표지와 번호 사이에 은행명(국민은행·국민)이 끼거나 표지 자체를
  // 띄어 쓰면(계 좌 번 호) 빠져나갔다. 표지는 글자 사이 공백을 허용하고,
  // 은행명 한 토막은 건너뛴 뒤 번호를 가린다.
  const labelRe = /(계\s*좌\s*(?:번\s*호)?|입\s*금\s*계\s*좌|통\s*장\s*(?:번\s*호)?|사\s*업\s*자\s*(?:등\s*록)?\s*번\s*호|주\s*민\s*(?:등\s*록)?\s*번\s*호|카\s*드\s*(?:번\s*호)?|보\s*안\s*카\s*드\s*(?:번\s*호)?|인\s*증\s*번\s*호|공\s*동\s*인\s*증\s*서|여\s*권\s*(?:번\s*호)?)/;
  s = s.replace(new RegExp(`${labelRe.source}\\s*(?:은|는|이|가|:|：|=)?\\s*(?:[가-힣]{2,10}(?:은행|뱅크)?\\s+)?(?:[\\d０-９]{2,6}[-. ][\\d０-９]{2,6}(?:[-. ][\\d０-９]{2,6}){0,3}|[\\d０-９][\\d０-９-.]{3,}[\\d０-９])`, 'g'),
    (m, label) => `${label.replace(/\s+/g, '')} ${REDACTED}`);
  // 표지 + 토큰값 (비밀번호·키·토큰) — '비밀번호는 안 적음' 같은 한국어
  // 서술은 값이 아니므로 가리지 않는다.
  s = s.replace(/(비\s*밀\s*번\s*호|비번|패스워드|pass\s*word|passwd|passcode|api[\s._-]*key|api키|인\s*증\s*키|개\s*인\s*키|비\s*밀\s*키|토큰|token|secret|otp)\s*(?:은|는|이|가|:|：|=)?\s*([^\s,;)\]]+)/gi,
    (m, label, value) => {
      const v = String(value).replace(/[.!?]+$/, '');
      if (!v || v === REDACTED || /^[가-힣]+$/.test(v)) return m;
      if (!/\d/.test(v) && v.length < 6) return m;
      return `${label.replace(/\s+/g, '')} ${REDACTED}`;
    });
  // 제로폭만 있고 비밀값이 없으면 원문 그대로 (검사 오탐 방지)
  return s === original.replace(/[\u200B-\u200D\uFEFF]/g, '') ? original : s;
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
    out = value.map((v) => stripSecrets(v, depth + 1, path));
  } else {
    out = {};
    for (const [k, v] of Object.entries(value)) {
      // 라운드772: 키 이름 자체가 비밀값(AIza…를 키로 쓴 경우)이면 항목째 뺀다.
      if (isSecretKey(k) || DANGEROUS_KEYS.has(k) || hasSecretText(k)) continue;
      out[k.normalize('NFC')] = stripSecrets(v, depth + 1, path);
    }
  }
  path.delete(value);
  return out;
}

export function buildBackup(state, supplier = {}) {
  const safe = stripSecrets(state && typeof state === 'object' ? state : {});
  const sup = supplier && typeof supplier === 'object' ? supplier : {};
  const pub = (v) => (typeof v === 'string' ? redactSecretsInText(v) : '');
  safe.supplierPublic = {
    name: pub(sup.name),
    owner: pub(sup.owner),
    phone: pub(sup.phone),
    address: pub(sup.address),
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
  const found = (Array.isArray(v) ? v : Object.values(v)).some((x) => hasSecretValue(x, depth + 1, path));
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
    if (Array.isArray(value)) { stack.push(...value); continue; }
    for (const [k, v] of Object.entries(value)) {
      if (!isSecretKey(k) && hasSecretText(k)) return true; // 라운드772 키 이름 자체가 비밀값 (secretsExcluded 같은 이름 오탐 제외)
      // 라운드772: pin:[1234]처럼 배열·객체에 감싼 비밀값이 검사를 빠져나갔다.
      // 단 backupMeta.secretsExcluded(뺀 항목 이름 목록)는 값이 아니다.
      if (isSecretKey(k) && k !== 'secretsExcluded' && hasSecretValue(v)) return true;
      stack.push(v);
    }
  }
  return false;
}

// 불러오기: 백업의 공개 업체 정보만 적용하고, 이 폰에 저장된 계좌·사업자번호는 지우지 않는다.
export function supplierFromBackup(backup, current = {}) {
  const pub = backup?.supplierPublic;
  if (!pub || typeof pub !== 'object' || Array.isArray(pub)) return null;
  // 라운드762: 객체·배열·불리언 공개 정보가 그대로 들어가 화면에 찍혔다.
  const str = (v, fallback) => (typeof v === 'string' && v.trim()
    ? redactSecretsInText(v.normalize('NFC').trim())
    : (typeof v === 'number' && Number.isFinite(v) ? String(v) : (fallback || '')));
  return {
    ...current,
    name: str(pub.name, current.name),
    owner: str(pub.owner, current.owner),
    phone: str(pub.phone, current.phone),
    address: str(pub.address, current.address),
  };
}

// 라운드277: 파일 통째 교체 불러오기에서 설정이 정화 없이 그대로 들어가
// 소개비 999%·깨진 단가표·문자열 아닌 지역명이 세션 내내 살아 있었다
// (앱을 다시 켜면 loadState가 고치지만 그 전까지 금액이 틀어진다).
// 알려진 설정만, 안전한 모양으로만 받는다. API 키는 받지 않는다.
export function sanitizeImportedSettings(raw, current = {}) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const str = (v, fallback, max = 60) => (typeof v === 'string' && v.trim() ? v.normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '').trim().slice(0, max) : fallback);
  return {
    ...current,
    region: str(s.region, current.region || '안동', 20),
    businessName: str(s.businessName, current.businessName || ''),
    // 라운드732: 불리언·배열 소개비(true→1%·[5]→5%)가 그대로 들어갔다.
    agencyFeeRate: s.agencyFeeRate !== undefined && (typeof s.agencyFeeRate === 'number' || typeof s.agencyFeeRate === 'string')
      ? normalizeAgencyFeeRate(typeof s.agencyFeeRate === 'string' ? s.agencyFeeRate.trim().replace(/%$/, '') : s.agencyFeeRate)
      : (current.agencyFeeRate ?? 10),
    useAi: typeof s.useAi === 'boolean' ? s.useAi
      : (s.useAi === 'true' || s.useAi === 1 ? true : (s.useAi === 'false' || s.useAi === 0 ? false : !!current.useAi)),
    rates: s.rates && typeof s.rates === 'object' ? mergeRates(DEFAULT_RATES, s.rates) : (current.rates || mergeRates(DEFAULT_RATES, {})),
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
  const kor = s.match(/^(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일/);
  if (kor) return normalizeISODate(`${kor[1]}-${kor[2]}-${kor[3]}`);
  const iso = normalizeISODate(s);
  if (iso && /^\d{4}[.\/-]\d{1,2}[.\/-]\d{1,2}$/.test(s)) return iso;
  const t = Date.parse(s);
  return Number.isFinite(t) && /T|:/.test(s) ? new Date(t).toISOString() : iso;
};
const deletedTsOf = (at) => {
  if (!at) return null;
  const t = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(at) ? `${at}T00:00:00+09:00` : at);
  return Number.isFinite(t) ? t : null;
};
export function sanitizeDeletedCases(raw) {
  const rows = Array.isArray(raw) ? raw
    : (raw && typeof raw === 'object'
      ? Object.entries(raw).map(([k, v]) => (v && typeof v === 'object' ? { id: k, ...v } : { id: k, at: typeof v === 'string' ? v : '' }))
      : []);
  const byId = new Map();
  for (const x of rows) {
    const rawId = typeof x === 'string' || typeof x === 'number' ? x : (x && typeof x === 'object' ? x.id : '');
    // 라운드742·762: 숫자·표기 변형 id 삭제 기록이 버려져 지운 현장이 되살아났다.
    const id = canonId(rawId);
    if (!id) continue;
    const rawAt = x && typeof x === 'object' ? (x.at ?? x.deletedAt) : '';
    const at = deletedAtOf(rawAt); // 점 표기·없는 날짜·epoch 정리
    const prev = byId.get(id);
    if (!prev) { byId.set(id, { id, at }); continue; }
    // 다시 지운 기록은 최신 날짜로 갱신하고 뒤로 옮긴다 (상한 절단에서 먼저 안 버려지게)
    if (at && (deletedTsOf(at) ?? -Infinity) > (deletedTsOf(prev.at) ?? -Infinity)) { byId.delete(id); byId.set(id, { id, at }); }
  }
  const out = [...byId.values()];
  if (out.length <= DELETED_CASES_CAP) return out;
  // 라운드742: 날짜 없는 삭제 표시는 언제 지웠는지 몰라 먼저 버리지 않는다.
  const keep = new Set([...out]
    .sort((a, b) => (deletedTsOf(a.at) ?? Infinity) - (deletedTsOf(b.at) ?? Infinity))
    .slice(-DELETED_CASES_CAP));
  return out.filter((x) => keep.has(x));
}

// 라운드772: 병합 핸들러가 [...이전, ...새것]에서 첫 등장만 남기고 뒤에서
// 자르면, 다시 지운 현장(cX)과 새 삭제가 상한 절단으로 함께 잊혀 지운
// 현장이 되살아났다. 병합은 이 함수로 한다 — 재삭제는 최신 날짜로 갱신돼
// 뒤로 가고, 살아 있는 현장은 삭제 기록에서 빠진다.
// (App.jsx·SettingsModal의 인라인 식을 이걸로 바꿔야 실제 화면에 닿는다.)
export function mergeDeletedCases(previous, incoming, aliveIds) {
  const alive = new Set([...(aliveIds || [])].map((id) => canonId(id)).filter(Boolean));
  const rows = [...(Array.isArray(previous) ? previous : []), ...(Array.isArray(incoming) ? incoming : [])];
  return sanitizeDeletedCases(rows).filter((x) => !alive.has(x.id));
}
