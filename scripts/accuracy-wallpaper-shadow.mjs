// 도배 잔차 분해 섀도 (2026-12-24, 정확도 착수 12탄)
//
// 질문: 123차 조건부 섀도에서 도배·장판 bias중앙 -41.1%(전부 켠 뒤,
// 오차 기여 26.5%)가 축 차이 규모를 초과했다. 도배가 대표 MAPE의
// 최대 기여 공종인지, 잔차가 무엇으로 설명되는지 분해한다.
// 측정·병기 전용 — 가격 계수·가격정책·대표 지표 정의(structured·
// 부분철거 제외) 무변경, 커밋·푸시·배포 없음. 재보정 형태와 목적함수
// (과소 방어 vs MAPE)는 Don 결정이다.
//
// 【사전 정의 — 오차에 맞춘 조정 금지】
// 분류는 제목+범위요약(note) 텍스트만 읽는다. 금액 숫자는 분류에 쓰지
// 않는다(평당 분포는 결과 기술용으로만 낸다).
// - 구성: 제목 '도배·장판'=동시 합산행, 제목 '마루·바닥'/'N평 마루'=
//   바닥단독, 요약 '도배+장판/도배+마루' 합산 문구=동시, 그 외 도배단독.
//   structured replay는 요약을 투입하지 않아 전 행을 합지 도배+1.8T
//   장판 동시로 계산한다 — 이 가정과 실제 구성의 어긋남이 분해 대상이다.
// - 실크: 요약 '실크|디아망'. 바닥 종류: 요약에서 '마루/장판' 모호
//   표기를 지운 뒤 강마루 > 5T/엑스컴포트 > 2.7T > 2.2T > 마루 > 장판
//   순으로 명시만 인정(무명시는 무명시로 남긴다).
// - 바탕: 삼중지|퍼티|각대=풀공정(full), 띄움|부직포|공간도배=mid.
// - 부가: 걸레받이·보양·몰딩 긍정 언급(11탄 extras 파서와 동일 행 집합
//   확인용으로 원문 언급도 병기), 수평보수|면고르기|레벨링 별도.
// - 천장: 벽·천장|벽면+천장|천장까지|천장 도배|천장만 긍정 명시와
//   '천장 포함 여부 미명시'류 문구를 분리한다. 14탄에서 천장 파서가
//   미명시·미기록·확인 불가 문구를 걷어내도록 고쳐 오인 건수는 0이
//   기대값이다(같은 정의를 construction.js와 공유한다).
// - 부분범위 플래그: 천장만|벽 도배 없음|부분 범위|부분 인테리어|
//   부분공사|부분 리모델링|부분손보기|전 공간 범위인지 확정 불가|
//   전면 바닥 시공비로 단정 금지|직접 비교 금지. 제외 근거가 아니라
//   식별 가능성·민감도 병기용이다(대표 정의 무변경).
// - 평수 구간: ~24 / 25~34 / 35~44 / 45+.
//
// 반사실(계수 무변경, 기존 엔진 재계산):
// ① 부가공정만: 11탄 counterfactualRow '도배부가'(걸레받이·보양 양의
//    차이만) 정보 행 재가격 + 전 행 부가 가산 민감도(상한 참고).
// ② 구성 명시 단계: 분류된 구성·실크·바닥 종류를 합성 notes로 엔진에
//    투입(1단계) → +걸레받이·수평보수 언급 줄·보양 8만(2단계) →
//    +바탕 티어 입력(3단계) → +기존 마감 제거 포함 명시(4단계).
//    종류 무명시 동시행은 현행 1.8T 가정을 유지한다. 동시 무명시를
//    실크·강마루로 가정하는 변형은 모집단 가정 민감도로 따로 낸다.
// ③ 일괄 스케일: 도배 예측 ×k 그리드(in-sample)와 클러스터 4-fold CV
//    (중앙비율 / MAPE최적 / ±30% 이탈최소 목적함수별), 구성별·구성×
//    금액기준별 스케일 CV. 스케일은 평당 계수 인상과 거의 동등한
//    형태 진단이며 가격 반영이 아니다. 엔진 계수가 이 풀에서 보정돼
//    진짜 holdout이 아니고, 구성 분류는 라벨 텍스트에서 온다.
import { POOL_ROWS, POOL_META } from '../src/lib/referencePool.js';
import { decodePoolRow } from '../src/lib/frozenMeasure.js';
import { replayPool, summarizeReplay, clusterFoldOf } from '../src/lib/replayMeasure.js';
import { identifyInfoOf, counterfactualRow } from '../src/lib/conditionalShadow.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { composeCase } from '../src/lib/storage.js';
import { WALLPAPER_CEILING_UNKNOWN_RE } from '../src/lib/construction.js';

export const WALLPAPER_CRITERIA = {
  preregistered: '2026-12-24 제목·요약 표기 형태에서 고정 — 오차에 맞춘 조정 금지, 금액 숫자는 분류에 미사용',
  composition: '제목 도배·장판=동시, 마루·바닥/N평 마루=바닥단독, 요약 도배+장판 합산=동시, 그 외 도배단독',
};

export function classifyWallpaper(row) {
  const title = row.title || '';
  const note = row.note || '';
  let comp;
  if (/도배·장판/.test(title)) comp = '동시';
  else if (/마루·바닥|평 마루$/.test(title)) comp = '바닥단독';
  else if (/도배\+장판|도배\+마루/.test(note)) comp = '동시';
  else comp = '도배단독';
  const noAmb = note.replace(/마루\/장판/g, '').replace(/바닥재/g, '');
  let floor = '';
  if (/강마루/.test(noAmb) && !/기존 강마루 유지|강마루 유지/.test(noAmb)) floor = '강마루';
  else if (/5T|엑스컴포트/.test(noAmb)) floor = '5.0T 장판';
  else if (/2\.7T/.test(noAmb)) floor = '2.7T 장판';
  else if (/2\.2T/.test(noAmb)) floor = '2.2T 장판';
  else if (/마루/.test(noAmb) && !/마루 유지/.test(noAmb)) floor = '마루';
  else if (/장판/.test(noAmb) && comp !== '도배단독') floor = '장판';
  const ceilingUnk = WALLPAPER_CEILING_UNKNOWN_RE.test(note);
  return {
    comp,
    silk: /실크|디아망/.test(note),
    floor,
    tier: /삼중지|퍼티|각대/.test(note) ? 'full' : /띄움|부직포|공간도배/.test(note) ? 'mid' : '',
    baseboard: /걸레받이/.test(note),
    protect: /보양/.test(note),
    molding: /몰딩/.test(note),
    leveling: /수평\s*보수|수평보수|면\s*고르기|면고르기|레벨링/.test(note),
    ceilingPos: !ceilingUnk && /벽[·+]천장|벽면\+천장|천장까지|천장 도배|천장만|거실 벽·천장/.test(note),
    ceilingUnk,
    stripIncl: /(기존 벽지 제거|벽지 제거|기존 장판 철거|기존 마루 철거|마루철거|장판 철거)[^,.]{0,14}(포함|명시)|철거 후 시공|철거·시공/.test(note),
    partial: /천장만|벽 도배 없음|부분 범위|부분 인테리어|부분공사|부분 리모델링|부분손보기|전 공간 범위인지 확정 불가|전면 바닥 시공비로 단정 금지|직접 비교 금지/.test(`${title} ${note}`),
  };
}

const med = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const q = (xs, p) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
};
const predOf = (r) => (r.margin0 ? r.predCost : r.predClient);
const errOf = (r) => Math.abs(predOf(r) - r.amount) / r.amount;
const r1 = (x) => (x === null || x === undefined || !Number.isFinite(x) ? null : +x.toFixed(1));
const r3 = (x) => (x === null || x === undefined || !Number.isFinite(x) ? null : +x.toFixed(3));

// 구성 명시 반사실 재가격. step 1 구성·종류, 2 +부가 언급, 3 +바탕
// 티어, 4 +기존 마감 제거 포함 명시. assumePremium: 동시 종류 무명시를
// 실크·강마루로 가정(모집단 가정 민감도, 정보 반사실 아님).
export function compositionCounterfactual(r, step, { assumePremium = false } = {}) {
  const cls = { ...r.cls };
  if (assumePremium && cls.comp === '동시') {
    if (!cls.floor) cls.floor = '강마루';
    if (!cls.silk) cls.silk = true;
  }
  const wall = cls.silk ? '실크 도배' : '도배';
  let notes;
  if (cls.comp === '도배단독') notes = `${r.size}평 ${wall}만`;
  else if (cls.comp === '바닥단독') notes = `${r.size}평 ${cls.floor || '장판'}만`;
  else notes = `${r.size}평 ${wall} ${cls.floor || '장판'}`;
  if (step >= 2 && cls.comp !== '도배단독') {
    if (cls.baseboard) notes += ' 걸레받이';
    if (cls.leveling) notes += ' 수평 보수';
  }
  if (step >= 4 && cls.stripIncl) notes += ' 기존 벽지 제거';
  const c = composeCase({ trade: 'wallpaper', patch: { notes, sizeValue: String(r.size), sizeUnit: '평', region: '안동' } });
  c.placeAnswer = r.row.place === 'c' ? 'commercial' : 'residential';
  if (step >= 3 && cls.tier && cls.comp !== '바닥단독') c.wallpaper = { ...c.wallpaper, baseTier: cls.tier };
  const e = computeEstimate(c);
  const add = step >= 2 && cls.protect ? 8 : 0; // 보양 기존 단가(site.protect) — 엔진 줄이 없어 가산
  return { predClient: e.clientPrice + add, predCost: Math.round(e.totalDirectCost) + add };
}

const scaled = (list, k) => list.map((r) => ({ ...r, predClient: r.predClient * k, predCost: r.predCost * k }));
const ratioMed = (l) => med(l.map((r) => r.amount / predOf(r)));
function gridBest(list, score) {
  let bk = 1; let be = Infinity;
  for (let k = 0.6; k <= 2.401; k += 0.01) {
    const e = score(summarizeReplay(scaled(list, k)));
    if (e < be) { be = e; bk = +k.toFixed(2); }
  }
  return bk;
}
const mapeBest = (l) => gridBest(l, (s) => s.mape);
const bandBest = (l) => gridBest(l, (s) => s.under30 + s.over30);

// 클러스터 4-fold CV 스케일. keyFn으로 셀을 나누면 셀별 계수(학습
// 표본 5건 미만 셀은 전체 계수로 후퇴). fold 계수 범위를 함께 낸다.
function cvScale(list, keyFn, choose) {
  const out = [];
  const ks = {};
  for (let f = 0; f < 4; f += 1) {
    const train = list.filter((r) => clusterFoldOf(r) !== f);
    const test = list.filter((r) => clusterFoldOf(r) === f);
    const kAll = choose(train);
    for (const r of test) {
      const key = keyFn ? keyFn(r) : '전체';
      const tr = keyFn ? train.filter((x) => keyFn(x) === key) : train;
      const k = tr.length >= 5 ? choose(tr) : kAll;
      (ks[key] = ks[key] || []).push(r3(k));
      out.push({ ...r, predClient: r.predClient * k, predCost: r.predCost * k });
    }
  }
  const kRange = Object.fromEntries(Object.entries(ks).map(([key, v]) => [key, [Math.min(...v), Math.max(...v)]]));
  return { ...summarizeReplay(out), kRange };
}

export function runWallpaperShadow() {
  const poolById = new Map(POOL_ROWS.map(decodePoolRow).map((r) => [r.id, r]));
  const repr = replayPool(POOL_ROWS, { mode: 'structured', cache: new Map() }).results
    .filter((r) => r.group !== '부분철거');
  const wp = repr.filter((r) => r.trade === 'wallpaper').map((r) => {
    const row = poolById.get(r.id);
    return { ...r, row, info: identifyInfoOf(row), cls: classifyWallpaper(row) };
  });
  const totalErr = repr.reduce((s, r) => s + errOf(r), 0);
  const slice = (list) => ({
    ...summarizeReplay(list),
    errSharePct: totalErr ? r1(100 * list.reduce((s, r) => s + errOf(r), 0) / totalErr) : null,
    contribPp: r1(100 * list.reduce((s, r) => s + errOf(r), 0) / repr.length),
  });
  const byGroup = Object.fromEntries([...new Set(repr.map((r) => r.group))]
    .map((g) => [g, slice(repr.filter((r) => r.group === g))]));
  const strata = {
    margin0: slice(wp.filter((r) => r.margin0)),
    client: slice(wp.filter((r) => !r.margin0)),
    gradeA: slice(wp.filter((r) => r.grade === 'A')),
    gradeB: slice(wp.filter((r) => r.grade === 'B')),
    detail: slice(wp.filter((r) => r.detail)),
    nodetail: slice(wp.filter((r) => !r.detail)),
    comp: Object.fromEntries(['도배단독', '바닥단독', '동시'].map((c) => [c, slice(wp.filter((r) => r.cls.comp === c))])),
    compMargin0: Object.fromEntries(['도배단독', '바닥단독', '동시'].flatMap((c) => [true, false]
      .map((m) => [`${c}/${m ? '마진0' : '손님가'}`, slice(wp.filter((r) => r.cls.comp === c && r.margin0 === m))]))),
    sizeBand: Object.fromEntries([['~24평', 0, 24], ['25~34평', 25, 34], ['35~44평', 35, 44], ['45평+', 45, 9999]]
      .map(([label, lo, hi]) => [label, slice(wp.filter((r) => r.size >= lo && r.size <= hi))])),
    silk: slice(wp.filter((r) => r.cls.silk)),
    noSilk: slice(wp.filter((r) => !r.cls.silk)),
    floorMaru: slice(wp.filter((r) => /마루/.test(r.cls.floor))),
    floorJangpan: slice(wp.filter((r) => /장판/.test(r.cls.floor))),
    floorUnknown: slice(wp.filter((r) => !r.cls.floor)),
    tierFull: slice(wp.filter((r) => r.cls.tier === 'full')),
    tierMid: slice(wp.filter((r) => r.cls.tier === 'mid')),
    tierUnknown: slice(wp.filter((r) => !r.cls.tier)),
    baseboard: slice(wp.filter((r) => r.cls.baseboard)),
    protect: slice(wp.filter((r) => r.cls.protect)),
    molding: slice(wp.filter((r) => r.cls.molding)),
    extrasMention: slice(wp.filter((r) => r.cls.baseboard || r.cls.protect || r.cls.molding)),
    extrasNone: slice(wp.filter((r) => !(r.cls.baseboard || r.cls.protect || r.cls.molding))),
    leveling: slice(wp.filter((r) => r.cls.leveling)),
    roomsInfo: slice(wp.filter((r) => r.info.rooms)),
    ceilingPos: slice(wp.filter((r) => r.cls.ceilingPos)),
    ceilingUnk: slice(wp.filter((r) => r.cls.ceilingUnk)),
    ceilingNone: slice(wp.filter((r) => !r.cls.ceilingPos && !r.cls.ceilingUnk)),
    partial: slice(wp.filter((r) => r.cls.partial)),
    notPartial: slice(wp.filter((r) => !r.cls.partial)),
  };
  // 평당 분포: 실제 vs 엔진 역산(matched 예측/평수)
  const perPyung = (list) => (list.length ? {
    n: list.length,
    actualMed: r1(med(list.map((r) => r.amount / r.size))),
    actualP25: r1(q(list.map((r) => r.amount / r.size), 0.25)),
    actualP75: r1(q(list.map((r) => r.amount / r.size), 0.75)),
    engineMed: r1(med(list.map((r) => predOf(r) / r.size))),
    ratioMed: r3(ratioMed(list)),
  } : { n: 0 });
  const perPyungBy = {
    all: perPyung(wp),
    margin0: perPyung(wp.filter((r) => r.margin0)),
    client: perPyung(wp.filter((r) => !r.margin0)),
    comp: Object.fromEntries(['도배단독', '바닥단독', '동시'].map((c) => [c, perPyung(wp.filter((r) => r.cls.comp === c))])),
    dongsiFloorUnknown: perPyung(wp.filter((r) => r.cls.comp === '동시' && !r.cls.floor)),
    dongsiFloorKnown: perPyung(wp.filter((r) => r.cls.comp === '동시' && r.cls.floor)),
  };
  // 엔진 구성별 평당 역산 (24평 기준, 손님가/원가)
  const enginePerPyung = Object.fromEntries([
    ['합지+1.8T 장판(현행 가정)', '24평 도배 장판'],
    ['실크+강마루', '24평 실크 도배 강마루'],
    ['실크 도배만', '24평 실크 도배만'],
    ['합지 도배만', '24평 도배만'],
    ['강마루만', '24평 강마루만'],
    ['1.8T 장판만', '24평 장판만'],
  ].map(([label, notes]) => {
    const c = composeCase({ trade: 'wallpaper', patch: { notes, sizeValue: '24', sizeUnit: '평', region: '안동' } });
    c.placeAnswer = 'residential';
    const e = computeEstimate(c);
    return [label, { client: r1(e.clientPrice / 24), cost: r1(e.totalDirectCost / 24) }];
  }));
  // 반사실 단계
  const wpById = new Map(wp.map((r) => [r.id, r]));
  const cfSteps = {};
  for (const step of [1, 2, 3, 4]) {
    const cf = wp.map((r) => ({ ...r, ...compositionCounterfactual(r, step) }));
    cfSteps[step] = {
      wp: slice(cf),
      repr: slice(repr.map((r) => (wpById.has(r.id) ? { ...r, ...compositionCounterfactual(wpById.get(r.id), step) } : r))),
      comp: Object.fromEntries(['도배단독', '바닥단독', '동시'].map((c) => [c, slice(cf.filter((r) => r.cls.comp === c))])),
    };
  }
  const assumeCf = wp.map((r) => ({ ...r, ...compositionCounterfactual(r, 3, { assumePremium: true }) }));
  const extrasInfo = wp.filter((r) => r.info.extras.wallpaper);
  const extrasCf = extrasInfo.map((r) => ({ ...r, ...counterfactualRow(r.row, r.info, new Set(['도배부가'])) }));
  const universalExtras = wp.map((r) => {
    const add = (r.cls.comp !== '도배단독' ? Math.round(r.size * 3 * 0.65) : 0) + 8;
    return { ...r, predClient: r.predClient + add, predCost: r.predCost + add };
  });
  const wpCf3 = wp.map((r) => ({ ...r, ...compositionCounterfactual(r, 3) }));
  const scaleGrid = [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.85, 2].map((k) => ({ k, ...summarizeReplay(scaled(wp, k)) }));
  return {
    criteria: WALLPAPER_CRITERIA,
    pool: POOL_META,
    repr: slice(repr),
    byGroup,
    wp: slice(wp),
    strata,
    perPyungBy,
    enginePerPyung,
    cfSteps,
    assumePremium: { wp: slice(assumeCf), dongsi: slice(assumeCf.filter((r) => r.cls.comp === '동시')) },
    extras: { infoBase: slice(extrasInfo), infoCf: slice(extrasCf), universal: slice(universalExtras) },
    partialSensitivity: {
      ids: wp.filter((r) => r.cls.partial).map((r) => r.id),
      reprExcl: slice(repr.filter((r) => !wpById.get(r.id)?.cls.partial)),
    },
    ceilingParser: {
      parserIncludedN: wp.filter((r) => r.info.ceiling === 'included').length,
      unkMisreadN: wp.filter((r) => r.info.ceiling === 'included' && r.cls.ceilingUnk).length,
      roomsInfoN: wp.filter((r) => r.info.rooms).length,
    },
    scale: {
      grid: scaleGrid,
      inSample: { ratioMed: r3(ratioMed(wp)), mapeBestK: mapeBest(wp), bandBestK: bandBest(wp) },
      compRatioMed: Object.fromEntries(['도배단독', '바닥단독', '동시']
        .map((c) => [c, r3(ratioMed(wp.filter((r) => r.cls.comp === c)))])),
      compMapeBestK: Object.fromEntries(['도배단독', '바닥단독', '동시']
        .map((c) => [c, mapeBest(wp.filter((r) => r.cls.comp === c))])),
      cvUniformRatio: cvScale(wp, null, ratioMed),
      cvUniformMape: cvScale(wp, null, mapeBest),
      cvUniformBand: cvScale(wp, null, bandBest),
      cvCompRatio: cvScale(wp, (r) => r.cls.comp, ratioMed),
      cvCompMape: cvScale(wp, (r) => r.cls.comp, mapeBest),
      cvCompMarginRatio: cvScale(wp, (r) => `${r.cls.comp}/${r.margin0 ? '마진0' : '손님가'}`, ratioMed),
      cvCompRatioSqrt: cvScale(wp, (r) => r.cls.comp, (l) => Math.sqrt(ratioMed(l))),
      cvCf3UniformRatio: cvScale(wpCf3, null, ratioMed),
      cvCf3CompMape: cvScale(wpCf3, (r) => r.cls.comp, mapeBest),
    },
    topContributors: [...wp].sort((a, b) => errOf(b) - errOf(a)).slice(0, 10)
      .map((r) => ({ id: r.id, comp: r.cls.comp, errPct: r1(100 * errOf(r)), partial: r.cls.partial })),
    rows: wp.map((r) => ({ id: r.id, comp: r.cls.comp, floor: r.cls.floor, silk: r.cls.silk, partial: r.cls.partial })),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const t0 = Date.now();
  const r = runWallpaperShadow();
  const line = (label, s) => console.log(s.n
    ? `${label} n=${s.n} MAPE ${s.mape}% bias중앙 ${s.biasMedian}% bias평균 ${s.biasMean}% 과소30+ ${s.under30}% 과대30+ ${s.over30}% 기여 ${s.errSharePct}%(${s.contribPp}%p)`
    : `${label} n=0`);
  console.log(`풀 수집 ${r.pool.collected}·임베딩 ${r.pool.embedded} / 대표 n=${r.repr.n} MAPE ${r.repr.mape}% / ${((Date.now() - t0) / 1000).toFixed(1)}초`);
  console.log(`사전 정의: ${r.criteria.preregistered}`);
  console.log('\n[공종군별 대표 오차 기여]');
  for (const [g, s] of Object.entries(r.byGroup)) line(g, s);
  console.log('\n[도배 층화]');
  line('도배 전체', r.wp);
  line('마진0', r.strata.margin0); line('손님가', r.strata.client);
  line('등급 A', r.strata.gradeA); line('등급 B', r.strata.gradeB);
  line('범위확인', r.strata.detail); line('범위미기록', r.strata.nodetail);
  for (const [c, s] of Object.entries(r.strata.comp)) line(`구성 ${c}`, s);
  for (const [c, s] of Object.entries(r.strata.compMargin0)) line(`구성×기준 ${c}`, s);
  for (const [c, s] of Object.entries(r.strata.sizeBand)) line(`평수 ${c}`, s);
  line('실크 명시', r.strata.silk); line('실크 무명시', r.strata.noSilk);
  line('바닥 마루 명시', r.strata.floorMaru); line('바닥 장판 명시', r.strata.floorJangpan); line('바닥 종류 무명시', r.strata.floorUnknown);
  line('바탕 풀공정', r.strata.tierFull); line('바탕 mid', r.strata.tierMid); line('바탕 무명시', r.strata.tierUnknown);
  line('걸레받이 언급', r.strata.baseboard); line('보양 언급', r.strata.protect); line('몰딩 언급', r.strata.molding);
  line('부가 언급', r.strata.extrasMention); line('부가 무언급', r.strata.extrasNone); line('수평보수 언급', r.strata.leveling);
  line('방 개수 정보', r.strata.roomsInfo);
  line('천장 긍정 명시', r.strata.ceilingPos); line('천장 미명시 문구', r.strata.ceilingUnk); line('천장 무언급', r.strata.ceilingNone);
  console.log(`천장 파서 포함 판정 ${r.ceilingParser.parserIncludedN}건 중 미명시 문구 오인 ${r.ceilingParser.unkMisreadN}건 / 방 개수 정보 ${r.ceilingParser.roomsInfoN}건`);
  line('부분범위 플래그', r.strata.partial); line('부분범위 아님', r.strata.notPartial);
  console.log(`부분범위 행 ${r.partialSensitivity.ids.join(', ')} / 제외 민감도 대표 MAPE ${r.partialSensitivity.reprExcl.mape}% (n=${r.partialSensitivity.reprExcl.n}, 대표 정의 무변경 병기)`);
  console.log('\n[평당 분포 — 실제 vs 엔진 역산, 만원/평]');
  const pp = (label, v) => console.log(v.n ? `${label} n=${v.n} 실제 중앙 ${v.actualMed} (p25 ${v.actualP25}~p75 ${v.actualP75}) 엔진 중앙 ${v.engineMed} 비율중앙 ${v.ratioMed}` : `${label} n=0`);
  pp('도배 전체', r.perPyungBy.all); pp('마진0', r.perPyungBy.margin0); pp('손님가', r.perPyungBy.client);
  for (const [c, v] of Object.entries(r.perPyungBy.comp)) pp(`구성 ${c}`, v);
  pp('동시 바닥 무명시', r.perPyungBy.dongsiFloorUnknown); pp('동시 바닥 명시', r.perPyungBy.dongsiFloorKnown);
  for (const [label, v] of Object.entries(r.enginePerPyung)) console.log(`엔진 역산 ${label}: 손님가 평당 ${v.client}만 · 원가 평당 ${v.cost}만`);
  console.log('\n[반사실 — 계수 무변경]');
  line('부가 정보 행 기준', r.extras.infoBase); line('부가 정보 행 부가 반영', r.extras.infoCf);
  line('전 행 부가 가산 민감도(상한)', r.extras.universal);
  for (const step of [1, 2, 3, 4]) {
    line(`구성 명시 ${step}단계 도배`, r.cfSteps[step].wp);
    line(`구성 명시 ${step}단계 대표`, r.cfSteps[step].repr);
    for (const [c, s] of Object.entries(r.cfSteps[step].comp)) line(`  ${step}단계 ${c}`, s);
  }
  line('3단계+동시 무명시 실크·강마루 가정 도배(모집단 민감도)', r.assumePremium.wp);
  line('3단계+가정 동시만', r.assumePremium.dongsi);
  console.log('\n[일괄 스케일 그리드 in-sample]');
  for (const g of r.scale.grid) console.log(`k=${g.k} MAPE ${g.mape}% bias중앙 ${g.biasMedian}% 과소30+ ${g.under30}% 과대30+ ${g.over30}% wMAPE2 ${g.wmape2}%`);
  console.log(`중앙비율 ${r.scale.inSample.ratioMed} · MAPE최적 k=${r.scale.inSample.mapeBestK} · ±30이탈최소 k=${r.scale.inSample.bandBestK}`);
  console.log(`구성별 중앙비율 ${JSON.stringify(r.scale.compRatioMed)} · 구성별 MAPE최적 k ${JSON.stringify(r.scale.compMapeBestK)}`);
  console.log('\n[클러스터 4-fold CV 스케일 — 목적함수별]');
  const cv = (label, s) => console.log(`${label} MAPE ${s.mape}% bias중앙 ${s.biasMedian}% 과소30+ ${s.under30}% 과대30+ ${s.over30}% wMAPE2 ${s.wmape2}% k범위 ${JSON.stringify(s.kRange)}`);
  cv('일괄 중앙비율', r.scale.cvUniformRatio);
  cv('일괄 MAPE최적', r.scale.cvUniformMape);
  cv('일괄 ±30이탈최소', r.scale.cvUniformBand);
  cv('구성별 중앙비율', r.scale.cvCompRatio);
  cv('구성별 MAPE최적', r.scale.cvCompMape);
  cv('구성×금액기준 중앙비율', r.scale.cvCompMarginRatio);
  cv('구성별 중앙비율^0.5 부분교정', r.scale.cvCompRatioSqrt);
  cv('구성명시 3단계 후 일괄 중앙비율', r.scale.cvCf3UniformRatio);
  cv('구성명시 3단계 후 구성별 MAPE최적', r.scale.cvCf3CompMape);
  console.log('도배 상위 오차 행:', r.topContributors.map((x) => `${x.id}(${x.comp} ${x.errPct}%${x.partial ? ' 부분' : ''})`).join(' · '));
}
