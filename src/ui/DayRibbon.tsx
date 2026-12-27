/** The signature element: a whole day as one band, fixed time woven, flexible time solid. */
import { Check, Lock } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { clock, clockRange, DAY } from '../domain/time';
import type { Block, Category } from '../domain/types';
import { cx } from './basics';
import { CATEGORY } from './categories';

const FILL: Record<Category, string> = {
  work: 'bg-work text-white dark:bg-[#5d564d]', commute: 'bg-work/70 text-white dark:bg-[#4b453e]', training: 'bg-train text-white dark:text-[#0c1326]', meal: 'bg-meal text-white dark:text-[#0b1f12]',
  sleep: 'bg-rest text-white dark:text-[#150e2b]', personal: 'bg-own text-[#221700]',
};

/** A meeting inside work hours sits on the woven band, so it is lighter and plain. */
const MEETING = 'bg-[#a39b8f] text-[#1d1916]';

/** The longest stretch of a wide block that nothing else covers. Its title goes there. */
function clearStretch(b: Block, from: number, over: Block[]): { start: number; end: number } {
  let best = { start: 0, end: 0 };
  let at = Math.max(from, b.start);
  for (const o of [...over, { start: b.end, end: b.end }]) {
    if (o.start - at > best.end - best.start) best = { start: at, end: o.start };
    at = Math.max(at, o.end);
  }
  return best;
}

/** The first hour shown: just before waking. Every day of one person shares it, so bands line up. */
export const ribbonStart = (wake: number) => Math.max(0, Math.floor((wake - 20) / 60) * 60);

export function RibbonHours({ wake, onPanel }: { wake: number; onPanel?: boolean }) {
  const from = ribbonStart(wake);
  const span = DAY - from;
  const first = Math.ceil(from / 180) * 180;
  const hours = Array.from({ length: Math.floor((DAY - first) / 180) + 1 }, (_, i) => first + i * 180);
  return (
    <div className={cx('relative h-5 text-xs', onPanel ? 'text-on-panel-2' : 'text-ink-2')} aria-hidden>
      {hours.map((h) => (
        <span key={h} className={cx('num absolute whitespace-nowrap', h === DAY ? '-translate-x-full' : h === from ? '' : '-translate-x-1/2')} style={{ left: `${((h - from) / span) * 100}%` }}>{clock(h).replace(':00', '')}</span>
      ))}
    </div>
  );
}

export function DayRibbon({ blocks, wake, now, onPick, changed, onPanel = true, compact, onDragBlock, className }: {
  blocks: Block[]; wake: number;
  /** Minute of the day for the sun marker. Leave out for days other than today. */
  now?: number;
  onPick?: (block: Block) => void;
  /** Ids to highlight after a change. */
  changed?: Set<string>;
  onPanel?: boolean;
  /** One of several stacked days: shorter, no hours, no scrolling of its own. */
  compact?: boolean;
  /** Lets planned workouts be dragged out of the band. */
  onDragBlock?: (block: Block | null) => void;
  className?: string;
}) {
  const from = ribbonStart(wake);
  const span = DAY - from;
  const x = (m: number) => `${((Math.max(from, Math.min(DAY, m)) - from) / span) * 100}%`;
  const scroller = useRef<HTMLDivElement>(null);

  // On a phone the band is wider than the screen, so open it around the current time.
  useEffect(() => {
    const el = scroller.current;
    if (el && el.scrollWidth > el.clientWidth) el.scrollLeft = (((now ?? wake + 120) - from) / span) * el.scrollWidth - el.clientWidth / 2;
    // Only when the day itself changes, not on every tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from]);

  const shown = [...blocks].filter((b) => b.end > from).sort((a, b) => Number(Boolean(b.host)) - Number(Boolean(a.host)) || a.start - b.start);
  // Shortest stretch, in minutes, with room for a title and for an icon.
  const wide = compact ? 260 : 85;
  const some = compact ? 66 : 25;

  return (
    <div ref={scroller} className={cx(!compact && 'no-bar -mx-1 overflow-x-auto px-1', className)}>
      <div className={cx('relative', !compact && 'min-w-[760px] pt-5')}>
        <div className={cx('relative overflow-hidden', compact ? 'h-12 rounded-xl' : 'h-[74px] rounded-2xl', onPanel ? 'bg-panel-2' : 'bg-sunken')}>
          {shown.map((b) => {
            const c = CATEGORY[b.category];
            const start = Math.max(from, b.start);
            const length = b.end - start;
            const title = b.host ? clearStretch(b, from, shown.filter((o) => !o.host && o.end > b.start && o.start < b.end)) : { start, end: b.end };
            const inner = b.nest && blocks.some((h) => h.host && h.start <= b.start && h.end >= b.end);
            const label = `${b.title}, ${clockRange(b.start, b.end)}${b.state === 'done' ? ', done' : b.state === 'skipped' ? ', skipped' : ''}`;
            const Tag = onPick ? 'button' : 'div';
            const drag = Boolean(onDragBlock) && b.ref?.kind === 'workout' && b.state === 'planned';
            return (
              <Tag
                key={b.id} type={onPick ? 'button' : undefined} role={onPick ? undefined : 'img'} aria-label={label} title={label} onClick={onPick ? () => onPick(b) : undefined}
                draggable={drag || undefined} data-block={b.id}
                onDragStart={drag ? (e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', b.title); onDragBlock!(b); } : undefined}
                onDragEnd={drag ? () => onDragBlock!(null) : undefined}
                className={cx(
                  'absolute flex items-center justify-center overflow-hidden transition-[left,width,opacity] duration-500 ease-out',
                  inner ? cx('z-10 rounded-lg ring-2', compact ? 'inset-y-1.5' : 'inset-y-3', onPanel ? 'ring-panel-2' : 'ring-sunken') : 'inset-y-0 rounded-[7px]',
                  inner && b.category === 'work' ? MEETING : cx(FILL[b.category], b.fixed && 'weave'), b.state === 'skipped' && 'opacity-30 grayscale', changed?.has(b.id) && 'z-20 outline-3 -outline-offset-3 outline-ink', onPick && 'hover:brightness-110', drag && 'cursor-grab active:cursor-grabbing',
                )}
                style={{ left: `calc(${x(b.start)} + 1px)`, width: `calc(${(length / span) * 100}% - 2px)` }}
              >
                {title.end - title.start >= some && (
                  <span className="absolute inset-y-0 flex items-center justify-center gap-1.5 truncate px-2 text-sm font-semibold" style={{ left: `${((title.start - start) / length) * 100}%`, width: `${((title.end - title.start) / length) * 100}%` }}>
                    {b.state === 'done' ? <Check size={15} className="shrink-0" aria-hidden /> : <c.icon size={15} className="shrink-0" aria-hidden />}
                    {title.end - title.start >= wide && <span className="truncate">{b.title}</span>}
                    {title.end - title.start >= wide && !compact && b.fixed && b.category === 'work' && <Lock size={12} className="shrink-0 opacity-70" aria-hidden />}
                  </span>
                )}
              </Tag>
            );
          })}
        </div>
        {now !== undefined && now >= from && (
          <div className={cx('pointer-events-none absolute top-0 z-30 -ml-[9px] w-[18px]', compact ? '-top-1.5 bottom-0' : 'bottom-7')} style={{ left: x(now) }} aria-hidden>
            <span className={cx('absolute left-1/2 top-0 size-[18px] -translate-x-1/2 rounded-full border-[3px] bg-brand', onPanel ? 'border-panel' : 'border-surface')} />
            <span className="absolute bottom-0 left-1/2 top-4 w-[2.5px] -translate-x-1/2 bg-brand" />
          </div>
        )}
        {!compact && <div className="mt-2"><RibbonHours wake={wake} onPanel={onPanel} /></div>}
      </div>
    </div>
  );
}

export function Legend({ only, names, onPanel, className }: { only?: Category[]; names?: Partial<Record<Category, string>>; onPanel?: boolean; className?: string }) {
  const list = (only ?? (['work', 'commute', 'training', 'meal', 'personal', 'sleep'] as Category[])).map((id) => ({ dot: CATEGORY[id].dot, label: names?.[id] ?? CATEGORY[id].label }));
  return (
    <ul className={cx('flex flex-wrap gap-x-4 gap-y-1 text-sm', onPanel ? 'text-on-panel-2' : 'text-ink-2', className)}>
      {list.map((c) => <li key={c.label} className="flex items-center gap-1.5"><span className={cx('size-2.5 rounded-[3px]', c.dot)} />{c.label}</li>)}
    </ul>
  );
}
