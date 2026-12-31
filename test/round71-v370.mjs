// 라운드71~75 회귀: 핵심 흐름 E2E(로직) · 단가 범위/백업 경고 · 손님 문서
// 위계 · 욕실 포함범위 식별 연결 · 교차검수 적대 프로브.
// 실사용 판정 기준: ①핵심 흐름 완주 ②돈 사고 경로 차단 ③문서 누출 0.
// 부모님 페르소나(50~60대·기계치·노안·장갑·한 손) 시뮬레이션이며
// 실제 부모님 검증이 아니다.
import { readFileSync } from 'node:fs';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { buildQuote, quoteText, docGate } from '../src/lib/docs.js';
import { buildShowModel, showModelLeaks } from '../src/lib/showMode.js';
import {
  applyConstructionPatch, applicableBathroomIncludes, bathroomIncludeLabel,
} from '../src/lib/construction.js';
import { buildBackup, backupHasSecrets, BACKUP_PLAINTEXT_WARNING } from '../src/lib/backup.js';
import { applyRatesToCases } from '../src/lib/storage.js';

let n = 0;
const ok = (cond, label) => { n += 1; if (!cond) { console.error(`FAIL ${n} - ${label}`); process.exit(1); } console.log(`ok ${n} - ${label}`); };
const intake = (text) => {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: { ...r.patch, title: r.title } });
  c.calibrationVersion = 3;
  return { c, calc: computeEstimate(c) };
};
const INTERNAL = ['원가', '하한', '안전선', '목표가', '남는 돈', '순익', '마진', '예비비'];

// ── 71 핵심 흐름 완주: 숨고 문장 → 가견적 → 답사 식별 → 최종 → 문서/보여주기 ──
{
  // 욕실: 가견적은 열리되 포함범위 확인 전 최종 차단, 확인하면 완주
  const { c, calc } = intake('구미 24평 아파트 욕실 1칸 올수리 견적요. 8층 엘리베이터 있음');
  ok(calc.clientPrice > 0, '71 욕실 가견적 금액 나옴');
  ok(calc.identifyComplete === false && calc.identifyMissing.includes('욕실 포함 범위'),
    `71 포함범위 미확인 식별 미완 (${calc.identifyMissing})`);
  const finalBefore = { ...c, finalQuote: true };
  ok(docGate(finalBefore, computeEstimate(finalBefore), 'quote').ok === false,
    '71 포함범위 미확인 최종 견적 차단');
  const done = applyConstructionPatch(applyConstructionPatch(applyConstructionPatch(c, 'bathInclude:confirm'), 'bathExtras:none'), 'materialGrade:mid');
  const doneCalc = computeEstimate(done);
  ok(doneCalc.identifyComplete === true, '71 포함범위·부가공정·등급 확인하면 식별 완료');
  const doc = buildQuote(done, doneCalc, null, null);
  const txt = quoteText(doc, doneCalc);
  ok(txt.includes('합계') && doc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc.subtotal),
    '71 문서 줄합=공급가');
  const model = buildShowModel(done, doneCalc, null, null);
  ok(showModelLeaks(model).length === 0, '71 보여주기 누출 0');
  // 철거: 범위·지원금 미확인 차단 유지
  const demo = intake('안동 24평 상가 전체 철거 견적 부탁드립니다. 2층 엘리베이터 없고 폐기물 포함입니다');
  ok(demo.calc.identifyComplete === false && demo.calc.identifyMissing.includes('철거 범위'),
    '71 철거 범위 미확인 차단 유지');
  // 모호한 문의: 규모·방식 미정으로 최종 차단
  const vague = intake('화장실 고치고 싶어요 얼마예요');
  ok(vague.calc.identifyComplete === false && vague.calc.identifyMissing.includes('규모'),
    '71 모호한 문의 규모 미정 차단');
  // 복합: 질문 축이 뜨고 금액이 나온다 (영원 미완 아님은 축 해소로 확인)
  const comp = intake('안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음');
  ok(comp.calc.clientPrice > 0 && comp.calc.identifyMissing.length > 0, '71 복합 가견적+확인 축 표시');
  // 페르소나 정적 기준: 답사 금액칸 48px, 헤더 여백, 체크박스 확대
  const surveySrc = readFileSync(new URL('../src/components/tabs/SurveyTab.jsx', import.meta.url), 'utf8');
  ok(!/field-input h-10/.test(surveySrc) && /field-input h-12 w-20/.test(surveySrc),
    '71 답사 금액 입력칸 48px (장갑·한 손)');
  ok(/bathroomInclude/.test(surveySrc) && /이대로 맞아요/.test(surveySrc),
    '71 답사 탭에서 포함범위 확정 가능');
  const wsSrc = readFileSync(new URL('../src/components/Workspace.jsx', import.meta.url), 'utf8');
  ok(/flex flex-wrap items-center gap-x-1\.5 gap-y-1 px-3/.test(wsSrc), '71 상단 요약 행 가로 넘침 수정 (라운드214 줄바꿈)');
  const journeySrc = readFileSync(new URL('./journey.mjs', import.meta.url), 'utf8');
  ok(/이 내용으로 가견적 보기/.test(journeySrc) && /ms-playwright/.test(journeySrc),
    '71 E2E 여정 스크립트 현행 버튼·브라우저 경로');
}

// ── 72 단가 적용 범위 문구 · 백업 평문 경고 ──
{
  const settingsSrc = readFileSync(new URL('../src/components/SettingsModal.jsx', import.meta.url), 'utf8');
  ok(/정산 안 끝난 이미 만든 현장 전부/.test(settingsSrc)
    && /정산 안 끝난 현장 \$\{appliedCount\}곳/.test(settingsSrc)
    && !/지금 보고 있는 현장 금액·신호등/.test(settingsSrc),
    '72 단가 적용 범위 문구=실제 동작 (전부+개수)');
  const cases = [
    { id: 'a', stage: 'prelim' }, { id: 'b', stage: 'closed' },
    { id: 'c', stage: 'quoted', archived: true }, { id: 'd', stage: 'survey' },
  ];
  ok(applyRatesToCases(cases, {}).applied === 2, '72 단가 적용 대상=정산 안 끝난 2곳');
  ok(/암호가 없습니다/.test(BACKUP_PLAINTEXT_WARNING) && /보내지 마세요/.test(BACKUP_PLAINTEXT_WARNING),
    '72 백업 평문 경고 문구');
  ok(/BACKUP_PLAINTEXT_WARNING/.test(settingsSrc) && /setExportAsk\(true\)/.test(settingsSrc),
    '72 내보내기 전 경고 확인 시트');
  const backup = buildBackup(
    { cases: [{ id: 'x', clientName: '손님' }], settings: { apiKey: 'TESTKEY-round71' } },
    { name: '업체', account: '111-222', bizNo: '123-45' }
  );
  ok(!backupHasSecrets(backup) && !JSON.stringify(backup).includes('TESTKEY-round71'),
    '72 백업 비밀값 제외 유지');
}

// ── 73 손님 문서 줄 비중·금액 위계·누출 0 ──
{
  const { c, calc } = intake('안동 24평 아파트 전체 인테리어. 철거+도배+욕실1칸+주방 싱크대, 3층 엘리베이터 없음');
  const doc = buildQuote(c, calc, null, null);
  const txt = quoteText(doc, calc);
  ok(txt.indexOf('■ 합계') > -1 && txt.indexOf('■ 합계') < txt.indexOf('■ 공사 범위')
    && txt.indexOf('■ 합계') < txt.indexOf('■ 공사 내역'),
    '73 합계가 범위·내역보다 먼저');
  ok(/합계에 포함된 것/.test(txt) && /합계에 포함되지 않은 것/.test(txt)
    && /따로 더하지 마세요/.test(txt) && /까지 유효합니다/.test(txt),
    '73 포함/제외·유효조건 명시');
  ok(doc.lines.reduce((s, l) => s + l.amount, 0) === Math.round(doc.subtotal),
    '73 복합 줄합=공급가');
  ok(!doc.scopeLines.some((s) => s.name === '도장·페인트' && s.amount > doc.subtotal * 0.3),
    `73 기본 포함 공정이 도장으로 뭉개지지 않음 (${doc.scopeLines.map((s) => `${s.name}:${s.amount}`).join(' ')})`);
  ok(doc.scopeLines.some((s) => s.name === '기본 포함 공정'),
    '73 기본 포함 공정 줄 분리');
  ok(doc.lines.some((l) => l.name === '기본 포함 공정·현장 조건'),
    '73 내역 줄 이름이 내용과 일치');
  ok(!INTERNAL.some((w) => txt.includes(w)), '73 견적서 내부어 누출 0');
  const model = buildShowModel(c, calc, null, null);
  ok(showModelLeaks(model).length === 0 && model.validUntil
    && model.lines.every((l) => typeof l.detail === 'string'),
    '73 보여주기 누출 0·유효기간·줄 설명');
  ok(model.lines.some((l) => l.detail.length > 0), '73 보여주기 줄 설명 표시 (desc 버그 수정)');
  const showSrc = readFileSync(new URL('../src/components/CustomerShowMode.jsx', import.meta.url), 'utf8');
  ok(showSrc.indexOf('합계{model.vatIncluded') < showSrc.indexOf('합계를 나눈 내역'),
    '73 보여주기 합계 카드가 내역보다 위');
  const docSrc = readFileSync(new URL('../src/components/tabs/DocTab.jsx', import.meta.url), 'utf8');
  ok(/아래 내역은 이 합계를 나눈 것입니다/.test(docSrc), '73 문서 미리보기 합계 띠');
}

// ── 74 욕실 포함범위 축 ──
{
  const full = intake('욕실 1칸 올수리 해주세요');
  ok(JSON.stringify(applicableBathroomIncludes(full.c)) === JSON.stringify(['demolition', 'waterproof']),
    '74 올수리 축=철거·폐기+방수 (죽은 폐기물 토글 제거)');
  ok(bathroomIncludeLabel(full.c, 'demolition') === '철거·폐기물', '74 올수리 철거 라벨에 폐기 포함 명시');
  const tile = intake('욕실 1칸 타일만 교체해주세요');
  ok(JSON.stringify(applicableBathroomIncludes(tile.c)) === JSON.stringify(['demolition', 'waste']),
    '74 타일만 축=타일 해체+폐기물');
  ok(tile.calc.identifyMissing.includes('욕실 포함 범위'), '74 타일만 포함범위 미확인 차단');
  // 문장 명시 → 자동 답, 금액 반영
  const said = intake('욕실 1칸 올수리 철거 방수 전부 포함해서 해주세요');
  ok(said.c.bathroom.includeAnswered === true && said.calc.identifyComplete === false
    && said.calc.identifyMissing.join(',') === '욕실 부가공정,자재 등급',
    '74 전부 포함 문장은 포함범위만 채움(부가공정·등급 별도)');
  const noWp = intake('욕실 1칸 올수리 방수는 빼고 해주세요 철거는 포함해주세요');
  ok(noWp.c.bathroom.includeWaterproof === false && noWp.calc.clientPrice < said.calc.clientPrice
    && noWp.calc.identifyMissing.join(',') === '욕실 부가공정,자재 등급',
    '74 방수 제외 문장 금액 반영+부가공정·등급만 남음');
  const overlay = intake('욕실 1칸 덧방 해주세요 폐기물 반출 포함해주세요');
  ok(overlay.c.bathroom.includeAnswered === true && overlay.calc.identifyMissing.join(',') === '욕실 부가공정,자재 등급',
    '74 덧방 폐기물 포함 문장 포함범위만 채움');
  // 토글만으로는 확정 아님, 확인 버튼으로 확정
  let c = applyConstructionPatch(full.c, 'bathInclude:waterproof');
  ok(computeEstimate(c).identifyMissing.includes('욕실 포함 범위'),
    '74 토글만으로 거짓 완료 아님');
  c = applyConstructionPatch(applyConstructionPatch(applyConstructionPatch(c, 'bathInclude:confirm'), 'bathExtras:none'), 'materialGrade:mid');
  ok(computeEstimate(c).identifyComplete === true
    && computeEstimate(c).clientPrice < full.calc.clientPrice,
    '74 확인하면 완료+제외 금액 반영');
  // 방식 바꾸면 포함 답 초기화 (이월 금지)
  const switched = applyConstructionPatch(c, 'bathMethod:overlay');
  ok(switched.bathroom.includeAnswered === false
    && computeEstimate(switched).identifyMissing.includes('욕실 포함 범위'),
    '74 방식 변경 시 포함 답 이월 없음');
  // 공유 철거 답이 방수 확인을 대신하지 않음
  const comp = intake('24평 전체 철거하고 욕실 1칸 올수리 해주세요');
  const shared = applyConstructionPatch(comp.c, 'sharedDemolition:included');
  ok(shared.bathroom.includeAnswered !== true, '74 공유 철거 답≠포함범위 확정');
}

// ── 75 교차검수 적대 프로브 ──
{
  // 철거: 폐기물 별도 문장이 포함으로 뒤집히지 않음
  const wasteOut = intake('안동 24평 상가 전체 철거, 폐기물은 저희가 치울게요');
  ok(wasteOut.calc.identifyMissing.length > 0, '75 폐기물 별도 철거 과소 확정 아님');
  // 견적돈: 하한 아래 금액 최종 차단 유지
  const cheap = { ...intake('욕실 1칸 올수리 철거 방수 전부 포함').c, calledPrice: '150', finalQuote: true };
  ok(docGate(cheap, computeEstimate(cheap), 'quote').ok === false, '75 하한 아래 최종 차단');
  // UX: 포함범위 질문이 방식 질문 뒤 순서 (방식 미답이면 포함 축 숨김)
  const vague = intake('화장실 고치고 싶어요 얼마예요');
  ok(!vague.calc.identifyMissing.includes('욕실 포함 범위')
    && vague.calc.identifyMissing.includes('욕실 방식'),
    '75 방식 먼저, 포함범위는 그 다음');
  // QA: 문서 합계=줄합, 공정합=공급가 (여러 공종)
  for (const t of [
    '24평 도배 해주세요', '주방 싱크대 3.2m 교체해주세요',
    '욕실 1칸 올수리 철거 방수 전부 포함', '24평 상가 전체 철거 폐기물 포함',
  ]) {
    const { c, calc } = intake(t);
    const doc = buildQuote(c, calc, null, null);
    const lineSum = doc.lines.reduce((s, l) => s + l.amount, 0);
    const scopeSum = (doc.scopeLines || []).reduce((s, l) => s + (l.amount || 0), 0);
    ok(lineSum === Math.round(doc.subtotal) && Math.abs(scopeSum - Math.round(doc.subtotal)) <= 1,
      `75 줄합·공정합 일치 (${t.slice(0, 12)} ${lineSum}/${scopeSum}/${Math.round(doc.subtotal)})`);
    ok(!INTERNAL.some((w) => quoteText(doc, calc).includes(w)), `75 내부어 누출 0 (${t.slice(0, 12)})`);
  }
  // 인테리어: 도기만인데 방수 축을 묻지 않음
  const fixture = intake('욕실 1칸 도기만 교체해주세요');
  ok(JSON.stringify(applicableBathroomIncludes(fixture.c)) === JSON.stringify(['waste']),
    '75 도기만 축=폐기물만');
}

console.log(`\nround71-v370: ${n} checks passed`);
