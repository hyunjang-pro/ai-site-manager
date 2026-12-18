// 라운드196 — 시공 탭 기록 카드 묶음의 미처리 집계.
// 기록 카드 19종을 그룹 접기 2개로 묶어 핵심 버튼(돈·마무리)이
// 묻히지 않게 하되, 접힌 안에 급한 미처리가 숨어 버리면 안 된다.
// 그룹 머리말에 미처리 건수와 내용을 배지로 그대로 드러낸다.
import { materialReturnSummary, crewLogSummary, equipmentSummary } from './siteRecords.js';
import { optionSummary, delaySummary } from './diaryRecords.js';
import { keySummary, docSummary } from './closingRecords.js';
import { complaintSummary, accessSummary, deliverySummary } from './fieldRecords.js';

const line = (label, n) => (n > 0 ? `${label} ${n}건` : null);

// 공사 중 기록 (폐기물·반품·출역·장비·재고·차량·일지·선택·자재모델·중단)
export function duringRecordAlerts(c, today = '') {
  const items = [
    line('장비 반납 기한 지남', equipmentSummary(c?.equipmentLog, today).overdue),
    line('인부 일당 미지급', crewLogSummary(c?.crewLog).unpaidCount),
    line('자재 반품·교환 미처리', materialReturnSummary(c?.materialReturns).open),
    line('손님 선택 미정', optionSummary(c?.optionLog).open),
    line('공사 중단 중', delaySummary(c?.delayLog, today).open),
  ].filter(Boolean);
  return { count: items.length, items, label: items.join(' · ') };
}

// 마무리·운영 기록 (청소체크·열쇠·보험서류·종료보고서·민원·협력업체·주차엘베·납품·감사문자)
export function closingRecordAlerts(c, today = '') {
  const items = [
    line('민원·요청 미처리', complaintSummary(c?.complaintLog).open),
    line('자재 납품 늦음', deliverySummary(c?.deliveryLog, today).overdue),
    line('주차·엘베 예약 지남', accessSummary(c?.accessLog, today).overdue),
    line('보험·안전 서류 만료', docSummary(c?.docLog, today).expired),
    line('열쇠 미반납', keySummary(c?.keyLog).open),
  ].filter(Boolean);
  return { count: items.length, items, label: items.join(' · ') };
}
