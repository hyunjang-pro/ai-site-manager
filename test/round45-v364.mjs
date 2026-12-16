import assert from 'node:assert/strict';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { subsidyDisplayLines, subsidyNotice, buildQuote } from '../src/lib/docs.js';
import { SUBSIDY_RULES } from '../src/lib/subsidy.js';
import { COMPETITOR_FORMULA_VALIDATION } from '../src/lib/benchmark.js';
import { RATE_FIELDS } from '../src/lib/rates.js';
let n=0;const ok=(name,cond,extra='')=>{n++;assert.ok(cond,`${name} ${extra}`);console.log(`ok ${n} - ${name}`)};
function intake(text,basis){const r=classifyRequest(text);const c=composeCase({trade:r.trade,patch:r.patch});c.notes=text;c.rawInput=text;c.survey={...(c.survey||{}),subsidyBasis:basis};return{c,calc:computeEstimate(c)}}
{
 const {c,calc}=intake('카페 20평 원상복구 철거해주세요','gross');
 const lines=subsidyDisplayLines(c,calc);
 ok('총공사비·예상한도·조건 3줄',lines.length===3,JSON.stringify(lines));
 ok('전액차감 0원 후킹 없음',!lines.join(' ').includes('실부담 0'));
 ok('부가세 미지원·심사 조건',lines[2].includes('부가세는 지원되지')&&lines[2].includes('심사 결과'));
 ok('기준일 표기',lines[2].includes('2026-12-16'));
 const doc=buildQuote(c,calc,null,null);
 ok('견적서 지원금 줄 포함',doc.subsidyLines.length===3);
 ok('손님 문서 내부어 없음',!/원가|마진|순익/.test(doc.subsidyLines.join(' ')));
}
{
 const {c,calc}=intake('아파트 32평 전체 철거해주세요','gross');
 ok('주거 지원금 표시 없음',subsidyDisplayLines(c,calc).length===0);
}
ok('지원금 규칙 메타데이터',SUBSIDY_RULES.asOf==='2026-12-16'&&SUBSIDY_RULES.conditions.includes('부가세 미지원'));
{
 const {c}=intake('카페 20평 원상복구 철거해주세요','gross');
 ok('안내 문자 기준일·조건',subsidyNotice(c).includes('2026-12-16')&&subsidyNotice(c).includes('전용면적'));
}
ok('경쟁사 공식 DB 대입 오차 기록·미적용',COMPETITOR_FORMULA_VALIDATION.applied===false&&COMPETITOR_FORMULA_VALIDATION.mape.commercialFull>30.8);
ok('폐기물 플러그 칸 내부값 표기',RATE_FIELDS[0].fields.some(f=>f.label.includes('모델 내부값'))&&RATE_FIELDS[0].hint.includes('실제 차량 지급액'));
console.log(`round45-v364: ${n} checks passed`);
