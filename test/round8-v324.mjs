// 라운드8 회귀: 인터페이스·디자인·문구 — 조사, 일수 재계산, 판단 통일,
// 공정별 금액/업체 정보, 인부 문자, 금지어 게이트, 디자인 토큰.
import fs from 'node:fs';
import path from 'node:path';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { quoteSignal, finalSignal } from '../src/lib/budget.js';
import { josa } from '../src/lib/josa.js';
import {
  allocateProcessLines,
  buildQuote,
  clientDocForbidden,
  clientQuoteMessage,
  dispatchMessage,
  docGate,
  estimateSms,
  quoteText,
} from '../src/lib/docs.js';
import { buildOrderGroups } from '../src/lib/orders.js';

const errors = [];
let count = 0;
const ok = (name, cond, detail = '') => { count += 1; if (!cond) errors.push(`${name} ${detail}`); };
const mk = (trade, patch = {}) => { const c = composeCase({ trade, patch }); c.calibrationVersion = 2; return c; };

// 업체 정보는 localStorage에서 온다 — 테스트용으로만 stub한다 (실제 값 아님).
globalThis.localStorage = {
  getItem: (key) => key === 'aiSiteManager.supplier'
    ? JSON.stringify({ name: '테스트업체', owner: '대표', bizNo: '000-00-00000', phone: '010-0000-0000', address: '경북 안동시 테스트로 1', account: '테스트은행 000-0000 (대표)' })
    : null,
  setItem: () => {},
};

// ── 1. 조사 헬퍼 ─────────────────────────────────────────────
ok('조사 도배로', josa('도배', '으로/로') === '도배로');
ok('조사 철거로', josa('철거', '으로/로') === '철거로');
ok('조사 전기로', josa('전기', '으로/로') === '전기로');
ok('조사 욕실로(ㄹ 받침)', josa('욕실', '으로/로') === '욕실로');
ok('조사 주방으로', josa('주방', '으로/로') === '주방으로');
ok('조사 필름으로', josa('필름', '으로/로') === '필름으로');
ok('조사 도배는', josa('도배', '은/는') === '도배는');
ok('조사 욕실은', josa('욕실', '은/는') === '욕실은');
ok('조사 안내문을', josa('안내문', '을/를') === '안내문을');
ok('조사 초안을', josa('초안', '을/를') === '초안을');
ok('조사 숫자 3은', josa('3', '은/는') === '3은');
ok('조사 숫자 2는', josa('2', '은/는') === '2는');
ok('조사 숫자 1로', josa('1', '으로/로') === '1로');

// ── 2. 일수 변경 인건비 자동 재계산 ──────────────────────────
const bathBaseCase = mk('bathroom', { sizeValue: '1', sizeUnit: '칸', notes: '욕실 올철거 타일 도기 교체' });
const bathBase = computeEstimate(bathBaseCase);
const bathLongCase = mk('bathroom', { sizeValue: '1', sizeUnit: '칸', notes: '욕실 올철거 타일 도기 교체', scheduleEdit: { days: 7, mode: 'people' } });
const bathLong = computeEstimate(bathLongCase);
const bathShortCase = mk('bathroom', { sizeValue: '1', sizeUnit: '칸', notes: '욕실 올철거 타일 도기 교체', scheduleEdit: { days: 3, mode: 'people' } });
const bathShort = computeEstimate(bathShortCase);
ok('일수 people 5→7 인건비 증가', bathLong.scheduleDelta > 0 && bathLong.laborTotal > bathBase.laborTotal, `${bathBase.laborTotal}→${bathLong.laborTotal} delta=${bathLong.scheduleDelta}`);
ok('일수 people 5→3 인건비 감소', bathShort.scheduleDelta < 0 && bathShort.laborTotal < bathBase.laborTotal, `${bathBase.laborTotal}→${bathShort.laborTotal} delta=${bathShort.scheduleDelta}`);
for (const mode of ['wait', 'faster']) {
  const c = mk('bathroom', { sizeValue: '1', sizeUnit: '칸', notes: '욕실 올철거 타일 도기 교체', scheduleEdit: { days: 7, mode } });
  const calc = computeEstimate(c);
  ok(`일수 ${mode} 비용 그대로`, calc.scheduleDelta === 0 && calc.totalDirectCost === bathBase.totalDirectCost, `${calc.scheduleDelta} ${bathBase.totalDirectCost}→${calc.totalDirectCost}`);
}
const lockedCase = mk('bathroom', { sizeValue: '1', sizeUnit: '칸', notes: '욕실 올철거 타일 도기 교체', calledPrice: String(Math.round(bathBase.clientPrice)), scheduleEdit: { days: 7, mode: 'people' } });
const locked = computeEstimate(lockedCase);
ok('합의금액 잠금 시 일수 늘면 남는 돈 감소', locked.clientPrice === Math.round(bathBase.clientPrice) && locked.netProfitBuffered < bathBase.netProfitBuffered,
  `${bathBase.netProfitBuffered}→${locked.netProfitBuffered}`);
const scheduleLine = bathLong.items.find((i) => i.id === 'schedule_labor');
ok('일수 조정 줄 금액 일치', scheduleLine?.amount === bathLong.scheduleDelta, `${scheduleLine?.amount} vs ${bathLong.scheduleDelta}`);

// ── 3. 판단 문장·색 통일 ─────────────────────────────────────
const q = quoteSignal(bathBase, bathBaseCase);
const f = finalSignal(bathBase, bathBaseCase);
ok('2·4단계 판단 제목 동일 계열', q.title === f.title, `${q.title} / ${f.title}`);
ok('2·4단계 판단 색 동일', q.level === f.level, `${q.level} / ${f.level}`);
const overCase = mk('bathroom', { sizeValue: '1', sizeUnit: '칸', notes: '욕실 올철거 타일 도기 교체', calledPrice: '900' });
const overCalc = computeEstimate(overCase);
const qo = quoteSignal(overCalc, overCase);
const fo = finalSignal(overCalc, overCase);
ok('시세 초과 시 둘 다 노랑', qo.level === 'yellow' && fo.level === 'yellow', `${qo.level}/${fo.level}`);
ok('시세 초과 제목 통일', qo.title === fo.title && /시세보다 비쌈/.test(qo.title), `${qo.title} / ${fo.title}`);
ok('시세 초과분 동일', qo.marketOver?.overBy === fo.marketOver?.overBy, `${qo.marketOver?.overBy} vs ${fo.marketOver?.overBy}`);

// ── 4. 공정별 금액 + 복사 견적서 업체 정보 ───────────────────
const processLines = allocateProcessLines(bathBase, bathBaseCase);
ok('단일 공종 공정별 금액 합계', processLines.reduce((s, l) => s + (l.amount || 0), 0) === Math.round(bathBase.clientPrice),
  JSON.stringify(processLines));
const combinedCase = mk('combined', {
  sizeValue: '24', sizeUnit: '평', notes: '욕실 주방 도배 전체 인테리어',
  subScopes: ['bathroom', 'kitchen', 'wallpaper'],
});
const combinedCalc = computeEstimate(combinedCase);
const combinedLines = allocateProcessLines(combinedCalc, combinedCase);
ok('복합 공종 공정별 금액 합계', combinedLines.reduce((s, l) => s + (l.amount || 0), 0) === Math.round(combinedCalc.clientPrice),
  `${combinedLines.map((l) => `${l.name}:${l.amount}`).join(',')} vs ${combinedCalc.clientPrice}`);
const quote = quoteText(buildQuote(bathBaseCase, bathBase), bathBase);
ok('복사 견적서 공정별 금액 포함', quote.includes('■ 공정별 금액'));
ok('복사 견적서 업체 정보·계좌 포함', quote.includes('■ 업체 정보') && quote.includes('입금 계좌: 테스트은행'));
ok('복사 견적서 금지어 없음', clientDocForbidden(quote).length === 0, clientDocForbidden(quote).join(','));
ok('견적 글 금지어 없음', clientDocForbidden(clientQuoteMessage(bathBaseCase, bathBase)).length === 0);
ok('견적 문자 금지어 없음', clientDocForbidden(estimateSms(bathBaseCase, bathBase)).length === 0);

// ── 5. 인부 문자 정확화 + 게이트 ─────────────────────────────
const dispatchCase = mk('bathroom', {
  sizeValue: '1', sizeUnit: '칸', notes: '욕실 올철거 타일 도기 교체',
  location: '경북 안동시 테스트아파트 101동 1203호',
  startDate: '2027-12-18',
  lifting: { floor: 12, elevator: 'yes', ladderAllowed: 'yes', carryDistance: 10, mode: 'elevator' },
  dispatch: { date: '2027-12-18', time: '08:30', vehicle: '1톤 포터', safetyEdu: true, meeting: '101동 1층 경비실 앞', parking: '지하 2층 방문 주차' },
});
const dispatchCalc = computeEstimate(dispatchCase);
const dispatchText = dispatchMessage(dispatchCase, dispatchCalc);
ok('인부 문자 내일 고정 제거', !dispatchText.includes('내일 작업 안내'));
ok('인부 문자 실제 날짜 포함', dispatchText.includes('[12/18(토) 작업 안내]') && dispatchText.includes('12/18(토) 08:30'), dispatchText.split('\n')[0]);
ok('인부 문자 주소·연락처 포함', dispatchText.includes('101동 1203호') && dispatchText.includes('담당 연락처: 010-0000-0000'));
ok('인부 문자 집결·주차 포함', dispatchText.includes('집결 장소: 101동 1층 경비실 앞') && dispatchText.includes('주차: 지하 2층 방문 주차'));
ok('인부 문자 게이트 통과', docGate(dispatchCase, dispatchCalc, 'dispatch', dispatchText).ok);
const noAddress = { ...dispatchCase, location: '' };
ok('주소 없으면 인부 문자 차단', !docGate(noAddress, dispatchCalc, 'dispatch').ok);
const unknownLift = { ...dispatchCase, lifting: { ...dispatchCase.lifting, floor: '', elevator: 'unknown' } };
ok('층수·엘베 미확인이면 인부 문자 차단', !docGate(unknownLift, dispatchCalc, 'dispatch').ok);
const combinedDispatchCase = mk('combined', {
  sizeValue: '24', sizeUnit: '평', notes: '전체 인테리어', location: '경북 안동시 테스트아파트 101동 1203호', startDate: '2027-12-18',
  subScopes: ['demolition', 'plumbing', 'film', 'window', 'floor', 'paint'],
  lifting: { floor: 3, elevator: 'no', ladderAllowed: 'yes', carryDistance: 10, mode: 'carry' },
  dispatch: { date: '2027-12-18', time: '08:00', vehicle: '1톤 포터', safetyEdu: true, meeting: '', parking: '' },
});
const combinedDispatch = dispatchMessage(combinedDispatchCase, computeEstimate(combinedDispatchCase));
ok('복합 인부 문자 공정 잘림 없음', ['배관·수전', '필름·시트지', '창호 철거', '바닥재', '퍼티·도장'].every((x) => combinedDispatch.includes(x)), combinedDispatch);

// ── 6. 금지어 출력 전 검사 ───────────────────────────────────
ok('금지어 검사 원가·마진', clientDocForbidden('원가와 마진을 보세요').join(',') === '원가,마진');
ok('금지어 검사 청구 단가', clientDocForbidden('청구 22만/일').includes('내부 단가'));
ok('석면 안전 문구는 금지어 아님', clientDocForbidden('석면 발견 시 조사·해체·처리').length === 0);
ok('docGate 실제 글 금지어 차단', !docGate(bathBaseCase, bathBase, 'estimate', '원가를 알려드립니다').ok);
const orderGroups = buildOrderGroups(mk('wallpaper', { sizeValue: '24', sizeUnit: '평', notes: '합지 도배 장판' }), computeEstimate(mk('wallpaper', { sizeValue: '24', sizeUnit: '평', notes: '합지 도배 장판' })), null, null);
ok('발주 복사 글 로스·D-day 없음', orderGroups.every((g) => !/로스|D-\d/.test(g.message)), orderGroups.map((g) => g.message).join('\n'));

// ── 7. 문구·디자인 토큰 정적 검사 ────────────────────────────
const root = process.cwd();
const srcFiles = [];
const walk = (dir) => {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full);
    else if (/\.(js|jsx)$/.test(ent.name)) srcFiles.push(full);
  }
};
walk(path.join(root, 'src'));
const srcText = srcFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
ok('사용자 문구 보수적/멘트/보호됨/방어선 없음', !/보수적|멘트|보호됨|방어선/.test(srcText.replace(/시멘트/g, '')));
ok('실제 window.confirm/prompt 없음', !/window\.(confirm|prompt)\s*\(/.test(srcText));
ok('기계 교체 파손 패턴 없음', !/시보낼|번부르는|상부르는|암부르는|사업자번호부르는|비밀번호부르는/.test(srcText));
const tailwind = fs.readFileSync(path.join(root, 'tailwind.config.js'), 'utf8');
ok('타입 스케일 최소 14px·설명 15px (라운드27 밀도 예산)', tailwind.includes("'2xs': ['0.875rem'") && tailwind.includes("xs: ['0.9375rem'") && tailwind.includes("sm: ['0.9375rem'"));
const contrast = (hex) => {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const lum = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  return 1.05 / (lum + 0.05);
};
const ink3 = tailwind.match(/3: '(#[0-9A-Fa-f]{6})'/)?.[1];
const ink4 = tailwind.match(/4: '(#[0-9A-Fa-f]{6})'/)?.[1];
ok('ink-3 대비 4.5:1 이상', contrast(ink3) >= 4.5, `${ink3} ${contrast(ink3).toFixed(2)}`);
ok('ink-4 대비 4.5:1 이상', contrast(ink4) >= 4.5, `${ink4} ${contrast(ink4).toFixed(2)}`);
const css = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
ok('버튼 최소 높이 48px', /button,[\s\S]*?min-height:\s*48px/.test(css));
ok('글자 크게 토글 파일 존재', fs.existsSync(path.join(root, 'src/lib/bigText.js')));

console.log(`라운드8 검사 ${count}건 · 문제 ${errors.length}건`);
errors.forEach((e) => console.log(`  ✗ ${e}`));
process.exit(errors.length ? 1 : 0);
