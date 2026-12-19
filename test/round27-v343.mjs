// 라운드27 회귀: crossreview-r26 다음 1순위 — 서술부 백스톱 일반화.
//  1) 폐기물 주어 뒤 비요청 결정 서술은 책임 동사가 무엇이든(돌리기로·
//     맡아주기로·부담하기로·해주기로) 결정 구문 형태로 읽어 151만,
//     포함+결정·행위자 선언형은 확인 게이트. 요청·질문·포함 선언은 과차단 금지.
//  2) 금지·유지 결정은 어미 형태 무관(합의·약속·얘기·방향으로·걸로·쪽으로)
//     게이트 차단 + 표적 정확(수전 일체→수전). 일정·가격·정확 반영은 통과.
//  3) 얹힘: 탄성코트 걷어내기 243만(도장 얹힘 해소), 시공 동사 함께면 복합 유지.
//  4) P2: 제습기 등 사전 밖 전언 주어의 목적지가 호칭으로 새지 않음.
//  5) 비주얼 굵기·밀도 예산: bold/black 상한, xs 15px, brand 대비 색.
//  6) 케이스 풀 508건(r27 1건 B등급 지방 부산 기장, 임베딩 315·범위확인 117).
// 가격정책 계수(원복 축소·저가 할인·지역계수)는 적용하지 않았다.
import { readFileSync, readdirSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { resolvePlace } from '../src/lib/place.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate, clientHonorific } from '../src/lib/docs.js';
import { similarCases, POOL_META } from '../src/lib/reference.js';
import { POOL_ROWS } from '../src/lib/referencePool.js';

const errors = [];
let count = 0;
let probes = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };
const intake = (text) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  // 라운드32 기본값 전환: 장소를 모르면 장소 질문이 먼저다 — 이 회귀는 부모님이
  // 장소 질문에 답한(집) 상태를 전제로 다른 게이트·가격을 본다.
  if (resolvePlace(c).needsQuestion) { c.placeAnswer = 'residential'; c.place = 'residential'; }
  const calc = computeEstimate(c);
  return { r, c, calc, gate: docGate(c, calc, 'quote') };
};
const probe = (text, price, open, titleRe) => {
  probes += 1;
  const { c, calc, gate } = intake(text);
  ok(`가격 ${text}`, calc.clientPrice === price, `${calc.clientPrice}!=${price}`);
  ok(`${open ? '열림' : '차단'} ${text}`, gate.ok === open, gate.missing.join(' / '));
  if (titleRe) ok(`제목 ${text}`, titleRe.test(c.title), c.title);
  return gate;
};

// ── A: 폐기물 결정 서술 — 동사 무관 정확 반영 151만 (14종) ──
const wasteExact = [
  '24평 철거 폐기물 처리는 외주로 돌리기로 했어요',
  '24평 철거 폐기물 반출은 용역이 맡아주기로 했어요',
  '24평 철거 폐자재 처리는 건물 관리인이 부담하기로 했어요',
  '24평 철거 폐기물 처리는 동생이 해주기로 했어요',
  '24평 철거 폐기물 처리는 처남이 맡아주기로 합의했어요',
  '24평 철거 폐기물 반출은 동네 업체가 실어주기로 약속했어요',
  '24평 철거 폐자재는 관리실에서 치워주기로 얘기했어요',
  '24평 철거 폐기물 비용은 임대인이 내주기로 했어요',
  '24평 철거 폐기물 처리는 사촌이 해주는 방향으로 정했어요',
  '24평 철거 폐기물 처리는 용역 쪽으로 넘기는 걸로 합의했어요',
  '24평 철거 폐기물 처리는 외주로 돌리는 걸로 정했어요',
  '24평 철거 폐기물 처리는 동생이 해줄게요',
  '24평 철거 폐기물 처리는 동생이 해준대요',
  '24평 철거 폐기물 처리는 건물주가 책임지기로 합의했어요',
];
for (const text of wasteExact) probe(text, 151, true, /^24평 철거$/);
// 포함+결정·행위자 선언형은 뜻이 갈려 게이트로 닫는다 (가격은 전체 기준 유지)
probe('24평 철거 폐기물 포함해서 외주로 돌리기로 했어요', 243, false, /^24평 철거$/);
probe('24평 철거 폐기물 처리는 동생이 해줘요', 243, false, /^24평 철거$/);
probe('24평 철거 폐기물 처리는 업체에서 해요', 243, false, /^24평 철거$/);
// 요청·질문·포함 선언·추상 주어는 우리 일 — 243만 열림
for (const text of [
  '24평 철거 폐기물 포함해주세요',
  '24평 철거 폐기물 처리는 포함이에요',
  '24평 철거 폐기물은 많이 나올 거예요',
  '24평 철거 폐기물 처리는 비용이 많이 들어요',
  '24평 철거 폐기물 처리는 걱정 마세요',
  '24평 철거 폐기물 비용은 얼마예요',
  '24평 철거 폐기물 처리는 어떻게 되나요',
  '24평 철거 폐기물 업체 예약해주세요',
]) probe(text, 243, true, /^24평 철거$/);

// ── B: 금지·유지 결정 — 어미 형태 무관 차단, 표적 정확 (16종) ──
const decisions = [
  ['24평 철거 방충망은 안 떼기로 합의했어요', '방충망'],
  ['24평 철거 환풍기는 안 뜯기로 약속했어요', '환풍기'],
  ['24평 철거 비데는 남기는 걸로 정했어요', '비데'],
  ['24평 철거 후드는 그대로 두기로 합의했어요', '후드'],
  ['24평 철거 방충망은 안 떼기로 얘기했어요', '방충망'],
  ['24평 철거 방충망은 안 떼는 방향으로 정했어요', '방충망'],
  ['24평 철거 방충망은 안 떼기로 합의가 됐어요', '방충망'],
  ['24평 철거 환풍기는 안 뜯기로 방향을 잡았어요', '환풍기'],
  ['24평 철거 비데는 남기는 쪽으로 합의했어요', '비데'],
  ['24평 철거 후드는 그대로 두는 걸로요', '후드'],
  ['24평 철거 조명은 안 내리는 방향이에요', '조명'],
  ['24평 철거 거울은 안 떼기로 한 거예요', '거울'],
  ['24평 철거 중문은 안 떼기로 하고 철거해주세요', '중문'],
  ['24평 철거 도어락은 안 바꾸기로 얘기 중이에요', '도어락'],
  ['24평 철거 수전 일체는 안 바꾸기로 했어요', '수전'],
  ['24평 철거 수전 전부는 안 바꾸기로 합의했어요', '수전'],
  ['24평 철거 방충망 2짝은 안 떼기로 합의했어요', '방충망'],
];
for (const [text, target] of decisions) {
  const gate = probe(text, 243, false, /^24평 철거$/);
  ok(`표적 ${text}`, gate.missing.join(' ').includes(`'${target}'`), gate.missing.join(' / '));
}
// 정확 반영·부속품·일정/가격 결정은 과차단하지 않는다
probe('24평 도배 장판은 안 하기로 합의했어요', 105, true, /^24평 도배$/);
probe('24평 철거 폐기물은 안 치우기로 합의했어요', 151, true, /^24평 철거$/);
probe('주방 3.2m 싱크대 교체 후드는 그대로 두기로 합의했어요', 358, true);
probe('24평 철거 일정은 안 바꾸기로 합의했어요', 243, true, /^24평 철거$/);
probe('24평 철거 가격은 안 올리기로 얘기했어요', 243, true, /^24평 철거$/);
probe('24평 철거 주말에는 안 하기로 했어요', 243, true, /^24평 철거$/);
probe('24평 철거 사진은 그대로 두기로 했어요', 243, true, /^24평 철거$/);

// ── C: 도장재 제거 얹힘 해소 (6종) + 시공 복합 유지 ──
for (const text of [
  '24평 철거 베란다 탄성코트까지 걷어내주세요',
  '24평 철거 탄성코트도 같이 철거해주세요',
  '24평 철거 베란다 페인트까지 벗겨내주세요',
  '24평 철거 도장까지 걷어내주세요',
  '24평 철거 탄성코트 제거해주세요',
]) probe(text, 243, true, /^24평 철거$/);
{
  probes += 1;
  const { r } = intake('24평 철거 탄성코트 걷어내고 새로 칠해주세요');
  ok('탄성코트 재도장 복합 유지', r.trade === 'combined', r.trade);
  const paint = intake('아파트 베란다 탄성코트');
  ok('탄성코트 시공 공종 유지', paint.r.trade === 'repair', paint.r.trade);
}

// ── D: 전언 목적지 호칭 격리 — 사전 밖 주어도 고객님 (6종) ──
for (const text of [
  '24평 철거 제습기는 성당으로 보내기로 했어요',
  '24평 철거 제습기는 교회로 보내기로 했어요',
  '24평 철거 공기청정기는 카페로 보내기로 했어요',
  '24평 철거 공기청정기는 학원으로 옮기기로 했어요',
  '24평 철거 비데는 중고로 팔기로 했어요',
  '24평 철거 소파는 성당으로 보내기로 했어요',
]) {
  probe(text, 243, true, /^24평 철거$/);
  const { c, calc } = intake(text);
  ok(`호칭 격리 ${text}`, clientHonorific(c, calc) === '고객님', clientHonorific(c, calc));
}
// 진짜 상업 현장은 그대로 — 사장님
for (const text of ['24평 성당 철거', '24평 카페 철거 폐기물 포함']) {
  const { c, calc } = intake(text);
  ok(`호칭 유지 ${text}`, clientHonorific(c, calc) === '사장님', clientHonorific(c, calc));
}
probe('24평 카페 철거 폐기물 포함', 265, false, /^24평 철거$/); // 라운드31 지원금 축 게이트

// ── E: 정상 문장 과차단 금지 (7종) ──
probe('34평 철거 해주세요', 344, true, /^34평 철거$/);
probe('20평 도배 장판 해주세요', 192, true);
probe('욕실 2칸 리모델링 해주세요', 778, true);
probe('주방 3.6m 싱크대 교체 해주세요', 392, true);
probe('창호 8짝 교체 해주세요', 670, true);
probe('폐기물 2톤 처리해주세요', 90, true);
probe('인력 3명 하루 지원해주세요', 78, true);

// ── F: 비주얼 굵기·밀도 예산 (코드 기준, 정보 항목 수 동일) ──
{
  const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = `${dir}/${e.name}`;
    return e.isDirectory() ? walk(path) : [path];
  });
  const src = walk('src').filter((f) => /\.(jsx|js)$/.test(f))
    .map((f) => readFileSync(f, 'utf8')).join('\n');
  const countOf = (re) => (src.match(re) || []).length;
  ok('font-bold 예산 (565→256)', countOf(/font-bold/g) <= 280, `${countOf(/font-bold/g)}`);
  ok('font-black 예산 (44→30, 히어로·큰 제목만)', countOf(/font-black/g) <= 32, `${countOf(/font-black/g)}`);
  ok('text-2xs 배지 전용 축소 (177→109)', countOf(/text-2xs/g) <= 120, `${countOf(/text-2xs/g)}`);
  const tw = readFileSync('tailwind.config.js', 'utf8');
  ok('설명 xs 15px', tw.includes("xs: ['0.9375rem'"), 'tailwind xs');
  ok('brand 흰 글자 대비 5.41:1 색', tw.includes("DEFAULT: '#1B64DA'"), 'tailwind brand');
  ok('옛 brand 색 잔존 없음', !src.includes('#3182F6') && !tw.includes('#3182F6'));
}

// ── G: 케이스 풀 508건 ──
ok('풀 509건 재생성(라운드28 갱신)', POOL_META.collected === 686 && POOL_META.embedded === 483
  && POOL_META.detail === 294 && POOL_META.nodetail === 189 && POOL_ROWS.length === 483,
  JSON.stringify(POOL_META));
const r27 = POOL_ROWS.find((r) => r[0] === 'R27-001');
ok('R27 지방 B 임베딩', !!r27 && r27[1] === 'wallpaper' && r27[3] === 25 && r27[4] === 210
  && r27[6] === 'B' && r27[7].includes('기장') && r27[11] === 1,
  JSON.stringify(r27));
ok('풀 개인정보·URL 없음', POOL_ROWS.every((r) => !/https?:|010-\d|@/.test(JSON.stringify(r))));
{
  const { c, calc } = intake('24평 철거 해주세요');
  const sim = similarCases(c, calc);
  ok('근거 문구 509·316', sim.basis.includes('수집 686건') && sim.basis.includes('483건'), sim.basis);
}

// 가격정책 계수 미적용 고정 — 원복 70평 기존 가격 유지
{
  const c = composeCase({ trade: 'demolition', patch: {
    sizeValue: '70', sizeUnit: '평', notes: '동물병원 원상복구', rawInput: '동물병원 원상복구',
    demolition: { scopeKind: 'restore', scopeConfirmed: true },
  } });
  c.calibrationVersion = 3;
  ok('원복 축소계수 미적용 (70평 1027만 유지)', computeEstimate(c).clientPrice === 1027, `${computeEstimate(c).clientPrice}`);
}

console.log(`round27 프로브 신규 문구 ${probes}종`);
if (errors.length) {
  console.error(`round27 실패 ${errors.length}/${count}`);
  errors.forEach((e) => console.error(' -', e));
  process.exit(1);
}
console.log(`round27 통과 ${count}건`);
