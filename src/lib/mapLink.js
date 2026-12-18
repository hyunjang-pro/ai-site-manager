// 현장 주소 지도 링크 (라운드162) — 주소칸에 '101동 1203호'만 적혀 있으면
// 지도 검색이 엉뚱한 동네로 간다. 지역을 앞에 붙이고 동·호수·층 꼬리는
// 검색어에서 떼어 건물·도로명까지만 찾게 한다. 주소 원문은 그대로 둔다.

export function mapQueryFor(c) {
  const loc = String(c?.location || '').trim().replace(/\s+/g, ' ');
  if (!loc) return '';
  // 동·호수·층은 지도 검색에 방해만 된다 (건물까지 찾으면 현장에서 찾는다)
  let q = loc
    .replace(/\s*\d+\s*동\s*\d+\s*호.*$/, '')
    .replace(/\s*\d+\s*호.*$/, '')
    .replace(/\s*(지하\s*)?\d+\s*층.*$/, '')
    .trim();
  if (!q) q = loc;
  const region = String(c?.region || '').trim();
  // 주소에 시·군 이름이 이미 있으면 지역을 또 붙이지 않는다
  if (region && region !== '기타' && !q.includes(region)) q = `${region} ${q}`;
  return q;
}

export function mapLinkFor(c) {
  const q = mapQueryFor(c);
  return q ? `https://map.kakao.com/?q=${encodeURIComponent(q)}` : '';
}
