import { funnelAggregate } from './metrics.js';

// 식별 단계 분리 (라운드51, Don 확정 흐름)
// 가견적(정보 적음·구간+확인 전 표시) → 답사(현장 식별) → 최종 견적(식별 완료, 오차 15% 목표 구간)
// 손님에게 물어볼 것(숨고 답장용)과 현장에서 확인할 것(답사 체크리스트)을 분리한다.

export function customerQuestions(trade, subScopes = []) {
  const scopes = Array.isArray(subScopes) ? subScopes : [];
  const q = [];
  if (trade === 'demolition' || scopes.includes('demolition')) {
    q.push('어디까지 뜯어요? (마감만 / 뜯기만 / 원래대로 복구까지)');
    q.push('뜯은 쓰레기는 누가 치워요? (저희가 / 직접 / 아직 모름)');
    q.push('가게예요, 집이에요? 지원금 받는 현장인가요?');
  }
  if (trade === 'bathroom' || scopes.includes('bathroom')) q.push('욕실은 올수리예요, 덧방이에요, 타일만이에요?');
  if (trade === 'kitchen' || scopes.includes('kitchen')) q.push('싱크대 길이가 대략 몇 m예요? 사진 있으면 보내 주세요.');
  if (trade === 'wallpaper' || scopes.includes('wallpaper')) q.push('몇 평이고, 도배만이에요 장판도 같이예요?');
  if (!q.length) q.push('공사 규모(평·칸·길이)와 현장 사진 보내 주세요.');
  q.push('몇 층이고 엘리베이터 있어요?');
  return q;
}

export function siteChecklist(trade, subScopes = []) {
  const scopes = Array.isArray(subScopes) ? subScopes : [];
  const list = ['현장 사진 (전체·문제 부위)', '층수·엘리베이터·반출 동선'];
  if (trade === 'wallpaper' || scopes.includes('wallpaper') || scopes.includes('floor')) {
    list.push('도배 바탕 상태 (기본 / 띄움·부직포 / 풀공정 초배)', '곰팡이·누수 흔적', '바닥 바탕·수평');
  }
  if (trade === 'bathroom' || scopes.includes('bathroom')) {
    list.push('욕실 방식 확정 (올수리/덧방/타일만/도기만)', '배관·방수 상태', '도기·수전 교체 범위');
  }
  if (trade === 'demolition' || scopes.includes('demolition')) {
    list.push('철거 범위 경계 (어디까지 뜯는지)', '폐기물 종류·양 (차량 대수)', '석면 의심 자재', '원복 기준선 (설비까지/마감까지)');
  }
  if (trade === 'kitchen' || scopes.includes('kitchen')) list.push('싱크대 길이 실측', '가스·급배수 위치', '벽타일 상태');
  list.push('설비·전기 손댈 곳');
  return list;
}

export function estimateStage(identifyComplete) {
  return identifyComplete
    ? { key: 'final', label: '최종 견적 가능', note: '현장 식별이 끝나 확정 금액으로 보낼 수 있어요.' }
    : { key: 'tentative', label: '확인 전 가견적', note: '아직 현장 확인 전이에요. 구간으로 안내하고, 답사 후 최종 견적을 확정하세요.' };
}

// 응답 퍼널 기록 (로컬 전용, 서버 전송 없음) — 질문별 답·게이트 우회를 남겨
// 응답률을 실측하기 위한 최소 기록. 부모님 화면에는 노출하지 않는다.
const FUNNEL_KEY = 'hyunjang-funnel-v1';
export function recordFunnel(event) {
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = JSON.parse(localStorage.getItem(FUNNEL_KEY) || '[]');
    const rows = Array.isArray(raw) ? raw : [];
    rows.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, at: new Date().toISOString(), ...event });
    localStorage.setItem(FUNNEL_KEY, JSON.stringify(rows.slice(-500)));
  } catch (e) { /* 기록 실패가 견적을 막으면 안 된다 */ }
}
export function funnelSummary() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const rows = JSON.parse(localStorage.getItem(FUNNEL_KEY) || '[]');
    return funnelAggregate(Array.isArray(rows) ? rows : []);
  } catch (e) { return funnelAggregate([]); }
}
