import assert from 'node:assert/strict';
import { SPACE_COEFFICIENT_VALIDATION, SIGNAL_CEILING_SIMULATION, industryCheckQuestions } from '../src/lib/benchmark.js';
import { firstCallQuestions } from '../src/lib/parse.js';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
let n=0;const ok=(name,cond,extra='')=>{n++;assert.ok(cond,`${name} ${extra}`);console.log(`ok ${n} - ${name}`)};
ok('상가/주거 계수 미재현',SPACE_COEFFICIENT_VALIDATION.commercialFull.medianPerPyung<SPACE_COEFFICIENT_VALIDATION.residentialFull.medianPerPyung);
ok('계수 가격 미적용',SPACE_COEFFICIENT_VALIDATION.appliedToPrice===false);
ok('신호등 상한 조이기 오경고 증가',SIGNAL_CEILING_SIMULATION.rows[1].candidateAbovePct>SIGNAL_CEILING_SIMULATION.rows[1].currentAbovePct);
ok('신호등 상한 미적용 제안',SIGNAL_CEILING_SIMULATION.applied===false);
ok('식당 설비 질문',industryCheckQuestions('식당 철거')[0].includes('그리스트랩'));
ok('미용실 설비 질문',industryCheckQuestions('미용실 원복')[0].includes('샴푸대'));
ok('학원 설비 질문',industryCheckQuestions('학원 철거')[0].includes('소방'));
function intake(text){const r=classifyRequest(text);const c=composeCase({trade:r.trade,patch:r.patch});c.notes=text;c.rawInput=text;return{c,calc:computeEstimate(c)}}
{
 const {c,calc}=intake('식당 20평 원상복구 철거해주세요');
 const qs=firstCallQuestions(c,{});
 ok('첫 통화 질문에 업종 설비 포함',qs.some(q=>q.includes('그리스트랩')),JSON.stringify(qs));
 ok('질문 3개 유지',qs.length===3);
 ok('계수 미적용 가격 고정 확인용',calc.clientPrice>0,`${calc.clientPrice}`);
}
console.log(`round44-v363: ${n} checks passed`);
