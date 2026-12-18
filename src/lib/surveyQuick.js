// 답사 추가작업 큰 버튼 (라운드66) — 타이핑 없이 발견만 기록한다.
// 금액은 지어내지 않는다: 합의 전(agreed:false)이라 원가·손님 가격에서 빠지고,
// 4단계에서 금액을 넣어 합의로 바꿔야 반영된다.
import { kstDateOf } from './date.js';

export const SURVEY_QUICK_EXTRAS = [
  { id: 'outlet', name: '콘센트 추가' },
  { id: 'molding', name: '몰딩·걸레받이 추가' },
  { id: 'faucet', name: '수전 교체 추가' },
  { id: 'door', name: '문·문틀 수리 추가' },
  { id: 'leak', name: '누수 확인·보수 추가' },
  { id: 'tilefix', name: '타일 보수 추가' },
];

export function quickExtraLine(preset, now = Date.now()) {
  return {
    id: `quick-${preset.id}-${now}`,
    name: preset.name,
    clientName: preset.name.replace(/ 추가$/, ''),
    axis: 'labor',
    amount: 0,
    clientDelta: 0,
    agreed: false,
    reason: '답사에서 발견 — 금액은 4단계에서 정해 합의',
    at: kstDateOf(now),
    source: 'survey-quick',
  };
}

export function addQuickExtra(extraLines, preset, now = Date.now()) {
  const lines = Array.isArray(extraLines) ? extraLines : [];
  // 같은 항목을 장갑으로 두 번 눌러도 중복 줄을 만들지 않는다 (합의 전 줄 기준)
  if (lines.some((x) => x && x.agreed !== true && x.name === preset.name)) {
    return { lines, added: false };
  }
  return { lines: [...lines, quickExtraLine(preset, now)], added: true };
}
