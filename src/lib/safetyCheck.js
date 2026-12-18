// 착공 전 안전 점검 체크 (라운드167) — 예전에는 준비물 문구(안전화·장갑)뿐이라
// 전기·가스 차단을 실제로 확인했는지 남지 않았다. 철거 중 전선·가스관을
// 건드리면 사고로 바로 이어진다. 공종에 맞는 항목만 보여 주고 체크 날짜를 남긴다.
// 내부 기록이다: 손님 문서·보여주기에는 넣지 않는다. 병합은 체크됨 우선, 복제 비움.
import { hasScope } from './constants.js';

const validISODate = (v) => {
  const s = String(v || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

// 이 현장에 해당되는 안전 항목만 — 해당 없는 항목을 체크하게 만들면
// 부모님이 전부 눌러 버려 기록이 거짓이 된다.
export function safetyItemsFor(c) {
  const trade = c?.trade || 'unclassified';
  const items = [
    { id: 'ppe', label: '보호구 착용 (안전화·장갑·방진마스크)', hint: '인부 전원 확인' },
    { id: 'powerOff', label: '전기 차단 확인 (작업 구역 차단기 내림)', hint: '전선 자르기 전 필수' },
  ];
  if (trade === 'demolition' || trade === 'waste' || hasScope(c, 'demolition') || hasScope(c, 'kitchen')) {
    items.push({ id: 'gasOff', label: '가스 차단 확인 (밸브 잠금·배관 위치)', hint: '주방·철거 현장' });
  }
  if (trade === 'demolition' || hasScope(c, 'demolition')) {
    items.push({ id: 'asbestosSuspect', label: '석면 의심 자재 확인 (텍스·밤라이트·슬레이트)', hint: '의심되면 멈추고 조사부터' });
    items.push({ id: 'structureWall', label: '구조벽·기둥 건드리지 않음 확인', hint: '내력벽 철거는 불법·붕괴 위험' });
  }
  if (hasScope(c, 'bathroom') || hasScope(c, 'kitchen') || trade === 'bathroom' || trade === 'kitchen') {
    items.push({ id: 'waterOff', label: '급수 차단 확인 (메인 밸브 잠금)', hint: '배관 자르기 전 필수' });
  }
  items.push({ id: 'fallGuard', label: '사다리·고소 작업 받침 확인', hint: '2인 1조, 흔들림 없을 때만' });
  items.push({ id: 'fireExt', label: '소화기 위치 확인', hint: '화기·그라인더 쓸 때 옆에 두기' });
  return items;
}

export function normalizeSafetyChecks(v) {
  const out = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const [id, x] of Object.entries(v)) {
    if (!/^[a-zA-Z]{2,24}$/.test(id)) continue;
    if (x === true) { out[id] = { done: true, date: '' }; continue; }
    if (x && typeof x === 'object' && x.done === true) {
      out[id] = { done: true, date: validISODate(x.date) ? x.date : '' };
    }
  }
  return out;
}

export function toggleSafetyCheck(checks, id, today = '') {
  const cur = normalizeSafetyChecks(checks);
  if (cur[id]?.done) { delete cur[id]; return cur; }
  cur[id] = { done: true, date: validISODate(today) ? today : '' };
  return cur;
}

export function safetyProgress(c) {
  const items = safetyItemsFor(c);
  const checks = normalizeSafetyChecks(c?.safetyChecks);
  const done = items.filter((i) => checks[i.id]?.done).length;
  return { items, checks, done, total: items.length, open: items.length - done };
}

// 병합: 한쪽에서 체크한 항목은 체크됨으로 남긴다 (안전 확인 기록이 사라지면 안 된다).
export function mergeSafetyChecks(a, b) {
  const out = normalizeSafetyChecks(a);
  for (const [id, x] of Object.entries(normalizeSafetyChecks(b))) {
    if (!out[id]) out[id] = x;
    else if (!out[id].date && x.date) out[id] = x;
  }
  return out;
}
