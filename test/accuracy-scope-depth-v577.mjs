// 범위깊이 식별 축 설계·섀도 핀 (2026-12-24, 정확도 착수 13탄)
// - 설계+섀도 전용이다. 축 구현·가격 반영은 Don 결정 후이며, 이 핀은
//   답 조합 매핑표와 섀도 관계(밴드)만 고정한다. 상세는
//   ~/workspace/ai-site-manager/accuracy-scope-depth-design-2026-12-24.md.
// - 풀은 라운드마다 자라므로 정확 건수 대신 정의·관계·밴드를 고정한다.
import {
  SCOPE_DEPTH_DESIGN, PROFILE_MAP, profileForCombo, runScopeDepthShadow,
} from '../scripts/accuracy-scope-depth-shadow.mjs';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };

// 축 스키마: A 복구 마감 3지 + B 철거 깊이 4지, 필드·게이트 전례 고정
ok(Object.keys(SCOPE_DEPTH_DESIGN.axisA.values).join(',') === 'all,partial,none'
  && SCOPE_DEPTH_DESIGN.axisA.field === 'demolition.restoreFinish',
  'A 복구 마감 all/partial/none · demolition.restoreFinish');
ok(Object.keys(SCOPE_DEPTH_DESIGN.axisB.values).join(',') === 'fixtureOnly,singleTrade,finishAll,fullDepth'
  && SCOPE_DEPTH_DESIGN.axisB.field === 'demolition.scopeDepth',
  'B 철거 깊이 fixtureOnly/singleTrade/finishAll/fullDepth · demolition.scopeDepth');
ok(/답사 전용/.test(SCOPE_DEPTH_DESIGN.gate) && /최종만 차단/.test(SCOPE_DEPTH_DESIGN.gate)
  && /guessed/.test(SCOPE_DEPTH_DESIGN.gate),
  '게이트 전례: 답사 전용·가견적 비차단·최종만 차단·추측 인정+퍼널 guessed');

// 매핑표: 12셀 전부 기존 프로필, 깊이·복구가 늘수록 가벼워지지 않는다
const order = { fixture: 0, finish: 1, strip: 2, restore: 3, full: 3 };
let cells = 0;
for (const a of ['all', 'partial', 'none']) {
  for (const b of ['fixtureOnly', 'singleTrade', 'finishAll', 'fullDepth']) {
    cells += 1;
    ok(['full', 'restore', 'fixture', 'finish', 'strip'].includes(PROFILE_MAP[a][b]),
      `매핑 ${a}×${b}→${PROFILE_MAP[a][b]}`);
  }
}
ok(cells === 12, '매핑표 3×4=12셀');
for (const b of ['singleTrade', 'finishAll', 'fullDepth']) {
  ok(order[PROFILE_MAP.all[b]] >= order[PROFILE_MAP.partial[b]]
    && order[PROFILE_MAP.partial[b]] >= order[PROFILE_MAP.none[b]] - 1,
    `복구가 많을수록 프로필이 가벼워지지 않음 (${b})`);
}
ok(profileForCombo('none', 'singleTrade') === 'fixture'
  && profileForCombo('all', 'singleTrade') === 'finish'
  && profileForCombo('none', 'finishAll') === 'strip'
  && profileForCombo('none', 'fullDepth') === 'full'
  && profileForCombo('all', 'finishAll') === 'restore',
  '핵심 셀: 단일+복구없음=집기만 · 단일+복구전부=마감만 · 마감전부+복구없음=뜯기만 · 깊이+복구없음=전체 · 마감전부+복구전부=원복');
ok(profileForCombo('unknown', 'finishAll') === null
  && profileForCombo('all', 'unknown') === null
  && profileForCombo('', '') === null,
  '무답·모름은 매핑 없음(현행 유지)');
ok(profileForCombo('all', 'fixtureOnly') === 'fixture'
  && profileForCombo('unknown', 'fixtureOnly') === 'fixture',
  '집기만은 A 무관 집기만 (A 질문 자체를 생략하는 설계)');

const r = runScopeDepthShadow();
ok(r.thinN >= 10 && r.thinN <= 30, `얇음 행 n=${r.thinN} (대상 n=${r.targetN}의 소수)`);
ok(r.base.thin.mape >= 60 && r.base.thin.biasMedian >= 40 && r.base.thin.under30 <= 10,
  `얇음 행 MAPE ${r.base.thin.mape}% · bias중앙 +${r.base.thin.biasMedian}% · 과소30+ ${r.base.thin.under30}% (과대 한쪽)`);

// 정책 반사실: 조합안·일괄 모두 대표 개선, 적극 일괄은 과소 뒤집힘이 가장 큼
const base = r.base.repr.mape;
for (const key of ['combo', 'comboAlt', 'stripAll', 'finishAll', 'fixtureAll']) {
  ok(r.policies[key].repr.mape < base,
    `${r.policies[key].label}: 대표 ${base}%→${r.policies[key].repr.mape}%`);
}
ok(r.policies.combo.repr.mape <= base - 1 && r.policies.combo.thin.biasMedian >= 0,
  `조합안 대표 ${base}%→${r.policies.combo.repr.mape}% · 얇음 bias중앙 +${r.policies.combo.thin.biasMedian}% (과소로 뒤집히지 않음)`);
ok(r.policies.fixtureAll.thin.under30 > r.policies.finishAll.thin.under30
  && r.policies.fixtureAll.thin.biasMedian < 0
  && r.policies.finishAll.thin.biasMedian >= 0,
  `집기만 일괄은 과소 뒤집힘(bias중앙 ${r.policies.fixtureAll.thin.biasMedian}%·과소30+ ${r.policies.fixtureAll.thin.under30}%), 마감만 일괄은 중심(+${r.policies.finishAll.thin.biasMedian}%)`);
ok(r.policies.stripAll.repr.mape > r.policies.combo.repr.mape,
  `보수 일괄(뜯기만) ${r.policies.stripAll.repr.mape}%는 조합안 ${r.policies.combo.repr.mape}%보다 개선이 작다`);
ok(r.oracle.leakage === true && r.oracle.repr.mape <= r.policies.fixtureAll.repr.mape,
  '행별 최선(oracle)은 누출 상한으로만 병기');

// 패턴별: 어느 패턴도 현행이 최선이 아니고, 단일공정은 마감만에서 중심
ok(r.patternProfile.singleTradeTitle.byProfile.finish.sub.mape
  < r.patternProfile.singleTradeTitle.base.mape / 2,
  `단일공정 제목형 마감만 재가격 MAPE ${r.patternProfile.singleTradeTitle.base.mape}%→${r.patternProfile.singleTradeTitle.byProfile.finish.sub.mape}%`);
ok(r.patternProfile.noRestore.byProfile.strip.sub.biasMedian > 0
  && Math.abs(r.patternProfile.noRestore.byProfile.finish.sub.biasMedian)
    < Math.abs(r.patternProfile.noRestore.byProfile.strip.sub.biasMedian),
  '복구없음 패턴은 뜯기만에서도 과대 잔존, 마감만에서 중심에 가까움 (깊이 미상 패턴이라 셀 검증 아님)');

// 매트릭스 검증 가능 범위: A·B 둘 다 명시는 극소수 — 대부분 미검증임을 고정
ok(r.proxyCells.bothKnown.n <= 3,
  `A·B 둘 다 명시 n=${r.proxyCells.bothKnown.n} (매트릭스 대부분 풀 미검증)`);
ok(r.proxyCells.aIncl.n >= 5 && r.proxyCells.aIncl.biasMedian < 0,
  `A 복구 포함 명시 n=${r.proxyCells.aIncl.n} bias중앙 ${r.proxyCells.aIncl.biasMedian}% (원복 유지해도 과소 쪽 — 올리는 셀은 별도 검증 필요)`);
ok(r.proxyCells.bFullExplicit.n >= 10,
  `B 전면 명시 n=${r.proxyCells.bFullExplicit.n}`);

console.log(`\naccuracy-scope-depth-v577: ${n} checks passed`);
