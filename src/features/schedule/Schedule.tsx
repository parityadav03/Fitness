/** Day, week and month calendars with conflict checks and alternatives. */
import { CalendarClock, CalendarPlus, Check, ChevronLeft, ChevronRight, CircleSlash2, Repeat, RotateCcw, TriangleAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNow } from '../../app/useNow';
import { dayInput, dayPlan } from '../../domain/calendar';
import { freeGaps, proposeMove, suggestSlots } from '../../domain/scheduler';
import { addDays, addMonths, clock, clockRange, duration, formatDate, fromKey, listWeekdays, onDay, relativeDay, startOfWeek, weekOf, WEEK_ORDER, WEEKDAYS_SHORT, weekdayOf } from '../../domain/time';
import type { Block, DateKey } from '../../domain/types';
import { moveToDay, resetDay, setSkipped } from '../../store/actions/daily';
import { toast, useDb, useMe } from '../../store/store';
import { Button, Card, cx, IconButton, PageHead, Segmented } from '../../ui/basics';
import { CATEGORY } from '../../ui/categories';
import { DayRibbon, Legend, RibbonHours } from '../../ui/DayRibbon';
import { AddDialog, blankForm, meetingForm, type AddForm } from './AddDialog';
import { BlockDialog } from './BlockDialog';
import { DayTimeline } from './DayTimeline';
import { blocked, confirmProposal } from './proposals';

type View = 'day' | 'week' | 'month';

export function Schedule() {
  const me = useMe();
  const now = useNow();
  const [view, setView] = useState<View>('day');
  const [date, setDate] = useState<DateKey>(now.date);
  const [adding, setAdding] = useState<AddForm | null>(null);
  const [open, setOpen] = useState<{ id: string; date: DateKey } | null>(null);
  const step = (by: number) => setDate((d) => (view === 'month' ? addMonths(d, by) : addDays(d, by * (view === 'week' ? 7 : 1))));
  const week = weekOf(date);
  const label = view === 'month' ? formatDate(date, 'month') : view === 'week' ? `${formatDate(week[0], 'short')} to ${formatDate(week[6], 'short')}` : formatDate(date, 'long');
  const showDay = (d: DateKey) => {
    setDate(d);
    setView('day');
  };

  return (
    <div>
      <PageHead
        title="Schedule"
        action={<><Button variant="outline" icon={CalendarPlus} onClick={() => setAdding(blankForm(date < now.date ? now.date : date))}>Add activity</Button><Button variant="accent" icon={CalendarClock} onClick={() => setAdding(meetingForm(now.date, now.minute))}>Unexpected meeting</Button></>}
      />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <IconButton icon={ChevronLeft} label={`Previous ${view}`} onClick={() => step(-1)} className="border border-line-2 bg-surface" />
          <IconButton icon={ChevronRight} label={`Next ${view}`} onClick={() => step(1)} className="border border-line-2 bg-surface" />
          <h2 className="ml-2 text-[20px]" aria-live="polite">{label}</h2>
          {(view === 'day' ? date !== now.date : view === 'week' ? !week.includes(now.date) : date.slice(0, 7) !== now.date.slice(0, 7)) && <Button variant="ghost" size="sm" onClick={() => setDate(now.date)}>Back to today</Button>}
        </div>
        <Segmented label="Calendar view" value={view} onChange={setView} options={[{ id: 'day', label: 'Day' }, { id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }]} />
      </div>

      {view === 'day' && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="lg:order-2"><DaySide date={date} onOpen={(id) => setOpen({ id, date })} /></div>
          <div className="rounded-2xl border border-line bg-surface p-3 pt-6 sm:p-5 sm:pt-7"><DayTimeline key={date} date={date} onPick={(id) => setOpen({ id, date })} onAdd={(start) => setAdding(blankForm(date, { start }))} /></div>
        </div>
      )}
      {view === 'week' && <WeekView week={week} onDay={showDay} onPick={(id, d) => setOpen({ id, date: d })} />}
      {view === 'month' && <MonthView month={date} onDay={showDay} />}

      {adding && <AddDialog initial={adding} onClose={() => setAdding(null)} />}
      {open && <BlockDialog key={open.id} blockId={open.id} date={open.date} onClose={() => setOpen(null)} />}
      <p className="sr-only">{me.name}’s calendar</p>
    </div>
  );
}

/* ---------- beside the day: problems first, then a summary ---------- */

function DaySide({ date, onOpen }: { date: DateKey; onOpen: (id: string) => void }) {
  const me = useMe();
  const db = useDb();
  const now = useNow();
  const plan = dayPlan(db, me.id, date);
  const past = date < now.date;
  const notBefore = date === now.date ? now.minute : 0;
  const input = useMemo(() => dayInput(db, me.id, date), [db, me.id, date]);
  const skipped = plan.blocks.filter((b) => b.state === 'skipped');
  const tickable = plan.blocks.filter((b) => (b.category === 'training' || b.category === 'meal' || b.category === 'personal') && b.state !== 'skipped');
  const free = freeGaps(plan.blocks, me, 30).reduce((n, g) => n + g.end - g.start, 0);
  const training = plan.blocks.filter((b) => b.category === 'training' && b.state !== 'skipped').reduce((n, b) => n + b.end - b.start, 0);
  const repeating = db.commitments.filter((c) => c.userId === me.id && !c.date);
  const changed = Object.keys(db.pins[me.id]?.[date] ?? {}).length > 0;

  const choose = (b: Block, start: number) => {
    const p = proposeMove(input, b.id, start, { notBefore });
    if (p && !blocked(p)) confirmProposal(me.id, date, p, `${b.title} moved to ${clock(start)}`);
  };

  return (
    <div className="grid gap-4">
      {!past && plan.conflicts.map(({ a, b }) => {
        const flexible = !b.fixed ? b : !a.fixed ? a : null;
        const other = flexible === b ? a : b;
        const slots = flexible ? suggestSlots(input, plan.blocks, flexible.id, 3, notBefore) : [];
        return (
          <section key={a.id + b.id} className="rounded-2xl bg-warn-soft p-4 text-ink" data-testid="conflict">
            <h3 className="flex items-start gap-2 text-[16px]"><TriangleAlert size={19} className="shrink-0 text-warn" aria-hidden />{(flexible ?? b).title} overlaps {other.title}</h3>
            {flexible ? (
              <div className="mt-3 grid gap-2">
                {slots.map((s) => <button key={s.start} type="button" onClick={() => choose(flexible, s.start)} className="rounded-xl bg-surface px-3.5 py-2.5 text-left transition hover:brightness-95"><span className="num block font-semibold">{clockRange(s.start, s.end)}</span><span className="block text-sm text-ink-2">{s.reason}</span></button>)}
                {!slots.length && <p className="text-sm">No free gap is long enough {onDay(date)}.</p>}
                <Button variant="outline" size="sm" icon={CircleSlash2} onClick={() => setSkipped(me.id, date, flexible, true)}>Skip it {onDay(date)}</Button>
              </div>
            ) : (
              <><p className="mt-1.5 text-sm">Both are fixed, so nothing was moved. Edit one of them.</p><div className="mt-3 flex flex-wrap gap-2">{[a, b].filter((x) => x.source === 'self').map((x) => <Button key={x.id} size="sm" variant="outline" onClick={() => onOpen(x.id)}>Open {x.title}</Button>)}</div></>
            )}
          </section>
        );
      })}
      {!past && plan.unplaced.filter((b) => b.state !== 'skipped').map((b) => (
        <section key={b.id} className="rounded-2xl bg-warn-soft p-4 text-ink">
          <h3 className="flex items-start gap-2 text-[16px]"><TriangleAlert size={19} className="shrink-0 text-warn" aria-hidden />{b.title} does not fit</h3>
          <p className="mt-1 text-sm">There is no free gap long enough on this day.</p>
          <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => onOpen(b.id)}>See options</Button><Button size="sm" variant="outline" onClick={() => setSkipped(me.id, date, b, true)}>Skip it</Button></div>
        </section>
      ))}

      <Card title={relativeDay(date)} className="hidden lg:block">
        <dl className="grid gap-2.5">
          {([['Done', `${tickable.filter((b) => b.state === 'done').length} of ${tickable.length}`], ['Training', training ? duration(training) : 'Rest day'], ['Free time', free ? duration(free) : 'None']] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-ink-2">{k}</dt><dd className="num font-semibold">{v}</dd></div>)}
        </dl>
        <Legend className="mt-4 border-t border-line pt-4" />
        <p className="mt-3 text-sm text-ink-2">Hatched blocks are fixed. Drag anything else, or select it for more options.</p>
        {changed && !past && <Button variant="outline" size="sm" icon={RotateCcw} className="mt-4" onClick={() => { resetDay(me.id, date); toast('Suggested times restored'); }}>Restore suggested times</Button>}
      </Card>

      {skipped.length > 0 && (
        <Card title="Skipped">
          <ul className="grid gap-1">{skipped.map((b) => <li key={b.id} className="flex items-center justify-between gap-2"><span className="text-ink-2">{b.title}</span>{!past && <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => setSkipped(me.id, date, b, false)}>Put back</Button>}</li>)}</ul>
        </Card>
      )}

      {repeating.length > 0 && (
        <Card title="Every week" className="hidden lg:block">
          <ul className="-my-1 divide-y divide-line">
            {repeating.map((c) => {
              const here = plan.blocks.some((b) => b.id === `commit:${c.id}`);
              return (
                <li key={c.id} className="flex items-start gap-2.5 py-2.5"><Repeat size={16} className="mt-1 shrink-0 text-ink-3" aria-hidden /><span className="flex-1 leading-tight">{here ? <button type="button" onClick={() => onOpen(`commit:${c.id}`)} className="font-semibold hover:underline">{c.title}</button> : <span className="font-semibold">{c.title}</span>}<span className="block text-sm text-ink-2">{listWeekdays(c.weekdays ?? [])}, {clock(c.start)}</span></span></li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}

/* ---------- week: seven bands on one time axis ---------- */

function WeekView({ week, onDay, onPick }: { week: DateKey[]; onDay: (d: DateKey) => void; onPick: (id: string, d: DateKey) => void }) {
  const me = useMe();
  const db = useDb();
  const now = useNow();
  const [held, setHeld] = useState<{ id: string; title: string; from: DateKey } | null>(null);
  const [over, setOver] = useState<DateKey | null>(null);
  const drop = (to: DateKey) => {
    if (held && to !== held.from && to >= now.date) {
      const { id, from, title } = held;
      moveToDay(me.id, id, from, to);
      toast(`${title} moved to ${formatDate(to, 'medium')}`, { action: { label: 'Undo', run: () => moveToDay(me.id, id, to, from) } });
    }
    setHeld(null);
    setOver(null);
  };
  return (
    <div className="rounded-2xl border border-line bg-surface p-3 sm:p-5">
      <div className="hidden md:block">
        <div className="ml-[92px]"><RibbonHours wake={me.wake} /></div>
        {week.map((d) => {
          const blocks = dayPlan(db, me.id, d).blocks;
          return (
            <div
              key={d} data-day={d} className={cx('flex items-center gap-3 rounded-xl py-1.5 transition', over === d && 'bg-brand-soft')}
              onDragOver={(e) => { if (held && d >= now.date) { e.preventDefault(); setOver(d); } }} onDragLeave={() => setOver((o) => (o === d ? null : o))} onDrop={(e) => { e.preventDefault(); drop(d); }}
            >
              <button type="button" onClick={() => onDay(d)} aria-label={`Open ${formatDate(d, 'long')}`} className={cx('w-20 shrink-0 rounded-xl px-2 py-1.5 text-left leading-tight transition hover:bg-sunken', d === now.date && 'bg-invert text-on-invert hover:bg-invert')}>
                <span className="block text-sm font-semibold">{WEEKDAYS_SHORT[weekdayOf(d)]}</span><span className="num block text-xs opacity-80">{formatDate(d, 'short')}</span>
              </button>
              <div className="flex-1"><DayRibbon compact onPanel={false} blocks={blocks} wake={me.wake} now={d === now.date ? now.minute : undefined} onPick={(b) => onPick(b.id, d)} onDragBlock={d >= now.date ? (b) => setHeld(b ? { id: b.id, title: b.title, from: d } : null) : undefined} /></div>
            </div>
          );
        })}
        <div className="mt-4 flex flex-wrap justify-between gap-3 border-t border-line pt-4"><Legend /><p className="text-sm text-ink-2">Drag a workout to another day, or select it to move it.</p></div>
      </div>
      <ul className="divide-y divide-line md:hidden">
        {week.map((d) => {
          const items = dayPlan(db, me.id, d).blocks.filter((b) => b.category === 'training' || b.source === 'self' && b.category !== 'meal');
          return (
            <li key={d} className="flex gap-3 py-3">
              <button type="button" onClick={() => onDay(d)} aria-label={`Open ${formatDate(d, 'long')}`} className={cx('h-14 w-14 shrink-0 rounded-xl text-center leading-tight', d === now.date ? 'bg-invert text-on-invert' : 'bg-sunken')}><span className="block text-xs">{WEEKDAYS_SHORT[weekdayOf(d)]}</span><span className="num block text-lg font-bold">{fromKey(d).getDate()}</span></button>
              <div className="grid flex-1 content-center gap-1">
                {items.map((b) => <button key={b.id} type="button" onClick={() => onPick(b.id, d)} className="flex min-h-9 items-center gap-2 text-left text-[15px]"><span className={cx('size-2.5 shrink-0 rounded-[3px]', CATEGORY[b.category].dot)} /><span className="flex-1 truncate font-medium">{b.title}</span>{b.state === 'done' && <Check size={16} className="text-good" aria-label="Done" />}<span className="num text-sm text-ink-2">{clock(b.start)}</span></button>)}
                {!items.length && <span className="text-sm text-ink-2">Nothing beyond your routine</span>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------- month ---------- */

function MonthView({ month, onDay }: { month: DateKey; onDay: (d: DateKey) => void }) {
  const me = useMe();
  const db = useDb();
  const now = useNow();
  const first = `${month.slice(0, 7)}-01`;
  const start = startOfWeek(first);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i)).filter((d, i) => i < 35 || d.slice(0, 7) === month.slice(0, 7));
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-line">
      <div className="grid grid-cols-7 gap-px">
        {WEEK_ORDER.map((d) => <div key={d} className="bg-surface py-2.5 text-center text-sm font-semibold text-ink-2">{WEEKDAYS_SHORT[d]}</div>)}
        {cells.map((d) => {
          const items = dayPlan(db, me.id, d).blocks.filter((b) => b.state !== 'skipped' && (b.category === 'training' || (b.source === 'self' && b.category !== 'meal' && !(b.recurring && b.category === 'work'))));
          const other = d.slice(0, 7) !== month.slice(0, 7);
          return (
            <button key={d} type="button" onClick={() => onDay(d)} aria-label={`${formatDate(d, 'long')}, ${items.length ? items.map((b) => b.title).join(', ') : 'nothing extra'}`} className={cx('flex min-h-[72px] flex-col items-stretch gap-1 bg-surface p-1.5 text-left align-top transition hover:bg-canvas sm:min-h-[112px] sm:p-2', other && 'text-ink-3')}>
              <span className={cx('num grid size-7 place-items-center rounded-lg text-sm font-semibold', d === now.date && 'bg-brand text-on-brand')}>{fromKey(d).getDate()}</span>
              <span className="flex flex-wrap gap-1 sm:hidden">{items.slice(0, 4).map((b) => <span key={b.id} className={cx('size-2 rounded-full', CATEGORY[b.category].dot)} />)}</span>
              {items.slice(0, 2).map((b) => <span key={b.id} className={cx('hidden items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-xs font-medium sm:flex', CATEGORY[b.category].soft, other && 'opacity-60')}>{b.state === 'done' && <Check size={12} className="shrink-0" aria-hidden />}<span className="truncate">{b.title}</span></span>)}
              {items.length > 2 && <span className="hidden text-xs text-ink-2 sm:block">{items.length - 2} more</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
