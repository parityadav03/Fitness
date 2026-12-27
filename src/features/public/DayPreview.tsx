/** The landing page's live demo: the real scheduler working on a sample Tuesday. */
import { ArrowRight, CalendarPlus, Check, Undo2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { buildDay, proposeAdd, type DayInput, type Proposal } from '../../domain/scheduler';
import { clock, clockRange } from '../../domain/time';
import type { Block, Person } from '../../domain/types';
import { Button, Chip } from '../../ui/basics';
import { DayRibbon, Legend } from '../../ui/DayRibbon';

const h = (hour: number, min = 0) => hour * 60 + min;

const SAMPLE: DayInput = {
  person: {
    id: 'sample', role: 'individual', name: 'Anvita Kelkar', occupation: 'working', wake: h(6, 30), sleep: h(22, 45), workStart: h(9, 30), workEnd: h(18), workDays: [1, 2, 3, 4, 5],
    commuteMin: 40, windows: ['evening', 'morning'], workoutMin: 45, workoutDays: 4,
  } as Person,
  date: '2026-01-06', weekday: 2, pins: {}, states: {},
  commitments: [{ id: 'standup', userId: 'sample', title: 'Team stand-up', category: 'work', start: h(10), end: h(10, 20), fixed: true, weekdays: [2] }],
  workouts: [{ planId: 'sample', dayId: 'd1', title: 'Push and pull', minutes: 45, proId: 'vikrant-shetty' }],
  meals: {
    breakfast: { title: 'Breakfast', detail: 'Moong chilla with paneer', proId: 'sharvari-joglekar' }, lunch: { title: 'Lunch', detail: 'Roti, dal and sabzi', proId: 'sharvari-joglekar' },
    snack: { title: 'Evening snack', detail: 'Roasted chana and chai', proId: 'sharvari-joglekar' }, dinner: { title: 'Dinner', detail: 'Palak paneer and roti', proId: 'sharvari-joglekar' },
  },
};

const MEETINGS: { id: string; chip: string; title: string; start: number; end: number; nest?: boolean }[] = [
  { id: 'review', chip: 'Review at 1 PM', title: 'Product review', start: h(13), end: h(14), nest: true },
  { id: 'client', chip: 'Client call at 7 PM', title: 'Client call', start: h(19), end: h(20) },
  { id: 'school', chip: 'School meeting at 8 PM', title: 'School meeting', start: h(20), end: h(21) },
];

export function DayPreview() {
  const start = useMemo(() => buildDay(SAMPLE).blocks, []);
  const [pick, setPick] = useState<string | null>(null);
  const [kept, setKept] = useState(false);

  const meeting = MEETINGS.find((m) => m.id === pick);
  const proposal = useMemo<Proposal | null>(() => {
    if (!meeting) return null;
    const block: Block = { id: `commit:${meeting.id}`, title: meeting.title, category: 'work', start: meeting.start, end: meeting.end, fixed: true, nest: meeting.nest, source: 'self', state: 'planned' };
    return proposeAdd(SAMPLE, block);
  }, [meeting]);
  const changed = useMemo(() => new Set(proposal ? [proposal.anchor.id, ...proposal.moves.map((m) => m.block.id)] : []), [proposal]);
  const choose = (id: string | null) => {
    setPick(id);
    setKept(false);
  };

  return (
    <div className="rounded-3xl bg-surface p-4 text-ink shadow-float sm:p-6" data-testid="day-preview">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div>
          <h2 className="text-[22px]">Anvita’s Tuesday</h2>
          <p className="text-sm text-ink-2">Try it: something comes up at work.</p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Add a meeting">
          {MEETINGS.map((m) => <Chip key={m.id} on={pick === m.id} onClick={() => choose(pick === m.id ? null : m.id)}><CalendarPlus size={16} aria-hidden />{m.chip}</Chip>)}
        </div>
      </div>

      <DayRibbon className="mt-2" onPanel={false} blocks={proposal?.after ?? start} wake={SAMPLE.person.wake} changed={kept ? undefined : changed} />

      <div className="mt-3 flex min-h-[104px] flex-wrap items-start justify-between gap-x-8 gap-y-3 border-t border-line pt-4" aria-live="polite">
        {!proposal || !meeting ? (
          <>
            <p className="max-w-[52ch] text-[15px] text-ink-2">Work, travel and sleep are fixed, so they are drawn hatched. The workout comes from Anvita’s trainer and the meals from her nutritionist. Those can move.</p>
            <Legend only={['work', 'training', 'meal', 'personal', 'sleep']} className="max-w-[340px]" />
          </>
        ) : (
          <>
            <div className="flex-1">
              <p className="font-semibold">{kept ? 'Done. Her trainer and nutritionist see the new times.' : `${meeting.title}, ${clockRange(meeting.start, meeting.end)}`}</p>
              <ul className="mt-1.5 grid gap-1 text-[15px]">
                {proposal.moves.map((m) => (
                  <li key={m.block.id} className="flex flex-wrap items-center gap-x-2">
                    <span className="font-medium">{m.block.title}</span>
                    <span className="num inline-flex items-center gap-1.5 text-ink-2"><s className="decoration-ink-3">{clock(m.from.start)}</s><ArrowRight size={14} aria-hidden /><strong className="text-ink">{clock(m.to.start)}</strong></span>
                    <span className="text-sm text-ink-2">{m.reason}</span>
                  </li>
                ))}
                {!proposal.moves.length && <li className="text-ink-2">Nothing else has to move.</li>}
              </ul>
            </div>
            {kept ? (
              <Button variant="outline" size="sm" icon={Undo2} onClick={() => choose(null)}>Start again</Button>
            ) : (
              <div className="flex gap-2"><Button size="sm" icon={Check} onClick={() => setKept(true)}>Use this day</Button><Button size="sm" variant="outline" onClick={() => choose(null)}>Cancel</Button></div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
