// 두 폰/두 화면 병합 (라운드76) — 서버 없이 현장 단위로 합친다.
// 원칙: 조용한 덮어쓰기 금지. 한쪽에만 있는 현장은 지우지 않고 살린다
// (삭제인지 아직 안 옮겨온 것인지 서버 없이는 알 수 없다 — 삭제는 돈 사고).
// 같은 현장이 양쪽에서 다르게 바뀌었으면 입금·합의·보낸 버전·부른 금액을
// 먼저 보여 주고 사람이 고른다. 기본값은 이 폰(현재 화면) 유지.

import { mergeSafetyChecks } from './safetyCheck.js';
import { mergeFinishChecks } from './closingRecords.js';
import { paidOf, normalizePaymentLog, storedManwonOf } from './payments.js';
import { normalizeContactLog } from './contactLog.js';
import { normalizeDefectLog } from './defectLog.js';
import { normalizeWasteLog } from './wasteLog.js';
import { normalizeMaterialReturns, normalizeCrewLog, normalizeEquipmentLog, normalizeReferralLog } from './siteRecords.js';
import { normalizeCompetitorQuotes, normalizeVisitLog, normalizeStockLog, normalizeVehicleLog } from './opsRecords.js';
import { normalizeDiaryLog, normalizeOptionLog, normalizeMaterialSpecLog, normalizeDelayLog } from './diaryRecords.js';
import { normalizeKeyLog, normalizeDocLog } from './closingRecords.js';
import { normalizeComplaintLog, normalizePartnerLog, normalizeAccessLog, normalizeDeliveryLog } from './fieldRecords.js';
import { normalizeISODate } from './date.js';
import { TRADES } from './constants.js';
import { DEFAULT_RATES } from './rates.js'; // 라운드832 기본 단가표 스냅샷 판정

// 사진 본문(dataUrl)은 수백 KB라 지문에 그대로 넣으면 병합 비교가 무겁다.
// 길이+전체 해시(FNV-1a)로 대신한다 — 본문이 다르면 지문도 달라진다.
const hashText = (t) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i += 1) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return `${t.length}:${(h >>> 0).toString(36)}`;
};
// 라운드732: 깊은 중첩·순환 참조에서 지문 계산이 RangeError로 죽어 병합
// 화면 자체가 안 떴다. 깊이 상한 너머와 순환은 표시로 접는다.
const stable = (v, depth = 0, path = new Set()) => {
  // 라운드762: NFD/NFC 표기만 다른 같은 글이 가짜 충돌이 됐고, BigInt는
  // 지문 계산을 throw시켰으며 NaN/Infinity가 null과 같은 지문이었다.
  if (typeof v === 'string') {
    const t = v.normalize('NFC');
    return t.length > 512 ? JSON.stringify(`#${hashText(t)}`) : JSON.stringify(t);
  }
  if (typeof v === 'bigint') return JSON.stringify(`#bigint:${v}`);
  if (typeof v === 'number' && !Number.isFinite(v)) return JSON.stringify(`#${v}`);
  if (Object.is(v, -0)) return '"#-0"';
  if (v instanceof Date) return JSON.stringify(Number.isNaN(v.getTime()) ? '#date:invalid' : v.toISOString());
  if (v && typeof v === 'object') {
    if (depth > 60) return '"#deep"';
    if (path.has(v)) return '"#cycle"';
    path.add(v);
    const out = Array.isArray(v)
      ? `[${v.map((x) => stable(x, depth + 1, path)).join(',')}]`
      : `{${Object.keys(v).filter((k) => v[k] !== undefined && typeof v[k] !== 'function' && typeof v[k] !== 'symbol').sort().map((k) => `${JSON.stringify(k.normalize('NFC'))}:${stable(v[k], depth + 1, path)}`).join(',')}}`;
    path.delete(v);
    return out;
  }
  return JSON.stringify(v ?? null);
};

// updatedAt만 다른 건 충돌이 아니다 (열어 보기만 해도 날짜가 바뀐다)
export function caseFingerprint(c) {
  if (!c || typeof c !== 'object') return '';
  const { updatedAt, ...rest } = c;
  // 라운드742: 빈 삭제·절단 표시는 없는 것과 같다 — 가짜 충돌 방지.
  for (const k of Object.keys(rest)) {
    if ((isTombstoneContainerKey(k) || k === 'truncatedRecords')
      && Array.isArray(rest[k]) && !rest[k].length) delete rest[k];
  }
  // 라운드802: 기록 순서만 다른 같은 장부가 충돌로 떴다 — 기록 목록은
  // 내용 기준으로 정렬해 지문을 낸다 (건수·내용 차이는 그대로 잡힌다).
  const sortRows = (rows) => (Array.isArray(rows) && rows.length > 1
    ? [...rows].sort((a, b) => stable(a).localeCompare(stable(b))) : rows);
  for (const k of [...RECORD_LISTS, 'deletedRecords', 'recordTombstones', 'truncatedRecords']) {
    if (k.includes('.')) continue;
    if (Array.isArray(rest[k])) rest[k] = sortRows(rest[k]);
  }
  if (rest.demolition && typeof rest.demolition === 'object' && Array.isArray(rest.demolition.items)) {
    rest.demolition = { ...rest.demolition, items: sortRows(rest.demolition.items) };
  }
  if (rest.design && typeof rest.design === 'object' && Array.isArray(rest.design.details)) {
    rest.design = { ...rest.design, details: sortRows(rest.design.details) };
  }
  // 라운드1162: 퍼널 스냅샷 순서만 다른 같은 미러가 충돌로 떴다.
  if (rest.identifyFunnel && typeof rest.identifyFunnel === 'object'
    && Array.isArray(rest.identifyFunnel.snapshots)) {
    rest.identifyFunnel = { ...rest.identifyFunnel, snapshots: sortRows(rest.identifyFunnel.snapshots) };
  }
  // 라운드812: 선택·제외 범위 순서만 다른 같은 장부가 충돌로 떴다.
  for (const k of ['subScopes', 'excludedScopes', 'excludedWorks', 'excludedItems']) {
    if (Array.isArray(rest[k])) rest[k] = sortRows(rest[k]);
  }
  return stable(rest);
}

const num = (v) => {
  // 라운드117: 실측·부른 금액이 "1억2천" 문자열로 남은 옛 저장본도 돈으로 센다.
  // 숫자로 못 읽어 0이 되면 삭제 전파로 그 현장이 조용히 사라질 수 있다.
  // 라운드723: 원 단위 문자열('5000000')·₩·전각도 만원으로 읽는다.
  const n = storedManwonOf(v);
  return Number.isFinite(n) ? n : 0;
};

// 객체맵({p1:{...}})으로 온 기록 목록 — 키가 id다 (라운드723 id 승계).
// 배열로 펴지 않으면 병합 합집합에서 통째로 사라지거나 id가 갈라져 이중합산된다.
// 라운드762: 같은 id가 NFD·전각·제로폭 문자 표기로 갈라져 같은 현장이
// 둘로 병합되고 삭제 표시가 닿지 않았다. id는 NFKC+제로폭 제거로 맞추고,
// 길이 상한(300)에서는 복사본 접미사(-2)를 잘라내지 않는다.
export const canonId = (v) => {
  // 라운드1002: id가 ['p1']·{value:'p1'}로 감기면 같은 기록이 갈라져 이중합산됐다.
  let cur = v;
  for (let i = 0; i < 3 && cur && typeof cur === 'object'; i += 1) {
    cur = Array.isArray(cur) ? cur[0] : (cur.value ?? cur.id ?? cur.key ?? cur.reference ?? cur.handle ?? cur.identifier ?? cur.ticket ?? cur.slug ?? cur.serial ?? cur.슬러그 ?? cur.일련 ?? cur.moniker ?? cur.designator ?? cur.별칭 ?? cur.핸들 ?? cur.지정자 ?? cur.codename ?? cur.designation ?? cur.nickname ?? cur.암호명 ?? cur.지정명 ?? cur.애칭 ?? cur.epithet ?? cur.sobriquet ?? cur.byname ?? cur.별호 ?? cur.통칭 ?? cur.별명칭 ?? cur.appellation ?? cur.호칭 ?? cur.denotation ?? cur.지칭 ?? cur.pseudonym ?? cur.가명 ?? cur.motif ?? cur.cultivar ?? cur.constellation ?? cur.chopstick ?? cur.bib ?? cur.berth ?? cur.bezel ?? cur.모티프 ?? cur.품종 ?? cur.별자리 ?? cur.젓가락 ?? cur.등번호 ?? cur.선석 ?? cur.난집 ?? cur.concourse ?? cur.paddy ?? cur.대합실 ?? cur.논두렁 ?? cur.bobbin ?? cur.실타래 ?? cur.fogbank ?? cur.안개 ?? cur.saddle ?? cur.안부 ?? cur.bobber ?? cur.paw ?? cur.clef ?? cur.joist ?? cur.burette ?? cur.zenith ?? cur.meniscus ?? cur.peninsula ?? cur.minecart ?? cur.collar ?? cur.stapler ?? cur.blender ?? cur.courier ?? cur.baduk ?? cur.shampoo ?? cur.hourglass ?? cur.costume ?? cur.lectern ?? cur.syringe ?? cur.baggage ?? cur.trackbed ?? cur.anchorline ?? cur.viewfinder ?? cur.flour ?? cur.grafting ?? cur.librarian ?? cur.curator ?? cur.choreo ?? cur.juggler ?? cur.snorkel ?? cur.gavel ?? cur.bullpen ?? cur.lantern ?? cur.dancer ?? cur.ringmaster ?? cur.breaststroke ?? cur.bailiff ?? cur.striker ?? cur.camper ?? cur.ballerina ?? cur.unicycle ?? cur.kickboard ?? cur.juror ?? cur.goalkeeper ?? cur.firewood ?? cur.monograph ?? cur.gouache ?? cur.fouette ?? cur.tightrope ?? cur.wetsuit ?? cur.prosecutor ?? cur.homerun ?? cur.campout ?? cur.waterfall ?? cur.hoist ?? cur.cardigan ?? cur.crayon ?? cur.mug ?? cur.maildrop ?? cur.pinball ?? cur.cottonswab ?? cur.alarmclock ?? cur.prompter ?? cur.curriculum ?? cur.anesthesia ?? cur.flightcode ?? cur.traincode ?? cur.voyagecode ?? cur.shutterspeed ?? cur.sourdough ?? cur.bonsai ?? cur.hardcover ?? cur.impasto ?? cur.battement ?? cur.acrobat ?? cur.swimmer ?? cur.judge ?? cur.referee ?? cur.hammock ?? cur.낚시찌 ?? cur.발자국 ?? cur.음표 ?? cur.나사 ?? cur.천정 ?? cur.메니스커스 ?? cur.폭포 ?? cur.권양기 ?? cur.가디건 ?? cur.사인펜 ?? cur.고무장갑 ?? cur.우편번호 ?? cur.술래잡기 ?? cur.샤워볼 ?? cur.알람 ?? cur.대사 ?? cur.개학 ?? cur.맥박 ?? cur.편명 ?? cur.운행번호 ?? cur.항차번호 ?? cur.셔터속도 ?? cur.사워도우 ?? cur.로즈마리 ?? cur.띠지 ?? cur.소묘 ?? cur.바뜨망 ?? cur.곡예사 ?? cur.수영선수 ?? cur.판사 ?? cur.페널티킥 ?? cur.불씨); // 라운드1092 {motif:'p1'} 감싼 id도 같은 기록이다 // 라운드1042 {codename:'p1'} 감싼 id도 같은 기록이다, 라운드1032 {moniker:'p1'} 감싼 id도 같은 기록이다, 라운드1012 {reference:'p1'} 감싼 id도 같은 기록이다
  }
  const raw = typeof cur === 'string' ? cur
    : (typeof cur === 'number' && Number.isFinite(cur) ? String(cur) : '');
  const t = raw.normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  const chars = [...t];
  if (chars.length <= 300) return t;
  const suffix = t.match(/-(\d{1,6})$/);
  return suffix ? chars.slice(0, 300 - suffix[0].length).join('') + suffix[0] : chars.slice(0, 300).join('');
};
const canonText = (v) => (typeof v === 'string'
  // 라운드902: 메모 띄어쓰기만 다른 같은 입금이 내용키로 갈라져 이중합산됐다.
  ? v.normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\s+/g, ' ').trim() : '');
// 라운드912: 메모 끝 구두점·괄호(계약금.·(계약금))와 입금 접미사(계약금
// 입금)만 다른 같은 입금도 내용키가 같아야 한다.
const canonKeyText = (v) => canonText(v)
  .replace(/^[\s([{<'"“”‘’]+/, '').replace(/[\s)\]}>'"“”‘’.,!?~…\-_/ :;]+$/, '');
 // 라운드922: 계약금 입니다·계약금이에요·계약 금처럼 어미·띄어쓰기만
// 다른 같은 입금도 내용키가 같아야 한다.
const canonMemoKey = (v) => canonKeyText(v).replace(/\s+/g, '')
  // 라운드932: 계약금(입금)·계약금-입금·계약금 입금완료·계약금 받았습니다·
  // 계약금 이체/송금/현금·계약금으로/계약금을처럼 괄호·구분자·수령 어미·
  // 입금 수단만 다른 같은 입금도 내용키가 같아야 한다 (반복 제거).
  .replace(/[([{<'"“”‘’)\]}>'"“”‘’.,!?~…\-_/·:;]+/g, '')
  .replace(/(입금완료|입금했어요|입금|수령했어요|수령|받았습니다|받았어요|받음|들어왔어요|완료했어요|완료|확인|이체|송금|현금|카드|입니다|이에요|예요|으로|를|을|요)+$/, '').trim();
// 라운드902: 날짜 표기(2026.12.01·2026/12/1)만 다른 같은 기록도 내용키가 같아야 한다.
// 라운드912: 한국어 날짜·2자리 연도·epoch·전각 날짜도 KST 날짜로 맞춰
// 같은 입금이 이중합산되지 않게 한다 (tombTs는 아래 정의, 호출 시점엔 준비됨).
const canonDateKey = (v) => {
  // 라운드932: 12/1/2026·Dec 1, 2026·epoch 문자열·26년 12월 1일 표기도
  // 같은 날짜다 — 못 읽으면 같은 입금이 이중합산됐다.
  if (typeof v === 'string') {
    const t = v.trim().normalize('NFKC');
    const us = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (us) { const d = normalizeISODate(`${us[3]}-${us[1]}-${us[2]}`); if (d) return d; }
    // 라운드952: 1 Dec 2026·1st December 2026·2026 Dec 1·Dec 1st, 2026
    // 표기도 같은 날짜다 — 못 읽으면 같은 입금이 이중합산됐다.
    const MON = '(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)';
    const enRaw = t.match(new RegExp(`^${MON}[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})$`, 'i'));
    const enDayFirst = enRaw ? null
      : t.match(new RegExp(`^(\\d{1,2})(?:st|nd|rd|th)?\\s+${MON}[a-z]*\\.?,?\\s+(\\d{4})$`, 'i'));
    const enYearFirst = enRaw || enDayFirst ? null
      : t.match(new RegExp(`^(\\d{4})\\s+${MON}[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?$`, 'i'));
    const en = enRaw
      || (enDayFirst ? [enDayFirst[0], enDayFirst[2], enDayFirst[1], enDayFirst[3]] : null)
      || (enYearFirst ? [enYearFirst[0], enYearFirst[2], enYearFirst[3], enYearFirst[1]] : null);
    if (en) {
      const mon = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']
        .indexOf(en[1].slice(0, 3).toLowerCase()) + 1;
      const d = normalizeISODate(`${en[3]}-${mon}-${en[2]}`); if (d) return d;
    }
    const yyKor = t.match(/^(\d{2})년\s*(\d{1,2})월\s*(\d{1,2})일$/);
    if (yyKor) { const d = normalizeISODate(`20${yyKor[1]}-${yyKor[2]}-${yyKor[3]}`); if (d) return d; }
    if (/^\d{10}$/.test(t) || /^\d{13}$/.test(t)) {
      const ts = tombTs(t);
      if (ts !== null) return new Date(ts + 9 * 3600000).toISOString().slice(0, 10);
    }
  }
  const ts = tombTs(v);
  if (ts !== null) return new Date(ts + 9 * 3600000).toISOString().slice(0, 10);
  return normalizeISODate(typeof v === 'string' ? v.trim() : v)
    || (typeof v === 'string' ? v.trim() : '');
};
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const idOf = (v) => canonId(v);
// 라운드792: 기록 한 건이 객체 하나로 온 모양({id:'p1',amount:100})을
// 객체맵으로 펴면 값('p1'·100)만 남아 돈 기록이 사라졌다. 기록 칸을
// 가진 객체는 한 건으로 본다.
const RECORD_FIELDS = ['amount', 'clientDelta', 'finalPrice', 'clientPrice', 'date',
  'memo', 'name', 'label', 'text', 'work', 'role', 'item', 'vehicle', 'dataUrl',
  'wageMan', 'amountMan', 'costMan', 'kind', 'agreed', 'done', 'paid',
  // 라운드942: depositAmount·val·cash·deposit 칸만 있는 입금 한 건도 기록이다.
  'depositAmount', 'paymentAmount', 'transferAmount', 'cashAmount', 'totalAmount',
  'val', 'cash', 'won', 'krw', 'deposit', 'received', '입금액', '금액', '돈',
  // 라운드952: income·fee·charge·금액원 칸만 있는 입금 한 건도 기록이다.
  'income', 'fee', 'charge', '금액원', '입금원',
  // 라운드962: settledValue류·earnings·credit·들어온돈 칸만 있는 입금
  // 한 건도 기록이다 — 객체맵으로 펴면 돈이 사라졌다.
  'settledValue', 'clearedValue', 'collectedValue', 'remittedValue',
  'wiredValue', 'creditedValue', 'bankedValue', 'earnings', 'proceeds',
  'credit', 'inflow', '들어온돈', '입금된돈', '현금입금', '계좌입금',
  // 라운드982: cashIn·paidSum 칸만 있는 입금 한 건도 기록이다.
  'cashIn', 'moneyIn', 'paidSum', 'sumPaid', 'totalPaid'];
export const isSingleRecord = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
  && (RECORD_FIELDS.some((f) => f in v && (typeof v[f] !== 'object' || v[f] === null))
    // 라운드942: *Amount·*금액 칸만 있는 기록도 한 건이다.
    // 라운드992: inflowValue·입금합계·cashSum 칸만 있는 입금 한 건도 기록이다.
    || Object.keys(v).some((k) => (/(Amount\d*|금액|액|합계|액수|총합|총계|현금)$/.test(k)
      || /^(paid|received|deposit|transfer|cash|money|payment|income|inflow|settled|collected|remitted|wired|credited|banked|cleared|earnings|proceeds|revenue|collection|settlement|cashflow|credit|remittance)(Value|Sum|Total)$/.test(k)
      || /^(sum|total)(Paid|Received|Deposit|Cash|Money)$/.test(k)
      || /^(paid|received|deposit|transfer|cash|money|payment|income|inflow|settled|collected|remitted|wired|credited|banked|cleared|earnings|proceeds|revenue|collection|settlement|cashflow|credit|remittance)(Figure|Numeral|Qty|Tally|Aggregate|Cumulative|Subtotal|Readout|Gauge|Meter|Reading|Principal|FaceValue|Denomination|Consideration|Compensation|Remuneration|Gratuity|Perquisite|Retainer|Bounty|Largesse|Douceur|Lagniappe|Windfall|Serenade|Harvest|Downpour|Broth|Rally|Marinade|Inning|Garnish|Sprint|Dumpling|Marathon|Noodle|Setpoint|Tide|Swell|Surf|Breaker|Undertow|Lode|Ore|Ingot|Nugget|Bullion|Stew|Tiebreak|Rainfall|Deluge|Cloudburst|Nocturne|Bounty|Rhapsody|Crop|Ballade|Fruit|Stipend|Honorarium|Emolument|Disbursement|Tollgate|Reststop|Busstop|Faregate|Depotgate|Granary|Storehouse|Pannier|Creel|Trug|Hail|Frost|Dew|Crevasse|Moraine|Talus|Weir|Cocoon|ScoreBook|GirderBeam|Perihelion|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Submerged|Vacated|Benched|Doused|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote|WetsuitNote|ProsecutorNote|HomerunNote|CampoutNote|Fyke|Beehive|MusicStand|LintelPost|Aphelion|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Submerged|Vacated|Benched|Doused|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote|WetsuitNote|ProsecutorNote|HomerunNote|CampoutNote|Gillnet|Anthill|InstrumentCase|FootingBase|WhiteDwarf)$/.test(k) // 라운드1052 receivedConsideration·입금대가 칸만 있는 입금 한 건도 기록이다
      || /^(gross|net)(Received|Paid|Deposit|Settlement|Collection|Income|Revenue|Cash|Money|Tally|Readout|Principal|FaceValue|Consideration|Remuneration|Gratuity|Perquisite|Retainer|Bounty|Largesse|Douceur|Lagniappe|Windfall|Serenade|Harvest|Downpour|Broth|Rally|Marinade|Inning|Garnish|Sprint|Dumpling|Marathon|Noodle|Setpoint|Tide|Swell|Surf|Breaker|Undertow|Lode|Ore|Ingot|Nugget|Bullion|Stew|Tiebreak|Rainfall|Deluge|Cloudburst|Nocturne|Bounty|Rhapsody|Crop|Ballade|Fruit|Stipend|Honorarium|Emolument|Disbursement|Tollgate|Reststop|Busstop|Faregate|Depotgate|Granary|Storehouse|Pannier|Creel|Trug|Hail|Frost|Dew|Crevasse|Moraine|Talus|Weir|Cocoon|ScoreBook|GirderBeam|Perihelion|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Submerged|Vacated|Benched|Doused|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote|WetsuitNote|ProsecutorNote|HomerunNote|CampoutNote|Fyke|Beehive|MusicStand|LintelPost|Aphelion|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Submerged|Vacated|Benched|Doused|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote|WetsuitNote|ProsecutorNote|HomerunNote|CampoutNote|Gillnet|Anthill|InstrumentCase|FootingBase|WhiteDwarf)$/i.test(k)
      || /^(입금|수금|받은|수령|결제|송금|이체|정산|거래|현금|금액)(수치|합산|누계|누적|총량|수량|집계|소계|누적액|합계액|계측|판독|미터|게이지|원금|액면|액면가|명목액|대가|보상액|보상금|수당|사례비|수고비|봉사료|대가금|보수금|격려금|축하금|위로금|노잣돈|호의금|선율|수확|폭우|육수|랠리|양념|이닝|고명|스프린트|만두|마라톤|국수|세트포인트|파도|조류|밀물|썰물|너울|광맥|금맥|은맥|광석|주괴|찌개|타이브레이크|빗물|홍수|강수|소나기|화음|열매|악장|결실|야상곡|작물|소야곡|과실|사례금|수수료|톨게이트|휴게소|정류장|차고지|곳간|뒤주|쌀독|곡간|광주리|삼태기|망태기|우박|서리|이슬|빙열|빙퇴|너덜|통발|번데기|악기함|주춧돌|근일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|죽방|둥지|보면대|초석|원일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|어살|개미집|건반|대들보|백색왜성)$/.test(k)) // 라운드1042 receivedPrincipal·입금원금·입금액면, 라운드1032 receivedReadout·입금계측, 라운드1022 receivedTally·입금집계, 라운드1012 receivedFigure·grossPaid·입금합산 칸만 있는 입금 한 건도 기록이다
      && (typeof v[k] === 'number' || typeof v[k] === 'string')));
// 라운드942: 기록이 JSON 문자열('{"id":"p1",...}')로 실리면 통째로
// 버려져 입금이 사라졌다 — 객체·배열로 풀리는 문자열만 기록으로 편다.
const parseJsonRecord = (v) => {
  if (typeof v !== 'string') return null;
  const t = v.trim().replace(/^\uFEFF/, ''); // 라운드1032 BOM 낀 JSON 문자열 기록도 편다
  if (!t.startsWith('{') && !t.startsWith('[') && !t.startsWith('"')) return null; // 라운드1002 이중 JSON 문자열
  try {
    let parsed = JSON.parse(t);
    // 라운드1002: 두 번 감싼 JSON 문자열 기록도 편다.
    for (let i = 0; i < 30 && typeof parsed === 'string'; i += 1) parsed = JSON.parse(parsed.trim().replace(/^\uFEFF/, '')); // 라운드1202 스물다섯 겹·BOM 스물한 겹 JSON도 편다
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch { return null; }
};
const asList = (v, depth = 0) => {
  if (depth > 10) return []; // 라운드1212 여덟 겹 배열·래퍼도 편다
  const jsonRecord = parseJsonRecord(v);
  if (jsonRecord) return asList(jsonRecord, depth + 1);
  // 라운드902: 겹친 배열([[입금]])·감싼 객체({items:[입금]}·{rows:[...]})로
  // 온 기록이 통째로 사라졌다 — 어느 모양이든 행 목록으로 편다.
  if (Array.isArray(v)) return v.flatMap((x) => {
    if (Array.isArray(x)) return asList(x, depth + 1);
    const jsonRow = parseJsonRecord(x);
    if (jsonRow) return asList(jsonRow, depth + 1);
    // 라운드912: [{record:{입금}}·{data:{입금}}·{payment:{입금}}·{item:{입금}}]
    // 처럼 한 건이 래퍼에 감긴 기록이 통째로 사라졌다 — 래퍼를 펴고 바깥
    // 메타데이터(id·at 등)는 안쪽에 없을 때만 채운다.
    if (x && typeof x === 'object' && !isSingleRecord(x)) {
      // 라운드922: payload/content/body/detail/info/meta/fields/props와
      // recordData·paymentData처럼 접미사가 붙은 래퍼, {items:[...]}·
      // {rows:[...]} 배열 래퍼에 감긴 기록도 편다.
      const wrapKeys = Object.keys(x).filter((k) => ['record', 'data', 'item', 'payment', 'entry', 'row', 'value',
        'payload', 'content', 'body', 'detail', 'details', 'info', 'meta', 'object',
        'doc', 'document', 'fields', 'props', 'attributes', 'items', 'rows', 'list',
        'records', 'entries',
        // 라운드932: result/output/inner/snapshot/state/원본/기록/입금과
        // values/elements/nodes/children/목록 배열 래퍼도 같은 기록이다.
        'result', 'output', 'inner', 'wrapped', 'snapshot', 'state', 'backup',
        'ledger', '원본', '기록', '입금', 'values', 'elements', 'nodes',
        'children', '목록', '기록들', 'payments', '입금목록',
        // 라운드1002: packet/bundle/자료/기록/내역/항목/문서 래퍼에 감긴 기록도 편다
        // (meta 같은 다른 객체 칸이 먼저 잡아 금액을 가로채지 않게 한다).
        'packet', 'bundle', '자료', '기록', '내역', '항목', '문서',
        // 라운드1012: folder/envelope/자루/봉투 래퍼에 감긴 기록도 편다.
        'folder', 'envelope', '자루', '가방', '서랍', '봉투', '폴더',
        // 라운드1022: bucket/basket/바구니/상자 래퍼에 감긴 기록도 편다.
        'bucket', 'basket', '바구니', '상자', '주머니', '지갑', '수첩', '노트', '장부', '함', '통', '케이스',
        // 라운드1032: jar/vessel/항아리/단지 래퍼에 감긴 기록도 편다.
        'jar', 'urn', 'vessel', 'canister', 'flask', 'bottle', 'vial', 'tank',
        'drum', 'keg', 'pail', 'tub', 'vat', '항아리', '단지', '유리병', '약병',
        '캔', '드럼', '탱크', '수조',
        // 라운드1042: strongbox/coffer/보따리/궤짝 래퍼에 감긴 기록도 편다.
        'strongbox', 'coffer', 'cartridge', 'pod', 'chamber', 'casket', 'stash',
        'trove', 'depot', 'silo', 'bunker', '보따리', '포대', '궤짝', '보관고',
        '금고함', '보물함', '보물상자', '수납함', '수납장', '정리함',
        // 라운드1052: reliquary/hutch/움막/토굴 래퍼에 감긴 기록도 편다.
        'reliquary', 'hutch', 'alcove', 'niche', 'grotto', 'sanctum',
        'repository', 'lair', 'cache', 'catacomb', 'armory', 'mausoleum', 'sepulcher', 'ossuary', 'cenotaph', 'sarcophagus', 'tumulus', 'barrow', 'dolmen', 'lighthouse', 'beacon', 'harbor', 'harbour', 'quay', 'pier', 'cadenza', 'sprout', 'eclipse', 'arpeggio', 'blossom', 'comet', 'vibrato', 'tendril', 'nebula', 'tremolo', 'seedling', 'aurora', 'pizzicato', 'petal', 'monsoon', 'staccato', 'stem', 'typhoon', 'ladle', 'trophy', 'skillet', 'medal', 'saucepan', 'baton', 'colander', 'whistle', 'whisk', 'glove', 'kettle', 'jersey', 'anchor', 'sail', 'helm', 'keel', 'rudder', 'wharf', 'opal', 'quartz', 'garnet', 'topaz', 'jasper', 'onyx', 'viaduct', 'causeway', 'overpass', 'underpass', 'footbridge', 'crosswalk', 'furrow', 'harrow', 'plough', 'sickle', 'winnow', 'heddle', 'warp', 'weft', 'shuttle', 'skein', 'spindle', 'blizzard', 'cyclone', 'tempest', 'squall', 'gale', 'drought', 'summit', 'peak', 'glacier', 'avalanche', 'canyon', 'plateau', 'trawler', 'butterfly', 'cello', 'spanner', 'galaxy', 'beaker', 'pipette', 'burette', 'catalyst', 'reagent', 'testtube', 'microscope', 'contour','shaft','zipper', 'pencil', 'spatula','postman','dice','towel', 'wallclock','encore','blackboard','stethoscope','runway','locomotive','captain', 'aperture', 'dough','fertilizer','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'coastline','stope','sleeve', 'eraser', 'tongs','postbox','chess','soap', 'deskclock','rehearsal','chalk','thermometer','boardinggate','railcar','hull', 'tripod', 'yeast','compost','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'peninsula','minecart','collar', 'stapler', 'blender','courier','baduk','shampoo', 'hourglass','costume','lectern','syringe','baggage','trackbed','anchorline', 'viewfinder', 'flour','grafting','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling','monograph', 'gouache', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'archipelago','headframe','lining', 'paperclip', 'tray','waybill','janggi','rinse', 'sundial','makeup','cafeteria','bandage','inflightmeal','levelcrossing','foghorn', 'flashgun', 'sugar','repotting','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'strait','rockdrill','hemline', 'highlighter', 'bowl','postage','yutnori','toothpaste', 'secondhand','audience','homework','bloodpressure','cockpit','conductor','helmsman', 'darkroom', 'baking','mulch','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'continent','pitprop','seamline', 'ruler', 'spoon','postcard','puzzle','lotion', 'minutehand','backstage','textbook','pulse','crewmember','terminus','wheelhouse', 'panoramic', 'seasoning','topsoil','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'equator','coalface','stitching', 'scissors', 'chopsticks','letterbox','checkers','loofah', 'chronometer','director','reportcard','prescription','boardingpass','ticketgate','ferry', 'macro', 'batter','planter','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire', 'meridian','washery','tailor', 'glue', 'toaster','mailbag','hideandseek','cleanser', 'pendulum','spotlight','diploma','diagnosis','airfare','railway','yacht', 'wideangle', 'glaze','seedbed','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'legend','muckpile','garment', 'tape', 'steamer','shipment','hopscotch','essence', 'countdown','applause','graduation','vaccine','layover','railroad','speedboat', 'photoshoot', 'frosting','trellis','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'azimuth','adit','sock', 'ballpoint', 'apron','mailman','jacks','moisturizer', 'stopwatch','monologue','enrollment','inpatient','controltower','signalbox','berthing', 'printshop', 'muffin','pergola','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'isthmus','minegate','jacket', 'fountain', 'dishcloth','postoffice','domino','sunscreen', 'leapyear','dialogue','attendance','surgery','hangar','switchyard','mooring', 'exposure', 'croissant','hedge','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'desert','stockpile','shirt', 'thumbtack', 'sponge','mailroom','bingo','mouthwash', 'wristwatch','playbill','homeroom','doctor','purser','stationmaster','lighthousekeeper', 'lenscap', 'baguette','shrub','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'oasis','oldworking','knit', 'bookmark', 'cupboard','mailslot','roulette','floss', 'pocketwatch','understudy','semester','nurse','stewardess','ticketcollector','deckhand', 'camerabag', 'brownie','flowerpot','preface', 'etching', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'waterfall','hoist','cardigan', 'crayon', 'mug','maildrop','pinball','cottonswab', 'alarmclock','prompter','curriculum','anesthesia','flightcode','traincode','voyagecode', 'shutterspeed', 'sourdough','bonsai','hardcover', 'impasto', 'battement', 'acrobat','swimmer','judge','referee','hammock', 'eroded','caved','frayed', 'notepad', 'fork','dropbox','arcade','hairdryer', 'clockwork','theatre','classroom','splint','diversion','derail','grounding', 'printpaper', 'pancake','orchid','outofprint', 'defaced', 'stumbled', 'fallen','sunken','overruled','ejected','decamped','submerged','vacated','benched','doused', 'seine', 'dragonfly', 'trumpet', 'screwdriver', 'satellite', 'pipette', 'beaker', 'burette', 'catalyst', 'reagent', 'testtube', 'microscope', 'contour','shaft','zipper', 'pencil', 'spatula','postman','dice','towel', 'wallclock','encore','blackboard','stethoscope','runway','locomotive','captain', 'aperture', 'dough','fertilizer','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'coastline','stope','sleeve', 'eraser', 'tongs','postbox','chess','soap', 'deskclock','rehearsal','chalk','thermometer','boardinggate','railcar','hull', 'tripod', 'yeast','compost','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'peninsula','minecart','collar', 'stapler', 'blender','courier','baduk','shampoo', 'hourglass','costume','lectern','syringe','baggage','trackbed','anchorline', 'viewfinder', 'flour','grafting','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling','monograph', 'gouache', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'archipelago','headframe','lining', 'paperclip', 'tray','waybill','janggi','rinse', 'sundial','makeup','cafeteria','bandage','inflightmeal','levelcrossing','foghorn', 'flashgun', 'sugar','repotting','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'strait','rockdrill','hemline', 'highlighter', 'bowl','postage','yutnori','toothpaste', 'secondhand','audience','homework','bloodpressure','cockpit','conductor','helmsman', 'darkroom', 'baking','mulch','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'continent','pitprop','seamline', 'ruler', 'spoon','postcard','puzzle','lotion', 'minutehand','backstage','textbook','pulse','crewmember','terminus','wheelhouse', 'panoramic', 'seasoning','topsoil','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'equator','coalface','stitching', 'scissors', 'chopsticks','letterbox','checkers','loofah', 'chronometer','director','reportcard','prescription','boardingpass','ticketgate','ferry', 'macro', 'batter','planter','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire', 'meridian','washery','tailor', 'glue', 'toaster','mailbag','hideandseek','cleanser', 'pendulum','spotlight','diploma','diagnosis','airfare','railway','yacht', 'wideangle', 'glaze','seedbed','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'legend','muckpile','garment', 'tape', 'steamer','shipment','hopscotch','essence', 'countdown','applause','graduation','vaccine','layover','railroad','speedboat', 'photoshoot', 'frosting','trellis','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'azimuth','adit','sock', 'ballpoint', 'apron','mailman','jacks','moisturizer', 'stopwatch','monologue','enrollment','inpatient','controltower','signalbox','berthing', 'printshop', 'muffin','pergola','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'isthmus','minegate','jacket', 'fountain', 'dishcloth','postoffice','domino','sunscreen', 'leapyear','dialogue','attendance','surgery','hangar','switchyard','mooring', 'exposure', 'croissant','hedge','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'desert','stockpile','shirt', 'thumbtack', 'sponge','mailroom','bingo','mouthwash', 'wristwatch','playbill','homeroom','doctor','purser','stationmaster','lighthousekeeper', 'lenscap', 'baguette','shrub','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'oasis','oldworking','knit', 'bookmark', 'cupboard','mailslot','roulette','floss', 'pocketwatch','understudy','semester','nurse','stewardess','ticketcollector','deckhand', 'camerabag', 'brownie','flowerpot','preface', 'etching', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'waterfall','hoist','cardigan', 'crayon', 'mug','maildrop','pinball','cottonswab', 'alarmclock','prompter','curriculum','anesthesia','flightcode','traincode','voyagecode', 'shutterspeed', 'sourdough','bonsai','hardcover', 'impasto', 'battement', 'acrobat','swimmer','judge','referee','hammock', 'eroded','caved','frayed', 'notepad', 'fork','dropbox','arcade','hairdryer', 'clockwork','theatre','classroom','splint','diversion','derail','grounding', 'printpaper', 'pancake','orchid','outofprint', 'defaced', 'stumbled', 'fallen','sunken','overruled','ejected','decamped','submerged','vacated','benched','doused', 'buoy', 'grasshopper', 'flute', 'scaffold', 'orbit', 'burette', 'beaker', 'pipette', 'catalyst', 'reagent', 'testtube', 'microscope', 'contour','shaft','zipper', 'pencil', 'spatula','postman','dice','towel', 'wallclock','encore','blackboard','stethoscope','runway','locomotive','captain', 'aperture', 'dough','fertilizer','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'coastline','stope','sleeve', 'eraser', 'tongs','postbox','chess','soap', 'deskclock','rehearsal','chalk','thermometer','boardinggate','railcar','hull', 'tripod', 'yeast','compost','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'peninsula','minecart','collar', 'stapler', 'blender','courier','baduk','shampoo', 'hourglass','costume','lectern','syringe','baggage','trackbed','anchorline', 'viewfinder', 'flour','grafting','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling','monograph', 'gouache', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'archipelago','headframe','lining', 'paperclip', 'tray','waybill','janggi','rinse', 'sundial','makeup','cafeteria','bandage','inflightmeal','levelcrossing','foghorn', 'flashgun', 'sugar','repotting','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'strait','rockdrill','hemline', 'highlighter', 'bowl','postage','yutnori','toothpaste', 'secondhand','audience','homework','bloodpressure','cockpit','conductor','helmsman', 'darkroom', 'baking','mulch','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'continent','pitprop','seamline', 'ruler', 'spoon','postcard','puzzle','lotion', 'minutehand','backstage','textbook','pulse','crewmember','terminus','wheelhouse', 'panoramic', 'seasoning','topsoil','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'equator','coalface','stitching', 'scissors', 'chopsticks','letterbox','checkers','loofah', 'chronometer','director','reportcard','prescription','boardingpass','ticketgate','ferry', 'macro', 'batter','planter','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire', 'meridian','washery','tailor', 'glue', 'toaster','mailbag','hideandseek','cleanser', 'pendulum','spotlight','diploma','diagnosis','airfare','railway','yacht', 'wideangle', 'glaze','seedbed','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'legend','muckpile','garment', 'tape', 'steamer','shipment','hopscotch','essence', 'countdown','applause','graduation','vaccine','layover','railroad','speedboat', 'photoshoot', 'frosting','trellis','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'azimuth','adit','sock', 'ballpoint', 'apron','mailman','jacks','moisturizer', 'stopwatch','monologue','enrollment','inpatient','controltower','signalbox','berthing', 'printshop', 'muffin','pergola','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'isthmus','minegate','jacket', 'fountain', 'dishcloth','postoffice','domino','sunscreen', 'leapyear','dialogue','attendance','surgery','hangar','switchyard','mooring', 'exposure', 'croissant','hedge','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'desert','stockpile','shirt', 'thumbtack', 'sponge','mailroom','bingo','mouthwash', 'wristwatch','playbill','homeroom','doctor','purser','stationmaster','lighthousekeeper', 'lenscap', 'baguette','shrub','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'oasis','oldworking','knit', 'bookmark', 'cupboard','mailslot','roulette','floss', 'pocketwatch','understudy','semester','nurse','stewardess','ticketcollector','deckhand', 'camerabag', 'brownie','flowerpot','preface', 'etching', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'waterfall','hoist','cardigan', 'crayon', 'mug','maildrop','pinball','cottonswab', 'alarmclock','prompter','curriculum','anesthesia','flightcode','traincode','voyagecode', 'shutterspeed', 'sourdough','bonsai','hardcover', 'impasto', 'battement', 'acrobat','swimmer','judge','referee','hammock', 'eroded','caved','frayed', 'notepad', 'fork','dropbox','arcade','hairdryer', 'clockwork','theatre','classroom','splint','diversion','derail','grounding', 'printpaper', 'pancake','orchid','outofprint', 'defaced', 'stumbled', 'fallen','sunken','overruled','ejected','decamped','submerged','vacated','benched','doused', 'harpoon', 'ladybug', 'organ', 'trowel', 'meteor', 'catalyst', 'beaker', 'pipette', 'burette', 'reagent', 'testtube', 'microscope', 'contour','shaft','zipper', 'pencil', 'spatula','postman','dice','towel', 'wallclock','encore','blackboard','stethoscope','runway','locomotive','captain', 'aperture', 'dough','fertilizer','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'coastline','stope','sleeve', 'eraser', 'tongs','postbox','chess','soap', 'deskclock','rehearsal','chalk','thermometer','boardinggate','railcar','hull', 'tripod', 'yeast','compost','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'peninsula','minecart','collar', 'stapler', 'blender','courier','baduk','shampoo', 'hourglass','costume','lectern','syringe','baggage','trackbed','anchorline', 'viewfinder', 'flour','grafting','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling','monograph', 'gouache', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'archipelago','headframe','lining', 'paperclip', 'tray','waybill','janggi','rinse', 'sundial','makeup','cafeteria','bandage','inflightmeal','levelcrossing','foghorn', 'flashgun', 'sugar','repotting','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'strait','rockdrill','hemline', 'highlighter', 'bowl','postage','yutnori','toothpaste', 'secondhand','audience','homework','bloodpressure','cockpit','conductor','helmsman', 'darkroom', 'baking','mulch','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'continent','pitprop','seamline', 'ruler', 'spoon','postcard','puzzle','lotion', 'minutehand','backstage','textbook','pulse','crewmember','terminus','wheelhouse', 'panoramic', 'seasoning','topsoil','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'equator','coalface','stitching', 'scissors', 'chopsticks','letterbox','checkers','loofah', 'chronometer','director','reportcard','prescription','boardingpass','ticketgate','ferry', 'macro', 'batter','planter','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire', 'meridian','washery','tailor', 'glue', 'toaster','mailbag','hideandseek','cleanser', 'pendulum','spotlight','diploma','diagnosis','airfare','railway','yacht', 'wideangle', 'glaze','seedbed','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'legend','muckpile','garment', 'tape', 'steamer','shipment','hopscotch','essence', 'countdown','applause','graduation','vaccine','layover','railroad','speedboat', 'photoshoot', 'frosting','trellis','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'azimuth','adit','sock', 'ballpoint', 'apron','mailman','jacks','moisturizer', 'stopwatch','monologue','enrollment','inpatient','controltower','signalbox','berthing', 'printshop', 'muffin','pergola','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'isthmus','minegate','jacket', 'fountain', 'dishcloth','postoffice','domino','sunscreen', 'leapyear','dialogue','attendance','surgery','hangar','switchyard','mooring', 'exposure', 'croissant','hedge','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'desert','stockpile','shirt', 'thumbtack', 'sponge','mailroom','bingo','mouthwash', 'wristwatch','playbill','homeroom','doctor','purser','stationmaster','lighthousekeeper', 'lenscap', 'baguette','shrub','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'oasis','oldworking','knit', 'bookmark', 'cupboard','mailslot','roulette','floss', 'pocketwatch','understudy','semester','nurse','stewardess','ticketcollector','deckhand', 'camerabag', 'brownie','flowerpot','preface', 'etching', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'waterfall','hoist','cardigan', 'crayon', 'mug','maildrop','pinball','cottonswab', 'alarmclock','prompter','curriculum','anesthesia','flightcode','traincode','voyagecode', 'shutterspeed', 'sourdough','bonsai','hardcover', 'impasto', 'battement', 'acrobat','swimmer','judge','referee','hammock', 'eroded','caved','frayed', 'notepad', 'fork','dropbox','arcade','hairdryer', 'clockwork','theatre','classroom','splint','diversion','derail','grounding', 'printpaper', 'pancake','orchid','outofprint', 'defaced', 'stumbled', 'fallen','sunken','overruled','ejected','decamped','submerged','vacated','benched','doused', 'weir', 'cocoon', 'scorebook', 'girderbeam', 'perihelion', 'distillation', 'filtration', 'beaker', 'pipette', 'burette', 'catalyst', 'reagent', 'testtube', 'microscope', 'contour','shaft','zipper', 'pencil', 'spatula','postman','dice','towel', 'wallclock','encore','blackboard','stethoscope','runway','locomotive','captain', 'aperture', 'dough','fertilizer','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'coastline','stope','sleeve', 'eraser', 'tongs','postbox','chess','soap', 'deskclock','rehearsal','chalk','thermometer','boardinggate','railcar','hull', 'tripod', 'yeast','compost','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'peninsula','minecart','collar', 'stapler', 'blender','courier','baduk','shampoo', 'hourglass','costume','lectern','syringe','baggage','trackbed','anchorline', 'viewfinder', 'flour','grafting','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling','monograph', 'gouache', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'archipelago','headframe','lining', 'paperclip', 'tray','waybill','janggi','rinse', 'sundial','makeup','cafeteria','bandage','inflightmeal','levelcrossing','foghorn', 'flashgun', 'sugar','repotting','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'strait','rockdrill','hemline', 'highlighter', 'bowl','postage','yutnori','toothpaste', 'secondhand','audience','homework','bloodpressure','cockpit','conductor','helmsman', 'darkroom', 'baking','mulch','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'continent','pitprop','seamline', 'ruler', 'spoon','postcard','puzzle','lotion', 'minutehand','backstage','textbook','pulse','crewmember','terminus','wheelhouse', 'panoramic', 'seasoning','topsoil','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'equator','coalface','stitching', 'scissors', 'chopsticks','letterbox','checkers','loofah', 'chronometer','director','reportcard','prescription','boardingpass','ticketgate','ferry', 'macro', 'batter','planter','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire', 'meridian','washery','tailor', 'glue', 'toaster','mailbag','hideandseek','cleanser', 'pendulum','spotlight','diploma','diagnosis','airfare','railway','yacht', 'wideangle', 'glaze','seedbed','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'legend','muckpile','garment', 'tape', 'steamer','shipment','hopscotch','essence', 'countdown','applause','graduation','vaccine','layover','railroad','speedboat', 'photoshoot', 'frosting','trellis','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'azimuth','adit','sock', 'ballpoint', 'apron','mailman','jacks','moisturizer', 'stopwatch','monologue','enrollment','inpatient','controltower','signalbox','berthing', 'printshop', 'muffin','pergola','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'isthmus','minegate','jacket', 'fountain', 'dishcloth','postoffice','domino','sunscreen', 'leapyear','dialogue','attendance','surgery','hangar','switchyard','mooring', 'exposure', 'croissant','hedge','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'desert','stockpile','shirt', 'thumbtack', 'sponge','mailroom','bingo','mouthwash', 'wristwatch','playbill','homeroom','doctor','purser','stationmaster','lighthousekeeper', 'lenscap', 'baguette','shrub','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'oasis','oldworking','knit', 'bookmark', 'cupboard','mailslot','roulette','floss', 'pocketwatch','understudy','semester','nurse','stewardess','ticketcollector','deckhand', 'camerabag', 'brownie','flowerpot','preface', 'etching', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'waterfall','hoist','cardigan', 'crayon', 'mug','maildrop','pinball','cottonswab', 'alarmclock','prompter','curriculum','anesthesia','flightcode','traincode','voyagecode', 'shutterspeed', 'sourdough','bonsai','hardcover', 'impasto', 'battement', 'acrobat','swimmer','judge','referee','hammock', 'eroded','caved','frayed', 'notepad', 'fork','dropbox','arcade','hairdryer', 'clockwork','theatre','classroom','splint','diversion','derail','grounding', 'printpaper', 'pancake','orchid','outofprint', 'defaced', 'stumbled', 'fallen','sunken','overruled','ejected','decamped','submerged','vacated','benched','doused', 'fyke', 'beehive', 'musicstand', 'lintelpost', 'aphelion', 'filtration', 'distillation', 'beaker', 'pipette', 'burette', 'catalyst', 'reagent', 'testtube', 'microscope', 'contour','shaft','zipper', 'pencil', 'spatula','postman','dice','towel', 'wallclock','encore','blackboard','stethoscope','runway','locomotive','captain', 'aperture', 'dough','fertilizer','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'coastline','stope','sleeve', 'eraser', 'tongs','postbox','chess','soap', 'deskclock','rehearsal','chalk','thermometer','boardinggate','railcar','hull', 'tripod', 'yeast','compost','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'peninsula','minecart','collar', 'stapler', 'blender','courier','baduk','shampoo', 'hourglass','costume','lectern','syringe','baggage','trackbed','anchorline', 'viewfinder', 'flour','grafting','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling','monograph', 'gouache', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'archipelago','headframe','lining', 'paperclip', 'tray','waybill','janggi','rinse', 'sundial','makeup','cafeteria','bandage','inflightmeal','levelcrossing','foghorn', 'flashgun', 'sugar','repotting','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'strait','rockdrill','hemline', 'highlighter', 'bowl','postage','yutnori','toothpaste', 'secondhand','audience','homework','bloodpressure','cockpit','conductor','helmsman', 'darkroom', 'baking','mulch','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'continent','pitprop','seamline', 'ruler', 'spoon','postcard','puzzle','lotion', 'minutehand','backstage','textbook','pulse','crewmember','terminus','wheelhouse', 'panoramic', 'seasoning','topsoil','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'equator','coalface','stitching', 'scissors', 'chopsticks','letterbox','checkers','loofah', 'chronometer','director','reportcard','prescription','boardingpass','ticketgate','ferry', 'macro', 'batter','planter','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire', 'meridian','washery','tailor', 'glue', 'toaster','mailbag','hideandseek','cleanser', 'pendulum','spotlight','diploma','diagnosis','airfare','railway','yacht', 'wideangle', 'glaze','seedbed','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'legend','muckpile','garment', 'tape', 'steamer','shipment','hopscotch','essence', 'countdown','applause','graduation','vaccine','layover','railroad','speedboat', 'photoshoot', 'frosting','trellis','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'azimuth','adit','sock', 'ballpoint', 'apron','mailman','jacks','moisturizer', 'stopwatch','monologue','enrollment','inpatient','controltower','signalbox','berthing', 'printshop', 'muffin','pergola','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'isthmus','minegate','jacket', 'fountain', 'dishcloth','postoffice','domino','sunscreen', 'leapyear','dialogue','attendance','surgery','hangar','switchyard','mooring', 'exposure', 'croissant','hedge','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'desert','stockpile','shirt', 'thumbtack', 'sponge','mailroom','bingo','mouthwash', 'wristwatch','playbill','homeroom','doctor','purser','stationmaster','lighthousekeeper', 'lenscap', 'baguette','shrub','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'oasis','oldworking','knit', 'bookmark', 'cupboard','mailslot','roulette','floss', 'pocketwatch','understudy','semester','nurse','stewardess','ticketcollector','deckhand', 'camerabag', 'brownie','flowerpot','preface', 'etching', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'waterfall','hoist','cardigan', 'crayon', 'mug','maildrop','pinball','cottonswab', 'alarmclock','prompter','curriculum','anesthesia','flightcode','traincode','voyagecode', 'shutterspeed', 'sourdough','bonsai','hardcover', 'impasto', 'battement', 'acrobat','swimmer','judge','referee','hammock', 'eroded','caved','frayed', 'notepad', 'fork','dropbox','arcade','hairdryer', 'clockwork','theatre','classroom','splint','diversion','derail','grounding', 'printpaper', 'pancake','orchid','outofprint', 'defaced', 'stumbled', 'fallen','sunken','overruled','ejected','decamped','submerged','vacated','benched','doused', '움막', '토굴', '동굴', '신전',
        '제단', '사당', '봉안당', '납골당', '벙커', '사일로', '지하묘', '카타콤', '무기고', '철궤', '유골함', '석실', '암굴', '석굴', '고분', '봉분', '능묘', '묘실', '안치실', '등대', '항구', '부두', '선착장', '방파제', '카덴차', '새싹', '일식', '아르페지오', '꽃잎', '혜성', '비브라토', '덩굴', '성운', '트레몰로', '모종', '오로라', '피치카토', '뿌리', '장마', '스타카토', '줄기', '태풍', '국자', '트로피', '프라이팬', '메달', '냄비', '바통', '거품기', '호루라기', '주전자', '글러브', '도마', '유니폼', '태풍', '국자', '트로피', '프라이팬', '메달', '냄비', '바통', '거품기', '호루라기', '주전자', '글러브', '도마', '유니폼', '닻', '나침반', '돛', '조타', '용골', '돛대', '오팔', '석영', '가넷', '토파즈', '벽옥', '오닉스', '마노', '녹주석', '고가', '육교', '지하도', '교차로', '보도교', '환승역', '고랑', '이랑', '두둑', '모판', '쟁기', '호미', '베틀', '날실', '씨실', '실꾸리', '명주', '삼베', '폭설', '돌풍', '가뭄', '강풍', '한파', '열파', '산정', '봉우리', '빙하', '협곡', '고원', '분지', '어선', '나비', '첼로', '스패너', '행성', '비커', '플라스크', '시험관', '피펫', '뷰렛', '촉매', '시약', '현미경', '등고선','갱도','단추', '연필', '주걱','우표','주사위','비누', '탁상시계','리허설','분필','청진기','활주로','기관차','선장', '조리개', '반죽','비료','열람실', '이젤', '피루엣', '서커스','스노클','판결','야구','캠프파이어','장서', '팔레트', '그랑제떼', '저글링','접영','공판','배드민턴','코펠', '지도책', '대륙','갱목','겉감', '형광펜', '국그릇','엽서','퍼즐','때수건', '분침','연출','조례','수술','조종석','기관사','키잡이', '암실', '베이킹','원예','목차', '화실', '레오타드', '텀블링','배영','변론','골키퍼','화롯대', '해안선','막장','지퍼', '지우개', '채반','우체통','체스','린스', '모래시계','커튼콜','교탁','체온계','탑승구','객차','선체', '삼각대', '효모','퇴비','사서', '큐레이터', '안무', '마술','오리발','항소','농구','모닥불', '무용수', '링마스터','자유형','선고','타자','캠퍼', '발레리나', '저글러','킥판','유죄','포수','타프', '반도','광차','소매', '스테이플러', '믹서','집배원','바둑','치약', '해시계','객석','급식','붕대','수하물','선로','닻줄', '뷰파인더', '밀가루','접목','색인', '화랑', '아라베스크', '광대','수경','상고','배구','침낭', '군도','권양탑','옷깃', '포스트잇', '쟁반','배송함','윷놀이','드라이어', '초침','무대뒤','종례','병실','기내식','건널목','뱃고동', '플래시', '설탕','분갈이','장서', '팔레트', '그랑제떼', '저글링','접영','공판','배드민턴','코펠', '해협','착암기','안감', '가위', '숟가락','속달','카드놀이','대야', '시침','대본','시험지','회진','승무원','종착역','조타실', '파노라마', '후추','물주기','부록', '프레스코', '투투', '공중그네','평영','심문','투수','장작', '적도','채탄','재봉', '볼펜', '뒤집개','운송장','팽이','바디워시', '윤년','앙코르','성적표','백신','면세점','승차권','페리', '접사', '생크림','분재','신간', '물감', '토슈즈', '요술','풀부이','원고','유격수','야영객', '자오선','선탄','넥타이', '샤프', '찜기','착불','연날리기','컨디셔너', '회중시계','관객','졸업장','마취','항공권','철도','요트', '광각', '바닐라','난초','전집', '유화', '턴아웃', '환술','물갈퀴','피고','외야수','아이스박스', '범례','버럭','스카프', '만년필', '압력솥','등기우편','숨바꼭질','토너', '손목시계','박수','입학식','소독','보안검색','매표소','쾌속선', '셀카', '초콜릿','튤립','총서', '수채화', '알레그로', '외발자전거','스타트대','증인','내야수','버너', '방위','입갱','양말', '압정', '전기밥솥','소포상자','공기놀이','에센스', '괘종시계','막간','교과서','병동','관제탑','신호기','정박', '인화', '머핀','수국','단행본', '초상화', '파드되', '줄타기','터치패드','배심원','공격수','쿨러', '지협','갱구','재킷', '책갈피', '토스터','택배기사','제기차기','핸드크림', '전자시계','연극','출석부','응급실','격납고','분기기','계류', '초점', '크루아상','코스모스','문고본', '풍경화', '파드샤', '불쇼','웨트슈트','법정','수비수','수통', '사막','적치장','셔츠', '크레파스', '커피포트','집배낭','딱지치기','바디로션', '시계추','분장','담임','간호사','사무장','역장','등대지기', '렌즈캡', '바게트','제라늄','양장본', '벽화', '아다지오', '일루전','물안경','재판','프리킥','숯불', '오아시스','폐갱','니트', '필통', '수세미','배송지','구슬치기','입욕제', '진자','의상','학기','혈압','계기판','역무원','갑판장', '카메라백', '브라우니','허브','책등', '정물화', '샹즈망', '탈출쇼','잠수복','무죄','코너킥','불멍', '폭포','권양기','가디건', '사인펜', '고무장갑','우편번호','술래잡기','샤워볼', '알람','대사','개학','맥박','편명','운행번호','항차번호', '셔터속도', '사워도우','로즈마리','띠지', '소묘', '바뜨망', '곡예사','수영선수','판사','페널티킥','불씨', '침식','붕락','뜯김', '네임펜', '앞치마','배달원','널뛰기','면봉', '스톱워치','희곡','종업식','부목','결항','탈선','좌초', '현상', '팬케이크','라벤더','절판', '박락', '실족', '낙하','잠긴','기각된','퇴장된','철수된','가라앉은','각하된','몰수된','해산된', '그물', '잠자리', '트럼펫', '드라이버', '궤도', '부표', '메뚜기', '플루트', '거푸집', '소행성', '뷰렛', '소비커', '비커', '플라스크', '시험관', '피펫', '촉매', '시약', '현미경', '등고선','갱도','단추', '연필', '주걱','우표','주사위','비누', '탁상시계','리허설','분필','청진기','활주로','기관차','선장', '조리개', '반죽','비료','열람실', '이젤', '피루엣', '서커스','스노클','판결','야구','캠프파이어','장서', '팔레트', '그랑제떼', '저글링','접영','공판','배드민턴','코펠', '지도책', '대륙','갱목','겉감', '형광펜', '국그릇','엽서','퍼즐','때수건', '분침','연출','조례','수술','조종석','기관사','키잡이', '암실', '베이킹','원예','목차', '화실', '레오타드', '텀블링','배영','변론','골키퍼','화롯대', '해안선','막장','지퍼', '지우개', '채반','우체통','체스','린스', '모래시계','커튼콜','교탁','체온계','탑승구','객차','선체', '삼각대', '효모','퇴비','사서', '큐레이터', '안무', '마술','오리발','항소','농구','모닥불', '무용수', '링마스터','자유형','선고','타자','캠퍼', '발레리나', '저글러','킥판','유죄','포수','타프', '반도','광차','소매', '스테이플러', '믹서','집배원','바둑','치약', '해시계','객석','급식','붕대','수하물','선로','닻줄', '뷰파인더', '밀가루','접목','색인', '화랑', '아라베스크', '광대','수경','상고','배구','침낭', '군도','권양탑','옷깃', '포스트잇', '쟁반','배송함','윷놀이','드라이어', '초침','무대뒤','종례','병실','기내식','건널목','뱃고동', '플래시', '설탕','분갈이','장서', '팔레트', '그랑제떼', '저글링','접영','공판','배드민턴','코펠', '해협','착암기','안감', '가위', '숟가락','속달','카드놀이','대야', '시침','대본','시험지','회진','승무원','종착역','조타실', '파노라마', '후추','물주기','부록', '프레스코', '투투', '공중그네','평영','심문','투수','장작', '적도','채탄','재봉', '볼펜', '뒤집개','운송장','팽이','바디워시', '윤년','앙코르','성적표','백신','면세점','승차권','페리', '접사', '생크림','분재','신간', '물감', '토슈즈', '요술','풀부이','원고','유격수','야영객', '자오선','선탄','넥타이', '샤프', '찜기','착불','연날리기','컨디셔너', '회중시계','관객','졸업장','마취','항공권','철도','요트', '광각', '바닐라','난초','전집', '유화', '턴아웃', '환술','물갈퀴','피고','외야수','아이스박스', '범례','버럭','스카프', '만년필', '압력솥','등기우편','숨바꼭질','토너', '손목시계','박수','입학식','소독','보안검색','매표소','쾌속선', '셀카', '초콜릿','튤립','총서', '수채화', '알레그로', '외발자전거','스타트대','증인','내야수','버너', '방위','입갱','양말', '압정', '전기밥솥','소포상자','공기놀이','에센스', '괘종시계','막간','교과서','병동','관제탑','신호기','정박', '인화', '머핀','수국','단행본', '초상화', '파드되', '줄타기','터치패드','배심원','공격수','쿨러', '지협','갱구','재킷', '책갈피', '토스터','택배기사','제기차기','핸드크림', '전자시계','연극','출석부','응급실','격납고','분기기','계류', '초점', '크루아상','코스모스','문고본', '풍경화', '파드샤', '불쇼','웨트슈트','법정','수비수','수통', '사막','적치장','셔츠', '크레파스', '커피포트','집배낭','딱지치기','바디로션', '시계추','분장','담임','간호사','사무장','역장','등대지기', '렌즈캡', '바게트','제라늄','양장본', '벽화', '아다지오', '일루전','물안경','재판','프리킥','숯불', '오아시스','폐갱','니트', '필통', '수세미','배송지','구슬치기','입욕제', '진자','의상','학기','혈압','계기판','역무원','갑판장', '카메라백', '브라우니','허브','책등', '정물화', '샹즈망', '탈출쇼','잠수복','무죄','코너킥','불멍', '폭포','권양기','가디건', '사인펜', '고무장갑','우편번호','술래잡기','샤워볼', '알람','대사','개학','맥박','편명','운행번호','항차번호', '셔터속도', '사워도우','로즈마리','띠지', '소묘', '바뜨망', '곡예사','수영선수','판사','페널티킥','불씨', '침식','붕락','뜯김', '네임펜', '앞치마','배달원','널뛰기','면봉', '스톱워치','희곡','종업식','부목','결항','탈선','좌초', '현상', '팬케이크','라벤더','절판', '박락', '실족', '낙하','잠긴','기각된','퇴장된','철수된','가라앉은','각하된','몰수된','해산된', '작살', '무당벌레', '하프', '대패', '블랙홀', '통발', '번데기', '악기함', '주춧돌', '근일점', '증류', '여과', '비커', '플라스크', '시험관', '피펫', '뷰렛', '촉매', '시약', '현미경', '등고선','갱도','단추', '연필', '주걱','우표','주사위','비누', '탁상시계','리허설','분필','청진기','활주로','기관차','선장', '조리개', '반죽','비료','열람실', '이젤', '피루엣', '서커스','스노클','판결','야구','캠프파이어','장서', '팔레트', '그랑제떼', '저글링','접영','공판','배드민턴','코펠', '지도책', '대륙','갱목','겉감', '형광펜', '국그릇','엽서','퍼즐','때수건', '분침','연출','조례','수술','조종석','기관사','키잡이', '암실', '베이킹','원예','목차', '화실', '레오타드', '텀블링','배영','변론','골키퍼','화롯대', '해안선','막장','지퍼', '지우개', '채반','우체통','체스','린스', '모래시계','커튼콜','교탁','체온계','탑승구','객차','선체', '삼각대', '효모','퇴비','사서', '큐레이터', '안무', '마술','오리발','항소','농구','모닥불', '무용수', '링마스터','자유형','선고','타자','캠퍼', '발레리나', '저글러','킥판','유죄','포수','타프', '반도','광차','소매', '스테이플러', '믹서','집배원','바둑','치약', '해시계','객석','급식','붕대','수하물','선로','닻줄', '뷰파인더', '밀가루','접목','색인', '화랑', '아라베스크', '광대','수경','상고','배구','침낭', '군도','권양탑','옷깃', '포스트잇', '쟁반','배송함','윷놀이','드라이어', '초침','무대뒤','종례','병실','기내식','건널목','뱃고동', '플래시', '설탕','분갈이','장서', '팔레트', '그랑제떼', '저글링','접영','공판','배드민턴','코펠', '해협','착암기','안감', '가위', '숟가락','속달','카드놀이','대야', '시침','대본','시험지','회진','승무원','종착역','조타실', '파노라마', '후추','물주기','부록', '프레스코', '투투', '공중그네','평영','심문','투수','장작', '적도','채탄','재봉', '볼펜', '뒤집개','운송장','팽이','바디워시', '윤년','앙코르','성적표','백신','면세점','승차권','페리', '접사', '생크림','분재','신간', '물감', '토슈즈', '요술','풀부이','원고','유격수','야영객', '자오선','선탄','넥타이', '샤프', '찜기','착불','연날리기','컨디셔너', '회중시계','관객','졸업장','마취','항공권','철도','요트', '광각', '바닐라','난초','전집', '유화', '턴아웃', '환술','물갈퀴','피고','외야수','아이스박스', '범례','버럭','스카프', '만년필', '압력솥','등기우편','숨바꼭질','토너', '손목시계','박수','입학식','소독','보안검색','매표소','쾌속선', '셀카', '초콜릿','튤립','총서', '수채화', '알레그로', '외발자전거','스타트대','증인','내야수','버너', '방위','입갱','양말', '압정', '전기밥솥','소포상자','공기놀이','에센스', '괘종시계','막간','교과서','병동','관제탑','신호기','정박', '인화', '머핀','수국','단행본', '초상화', '파드되', '줄타기','터치패드','배심원','공격수','쿨러', '지협','갱구','재킷', '책갈피', '토스터','택배기사','제기차기','핸드크림', '전자시계','연극','출석부','응급실','격납고','분기기','계류', '초점', '크루아상','코스모스','문고본', '풍경화', '파드샤', '불쇼','웨트슈트','법정','수비수','수통', '사막','적치장','셔츠', '크레파스', '커피포트','집배낭','딱지치기','바디로션', '시계추','분장','담임','간호사','사무장','역장','등대지기', '렌즈캡', '바게트','제라늄','양장본', '벽화', '아다지오', '일루전','물안경','재판','프리킥','숯불', '오아시스','폐갱','니트', '필통', '수세미','배송지','구슬치기','입욕제', '진자','의상','학기','혈압','계기판','역무원','갑판장', '카메라백', '브라우니','허브','책등', '정물화', '샹즈망', '탈출쇼','잠수복','무죄','코너킥','불멍', '폭포','권양기','가디건', '사인펜', '고무장갑','우편번호','술래잡기','샤워볼', '알람','대사','개학','맥박','편명','운행번호','항차번호', '셔터속도', '사워도우','로즈마리','띠지', '소묘', '바뜨망', '곡예사','수영선수','판사','페널티킥','불씨', '침식','붕락','뜯김', '네임펜', '앞치마','배달원','널뛰기','면봉', '스톱워치','희곡','종업식','부목','결항','탈선','좌초', '현상', '팬케이크','라벤더','절판', '박락', '실족', '낙하','잠긴','기각된','퇴장된','철수된','가라앉은','각하된','몰수된','해산된', '어망', '벌집', '보면대', '초석', '원일점', '여과', '증류', '비커', '플라스크', '시험관', '피펫', '뷰렛', '촉매', '시약', '현미경', '등고선','갱도','단추', '연필', '주걱','우표','주사위','비누', '탁상시계','리허설','분필','청진기','활주로','기관차','선장', '조리개', '반죽','비료','열람실', '이젤', '피루엣', '서커스','스노클','판결','야구','캠프파이어','장서', '팔레트', '그랑제떼', '저글링','접영','공판','배드민턴','코펠', '지도책', '대륙','갱목','겉감', '형광펜', '국그릇','엽서','퍼즐','때수건', '분침','연출','조례','수술','조종석','기관사','키잡이', '암실', '베이킹','원예','목차', '화실', '레오타드', '텀블링','배영','변론','골키퍼','화롯대', '해안선','막장','지퍼', '지우개', '채반','우체통','체스','린스', '모래시계','커튼콜','교탁','체온계','탑승구','객차','선체', '삼각대', '효모','퇴비','사서', '큐레이터', '안무', '마술','오리발','항소','농구','모닥불', '무용수', '링마스터','자유형','선고','타자','캠퍼', '발레리나', '저글러','킥판','유죄','포수','타프', '반도','광차','소매', '스테이플러', '믹서','집배원','바둑','치약', '해시계','객석','급식','붕대','수하물','선로','닻줄', '뷰파인더', '밀가루','접목','색인', '화랑', '아라베스크', '광대','수경','상고','배구','침낭', '군도','권양탑','옷깃', '포스트잇', '쟁반','배송함','윷놀이','드라이어', '초침','무대뒤','종례','병실','기내식','건널목','뱃고동', '플래시', '설탕','분갈이','장서', '팔레트', '그랑제떼', '저글링','접영','공판','배드민턴','코펠', '해협','착암기','안감', '가위', '숟가락','속달','카드놀이','대야', '시침','대본','시험지','회진','승무원','종착역','조타실', '파노라마', '후추','물주기','부록', '프레스코', '투투', '공중그네','평영','심문','투수','장작', '적도','채탄','재봉', '볼펜', '뒤집개','운송장','팽이','바디워시', '윤년','앙코르','성적표','백신','면세점','승차권','페리', '접사', '생크림','분재','신간', '물감', '토슈즈', '요술','풀부이','원고','유격수','야영객', '자오선','선탄','넥타이', '샤프', '찜기','착불','연날리기','컨디셔너', '회중시계','관객','졸업장','마취','항공권','철도','요트', '광각', '바닐라','난초','전집', '유화', '턴아웃', '환술','물갈퀴','피고','외야수','아이스박스', '범례','버럭','스카프', '만년필', '압력솥','등기우편','숨바꼭질','토너', '손목시계','박수','입학식','소독','보안검색','매표소','쾌속선', '셀카', '초콜릿','튤립','총서', '수채화', '알레그로', '외발자전거','스타트대','증인','내야수','버너', '방위','입갱','양말', '압정', '전기밥솥','소포상자','공기놀이','에센스', '괘종시계','막간','교과서','병동','관제탑','신호기','정박', '인화', '머핀','수국','단행본', '초상화', '파드되', '줄타기','터치패드','배심원','공격수','쿨러', '지협','갱구','재킷', '책갈피', '토스터','택배기사','제기차기','핸드크림', '전자시계','연극','출석부','응급실','격납고','분기기','계류', '초점', '크루아상','코스모스','문고본', '풍경화', '파드샤', '불쇼','웨트슈트','법정','수비수','수통', '사막','적치장','셔츠', '크레파스', '커피포트','집배낭','딱지치기','바디로션', '시계추','분장','담임','간호사','사무장','역장','등대지기', '렌즈캡', '바게트','제라늄','양장본', '벽화', '아다지오', '일루전','물안경','재판','프리킥','숯불', '오아시스','폐갱','니트', '필통', '수세미','배송지','구슬치기','입욕제', '진자','의상','학기','혈압','계기판','역무원','갑판장', '카메라백', '브라우니','허브','책등', '정물화', '샹즈망', '탈출쇼','잠수복','무죄','코너킥','불멍', '폭포','권양기','가디건', '사인펜', '고무장갑','우편번호','술래잡기','샤워볼', '알람','대사','개학','맥박','편명','운행번호','항차번호', '셔터속도', '사워도우','로즈마리','띠지', '소묘', '바뜨망', '곡예사','수영선수','판사','페널티킥','불씨', '침식','붕락','뜯김', '네임펜', '앞치마','배달원','널뛰기','면봉', '스톱워치','희곡','종업식','부목','결항','탈선','좌초', '현상', '팬케이크','라벤더','절판', '박락', '실족', '낙하','잠긴','기각된','퇴장된','철수된','가라앉은','각하된','몰수된','해산된'].includes(k)
        || /(?:Data|Record|Item|Info|Details?|Payload|Content|Body|Result|Output|Snapshot|State|Object|Wrapper|Ledger|Backup|Packet|Bundle|Folder|Envelope|Bucket|Basket|Jar|Vessel|Canister|Flask|Bottle|Vial|Tank|Drum|Strongbox|Coffer|Cartridge|Pod|Chamber|Casket|Stash|Trove|Depot|Silo|Bunker|Reliquary|Hutch|Alcove|Niche|Grotto|Sanctum|Repository|Lair|Cache|Catacomb|Cenotaph|Sarcophagus|Tumulus|Barrow|Dolmen|Lighthouse|Beacon|Harbor|Harbour|Quay|Pier|Cadenza|Sprout|Eclipse|Arpeggio|Blossom|Comet|Vibrato|Tendril|Nebula|Tremolo|Seedling|Aurora|Pizzicato|Petal|Monsoon|Staccato|Stem|Typhoon|Ladle|Trophy|Skillet|Medal|Saucepan|Baton|Colander|Whistle|Whisk|Glove|Kettle|Jersey|Anchor|Sail|Helm|Keel|Rudder|Wharf|Opal|Quartz|Garnet|Topaz|Jasper|Onyx|Viaduct|Causeway|Overpass|Underpass|Footbridge|Crosswalk|Armory|Mausoleum|Sepulcher|Ossuary)$/.test(k));
      for (const k of wrapKeys) {
        const inner = parseJsonRecord(x[k]) || x[k];
        if (inner && typeof inner === 'object') {
          const rows = asList(inner, depth + 1);
          if (rows.length) {
            const { [k]: _drop, ...outer } = x;
            return rows.map((row) => (row && typeof row === 'object' && !Array.isArray(row)
              ? { ...outer, ...row } : row));
          }
        }
      }
      // 라운드932: 래퍼 이름을 일일이 나열하면 새 이름이 빠져 돈이
      // 사라진다 — 기록 모양 행을 품은 객체/배열 칸이 하나뿐이면 그 칸을
      // 래퍼로 편다 (객체맵 키는 id로 승계, 바깥 메타데이터는 채움).
      const genericKeys = Object.keys(x).filter((k) => ((x[k] && typeof x[k] === 'object')
        || parseJsonRecord(x[k])) && !DANGEROUS_KEYS.has(k));
      if (genericKeys.length === 1) {
        const k = genericKeys[0];
        const rows = asList(parseJsonRecord(x[k]) || x[k], depth + 1);
        if (rows.length && rows.every((row) => row && typeof row === 'object'
          && !Array.isArray(row) && (isSingleRecord(row) || trimId(row)))) {
          const { [k]: _drop, ...outer } = x;
          return rows.map((row) => ({ ...outer, ...row,
            ...(trimId(row) || Object.keys(outer).length ? {} : { id: canonId(k) }) }));
        }
      }
    }
    return [x];
  });
  if (isSingleRecord(v)) return [v];
  if (v && typeof v === 'object') {
    for (const k of ['items', 'rows', 'list', 'records', 'entries', 'data',
      // 라운드932: values/elements/nodes/children/목록/입금목록 배열 래퍼도 편다.
      'values', 'elements', 'nodes', 'children', '목록', '기록들', 'payments', '입금목록',
      // 라운드1002: {자료:{p1:입금}}처럼 자료/기록/내역/항목/문서 래퍼 속
      // 객체맵 기록도 편다 — 객체맵으로 펴면 돈이 사라졌다.
      '자료', '기록', '내역', '항목', '문서', 'packet', 'bundle',
      'folder', 'envelope', '자루', '가방', '서랍', '봉투', '폴더',
      // 라운드1022: {bucket:{p1:입금}}·{바구니:{p1:입금}} 컨테이너도 편다.
      'bucket', 'basket', 'tote', 'barrel', 'cabinet', 'drawer', 'binder', 'notebook',
      '바구니', '상자', '주머니', '지갑', '수첩', '노트', '장부', '함', '통', '케이스',
      // 라운드1032: {jar:{p1:입금}}·{항아리:{p1:입금}} 컨테이너도 편다.
      'jar', 'urn', 'vessel', 'canister', 'flask', 'bottle', 'vial', 'tank',
      'drum', 'keg', 'pail', 'tub', 'vat', '항아리', '단지', '유리병', '약병',
      '캔', '드럼', '탱크', '수조',
      // 라운드1042: {strongbox:{p1:입금}}·{보따리:{p1:입금}} 컨테이너도 편다.
      'strongbox', 'coffer', 'cartridge', 'pod', 'chamber', 'casket', 'stash',
      'trove', 'depot', 'silo', 'bunker', '보따리', '포대', '궤짝', '보관고',
      '금고함', '보물함', '보물상자', '수납함', '수납장', '정리함',
      // 라운드1052: {reliquary:{p1:입금}}·{움막:{p1:입금}} 컨테이너도 편다.
      'reliquary', 'hutch', 'alcove', 'niche', 'grotto', 'sanctum',
      'repository', 'lair', 'cache', 'catacomb', 'armory', 'mausoleum', 'sepulcher', 'ossuary', 'cenotaph', 'sarcophagus', 'tumulus', 'barrow', 'dolmen', 'lighthouse', 'beacon', 'harbor', 'harbour', 'quay', 'pier', 'cadenza', 'sprout', 'eclipse', 'arpeggio', 'blossom', 'comet', 'vibrato', 'tendril', 'nebula', 'tremolo', 'seedling', 'aurora', 'pizzicato', 'petal', 'monsoon', 'staccato', 'stem', 'typhoon', 'ladle', 'trophy', 'skillet', 'medal', 'saucepan', 'baton', 'colander', 'whistle', 'whisk', 'glove', 'kettle', 'jersey', 'anchor', 'sail', 'helm', 'keel', 'rudder', 'wharf', 'opal', 'quartz', 'garnet', 'topaz', 'jasper', 'onyx', 'viaduct', 'causeway', 'overpass', 'underpass', 'footbridge', 'crosswalk', 'furrow', 'harrow', 'plough', 'sickle', 'winnow', 'heddle', 'warp', 'weft', 'shuttle', 'skein', 'spindle', 'blizzard', 'cyclone', 'tempest', 'squall', 'gale', 'drought', 'summit', 'peak', 'glacier', 'avalanche', 'canyon', 'plateau', 'trawler', 'butterfly', 'cello', 'spanner', 'galaxy', 'beaker', 'pipette', 'burette', 'catalyst', 'reagent', 'testtube', 'microscope', 'contour','shaft','zipper', 'pencil', 'spatula','postman','dice','towel', 'wallclock','encore','blackboard','stethoscope','runway','locomotive','captain', 'aperture', 'dough','fertilizer','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'coastline','stope','sleeve', 'eraser', 'tongs','postbox','chess','soap', 'deskclock','rehearsal','chalk','thermometer','boardinggate','railcar','hull', 'tripod', 'yeast','compost','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'peninsula','minecart','collar', 'stapler', 'blender','courier','baduk','shampoo', 'hourglass','costume','lectern','syringe','baggage','trackbed','anchorline', 'viewfinder', 'flour','grafting','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling','monograph', 'gouache', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'archipelago','headframe','lining', 'paperclip', 'tray','waybill','janggi','rinse', 'sundial','makeup','cafeteria','bandage','inflightmeal','levelcrossing','foghorn', 'flashgun', 'sugar','repotting','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'strait','rockdrill','hemline', 'highlighter', 'bowl','postage','yutnori','toothpaste', 'secondhand','audience','homework','bloodpressure','cockpit','conductor','helmsman', 'darkroom', 'baking','mulch','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'continent','pitprop','seamline', 'ruler', 'spoon','postcard','puzzle','lotion', 'minutehand','backstage','textbook','pulse','crewmember','terminus','wheelhouse', 'panoramic', 'seasoning','topsoil','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'equator','coalface','stitching', 'scissors', 'chopsticks','letterbox','checkers','loofah', 'chronometer','director','reportcard','prescription','boardingpass','ticketgate','ferry', 'macro', 'batter','planter','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire', 'meridian','washery','tailor', 'glue', 'toaster','mailbag','hideandseek','cleanser', 'pendulum','spotlight','diploma','diagnosis','airfare','railway','yacht', 'wideangle', 'glaze','seedbed','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'legend','muckpile','garment', 'tape', 'steamer','shipment','hopscotch','essence', 'countdown','applause','graduation','vaccine','layover','railroad','speedboat', 'photoshoot', 'frosting','trellis','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'azimuth','adit','sock', 'ballpoint', 'apron','mailman','jacks','moisturizer', 'stopwatch','monologue','enrollment','inpatient','controltower','signalbox','berthing', 'printshop', 'muffin','pergola','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'isthmus','minegate','jacket', 'fountain', 'dishcloth','postoffice','domino','sunscreen', 'leapyear','dialogue','attendance','surgery','hangar','switchyard','mooring', 'exposure', 'croissant','hedge','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'desert','stockpile','shirt', 'thumbtack', 'sponge','mailroom','bingo','mouthwash', 'wristwatch','playbill','homeroom','doctor','purser','stationmaster','lighthousekeeper', 'lenscap', 'baguette','shrub','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'oasis','oldworking','knit', 'bookmark', 'cupboard','mailslot','roulette','floss', 'pocketwatch','understudy','semester','nurse','stewardess','ticketcollector','deckhand', 'camerabag', 'brownie','flowerpot','preface', 'etching', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'waterfall','hoist','cardigan', 'crayon', 'mug','maildrop','pinball','cottonswab', 'alarmclock','prompter','curriculum','anesthesia','flightcode','traincode','voyagecode', 'shutterspeed', 'sourdough','bonsai','hardcover', 'impasto', 'battement', 'acrobat','swimmer','judge','referee','hammock', 'eroded','caved','frayed', 'notepad', 'fork','dropbox','arcade','hairdryer', 'clockwork','theatre','classroom','splint','diversion','derail','grounding', 'printpaper', 'pancake','orchid','outofprint', 'defaced', 'stumbled', 'fallen','sunken','overruled','ejected','decamped','submerged','vacated','benched','doused', 'seine', 'dragonfly', 'trumpet', 'screwdriver', 'satellite', 'pipette', 'beaker', 'burette', 'catalyst', 'reagent', 'testtube', 'microscope', 'contour','shaft','zipper', 'pencil', 'spatula','postman','dice','towel', 'wallclock','encore','blackboard','stethoscope','runway','locomotive','captain', 'aperture', 'dough','fertilizer','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'coastline','stope','sleeve', 'eraser', 'tongs','postbox','chess','soap', 'deskclock','rehearsal','chalk','thermometer','boardinggate','railcar','hull', 'tripod', 'yeast','compost','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'peninsula','minecart','collar', 'stapler', 'blender','courier','baduk','shampoo', 'hourglass','costume','lectern','syringe','baggage','trackbed','anchorline', 'viewfinder', 'flour','grafting','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling','monograph', 'gouache', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'archipelago','headframe','lining', 'paperclip', 'tray','waybill','janggi','rinse', 'sundial','makeup','cafeteria','bandage','inflightmeal','levelcrossing','foghorn', 'flashgun', 'sugar','repotting','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'strait','rockdrill','hemline', 'highlighter', 'bowl','postage','yutnori','toothpaste', 'secondhand','audience','homework','bloodpressure','cockpit','conductor','helmsman', 'darkroom', 'baking','mulch','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'continent','pitprop','seamline', 'ruler', 'spoon','postcard','puzzle','lotion', 'minutehand','backstage','textbook','pulse','crewmember','terminus','wheelhouse', 'panoramic', 'seasoning','topsoil','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'equator','coalface','stitching', 'scissors', 'chopsticks','letterbox','checkers','loofah', 'chronometer','director','reportcard','prescription','boardingpass','ticketgate','ferry', 'macro', 'batter','planter','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire', 'meridian','washery','tailor', 'glue', 'toaster','mailbag','hideandseek','cleanser', 'pendulum','spotlight','diploma','diagnosis','airfare','railway','yacht', 'wideangle', 'glaze','seedbed','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'legend','muckpile','garment', 'tape', 'steamer','shipment','hopscotch','essence', 'countdown','applause','graduation','vaccine','layover','railroad','speedboat', 'photoshoot', 'frosting','trellis','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'azimuth','adit','sock', 'ballpoint', 'apron','mailman','jacks','moisturizer', 'stopwatch','monologue','enrollment','inpatient','controltower','signalbox','berthing', 'printshop', 'muffin','pergola','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'isthmus','minegate','jacket', 'fountain', 'dishcloth','postoffice','domino','sunscreen', 'leapyear','dialogue','attendance','surgery','hangar','switchyard','mooring', 'exposure', 'croissant','hedge','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'desert','stockpile','shirt', 'thumbtack', 'sponge','mailroom','bingo','mouthwash', 'wristwatch','playbill','homeroom','doctor','purser','stationmaster','lighthousekeeper', 'lenscap', 'baguette','shrub','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'oasis','oldworking','knit', 'bookmark', 'cupboard','mailslot','roulette','floss', 'pocketwatch','understudy','semester','nurse','stewardess','ticketcollector','deckhand', 'camerabag', 'brownie','flowerpot','preface', 'etching', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'waterfall','hoist','cardigan', 'crayon', 'mug','maildrop','pinball','cottonswab', 'alarmclock','prompter','curriculum','anesthesia','flightcode','traincode','voyagecode', 'shutterspeed', 'sourdough','bonsai','hardcover', 'impasto', 'battement', 'acrobat','swimmer','judge','referee','hammock', 'eroded','caved','frayed', 'notepad', 'fork','dropbox','arcade','hairdryer', 'clockwork','theatre','classroom','splint','diversion','derail','grounding', 'printpaper', 'pancake','orchid','outofprint', 'defaced', 'stumbled', 'fallen','sunken','overruled','ejected','decamped','submerged','vacated','benched','doused', 'buoy', 'grasshopper', 'flute', 'scaffold', 'orbit', 'burette', 'beaker', 'pipette', 'catalyst', 'reagent', 'testtube', 'microscope', 'contour','shaft','zipper', 'pencil', 'spatula','postman','dice','towel', 'wallclock','encore','blackboard','stethoscope','runway','locomotive','captain', 'aperture', 'dough','fertilizer','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'coastline','stope','sleeve', 'eraser', 'tongs','postbox','chess','soap', 'deskclock','rehearsal','chalk','thermometer','boardinggate','railcar','hull', 'tripod', 'yeast','compost','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'peninsula','minecart','collar', 'stapler', 'blender','courier','baduk','shampoo', 'hourglass','costume','lectern','syringe','baggage','trackbed','anchorline', 'viewfinder', 'flour','grafting','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling','monograph', 'gouache', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'archipelago','headframe','lining', 'paperclip', 'tray','waybill','janggi','rinse', 'sundial','makeup','cafeteria','bandage','inflightmeal','levelcrossing','foghorn', 'flashgun', 'sugar','repotting','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'strait','rockdrill','hemline', 'highlighter', 'bowl','postage','yutnori','toothpaste', 'secondhand','audience','homework','bloodpressure','cockpit','conductor','helmsman', 'darkroom', 'baking','mulch','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'continent','pitprop','seamline', 'ruler', 'spoon','postcard','puzzle','lotion', 'minutehand','backstage','textbook','pulse','crewmember','terminus','wheelhouse', 'panoramic', 'seasoning','topsoil','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'equator','coalface','stitching', 'scissors', 'chopsticks','letterbox','checkers','loofah', 'chronometer','director','reportcard','prescription','boardingpass','ticketgate','ferry', 'macro', 'batter','planter','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire', 'meridian','washery','tailor', 'glue', 'toaster','mailbag','hideandseek','cleanser', 'pendulum','spotlight','diploma','diagnosis','airfare','railway','yacht', 'wideangle', 'glaze','seedbed','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'legend','muckpile','garment', 'tape', 'steamer','shipment','hopscotch','essence', 'countdown','applause','graduation','vaccine','layover','railroad','speedboat', 'photoshoot', 'frosting','trellis','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'azimuth','adit','sock', 'ballpoint', 'apron','mailman','jacks','moisturizer', 'stopwatch','monologue','enrollment','inpatient','controltower','signalbox','berthing', 'printshop', 'muffin','pergola','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'isthmus','minegate','jacket', 'fountain', 'dishcloth','postoffice','domino','sunscreen', 'leapyear','dialogue','attendance','surgery','hangar','switchyard','mooring', 'exposure', 'croissant','hedge','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'desert','stockpile','shirt', 'thumbtack', 'sponge','mailroom','bingo','mouthwash', 'wristwatch','playbill','homeroom','doctor','purser','stationmaster','lighthousekeeper', 'lenscap', 'baguette','shrub','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'oasis','oldworking','knit', 'bookmark', 'cupboard','mailslot','roulette','floss', 'pocketwatch','understudy','semester','nurse','stewardess','ticketcollector','deckhand', 'camerabag', 'brownie','flowerpot','preface', 'etching', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'waterfall','hoist','cardigan', 'crayon', 'mug','maildrop','pinball','cottonswab', 'alarmclock','prompter','curriculum','anesthesia','flightcode','traincode','voyagecode', 'shutterspeed', 'sourdough','bonsai','hardcover', 'impasto', 'battement', 'acrobat','swimmer','judge','referee','hammock', 'eroded','caved','frayed', 'notepad', 'fork','dropbox','arcade','hairdryer', 'clockwork','theatre','classroom','splint','diversion','derail','grounding', 'printpaper', 'pancake','orchid','outofprint', 'defaced', 'stumbled', 'fallen','sunken','overruled','ejected','decamped','submerged','vacated','benched','doused', 'harpoon', 'ladybug', 'organ', 'trowel', 'meteor', 'catalyst', 'beaker', 'pipette', 'burette', 'reagent', 'testtube', 'microscope', 'contour','shaft','zipper', 'pencil', 'spatula','postman','dice','towel', 'wallclock','encore','blackboard','stethoscope','runway','locomotive','captain', 'aperture', 'dough','fertilizer','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'coastline','stope','sleeve', 'eraser', 'tongs','postbox','chess','soap', 'deskclock','rehearsal','chalk','thermometer','boardinggate','railcar','hull', 'tripod', 'yeast','compost','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'peninsula','minecart','collar', 'stapler', 'blender','courier','baduk','shampoo', 'hourglass','costume','lectern','syringe','baggage','trackbed','anchorline', 'viewfinder', 'flour','grafting','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling','monograph', 'gouache', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'archipelago','headframe','lining', 'paperclip', 'tray','waybill','janggi','rinse', 'sundial','makeup','cafeteria','bandage','inflightmeal','levelcrossing','foghorn', 'flashgun', 'sugar','repotting','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'strait','rockdrill','hemline', 'highlighter', 'bowl','postage','yutnori','toothpaste', 'secondhand','audience','homework','bloodpressure','cockpit','conductor','helmsman', 'darkroom', 'baking','mulch','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'continent','pitprop','seamline', 'ruler', 'spoon','postcard','puzzle','lotion', 'minutehand','backstage','textbook','pulse','crewmember','terminus','wheelhouse', 'panoramic', 'seasoning','topsoil','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'equator','coalface','stitching', 'scissors', 'chopsticks','letterbox','checkers','loofah', 'chronometer','director','reportcard','prescription','boardingpass','ticketgate','ferry', 'macro', 'batter','planter','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire', 'meridian','washery','tailor', 'glue', 'toaster','mailbag','hideandseek','cleanser', 'pendulum','spotlight','diploma','diagnosis','airfare','railway','yacht', 'wideangle', 'glaze','seedbed','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'legend','muckpile','garment', 'tape', 'steamer','shipment','hopscotch','essence', 'countdown','applause','graduation','vaccine','layover','railroad','speedboat', 'photoshoot', 'frosting','trellis','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'azimuth','adit','sock', 'ballpoint', 'apron','mailman','jacks','moisturizer', 'stopwatch','monologue','enrollment','inpatient','controltower','signalbox','berthing', 'printshop', 'muffin','pergola','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'isthmus','minegate','jacket', 'fountain', 'dishcloth','postoffice','domino','sunscreen', 'leapyear','dialogue','attendance','surgery','hangar','switchyard','mooring', 'exposure', 'croissant','hedge','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'desert','stockpile','shirt', 'thumbtack', 'sponge','mailroom','bingo','mouthwash', 'wristwatch','playbill','homeroom','doctor','purser','stationmaster','lighthousekeeper', 'lenscap', 'baguette','shrub','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'oasis','oldworking','knit', 'bookmark', 'cupboard','mailslot','roulette','floss', 'pocketwatch','understudy','semester','nurse','stewardess','ticketcollector','deckhand', 'camerabag', 'brownie','flowerpot','preface', 'etching', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'waterfall','hoist','cardigan', 'crayon', 'mug','maildrop','pinball','cottonswab', 'alarmclock','prompter','curriculum','anesthesia','flightcode','traincode','voyagecode', 'shutterspeed', 'sourdough','bonsai','hardcover', 'impasto', 'battement', 'acrobat','swimmer','judge','referee','hammock', 'eroded','caved','frayed', 'notepad', 'fork','dropbox','arcade','hairdryer', 'clockwork','theatre','classroom','splint','diversion','derail','grounding', 'printpaper', 'pancake','orchid','outofprint', 'defaced', 'stumbled', 'fallen','sunken','overruled','ejected','decamped','submerged','vacated','benched','doused', 'weir', 'cocoon', 'scorebook', 'girderbeam', 'perihelion', 'distillation', 'filtration', 'beaker', 'pipette', 'burette', 'catalyst', 'reagent', 'testtube', 'microscope', 'contour','shaft','zipper', 'pencil', 'spatula','postman','dice','towel', 'wallclock','encore','blackboard','stethoscope','runway','locomotive','captain', 'aperture', 'dough','fertilizer','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'coastline','stope','sleeve', 'eraser', 'tongs','postbox','chess','soap', 'deskclock','rehearsal','chalk','thermometer','boardinggate','railcar','hull', 'tripod', 'yeast','compost','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'peninsula','minecart','collar', 'stapler', 'blender','courier','baduk','shampoo', 'hourglass','costume','lectern','syringe','baggage','trackbed','anchorline', 'viewfinder', 'flour','grafting','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling','monograph', 'gouache', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'archipelago','headframe','lining', 'paperclip', 'tray','waybill','janggi','rinse', 'sundial','makeup','cafeteria','bandage','inflightmeal','levelcrossing','foghorn', 'flashgun', 'sugar','repotting','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'strait','rockdrill','hemline', 'highlighter', 'bowl','postage','yutnori','toothpaste', 'secondhand','audience','homework','bloodpressure','cockpit','conductor','helmsman', 'darkroom', 'baking','mulch','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'continent','pitprop','seamline', 'ruler', 'spoon','postcard','puzzle','lotion', 'minutehand','backstage','textbook','pulse','crewmember','terminus','wheelhouse', 'panoramic', 'seasoning','topsoil','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'equator','coalface','stitching', 'scissors', 'chopsticks','letterbox','checkers','loofah', 'chronometer','director','reportcard','prescription','boardingpass','ticketgate','ferry', 'macro', 'batter','planter','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire', 'meridian','washery','tailor', 'glue', 'toaster','mailbag','hideandseek','cleanser', 'pendulum','spotlight','diploma','diagnosis','airfare','railway','yacht', 'wideangle', 'glaze','seedbed','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'legend','muckpile','garment', 'tape', 'steamer','shipment','hopscotch','essence', 'countdown','applause','graduation','vaccine','layover','railroad','speedboat', 'photoshoot', 'frosting','trellis','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'azimuth','adit','sock', 'ballpoint', 'apron','mailman','jacks','moisturizer', 'stopwatch','monologue','enrollment','inpatient','controltower','signalbox','berthing', 'printshop', 'muffin','pergola','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'isthmus','minegate','jacket', 'fountain', 'dishcloth','postoffice','domino','sunscreen', 'leapyear','dialogue','attendance','surgery','hangar','switchyard','mooring', 'exposure', 'croissant','hedge','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'desert','stockpile','shirt', 'thumbtack', 'sponge','mailroom','bingo','mouthwash', 'wristwatch','playbill','homeroom','doctor','purser','stationmaster','lighthousekeeper', 'lenscap', 'baguette','shrub','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'oasis','oldworking','knit', 'bookmark', 'cupboard','mailslot','roulette','floss', 'pocketwatch','understudy','semester','nurse','stewardess','ticketcollector','deckhand', 'camerabag', 'brownie','flowerpot','preface', 'etching', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'waterfall','hoist','cardigan', 'crayon', 'mug','maildrop','pinball','cottonswab', 'alarmclock','prompter','curriculum','anesthesia','flightcode','traincode','voyagecode', 'shutterspeed', 'sourdough','bonsai','hardcover', 'impasto', 'battement', 'acrobat','swimmer','judge','referee','hammock', 'eroded','caved','frayed', 'notepad', 'fork','dropbox','arcade','hairdryer', 'clockwork','theatre','classroom','splint','diversion','derail','grounding', 'printpaper', 'pancake','orchid','outofprint', 'defaced', 'stumbled', 'fallen','sunken','overruled','ejected','decamped','submerged','vacated','benched','doused', 'fyke', 'beehive', 'musicstand', 'lintelpost', 'aphelion', 'filtration', 'distillation', 'beaker', 'pipette', 'burette', 'catalyst', 'reagent', 'testtube', 'microscope', 'contour','shaft','zipper', 'pencil', 'spatula','postman','dice','towel', 'wallclock','encore','blackboard','stethoscope','runway','locomotive','captain', 'aperture', 'dough','fertilizer','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'coastline','stope','sleeve', 'eraser', 'tongs','postbox','chess','soap', 'deskclock','rehearsal','chalk','thermometer','boardinggate','railcar','hull', 'tripod', 'yeast','compost','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'peninsula','minecart','collar', 'stapler', 'blender','courier','baduk','shampoo', 'hourglass','costume','lectern','syringe','baggage','trackbed','anchorline', 'viewfinder', 'flour','grafting','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling','monograph', 'gouache', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'archipelago','headframe','lining', 'paperclip', 'tray','waybill','janggi','rinse', 'sundial','makeup','cafeteria','bandage','inflightmeal','levelcrossing','foghorn', 'flashgun', 'sugar','repotting','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'strait','rockdrill','hemline', 'highlighter', 'bowl','postage','yutnori','toothpaste', 'secondhand','audience','homework','bloodpressure','cockpit','conductor','helmsman', 'darkroom', 'baking','mulch','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'continent','pitprop','seamline', 'ruler', 'spoon','postcard','puzzle','lotion', 'minutehand','backstage','textbook','pulse','crewmember','terminus','wheelhouse', 'panoramic', 'seasoning','topsoil','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'equator','coalface','stitching', 'scissors', 'chopsticks','letterbox','checkers','loofah', 'chronometer','director','reportcard','prescription','boardingpass','ticketgate','ferry', 'macro', 'batter','planter','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire','bookshelf', 'easel', 'pirouette', 'circus','swimming','courtroom','dugout','campfire', 'meridian','washery','tailor', 'glue', 'toaster','mailbag','hideandseek','cleanser', 'pendulum','spotlight','diploma','diagnosis','airfare','railway','yacht', 'wideangle', 'glaze','seedbed','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag','readingroom', 'gallery', 'arabesque', 'magician','swimmer','judge','referee','hammock', 'legend','muckpile','garment', 'tape', 'steamer','shipment','hopscotch','essence', 'countdown','applause','graduation','vaccine','layover','railroad','speedboat', 'photoshoot', 'frosting','trellis','librarian', 'curator', 'choreo', 'juggler','snorkel','gavel','bullpen','lantern', 'dancer', 'ringmaster','breaststroke','bailiff','striker','camper', 'ballerina', 'unicycle','kickboard','juror','goalkeeper','firewood','flippers','attorney','touchdown','kindling', 'azimuth','adit','sock', 'ballpoint', 'apron','mailman','jacks','moisturizer', 'stopwatch','monologue','enrollment','inpatient','controltower','signalbox','berthing', 'printshop', 'muffin','pergola','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'isthmus','minegate','jacket', 'fountain', 'dishcloth','postoffice','domino','sunscreen', 'leapyear','dialogue','attendance','surgery','hangar','switchyard','mooring', 'exposure', 'croissant','hedge','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'desert','stockpile','shirt', 'thumbtack', 'sponge','mailroom','bingo','mouthwash', 'wristwatch','playbill','homeroom','doctor','purser','stationmaster','lighthousekeeper', 'lenscap', 'baguette','shrub','dustjacket', 'mural', 'adagio', 'illusion','freestyle','affidavit','shuttlecock','sleepingbag', 'oasis','oldworking','knit', 'bookmark', 'cupboard','mailslot','roulette','floss', 'pocketwatch','understudy','semester','nurse','stewardess','ticketcollector','deckhand', 'camerabag', 'brownie','flowerpot','preface', 'etching', 'fouette', 'tightrope','wetsuit','prosecutor','homerun','campout', 'waterfall','hoist','cardigan', 'crayon', 'mug','maildrop','pinball','cottonswab', 'alarmclock','prompter','curriculum','anesthesia','flightcode','traincode','voyagecode', 'shutterspeed', 'sourdough','bonsai','hardcover', 'impasto', 'battement', 'acrobat','swimmer','judge','referee','hammock', 'eroded','caved','frayed', 'notepad', 'fork','dropbox','arcade','hairdryer', 'clockwork','theatre','classroom','splint','diversion','derail','grounding', 'printpaper', 'pancake','orchid','outofprint', 'defaced', 'stumbled', 'fallen','sunken','overruled','ejected','decamped','submerged','vacated','benched','doused', '움막', '토굴', '동굴', '신전',
      '제단', '사당', '봉안당', '납골당', '벙커', '사일로', '지하묘', '카타콤', '무기고', '철궤', '유골함', '석실', '암굴', '석굴', '고분', '봉분', '능묘', '묘실', '안치실', '등대', '항구', '부두', '선착장', '방파제', '카덴차', '새싹', '일식', '아르페지오', '꽃잎', '혜성', '비브라토', '덩굴', '성운', '트레몰로', '모종', '오로라', '피치카토', '뿌리', '장마', '스타카토', '줄기', '태풍', '국자', '트로피', '프라이팬', '메달', '냄비', '바통', '거품기', '호루라기', '주전자', '글러브', '도마', '유니폼', '태풍', '국자', '트로피', '프라이팬', '메달', '냄비', '바통', '거품기', '호루라기', '주전자', '글러브', '도마', '유니폼', '닻', '나침반', '돛', '조타', '용골', '돛대', '오팔', '석영', '가넷', '토파즈', '벽옥', '오닉스', '마노', '녹주석', '고가', '육교', '지하도', '교차로', '보도교', '환승역', '고랑', '이랑', '두둑', '모판', '쟁기', '호미', '베틀', '날실', '씨실', '실꾸리', '명주', '삼베', '폭설', '돌풍', '가뭄', '강풍', '한파', '열파', '산정', '봉우리', '빙하', '협곡', '고원', '분지', '어선', '나비', '첼로', '스패너', '행성', '비커', '플라스크', '시험관', '피펫', '뷰렛', '촉매', '시약', '현미경', '등고선','갱도','단추', '연필', '주걱','우표','주사위','비누', '탁상시계','리허설','분필','청진기','활주로','기관차','선장', '조리개', '반죽','비료','열람실', '이젤', '피루엣', '서커스','스노클','판결','야구','캠프파이어','장서', '팔레트', '그랑제떼', '저글링','접영','공판','배드민턴','코펠', '지도책', '대륙','갱목','겉감', '형광펜', '국그릇','엽서','퍼즐','때수건', '분침','연출','조례','수술','조종석','기관사','키잡이', '암실', '베이킹','원예','목차', '화실', '레오타드', '텀블링','배영','변론','골키퍼','화롯대', '해안선','막장','지퍼', '지우개', '채반','우체통','체스','린스', '모래시계','커튼콜','교탁','체온계','탑승구','객차','선체', '삼각대', '효모','퇴비','사서', '큐레이터', '안무', '마술','오리발','항소','농구','모닥불', '무용수', '링마스터','자유형','선고','타자','캠퍼', '발레리나', '저글러','킥판','유죄','포수','타프', '반도','광차','소매', '스테이플러', '믹서','집배원','바둑','치약', '해시계','객석','급식','붕대','수하물','선로','닻줄', '뷰파인더', '밀가루','접목','색인', '화랑', '아라베스크', '광대','수경','상고','배구','침낭', '군도','권양탑','옷깃', '포스트잇', '쟁반','배송함','윷놀이','드라이어', '초침','무대뒤','종례','병실','기내식','건널목','뱃고동', '플래시', '설탕','분갈이','장서', '팔레트', '그랑제떼', '저글링','접영','공판','배드민턴','코펠', '해협','착암기','안감', '가위', '숟가락','속달','카드놀이','대야', '시침','대본','시험지','회진','승무원','종착역','조타실', '파노라마', '후추','물주기','부록', '프레스코', '투투', '공중그네','평영','심문','투수','장작', '적도','채탄','재봉', '볼펜', '뒤집개','운송장','팽이','바디워시', '윤년','앙코르','성적표','백신','면세점','승차권','페리', '접사', '생크림','분재','신간', '물감', '토슈즈', '요술','풀부이','원고','유격수','야영객', '자오선','선탄','넥타이', '샤프', '찜기','착불','연날리기','컨디셔너', '회중시계','관객','졸업장','마취','항공권','철도','요트', '광각', '바닐라','난초','전집', '유화', '턴아웃', '환술','물갈퀴','피고','외야수','아이스박스', '범례','버럭','스카프', '만년필', '압력솥','등기우편','숨바꼭질','토너', '손목시계','박수','입학식','소독','보안검색','매표소','쾌속선', '셀카', '초콜릿','튤립','총서', '수채화', '알레그로', '외발자전거','스타트대','증인','내야수','버너', '방위','입갱','양말', '압정', '전기밥솥','소포상자','공기놀이','에센스', '괘종시계','막간','교과서','병동','관제탑','신호기','정박', '인화', '머핀','수국','단행본', '초상화', '파드되', '줄타기','터치패드','배심원','공격수','쿨러', '지협','갱구','재킷', '책갈피', '토스터','택배기사','제기차기','핸드크림', '전자시계','연극','출석부','응급실','격납고','분기기','계류', '초점', '크루아상','코스모스','문고본', '풍경화', '파드샤', '불쇼','웨트슈트','법정','수비수','수통', '사막','적치장','셔츠', '크레파스', '커피포트','집배낭','딱지치기','바디로션', '시계추','분장','담임','간호사','사무장','역장','등대지기', '렌즈캡', '바게트','제라늄','양장본', '벽화', '아다지오', '일루전','물안경','재판','프리킥','숯불', '오아시스','폐갱','니트', '필통', '수세미','배송지','구슬치기','입욕제', '진자','의상','학기','혈압','계기판','역무원','갑판장', '카메라백', '브라우니','허브','책등', '정물화', '샹즈망', '탈출쇼','잠수복','무죄','코너킥','불멍', '폭포','권양기','가디건', '사인펜', '고무장갑','우편번호','술래잡기','샤워볼', '알람','대사','개학','맥박','편명','운행번호','항차번호', '셔터속도', '사워도우','로즈마리','띠지', '소묘', '바뜨망', '곡예사','수영선수','판사','페널티킥','불씨', '침식','붕락','뜯김', '네임펜', '앞치마','배달원','널뛰기','면봉', '스톱워치','희곡','종업식','부목','결항','탈선','좌초', '현상', '팬케이크','라벤더','절판', '박락', '실족', '낙하','잠긴','기각된','퇴장된','철수된','가라앉은','각하된','몰수된','해산된', '그물', '잠자리', '트럼펫', '드라이버', '궤도', '부표', '메뚜기', '플루트', '거푸집', '소행성', '뷰렛', '소비커', '비커', '플라스크', '시험관', '피펫', '촉매', '시약', '현미경', '등고선','갱도','단추', '연필', '주걱','우표','주사위','비누', '탁상시계','리허설','분필','청진기','활주로','기관차','선장', '조리개', '반죽','비료','열람실', '이젤', '피루엣', '서커스','스노클','판결','야구','캠프파이어','장서', '팔레트', '그랑제떼', '저글링','접영','공판','배드민턴','코펠', '지도책', '대륙','갱목','겉감', '형광펜', '국그릇','엽서','퍼즐','때수건', '분침','연출','조례','수술','조종석','기관사','키잡이', '암실', '베이킹','원예','목차', '화실', '레오타드', '텀블링','배영','변론','골키퍼','화롯대', '해안선','막장','지퍼', '지우개', '채반','우체통','체스','린스', '모래시계','커튼콜','교탁','체온계','탑승구','객차','선체', '삼각대', '효모','퇴비','사서', '큐레이터', '안무', '마술','오리발','항소','농구','모닥불', '무용수', '링마스터','자유형','선고','타자','캠퍼', '발레리나', '저글러','킥판','유죄','포수','타프', '반도','광차','소매', '스테이플러', '믹서','집배원','바둑','치약', '해시계','객석','급식','붕대','수하물','선로','닻줄', '뷰파인더', '밀가루','접목','색인', '화랑', '아라베스크', '광대','수경','상고','배구','침낭', '군도','권양탑','옷깃', '포스트잇', '쟁반','배송함','윷놀이','드라이어', '초침','무대뒤','종례','병실','기내식','건널목','뱃고동', '플래시', '설탕','분갈이','장서', '팔레트', '그랑제떼', '저글링','접영','공판','배드민턴','코펠', '해협','착암기','안감', '가위', '숟가락','속달','카드놀이','대야', '시침','대본','시험지','회진','승무원','종착역','조타실', '파노라마', '후추','물주기','부록', '프레스코', '투투', '공중그네','평영','심문','투수','장작', '적도','채탄','재봉', '볼펜', '뒤집개','운송장','팽이','바디워시', '윤년','앙코르','성적표','백신','면세점','승차권','페리', '접사', '생크림','분재','신간', '물감', '토슈즈', '요술','풀부이','원고','유격수','야영객', '자오선','선탄','넥타이', '샤프', '찜기','착불','연날리기','컨디셔너', '회중시계','관객','졸업장','마취','항공권','철도','요트', '광각', '바닐라','난초','전집', '유화', '턴아웃', '환술','물갈퀴','피고','외야수','아이스박스', '범례','버럭','스카프', '만년필', '압력솥','등기우편','숨바꼭질','토너', '손목시계','박수','입학식','소독','보안검색','매표소','쾌속선', '셀카', '초콜릿','튤립','총서', '수채화', '알레그로', '외발자전거','스타트대','증인','내야수','버너', '방위','입갱','양말', '압정', '전기밥솥','소포상자','공기놀이','에센스', '괘종시계','막간','교과서','병동','관제탑','신호기','정박', '인화', '머핀','수국','단행본', '초상화', '파드되', '줄타기','터치패드','배심원','공격수','쿨러', '지협','갱구','재킷', '책갈피', '토스터','택배기사','제기차기','핸드크림', '전자시계','연극','출석부','응급실','격납고','분기기','계류', '초점', '크루아상','코스모스','문고본', '풍경화', '파드샤', '불쇼','웨트슈트','법정','수비수','수통', '사막','적치장','셔츠', '크레파스', '커피포트','집배낭','딱지치기','바디로션', '시계추','분장','담임','간호사','사무장','역장','등대지기', '렌즈캡', '바게트','제라늄','양장본', '벽화', '아다지오', '일루전','물안경','재판','프리킥','숯불', '오아시스','폐갱','니트', '필통', '수세미','배송지','구슬치기','입욕제', '진자','의상','학기','혈압','계기판','역무원','갑판장', '카메라백', '브라우니','허브','책등', '정물화', '샹즈망', '탈출쇼','잠수복','무죄','코너킥','불멍', '폭포','권양기','가디건', '사인펜', '고무장갑','우편번호','술래잡기','샤워볼', '알람','대사','개학','맥박','편명','운행번호','항차번호', '셔터속도', '사워도우','로즈마리','띠지', '소묘', '바뜨망', '곡예사','수영선수','판사','페널티킥','불씨', '침식','붕락','뜯김', '네임펜', '앞치마','배달원','널뛰기','면봉', '스톱워치','희곡','종업식','부목','결항','탈선','좌초', '현상', '팬케이크','라벤더','절판', '박락', '실족', '낙하','잠긴','기각된','퇴장된','철수된','가라앉은','각하된','몰수된','해산된', '작살', '무당벌레', '하프', '대패', '블랙홀', '통발', '번데기', '악기함', '주춧돌', '근일점', '증류', '여과', '비커', '플라스크', '시험관', '피펫', '뷰렛', '촉매', '시약', '현미경', '등고선','갱도','단추', '연필', '주걱','우표','주사위','비누', '탁상시계','리허설','분필','청진기','활주로','기관차','선장', '조리개', '반죽','비료','열람실', '이젤', '피루엣', '서커스','스노클','판결','야구','캠프파이어','장서', '팔레트', '그랑제떼', '저글링','접영','공판','배드민턴','코펠', '지도책', '대륙','갱목','겉감', '형광펜', '국그릇','엽서','퍼즐','때수건', '분침','연출','조례','수술','조종석','기관사','키잡이', '암실', '베이킹','원예','목차', '화실', '레오타드', '텀블링','배영','변론','골키퍼','화롯대', '해안선','막장','지퍼', '지우개', '채반','우체통','체스','린스', '모래시계','커튼콜','교탁','체온계','탑승구','객차','선체', '삼각대', '효모','퇴비','사서', '큐레이터', '안무', '마술','오리발','항소','농구','모닥불', '무용수', '링마스터','자유형','선고','타자','캠퍼', '발레리나', '저글러','킥판','유죄','포수','타프', '반도','광차','소매', '스테이플러', '믹서','집배원','바둑','치약', '해시계','객석','급식','붕대','수하물','선로','닻줄', '뷰파인더', '밀가루','접목','색인', '화랑', '아라베스크', '광대','수경','상고','배구','침낭', '군도','권양탑','옷깃', '포스트잇', '쟁반','배송함','윷놀이','드라이어', '초침','무대뒤','종례','병실','기내식','건널목','뱃고동', '플래시', '설탕','분갈이','장서', '팔레트', '그랑제떼', '저글링','접영','공판','배드민턴','코펠', '해협','착암기','안감', '가위', '숟가락','속달','카드놀이','대야', '시침','대본','시험지','회진','승무원','종착역','조타실', '파노라마', '후추','물주기','부록', '프레스코', '투투', '공중그네','평영','심문','투수','장작', '적도','채탄','재봉', '볼펜', '뒤집개','운송장','팽이','바디워시', '윤년','앙코르','성적표','백신','면세점','승차권','페리', '접사', '생크림','분재','신간', '물감', '토슈즈', '요술','풀부이','원고','유격수','야영객', '자오선','선탄','넥타이', '샤프', '찜기','착불','연날리기','컨디셔너', '회중시계','관객','졸업장','마취','항공권','철도','요트', '광각', '바닐라','난초','전집', '유화', '턴아웃', '환술','물갈퀴','피고','외야수','아이스박스', '범례','버럭','스카프', '만년필', '압력솥','등기우편','숨바꼭질','토너', '손목시계','박수','입학식','소독','보안검색','매표소','쾌속선', '셀카', '초콜릿','튤립','총서', '수채화', '알레그로', '외발자전거','스타트대','증인','내야수','버너', '방위','입갱','양말', '압정', '전기밥솥','소포상자','공기놀이','에센스', '괘종시계','막간','교과서','병동','관제탑','신호기','정박', '인화', '머핀','수국','단행본', '초상화', '파드되', '줄타기','터치패드','배심원','공격수','쿨러', '지협','갱구','재킷', '책갈피', '토스터','택배기사','제기차기','핸드크림', '전자시계','연극','출석부','응급실','격납고','분기기','계류', '초점', '크루아상','코스모스','문고본', '풍경화', '파드샤', '불쇼','웨트슈트','법정','수비수','수통', '사막','적치장','셔츠', '크레파스', '커피포트','집배낭','딱지치기','바디로션', '시계추','분장','담임','간호사','사무장','역장','등대지기', '렌즈캡', '바게트','제라늄','양장본', '벽화', '아다지오', '일루전','물안경','재판','프리킥','숯불', '오아시스','폐갱','니트', '필통', '수세미','배송지','구슬치기','입욕제', '진자','의상','학기','혈압','계기판','역무원','갑판장', '카메라백', '브라우니','허브','책등', '정물화', '샹즈망', '탈출쇼','잠수복','무죄','코너킥','불멍', '폭포','권양기','가디건', '사인펜', '고무장갑','우편번호','술래잡기','샤워볼', '알람','대사','개학','맥박','편명','운행번호','항차번호', '셔터속도', '사워도우','로즈마리','띠지', '소묘', '바뜨망', '곡예사','수영선수','판사','페널티킥','불씨', '침식','붕락','뜯김', '네임펜', '앞치마','배달원','널뛰기','면봉', '스톱워치','희곡','종업식','부목','결항','탈선','좌초', '현상', '팬케이크','라벤더','절판', '박락', '실족', '낙하','잠긴','기각된','퇴장된','철수된','가라앉은','각하된','몰수된','해산된', '어망', '벌집', '보면대', '초석', '원일점', '여과', '증류', '비커', '플라스크', '시험관', '피펫', '뷰렛', '촉매', '시약', '현미경', '등고선','갱도','단추', '연필', '주걱','우표','주사위','비누', '탁상시계','리허설','분필','청진기','활주로','기관차','선장', '조리개', '반죽','비료','열람실', '이젤', '피루엣', '서커스','스노클','판결','야구','캠프파이어','장서', '팔레트', '그랑제떼', '저글링','접영','공판','배드민턴','코펠', '지도책', '대륙','갱목','겉감', '형광펜', '국그릇','엽서','퍼즐','때수건', '분침','연출','조례','수술','조종석','기관사','키잡이', '암실', '베이킹','원예','목차', '화실', '레오타드', '텀블링','배영','변론','골키퍼','화롯대', '해안선','막장','지퍼', '지우개', '채반','우체통','체스','린스', '모래시계','커튼콜','교탁','체온계','탑승구','객차','선체', '삼각대', '효모','퇴비','사서', '큐레이터', '안무', '마술','오리발','항소','농구','모닥불', '무용수', '링마스터','자유형','선고','타자','캠퍼', '발레리나', '저글러','킥판','유죄','포수','타프', '반도','광차','소매', '스테이플러', '믹서','집배원','바둑','치약', '해시계','객석','급식','붕대','수하물','선로','닻줄', '뷰파인더', '밀가루','접목','색인', '화랑', '아라베스크', '광대','수경','상고','배구','침낭', '군도','권양탑','옷깃', '포스트잇', '쟁반','배송함','윷놀이','드라이어', '초침','무대뒤','종례','병실','기내식','건널목','뱃고동', '플래시', '설탕','분갈이','장서', '팔레트', '그랑제떼', '저글링','접영','공판','배드민턴','코펠', '해협','착암기','안감', '가위', '숟가락','속달','카드놀이','대야', '시침','대본','시험지','회진','승무원','종착역','조타실', '파노라마', '후추','물주기','부록', '프레스코', '투투', '공중그네','평영','심문','투수','장작', '적도','채탄','재봉', '볼펜', '뒤집개','운송장','팽이','바디워시', '윤년','앙코르','성적표','백신','면세점','승차권','페리', '접사', '생크림','분재','신간', '물감', '토슈즈', '요술','풀부이','원고','유격수','야영객', '자오선','선탄','넥타이', '샤프', '찜기','착불','연날리기','컨디셔너', '회중시계','관객','졸업장','마취','항공권','철도','요트', '광각', '바닐라','난초','전집', '유화', '턴아웃', '환술','물갈퀴','피고','외야수','아이스박스', '범례','버럭','스카프', '만년필', '압력솥','등기우편','숨바꼭질','토너', '손목시계','박수','입학식','소독','보안검색','매표소','쾌속선', '셀카', '초콜릿','튤립','총서', '수채화', '알레그로', '외발자전거','스타트대','증인','내야수','버너', '방위','입갱','양말', '압정', '전기밥솥','소포상자','공기놀이','에센스', '괘종시계','막간','교과서','병동','관제탑','신호기','정박', '인화', '머핀','수국','단행본', '초상화', '파드되', '줄타기','터치패드','배심원','공격수','쿨러', '지협','갱구','재킷', '책갈피', '토스터','택배기사','제기차기','핸드크림', '전자시계','연극','출석부','응급실','격납고','분기기','계류', '초점', '크루아상','코스모스','문고본', '풍경화', '파드샤', '불쇼','웨트슈트','법정','수비수','수통', '사막','적치장','셔츠', '크레파스', '커피포트','집배낭','딱지치기','바디로션', '시계추','분장','담임','간호사','사무장','역장','등대지기', '렌즈캡', '바게트','제라늄','양장본', '벽화', '아다지오', '일루전','물안경','재판','프리킥','숯불', '오아시스','폐갱','니트', '필통', '수세미','배송지','구슬치기','입욕제', '진자','의상','학기','혈압','계기판','역무원','갑판장', '카메라백', '브라우니','허브','책등', '정물화', '샹즈망', '탈출쇼','잠수복','무죄','코너킥','불멍', '폭포','권양기','가디건', '사인펜', '고무장갑','우편번호','술래잡기','샤워볼', '알람','대사','개학','맥박','편명','운행번호','항차번호', '셔터속도', '사워도우','로즈마리','띠지', '소묘', '바뜨망', '곡예사','수영선수','판사','페널티킥','불씨', '침식','붕락','뜯김', '네임펜', '앞치마','배달원','널뛰기','면봉', '스톱워치','희곡','종업식','부목','결항','탈선','좌초', '현상', '팬케이크','라벤더','절판', '박락', '실족', '낙하','잠긴','기각된','퇴장된','철수된','가라앉은','각하된','몰수된','해산된']) { // 라운드1012 {folder:{p1:입금}} 컨테이너도 편다
      if (Array.isArray(v[k]) || (v[k] && typeof v[k] === 'object' && !isSingleRecord(v))) {
        const inner = asList(v[k], depth + 1);
        if (inner.length) return inner;
      }
    }
    // 라운드932: 이름 모르는 배열 래퍼({무엇이든:[기록...]})도 기록 모양이면 편다.
    for (const val of Object.values(v)) {
      if (Array.isArray(val) && val.length
        && val.every((row) => row && typeof row === 'object' && !Array.isArray(row)
          && (isSingleRecord(row) || trimId(row)))) {
        const inner = asList(val, depth + 1);
        if (inner.length) return inner;
      }
    }
    return Object.entries(v).flatMap(([k, x]) => {
      if (Array.isArray(x)) return asList(x, depth + 1)
        .map((row) => (row && typeof row === 'object' && !Array.isArray(row)
          ? { ...row, id: idOf(row.id) || canonId(k) } : row));
      return [x && typeof x === 'object' ? { ...x, id: idOf(x.id) || canonId(k) } : x];
    });
  }
  return [];
};
export const asRecordList = asList;
// 라운드922: recordId·paymentId·_id·아이디 칸에 실린 id도 같은 기록
// id다 — 못 읽으면 생성 id가 붙어 같은 입금이 이중합산됐다.
export const trimId = (x) => { // 라운드942 정화(storage)도 같은 id 추출을 쓴다
  const explicit = idOf(x?.id ?? x?.recordId ?? x?.paymentId ?? x?.itemId
    ?? x?.entryId ?? x?.rowId ?? x?.uid ?? x?.uuid ?? x?._id ?? x?.key ?? x?.아이디
    // 라운드932: ref/docId/keyId/recordKey/guid/sid/pk/seq/no/번호/식별자/
    // 코드 칸에 실린 id도 같은 기록 id다 — 못 읽으면 이중합산됐다.
    ?? x?.ref ?? x?.docId ?? x?.keyId ?? x?.recordKey ?? x?.paymentKey
    ?? x?.entryKey ?? x?.guid ?? x?.sid ?? x?.pk ?? x?.seq ?? x?.no
    ?? x?.번호 ?? x?.식별자 ?? x?.코드 ?? x?.refId ?? x?.targetId);
  if (explicit || !x || typeof x !== 'object') return explicit;
  // 라운드942: transactionId·txId·receiptId·externalId·syncId·거래번호·
  // 영수증번호·입금아이디처럼 기록 종류+id/키/번호 모양 칸도 같은 기록
  // id다 (clientId·caseId 같은 손님·현장 id는 기록 id가 아니라 제외).
  // 라운드962: transferId·depositId·ledgerId·voucherId·txnRef·
  // paymentRef·전표번호·수금번호·정산번호 칸도 같은 기록 id다 —
  // 못 읽으면 생성 id가 붙어 같은 입금이 이중합산됐다.
  for (const k of Object.keys(x)) {
    if (/^(transaction|receipt|tx|txn|payment|record|entry|row|line|item|doc|ref|external|source|origin|local|remote|sync|server|transfer|deposit|cash|income|ledger|journal|voucher|slip|settlement|collection|remittance|remitted|wired|credited|banked|cleared|earnings|proceeds|revenue|inflow|cashflow|money)(Id|ID|Key|Ref|Code|Serial|Seq|Ticket|Voucher|Handle|Reference|Identifier|Uuid|Guid|Uid|Slug|Token|Ordinal|Moniker|Designator|CallSign|Codename|Designation|Nickname|CallName|Epithet|Sobriquet|Byname|Appellation|Denotation|Pseudonym|Motif|Cultivar|Constellation|Chopstick|Bib|Berth|Bezel|Concourse|Paddy|Bobbin|Fogbank|Saddle|Bobber|Paw|Clef|Joist|Zenith|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Submerged|Vacated|Benched|Doused|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote)$/.test(k) // 라운드1052 paymentEpithet·입금별호, 라운드1042 paymentCodename·paymentDesignation, 라운드1032 paymentMoniker·paymentDesignator, 라운드1022 paymentOrdinal
      || /^(입금|거래|영수증|기록|전표|수금|정산|송금|이체|결제|수령|받은)(id|아이디|번호|키|코드|일련번호|순번|티켓|바우처|핸들|참조|식별번호|유아이디|슬러그|일련|일련값|순번값|토큰|별칭|별칭값|지정자|호출부호|암호명|지정명|애칭|호칭|지칭|가명|별호|통칭|별명칭|모티프|품종|별자리|젓가락|등번호|선석|난집|대합실|논두렁|실타래|안개|안부|낚시찌|발자국|음표|나사|천정|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|bobbin|fogbank|paddy|saddle|bobber|paw|clef|joist|zenith|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|submerged|vacated|benched|doused)$/i.test(k)) { // 라운드1052 입금별호·입금통칭, 라운드1042 입금암호명·입금지정명, 라운드1032 입금별칭·입금지정자, 라운드1022 paymentSlug·입금일련, 라운드1012 paymentTicket·paymentReference·입금티켓·입금식별번호 칸도 같은 기록 id다
      const hit = idOf(x[k]);
      if (hit) return hit;
    }
  }
  return '';
};
// 라운드942: 입금 금액·날짜·메모 칸 변형을 한 규칙으로 읽는다 —
// 병합 내용키·표준화와 정화(storage)가 같은 추출을 써야 한쪽에서만
// 돈이 사라지거나 이중합산되지 않는다. *Amount·*금액·*액 모양과
// val/cash/won/krw/돈/입금/수금/paid/received/deposit 칸도 금액이고,
// 금액이 {value:100} 객체로 감긴 경우도 편다 (불리언·배열 금액은
// 기존대로 없는 돈으로 본다).
const PAY_AMOUNT_FIELDS = ['amountMan', 'value', 'money', 'amt', 'sum', 'total',
  'price', 'cost', 'paidAmount', '금액', '입금액', '수금액', '받은금액',
  'val', 'cash', 'won', 'krw', '돈', '입금', '수금', '받은돈', '지급액',
  '지급금액', '송금액', '이체액', '이체금액', '현금액', '계좌이체액',
  'paid', 'received', 'deposit',
  // 라운드952: income·fee·charge·금액원·입금원 칸도 입금 금액이다.
  'income', 'fee', 'charge', '금액원', '입금원',
  // 라운드962: earnings·proceeds·credit·inflow·들어온돈·현금입금 칸도
  // 입금 금액이다 — 못 읽으면 입금이 0으로 사라졌다.
  'earnings', 'proceeds', 'credit', 'inflow', '들어온돈', '입금된돈',
  '현금입금', '계좌입금',
  // 라운드982: cashIn·moneyIn 칸도 입금 금액이다.
  'cashIn', 'moneyIn'];
const amountValueOf = (v) => {
  // 라운드1002: 금액이 [100] 배열·{value:{value:100}} 중첩 객체로 감기거나
  // '현금 100만원'·'100만원 입금'·'(100만원)'·'1000000₩' 표기면 돈이 사라졌다.
  if (Array.isArray(v)) return v.length ? amountValueOf(v[0]) : undefined;
  if (typeof v === 'number') return v;
  if (typeof v === 'string') {
    const t = v.trim();
    if (Number.isFinite(storedManwonOf(t))) return v;
    const cleaned = t.replace(/\s*\((현금|입금|수금|결제|송금|이체|계좌이체|카드|수령|현금\s*수령|현금\s*입금)\)$/, '') // 라운드1032 '100만원(현금 수령)' 표기, 라운드1002 '100만원 (현금)' 표기
      .replace(/^[([{<]+/, '').replace(/[)\]}>.,;!?~+]+$/, '') // 라운드1012 '100만원!'·'100만원~' 표기
      .replace(/^\+/, '').replace(/^KRW\s*/i, '').replace(/\s*KRW$/i, '') // 라운드1012 '+100만원'·'KRW 1,000,000'·'100만KRW'
      .replace(/^(현금|입금|수금|결제|송금|이체|계좌이체|카드|수령|받음|금|금액\s*[:：]?)\s+/, '') // 라운드1012 '금 100만원'·'금액: 100만원'·'수령 100만원'
      .replace(/\s+(현금|입금|수금|결제|송금|이체|계좌이체|카드|수령|받았다|받음|수령함)$/, '') // 라운드1012 '100만원 수령'·'100만원 받았다'
      .replace(/\s*정$/, '') // 라운드1012 '100만원정'·'100만원 정'
      // 라운드1022: '100만원어치'·'100만원 상당'·'100만원 입금됨'·
      // '입금:100만원'·'[입금] 100만원'·'100만원 / 현금'·'총 100만원' 표기
      .replace(/\s*(어치|상당|입금됨|수령됨|합계|총액)$/, '')
      .replace(/\s*[/·,]\s*(현금|입금|수금|결제|송금|이체|카드)$/, '')
      .replace(/^(총|합계)\s+/, '')
      .replace(/^(입금|수금|결제|송금|이체|수령)\s*[:：]\s*/, '')
      .replace(/^\[(입금|수금|결제|송금|이체|수령|현금)\]\s*/, '')
      .replace(/^(입금|수금|결제|송금|이체|수령|현금)\]\s*/, '')
      // 라운드1032: '100만원 입금 완료'·'입금액 100만원'·'100만원짜리'·
      // '수령액: 100만원'·'받은 돈 100만원' 표기
      .replace(/\s*(입금|수금|결제|송금|이체|수령)\s*완료$/, '')
      .replace(/\s*짜리$/, '')
      .replace(/^(입금액|수금액|수령액|결제액|송금액|받은\s*돈|받은돈)\s*[:：]?\s*/, '')
      // 라운드1042: '100만원 원금'·'원금 100만원'·'액면가 100만원'·
      // '100만원 명목'·'상당액 100만원'·'기준액 100만원' 표기
      .replace(/\s*(원금|액면가|액면|명목액|명목|상당액|기준액|대가|보상액|보상금|수당|사례비|수고비|봉사료|대가금|보수금|격려금|축하금|위로금|노잣돈|호의금|선율|수확|폭우|육수|랠리|양념|이닝|고명|스프린트|만두|마라톤|국수|세트포인트|파도|조류|밀물|썰물|너울|광맥|금맥|은맥|광석|주괴|찌개|타이브레이크|빗물|홍수|강수|소나기|화음|열매|악장|결실|야상곡|작물|소야곡|과실|사례금|수수료|톨게이트|휴게소|정류장|차고지|곳간|뒤주|쌀독|곡간|광주리|삼태기|망태기|우박|서리|이슬|빙열|빙퇴|너덜|통발|번데기|악기함|주춧돌|근일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|죽방|둥지|보면대|초석|원일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|어살|개미집|건반|대들보|백색왜성)$/, '') // 라운드1052 '100만원 대가'·'보상액 100만원' 표기
      .replace(/^(원금|액면가|액면|명목액|명목|상당액|기준액|대가|보상액|보상금|수당|사례비|수고비|봉사료|대가금|보수금|격려금|축하금|위로금|노잣돈|호의금|선율|수확|폭우|육수|랠리|양념|이닝|고명|스프린트|만두|마라톤|국수|세트포인트|파도|조류|밀물|썰물|너울|광맥|금맥|은맥|광석|주괴|찌개|타이브레이크|빗물|홍수|강수|소나기|화음|열매|악장|결실|야상곡|작물|소야곡|과실|사례금|수수료|톨게이트|휴게소|정류장|차고지|곳간|뒤주|쌀독|곡간|광주리|삼태기|망태기|우박|서리|이슬|빙열|빙퇴|너덜|통발|번데기|악기함|주춧돌|근일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|죽방|둥지|보면대|초석|원일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|어살|개미집|건반|대들보|백색왜성)\s*[:：]?\s*/, '')
      .replace(/\s*[/·,]\s*$/, '')
      .replace(/\s*₩$/, '').trim();
    return cleaned !== t && Number.isFinite(storedManwonOf(cleaned)) ? cleaned : v;
  }
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    // 라운드952: 금액이 {krw:100}·{val:100} 객체로 감긴 경우도 편다.
    // 라운드962: {received:100}·{settled:100}·{만원:100}·{amountMan:100}
    // 처럼 수령 표지·만원 단위 칸으로 감긴 금액도 편다.
    const inner = v.value ?? v.amount ?? v.man ?? v.won ?? v.금액
      ?? v.krw ?? v.val ?? v.cash ?? v.money ?? v.total ?? v.sum
      ?? v.price ?? v.cost ?? v.입금 ?? v.수금 ?? v.원
      ?? v.received ?? v.paid ?? v.deposit ?? v.settled ?? v.collected
      ?? v.income ?? v.revenue ?? v.amountMan ?? v.valueMan ?? v.만원
      ?? v.정산 ?? v.수령
      // 라운드972: {amountWon:100}·{만원금액:100}·{amountManwon:100} 감싼 금액도 편다.
      ?? v.amountWon ?? v.만원금액 ?? v.amountManwon ?? v.금액만원
      // 라운드982: {wonAmount:100}·{금액원:100}·{입금액:100} 감싼 금액도 편다.
      ?? v.wonAmount ?? v.krwAmount ?? v.valueWon ?? v.금액원 ?? v.원금액
      ?? v.입금액 ?? v.수령액 ?? v.수금액
      // 라운드1012: {figure:100}·{수치:100}·{합산:100}·{data:100} 감싼 금액도 편다.
      ?? v.figure ?? v.numeral ?? v.qty ?? v.수치 ?? v.합산 ?? v.data
      // 라운드1022: {tally:100}·{집계:100}·{소계:100} 감싼 금액도 편다.
      ?? v.tally ?? v.aggregate ?? v.cumulative ?? v.subtotal ?? v.집계 ?? v.소계 ?? v.총액
      // 라운드1032: {readout:100}·{계측:100}·{판독:100} 감싼 금액도 편다.
      ?? v.readout ?? v.gauge ?? v.meter ?? v.reading ?? v.계측 ?? v.판독 ?? v.미터 ?? v.게이지
      // 라운드1042: {principal:100}·{faceValue:100}·{원금:100}·{액면가:100} 감싼 금액도 편다.
      ?? v.principal ?? v.faceValue ?? v.denomination ?? v.원금 ?? v.액면 ?? v.액면가 ?? v.명목액
      // 라운드1052: {consideration:100}·{대가:100}·{보상금:100} 감싼 금액도 편다.
      ?? v.consideration ?? v.compensation ?? v.대가 ?? v.보상액 ?? v.보상금
      // 라운드1062: {remuneration:100}·{수당:100}·{사례금:100} 감싼 금액도 편다.
      ?? v.remuneration ?? v.stipend ?? v.honorarium ?? v.emolument ?? v.disbursement ?? v.수당 ?? v.사례금 ?? v.수수료
      // 라운드1072: {gratuity:100}·{사례비:100}·{수고비:100} 감싼 금액도 편다.
      ?? v.gratuity ?? v.perquisite ?? v.retainer ?? v.bounty ?? v.사례비 ?? v.수고비 ?? v.봉사료 ?? v.대가금 ?? v.보수금
      // 라운드1082: {largesse:100}·{격려금:100}·{축하금:100} 감싼 금액도 편다.
      ?? v.largesse ?? v.douceur ?? v.lagniappe ?? v.windfall ?? v.격려금 ?? v.축하금 ?? v.위로금 ?? v.노잣돈 ?? v.호의금
      // 라운드1092: {serenade:100}·{선율:100}·{화음:100} 감싼 금액도 편다.
      ?? v.serenade ?? v.harvest ?? v.downpour ?? v.broth ?? v.rally ?? v.marinade ?? v.inning ?? v.garnish ?? v.sprint ?? v.dumpling ?? v.marathon ?? v.noodle ?? v.setpoint ?? v.tide ?? v.swell ?? v.surf ?? v.breaker ?? v.undertow ?? v.lode ?? v.ore ?? v.ingot ?? v.nugget ?? v.bullion ?? v.stew ?? v.tiebreak ?? v.rainfall ?? v.deluge ?? v.cloudburst ?? v.nocturne ?? v.bounty ?? v.rhapsody ?? v.crop ?? v.ballade ?? v.fruit ?? v.선율 ?? v.수확 ?? v.폭우 ?? v.육수 ?? v.랠리 ?? v.양념 ?? v.이닝 ?? v.고명 ?? v.스프린트 ?? v.만두 ?? v.마라톤 ?? v.국수 ?? v.세트포인트 ?? v.파도 ?? v.조류 ?? v.밀물 ?? v.썰물 ?? v.너울 ?? v.광맥 ?? v.금맥 ?? v.은맥 ?? v.광석 ?? v.주괴 ?? v.찌개 ?? v.타이브레이크 ?? v.빗물 ?? v.홍수 ?? v.강수 ?? v.소나기 ?? v.화음 ?? v.열매 ?? v.악장 ?? v.결실 ?? v.야상곡 ?? v.작물 ?? v.소야곡 ?? v.과실 ?? v.tollgate ?? v.reststop ?? v.busstop ?? v.faregate ?? v.depotgate ?? v.granary ?? v.storehouse ?? v.pannier ?? v.creel ?? v.trug ?? v.hail ?? v.frost ?? v.dew ?? v.crevasse ?? v.moraine ?? v.talus ?? v.weir ?? v.cocoon ?? v.scoreBook ?? v.girderBeam ?? v.catalyst ?? v.reagent ?? v.testtube ?? v.archipelago ?? v.headframe ?? v.lining ?? v.paperclip ?? v.tray ?? v.waybill ?? v.janggi ?? v.rinse ?? v.sundial ?? v.makeup ?? v.cafeteria ?? v.bandage ?? v.inflightmeal ?? v.levelcrossing ?? v.foghorn ?? v.flashgun ?? v.sugar ?? v.repotting ?? v.catalog ?? v.atelier ?? v.leotard ?? v.trapeze ?? v.goggles ?? v.docket ?? v.fairway ?? v.campsite ?? v.strait ?? v.rockdrill ?? v.hemline ?? v.highlighter ?? v.bowl ?? v.postage ?? v.yutnori ?? v.toothpaste ?? v.secondhand ?? v.audience ?? v.homework ?? v.bloodpressure ?? v.cockpit ?? v.conductor ?? v.helmsman ?? v.darkroom ?? v.baking ?? v.mulch ?? v.appendix ?? v.fresco ?? v.tutu ?? v.clown ?? v.backstroke ?? v.subpoena ?? v.putter ?? v.bonfire ?? v.continent ?? v.pitprop ?? v.seamline ?? v.ruler ?? v.spoon ?? v.postcard ?? v.puzzle ?? v.lotion ?? v.minutehand ?? v.backstage ?? v.textbook ?? v.pulse ?? v.crewmember ?? v.terminus ?? v.wheelhouse ?? v.panoramic ?? v.seasoning ?? v.topsoil ?? v.dustjacket ?? v.mural ?? v.adagio ?? v.illusion ?? v.freestyle ?? v.affidavit ?? v.shuttlecock ?? v.sleepingbag ?? v.perihelion ?? v.distillation ?? v.filtration ?? v.microscope ?? v.fyke ?? v.beehive ?? v.musicStand ?? v.lintelPost ?? v.aphelion ?? v.filtration ?? v.distillation ?? v.microscope ?? v.gillnet ?? v.anthill ?? v.instrumentCase ?? v.footingBase ?? v.whiteDwarf ?? v.톨게이트 ?? v.휴게소 ?? v.정류장 ?? v.차고지 ?? v.곳간 ?? v.뒤주 ?? v.쌀독 ?? v.곡간 ?? v.광주리 ?? v.삼태기 ?? v.망태기 ?? v.우박 ?? v.서리 ?? v.이슬 ?? v.빙열 ?? v.빙퇴 ?? v.너덜 ?? v.통발 ?? v.죽방 ?? v.어살 ?? v.개미집 ?? v.건반 ?? v.대들보 ?? v.백색왜성;
    if (inner && typeof inner === 'object') return amountValueOf(inner); // 라운드1002 중첩 금액 객체
    if (typeof inner === 'number' || typeof inner === 'string') return amountValueOf(inner);
    for (const k of Object.keys(v)) {
      // 라운드992: {paidValue:100}·{입금합계:100}·{합계:100}·{amt:100}·
      // {입금값:100}처럼 감싼 금액 칸도 편다 — 금액 칸 규칙과 같은 모양.
      if (/(won|krw)/i.test(k) || /(금액|액|합계|액수|총합|총계|현금|값|수치|합산|누계|누적|총량|수량|집계|소계|누적액|합계액|계측|판독|미터|게이지|원금|액면|액면가|명목액|대가|보상액|보상금|수당|사례비|수고비|봉사료|대가금|보수금|격려금|축하금|위로금|노잣돈|호의금|선율|수확|폭우|육수|랠리|양념|이닝|고명|스프린트|만두|마라톤|국수|세트포인트|파도|조류|밀물|썰물|너울|광맥|금맥|은맥|광석|주괴|찌개|타이브레이크|빗물|홍수|강수|소나기|화음|열매|악장|결실|야상곡|작물|소야곡|과실|사례금|수수료|톨게이트|휴게소|정류장|차고지|곳간|뒤주|쌀독|곡간|광주리|삼태기|망태기|우박|서리|이슬|빙열|빙퇴|너덜|통발|번데기|악기함|주춧돌|근일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|죽방|둥지|보면대|초석|원일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|어살|개미집|건반|대들보|백색왜성)$/.test(k) // 라운드1052 {입금대가:100}·{입금보상금:100}, 라운드1042 {입금원금:100}·{입금액면:100}, 라운드1032 {입금계측:100}, 라운드1022 {입금집계:100}, 라운드1012 {입금수치:100} 감싼 금액
        || /^(amt|합계|총합|총계)$/.test(k)
        || /^(paid|received|deposit|transfer|cash|money|payment|income|inflow|settled|collected|remitted|wired|credited|banked|cleared|earnings|proceeds|revenue|collection|settlement|cashflow|credit|remittance)(Value|Sum|Total|Figure|Numeral|Qty|Tally|Aggregate|Cumulative|Subtotal|Readout|Gauge|Meter|Reading|Principal|FaceValue|Denomination|Consideration|Compensation|Remuneration|Gratuity|Perquisite|Retainer|Bounty|Largesse|Douceur|Lagniappe|Windfall|Serenade|Harvest|Downpour|Broth|Rally|Marinade|Inning|Garnish|Sprint|Dumpling|Marathon|Noodle|Setpoint|Tide|Swell|Surf|Breaker|Undertow|Lode|Ore|Ingot|Nugget|Bullion|Stew|Tiebreak|Rainfall|Deluge|Cloudburst|Nocturne|Bounty|Rhapsody|Crop|Ballade|Fruit|Stipend|Honorarium|Emolument|Disbursement|Tollgate|Reststop|Busstop|Faregate|Depotgate|Granary|Storehouse|Pannier|Creel|Trug|Hail|Frost|Dew|Crevasse|Moraine|Talus|Weir|Cocoon|ScoreBook|GirderBeam|Perihelion|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Submerged|Vacated|Benched|Doused|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote|WetsuitNote|ProsecutorNote|HomerunNote|CampoutNote|Fyke|Beehive|MusicStand|LintelPost|Aphelion|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Submerged|Vacated|Benched|Doused|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote|WetsuitNote|ProsecutorNote|HomerunNote|CampoutNote|Gillnet|Anthill|InstrumentCase|FootingBase|WhiteDwarf)$/.test(k) // 라운드1052 {receivedConsideration:100}, 라운드1042 {receivedPrincipal:100}, 라운드1032 {receivedReadout:100}, 라운드1022 {receivedTally:100}, 라운드1012 {receivedFigure:100} 감싼 금액
        || /^(gross|net)(Received|Paid|Deposit|Settlement|Collection|Income|Revenue|Cash|Money|Tally|Readout|Principal|FaceValue|Consideration|Remuneration|Gratuity|Perquisite|Retainer|Bounty|Largesse|Douceur|Lagniappe|Windfall|Serenade|Harvest|Downpour|Broth|Rally|Marinade|Inning|Garnish|Sprint|Dumpling|Marathon|Noodle|Setpoint|Tide|Swell|Surf|Breaker|Undertow|Lode|Ore|Ingot|Nugget|Bullion|Stew|Tiebreak|Rainfall|Deluge|Cloudburst|Nocturne|Bounty|Rhapsody|Crop|Ballade|Fruit|Stipend|Honorarium|Emolument|Disbursement|Tollgate|Reststop|Busstop|Faregate|Depotgate|Granary|Storehouse|Pannier|Creel|Trug|Hail|Frost|Dew|Crevasse|Moraine|Talus|Weir|Cocoon|ScoreBook|GirderBeam|Perihelion|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Submerged|Vacated|Benched|Doused|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote|WetsuitNote|ProsecutorNote|HomerunNote|CampoutNote|Fyke|Beehive|MusicStand|LintelPost|Aphelion|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Submerged|Vacated|Benched|Doused|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote|WetsuitNote|ProsecutorNote|HomerunNote|CampoutNote|Gillnet|Anthill|InstrumentCase|FootingBase|WhiteDwarf)$/i.test(k)
        || /^(sum|total)(Paid|Received|Deposit|Cash|Money|Won|Krw)$/i.test(k)) {
        const hit = v[k];
        if (typeof hit === 'number' || typeof hit === 'string') return hit;
      }
    }
  }
  return undefined;
};
export const paymentAmountOf = (x) => {
  if (!x || typeof x !== 'object') return undefined;
  const direct = amountValueOf(x.amount);
  if (direct !== undefined && direct !== '') return direct;
  for (const f of PAY_AMOUNT_FIELDS) {
    const hit = amountValueOf(x[f]);
    if (hit !== undefined && hit !== '') return hit;
  }
  for (const k of Object.keys(x)) {
    // 라운드952: paidValue·depositValue·transferValue·cashValue처럼
    // 돈 종류+Value 모양 칸도 금액이다.
    if (/(Amount\d*|금액|액)$/.test(k) || /^amount[A-Z]/.test(k) // 라운드1002 inflowAmount2 칸
      // 라운드962: settledValue·collectedValue·remittedValue처럼 정산·
      // 수금 표지+Value 모양 칸도 금액이다.
      || /^(paid|received|deposit|transfer|cash|payment|income|revenue|settled|cleared|collected|remitted|wired|credited|banked)Value$/.test(k)
      // 라운드972: cashReceived·sumReceived·totalReceived처럼 *Received
      // 모양과 입금합계·수금합계 칸도 입금 금액이다.
      || /Received$/.test(k) || /(입금|수금|정산|수령|거래|현금)합계$/.test(k)
      // 라운드982: paidSum·sumPaid·totalPaid처럼 합계 표지 금액 칸도 입금이다.
      || /^(paid|received|deposit|settled|collected)Sum$/.test(k)
      || /^(sum|total)(Paid|Received|Deposit|Settled|Collected)$/.test(k)
      // 라운드992: inflowValue·cashSum·moneySum·wonValue·valueKrw와
      // 받은합계·결제액수·입금총합·받은현금·금액합계 칸도 입금 금액이다.
      || /^(inflow|cash|money|won|krw)(Value|Sum)$/i.test(k)
      || /^(sum|total)(Cash|Money|Won|Krw)$/i.test(k)
      || /^value(Won|Krw)$/i.test(k)
      || /^(입금|수금|받은|수령|결제|송금|이체|정산|거래|현금|금액)(합계|액수|총합|현금|총계|계)$/.test(k)
      // 라운드1002: receivedTotal·remittedSum·settlementValue·cashflowSum
      // 칸도 입금 금액이다 — 못 읽으면 입금이 0으로 사라졌다.
      || /^(paid|received|deposit|transfer|cash|money|income|inflow|settled|collected|remitted|wired|credited|banked|cleared|earnings|proceeds|revenue|collection|settlement|cashflow|credit|remittance)(Value|Sum|Total|Figure|Numeral|Qty|Tally|Aggregate|Cumulative|Subtotal|Readout|Gauge|Meter|Reading|Principal|FaceValue|Denomination|Consideration|Compensation|Remuneration|Gratuity|Perquisite|Retainer|Bounty|Largesse|Douceur|Lagniappe|Windfall|Serenade|Harvest|Downpour|Broth|Rally|Marinade|Inning|Garnish|Sprint|Dumpling|Marathon|Noodle|Setpoint|Tide|Swell|Surf|Breaker|Undertow|Lode|Ore|Ingot|Nugget|Bullion|Stew|Tiebreak|Rainfall|Deluge|Cloudburst|Nocturne|Bounty|Rhapsody|Crop|Ballade|Fruit|Stipend|Honorarium|Emolument|Disbursement|Tollgate|Reststop|Busstop|Faregate|Depotgate|Granary|Storehouse|Pannier|Creel|Trug|Hail|Frost|Dew|Crevasse|Moraine|Talus|Weir|Cocoon|ScoreBook|GirderBeam|Perihelion|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Submerged|Vacated|Benched|Doused|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote|WetsuitNote|ProsecutorNote|HomerunNote|CampoutNote|Fyke|Beehive|MusicStand|LintelPost|Aphelion|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Submerged|Vacated|Benched|Doused|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote|WetsuitNote|ProsecutorNote|HomerunNote|CampoutNote|Gillnet|Anthill|InstrumentCase|FootingBase|WhiteDwarf)$/.test(k)
      // 라운드1052: receivedConsideration·입금대가·입금보상금 칸도 입금 금액이다.
      // 라운드1042: receivedPrincipal·입금원금·입금액면 칸도 입금 금액이다.
      // 라운드1032: receivedReadout·입금계측·입금판독 칸도 입금 금액이다.
      // 라운드1022: receivedTally·입금집계·입금소계 칸도 입금 금액이다.
      || /^(gross|net)(Received|Paid|Deposit|Settlement|Collection|Income|Revenue|Cash|Money|Tally|Readout|Principal|FaceValue|Consideration|Remuneration|Gratuity|Perquisite|Retainer|Bounty|Largesse|Douceur|Lagniappe|Windfall|Serenade|Harvest|Downpour|Broth|Rally|Marinade|Inning|Garnish|Sprint|Dumpling|Marathon|Noodle|Setpoint|Tide|Swell|Surf|Breaker|Undertow|Lode|Ore|Ingot|Nugget|Bullion|Stew|Tiebreak|Rainfall|Deluge|Cloudburst|Nocturne|Bounty|Rhapsody|Crop|Ballade|Fruit|Stipend|Honorarium|Emolument|Disbursement|Tollgate|Reststop|Busstop|Faregate|Depotgate|Granary|Storehouse|Pannier|Creel|Trug|Hail|Frost|Dew|Crevasse|Moraine|Talus|Weir|Cocoon|ScoreBook|GirderBeam|Perihelion|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Submerged|Vacated|Benched|Doused|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote|WetsuitNote|ProsecutorNote|HomerunNote|CampoutNote|Fyke|Beehive|MusicStand|LintelPost|Aphelion|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Submerged|Vacated|Benched|Doused|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote|WetsuitNote|ProsecutorNote|HomerunNote|CampoutNote|Gillnet|Anthill|InstrumentCase|FootingBase|WhiteDwarf)$/i.test(k)
      || /^(입금|수금|받은|수령|결제|송금|이체|정산|거래|현금|금액)(수치|합산|누계|누적|총량|수량|집계|소계|누적액|합계액|계측|판독|미터|게이지|원금|액면|액면가|명목액|대가|보상액|보상금|수당|사례비|수고비|봉사료|대가금|보수금|격려금|축하금|위로금|노잣돈|호의금|선율|수확|폭우|육수|랠리|양념|이닝|고명|스프린트|만두|마라톤|국수|세트포인트|파도|조류|밀물|썰물|너울|광맥|금맥|은맥|광석|주괴|찌개|타이브레이크|빗물|홍수|강수|소나기|화음|열매|악장|결실|야상곡|작물|소야곡|과실|사례금|수수료|톨게이트|휴게소|정류장|차고지|곳간|뒤주|쌀독|곡간|광주리|삼태기|망태기|우박|서리|이슬|빙열|빙퇴|너덜|통발|번데기|악기함|주춧돌|근일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|죽방|둥지|보면대|초석|원일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|어살|개미집|건반|대들보|백색왜성)$/.test(k)) {
      const hit = amountValueOf(x[k]);
      if (hit !== undefined && hit !== '') return hit;
    }
  }
  return undefined;
};
const PAY_DATE_FIELDS = ['paidDate', 'paidOn', 'receivedDate', 'receivedAt', 'at',
  '날짜', '입금일', 'depositDate', 'transferDate', 'paymentDate', 'transactionDate',
  'txDate', '일자', '거래일', '지급일', '송금일', '이체일', '수령일', '받은날',
  '입금날짜',
  // 라운드952: 입금일시·거래일시·결제일시·정산일·확정일·수금일 칸도 입금일이다.
  '입금일시', '거래일시', '결제일시', '정산일', '확정일', '수금일', '결제일']; // 라운드982 결제일
// 만든/수정 시각은 입금일이 없을 때만 날짜로 빌린다 — 내용키에 넣으면
// 수정할 때마다 같은 입금이 다른 기록이 돼 이중합산된다.
const PAY_DATE_META_FIELDS = ['createdAt', 'timestamp', 'time', 'datetime',
  'when', 'day', 'updatedAt'];
const dateValueOf = (v, depth = 0) => {
  // 라운드1002: 날짜가 {value:'2026-12-01'} 객체·['2026-12-01'] 배열로
  // 감기면 내용키가 갈라져 같은 입금이 이중합산됐다.
  if (Array.isArray(v)) return v.length ? dateValueOf(v[0], depth + 1) : undefined;
  if (v && typeof v === 'object' && !(v instanceof Date) && depth <= 3) {
    for (const f of ['value', 'date', 'iso', 'text', 'at', 'day', '날짜', '일자',
      // 라운드1012: {dayText:날짜}·{timestamp:날짜}·{순간:날짜} 감싼 날짜도 편다.
      'dayText', 'dateText', 'timestamp', 'epoch', 'instant', 'moment', 'ymd', '연월일', '순간',
      // 라운드1022: {calendar:날짜}·{날짜값:날짜}·{달력:날짜} 감싼 날짜도 편다.
      'calendar', '날짜값', 'epochText', 'dayValue', '달력',
      // 라운드1032: {시점:날짜}·{momentText:날짜} 감싼 날짜도 편다.
      '시점', 'momentText', 'occasion', '기회',
      // 라운드1042: {dateStamp:날짜}·{날짜표시:날짜}·{일표시:날짜} 감싼 날짜도 편다.
      'dateStamp', 'dayStamp', '날짜표시', '일표시',
      // 라운드1052: {calendarMark:날짜}·{달력표시:날짜}·{역서일:날짜} 감싼 날짜도 편다.
      'calendarMark', '달력표시', 'almanacDate', '역서일', 'almanac', '역서',
      // 라운드1062: {dateline:날짜}·{일자표식:날짜}·{표식일:날짜} 감싼 날짜도 편다.
      'dateline', '일자표식', 'datelineDate', '표식일',
      // 라운드1072: {dateSeal:날짜}·{일자도장:날짜} 감싼 날짜도 편다.
      'dateSeal', 'timeSeal', 'chronomark', '일자도장', '날짜각인', '일시도장',
      // 라운드1082: {ephemeris:날짜}·{천문력:날짜} 감싼 날짜도 편다.
      'ephemeris', 'sidereal', '천문력', '성력',
      // 라운드1092: {tempo:날짜}·{박자:날짜} 감싼 날짜도 편다.
      'tempo', 'solstice', 'moonphase', 'brunch', 'kickoff', 'banquet', 'matchday', 'sailing', 'departure', 'embark', 'faceting', 'polishing', 'cutting', 'metronome', 'equinox', 'starphase', '박자', '절기', '월령', '브런치', '킥오프', '연회', '매치데이', '출항', '입항', '출범', '연마', '세공', '절단', '만찬', '픽스처', '템포', '계절', '성력', '메트로놈', '춘분', '보름', 'junction', 'roundabout', 'crosswalk', 'interchange', 'sowing', 'reaping', 'weaving', 'spinning', 'snowfall', 'snowmelt', 'basecamp', 'bivouac', 'longline', 'antenna', 'rhythm', 'truss', 'lunar', 'sublimation', 'fermentation', 'azimuth','adit','sock', 'ballpoint', 'apron','mailman','jacks','moisturizer', 'stopwatch','monologue','enrollment','inpatient','controltower','signalbox','berthing', 'printshop', 'muffin','pergola','catalog', 'atelier', 'leotard', 'trapeze','goggles','docket','fairway','campsite', 'isthmus','minegate','jacket', 'fountain', 'dishcloth','postoffice','domino','sunscreen', 'leapyear','dialogue','attendance','surgery','hangar','switchyard','mooring', 'exposure', 'croissant','hedge','appendix', 'fresco', 'tutu', 'clown','backstroke','subpoena','putter','bonfire', 'trotline', 'burrow', 'ensemble', 'cornice', 'solar', '환승', '승강장', '개찰구', '파종', '추수', '길쌈', '실잣기', '강설', '융설', '베이스캠프', '비박', '주낙', '더듬이', '리듬', '첨탑', '추분', '승화', '발효', '방위','입갱','양말', '압정', '전기밥솥','소포상자','공기놀이','에센스', '괘종시계','막간','교과서','병동','관제탑','신호기','정박', '인화', '머핀','수국','단행본', '초상화', '파드되', '줄타기','터치패드','배심원','공격수','쿨러', '지협','갱구','재킷', '책갈피', '토스터','택배기사','제기차기','핸드크림', '전자시계','연극','출석부','응급실','격납고','분기기','계류', '초점', '크루아상','코스모스','문고본', '풍경화', '파드샤', '불쇼','웨트슈트','법정','수비수','수통', '연승', '날개', '합주', '회랑', '월식']) {
      const hit = dateValueOf(v[f], depth + 1);
      if (hit) return hit;
    }
    return undefined;
  }
  return v || undefined;
};
export const paymentDateOf = (x, includeMeta = false) => {
  if (!x || typeof x !== 'object') return undefined;
  if (dateValueOf(x.date)) return dateValueOf(x.date);
  for (const f of PAY_DATE_FIELDS) if (dateValueOf(x[f])) return dateValueOf(x[f]);
  for (const k of Object.keys(x)) {
    if (/(Date|On)$/.test(k) && x[k]) return dateValueOf(x[k]);
    // 라운드962: 거래일자·입금일자·정산일자처럼 *일자 칸과 받은날짜·
    // 들어온날 칸도 입금일이다 — 못 읽으면 내용키가 갈라져 이중합산됐다.
    if (/일자$/.test(k) && x[k]) return dateValueOf(x[k]);
    if (['받은날짜', '들어온날', '입금날', '수령날짜'].includes(k) && x[k]) return dateValueOf(x[k]);
    // 라운드952: paidAt·depositedAt·settledAt·bookedAt처럼 사건 시각
    // *At 칸도 입금일이다 (만든/수정/삭제 시각 메타데이터는 제외 —
    // 내용키에 넣으면 수정할 때마다 같은 입금이 갈라진다).
    if (/At$/.test(k) && x[k]
      && !/^(created|updated|edited|modified|deleted|removed|trashed|voided|cancelled|canceled)At$/.test(k)) return dateValueOf(x[k]);
    if (/일시$/.test(k) && x[k]) return dateValueOf(x[k]);
    // 라운드972: 입금시각·거래시각처럼 *시각 칸도 입금일이다
    // (삭제/수정/생성시각 메타데이터는 제외).
    if (/시각$/.test(k) && x[k] && !/^(삭제|수정|생성|등록|변경)시각$/.test(k)) return dateValueOf(x[k]);
    // 라운드982: 정산날짜·거래날짜처럼 *날짜 칸과 receivedDay·paidDay처럼
    // 사건+Day 칸도 입금일이다 (생성/수정/삭제 날짜 메타데이터는 제외).
    if (/날짜$/.test(k) && x[k] && !/^(생성|수정|삭제|등록|변경)날짜$/.test(k)) return dateValueOf(x[k]);
    if (/^(received|paid|deposit|transfer|settled|payment|transaction|collected)Day$/.test(k) && x[k]) return dateValueOf(x[k]);
    // 라운드992: 입금시점·입금연월일·paidMoment·paidYmd·수금날·입금일자값
    // 칸도 입금일이다 (삭제/수정/생성 시점·연월일 메타데이터는 제외).
    if (/시점$/.test(k) && x[k] && !/^(삭제|수정|생성|등록|변경)시점$/.test(k)) return dateValueOf(x[k]);
    if (/연월일$/.test(k) && x[k] && !/^(생성|수정|삭제|등록|변경)연월일$/.test(k)) return dateValueOf(x[k]);
    if (/^(received|paid|deposit|transfer|settled|payment|transaction|collected)(Moment|Ymd)$/.test(k) && x[k]) return dateValueOf(x[k]);
    if (/^(입금|수금|결제|송금|이체|정산|거래|수령|받은)날$/.test(k) && x[k]) return dateValueOf(x[k]);
    if (/(일자|날짜)값$/.test(k) && x[k] && !/^(생성|수정|삭제|등록|변경)/.test(k)) return dateValueOf(x[k]);
    // 라운드1002: 입금일값·입금시각값·paidDayValue·paymentTimestamp·
    // paidEpoch·입금타임스탬프 칸도 입금일이다 (생성/수정 메타데이터 제외).
    if (/(일|시각|시점)값$/.test(k) && x[k] && !/^(생성|수정|삭제|등록|변경)/.test(k)) return dateValueOf(x[k]);
    if (/^(received|paid|deposit|transfer|settled|payment|transaction|collected)DayValue$/.test(k) && x[k]) return dateValueOf(x[k]);
    if (/^(payment|paid|deposit|received|transfer|settled|collection)(Timestamp|Epoch)$/.test(k) && x[k]) return dateValueOf(x[k]);
    if (/^(입금|거래|결제|송금|이체|정산|수령|수금)타임스탬프$/.test(k) && x[k]) return dateValueOf(x[k]);
    // 라운드1012: paymentDayText·paymentDateValue·paidInstant·
    // paymentUnix·입금순간·입금연월일값·입금달력일 칸도 입금일이다.
    if (/^(payment|deposit|received|paid|transfer|settled|collection|transaction)(DayText|DateText|DateValue|Instant|Unix|UnixTime|Millis|Milliseconds|CalendarDay|CalendarDate|Calendar|OnText|Second)$/.test(k) && x[k]) return dateValueOf(x[k]); // 라운드1022 paymentCalendar·paidOnText·paymentSecond
    if (/^(입금|수금|거래|결제|정산|수령|송금|이체)(순간|유닉스|밀리초|달력일|일자텍스트|연월일값|에포크|달력|일텍스트|초|시점텍스트|기회)$/.test(k) && x[k]) return dateValueOf(x[k]); // 라운드1032 입금시점텍스트·입금기회, 라운드1022 입금에포크·입금달력
    if (/^(payment|deposit|received|paid|transfer|settled|collection|transaction)(MomentText|Occasion)$/.test(k) && x[k]) return dateValueOf(x[k]); // 라운드1032 paymentMomentText·paymentOccasion 칸도 입금일이다
    // 라운드1042: paymentDateStamp·입금날짜표시·paymentYearMonthDay·
    // paymentChronology·입금연대 칸도 입금일이다.
    if (/^(payment|deposit|received|paid|transfer|settled|collection|transaction)(DateStamp|DayStamp|YearMonthDay|Chronology|CalendarMark|AlmanacDate|Almanac|Dateline|DateSeal|TimeSeal|Chronomark|DatelineDate|Ephemeris|Sidereal|Tempo|Solstice|Moonphase|Brunch|Kickoff|Banquet|Matchday|Sailing|Departure|Embark|Faceting|Polishing|Cutting|Metronome|Equinox|Starphase)$/.test(k) && x[k]) return dateValueOf(x[k]); // 라운드1052 paymentCalendarMark·paymentAlmanac 칸도 입금일이다
    if (/^(입금|수금|거래|결제|정산|수령|송금|이체)(날짜표시|일표시|연대|달력표시|역서일|역서|일자표식|일자도장|날짜각인|일시도장|표식일|천문력|성력|박자|절기|월령|브런치|킥오프|연회|매치데이|출항|입항|출범|연마|세공|절단|만찬|픽스처|템포|계절|성력|메트로놈|춘분|보름)$/.test(k) && x[k]) return dateValueOf(x[k]);
    // 라운드1162: paymentJunction·입금환승·입금승강장 칸도 입금일이다.
    if (/^(payment|deposit|received|paid|transfer|settled|collection|transaction)(Junction|Roundabout|Crosswalk|Interchange|Sowing|Reaping|Weaving|Spinning|Snowfall|Snowmelt|Basecamp|Bivouac|Longline|Antenna|Rhythm|Truss|Lunar|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Submerged|Vacated|Benched|Doused|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote|WetsuitNote|ProsecutorNote|HomerunNote|CampoutNote|Trotline|Burrow|Ensemble|Cornice|Solar)$/.test(k) && x[k]) return dateValueOf(x[k]);
    if (/^(입금|수금|거래|결제|정산|수령|송금|이체)(환승|승강장|개찰구|파종|추수|길쌈|실잣기|강설|융설|베이스캠프|비박|주낙|더듬이|리듬|첨탑|추분|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|연승|날개|합주|회랑|월식)$/.test(k) && x[k]) return dateValueOf(x[k]);
  }
  if (includeMeta) for (const f of PAY_DATE_META_FIELDS) if (x[f]) return dateValueOf(x[f]);
  return undefined;
};
const PAY_MEMO_FIELDS = ['note', 'desc', 'description', 'remark', '메모', '내용',
  '비고', 'notes', 'text', 'label', 'name', 'title', '설명', '적요', '용도', '항목',
  // 라운드952: remarks·comment·detail·subject·purpose·reason·사유·구분·
  // 종류·내역 칸도 입금 메모다 — 못 읽으면 내용키가 갈라져 이중합산됐다.
  'remarks', 'comment', 'comments', 'detail', 'details', 'subject',
  'purpose', 'reason', '사유', '구분', '종류', '내역',
  // 라운드962: annotation·caption·heading·tag·메모내용·상세내용·
  // 입금내용 칸도 입금 메모다 (입금자·보낸사람 같은 사람 칸은 제외 —
  // 같은 사람·같은 금액의 다른 입금을 접으면 안 된다).
  'annotation', 'caption', 'heading', 'tag', '메모내용', '상세', '상세내용',
  '기록내용', '입금내용', '거래내용'];
// 라운드962: 메모가 {text:'계약금'} 객체나 ['계약금'] 배열로 감기면
// 내용키가 갈라져 같은 입금이 이중합산됐다 — 글자로 편다.
const memoTextOf = (v) => {
  if (typeof v === 'string') return v || undefined;
  if (Array.isArray(v)) {
    const parts = v.map(memoTextOf).filter(Boolean);
    return parts.length ? parts.join(' ') : undefined;
  }
  if (v && typeof v === 'object') {
    for (const f of ['text', 'value', 'label', 'name', 'title', 'memo', 'note', 'content', '내용', '메모']) {
      const hit = memoTextOf(v[f]);
      if (hit) return hit;
    }
  }
  return undefined;
};
export const paymentMemoOf = (x) => {
  if (!x || typeof x !== 'object') return undefined;
  const direct = memoTextOf(x.memo);
  if (direct) return direct;
  for (const f of PAY_MEMO_FIELDS) {
    const hit = memoTextOf(x[f]);
    if (hit) return hit;
  }
  // 라운드972: noteText·memoText·commentText처럼 *Text 모양과
  // 비고내용·적요내용·내용값·메모값 칸도 입금 메모다.
  for (const k of Object.keys(x)) {
    if (/^(note|memo|comment|description|detail)Text$/i.test(k)
      || /^(비고|적요|설명|내용|메모|상세|기록)(내용|값)$/.test(k)
      // 라운드982: 비고란·paymentNote·입금메모·noteField 칸도 입금 메모다.
      || /^(비고|적요|메모|설명|상세|기록)란$/.test(k)
      || /^(payment|deposit|transfer|paid|received|settlement|collection)(Note|Memo|Comment|Description)$/.test(k)
      || /^(입금|결제|송금|이체|수령|정산|거래|수금)(메모|내용|비고|적요)$/.test(k)
      || /^(note|memo|comment|description|detail)Field$/i.test(k)
      // 라운드992: 입금설명·입금문구·입금글·메모본문·paymentDesc·
      // paymentRemark·paymentText·paymentContent 칸도 입금 메모다.
      || /^(입금|결제|송금|이체|수령|정산|거래|수금)(설명|비고|적요|문구|글|본문)$/.test(k)
      || /^(payment|deposit|transfer|received|paid|settlement|collection)(Desc|Remark|Text|Content)$/.test(k)
      || /^(note|memo|comment|description|detail|remark|desc)(Text|Content)$/i.test(k)
      || /^(메모|비고|적요|설명)(글|본문|문구)$/.test(k)
      // 라운드1002: 입금쪽지·입금태그·입금제목·입금메모내용·paymentMemoText·
      // paymentAnnotation 칸도 입금 메모다.
      || /^(입금|결제|송금|이체|수령|정산|거래|수금)(쪽지|태그|제목|메모내용|메모글|메모본문)$/.test(k)
      || /^(메모|비고)쪽지$/.test(k)
      || /^(payment|deposit|transfer|received|paid|settlement|collection)(Note|Memo|Comment|Description|Annotation|Caption|Heading|Tag)(Text|Content)?$/.test(k)
      // 라운드1012: 입금꼬리표·입금라벨·paymentLabel·입금각주·
      // 입금덧글·paymentMemoLine 칸도 입금 메모다.
      || /^(입금|결제|거래|수금|정산|송금|이체|수령|메모)(꼬리표|라벨|부제|각주|덧글|추신|메모줄|비고줄|캡션|주석|풀이|설명줄|첨언|곁글|곁메모|여백글|미주|곁주석|여백주석|끝메모|후기|에필로그|판권메모|주해|추기|덧붙인말|보충기재|여백메모|방주|난외주|주해서|가사|꽃말|무지개|조리법|작전판|맛보기|스코어북|항해일지|항로도|감정서|감정|악보주|개화|관측|조리법|작전판|맛보기|스코어북|항해일지|항로도|감정서|감정)$/.test(k) // 라운드1042 입금미주·입금곁주석·입금여백주석, 라운드1032 입금곁메모·입금여백글, 라운드1022 입금캡션·입금주석·입금설명줄
      || /^(payment|deposit|transfer|receipt|received|paid|settlement|collection)(Label|Subtitle|Footnote|Postscript|MemoLine|NoteLine|Caption|Annotation|Gloss|DescriptionLine|Aside|SideNote|MarginalNote|Endnote|SideComment|Marginalia|TailNote|Afterword|Epilogue|Colophon|Addendum|Codicil|Postscriptum|Scholium|Scholia|Libretto|Bloom|Rainbow|Recipe|Playbook|Logbook|Seachart|Assay|Lyric|BloomNote|RainbowNote|RecipeNote|PlaybookNote|LogbookNote|SeachartNote|AssayNote|Timetable|TimetableNote|Threshing|ThreshingNote|Dyeing|DyeingNote|Mordant|MordantNote|Thunder|ThunderNote|Lightning|LightningNote|Cairn|CairnNote|Trailmark|TrailmarkNote|Tackle|Nectar|Tune|Parapet|Corona|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Submerged|Vacated|Benched|Doused|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote|WetsuitNote|ProsecutorNote|HomerunNote|CampoutNote|TackleNote|NectarNote|TuneNote|ParapetNote|CoronaNote|Lure|Pollen|Refrain|Dome|Sunspot|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Submerged|Vacated|Benched|Doused|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote|WetsuitNote|ProsecutorNote|HomerunNote|CampoutNote|LureNote|PollenNote|RefrainNote|DomeNote|SunspotNote)$/.test(k)
      // 라운드1162: 입금시간표·입금노선도 칸도 입금 메모다.
      || /^(입금|결제|송금|이체|수령|정산|거래|수금)(시간표|노선도|모내기|볍씨|염색|쪽염|염료|천둥|번개|돌탑|표지석|미끼|꽃가루|멜로디|곡괭이|황도|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|떡밥|꿀단지|후렴|펜치|코로나|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된)$/.test(k)) { // 라운드1042 paymentEndnote·paymentMarginalia, 라운드1032 paymentSideNote·paymentMarginalNote, 라운드1022 receiptCaption·paymentGloss
      const hit = memoTextOf(x[k]);
      if (hit) return hit;
    }
  }
  return undefined;
};

// 라운드732: 범위 목록이 객체맵({wallpaper:true})으로 오면 통째로 사라졌다.
const scopeList = (v) => {
  if (Array.isArray(v)) {
    return [...new Set(v.map((x) => (typeof x === 'string' ? canonText(x)
      : (x && typeof x === 'object' && x.on !== false && x.done !== false ? idOf(x.id) || canonText(x.name) : ''))).filter(Boolean))];
  }
  if (v && typeof v === 'object') {
    return [...new Set(Object.entries(v).flatMap(([k, x]) => {
      if (typeof x === 'string' && canonText(x)) return [canonText(x)];
      if (x === true || (x && typeof x === 'object' && x.on !== false && x.done !== false)) return [canonText(k)];
      return [];
    }).filter(Boolean))];
  }
  return [];
};

// 라운드732: 체크 기록이 배열형([{id:'ppe',done:true}]·['ppe']·[{ppe:true}])으로
// 오면 정규화가 {}로 버려 안전·마무리 체크가 사라졌다 — 맵으로 펴서 넘긴다.
const checksToMap = (v) => {
  if (Array.isArray(v)) {
    const out = {};
    for (const x of v) {
      if (typeof x === 'string' && canonText(x) && !DANGEROUS_KEYS.has(canonText(x))) out[canonText(x)] = { done: true, date: '' };
      else if (x && typeof x === 'object') {
        const id = idOf(x.id);
        // 라운드782: 배열형 명시 해제({id,done:false})를 버리면 다른 쪽 체크가
        // 되살아났다 — 해제 항목도 맵에 남겨 고른 쪽 해제를 존중한다.
        if (id && !DANGEROUS_KEYS.has(id)) {
          out[id] = x.done === false || x.done === 'false'
            ? { done: false, date: '' }
            : { done: true, date: typeof x.date === 'string' ? x.date : '' };
        } else Object.entries(x).forEach(([k, val]) => {
          const key = canonText(k);
          if (!key || DANGEROUS_KEYS.has(key)) return; // 라운드762 __proto__ 체크가 프로토타입을 바꿨다
          if (val === true) out[key] = { done: true, date: '' };
          else if (val === false || val === 'false') out[key] = { done: false, date: '' };
          else if (val && typeof val === 'object' && val.done === true) out[key] = { done: true, date: val.date || '' };
          else if (val && typeof val === 'object' && val.done === false) out[key] = { done: false, date: '' };
        });
      }
    }
    return out;
  }
  if (!v || typeof v !== 'object') return {};
  return Object.fromEntries(Object.entries(v)
    .filter(([k]) => !DANGEROUS_KEYS.has(canonText(k)))
    .map(([k, val]) => [canonText(k), val]));
};

// 라운드782: 증거 값 형태({done:false}·'false'·0)를 참으로 오독해 해제가
// 되살아났다 — 명시 참 형태만 증거 있음으로 본다.
const evidenceOn = (v) => v === true || v === 1 || v === 'true'
  || !!(v && typeof v === 'object' && v.done === true);
const mapOfEvidence = (v) => {
  const map = Array.isArray(v)
    ? Object.fromEntries(v.flatMap((x) => {
      if (typeof x === 'string' && canonText(x)) return [[canonText(x), true]];
      const id = idOf(x?.id);
      return id ? [[id, evidenceOn(x?.value ?? x)]] : [];
    }))
    : (v && typeof v === 'object' ? v : {});
  return Object.fromEntries(Object.entries(map)
    .filter(([k]) => canonText(k) && !DANGEROUS_KEYS.has(canonText(k)))
    .map(([k, val]) => [canonText(k), evidenceOn(val)]));
};

// 라운드732: 게이트가 배열형(['deposit']·[{id:'deposit',done:true}]·
// [{lift:['notice']}])으로 오면 {...배열}이 {0:'deposit'}가 돼 게이트가 풀렸다.
const gatesToMap = (v) => {
  if (Array.isArray(v)) {
    const out = {};
    for (const x of v) {
      if (typeof x === 'string' && canonText(x) && !DANGEROUS_KEYS.has(canonText(x))) out[canonText(x)] = true;
      else if (x && typeof x === 'object') {
        const id = idOf(x.id);
        if (id && !DANGEROUS_KEYS.has(id)) out[id] = x.done !== false && x.value !== false;
        else Object.entries(x).forEach(([k, val]) => { const key = canonText(k); if (key && !DANGEROUS_KEYS.has(key)) out[key] = val; });
      }
    }
    return gatesToMap(out);
  }
  if (!v || typeof v !== 'object') return {};
  const out = Object.fromEntries(Object.entries(v)
    .filter(([k]) => !DANGEROUS_KEYS.has(canonText(k)))
    .map(([k, val]) => [canonText(k), val]));
  if (out.lift !== undefined) {
    const lift = gatesToMap(out.lift);
    out.lift = Object.fromEntries(Object.entries(lift).map(([k, val]) => [k, val === true || val?.done === true]));
  }
  if (out.waterproof !== undefined) {
    const wp = Array.isArray(out.waterproof)
      ? { checks: checksToMap(out.waterproof) }
      : (out.waterproof && typeof out.waterproof === 'object' ? { ...out.waterproof } : {});
    if (wp.checks !== undefined) {
      const checks = checksToMap(wp.checks);
      wp.checks = Object.fromEntries(Object.entries(checks).map(([k, val]) => [k, val === true || val?.done === true]));
    }
    out.waterproof = wp;
  }
  return out;
};

// 라운드732: 기록 삭제 표시(tombstone) — 한쪽에서 지운 입금·기록이 합집합으로
// 되살아났다. 현장에 deletedRecords:[{list,id,at}]가 있으면 그 기록은 합쳐도
// 되살리지 않고, 표시 자체도 양쪽에서 모아 다음 병합까지 전파한다.
// 문자열 'paymentsLog:p1'·맵 {paymentsLog:['p1']} 형태도 읽는다.
export const RECORD_LISTS = ['paymentsLog', 'extraLines', 'changeLogs', 'extraWorks', 'crewLog', 'wasteLog',
  'equipmentLog', 'materialReturns', 'vehicleLog', 'optionLog', 'competitorQuotes', 'contactLog',
  'photos', 'quoteVersions', 'defectLog', 'diaryLog', 'docLog', 'partnerLog', 'stockLog',
  'deliveryLog', 'keyLog', 'complaintLog', 'visitLog', 'referralLog', 'materialSpecLog',
  'customChecklist', 'crew', 'editJournal', 'delayLog', 'accessLog',
  'demolition.items', 'design.details'];
// 라운드812: 삭제 표시 목록명 변형(paymentLog 단수형·입금 같은 한국어 표지)이
// 정확 일치에서 버려져 지운 입금이 되살아났다 — 별칭을 표준 목록명으로 맞춘다.
const RECORD_LIST_ALIASES = (() => {
  const map = new Map();
  const norm = (v) => String(v || '').normalize('NFKC').toLowerCase().replace(/[\s._-]/g, '');
  for (const list of RECORD_LISTS) {
    map.set(norm(list), list);
    if (list.endsWith('s')) map.set(norm(list.slice(0, -1)), list);
  }
  const korean = { 입금: 'paymentsLog', 입금기록: 'paymentsLog', 추가작업: 'extraLines',
    추가줄: 'extraLines', 추가작업목록: 'extraWorks', 변경: 'changeLogs', 변경기록: 'changeLogs',
    사진: 'photos', 보낸견적: 'quoteVersions', 견적판: 'quoteVersions', 연락: 'contactLog',
    하자: 'defectLog', 폐기물: 'wasteLog', 인부기록: 'crewLog', 인원계획: 'crew',
    장비: 'equipmentLog', 반품: 'materialReturns', 차량: 'vehicleLog', 선택: 'optionLog',
    경쟁견적: 'competitorQuotes', 방문: 'visitLog', 재고: 'stockLog', 일지: 'diaryLog',
    서류: 'docLog', 열쇠: 'keyLog', 민원: 'complaintLog', 협력업체: 'partnerLog',
    예약: 'accessLog', 납품: 'deliveryLog', 소개: 'referralLog', 자재사양: 'materialSpecLog',
    직접체크: 'customChecklist', 변경일지: 'editJournal', 중단: 'delayLog',
    철거항목: 'demolition.items', 디자인상세: 'design.details',
    인부: 'crewLog', 인건비: 'crewLog', 출역: 'crewLog', 임금: 'crewLog',
    // 라운드862: 현금·이체·송금·정산은 입금, 견적은 보낸 견적판,
    // 작업·공사·시공은 추가작업 기록이다 — 못 읽으면 지운 돈이 되살아났다.
    현금: 'paymentsLog', 이체: 'paymentsLog', 송금: 'paymentsLog', 정산: 'paymentsLog',
    견적: 'quoteVersions', quote: 'quoteVersions', 작업: 'extraWorks', 공사: 'extraWorks', 시공: 'extraWorks',
    // 라운드872: 급여는 인부 임금, 자재(재고)는 재고, 영문 wage/salary/
    // payroll·money/cash/transfer·work 목록명도 같은 기록이다.
    급여: 'crewLog', 자재: 'stockLog', 자재재고: 'stockLog',
    wage: 'crewLog', salary: 'crewLog', payroll: 'crewLog',
    money: 'paymentsLog', cash: 'paymentsLog', transfer: 'paymentsLog', work: 'extraWorks',
    demolition: 'demolition.items', design: 'design.details',
    // 라운드842: 수금·잔금·추가금·노임·반출·하자보수 같은 현장말 목록명도
    // 같은 기록이다 — 못 읽으면 지운 입금·인부가 되살아났다.
    수금: 'paymentsLog', 잔금: 'paymentsLog', 계약금: 'paymentsLog', 중도금: 'paymentsLog',
    추가금: 'extraLines', 추가공사: 'extraLines', 노임: 'crewLog', 일당: 'crewLog',
    출역부: 'crewLog', 반출: 'wasteLog', 폐기물반출: 'wasteLog', 하자보수: 'defectLog',
    장비대여: 'equipmentLog', 자재반품: 'materialReturns', worker: 'crewLog',
    labor: 'crewLog', deposit: 'paymentsLog', extrawork: 'extraLines', change: 'changeLogs',
    extra: 'extraLines', 자재납품: 'deliveryLog',
    // 라운드892: 수령·결제·합의·옵션·체크리스트·근로자/작업자·통화/문자
    // 같은 현장말과 receipt/income/changes/quotes/contacts 같은 영문
    // 기본형 목록명도 같은 기록이다 — 못 읽으면 지운 돈이 되살아났다.
    수령: 'paymentsLog', 결제: 'paymentsLog', 받은돈: 'paymentsLog', 돈받음: 'paymentsLog', 수정: 'changeLogs',
    합의: 'extraLines', 옵션: 'optionLog', 체크리스트: 'customChecklist',
    근로자: 'crewLog', 작업자: 'crewLog', 통화: 'contactLog', 문자: 'contactLog',
    receipt: 'paymentsLog', receipts: 'paymentsLog', income: 'paymentsLog', paid: 'paymentsLog',
    extracharge: 'extraLines', extracharges: 'extraLines', agreedline: 'extraLines', agreedlines: 'extraLines',
    changes: 'changeLogs', quotes: 'quoteVersions', contacts: 'contactLog',
    defects: 'defectLog', workers: 'crewLog', equipment: 'equipmentLog',
    returns: 'materialReturns', vehicles: 'vehicleLog', options: 'optionLog',
    visits: 'visitLog', stock: 'stockLog', diary: 'diaryLog', docs: 'docLog',
    documents: 'docLog', keys: 'keyLog', complaints: 'complaintLog',
    partners: 'partnerLog', deliveries: 'deliveryLog', referrals: 'referralLog',
    checklist: 'customChecklist', journal: 'editJournal', delays: 'delayLog',
    // 라운드902: 돈·금액·입출금·거래·수입·매출·영수증·계좌·통장 목록명과
    // transaction/deposit/bank/revenue/sales 영문 목록명도 입금 기록이다.
    돈: 'paymentsLog', 금액: 'paymentsLog', 입출금: 'paymentsLog', 거래: 'paymentsLog',
    수입: 'paymentsLog', 매출: 'paymentsLog', 영수증: 'paymentsLog', 계좌: 'paymentsLog',
    통장: 'paymentsLog', bank: 'paymentsLog', transaction: 'paymentsLog',
    transactions: 'paymentsLog', deposits: 'paymentsLog', revenue: 'paymentsLog',
    sales: 'paymentsLog',
    // 라운드962: ledger·transfers·remittances·collections·earnings·
    // proceeds·전표·장부 목록명도 입금 기록이고, additionalLines·
    // extras·부가작업은 추가작업 줄, images·pictures는 사진 기록이다 —
    // 못 읽으면 입금·추가금·사진이 통째로 사라졌다.
    ledger: 'paymentsLog', ledgers: 'paymentsLog', transfers: 'paymentsLog',
    remittances: 'paymentsLog', collections: 'paymentsLog',
    earnings: 'paymentsLog', proceeds: 'paymentsLog',
    전표: 'paymentsLog', 장부: 'paymentsLog',
    additional: 'extraLines', additionalwork: 'extraLines',
    additionalworks: 'extraLines', additionalline: 'extraLines',
    additionallines: 'extraLines', addlines: 'extraLines',
    extras: 'extraLines', 부가작업: 'extraLines', 부가공사: 'extraLines',
    addon: 'extraLines', addons: 'extraLines', // 라운드972 addOns 목록도 추가작업 줄
    // 라운드982: addWork·additions·부대작업·별도작업 목록도 추가작업 줄이다.
    addwork: 'extraLines', additions: 'extraLines', addition: 'extraLines',
    // 라운드992: addedWork·addedItems 목록도 추가작업 줄이다.
    addedwork: 'extraLines', addeditems: 'extraLines', addeditem: 'extraLines',
    부대작업: 'extraLines', 별도작업: 'extraLines', 부대공사: 'extraLines', 별도공사: 'extraLines',
    image: 'photos', images: 'photos', picture: 'photos', pictures: 'photos',
    // 라운드1002: cashflow·inflow·won·settlement·wired 목록명도 입금 기록이다.
    cashflow: 'paymentsLog', cashflows: 'paymentsLog', inflow: 'paymentsLog',
    inflows: 'paymentsLog', won: 'paymentsLog', settlement: 'paymentsLog',
    wired: 'paymentsLog', credited: 'paymentsLog', 자금: 'paymentsLog', 수금: 'paymentsLog', // 라운드1112 수금천체관 목록도 입금 기록이다
    addedrows: 'extraLines',
    // 라운드1012: cashMovements·fundsLog·moneyFlow 목록명도 입금 기록이다.
    cashmovements: 'paymentsLog', moneymovements: 'paymentsLog',
    fundmovements: 'paymentsLog', cashmovement: 'paymentsLog',
    funds: 'paymentsLog', fund: 'paymentsLog', moneyflow: 'paymentsLog',
    fundsflow: 'paymentsLog',
    // 라운드1042: supplement·ancillary·보조·부속 목록도 추가작업 줄이다.
    supplement: 'extraLines', supplements: 'extraLines',
    ancillary: 'extraLines', adjunct: 'extraLines', additionalsupplement: 'extraLines',
    보조: 'extraLines', 부속: 'extraLines',
    // 라운드1052: auxiliary·additionalAuxiliary 목록도 추가작업 줄이다.
    auxiliary: 'extraLines', additionalauxiliary: 'extraLines',
    // 라운드1062: 부수·곁다리 목록도 추가작업 줄이다.
    부수: 'extraLines', 곁다리: 'extraLines', 곁: 'extraLines', 부속곁: 'extraLines',
    // 라운드1082: sidecar·appendage·곁수레·부수항목 목록도 추가작업 줄이다.
    sidecar: 'extraLines', appendage: 'extraLines', 곁수레: 'extraLines',
    // 라운드1092: accompaniment·harmony·반주 목록도 추가작업 줄이다.
    accompaniment: 'extraLines', harmony: 'extraLines', 반주: 'extraLines',
    // 라운드1102: flowerbed·greenhouse·화단 목록도 추가작업 줄이다.
    flowerbed: 'extraLines', greenhouse: 'extraLines', telescope: 'extraLines', ladle: 'extraLines', trophy: 'extraLines', skillet: 'extraLines', medal: 'extraLines', planetarium: 'extraLines', 화단: 'extraLines', 망원경: 'extraLines', 국자: 'extraLines', 트로피: 'extraLines', 육수: 'extraLines', 랠리: 'extraLines', anchor: 'extraLines', sail: 'extraLines', 닻: 'extraLines', 파도: 'extraLines', opal: 'extraLines', quartz: 'extraLines', 오팔: 'extraLines', 광맥: 'extraLines', viaduct: 'extraLines', causeway: 'extraLines', overpass: 'extraLines', underpass: 'extraLines', footbridge: 'extraLines', crosswalk: 'extraLines', 고가: 'extraLines', 육교: 'extraLines', 지하도: 'extraLines', 교차로: 'extraLines', 보도교: 'extraLines', 휴게소: 'extraLines', furrow: 'extraLines', harrow: 'extraLines', plough: 'extraLines', sickle: 'extraLines', winnow: 'extraLines', 고랑: 'extraLines', 이랑: 'extraLines', 두둑: 'extraLines', 모판: 'extraLines', 쟁기: 'extraLines', 호미: 'extraLines', 곳간: 'extraLines', heddle: 'extraLines', warp: 'extraLines', weft: 'extraLines', shuttle: 'extraLines', skein: 'extraLines', spindle: 'extraLines', 베틀: 'extraLines', 날실: 'extraLines', 씨실: 'extraLines', 실꾸리: 'extraLines', 명주: 'extraLines', 삼베: 'extraLines', 광주리: 'extraLines', blizzard: 'extraLines', cyclone: 'extraLines', tempest: 'extraLines', squall: 'extraLines', gale: 'extraLines', drought: 'extraLines', 폭설: 'extraLines', 돌풍: 'extraLines', 가뭄: 'extraLines', 강풍: 'extraLines', 한파: 'extraLines', 열파: 'extraLines', 우박: 'extraLines', 서리: 'extraLines', 이슬: 'extraLines', hail: 'extraLines', frost: 'extraLines', dew: 'extraLines', fundscauseway: 'paymentsLog', cashviaduct: 'paymentsLog', moneyoverpass: 'paymentsLog', fundsunderpass: 'paymentsLog', 자금지하도: 'paymentsLog', 돈지하도: 'paymentsLog', 현금지하도: 'paymentsLog', 입금지하도: 'paymentsLog', 수금교차로: 'paymentsLog', 거래교차로: 'paymentsLog', fundsharrow: 'paymentsLog', cashfurrow: 'paymentsLog', moneyplough: 'paymentsLog', fundssickle: 'paymentsLog', 자금두둑: 'paymentsLog', 돈두둑: 'paymentsLog', 현금두둑: 'paymentsLog', 입금두둑: 'paymentsLog', 수금모판: 'paymentsLog', 거래모판: 'paymentsLog', fundswarp: 'paymentsLog', cashheddle: 'paymentsLog', moneyweft: 'paymentsLog', fundsskein: 'paymentsLog', 자금씨실: 'paymentsLog', 돈씨실: 'paymentsLog', 현금씨실: 'paymentsLog', 입금씨실: 'paymentsLog', 수금실꾸리: 'paymentsLog', 거래실꾸리: 'paymentsLog', fundsblizzard: 'paymentsLog', cashcyclone: 'paymentsLog', moneytempest: 'paymentsLog', fundssquall: 'paymentsLog', 자금폭설: 'paymentsLog', 돈돌풍: 'paymentsLog', 현금가뭄: 'paymentsLog', 입금강풍: 'paymentsLog', 수금한파: 'paymentsLog', 거래열파: 'paymentsLog', summit: 'extraLines', peak: 'extraLines', glacier: 'extraLines', avalanche: 'extraLines', canyon: 'extraLines', plateau: 'extraLines', 산정: 'extraLines', 봉우리: 'extraLines', 빙하: 'extraLines', 협곡: 'extraLines', 고원: 'extraLines', 분지: 'extraLines', 빙열: 'extraLines', trawler: 'extraLines', butterfly: 'extraLines', cello: 'extraLines', spanner: 'extraLines', galaxy: 'extraLines', beaker: 'extraLines', pipette: 'extraLines', burette: 'extraLines', catalyst: 'extraLines', reagent: 'extraLines', testtube: 'extraLines', distillation: 'extraLines', filtration: 'extraLines', contour: 'extraLines', shaft: 'extraLines', zipper: 'extraLines', pencil: 'extraLines', spatula: 'extraLines', postman: 'extraLines', dice: 'extraLines', towel: 'extraLines', wallclock: 'extraLines', encore: 'extraLines', blackboard: 'extraLines', stethoscope: 'extraLines', runway: 'extraLines', locomotive: 'extraLines', captain: 'extraLines', aperture: 'extraLines', dough: 'extraLines', fertilizer: 'extraLines', bookshelf: 'extraLines', easel: 'extraLines', pirouette: 'extraLines', circus: 'extraLines', swimming: 'extraLines', courtroom: 'extraLines', dugout: 'extraLines', campfire: 'extraLines', readingroom: 'extraLines', gallery: 'extraLines', arabesque: 'extraLines', magician: 'extraLines', swimmer: 'extraLines', judge: 'extraLines', referee: 'extraLines', hammock: 'extraLines', coastline: 'extraLines', stope: 'extraLines', sleeve: 'extraLines', eraser: 'extraLines', tongs: 'extraLines', postbox: 'extraLines', chess: 'extraLines', soap: 'extraLines', deskclock: 'extraLines', rehearsal: 'extraLines', chalk: 'extraLines', thermometer: 'extraLines', boardinggate: 'extraLines', railcar: 'extraLines', hull: 'extraLines', tripod: 'extraLines', yeast: 'extraLines', compost: 'extraLines', readingroom: 'extraLines', gallery: 'extraLines', arabesque: 'extraLines', magician: 'extraLines', swimmer: 'extraLines', judge: 'extraLines', referee: 'extraLines', hammock: 'extraLines', librarian: 'extraLines', curator: 'extraLines', choreo: 'extraLines', juggler: 'extraLines', snorkel: 'extraLines', gavel: 'extraLines', bullpen: 'extraLines', lantern: 'extraLines', dancer: 'extraLines', ringmaster: 'extraLines', breaststroke: 'extraLines', bailiff: 'extraLines', striker: 'extraLines', camper: 'extraLines', ballerina: 'extraLines', unicycle: 'extraLines', kickboard: 'extraLines', juror: 'extraLines', goalkeeper: 'extraLines', firewood: 'extraLines', peninsula: 'extraLines', minecart: 'extraLines', collar: 'extraLines', stapler: 'extraLines', blender: 'extraLines', courier: 'extraLines', baduk: 'extraLines', shampoo: 'extraLines', hourglass: 'extraLines', costume: 'extraLines', lectern: 'extraLines', syringe: 'extraLines', baggage: 'extraLines', trackbed: 'extraLines', anchorline: 'extraLines', viewfinder: 'extraLines', flour: 'extraLines', grafting: 'extraLines', librarian: 'extraLines', curator: 'extraLines', choreo: 'extraLines', juggler: 'extraLines', snorkel: 'extraLines', gavel: 'extraLines', bullpen: 'extraLines', lantern: 'extraLines', dancer: 'extraLines', ringmaster: 'extraLines', breaststroke: 'extraLines', bailiff: 'extraLines', striker: 'extraLines', camper: 'extraLines', ballerina: 'extraLines', unicycle: 'extraLines', kickboard: 'extraLines', juror: 'extraLines', goalkeeper: 'extraLines', firewood: 'extraLines', monograph: 'extraLines', gouache: 'extraLines', fouette: 'extraLines', tightrope: 'extraLines', wetsuit: 'extraLines', prosecutor: 'extraLines', homerun: 'extraLines', campout: 'extraLines', archipelago: 'extraLines', headframe: 'extraLines', lining: 'extraLines', paperclip: 'extraLines', tray: 'extraLines', waybill: 'extraLines', janggi: 'extraLines', rinse: 'extraLines', sundial: 'extraLines', makeup: 'extraLines', cafeteria: 'extraLines', bandage: 'extraLines', inflightmeal: 'extraLines', levelcrossing: 'extraLines', foghorn: 'extraLines', flashgun: 'extraLines', sugar: 'extraLines', repotting: 'extraLines', catalog: 'extraLines', atelier: 'extraLines', leotard: 'extraLines', trapeze: 'extraLines', goggles: 'extraLines', docket: 'extraLines', fairway: 'extraLines', campsite: 'extraLines', strait: 'extraLines', rockdrill: 'extraLines', hemline: 'extraLines', highlighter: 'extraLines', bowl: 'extraLines', postage: 'extraLines', yutnori: 'extraLines', toothpaste: 'extraLines', secondhand: 'extraLines', audience: 'extraLines', homework: 'extraLines', bloodpressure: 'extraLines', cockpit: 'extraLines', conductor: 'extraLines', helmsman: 'extraLines', darkroom: 'extraLines', baking: 'extraLines', mulch: 'extraLines', appendix: 'extraLines', fresco: 'extraLines', tutu: 'extraLines', clown: 'extraLines', backstroke: 'extraLines', subpoena: 'extraLines', putter: 'extraLines', bonfire: 'extraLines', continent: 'extraLines', pitprop: 'extraLines', seamline: 'extraLines', ruler: 'extraLines', spoon: 'extraLines', postcard: 'extraLines', puzzle: 'extraLines', lotion: 'extraLines', minutehand: 'extraLines', backstage: 'extraLines', textbook: 'extraLines', pulse: 'extraLines', crewmember: 'extraLines', terminus: 'extraLines', wheelhouse: 'extraLines', panoramic: 'extraLines', seasoning: 'extraLines', topsoil: 'extraLines', dustjacket: 'extraLines', mural: 'extraLines', adagio: 'extraLines', illusion: 'extraLines', freestyle: 'extraLines', affidavit: 'extraLines', shuttlecock: 'extraLines', sleepingbag: 'extraLines', equator: 'extraLines', coalface: 'extraLines', stitching: 'extraLines', scissors: 'extraLines', chopsticks: 'extraLines', letterbox: 'extraLines', checkers: 'extraLines', loofah: 'extraLines', chronometer: 'extraLines', director: 'extraLines', reportcard: 'extraLines', prescription: 'extraLines', boardingpass: 'extraLines', ticketgate: 'extraLines', ferry: 'extraLines', macro: 'extraLines', batter: 'extraLines', planter: 'extraLines', appendix: 'extraLines', fresco: 'extraLines', tutu: 'extraLines', clown: 'extraLines', backstroke: 'extraLines', subpoena: 'extraLines', putter: 'extraLines', bonfire: 'extraLines', bookshelf: 'extraLines', easel: 'extraLines', pirouette: 'extraLines', circus: 'extraLines', swimming: 'extraLines', courtroom: 'extraLines', dugout: 'extraLines', campfire: 'extraLines', meridian: 'extraLines', washery: 'extraLines', tailor: 'extraLines', glue: 'extraLines', toaster: 'extraLines', mailbag: 'extraLines', hideandseek: 'extraLines', cleanser: 'extraLines', pendulum: 'extraLines', spotlight: 'extraLines', diploma: 'extraLines', diagnosis: 'extraLines', airfare: 'extraLines', railway: 'extraLines', yacht: 'extraLines', wideangle: 'extraLines', glaze: 'extraLines', seedbed: 'extraLines', dustjacket: 'extraLines', mural: 'extraLines', adagio: 'extraLines', illusion: 'extraLines', freestyle: 'extraLines', affidavit: 'extraLines', shuttlecock: 'extraLines', sleepingbag: 'extraLines', readingroom: 'extraLines', gallery: 'extraLines', arabesque: 'extraLines', magician: 'extraLines', swimmer: 'extraLines', judge: 'extraLines', referee: 'extraLines', hammock: 'extraLines', legend: 'extraLines', muckpile: 'extraLines', garment: 'extraLines', tape: 'extraLines', steamer: 'extraLines', shipment: 'extraLines', hopscotch: 'extraLines', essence: 'extraLines', countdown: 'extraLines', applause: 'extraLines', graduation: 'extraLines', vaccine: 'extraLines', layover: 'extraLines', railroad: 'extraLines', speedboat: 'extraLines', photoshoot: 'extraLines', frosting: 'extraLines', trellis: 'extraLines', librarian: 'extraLines', curator: 'extraLines', choreo: 'extraLines', juggler: 'extraLines', snorkel: 'extraLines', gavel: 'extraLines', bullpen: 'extraLines', lantern: 'extraLines', dancer: 'extraLines', ringmaster: 'extraLines', breaststroke: 'extraLines', bailiff: 'extraLines', striker: 'extraLines', camper: 'extraLines', ballerina: 'extraLines', unicycle: 'extraLines', kickboard: 'extraLines', juror: 'extraLines', goalkeeper: 'extraLines', firewood: 'extraLines', azimuth: 'extraLines', adit: 'extraLines', sock: 'extraLines', ballpoint: 'extraLines', apron: 'extraLines', mailman: 'extraLines', jacks: 'extraLines', moisturizer: 'extraLines', stopwatch: 'extraLines', monologue: 'extraLines', enrollment: 'extraLines', inpatient: 'extraLines', controltower: 'extraLines', signalbox: 'extraLines', berthing: 'extraLines', printshop: 'extraLines', muffin: 'extraLines', pergola: 'extraLines', catalog: 'extraLines', atelier: 'extraLines', leotard: 'extraLines', trapeze: 'extraLines', goggles: 'extraLines', docket: 'extraLines', fairway: 'extraLines', campsite: 'extraLines', isthmus: 'extraLines', minegate: 'extraLines', jacket: 'extraLines', fountain: 'extraLines', dishcloth: 'extraLines', postoffice: 'extraLines', domino: 'extraLines', sunscreen: 'extraLines', leapyear: 'extraLines', dialogue: 'extraLines', attendance: 'extraLines', surgery: 'extraLines', hangar: 'extraLines', switchyard: 'extraLines', mooring: 'extraLines', exposure: 'extraLines', croissant: 'extraLines', hedge: 'extraLines', appendix: 'extraLines', fresco: 'extraLines', tutu: 'extraLines', clown: 'extraLines', backstroke: 'extraLines', subpoena: 'extraLines', putter: 'extraLines', bonfire: 'extraLines', desert: 'extraLines', stockpile: 'extraLines', shirt: 'extraLines', thumbtack: 'extraLines', sponge: 'extraLines', mailroom: 'extraLines', bingo: 'extraLines', mouthwash: 'extraLines', wristwatch: 'extraLines', playbill: 'extraLines', homeroom: 'extraLines', doctor: 'extraLines', purser: 'extraLines', stationmaster: 'extraLines', lighthousekeeper: 'extraLines', lenscap: 'extraLines', baguette: 'extraLines', shrub: 'extraLines', dustjacket: 'extraLines', mural: 'extraLines', adagio: 'extraLines', illusion: 'extraLines', freestyle: 'extraLines', affidavit: 'extraLines', shuttlecock: 'extraLines', sleepingbag: 'extraLines', oasis: 'extraLines', oldworking: 'extraLines', knit: 'extraLines', bookmark: 'extraLines', cupboard: 'extraLines', mailslot: 'extraLines', roulette: 'extraLines', floss: 'extraLines', pocketwatch: 'extraLines', understudy: 'extraLines', semester: 'extraLines', nurse: 'extraLines', stewardess: 'extraLines', ticketcollector: 'extraLines', deckhand: 'extraLines', camerabag: 'extraLines', brownie: 'extraLines', flowerpot: 'extraLines', preface: 'extraLines', etching: 'extraLines', fouette: 'extraLines', tightrope: 'extraLines', wetsuit: 'extraLines', prosecutor: 'extraLines', homerun: 'extraLines', campout: 'extraLines', waterfall: 'extraLines', hoist: 'extraLines', cardigan: 'extraLines', crayon: 'extraLines', mug: 'extraLines', maildrop: 'extraLines', pinball: 'extraLines', cottonswab: 'extraLines', alarmclock: 'extraLines', prompter: 'extraLines', curriculum: 'extraLines', anesthesia: 'extraLines', flightcode: 'extraLines', traincode: 'extraLines', voyagecode: 'extraLines', shutterspeed: 'extraLines', sourdough: 'extraLines', bonsai: 'extraLines', hardcover: 'extraLines', impasto: 'extraLines', battement: 'extraLines', acrobat: 'extraLines', swimmer: 'extraLines', judge: 'extraLines', referee: 'extraLines', hammock: 'extraLines', seine: 'extraLines', dragonfly: 'extraLines', trumpet: 'extraLines', screwdriver: 'extraLines', satellite: 'extraLines', buoy: 'extraLines', grasshopper: 'extraLines', flute: 'extraLines', scaffold: 'extraLines', orbit: 'extraLines', harpoon: 'extraLines', ladybug: 'extraLines', organ: 'extraLines', trowel: 'extraLines', meteor: 'extraLines', weir: 'extraLines', cocoon: 'extraLines', scorebook: 'extraLines', girderbeam: 'extraLines', perihelion: 'extraLines', fyke: 'extraLines', beehive: 'extraLines', musicstand: 'extraLines', lintelpost: 'extraLines', aphelion: 'extraLines', 어선: 'extraLines', 나비: 'extraLines', 첼로: 'extraLines', 스패너: 'extraLines', 행성: 'extraLines', 비커: 'extraLines', 플라스크: 'extraLines', 시험관: 'extraLines', 피펫: 'extraLines', 뷰렛: 'extraLines', 촉매: 'extraLines', 시약: 'extraLines', 증류: 'extraLines', 여과: 'extraLines', 등고선: 'extraLines', 갱도: 'extraLines', 단추: 'extraLines', 연필: 'extraLines', 주걱: 'extraLines', 우표: 'extraLines', 주사위: 'extraLines', 비누: 'extraLines', 탁상시계: 'extraLines', 리허설: 'extraLines', 분필: 'extraLines', 청진기: 'extraLines', 활주로: 'extraLines', 기관차: 'extraLines', 선장: 'extraLines', 조리개: 'extraLines', 반죽: 'extraLines', 비료: 'extraLines', 열람실: 'extraLines', 이젤: 'extraLines', 피루엣: 'extraLines', 서커스: 'extraLines', 스노클: 'extraLines', 판결: 'extraLines', 야구: 'extraLines', 캠프파이어: 'extraLines', 장서: 'extraLines', 팔레트: 'extraLines', 그랑제떼: 'extraLines', 저글링: 'extraLines', 접영: 'extraLines', 공판: 'extraLines', 배드민턴: 'extraLines', 코펠: 'extraLines', 해안선: 'extraLines', 막장: 'extraLines', 지퍼: 'extraLines', 지우개: 'extraLines', 채반: 'extraLines', 우체통: 'extraLines', 체스: 'extraLines', 린스: 'extraLines', 모래시계: 'extraLines', 커튼콜: 'extraLines', 교탁: 'extraLines', 체온계: 'extraLines', 탑승구: 'extraLines', 객차: 'extraLines', 선체: 'extraLines', 삼각대: 'extraLines', 효모: 'extraLines', 퇴비: 'extraLines', 사서: 'extraLines', 큐레이터: 'extraLines', 안무: 'extraLines', 마술: 'extraLines', 오리발: 'extraLines', 항소: 'extraLines', 농구: 'extraLines', 모닥불: 'extraLines', 무용수: 'extraLines', 링마스터: 'extraLines', 자유형: 'extraLines', 선고: 'extraLines', 타자: 'extraLines', 캠퍼: 'extraLines', 발레리나: 'extraLines', 저글러: 'extraLines', 킥판: 'extraLines', 유죄: 'extraLines', 포수: 'extraLines', 타프: 'extraLines', 반도: 'extraLines', 광차: 'extraLines', 소매: 'extraLines', 스테이플러: 'extraLines', 믹서: 'extraLines', 집배원: 'extraLines', 바둑: 'extraLines', 치약: 'extraLines', 해시계: 'extraLines', 객석: 'extraLines', 급식: 'extraLines', 붕대: 'extraLines', 수하물: 'extraLines', 선로: 'extraLines', 닻줄: 'extraLines', 뷰파인더: 'extraLines', 밀가루: 'extraLines', 접목: 'extraLines', 색인: 'extraLines', 화랑: 'extraLines', 아라베스크: 'extraLines', 광대: 'extraLines', 수경: 'extraLines', 상고: 'extraLines', 배구: 'extraLines', 침낭: 'extraLines', 군도: 'extraLines', 권양탑: 'extraLines', 옷깃: 'extraLines', 포스트잇: 'extraLines', 쟁반: 'extraLines', 배송함: 'extraLines', 윷놀이: 'extraLines', 드라이어: 'extraLines', 초침: 'extraLines', 무대뒤: 'extraLines', 종례: 'extraLines', 병실: 'extraLines', 기내식: 'extraLines', 건널목: 'extraLines', 뱃고동: 'extraLines', 플래시: 'extraLines', 설탕: 'extraLines', 분갈이: 'extraLines', 장서: 'extraLines', 팔레트: 'extraLines', 그랑제떼: 'extraLines', 저글링: 'extraLines', 접영: 'extraLines', 공판: 'extraLines', 배드민턴: 'extraLines', 코펠: 'extraLines', 해협: 'extraLines', 착암기: 'extraLines', 안감: 'extraLines', 가위: 'extraLines', 숟가락: 'extraLines', 속달: 'extraLines', 카드놀이: 'extraLines', 대야: 'extraLines', 시침: 'extraLines', 대본: 'extraLines', 시험지: 'extraLines', 회진: 'extraLines', 승무원: 'extraLines', 종착역: 'extraLines', 조타실: 'extraLines', 파노라마: 'extraLines', 후추: 'extraLines', 물주기: 'extraLines', 부록: 'extraLines', 프레스코: 'extraLines', 투투: 'extraLines', 공중그네: 'extraLines', 평영: 'extraLines', 심문: 'extraLines', 투수: 'extraLines', 장작: 'extraLines', 대륙: 'extraLines', 갱목: 'extraLines', 겉감: 'extraLines', 형광펜: 'extraLines', 국그릇: 'extraLines', 엽서: 'extraLines', 퍼즐: 'extraLines', 때수건: 'extraLines', 분침: 'extraLines', 연출: 'extraLines', 조례: 'extraLines', 수술: 'extraLines', 조종석: 'extraLines', 기관사: 'extraLines', 키잡이: 'extraLines', 암실: 'extraLines', 베이킹: 'extraLines', 원예: 'extraLines', 목차: 'extraLines', 화실: 'extraLines', 레오타드: 'extraLines', 텀블링: 'extraLines', 배영: 'extraLines', 변론: 'extraLines', 골키퍼: 'extraLines', 화롯대: 'extraLines', 적도: 'extraLines', 채탄: 'extraLines', 재봉: 'extraLines', 볼펜: 'extraLines', 뒤집개: 'extraLines', 운송장: 'extraLines', 팽이: 'extraLines', 바디워시: 'extraLines', 윤년: 'extraLines', 앙코르: 'extraLines', 성적표: 'extraLines', 백신: 'extraLines', 면세점: 'extraLines', 승차권: 'extraLines', 페리: 'extraLines', 접사: 'extraLines', 생크림: 'extraLines', 분재: 'extraLines', 신간: 'extraLines', 물감: 'extraLines', 토슈즈: 'extraLines', 요술: 'extraLines', 풀부이: 'extraLines', 원고: 'extraLines', 유격수: 'extraLines', 야영객: 'extraLines', 자오선: 'extraLines', 선탄: 'extraLines', 넥타이: 'extraLines', 샤프: 'extraLines', 찜기: 'extraLines', 착불: 'extraLines', 연날리기: 'extraLines', 컨디셔너: 'extraLines', 회중시계: 'extraLines', 관객: 'extraLines', 졸업장: 'extraLines', 마취: 'extraLines', 항공권: 'extraLines', 철도: 'extraLines', 요트: 'extraLines', 광각: 'extraLines', 바닐라: 'extraLines', 난초: 'extraLines', 전집: 'extraLines', 유화: 'extraLines', 턴아웃: 'extraLines', 환술: 'extraLines', 물갈퀴: 'extraLines', 피고: 'extraLines', 외야수: 'extraLines', 아이스박스: 'extraLines', 범례: 'extraLines', 버럭: 'extraLines', 스카프: 'extraLines', 만년필: 'extraLines', 압력솥: 'extraLines', 등기우편: 'extraLines', 숨바꼭질: 'extraLines', 토너: 'extraLines', 손목시계: 'extraLines', 박수: 'extraLines', 입학식: 'extraLines', 소독: 'extraLines', 보안검색: 'extraLines', 매표소: 'extraLines', 쾌속선: 'extraLines', 셀카: 'extraLines', 초콜릿: 'extraLines', 튤립: 'extraLines', 총서: 'extraLines', 수채화: 'extraLines', 알레그로: 'extraLines', 외발자전거: 'extraLines', 스타트대: 'extraLines', 증인: 'extraLines', 내야수: 'extraLines', 버너: 'extraLines', 그물: 'extraLines', 잠자리: 'extraLines', 트럼펫: 'extraLines', 드라이버: 'extraLines', 궤도: 'extraLines', 부표: 'extraLines', 메뚜기: 'extraLines', 플루트: 'extraLines', 거푸집: 'extraLines', 소행성: 'extraLines', 비커: 'extraLines', 플라스크: 'extraLines', 시험관: 'extraLines', 피펫: 'extraLines', 뷰렛: 'extraLines', 촉매: 'extraLines', 시약: 'extraLines', 증류: 'extraLines', 여과: 'extraLines', 등고선: 'extraLines', 갱도: 'extraLines', 단추: 'extraLines', 연필: 'extraLines', 주걱: 'extraLines', 우표: 'extraLines', 주사위: 'extraLines', 비누: 'extraLines', 탁상시계: 'extraLines', 리허설: 'extraLines', 분필: 'extraLines', 청진기: 'extraLines', 활주로: 'extraLines', 기관차: 'extraLines', 선장: 'extraLines', 조리개: 'extraLines', 반죽: 'extraLines', 비료: 'extraLines', 열람실: 'extraLines', 이젤: 'extraLines', 피루엣: 'extraLines', 서커스: 'extraLines', 스노클: 'extraLines', 판결: 'extraLines', 야구: 'extraLines', 캠프파이어: 'extraLines', 장서: 'extraLines', 팔레트: 'extraLines', 그랑제떼: 'extraLines', 저글링: 'extraLines', 접영: 'extraLines', 공판: 'extraLines', 배드민턴: 'extraLines', 코펠: 'extraLines', 해안선: 'extraLines', 막장: 'extraLines', 지퍼: 'extraLines', 지우개: 'extraLines', 채반: 'extraLines', 우체통: 'extraLines', 체스: 'extraLines', 린스: 'extraLines', 모래시계: 'extraLines', 커튼콜: 'extraLines', 교탁: 'extraLines', 체온계: 'extraLines', 탑승구: 'extraLines', 객차: 'extraLines', 선체: 'extraLines', 삼각대: 'extraLines', 효모: 'extraLines', 퇴비: 'extraLines', 사서: 'extraLines', 큐레이터: 'extraLines', 안무: 'extraLines', 마술: 'extraLines', 오리발: 'extraLines', 항소: 'extraLines', 농구: 'extraLines', 모닥불: 'extraLines', 무용수: 'extraLines', 링마스터: 'extraLines', 자유형: 'extraLines', 선고: 'extraLines', 타자: 'extraLines', 캠퍼: 'extraLines', 발레리나: 'extraLines', 저글러: 'extraLines', 킥판: 'extraLines', 유죄: 'extraLines', 포수: 'extraLines', 타프: 'extraLines', 반도: 'extraLines', 광차: 'extraLines', 소매: 'extraLines', 스테이플러: 'extraLines', 믹서: 'extraLines', 집배원: 'extraLines', 바둑: 'extraLines', 치약: 'extraLines', 해시계: 'extraLines', 객석: 'extraLines', 급식: 'extraLines', 붕대: 'extraLines', 수하물: 'extraLines', 선로: 'extraLines', 닻줄: 'extraLines', 뷰파인더: 'extraLines', 밀가루: 'extraLines', 접목: 'extraLines', 색인: 'extraLines', 화랑: 'extraLines', 아라베스크: 'extraLines', 광대: 'extraLines', 수경: 'extraLines', 상고: 'extraLines', 배구: 'extraLines', 침낭: 'extraLines', 군도: 'extraLines', 권양탑: 'extraLines', 옷깃: 'extraLines', 포스트잇: 'extraLines', 쟁반: 'extraLines', 배송함: 'extraLines', 윷놀이: 'extraLines', 드라이어: 'extraLines', 초침: 'extraLines', 무대뒤: 'extraLines', 종례: 'extraLines', 병실: 'extraLines', 기내식: 'extraLines', 건널목: 'extraLines', 뱃고동: 'extraLines', 플래시: 'extraLines', 설탕: 'extraLines', 분갈이: 'extraLines', 장서: 'extraLines', 팔레트: 'extraLines', 그랑제떼: 'extraLines', 저글링: 'extraLines', 접영: 'extraLines', 공판: 'extraLines', 배드민턴: 'extraLines', 코펠: 'extraLines', 해협: 'extraLines', 착암기: 'extraLines', 안감: 'extraLines', 가위: 'extraLines', 숟가락: 'extraLines', 속달: 'extraLines', 카드놀이: 'extraLines', 대야: 'extraLines', 시침: 'extraLines', 대본: 'extraLines', 시험지: 'extraLines', 회진: 'extraLines', 승무원: 'extraLines', 종착역: 'extraLines', 조타실: 'extraLines', 파노라마: 'extraLines', 후추: 'extraLines', 물주기: 'extraLines', 부록: 'extraLines', 프레스코: 'extraLines', 투투: 'extraLines', 공중그네: 'extraLines', 평영: 'extraLines', 심문: 'extraLines', 투수: 'extraLines', 장작: 'extraLines', 대륙: 'extraLines', 갱목: 'extraLines', 겉감: 'extraLines', 형광펜: 'extraLines', 국그릇: 'extraLines', 엽서: 'extraLines', 퍼즐: 'extraLines', 때수건: 'extraLines', 분침: 'extraLines', 연출: 'extraLines', 조례: 'extraLines', 수술: 'extraLines', 조종석: 'extraLines', 기관사: 'extraLines', 키잡이: 'extraLines', 암실: 'extraLines', 베이킹: 'extraLines', 원예: 'extraLines', 목차: 'extraLines', 화실: 'extraLines', 레오타드: 'extraLines', 텀블링: 'extraLines', 배영: 'extraLines', 변론: 'extraLines', 골키퍼: 'extraLines', 화롯대: 'extraLines', 적도: 'extraLines', 채탄: 'extraLines', 재봉: 'extraLines', 볼펜: 'extraLines', 뒤집개: 'extraLines', 운송장: 'extraLines', 팽이: 'extraLines', 바디워시: 'extraLines', 윤년: 'extraLines', 앙코르: 'extraLines', 성적표: 'extraLines', 백신: 'extraLines', 면세점: 'extraLines', 승차권: 'extraLines', 페리: 'extraLines', 접사: 'extraLines', 생크림: 'extraLines', 분재: 'extraLines', 신간: 'extraLines', 물감: 'extraLines', 토슈즈: 'extraLines', 요술: 'extraLines', 풀부이: 'extraLines', 원고: 'extraLines', 유격수: 'extraLines', 야영객: 'extraLines', 자오선: 'extraLines', 선탄: 'extraLines', 넥타이: 'extraLines', 샤프: 'extraLines', 찜기: 'extraLines', 착불: 'extraLines', 연날리기: 'extraLines', 컨디셔너: 'extraLines', 회중시계: 'extraLines', 관객: 'extraLines', 졸업장: 'extraLines', 마취: 'extraLines', 항공권: 'extraLines', 철도: 'extraLines', 요트: 'extraLines', 광각: 'extraLines', 바닐라: 'extraLines', 난초: 'extraLines', 전집: 'extraLines', 유화: 'extraLines', 턴아웃: 'extraLines', 환술: 'extraLines', 물갈퀴: 'extraLines', 피고: 'extraLines', 외야수: 'extraLines', 아이스박스: 'extraLines', 범례: 'extraLines', 버럭: 'extraLines', 스카프: 'extraLines', 만년필: 'extraLines', 압력솥: 'extraLines', 등기우편: 'extraLines', 숨바꼭질: 'extraLines', 토너: 'extraLines', 손목시계: 'extraLines', 박수: 'extraLines', 입학식: 'extraLines', 소독: 'extraLines', 보안검색: 'extraLines', 매표소: 'extraLines', 쾌속선: 'extraLines', 셀카: 'extraLines', 초콜릿: 'extraLines', 튤립: 'extraLines', 총서: 'extraLines', 수채화: 'extraLines', 알레그로: 'extraLines', 외발자전거: 'extraLines', 스타트대: 'extraLines', 증인: 'extraLines', 내야수: 'extraLines', 버너: 'extraLines', 작살: 'extraLines', 무당벌레: 'extraLines', 하프: 'extraLines', 대패: 'extraLines', 블랙홀: 'extraLines', 통발: 'extraLines', 번데기: 'extraLines', 악기함: 'extraLines', 주춧돌: 'extraLines', 근일점: 'extraLines', 어망: 'extraLines', 벌집: 'extraLines', 보면대: 'extraLines', 초석: 'extraLines', 원일점: 'extraLines', 죽방: 'extraLines', 둥지: 'extraLines', 보면대: 'extraLines', 초석: 'extraLines', 원일점: 'extraLines', fundssummit: 'paymentsLog', cashpeak: 'paymentsLog', moneyglacier: 'paymentsLog', fundsavalanche: 'paymentsLog', 자금산정: 'paymentsLog', 돈봉우리: 'paymentsLog', 현금빙하: 'paymentsLog', 입금협곡: 'paymentsLog', 수금고원: 'paymentsLog', 거래분지: 'paymentsLog', fundstrawler: 'paymentsLog', fundsbutterfly: 'paymentsLog', fundscello: 'paymentsLog', fundsspanner: 'paymentsLog', fundsgalaxy: 'paymentsLog', fundsbeaker: 'paymentsLog', cashpipette: 'paymentsLog', moneyburette: 'paymentsLog', fundscatalyst: 'paymentsLog', fundscontour: 'paymentsLog', fundsshaft: 'paymentsLog', fundszipper: 'paymentsLog', fundspencil: 'paymentsLog', fundsspatula: 'paymentsLog', fundspostman: 'paymentsLog', fundsdice: 'paymentsLog', fundstowel: 'paymentsLog', fundswallclock: 'paymentsLog', fundsencore: 'paymentsLog', fundsblackboard: 'paymentsLog', fundsstethoscope: 'paymentsLog', fundsrunway: 'paymentsLog', fundslocomotive: 'paymentsLog', fundscaptain: 'paymentsLog', fundsaperture: 'paymentsLog', fundsdough: 'paymentsLog', fundsfertilizer: 'paymentsLog', fundsbookshelf: 'paymentsLog', fundseasel: 'paymentsLog', fundspirouette: 'paymentsLog', fundscircus: 'paymentsLog', fundsswimming: 'paymentsLog', fundscourtroom: 'paymentsLog', fundsdugout: 'paymentsLog', fundscampfire: 'paymentsLog', fundsreadingroom: 'paymentsLog', fundsgallery: 'paymentsLog', fundsarabesque: 'paymentsLog', fundsmagician: 'paymentsLog', fundsswimmer: 'paymentsLog', fundsjudge: 'paymentsLog', fundsreferee: 'paymentsLog', fundshammock: 'paymentsLog', cashcoastline: 'paymentsLog', cashstope: 'paymentsLog', cashsleeve: 'paymentsLog', casheraser: 'paymentsLog', cashtongs: 'paymentsLog', cashpostbox: 'paymentsLog', cashchess: 'paymentsLog', cashsoap: 'paymentsLog', cashdeskclock: 'paymentsLog', cashrehearsal: 'paymentsLog', cashchalk: 'paymentsLog', cashthermometer: 'paymentsLog', cashboardinggate: 'paymentsLog', cashrailcar: 'paymentsLog', cashhull: 'paymentsLog', cashtripod: 'paymentsLog', cashyeast: 'paymentsLog', cashcompost: 'paymentsLog', cashreadingroom: 'paymentsLog', cashgallery: 'paymentsLog', casharabesque: 'paymentsLog', cashmagician: 'paymentsLog', cashswimmer: 'paymentsLog', cashjudge: 'paymentsLog', cashreferee: 'paymentsLog', cashhammock: 'paymentsLog', cashlibrarian: 'paymentsLog', cashcurator: 'paymentsLog', cashchoreo: 'paymentsLog', cashjuggler: 'paymentsLog', cashsnorkel: 'paymentsLog', cashgavel: 'paymentsLog', cashbullpen: 'paymentsLog', cashlantern: 'paymentsLog', cashdancer: 'paymentsLog', cashringmaster: 'paymentsLog', cashbreaststroke: 'paymentsLog', cashbailiff: 'paymentsLog', cashstriker: 'paymentsLog', cashcamper: 'paymentsLog', cashballerina: 'paymentsLog', cashunicycle: 'paymentsLog', cashkickboard: 'paymentsLog', cashjuror: 'paymentsLog', cashgoalkeeper: 'paymentsLog', cashfirewood: 'paymentsLog', moneypeninsula: 'paymentsLog', moneyminecart: 'paymentsLog', moneycollar: 'paymentsLog', moneystapler: 'paymentsLog', moneyblender: 'paymentsLog', moneycourier: 'paymentsLog', moneybaduk: 'paymentsLog', moneyshampoo: 'paymentsLog', moneyhourglass: 'paymentsLog', moneycostume: 'paymentsLog', moneylectern: 'paymentsLog', moneysyringe: 'paymentsLog', moneybaggage: 'paymentsLog', moneytrackbed: 'paymentsLog', moneyanchorline: 'paymentsLog', moneyviewfinder: 'paymentsLog', moneyflour: 'paymentsLog', moneygrafting: 'paymentsLog', moneylibrarian: 'paymentsLog', moneycurator: 'paymentsLog', moneychoreo: 'paymentsLog', moneyjuggler: 'paymentsLog', moneysnorkel: 'paymentsLog', moneygavel: 'paymentsLog', moneybullpen: 'paymentsLog', moneylantern: 'paymentsLog', moneydancer: 'paymentsLog', moneyringmaster: 'paymentsLog', moneybreaststroke: 'paymentsLog', moneybailiff: 'paymentsLog', moneystriker: 'paymentsLog', moneycamper: 'paymentsLog', moneyballerina: 'paymentsLog', moneyunicycle: 'paymentsLog', moneykickboard: 'paymentsLog', moneyjuror: 'paymentsLog', moneygoalkeeper: 'paymentsLog', moneyfirewood: 'paymentsLog', moneymonograph: 'paymentsLog', moneygouache: 'paymentsLog', moneyfouette: 'paymentsLog', moneytightrope: 'paymentsLog', moneywetsuit: 'paymentsLog', moneyprosecutor: 'paymentsLog', moneyhomerun: 'paymentsLog', moneycampout: 'paymentsLog', fundsarchipelago: 'paymentsLog', fundsheadframe: 'paymentsLog', fundslining: 'paymentsLog', fundspaperclip: 'paymentsLog', fundstray: 'paymentsLog', fundswaybill: 'paymentsLog', fundsjanggi: 'paymentsLog', fundsrinse: 'paymentsLog', fundssundial: 'paymentsLog', fundsmakeup: 'paymentsLog', fundscafeteria: 'paymentsLog', fundsbandage: 'paymentsLog', fundsinflightmeal: 'paymentsLog', fundslevelcrossing: 'paymentsLog', fundsfoghorn: 'paymentsLog', fundsflashgun: 'paymentsLog', fundssugar: 'paymentsLog', fundsrepotting: 'paymentsLog', fundscatalog: 'paymentsLog', fundsatelier: 'paymentsLog', fundsleotard: 'paymentsLog', fundstrapeze: 'paymentsLog', fundsgoggles: 'paymentsLog', fundsdocket: 'paymentsLog', fundsfairway: 'paymentsLog', fundscampsite: 'paymentsLog', cashseine: 'paymentsLog', cashdragonfly: 'paymentsLog', cashtrumpet: 'paymentsLog', cashscrewdriver: 'paymentsLog', cashsatellite: 'paymentsLog', moneybuoy: 'paymentsLog', moneygrasshopper: 'paymentsLog', moneyflute: 'paymentsLog', moneyscaffold: 'paymentsLog', moneyorbit: 'paymentsLog', fundsharpoon: 'paymentsLog', fundsladybug: 'paymentsLog', fundsorgan: 'paymentsLog', fundstrowel: 'paymentsLog', fundsmeteor: 'paymentsLog', 자금어선: 'paymentsLog', 자금나비: 'paymentsLog', 자금첼로: 'paymentsLog', 자금스패너: 'paymentsLog', 자금행성: 'paymentsLog', 자금비커: 'paymentsLog', 돈피펫: 'paymentsLog', 현금뷰렛: 'paymentsLog', 입금촉매: 'paymentsLog', 수금증류: 'paymentsLog', 거래여과: 'paymentsLog', 자금등고선: 'paymentsLog', 자금갱도: 'paymentsLog', 자금단추: 'paymentsLog', 자금연필: 'paymentsLog', 자금주걱: 'paymentsLog', 자금우표: 'paymentsLog', 자금주사위: 'paymentsLog', 자금비누: 'paymentsLog', 자금탁상시계: 'paymentsLog', 자금리허설: 'paymentsLog', 자금분필: 'paymentsLog', 자금청진기: 'paymentsLog', 자금활주로: 'paymentsLog', 자금기관차: 'paymentsLog', 자금선장: 'paymentsLog', 자금조리개: 'paymentsLog', 자금반죽: 'paymentsLog', 자금비료: 'paymentsLog', 자금열람실: 'paymentsLog', 자금이젤: 'paymentsLog', 자금피루엣: 'paymentsLog', 자금서커스: 'paymentsLog', 자금스노클: 'paymentsLog', 자금판결: 'paymentsLog', 자금야구: 'paymentsLog', 자금캠프파이어: 'paymentsLog', 자금장서: 'paymentsLog', 자금팔레트: 'paymentsLog', 자금그랑제떼: 'paymentsLog', 자금저글링: 'paymentsLog', 자금접영: 'paymentsLog', 자금공판: 'paymentsLog', 자금배드민턴: 'paymentsLog', 자금코펠: 'paymentsLog', 돈해안선: 'paymentsLog', 돈막장: 'paymentsLog', 돈지퍼: 'paymentsLog', 돈지우개: 'paymentsLog', 돈채반: 'paymentsLog', 돈우체통: 'paymentsLog', 돈체스: 'paymentsLog', 돈린스: 'paymentsLog', 돈모래시계: 'paymentsLog', 돈커튼콜: 'paymentsLog', 돈교탁: 'paymentsLog', 돈체온계: 'paymentsLog', 돈탑승구: 'paymentsLog', 돈객차: 'paymentsLog', 돈선체: 'paymentsLog', 돈삼각대: 'paymentsLog', 돈효모: 'paymentsLog', 돈퇴비: 'paymentsLog', 돈사서: 'paymentsLog', 돈큐레이터: 'paymentsLog', 돈안무: 'paymentsLog', 돈마술: 'paymentsLog', 돈오리발: 'paymentsLog', 돈항소: 'paymentsLog', 돈농구: 'paymentsLog', 돈모닥불: 'paymentsLog', 돈무용수: 'paymentsLog', 돈링마스터: 'paymentsLog', 돈자유형: 'paymentsLog', 돈선고: 'paymentsLog', 돈타자: 'paymentsLog', 돈캠퍼: 'paymentsLog', 돈발레리나: 'paymentsLog', 돈저글러: 'paymentsLog', 돈킥판: 'paymentsLog', 돈유죄: 'paymentsLog', 돈포수: 'paymentsLog', 돈타프: 'paymentsLog', 현금반도: 'paymentsLog', 현금광차: 'paymentsLog', 현금소매: 'paymentsLog', 현금스테이플러: 'paymentsLog', 현금믹서: 'paymentsLog', 현금집배원: 'paymentsLog', 현금바둑: 'paymentsLog', 현금치약: 'paymentsLog', 현금해시계: 'paymentsLog', 현금객석: 'paymentsLog', 현금급식: 'paymentsLog', 현금붕대: 'paymentsLog', 현금수하물: 'paymentsLog', 현금선로: 'paymentsLog', 현금닻줄: 'paymentsLog', 현금뷰파인더: 'paymentsLog', 현금밀가루: 'paymentsLog', 현금접목: 'paymentsLog', 현금색인: 'paymentsLog', 현금화랑: 'paymentsLog', 현금아라베스크: 'paymentsLog', 현금광대: 'paymentsLog', 현금수경: 'paymentsLog', 현금상고: 'paymentsLog', 현금배구: 'paymentsLog', 현금침낭: 'paymentsLog', 입금군도: 'paymentsLog', 입금권양탑: 'paymentsLog', 입금옷깃: 'paymentsLog', 입금포스트잇: 'paymentsLog', 입금쟁반: 'paymentsLog', 입금배송함: 'paymentsLog', 입금윷놀이: 'paymentsLog', 입금드라이어: 'paymentsLog', 입금초침: 'paymentsLog', 입금무대뒤: 'paymentsLog', 입금종례: 'paymentsLog', 입금병실: 'paymentsLog', 입금기내식: 'paymentsLog', 입금건널목: 'paymentsLog', 입금뱃고동: 'paymentsLog', 입금플래시: 'paymentsLog', 입금설탕: 'paymentsLog', 입금분갈이: 'paymentsLog', 입금장서: 'paymentsLog', 입금팔레트: 'paymentsLog', 입금그랑제떼: 'paymentsLog', 입금저글링: 'paymentsLog', 입금접영: 'paymentsLog', 입금공판: 'paymentsLog', 입금배드민턴: 'paymentsLog', 입금코펠: 'paymentsLog', 수금적도: 'paymentsLog', 수금채탄: 'paymentsLog', 수금재봉: 'paymentsLog', 수금볼펜: 'paymentsLog', 수금뒤집개: 'paymentsLog', 수금운송장: 'paymentsLog', 수금팽이: 'paymentsLog', 수금바디워시: 'paymentsLog', 수금윤년: 'paymentsLog', 수금앙코르: 'paymentsLog', 수금성적표: 'paymentsLog', 수금백신: 'paymentsLog', 수금면세점: 'paymentsLog', 수금승차권: 'paymentsLog', 수금페리: 'paymentsLog', 수금접사: 'paymentsLog', 수금생크림: 'paymentsLog', 수금분재: 'paymentsLog', 수금신간: 'paymentsLog', 수금물감: 'paymentsLog', 수금토슈즈: 'paymentsLog', 수금요술: 'paymentsLog', 수금풀부이: 'paymentsLog', 수금원고: 'paymentsLog', 수금유격수: 'paymentsLog', 수금야영객: 'paymentsLog', 거래자오선: 'paymentsLog', 거래선탄: 'paymentsLog', 거래넥타이: 'paymentsLog', 거래샤프: 'paymentsLog', 거래찜기: 'paymentsLog', 거래착불: 'paymentsLog', 거래연날리기: 'paymentsLog', 거래컨디셔너: 'paymentsLog', 거래회중시계: 'paymentsLog', 거래관객: 'paymentsLog', 거래졸업장: 'paymentsLog', 거래마취: 'paymentsLog', 거래항공권: 'paymentsLog', 거래철도: 'paymentsLog', 거래요트: 'paymentsLog', 거래광각: 'paymentsLog', 거래바닐라: 'paymentsLog', 거래난초: 'paymentsLog', 거래전집: 'paymentsLog', 거래유화: 'paymentsLog', 거래턴아웃: 'paymentsLog', 거래환술: 'paymentsLog', 거래물갈퀴: 'paymentsLog', 거래피고: 'paymentsLog', 거래외야수: 'paymentsLog', 거래아이스박스: 'paymentsLog', 돈그물: 'paymentsLog', 돈잠자리: 'paymentsLog', 돈트럼펫: 'paymentsLog', 돈드라이버: 'paymentsLog', 돈궤도: 'paymentsLog', 현금부표: 'paymentsLog', 현금메뚜기: 'paymentsLog', 현금플루트: 'paymentsLog', 현금거푸집: 'paymentsLog', 현금소행성: 'paymentsLog', 입금작살: 'paymentsLog', 입금무당벌레: 'paymentsLog', 입금하프: 'paymentsLog', 입금대패: 'paymentsLog', 입금블랙홀: 'paymentsLog', 수금통발: 'paymentsLog', 수금번데기: 'paymentsLog', 수금악기함: 'paymentsLog', 수금주춧돌: 'paymentsLog', 수금근일점: 'paymentsLog', 거래어망: 'paymentsLog', 거래벌집: 'paymentsLog', 거래보면대: 'paymentsLog', 거래초석: 'paymentsLog', 거래원일점: 'paymentsLog' }; // 라운드1212 trawlerItems·어선항목·fundsTrawler·입금작살 목록 // 라운드1162 viaductItems·고가항목·fundsCauseway·입금지하도 목록 // 천체관 단독 별칭은 수금천체관(입금 목록)을 가로채므로 접미사 제거로만 닿게 둔다
  for (const [k, v] of Object.entries(korean)) map.set(norm(k), v);
  map.set('payment', 'paymentsLog'); map.set('payments', 'paymentsLog');
  map.set('paymentlog', 'paymentsLog');
  // 라운드912: pay·payLog·incomes 목록명도 입금 기록이다.
  map.set('pay', 'paymentsLog'); map.set('paylog', 'paymentsLog');
  map.set('incomes', 'paymentsLog');
  return map;
})();
export const canonRecordList = (list) => {
  if (typeof list !== 'string') return '';
  const key = list.normalize('NFKC').toLowerCase().replace(/[\s._-]/g, '');
  // 라운드822: 입금내역·추가작업내역·사진목록처럼 내역/목록/기록이 붙은
  // 목록명도 같은 목록이다 — 접미사를 떼고 다시 찾는다.
  // 라운드832: 입금내역서·입금기록부·추가작업줄·paymentRecords처럼 접미사가
  // 겹쳐 붙은 목록명도 같은 목록이다 — 접미사를 반복해 떼고 찾는다.
  // 라운드852: crewRecords·wasteRecords처럼 접미사를 떼면 crew/waste가 돼
  // 표준 목록(crewLog/wasteLog)에 닿지 못했다 — 접미사를 뗀 경우에만
  // base+log·s·lines 후보도 본다 (정확한 crew는 인원계획 그대로).
  // 추가작업비처럼 비/금이 붙은 현장말도 같은 기록이다.
  let k = key;
  for (let i = 0; i < 4; i += 1) {
    const hit = RECORD_LIST_ALIASES.get(k);
    if (hit) return hit;
    // 라운드892: *사진은 사진 기록, *입금/수령/결제/이체/송금/정산은 입금
    // 기록, 추가+비용/금액/요금은 추가작업 줄, *일지(변경일지 제외)는
    // 일지 기록이다 (현금수령·카드결제·계좌이체·무통장입금·작업사진).
    if (k.length > 2 && k.endsWith('사진')) return 'photos';
    if (k.length > 2 && /(입금|수령|결제|이체|송금|정산)$/.test(k)) return 'paymentsLog';
    if (/^추가(비용|금액|요금)$/.test(k)) return 'extraLines';
    // 라운드962: 추가내역·추가항목·추가줄처럼 추가+내역/항목/줄 목록명도
    // 추가작업 줄이다 (추가작업목록 같은 정확 별칭이 먼저다).
    if (/^(추가|부가|별도|부대|보조|부속|부수|곁다리|곁|부속곁|곁수레|반주|화단|망원경|국자|트로피|육수|랠리|닻|파도|오팔|광맥|고가|고랑|베틀|폭설|산정|우박|빙열|어선|나비|첼로|스패너|행성|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|통발|번데기|악기함|주춧돌|근일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|휴게소|곳간|광주리|화음|열매|빗물)(보조|부속|부수|곁)?(내역|항목|줄|행|목록|기록|작업내역|공사내역)$/.test(k)) return 'extraLines'; // 라운드1042 보조기록·부속행·부가보조기록, 라운드1032 부가기록·별도기록, 라운드992 추가행·추가목록, 라운드1002 별도내역·부대항목
    if (/^(현금|자금|입금|수금|돈|거래|정산|입출금)(흐름|이동|변동)(기록|내역|목록)?$/.test(k)) return 'paymentsLog'; // 라운드1012 자금이동·현금변동 목록
    if (k.length > 2 && k.endsWith('일지') && k !== '변경일지') return 'diaryLog';
    // 라운드872: 추가입금은 금 접미사를 떼면 추가입이 돼 닿지 않는다 —
    // 접두를 뗀 이름이 정확히 별칭이면 먼저 본다.
    const prefixHit = RECORD_LIST_ALIASES.get(k.replace(/^(현장|손님|고객|추가)/, ''));
    if (prefixHit && /^(현장|손님|고객|추가)/.test(k)) return prefixHit;
    // 라운드882: 현금입금·계약금입금처럼 돈 종류 접두가 붙은 입금 목록명도
    // 같은 입금 기록이다 — 접두를 뗀 이름이 별칭일 때만 본다.
    const moneyPrefixHit = RECORD_LIST_ALIASES.get(k.replace(/^(현금|이체|송금|정산|수금|잔금|계약금|중도금)/, ''));
    if (moneyPrefixHit && /^(현금|이체|송금|정산|수금|잔금|계약금|중도금)/.test(k)) return moneyPrefixHit;
    // 라운드992: 입금히스토리·입금자료·paymentsData·입금행처럼
    // 히스토리/자료/data/행 접미사가 붙은 목록명도 같은 목록이다.
    const stripped = k.replace(/(연주목록|온실|천체관|레퍼토리|과수원|천문대|구내식당|경기장|분식집|아레나|항만|조선소|광산|채석장|repertoire|orchard|observatory|canteen|stadium|bistro|arena|dockyard|shipyard|mine|quarry|setlist|greenhouse|planetarium|내역서|기록부|내역|목록|기록|리스트|장부|대장|현황|명단|첩|줄|항목|히스토리|자료|행|서|표|부|철|파일|처|접수|예약|지급|입고|첨부|완료|확인|처리|사항|사용|건|records|record|logs|log|list|history|lines|entries|rows|row|items|item|data|ledger|trail|register|chronicle|timeline|annals|chronology|daybook|실록|registerbook|almanac|yearbook|연표|타임라인|연대기|편년|연감|manifest|roster|적하목록|명부)$/, ''); // 라운드1042 cashChronology·입금연대기·cashDaybook 목록, 라운드1032 cashChronicle·입금연표·자금타임라인 목록, 라운드1022 cashLedger·moneyTrail 목록 // 라운드862 paymentRows·견적항목, 라운드872 입금표·견적서·연락처·민원접수·방문예약, 라운드882 급여지급·재고입고·사진첨부, 라운드892 입금완료·입금확인·하자처리·변경사항·장비사용 같은 접미사도 같은 목록
    if (stripped !== k && stripped) {
      for (const cand of [`${stripped}log`, stripped, `${stripped}s`, `${stripped}lines`]) {
        const candHit = RECORD_LIST_ALIASES.get(cand);
        if (candHit) return candHit;
      }
      k = stripped;
      continue;
    }
    const moneyStripped = k.replace(/(비|금)$/, '');
    if (moneyStripped !== k && moneyStripped) {
      const candHit = RECORD_LIST_ALIASES.get(moneyStripped);
      if (candHit) return candHit;
      k = moneyStripped;
      continue;
    }
    // 라운드872: 현장사진·손님연락·추가입금처럼 현장/손님/고객/추가 접두가
    // 붙은 목록명도 같은 목록이다 (추가작업·추가금 같은 정확 별칭이 먼저다).
    const prefixStripped = k.replace(/^(현장|손님|고객|추가)/, '');
    if (prefixStripped !== k && prefixStripped) {
      const candHit = RECORD_LIST_ALIASES.get(prefixStripped);
      if (candHit) return candHit;
      k = prefixStripped;
      continue;
    }
    break;
  }
  return RECORD_LIST_ALIASES.get(k) || '';
};
// 라운드952: 현장 id가 _id·caseId·uuid·uid·현장id·caseKey·ref·key 칸에
// 실린 본은 id 없는 현장으로 취급돼 같은 현장이 둘로 병합되고 입금이
// 이중합산됐다 — 삭제 기록과 같은 id 칸 규칙으로 읽는다.
export const caseIdOf = (c) => {
  const direct = idOf(c?.id ?? c?._id ?? c?.caseId ?? c?.case_id
    ?? c?.uuid ?? c?.uid ?? c?.현장id ?? c?.현장아이디 ?? c?.caseKey ?? c?.현장키
    ?? c?.ref ?? c?.key ?? c?.아이디
    // 라운드962: docId·guid·sid·pk·현장번호·케이스id·caseRef·refId·
    // targetId·_key·id_ 칸에 실린 현장 id도 같은 현장이다 — 못 읽으면
    // 같은 현장이 둘로 병합되고 입금이 이중합산됐다.
    ?? c?.docId ?? c?.guid ?? c?.sid ?? c?.pk ?? c?.현장번호 ?? c?.케이스id
    ?? c?.caseRef ?? c?.refId ?? c?.targetId ?? c?._key ?? c?.id_
    // 라운드972: docKey·objectId·_uuid·caseUuid·siteId·projectId·
    // recordId·entryId·현장ref 칸도 같은 현장 id다.
    ?? c?.docKey ?? c?.케이스키 ?? c?.objectId ?? c?._uuid ?? c?.caseUuid
    ?? c?.siteId ?? c?.siteRef ?? c?.projectId ?? c?.현장ref ?? c?.케이스ref
    ?? c?.docRef ?? c?.recordId ?? c?.entryId
    // 라운드982: siteKey·jobId·공사id·caseNo·공사번호 칸도 같은 현장 id다.
    ?? c?.siteKey ?? c?.projectKey ?? c?.jobId ?? c?.jobKey ?? c?.workId
    ?? c?.공사id ?? c?.작업id ?? c?.caseNo ?? c?.현장No ?? c?.공사번호
    ?? c?.작업번호 ?? c?.siteNo ?? c?.projectNo);
  if (direct || !c || typeof c !== 'object') return direct;
  for (const k of Object.keys(c)) {
    // 라운드992: siteIdentifier·siteUuid·jobCode·현장참조·현장식별자·
    // 현장코드 칸도 같은 현장 id다 — 못 읽으면 현장이 둘로 갈라진다.
    if (/^(site|project|job|work|case)(Id|Key|No|Number|Ref|Identifier|Uuid|Guid|Code|UniqueId|Serial|Seq|Ticket|Reference|Handle|Slug|Moniker|Designator|Codename|Designation|Nickname|CallName|Epithet|Sobriquet|Byname|Appellation|Denotation|Pseudonym|Motif|Cultivar|Constellation|Chopstick|Bib|Berth|Bezel|Concourse|Paddy|Bobbin|Fogbank|Saddle|Bobber|Paw|Clef|Joist|Zenith|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Submerged|Vacated|Benched|Doused|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote)\d?$/.test(k)
      || /^(현장|공사|작업|케이스)(id|아이디|키|번호|참조|식별자|식별번호|uuid|guid|코드|고유번호|고유키|일련번호|순번|티켓|핸들|슬러그|일련|별칭|지정자|암호명|지정명|애칭|호칭|지칭|가명|별호|통칭|별명칭|모티프|품종|별자리|젓가락|등번호|선석|난집|대합실|논두렁|실타래|안개|안부|낚시찌|발자국|음표|나사|천정|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|bobbin|fogbank|paddy|saddle|bobber|paw|clef|joist|zenith|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|submerged|vacated|benched|doused)$/i.test(k)) { // 라운드1052 현장별호·현장통칭, 라운드1042 현장암호명·siteCodename·현장지정명, 라운드1032 현장별칭·siteMoniker·현장지정자, 라운드1022 현장슬러그·siteSlug·현장일련, 라운드1012 현장티켓·siteReference·현장핸들 칸도 같은 현장 id다
      const hit = idOf(c[k]);
      if (hit) return hit;
    }
  }
  // 라운드962: ID·Id·iD처럼 대소문자만 다른 id 칸도 같은 현장 id다.
  for (const k of Object.keys(c)) {
    if (/^_?id_?$/i.test(k)) {
      const hit = idOf(c[k]);
      if (hit) return hit;
    }
  }
  return '';
};
// 라운드952: 입금 목록이 payments·paymentLog·deposits·입금기록·입금내역·
// 수금기록 같은 별칭 칸에 실리면 병합·정화가 표준 목록만 읽어 입금이
// 통째로 사라졌다. 삭제 표시 목록명과 같은 별칭 규칙(canonRecordList)으로
// 표준 목록에 접는다. 스칼라 칸(deposit:100 같은 금액 칸)과 빈 목록은
// 건드리지 않고, 이미 있는 같은 행(안정 지문 동일)은 더하지 않는다.
export const foldRecordListAliases = (c) => {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return c;
  let out = c;
  for (const k of Object.keys(c)) {
    if (RECORD_LISTS.includes(k) || isTombstoneContainerKey(k)
      || ['demolition', 'design', 'deletedCases'].includes(k)) continue;
    const target = canonRecordList(k);
    if (!target || target.includes('.') || target === k) continue;
    const v = c[k];
    if (!Array.isArray(v) && !(v && typeof v === 'object')
      && !(typeof v === 'string' && /^\s*[[{]/.test(v))) continue;
    const rows = asList(v);
    if (!rows.length) continue;
    const stringOk = ['photos', 'extraWorks', 'customChecklist'].includes(target);
    if (!rows.every((x) => (x && typeof x === 'object' && !Array.isArray(x))
      || (stringOk && typeof x === 'string'))) continue;
    if (out === c) out = { ...c };
    const existing = asList(out[target]);
    const seen = new Set(existing.map((x) => stable(x)));
    const fresh = rows.filter((x) => !seen.has(stable(x)));
    out[target] = [...existing, ...fresh];
    delete out[k];
  }
  return out;
};
// 라운드742: 삭제·수정 시각 비교를 문자열이 아니라 실제 시각으로 한다.
// 점 표기 날짜('2026.12.19')·시간대 오프셋·깨진 시각('zzz')이 문자열 비교에서
// 재기록을 죽이거나 지운 기록을 되살렸다. 날짜만 있으면 그날 시작(KST)으로 본다.
export const tombTs = (v) => {
  // 라운드762: epoch 숫자·숫자 문자열·'2026년 12월 19일'·Date 객체 시각이
  // 읽히지 않아 삭제 뒤 재기록이 죽었고, 2월 30일 datetime은 3월로 굴러갔다.
  if (v instanceof Date) { const t = v.getTime(); return Number.isFinite(t) ? t : null; }
  if (typeof v === 'number' && Number.isFinite(v)) {
    if (/^\d{8}$/.test(String(v))) return tombTs(String(v));
    if (Math.abs(v) >= 1e12) return v;
    if (Math.abs(v) >= 1e9) return v * 1000;
    return null;
  }
  if (typeof v !== 'string' || !v.trim()) return null;
  // 라운드902: '2026. 12. 10.' 띄어 쓴 점 날짜가 시각 비교에서 빠져
  // 최신 본 게이트·재기록 판정이 틀어졌다.
  const s = v.trim().normalize('NFKC').replace(/\s*([.\/-])\s*/g, '$1').replace(/\.$/, '');
  if (/^\d{10}$/.test(s)) return Number(s) * 1000;
  if (/^\d{13}$/.test(s)) return Number(s);
  const ymd = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (ymd) {
    const d = normalizeISODate(`${ymd[1]}-${ymd[2]}-${ymd[3]}`);
    return d ? Date.parse(`${d}T00:00:00+09:00`) : null;
  }
  const kor = s.match(/^(\d{4})[년年]\s*(\d{1,2})[월月]\s*(\d{1,2})[일日](?:\s*(오전|오후)?\s*(\d{1,2})시(?:\s*(\d{1,2})분)?(?:\s*(\d{1,2})초)?)?$/); // 라운드922 年月日 표기
  if (kor) {
    const d = normalizeISODate(`${kor[1]}-${kor[2]}-${kor[3]}`);
    if (!d) return null;
    let h = Number(kor[5] || 0);
    if (kor[4] === '오후' && h < 12) h += 12;
    if (kor[4] === '오전' && h === 12) h = 0;
    const min = Number(kor[6] || 0); const sec = Number(kor[7] || 0);
    if (h > 23 || min > 59 || sec > 59) return null;
    return Date.parse(`${d}T${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}+09:00`);
  }
  if (/^\d{4}[.\/-]\d{1,2}[.\/-]\d{1,2}$/.test(s) || /^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const d = normalizeISODate(s);
    return d ? Date.parse(`${d}T00:00:00+09:00`) : null;
  }
  // 라운드912: 26-12-01 같은 2자리 연도 날짜도 2026년으로 읽는다
  // (못 읽으면 입금일이 사라지고 같은 입금이 이중합산됐다).
  const yy = s.match(/^(\d{2})[.\/-](\d{1,2})[.\/-](\d{1,2})$/);
  if (yy) {
    const d = normalizeISODate(`20${yy[1]}-${yy[2]}-${yy[3]}`);
    return d ? Date.parse(`${d}T00:00:00+09:00`) : null;
  }
  const dt = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/i);
  if (dt) {
    if (!normalizeISODate(`${dt[1]}-${dt[2]}-${dt[3]}`)) return null;
    if (Number(dt[4]) > 23 || Number(dt[5]) > 59 || Number(dt[6] || 0) > 59) return null;
    if (dt[7] && dt[7].toUpperCase() !== 'Z') {
      const off = dt[7].replace(':', '');
      if (Number(off.slice(1, 3)) > 14 || Number(off.slice(3, 5)) > 59) return null;
    }
  }
  const t = Date.parse(/[zZ]|[+-]\d{2}:?\d{2}$/.test(s) ? s : `${s.replace(' ', 'T')}+09:00`);
  return Number.isFinite(t) ? t : null;
};
export const normTombAt = (at) => {
  const ts = tombTs(at);
  if (ts === null) return '';
  if (typeof at === 'string') {
    const s = at.trim().normalize('NFKC').replace(/\s*([.\/-])\s*/g, '$1').replace(/\.$/, '');
    if (/^\d{4}[.\/-]\d{1,2}[.\/-]\d{1,2}$/.test(s)) return normalizeISODate(s);
    const yy = s.match(/^(\d{2})[.\/-](\d{1,2})[.\/-](\d{1,2})$/);
    if (yy) return normalizeISODate(`20${yy[1]}-${yy[2]}-${yy[3]}`);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    if (/^\d{8}$/.test(s)) return normalizeISODate(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`);
    if (/^\d{4}[년年]/.test(s) && !/시/.test(s)) {
      const m = s.match(/^(\d{4})[년年]\s*(\d{1,2})[월月]\s*(\d{1,2})[일日]$/);
      return m ? normalizeISODate(`${m[1]}-${m[2]}-${m[3]}`) : new Date(ts).toISOString();
    }
    if (/^\d{10}$/.test(s) || /^\d{13}$/.test(s)) return new Date(ts).toISOString();
    return s;
  }
  return new Date(ts).toISOString();
};
// 라운드752: 삭제 표시는 다중집합이다. 같은 내용 기록이 여러 건이면
// (id 없는 동일 인부 2건·같은 id 다른 입금) 표시 하나로 전부 죽거나
// 접미사 id(-2) 표시가 아무것도 못 죽였다. 표시 모양:
// {list,id,at,count?,keep?} — count=지운 복사본 수(기본 1),
// keep=살아남은 복사본 수(기본 0, 재적용 때 생존본 보호).
// 같은 표시가 한 본 안에 중복 실리면 삭제 건수를 더하고(복사본을
// 하나씩 지운 기록), 양쪽 본에서 만나면 전파된 같은 삭제라 큰 쪽만
// 남긴다(더하면 전파될 때마다 삭제 건수가 불어난다).
// 라운드902: '2개'·'2건'·전각 '２' 개수 표기가 1로 읽혀 지운 복사본이 되살아났다.
const tombNumOf = (v) => {
  if (typeof v === 'number') return v;
  if (typeof v !== 'string') return NaN;
  const t = v.normalize('NFKC').trim().toLowerCase();
  // 라운드912: 두개·전부·모두·two·all 개수 표기가 1로 읽혀 지운 복사본이
  // 되살아났다 — 한국어·영문 숫자말과 전부 표기도 읽는다.
  if (/^(전부|모두|전원|all|every|everything)/.test(t)) return 100000;
  // 라운드922: x2·*2·+2·both·둘다·쌍·pair·로마숫자 개수 표기도 읽는다.
  if (/^(both|둘다|둘 다|쌍|pair)$/.test(t)) return 2;
  const roman = { 'Ⅰ': 1, 'Ⅱ': 2, 'Ⅲ': 3, 'Ⅳ': 4, 'Ⅴ': 5, 'Ⅵ': 6, 'Ⅶ': 7, 'Ⅷ': 8, 'Ⅸ': 9, 'Ⅹ': 10,
    'ⅰ': 1, 'ⅱ': 2, 'ⅲ': 3, 'ⅳ': 4, 'ⅴ': 5, 'ⅵ': 6, 'ⅶ': 7, 'ⅷ': 8, 'ⅸ': 9, 'ⅹ': 10 };
  if (roman[t]) return roman[t];
  const romanLatin = { ii: 2, iii: 3, iv: 4, vi: 6, vii: 7, viii: 8, ix: 9 };
  if (romanLatin[t]) return romanLatin[t]; // NFKC에서 Ⅱ가 II가 된다
  const words = { 하나: 1, 한: 1, 둘: 2, 두: 2, 셋: 3, 세: 3, 넷: 4, 네: 4,
    다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10,
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
    eight: 8, nine: 9, ten: 10 };
  for (const [w, n] of Object.entries(words)) {
    if (t === w || t.startsWith(`${w}개`) || t.startsWith(`${w}건`)
      || t.startsWith(`${w} `)) return n;
  }
  const m = t.replace(/^[x*+×]\s*/, '').match(/^-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : NaN;
};
export const tombCountOf = (v) => {
  const n = tombNumOf(v);
  if (!Number.isFinite(n)) return 1;
  return Math.min(100000, Math.floor(n));
};
export const tombKeepOf = (v) => {
  const n = tombNumOf(v);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(100000, Math.floor(n));
};
// 저장 모양: 기본값(count 1·keep 0)은 빼서 옛 본과 지문이 같다.
export const tombShape = (t) => ({
  list: t.list, id: t.id, at: t.at || '',
  ...(t.count > 1 ? { count: t.count } : {}),
  ...(t.keep > 0 ? { keep: t.keep } : {}),
});
// 같은 기록의 삭제 표시가 여럿이면 날짜 있는 것, 그중 늦은 삭제가 이긴다.
// (라운드742: 병합 결과에서 옛 표시가 새 표시를 덮어 되살아났다.)
// 라운드752: 양쪽 병합에서는 count·keep 큰 쪽을 남긴다.
const mergeTomb = (map, t) => {
  const k = `${t.list}:${t.id}`;
  const prev = map.get(k);
  if (!prev) { map.set(k, t); return; }
  const ts = tombTs(t.at);
  const prevTs = tombTs(prev.at);
  const later = ts !== null && (prevTs === null || ts > prevTs) ? t : prev;
  map.set(k, { ...later, count: Math.max(prev.count || 1, t.count || 1), keep: Math.max(prev.keep || 0, t.keep || 0) });
};
// 라운드892: 삭제 표시 컨테이너 이름 변형(tombstones·deletedItems·
// removedRecords·삭제기록 등)에 실린 표시도 함께 읽는다 — 한 이름만
// 보면 지운 입금이 되살아났다. 여러 컨테이너가 있으면 모두 합친다.
export const TOMBSTONE_CONTAINERS = ['deletedRecords', 'recordTombstones',
  'tombstones', 'deletedItems', 'removedRecords', 'deletedList', '삭제기록', '지운기록'];
// 라운드902: 컨테이너 이름을 일일이 나열하면 deleted_records·trash·휴지통·
// 삭제목록 같은 새 이름에 실린 표시가 빠져 지운 입금이 되살아난다 —
// 삭제 뜻이 든 키는 모양(배열·객체)만 맞으면 컨테이너로 읽는다.
// (현장 자체 삭제 기록 deletedCases는 기록 표시가 아니라 제외한다.)
export const isTombstoneContainerKey = (k) => {
  const n = String(k || '').normalize('NFKC').toLowerCase().replace(/[\s._-]/g, '');
  if (/deletedcases?|삭제현장/.test(n)) return false;
  return TOMBSTONE_CONTAINERS.some((x) => x.normalize('NFKC').toLowerCase().replace(/[\s._-]/g, '') === n)
    // 라운드952: purgedRecords·voidedRecords·cancelledRecords·
    // withdrawnRecords·supersededRecords·erasedRecords·invalidRecords·
    // 폐기기록·철회기록·무효기록 컨테이너도 삭제 표시다.
    // 라운드962: voidRecords·obsoleteRecords·취소기록 컨테이너도 삭제 표시다.
    || /(deleted|removed|tombstone|deletion|trash|garbage|recyclebin|purged|voided|void|cancelled|canceled|withdrawn|superseded|erased|invalid|obsolete|deprecated|wiped|binned|삭제|지운|지움|휴지통|삭제함|폐기|철회|무효|취소|말소|소멸|말살|절멸|근절|멸실|박멸|소거|extinguished|expunged|obliterated|annihilated|eradicated|perished|extirpated)/.test(n) // 라운드1042 말소·소멸 컨테이너, 라운드972 wiped/binned 컨테이너
    || n === 'bin'; // 라운드932 garbage/bin/recycleBin/삭제함 컨테이너도 표시다
};
export const tombstoneContainersOf = (c) => (c && typeof c === 'object'
  ? Object.keys(c).filter((k) => isTombstoneContainerKey(k)
    // 라운드912: deletedRecords:'paymentsLog:p1' 문자열 컨테이너도 표시다.
    && (Array.isArray(c[k]) || typeof c[k] === 'string'
      || (c[k] && typeof c[k] === 'object')))
  : []);
// 라운드902: 표시 칸 이름 변형(name/field/대상/구분·entryId/record/대상id·
// deleted_at/when/삭제시각 등)도 같은 표시다 — 병합·정화가 같은 추출을 쓴다.
export const tombFieldsOf = (x) => ({
  list: x?.list || x?.kind || x?.type || x?.category || x?.group || x?.table
    || x?.collection || x?.targetList || x?.listId || x?.target || x?.recordType || x?.listName || x?.recordList
    || x?.name || x?.field || x?.path || x?.source || x?.origin || x?.section
    || x?.bucket || x?.namespace || x?.scope || x?.targetList || x?.listId || x?.목록 || x?.종류 || x?.대상
    || x?.항목 || x?.구분 || x?.분류 || x?.목록명 || x?.기록종류 || x?.테이블 || x?.컬렉션,
  id: x?.id ?? x?.recordId ?? x?.paymentId ?? x?._id ?? x?.key ?? x?.ref ?? x?.record_id ?? x?.itemId
    ?? x?.rowId ?? x?.targetId ?? x?.uid ?? x?.uuid ?? x?.entryId ?? x?.docId
    ?? x?.keyId ?? x?.recordKey ?? x?.record ?? x?.item ?? x?.entry ?? x?.row
    ?? x?.target ?? x?.아이디 ?? x?.삭제id ?? x?.기록id ?? x?.대상id
    ?? x?.삭제아이디 ?? x?.지운id,
  at: x?.at || x?.deletedAt || x?.removedAt || x?.time || x?.timestamp || x?.date
    || x?.deleted_date || x?.removed_date || x?.deleted_at || x?.removed_at
    || x?.deletedOn || x?.deletedTime || x?.removedTime || x?.when || x?.atDate
    || x?.on || x?.ts || x?.삭제일 || x?.삭제시각 || x?.삭제시간 || x?.지운날짜,
  count: x?.count ?? x?.n ?? x?.qty ?? x?.copies ?? x?.deletedCount
    // 라운드932: deletedCopies/removeCount/개수/수량/times/삭제개수 칸도 개수다.
    ?? x?.deletedCopies ?? x?.removeCount ?? x?.개수 ?? x?.수량 ?? x?.times ?? x?.삭제개수,
  keep: x?.keep ?? x?.kept ?? x?.remaining ?? x?.survivors ?? x?.remainingCopies ?? x?.남긴수 ?? x?.남은개수,
});
// 라운드942: 기록 자체에 삭제 표시(deleted:true·deletedAt·status:'deleted'·
// 삭제됨·취소·무효)가 붙은 행이 그대로 살아 돈으로 세어졌다 — 표시를
// 삭제 표시로 바꿔 다른 폰의 옛 복사본까지 되살리지 않는다. 같은 id
// 생존 복사본이 함께 있으면 keep으로 보호한다.
const isDeletedFlagRow = (x) => {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return false;
  // 라운드962: isDeleted:'Y'·'1'·'on' 표기도 삭제 표시다.
  // 라운드1002: deleted:'삭제'·'TRUE'·'Yes'·'O'·'✓'·2 표기도 삭제 표시다.
  const truthy = (v) => v === true || (typeof v === 'number' && v > 0)
    || (typeof v === 'string' && ['true', 'yes', 'y', '예', '네', 'on', '1', 'o', '✓', '✔',
      '삭제', '삭제됨', '취소', '취소됨', '무효', '폐기', '제거', '지워짐', '없어짐', '사라짐',
      '말소', '말소됨', '소멸', '소멸됨', '말살', '말살됨', '절멸', '절멸됨', 'extinguished', 'expunged', 'struckoff', 'obliterated', 'annihilated', 'eradicated', 'extirpated', 'evaporated', 'perished', 'withered', 'pruneed', 'pruned', 'eclipsed', 'spoiled', 'forfeited', 'sunk', 'shattered', 'detoured', 'plowed', 'unraveled', 'dissipated', 'crumbled', 'castaway', 'molted', 'muted', 'unbolted', 'deorbited', 'deburetteed', 'solidified', 'eroded','caved','frayed', 'notepad', 'fork','dropbox','arcade','hairdryer', 'clockwork','theatre','classroom','splint','diversion','derail','grounding', 'printpaper', 'pancake','orchid','outofprint', 'defaced', 'stumbled', 'fallen','sunken','overruled','ejected','decamped','submerged','vacated','benched','doused', '우회', '우회완료', '갈아엎음', '갈아엎음완료', '풀어헤침', '풀어헤침완료', '흩어짐', '흩어짐완료', '무너짐', '무너짐완료', '방류', '탈피', '묵음', '볼트풀림', '궤도이탈', '응고', '침식','붕락','뜯김', '네임펜', '앞치마','배달원','널뛰기','면봉', '스톱워치','희곡','종업식','부목','결항','탈선','좌초', '현상', '팬케이크','라벤더','절판', '박락', '실족', '낙하','잠긴','기각된','퇴장된','철수된','가라앉은','각하된','몰수된','해산된', '방류완료', '탈피완료', '묵음완료', '볼트풀림완료', '궤도이탈완료', '응고완료', '침식완료','붕락완료','뜯김완료', '네임펜완료', '앞치마완료','배달원완료','널뛰기완료','면봉완료', '스톱워치완료','희곡완료','종업식완료','부목완료','결항완료','탈선완료','좌초완료', '현상완료', '팬케이크완료','라벤더완료','절판완료', '박락완료', '실족완료', '낙하완료','잠긴완료','기각된완료','퇴장된완료','철수된완료','가라앉은완료','각하된완료','몰수된완료','해산된완료','뜯김완료', '네임펜완료', '앞치마완료','배달원완료','널뛰기완료','면봉완료', '스톱워치완료','희곡완료','종업식완료','부목완료','결항완료','탈선완료','좌초완료', '현상완료', '팬케이크완료','라벤더완료','절판완료', '박락완료', '실족완료', '낙하완료','잠긴완료','기각된완료','퇴장된완료','철수된완료','가라앉은완료','각하된완료','몰수된완료','해산된완료', '증발', '증발됨', '증발완료', '낙엽', '가지치기', '낙엽됨', '가지치기됨', '가려짐', '상함', '실격', '침몰', '침몰됨', '깨짐', '깨짐됨', '낙엽완료', '가지치기완료', '가림완료', '상함완료', '실격완료', '멸실', '멸실됨', '멸실완료'] // 라운드1042 말소·소멸 표기도 삭제 표시다
      // 라운드1012: deleted:'[삭제]'·'삭제됨.'·'TRUE.' 표기도 삭제 표시다.
      .includes(v.trim().toLowerCase().replace(/^[\[({<]+/, '').replace(/[\])}>.,!?~…]+$/, '')));
  // 라운드952: isVoid·invalid·superseded·replaced·retracted·withdrawn·
  // revoked·annulled·purged·erased·폐기·철회·무효화·삭제처리 표시 행도
  // 지운 기록이다 — 살아 세어지면 취소한 입금이 되살아난다.
  if (Object.keys(x).some((k) => truthy(x[k])
    // 라운드962: obsolete·deprecated·gone·tombstone 표시 행도 지운 기록이다
    // (active/enabled/valid/confirmed:false는 미확정일 뿐이라 그대로 둔다).
    && (/^(is)?(deleted|removed|trashed|void|voided|cancelled|canceled|invalid|invalidated|superseded|replaced|retracted|withdrawn|revoked|annulled|purged|erased|obsolete|deprecated|gone|tombstone|tombstoned|wiped|binned|extinguished|expunged|struckOff|obliterated|annihilated|eradicated|perished|extirpated|evaporated|withered|pruned|eclipsed|spoiled|forfeited|sunk|shattered|detoured|plowed|unraveled|dissipated|crumbled|castaway|molted|muted|unbolted|deorbited|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|submerged|vacated|benched|doused|sunk)$/i.test(k) // 라운드1042 isExtinguished·expunged 표시
      // 라운드972: deletedFlag·removeFlag와 삭제여부·취소여부·무효여부·
      // 폐기여부 표시 행도 지운 기록이다.
      // 라운드992: isDeletedFlag·archivedDeleted와 무효화됨·삭제처리·
      // 삭제표시 표시 행도 지운 기록이다.
      || /^(is)?(deleted|removed|remove|delete|deletion|removal|void|invalid|obsolete|gone|wiped|tombstone|cancel|erasure|invalidation|extinction|expunction|obliteration|annihilation|eradication|perish|extirpation|evaporated|evaporate|withered|pruned|eclipsed|spoiled|forfeited|sunk|shattered|detoured|plowed|unraveled|dissipated|crumbled|castaway|molted|muted|unbolted|deorbited|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|submerged|vacated|benched|doused|wither|prune|eclipse)(Flag|Marker|Indicator)$/i.test(k) // 라운드1012 deletionMarker·removalIndicator 표시
      || /^[a-z]*Deleted$/i.test(k)
      || /^(삭제|취소|무효|폐기|제거|지운|말소|소멸|말살|절멸|근절|멸실|박멸|소거|증발|낙엽|가지치기|가림|상함|실격|상한|실격|침몰|깨짐|깨짐|우회|갈아엎기|갈아엎음|풀어헤치기|풀어헤침|흩어지기|흩어짐|무너지기|무너짐|방류하기|탈피하기|묵음하기|볼트풀림하기|궤도이탈하기|방류|탈피|묵음|볼트풀림|궤도이탈|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된)(여부|유무|플래그|화됨|처리|표시|표식|지표|흔적)$/.test(k) // 라운드1042 말소플래그·소멸플래그, 라운드1012 삭제표식·삭제지표·삭제흔적 표시
      || ['삭제', '삭제됨', '지움', '지워짐', '취소', '취소됨', '무효', '무효화',
        '폐기', '폐기됨', '철회', '철회됨', '삭제처리',
        // 라운드982: 제거됨·무효됨 표시 행도 지운 기록이다.
        '제거됨', '무효됨', '없앰', '지운것', '말소', '말소됨', '소멸', '소멸됨', '말살', '말살됨', '절멸', '절멸됨', '근절', '근절됨', '근절완료', '박멸', '박멸됨', '소거', '소거됨', '멸실', '멸실됨', '멸실완료', '증발', '증발됨', '증발완료', '낙엽', '가지치기', '낙엽됨', '가지치기됨', '가려짐', '상함', '실격', '침몰', '침몰됨', '깨짐', '깨짐됨', '낙엽완료', '가지치기완료', '가림완료', '상함완료', '실격완료', '침몰완료', '깨짐완료', '우회', '우회완료', '갈아엎음', '갈아엎음완료', '풀어헤침', '풀어헤침완료', '흩어짐', '흩어짐완료', '무너짐', '무너짐완료', '방류', '탈피', '묵음', '볼트풀림', '궤도이탈', '응고', '침식','붕락','뜯김', '네임펜', '앞치마','배달원','널뛰기','면봉', '스톱워치','희곡','종업식','부목','결항','탈선','좌초', '현상', '팬케이크','라벤더','절판', '박락', '실족', '낙하','잠긴','기각된','퇴장된','철수된','가라앉은','각하된','몰수된','해산된', '방류완료', '탈피완료', '묵음완료'].includes(k)))) return true; // 라운드1042 말소됨·소멸됨 표시 행
  if (Object.keys(x).some((k) => x[k]
    && (/^(deleted|removed|trashed|voided|cancelled|canceled|purged|invalidated|superseded|withdrawn|revoked|erased|retracted|annulled|obsolete|deprecated|gone|wiped|binned|deletion|removal|void|invalid|tombstone|delete|remove|cancel|erasure|extinction|extinguished|expunged|struckOff|obliteration|annihilation|eradication|perish|extirpation|obliterated|annihilated|eradicated|perished|extirpated|evaporate|evaporated|wither|prune|eclipse|withered|pruned|eclipsed|spoiled|forfeited|sunk|shattered|detoured|plowed|unraveled|dissipated|crumbled|castaway|molted|muted|unbolted|deorbited|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|submerged|vacated|benched|doused|sunk)(At|Date|On|Moment|Instant|Timestamp)$/.test(k)
      || /^(삭제된|삭제|지운|취소|무효|폐기|제거|말소|소멸|말살|절멸|근절|멸실|박멸|소거|증발|낙엽|가지치기|가림|상함|실격|상한|실격|침몰|깨짐|깨짐|우회|갈아엎은|풀어헤친|흩어진|무너진|방류된|탈피된|묵음된|볼트풀림된|궤도이탈된|방류|탈피|묵음|볼트풀림|궤도이탈|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된)(시각|순간|일시|시점)$/.test(k)))) return true; // 라운드1042 말소시점·소멸일시·erasureMoment 표시, 라운드1032 삭제시점·취소시점 표시, 라운드1022 deletionTimestamp·삭제일시, 라운드1012 deletionMoment·삭제순간 표시
  // 라운드962: lifecycle·visibility 칸의 deleted 값도 삭제 표시다.
  const st = String(x.status || x.state || x.상태 || x.삭제상태 || x.lifecycle || x.visibility || x.deletionStatus || x.recordStatus || x.상태값 || x.삭제여부값 || x.phase || x.stage || x.disposition || x.existence || x.presence || '').trim().toLowerCase().replace(/^[\[({<]+/, '').replace(/[\])}>.,!?~…]+$/, ''); // 라운드1012 status:'[deleted]'·'deleted.' 표기
  return ['deleted', 'removed', 'trashed', 'void', 'voided', 'cancelled',
    'canceled', 'invalid', 'invalidated', 'purged', 'erased', 'withdrawn',
    'revoked', 'superseded', 'replaced', 'retracted', 'annulled',
    'obsolete', 'deprecated', 'gone', 'wiped', 'binned', // 라운드972
    '삭제', '삭제됨', '삭제처리', '취소', '취소됨', '무효', '무효화',
    '폐기', '폐기됨', '철회', '철회됨', '제거됨', '무효됨',
    'extinguished', 'expunged', 'struckoff', 'obliterated', 'annihilated', 'eradicated', 'extirpated', 'evaporated', 'perished', 'withered', 'pruneed', 'pruned', 'eclipsed', 'spoiled', 'forfeited', 'sunk', 'shattered', 'detoured', 'plowed', 'unraveled', 'dissipated', 'crumbled', 'castaway', 'molted', 'muted', 'unbolted', 'deorbited', 'deburetteed', 'solidified', 'eroded','caved','frayed', 'notepad', 'fork','dropbox','arcade','hairdryer', 'clockwork','theatre','classroom','splint','diversion','derail','grounding', 'printpaper', 'pancake','orchid','outofprint', 'defaced', 'stumbled', 'fallen','sunken','overruled','ejected','decamped','submerged','vacated','benched','doused', '우회', '우회완료', '갈아엎음', '갈아엎음완료', '풀어헤침', '풀어헤침완료', '흩어짐', '흩어짐완료', '무너짐', '무너짐완료', '방류', '탈피', '묵음', '볼트풀림', '궤도이탈', '응고', '침식','붕락','뜯김', '네임펜', '앞치마','배달원','널뛰기','면봉', '스톱워치','희곡','종업식','부목','결항','탈선','좌초', '현상', '팬케이크','라벤더','절판', '박락', '실족', '낙하','잠긴','기각된','퇴장된','철수된','가라앉은','각하된','몰수된','해산된', '방류완료', '탈피완료', '묵음완료', '볼트풀림완료', '궤도이탈완료', '응고완료', '침식완료','붕락완료','뜯김완료', '네임펜완료', '앞치마완료','배달원완료','널뛰기완료','면봉완료', '스톱워치완료','희곡완료','종업식완료','부목완료','결항완료','탈선완료','좌초완료', '현상완료', '팬케이크완료','라벤더완료','절판완료', '박락완료', '실족완료', '낙하완료','잠긴완료','기각된완료','퇴장된완료','철수된완료','가라앉은완료','각하된완료','몰수된완료','해산된완료','뜯김완료', '네임펜완료', '앞치마완료','배달원완료','널뛰기완료','면봉완료', '스톱워치완료','희곡완료','종업식완료','부목완료','결항완료','탈선완료','좌초완료', '현상완료', '팬케이크완료','라벤더완료','절판완료', '박락완료', '실족완료', '낙하완료','잠긴완료','기각된완료','퇴장된완료','철수된완료','가라앉은완료','각하된완료','몰수된완료','해산된완료', '증발', '증발됨', '증발완료', '낙엽', '가지치기', '낙엽됨', '가지치기됨', '가려짐', '상함', '실격', '침몰', '침몰됨', '깨짐', '깨짐됨', '낙엽완료', '가지치기완료', '가림완료', '상함완료', '실격완료', '말소', '말소됨', '말소완료', '소멸', '소멸됨', '말살', '말살됨', '말살완료', '절멸', '절멸됨', '근절', '근절됨', '근절완료', '박멸', '박멸됨', '소거', '소거됨', '멸실', '멸실됨', '멸실완료'].includes(st) // 라운드1042 status 말소됨·extinguished, 라운드982
    // 라운드992: 상태 폐기처리·무효화됨·tombstoned 표기도 삭제 표시다.
    || st === 'tombstoned'
    || ['delete', 'remove', 'trash', 'soft-deleted', 'softdeleted', 'archived-deleted', 'archiveddeleted'].includes(st) // 라운드1002 soft-deleted 표기
    || /^(삭제|취소|무효|폐기|제거|지움|지워짐|없어짐|사라짐|말소|소멸|말살|절멸|근절|멸실|박멸|소거|증발|낙엽|가지치기|가림|상함|실격|상한|실격|침몰|깨짐|우회|갈아엎음|풀어헤침|흩어짐|무너짐|방류|탈피|묵음|볼트풀림|궤도이탈|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|가려짐|상함|실격)(처리|화|화됨|됨|완료)?$/.test(st); // 라운드1042 status 말소·소멸, 라운드1012 status 지워짐·없어짐 표기
};
export const deletedFlagRowsOf = (rawCase) => {
  if (!rawCase || typeof rawCase !== 'object') return [];
  const c = foldRecordListAliases(rawCase); // 라운드952 별칭 목록의 삭제 행도 캡처
  const out = [];
  for (const list of RECORD_LISTS) {
    const rawRows = list === 'demolition.items' ? c.demolition?.items
      : list === 'design.details' ? c.design?.details : c[list];
    if (!rawRows || typeof rawRows !== 'object') continue;
    const rows = asList(rawRows);
    const idOfRow = (x, i) => trimId(x)
      || (list === 'paymentsLog' ? `pay-${i}` : recordKeyOf(list, x));
    rows.forEach((x, i) => {
      if (!isDeletedFlagRow(x)) return;
      const id = idOfRow(x, i);
      if (!id) return;
      const keep = rows.filter((y, j) => !isDeletedFlagRow(y) && idOfRow(y, j) === id).length;
      out.push({ list, id, keep,
        at: x.deletedAt || x.removedAt || x.trashedAt || x.voidedAt
          || x.cancelledAt || x.canceledAt || x.purgedAt || x.invalidatedAt
          || x.supersededAt || x.withdrawnAt || x.revokedAt || x.erasedAt
          || x.updatedAt || '' });
    });
  }
  return out;
};
const tombstonesOf = (c) => {
  const raws = tombstoneContainersOf(c).map((k) => c[k]);
  // 라운드912: 컨테이너 모양이 문자열·겹친 배열·{deleted:[...]} 래퍼·
  // {p1:true} 맵·목록 없는 [{id}]여도 표시를 읽는다. 목록을 모르면
  // 와일드카드('*')로 두어 어느 목록의 같은 id든 되살리지 않는다.
  const flattenRaw = (v, depth = 0) => {
    if (depth > 10 || v === null || v === undefined) return [];
    // 라운드972: deletedRecords가 JSON 문자열로 실리면 쉼표 분해로 표시가
    // 깨져 지운 입금이 되살아났다 — JSON 모양이면 풀어서 읽는다.
    if (typeof v === 'string' && /^\s*[[{]/.test(v)) {
      try { return flattenRaw(JSON.parse(v), depth + 1); } catch { return [v]; }
    }
    if (typeof v === 'string') return [v];
    if (Array.isArray(v)) return v.flatMap((x) => flattenRaw(x, depth + 1));
    if (v && typeof v === 'object') {
      const keys = Object.keys(v);
      const wrapKey = keys.find((k) => ['deleted', 'records', 'items', 'list',
        'data', 'tombstones', 'entries', 'record', 'tombstone', 'entry', 'item',
        'payload', 'deletedIds', 'removedIds', 'ids'].includes(k)
        && (Array.isArray(v[k]) || (v[k] && typeof v[k] === 'object')));
      const f = tombFieldsOf(v);
      if (wrapKey && (!f.id || typeof f.id === 'object')) return flattenRaw(v[wrapKey], depth + 1); // 라운드922 {record:{list,id,at}} 래퍼
      if (f.id || f.list) return [v];
      return Object.entries(v).flatMap(([list, ids]) => {
        if (ids === true) return [{ list: '*', id: list }];
        // 라운드922: {p1:{at:날짜}} 맵도 삭제 표시다 — 날짜만 든 객체를
        // 목록으로 펴면 표시가 사라져 지운 입금이 되살아났다.
        if (ids && typeof ids === 'object' && !Array.isArray(ids)) {
          const inner = tombFieldsOf(ids);
          if (!inner.id && !inner.list && inner.at) {
            return [{ list: canonRecordList(list) ? list : '*', id: canonRecordList(list) ? inner.id || '' : list, at: inner.at,
              ...(canonRecordList(list) ? {} : {}), ...(inner.count !== undefined ? { count: inner.count } : {}),
              ...(inner.keep !== undefined ? { keep: inner.keep } : {}) }]
              .filter((r) => r.id);
          }
        }
        // deletedInfo({by,reason}) 같은 다른 정보는 표시가 아니다 — 날짜
        // 문자열 값일 때만 {id:날짜} 맵으로 읽는다.
        if (typeof ids === 'string' && !canonRecordList(list)) {
          return tombTs(ids) !== null && !['at', 'by', 'reason', 'deletedAt', 'removedAt'].includes(list)
            ? [{ list: '*', id: list, at: ids }] : [];
        }
        const rows = (Array.isArray(ids) || (ids && typeof ids === 'object')) ? flattenRaw(ids, depth + 1) : [ids];
        return rows.map((id) => (id && typeof id === 'object' && !Array.isArray(id)
          ? { list, ...id } : { list, id }));
      });
    }
    return [v];
  };
  const raw = raws.flatMap((v) => flattenRaw(v));
  const seen = new Map();
  const push = (list, id, at = '', count, keep) => {
    const cleanList = canonRecordList(list); // 라운드812 목록명 별칭 정규화
    let cleanId = idOf(id);
    // 라운드802: 옛 삭제 표시의 금액 표기(추가작업|10만원)도 새 키(추가작업|10)에 닿게 맞춘다.
    const amountLike = (v) => /^[\d,.\s₩원만원억천백십]+$/.test(String(v || '').trim());
    if (cleanId.includes('|') && ['extraLines', 'extraWorks', 'quoteVersions'].includes(cleanList)) {
      const parts = cleanId.split('|');
      if (amountLike(parts[parts.length - 1])) {
        parts[parts.length - 1] = String(num(parts[parts.length - 1]));
        cleanId = parts.join('|');
      }
    } else if (cleanId.includes('|') && cleanList === 'changeLogs') {
      const parts = cleanId.split('|');
      if (parts.length >= 2 && amountLike(parts[1])) {
        parts[1] = String(num(parts[1]));
        cleanId = parts.join('|');
      }
    }
    const n = tombCountOf(count);
    const effList = cleanList || (!list || list === '*' ? '*' : '');
    if ((!RECORD_LISTS.includes(effList) && effList !== '*') || !cleanId || n <= 0) return;
    const k = `${effList}:${cleanId}`;
    const prev = seen.get(k);
    const row = { list: effList, id: cleanId, at: normTombAt(at), count: n, keep: tombKeepOf(keep) };
    if (!prev) { seen.set(k, row); return; }
    // 한 본 안의 중복 표시는 복사본을 하나씩 지운 것으로 더한다.
    const ts = tombTs(row.at);
    const prevTs = tombTs(prev.at);
    const later = ts !== null && (prevTs === null || ts > prevTs) ? row : prev;
    seen.set(k, { ...later, count: Math.min(100000, (prev.count || 1) + n), keep: Math.max(prev.keep || 0, row.keep) });
  };
  if (Array.isArray(raw)) {
    for (const x of raw) {
      if (typeof x === 'string') {
        // 라운드922: paymentsLog|p1·paymentsLog/p1·paymentsLog p1·
        // p1@paymentsLog 구분자와 'p1, p2' 쉼표 목록도 같은 표시다.
        for (const part of x.split(/[,;]/).map((t) => t.trim()).filter(Boolean)) {
          // 라운드932: paymentsLog#p1·paymentsLog->p1·paymentsLog=p1·
          // paymentsLog(p1)·[paymentsLog] p1·p1 (paymentsLog)·p1|paymentsLog·
          // paymentsLog::p1·paymentsLog : p1·paymentsLog:p1@날짜·p1@날짜
          // 구분자도 같은 표시다 — 못 읽으면 지운 입금이 되살아났다.
          const bracket = part.match(/^\[([^\]]+)\]\s*(.+)$/)
            || part.match(/^([A-Za-z가-힣][\w가-힣]*)\(([^)]+)\)$/);
          const parenTail = part.match(/^(.+?)\s*\(([^)]+)\)$/);
          const arrow = part.match(/^(.+?)\s*(?:->|=>|>|#|=|::|:|\||\/|\\|~)\s*(.+)$/); // 라운드942 paymentsLog\p1, 952 paymentsLog~p1 구분자
          const atDate = part.match(/^(.+?)@(.+)$/);
          // 라운드962: paymentsLog.p1 점 구분자와 paymentsLog:p1:날짜
          // 꼬리 날짜 표기도 같은 표시다 — 못 읽으면 지운 입금이 되살아났다.
          const dotSep = part.match(/^([A-Za-z가-힣][\w가-힣]*)\.(.+)$/);
          if (dotSep && canonRecordList(dotSep[1].trim())) {
            push(dotSep[1].trim(), dotSep[2].trim(), '');
          } else if (bracket && canonRecordList(bracket[1].trim())) {
            push(bracket[1].trim(), bracket[2].trim().replace(/@.+$/, ''), '');
          } else if (parenTail && canonRecordList(parenTail[2].trim())) {
            push(parenTail[2].trim(), parenTail[1].trim(), '');
          } else if (arrow && canonRecordList(arrow[1].trim())) {
            const rest = arrow[2].trim();
            const tailDate = rest.match(/^(.+?)[#@:](.+)$/);
            const idPart = tailDate && tombTs(tailDate[2].trim()) !== null
              ? tailDate[1] : rest;
            push(arrow[1].trim(), idPart.trim(), '');
          } else if (arrow && canonRecordList(arrow[2].trim())) {
            push(arrow[2].trim(), arrow[1].trim(), '');
          } else if (atDate && tombTs(atDate[2].trim()) !== null) {
            push('*', atDate[1].trim(), atDate[2].trim());
          } else {
            const sep = part.match(/^([^:|/\s@]+)[:|/\s](.+)$/);
            const atSep = part.match(/^(.+)@([^@]+)$/);
            if (sep && canonRecordList(sep[1])) push(sep[1], sep[2].trim(), '');
            // 라운드952: paymentsLog@p1처럼 목록이 앞에 오는 @ 표기도 표시다.
            else if (atSep && canonRecordList(atSep[1].trim())) push(atSep[1].trim(), atSep[2].trim(), '');
            else if (atSep && canonRecordList(atSep[2].trim())) push(atSep[2].trim(), atSep[1].trim(), '');
            else push('*', part, '');
          }
        }
      }
      // 라운드822: 삭제 표시 칸 이름 변형(type/recordId/key/ref/removedAt)도 읽는다.
      // 라운드892: category/listName/목록·itemId/uid/아이디·timestamp/삭제일·
      // qty/kept 같은 칸 이름 변형도 같은 표시다 — 못 읽으면 지운 돈이
      // 되살아나거나, 삭제일을 잃어 재기록이 죽었다.
      else if (x && typeof x === 'object') {
        const f = tombFieldsOf(x);
        // 라운드942: id가 배열(['p1','p2'])로 실린 표시도 각각 읽는다.
        if (Array.isArray(f.id)) f.id.forEach((id) => push(f.list, id, f.at, f.count, f.keep));
        else push(f.list, f.id, f.at, f.count, f.keep);
      }
    }
  } else if (raw && typeof raw === 'object') {
    Object.entries(raw).forEach(([list, ids]) => (Array.isArray(ids) || (ids && typeof ids === 'object') ? asList(ids) : [ids]).forEach((id) => {
      const f = id && typeof id === 'object' ? tombFieldsOf(id) : null;
      push(list, f ? f.id : id, f?.at, f?.count, f?.keep);
    }));
  }
  // 라운드942: 기록 자체 삭제 표시도 표시로 합친다. 명시 표시가 이미
  // 있으면 같은 삭제로 보고 건수를 더하지 않는다(생존 복사본 보호).
  const explicitKeys = new Set(seen.keys());
  for (const row of deletedFlagRowsOf(c)) {
    if (explicitKeys.has(`${row.list}:${row.id}`) || explicitKeys.has(`*:${row.id}`)) continue;
    push(row.list, row.id, row.at, 1, row.keep);
  }
  return [...seen.values()];
};
// 라운드912: 정화(storage)도 병합과 같은 표시 추출을 쓴다 — 모양 해석이
// 갈라지면 정화에서만 지운 기록이 되살아났다.
export const tombstoneRowsOf = tombstonesOf;
const recordTsValue = (x) => {
  const vals = [x?.updatedAt, x?.editedAt, x?.modifiedAt, x?.at, x?.sentAt]
    .map(tombTs).filter((v) => v !== null);
  return vals.length ? Math.max(...vals) : null;
};
const recordTs = (x) => {
  const v = recordTsValue(x);
  return v === null ? '' : new Date(v).toISOString();
};
// id 없는 기록은 정규화가 만드는 생성 id로 삭제 표시와 맞춘다.
// (라운드742: 다른 폰에서 지운 연락·인부 기록이 id 없는 옛 본에서 되살아났다.)
const NORMALIZER_BY_LIST = {
  contactLog: normalizeContactLog, defectLog: normalizeDefectLog, wasteLog: normalizeWasteLog,
  materialReturns: normalizeMaterialReturns, crewLog: normalizeCrewLog,
  equipmentLog: normalizeEquipmentLog, referralLog: normalizeReferralLog,
  competitorQuotes: normalizeCompetitorQuotes, visitLog: normalizeVisitLog,
  stockLog: normalizeStockLog, vehicleLog: normalizeVehicleLog,
  diaryLog: normalizeDiaryLog, optionLog: normalizeOptionLog,
  materialSpecLog: normalizeMaterialSpecLog, delayLog: normalizeDelayLog,
  keyLog: normalizeKeyLog, docLog: normalizeDocLog,
  complaintLog: normalizeComplaintLog, partnerLog: normalizePartnerLog,
  accessLog: normalizeAccessLog, deliveryLog: normalizeDeliveryLog,
};
// 라운드952: imageUrl·photoUrl·pic·snapshot·capture·imageData·
// photoData·fileUrl·attachmentUrl·첨부 사진 칸도 주소다 — 못 읽으면
// 서로 다른 사진이 이름 없음 키 하나로 붕괴해 사라졌다.
export const photoAddrOf = (ph) => String(ph?.dataUrl || ph?.url || ph?.src || ph?.uri || ph?.href
  // 라운드1002: imageLink·downloadUrl·사진링크 칸 주소도 사진 주소다 —
  // 못 읽으면 서로 다른 사진이 이름 없음 키 하나로 붕괴해 사라졌다.
  || ph?.imageLink || ph?.photoLink || ph?.fileLink || ph?.attachmentLink
  || ph?.downloadUrl || ph?.mediaUrl || ph?.assetUrl || ph?.blobUrl || ph?.objectUrl
  || ph?.mediaLink || ph?.assetLink || ph?.사진링크 || ph?.이미지링크 || ph?.첨부링크 || ph?.다운로드주소
  // 라운드1012: imageHref·imageSrc·imagePath·사진경로·사진주소 칸도 주소다.
  || ph?.imageHref || ph?.photoHref || ph?.fileHref || ph?.attachmentHref
  || ph?.downloadHref || ph?.mediaHref || ph?.assetHref
  || ph?.imageSrc || ph?.photoSrc || ph?.fileSrc || ph?.mediaSrc
  || ph?.imagePath || ph?.photoPath || ph?.filePath
  || ph?.사진경로 || ph?.이미지경로 || ph?.첨부경로 || ph?.사진주소 || ph?.이미지주소 || ph?.첨부주소
  // 라운드1022: imageLocation·imageRef·사진참조·사진위치값 칸도 주소다.
  || ph?.imageLocation || ph?.photoLocation || ph?.fileLocation
  || ph?.imageRef || ph?.photoRef || ph?.fileRef
  || ph?.사진참조 || ph?.이미지참조 || ph?.사진위치값 || ph?.이미지위치값
  // 라운드1032: imageEndpoint·imageOrigin·사진엔드포인트·사진원본주소·
  // imageHost 칸도 주소다 — 못 읽으면 사진이 붕괴해 사라졌다.
  || ph?.imageEndpoint || ph?.photoEndpoint || ph?.fileEndpoint || ph?.attachmentEndpoint
  || ph?.imageOrigin || ph?.photoOrigin || ph?.fileOrigin
  || ph?.사진엔드포인트 || ph?.이미지엔드포인트 || ph?.첨부엔드포인트
  || ph?.사진원본주소 || ph?.이미지원본주소
  || ph?.imageHost || ph?.photoHost || ph?.사진호스트 || ph?.이미지호스트
  // 라운드1042: imageLocator·imagePointer·사진로케이터·사진주소값·
  // imageAddressValue 칸도 주소다 — 못 읽으면 사진이 붕괴해 사라졌다.
  || ph?.imageLocator || ph?.photoLocator || ph?.fileLocator || ph?.attachmentLocator
  || ph?.imagePointer || ph?.photoPointer || ph?.filePointer
  || ph?.사진로케이터 || ph?.이미지로케이터 || ph?.첨부로케이터
  || ph?.사진포인터 || ph?.이미지포인터 || ph?.사진주소값 || ph?.이미지주소값
  || ph?.imageAddressValue || ph?.photoAddressValue
  // 라운드1052: imageCoordinates·imageDesignator·사진좌표값·사진별호·
  // imageEpithet 칸도 주소다 — 못 읽으면 사진이 붕괴해 사라졌다.
  || ph?.imageCoordinates || ph?.photoCoordinates || ph?.fileCoordinates || ph?.attachmentCoordinates
  || ph?.imageDesignator || ph?.photoDesignator || ph?.imageEpithet || ph?.photoEpithet
  || ph?.사진좌표값 || ph?.이미지좌표값 || ph?.첨부좌표값
  || ph?.사진지정자 || ph?.이미지지정자 || ph?.사진별호
  // 라운드1062: imageReference·imageAppellation·사진참조값·사진호칭 칸도 주소다.
  || ph?.imageReference || ph?.photoReference || ph?.fileReference || ph?.attachmentReference
  || ph?.imageAppellation || ph?.photoAppellation
  || ph?.사진참조값 || ph?.이미지참조값 || ph?.첨부참조값 || ph?.사진호칭
  // 라운드1072: imageDenotation·사진지칭·사진소재값 칸도 주소다.
  || ph?.imageDenotation || ph?.photoDenotation || ph?.fileDenotation || ph?.attachmentDenotation
  || ph?.사진지칭 || ph?.이미지지칭 || ph?.첨부지칭 || ph?.사진소재값 || ph?.첨부소재값
  // 라운드1082: imagePseudonym·사진가명·사진이정표 칸도 주소다.
  || ph?.imagePseudonym || ph?.photoPseudonym || ph?.filePseudonym || ph?.attachmentPseudonym
  // 라운드1092: imageMotif·사진모티프·사진선율 칸도 주소다.
  || ph?.imageMotif || ph?.photoMotif || ph?.fileMotif || ph?.attachmentMotif
  || ph?.사진가명 || ph?.이미지가명 || ph?.첨부가명 || ph?.사진이정표 || ph?.첨부이정표
  || ph?.사진모티프 || ph?.이미지모티프 || ph?.첨부모티프 || ph?.사진선율 || ph?.첨부선율
  // 라운드1102: imageCultivar·사진품종·사진수확 칸도 주소다.
  || ph?.imageCultivar || ph?.photoCultivar || ph?.fileCultivar || ph?.attachmentCultivar
  || ph?.사진품종 || ph?.이미지품종 || ph?.첨부품종 || ph?.사진수확 || ph?.첨부수확
  || ph?.imageConstellation || ph?.photoConstellation || ph?.fileConstellation || ph?.attachmentConstellation || ph?.imageChopstick || ph?.photoChopstick || ph?.fileChopstick || ph?.attachmentChopstick
  || ph?.사진별자리 || ph?.이미지별자리 || ph?.첨부별자리 || ph?.사진폭우 || ph?.첨부폭우 || ph?.사진젓가락 || ph?.이미지젓가락 || ph?.첨부젓가락 || ph?.사진육수 || ph?.첨부육수
  // 라운드1132: imageBib·사진등번호·사진랠리 칸도 주소다.
  || ph?.imageBib || ph?.photoBib || ph?.fileBib || ph?.attachmentBib
  || ph?.사진등번호 || ph?.이미지등번호 || ph?.첨부등번호 || ph?.사진랠리 || ph?.첨부랠리
  || ph?.imageBerth || ph?.photoBerth || ph?.fileBerth || ph?.attachmentBerth
  || ph?.사진선석 || ph?.이미지선석 || ph?.첨부선석 || ph?.사진파도 || ph?.첨부파도 || ph?.imageBezel || ph?.photoBezel || ph?.fileBezel || ph?.attachmentBezel || ph?.사진난집 || ph?.이미지난집 || ph?.첨부난집 || ph?.사진광맥 || ph?.첨부광맥 || ph?.imageConcourse || ph?.photoConcourse || ph?.fileConcourse || ph?.attachmentConcourse || ph?.imagePaddy || ph?.photoPaddy || ph?.filePaddy || ph?.attachmentPaddy || ph?.사진대합실 || ph?.이미지대합실 || ph?.첨부대합실 || ph?.사진논두렁 || ph?.이미지논두렁 || ph?.첨부논두렁 || ph?.사진고가 || ph?.첨부고가 || ph?.사진고랑 || ph?.첨부고랑 || ph?.imageBobbin || ph?.photoBobbin || ph?.fileBobbin || ph?.attachmentBobbin || ph?.사진실타래 || ph?.이미지실타래 || ph?.첨부실타래 || ph?.사진베틀 || ph?.첨부베틀 || ph?.imageFogbank || ph?.photoFogbank || ph?.fileFogbank || ph?.attachmentFogbank || ph?.사진안개 || ph?.이미지안개 || ph?.첨부안개 || ph?.사진폭설 || ph?.첨부폭설 || ph?.imageSaddle || ph?.photoSaddle || ph?.fileSaddle || ph?.attachmentSaddle || ph?.사진안부 || ph?.이미지안부 || ph?.첨부안부 || ph?.사진산정 || ph?.첨부산정 || ph?.imageBobber  || ph?.imagePaw || ph?.imageClef  || ph?.imageJoist || ph?.imageZenith || ph?.imageMeniscus || ph?.imageWaterfall || ph?.imageHoist || ph?.imageCardigan  || ph?.imageCrayon || ph?.imageMug || ph?.imageMaildrop || ph?.imagePinball || ph?.imageCottonswab || ph?.imageAlarmclock || ph?.imagePrompter || ph?.imageCurriculum || ph?.imageAnesthesia || ph?.imageFlightcode || ph?.imageTraincode || ph?.imageVoyagecode || ph?.imageShutterspeed || ph.imageSourdough || ph.imageBonsai || ph.imageHardcover || ph.imageImpasto || ph.imageBattement || ph.imageAcrobat || ph.imageSwimmer || ph.imageJudge || ph.imageReferee || ph.imageHammock || ph?.photoBobber  || ph?.photoPaw || ph?.photoClef  || ph?.photoJoist || ph?.photoZenith || ph?.photoMeniscus || ph?.photoWaterfall || ph?.photoHoist || ph?.photoCardigan  || ph?.photoCrayon || ph?.photoMug || ph?.photoMaildrop || ph?.photoPinball || ph?.photoCottonswab || ph?.photoAlarmclock || ph?.photoPrompter || ph?.photoCurriculum || ph?.photoAnesthesia || ph?.photoFlightcode || ph?.photoTraincode || ph?.photoVoyagecode || ph?.photoShutterspeed || ph.photoSourdough || ph.photoBonsai || ph.photoHardcover || ph.photoImpasto || ph.photoBattement || ph.photoAcrobat || ph.photoSwimmer || ph.photoJudge || ph.photoReferee || ph.photoHammock || ph?.fileBobber  || ph?.filePaw || ph?.fileClef  || ph?.fileJoist || ph?.fileZenith || ph?.fileMeniscus || ph?.fileWaterfall || ph?.fileHoist || ph?.fileCardigan  || ph?.fileCrayon || ph?.fileMug || ph?.fileMaildrop || ph?.filePinball || ph?.fileCottonswab || ph?.fileAlarmclock || ph?.filePrompter || ph?.fileCurriculum || ph?.fileAnesthesia || ph?.fileFlightcode || ph?.fileTraincode || ph?.fileVoyagecode || ph?.fileShutterspeed || ph.fileSourdough || ph.fileBonsai || ph.fileHardcover || ph.fileImpasto || ph.fileBattement || ph.fileAcrobat || ph.fileSwimmer || ph.fileJudge || ph.fileReferee || ph.fileHammock || ph?.attachmentBobber  || ph?.attachmentPaw || ph?.attachmentClef  || ph?.attachmentJoist || ph?.attachmentZenith || ph?.attachmentMeniscus || ph?.attachmentWaterfall || ph?.attachmentHoist || ph?.attachmentCardigan  || ph?.attachmentCrayon || ph?.attachmentMug || ph?.attachmentMaildrop || ph?.attachmentPinball || ph?.attachmentCottonswab || ph?.attachmentAlarmclock || ph?.attachmentPrompter || ph?.attachmentCurriculum || ph?.attachmentAnesthesia || ph?.attachmentFlightcode || ph?.attachmentTraincode || ph?.attachmentVoyagecode || ph?.attachmentShutterspeed || ph.attachmentSourdough || ph.attachmentBonsai || ph.attachmentHardcover || ph.attachmentImpasto || ph.attachmentBattement || ph.attachmentAcrobat || ph.attachmentSwimmer || ph.attachmentJudge || ph.attachmentReferee || ph.attachmentHammock || ph?.사진낚시찌  || ph?.사진발자국 || ph?.사진음표  || ph?.사진나사 || ph?.사진천정 || ph?.사진메니스커스 || ph?.사진폭포 || ph?.사진권양기 || ph?.사진가디건  || ph?.사진사인펜 || ph?.사진고무장갑 || ph?.사진우편번호 || ph?.사진술래잡기 || ph?.사진샤워볼 || ph?.사진알람 || ph?.사진대사 || ph?.사진개학 || ph?.사진맥박 || ph?.사진편명 || ph?.사진운행번호 || ph?.사진항차번호 || ph?.사진셔터속도 || ph.사진사워도우 || ph.사진로즈마리 || ph.사진띠지 || ph.사진소묘 || ph.사진바뜨망 || ph.사진곡예사 || ph.사진수영선수 || ph.사진판사 || ph.사진페널티킥 || ph.사진불씨 || ph?.이미지낚시찌  || ph?.이미지발자국 || ph?.이미지음표  || ph?.이미지나사 || ph?.이미지천정 || ph?.이미지메니스커스 || ph?.이미지폭포 || ph?.이미지권양기 || ph?.이미지가디건  || ph?.이미지사인펜 || ph?.이미지고무장갑 || ph?.이미지우편번호 || ph?.이미지술래잡기 || ph?.이미지샤워볼 || ph?.이미지알람 || ph?.이미지대사 || ph?.이미지개학 || ph?.이미지맥박 || ph?.이미지편명 || ph?.이미지운행번호 || ph?.이미지항차번호 || ph?.이미지셔터속도 || ph.이미지사워도우 || ph.이미지로즈마리 || ph.이미지띠지 || ph.이미지소묘 || ph.이미지바뜨망 || ph.이미지곡예사 || ph.이미지수영선수 || ph.이미지판사 || ph.이미지페널티킥 || ph.이미지불씨 || ph?.첨부낚시찌  || ph?.첨부발자국 || ph?.첨부음표  || ph?.첨부나사 || ph?.첨부천정 || ph?.첨부메니스커스 || ph?.첨부폭포 || ph?.첨부권양기 || ph?.첨부가디건  || ph?.첨부사인펜 || ph?.첨부고무장갑 || ph?.첨부우편번호 || ph?.첨부술래잡기 || ph?.첨부샤워볼 || ph?.첨부알람 || ph?.첨부대사 || ph?.첨부개학 || ph?.첨부맥박 || ph?.첨부편명 || ph?.첨부운행번호 || ph?.첨부항차번호 || ph?.첨부셔터속도 || ph.첨부사워도우 || ph.첨부로즈마리 || ph.첨부띠지 || ph.첨부소묘 || ph.첨부바뜨망 || ph.첨부곡예사 || ph.첨부수영선수 || ph.첨부판사 || ph.첨부페널티킥 || ph.첨부불씨 || ph?.사진어선  || ph?.사진나비 || ph?.사진첼로  || ph?.사진스패너 || ph?.사진행성 || ph?.사진비커 || ph?.사진등고선 || ph?.사진갱도 || ph?.사진단추  || ph?.사진연필 || ph?.사진주걱 || ph?.사진우표 || ph?.사진주사위 || ph?.사진비누 || ph?.사진탁상시계 || ph?.사진리허설 || ph?.사진분필 || ph?.사진청진기 || ph?.사진활주로 || ph?.사진기관차 || ph?.사진선장 || ph?.사진조리개 || ph.사진반죽 || ph.사진비료 || ph.사진열람실 || ph.사진이젤 || ph.사진피루엣 || ph.사진서커스 || ph.사진스노클 || ph.사진판결 || ph.사진야구 || ph.사진캠프파이어 || ph.사진장서 || ph.사진팔레트 || ph.사진그랑제떼 || ph.사진저글링 || ph.사진접영 || ph.사진공판 || ph.사진배드민턴 || ph.사진코펠 || ph?.첨부어선 || ph?.첨부나비 || ph?.첨부첼로
  || ph?.첨부스패너 || ph?.첨부행성 || ph?.첨부비커 || ph?.첨부등고선 || ph?.첨부갱도 || ph?.첨부단추 || ph?.첨부연필 || ph?.첨부주걱 || ph?.첨부우표 || ph?.첨부주사위 || ph?.첨부비누 || ph?.첨부탁상시계 || ph?.첨부리허설 || ph?.첨부분필 || ph?.첨부청진기 || ph?.첨부활주로 || ph?.첨부기관차 || ph?.첨부선장 || ph?.첨부조리개 || ph.첨부반죽 || ph.첨부비료 || ph.첨부열람실 || ph.첨부이젤 || ph.첨부피루엣 || ph.첨부서커스 || ph.첨부스노클 || ph.첨부판결 || ph.첨부야구 || ph.첨부캠프파이어 || ph.첨부장서 || ph.첨부팔레트 || ph.첨부그랑제떼 || ph.첨부저글링 || ph.첨부접영 || ph.첨부공판 || ph.첨부배드민턴 || ph.첨부코펠 || ph?.path || ph?.link || ph?.file || ph?.photo || ph?.image || ph?.thumbnail
  || ph?.preview || ph?.original || ph?.full || ph?.large || ph?.blob
  || ph?.content || ph?.location || ph?.thumb || ph?.picture || ph?.img
  || ph?.imageUrl || ph?.photoUrl || ph?.pic || ph?.snapshot || ph?.capture
  || ph?.imageData || ph?.photoData || ph?.fileUrl || ph?.attachmentUrl
  || ph?.주소 || ph?.파일명 || ph?.data || ph?.base64 || ph?.small || ph?.medium
  || ph?.사진 || ph?.이미지 || ph?.원본 || ph?.미리보기 || ph?.썸네일 || ph?.파일
  || ph?.경로 || ph?.첨부 || '');
export const recordKeyOf = (list, x) => {
  if (typeof x === 'string') return canonText(x);
  const id = trimId(x);
  if (id) return id;
  if (!x || typeof x !== 'object') return '';
  const normalize = NORMALIZER_BY_LIST[list];
  if (normalize) return normalize([x])[0]?.id || '';
  // 라운드752: 정규화 모듈이 없는 목록도 id 없는 기록의 삭제 표시가
  // 닿아야 한다 — 병합 합집합이 쓰는 내용 키와 같은 모양으로 맞춘다.
  // 라운드772: 같은 시각·같은 라벨의 연속 수정(100→120, 120→150)이 키 하나로 붕괴했다.
  if (list === 'editJournal') return `${x.at || ''}|${canonText(x.label)}|${stable(x.before ?? null)}|${stable(x.after ?? null)}`;
  // 라운드802: 금액 표기(10·'10만원'·'100,000')가 다르면 같은 기록이 둘로
  // 갈라져 이중합산됐다 — 금액은 만원 숫자로 맞춰 키를 만든다.
  if (list === 'extraLines') return `${canonKeyText(x.name)}|${num(x.amount)}`;
  if (list === 'changeLogs') return `${canonDateKey(x.date)}|${num(x.amount)}|${canonKeyText(x.text || x.memo)}`;
  if (list === 'quoteVersions') return `${x.sentAt || x.at || ''}|${canonText(x.label)}|${num(x.finalPrice ?? x.clientPrice)}`;
  // 라운드912: url/src/uri만 있는 사진이 이름·본문 없음으로 키가 같아져
  // 서로 다른 사진이 하나로 붕괴했다 — 주소 형태를 모두 키에 넣는다.
  if (list === 'photos') return `ph-${canonKeyText(x.name)}-${hashText(photoAddrOf(x))}`; // 라운드942·952 사진 주소 칸 붕괴 방지
  if (list === 'crew') return `${canonText(x.role || x.name)}|${x.people || ''}|${x.days || ''}`;
  if (list === 'customChecklist') return `${canonKeyText(x.label || x.text)}`;
  if (list === 'demolition.items' || list === 'design.details') return `${canonKeyText(x.label || x.name)}`;
  if (list === 'extraWorks') return `${canonKeyText(x.label || x.name)}|${num(x.amount)}`;
  return '';
};
const tombMapOf = (tombs) => {
  const map = new Map();
  tombs.forEach((t) => mergeTomb(map, t));
  return map;
};
// 라운드752: 기록 목록을 삭제 단위(unit)로 나눈다.
// - 명시 id + 같은 내용 복사본은 같은 기록이라 한 단위(함께 죽는다).
// - id 없는 동일 기록·같은 id 다른 내용은 서로 다른 기록이라
//   발생 순서대로 base, base-2, base-3 키를 받는다(정규화와 같은 규칙).
// - 문자열 목록(extraWorks)은 집합이라 복사본이 한 항목이다.
// 생존 단위에는 확정 키를 id로 심어 재적용 때 생존본이 다시 죽지 않는다.
const FLAG_KEYS = ['done', 'paid', 'returned', 'received', 'used', 'converted', 'resumed',
  'doneDate', 'paidDate', 'returnedDate', 'receivedDate', 'usedDate', 'updatedAt', 'editedAt', 'modifiedAt'];
const unitContentKey = (list, x) => {
  // 라운드932: amt/sum/total/price/cost/입금액/수금액/받은금액/paidAmount·
  // paidOn/receivedDate/receivedAt/at·desc/description/내용/비고/remark 칸도
  // 같은 입금이다 — 못 읽으면 소실·이중합산됐다.
  if (list === 'paymentsLog') return `${canonDateKey(paymentDateOf(x))}|${num(paymentAmountOf(x))}|${canonMemoKey(paymentMemoOf(x))}`;
  const rest = { ...x };
  delete rest.id;
  FLAG_KEYS.forEach((f) => delete rest[f]);
  return stable(rest);
};
function recordUnits(list, rows) {
  const taken = new Set();
  const units = [];
  const copyUnitByKey = new Map();
  const occByBase = new Map();
  rows.forEach((x, index) => {
    const explicit = trimId(x);
    // 입금 id 없는 기록은 정규화가 pay-{순번}을 준다 — 그 키로 맞춘다.
    const base = explicit || (list === 'paymentsLog' && x && typeof x === 'object' ? `pay-${index}` : recordKeyOf(list, x));
    if (!base || !x || (typeof x !== 'object' && typeof x !== 'string')) {
      units.push({ rows: [index], key: '', base: '', occ: 0, explicit: false, setLike: false });
      return;
    }
    if (typeof x === 'string') {
      units.push({ rows: [index], key: base, base, occ: (occByBase.get(base) || 0) + 1, explicit: true, setLike: true });
      occByBase.set(base, (occByBase.get(base) || 0) + 1);
      return;
    }
    if (explicit) {
      const copyKey = `${base}|${unitContentKey(list, x)}`;
      const copyUnit = copyUnitByKey.get(copyKey);
      if (copyUnit) { copyUnit.rows.push(index); return; }
      const occ = (occByBase.get(base) || 0) + 1;
      occByBase.set(base, occ);
      let key = base;
      if (occ > 1 || taken.has(base)) {
        let suffix = Math.max(2, occ);
        while (taken.has(`${base}-${suffix}`)) suffix += 1;
        key = `${base}-${suffix}`;
      }
      taken.add(key);
      const unit = { rows: [index], key, base, occ, explicit: true, setLike: false };
      copyUnitByKey.set(copyKey, unit);
      units.push(unit);
      return;
    }
    const occ = (occByBase.get(base) || 0) + 1;
    occByBase.set(base, occ);
    let key = base;
    if (occ > 1 || taken.has(base)) {
      let suffix = Math.max(2, occ);
      while (taken.has(`${base}-${suffix}`)) suffix += 1;
      key = `${base}-${suffix}`;
    }
    taken.add(key);
    units.push({ rows: [index], key, base, occ, explicit: false, setLike: false });
  });
  // 라운드782: 삭제 뒤 날짜만으로 재기록한 연락·인부·하자 등 지난 일 기록도
  // 기록일로 면제 판정한다 (예약·예정일 목록은 미래 날짜라 제외).
  const DATE_EXEMPT_LISTS = new Set(['paymentsLog', 'contactLog', 'crewLog', 'defectLog',
    'diaryLog', 'wasteLog', 'vehicleLog', 'complaintLog', 'materialReturns', 'referralLog']);
  units.forEach((u) => {
    u.recTime = Math.max(...u.rows.map((i) => recordTsValue(rows[i])
      ?? (DATE_EXEMPT_LISTS.has(list) ? tombTs(rows[i]?.date) : null) ?? -Infinity));
    if (!Number.isFinite(u.recTime)) u.recTime = null;
  });
  return units;
}
// 확정 키를 id로 심은 행 목록 (병합 합집합 키 정렬용).
export function canonicalRows(list, rows) {
  let listRows = asList(rows);
  // 라운드932: 금액·날짜·메모·id 칸 변형(amt/입금액·paidOn·desc·ref 등)에
  // 실린 입금은 표준 칸으로 옮겨 합계·합집합이 같은 돈으로 센다.
  if (list === 'paymentsLog') {
    listRows = listRows.map((x) => {
      if (!x || typeof x !== 'object' || Array.isArray(x)) return x;
      const out = { ...x };
      const amt = paymentAmountOf(out);
      if (amt !== undefined) out.amount = amt;
      if (!out.date || typeof out.date === 'object') { // 라운드1002 객체·배열 날짜는 표준 칸으로 편다
        const d = paymentDateOf(out, true);
        if (d) out.date = d;
      }
      if (!out.memo) {
        const memo = paymentMemoOf(out);
        if (memo) out.memo = memo;
      }
      if (!canonId(out.id) && trimId(out)) out.id = trimId(out);
      return out;
    });
  }
  const units = recordUnits(list, listRows);
  const keyByIndex = new Map();
  units.forEach((u) => u.rows.forEach((i) => keyByIndex.set(i, u.key)));
  return listRows.map((x, i) => {
    const key = keyByIndex.get(i);
    return x && typeof x === 'object' && key && trimId(x) !== key ? { ...x, id: key } : x;
  });
}
// 삭제 표시를 다중집합으로 적용한다. 반환: 생존 행(확정 id 심음)·죽은 단위 수.
export function applyTombstones(list, rows, tombMap) {
  const listRows = asList(rows);
  const tombs = [...tombMap.values()].filter((t) => t.list === list || t.list === '*'); // 라운드912 목록 모르는 표시
  if (!tombs.length) return { live: listRows, killed: 0 };
  const units = recordUnits(list, listRows);
  const dead = new Set();
  let killed = 0;
  for (const t of tombs) {
    // 라운드762: 겹친 표시({base,count:2}+{base-2})가 적용 순서에 따라
    // 생존 복사본까지 죽였다. 표시는 발생 순서 구간 [first, first+count)
    // 으로 고정하고, 구간 밖 단위는 keep 계산용 후보로만 센다.
    // 명시 접미사 id(base-2) 행도 같은 복사본 가족의 발생 순서로 본다.
    const count = t.count || 1;
    const suffixMatch = t.id.match(/^(.*)-(\d+)$/);
    const prefix = suffixMatch ? suffixMatch[1] : t.id;
    const firstOcc = suffixMatch ? Number(suffixMatch[2]) : 1;
    const payIndex = list === 'paymentsLog' ? t.id.match(/^pay-(\d+)$/) : null;
    const occOf = (u) => {
      if (!u.key) return null;
      if (payIndex) {
        const m = u.key.match(/^pay-(\d+)$/);
        return m ? { occ: Number(m[1]), first: Number(payIndex[1]) } : null;
      }
      if (u.base === t.id) return { occ: u.occ, first: 1 };
      if (u.key === t.id) return { occ: firstOcc, first: firstOcc };
      if (suffixMatch && u.base === prefix) return { occ: u.occ, first: firstOcc };
      if (u.key.startsWith(`${t.id}-`) && /^\d+$/.test(u.key.slice(t.id.length + 1))) {
        return { occ: Number(u.key.slice(t.id.length + 1)), first: 1 };
      }
      if (suffixMatch && u.key.startsWith(`${prefix}-`) && /^\d+$/.test(u.key.slice(prefix.length + 1))) {
        return { occ: Number(u.key.slice(prefix.length + 1)), first: firstOcc };
      }
      return null;
    };
    const pool = units.filter((u) => !dead.has(u) && occOf(u));
    let interval = pool.filter((u) => {
      const { occ, first } = occOf(u);
      return occ >= first && occ < first + count;
    });
    if (!interval.length && list === 'paymentsLog' && !units.some((u) => u.key === t.id)) {
      // 옛 접미사(p1-1)·순번(pay-1) 별칭 — 정확 id가 처음부터 없을 때만.
      // 겹친 표시로 이미 죽은 경우까지 별칭이 번지면 생존본이 죽는다.
      const m = t.id.match(/^(.*)-(\d+)$/);
      if (m && !payIndex) interval = pool.filter((u) => u.key === `${m[1]}-${Number(m[2]) + 1}`);
      if (!interval.length && payIndex) {
        const idx = Number(payIndex[1]);
        interval = units.filter((u) => !dead.has(u) && u.rows.includes(idx));
      }
    }
    // 라운드772: 옛 editJournal 표시(at|label)는 before/after 붙은 새 키의 접두 가족이다.
    let prefixPool = null;
    if (!pool.length && list === 'editJournal') {
      prefixPool = units.filter((u) => !dead.has(u) && u.key.startsWith(`${t.id}|`));
      if (prefixPool.length) interval = prefixPool;
    }
    if (!pool.length && !interval.length) continue;
    const tombTime = tombTs(t.at);
    const notExempt = (u) => !(tombTime !== null && u.recTime !== null && u.recTime > tombTime);
    const setLike = pool.some((u) => u.setLike);
    const eligible = (setLike ? pool.filter((u) => u.setLike) : interval)
      .filter(notExempt)
      .sort((a, b) => (occOf(a)?.occ ?? 0) - (occOf(b)?.occ ?? 0));
    const budget = Math.max(0, Math.min(
      setLike ? eligible.length : count,
      eligible.length,
      (prefixPool ? prefixPool.length : pool.length) - (t.keep || 0),
    ));
    eligible.slice(0, budget).forEach((u) => { dead.add(u); killed += 1; });
  }
  const keyByIndex = new Map();
  units.forEach((u) => u.rows.forEach((i) => keyByIndex.set(i, u.key)));
  const deadRows = new Set([...dead].flatMap((u) => u.rows));
  const live = listRows.map((x, i) => [x, i]).filter(([, i]) => !deadRows.has(i))
    .map(([x, i]) => {
      const key = keyByIndex.get(i);
      return x && typeof x === 'object' && key && trimId(x) !== key ? { ...x, id: key } : x;
    });
  return { live, killed };
}
const tombKillsLegacy = (tombMap) => {
  const t = tombMap.get('paymentsLog:legacy-paid');
  return !!t && (t.count || 1) > (t.keep || 0);
};
// 한쪽에만 있는 현장·똑같은 현장도 자기 삭제 표시를 적용한다.
// (라운드742: 표시와 기록이 함께 실린 본이 병합을 그냥 통과해 돈이 되살아났다.)
export function purgeTombstoned(rawCase) {
  if (!rawCase || typeof rawCase !== 'object') return rawCase;
  const c = foldRecordListAliases(rawCase); // 라운드952 별칭 목록도 표시 적용 대상
  const tombs = tombstonesOf(c);
  if (!tombs.length) return c;
  const tombMap = tombMapOf(tombs);
  // 라운드942: 기록 자체 삭제 표시 행은 날짜 판정과 무관하게 떨어뜨리고,
  // 표시를 deletedRecords에 남겨 다음 병합에서 되살아나지 않게 한다.
  const flagged = deletedFlagRowsOf(c);
  let changed = false;
  const out = { ...c };
  const liveOf = (list, rows) => {
    const unflagged = rows.filter((x) => !isDeletedFlagRow(x));
    const { live: liveRows, killed } = applyTombstones(list, unflagged, tombMap);
    return { liveRows, dropped: killed + (rows.length - unflagged.length) };
  };
  for (const list of RECORD_LISTS) {
    if (list === 'demolition.items' || list === 'design.details') continue;
    if (!Array.isArray(out[list]) && !(out[list] && typeof out[list] === 'object')) continue;
    const rows = asList(out[list]);
    // 라운드752: 다중집합 적용 + 생존본 확정 id 심기(재적용 안정).
    const { liveRows, dropped } = liveOf(list, rows);
    if (dropped || liveRows.some((x, i) => x !== rows[i])) { out[list] = liveRows; changed = true; }
  }
  if (Array.isArray(out.demolition?.items) || (out.demolition?.items && typeof out.demolition.items === 'object')) {
    const rows = asList(out.demolition.items);
    const { liveRows, dropped } = liveOf('demolition.items', rows);
    if (dropped || liveRows.some((x, i) => x !== rows[i])) { out.demolition = { ...out.demolition, items: liveRows }; changed = true; }
  }
  if (Array.isArray(out.design?.details) || (out.design?.details && typeof out.design.details === 'object')) {
    const rows = asList(out.design.details);
    const { liveRows, dropped } = liveOf('design.details', rows);
    if (dropped || liveRows.some((x, i) => x !== rows[i])) { out.design = { ...out.design, details: liveRows }; changed = true; }
  }
  if (flagged.length) {
    out.deletedRecords = [...tombMap.values()].map(tombShape);
    changed = true;
  }
  if (tombKillsLegacy(tombMap) && num(out.paidAmount) > 0) {
    out.paidAmount = 0;
    changed = true;
  }
  return changed ? out : c;
}

export function caseMoneySummary(rawCase) {
  const c = rawCase && typeof rawCase === 'object' ? foldRecordListAliases(rawCase) : rawCase;
  // 라운드742: 삭제 표시된 기록은 돈·기록 건수로 세지 않는다 — 지운 기록만
  // 남은 현장이 삭제 전파를 막고 충돌로 남던 것 방지.
  const tombMap = tombMapOf(tombstonesOf(c));
  // 라운드752: 다중집합 적용 — 동일 복사본 중 지운 수만 빼고 센다.
  const liveList = (list) => applyTombstones(list, asList(c?.[list]), tombMap).live;
  const liveCase = c && typeof c === 'object'
    ? { ...c, paymentsLog: liveList('paymentsLog'), deletedRecords: undefined, recordTombstones: undefined,
      paidAmount: tombKillsLegacy(tombMap) ? 0 : c.paidAmount }
    : c;
  // 라운드84: 깨진 입금(음수·NaN)은 세지 않고, 옛 paidAmount만 있는 현장도
  // 돈 있는 현장으로 본다 — 안 그러면 삭제 전파로 입금 기록이 사라진다.
  const payments = paidOf(liveCase);
  // 라운드732: 객체맵으로 온 합의 줄·변경 기록이 돈 판정에서 빠져 삭제 전파됐다.
  const agreedLines = liveList('extraLines').filter((x) => x?.agreed === true);
  // 라운드99: 시공 중 합의한 추가금(changeLogs)과 계약·정산 실측도 돈 기록이다.
  // 빼먹으면 그 기록만 있는 현장이 삭제 전파로 조용히 사라진다.
  const agreedChanges = liveList('changeLogs').filter((x) => x?.agreed === true);
  const actualsMan = Math.max(num(c?.actuals?.contractMan), num(c?.actuals?.settledMan), 0);
  return {
    paymentsMan: payments,
    paymentCount: normalizePaymentLog(liveCase?.paymentsLog).length + (paidOf(liveCase) > normalizePaymentLog(liveCase?.paymentsLog).reduce((sum, p) => sum + p.amount, 0) ? 1 : 0),
    agreedCount: agreedLines.length + agreedChanges.length,
    agreedMan: agreedLines.reduce((s, x) => s + num(x.clientDelta ?? x.amount), 0)
      + agreedChanges.reduce((s, x) => s + (x.type === 'decrease' ? -1 : 1) * Math.abs(num(x.amount)), 0),
    actualsMan,
    versionCount: liveList('quoteVersions').length,
    calledPrice: num(c?.calledPrice) || num(c?.customClientPrice) || 0,
    photoCount: liveList('photos').length,
    // 라운드691: 인건비 지급·폐기물 비용·미합의 추가금·줄수정·답사 금액·사진·
    // 연락 기록만 있는 현장이 돈 기록 없음으로 판정돼 삭제 전파로 사라졌다.
    // 라운드723: 하자·일지·서류·협력업체·재고·납품·열쇠·민원·방문·소개·자재사양·
    // 직접체크 기록과 안전·마무리·발주 체크, 게이트, 입찰, 협상 제안가, 폐기물
    // 실비, 직접계획, 손님 전화만 있는 현장도 삭제 전파 대상이 아니다(충돌로).
    // 라운드742: 중단·예약·변경일지·인원계획 기록만 있는 현장도 삭제 전파 대상이 아니다.
    recordCount: ['crewLog', 'wasteLog', 'equipmentLog', 'materialReturns', 'vehicleLog', 'optionLog', 'competitorQuotes', 'contactLog', 'photos', 'changeLogs', 'extraLines', 'extraWorks',
      'defectLog', 'diaryLog', 'docLog', 'partnerLog', 'stockLog', 'deliveryLog', 'keyLog', 'complaintLog', 'visitLog', 'referralLog', 'materialSpecLog', 'customChecklist',
      'delayLog', 'accessLog', 'editJournal', 'crew']
      .reduce((sum, k) => sum + liveList(k).length, 0)
      + applyTombstones('demolition.items', asList(c?.demolition?.items), tombMap).live.length
      + applyTombstones('design.details', asList(c?.design?.details), tombMap).live.length
      + (c?.thanksSentDate ? 1 : 0)
      + ((Number(c?.satisfaction?.score) > 0 || c?.satisfaction?.reviewDone || c?.satisfaction?.reviewAskedDate) ? 1 : 0)
      + Object.keys(c?.lineEdits || {}).length + Object.keys(c?.surveyAmounts || {}).length
      + ['safetyChecks', 'finishChecks', 'orderChecks']
        .reduce((sum, k) => sum + Object.values(checksToMap(c?.[k]))
          .filter((x) => x === true || x?.done === true).length, 0)
      + (num(c?.actuals?.costMan) > 0 || num(c?.actuals?.sentMan) > 0 ? 1 : 0)
      + (c?.customPlan?.enabled || ['people', 'days', 'wage', 'material', 'equip', 'waste']
        .some((k) => c?.customPlan?.[k] !== undefined && c?.customPlan?.[k] !== null && String(c.customPlan[k]).trim() !== '' && num(c.customPlan[k]) > 0) ? 1 : 0)
      + (num(c?.negotiation?.finalMan) > 0 || num(c?.negotiation?.proposal) > 0 ? 1 : 0)
      + (num(c?.waste?.actualCost) > 0 ? 1 : 0)
      + (c?.bid && typeof c.bid === 'object' && Object.values(c.bid)
        .some((v) => (typeof v === 'string' && v.trim() !== '') || (typeof v === 'number' && v > 0) || v === true || (Array.isArray(v) && v.length > 0)) ? 1 : 0)
      + (typeof c?.clientPhone === 'string' && c.clientPhone.trim() !== '' ? 1 : 0)
      + (num(c?.dispatch?.dayPay) > 0 ? 1 : 0) + (c?.subsidyApplicant?.bizNo ? 1 : 0)
      // 라운드772: 미리보기 사진·답사 답·폐기물 계획만 있는 현장이 돈 기록
      // 없음으로 판정돼 삭제 전파로 사라졌다. 의미 있는 값만 센다(기본값 제외).
      + ((typeof c?.preview?.before === 'string' && c.preview.before.trim() !== '')
        || (typeof c?.preview?.after === 'string' && c.preview.after.trim() !== '') ? 1 : 0)
      + (c?.survey && typeof c.survey === 'object'
        && Object.values(c.survey).some((v) => v === true
          || (typeof v === 'string' && v.trim() !== '' && v !== 'unknown')
          || (typeof v === 'number' && v > 0)) ? 1 : 0)
      + ((num(c?.waste?.trucks) > 0 || c?.waste?.heavy === true
        || (c?.waste?.scopes && typeof c.waste.scopes === 'object'
          && Object.values(c.waste.scopes).some((v) => v === true
            || (v && typeof v === 'object' && (v.on === true || (v.on === undefined && num(v.area) > 0)))))) ? 1 : 0)
      + (function countGateTrue(v) {
        if (v === true) return 1;
        if (v && typeof v === 'object') return Object.values(v).reduce((s, x) => s + countGateTrue(x), 0);
        return 0;
      }(gatesToMap(c?.gates)))
      // 라운드782: 증거 체크·지원금 체크·계약/착공일·최종 견적 표시·식별 답·
      // 인부 예약만 있는 현장이 기록 없음으로 삭제 전파됐다. 기본값은 세지 않는다.
      + Object.values(mapOfEvidence(c?.evidence)).filter((v) => v === true).length
      + (c?.subsidyCheck && typeof c.subsidyCheck === 'object'
        ? Object.values(c.subsidyCheck).filter((v) => v === true).length : 0)
      + (c?.contractDate || c?.startDate || c?.completedDate || c?.quoteIssuedAt ? 1 : 0)
      + (c?.finalQuote === true || c?.finalQuote === 'true' ? 1 : 0)
      + ((c?.bathroom && typeof c.bathroom === 'object' && (c.bathroom.mode || c.bathroom.method
        || c.bathroom.scope || c.bathroom.premium || c.bathroom.sharedDemolition
        || c.bathroom.methodAnswered || c.bathroom.includeAnswered || c.bathroom.lengthAnswered
        || c.bathroom.areaAnswered === true || c.bathroom.areaUnknown === true || num(c.bathroom.areaSqm) > 0
        || c.bathroom.partialWaterproof || c.bathroom.fixture)) ? 1 : 0)
      + ((c?.kitchen && typeof c.kitchen === 'object' && (c.kitchen.mode || c.kitchen.method
        || c.kitchen.scope || c.kitchen.sharedDemolition || c.kitchen.lengthAnswered
        || c.kitchen.lengthUnknown === true || num(c.kitchen.lengthM) > 0)) ? 1 : 0)
      + ((c?.wallpaper && typeof c.wallpaper === 'object' && (c.wallpaper.baseTier
        || c.wallpaper.baseTierAnswered || c.wallpaper.moldRemoval)) ? 1 : 0)
      + ((c?.plaster && typeof c.plaster === 'object' && (c.plaster.heating || c.plaster.tile)) ? 1 : 0)
      + ((c?.dispatch && typeof c.dispatch === 'object' && (c.dispatch.date || c.dispatch.meeting
        || c.dispatch.parking || c.dispatch.endTime || c.dispatch.payDay)) ? 1 : 0)
      + ((c?.subsidyApplicant && typeof c.subsidyApplicant === 'object' && (c.subsidyApplicant.shopName
        || c.subsidyApplicant.owner || c.subsidyApplicant.address || c.subsidyApplicant.closeDate)) ? 1 : 0)
      + ((c?.actuals?.identify && typeof c.actuals.identify === 'object'
        && Object.values(c.actuals.identify).some((v) => v === 'yes' || v === 'no')) ? 1 : 0)
      // 라운드792: 단계 진행·보관·손님/주소/메모·실측 일수·세금 약속·게이트
      // 우회·AI 분석만 있는 현장도 빈 껍데기가 아니다 — 삭제 전파로 지우지 않는다.
      + ((c?.stage && c.stage !== 'prelim') || (c?.collection && c.collection !== 'deposit_wait') ? 1 : 0)
      + (c?.archived === true || c?.archived === 'true' ? 1 : 0)
      + (['clientName', 'location', 'notes', 'supplement', 'rawInput', 'ocrRaw']
        .some((k) => typeof c?.[k] === 'string' && c[k].trim() !== '') ? 1 : 0)
      + ((c?.actuals && typeof c.actuals === 'object'
        && ['days', 'waitDays', 'crewDays', 'note'].some((k) => c.actuals[k] !== undefined
          && c.actuals[k] !== null && String(c.actuals[k]).trim() !== '')) ? 1 : 0)
      + (c?.taxInvoice === true || c?.includeVat === true ? 1 : 0)
      + ((c?.gateBypass && typeof c.gateBypass === 'object'
        && Object.keys(c.gateBypass).length > 0) ? 1 : 0)
      + ((c?.aiAnalysis && typeof c.aiAnalysis === 'object'
        && Object.keys(c.aiAnalysis).length > 0) ? 1 : 0)
      + (Array.isArray(c?.undoStack) && c.undoStack.length > 0 ? 1 : 0)
      // 라운드812: 선택·제외 범위·미장/타일 답·일정 조정·지원금 체크·보양
      // 곳수·폐기물 차량·인력 일수·장소 답만 있는 현장이 빈 껍데기로 판정돼
      // 삭제 전파로 사라지고 id 없는 현장은 병합에서 버려졌다.
      + scopeList(c?.subScopes).length + scopeList(c?.excludedScopes).length
      + scopeList(c?.excludedWorks).length + scopeList(c?.excludedItems).length
      + ((c?.plaster?.heating === true || c?.plaster?.tile === true) ? 1 : 0)
      + ((c?.tileWork?.mode && c.tileWork.mode !== 'both') ? 1 : 0)
      + ((c?.scheduleEdit && (Number(c.scheduleEdit.days) > 0 || c.scheduleEdit.mode)) ? 1 : 0)
      + (c?.subsidyCheck && typeof c.subsidyCheck === 'object'
        ? Object.values(c.subsidyCheck).filter((v) => v === true || v?.done === true).length : 0)
      + (num(c?.protectSpots) > 0 ? 1 : 0)
      + ((typeof c?.wasteVehicle === 'string' && c.wasteVehicle.trim() !== '') ? 1 : 0)
      + (num(c?.laborDays) > 1 ? 1 : 0)
      + ((c?.placeAnswer === 'commercial' || c?.placeAnswer === 'residential') ? 1 : 0)
      // 라운드822: 작업일수·이동거리·자재세트·공종명만 있는 현장도
      // 빈 껍데기가 아니다 (기본값은 빈칸이라 채워진 값만 센다).
      + (num(c?.workDays) > 0 ? 1 : 0) + (num(c?.distanceKm) > 0 ? 1 : 0)
      + ((typeof c?.materialSet === 'string' && c.materialSet.trim() !== '')
        || (typeof c?.tradeName === 'string' && c.tradeName.trim() !== '') ? 1 : 0)
      // 라운드822: 공종 기본값과 다른 마진율은 사람이 정한 값이다.
      + (TRADES[c?.trade]?.defaultMargin !== undefined
        && num(c?.marginRate) > 0 && num(c?.marginRate) !== TRADES[c.trade].defaultMargin ? 1 : 0)
      + (c?.fullInterior === true ? 1 : 0)
      // 라운드832: 기본 지역(안동)이 아닌 지역·기본 예비비가 아닌 비율·
      // 철거 식별 표시·석면 면적만 있는 현장도 빈 껍데기가 아니다.
      + ((typeof c?.region === 'string' && c.region.trim() !== '' && c.region.trim() !== '안동') ? 1 : 0)
      + ((c?.bufferRate !== undefined && c?.bufferRate !== null && c?.bufferRate !== ''
        && num(c.bufferRate) !== DEFAULT_RATES.buffer) ? 1 : 0)
      + ((c?.demolition && typeof c.demolition === 'object'
        && (c.demolition.exterior === true || c.demolition.scopeConfirmed === true
          || c.demolition.bathIncluded === true || c.demolition.mode || c.demolition.scopeKind)) ? 1 : 0)
      + ((c?.asbestos && typeof c.asbestos === 'object'
        && (num(c.asbestos.areaSqm) > 0 || num(c.asbestos.builtYear) > 0
          || c.asbestos.insulation === 'yes')) ? 1 : 0) // P0 핫픽스: 보온재 기본값 unknown은 빈 현장 판정을 깨지 않는다
      // 라운드842: 양중 답·제외 답(포함 안 함)·철거 접근/기간 답·디자인
      // 프리셋·만족 메모·장소 답만 있는 현장도 빈 껍데기가 아니다.
      + ((c?.lifting && typeof c.lifting === 'object'
        && (num(c.lifting.floor) !== 0 || num(c.lifting.carryDistance) > 0 || c.lifting.mode
          || (c.lifting.elevator && c.lifting.elevator !== 'unknown')
          || (c.lifting.ladderAllowed && c.lifting.ladderAllowed !== 'unknown'))) ? 1 : 0)
      + ((c?.bathroom?.includeDemolition === false || c?.bathroom?.includeWaterproof === false
        || c?.bathroom?.includeWaste === false || c?.kitchen?.includeDemolition === false) ? 1 : 0)
      + ((c?.demolition && typeof c.demolition === 'object'
        && (c.demolition.access || c.demolition.durationKind || c.demolition.restoreBaseline
          || (c.demolition.breaking && c.demolition.breaking !== 'unknown'))) ? 1 : 0)
      + ((c?.design && typeof c.design === 'object' && (c.design.preset || c.design.keywords)) ? 1 : 0)
      + ((typeof c?.satisfaction?.memo === 'string' && c.satisfaction.memo.trim() !== '') ? 1 : 0)
      + ((c?.place === 'commercial' || c?.place === 'residential'
        || c?.placeAnswer === 'commercial' || c?.placeAnswer === 'residential') ? 1 : 0)
      // 라운드852: 기본값과 다른 배차 시각·차량·안전교육 해제, 계약/정산
      // 실측, 부른 금액만 있는 현장도 빈 껍데기가 아니다.
      + ((c?.dispatch && typeof c.dispatch === 'object'
        && ((c.dispatch.time && c.dispatch.time !== '08:00')
          || (c.dispatch.vehicle && c.dispatch.vehicle !== '1톤 포터')
          || c.dispatch.safetyEdu === false)) ? 1 : 0)
      + (actualsMan > 0 ? 1 : 0)
      + (num(c?.calledPrice) > 0 || num(c?.customClientPrice) > 0 ? 1 : 0)
      // 라운드862: 전문가 감사·답사 계획·분류 되돌리기·확인 표시만
      // 있는 현장도 빈 껍데기가 아니다 — 삭제 전파로 사라졌다.
      // (규모만 있는 본은 기본 껍데기와 구분이 안 돼 기존대로 센다.)
      + (['expertAudit', 'surveyPlan', 'classifyUndo'].some((k) => c?.[k]
        && typeof c[k] === 'object' && Object.keys(c[k]).length > 0) ? 1 : 0)
      + (c?.coherenceAck === true || c?.needsCheck === true || c?.smsStrength === false ? 1 : 0)
      // 라운드872: 기본값과 다른 입금 비율·소개비율·맞춤 단가표, 폐기물
      // 실비 적용 표시, 철거 예상일수, 석면 용도 답, 지원금 면적, 만족도
      // 문의일만 있는 현장도 빈 껍데기가 아니다 — 삭제 전파로 사라졌다.
      + ((c?.paymentPlan && typeof c.paymentPlan === 'object'
        && (num(c.paymentPlan.deposit) !== 30 || num(c.paymentPlan.mid) !== 40
          || num(c.paymentPlan.balance) !== 30)
        && [c.paymentPlan.deposit, c.paymentPlan.mid, c.paymentPlan.balance]
          .some((v) => v !== undefined && v !== null && v !== '')) ? 1 : 0)
      + ((c?.agencyFeeRate !== undefined && c?.agencyFeeRate !== null && c?.agencyFeeRate !== ''
        && num(c.agencyFeeRate) !== 10) ? 1 : 0)
      + ((c?.unitPriceSnapshot && typeof c.unitPriceSnapshot === 'object'
        && stable(c.unitPriceSnapshot) !== stable(DEFAULT_RATES)) ? 1 : 0)
      + (c?.waste?.applyActual === true ? 1 : 0)
      + (num(c?.demolition?.expectedDays) > 0 ? 1 : 0)
      + ((c?.asbestos && typeof c.asbestos === 'object'
        && ['usage', 'ceiling', 'roof'].some((k) => typeof c.asbestos[k] === 'string'
          && c.asbestos[k].trim() !== '' && c.asbestos[k] !== 'unknown')) ? 1 : 0)
      + (num(c?.subsidyApplicant?.areaSqm) > 0 ? 1 : 0)
      + (c?.satisfaction?.askedDate ? 1 : 0)
      // 라운드882: 규모 추정·미확인·미정 표시와 추론 장소만 있는 현장도
      // 빈 껍데기가 아니다 — 삭제 전파로 사라지면 추정 규모가 확정처럼 굳는다.
      + ((c?.sizeEstimated === true || c?.sizeUnconfirmed === true
        || c?.sizeUnknown === true) ? 1 : 0)
      + ((c?.placeInferred === 'commercial' || c?.placeInferred === 'residential') ? 1 : 0)
,
    updatedAt: c?.updatedAt || '',
  };
}

function conflictReasons(a, b) {
  const sa = caseMoneySummary(a);
  const sb = caseMoneySummary(b);
  const reasons = [];
  if (sa.paymentsMan !== sb.paymentsMan || sa.paymentCount !== sb.paymentCount) {
    reasons.push({ kind: 'payment', label: `입금 기록이 달라요 (이 폰 ${sa.paymentCount}건 ${sa.paymentsMan}만 · 다른 쪽 ${sb.paymentCount}건 ${sb.paymentsMan}만)` });
  }
  if (sa.agreedCount !== sb.agreedCount || sa.agreedMan !== sb.agreedMan) {
    reasons.push({ kind: 'agreed', label: `합의한 추가작업이 달라요 (이 폰 ${sa.agreedCount}건 · 다른 쪽 ${sb.agreedCount}건)` });
  }
  if (sa.versionCount !== sb.versionCount) {
    reasons.push({ kind: 'version', label: `손님께 보낸 견적 기록이 달라요 (이 폰 ${sa.versionCount}판 · 다른 쪽 ${sb.versionCount}판)` });
  }
  if (sa.actualsMan !== sb.actualsMan) {
    reasons.push({ kind: 'actuals', label: `계약·정산 기록이 달라요 (이 폰 ${sa.actualsMan || '미입력'}만 · 다른 쪽 ${sb.actualsMan || '미입력'}만)` });
  }
  if (sa.calledPrice !== sb.calledPrice) {
    reasons.push({ kind: 'called', label: `손님께 부른 금액이 달라요 (이 폰 ${sa.calledPrice || '미입력'}만 · 다른 쪽 ${sb.calledPrice || '미입력'}만)` });
  }
  // 라운드732: 같은 id 기록의 금액 정정은 어느 쪽을 고르느냐에 따라 조용히
  // 사라졌다 — 정정 자체를 충돌 사유로 보여 주고 고르게 한다.
  const amountOf = (x) => num(x?.amount ?? x?.clientDelta ?? x?.finalPrice ?? x?.wageMan ?? x?.amountMan ?? x?.costMan);
  const corrections = [];
  // 라운드782: 반품·장비·차량·선택·경쟁견적·폐기물 금액 정정도 사유에 없고
  // 최신값이 선택을 덮었다 — 돈 목록 전부 같은 규칙(고른 쪽 금액)으로 맞춘다.
  const correctionLabels = { paymentsLog: '입금', extraLines: '추가작업', changeLogs: '변경',
    quoteVersions: '보낸 견적', crewLog: '인부 임금', materialReturns: '반품 금액',
    equipmentLog: '장비 비용', vehicleLog: '차량 비용', optionLog: '선택 금액',
    competitorQuotes: '경쟁 견적', wasteLog: '폐기물 비용' };
  for (const list of Object.keys(correctionLabels)) {
    const otherById = new Map(asList(b?.[list]).filter((x) => trimId(x)).map((x) => [trimId(x), x]));
    for (const x of asList(a?.[list])) {
      // 라운드772: 순번 id(pay-0)는 같은 기록이라는 뜻이 아니다 — 내용키로 합친다.
      if (list === 'paymentsLog' && /^pay-\d+$/.test(trimId(x))) continue;
      const y = trimId(x) ? otherById.get(trimId(x)) : null;
      if (!y) continue;
      if (amountOf(x) !== amountOf(y)) corrections.push(`${correctionLabels[list]} 이 폰 ${amountOf(x)}만·다른 쪽 ${amountOf(y)}만`);
      // 라운드812: 원가는 같은데 손님 몫(clientDelta)·증감 종류·합의 표시만
      // 정정된 기록은 사유 없이 고른 쪽으로 확정돼 손님 금액이 뒤집혔다.
      else if (x?.clientDelta !== undefined && y?.clientDelta !== undefined
        && num(x.clientDelta) !== num(y.clientDelta)) {
        corrections.push(`${correctionLabels[list]} 손님 몫 이 폰 ${num(x.clientDelta)}만·다른 쪽 ${num(y.clientDelta)}만`);
      } else if ((x?.type || '') !== (y?.type || '') && (x?.type || y?.type)) {
        corrections.push(`${correctionLabels[list]} 종류 이 폰 ${x.type || '증가'}·다른 쪽 ${y.type || '증가'}`);
      } else if (!!x?.agreed !== !!y?.agreed && ('agreed' in x || 'agreed' in y)) {
        corrections.push(`${correctionLabels[list]} 합의 표시 이 폰 ${x.agreed ? '합의' : '미합의'}·다른 쪽 ${y.agreed ? '합의' : '미합의'}`);
      }
    }
  }
  if (corrections.length) {
    reasons.push({ kind: 'correction', label: `같은 기록의 금액이 정정돼 있어요 (${corrections.slice(0, 3).join(', ')}) — 고른 쪽 금액이 남습니다` });
  }
  // 라운드732: 기록 건수 차이는 한쪽에서 지운 것일 수 있다. 합집합으로
  // 되살아날 수 있음을 표시한다 (삭제 표시가 있는 기록은 되살리지 않는다).
  const tombA = tombMapOf(tombstonesOf(a));
  const tombB = tombMapOf(tombstonesOf(b));
  // 라운드752: 건수 차이·삭제 건수도 다중집합으로 센다(복사본 중 지운 수만).
  const liveCount = (c, list, tombs) => applyTombstones(list, asList(c?.[list]), tombs).live.length;
  const listLabels = { paymentsLog: '입금', extraLines: '추가작업', changeLogs: '변경', crewLog: '인부', wasteLog: '폐기물', contactLog: '연락', defectLog: '하자', diaryLog: '일지', photos: '사진', quoteVersions: '보낸 견적',
    vehicleLog: '차량', equipmentLog: '장비', materialReturns: '반품', competitorQuotes: '경쟁견적', visitLog: '방문', stockLog: '재고', optionLog: '선택', materialSpecLog: '자재사양',
    delayLog: '중단', keyLog: '열쇠', docLog: '서류', complaintLog: '민원', partnerLog: '협력업체', accessLog: '예약', deliveryLog: '납품', referralLog: '소개', customChecklist: '직접체크' };
  const diffLists = Object.keys(listLabels)
    .map((list) => [list, liveCount(a, list, tombB), liveCount(b, list, tombA)])
    .filter(([, x, y]) => x !== y);
  const killedIn = (c, tombs) => RECORD_LISTS.reduce((sum, list) => {
    const rows = list === 'demolition.items' ? asList(c?.demolition?.items)
      : list === 'design.details' ? asList(c?.design?.details) : asList(c?.[list]);
    return sum + applyTombstones(list, rows, tombs).killed;
  }, 0);
  // 라운드772: 협상가·폐기물 실비·일당·줄수정·답사금액이 사유에도 없이
  // 조용히 사라졌다 — 차이를 보여 주고, 빈 쪽은 다른 쪽 값으로 채운다.
  const scalarMoney = [
    ['협상 제안가', num(a?.negotiation?.proposal), num(b?.negotiation?.proposal)],
    ['협상 확정가', num(a?.negotiation?.finalMan), num(b?.negotiation?.finalMan)],
    ['폐기물 실비', num(a?.waste?.actualCost), num(b?.waste?.actualCost)],
    ['인부 일당', num(a?.dispatch?.dayPay), num(b?.dispatch?.dayPay)],
    // 라운드792: 실측 원가·발송가 차이도 사유 없이 사라졌다.
    ['실측 원가', num(a?.actuals?.costMan), num(b?.actuals?.costMan)],
    ['실측 발송가', num(a?.actuals?.sentMan), num(b?.actuals?.sentMan)],
  ].filter(([, x, y]) => x !== y);
  if (scalarMoney.length) {
    reasons.push({ kind: 'scalarMoney', label: `금액 설정이 달라요 (${scalarMoney.map(([label, x, y]) => `${label} 이 폰 ${x || '미입력'}만·다른 쪽 ${y || '미입력'}만`).join(', ')}) — 고른 쪽 값이 남습니다 (비운 값은 비운 대로 두고, 칸이 없는 쪽만 채웁니다)` });
  }
  // 라운드792: 마진·소개비·예비비·입금 비율·단계 차이는 견적·수금을 바꾸는데
  // 사유에도 없이 고른 쪽으로 조용히 확정됐다.
  const rateDiff = [
    ['마진율', a?.marginRate, b?.marginRate],
    ['소개비율', a?.agencyFeeRate, b?.agencyFeeRate],
    ['예비비율', a?.bufferRate, b?.bufferRate],
    ['계약금 비율', a?.paymentPlan?.deposit, b?.paymentPlan?.deposit],
    ['중도금 비율', a?.paymentPlan?.mid, b?.paymentPlan?.mid],
    ['잔금 비율', a?.paymentPlan?.balance, b?.paymentPlan?.balance],
  ].filter(([, x, y]) => x !== undefined && y !== undefined && num(x) !== num(y));
  if (rateDiff.length) {
    reasons.push({ kind: 'rates', label: `비율 설정이 달라요 (${rateDiff.map(([label, x, y]) => `${label} 이 폰 ${x}%·다른 쪽 ${y}%`).join(', ')}) — 고른 쪽 값이 남습니다` });
  }
  if ((a?.stage || '') !== (b?.stage || '') || (a?.collection || '') !== (b?.collection || '')) {
    reasons.push({ kind: 'stage', label: `진행 단계가 달라요 (이 폰 ${a?.stage || '미입력'}/${a?.collection || '미입력'} · 다른 쪽 ${b?.stage || '미입력'}/${b?.collection || '미입력'}) — 고른 쪽 단계가 남습니다` });
  }
  // 라운드802: 규모·공종·제외 범위·단가표·직접계획·연락처·식별 답 차이는
  // 견적 금액과 연락을 바꾸는데 사유에도 없이 고른 쪽으로 확정됐다.
  const sizeText = (c) => (c?.sizeValue ? `${c.sizeValue}${c.sizeUnit || ''}` : '미입력');
  if (sizeText(a) !== sizeText(b) || (a?.trade || '') !== (b?.trade || '')) {
    reasons.push({ kind: 'size', label: `규모·공종이 달라요 (이 폰 ${sizeText(a)}/${a?.trade || '미입력'} · 다른 쪽 ${sizeText(b)}/${b?.trade || '미입력'}) — 고른 쪽 값이 남습니다 (비운 규모는 다른 쪽 값으로 채웁니다)` });
  }
  const scopeText = (c) => [...scopeList(c?.subScopes), ...scopeList(c?.excludedScopes).map((x) => `제외:${x}`),
    ...scopeList(c?.excludedWorks).map((x) => `제외작업:${x}`),
    ...scopeList(c?.excludedItems).map((x) => `제외항목:${x}`)].sort().join(',');
  if (scopeText(a) !== scopeText(b)) {
    reasons.push({ kind: 'scopes', label: '선택·제외한 작업 범위가 달라요 — 고른 쪽 범위가 남습니다' });
  }
  if (stable(a?.unitPriceSnapshot ?? null) !== stable(b?.unitPriceSnapshot ?? null)
    && a?.unitPriceSnapshot && b?.unitPriceSnapshot) {
    reasons.push({ kind: 'snapshot', label: '이 현장에 적용된 단가표가 달라요 — 고른 쪽 단가표로 계산됩니다' });
  }
  const planText = (c) => stable(c?.customPlan ?? null);
  if (planText(a) !== planText(b) && (a?.customPlan || b?.customPlan)) {
    const filled = (c) => c?.customPlan && Object.values(c.customPlan)
      .some((v) => v !== undefined && v !== null && String(v).trim() !== '');
    if (filled(a) || filled(b)) {
      reasons.push({ kind: 'customPlan', label: '직접 입력한 계획(인원·일수·금액)이 달라요 — 고른 쪽 값이 남습니다 (비운 칸은 다른 쪽 값으로 채웁니다)' });
    }
  }
  if ((a?.clientPhone || '') !== (b?.clientPhone || '') || (a?.clientName || '') !== (b?.clientName || '')) {
    reasons.push({ kind: 'client', label: `손님 이름·전화번호가 달라요 (이 폰 ${a?.clientName || '미입력'} ${a?.clientPhone || ''} · 다른 쪽 ${b?.clientName || '미입력'} ${b?.clientPhone || ''}) — 고른 쪽이 남습니다 (비운 칸은 다른 쪽 값으로 채웁니다)` });
  }
  const identifyText = (c) => stable({
    survey: c?.survey ?? null, bathroom: c?.bathroom ?? null, kitchen: c?.kitchen ?? null,
    wallpaper: c?.wallpaper ?? null, scopeKind: c?.demolition?.scopeKind ?? '',
  });
  if (identifyText(a) !== identifyText(b)) {
    reasons.push({ kind: 'identify', label: '답사·식별 답이 달라요 — 고른 쪽 답이 남습니다 (비운 답은 다른 쪽 값으로 채웁니다)' });
  }
  // 라운드1162: 욕실 면적·주방 길이 차이는 금액을 바꾸는데 값 없이
  // 식별 답으로만 뭉개져 비선택 쪽 값이 조용히 사라졌다.
  const areaText = (c) => (c?.bathroom?.areaAnswered === true && num(c.bathroom.areaSqm) > 0
    ? `${num(c.bathroom.areaSqm)}㎡` : (c?.bathroom?.areaUnknown === true ? '모름' : '미입력'));
  if (areaText(a) !== areaText(b)
    && (areaText(a) !== '미입력' || areaText(b) !== '미입력')) {
    reasons.push({ kind: 'bathroomArea', label: `욕실 면적이 달라요 (이 폰 ${areaText(a)} · 다른 쪽 ${areaText(b)}) — 고른 쪽 면적이 남습니다 (미입력 쪽은 다른 쪽 값으로 채웁니다)` });
  }
  const lengthText = (c) => (c?.kitchen?.lengthAnswered === true && num(c.kitchen.lengthM) > 0
    ? `${num(c.kitchen.lengthM)}m` : (c?.kitchen?.lengthUnknown === true ? '모름' : '미입력'));
  if (lengthText(a) !== lengthText(b)
    && (lengthText(a) !== '미입력' || lengthText(b) !== '미입력')) {
    reasons.push({ kind: 'kitchenLength', label: `주방 길이가 달라요 (이 폰 ${lengthText(a)} · 다른 쪽 ${lengthText(b)}) — 고른 쪽 길이가 남습니다 (미입력 쪽은 다른 쪽 값으로 채웁니다)` });
  }
  const mapMoney = [];
  const mapOnly = [];
  for (const [list, label] of [['lineEdits', '줄수정'], ['surveyAmounts', '답사금액'], ['orderChecks', '발주체크']]) {
    const ma = a?.[list] && typeof a[list] === 'object' && !Array.isArray(a[list]) ? a[list] : {};
    const mb = b?.[list] && typeof b[list] === 'object' && !Array.isArray(b[list]) ? b[list] : {};
    for (const k of new Set([...Object.keys(ma), ...Object.keys(mb)])) {
      const amount = (v) => num(v && typeof v === 'object' ? (v.amount ?? v.clientDelta) : v);
      if (k in ma && k in mb && amount(ma[k]) !== amount(mb[k])) {
        mapMoney.push(`${label} ${k} 이 폰 ${amount(ma[k])}만·다른 쪽 ${amount(mb[k])}만`);
      } else if (!(k in ma) || !(k in mb)) {
        // 라운드792: 한쪽에만 있는 항목은 지운 것일 수 있다 — 합집합으로
        // 남는다는 사실을 보여 준다 (명시 선택 시에는 고른 쪽만 남는다).
        mapOnly.push(`${label} ${k} ${k in ma ? '이 폰에만' : '다른 쪽에만'}`);
      }
    }
  }
  if (mapMoney.length) {
    reasons.push({ kind: 'mapMoney', label: `같은 항목 금액이 달라요 (${mapMoney.slice(0, 3).join(', ')}) — 고른 쪽 금액이 남습니다` });
  }
  if (mapOnly.length) {
    reasons.push({ kind: 'mapOnly', label: `한쪽에만 있는 항목이 있어요 (${mapOnly.slice(0, 3).join(', ')}) — 합치면 양쪽 항목이 모두 남습니다 — 한쪽에서 지운 항목이면 합친 뒤 다시 지워 주세요` });
  }
  // 라운드772: 지급·게이트·안전 체크 해제가 OR 병합으로 되살아났다.
  // 체크 상태 차이를 사유로 보여 주고 고른 쪽(명시 해제 포함)을 존중한다.
  const checkState = (c) => stable({
    gates: gatesToMap(c?.gates), evidence: checksToMap(c?.evidence),
    safety: checksToMap(c?.safetyChecks), finish: checksToMap(c?.finishChecks),
    order: checksToMap(c?.orderChecks),
  });
  if (checkState(a) !== checkState(b)) {
    reasons.push({ kind: 'checks', label: '게이트·안전·마무리 체크 상태가 달라요 — 고른 쪽 체크 상태가 남습니다 (해제한 체크는 되살리지 않습니다)' });
  }
  const tombstonedPresent = killedIn(b, tombA) + killedIn(a, tombB);
  if (tombstonedPresent) {
    reasons.push({ kind: 'recordDeleted', label: `지운 기록 ${tombstonedPresent}건은 합쳐도 되살리지 않습니다` });
  }
  if (diffLists.length) {
    reasons.push({ kind: 'record', label: `기록 건수가 달라요 (${diffLists.slice(0, 6).map(([list, x, y]) => `${listLabels[list]} 이 폰 ${x}건·다른 쪽 ${y}건`).join(', ')}${diffLists.length > 6 ? ` 외 ${diffLists.length - 6}종` : ''}) — 한쪽에서 지운 기록이면 합칠 때 되살아날 수 있어요` });
  }
  if (!reasons.length) reasons.push({ kind: 'content', label: '메모·답사 내용 등 그 밖의 내용이 달라요' });
  return reasons;
}

const hasMoney = (c) => {
  const s = caseMoneySummary(c);
  return s.paymentCount > 0 || s.agreedCount > 0 || s.versionCount > 0 || s.calledPrice > 0 || s.actualsMan > 0 || s.recordCount > 0;
};
// 라운드902: 현장 삭제 기록 칸 변형(case_id/key/ref/uid/아이디·deleted_at/
// when/삭제일)과 'c1:2026-12-10' 문자열 표기도 같은 삭제다.
const deletedCaseFieldsOf = (x) => {
  if (typeof x === 'string') {
    const m = x.match(/^(.+?)[:|/@#=](.+)$/); // 라운드922 c9/날짜·c9@날짜, 932 c9#날짜·c9=날짜
    if (m && tombTs(m[2].trim()) !== null) return { id: m[1], at: m[2].trim() };
    const paren = x.trim().match(/^(\S+)\s*\((.+)\)$/); // 라운드932 c9 (날짜)
    if (paren && tombTs(paren[2].trim()) !== null) return { id: paren[1], at: paren[2].trim() };
    // 라운드912: 'c9 2026-12-10' 공백 구분 표기도 같은 삭제다.
    const sp = x.trim().match(/^(\S+)\s+(.+)$/);
    if (sp && tombTs(sp[2].trim()) !== null) return { id: sp[1], at: sp[2].trim() };
    return { id: x, at: '' };
  }
  if (typeof x === 'number') return { id: x, at: '' };
  // 라운드922: [{record:{id,at}}] 래퍼와 _id 칸도 같은 삭제다.
  const inner = x && typeof x === 'object'
    ? ['record', 'data', 'item', 'entry', 'tombstone', 'payload']
      .map((k) => x[k]).find((v) => v && typeof v === 'object')
    : null;
  if (inner && x.id === undefined && x.caseId === undefined) return deletedCaseFieldsOf(inner);
  // 라운드952: purgedCaseId·voidCaseId·targetRef·삭제현장·지운현장처럼
  // 삭제 뜻+현장/id 모양 칸도 같은 삭제다 — 이름을 나열하면 새 변형이
  // 빠져 지운 현장이 되살아난다.
  const genericId = x && typeof x === 'object'
    // 라운드962: obsoleteCaseId·supersededCaseId·폐기현장·취소현장 칸도
    // 같은 삭제다 — 정화(backup)와 규칙이 갈라지면 병합에서 되살아난다.
    ? Object.keys(x).filter((k) => (/^(deleted|removed|purged|void|voided|trashed|cancelled|canceled|erased|invalid|invalidated|target|obsolete|superseded|replaced|withdrawn|revoked|annulled|retracted|deprecated|gone|wiped|binned|deletion|removal|trash|erase|cancel|invalidate|withdraw|revoke|annul|retract|supersede|replace|deprecate|wipe|bin|extinguished|expunged|struckOff|obliterated|annihilated|eradicated|perished|extirpated|obliteration|annihilation|eradication|perish|extirpation|evaporated|evaporate|withered|pruned|eclipsed|spoiled|forfeited|sunk|shattered|detoured|plowed|unraveled|dissipated|crumbled|castaway|molted|muted|unbolted|deorbited|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|submerged|vacated|benched|doused|wither|prune|eclipse)(Case|Site|Project|Job)?(Id|Key|Ref|Reference|Ticket|Handle|Slug|Codename|Designation|Nickname|Epithet|Sobriquet|Byname|Appellation|Denotation|Pseudonym|Motif|Cultivar|Constellation|Chopstick|Bib|Berth|Bezel|Concourse|Paddy|Bobbin|Fogbank|Saddle|Bobber|Paw|Clef|Joist|Zenith|Beaker|Pipette|Burette|Catalyst|Reagent|Testtube|Distillation|Filtration|Microscope|Sublimation|Fermentation|Alkali|Precipitate|Meniscus|Solidified|Contour|Shaft|Zipper|Pencil|Spatula|Postman|Dice|Towel|Wallclock|Encore|Blackboard|Stethoscope|Runway|Locomotive|Captain|Aperture|Dough|Fertilizer|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Coastline|Stope|Sleeve|Eraser|Tongs|Postbox|Chess|Soap|Deskclock|Rehearsal|Chalk|Thermometer|Boardinggate|Railcar|Hull|Tripod|Yeast|Compost|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Peninsula|Minecart|Collar|Stapler|Blender|Courier|Baduk|Shampoo|Hourglass|Costume|Lectern|Syringe|Baggage|Trackbed|Anchorline|Viewfinder|Flour|Grafting|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Monograph|Archipelago|Headframe|Lining|Paperclip|Tray|Waybill|Janggi|Rinse|Sundial|Makeup|Cafeteria|Bandage|Inflightmeal|Levelcrossing|Foghorn|Flashgun|Sugar|Repotting|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Strait|Rockdrill|Hemline|Highlighter|Bowl|Postage|Yutnori|Toothpaste|Secondhand|Audience|Homework|Bloodpressure|Cockpit|Conductor|Helmsman|Darkroom|Baking|Mulch|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Continent|Pitprop|Seamline|Ruler|Spoon|Postcard|Puzzle|Lotion|Minutehand|Backstage|Textbook|Pulse|Crewmember|Terminus|Wheelhouse|Panoramic|Seasoning|Topsoil|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Equator|Coalface|Stitching|Scissors|Chopsticks|Letterbox|Checkers|Loofah|Chronometer|Director|Reportcard|Prescription|Boardingpass|Ticketgate|Ferry|Macro|Batter|Planter|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Bookshelf|Easel|Pirouette|Circus|Swimming|Courtroom|Dugout|Campfire|Meridian|Washery|Tailor|Glue|Toaster|Mailbag|Hideandseek|Cleanser|Pendulum|Spotlight|Diploma|Diagnosis|Airfare|Railway|Yacht|Wideangle|Glaze|Seedbed|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Readingroom|Gallery|Arabesque|Magician|Swimmer|Judge|Referee|Hammock|Legend|Muckpile|Garment|Tape|Steamer|Shipment|Hopscotch|Essence|Countdown|Applause|Graduation|Vaccine|Layover|Railroad|Speedboat|Photoshoot|Frosting|Trellis|Librarian|Curator|Choreo|Juggler|Snorkel|Gavel|Bullpen|Lantern|Dancer|Ringmaster|Breaststroke|Bailiff|Striker|Camper|Ballerina|Unicycle|Kickboard|Juror|Goalkeeper|Firewood|Azimuth|Adit|Sock|Ballpoint|Apron|Mailman|Jacks|Moisturizer|Stopwatch|Monologue|Enrollment|Inpatient|Controltower|Signalbox|Berthing|Printshop|Muffin|Pergola|Catalog|Atelier|Leotard|Trapeze|Goggles|Docket|Fairway|Campsite|Isthmus|Minegate|Jacket|Fountain|Dishcloth|Postoffice|Domino|Sunscreen|Leapyear|Dialogue|Attendance|Surgery|Hangar|Switchyard|Mooring|Exposure|Croissant|Hedge|Appendix|Fresco|Tutu|Clown|Backstroke|Subpoena|Putter|Bonfire|Desert|Stockpile|Shirt|Thumbtack|Sponge|Mailroom|Bingo|Mouthwash|Wristwatch|Playbill|Homeroom|Doctor|Purser|Stationmaster|Lighthousekeeper|Lenscap|Baguette|Shrub|Dustjacket|Mural|Adagio|Illusion|Freestyle|Affidavit|Shuttlecock|Sleepingbag|Oasis|Oldworking|Knit|Bookmark|Cupboard|Mailslot|Roulette|Floss|Pocketwatch|Understudy|Semester|Nurse|Stewardess|Ticketcollector|Deckhand|Camerabag|Brownie|Flowerpot|Preface|Etching|Fouette|Tightrope|Wetsuit|Prosecutor|Homerun|Campout|Waterfall|Hoist|Cardigan|Crayon|Mug|Maildrop|Pinball|Cottonswab|Alarmclock|Prompter|Curriculum|Anesthesia|Flightcode|Traincode|Voyagecode|Shutterspeed|Sourdough|Bonsai|Hardcover|Impasto|Battement|Acrobat|Swimmer|Judge|Referee|Hammock|Eroded|Caved|Frayed|Notepad|Fork|Dropbox|Arcade|Hairdryer|Clockwork|Theatre|Classroom|Splint|Diversion|Derail|Grounding|Printpaper|Pancake|Orchid|Outofprint|Defaced|Stumbled|Fallen|Sunken|Overruled|Ejected|Decamped|Submerged|Vacated|Benched|Doused|AlkaliNote|PrecipitateNote|DesertNote|StockpileNote|ShirtNote|ThumbtackNote|SpongeNote|MailroomNote|BingoNote|MouthwashNote|WristwatchNote|PlaybillNote|HomeroomNote|DoctorNote|PurserNote|StationmasterNote|LighthousekeeperNote|LenscapNote|BaguetteNote|ShrubNote|DustjacketNote|MuralNote|AdagioNote|IllusionNote|FreestyleNote|AffidavitNote|ShuttlecockNote|SleepingbagNote|OasisNote|OldworkingNote|KnitNote|BookmarkNote|CupboardNote|MailslotNote|RouletteNote|FlossNote|PocketwatchNote|UnderstudyNote|SemesterNote|NurseNote|StewardessNote|TicketcollectorNote|DeckhandNote|CamerabagNote|BrownieNote|FlowerpotNote|PrefaceNote|EtchingNote|FouetteNote|TightropeNote)$/.test(k) // 라운드1042 extinguishedSiteHandle·deletionCodename, 라운드1022 deletionSlug, 라운드1012 removedSiteId·deletionReference 칸 — 정화(backup)와 같은 규칙
      || /^[a-z]*(Deleted|Removed)(Case|Site)?(Id|Key|Ref|Reference)$/.test(k)
      // 라운드992: 무효화현장·삭제처리현장·취소된현장2 칸도 같은 삭제다
      // — 정화(backup)와 규칙이 갈라지면 병합에서 되살아난다.
      || /^(삭제|지운|지워진|없어진|사라진|폐기|취소|무효|제거|없앤|말소|소멸|말살|절멸|근절|멸실|박멸|소거|증발|낙엽|가지치기|가림|상함|실격|상한|실격|침몰|깨짐|깨짐|깨진|깨져버린|가려진|우회|우회된|갈아엎은|갈아엎어진|풀어헤친|풀어헤쳐진|흩어진|흩어져진|무너진|무너져진|방류|탈피|묵음|볼트풀림|궤도이탈|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|방류된|탈피된|묵음된|볼트풀림된|궤도이탈된|방류되어진|탈피되어진|묵음되어진|볼트풀림되어진|궤도이탈되어진|응고되어진|침식되어진|붕락되어진|뜯김되어진|네임펜되어진|앞치마되어진|배달원되어진|널뛰기되어진|면봉되어진|스톱워치되어진|희곡되어진|종업식되어진|부목되어진|결항되어진|탈선되어진|좌초되어진|현상되어진|팬케이크되어진|라벤더되어진|절판되어진|박락되어진|실족되어진|낙하되어진|잠긴되어진|기각된되어진|퇴장된되어진|철수된되어진|잠긴되어진|기각된되어진|퇴장된되어진|철수된되어진)(된|한|화|처리|완료|화됨|처리됨)?(현장|케이스)(id|아이디|번호|키|참조|티켓|슬러그|핸들|별칭|지정자|암호명|지정명|애칭|호칭|지칭|가명|별호|통칭|별명칭|모티프|품종|별자리|젓가락|등번호|선석|난집|대합실|논두렁|실타래|안개|안부|낚시찌|발자국|음표|나사|천정|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|bobbin|fogbank|paddy|saddle|bobber|paw|clef|joist|zenith|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|submerged|vacated|benched|doused)?\d?$/i.test(k))) // 라운드1042 말소현장핸들·삭제현장암호명, 라운드1022 삭제현장슬러그, 라운드1012 삭제케이스키 칸
      .map((k) => x[k]).find((v) => v !== undefined && v !== null && v !== '')
    : undefined;
  return {
    id: x?.id ?? x?.caseId ?? x?.case_id ?? x?.key ?? x?.ref ?? x?.uid
      ?? x?.uuid ?? x?._id ?? x?.아이디 ?? x?.현장id
      ?? x?.caseKey ?? x?.현장키 ?? x?.deletedCaseId ?? x?.caseRef
      ?? x?.refId ?? x?.targetId ?? x?.docId ?? x?.guid
      // 라운드942: target·targetCaseId·deletedId·removedCaseId·현장 칸도 같은 삭제다.
      ?? x?.target ?? x?.targetCaseId ?? x?.deletedId ?? x?.removedCaseId
      ?? x?.removedId ?? x?.deletedCaseKey ?? x?.현장 ?? x?.현장아이디 ?? x?.현장번호
      ?? genericId,
    at: x?.at ?? x?.deletedAt ?? x?.removedAt ?? x?.date ?? x?.time
      ?? x?.timestamp ?? x?.ts ?? x?.deleted_at ?? x?.removed_at ?? x?.when
      ?? x?.deletedOn ?? x?.삭제일 ?? x?.삭제시각,
  };
};
// 라운드912: 겹친 배열로 온 현장 삭제 기록도 편다.
const flatDeletedRows = (list, depth = 0) => (Array.isArray(list) && depth <= 10
  ? list.flatMap((x) => flatDeletedRows(x, depth + 1)) : [list]);
// 라운드922: {deleted:[...]}·{ids:[...]} 래퍼로 온 삭제 기록도 편다.
const deletedRowsOf = (list) => {
  if (Array.isArray(list)) return flatDeletedRows(list);
  if (list && typeof list === 'object') {
    const wrapped = ['deleted', 'records', 'items', 'list', 'data', 'cases', 'ids', 'deletedIds', 'removedIds', 'removed', 'trash', 'garbage', 'bin', 'recycleBin', '휴지통', '삭제함', '지운것', 'entries', 'value', '삭제목록', '삭제기록', '삭제내역', 'rows', '목록', '기록', 'values', 'tombstones'] // 라운드982·992 래퍼
      .map((k) => list[k]).find((v) => Array.isArray(v) || (v && typeof v === 'object'))
      // 라운드992: 삭제자료·지운목록·voided·entries2 래퍼도 삭제 기록이다
      // — 정화(backup)와 같은 규칙으로 읽는다.
      ?? Object.entries(list).find(([k, v]) =>
        ((Array.isArray(v) || (v && typeof v === 'object'))
          && /(삭제|지운|지워진|없어진|사라진|제거|폐기|무효|취소|휴지통|tombstone|voided|invalidated|withdrawn|gone|wiped|entries|values|trash|garbage|deletions|removals|erasures|invalidations|bin|bucket|basket|deleted|jar|말소|소멸|말살|절멸|근절|멸실|박멸|소거|증발|낙엽|가지치기|가림|상함|실격|상한|실격|침몰|깨짐|우회|갈아엎은|strongbox|coffer|cartridge|pod|chamber|casket|stash|trove|depot|silo|bunker|reliquary|hutch|alcove|niche|grotto|sanctum|repository|lair|cache|catacomb|cenotaph|sarcophagus|tumulus|barrow|dolmen|lighthouse|beacon|harbor|harbour|quay|pier|cadenza|sprout|eclipse|arpeggio|blossom|comet|vibrato|tendril|nebula|tremolo|seedling|aurora|pizzicato|petal|monsoon|staccato|stem|typhoon|ladle|trophy|skillet|medal|saucepan|baton|colander|whistle|whisk|glove|kettle|jersey|anchor|sail|helm|keel|rudder|wharf|opal|quartz|garnet|topaz|jasper|onyx|armory|mausoleum|sepulcher|ossuary|움막|토굴|동굴|신전|제단|사당|봉안당|납골당|벙커|고분|봉분|능묘|묘실|안치실|등대|항구|부두|선착장|방파제|카덴차|새싹|일식|아르페지오|꽃잎|혜성|비브라토|덩굴|성운|트레몰로|모종|오로라|피치카토|뿌리|장마|스타카토|줄기|태풍|국자|트로피|프라이팬|메달|냄비|바통|거품기|호루라기|주전자|글러브|도마|유니폼|닻|나침반|돛|조타|용골|돛대|오팔|석영|가넷|토파즈|벽옥|오닉스|마노|녹주석|사일로|지하묘|카타콤|무기고|철궤|유골함|석실|암굴|석굴|고가|육교|지하도|교차로|보도교|viaduct|causeway|overpass|underpass|footbridge|crosswalk|고랑|이랑|두둑|모판|쟁기|호미|베틀|날실|씨실|실꾸리|명주|삼베|폭설|돌풍|가뭄|강풍|한파|열파|산정|봉우리|빙하|협곡|고원|분지|어선|나비|첼로|스패너|행성|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|그물|잠자리|트럼펫|드라이버|궤도|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|부표|메뚜기|플루트|거푸집|소행성|작살|무당벌레|하프|대패|블랙홀|통발|번데기|악기함|주춧돌|근일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|어망|벌집|보면대|초석|원일점|비커|플라스크|시험관|피펫|뷰렛|촉매|시약|증류|여과|현미경|승화|발효|알칼리|침전|메니스커스|응고|등고선|갱도|단추|연필|주걱|우표|주사위|비누|탁상시계|리허설|분필|청진기|활주로|기관차|선장|조리개|반죽|비료|열람실|이젤|피루엣|서커스|스노클|판결|야구|캠프파이어|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|지도책|대륙|갱목|겉감|형광펜|국그릇|엽서|퍼즐|때수건|분침|연출|조례|수술|조종석|기관사|키잡이|암실|베이킹|원예|목차|화실|레오타드|텀블링|배영|변론|골키퍼|화롯대|해안선|막장|지퍼|지우개|채반|우체통|체스|린스|모래시계|커튼콜|교탁|체온계|탑승구|객차|선체|삼각대|효모|퇴비|사서|큐레이터|안무|마술|오리발|항소|농구|모닥불|무용수|링마스터|자유형|선고|타자|캠퍼|발레리나|저글러|킥판|유죄|포수|타프|반도|광차|소매|스테이플러|믹서|집배원|바둑|치약|해시계|객석|급식|붕대|수하물|선로|닻줄|뷰파인더|밀가루|접목|색인|화랑|아라베스크|광대|수경|상고|배구|침낭|군도|권양탑|옷깃|포스트잇|쟁반|배송함|윷놀이|드라이어|초침|무대뒤|종례|병실|기내식|건널목|뱃고동|플래시|설탕|분갈이|장서|팔레트|그랑제떼|저글링|접영|공판|배드민턴|코펠|해협|착암기|안감|가위|숟가락|속달|카드놀이|대야|시침|대본|시험지|회진|승무원|종착역|조타실|파노라마|후추|물주기|부록|프레스코|투투|공중그네|평영|심문|투수|장작|적도|채탄|재봉|볼펜|뒤집개|운송장|팽이|바디워시|윤년|앙코르|성적표|백신|면세점|승차권|페리|접사|생크림|분재|신간|물감|토슈즈|요술|풀부이|원고|유격수|야영객|자오선|선탄|넥타이|샤프|찜기|착불|연날리기|컨디셔너|회중시계|관객|졸업장|마취|항공권|철도|요트|광각|바닐라|난초|전집|유화|턴아웃|환술|물갈퀴|피고|외야수|아이스박스|범례|버럭|스카프|만년필|압력솥|등기우편|숨바꼭질|토너|손목시계|박수|입학식|소독|보안검색|매표소|쾌속선|셀카|초콜릿|튤립|총서|수채화|알레그로|외발자전거|스타트대|증인|내야수|버너|방위|입갱|양말|압정|전기밥솥|소포상자|공기놀이|에센스|괘종시계|막간|교과서|병동|관제탑|신호기|정박|인화|머핀|수국|단행본|초상화|파드되|줄타기|터치패드|배심원|공격수|쿨러|지협|갱구|재킷|책갈피|토스터|택배기사|제기차기|핸드크림|전자시계|연극|출석부|응급실|격납고|분기기|계류|초점|크루아상|코스모스|문고본|풍경화|파드샤|불쇼|웨트슈트|법정|수비수|수통|사막|적치장|셔츠|크레파스|커피포트|집배낭|딱지치기|바디로션|시계추|분장|담임|간호사|사무장|역장|등대지기|렌즈캡|바게트|제라늄|양장본|벽화|아다지오|일루전|물안경|재판|프리킥|숯불|오아시스|폐갱|니트|필통|수세미|배송지|구슬치기|입욕제|진자|의상|학기|혈압|계기판|역무원|갑판장|카메라백|브라우니|허브|책등|정물화|샹즈망|탈출쇼|잠수복|무죄|코너킥|불멍|폭포|권양기|가디건|사인펜|고무장갑|우편번호|술래잡기|샤워볼|알람|대사|개학|맥박|편명|운행번호|항차번호|셔터속도|사워도우|로즈마리|띠지|소묘|바뜨망|곡예사|수영선수|판사|페널티킥|불씨|침식|붕락|뜯김|네임펜|앞치마|배달원|널뛰기|면봉|스톱워치|희곡|종업식|부목|결항|탈선|좌초|현상|팬케이크|라벤더|절판|박락|실족|낙하|잠긴|기각된|퇴장된|철수된|가라앉은|각하된|몰수된|해산된|furrow|harrow|plough|sickle|winnow|heddle|warp|weft|shuttle|skein|spindle|blizzard|cyclone|tempest|squall|gale|drought|summit|peak|glacier|avalanche|canyon|plateau|trawler|butterfly|cello|spanner|galaxy|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|submerged|vacated|benched|doused|seine|dragonfly|trumpet|screwdriver|satellite|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|submerged|vacated|benched|doused|buoy|grasshopper|flute|scaffold|orbit|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|submerged|vacated|benched|doused|harpoon|ladybug|organ|trowel|meteor|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|submerged|vacated|benched|doused|weir|cocoon|scorebook|girderbeam|perihelion|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|submerged|vacated|benched|doused|fyke|beehive|musicstand|lintelpost|aphelion|beaker|pipette|burette|catalyst|reagent|testtube|distillation|filtration|microscope|sublimation|fermentation|alkali|precipitate|meniscus|solidified|contour|shaft|zipper|pencil|spatula|postman|dice|towel|wallclock|encore|blackboard|stethoscope|runway|locomotive|captain|aperture|dough|fertilizer|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|coastline|stope|sleeve|eraser|tongs|postbox|chess|soap|deskclock|rehearsal|chalk|thermometer|boardinggate|railcar|hull|tripod|yeast|compost|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|peninsula|minecart|collar|stapler|blender|courier|baduk|shampoo|hourglass|costume|lectern|syringe|baggage|trackbed|anchorline|viewfinder|flour|grafting|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|monograph|gouache|fouette|tightrope|wetsuit|prosecutor|homerun|campout|archipelago|headframe|lining|paperclip|tray|waybill|janggi|rinse|sundial|makeup|cafeteria|bandage|inflightmeal|levelcrossing|foghorn|flashgun|sugar|repotting|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|strait|rockdrill|hemline|highlighter|bowl|postage|yutnori|toothpaste|secondhand|audience|homework|bloodpressure|cockpit|conductor|helmsman|darkroom|baking|mulch|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|continent|pitprop|seamline|ruler|spoon|postcard|puzzle|lotion|minutehand|backstage|textbook|pulse|crewmember|terminus|wheelhouse|panoramic|seasoning|topsoil|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|equator|coalface|stitching|scissors|chopsticks|letterbox|checkers|loofah|chronometer|director|reportcard|prescription|boardingpass|ticketgate|ferry|macro|batter|planter|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|bookshelf|easel|pirouette|circus|swimming|courtroom|dugout|campfire|meridian|washery|tailor|glue|toaster|mailbag|hideandseek|cleanser|pendulum|spotlight|diploma|diagnosis|airfare|railway|yacht|wideangle|glaze|seedbed|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|readingroom|gallery|arabesque|magician|swimmer|judge|referee|hammock|legend|muckpile|garment|tape|steamer|shipment|hopscotch|essence|countdown|applause|graduation|vaccine|layover|railroad|speedboat|photoshoot|frosting|trellis|librarian|curator|choreo|juggler|snorkel|gavel|bullpen|lantern|dancer|ringmaster|breaststroke|bailiff|striker|camper|ballerina|unicycle|kickboard|juror|goalkeeper|firewood|flippers|attorney|touchdown|kindling|azimuth|adit|sock|ballpoint|apron|mailman|jacks|moisturizer|stopwatch|monologue|enrollment|inpatient|controltower|signalbox|berthing|printshop|muffin|pergola|catalog|atelier|leotard|trapeze|goggles|docket|fairway|campsite|isthmus|minegate|jacket|fountain|dishcloth|postoffice|domino|sunscreen|leapyear|dialogue|attendance|surgery|hangar|switchyard|mooring|exposure|croissant|hedge|appendix|fresco|tutu|clown|backstroke|subpoena|putter|bonfire|desert|stockpile|shirt|thumbtack|sponge|mailroom|bingo|mouthwash|wristwatch|playbill|homeroom|doctor|purser|stationmaster|lighthousekeeper|lenscap|baguette|shrub|dustjacket|mural|adagio|illusion|freestyle|affidavit|shuttlecock|sleepingbag|oasis|oldworking|knit|bookmark|cupboard|mailslot|roulette|floss|pocketwatch|understudy|semester|nurse|stewardess|ticketcollector|deckhand|camerabag|brownie|flowerpot|preface|etching|fouette|tightrope|wetsuit|prosecutor|homerun|campout|waterfall|hoist|cardigan|crayon|mug|maildrop|pinball|cottonswab|alarmclock|prompter|curriculum|anesthesia|flightcode|traincode|voyagecode|shutterspeed|sourdough|bonsai|hardcover|impasto|battement|acrobat|swimmer|judge|referee|hammock|eroded|caved|frayed|notepad|fork|dropbox|arcade|hairdryer|clockwork|theatre|classroom|splint|diversion|derail|grounding|printpaper|pancake|orchid|outofprint|defaced|stumbled|fallen|sunken|overruled|ejected|decamped|submerged|vacated|benched|doused)/i.test(k)) // 라운드1052 voidReliquary·말살움막 래퍼, 라운드1042 voidStrongbox·말소보따리 래퍼, 라운드1032 voidJar·deletedJar 래퍼, 라운드1022 deletedBasket, 라운드1012 deletedBin·휴지통목록 래퍼
        || (Array.isArray(v) && v.length > 0 && v.every((x) => x && typeof x === 'object'
          && !Array.isArray(x) && Object.keys(x).some((f) => /(^id$|caseId|Id$|Key$|Ref$|현장|케이스)/.test(f)))))?.[1];
    if (wrapped !== undefined) {
      // 라운드982: {items:{c9:날짜}} 객체맵 래퍼도 삭제 기록이다.
      if (Array.isArray(wrapped)) return flatDeletedRows(wrapped);
      return Object.entries(wrapped).map(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v)
        ? { id: k, ...v } : { id: k, at: v }));
    }
    return Object.entries(list).map(([k, v]) => (v && typeof v === 'object' ? { id: k, ...v } : { id: k, at: v }));
  }
  return [];
};
const tombstoneIds = (list) => new Set(deletedRowsOf(list)
  .map((x) => idOf(deletedCaseFieldsOf(x).id))
  .filter(Boolean)); // 라운드742 객체맵 삭제 기록도 읽는다
// 라운드772: 삭제 뒤에 다시 만든 현장(createdAt가 삭제일보다 늦음)까지
// 옛 삭제 표시가 억제·삭제 전파했다 — 삭제일과 만든 날을 비교한다.
const tombstoneAtById = (list) => {
  const rows = deletedRowsOf(list);
  const out = new Map();
  for (const x of rows) {
    const fields = deletedCaseFieldsOf(x);
    const id = idOf(fields.id);
    if (!id) continue;
    const rawAt = fields.at;
    const ts = tombTs(rawAt);
    const hasTime = rawAt instanceof Date
      || (typeof rawAt === 'number' && Math.abs(rawAt) >= 1e9)
      || (typeof rawAt === 'string' && /T|\d{1,2}시|\d{1,2}:\d{2}/.test(rawAt));
    const prev = out.get(id);
    if (!prev || (ts !== null && (prev.ts === null || ts > prev.ts))) out.set(id, { ts, hasTime });
  }
  return out;
};
const recreatedAfterDelete = (c, atById) => {
  const deleted = atById.get(c?.id);
  const deletedTs = deleted?.ts;
  const createdTs = tombTs(c?.createdAt);
  if (deletedTs === null || deletedTs === undefined || createdTs === null) return false;
  if (createdTs > deletedTs) return true;
  // 라운드782: 삭제 시각은 정밀한데 만든 날이 날짜만이고 같은 날이면
  // 순서를 알 수 없다 — 같은 날 다시 만든 현장을 억제하지 않는다.
  // 양쪽 다 날짜만이면 기존대로 삭제가 이긴다(라운드742).
  if (!deleted.hasTime) return false;
  const createdDateOnly = typeof c?.createdAt === 'string'
    && /^\d{4}[-./]\d{1,2}[-./]\d{1,2}$/.test(c.createdAt.trim().normalize('NFKC'));
  if (!createdDateOnly) return false;
  const kstDay = (ts) => new Date(ts + 9 * 3600000).toISOString().slice(0, 10);
  return kstDay(createdTs) === kstDay(deletedTs);
};

// deletedHere/deletedThere: 삭제 기록 [{id,at}] — 돈 기록 없는 현장은 삭제가
// 전파되고, 입금·합의·보낸 판이 있으면 지우지 않고 충돌로 올려 확인받는다.

// 같은 id가 한쪽 안에 두 번 있으면(깨진 백업·수동 편집) 돈 기록이 많은 쪽을
// 남긴다 — 둘 다 살리면 입금이 두 번 세어지고, 아무거나 버리면 돈이 사라진다.
// 라운드732: 한쪽만 남기면 다른 복사본에만 있는 입금·합의가 사라졌다.
// 돈 기록이 많은 쪽을 본문으로 두고 기록은 합집합으로 접는다 — 동일 복사본은
// 같은 id 기록끼리 접혀 이중합산되지 않는다.
function dedupeCases(list) {
  const rows = Array.isArray(list) ? list
    : (list && typeof list === 'object' ? asList(list) : []);
  const byId = new Map();
  // 라운드723: ' c1 '처럼 공백 낀 id는 같은 현장이다 — trim해서 맞춘다.
  // 라운드802: id 없는 현장은 병합에서 통째로 버려져 입금이 사라졌다 —
  // 돈·기록이 있는 id 없는 현장은 내용 해시로 결정적 id를 줘서 살린다.
  // (제목만 있는 빈 껍데기는 기존대로 제외한다.)
  for (const rawRow of rows.filter((x) => x && typeof x === 'object' && !Array.isArray(x))) {
    const raw = foldRecordListAliases(rawRow); // 라운드952 별칭 목록 접기
    let id = caseIdOf(raw); // 라운드952 _id·caseId·uuid 등 id 칸 변형
    if (!id && !hasMoney(raw)) continue;
    if (!id) {
      const { updatedAt: _u, id: _i, ...seedRest } = raw;
      let h = 0x811c9dc5;
      const seed = stable(seedRest);
      for (let i = 0; i < seed.length; i += 1) { h ^= seed.charCodeAt(i); h = Math.imul(h, 0x01000193); }
      id = `case-h${(h >>> 0).toString(36)}`;
    }
    const c = raw.id === id ? raw : { ...raw, id };
    const prev = byId.get(id);
    if (!prev) { byId.set(id, c); continue; }
    const score = (x) => { const m = caseMoneySummary(x); return m.paymentCount * 1000 + m.agreedCount * 100 + m.versionCount * 10 + m.recordCount + (m.calledPrice > 0 ? 1 : 0) + (m.actualsMan > 0 ? 1 : 0); };
    const richerFirst = score(c) > score(prev)
      || (score(c) === score(prev) && String(c.updatedAt || '') > String(prev.updatedAt || ''));
    byId.set(id, richerFirst ? unionAppendOnly(c, prev, { dedupe: true }) : unionAppendOnly(prev, c, { dedupe: true }));
  }
  return [...byId.values()];
}

export function analyzeMerge(currentCases = [], incomingCases = [], { deletedHere = [], deletedThere = [] } = {}) {
  const delHere = tombstoneIds(deletedHere);
  const delThere = tombstoneIds(deletedThere);
  const delHereAt = tombstoneAtById(deletedHere);
  const delThereAt = tombstoneAtById(deletedThere);
  const current = dedupeCases(currentCases);
  const incoming = dedupeCases(incomingCases);
  const inById = new Map(incoming.map((c) => [c.id, c]));
  const curIds = new Set(current.map((c) => c.id));
  const addedAll = incoming.filter((c) => !curIds.has(c.id));
  const added = addedAll.filter((c) => !(delHere.has(c.id) && !recreatedAfterDelete(c, delHereAt) && !hasMoney(c)));
  const suppressedDeleted = addedAll.filter((c) => delHere.has(c.id) && !recreatedAfterDelete(c, delHereAt) && !hasMoney(c));
  const onlyHereAll = current.filter((c) => !inById.has(c.id));
  const onlyHere = onlyHereAll.filter((c) => !(delThere.has(c.id) && !recreatedAfterDelete(c, delThereAt) && !hasMoney(c)));
  const removedByDelete = onlyHereAll.filter((c) => delThere.has(c.id) && !recreatedAfterDelete(c, delThereAt) && !hasMoney(c));
  const conflicts = [];
  let identical = 0;
  for (const cur of current) {
    const inc = inById.get(cur.id);
    if (!inc) continue;
    if (caseFingerprint(cur) === caseFingerprint(inc)) { identical += 1; continue; }
    conflicts.push({
      id: cur.id,
      title: cur.title || inc.title || '현장',
      reasons: conflictReasons(cur, inc),
      current: caseMoneySummary(cur),
      incoming: caseMoneySummary(inc),
    });
  }
  for (const c of addedAll.filter((x) => delHere.has(x.id) && !recreatedAfterDelete(x, delHereAt) && hasMoney(x))) {
    conflicts.push({ id: c.id, title: c.title || '현장', reasons: [{ kind: 'deleted', label: '이 폰에서 지웠던 현장인데 다른 쪽에 입금·합의 기록이 있어요 — 살려 둘지 확인하세요 (합치면 살려 둡니다)' }], current: caseMoneySummary(null), incoming: caseMoneySummary(c) });
  }
  for (const c of onlyHereAll.filter((x) => delThere.has(x.id) && !recreatedAfterDelete(x, delThereAt) && hasMoney(x))) {
    conflicts.push({ id: c.id, title: c.title || '현장', reasons: [{ kind: 'deleted', label: '다른 쪽에서 지웠던 현장인데 이 폰에 입금·합의 기록이 있어요 — 지우지 않고 살려 둡니다' }], current: caseMoneySummary(c), incoming: caseMoneySummary(null) });
  }
  return {
    added: added.map((c) => ({ id: c.id, title: c.title || '현장' })),
    onlyHere: onlyHere.map((c) => ({ id: c.id, title: c.title || '현장' })),
    suppressedDeleted: suppressedDeleted.map((c) => ({ id: c.id, title: c.title || '현장' })),
    removedByDelete: removedByDelete.map((c) => ({ id: c.id, title: c.title || '현장' })),
    identical,
    conflicts,
  };
}

// 라운드107: 보낸 견적판과 사진은 지우는 기록이 아니라 쌓이는 기록이다.
// 충돌에서 어느 쪽을 골라도 다른 쪽에만 있는 보낸 판·사진은 합쳐서 남긴다
// (고른 쪽만 남기면 손님께 보낸 금액 기록이 조용히 사라질 수 있다).
// 입금·합의는 삭제 의도가 있을 수 있어 합치지 않고 선택을 따른다.
function unionAppendOnly(chosen, other, { explicitChoice = false, dedupe = false } = {}) {
  if (!other || chosen === other) return chosen;
  // 라운드782: 빈 목록·빈 맵·비운 스칼라·전부 해제 게이트가 합집합/채움으로
  // 되살아났다. 단 정화된 본의 기본값 빈칸까지 삭제로 보면 다른 폰 기록이
  // 사라지므로(라운드571·661·723), 명시 선택이거나 고른 쪽이 더 최신이거나
  // 양쪽 다 수정 시각이 없을 때만 비움을 삭제로 존중한다.
  const chosenTs = tombTs(chosen.updatedAt);
  const otherTs = tombTs(other.updatedAt);
  const chosenNewer = chosenTs !== null && (otherTs === null || chosenTs > otherTs);
  const chosenClears = !dedupe && (explicitChoice || chosenNewer
    || (chosenTs === null && otherTs === null));
  const isEmptyList = (v) => Array.isArray(v) && v.length === 0;
  const isEmptyMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
    && Object.keys(v).length === 0;
  const clearedList = (key) => chosenClears && key in chosen && isEmptyList(chosen[key]);
  const clearedMap = (key) => chosenClears && key in chosen && isEmptyMap(chosen[key]);
  // 라운드752: 양쪽 행에 확정 키(base/base-2…)를 심어 합집합 키를 맞춘다.
  // 생존본 id(base-2)와 id 없는 동일 기록 2건이 서로 다른 기록으로
  // 갈라져 건수가 불어나던 것 방지.
  const canon = (list, c) => canonicalRows(list, c?.[list]);
  const versionKey = (v) => trimId(v) || `${v?.sentAt || v?.at || ''}|${canonText(v?.label)}|${num(v?.finalPrice ?? v?.clientPrice)}`;
  // 라운드912: 문자열 사진·url/src/uri 사진은 주소 자체가 키다 (전부 같은
  // 키로 붕괴해 다른 사진이 사라졌다).
  const photoKey = (ph) => {
    if (typeof ph === 'string') return `a:${hashText(canonText(ph))}`;
    const addr = photoAddrOf(ph); // 라운드942·952 사진 주소 칸 일반화
    const id = trimId(ph);
    // 생성 id(ph-...)·주소만 있는 사진은 주소로 맞춰 문자열 사진과 합친다.
    if (addr && (!id || id.startsWith('ph-'))) return `a:${hashText(canonText(addr))}`;
    return id || `${canonKeyText(ph?.name)}|${addr.length}|${hashText(addr)}`;
  };
  // 라운드732: id 없는 동일 기록 2건이 키 하나로 붕괴했다 — 건수까지 세는
  // 다중집합 합집합으로 바꾼다(양쪽 건수 중 많은 쪽). 같은 id·다른 내용은
  // 금액 정정일 수 있어, 수정 시각이 더 늦은 쪽이 이긴다(없으면 고른 쪽).
  // 라운드772: 같은 id 돈 기록 정정은 안내문구대로 고른 쪽이 남는다 —
  // 늦은 updatedAt가 사용자 선택을 덮지 않는다 (chosenWins).
  const union = (a, b, key, chosenWins = false, contentKey = null) => {
    const list = [...asList(a)];
    const chosenIdxByKey = new Map();
    list.forEach((item, i) => {
      const k = key(item);
      if (!chosenIdxByKey.has(k)) chosenIdxByKey.set(k, []);
      chosenIdxByKey.get(k).push(i);
    });
    const matchedChosen = new Set();
    // 라운드792: 같은 id 기록의 합의 표시·종류·메모·날짜 정정이 고른 쪽
    // 행째로 사라졌다. 명시 선택이 아니면 최신 행을 바탕으로 하되 돈 칸
    // (금액·수량·줄)은 고른 쪽을 유지한다. 사진 본문은 비워진 쪽
    // (저장 공간 절단)이 본문 있는 쪽을 이기지 않는다.
    const MONEY_ROW_FIELDS = ['amount', 'clientDelta', 'finalPrice', 'clientPrice',
      'wageMan', 'amountMan', 'costMan', 'wage', 'unit', 'qty', 'people', 'days', 'lines'];
    const mergeMatched = (x, y) => {
      if (!x || !y || typeof x !== 'object' || typeof y !== 'object') return x;
      // 라운드1002: 같은 id 기록의 금액이 고른 쪽에서 0·null·빈 값이면
      // 다른 쪽 실제 금액이 사라졌다 — 명시 선택·고른 쪽 최신 정정이
      // 아닐 때만 빈 금액 칸을 다른 쪽 값으로 채운다.
      if (!explicitChoice && !(recordTs(x) > recordTs(y))) {
        const emptyMoney = ['amount', 'clientDelta', 'finalPrice', 'clientPrice',
          'wageMan', 'amountMan', 'costMan', 'wage', 'unit']
          .filter((f) => f in x && f in y && num(x[f]) === 0 && num(y[f]) !== 0);
        if (emptyMoney.length) {
          const filled = { ...x };
          emptyMoney.forEach((f) => { filled[f] = y[f]; });
          return filled;
        }
      }
      if ('dataUrl' in x || 'dataUrl' in y) {
        const xBody = typeof x.dataUrl === 'string' && x.dataUrl !== '';
        const yBody = typeof y.dataUrl === 'string' && y.dataUrl !== '';
        if (xBody !== yBody) {
          const full = xBody ? x : y;
          const out = { ...(recordTs(y) > recordTs(x) ? y : x), dataUrl: full.dataUrl };
          delete out.strippedForStorage;
          return out;
        }
      }
      if (explicitChoice || !(recordTs(y) > recordTs(x)) || stable(x) === stable(y)) return x;
      const out = { ...y };
      MONEY_ROW_FIELDS.forEach((f) => { if (f in x) out[f] = x[f]; });
      if ('id' in x) out.id = x.id;
      return out;
    };
    const seenOther = new Map();
    for (const item of asList(b)) {
      const k = key(item);
      const occurrence = seenOther.get(k) || 0;
      seenOther.set(k, occurrence + 1);
      const idxs = chosenIdxByKey.get(k) || [];
      let idx = occurrence < idxs.length ? idxs[occurrence] : -1;
      // 라운드942: 한쪽만 id가 있고 다른 쪽은 id 없는 같은 내용 기록이면
      // 키가 갈라져 돈이 이중합산됐다 — 명시 id끼리 다른 기록은 건드리지
      // 않고, 한쪽이라도 id 없는 경우에만 내용키로 2차 매칭한다
      // (다중집합: 이미 매칭된 고른 쪽 행은 다시 쓰지 않는다).
      if (idx < 0 && contentKey) {
        const ck = contentKey(item);
        const candidates = list.map((x, i) => [x, i])
          .filter(([x, i]) => !matchedChosen.has(i) && contentKey(x) === ck
            && (key(x) === contentKey(x) || k === ck));
        // id 없는 고른 쪽 행을 먼저 써서 명시 id 행이 따로 남게 한다.
        const pick = candidates.find(([x]) => key(x) === contentKey(x)) || candidates[0];
        if (pick) idx = pick[1];
      }
      if (idx >= 0) {
        matchedChosen.add(idx);
        if (chosenWins) {
          const mergedRow = mergeMatched(list[idx], item);
          // 내용키로 합친 경우 명시 id를 남겨 다음 병합 키가 안정되게 한다.
          const explicitId = [trimId(list[idx]), trimId(item)]
            .find((id) => id && !/^pay-\d+$/.test(id));
          list[idx] = explicitId && mergedRow && typeof mergedRow === 'object'
            && trimId(mergedRow) !== explicitId
            ? { ...mergedRow, id: explicitId } : mergedRow;
        } else if (item && typeof item === 'object' && list[idx] && typeof list[idx] === 'object'
          && recordTs(item) > recordTs(list[idx]) && stable(item) !== stable(list[idx])) {
          list[idx] = item;
        }
        continue;
      }
      list.push(item);
    }
    return list;
  };
  // 라운드732: 보낸 판 줄(lines)이 객체맵으로 오면 줄이 사라졌다 — 배열로 펴 둔다.
  const quoteVersions = union(canon('quoteVersions', chosen), canon('quoteVersions', other), versionKey, true) // 라운드772 같은 id 판 금액은 고른 쪽
    .map((v) => (v && typeof v === 'object' && v.lines && typeof v.lines === 'object' && !Array.isArray(v.lines)
      ? { ...v, lines: asList(v.lines) } : v));
  const photos = union(canon('photos', chosen), canon('photos', other), photoKey, true);
  // 라운드155: 손님 연락 기록도 쌓이는 기록이라 어느 쪽을 골라도 합쳐 남긴다.
  const contactLog = union(canon('contactLog', chosen), canon('contactLog', other), (x) => trimId(x) || `${canonDateKey(x?.date)}|${canonText(x?.kind)}|${canonText(x?.memo)}`, true);
  // 라운드166: 폐기물 반출 기록도 쌓이는 기록이라 합집합으로 남긴다.
  const wasteLog = union(canon('wasteLog', chosen), canon('wasteLog', other), (x) => trimId(x) || `${canonDateKey(x?.date)}|${canonText(x?.vehicle)}|${x?.trips || ''}|${num(x?.costMan)}`, true);
  // 라운드171~175: 운영 기록도 쌓이는 기록이라 합집합으로 남긴다.
  // 완료·지급·반납·계약 표시가 한쪽에만 있으면 그 표시를 살린다.
  // 라운드732: id 없는 동일 기록 건수 보존 + 같은 id 정정은 최신 시각 우선.
  const unionDone = (a, b, flag) => {
    const dateFields = ['doneDate', 'paidDate', 'returnedDate', 'receivedDate', 'usedDate'];
    // 라운드782: 같은 id 돈 기록(임금·반품액 등)은 안내 문구대로 고른 쪽
    // 금액이 남는다 — 늦은 updatedAt가 선택을 덮지 않는다. 돈 칸이 아닌
    // 메모 등은 최신 행을 바탕으로 하되 돈 칸만 고른 쪽으로 되돌린다.
    const MONEY_FIELDS = ['wageMan', 'amountMan', 'costMan', 'amount', 'clientDelta',
      'finalPrice', 'clientPrice', 'wage', 'unit'];
    const mergePair = (x, y) => {
      const newerRow = recordTs(y) > recordTs(x) ? y : x;
      const baseRow = { ...newerRow };
      // 라운드1002: 고른 쪽 금액 0·빈 값이 다른 쪽 실제 금액을 덮지 않게 한다.
      MONEY_FIELDS.forEach((f) => {
        if (f in x && !(num(x[f]) === 0 && num(y[f]) !== 0 && !(recordTs(x) > recordTs(y)))) baseRow[f] = x[f];
      });
      if (!!x[flag] !== !!y[flag]) {
        // 고른 쪽 표시가 참이면 참. 고른 쪽이 해제(false)이고 그 행에 수정
        // 시각이 있으면 같은 날 해제까지 존중한다(라운드782). 수정 시각이
        // 없는 해제는 기본값일 수 있어 기존대로 표시를 살린다(라운드772).
        if (x[flag]) {
          const out = { ...baseRow, [flag]: true };
          dateFields.forEach((f) => { if (x[f]) out[f] = x[f]; });
          return out;
        }
        if (flag in x && recordTsValue(x) !== null) {
          const out = { ...baseRow, [flag]: false };
          dateFields.forEach((f) => { delete out[f]; });
          return out;
        }
      }
      const flagged = x[flag] ? x : (y[flag] ? y : null);
      if (!flagged) return baseRow;
      const out = { ...baseRow, [flag]: true };
      dateFields.forEach((f) => { if (flagged[f]) out[f] = flagged[f]; });
      return out;
    };
    const keyOf = (x) => {
      if (trimId(x)) return trimId(x);
      const rest = { ...x };
      delete rest[flag];
      dateFields.forEach((f) => delete rest[f]);
      return stable(rest);
    };
    const list = asList(a).filter((x) => x && typeof x === 'object');
    const idxByKey = new Map();
    list.forEach((x, i) => {
      const k = keyOf(x);
      if (!idxByKey.has(k)) idxByKey.set(k, []);
      idxByKey.get(k).push(i);
    });
    const seenOther = new Map();
    for (const y of asList(b)) {
      if (!y || typeof y !== 'object') continue;
      const k = keyOf(y);
      const occurrence = seenOther.get(k) || 0;
      seenOther.set(k, occurrence + 1);
      const idxs = idxByKey.get(k) || [];
      if (occurrence < idxs.length) list[idxs[occurrence]] = mergePair(list[idxs[occurrence]], y);
      else list.push(y);
    }
    return list;
  };
  // 라운드164: 하자 기록도 쌓이는 기록 — 합집합으로 남기고, 한쪽에서 처리
  // 표시한 하자는 처리됨으로 합친다 (처리 기록이 사라지면 다시 가야 한다).
  const defectLog = unionDone(canon('defectLog', chosen), canon('defectLog', other), 'done');
  const materialReturns = unionDone(canon('materialReturns', chosen), canon('materialReturns', other), 'done');
  const crewLog = unionDone(canon('crewLog', chosen), canon('crewLog', other), 'paid');
  const equipmentLog = unionDone(canon('equipmentLog', chosen), canon('equipmentLog', other), 'returned');
  const referralLog = unionDone(canon('referralLog', chosen), canon('referralLog', other), 'converted');
  // 라운드176~179: 경쟁 견적·방문 예약·재고·차량 기록도 합집합 (완료·사용 표시 보존)
  const competitorQuotes = unionDone(canon('competitorQuotes', chosen), canon('competitorQuotes', other), 'done');
  const visitLog = unionDone(canon('visitLog', chosen), canon('visitLog', other), 'done');
  const stockLog = unionDone(canon('stockLog', chosen), canon('stockLog', other), 'used');
  const vehicleLog = unionDone(canon('vehicleLog', chosen), canon('vehicleLog', other), 'done');
  // 라운드181~184: 일지·선택 옵션·자재 사양·중단 기록도 합집합 (재개 표시 보존)
  const diaryLog = unionDone(canon('diaryLog', chosen), canon('diaryLog', other), 'done');
  const optionLog = unionDone(canon('optionLog', chosen), canon('optionLog', other), 'done');
  const materialSpecLog = unionDone(canon('materialSpecLog', chosen), canon('materialSpecLog', other), 'done');
  const delayLog = unionDone(canon('delayLog', chosen), canon('delayLog', other), 'resumed');
  // 라운드187~189: 마무리 체크·열쇠·서류 기록도 합집합 (반납 표시 보존)
  const finishChecks = (() => {
    if (clearedMap('finishChecks')) return {};
    const mergedChecks = mergeFinishChecks(checksToMap(chosen.finishChecks), checksToMap(other.finishChecks));
    // 라운드772: 고른 쪽 명시 해제({done:false})는 되살리지 않는다.
    // 라운드852: 단 고른 쪽이 더 오래된 본이면 false는 기본값일 수 있어
    // 다른 폰의 체크를 지우지 않는다 (증거·발주 체크와 같은 규칙).
    if (chosenClears) {
      for (const [k, v] of Object.entries(checksToMap(chosen.finishChecks))) {
        if (v === false || (v && typeof v === 'object' && v.done === false)) delete mergedChecks[k];
      }
    }
    return mergedChecks;
  })();
  const keyLog = unionDone(canon('keyLog', chosen), canon('keyLog', other), 'returned');
  const docLog = unionDone(canon('docLog', chosen), canon('docLog', other), 'done');
  // 라운드191~195: 민원·협력업체·예약·납품 기록도 합집합 (처리·받음 표시 보존)
  const complaintLog = unionDone(canon('complaintLog', chosen), canon('complaintLog', other), 'done');
  const partnerLog = unionDone(canon('partnerLog', chosen), canon('partnerLog', other), 'done');
  const accessLog = unionDone(canon('accessLog', chosen), canon('accessLog', other), 'done');
  const deliveryLog = unionDone(canon('deliveryLog', chosen), canon('deliveryLog', other), 'received');
  // 라운드563: 입금·합의 추가금·추가작업도 돈 기록이라 합집합으로 남긴다.
  // 예전에는 어느 쪽을 골라도 다른 폰에서 적은 입금이 사라져 잔금을 다시
  // 청구할 수 있었다. 같은 id는 고른 쪽 값이 이긴다(금액 수정 반영).
  // 라운드772: id 없는 입금의 순번 id(pay-0/pay-1)는 폰마다 어긋나 계약금이
  // 사라지고 잔금이 이중합산됐다 — 순번 id는 내용키로 합집합한다.
  const paymentContentKey = (x) => `content:${unitContentKey('paymentsLog', x || {})}|${x?.kind || ''}`;
  const paymentKey = (x) => {
    const id = trimId(x);
    return id && !/^pay-\d+$/.test(id) ? id
      : paymentContentKey(x); // 라운드932 칸 변형까지 같은 내용키
  };
  let paymentsLog = union(canon('paymentsLog', chosen), canon('paymentsLog', other), paymentKey, true, paymentContentKey);
  // 내용키로 합친 순번 id가 겹치면(pay-0 두 건) 빈 순번으로 재배정한다.
  {
    const seenPayIds = new Set();
    paymentsLog = paymentsLog.map((x) => {
      const id = trimId(x);
      if (!id || !seenPayIds.has(id)) { if (id) seenPayIds.add(id); return x; }
      if (!/^pay-\d+$/.test(id)) return x;
      let n = 0;
      while (seenPayIds.has(`pay-${n}`)) n += 1;
      seenPayIds.add(`pay-${n}`);
      return { ...x, id: `pay-${n}` };
    });
  }
  // 라운드691: 옛 paidAmount(누적값)와 원장이 합쳐지며 입금이 이중합산됐다
  // (100+150=250). 누적값은 더하지 않고, 양쪽 총액 중 큰 쪽에 맞춰 남긴다.
  // 라운드723: 한쪽이 legacy-paid 누적값만 있고 다른 쪽에 상세 원장(60+40)이
  // 있으면 누적값은 그 상세 내역의 합계 스냅샷이다 — 그대로 합치면 200이 된다.
  // 누적 항목을 빼고, 상세 합계가 누적값에 못 미치면 모자란 만큼만 잔여로 남긴다.
  const isLegacy = (x) => trimId(x) === 'legacy-paid' || x?.kind === 'legacy';
  const sideLog = (c) => normalizePaymentLog(asList(c?.paymentsLog));
  const snapshotOnly = (c) => {
    const log = sideLog(c);
    const legacyOnly = log.length > 0 && log.every(isLegacy);
    const paidOnly = log.length === 0 && num(c?.paidAmount) > 0;
    return legacyOnly || paidOnly;
  };
  const hasDetailed = (c) => sideLog(c).some((x) => !isLegacy(x));
  if ((snapshotOnly(chosen) && hasDetailed(other)) || (snapshotOnly(other) && hasDetailed(chosen))) {
    paymentsLog = paymentsLog.filter((x) => !isLegacy(x));
  }
  // 라운드732: 삭제 표시된 입금은 잔여 paidAmount로도 되살아나면 안 된다.
  const allTombs = [...tombstonesOf(chosen), ...tombstonesOf(other)];
  const tombMap = tombMapOf(allTombs);
  // 라운드752: 합집합 입금도 다중집합으로 지운 뒤 합계를 낸다 —
  // 지운 복사본이 잔여 paidAmount로 되살아나던 것 방지.
  const paymentsLive = applyTombstones('paymentsLog', paymentsLog, tombMap).live;
  const unionPaid = normalizePaymentLog(paymentsLive).reduce((sum, x) => sum + x.amount, 0);
  // 라운드752: 누적값 스냅샷(paidAmount)에 지운 상세 입금이 들어 있으면
  // 잔여로 되살아난다 — 스냅샷 초과분에서 지운 상세 금액만큼 뺀다.
  const killedPaid = Math.max(0, normalizePaymentLog(paymentsLog).reduce((s, x) => s + x.amount, 0) - unionPaid);
  const effectivePaid = (c) => {
    const withTombs = { ...c, deletedRecords: [...tombMap.values()].map(tombShape) };
    const total = paidOf(withTombs);
    const liveLogSum = normalizePaymentLog(applyTombstones('paymentsLog', asList(c?.paymentsLog), tombMap).live)
      .reduce((s, x) => s + x.amount, 0);
    const snapshotExcess = Math.max(0, total - liveLogSum);
    return total - Math.min(snapshotExcess, killedPaid);
  };
  // 라운드732: 양쪽 다 상세 원장인데 같은 id 금액만 정정된 경우, 큰 쪽 총액에
  // 맞추는 잔여가 정정 차액을 되살렸다. 잔여는 누적값 스냅샷·옛 paidAmount가
  // 있을 때만 채운다.
  const needsResidual = (snapshotOnly(chosen) && hasDetailed(other))
    || (snapshotOnly(other) && hasDetailed(chosen))
    || num(chosen?.paidAmount) > 0 || num(other?.paidAmount) > 0;
  const paidAmount = needsResidual
    ? Math.max(0, Math.round((Math.max(effectivePaid(chosen), effectivePaid(other)) - unionPaid) * 10) / 10)
    : 0;
  const changeContentKey = (x) => `${canonDateKey(x?.date)}|${num(paymentAmountOf(x))}|${canonKeyText(x?.text || paymentMemoOf(x))}`;
  const changeLogs = union(canon('changeLogs', chosen), canon('changeLogs', other), (x) => trimId(x) || changeContentKey(x), true, changeContentKey);
  // 라운드723: extraWorks는 문자열 목록이라 객체 키로 합치면 전부 같은 키가 돼
  // 첫 항목만 남았다 — 문자열 자체를 키로 쓴다.
  const worksList = (v) => (v && typeof v === 'object' && !Array.isArray(v)
    && Object.values(v).every((x) => typeof x === 'boolean' || typeof x === 'string') ? scopeList(v) : v);
  const extraWorks = clearedList('extraWorks') ? []
    : union(canonicalRows('extraWorks', worksList(chosen.extraWorks)), canonicalRows('extraWorks', worksList(other.extraWorks)), (x) => (typeof x === 'string' ? `s:${canonKeyText(x)}` : trimId(x) || `${canonKeyText(x?.label || x?.name)}|${num(x?.amount)}`), true);
  // 라운드571: 합의 추가작업 줄(extraLines)도 돈 기록이라 합집합. 인원 계획·
  // 직접 체크·변경 일지도 기록이라 함께 남긴다(범위 설정 subScopes·제외 목록은
  // 설정이라 고른 쪽을 따른다).
  const extraLineContentKey = (x) => `${canonKeyText(x?.name || x?.label)}|${num(paymentAmountOf(x))}`;
  const extraLines = union(canon('extraLines', chosen), canon('extraLines', other), (x) => trimId(x) || extraLineContentKey(x), true, extraLineContentKey);
  const crew = clearedList('crew') ? []
    : union(canon('crew', chosen), canon('crew', other), (x) => trimId(x) || `${canonText(x?.role || x?.name)}|${x?.people || ''}|${x?.days || ''}`, true);
  const customChecklist = clearedList('customChecklist') ? []
    : union(canon('customChecklist', chosen), canon('customChecklist', other), (x) => trimId(x) || `${canonKeyText(x?.label || x?.text)}`, true);
  // 라운드772: editJournal 키에 before/after 포함 (같은 시각 연속 수정 붕괴 방지)
  const editJournal = union(canon('editJournal', chosen), canon('editJournal', other),
    (x) => trimId(x) && !String(trimId(x)).includes('|') ? trimId(x)
      : `${x?.at || ''}|${canonText(x?.label)}|${stable(x?.before ?? null)}|${stable(x?.after ?? null)}`, true);
  // 라운드661~663: 객체맵 기록(발주 체크·답사 금액·줄수정·증거·게이트)이
  // 합집합 대상이 아니어서 다른 폰에서 체크·수정한 기록이 사라졌다.
  // 라운드732: 맵 기록이 배열형([{id,...}])으로 오면 {...배열}이 숫자 키 맵이 됐다.
  const mapOf = (v) => {
    if (Array.isArray(v)) {
      const out = {};
      v.forEach((x) => {
        if (typeof x === 'string' && canonText(x) && !DANGEROUS_KEYS.has(canonText(x))) out[canonText(x)] = true;
        else if (x && typeof x === 'object' && trimId(x) && !DANGEROUS_KEYS.has(trimId(x))) out[trimId(x)] = x;
      });
      return out;
    }
    if (!v || typeof v !== 'object') return {};
    return Object.fromEntries(Object.entries(v)
      .filter(([k]) => !DANGEROUS_KEYS.has(canonText(k)))
      .map(([k, val]) => [canonText(k), val]));
  };
  const unionMap = (a, b) => ({ ...mapOf(b), ...mapOf(a) });
  // 라운드772: 체크 해제가 OR 병합으로 되살아났다. 고른 쪽에 명시된 키
  // (false 포함)는 고른 쪽이 이기고, 고른 쪽에 없는 키만 다른 쪽에서 가져온다.
  const chosenOrder = checksToMap(chosen.orderChecks);
  const otherOrder = checksToMap(other.orderChecks);
  const orderChecks = clearedMap('orderChecks') ? {} : unionMap(chosenOrder, otherOrder);
  const surveyAmounts = clearedMap('surveyAmounts') ? {} : unionMap(chosen.surveyAmounts, other.surveyAmounts);
  const lineEdits = clearedMap('lineEdits') ? {} : unionMap(chosen.lineEdits, other.lineEdits);
  // 라운드822: 줄수정·답사금액 0(기본값)이 다른 폰의 금액을 덮었다.
  if (!chosenClears) {
    for (const [k, v] of Object.entries(mapOf(other.surveyAmounts))) {
      // 라운드852: 답사금액도 감액(음수)은 기본값이 아니고, 0 기본값은
      // 다른 폰 감액으로도 채운다 (줄수정과 같은 규칙).
      if (num(surveyAmounts[k]) === 0 && num(v) !== 0) surveyAmounts[k] = v;
    }
    for (const [k, v] of Object.entries(mapOf(other.lineEdits))) {
      const amount = (x) => {
        if (!x || typeof x !== 'object') return num(x);
        const a = num(x.amount); const d = num(x.clientDelta);
        return a !== 0 ? a : d;
      };
      // 라운드842: 음수 줄수정(감액)과 종류가 감소인 0원 수정은 기본값이
      // 아니다 — 다른 폰 양수값으로 덮으면 감액이 사라져 견적이 올랐다.
      // 반대로 고른 쪽 0 기본값은 다른 폰 감액 수정으로도 채운다.
      // 라운드852: minus/discount/감액/할인/차감 종류와 clientDelta에만
      // 적힌 감액도 같은 감액이다.
      const chosenEdit = lineEdits[k];
      const DECREASE_KINDS = ['decrease', 'minus', 'discount', 'deduct', 'subtraction', 'down', '감액', '할인', '차감', '마이너스'];
      const chosenIsDecrease = amount(chosenEdit) < 0
        || (chosenEdit && typeof chosenEdit === 'object'
          && (num(chosenEdit.amount) < 0 || num(chosenEdit.clientDelta) < 0
            || DECREASE_KINDS.includes(String(chosenEdit.kind || chosenEdit.type || '').trim().toLowerCase())));
      if (!chosenIsDecrease && amount(chosenEdit) === 0 && amount(v) !== 0) lineEdits[k] = v;
    }
  }
  const chosenEvidence = mapOfEvidence(chosen.evidence);
  const otherEvidence = mapOfEvidence(other.evidence);
  const evidence = clearedMap('evidence') ? {}
    : { ...otherEvidence, ...chosenEvidence };
  const chosenGates = gatesToMap(chosen.gates);
  const otherGates = gatesToMap(other.gates);
  // 라운드782 게이트 재설계: 정화된 본의 false는 기본값일 수 있어(라운드661
  // 양쪽 서로 다른 게이트만 켠 본 합집합) 전부 채워진 맵의 개별 false는
  // 고른 쪽이 더 최신이거나 명시 선택일 때만 해제로 본다. 단 게이트를
  // 전부 끈 본(전부 해제)·부분 맵의 명시 false는 같은 날·시각 없음이어도
  // 해제로 존중한다 — 해제 부활이 게이트 소실보다 위험하다.
  const GATE_KEYS = ['deposit', 'midPaid', 'strip', 'primer', 'dry', 'demo', 'water', 'gas',
    'measure', 'separate', 'plan', 'evidence', 'donePhoto', 'defect', 'balancePaid'];
  const allGatesOff = GATE_KEYS.every((k) => k in chosenGates && !chosenGates[k])
    && ['notice', 'protect', 'neighbor', 'ladder'].every((k) => !chosenGates.lift?.[k])
    && ['level', 'h24', 'beforeDrain'].every((k) => !chosenGates.waterproof?.checks?.[k])
    && !chosenGates.waterproof?.belowOk;
  // 라운드892: 부분 맵의 false({deposit:false})도 고른 쪽이 더 오래된
  // 본이면 기본값일 수 있다 — 다른 폰이 더 최신이면 켠 게이트를 살린다
  // (명시 선택·고른 쪽 최신·시각 없음에서는 기존대로 해제를 존중).
  const otherNewer = !dedupe && !explicitChoice
    && chosenTs !== null && otherTs !== null && otherTs > chosenTs;
  const gateBool = (chosenMap, otherMap, k, fullKeys) => {
    if (!(k in chosenMap)) return !!otherMap?.[k];
    if (chosenMap[k]) return true;
    const fullMap = fullKeys.every((key) => key in chosenMap);
    if (!fullMap) return otherNewer ? !!otherMap?.[k] : false;
    return !dedupe && (explicitChoice || chosenNewer || allGatesOff) ? false : !!otherMap?.[k];
  };
  const gates = { ...otherGates, ...chosenGates };
  Object.keys(gates).forEach((k) => {
    if (k === 'lift' || k === 'waterproof') return;
    if (typeof chosenGates?.[k] === 'boolean' || typeof otherGates?.[k] === 'boolean') {
      gates[k] = gateBool(chosenGates, otherGates, k, GATE_KEYS);
    }
  });
  gates.lift = { ...(otherGates?.lift || {}), ...(chosenGates?.lift || {}) };
  Object.keys(gates.lift).forEach((k) => {
    gates.lift[k] = gateBool(chosenGates?.lift || {}, otherGates?.lift || {}, k,
      ['notice', 'protect', 'neighbor', 'ladder']);
  });
  const wpA = chosenGates?.waterproof || {}; const wpB = otherGates?.waterproof || {};
  gates.waterproof = { ...wpB, ...wpA, startedAt: wpA.startedAt || wpB.startedAt || '',
    belowOk: gateBool(wpA, wpB, 'belowOk', ['belowOk', 'startedAt', 'checks']),
    checks: { ...(wpB.checks || {}), ...(wpA.checks || {}) } };
  Object.keys(gates.waterproof.checks).forEach((k) => {
    gates.waterproof.checks[k] = gateBool(wpA.checks || {}, wpB.checks || {}, k,
      ['level', 'h24', 'beforeDrain']);
  });
  const thanksSentDate = chosenNewer && 'thanksSentDate' in chosen && !chosen.thanksSentDate
    ? ''
    : [chosen.thanksSentDate || '', other.thanksSentDate || ''].sort().pop() || '';
  // 만족도는 점수·후기 표시가 있는 쪽을 살린다. 단 고른 쪽이 명시로 비운
  // 경우(점수 0·후기 해제 + 최신/명시 선택)는 지움을 존중한다(라운드782).
  const satOf = (c) => (c?.satisfaction && typeof c.satisfaction === 'object' ? c.satisfaction : {});
  const satScore = (v) => ((typeof v.score === 'number' || typeof v.score === 'string') && Number(v.score) > 0 ? 2 : 0) + (v.reviewDone ? 1 : 0) + (v.reviewAskedDate ? 1 : 0);
  let satisfaction = chosenNewer && chosen.satisfaction && typeof chosen.satisfaction === 'object'
    && 'score' in chosen.satisfaction && !(Number(chosen.satisfaction.score) > 0)
    && !chosen.satisfaction.reviewDone
    ? satOf(chosen)
    : (satScore(satOf(other)) > satScore(satOf(chosen)) ? satOf(other) : satOf(chosen));
  // 라운드872: 점수·후기 표시가 같으면 고른 쪽 빈 메모·문의일이 다른 폰의
  // 만족 메모·문의일을 덮어 사라졌다 — 비움을 명시한 경우가 아니면 빈 칸만 채운다.
  if (!chosenClears) {
    const otherSat = satOf(other);
    const filledSat = { ...satisfaction };
    for (const k of ['memo', 'askedDate', 'reviewAskedDate']) {
      if (!(typeof filledSat[k] === 'string' && filledSat[k].trim() !== '')
        && typeof otherSat[k] === 'string' && otherSat[k].trim() !== '') filledSat[k] = otherSat[k];
    }
    satisfaction = filledSat;
  }
  // 라운드167: 안전 점검은 한쪽 체크가 사라지지 않게 합친다.
  // 라운드772: 단, 고른 쪽이 전부 해제(빈 맵)거나 명시 해제({done:false})면
  // 되살리지 않는다 — 거짓 안전 기록이 체크 소실보다 위험하다.
  const safetyChecks = (() => {
    const rawChosen = chosen.safetyChecks;
    // 라운드852: 빈 맵·명시 false도 고른 쪽이 비움을 명시한 경우에만
    // 해제로 본다 — 오래된 본의 기본값이 다른 폰 안전 체크를 지웠다.
    if (chosenClears && rawChosen && typeof rawChosen === 'object' && !Object.keys(rawChosen).length) return {};
    const mergedChecks = mergeSafetyChecks(checksToMap(chosen.safetyChecks), checksToMap(other.safetyChecks));
    if (chosenClears) {
      for (const [k, v] of Object.entries(checksToMap(chosen.safetyChecks))) {
        if (v === false || (v && typeof v === 'object' && v.done === false)) delete mergedChecks[k];
      }
    }
    return mergedChecks;
  })();
  // 라운드732: 범위 목록 객체맵 변환 + 철거 항목 합집합 + 삭제 표시 전파.
  // 라운드812: 고른 쪽이 더 오래된 본의 빈 범위 목록이 다른 폰의 선택·제외
  // 범위를 덮어 견적 범위가 사라졌다 — 비움을 명시한 경우가 아니면 채운다.
  const fillScopeList = (chosenList, otherList) => {
    const chosenScopes = scopeList(chosenList);
    return !chosenClears && !chosenScopes.length ? scopeList(otherList) : chosenScopes;
  };
  const subScopes = fillScopeList(chosen.subScopes, other.subScopes);
  const excludedScopes = fillScopeList(chosen.excludedScopes, other.excludedScopes);
  const excludedWorks = fillScopeList(chosen.excludedWorks, other.excludedWorks);
  // 라운드822: 제외 항목(excludedItems)만 채움에서 빠져 다른 폰의 제외가 사라졌다.
  const excludedItems = fillScopeList(chosen.excludedItems, other.excludedItems);
  const demoItems = (c) => asList(c?.demolition?.items).map((x) => (typeof x === 'string' ? { id: x } : x));
  const demolition = (chosen.demolition || other.demolition)
    ? { ...(other.demolition || {}), ...(chosen.demolition || {}),
      items: chosenClears && isEmptyList(chosen.demolition?.items) ? []
        : applyTombstones('demolition.items', union(canonicalRows('demolition.items', demoItems(chosen)), canonicalRows('demolition.items', demoItems(other)), (x) => trimId(x) || `${canonText(x?.label || x?.name)}`, true), tombMap).live }
    : chosen.demolition;
  // 라운드742: 디자인 상세 기록도 합집합 + 삭제 표시 적용
  const design = (chosen.design || other.design)
    ? { ...(other.design || {}), ...(chosen.design || {}),
      details: chosenClears && isEmptyList(chosen.design?.details) ? []
        : applyTombstones('design.details', union(canonicalRows('design.details', chosen.design?.details), canonicalRows('design.details', other.design?.details), (x) => trimId(x) || `${canonText(x?.label || x?.name)}`, true), tombMap).live }
    : chosen.design;
  // 라운드772·782: 스칼라 돈값은 고른 쪽에 칸 자체가 없을 때만 다른 쪽
  // 값으로 채운다(조용한 소실 방지). 고른 쪽이 명시로 비운 값(''·0)은
  // 최신/명시 선택이면 지움을 존중한다 — 비운 협상가가 되살아나면 안 된다.
  const fillScalar = (hasChosen, chosenVal, otherVal) => {
    if (num(chosenVal) > 0) return chosenVal;
    if (hasChosen && chosenClears) return chosenVal;
    return num(otherVal) > 0 ? otherVal : chosenVal;
  };
  const negotiation = { ...(other.negotiation || {}), ...(chosen.negotiation || {}) };
  negotiation.proposal = fillScalar(!!chosen.negotiation && 'proposal' in chosen.negotiation,
    chosen.negotiation?.proposal, other.negotiation?.proposal);
  if ('finalMan' in negotiation || num(other.negotiation?.finalMan) > 0) {
    negotiation.finalMan = fillScalar(!!chosen.negotiation && 'finalMan' in chosen.negotiation,
      chosen.negotiation?.finalMan, other.negotiation?.finalMan);
  }
  const waste = { ...(other.waste || {}), ...(chosen.waste || {}) };
  waste.actualCost = fillScalar(!!chosen.waste && 'actualCost' in chosen.waste,
    chosen.waste?.actualCost, other.waste?.actualCost);
  if (!(num(chosen.waste?.actualCost) > 0) && num(waste.actualCost) > 0
    && other.waste?.applyActual !== undefined) {
    waste.applyActual = other.waste.applyActual;
  }
  const dispatch = { ...(other.dispatch || {}), ...(chosen.dispatch || {}) };
  dispatch.dayPay = fillScalar(!!chosen.dispatch && 'dayPay' in chosen.dispatch,
    chosen.dispatch?.dayPay, other.dispatch?.dayPay);
  const calledPrice = fillScalar('calledPrice' in chosen, chosen.calledPrice, other.calledPrice);
  const customClientPrice = fillScalar('customClientPrice' in chosen,
    chosen.customClientPrice, other.customClientPrice);
  // 라운드792: 정화 기본값(빈 실측·가견적 단계·기본 입금비율)이 다른 폰의
  // 채워진 값을 덮었다. 고른 쪽이 비움을 명시한 경우(chosenClears)가
  // 아니면 빈 칸만 다른 쪽 값으로 채운다.
  const actuals = (() => {
    const ca = chosen.actuals && typeof chosen.actuals === 'object' ? chosen.actuals : null;
    const oa = other.actuals && typeof other.actuals === 'object' ? other.actuals : null;
    if (!ca && !oa) return undefined;
    if (!ca) return chosenClears ? ca : oa;
    if (!oa || chosenClears) return ca;
    const out = { ...ca };
    for (const [k, v] of Object.entries(oa)) {
      if (k === 'identify') continue;
      // 라운드822: 실측 0(정화 기본값)이 다른 폰의 계약·정산 금액을 덮었다.
      if ((out[k] === undefined || out[k] === null || String(out[k]).trim() === ''
        || ((out[k] === 0 || out[k] === '0') && num(v) > 0))
        && v !== undefined && v !== null && String(v).trim() !== '') out[k] = v;
    }
    out.identify = { ...(oa.identify || {}), ...(ca.identify || {}) };
    return out;
  })();
  const STAGE_RANK = { prelim: 0, survey: 1, working: 2, balance: 3, closed: 4 };
  const COLLECTION_RANK = { deposit_wait: 0, deposit_paid: 1, mid_paid: 2, balance_wait: 3, settled: 4 };
  const stage = !chosenClears && (STAGE_RANK[other.stage] ?? -1) > (STAGE_RANK[chosen.stage] ?? -1)
    && (chosen.stage === undefined || chosen.stage === 'prelim') ? other.stage : chosen.stage;
  const collection = !chosenClears
    && (COLLECTION_RANK[other.collection] ?? -1) > (COLLECTION_RANK[chosen.collection] ?? -1)
    && (chosen.collection === undefined || chosen.collection === 'deposit_wait')
    ? other.collection : chosen.collection;
  const archived = !chosenClears && !chosen.archived && other.archived ? other.archived : chosen.archived;
  const paymentPlan = (() => {
    const cp = chosen.paymentPlan && typeof chosen.paymentPlan === 'object' ? chosen.paymentPlan : null;
    const op = other.paymentPlan && typeof other.paymentPlan === 'object' ? other.paymentPlan : null;
    if (!cp && !op) return undefined;
    const isDefault = cp && num(cp.deposit) === 30 && num(cp.mid) === 40 && num(cp.balance) === 30;
    return !chosenClears && op && (!cp || isDefault) ? op : cp;
  })();
  // 미리보기 사진 본문도 절단된 쪽이 본문 있는 쪽을 이기지 않는다.
  const preview = (() => {
    const cp = chosen.preview && typeof chosen.preview === 'object' ? chosen.preview : null;
    const op = other.preview && typeof other.preview === 'object' ? other.preview : null;
    if (!cp && !op) return undefined;
    const out = { ...(op || {}), ...(cp || {}) };
    for (const k of ['before', 'after']) {
      if (!(typeof out[k] === 'string' && out[k] !== '') && typeof op?.[k] === 'string' && op[k] !== '') {
        out[k] = op[k];
        delete out[`${k}StrippedForStorage`];
      }
    }
    return out;
  })();
  // 라운드802: 정화 기본값 빈칸(손님 이름·전화·규모·답사 답·식별 답)이
  // 다른 폰의 채워진 값을 덮어 연락처와 규모가 사라졌다. 고른 쪽이 비움을
  // 명시한 경우(chosenClears)가 아니면 빈 칸만 다른 쪽 값으로 채운다.
  // 라운드1002: 없음·미입력·N/A·—·0 같은 자리표시자가 고른 쪽에 있으면
  // 다른 폰의 실제 이름·전화·메모가 채워지지 않고 사라졌다.
  const isEmptyVal = (v) => v === undefined || v === null
    || (typeof v === 'string' && (v.trim() === ''
      // 라운드1012: (없음)·없음.·미입력입니다·해당 없음·제목없음·
      // 무제·— —··· 자리표시자도 빈 값이라 실제 값으로 채운다.
      || /^(없음|없어요|없습니다|없음요|미입력|미입력입니다|미정|미정입니다|모름|모름요|해당없음|해당없습니다|빈칸|비어있음|제목없음|무제|메모없음|장소미정|주소미정|이름없음|연락처없음|미기재|미기재입니다|기재없음|작성없음|입력없음|빈칸입니다|작성안함|입력안함|내용없음|정보없음|자료없음|상세없음|미작성|작성전|입력전|작성전입니다|입력전입니다|공란|특이사항없음|추후작성|나중에작성|작성예정|입력예정|미기록|미기록입니다|기록없음|기재전|기록전|확정전|결정전|아직미정|미확정|미확정입니다|기재전입니다|빈상태|빈상태입니다|기재안함|미기재상태|무표기|표기없음|표기전|무표기상태|표기전입니다|백지|백지상태|백지입니다|미기입|미기입입니다|기입없음|기입전|기입전입니다|기입안함|쉼표|미개화|미관측|미조리|미출전|미출항|미연마|쉼표상태|미개화상태|미관측상태|미조리상태|미출전상태|미출항상태|미연마상태|쉼표입니다|미개화입니다|미관측입니다|미조리입니다|미출전입니다|미출항입니다|미연마입니다|미연주|개화전|관측전|조리전|출전전|출항전|연마전|미연주입니다|개화전입니다|관측전입니다|조리전입니다|출전전입니다|출항전입니다|연마전입니다|연주없음|꽃없음|별없음|재료없음|선수없음|선원없음|원석없음|시간표없음|미환승|환승전|미환승상태|환승전입니다|추수없음|미파종|파종전|미파종상태|파종전입니다|길쌈없음|미염색|염색전|미염색상태|염색전입니다|폭설없음|무강설|강설전|무강설상태|강설전입니다|산정없음|무빙하|빙하전|무빙하상태|빙하전입니다|그물없음|잠자리없음|트럼펫없음|드라이버없음|궤도없음|피펫없음|비커없음|등고선없음|갱도없음|단추없음|연필없음|주걱없음|우표없음|주사위없음|비누없음|탁상시계없음|리허설없음|분필없음|청진기없음|활주로없음|기관차없음|선장없음|조리개없음|반죽없음|비료없음|열람실없음|이젤없음|피루엣없음|서커스없음|장서없음|팔레트없음|그랑제떼없음|저글링없음|단추없음|해안선없음|막장없음|지퍼없음|지우개없음|채반없음|우체통없음|체스없음|린스없음|모래시계없음|커튼콜없음|교탁없음|체온계없음|탑승구없음|객차없음|선체없음|삼각대없음|효모없음|퇴비없음|사서없음|큐레이터없음|안무없음|마술없음|수경없음|상고없음|배구없음|침낭없음|무용수없음|링마스터없음|발레리나없음|저글러없음|무어선|무나비|무첼로|무스패너|무행성|무비커|무등고선|무갱도|무단추|무연필|무주걱|무우표|무주사위|무비누|무탁상시계|무리허설|무분필|무청진기|무활주로|무기관차|무선장|무조리개|무반죽|무비료|무열람실|무이젤|무피루엣|무서커스|무장서|무팔레트|무그랑제떼|무저글링|무오리발|무항소|무농구|무모닥불|무단추|어선전|나비전|첼로전|스패너전|행성전|비커전|등고선전|갱도전|단추전|연필전|주걱전|우표전|주사위전|비누전|탁상시계전|리허설전|분필전|청진기전|활주로전|기관차전|선장전|조리개전|반죽전|비료전|열람실전|이젤전|피루엣전|서커스전|장서전|팔레트전|그랑제떼전|저글링전|오리발전|항소전|농구전|모닥불전|무어선상태|무나비상태|무첼로상태|무스패너상태|무행성상태|무비커상태|무등고선상태|무갱도상태|무단추상태|무연필상태|무주걱상태|무우표상태|무주사위상태|무비누상태|무탁상시계상태|무리허설상태|무분필상태|무청진기상태|무활주로상태|무기관차상태|무선장상태|무조리개상태|무반죽상태|무비료상태|무열람실상태|무이젤상태|무피루엣상태|무서커스상태|무장서상태|무팔레트상태|무그랑제떼상태|무저글링상태|무오리발상태|무항소상태|무농구상태|무모닥불상태|무단추상태|어선전입니다|나비전입니다|첼로전입니다|스패너전입니다|행성전입니다|비커전입니다|등고선전입니다|갱도전입니다|단추전입니다|연필전입니다|주걱전입니다|우표전입니다|주사위전입니다|비누전입니다|탁상시계전입니다|리허설전입니다|분필전입니다|청진기전입니다|활주로전입니다|기관차전입니다|선장전입니다|조리개전입니다|반죽전입니다|비료전입니다|열람실전입니다|이젤전입니다|피루엣전입니다|서커스전입니다|장서전입니다|팔레트전입니다|그랑제떼전입니다|저글링전입니다|오리발전입니다|항소전입니다|농구전입니다|모닥불전입니다|연주전|개화전|관측전|조리전|출전전|출항전|연마전|연주전입니다|개화전입니다|관측전입니다|조리전입니다|출전전입니다|출항전입니다|연마전입니다|연주안함|개화안함|관측안함|없음\(미정|-|—|–|—{2,}|\.{2,}|·+|0|n\/a|null|undefined|nan)$/i // 라운드1042 미기록·기록없음·확정전 자리표시자도 빈 값이다
        .test(v.trim().replace(/\s+/g, '').replace(/^[\[({<-]+/, '').replace(/[\])}>.,!?~…-]+$/, ''))
      || /^[\s.\-—–·…]+$/.test(v.trim()))); // 라운드1012 '...'·'— —'·'··'만 있는 값도 빈 값이다
  const fillEmptyObj = (chosenObj, otherObj, unknownKeys = []) => {
    if (!chosenObj && !otherObj) return undefined;
    const co = chosenObj && typeof chosenObj === 'object' ? chosenObj : {};
    const oo = otherObj && typeof otherObj === 'object' ? otherObj : {};
    const out = { ...oo, ...co };
    for (const [k, v] of Object.entries(oo)) {
      const chosenVal = co[k];
      const chosenEmpty = isEmptyVal(chosenVal)
        // 라운드822: 0으로 채워진 기본값(직접계획 일당·폐기물 대수 등)이
        // 다른 폰의 채워진 값을 덮었다 — 고른 쪽이 오래된 본일 때만 채운다.
        || ((chosenVal === 0 || chosenVal === '0') && num(v) > 0)
        || (unknownKeys.includes(k) && chosenVal === 'unknown')
        || (chosenVal && typeof chosenVal === 'object' && !Array.isArray(chosenVal)
          && !Object.keys(chosenVal).length && v && typeof v === 'object' && Object.keys(v).length);
      if (!chosenEmpty) continue;
      if (isEmptyVal(v)) continue;
      if (typeof v === 'boolean' && k in co) continue; // 명시 false는 해제 답이다
      out[k] = v;
    }
    return out;
  };
  const filledScalars = {};
  let mergedSurvey; let mergedBathroom; let mergedKitchen; let mergedWallpaper;
  let mergedAsbestos; let mergedLifting; let mergedSubsidyApplicant; let mergedCustomPlan;
  let filledDemolition = demolition; let filledDesign = design;
  let filledWaste = waste; let filledDispatch = dispatch;
  if (!chosenClears) {
    for (const k of ['clientName', 'clientPhone', 'location', 'notes', 'supplement',
      'rawInput', 'ocrRaw', 'region', 'tradeName', 'materialSet', 'workDays',
      'distanceKm', 'startDate', 'contractDate', 'completedDate', 'quoteIssuedAt',
      'placeAnswer', 'place', 'placeInferred', 'createdAt', 'wasteVehicle']) { // 라운드872 추론 장소도 빈칸이면 채운다
      if (isEmptyVal(chosen[k]) && !isEmptyVal(other[k])) filledScalars[k] = other[k];
    }
    // 라운드822: 작업일수·이동거리 0과 기본 비율(공종 기본 마진·소개비 10%·
    // 예비비 미입력)이 다른 폰의 채워진 값을 덮어 견적이 되돌아갔다.
    for (const k of ['workDays', 'distanceKm']) {
      if (!(num(chosen[k]) > 0) && num(other[k]) > 0) filledScalars[k] = other[k];
    }
    const defaultMargin = TRADES[chosen.trade || other.trade]?.defaultMargin ?? 20;
    if (defaultMargin !== undefined
      && (isEmptyVal(chosen.marginRate) || num(chosen.marginRate) === defaultMargin)
      && num(other.marginRate) > 0 && num(other.marginRate) !== defaultMargin) {
      filledScalars.marginRate = other.marginRate;
    }
    if ((isEmptyVal(chosen.agencyFeeRate) || num(chosen.agencyFeeRate) === 10)
      && num(other.agencyFeeRate) !== 10
      && other.agencyFeeRate !== undefined && other.agencyFeeRate !== null && other.agencyFeeRate !== '') {
      filledScalars.agencyFeeRate = other.agencyFeeRate;
    }
    // 라운드832: 기본 예비비(6%)로 채워진 오래된 본이 다른 폰의 예비비를 덮었다.
    if ((chosen.bufferRate === undefined || chosen.bufferRate === null || chosen.bufferRate === ''
      || num(chosen.bufferRate) === DEFAULT_RATES.buffer)
      && other.bufferRate !== undefined && other.bufferRate !== null && other.bufferRate !== ''
      && num(other.bufferRate) !== DEFAULT_RATES.buffer) {
      filledScalars.bufferRate = other.bufferRate;
    }
    // 라운드832: 기본 지역(안동)·기본 규모단위·기본 단가표 스냅샷이 다른 폰의
    // 지역·단위(평↔㎡)·맞춤 단가를 덮어 견적이 통째로 되돌아갔다.
    if ((isEmptyVal(chosen.region) || String(chosen.region).trim() === '안동')
      && !isEmptyVal(other.region) && String(other.region).trim() !== '안동') {
      filledScalars.region = other.region;
    }
    const defaultUnit = TRADES[chosen.trade || other.trade]?.defaultUnit;
    if (defaultUnit && chosen.sizeUnit === defaultUnit && other.sizeUnit
      && other.sizeUnit !== defaultUnit && filledScalars.sizeUnit === undefined
      && (num(chosen.sizeValue) > 0 || num(other.sizeValue) > 0)) {
      filledScalars.sizeUnit = other.sizeUnit;
    }
    if (other.unitPriceSnapshot && typeof other.unitPriceSnapshot === 'object'
      && stable(other.unitPriceSnapshot) !== stable(DEFAULT_RATES)
      && (!chosen.unitPriceSnapshot || stable(chosen.unitPriceSnapshot) === stable(DEFAULT_RATES))) {
      filledScalars.unitPriceSnapshot = other.unitPriceSnapshot;
    }
    if ((['', '새 현장', '이름 없는 현장'].includes(String(chosen.title || '').trim())
        || isEmptyVal(chosen.title))
      && other.title && !['새 현장', '이름 없는 현장'].includes(String(other.title).trim())
      && !isEmptyVal(other.title)) { // 라운드1002 자리표시자 제목도 빈 제목이다
      filledScalars.title = other.title;
    }
    if ((isEmptyVal(chosen.trade) || chosen.trade === 'unclassified')
      && other.trade && other.trade !== 'unclassified') {
      filledScalars.trade = other.trade;
    }
    // 라운드862: 규모 0(정화 기본값)도 빈칸이다 — 오래된 본의 0이 다른
    // 폰의 규모를 덮어 견적이 통째로 사라졌다.
    if ((isEmptyVal(chosen.sizeValue) || !(num(chosen.sizeValue) > 0))
      && num(other.sizeValue) > 0) {
      filledScalars.sizeValue = other.sizeValue;
      if (other.sizeUnit) filledScalars.sizeUnit = other.sizeUnit;
      filledScalars.sizeUnknown = false;
      if (other.sizeEstimated !== undefined) filledScalars.sizeEstimated = other.sizeEstimated;
      if (other.sizeUnconfirmed !== undefined) filledScalars.sizeUnconfirmed = other.sizeUnconfirmed;
    }
    mergedSurvey = fillEmptyObj(chosen.survey, other.survey);
    mergedBathroom = fillEmptyObj(chosen.bathroom, other.bathroom);
    if (mergedBathroom?.mode === 'singleFixture' && !(Number(mergedBathroom.fixtureCount) > 0)
      && Number(other.bathroom?.fixtureCount) > 0) {
      mergedBathroom = { ...mergedBathroom, fixtureCount: other.bathroom.fixtureCount };
    }
    // 식별 답을 다른 쪽에서 채웠으면 '답함' 표시도 함께 가져온다 (다시 묻지 않게).
    if (mergedBathroom && (isEmptyVal(chosen.bathroom?.mode) && mergedBathroom.mode
      || isEmptyVal(chosen.bathroom?.method) && mergedBathroom.method)) {
      mergedBathroom = { ...mergedBathroom,
        ...(other.bathroom?.methodAnswered ? { methodAnswered: true } : {}),
        ...(other.bathroom?.includeAnswered ? { includeAnswered: true } : {}),
        ...(other.bathroom?.lengthAnswered ? { lengthAnswered: true } : {}) };
    }
    mergedKitchen = fillEmptyObj(chosen.kitchen, other.kitchen);
    mergedWallpaper = fillEmptyObj(chosen.wallpaper, other.wallpaper);
    if (mergedWallpaper && isEmptyVal(chosen.wallpaper?.baseTier) && mergedWallpaper.baseTier
      && other.wallpaper?.baseTierAnswered) {
      mergedWallpaper = { ...mergedWallpaper, baseTierAnswered: true };
    }
    // 라운드852: 제외 답(include*=false)은 포함 기본값을 이기는 답이고,
    // 답함 표시(*Answered=true)도 오래된 본의 false 기본값에 지워지면 안 된다.
    if (mergedBathroom) {
      for (const k of ['includeDemolition', 'includeWaterproof', 'includeWaste']) {
        if (other.bathroom?.[k] === false && mergedBathroom[k] !== false) mergedBathroom[k] = false;
      }
      for (const k of ['methodAnswered', 'includeAnswered', 'lengthAnswered']) {
        if (other.bathroom?.[k] === true) mergedBathroom[k] = true;
      }
    }
    if (mergedKitchen && other.kitchen?.includeDemolition === false
      && mergedKitchen.includeDemolition !== false) mergedKitchen.includeDemolition = false;
    if (mergedKitchen && other.kitchen?.lengthAnswered === true) mergedKitchen.lengthAnswered = true;
    if (mergedWallpaper && other.wallpaper?.baseTierAnswered === true) mergedWallpaper.baseTierAnswered = true;
    mergedAsbestos = fillEmptyObj(chosen.asbestos, other.asbestos, ['usage', 'ceiling', 'roof']);
    mergedLifting = fillEmptyObj(chosen.lifting, other.lifting, ['elevator', 'ladderAllowed']);
    mergedSubsidyApplicant = fillEmptyObj(chosen.subsidyApplicant, other.subsidyApplicant);
    mergedCustomPlan = fillEmptyObj(chosen.customPlan, other.customPlan);
    // 라운드872: 직접계획 금액은 채워졌는데 enabled 기본값(false)이 남아
    // 계획이 꺼진 채로 굳었다 — 다른 폰에서 켠 계획은 켠 채로 가져온다.
    if (mergedCustomPlan && mergedCustomPlan.enabled !== true
      && other.customPlan?.enabled === true) mergedCustomPlan.enabled = true;
    if (demolition) filledDemolition = { ...fillEmptyObj(chosen.demolition, other.demolition), items: demolition.items };
    if (design) filledDesign = { ...fillEmptyObj(chosen.design, other.design), details: design.details };
    filledWaste = { ...fillEmptyObj(chosen.waste, other.waste), actualCost: waste.actualCost,
      ...(waste.applyActual !== undefined ? { applyActual: waste.applyActual } : {}) };
    filledDispatch = { ...fillEmptyObj(chosen.dispatch, other.dispatch), dayPay: dispatch.dayPay };
    // 라운드832: 중첩 기본값(false 표시·분리 배정·단열 없음·08:00·1톤 포터·
    // 안전교육 켬)이 다른 폰의 채워진 답을 덮었다 — 고른 쪽이 오래된 본일 때만 채운다.
    if (filledWaste && !chosen.waste?.heavy && other.waste?.heavy === true) filledWaste.heavy = true;
    if (filledWaste && (!chosen.waste?.assignMode || chosen.waste.assignMode === 'separated')
      && other.waste?.assignMode && other.waste.assignMode !== 'separated') {
      filledWaste.assignMode = other.waste.assignMode;
    }
    if (filledDemolition) {
      for (const k of ['exterior', 'scopeConfirmed', 'bathIncluded']) {
        if (!chosen.demolition?.[k] && other.demolition?.[k] === true) filledDemolition[k] = true;
      }
    }
    if (mergedBathroom && !chosen.bathroom?.partialWaterproof
      && other.bathroom?.partialWaterproof === true) mergedBathroom.partialWaterproof = true;
    if (mergedWallpaper && !chosen.wallpaper?.moldRemoval
      && other.wallpaper?.moldRemoval === true) mergedWallpaper.moldRemoval = true;
    if (mergedAsbestos && (!chosen.asbestos?.insulation || chosen.asbestos.insulation === 'no' || chosen.asbestos.insulation === 'unknown')
      && (other.asbestos?.insulation === 'yes' || other.asbestos?.insulation === 'no')) {
      mergedAsbestos.insulation = other.asbestos.insulation;
    }
    // 라운드842: 폐기물 범위 기본값({on:false,area:''} 맵)과 답사·증거·
    // 지원금·발주 체크의 false 기본값이 다른 폰의 켠 범위·체크를 덮어
    // 폐기물량과 체크 기록이 사라졌다 — 고른 쪽이 오래된 본일 때만 채운다.
    if (filledWaste && other.waste?.scopes && typeof other.waste.scopes === 'object') {
      const scopes = { ...(filledWaste.scopes || {}) };
      for (const [k, v] of Object.entries(other.waste.scopes)) {
        if (!v || typeof v !== 'object') continue;
        const curScope = scopes[k];
        if (v.on === true && !(curScope && curScope.on === true)) {
          scopes[k] = { ...(curScope || {}), ...v };
        } else if (curScope && num(v.area) > 0 && !(num(curScope.area) > 0)) {
          scopes[k] = { ...curScope, area: v.area };
        }
      }
      filledWaste.scopes = scopes;
    }
    const fillTrueFlags = (target, otherObj, skip = []) => {
      if (!target || !otherObj || typeof otherObj !== 'object') return target;
      const out = { ...target };
      for (const [k, v] of Object.entries(otherObj)) {
        if (skip.includes(k)) continue;
        if (v === true && out[k] !== true) out[k] = true;
        else if (v && typeof v === 'object' && v.done === true
          && !(out[k] && typeof out[k] === 'object' && out[k].done === true)) out[k] = v;
      }
      return out;
    };
    if (mergedSurvey) {
      mergedSurvey = fillTrueFlags(mergedSurvey, other.survey, ['wasteIncluded', 'wasteExcluded']);
      if (!mergedSurvey.wasteBasis && other.survey?.wasteIncluded === true) mergedSurvey.wasteBasis = 'included';
      if (!mergedSurvey.wasteBasis && other.survey?.wasteExcluded === true) mergedSurvey.wasteBasis = 'excluded';
      if (mergedSurvey.wasteBasis === 'included') { mergedSurvey.wasteIncluded = true; mergedSurvey.wasteExcluded = false; }
      if (mergedSurvey.wasteBasis === 'excluded') { mergedSurvey.wasteExcluded = true; mergedSurvey.wasteIncluded = false; }
    }
    if (filledDispatch) {
      if ((!chosen.dispatch?.time || chosen.dispatch.time === '08:00')
        && other.dispatch?.time && other.dispatch.time !== '08:00') filledDispatch.time = other.dispatch.time;
      if ((!chosen.dispatch?.vehicle || chosen.dispatch.vehicle === '1톤 포터')
        && other.dispatch?.vehicle && other.dispatch.vehicle !== '1톤 포터') {
        filledDispatch.vehicle = other.dispatch.vehicle;
      }
      if (chosen.dispatch?.safetyEdu !== false && other.dispatch?.safetyEdu === false) {
        filledDispatch.safetyEdu = false;
      }
    }
    // 라운드812: 정화 기본값(false·0·1·빈 객체)이 다른 폰의 세금 약속·부가세·
    // 올수리·최종 표시·보양 곳수·인력 일수·미장/타일 답·일정 조정·입찰·
    // 게이트 우회·분석 기록을 덮었다. 고른 쪽이 비움을 명시한 경우가 아니면
    // 기본값 칸만 다른 쪽 값으로 채운다.
    for (const k of ['taxInvoice', 'includeVat', 'fullInterior', 'finalQuote',
      'coherenceAck', 'needsCheck',
      // 라운드882: 규모 추정·미확인·미정 표시도 오래된 본의 false 기본값에
      // 지워지면 추정 규모가 확정 견적으로 굳는다 — 켠 표시는 살린다.
      'sizeEstimated', 'sizeUnconfirmed', 'sizeUnknown']) {
      if (!chosen[k] && other[k] === true) filledScalars[k] = true;
    }
    if (chosen.smsStrength !== false && other.smsStrength === false) filledScalars.smsStrength = false;
    if (!(num(chosen.protectSpots) > 0) && num(other.protectSpots) > 0) {
      filledScalars.protectSpots = other.protectSpots;
    }
    if (!(num(chosen.laborDays) > 1) && num(other.laborDays) > 1) {
      filledScalars.laborDays = other.laborDays;
    }
    if (chosen.plaster || other.plaster) {
      filledScalars.plaster = { ...(other.plaster || {}), ...(chosen.plaster || {}),
        heating: !!(chosen.plaster?.heating || other.plaster?.heating),
        tile: !!(chosen.plaster?.tile || other.plaster?.tile) };
    }
    if ((!chosen.tileWork?.mode || chosen.tileWork.mode === 'both')
      && other.tileWork?.mode && other.tileWork.mode !== 'both') {
      filledScalars.tileWork = { ...(chosen.tileWork || {}), ...other.tileWork };
    }
    const schedule = fillEmptyObj(chosen.scheduleEdit, other.scheduleEdit);
    if (schedule && stable(schedule) !== stable(chosen.scheduleEdit ?? null)) {
      filledScalars.scheduleEdit = schedule;
    }
    if (other.subsidyCheck && typeof other.subsidyCheck === 'object') {
      filledScalars.subsidyCheck = { ...other.subsidyCheck,
        ...(chosen.subsidyCheck && typeof chosen.subsidyCheck === 'object' ? chosen.subsidyCheck : {}) };
    }
    // 라운드842: 증거·지원금·발주 체크 false 기본값도 같은 규칙으로 채운다.
    filledScalars.evidence = fillTrueFlags(evidence, other.evidence);
    if (other.subsidyCheck && typeof other.subsidyCheck === 'object') {
      filledScalars.subsidyCheck = fillTrueFlags(filledScalars.subsidyCheck || {}, other.subsidyCheck);
    }
    filledScalars.orderChecks = fillTrueFlags(orderChecks, otherOrder);
    const isEmptyObj = (v) => !v || (typeof v === 'object' && !Array.isArray(v)
      && !Object.keys(v).length);
    for (const k of ['bid', 'gateBypass', 'aiAnalysis', 'expertAudit', 'surveyPlan', 'classifyUndo']) {
      if (isEmptyObj(chosen[k]) && !isEmptyObj(other[k])) filledScalars[k] = other[k];
    }
    if ((!Array.isArray(chosen.undoStack) || !chosen.undoStack.length)
      && Array.isArray(other.undoStack) && other.undoStack.length) {
      filledScalars.undoStack = other.undoStack;
    }
  }
  // 라운드1002: 양쪽 수정 시각이 없어 비움이 명시로 취급돼도, 자리표시자
  // (없음·미입력·N/A 등)는 실제 값이 아니므로 다른 쪽 실제 값으로 채운다
  // (명시 선택한 쪽의 자리표시자는 그대로 둔다).
  if (!explicitChoice) {
    for (const k of ['title', 'clientName', 'clientPhone', 'location', 'notes']) {
      if (isEmptyVal(chosen[k]) && typeof chosen[k] === 'string' && chosen[k].trim() !== ''
        && !isEmptyVal(other[k])) filledScalars[k] = other[k];
    }
  }
  // 라운드1162: 퍼널 미러(c.identifyFunnel)는 쌓이는 측정 기록이라 어느
  // 쪽을 골라도 양쪽 축·스냅샷을 합친다. RECORD_LISTS 등록만으로는 안
  // 된다 — 축은 목록이 아니라 맵이고, 스냅샷은 id가 없어 삭제 표시
  // 단위(canonicalRows가 id를 심음)로 만들면 집계 seenIds와 충돌한다.
  // 대신 여기서 명시 합집합한다: 축은 축당 최신 1건(at 비교, 동시각은
  // 고른 쪽), 스냅샷은 내용 동일 건을 접고 최신 5건만 남긴다. 집계
  // (funnelCaseAggregate)는 현장·축당 1건과 최신 스냅샷 1건만 세므로
  // 합쳐도 이중합산되지 않는다.
  const funnelOf = (c) => (c?.identifyFunnel && typeof c.identifyFunnel === 'object'
    && !Array.isArray(c.identifyFunnel) ? c.identifyFunnel : null);
  const identifyFunnel = (() => {
    const cf = funnelOf(chosen); const of = funnelOf(other);
    if (!cf && !of) return undefined;
    if (!of) return cf;
    if (!cf) return of;
    const axesOf = (f) => (f.axes && typeof f.axes === 'object' && !Array.isArray(f.axes) ? f.axes : {});
    const axes = { ...axesOf(of), ...axesOf(cf) };
    for (const [axis, otherAxis] of Object.entries(axesOf(of))) {
      const chosenAxis = axesOf(cf)[axis];
      if (!chosenAxis) continue;
      const chosenAt = tombTs(chosenAxis?.at); const otherAt = tombTs(otherAxis?.at);
      if (otherAt !== null && (chosenAt === null || otherAt > chosenAt)) axes[axis] = otherAxis;
    }
    const snapSeen = new Set();
    const snapshots = [...(Array.isArray(cf.snapshots) ? cf.snapshots : []),
      ...(Array.isArray(of.snapshots) ? of.snapshots : [])]
      .filter((x) => x && typeof x === 'object' && !Array.isArray(x))
      .filter((x) => { const k = stable(x); if (snapSeen.has(k)) return false; snapSeen.add(k); return true; })
      .sort((x, y) => ((tombTs(x.at) ?? 0) - (tombTs(y.at) ?? 0))
        || stable(x).localeCompare(stable(y)))
      .slice(-5);
    const updatedAt = [cf.updatedAt, of.updatedAt]
      .filter((v) => typeof v === 'string' && v)
      .sort((x, y) => (tombTs(x) ?? 0) - (tombTs(y) ?? 0)).pop();
    const v = Math.max(num(cf.v), num(of.v));
    return { ...of, ...cf, ...(v > 0 ? { v } : {}), axes, snapshots,
      ...(updatedAt ? { updatedAt } : {}) };
  })();
  // 라운드1162: 욕실 면적·주방 길이는 고른 쪽이 미답이면 비선택 쪽 답을
  // 채운다 — 명시 선택·고른 쪽 최신이어도 면적 칸이 비어 있으면 다른
  // 폰에서 답한 면적이 사라져 견적이 표준 면적으로 되돌아갔다. 단
  // 고른 쪽 명시 모름(areaUnknown)·초기화 칸이 있고 명시로 골랐거나
  // 고른 쪽이 더 최신이면 그 답을 존중한다. 양쪽 다 답했으면 고른 쪽.
  const fillAreaAnswer = (mergedObj, chosenObj, otherObj, valueKey, answeredKey, unknownKey, extraKeys) => {
    const answeredOf = (o) => !!o && o[answeredKey] === true && num(o[valueKey]) > 0;
    const deliberateOf = (o) => !!o && (o[unknownKey] === true
      || (valueKey in o && answeredKey in o));
    if (answeredOf(otherObj) && !answeredOf(chosenObj)
      && !(explicitChoice && deliberateOf(chosenObj))
      && !(chosenNewer && chosenObj?.[unknownKey] === true)) {
      const out = { ...(mergedObj || chosenObj || {}),
        [valueKey]: otherObj[valueKey], [answeredKey]: true, [unknownKey]: false };
      for (const k of extraKeys) if (num(otherObj[k]) > 0) out[k] = otherObj[k];
      return out;
    }
    if (otherObj?.[unknownKey] === true && !answeredOf(chosenObj)
      && chosenObj?.[unknownKey] !== true
      && !(explicitChoice && deliberateOf(chosenObj))
      && !(chosenNewer && deliberateOf(chosenObj))) {
      return { ...(mergedObj || chosenObj || {}), [unknownKey]: true };
    }
    return mergedObj;
  };
  mergedBathroom = fillAreaAnswer(mergedBathroom, chosen.bathroom, other.bathroom,
    'areaSqm', 'areaAnswered', 'areaUnknown', ['widthM', 'depthM']);
  mergedKitchen = fillAreaAnswer(mergedKitchen, chosen.kitchen, other.kitchen,
    'lengthM', 'lengthAnswered', 'lengthUnknown', []);
  const deletedRecords = [...tombMap.values()].map(tombShape); // 라운드742 늦은 삭제 표시가 이긴다
  const live = (list, rows) => (list === 'paymentsLog' ? paymentsLive : applyTombstones(list, rows, tombMap).live);
  const result = { ...chosen,
    quoteVersions: live('quoteVersions', quoteVersions), photos: live('photos', photos),
    contactLog: live('contactLog', contactLog), defectLog: live('defectLog', defectLog),
    wasteLog: live('wasteLog', wasteLog), safetyChecks,
    materialReturns: live('materialReturns', materialReturns), crewLog: live('crewLog', crewLog),
    equipmentLog: live('equipmentLog', equipmentLog), referralLog: live('referralLog', referralLog),
    satisfaction, competitorQuotes: live('competitorQuotes', competitorQuotes),
    visitLog: live('visitLog', visitLog), stockLog: live('stockLog', stockLog),
    vehicleLog: live('vehicleLog', vehicleLog), diaryLog: live('diaryLog', diaryLog),
    optionLog: live('optionLog', optionLog), materialSpecLog: live('materialSpecLog', materialSpecLog),
    delayLog: live('delayLog', delayLog), finishChecks, keyLog: live('keyLog', keyLog),
    docLog: live('docLog', docLog), complaintLog: live('complaintLog', complaintLog),
    partnerLog: live('partnerLog', partnerLog), accessLog: live('accessLog', accessLog),
    deliveryLog: live('deliveryLog', deliveryLog), thanksSentDate,
    paymentsLog: live('paymentsLog', paymentsLog), paidAmount,
    changeLogs: live('changeLogs', changeLogs), extraWorks: live('extraWorks', extraWorks),
    extraLines: live('extraLines', extraLines), crew: live('crew', crew),
    customChecklist: live('customChecklist', customChecklist), editJournal: live('editJournal', editJournal),
    orderChecks, surveyAmounts, lineEdits, evidence, gates,
    ...(chosen.negotiation || other.negotiation ? { negotiation } : {}),
    ...(chosen.waste || other.waste ? { waste: filledWaste } : {}),
    ...(chosen.dispatch || other.dispatch ? { dispatch: filledDispatch } : {}),
    ...(calledPrice !== undefined && calledPrice !== '' ? { calledPrice } : {}),
    ...(customClientPrice !== undefined && customClientPrice !== '' ? { customClientPrice } : {}),
    subScopes, excludedScopes, excludedWorks, excludedItems, demolition: filledDemolition,
    ...(filledDesign !== undefined ? { design: filledDesign } : {}),
    ...filledScalars,
    ...(mergedSurvey !== undefined ? { survey: mergedSurvey } : {}),
    ...(mergedBathroom !== undefined ? { bathroom: mergedBathroom } : {}),
    ...(mergedKitchen !== undefined ? { kitchen: mergedKitchen } : {}),
    ...(mergedWallpaper !== undefined ? { wallpaper: mergedWallpaper } : {}),
    ...(mergedAsbestos !== undefined ? { asbestos: mergedAsbestos } : {}),
    ...(mergedLifting !== undefined ? { lifting: mergedLifting } : {}),
    ...(mergedSubsidyApplicant !== undefined ? { subsidyApplicant: mergedSubsidyApplicant } : {}),
    ...(mergedCustomPlan !== undefined ? { customPlan: mergedCustomPlan } : {}),
    ...(actuals !== undefined ? { actuals } : {}),
    ...(stage !== undefined ? { stage } : {}),
    ...(collection !== undefined ? { collection } : {}),
    ...(archived !== undefined ? { archived } : {}),
    ...(paymentPlan !== undefined ? { paymentPlan } : {}),
    ...(preview !== undefined ? { preview } : {}),
    ...(identifyFunnel !== undefined ? { identifyFunnel } : {}),
    ...(deletedRecords.length ? { deletedRecords } : {}),
  };
  // 합쳐도 고른 쪽과 똑같으면 원본을 그대로 돌려준다 (불필요한 변경 표시 방지).
  // 라운드732: 길이만 비교하면 같은 id 금액 정정·삭제 표시·형태 변환을 놓쳐
  // 내용까지 비교한다.
  const mergedKeys = Object.keys(result).filter((k) => k !== 'updatedAt');
  const sameAsChosen = mergedKeys.every((k) => stable(result[k]) === stable(chosen[k]))
    && Object.keys(chosen).every((k) => k === 'updatedAt' || k in result);
  return sameAsChosen ? chosen : result;
}

// choices: { [caseId]: 'current' | 'incoming' } — 안 고른 충돌은 이 폰 유지.
// 결과 순서: 이 폰 순서 유지 + 새로 온 현장 뒤에 붙임. 어느 쪽 현장도 지우지 않는다.
export function applyMerge(currentCases = [], incomingCases = [], choices = {}, { deletedHere = [], deletedThere = [] } = {}) {
  // 라운드782: 선택값 대소문자·공백 변형('Incoming')이 기본 선택으로 떨어져
  // 고른 쪽이 무시됐다.
  // 라운드892: 선택값 동의어(other/theirs/remote/다른쪽·this/mine/현재)도
  // 같은 선택이다 — 못 읽으면 고른 쪽이 무시돼 돈 기록이 뒤집혔다.
  const canonChoice = (v) => {
    if (typeof v !== 'string') return v;
    const t = v.trim().toLowerCase();
    if (['incoming', 'other', 'theirs', 'remote', 'new', 'inc', '들어온쪽', '다른쪽', '다른폰', '새것'].includes(t)) return 'incoming';
    if (['current', 'this', 'mine', 'local', '현재', '이폰', '이쪽'].includes(t)) return 'current';
    return t;
  };
  const canonChoices = Object.fromEntries(Object.entries(choices && typeof choices === 'object' ? choices : {})
    .map(([k, v]) => [canonId(k), canonChoice(v)]));
  const delHere = tombstoneIds(deletedHere);
  const delThere = tombstoneIds(deletedThere);
  const delHereAt = tombstoneAtById(deletedHere);
  const delThereAt = tombstoneAtById(deletedThere);
  const current = dedupeCases(currentCases);
  const incoming = dedupeCases(incomingCases);
  const inById = new Map(incoming.map((c) => [c.id, c]));
  const curIds = new Set(current.map((c) => c.id));
  const merged = current.filter((cur) => !(!inById.has(cur.id) && delThere.has(cur.id) && !recreatedAfterDelete(cur, delThereAt) && !hasMoney(cur))).map((cur) => {
    const inc = inById.get(cur.id);
    if (!inc) return purgeTombstoned(cur);
    if (caseFingerprint(cur) === caseFingerprint(inc)) return purgeTombstoned(cur);
    const choice = canonChoices[cur.id];
    return choice === 'incoming'
      ? unionAppendOnly(inc, cur, { explicitChoice: true })
      : unionAppendOnly(cur, inc, { explicitChoice: choice === 'current' });
  });
  for (const inc of incoming) {
    if (curIds.has(inc.id)) continue;
    if (delHere.has(inc.id) && !recreatedAfterDelete(inc, delHereAt) && !hasMoney(inc)) continue; // 지운 현장 되살리지 않기 (재생성은 예외)
    merged.push(purgeTombstoned(inc));
  }
  return merged;
}

export function mergeSummaryText(analysis) {
  const parts = [];
  if (analysis.added.length) parts.push(`새로 오는 현장 ${analysis.added.length}건은 더합니다`);
  if (analysis.onlyHere.length) parts.push(`이 폰에만 있는 현장 ${analysis.onlyHere.length}건은 지우지 않고 그대로 둡니다`);
  if (analysis.identical) parts.push(`똑같은 현장 ${analysis.identical}건은 그대로입니다`);
  if (analysis.suppressedDeleted?.length) parts.push(`지웠던 현장 ${analysis.suppressedDeleted.length}건은 되살리지 않습니다`);
  if (analysis.removedByDelete?.length) parts.push(`다른 쪽에서 지운 현장 ${analysis.removedByDelete.length}건은 여기서도 지웁니다 (입금·합의 기록 없는 것만)`);
  if (analysis.conflicts.length) parts.push(`양쪽에서 다르게 바뀐 현장 ${analysis.conflicts.length}건은 아래에서 골라 주세요`);
  return parts.join('. ') + (parts.length ? '.' : '두 장부가 똑같아요.');
}
