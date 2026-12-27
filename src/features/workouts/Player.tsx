/** Workout in progress: sets, rest timer, effort and a summary for the trainer. */
import { ArrowLeft, ArrowRight, Check, CheckCheck, Dumbbell, Flag, Pause, SkipForward, Timer, Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { switchTo } from '../../app/DemoBar';
import { go } from '../../app/router';
import { BodyMap } from '../../art/BodyMap';
import { EXERCISE } from '../../data/exercises';
import { activeConnection } from '../../domain/access';
import { duration, onDay } from '../../domain/time';
import { estimateKcal, estimateMinutes, formatRecord, formatTarget, volume, type PersonalRecord } from '../../domain/training';
import type { SetLog } from '../../domain/types';
import { finishWorkout } from '../../store/actions/daily';
import { useDb, useMe } from '../../store/store';
import { Button, Card, Chip, cx, Empty, LinkButton, Meter, Ring, thousands } from '../../ui/basics';
import { Group, NumberField, Stepper, TextArea } from '../../ui/forms';
import { Confirm, Dialog } from '../../ui/overlays';
import { useSession, type LiveSet } from './session';

const EFFORT: [number, string][] = [[2, 'Very easy'], [4, 'Easy'], [6, 'Moderate'], [8, 'Hard'], [10, 'All out']];
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.round(s % 60))).padStart(2, '0')}`;

/** Re-render every half second while something is counting. */
function useTicker(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  return now;
}

interface Summary { title: string; minutes: number; kcal: number; sets: number; planned: number; volume: number; records: PersonalRecord[]; proId: string; shared: boolean }

export function Player() {
  const me = useMe();
  const db = useDb();
  const now = useTicker();
  const [session, setSession, clear] = useSession();
  const [finishing, setFinishing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [hold, setHold] = useState<{ index: number; until: number; total: number } | null>(null);

  const plan = session ? db.workoutPlans[session.planId] : undefined;
  const day = plan?.days.find((d) => d.id === session?.dayId);

  // A timed set ticks itself off when the countdown ends.
  const finishHold = useRef<() => void>(() => {});
  useEffect(() => {
    if (hold && now >= hold.until) {
      finishHold.current();
      setHold(null);
    }
  }, [hold, now]);

  if (summary) return <Done summary={summary} />;
  if (!session || session.userId !== me.id || !plan || !day) {
    return <Empty icon={Dumbbell} title="No workout in progress" action={<LinkButton to="workouts">Open workouts</LinkButton>}>Start one from your plan and it will appear here.</Empty>;
  }

  const at = Math.min(session.at, day.exercises.length - 1);
  const target = day.exercises[at];
  const exercise = EXERCISE[target.exerciseId];
  const sets = session.sets[at] ?? [];
  const all = session.sets.flat();
  const done = all.filter((s) => s.done).length;
  const elapsed = (now - session.startedAt) / 1000;
  const rest = session.restUntil ? Math.max(0, (session.restUntil - now) / 1000) : 0;
  const timed = exercise.measure === 'time';

  const setAt = (i: number) => {
    setHold(null);
    setSession((s) => s && { ...s, at: i });
  };
  const edit = (index: number, patch: Partial<LiveSet>) => setSession((s) => s && { ...s, sets: s.sets.map((list, i) => (i === at ? list.map((x, j) => (j === index ? { ...x, ...patch } : x)) : list)) });
  const complete = (index: number) => {
    const was = sets[index].done;
    const last = !was && done + 1 === all.length;
    const exerciseOver = !was && sets.every((x, j) => j === index || x.done);
    edit(index, { done: !was });
    setSession((s) => s && {
      ...s,
      restUntil: was || last || !target.restSec ? undefined : Date.now() + target.restSec * 1000, restFor: target.restSec,
      at: exerciseOver && at < day.exercises.length - 1 ? at + 1 : s.at,
    });
    if (last) setFinishing(true);
  };
  finishHold.current = () => hold && !sets[hold.index]?.done && complete(hold.index);

  return (
    <div className="mx-auto max-w-[1040px]">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-ink-2">{plan.name}, {onDay(session.date)}</p>
          <h1 className="text-[27px] sm:text-[32px]">{day.title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="num flex h-11 items-center gap-2 rounded-xl bg-surface px-3.5 text-lg font-bold ring-1 ring-line"><Timer size={18} className="text-ink-3" aria-hidden />{mmss(elapsed)}</span>
          <Button variant="outline" icon={Pause} onClick={() => setLeaving(true)}>Leave</Button>
          <Button icon={Flag} onClick={() => setFinishing(true)}>Finish</Button>
        </div>
      </div>
      <Meter value={done / all.length} tone="train" label="Sets done" />
      <p className="num mt-1.5 text-sm text-ink-2">{done} of {all.length} sets</p>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <ol className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:grid lg:px-0">
          {day.exercises.map((e, i) => {
            const list = session.sets[i] ?? [];
            const over = list.length > 0 && list.every((s) => s.done);
            return (
              <li key={e.id} className="shrink-0 lg:shrink">
                <button type="button" onClick={() => setAt(i)} aria-current={i === at ? 'step' : undefined} className={cx('flex w-[210px] items-center gap-3 rounded-2xl border p-3 text-left transition lg:w-full', i === at ? 'border-ink bg-surface' : 'border-line bg-surface hover:border-line-2')}>
                  <span className={cx('num grid size-9 shrink-0 place-items-center rounded-xl text-sm font-bold', over ? 'bg-train text-surface' : 'bg-train-soft text-train-ink')}>{over ? <Check size={17} aria-label="Done" /> : i + 1}</span>
                  <span className="flex-1 leading-tight"><span className="block truncate font-semibold">{EXERCISE[e.exerciseId]?.name}</span><span className="num text-sm text-ink-2">{formatTarget(e, EXERCISE[e.exerciseId])}</span></span>
                </button>
              </li>
            );
          })}
        </ol>

        <Card>
          <div className="grid gap-5 sm:grid-cols-[1fr_200px]">
            <div>
              <h2 className="text-[26px]">{exercise.name}</h2>
              <p className="num mt-0.5 text-ink-2">{formatTarget(target, exercise)}{target.restSec ? `, rest ${target.restSec} s` : ''}</p>
              {target.note && <p className="mt-3 rounded-xl bg-train-soft px-3.5 py-2.5 text-[15px] text-train-ink">{db.pros[plan.proId]?.name.split(' ')[0]}: {target.note}</p>}
              <ol className="mt-3 grid list-decimal gap-1 pl-5 text-[15px] text-ink-2">{exercise.steps.map((s) => <li key={s}>{s}</li>)}</ol>
              <p className="mt-2.5 text-[15px] font-medium">{exercise.cue}</p>
            </div>
            <BodyMap muscle={exercise.muscle} className="hidden rounded-2xl bg-canvas p-3 sm:block" />
          </div>

          <ul className="mt-5 grid gap-2">
            {sets.map((s, i) => (
              <li key={i} className={cx('flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border px-3 py-2.5 transition', s.done ? 'border-transparent bg-train-soft' : 'border-line-2')}>
                <span className="w-11 text-sm font-semibold">Set {i + 1}</span>
                {timed ? (
                  <span className="num flex-1 text-[15px] font-semibold">{hold?.index === i ? mmss((hold.until - now) / 1000) : holdLabel(s.reps)}</span>
                ) : (
                  <span className="flex flex-1 flex-wrap items-center gap-x-4 gap-y-2">
                    <span className="flex items-center gap-2"><Stepper label={`Repetitions, set ${i + 1}`} value={s.reps} max={100} onChange={(reps) => edit(i, { reps })} /><span className="text-sm text-ink-2">reps</span></span>
                    {exercise.measure === 'weight' && <span className="flex items-center gap-2"><Stepper label={`Weight, set ${i + 1}`} value={s.weightKg} max={300} step={target.weightKg && target.weightKg >= 20 ? 2.5 : 1} onChange={(weightKg) => edit(i, { weightKg })} /><span className="text-sm text-ink-2">kg</span></span>}
                  </span>
                )}
                {timed && !s.done && (hold?.index === i ? <Button size="sm" variant="outline" onClick={() => setHold(null)}>Stop</Button> : <Button size="sm" variant="outline" icon={Timer} onClick={() => setHold({ index: i, until: Date.now() + s.reps * 1000, total: s.reps })}>Time it</Button>)}
                <button type="button" onClick={() => complete(i)} aria-pressed={s.done} className={cx('flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold transition', s.done ? 'bg-train text-surface' : 'bg-invert text-on-invert hover:opacity-88')}><Check size={16} aria-hidden />{s.done ? 'Done' : 'Complete set'}</button>
              </li>
            ))}
          </ul>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
            <Button variant="outline" icon={ArrowLeft} disabled={at === 0} onClick={() => setAt(at - 1)}>Previous</Button>
            <Button variant="ghost" icon={CheckCheck} onClick={() => { setSession((s) => s && { ...s, restUntil: undefined, sets: s.sets.map((l) => l.map((x) => ({ ...x, done: true }))) }); setFinishing(true); }}>All sets done as planned</Button>
            <Button variant="outline" iconEnd={ArrowRight} disabled={at === day.exercises.length - 1} onClick={() => setAt(at + 1)}>Next</Button>
          </div>
        </Card>
      </div>

      {rest > 0 && !finishing && (
        <div role="timer" className="fixed inset-x-0 bottom-[72px] z-30 mx-auto flex w-fit animate-rise items-center gap-4 rounded-2xl bg-panel py-2.5 pl-3 pr-2.5 text-on-panel shadow-float ring-1 ring-white/10 lg:bottom-6">
          <Ring value={rest / (session.restFor || 60)} size={56} stroke={6} label="Rest left"><span className="num text-sm font-bold">{mmss(rest)}</span></Ring>
          <span className="text-sm font-semibold">Rest</span>
          <Button size="sm" className="bg-panel-2! text-on-panel!" onClick={() => setSession((s) => s && { ...s, restUntil: (s.restUntil ?? Date.now()) + 15_000, restFor: (s.restFor ?? 0) + 15 })}>Add 15 s</Button>
          <Button size="sm" variant="accent" icon={SkipForward} onClick={() => setSession((s) => s && { ...s, restUntil: undefined })}>Skip</Button>
        </div>
      )}

      {finishing && (
        <FinishDialog
          minutes={Math.max(1, Math.round(elapsed / 60), Math.round((estimateMinutes(day.exercises, EXERCISE) * done) / all.length))} done={done} planned={all.length} onClose={() => setFinishing(false)}
          onFinish={(minutes, effort, note) => {
            const sets: SetLog[] = day.exercises.flatMap((e, i) => (session.sets[i] ?? []).filter((s) => s.done).map((s) => ({ exerciseId: e.exerciseId, reps: s.reps, weightKg: s.weightKg })));
            const kcal = Math.round((estimateKcal(day.exercises, EXERCISE, me.weightKg, minutes)) / 5) * 5;
            const { records } = finishWorkout({ userId: me.id, date: session.date, planId: plan.id, dayId: day.id, title: day.title, minutes, kcal, sets, plannedSets: all.length, effort, note: note.trim() || undefined }, session.blockId);
            setSummary({ title: day.title, minutes, kcal, sets: sets.length, planned: all.length, volume: volume(sets), records, proId: plan.proId, shared: activeConnection(db, me.id, plan.proId)?.access.workouts ?? false });
            clear();
          }}
        />
      )}
      {leaving && (
        <Dialog
          title="Leave this workout?" onClose={() => setLeaving(false)} hint="Your sets are kept, so you can come back to it."
          footer={<><Button variant="danger" onClick={() => { clear(); go('workouts'); }}>Discard it</Button><Button onClick={() => go('today')}>Keep and leave</Button></>}
        />
      )}
    </div>
  );
}

const holdLabel = (s: number) => (s >= 60 ? (s % 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : duration(s / 60)) : `${s} seconds`);

function FinishDialog({ minutes: start, done, planned, onClose, onFinish }: { minutes: number; done: number; planned: number; onClose: () => void; onFinish: (minutes: number, effort: number, note: string) => void }) {
  const [minutes, setMinutes] = useState<number | undefined>(start);
  const [effort, setEffort] = useState(6);
  const [note, setNote] = useState('');
  const bad = !minutes || minutes < 1 || minutes > 360;
  if (!done) return <Confirm title="No sets done yet" confirm="Leave without saving" danger onClose={onClose} onConfirm={() => go('workouts')}>Complete at least one set to save this workout. Your place is kept if you leave now.</Confirm>;
  return (
    <Dialog title="How did it go?" hint={`${done} of ${planned} sets done`} onClose={onClose} footer={<><Button variant="outline" onClick={onClose}>Keep going</Button><Button icon={Check} disabled={bad} onClick={() => onFinish(minutes!, effort, note)}>Save workout</Button></>}>
      <div className="grid gap-5">
        <Group label="Effort"><div className="flex flex-wrap gap-2">{EFFORT.map(([n, label]) => <Chip key={n} on={effort === n} onClick={() => setEffort(n)}>{label}</Chip>)}</div></Group>
        <NumberField id="finish-minutes" label="Minutes" value={minutes} onValue={setMinutes} min={1} max={360} error={bad ? 'Enter 1 to 360 minutes' : undefined} />
        <TextArea id="finish-note" label="Note for your trainer" optional rows={2} maxLength={240} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything that felt easy, hard or sore" />
      </div>
    </Dialog>
  );
}

function Done({ summary: s }: { summary: Summary }) {
  const db = useDb();
  const me = useMe();
  const pro = db.pros[s.proId];
  return (
    <div className="mx-auto max-w-[680px]">
      <div className="rounded-3xl bg-panel p-6 text-on-panel sm:p-9">
        <p className="text-on-panel-2">Workout saved</p>
        <h1 className="display mt-1 text-[36px] sm:text-[46px]">{s.title}</h1>
        <dl className="mt-6 grid grid-cols-2 gap-5 sm:grid-cols-4">
          {([['Sets', `${s.sets} of ${s.planned}`], ['Time', duration(s.minutes)], ['Energy', `${thousands(s.kcal)} kcal`], ['Lifted', s.volume ? `${thousands(s.volume)} kg` : 'Bodyweight']] as const).map(([k, v]) => <div key={k}><dt className="text-sm text-on-panel-2">{k}</dt><dd className="text-xl font-bold">{v}</dd></div>)}
        </dl>
      </div>
      {s.records.length > 0 && (
        <Card title="New personal records" className="mt-4"><ul className="grid gap-2">{s.records.map((r) => <li key={r.exerciseId} className="flex items-center gap-3"><Trophy size={19} className="text-own" aria-hidden /><span className="flex-1 font-semibold">{EXERCISE[r.exerciseId]?.name}</span><span className="num">{formatRecord(r, EXERCISE[r.exerciseId])}</span></li>)}</ul></Card>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-4">
        <p className="min-w-[220px] flex-1">{s.shared ? `${pro?.name} can see this session now.` : `${pro?.name} was told you finished, but cannot see the details because workouts are not shared.`}</p>
        <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => switchTo(s.proId, `client-${me.id}`)}>See it as {pro?.name.split(' ')[0]}</Button><LinkButton to="today">Back to today</LinkButton></div>
      </div>
    </div>
  );
}
