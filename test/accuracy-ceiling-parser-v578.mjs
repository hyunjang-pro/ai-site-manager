// 천장 파서 미명시 오인 수정 핀 (2026-12-24, 정확도 착수 14탄)
// - 124차 도배 잔차 분해에서 천장 파서 '포함' 판정 대부분이
//   '천장 포함 여부 미명시' 문구의 '천장 포함'을 읽은 오인이었다.
//   미명시·미기록·확인 불가 문구는 답이 아니므로 걷어내고 판정한다.
// - 실제 명시(천장 포함 명시·천장까지·천장 도배)는 그대로 답으로
//   남고, 다른 항목의 미명시(폐기물 포함 여부 미명시 등)에 지워지지
//   않는다. 가격 계수·정책·대표 정의 무변경 — 병기 수치만 변동.
//   상세: ~/workspace/ai-site-manager/accuracy-ceiling-parser-2026-12-24.md
import { wallpaperCeilingKnown } from '../src/lib/construction.js';
import { identifyMissingAxes } from '../src/lib/identifyAxes.js';
import { POOL_ROWS } from '../src/lib/referencePool.js';
import { decodePoolRow } from '../src/lib/frozenMeasure.js';
import { replayPool, summarizeReplay } from '../src/lib/replayMeasure.js';
import { identifyInfoOf } from '../src/lib/conditionalShadow.js';
import { classifyWallpaper } from '../scripts/accuracy-wallpaper-shadow.mjs';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const known = (notes) => wallpaperCeilingKnown({ notes });

// 미명시류 문구는 포함·제외 어느 쪽 답도 아니다
for (const s of [
  '도배 방 개수·천장 포함 여부 미명시',
  '천장 포함 여부와 바닥재 종류 미명시',
  '도배 천장 포함 여부 미기록',
  '천장 포함 여부 확인 불가',
  '천장 여부 미명시',
  '전체 방 천장 여부 미명시',
  '천장 제외 여부 미명시',
  '천장 도배 여부 미확인',
  '천장까지인지 미명시',
  '천장 포함 미명시',
]) {
  ok(known(s) === '', `미명시 문구는 천장 답 아님: ${s}`);
}

// 실제 명시는 유지 — 다른 항목 미명시·미명시 문구와 섞여도 살아남는다
ok(known('32평 천장까지 도배') === 'included', '천장까지는 포함 답 유지');
ok(known('천장 포함 명시') === 'included', '천장 포함 명시는 포함 답 유지');
ok(known('거실 벽+천장 도배 명시·방 개수와 방 도배 범위 미명시') === 'included',
  '천장 도배 명시는 다른 범위 미명시에 지워지지 않음');
ok(known('천장까지 같은 벽지·띄움 시공 명시, 기존 벽지·바닥 철거 포함 여부 미명시') === 'included',
  '천장까지 명시는 철거 포함 여부 미명시에 지워지지 않음');
ok(known('천장 포함 여부 미명시, 천장까지 도배') === 'included',
  '미명시 문구와 실제 명시가 함께 있으면 실제 명시가 답');
ok(known('32평 도배 천장은 빼고') === 'excluded', '천장 제외 명시는 제외 답 유지');
ok(wallpaperCeilingKnown({ notes: '천장 포함 여부 미명시',
  wallpaper: { ceiling: 'excluded', ceilingAnswered: true } }) === 'excluded',
  '답사 답(ceilingAnswered)이 원문 문구보다 우선');

// 미명시 문구만 있는 도배 케이스는 천장 축 미답으로 남는다 (거짓 완료 방지)
const wpCase = (notes) => ({
  id: 'case-wp', trade: 'wallpaper', sizeValue: '32', sizeUnit: '평', notes, rawInput: notes,
  wallpaper: { baseTier: 'basic', baseTierAnswered: true, rooms: 3, roomsAnswered: true, extras: [], extrasAnswered: true },
  survey: { materialGrade: 'mid', materialGradeAnswered: true },
});
ok(identifyMissingAxes(wpCase('32평 도배 천장 포함 여부 미명시')).includes('도배 천장'),
  '미명시 문구만으로는 도배 천장 축 미완료');
ok(!identifyMissingAxes(wpCase('32평 도배 천장까지')).includes('도배 천장'),
  '천장까지 명시면 도배 천장 축 완료');

// 도배 섀도 분류도 같은 정의를 쓴다 — 미기록·확인 불가도 미명시 층
const clsOf = (note) => classifyWallpaper({ title: '경기 34평 도배·장판', note });
ok(clsOf('천장 포함 여부 미기록').ceilingUnk && !clsOf('천장 포함 여부 미기록').ceilingPos,
  '섀도 분류: 미기록 문구는 천장 미명시 층, 긍정 명시 아님');
ok(clsOf('천장 포함 여부 확인 불가').ceilingUnk, '섀도 분류: 확인 불가 문구는 천장 미명시 층');
ok(clsOf('천장까지 같은 벽지 명시').ceilingPos && !clsOf('천장까지 같은 벽지 명시').ceilingUnk,
  '섀도 분류: 천장까지 명시는 긍정 명시 층 유지');

// 풀 실측 — 오인 0, 포함 판정은 진성 명시만, 대표 MAPE 불변 밴드
const poolById = new Map(POOL_ROWS.map(decodePoolRow).map((r) => [r.id, r]));
const repr = replayPool(POOL_ROWS, { mode: 'structured', cache: new Map() }).results
  .filter((r) => r.group !== '부분철거');
const wp = repr.filter((r) => r.trade === 'wallpaper').map((r) => {
  const row = poolById.get(r.id);
  return { ...r, info: identifyInfoOf(row), cls: classifyWallpaper(row) };
});
const included = wp.filter((r) => r.info.ceiling === 'included');
const unk = wp.filter((r) => r.cls.ceilingUnk);
ok(unk.length >= 10, `천장 미명시 문구 행 ${unk.length}건 (층화 대상 존재)`);
ok(unk.every((r) => r.info.ceiling !== 'included'),
  `미명시 문구 행 중 포함 오인 ${unk.filter((r) => r.info.ceiling === 'included').length}건 (14탄 전 23건)`);
ok(included.length >= 1 && included.every((r) => !r.cls.ceilingUnk),
  `천장 포함 판정 ${included.length}건 전부 진성 명시`);
const pos = wp.filter((r) => r.cls.ceilingPos);
const none = wp.filter((r) => !r.cls.ceilingPos && !r.cls.ceilingUnk);
ok(pos.length + unk.length + none.length === wp.length,
  `도배 천장 층화 합 ${pos.length}+${unk.length}+${none.length}=${wp.length}건 (긍정/미명시/무언급)`);
const reprMape = summarizeReplay(repr).mape;
ok(reprMape >= 38 && reprMape <= 50,
  `대표 MAPE ${reprMape}% — 파서 수정은 병기 수치만 바꾸고 대표 정의·예측 금액 무변경`);

console.log(`\naccuracy-ceiling-parser-v578: ${n} checks passed`);
