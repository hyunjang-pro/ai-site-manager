// 한국 시간(Asia/Seoul) 기준 날짜 계산 — 기기의 시간대가 UTC여도 '오늘'이 하루 밀리지 않게 한다.
// YYYY-MM-DD는 '달력 위의 날짜'로 다룬다. Date 객체로 바꿀 때 UTC 자정 기준으로 고정해서
// UTC/KST 차이 때문에 요일·날짜가 하루씩 어긋나는 일(예: 11/21 → 11/20(금))을 막는다.
export const KST_TZ = 'Asia/Seoul';

const ISO_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: KST_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

// YYYY-MM-DD (한국 시간 오늘)
export function kstToday() {
  return ISO_FMT.format(new Date());
}

// 임의 시각의 한국 날짜 (라운드243: 기록 날짜를 UTC로 찍으면 새벽 0~9시에 어제로 남는다)
export function kstDateOf(date) {
  const d = date instanceof Date ? date : new Date(date);
  return Number.isNaN(d.getTime()) ? kstToday() : ISO_FMT.format(d);
}

// 'YYYY-MM-DD' → UTC 자정 타임스탬프. 형식이 틀리거나 없는 날짜(2월 30일 등)면 null.
function parseISO(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const t = Date.UTC(y, mo - 1, d);
  const check = new Date(t);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null;
  return t;
}

function isoFromUTC(t) {
  const d = new Date(t);
  const y = d.getUTCFullYear();
  const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${mo}-${dd}`;
}

// YYYY-MM-DD 문자열에 일수를 더한다 (달력 기준)
export function addDaysISO(iso, days = 0) {
  const t = parseISO(iso);
  // 라운드309: 없는 날짜(2월 30일)를 그대로 돌려주면 종료일·유효기간으로
  // 문서에 나간다. 빈 값으로 돌려 '날짜 확인 필요' 경로를 타게 한다.
  if (t === null) return '';
  // 라운드263: 비유한·과대 일수가 'NaN-NaN-NaN'·연도 99999 종료일로 나가지 않게
  const d = Number(days);
  const safe = Number.isFinite(d) ? Math.min(3650, Math.max(-3650, Math.round(d))) : 0;
  return isoFromUTC(t + safe * 86400000);
}

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

// 11/22(토) 형태 — 문자·안내문에 쓰는 짧은 날짜
export function korDateLabel(iso) {
  const t = parseISO(iso);
  // 라운드284: 2월 30일 같은 없는 날짜가 문서·화면에 그대로 나갔다
  if (t === null) return /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) ? '날짜 확인 필요' : (iso || '');
  const d = new Date(t);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}(${WEEK[d.getUTCDay()]})`;
}

// 11/22 형태 — 요일 없이
export function korMonthDay(iso) {
  const t = parseISO(iso);
  if (t === null) return /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) ? '날짜 확인 필요' : (iso || '');
  const d = new Date(t);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

// 1~12 (계절 판단용)
export function korMonth(iso) {
  const t = parseISO(iso);
  if (t === null) return 0;
  return new Date(t).getUTCMonth() + 1;
}

// 0=일 ~ 6=토
export function korWeekday(iso) {
  const t = parseISO(iso);
  if (t === null) return -1;
  return new Date(t).getUTCDay();
}

// 라운드626·631: 백업·병합으로 온 날짜가 '2026.12.20'·'2026/12/20' 표기면
// 기록 정규화가 지워 입금일·하자일·약속일이 사라졌다. 점·슬래시 표기는
// ISO로 바꿔 읽고, 없는 날짜(2월 30일)는 빈 값으로 차단한다.
export function normalizeISODate(value) {
  const raw = String(value || '').trim();
  const m = raw.match(/^(\d{4})[.\/-](\d{1,2})[.\/-](\d{1,2})$/);
  const iso = m ? `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}` : raw.slice(0, 10);
  return parseISO(iso) !== null ? iso : '';
}

export function isISODate(value) {
  // 라운드284: 모양만 보면 2월 30일이 통과해 일정표 시작일이 됐다
  return parseISO(value) !== null;
}

// 공휴일 (라운드150) — 주말 경고만 있어 설·추석·대체공휴일에 작업일을 잡아도
// 아무 표시가 없었다. 2026·2027년 관공서 공휴일(월력요항 기준, 노동절·제헌절
// 포함). 임시공휴일은 지정될 때 이 표에 더한다.
const HOLIDAYS = {
  '2026-01-01': '신정', '2026-02-16': '설날 연휴', '2026-02-17': '설날', '2026-02-18': '설날 연휴',
  '2026-03-01': '삼일절', '2026-03-02': '대체공휴일(삼일절)', '2026-05-01': '노동절',
  '2026-05-05': '어린이날', '2026-05-24': '부처님오신날', '2026-05-25': '대체공휴일(부처님오신날)',
  '2026-06-03': '지방선거일', '2026-06-06': '현충일', '2026-07-17': '제헌절',
  '2026-08-15': '광복절', '2026-08-17': '대체공휴일(광복절)',
  '2026-09-24': '추석 연휴', '2026-09-25': '추석', '2026-09-26': '추석 연휴',
  '2026-10-03': '개천절', '2026-10-05': '대체공휴일(개천절)', '2026-10-09': '한글날',
  '2026-12-25': '성탄절',
  '2027-01-01': '신정', '2027-02-06': '설날 연휴', '2027-02-07': '설날', '2027-02-08': '설날 연휴',
  '2027-02-09': '대체공휴일(설날)', '2027-03-01': '삼일절', '2027-05-01': '노동절',
  '2027-05-03': '대체공휴일(노동절)', '2027-05-05': '어린이날', '2027-05-13': '부처님오신날',
  '2027-06-06': '현충일', '2027-07-17': '제헌절', '2027-07-19': '대체공휴일(제헌절)',
  '2027-08-15': '광복절', '2027-08-16': '대체공휴일(광복절)',
  '2027-09-14': '추석 연휴', '2027-09-15': '추석', '2027-09-16': '추석 연휴',
  '2027-10-03': '개천절', '2027-10-04': '대체공휴일(개천절)', '2027-10-09': '한글날',
  '2027-10-11': '대체공휴일(한글날)', '2027-12-25': '성탄절', '2027-12-27': '대체공휴일(성탄절)',
};

export function holidayName(iso) {
  return HOLIDAYS[String(iso || '')] || '';
}

// 저장 시각 표시 (라운드254) — 기기 시간대가 한국이 아니면 '저장됨' 시각이
// 실제 한국 시각과 달라 부모님이 방금 저장됐는지 헷갈렸다. 한국 날짜·시각으로
// 고정하고, 자정을 넘겨도 어제 저장인지 알 수 있게 날짜를 함께 보인다.
const TIME_FMT = new Intl.DateTimeFormat('ko-KR', {
  timeZone: KST_TZ, month: 'numeric', day: 'numeric',
  hour: 'numeric', minute: '2-digit', hour12: true,
});
export function kstSavedLabel(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return Number.isNaN(d.getTime()) ? '' : TIME_FMT.format(d);
}
