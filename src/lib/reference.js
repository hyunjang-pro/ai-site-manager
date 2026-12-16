// 유사사례 — 수집 풀 509건에서 정제한 실사례 풀(referencePool.js, A/B·총액·평수 기준
// 316건: 범위확인 118 + 범위 상세 미기록 시공사례 198)이 1순위이고, 아래 REFERENCE_CASES
// 44건은 기존 시세 참고(C/D 포함)라 실사례가 부족할 때만 분리 표시로 붙인다.
// 금액 단위: 만원, 지원금 차감 전 총액 기준. grade: A=공개 견적서, B=실제 공사비,
// C=업체 가격표, D=시세 추정. 풀 생성: node scripts/build-reference-pool.mjs
import { POOL_META, POOL_ROWS } from './referencePool.js';
import { stripNegatedScope } from './engine/text.js';
import { resolvePlace } from './place.js';
import { distributionStats } from './benchmark.js';
export { POOL_META };
export const REFERENCE_CASES = [
  // 철거 (평)
  { id: 'D-02', trade: 'demolition', size: 34, unit: '평', title: '김포 34평 아파트 철거', low: 115, high: 115, note: '폐기물 1.7톤 · 사다리차 소형 2회 포함', grade: 'A', source: '집지니 2026.10' },
  { id: 'D-01', trade: 'demolition', size: 33, unit: '평', title: '시흥 33평 아파트 철거 (욕실 2곳)', low: 298, high: 298, note: '폐기물 2.9톤 · 자재 양중 15만 별도', grade: 'A', source: '집지니 2026.11' },
  { id: 'D-03', trade: 'demolition', size: 25, unit: '평', title: '용인 25평 아파트 철거', low: 297, high: 297, note: '폐기물 4.16톤(0.17톤/평) · 사다리차 대형', grade: 'A', source: '집지니 2026.11' },
  { id: 'D-04', trade: 'demolition', size: 88, unit: '평', title: '마곡 88평 상가 철거 + 원상복구', low: 950, high: 3250, note: '철거 950 + 원복 2,300', grade: 'B', source: '서울디자인 2022' },
  { id: 'R-01', trade: 'demolition', size: 15, unit: '평', title: '안동 상가 원상복구 (평당 18~28만)', low: 270, high: 420, note: '15평 환산 · 지역 시세', grade: 'D', source: '지역 집계' },
  { id: 'R-02', trade: 'demolition', size: 20, unit: '평', title: '예천 상가 1층 철거', low: 380, high: 560, note: '경량벽체·천장, 집게차 1회 포함', grade: 'C', source: '경북 시세 집계 2026' },
  // 2026-12-15 추가 수집 52건 중 scope가 비교적 명확한 B/C 사례만 보강(안동 실계약은 없음)
  { id: 'D-05', trade: 'demolition', size: 32, unit: '평', title: '천안 빵집 카페 전체 철거', low: 240, high: 240, note: '가벽·바닥·벽체·붙박이가구·간판·시트지, 폐기물 포함', grade: 'B', source: '청년철거 시공사례 2026' },
  { id: 'D-06', trade: 'demolition', size: 32, unit: '평', title: '부산 아파트 실내 철거(일부 천장·가벽)', low: 140, high: 140, note: '부분 포함 scope라 전체철거 표준보다 가벼움, 폐기물 포함', grade: 'B', source: '추가 수집 B사례 2026' },
  { id: 'D-07', trade: 'demolition', size: 27, unit: '평', title: '광주 아파트 전체 철거', low: 426, high: 426, note: '베란다 확장·타일·몰딩·바닥·화장실 포함, 폐기물 포함', grade: 'B', source: '추가 수집 B사례 2026' },
  { id: 'R-03', trade: 'demolition', size: 40, unit: '평', title: '인천 학원 원상복구', low: 480, high: 480, note: '상가 원상복구 실공사비', grade: 'B', source: '추가 수집 B사례 2026' },
  { id: 'R-04', trade: 'demolition', size: 20, unit: '평', title: '인천 키즈카페 원상복구', low: 240, high: 240, note: '상가 원상복구 실공사비', grade: 'B', source: '추가 수집 B사례 2026' },

  // 욕실 (칸)
  { id: 'B-01', trade: 'bathroom', size: 1, unit: '칸', title: '24평 구축 욕실 올철거 (300×600)', low: 350, high: 350, note: '포세린+젠다이 졸리컷 30만 포함', grade: 'B', source: '블로그 시공후기 2022' },
  { id: 'B-03', trade: 'bathroom', size: 1, unit: '칸', title: '부산 600각 포세린 올철거', low: 556, high: 556, note: '도막방수 3회 · 천장돔 포함', grade: 'B', source: '업체 견적서 2023' },
  { id: 'B-04', trade: 'bathroom', size: 1, unit: '칸', title: '청주 25평 욕실(도기)+타일', low: 383, high: 383, note: '타일공 3일 · 방수 2회 · 도기 교체', grade: 'A', source: '집지니 2026.08' },
  { id: 'B-05', trade: 'bathroom', size: 1, unit: '칸', title: '김포 34평 안방 욕실', low: 326, high: 326, note: '도기 135 + 타일 166 + 수전·배관 25', grade: 'A', source: '집지니 2026.10' },
  { id: 'B-02', trade: 'bathroom', size: 1, unit: '칸', title: '23평 욕실 덧방 (600각)', low: 330, high: 380, note: '철거·방수 생략, 타일공 98만', grade: 'B', source: '시공후기 2025' },
  { id: 'B-06', trade: 'bathroom', size: 1, unit: '칸', title: '대구 욕실 올철거·방수', low: 330, high: 450, note: '전체 타일 철거·3차 도막 방수·고급 기구, 옵션 시 450만 이상', grade: 'C', source: '대구 업체 가격표 2026' },
  { id: 'B-07', trade: 'bathroom', size: 1, unit: '칸', title: '대구 욕실 표준 덧방', low: 200, high: 270, note: '기존 타일 유지·300×600·기본 도기 교체', grade: 'C', source: '대구 업체 가격표 2026' },

  // 주방 (m)
  { id: 'K-02', trade: 'kitchen', size: 3.9, unit: 'm', title: '양천 3.9m 전체 교체', low: 350, high: 350, note: '상하부장+상판+후드+철거·폐기', grade: 'B', source: '업체 3안 비교 2026' },
  { id: 'K-03', trade: 'kitchen', size: 3.2, unit: 'm', title: '싱크대 도급 80만/m', low: 300, high: 350, note: '3.2m 256 + 철거 45 수준', grade: 'A', source: '집지니 2026' },
  { id: 'K-01', trade: 'kitchen', size: 6.1, unit: 'm', title: '일산 34평 주방 전체', low: 690, high: 690, note: '부가세 포함 · 미드웨이·신발장 포함', grade: 'B', source: '업체 견적표 2026.03' },
  { id: 'K-06', trade: 'kitchen', size: 3.2, unit: 'm', title: '싱크대 274건 중간값', low: 451, high: 451, note: '34평 아일랜드·키큰장 없음 기준', grade: 'D', source: '얼마드나 2026.09' },

  // 도배·장판 (평)
  { id: 'W-02a', trade: 'wallpaper', size: 24, unit: '평', title: '24평 합지 + 1.8T', low: 149, high: 149, note: '공급가 · 철거 별도', grade: 'B', source: '셀핀 2023' },
  { id: 'W-02b', trade: 'wallpaper', size: 24, unit: '평', title: '24평 실크 + 2.2T', low: 245, high: 245, note: '공급가 · 철거 별도', grade: 'B', source: '셀핀 2023' },
  { id: 'W-03', trade: 'wallpaper', size: 24, unit: '평', title: '24평 하우스텝 실제 계약', low: 149, high: 149, note: '퍼티 33만 추가된 실제 금액', grade: 'B', source: '하우스텝 2021' },
  { id: 'W-05', trade: 'wallpaper', size: 32, unit: '평', title: '32평 실크 도배', low: 250, high: 250, note: '실크 도배만', grade: 'B', source: '시공후기' },
  { id: 'W-06', trade: 'wallpaper', size: 15, unit: '평', title: '15평 합지+장판 (원룸)', low: 120, high: 165, note: '엘베 없음 3층 · 계단 운반 포함', grade: 'C', source: '경북 시세 집계 2026' },
  // 장판만 실사례가 풀에 없어 빈 화면이던 것 (라운드22) — 업체 공개 패키지가를 시세 참고로만 분리 표시
  { id: 'W-07', trade: 'wallpaper', size: 24, unit: '평', title: '24평형 기본 장판만 패키지', low: 100, high: 100, note: '장판만 · 기본 장판 1일 시공 패키지 공개가, 기존 장판 철거·가구 이동 포함 여부 미표기', grade: 'C', source: '업체 패키지 공개가 2026' },

  // 타일·방수
  { id: 'T-01', trade: 'tilewaterproof', size: 2, unit: '평', title: '베란다 6㎡ 방수+타일', low: 70, high: 95, note: '철거+방수 2회+물 채워 누수 확인', grade: 'C', source: '지역 업체 견적 2026' },
  { id: 'T-02', trade: 'tilewaterproof', size: 6, unit: '평', title: '옥상 20㎡ 우레탄 방수', low: 110, high: 160, note: '2회 도포+보강테이프, 담수 별도', grade: 'C', source: '경북 시세 집계 2026' },
  { id: 'T-03', trade: 'tilewaterproof', size: 1.2, unit: '평', title: '욕실 바닥 4㎡ 타일만', low: 38, high: 60, note: '철거 없이 덧방 기준', grade: 'D', source: '지역 집계' },

  // 미장·바닥
  { id: 'P-01', trade: 'plaster', size: 6, unit: '평', title: '거실 20㎡ 바닥 미장', low: 50, high: 72, note: '고강도 몰탈 30mm + 굳히기(양생) 3일', grade: 'C', source: '경북 시세 집계 2026' },
  { id: 'P-02', trade: 'plaster', size: 12, unit: '평', title: '상가 40㎡ 미장+레벨', low: 90, high: 130, note: '전면 메쉬 포함', grade: 'C', source: '지역 업체 견적 2026' },

  // 창호·발코니
  { id: 'C-01', trade: 'window', size: 2, unit: '평', title: '발코니 6㎡ 시스템창', low: 150, high: 210, note: '3중 로이유리 · 방충망 포함', grade: 'C', source: '경북 시세 집계 2026' },
  { id: 'C-02', trade: 'window', size: 4, unit: '평', title: '아파트 창호 12㎡ 교체', low: 300, high: 390, note: 'PVC 이중창 기준', grade: 'C', source: '지역 업체 견적 2026' },

  // 폐기물
  { id: 'G-01', trade: 'waste', size: 2, unit: '톤', title: '폐기물 2톤 수거·처리', low: 60, high: 85, note: '종류별 분리 기준, 1톤차 1대', grade: 'C', source: '2026 처리단가 기준' },
  { id: 'G-02', trade: 'waste', size: 5, unit: '톤', title: '상가 철거 폐기물 5톤', low: 170, high: 240, note: '2.5톤차 2대 · 혼합 반출 시 +40%', grade: 'C', source: '2026 처리단가 기준' },

  // 인력
  { id: 'L-01', trade: 'labor', size: 3, unit: '명', title: '일용 3명 1일 파견', low: 72, high: 84, note: '기공1+보조2, 식대 포함', grade: 'C', source: '경북 인력사무소 시세 2026' },
  { id: 'L-02', trade: 'labor', size: 2, unit: '명', title: '철거 인력 2명 3일', low: 130, high: 165, note: '4대보험·안전관리 포함', grade: 'C', source: '경북 인력사무소 시세 2026' },

  // 부분 수선
  { id: 'S-01', trade: 'repair', size: 1, unit: '개소', title: '문틀 교체 1개소', low: 15, high: 25, note: '문틀+몰딩 마감', grade: 'C', source: '지역 시세 집계 2026' },
  { id: 'S-02', trade: 'repair', size: 3, unit: '개소', title: '욕실 실리콘·타일 보수 3개소', low: 28, high: 45, note: '줄눈·실리콘 재시공', grade: 'C', source: '지역 시세 집계 2026' },

  // 복합 인테리어 (평)
  { id: 'M-01', trade: 'combined', size: 15, unit: '평', title: '안동 15평 전체 인테리어', low: 1450, high: 2100, note: '철거+도배+욕실1+주방, 엘베 없음', grade: 'C', source: '경북 시세 집계 2026' },
  { id: 'M-02', trade: 'combined', size: 24, unit: '평', title: '24평 복합(도배+욕실+주방)', low: 2100, high: 2900, note: '부분 철거 · 창호 제외', grade: 'C', source: '경북 시세 집계 2026' },
  { id: 'M-03', trade: 'combined', size: 32, unit: '평', title: '32평 아파트 전체 리모델링', low: 3000, high: 4500, note: '철거+도배+욕실2+주방+바닥', grade: 'D', source: '지역 집계' },
];

// 사례 메타 — scope(마감/뜯기만/원복)·장소(주거/상가)·지역·폐기물 포함 여부.
// 규모 거리만으로 정렬하면 원복 현장에 마감 사례가 붙는다. 매칭에 이 값들을 쓴다.
const CASE_META = {
  'D-02': { scope: 'full', place: 'residential', region: '김포', waste: true },
  'D-01': { scope: 'full', place: 'residential', region: '시흥', waste: true },
  'D-03': { scope: 'full', place: 'residential', region: '용인', waste: true },
  'D-04': { scope: 'restore', place: 'commercial', region: '서울', waste: null },
  'R-01': { scope: 'restore', place: 'commercial', region: '안동', waste: null },
  'R-02': { scope: 'full', place: 'commercial', region: '예천', waste: true },
  'D-05': { scope: 'full', place: 'commercial', region: '천안', waste: true },
  'D-06': { scope: 'finish', place: 'residential', region: '부산', waste: true },
  'D-07': { scope: 'full', place: 'residential', region: '광주', waste: true },
  'R-03': { scope: 'restore', place: 'commercial', region: '인천', waste: null },
  'R-04': { scope: 'restore', place: 'commercial', region: '인천', waste: null },
  'B-02': { scope: 'overlay', place: 'residential', region: '', waste: false },
  'B-07': { scope: 'overlay', place: 'residential', region: '대구', waste: false },
  // 올철거성 시세 참고 — 범위 미표기라 덧방 목록에 섞이던 것 (라운드20 P1-3)
  'B-01': { scope: 'remodel', place: 'residential', region: '', waste: null },
  'B-03': { scope: 'remodel', place: 'residential', region: '부산', waste: null },
  'B-04': { scope: 'remodel', place: 'residential', region: '청주', waste: null },
  'B-05': { scope: 'remodel', place: 'residential', region: '김포', waste: null },
  'B-06': { scope: 'remodel', place: 'residential', region: '대구', waste: null },
  'W-06': { scope: 'finish', place: 'residential', region: '경북', waste: null },
};
const GYEONGBUK = /안동|예천|경북|대구|구미|포항|경주|영주|문경|상주|김천|영천|경산|의성|청송|영양|봉화|울진|칠곡|성주|고령|청도|군위/;
export const GRADE_LABEL = { A: '실제 견적서', B: '실제 공사비', C: '업체 가격표', D: '시세 추정', 우리: '우리 완료 현장' };
export const SCOPE_LABEL = { restore: '복구까지', strip: '뜯기만', finish: '마감재만', full: '전체 철거', partial: '품목 철거', overlay: '덧방', structural: '건물 전체', remodel: '올수리' };

// 전체철거 오라벨 재분류 (라운드20 P1-3) — 수집 유형은 전체철거인데 비고 스스로
// 부분범위라고 말하는 행(R14-005·R14-008·R19-013)은 부분철거로 읽는다.
// 유형 라벨이 아니라 실제 범위 서술이 기준이다. 생성 스크립트도 같은 규칙을 쓴다.
const PARTIAL_NOTE = /실제 범위는[^.]*만|실제 부분범위|부분범위에|벽·바닥 철거 없음|바닥 보양 후 존치/;
export function reclassifyScope(scope, note = '') {
  if (scope === 'full' && PARTIAL_NOTE.test(note || '')) return 'partial';
  return scope;
}
// 도배 사례의 실제 범위 — 도배만인데 도배·장판으로 표시되던 것 (라운드20 P1-3)
function wallpaperDetailOf(note = '', title = '') {
  const t = `${note} ${title}`;
  if (/도배\s*\+\s*장판|도배\+장판|도배·장판|합지\s*\+|실크\s*\+|합지\+장판/.test(t)) return 'both';
  if (/장판은[^.]*유지|바닥[^.]*유지|도배 공정 소계|도배만|실크 도배만|합지 도배만/.test(t)) return 'wallpaperOnly';
  if (/장판만/.test(t)) return 'floorOnly';
  // 라운드28: 범위 서술에 도배·벽지만 있고 바닥 교체 언급이 없으면 도배만이다.
  // (R27-001 부산 기장 25평이 범위 미기록으로 분류돼 25평 도배 표시에 닿지 않았다)
  const hasWall = /도배|벽지/.test(t);
  const hasFloor = /장판|마루|바닥재|데코타일/.test(t);
  if (hasWall && hasFloor) return 'both';
  if (hasWall) return 'wallpaperOnly';
  if (hasFloor) return 'floorOnly';
  return '';
}
// 주방 사례의 싱크대 길이 — 카드 규모가 아파트 평수로만 보이던 것 (라운드20 P2)
function kitchenLengthOf(note = '') {
  const mm = String(note).match(/([\d,]+)\s*mm/);
  if (mm) return `${(parseFloat(mm[1].replace(/,/g, '')) / 1000).toFixed(1)}m 이내`;
  const m = String(note).match(/(\d+(?:\.\d+)?)\s*m\s*(?:일자|ㄱ자|싱크대)/);
  return m ? `${m[1]}m` : '';
}

// 실사례 풀 디코딩 — 튜플 형식은 referencePool.js 머리말 참조
const POOL_CASES = POOL_ROWS.map(([id, trade, rawScope, size, low, high, grade, rawRegion, place, waste, subsidy, detail, tags, rawTitle, note, cluster]) => {
  const scope = reclassifyScope(rawScope, note);
  const region = String(rawRegion || '').includes('/') ? '여러 지역' : rawRegion;
  const title = String(rawTitle || '')
    .replace(String(rawRegion || ''), region)
    .replace(scope !== rawScope ? '전체철거' : /$^/, '부분철거');
  return {
    id, trade, scope, size, unit: '평', low, high, grade, title, note, cluster: cluster || '',
    tier: detail ? 'detail' : 'nodetail',
    amountBasis: /공종 소계\(마진0/.test(note||'') ? 'margin0-subtotal' : 'customer-or-unmarked',
    source: detail ? '수집 실사례 (범위 확인)' : '시공사례 수집 (범위 상세 미기록)',
    meta: {
      scope,
      place: place === 'c' ? 'commercial' : place === 'r' ? 'residential' : '',
      region,
      // -2 = 저가 산술 추정(재라벨) — 확정 사실이 아니라 추정 플래그를 따로 남긴다
      waste: waste === 1 ? true : waste === 0 || waste === -2 ? false : null,
      wasteInferred: waste === -2,
      subsidy: subsidy === 1 ? true : subsidy === 0 ? false : subsidy === -2 ? 'net-inferred' : null,
      detail: detail === 1,
      tags: tags ? tags.split(',') : [],
      wallpaperDetail: trade === 'wallpaper' ? wallpaperDetailOf(note, title) : '',
      kitchenLength: trade === 'kitchen' ? kitchenLengthOf(note) : '',
    },
  };
});
// 시세 참고 중 실사례 풀과 같은 현장(공종·평수·금액 일치)은 중복 표시하지 않는다
const POOL_KEYS = new Set(POOL_CASES.map((r) => `${r.trade}|${r.size}|${r.low}`));
const CURATED_CASES = REFERENCE_CASES
  .filter((r) => !POOL_KEYS.has(`${r.trade}|${r.size}|${r.low}`))
  .map((r) => ({
    ...r, tier: 'curated',
    meta: {
      ...(CASE_META[r.id] || {}), scope: CASE_META[r.id]?.scope || '', tags: [],
      wallpaperDetail: r.trade === 'wallpaper' ? wallpaperDetailOf(`${r.note} ${r.title}`) : '',
      kitchenLength: r.trade === 'kitchen' ? kitchenLengthOf(`${r.note} ${r.title}`) || (r.unit === 'm' ? `${r.size}m` : '') : '',
    },
  }));

function sizeOf(c, calc) {
  const trade = calc?.trade || c?.trade;
  if (trade === 'kitchen') return { value: parseFloat(c?.sizeValue) || 3.2, unit: 'm' };
  if (trade === 'bathroom') return { value: parseFloat(c?.sizeValue) || 1, unit: '칸' };
  // 창호는 짝으로 센다 — 짝수를 평으로 읽으면 실사례가 전부 탈락한다 (라운드20 P2)
  if (trade === 'window' && ['짝', '틀', '개소', '개'].includes(c?.sizeUnit)) {
    return { value: parseFloat(c?.sizeValue) || 0, unit: '짝' };
  }
  const unit = c?.sizeUnit || '평';
  const v = parseFloat(c?.sizeValue) || 0;
  if (!v || unit === '모름') return { value: 15, unit: '평' };
  if (unit === '㎡') return { value: +(v / 3.3).toFixed(1), unit: '평' };
  if (unit === 'm') return { value: +(v * 1.5).toFixed(1), unit: '평' };
  if (unit === '칸') return { value: +(v * 1.8).toFixed(1), unit: '평' };
  if (unit === '톤') return { value: v, unit: '톤' };
  if (unit === '명') return { value: v, unit: '명' }; // 인력은 평이 아니라 명으로 센다 (라운드21)
  if (unit === '개소' || unit === '개') return { value: v, unit: '개소' };
  return { value: v, unit: '평' };
}

function caseFacts(c, calc) {
  // 가구 전언 구간의 카페·학원이 현장 상업 맥락으로 읽히지 않게 격리 (라운드26)
  const text = stripNegatedScope(`${c?.notes || ''} ${c?.rawInput || ''} ${c?.location || ''} ${c?.spaceType || ''}`).text;
  // 장소 판정 단일화 (라운드32) — 분식집의 '집', 오피스텔 부분일치로 장소를 단정하지 않는다
  const placeKind = resolvePlace(c, text).kind;
  const place = placeKind === 'unknown' ? '' : placeKind;
  const partialItems = (c?.demolition?.mode === 'partial' ? c.demolition.items || [] : []).map((i) => i.id);
  const trade = calc?.trade || c?.trade;
  // 도배 현장의 실제 범위 — 도배만/장판만/둘 다를 사례 범위와 맞춘다 (라운드20)
  const mentionsWallpaper = /도배|벽지|실크|합지/.test(text);
  const mentionsFloor = /장판|마루|바닥재/.test(text);
  const wallpaperDetail = trade !== 'wallpaper' ? ''
    : mentionsWallpaper && mentionsFloor ? 'both'
      : mentionsWallpaper ? 'wallpaperOnly'
        : mentionsFloor ? 'floorOnly' : '';
  return {
    // 부분품목 현장은 scope가 확정되지 않았어도 품목 철거다 — 전체/원복 사례를 붙이지 않는다 (라운드19 오염 수정)
    scope: calc?.demolitionKind || c?.demolition?.scopeKind || (partialItems.length ? 'partial' : '')
      || (trade === 'bathroom' ? (/덧방/.test(text) ? 'overlay' : /타일\s*만|부분/.test(text) ? '' : 'remodel') : ''),
    scopeConfirmed: c?.demolition?.scopeConfirmed === true,
    partialItems,
    wallpaperDetail,
    mentionsCeiling: /천장/.test(text),
    place,
    region: c?.region || '',
    waste: c?.survey?.wasteExcluded === true ? false : c?.survey?.wasteIncluded === true ? true : null,
    // 인력 기간 — 2명 하루 현장에 2명 3일 카드가 붙던 것 (라운드22)
    laborDays: trade === 'labor'
      ? (/하루/.test(text) ? 1 : /이틀/.test(text) ? 2 : /사흘/.test(text) ? 3 : /나흘/.test(text) ? 4
        : parseFloat((text.match(/(\d+(?:\.\d+)?)\s*일/) || [])[1]) || 0)
      : 0,
  };
}

// 범위 호환 — 철거는 범위가 다르면 다른 일이다. 부분품목에 전체/원복, 원복에 전체를 붙이지 않는다.
function scopeCompatible(itemScope, facts) {
  const s = facts.scope;
  if (!s) return true;
  if (s === 'partial' || s === 'finish') return itemScope === 'partial' || itemScope === 'finish';
  if (s === 'restore') return itemScope === 'restore';
  // 재라벨 반영: 마감만(finish) 사례를 전체철거 현장에 붙이지 않는다(다른 일).
  // 뜯기만 명시(strip) 사례는 복구 여부 미기록이라 전체·뜯기만 양쪽에 허용하되
  // 범위 불일치 점수로 후순위에 둔다.
  if (s === 'full' || s === 'strip') return itemScope === 'full' || itemScope === 'strip' || itemScope === '';
  if (s === 'structural') return itemScope === 'structural';
  return true;
}

// 사례 범위 넓이 — 품목 태그 밖의 일(시트지·진열장·좌석·바닥·벽체 등)이 비고에
// 얼마나 섞였는지 센다. 태그 개수만으로는 간판+가벽+바닥+시트지(158만)가 통과했다.
const WIDTH_WORDS = [
  [/시트지|썬팅|필름/, ['film']], [/진열/, ['shelf']], [/좌석|카운터|닷지/, ['furniture']],
  [/테라스|데크/, ['deck']], [/바닥/, ['floor', 'woodFloor', 'decoTile']],
  [/벽체|벽면/, ['partition', 'masonry']], [/집기|가구/, ['furniture']],
  [/파티션|가벽/, ['partition']], [/수납장|신발장/, ['shoecabinet', 'builtin']],
  [/책상|아크릴/, ['furniture']],
  [/대형|일체|전면|올수리|내부철거|전체/, []],
];
function scopeWidth(item, partialItems) {
  const tags = item.meta?.tags || [];
  const extraTags = tags.filter((t) => !partialItems.includes(t)).length;
  const note = `${item.note || ''} ${item.title || ''}`;
  const noteWidth = WIDTH_WORDS.filter(([re, ids]) => re.test(note) && !ids.some((id) => partialItems.includes(id))).length;
  return extraTags + noteWidth;
}

// 매칭 점수 — 낮을수록 비슷하다. Infinity면 붙이지 않는다.
function matchScore(item, facts, value, unit, trade, price = 0) {
  const meta = item.meta || {};
  if (trade === 'demolition' && !scopeCompatible(meta.scope, facts)) return Infinity;
  // 도배 범위 불일치 — 도배만 사례를 도배·장판 현장에, 그 반대를 붙이지 않는다 (라운드20)
  if (trade === 'wallpaper' && facts.wallpaperDetail && item.tier !== 'own'
    && meta.wallpaperDetail !== facts.wallpaperDetail) return Infinity;
  // 부분품목은 품목 태그가 겹치는 부분사례만 — 등기구 철거에 강마루·간판 사례를 붙이지 않는다
  if (facts.scope === 'partial' && facts.partialItems.length) {
    const tags = meta.tags || [];
    if (!tags.some((t) => facts.partialItems.includes(t))) return Infinity;
    // 넓은 부분범위 사례는 단일 품목 현장과 다른 일이다 (라운드20 P1-3).
    // 간판 2개(41만)에 225만·158만, 붙박이장(45만)에 850만, 싱크대(25만)에
    // 올수리 철거 240·325만이 붙던 경로를 범위 넓이·금액 배율·현장 규모로 끊는다.
    // 사례가 모자라면 부족하다고 말하는 쪽이 틀린 금액 카드를 붙이는 것보다 정직하다.
    const width = scopeWidth(item, facts.partialItems);
    // 단일 품목은 다른 일이 하나라도 섞이면 다른 현장이다 (라운드21: 등기구 옆
    // 바닥·조명 120만, 간판 옆 파티션+간판 140만이 5~6배로 붙던 경로를 끊는다)
    if (width > Math.max(0, facts.partialItems.length - 1)) return Infinity;
    if (price > 0 && item.low > price * 4) return Infinity;
    if (facts.partialItems.length === 1 && item.size >= 50) return Infinity; // 60평 사무실 붙박이장 80만 카드 제외 (라운드22)
  }
  // 금액 배율 상한 (라운드22) — 도배만 105만 옆 33평 도배 공정 소계 334만(3.2배)처럼
  // 우리 견적과 배율이 크게 벌어진 카드는 같은 일이 아니다. 철거는 범위 편차가 커서 제외.
  if (price > 0 && ['wallpaper', 'kitchen', 'window', 'bathroom', 'labor'].includes(trade)
    && item.low > price * 2.5) return Infinity;
  // 시세 참고(curated)는 실사례가 아니라 더 엄격하게 (라운드23 P2) —
  // 도배만 105만 옆 32평 실크 250만(2.4배) 카드가 붙던 경로를 끊는다
  if (price > 0 && item.tier === 'curated'
    && ['wallpaper', 'kitchen', 'window', 'bathroom', 'labor'].includes(trade)
    && item.low > price * 1.8) return Infinity;
  // 금액 배율 하한 (라운드24 P2) — 붙박이장 45만 옆 10·15만(0.2~0.3배)처럼
  // 우리 견적보다 훨씬 싼 카드는 범위·품목 수가 다른 일이다. 상한과 같은 부류만.
  if (price > 0 && (['wallpaper', 'kitchen', 'window', 'bathroom', 'labor'].includes(trade)
      || (facts.scope === 'partial' && facts.partialItems.length))
    && item.high > 0 && item.high < price * 0.35) return Infinity;
  // 인력 인원수 불일치 (라운드23 P2) — 2명 하루 옆 3명 금액 카드를 붙이지 않는다
  if (trade === 'labor' && value > 0 && item.size > 0 && item.size !== value) return Infinity;
  // 인력 기간 불일치 — 하루 현장에 3일치 금액 카드를 붙이지 않는다 (라운드22)
  if (trade === 'labor' && facts.laborDays > 0) {
    const itemDays = parseFloat(((item.title || '') + ' ' + (item.note || '')).match(/(\d+(?:\.\d+)?)\s*일/)?.[1]) || 0;
    if (itemDays > facts.laborDays) return Infinity;
  }
  let score = 0;
  if (trade === 'labor') score += Math.abs((item.size || 0) - value) * 0.2; // 명수 차이 후순위
  // 주방: 싱크대 길이 미기록·가구공사 합산 사례는 1순위가 되면 안 된다 (라운드22)
  if (trade === 'kitchen') {
    if (!meta.kitchenLength) score += 0.35;
    if (/합산|단독 아님|가구공사/.test(item.note || '')) score += 0.5;
  }
  // 규모 거리 — 평수끼리 비교할 때만. 부분품목 개수(등기구 8개)와 사례 현장 평수는 비교 대상이 아니다.
  if (trade === 'window' && unit === '짝' && item.unit === '평') {
    // 창호 실사례 규모는 아파트 평수다. 8짝 ≈ 24~33평 아파트 전체 창호로 환산해 비교한다.
    const approxPyung = value * 3.5;
    if (item.size > approxPyung * 2.2 || item.size < approxPyung * 0.3) return Infinity;
    score += Math.abs(item.size - approxPyung) / Math.max(1, approxPyung);
  } else if (trade === 'kitchen' && unit === 'm' && meta.kitchenLength) {
    const len = parseFloat(meta.kitchenLength) || 0;
    score += len ? Math.abs(len - value) / Math.max(1, value) : 0.1;
  } else if (unit === '평' && item.unit === '평' && facts.scope !== 'partial') {
    if (item.size > value * 2.8 || item.size < value * 0.35) return Infinity;
    score += Math.abs(item.size - value) / Math.max(1, value);
    if (item.size >= value * 0.7 && item.size <= value * 1.3) score -= 0.15;
  } else if (unit !== item.unit) {
    score += 0.1; // 욕실 칸·주방 m와 사례 평수처럼 단위가 다른 경우
  }
  if (facts.scope && meta.scope) score += meta.scope === facts.scope ? -0.3 : 0.2;
  if (facts.partialItems.length && meta.tags?.length) {
    const hit = meta.tags.filter((t) => facts.partialItems.includes(t)).length;
    score -= 0.2 * (hit / facts.partialItems.length);
    score += 0.15 * scopeWidth(item, facts.partialItems);
  }
  // 욕실 덧방/올철거는 공법이 달라 섞지 않는다
  if (['overlay', 'remodel'].includes(facts.scope) && ['overlay', 'remodel'].includes(meta.scope) && meta.scope !== facts.scope) return Infinity;
  if (facts.place && meta.place) score += meta.place === facts.place ? -0.15 : 0.2;
  if (meta.region && GYEONGBUK.test(meta.region)) score -= 0.1; // 경북·인근 우선
  if (facts.region && meta.region && meta.region.includes(facts.region)) score -= 0.15;
  if (facts.waste !== null && meta.waste !== null && meta.waste !== undefined) score += meta.waste === facts.waste ? -0.05 : 0.1;
  // 저가 산술 추정 사례(폐기물 별도·지원금 차감 추정, 미확인)는 포함 현장·미답
  // 현장의 비교 카드로 앞세우지 않는다 — 싼 금액만 보고 같은 일로 오독한다.
  // 폐기물 별도로 답한 현장에서는 오히려 맞는 비교군이라 페널티를 걸지 않는다.
  if (meta.wasteInferred && facts.waste !== false) score += facts.waste === true ? 0.35 : 0.15;
  // 천장만 도배 같은 부분 범위 시공 사례는 전체 도배 현장의 비교 카드로 앞세우지
  // 않는다 (라운드38 extra5 김포 천장만 92만이 24평 도배만 1순위로 뜨던 경로).
  if (trade === 'wallpaper' && !facts.mentionsCeiling && /천장만|벽 도배 없음/.test(item.note || '')) score += 0.6;
  if (item.tier === 'nodetail') score += 0.25; // 범위 상세 미기록은 후순위
  if (item.tier === 'curated') score += 0.4; // 시세 참고(C/D 포함)는 분리 표시 후순위
  if (item.grade === 'A') score -= 0.05;
  return score;
}

const TRADE_LABEL = { demolition: '철거', bathroom: '욕실', kitchen: '주방', wallpaper: '도배·장판', tilewaterproof: '타일·방수', plaster: '미장', window: '창호', waste: '폐기물', labor: '인력', repair: '부분 수선', combined: '복합', carpentry: '목공', electric: '전기', plumbing: '설비', film: '필름' };
const TIER_LABEL = { detail: '실사례·범위확인', nodetail: '실사례·범위미기록', curated: '시세 참고', own: '우리 현장' };
const WALLPAPER_LABEL = { both: '도배·장판', wallpaperOnly: '도배만', floorOnly: '장판만' };
const decorate = (r, price = 0, ourSize = {}) => {
  // 범위미기록 평수는 10/20/30평 구간값으로 몰려 있어 평당을 소수점까지 말하면
  // 정밀한 값처럼 읽힌다 — 정수 + '약'으로만 표시한다 (라운드20 P1-3)
  const perPyungRaw = r.unit === '평' && r.size > 0 && ['demolition', 'wallpaper', 'combined'].includes(r.trade) && r.meta?.scope !== 'partial'
    ? ((r.low + r.high) / 2 / r.size)
    : null;
  const perPyung = perPyungRaw === null ? null
    : r.tier === 'nodetail' ? Math.round(perPyungRaw) : Math.round(perPyungRaw * 10) / 10;
  // 규모 라벨 — 주방은 싱크대 길이, 창호·욕실 풀 사례는 아파트 평수임을 드러낸다 (라운드20 P2)
  const laborDaysLabel = r.trade === 'labor'
    ? parseFloat(((r.title || '') + ' ' + (r.note || '')).match(/(\d+(?:\.\d+)?)\s*일/)?.[1]) || 0 : 0;
  const sizeLabel = r.trade === 'labor' && laborDaysLabel
    ? `${r.size}명 · ${laborDaysLabel}일`
    : r.trade === 'kitchen'
    ? (r.meta?.kitchenLength
      ? `싱크대 ${r.meta.kitchenLength}${r.unit === '평' ? ` · ${r.size}평 아파트` : ''}`
      : `${r.size}평 아파트 · 싱크대 길이 미기록`)
    : r.trade === 'window' && r.unit === '평' && r.tier !== 'curated'
      ? `${r.size}평 아파트 전체 창호`
      : r.trade === 'bathroom' && r.unit === '평'
        ? `${r.size}평 아파트 욕실`
        : r.size ? `${r.size}${r.unit}` : '';
  return {
    ...r,
    // 소수점 금액(325.2만 등)은 만원 단위 참고값이라 정수로 표시한다
    low: Math.round(r.low),
    high: Math.round(r.high),
    tradeLabel: TRADE_LABEL[r.trade] || r.trade || '',
    tierLabel: TIER_LABEL[r.tier] || '',
    regionLabel: r.meta?.region || '',
    sizeLabel,
    // 평당은 평수 기준 범위(전체/원복/도배)에서만 뜻이 있다 — 품목 철거·욕실·주방은 표시하지 않는다
    perPyung,
    perPyungLabel: perPyung === null ? '' : r.tier === 'nodetail' ? `평당 약 ${perPyung}만` : `평당 ${perPyung}만`,
    scopeLabel: r.trade === 'wallpaper'
      ? WALLPAPER_LABEL[r.meta?.wallpaperDetail] || '도배 범위 미기록'
      // 제목 재라벨 strip은 복구 여부 미기록이라 '뜯기만'으로 단정하지 않는다
      : r.meta?.scope === 'strip' && r.tier === 'nodetail' ? '전체 철거(복구 미기록)'
        : SCOPE_LABEL[r.meta?.scope] || '',
    placeLabel: r.meta?.place === 'commercial' ? '상가' : r.meta?.place === 'residential' ? '주거' : '',
    // 미기록은 등급층과 상관없이 표시한다 — 표시가 없으면 포함으로 오독된다 (라운드20 P2)
    wasteLabel: r.meta?.wasteInferred ? '폐기물 별도 추정(미확인)'
      : r.meta?.waste === true ? '폐기물 포함' : r.meta?.waste === false ? '폐기물 별도' : '폐기물 미기록',
    subsidyLabel: !('subsidy' in (r.meta || {})) ? ''
      : r.meta.subsidy === true ? '지원금 차감 전 총액'
        : r.meta.subsidy === 'net-inferred' ? '지원금 차감 추정(미확인)'
          : r.meta.subsidy === false ? '지원금 없음' : '지원금 미기록',
    gradeLabel: GRADE_LABEL[r.grade] || r.grade || '',
    // 배율·비교기준 라벨 (라운드24·25 P2) — 배율이 벌어진 카드뿐 아니라,
    // 비교 기준 자체가 다른 카드(주방 길이 미기록·가구공사 합산, 창호 짝수 견적
    // 대 아파트 전체 총액)도 배율이 가까워도 카드 자체에 표시를 붙인다.
    ratioLabel: (() => {
      if (r.meta?.wasteInferred) {
        return '폐기물 별도·지원금 차감 추정 사례(미확인) — 폐기물 포함 견적과 직접 비교 금지';
      }
      if (!(price > 0)) return '';
      const ratio = ((r.low + r.high) / 2) / price;
      if (ratio < 0.6 || ratio > 1.6) {
        return `우리 견적의 약 ${Math.round(ratio * 10) / 10}배 — 범위·규모가 달라 직접 비교 금지`;
      }
      if (r.trade === 'kitchen' && /합산|가구공사|단독 아님/.test(r.note || '')) {
        return '가구공사 합산 사례 — 싱크대만 금액과 직접 비교 금지';
      }
      if (r.trade === 'kitchen' && !r.meta?.kitchenLength) {
        return '싱크대 길이 미기록 — 길이 기준 비교 금지';
      }
      if (r.trade === 'kitchen' && ourSize.unit !== 'm') {
        // 우리 규모가 아파트 평수인데 사례 금액은 싱크대 길이 기준 공종 금액이다
        // (extra3 집지니 소계 등, 라운드33) — 평수 견적과 직접 비교 금지 표시
        return `싱크대 길이 ${r.meta.kitchenLength} 사례 — 아파트 평수 견적과 직접 비교 금지`;
      }
      if (r.trade === 'kitchen' && ourSize.unit === 'm' && ourSize.value > 0) {
        const len = parseFloat(r.meta.kitchenLength) || 0;
        if (len && Math.abs(len - ourSize.value) / ourSize.value > 0.2) { // 길이 20% 차이면 금액 기준이 다르다 (라운드33 extra3 4.14m 사례)
          return `싱크대 길이 ${r.meta.kitchenLength} — 우리 길이와 달라 직접 비교 금지`;
        }
      }
      if (r.trade === 'window' && ourSize.unit === '짝' && r.unit === '평') {
        return '아파트 전체 창호 총액 — 짝수 견적과 직접 비교 금지';
      }
      // 철거 카드 무라벨 잔존 (라운드26 P2) — 배율이 가까워도 평수 차이·
      // 폐기물/장소 미기록이면 비교 기준을 카드에 적는다.
      if (r.trade === 'demolition' && ourSize.unit === '평' && ourSize.value > 0 && r.size > 0
        && Math.abs(r.size - ourSize.value) / ourSize.value >= 0.1) {
        return `${r.size}평 사례 — 우리 ${ourSize.value}평과 평수가 달라 평당 금액으로 함께 보세요`;
      }
      if (r.trade === 'demolition' && (r.meta?.waste === null || r.meta?.waste === undefined)) {
        return '폐기물 포함 여부 미기록 — 우리 견적과 직접 비교 금지';
      }
      if (r.trade === 'demolition' && !r.meta?.place) {
        return '장소 성격(상가·주거) 미기록 — 우리 견적과 직접 비교 금지';
      }
      return '';
    })(),
    // 도배 note 총액 (라운드25 P2) — 카드 금액은 도배만이고 note의 총액은
    // 별도 항목 포함이라, 그대로 두면 카드 금액과 총액이 어긋나 보인다.
    note: (() => {
      const note = r.note || '';
      const m = note.match(/별도라\s*총\s*(\d+(?:\.\d+)?)\s*만원/);
      if (!m || Math.round(r.low) === Math.round(parseFloat(m[1]))) return note;
      return note.replace(m[0], `별도 — 카드 금액 ${Math.round(r.low)}만은 이 공종만, 별도 항목 포함 총액은 ${m[1]}만원`);
    })(),
  };
};

// 보관함(정산 완료) '우리 현장' → 실사례 풀(범위확인 우선) → 부족하면 시세 참고 분리 표시.
// 사례가 부족하면 가상 사례를 만들지 않는다 — 부족하다고 말하고 시세 범위로 대신한다.
export function similarCases(c, calc, completedCases = []) {
  const trade = calc?.trade || c?.trade || 'wallpaper';
  const { value, unit } = sizeOf(c, calc);
  const price = Math.round(calc?.clientPrice || 0);
  const facts = caseFacts(c, calc);

  const own = (completedCases || [])
    .filter((x) => (x.trade || trade) === trade && x.id !== c?.id)
    .map((x) => {
      const p = Number(x._price ?? x.clientPrice ?? x.finalPrice ?? x.customClientPrice ?? 0);
      const meta = {
        scope: x.demolition?.scopeKind || (x.demolition?.mode === 'partial' ? 'partial' : ''),
        place: x.place || '',
        region: x.region || '',
        waste: x.survey?.wasteExcluded === true ? false : null,
        tags: (x.demolition?.items || []).map((i) => i.id),
      };
      const item = {
        id: `own-${x.id}`,
        trade,
        size: parseFloat(x.sizeValue) || value,
        unit: x.sizeUnit || unit,
        title: x.title || '우리 완료 현장',
        low: Math.round(p),
        high: Math.round(p),
        note: `${x.region || ''} · ${x.createdAt || ''} 정산 완료`.replace(/^ · /, ''),
        grade: '우리',
        source: '보관함 완료 현장',
        own: true,
        tier: 'own',
        meta,
      };
      item.distance = matchScore(item, facts, value, unit, trade, price);
      return item;
    })
    .filter((x) => x.low > 0 && Number.isFinite(x.distance))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 2);

  // 클러스터 가중 (라운드34) — 집지니 한 현장 견적서가 공종별로 쪼개진 행이
  // 상위 카드를 독점하지 않게, 이미 뽑힌 같은 클러스터 행 수만큼 페널티를
  // 얹어 탐욕 선택한다. 사례를 지우는 게 아니라 순서만 분산시킨다.
  const poolRanked = POOL_CASES.filter((r) => r.trade === trade)
    .map((r) => ({ ...r, distance: matchScore(r, facts, value, unit, trade, price) + (r.size > 0 ? 0 : 2) })) // 평수0 사례는 후순위(라운드60)
    .filter((r) => Number.isFinite(r.distance))
    .sort((a, b) => a.distance - b.distance);
  const pool = [];
  const poolWant = Math.max(3, 5 - own.length);
  const clusterPicked = {};
  while (pool.length < poolWant && poolRanked.length) {
    let bestIdx = 0; let bestScore = Infinity;
    poolRanked.forEach((r, i) => {
      const pen = r.cluster ? 0.15 * (clusterPicked[r.cluster] || 0) : 0;
      if (r.distance + pen < bestScore) { bestScore = r.distance + pen; bestIdx = i; }
    });
    const [picked] = poolRanked.splice(bestIdx, 1);
    if (picked.cluster) clusterPicked[picked.cluster] = (clusterPicked[picked.cluster] || 0) + 1;
    pool.push(picked);
  }

  // 시세 참고(C/D 포함)는 실사례가 3건 미만일 때만, 분리 표시로 채운다
  const curated = own.length + pool.length < 3
    ? CURATED_CASES.filter((r) => r.trade === trade)
      .map((r) => ({ ...r, distance: matchScore(r, facts, value, unit, trade, price) }))
      .filter((r) => Number.isFinite(r.distance))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 3 - own.length - pool.length)
    : [];

  const realItems = [...own, ...pool];
  const items = [...realItems, ...curated].map((r) => decorate(r, price, { value, unit }));
  const insufficient = realItems.length < 3;
  const poolTotal = POOL_CASES.length;
  const poolTrade = POOL_CASES.filter((r) => r.trade === trade).length;
  // 근거 문구는 짧게 — 요약·판정·카드·하단 안내와 같은 경고를 반복하지 않는다 (라운드20 P2)
  const basis = `수집 ${POOL_META.collected}건 중 실사례 풀 ${poolTotal}건(범위확인 ${POOL_META.detail}·범위미기록 ${POOL_META.nodetail}, 2026-12-16 수집), 시세 참고 ${REFERENCE_CASES.length}건(C/D 포함)은 따로 표시합니다. 금액기준 혼합(손님가·마진0 소계, 소계는 구간 제외).`
    + ` ${TRADE_LABEL[trade] || trade} 실사례 ${poolTrade}건 중 범위·규모가 가까운 ${realItems.length}건${own.length ? ` (우리 완료 ${own.length}건 포함)` : ''} — 사례 금액을 한데 모아 우리 견적과 비교하면 안 됩니다.`;

  // 같은 공종·범위·장소·범위확인 사례만 모아 가운데 금액과 보통 구간을 낸다.
  // 표본 8건 미만이면 구간을 만들지 않는다 — 소표본 IQR은 거짓 정밀도다 (라운드43).
  const comparable = (() => {
    if (!['demolition', 'wallpaper', 'combined'].includes(trade) || facts.scope === 'partial') return [];
    const seenCluster = new Set();
    return POOL_CASES.filter((r) => {
      if (r.trade !== trade || !r.meta?.detail || !(r.size > 0) || r.amountBasis === 'margin0-subtotal') return false;
      if (facts.scope && r.meta.scope !== facts.scope) return false;
      if (facts.place && r.meta.place !== facts.place) return false;
      if (trade === 'wallpaper' && facts.wallpaperDetail && r.meta.wallpaperDetail !== facts.wallpaperDetail) return false;
      if (trade === 'demolition' && (r.meta.waste === null || r.meta.waste === undefined)) return false;
      if (r.meta.subsidy === true || r.meta.subsidy === 'net-inferred') return false;
      if (r.cluster) {
        if (seenCluster.has(r.cluster)) return false;
        seenCluster.add(r.cluster);
      }
      return true;
    });
  })();
  const comparableStats = distributionStats(comparable.map((r) => ((r.low + r.high) / 2) / r.size));
  const statsText = comparableStats && comparableStats.n >= 3
    ? `같은 범위·장소 사례 ${comparableStats.n}건 가운데 금액 평당 ${comparableStats.median}만원${comparableStats.showRange ? ` · 보통 이 사이 평당 ${comparableStats.q1}~${comparableStats.q3}만원` : ' · 사례가 적어 보통 구간은 표시하지 않습니다'} (손님가 · 2026-12-16 수집)`
    : '';

  const mids = realItems.map((r) => (r.low + r.high) / 2).sort((a, b) => a - b);
  const median = mids.length ? Math.round(mids[Math.floor(mids.length / 2)]) : 0;
  const low = realItems.length ? Math.round(Math.min(...realItems.map((r) => r.low))) : 0;
  const high = realItems.length ? Math.round(Math.max(...realItems.map((r) => r.high))) : 0;
  const summary = realItems.length === 0 && curated.length === 0
    ? '비슷한 실사례도 시세 참고도 아직 없어요. 사례 금액 없이 우리 견적 기준으로만 보세요.'
    : realItems.length === 0
      ? `비슷한 실사례는 아직 없어요(실사례 0건). 아래 시세 참고 ${curated.length}건만 따로 보여드려요 — 실제 사례 금액이 아닙니다.`
      : insufficient
        ? `비슷한 실사례가 아직 적어요(실사례 ${realItems.length}건).${curated.length ? ` 시세 참고 ${curated.length}건은 아래에 따로 표시했습니다.` : ' 사례가 적어 금액 범위를 한데 모으지 않았습니다.'}`
    : trade === 'kitchen' && realItems.some((r) => !r.meta?.kitchenLength || /합산|단독 아님|가구공사/.test(r.note || ''))
      ? `비슷한 실사례 ${realItems.length}곳을 찾았지만 싱크대 길이 미기록·합산 사례가 섞여 있어 금액 범위를 한데 모으지 않았습니다. 길이 기록 사례부터 함께 보세요.`
    : facts.scope === 'partial'
      ? `비슷한 실사례 ${realItems.length}곳을 찾았지만 사례마다 품목 수량·범위 기록이 달라 금액 범위를 한데 모으지 않았습니다. 사례별 범위·수량을 함께 보세요.`
    : trade === 'window' && unit === '짝' && realItems.every((r) => r.unit === '평')
      ? `비슷한 실사례 ${realItems.length}곳을 찾았지만 사례는 아파트 전체 창호 총액이라, 짝수 견적과 금액 범위를 한데 모으지 않았습니다. 사례별 아파트 평수를 함께 보세요.`
    : trade === 'demolition' && !facts.place
      ? `비슷한 실사례 ${realItems.length}곳을 찾았지만 가게인지 집인지 아직 몰라 상가·주거 사례가 섞여 있어 금액 범위를 한데 모으지 않았습니다. 사례별 장소·평수를 함께 보세요.`
    : low > 0 && high / low > 2.5
      ? `비슷한 실사례 ${realItems.length}곳을 찾았지만 사례마다 범위가 달라 금액 범위를 한데 모으지 않았습니다. 사례별 범위·평수를 함께 보세요.`
      : `비슷한 실사례 ${realItems.length}곳의 금액 범위는 ${low}~${high}만이에요. 평수·범위가 달라 사례별 평수·평당 금액을 함께 보세요.`;

  // 판정은 사례 범위가 아니라 판단 표시·전문가와 같은 시세 밴드로 한다 (사례는 근거 표시용)
  const band = calc?.sanity?.band || calc?.marketBand;
  let verdict = { tone: 'ok', text: '보통 시세 범위 안입니다' };
  if (band && price > band.high) verdict = { tone: 'warn', text: `보통 시세 ${band.low}~${band.high}만보다 높습니다 — 왜 비싼지 적어 보내거나 금액을 낮추세요` };
  else if (band && price > 0 && price < band.low * 0.92) verdict = { tone: 'bad', text: `보통 시세 ${band.low}~${band.high}만보다 낮습니다 — 범위 확인 필요` };

  // 머리 라벨은 실제 구성과 같아야 한다 — 시세 참고만 있는데 '실제 사례'라고 말하지 않는다 (라운드21)
  const headingLabel = realItems.length > 0 && curated.length > 0
    ? `비슷한 실제 사례·시세 참고 보기 (실사례 ${realItems.length}건 · 시세 참고 ${curated.length}건${own.length ? ` · 우리 완료 ${own.length}건 포함` : ''})`
    : realItems.length > 0
      ? `비슷한 실제 사례 보기 (${realItems.length}건${own.length ? ` · 우리 완료 ${own.length}건 포함` : ''})`
      : curated.length > 0
        ? `시세 참고 보기 (${curated.length}건 · 실사례 없음)`
        : '비슷한 사례 없음 (실사례 0건)';

  return {
    items, verdict, size: `${value}${unit}`, price, low, high, median, summary, insufficient,
    headingLabel, realCount: realItems.length,
    ownCount: own.length, poolTotal, poolTrade, poolCollected: POOL_META.collected,
    poolDetail: POOL_META.detail, poolNodetail: POOL_META.nodetail,
    curatedCount: curated.length, basis, comparableStats, statsText,
  };
}
