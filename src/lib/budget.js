// 손님 예산 · 넉넉히 잡은 원가 · 마진으로 '이 일을 잡을지' 판단 표시을 만든다.
import { estimateWorkDays } from './schedule.js';
import { identifyBlockers } from './place.js';
import { parseManwonInput, normalizeKorAmountText } from './payments.js';

// 라운드281: '예산 1억'·'예산 최대 3000만원'·'예산: 5천만원'·'희망가 3000만원'을
// 못 읽어 예산이 0이 되고, 예산 초과 견적에도 초록 신호가 떴다. 금액 표기는
// 입금 입력과 같은 파서(parseManwonInput)로 읽어 억·천만 표기를 통일한다.
const AMOUNT = String.raw`([\d,]+(?:\.\d+)?\s*(?:억|천만|백만|십만|만|천)(?:\s*[\d,]+(?:\.\d+)?\s*(?:천만|백만|십만|만|천|백))*\s*원?)`;
export function parseBudget(text = '') {
  const t = normalizeKorAmountText(String(text || '')).replace(/\s+/g, ' '); // 라운드296 한글 숫자 예산
  const cap = (n) => Math.min(100000, Math.max(0, n)); // 10억(10만만원) 상한 — 오타·과대 숫자 방어
  // 라운드294: 범위 예산('예산 500~1000만원'·'500만원에서 1000만원 사이')은
  // 상한이 예산이다. 예전에는 못 읽어 0(초록 거짓 신호)이거나 하한 500을
  // 상한으로 읽어 빨간 오경보가 떴다. 예산·희망 맥락이 있을 때만 범위로 본다.
  const range = t.match(new RegExp(`(?:예산|희망가|희망\s*금액)(?:은|는|이|가)?\\s*(?:최대|최고)?\\s*[:：]?\\s*([\\d,]+(?:\\.\\d+)?)\\s*(만원|만|억)?\\s*(?:~|∼|-|–|에서|부터)\\s*${AMOUNT}`))
    || t.match(new RegExp(`([\\d,]+(?:\\.\\d+)?)\\s*(만원|만|억)?\\s*(?:~|∼|-|–|에서|부터)\\s*${AMOUNT}\\s*(?:사이|이하|까지|내외|정도)`));
  if (range) {
    const lo = parseManwonInput(`${range[1].replace(/,/g, '')}${range[2] || '만원'}`);
    const hi = parseManwonInput(String(range[3]).replace(/\s+/g, ''));
    if (lo.ok && hi.ok) return cap(Math.max(lo.amount, hi.amount));
  }
  // 라운드517: 원 단위 예산('예산 5,000,000원')을 못 읽어 0이 됐다.
  const won = t.match(/(?:예산|희망가|희망\s*금액)(?:은|는|이|가)?\s*(?:최대|최고)?\s*[:：]?\s*([\d,]{5,})\s*원/)
    || t.match(/([\d,]{5,})\s*원\s*(?:미만|이하|내외|정도|까지)/);
  if (won) {
    const parsedWon = parseManwonInput(`${won[1].replace(/,/g, '')}원`);
    if (parsedWon.ok) return cap(parsedWon.amount);
  }
  // 라운드551: '희망금액 400만·최대 500만·1억2천 예산·400만원 생각'도 예산이다.
  // 못 읽으면 예산 초과 견적에 초록 신호가 떴다.
  const m = t.match(new RegExp(`(?:예산|희망가|희망\s*금액)(?:은|는|이|가)?\\s*(?:최대|최고)?\\s*[:：]?\\s*${AMOUNT}`))
    || t.match(new RegExp(`(?:최대|최고)\\s*${AMOUNT}`))
    || t.match(new RegExp(`${AMOUNT}\\s*(?:예산|미만|이하|내외|정도|까지|생각)`));
  if (!m) return 0;
  const parsed = parseManwonInput(String(m[1]).replace(/\s+/g, ''));
  return parsed.ok ? cap(parsed.amount) : 0;
}

const pct = (n) => `${Number.isFinite(n) ? Math.round(n) : 0}%`;
const fin = (v, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);

// 보통 시세 상단(high)을 넘은 견적은 마진이 커도 초록(적극 추천)을 주지 않는다.
// max는 고급 옵션까지 허용하는 비정상 상한이라, max만 보면 560만 욕실도 초록이 됐다(P0-3).
// 마진만 보고 추천하면 다른 업체 견적과 비교하면 비싸 보여 수주를 잃는 금액을 앱이 부추긴다.
function marketOver(calc, compareOverride) {
  const band = calc?.sanity?.band || calc?.marketBand;
  const compare = Math.min(1e7, fin(compareOverride) || fin(calc?.sanity?.price) || 0);
  const ceiling = fin(band?.high) || fin(band?.max) || 0;
  if (!band || !(ceiling > 0) || !(compare > ceiling)) return null;
  const overBy = Math.round(compare - ceiling);
  const overPct = Math.round((overBy / ceiling) * 100);
  return {
    band,
    compare: Math.round(compare),
    overBy,
    overPct,
    reason: `보통 시세 ${fin(band.low).toLocaleString('ko-KR')}~${ceiling.toLocaleString('ko-KR')}만보다 ${overBy.toLocaleString('ko-KR')}만(${overPct}%) 높습니다 — 다른 업체 견적과 비교하면 비싸 보일 수 있으니, 왜 이 가격인지 견적서에 적어 보내거나 금액을 낮추세요.`,
  };
}

function marketUnder(calc, compareOverride) {
  const band = calc?.sanity?.band || calc?.marketBand;
  const compare = Math.min(1e7, fin(compareOverride) || fin(calc?.sanity?.price) || 0);
  const floor = fin(band?.low) || 0;
  if (!band || !(floor > 0) || !(compare > 0) || compare >= floor * 0.92) return null;
  return { band, compare: Math.round(compare), reason: `보통 시세 ${floor.toLocaleString('ko-KR')}~${fin(band.high).toLocaleString('ko-KR')}만보다 낮게 부르고 있습니다 — 범위·폐기물·복구 포함 여부를 확인하세요. 싸게 부른 뒤 추가금으로 메우면 분쟁이 됩니다.` };
}

// 2. 가견적 — 숨고 견적 캐시를 쓸지 판단
export function quoteSignal(calc, c) {
  const budget = parseBudget(`${c?.rawInput || ''} ${c?.notes || ''}`);
  const price = Math.round(fin(calc?.clientPrice));
  const cost = Math.round(fin(calc?.costWithBuffer));
  const margin = fin(calc?.marginBuffered);
  // 공사일수는 화면에 보이는 기간과 같은 값을 쓴다 — 4단계처럼 '하루 32만', 2단계만 '하루 96만'으로 어긋나지 않게.
  const days = Math.max(1, parseInt(c?.workDays, 10) || estimateWorkDays(c, calc));
  const daily = Math.round(fin(calc?.netProfitBuffered) / days);
  const reasons = [];

  let tone = 'green';
  if (budget > 0) {
    if (budget < cost) {
      tone = 'red';
      reasons.push(`손님 예산 ${budget.toLocaleString('ko-KR')}만 < 넉넉히 잡은 원가 ${cost.toLocaleString('ko-KR')}만 — 그대로 하면 적자입니다.`);
    } else if (price > budget) {
      tone = 'yellow';
      reasons.push(`견적 ${price.toLocaleString('ko-KR')}만 > 예산 ${budget.toLocaleString('ko-KR')}만 — 공사 범위를 줄이거나 금액을 맞춰 보세요.`);
    }
  }
  if (tone !== 'red') {
    if (margin <= 8 || calc.netProfitBuffered <= 0) {
      tone = 'red';
      reasons.push(`남는 비율 ${pct(margin)} · 남는 돈 ${Math.round(fin(calc?.netProfitBuffered))}만 — 하자 한 번이면 적자입니다.`);
    } else if (calc.isBid) {
      // 공고는 공사기간이 없어 '하루 수익'이 의미 없다 — 마진으로만 말한다
      reasons.push(`남는 비율 ${pct(margin)} — 공고 실행원가(수주금액 80%) 기준입니다.`);
    } else if (margin < 18) {
      tone = 'yellow';
      reasons.push(`남는 비율 ${pct(margin)} · 하루 ${daily}만 — 현장 보고 범위 맞춰 제안하세요.`);
    } else {
      reasons.push(`남는 비율 ${pct(margin)} · 하루 ${daily}만 — 예비비 넣고도 남습니다.`);
    }
  }
  if (budget > 0 && budget > 0 && tone !== 'red' && price <= budget) {
    reasons.push(`손님 예산 ${budget.toLocaleString('ko-KR')}만 안에 들어옵니다.`);
  }
  const over = marketOver(calc);
  if (over && tone === 'green') tone = 'yellow';
  const scopeUnconfirmed = calc.trade === 'demolition' && (calc.calibrationVersion || 1) >= 2 && !calc.demolitionScopeConfirmed;
  const unclassified = calc.trade === 'unclassified';
  if (unclassified && tone === 'green') tone = 'yellow';
  if (unclassified) reasons.unshift('공사 종류가 아직 정해지지 않았어요 — 어떤 공사인지 정한 뒤에 금액을 확정하세요.');
  // 식별 무답/모름·규모 미정은 초록 금지 (라운드33 P1-2) — 게이트와 같은 판정
  const blockers = identifyBlockers(c, calc);
  if (blockers.length && tone === 'green') tone = 'yellow';
  [...blockers].reverse().forEach((r) => reasons.unshift(r));
  const under = marketUnder(calc);
  if (under && tone === 'green') tone = 'yellow';
  if (under) reasons.unshift(under.reason);
  const editWarn = Array.isArray(calc?.lineEditWarnings) ? calc.lineEditWarnings : [];
  if (editWarn.length && tone === 'green') tone = 'yellow';
  editWarn.forEach((w) => reasons.unshift(w));
  if (over) reasons.unshift(over.reason);
  const map = {
    green: { emoji: '🟢', title: '이 금액으로 보내도 좋습니다', tone: 'ok' },
    yellow: { emoji: '🟡', title: '조금 더 확인하고 보내세요', tone: 'warn' },
    red: { emoji: '🔴', title: '이 금액이면 손해입니다 — 보내지 마세요', tone: 'bad' },
  };
  const head = over && tone === 'yellow' ? { ...map.yellow, title: '시세보다 비쌈 (왜 비싼지 적어 보내거나 금액을 낮추세요)' } : unclassified && tone === 'yellow' ? { ...map.yellow, title: '공사 종류 확인 필요 (확정 전 금액)' } : scopeUnconfirmed && tone === 'yellow' ? { ...map.yellow, title: '범위 확인 필요 (확인 전 금액)' } : map[tone];
  return { ...head, level: tone, budget, price, cost, margin, daily, reasons, marketOver: over };
}

// 4. 최종·수익 — 답사 후 수주 판단
export function finalSignal(calc, c) {
  const budget = parseBudget(`${c?.rawInput || ''} ${c?.notes || ''}`);
  // 라운드591: 제안가가 '200만원·삼백만원' 문자열이면 무시돼 손해 제안에도 노랑이 떴다.
  const proposalParsed = typeof c?.negotiation?.proposal === 'string' && /[억천만백십일이삼사오육칠팔구원]/.test(c.negotiation.proposal) ? parseManwonInput(c.negotiation.proposal) : null;
  const proposalRaw = proposalParsed ? (proposalParsed.ok ? proposalParsed.amount : NaN) : Number(c?.negotiation?.proposal);
  const proposal = Number.isFinite(proposalRaw) && proposalRaw > 0 ? Math.min(proposalRaw, 1e7) : 0;
  const target = proposal > 0 ? proposal : Math.round(fin(calc?.clientPrice));
  const cost = Math.round(fin(calc?.costWithBuffer));
  const margin = target > 0 ? Math.round(((target - cost) / target) * 100) : 0;
  const days = Math.max(1, parseInt(c?.workDays, 10) || estimateWorkDays(c, calc));
  const daily = Math.round((target - cost) / days);
  const risks = [];
  const logs = Array.isArray(c?.changeLogs) ? c.changeLogs.filter((x) => x && typeof x === 'object') : [];
  const up = logs.filter((l) => l.type !== 'decrease').reduce((s, l) => s + Math.max(0, fin(l.amount)), 0);
  // 내가 부른 금액을 직접 정했으면 '답사 후 +85만' 대신 가견적→최종의 실제 차이를 보여준다
  // (가견적 707만 → 내가 부른 606만인데 '+85만 올랐습니다'가 같이 뜨던 모순, 제보 #22499)
  const calledDelta = Math.round(fin(calc?.clientPrice)) - Math.round(fin(calc?.baseClientPrice));
  if (calc?.hasCalledPrice) {
    if (calledDelta !== 0) {
      risks.push(`내가 부른 금액으로 가견적 대비 ${calledDelta > 0 ? '+' : ''}${calledDelta}만 조정`);
    }
  } else if (up > 0) {
    risks.push(`답사 후 +${up}만 올랐습니다`);
  }
  if (c?.lifting?.elevator === 'no') risks.push('엘리베이터 없음 (자재 올리기·인력 더 듦)');
  if (c?.survey?.wasteMixed) risks.push('섞인 폐기물 (처리비 3~6배)');
  if (c?.survey?.existingLeak) risks.push('누수 흔적 (하자 책임 걱정)');
  if (c?.survey?.loadBearingWall) risks.push('내력벽 철거 (구조 확인 필요)');
  (Array.isArray(calc?.lineEditWarnings) ? calc.lineEditWarnings : []).forEach((w) => risks.push(w));
  if (budget > 0 && target > budget) risks.push(`희망가 ${budget.toLocaleString('ko-KR')}만보다 ${(target - budget).toLocaleString('ko-KR')}만 높습니다`);

  const over = marketOver(calc, target);
  const under = marketUnder(calc, target);
  let level = 'green';
  if (margin <= 0 || (budget > 0 && target > budget * 1.1)) level = 'red';
  else if (margin < 12 || risks.length >= 2 || (calc?.lineEditWarnings || []).length > 0 || (budget > 0 && target > budget) || over || under || calc.trade === 'unclassified') level = 'yellow';
  if (calc.trade === 'unclassified') risks.unshift('공사 종류 확정 전 금액');
  // 식별 무답/모름·범위 미확인·규모 미정은 4단계에서도 초록 금지 (라운드33 P1-2)
  const blockers = identifyBlockers(c, calc);
  if (blockers.length && level === 'green') level = 'yellow';
  [...blockers].reverse().forEach((r) => risks.unshift(r));

  const map = {
    green: { emoji: '🟢', title: '이 금액으로 보내도 좋습니다', tone: 'ok' },
    yellow: { emoji: '🟡', title: '조금 더 확인하고 보내세요', tone: 'warn' },
    red: { emoji: '🔴', title: '이 금액이면 손해입니다 — 보내지 마세요', tone: 'bad' },
  };
  const reasons = [];
  if (over) reasons.push(over.reason);
  if (under) reasons.push(under.reason);
  if (margin <= 0) reasons.push(`받는 금액 ${target.toLocaleString('ko-KR')}만 < 넉넉히 잡은 원가 ${cost.toLocaleString('ko-KR')}만 — 적자입니다.`);
  else reasons.push(`남는 비율 ${pct(margin)} · 하루 ${daily}만원`);
  if (budget > 0) reasons.push(`손님 희망 ${budget.toLocaleString('ko-KR')}만 · 현재 ${target.toLocaleString('ko-KR')}만`);
  risks.slice(0, 3).forEach((r) => reasons.push(r));
  const head = over && level === 'yellow' ? { ...map.yellow, title: '시세보다 비쌈 (왜 비싼지 적어 보내거나 금액을 낮추세요)' } : map[level];
  return { ...head, level, budget, target, cost, margin, daily, risks, reasons, marketOver: over };
}


// AI가 준 신호를 화면 배지 형태로 바꾼다 (없으면 null)
export function aiSignalOf(ai, calc, c = null) {
  const sig = ai?.signal;
  if (!sig || !['green', 'yellow', 'red'].includes(sig.level)) return null;
  // AI 신호도 시세 밴드를 우회하지 못한다 — 밴드 high 초과면 초록 금지
  const over = calc ? marketOver(calc) : null;
  const under = calc ? marketUnder(calc) : null;
  const blockers = c ? identifyBlockers(c, calc) : (calc?.sizeUnknown ? ['규모가 아직 정해지지 않았어요 — 규모를 확인한 뒤 금액을 확정하세요.'] : []);
  const level = sig.level === 'green' && (over || under || calc?.trade === 'unclassified' || (calc?.lineEditWarnings || []).length > 0 || blockers.length) ? 'yellow' : sig.level;
  const map = {
    green: { emoji: '🟢', tone: 'ok' },
    yellow: { emoji: '🟡', tone: 'warn' },
    red: { emoji: '🔴', tone: 'bad' },
  };
  const title = over && level === 'yellow' ? '시세보다 비쌈 (왜 비싼지 적어 보내거나 금액을 낮추세요)' : under && level === 'yellow' ? '시세보다 낮음 (범위 확인 필요)' : { green: '이 금액으로 보내도 좋습니다', yellow: '조금 더 확인하고 보내세요', red: '이 금액이면 손해입니다 — 보내지 마세요' }[level];
  return { ...map[level], level, title, reasons: [...blockers, ...(over ? [over.reason] : []), ...(under ? [under.reason] : []), ...(sig.reason ? [sig.reason] : [])] };
}
