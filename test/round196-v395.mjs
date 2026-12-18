// 라운드196~200 회귀: 시공 탭 기록 그룹 접기+미처리 배지 · 삭제 2단계 확인 ·
// 핵심 바로가기 · Fold 열기/닫기 표시 · 케이스 0건 · 교차검수+실사용 판정.
// 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { duringRecordAlerts, closingRecordAlerts } from '../src/lib/recordGroups.js';
import { addEquipmentEntry, addCrewEntry, addMaterialReturn } from '../src/lib/siteRecords.js';
import { addOptionEntry, addDelayEntry } from '../src/lib/diaryRecords.js';
import { addKeyEntry, addDocEntry } from '../src/lib/closingRecords.js';
import { addComplaintEntry, addAccessEntry, addDeliveryEntry } from '../src/lib/fieldRecords.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { kstToday } from '../src/lib/date.js';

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
const TODAY = '2026-12-18';
const build = src('../src/components/tabs/BuildTab.jsx');
const ui = src('../src/components/ui.jsx');

// ── 196 기록 그룹 접기 + 미처리 배지 ──
{
  const empty = duringRecordAlerts({}, TODAY);
  ok(empty.count === 0 && empty.label === '', '196 기록 없으면 챙길 것 없음 (거짓 경고 없음)');
  const c = {
    equipmentLog: addEquipmentEntry([], { item: '내부 장비', rentDate: '2026-12-10', dueDate: '2026-12-15' }),
    crewLog: addCrewEntry([], { date: TODAY, role: '타일공', count: 2, wageMan: 25 }),
    materialReturns: addMaterialReturn([], { date: TODAY, kind: '반품', item: '내부 자재' }),
    optionLog: addOptionEntry([], { date: TODAY, item: '벽지 색' }),
    delayLog: addDelayEntry([], { startDate: TODAY, reason: '날씨' }),
  };
  const a = duringRecordAlerts(c, TODAY);
  ok(a.count === 5 && a.label.includes('장비 반납 기한 지남 1건') && a.label.includes('일당 미지급'),
    '196 공사 중 미처리 5가지 집계·라벨');
  ok(duringRecordAlerts(null, TODAY).count === 0
    && duringRecordAlerts({ equipmentLog: '깨짐', crewLog: [null] }, TODAY).count === 0,
  '196 깨진 저장본에도 죽지 않음');
  const c2 = {
    complaintLog: addComplaintEntry([], { date: TODAY, kind: '손님 민원', text: '내부 민원' }),
    deliveryLog: addDeliveryEntry([], { item: '내부 자재', expectedDate: '2026-12-15' }),
    accessLog: addAccessEntry([], { date: '2026-12-15', kind: '엘리베이터 예약' }),
    docLog: addDocEntry([], { date: TODAY, name: '산재보험', expiryDate: '2026-12-01' }),
    keyLog: addKeyEntry([], { date: TODAY, label: '현관 열쇠' }),
  };
  const b = closingRecordAlerts(c2, TODAY);
  ok(b.count === 5 && b.label.includes('민원·요청 미처리 1건') && b.label.includes('열쇠 미반납 1건'),
    '196 마무리·운영 미처리 5가지 집계·라벨');
  ok(closingRecordAlerts({}, TODAY).count === 0, '196 마무리 기록 없으면 챙길 것 없음');
  // 그룹 접기가 핵심 카드(5 일차별·7 마무리)를 감싸지 않는지 순서 확인
  const iDuring = build.indexOf('공사 중 기록 모음');
  const iDay = build.indexOf('일차별 투입 인원');
  const iClosing = build.indexOf('마무리·운영 기록 모음');
  const iFinish = build.indexOf('공사 끝 확인·잔금 받고 마무리');
  ok(iDuring > 0 && iDuring < iDay && iClosing > iDay && iClosing < iFinish,
    '196 그룹 순서: 공사 중 기록 → 일차별(5) → 마무리 기록 → 마무리(7)');
  ok(/챙길 것/.test(build) && /duringAlerts\.label/.test(build) && /closingAlerts\.label/.test(build),
    '196 접힌 그룹 머리말에 미처리 배지 배선');
  const foldCards = (build.match(/<SectionCard fold/g) || []).length;
  ok(foldCards >= 25, `196 기존 기록 카드 유지 (fold ${foldCards}개, 기능 제거 없음)`);
}

// ── 197 삭제 2단계 확인 ──
{
  const delCount = (build.match(/<DeleteButton /g) || []).length;
  ok(delCount === 17, `197 시공 탭 기록 삭제 17곳 전부 2단계 확인 (현재 ${delCount})`);
  ok(!/>삭제<\/button>/.test(build), '197 한 번에 지워지는 삭제 버튼 잔여 0');
  ok(/정말 삭제\?/.test(ui) && /3500/.test(ui) && /다시 누르세요/.test(ui),
    '197 첫 누름은 확인 상태·3.5초 뒤 원복·안내 문구');
}

// ── 198 핵심 바로가기 ──
{
  ok(/자주 쓰는 것 바로 가기/.test(build) && /build-money/.test(build)
    && /build-records-during/.test(build) && /build-finish/.test(build),
  '198 맨 위 바로가기 3개(돈·기록·마무리) 배선');
  ok(/const jumpTo = jumpToId/.test(build), // 라운드246 공통 jumpToId로 교체 (조상 접힌 묶음까지 열기)
    '198 접힌 묶음은 열어 주고 이동 (막다른 길 없음)');
  ok(/id="build-money"/.test(build) && /id="build-finish"/.test(build),
    '198 돈·마무리 카드 앵커 존재');
}

// ── 199 Fold 열기/닫기 표시 ──
{
  ok(/'group card scroll-mt-24 overflow-hidden'/.test(ui),
    '199 Fold에 group 클래스 — group-open 표시가 실제로 동작');
  ok(/group-open:hidden">열기/.test(ui) && /group-open:inline">닫기/.test(ui),
    '199 열리면 열기→닫기로 바뀜 (부모님 혼동 제거)');
}

// ── 200 케이스 0건 ──
{
  const extra = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra33.json', import.meta.url), 'utf8'));
  ok(extra.cases.length === 0 && extra.meta.new === 0 && extra.meta.round === 200,
    '200 케이스 신규 0건 정직 기록 (extra33)');
  ok(POOL_META.total === 682 || POOL_META.pool === 682 || JSON.stringify(POOL_META).includes('682'),
    '200 풀 682 유지');
}

// ── 200 교차검수 + 실사용 판정 (시뮬레이션) ──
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
    c.complaintLog = addComplaintEntry([], { date: kstToday(), kind: '손님 민원', text: '내부 민원' });
    c.equipmentLog = addEquipmentEntry([], { item: '내부 장비', rentDate: kstToday(), dueDate: kstToday() });
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `200 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(doc.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && !txt.includes('내부 민원') && !txt.includes('내부 장비')
      && copyGateForText(txt).ok,
    `200 ${name} 줄합·보여주기·문서 누출 0 (기록 포함)`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice
      && restored.complaintLog.length === 1 && restored.equipmentLog.length === 1,
    `200 ${name} 저장·복구 금액 동일·기록 보존`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `200 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round196-200 total ${n} checks passed`);
