// 실측 자동 생성·단가 카드 섀도 (정확도 착수 15탄) — 측정 전용.
// 대표 풀(structured·부분철거 제외)에서 단가 후보를 하나씩 ±20% 움직여
// 예측 금액이 얼마나 흔들리는지(민감도)와 MAPE 변화를 잰다. 가족 실제
// 단가가 기본값과 다를 때 그 칸을 확인하지 않으면 생기는 오차의 크기다.
// 가격 계수·정책·대표 정의 무변경. 재현: node scripts/accuracy-actuals-card-shadow.mjs
import { POOL_ROWS } from '../src/lib/referencePool.js';
import { decodePoolRow } from '../src/lib/frozenMeasure.js';
import { poolRowToCase, replayGroupOf } from '../src/lib/replayMeasure.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { DEFAULT_RATES, getRate, setRate } from '../src/lib/rates.js';
import { RATE_CARD_CANDIDATES } from '../src/lib/actualsCardShadow.js';

const rows = POOL_ROWS.map(decodePoolRow)
  .filter((r) => r.amount > 0 && replayGroupOf(r) !== '부분철거'
    && ['demolition', 'wallpaper', 'bathroom', 'kitchen'].includes(r.trade)
    && (r.size > 0 || r.trade === 'bathroom' || r.trade === 'kitchen'));

const predOf = (row, rates) => {
  const { caseObj } = poolRowToCase(row, 'structured');
  if (rates) caseObj.unitPriceSnapshot = rates;
  const e = computeEstimate(caseObj);
  return row.margin0 ? e.totalDirectCost : e.clientPrice;
};

const base = rows.map((r) => predOf(r, null));
const mape = (preds) => preds.reduce((s, p, i) => s + Math.abs(p - rows[i].amount) / rows[i].amount, 0) / rows.length * 100;
const baseMape = mape(base);
console.log(`대표 n=${rows.length} 기준 MAPE ${baseMape.toFixed(1)}%`);

const results = [];
for (const cand of RATE_CARD_CANDIDATES) {
  const def = getRate(DEFAULT_RATES, cand.path, 0);
  if (!(def > 0)) continue;
  for (const factor of [1.2, 0.8]) {
    const rates = setRate(DEFAULT_RATES, cand.path, def * factor);
    const preds = rows.map((r) => predOf(r, rates));
    const deltas = preds.map((p, i) => (base[i] > 0 ? (p - base[i]) / base[i] : 0));
    const moved = deltas.filter((d) => Math.abs(d) > 0.01).length;
    const meanAbs = deltas.reduce((s, d) => s + Math.abs(d), 0) / deltas.length * 100;
    const maxAbs = Math.max(...deltas.map(Math.abs)) * 100;
    results.push({ ...cand, def, factor, moved, meanAbs, maxAbs, mape: mape(preds) });
  }
}
const byCand = new Map();
for (const r of results) {
  const k = r.path.join('.');
  if (!byCand.has(k)) byCand.set(k, []);
  byCand.get(k).push(r);
}
const ranked = [...byCand.entries()].map(([k, rs]) => ({
  key: k, label: rs[0].label, unit: rs[0].unit, def: rs[0].def, inGuide: rs[0].inGuide,
  meanAbs: Math.max(...rs.map((r) => r.meanAbs)),
  moved: Math.max(...rs.map((r) => r.moved)),
  maxAbs: Math.max(...rs.map((r) => r.maxAbs)),
  mapeUp: rs.find((r) => r.factor === 1.2).mape,
  mapeDown: rs.find((r) => r.factor === 0.8).mape,
})).sort((a, b) => b.meanAbs - a.meanAbs);

for (const r of ranked) {
  console.log(`${r.inGuide ? '[기존6칸]' : '[후보]   '} ${r.label}(${r.key}=${r.def}${r.unit}) ±20% → 평균|Δ금액| ${r.meanAbs.toFixed(2)}% · 1% 넘게 움직이는 행 ${r.moved}/${rows.length} · 최대 ${r.maxAbs.toFixed(1)}% · MAPE +20% ${r.mapeUp.toFixed(1)} / -20% ${r.mapeDown.toFixed(1)} (기준 ${baseMape.toFixed(1)})`);
}

// 기존 6칸 전부 +20% / 전부 -20% 동시 이동 — 확인 안 한 단가가 한 방향으로
// 몰릴 때의 상한 감각.
for (const factor of [1.2, 0.8]) {
  let rates = DEFAULT_RATES;
  for (const cand of RATE_CARD_CANDIDATES.filter((c) => c.inGuide)) {
    rates = setRate(rates, cand.path, getRate(DEFAULT_RATES, cand.path, 0) * factor);
  }
  const preds = rows.map((r) => predOf(r, rates));
  const meanAbs = preds.reduce((s, p, i) => s + Math.abs(p - base[i]) / base[i], 0) / rows.length * 100;
  console.log(`기존 6칸 전부 ${factor > 1 ? '+20%' : '-20%'} → 평균|Δ금액| ${meanAbs.toFixed(2)}% · MAPE ${mape(preds).toFixed(1)}%`);
}
export { ranked, baseMape, rows };
