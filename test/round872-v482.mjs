// 전수 35차 저장·병합 축 회귀: 사원·환자·쿠폰류 번호와 생체 print·
// pass/code 단독 칸, 영문 is 표지·pin 단독·*key·개인번호 메모,
// 만족 메모·직접계획 enabled·추론 장소 채움, 비기본 비율·단가표 등
// 기록 판정, 서/표/부/접수 접미사와 현장/손님 접두 목록명,
// 끝냈음·ok/done 완료 표기와 실측완료 단계·미납 수금·원상복구 공종.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText } from '../src/lib/backup.js';
import { applyMerge, caseMoneySummary, canonRecordList } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { DEFAULT_RATES, cloneRates } from '../src/lib/rates.js';
import { paidOf } from '../src/lib/payments.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const M = (cur, inc, choices = {}, opts = {}) => applyMerge([cur], [inc], choices, opts)[0];
const OLD = '2026-12-01'; const NEW = '2026-12-10';

// 1. 개인·가치 번호/식별자, 생체 print, pass/code 단독 칸 일반화
{
  const secretKeys = ['employeeNumber', 'studentNumber', 'patientNumber',
    'couponNumber', 'voucherNumber', 'loyaltyNumber', 'pointsNumber',
    'mileageNumber', 'staffNumber', 'workerNumber', 'employeeId', 'patientId',
    'loyaltyId', 'palmId', 'veinId', 'voicePrint', 'facePrint', 'pass', 'code',
    '사원번호', '직원번호', '환자번호', '진료번호', '처방번호', '손바닥번호',
    '학번', '현관열쇠', '금고열쇠'];
  for (const k of secretKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'SECRETVALUE123' });
    ok(!JSON.stringify(bk).includes('SECRETVALUE123'), `비밀 키 제거 ${k}`);
    ok(backupHasSecrets({ [k]: 'SECRETVALUE123' }) === true, `비밀 키 검사 ${k}`);
  }
  const normalKeys = ['orderNumber', 'ticketNumber', 'invoiceNumber',
    'trackingNumber', 'customerNumber', 'clientNumber',
    '고객번호', '계약번호', '주문번호', '송장번호', '예약번호', '티켓번호',
    '거래번호', '접수번호', '신청번호', '등록번호'];
  for (const k of normalKeys) {
    const bk = buildBackup({ cases: [], settings: {}, [k]: 'NORMALVALUE' });
    ok(JSON.stringify(bk).includes('NORMALVALUE'), `정상 키 보존 ${k}`);
  }
}

// 2. 메모 표지 — 영문 is, pin 단독, *key, 개인번호 + 분류 표기 보존
{
  const secretTexts = ['password is 1234', 'password is hunter2', 'pin is 1234',
    'PIN: 1234', 'otp is 123456', 'token is abc123456', 'secret is abc123456',
    'passcode is 1234', 'wifi key 1234abcd', 'door key 1234', 'guest key 1234',
    'master key 1234', 'code: 1234', '사원번호 12345678', '환자번호 12345678',
    '진료번호 12345678', '현관열쇠 1234', '금고열쇠 1234', '열쇠 1234',
    '와이파이 키 1234abcd', 'employee number 12345678', 'patient number 12345678',
    'coupon number 12345678', 'gift card number 12345678'];
  for (const t of secretTexts) {
    const r = redactSecretsInText(t);
    ok(r !== t && r.includes('[백업에서 지움]'), `메모 비밀 가림: ${t} -> ${r}`);
  }
  const normalTexts = ['status code is 200', 'status code: 200', 'zip code is 12345',
    'error code is 500', 'source code is ready', 'dress code is casual',
    'public key abc123', 'primary key 1234', 'sort key name', '단축키 F5',
    'order number 12345678', 'ticket number 12345678',
    '계약번호 12345678', '고객번호 12345678', '상가 실측', '다락 정리'];
  for (const t of normalTexts) ok(redactSecretsInText(t) === t, `정상 메모 보존: ${t}`);
}

// 3. 만족 메모·문의일, 직접계획 enabled, 추론 장소 채움
{
  const cur = { id: 'c1', title: 'A', updatedAt: OLD,
    satisfaction: { score: 0, memo: '', askedDate: '', reviewAskedDate: '', reviewDone: false },
    customPlan: { enabled: false, people: '', days: '', wage: '', material: '', equip: '', waste: '' },
    placeInferred: '' };
  const inc = { id: 'c1', title: 'A', updatedAt: NEW,
    satisfaction: { score: 0, memo: '좋았음', askedDate: '2026-12-05', reviewAskedDate: '', reviewDone: false },
    customPlan: { enabled: true, people: 3, days: 2, wage: 20, material: 10, equip: 5, waste: 5 },
    placeInferred: 'commercial' };
  const m = M(cur, inc);
  ok(m.satisfaction.memo === '좋았음' && m.satisfaction.askedDate === '2026-12-05', '만족 메모·문의일 채움');
  ok(m.customPlan.enabled === true && m.customPlan.people === 3, '직접계획 켠 상태 채움');
  ok(m.placeInferred === 'commercial', '추론 장소 채움');
  const explicit = M(cur, inc, { c1: 'current' });
  ok(explicit.satisfaction.memo === '' && explicit.customPlan.enabled === false
    && explicit.placeInferred === '', '명시 선택 시 비움 존중');
  const newer = M({ ...cur, updatedAt: '2026-12-20' }, inc);
  ok(newer.satisfaction.memo === '' && newer.customPlan.enabled === false
    && newer.placeInferred === '', '더 최신인 고른 쪽 비움 존중');
}

// 4. 비기본 비율·단가표·표시만 있는 현장도 기록 있는 현장이다
{
  for (const o of [{ satisfaction: { askedDate: '2026-12-05' } },
    { paymentPlan: { deposit: 50, mid: 30, balance: 20 } },
    { agencyFeeRate: 5 }, { waste: { applyActual: true } },
    { demolition: { expectedDays: 3 } }, { asbestos: { usage: 'commercial' } },
    { asbestos: { ceiling: 'yes' } }, { subsidyApplicant: { areaSqm: 30 } },
    { unitPriceSnapshot: { buffer: 99 } }]) {
    const c = { id: 'c9', title: 'A', ...o };
    ok(caseMoneySummary(c).recordCount > 0, `기록 판정 ${JSON.stringify(o)}`);
    ok(applyMerge([c], [], {}, { deletedThere: [{ id: 'c9', at: NEW }] }).length === 1,
      `삭제 전파 차단 ${JSON.stringify(o)}`);
  }
  const shell = { id: 'c9', title: 'A', trade: 'demolition', region: '안동', sizeValue: 0,
    paymentPlan: { deposit: 30, mid: 40, balance: 30 }, agencyFeeRate: 10,
    waste: { applyActual: false }, demolition: { expectedDays: '' },
    asbestos: { usage: 'unknown', ceiling: 'unknown', roof: 'unknown' },
    subsidyApplicant: { areaSqm: '' }, satisfaction: { askedDate: '' },
    unitPriceSnapshot: cloneRates(DEFAULT_RATES) };
  ok(caseMoneySummary(shell).recordCount === 0, '기본값 껍데기 기록 없음');
  ok(applyMerge([shell], [], {}, { deletedThere: [{ id: 'c9', at: NEW }] }).length === 0,
    '기본값 빈 껍데기 삭제 전파 유지');
}

// 5. 삭제 표시 목록명 — 서/표/부/철/파일/처/접수/예약 접미사와 접두
{
  const lists = [['입금표', 'paymentsLog'], ['입금부', 'paymentsLog'],
    ['추가입금', 'paymentsLog'], ['견적서', 'quoteVersions'],
    ['연락처', 'contactLog'], ['손님연락', 'contactLog'],
    ['급여기록', 'crewLog'], ['급여대장', 'crewLog'], ['wageLog', 'crewLog'],
    ['salaryLog', 'crewLog'], ['payrollLog', 'crewLog'],
    ['moneyLog', 'paymentsLog'], ['cashLog', 'paymentsLog'],
    ['transferLog', 'paymentsLog'], ['workLog', 'extraWorks'],
    ['자재기록', 'stockLog'], ['자재재고기록', 'stockLog'],
    ['납품서', 'deliveryLog'], ['서류철', 'docLog'], ['사진파일', 'photos'],
    ['현장사진', 'photos'], ['민원접수', 'complaintLog'],
    ['하자접수', 'defectLog'], ['방문예약', 'visitLog'],
    ['추가작업', 'extraLines'], ['추가작업비', 'extraLines']];
  for (const [name, want] of lists) ok(canonRecordList(name) === want, `${name} -> ${want}`);
  const pay = { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }],
    deletedRecords: [{ list: '입금표', id: 'p1', at: NEW }] };
  ok(paidOf(M(pay, { id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100 }] })) === 0,
    '입금표 삭제 표시 적용');
  ok(sanitizeStoredCase(pay).paymentsLog.length === 0, '정화 입금표 삭제 표시 적용');
}

// 6. 정화 — 끝냈음·영문 완료 표기, 실측완료 단계, 미납 수금, 원상복구 공종
{
  for (const v of ['끝냈음', '마쳤음', '종료', '마무리', '받았어요', '완료했어요',
    '합의했어요', '응', 'ㅇㅇ', 'ok', 'OK', 'done', 'paid', 'agreed',
    'completed', 'checked']) {
    const c = sanitizeStoredCase({ id: 'c1', title: 'A',
      extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: v }],
      crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: v }] });
    ok(c.extraLines[0].agreed === true && c.crewLog[0].paid === true, `완료 표기 참 복구 ${v}`);
  }
  for (const v of ['아직', '안돼요', 'not yet', 'pending', 'unpaid', 'x', 'X', 'nope']) {
    const c = sanitizeStoredCase({ id: 'c1', title: 'A',
      extraLines: [{ id: 'e1', name: 'x', amount: 10, agreed: v }],
      crewLog: [{ id: 'cr1', name: '김', wageMan: 22, paid: v }] });
    ok(c.extraLines[0].agreed === false && c.crewLog[0].paid === false, `미완료 표기 거짓 복구 ${v}`);
  }
  const enums = [['stage', '실측완료', 'survey'], ['stage', '실측중', 'survey'],
    ['stage', '방문완료', 'survey'], ['stage', '답사예정', 'survey'],
    ['stage', '인수인계', 'closed'],
    ['collection', '중도금미납', 'balance_wait'], ['collection', '중도금대기', 'balance_wait'],
    ['collection', '잔금예정', 'balance_wait'], ['collection', '전액미납', 'balance_wait'],
    ['collection', '완납예정', 'balance_wait'], ['collection', '입금대기', 'deposit_wait'],
    ['trade', '상가원상복구', 'demolition'], ['trade', '카페원상복구작업', 'demolition'],
    ['trade', '장판', 'wallpaper'], ['trade', '싱크대', 'kitchen'],
    ['trade', '타일공사', 'tilewaterproof'], ['trade', '방수공사', 'tilewaterproof']];
  for (const [f, v, want] of enums) {
    ok(sanitizeStoredCase({ id: 'c1', title: 'A', [f]: v })[f] === want, `${f} 패턴 ${v} -> ${want}`);
  }
}

console.log(`round872 저장·병합 축 ${n}개 통과`);
