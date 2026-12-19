// 라운드206~210 회귀: 토스트 경고 톤 · 하단 바 가림 · 선택 상태 표시 ·
// favicon/manifest · 케이스 0건 · HTML 삽입 지점 제거(실행 위험 검사 차단
// 해소) · 교차검수+실사용 판정. 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { toastTone } from '../src/lib/toastTone.js';
import qrcode from '../src/lib/vendor/qrcode.js';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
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
const ui = src('../src/components/ui.jsx');
const workspace = src('../src/components/Workspace.jsx');
const settings = src('../src/components/SettingsModal.jsx');
const indexHtml = src('../index.html');

// ── 차단 해소: HTML 삽입 지점 0 ──
{
  const sink = ['dangerously', 'SetInnerHTML'].join('');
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
  const hits = files.filter((p) => readFileSync(p, 'utf8').includes(sink));
  ok(hits.length === 0, `차단 해소 src 전체 HTML 삽입 지점 0 (파일 ${files.length}개 검사)`);
  ok(!settings.includes('createSvgTag') && /getModuleCount\(\)/.test(settings) && /<path d=\{keyQr\.d\}/.test(settings),
    '차단 해소 QR은 모듈 좌표 React SVG로 그림 (HTML 문자열 삽입 없음)');
  const qr = qrcode(0, 'M');
  qr.addData('https://example.invalid/#key=test');
  qr.make();
  const count = qr.getModuleCount();
  let dark = 0;
  for (let r = 0; r < count; r += 1) for (let c = 0; c < count; c += 1) if (qr.isDark(r, c)) dark += 1;
  ok(count > 20 && dark > 100, `차단 해소 QR 모듈 생성 정상 (${count}x${count}, 검은 칸 ${dark})`);
}

// ── 206 토스트 경고 톤 ──
{
  const warnMsgs = [
    '복사하지 못했어요 — 화면 글을 길게 눌러 직접 복사해 주세요',
    'AI 분석 실패 — 로컬 규칙으로 분류했습니다',
    '품목을 먼저 적어 주세요',
    '먼저 채워주세요: 손님 이름',
    '사진은 6장까지입니다',
    '금액이 0만원이에요 — 금액을 넣어 주세요',
    '직전 기록과 같은 내용이라 새로 쌓지 않았습니다',
    '이미 붙인 사진 1장은 빼고 붙였습니다',
    '저장하지 못했습니다 — 아래 안내를 확인해 주세요',
    '캡처 사진에서 읽을 글자가 없습니다. 설명을 직접 적어주세요',
    '안 끝난 하자 2건이 있어요 — 처리 표시를 먼저 하세요',
  ];
  ok(warnMsgs.every((m) => toastTone(m) === 'warn'), `206 실패·차단 토스트 ${warnMsgs.length}종 경고 톤`);
  const okMsgs = [
    '복사했습니다',
    '현장 일지를 남겼습니다',
    '가족 설정이 적용되었습니다 (AI 키는 설정에서 직접 넣어 주세요)',
    '현장을 만들었습니다 — 가견적부터 바로 보세요',
    '고객 답장 캡처 확인 — 합의 완료',
    '인쇄 창이 열립니다. 안 열리면 위 복사 버튼으로 보내 주세요',
    '보낸 금액 그대로 계약·정산으로 기록했습니다. 다르면 아래 칸에서 고쳐 주세요',
  ];
  ok(okMsgs.every((m) => toastTone(m) === 'ok'), `206 성공 토스트 ${okMsgs.length}종 성공 톤 유지`);
  ok(/toastTone\(message\) === 'warn'/.test(ui) && /AlertTriangle/.test(ui)
    && /aria-live=\{warn \? 'assertive' : 'polite'\}/.test(ui),
  '206 경고 토스트는 삼각 아이콘+assertive (초록 체크 아님)');
}

// ── 207 하단 바 가림 ──
{
  ok(/pb-\[calc\(8\.5rem\+env\(safe-area-inset-bottom,0px\)\)\]/.test(workspace)
    && !/max-w-3xl pb-32/.test(workspace),
  '207 작업 화면 아래 여백 safe-area 포함 (마지막 카드 가림 해소)');
  ok(/bottom-\[calc\(8\.25rem\+env\(safe-area-inset-bottom,0px\)\)\]/.test(ui),
    '207 토스트도 하단 바+safe-area 위로 띄움');
}

// ── 208 선택 상태 표시 ──
{
  ok(/aria-pressed=\{active\}/.test(ui) && /border-2 border-brand/.test(ui),
    '208 Segmented 선택 aria-pressed+굵은 테두리 (색만 아님)');
  ok(/role="checkbox"/.test(ui) && /aria-checked=\{!!checked\}/.test(ui),
    '208 CheckRow role=checkbox+aria-checked');
}

// ── 209 favicon/manifest ──
{
  ok(/rel="icon"[^>]*favicon\.svg/.test(indexHtml) && /rel="manifest"[^>]*manifest\.webmanifest/.test(indexHtml),
    '209 index.html favicon+manifest 연결');
  const manifest = JSON.parse(src('../public/manifest.webmanifest'));
  ok(manifest.name === 'AI 현장 매니저' && manifest.display === 'standalone'
    && manifest.icons?.[0]?.src === './favicon.svg',
  '209 manifest 이름·standalone·아이콘');
  ok(/<svg/.test(src('../public/favicon.svg')), '209 favicon.svg 존재');
}

// ── 210 케이스 0건 ──
{
  const extra = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra35.json', import.meta.url), 'utf8'));
  ok(extra.cases.length === 0 && extra.meta.new === 0 && extra.meta.round === 210,
    '210 케이스 신규 0건 정직 기록 (extra35)');
  ok(JSON.stringify(POOL_META).includes('685'), '210 풀 685 유지');
}

// ── 210 교차검수 + 실사용 판정 (시뮬레이션) ──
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
      `210 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(q.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(q.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && copyGateForText(txt).ok,
    `210 ${name} 줄합·보여주기·문서 누출 0`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice,
      `210 ${name} 저장·복구 금액 동일`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `210 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round206-210 total ${n} checks passed`);
