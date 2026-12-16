import assert from 'node:assert/strict';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { DEFAULT_RATES, RATE_FIELDS, cloneRates, setRate } from '../src/lib/rates.js';
import { buildQuote, excludedFor } from '../src/lib/docs.js';
import { CUSTOMER_PRICE_WARNING, SPACE_COEFFICIENT_VALIDATION } from '../src/lib/benchmark.js';
let n=0; const ok=(name,cond,extra='')=>{n++;assert.ok(cond,`${name} ${extra}`);console.log(`ok ${n} - ${name}`)};
function intake(text,rates){const r=classifyRequest(text);const c=composeCase({trade:r.trade,patch:r.patch,settings:rates?{rates}:{}});c.notes=text;c.rawInput=text;return{c,calc:computeEstimate(c)}}
function withRates(pairs){let r=cloneRates(DEFAULT_RATES);pairs.forEach(([p,v])=>{r=setRate(r,p,v)});return r}
// 경쟁사 평당가를 넣어도 폐기물·소모품 유지
{
 const base=intake('천장 텍스 10평 철거해주세요');
 const rated=intake('천장 텍스 10평 철거해주세요',withRates([[['partial','ceiling'],0.9]]));
 ok('천장 평당 단가 줄',rated.calc.items.some(i=>i.id==='partial_rate_ceiling'&&i.amount===9));
 ok('폐기물 줄 유지',rated.calc.items.some(i=>i.id==='partial_waste'&&i.amount>0),JSON.stringify(rated.calc.items));
 ok('소모품 유지',rated.calc.items.some(i=>i.id==='partial_consum'));
 ok('원가가 노무 9만으로 무너지지 않음',rated.calc.totalDirectCost>25,`${base.calc.totalDirectCost}->${rated.calc.totalDirectCost}`);
}
// 손님가 경고 문구
ok('핵심 단가 힌트 손님가 경고',RATE_FIELDS[0].hint.includes('손님에게 부르는 값'));
ok('부위 단가 힌트 손님가·폐기물 별도',RATE_FIELDS[1].hint.includes('그대로 넣지 마세요')&&RATE_FIELDS[1].hint.includes('폐기물·소모품은 별도'));
ok('벤치마크 경고 상수',CUSTOMER_PRICE_WARNING.includes('마진 포함'));
ok('공간계수 가격 미적용 검증 기록',SPACE_COEFFICIENT_VALIDATION.appliedToPrice===false&&SPACE_COEFFICIENT_VALIDATION.commercialFull.n===11);
// 제외항목 동적
{
 const {c,calc}=intake('간판 2개 철거해주세요');
 const ex=excludedFor(c,calc,calc.trade);
 ok('포함된 간판은 제외항목에서 빠짐',!ex.some(x=>x.includes('간판')),JSON.stringify(ex));
 const wasteOut=excludedFor({...c,survey:{...(c.survey||{}),wasteExcluded:true}},calc,calc.trade);
 ok('폐기물 별도 명시',wasteOut[0].includes('폐기물 반출·처리(별도)'));
 const scopeOut=excludedFor({...c,excludedScopes:['window']},calc,calc.trade);
 ok('제외 공종 명시',scopeOut.some(x=>x==='창호 공사'));
 const doc=buildQuote(c,calc,null,null);
 ok('견적서 제외항목 동적 반영',Array.isArray(doc.excluded)&&!doc.excluded.some(x=>x.includes('간판')));
}
console.log(`round41-v360: ${n} checks passed`);
