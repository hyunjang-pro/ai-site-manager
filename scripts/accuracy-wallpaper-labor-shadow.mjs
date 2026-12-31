// 도배 품수 비례화 섀도 (2026-12-25, 정확도 착수 16탄)
//
// 질문: 도배 인건비는 평수 비례(연속)인가, 품수(인원×일수, 계단) 기준인가.
// 현행 엔진은 혼합이다 — 기본 벽 노무는 얕은 계단(평/16, 0.5일 단위,
// 최소 1.5일 ×30만), 바탕 풀공정 답에서만 가파른 연속 비례(평/6.25품
// ×28만 + 보조 1품 15만)로 바뀐다. 풀에서 어느 형태·기울기가 맞는지를
// ① 품수 명시 행 부분표본 ② 전 풀 반사실로 정량하고, 구성·종류 식별
// (12탄)과 결합한 적용 형태를 설계한다.
// 측정·병기 전용 — 가격 계수·가격정책·대표 지표 정의(structured·
// 부분철거 제외) 무변경, 커밋·푸시·배포 없음. 품수 테이블을 기본값에
// 넣을지와 무명시 기본 가정은 Don 결정이다.
//
// 【사전 정의 — 오차에 맞춘 조정 금지】
// - 구성·실크·바닥 종류·바탕 분류는 12탄 classifyWallpaper 그대로
//   (제목+요약 텍스트만, 금액 숫자는 분류에 미사용).
// - 품수 명시 행: 요약의 '기술자 N품'·'인건비 N품'(벽), '보조 N품',
//   금액 병기 시 품당 단가. 천장만 등 부분범위 행은 전면 표본에서
//   분리 병기한다. 도급 행: 'N㎡×단가' (자재+노무 일체, 면적 비례 형태).
// - 품수 형태 후보는 기존 엔진 계수에서만 가져온다: 기술자 1품=6.25평
//   ×28만, 보조 1품 15만(20평+), 현행 기본 평/16×30만. 새 계수를
//   풀 오차에 맞춰 fit하지 않는다(명시 행 회귀는 기술용 병기).
// - 반사실은 12탄 구성 명시 3단계(cf3: 구성·종류+부가+바탕) 위에
//   벽 노무만 교체한다. 바닥 노무·자재는 cf3 엔진값 유지. 노무 교체분은
//   원가에 그대로, 손님가에는 행별 손님가/원가 비율로 반영한다.
//   엔진 계수(특히 풀공정 평/6.25)는 이 풀의 A등급 명시 행에서 보정돼
//   진짜 holdout이 아니다.
import { POOL_ROWS, POOL_META } from '../src/lib/referencePool.js';
import { decodePoolRow } from '../src/lib/frozenMeasure.js';
import { replayPool, summarizeReplay } from '../src/lib/replayMeasure.js';
import { classifyWallpaper, compositionCounterfactual } from './accuracy-wallpaper-shadow.mjs';
import { computeEstimate } from '../src/lib/pricing.js';
import { composeCase } from '../src/lib/storage.js';

export const LABOR_CRITERIA = {
  preregistered: '2026-12-25 형태 후보는 기존 엔진 계수(평/16×30만, 평/6.25품×28만+보조15만)에서 고정 — 풀 오차 fit 금지',
  explicit: '요약 기술자/인건비 N품·보조 N품·㎡×단가 도급만 명시 행으로 인정, 부분범위 분리 병기',
};

// 벽 노무 형태 (만원). pyung → 벽 노무. 바닥 노무는 포함하지 않는다.
export const WALL_LABOR_FORMS = {
  // 현행 기본: 얕은 계단 (pricing.js wallDays)
  currentStep: (p) => Math.max(1.5, Math.round((p / 16) * 2) / 2) * 30,
  // 풀공정 연속 비례 (pricing.js full tier)
  fullContinuous: (p) => Math.round((p / 6.25) * 28 + (p >= 20 ? 15 : 0)),
  // 품수 계단 0.5품: 기술자 품을 0.5 단위 반올림 + 보조
  pumStep05: (p) => Math.round((p / 6.25) * 2) / 2 * 28 + (p >= 20 ? 15 : 0),
  // 품수 계단 1품 올림 (인원×일수는 정수 품으로 끊긴다는 형태)
  pumCeil1: (p) => Math.ceil(p / 6.25) * 28 + (p >= 20 ? 15 : 0),
  // 단순 평수 비례: 보조·최소 없이 평당 일정 (연속 비례 순수형)
  pureProportional: (p) => Math.round(p * (28 / 6.25)),
};
export const pumOf = {
  currentStep: (p) => Math.max(1.5, Math.round((p / 16) * 2) / 2),
  fullContinuous: (p) => p / 6.25,
  pumStep05: (p) => Math.round((p / 6.25) * 2) / 2,
  pumCeil1: (p) => Math.ceil(p / 6.25),
};

export function parseExplicitLabor(row) {
  const note = row.note || '';
  const tech = note.match(/(?:기술자|인건비)\s*([0-9]+(?:\.[0-9]+)?)품\s*([0-9]+(?:\.[0-9]+)?)?만?/);
  const aux = note.match(/보조\s*([0-9]+(?:\.[0-9]+)?)품\s*([0-9]+(?:\.[0-9]+)?)?/);
  const dogeup = note.match(/([0-9]+(?:\.[0-9]+)?)㎡×([0-9,]+)/);
  return {
    techPum: tech ? +tech[1] : null,
    techAmount: tech && tech[2] ? +tech[2] : null,
    auxPum: aux ? +aux[1] : null,
    auxAmount: aux && aux[2] ? +aux[2] : null,
    dogeupSqm: dogeup ? +dogeup[1] : null,
    dogeupUnit: dogeup ? +dogeup[2].replace(/,/g, '') : null,
  };
}

const med = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const r1 = (x) => (x === null || x === undefined || !Number.isFinite(x) ? null : +x.toFixed(1));
const r3 = (x) => (x === null || x === undefined || !Number.isFinite(x) ? null : +x.toFixed(3));

// cf3 케이스를 다시 만들어 엔진 벽 노무를 분리한다 (12탄 notes 구성과 동일).
function cf3Case(r) {
  const cls = r.cls;
  const wall = cls.silk ? '실크 도배' : '도배';
  let notes;
  if (cls.comp === '도배단독') notes = `${r.size}평 ${wall}만`;
  else if (cls.comp === '바닥단독') notes = `${r.size}평 ${cls.floor || '장판'}만`;
  else notes = `${r.size}평 ${wall} ${cls.floor || '장판'}`;
  if (cls.comp !== '도배단독') {
    if (cls.baseboard) notes += ' 걸레받이';
    if (cls.leveling) notes += ' 수평 보수';
  }
  const c = composeCase({ trade: 'wallpaper', patch: { notes, sizeValue: String(r.size), sizeUnit: '평', region: '안동' } });
  c.placeAnswer = r.row.place === 'c' ? 'commercial' : 'residential';
  if (cls.tier && cls.comp !== '바닥단독') c.wallpaper = { ...c.wallpaper, baseTier: cls.tier };
  return c;
}

// 엔진 벽 노무 (pricing.js 산식 미러 — labor 줄에서 바닥 몫을 뺀 값과
// 대조해 핀 테스트에서 고정한다)
export function engineWallLabor(r) {
  if (r.cls.comp === '바닥단독') return 0;
  if (r.cls.tier === 'full') return WALL_LABOR_FORMS.fullContinuous(r.size);
  return WALL_LABOR_FORMS.currentStep(r.size);
}

export function runWallpaperLaborShadow() {
  const poolById = new Map(POOL_ROWS.map(decodePoolRow).map((r) => [r.id, r]));
  const repr = replayPool(POOL_ROWS, { mode: 'structured', cache: new Map() }).results
    .filter((r) => r.group !== '부분철거');
  const wp = repr.filter((r) => r.trade === 'wallpaper').map((r) => {
    const row = poolById.get(r.id);
    return { ...r, row, cls: classifyWallpaper(row), explicit: parseExplicitLabor(row) };
  });
  const slice = (list) => summarizeReplay(list);
  const byComp = (list) => Object.fromEntries(['도배단독', '바닥단독', '동시']
    .map((c) => [c, slice(list.filter((r) => r.cls.comp === c))]));

  // ① 품수 명시 부분표본 (벽 전면 / 부분 / 바닥)
  const wallExplicit = wp.filter((r) => r.explicit.techPum && r.cls.comp !== '바닥단독');
  const wallFull = wallExplicit.filter((r) => !r.cls.partial);
  const wallPartial = wallExplicit.filter((r) => r.cls.partial);
  const floorExplicit = wp.filter((r) => r.explicit.techPum && r.cls.comp === '바닥단독');
  const formFit = (list) => Object.fromEntries(Object.keys(pumOf).map((form) => {
    const errs = list.map((r) => Math.abs(pumOf[form](r.size) - r.explicit.techPum) / r.explicit.techPum);
    const bias = list.map((r) => (pumOf[form](r.size) - r.explicit.techPum) / r.explicit.techPum);
    return [form, { pumMapePct: r1(100 * errs.reduce((s, x) => s + x, 0) / list.length), pumBiasMedPct: r1(100 * med(bias)) }];
  }));
  // 기술용 회귀: 품 = a + b·평 (명시 전면 행, 형태 후보 fit 아님)
  const xs = wallFull.map((r) => r.size); const ys = wallFull.map((r) => r.explicit.techPum);
  const mx = xs.reduce((s, x) => s + x, 0) / xs.length; const my = ys.reduce((s, y) => s + y, 0) / ys.length;
  const slope = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  const explicit = {
    wallFull: wallFull.map((r) => ({
      id: r.id, size: r.size, comp: r.cls.comp, silk: r.cls.silk, tier: r.cls.tier,
      techPum: r.explicit.techPum, techAmount: r.explicit.techAmount,
      auxPum: r.explicit.auxPum, auxAmount: r.explicit.auxAmount,
      pumPerPyung: r3(r.explicit.techPum / r.size),
      unitPerPum: r.explicit.techAmount ? r1(r.explicit.techAmount / r.explicit.techPum) : null,
    })),
    wallPartial: wallPartial.map((r) => ({ id: r.id, size: r.size, techPum: r.explicit.techPum })),
    floor: floorExplicit.map((r) => ({ id: r.id, size: r.size, floor: r.cls.floor, techPum: r.explicit.techPum })),
    pumPerPyungMed: r3(med(wallFull.map((r) => r.explicit.techPum / r.size))),
    regression: { intercept: r3(my - slope * mx), slopePerPyung: r3(slope), pyungPerPum: r1(1 / slope) },
    formFit: formFit(wallFull),
    auxRows: wallFull.filter((r) => r.explicit.auxPum).length,
  };
  // 도급(면적 비례 일체) 행
  const dogeup = wp.filter((r) => r.explicit.dogeupUnit).map((r) => ({
    id: r.id, comp: r.cls.comp, size: r.size, sqm: r.explicit.dogeupSqm,
    unit: r.explicit.dogeupUnit, sqmPerPyung: r3(r.explicit.dogeupSqm / r.size), floor: r.cls.floor, silk: r.cls.silk,
  }));
  const dogeupBy = {};
  for (const d of dogeup) {
    const key = d.comp === '바닥단독' ? `바닥 ${d.floor || '무명시'}` : `도배 ${d.silk ? '실크' : '무명시'}`;
    (dogeupBy[key] = dogeupBy[key] || []).push(d);
  }
  const dogeupSummary = Object.fromEntries(Object.entries(dogeupBy).map(([k, v]) => [k, {
    n: v.length, unitMed: med(v.map((d) => d.unit)), sqmPerPyungMed: r3(med(v.map((d) => d.sqmPerPyung))),
  }]));

  // ② 엔진 노무 규모표 (평수 × 구성, 벽 노무·품 환산)
  const sizeTable = [15, 18, 24, 25, 30, 34, 40, 48, 60].map((p) => ({
    pyung: p,
    currentStep: WALL_LABOR_FORMS.currentStep(p),
    currentPum: pumOf.currentStep(p),
    fullContinuous: WALL_LABOR_FORMS.fullContinuous(p),
    pumStep05: WALL_LABOR_FORMS.pumStep05(p),
    pumCeil1: WALL_LABOR_FORMS.pumCeil1(p),
    pureProportional: WALL_LABOR_FORMS.pureProportional(p),
  }));

  // ③ 전 풀 반사실: cf3 위에 벽 노무 형태 교체
  const floorLaborMirror = (r) => {
    if (r.cls.comp === '도배단독') return 0;
    const f = r.cls.floor;
    const days = /강마루|^마루$/.test(f) ? Math.max(0.5, Math.round((r.size / 12) * 2) / 2)
      : /5\.0T/.test(f) ? Math.max(0.5, Math.round((r.size / 34) * 2) / 2)
        : r.size >= 30 ? 1 : 0.5;
    return Math.round(days * 28);
  };
  let mirrorMaxDiff = 0;
  const cf3 = wp.map((r) => {
    const cf = compositionCounterfactual(r, 3);
    const e = computeEstimate(cf3Case(r));
    const laborItem = e.items.find((i) => i.id === 'labor');
    if (laborItem) mirrorMaxDiff = Math.max(mirrorMaxDiff, Math.abs(laborItem.amount - engineWallLabor(r) - floorLaborMirror(r)));
    return { ...r, ...cf, cfRatio: e.totalDirectCost > 0 ? e.clientPrice / e.totalDirectCost : 1, engineWall: engineWallLabor(r) };
  });
  const swapWall = (list, formFn, appliesFn) => list.map((r) => {
    if (r.cls.comp === '바닥단독' || !appliesFn(r)) return r;
    const delta = formFn(r.size) - r.engineWall;
    return { ...r, predCost: r.predCost + delta, predClient: r.predClient + delta * r.cfRatio };
  });
  const isFull = (r) => r.cls.tier === 'full';
  const variants = {
    base: wp,
    cf1: wp.map((r) => ({ ...r, ...compositionCounterfactual(r, 1) })),
    cf3,
    cf3Step05FullOnly: swapWall(cf3, WALL_LABOR_FORMS.pumStep05, isFull),
    cf3Ceil1FullOnly: swapWall(cf3, WALL_LABOR_FORMS.pumCeil1, isFull),
    cf3FullAll: swapWall(cf3, WALL_LABOR_FORMS.fullContinuous, () => true),
    cf3Step05All: swapWall(cf3, WALL_LABOR_FORMS.pumStep05, () => true),
    cf3Ceil1All: swapWall(cf3, WALL_LABOR_FORMS.pumCeil1, () => true),
    cf3PurePropAll: swapWall(cf3, WALL_LABOR_FORMS.pureProportional, () => true),
    // 구성·종류 식별 결합안: 실크 명시 행만 품수, 그 외 현행 유지
    cf3Step05Silk: swapWall(cf3, WALL_LABOR_FORMS.pumStep05, (r) => r.cls.silk),
    cf3Step05SilkOrTier: swapWall(cf3, WALL_LABOR_FORMS.pumStep05, (r) => r.cls.silk || !!r.cls.tier),
    // 결합안+무명시 중간 가정: 실크·바탕 명시는 품수, 무명시는 현행과
    // 품수의 중간값 (12탄 무명시 기본 구성 정책의 노무판 민감도)
    cf3Step05SilkOrTierMidUnknown: swapWall(
      swapWall(cf3, WALL_LABOR_FORMS.pumStep05, (r) => r.cls.silk || !!r.cls.tier),
      (p) => Math.round((WALL_LABOR_FORMS.currentStep(p) + WALL_LABOR_FORMS.pumStep05(p)) / 2),
      (r) => !r.cls.silk && !r.cls.tier,
    ),
  };
  const wpById = new Map(wp.map((r) => [r.id, r]));
  const variantSummary = Object.fromEntries(Object.entries(variants).map(([name, list]) => {
    const byId = new Map(list.map((r) => [r.id, r]));
    return [name, {
      wp: slice(list),
      comp: byComp(list),
      repr: slice(repr.map((r) => (byId.has(r.id) ? { ...r, predClient: byId.get(r.id).predClient, predCost: byId.get(r.id).predCost } : r))),
      diffFromCf3N: list.filter((r, i) => r.predCost !== cf3[i].predCost).length,
    }];
  }));

  // ④ 식별 커버리지: 품수 테이블 셀을 확정할 수 있는 행 비율
  const wallRows = wp.filter((r) => r.cls.comp !== '바닥단독');
  const coverage = {
    wallRows: wallRows.length,
    silkKnown: wallRows.filter((r) => r.cls.silk).length,
    tierKnown: wallRows.filter((r) => r.cls.tier).length,
    silkOrTier: wallRows.filter((r) => r.cls.silk || r.cls.tier).length,
    neither: wallRows.filter((r) => !r.cls.silk && !r.cls.tier).length,
    floorRows: wp.filter((r) => r.cls.comp !== '도배단독').length,
    floorKindKnown: wp.filter((r) => r.cls.comp !== '도배단독' && r.cls.floor).length,
  };

  return {
    criteria: LABOR_CRITERIA,
    pool: POOL_META,
    repr: slice(repr),
    wp: slice(wp),
    explicit,
    dogeupSummary,
    sizeTable,
    variants: variantSummary,
    coverage,
    // 핀용: cf3 labor 줄 vs 벽+바닥 노무 산식 미러 최대 차이 (만원)
    mirrorMaxDiff,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const t0 = Date.now();
  const r = runWallpaperLaborShadow();
  const line = (label, s) => console.log(s.n
    ? `${label} n=${s.n} MAPE ${s.mape}% bias중앙 ${s.biasMedian}% 과소30+ ${s.under30}% 과대30+ ${s.over30}%`
    : `${label} n=0`);
  console.log(`풀 수집 ${r.pool.collected}·임베딩 ${r.pool.embedded} / 대표 n=${r.repr.n} MAPE ${r.repr.mape}% / 도배 n=${r.wp.n} MAPE ${r.wp.mape}% / ${((Date.now() - t0) / 1000).toFixed(1)}초`);
  console.log(`사전 정의: ${r.criteria.preregistered}`);
  console.log('\n[① 품수 명시 행 — 벽 전면]');
  for (const x of r.explicit.wallFull) console.log(`${x.id} ${x.size}평 ${x.comp} 실크=${x.silk} 바탕=${x.tier || '무명시'} 기술자 ${x.techPum}품${x.techAmount ? ` ${x.techAmount}만(품당 ${x.unitPerPum}만)` : ''} 보조 ${x.auxPum || 0}품 품/평 ${x.pumPerPyung}`);
  console.log(`부분범위 명시 ${JSON.stringify(r.explicit.wallPartial)} / 바닥 명시 ${JSON.stringify(r.explicit.floor)}`);
  console.log(`품/평 중앙 ${r.explicit.pumPerPyungMed} · 회귀 품=${r.explicit.regression.intercept}+${r.explicit.regression.slopePerPyung}×평 (1품=${r.explicit.regression.pyungPerPum}평) · 보조 병기 ${r.explicit.auxRows}행`);
  for (const [form, v] of Object.entries(r.explicit.formFit)) console.log(`형태 ${form}: 품 MAPE ${v.pumMapePct}% bias중앙 ${v.pumBiasMedPct}%`);
  console.log('\n[도급 면적 비례 행]');
  for (const [k, v] of Object.entries(r.dogeupSummary)) console.log(`${k} n=${v.n} 단가중앙 ${v.unitMed}원/㎡ ㎡/평 중앙 ${v.sqmPerPyungMed}`);
  console.log('\n[② 벽 노무 규모표 만원]');
  for (const s of r.sizeTable) console.log(`${s.pyung}평 현행계단 ${s.currentStep}(${s.currentPum}품) 풀공정연속 ${s.fullContinuous} 품수0.5계단 ${s.pumStep05} 품수1품올림 ${s.pumCeil1} 단순비례 ${s.pureProportional}`);
  console.log('\n[③ 반사실 — cf3 위 벽 노무 교체]');
  for (const [name, v] of Object.entries(r.variants)) {
    line(`${name} 도배 (cf3와 다른 행 ${v.diffFromCf3N})`, v.wp);
    line(`  ${name} 대표`, v.repr);
    for (const [c, s] of Object.entries(v.comp)) line(`  ${name} ${c}`, s);
  }
  console.log('\n[④ 식별 커버리지]', JSON.stringify(r.coverage));
  console.log(`노무 산식 미러 최대 차이 ${r.mirrorMaxDiff}만 (cf3 labor 줄 대조)`);
}
