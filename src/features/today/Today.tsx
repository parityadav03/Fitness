/** The individual's home: the day at a glance and everything to tick off. */
import {
  CalendarPlus, Check, ChevronRight, Dumbbell, Flame, Footprints, GlassWater, Minus, MoonStar, Play, Plus, Salad, Target, TriangleAlert, UserSearch, X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { go } from '../../app/router';
import { useNow } from '../../app/useNow';
import { Avatar } from '../../art/Portrait';
import { EXERCISE } from '../../data/exercises';
import { dayStats, formatGoal, GOAL_METRICS, goalProgress, goalText, streak, targetsFor } from '../../domain/analytics';
import { activeMealPlan, dayPlan, foodIn, workoutsOn } from '../../domain/calendar';
import { chosenItems, mealDay, SLOTS, sumItems, sumLogs } from '../../domain/nutrition';
import { currentBlock, nextBlock } from '../../domain/scheduler';
import { addDays, agoIn, clock, daysBetween, duration, formatDate, onDay, relativeDay, weekdayOf, WEEKDAYS_SHORT, weekOf } from '../../domain/time';
import { formatTarget, totalSets } from '../../domain/training';
import type { Block, Database, Person } from '../../domain/types';
import { addHabit, addTask, addWater, postponeTask, removeHabit, removeTask, setDone, setMetric, toggleHabit, toggleTask } from '../../store/actions/daily';
import { pendingFrom, teamOf } from '../../store/actions/team';
import { toast, useDb, useMe } from '../../store/store';
import { Badge, Button, Card, CardLink, cx, IconButton, LinkButton, Meter, Notice, PageHead, plural, thousands } from '../../ui/basics';
import { DayRibbon, Legend } from '../../ui/DayRibbon';
import { CheckBox, NumberField, TextField } from '../../ui/forms';
import { Dialog } from '../../ui/overlays';
import { AddDialog, blankForm } from '../schedule/AddDialog';
import { BlockDialog } from '../schedule/BlockDialog';
import { sourceOf } from '../schedule/proposals';
import { openPlayer } from '../workouts/session';

export function Today() {
  const me = useMe();
  const db = useDb();
  const { minute, date } = useNow();
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const plan = dayPlan(db, me.id, date);
  const trouble = plan.conflicts.length + plan.unplaced.filter((b) => b.state !== 'skipped').length;
  const hello = minute < 720 ? 'Good morning' : minute < 1020 ? 'Good afternoon' : 'Good evening';

  return (
    <div>
      <PageHead title={`${hello}, ${me.name.split(' ')[0]}`} action={<><Button variant="outline" icon={CalendarPlus} onClick={() => setAdding(true)}>Add activity</Button><LinkButton to="nutrition" variant="outline" icon={Salad}>Log food</LinkButton></>}>{formatDate(date, 'long')}</PageHead>
      <div className="grid gap-5">
        {!me.seeded && <Setup />}
        <DayPanel blocks={plan.blocks} minute={minute} onPick={(b) => setOpen(b.id)} />
        {trouble > 0 && <Notice tone="warn" icon={TriangleAlert} action={<LinkButton to="schedule" size="sm" variant="outline">Sort it out</LinkButton>}>{plural(trouble, 'item')} in your day {trouble === 1 ? 'needs' : 'need'} a new time.</Notice>}
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_350px]">
          <div className="grid gap-5"><Training onOpen={setOpen} /><Meals onOpen={setOpen} /><div className="grid items-start gap-5 md:grid-cols-2"><Tasks /><Habits /></div></div>
          <div className="grid gap-5"><Health /><Week /><Goals /><FromTeam /><ComingUp /></div>
        </div>
      </div>
      {open && <BlockDialog key={open} blockId={open} date={date} onClose={() => setOpen(null)} />}
      {adding && <AddDialog initial={blankForm(date, { start: Math.min(1320, Math.ceil((minute + 10) / 30) * 30) })} onClose={() => setAdding(false)} />}
    </div>
  );
}

/* ---------- the day ---------- */

function DayPanel({ blocks, minute, onPick }: { blocks: Block[]; minute: number; onPick: (b: Block) => void }) {
  const me = useMe();
  const db = useDb();
  const current = currentBlock(blocks, minute);
  const next = nextBlock(blocks, minute);
  return (
    <section className="rounded-3xl bg-panel p-4 text-on-panel sm:p-6" aria-label="Your day">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <p className="text-sm text-on-panel-2">{current ? `Now, until ${clock(current.end)}` : next ? `Now, until ${clock(next.start)}` : 'Now'}</p>
          <h2 className="text-[26px]">{current?.title ?? (next ? 'Free time' : 'Nothing left today')}</h2>
        </div>
        {next && (
          <button type="button" onClick={() => onPick(next)} className="flex items-center gap-4 rounded-2xl bg-panel-2 py-2.5 pl-4 pr-3 text-left transition hover:brightness-125">
            <span className="leading-tight"><span className="num block text-sm text-on-panel-2">Next at {clock(next.start)}</span><span className="block font-semibold">{next.title}</span><span className="block text-sm text-on-panel-2">{next.detail ?? sourceOf(db, next)[0].toUpperCase() + sourceOf(db, next).slice(1)}</span></span>
            <ChevronRight size={19} className="text-on-panel-2" aria-hidden />
          </button>
        )}
      </div>
      <DayRibbon className="mt-4" blocks={blocks} wake={me.wake} now={minute} onPick={onPick} />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><Legend onPanel /><a href="#schedule" className="text-sm font-semibold underline-offset-4 hover:underline">Open schedule</a></div>
    </section>
  );
}

function Training({ onOpen }: { onOpen: (id: string) => void }) {
  const me = useMe();
  const db = useDb();
  const { date } = useNow();
  const blocks = dayPlan(db, me.id, date).blocks;
  const planned = workoutsOn(db, me.id, date);
  const own = blocks.filter((b) => b.category === 'training' && b.ref?.kind === 'commitment');
  const upcoming = Array.from({ length: 7 }, (_, i) => addDays(date, i + 1)).flatMap((d) => workoutsOn(db, me.id, d).map((w) => ({ ...w, date: d })))[0];

  if (!planned.length && !own.length) {
    return (
      <Card title="Training">
        <div className="flex flex-wrap items-center gap-4">
          <span className="grid size-13 place-items-center rounded-2xl bg-train-soft text-train-ink"><Dumbbell size={24} aria-hidden /></span>
          <p className="min-w-[200px] flex-1">{upcoming ? <><span className="font-semibold">Rest day.</span> Next is {upcoming.day.title}, {onDay(upcoming.date)}.</> : <><span className="font-semibold">Nothing planned today.</span> <span className="text-ink-2">A trainer can fill this in, or log what you did yourself.</span></>}</p>
          <LinkButton to={upcoming ? 'workouts' : 'professionals'} variant="outline" icon={upcoming ? undefined : UserSearch}>{upcoming ? 'See the week' : 'Find a trainer'}</LinkButton>
        </div>
      </Card>
    );
  }
  return (
    <Card title="Training">
      <div className="grid gap-4">
        {planned.map(({ day, plan, blockId, minutes }) => {
          const block = blocks.find((b) => b.id === blockId);
          const log = db.workoutLogs.find((l) => l.userId === me.id && l.date === date && l.dayId === day.id);
          return (
            <div key={day.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h3 className="text-[23px]">{day.title}</h3><p className="num mt-0.5 text-ink-2">{block && block.state !== 'skipped' ? `${clock(block.start)}, ` : ''}{duration(minutes)}, {plural(totalSets(day), 'set')}, from {db.pros[plan.proId]?.name}</p></div>
                {block?.state === 'done' ? <Badge tone="good" icon={Check}>Done</Badge> : block?.state === 'skipped' ? <Badge tone="warn">Skipped</Badge> : <Button variant="accent" icon={Play} onClick={() => openPlayer(day.id)}>Start workout</Button>}
              </div>
              {log && log.sets.length > 0 ? (
                <p className="num mt-3 rounded-xl bg-good-soft px-3.5 py-3 text-[15px] text-good">{log.sets.length} of {log.plannedSets} sets in {duration(log.minutes)}, about {log.kcal} kcal.</p>
              ) : (
                <ul className="mt-3 grid gap-x-8 border-t border-line pt-2 sm:grid-cols-2">{day.exercises.map((e) => <li key={e.id} className="flex min-h-9 items-center justify-between gap-3 text-[15px]"><span className="truncate">{EXERCISE[e.exerciseId]?.name}</span><span className="num shrink-0 text-sm text-ink-2">{formatTarget(e, EXERCISE[e.exerciseId])}</span></li>)}</ul>
              )}
            </div>
          );
        })}
        {own.map((b) => (
          <div key={b.id} className="flex items-center gap-3">
            <CheckBox tone="train" checked={b.state === 'done'} label={`${b.title} done`} onChange={() => { setDone(me.id, date, b, b.state !== 'done'); toast(b.state === 'done' ? `${b.title} marked as not done` : `${b.title} done`); }} />
            <button type="button" onClick={() => onOpen(b.id)} className="flex-1 text-left leading-tight"><span className="block font-semibold hover:underline">{b.title}</span><span className="num text-sm text-ink-2">{clock(b.start)}, {duration(b.end - b.start)}</span></button>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Meals({ onOpen }: { onOpen: (id: string) => void }) {
  const me = useMe();
  const db = useDb();
  const { date } = useNow();
  const food = foodIn(db);
  const plan = activeMealPlan(db, me.id);
  const day = plan && mealDay(plan, date);
  const { blocks, unplaced } = dayPlan(db, me.id, date);
  return (
    <Card title="Meals" hint={plan ? `${plan.name}, from ${db.pros[plan.proId]?.name}` : 'Your usual meal times'} action={<CardLink to="nutrition">Open nutrition</CardLink>}>
      <ul className="-my-1 divide-y divide-line">
        {SLOTS.map(({ id, label }) => {
          const block = [...blocks, ...unplaced].find((b) => b.id === `meal:${id}`);
          if (!block) return null;
          const meal = day?.meals.find((m) => m.slot === id);
          const logs = db.foodLogs.filter((l) => l.userId === me.id && l.date === date && l.slot === id);
          const kcal = logs.length ? sumLogs(logs, food).kcal : meal ? sumItems(chosenItems(meal, db.swaps[me.id]?.[date]?.[id]), food).kcal : 0;
          const eaten = logs.length && !logs.some((l) => l.fromPlan) ? logs.map((l) => food(l.foodId)?.name).join(', ') : block.detail;
          return (
            <li key={id} className={cx('flex items-center gap-3 py-3', block.state === 'skipped' && 'opacity-60')}>
              <CheckBox
                tone="meal" checked={block.state === 'done'} label={`${label} eaten`}
                onChange={() => {
                  if (!meal && block.state !== 'done') return go('nutrition');
                  setDone(me.id, date, block, block.state !== 'done');
                }}
              />
              <button type="button" onClick={() => onOpen(block.id)} className="flex-1 text-left leading-snug"><span className="block font-semibold hover:underline">{label}</span><span className="line-clamp-2 block text-[15px] text-ink-2">{eaten ?? 'Nothing logged yet'}</span></button>
              <span className="num shrink-0 text-right text-sm leading-snug"><span className="block">{block.state === 'skipped' ? 'Skipped' : clock(block.start)}</span>{kcal > 0 && <span className="text-ink-2">{Math.round(kcal)} kcal</span>}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/* ---------- numbers ---------- */

function Health() {
  const me = useMe();
  const db = useDb();
  const { date } = useNow();
  const [logging, setLogging] = useState(false);
  const s = dayStats(db, me.id, date);
  const t = targetsFor(db, me.id);
  const left = t.macros.kcal - s.kcal;
  const macro = (name: string, now: number, goal: number) => (
    <li className="grid grid-cols-[62px_1fr_auto] items-center gap-3"><span className="text-ink-2">{name}</span><Meter value={now / goal} tone="meal" label={name} /><span className="num text-right">{Math.round(now)} of {goal} g</span></li>
  );
  const tile = 'rounded-xl bg-canvas p-3';
  return (
    <Card title="Today’s numbers" action={<CardLink onClick={() => setLogging(true)}>Update</CardLink>}>
      <p><span className="text-[48px] font-semibold leading-none tracking-tight">{thousands(s.kcal)}</span> <span className="text-ink-2">of {thousands(t.macros.kcal)} kcal eaten</span></p>
      <Meter className="mt-3 h-2.5!" value={s.kcal / t.macros.kcal} tone="meal" label="Calories eaten" />
      <p className="mt-2 text-sm text-ink-2">{left > 0 ? `${thousands(left)} kcal left for today` : `${thousands(-left)} kcal over today’s target`}</p>
      <ul className="mt-4 grid gap-2 text-sm">{macro('Protein', s.protein, t.macros.protein)}{macro('Carbs', s.carbs, t.macros.carbs)}{macro('Fat', s.fat, t.macros.fat)}</ul>
      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <div className={cx(tile, 'col-span-2 flex items-center gap-3')}>
          <GlassWater size={21} className="shrink-0 text-train" aria-hidden />
          <span className="flex-1 leading-tight"><span className="block text-sm text-ink-2">Water</span><span className="font-semibold">{formatGoal('water', s.water)} of {formatGoal('water', t.water)}</span></span>
          <IconButton icon={Minus} label="Remove a glass" size={17} disabled={!s.water} className="border border-line-2 bg-surface" onClick={() => addWater(me.id, date, -250)} />
          <IconButton icon={Plus} label="Add a glass, 250 ml" size={17} className="border border-line-2 bg-surface" onClick={() => addWater(me.id, date, 250)} />
        </div>
        {([[Footprints, 'Steps', thousands(s.steps), `of ${thousands(t.steps)}`], [MoonStar, 'Sleep', s.sleep ? duration(s.sleep) : 'Not logged', `goal ${duration(t.sleep)}`], [Flame, 'Burned', `${thousands(s.burned)} kcal`, 'training and steps'], [Target, 'Balance', `${s.kcal >= s.burned ? '' : '−'}${thousands(Math.abs(s.kcal - s.burned))} kcal`, 'eaten minus burned']] as const).map(([Icon, label, value, note]) => (
          <div key={label} className={tile}><p className="flex items-center gap-1.5 text-sm text-ink-2"><Icon size={16} aria-hidden />{label}</p><p className="mt-0.5 text-[17px] font-semibold leading-tight">{value}</p><p className="text-xs text-ink-2">{note}</p></div>
        ))}
      </div>
      {logging && <NumbersDialog onClose={() => setLogging(false)} />}
    </Card>
  );
}

function NumbersDialog({ onClose }: { onClose: () => void }) {
  const me = useMe();
  const db = useDb();
  const { date } = useNow();
  const m = db.metrics[me.id]?.[date];
  const [steps, setSteps] = useState<number | undefined>(m?.steps ?? 0);
  const [hours, setHours] = useState<number | undefined>(Math.floor((m?.sleep ?? 0) / 60));
  const [mins, setMins] = useState<number | undefined>((m?.sleep ?? 0) % 60);
  const [weight, setWeight] = useState<number | undefined>(m?.weight);
  const errors = {
    steps: steps === undefined || steps < 0 || steps > 100000 ? 'Enter 0 to 100,000' : undefined,
    sleep: (hours ?? 0) > 16 || (hours ?? 0) < 0 || (mins ?? 0) > 59 || (mins ?? 0) < 0 ? 'Check the hours and minutes' : undefined,
    weight: weight !== undefined && (weight < 30 || weight > 250) ? 'Enter 30 to 250 kg' : undefined,
  };
  const save = () => {
    setMetric(me.id, date, { steps: steps ?? 0, sleep: (hours ?? 0) * 60 + (mins ?? 0), ...(weight ? { weight } : {}) });
    toast('Numbers updated');
    onClose();
  };
  return (
    <Dialog title="Update today’s numbers" hint="Typed in by hand for now. Watch and phone sync is coming soon." onClose={onClose} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button icon={Check} disabled={Object.values(errors).some(Boolean)} onClick={save}>Save</Button></>}>
      <div className="grid gap-4">
        <NumberField id="n-steps" label="Steps" value={steps} onValue={setSteps} error={errors.steps} />
        <div className="grid grid-cols-2 gap-3"><NumberField id="n-hours" label="Sleep, hours" value={hours} onValue={setHours} error={errors.sleep} /><NumberField id="n-mins" label="Minutes" value={mins} onValue={setMins} /></div>
        <NumberField id="n-weight" label="Weight this morning" suffix="kg" step={0.1} value={weight} onValue={setWeight} error={errors.weight} placeholder={String(me.weightKg)} />
      </div>
    </Dialog>
  );
}

function Week() {
  const me = useMe();
  const db = useDb();
  const { date } = useNow();
  const days = weekOf(date).map((d) => ({ d, s: dayStats(db, me.id, d) }));
  const past = days.filter((x) => x.d <= date);
  const planned = days.reduce((n, x) => n + x.s.planned, 0);
  const done = days.reduce((n, x) => n + x.s.done, 0);
  return (
    <Card title="This week" action={<CardLink to="progress">See progress</CardLink>}>
      <p className="text-[15px]"><strong>{done} of {Math.max(planned, done)}</strong> workouts done. {past.length > 1 && <span className="text-ink-2">Bars show how many of your five daily targets you met.</span>}</p>
      <div className="mt-4 grid grid-cols-7 items-end gap-1.5" role="img" aria-label={`Daily targets met: ${past.map((x) => `${WEEKDAYS_SHORT[weekdayOf(x.d)]} ${Math.round(x.s.goals * 5)} of 5`).join(', ')}`}>
        {days.map(({ d, s }) => (
          <div key={d} title={d <= date ? `${formatDate(d)}: ${Math.round(s.goals * 5)} of 5 targets${s.done ? `, ${plural(s.done, 'workout')}` : ''}` : formatDate(d)} className="grid justify-items-center gap-1.5 text-xs">
            <span className={cx('grid size-5 place-items-center rounded-full', s.done ? 'bg-train text-surface' : s.planned ? 'border-2 border-train-soft' : '')}>{s.done > 0 && <Check size={12} strokeWidth={3} aria-hidden />}</span>
            <span className="flex h-16 w-full items-end justify-center border-b border-line-2"><span className={cx('w-5 rounded-t-[4px]', d === date ? 'bg-brand' : 'bg-line-2')} style={{ height: d <= date ? `${Math.max(3, s.goals * 100)}%` : 0 }} /></span>
            <span className={d === date ? 'font-bold' : 'text-ink-2'}>{WEEKDAYS_SHORT[weekdayOf(d)]}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-2"><span className="grid size-4 place-items-center rounded-full bg-train text-surface"><Check size={10} strokeWidth={3} aria-hidden /></span>Workout done</p>
    </Card>
  );
}

function Goals() {
  const me = useMe();
  const db = useDb();
  const goals = db.goals.filter((g) => g.userId === me.id);
  return (
    <Card title="Goals" action={<CardLink to="progress">Edit</CardLink>}>
      {goals.length ? (
        <ul className="grid gap-4">
          {goals.map((g) => {
            const p = goalProgress(db, g);
            return <li key={g.id}><div className="mb-1.5 flex flex-wrap justify-between gap-x-3 text-[15px]"><span className="font-semibold">{GOAL_METRICS[g.metric].label}</span><span className="num text-sm text-ink-2">{goalText(g, p.current)}</span></div><Meter value={p.pct} label={GOAL_METRICS[g.metric].label} /></li>;
          })}
        </ul>
      ) : <p className="text-ink-2">Set a goal in Progress and follow it here.</p>}
    </Card>
  );
}

/* ---------- people ---------- */

function FromTeam() {
  const me = useMe();
  const db = useDb();
  const notes = db.feedback.filter((f) => f.userId === me.id).sort((a, b) => b.at - a.at).slice(0, 2);
  const team = teamOf(db, me.id);
  const waiting = pendingFrom(db, me.id);
  if (!team.length && !waiting.length) {
    return (
      <Card title="Your team">
        <p className="text-ink-2">Add a trainer or nutritionist and their plans will land in your day.</p>
        <LinkButton to="professionals" className="mt-4" icon={UserSearch}>Find professionals</LinkButton>
      </Card>
    );
  }
  return (
    <Card title="From your team" action={<CardLink to="team">My team</CardLink>}>
      <ul className="grid gap-4">
        {notes.map((f) => {
          const pro = db.pros[f.proId];
          return <li key={f.id} className="flex gap-3">{pro && <Avatar person={pro} size={40} />}<div className="flex-1"><p className="text-sm"><strong>{pro?.name}</strong> <span className="text-ink-2">{agoIn(f.at)}</span></p><p className="mt-0.5 text-[15px] leading-snug">{f.text}</p></div></li>;
        })}
        {waiting.map((c) => <li key={c.id} className="flex items-center gap-3">{db.pros[c.proId] && <Avatar person={db.pros[c.proId]} size={40} />}<p className="flex-1 text-[15px] leading-snug"><strong>{db.pros[c.proId]?.name}</strong> has not replied to your request yet.</p></li>)}
        {!notes.length && !waiting.length && <li className="text-ink-2">No feedback yet. It appears here after your first sessions.</li>}
      </ul>
    </Card>
  );
}

function ComingUp() {
  const me = useMe();
  const db = useDb();
  const { date } = useNow();
  const items = Array.from({ length: 6 }, (_, i) => addDays(date, i + 1))
    .flatMap((d) => dayPlan(db, me.id, d).blocks.filter((b) => b.state !== 'skipped' && (b.category === 'training' || (b.source === 'self' && b.category !== 'meal' && !(b.recurring && b.category !== 'personal') && b.fixed))).map((b) => ({ b, d })))
    .slice(0, 4);
  if (!items.length) return null;
  return (
    <Card title="Coming up">
      <ul className="grid gap-3">{items.map(({ b, d }) => <li key={d + b.id} className="flex justify-between gap-3 text-[15px]"><span className="font-semibold">{b.title}</span><span className="num shrink-0 text-sm text-ink-2">{relativeDay(d).split(',')[0]}, {clock(b.start)}</span></li>)}</ul>
    </Card>
  );
}

/* ---------- tasks and habits ---------- */

function Tasks() {
  const me = useMe();
  const db = useDb();
  const { date } = useNow();
  const [text, setText] = useState('');
  const mine = db.tasks.filter((t) => t.userId === me.id && (!t.done || t.due >= date)).sort((a, b) => Number(a.done) - Number(b.done) || a.due.localeCompare(b.due));
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 2) return;
    addTask(me.id, text, date);
    setText('');
  };
  return (
    <Card title="Tasks" hint={plural(mine.filter((t) => !t.done).length, 'open task')}>
      <ul className="grid gap-0.5">
        {mine.map((t) => {
          const late = !t.done && t.due < date;
          return (
            <li key={t.id} className="group flex min-h-11 items-center gap-2.5">
              <CheckBox checked={t.done} label={t.title} onChange={() => toggleTask(t.id)} />
              <span className={cx('flex-1 text-[15px] leading-snug', t.done && 'text-ink-3 line-through')}>{t.title}{!t.done && t.due !== date && <span className={cx('block text-sm', late ? 'text-warn' : 'text-ink-2')}>{late ? `${plural(daysBetween(t.due, date), 'day')} late` : relativeDay(t.due)}</span>}</span>
              {!t.done && t.due <= date && <Button size="sm" variant="ghost" className="text-ink-2" onClick={() => { postponeTask(t.id); toast('Moved to tomorrow'); }}>Tomorrow</Button>}
              {(t.done || t.due > date) && <IconButton icon={X} size={16} label={`Remove ${t.title}`} onClick={() => removeTask(t.id)} />}
            </li>
          );
        })}
      </ul>
      <form onSubmit={add} className="mt-2 flex gap-2"><TextField id="new-task" hideLabel label="New task" placeholder="Add a task" className="flex-1" value={text} maxLength={80} onChange={(e) => setText(e.target.value)} /><IconButton icon={Plus} label="Add task" type="submit" className="h-12 border border-line-2" /></form>
    </Card>
  );
}

function Habits() {
  const me = useMe();
  const db = useDb();
  const { date } = useNow();
  const [text, setText] = useState('');
  const [editing, setEditing] = useState(false);
  const mine = db.habits.filter((h) => h.userId === me.id);
  const week = Array.from({ length: 7 }, (_, i) => addDays(date, i - 6));
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 2) return;
    addHabit(me.id, text);
    setText('');
  };
  return (
    <Card title="Habits" hint="Last seven days" action={mine.length > 0 && <CardLink onClick={() => setEditing(!editing)}>{editing ? 'Done' : 'Edit'}</CardLink>}>
      <ul className="grid gap-1.5">
        {mine.map((h) => {
          const n = streak(h, date);
          const on = h.done.includes(date);
          return (
            <li key={h.id} className="flex min-h-11 items-center gap-2.5">
              <CheckBox checked={on} label={`${h.title} today`} onChange={() => toggleHabit(h.id, date)} />
              <div className="flex-1"><p className="text-[15px] leading-snug">{h.title}</p><p className="mt-1 flex items-center gap-1" aria-label={`${week.filter((d) => h.done.includes(d)).length} of the last 7 days`}>{week.map((d) => <span key={d} title={formatDate(d)} className={cx('h-2 w-4 rounded-full', h.done.includes(d) ? 'bg-good' : 'bg-line')} />)}</p></div>
              {editing ? <IconButton icon={X} size={16} label={`Remove ${h.title}`} onClick={() => removeHabit(h.id)} /> : n > 0 && <span className="num flex items-center gap-1 text-sm font-semibold"><Flame size={15} className="text-brand" aria-hidden />{plural(n, 'day')}</span>}
            </li>
          );
        })}
        {!mine.length && <li className="text-ink-2">Pick one small thing to repeat every day.</li>}
      </ul>
      <form onSubmit={add} className="mt-2 flex gap-2"><TextField id="new-habit" hideLabel label="New habit" placeholder="Add a habit" className="flex-1" value={text} maxLength={60} onChange={(e) => setText(e.target.value)} /><IconButton icon={Plus} label="Add habit" type="submit" className="h-12 border border-line-2" /></form>
    </Card>
  );
}

/* ---------- first days of a new account ---------- */

export function setupSteps(db: Database, me: Person): { label: string; done: boolean; to: string }[] {
  const links = Object.values(db.connections).filter((c) => c.userId === me.id && (c.status === 'active' || c.status === 'pending'));
  return [
    { label: 'Enter your routine', done: true, to: 'profile' },
    { label: 'Contact a trainer', done: links.some((c) => c.kind === 'trainer'), to: 'professionals' },
    { label: 'Contact a nutritionist', done: links.some((c) => c.kind === 'nutritionist'), to: 'professionals' },
    { label: 'Log a meal', done: db.foodLogs.some((l) => l.userId === me.id), to: 'nutrition' },
    { label: 'Take your first measurements', done: db.measurements.some((m) => m.userId === me.id), to: 'progress' },
  ];
}

function Setup() {
  const me = useMe();
  const steps = setupSteps(useDb(), me);
  const done = steps.filter((s) => s.done).length;
  if (done === steps.length) return null;
  return (
    <Card title="Set up your account" hint={`${done} of ${steps.length} done`}>
      <Meter value={done / steps.length} label="Account set up" />
      <ul className="mt-4 flex flex-wrap gap-2">
        {steps.map((s) => s.done ? <li key={s.label} className="flex h-10 items-center gap-1.5 rounded-xl bg-good-soft px-3 text-sm font-semibold text-good"><Check size={16} aria-hidden />{s.label}</li> : <li key={s.label}><LinkButton to={s.to} variant="outline" size="sm" className="h-10!" iconEnd={ChevronRight}>{s.label}</LinkButton></li>)}
      </ul>
    </Card>
  );
}
