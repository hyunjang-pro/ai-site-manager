// 공사일수 — 견적 엔진이 계산한 일수(calc.workDays)를 먼저 쓴다.
// 화면마다 다른 일수를 보여 주면(가견적 '하루 96만' vs 최종 '하루 32만') 사장님이 손해 본다.
import { processPlan } from './process.js';
export function estimateWorkDays(c, calc, designDays = 0) {
  const fromCalc = Number(calc?.workDays);
  // 라운드263: calc 일수 경로만 365일 상한이 없어 오타·오염값이 종료일을 수십 년 뒤로 밀었다
  if (Number.isFinite(fromCalc) && fromCalc > 0) return Math.min(365, Math.max(1, Math.round((fromCalc + Math.min(365, Math.max(0, Number(designDays) || 0))) * 10) / 10));
  const sizeRaw = parseFloat(c?.sizeValue);
  const size = Number.isFinite(sizeRaw) ? Math.min(100000, Math.max(0, sizeRaw)) : 0;
  const unit = c?.sizeUnit || '평';
  const pyung = unit === '평' ? size : unit === '㎡' ? size / 3.3 : unit === '칸' ? size * 1.8 : size || 15;
  const trade = calc?.trade || c?.trade;
  let days = 3;
  switch (trade) {
    case 'demolition':
      days = Math.max(1, Math.ceil((pyung || 15) / 6));
      break;
    case 'wallpaper':
      // 풀공정은 연인원이 많아 25평도 3일 — calc.workDays와 같은 기준
      days = c?.wallpaper?.baseTier === 'full'
        ? Math.max(3, Math.ceil(((pyung || 24) / 6.25 + 1) / 2))
        : (pyung || 24) >= 30 ? 3 : 2;
      break;
    case 'bathroom':
      days = 4 + (c?.bathroom?.method === 'overlay' ? 0 : 1);
      break;
    case 'kitchen':
      days = 3;
      break;
    case 'tilewaterproof':
      days = 3;
      break;
    case 'plaster':
      days = 3;
      break;
    case 'window':
      days = 2;
      break;
    case 'electric':
    case 'plumbing':
    case 'film':
      // 콘센트·수전·필름은 한 번 방문해 하루에 끝나는 일이 대부분이다
      days = 1;
      break;
    case 'carpentry':
      days = Math.max(1, Math.ceil((size || 1) / 8));
      break;
    case 'waste':
      days = 1;
      break;
    case 'labor':
      days = Math.max(1, parseInt(c?.laborDays, 10) || 1);
      break;
    case 'repair':
      days = Math.max(1, Math.ceil(size || 1));
      break;
    default:
      days = 7;
  }
  const total = days + (Number.isFinite(Number(designDays)) ? Number(designDays) : 0);
  return Number.isFinite(total) ? Math.min(365, Math.max(1, total)) : 1;
}

// 달력 일정 단일 기준 (라운드126) — 작업일(사람 나가는 날)과 달력일(굳히기·담수
// 대기 포함)을 모든 화면·문서가 같은 값으로 쓴다. 예전에는 공정 카드만 달력
// 7일, 견적서·공사안내·일차 브리핑은 작업 5일이라 손님 약속 종료일이 달랐고
// 담수 48시간이 일정표에서 하루 대기로 줄어 타일이 앞당겨졌다.
export function calendarSchedule(c, calc, designDays = 0) {
  const userDays = Number(c?.workDays);
  const workDays = Number.isFinite(userDays) && userDays > 0
    ? Math.min(365, Math.round(userDays * 10) / 10)
    : estimateWorkDays(c, calc, designDays);
  const cureRaw = Number(calc?.cureDays);
  const cureDays = Number.isFinite(cureRaw) && cureRaw >= 0
    ? Math.min(90, Math.round(cureRaw)) // 라운드263 양생 대기 상한
    : processPlan(c, calc).cureDays;
  const calendarDays = Math.ceil(workDays) + cureDays;
  return { workDays, cureDays, calendarDays };
}

// 손님 문서용 기간 표기 — 대기가 있으면 달력일과 작업일을 나눠 적는다.
export function periodDaysLabel({ workDays, cureDays, calendarDays }) {
  if (cureDays > 0) return `달력 ${calendarDays}일 · 작업 ${workDays}일 · 굳히기·담수 대기 ${cureDays}일`;
  return workDays % 1 ? `작업 ${workDays}일` : `${calendarDays}일`;
}
