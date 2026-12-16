import assert from 'node:assert/strict';
import { DEFAULT_RATES, RATE_FIELDS, cloneRates, setRate } from '../src/lib/rates.js';
import { PROTECT_BENCHMARK, protectRateWarning, reverseCostRange } from '../src/lib/benchmark.js';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
let n=0;const ok=(name,cond,extra='')=>{n++;assert.ok(cond,`${name} ${extra}`);console.log(`ok ${n} - ${name}`)};
ok('역산 범위 13~28',PROTECT_BENCHMARK.low===13&&PROTECT_BENCHMARK.high===28,JSON.stringify(PROTECT_BENCHMARK));
ok('마진 가정 명시 역산',reverseCostRange(20,35).marginLow===0.2&&reverseCostRange(20,35).marginHigh===0.35);
ok('기본 8만 경고',protectRateWarning(8).includes('13~28만원보다 낮습니다'));
ok('13만 경고 없음',protectRateWarning(13)==='');
ok('시장 청구 20만을 원가로 복사하지 않음',DEFAULT_RATES.site.protect===8);
ok('보양 핵심 단가 그룹',RATE_FIELDS[0].fields.some(f=>f.path.join('.')==='site.protect'));
ok('보양 중복 칸 없음',RATE_FIELDS.flatMap(g=>g.fields).filter(f=>f.path.join('.')==='site.protect').length===1);
// 가족이 13만으로 올리면 보양 켜진 현장 원가 +5만
function intake(rates){const text='24평 아파트 전체 철거해주세요';const r=classifyRequest(text);const c=composeCase({trade:r.trade,patch:r.patch,settings:rates?{rates}:{}});c.notes=text;c.rawInput=text;c.survey={...(c.survey||{}),protectLevel:true};return computeEstimate(c)}
const base=intake(null);let rates=setRate(cloneRates(DEFAULT_RATES),['site','protect'],13);const raised=intake(rates);
ok('보양 8→13 원가 반영',raised.totalDirectCost===base.totalDirectCost+5,`${base.totalDirectCost}->${raised.totalDirectCost}`);
console.log(`round42-v361: ${n} checks passed`);
