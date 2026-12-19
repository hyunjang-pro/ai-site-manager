// 우회 사유 서명 바인딩 (라운드66, crossreview-r66 P0-3)
// 예전에는 사유 문자열 존재만으로 게이트가 영구 해제됐다. 이제 우회는
// 누른 시점의 금액·하한·규모·범위·남은 확인 목록에 묶인다. 금액을 더
// 깎거나 범위가 바뀌면 서명이 어긋나 다시 사유를 남겨야 한다.
// 라운드722: 최종 견적 여부와 문서 종류도 서명에 묶는다 — 가견적에서 남긴
// 사유를 최종 견적·계약서·지원금 서류에 재사용할 수 없다. 부가세·지급
// 계획·제외 범위/항목이 바뀌어도 다시 남겨야 한다.
// 라운드743: 서명을 구분자 결합에서 구조화(JSON)로 바꿨다 —
// subScopes ['a+b']와 ['a','b'], 규모 '2'+'4평'과 '24'+'평' 같은 충돌로
// 다른 현장 상태에 옛 사유가 붙던 경로를 막는다. 손님·장소·제목·포함
// 범위·추가작업·변동·줄편집·설문·석면·날짜·지원금·공고·업체 정보와
// 계산 줄 전체도 묶어, 금액이 같아도 내용이 바뀌면 다시 남겨야 한다.
// 금액은 반올림하지 않는다 — 300.1만에서 남긴 사유를 300.4만에 쓰지 못한다.
import { getSupplier } from './supplier.js';

const normalizeKind = (kind) => {
  const k = String(kind || 'quote').trim().toLowerCase();
  return k === 'estimate' ? 'quote' : k;
};

// 타입까지 구분하는 안정 직렬화 — '30'과 30, ['a+b']와 ['a','b']가 다르다.
// 라운드753: 순환 참조·깊은 중첩(백업 오염)이 서명 계산을 죽여 게이트가
// 통째로 무너지지 않게 순환·깊이를 표시값으로 접는다.
const stable = (v, seen = new Set(), depth = 0) => {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return ['n', Number.isFinite(v) ? v : String(v)];
  if (typeof v === 'string') return ['s', v];
  if (typeof v === 'boolean') return ['b', v];
  if (typeof v === 'object') {
    if (seen.has(v)) return ['cycle'];
    if (depth > 12) return ['deep'];
    seen.add(v);
    const out = Array.isArray(v)
      ? ['a', v.map((x) => stable(x, seen, depth + 1))]
      : ['o', Object.keys(v).sort().map((k) => [k, stable(v[k], seen, depth + 1)])];
    seen.delete(v);
    return out;
  }
  return ['s', String(v)];
};

export function gateBypassSignature(c, calc, kind = 'quote') {
  const sup = getSupplier();
  const items = Array.isArray(calc?.items) ? calc.items : [];
  return JSON.stringify([
    'bypass-v3',
    normalizeKind(kind),
    c?.finalQuote === true ? 'final' : 'prelim',
    Number(calc?.clientPrice) || 0,
    Number(calc?.effectiveFloorPrice ?? calc?.floorPrice) || 0,
    calc?.belowFloor === true ? 'below' : 'above',
    stable(c?.sizeValue ?? ''),
    stable(c?.sizeUnit ?? ''),
    calc?.trade || c?.trade || '',
    stable(c?.subScopes || []),
    stable(c?.includedScopes || []),
    stable(c?.excludedScopes || []),
    stable(c?.excludedItems || []),
    stable(c?.demolition || {}),
    stable(c?.survey || {}),
    stable(c?.asbestos || {}),
    stable(calc?.identifyMissing || []),
    calc?.identifyComplete === true ? 'id-done' : 'id-open',
    calc?.sizeUnknown === true ? 'size-unknown' : 'size-known',
    c?.includeVat === true ? 'vat' : 'novat',
    c?.taxInvoice === true ? 'tax-invoice' : 'no-tax-invoice',
    stable(c?.paymentPlan || {}),
    stable(calc?.planSum ?? null),
    calc?.planInvalid === true ? 'plan-invalid' : 'plan-ok',
    stable(c?.scopeCheck || {}),
    c?.sizeEstimated === true ? 'size-est' : 'size-known',
    stable(c?.bufferRate ?? null),
    stable(c?.marginRate ?? null),
    c?.stage || '',
    stable(c?.title ?? ''),
    stable(c?.clientName ?? ''),
    stable(c?.clientPhone ?? ''),
    stable(c?.location ?? ''),
    stable(c?.tradeName ?? ''),
    stable(c?.businessName ?? ''),
    stable(c?.notes ?? ''),
    stable(c?.rawInput ?? ''),
    c?.needsCheck === true ? 'needs-check' : 'checked',
    stable(c?.startDate ?? ''),
    stable(c?.dispatch || {}),
    stable(c?.workDays ?? null),
    stable(c?.contractDate ?? ''),
    stable(c?.quoteIssuedAt ?? ''),
    stable(c?.customClientPrice ?? ''),
    stable(c?.calledPrice ?? ''),
    stable(c?.extraLines || []),
    stable(c?.changeLogs || []),
    stable(c?.lineEdits || {}),
    stable(c?.waste || {}),
    stable(c?.scheduleEdit || {}),
    stable(c?.cuts || {}),
    stable(c?.surveyAmounts || {}),
    stable(c?.design || {}),
    stable(c?.subsidyCheck || {}),
    stable(c?.subsidyApplicant || {}),
    stable(c?.bid || null),
    // 라운드753: 지역·장소 답·보충·자재등급·층수·올수리·직접계획·인력일수·
    // 공종별 식별 답·추가/제외 공사·거리·인원·수수료율·협상·정합확인·사진
    // 유무·칸막이 등 금액이 같아도 문서 내용이 바뀌는 칸을 마저 묶는다.
    stable(c?.id ?? ''), stable(c?.region ?? ''), stable(c?.place ?? ''),
    stable(c?.placeAnswer ?? ''), stable(c?.placeInferred ?? ''),
    stable(c?.supplement ?? ''), stable(c?.materialSet ?? ''),
    stable(c?.lifting || {}), c?.fullInterior === true ? 'full' : 'part',
    stable(c?.customPlan || {}), stable(c?.laborDays ?? null),
    stable(c?.tileWork || {}), stable(c?.bathroom || {}),
    stable(c?.kitchen || {}), stable(c?.wallpaper || {}),
    stable(c?.plaster || {}), stable(c?.extraWorks || []),
    stable(c?.excludedWorks || []), stable(c?.customChecklist || []),
    stable(c?.distanceKm ?? null), stable(c?.crew || []),
    stable(c?.agencyFeeRate ?? null), stable(c?.negotiation || {}),
    stable(c?.coherenceAck ?? ''), stable(Array.isArray(c?.photos) ? c.photos.length : 0),
    stable(c?.partition || {}), stable(c?.orderChecks || {}),
    stable(c?.collection ?? ''), stable(c?.completedDate ?? ''),
    stable(c?.createdAt ?? ''), stable(c?.calibrationVersion ?? null),
    stable(c?.scaleHint ?? ''), stable(c?.spaceType ?? ''),
    stable(c?.placeText ?? ''), stable(c?.source ?? ''),
    c?.smsStrength === false ? 'no-strength' : 'strength',
    stable(Number(calc?.finalPrice) || 0), stable(Number(calc?.vatAmount) || 0),
    stable(calc?.payments || {}), stable(calc?.plan || {}),
    stable({ name: sup.name, owner: sup.owner, bizNo: sup.bizNo, phone: sup.phone, account: sup.account, address: sup.address }),
    stable(items.map((i) => [i?.id ?? '', i?.key ?? '', i?.amount ?? null, i?.engineAmount ?? null,
      i?.excluded === true, i?.conditional === true, i?.category ?? '', i?.axis ?? '', i?.name ?? '',
      i?.detail ?? '', i?.clientName ?? '', i?.isExtraLine === true, i?.agreed === true,
      i?.clientDelta ?? null])),
  ]);
}

export function makeGateBypass(c, calc, reason, at = new Date().toISOString(), kind = 'quote') {
  return { reason, at, kind: normalizeKind(kind), signature: gateBypassSignature(c, calc, kind) };
}

// 서명 없는 옛 우회는 무효다 — 다시 눌러 지금 금액 기준으로 남겨야 한다.
// 라운드743: 기록 시각이 깨졌거나 미래인 우회도 무효다(조작·복원 오염).
export function gateBypassValid(c, calc, kind = 'quote') {
  const b = c?.gateBypass;
  if (!b || typeof b.reason !== 'string' || !b.reason.trim() || typeof b.signature !== 'string' || !b.signature) return false;
  const at = Date.parse(b.at || '');
  // 라운드753: 90일 넘은 우회는 그때 상태에 대한 기록이라 다시 남겨야 한다
  // (견적 유효기간 14일보다 넉넉히 잡는다).
  if (!Number.isFinite(at) || at > Date.now() + 24 * 3600e3 || at < Date.now() - 90 * 24 * 3600e3) return false;
  return b.signature === gateBypassSignature(c, calc, kind);
}
