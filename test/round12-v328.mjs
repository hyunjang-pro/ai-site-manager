// 라운드12 회귀: 실접수 게이트 연결 + 가격 점프 완화.
// ① 분류가 채운 가정 규모(주방 3.2m·욕실 1칸 등)가 실접수 텍스트 경로에서
//    손님 문자·견적서·발주 게이트를 실제로 막는다 (교차검수 r11 잔여 P1).
//    라운드11 회귀는 sizeUnit:'모름' 합성 케이스만 고정해 이 경로를 놓쳤다.
// ② 규모를 말하면 통과, '문 3개 교체' 과차단 해소, 타일 본문 가정 규격 제거.
// ③ 이틀형 18→19평 +48% 점프 캡, 하루형 하한 평탄·이틀형 28~36평 평탄 완화, 단조성.
import fs from 'node:fs';
import path from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { resolvePlace } from '../src/lib/place.js';
import { composeCase, mergeCasePatch } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { clientQuoteMessage, docGate, estimateSms, orderMessage, buildQuote, quoteText } from '../src/lib/docs.js';

const errors = [];
let count = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };
const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

// 실접수 경로 그대로: 붙여넣은 글 → classifyRequest → composeCase → computeEstimate → docGate
const intake = (text) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  // 라운드32 기본값 전환: 장소를 모르면 장소 질문이 먼저다 — 이 회귀는 부모님이
  // 장소 질문에 답한(집) 상태를 전제로 다른 게이트·가격을 본다.
  if (resolvePlace(c).needsQuestion) { c.placeAnswer = 'residential'; c.place = 'residential'; }
  return { r, c, calc: computeEstimate(c) };
};
const gateBlocked = (c, calc, kind) => {
  const g = docGate(c, calc, kind, 'x');
  return !g.ok && g.missing.some((m) => m.includes('규모가 아직') || m.includes('규모가 정해지지'));
};
const gateOpen = (c, calc, kind) => !docGate(c, calc, kind, 'x').missing.some((m) => m.includes('규모가 아직') || m.includes('규모가 정해지지'));

// ── ① 규모를 말하지 않은 실접수 — 전 공종 차단 ──
{
  const blockedTexts = [
    '주방 싱크대 교체 견적 얼마예요',
    '욕실 리모델링 견적 얼마예요',
    '욕실 리모델링 견적',
    '타일 시공 견적 얼마예요',
    '전기 공사 견적',
    '폐기물 처리 견적',
    '인력 보내주세요',
    '창호 교체 견적',
    '도배 견적 얼마예요',
    '필름 시공 견적',
  ];
  for (const text of blockedTexts) {
    const { r, c, calc } = intake(text);
    ok(`실접수 규모 미정 표시 "${text}"`, calc.sizeUnknown && r.patch.sizeUnknown && r.patch.needsCheck,
      JSON.stringify({ trade: r.trade, sizeValue: r.patch.sizeValue, sizeUnit: r.patch.sizeUnit, sizeUnknown: r.patch.sizeUnknown, needsCheck: r.patch.needsCheck, calcUnknown: calc.sizeUnknown }));
    for (const kind of ['estimate', 'quote', 'order']) {
      ok(`실접수 게이트 차단 "${text}" ${kind}`, gateBlocked(c, calc, kind), JSON.stringify(docGate(c, calc, kind, 'x').missing));
    }
    // 추정 안내는 본문에 남고 금액보다 앞에 온다
    const sms = estimateSms(c, calc);
    ok(`실접수 추정 안내가 금액보다 앞 "${text}"`,
      sms.indexOf('규모를 가정한 추정') > -1 && sms.indexOf('규모를 가정한 추정') < sms.indexOf('만원으로 보고'), sms);
  }
  // 가정 규격이 문자·견적서 본문에 확정처럼 남지 않는다
  const kitchen = intake('주방 싱크대 교체 견적 얼마예요');
  ok('주방 문자에 가정 규격 3.2m 없음', !estimateSms(kitchen.c, kitchen.calc).includes('3.2m') && !clientQuoteMessage(kitchen.c, kitchen.calc).includes('3.2m'));
  ok('주방 제목에 가정 규격 없음', !kitchen.c.title.includes('3.2'), kitchen.c.title);
  const bath = intake('욕실 리모델링 견적');
  ok('욕실 문자에 가정 칸수 없음', !/욕실 1칸/.test(estimateSms(bath.c, bath.calc)) && !/욕실 1칸/.test(clientQuoteMessage(bath.c, bath.calc)));
  ok('욕실 제목에 가정 칸수 없음', !bath.c.title.includes('1칸'), bath.c.title);
  const tile = intake('타일 시공 견적 얼마예요');
  const tileSms = estimateSms(tile.c, tile.calc);
  const tileMsg = clientQuoteMessage(tile.c, tile.calc);
  ok('타일 문자 본문에 가정 규격 13.2㎡ 없음', !tileSms.includes('13.2') && !tileMsg.includes('13.2'), tileSms);
  ok('타일 문자 본문에 단가 조각 없음', !/만\/㎡/.test(tileSms) && !/만\/㎡/.test(tileMsg), tileSms);
  const tileQuote = quoteText(buildQuote(tile.c, tile.calc), tile.calc);
  ok('타일 견적서에 가정 규격 없음', !tileQuote.includes('13.2'), tileQuote.slice(0, 400));
  ok('규모 미정 발주 문자에 가정 수량 없음', !/13\.2|3\.2m/.test(orderMessage(tile.c, tile.calc)));
  // 중복 표기 해소
  const kitchenExplicit = intake('안동 주방 싱크대 3.6m 교체 견적');
  ok('주방 중복 표기 없음', !estimateSms(kitchenExplicit.c, kitchenExplicit.calc).includes('주방 주방'),
    estimateSms(kitchenExplicit.c, kitchenExplicit.calc));
}

// ── ② 규모를 말하면 통과 + 과차단 해소 ──
{
  const openTexts = [
    '안동 주방 싱크대 3.6m 교체 견적',
    '욕실 2칸 리모델링 견적',
    '욕실 1칸 리모델링 견적',
    '문 3개 교체',
    '타일 13.2㎡ 시공 견적',
    '인력 2명 보내주세요',
    '폐기물 2톤 처리 견적',
    '콘센트 10개 교체 견적',
    '24평 도배 견적',
  ];
  for (const text of openTexts) {
    const { r, c, calc } = intake(text);
    ok(`실접수 규모 확정 "${text}"`, !calc.sizeUnknown && !r.patch.sizeEstimated,
      JSON.stringify({ trade: r.trade, sizeValue: r.patch.sizeValue, sizeUnit: r.patch.sizeUnit }));
    for (const kind of ['estimate', 'quote', 'order']) {
      ok(`실접수 게이트 통과 "${text}" ${kind}`, gateOpen(c, calc, kind), JSON.stringify(docGate(c, calc, kind, 'x').missing));
    }
  }
  const door = intake('문 3개 교체');
  ok('문 3개 규모는 3개소', door.r.patch.sizeValue === '3' && door.r.patch.sizeUnit === '개소',
    JSON.stringify(door.r.patch));
  ok('문 3개 문자에 평 표기 없음', !estimateSms(door.c, door.calc).includes('3평'), estimateSms(door.c, door.calc));
  // 규모를 실제로 입력하면 게이트가 풀린다 (가정 플래그 해제)
  const assumed = intake('주방 싱크대 교체 견적 얼마예요');
  const confirmed = mergeCasePatch(assumed.c, { sizeValue: '3.6', sizeUnit: 'm' });
  const confirmedCalc = computeEstimate(confirmed);
  ok('규모 입력 후 가정 플래그 해제', confirmed.sizeEstimated === false && confirmed.sizeUnknown === false && !confirmedCalc.sizeUnknown);
  ok('규모 입력 후 게이트 통과', gateOpen(confirmed, confirmedCalc, 'estimate'));
  // 라운드12 전에 만든 현장(가정값이 sizeValue에 저장됨)도 게이트가 막는다
  const old = composeCase({ trade: 'kitchen', patch: { sizeValue: '3.2', sizeUnit: 'm', sizeEstimated: true, needsCheck: true, notes: '주방 문의', title: '3.2m 주방' } });
  const oldCalc = computeEstimate(old);
  ok('옛 현장 가정 규모 게이트 차단', oldCalc.sizeUnknown && gateBlocked(old, oldCalc, 'estimate') && gateBlocked(old, oldCalc, 'quote'));
  ok('옛 현장 문자에 가정 규격 없음', !estimateSms(old, oldCalc).includes('3.2m'), estimateSms(old, oldCalc));
  const oldConfirmed = mergeCasePatch(old, { sizeValue: '3.6', sizeUnit: 'm' });
  ok('옛 현장 규모 입력 후 게이트 통과', gateOpen(oldConfirmed, computeEstimate(oldConfirmed), 'estimate'));
}

// ── ③ 가격 점프 캡 + 평탄 완화 + 단조성 ──
{
  const demoPrice = (pyung, durationKind = '') => {
    const c = composeCase({ trade: 'demolition', patch: { sizeValue: String(pyung), sizeUnit: '평', notes: '아파트 전체 철거' } });
    c.calibrationVersion = 3;
    if (durationKind) c.demolition = { ...c.demolition, durationKind };
    return computeEstimate(c).clientPrice;
  };
  for (const dk of ['oneDay', 'twoDay', 'multiDay', '']) {
    const table = {};
    for (let p = 5; p <= 60; p += 1) table[p] = demoPrice(p, dk);
    let rev = '';
    let maxJump = 0;
    let maxFlat = 1;
    let flat = 1;
    for (let p = 6; p <= 60; p += 1) {
      if (table[p] < table[p - 1]) rev += `${p - 1}→${p} `;
      maxJump = Math.max(maxJump, table[p] / table[p - 1] - 1);
      flat = table[p] === table[p - 1] ? flat + 1 : 1;
      maxFlat = Math.max(maxFlat, flat);
    }
    ok(`${dk || '미확인'} 5~60평 단조성 역전 0건`, !rev, rev);
    ok(`${dk || '미확인'} 최대 점프 19% 미만(라운드46 하한 우선)`, maxJump < 0.19, `${(maxJump * 100).toFixed(1)}%`);
    ok(`${dk || '미확인'} 동일가 연속 구간 ≤2평`, maxFlat <= 2, `최대 ${maxFlat}평`);
  }
  // 이틀형 18→19평: 174→258만(+48%)이 캡으로 눌리고 계단이 몇 평에 나뉜다
  const two18 = demoPrice(18, 'twoDay');
  const two19 = demoPrice(19, 'twoDay');
  const two22 = demoPrice(22, 'twoDay');
  // 라운드46: 하한(최소마진 8%)이 점프 캡보다 우선해 17.7%까지 허용 — 적자 가격으로 캡을 맞추지 않는다
  ok('이틀형 18→19평 점프 19% 미만', two19 / two18 - 1 < 0.19, `18평 ${two18} → 19평 ${two19}`);
  ok('이틀형 계단은 22평에서 원래 수준 회복', two22 >= 250, `22평 ${two22}`); // 라운드13 번들A 축소 반영
  // 하루형 하한 평탄(5~16평 전부 150만) 해소
  ok('하루형 5평 < 12평 < 16평', demoPrice(5, 'oneDay') < demoPrice(12, 'oneDay') && demoPrice(12, 'oneDay') < demoPrice(16, 'oneDay'),
    [5, 12, 16].map((p) => demoPrice(p, 'oneDay')).join('/'));
  ok('하루형 최소 고객가 하한 유지(5평 150만)', demoPrice(5, 'oneDay') === 150, String(demoPrice(5, 'oneDay')));
  // 이틀형 28~36평 동일가(302만) 해소
  ok('이틀형 36평 > 28평', demoPrice(36, 'twoDay') > demoPrice(28, 'twoDay'),
    `28평 ${demoPrice(28, 'twoDay')} 36평 ${demoPrice(36, 'twoDay')}`);
  // 며칠형 기존 성과 유지 (라운드11)
  ok('며칠형 44평 > 31평 + 20만', demoPrice(44, 'multiDay') > demoPrice(31, 'multiDay') + 20,
    `31평 ${demoPrice(31, 'multiDay')} 44평 ${demoPrice(44, 'multiDay')}`);
  const jump2930 = demoPrice(30, 'multiDay') - demoPrice(29, 'multiDay');
  ok('며칠형 29→30평 점프 15% 미만', jump2930 / demoPrice(29, 'multiDay') < 0.15,
    `29평 ${demoPrice(29, 'multiDay')} → 30평 ${demoPrice(30, 'multiDay')}`);
  // 캡이 적자 가격을 만들지 않는다 — 19평 이틀형도 원가 방어 하한 위
  const c19 = composeCase({ trade: 'demolition', patch: { sizeValue: '19', sizeUnit: '평', notes: '아파트 전체 철거' } });
  c19.calibrationVersion = 3;
  c19.demolition = { ...c19.demolition, durationKind: 'twoDay' };
  const calc19 = computeEstimate(c19);
  ok('캡 적용 가격도 최소 방어 금액 이상', calc19.clientPrice >= calc19.minimumDefense,
    `가격 ${calc19.clientPrice} 방어 ${calc19.minimumDefense}`);
}

// ── ④ 화면 연결 (규모 입력 시 플래그 해제 경로) ──
{
  const app = read('src/App.jsx');
  ok('앱 수정 병합이 mergeCasePatch 사용', app.includes('mergeCasePatch(c, patch)'));
  const modal = read('src/components/NewCaseModal.jsx');
  ok('새 현장 규모 직접 입력 시 가정 플래그 해제', modal.includes('sizeConfirmed') && modal.includes('sizeEstimated: false'));
}

console.log(`라운드12 검사 ${count}건 · 문제 ${errors.length}건`);
errors.forEach((e) => console.log('  ✗', e));
process.exit(errors.length ? 1 : 0);
