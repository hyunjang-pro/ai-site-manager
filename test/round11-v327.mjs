// 라운드11 회귀: 잔여 P1 해소 + 코드·디자인 상한.
// ① 규모 미정 게이트 전 공종 ② 며칠형 평탄 구간 기울기 복원·점프 완화
// ③ 며칠형 편향 교정·저가 구간 신뢰도 ④ 인부 문자·기간 미리보기 UX.
import fs from 'node:fs';
import path from 'node:path';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { segmentFactorFor } from '../src/lib/engine/rate-book.js';
import { clientQuoteMessage, dispatchMessage, docGate, estimateSms } from '../src/lib/docs.js';

const errors = [];
let count = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };
const mk = (trade, patch = {}, version = 3) => { const c = composeCase({ trade, patch }); c.calibrationVersion = version; return c; };
const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
const demoPrice = (pyung, durationKind = '') => {
  const c = mk('demolition', { sizeValue: String(pyung), sizeUnit: '평', notes: '아파트 전체 철거' });
  if (durationKind) c.demolition = { ...c.demolition, durationKind };
  return computeEstimate(c).clientPrice;
};

// ── ① 규모 미정 게이트 전 공종 (교차검수 r10 잔여 P1) ──
{
  const trades = ['demolition', 'wallpaper', 'bathroom', 'kitchen', 'tilewaterproof', 'plaster',
    'window', 'waste', 'labor', 'carpentry', 'electric', 'plumbing', 'film', 'groundwork',
    'repair', 'combined', 'custom', 'unclassified'];
  for (const trade of trades) {
    const c = mk(trade, { sizeValue: '', sizeUnit: '모름', notes: '문의' });
    const calc = computeEstimate(c);
    if (!calc.sizeUnknown) continue; // 품목이 규모인 경우 등은 게이트 대상 아님
    for (const kind of ['quote', 'estimate']) {
      const gate = docGate(c, calc, kind, 'x');
      ok(`규모 미정 ${trade} ${kind} 게이트 차단`, !gate.ok && gate.missing.some((m) => m.includes('규모가 아직 정해지지')),
        JSON.stringify(gate.missing));
    }
  }
  // 규모가 정해지면 게이트가 풀린다 (타일·주방·욕실 대표)
  for (const [trade, patch] of [
    ['tilewaterproof', { sizeValue: '12', sizeUnit: '㎡', notes: '타일 문의' }],
    ['kitchen', { sizeValue: '3.2', sizeUnit: 'm', notes: '주방 문의' }],
    ['bathroom', { sizeValue: '1', sizeUnit: '칸', notes: '욕실 문의' }],
  ]) {
    const c = mk(trade, patch);
    const calc = computeEstimate(c);
    const gate = docGate(c, calc, 'estimate', 'x');
    ok(`규모 확정 ${trade} 게이트 통과`, !calc.sizeUnknown && !gate.missing.some((m) => m.includes('규모가 아직')),
      JSON.stringify(gate.missing));
  }
  // 추정 안내는 본문에 남고, 금액보다 앞에 온다. 가정 규격(3.2m·1칸)은 본문에 없다.
  const kc = mk('kitchen', { sizeValue: '', sizeUnit: '모름', notes: '주방 문의' });
  const kcalc = computeEstimate(kc);
  const sms = estimateSms(kc, kcalc);
  ok('규모 미정 주방 문자 추정 안내가 금액보다 앞',
    sms.indexOf('규모를 가정한 추정') > -1 && sms.indexOf('규모를 가정한 추정') < sms.indexOf('만원으로 보고'),
    sms);
  ok('규모 미정 주방 문자에 가정 규격 3.2m 없음', !sms.includes('3.2m'), sms);
  const msg = clientQuoteMessage(kc, kcalc);
  ok('규모 미정 주방 보낼 글 추정 안내가 금액보다 앞',
    msg.indexOf('규모를 가정한 추정') > -1 && msg.indexOf('규모를 가정한 추정') < msg.indexOf('정도로 보고'), msg);
  const bc = mk('bathroom', { sizeValue: '', sizeUnit: '모름', notes: '욕실 문의' });
  const bsms = estimateSms(bc, computeEstimate(bc));
  ok('규모 미정 욕실 문자에 가정 칸수 없음', !/욕실 1칸/.test(bsms), bsms);
}

// ── ② 며칠형 평탄 구간 기울기 복원 + 점프 완화 + 단조성 ──
{
  const multi = [];
  for (let p = 5; p <= 60; p += 1) multi.push([p, demoPrice(p, 'multiDay')]);
  let monoBad = '';
  for (let i = 1; i < multi.length; i += 1) if (multi[i][1] < multi[i - 1][1]) monoBad += `${multi[i - 1][0]}→${multi[i][0]} `;
  ok('며칠형 5~60평 단조성 역전 0건', !monoBad, monoBad);
  const at = (p) => multi.find(([x]) => x === p)[1];
  ok('며칠형 31~44평 평탄 구간 해소 (44평 > 31평)', at(44) > at(31) + 20, `31평 ${at(31)} 44평 ${at(44)}`);
  let flatRun = 1; let maxFlat = 1;
  for (let i = 1; i < multi.length; i += 1) {
    flatRun = multi[i][1] === multi[i - 1][1] ? flatRun + 1 : 1;
    maxFlat = Math.max(maxFlat, flatRun);
  }
  ok('며칠형 동일가 연속 구간 ≤3평', maxFlat <= 3, `최대 ${maxFlat}평 연속 동일가`);
  const jump = at(30) - at(29);
  ok('29→30평 며칠 점프 완화 (53만→50만 미만, +15% 미만)', jump < 50 && jump / at(29) < 0.15,
    `29평 ${at(29)} → 30평 ${at(30)} (+${jump})`);
  ok('30평 앵커 정점 평활 1.007 (라운드13 번들A)', Math.abs(segmentFactorFor(30) - 1.007) < 1e-9, String(segmentFactorFor(30)));
  // 하루·이틀형 단조성도 유지
  for (const dk of ['oneDay', 'twoDay']) {
    let prev = -1; let bad = '';
    for (let p = 5; p <= 60; p += 1) { const v = demoPrice(p, dk); if (v < prev) bad += `${p} `; prev = v; }
    ok(`${dk} 5~60평 단조성`, !bad, bad);
  }
}

// ── ③ 며칠형 편향 교정 + 저가 구간 신뢰도 ──
{
  // 며칠형이 이틀형보다 비싸고, 교정 계수가 실제로 붙는다 (30평 대표)
  ok('30평 며칠 > 이틀 > 하루', demoPrice(30, 'multiDay') > demoPrice(30, 'twoDay') && demoPrice(30, 'twoDay') > demoPrice(30, 'oneDay'),
    [demoPrice(30, 'oneDay'), demoPrice(30, 'twoDay'), demoPrice(30, 'multiDay')].join('/'));
  // 저가 라벨 구간(20평+ 하루/이틀): 식별 전에는 신뢰도 낮음, 폐기물 답으로
  // 식별이 끝나면 낮음 해제 (재라벨 반영 2026-12-16 — 옛 "확인 여부 무관 낮음" 교체)
  for (const wasteKnown of [true, false]) {
    const c = mk('demolition', { sizeValue: '30', sizeUnit: '평', notes: '아파트 전체 철거' });
    c.demolition = { ...c.demolition, durationKind: 'oneDay', scopeKind: 'finish', scopeConfirmed: true, breaking: 'no' };
    c.survey = { ...(c.survey || {}), wasteIncluded: wasteKnown, wasteExcluded: false };
    c.lifting = { floor: 3, elevator: 'yes' };
    const calc = computeEstimate(c);
    ok(`저가 구간 신뢰도 (폐기물확인=${wasteKnown})`,
      calc.interval?.confidence?.level === (wasteKnown ? 'mid' : 'low'),
      JSON.stringify(calc.interval?.confidence));
    if (!wasteKnown) {
      ok('저가 구간 이유에 저가 사례 언급 (미확인)',
        /저가 사례/.test(calc.interval?.confidence?.reason || ''), calc.interval?.confidence?.reason);
    }
  }
  // 며칠형 구간 중앙값이 교정 뒤 1.18→1.09 근처로 내려왔다
  const c = mk('demolition', { sizeValue: '30', sizeUnit: '평', notes: '아파트 전체 철거' });
  c.demolition = { ...c.demolition, durationKind: 'multiDay' };
  const calc = computeEstimate(c);
  const ratio = calc.interval.median / calc.clientPrice;
  ok('며칠형 구간 가운데 비율 1.0~1.15', ratio >= 1.0 && ratio <= 1.15, String(ratio));
}

// ── ④ 인부 문자 종료 시간·일당·지급일 + 기간 미리보기 ──
{
  const c = mk('demolition', { sizeValue: '24', sizeUnit: '평', notes: '아파트 전체 철거', location: '안동시 옥동 1-1' });
  c.startDate = '2026-12-20';
  c.lifting = { floor: 3, elevator: 'yes' };
  c.dispatch = { ...(c.dispatch || {}), date: '2026-12-20', time: '08:00', endTime: '17:00', dayPay: '22', payDay: '작업 끝난 날 계좌로 바로' };
  const text = dispatchMessage(c, computeEstimate(c));
  ok('인부 문자 종료 시간 표시', text.includes('08:00~17:00'), text);
  ok('인부 문자 일당·지급일 표시', text.includes('일당 22만원') && text.includes('작업 끝난 날 계좌로 바로'), text);
  const c2 = mk('demolition', { sizeValue: '24', sizeUnit: '평', notes: '아파트 전체 철거', location: '안동시 옥동 1-1' });
  c2.startDate = '2026-12-20';
  c2.lifting = { floor: 3, elevator: 'yes' };
  const text2 = dispatchMessage(c2, computeEstimate(c2));
  ok('일당 미입력 시 인부 문자에 지어내지 않음', !text2.includes('일당'), text2);
  const build = read('src/components/tabs/BuildTab.jsx');
  ok('시공 탭 종료 시간·일당·지급일 입력칸', build.includes('인부 종료 시간') && build.includes('지급일 안내'));
  const est = read('src/components/tabs/EstimateTab.jsx');
  ok('기간 답별 금액 미리보기', est.includes('durationPreview') && est.includes('금액은 답에 따라 이렇게 달라져요'));
}

console.log(`라운드11 검사 ${count}건 · 문제 ${errors.length}건`);
errors.forEach((e) => console.log('  ✗', e));
process.exit(errors.length ? 1 : 0);
