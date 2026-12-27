/** Small building blocks used on every screen. */
import type { LucideIcon } from 'lucide-react';
import { ChevronDown, Star } from 'lucide-react';
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

export const rupees = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const thousands = (n: number) => Math.round(n).toLocaleString('en-IN');
export const capital = (s: string) => s.slice(0, 1).toUpperCase() + s.slice(1);

/* ---------- buttons ---------- */

type Variant = 'primary' | 'accent' | 'outline' | 'soft' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const VARIANT: Record<Variant, string> = {
  primary: 'bg-invert text-on-invert hover:opacity-88',
  accent: 'bg-brand text-on-brand hover:brightness-95',
  outline: 'border border-line-2 bg-surface text-ink hover:border-ink-3 hover:bg-sunken',
  soft: 'bg-sunken text-ink hover:bg-line',
  ghost: 'text-ink-2 hover:bg-sunken hover:text-ink',
  danger: 'bg-bad-soft text-bad hover:brightness-95',
};
const SIZE: Record<Size, string> = {
  sm: 'h-9 gap-1.5 rounded-[10px] px-3 text-sm',
  md: 'h-11 gap-2 rounded-xl px-4 text-[15px]',
  lg: 'h-13 gap-2.5 rounded-[14px] px-6 text-base',
};
const BUTTON = 'inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap font-semibold transition active:translate-y-px disabled:pointer-events-none disabled:opacity-45';

interface Look {
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  iconEnd?: LucideIcon;
  block?: boolean;
}

export function Button({ variant = 'primary', size = 'md', icon: Icon, iconEnd: End, block, className, children, type = 'button', ...rest }: Look & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={cx(BUTTON, VARIANT[variant], SIZE[size], block && 'w-full', className)} {...rest}>
      {Icon && <Icon size={size === 'sm' ? 16 : 18} aria-hidden />}
      {children}
      {End && <End size={size === 'sm' ? 16 : 18} aria-hidden />}
    </button>
  );
}

/** A link that looks like a button. `to` is a route name. */
export function LinkButton({ to, variant = 'primary', size = 'md', icon: Icon, iconEnd: End, block, className, children, ...rest }: Look & { to: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  return (
    <a href={`#${to}`} className={cx(BUTTON, VARIANT[variant], SIZE[size], block && 'w-full', className)} {...rest}>
      {Icon && <Icon size={size === 'sm' ? 16 : 18} aria-hidden />}
      {children}
      {End && <End size={size === 'sm' ? 16 : 18} aria-hidden />}
    </a>
  );
}

export function IconButton({ icon: Icon, label, active, className, size = 20, ...rest }: { icon: LucideIcon; label: string; active?: boolean; size?: number } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button" aria-label={label} title={label} aria-pressed={active}
      className={cx('grid size-11 shrink-0 place-items-center rounded-xl text-ink-2 transition hover:bg-sunken hover:text-ink disabled:opacity-40', active && 'text-brand-text', className)}
      {...rest}
    >
      <Icon size={size} aria-hidden fill={active ? 'currentColor' : 'none'} />
    </button>
  );
}

export const TextLink = ({ to, children, className }: { to: string; children: ReactNode; className?: string }) => (
  <a href={`#${to}`} className={cx('font-semibold text-brand-text underline-offset-4 hover:underline', className)}>{children}</a>
);

/** The small link in the corner of a card. Its touch area is taller than its text. */
export function CardLink({ to, onClick, children }: { to?: string; onClick?: () => void; children: ReactNode }) {
  const look = '-my-3 inline-flex h-11 items-center text-sm font-semibold text-brand-text underline-offset-4 hover:underline';
  return to ? <a href={`#${to}`} className={look}>{children}</a> : <button type="button" onClick={onClick} className={look}>{children}</button>;
}

/* ---------- surfaces ---------- */

export function Card({ title, hint, action, children, className, pad = true, as: Tag = 'section' }: {
  title?: ReactNode; hint?: ReactNode; action?: ReactNode; children?: ReactNode; className?: string; pad?: boolean; as?: 'section' | 'article' | 'div';
}) {
  return (
    <Tag className={cx('rounded-2xl border border-line bg-surface', pad && 'p-4 sm:p-5', className)}>
      {(title || action) && (
        <div className={cx('flex flex-wrap items-start justify-between gap-x-3 gap-y-1', children ? 'mb-4' : '', !pad && 'px-4 pt-4 sm:px-5 sm:pt-5')}>
          <div>
            {title && <h2 className="text-[17px]">{title}</h2>}
            {hint && <p className="mt-0.5 text-sm text-ink-2">{hint}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </Tag>
  );
}

export function PageHead({ title, children, action }: { title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-3 sm:mb-6">
      <div className="max-w-[68ch]">
        <h1 className="min-h-11 content-center text-[27px] sm:text-[32px]">{title}</h1>
        {children && <p className="mt-0.5 text-ink-2">{children}</p>}
      </div>
      {action && <div className="flex flex-wrap gap-2">{action}</div>}
    </div>
  );
}

type Tone = 'plain' | 'brand' | 'good' | 'warn' | 'bad' | 'train' | 'meal' | 'rest' | 'own' | 'work';
const TONE: Record<Tone, string> = {
  plain: 'bg-sunken text-ink-2', brand: 'bg-brand-soft text-brand-text', good: 'bg-good-soft text-good', warn: 'bg-warn-soft text-warn', bad: 'bg-bad-soft text-bad',
  train: 'bg-train-soft text-train-ink', meal: 'bg-meal-soft text-meal-ink', rest: 'bg-rest-soft text-rest-ink', own: 'bg-own-soft text-own-ink', work: 'bg-work-soft text-work-ink',
};

export const Badge = ({ tone = 'plain', icon: Icon, children, className }: { tone?: Tone; icon?: LucideIcon; children: ReactNode; className?: string }) => (
  <span className={cx('inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-semibold', TONE[tone], className)}>
    {Icon && <Icon size={13} aria-hidden />}
    {children}
  </span>
);

/** Marks features from later phases. */
export const Soon = ({ className }: { className?: string }) => (
  <span className={cx('inline-flex items-center rounded-lg border border-dashed border-line-2 px-1.5 py-px text-xs font-medium text-ink-3', className)}>Coming soon</span>
);

export function Empty({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-1 rounded-2xl border border-dashed border-line-2 px-5 py-10 text-center">
      <span className="mb-2 grid size-12 place-items-center rounded-full bg-brand-soft text-brand-text"><Icon size={22} aria-hidden /></span>
      <h3 className="text-[17px]">{title}</h3>
      {children && <p className="max-w-[46ch] text-sm text-ink-2">{children}</p>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function Notice({ tone = 'brand', icon: Icon, children, action, className }: { tone?: 'brand' | 'good' | 'warn' | 'bad' | 'plain'; icon?: LucideIcon; children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cx('flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl px-3.5 py-3 text-sm', TONE[tone], className)}>
      {Icon && <Icon size={18} className="shrink-0" aria-hidden />}
      <div className="min-w-[14ch] flex-1 leading-snug">{children}</div>
      {action}
    </div>
  );
}

/* ---------- numbers ---------- */

/** Four headline numbers in one frame. */
export const Stats = ({ items, className }: { items: { label: string; value: ReactNode; note?: ReactNode }[]; className?: string }) => (
  <dl className={cx('grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-4', className)}>
    {items.map((i) => (
      <div key={i.label} className="bg-surface p-4 sm:px-5">
        <dt className="text-sm text-ink-2">{i.label}</dt>
        <dd className="mt-0.5 text-[26px] font-semibold leading-tight tracking-tight">{i.value}</dd>
        {i.note && <dd className="mt-0.5 text-sm text-ink-2">{i.note}</dd>}
      </div>
    ))}
  </dl>
);

export function Meter({ value, tone = 'brand', label, className }: { value: number; tone?: 'brand' | 'train' | 'meal' | 'rest' | 'own' | 'work' | 'good'; label: string; className?: string }) {
  // The track is a lighter step of the same colour, so an empty bar still says what it measures.
  const [fill, track] = {
    brand: ['bg-brand', 'bg-brand-soft'], train: ['bg-train', 'bg-train-soft'], meal: ['bg-meal', 'bg-meal-soft'], rest: ['bg-rest', 'bg-rest-soft'],
    own: ['bg-own', 'bg-own-soft'], work: ['bg-work', 'bg-work-soft'], good: ['bg-good', 'bg-good-soft'],
  }[tone];
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className={cx('h-2 overflow-hidden rounded-full', track, className)}>
      <div className={cx('h-full rounded-full transition-[width] duration-500', fill)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Ring({ value, size = 84, stroke = 9, color = 'var(--brand)', label, children }: { value: number; size?: number; stroke?: number; color?: string; label: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${Math.round(v * 100)}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--sunken)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v)} opacity={v ? 1 : 0} className="transition-[stroke-dashoffset] duration-500" />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export const Rating = ({ value, count, className }: { value: number; count?: number; className?: string }) =>
  value ? (
    <span className={cx('inline-flex items-center gap-1 text-sm', className)}>
      <Star size={15} className="fill-current text-own" aria-hidden />
      <span className="num font-semibold">{value.toFixed(1)}</span>
      {count !== undefined && <span className="text-ink-2">({count})</span>}
      <span className="sr-only">out of 5</span>
    </span>
  ) : (
    <span className={cx('text-sm text-ink-2', className)}>New</span>
  );

/* ---------- choosing ---------- */

export function Segmented<T extends string>({ value, options, onChange, label, className, size = 'md' }: {
  value: T; options: { id: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void; label: string; className?: string; size?: 'sm' | 'md';
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cx('inline-flex max-w-full rounded-xl bg-sunken p-1', className)}>
      {options.map((o) => (
        <button
          key={o.id} type="button" role="radio" aria-checked={value === o.id} title={o.title} onClick={() => onChange(o.id)}
          className={cx('flex flex-auto items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] px-3 text-sm font-semibold transition', size === 'sm' ? 'h-8' : 'h-9', value === o.id ? 'bg-surface text-ink shadow-lift' : 'text-ink-2 hover:text-ink')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Tabs<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: ReactNode; count?: number }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="no-bar mb-5 flex gap-1 overflow-x-auto shadow-[inset_0_-1px_0_var(--line)]">
      {options.map((o) => (
        <button
          key={o.id} type="button" role="tab" aria-selected={value === o.id} onClick={() => onChange(o.id)}
          className={cx('flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 text-[15px] font-semibold transition', value === o.id ? 'border-brand text-ink' : 'border-transparent text-ink-2 hover:text-ink')}
        >
          {o.label}
          {o.count ? <span className="num rounded-md bg-brand-soft px-1.5 text-xs text-brand-text">{o.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Chip({ on, children, className, ...rest }: { on?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button" aria-pressed={on}
      className={cx('inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 text-sm font-medium transition disabled:opacity-45', on ? 'border-invert bg-invert text-on-invert' : 'border-line-2 bg-surface text-ink hover:border-ink-3', className)}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Details({ title, children, open }: { title: ReactNode; children: ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group border-b border-line last:border-b-0">
      <summary className="flex list-none items-center justify-between gap-4 py-4 font-semibold [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown size={18} className="shrink-0 text-ink-3 transition group-open:rotate-180" aria-hidden />
      </summary>
      <div className="max-w-[70ch] pb-5 text-ink-2">{children}</div>
    </details>
  );
}

export const Skeleton = ({ className }: { className?: string }) => <div className={cx('skeleton rounded-xl', className)} aria-hidden />;
