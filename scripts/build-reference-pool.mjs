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
    const cluster = marginZero ? `jj:${region}:${String(c.date || '').slice(0, 7)}` : /디자인무디/.test(c.source || '') ? `dm:${region}:${String(c.date || '').slice(0, 7)}` : '';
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
  'X204-003': ['demolition', 'partial', 'r', -1, 'floor', '부분철거', '아파트 리모델링 견적 중 바닥 부분철거만 견적 단계(기존 마루 철거·바닥 샌딩 실측 15평, 분양 33평 아님, 신규 강마루 시공 별도), 폐기물 처리 포함 여부 미명시 · 부가세 별도 금액(공급가), 견적 단계 금액(정산 아님), 전체철거 단가와 비교 금지', ''],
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

// 범위확인 행과 같은 현장인 범위미기록 행 제거 (라운드34) — extra4 청년철거
// B사례 6건이 interior(moco100) 수집분과 같은 현장(공종·평수·금액·지역 일치)
// 이라, 범위·폐기물이 확인된 extra4 행만 남기고 미기록 중복을 뺀다.
{
  const detailKeys = new Set(rows.filter((r) => r[11] === 1).map((r) => `${r[1]}|${r[3]}|${r[4]}|${r[7]}`));
  // extra190 경기 4건은 DB행 지역 표기가 달라(광명시/경기/화성시/시흥시 vs
  // 경기 광명시/성남시/화성시/시흥시) 키가 안 맞아 같은 현장을 명시한다:
  // X190-001=DB-216, X190-005=DB-225, X190-011=DB-151, X190-012=DB-166.
  const sameSiteDb = new Set(['DB-216', 'DB-225', 'DB-151', 'DB-166']);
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
