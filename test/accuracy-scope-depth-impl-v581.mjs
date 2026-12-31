// 범위깊이 축 금액 불변 구현 설계 확정 핀 (2026-12-25, 정확도 착수 17탄)
// - 125차(13탄) 설계안 A 복구마감·B 철거깊이를 기존 식별 축 전례
//   (벽·마감 4탄: 게이트·퍼널·백업·병합·정화) 체크리스트로 구현 가능
//   수준까지 확정한 설계 핀이다. 축 자체는 아직 앱에 구현하지 않았고,
//   가격 반영 셀(답 조합→프로필)은 Don 결정으로 분리한다. 상세는
//   ~/workspace/ai-site-manager/accuracy-scope-depth-impl-2026-12-25.md.
// - 이 핀이 고정하는 것: 스키마·적용 조건 행렬·매핑표, 가상 필드를
//   넣어도 금액·구간이 안 바뀌는 현행 상태, 전례 앵커의 실재,
//   구현 전 갭(런타임 부재·정화 coerce·병합 합집합 미등록).
//   구현 라운드는 '구현 전 상태' 단정을 실제 동작 단정으로 뒤집는다.
import { readFileSync } from 'node:fs';
import { computeEstimate } from '../src/lib/pricing.js';
import { normalizeFunnelEvent, funnelCasePatch, funnelValue } from '../src/lib/identifyStage.js';
import { sanitizeStoredCase } from '../src/lib/storage.js';
import { buildBackup, backupHasSecrets } from '../src/lib/backup.js';
import { applyMerge } from '../src/lib/merge.js';
import {
  SCOPE_DEPTH_DESIGN, PROFILE_MAP, profileForCombo,
} from '../scripts/accuracy-scope-depth-shadow.mjs';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

// 1. 스키마 확정 — A 3지·B 4지, 필드·플래그·액션 명명
ok(Object.keys(SCOPE_DEPTH_DESIGN.axisA.values).join(',') === 'all,partial,none'
  && SCOPE_DEPTH_DESIGN.axisA.field === 'demolition.restoreFinish'
  && SCOPE_DEPTH_DESIGN.axisA.answeredField === 'demolition.restoreFinishAnswered'
  && SCOPE_DEPTH_DESIGN.axisA.unknownField === 'demolition.restoreFinishUnknown',
  'A 복구마감 all/partial/none · demolition.restoreFinish(+Answered/Unknown)');
ok(Object.keys(SCOPE_DEPTH_DESIGN.axisB.values).join(',') === 'fixtureOnly,singleTrade,finishAll,fullDepth'
  && SCOPE_DEPTH_DESIGN.axisB.field === 'demolition.scopeDepth'
  && SCOPE_DEPTH_DESIGN.axisB.answeredField === 'demolition.scopeDepthAnswered'
  && SCOPE_DEPTH_DESIGN.axisB.unknownField === 'demolition.scopeDepthUnknown',
  'B 철거깊이 fixtureOnly/singleTrade/finishAll/fullDepth · demolition.scopeDepth(+Answered/Unknown)');
ok(/답사 전용/.test(SCOPE_DEPTH_DESIGN.gate) && /최종만 차단/.test(SCOPE_DEPTH_DESIGN.gate)
  && /guessed/.test(SCOPE_DEPTH_DESIGN.gate),
  '게이트 확정: 답사 전용·가견적 비차단·무답/모름 최종만 차단·추측 인정+퍼널 guessed');

// 2. 적용 조건 행렬 확정 (구현할 scopeDepthApplicable/restoreFinishApplicable 사양)
//    B: 철거·비부분·범위 확정 복구/뜯기만에서만. A: B 적용 현장에서
//    B=집기만일 때만 생략, B 무답·모름이어도 묻는다.
const specB = ({ scopeKind, scopeConfirmed = true, partial = false }) =>
  !partial && scopeConfirmed && ['restore', 'strip'].includes(scopeKind);
const specA = (ctx, bAnswer) => specB(ctx) && bAnswer !== 'fixtureOnly';
ok(specB({ scopeKind: 'restore' }) && specB({ scopeKind: 'strip' }),
  '적용: 복구·뜯기만 확정 현장은 B를 묻는다');
ok(!specB({ scopeKind: 'fixture' }) && !specB({ scopeKind: 'finish' })
  && !specB({ scopeKind: 'structural' }) && !specB({ scopeKind: 'unknown', scopeConfirmed: false })
  && !specB({ scopeKind: 'restore', scopeConfirmed: false })
  && !specB({ scopeKind: 'restore', partial: true }),
  '적용 제외: 집기만·마감만·건물전체·범위 미확정·부분철거는 묻지 않는다');
ok(!specA({ scopeKind: 'strip' }, 'fixtureOnly')
  && specA({ scopeKind: 'strip' }, '') && specA({ scopeKind: 'strip' }, 'unknown')
  && specA({ scopeKind: 'restore' }, 'singleTrade'),
  'A 생략은 B=집기만일 때뿐, B 무답·모름이면 A는 그대로 묻는다');

// 3. 가격 반영 셀 분리 — 매핑 12셀은 사전 고정, 적용은 Don 결정
ok(Object.keys(PROFILE_MAP).length === 3
  && Object.values(PROFILE_MAP).every((row) => Object.keys(row).length === 4),
  '매핑표 3×4=12셀 사전 고정 (가격 적용은 Don 결정 분리)');
ok(profileForCombo('all', 'singleTrade') === 'finish'
  && profileForCombo('none', 'singleTrade') === 'fixture'
  && profileForCombo('none', 'finishAll') === 'strip'
  && profileForCombo('none', 'fullDepth') === 'full',
  '핵심 셀: 단일+복구전부=마감만 · 단일+복구없음=집기만 · 마감전부+복구없음=뜯기만 · 깊이+복구없음=전체');
ok(profileForCombo('all', 'finishAll') === 'restore'
  && profileForCombo('all', 'fullDepth') === 'restore'
  && profileForCombo('partial', 'fullDepth') === 'strip',
  '올리는 셀 존재: 복구전부+마감전부/깊이=원복 (뜯기만 현장 기준 상향 — 포함 여부 Don 결정)');
ok(profileForCombo('unknown', 'finishAll') === null
  && profileForCombo('all', 'unknown') === null
  && profileForCombo('', '') === null
  && profileForCombo('unknown', 'fixtureOnly') === 'fixture',
  '무답·모름은 매핑 없음(현행 유지), 집기만은 A 무관 집기만');

// 4. 금액 불변 현행 상태 — 가상 A/B 필드를 넣어도 금액·원가·구간 동일
const base = (scopeKind) => ({
  id: 'case-scope-depth', trade: 'demolition', sizeValue: '30', sizeUnit: '평',
  notes: '30평 상가 철거', rawInput: '30평 상가 철거',
  place: 'commercial', placeAnswer: 'commercial', calibrationVersion: 3,
  demolition: {
    scopeKind, scopeConfirmed: true, durationKind: 'multiDay',
    laborPeople: 3, laborDays: 2, laborAnswered: true,
    wasteVehicleCount: 2, wasteVehiclesAnswered: true,
    wasteCharacter: 'mixed', wasteCharacterAnswered: true,
    wallKind: 'partition', wallAnswered: true,
    finishKind: 'wallpaper', finishAnswered: true,
  },
  survey: { wasteIncluded: true, wasteExcluded: false },
  lifting: { floor: 1, elevator: 'no' },
});
const sig = (c) => {
  const e = computeEstimate(structuredClone(c));
  return [Math.round(e.clientPrice), Math.round(e.totalDirectCost),
    e.interval?.typicalLow, e.interval?.typicalHigh, e.demolitionKind].join('|');
};
for (const kind of ['strip', 'restore']) {
  const before = sig(base(kind));
  let same = true;
  for (const a of ['all', 'partial', 'none', 'unknown']) {
    for (const b of ['fixtureOnly', 'singleTrade', 'finishAll', 'fullDepth', 'unknown']) {
      const c = base(kind);
      c.demolition = {
        ...c.demolition,
        restoreFinish: a, restoreFinishAnswered: a !== 'unknown', restoreFinishUnknown: a === 'unknown',
        scopeDepth: b, scopeDepthAnswered: b !== 'unknown', scopeDepthUnknown: b === 'unknown',
      };
      if (sig(c) !== before) same = false;
    }
  }
  ok(same, `금액 불변: ${kind} 현장 A×B 25조합 전부 금액·원가·구간·종류 동일 (${before})`);
}

// 5. 원복 기준선 게이트 조정은 금액 불변 단계에서 제외 (구간 계수 존재)
const interval = src('../src/lib/engine/interval.js');
ok(/restoreBaseline === 'fixture'/.test(interval) && /1\.08/.test(interval) && /0\.97/.test(interval),
  '기준선 답은 구간 계수(×1.08/×0.97)를 움직인다 — 게이트 조정은 가격 단계로 분리');

// 6. 전례 앵커 실재 — 벽·마감 축(4탄)이 복제 원본이다
const construction = src('../src/lib/construction.js');
ok(construction.includes('export function demolitionWallApplicable')
  && construction.includes('export function demolitionWallKnown')
  && construction.includes("action.startsWith('demoWall:')")
  && construction.includes("case 'demolitionWall':")
  && construction.includes('surveyOnly: true'),
  '전례 construction: applicable/known/패치/초기화/surveyOnly 그룹');
const axes = src('../src/lib/identifyAxes.js');
ok(axes.includes("missing.push('벽 종류')") && axes.includes('demolitionWallApplicable(c)'),
  '전례 identifyAxes: 적용 조건+미답이면 누락 라벨 (최종 게이트)');
const stage = src('../src/lib/identifyStage.js');
ok(stage.includes("'벽 종류': 'demolitionWall'")
  && stage.includes('demolitionWallApplicable(c) && !axes.demolitionWall'),
  '전례 identifyStage: MISSING_AXIS 대응+스냅샷 기대 축 skipped');
const survey = src('../src/components/tabs/SurveyTab.jsx');
ok(survey.includes("act('demolitionWall'") && survey.includes('funnelValue(value, guessed)'),
  '전례 SurveyTab: act 배선+추측 토글 guessed 기록');
ok(!src('../src/components/tabs/EstimateTab.jsx').includes('demoWall:'),
  '전례 가견적 탭: 답사 축 질문 없음 (비차단)');
const storage = src('../src/lib/storage.js');
ok(storage.includes("'wallAnswered', 'wallUnknown'")
  && storage.includes("['partition', 'masonry', 'concrete', 'mixed', 'none'].includes(merged.demolition.wallKind)"),
  '전례 storage: 플래그 coerce+값 화이트리스트 정화');
const merge = src('../src/lib/merge.js');
ok(merge.includes("'laborAnswered', 'wasteVehiclesAnswered', 'wasteCharacterAnswered', 'wallAnswered', 'finishAnswered'")
  && merge.includes('fillEmptyObj(chosen.demolition, other.demolition)'),
  '전례 merge: fillEmptyObj 값 채움+Answered 합집합 목록');
ok(src('../src/lib/metrics.js').includes('demolitionWall: {}')
  && src('../src/lib/metricsReport.js').includes("['demolitionWall', '벽 종류']"),
  '전례 metrics: scaleAnswers 답 분포+리포트 행');

// 7. 구현 전 상태 — 런타임에 A/B 축이 아직 없다 (구현 라운드가 뒤집음)
for (const [rel, label] of [
  ['../src/lib/construction.js', 'construction'],
  ['../src/lib/identifyAxes.js', 'identifyAxes'],
  ['../src/lib/identifyStage.js', 'identifyStage'],
  ['../src/components/tabs/SurveyTab.jsx', 'SurveyTab'],
  ['../src/lib/storage.js', 'storage'],
  ['../src/lib/merge.js', 'merge'],
  ['../src/lib/metrics.js', 'metrics'],
  ['../src/lib/pricing.js', 'pricing'],
  ['../src/lib/docs.js', 'docs(손님 문서)'],
  ['../src/lib/classify.js', 'classify(자동 분류 직접 쓰기 금지)'],
]) {
  const t = src(rel);
  ok(!t.includes('restoreFinish') && !t.includes('scopeDepth'),
    `구현 전 상태: ${label}에 restoreFinish/scopeDepth 없음`);
}

// 8. 범용 배관은 이미 통한다 — 퍼널·백업·정화 보존·병합 값 채움
ok(funnelValue('answered', true) === 'guessed'
  && funnelValue('unknown', true) === 'unknown',
  '퍼널: 추측 답 guessed, 모름은 추측 토글과 무관하게 unknown');
const ev = normalizeFunnelEvent({
  type: 'identify', caseId: 'case-scope-depth', axis: 'restoreFinish',
  trade: 'demolition', value: 'guessed', answer: 'restoreFinish:all', stage: 'survey',
});
ok(ev?.axis === 'restoreFinish' && ev.answer === 'restoreFinish:all',
  '퍼널 범용 정규화: 새 축 id·액션 토큰이 그대로 통과');
const withAnswers = {
  ...base('restore'),
  demolition: {
    ...base('restore').demolition,
    restoreFinish: 'all', restoreFinishAnswered: true, restoreFinishUnknown: false,
    scopeDepth: 'singleTrade', scopeDepthAnswered: true, scopeDepthUnknown: false,
  },
};
const mirrored = { ...withAnswers, ...funnelCasePatch(withAnswers, ev) };
ok(mirrored.identifyFunnel.axes.restoreFinish.status === 'guessed',
  '현장 미러: 새 축 상태 보존 (백업·병합을 타는 자리)');
const sanitized = sanitizeStoredCase(structuredClone(withAnswers));
ok(sanitized.demolition.restoreFinish === 'all' && sanitized.demolition.scopeDepth === 'singleTrade',
  '정화 범용 보존: 유효한 가상 필드는 살아남는다 (화이트리스트는 구현 시 추가)');
const backup = buildBackup({ cases: [structuredClone(mirrored)], settings: {} });
ok(backup.cases[0].demolition.restoreFinish === 'all'
  && backup.cases[0].identifyFunnel.axes.restoreFinish.status === 'guessed'
  && backupHasSecrets(backup) === false,
  '백업: 현장 단위라 새 필드·미러 자동 포함, 비밀값 없음');
const blank = {
  ...structuredClone(withAnswers), notes: '다른 메모',
  updatedAt: '2026-12-25T09:00:00.000Z',
  demolition: {
    ...withAnswers.demolition,
    restoreFinish: '', restoreFinishAnswered: false,
    scopeDepth: '', scopeDepthAnswered: false,
  },
  identifyFunnel: undefined,
};
const other = { ...structuredClone(mirrored), updatedAt: '2026-12-25T10:00:00.000Z' };
const merged = applyMerge([blank], [other]);
ok(merged[0].demolition.restoreFinish === 'all' && merged[0].demolition.scopeDepth === 'singleTrade',
  '병합 범용 채움: 빈 값은 다른 쪽 답으로 채워진다');
ok(merged[0].demolition.restoreFinishAnswered !== true
  && merged[0].demolition.scopeDepthAnswered !== true,
  '구현 전 갭: Answered 합집합 목록에 두 축이 없어 답 표시가 안 따라온다 (구현 체크리스트)');

console.log(`\naccuracy-scope-depth-impl-v581: ${n} checks passed`);
