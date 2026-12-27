/** Labelled form controls with hints and errors. */
import { Check, Minus, Plus, Search, X } from 'lucide-react';
import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { fromTimeInput, toTimeInput, WEEK_ORDER, WEEKDAYS, WEEKDAYS_SHORT } from '../domain/time';
import { Chip, cx } from './basics';

const CONTROL =
  'w-full rounded-xl border bg-surface px-3.5 text-ink placeholder:text-ink-3 transition focus:border-ink focus:outline-none focus-visible:outline-none focus:ring-3 focus:ring-brand/20 disabled:opacity-60';
const edge = (error?: string) => (error ? 'border-bad' : 'border-line-2 hover:border-ink-3');

/** Messages by field name. An empty object means the form is fine. */
export type Errors = Partial<Record<string, string>>;

/** Keep only the checks that failed: problems({ age: age < 16 && 'Too young' }). */
export const problems = (checks: Record<string, string | false | undefined>): Errors => Object.fromEntries(Object.entries(checks).filter(([, text]) => text)) as Errors;

/** Bring the first field with a problem into view. */
export function showFirstProblem(root: HTMLElement | null) {
  const el = root?.querySelector<HTMLElement>('[aria-invalid="true"],[data-problem]');
  el?.scrollIntoView({ block: 'center' });
  el?.focus({ preventScroll: true });
}

interface Labelled {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  hideLabel?: boolean;
}

function Wrap({ id, label, hint, error, optional, hideLabel, children, className }: Labelled & { id: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className={cx('mb-1.5 block text-sm font-semibold', hideLabel && 'sr-only')}>
        {label} {optional && <span className="font-normal text-ink-3">(optional)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-note`} className="mt-1.5 text-sm font-medium text-bad">{error}</p>
      ) : hint ? (
        <p id={`${id}-note`} className="mt-1.5 text-sm text-ink-2">{hint}</p>
      ) : null}
    </div>
  );
}

export function TextField({ label, hint, error, optional, hideLabel, className, inputClass, id: given, prefix, suffix, ...rest }: Labelled & { prefix?: string; suffix?: string; inputClass?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix'>) {
  const auto = useId();
  const id = given ?? auto;
  return (
    <Wrap {...{ id, label, hint, error, optional, hideLabel, className }}>
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute inset-y-0 left-3.5 grid place-items-center text-ink-3">{prefix}</span>}
        <input
          id={id} aria-invalid={Boolean(error)} aria-describedby={hint || error ? `${id}-note` : undefined}
          className={cx(CONTROL, edge(error), 'h-12', prefix && 'pl-8', suffix && 'pr-14', inputClass)} {...rest}
        />
        {suffix && <span className="pointer-events-none absolute inset-y-0 right-3.5 grid place-items-center text-sm text-ink-3">{suffix}</span>}
      </div>
    </Wrap>
  );
}

/** A number that can be empty while typing. */
export function NumberField({ value, onValue, ...rest }: { value: number | undefined; onValue: (n: number | undefined) => void } & Labelled & { suffix?: string; prefix?: string; id?: string; min?: number; max?: number; step?: number; className?: string; placeholder?: string }) {
  return (
    <TextField
      type="number" inputMode="decimal" value={value ?? ''}
      onChange={(e) => onValue(e.target.value === '' || Number.isNaN(e.target.valueAsNumber) ? undefined : e.target.valueAsNumber)} {...rest}
    />
  );
}

export function TimeField({ value, onValue, ...rest }: { value: number; onValue: (minutes: number) => void } & Labelled & { id?: string; className?: string }) {
  return (
    <TextField
      type="time" value={toTimeInput(value)}
      onChange={(e) => {
        const minutes = fromTimeInput(e.target.value);
        if (minutes !== null) onValue(minutes);
      }}
      {...rest}
    />
  );
}

export function SelectField({ label, hint, error, optional, hideLabel, className, id: given, options, ...rest }: Labelled & { options: { value: string | number; label: string }[] } & SelectHTMLAttributes<HTMLSelectElement>) {
  const auto = useId();
  const id = given ?? auto;
  return (
    <Wrap {...{ id, label, hint, error, optional, hideLabel, className }}>
      <select
        id={id} aria-invalid={Boolean(error)} aria-describedby={hint || error ? `${id}-note` : undefined}
        className={cx(
          CONTROL, edge(error), 'h-12 appearance-none truncate bg-[length:16px] bg-[position:right_14px_center] bg-no-repeat pr-10',
          "bg-[url(\"data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2024%2024'%20fill='none'%20stroke='%238b857c'%20stroke-width='2.5'%20stroke-linecap='round'%3E%3Cpath%20d='m6%209%206%206%206-6'/%3E%3C/svg%3E\")]",
        )}
        {...rest}
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Wrap>
  );
}

export function TextArea({ label, hint, error, optional, hideLabel, className, id: given, ...rest }: Labelled & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const auto = useId();
  const id = given ?? auto;
  return (
    <Wrap {...{ id, label, hint, error, optional, hideLabel, className }}>
      <textarea id={id} rows={3} aria-invalid={Boolean(error)} aria-describedby={hint || error ? `${id}-note` : undefined} className={cx(CONTROL, edge(error), 'resize-y py-3 leading-relaxed')} {...rest} />
    </Wrap>
  );
}

export function SearchField({ value, onValue, label, placeholder, className, id, autoFocus }: { value: string; onValue: (v: string) => void; label: string; placeholder?: string; className?: string; id?: string; autoFocus?: boolean }) {
  return (
    <div className={cx('relative', className)}>
      <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" aria-hidden />
      <input
        id={id} type="text" role="searchbox" aria-label={label} placeholder={placeholder ?? label} value={value} autoFocus={autoFocus} autoComplete="off"
        onChange={(e) => onValue(e.target.value)} className={cx(CONTROL, edge(), 'h-12 pl-11 pr-11')}
      />
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => onValue('')} className="absolute right-1.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-ink-3 hover:bg-sunken hover:text-ink">
          <X size={16} aria-hidden />
        </button>
      )}
    </div>
  );
}

/** Label, legend and error for a group of chips or radio cards. */
export function Group({ label, hint, error, optional, children, className }: Labelled & { children: ReactNode; className?: string }) {
  return (
    <fieldset className={className}>
      <legend className="mb-2 text-sm font-semibold">
        {label} {optional && <span className="font-normal text-ink-3">(optional)</span>}
      </legend>
      {children}
      {error ? <p data-problem tabIndex={-1} className="mt-2 text-sm font-medium text-bad outline-none">{error}</p> : hint ? <p className="mt-2 text-sm text-ink-2">{hint}</p> : null}
    </fieldset>
  );
}

export function ChipSelect<T extends string | number>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T[]; onChange: (v: T[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o.id);
        return (
          <Chip key={o.id} on={on} onClick={() => onChange(on ? value.filter((v) => v !== o.id) : [...value, o.id])}>
            {on && <Check size={15} aria-hidden />}
            {o.label}
          </Chip>
        );
      })}
    </div>
  );
}

export function RadioCards<T extends string>({ options, value, onChange, name, columns = 2 }: { options: { id: T; label: string; detail?: string }[]; value: T | undefined; onChange: (v: T) => void; name: string; columns?: 1 | 2 | 3 }) {
  return (
    <div className={cx('grid gap-2', columns === 2 && 'sm:grid-cols-2', columns === 3 && 'sm:grid-cols-3')}>
      {options.map((o) => (
        <label key={o.id} className={cx('flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand', value === o.id ? 'border-ink bg-sunken' : 'border-line-2 bg-surface hover:border-ink-3')}>
          <input type="radio" name={name} checked={value === o.id} onChange={() => onChange(o.id)} className="peer sr-only" />
          <span className={cx('mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2', value === o.id ? 'border-brand' : 'border-line-2')}>
            {value === o.id && <span className="size-2.5 rounded-full bg-brand" />}
          </span>
          <span>
            <span className="block text-[15px] font-semibold leading-snug">{o.label}</span>
            {o.detail && <span className="mt-0.5 block text-sm text-ink-2">{o.detail}</span>}
          </span>
        </label>
      ))}
    </div>
  );
}

export const WeekdayPicker = ({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) => (
  <div className="flex flex-wrap gap-1.5">
    {WEEK_ORDER.map((d) => {
      const on = value.includes(d);
      return (
        <button
          key={d} type="button" aria-pressed={on} aria-label={WEEKDAYS[d]} onClick={() => onChange(on ? value.filter((x) => x !== d) : [...value, d].sort())}
          className={cx('h-11 min-w-11 rounded-xl border px-2 text-sm font-semibold transition', on ? 'border-invert bg-invert text-on-invert' : 'border-line-2 bg-surface text-ink-2 hover:border-ink-3')}
        >
          {WEEKDAYS_SHORT[d]}
        </button>
      );
    })}
  </div>
);

export function Switch({ checked, onChange, label, detail, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; detail?: string; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <label htmlFor={id} className="flex-1">
        <span className="block text-[15px] font-semibold leading-snug">{label}</span>
        {detail && <span className="block text-sm text-ink-2">{detail}</span>}
      </label>
      <button
        id={id} type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
        className={cx('relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-50', checked ? 'bg-good' : 'bg-line-2')}
      >
        <span className={cx('absolute top-1 size-5 rounded-full bg-white shadow transition-[left]', checked ? 'left-6' : 'left-1')} />
      </button>
    </div>
  );
}

export function CheckBox({ checked, onChange, label, tone = 'good' }: { checked: boolean; onChange: () => void; label: string; tone?: 'good' | 'meal' | 'train' }) {
  const on = { good: 'border-good bg-good', meal: 'border-meal bg-meal', train: 'border-train bg-train' }[tone];
  return (
    <button
      type="button" role="checkbox" aria-checked={checked} aria-label={label} onClick={onChange}
      className="group/check -m-2 grid size-11 shrink-0 place-items-center"
    >
      <span className={cx('grid size-6 place-items-center rounded-lg border-2 transition', checked ? `${on} text-surface` : 'border-line-2 bg-surface text-transparent group-hover/check:border-ink-3 group-hover/check:text-ink-3')}>
        <Check size={15} strokeWidth={3} aria-hidden />
      </span>
    </button>
  );
}

export function Stepper({ value, onChange, min = 0, max = 99, step = 1, label, format }: { value: number; onChange: (n: number) => void; min?: number; max?: number; step?: number; label: string; format?: (n: number) => string }) {
  const set = (n: number) => onChange(Math.round(Math.max(min, Math.min(max, n)) * 100) / 100);
  const half = 'grid size-10 place-items-center text-ink-2 transition hover:bg-sunken hover:text-ink disabled:opacity-35';
  return (
    <div role="group" aria-label={label} className="inline-flex items-center overflow-hidden rounded-xl border border-line-2 bg-surface">
      <button type="button" className={half} onClick={() => set(value - step)} disabled={value <= min} aria-label={`Less ${label.toLowerCase()}`}><Minus size={16} aria-hidden /></button>
      <output className="num min-w-9 px-1 text-center text-[15px] font-semibold">{format ? format(value) : value}</output>
      <button type="button" className={half} onClick={() => set(value + step)} disabled={value >= max} aria-label={`More ${label.toLowerCase()}`}><Plus size={16} aria-hidden /></button>
    </div>
  );
}
