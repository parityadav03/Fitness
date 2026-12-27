/** Add or edit something in the day. One-off changes are shown as before and after first. */
import { ArrowLeft, CalendarPlus, Check, Lock, TrainFront } from 'lucide-react';
import { useMemo, useState } from 'react';
import { dayInput, dayPlan } from '../../domain/calendar';
import { commitmentBlockId, proposeAdd, suggestCommitmentTimes, type Proposal } from '../../domain/scheduler';
import { addDays, clockRange, duration, formatDate, listWeekdays, relativeDay, weekdayOf } from '../../domain/time';
import type { Block, Commitment, DateKey } from '../../domain/types';
import { addCommitment, updateCommitment } from '../../store/actions/daily';
import { toast, useDb, useDraft, useMe } from '../../store/store';
import { useNow } from '../../app/useNow';
import { Button, Chip, Notice, Segmented } from '../../ui/basics';
import { Group, SelectField, Switch, TextField, TimeField, WeekdayPicker } from '../../ui/forms';
import { Dialog } from '../../ui/overlays';
import { blocked, confirmProposal, ProposalView, protectedText } from './proposals';

export interface AddForm {
  title: string;
  category: Commitment['category'];
  date: DateKey;
  start: number;
  length: number;
  repeat: boolean;
  weekdays: number[];
  fixed: boolean;
}

export const blankForm = (date: DateKey, patch: Partial<AddForm> = {}): AddForm => ({
  title: '', category: 'personal', date, start: 1080, length: 60, repeat: false, weekdays: [weekdayOf(date)], fixed: true, ...patch,
});

/** A meeting that starts at the next half hour, inside or after work. */
export const meetingForm = (date: DateKey, minute: number): AddForm =>
  blankForm(date, { title: 'Unexpected meeting', category: 'work', start: Math.min(1320, Math.max(540, Math.ceil((minute + 15) / 30) * 30)) });

const LENGTHS = [15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240];

const asBlock = (f: AddForm, id = 'new'): Block => ({
  id: commitmentBlockId(id), title: f.title.trim() || 'New item', category: f.category, start: f.start, end: f.start + f.length, fixed: true,
  nest: f.category === 'work', source: 'self', state: 'planned',
});

const asCommitment = (f: AddForm): Omit<Commitment, 'id' | 'userId'> => ({
  title: f.title.trim(), category: f.category, start: f.start, end: f.start + f.length, fixed: f.fixed, ...(f.repeat ? { weekdays: f.weekdays } : { date: f.date }),
});

export function AddDialog({ initial, editing, onClose }: { initial: AddForm; editing?: Commitment; onClose: () => void }) {
  const me = useMe();
  const db = useDb();
  const now = useNow();
  const [form, setForm, clear] = useDraft<AddForm>(editing ? `edit-${editing.id}` : 'add-activity', initial);
  const [step, setStep] = useState<'form' | 'review'>('form');
  const [error, setError] = useState('');
  const [lateHome, setLateHome] = useState(false);
  const put = (patch: Partial<AddForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setError('');
  };
  const close = () => {
    clear();
    onClose();
  };

  const isToday = form.date === now.date;
  const notBefore = isToday ? now.minute : 0;
  const input = useMemo(() => dayInput(db, me.id, form.date), [db, me.id, form.date]);
  const blocks = dayPlan(db, me.id, form.date).blocks;
  const single = form.fixed && !form.repeat && !editing;
  const proposal = useMemo<Proposal | null>(
    () => (single ? proposeAdd(input, asBlock(form), { notBefore, shiftCommute: lateHome }) : null),
    // The clock only matters for today, and a tick should not reshuffle an open review.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [single, input, form, lateHome],
  );
  const hitsCommute = proposal?.protectedHits.some((b) => b.id === 'commute-home') ?? false;
  const others = proposal && blocked(proposal) ? suggestCommitmentTimes(blocks, me, form.length, form.start, form.category === 'work', notBefore) : [];

  /** For a repeating item: weekdays where it would sit on top of something fixed. */
  const clashes = useMemo(() => {
    if (!form.repeat || !form.fixed) return [];
    const out: { day: DateKey; text: string }[] = [];
    for (let i = 0; i < 7; i++) {
      const day = addDays(now.date, i);
      if (!form.weekdays.includes(weekdayOf(day))) continue;
      const own = dayInput(db, me.id, day);
      if (editing) own.commitments = own.commitments.filter((c) => c.id !== editing.id);
      const p = proposeAdd(own, asBlock(form));
      if (blocked(p)) out.push({ day, text: p.protectedHits.map((b) => `${b.title} (${clockRange(b.start, b.end)})`).join(', ') });
    }
    return out;
  }, [db, me.id, form, editing, now.date]);

  const check = () => {
    const problem =
      form.title.trim().length < 2 ? 'Give it a short name' : form.repeat && !form.weekdays.length ? 'Choose at least one day' : form.start + form.length > 1440 ? 'This runs past midnight. Choose an earlier start or a shorter length' : clashes.length ? 'Choose a time that does not overlap something fixed' : '';
    setError(problem);
    return !problem;
  };

  const next = () => {
    if (!check()) return;
    if (editing) {
      updateCommitment(editing.id, { ...asCommitment(form), date: form.repeat ? undefined : form.date, weekdays: form.repeat ? form.weekdays : undefined });
      toast(`${form.title.trim()} updated`);
      return close();
    }
    if (single) return setStep('review');
    addCommitment(me.id, asCommitment(form));
    toast(form.repeat ? `${form.title.trim()} added, ${listWeekdays(form.weekdays).toLowerCase()}` : `${form.title.trim()} added where it fits best`);
    close();
  };

  const confirm = () => {
    if (!proposal || blocked(proposal)) return;
    const count = proposal.moves.length;
    confirmProposal(me.id, form.date, proposal, count ? `${form.title.trim()} added and ${count} ${count === 1 ? 'item' : 'items'} moved` : `${form.title.trim()} added`, asCommitment(form));
    close();
  };

  if (step === 'review' && proposal) {
    return (
      <Dialog
        wide title={blocked(proposal) ? 'That time is protected' : 'Check your new day'} hint={`${relativeDay(form.date)}. Nothing changes until you confirm.`} onClose={close}
        footer={<><Button variant="outline" icon={ArrowLeft} onClick={() => setStep('form')}>Back</Button>{!blocked(proposal) && <Button icon={Check} onClick={confirm}>Confirm changes</Button>}</>}
      >
        {blocked(proposal) ? (
          <div className="grid gap-4">
            <Notice tone="bad" icon={Lock}>{protectedText(proposal)}</Notice>
            {hitsCommute && !lateHome && (
              <button type="button" onClick={() => setLateHome(true)} className="flex items-center gap-3 rounded-xl border border-line-2 p-3.5 text-left transition hover:border-ink-3 hover:bg-sunken">
                <TrainFront size={20} className="text-work" aria-hidden /><span><span className="block font-semibold">Travel home after it instead</span><span className="text-sm text-ink-2">Your trip home moves to the end of this meeting, for this day only</span></span>
              </button>
            )}
            {others.length > 0 && (
              <Group label="Times that work">
                <div className="grid gap-2">{others.map((s) => (
                  <button key={s.start} type="button" onClick={() => put({ start: s.start })} className="flex flex-wrap items-center justify-between gap-x-4 rounded-xl border border-line-2 px-3.5 py-3 text-left transition hover:border-ink-3 hover:bg-sunken"><span className="num font-semibold">{clockRange(s.start, s.end)}</span><span className="text-sm text-ink-2">{s.reason}</span></button>
                ))}</div>
              </Group>
            )}
          </div>
        ) : (
          <ProposalView proposal={proposal} wake={me.wake} />
        )}
      </Dialog>
    );
  }

  const days = Array.from({ length: 14 }, (_, i) => addDays(now.date, i));
  if (!days.includes(form.date)) days.push(form.date);
  return (
    <Dialog
      title={editing ? 'Edit' : 'Add to your schedule'} onClose={close}
      footer={<><Button variant="outline" onClick={close}>Cancel</Button><Button type="submit" form="add-form" icon={editing ? Check : CalendarPlus}>{editing ? 'Save' : single ? 'See the new day' : 'Add'}</Button></>}
    >
      <form id="add-form" noValidate className="grid gap-5" onSubmit={(e) => { e.preventDefault(); next(); }}>
        <TextField id="add-title" label="What is it?" value={form.title} maxLength={60} placeholder="Client call, dentist, football" onChange={(e) => put({ title: e.target.value })} data-autofocus />
        <Group label="Type">
          <Segmented className="w-full" label="Type" value={form.category} onChange={(category) => put({ category })} options={[{ id: 'work', label: 'Work' }, { id: 'personal', label: 'Personal' }, { id: 'training', label: 'Training' }]} />
        </Group>
        <Group label="When">
          <div className="mb-3 flex gap-2"><Chip on={!form.repeat} onClick={() => put({ repeat: false })}>Once</Chip><Chip on={form.repeat} onClick={() => put({ repeat: true })}>Every week</Chip></div>
          {form.repeat ? <WeekdayPicker value={form.weekdays} onChange={(weekdays) => put({ weekdays })} /> : <SelectField id="add-date" hideLabel label="Date" value={form.date} onChange={(e) => put({ date: e.target.value })} options={days.map((d) => ({ value: d, label: `${relativeDay(d)}${/^(Today|Tomorrow)$/.test(relativeDay(d)) ? `, ${formatDate(d, 'short')}` : ''}` }))} />}
        </Group>
        <div className="grid grid-cols-2 gap-3">
          <TimeField id="add-start" label="Starts" value={form.start} onValue={(start) => put({ start })} />
          <SelectField id="add-length" label="Lasts" value={form.length} onChange={(e) => put({ length: Number(e.target.value) })} options={[...new Set([...LENGTHS, form.length])].sort((a, b) => a - b).map((n) => ({ value: n, label: duration(n) }))} />
        </div>
        <div className="border-y border-line"><Switch label="Fixed time" detail={form.fixed ? 'The scheduler never moves it. Other items fit around it.' : 'The scheduler finds the best gap close to this time.'} checked={form.fixed} onChange={(fixed) => put({ fixed })} /></div>
        {clashes.length > 0 && <Notice tone="bad" icon={Lock}>{clashes.map((c) => <span key={c.day} className="block">{formatDate(c.day)}: overlaps {c.text}</span>)}</Notice>}
        {error && <p role="alert" className="text-sm font-medium text-bad">{error}</p>}
      </form>
    </Dialog>
  );
}
