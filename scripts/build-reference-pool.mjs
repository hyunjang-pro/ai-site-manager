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

// 범위확인 행과 같은 현장인 범위미기록 행 제거 (라운드34) — extra4 청년철거
// B사례 6건이 interior(moco100) 수집분과 같은 현장(공종·평수·금액·지역 일치)
// 이라, 범위·폐기물이 확인된 extra4 행만 남기고 미기록 중복을 뺀다.
{
  const detailKeys = new Set(rows.filter((r) => r[11] === 1).map((r) => `${r[1]}|${r[3]}|${r[4]}|${r[7]}`));
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    const r = rows[i];
    if (r[11] === 0 && detailKeys.has(`${r[1]}|${r[3]}|${r[4]}|${r[7]}`)) {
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
