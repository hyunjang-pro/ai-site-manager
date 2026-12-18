// 관공서 일감 — 실제 나라장터 공고를 필터링하고, 투찰가·원가·남는 돈을 미리 계산한다.
import data from '../data/bids.json' with { type: 'json' };
import { TRADES } from './constants.js';
import { cloneRates, DEFAULT_RATES } from './rates.js';

export const BIDS = data.bids || [];
export const BIDS_META = { collectedAt: data.collectedAt, source: data.source, notice: data.notice };

export const BID_TRADE_TO_WORK = {
  demolition: 'demolition',
  window: 'window',
  waste: 'waste',
  interior: 'repair',
};

// 마감까지 남은 '달력일'(한국 날짜 기준). 예전 ceil(남은시간/24h)은 오늘
// 18시 마감을 오전에 봐도 '1일 남음'이라 '오늘 마감'이 절대 안 떴다 (라운드128).
export function daysLeft(deadline, now = new Date()) {
  if (!deadline) return null;
  const end = new Date(deadline);
  if (Number.isNaN(end.getTime())) return null;
  const kstDay = (d) => Math.floor((d.getTime() + 9 * 3600e3) / 864e5);
  return kstDay(end) - kstDay(now);
}

// 공고 상태는 수집 당시 status가 아니라 마감일로 매번 다시 계산한다.
// 수집 데이터가 며칠만 지나도 전부 '접수 중'으로 얼어붙어 헤더 건수가 거짓이 된다.
export function bidStatus(bid, now = new Date()) {
  const end = bid?.deadline ? new Date(bid.deadline) : null;
  if (end && !Number.isNaN(end.getTime())) return end.getTime() < now.getTime() ? 'closed' : 'open';
  return bid?.status === 'closed' ? 'closed' : 'open';
}

export function dLabel(deadline, now = new Date()) {
  const d = daysLeft(deadline, now);
  if (d === null) return '마감일 미정';
  if (d < 0) return '마감';
  if (d === 0) return '오늘 마감';
  return `${d}일 남음`;
}

// 라운드140 공고 지역 표시 정합 — 수집 데이터에 '경상북도구'(구미가 잘린 값)나
// 뭉뚱그린 '경북'만 남은 공고가 있다. 발주처·현장 글의 '경상북도○○교육(지원)청'
// 에서 실제 시·군을 복원해 표시와 장부 지역이 어긋나지 않게 한다.
const GB_CITIES = ['포항', '경주', '김천', '안동', '구미', '영주', '영천', '상주', '문경', '경산'];
const GB_COUNTIES = ['군위', '의성', '청송', '영양', '영덕', '청도', '고령', '성주', '칠곡', '예천', '봉화', '울진', '울릉'];
export function bidRegionLabel(bid) {
  const raw = String(bid?.region || '').trim();
  if (raw && raw !== '경북' && raw !== '경상북도' && !raw.startsWith('경상북도')) return raw;
  const text = `${bid?.org || ''} ${bid?.site || ''}`;
  const m = text.match(/경상북도([가-힣]{2,3})(?:교육지원청|교육청)/);
  if (m) {
    if (GB_CITIES.includes(m[1])) return `${m[1]}시`;
    if (GB_COUNTIES.includes(m[1])) return `${m[1]}군`;
  }
  if (raw.startsWith('경상북도') && raw.length > 4) return '경북';
  return raw || '경북';
}

export function wonText(n) {
  // 라운드253: Infinity가 'Infinity억'으로 표시되지 않게 유한값만
  // 라운드286: 음수(손해)가 '-50,000,000'으로 길게 나가고 억 단위도 어긋났다
  const raw = Number(n);
  const v = Number.isFinite(raw) ? raw : 0;
  const sign = v < 0 ? '-' : '';
  const a = Math.abs(v);
  if (a >= 100000000) return `${sign}${(a / 100000000).toFixed(2)}억`;
  if (a >= 10000) return `${sign}${Math.round(a / 10000).toLocaleString('ko-KR')}만`;
  return `${sign}${a.toLocaleString('ko-KR')}`;
}

// 투찰가 미리보기 — 사용자가 정한 기준: 추정가격 × 88%, 낙찰하한 87.745%
export function bidPreview(bid) {
  // 라운드286: 깨진 공고 값(Infinity·음수·원가율 200%)이 남는 돈 NaN·
  // 거짓 이익으로 표시되지 않게 유한·범위 안 값만 쓴다.
  const estRaw = Number(bid?.price);
  const est = Number.isFinite(estRaw) && estRaw > 0 ? Math.min(estRaw, 1e12) : 0;
  // 공공공사는 낙찰가의 88~93%가 실제 원가로 나가는 경우가 많다 — 넉넉히 잡는다.
  const ratioRaw = Number(bid?.costRatio);
  const ratio = Number.isFinite(ratioRaw) && ratioRaw > 0
    ? Math.min(1.5, Math.max(0.5, ratioRaw))
    : (bid?.trade === '폐기물' ? 0.93 : 0.88);
  const bidPrice = Math.round(est * 0.88);
  const floor = Math.round(est * 0.87745);
  const cost = Math.round(bidPrice * ratio);
  const profit = bidPrice - cost;
  const margin = bidPrice > 0 ? Math.round((profit / bidPrice) * 100) : 0;
  const vat = Math.round(est * 0.1);
  return {
    est,
    bidPrice,
    floor,
    cost,
    profit,
    margin,
    costRatio: ratio,
    vat,
    overFloor: bidPrice - floor,
  };
}

export function filterBids(list, f = {}, now = new Date()) {
  const region = f.region || 'all';
  const work = f.work || 'all';
  const max = Number(f.maxPrice) || 0;
  const noLicenseOnly = !!f.noLicenseOnly;
  const hideRestricted = !!f.hideRestricted;
  const openOnly = f.openOnly !== false;
  // 즐겨찾기 (라운드144) — 찜한 공고만 모아 보기. id 목록은 화면이 보관한다.
  const favOnly = !!f.favOnly;
  const favIds = new Set(Array.isArray(f.favIds) ? f.favIds : []);

  return list
    .filter((b) => (openOnly ? bidStatus(b, now) === 'open' : true))
    .filter((b) => (region === 'all' ? true : region === 'andong' ? b.regionKey === 'andong' : b.regionKey === 'gyeongbuk'))
    .filter((b) => (work === 'all' ? true : (b.workTypes || []).includes(work)))
    .filter((b) => (max ? Number(b.price) <= max : true))
    .filter((b) => (noLicenseOnly ? !b.licenseRequired || Number(b.price) < 15000000 : true))
    .filter((b) => (hideRestricted ? !b.preference : true))
    .filter((b) => (favOnly ? favIds.has(b.id) : true))
    // 접수 중 먼저, 그 안에서 마감 임박 순. 마감된 공고는 맨 뒤(최근 마감부터).
    .sort((a, b) => {
      const ao = bidStatus(a, now) === 'open' ? 0 : 1;
      const bo = bidStatus(b, now) === 'open' ? 0 : 1;
      if (ao !== bo) return ao - bo;
      const cmp = String(a.deadline || '9999').localeCompare(String(b.deadline || '9999'));
      return ao === 0 ? cmp : -cmp;
    });
}

export function bidStats(list, now = new Date()) {
  const open = list.filter((b) => bidStatus(b, now) === 'open');
  const soon = open.filter((b) => {
    const d = daysLeft(b.deadline, now);
    return d !== null && d >= 0 && d <= 5;
  });
  const andong = open.filter((b) => b.regionKey === 'andong');
  return { total: list.length, open: open.length, soon: soon.length, andong: andong.length };
}

// 공고 → 새 현장 patch (내 장부로 가져오기)
export function bidToCase(bid, rates = DEFAULT_RATES) {
  const workType = (bid.workTypes || [])[0];
  const trade = BID_TRADE_TO_WORK[workType] || 'custom';
  const info = TRADES[trade];
  const p = bidPreview(bid);
  const siteParts = String(bid.site || '').split(' 일원')[0];
  const manwon = (n) => `${Math.round(Number(n) / 10000).toLocaleString('ko-KR')}만원`;
  const deadline = String(bid.deadline || '').slice(0, 16).replace('T', ' ');
  // 공고 내용을 그대로 '받은 내용'에 넣는다 — 1.정보 화면에 보이고, AI도 예산·조건을 이걸로 읽는다.
  const rawInput = [
    `[나라장터 공고] ${bid.title}`,
    `발주처: ${bid.org || '-'}`,
    `공고번호: ${bid.noticeNo || '-'}`,
    `공고에 적힌 가격: ${manwon(p.est)} (부가세 포함 ${manwon(p.est + p.vat)})`,
    `이 가격으로 입찰하면: ${manwon(p.bidPrice)} (공고 가격의 88%) · 이 아래면 탈락하는 선 ${manwon(p.floor)}`,
    `마감일: ${deadline || '-'}${bidStatus(bid) === 'closed' ? ' (이미 마감)' : ''}`,
    `지역: ${bidRegionLabel(bid)}${bid.site ? ` · 현장: ${bid.site}` : ''}`,
    `공사 종류: ${(bid.workTypes || []).join(', ') || '-'}`,
    `면허: ${(bid.licenses || []).join(', ') || '제한 없음'}`,
    bid.restrictionNote ? `입찰 제한: ${bid.restrictionNote}` : '',
    bid.summary ? `공고 요약: ${bid.summary}` : '',
    `공고 링크: ${bid.url || bid.g2b || '-'}`,
  ]
    .filter(Boolean)
    .join('\n');
  return {
    title: bid.title,
    clientName: bid.org,
    location: bid.site || '',
    region: bid.regionKey === 'andong' ? '안동' : bidRegionLabel(bid).replace(/시$|군$/, ''),
    trade,
    sizeValue: '',
    sizeUnit: info.defaultUnit,
    notes: `${bid.summary}\n[공고 ${bid.noticeNo}] ${bid.restrictionNote || ''}\n면허: ${(bid.licenses || []).join(', ') || '제한 없음'}`,
    rawInput,
    customClientPrice: Math.round(p.bidPrice / 10000), // 만원 단위
    stage: 'prelim',
    collection: 'deposit_wait',
    marginRate: info.defaultMargin,
    bufferRate: rates?.buffer ?? 6,
    // 공고는 준공·검사 후 대금 지급이 일반적이다 (계약금 30/중도 40 기본값을 쓰지 않는다)
    paymentPlan: { deposit: 0, mid: 0, balance: 100 },
    bid: {
      noticeNo: bid.noticeNo,
      title: bid.title,
      org: bid.org,
      url: bid.url,
      g2b: bid.g2b,
      site: bid.site || '',
      region: bidRegionLabel(bid),
      workTypes: bid.workTypes || [],
      status: bidStatus(bid),
      estPrice: p.est,
      bidPrice: p.bidPrice,
      floor: p.floor,
      deadline: bid.deadline,
      licenses: bid.licenses || [],
      restrictionNote: bid.restrictionNote || '',
    },
  };
}

export function ratesForImport() {
  return cloneRates(DEFAULT_RATES);
}
