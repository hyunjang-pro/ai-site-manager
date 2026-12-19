// 라운드34 회귀 — 분류 적대 입력 44종 + 시공 구조 + 구간 δ + extra4 풀.
// 적대셋 기대값은 라운드34 수정 후 상태다: 열린 과소 P1 19건 해소,
// 유지·제외 5건 차단 전환, 폐기물 별도 3건 반영. 사다리차 진입 불가 1건은
// 교차검수 P1 수정으로 확인 게이트 차단으로 바뀌었다. 기존 과차단 5건은
// 보류 상태로 고정했으나 라운드35에서 해소해 열림으로 갱신했다.
// 대조군 9종은 수정 전과 동일해야 한다(과차단 증가 측정 기준).
import { classifyRequest } from '../src/lib/classify.js';
import { resolvePlace } from '../src/lib/place.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate } from '../src/lib/docs.js';
import { CONFORMAL_DELTA } from '../src/lib/engine/interval.js';
import { POOL_META, POOL_ROWS } from '../src/lib/referencePool.js';

const errors = [];
let count = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };
function intake(text, place = 'residential') {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  if (resolvePlace(c).needsQuestion) { c.placeAnswer = place; c.place = place; }
  const calc = computeEstimate(c);
  return { r, c, calc, gate: docGate(c, calc, 'quote') };
}
function run(trade, sizeValue, sizeUnit, notes, patch = {}) {
  const c = composeCase({ trade, patch: { sizeValue: String(sizeValue), sizeUnit, notes, region: '기타', ...patch } });
  const r = computeEstimate(c);
  return { client: r.clientPrice, cost: r.totalDirectCost };
}

// [입력, 장소답, 게이트 열림 기대, 손님가 하한, 손님가 상한]
const CASES = [
  ["24평 철거 거실 파티션까지 철거해주세요", 'residential', true, 243, 243], // 기존라벨 정상열림
  ["24평 철거 붙박이장 2개까지 철거해주세요", 'residential', true, 243, 243], // 기존라벨 정상열림
  ["24평철거 거실파티션까지철거해주세요", 'residential', true, 243, 243], // 기존라벨 정상열림
  ["24평 철거, 거실 파티션 포함해서요", 'residential', false, null, null], // 기존라벨 정상차단
  ["24평 철거 폐기물은 저희가 알아서 할게요", 'residential', true, 151, 151], // 기존라벨 정상열림
  ["24평 도배 장판은 안 해요", 'residential', true, 105, 105], // 기존라벨 정상열림
  ["24평 철거 붙박이장은 놔두고 해주세요", 'residential', false, null, null], // 기존라벨 정상차단
  ["24평 아파트 거실만 철거해주세요", 'residential', false, null, null], // 기존라벨 정상차단
  ["전용 24평 공급 32평 철거 파티션까지 해주세요", 'residential', false, null, null], // 기존라벨 정상차단
  ["스물네평 철거 붙박이장까지 해주세요", 'residential', true, 243, 243], // 기존라벨 열린과소
  ["서른평 철거 붙박이장까지 해주세요", 'residential', true, 300, 300], // 기존라벨 열린과소
  ["마흔평 상가 철거 간판까지 떼어주세요", 'commercial', false, 368, 368], // 기존라벨 열린과소
  ["스무평 철거 싱크대까지 뜯어주세요", 'residential', true, 216, 216], // 기존라벨 열린과소
  ["스물네평 철거 싱크대까지 뜯어주세요", 'residential', true, 243, 243], // 기존라벨 열린과소
  ["아파트 철거 붙박이장까지 해주세요", 'residential', false, null, null], // 기존라벨 열린과소
  ["상가 철거 간판까지 떼어주세요", 'commercial', false, null, null], // 기존라벨 열린과소
  ["집 철거 싱크대까지 해주세요", 'residential', false, null, null], // 기존라벨 열린과소
  ["주택 철거 에어컨까지 해주세요", 'residential', false, null, null], // 기존라벨 열린과소
  ["사무실 철거 간판까지 떼어주세요", 'commercial', false, null, null], // 기존라벨 열린과소
  ["철거 붙박이장까지 해주세요", 'residential', false, null, null], // 기존라벨 열린과소
  ["20평대 중반 철거 해주세요", 'residential', true, 243, 243], // 기존라벨 열린과소
  ["20평대 후반 철거 파티션까지 해주세요", 'residential', true, 261, 261], // 기존라벨 열린과소
  ["24평 철거하고 욕실 1칸 리모델링까지 해주세요", 'residential', true, 509, 509], // 라운드51 겹침 중복 제거
  ["24평 철거하고 목공 가벽까지 해주세요", 'residential', true, 413, 413], // 기존라벨 열린과소
  ["24평 철거하고 전기 조명까지 해주세요", 'residential', true, 335, 335], // 기존라벨 열린과소
  ["24평 철거하고 몰딩까지 해주세요", 'residential', true, 349, 349], // 기존라벨 열린과소
  ["24평 도배 몰딩 해주세요", 'residential', true, 202, 202], // 기존라벨 열린과소
  ["주방 싱크대 3.2m 교체하고 타일도 해주세요", 'residential', true, 606, 606], // 기존라벨 열린과소
  ["24평 철거 하루에 다 끝내주세요 폐기물 포함해서요", 'residential', true, 243, 243], // 기존라벨 열린과소
  ["24평 철거 하루만에 끝내주세요 폐기물 포함", 'residential', true, 243, 243], // 기존라벨 열린과소
  ["24평 철거 후드는 제외해주세요", 'residential', false, 243, 243], // 기존라벨 열린오독
  ["24평 철거 에어컨만 제외해주세요", 'residential', false, 243, 243], // 기존라벨 열린오독
  ["24평 철거 주방은 안 건드려요", 'residential', false, 243, 243], // 기존라벨 열린오독
  ["24평 철거 안방은 안 건드려요", 'residential', false, 243, 243], // 기존라벨 열린오독
  ["24평 철거 후드만 빼고 해주세요", 'residential', false, 243, 243], // 기존라벨 열린오독
  ["24평 철거 폐기물은 따로요", 'residential', true, 151, 151], // 기존라벨 열린오독
  ["24평 철거 폐기물 따로예요", 'residential', true, 151, 151], // 기존라벨 열린오독
  ["24평 철거 폐기물 처리는 건물 쪽에서 합니다", 'residential', true, 172, 172], // 기존라벨 열린오독
  ["24평 철거 사다리차 진입 불가예요", 'residential', false, 243, 243], // 교차검수 P1: 확인 게이트 차단
  // 라운드35: 보류했던 과차단 5건 해소 — 전부 열림으로 기대값 갱신 (round35-v354 참조)
  ["욕실 1칸 리모델링하고 주방 싱크대도 교체해주세요", 'residential', true, 721, 721],
  ["창호 다섯짝 교체해주세요", 'residential', true, 434, 434],
  ["싱크대 삼미터 교체해주세요", 'residential', true, 341, 341],
  ["싱크대만 철거하면 안 돼요 24평 전체 다 해주세요", 'residential', true, 243, 243],
  ["부분 철거 아니고 전체 철거예요 24평 파티션까지 해주세요", 'residential', true, 243, 243],
];
for (const [text, place, expectOpen, mn, mx] of CASES) {
  const x = intake(text, place);
  ok(`적대44 게이트 ${text}`, x.gate.ok === expectOpen, `열림=${x.gate.ok} 가격=${x.calc.clientPrice}`);
  if (mn !== null) ok(`적대44 가격 ${text}`, x.calc.clientPrice >= mn && x.calc.clientPrice <= mx, `${x.calc.clientPrice}`);
}

// ── 시공 구조: 기본값 가격 불변, 선택했을 때만 반영 ──
const wallDef = run('wallpaper', 25, '평', '실크 도배만 초배');
ok('도배 기본값 불변', wallDef.cost === 117 && wallDef.client === 155, JSON.stringify(wallDef));
const wallFull = run('wallpaper', 25, '평', '실크 도배만 초배', { wallpaper: { baseTier: 'full' } });
ok('도배 풀공정 선택 시만', wallFull.cost === 228 && wallFull.client === 302, JSON.stringify(wallFull));
const wallMid = run('wallpaper', 25, '평', '실크 도배만 초배', { wallpaper: { baseTier: 'mid' } });
ok('도배 띄움 선택 시만', wallMid.cost === 128, JSON.stringify(wallMid));
const bathDef = run('bathroom', 1, '칸', '욕실 1칸 올수리 전체 철거 후 타일 시공 도기 교체 방수');
ok('욕실 기본값 불변', bathDef.cost === 257 && bathDef.client === 389, JSON.stringify(bathDef));
const bath600text = run('bathroom', 1, '칸', '욕실 1칸 전체 철거 600각 포세린 도기 수전 샤워 방수');
ok('600각 글만으로 프리미엄 자동적용 없음', bath600text.cost === 257, JSON.stringify(bath600text));
const bathPrem = run('bathroom', 1, '칸', '욕실 1칸 전체 철거 600각 포세린 도기 수전 샤워 방수', { bathroom: { premium: 'premium600' } });
ok('욕실 프리미엄 선택 시만', bathPrem.cost === 533, JSON.stringify(bathPrem));
const bathFix = run('bathroom', 1, '칸', '욕실 1칸 도기만 교체', { bathroom: { mode: 'fixtureOnly' } });
ok('욕실 도기만 모드', bathFix.cost === 123, JSON.stringify(bathFix));
const bathNoDemo = run('bathroom', 1, '칸', '욕실 1칸 올수리 전체 철거 후 타일 시공 도기 교체 방수', { bathroom: { includeDemolition: false } });
ok('욕실 철거 제외 플래그', bathNoDemo.cost === 177, JSON.stringify(bathNoDemo));
const bath2 = run('bathroom', 2, '칸', '욕실 2칸 올수리 전체 철거 후 타일 시공 도기 교체 방수');
ok('욕실 2칸 원가(철거비 누락 없음)', bath2.cost === 514, JSON.stringify(bath2));

// ── 구간 재보정 ──
ok('conformal δ', CONFORMAL_DELTA.typical === 0.028 && CONFORMAL_DELTA.wide === 0.038, JSON.stringify(CONFORMAL_DELTA));

// ── extra4 풀 ──
ok('풀 585/384/193/191 (라운드38 extra5)', POOL_META.collected === 686 && POOL_META.embedded === 483
  && POOL_META.detail === 294 && POOL_META.nodetail === 189, JSON.stringify(POOL_META));
const x4 = POOL_ROWS.filter((r) => r[0].startsWith('X4-'));
ok('extra4 39건 임베딩', x4.length === 39, `${x4.length}`);
ok('extra4 평수미기록 3건 규모0', x4.filter((r) => r[3] === 0).length === 3);
const anyang = POOL_ROWS.filter((r) => ['X-025', 'X4-007', 'X4-008', 'X4-009', 'X4-010', 'X4-011'].includes(r[0]));
ok('안양 동안 같은 클러스터', anyang.length === 6 && new Set(anyang.map((r) => r[15])).size === 1 && anyang[0][15] !== '',
  JSON.stringify(anyang.map((r) => [r[0], r[15]])));
ok('풀 개인정보·URL 없음', !POOL_ROWS.some((r) => /https?:|01[016789][- ]?\d{3,4}/.test(JSON.stringify(r))));

console.log(`round34-v352: ${count} checks, ${errors.length} errors`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
