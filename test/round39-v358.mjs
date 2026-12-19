// 라운드39 회귀 — 도메인 검수관 3인 교차검수(라운드35~38 적대 검증)에서 나온
// P1 과소·과대 열림 수정 + 잔여 P2(수전만·욕실 리모델링만·주방 전체 리모델링
// 길이·도배만+장판 그대로) 처리. 전부 자연 문장 경로로 검증한다.
import assert from 'node:assert/strict';
import { classifyRequest } from '../src/lib/classify.js';
import { composeCase } from '../src/lib/storage.js';
import { computeEstimate } from '../src/lib/pricing.js';
import { docGate } from '../src/lib/docs.js';

let n = 0;
function ok(name, cond, extra = '') {
  n += 1;
  assert.ok(cond, `${name} ${extra}`);
  console.log(`ok ${n} - ${name}`);
}
function intake(text) {
  const r = classifyRequest(text);
  const c = composeCase({ trade: r.trade, patch: r.patch, rawText: text, requestText: text });
  const calc = computeEstimate(c);
  return { r, c, calc, gate: docGate(c, calc, 'quote') };
}

// ── P1 과소 열림 수정 ──
{
  // 변기만+세면대도 얹으면 두 품목 가격 (71만 과소 → 101만)
  const a = intake('변기만 교체하고 세면대도 교체해주세요 욕실 1칸');
  ok('P1 변기만+세면대도 101만 열림', a.gate.ok && a.calc.clientPrice === 101, `${a.calc.clientPrice}`);
  const b = intake('변기만 교체하고 세면대도 바꿔주세요 욕실 1칸');
  ok('P1 변기만+세면대도 바꿔 101만', b.gate.ok && b.calc.clientPrice === 101, `${b.calc.clientPrice}`);
  const c = intake('세면대만 교체하고 변기도 교체해주세요 욕실 1칸');
  ok('P1 세면대만+변기도 101만', c.gate.ok && c.calc.clientPrice === 101, `${c.calc.clientPrice}`);
  // 반대쪽 유지 문장은 단독 유지
  const keep = intake('욕실 1칸 변기만 교체하고 세면대는 그대로요');
  ok('P1 세면대 그대로면 변기만 71만 유지', keep.gate.ok && keep.calc.clientPrice === 71, `${keep.calc.clientPrice}`);
  // 수전만+변기도는 수전 가격으로 열리지 않는다 (확인 게이트)
  const d = intake('욕실 1칸 수전만 바꾸고 변기도 바꿔주세요');
  ok('P1 수전만+변기도 합산 열림', d.gate.ok && d.calc.clientPrice === 122, `${d.calc.clientPrice}`);
  const e = intake('수전만 교체하고 세면대도 교체해주세요 욕실 1칸');
  ok('P1 수전만+세면대도 합산 열림', e.gate.ok && e.calc.clientPrice === 115, `${e.calc.clientPrice}`);
  // 주방 리모델링+도배 복합 누락 (도배만 105만 과소 → 복합 468만)
  const f = intake('주방 3.2m 리모델링하고 도배도 해주세요 24평');
  ok('P1 주방+도배 복합 468만 열림', f.gate.ok && f.calc.clientPrice === 468, `${f.calc.clientPrice} ${JSON.stringify(f.c.subScopes)}`);
  const g = intake('주방 전체 리모델링 3.2m 하고 도배도 해주세요 24평');
  ok('P1 주방 전체+도배 복합 468만', g.gate.ok && g.calc.clientPrice === 468, `${g.calc.clientPrice}`);
  // 철거+욕실+주방 길이 무동사 — 주방이 가격에 들어간다 (622만 과소 → 979만,
  // 욕실 공사 동사가 없어 확인 게이트는 닫힌 채 금액만 정합)
  const h = intake('24평 철거하고 욕실 1칸 올수리하고 주방 3.2m 해주세요');
  ok('P1 철거+욕실+주방 866만 열림', h.gate.ok && h.calc.clientPrice === 866, `${h.calc.clientPrice} ${JSON.stringify(h.c.subScopes)}`);
  const i = intake('24평 철거하고 주방 3.2m 해주세요');
  ok('P1 철거+주방 복합 616만 열림', i.gate.ok && i.calc.clientPrice === 616, `${i.calc.clientPrice} ${JSON.stringify(i.c.subScopes)}`);
  // 욕실 공간 설명이 욕실 공사 가격으로 열리던 과대 (475만) 차단
  const j = intake('24평 도배 해주세요 욕실 1칸 있어요');
  ok('P1 욕실 공간설명 과대 차단', j.gate.ok === false, `${j.calc.clientPrice} ${JSON.stringify(j.gate)}`);
  const k = intake('욕실 1칸 있는 집 도배 해주세요 24평');
  ok('P1 욕실 있는 집 도배 105만 열림 유지', k.gate.ok && k.calc.clientPrice === 105, `${k.calc.clientPrice}`);
  const l = intake('욕실 1칸 도배도 해주세요 24평');
  ok('P1 욕실 칸수+도배도 확인 차단', l.gate.ok === false, JSON.stringify(l.gate));
}

// ── P2 잔여 처리 ──
{
  // 수전만: 개수·칸수·1개 함의로 열림
  const a = intake('수전만 교체해주세요');
  ok('P2 수전만 1개 함의 51만 열림+확인 필요', a.gate.ok && a.calc.clientPrice === 51 && a.c.needsCheck === true, `${a.calc.clientPrice}`);
  const b = intake('수전 2개만 교체해주세요');
  ok('P2 수전 2개만 61만 열림', b.gate.ok && b.calc.clientPrice === 61, `${b.calc.clientPrice}`);
  const c = intake('샤워기만 교체해주세요');
  ok('P2 샤워기만 51만 열림', c.gate.ok && c.calc.clientPrice === 51, `${c.calc.clientPrice}`);
  const d = intake('수전만 갈아주세요 욕실 1칸');
  ok('P2 수전만 갈아주세요 51만 열림', d.gate.ok && d.calc.clientPrice === 51, `${d.calc.clientPrice}`);
  // 욕실/주방 리모델링만 과차단 해소 (공간 한정일 때만)
  const e = intake('욕실 1칸 리모델링만 해주세요');
  ok('P2 욕실 1칸 리모델링만 389만 열림', e.gate.ok && e.calc.clientPrice === 389, `${e.calc.clientPrice} ${JSON.stringify(e.gate)}`);
  const f = intake('욕실 1칸 리모델링만 하고 나머지는 그대로요');
  ok('P2 욕실 리모델링만+나머지 그대로 열림', f.gate.ok && f.calc.clientPrice === 389, JSON.stringify(f.gate));
  const g = intake('주방 3.2m 리모델링만 해주세요');
  ok('P2 주방 3.2m 리모델링만 358만 열림', g.gate.ok && g.calc.clientPrice === 358, `${g.calc.clientPrice} ${JSON.stringify(g.gate)}`);
  const h = intake('전체 리모델링만 해주세요 24평');
  ok('P2 전체 리모델링만은 차단 유지', h.gate.ok === false, JSON.stringify(h.gate));
  const i = intake('욕실 리모델링만 하고 철거는 안 해요 1칸');
  ok('P2 철거 안 한다는 리모델링만 차단 유지', i.gate.ok === false, JSON.stringify(i.gate));
  const j = intake('욕실 리모델링만 해주세요');
  ok('P2 칸수 없는 욕실 리모델링만 규모 미정 차단 유지', j.gate.ok === false && j.c.sizeUnknown === true, JSON.stringify(j.gate));
  // 주방 전체 리모델링 길이 인식
  const k = intake('주방 전체 리모델링 3.2m 해주세요');
  ok('P2 주방 전체 리모델링 3.2m 358만 열림', k.gate.ok && k.calc.clientPrice === 358, `${k.calc.clientPrice}`);
  const l = intake('주방 전체 리모델링 삼미터 해주세요');
  ok('P2 주방 전체 리모델링 삼미터 341만 열림', l.gate.ok && l.calc.clientPrice === 341, `${l.calc.clientPrice}`);
  const m = intake('주방 전체 리모델링 해주세요');
  ok('P2 길이 없는 주방 전체 리모델링 차단 유지', m.gate.ok === false, JSON.stringify(m.gate));
  const o = intake('주방 전체 리모델링 12m 해주세요');
  ok('P2 주방 12m 규모 상식 차단', o.gate.ok === false, JSON.stringify(o.gate));
  // 도배만+장판/마루/바닥 그대로 과대 해소
  const p = intake('24평 도배만 하고 장판은 그대로요');
  ok('P2 도배만+장판 그대로요 105만', p.gate.ok && p.calc.clientPrice === 105, `${p.calc.clientPrice}`);
  const q = intake('24평 장판만 하고 도배는 그대로요');
  ok('P2 장판만+도배 그대로요 114만', q.gate.ok && q.calc.clientPrice === 114, `${q.calc.clientPrice}`);
  const r = intake('24평 도배만 하고 마루는 그대로요');
  ok('P2 도배만+마루 그대로요 105만', r.gate.ok && r.calc.clientPrice === 105, `${r.calc.clientPrice}`);
  const s = intake('24평 실크 도배만 하고 장판은 안 건드려요');
  ok('P2 실크 도배만+장판 안 건드려요 148만', s.gate.ok && s.calc.clientPrice === 148, `${s.calc.clientPrice}`);
  const t = intake('24평 도배만 하고 장판도 교체해주세요');
  ok('P2 도배만+장판도 교체는 215만 유지', t.gate.ok && t.calc.clientPrice === 215, `${t.calc.clientPrice}`);
  const u = intake('24평 도배만 하고 천장은 그대로요');
  ok('P2 도배만+천장 그대로 차단 유지', u.gate.ok === false, JSON.stringify(u.gate));
}

console.log(`round39-v358: ${n} checks passed`);
