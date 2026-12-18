// 현장 인수인계 메모 (라운드169) — 아버지가 형님에게, 형님이 아버지에게
// 현장을 넘길 때 상태·돈·다음 할 일이 머릿속에만 있었다. 한 장으로 복사해
// 가족끼리만 주고받는다. 원가·마진은 넣지 않는다 (받을 돈·입금만).
// 손님에게 보내는 문서가 아니다 — 첫 줄에 가족 전용을 못 박는다.
import { normalizeContactLog } from './contactLog.js';
import { openDefectCount } from './defectLog.js';
import { wasteLogSummary } from './wasteLog.js';
import { safetyProgress } from './safetyCheck.js';
import { materialReturnSummary, crewLogSummary, equipmentSummary } from './siteRecords.js';
import { visitSummary, stockSummary } from './opsRecords.js';
import { diarySummary, optionSummary, delaySummary } from './diaryRecords.js';
import { finishProgress, keySummary, docSummary } from './closingRecords.js';
import { complaintSummary, partnerSummary, accessSummary, deliverySummary } from './fieldRecords.js';
import { kstToday } from './date.js';
import { korDateLabel } from './date.js';
import { STAGE_LABEL } from './constants.js';

const man = (v) => `${Math.round(Number(v) || 0).toLocaleString('ko-KR')}만원`;

export function handoverText(c, calc) {
  const lines = ['[현장 인수인계] 가족 전용 — 손님에게 보내지 마세요', ''];
  lines.push(`현장: ${c?.title || '현장'}${c?.location ? ` (${c.location})` : ''}`);
  if (c?.clientName || c?.clientPhone) {
    lines.push(`손님: ${[c.clientName, c.clientPhone].filter(Boolean).join(' · ')}`);
  }
  lines.push(`단계: ${STAGE_LABEL[c?.stage] || c?.stage || '가견적'}`);
  const dates = [];
  if (c?.contractDate) dates.push(`계약 ${korDateLabel(c.contractDate)}`);
  if (c?.startDate) dates.push(`시작 ${korDateLabel(c.startDate)}`);
  if (c?.completedDate) dates.push(`완료 ${korDateLabel(c.completedDate)}`);
  if (dates.length) lines.push(`일정: ${dates.join(' · ')}`);
  const final = Number(calc?.finalPrice) || 0;
  const paid = Number(calc?.paid) || 0;
  const remain = Math.max(0, final - paid);
  if (final > 0) {
    lines.push(`돈: 최종 ${man(final)} · 받은 돈 ${man(paid)} · ${remain > 0 ? `받을 돈 ${man(remain)}` : '받을 돈 없음'}`);
  }
  const todo = [];
  if (remain > 0 && c?.stage !== 'prelim') todo.push(`받을 돈 ${man(remain)} 확인`);
  const openDefects = openDefectCount(c?.defectLog);
  if (openDefects > 0) todo.push(`안 끝난 하자 ${openDefects}건 처리`);
  const safety = safetyProgress(c);
  if (c?.stage !== 'closed' && safety.open > 0) todo.push(`안전 점검 ${safety.open}개 남음`);
  const waste = wasteLogSummary(c?.wasteLog);
  if (waste.count > 0) lines.push(`폐기물 반출: ${waste.trips}대 기록됨${waste.costMan > 0 ? ` · 실비 ${man(waste.costMan)}` : ''}`);
  const returns = materialReturnSummary(c?.materialReturns);
  if (returns.open > 0) todo.push(`자재 반품·교환 ${returns.open}건 처리`);
  const crew = crewLogSummary(c?.crewLog);
  if (crew.unpaidMan > 0) todo.push(`인부 일당 미지급 ${man(crew.unpaidMan)}`);
  const equip = equipmentSummary(c?.equipmentLog, kstToday());
  if (equip.out > 0) todo.push(`장비 반납 ${equip.out}건${equip.overdue > 0 ? ` (기한 지남 ${equip.overdue}건)` : ''}`);
  const visit = visitSummary(c?.visitLog, kstToday());
  if (visit.next) lines.push(`다음 방문: ${korDateLabel(visit.next.date)}${visit.next.time ? ` ${visit.next.time}` : ''} ${visit.next.kind}${visit.next.memo ? ` — ${visit.next.memo}` : ''}${visit.overdue > 0 ? ` (지난 약속 ${visit.overdue}건 완료 표시 없음)` : ''}`);
  const stock = stockSummary(c?.stockLog);
  if (stock.held > 0) lines.push(`남은 자재: ${stock.held}건 보관 중 (창고 ${stock.warehouse}건)`);
  const diary = diarySummary(c?.diaryLog);
  if (diary.last) lines.push(`현장 일지: ${diary.days}일 기록됨 · 마지막 ${diary.last.date ? korDateLabel(diary.last.date) : '날짜 없음'} ${diary.last.work}`);
  const options = optionSummary(c?.optionLog);
  if (options.open > 0) todo.push(`손님 선택 미정 ${options.open}건 확인`);
  const delays = delaySummary(c?.delayLog, kstToday());
  if (delays.count > 0) lines.push(`공사 중단·연기: ${delays.count}건 · 총 ${delays.totalDays}일${delays.open > 0 ? ` (아직 재개 안 됨 ${delays.open}건)` : ''}`);
  const finish = finishProgress(c?.finishChecks);
  if (c?.completedDate && finish.open > 0) todo.push(`마무리 체크 ${finish.open}개 남음`);
  const keys = keySummary(c?.keyLog);
  if (keys.open > 0) todo.push(`열쇠 반납 ${keys.open}건`);
  const docs = docSummary(c?.docLog, kstToday());
  if (docs.expired > 0) todo.push(`보험·안전 서류 만료 ${docs.expired}건 갱신`);
  else if (docs.soon > 0) todo.push(`보험·안전 서류 30일 이내 만료 ${docs.soon}건`);
  const complaints = complaintSummary(c?.complaintLog);
  if (complaints.open > 0) todo.push(`민원·요청 처리 ${complaints.open}건`);
  const access = accessSummary(c?.accessLog, kstToday());
  if (access.overdue > 0) todo.push(`주차·엘베 예약 지난 것 ${access.overdue}건 확인`);
  else if (access.next) lines.push(`다음 예약: ${korDateLabel(access.next.date)}${access.next.time ? ` ${access.next.time}` : ''} ${access.next.kind}`);
  const delivery = deliverySummary(c?.deliveryLog, kstToday());
  if (delivery.overdue > 0) todo.push(`자재 납품 늦은 것 ${delivery.overdue}건 확인`);
  else if (delivery.open > 0) todo.push(`자재 납품 확인 ${delivery.open}건`);
  const partners = partnerSummary(c?.partnerLog);
  if (partners.count > 0) lines.push(`협력업체: ${partners.count}곳 기록됨${partners.lowRated > 0 ? ` · 평가 낮은 곳 ${partners.lowRated}곳 주의` : ''}`);
  if (c?.completedDate && !c?.thanksSentDate) todo.push('완료 감사 문자 보내기');
  if (todo.length) lines.push(`다음 할 일: ${todo.join(' · ')}`);
  const contacts = normalizeContactLog(c?.contactLog).slice(-3);
  if (contacts.length) {
    lines.push('최근 연락:');
    contacts.forEach((x) => lines.push(`· ${x.date ? korDateLabel(x.date) : '날짜 없음'} ${x.kind}${x.memo ? ` — ${x.memo}` : ''}`));
  }
  const note = String(c?.notes || '').trim();
  if (note) lines.push(`메모: ${note.slice(0, 300)}`);
  return lines.join('\n');
}
