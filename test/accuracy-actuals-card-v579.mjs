// 실측 자동 생성·단가 카드 설계 핀 (2026-12-25, 정확도 착수 15탄)
// - 완료 현장 기록(발송판·입금 원장·인부/폐기물 기록·퍼널 미러)에서
//   실측 초안이 도출되고, 수동값은 덮지 않으며, 원가 부분합은 완전할
//   때만 후보가 된다. 초안은 저장 패치가 아니다(확인 전 actuals 불변).
// - 기존 필드 재사용: actuals·identifyFunnel·settings.ratesConfirmed가
//   백업·병합·저장 정화를 그대로 타는지 고정한다.
// - 가격 계수·정책·대표 정의 무변경. 상세:
//   ~/workspace/ai-site-manager/accuracy-actuals-card-design-2026-12-25.md
import { deriveActualsDraft, RATE_CARD_CANDIDATES, ACTUALS_DRAFT_FIELDS } from '../src/lib/actualsCardShadow.js';
import { RATE_GUIDE_FIELDS, rateGuideStatus } from '../src/lib/rateGuide.js';
import { DEFAULT_RATES } from '../src/lib/rates.js';
import { buildBackup, backupHasSecrets } from '../src/lib/backup.js';
import { applyMerge } from '../src/lib/merge.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };

const completed = {
  id: 'case-done', title: '완료 현장', trade: 'demolition', stage: 'closed', collection: 'settled',
  quoteVersions: [{ id: 'q1', sent: true, finalQuote: true, finalPrice: 500, label: '최종' }],
  paymentsLog: [
    { id: 'p1', date: '2026-12-01', amount: 150, kind: 'deposit', memo: '계약금' },
    { id: 'p2', date: '2026-12-10', amount: 340, kind: 'balance', memo: '잔금' },
  ],
  extraLines: [{ id: 'e1', agreed: true, clientDelta: 20 }, { id: 'e2', agreed: false, clientDelta: 99 }],
  crewLog: [
    { id: 'c1', date: '2026-12-03', role: '기공', count: 2, wageMan: 22, paid: true },
    { id: 'c2', date: '2026-12-04', role: '조공', count: 1, wageMan: 17, paid: true },
  ],
  wasteLog: [{ id: 'w1', date: '2026-12-04', vehicle: '2.5톤', trips: 2, costMan: 140 }],
  survey: { wasteIncluded: true },
  demolition: { scopeConfirmed: true, durationKind: 'twoDay' },
  actuals: { identify: { waste: 'yes' } },
  identifyFunnel: { v: 2, axes: { scope: { status: 'guessed', at: '2026-12-01' } },
    snapshots: [{ identifyComplete: true, bypass: false, amountMan: 500, axes: { scope: 'guessed' } }] },
};

const d = deriveActualsDraft(completed);
ok(d.eligible === true, '완료 현장만 초안 대상');
ok(d.draft.sentMan?.value === 500 && d.draft.sentMan.confidence === 'high', '발송가=발송판에서 자동');
ok(d.draft.settledMan?.value === 490 && d.draft.settledMan.confidence === 'high', '정산 후보=입금 원장 합계(잔금 있음)');
ok(d.draft.contractMan?.value === 520, '계약 후보=발송가+합의 추가작업만(미합의 제외)');
ok(d.draft.days?.value === 2 && d.draft.crewDays?.value === 3, '일수·연인원=인부 기록에서 자동');
ok(d.draft.costMan?.value === 201 && d.costReference.complete === true, '원가 후보=인부 임금+폐기물 실비(완전할 때만)');
ok(d.needsConfirm.includes('settledMan') && d.needsConfirm.includes('contractMan')
  && !d.needsConfirm.includes('sentMan'), '정산·계약은 확인 필요, 발송가는 자동 확정');
ok(d.identifyQuestions.includes('scope') && d.identifyQuestions.includes('duration')
  && !d.identifyQuestions.includes('waste'), '식별 질문은 답한 축 중 미기록만');
ok(d.funnelJoin?.identifyComplete === true && d.funnelJoin.hasGuess === true
  && d.funnelJoin.sentAmountMan === 500, '퍼널 미러 조인(완료·추측·발송가)');
ok(completed.actuals.contractMan === undefined, '초안 도출이 actuals를 바꾸지 않음(자동 저장 아님)');

// 수동값 우선 — 손으로 적은 칸은 초안이 덮지 않는다
const manualCase = { ...completed, actuals: { contractMan: '480', settledMan: '475', identify: {} } };
const dm = deriveActualsDraft(manualCase);
ok(dm.manual.contractMan === 480 && !dm.draft.contractMan && !dm.draft.settledMan,
  '수동 계약·정산값은 초안이 덮지 않음');

// 진행 중 현장은 정산 후보를 만들지 않는다(받은 돈 합계≠정산가)
const ongoing = { ...completed, stage: 'build', collection: 'balance_wait' };
const do2 = deriveActualsDraft(ongoing);
ok(do2.eligible === false && !do2.draft.settledMan, '진행 중 현장 정산 후보 없음');

// 원가 부분합 — 폐기물 실비 미기록이면 후보가 아니라 참고값
const partial = { ...completed, wasteLog: [{ id: 'w1', date: '2026-12-04', vehicle: '2.5톤', trips: 2, costMan: 0 }] };
const dp = deriveActualsDraft(partial);
ok(!dp.draft.costMan && dp.costReference && dp.costReference.complete === false
  && dp.missing.includes('costMan'), '원가 부분합은 참고값으로만, 손입력 칸으로 남음');

// 기록 없는 완료 현장 — 전부 손입력으로 남고 죽지 않는다
const bare = deriveActualsDraft({ id: 'x', stage: 'closed', collection: 'settled' });
ok(bare.autoFilled.length === 0 && bare.missing.length === ACTUALS_DRAFT_FIELDS.length
  && bare.funnelJoin === null, '기록 없으면 자동 채움 0·퍼널 조인 없음');

// 단가 카드 — 기존 6칸 재사용, 핵심은 3~6칸 범위, 모델 내부값은 카드 제외 권고
const guideKeys = RATE_GUIDE_FIELDS.map((f) => f.path.join('.'));
ok(guideKeys.length >= 3 && guideKeys.length <= 6, `기존 단가 카드 ${guideKeys.length}칸(3~6 범위)`);
ok(RATE_CARD_CANDIDATES.filter((c) => c.inGuide).every((c) => guideKeys.includes(c.path.join('.'))),
  '섀도 후보의 기존 칸은 rateGuide와 동일 집합');
const status = rateGuideStatus(DEFAULT_RATES, {}, 0);
ok(status.pending.length === guideKeys.length && status.show === true,
  '미확인 상태에서는 카드 표시(기존 유도 재사용)');
const confirmed = Object.fromEntries(guideKeys.map((k) => [k, true]));
ok(rateGuideStatus(DEFAULT_RATES, confirmed, 0).show === false,
  '전부 확인하면 카드 숨김(기본값 맞아요도 완료)');

// 백업·병합·저장 정화 재사용 — 새 필드 없이 기존 필드가 살아남는다
const backup = buildBackup({ cases: [completed],
  settings: { rates: DEFAULT_RATES, ratesConfirmed: confirmed } });
ok(backup.cases[0].actuals.identify.waste === 'yes'
  && backup.cases[0].identifyFunnel.snapshots.length === 1
  && backup.settings.ratesConfirmed[guideKeys[0]] === true,
  '백업에 actuals·퍼널 미러·단가 확인 상태 보존');
ok(backupHasSecrets(backup) === false, '백업 비밀 오탐 없음');
const other = { ...completed, identifyFunnel: { v: 2,
  axes: { waste: { status: 'answered', at: '2026-12-02' } }, snapshots: [] } };
const merged = applyMerge([completed], [other], { 'case-done': 'current' })[0];
ok(merged.identifyFunnel.axes.scope && merged.identifyFunnel.axes.waste
  && merged.identifyFunnel.snapshots.length === 1,
  '병합 충돌에서도 퍼널 미러 합집합(양쪽 축·스냅샷 보존)');
const sanitized = sanitizeStoredCase(manualCase);
ok(String(sanitized.actuals.contractMan) === '480' && sanitized.identifyFunnel,
  '저장 정화에서 actuals·퍼널 미러 보존');

console.log(`\n${n} checks passed`);
