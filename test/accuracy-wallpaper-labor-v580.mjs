// 도배 품수 비례화 섀도 핀 (2026-12-25, 정확도 착수 16탄)
// - 도배 인건비가 평수 비례(연속)인지 품수(인원×일수 계단) 기준인지,
//   현행 기본 벽 노무(평/16 얕은 계단)와 명시 품수(평/6.25품)의 간격,
//   구성·종류 식별과 결합한 적용 형태별 섀도 효과를 고정한다.
//   상세·설계·판정은 ~/workspace/ai-site-manager/accuracy-wallpaper-labor-2026-12-25.md.
// - 측정·병기 전용이다. 대표 정의·라벨·가격 계수·가격정책을 바꾸지
//   않으며, 품수 테이블 기본값 반영과 무명시 가정은 Don 결정이다.
// - 풀은 라운드마다 자라므로 정확 건수 대신 정의·관계·밴드를 고정한다.
import { POOL_ROWS } from '../src/lib/referencePool.js';
import { replayPool } from '../src/lib/replayMeasure.js';
import {
  WALL_LABOR_FORMS, parseExplicitLabor, runWallpaperLaborShadow,
} from '../scripts/accuracy-wallpaper-labor-shadow.mjs';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };

// 명시 행 파서 정의 핀 — 요약 표기만 읽는다
const ex = parseExplicitLabor({ note: '실크 14롤+기술자4품 112만+보조 1품 15만' });
ok(ex.techPum === 4 && ex.techAmount === 112 && ex.auxPum === 1 && ex.auxAmount === 15,
  '기술자·보조 품수와 금액 병기 파싱');
ok(parseExplicitLabor({ note: '도배370만(인건비 8품+자재)' }).techPum === 8,
  '인건비 N품 표기도 벽 품수 명시로 인정');
ok(parseExplicitLabor({ note: '실크 도급 138.6㎡×42,000' }).dogeupUnit === 42000,
  '㎡×단가 도급(면적 비례 일체) 파싱');

// 형태 후보 핀 — 기존 엔진 계수에서만 (25평 기준)
ok(WALL_LABOR_FORMS.currentStep(25) === 45 && WALL_LABOR_FORMS.fullContinuous(25) === 127
  && WALL_LABOR_FORMS.pumStep05(25) === 127 && WALL_LABOR_FORMS.pureProportional(25) === 112,
  '25평 벽 노무 현행계단 45만 vs 품수 127만 vs 단순비례 112만 (보조 15만 차이)');
ok(WALL_LABOR_FORMS.currentStep(15) === 45 && WALL_LABOR_FORMS.currentStep(60) === 120,
  '현행 기본은 최소 1.5일·평/16 얕은 계단 (15평도 45만, 60평 120만)');

const structured = replayPool(POOL_ROWS, { mode: 'structured', cache: new Map() }).results;
const predBefore = structured.map((r) => `${r.id}:${r.predClient}:${r.predCost}`).join('|');
const r = runWallpaperLaborShadow();
ok(structured.map((x) => `${x.id}:${x.predClient}:${x.predCost}`).join('|') === predBefore,
  '섀도는 구조화 예측 금액을 바꾸지 않는다 (금액 불변)');
ok(r.mirrorMaxDiff === 0, '벽+바닥 노무 산식 미러가 cf3 labor 줄과 전 행 일치');

// ① 명시 품수 — 기울기가 본체, 계단/연속 차이는 작다
ok(r.explicit.wallFull.length >= 8 && r.explicit.pumPerPyungMed >= 0.13 && r.explicit.pumPerPyungMed <= 0.19,
  `벽 전면 품수 명시 ${r.explicit.wallFull.length}행 품/평 중앙 ${r.explicit.pumPerPyungMed} (현행 기본 0.0625의 약 2.6배)`);
ok(r.explicit.formFit.currentStep.pumMapePct > 40 && r.explicit.formFit.pumStep05.pumMapePct < 15,
  `명시 품수 재현 MAPE 현행계단 ${r.explicit.formFit.currentStep.pumMapePct}% vs 품수0.5계단 ${r.explicit.formFit.pumStep05.pumMapePct}% (in-sample 병기)`);
ok(Math.abs(r.explicit.formFit.pumStep05.pumMapePct - r.explicit.formFit.fullContinuous.pumMapePct) < 2,
  '계단(0.5품)과 연속 비례의 품 재현 차이 미미 — 형태보다 기울기·보조 고정분이 본체');
ok(r.dogeupSummary['도배 실크']?.n >= 4 && r.dogeupSummary['도배 실크'].unitMed >= 30000,
  `실크 도급 면적 비례 행 ${r.dogeupSummary['도배 실크']?.n}건 단가중앙 ${r.dogeupSummary['도배 실크']?.unitMed}원/㎡ (품수 형태와 공존)`);

// ③ 반사실 — 효과 대부분은 무명시 기본 가정에서 나온다
const v = r.variants;
ok(v.cf3.wp.mape < v.base.wp.mape - 3 && v.cf3.wp.biasMedian <= -35,
  `구성 명시 cf3 도배 MAPE ${v.base.wp.mape}%→${v.cf3.wp.mape}%, bias중앙 ${v.cf3.wp.biasMedian}% 잔존 (얕은 노무 노출)`);
ok(Math.abs(v.cf3Step05FullOnly.wp.mape - v.cf3.wp.mape) < 0.3,
  `풀공정 행만 계단화하면 cf3와 사실상 동일 (${v.cf3.wp.mape}%→${v.cf3Step05FullOnly.wp.mape}%)`);
ok(v.cf3Step05All.wp.mape < v.cf3.wp.mape - 7 && v.cf3Step05All.repr.mape < v.cf3.repr.mape - 1.5,
  `전 벽 행 품수 적용 도배 ${v.cf3.wp.mape}%→${v.cf3Step05All.wp.mape}% 대표 ${v.cf3.repr.mape}%→${v.cf3Step05All.repr.mape}% (무명시 가정 포함 상한)`);
ok(v.cf3PurePropAll.wp.mape > v.cf3Step05All.wp.mape + 0.5,
  `단순 평수 비례(보조 없음) ${v.cf3PurePropAll.wp.mape}% > 품수+보조 ${v.cf3Step05All.wp.mape}% (고정분 필요)`);
ok(v.cf3Step05SilkOrTier.wp.mape > v.cf3Step05All.wp.mape + 5
  && v.cf3Step05SilkOrTierMidUnknown.wp.mape < v.cf3Step05SilkOrTier.wp.mape - 2
  && v.cf3Step05SilkOrTierMidUnknown.wp.mape > v.cf3Step05All.wp.mape + 2,
  `식별 결합안(실크·바탕만 품수) ${v.cf3Step05SilkOrTier.wp.mape}% · +무명시 중간 ${v.cf3Step05SilkOrTierMidUnknown.wp.mape}% · 전면 ${v.cf3Step05All.wp.mape}% (무명시 정책이 효과의 대부분)`);
ok(v.cf3Step05All.wp.over30 <= 10,
  `전면 품수 적용 과대30+ ${v.cf3Step05All.wp.over30}% (풀 기준 과대 꼬리 작음 — 단 풀 모집단 편중 주의)`);
ok(r.coverage.neither >= 30 && r.coverage.silkOrTier >= 20,
  `벽 행 ${r.coverage.wallRows}건 중 실크·바탕 명시 ${r.coverage.silkOrTier}건, 둘 다 무명시 ${r.coverage.neither}건 (식별 커버리지 한계)`);

console.log(`\naccuracy-wallpaper-labor-v580: ${n} checks passed`);
