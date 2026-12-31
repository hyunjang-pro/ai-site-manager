// 의심 폐기물 라벨 행 원문 재확인 핀 (2026-12-23, 정확도 착수 8탄)
// - 기준A 의심 27건의 원문을 직접 열어 폐기물 표기를 재확인한 결과를
//   고정한다. 상세 표·URL·표기 인용은
//   ~/workspace/ai-site-manager/accuracy-waste-label-review-2026-12-23.md.
// - 판정: 포함 확인 20(포함 라벨 15+미기록 DB 5) · 별도 확인 0 ·
//   확인 불가 7(포함 라벨 3+미기록 4). 별도 표기가 확인된 행이 없어
//   기준A 일괄 재라벨은 원문 근거가 없다. 미기록 DB 5건은 포함 확정으로
//   -1→1 자격화 후보이나 반영은 Don 결정이다.
// - 이 테스트는 측정·기록 전용이다. 라벨·가격·대표 정의를 바꾸지 않는다.
//   풀이 바뀌어 기준A ids가 달라지면 원문 재확인을 다시 하고 핀을 갱신한다.
import { POOL_ROWS } from '../src/lib/referencePool.js';
import { replayPool, wasteLabelShadow } from '../src/lib/replayMeasure.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };

// 원문 판정 (2026-12-23 확인): included=포함 확인, unknown=확인 불가.
// 별도 확인(separate)은 0건이라 맵에 없다.
const VERDICT = {
  'X-024': 'unknown', 'R14-006': 'included', 'R14-009': 'included',
  'R14-011': 'unknown', 'R14-012': 'unknown', 'X2-R04': 'unknown',
  'X2-R06': 'unknown', 'X4-026': 'unknown', 'X4-029': 'included',
  'X4-032': 'included', 'X6B-003': 'included', 'X6B-012': 'included',
  'X6B-013': 'included', 'X6C-015': 'included', 'X7-014': 'included',
  'X8-022': 'unknown', 'DB-175': 'included', 'DB-198': 'included',
  'DB-205': 'included', 'DB-220': 'included', 'DB-224': 'included',
  'X188-001': 'included', 'X188-004': 'included', 'X188-006': 'included',
  'X190-002': 'included', 'X190-003': 'included', 'X210-001': 'included',
};

const structured = replayPool(POOL_ROWS, { mode: 'structured', cache: new Map() }).results;
const r = wasteLabelShadow(POOL_ROWS, structured);
const critAIds = r.suspect.critA.ids;
const poolById = new Map(POOL_ROWS.map((row) => [row[0], row]));

ok(critAIds.length === 27 && Object.keys(VERDICT).length === 27
  && critAIds.every((id) => id in VERDICT),
  `기준A 의심 ${critAIds.length}건이 원문 재확인 표 27건과 정확히 일치`);

const counts = { included: 0, separate: 0, unknown: 0 };
for (const v of Object.values(VERDICT)) counts[v] += 1;
ok(counts.included === 20 && counts.separate === 0 && counts.unknown === 7,
  `원문 판정 분포 포함 확인 ${counts.included} · 별도 확인 ${counts.separate} · 확인 불가 ${counts.unknown} — 일괄 재라벨 원문 근거 없음`);

// 라벨별 교차: 포함 확인은 포함 라벨 15 + 미기록 5, 확인 불가는 포함 3 + 미기록 4
{
  const cross = {};
  for (const [id, v] of Object.entries(VERDICT)) {
    const waste = poolById.get(id)?.[9];
    cross[`${v}:${waste}`] = (cross[`${v}:${waste}`] || 0) + 1;
  }
  ok(cross['included:1'] === 15 && cross['included:-1'] === 5
    && cross['unknown:1'] === 3 && cross['unknown:-1'] === 4,
    `라벨 교차 포함확인(1:${cross['included:1']}·-1:${cross['included:-1']}) 확인불가(1:${cross['unknown:1']}·-1:${cross['unknown:-1']})`);
}

// 미기록 포함 확정 5건은 전부 DB(범위미기록) 행 — -1→1 자격화 후보
{
  const dbIncluded = Object.entries(VERDICT)
    .filter(([id, v]) => v === 'included' && poolById.get(id)?.[9] === -1)
    .map(([id]) => id).sort();
  ok(JSON.stringify(dbIncluded) === JSON.stringify(['DB-175', 'DB-198', 'DB-205', 'DB-220', 'DB-224']),
    `미기록 포함 확정 ${dbIncluded.join(', ')} (자격화 후보, 반영은 Don 결정)`);
}

// 확인 불가 사유 고정: 제목만/카드만/원문 소실/수집 요약 과장
{
  const unknownIds = Object.entries(VERDICT).filter(([, v]) => v === 'unknown').map(([id]) => id).sort();
  ok(JSON.stringify(unknownIds) === JSON.stringify(['R14-011', 'R14-012', 'X-024', 'X2-R04', 'X2-R06', 'X4-026', 'X8-022']),
    `확인 불가 ${unknownIds.join(', ')} (X4-026 원문 404 · X8-022 수집 요약 과장 · 나머지 카드/제목만)`);
}

console.log(`\naccuracy-waste-review-v571: ${n} checks passed`);
