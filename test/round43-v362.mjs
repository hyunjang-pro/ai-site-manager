import assert from 'node:assert/strict';
import { distributionStats } from '../src/lib/benchmark.js';
import { similarCases } from '../src/lib/reference.js';
import { marketBand } from '../src/lib/engine/sanity.js';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
let n=0;const ok=(name,cond,extra='')=>{n++;assert.ok(cond,`${name} ${extra}`);console.log(`ok ${n} - ${name}`)};
ok('소표본 구간 숨김',distributionStats([1,2,3]).showRange===false&&distributionStats([1,2,3]).q1===null);
ok('8건 이상 구간 표시',distributionStats([1,2,3,4,5,6,7,8]).showRange===true);
function intake(text){const r=classifyRequest(text);const c=composeCase({trade:r.trade,patch:r.patch});c.notes=text;c.rawInput=text;const calc=computeEstimate(c);return{c,calc,ref:similarCases(c,calc,[])}}
{
 const {ref}=intake('아파트 32평 전체 철거해주세요');
 ok('전체철거 같은 범위 통계(마진0 소계 제외 후 소표본)',ref.comparableStats&&ref.comparableStats.n<8&&ref.comparableStats.showRange===false,JSON.stringify(ref.comparableStats)); // 라운드60 금액기준 분리
 ok('가운데·구간 숨김 문구',/가운데 금액 평당/.test(ref.statsText)&&/사례가 적어/.test(ref.statsText),ref.statsText);
 ok('출처·기준일·손님가',ref.statsText.includes('2026-12-16')&&ref.basis.includes('손님가'));
 const cafe=intake('카페 20평 원상복구 철거해주세요').ref;
 // 라운드46~48 extra6b 원복 +11건으로 카페 원복 비교표본이 8건에 도달해 보통 구간이 열린다
 ok('카페 원복 표본 8건 구간 표시',cafe.comparableStats.n>=8&&cafe.statsText.includes('보통 이 사이'),cafe.statsText);
}
{
 const band=marketBand({trade:'demolition',kind:'restore',sizeValue:20,sizeUnit:'평'});
 ok('시세 밴드 출처·기준일',band.asOf==='2026-12-16'&&band.source.includes('22곳'));
 ok('시세 밴드 손님가 기준',band.priceBasis.includes('마진 포함'));
 ok('밴드 수치 무변경',band.low===280&&band.high===560,`${band.low}~${band.high}`);
}
console.log(`round43-v362: ${n} checks passed`);
