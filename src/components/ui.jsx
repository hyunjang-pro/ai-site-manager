import React, { useEffect, useRef, useState } from 'react';
import { toastTone } from '../lib/toastTone.js';
import {
  AlertTriangle,
  ArrowLeft,
  Bath,
  Check,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  DoorOpen,
  Hammer,
  HelpCircle,
  Info,
  Layers,
  Lock,
  PaintBucket,
  Paintbrush,
  PenLine,
  Trash2,
  Truck,
  Users,
  Wrench,
  X,
} from 'lucide-react';

export function cx(...args) {
  return args.filter(Boolean).join(' ');
}

/* ── 공종 아이콘 ─────────────────────────────────────────── */
const TRADE_STYLE = {
  demolition: { Icon: Hammer, wrap: 'bg-amber-50 text-amber-700' },
  wallpaper: { Icon: Paintbrush, wrap: 'bg-blue-50 text-blue-600' },
  bathroom: { Icon: Bath, wrap: 'bg-cyan-50 text-cyan-600' },
  kitchen: { Icon: ChefHat, wrap: 'bg-rose-50 text-rose-600' },
  tilewaterproof: { Icon: Layers, wrap: 'bg-teal-50 text-teal-600' },
  plaster: { Icon: PaintBucket, wrap: 'bg-orange-50 text-orange-600' },
  window: { Icon: DoorOpen, wrap: 'bg-sky-50 text-sky-600' },
  waste: { Icon: Truck, wrap: 'bg-amber-50 text-amber-700' },
  labor: { Icon: Users, wrap: 'bg-slate-100 text-slate-700' },
  repair: { Icon: Wrench, wrap: 'bg-rose-50 text-rose-600' },
  combined: { Icon: Layers, wrap: 'bg-indigo-50 text-indigo-600' },
  custom: { Icon: PenLine, wrap: 'bg-zinc-100 text-zinc-600' },
  unclassified: { Icon: HelpCircle, wrap: 'bg-slate-100 text-slate-500' },
};

export function TradeIcon({ trade = 'unclassified', size = 'md', className = '' }) {
  const s = TRADE_STYLE[trade] || TRADE_STYLE.unclassified;
  const box = size === 'lg' ? 'h-12 w-12 rounded-2xl' : size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-10 w-10 rounded-xl';
  const icon = size === 'lg' ? 'h-6 w-6' : size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  const { Icon } = s;
  return (
    <span className={cx('flex shrink-0 items-center justify-center', box, s.wrap, className)}>
      <Icon className={icon} strokeWidth={2.2} />
    </span>
  );
}

export function IconTile({ icon: Icon, tone = 'brand', className = '', size = 'md' }) {
  const tones = {
    brand: 'bg-brand-soft text-brand-strong',
    good: 'bg-emerald-50 text-emerald-700',
    warn: 'bg-amber-50 text-amber-700',
    bad: 'bg-rose-50 text-rose-600',
    gray: 'bg-slate-100 text-slate-500',
  };
  const box = size === 'sm' ? 'h-9 w-9 rounded-xl' : 'h-11 w-11 rounded-2xl';
  return (
    <span className={cx('flex shrink-0 items-center justify-center', box, tones[tone] || tones.brand, className)}>
      <Icon className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} strokeWidth={2.2} />
    </span>
  );
}

/* ── 표면 ────────────────────────────────────────────────── */
export function Card({ children, className = '', ...rest }) {
  return (
    <div className={cx('card', className)} {...rest}>
      {children}
    </div>
  );
}

export function SectionLabel({ children, right, className = '' }) {
  return (
    <div className={cx('mb-2 flex items-center justify-between px-1', className)}>
      <h2 className="text-sm font-semibold text-ink-2">{children}</h2>
      {right}
    </div>
  );
}

/* ── 버튼 ────────────────────────────────────────────────── */
const BUTTON_STYLES = {
  primary: 'bg-brand text-white shadow-brand active:bg-brand-strong',
  dark: 'bg-ink text-white active:bg-slate-700',
  amber: 'bg-amber-400 text-ink active:bg-amber-300',
  ghost: 'bg-white text-ink border border-slate-200 active:bg-slate-50',
  soft: 'bg-slate-100 text-ink-2 active:bg-slate-200',
  danger: 'bg-rose-600 text-white active:bg-rose-500',
  green: 'bg-emerald-600 text-white shadow-[0_8px_20px_-8px_rgba(5,150,105,0.55)] active:bg-emerald-700',
};

export function BigButton({ children, variant = 'primary', className = '', disabled, type = 'button', ...rest }) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={cx(
        'inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl px-5 text-base font-bold tracking-tight transition disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none',
        BUTTON_STYLES[variant] || BUTTON_STYLES.primary,
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function SmallButton({ children, variant = 'soft', className = '', ...rest }) {
  return (
    <button
      type="button"
      className={cx(
        'inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40',
        variant === 'soft' ? 'bg-slate-100 text-ink-2 active:bg-slate-200' : '',
        variant === 'white' ? 'border border-slate-200 bg-white text-ink-2 active:bg-slate-50' : '',
        variant === 'dark' ? 'bg-ink text-white active:bg-slate-700' : '',
        variant === 'brand' ? 'bg-brand text-white shadow-brand active:bg-brand-strong' : '',
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/* ── 배지 ────────────────────────────────────────────────── */
const TONES = {
  ok: 'bg-emerald-50 text-emerald-700',
  warn: 'bg-amber-50 text-amber-700',
  bad: 'bg-rose-50 text-rose-700',
  lock: 'bg-slate-100 text-slate-500',
  info: 'bg-brand-soft text-brand-strong',
  plain: 'bg-slate-100 text-ink-2',
};

const TONE_ICON = { ok: CheckCircle2, warn: AlertTriangle, bad: AlertTriangle, lock: Lock, info: Info };

export function Pill({ tone = 'plain', children, className = '', icon = true, dot = false, ...rest }) {
  const Icon = TONE_ICON[tone];
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-semibold leading-4',
        TONES[tone] || TONES.plain,
        className
      )}
      {...rest}
    >
      {dot ? <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current opacity-70" /> : null}
      {!dot && icon && Icon ? <Icon aria-hidden className="h-3.5 w-3.5" strokeWidth={2.4} /> : null}
      {children}
    </span>
  );
}

export function Details({ label = '자세히 보기', children, className = '', defaultOpen = false, right }) {
  return (
    <details className={cx('group rounded-xl bg-slate-50/80', className)} open={defaultOpen}>
      <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-sm font-semibold text-ink-2">
        <span>{label}</span>
        <span className="flex items-center gap-2">
          {right}
          <ChevronDown className="h-4 w-4 text-slate-500 transition group-open:rotate-180" />
        </span>
      </summary>
      <div className="px-3.5 pb-3.5 text-sm leading-6 text-ink-2">{children}</div>
    </details>
  );
}

/* ── 접히는 카드 — 처음엔 한 줄, 필요할 때만 펼친다 ───────────── */
export function Fold({ label, hint, children, className = '', defaultOpen = false, badge, id }) {
  return (
    <details id={id} className={cx('group card scroll-mt-24 overflow-hidden', className)} open={defaultOpen}>
      <summary className="flex min-h-[58px] cursor-pointer items-center justify-between gap-3 px-4 py-3">
        <span className="min-w-0">
          <span className="block text-[0.9375rem] font-bold leading-5 text-ink">{label}</span>
          {hint ? <span className="mt-0.5 block text-xs font-medium leading-4 text-ink-3">{hint}</span> : null}
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          {badge}
          <span className="text-xs font-semibold text-brand-strong group-open:hidden">열기</span>
          <span className="hidden text-xs font-semibold text-brand-strong group-open:inline">닫기</span>
          <ChevronDown className="h-4 w-4 text-slate-500 transition group-open:rotate-180" />
        </span>
      </summary>
      <div className="border-t border-slate-100 px-4 py-3.5">{children}</div>
    </details>
  );
}

/* ── 기록 삭제 — 한 번 누르면 확인 상태, 다시 눌러야 삭제 ─────
   부모님이 잘못 눌러 돈 기록(일당·환급 등)이 바로 사라지지 않게 한다.
   3.5초 지나면 원래대로 돌아간다. */
export function DeleteButton({ label = '기록 삭제', onClick }) {
  const [armed, setArmed] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const press = () => {
    if (armed) {
      window.clearTimeout(timer.current);
      setArmed(false);
      onClick?.();
      return;
    }
    setArmed(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setArmed(false), 3500);
  };
  return (
    <button
      type="button"
      aria-live="polite"
      aria-label={armed ? `${label} — 정말 삭제하려면 다시 누르세요` : label}
      onClick={press}
      className={cx(
        'flex min-h-12 shrink-0 items-center justify-center rounded-lg px-2 text-sm font-bold',
        armed ? 'bg-rose-600 text-white' : 'min-w-12 text-rose-700'
      )}
    >
      {armed ? '정말 삭제?' : '삭제'}
    </button>
  );
}

/* 사진 위 삭제 — 48px 터치 + 2단계 확인 (라운드201).
   증거 사진·참고 사진이 한 번 잘못 눌러 사라지지 않게 한다. */
export function DeleteIconButton({ label = '사진 삭제', onClick, className = '' }) {
  const [armed, setArmed] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const press = () => {
    if (armed) { window.clearTimeout(timer.current); setArmed(false); onClick?.(); return; }
    setArmed(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setArmed(false), 3500);
  };
  return (
    <button type="button" onClick={press}
      aria-label={armed ? `${label} — 정말 삭제하려면 다시 누르세요` : label}
      className={cx('flex min-h-12 min-w-12 items-center justify-center rounded-lg px-2 text-sm font-bold',
        armed ? 'bg-rose-600 text-white' : 'bg-white/90 text-rose-600', className)}>
      {armed ? '정말 삭제?' : <Trash2 className="h-4 w-4" />}
    </button>
  );
}

/* 움직임 줄이기 설정이면 부드러운 스크롤을 끈다 (라운드246) */
export function scrollBehavior() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? 'auto' : 'smooth';
}

/* ── 탭 핵심 바로가기 (라운드203) — 접힌 묶음은 열어 주고 이동 ── */
export function jumpToId(id) {
  const el = document.getElementById(id);
  if (!el) return;
  // 라운드229: 목표가 접힌 묶음 안에 있으면 열어 주지 않아 눌러도 안 움직였다.
  // 조상 details까지 모두 열고, 움직임 줄이기 설정이면 부드러운 스크롤을 끄고,
  // 키보드·읽어주기 포커스도 목표 카드로 옮긴다.
  let node = el;
  while (node) {
    if (node.tagName === 'DETAILS') node.open = true;
    node = node.parentElement;
  }
  el.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}
export function JumpCard({ items }) {
  return (
    <Card className="p-3.5 no-print">
      <p className="text-sm font-semibold text-ink">자주 쓰는 것 바로 가기</p>
      <div className={cx('mt-2 grid gap-2', items.length >= 3 ? 'grid-cols-3' : 'grid-cols-2')}>
        {items.map((it) => (
          <SmallButton key={it.id} className="w-full" onClick={() => jumpToId(it.id)}>{it.label}</SmallButton>
        ))}
      </div>
    </Card>
  );
}

/* ── 섹션 카드 ───────────────────────────────────────────── */
export function SectionCard({ num, title, subtitle, status, locked, lockHint, children, className = '', icon, fold = false, id }) {
  // fold — 처음엔 한 줄로 접어 두고, 필요할 때만 펼치는 카드 (같은 제목·상태를 그대로 쓴다)
  if (fold && !locked) {
    return (
      <Fold id={id} label={title} hint={subtitle} badge={status} className={className}>
        {children}
      </Fold>
    );
  }
  return (
    <Card id={id} className={cx('scroll-mt-24 overflow-hidden', className)}>
      <div className="flex items-start gap-3 px-4 pt-4">
        {num ? (
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-sm font-bold text-brand-strong">
            {num}
          </span>
        ) : icon ? (
          <IconTile icon={icon} size="sm" />
        ) : null}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-lg font-bold leading-6 tracking-tight text-ink">{title}</h3>
            {status ? <div className="shrink-0 pt-0.5">{status}</div> : null}
          </div>
          {subtitle ? <p className="mt-1 text-sm leading-5 text-ink-3">{subtitle}</p> : null}
        </div>
      </div>
      {locked ? (
        <div className="m-3.5 flex items-center gap-2.5 rounded-xl bg-slate-50 px-3.5 py-4 text-sm font-semibold text-slate-500">
          <Lock className="h-4 w-4 shrink-0" />
          <span>{lockHint || '앞 단계를 마치면 열립니다'}</span>
        </div>
      ) : (
        <div className="p-4">{children}</div>
      )}
    </Card>
  );
}

/* ── 입력 ────────────────────────────────────────────────── */
export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 block text-sm font-semibold text-ink-2">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs leading-4 text-ink-3">{hint}</span> : null}
    </label>
  );
}

export function TextInput({ className = '', ...rest }) {
  return <input className={cx('field-input', className)} {...rest} />;
}

// 날짜 입력 한국어화 (라운드9) — 브라우저 기본 표기(mm/dd/yyyy)가 부모님 화면에 뜨지 않게
// '2026년 12월 15일'로 보여 주고, 누르면 달력이 열린다. 값은 ISO(YYYY-MM-DD) 그대로.
export function KoreanDateInput({ value = '', onChange, className = '', ...rest }) {
  const m = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  // 라운드259: 2월 30일 같은 없는 날짜가 옛 저장값·가져오기로 들어오면
  // 화면에는 그 날짜가 보이고 달력 입력은 비어 표시와 값이 어긋났다.
  const real = m && (() => {
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
  })();
  const label = real ? `${m[1]}년 ${Number(m[2])}월 ${Number(m[3])}일` : '날짜 고르기';
  return (
    // 라운드213: 투명 입력이라 키보드 포커스가 안 보이던 것 — 감싼 칸에
    // focus-within 링을 주고, 이름표(aria-label)가 없으면 기본 이름을 붙인다.
    <span className={cx('field-input relative flex min-h-12 items-center focus-within:border-brand focus-within:bg-white focus-within:ring-4 focus-within:ring-brand/10', className)}>
      <span className={cx('pointer-events-none text-base font-bold', real ? 'text-ink' : 'text-ink-3')}>{label}</span>
      <input
        type="date"
        lang="ko"
        value={real ? value : ''}
        onChange={onChange}
        aria-label={rest['aria-label'] || `날짜 고르기${real ? `, 지금 ${label}` : ''}`}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        {...rest}
      />
    </span>
  );
}

// 시간 입력 한국어화 — '08:00 AM' 대신 오전/오후·시·분 선택. 값은 HH:MM 그대로.
export function KoreanTimeInput({ value = '08:00', onChange, className = '', allowEmpty = false, emptyHour = 17, ...rest }) {
  const isEmpty = allowEmpty && !String(value || '').trim();
  const m = String(value || `${String(emptyHour).padStart(2, '0')}:00`).match(/^(\d{1,2}):(\d{2})/);
  // 라운드259: 25:70 같은 깨진 저장값이 '오후 1시 70분'으로 보여 표시와
  // 실제 값이 어긋났다 — 표시 단계에서 0~23시·0~59분으로 맞춘다.
  const h24 = m ? Math.min(23, Number(m[1])) : 8;
  const minute = m ? String(Math.min(59, Number(m[2]))).padStart(2, '0') : '00';
  const ampm = isEmpty ? '미정' : h24 >= 12 ? '오후' : '오전';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const emit = (nextAmpm, nextH12, nextMinute) => {
    if (nextAmpm === '미정') {
      onChange?.({ target: { value: '' } });
      return;
    }
    let h = Number(nextH12) % 12;
    if (nextAmpm === '오후') h += 12;
    onChange?.({ target: { value: `${String(h).padStart(2, '0')}:${nextMinute}` } });
  };
  // 라운드213: 15px 선택 칸은 iOS에서 누를 때 화면이 확대돼 부모님이 자리를 잃는다 — 16px(text-base)
  const sel = 'field-input min-h-12 px-1 text-center text-base font-bold';
  // 저장된 분이 10분 단위가 아니면(옛 기록·가져오기) 그 값을 선택지에 넣어 표시가 어긋나지 않게
  const minuteOptions = ['00', '10', '20', '30', '40', '50'].includes(minute) ? ['00', '10', '20', '30', '40', '50'] : ['00', '10', '20', '30', '40', '50', minute].sort();
  return (
    <span className={cx('flex items-center gap-1', className)} {...rest}>
      <select aria-label="오전 오후" className={sel} value={ampm} onChange={(e) => emit(e.target.value, h12, minute)}>
        {allowEmpty ? <option value="미정">미정</option> : null}
        <option value="오전">오전</option>
        <option value="오후">오후</option>
      </select>
      <select aria-label="시" className={sel} value={h12} onChange={(e) => emit(ampm, e.target.value, minute)}>
        {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
          <option key={h} value={h}>{h}시</option>
        ))}
      </select>
      <select aria-label="분" className={sel} value={minute} onChange={(e) => emit(ampm, h12, e.target.value)}>
        {minuteOptions.map((mm) => (
          <option key={mm} value={mm}>{mm}분</option>
        ))}
      </select>
    </span>
  );
}

export function TextArea({ className = '', rows = 4, ...rest }) {
  return <textarea rows={rows} className={cx('field-input leading-6', className)} {...rest} />;
}

export function Select({ className = '', children, ...rest }) {
  return (
    <span className="relative block">
      <select className={cx('field-input appearance-none bg-white pr-9', className)} {...rest}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
    </span>
  );
}

export function Segmented({ options, value, onChange, className = '' }) {
  return (
    <div className={cx('flex flex-wrap gap-1.5', className)}>
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={cx(
              'chip',
              // 라운드208: 선택을 색으로만 표시하지 않는다 — 굵은 테두리+굵은 글자+aria-pressed
              active
                ? 'border-2 border-brand bg-brand-soft font-extrabold text-brand-strong'
                : 'border-slate-200 bg-white text-ink-2 active:bg-slate-50'
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function CheckRow({ checked, onChange, label, hint }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={!!checked}
      onClick={() => onChange(!checked)}
      className={cx(
        'flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition',
        checked ? 'bg-brand-soft' : 'bg-slate-50 active:bg-slate-100'
      )}
    >
      <span
        className={cx(
          'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition',
          checked ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white'
        )}
      >
        {checked ? <Check className="h-3.5 w-3.5" strokeWidth={3.5} /> : null}
      </span>
      <span className="min-w-0">
        <span className={cx('block text-sm font-bold leading-5', checked ? 'text-brand-strong' : 'text-ink-2')}>
          {label}
        </span>
        {hint ? <span className="mt-0.5 block text-xs leading-4 text-ink-3">{hint}</span> : null}
      </span>
    </button>
  );
}

export function Toggle({ checked, onChange, label, hint, className = '' }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!checked}
      onClick={() => onChange(!checked)}
      className={cx(
        'flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition',
        checked ? 'bg-brand-soft' : 'bg-slate-50 active:bg-slate-100',
        className
      )}
    >
      <span className="min-w-0">
        <span className={cx('block text-sm font-bold', checked ? 'text-brand-strong' : 'text-ink-2')}>{label}</span>
        {hint ? <span className="mt-0.5 block text-xs leading-4 text-ink-3">{hint}</span> : null}
      </span>
      <span
        aria-hidden
        className={cx(
          'relative h-6 w-10 shrink-0 rounded-full transition-colors',
          checked ? 'bg-brand' : 'bg-slate-300'
        )}
      >
        <span
          className={cx(
            'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all',
            checked ? 'left-[18px]' : 'left-0.5'
          )}
        />
      </span>
    </button>
  );
}

export function Money({ value, className = '', suffix = '만원' }) {
  const n = Math.round(Number(value) || 0);
  return (
    <span className={cx('num', className)}>
      {n.toLocaleString('ko-KR')}
      {suffix}
    </span>
  );
}

/* ── 수치 ────────────────────────────────────────────────── */
export function Metric({ label, value, unit = '만', tone = 'plain', className = '' }) {
  const tones = {
    plain: 'bg-slate-50 text-ink',
    good: 'bg-emerald-50 text-emerald-700',
    warn: 'bg-amber-50 text-amber-700',
    bad: 'bg-rose-50 text-rose-700',
    brand: 'bg-brand-soft text-brand-strong',
  };
  const labelTone = {
    plain: 'text-ink-3',
    good: 'text-emerald-700',
    warn: 'text-amber-700',
    bad: 'text-rose-600',
    brand: 'text-brand-strong',
  };
  return (
    <div className={cx('rounded-xl px-2 py-2.5 text-center', tones[tone] || tones.plain, className)}>
      <p className={cx('text-xs font-semibold', labelTone[tone] || labelTone.plain)}>{label}</p>
      <p className="num mt-1 text-base font-bold leading-5">
        {typeof value === 'number' ? Math.round(value).toLocaleString('ko-KR') : value}
        {unit ? <span className="ml-0.5 text-2xs font-semibold opacity-80">{unit}</span> : null}
      </p>
    </div>
  );
}

export function RangeMeter({ min, base, max, unit = '만', className = '', showLabels = true }) {
  const lo = Math.min(min, base, max);
  const hi = Math.max(min, base, max);
  const span = hi - lo || 1;
  const pos = (v) => Math.max(0, Math.min(100, ((v - lo) / span) * 100));
  return (
    <div className={className}>
      {showLabels ? (
        <div className="mb-1.5 flex items-baseline justify-between text-xs font-medium text-ink-3">
          <span>
            최소 <b className="num text-xs text-ink-2">{Math.round(min).toLocaleString('ko-KR')}</b>
          </span>
          <span className="text-brand-strong">
            기준 <b className="num text-xs">{Math.round(base).toLocaleString('ko-KR')}</b>
          </span>
          <span>
            최대 <b className="num text-xs text-ink-2">{Math.round(max).toLocaleString('ko-KR')}</b>
          </span>
        </div>
      ) : null}
      <div className="relative h-2 rounded-full bg-slate-100">
        <div
          className="absolute inset-y-0 rounded-full bg-gradient-to-r from-brand/20 via-brand/45 to-brand/20"
          style={{ left: `${pos(lo)}%`, right: `${100 - pos(hi)}%` }}
        />
        <span
          className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand shadow-[0_1px_4px_rgba(27,100,218,0.6)]"
          style={{ left: `${pos(base)}%` }}
        />
      </div>
    </div>
  );
}

export function ProgressTrack({ value, max = 4, tone = 'brand', className = '' }) {
  const pct = Math.max(0, Math.min(100, (Number(value) / (Number(max) || 1)) * 100));
  const tones = { brand: 'bg-brand', good: 'bg-emerald-500', warn: 'bg-amber-500' };
  return (
    <div className={cx('h-1.5 w-full overflow-hidden rounded-full bg-slate-100', className)}>
      <div className={cx('h-full rounded-full transition-all', tones[tone] || tones.brand)} style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ── 안내 박스 ──────────────────────────────────────────── */
export function WarningBox({ tone = 'warn', title, children }) {
  const styles =
    tone === 'bad'
      ? 'bg-rose-50 text-rose-800'
      : tone === 'info'
      ? 'bg-brand-soft text-brand-strong'
      : tone === 'good'
      ? 'bg-emerald-50 text-emerald-800'
      : 'bg-amber-50 text-amber-800';
  const Icon = tone === 'bad' || tone === 'warn' ? AlertTriangle : tone === 'good' ? CheckCircle2 : Info;
  return (
    <div className={cx('rounded-xl px-3.5 py-3 text-sm font-semibold leading-5', styles)}>
      {title ? (
        <div className="mb-1 flex items-center gap-1.5 text-sm font-bold">
          <Icon className="h-4 w-4 shrink-0" />
          {title}
        </div>
      ) : null}
      <div className="font-medium leading-6">{children}</div>
    </div>
  );
}

/* ── 토스트 · 모달 ──────────────────────────────────────── */
export function Toast({ message, actionLabel, onAction }) {
  if (!message) return null;
  // 라운드206: 실패·차단 안내에 초록 체크를 붙이지 않는다 — 모양(삼각 경고)과
  // 색을 함께 바꿔 색만으로 구분하지 않게 하고, 경고는 assertive로 읽어 준다.
  // bottom은 하단 고정 바(금액 줄+버튼+safe-area) 위로 띄운다 (라운드207).
  const warn = toastTone(message) === 'warn';
  return (
    <div
      className="fixed inset-x-4 bottom-[calc(8.25rem+env(safe-area-inset-bottom,0px))] z-[90] flex justify-center no-print"
      role={warn ? 'alert' : 'status'}
      aria-live={warn ? 'assertive' : 'polite'}
    >
      <div className="animate-rise flex max-w-md items-center gap-2.5 rounded-2xl bg-ink/95 px-4 py-3.5 text-sm font-bold text-white shadow-float backdrop-blur">
        {warn
          ? <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" strokeWidth={2.6} aria-hidden />
          : <Check className="h-4 w-4 shrink-0 text-emerald-400" strokeWidth={3} aria-hidden />}
        <span>{message}</span>
        {actionLabel && onAction ? (
          <button
            type="button"
            onClick={onAction}
            className="ml-1 min-h-12 shrink-0 rounded-xl bg-white px-4 text-base font-black text-ink active:bg-slate-200"
          >
            {actionLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/* 모달 접근성 (라운드205): Esc 닫기·배경 스크롤 잠금·첫 포커스·닫은 뒤 포커스 복귀.
   중첩 모달에서도 잠금이 풀리지 않게 개수를 센다. */
let modalLockCount = 0;
// 라운드211: 공통 Modal을 안 쓰는 자체 시트(상태 바꾸기·자동 분류 확인)도
// 같은 Esc·스크롤 잠금·포커스 규칙을 쓰게 내보낸다.
export function useModalA11y(open, onClose) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const prevFocus = document.activeElement;
    modalLockCount += 1;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') { onClose?.(); return; }
      // 라운드248: aria-modal인데 Tab이 뒤 화면으로 새어 나가던 것 —
      // 모달 안에서만 순환하게 가둔다 (읽어주기·키보드 사용자가 길을 잃지 않게).
      if (e.key !== 'Tab' || !ref.current) return;
      const focusables = [...ref.current.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')]
        .filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && (document.activeElement === first || !ref.current.contains(document.activeElement))) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !ref.current.contains(document.activeElement))) {
        e.preventDefault(); first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    const t = window.setTimeout(() => {
      const el = ref.current?.querySelector('[data-autofocus]') || ref.current?.querySelector('button, input, textarea, select, a[href]');
      el?.focus?.();
    }, 30);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      modalLockCount = Math.max(0, modalLockCount - 1);
      if (modalLockCount === 0) document.body.style.overflow = prevOverflow;
      if (prevFocus && document.contains(prevFocus)) prevFocus.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return ref;
}

export function Modal({ open, onClose, title, children, footer, subtitle, onBack, backLabel = '뒤로', hideBack = false }) {
  const dialogRef = useModalA11y(open, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-900/50 backdrop-blur-[2px] sm:items-center sm:p-6 no-print">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={title} className="animate-rise modal-sheet flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-float sm:max-h-[88dvh] sm:rounded-3xl">
        {/* 상단 바 — 스크롤해도 절대 가려지지 않는다 */}
        <div className="modal-top flex shrink-0 items-center gap-2 border-b border-slate-200/70 bg-white/95 px-3 py-2.5 backdrop-blur">
          {hideBack ? null : (
            <button
              type="button"
              onClick={onBack || onClose}
              aria-label={backLabel}
              className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-sm font-semibold text-ink-2 active:bg-slate-200"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={2.6} />
              <span>{backLabel}</span>
            </button>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-bold tracking-tight text-ink">{title}</h2>
            {subtitle ? <p className="truncate text-xs font-medium text-ink-3">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 active:bg-slate-200"
          >
            <X className="h-5 w-5" strokeWidth={2.6} />
          </button>
        </div>
        <div id="modal-body" className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-8 pt-4">{children}</div>
        {footer ? (
          <div className="modal-bottom shrink-0 border-t border-slate-100 bg-white px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">{footer}</div>
        ) : null}
      </div>
    </div>
  );
}

/* ── 히어로 카드 (라운드26: 흰 surface + 큰 숫자) ───────────
   진한 네이비 블록이 홈·입찰·견적 세 화면에 반복되고 작은 라벨이
   blue-100이라 대비가 약했다. 흰 배경에 ink 숫자로 위계를 세우고,
   색은 배지·선택 상태에만 남긴다. 정보 항목 수는 그대로다. */
export function Hero({ eyebrow, value, unit, sub, badge, right, children, className = '' }) {
  return (
    <div className={cx('hero-card relative overflow-hidden rounded-3xl px-5 pb-4 pt-4 text-ink', className)}>
      <div className="relative flex items-start justify-between gap-2">
        <p className="text-sm font-medium tracking-wide text-ink-3">{eyebrow}</p>
        <div className="flex shrink-0 items-center gap-1.5">
          {badge}
          {right}
        </div>
      </div>
      {value !== undefined ? (
        <p className="relative mt-1.5 flex items-baseline gap-1.5">
          <span className="num text-[2.25rem] font-black leading-[42px] tracking-tight text-ink">{value}</span>
          {unit ? <span className="text-base font-bold text-ink-3">{unit}</span> : null}
        </p>
      ) : null}
      {sub ? <p className="relative mt-1 text-sm font-semibold leading-5 text-ink-2">{sub}</p> : null}
      {children ? <div className="relative mt-3">{children}</div> : null}
    </div>
  );
}

/* ── 선명한 경고 카드 (얇은 회색 박스 대신 컬러 좌측 바 + 틴트) ── */
export function AlertCard({ tone = 'warn', title, children, icon: Icon = AlertTriangle, className = '' }) {
  const styles = {
    warn: 'bg-amber-50 text-amber-950 border-amber-400',
    bad: 'bg-rose-50 text-rose-950 border-rose-500',
    info: 'bg-blue-50 text-blue-950 border-blue-500',
    good: 'bg-emerald-50 text-emerald-950 border-emerald-500',
  };
  return (
    <div className={cx('rounded-r-2xl rounded-l-md border-l-[5px] px-3.5 py-3', styles[tone] || styles.warn, className)}>
      {title ? (
        <p className="flex items-center gap-1.5 text-sm font-bold leading-5">
          <Icon className="h-4 w-4 shrink-0" strokeWidth={2.6} />
          {title}
        </p>
      ) : null}
      <div className="mt-0.5 text-xs font-semibold leading-5 opacity-90">{children}</div>
    </div>
  );
}

/* ── 자체 확인 시트 — window.confirm 대체. 큰 글자, 56px 버튼, 위험 동작 분리 ── */
export function ConfirmSheet({ open, title, body, confirmLabel = '그대로 하기', cancelLabel = '그만두기', danger = false, onConfirm, onClose }) {
  const dialogRef = useModalA11y(open, onClose);
  if (!open) return null;
  return (
    <div ref={dialogRef} className="fixed inset-0 z-[95] flex items-end justify-center bg-slate-900/50 no-print" role="alertdialog" aria-modal="true" aria-label={title}>
      <div className="animate-rise w-full max-w-lg rounded-t-3xl bg-white px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] pt-5 shadow-float">
        <p className="text-lg font-bold leading-7 text-ink">{title}</p>
        {body ? <p className="mt-1.5 whitespace-pre-wrap text-sm font-medium leading-6 text-ink-2">{body}</p> : null}
        <div className="mt-4 space-y-2">
          <BigButton variant={danger ? 'danger' : 'primary'} className="w-full" onClick={onConfirm}>
            {confirmLabel}
          </BigButton>
          <BigButton variant="ghost" className="w-full" onClick={onClose} data-autofocus>
            {cancelLabel}
          </BigButton>
        </div>
      </div>
    </div>
  );
}
