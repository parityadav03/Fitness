/**
 * One client, as this professional is allowed to see them. Everything about the
 * client comes from `summariseClient`, which reads through the privacy rules.
 */
import { ArrowLeft, Check, Eye, EyeOff, MessageSquareText, PenLine, Send, TriangleAlert, UserRoundX, UsersRound, UserX } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { switchTo } from '../../app/DemoBar';
import { go } from '../../app/router';
import { useNow } from '../../app/useNow';
import { Avatar } from '../../art/Portrait';
import { EXERCISE } from '../../data/exercises';
import { ACCESS_ITEMS, type ClientView } from '../../domain/access';
import { formatGoal, GOAL_METRICS } from '../../domain/analytics';
import { foodIn } from '../../domain/calendar';
import { mealsFollowed, openTimes, sessionsFollowed, summariseClient, type ClientSummary } from '../../domain/clients';
import { aimLabel } from '../../domain/match';
import { ACTIVITY, allergenLabel, defaultActivity, describeItems, dietLabel, restingEnergy, SLOTS, sumItems, sumLogs } from '../../domain/nutrition';
import { WINDOWS } from '../../domain/scheduler';
import { addDays, agoIn, clockRange, duration, formatDate, keyOf, listWeekdays, startOfWeek, weekdayOf, WEEKDAYS_SHORT } from '../../domain/time';
import { formatRecord, personalRecords } from '../../domain/training';
import type { MealPlan, WorkoutPlan } from '../../domain/types';
import { addTeamNote, endConnection, saveAssessment } from '../../store/actions/team';
import { toast, useDb, usePro } from '../../store/store';
import { Badge, Button, capital, Card, CardLink, Empty, LinkButton, Meter, Notice, plural, thousands } from '../../ui/basics';
import { Chart } from '../../ui/charts';
import { DayRibbon, RibbonHours } from '../../ui/DayRibbon';
import { NumberField, SelectField, TextArea, TextField } from '../../ui/forms';
import { Confirm, Dialog } from '../../ui/overlays';
import { gearLabel } from '../workouts/Workouts';
import { openBuilder } from './drafts';
import { FeedbackDialog, occupationText } from './shared';

const firstName = (v: ClientView) => v.basics.name.split(' ')[0];

export function Client({ id }: { id: string }) {
  const pro = usePro();
  const db = useDb();
  const [dialog, setDialog] = useState<'feedback' | 'end' | null>(null);
  const client = useMemo(() => summariseClient(db, pro.id, id), [db, pro.id, id]);
  if (!client) {
    return <Empty icon={UserX} title="This person is not on your client list" action={<LinkButton to="clients">See my clients</LinkButton>}>They may have ended the connection. What they shared is no longer visible to you.</Empty>;
  }
  const { view, plan } = client;
  const b = view.basics;
  const name = firstName(view);
  const hidden = [...(view.schedule ? [] : ['schedule']), ...ACCESS_ITEMS.filter((i) => i.key !== 'coordinate' && !view.connection.access[i.key]).map((i) => i.label.toLowerCase())];

  return (
    <div>
      <a href="#clients" className="mb-3 inline-flex h-10 items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink"><ArrowLeft size={17} aria-hidden />Clients</a>
      <section className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-4">
        <Avatar person={b} size={92} />
        <div className="min-w-[230px] flex-1">
          <h1 className="text-[30px] sm:text-[34px]">{b.name}</h1>
          <p className="text-ink-2">{occupationText(b)}</p>
          <p className="mt-2 flex flex-wrap gap-1.5">{b.aims.map((a) => <Badge key={a} tone="brand">{aimLabel(a)}</Badge>)}<Badge>{capital(b.level)}</Badge></p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button icon={PenLine} onClick={() => openBuilder(pro.role, pro.id, id)}>{plan ? 'Edit plan' : 'Write a plan'}</Button>
          <Button variant="outline" icon={MessageSquareText} onClick={() => setDialog('feedback')}>Send feedback</Button>
          <Button variant="outline" icon={Eye} onClick={() => switchTo(id)}>See {name}’s side</Button>
        </div>
      </section>
      {hidden.length > 0 && <Notice tone="plain" icon={EyeOff} className="mb-5"><strong>Not shared with you:</strong> {hidden.join(', ')}. {name} can change this in My team.</Notice>}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid gap-5">
          {pro.role === 'trainer' ? <TrainingPlan plan={plan as WorkoutPlan | undefined} name={name} onWrite={() => openBuilder('trainer', pro.id, id)} /> : <FoodPlan plan={plan as MealPlan | undefined} name={name} onWrite={() => openBuilder('nutritionist', pro.id, id)} />}
          {pro.role === 'trainer' ? <TrainingProgress client={client} /> : <FoodProgress client={client} />}
          <Week view={view} />
          <Body view={view} />
        </div>
        <div className="grid gap-5">
          {pro.role === 'nutritionist' && <><Diet view={view} /><Assessment view={view} /></>}
          <About view={view} />
          <Coordination view={view} />
          <FeedbackLog view={view} onWrite={() => setDialog('feedback')} />
          <Button variant="ghost" icon={UserRoundX} className="justify-self-start text-ink-2" onClick={() => setDialog('end')}>End this connection</Button>
        </div>
      </div>
      {dialog === 'feedback' && <FeedbackDialog client={b} onClose={() => setDialog(null)} />}
      {dialog === 'end' && (
        <Confirm title={`Stop working with ${b.name}?`} confirm="End connection" danger onClose={() => setDialog(null)} onConfirm={() => { endConnection(view.connection.id, pro.id); go('clients'); toast(`${b.name} is no longer your client`); }}>
          You lose access to what they share{plan ? `, and ${plan.name} leaves their schedule` : ''}. They are told straight away.
        </Confirm>
      )}
    </div>
  );
}

/* ---------- plans ---------- */

const PlanMissing = ({ name, onWrite, to }: { name: string; onWrite: () => void; to: string }) => (
  <Empty icon={PenLine} title={`${name} has no plan from you yet`} action={<><Button onClick={onWrite}>Write a plan</Button><LinkButton to="library" variant="outline">Browse templates</LinkButton></>}>It lands in {name}’s {to} as soon as you assign it.</Empty>
);

function TrainingPlan({ plan, name, onWrite }: { plan?: WorkoutPlan; name: string; onWrite: () => void }) {
  if (!plan) return <PlanMissing name={name} onWrite={onWrite} to="schedule, around work and meals," />;
  return (
    <Card title={plan.name} hint={`Version ${plan.version}, changed ${agoIn(plan.updatedAt)}. Runs to ${formatDate(addDays(plan.startDate, plan.weeks * 7 - 1), 'day')}.`} action={<CardLink onClick={onWrite}>Edit</CardLink>}>
      <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
        {[...plan.days].sort((a, b) => ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7)).map((d) => (
          <li key={d.id} className="flex gap-3"><span className="w-10 shrink-0 font-semibold">{WEEKDAYS_SHORT[d.weekday]}</span><span className="leading-snug"><span className="block font-semibold">{d.title}</span><span className="text-sm text-ink-2">{d.exercises.map((e) => EXERCISE[e.exerciseId]?.name).join(', ')}</span></span></li>
        ))}
      </ul>
      {plan.note && <p className="mt-4 rounded-xl bg-train-soft px-3.5 py-3 text-[15px] text-train-ink">{plan.note}</p>}
    </Card>
  );
}

function FoodPlan({ plan, name, onWrite }: { plan?: MealPlan; name: string; onWrite: () => void }) {
  const food = foodIn(useDb());
  if (!plan) return <PlanMissing name={name} onWrite={onWrite} to="schedule, beside work and training," />;
  return (
    <Card title={plan.name} hint={`Version ${plan.version}, changed ${agoIn(plan.updatedAt)}. ${thousands(plan.target.kcal)} kcal and ${plan.target.protein} g protein a day.`} action={<CardLink onClick={onWrite}>Edit</CardLink>}>
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {plan.days.map((d) => (
          <div key={d.id}>
            <h3 className="font-sans text-[15px] font-semibold">{d.label} <span className="font-normal text-ink-2">{listWeekdays(d.weekdays)}, {thousands(sumItems(d.meals.flatMap((m) => m.items), food).kcal)} kcal</span></h3>
            <ul className="mt-1.5 grid gap-1 text-[15px]">{d.meals.filter((m) => m.items.length).map((m) => <li key={m.slot} className="leading-snug"><span className="text-ink-2">{SLOTS.find((s) => s.id === m.slot)!.label}:</span> {describeItems(m.items, food)}</li>)}</ul>
          </div>
        ))}
      </div>
      {plan.note && <p className="mt-4 rounded-xl bg-meal-soft px-3.5 py-3 text-[15px] text-meal-ink">{plan.note}</p>}
    </Card>
  );
}

/* ---------- progress ---------- */

const NotShared = ({ what, name }: { what: string; name: string }) => (
  <Card title={what}><p className="flex items-center gap-2 text-ink-2"><EyeOff size={18} aria-hidden />{name} has not shared this with you.</p></Card>
);

function TrainingProgress({ client }: { client: ClientSummary }) {
  const { view } = client;
  const plan = client.plan as WorkoutPlan | undefined;
  const { date } = useNow();
  const [open, setOpen] = useState(4);
  if (!view.workouts) return <NotShared what="Completed workouts" name={firstName(view)} />;
  const logs = [...view.workouts.logs].sort((a, b) => b.at - a.at);
  const records = personalRecords(view.workouts.logs, EXERCISE).slice(0, 4);
  const weeks = Array.from({ length: 6 }, (_, i) => addDays(startOfWeek(date), (i - 5) * 7)).map((monday) => ({ monday, f: sessionsFollowed(view, plan, monday, addDays(monday, 6) < date ? addDays(monday, 6) : date) }));
  return (
    <>
      {plan && client.month && client.month.planned > 0 && (
        <Chart
          title="Sessions each week" hint={`${client.month.done} of ${client.month.planned} planned sessions finished in the last four weeks`} type="bar" unit={1} format={(n) => String(Math.round(n))} height={200}
          points={weeks.map(({ monday, f }) => ({ key: monday, label: formatDate(monday, 'short'), title: `Week of ${formatDate(monday, 'short')}`, values: [f?.planned ?? 0, f?.done ?? 0] }))}
          series={[{ label: 'Planned', color: 'var(--line-2)' }, { label: 'Finished', color: 'var(--train)' }]}
        />
      )}
      <Card title="Finished workouts">
        {!logs.length ? <p className="text-ink-2">Nothing finished yet.</p> : (
          <ul className="-my-1 divide-y divide-line">
            {logs.slice(0, open).map((l) => (
              <li key={l.id}>
                <details className="group">
                  <summary className="flex min-h-14 list-none flex-wrap items-center gap-x-4 gap-y-0.5 py-2 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-[180px] flex-1 leading-tight"><span className="block font-semibold group-open:underline">{l.title}</span><span className="text-sm text-ink-2">{formatDate(l.date)}</span></span>
                    <span className="num text-sm text-ink-2">{[duration(l.minutes), l.plannedSets && `${l.sets.length} of ${l.plannedSets} sets`, l.effort && `effort ${l.effort}/10`].filter(Boolean).join(', ')}</span>
                  </summary>
                  <div className="pb-3 text-[15px]">
                    {l.sets.length > 0 ? <ul className="grid gap-1.5 rounded-xl bg-canvas p-3.5">{[...new Set(l.sets.map((s) => s.exerciseId))].map((x) => <li key={x} className="flex flex-wrap justify-between gap-x-4"><span>{EXERCISE[x]?.name}</span><span className="num text-ink-2">{l.sets.filter((s) => s.exerciseId === x).map((s) => (s.weightKg ? `${s.reps} × ${s.weightKg} kg` : EXERCISE[x]?.measure === 'time' ? `${s.reps} s` : `${s.reps}`)).join(', ')}</span></li>)}</ul> : <p className="text-ink-2">Logged without sets.</p>}
                    {l.note && <p className="mt-2">“{l.note}”</p>}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
        {logs.length > open && <Button size="sm" variant="outline" className="mt-3" onClick={() => setOpen((n) => n + 6)}>Show more</Button>}
      </Card>
      {records.length > 0 && (
        <Card title="Best sets">
          <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">{records.map((r) => <li key={r.exerciseId} className="flex items-baseline justify-between gap-3"><span className="leading-snug">{EXERCISE[r.exerciseId]?.name}<span className="block text-sm text-ink-2">{gearLabel(EXERCISE[r.exerciseId].equipment)}, {formatDate(r.date, 'short')}</span></span><strong className="num shrink-0">{formatRecord(r, EXERCISE[r.exerciseId])}</strong></li>)}</ul>
        </Card>
      )}
    </>
  );
}

function FoodProgress({ client }: { client: ClientSummary }) {
  const { view } = client;
  const plan = client.plan as MealPlan | undefined;
  const { date } = useNow();
  const food = foodIn(useDb());
  if (!view.nutrition) return <NotShared what="Food log" name={firstName(view)} />;
  const { logs, water } = view.nutrition;
  const days = Array.from({ length: 14 }, (_, i) => addDays(date, i - 14)).map((d) => ({ d, eaten: sumLogs(logs.filter((l) => l.date === d), food) }));
  const logged = days.filter((x) => x.eaten.kcal > 0);
  const mean = (pick: (x: (typeof days)[number]) => number) => (logged.length ? logged.reduce((n, x) => n + pick(x), 0) / logged.length : 0);
  const week = days.slice(-7).map((x) => water(x.d));
  const bySlot = plan ? SLOTS.map((s) => {
    const only = { ...plan, days: plan.days.map((x) => ({ ...x, meals: x.meals.filter((m) => m.slot === s.id) })) };
    return { ...s, f: mealsFollowed({ ...view, nutrition: { logs: logs.filter((l) => l.slot === s.id), water } }, only, addDays(date, -21), addDays(date, -1)) };
  }).filter((x) => x.f && x.f.planned > 0) : [];
  return (
    <>
      <Chart
        title="Calories, last 14 days" hint={logged.length ? `${thousands(mean((x) => x.eaten.kcal))} kcal and ${Math.round(mean((x) => x.eaten.protein))} g protein on an average day, ${(week.reduce((a, c) => a + c, 0) / 7000).toFixed(1)} L water` : undefined} type="bar" height={210}
        points={days.map(({ d, eaten }) => ({ key: d, label: `${WEEKDAYS_SHORT[weekdayOf(d)]}`, title: formatDate(d), values: [eaten.kcal || null] }))} series={[{ label: 'Eaten', color: 'var(--meal)' }]}
        format={(n) => `${thousands(n)} kcal`} tick={thousands} target={plan && { value: plan.target.kcal, label: 'Target' }}
      />
      {bySlot.length > 0 && (
        <Card title="Which meals follow the plan" hint="Last three weeks. The lowest one is the place to start.">
          <ul className="grid gap-x-10 gap-y-4 sm:grid-cols-2">{bySlot.map((x) => <li key={x.id}><p className="mb-1.5 flex justify-between"><span className="font-semibold">{x.label}</span><span className="num text-sm text-ink-2">{x.f!.done} of {x.f!.planned}</span></p><Meter tone="meal" value={x.f!.rate} label={`${x.label} followed`} /></li>)}</ul>
        </Card>
      )}
    </>
  );
}

function Body({ view }: { view: ClientView }) {
  const { date } = useNow();
  if (!view.body && !view.sleep) return null;
  const list = [...(view.body?.measurements ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const goal = view.goals.find((g) => g.metric === 'weight')?.target;
  const recent = view.sleep ? Array.from({ length: 7 }, (_, i) => view.sleep!.metrics[addDays(date, i - 7)]).filter(Boolean) : [];
  const avg = (pick: (m: (typeof recent)[number]) => number) => (recent.length ? recent.reduce((n, m) => n + pick(m), 0) / recent.length : 0);
  const latest = list[list.length - 1];
  return (
    <>
      {view.body && list.length > 0 && (
        <Chart title="Weight" hint={latest.waistCm ? `Waist ${latest.waistCm} cm, chest ${latest.chestCm} cm, hip ${latest.hipCm} cm on ${formatDate(latest.date, 'short')}` : undefined} type="line" height={190} format={(n) => `${n.toFixed(1)} kg`} tick={(n) => String(n)}
          points={list.map((m) => ({ key: m.date, label: formatDate(m.date, 'short'), title: formatDate(m.date, 'day'), values: [m.weightKg] }))} series={[{ label: 'Weight', color: 'var(--brand)' }]} target={goal ? { value: goal, label: 'Goal' } : undefined} />
      )}
      {recent.length > 0 && <Card title="Rest and movement" hint="Average of the last seven days"><dl className="grid grid-cols-2 gap-4"><div><dt className="text-sm text-ink-2">Sleep</dt><dd className="text-[22px] font-semibold">{duration(avg((m) => m.sleep))}</dd></div><div><dt className="text-sm text-ink-2">Steps</dt><dd className="text-[22px] font-semibold">{thousands(avg((m) => m.steps))}</dd></div></dl></Card>}
    </>
  );
}

/** Seven days of shared time, so a session or a meal can be planned where it fits. */
function Week({ view }: { view: ClientView }) {
  const { date, minute } = useNow();
  if (!view.schedule) return null;
  const { blocks, detail } = view.schedule;
  return (
    <Card title={`${firstName(view)}’s next seven days`} hint={detail === 'busy' ? 'Grey is busy. Titles stay private.' : 'Shared with titles and times'}>
      <div className="pl-[52px]"><RibbonHours wake={320} /></div>
      <ul className="grid gap-1.5">{Array.from({ length: 7 }, (_, i) => addDays(date, i)).map((d, i) => <li key={d} className="flex items-center gap-3"><span className="w-10 shrink-0 text-sm font-semibold">{i ? WEEKDAYS_SHORT[weekdayOf(d)] : 'Today'}</span><DayRibbon compact onPanel={false} wake={320} now={i ? undefined : minute} blocks={blocks(d)} className="flex-1" /></li>)}</ul>
      <p className="mt-3 text-sm text-ink-2"><strong className="text-ink">Open tomorrow:</strong> {openTimes(blocks(addDays(date, 1)), 45).map((s) => clockRange(s.start, s.end)).join(', ') || 'no stretch of 45 minutes'}</p>
    </Card>
  );
}

/* ---------- side column ---------- */

function About({ view }: { view: ClientView }) {
  const b = view.basics;
  const rows: [string, string][] = [
    ['Trains best', b.windows.map((w) => WINDOWS[w].label.toLowerCase()).join(', ')],
    ['Session length', duration(b.workoutMin)],
    ['Days a week', String(b.workoutDays)],
    ['Speaks', b.languages.join(', ')],
    ['Wants', b.coaching === 'either' ? 'online or in person' : b.coaching === 'online' ? 'online coaching' : 'in-person coaching'],
  ];
  return (
    <Card title="About">
      <dl className="grid gap-2 text-[15px]">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="shrink-0 text-ink-2">{k}</dt><dd className="text-right font-semibold first-letter:uppercase">{v}</dd></div>)}</dl>
      {view.goals.length > 0 && <div className="mt-4 border-t border-line pt-3"><h3 className="mb-1.5 font-sans text-sm font-semibold">Personal goals</h3><ul className="grid gap-1 text-[15px]">{view.goals.map((g) => <li key={g.id} className="flex justify-between gap-3"><span className="text-ink-2">{GOAL_METRICS[g.metric].label}</span><span className="num font-semibold">{formatGoal(g.metric, g.target)}</span></li>)}</ul></div>}
      {view.connection.message && <p className="mt-4 border-t border-line pt-3 text-[15px]">“{view.connection.message}”</p>}
    </Card>
  );
}

function Diet({ view }: { view: ClientView }) {
  if (!view.diet) return <NotShared what="Diet and allergies" name={firstName(view)} />;
  const { diet, allergies, foodBudget } = view.diet;
  return (
    <Card title="Diet and allergies">
      <p className="text-lg font-semibold">{dietLabel(diet)}</p>
      {allergies.length ? <p className="mt-3 flex items-start gap-2 rounded-xl bg-bad-soft px-3.5 py-3 font-semibold text-bad"><TriangleAlert size={19} className="mt-px shrink-0" aria-hidden />Avoids {allergies.map((a) => allergenLabel(a).toLowerCase()).join(', ')}</p> : <p className="mt-1 text-ink-2">No allergies listed</p>}
      <p className="mt-3 text-[15px]"><span className="text-ink-2">Food budget:</span> <strong className="num">₹{foodBudget}</strong> a day</p>
    </Card>
  );
}

/** Energy needs worked out from shared measurements, then adjusted by the nutritionist. */
function Assessment({ view }: { view: ClientView }) {
  const [editing, setEditing] = useState(false);
  const a = view.connection.assessment;
  return (
    <Card title="Dietary assessment" action={a && <CardLink onClick={() => setEditing(true)}>Edit</CardLink>}>
      {a ? (
        <>
          <p><span className="text-[28px] font-semibold leading-none">{thousands(a.kcal)}</span> <span className="text-ink-2">kcal a day</span></p>
          <p className="mt-1 text-sm text-ink-2">{ACTIVITY.find((x) => x.value === a.activity)?.label}</p>
          {a.notes && <p className="mt-3 text-[15px]">{a.notes}</p>}
          <p className="mt-3 text-sm text-ink-2">Saved {agoIn(a.updatedAt)}. Only you can see it.</p>
        </>
      ) : <><p className="text-ink-2">Work out a daily energy target before writing the plan.</p><Button variant="outline" className="mt-4" onClick={() => setEditing(true)}>Start assessment</Button></>}
      {editing && <AssessmentDialog view={view} onClose={() => setEditing(false)} />}
    </Card>
  );
}

function AssessmentDialog({ view, onClose }: { view: ClientView; onClose: () => void }) {
  const old = view.connection.assessment;
  const [activity, setActivity] = useState(old?.activity ?? defaultActivity(view.basics));
  const rest = view.body ? restingEnergy({ ...view.body, age: view.basics.age, gender: view.basics.gender }) : undefined;
  const shift = view.basics.aims.includes('lose-weight') ? -0.18 : view.basics.aims.includes('build-muscle') ? 0.1 : 0;
  const suggest = (x: number) => (rest ? Math.round(Math.max(1200, rest, rest * x * (1 + shift)) / 10) * 10 : undefined);
  const [kcal, setKcal] = useState<number | undefined>(old?.kcal ?? suggest(activity));
  const [notes, setNotes] = useState(old?.notes ?? '');
  const bad = !kcal || kcal < 1000 || kcal > 5000 ? 'Enter 1,000 to 5,000 kcal' : rest && kcal < rest ? `Below resting needs of about ${thousands(rest)} kcal` : undefined;
  return (
    <Dialog title="Dietary assessment" hint="General guidance for a healthy adult, not a medical diagnosis" onClose={onClose} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button icon={Check} disabled={Boolean(bad)} onClick={() => { saveAssessment(view.connection.id, { activity, kcal: kcal!, notes: notes.trim() }); toast('Assessment saved'); onClose(); }}>Save assessment</Button></>}>
      <div className="grid gap-4">
        {rest ? <p className="rounded-xl bg-canvas p-3.5 text-[15px]">Resting needs are about <strong className="num">{thousands(rest)} kcal</strong>, from {view.body!.weightKg} kg, {view.body!.heightCm} cm and age {view.basics.age}.</p> : <p className="rounded-xl bg-warn-soft p-3.5 text-[15px] text-warn">{firstName(view)} has not shared measurements, so set the target yourself.</p>}
        <SelectField id="as-activity" label="Activity" value={activity} options={ACTIVITY.map((x) => ({ value: x.value, label: x.label }))} onChange={(e) => { const x = Number(e.target.value); setActivity(x); if (rest) setKcal(suggest(x)); }} />
        <NumberField id="as-kcal" label="Daily energy target" suffix="kcal" value={kcal} onValue={setKcal} error={bad} hint={rest ? `Suggested for this goal: ${thousands(suggest(activity)!)} kcal` : undefined} />
        <TextArea id="as-notes" label="Notes" optional maxLength={400} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Eating pattern, weekends, travel, cooking at home" />
      </div>
    </Dialog>
  );
}

function Coordination({ view }: { view: ClientView }) {
  const pro = usePro();
  const db = useDb();
  const food = foodIn(db);
  const [text, setText] = useState('');
  const name = firstName(view);
  if (!view.team) {
    return <Card title="Their other professionals"><p className="flex items-start gap-2 text-ink-2"><UsersRound size={18} className="mt-1 shrink-0" aria-hidden />{view.connection.access.coordinate ? `${name} has no one else on the team who can coordinate yet.` : `${name} has not allowed professionals to work together.`}</p></Card>;
  }
  const { pros, workoutPlan, mealPlan, notes } = view.team;
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 3) return;
    addTeamNote(pro.id, view.basics.id, text);
    setText('');
  };
  return (
    <Card title={`${name}’s team`} hint={`${name} can read these notes`}>
      <ul className="grid gap-3">
        {pros.map((p) => {
          const about = p.kind === 'trainer' ? workoutPlan : mealPlan;
          return (
            <li key={p.id} className="flex gap-3">
              <Avatar person={db.pros[p.id]} size={42} />
              <div className="flex-1 leading-snug">
                <p className="font-semibold">{p.name}</p><p className="text-sm text-ink-2">{p.kind === 'trainer' ? 'Trainer' : 'Nutritionist'}{about ? `, ${about.name}` : ', no plan yet'}</p>
                {p.kind === 'trainer' && workoutPlan && <ul className="mt-1.5 text-sm">{workoutPlan.days.map((d) => <li key={d.id}><span className="inline-block w-9 text-ink-2">{WEEKDAYS_SHORT[d.weekday]}</span>{d.title}</li>)}</ul>}
                {p.kind === 'nutritionist' && mealPlan && <p className="num mt-1.5 text-sm">{thousands(mealPlan.target.kcal)} kcal, {mealPlan.target.protein} g protein. Dinner: {describeItems(mealPlan.days[0]?.meals.find((m) => m.slot === 'dinner')?.items ?? [], food)}</p>}
              </div>
            </li>
          );
        })}
      </ul>
      {notes.length > 0 && <ul className="mt-4 grid gap-3 border-t border-line pt-4">{notes.slice(0, 4).map((n) => <li key={n.id} className="text-[15px] leading-snug"><p className="text-sm text-ink-2"><strong className="text-ink">{n.proId === pro.id ? 'You' : db.pros[n.proId]?.name.split(' ')[0]}</strong> {agoIn(n.at)}</p>{n.text}</li>)}</ul>}
      <form onSubmit={send} className="mt-4 flex gap-2"><TextField id="team-note" hideLabel label={`Note to ${name}’s team`} placeholder="Write a note" className="flex-1" value={text} maxLength={300} onChange={(e) => setText(e.target.value)} /><Button type="submit" variant="outline" className="h-12 px-3.5" aria-label="Send note"><Send size={18} aria-hidden /></Button></form>
    </Card>
  );
}

function FeedbackLog({ view, onWrite }: { view: ClientView; onWrite: () => void }) {
  const pro = usePro();
  const list = useDb().feedback.filter((f) => f.proId === pro.id && f.userId === view.basics.id).sort((a, b) => b.at - a.at);
  return (
    <Card title="Your feedback" hint={list.length ? plural(list.length, 'note') : undefined} action={<CardLink onClick={onWrite}>Write</CardLink>}>
      {list.length ? <ul className="grid gap-4">{list.slice(0, 4).map((f) => <li key={f.id}><p className="flex justify-between gap-3 text-sm"><strong>{f.about}</strong><span className="shrink-0 text-ink-2">{formatDate(keyOf(new Date(f.at)), 'short')}{f.read ? ', read' : ''}</span></p><p className="text-[15px] leading-snug">{f.text}</p></li>)}</ul> : <p className="text-ink-2">Nothing sent yet.</p>}
      {view.connection.respondedAt && <p className="mt-4 border-t border-line pt-3 text-sm text-ink-2">Working together since {formatDate(keyOf(new Date(view.connection.respondedAt)), 'day')}</p>}
    </Card>
  );
}
