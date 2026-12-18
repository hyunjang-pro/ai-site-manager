// 라운드201~205 회귀: 다른 탭 삭제 2단계 확인 · 가견적 복사 순서 ·
// 탭 핵심 바로가기 · 공고 데이터 초기 번들 분리 · 모달 접근성 · 케이스 0건 ·
// 교차검수+실사용 판정. 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { copyGateForText } from '../src/lib/copyGuard.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const INTERNAL = ['원가', '하한', '안전선', '목표가', '남는 돈', '순익', '마진', '예비비'];
const mk = (text) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  return c;
};
const ui = src('../src/components/ui.jsx');
const info = src('../src/components/tabs/InfoTab.jsx');
const estimate = src('../src/components/tabs/EstimateTab.jsx');
const survey = src('../src/components/tabs/SurveyTab.jsx');
const profit = src('../src/components/tabs/ProfitTab.jsx');
const doc = src('../src/components/tabs/DocTab.jsx');
const app = src('../src/App.jsx');
const home = src('../src/components/HomeScreen.jsx');

// ── 201 다른 탭 삭제 2단계 확인 ──
{
  ok(/export function DeleteIconButton/.test(ui) && /min-h-12 min-w-12/.test(ui)
    && /정말 삭제\?/.test(ui),
  '201 사진 삭제 버튼 48px+2단계 확인 공통 부품');
  ok((info.match(/<DeleteButton /g) || []).length === 3
    && /<DeleteIconButton/.test(info) && !/>지우기<\/button>/.test(info),
  '201 정보 탭 연락·방문·소개 기록+현장 사진 삭제 확인 통일');
  ok(/<DeleteButton label="경쟁 견적 기록 삭제"/.test(profit)
    && !/aria-label="경쟁 견적 기록 삭제" onClick/.test(profit),
  '201 금액 탭 경쟁 견적 삭제 확인');
  ok(/<DeleteButton label=\{`\$\{it\.label\} 항목 삭제`\}/.test(survey),
  '201 답사 맞춤 체크(금액 포함) 삭제 확인');
  ok(/<DeleteIconButton[\s\S]{0,200}참고 사진 삭제/.test(estimate)
    && !/h-6 w-6 items-center justify-center rounded bg-white\/90/.test(estimate),
  '201 가견적 참고 사진 24px 삭제 버튼 제거(48px+확인)');
}

// ── 202 가견적 복사 순서 ──
{
  const iCosts = estimate.indexOf('id="estimate-costs"');
  const iSend = estimate.indexOf('id="estimate-send"');
  ok(iCosts > 0 && iSend > iCosts,
    '202 부대비용·항목 편집이 견적 글 복사보다 먼저 (복사 후 금액 변경 사고 차단)');
  ok((estimate.match(/<SiteCostCard /g) || []).length === 1
    && (estimate.match(/<LineEditor /g) || []).length === 1,
  '202 부대비용·항목 편집 중복 없음');
}

// ── 203 다른 탭 핵심 바로가기 ──
{
  ok(/export function JumpCard/.test(ui) && /tagName === 'DETAILS'/.test(ui) && /node\.open = true/.test(ui),
    '203 공통 바로가기 — 접힌 묶음 열어 주고 이동');
  const tabs = [
    ['정보', info, ['info-input', 'info-trade', 'info-client']],
    ['가견적', estimate, ['estimate-price', 'estimate-costs', 'estimate-send']],
    ['답사', survey, ['survey-identify', 'survey-memo', 'survey-check']],
    ['금액', profit, ['profit-amount', 'profit-payments', 'profit-nego']],
    ['문서', doc, ['doc-send', 'doc-preview', 'doc-sent']],
  ];
  for (const [name, t, ids] of tabs) {
    ok(/<JumpCard/.test(t) && ids.every((id) => t.includes(`id="${id}"`) || t.includes(`id: '${id}'`)),
      `203 ${name} 탭 바로가기+앵커 3개`);
  }
  ok(/<SectionCard fold title=\{`왜 이 금액이 안전빵인가요/.test(profit),
    '203 금액 탭 안전빵 근거 접기 — 금액 판단 버튼이 묻히지 않음');
}

// ── 204 공고 데이터 초기 번들 분리 ──
{
  ok(!/from '\.\/lib\/bids\.js'/.test(app) && /import\('\.\/lib\/bids\.js'\)/.test(app),
    '204 App이 공고 데이터를 정적 import 하지 않음 (초기 번들 분리)');
  ok(/useState\(null\)/.test(app) && /공고 확인 중/.test(home)
    && !/bids = \{ open: 0/.test(home),
  '204 불러오기 전 공고 없음으로 거짓 표시하지 않음');
}

// ── 205 모달 접근성 ──
{
  ok(/useModalA11y/.test(ui) && /e\.key === 'Escape'/.test(ui)
    && /document\.body\.style\.overflow = 'hidden'/.test(ui)
    && /modalLockCount/.test(ui),
  '205 모달 Esc 닫기·배경 스크롤 잠금(중첩 개수 셈)');
  ok(/data-autofocus/.test(ui) && /prevFocus\.focus/.test(ui),
    '205 첫 포커스는 취소 버튼·닫은 뒤 원래 자리로 복귀');
  ok((ui.match(/useModalA11y\(open, onClose\)/g) || []).length >= 3,
    '205 Modal·ConfirmSheet 둘 다 적용');
}

// ── 205 케이스 0건 ──
{
  const extra = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra34.json', import.meta.url), 'utf8'));
  ok(extra.cases.length === 0 && extra.meta.new === 0 && extra.meta.round === 205,
    '205 케이스 신규 0건 정직 기록 (extra34)');
  ok(JSON.stringify(POOL_META).includes('681'), '205 풀 681 유지');
}

// ── 205 교차검수 + 실사용 판정 (시뮬레이션) ──
{
  const flows = [
    ['철거', '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다'],
    ['원복', '구미 20평 카페 원상복구 해야 해요 폐업했어요 폐기물 포함 1층'],
    ['욕실', '구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음'],
    ['도배', '안동 24평 아파트 도배 장판 해주세요 실크벽지로요'],
    ['복합', '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음'],
  ];
  for (const [name, text] of flows) {
    const c = mk(text);
    c.competitorQuotes = [{ id: 'x1', company: '내부 경쟁업체', amountMan: 999 }];
    c.contactLog = [{ id: 'x2', kind: '전화', text: '내부 연락 메모' }];
    const calc = computeEstimate(c);
    const q = buildQuote(c, calc, null, null);
    const txt = quoteText(q, calc);
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `205 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && !txt.includes('내부 경쟁업체') && !txt.includes('내부 연락 메모')
      && copyGateForText(txt).ok,
    `205 ${name} 줄합·보여주기·문서 누출 0 (경쟁·연락 기록 포함)`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice,
      `205 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `205 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round201-205 total ${n} checks passed`);
