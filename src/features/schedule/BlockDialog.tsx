/** Everything you can do with one item in the day: finish, move, skip, edit. */
import { ArrowRight, CalendarArrowUp, Check, CircleSlash2, Lock, Minus, Pencil, Play, Plus, RotateCcw, Trash2, TriangleAlert, Utensils } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNow } from '../../app/useNow';
import { dayInput, dayPlan } from '../../domain/calendar';
import { proposeMove, suggestSlots } from '../../domain/scheduler';
import { addDays, clock, clockRange, duration, formatDate, onDay, relativeDay, weekdayOf, WEEKDAYS_SHORT } from '../../domain/time';
import type { DateKey } from '../../domain/types';
import { moveToDay, removeCommitment, setDone, setSkipped } from '../../store/actions/daily';
import { toast, useDb, useMe } from '../../store/store';
import { Badge, Button, cx, IconButton, LinkButton, Notice } from '../../ui/basics';
import { CATEGORY } from '../../ui/categories';
import { Group, TimeField } from '../../ui/forms';
import { Confirm, Dialog } from '../../ui/overlays';
import { openPlayer } from '../workouts/session';
import { AddDialog, blankForm } from './AddDialog';
import { blocked, confirmProposal, protectedText, sourceOf } from './proposals';

export function BlockDialog({ blockId, date, onClose }: { blockId: string; date: DateKey; onClose: () => void }) {
  const me = useMe();
  const db = useDb();
  const now = useNow();
  const plan = dayPlan(db, me.id, date);
  const found = plan.blocks.find((b) => b.id === blockId) ?? plan.unplaced.find((b) => b.id === blockId);
  const homeless = plan.unplaced.some((b) => b.id === blockId);
  const [start, setStart] = useState(found?.start ?? 0);
  const [mode, setMode] = useState<'view' | 'edit' | 'remove'>('view');
  const input = useMemo(() => dayInput(db, me.id, date), [db, me.id, date]);
  const notBefore = date === now.date ? now.minute : 0;
  const slots = useMemo(() => (found && !found.fixed ? suggestSlots(input, plan.blocks, blockId, 3, notBefore) : []), [input, plan, blockId, found, notBefore]);
  if (!found) return null;

  const block = found;
  const c = CATEGORY[block.category];
  const past = date < now.date;
  const canMove = !block.fixed && block.state === 'planned' && !past && !homeless;
  const moved = canMove && start !== block.start;
  const proposal = moved ? proposeMove(input, block.id, start, { notBefore }) : null;
  const own = block.ref?.kind === 'commitment' ? db.commitments.find((x) => x.id === (block.ref as { id: string }).id) : undefined;
  const workout = block.ref?.kind === 'workout' ? block.ref : undefined;
  const canTick = block.category !== 'sleep' && block.category !== 'commute' && !block.host && date <= now.date;

  if (mode === 'edit' && own) {
    return <AddDialog editing={own} onClose={onClose} initial={blankForm(own.date ?? date, { title: own.title, category: own.category, start: own.start, length: own.end - own.start, fixed: own.fixed, repeat: !own.date, weekdays: own.weekdays ?? [weekdayOf(date)] })} />;
  }
  if (mode === 'remove' && own) {
    return (
      <Confirm title={`Remove ${own.title}?`} confirm="Remove" danger onClose={onClose} onConfirm={() => { removeCommitment(own.id); toast(`${own.title} removed`); }}>
        {own.date ? 'It is taken out of this day.' : 'It repeats every week, so it is taken out of every day.'}
      </Confirm>
    );
  }

  const tick = () => {
    const done = block.state !== 'done';
    setDone(me.id, date, block, done);
    toast(done ? `${block.title} done` : `${block.title} marked as not done`);
    onClose();
  };
  const skip = () => {
    setSkipped(me.id, date, block, block.state !== 'skipped');
    toast(block.state === 'skipped' ? `${block.title} is back in your day` : `${block.title} skipped`);
    onClose();
  };
  const toDay = (to: DateKey) => {
    moveToDay(me.id, block.id, date, to);
    toast(`${block.title} moved to ${onDay(to).replace(/^on /, '')}`, { action: { label: 'Undo', run: () => moveToDay(me.id, block.id, to, date) } });
    onClose();
  };

  return (
    <Dialog
      title={block.title} onClose={onClose}
      hint={`${relativeDay(date)}, ${clockRange(block.start, block.end)} (${duration(block.end - block.start)})`}
      footer={
        moved ? (
          <><Button variant="outline" onClick={() => setStart(block.start)}>Keep {clock(block.start)}</Button><Button icon={Check} disabled={!proposal || blocked(proposal)} onClick={() => { if (!proposal) return; confirmProposal(me.id, date, proposal, `${block.title} moved to ${clock(proposal.anchor.start)}`); onClose(); }}>Move to {clock(start)}</Button></>
        ) : (
          <>
            {canTick && !workout && <Button variant={block.state === 'done' ? 'outline' : 'primary'} icon={block.state === 'done' ? RotateCcw : Check} onClick={tick}>{block.state === 'done' ? 'Not done after all' : 'Mark as done'}</Button>}
            {workout && block.state !== 'done' && date <= now.date && <><Button variant="outline" icon={Check} onClick={tick}>Mark as done</Button><Button variant="accent" icon={Play} onClick={() => { openPlayer(workout.dayId, date); onClose(); }}>Start workout</Button></>}
            {workout && block.state === 'done' && <LinkButton to="workouts" onClick={onClose}>See the session</LinkButton>}
          </>
        )
      }
    >
      <div className="grid gap-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cx('inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold', c.soft)}><c.icon size={15} aria-hidden />{c.label}</span>
          {block.fixed && <Badge icon={Lock}>Fixed</Badge>}
          {block.state === 'done' && <Badge tone="good" icon={Check}>Done</Badge>}
          {block.state === 'skipped' && <Badge tone="warn">Skipped</Badge>}
          <span className="text-sm text-ink-2 first-letter:uppercase">{sourceOf(db, block)}{block.recurring ? ', repeats' : ''}</span>
        </div>
        {block.detail && <p>{block.detail}</p>}
        {block.shortened && <p className="text-sm text-ink-2">Shortened to fit this day.</p>}
        {block.category === 'meal' && <LinkButton to="nutrition" variant="outline" size="sm" icon={Utensils} className="justify-self-start" onClick={onClose}>Open meals</LinkButton>}

        {homeless && <Notice tone="warn" icon={TriangleAlert}>There is no free gap for this {onDay(date)}.</Notice>}
        {block.fixed && !own && <p className="text-sm text-ink-2">This comes from your routine, so the scheduler never moves it. <a href="#profile" onClick={onClose} className="font-semibold text-brand-text hover:underline">Change your routine</a></p>}

        {canMove && (
          <Group label="Change the time">
            <div className="flex items-end gap-2">
              <IconButton icon={Minus} label="15 minutes earlier" className="h-12 border border-line-2" onClick={() => setStart((s) => Math.max(0, s - 15))} />
              <TimeField id="move-start" className="flex-1" hideLabel label="New start time" value={start} onValue={setStart} />
              <IconButton icon={Plus} label="15 minutes later" className="h-12 border border-line-2" onClick={() => setStart((s) => Math.min(1425, s + 15))} />
            </div>
            {!moved && slots.length > 0 && (
              <div className="mt-3 grid gap-2">
                <p className="text-sm text-ink-2">Good alternatives</p>
                {slots.map((s) => <button key={s.start} type="button" onClick={() => setStart(s.start)} className="flex flex-wrap items-center justify-between gap-x-4 rounded-xl border border-line-2 px-3.5 py-2.5 text-left transition hover:border-ink-3 hover:bg-sunken"><span className="num font-semibold">{clock(s.start)}</span><span className="text-sm text-ink-2">{s.reason}</span></button>)}
              </div>
            )}
            {proposal && (
              <div className="mt-3 grid gap-2">
                {blocked(proposal) ? <Notice tone="bad" icon={Lock}>{protectedText(proposal)}</Notice> : (
                  <>
                    {proposal.moves.map((m) => <p key={m.block.id} className="flex flex-wrap items-center gap-x-2 text-sm"><span className="font-semibold">{m.block.title}</span><span className="num inline-flex items-center gap-1 text-ink-2">{clock(m.from.start)}<ArrowRight size={13} aria-label="to" />{clock(m.to.start)}</span></p>)}
                    {!proposal.moves.length && !proposal.unplaced.length && <p className="text-sm text-ink-2">Nothing else has to move.</p>}
                    {proposal.unplaced.length > 0 && <Notice tone="warn" icon={TriangleAlert}>No room left for {proposal.unplaced.map((b) => b.title.toLowerCase()).join(' and ')}. It will be marked as skipped.</Notice>}
                    {proposal.warnings.map((w) => <Notice key={w} tone="warn" icon={TriangleAlert}>{w}</Notice>)}
                  </>
                )}
              </div>
            )}
          </Group>
        )}

        {workout && block.state !== 'done' && !past && !moved && (
          <Group label="Move to another day">
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: 6 }, (_, i) => addDays(date, i + 1)).map((d) => <button key={d} type="button" onClick={() => toDay(d)} aria-label={`Move to ${formatDate(d, 'long')}`} className="h-11 min-w-14 rounded-xl border border-line-2 px-2 text-sm font-semibold transition hover:border-ink-3 hover:bg-sunken">{WEEKDAYS_SHORT[weekdayOf(d)]}</button>)}
            </div>
          </Group>
        )}

        {!moved && (own || (!block.fixed && block.state !== 'done')) && (
          <div className="flex flex-wrap gap-2 border-t border-line pt-4">
            {!block.fixed && block.state !== 'done' && !past && <Button variant="outline" size="sm" icon={block.state === 'skipped' ? RotateCcw : CircleSlash2} onClick={skip}>{block.state === 'skipped' ? 'Put it back' : `Skip ${onDay(date)}`}</Button>}
            {own && <><Button variant="outline" size="sm" icon={Pencil} onClick={() => setMode('edit')}>Edit</Button><Button variant="outline" size="sm" icon={Trash2} onClick={() => setMode('remove')}>Remove</Button></>}
            {homeless && workout && <Button variant="outline" size="sm" icon={CalendarArrowUp} onClick={() => toDay(addDays(date, 1))}>Move to tomorrow</Button>}
          </div>
        )}
      </div>
    </Dialog>
  );
}
