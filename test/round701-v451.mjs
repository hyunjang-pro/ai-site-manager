// 전수 18차 회귀: 내부말 동의어·변형, 확정 문구 우회, 지원금 게이트, 우회 사유 타입
import assert from 'node:assert';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { gateBypassValid, makeGateBypass } from '../src/lib/gateBypass.js';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n += 1; };
for (const w of ['원ㄱ가 100', '손실 30', '남은돈 40', '실행가 200', '매입단가 5', '최소금액 150', '목표금액 300', '우리단가 22', 'cost 100', '原価 100']) {
  ok(copyGateForText(`추가 작업 ${w}만원`).ok === false, `복사 차단 ${w}`);
}
ok(copyGateForText('욕실 타일 교체 100만원입니다').ok === true, '정상 글 통과');

const mk = () => {
  const r = classifyRequest('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  return c;
};
// 추가작업 이름 내부말 변형 → 견적서에 안 실림
const c1 = mk();
c1.extraLines = [{ id: 'e1', name: '원12가 조정', amount: 10, agreed: true }];
const calc1 = computeEstimate(c1);
ok(!quoteText(buildQuote(c1, calc1, null, null), calc1).includes('원12가'), '추가작업 변형 이름 차단');
const c2 = mk();
c2.extraLines = [{ id: 'e1', name: '로스율 반영', amount: 10, agreed: true }];
const calc2 = computeEstimate(c2);
ok(!quoteText(buildQuote(c2, calc2, null, null), calc2).includes('로스율'), '로스율 이름 차단');
// 장소 칸 내부말
const c3 = mk(); c3.location = '원가 200만 현장';
const calc3 = computeEstimate(c3);
ok(!quoteText(buildQuote(c3, calc3, null, null), calc3).includes('원가 200'), '장소 내부말 차단');
// 단계만 바꿔도 식별 전 확정 문구 금지
const c4 = mk(); c4.stage = 'survey'; c4.finalQuote = false;
const calc4 = computeEstimate(c4);
ok(!quoteText(buildQuote(c4, calc4, null, null), calc4).includes('확정 견적입니다'), '식별 전 확정 문구 금지');
// 지원금 게이트 하한 아래
const c5 = mk();
const calc5 = { ...computeEstimate(c5), belowFloor: true, identifyComplete: true };
ok(docGate(c5, calc5, 'subsidy').ok === false, '지원금 하한 게이트');
// 우회 사유 비문자열 무효
const c6 = mk(); const calc6 = computeEstimate(c6);
c6.gateBypass = { ...makeGateBypass(c6, calc6, '사유'), reason: 123 };
ok(gateBypassValid(c6, calc6) === false, '비문자열 우회 사유 무효');
c6.gateBypass = makeGateBypass(c6, calc6, '손님과 합의');
ok(gateBypassValid(c6, calc6) === true, '정상 우회 사유 유효');

console.log(`round701-v451 ${n} checks ok`);
