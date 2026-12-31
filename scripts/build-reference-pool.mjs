// 유사사례 풀 생성 (라운드32) — 수집 케이스 509건에서 앱에 임베딩할 실사례만 정제한다.
//
// 입력: ~/workspace/ai-site-manager/{interior-quote-db-2026,quote-cases-extra,
//        quote-cases-r14,quote-cases-extra2,quote-cases-r18,quote-cases-r19,
//        quote-cases-r20,quote-cases-r21,quote-cases-r22,quote-cases-r23,quote-cases-r24,
//        quote-cases-r25,quote-cases-r26,quote-cases-r27,quote-cases-r28,quote-cases-r29,quote-cases-r30,
//        quote-cases-r31,quote-cases-r32,quote-cases-extra3,quote-cases-extra4,quote-cases-extra5,quote-cases-extra6a/b/c}.json
// 출력: src/lib/referencePool.js (튜플 배열 — 번들 크기를 위해 필요 필드만)
//
// 정제 기준:
//  - A/B 등급 + 총액(amount_unit=total, 범위 총액 포함) + 평수 + scope 있는 케이스만
//    "범위확인" 실사례로 넣는다. C/D(가격표·시세 추정)는 넣지 않는다 — 기존
//    REFERENCE_CASES의 시세 참고로 분리 표시한다.
//  - interior-quote-db case_index 265건(moco100 시공사례)은 등급·scope 상세가 없어
//    B등급·"범위미기록"으로 분리해 넣는다. 유형(전체/부분/원복)과 제목 품목만으로
//    매칭하고 후순위로 밀며, 화면에 미기록이라고 표시한다.
//  - 폐기물처리 유형은 톤수가 없어 평수 매칭이 성립하지 않으므로 제외한다.
//  - 개인정보·URL·업체명은 넣지 않는다. 지역은 시·군·구까지만, 금액은 지원금
//    차감 전 총액(만원) 기준, 폐기물/지원금 포함 여부는 1/0/-1(미기록)로 남긴다.
//  - 재라벨 반영 (2026-12-16, relabel-102-r29): interior 전체철거 102건은 제목 근거로
//    범위(원복/마감/뜯기만)를 다시 매기고, 저가 산술 식별 15건(평당 6만 미만·20평+·
//    2일 이하)은 폐기물/지원금 -2(별도·차감 추정, 미확인)로 인코딩한다. 추정 라벨을
//    확정 사실처럼 쓰지 않으며, 매칭에서는 포함 현장과 섞이지 않게 후순위로 민다.
//  - 부가세 포함으로 기록된 금액은 공급가(÷1.1)로 환산해 같은 기준으로 맞춘다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const poolDir = process.argv[2] || join(here, '..', '..', 'ai-site-manager');
const read = (name) => JSON.parse(readFileSync(join(poolDir, name), 'utf8'));

const TYPE_MAP = {
  전체철거: ['demolition', 'full'],
  부분철거: ['demolition', 'partial'],
  원상복구: ['demolition', 'restore'],
  도배: ['wallpaper', 'finish'],
  욕실: ['bathroom', 'remodel'],
  주방: ['kitchen', 'remodel'],
  '타일·방수': ['tilewaterproof', ''],
  목공: ['carpentry', ''],
  전기: ['electric', ''],
  설비: ['plumbing', ''],
  필름: ['film', ''],
  창호: ['window', ''],
  '마루·바닥': ['wallpaper', 'finish'], // extra4 — 도배 trade의 장판만(floorOnly)으로 매칭
};
const TAG_WORDS = [
  ['lighting', /등기구|조명|전등/], ['sink', /싱크대|씽크대/], ['bathtub', /욕조/],
  ['showerbooth', /샤워\s*부스/], ['bathroom', /욕실|화장실/], ['tile', /타일/],
  ['floor', /장판|마루|바닥재|데코타일/], ['wallpaper', /벽지|도배/],
  ['ceiling', /천장|텍스/], ['partition', /가벽|칸막이/], ['sign', /간판/],
  ['builtin', /붙박이/], ['window', /샷시|샤시|창호|창문/],
  ['door', /문짝|문틀|현관문|중문/], ['molding', /몰딩|걸레받이/],
  ['shoecabinet', /신발장/], ['shelf', /선반/], ['aircon', /에어컨|실외기/],
  ['furniture', /가구|집기/], ['masonry', /조적/], ['deck', /데크|창고/],
];
const tagsOf = (text) => TAG_WORDS.filter(([, re]) => re.test(text || '')).map(([id]) => id).join(',');
const placeOf = (text) => (/상가|매장|카페|식당|음식점|사무실|학원|병원|공장|점포|네일샵|미용실|편의점|마트|판매점|세탁소|의류매장|키즈카페|빵집|이자카야|학원|의원|약국|창고/.test(text || '')
  ? 'c'
  : /아파트|빌라|주택|오피스텔|원룸|주공|단독주택/.test(text || '') ? 'r' : '');
// 지역은 시·군·구까지만 (단지명·동·상세 주소 제외)
function regionOf(region, province) {
  const raw = String(region || '').trim();
  // 여러 지역을 한 행에 적은 수집값(인천/부산/대전/대구)은 지역 라벨로 읽히지 않는다
  if (raw.includes('/')) return '여러 지역';
  if (raw && !/단지|아파트|빌라|오피스텔/.test(raw)) {
    const toks = raw.split(/\s+/).filter((t) => !/(동|읍|면|리)$/.test(t) || /(시|군|구)$/.test(t));
    if (toks.length) return toks.slice(0, 2).join(' ');
  }
  const prov = String(province || '').replace(/특별시|광역시|특별자치도|특별자치시/g, '').trim();
  if (prov.includes('/')) return '여러 지역';
  return prov || '';
}
const cleanNote = (text, max = 64) => String(text || '')
  .replace(/https?:\/\/\S+/g, '')
  .replace(/01[016789][-\s]?\d{3,4}[-\s]?\d{4}/g, '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);
const man = (won) => Math.round((Number(won) / 10000) * 10) / 10;
const tri = (v) => (v === true ? 1 : v === false ? 0 : -1);

const rows = [];
const excluded = {};
const drop = (reason) => { excluded[reason] = (excluded[reason] || 0) + 1; };
let collected = 0;

// ── 범위확인 실사례 (extra·r14·extra2·r18·r19·r20·r21) ──
for (const file of ['quote-cases-extra.json', 'quote-cases-r14.json', 'quote-cases-extra2.json', 'quote-cases-r18.json', 'quote-cases-r19.json', 'quote-cases-r20.json', 'quote-cases-r21.json', 'quote-cases-r22.json', 'quote-cases-r23.json', 'quote-cases-r24.json', 'quote-cases-r25.json', 'quote-cases-r26.json', 'quote-cases-r27.json', 'quote-cases-r28.json', 'quote-cases-r29.json', 'quote-cases-r30.json', 'quote-cases-r31.json', 'quote-cases-r32.json', 'quote-cases-extra3.json', 'quote-cases-extra4.json', 'quote-cases-extra5.json', 'quote-cases-extra6a.json', 'quote-cases-extra6b.json', 'quote-cases-extra6c.json', 'quote-cases-extra7.json', 'quote-cases-extra8.json', 'quote-cases-extra9.json', 'quote-cases-extra10.json', 'quote-cases-extra11.json']) {
  for (const c of read(file).cases) {
    collected += 1;
    if (!['A', 'B'].includes(c.grade)) { drop('C/D등급'); continue; }
    if (c.type === '폐기물처리') { drop('폐기물 톤수 없음'); continue; }
    if (c.amount_unit !== 'total') { drop('총액 아님(단가)'); continue; }
    const low = c.amount || c.amount_low;
    const high = c.amount || c.amount_high;
    if (!low || !high) { drop('금액 없음'); continue; }
    // extra4 평수 미표기 부분철거 3건(X4-034/037/038)은 범위·폐기물이 확인돼
    // 규모 0으로 임베딩한다 — 품목 태그 매칭 전용이고 평수 거리 매칭에서는
    // reference.js가 걸러낸다 (라운드34). 다른 파일의 평수 없음은 기존대로 제외.
    const sizeZero = !c.pyeong && file === 'quote-cases-extra4.json' && c.type === '부분철거';
    if (!c.pyeong && !sizeZero) { drop('평수 없음'); continue; }
    if (!c.scope) { drop('scope 없음'); continue; }
    const [trade, rawScope] = TYPE_MAP[c.type] || [];
    if (!trade) { drop('공종 매핑 없음'); continue; }
    // 전체철거 오라벨 재분류 (라운드20) — 비고 스스로 부분범위라고 말하면 부분철거다
    const scope = rawScope === 'full' && /실제 범위는[^.]*만|실제 부분범위|부분범위에|벽·바닥 철거 없음|바닥 보양 후 존치/.test(c.scope || '')
      ? 'partial' : rawScope;
    const typeLabel = scope !== rawScope ? '부분철거' : c.type;
    const region = regionOf(c.region, c.province);
    // 부가세 포함 금액은 공급가로 환산 (재라벨 축: 부가세) — 안 맞추면 +10% 부풀어 비교된다
    const vatDiv = c.vat === '포함' ? 1.1 : 1;
    // 집지니 A등급은 마진0 구조의 공종 소계(코디비 제외) — 턴키 총액과 섞어 읽지
    // 않게 표시를 남긴다 (extra3 수집 보고 주의사항, 라운드33).
    const marginZero = /집지니/.test(c.source || '');
    // extra3처럼 subsidy_applied 필드 없이 scope에만 지원금 적용이 적힌 케이스:
    // amount는 지원금 차감 전 총공사비이므로 지원금 적용(1)으로만 인코딩한다.
    const subsidyTri = c.subsidy_applied !== undefined && c.subsidy_applied !== null
      ? tri(c.subsidy_applied)
      : /폐업지원금\s*적용|폐업지원금\s*\d|지원금\s*적용/.test(c.scope || '') ? 1 : -1;
    // 클러스터 (라운드34) — 집지니 A등급은 한 현장 견적서가 공종별로 쪼개진
    // 행이라 같은 지역·같은 달 행은 같은 현장으로 묶는다. 안양 동안 X-025
    // (33평 전체철거, 2026-09)와 X4-007~011(31평 5공종, 2026-09-30)은 평수
    // 정정본 가능성이 있어 같은 클러스터로 묶되, 공종이 겹치지 않아(철거는
    // X-025만) 금액 이중 계상은 아니므로 둘 다 유지한다. 매칭에서는 같은
    // 클러스터가 상위 카드를 독점하지 않게 페널티를 준다(reference.js).
    // X2-L18(ruon 34평 철거줄)은 extra213 주방·바닥 분리행과 같은 현장이라
    // 같은 클러스터로 묶는다 (extra212·213 임베딩, 아래 EMBED_212_213 참조).
    // X2-F01·X2-F16(미아동33 도배·주방)은 extra204·217·219 행과 같은
    // 견적서라 기존 클러스터에 합류시킨다 (extra218·219 임베딩).
    const cluster = c.id === 'X2-L18' ? 'oh:지역미표기:2023-34py'
      : (c.id === 'X2-F01' || c.id === 'X2-F16') ? 'pc:서울 강북구:33py'
      : marginZero ? `jj:${region}:${String(c.date || '').slice(0, 7)}` : /디자인무디/.test(c.source || '') ? `dm:${region}:${String(c.date || '').slice(0, 7)}` : '';
    rows.push([
      c.id, trade, scope, sizeZero ? 0 : Math.round(c.pyeong * 10) / 10, man(low / vatDiv), man(high / vatDiv), c.grade,
      region, placeOf(`${c.scope} ${c.title || ''}`), tri(c.waste_included), subsidyTri,
      1, tagsOf(c.scope), sizeZero ? `${region ? `${region} ` : ''}${typeLabel} (평수 미기록)` : `${region ? `${region} ` : ''}${c.pyeong}평 ${typeLabel}`,
      cleanNote(c.scope) + (vatDiv > 1 ? ' · 부가세 포함 금액을 공급가로 환산' : '')
        + (marginZero ? ' · 공종 소계(마진0, 턴키 총액 아님)' : ''),
      cluster,
    ]);
  }
}

// ── 범위미기록 시공사례 (interior case_index, moco100) ──
const interior = read('interior-quote-db-2026.json');
for (const [i, c] of (interior.case_index || []).entries()) {
  collected += 1;
  if (c.type === '폐기물처리') { drop('폐기물 톤수 없음'); continue; }
  if (!c.amount) { drop('금액 없음'); continue; }
  if (!c.pyeong) { drop('평수 없음'); continue; }
  const [trade, rawScope] = TYPE_MAP[c.type] || [];
  if (!trade) { drop('공종 매핑 없음'); continue; }
  const sourceRegion = String(c.source || '').replace(/^moco100\s*/, '').trim();
  const region = regionOf(c.region, c.province) || (sourceRegion.includes('/') ? '여러 지역' : sourceRegion);
  // 재라벨 (라운드29, 2026-12-16 반영) — 전체철거 제목 근거 범위 재분류.
  // 원복/마감 제목을 전체철거로 붙이면 다른 일의 금액이 비교 카드가 된다.
  // 전체/올철거 명시는 뜯기만(strip, 복구 여부 미기록), 주택·아파트는 장소만 주거로.
  const title = String(c.title || '');
  let scope = rawScope;
  let place = placeOf(title);
  if (c.type === '전체철거') {
    if (/원상복구|원복/.test(title)) scope = 'restore';
    else if (/인테리어\s*철거/.test(title)) scope = 'finish';
    else if (/전원주택|주택\s*철거|단독주택/.test(title)) place = 'r';
    else if (/전체|올\s*철거|전부/.test(title)) { scope = 'strip'; if (/아파트/.test(title)) place = 'r'; }
    else if (/아파트/.test(title)) place = 'r';
  }
  // 저가 산술 식별 — 평당 6만 미만·20평+·2일 이하는 폐기물 포함 전체범위 원가로
  // 산술이 안 맞아 폐기물 별도/지원금 차감 추정(-2, 미확인)으로 인코딩한다.
  const lowPrice = c.type === '전체철거' && c.amount / 10000 / c.pyeong < 6 && c.pyeong >= 20 && (c.days || 99) <= 2;
  const typeLabel = scope === 'restore' ? '원상복구' : scope === 'finish' ? '마감 철거' : scope === 'strip' ? '뜯기만 철거' : c.type;
  // 제목에서 지역·평수·기간·금액·지원금 꼬리를 걷어낸 품목 요약만 남긴다
  const note = cleanNote(title
    .replace(/\s*[가-힣]+시\s*·.*$/, '')
    .replace(/지원금.*$/, ''), 48)
    + (lowPrice
      ? (/지원금/.test(title) ? ' · 폐기물 별도 추정(저가 산술, 미확인)' : ' · 폐기물 별도·지원금 차감 추정(저가 산술, 미확인)')
      : '');
  rows.push([
    `DB-${i + 1}`, trade, scope, Math.round(c.pyeong * 10) / 10, man(c.amount), man(c.amount), 'B',
    region, place, lowPrice ? -2 : -1, /지원금/.test(title) ? 1 : lowPrice ? -2 : -1,
    0, tagsOf(title), `${region ? `${region} ` : ''}${c.pyeong}평 ${typeLabel}`, note, '',
  ]);
}

// extra78 (라운드441 임베딩) — 축약 형식(grade/pyung/total_man)으로 기록된 B 1건.
// 서울 성북구 불법건축물 17평 전체철거 600만·폐기물 포함(청년철거 공개 정산).
for (const c of read('quote-cases-extra78.json').cases) {
  collected += 1;
  rows.push([c.id, c.trade, 'full', c.pyung, c.total_man, c.total_man, c.grade,
    c.region, 'c', tri(c.waste_included), -1, 1, 'ceiling,deck',
    `${c.region} ${c.pyung}평 전체철거`, '불법건축물 창고 내벽·천장 철거, 폐기물 처리 포함, 추가비용 0원', '']);
}

// extra108 (전수25차 임베딩) — 디자인무디 실공사 정산 B 2건(경북 포항·울산 34평
// 전체 인테리어, 샷시 제외, 폐기물 별도 줄 포함, 컨설팅비 포함 총액).
// 총액은 부가세 포함이라 공급가(÷1.1)로 환산: 포항 44,183,289원→4,016.7만,
// 울산 27,785,185원→2,525.9만. 공종은 combined(전체 인테리어)로 매칭한다.
for (const c of [...read('quote-cases-extra108.json').cases, ...read('quote-cases-extra112.json').cases]) {
  collected += 1;
  const exactWon = { 'X108-001': 44183289, 'X108-002': 27785185, 'X112-001': 27354388 }[c.id];
  const supply = Math.round(((exactWon ? exactWon / 10000 : c.total_man) / 1.1) * 10) / 10;
  rows.push([c.id, 'combined', 'full', c.pyung, supply, supply, c.grade,
    c.region, 'r', tri(c.waste_included), -1, 1, 'bathroom,kitchen,wallpaper,floor',
    `${c.region} ${c.pyung}평 전체 인테리어`,
    '전체 인테리어(샷시 제외), 폐기물 별도 줄 포함, 컨설팅비 포함 총액 · 부가세 포함 금액을 공급가로 환산',
    `dm:${c.region}:`]);
}

// extra115 (전수30차 임베딩) — 서울 금천구 32평 전체 인테리어 B 1건(실공사 세부
// 견적 공개, 항목합=총액 검증, 철거/폐기물 별도 줄·공과잡비 포함).
// 총액은 부가세 별도 금액(공급가)이라 extra108/112와 달리 ÷1.1 환산 금지 —
// 2,850만 그대로 넣는다. 샷시는 교체 제외·필름이라 window/door 태그를 붙이지
// 않고 bathroom,kitchen,wallpaper,floor만 쓴다. 클러스터 없음(디자인무디 아님).
for (const c of read('quote-cases-extra115.json').cases) {
  collected += 1;
  const region = c.region.split(/\s+/).slice(0, 2).join(' ');
  rows.push([c.id, 'combined', 'full', c.pyung, c.total_man, c.total_man, c.grade,
    region, 'r', tri(c.waste_included), -1, 1, 'bathroom,kitchen,wallpaper,floor',
    `${region} ${c.pyung}평 전체 인테리어`,
    '전체 인테리어(샷시 교체 제외·필름, 욕실2 덧방), 철거/폐기물 별도 줄 포함, 공과잡비 포함 총액 · 부가세 별도 금액(공급가)',
    '']);
}

// extra123·124·153·157·158·162·164·169·170·176~185 (2026-12-22 임베딩,
// Don 지시) — 축약 형식 B 21건 중 기존 풀 중복 2건 제외 19건. 부가세 포함은 extra124(디자인무디)만이라
// 그 건만 ÷1.1 환산(35,727,536원→공급가 3,248.0만)하고, 부가세 별도·미표기
// 건은 총액 그대로 넣는다. 지원금 적용(차감 전 총액) 건은 subsidy=1로 남긴다.
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터, 정확금액(원, 부가세 포함일 때만)]
const EMBED_20261222 = {
  'X123-001': ['combined', 'full', 'c', -1, 'lighting,floor,partition,sign,aircon,furniture', '전체 인테리어', '피부관리실 인테리어(룸4·가벽·도장·데코타일·가구·에어컨2·간판·어닝 포함), 폐기물 처리 포함 · 부가세 미표기 금액(환산 없음, 본문 21평 기준)', ''],
  'X124-001': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor', '전체 인테리어', '전체 인테리어(샷시 교체 제외·필름), 철거·폐기물 별도 줄 포함, 컨설팅비 포함 총액 · 부가세 포함 금액을 공급가로 환산', 'dm:경기 부천:', 35727536],
  'X153-001': ['demolition', 'partial', 'r', -1, 'floor', '부분철거', '데코타일 철거+바닥샌딩 부분 철거 · 부가세 별도 금액(공급가), 폐기물 포함 여부 미기록', ''],
  'X157-001': ['demolition', 'partial', 'r', -1, 'floor', '부분철거', '마루철거 실측 23평+장판샌딩 부분 철거 · 부가세 별도 금액(공급가), 폐기물 포함 여부 미기록', ''],
  'X157-002': ['demolition', 'partial', 'r', -1, 'floor', '부분철거', 'MD마루철거 실측 26평+샌딩+벽면·가구 보양 포함 · 부가세 미표기 금액(환산 없음), 폐기물 포함 여부 미기록', ''],
  'X157-003': ['demolition', 'partial', 'c', -1, 'floor', '부분철거', '요양원 상가 데코타일철거 부분 철거(금액 표기 200만/214만 불일치, 표 기준 200만 채택) · 부가세 별도, 폐기물 미기록', ''],
  'X162-001': ['demolition', 'partial', 'r', -1, 'lighting,bathroom,tile,floor,partition,molding,shoecabinet,furniture', '부분철거', '인테리어 철거(마루·욕실2·천장몰딩·가벽·조명·주방가구·신발장, 1차방수 포함) · 부가세 미표기, 폐기물 미기록', ''],
  'X164-001': ['demolition', 'restore', 'c', 1, 'partition,ceiling,lighting,sign,furniture', '원상복구', '술집 원상복구(가벽·바닥·천장·집기·덕트·간판, 방통·페인트 복구 포함), 폐기물 반출 포함, 폐업지원금 적용(차감 전 총액) · 부가세 미표기', ''],
  'X170-001': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor', '전체 인테리어', '아파트 리모델링(현관 확장·중문·시스템에어컨·주방·욕실 포함, 샷시 교체·철거·폐기물 명시 없음) · 부가세 별도 금액(공급가)', ''],
  'X176-001': ['demolition', 'partial', 'c', -1, 'floor', '부분철거', '상가 바닥 부분철거(데코타일·디럭스타일 2겹+샌딩), 폐기물 처리 포함 · 부가세 미표기 금액(환산 없음)', ''],
  'X177-001': ['demolition', 'partial', 'r', -1, 'floor', '부분철거', '마루 전면 철거 실측 30평+바닥 샌딩, 폐기물 전량 회수 포함 · 부가세 미표기 금액(환산 없음)', ''],
  'X178-001': ['demolition', 'partial', 'r', -1, 'floor', '부분철거', '마루 전면 철거 실측 25평+장판용 정밀 샌딩, 폐기물 전량 회수 포함 · 부가세 미표기 금액(환산 없음)', ''],
  'X179-001': ['demolition', 'partial', 'c', -1, 'floor', '부분철거', '사무실 원상복구 바닥 부분공사(데코타일 본드 샌딩+혼합 폐기물 반출) · 부가세 미표기 금액(환산 없음)', ''],
  'X180-001': ['demolition', 'partial', 'r', -1, 'floor', '부분철거', '마루 철거 실측 50평+바닥 샌딩, 폐기물 전량 수거·반출 포함 · 부가세 미표기 금액(환산 없음)', ''],
  'X181-001': ['demolition', 'partial', 'r', -1, 'floor', '부분철거', '데코타일·한지장판 2중 제거+정밀 샌딩, 폐기물 전량 수거·반출 포함 · 부가세 미표기 금액(환산 없음)', ''],
  'X182-001': ['demolition', 'partial', 'c', -1, 'floor', '부분철거', '상가·사무실 바닥 부분철거(데코타일+카펫타일 2겹+샌딩+계단 양중), 폐기물 회수 포함 · 부가세 미표기', ''],
  'X183-001': ['demolition', 'partial', 'r', -1, 'floor', '부분철거', '강화마루 철거 15평+단차 턱갈이+침실 샌딩, 폐기물 전량 회수 포함 · 부가세 미표기 금액(환산 없음)', ''],
  'X184-001': ['demolition', 'restore', 'c', 1, 'partition,ceiling,furniture', '원상복구', '음식점 원상복구(가벽·바닥·벽체·천장·집기·주방가전), 폐기물 처리 포함, 폐업지원금 적용(차감 전 총액) · 부가세 미표기', ''],
  'X185-001': ['combined', 'full', 'r', -1, 'bathroom,wallpaper,floor,window,door', '전체 인테리어', '아파트 반셀프 올수리(샷시 전체·욕실·도배·강마루 포함, 주방 싱크대 교체 없음·필름만, 폐기물 미표기) · 부가세 별도 금액(공급가)', ''],
};
for (const n of [123, 124, 153, 157, 158, 162, 164, 169, 170, 176, 177, 178, 179, 180, 181, 182, 183, 184, 185]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    // X158-001·X169-001은 기존 범위확인 행 R18-018·R18-023과 같은 현장
    // (지역·평수·금액·범위·날짜 일치, 수집 파일만 다름)이라 이중 임베딩하지 않는다.
    if (c.id === 'X158-001' || c.id === 'X169-001') { drop('기존 풀과 같은 현장 중복'); continue; }
    const spec = EMBED_20261222[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster, exactWon] = spec;
    const region = c.region.split(/\s+/).slice(0, 2).join(' ');
    const amount = exactWon ? man(exactWon / 1.1) : c.total_man;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, tri(c.waste_included), subsidy, 1, tags,
      `${region} ${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra188·189 (2026-12-22 임베딩) — 축약 형식 B 11건(철거·원복 7+인테리어·시공 4).
// 부가세 포함(X189-003/004 샷시)만 ÷1.1 환산, 부가세 별도·미표기는 환산 없음.
// 지원금 적용(X188-001~006, 차감 전 총액)은 subsidy=1. 폐기물 null은 tri()로 -1.
// X188-001~005는 interior case_index 범위미기록 행(DB-254/83/119/210/22)과 같은
// 현장(지역·평수·금액·시공일 일치)이라 아래 중복 제거에서 범위확인 행만 남는다.
// 견적 단계 건(X188-007 반셀끝·X189-001 집지니)은 요약에 견적 단계라고 명시한다.
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터]
const EMBED_188_189 = {
  'X188-001': ['demolition', 'restore', 'c', 1, 'partition,floor,ceiling', '원상복구', '사무실 원상복구(유리 가벽·장판/데코타일 철거+천장·데코타일 복구+폴리싱), 폐기물 처리 포함, 폐업지원금 적용(차감 전 총액) · 부가세 미표기 금액(환산 없음)', ''],
  'X188-002': ['demolition', 'partial', 'c', 1, 'partition,floor,ceiling,molding,door,builtin,lighting,sign', '부분철거', '사무실 부분철거(가벽·바닥·벽체·천장·몰딩·문·락카·붙박이가구·조명·간판), 폐기물 포함 여부 미기록, 폐업지원금 적용(차감 전 총액) · 부가세 미표기 금액(환산 없음)', ''],
  'X188-003': ['demolition', 'full', 'c', 1, 'partition,builtin,furniture', '전체철거', '사무실 전체철거(유리 가벽·파티션·붙박이장·가구·집기, 바닥·천장 복구 없음), 폐기물 처리 포함, 폐업지원금 적용(차감 전 총액) · 부가세 미표기 금액(환산 없음)', ''],
  'X188-004': ['demolition', 'restore', 'c', 1, 'partition,builtin,furniture', '원상복구', '학원 원상복구(가벽·붙박이장·가구·시트지 철거, 바닥·천장 복구 없음), 폐기물 처리 포함, 폐업지원금 적용(차감 전 총액) · 부가세 미표기 금액(환산 없음)', ''],
  'X188-005': ['demolition', 'full', 'c', 1, 'sign,partition,floor,ceiling,furniture', '전체철거', '학원 전체철거(간판·가벽·바닥·벽체·천장·집기), 폐기물 처리 포함, 폐업지원금 적용(차감 전 총액) · 부가세 미표기 금액(환산 없음)', ''],
  'X188-006': ['demolition', 'full', 'c', 1, 'partition,floor,furniture,sign', '전체철거', '국어학원 전체철거(가벽·바닥·집기·가전가구·간판·시트지, 천장 철거 없음), 폐기물 처리 포함, 폐업지원금 적용(차감 전 총액) · 부가세 미표기 금액(환산 없음)', ''],
  'X188-007': ['demolition', 'full', 'r', -1, 'molding,sink,door,builtin,tile,lighting,aircon,bathroom,wallpaper', '전체철거', '아파트 올철거 견적 단계(바닥 철거 제외, 욕실2 올철거·주방·문짝·타일·벽지 제거), 폐기물 1톤 2회 포함 · 부가세 미표기 금액(환산 없음), 견적 단계 금액(정산 아님)', ''],
  'X189-001': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor,door,molding,shoecabinet,tile', '전체 인테리어', '아파트 올수리 실견적 단계(14공종, 샷시 교체 제외), 철거·폐기물 약2.5톤 운반·처리 포함, 코디비·현장관리 포함 총액 · 부가세 별도 금액(공급가), 견적 단계 금액(정산 아님)', 'jj:서울 서초구:2026-12'],
  'X189-002': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor,window,door,shoecabinet,tile,lighting', '전체 인테리어', '아파트 전체 리모델링(샷시 전체 교체·욕실2 덧방·싱크대·도배·마루·조명·타일 포함, 철거·폐기물 포함 여부 미기록) · 부가세 별도 금액(공급가)', ''],
  'X189-003': ['window', '', 'r', -1, 'window', '창호', '샷시 부분교체(앞뒤 베란다 외부창만, 내부창 유지, 기존 창호 철거 포함, 폐기물 처리 포함 여부 미기록) · 부가세 포함 금액을 공급가로 환산', ''],
  'X189-004': ['window', '', 'r', -1, 'window', '창호', '샷시 내창 추가시공(기존 창호 유지·철거 없음, 거주보양·사다리차 양중 포함) · 부가세 포함 금액을 공급가로 환산', ''],
};
for (const n of [188, 189]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    const spec = EMBED_188_189[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster] = spec;
    const region = c.region === '지역 미표기' ? '' : c.region.split(/\s+/).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, tri(c.waste_included), subsidy, 1, tags,
      `${region ? `${region} ` : ''}${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra190·191 (2026-12-22 임베딩) — 축약 형식 B 30건(철거·원복 12+창호 18).
// extra190 청년철거 카페 8+음식점 4: 폐기물 포함, 지원금 차감 전 총액(subsidy=1,
// X190-006만 지원금 해당없음이라 0), 부가세 미표기라 환산 없음. 업체 표기가
// 전체철거여도 실제 범위가 집기·붙박이뿐인 건(X190-004/005/011)은 부분철거로
// 넣는다. 12건 전부 interior 범위미기록 행과 같은 현장이라 아래 중복 제거에서
// 범위확인 행만 남는다(경기 4건은 지역 표기가 달라 명시 목록으로 제거).
// extra191 직공샤시 샷시 18건: 부가세 포함이라 전부 ÷1.1 환산, 폐기물 미명시
// null→-1, 지원금 언급 없음 -1. 전체/부분교체는 요약에 명시한다.
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터]
const EMBED_190_191 = {
  'X190-001': ['demolition', 'full', 'c', 1, 'partition,floor,ceiling,wallpaper,furniture', '전체철거', '카페 전체철거(가벽·바닥·천장·도배지·집기/가구), 폐기물 처리 포함, 폐업지원금 적용(차감 전 총액) · 부가세 미표기 금액(환산 없음)', ''],
  'X190-002': ['demolition', 'full', 'c', 1, 'partition,floor,lighting,furniture', '전체철거', '카페 전체철거(가벽·바닥·벽체·조명·집기/가전, 천장 철거 없음), 폐기물 처리 포함, 폐업지원금 적용(차감 전 총액) · 부가세 미표기 금액(환산 없음)', ''],
  'X190-003': ['demolition', 'full', 'c', 1, 'floor,ceiling', '전체철거', '프랜차이즈 카페 전체철거(벽체·바닥·천장 일부, 집기·간판·천장 전체 없음), 폐기물 처리 포함, 폐업지원금 적용(차감 전 총액) · 부가세 미표기 금액(환산 없음)', ''],
  'X190-004': ['demolition', 'partial', 'c', 1, 'deck,sign,furniture', '부분철거', '카페 부분철거(업체 표기 전체철거, 실제 범위는 데크·간판·시트지·집기, 실내 바닥·벽체·천장 마감 없음), 폐기물 처리 포함, 폐업지원금 적용(차감 전 총액) · 부가세 미표기 금액(환산 없음)', ''],
  'X190-005': ['demolition', 'partial', 'c', 1, 'builtin,sink,furniture', '부분철거', '카페 부분철거(업체 표기 전체철거, 실제 범위는 붙박이가구·싱크대, 바닥·벽·천장 없음), 폐기물 처리 포함, 폐업지원금 적용(차감 전 총액) · 부가세 미표기 금액(환산 없음)', ''],
  'X190-006': ['demolition', 'partial', 'c', 0, 'partition', '부분철거', '대형카페 부분철거(현수막·목공 구조물, 매장 마감 유지), 폐기물 처리 포함, 지원금 해당없음 · 부가세 미표기 금액(환산 없음)', ''],
  'X190-007': ['demolition', 'partial', 'c', 1, 'partition,sign,furniture', '부분철거', '카페 부분철거(가전가구·철제 파티션·간판·시트지, 바닥·벽체 마감 없음), 폐기물 처리 포함, 폐업지원금 적용(차감 전 총액) · 부가세 미표기 금액(환산 없음)', ''],
  'X190-008': ['demolition', 'partial', 'c', 1, 'builtin,furniture', '부분철거', '카페 부분철거(붙박이가구 3종, 매장 구조 유지), 폐기물 처리 포함, 폐업지원금 적용(차감 전 총액) · 부가세 미표기 금액(환산 없음)', ''],
  'X190-009': ['demolition', 'full', 'c', 1, 'sign,partition,floor,ceiling,lighting,bathroom,furniture', '전체철거', '음식점 전체철거(간판·가벽·바닥·벽체·천장·조명·화장실·집기·주방가전, 10일), 폐기물 반출 포함, 폐업지원금 적용(차감 전 총액) · 부가세 미표기 금액(환산 없음)', ''],
  'X190-010': ['demolition', 'partial', 'c', 1, 'sign,partition,floor,furniture', '부분철거', '음식점 부분철거(간판·가벽·바닥·주방가전·집기, 천장·벽체 전체 없음), 폐기물 처리 포함, 폐업지원금 적용(차감 전 총액) · 부가세 미표기 금액(환산 없음)', ''],
  'X190-011': ['demolition', 'partial', 'c', 1, 'sink,builtin,furniture', '부분철거', '음식점 부분철거(업체 표기 전체철거, 실제 범위는 아일랜드 식탁·싱크대·상부장·집기/주방가전, 바닥·천장·벽체 없음), 폐기물 처리 포함, 폐업지원금 적용(차감 전 총액) · 부가세 미표기 금액(환산 없음)', ''],
  'X190-012': ['demolition', 'full', 'c', 1, 'partition,ceiling,builtin,sign,furniture', '전체철거', '음식점 전체철거(가벽·천장 구조물·붙박이가구·집기·간판/시트지, 바닥 철거 없음), 폐기물 처리 포함, 폐업지원금 적용(차감 전 총액) · 부가세 미표기 금액(환산 없음)', ''],
  'X191-001': ['window', '', 'r', -1, 'window', '창호', '노후주택 샷시 전체교체(KCC 프라임E+ 로이, 기존 알루미늄 철거·단열충전·마감, 폐기물 처리 포함 여부 미명시) · 부가세 포함 금액을 공급가로 환산', ''],
  'X191-002': ['window', '', 'r', -1, 'window', '창호', '아파트 샷시 전체교체(KCC 로이·주방 터닝도어, 거주보양, 폐기물 처리 포함 여부 미명시) · 부가세 포함 금액을 공급가로 환산', ''],
  'X191-003': ['window', '', 'r', -1, 'window', '창호', '빌라 샷시 부분교체(뒤베란다 단창+확장거실 이중창, 거주보양·기존창 철거, 폐기물 처리 포함 여부 미명시) · 부가세 포함 금액을 공급가로 환산', ''],
  'X191-004': ['window', '', 'r', -1, 'window', '창호', '주택 샷시 전체교체(KCC 이중창 로이, 앞뒤베란다·거실분합·침실·주방, 거주보양, 폐기물 처리 포함 여부 미명시) · 부가세 포함 금액을 공급가로 환산', ''],
  'X191-005': ['window', '', 'r', -1, 'window', '창호', '아파트 외부샷시 부분교체(앞뒤 베란다, 내부창 유지, 거주보양·철거·타일마감, 폐기물 처리 포함 여부 미명시) · 부가세 포함 금액을 공급가로 환산', ''],
  'X191-006': ['window', '', 'r', -1, 'window', '창호', '아파트 샷시 전체교체+복도측 방범창(로이·사다리차 양중, 폐기물 처리 포함 여부 미명시) · 부가세 포함 금액을 공급가로 환산', ''],
  'X191-007': ['window', '', 'r', -1, 'window', '창호', '아파트 샷시 전체교체(외부창·내부창 로이, 거주보양, 폐기물 처리 포함 여부 미명시) · 부가세 포함 금액을 공급가로 환산', ''],
  'X191-008': ['window', '', 'r', -1, 'window', '창호', '아파트 샷시 전체교체(앞베란다·거실분합·안방·작은방 로이, 거주보양, 폐기물 처리 포함 여부 미명시) · 부가세 포함 금액을 공급가로 환산', ''],
  'X191-009': ['window', '', 'r', -1, 'window', '창호', '아파트 샷시 전체교체(앞뒤베란다·안방·거실·작은방 이중창 로이, 거주보양, 폐기물 처리 포함 여부 미명시) · 부가세 포함 금액을 공급가로 환산', ''],
  'X191-010': ['window', '', 'r', -1, 'window', '창호', '아파트 샷시 전체교체(앞베란다·안방·거실분합·작은방 로이, 거주보양, 폐기물 처리 포함 여부 미명시) · 부가세 포함 금액을 공급가로 환산', ''],
  'X191-011': ['window', '', 'r', -1, 'window', '창호', '아파트 외부창 부분교체(앞뒤베란다 로이, 내부창 유지, 거주보양, 폐기물 처리 포함 여부 미명시) · 부가세 포함 금액을 공급가로 환산', ''],
  'X191-012': ['window', '', 'r', -1, 'window', '창호', '아파트 샷시 전체교체(앞베란다·안방·거실분합·작은방 로이, 거주보양, 폐기물 처리 포함 여부 미명시) · 부가세 포함 금액을 공급가로 환산', ''],
  'X191-013': ['window', '', 'r', -1, 'window', '창호', '아파트 샷시 전체교체(앞뒤베란다·거실분합·주방·안방·작은방 로이, 거주보양, 폐기물 처리 포함 여부 미명시) · 부가세 포함 금액을 공급가로 환산', ''],
  'X191-014': ['window', '', 'r', -1, 'window', '창호', '빌라 샷시 전체교체(앞뒤베란다·거실확장·안방·작은방·주방 로이, 베란다 하단 미장보강 포함, 폐기물 처리 포함 여부 미명시) · 부가세 포함 금액을 공급가로 환산', ''],
  'X191-015': ['window', '', 'r', -1, 'window', '창호', '아파트 외부창 중심 부분교체(앞뒤베란다+주방싱크 로이, 내부창 유지, 거주보양, 폐기물 처리 포함 여부 미명시) · 부가세 포함 금액을 공급가로 환산', ''],
  'X191-016': ['window', '', 'r', -1, 'window', '창호', '아파트 샷시 전체교체(로이, 몰딩마감+베란다 하부 단열보강·타일 포함, 폐기물 처리 포함 여부 미명시) · 부가세 포함 금액을 공급가로 환산', ''],
  'X191-017': ['window', '', 'r', -1, 'window', '창호', '아파트 샷시 전체교체+확장부 단열보강(로이, 거주보양, 폐기물 처리 포함 여부 미명시) · 부가세 포함 금액을 공급가로 환산', ''],
  'X191-018': ['window', '', 'r', -1, 'window', '창호', '아파트 외부창 부분교체(앞뒤베란다+주방싱크 로이, 내부창 유지, 거주보양, 폐기물 처리 포함 여부 미명시) · 부가세 포함 금액을 공급가로 환산', ''],
};
for (const n of [190, 191]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    const spec = EMBED_190_191[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster] = spec;
    const region = c.region.split(/\s+/).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, tri(c.waste_included), subsidy, 1, tags,
      `${region} ${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra192·193 (2026-12-22 임베딩) — 축약 형식 B 12건(바닥 부분철거 4+인테리어 8).
// extra192 프로다 바닥 부분철거: 폐기물 전량 회수 명시(waste=1), 부가세 미표기라
// 환산 없음, 지원금 언급 없음 -1. 전체철거·원복과 직접 비교 주의(부분철거).
// extra193 인테리어젠틀맨 상업 7+블로그 반셀프 1: 부가세·폐기물 미명시라
// 환산 없음·폐기물 null→-1, 지원금 언급 없음 -1. 부분 인테리어(X193-001)와
// 반셀프 부분(X193-008)은 scope=partial, 나머지는 combined/full로 넣는다.
// 견적 단계 건 없음(시공사례·후기 정산). 같은 현장 범위미기록 중복 없음 확인.
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터]
const EMBED_192_193 = {
  'X192-001': ['demolition', 'partial', 'r', -1, 'floor', '부분철거', '다세대주택 바닥 부분철거(데코타일 전면 철거+정밀 샌딩+계단 인력 양중), 폐기물 전량 회수 포함 · 부가세 미표기 금액(환산 없음)', ''],
  'X192-002': ['demolition', 'partial', 'c', -1, 'floor', '부분철거', '상가·사무실 바닥 부분철거(2겹 데코타일 상부 1겹 선별 철거+본드 샌딩, 하부 보존), 폐기물 전량 회수 포함 · 부가세 미표기 금액(환산 없음)', ''],
  'X192-003': ['demolition', 'partial', 'r', -1, 'floor,door', '부분철거', '주상복합 공용부 바닥 부분철거(거실·주방 마루 철거+문선 컷팅+샌딩, 침실 보존), 폐기물 전량 회수 포함 · 부가세 미표기 금액(환산 없음)', ''],
  'X192-004': ['demolition', 'partial', 'r', -1, 'floor', '부분철거', '아파트 바닥 부분철거(강마루 전면 철거+기본 샌딩), 폐기물 전량 회수 포함 · 부가세 미표기 금액(환산 없음)', ''],
  'X193-001': ['combined', 'partial', 'c', -1, 'partition,lighting,floor,door', '부분 인테리어', '사무실 부분 인테리어(가벽·전기조명·바닥·수장, 기존 유리·문짝 재사용, 제작가구·도장 없음), 폐기물 처리 포함 여부 미명시 · 부가세 미표기 금액(환산 없음)', ''],
  'X193-002': ['combined', 'full', 'c', -1, 'window,partition,furniture,lighting,floor', '전체 인테리어', '변호사 사무실 인테리어(유리 파티션·목공·도장·전기조명·바닥·제작가구 다수), 폐기물 처리 포함 여부 미명시 · 부가세 미표기 금액(환산 없음)', ''],
  'X193-003': ['combined', 'full', 'c', -1, 'partition,furniture,sink,lighting,floor', '전체 인테리어', '오피스 인테리어(탕비실 가벽·가구/싱크·전기·도장·필름·설비), 폐기물 처리 포함 여부 미명시 · 부가세 미표기 금액(환산 없음)', ''],
  'X193-004': ['combined', 'full', 'c', -1, 'ceiling,floor,furniture,lighting,bathroom,showerbooth', '전체 인테리어', '헬스장 인테리어(천정·벽체·바닥·가구제작·전기·화장실/샤워실·설비), 폐기물 처리 포함 여부 미명시 · 부가세 미표기 금액(환산 없음)', ''],
  'X193-005': ['combined', 'full', 'c', -1, 'partition,furniture,lighting,floor,sign,door', '전체 인테리어', '뷰티샵 인테리어(베드룸 가벽·곡선 카운터·수장·전기·도장·바닥·설비·간판), 폐기물 처리 포함 여부 미명시 · 부가세 미표기 금액(환산 없음)', ''],
  'X193-006': ['combined', 'full', 'c', -1, 'lighting,floor', '전체 인테리어', '카페 인테리어(목공·전기조명·유럽미장 도장·금속·콩자갈 바닥·설비·외부 파사드), 폐기물 처리 포함 여부 미명시 · 부가세 미표기 금액(환산 없음)', ''],
  'X193-007': ['combined', 'full', 'c', -1, 'lighting,floor,window,furniture', '전체 인테리어', '카페 인테리어(목공·전기조명·도장·유리·바닥·설비, 벽·천장·카운터·가구 우드 통일), 폐기물 처리 포함 여부 미명시 · 부가세 미표기 금액(환산 없음)', ''],
  'X193-008': ['combined', 'partial', 'r', -1, 'wallpaper,bathroom,tile,bathtub,sink,lighting,builtin,shoecabinet,door', '부분 인테리어', '아파트 반셀프 부분 인테리어 약1,300만(실크도배·욕실2·전기조명·필름·싱크대, 마루·목공·샷시 제외), 폐기물 처리 포함 여부 미명시 · 부가세 미표기 금액(환산 없음), 반셀프 주의', ''],
};
for (const n of [192, 193]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    const spec = EMBED_192_193[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster] = spec;
    const region = c.region.split(/\s+/).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, tri(c.waste_included), subsidy, 1, tags,
      `${region} ${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra194·195 (2026-12-22 임베딩) — 축약 형식 B 10건(철거 3+인테리어 7).
// extra194 송림바닥연구소: X194-001은 업체 표기 종합철거이나 실제 범위가
// 마루·몰딩·주방가구·욕실·붙박이장·가벽 품목 나열이라 부분철거로 넣는다
// (X190-004/005/011 재분류와 동일 기준). 부가세 별도(X194-001/002)는
// 공급가 그대로, 미표기(X194-003·extra195 전부)는 환산 없음. 폐기물
// 이 현장 명시 없어 전부 null→-1, 지원금 언급 없음 -1, 견적 단계 건 없음.
// extra195 필로스디자인 6건(전체 5+부분 1, 샷시 필름 건은 window 태그 없음)
// +하바스 샷시 전체교체 1건(window). 같은 현장 범위미기록 중복 없음 확인.
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터]
const EMBED_194_195 = {
  'X194-001': ['demolition', 'partial', 'r', -1, 'floor,molding,furniture,bathroom,builtin,partition', '부분철거', '아파트 38평형 부분철거(업체 표기 종합철거, 마루 실측 33평+바닥샌딩·몰딩·주방가구·욕실·붙박이장·가벽), 폐기물 처리 포함 여부 미명시 · 부가세 별도 금액(공급가)', ''],
  'X194-002': ['demolition', 'partial', 'r', -1, 'floor', '부분철거', '아파트 42평형 바닥 부분철거(마루 실측 33평+장판 시공용 바닥샌딩), 폐기물 처리 포함 여부 미명시 · 부가세 별도 금액(공급가)', ''],
  'X194-003': ['demolition', 'partial', 'r', -1, 'floor', '부분철거', '아파트 바닥 부분철거(마루 8평+새 마루 시공용 마루샌딩, 10평 이하 기본금액 구간), 폐기물 처리 포함 여부 미명시 · 부가세 미표기 금액(환산 없음)', ''],
  'X195-001': ['combined', 'full', 'r', -1, 'window,aircon,kitchen,bathroom,wallpaper,floor,shoecabinet,door', '전체 인테리어', '아파트 전체 인테리어(창호 교체·확장 3개소·시스템에어컨·주방가구·욕실2·도배·마루·현관장·중문, 7주), 폐기물 처리 포함 여부 미명시 · 부가세 미표기 금액(환산 없음)', ''],
  'X195-002': ['combined', 'full', 'r', -1, 'window,kitchen,bathroom,wallpaper,floor', '전체 인테리어', '아파트 전체 인테리어(전체 창호 교체·주방·욕실·도배·바닥, 5주), 폐기물 처리 포함 여부 미명시 · 부가세 미표기 금액(환산 없음)', ''],
  'X195-003': ['combined', 'full', 'r', -1, 'window,aircon,bathroom,kitchen,wallpaper,floor', '전체 인테리어', '아파트 전체 인테리어(창호·확장 2개소·시스템에어컨 포함, 5주), 폐기물 처리 포함 여부 미명시 · 부가세 미표기 금액(환산 없음)', ''],
  'X195-004': ['combined', 'full', 'r', -1, 'window,aircon,bathroom,kitchen,wallpaper,floor', '전체 인테리어', '아파트 전체 인테리어(창호·확장·시스템에어컨 포함, 5주, 면적 표기 상충이라 AREA 37평 기록), 폐기물 처리 포함 여부 미명시 · 부가세 미표기 금액(환산 없음)', ''],
  'X195-005': ['combined', 'partial', 'r', -1, 'bathroom,kitchen,floor,wallpaper', '부분 인테리어', '아파트 부분 인테리어(창호 공용부 필름·교체 아님, 욕실·부엌·강마루·도배, 5주), 폐기물 처리 포함 여부 미명시 · 부가세 미표기 금액(환산 없음)', ''],
  'X195-006': ['combined', 'full', 'r', -1, 'floor,wallpaper,kitchen,bathroom,door,lighting', '전체 인테리어', '아파트 전체 인테리어(샤시 필름·교체 아님, 장판·실크도배·주방가구·욕실2·중문·조명·실링팬, 5주), 폐기물 처리 포함 여부 미명시 · 부가세 미표기 금액(환산 없음)', ''],
  'X195-007': ['window', '', 'r', -1, 'window', '창호', '아파트 전체 샷시 교체만(LX 베스트 스마일·유리22T, 기존 샷시 철거+제품+시공비 포함, 작은방 단창 유지), 폐기물 처리 포함 여부 미명시 · 부가세 미표기 금액(환산 없음)', ''],
};
for (const n of [194, 195]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    const spec = EMBED_194_195[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster] = spec;
    const region = c.region.split(/\s+/).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, tri(c.waste_included), subsidy, 1, tags,
      `${region} ${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra196·197 (2026-12-22 임베딩) — 축약 형식 B 2건(부분철거 1+인테리어 1).
// X196-001(천안 32평 부분철거 170만)은 기존 범위확인 행 R19-002와 같은 현장
// (동일 URL·지역·평수·금액·범위·날짜)이라 이중 임베딩하지 않는다(X158/169와
// 동일 처리, 범위확인 행만 남김). X197-001은 반셀프 부분 올수리 정산으로
// combined/partial, 부가세·폐기물 미명시라 환산 없음·폐기물 null→-1,
// 지원금 언급 없음 -1, 견적 단계 아님(정산 총액, 가전 제외).
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터]
const EMBED_196_197 = {
  'X196-001': ['demolition', 'partial', 'r', 0, 'tile,ceiling,molding,builtin', '부분철거', '아파트 1층 부분철거(포쉐린타일·펜트리장·천장 몰딩·문선 몰딩만, 1일), 폐기물 처리 포함, 추가비용 0원 · 부가세 미표기 금액(환산 없음)', ''],
  'X197-001': ['combined', 'partial', 'r', -1, 'floor,wallpaper,kitchen,bathroom,bathtub,door,tile', '부분 인테리어', '구축 아파트 반셀프 부분 올수리 정산(발코니 확장·샷시 교체 제외, 현관 타일·중문·강마루·도배·주방 가구 교체·방문 필름·욕실 도기 교체+욕조·콘센트 증설, 가전 제외), 폐기물 처리 포함 여부 미명시 · 부가세 미표기 금액(환산 없음), 반셀프 주의', ''],
};
for (const n of [196, 197]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    if (c.id === 'X196-001') { drop('기존 풀과 같은 현장 중복'); continue; }
    const spec = EMBED_196_197[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster] = spec;
    const region = c.region.split(/\s+/).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, tri(c.waste_included), subsidy, 1, tags,
      `${region} ${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra199 (2026-12-22 임베딩) — 축약 형식 B 1건(인테리어·시공, 표타일).
// 2층 야외 테라스 74㎡(22.4평) 방수+타일 시공후기 정산(타일·자재 201.5만+
// 방수 60만+타일시공 148만=409.5만, 실제 수령 금액 명시, 견적 단계 아님).
// 부가세 별도라 공급가 그대로(÷1.1 환산 없음), 폐기물 포함 여부 미명시라
// null→-1, 지원금 언급 없음 -1. 공종은 tilewaterproof, 장소 미특정이라 ''.
// 같은 현장 범위미기록 중복 없음(기존 extra*.json 동일 URL·현장 중복 없음 확인).
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터]
const EMBED_199 = {
  'X199-001': ['tilewaterproof', '', '', -1, 'tile', '타일·방수', '2층 야외 테라스 74㎡ 방수+타일 시공(2일, 화단부 누수로 방수 후 몰탈 물매·타일·줄눈, 타일·자재 201.5만+방수 60만+타일시공 148만), 폐기물 처리 포함 여부 미명시 · 부가세 별도 금액(공급가)', ''],
};
for (const c of read('quote-cases-extra199.json').cases) {
  collected += 1;
  const spec = EMBED_199[c.id];
  if (!spec) { drop('임베딩 명세 없음'); continue; }
  const [trade, scope, place, subsidy, tags, label, note, cluster] = spec;
  const region = c.region.split(/\s+/).slice(0, 2).join(' ');
  const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
  rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
    region, place, tri(c.waste_included), subsidy, 1, tags,
    `${region} ${c.pyung}평 ${label}`, note, cluster]);
}

// extra200·201 (2026-12-22 임베딩) — 축약 형식 B 4건(철거 1+인테리어 3).
// 전부 부가세 별도라 공급가 그대로(÷1.1 환산 없음). 폐기물 미명시
// (X200-001·X201-003)는 null→-1, 폐기물 줄 포함(X201-001/002)은 1.
// 지원금 언급 없음 -1. extra201 집지니 3건은 견적 단계(실측 후 정산)라
// 요약에 명시하고, X201-001은 수도권 기준 단가 주의, X201-003은 도배
// 단독이라 wallpaper/finish로 넣는다(전체 인테리어 단가와 비교 금지).
// 분당 2건은 같은 지역·달이지만 다른 현장이라 클러스터를 평수로 나눈다.
// 같은 현장 범위미기록 중복 없음 확인(지역·평수·금액 일치 행 없음).
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터]
const EMBED_200_201 = {
  'X200-001': ['demolition', 'full', 'r', -1, 'partition,wallpaper,door,builtin', '전체철거', '구축 아파트 반셀프 올수리 중 철거 공정(5일, 내력벽 제외 전체 올철거·비내력벽 4곳·덧방 벽지 제거·보양 포함, 약600만), 폐기물 처리 포함 여부 미명시 · 부가세 별도 금액(공급가), 반셀프 주의', ''],
  'X201-001': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor,door,molding,shoecabinet,tile', '전체 인테리어', '오피스텔 올수리 실견적 단계(12공종, 샷시 교체 제외), 철거·폐기물 약1.5톤 운반·처리 포함, 코디비 포함 총액, 수도권 기준 단가라 현지 시세와 다를 수 있음 · 부가세 별도 금액(공급가), 견적 단계 금액(정산 아님)', 'jj:대구 북구:2026-12'],
  'X201-002': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor,door,shoecabinet,tile,lighting', '전체 인테리어', '분당 아파트 올수리 실견적 단계(13공종, 샷시 교체 제외), 철거·폐기물 약3톤 운반·처리 포함, 코디비·현장관리 포함 총액 · 부가세 별도 금액(공급가), 견적 단계 금액(정산 아님)', 'jj:경기 성남시:2026-12-15py'],
  'X201-003': ['wallpaper', 'finish', 'r', -1, 'wallpaper', '도배', '분당 아파트 도배 단독 실견적 단계(실크벽지 벽·천장 전체 약350㎡, 타 공종 없음), 기존 벽지 제거·폐기물 처리 포함 여부 미명시, 코디비·현장관리 포함 총액 · 부가세 별도 금액(공급가), 견적 단계 금액(정산 아님), 전체 인테리어 단가와 비교 금지', 'jj:경기 성남시:2026-12-47py'],
};
for (const n of [200, 201]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    const spec = EMBED_200_201[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster] = spec;
    const region = c.region.split(/\s+/).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, tri(c.waste_included), subsidy, 1, tags,
      `${region} ${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra202·203 (2026-12-22 임베딩) — 축약 형식 B 5건 중 기존 풀 중복 1건
// 제외 4건(부분철거 2+인테리어 2). X203-001(부산 정관 25평 도배 210만)은
// 기존 범위확인 행 R27-001과 동일 URL·현장이라 이중 임베딩하지 않는다
// (X158/169/196과 동일 처리, 범위확인 행만 남김).
// extra202 철거사장 공개 견적 예시 2건은 견적 단계(실제 발행 견적서 금액,
// 계약·정산 총액 아님)라 요약에 명시하고, 현장 지역 미표기라 지역은 비운다.
// 부가세 별도라 공급가 그대로, 폐기물 별도(X202-001)=0·포함(X202-002)=1.
// extra203: X203-001 도배 중심이라 wallpaper/finish(장판 포함 미확인,
// 부가세·폐기물 미명시라 환산 없음·null→-1), X203-002 부분 올수리 최종
// 약1,200만 부가세 포함이라 ÷1.1 환산(1,090.9만)·폐기물 미명시 -1,
// X203-003 전체 리모델링 영수증 항목합 약4,700만 VAT 미포함이라 환산
// 없음·폐기물 미명시 -1. 지원금 언급 없음 전부 -1. 나머지 4건은 같은 현장
// 범위미기록 중복 없음 확인.
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터]
const EMBED_202_203 = {
  'X202-001': ['demolition', 'partial', 'c', -1, 'tile,floor', '부분철거', 'BAR 덧방 타일 철거 27평 견적 단계(실제 발행 견적서 예시, 계약·정산 총액 아님, 현장 지역 미표기), 폐기물 처리 별도 · 부가세 별도 금액(공급가), 부분철거라 전체철거 단가와 비교 금지', ''],
  'X202-002': ['demolition', 'partial', 'c', -1, 'floor', '부분철거', '1층 식당 부분철거 견적 단계(홀 바닥 5평 65만+주방 단내림 7평 140만, 작업면적 합 12평·매장 13평 기준, 실제 발행 견적서 예시, 계약·정산 총액 아님, 현장 지역 미표기), 폐기물 처리 포함 · 부가세 별도 금액(공급가), 부분철거라 전체 원복 단가와 비교 금지', ''],
  'X203-001': ['wallpaper', 'finish', 'r', -1, 'wallpaper,ceiling', '도배', '아파트 도배 중심 부분시공(기존 벽지 완전 제거+부직포 공간도배, 드레스룸 곰팡이 약품 제거, 천장 목공 평탄화·보강 후 도배, 제목의 장판 포함 여부 미확인), 폐기물 처리 포함 여부 미명시 · 부가세 미표기 금액(환산 없음), 전체 인테리어 단가와 비교 금지', ''],
  'X203-002': ['combined', 'partial', 'r', -1, 'partition,sink,tile,window,wallpaper,floor,door,molding,bathroom', '부분 인테리어', '구축 아파트 부분 올수리 최종 약1,200만(가벽 철거·신설, 싱크대 교체, 주방·욕실 타일, 내부 샷시, 실크도배, 장판, 문·몰딩, 외부 샷시·욕실 전체 제외), 폐기물 처리 포함 여부 미명시 · 부가세 포함 금액을 공급가로 환산', ''],
  'X203-003': ['combined', 'full', 'r', -1, 'partition,lighting,window,floor,tile,bathroom,wallpaper,shoecabinet,furniture', '전체 인테리어', '아파트 전체 리모델링 영수증 항목합 약4,700만(철거·설비·전기조명·창호·목공·마루장판·타일·욕실·필름·도장·도배·가구, 기존 붙박이장 재사용, 시스템에어컨 포함 여부 미확인), 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', ''],
};
for (const n of [202, 203]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    if (c.id === 'X203-001') { drop('기존 풀과 같은 현장 중복'); continue; }
    const spec = EMBED_202_203[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster] = spec;
    const region = /미표기/.test(c.region) ? '' : c.region.split(/\s+/).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, tri(c.waste_included), subsidy, 1, tags,
      `${region ? `${region} ` : ''}${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra204·205 (2026-12-22 임베딩) — 축약 형식 B 6건(부분철거 3+인테리어 3).
// extra204 C등급 4건(X204-004~007)은 임베딩 제외(C/D등급으로 계수).
// 전부 부가세 별도·VAT 미포함이라 공급가 그대로(÷1.1 환산 없음). 폐기물
// 포함(X204-001/002)=1, 미명시(X204-003·extra205 전부) null→-1. 지원금
// 언급 없음 전부 -1. extra204 3건은 견적서 분리 금액이라 견적 단계라고
// 요약에 명시하고, X204-002 공과잡비에 현장유지비가 섞인 점도 남긴다.
// extra205 3건은 영수증 항목합 약 금액(항목 전부 '약' 표기)이라 총액만
// 쓰고 공정별 단가 비교 금지라고 명시한다. 같은 현장 중복 없음 확인
// (기존 풀·extra*.json 동일 URL·현장 없음, 범위미기록 중복 없음).
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터]
const EMBED_204_205 = {
  'X204-001': ['demolition', 'partial', 'r', -1, 'bathroom,kitchen,floor', '부분철거', '구축 아파트 리모델링 중 철거/폐기물 정리 공정만 견적 단계(욕실·주방·마루 등 철거, 욕실 덧방이라 올철거 아님, 거실 등박스 철거는 목공사 별도), 폐기물 정리 포함 · 부가세 별도 금액(공급가), 견적 단계 금액(정산 아님), 전체철거 단가와 비교 금지', ''],
  'X204-002': ['demolition', 'partial', 'r', -1, 'sink,molding,window,floor', '부분철거', '구축 아파트 부분 리모델링 견적 중 철거 관련 합계 견적 단계(싱크 상판·몰딩·걸레받이·거실 분합창 철거+강마루 기계식 철거+공과잡비, 욕실·주방 전체 철거 없음), 공과잡비에 폐기물 처리·현장유지비 혼합(순수 폐기물비 분리 불가) · 부가세 별도 금액(공급가), 견적 단계 금액(정산 아님), 전체철거 단가와 비교 금지', ''],
  'X204-003': ['demolition', 'partial', 'r', -1, 'floor', '부분철거', '아파트 리모델링 견적 중 바닥 부분철거만 견적 단계(기존 마루 철거·바닥 샌딩 실측 15평, 분양 33평 아님, 신규 강마루 시공 별도, 같은 현장 욕실 행과 클러스터), 폐기물 처리 포함 여부 미명시 · 부가세 별도 금액(공급가), 견적 단계 금액(정산 아님), 전체철거 단가와 비교 금지', 'pc:서울 강북구:33py'],
  'X205-001': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor,window,lighting,builtin,furniture', '전체 인테리어', '아파트 전체 리모델링 영수증 항목합 약6,500만(철거·설비·전기조명·창호·목공·마루장판·타일·욕실·필름·도장·도배·가구·기타, 맞춤 수납·아트월·히든도어·욕실2 포함), 항목 전부 약 표기라 총액만 사용·공정별 단가 비교 금지, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', ''],
  'X205-002': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor,window,lighting,builtin,partition', '전체 인테리어', '아파트 전체 리모델링 영수증 항목합 약8,260만(철거·설비·창호 부분 수준·전기조명·목공·타일·욕실·필름·도장·마루장판·도배·가구·공과잡비·일반관리), 항목 전부 약 표기라 총액만 사용·공정별 단가 비교 금지, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', ''],
  'X205-003': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor,window,lighting,builtin,shoecabinet', '전체 인테리어', '아파트 리모델링 영수증 항목합 약3,840만(철거·설비·전기조명·창호 부분 수준·목공·마루장판·타일·욕실·필름·도배·가구·기타, 기존 신발장 필름 재사용), 항목 전부 약 표기라 총액만 사용·공정별 단가 비교 금지, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', ''],
};
for (const n of [204, 205]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    if (!['A', 'B'].includes(c.grade)) { drop('C/D등급'); continue; }
    const spec = EMBED_204_205[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster] = spec;
    const region = /미표기/.test(c.region) ? ''
      : c.region.split(/\s+/).filter((t) => !/(동|읍|면|리)$/.test(t) || /(시|군|구)$/.test(t)).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, tri(c.waste_included), subsidy, 1, tags,
      `${region ? `${region} ` : ''}${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra206·207 (2026-12-22 임베딩) — 축약 형식 B 13건(철거줄 5+인테리어 8).
// extra206 C등급 1건(X206-006)은 임베딩 제외(C/D등급으로 계수). 전부 오늘의집
// 영수증(VAT 미포함)이라 공급가 그대로(÷1.1 환산 없음), 폐기물 전부 미명시라
// null→-1, 지원금 언급 없음 -1. extra206 철거줄은 전체 리모델링 선행 철거
// 공정 분리이나 세부 범위(욕실·주방·마루 포함 여부)가 미명시라 전체철거로
// 단정하지 않고 부분철거로 넣는다(X204-001/002·X162·X194-001과 동일 기준,
// 전체철거 단가와 비교 금지). extra207은 영수증 항목합 약 금액이라 총액만
// 쓰고 공정별 단가 비교 금지라고 명시한다.
// 같은 현장 2쌍(X206-002+X207-001 성남 37평, X206-003+X207-002 구로 41평)은
// 철거줄과 전체 총액을 둘 다 임베딩하되 같은 클러스터로 묶는다. 근거: 기존
// 풀도 한 현장 공종 분리 행은 지우지 않고 클러스터로 묶어 유지한다(집지니
// X-025 철거+X4-007~011 공종 행, 라운드34 — 공종이 겹치지 않으면 금액 이중
// 계상이 아니라는 판단). 여기도 공종이 달라(demolition/combined) 매칭은
// 공종별로만 뽑히고(reference.js poolRanked·comparable 공종 필터+클러스터
// 중복 제거), replay는 combined가 구성미기록으로 제외돼 철거줄만 측정되므로
// 같은 표본이 한 지표에 두 번 들어가지 않는다. 클러스터가 replay fold도
// 같은 fold로 묶는다(clusterFoldOf). 같은 현장 중복 기록(같은 공종·범위)
// 하나만 남기는 관행(X158/169/196/203 제외)과는 다른 경우다.
// 같은 현장 범위미기록 중복 없음 확인(지역·평수·금액 일치 DB행 없음).
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터]
const EMBED_206_207 = {
  'X206-001': ['demolition', 'partial', 'r', -1, 'bathroom,kitchen,window', '부분철거', '아파트 전체 리모델링 영수증 중 철거 공정만 약290만 분리(창호 교체·욕실2·주방 전체 교체 동반, 철거 세부 범위 미명시라 부분철거로 기록), 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 전체철거 단가와 비교 금지', ''],
  'X206-002': ['demolition', 'partial', 'r', -1, 'bathroom', '부분철거', '아파트 리모델링 영수증 중 철거 공정만 약400만 분리(안방 욕실 전체 철거 명시, 창호 약750만 별도 항목이라 포함 여부 미확인, 같은 현장 전체 총액 행에 포함된 철거 줄이라 클러스터로 묶음), 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 전체철거 단가와 비교 금지', 'oh:경기 성남시:2026-11-37py'],
  'X206-003': ['demolition', 'partial', 'r', -1, 'bathroom,bathtub,ceiling,molding', '부분철거', '아파트 리모델링 영수증 중 철거 공정만 약350만 분리(안방·아이방 전체 철거, 우물천장·몰딩·욕조 철거 동반 추정, 발코니 확장·창호 별도 항목, 같은 현장 전체 총액 행에 포함된 철거 줄이라 클러스터로 묶음), 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 전체철거 단가와 비교 금지', 'oh:서울 구로구:2026-12-41py'],
  'X206-004': ['demolition', 'partial', 'r', -1, '', '부분철거', '아파트 리모델링 영수증 중 철거 공정만 약960만 분리(평당 약19.6만으로 동채널 대비 고액이라 범위·항목 배분 차이 가능성 있음, 철거 세부 항목 미명시, 공조/확장/설비 약1,000만 별도), 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 전체철거 단가와 비교 금지', ''],
  'X206-005': ['demolition', 'partial', 'r', -1, 'kitchen,bathroom,floor', '부분철거', '아파트 리모델링 영수증 중 철거 공정만 약1,300만 분리(평당 약22만 대형·고급 마감 현장, 주방 가구 전체 철거·욕실3·거실 대리석 바닥 교체 동반, 철거 세부 항목표 없음, 공통 가설·보양 약300만 별도), 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 전체철거 단가와 비교 금지', ''],
  'X207-001': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor,window,lighting,builtin,furniture', '전체 인테리어', '아파트 전체 리모델링 영수증 항목합 약6,890만(철거·설비·전기조명·창호·목공·마루장판·타일·욕실·필름·도장·도배·가구·기타, 시스템에어컨 단내림·실링팬·붙박이장 포함, 기기비 포함 여부 분리 확인 불가, 철거 줄은 별도 행 분리·클러스터), 항목 전부 약 표기라 총액만 사용·공정별 단가 비교 금지, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:경기 성남시:2026-11-37py'],
  'X207-002': ['combined', 'full', 'r', -1, 'bathroom,wallpaper,floor,window,lighting,tile,aircon', '전체 인테리어', '아파트 전체 리모델링 영수증 항목합 약8,450만(철거·설비·창호·목공·타일·도배·욕실·전기조명·바닥·공과잡비·현장관리비·기업이윤·시스템에어컨980 포함, 발코니 확장·전체 창호 교체, 가구 항목 부재로 가구비 포함 위치 미확인, 철거 줄은 별도 행 분리·클러스터), 항목 전부 약 표기라 총액만 사용·공정별 단가 비교 금지, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:서울 구로구:2026-12-41py'],
  'X207-003': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor,window,lighting,builtin,furniture', '전체 인테리어', '아파트 전체 리모델링 영수증 항목합 약8,890만(철거·설비·전기조명·창호·목공·마루장판·타일·욕실·필름·도장·도배·가구·기타1,600 구성 미명시, 거실·아이방 확장+단열, 주방 구조변경, 시스템에어컨 단내림), 항목 전부 약 표기라 총액만 사용·공정별 단가 비교 금지, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:경기 용인시:2026-12-39py'],
  'X207-004': ['combined', 'full', 'r', -1, 'bathroom,wallpaper,floor,window,lighting,tile', '전체 인테리어', '아파트 전체 리모델링 영수증 항목합 약4,270만(철거·설비·창호·목공·타일·도배·욕실·전기조명·바닥·기타, 우물천장 철거·발코니 확장·욕실2, 가구 항목 부재로 가구비 포함 위치 미확인), 항목 전부 약 표기라 총액만 사용·공정별 단가 비교 금지, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', ''],
  'X207-005': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor,window,lighting,builtin,furniture,door', '전체 인테리어', '아파트 전체 리모델링 영수증 항목합 약10,730만(철거·설비1,800·전기조명·창호·목공·마루장판·타일·욕실·도배·가구·기타2,400 구성 미명시, 천장 뼈대 교체·천고 상향, 바닥 타일 철거 후 난방 재시공, 안방 벽·중문 철거), 항목 전부 약 표기라 총액만 사용·공정별 단가 비교 금지, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', ''],
  'X207-006': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor,window,lighting,builtin,furniture,partition', '전체 인테리어', '아파트 전체 리모델링 영수증 항목합 약12,720만(철거·설비·전기조명·창호·목공·마루장판·타일·욕실·필름·도배·가구·기타, 거실·주방 통유리 창호, 주방 벽 철거·다이닝 전환, 입구방 비내력벽 철거 팬트리 신설), 항목 전부 약 표기라 총액만 사용·공정별 단가 비교 금지, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:경기 성남시:2026-12-58py'],
  'X207-007': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor,window,lighting,builtin,furniture', '전체 인테리어', '아파트 전체 리모델링 영수증 항목합 약8,190만(철거·설비·전기조명·창호·목공·마루장판·타일·욕실·필름·도배·가구·기타, 주방·입구방 발코니 확장, 욕실2 타일 전체 철거+방수, 맞춤 가구), 항목 전부 약 표기라 총액만 사용·공정별 단가 비교 금지, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', ''],
  'X207-008': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor,window,lighting,builtin,furniture', '전체 인테리어', '아파트 전체 리모델링 영수증 항목합 약6,310만(철거·설비·창호·전기조명·목공·타일·욕실·마루장판·도배·가구·마감·공과잡비570·일반관리850으로 간접비 비중 높음, 30년+ 구축 복도식, 거실 확장, 아일랜드 주방 구조변경, 욕실1), 항목 전부 약 표기라 총액만 사용·공정별 단가 비교 금지, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:서울 강남구:2026-11-24py'],
};
for (const n of [206, 207]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    if (!['A', 'B'].includes(c.grade)) { drop('C/D등급'); continue; }
    const spec = EMBED_206_207[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster] = spec;
    const region = /미표기/.test(c.region) ? ''
      : c.region.split(/\s+/).filter((t) => !/(동|읍|면|리)$/.test(t) || /(시|군|구)$/.test(t)).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, tri(c.waste_included), subsidy, 1, tags,
      `${region ? `${region} ` : ''}${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra208·209 (2026-12-22 임베딩) — 축약 형식 B 15건(철거줄 8+인테리어 7).
// 전부 오늘의집 영수증(VAT 미포함)이라 공급가 그대로(÷1.1 환산 없음), 폐기물
// 전부 미명시라 null→-1, 지원금 언급 없음 -1. extra208 철거줄은 전체
// 리모델링 선행 철거 공정 분리이나 세부 범위(욕실·주방·마루 포함 여부)가
// 미명시라 전체철거로 단정하지 않고 부분철거로 넣는다(X206·207과 동일 기준,
// 전체철거 단가와 비교 금지). extra209는 영수증 항목합 약 금액이라 총액만
// 쓰고 공정별 단가 비교 금지라고 명시한다.
// 같은 현장 3쌍(마들대림 X208-003+X209-001 서울 노원구 33평, 등촌보람
// X208-006+X209-004 서울 강서구 31평, 공덕래미안 X208-008+X209-005 서울
// 마포구 34평)은 철거줄과 전체 총액을 둘 다 임베딩하되 같은 클러스터로
// 묶는다. 근거: 111차 extra206·207 전례와 동일 — 한 현장 공종 분리 행은
// 지우지 않고 클러스터로 묶어 유지한다(집지니 X-025 철거+X4-007~011 공종
// 행, 라운드34 — 공종이 겹치지 않으면 금액 이중 계상이 아니라는 판단).
// 여기도 공종이 달라(demolition/combined) 매칭은 공종별로만 뽑히고
// (reference.js poolRanked·comparable 공종 필터+클러스터 중복 제거),
// replay는 combined가 구성미기록으로 제외돼 철거줄만 측정되므로 같은
// 표본이 한 지표에 두 번 들어가지 않는다. 클러스터가 replay fold도 같은
// fold로 묶는다(clusterFoldOf). 같은 현장 중복 기록(같은 공종·범위)
// 하나만 남기는 관행(X158/169/196/203 제외)과는 다른 경우다.
// 같은 현장 범위미기록 중복 없음 확인(지역·평수·금액 일치 DB행 없음).
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터]
const EMBED_208_209 = {
  'X208-001': ['demolition', 'partial', 'r', -1, 'bathroom,tile,kitchen', '부분철거', '아파트 전체 인테리어 영수증 중 철거 공정만 약490만 분리(공용·안방 욕실 타일·도기 철거, 주방 입구 아치·가스배관 철거, 거실 발코니 확장 동반, 샷시 전체 교체는 창호 약1,300만 별도 항목이라 창호 철거 포함 여부 미확인), 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 전체철거 단가와 비교 금지', ''],
  'X208-002': ['demolition', 'partial', 'r', -1, 'furniture,door,molding', '부분철거', '아파트 전체 리모델링 영수증 중 철거 공정만 약520만 분리(기존 가구와 마감재 전체 철거 명시, 주방 발코니 확장·보조주방 신설 동반, 영수증에 창호 항목이 없어 창호 철거 포함 여부 미확인), 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 전체철거 단가와 비교 금지', ''],
  'X208-003': ['demolition', 'partial', 'r', -1, 'kitchen', '부분철거', '아파트 리모델링 영수증 중 철거 공정만 약460만 분리(거실 발코니 확장, 주방 상부장 제거·구조 정리, 안방 세면 공간 신설 동반, 철거 세부 항목표 없음, 창호 약630만 별도 항목이라 창호 철거 포함 여부 미확인, 같은 현장 전체 총액 행에 포함된 철거 줄이라 클러스터로 묶음), 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 전체철거 단가와 비교 금지', 'oh:서울 노원구:2026-12-33py'],
  'X208-004': ['demolition', 'partial', 'r', -1, 'bathroom,door', '부분철거', '아파트 하이엔드 전체 리모델링 영수증 중 철거 공정만 약810만 분리(평당 약24.5만으로 동채널 대비 고액이라 범위·항목 배분 차이 가능성 있음, 공통 가설공사 약630만·창호 약1,200만 별도 항목, 철거 세부 항목표 없음), 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 전체철거 단가와 비교 금지', ''],
  'X208-005': ['demolition', 'partial', 'r', -1, 'kitchen,builtin', '부분철거', '아파트 리모델링 영수증 중 철거 공정만 약630만 분리(작은방 베란다 확장·날개벽 활용, 드레스룸·주방 구조 재구성 동반, 철거 세부 항목표 없음, 창호 약1,400만 별도 항목이라 창호 철거 포함 여부 미확인), 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 전체철거 단가와 비교 금지', ''],
  'X208-006': ['demolition', 'partial', 'r', -1, 'bathroom', '부분철거', '아파트 리모델링 영수증 중 철거 공정만 약450만 분리(거실·주방 베란다 확장 동반, 욕실 2곳 재시공, 철거 세부 항목표 없음, 창호 약1,200만 별도 항목이라 창호 철거 포함 여부 미확인, 같은 현장 전체 총액 행에 포함된 철거 줄이라 클러스터로 묶음), 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 전체철거 단가와 비교 금지', 'oh:서울 강서구:2026-11-31py'],
  'X208-007': ['demolition', 'partial', 'r', -1, 'kitchen,bathroom', '부분철거', '아파트 리모델링 영수증 중 철거 공정만 약350만 분리(거실 발코니 확장, 주방 아일랜드 신설, 욕실 2곳 재시공 동반, 철거 세부 항목표 없음, 창호 약410만 별도 항목이라 창호 철거 포함 여부 미확인), 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 전체철거 단가와 비교 금지', ''],
  'X208-008': ['demolition', 'partial', 'r', -1, 'builtin,kitchen,door', '부분철거', '아파트 리모델링 영수증 중 철거 공정만 약370만 분리(현관 팬트리장 철거, 주방 대면형 구조 변경, 안방 방문 위치 변경·드레스룸 신설 동반, 영수증에 창호 항목이 없어 창호 철거 포함 여부 미확인, 같은 현장 전체 총액 행에 포함된 철거 줄이라 클러스터로 묶음), 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 전체철거 단가와 비교 금지', 'oh:서울 마포구:2026-11-34py'],
  'X209-001': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor,window,lighting,builtin,furniture,aircon', '전체 인테리어', '아파트 전체 리모델링 영수증 항목합 약10,530만(철거·설비970·창호·전기조명·목공1,800·타일·욕실·필름·도장·마루장판·도배·가구2,100·마감·공과잡비·일반관리1,700 구성 미명시, 발코니 확장, 시스템에어컨 단내림, 침실 세면공간 신설, 철거 줄은 별도 행 분리·클러스터), 항목 전부 약 표기라 총액만 사용·공정별 단가 비교 금지, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:서울 노원구:2026-12-33py'],
  'X209-002': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor,lighting,furniture,tile', '전체 인테리어', '아파트 전체 리모델링 영수증 항목합 약14,350만(철거1,000·설비2,000·전기조명·목공1,800·마루장판·타일1,100·욕실·필름·도장·도배·가구1,800·마감·공과잡비·일반관리2,400 구성 미명시, 창호 항목 부재로 창호 교체 포함 여부 미확인이라 총액 비교 주의, 대면형 아일랜드·드레스룸 철거 침실 확장·욕실2), 항목 전부 약 표기라 총액만 사용·공정별 단가 비교 금지, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', ''],
  'X209-003': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor,window,lighting,builtin,furniture,aircon', '전체 인테리어', '아파트 전체 리모델링 영수증 항목합 약7,680만(철거·창호1,400·설비·전기·목공1,400·욕실880·타일·도장·필름·바닥재·도배·가구·조명·기타790 구성 미명시·공과잡비, 전체 철거 후 재구성, 시스템에어컨 매립, 욕실2 대형타일, 드레스룸 신설), 항목 전부 약 표기라 총액만 사용·공정별 단가 비교 금지, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:서울 양천구:2026-08-28py'],
  'X209-004': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor,window,lighting,builtin,furniture', '전체 인테리어', '아파트 전체 리모델링 영수증 항목합 약7,070만(철거·설비·전기조명·창호1,200·목공·마루장판·타일·욕실·필름·도장·도배·가구·기타900 구성 미명시, 거실·주방 베란다 확장, 욕실2, 붙박이장·파우더룸, 철거 줄은 별도 행 분리·클러스터), 항목 전부 약 표기라 총액만 사용·공정별 단가 비교 금지, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:서울 강서구:2026-11-31py'],
  'X209-005': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor,lighting,builtin,furniture,door', '전체 인테리어', '아파트 전체 리모델링 영수증 항목합 약8,140만(철거·설비·전기조명·목공1,400·마루장판·타일·욕실·필름·도배·가구1,400·마감·공과잡비·일반관리1,300, 창호·도장 항목 부재로 해당 공정 포함 여부 미확인이라 총액 비교 주의, 대면형 아일랜드 구조변경, 현관 팬트리 철거, 복도형 드레스룸 신설, 철거 줄은 별도 행 분리·클러스터), 항목 전부 약 표기라 총액만 사용·공정별 단가 비교 금지, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:서울 마포구:2026-11-34py'],
  'X209-006': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor,window,lighting,builtin,furniture', '전체 인테리어', '아파트 전체 리모델링 영수증 항목합 약14,610만(철거930·설비·창호60 부분 수준·전기조명·목공3,000·타일·욕실·필름·도장·마루장판·도배·가구3,000·마감·공과잡비·일반관리2,300, 대형 아일랜드 주방, 안방 드레스룸 전환, 욕실2), 항목 전부 약 표기라 총액만 사용·공정별 단가 비교 금지, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', ''],
  'X209-007': ['combined', 'full', 'r', -1, 'bathroom,kitchen,wallpaper,floor,window,lighting,builtin,furniture', '전체 인테리어', '아파트 전체 리모델링 영수증 항목합 약24,930만(철거1,400·설비3,800·전기조명1,600·창호1,700·목공3,700·마루장판1,100·타일1,000·욕실1,100·필름·도배·가구2,700·마감·공과잡비1,400·일반관리4,300으로 설비·간접비 비중 높음, 도장 항목 부재, 주방 발코니 확장·보조주방, 대형 아일랜드, 거실 단올림, 욕실2), 항목 전부 약 표기라 총액만 사용·공정별 단가 비교 금지, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', ''],
};
for (const n of [208, 209]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    if (!['A', 'B'].includes(c.grade)) { drop('C/D등급'); continue; }
    const spec = EMBED_208_209[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster] = spec;
    const region = /미표기/.test(c.region) ? ''
      : c.region.split(/\s+/).filter((t) => !/(동|읍|면|리)$/.test(t) || /(시|군|구)$/.test(t)).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, tri(c.waste_included), subsidy, 1, tags,
      `${region ? `${region} ` : ''}${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra210·211 (2026-12-22 임베딩) — 축약 형식 B 15건(철거·원복 3+도배·장판 6+욕실 6).
// 자격 전환 수집분: combined 항목합 행 대신 공종 항목 분리행으로 넣는다.
// extra211 도배·장판행은 wallpaper/finish(도배+마루/장판 합산액), 욕실행은
// bathroom/remodel(욕실 항목액, 칸수는 요약에 명시)이라 둘 다 replay 대표
// 표본에 들어간다. 욕실 6건 전부 타일이 별도 항목이라 욕실 타일 시공비
// 포함 여부 미확인 — 욕실 전체공사비로 단정하지 않는다고 요약에 유지한다.
// 부가세 포함은 X211-009~012(상계·미아)만이라 그 4건만 ÷1.1 환산하고,
// VAT 미포함·별도·미표기(X210-001)는 환산 없음. 폐기물은 X210-001만
// 포함 명시(1), 나머지는 미명시 null→-1. 지원금 언급 없음 전부 -1.
// X210-001 원복은 폐기물 처리까지 포함 명시를 요약에 남긴다.
// X210-002 다산 43평 철거줄은 전체철거(full)로 분류한다. 근거: 원문
// '전체 공사로 진행' + 도어·문틀·몰딩·걸레받이 모두 교체, 아트월·주방
// 벽면 타일 모두 철거, 거실 옆방 철거 확장, 신발장·행거 철거, 안방 욕실
// 레이아웃 변경, 벽지·바닥재 전면 교체 동반으로 세부 나열이 마감 전반에
// 걸친다(X206·208의 세부 미명시 철거줄을 부분철거로 둔 기준과 다름).
// 한계: '전체 마감 철거' 직접 문구 없음, 창호는 필름 마감이라 창호 철거
// 없음, 천장 철거 여부 미명시 — 요약에 근거와 한계를 함께 남긴다.
// X210-003은 재사용 항목이 명시된 부분철거라 partial 유지(대표 표본 제외).
// 같은 현장 클러스터: 다산 X210-002+X211-001/002(철거·도배장판·욕실 3행),
// 송도 X211-003/004, 동탄 005/006, 의정부 007/008, 상계 009/010,
// 미아 011/012 — 공종이 겹치지 않아 금액 이중 계상이 아니고(라운드34·
// extra206·207 전례), 클러스터가 매칭 중복과 replay fold를 함께 묶는다.
// 같은 현장 범위미기록 중복 없음 확인(지역·평수·금액 일치 DB행 없음).
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터]
const EMBED_210_211 = {
  'X210-001': ['demolition', 'restore', 'c', -1, 'ceiling,lighting,floor,partition', '원상복구', '소형 카페 폐업 원상복구 철거 약130만 후기 정산(천장 마감재·조명·벽체·바닥 데코타일·주방 철거, 건물주 원상복구 조항 이행), 철거 후 잔재 정리 및 폐기물 처리까지 모두 포함 명시, 지원금 언급 없음 · 부가세 미표기 금액(환산 없음)', ''],
  'X210-002': ['demolition', 'full', 'r', -1, 'door,molding,tile,shoecabinet,builtin,bathroom,wallpaper,floor', '전체철거', '아파트 전체 리모델링 영수증 중 철거 공정 약700만 분리(전체 공사 진행 명시, 도어·문틀·몰딩·걸레받이 모두 교체, 아트월·주방 벽면 타일 모두 철거, 거실 옆방 철거 확장, 신발장·시스템 행거 철거, 안방 욕실 레이아웃 변경, 벽지·바닥재 전면 교체 동반이라 전체철거로 분류. 한계: 전체 마감 철거 직접 문구 없음, 창호는 필름 마감이라 창호 철거 없음, 천장 철거 여부 미명시), 같은 현장 도배·장판/욕실 행과 클러스터, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:경기 남양주시:2026-12-43py'],
  'X210-003': ['demolition', 'partial', 'r', -1, 'tile,floor,bathroom,bathtub,door', '부분철거', '아파트 부분철거 영수증 철거 줄 약400만 분리(현관·주방 타일 전면 철거, 거실 바닥재·석재 아트월 철거, 우물천장 평천장 변경, 욕실2 타일 전면 교체+벽걸이 세면대·욕조 철거, 팬트리 중문 철거, 붙박이장·팬트리장·드레스룸 거울·도어 필름 재사용이라 부분철거), 폐기물 처리 포함 여부 미명시 · VAT 별도 금액(공급가, 환산 없음), 전체철거 단가와 비교 금지', ''],
  'X211-001': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약10,220만 중 도배 약510만+마루/장판 약540만 합산 약1,050만 분리(전체 공사비 아님, 벽지 LX 디아망·구정마루 강마루, 기존 벽지·바닥 철거 포함 여부 미명시, 같은 현장 철거/욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:경기 남양주시:2026-12-43py'],
  'X211-002': ['bathroom', 'remodel', 'r', -1, 'bathroom,bathtub', '욕실', '아파트 리모델링 영수증 항목합 약10,220만 중 욕실 약530만 분리(전체 공사비 아님, 거실욕실+안방욕실 2곳, 안방 레이아웃 변경·욕조. 주의: 타일 약720만이 별도 항목이라 욕실 타일 시공비 포함 여부 미확인 — 욕실 전체공사비로 단정 금지, 같은 현장 철거/도배·장판 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:경기 남양주시:2026-12-43py'],
  'X211-003': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약7,550만 중 도배 약490만+마루/장판 약390만 합산 약880만 분리(전체 공사비 아님, 도배·바닥재 종류 미명시, 주방 구조변경 동반, 기존 벽지·바닥 철거 포함 여부 미명시, 같은 현장 욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:인천 송도:2026-12-35py'],
  'X211-004': ['bathroom', 'remodel', 'r', -1, 'bathroom,bathtub', '욕실', '아파트 리모델링 영수증 항목합 약7,550만 중 욕실 약360만 분리(전체 공사비 아님, 공용욕실+안방욕실 2곳, 이동식 욕조. 주의: 타일 약570만이 별도 항목이라 욕실 타일 시공비 포함 여부 미확인 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:인천 송도:2026-12-35py'],
  'X211-005': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 부분 리모델링 영수증 항목합 약2,500만 중 도배 약270만+마루/장판 약370만 합산 약640만 분리(전체 공사비 아님, 회벽 느낌 화이트 벽지·650각 광폭 강마루, 기존 주방가구·신발장 필름 리폼 유지라 도배·바닥이 전 공간 범위인지 확정 불가, 기존 벽지·바닥 철거 포함 여부 미명시, 같은 현장 욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:경기 화성시:2026-11-36py'],
  'X211-006': ['bathroom', 'remodel', 'r', -1, 'bathroom,bathtub', '욕실', '아파트 부분 리모델링 영수증 항목합 약2,500만 중 욕실 약200만 분리(전체 공사비 아님, 거실욕실 1곳만 새로 시공·욕조, 안방욕실 공사 없음. 주의: 타일 약390만이 별도 항목이라 욕실 타일 시공비 포함 여부 미확인 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:경기 화성시:2026-11-36py'],
  'X211-007': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '주택 리모델링 영수증 항목합 약12,030만 중 도배 약440만+마루/장판 약340만 합산 약780만 분리(전체 공사비 아님, 패브릭벽지, 바닥재 종류 미명시, 방 가벽 철거 주방 확장 동반, 기존 벽지·바닥 철거 포함 여부 미명시, 같은 현장 욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:경기 의정부시:2026-11-27py'],
  'X211-008': ['bathroom', 'remodel', 'r', -1, 'bathroom', '욕실', '주택 리모델링 영수증 항목합 약12,030만 중 욕실 약210만 분리(전체 공사비 아님, 욕실 본문 1곳만 서술·칸수 명시 없음. 주의: 타일 약620만이 별도 항목이라 욕실 타일 시공비 포함 여부 미확인 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:경기 의정부시:2026-11-27py'],
  'X211-009': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '구축 아파트 리모델링 영수증 항목합 약8,200만 중 도배 약380만+마루/장판 약200만 합산 약580만 분리(전체 공사비 아님, 도배·바닥재 종류 미명시, 거실 확장 동반, 기존 벽지·바닥 철거 포함 여부 미명시, 같은 현장 욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · 부가세 포함 금액을 공급가로 환산', 'oh:서울 노원구:2026-11-22py'],
  'X211-010': ['bathroom', 'remodel', 'r', -1, 'bathroom', '욕실', '구축 아파트 리모델링 영수증 항목합 약8,200만 중 욕실 약160만 분리(전체 공사비 아님, 욕실 1곳, 유리파티션·젠다이. 주의: 타일 약630만이 별도 항목이라 욕실 타일 시공비 포함 여부 미확인 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · 부가세 포함 금액을 공급가로 환산', 'oh:서울 노원구:2026-11-22py'],
  'X211-011': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약15,780만 중 도배 약820만+마루/장판 약730만 합산 약1,550만 분리(전체 공사비 아님, 도배·바닥재 종류 미명시, 발코니 확장·웨인스코팅 목공 동반, 기존 벽지·바닥 철거 포함 여부 미명시, 같은 현장 욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · 부가세 포함 금액을 공급가로 환산', 'oh:서울 강북구:2026-12-43py'],
  'X211-012': ['bathroom', 'remodel', 'r', -1, 'bathroom,bathtub', '욕실', '아파트 리모델링 영수증 항목합 약15,780만 중 욕실 약530만 분리(전체 공사비 아님, 공용욕실+침실욕실 2곳, 욕조. 주의: 타일 약1,000만이 별도 항목이라 욕실 타일 시공비 포함 여부 미확인 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · 부가세 포함 금액을 공급가로 환산', 'oh:서울 강북구:2026-12-43py'],
};
for (const n of [210, 211]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    if (!['A', 'B'].includes(c.grade)) { drop('C/D등급'); continue; }
    const spec = EMBED_210_211[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster] = spec;
    const region = /미표기/.test(c.region) ? ''
      : c.region.split(/\s+/).filter((t) => !/(동|읍|면|리)$/.test(t) || /(시|군|구)$/.test(t)).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, tri(c.waste_included), subsidy, 1, tags,
      `${region ? `${region} ` : ''}${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra212·213 (2026-12-22 임베딩) — 축약 형식 B 16건 중 기존 풀 중복 1건
// 제외 15건(철거줄 3+도배·장판 4+욕실 3+창호 3+주방 1+바닥 단독 1).
// X212-004(구로 사무실 38평 원복 부분공정 88만)는 기존 범위확인 행
// X179-001과 같은 현장(에이스하이엔드타워2차·38평·88만·데코타일 본드
// 샌딩+혼합 폐기물 반출 일치)이라 이중 임베딩하지 않는다(X158/169/196/203과
// 동일 처리, 범위확인 행만 남김). 수집 파일 note의 '현장 상이' 기록과 달리
// 지역·평수·금액·범위가 전부 일치해 중복으로 판단한다.
// X212-001 성남 47평 철거 약950만은 부분철거(partial)로 분류한다. 근거:
// 안방·안방욕실 '전체 철거' 문구와 창호·도배·마루·가구·욕실·타일 전 공간
// 마감 전면 교체가 동반돼 전체 범위에 가깝다. 한계: 세대 전체 마감 철거라는
// 직접 문구가 없고 전체 철거 문구가 안방·안방욕실에 한정되며, 천장·문·몰딩
// 등 철거 세부 항목표가 없다 — 세부 나열이 마감 전반에 걸친 X210-002(full)와
// 달리 세부 미명시 철거줄을 부분철거로 둔 X206·208 기준을 따른다. 요약에
// 근거와 한계를 함께 남기고 전체철거 단가와 비교 금지라고 명시한다.
// X212-002·003은 유지 항목이 명시된 부분철거라 partial(대표 표본 제외).
// extra213은 구성기록 분리행: 도배·장판행은 wallpaper/finish(합산액),
// 욕실행은 bathroom/remodel(칸수 요약 명시), 창호행은 window(개소 미명시라
// replay 규모변수부재 제외), 주방행은 kitchen/remodel, 바닥 단독행은
// wallpaper/finish 마루만(floorOnly로 읽히게 요약에 벽지 금액을 적지 않음).
// 욕실 3건 전부 타일이 별도 항목이라 욕실 타일 시공비 포함 여부 미확인 —
// 욕실 전체공사비로 단정하지 않는다고 요약에 유지한다. 창호 3건은 개소·전체
// 교체 여부 미명시라 전체 창호 교체비로 단정 금지라고 명시한다. 주방행은
// 주방 벽타일이 타일 항목에 혼합돼 미포함이라고 명시한다.
// 부가세 포함은 X213-003~008(이촌·일산 영수증)만이라 그 6건만 ÷1.1 환산하고,
// VAT 미포함(X212-001~003)·별도(X213-011·012)·미표기(나머지)는 환산 없음.
// 폐기물은 X213-009~012만 별도 항목 명시라 0, 나머지는 미명시 null→-1.
// 지원금 언급 없음 전부 -1. 단계: extra212·X213-001~008은 영수증 항목 분리,
// X213-009·010은 반셀프 실지출, X213-011·012는 2023년 공정별 견적 단계라
// 요약에 명시하고 항목합(composition_total)도 함께 남긴다.
// 같은 현장 클러스터: 김포 X213-001/002, 이촌 003~005, 일산 006~008,
// 전용17평 009/010, ruon 011/012(+기존 X2-L18 철거줄) — 공종이 겹치지 않아
// 금액 이중 계상이 아니고(라운드34·extra206·207 전례), 클러스터가 매칭
// 중복과 replay fold를 함께 묶는다. 나머지 같은 현장 범위미기록 중복 없음 확인.
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터]
const EMBED_212_213 = {
  'X212-001': ['demolition', 'partial', 'r', -1, 'bathroom,window,tile,floor', '부분철거', '아파트 리모델링 영수증 중 철거 공정 약950만 분리(안방·안방욕실 전체 철거 문구+창호·도배·마루·가구·욕실·타일 전 공간 마감 전면 교체 동반이라 전체 범위에 가까우나, 세대 전체 마감 철거 직접 문구가 없고 전체 철거 문구가 안방·안방욕실에 한정되며 천장·문·몰딩 등 철거 세부 항목표가 없어 부분철거로 기록 — 전체철거 확정 아님), 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 전체철거 단가와 비교 금지', ''],
  'X212-002': ['demolition', 'partial', 'r', -1, 'builtin,bathroom,kitchen,window', '부분철거', '아파트 부분철거 영수증 철거 줄 약870만 분리(현관 확장, 드레스룸 기존 벽 연장, 거실·주방·욕실2곳·안방 마감 전면 교체 동반, 복도 붙박이장은 철거하지 않고 유지·필름 마감이라 부분철거), 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 전체철거 단가와 비교 금지', ''],
  'X212-003': ['demolition', 'partial', 'r', -1, 'builtin,partition,ceiling,kitchen,bathroom', '부분철거', '아파트 부분철거 영수증 철거 줄 약1,000만 분리(복도 붙박이장 철거 후 홈바, 주방 비내력 벽체 일부·안방 일부 벽체 철거, 거실 우물천장·현관 팬트리장 유지, 창호 약190만으로 창호 전면 교체 아님이라 부분철거), 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 전체철거 단가와 비교 금지', ''],
  'X212-004': ['demolition', 'partial', 'c', -1, 'floor', '부분철거', '사무실 원상복구 부분 공정 총88만(데코타일 본드 샌딩+혼합 폐기물 반출, 원복 전체 아님), 폐기물 처리 포함 명시 · 부가세 미표기 금액(환산 없음)', ''],
  'X213-001': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약12,565만 중 도배 약640만+마루/장판 약690만 합산 약1,330만 분리(전체 공사비 아님, 도배·바닥재 종류 미명시, 기존 벽지·바닥 철거 포함 여부 미명시, 같은 현장 욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미표기 금액(환산 없음)', 'oh:경기 김포시:2026-06-48py'],
  'X213-002': ['bathroom', 'remodel', 'r', -1, 'bathroom,showerbooth', '욕실', '아파트 리모델링 영수증 항목합 약12,565만 중 욕실 약550만 분리(전체 공사비 아님, 공용욕실+안방욕실 2곳, 매립수전·레인샤워. 주의: 타일 약900만이 별도 항목이라 욕실 타일 시공비 포함 여부 미확인 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미표기 금액(환산 없음)', 'oh:경기 김포시:2026-06-48py'],
  'X213-003': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약8,000만 중 도배 약400만+마루/장판 약350만 합산 약750만 분리(전체 공사비 아님, 도배·바닥재 종류 미명시, 기존 벽지·바닥 철거 포함 여부 미명시, 같은 현장 욕실/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · 부가세 포함 금액을 공급가로 환산', 'oh:서울 용산구:2026-12-27py'],
  'X213-004': ['bathroom', 'remodel', 'r', -1, 'bathroom,partition,masonry', '욕실', '아파트 리모델링 영수증 항목합 약8,000만 중 욕실 약650만 분리(전체 공사비 아님, 폭 좁은 욕실 1곳 서술뿐이라 칸수 미명시·확정 불가, 모루유리 파티션·조적벽. 주의: 타일 약500만이 별도 항목이라 욕실 타일 시공비 포함 여부 미확인 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · 부가세 포함 금액을 공급가로 환산', 'oh:서울 용산구:2026-12-27py'],
  'X213-005': ['window', '', 'r', -1, 'window,door', '창호', '아파트 리모델링 영수증 항목합 약8,000만 중 창호 약1,000만 분리(전체 공사비 아님, 거실 베젤리스 샷시·유리난간, 주방 발코니 터닝도어, 창호 개소·전체 교체 여부 미명시라 전체 창호 교체비로 단정 금지, 같은 현장 도배·장판/욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · 부가세 포함 금액을 공급가로 환산', 'oh:서울 용산구:2026-12-27py'],
  'X213-006': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약14,000만 중 도배 약620만+마루/장판 약700만 합산 약1,320만 분리(전체 공사비 아님, 30년 구축·현관 확장·구조변경 동반, 도배·바닥재 종류 미명시, 기존 벽지·바닥 철거 포함 여부 미명시, 같은 현장 욕실/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · 부가세 포함 금액을 공급가로 환산', 'oh:일산:2026-12-48py'],
  'X213-007': ['bathroom', 'remodel', 'r', -1, 'bathroom,bathtub', '욕실', '아파트 리모델링 영수증 항목합 약14,000만 중 욕실 약580만 분리(전체 공사비 아님, 욕조 철거·세면/샤워 재구성 1곳 상세+안방 욕실 언급만이라 공사 칸수 미명시·확정 불가. 주의: 타일 약1,200만이 별도 항목이라 욕실 타일 시공비 포함 여부 미확인 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · 부가세 포함 금액을 공급가로 환산', 'oh:일산:2026-12-48py'],
  'X213-008': ['window', '', 'r', -1, 'window', '창호', '아파트 리모델링 영수증 항목합 약14,000만 중 창호 약1,400만 분리(전체 공사비 아님, 창호 개소·제품·전체 교체 여부 미명시라 전체 창호 교체비로 단정 금지, 같은 현장 도배·장판/욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · 부가세 포함 금액을 공급가로 환산', 'oh:일산:2026-12-48py'],
  'X213-009': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '전용17평 구축 아파트 반셀프 올수리 실지출 항목합 약2,767만 중 도배+마루 합산행 390만 분리(전체 공사비 아님, 원문이 한 줄로 공개해 개별 분리 불가, 구정마루 본오크165, 공급평수·지역 미표기라 평수 기준 주의, 폐기물37 별도 항목이라 공정액에 폐기물 미포함, 같은 현장 창호 행과 클러스터) · VAT 미표기 금액(환산 없음), 반셀프 주의', 'oh:지역미표기:17py'],
  'X213-010': ['window', '', 'r', -1, 'window', '창호', '전용17평 구축 아파트 반셀프 올수리 실지출 항목합 약2,767만 중 샷시 680만 분리(전체 공사비 아님, KCC 로이유리+전체 단열간봉, 개소 미명시라 전체 창호 교체비로 단정 금지, 공급평수·지역 미표기라 평수 기준 주의, 폐기물37 별도 항목이라 공정액에 폐기물 미포함, 같은 현장 도배·장판 행과 클러스터) · VAT 미표기 금액(환산 없음), 반셀프 주의', 'oh:지역미표기:17py'],
  'X213-011': ['kitchen', 'remodel', 'r', -1, 'kitchen,sink', '주방', '아파트 리모델링 공정별 견적 항목합 약3,534만 중 아일랜드 주방 788만 분리(전체 공사비 아님, 인조대리석 상판280 포함, 가구1,108 중 주방788·신발장74 명시로 단독 분리, 주방 벽타일은 타일436에 혼합이라 주방 타일비 미포함, 싱크볼·수전·후드 포함 여부 미명시, 폐기물은 가설154 별도 계상이라 공정액에 미포함, 지역 미표기, 같은 현장 바닥/철거 행과 클러스터) · 부가세 별도 금액(공급가), 2023년 견적 단계 금액(정산 아님)', 'oh:지역미표기:2023-34py'],
  'X213-012': ['wallpaper', 'finish', 'r', -1, 'floor', '마루', '아파트 리모델링 공정별 견적 항목합 약3,534만 중 마루 398만 분리(전체 공사비 아님, 강마루 27평 시공·평당 약14만, 바닥 단독행, 폐기물은 가설154 별도 계상이라 공정액에 미포함, 지역 미표기, 같은 현장 주방/철거 행과 클러스터) · 부가세 별도 금액(공급가), 2023년 견적 단계 금액(정산 아님)', 'oh:지역미표기:2023-34py'],
};
for (const n of [212, 213]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    if (!['A', 'B'].includes(c.grade)) { drop('C/D등급'); continue; }
    if (c.id === 'X212-004') { drop('기존 풀과 같은 현장 중복'); continue; }
    const spec = EMBED_212_213[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster] = spec;
    const region = /미표기/.test(c.region) ? ''
      : c.region.startsWith('일산') ? '일산'
        : c.region.split(/\s+/).filter((t) => !/(동|읍|면|리)$/.test(t) || /(시|군|구)$/.test(t)).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, tri(c.waste_included), subsidy, 1, tags,
      `${region ? `${region} ` : ''}${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra214·215 (2026-12-23 임베딩) — 축약 형식 B 21건 중 기존 풀 중복 2건
// 제외 19건(철거줄 2+도배·장판 6+욕실 6+창호 3+주방 2). 수집 축이 URL
// 중복 대조를 하지 않아 기존 extra 전체 URL·현장 대조를 수행했다:
// X214-001(강동 34평 철거 520만)은 X208-002와 같은 현장·같은 철거줄이라
// 제외한다(기존 행은 창호 철거 미확인 근거로 부분철거 유지 — 수집분의
// 전체철거 분류와 다르나 같은 금액을 두 번 넣지 않는다). X214-004(시흥
// 40평 부분철거 400만)는 X210-003과 동일 기록이라 제외한다.
// 같은 현장 공종 분리행은 클러스터로 둘 다 임베딩한다(111차 전례):
// X214-002 철거줄+X209-003 전체 총액, X215-003/004+X207-006,
// X215-005~007+X207-003, X215-008/009+X207-008 — 기존 combined 행에도
// 클러스터를 부여했다. 공종이 겹치지 않아 매칭은 공종별로 뽑히고 replay는
// combined가 구성미기록으로 제외돼 같은 표본이 한 지표에 두 번 안 들어간다.
// X214-002 양천 28평 철거 약320만은 '전체 철거 후' 직접 문구+전면 교체
// 동반이라 전체철거(full)로 분류한다. 한계: 철거 세부 항목표 없음, 창호
// 약1,400만 별도 항목이라 창호 철거 포함 여부 미확인 — 요약에 남긴다.
// X214-003 반셀프 표제액 250만은 하위 항목(가스7·폐기물15·공용부 마루57)
// 포함 여부가 원문 불명확(합산 329만)하고 방 마루 제외·붙박이장 유지라
// 부분철거로 기록한다(대표 표본 제외). 폐기물은 항목 명시이나 표제액 포함
// 미확인이라 -1로 덮어쓴다(9번째 요소 폐기물 오버라이드).
// extra215는 구성기록 분리행: 도배·장판 wallpaper/finish, 욕실
// bathroom/remodel(칸수 요약 명시), 창호 window(개소 미명시라 replay
// 규모변수부재 제외), 주방 kitchen/remodel. 욕실 중 타일 별도 항목인
// X215-002·006은 타일 시공비 포함 미확인이라 전체공사비 단정 금지 명시,
// X215-010·013·016·017은 타일 포함 구성으로 읽히나 포함 범위 caveat 유지.
// 창호 3건 개소·전체 교체 여부 미명시라 단정 금지 명시. 주방 X215-012는
// 벽타일이 타일 항목 별도라 미포함, X215-015는 싱크볼·수전·후드 미명시.
// 부가세 포함은 X215-014~017(은평뉴타운)만이라 그 4건만 ÷1.1 환산하고,
// VAT 미포함·미표기는 환산 없음(요약 명시). 단 X215-015·016 항목액은
// 견적서 소비자가 기준이고 실제 입금액(VAT 포함 2,256만)과 차이 309만
// 내역 미공개라 실지출액 단정 금지·견적 단계로 명시한다. X215-014는
// 2023-08 반셀프 실지출, X215-010 반셀프 실지출, X215-017은 2026-10
// 실결제액이나 타일 덧방이라 전체 철거 욕실과 직접 비교 주의 명시.
// 폐기물: X215-011~013은 기타160 별도 항목이라 공정액 미포함 0으로
// 오버라이드, X215-014 별도 항목 0, X215-017 경비 포함 1, 나머지 미명시
// null→-1. 지원금 언급 없음 전부 -1(차감 전 총액 기준).
// 같은 현장 클러스터: 부천 X215-001/002, 성남 003/004(+X207-006),
// 용인 005~007(+X207-003), 강남 008/009(+X207-008), 미표기34평
// 011~013, 은평뉴타운 014~017(1·2·3차 같은 집, 부부/공용 욕실 분리).
// 나머지 같은 현장 범위미기록 중복 없음 확인(지역·평수·금액 일치 DB행 없음).
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터, 폐기물오버라이드?]
const EMBED_214_215 = {
  'X214-002': ['demolition', 'full', 'r', -1, 'door,molding,window,bathroom,floor,wallpaper', '전체철거', '아파트 전체 리모델링 영수증 중 철거 공정 약320만 분리(전체 철거 후 재구성 직접 문구+창호·욕실·바닥재·도배·가구 전면 교체 동반이라 전체철거로 분류. 한계: 철거 세부 항목표 없음, 창호 약1,400만 별도 항목이라 창호 철거 포함 여부 미확인, 같은 현장 전체 총액 행에 포함된 철거 줄이라 클러스터), 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:서울 양천구:2026-08-28py'],
  'X214-003': ['demolition', 'partial', 'r', -1, 'floor,builtin', '부분철거', '구축 아파트 반셀프 전체 철거 표제액 250만(하위 항목 가스 내관 철거7·폐기물 처리15·공용부 마루 철거57이 표제액 포함인지 별도 지출인지 원문 불명확해 합산 시 329만, 방은 장판이라 마루 철거 제외·침실 붙박이장은 문만 교체해 유지라 부분철거로 기록 — 전체철거 확정 아님), 폐기물 처리 항목 금액은 명시이나 표제액 포함 여부 미확인 · 부가세 미표기 금액(환산 없음), 반셀프 주의, 전체철거 단가와 비교 금지', '', -1],
  'X215-001': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약5,105만 중 도배 약330만+마루/장판 약350만 합산 약680만 분리(전체 공사비 아님, 도배 방 개수·천장 포함 여부와 바닥재 종류 미명시, 기존 벽지·바닥 철거 포함 여부 미명시, 같은 현장 욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:경기 부천시:2026-12-25py'],
  'X215-002': ['bathroom', 'remodel', 'r', -1, 'bathroom,bathtub', '욕실', '아파트 리모델링 영수증 항목합 약5,105만 중 욕실 약350만 분리(전체 공사비 아님, 공용욕실+안방욕실 2곳, 욕조·젠다이. 주의: 타일 약560만이 별도 항목이라 욕실 타일 시공비 포함 여부 미확인 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:경기 부천시:2026-12-25py'],
  'X215-003': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약12,720만 중 도배 약630만+마루/장판 약650만 합산 약1,280만 분리(전체 공사비 아님, 도배 방 개수·천장 포함 여부와 바닥재 종류 미명시, 기존 벽지·바닥 철거 포함 여부 미명시, 같은 현장 창호/전체 총액 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:경기 성남시:2026-12-58py'],
  'X215-004': ['window', '', 'r', -1, 'window', '창호', '아파트 리모델링 영수증 항목합 약12,720만 중 창호 약2,300만 분리(전체 공사비 아님, 거실·주방·안방욕실 통유리+시스템 창호, 확장 동반, 창호 개소·전체 교체 여부 미명시라 전체 창호 교체비로 단정 금지, 같은 현장 도배·장판/전체 총액 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:경기 성남시:2026-12-58py'],
  'X215-005': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약8,890만 중 도배 약480만+마루/장판 약390만 합산 약870만 분리(전체 공사비 아님, 안방 디아망 벽지·거실 타일 강마루, 도배 방 개수·천장 포함 여부 미명시, 기존 벽지·바닥 철거 포함 여부 미명시, 같은 현장 욕실/창호/전체 총액 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:경기 용인시:2026-12-39py'],
  'X215-006': ['bathroom', 'remodel', 'r', -1, 'bathroom,showerbooth', '욕실', '아파트 리모델링 영수증 항목합 약8,890만 중 욕실 약420만 분리(전체 공사비 아님, 거실욕실+안방욕실 2곳, 샤워파티션·젠다이. 주의: 타일 약700만이 별도 항목이라 욕실 타일 시공비 포함 여부 미확인 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판/창호/전체 총액 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:경기 용인시:2026-12-39py'],
  'X215-007': ['window', '', 'r', -1, 'window', '창호', '아파트 리모델링 영수증 항목합 약8,890만 중 창호 약1,100만 분리(전체 공사비 아님, 확장·단열 동반, 창호 개소·제품·전체 교체 여부 미명시라 전체 창호 교체비로 단정 금지, 같은 현장 도배·장판/욕실/전체 총액 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:경기 용인시:2026-12-39py'],
  'X215-008': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '구축 복도식 아파트 리모델링 영수증 항목합 약6,310만 중 도배 약270만+마루/장판 약210만 합산 약480만 분리(전체 공사비 아님, 거실 벽지+강마루, 도배 방 개수·천장 포함 여부 미명시, 기존 벽지·바닥 철거 포함 여부 미명시, 같은 현장 창호/전체 총액 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:서울 강남구:2026-11-24py'],
  'X215-009': ['window', '', 'r', -1, 'window', '창호', '구축 복도식 아파트 리모델링 영수증 항목합 약6,310만 중 창호 약740만 분리(전체 공사비 아님, 거실 확장 동반, 창호 개소·제품·전체 교체 여부 미명시라 전체 창호 교체비로 단정 금지, 같은 현장 도배·장판/전체 총액 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:서울 강남구:2026-11-24py'],
  'X215-010': ['bathroom', 'remodel', 'r', -1, 'bathroom', '욕실', '준신축 아파트 반셀프 실지출 항목합 약2,098만 중 거실·안방 욕실 전체 철거 및 공사 1,067만 분리(전체 공사비 아님, 욕실 2곳 명시, 타일 별도 항목은 주방·현관분뿐이라 욕실 타일은 욕실 줄에 포함된 것으로 보이나 포함 범위 원문 명시 없음, 지역 미표기), 폐기물 처리 포함 여부 미명시 · VAT 미표기 금액(환산 없음), 반셀프 주의', ''],
  'X215-011': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '구축 아파트 리모델링 실지출 항목합 약4,500만 중 도배400만+바닥재(장판, 전체 바닥+광폭베란다)380만 합산780만 분리(전체 공사비 아님, 공용부 디아망·방3개 개나리·천장까지 같은 벽지·띄움 시공 명시, 기존 벽지·바닥 철거 포함 여부 미명시, 폐기물처리는 기타160 별도 항목이라 공정액에 미포함, 지역 미표기, 같은 현장 주방/욕실 행과 클러스터) · VAT 미표기 금액(환산 없음)', 'oh:지역미표기:34py-b', 0],
  'X215-012': ['kitchen', 'remodel', 'r', -1, 'kitchen,sink', '주방', '구축 아파트 리모델링 실지출 항목합 약4,500만 중 주방480만 분리(전체 공사비 아님, 상하부장 교체·사각 싱크볼·무광메탈수전·인조대리석 상판·하이드후드 포함 명시, 주방 벽타일은 타일120(현관·주방 합산) 별도 항목이라 주방 줄에 미포함, 폐기물처리는 기타160 별도 항목이라 공정액에 미포함, 지역 미표기, 같은 현장 도배·장판/욕실 행과 클러스터) · VAT 미표기 금액(환산 없음)', 'oh:지역미표기:34py-b', 0],
  'X215-013': ['bathroom', 'remodel', 'r', -1, 'bathroom', '욕실', '구축 아파트 리모델링 실지출 항목합 약4,500만 중 욕실 2개940만 분리(전체 공사비 아님, 전체 리모델링·도기 전체·젠다이·욕실확장·상부장·부분 덧방 포함 명시, 타일120 별도 항목은 현관·주방분이라 욕실 타일은 욕실 줄에 포함된 구성, 폐기물처리는 기타160 별도 항목이라 공정액에 미포함, 지역 미표기, 같은 현장 도배·장판/주방 행과 클러스터) · VAT 미표기 금액(환산 없음)', 'oh:지역미표기:34py-b', 0],
  'X215-014': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 1차 반셀프 공사 실지출 항목합 약2,784만 중 도배370만(인건비 8품+자재)+마루650만(기존 마루 철거·시공·자재) 합산1,020만 분리(전체 공사비 아님, 도배 방 개수·천장 포함 여부 미명시, 폐기물35 별도 항목이라 공정액에 미포함, 같은 현장 주방/욕실 행과 클러스터) · 부가세 포함 금액을 공급가로 환산, 2023년 반셀프 실지출 주의', 'oh:은평뉴타운:39py'],
  'X215-015': ['kitchen', 'remodel', 'r', -1, 'kitchen,builtin', '주방', '아파트 2차 턴키 공사 항목합 약1,947만 중 주방 상판·벽(칸스톤)817만+주방 가구(냉장고장·키큰장·상하부장)408만 합산1,225만 분리(전체 공사비 아님, 싱크볼·수전·후드 포함 여부 미명시, 폐기물 처리 포함 여부 미명시, 같은 현장 도배·장판/욕실 행과 클러스터) · 부가세 포함 금액을 공급가로 환산, 견적서 소비자가 기준 금액(실제 입금액과의 차이 309만 내역 미공개라 실지출액 단정 금지, 견적 단계)', 'oh:은평뉴타운:39py'],
  'X215-016': ['bathroom', 'remodel', 'r', -1, 'bathroom,tile', '욕실', '아파트 2차 턴키 공사 항목합 약1,947만 중 부부욕실 1칸612만 분리(전체 공사비 아님, 전체 철거·바닥/벽 타일·SMC 천장·비데일체형 양변기 포함 명시로 타일 포함 구성, 폐기물 처리 포함 여부 미명시, 같은 현장 도배·장판/주방/공용욕실 행과 클러스터) · 부가세 포함 금액을 공급가로 환산, 견적서 소비자가 기준 금액(실제 입금액과의 차이 내역 미공개라 실지출액 단정 금지, 견적 단계)', 'oh:은평뉴타운:39py'],
  'X215-017': ['bathroom', 'remodel', 'r', -1, 'bathroom,bathtub,tile', '욕실', '아파트 3차 공용욕실 1칸 단독 공사 약668만(기존 타일 위 세라믹 스톤 덧방, 욕조·천장·수전·도기·거울장 교체, 간접조명, 공통비용 약131만 포함 — 타일 철거 없는 덧방이라 전체 철거 욕실과 직접 비교 주의, 폐기물11 경비에 포함 명시, 같은 현장 도배·장판/주방/부부욕실 행과 클러스터) · 부가세 포함 금액을 공급가로 환산, 2026년 실결제액', 'oh:은평뉴타운:39py'],
};
for (const n of [214, 215]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    if (!['A', 'B'].includes(c.grade)) { drop('C/D등급'); continue; }
    if (c.id === 'X214-001' || c.id === 'X214-004') { drop('기존 풀과 같은 현장 중복'); continue; }
    const spec = EMBED_214_215[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster, wasteOverride] = spec;
    const region = /미표기/.test(c.region) ? ''
      : c.region.startsWith('은평뉴타운') ? '은평뉴타운'
        : c.region.split(/\s+/).filter((t) => !/(동|읍|면|리)$/.test(t) || /(시|군|구)$/.test(t)).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, wasteOverride !== undefined ? wasteOverride : tri(c.waste_included), subsidy, 1, tags,
      `${region ? `${region} ` : ''}${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra216·217 (2026-12-23 임베딩) — B 15건 중 기존 풀 같은 현장 중복 5건
// 제외 10건(철거줄 3+창호 1+도배·장판 1+욕실 2+주방 2+마루 1). 수집 축이
// URL 대조를 수행했어도 임베딩 단계에서 URL·지역·평수·금액을 재대조했다:
// X216-001(관악 15평 원복 480만)=R14-010, X216-002(오산 18평 원복
// 435만)=X3-014로 같은 현장·같은 금액이라 제외한다(지원금 차감 전 총액·
// subsidy=1 인코딩도 기존 행과 동일). X217-001~003(마포 34평 집지니
// 실견적 도배·바닥 합산829.1/욕실899.1/주방410.3)은 X4-015~018(도배322·
// 욕실899.1·주방486.3·바닥507.1)과 같은 견적서 같은 공종이라 제외한다 —
// 기존 행이 도배/바닥 분리로 더 세분되고, 주방은 신발장 포함 범위 차이라
// 같은 현장 주방 금액을 두 번 넣지 않는다. X217-004 창호만 X4에 없는
// 공종이라 같은 현장 공종 분리로 임베딩하고 기존 클러스터
// (jj:서울 마포구:2026-12)에 합류시킨다(111차 전례).
// extra216 철거줄 3건은 전면 교체 동반이나 세대 전체 철거 직접 문구가
// 없어 부분철거로 기록한다(X212-001~003 전례, 전체철거 확정 아님·단가
// 비교 금지 명시). 부가세 포함은 X216-004만이라 그 1건만 ÷1.1 환산하고,
// VAT 미포함(X216-003·005, X217-005·006)·별도(X217-004·010)·미표기
// (X217-007~009)는 환산 없음(요약 명시). 지원금 언급 없음 전부 -1
// (차감 전 총액 기준; 지원금 행 2건은 중복 제외된 X216-001·002뿐).
// 폐기물: X217-007은 주방 철거18 별도, X217-008·009는 철거·폐기물 별도
// 항목이라 공정액 미포함 0으로 오버라이드, X217-004는 기존 샷시 철거·
// 반출 포함 명시 1, 나머지 미명시 null→-1.
// 단계: X217-004는 집지니 실견적(실측 정산 전), X217-010은 견적서 해설
// 금액이라 견적 단계로 명시한다. X217-005·006은 영수증 항목 분리,
// X217-007 반셀프 실사용액, X217-008·009 셀프 시공 혼합 실지출이라
// 인건비 미포함 caveat 명시. 욕실 X217-006은 타일620 별도 항목이라
// 타일 시공비 포함 미확인, X217-010은 타일 인건비 공유분 제외라 전체
// 공사비 단정 금지 명시. 창호 X217-004는 외창6·내창5 개소 명시이나
// 현관문·중문 별도 항목이라 요약에 남긴다.
// 같은 현장 클러스터: 마포 X217-004(+X4-015~019), 용인 광교 X217-005/006,
// 셀프 단독주택 X217-008/009(기존 X-031 C등급·X-032 폐기물처리는 풀에
// 없어 부여 대상 없음), 미아동 X217-010(+X204-003 기존 행 부여).
// 나머지 같은 현장 범위미기록 중복 없음 확인(지역·평수·금액 일치 DB행 없음).
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터, 폐기물오버라이드?]
const EMBED_216_217 = {
  'X216-003': ['demolition', 'partial', 'r', -1, 'bathroom,window,builtin,floor,wallpaper', '부분철거', '아파트 리모델링 영수증 중 철거 공정 약890만 분리(현관·거실·주방·욕실2곳·안방·드레스룸·파우더룸·침실2·발코니 전 공간 재구성+설비·창호·목공·타일·도배·가구 전면 교체 동반이나 세대 전체 철거 직접 문구가 없고 유지 항목 명시도 없어 부분철거로 기록 — 전체철거 확정 아님), 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 전체철거 단가와 비교 금지', ''],
  'X216-004': ['demolition', 'partial', 'r', -1, 'bathroom,builtin,window,floor,wallpaper', '부분철거', '아파트 리모델링 영수증 중 철거 공정 약390만 분리(공용욕실 자재 전체 제거·안방 가구 철거·거실 발코니 확장+설비·창호·목공·타일·도배·가구 전면 교체 동반이나 세대 전체 철거 직접 문구가 없어 부분철거로 기록 — 전체철거 확정 아님), 폐기물 처리 포함 여부 미명시 · 부가세 포함 금액을 공급가로 환산, 전체철거 단가와 비교 금지', ''],
  'X216-005': ['demolition', 'partial', 'r', -1, 'partition,window,builtin,bathroom', '부분철거', '아파트 리모델링 영수증 중 철거 공정 약760만 분리(안방 드레스룸 전환·발코니 3곳 확장·현관/주방 가벽 신설 등 구조 변경+설비·창호·목공·타일·가구 전면 교체 동반이나 세대 전체 철거 직접 문구가 없어 부분철거로 기록 — 전체철거 확정 아님, 평수 대비 높아 가벽·확장 동반 범위 추정), 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 전체철거 단가와 비교 금지', ''],
  'X217-004': ['window', '', 'r', -1, 'window', '창호', '아파트 실견적 항목합 약5,000만 중 창호 1,079.4만 분리(전체 공사비 아님, 외창6곳+내창5곳 개소·면적 명시, 터닝도어·사다리차·둘레마감 포함, 현관문100·중문95는 별도 항목이라 미포함, 기존 샷시 철거·반출 포함 명시, 같은 현장 도배/욕실/주방/바닥/철거 행과 클러스터) · 부가세 별도 금액(공급가, 환산 없음), 견적 단계 금액(실측 정산 전, 정산 아님)', 'jj:서울 마포구:2026-12'],
  'X217-005': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약6,450만 중 도배 약400만+마루/장판 약340만 합산 약740만 분리(전체 공사비 아님, 거실 벽+천장 도배 명시·방 개수와 방 도배 범위 미명시, 대형마루, 기존 벽지·바닥 철거 포함 여부 미명시, 같은 현장 욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:경기 용인시:2026-12-34py'],
  'X217-006': ['bathroom', 'remodel', 'r', -1, 'bathroom,partition', '욕실', '아파트 리모델링 영수증 항목합 약6,450만 중 욕실 약410만 분리(전체 공사비 아님, 거실욕실+안방욕실 2곳, 600각 포세린·파티션·젠다이. 주의: 타일 약620만이 별도 항목이라 욕실 타일 시공비 포함 여부 미확인 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:경기 용인시:2026-12-34py'],
  'X217-007': ['kitchen', 'remodel', 'r', -1, 'kitchen,sink,builtin', '주방', '아파트 반셀프 주방 실사용액 항목합 1,282만 중 본주방 3m 상하부장·기기528만+보조주방 하부장50만+상판·미드웨이440만 합산1,018만 분리(전체 공사비 아님, 본주방 길이 3m 명시·형태 미명시, 싱크볼 일체형 식기세척기246만은 기기라 제외, 주방 종합 철거18만 별도 항목이라 공정액에 미포함, 지역 미표기) · VAT 미표기 금액(환산 없음), 반셀프 주의', '', 0],
  'X217-008': ['kitchen', 'remodel', 'r', -1, 'kitchen,sink', '주방', '단독주택 셀프 리모델링 실지출 항목합 약3,563만 중 주방 약458만 분리(전체 공사비 아님, 싱크대+아일랜드 가구 구매·셀프 설치라 시공 인건비 대부분 미포함, 나무 상판·싱크볼·수전·아일랜드 후드 포함, 길이 미명시, 철거·폐기물 별도 항목이라 공정액에 미포함, 지역 미표기, 같은 현장 마루 행과 클러스터) · VAT 미표기 금액(환산 없음), 셀프 시공 주의', 'pg:지역미표기:16py', 0],
  'X217-009': ['wallpaper', 'finish', 'r', -1, 'floor', '마루', '단독주택 셀프 리모델링 실지출 항목합 약3,563만 중 마루 약283만 분리(전체 공사비 아님, 작업자1명/1일/14평 시공+마루 자재, 도배 없이 벽체 도장 셀프라 바닥 단독행, 철거·폐기물 별도 항목이라 공정액에 미포함, 지역 미표기, 같은 현장 주방 행과 클러스터) · VAT 미표기 금액(환산 없음), 셀프 시공 혼합 주의', 'pg:지역미표기:16py', 0],
  'X217-010': ['bathroom', 'remodel', 'r', -1, 'bathroom,tile', '욕실', '아파트 견적서 중 욕실 관련 줄 합계 370.2만 분리(전체 공사비 아님, 욕실 2곳, 도기·수전·천장·액세서리·욕실 타일자재·방수2식 포함. 주의: 타일 시공 인건비·부자재258.9만은 욕실·현관·주방 공유 별도라 미포함이고 욕실 철거도 철거공사 별도 — 욕실 전체공사비로 단정 금지, 같은 현장 바닥철거 행과 클러스터), 폐기물 처리 포함 여부 미명시 · 부가세 별도 금액(공급가, 환산 없음), 견적 단계 금액(정산 아님)', 'pc:서울 강북구:33py'],
};
for (const n of [216, 217]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    if (!['A', 'B'].includes(c.grade)) { drop('C/D등급'); continue; }
    if (['X216-001', 'X216-002', 'X217-001', 'X217-002', 'X217-003'].includes(c.id)) { drop('기존 풀과 같은 현장 중복'); continue; }
    const spec = EMBED_216_217[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster, wasteOverride] = spec;
    const region = /미표기/.test(c.region) ? ''
      : c.region.split(/\s+/).filter((t) => !/(동|읍|면|리)$/.test(t) || /(시|군|구)$/.test(t)).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, wasteOverride !== undefined ? wasteOverride : tri(c.waste_included), subsidy, 1, tags,
      `${region ? `${region} ` : ''}${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra218·219 (2026-12-23 임베딩) — B 13건 중 기존 풀 같은 현장 중복
// 9건 제외 4건(전체철거 2+창호 1+도배·장판 1). 수집 축이 URL 대조를
// 수행했어도 임베딩 단계에서 URL·지역·평수·금액을 재대조해 적발했다:
// 성동25 집지니 X219-001(도배238+바닥336.055 합산574.055)=X5-001+X5-004,
// X219-002 욕실550.71=X5-002, X219-003 주방445=X5-003으로 금액·구성
// (강마루63.49㎡·덧방·ㄱ자4.6m)까지 같은 견적서라 제외한다. 안양25
// 집지니 X219-004~006은 X3-004~007과 같은 현장(바닥60.5㎡·초배207.95㎡·
// 타일공8.5일·일자4.14m 일치)이라 제외한다 — 욕실841.7 vs X3-005 888.2,
// 주방419.4 vs X3-007 375는 집계 범위 차이일 뿐 같은 공종 이중 계상이고,
// 도배·바닥 합산671.5는 기존 도배행 X3-006과 겹쳐 바닥391 신규분만으로는
// 합산행을 넣을 수 없어 제외한다(바닥분 미반영). 미아동33 펼침
// X219-007~009는 X2-F01(도배334.2)·X217-010(욕실370.2)·X2-F16(주방461.5
// 정확 일치)과 같은 견적서 같은 공종이라 제외한다 — 욕실770(464+306)과
// 도배·바닥 합산790.6은 집계 방식 차이, 합산행의 바닥 신규분은 위와 같은
// 이유로 미반영. 창호 X219-010만 기존 행 없는 공종이라 같은 현장 공종
// 분리로 임베딩하고 기존 클러스터(pc:서울 강북구:33py)에 합류시키며,
// 같은 현장인데 클러스터가 없던 기존 X2-F01·X2-F16에도 부여한다(위
// 클러스터 오버라이드). X218-001 중랑27 전체철거270은 범위미기록
// DB-34(같은 지역·평수·금액·게시일)와 같은 현장이라 범위확인 행으로
// 대체하고 DB-34는 아래 중복 제거로 뺀다. X218-003 C 1건은 제외한다 —
// '전체철거' 라벨과 실제 내역(바닥·붙박이·화장실1·생활폐기물뿐)이
// 어긋나 전체철거 풀이 오염되고, C등급은 풀 제외 규칙이다.
// 부가세 포함은 0건이라 ÷1.1 환산 없음 — VAT 미표기(X218-001·002)·
// 별도(X219-010)·미포함(X219-011) 전부 환산 없음(요약 명시). 지원금은
// X218-001·002 폐업지원금 해당없음 명시라 0(차감 전후 동일 총액),
// X219-010·011 언급 없음 -1. 폐기물: X218-001·002 포함 명시 1,
// X219-010은 철거·폐기물 분리 미명시라 파일의 true를 -1로 오버라이드,
// X219-011 null→-1. 단계: X219-010은 최종 견적서 해설이라 견적 단계
// 명시, X219-011은 영수증 약 표기, X218-001·002는 시공사례 정산 공개.
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터, 폐기물오버라이드?]
const EMBED_218_219 = {
  'X218-001': ['demolition', 'full', 'r', 0, 'floor,ceiling,window,wallpaper,builtin', '전체철거', '아파트 리모델링 전 전체철거(바닥·천장·샷시·베란다·도배지·붙박이장 포함 명시, 작업 3일. 주방·욕실 철거 항목은 내역에 없어 포함 여부 미확인 — 전 공간 철거로 단정 금지), 폐기물 처리 포함 명시·추가비용 0원, 폐업지원금 해당없음이라 차감 전 총액과 동일 · VAT 미표기 금액(환산 없음)', ''],
  'X218-002': ['demolition', 'full', 'r', 0, 'floor,bathroom,door,wallpaper', '전체철거', '아파트 내부 마감까지 모두 걷어낸 전체철거(바닥·벽체·화장실2곳·중문·문·베란다·도배지 포함 명시, 작업 2일. 천장·주방 철거 항목은 내역에 없어 포함 여부 미확인), 폐기물 처리 포함 명시·추가비용 0원, 폐업지원금 해당없음이라 차감 전 총액과 동일 · VAT 미표기 금액(환산 없음)', ''],
  'X219-010': ['window', '', 'r', -1, 'window,door', '창호', '아파트 최종 견적서 항목합 약6,287만 중 창호 공사1,271.1만 분리(전체 공사비 아님, 분합창·발코니창 등 창11곳+다용도실 터닝도어, 개소 명시. 기존 창 철거·폐기물 포함 여부는 철거 공사798.4만과 분리 미명시, 같은 현장 도배/욕실/주방/바닥철거 행과 클러스터) · 부가세 별도 금액(공급가, 환산 없음), 견적 단계 금액(최종 견적서 해설, 정산 아님)', 'pc:서울 강북구:33py', -1],
  'X219-011': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약15,810만 중 도배 약510만+마루/장판 약1,200만 합산 약1,710만 분리(전체 공사비 아님, 방 개수·천장 포함 여부와 바닥재 종류 미명시, 기존 벽지·바닥 철거 포함 여부 미명시 — 철거700 별도 항목), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음)', 'oh:서울 마포구:2026-08-33py'],
};
for (const n of [218, 219]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    if (!['A', 'B'].includes(c.grade)) { drop('C/D등급'); continue; }
    if (['X219-001', 'X219-002', 'X219-003', 'X219-004', 'X219-005', 'X219-006', 'X219-007', 'X219-008', 'X219-009'].includes(c.id)) { drop('기존 풀과 같은 현장 중복'); continue; }
    const spec = EMBED_218_219[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster, wasteOverride] = spec;
    const region = /미표기/.test(c.region) ? ''
      : c.region.split(/\s+/).filter((t) => !/(동|읍|면|리)$/.test(t) || /(시|군|구)$/.test(t)).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, wasteOverride !== undefined ? wasteOverride : tri(c.waste_included), subsidy, 1, tags,
      `${region ? `${region} ` : ''}${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra220·221 (2026-12-23 임베딩) — B 9·C 1건 중 기존 풀 같은 현장
// 중복 3건 제외 7건(도배·장판 3+창호 3+욕실 1). 수집 축이 extra 파일만
// 대조해 놓친 중복을 임베딩 단계 URL(url 필드 포함)·지역·평수·금액·구성
// 재대조로 적발했다: extra220 원우철거 3건은 전부 r축 기임베딩 행과 동일
// URL·현장이다 — X220-001(강남 역삼 카페 55평 전체철거 630만)=R24-001,
// X220-002(김포 구래 식당 55평 전체철거 950만)=R23-001, X220-003(강동
// 암사 무인매장 8평 원복 200만, C등급)=R21-004. 지원금 subsidy=1·폐기물
// 포함 인코딩도 기존 행과 동일해 신규 정보가 없으므로 전부 제외한다.
// extra221 오늘의집 영수증형 3현장(신정25·죽전32·망포48)은 URL·단지명·
// 지역·평수·금액·구성 대조에서 기존 행 없음(망포48은 extra210에서 철거줄
// 약300만만 검토·미채택이라 풀 행이 없고, 이번 분리행과 공종이 겹치지
// 않는다). 같은 현장 공종 분리행은 클러스터로 둘 다 임베딩한다.
// 부가세 포함은 0건이라 ÷1.1 환산 없음 — VAT 별도(신정)·미포함(죽전·망포)
// 전부 환산 없음(요약 명시). 지원금 언급 없음 전부 -1(차감 전 총액 기준).
// 폐기물 전부 null→-1(철거 별도 항목이라 공정액 포함 여부 미명시).
// 단계: 전부 실지출 영수증형(업체 공개, 항목 약 표기)이라 요약에 명시한다.
// 욕실 X221-006은 2칸 명시이나 타일330 별도 항목이라 타일 포함 경계
// 불명확, 창호 신정·망포는 개소·전체 교체 미명시라 단정 금지, 죽전은
// KCC 전체 교체 명시·개소 미명시로 기록한다.
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터, 폐기물오버라이드?]
const EMBED_220_221 = {
  'X221-001': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 전면 리모델링 영수증 항목합 약7,230만 중 도배 약300만+마루/장판 약320만 합산 약620만 분리(전체 공사비 아님, 도배 방 개수·천장 포함 여부와 바닥재 종류 미명시, 기존 벽지·바닥 철거 포함 여부 미명시 — 철거270 별도 항목, 같은 현장 창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 별도 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:서울 양천구:2026-09-25py'],
  'X221-002': ['window', '', 'r', -1, 'window', '창호', '아파트 전면 리모델링 영수증 항목합 약7,230만 중 창호 약920만 분리(전체 공사비 아님, 교체 개수·제품·범위 미명시라 전체 창호 교체비로 단정 금지, 같은 현장 도배·장판 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거270 별도 항목 · VAT 별도 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:서울 양천구:2026-09-25py'],
  'X221-003': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor,ceiling', '도배·장판', '아파트 리모델링 영수증 항목합 약6,100만 중 도배 약290만+마루/장판 약430만 합산 약720만 분리(전체 공사비 아님, 거실 벽·천장 실크 명시이나 방 개수·전체 방 천장 여부 미명시, 바닥은 거실 포세린 타일 서술과 영수증 마루/장판 표기가 어긋나 타일340 별도 항목과 경계 불명확, 같은 현장 창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거370 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 용인시:2026-11-32py'],
  'X221-004': ['window', '', 'r', -1, 'window', '창호', '아파트 리모델링 영수증 항목합 약6,100만 중 창호 약1,000만 분리(전체 공사비 아님, KCC 프라임 창호 전체 교체 명시이나 교체 개수·터닝도어 포함 여부 미명시, 같은 현장 도배·장판 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거370 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 용인시:2026-11-32py'],
  'X221-005': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약10,300만 중 도배 약560만+마루/장판 약630만 합산 약1,190만 분리(전체 공사비 아님, 거실 베이지 벽지·강마루 서술만 있고 도배 방 개수·천장 포함 여부 미명시, 기존 벽지·바닥 철거 포함 여부 미명시 — 철거300 별도 항목, 같은 현장 욕실/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 수원시:2026-12-48py'],
  'X221-006': ['bathroom', 'remodel', 'r', -1, 'bathroom,bathtub,partition', '욕실', '아파트 리모델링 영수증 항목합 약10,300만 중 욕실 약1,300만 분리(전체 공사비 아님, 공용욕실+안방욕실 2곳, 유리 파티션 샤워·욕조. 주의: 타일 약330만이 별도 항목이라 욕실 타일 포함 경계 불명확하고 철거·방수 포함 여부 미명시 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 수원시:2026-12-48py'],
  'X221-007': ['window', '', 'r', -1, 'window', '창호', '아파트 리모델링 영수증 항목합 약10,300만 중 창호 약800만 분리(전체 공사비 아님, 교체 개수·제품·범위 미명시라 전체 창호 교체비로 단정 금지, 확장 약1,700만 별도 항목이라 확장부 창호 포함 경계 불명확, 같은 현장 도배·장판/욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거300 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 수원시:2026-12-48py'],
};
for (const n of [220, 221]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    if (!['A', 'B'].includes(c.grade)) { drop('C/D등급'); continue; }
    if (['X220-001', 'X220-002'].includes(c.id)) { drop('기존 풀과 같은 현장 중복'); continue; }
    const spec = EMBED_220_221[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster, wasteOverride] = spec;
    const region = /미표기/.test(c.region) ? ''
      : c.region.split(/\s+/).filter((t) => !/(동|읍|면|리)$/.test(t) || /(시|군|구)$/.test(t)).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, wasteOverride !== undefined ? wasteOverride : tri(c.waste_included), subsidy, 1, tags,
      `${region ? `${region} ` : ''}${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra222·223 (2026-12-23 임베딩) — B 14·C 3건 중 기존 풀 같은 현장
// 중복 2건 제외 12건(원복 1+도배·장판 4+욕실 3+창호 4). 수집 축이 extra
// 파일만 대조해 놓친 중복을 임베딩 단계 URL(url 필드 포함)·지역·평수·금액·
// 구성 재대조로 적발했다: X222-001(수원 인계 옷가게 17평 원복 580만)=
// R22-003, X222-002(수원 정자 카페 15평 원복 370만)=R18-009로 동일
// URL·현장·지원금/폐기물 인코딩이라 제외한다. C등급 X222-005(행궁 카페
// 20평 280만)도 R18-013과 동일 현장이나 C등급 제외가 먼저다. X222-003
// (수원 인계 대형마트 내 치과 30평 원복 1,500만)은 URL·지역·평수·금액
// 대조에서 기존 행 없음(같은 수원 30평 X4-026은 탑동 카페 320만 별개).
// extra223 오늘의집 영수증형 4현장(영등포24·관악타운31·대주한신33·
// 모락산현대24)은 URL·단지명·지역·평수·금액·구성 대조에서 기존 행 없음
// — 관악타운31은 X216-005(철거760, 다른 업체·전 항목 금액 상이)와 같은
// 단지·평수이나 별개 세대로 판정해 클러스터를 합치지 않는다. 같은 현장
// 공종 분리행은 클러스터로 둘 다 임베딩한다.
// 부가세 포함은 0건이라 ÷1.1 환산 없음 — VAT 미표기(X222-003)·미포함
// (X223 전부) 전부 환산 없음(요약 명시). 지원금: X222-003은 이전이라
// 지원 대상 아님 명시 0(차감 전후 동일 총액), X223은 언급 없음 -1.
// 폐기물: X222-003 포함 명시 1, X223 전부 null→-1(철거 별도 항목).
// 단계: X222-003 시공사례 정산 공개, X223 실지출 영수증형(항목 약 표기).
// 욕실 3건 전부 2칸 명시이나 타일 별도 항목이라 타일 포함 경계 불명확,
// 창호 관악만 전체 새시 교체 명시·나머지 개소/전체 미명시라 단정 금지.
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터, 폐기물오버라이드?]
const EMBED_222_223 = {
  'X222-003': ['demolition', 'restore', 'c', 0, 'partition,ceiling,floor', '원상복구', '대형마트 내 치과 철거·원상복구(가설 가림막, 카운터·수납장·유리 파티션 철거, 천장·벽 철거와 설비 라인 정리, 경량 철골 천장 골조·석고보드 시공, 도장, 바닥 샌딩·프라이머·데코타일 마트 지정 규격, 작업 1주일. 영업 중 마트 내 공사라 가림막 등 관리 규정 비용 포함 — 일반 상가 원복과 직접 비교 주의), 폐기물 반출 포함, 이전이라 폐업지원금 대상 아님 명시라 차감 전 총액과 동일 · VAT 미표기 금액(환산 없음)', ''],
  'X223-001': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약5,350만 중 도배 약340만+마루/장판 약430만 합산 약770만 분리(전체 공사비 아님, 방 개수·도배 천장 포함 여부 미명시, 거실 바닥은 타일 서술이라 마루/장판줄 실제 바닥재 구성 단정 금지 — 타일590 별도 항목, 같은 현장 욕실/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거460 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:서울 영등포구:2026-12-24py'],
  'X223-002': ['bathroom', 'remodel', 'r', -1, 'bathroom,partition', '욕실', '아파트 리모델링 영수증 항목합 약5,350만 중 욕실 약350만 분리(전체 공사비 아님, 공용 욕실+안방 욕실 2칸 명시, 유리파티션. 주의: 타일 약590만이 별도 항목이라 욕실 타일 포함 경계 불명확하고 철거·방수 포함 여부 미명시 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:서울 영등포구:2026-12-24py'],
  'X223-003': ['window', '', 'r', -1, 'window', '창호', '아파트 리모델링 영수증 항목합 약5,350만 중 창호 약420만 분리(전체 공사비 아님, 교체 개수·제품·전체/부분 범위 미명시라 전체 창호 교체비로 단정 금지, 같은 현장 도배·장판/욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거460 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:서울 영등포구:2026-12-24py'],
  'X223-004': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약4,790만 중 도배 약340만+마루/장판 약160만 합산 약500만 분리(전체 공사비 아님, 안방+작은방 2개 서술이나 총 방수 직접 명시 아님, 도배 천장 포함 여부 미명시, 바닥 LX 2.7T 장판 명시, 같은 현장 욕실/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거580 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 안양시:2026-08-31py'],
  'X223-005': ['bathroom', 'remodel', 'r', -1, 'bathroom', '욕실', '아파트 리모델링 영수증 항목합 약4,790만 중 욕실 약310만 분리(전체 공사비 아님, 거실 욕실+안방 욕실 2칸 명시. 주의: 타일 약410만이 별도 항목이라 욕실 타일 포함 경계 불명확하고 철거·방수 포함 여부 미명시 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 안양시:2026-08-31py'],
  'X223-006': ['window', '', 'r', -1, 'window,door', '창호', '아파트 리모델링 영수증 항목합 약4,790만 중 창호 약960만 분리(전체 공사비 아님, 전체 새시 교체 명시+베란다 터닝도어 서술이나 교체 개수·제품 미명시, 같은 현장 도배·장판/욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거580 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 안양시:2026-08-31py'],
  'X223-007': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약6,210만 중 도배 약280만+마루/장판 약320만 합산 약600만 분리(전체 공사비 아님, 안방+아이방 서술이나 총 방수 직접 명시 아님, 도배 천장 포함 여부와 바닥재 종류 미명시, 같은 현장 욕실/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거440 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 용인시:2026-10-33py'],
  'X223-008': ['bathroom', 'remodel', 'r', -1, 'bathroom,bathtub', '욕실', '아파트 리모델링 영수증 항목합 약6,210만 중 욕실 약280만 분리(전체 공사비 아님, 공용 욕실+안방 욕실 2칸 명시, 공용 욕조. 주의: 타일 약510만이 별도 항목이라 욕실 타일 포함 경계 불명확하고 철거·방수 포함 여부 미명시 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 용인시:2026-10-33py'],
  'X223-009': ['window', '', 'r', -1, 'window', '창호', '아파트 리모델링 영수증 항목합 약6,210만 중 창호 약1,000만 분리(전체 공사비 아님, 확장과 창호 교체 서술이나 전체/부분 범위·개수·제품 미명시라 전체 창호 교체비로 단정 금지, 같은 현장 도배·장판/욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거440 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 용인시:2026-10-33py'],
  'X223-010': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약4,040만 중 도배 약230만+마루/장판 약110만 합산 약340만 분리(전체 공사비 아님, 안방+드레스룸+작은방 서술이나 총 방수 직접 명시 아님, 도배 천장 포함 여부 미명시, 벽지 로하스·바닥 KCC 2.7T 장판 명시, 같은 현장 창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거340 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 의왕시:2026-10-24py'],
  'X223-011': ['window', '', 'r', -1, 'window', '창호', '아파트 리모델링 영수증 항목합 약4,040만 중 창호 약670만 분리(전체 공사비 아님, 노후 창호 교체 서술이나 전체/부분 범위·개수·제품 미명시라 전체 창호 교체비로 단정 금지, 같은 현장 도배·장판 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거340 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 의왕시:2026-10-24py'],
};
for (const n of [222, 223]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    if (!['A', 'B'].includes(c.grade)) { drop('C/D등급'); continue; }
    if (['X222-001', 'X222-002'].includes(c.id)) { drop('기존 풀과 같은 현장 중복'); continue; }
    const spec = EMBED_222_223[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster, wasteOverride] = spec;
    const region = /미표기/.test(c.region) ? ''
      : c.region.split(/\s+/).filter((t) => !/(동|읍|면|리)$/.test(t) || /(시|군|구)$/.test(t)).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, wasteOverride !== undefined ? wasteOverride : tri(c.waste_included), subsidy, 1, tags,
      `${region ? `${region} ` : ''}${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra224·225 (2026-12-23 임베딩) — B 13·C 2건 중 중복 제외 0건 13건
// (원복 1+전체철거 3+도배·장판 4+욕실 3+창호 2). 임베딩 단계 URL(source·
// r축 url 필드 포함)·지역·평수·금액·구성 재대조: URL 일치 0, 평수+금액
// 일치 0 — 수원 헬스장 30평 430만은 원천동 250만(X222-004)·권선구
// 320만(X4-026)과 동·금액이 다른 별개 현장. C등급 2건(율전 치킨·팔달로
// 가벽 재설치)은 C 제외가 먼저다. 같은 현장 공종 분리행은 클러스터로
// 둘 다 임베딩한다(동탄35·창동32·운정34, 회룡34는 단독행이라 클러스터 '').
// 부가세: extra225 회룡·창동·운정 6건만 VAT 포함 명시라 ÷1.1 공급가
// 환산(요약에 원금액 명시), 동탄 3건 VAT 미포함·extra224 4건 VAT 미표기
// 전부 환산 없음. 지원금: extra224는 폐업지원금 수령 언급·지원액 미표기
// 라 차감 전 공사금액 기준 subsidy=1, extra225는 언급 없음 -1.
// 폐기물: extra224 포함 명시 1, extra225 전부 null→-1(철거 별도 항목).
// 단계: extra224 시공사례 정산 공개, extra225 실지출 영수증형(항목 약 표기).
// 욕실 3건 전부 2칸 명시이나 타일 별도 항목이라 타일 포함 경계 불명확,
// 창호 2건 개소/전체 교체 미명시라 단정 금지, 회룡34는 신축 부분공사.
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터, 폐기물오버라이드?]
const EMBED_224_225 = {
  'X224-001': ['demolition', 'restore', 'c', 1, 'furniture,partition,ceiling,masonry', '원상복구', '마트 철거·원상복구(진열 가구 해체, 냉동창고·쇼케이스·가벽 철거, 천장 조명·마감재 철거, 조적벽 새로 쌓기, 벽 도장, 천장 텍스 시공, 주차선 도색 포함 — 주차선·조적벽 신축이 들어 있어 순수 철거+마감 원복보다 금액이 높을 수 있음), 폐기물 재질별 분리·트럭 상차 반출 포함, 폐업지원금 수령 언급·지원액 미표기라 차감 전 공사금액 기준 · VAT 미표기 금액(환산 없음)', ''],
  'X224-002': ['demolition', 'full', 'c', 1, 'partition,ceiling,sign,floor', '전체철거', '4층 스크린골프장 철거(타석 가벽·바닥 구조물 철거, 외벽 시트지·간판 스카이 철거, 천장 설비·마감재 철거, 덧방 바닥 장비 철거. 원상복구 라벨이나 도장·바닥·천장 복구 마감 시공 없이 천장 구조 드러난 빈 공간 인계라 원복 확정으로 쓰지 말 것), 폐기물 분류 반출 포함, 폐업지원금 수령 언급·지원액 미표기라 차감 전 공사금액 기준 · VAT 미표기 금액(환산 없음)', ''],
  'X224-003': ['demolition', 'full', 'c', 1, 'sign,ceiling,floor,furniture', '전체철거', '1층 순대국집 철거(4층 높이 간판 스카이차 철거, 집기 상차, 주방 설비 철거, 소형 굴착기 홀·주방 바닥 해체, 홀 바닥·벽 마감 해체, 천장 목재 장식 해체, 작업 2일. 복구 마감 시공 없음), 폐기물 처리 포함 반출, 폐업지원금 수령 언급·지원액 미표기라 차감 전 공사금액 기준 · VAT 미표기 금액(환산 없음)', ''],
  'X224-004': ['demolition', 'full', 'c', 1, 'partition,floor,ceiling,furniture', '전체철거', '헬스장 철거(거울·벽체·바닥 타일·천장·붙박이 집기 철거, 작업 3일, 운동기구는 사전 반출. 원상복구 라벨이나 복구 마감 시공 없이 콘크리트 바닥·벽체 틀 노출이라 원복 확정으로 쓰지 말 것), 폐기물 분류 반출 포함, 희망리턴패키지 점포철거비 수령 언급·지원액 미표기라 차감 전 공사금액 기준 · VAT 미표기 금액(환산 없음)', ''],
  'X225-001': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor,ceiling', '도배·장판', '아파트 리모델링 영수증 항목합 약9,400만 중 도배 약380만+마루/장판 약280만 합산 약660만 분리(전체 공사비 아님, 방 개수·도배 천장 포함 여부 미명시 — 안방·작은방·드레스룸 서술과 거실-방 벽체 철거·천장 재시공 서술만, 같은 현장 욕실/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거630 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 화성시:2026-10-35py'],
  'X225-002': ['bathroom', 'remodel', 'r', -1, 'bathroom,bathtub,partition', '욕실', '아파트 리모델링 영수증 항목합 약9,400만 중 욕실 약430만 분리(전체 공사비 아님, 공용 욕실+안방 욕실 2칸 명시, 젠다이·샤워 벽체구분·안방 욕조 존치. 주의: 타일 약730만이 별도 항목이라 욕실 타일 포함 경계 불명확하고 철거·방수 포함 여부 미명시 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 화성시:2026-10-35py'],
  'X225-003': ['window', '', 'r', -1, 'window', '창호', '아파트 리모델링 영수증 항목합 약9,400만 중 창호 약1,700만 분리(전체 공사비 아님, 교체 개수·제품·전체/부분 범위 미명시 — 베란다 확장 서술만이라 전체 창호 교체비로 단정 금지, 같은 현장 도배·장판/욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거630 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 화성시:2026-10-35py'],
  'X225-004': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 영수증 항목합 약5,990만 중 도배 약400만+마루/장판 약350만 합산 약750만 분리(전체 공사비 아님, 방 개수·도배 천장 포함 여부 미명시, 기존 마감·가구 일부 존치하는 신축 부분손보기 공사라 전면 리모델링과 직접 비교 금지), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거250 별도 항목 · VAT 포함 약750만을 공급가로 환산(÷1.1), 실지출 영수증형', ''],
  'X225-005': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약12,770만 중 도배 약600만+마루/장판 약590만 합산 약1,190만 분리(전체 공사비 아님, 방 개수·도배 천장 포함 여부 미명시 — 침실·자녀방·멀티룸 서술만, 같은 현장 욕실/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거590 별도 항목 · VAT 포함 약1,190만을 공급가로 환산(÷1.1), 실지출 영수증형', 'oh:서울 도봉구:2026-09-32py'],
  'X225-006': ['bathroom', 'remodel', 'r', -1, 'bathroom,partition', '욕실', '아파트 리모델링 영수증 항목합 약12,770만 중 욕실 약680만 분리(전체 공사비 아님, 거실 공용 욕실+침실 쪽 욕실 2칸 명시, 욕조 철거·파티션 샤워·스텝다운·레인샤워. 주의: 타일 약850만이 별도 항목이라 욕실 타일 포함 경계 불명확하고 철거·방수 포함 여부 미명시 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 포함 약680만을 공급가로 환산(÷1.1), 실지출 영수증형', 'oh:서울 도봉구:2026-09-32py'],
  'X225-007': ['window', '', 'r', -1, 'window', '창호', '아파트 리모델링 영수증 항목합 약12,770만 중 창호 약1,300만 분리(전체 공사비 아님, 교체 개수·제품·전체/부분 범위 미명시라 전체 창호 교체비로 단정 금지, 같은 현장 도배·장판/욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거590 별도 항목 · VAT 포함 약1,300만을 공급가로 환산(÷1.1), 실지출 영수증형', 'oh:서울 도봉구:2026-09-32py'],
  'X225-008': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor,ceiling', '도배·장판', '아파트 리모델링 영수증 항목합 약7,330만 중 도배 약430만+마루/장판 약480만 합산 약910만 분리(전체 공사비 아님, 방 개수·도배 천장 포함 여부 미명시 — 침실·미디어룸 서술과 거실 우물천장→평천장·화이트 벽지 서술만, 같은 현장 욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거570 별도 항목 · VAT 포함 약910만을 공급가로 환산(÷1.1), 실지출 영수증형', 'oh:경기 파주시:2026-12-34py'],
  'X225-009': ['bathroom', 'remodel', 'r', -1, 'bathroom,bathtub', '욕실', '아파트 리모델링 영수증 항목합 약7,330만 중 욕실 약430만 분리(전체 공사비 아님, 공용 욕실+안방 욕실 2칸 명시, 매립욕조·곡선볼 세면대·브론즈 유리 샤워실. 주의: 타일 약740만이 별도 항목이라 욕실 타일 포함 경계 불명확하고 철거·방수 포함 여부 미명시 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 포함 약430만을 공급가로 환산(÷1.1), 실지출 영수증형', 'oh:경기 파주시:2026-12-34py'],
};
for (const n of [224, 225]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    if (!['A', 'B'].includes(c.grade)) { drop('C/D등급'); continue; }
    const spec = EMBED_224_225[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster, wasteOverride] = spec;
    const region = /미표기/.test(c.region) ? ''
      : c.region.split(/\s+/).filter((t) => !/(동|읍|면|리)$/.test(t) || /(시|군|구)$/.test(t)).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, wasteOverride !== undefined ? wasteOverride : tri(c.waste_included), subsidy, 1, tags,
      `${region ? `${region} ` : ''}${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra226·227 (2026-12-24 임베딩) — B 12·C 1건 중 중복 제외 0건 12건
// (원복 2+도배·장판 4+욕실 4+창호 2). 임베딩 단계 URL(source·r축 url
// 필드 포함, 슬러그 디코딩)·지역·평수·금액·구성 재대조: URL 일치 0,
// 평수+금액 일치 건(X226-001 20평 400만=양천 주방·천안 전체철거·하남
// 원복 등)은 지역·구성이 달라 별개 현장. C등급 1건(영천 카페 샷시
// 원복 25평 360만, 폐기물 포함 여부 미표기)은 C 제외가 먼저다. 같은
// 현장 공종 분리행은 클러스터로 둘 다 임베딩한다(꽃메34·운중25·서창34·
// 동탄센트럴34). 꽃메34 클러스터명은 기존 광교자이34(X217-005·006, 같은
// 용인·같은 달·같은 평수이나 단지·구성 상이 별개 세대)와 충돌해 -b를
// 붙여 합치지 않는다. 범위미기록 DB행과 같은 현장인 행은 없다.
// 부가세: 포함 명시 0건이라 ÷1.1 환산 없음 — extra226 VAT 미표기·
// extra227 VAT 미포함(공급가) 전부 환산 없음(요약 명시). 지원금:
// extra226은 점포철거비·희망리턴패키지 수령 언급·지원액 미표기라 차감
// 전 공사금액 기준 subsidy=1, extra227은 언급 없음 -1. 폐기물:
// extra226 포함 명시 1, extra227 전부 null→-1(철거 별도 항목).
// 단계: extra226 시공사례 정산 공개, extra227 실지출 영수증형(항목 약
// 표기). 욕실 4건 전부 2칸 명시이나 타일 별도 항목이라 타일 포함 경계
// 불명확, 창호 2건 개소/전체 교체 미명시라 단정 금지, 서창34는 부분
// 인테리어, 목동 키즈카페는 호실 재구획 포함 caveat.
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터, 폐기물오버라이드?]
const EMBED_226_227 = {
  'X226-001': ['demolition', 'restore', 'c', 1, 'sign,furniture,partition,lighting,ceiling', '원상복구', '네일샵 철거·원상복구(앞뒤 외벽 간판 스카이 철거, 내부 집기·수납장·카운터·가벽·조명 해체, 천장 마감 해체, 천정 텍스 재시공, 벽면 페인트 시공. 바닥 마감 복구는 없어 순수 마감 원복과 직접 비교 주의), 폐기물 차량 상차·처리 포함, 점포철거비 지원 수령 언급·지원액 미표기라 차감 전 공사금액 기준 · VAT 미표기 금액(환산 없음), 시공사례 정산 공개', ''],
  'X226-002': ['demolition', 'restore', 'c', 1, 'partition,ceiling,sign', '원상복구', '두 호실 통사용 키즈카페 철거·원상복구(놀이 시설·유리 칸막이·집기 해체, 가벽·천장 철거, 외부 간판 스카이차 철거, 임대 구획대로 가벽 재시공(스터드+석고보드), 퍼티·샌딩·페인트, 천장 텍스 시공, 분전함 전기 정리. 호실 재구획이 들어 있어 순수 마감 원복보다 금액이 높을 수 있음), 폐기물 재질별 분류·트럭 반출 포함, 희망리턴패키지 지원 수령 언급·지원액 미표기라 차감 전 공사금액 기준 · VAT 미표기 금액(환산 없음), 시공사례 정산 공개', ''],
  'X227-001': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약12,470만 중 도배 약650만+마루/장판 약1,400만 합산 약2,050만 분리(전체 공사비 아님, 방 개수·도배 천장 포함 여부 미명시 — 안방·아이방 서술만, 같은 현장 욕실/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거1,000 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 용인시:2026-12-34py-b'],
  'X227-002': ['bathroom', 'remodel', 'r', -1, 'bathroom,masonry', '욕실', '아파트 리모델링 영수증 항목합 약12,470만 중 욕실 약860만 분리(전체 공사비 아님, 거실 욕실 조적벽 샤워분리+안방 욕실 매립수전 샤워 2칸 명시. 주의: 타일 약620만이 별도 항목이라 욕실 타일 포함 경계 불명확하고 철거·방수 포함 여부 미명시 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 용인시:2026-12-34py-b'],
  'X227-003': ['window', '', 'r', -1, 'window', '창호', '아파트 리모델링 영수증 항목합 약12,470만 중 창호 약1,500만 분리(전체 공사비 아님, 교체 개수·제품·전체/부분 범위 미명시 — 전실 통창 서술만이라 전체 창호 교체비로 단정 금지, 같은 현장 도배·장판/욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거1,000 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 용인시:2026-12-34py-b'],
  'X227-004': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약5,880만 중 도배 약350만+마루/장판 약350만 합산 약700만 분리(전체 공사비 아님, 방 개수·도배 천장 포함 여부 미명시, 같은 현장 욕실/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거400 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 성남시:2026-12-25py'],
  'X227-005': ['bathroom', 'remodel', 'r', -1, 'bathroom', '욕실', '아파트 리모델링 영수증 항목합 약5,880만 중 욕실 약800만 분리(전체 공사비 아님, 거실 욕실 600각 포세린·젠다이+안방 욕실 세면대 제거·샤워수전 신설 2칸 명시. 주의: 타일 약250만이 별도 항목이라 욕실 타일 포함 경계 불명확하고 철거·방수 포함 여부 미명시 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 성남시:2026-12-25py'],
  'X227-006': ['window', '', 'r', -1, 'window', '창호', '아파트 리모델링 영수증 항목합 약5,880만 중 창호 약500만 분리(전체 공사비 아님, 교체 개수·제품·전체/부분 범위 미명시 — 발코니 확장 서술만이라 전체 창호 교체비로 단정 금지, 같은 현장 도배·장판/욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거400 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 성남시:2026-12-25py'],
  'X227-007': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 부분 인테리어 영수증 항목합 약3,560만 중 도배 약320만+마루/장판 약250만 합산 약570만 분리(전체 공사비 아님, 방 개수·도배 천장 포함 여부 미명시 — 안방·서재겸드레스룸·아이방 서술만, 부분 인테리어라 전면 리모델링과 직접 비교 금지, 같은 현장 욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거280 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:인천 남동구:2026-08-34py'],
  'X227-008': ['bathroom', 'remodel', 'r', -1, 'bathroom,bathtub,partition', '욕실', '아파트 부분 인테리어 영수증 항목합 약3,560만 중 욕실 약840만 분리(전체 공사비 아님, 거실 욕실 욕조·코너장+안방 욕실 젠다이·유리파티션 샤워 2칸 명시. 주의: 타일 약70만이 별도 항목이라 욕실 타일 포함 경계 불명확하고 철거·방수 포함 여부 미명시 — 욕실 전체공사비로 단정 금지, 부분 인테리어라 전면 리모델링과 직접 비교 금지, 같은 현장 도배·장판 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:인천 남동구:2026-08-34py'],
  'X227-009': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약5,070만 중 도배 약350만+마루/장판 약400만 합산 약750만 분리(전체 공사비 아님, 방 개수·도배 천장 포함 여부 미명시 — 안방·아이방 서술만, 같은 현장 욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거440 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 화성시:2026-11-34py'],
  'X227-010': ['bathroom', 'remodel', 'r', -1, 'bathroom,bathtub,masonry,partition', '욕실', '아파트 리모델링 영수증 항목합 약5,070만 중 욕실 약320만 분리(전체 공사비 아님, 공용 욕실 욕조·조적 젠다이+안방 욕실 블랙타일·하프 조적파티션 2칸 명시. 주의: 타일 약500만이 별도 항목이라 욕실 타일 포함 경계 불명확하고 철거·방수 포함 여부 미명시 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:경기 화성시:2026-11-34py'],
};
for (const n of [226, 227]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    if (!['A', 'B'].includes(c.grade)) { drop('C/D등급'); continue; }
    const spec = EMBED_226_227[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster, wasteOverride] = spec;
    const region = /미표기/.test(c.region) ? ''
      : c.region.split(/\s+/).filter((t) => !/(동|읍|면|리)$/.test(t) || /(시|군|구)$/.test(t)).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, wasteOverride !== undefined ? wasteOverride : tri(c.waste_included), subsidy, 1, tags,
      `${region ? `${region} ` : ''}${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra228·229 (2026-12-24 임베딩, 122차) — B 2건(전체철거 1+도배·바닥 1).
// 임베딩 단계 URL(source·r축 url 필드 포함, 슬러그 디코딩)·지역·평수·
// 금액·구성 재대조: URL 일치 0, 평수+금액 일치 0건이라 별개 현장 확정.
// 부가세: 포함 명시 0건이라 ÷1.1 환산 없음 — extra228 VAT 미표기·
// extra229 VAT 미포함(공급가) 전부 환산 없음(요약 명시). 지원금:
// extra228은 폐업지원금 수령 언급·지원액 미표기라 차감 전 공사금액
// 기준 subsidy=1, extra229는 언급 없음 -1. 폐기물: extra228 포함 명시
// 1, extra229 null→-1(철거 별도 항목). 단계: extra228 시공사례 정산
// 공개, extra229 실지출 영수증형(항목 약 표기). X228-001은 원상복구
// 라벨이나 복구 마감 재시공이 없어 원복 확정 아님 — 전체철거로만 자격.
// X229-001은 본문(기존 바닥 존치)과 영수증 마루/장판 항목이 어긋나는
// 부분공사 caveat, 방 개수·도배 천장 포함 여부 미명시.
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터, 폐기물오버라이드?]
const EMBED_228_229 = {
  'X228-001': ['demolition', 'full', 'c', 1, 'sign,kitchen,partition,tile,floor', '전체철거', '분식집 철거(외부 간판 철거, 주방 설비·조리대 해체, 홀/주방 칸막이 벽 미니굴착기 해체, 벽 타일 철거, 바닥 타일·단열재 장비 해체, 출입문·유리 시트지 제거, 작업 1일. 원상복구 라벨이나 도장·텍스·바닥 마감 복구 재시공 없이 노출 천장·벽 자국·평평한 바닥 인계라 원복 확정으로 쓰지 말 것 — 전체철거로만 자격), 폐기물 분류·차량 반출 포함, 폐업지원금 수령 언급·지원액 및 차감 후 실부담 미표기라 차감 전 공사금액 기준 · VAT 미표기 금액(환산 없음), 시공사례 정산 공개', ''],
  'X229-001': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 부분공사 영수증 항목합 약2,790만 중 도배 약430만+마루/장판 약420만 합산 약850만 분리(전체 공사비 아님, 방 개수·도배 천장 포함 여부 미명시 — 안방·놀이방 서술만, 팬트리·신발장 일부 철거해 놀이방 신설한 부분공사. 주의: 본문은 기존 바닥을 살렸다고 서술하나 영수증에 마루/장판 약420만 항목이 있어 바닥 시공 범위가 본문과 어긋남 — 전면 바닥 시공비로 단정 금지), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거50 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', ''],
};
for (const n of [228, 229]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    if (!['A', 'B'].includes(c.grade)) { drop('C/D등급'); continue; }
    const spec = EMBED_228_229[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster, wasteOverride] = spec;
    const region = /미표기/.test(c.region) ? ''
      : c.region.split(/\s+/).filter((t) => !/(동|읍|면|리)$/.test(t) || /(시|군|구)$/.test(t)).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, wasteOverride !== undefined ? wasteOverride : tri(c.waste_included), subsidy, 1, tags,
      `${region ? `${region} ` : ''}${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra230·231 (2026-12-24 임베딩, 123차) — B 4건(전체철거 1+도배·바닥 1
// +욕실 1+창호 1).
// 임베딩 단계 URL(source·r축 url 필드 포함, 슬러그 디코딩)·지역·평수·
// 금액·구성 재대조: 기존 631개 고유 URL에 채택 URL 2개 미포함, 압구정·
// 문정래미안 지역 일치 0건. 평수+금액 일치는 48평 창호 1,400만 1건
// (X213-008 일산 강선마을)뿐으로 지역·현장이 달라 별개 현장 확정.
// 부가세: 포함 명시 0건이라 ÷1.1 환산 없음 — extra230 VAT 미표기·
// extra231 VAT 미포함(공급가) 전부 환산 없음(요약 명시). 지원금: 양쪽
// 언급 없음 -1. 폐기물: extra230 소운반·처리 포함 명시 1, extra231
// null→-1(철거910 별도 항목). 단계: extra230 견적 공개(계약·정산 총액
// 아님), extra231 실지출 영수증형(항목 약 표기). X230-001은 복구 마감
// 재시공이 없어 원복 확정 아님 — 전체철거로만 자격. 지역 원문이
// '서울 압구정동 노래방 B1'(구 미표기)이라 자동 추출이 '서울 노래방'이
// 되므로 지역오버라이드로 '서울 압구정동' 명시(구 추정 금지).
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터, 폐기물오버라이드?, 지역오버라이드?]
const EMBED_230_231 = {
  'X230-001': ['demolition', 'full', 'c', -1, 'partition,masonry,ceiling,floor', '전체철거', '지하1층 노래방 철거 견적(칸막이·조적벽·천정·바닥 철거 인건비 20명 500만, 폐기물 소운반 인건비 15명 300만, 폐기물 처리 2.5톤 4대 200만+혼합 폐기물 처리 2.5톤 3대 270만, 공과잡비 130만, 항목합=합계 1,400만. 도장·텍스·바닥 등 복구 마감 재시공 항목이 없어 원복 확정으로 쓰지 말 것 — 전체철거로만 자격), 폐기물 소운반·처리 포함, 지원금 언급 없음 · VAT 미표기 금액(환산 없음), 견적 단계 금액(계약·정산 총액 아님)', '', 1, '서울 압구정동'],
  'X231-001': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약13,340만 중 도배 약550만+마루/장판 약630만 합산 약1,180만 분리(전체 공사비 아님, 방 개수·도배 천장 포함 여부 미명시 — 거실 벽·천장 디아망 회벽 크림·바닥 마뷸러스 젠 서술만, 같은 현장 욕실/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거910 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:서울 송파구:2026-09-48py'],
  'X231-002': ['bathroom', 'remodel', 'r', -1, 'bathroom,masonry,bathtub,partition', '욕실', '아파트 리모델링 영수증 항목합 약13,340만 중 욕실 약530만 분리(전체 공사비 아님, 공용 욕실 조적 매립 욕조·조적 젠다이·휴젠뜨+안방 욕실 벽 철거해 세면공간 통합·조적 파티션 2칸 명시. 주의: 타일 약900만이 별도 항목이라 욕실 타일 포함 경계 불명확하고 철거·방수 포함 여부 미명시 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:서울 송파구:2026-09-48py'],
  'X231-003': ['window', '', 'r', -1, 'window', '창호', '아파트 리모델링 영수증 항목합 약13,340만 중 창호 약1,400만 분리(전체 공사비 아님, 교체 개수·제품·전체/부분 범위 미명시 — 주방 발코니 확장·넓은 창호 서술만이라 전체 창호 교체비로 단정 금지, 같은 현장 도배·장판/욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거910 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:서울 송파구:2026-09-48py'],
};
for (const n of [230, 231]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    if (!['A', 'B'].includes(c.grade)) { drop('C/D등급'); continue; }
    const spec = EMBED_230_231[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster, wasteOverride, regionOverride] = spec;
    const region = regionOverride !== undefined ? regionOverride
      : /미표기/.test(c.region) ? ''
      : c.region.split(/\s+/).filter((t) => !/(동|읍|면|리)$/.test(t) || /(시|군|구)$/.test(t)).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, wasteOverride !== undefined ? wasteOverride : tri(c.waste_included), subsidy, 1, tags,
      `${region ? `${region} ` : ''}${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra232·233 (2026-12-24 임베딩, 124차) — extra232 신규 0건, extra233
// B 3건(도배·바닥 1+욕실 1+창호 1, 같은 현장 공종 분리행 클러스터).
// 임베딩 단계 URL(source·r축 url 필드 포함, 슬러그 디코딩)·지역·평수·
// 금액·구성 재대조: 기존 고유 URL 493개에 채택 URL 미포함, 길음 지역
// 일치 0건, 32평+760/320/1,100만 평수·금액 일치 0건이라 별개 현장 확정
// (성북구 기존 행은 33평·43평·17평 등 평수·금액·구성 상이).
// 부가세: 포함 명시 0건이라 ÷1.1 환산 없음 — extra233 VAT 미포함
// (공급가) 환산 없음(요약 명시). 지원금: 언급 없음 -1(차감 전 총액
// 기준, 지원금 차감 없음). 폐기물: null→-1(철거290 별도 항목).
// 단계: 실지출 영수증형(항목 약 표기). 욕실 2칸 명시이나 타일650 별도
// 항목이라 타일 포함 경계 불명확, 창호 개소/전체 교체 미명시라 단정 금지.
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터, 폐기물오버라이드?]
const EMBED_232_233 = {
  'X233-001': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·장판', '아파트 리모델링 영수증 항목합 약7,310만 중 도배 약320만+마루/장판 약440만 합산 약760만 분리(전체 공사비 아님, 방 개수·도배 천장 포함 여부 미명시 — 안방·작업방 도배지, 거실·안방 우드 마루 서술만, 같은 현장 욕실/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거290 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:서울 성북구:2026-09-32py'],
  'X233-002': ['bathroom', 'remodel', 'r', -1, 'bathroom,bathtub,tile', '욕실', '아파트 리모델링 영수증 항목합 약7,310만 중 욕실 약320만 분리(전체 공사비 아님, 거실 욕실 600각 타일·욕조+안방 욕실 그린 모자이크 젠다이 2칸 명시. 주의: 타일 약650만이 별도 항목이라 욕실 타일 포함 경계 불명확하고 철거·방수 포함 여부 미명시 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·장판/창호 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:서울 성북구:2026-09-32py'],
  'X233-003': ['window', '', 'r', -1, 'window', '창호', '아파트 리모델링 영수증 항목합 약7,310만 중 창호 약1,100만 분리(전체 공사비 아님, 교체 개수·제품·전체/부분 범위 미명시 — 안방·작업방 노후 샷시 교체, 거실 발코니 확장 서술만이라 전체 창호 교체비로 단정 금지, 같은 현장 도배·장판/욕실 행과 클러스터), 항목 전부 약 표기, 폐기물 처리 포함 여부 미명시 — 철거290 별도 항목 · VAT 미포함 금액(공급가, 환산 없음), 실지출 영수증형', 'oh:서울 성북구:2026-09-32py'],
};
for (const n of [232, 233]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    if (!['A', 'B'].includes(c.grade)) { drop('C/D등급'); continue; }
    const spec = EMBED_232_233[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster, wasteOverride] = spec;
    const region = /미표기/.test(c.region) ? ''
      : c.region.split(/\s+/).filter((t) => !/(동|읍|면|리)$/.test(t) || /(시|군|구)$/.test(t)).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, wasteOverride !== undefined ? wasteOverride : tri(c.waste_included), subsidy, 1, tags,
      `${region ? `${region} ` : ''}${c.pyung}평 ${label}`, note, cluster]);
  }
}

// extra234·235 (2026-12-24 임베딩, 125차) — extra234 신규 0건, extra235
// B 7건(도배·바닥 2+욕실 2+주방 2+창호 1, 현장 2곳 공종 분리행 클러스터).
// 임베딩 단계 URL(source·r축 url 필드 포함, 슬러그 디코딩)·지역·평수·
// 금액·구성 재대조: 기존 고유 URL 494개에 채택 URL 2개 미포함, 강남14·
// 안양18 지역·평수 일치 0건, 금액 일치는 창호310만 1건뿐(X223-005 안양
// 31평 욕실 — 공종·평수·지역 상이)이라 별개 현장 확정.
// 부가세: 포함 명시 0건이라 ÷1.1 환산 없음 — extra235 전부 VAT 별도
// (공급가) 환산 없음(요약 명시). 지원금: 언급 없음 -1. 폐기물: 분리행
// total 미포함 명시(false)라 0 — 철거·폐기 공종 별도(강남 약2.5톤92만·
// 안양 약2.25톤67.5만), null 아님. 단계: 실견적 공개·실측 후 정산 견적
// 단계(계약·정산 총액 아님), 코디비·현장관리 별도라 분리행에 미포함.
// 강남 창호는 틀 유지·유리 교체만이라 전체 창호 교체 단가와 비교 금지,
// 안양 욕실은 덧방·방수 제외·타일 인건비 별도라 전체공사비 단정 금지.
// [trade, scope, place, subsidy, tags, 제목라벨, 범위요약, 클러스터, 폐기물오버라이드?]
const EMBED_234_235 = {
  'X235-001': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·바닥', '아파트 실견적 시공총액 3,758.2만 중 도배310만+바닥358만 합산668만 분리(전체 공사비 아님, 방2 벽·천장 실크 약185㎡293만+기존 벽지 제거17만 천장 포함 명시, 바닥 거실·주방·방2 약56㎡280만+본드자국 갈기·면고르기63만+난방배관 복구 예비비15만 — 안 쓰면 정산 제외, 같은 현장 욕실/주방/창호 행과 클러스터), 폐기물 약2.5톤92만은 철거·폐기 공종 별도라 분리행 미포함 · VAT 별도 금액(공급가, 환산 없음), 실측 후 정산 견적 단계 금액(정산 아님)', 'jj:서울 강남구:2026-12-14py'],
  'X235-002': ['bathroom', 'remodel', 'r', -1, 'bathroom,tile,showerbooth', '욕실', '아파트 실견적 시공총액 3,758.2만 중 욕실579만 분리(전체 공사비 아님, 욕실 1칸 명시, 방수20만+경량 세라믹 조적45만+벽타일 대형 약17㎡220만+바닥타일39만+샤워부스40만(욕조 없음)+도기·수전163만+평천장25만+환풍기·액세서리27만, 욕실 전체철거30만은 철거 공종 별도라 미포함, 같은 현장 도배·바닥/주방/창호 행과 클러스터), 폐기물 약2.5톤92만은 철거·폐기 공종 별도라 분리행 미포함 · VAT 별도 금액(공급가, 환산 없음), 실측 후 정산 견적 단계 금액(정산 아님)', 'jj:서울 강남구:2026-12-14py'],
  'X235-003': ['kitchen', 'remodel', 'r', -1, 'kitchen,sink,builtin', '주방', '아파트 실견적 시공총액 3,758.2만 중 주방567만 분리(전체 공사비 아님, 11자 싱크대 상·하부장+맞은편 수납·가전장360만+세라믹 상판 약5m175만+사각 싱크볼24만+인덕션 설치·결선8만, 싱크대 길이 미명시·상판 약5m만, 수전 기존 재사용·인덕션 본체 고객 구매 제외, 신발장·붙박이장 등 가구 별도, 같은 현장 도배·바닥/욕실/창호 행과 클러스터), 폐기물 약2.5톤92만은 철거·폐기 공종 별도라 분리행 미포함 · VAT 별도 금액(공급가, 환산 없음), 실측 후 정산 견적 단계 금액(정산 아님)', 'jj:서울 강남구:2026-12-14py'],
  'X235-004': ['window', '', 'r', -1, 'window', '창호', '아파트 실견적 시공총액 3,758.2만 중 창호310만 분리(전체 공사비 아님, 샷시 유리 교체 복층 로이유리 거실·방·확장 구간 약22㎡220만+샷시 틀 필름90만, 틀 전체 교체 제외·틀 유지 원문 명시라 전체 창호 교체 단가와 비교 금지, 같은 현장 도배·바닥/욕실/주방 행과 클러스터), 폐기물 약2.5톤92만은 철거·폐기 공종 별도라 분리행 미포함 · VAT 별도 금액(공급가, 환산 없음), 실측 후 정산 견적 단계 금액(정산 아님)', 'jj:서울 강남구:2026-12-14py'],
  'X235-005': ['wallpaper', 'finish', 'r', -1, 'wallpaper,floor', '도배·바닥', '아파트 실견적 시공총액 2,503.409만 중 도배253.227만+바닥298.95만 합산552.177만 분리(전체 공사비 아님, 방3 벽·천장 실크 약176㎡226.8만+기존 벽지 제거26.427만 천장 포함 명시, 바닥 강마루 방3·거실·주방·복도 약51.3㎡230.85만+면고르기51.3만+문턱 제거16.8만, 같은 현장 욕실/주방 행과 클러스터), 폐기물 약2.25톤67.5만은 철거·폐기 공종 별도라 분리행 미포함 · VAT 별도 금액(공급가, 환산 없음), 실측 후 정산 견적 단계 금액(정산 아님)', 'jj:경기 안양시:2026-12-18py'],
  'X235-006': ['bathroom', 'remodel', 'r', -1, 'bathroom,tile,showerbooth', '욕실', '아파트 실견적 시공총액 2,503.409만 중 욕실259.71만 분리(전체 공사비 아님, 욕실 1칸 명시, 벽타일 덧방 약20.3㎡54.81만+바닥타일 덧방 약4.8㎡12.96만+샤워부스40만+양변기·세면대·수전72만+설비 품32만+평천장25만+환풍기·액세서리27만, 주의: 타일 시공 인건비는 타일 공종259.47만에 욕실·주방·현관·발코니 합산 별도라 미포함, 방수 재시공 덧방 기준 제외, 욕조·도기 철거10만 철거 공종 별도 — 욕실 전체공사비로 단정 금지, 같은 현장 도배·바닥/주방 행과 클러스터), 폐기물 약2.25톤67.5만은 철거·폐기 공종 별도라 분리행 미포함 · VAT 별도 금액(공급가, 환산 없음), 실측 후 정산 견적 단계 금액(정산 아님)', 'jj:경기 안양시:2026-12-18py'],
  'X235-007': ['kitchen', 'remodel', 'r', -1, 'kitchen,sink,builtin', '주방', '아파트 실견적 시공총액 2,503.409만 중 주방433.612만 분리(전체 공사비 아님, ㄱ자 싱크대 상·하부장 약3.54m287.448만+인조대리석 상판 약3.54m94.164만+사각 싱크볼24만+후드20만+인덕션 설치·결선8만, 형태 ㄱ자·길이 약3.54m 명시(추정), 주방 수전 미명시·주방벽타일 타일 공종 별도·인덕션 본체 고객 구매 제외, 같은 현장 도배·바닥/욕실 행과 클러스터), 폐기물 약2.25톤67.5만은 철거·폐기 공종 별도라 분리행 미포함 · VAT 별도 금액(공급가, 환산 없음), 실측 후 정산 견적 단계 금액(정산 아님)', 'jj:경기 안양시:2026-12-18py'],
};
for (const n of [234, 235]) {
  for (const c of read(`quote-cases-extra${n}.json`).cases) {
    collected += 1;
    if (!['A', 'B'].includes(c.grade)) { drop('C/D등급'); continue; }
    const spec = EMBED_234_235[c.id];
    if (!spec) { drop('임베딩 명세 없음'); continue; }
    const [trade, scope, place, subsidy, tags, label, note, cluster, wasteOverride] = spec;
    const region = /미표기/.test(c.region) ? ''
      : c.region.split(/\s+/).filter((t) => !/(동|읍|면|리)$/.test(t) || /(시|군|구)$/.test(t)).slice(0, 2).join(' ');
    const amount = Math.round((c.total_man / (c.vat_included === true ? 1.1 : 1)) * 10) / 10;
    rows.push([c.id, trade, scope, c.pyung, amount, amount, c.grade,
      region, place, wasteOverride !== undefined ? wasteOverride : tri(c.waste_included), subsidy, 1, tags,
      `${region ? `${region} ` : ''}${c.pyung}평 ${label}`, note, cluster]);
  }
}

// 범위확인 행과 같은 현장인 범위미기록 행 제거 (라운드34) — extra4 청년철거
// B사례 6건이 interior(moco100) 수집분과 같은 현장(공종·평수·금액·지역 일치)
// 이라, 범위·폐기물이 확인된 extra4 행만 남기고 미기록 중복을 뺀다.
{
  const detailKeys = new Set(rows.filter((r) => r[11] === 1).map((r) => `${r[1]}|${r[3]}|${r[4]}|${r[7]}`));
  // extra190 경기 4건은 DB행 지역 표기가 달라(광명시/경기/화성시/시흥시 vs
  // 경기 광명시/성남시/화성시/시흥시) 키가 안 맞아 같은 현장을 명시한다:
  // X190-001=DB-216, X190-005=DB-225, X190-011=DB-151, X190-012=DB-166.
  // extra218 X218-001(중랑27 전체철거270)=DB-34도 같은 현장이라 명시한다
  // (키도 일치하지만 범위확인 행 대체임을 남긴다).
  const sameSiteDb = new Set(['DB-216', 'DB-225', 'DB-151', 'DB-166', 'DB-34']);
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    const r = rows[i];
    if (r[11] === 0 && (detailKeys.has(`${r[1]}|${r[3]}|${r[4]}|${r[7]}`) || sameSiteDb.has(r[0]))) {
      console.warn(`범위미기록 중복 제거: ${r[0]} (범위확인 행과 같은 현장)`);
      rows.splice(i, 1);
      drop('범위확인 행과 같은 현장 중복');
    }
  }
}

// 중복 점검 (같은 지역·평수·금액·범위) — 수집 단계에서 제거됐어야 하므로 경고만 남긴다
const seen = new Map();
for (const r of rows) {
  const key = `${r[1]}|${r[2]}|${r[3]}|${r[4]}|${r[7]}`;
  if (seen.has(key)) console.warn(`중복 의심: ${seen.get(key)} / ${r[0]} (${key})`);
  seen.set(key, r[0]);
}

const detail1 = rows.filter((r) => r[11] === 1).length;
const meta = {
  collected,
  embedded: rows.length,
  detail: detail1,
  nodetail: rows.length - detail1,
  excluded,
};
const out = `// 자동 생성 파일 — 직접 고치지 마세요. 생성: node scripts/build-reference-pool.mjs
// 수집 풀 ${meta.collected}건 중 A/B·총액·평수·범위 확인 ${meta.detail}건 + 범위 상세 미기록
// 시공사례 ${meta.nodetail}건 = ${meta.embedded}건 임베딩. 제외: ${Object.entries(excluded).map(([k, v]) => `${k} ${v}`).join(' · ')}.
// 튜플: [id, trade, scope, 평수, 총액하한(만), 총액상한(만), 등급, 지역, 장소(c/r/''), 폐기물(1/0/-1/-2추정별도), 지원금(1/0/-1/-2차감추정), 범위확인(1/0), 품목태그, 제목, 범위요약, 클러스터(같은 현장 공종 행 묶음, 없으면 '')]
// 금액은 지원금 차감 전 총액 기준. 개인정보·URL·업체명 없음.
export const POOL_META = ${JSON.stringify(meta)};
export const POOL_ROWS = [
${rows.map((r) => `  ${JSON.stringify(r)},`).join('\n')}
];
`;
writeFileSync(join(here, '..', 'src', 'lib', 'referencePool.js'), out);
console.log(`수집 ${meta.collected}건 → 임베딩 ${meta.embedded}건 (범위확인 ${meta.detail} · 범위미기록 ${meta.nodetail})`);
console.log('제외:', excluded);
console.log(`referencePool.js ${(Buffer.byteLength(out) / 1024).toFixed(1)}KB`);
