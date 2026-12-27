/** Write or change a client's workout plan, one weekday at a time. */
import { ArrowDown, ArrowLeft, ArrowUp, CalendarClock, Check, Dumbbell, LayoutTemplate, Plus, StickyNote, Trash2, TriangleAlert, Undo2, UserX } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { switchTo } from '../../app/DemoBar';
import { go } from '../../app/router';
import { EXERCISE } from '../../data/exercises';
import { newId } from '../../data/seed';
import { WORKOUT_TEMPLATES } from '../../data/templates';
import { nextDateOn, openTimes, ownWorkoutPlan, viewOf } from '../../domain/clients';
import { aimLabel } from '../../domain/match';
import { WINDOWS } from '../../domain/scheduler';
import { addDays, clockRange, duration, formatDate, today, WEEK_ORDER, WEEKDAYS, WEEKDAYS_SHORT } from '../../domain/time';
import { estimateMinutes, formatTarget, totalSets } from '../../domain/training';
import type { Exercise, Muscle, PlanExercise, WorkoutDay } from '../../domain/types';
import { archivePlan, saveWorkoutPlan } from '../../store/actions/plans';
import { toast, useDb, usePro } from '../../store/store';
import { Button, Card, cx, Empty, IconButton, LinkButton, Meter, Notice, PageHead, plural } from '../../ui/basics';
import { Stepper, TextArea, TextField } from '../../ui/forms';
import { Confirm, Dialog } from '../../ui/overlays';
import { ExerciseLibrary, gearLabel } from '../workouts/Workouts';
import { emptyWorkout, useWorkoutDraft, workoutFromPlan, workoutFromTemplate, type WorkoutDraft } from './drafts';

export function WorkoutBuilder({ userId }: { userId: string }) {
  const pro = usePro();
  const db = useDb();
  const view = useMemo(() => viewOf(db, pro.id, userId), [db, pro.id, userId]);
  if (!view || pro.role !== 'trainer') {
    return <Empty icon={UserX} title="You cannot write this plan" action={<LinkButton to="clients">See my clients</LinkButton>}>Workout plans are written by a trainer for a connected client.</Empty>;
  }
  return <Builder userId={userId} />;
}

function Builder({ userId }: { userId: string }) {
  const pro = usePro();
  const db = useDb();
  const view = viewOf(db, pro.id, userId)!;
  const current = ownWorkoutPlan(db, pro.id, userId);
  const saved = useMemo(() => (current ? workoutFromPlan(current) : emptyWorkout()), [current]);
  const [draft, setDraft, clear] = useWorkoutDraft(pro.id, userId, saved);
  const [weekday, setWeekday] = useState(() => WEEK_ORDER.find((d) => draft.days.some((x) => x.weekday === d)) ?? 1);
  const [dialog, setDialog] = useState<'template' | 'exercise' | 'discard' | 'archive' | null>(null);
  const [tried, setTried] = useState(false);

  const name = view.basics.name.split(' ')[0];
  const day = draft.days.find((d) => d.weekday === weekday);
  const changed = JSON.stringify(draft) !== JSON.stringify(saved);
  const patch = (p: Partial<WorkoutDraft>) => setDraft((d) => ({ ...d, ...p }));
  const setDay = (change: (d: WorkoutDay) => WorkoutDay) => patch({ days: draft.days.map((d) => (d.weekday === weekday ? change(d) : d)) });

  // A template picked here opens on its first training day.
  useEffect(() => {
    if (!draft.days.some((d) => d.weekday === weekday) && draft.days.length) setWeekday(WEEK_ORDER.find((d) => draft.days.some((x) => x.weekday === d)) ?? 1);
    // Only when a different plan is loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.name === '' ? '' : draft.days[0]?.id]);

  const problems = [
    draft.name.trim().length < 3 && 'Give the plan a name',
    !draft.days.some((d) => d.exercises.length) && 'Add at least one session with an exercise',
    ...draft.days.filter((d) => !d.exercises.length).map((d) => `${WEEKDAYS[d.weekday]} has no exercises yet`),
    ...draft.days.filter((d) => d.exercises.length && d.title.trim().length < 2).map((d) => `Name the ${WEEKDAYS[d.weekday]} session`),
  ].filter((x) => typeof x === 'string');

  const save = () => {
    setTried(true);
    if (problems.length) return toast(problems[0], { tone: 'warn' });
    saveWorkoutPlan({ ...draft, name: draft.name.trim(), note: draft.note.trim(), days: draft.days.map((d) => ({ ...d, title: d.title.trim() })), userId, proId: pro.id });
    clear();
    go(`client-${userId}`);
    toast(current && draft.id ? `Plan updated in ${name}’s schedule` : `Plan assigned to ${view.basics.name}`, { action: { label: `See it as ${name}`, run: () => switchTo(userId, 'schedule') } });
  };
  const addExercise = (e: Exercise) => {
    const fresh: PlanExercise = { id: newId('pe'), exerciseId: e.id, sets: e.kind === 'cardio' ? 1 : 3, reps: e.measure === 'time' ? (e.kind === 'cardio' ? 600 : 30) : 10, weightKg: e.measure === 'weight' ? 5 : undefined, restSec: e.kind === 'strength' ? 60 : 30 };
    if (day) setDay((d) => ({ ...d, exercises: [...d.exercises, fresh] }));
    else patch({ days: [...draft.days, { id: newId('wd'), weekday, title: `${WEEKDAYS[weekday]} session`, exercises: [fresh] }] });
    toast(`${e.name} added`);
  };
  const move = (i: number, by: number) => setDay((d) => {
    const list = [...d.exercises];
    [list[i], list[i + by]] = [list[i + by], list[i]];
    return { ...d, exercises: list };
  });
  const setExercise = (id: string, p: Partial<PlanExercise>) => setDay((d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === id ? { ...e, ...p } : e)) }));

  return (
    <div>
      <a href={`#client-${userId}`} className="mb-3 inline-flex h-10 items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink"><ArrowLeft size={17} aria-hidden />{view.basics.name}</a>
      <PageHead title={current ? 'Edit workout plan' : 'New workout plan'} action={<>{changed && <Button variant="ghost" icon={Undo2} onClick={() => setDialog('discard')}>Discard changes</Button>}<Button variant="outline" icon={LayoutTemplate} onClick={() => setDialog('template')}>Use a template</Button><Button variant="accent" icon={Check} disabled={!changed && Boolean(current)} onClick={save}>{current && draft.id ? 'Save and update' : 'Assign plan'}</Button></>}>
        {current && draft.id ? `${name} sees changes as soon as you save.` : current ? `Assigning this replaces ${current.name}.` : `It goes straight into ${name}’s schedule.`}
      </PageHead>
      {tried && problems.length > 0 && <Notice tone="warn" icon={TriangleAlert} className="mb-5"><ul>{problems.map((p) => <li key={p}>{p}</li>)}</ul></Notice>}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-5">
          <Card>
            <div className="grid gap-4 sm:grid-cols-[1fr_auto_170px]">
              <TextField id="wp-name" label="Plan name" value={draft.name} maxLength={50} placeholder="Desk to strong" error={tried && draft.name.trim().length < 3 ? 'Give the plan a name' : undefined} onChange={(e) => patch({ name: e.target.value })} />
              <div><p className="mb-1.5 text-sm font-semibold">Weeks</p><Stepper label="Weeks" value={draft.weeks} min={1} max={26} onChange={(weeks) => patch({ weeks })} /></div>
              <TextField id="wp-start" type="date" label="Starts" value={draft.startDate} onChange={(e) => e.target.value && patch({ startDate: e.target.value })} />
            </div>
            <TextArea id="wp-note" className="mt-4" label={`Note for ${name}`} optional rows={2} maxLength={300} value={draft.note} placeholder="How hard it should feel, and what to do on a bad day" onChange={(e) => patch({ note: e.target.value })} />
          </Card>

          <section aria-label="Week">
            <div className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-7 sm:px-0">
              {WEEK_ORDER.map((d) => {
                const x = draft.days.find((y) => y.weekday === d);
                const on = d === weekday;
                return (
                  <button key={d} type="button" aria-pressed={on} onClick={() => setWeekday(d)} className={cx('min-h-[92px] w-[116px] shrink-0 rounded-2xl border p-3 text-left transition sm:w-auto', on ? 'border-ink bg-surface ring-1 ring-ink' : 'border-line bg-surface hover:border-line-2')}>
                    <span className="block text-sm font-semibold">{WEEKDAYS_SHORT[d]}</span>
                    {x ? <><span className="mt-1 line-clamp-2 block text-sm leading-tight">{x.title}</span><span className="num mt-1 block text-xs text-ink-2">{estimateMinutes(x.exercises, EXERCISE)} min</span></> : <span className="mt-1 block text-sm text-ink-3">Rest</span>}
                  </button>
                );
              })}
            </div>
          </section>

          <Card title={WEEKDAYS[weekday]} hint={day ? `${plural(totalSets(day), 'set')}, about ${duration(estimateMinutes(day.exercises, EXERCISE))} with warm-up` : 'Rest day'} action={day && <Button size="sm" variant="ghost" icon={Trash2} onClick={() => patch({ days: draft.days.filter((d) => d.weekday !== weekday) })}>Make it a rest day</Button>}>
            <FreeTime view={view} weekday={weekday} minutes={day ? estimateMinutes(day.exercises, EXERCISE) : view.basics.workoutMin} />
            {day && <TextField id="wp-title" className="mb-4 max-w-[420px]" label="Session name" value={day.title} maxLength={40} onChange={(e) => setDay((d) => ({ ...d, title: e.target.value }))} />}
            {day && day.exercises.length > 0 && (
              <ol className="grid gap-3">
                {day.exercises.map((e, i) => <Row key={e.id} e={e} first={!i} last={i === day.exercises.length - 1} onChange={(p) => setExercise(e.id, p)} onMove={(by) => move(i, by)} onRemove={() => setDay((d) => ({ ...d, exercises: d.exercises.filter((x) => x.id !== e.id) }))} />)}
              </ol>
            )}
            <Button variant="outline" icon={Plus} className="mt-4" onClick={() => setDialog('exercise')}>{day ? 'Add exercise' : 'Plan a session'}</Button>
          </Card>
        </div>

        <div className="grid gap-5">
          <Card title={name}>
            <dl className="grid gap-2 text-[15px]">
              {([['Goals', view.basics.aims.map(aimLabel).join(', ')], ['Level', view.basics.level], ['Can train', `${view.basics.workoutDays} days a week`], ['Session', duration(view.basics.workoutMin)], ['Prefers', view.basics.windows.map((w) => WINDOWS[w].label.toLowerCase()).join(', ')]] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="shrink-0 text-ink-2">{k}</dt><dd className="text-right font-semibold first-letter:uppercase">{v}</dd></div>)}
            </dl>
            {draft.days.length > view.basics.workoutDays && <p className="mt-3 text-sm text-warn">This plan has {draft.days.length} sessions, more than the {view.basics.workoutDays} days {name} asked for.</p>}
            {view.team?.mealPlan && <p className="mt-3 border-t border-line pt-3 text-sm text-ink-2">Eats {view.team.mealPlan.target.kcal.toLocaleString('en-IN')} kcal and {view.team.mealPlan.target.protein} g protein a day on {view.team.mealPlan.name}.</p>}
          </Card>
          <Balance days={draft.days} />
          {current && <Button variant="ghost" icon={Trash2} className="justify-self-start text-ink-2" onClick={() => setDialog('archive')}>End this plan</Button>}
        </div>
      </div>

      {dialog === 'exercise' && (
        <Dialog wide title={`Add to ${WEEKDAYS[weekday]}`} hint="Tap an exercise to add it. Sets and weights can be changed afterwards." onClose={() => setDialog(null)} footer={<Button onClick={() => setDialog(null)}>Done</Button>}>
          <ExerciseLibrary onPick={addExercise} pickLabel="Add" />
        </Dialog>
      )}
      {dialog === 'template' && (
        <Dialog wide title="Use a template" hint={draft.days.length ? 'It replaces what is in the builder now.' : undefined} onClose={() => setDialog(null)}>
          <ul className="grid gap-3 sm:grid-cols-2">{WORKOUT_TEMPLATES.map((t) => <li key={t.id}><button type="button" onClick={() => { setDraft({ ...workoutFromTemplate(t.id), id: draft.id, note: draft.note }); setDialog(null); toast(`${t.name} loaded`); }} className="h-full w-full rounded-2xl border border-line-2 p-4 text-left transition hover:border-ink-3 hover:bg-sunken"><span className="block font-semibold">{t.name}</span><span className="mt-0.5 block text-sm text-ink-2">{t.summary}</span><span className="mt-2 block text-sm"><span className="inline-block first-letter:uppercase">{t.level}</span>, {plural(t.days.length, 'day')} a week</span></button></li>)}</ul>
        </Dialog>
      )}
      {dialog === 'discard' && <Confirm title="Discard your changes?" confirm="Discard changes" danger onClose={() => setDialog(null)} onConfirm={() => { clear(); setTried(false); }}>{current ? `The plan goes back to version ${current.version}.` : 'The draft is removed.'}</Confirm>}
      {dialog === 'archive' && current && <Confirm title={`End ${current.name}?`} confirm="End plan" danger onClose={() => setDialog(null)} onConfirm={() => { archivePlan('workout', current.id, pro.id); clear(); go(`client-${userId}`); toast('Plan ended'); }}>Its sessions leave {name}’s schedule. Finished workouts stay in the history.</Confirm>}
    </div>
  );
}

/** Where a session of this length could go, from the times the client shares. */
function FreeTime({ view, weekday, minutes }: { view: NonNullable<ReturnType<typeof viewOf>>; weekday: number; minutes: number }) {
  const name = view.basics.name.split(' ')[0];
  if (!view.schedule) return <p className="mb-4 rounded-xl bg-canvas px-3.5 py-3 text-sm text-ink-2">{name} keeps the schedule private. Dayform still finds a free slot for each session on their side.</p>;
  const date = nextDateOn(weekday, addDays(today(), 1));
  // Sessions of the current plan count as open time, because this plan decides them.
  const free = openTimes(view.schedule.blocks(date).filter((b) => !b.id.startsWith('workout:')), 20);
  const fits = free.filter((s) => s.end - s.start >= minutes);
  return (
    <p className={cx('mb-4 flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-sm', fits.length ? 'bg-train-soft text-train-ink' : 'bg-warn-soft text-warn')}>
      <CalendarClock size={18} className="mt-px shrink-0" aria-hidden />
      <span>{fits.length ? <><strong>Free on {formatDate(date, 'medium')}:</strong> {fits.map((s) => clockRange(s.start, s.end)).join(', ')}. Room for {duration(minutes)}.</> : <><strong>No open stretch of {duration(minutes)}</strong> on {formatDate(date, 'medium')}. {name} would have to shorten or move the session.</>}</span>
    </p>
  );
}

function Row({ e, first, last, onChange, onMove, onRemove }: { e: PlanExercise; first: boolean; last: boolean; onChange: (p: Partial<PlanExercise>) => void; onMove: (by: number) => void; onRemove: () => void }) {
  const ex = EXERCISE[e.exerciseId];
  const [note, setNote] = useState(Boolean(e.note));
  const timed = ex.measure === 'time';
  const field = 'grid gap-1 text-xs text-ink-2';
  return (
    <li className="rounded-2xl border border-line-2 p-3 sm:p-4">
      <div className="flex items-start gap-2">
        <div className="flex-1 leading-tight"><p className="font-semibold">{ex.name}</p><p className="mt-0.5 text-sm text-ink-2"><span className="inline-block first-letter:uppercase">{ex.muscle}</span>, {gearLabel(ex.equipment).toLowerCase()}<span className="num">, {formatTarget(e, ex)}</span></p></div>
        <div className="-mr-2 -mt-2 flex"><IconButton icon={ArrowUp} size={17} label={`Move ${ex.name} up`} disabled={first} onClick={() => onMove(-1)} className="w-9!" /><IconButton icon={ArrowDown} size={17} label={`Move ${ex.name} down`} disabled={last} onClick={() => onMove(1)} className="w-9!" /><IconButton icon={StickyNote} size={17} label={`Note for ${ex.name}`} active={note} onClick={() => { setNote((n) => !n); if (note) onChange({ note: undefined }); }} className="w-9!" /><IconButton icon={Trash2} size={17} label={`Remove ${ex.name}`} onClick={onRemove} className="w-9!" /></div>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-3">
        <div className={field}>Sets<Stepper label={`sets of ${ex.name}`} value={e.sets} min={1} max={10} onChange={(sets) => onChange({ sets })} /></div>
        <div className={field}>{timed ? 'Time' : 'Repetitions'}<Stepper label={timed ? `time for ${ex.name}` : `repetitions of ${ex.name}`} value={e.reps} min={timed ? 10 : 1} max={timed ? 7200 : 50} step={timed ? (e.reps >= 300 ? 60 : 5) : 1} format={timed ? (n) => (n >= 300 ? `${Math.round(n / 60)} min` : `${n} s`) : undefined} onChange={(reps) => onChange({ reps })} /></div>
        {ex.measure === 'weight' && <div className={field}>Weight<Stepper label={`weight for ${ex.name}`} value={e.weightKg ?? 0} max={300} step={(e.weightKg ?? 0) >= 20 ? 2.5 : 1} format={(n) => `${n} kg`} onChange={(weightKg) => onChange({ weightKg })} /></div>}
        <div className={field}>Rest<Stepper label={`rest after ${ex.name}`} value={e.restSec} max={300} step={15} format={(n) => `${n} s`} onChange={(restSec) => onChange({ restSec })} /></div>
      </div>
      {note && <TextField id={`note-${e.id}`} className="mt-3" hideLabel label={`Note for ${ex.name}`} placeholder="Tempo, form cue or an easier option" value={e.note ?? ''} maxLength={120} onChange={(x) => onChange({ note: x.target.value || undefined })} />}
    </li>
  );
}

const PARTS: Muscle[] = ['chest', 'back', 'shoulders', 'arms', 'core', 'glutes', 'legs', 'full body'];

/** Weekly sets per body part, so gaps in a plan are easy to spot. */
function Balance({ days }: { days: WorkoutDay[] }) {
  const sets = new Map<Muscle, number>();
  for (const e of days.flatMap((d) => d.exercises)) { const m = EXERCISE[e.exerciseId].muscle; sets.set(m, (sets.get(m) ?? 0) + e.sets); }
  const max = Math.max(1, ...sets.values());
  const missing = PARTS.filter((m) => m !== 'full body' && m !== 'arms' && !sets.get(m));
  if (!sets.size) return <Card title="Balance"><p className="flex items-center gap-2 text-ink-2"><Dumbbell size={18} aria-hidden />Sets per body part show up here.</p></Card>;
  return (
    <Card title="Balance" hint="Sets each week by body part">
      <ul className="grid gap-2.5 text-sm">{PARTS.filter((m) => sets.get(m)).map((m) => <li key={m} className="grid grid-cols-[78px_1fr_24px] items-center gap-3"><span className="text-ink-2 first-letter:uppercase">{m}</span><Meter tone="train" value={sets.get(m)! / max} label={`${m}, ${sets.get(m)} sets`} /><span className="num text-right font-semibold">{sets.get(m)}</span></li>)}</ul>
      {missing.length > 0 && <p className="mt-3 text-sm text-ink-2">Nothing direct for {missing.join(', ')}.</p>}
    </Card>
  );
}
