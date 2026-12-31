// 도배 잔차 분해 섀도 핀 (2026-12-24, 정확도 착수 12탄)
// - 도배 잔차가 구성(도배단독/바닥단독/동시 합산행)·종류(실크/강마루
//   vs 현행 합지+1.8T 가정) 어긋남으로 설명되는지, 일괄 스케일과
//   구성별 스케일의 CV가 목적함수에 따라 어떻게 갈리는지 고정한다.
//   상세·판정은 ~/workspace/ai-site-manager/accuracy-wallpaper-residual-2026-12-24.md.
// - 측정·병기 전용이다. 대표 정의·라벨·가격 계수·가격정책을 바꾸지
//   않으며, 재보정 형태·목적함수 선택은 Don 결정이다.
// - 풀은 라운드마다 자라므로 정확 건수 대신 정의·관계·밴드를 고정한다.
//   밴드를 벗어나면 분류 정의를 오차에 맞춰 고치지 말고 요약 표기
//   패턴부터 다시 확인한다.
import { POOL_ROWS } from '../src/lib/referencePool.js';
import { replayPool } from '../src/lib/replayMeasure.js';
import { classifyWallpaper, runWallpaperShadow } from '../scripts/accuracy-wallpaper-shadow.mjs';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const clsOf = (title, note) => classifyWallpaper({ title, note });

// 분류 정의 핀 — 제목·요약 표기만, 금액 숫자는 읽지 않는다
ok(clsOf('서울 34평 도배·장판', '도배 약400만+마루/장판 약350만 합산').comp === '동시'
  && clsOf('서울 34평 도배·장판', '도배 약400만+마루/장판 약350만 합산').floor === '',
  '제목 도배·장판은 동시, 마루/장판 모호 표기는 바닥 종류 무명시');
ok(clsOf('경기 25평 도배', '실크 LX 디아망 14롤+삼중지 초배·부분퍼티').comp === '도배단독'
  && clsOf('경기 25평 도배', '실크 LX 디아망 14롤+삼중지 초배·부분퍼티').silk
  && clsOf('경기 25평 도배', '실크 LX 디아망 14롤+삼중지 초배·부분퍼티').tier === 'full',
  '실크·삼중지·퍼티 명시는 실크+풀공정 바탕');
ok(clsOf('경기 48평 마루·바닥', '강마루 도급+걸레받이+수평 보수').comp === '바닥단독'
  && clsOf('경기 48평 마루·바닥', '강마루 도급+걸레받이+수평 보수').floor === '강마루',
  '제목 마루·바닥은 바닥단독, 강마루 명시 인정');
ok(clsOf('부산 24평 도배', '벽면+천장 실크벽지, 장판은 기존 강마루 유지').floor === '',
  '기존 강마루 유지는 바닥 시공 종류 답 아님');
ok(clsOf('경기 34평 도배·장판', '도배 방 개수·천장 포함 여부 미명시').ceilingUnk
  && !clsOf('경기 34평 도배·장판', '도배 방 개수·천장 포함 여부 미명시').ceilingPos,
  '천장 포함 여부 미명시 문구는 천장 긍정 명시 아님');
ok(clsOf('경기 24평 도배', '천장만 실크 도배, 벽 도배 없음').partial,
  '천장만·벽 도배 없음은 부분범위 플래그');

const structured = replayPool(POOL_ROWS, { mode: 'structured', cache: new Map() }).results;
const predBefore = structured.map((r) => `${r.id}:${r.predClient}:${r.predCost}`).join('|');
const r = runWallpaperShadow();
ok(structured.map((x) => `${x.id}:${x.predClient}:${x.predCost}`).join('|') === predBefore,
  '섀도는 구조화 예측 금액을 바꾸지 않는다 (금액 불변)');

// 기여 구조 — 도배는 최대 기여가 아니지만 bias가 가장 깊다
ok(r.byGroup['전체철거'].errSharePct > r.wp.errSharePct,
  `대표 오차 기여 전체철거 ${r.byGroup['전체철거'].errSharePct}% > 도배 ${r.wp.errSharePct}% (최대 기여 아님)`);
ok(r.wp.biasMedian <= -35 && r.wp.under30 >= 55,
  `도배 bias중앙 ${r.wp.biasMedian}% 과소30+ ${r.wp.under30}% (가장 깊은 과소 편향)`);
ok(r.strata.comp['동시'].biasMedian <= -50 && r.strata.comp['동시'].under30 >= 90,
  `동시 합산행 bias중앙 ${r.strata.comp['동시'].biasMedian}% 과소30+ ${r.strata.comp['동시'].under30}% (잔차의 핵)`);
ok(r.strata.comp['도배단독'].mape < r.strata.comp['동시'].mape - 15,
  `도배단독 MAPE ${r.strata.comp['도배단독'].mape}% << 동시 ${r.strata.comp['동시'].mape}%`);
ok(r.strata.nodetail.n === 0, '도배 행은 전부 범위확인(detail)이라 범위확인 등급 분리 불가');
ok(r.strata.molding.n === 0, '몰딩 언급 도배 행 0건 (부가 잔차는 걸레받이·보양·수평)');
// 14탄(v578)에서 천장 파서가 미명시 문구를 걷어내 오인 23건→0건,
// 포함 판정은 진성 명시만 남는다 (상세 핀 accuracy-ceiling-parser-v578)
ok(r.ceilingParser.unkMisreadN === 0 && r.ceilingParser.parserIncludedN >= 1,
  `천장 파서 포함 판정 ${r.ceilingParser.parserIncludedN}건 중 미명시 문구 오인 ${r.ceilingParser.unkMisreadN}건`);
ok(r.ceilingParser.roomsInfoN <= 5, `방 개수 정보 행 ${r.ceilingParser.roomsInfoN}건 (풀 검증 불가)`);

// 평당 — 현행 가정과 실제 구성의 간격
ok(r.perPyungBy.comp['동시'].actualMed >= 18 && r.perPyungBy.comp['동시'].engineMed <= 11,
  `동시 실제 평당 중앙 ${r.perPyungBy.comp['동시'].actualMed}만 vs 엔진 역산 ${r.perPyungBy.comp['동시'].engineMed}만`);
ok(r.enginePerPyung['실크+강마루'].client >= r.enginePerPyung['합지+1.8T 장판(현행 가정)'].client * 2,
  `엔진 역산 실크+강마루 평당 ${r.enginePerPyung['실크+강마루'].client}만 ≥ 합지+1.8T ${r.enginePerPyung['합지+1.8T 장판(현행 가정)'].client}만의 2배`);

// 반사실 — 부가만으로는 못 메우고, 구성 명시는 상쇄를 드러낸다
ok(r.extras.infoCf.mape < r.extras.infoBase.mape - 5,
  `부가 정보 행 부가 반영 ${r.extras.infoBase.mape}%→${r.extras.infoCf.mape}%`);
ok(r.extras.universal.mape > r.wp.mape - 5,
  `전 행 부가 가산 민감도 MAPE ${r.extras.universal.mape}% (부가만으로 잔차 설명 불가)`);
ok(r.cfSteps[1].comp['도배단독'].mape > r.strata.comp['도배단독'].mape + 10,
  `구성 명시 1단계 도배단독 ${r.strata.comp['도배단독'].mape}%→${r.cfSteps[1].comp['도배단독'].mape}% (장판 가산이 실크·바탕 과소를 가리고 있었음)`);
ok(r.cfSteps[3].wp.mape < r.wp.mape - 3 && r.cfSteps[3].wp.biasMedian <= -25,
  `구성+부가+바탕 3단계 도배 MAPE ${r.wp.mape}%→${r.cfSteps[3].wp.mape}%, bias중앙 ${r.cfSteps[3].wp.biasMedian}% 잔존`);
ok(r.assumePremium.dongsi.mape < r.cfSteps[3].comp['동시'].mape - 15,
  `동시 무명시 실크·강마루 가정 시 동시 MAPE ${r.cfSteps[3].comp['동시'].mape}%→${r.assumePremium.dongsi.mape}% (모집단 가정 민감도)`);
ok(r.strata.partial.n >= 3 && r.strata.partial.mape > 80,
  `부분범위 플래그 ${r.strata.partial.n}건 MAPE ${r.strata.partial.mape}% (식별 가능하나 제외는 Don 결정)`);

// 스케일 CV — 일괄 bias 교정은 MAPE 악화(112차 전례 재현), 구성별은 갈린다
ok(r.scale.cvUniformRatio.mape > r.wp.mape + 5 && r.scale.cvUniformRatio.under30 < r.wp.under30 - 25,
  `일괄 중앙비율 CV MAPE ${r.wp.mape}%→${r.scale.cvUniformRatio.mape}% 악화, 과소30+ ${r.wp.under30}%→${r.scale.cvUniformRatio.under30}% (목적함수 분리)`);
ok(r.scale.inSample.mapeBestK >= 1 && r.scale.inSample.mapeBestK <= 1.35,
  `일괄 MAPE최적 k=${r.scale.inSample.mapeBestK} (중앙비율 ${r.scale.inSample.ratioMed}와 큰 간격)`);
ok(r.scale.cvCompRatio.mape < r.wp.mape - 2 && r.scale.cvCompMape.mape < r.scale.cvCompRatio.mape - 5,
  `구성별 CV 중앙비율 MAPE ${r.scale.cvCompRatio.mape}% · MAPE최적 ${r.scale.cvCompMape.mape}% (구성 조건부만 CV 개선)`);
ok(r.scale.compRatioMed['동시'] > r.scale.compRatioMed['도배단독'] + 0.8,
  `구성별 중앙비율 동시 ${r.scale.compRatioMed['동시']} vs 도배단독 ${r.scale.compRatioMed['도배단독']} (일괄 계수 부적합 근거)`);
ok(r.scale.cvCompMarginRatio.mape < r.scale.cvCompRatio.mape - 5,
  `구성×금액기준 CV MAPE ${r.scale.cvCompMarginRatio.mape}% (마진0/손님가 필요 계수가 다름 — 라벨 기준 혼합)`);

console.log(`\naccuracy-wallpaper-v576: ${n} checks passed`);
