// 라운드251~260 회귀: 링크 스킴 차단 · 삭제 되돌리기 · 금액 비유한 방어 ·
// 저장 시각 KST · 전화 유효번호 · 규모 환산 상한 · 거리 상한 ·
// 날짜·시간 표시 정규화 · 케이스 0건 2회 · 교차검수+실사용 판정.
// 새 기록 카드 추가 없음 — 코드 감사로 찾은 실제 결함만 고쳤다.
// 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate, wonFull, toPyung, clampDistanceInput } from '../src/lib/pricing.js';
import { wonText } from '../src/lib/bids.js';
import { safeHttpUrl, safeDownloadUrl } from '../src/lib/safeLink.js';
import { telHrefFor } from '../src/lib/phone.js';
import { kstSavedLabel } from '../src/lib/date.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { copyGateForText } from '../src/lib/copyGuard.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const INTERNAL = ['원가', '하한', '안전선', '목표가', '남는 돈', '순익', '마진', '예비비'];
const mk = (text) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  return c;
};
const root = new URL('../src/', import.meta.url).pathname;
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|jsx)$/.test(name)) files.push(p);
  }
};
walk(root);

// ── 251 링크 스킴 차단 ──
{
  ok(safeHttpUrl('https://www.g2b.go.kr/x') === 'https://www.g2b.go.kr/x', '251 https 공고 링크 유지');
  ok(safeHttpUrl('javascript:alert(1)') === '' && safeHttpUrl('data:text/html,x') === '', '251 javascript·data 링크 차단');
  ok(safeHttpUrl('  JaVaScRiPt:alert(1)') === '' && safeHttpUrl('//evil.example') === '', '251 대소문자·프로토콜상대 차단');
  ok(safeDownloadUrl('blob:https://x/1') !== '' && safeDownloadUrl('data:image/png;base64,AA') !== '', '251 사진 blob·data:image 허용');
  ok(safeDownloadUrl('data:text/html,x') === '', '251 사진 저장 data:text 차단');
  const bids = src('../src/components/BidsScreen.jsx');
  const info = src('../src/components/tabs/InfoTab.jsx');
  ok(/safeHttpUrl\(bid\.g2b\)/.test(bids) && /safeHttpUrl\(bid\.url\)/.test(bids) && /safeHttpUrl\(c\.bid\.url\)/.test(info),
    '251 공고 링크 전수 검증 적용');
}

// ── 252 삭제 되돌리기 ──
{
  const app = src('../src/App.jsx');
  ok(/label: '되돌리기'/.test(app) && /cases\.splice\(Math\.min\(idx/.test(app)
    && /deletedCases: \(prev\.deletedCases \|\| \[\]\)\.filter/.test(app),
  '252 삭제 되돌리기 원래 자리 복원+삭제기록 제거');
  const ui = src('../src/components/ui.jsx');
  ok(/actionLabel/.test(ui) && /min-h-12 shrink-0 rounded-xl bg-white/.test(ui), '252 토스트 되돌리기 버튼 48px');
  ok(/Math\.max\(toastDurationMs\(msg\), 10000\)/.test(app), '252 되돌리기 안내 10초 유지');
}

// ── 253 금액 비유한 방어 ──
{
  ok(wonFull(Infinity) === '0원' && wonFull(NaN) === '0원' && wonFull(123) === '1,230,000원', '253 wonFull Infinity·NaN 방어');
  ok(wonText(Infinity) === '0' && wonText(150000000) === '1.50억', '253 wonText Infinity 방어');
}

// ── 254 저장 시각 KST ──
{
  // UTC 2026-12-18 08:46 = KST 17:46
  const label = kstSavedLabel(new Date('2026-12-18T08:46:00Z'));
  ok(/12. 18./.test(label) && /오후 5:46/.test(label), `254 저장 시각 한국 날짜·시각 (${label})`);
  ok(kstSavedLabel(new Date('bad')) === '', '254 깨진 시각 빈 표시');
  const app = src('../src/App.jsx');
  ok(/setSavedAt\(kstSavedLabel\(\)\)/.test(app), '254 헤더 저장 시각 KST 고정');
}

// ── 255·260 케이스 0건 ──
{
  const e44 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra44.json', import.meta.url), 'utf8'));
  const e45 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra45.json', import.meta.url), 'utf8'));
  ok(e44.cases.length === 0 && e44.meta.round === 255, '255 케이스 신규 0건 (extra44)');
  ok(e45.cases.length === 0 && e45.meta.round === 260, '260 케이스 신규 0건 (extra45)');
  ok(JSON.stringify(POOL_META).includes('686'), '260 풀 686 유지');
}

// ── 256 전화 유효번호 ──
{
  ok(telHrefFor('010-1234-5678') === 'tel:01012345678', '256 휴대전화 링크');
  ok(telHrefFor('010') === '' && telHrefFor('1234') === '' && telHrefFor('') === '', '256 짧은 번호 버튼 없음');
  ok(telHrefFor('+82 10-1234-5678') === 'tel:01012345678', '256 +82 번호 국내 환산');
  ok(telHrefFor('054-123-4567') === 'tel:0541234567', '256 지역번호 링크');
  const info = src('../src/components/tabs/InfoTab.jsx');
  ok(/telHrefFor\(c\.clientPhone\)/.test(info) && /연락처를 끝까지 넣으면/.test(info), '256 전화 버튼 유효번호만+안내');
}

// ── 257 규모 환산 상한 ──
{
  ok(toPyung(9999, '칸') === 1000 && toPyung(9999, '톤') === 1000, '257 칸·톤 환산 상한 1000평');
  ok(toPyung(9999, 'm') === 1000 && toPyung(9999, '개') === 1000, '257 m·개 환산 상한 1000평');
  ok(toPyung(2, '칸') === 3.6 && toPyung(24, '평') === 24, '257 정상 규모 환산 유지');
}

// ── 258 거리 상한 ──
{
  ok(clampDistanceInput('9999') === '500' && clampDistanceInput('40') === '40', '258 거리 입력 상한 500km 정규화');
  ok(clampDistanceInput('') === '' && clampDistanceInput('12.34') === '12.3', '258 빈 값·소수 첫째 자리');
  const c = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
  const far = computeEstimate({ ...c, distanceKm: '9999' });
  const cap = computeEstimate({ ...c, distanceKm: '500' });
  ok(far.clientPrice === cap.clientPrice, '258 옛 저장값 과대 거리도 상한 계산');
}

// ── 259 날짜·시간 표시 정규화 ──
{
  const ui = src('../src/components/ui.jsx');
  ok(/const real = m &&/.test(ui) && /value=\{real \? value : ''\}/.test(ui), '259 없는 날짜(2월30일) 표시·값 일치');
  ok(/Math\.min\(23, Number\(m\[1\]\)\)/.test(ui) && /Math\.min\(59, Number\(m\[2\]\)\)/.test(ui), '259 깨진 시간 표시 정규화');
}

// ── 위험 패턴 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
  const hits = files.filter((p) => {
    const s = readFileSync(p, 'utf8');
    return s.includes(sink) || /\beval\s*\(/.test(s) || /new Function/.test(s);
  });
  ok(hits.length === 0, `260 HTML 삽입·eval·new Function 0 (파일 ${files.length}개 검사)`);
}

// ── 260 교차검수 + 실사용 판정 (시뮬레이션) ──
{
  const flows = [
    ['철거', '안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다'],
    ['원복', '구미 20평 카페 원상복구 해야 해요 폐업했어요 폐기물 포함 1층'],
    ['욕실', '구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음'],
    ['도배', '안동 24평 아파트 도배 장판 해주세요 실크벽지로요'],
    ['복합', '안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음'],
  ];
  for (const [name, text] of flows) {
    const c = mk(text);
    const calc = computeEstimate(c);
    const q = buildQuote(c, calc, null, null);
    const txt = quoteText(q, calc);
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `260 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `260 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice, `260 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `260 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round251-260 total ${n} checks passed`);
