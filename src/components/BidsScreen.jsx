import React, { useEffect, useMemo, useState } from 'react';
import { Building2, CalendarClock, ExternalLink, FileDown, Filter, Landmark, ShieldCheck, ShieldOff, Star, X } from 'lucide-react';
import { BIDS, BIDS_META, bidPreview, bidRegionLabel, bidStats, bidStatus, dLabel, daysLeft, filterBids, wonText } from '../lib/bids.js';
import { WORK_TYPES } from '../lib/constants.js';
import { AlertCard, BigButton, Card, Hero, Modal, Pill, SectionLabel, cx } from './ui.jsx';
import { safeHttpUrl } from '../lib/safeLink.js'; // 라운드251

const PRICE_FILTERS = [
  { id: 0, label: '전체 금액' },
  { id: 20000000, label: '2,000만 이하' },
  { id: 50000000, label: '5,000만 이하' },
];

const REGION_FILTERS = [
  { id: 'all', label: '전체' },
  { id: 'andong', label: '안동시' },
  { id: 'gyeongbuk', label: '안동 밖 경북' },
];

function statusTone(bid) {
  if (bidStatus(bid) === 'closed') return 'lock';
  const d = daysLeft(bid.deadline);
  if (d !== null && d <= 2) return 'warn';
  return 'ok';
}

export default function BidsScreen({ onImport }) {
  const [region, setRegion] = useState('all');
  const [work, setWork] = useState('all');
  const [maxPrice, setMaxPrice] = useState(0);
  const [noLicenseOnly, setNoLicenseOnly] = useState(false);
  const [hideRestricted, setHideRestricted] = useState(false);
  const [openOnly, setOpenOnly] = useState(true);
  const [selected, setSelected] = useState(null);
  const [favOnly, setFavOnly] = useState(false);
  const [favIds, setFavIds] = useState(() => {
    // 라운드249: 저장값이 배열이 아니면(깨진 값·옛 형식) includes/length에서
    // 화면이 죽었다 — 문자열 배열만 받아들인다.
    try {
      const parsed = JSON.parse(localStorage.getItem('aiSiteManager.bidFavs') || '[]');
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    } catch { return []; }
  });
  const toggleFav = (id) => setFavIds((prev) => {
    const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
    try { localStorage.setItem('aiSiteManager.bidFavs', JSON.stringify(next)); } catch { /* 저장 실패해도 화면 표시는 유지 */ }
    return next;
  });
  const [visibleCount, setVisibleCount] = useState(10);

  const stats = useMemo(() => bidStats(BIDS), []);
  const list = useMemo(
    () => filterBids(BIDS, { region, work, maxPrice, noLicenseOnly, hideRestricted, openOnly, favOnly, favIds }),
    [region, work, maxPrice, noLicenseOnly, hideRestricted, openOnly, favOnly, favIds]
  );
  useEffect(() => { setVisibleCount(10); }, [region, work, maxPrice, noLicenseOnly, hideRestricted, openOnly, favOnly]);
  const visibleList = list.slice(0, visibleCount);
  const reset = () => {
    setRegion('all');
    setWork('all');
    setMaxPrice(0);
    setNoLicenseOnly(false);
    setHideRestricted(false);
    setOpenOnly(true);
    setFavOnly(false);
  };
  const activeFilters = (region !== 'all' ? 1 : 0) + (work !== 'all' ? 1 : 0) + (maxPrice ? 1 : 0) + (noLicenseOnly ? 1 : 0) + (hideRestricted ? 1 : 0) + (favOnly ? 1 : 0);

  return (
    <main className="mx-auto max-w-3xl px-4 pb-32 pt-4">
      <Hero
        eyebrow={`🏛️ 관공서 일감 · ${BIDS_META.collectedAt} 기준`}
        value={String(stats.open)}
        unit="건 접수 중"
        sub={`안동시 ${stats.andong}건 · 5일 안에 마감 ${stats.soon}건`}
        badge={<span className="rounded-lg bg-brand-soft px-2 py-1 text-2xs font-semibold text-brand-strong">나라장터 실제 공고</span>}
      >
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-50 p-1.5 text-center ring-1 ring-slate-200/70">
          <div>
            <p className="text-xs font-medium text-ink-3">안동시</p>
            <p className="num text-lg font-black text-ink">{stats.andong}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-ink-3">안동 밖 경북</p>
            <p className="num text-lg font-black text-ink">{stats.open - stats.andong}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-ink-3">전체 수집</p>
            <p className="num text-lg font-black text-ink">{stats.total}</p>
          </div>
        </div>
      </Hero>

      {/* 지역 */}
      <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-slate-200/70 p-1">
        {REGION_FILTERS.map((r) => (
          <button
            key={r.id}
            type="button"
            aria-pressed={region === r.id}
            onClick={() => setRegion(r.id)}
            className={cx(
              'min-h-12 rounded-lg text-sm font-bold transition',
              region === r.id ? 'bg-slate-900 text-white shadow-card' : 'text-ink-2'
            )}
          >
            {r.label}
          </button>
        ))}
      </div>

      {/* 공종 */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {WORK_TYPES.map((w) => (
          <button
            key={w.id}
            type="button"
            aria-pressed={work === w.id}
            onClick={() => setWork(w.id)}
            className={cx(
              'min-h-12 rounded-xl border px-3 text-sm font-bold',
              work === w.id ? 'border-brand bg-brand text-white shadow-brand' : 'border-slate-200 bg-white text-ink-2'
            )}
          >
            {w.label}
          </button>
        ))}
      </div>

      {/* 금액·조건 */}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {PRICE_FILTERS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={maxPrice === p.id}
            onClick={() => setMaxPrice(p.id)}
            className={cx(
              'min-h-12 rounded-xl border px-3 text-sm font-bold',
              maxPrice === p.id ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-ink-2'
            )}
          >
            {p.label}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={noLicenseOnly}
          onClick={() => setNoLicenseOnly((v) => !v)}
          className={cx(
            'inline-flex min-h-12 items-center gap-1 rounded-xl border px-3 text-sm font-bold',
            noLicenseOnly ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-ink-2'
          )}
        >
          {noLicenseOnly ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldOff className="h-3.5 w-3.5" />}
          면허 없는 건만
        </button>
        <button
          type="button"
          aria-pressed={hideRestricted}
          onClick={() => setHideRestricted((v) => !v)}
          className={cx(
            'min-h-12 rounded-xl border px-3 text-sm font-bold',
            hideRestricted ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-ink-2'
          )}
        >
          특수 제한 제외
        </button>
        <button
          type="button"
          aria-pressed={favOnly}
          onClick={() => setFavOnly((v) => !v)}
          className={cx(
            'inline-flex min-h-12 items-center gap-1 rounded-xl border px-3 text-sm font-bold',
            favOnly ? 'border-amber-500 bg-amber-500 text-white' : 'border-slate-200 bg-white text-ink-2'
          )}
        >
          <Star className="h-3.5 w-3.5" fill={favOnly ? 'currentColor' : 'none'} />
          찜한 공고만{favIds.length ? ` (${favIds.length})` : ''}
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between px-0.5">
        <p className="text-xs font-medium text-ink-3">
          {list.length}건{activeFilters ? ` · 필터 ${activeFilters}` : ''}
        </p>
        <div className="flex items-center gap-2">
          {activeFilters ? (
            <button type="button" onClick={reset} className="min-h-12 px-2 text-sm font-bold text-brand-strong">
              초기화
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setOpenOnly((v) => !v)}
            className={cx('min-h-12 px-2 text-sm font-bold', openOnly ? 'text-ink-3' : 'text-rose-700')}
          >
            {openOnly ? '마감 지난 공고도 보기' : '접수 중만 보기'}
          </button>
        </div>
      </div>

      <div className="mt-2 space-y-2.5">
        {list.length === 0 ? (
          <Card className="px-4 py-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <Building2 className="h-6 w-6" />
            </div>
            <p className="mt-3 text-base font-bold text-ink">조건에 맞는 공고가 없습니다</p>
            <p className="mt-1 text-sm leading-5 text-ink-3">
              {favOnly
                ? '찜한 공고가 없거나, 찜한 공고가 모두 마감됐습니다. 공고 오른쪽 별을 눌러 찜해 두면 여기 모아 볼 수 있어요.'
                : noLicenseOnly
                ? '지금 접수 중인 공고 중 1,500만원 미만 경미공사는 없습니다. 안동시는 1,500만원 미만을 1인 수의계약으로 집행해 공고가 뜨지 않습니다 — 안동시 계약담당(054-840-5114)에게 직접 문의하세요.'
                : '필터를 풀거나 마감 지난 공고를 켜 보세요. 공고 목록은 수집한 날짜 기준이라, 새 공고는 나라장터에서 확인하세요.'}
            </p>
            <button type="button" onClick={reset} className="mt-3 min-h-12 rounded-xl bg-slate-900 px-4 py-2.5 text-base font-bold text-white">
              필터 초기화
            </button>
          </Card>
        ) : (
          <>
            {visibleList.map((bid) => <BidRow key={bid.id} bid={bid} fav={favIds.includes(bid.id)} onFav={() => toggleFav(bid.id)} onOpen={() => setSelected(bid)} />)}
            {list.length > visibleList.length ? (
              <button type="button" onClick={() => setVisibleCount((n) => n + 10)} className="min-h-14 w-full rounded-2xl bg-slate-900 text-base font-bold text-white">
                공고 10건 더 보기 ({visibleList.length}/{list.length}건)
              </button>
            ) : null}
          </>
        )}
      </div>

      <AlertCard tone="info" title="입찰 전에 꼭 확인하세요" className="mt-4">
        가격은 공고에 적힌 가격 기준입니다. 이 가격으로 입찰하면 공고 가격의 88%, 이 아래면 탈락하는 선은 약 87.7%로 계산한 참고값입니다. 실제 입찰은 나라장터 원문·공고문·내역서를 확인한 뒤 하세요.
      </AlertCard>

      <BidDetail bid={selected} onClose={() => setSelected(null)} onImport={onImport} />
    </main>
  );
}

function BidRow({ bid, onOpen, fav, onFav }) {
  const p = bidPreview(bid);
  const closed = bidStatus(bid) === 'closed';
  return (
    <div className="relative">
    <button type="button" onClick={onOpen} className="w-full text-left">
      <Card className={cx('overflow-hidden px-4 py-3.5', closed && 'opacity-80')}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Pill tone={statusTone(bid)} icon={false} dot>
                {closed ? '마감' : dLabel(bid.deadline)}
              </Pill>
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-ink-2">{bid.trade}</span>
              {bid.regionKey === 'andong' ? (
                <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-xs font-semibold text-blue-700">안동</span>
              ) : null}
            </div>
            <h3 className="mt-1.5 line-clamp-2 text-[0.9375rem] font-bold leading-5 tracking-tight text-ink">{bid.title}</h3>
            <p className="mt-0.5 truncate text-xs font-medium text-ink-3">
              {bid.org}
              {bid.restrictionNote ? ` · ${bid.restrictionNote}` : ''}
            </p>
          </div>
          <span className="mt-1 w-12 shrink-0" aria-hidden />
        </div>

        <div className="mt-2.5 flex items-end justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
          <div>
            <p className="text-xs font-medium text-ink-3">공고에 적힌 가격</p>
            <p className="num text-lg font-black leading-6 text-ink">{wonText(p.est)}원</p>
          </div>
          <div className="text-right">
            <p className="text-xs font-medium text-ink-3">이 가격으로 입찰하면</p>
            <p className="num text-sm font-bold text-brand-strong">{wonText(p.bidPrice)}원</p>
          </div>
          <div className="text-right">
            <p className="text-xs font-medium text-ink-3">예상 남는 돈</p>
            <p className={cx('num text-sm font-bold', p.profit > 0 ? 'text-emerald-700' : 'text-rose-600')}>{p.profit > 0 ? '+' : ''}{wonText(p.profit)}원</p>
          </div>
        </div>

        <p className="mt-1.5 truncate text-xs font-medium text-ink-3">
          면허: {bid.licenseRequired ? (bid.licenses || []).join(' · ') || '공고문 확인' : '제한 없음'}
        </p>
      </Card>
    </button>
    <button
      type="button"
      onClick={onFav}
      aria-label={fav ? '찜 해제' : '찜하기'}
      aria-pressed={!!fav}
      className={cx('absolute right-2 top-2 flex h-12 w-12 items-center justify-center rounded-full', fav ? 'text-amber-600' : 'text-slate-500')}
    >
      <Star className="h-6 w-6" fill={fav ? 'currentColor' : 'none'} />
    </button>
    </div>
  );
}

function BidDetail({ bid, onClose, onImport }) {
  if (!bid) return null;
  const p = bidPreview(bid);
  const closed = bidStatus(bid) === 'closed';
  const rows = [
    { label: '공고에 적힌 가격', value: `${wonText(p.est)}원`, tone: 'plain' },
    { label: '이 가격으로 입찰하면 (88%)', value: `${wonText(p.bidPrice)}원`, tone: 'brand' },
    { label: '이 아래면 탈락하는 선 (약 87.7%)', value: `${wonText(p.floor)}원`, tone: 'warn' },
    { label: `예상 원가 (입찰가의 ${Math.round(p.costRatio * 100)}%)`, value: `${wonText(p.cost)}원`, tone: 'plain' },
    { label: '예상 남는 돈', value: `${p.profit >= 0 ? '+' : ''}${wonText(p.profit)}원 (${p.margin}%)`, tone: p.profit > 0 ? 'good' : 'bad' },
    { label: '부가세 (별도)', value: `${wonText(p.vat)}원`, tone: 'plain' },
  ];

  return (
    <Modal open onClose={onClose} title={bid.title} subtitle={`${bid.noticeNo} · ${bid.org}`}>
      <div className="flex flex-wrap gap-1.5">
        <Pill tone={statusTone(bid)}>{closed ? '마감된 공고' : dLabel(bid.deadline)}</Pill>
        <Pill tone="plain" icon={false}>{bid.trade}</Pill>
        <Pill tone="info" icon={false}>{bidRegionLabel(bid)}</Pill>
        {bid.competition ? <Pill tone="plain" icon={false}>보통 {bid.competition}개사</Pill> : null}
      </div>

      <div className="rounded-2xl bg-slate-50 p-3.5">
        <h3 className="text-base font-bold leading-6 text-ink">{bid.title}</h3>
        <p className="mt-1 text-sm leading-6 text-ink-2">{bid.summary}</p>
        <p className="mt-1.5 text-xs font-semibold text-amber-700">{bid.note}</p>
      </div>

      <div>
        <SectionLabel>입찰 가격·남는 돈 미리보기</SectionLabel>
        <div className="overflow-hidden rounded-2xl ring-1 ring-slate-200">
          {rows.map((r, i) => (
            <div key={r.label} className={cx('flex items-center justify-between gap-2 px-3.5 py-2.5', i % 2 ? 'bg-slate-50' : 'bg-white')}>
              <span className="text-xs font-medium text-ink-3">{r.label}</span>
              <span
                className={cx(
                  'num text-sm font-bold',
                  r.tone === 'good' ? 'text-emerald-700' : r.tone === 'bad' ? 'text-rose-600' : r.tone === 'brand' ? 'text-brand-strong' : r.tone === 'warn' ? 'text-amber-700' : 'text-ink'
                )}
              >
                {r.value}
              </span>
            </div>
          ))}
        </div>
        <p className="mt-1.5 text-xs leading-5 text-ink-3">
          탈락선 가격으로 쓰면 남는 돈이 {wonText(p.floor - p.cost)}원까지 줄어듭니다. 인건비·폐기물이 오르면 남는 돈은 더 줄어듭니다.
          공고에 적힌 가격은 부가세 제외 금액이라, 실제 입찰은 원문의 <b>기초금액(부가세 포함)</b>으로 다시 계산하세요.
        </p>
      </div>

      <div>
        <SectionLabel>참가 조건</SectionLabel>
        <div className="space-y-1.5 text-sm">
          <p><b className="text-ink-3">면허</b> · {(bid.licenses || []).join(' / ') || (bid.licenseRequired ? '공고문 확인 필요' : '제한 없음')}</p>
          <p><b className="text-ink-3">지역</b> · {bid.restrictionNote || '제한 없음'}</p>
          <p><b className="text-ink-3">마감</b> · {bid.deadline ? bid.deadline.replace('T', ' ').slice(0, 16) : '-'}</p>
          <p><b className="text-ink-3">현장</b> · {bid.site}</p>
        </div>
      </div>

      {closed && bid.result ? (
        <AlertCard tone="info" title="이미 끝난 공고 — 다음 공고의 기준으로 쓰세요">
          낙찰 {bid.result.winner} · {wonText(bid.result.amount)}원 ({bid.result.rate}%) · {bid.result.bidders}개사 참여
        </AlertCard>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <a
          href={safeHttpUrl(bid.g2b) || undefined}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-slate-900 text-sm font-bold text-white"
        >
          <Landmark className="h-4 w-4" /> 나라장터 원문
        </a>
        <a
          href={safeHttpUrl(bid.url) || undefined}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-ink-2"
        >
          <ExternalLink className="h-4 w-4" /> 공고 상세
        </a>
      </div>

      {!closed ? (
        <BigButton className="w-full" onClick={() => onImport(bid)}>
          <FileDown className="h-5 w-5" /> 내 장부로 가져오기 (신청 준비)
        </BigButton>
      ) : (
        <BigButton variant="ghost" className="w-full" onClick={() => onImport(bid)}>
          <FileDown className="h-5 w-5" /> 같은 공사 종류로 새 현장 준비
        </BigButton>
      )}
      <p className="text-center text-2xs text-ink-3">가져오면 1→2→3→4단계 현장 장부로 이어집니다</p>
    </Modal>
  );
}
