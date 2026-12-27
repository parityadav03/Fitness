/** Plan, exercise library, history and records for the individual. */
import { CalendarDays, Check, ChevronRight, Dumbbell, History, Play, Plus, SearchX, Trash2, Trophy } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import { go } from '../../app/router';
import { useNow } from '../../app/useNow';
import { BodyMap } from '../../art/BodyMap';
import { Avatar } from '../../art/Portrait';
import { EXERCISE, EXERCISES } from '../../data/exercises';
import { activeWorkoutPlan, dayPlan, workoutsOn } from '../../domain/calendar';
import { addDays, ago, agoIn, clock, daysBetween, duration, formatDate, relativeDay, weekOf } from '../../domain/time';
import { formatRecord, formatTarget, personalRecords, totalSets, volume } from '../../domain/training';
import type { Equipment, Exercise, Level, Muscle, WorkoutLog } from '../../domain/types';
import { finishWorkout, removeWorkoutLog } from '../../store/actions/daily';
import { toast, useDb, useMe } from '../../store/store';
import { Badge, Button, Card, Chip, cx, Empty, LinkButton, PageHead, plural, Tabs, thousands } from '../../ui/basics';
import { Group, NumberField, SearchField, SelectField, TextField } from '../../ui/forms';
import { Confirm, Dialog } from '../../ui/overlays';
import { openPlayer } from './session';

type Tab = 'plan' | 'library' | 'history' | 'records';

export function Workouts({ exercise }: { exercise?: string }) {
  const [tab, setTab] = useState<Tab>(exercise ? 'library' : 'plan');
  const [logging, setLogging] = useState(false);
  return (
    <div>
      <PageHead title="Workouts" action={<Button variant="outline" icon={Plus} onClick={() => setLogging(true)}>Log other activity</Button>} />
      <Tabs label="Workouts" value={tab} onChange={setTab} options={[{ id: 'plan', label: 'Plan' }, { id: 'library', label: 'Exercises' }, { id: 'history', label: 'History' }, { id: 'records', label: 'Records' }]} />
      {tab === 'plan' && <PlanTab />}
      {tab === 'library' && <ExerciseLibrary open={exercise} />}
      {tab === 'history' && <HistoryTab />}
      {tab === 'records' && <RecordsTab />}
      {logging && <LogDialog onClose={() => setLogging(false)} />}
    </div>
  );
}

/* ---------- plan ---------- */

function PlanTab() {
  const me = useMe();
  const db = useDb();
  const now = useNow();
  const [shown, setShown] = useState<Exercise | null>(null);
  const plan = activeWorkoutPlan(db, me.id);
  const feedback = db.feedback.filter((f) => f.userId === me.id && db.pros[f.proId]?.role === 'trainer').sort((a, b) => b.at - a.at).slice(0, 2);
  if (!plan) {
    return (
      <Empty icon={Dumbbell} title="No workout plan yet" action={<><LinkButton to="professionals">Find a trainer</LinkButton><LinkButton to="schedule" variant="outline">Add your own session</LinkButton></>}>
        Connect with a trainer and their plan will show up here and in your schedule. You can also log runs, classes and games yourself.
      </Empty>
    );
  }
  const pro = db.pros[plan.proId];
  const ends = addDays(plan.startDate, plan.weeks * 7 - 1);
  const stage = plan.startDate > now.date ? `Starts ${formatDate(plan.startDate, 'medium')}` : ends < now.date ? `Finished on ${formatDate(ends, 'medium')}` : `Week ${Math.floor(daysBetween(plan.startDate, now.date) / 7) + 1} of ${plan.weeks}`;
  const inWeek = (day: string) => weekOf(day).flatMap((date) => workoutsOn(db, me.id, date).map((w) => ({ ...w, date, block: dayPlan(db, me.id, date).blocks.find((b) => b.id === w.blockId) })));
  const now7 = inWeek(now.date);
  const left = now7.some((s) => s.date >= now.date && s.block?.state === 'planned');
  const groups = [{ title: 'This week', list: now7 }, ...(left ? [] : [{ title: 'Next week', list: inWeek(addDays(now.date, 7)) }])].filter((g) => g.list.length);
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="grid gap-3">
        {!groups.length && <Empty icon={CalendarDays} title="No sessions left in this plan" action={<LinkButton to="team">Open my team</LinkButton>}>{pro?.name} can extend it or write the next one.</Empty>}
        {groups.map((g) => <Fragment key={g.title}><h2 className="text-[20px] not-first:mt-3">{g.title}</h2>{g.list.map(({ day, date, block, minutes, moved }) => {
          const log = db.workoutLogs.find((l) => l.userId === me.id && l.date === date && l.dayId === day.id);
          const state = block?.state ?? 'planned';
          const missed = state === 'planned' && date < now.date;
          return (
            <article key={day.id + date} className={cx('rounded-2xl border bg-surface p-4 sm:p-5', date === now.date && state === 'planned' ? 'border-ink' : 'border-line')}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm text-ink-2">{relativeDay(date)}{block && state !== 'skipped' ? `, ${clock(block.start)}` : ''}{moved ? ', moved' : ''}</p>
                  <h3 className="text-[20px]">{day.title}</h3>
                  <p className="num mt-0.5 text-sm text-ink-2">{duration(minutes)}, {plural(totalSets(day), 'set')}</p>
                </div>
                {state === 'done' ? <Badge tone="good" icon={Check}>{log ? `${log.sets.length} of ${log.plannedSets} sets` : 'Done'}</Badge> : state === 'skipped' ? <Badge tone="warn">Skipped</Badge> : missed ? <div className="flex items-center gap-2"><Badge tone="warn">Missed</Badge><Button size="sm" variant="outline" onClick={() => openPlayer(day.id, date)}>Log it now</Button></div> : date === now.date ? <Button variant="accent" icon={Play} onClick={() => openPlayer(day.id, date)}>Start</Button> : <Badge icon={CalendarDays}>Planned</Badge>}
              </div>
              <ul className="mt-3 grid gap-x-6 border-t border-line pt-2 sm:grid-cols-2">
                {day.exercises.map((e) => (
                  <li key={e.id}><button type="button" onClick={() => setShown(EXERCISE[e.exerciseId])} className="group flex min-h-10 w-full items-center justify-between gap-3 text-left text-[15px]"><span className="truncate group-hover:underline">{EXERCISE[e.exerciseId]?.name}</span><span className="num shrink-0 text-sm text-ink-2">{formatTarget(e, EXERCISE[e.exerciseId])}</span></button></li>
                ))}
              </ul>
            </article>
          );
        })}</Fragment>)}
      </div>
      <div className="grid gap-4">
        <Card title={plan.name} hint={stage}>
          {pro && <a href={`#pro-${pro.id}`} className="flex items-center gap-3"><Avatar person={pro} size={44} /><span className="leading-tight"><span className="block font-semibold hover:underline">{pro.name}</span><span className="text-sm text-ink-2">Updated {agoIn(plan.updatedAt)}</span></span></a>}
          {plan.note && <p className="mt-4 rounded-xl bg-train-soft px-3.5 py-3 text-[15px] text-train-ink">{plan.note}</p>}
          <LinkButton to="schedule" variant="outline" size="sm" icon={CalendarDays} className="mt-4">See it in your schedule</LinkButton>
        </Card>
        {feedback.length > 0 && <Card title="Trainer feedback"><ul className="grid gap-4">{feedback.map((f) => <li key={f.id}><p className="text-sm font-semibold">{f.about}</p><p className="text-[15px]">{f.text}</p><p className="mt-0.5 text-sm text-ink-2">{ago(f.at)}</p></li>)}</ul></Card>}
      </div>
      {shown && <ExerciseDialog exercise={shown} onClose={() => setShown(null)} />}
    </div>
  );
}

/* ---------- library, also used by trainers ---------- */

const MUSCLES: Muscle[] = ['full body', 'chest', 'back', 'shoulders', 'arms', 'core', 'glutes', 'legs'];
const title = (s: string) => s[0].toUpperCase() + s.slice(1);
export const gearLabel = (e: Equipment) => (e === 'none' ? 'No equipment' : title(e));

/** `open` is an exercise from a link. Without `onPick`, a tap opens the exercise here, so the filters stay as they are. */
export function ExerciseLibrary({ open, onPick, pickLabel }: { open?: string; onPick?: (e: Exercise) => void; pickLabel?: string }) {
  const [text, setText] = useState('');
  const [muscle, setMuscle] = useState<Muscle | ''>('');
  const [gear, setGear] = useState<Equipment | ''>('');
  const [level, setLevel] = useState<Level | ''>('');
  const found = useMemo(() => {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    return EXERCISES.filter((e) => (!muscle || e.muscle === muscle) && (!gear || e.equipment === gear) && (!level || e.level === level) && words.every((w) => `${e.name} ${e.muscle} ${e.equipment} ${e.kind}`.toLowerCase().includes(w)));
  }, [text, muscle, gear, level]);
  const [shown, setShown] = useState<Exercise | undefined>(open ? EXERCISE[open] : undefined);
  return (
    <div>
      <div className="grid gap-2 sm:grid-cols-[1fr_190px_170px]">
        <SearchField id="exercise-search" label="Search exercises" placeholder="Squat, plank, dumbbells" value={text} onValue={setText} />
        <SelectField id="exercise-gear" hideLabel label="Equipment" value={gear} onChange={(e) => setGear(e.target.value as Equipment | '')} options={[{ value: '', label: 'Any equipment' }, ...[...new Set(EXERCISES.map((e) => e.equipment))].map((g) => ({ value: g, label: gearLabel(g) }))]} />
        <SelectField id="exercise-level" hideLabel label="Level" value={level} onChange={(e) => setLevel(e.target.value as Level | '')} options={[{ value: '', label: 'Any level' }, ...(['beginner', 'intermediate', 'advanced'] as Level[]).map((l) => ({ value: l, label: title(l) }))]} />
      </div>
      <div className="no-bar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">{MUSCLES.map((m) => <Chip key={m} on={muscle === m} onClick={() => setMuscle(muscle === m ? '' : m)}>{title(m)}</Chip>)}</div>
      <p className="mt-4 text-sm text-ink-2" aria-live="polite">{plural(found.length, 'exercise')}</p>
      {!found.length && <div className="mt-3"><Empty icon={SearchX} title="No exercise matches" action={<Button variant="outline" onClick={() => { setText(''); setMuscle(''); setGear(''); setLevel(''); }}>Clear filters</Button>} /></div>}
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {found.map((e) => (
          <li key={e.id}>
            <button type="button" onClick={() => (onPick ?? setShown)(e)} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left transition hover:border-line-2">
              <span className="w-[86px] shrink-0 rounded-xl bg-canvas p-1.5"><BodyMap muscle={e.muscle} /></span>
              <span className="flex-1 leading-tight"><span className="block font-semibold">{e.name}</span><span className="text-sm text-ink-2">{title(e.muscle)}, {gearLabel(e.equipment).toLowerCase()}</span></span>
              {pickLabel ? <span className="text-sm font-semibold text-brand-text">{pickLabel}</span> : <ChevronRight size={18} className="text-ink-3" aria-hidden />}
            </button>
          </li>
        ))}
      </ul>
      {shown && <ExerciseDialog exercise={shown} onClose={() => (open ? go('workouts') : setShown(undefined))} />}
    </div>
  );
}

export function ExerciseDialog({ exercise: e, onClose, records = true }: { exercise: Exercise; onClose: () => void; records?: boolean }) {
  return (
    <Dialog title={e.name} hint={`${title(e.muscle)}, ${gearLabel(e.equipment).toLowerCase()}, ${e.level}`} onClose={onClose}>
      <div className="grid gap-5">
        <BodyMap muscle={e.muscle} className="mx-auto max-w-[300px] rounded-2xl bg-canvas p-4" />
        <ol className="grid list-decimal gap-2 pl-5">{e.steps.map((s) => <li key={s}>{s}</li>)}</ol>
        <p className="rounded-xl bg-train-soft px-3.5 py-3 text-train-ink">{e.cue}</p>
        {records && <OwnRecord exercise={e} />}
        <p className="text-sm text-ink-2">General guidance. Stop if something hurts, and ask a professional if you are unsure.</p>
      </div>
    </Dialog>
  );
}

function OwnRecord({ exercise }: { exercise: Exercise }) {
  const me = useMe();
  const db = useDb();
  const best = personalRecords(db.workoutLogs.filter((l) => l.userId === me.id), EXERCISE).find((r) => r.exerciseId === exercise.id);
  return best ? <p className="flex items-center gap-2"><Trophy size={18} className="text-own" aria-hidden />Your best: <strong>{formatRecord(best, exercise)}</strong> <span className="text-ink-2">on {formatDate(best.date, 'short')}</span></p> : null;
}

/* ---------- history and records ---------- */

function HistoryTab() {
  const me = useMe();
  const db = useDb();
  const [count, setCount] = useState(12);
  const [open, setOpen] = useState<string | null>(null);
  const [removing, setRemoving] = useState<WorkoutLog | null>(null);
  const logs = useMemo(() => db.workoutLogs.filter((l) => l.userId === me.id).sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at), [db.workoutLogs, me.id]);
  if (!logs.length) return <Empty icon={History} title="No workouts logged yet">Finish a planned workout or log another activity and it will be listed here.</Empty>;
  return (
    <div>
      <ul className="overflow-hidden rounded-2xl border border-line bg-surface">
        {logs.slice(0, count).map((l) => {
          const names = [...new Set(l.sets.map((s) => s.exerciseId))];
          return (
            <li key={l.id} className="border-b border-line last:border-0">
              <button type="button" aria-expanded={open === l.id} onClick={() => setOpen(open === l.id ? null : l.id)} className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-0.5 px-4 py-3.5 text-left transition hover:bg-canvas sm:grid-cols-[1fr_repeat(3,96px)_24px] sm:px-5">
                <span className="leading-tight"><span className="block font-semibold">{l.title}</span><span className="text-sm text-ink-2">{formatDate(l.date)}</span></span>
                <span className="num text-right text-[15px]">{duration(l.minutes)}</span>
                <span className="num hidden text-right text-[15px] sm:block">{thousands(l.kcal)} kcal</span>
                <span className="num hidden text-right text-[15px] text-ink-2 sm:block">{l.plannedSets ? `${l.sets.length}/${l.plannedSets} sets` : ''}</span>
                <ChevronRight size={18} className={cx('hidden text-ink-3 transition sm:block', open === l.id && 'rotate-90')} aria-hidden />
              </button>
              {open === l.id && (
                <div className="px-4 pb-4 sm:px-5">
                  {names.length > 0 ? <ul className="grid gap-1.5 rounded-xl bg-canvas p-3.5 text-[15px]">{names.map((id) => <li key={id} className="flex flex-wrap justify-between gap-x-4"><span>{EXERCISE[id]?.name}</span><span className="num text-ink-2">{l.sets.filter((s) => s.exerciseId === id).map((s) => (s.weightKg ? `${s.reps} × ${s.weightKg} kg` : EXERCISE[id]?.measure === 'time' ? `${s.reps} s` : `${s.reps}`)).join(', ')}</span></li>)}</ul> : <p className="text-ink-2">Logged without sets.</p>}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-ink-2">{[l.effort && `Effort ${l.effort} of 10`, volume(l.sets) && `${thousands(volume(l.sets))} kg lifted`, l.note && `“${l.note}”`].filter(Boolean).join('. ')}</p><Button size="sm" variant="ghost" icon={Trash2} onClick={() => setRemoving(l)}>Remove</Button></div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {logs.length > count && <Button variant="outline" className="mt-4" onClick={() => setCount((n) => n + 12)}>Show more</Button>}
      {removing && <Confirm title={`Remove ${removing.title}?`} confirm="Remove" danger onClose={() => setRemoving(null)} onConfirm={() => { removeWorkoutLog(removing.id); toast('Workout removed'); }}>The session from {formatDate(removing.date, 'long')} will no longer count in your progress.</Confirm>}
    </div>
  );
}

function RecordsTab() {
  const me = useMe();
  const db = useDb();
  const records = useMemo(() => personalRecords(db.workoutLogs.filter((l) => l.userId === me.id), EXERCISE), [db.workoutLogs, me.id]);
  if (!records.length) return <Empty icon={Trophy} title="No records yet">Your best set for each exercise appears here after your first workout.</Empty>;
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {records.map((r) => <li key={r.exerciseId} className="rounded-2xl border border-line bg-surface p-4"><p className="text-sm text-ink-2">{EXERCISE[r.exerciseId]?.name}</p><p className="mt-0.5 text-[24px] font-bold">{formatRecord(r, EXERCISE[r.exerciseId])}</p><p className="mt-1 text-sm text-ink-2">{formatDate(r.date, 'day')}</p></li>)}
    </ul>
  );
}

/* ---------- something outside the plan ---------- */

const OTHER: [string, number][] = [['Run', 9], ['Walk', 4], ['Cycling', 7], ['Swimming', 7], ['Yoga', 3], ['Badminton', 5.5], ['Football', 8], ['Cricket', 5], ['Gym session', 5], ['Dance', 6]];

function LogDialog({ onClose }: { onClose: () => void }) {
  const me = useMe();
  const now = useNow();
  const [what, setWhat] = useState('Run');
  const [custom, setCustom] = useState('');
  const [minutes, setMinutes] = useState<number | undefined>(30);
  const [effort, setEffort] = useState(6);
  const name = what === 'other' ? custom.trim() : what;
  const met = OTHER.find(([n]) => n === what)?.[1] ?? 5;
  const kcal = Math.round((met * me.weightKg * (minutes ?? 0)) / 60 / 5) * 5;
  const bad = !minutes || minutes < 1 || minutes > 600;
  return (
    <Dialog
      title="Log an activity" hint="For runs, classes, games and anything outside your plan" onClose={onClose}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button icon={Check} disabled={bad || name.length < 2} onClick={() => { finishWorkout({ userId: me.id, date: now.date, title: name, minutes: minutes!, kcal, sets: [], plannedSets: 0, effort }); toast(`${name} added, about ${kcal} kcal`); onClose(); }}>Save</Button></>}
    >
      <div className="grid gap-5">
        <Group label="Activity"><div className="flex flex-wrap gap-2">{OTHER.map(([n]) => <Chip key={n} on={what === n} onClick={() => setWhat(n)}>{n}</Chip>)}<Chip on={what === 'other'} onClick={() => setWhat('other')}>Something else</Chip></div></Group>
        {what === 'other' && <TextField id="log-name" label="Name" value={custom} maxLength={40} onChange={(e) => setCustom(e.target.value)} />}
        <NumberField id="log-minutes" label="Minutes" value={minutes} onValue={setMinutes} min={1} max={600} error={bad ? 'Enter 1 to 600 minutes' : undefined} hint={`About ${kcal} kcal for your weight`} />
        <Group label="Effort"><div className="flex flex-wrap gap-2">{([[3, 'Easy'], [6, 'Moderate'], [9, 'Hard']] as const).map(([n, l]) => <Chip key={n} on={effort === n} onClick={() => setEffort(n)}>{l}</Chip>)}</div></Group>
      </div>
    </Dialog>
  );
}
