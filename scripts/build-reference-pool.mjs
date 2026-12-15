// 유사사례 풀 생성 (라운드32) — 수집 케이스 509건에서 앱에 임베딩할 실사례만 정제한다.
//
// 입력: ~/workspace/ai-site-manager/{interior-quote-db-2026,quote-cases-extra,
//        quote-cases-r14,quote-cases-extra2,quote-cases-r18,quote-cases-r19,
//        quote-cases-r20,quote-cases-r21,quote-cases-r22,quote-cases-r23,quote-cases-r24,
//        quote-cases-r25,quote-cases-r26,quote-cases-r27,quote-cases-r28}.json (총 509건)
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
for (const file of ['quote-cases-extra.json', 'quote-cases-r14.json', 'quote-cases-extra2.json', 'quote-cases-r18.json', 'quote-cases-r19.json', 'quote-cases-r20.json', 'quote-cases-r21.json', 'quote-cases-r22.json', 'quote-cases-r23.json', 'quote-cases-r24.json', 'quote-cases-r25.json', 'quote-cases-r26.json', 'quote-cases-r27.json', 'quote-cases-r28.json', 'quote-cases-r29.json', 'quote-cases-r30.json', 'quote-cases-r31.json', 'quote-cases-r32.json']) {
  for (const c of read(file).cases) {
    collected += 1;
    if (!['A', 'B'].includes(c.grade)) { drop('C/D등급'); continue; }
    if (c.type === '폐기물처리') { drop('폐기물 톤수 없음'); continue; }
    if (c.amount_unit !== 'total') { drop('총액 아님(단가)'); continue; }
    const low = c.amount || c.amount_low;
    const high = c.amount || c.amount_high;
    if (!low || !high) { drop('금액 없음'); continue; }
    if (!c.pyeong) { drop('평수 없음'); continue; }
    if (!c.scope) { drop('scope 없음'); continue; }
    const [trade, rawScope] = TYPE_MAP[c.type] || [];
    if (!trade) { drop('공종 매핑 없음'); continue; }
    // 전체철거 오라벨 재분류 (라운드20) — 비고 스스로 부분범위라고 말하면 부분철거다
    const scope = rawScope === 'full' && /실제 범위는[^.]*만|실제 부분범위|부분범위에|벽·바닥 철거 없음|바닥 보양 후 존치/.test(c.scope || '')
      ? 'partial' : rawScope;
    const typeLabel = scope !== rawScope ? '부분철거' : c.type;
    const region = regionOf(c.region, c.province);
    rows.push([
      c.id, trade, scope, Math.round(c.pyeong * 10) / 10, man(low), man(high), c.grade,
      region, placeOf(`${c.scope} ${c.title || ''}`), tri(c.waste_included), tri(c.subsidy_applied),
      1, tagsOf(c.scope), `${region ? `${region} ` : ''}${c.pyeong}평 ${typeLabel}`, cleanNote(c.scope),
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
  const [trade, scope] = TYPE_MAP[c.type] || [];
  if (!trade) { drop('공종 매핑 없음'); continue; }
  const sourceRegion = String(c.source || '').replace(/^moco100\s*/, '').trim();
  const region = regionOf(c.region, c.province) || (sourceRegion.includes('/') ? '여러 지역' : sourceRegion);
  // 제목에서 지역·평수·기간·금액·지원금 꼬리를 걷어낸 품목 요약만 남긴다
  const note = cleanNote(String(c.title || '')
    .replace(/\s*[가-힣]+시\s*·.*$/, '')
    .replace(/지원금.*$/, ''), 48);
  rows.push([
    `DB-${i + 1}`, trade, scope, Math.round(c.pyeong * 10) / 10, man(c.amount), man(c.amount), 'B',
    region, placeOf(c.title), -1, /지원금/.test(c.title || '') ? 1 : -1,
    0, tagsOf(c.title), `${region ? `${region} ` : ''}${c.pyeong}평 ${c.type}`, note,
  ]);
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
// 튜플: [id, trade, scope, 평수, 총액하한(만), 총액상한(만), 등급, 지역, 장소(c/r/''), 폐기물(1/0/-1), 지원금(1/0/-1), 범위확인(1/0), 품목태그, 제목, 범위요약]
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
