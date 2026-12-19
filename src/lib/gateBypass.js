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
// 라운드763: null과 undefined를 구분하고(빈 칸 지우기와 null 대입이 같은
// 서명이던 구멍), 깊이 상한을 12→32로 올려 15단 중첩 안쪽 변경도 묶으며,
// getter가 던지는 오염 객체가 서명 계산을 죽이지 않게 칸별로 접는다.
const stable = (v, seen = new Set(), depth = 0) => {
  if (v === undefined) return ['u'];
  if (v === null) return ['z'];
  // 라운드783: -0과 0, BigInt와 문자열, Date/Map/Set이 같은 서명이던 충돌 해소.
  if (typeof v === 'number') return ['n', Object.is(v, -0) ? '-0' : Number.isFinite(v) ? v : String(v)];
  if (typeof v === 'string') return ['s', v];
  if (typeof v === 'boolean') return ['b', v];
  if (typeof v === 'bigint') return ['bigint', String(v)];
  if (typeof v === 'symbol' || typeof v === 'function') return ['fn', String(v)];
  if (typeof v === 'object') {
    if (seen.has(v)) return ['cycle'];
    // 라운드773: 깊이 상한 32 아래(40단 중첩) 안쪽 변경이 서명에 안 묶였다.
    // 라운드803: 300단 중첩 안쪽 변경도 옛 우회와 같은 서명이었다 — 상한을
    // 스택이 버티는 1024로 올린다.
    if (depth > 1024) return ['deep'];
    seen.add(v);
    let out;
    try {
      if (v instanceof Date) out = ['date', Number.isFinite(v.getTime()) ? v.toISOString() : 'invalid'];
      else if (v instanceof Map) out = ['map', [...v.entries()].map(([k, x]) => {
        try { return [stable(k, seen, depth + 1), stable(x, seen, depth + 1)]; } catch { return ['err']; }
      })];
      else if (v instanceof Set) out = ['set', [...v.values()].map((x) => {
        try { return stable(x, seen, depth + 1); } catch { return ['err']; }
      })];
      else if (v instanceof RegExp) out = ['re', String(v)];
      else out = Array.isArray(v)
        ? ['a', v.map((x) => { try { return stable(x, seen, depth + 1); } catch { return ['err']; } })]
        // 라운드803: 열거 불가 속성으로 숨긴 값(survey.wasteExcluded 등)은
        // 문서는 읽는데 서명만 못 봐 옛 우회가 붙었다 — 심볼 키까지 묶는다.
        : ['o', [
          ...Object.getOwnPropertyNames(v).sort().map((k) => {
            try { return [k, stable(v[k], seen, depth + 1)]; } catch { return [k, ['err']]; }
          }),
          ...Object.getOwnPropertySymbols(v).map((k) => {
            try { return [String(k), stable(v[k], seen, depth + 1)]; } catch { return [String(k), ['err']]; }
          }),
        ]];
    } catch {
      out = ['err'];
    }
    seen.delete(v);
    return out;
  }
  return ['s', String(v)];
};

// 라운드773: 사진은 개수만 묶여 있어 같은 장수로 사진을 바꿔도 옛 우회가
// 붙었다. dataUrl 원문을 서명에 넣으면 서명이 사진만큼 커지므로
// 길이+해시로 내용만 묶는다.
const digestText = (s) => {
  const t = String(s || '');
  let h1 = 0x811c9dc5; let h2 = 5381;
  for (let i = 0; i < t.length; i += 1) {
    h1 = Math.imul(h1 ^ t.charCodeAt(i), 0x01000193);
    h2 = Math.imul(h2, 33) ^ t.charCodeAt(i);
  }
  return `${t.length}:${(h1 >>> 0).toString(36)}:${(h2 >>> 0).toString(36)}`;
};
const photoDigest = (photos) => (Array.isArray(photos) ? photos : []).map((p) => {
  if (typeof p === 'string') return ['s', digestText(p)];
  if (!p || typeof p !== 'object') return stable(p);
  const rest = {};
  Object.keys(p).sort().forEach((k) => {
    try {
      const v = p[k];
      rest[k] = typeof v === 'string' && v.length > 200 ? `digest:${digestText(v)}` : v;
    } catch { rest[k] = 'err'; }
  });
  return stable(rest);
});


// 케이스 전체 다이제스트용 사본 — 우회 자체(서명 순환)·자동 저장 시각·
// 사진 원문만 뺀다. 열거 불가·심볼 칸도 stable이 함께 묶는다.
const caseForDigest = (c) => {
  if (!c || typeof c !== 'object') return c ?? null;
  const out = {};
  [...Object.getOwnPropertyNames(c), ...Object.getOwnPropertySymbols(c)].forEach((k) => {
    if (['gateBypass', 'updatedAt', 'photos', 'evidencePhotos'].includes(k)) return;
    try { out[k] = c[k]; } catch { out[k] = 'err'; }
  });
  return out;
};

// 라운드763: 사유·기록 시각도 서명에 묶는다 — 저장본에서 사유를 바꾸거나
// 시각을 새로 고쳐 90일 만료를 늘리는 조작으로 옛 우회를 살릴 수 없다.
export function gateBypassSignature(c, calc, kind = 'quote', extra = {}) {
  const sup = getSupplier();
  const items = Array.isArray(calc?.items) ? calc.items : [];
  return JSON.stringify([
    'bypass-v5',
    stable(extra?.reason ?? ''),
    stable(extra?.at ?? ''),
    normalizeKind(kind),
    [true, 1, 'true', 'yes', '1'].includes(typeof c?.finalQuote === 'string' ? c.finalQuote.trim().toLowerCase() : c?.finalQuote) ? 'final' : 'prelim',
    stable(c?.finalQuote ?? null), stable(c?.needsCheck ?? null),
    Number(calc?.clientPrice) || 0,
    Number(calc?.effectiveFloorPrice ?? calc?.floorPrice) || 0,
    calc?.belowFloor === true ? 'below' : 'above',
    // 라운드773: belowFloor undefined와 false가 같은 서명이었다 — 정확히 묶는다.
    stable(calc?.belowFloor ?? null), stable(calc?.effectiveFloorPrice ?? null),
    stable(calc?.floorPrice ?? null),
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
    // 라운드773: 규모 플래그가 케이스/계산 어느 쪽에 있어도 서명에 묶는다.
    stable(c?.sizeUnknown ?? null), stable(c?.sizeUnconfirmed ?? null),
    stable(calc?.sizeUnknown ?? null), stable(calc?.sizeUnconfirmed ?? null),
    stable(calc?.sizeEstimated ?? null),
    [true, 1, 'true', 'yes', '1'].includes(typeof c?.includeVat === 'string' ? c.includeVat.trim().toLowerCase() : c?.includeVat) ? 'vat' : 'novat',
    stable(c?.includeVat ?? null), stable(c?.vatRate ?? null),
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
    // 라운드763: OCR 원문(숨고 판정)·폐기물 차량·입금 기록·단가 스냅샷·
    // 보관 여부·증거 사진·공정 게이트·실측·AI 분석이 바뀌어도 옛 사유가
    // 그대로 붙던 미바인딩 칸을 마저 묶는다. updatedAt 같은 저장 시각은
    // 자동 저장만으로 우회가 죽지 않게 일부러 묶지 않는다.
    stable(c?.ocrRaw ?? ''), stable(c?.wasteVehicle ?? ''),
    stable(c?.paidAmount ?? null), stable(c?.paymentsLog || []),
    stable(c?.unitPriceSnapshot || {}), c?.archived === true ? 'archived' : 'active',
    stable(c?.evidence || {}), stable(c?.gates || {}),
    stable(c?.actuals || {}), stable(c?.aiAnalysis ?? null),
    stable(c?.expertAudit ?? null), stable(c?.surveyPlan ?? null),
    // 라운드783: 손님 이메일·메모·특약·견적 버전·문서 메모가 바뀌어도
    // 옛 우회가 붙던 미바인딩 칸을 마저 묶는다.
    stable(c?.clientEmail ?? ''), stable(c?.memo ?? ''),
    stable(c?.customClauses ?? null), stable(c?.quoteVersions ?? null),
    stable(c?.docNote ?? ''),
    stable(c?.preview ?? null), stable(c?.titleAuto ?? null),
    // 라운드793: boolean으로만 묶인 칸은 타입 변형('true' 문자열)이
    // 옛 우회와 같은 서명이면서 문서만 바꿨다 (세금계산서 문구·공고
    // 모드·올수리·보관·강점 줄·규모 추정). 원문 그대로 묶는다.
    stable(c?.taxInvoice ?? null), stable(c?.fullInterior ?? null),
    stable(c?.archived ?? null), stable(c?.smsStrength ?? null),
    stable(c?.sizeEstimated ?? null),
    stable(calc?.isBid ?? null), stable(calc?.calledPrice ?? null),
    stable(calc?.identifyComplete ?? null),
    // 라운드763: 계산 요약문·자재 사양·차량 대수·공고 여부·줄 경고·시세
    // 밴드·입금/잔금·공사일수·양중·인원 계획·원가 합계가 바뀌면 문서
    // 내용이 달라지는데 서명은 그대로였다.
    stable(calc?.clientSummary ?? ''), stable(calc?.targetSummary ?? ''),
    stable(calc?.materialSet ?? null), stable(calc?.wasteTrucks ?? null),
    calc?.isBid === true ? 'bid' : 'not-bid',
    stable(calc?.lineEditSevereWarnings || []), stable(calc?.lineEditWarnings || []),
    stable(calc?.marketBand ?? null), stable(calc?.sanity ?? null),
    stable(calc?.paid ?? null), stable(calc?.remaining ?? null),
    stable(calc?.workDays ?? null), stable(calc?.calendarDays ?? null),
    stable(calc?.lifting ?? null), stable(calc?.crewPlan ?? null),
    stable(calc?.bidPriceMan ?? null), stable(calc?.totalDirectCost ?? null),
    stable(calc?.safeFloor ?? null), stable(calc?.appClientPrice ?? null),
    stable(calc?.baseClientPrice ?? null), stable(calc?.adjustmentTotal ?? null),
    stable(calc?.agreedExtraDelta ?? null),
    stable(Number(calc?.finalPrice) || 0), stable(Number(calc?.vatAmount) || 0),
    // 라운드783: vatAmount 누락과 0, payments null과 {}가 같은 서명이던 구멍과
    // 공정 줄·설계·폐기물·할인·부가세율·소계 미바인딩을 막는다.
    stable(calc?.finalPrice ?? null), stable(calc?.vatAmount ?? null),
    stable(calc?.payments ?? null), stable(calc?.plan ?? null),
    stable(calc?.planInvalid ?? null), stable(calc?.scopeLines ?? null),
    stable(calc?.design ?? null), stable(calc?.waste ?? null),
    stable(calc?.discount ?? null), stable(calc?.vatRate ?? null),
    stable(calc?.subtotal ?? null),
    // 라운드773: 굳히기 일수·기본포함 묶음·계산 변동기록·철거 종류가 바뀌어도
    // 문서 기간·범위·특약이 달라지는데 서명은 그대로였다. 사진 내용도 묶는다.
    stable(calc?.cureDays ?? null), stable(c?.cureDays ?? null),
    stable(calc?.baseIncluded ?? null), stable(c?.baseIncluded ?? null),
    stable(calc?.changeLogs || []), stable(calc?.demolitionKind ?? ''),
    stable(c?.demolitionKind ?? ''), stable(calc?.bundleProcesses ?? null),
    stable(c?.bundleProcesses ?? null), stable(photoDigest(c?.photos)),
    stable(photoDigest(c?.evidencePhotos)),
    stable({ name: sup.name, owner: sup.owner, bizNo: sup.bizNo, phone: sup.phone, account: sup.account, address: sup.address }),
    // 라운드813: 칸을 하나씩 묶는 방식은 새 계산 칸(rangeMin·displayClientPrice·
    // netProfit·demolitionScopeKind 등)이 생길 때마다 미바인딩 구멍이 됐다.
    // 계산 전체를 다이제스트로 묶는다 — 계산은 같은 입력이면 같은 값이라
    // (시각·난수 없음) 자동 저장만으로 우회가 죽지 않는다. 케이스 공종도
    // 계산 공종 뒤에 숨지 않게 원문으로 함께 묶는다.
    stable(c?.trade ?? ''),
    digestText(JSON.stringify(stable(calc ?? null))),
    // 라운드823: 케이스도 칸 열거 방식이라 새 칸(bidBudget·tileRemain·
    // protectSpots 등 금액·문서에 닿는 칸)이 생길 때마다 미바인딩 구멍이
    // 됐다. 우회 자체·자동 저장 시각(updatedAt)·사진 원문(위에서 내용
    // 다이제스트로 이미 묶음)만 빼고 케이스 전체를 다이제스트로 묶는다.
    digestText(JSON.stringify(stable(caseForDigest(c)))),
    stable(items.map((i) => [i?.id ?? '', i?.key ?? '', i?.amount ?? null, i?.engineAmount ?? null,
      i?.excluded === true, i?.conditional === true, i?.category ?? '', i?.axis ?? '', i?.name ?? '',
      i?.detail ?? '', i?.clientName ?? '', i?.isExtraLine === true, i?.agreed === true,
      i?.clientDelta ?? null,
      // 라운드763: 줄 수량·단위·단가·사유·편집 여부가 바뀌어도 서명이 같았다.
      i?.qty ?? null, i?.unit ?? '', i?.unitPrice ?? null, i?.reason ?? '',
      i?.edited === true, i?.isAdjust === true,
      // 라운드773: 기본포함 묶음 공정 목록이 바뀌어도 서명이 같았다.
      stable(i?.bundleProcesses ?? null), stable(i?.separateProcesses ?? null),
      // 라운드783: 줄 규격·메모·손님 설명·공정이 바뀌어도 서명이 같았다.
      stable(i?.spec ?? null), stable(i?.note ?? null),
      stable(i?.clientDesc ?? null), stable(i?.process ?? null),
      stable(i?.desc ?? null), stable(i?.excluded ?? null),
      stable(i?.conditional ?? null), stable(i?.agreed ?? null),
      stable(i?.isExtraLine ?? null),
      // 라운드793: 줄 편집·조정 표시도 타입 변형까지 원문으로 묶는다.
      stable(i?.edited ?? null), stable(i?.isAdjust ?? null)])),
  ]);
}

export function makeGateBypass(c, calc, reason, at = new Date().toISOString(), kind = 'quote') {
  return { reason, at, kind: normalizeKind(kind), signature: gateBypassSignature(c, calc, kind, { reason, at }) };
}

// 서명 없는 옛 우회는 무효다 — 다시 눌러 지금 금액 기준으로 남겨야 한다.
// 라운드743: 기록 시각이 깨졌거나 미래인 우회도 무효다(조작·복원 오염).
export function gateBypassValid(c, calc, kind = 'quote') {
  try {
    return gateBypassValidInner(c, calc, kind);
  } catch {
    // 라운드783: 서명 검사가 던지면 우회를 인정하지 않는다.
    return false;
  }
}

function gateBypassValidInner(c, calc, kind = 'quote') {
  const b = c?.gateBypass;
  if (!b || typeof b.reason !== 'string' || !b.reason.trim() || typeof b.signature !== 'string' || !b.signature) return false;
  const at = Date.parse(b.at || '');
  // 라운드753: 90일 넘은 우회는 그때 상태에 대한 기록이라 다시 남겨야 한다
  // (견적 유효기간 14일보다 넉넉히 잡는다).
  if (!Number.isFinite(at) || at > Date.now() + 24 * 3600e3 || at < Date.now() - 90 * 24 * 3600e3) return false;
  return b.signature === gateBypassSignature(c, calc, kind, { reason: b.reason, at: b.at });
}
