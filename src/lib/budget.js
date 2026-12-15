// 고객 예산 · 보수적 원가 · 마진으로 '이 일을 잡을지' 신호등을 만든다.
import { estimateWorkDays } from './schedule.js';

export function parseBudget(text = '') {
  const t = String(text || '').replace(/\s+/g, ' ');
  const m = t.match(/예산\s*[:：]?\s*([\d,]+)\s*만\s*원?\s*(미만|이하|내외|정도|까지)?/);
  if (m) return Math.max(0, Number(String(m[1]).replace(/,/g, '')) || 0);
  const m2 = t.match(/([\d,]+)\s*만\s*원\s*(미만|이하|내외|정도)/);
  if (m2) return Math.max(0, Number(String(m2[1]).replace(/,/g, '')) || 0);
  return 0;
}

const pct = (n) => `${Math.round(n)}%`;

// 보통 시세 상단(high)을 넘은 견적은 마진이 커도 초록(적극 추천)을 주지 않는다.
// max는 고급 옵션까지 허용하는 비정상 상한이라, max만 보면 560만 욕실도 초록이 됐다(P0-3).
// 마진만 보고 추천하면 다른 업체 견적과 비교당해 수주를 잃는 금액을 앱이 부추긴다.
function marketOver(calc, compareOverride) {
  const band = calc?.sanity?.band || calc?.marketBand;
  const compare = Number(compareOverride) || Number(calc?.sanity?.price) || 0;
  const ceiling = Number(band?.high) || Number(band?.max) || 0;
  if (!band || !(ceiling > 0) || !(compare > ceiling)) return null;
  const overBy = Math.round(compare - ceiling);
  const overPct = Math.round((overBy / ceiling) * 100);
  return {
    band,
    compare: Math.round(compare),
    overBy,
    overPct,
    reason: `보통 시세 ${band.low.toLocaleString('ko-KR')}~${ceiling.toLocaleString('ko-KR')}만보다 ${overBy.toLocaleString('ko-KR')}만(${overPct}%) 높습니다 — 이 금액이면 다른 업체 견적과 비교당할 수 있으니, 금액 근거를 챙기거나 조율하세요.`,
  };
}

function marketUnder(calc, compareOverride) {
  const band = calc?.sanity?.band || calc?.marketBand;
  const compare = Number(compareOverride) || Number(calc?.sanity?.price) || 0;
  const floor = Number(band?.low) || 0;
  if (!band || !(floor > 0) || !(compare > 0) || compare >= floor * 0.92) return null;
  return { band, compare: Math.round(compare), reason: `보통 시세 ${floor.toLocaleString('ko-KR')}~${Number(band.high).toLocaleString('ko-KR')}만보다 낮게 부르고 있습니다 — 범위·폐기물·복구 포함 여부를 확인하세요. 싸게 부른 뒤 추가금으로 메우면 분쟁이 됩니다.` };
}

// 2. 가견적 — 숨고 견적 캐시를 쓸지 판단
export function quoteSignal(calc, c) {
  const budget = parseBudget(`${c?.rawInput || ''} ${c?.notes || ''}`);
  const price = Math.round(calc.clientPrice);
  const cost = Math.round(calc.costWithBuffer);
  const margin = calc.marginBuffered;
  // 공사일수는 화면에 보이는 기간과 같은 값을 쓴다 — 4단계처럼 '하루 32만', 2단계만 '하루 96만'으로 어긋나지 않게.
  const days = Math.max(1, parseInt(c?.workDays, 10) || estimateWorkDays(c, calc));
  const daily = Math.round(calc.netProfitBuffered / days);
  const reasons = [];

  let tone = 'green';
  if (budget > 0) {
    if (budget < cost) {
      tone = 'red';
      reasons.push(`고객 예산 ${budget.toLocaleString('ko-KR')}만 < 보수적 원가 ${cost.toLocaleString('ko-KR')}만 — 그대로 하면 적자입니다.`);
    } else if (price > budget) {
      tone = 'yellow';
      reasons.push(`견적 ${price.toLocaleString('ko-KR')}만 > 예산 ${budget.toLocaleString('ko-KR')}만 — 범위·사양 조율이 필요합니다.`);
    }
  }
  if (tone !== 'red') {
    if (margin <= 8 || calc.netProfitBuffered <= 0) {
      tone = 'red';
      reasons.push(`보수적 마진 ${pct(margin)} · 남는 돈 ${Math.round(calc.netProfitBuffered)}만 — 하자 한 번이면 적자입니다.`);
    } else if (calc.isBid) {
      // 공고는 공사기간이 없어 '하루 수익'이 의미 없다 — 마진으로만 말한다
      reasons.push(`보수적 마진 ${pct(margin)} — 공고 실행원가(수주금액 80%) 기준입니다.`);
    } else if (margin < 18) {
      tone = 'yellow';
      reasons.push(`보수적 마진 ${pct(margin)} · 하루 ${daily}만 — 실측·범위 조율 조건으로 제안하세요.`);
    } else {
      reasons.push(`보수적 마진 ${pct(margin)} · 하루 ${daily}만 — 예비비 넣고도 남습니다.`);
    }
  }
  if (budget > 0 && budget > 0 && tone !== 'red' && price <= budget) {
    reasons.push(`고객 예산 ${budget.toLocaleString('ko-KR')}만 안에 들어옵니다.`);
  }
  const over = marketOver(calc);
  if (over && tone === 'green') tone = 'yellow';
  const scopeUnconfirmed = calc.trade === 'demolition' && (calc.calibrationVersion || 1) >= 2 && !calc.demolitionScopeConfirmed;
  if (scopeUnconfirmed && tone === 'green') tone = 'yellow';
  if (scopeUnconfirmed) reasons.unshift('철거 범위 확인 전 금액이에요 — 뜯기만인지 복구까지인지 먼저 확인하세요.');
  const under = marketUnder(calc);
  if (under && tone === 'green') tone = 'yellow';
  if (under) reasons.unshift(under.reason);
  if (over) reasons.unshift(over.reason);
  const map = {
    green: { emoji: '🟢', title: '적극 추천 (바로 견적 내도 좋습니다)', tone: 'ok' },
    yellow: { emoji: '🟡', title: '해볼 만함 (실측·범위 조율 조건으로 제안)', tone: 'warn' },
    red: { emoji: '🔴', title: '비추천 · 패스 권장 (이 금액이면 손해)', tone: 'bad' },
  };
  const head = over && tone === 'yellow' ? { ...map.yellow, title: '시세보다 비쌈 (금액 근거·조율 필요)' } : scopeUnconfirmed && tone === 'yellow' ? { ...map.yellow, title: '범위 확인 필요 (확인 전 금액)' } : map[tone];
  return { ...head, level: tone, budget, price, cost, margin, daily, reasons, marketOver: over };
}

// 4. 최종·수익 — 답사 후 수주 판단
export function finalSignal(calc, c) {
  const budget = parseBudget(`${c?.rawInput || ''} ${c?.notes || ''}`);
  const proposal = Number(c?.negotiation?.proposal) || 0;
  const target = proposal > 0 ? proposal : Math.round(calc.clientPrice);
  const cost = Math.round(calc.costWithBuffer);
  const margin = target > 0 ? Math.round(((target - cost) / target) * 100) : 0;
  const days = Math.max(1, parseInt(c?.workDays, 10) || estimateWorkDays(c, calc));
  const daily = Math.round((target - cost) / days);
  const risks = [];
  const logs = Array.isArray(c?.changeLogs) ? c.changeLogs : [];
  const up = logs.filter((l) => l.type !== 'decrease').reduce((s, l) => s + (Number(l.amount) || 0), 0);
  // 내가 부른 금액을 직접 정했으면 '답사 후 +85만' 대신 가견적→최종의 실제 차이를 보여준다
  // (가견적 707만 → 내가 부른 606만인데 '+85만 올랐습니다'가 같이 뜨던 모순, 제보 #22499)
  const calledDelta = Math.round(Number(calc?.clientPrice)) - Math.round(Number(calc?.baseClientPrice));
  if (calc?.hasCalledPrice) {
    if (calledDelta !== 0) {
      risks.push(`내가 부른 금액으로 가견적 대비 ${calledDelta > 0 ? '+' : ''}${calledDelta}만 조정`);
    }
  } else if (up > 0) {
    risks.push(`답사 후 +${up}만 올랐습니다`);
  }
  if (c?.lifting?.elevator === 'no') risks.push('엘리베이터 없음(양중비·인력 위험)');
  if (c?.survey?.wasteMixed) risks.push('혼합 폐기물(처리비 3~6배)');
  if (c?.survey?.existingLeak) risks.push('누수 흔적(하자 배상 위험)');
  if (c?.survey?.loadBearingWall) risks.push('내력벽 철거(구조 검토 필요)');
  if (budget > 0 && target > budget) risks.push(`희망가 ${budget.toLocaleString('ko-KR')}만보다 ${(target - budget).toLocaleString('ko-KR')}만 높습니다`);

  const over = marketOver(calc, target);
  const under = marketUnder(calc, target);
  let level = 'green';
  if (margin <= 0 || (budget > 0 && target > budget * 1.1)) level = 'red';
  else if (margin < 12 || risks.length >= 2 || (budget > 0 && target > budget) || over || under) level = 'yellow';

  const map = {
    green: { emoji: '🟢', title: '진행 추천 (충분히 남습니다)', tone: 'ok' },
    yellow: { emoji: '🟡', title: '조율 후 진행 (추가금 협의 또는 사양 축소 필요)', tone: 'warn' },
    red: { emoji: '🔴', title: '포기·패스 권장 (적자 또는 하자·분쟁 리스크)', tone: 'bad' },
  };
  const reasons = [];
  if (over) reasons.push(over.reason);
  if (under) reasons.push(under.reason);
  if (margin <= 0) reasons.push(`받는 금액 ${target.toLocaleString('ko-KR')}만 < 보수적 원가 ${cost.toLocaleString('ko-KR')}만 — 적자입니다.`);
  else reasons.push(`보수적 마진 ${pct(margin)} · 하루 ${daily}만원`);
  if (budget > 0) reasons.push(`고객 희망 ${budget.toLocaleString('ko-KR')}만 · 현재 ${target.toLocaleString('ko-KR')}만`);
  risks.slice(0, 3).forEach((r) => reasons.push(r));
  const head = over && level === 'yellow' ? { ...map.yellow, title: '시세보다 비쌈 (금액 근거·조율 필요)' } : map[level];
  return { ...head, level, budget, target, cost, margin, daily, risks, reasons, marketOver: over };
}


// AI가 준 신호를 화면 배지 형태로 바꾼다 (없으면 null)
export function aiSignalOf(ai, calc) {
  const sig = ai?.signal;
  if (!sig || !['green', 'yellow', 'red'].includes(sig.level)) return null;
  // AI 신호도 시세 밴드를 우회하지 못한다 — 밴드 high 초과면 초록 금지
  const over = calc ? marketOver(calc) : null;
  const under = calc ? marketUnder(calc) : null;
  const level = sig.level === 'green' && (over || under) ? 'yellow' : sig.level;
  const map = {
    green: { emoji: '🟢', tone: 'ok' },
    yellow: { emoji: '🟡', tone: 'warn' },
    red: { emoji: '🔴', tone: 'bad' },
  };
  const title = level !== sig.level ? (over ? '시세보다 비쌈 (금액 근거·조율 필요)' : '시세보다 낮음 (범위 확인 필요)') : (sig.title || map[level].title);
  return { ...map[level], level, title, reasons: [...(over ? [over.reason] : []), ...(under ? [under.reason] : []), ...(sig.reason ? [sig.reason] : [])] };
}
