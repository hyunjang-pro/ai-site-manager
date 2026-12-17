// 올수리 기본 포함 공정 묶음 (라운드81)
// 이 금액은 평당 기준선에서 이미 계산한 공종을 뺀 잔여를 한 묶음으로 본 값이라
// 공정별 금액으로 나눌 근거가 없다. 임의 비율로 쪼개면 손님이 "도장만 빼면
// 얼마"처럼 없는 공정별 가격을 믿게 되므로, 나눈 척하지 않고 묶음임을 밝힌다.
// 따로 켠 공종(도장·목공·전기·설비)은 이미 별도 줄로 계산됐으니 묶음 목록에서 뺀다.
export const BASE_INCLUDED_PROCESSES = [
  { scope: 'carpentry', label: '문·몰딩' },
  { scope: 'paint', label: '도장' },
  { scope: 'electric', label: '전기·조명' },
  { scope: 'plumbing', label: '설비' },
];

export function baseIncludedInfo(subScopes = [], amount = 0) {
  const scopes = Array.isArray(subScopes) ? subScopes : [];
  const bundled = BASE_INCLUDED_PROCESSES.filter((p) => !scopes.includes(p.scope));
  const separate = BASE_INCLUDED_PROCESSES.filter((p) => scopes.includes(p.scope));
  return {
    amount: Math.round(Number(amount) || 0),
    processes: bundled.map((p) => p.label),
    separateProcesses: separate.map((p) => p.label),
    bundled: true,
  };
}

export function baseIncludedLabel(info) {
  const list = (info?.processes || []).join('·');
  return list ? `올수리 기본 포함 공정 한 묶음 (${list})` : '올수리 기본 포함 공정 한 묶음';
}

export function baseIncludedClientDesc(info) {
  const list = (info?.processes || []).join('·');
  const head = list ? `${list} — 한 묶음으로 본 금액` : '기본 포함 공정 — 한 묶음으로 본 금액';
  return `${head} — 공정마다 금액을 나눠 정한 것이 아닙니다. 안 하는 공정이 있으면 범위를 확인해 다시 계산합니다`;
}

// calc에 정보가 없는 옛 모양(테스트 픽스처 등)에서도 줄 이름으로 복원한다.
export function baseIncludedFromCalc(calc, c) {
  if (calc?.baseIncluded?.processes?.length) return calc.baseIncluded;
  const item = (Array.isArray(calc?.items) ? calc.items : [])
    .find((i) => i && !i.excluded && /기본 포함 공정/.test(String(i.name || '')) && Number(i.amount) !== 0);
  if (!item) return null;
  if (Array.isArray(item.bundleProcesses) && item.bundleProcesses.length) {
    return { amount: Math.round(Number(item.amount) || 0), processes: item.bundleProcesses, separateProcesses: item.separateProcesses || [], bundled: true };
  }
  return baseIncludedInfo(c?.subScopes || [], item.amount);
}
