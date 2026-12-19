// 라운드181~185 회귀: 현장 일지·작업 사진 설명 · 손님 선택 옵션 ·
// 자재 브랜드·모델 · 공사 중단·연기 · 완료 사진 앨범 · 케이스 0건 ·
// 교차검수+실사용 판정. 페르소나는 시뮬레이션이며 실기기 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase, sanitizeStoredCase, duplicateCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import {
  addDiaryEntry, removeDiaryEntry, normalizeDiaryLog, diarySummary, setPhotoCaption,
  addOptionEntry, cycleOptionStatus, removeOptionEntry, normalizeOptionLog, optionSummary,
  addMaterialSpecEntry, removeMaterialSpecEntry, normalizeMaterialSpecLog, materialSpecSummary,
  addDelayEntry, resumeDelayEntry, removeDelayEntry, normalizeDelayLog, delaySummary,
  photoAlbumSummary,
} from '../src/lib/diaryRecords.js';
import { handoverText } from '../src/lib/handover.js';
import { applyMerge } from '../src/lib/merge.js';
import { POOL_META } from '../src/lib/referencePool.js';
import { copyGateForText } from '../src/lib/copyGuard.js';
import { kstToday } from '../src/lib/date.js';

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

// ── 181 현장 일지·작업 사진 설명 ──
{
  let log = addDiaryEntry([], { date: '2026-12-17', work: '욕실 방수 1차' });
  log = addDiaryEntry(log, { date: '2026-12-18', work: '도배 바탕 정리' });
  log = addDiaryEntry(log, { date: '2026-12-18', work: '주방 실측' });
  const s = diarySummary(log);
  ok(s.count === 3 && s.days === 2 && s.last.work === '주방 실측', '181 일지 건수·기록 일수·마지막 기록 집계');
  ok(addDiaryEntry(log, { work: '  ' }).length === 3, '181 빈 일지 추가 차단');
  ok(removeDiaryEntry(log, log[0].id).length === 2, '181 일지 삭제');
  ok(normalizeDiaryLog([{ work: '' }, null, { work: 'x', date: '2026-13-40' }]).length === 1
    && normalizeDiaryLog([{ work: 'x', date: '2026-13-40' }])[0].date === '', '181 깨진 일지 저장본 정규화');
  const photos = setPhotoCaption([{ name: 'a', phase: 'after' }, { name: 'b' }], 0, '  안방 욕실 방수 후  ');
  ok(photos[0].caption === '안방 욕실 방수 후' && !photos[1].caption, '181 사진 설명 붙이기·다른 사진 무변경');
  ok(setPhotoCaption(photos, 9, 'x').length === 2, '181 없는 사진 설명 시도 무해');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/현장 일지/.test(build) && /오늘 한 일/.test(build), '181 시공 탭 일지 UI 배선');
}

// ── 182 손님 선택 옵션 기록 ──
{
  let log = addOptionEntry([], { date: '2026-12-18', item: '도배지', choice: '실크 아이보리' });
  log = addOptionEntry(log, { date: '2026-12-18', item: '바닥', choice: '강마루 오크', status: '확정' });
  let s = optionSummary(log);
  ok(s.count === 2 && s.open === 1 && s.decided === 1, '182 선택 미정·확정 집계');
  log = cycleOptionStatus(log, log[0].id);
  ok(log[0].status === '확정' && optionSummary(log).open === 0, '182 미정→확정 상태 전환');
  log = cycleOptionStatus(log, log[0].id);
  ok(log[0].status === '변경됨' && optionSummary(log).changed === 1, '182 확정→변경됨 상태 전환');
  ok(addOptionEntry(log, { item: ' ', choice: '' }).length === 2, '182 빈 선택 추가 차단');
  ok(normalizeOptionLog([{ item: '', choice: '' }, { item: 'x', status: '이상한값' }])[0].status === '미정',
    '182 깨진 상태값은 미정으로 정규화');
  ok(removeOptionEntry(log, log[1].id).length === 1, '182 선택 기록 삭제');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/손님 선택 기록/.test(build), '182 시공 탭 선택 기록 UI 배선');
}

// ── 183 자재 브랜드·모델 기록 ──
{
  let log = addMaterialSpecEntry([], { date: '2026-12-18', item: '변기', brand: '대림', model: 'CC-123', color: '화이트' });
  log = addMaterialSpecEntry(log, { date: '2026-12-18', item: '수전' });
  const s = materialSpecSummary(log);
  ok(s.count === 2 && s.noModel === 1, '183 자재 사양·모델 미기록 집계');
  ok(addMaterialSpecEntry(log, { item: ' ' }).length === 2, '183 빈 자재 추가 차단');
  ok(normalizeMaterialSpecLog([{ item: '' }, null]).length === 0, '183 깨진 사양 저장본 정규화');
  ok(removeMaterialSpecEntry(log, log[0].id).length === 1, '183 사양 기록 삭제');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/자재 브랜드·모델 기록/.test(build) && /모델 미기록/.test(build), '183 시공 탭 사양 UI 배선');
}

// ── 184 공사 중단·연기 기록 ──
{
  let log = addDelayEntry([], { startDate: '2026-12-16', reason: '날씨' });
  let s = delaySummary(log, '2026-12-18');
  ok(s.open === 1 && s.totalDays === 3, '184 중단 중 기간 일수 집계 (16~18일=3일)');
  log = resumeDelayEntry(log, log[0].id, '2026-12-18');
  s = delaySummary(log, '2026-12-20');
  ok(s.open === 0 && s.totalDays === 3 && log[0].endDate === '2026-12-18', '184 재개 표시 후 일수 고정');
  ok(addDelayEntry(log, { startDate: '2026-13-40' }).length === 1, '184 없는 날짜 중단 차단');
  const broken = normalizeDelayLog([{ startDate: '2026-12-18', endDate: '2026-12-10', reason: '이상한값' }]);
  ok(broken[0].endDate === '' && broken[0].reason === '기타' && broken[0].resumed === false,
    '184 끝이 시작보다 앞이면 미종료로 정규화');
  ok(removeDelayEntry(log, log[0].id).length === 0, '184 중단 기록 삭제');
  const build = src('../src/components/tabs/BuildTab.jsx');
  ok(/공사 중단·연기 기록/.test(build) && /오늘부터 중단 기록/.test(build), '184 시공 탭 중단 UI 배선');
}

// ── 185 완료 사진 앨범 정리·케이스 ──
{
  const photos = [
    { kind: 'site', phase: 'before', caption: '욕실 전' },
    { kind: 'site', phase: 'during' },
    { kind: 'site', phase: 'after', caption: '욕실 후' },
    { kind: 'site' },
    { kind: 'screenshot', phase: 'after' },
  ];
  const s = photoAlbumSummary(photos);
  ok(s.total === 4 && s.before === 1 && s.during === 1 && s.after === 1 && s.unphased === 1,
    '185 앨범 단계별 집계 (캡처 사진 제외)');
  ok(s.noCaption === 2 && s.hasPair === true, '185 설명 없는 사진·전후 쌍 판정');
  ok(photoAlbumSummary([{ phase: 'after' }]).hasPair === false, '185 후 사진만 있으면 쌍 아님');
  ok(photoAlbumSummary([]).total === 0, '185 사진 없으면 0');
  const info = src('../src/components/tabs/InfoTab.jsx');
  ok(/완료 사진 앨범/.test(info) && /작업 사진 설명/.test(info), '185 정보 탭 앨범·설명 UI 배선');
  ok(POOL_META.collected === 686 && POOL_META.detail === 294 && POOL_META.embedded === 483,
    '185 풀 686·범위확인 294·임베딩 483 유지 (신규 0건)');
  const extra30 = JSON.parse(readFileSync(new URL('../../ai-site-manager/quote-cases-extra30.json', import.meta.url), 'utf8'));
  ok(extra30.cases.length === 0 && extra30.meta.new === 0 && /템플릿/.test(extra30.meta.note),
    '185 extra30 0건·제외 사유 기록 (템플릿·평균)');
}

// ── 저장·복제·병합·인수인계 ──
{
  const c = mk('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
  c.diaryLog = addDiaryEntry([], { date: kstToday(), work: '내부 일지 작업' });
  c.optionLog = addOptionEntry([], { date: kstToday(), item: '내부 선택 항목', choice: '내부 고른 것' });
  c.materialSpecLog = addMaterialSpecEntry([], { date: kstToday(), item: '내부 자재', brand: '내부브랜드', model: '내부모델' });
  c.delayLog = addDelayEntry([], { startDate: kstToday(), reason: '날씨', memo: '내부 중단 메모' });
  const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
  ok(restored.diaryLog.length === 1 && restored.optionLog.length === 1
    && restored.materialSpecLog.length === 1 && restored.delayLog.length === 1,
  '181~184 저장·복구 일지 기록 보존');
  const dup = duplicateCase(c);
  ok(dup.diaryLog.length === 0 && dup.optionLog.length === 0
    && dup.materialSpecLog.length === 0 && dup.delayLog.length === 0,
  '181~184 복제본에 전 손님 일지 기록 안 묻음');
  const merged = applyMerge(
    [{ ...c, id: 'x1', delayLog: [{ id: 'dl1', startDate: '2026-12-16', endDate: '2026-12-18', reason: '날씨', resumed: true, memo: '' }] }],
    [{ ...c, id: 'x1', delayLog: [{ id: 'dl1', startDate: '2026-12-16', endDate: '', reason: '날씨', resumed: false, memo: '' }, { id: 'dl2', startDate: '2026-12-20', endDate: '', reason: '자재 늦음', resumed: false, memo: '' }] }],
    { x1: 'current' },
  );
  const m = merged.find((x) => x.id === 'x1');
  ok(m.delayLog.length === 2 && m.delayLog.find((x) => x.id === 'dl1').resumed === true,
    '184 병합 합집합·재개 표시 보존');
  const hand = handoverText(c, computeEstimate(c));
  ok(hand.includes('현장 일지:') && hand.includes('손님 선택 미정 1건') && hand.includes('공사 중단·연기:'),
    '181·182·184 인수인계에 일지·미정 선택·중단 표시');
  const txt = quoteText(buildQuote(c, computeEstimate(c), null, null), computeEstimate(c));
  ok(!txt.includes('내부 일지 작업') && !txt.includes('내부 선택 항목')
    && !txt.includes('내부모델') && !txt.includes('내부 중단 메모'),
  '181~184 일지 기록은 손님 문서에 안 나감');
}

// ── 185 교차검수 + 실사용 판정 (시뮬레이션) ──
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
    c.diaryLog = addDiaryEntry([], { date: kstToday(), work: '내부 일지 작업' });
    c.optionLog = addOptionEntry([], { date: kstToday(), item: '내부 선택 항목', choice: '내부 고른 것' });
    c.materialSpecLog = addMaterialSpecEntry([], { date: kstToday(), item: '내부 자재', model: '내부모델' });
    c.delayLog = addDelayEntry([], { startDate: kstToday(), reason: '날씨', memo: '내부 중단 메모' });
    const calc = computeEstimate(c);
    const doc = buildQuote(c, calc, null, null);
    const txt = quoteText(doc, calc);
    ok(calc.clientPrice > 0 && docGate({ ...c, finalQuote: true }, calc, 'quote', txt).ok === false,
      `185 ${name} 가견적 완주+식별 전 최종 차단 (${calc.clientPrice}만)`);
    const model = buildShowModel(c, calc, null, null);
    ok(doc.lines.reduce((s2, l) => s2 + l.amount, 0) === Math.round(doc.subtotal)
      && showModelLeaks(model).length === 0
      && !INTERNAL.some((w) => txt.includes(w))
      && !txt.includes('내부 일지 작업') && !txt.includes('내부모델') && copyGateForText(txt).ok,
    `185 ${name} 줄합·보여주기·문서 누출 0 (일지 기록 포함)`);
    const restored = sanitizeStoredCase(JSON.parse(JSON.stringify(c)));
    ok(computeEstimate(restored).clientPrice === calc.clientPrice
      && restored.diaryLog.length === 1 && restored.delayLog.length === 1,
    `185 ${name} 저장·복구 금액 동일·일지 기록 보존`);
    const cheap = { ...c, finalQuote: true, calledPrice: '10' };
    const cheapCalc = computeEstimate(cheap);
    ok(cheapCalc.belowFloor === true
      && docGate(cheap, cheapCalc, 'quote', quoteText(buildQuote(cheap, cheapCalc, null, null), cheapCalc)).ok === false,
    `185 ${name} 하한 아래 최종 차단`);
  }
}

console.log(`round181-185 total ${n} checks passed`);
