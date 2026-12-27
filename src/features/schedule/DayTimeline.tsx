/** One day on a vertical time axis. Flexible items can be dragged, or opened and moved by button. */
import { Check, GripVertical, Lock, Plus } from 'lucide-react';
import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useNow } from '../../app/useNow';
import { dayInput, dayPlan } from '../../domain/calendar';
import { clash, freeGaps, overlaps, proposeMove, type Proposal } from '../../domain/scheduler';
import { clock, clockRange, DAY, duration } from '../../domain/time';
import type { Block, DateKey } from '../../domain/types';
import { toast, useDb, useMe } from '../../store/store';
import { Button, cx } from '../../ui/basics';
import { CATEGORY } from '../../ui/categories';
import { Dialog } from '../../ui/overlays';
import { blocked, confirmProposal, ProposalView, protectedText, sourceOf } from './proposals';

const HOUR = 78;
const SNAP = 15;

/** Side-by-side columns for blocks that share the same time. */
function lanes(blocks: Block[]): Map<string, [lane: number, of: number]> {
  const out = new Map<string, [number, number]>();
  let group: Block[] = [];
  let end = -1;
  const close = () => {
    const ends: number[] = [];
    const at = group.map((b) => {
      let lane = ends.findIndex((e) => e <= b.start);
      if (lane < 0) lane = ends.length;
      ends[lane] = b.end;
      return lane;
    });
    group.forEach((b, i) => out.set(b.id, [at[i], ends.length]));
    group = [];
  };
  for (const b of [...blocks].sort((a, c) => a.start - c.start)) {
    if (b.start >= end) close();
    group.push(b);
    end = Math.max(end, b.end);
  }
  close();
  return out;
}

export function DayTimeline({ date, onPick, onAdd }: { date: DateKey; onPick: (id: string) => void; onAdd: (start: number) => void }) {
  const me = useMe();
  const db = useDb();
  const now = useNow();
  const { blocks } = dayPlan(db, me.id, date);
  const [drag, setDrag] = useState<{ id: string; start: number } | null>(null);
  const [review, setReview] = useState<Proposal | null>(null);
  const dragged = useRef(false);

  const from = Math.max(0, Math.floor((me.wake - 10) / 60) * 60);
  const y = (m: number) => ((m - from) / 60) * HOUR;
  const isToday = date === now.date;
  const host = blocks.find((b) => b.host);
  const live = blocks.filter((b) => b.end > from && (b.state !== 'skipped' || !blocks.some((o) => o.id !== b.id && o.state !== 'skipped' && !o.host && overlaps(o, b))));
  const inside = (b: Block) => Boolean(host && b.nest && overlaps(host, b));
  const lane = lanes(live.filter((b) => !b.host));
  const gaps = date >= now.date ? freeGaps(blocks, me, 45).filter((g) => !isToday || g.end - Math.max(g.start, now.minute) >= 45).map((g) => (isToday ? { ...g, start: Math.max(g.start, Math.ceil(now.minute / 15) * 15) } : g)) : [];

  const drop = (b: Block, start: number) => {
    if (start === b.start) return;
    const p = proposeMove(dayInput(db, me.id, date), b.id, start, { notBefore: isToday ? now.minute : 0 });
    if (!p) return;
    if (blocked(p)) toast(protectedText(p), { tone: 'warn' });
    else if (p.moves.length || p.unplaced.length || p.warnings.length) setReview(p);
    else confirmProposal(me.id, date, p, `${b.title} moved to ${clock(p.anchor.start)}`);
  };

  const grab = (e: ReactPointerEvent, b: Block, fromHandle: boolean) => {
    // With a finger, only the handle drags, so the page can still scroll.
    if (b.fixed || b.state !== 'planned' || date < now.date || e.button !== 0 || (e.pointerType !== 'mouse' && !fromHandle)) return;
    e.stopPropagation();
    const origin = e.pageY;
    let at = b.start;
    dragged.current = false;
    const move = (ev: PointerEvent) => {
      const delta = ev.pageY - origin;
      if (!dragged.current && Math.abs(delta) < 6) return;
      dragged.current = true;
      at = Math.max(from, Math.min(DAY - (b.end - b.start), Math.round((b.start + (delta / HOUR) * 60) / SNAP) * SNAP));
      setDrag({ id: b.id, start: at });
    };
    const end = (ev: PointerEvent) => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      setDrag(null);
      if (dragged.current && ev.type === 'pointerup') drop(b, at);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  };

  const hours = Array.from({ length: Math.floor((DAY - from) / 60) + 1 }, (_, i) => from + i * 60);

  return (
    <div className="relative select-none pl-[62px]" style={{ height: y(DAY) + 12 }} data-testid="timeline">
      {hours.map((h) => (
        <div key={h} className="absolute inset-x-0 border-t border-line" style={{ top: y(h) }}>
          <span className="num absolute -top-2.5 left-0 bg-surface pr-2 text-xs text-ink-2">{clock(h).replace(':00', '')}</span>
        </div>
      ))}

      <div className="absolute inset-y-0 left-[62px] right-0">
        {gaps.map((g) => (
          <button key={g.start} type="button" onClick={() => onAdd(Math.ceil(g.start / 15) * 15)} className="group/gap absolute inset-x-0 flex items-start rounded-xl border border-transparent px-3 pt-2 text-left text-sm text-ink-3 transition hover:border-line-2 hover:bg-canvas hover:text-ink" style={{ top: y(g.start) + 3, height: y(g.end) - y(g.start) - 6 }}>
            <Plus size={16} className="mr-1.5 mt-0.5 opacity-0 transition group-hover/gap:opacity-100 group-focus-visible/gap:opacity-100" aria-hidden /><span className="-ml-6 transition-[margin] group-hover/gap:ml-0 group-focus-visible/gap:ml-0">Free for {duration(g.end - g.start)}</span>
          </button>
        ))}

        {live.map((b) => {
          const c = CATEGORY[b.category];
          const moving = drag?.id === b.id;
          const start = moving ? drag.start : b.start;
          const length = b.end - b.start;
          const top = y(Math.max(from, start));
          const height = Math.max(24, y(start + length) - top - 3);
          const [i, n] = lane.get(b.id) ?? [0, 1];
          const nested = inside(b);
          const left = b.host ? 0 : nested ? 36 : (i / n) * 100;
          const width = b.host ? 100 : nested ? 64 / n : 100 / n;
          const wrong = moving && blocks.some((o) => o.fixed && clash(o, { ...b, start, end: start + length }));
          const free = !b.fixed && b.state === 'planned' && date >= now.date;
          const small = height < 44;
          return (
            <div
              key={b.id} data-block={b.id}
              className={cx('absolute pr-1', moving ? 'z-30' : b.host ? 'z-0' : 'z-10', !moving && 'transition-[top] duration-300')}
              style={{ top, height, left: `${nested ? left + (i * 64) / n : left}%`, width: `${width}%` }}
            >
              <button
                type="button" onPointerDown={(e) => grab(e, b, false)} onClick={() => { if (dragged.current) dragged.current = false; else onPick(b.id); }}
                aria-label={`${b.title}, ${clockRange(b.start, b.end)}${b.fixed ? ', fixed' : ''}${b.state !== 'planned' ? `, ${b.state}` : ''}`}
                className={cx(
                  'flex size-full overflow-hidden rounded-xl pl-3 text-left transition', small ? 'items-center gap-2 pr-2' : 'items-start gap-2.5 pr-9 pt-2', nested && b.category === 'work' ? 'border border-line-2 bg-surface text-ink' : c.soft, b.fixed && 'weave',
                  free && 'cursor-grab active:cursor-grabbing', moving && 'shadow-float', wrong && 'outline-2 outline-bad', b.state === 'skipped' && 'opacity-50', 'hover:brightness-[0.97] dark:hover:brightness-110',
                )}
              >
                <span className={cx('absolute inset-y-0 left-0 w-1 rounded-l-xl', c.dot)} aria-hidden />
                {b.state === 'done' ? <Check size={17} className="mt-px shrink-0" aria-hidden /> : <c.icon size={17} className="mt-px shrink-0" aria-hidden />}
                <span className={cx('flex-1', small && 'flex items-baseline gap-2')}>
                  <span className={cx('truncate font-semibold', small ? 'text-sm' : 'block text-[15px] leading-tight', b.state === 'skipped' && 'line-through')}>{b.title}</span>
                  <span className="num block truncate text-xs opacity-85">{small ? (start ? clock(start) : `until ${clock(length)}`) : clockRange(start, start + length)}{!small && !b.host && height > 40 ? `, ${sourceOf(db, b)}` : ''}</span>
                  {height > 74 && b.detail && <span className="mt-0.5 line-clamp-1 block text-sm opacity-90">{b.detail}</span>}
                </span>
                {b.fixed && !small && <Lock size={14} className="absolute right-3.5 top-3 opacity-60" aria-hidden />}
              </button>
              {free && <span onPointerDown={(e) => grab(e, b, true)} className="absolute right-1 top-0 grid h-full max-h-11 w-9 cursor-grab touch-none place-items-center text-ink-2 active:cursor-grabbing" aria-hidden><GripVertical size={16} /></span>}
            </div>
          );
        })}

        {isToday && now.minute >= from && (
          <div className="pointer-events-none absolute inset-x-0 z-20 border-t-2 border-brand" style={{ top: y(now.minute) }} aria-hidden><span className="absolute -left-1.5 -top-[7px] size-3 rounded-full bg-brand" /></div>
        )}
      </div>

      {review && (
        <Dialog
          wide title="Check your new day" hint="Nothing changes until you confirm." onClose={() => setReview(null)}
          footer={<><Button variant="outline" onClick={() => setReview(null)}>Cancel</Button><Button icon={Check} onClick={() => { confirmProposal(me.id, date, review, `${review.anchor.title} moved to ${clock(review.anchor.start)}`); setReview(null); }}>Confirm changes</Button></>}
        >
          <ProposalView proposal={review} wake={me.wake} />
        </Dialog>
      )}
    </div>
  );
}
