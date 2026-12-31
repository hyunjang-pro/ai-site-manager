// 전수 26차 축2 회귀: 저장·병합·백업 — 게이트 해제 부활·선택 존중·
// 빈맵/빈목록 삭제·절단 우선순위·백업 가림 변형·hasMoney 사각·삭제기록.
import assert from 'node:assert';
import { buildBackup, backupHasSecrets, redactSecretsInText, mergeDeletedCases, sanitizeDeletedCases } from '../src/lib/backup.js';
import { analyzeMerge, applyMerge, caseMoneySummary, purgeTombstoned } from '../src/lib/merge.js';
import { sanitizeStoredCase, saveStateDetailed } from '../src/lib/storage.js';
import { STORAGE_KEY } from '../src/lib/constants.js';
import { paidOf } from '../src/lib/payments.js';
import { detectExternalChange, stateFingerprint } from '../src/lib/storageSync.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n += 1; };
const M = (cur, inc, choices = {}, opts = {}) => applyMerge([cur], [inc], choices, opts)[0];
const FULL_GATES = (deposit) => ({ deposit, midPaid: false, strip: false, primer: false, dry: false, demo: false, water: false, gas: false, measure: false, separate: false, plan: false, evidence: false, donePhoto: false, defect: false, balancePaid: false,
  lift: { notice: false, protect: false, neighbor: false, ladder: false },
  waterproof: { startedAt: '', checks: { level: false, h24: false, beforeDrain: false }, belowOk: false } });

// 1. 게이트 해제 부활 — 전부 해제·같은 날·시각 보존·명시 선택
{
  const cur = { id: 'c1', title: 'A', updatedAt: '2026-12-20', gates: FULL_GATES(false) };
  const inc = { id: 'c1', title: 'B', updatedAt: '2026-12-20', gates: FULL_GATES(true) };
  inc.gates.lift.notice = true; inc.gates.waterproof.checks.level = true; inc.gates.waterproof.belowOk = true;
  const m = M(cur, inc);
  ok(m.gates.deposit === false && m.gates.lift.notice === false
    && m.gates.waterproof.checks.level === false && m.gates.waterproof.belowOk === false,
  '전부 해제 게이트 같은 날 유지');
  ok(M({ id: 'c1', title: 'A', gates: FULL_GATES(false) }, inc).gates.deposit === false,
    '전부 해제 게이트 시각 없음 유지');
  // 정화 updatedAt 시각 보존 → 같은 날 최신 파일 선택 존중
  const curS = sanitizeStoredCase({ id: 'c1', title: 'A', trade: 'demolition', updatedAt: '2026-12-20', gates: FULL_GATES(true) });
  curS.updatedAt = '2026-12-20T06:00:00.000Z';
  const incS = sanitizeStoredCase({ id: 'c1', title: 'B', trade: 'demolition', updatedAt: '2026-12-20T07:00:00.000Z', gates: FULL_GATES(false) });
  ok(incS.updatedAt === '2026-12-20T07:00:00.000Z', '정화 updatedAt 시각 보존');
  ok(M(curS, incS, { c1: 'incoming' }).gates.deposit === false, '파일 선택 게이트 해제 유지');
  ok(M(incS, curS, {}).gates.deposit === false, '기본 선택 게이트 해제 유지');
  // 서로 다른 게이트만 켠 정화본 합집합은 기존대로 (라운드661)
  const a = sanitizeStoredCase({ id: 'c1', title: 'A', trade: 'demolition', gates: { deposit: true } });
  const b = sanitizeStoredCase({ id: 'c1', title: 'B', trade: 'demolition', gates: { strip: true } });
  const merged = M(a, b);
  ok(merged.gates.deposit && merged.gates.strip, '서로 다른 게이트 합집합 유지');
}

// 2. unionDone 선택 존중 — 임금·반품액·같은 날 지급 해제·사유 문구
{
  const cur = { id: 'c1', title: 'A', crewLog: [{ id: 'w1', date: '2026-12-01', role: '철거공', count: 1, wageMan: 25, paid: true, updatedAt: '2026-12-10' }] };
  const inc = { id: 'c1', title: 'B', crewLog: [{ id: 'w1', date: '2026-12-01', role: '철거공', count: 1, wageMan: 22, paid: true, updatedAt: '2026-12-20' }] };
  ok(M(cur, inc).crewLog[0].wageMan === 25, 'crew 임금 고른 쪽 유지');
  ok(M(cur, inc, { c1: 'incoming' }).crewLog[0].wageMan === 22, 'crew 임금 다른 쪽 선택 유지');
  const reason = analyzeMerge([cur], [inc]).conflicts[0].reasons.map((r) => r.label).join(' ');
  ok(reason.includes('인부 임금') && reason.includes('고른 쪽 금액이 남습니다'), '임금 정정 사유 문구 일치');
  const rCur = { id: 'c1', title: 'A', materialReturns: [{ id: 'm1', date: '2026-12-01', item: '타일', amountMan: 30, done: true, updatedAt: '2026-12-10' }] };
  const rInc = { id: 'c1', title: 'B', materialReturns: [{ id: 'm1', date: '2026-12-01', item: '타일', amountMan: 10, done: true, updatedAt: '2026-12-20' }] };
  ok(M(rCur, rInc).materialReturns[0].amountMan === 30, '반품 금액 고른 쪽 유지');
  const off = { id: 'c1', title: 'A', crewLog: [{ id: 'w1', date: '2026-12-01', role: '철거공', count: 1, wageMan: 25, paid: false, updatedAt: '2026-12-20' }] };
  const on = { id: 'c1', title: 'B', crewLog: [{ id: 'w1', date: '2026-12-01', role: '철거공', count: 1, wageMan: 25, paid: true, paidDate: '2026-12-20' }] };
  ok(M(off, on).crewLog[0].paid === false, '같은 날 지급 해제 유지');
  // 시각 없는 완료 표시는 기존대로 살린다
  const kept = M({ id: 'c1', title: 'A', defectLog: [{ id: 'd1', date: '2026-12-01', text: '줄눈', done: false }] },
    { id: 'c1', title: 'B', defectLog: [{ id: 'd1', date: '2026-12-01', text: '줄눈', done: true, doneDate: '2026-12-02' }] });
  ok(kept.defectLog[0].done === true, '시각 없는 완료 표시 보존');
}

// 3. 한 본 복사본 — 최신 해제가 OR로 되살아나지 않음
{
  const c = sanitizeStoredCase({ id: 'c1', title: 'x', trade: 'demolition', crewLog: [
    { id: 'w1', date: '2026-12-01', role: '철거공', count: 1, wageMan: 25, paid: true, paidDate: '2026-12-02', updatedAt: '2026-12-02' },
    { id: 'w1', date: '2026-12-01', role: '철거공', count: 1, wageMan: 25, paid: false, updatedAt: '2026-12-20' }] });
  ok(c.crewLog.length === 1 && c.crewLog[0].paid === false && !c.crewLog[0].paidDate, '복사본 최신 지급 해제 유지');
  const c2 = sanitizeStoredCase({ id: 'c1', title: 'x', trade: 'demolition', defectLog: [
    { id: 'd1', date: '2026-12-01', text: '줄눈', done: true, doneDate: '2026-12-02', updatedAt: '2026-12-02' },
    { id: 'd1', date: '2026-12-01', text: '줄눈', done: false, updatedAt: '2026-12-20' }] });
  ok(c2.defectLog.length === 1 && c2.defectLog[0].done === false, '복사본 최신 하자 해제 유지');
}

// 4. 빈맵·빈목록·스칼라 지움·배열형 해제·evidence 형태
{
  const cur = { id: 'c1', title: 'A', updatedAt: '2026-12-20', negotiation: { proposal: '', finalMan: '' }, waste: { actualCost: 0 }, dispatch: { dayPay: '' }, calledPrice: '', customClientPrice: '' };
  const inc = { id: 'c1', title: 'B', updatedAt: '2026-12-01', negotiation: { proposal: 480, finalMan: 460 }, waste: { actualCost: 30 }, dispatch: { dayPay: 22 }, calledPrice: '500', customClientPrice: '510' };
  const m = M(cur, inc);
  ok(!m.negotiation.proposal && !m.negotiation.finalMan && !m.waste.actualCost
    && !m.dispatch.dayPay && !m.calledPrice && !m.customClientPrice, '스칼라 지움 유지');
  // 칸 자체가 없으면 기존대로 채운다 (라운드772)
  const filled = M({ id: 'c1', title: 'A' },
    { id: 'c1', title: 'B', negotiation: { proposal: 480 }, waste: { actualCost: 30 }, dispatch: { dayPay: 22 } });
  ok(filled.negotiation.proposal === 480 && filled.waste.actualCost === 30
    && filled.dispatch.dayPay === 22, '없는 칸은 다른 쪽 값으로 채움');
  const sat = M({ id: 'c1', title: 'A', updatedAt: '2026-12-20', satisfaction: { score: 0, reviewDone: false }, thanksSentDate: '' },
    { id: 'c1', title: 'B', updatedAt: '2026-12-01', satisfaction: { score: 5, reviewDone: true }, thanksSentDate: '2026-12-02' });
  ok(!(sat.satisfaction.score > 0) && !sat.thanksSentDate, '만족도·감사문자 지움 유지');
  const emptyMaps = M({ id: 'c1', title: 'A', finishChecks: {}, orderChecks: {}, evidence: {}, safetyChecks: {}, lineEdits: {}, surveyAmounts: {} },
    { id: 'c1', title: 'B', finishChecks: { cleaning: { done: true } }, orderChecks: { tile: { done: true } }, evidence: { floor: true }, safetyChecks: { ppe: { done: true } }, lineEdits: { tile: { amount: 999 } }, surveyAmounts: { bath: 999 } });
  ok(!emptyMaps.finishChecks.cleaning?.done && !emptyMaps.orderChecks.tile?.done
    && !emptyMaps.evidence.floor && !emptyMaps.safetyChecks.ppe?.done
    && !emptyMaps.lineEdits.tile && !emptyMaps.surveyAmounts.bath, '빈맵 전부 해제 유지');
  const emptyLists = M({ id: 'c1', title: 'A', customChecklist: [], crew: [], extraWorks: [], demolition: { items: [] }, design: { details: [] } },
    { id: 'c1', title: 'B', customChecklist: [{ id: 'k1', label: '확인' }], crew: [{ id: 'cr1', role: '철거공', people: 2, days: 1 }], extraWorks: ['몰딩'], demolition: { items: [{ id: 'tile' }] }, design: { details: [{ id: 'd1', label: '상세' }] } });
  ok(emptyLists.customChecklist.length === 0 && emptyLists.crew.length === 0
    && emptyLists.extraWorks.length === 0 && emptyLists.demolition.items.length === 0
    && emptyLists.design.details.length === 0, '빈목록 삭제 유지');
  // 정화본 기본값 빈 목록은 합집합 유지 (라운드571)
  const a = sanitizeStoredCase({ id: 'c1', title: 'A', trade: 'demolition' });
  const b = sanitizeStoredCase({ id: 'c1', title: 'B', trade: 'demolition', crew: [{ id: 'cr1', role: '철거공', people: 2, days: 1 }], customChecklist: [{ id: 'cc1', label: '관리실 신고' }] });
  const unioned = M(a, b);
  ok(unioned.crew.length === 1 && unioned.customChecklist.length === 1, '정화본 빈 목록 합집합 유지');
  const arrOff = M({ id: 'c1', title: 'A', safetyChecks: [{ id: 'ppe', done: false }], finishChecks: [{ id: 'cleaning', done: false }], orderChecks: [{ id: 'tile', done: false }] },
    { id: 'c1', title: 'B', safetyChecks: { ppe: { done: true } }, finishChecks: { cleaning: { done: true } }, orderChecks: { tile: { done: true } } });
  ok(!arrOff.safetyChecks.ppe?.done && !arrOff.finishChecks.cleaning?.done
    && !arrOff.orderChecks.tile?.done, '배열형 명시 해제 유지');
  for (const val of [{ done: false }, 'false', 0]) {
    ok(M({ id: 'c1', title: 'A', evidence: { floor: val } },
      { id: 'c1', title: 'B', evidence: { floor: true } }).evidence.floor === false,
    `evidence 해제 형태 ${JSON.stringify(val)}`);
  }
  ok(paidOf(M({ id: 'c1', title: 'A', paymentsLog: [{ id: 'p1', amount: 100, date: '2026-12-01' }] },
    { id: 'c1', title: 'B', paymentsLog: [{ id: 'p1', amount: 50, date: '2026-12-01' }] },
    { c1: 'Incoming' })) === 50, 'choices 대소문자 변형 존중');
}

// 5. 절단 우선순위 — 미해결·최종판·큰 입금·합의줄·사진
{
  const crew = [{ id: 'unpaid', date: '2026-01-01', role: '철거공', count: 1, wageMan: 25, paid: false },
    ...Array.from({ length: 300 }, (_, i) => ({ id: `w${i}`, date: '2026-12-01', role: '철거공', count: 1, wageMan: 25, paid: true }))];
  ok(sanitizeStoredCase({ id: 'c1', title: 'x', trade: 'demolition', crewLog: crew })
    .crewLog.some((x) => x.id === 'unpaid'), '미지급 인부기록 우선 보존');
  const defect = [{ id: 'pending', date: '2026-01-01', text: '하자', done: false },
    ...Array.from({ length: 300 }, (_, i) => ({ id: `d${i}`, date: '2026-12-01', text: '하자', done: true }))];
  ok(sanitizeStoredCase({ id: 'c1', title: 'x', trade: 'demolition', defectLog: defect })
    .defectLog.some((x) => x.id === 'pending'), '미완료 하자기록 우선 보존');
  const equip = [{ id: 'out', date: '2026-01-01', item: '집게차', returned: false },
    ...Array.from({ length: 300 }, (_, i) => ({ id: `e${i}`, date: '2026-12-01', item: '장비', returned: true }))];
  ok(sanitizeStoredCase({ id: 'c1', title: 'x', trade: 'demolition', equipmentLog: equip })
    .equipmentLog.some((x) => x.id === 'out'), '미반납 장비기록 우선 보존');
  const versions = [{ id: 'final', finalPrice: 500, finalQuote: true, sentAt: '2026-01-01' },
    ...Array.from({ length: 200 }, (_, i) => ({ id: `v${i}`, finalPrice: 400, sentAt: '2026-12-01' }))];
  ok(sanitizeStoredCase({ id: 'c1', title: 'x', trade: 'demolition', quoteVersions: versions })
    .quoteVersions.some((v) => v.id === 'final'), '최종 견적판 우선 보존');
  const cap = sanitizeStoredCase({ id: 'c1', title: 'x', trade: 'demolition', extraLines: [
    { id: 'unagreed', name: '미합의', amount: 10000, agreed: false },
    { id: 'agreed', name: '합의', amount: 500, clientDelta: 500, agreed: true }] });
  ok(cap.extraLines.find((x) => x.id === 'agreed').amount === 500, '합의줄 합계 상한 우선');
  const pays = [{ id: 'big', amount: 500, date: '2026-01-01', memo: '계약금' },
    ...Array.from({ length: 1000 }, (_, i) => ({ id: `p${i}`, amount: 1, date: '2026-12-01', memo: '입금' }))];
  ok(sanitizeStoredCase({ id: 'c1', title: 'x', trade: 'demolition', paymentsLog: pays })
    .paymentsLog.some((p) => p.id === 'big'), '큰 계약금 절단 우선 보존');
  const mkLines = (from, to) => Array.from({ length: to - from }, (_, i) => ({ id: `e${from + i}`, name: `합의${from + i}`, amount: 1, clientDelta: 1, agreed: true }));
  const mergedLines = M({ id: 'c1', title: 'A', extraLines: mkLines(0, 150) },
    { id: 'c1', title: 'B', extraLines: mkLines(150, 250) });
  ok(sanitizeStoredCase({ ...mergedLines, trade: 'demolition' }).extraLines.length === 250,
    '병합 후 합의줄 절단 없음');
  const photos = Array.from({ length: 301 }, (_, i) => ({ id: `ph${i}`, name: i === 0 ? '시공전' : `사진${i}`, dataUrl: 'data:image/png;base64,AAAA' }));
  ok(sanitizeStoredCase({ id: 'c1', title: 'x', trade: 'demolition', photos })
    .photos.some((p) => p.id === 'ph0'), '시공전 사진 우선 보존');
}

// 6. 백업 가림 — 구분자·표지·형태·키이름·getter·NFC 충돌
{
  const leak = (s, needle) => !redactSecretsInText(s).includes(needle)
    && backupHasSecrets({ note: s }) === true;
  const fakeRrn = ['9', '00101', ' ', '1', '234567'].join('');
  const b64secret = Buffer.from('계좌번호 110-123-456789').toString('base64');
  const cases = [
    ['계좌번호 110/1234/567890', '110/1234'], ['계좌번호 110_1234_567890', '110_1234'],
    ['계좌번호 110–1234–567890', '110–1234'], ['카드 1234/5678/9012/3456', '1234/5678'],
    ['카드번호 3782 822463 10005', '3782'], [`주민번호 ${fakeRrn}`, fakeRrn.slice(0, 6)],
    ['사업자번호 123/45/67890', '123/45'], ['여권번호 M12345678', 'M12345678'],
    ['운전면허번호 12-34-567890-12', '567890'],
    ['hf_abcdefghijklmnopqrstuvwxyz0123456789', 'hf_abc'],
    ['eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3AAAA', 'eyJhbGci'],
    ['-----BEGIN ' + 'PRIVATE' + ' KEY----- MIIEvQIBADANBg== -----END ' + 'PRIVATE' + ' KEY-----', 'MIIEvQ'],
    ['https://x.test/?pwd=abcd1234efgh', 'abcd1234'],
    ['data:image/png;base64,계좌번호 110-123-456789', '110-123'],
    [`data:image/png;base64,${b64secret}`, b64secret.slice(0, 12)],
    ['계좌번호(국민)110-1234-567890', '110-1234'],
    ['입금하실 곳 110-1234-567890 국민', '110-1234'],
    ['계.좌.번.호 110-1234-567890', '110-1234'],
    ['ａｐｉｋｅｙ＝abcd1234efgh5678', 'abcd1234'],
    ['비밀번호는 사천오백육십', '사천오백'],
    ['378282246310005', '378282246310005'],
    ['계좌번호 110－1234－567890', '110－1234'],
  ];
  ok(cases.every(([s, needle]) => leak(s, needle)), '백업 가림 변형 전부');
  ok(redactSecretsInText('data:image/png;base64,iVBORw0KGgo=') === 'data:image/png;base64,iVBORw0KGgo=',
    '사진 dataUrl 면제 유지');
  ok(redactSecretsInText('비밀번호는 안 적음') === '비밀번호는 안 적음', '서술 오탐 방지');
  ok(redactSecretsInText('전화 010-1234-5678 금액 500만원') === '전화 010-1234-5678 금액 500만원',
    '전화·금액 유지');
  const secretKeys = ['session', 'securityCode', 'routingNumber', 'swiftCode', 'driverLicense',
    'licenseNumber', 'private', 'encryption', 'refresh', 'cardExpiry'];
  ok(secretKeys.every((k) => buildBackup({ cases: [{ id: 'c1', [k]: 'VAL123456789' }] }, {})
    .cases[0][k] === undefined), '비밀 키이름 변형 제거');
  const normalKeys = ['accountantName', 'secretaryName', 'tokenCount'];
  ok(normalKeys.every((k) => buildBackup({ cases: [{ id: 'c1', [k]: '홍길동' }] }, {})
    .cases[0][k] === '홍길동'), '정상 키이름 오탐 없음');
  const evil = { cases: [{ id: 'c1' }] };
  Object.defineProperty(evil, 'boom', { enumerable: true, get() { throw new Error('boom'); } });
  ok(buildBackup(evil, {}).cases.length === 1, 'getter 오염에서 백업 안 죽음');
  ok(backupHasSecrets(evil) === false, 'getter 오염에서 검사 안 죽음');
  const nfd = '현장'.normalize('NFD');
  const collision = buildBackup({ cases: [{ id: 'c1', '현장': '첫째', [nfd]: '둘째' }] }, {}).cases[0];
  ok(Object.values(collision).includes('첫째') && Object.values(collision).includes('둘째'),
    'NFC/NFD 키 충돌 소실 없음');
}

// 7. 삭제기록 — 객체맵·같은 날짜 재삭제·날짜 없는 표시 속 최신 보존
{
  const mapMerged = mergeDeletedCases({ cOld: '2026-12-01' }, { cNew: '2026-12-19' }, []);
  ok(mapMerged.some((x) => x.id === 'cOld') && mapMerged.some((x) => x.id === 'cNew'),
    '삭제기록 객체맵 병합');
  const dateless = Array.from({ length: 2000 }, (_, i) => ({ id: `d${i}`, at: '' }));
  ok(sanitizeDeletedCases([...dateless, { id: 'recent', at: '2026-12-19' }])
    .some((x) => x.id === 'recent'), '최신 삭제기록 보존');
  const prev = Array.from({ length: 2000 }, (_, i) => ({ id: i === 0 ? 'cX' : `d${i}`, at: '2026-01-01' }));
  const reDeleted = mergeDeletedCases(prev, [{ id: 'cX', at: '2026-01-01' }, { id: 'dNew', at: '2026-12-19' }], []);
  ok(reDeleted.some((x) => x.id === 'cX') && reDeleted.some((x) => x.id === 'dNew'),
    '같은 날짜 재삭제 보존');
  const tombs = [...Array.from({ length: 2000 }, (_, i) => ({ list: 'paymentsLog', id: `p${i}`, at: '' })),
    { list: 'paymentsLog', id: 'pRecent', at: '2026-12-19' }];
  ok((sanitizeStoredCase({ id: 'c1', title: 'x', trade: 'demolition', deletedRecords: tombs })
    .deletedRecords || []).some((x) => x.id === 'pRecent'), '최신 기록삭제표시 보존');
}

// 8. hasMoney 사각·같은 날 재생성·날짜 재기록
{
  const rows = [
    { id: 'c1', evidence: { floor: true, wall: true } },
    { id: 'c1', subsidyCheck: { days: true, rent: true, usage: true, company: true, closed: true, once: true } },
    { id: 'c1', clientName: '홍길동', location: '안동', contractDate: '2026-12-01', startDate: '2026-12-20' },
    { id: 'c1', finalQuote: true, quoteIssuedAt: '2026-12-01' },
    { id: 'c1', bathroom: { mode: 'fixtureOnly', methodAnswered: true } },
    { id: 'c1', dispatch: { date: '2026-12-20', meeting: '현장 앞' } },
  ];
  ok(rows.every((c) => caseMoneySummary(c).recordCount > 0
    && analyzeMerge([], [c], { deletedHere: [{ id: 'c1', at: '2026-12-01' }] })
      .suppressedDeleted.length === 0), 'hasMoney 사각 삭제 전파 차단');
  const recreated = analyzeMerge([], [{ id: 'c1', title: '재생성', createdAt: '2026-12-20' }],
    { deletedHere: [{ id: 'c1', at: '2026-12-20T09:00:00+09:00' }] });
  ok(recreated.suppressedDeleted.length === 0 && recreated.added.length === 1,
    '같은 날 재생성 억제 안 함');
  ok(purgeTombstoned({ id: 'c1', contactLog: [{ id: 'ct1', date: '2026-12-20', kind: '전화', memo: '다시 연락' }],
    deletedRecords: [{ list: 'contactLog', id: 'ct1', at: '2026-12-01' }] }).contactLog.length === 1,
  '연락 재기록 날짜만 유지');
  ok(purgeTombstoned({ id: 'c1', crewLog: [{ id: 'w1', date: '2026-12-20', role: '철거공', wageMan: 25 }],
    deletedRecords: [{ list: 'crewLog', id: 'w1', at: '2026-12-01' }] }).crewLog.length === 1,
  '인부 재기록 날짜만 유지');
}

// 9. 외부 변경 지문·저장 실패 백업 보존
{
  const deep = (v) => { let o = v; for (let i = 0; i < 90; i += 1) o = { a: o }; return o; };
  ok(detectExternalChange(JSON.stringify({ cases: [{ id: 'c1', title: 'A', survey: deep(2) }] }),
    { cases: [{ id: 'c1', title: 'A', survey: deep(1) }] }) !== null, '깊은 중첩 외부 변경 감지');
  ok(detectExternalChange(JSON.stringify({ cases: [{ id: 'c2', title: 'B' }, { id: 'c1', title: 'A' }] }),
    { cases: [{ id: 'c1', title: 'A' }, { id: 'c2', title: 'B' }] }) === null,
  '현장 순서만 다르면 충돌 아님');
  ok(stateFingerprint({ cases: [{ id: 'c1', x: -0 }] })
    !== stateFingerprint({ cases: [{ id: 'c1', x: 0 }] }), '지문 -0/0 구분');
  const prev = JSON.stringify({ cases: [{ id: 'c1', title: '이전본' }], settings: {} });
  const oldBackup = JSON.stringify({ cases: [{ id: 'c1', title: '옛백업' }], settings: {} });
  const store = new Map([[STORAGE_KEY, prev], [`${STORAGE_KEY}.backup`, oldBackup]]);
  const quota = prev.length * 2 + 50;
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, removeItem: (k) => store.delete(k),
    setItem: (k, v) => { const total = [...store.entries()].reduce((sum, [kk, vv]) => sum + (kk === k ? 0 : vv.length), 0) + String(v).length;
      if (total > quota) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; } store.set(k, String(v)); } };
  const r = saveStateDetailed({ cases: [{ id: 'c1', title: '새본', notes: 'x'.repeat(5000) }], settings: {} });
  ok(r.ok === false
    && JSON.parse(store.get(`${STORAGE_KEY}.backup`)).cases[0].title === '옛백업'
    && JSON.parse(store.get(STORAGE_KEY)).cases[0].title === '이전본',
  '저장 실패 시 옛 백업 보존');
  delete globalThis.localStorage;
}

console.log(`round782-v472 ${n} checks ok`);
