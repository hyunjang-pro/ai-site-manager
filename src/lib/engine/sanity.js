// ── 시세 상식 검증 엔진 (v3.20) ─────────────────────────────────────────
// 견적 엔진이 낸 손님 가격가 그 공종·규모의 **현실 시세**를 벗어나지 않게 막는 마지막 층.
//
// 범위는 네 값이다.  [min, low, high, max]   (만원 · 부가세 별도)
//   min  — 이보다 싸면 사장님이 손해다(과도하게 낮음) → 마진을 올려 하한까지 끌어올린다
//   low~high — '보통 시세' 구간. 화면의 「보통 시세 안내」가 이 값을 그대로 읽어 준다
//   high — 넘으면 조금 비싼 편(수주는 되지만 설명이 필요)
//   max  — 넘으면 수주가 안 되는 비정상 상한 → 마진·예비비를 낮춰 안으로 넣는다
//
// 근거: 419건 실견적 DB(case_index 265건·공종 단가·패키지 티어)와 추가 수집 52건을
//       등급·scope로 나눠 본 분포, reference.js 참고사례, 경북 인력사무소 시세, 폐기물 차량 단가표.
//       low~high는 '보통 시세'이고 max는 고급 옵션까지 허용하는 비정상 상한이다. 판단 표시·전문가 눈으로 다시 보기도
//       이 band 하나만 쓴다(예전처럼 화면마다 다른 밴드를 만들지 않는다).
//       금액은 모두 만원이며 부가세 별도(견적의 clientPrice와 같은 기준)다.

const R = (v) => Math.round(Number(v) || 0);
const num = (v, d = 0) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : d;
};
// 규모가 작을 때도 최소선을 지킨다 — 출동·현장 확인·마감 최소비
const atLeast = (floorWon, per, n) => R(Math.max(floorWon, per * n));
const trim1 = (v) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 10) / 10));

// ── 공종별 시세 범위표 ───────────────────────────────────────────────
export const MARKET_BANDS = {
  // 철거·원상복구 — 안동·경북 상가 원상복구 평당 18~28만(중간 23),
  // 아파트 마감 철거 평당 3~12만(집지니 24평 439 · 34평 115 · 25평 297), 품목 철거는 개수 단위(간판 2개 45~105).
  demolition: {
    name: '철거',
    nameOf: (kind) =>
      kind === 'partial'
        ? '철거'
        : kind === 'finish'
          ? '마감 철거'
          : kind === 'strip'
            ? '뜯기만 철거'
          : kind === 'structural'
            ? '건물 전체 철거'
            : kind === 'restore'
              ? '상가 원상복구'
              : '전체 철거',
    basis: '실사례 풀 전체철거 평당 가운데 11.1만(보통 이 사이 7.7~15.6만, 범위확인 30건) · 원복 가운데 20만(13.1~24.5만, 33건) · 경쟁사 공개 손님가 상가 전체철거 평당 10~15만 중심',
    source: '수집 실사례 풀 + 철거·인테리어 견적 사이트 22곳 공개 정보',
    asOf: '2026-12-16',
    priceBasis: '손님가(마진 포함) · 부가세 별도',
    // 품목·수량 단위 철거는 개수로 범위가 커진다 (간판 1개 25~120 · 5품목 110~475)
    range: ({ n, kind, units }) => {
      const p = n;
      const k = Math.max(1, Number(units) || 1);
      if (kind === 'partial') return { min: atLeast(15, 12, k), low: atLeast(25, 20, k), high: atLeast(90, 70, k), max: atLeast(220, 120, k), avg: atLeast(45, 40, k) };
      if (kind === 'finish') return { min: atLeast(20, 1.5, p), low: atLeast(40, 3.5, p), high: atLeast(100, 9, p), max: atLeast(180, 15, p), avg: atLeast(60, 6, p) };
      if (kind === 'strip') return { min: atLeast(60, 4.5, p), low: atLeast(85, 5.5, p), high: atLeast(195, 13, p), max: atLeast(300, 20, p), avg: atLeast(135, 9, p) }; // 복구 없는 순수 철거 — 마감만과 원복 사이
      if (kind === 'structural') return { min: atLeast(300, 25, p), low: atLeast(500, 35, p), high: atLeast(1000, 75, p), max: atLeast(1500, 110, p), avg: atLeast(750, 55, p) }; // DB 단독주택 완파 평당 50~150만
      if (kind === 'restore') return { min: atLeast(80, 8, p), low: atLeast(140, 14, p), high: atLeast(280, 28, p), max: atLeast(420, 35, p), avg: atLeast(175, 17.5, p), sample: 10 }; // avg=실사례 중앙값 쪽
      // 주거·일반 전체철거는 상가 원복 등급으로 보지 않는다. DB 102건 평당 분포가 기준이다.
      return { min: atLeast(60, 4, p), low: atLeast(100, 7, p), high: atLeast(220, 16, p), max: atLeast(360, 24, p), avg: atLeast(160, 11, p), sample: 102 };
    },
  },
  // 도배·장판 — 24평 합지+장판 149만 · 실크+2.2T 245만 · 15평 원룸 120~165만 · 강마루 15만/평(32평 515만)
  wallpaper: {
    name: '도배·장판',
    basis: 'DB 24평 합지+장판 149만 · 실크+2.2T 245만 · 추가 수집 도배 6건은 장판 별도 표기가 많아 하한 참고로만 사용',
    range: ({ n, kind }) => {
      if (kind === 'hardWood') return { min: atLeast(200, 11, n), low: atLeast(300, 15, n), high: atLeast(450, 22, n), max: atLeast(600, 28, n), avg: atLeast(380, 18, n) }; // DB 강마루 15만/평 + 도배 포함
      if (kind === 'deco') return { min: atLeast(80, 5, n), low: atLeast(130, 7.5, n), high: atLeast(240, 13, n), max: atLeast(340, 18, n), avg: atLeast(180, 10, n) };
      return { min: atLeast(35, 3.5, n), low: atLeast(70, 5.5, n), high: atLeast(180, 11, n), max: atLeast(300, 16, n), avg: atLeast(120, 8.2, n) };
    },
  },
  // 욕실 — DB 티어: 덧방 300~380만 · 올철거+300각 280~420만 · 올철거+600각 420~556만.
  // 보통 시세는 올철거 300각 티어, max는 600각 고급 티어 상단이다. 560만은 보통 시세 안이 아니다.
  bathroom: {
    name: '욕실 공사',
    basis: '419건 DB 욕실 티어: 덧방 300~380만 · 올철거+300각 280~420만 · 600각 고급 420~556만/칸',
    range: ({ n, kind }) => {
      if (kind === 'demo') return { min: atLeast(55, 55, n), low: atLeast(80, 80, n), high: atLeast(150, 150, n), max: atLeast(220, 220, n), avg: atLeast(110, 110, n) };
      if (kind === 'overlay600') return { min: atLeast(260, 260, n), low: atLeast(300, 300, n), high: atLeast(380, 380, n), max: atLeast(460, 460, n), avg: atLeast(340, 340, n) };
      if (kind === 'overlay') return { min: atLeast(170, 170, n), low: atLeast(200, 200, n), high: atLeast(300, 300, n), max: atLeast(380, 380, n), avg: atLeast(245, 245, n) }; // 표준 덧방(대구 200~270)
      if (kind === 'tileOnly') return { min: atLeast(160, 160, n), low: atLeast(220, 220, n), high: atLeast(360, 360, n), max: atLeast(450, 450, n), avg: atLeast(290, 290, n) };
      if (kind === 'fixtureOnly') return { min: atLeast(120, 120, n), low: atLeast(150, 150, n), high: atLeast(240, 240, n), max: atLeast(320, 320, n), avg: atLeast(190, 190, n) };
      // 변기·세면대만 단독 (라운드37) — 자재 20~45만(A등급 줄단위)+설비공 반일
      // 기준 원가에 마진을 얹은 구간. 저가 패키지 시세(변기 18~25만)보다 높다.
      if (kind === 'singleFixture') return { min: atLeast(30, 30, n), low: atLeast(40, 40, n), high: atLeast(110, 100, n), max: atLeast(150, 140, n), avg: atLeast(70, 65, n) };
      if (kind === 'premium600') return { min: atLeast(420, 420, n), low: atLeast(500, 500, n), high: atLeast(680, 680, n), max: atLeast(820, 820, n), avg: atLeast(580, 580, n) };
      return { min: atLeast(180, 240, n), low: atLeast(240, 300, n), high: atLeast(420, 420, n), max: atLeast(556, 556, n), avg: atLeast(330, 360, n), sample: 12 };
    },
  },
  // 주방 — 싱크대 3m 교체 300~560만(274건 중간값 3.2m 451) · 상판만 100~220만 · 철거만 20~80만
  kitchen: {
    name: '주방·싱크대',
    basis: 'DB 싱크대 도급 80만/m(50~90만, 설치 노무 포함)+철거·폐기 45만 · 플랫폼 중간값 451만은 옵션 포함 상단 참고',
    range: ({ n, kind }) => {
      if (kind === 'demo') return { min: atLeast(25, 12, n), low: atLeast(40, 18, n), high: atLeast(80, 30, n), max: atLeast(130, 45, n), avg: atLeast(60, 24, n) };
      if (kind === 'counterOnly') return { min: atLeast(60, 25, n), low: atLeast(90, 35, n), high: atLeast(180, 65, n), max: atLeast(280, 95, n), avg: atLeast(130, 48, n) };
      return { min: atLeast(120, 45, n), low: atLeast(220, 80, n), high: atLeast(300, 110, n), max: atLeast(480, 180, n), avg: atLeast(260, 95, n) };
    },
  },
  // 폐기물 — 차량 실비 반차 26~30만 · 1톤 40~55만 · 2.5톤 70~80만 + 올바로 등록,
  // 처리업체가 손님에게 부르는 값은 여기에 진행비 10~15%를 얹은 선(반차 30~35 · 1톤 45~55 · 2.5톤 85~95).
  // 5톤 이상은 톤당 34~45만(2.5톤차 2대 · 혼합 반출 시 +40%).
  waste: {
    name: '폐기물',
    basis: '차량 실비 반차 26만·1톤 42.5만·2.5톤 75만 + 올바로 등록 · 진행비 10~15% 반영',
    range: ({ n }) => {
      const t = Math.max(0.5, n);
      if (t <= 0.7) return { min: 24, low: 30, high: 35, max: 45 };
      if (t <= 1.5) return { min: 35, low: 45, high: 55, max: 72 };
      if (t <= 3) return { min: 65, low: 85, high: 95, max: 110 };
      return { min: R(t * 26), low: R(t * 34), high: R(t * 45), max: R(t * 56) };
    },
  },
  // 인력 지원 — 1명 1일 청구 26만(기능공 32만) · 3명 2일 156만 · 3명 5일 390만
  labor: {
    name: '인력 지원',
    basis: '1명 1일 청구 26만(기능공 32만) · 4대보험·안전관리 포함',
    range: ({ n }) => ({ min: atLeast(18, 18, n), low: atLeast(24, 24, n), high: atLeast(32, 32, n), max: atLeast(45, 45, n), avg: atLeast(26, 26, n) }),
  },
  // 타일·방수 — 소규모 방수+타일 45~110만 · 옥상 20평 우레탄 190~340만 · ㎡당 자재+시공 2.7~7.7만
  tilewaterproof: {
    name: '타일·방수',
    basis: '공법별 ㎡당: 철거+방수+타일 합산 11~17만 · 타일만 7~11만 · 방수만 3.5~6만 (단품 단가를 합산 공정에 대면 원가가 상한을 넘는다)',
    range: ({ n, kind }) => {
      if (kind === 'waterproof') return { min: atLeast(30, 2.5, n), low: atLeast(45, 3.5, n), high: atLeast(80, 6, n), max: atLeast(120, 9, n), avg: atLeast(60, 4.7, n) };
      if (kind === 'tile') return { min: atLeast(40, 5, n), low: atLeast(60, 7, n), high: atLeast(110, 11, n), max: atLeast(160, 15, n), avg: atLeast(85, 9, n) };
      return { min: atLeast(60, 8, n), low: atLeast(90, 11, n), high: atLeast(170, 17, n), max: atLeast(260, 24, n), avg: atLeast(130, 14, n) };
    },
  },
  // 바닥 미장 — 20㎡ 50~72만 · 상가 40㎡ 90~130만 · 10평 174만(지역)
  plaster: {
    name: '바닥 미장',
    basis: '20㎡ 50~72만 · 상가 40㎡ 90~130만',
    range: ({ n }) => ({ min: atLeast(30, 1.8, n), low: atLeast(45, 2.5, n), high: atLeast(90, 4.5, n), max: atLeast(150, 7, n), avg: atLeast(65, 3.5, n) }),
  },
  // 창호 — 풀 실사례 24평 전체 800~900만 · 33평 1,100~1,200만 (라운드301).
  // 창면적 기준 총액 ㎡당 40만 안팎이라 옛 계수(20~35)로는 앱 견적이 늘
  // '시세보다 비쌈'으로 떴다. 실사례 총액에 맞춰 계수를 올린다.
  window: {
    name: '창호',
    basis: '24평 전체 창호 800~900만 · 33평 1,100~1,200만 (수집 실사례)',
    range: ({ n }) => ({ min: atLeast(60, 20, n), low: atLeast(150, 32, n), high: atLeast(280, 48, n), max: atLeast(420, 65, n), avg: atLeast(210, 40, n) }),
  },
  // 부분 수선 — 문틀 1개소 15~25만 · 실리콘·타일 보수 3개소 28~45만 · 방충망 짝당 3.5만+시공 ·
  // 중문 3연동 55~150만 · 도장은 ㎡당 0.4~2만(20평 벽·천장 수성 143만, 외벽 발수 246만)
  repair: {
    name: '부분 수선',
    nameOf: (kind) => (kind === 'area' ? '도장' : '부분 수선'),
    basis: '문틀 15~25만/개소 · 방충망 3.5만/짝+시공 · 중문 55~150만 · 도장 ㎡당 0.4~2만',
    range: ({ n, kind }) => {
      if (kind === 'area') return { min: atLeast(20, 0.5, n), low: atLeast(35, 0.8, n), high: atLeast(90, 2.2, n), max: atLeast(160, 4, n), avg: atLeast(60, 1.5, n) };
      return { min: atLeast(12, 8, n), low: atLeast(20, 15, n), high: atLeast(70, 60, n), max: atLeast(140, 110, n), avg: atLeast(40, 32, n) };
    },
  },
  // 목공 — 문·문틀·몰딩 개당 15~35만 · 가벽 4m 130~400만 · 이보드 12m 70~220만
  carpentry: {
    name: '목공',
    basis: '문·문틀·몰딩 15~35만/개 · 가벽 4m 130~400만 · 이보드 12m 70~220만 · 몰딩 시공 m당 1.6~2.6만(잠정)',
    range: ({ n, kind }) => {
      if (kind === 'molding') return { min: atLeast(25, 1.2, n), low: atLeast(40, 1.6, n), high: atLeast(80, 2.6, n), max: atLeast(120, 3.6, n), avg: atLeast(55, 2.0, n) };
      return { min: atLeast(18, 8, n), low: atLeast(35, 14, n), high: atLeast(100, 38, n), max: atLeast(200, 65, n), avg: atLeast(65, 24, n) };
    },
  },
  // 전기·조명 — LED 등기구 전체 교체 70~180만 · 콘센트 개소당 12~20만 · 레일조명 15개 90~160만
  electric: {
    name: '전기·조명',
    basis: 'LED 등기구 교체 70~180만 · 콘센트 개소당 12~20만 · 레일조명 15개 90~160만',
    range: ({ n }) => ({ min: atLeast(15, 3, n), low: atLeast(30, 6, n), high: atLeast(80, 18, n), max: atLeast(140, 30, n), avg: atLeast(50, 11, n) }),
  },
  // 설비·배관 — 수전 교체 20~80만 · 변기 18~25만 · 세면대 25~50만 · 배관 3개소 60~180만
  plumbing: {
    name: '설비·배관',
    basis: '수전 교체 20~80만 · 변기 18~25만 · 세면대 25~50만',
    range: ({ n }) => ({ min: atLeast(15, 8, n), low: atLeast(25, 16, n), high: atLeast(60, 38, n), max: atLeast(110, 65, n), avg: atLeast(40, 25, n) }),
  },
  // 필름 — ㎡당 1.8~2.5만(자재+시공) · 34평 샷시·문짝·싱크대 리폼 200~450만
  film: {
    name: '필름',
    basis: '㎡당 자재 0.9만+시공(하루 12㎡, 라운드51 실견적 정합) 기준 보통 2.2~5만 · 34평 샷시·문짝·싱크대 리폼 200~450만',
    range: ({ n }) => ({ min: atLeast(25, 1.6, n), low: atLeast(40, 2.2, n), high: atLeast(90, 5, n), max: atLeast(170, 7.5, n), avg: atLeast(60, 3.6, n) }),
  },
  // 기초·정지 — 미니굴삭기 25~40만/일 · 20㎡ 1일 124만 · 40㎡ 2일 246만
  groundwork: {
    name: '기초·정지',
    basis: '미니굴삭기 25~40만/일 · 20㎡ 1일 124만',
    range: ({ n }) => ({ min: atLeast(35, 2, n), low: atLeast(60, 3.5, n), high: atLeast(130, 6.5, n), max: atLeast(240, 11, n), avg: atLeast(90, 5, n) }),
  },
  // 복합 인테리어 — 15평 1,450~2,100만 · 24평 2,100~2,900만 · 32평 올수리 3,000~4,500만
  combined: {
    name: '복합 인테리어',
    basis: 'DB 번들: 전체 올수리 평당 보통 95~150만(24평 2,280~3,600만 · 32평 3,040~4,800만), 고급 옵션 상한 평당 190만. 부분 복합은 전체 올수리 밴드를 쓰지 않는다',
    range: ({ n }, ctx = {}) => {
      const notes = String(ctx.notes || '');
      const scopes = Array.isArray(ctx.subScopes) ? ctx.subScopes : [];
      // 전체 인테리어 밴드는 fullInterior 확정 시에만 (라운드34) — 욕실+주방+도배
      // 동시 선택만으로 전체 밴드가 걸려 마진이 강제 상승하던 오판을 없앤다.
      if (ctx.fullInterior === true) {
        return { min: atLeast(700, 70, n), low: atLeast(1400, 95, n), high: atLeast(2200, 150, n), max: atLeast(3000, 190, n), avg: atLeast(1800, 122, n) };
      }
      // 부분 복합은 공종 밴드 합산 (라운드34) — 단독 공종 계산기 합산 원가와 같은 기준.
      const pyung = n > 0 ? n : 15;
      const kans = Math.max(1, Number((notes.match(/(?:욕실|화장실)\s*(\d+)\s*칸/) || [])[1]) || 1);
      const kitchenM = Number((notes.match(/(\d+(?:\.\d+)?)\s*m(?![2²])/) || [])[1]) || 3.2;
      const tileSqm = Number((notes.match(/타일[^,.]{0,12}(\d+(?:\.\d+)?)\s*㎡/) || [])[1]) || 12;
      const scaleBand = (b, k) => ({ min: b.min * k, low: b.low * k, high: b.high * k, max: b.max * k, avg: (b.avg || (b.low + b.high) / 2) * k });
      const scopeBand = (sc) => {
        switch (sc) {
          case 'demolition': return MARKET_BANDS.demolition.range({ n: pyung, kind: /원상복구|원복/.test(notes) ? 'restore' : '' });
          case 'wallpaper': return MARKET_BANDS.wallpaper.range({ n: pyung, kind: /강마루|원목마루/.test(notes) ? 'hardWood' : '' });
          case 'floor': return scaleBand(MARKET_BANDS.wallpaper.range({ n: pyung, kind: '' }), 0.45);
          case 'bathroom': return MARKET_BANDS.bathroom.range({ n: kans, kind: ctx.bathroomMode === 'singleFixture' ? 'singleFixture' : ctx.bathroomMode === 'fixtureOnly' ? 'fixtureOnly' : ctx.bathroomMode === 'tileOnly' ? 'tileOnly' : ctx.bathroomPremium ? 'premium600' : ctx.bathroomMode === 'overlay' || /덧방/.test(notes) ? 'overlay' : '' });
          case 'kitchen': return MARKET_BANDS.kitchen.range({ n: kitchenM, kind: ctx.kitchenMode === 'counterOnly' ? 'counterOnly' : '' });
          case 'entrance': return MARKET_BANDS.repair.range({ n: 1, kind: 'spot' });
          case 'plaster': return MARKET_BANDS.plaster.range({ n: pyung * 3.3 });
          case 'groundwork': return MARKET_BANDS.groundwork.range({ n: pyung * 3.3 });
          case 'carpentry': return /몰딩|걸레받이/.test(notes) && !/가벽|칸막이|목공/.test(notes)
            ? MARKET_BANDS.carpentry.range({ n: Math.max(10, Math.round(pyung * 2.2)), kind: 'molding' })
            : MARKET_BANDS.carpentry.range({ n: Number((notes.match(/(\d+(?:\.\d+)?)\s*(?:m|미터)/) || [])[1]) || 4 });
          case 'electric': return MARKET_BANDS.electric.range({ n: Math.max(1, Math.round(pyung * 0.25)) });
          case 'tilewaterproof': return MARKET_BANDS.tilewaterproof.range({ n: tileSqm, kind: /방수\s*만/.test(notes) ? 'waterproof' : /타일\s*만/.test(notes) && !/방수/.test(notes) ? 'tile' : 'both' });
          case 'window': return MARKET_BANDS.window.range({ n: Number((notes.match(/(\d+(?:\.\d+)?)\s*㎡/) || [])[1]) || 6 });
          case 'film': return MARKET_BANDS.film.range({ n: 6 });
          case 'paint': return MARKET_BANDS.repair.range({ n: pyung * 6.3, kind: 'area' });
          case 'plumbing': return MARKET_BANDS.plumbing.range({ n: 1 });
          default: return null;
        }
      };
      const bands = scopes.map(scopeBand).filter(Boolean);
      if (!bands.length) return { min: atLeast(250, 18, n), low: atLeast(500, 35, n), high: atLeast(900, 75, n), max: atLeast(1400, 110, n), avg: atLeast(700, 52, n) };
      const sum = (k) => Math.round(bands.reduce((acc, b) => acc + (Number(b[k]) || 0), 0));
      return { min: sum('min'), low: sum('low'), high: sum('high'), max: sum('max'), avg: sum('avg') };
    },
  },
  // 기타 — 손님이 인부·자재·장비를 직접 넣는 현장. 범위를 넓게 두고 조정은 하지 않는다(사용자가 정한 값).
  custom: {
    name: '현장',
    basis: '현장 조건별 직접 입력',
    range: () => ({ min: 30, low: 100, high: 1200, max: 4000 }),
  },
  unclassified: {
    name: '현장',
    basis: '공종 확정 전',
    range: () => ({ min: 30, low: 100, high: 1200, max: 4000 }),
  },
};

// 라운드261: 시세 밴드 환산만 상한이 없어 9999칸 밴드가 견적을 두 배로 끌어올렸다
const toPyeong = (v, unit) => {
  const cap = (x) => Math.min(1000, Math.max(0, x));
  switch (unit) {
    case '평': return cap(v);
    case '㎡': return cap(v / 3.3);
    case '칸': return cap(v * 1.8);
    case 'm': return cap(v * 1.5);
    case '개':
    case '짝':
    case '개소': return cap(v * 1.2);
    case '톤': return cap(v * 4);
    default: return cap(v);
  }
};
const capN = (v, max) => Math.min(max, Math.max(0, Number(v) || 0)); // 라운드266 직접 수량 상한

// 손님이 말한 단위를 그 공종의 시세 단위로 바꾼다 (평·㎡·칸·m·톤·개소·명·일).
export function bandScale(trade, ctx = {}) {
  const raw = num(ctx.sizeValue, 0);
  const unit = ctx.sizeUnit || '평';
  const has = raw > 0 && unit !== '모름';
  const p = has ? toPyeong(raw, unit) : 0;
  const missing = (label) => ({ n: 0, unit: label, label: '' });

  switch (trade) {
    case 'kitchen': {
      const m = has && unit === 'm' ? capN(raw, 30) : 3.2;
      return { n: m, unit: 'm', label: `${trim1(m)}m` };
    }
    case 'bathroom': {
      if (ctx.kind === 'singleFixture') {
        const cnt = has ? Math.max(1, capN(raw, 500)) : 1;
        return { n: cnt, unit: '개', label: `${trim1(cnt)}개` };
      }
      const k = has ? (unit === '칸' ? capN(raw, 20) : Math.max(1, R(p / 1.8))) : 1;
      return { n: k, unit: '칸', label: `${k}칸` };
    }
    case 'waste': {
      const t = capN(num(ctx.tons, 0) || (has && unit === '톤' ? raw : 1), 500);
      return { n: t, unit: '톤', label: `${trim1(t)}톤` };
    }
    case 'labor': {
      const people = Math.min(100, Math.max(1, num(ctx.people, 1)));
      const days = Math.min(365, Math.max(1, num(ctx.days, 1)));
      return { n: people * days, unit: '명·일', label: `${people}명 ${days}일` };
    }
    case 'tilewaterproof':
    case 'plaster':
    case 'window':
    case 'film':
    case 'groundwork': {
      // 라운드301: 창호 평·큰 ㎡는 집 면적 — 시세 밴드도 창면적(바닥 1/4)으로 본다
      const a = has ? capN(unit === '㎡' ? (trade === 'window' && raw > 40 ? raw * 0.25 : raw) : trade === 'window' && unit === '짝' ? capN(raw, 200) * 2 : trade === 'window' ? p * 3.3 * 0.25 : p * 3.3, 3300) : trade === 'window' ? 6 : 20;
      return { n: a, unit: '㎡', label: `${R(a)}㎡` };
    }
    case 'carpentry': {
      const notes = String(ctx.notes || '');
      if (/몰딩|걸레받이/.test(notes) && !/문틀|현관문|중문|방문|가벽|칸막이|가구|데크|이보드|단열|결로/.test(notes)) {
        const m = has && unit === 'm' ? capN(raw, 2000) : Math.max(10, Math.round((p || 24) * 2.2));
        return { n: m, unit: 'm', label: `${trim1(m)}m`, kind: 'molding' };
      }
      if (/가벽|칸막이|경량\s*벽체/.test(notes)) {
        const m = capN(Number((notes.match(/(\d+(?:\.\d+)?)\s*(?:m|미터)/) || [])[1]) || 4, 500);
        return { n: m, unit: 'm', label: `${trim1(m)}m` };
      }
      const m = has ? capN(unit === 'm' ? raw : unit === '개' || unit === '개소' || unit === '짝' ? capN(raw, 500) * 1.5 : p * 1.5, 750) : 3;
      return { n: m, unit: 'm', label: `${trim1(m)}m` };
    }
    case 'electric':
    case 'plumbing': {
      const spots = has ? (unit === '평' ? Math.max(1, R(capN(raw, 1000) * 0.2)) : Math.max(1, capN(raw, 500))) : 1;
      return { n: spots, unit: '개소', label: `${R(spots)}개소` };
    }
    case 'repair': {
      const paintLike = /페인트|도장|도색|탄성|발수/.test(String(ctx.notes || ''));
      if (paintLike && has && (unit === '평' || unit === '㎡')) {
        // 도장은 바닥면적이 아니라 벽·천장 면적(평당 약 6.3㎡)으로 본다
        const a = capN(unit === '㎡' ? raw : capN(raw, 1000) * 6.3, 8580);
        return { n: a, unit: '㎡', label: `${R(a)}㎡`, kind: 'area' };
      }
      const spots = has ? Math.max(1, capN(raw, 500)) : 1;
      return { n: spots, unit: '개소', label: `${trim1(spots)}개소`, kind: 'spot' };
    }
    case 'demolition':
    case 'wallpaper':
    case 'combined':
    case 'custom':
    case 'unclassified':
    default: {
      if (!has) return missing('평');
      const show = unit === '평' ? capN(raw, 1000) : Math.round(p * 10) / 10;
      return { n: p, unit: '평', label: `${trim1(show)}평` };
    }
  }
}

// 그 현장의 시세 범위. kind(철거: partial·finish·structural·restore / 수선: area·spot)를 반영한다.
export function marketBand(ctx = {}) {
  const trade = MARKET_BANDS[ctx.trade] ? ctx.trade : 'custom';
  const table = MARKET_BANDS[trade];
  const scale = bandScale(trade, ctx);
  const r = table.range({ n: scale.n, kind: ctx.kind || scale.kind, units: ctx.units }, ctx);
  const kind = ctx.kind || scale.kind;
  // 화면에 읽어 주는 보통 시세는 5만원 단위로 둔다 (어머님이 읽기 쉽게)
  const to5 = (v) => Math.max(0, Math.round(v / 5) * 5);
  return {
    trade,
    name: table.nameOf ? table.nameOf(kind) : table.name,
    basis: table.basis,
    source: table.source || '수집 실사례·지역 시세',
    asOf: table.asOf || '2026-12-16',
    priceBasis: table.priceBasis || '손님가 · 부가세 별도',
    sizeLabel: scale.label,
    n: scale.n,
    unit: scale.unit,
    min: R(r.min),
    low: to5(r.low),
    high: to5(r.high),
    max: R(r.max),
    avg: R(r.avg || (r.low + r.high) / 2),
    sample: Number(r.sample) || 0,
    kind: kind || '',
  };
}

export function marketPosition(price, band) {
  if (!band || !(price > 0)) return 'none';
  if (price < band.min) return 'below';
  if (price > band.max) return 'over';
  if (price < band.low) return 'lowish';
  if (price > band.high) return 'highish';
  return 'in';
}

// ── 자동 보정 ────────────────────────────────────────────────────────
// price 는 '할증(야간·지하·양중 같은 현장 할증)을 뺀' 금액으로 넘긴다.
// 마진 계산식(손님 가격 = 원가×(1+예비비) ÷ (1−마진))을 그대로 뒤집어 쓴다.
export function marketSanity(ctx = {}) {
  const band = marketBand(ctx);
  const price = Math.max(0, R(ctx.price));
  const base = {
    trade: band.trade,
    band,
    price,
    position: marketPosition(price, band),
    checked: false,
    adjusted: false,
    locked: !!ctx.locked,
    // 관공서 공고는 낙찰금액(수주금액)이 정해져 있다 — 시세 범위로 재단하지 않는다
    disabled: ctx.disabled || '',
  };
  if (base.disabled) return base;
  if (!(price > 0) || !band) return base;

  const cost = Math.max(0, Number(ctx.cost) || 0);
  const baseCost = Math.max(0, Number(ctx.baseCost) || cost);
  const bufferRate = Math.max(0, Math.min(15, Number(ctx.bufferRate) || 0));
  const margin = Math.max(0, Number(ctx.margin) || 0);
  const scale = baseCost * (1 + bufferRate / 100);

  const out = { ...base, checked: true, cost, margin, bufferRate, fromMargin: margin, fromBuffer: bufferRate };

  // 내가 부른 금액·직접 입력가·공고 수주금액은 사장님이 정한 값이다 — 바꾸지 않고 판정만 한다.
  if (out.locked) return out;
  if (out.position === 'in' || out.position === 'lowish' || out.position === 'highish') return out;

  if (out.position === 'over') {
    // ① 마진을 시세 상한까지 낮춘다 (최소 3%는 남긴다)
    const solve = (buf) => {
      const s = baseCost * (1 + buf / 100);
      return { s, m: (1 - s / band.max) * 100 };
    };
    let next = solve(bufferRate);
    let nextBuffer = bufferRate;
    if (next.m < 3) {
      next = solve(0);
      nextBuffer = 0;
    }
    if (next.m < 3) {
      // 원가 자체가 시세 상한을 넘는다 — 물량·범위가 잘못 들어온 현장이다. 가격을 억지로 낮추지 않는다.
      return { ...out, cannotFix: 'costAboveMax', note: '원가가 이미 시세 상한을 넘었어요' };
    }
    const m = Math.round(Math.min(margin, next.m) * 10) / 10;
    return {
      ...out,
      adjusted: true,
      direction: 'down',
      margin: m,
      bufferRate: nextBuffer,
      target: band.max,
      reason: `시세 상한(${band.max}만)을 넘어서 남는 비율을 ${trim1(out.fromMargin)}%에서 ${trim1(m)}%로 낮췄어요.`,
    };
  }

  // position === 'below' — 시세 하한보다 싸다. 마진을 올려 하한까지 올린다(최대 60%).
  const m = (1 - scale / band.min) * 100;
  if (!(m > margin)) return out;
  const m2 = Math.round(Math.min(60, m) * 10) / 10;
  const achieved = scale / (1 - m2 / 100);
  const capped = m2 < m - 0.2 || achieved < band.min * 0.98;
  return {
    ...out,
    adjusted: true,
    direction: 'up',
    margin: m2,
    bufferRate,
    target: band.min,
    capped,
    reason: capped
      ? `원가(${R(scale)}만)가 너무 낮아 남는 비율을 최대(60%)로 올려도 보통 시세 아래쪽(${band.min}만)에 못 미쳤어요. 단가표를 확인하세요.`
      : `보통 시세 아래쪽(${band.min}만)보다 싸서 남는 비율을 ${trim1(out.fromMargin)}%에서 ${trim1(m2)}%로 올렸어요.`,
  };
}

// ── 화면 문장 ────────────────────────────────────────────────────────
// 어머님이 그대로 읽어도 뜻이 통하는 일상어로만 쓴다. 전문용어·영어·이모지 금지.
export function marketHeadline(band) {
  if (!band) return '';
  const size = band.sizeLabel ? `${band.sizeLabel} ` : '';
  return `보통 ${size}${band.name} 시세는 ${band.low}~${band.high}만원 선이에요.`;
}

export function marketWhy(s = {}) {
  const { band, price, cost, margin, parts = {}, position, trade, adjusted } = s;
  if (!band || !(price > 0)) return '';
  // 문장에 쓰는 금액은 화면에 보이는 견적가(현장 할증 포함)다 — 비교 범위만 할증을 뺀 값이다.
  const shown = R(s.fullPrice || price);
  const out = [];
  const p = parts || {};
  if (trade === 'waste' && p.vehicle > 0) {
    out.push(`차량 실비 ${R(p.vehicle)}만에 올바로 등록비 ${R(p.ticket)}만을 더해 ${R(cost)}만이 원가예요.`);
    out.push(`여기에 진행비 ${margin}%만 얹어 ${shown}만으로 잡았어요.`);
  } else if (trade === 'labor' && p.people > 0) {
    out.push(`${p.people}명 × ${p.days}일 × 하루 ${R(p.charge)}만으로 잡은 값이에요.`);
  } else if (trade === 'demolition' && p.crew > 0 && p.days > 0) {
    out.push(`원가 ${R(cost)}만 중 인부 ${p.crew}명 × ${p.days}일이 ${R(p.labor)}만, 폐기물이 ${R(p.waste)}만이에요.`);
    out.push(`남는 돈 ${margin}%만 붙여 ${shown}만으로 잡았어요.`);
  } else {
    const big = [
      ['인건비', p.labor],
      ['자재', p.material],
      ['폐기물', p.waste],
      ['장비', p.equip],
    ]
      .filter(([, v]) => Number(v) > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2);
    if (big.length) out.push(`원가 ${R(cost)}만 중 ${big.map(([label, v]) => `${label} ${R(v)}만`).join(', ')}이 가장 커요.`);
    out.push(`여기에 남는 돈 ${margin}%만 붙여 ${shown}만으로 잡았어요.`);
  }
  if (Number(p.lifting) > 0 && Number(p.floor) >= 2) out.push(`엘베 없이 ${p.floor}층이라 양중비 ${R(p.lifting)}만이 더 붙었어요.`);
  if (adjusted) out.push(s.reason);
  else if (position === 'highish') out.push('보통보다 조금 높은 편이에요.');
  else if (position === 'lowish') out.push('보통보다 조금 낮게 잡혔어요. 남는 돈을 한 번 더 보세요.');
  else if (position === 'over') out.push('시세 상한을 넘었어요. 범위나 자재를 한 번 더 보세요.');
  else if (position === 'below') out.push('보통 시세보다 싸요. 이대로면 남는 돈이 거의 없어요.');
  return out.slice(0, 3).join(' ');
}
