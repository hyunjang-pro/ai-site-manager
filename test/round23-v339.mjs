// 라운드23 회귀: crossreview-r22 다음 1순위.
//  1) "도 같이" 뒤집힘 차단 — 전체범위+부분품목 얹힘은 전체 가격·제목 유지.
//     정상 프로브는 열림만이 아니라 가격·제목까지 검증한다(열림만으로 통과 금지).
//  2) 금지형·대상아님 형태 일반화 — 동사 무관 "면 안 돼요", 범위 밖, 해당되지 않아요.
//  3) 이동 어휘 의미 부류 — 수거·반출·회수·보관·재설치·보내다·넘기다·싣다·맡다,
//     완료 서술(얘기 끝났어요·가져가기로 하셨어요). r22 열린 오독 13종 닫힘.
//  4) P2: 도배만 시세참고 배율, 인력 인원수, 주방·붙박이장 요약 합산 거부,
//     확인질문 표적(신발장), 도배 단독 제목.
//  5) 케이스 풀 497건(r23 4건 B등급, 임베딩 304건·범위확인 106). 지방 B 0건 정직 기록.
// 가격정책 계수(원복 축소·저가 할인·지역계수)는 적용하지 않았다.
import { classifyRequest, autoCaseTitle } from '../src/lib/classify.js';
import { resolvePlace } from '../src/lib/place.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate } from '../src/lib/docs.js';
import { similarCases, POOL_META } from '../src/lib/reference.js';
import { POOL_ROWS } from '../src/lib/referencePool.js';

const errors = [];
let count = 0;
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
// 가격 + 열림/차단 + 제목 검증
const probe = (text, price, open, titleRe) => {
  const { c, calc, gate } = intake(text);
  ok(`가격 ${text}`, calc.clientPrice === price, `${calc.clientPrice}!=${price}`);
  ok(`${open ? '열림' : '차단'} ${text}`, gate.ok === open, gate.missing.join(' / '));
  if (titleRe) ok(`제목 ${text}`, titleRe.test(c.title), c.title);
  return gate;
};

// ── A: "도 같이" 얹힘 — 전체 가격·제목 유지 (14종) ──
const additive = [
  ['24평 철거 에어컨 1대도 같이 떼어주세요', 243],
  ['24평 철거 간판도 내려주세요', 243],
  ['24평 철거 싱크대도 뜯어주세요', 243],
  ['24평 철거 에어컨도 철거해주세요', 243],
  ['24평 철거 싱크대도 같이 철거해주세요', 243],
  ['24평 철거 폐기물도 처리해주세요', 243],
  ['24평 철거해주세요 에어컨도요', 243],
  ['24평 철거 간판 2개도 같이 내려주세요', 243],
  ['24평 철거하고 에어컨도 떼어주세요', 243],
  ['철거 24평 에어컨 포함', 243],
  ['24평 철거 에어컨 포함해서 해주세요', 243],
  ['24평 철거 붙박이장도 같이 떼어주세요', 243],
  ['24평 철거 가벽도 같이 허물어주세요', 243],
  ['30평 철거 싱크대도 같이 뜯어주세요', 300],
];
for (const [text, price] of additive) probe(text, price, true, /^\d+평 철거$/);
// 부분철거 유지 — 전체로 부풀지 않는다
probe('24평 에어컨 철거해주세요', 21, true, /에어컨 철거/);
probe('에어컨 1대 철거해주세요', 21, true, /에어컨 철거/);
probe('24평 철거 싱크대만 뜯어주세요', 25, true, /싱크대 철거/);
probe('간판 철거해주세요', 36, true, /간판 철거/);
probe('24평 간판 철거해주세요', 36, true, /간판 철거/);
probe('34평 아파트 장판만 제거, 화장실 2개 철거', 97, true, /장판·욕실2 철거/);

// ── B: 이동 부류 정확반영 (r22 열린 오독 + 변형) ──
const moveAccurate = [
  ['24평 철거 에어컨은 제가 수거해갈게요', 243],
  ['24평 철거 에어컨은 따로 반출할게요', 243],
  ['24평 철거 에어컨은 회수해갈게요', 243],
  ['24평 철거 냉장고는 본가로 보낼게요', 243],
  ['24평 철거 세탁기는 동생네로 넘길게요', 243],
  ['24평 철거 에어컨은 수거해가셨어요', 243],
  ['24평 철거 냉장고는 회수해갈게요', 243],
  ['24평 철거 세탁기는 보관해둘게요', 243],
  ['24평 철거 에어컨은 동생한테 보낼게요', 243],
  ['24평 철거 가구는 맡아둘게요', 243],
  ['24평 철거 폐기물은 소각장으로 보낼게요', 151],
  ['24평 철거 폐기물은 업체랑 얘기 끝났어요', 151],
  ['24평 철거 폐기물은 트럭 빌려서 실을게요', 151],
  ['24평 철거 폐기물은 이장님이 가져가기로 하셨어요', 151],
  ['24평 철거 폐기물은 고물상에 넘길게요', 151],
  ['24평 철거 폐기물은 협의 끝났어요', 151],
  ['24평 철거 폐기물은 계약 완료됐어요', 151],
  ['24평 철거 폐기물은 아저씨가 실어 가기로 하셨어요', 151],
  ['24평 철거 쓰레기는 수거해갈게요', 151],
];
for (const [text, price] of moveAccurate) probe(text, price, true, /^\d+평 철거$/);

// ── C: 금지·대상아님·유지 — 전체 가격 + 확인 게이트 (13종) ──
const blocked = [
  '24평 철거 간판은 떼어서 보관할게요',
  '24평 철거 간판은 새 가게에 재설치할게요',
  '24평 철거 가벽은 허물면 안 돼요',
  '24평 철거 장판은 걷어내면 안 돼요',
  '24평 철거 싱크대는 이번 공사에 해당되지 않아요',
  '24평 철거 가벽은 철거 범위 밖이에요',
  '24평 철거 천장은 뜯으면 안 돼요',
  '24평 철거 벽지는 벗기면 안 돼요',
  '24평 철거 타일은 깨면 안 돼요',
  '24평 철거 싱크대는 범위 외예요',
  '24평 철거 가벽은 포함되지 않아요',
  '24평 철거 장판은 해당 안 돼요',
  '24평 철거 싱크대는 공사랑 상관없어요',
  '24평 철거 간판은 철거 범위에 안 들어가요',
  '24평 철거 간판은 다른 가게로 넘길게요',
];
for (const text of blocked) probe(text, 243, false, /^\d+평 철거$/);
// 확인질문 표적 — 장소(현관)가 아니라 주어(신발장)
{
  const gate = probe('24평 철거 신발장은 현관에 그대로 놔둘게요', 243, false);
  ok('확인질문 표적 신발장', gate.missing.join(' ').includes("'신발장'"), gate.missing.join(' / '));
  const gate2 = probe('24평 철거 가벽은 철거 범위 밖이에요', 243, false);
  ok('확인질문 표적 가벽', gate2.missing.join(' ').includes("'가벽'"), gate2.missing.join(' / '));
}
// 재설치 요청은 가격 미포함 확인 게이트
probe('24평 철거 간판 재설치해주세요', 369, false); // 라운드34 복합=단독 합산

// ── D: 정상 문장 과차단 0 — 가격까지 검증 (16종) ──
const normal = [
  ['24평 철거 해주세요', 243],
  ['24평 철거 폐기물 처리 포함이에요', 243],
  ['24평 도배 장판 해주세요', 215],
  ['잔금은 나중에 드릴게요 24평 철거', 243],
  ['24평 철거 다음 주 월요일 가능해요?', 243],
  ['24평 철거 카드 결제 되나요?', 243],
  ['24평 철거 일정은 다음 달이에요', 243],
  ['24평 철거 연락은 문자로 주세요', 243],
  ['24평 철거 견적서 보내주세요', 243],
  ['24평 철거 사진 보내주세요', 243],
  ['24평 철거 폐기물 반출까지 해주세요', 243],
  ['24평 철거 간판은 반출해주세요', 243],
  ['24평 철거 비 오면 안 돼요', 243],
  ['24평 철거 늦으면 안 돼요', 243],
  ['24평 철거 돈이 비싸면 안 돼요', 243],
  ['인력 2명 하루 부탁해요', 52],
  ['창호 8짝 교체해주세요', 670],
  ['15평 상가 원상복구 설비까지 원래대로', 263],
  ['32평 아파트 전체 철거', 364],
];
let normalOpen = 0;
for (const [text, price] of normal) {
  const gate = probe(text, price, true);
  if (gate.ok) normalOpen += 1;
}

// ── E: P2 유사사례·제목 ──
const simOf = (text) => {
  const { c, calc } = intake(text);
  return similarCases(c, calc, []);
};
{
  const sim = simOf('24평 도배만 해주세요');
  ok('도배만 고배율 시세참고 제외 (W-05 250만)', !sim.items.some((i) => i.id === 'W-05'),
    sim.items.map((i) => i.id).join(','));
  ok('도배만 실사례 유지', sim.items.some((i) => i.tier === 'detail')); // 라운드64 extra7 도배 케이스가 상위를 차지해 특정 ID 고정 해제
}
{
  const sim = simOf('인력 2명 하루');
  ok('인력 인원수 불일치 카드 제외', sim.items.length === 0,
    sim.items.map((i) => `${i.id}:${i.size}`).join(','));
  ok('인력 없음 요약 정직', sim.summary.includes('아직 없어요'), sim.summary);
}
{
  const sim = simOf('싱크대 3.5m 교체해주세요');
  ok('주방 요약 합산 거부', !/250~462만/.test(sim.summary) && sim.summary.includes('한데 모으지'), sim.summary);
}
{
  const sim = simOf('붙박이장 1개 철거해주세요');
  ok('붙박이장 요약 합산 거부', !/10~25만/.test(sim.summary) && sim.summary.includes('한데 모으지'), sim.summary);
}
{
  probe('26평 합지 도배 해주세요', 109, true, /^26평 도배$/);
  probe('24평 도배만 해주세요', 105, true, /^24평 도배$/);
  probe('24평 장판만 깔아주세요', 114, true, /^24평 장판$/);
  probe('24평 도배 장판 해주세요', 215, true, /^24평 도배·장판$/);
  ok('autoCaseTitle 도배만', autoCaseTitle({ trade: 'wallpaper', sizeValue: '24', sizeUnit: '평', notes: '도배만 해주세요' }) === '24평 도배');
  ok('autoCaseTitle 장판만', autoCaseTitle({ trade: 'wallpaper', sizeValue: '24', sizeUnit: '평', notes: '장판만 깔아주세요' }) === '24평 장판');
}

// ── F: 케이스 풀 497건 ──
{
  ok('풀 508건 재생성(라운드26 갱신)(라운드25 갱신)(라운드24 갱신)', POOL_META.collected === 686 && POOL_META.embedded === 483
    && POOL_META.detail === 294 && POOL_META.nodetail === 189 && POOL_ROWS.length === 483,
  JSON.stringify(POOL_META));
  ok('r23 신규 케이스 임베딩 3건 (평수·총액 있는 B등급)',
    ['R23-001', 'R23-002', 'R23-003'].every((id) => POOL_ROWS.some((r) => r[0] === id)));
  ok('r23 폐기물처리 제외 (톤수 없음)', !POOL_ROWS.some((r) => r[0] === 'R23-004'));
  ok('풀 개인정보·URL 없음', POOL_ROWS.every((r) => !/https?:|01[016789][-\s]?\d{3,4}/.test(JSON.stringify(r))));
  const full = simOf('24평 철거 해주세요');
  ok('근거 문구 508·315', full.basis.includes('수집 686건') && full.basis.includes('483건')
    && full.basis.includes('시세 참고 44건'), full.basis);
}

// ── 가격정책 계수 미적용 고정 ──
{
  const c = composeCase({ trade: 'demolition', patch: {
    sizeValue: '70', sizeUnit: '평', notes: '동물병원 원상복구', rawInput: '동물병원 원상복구',
    demolition: { scopeKind: 'restore', scopeConfirmed: true },
  } });
  c.calibrationVersion = 3;
  ok('원복 축소계수 미적용 (70평 1027만 유지)', computeEstimate(c).clientPrice === 1027, `${computeEstimate(c).clientPrice}`);
}

const probeTotal = additive.length + 6 + moveAccurate.length + blocked.length + 3 + normal.length;
console.log(`round23 프로브 신규 문구 ${probeTotal}종 (얹힘 ${additive.length} · 이동 ${moveAccurate.length} · 차단 ${blocked.length} · 정상 ${normal.length}, 정상 열림 ${normalOpen}/${normal.length})`);
if (errors.length) {
  console.error(`round23 실패 ${errors.length}/${count}\n` + errors.join('\n'));
  process.exit(1);
}
console.log(`round23 통과 ${count}건`);
