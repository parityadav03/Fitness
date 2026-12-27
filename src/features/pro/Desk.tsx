/** The professional workspace: overview, requests, clients and library. */
import { Check, ChevronRight, CircleCheckBig, ClipboardPen, Inbox, MessageSquareText, SearchX, ShieldCheck, Users, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { go } from '../../app/router';
import { useNow } from '../../app/useNow';
import { Avatar } from '../../art/Portrait';
import { mealDaysFrom } from '../../data/seed';
import { MEAL_TEMPLATES, WORKOUT_TEMPLATES } from '../../data/templates';
import { basicsOf, describeAccess } from '../../domain/access';
import { foodIn } from '../../domain/calendar';
import { summariesFor, type ClientSummary } from '../../domain/clients';
import { aimLabel } from '../../domain/match';
import { describeItems, sumLogs } from '../../domain/nutrition';
import { WINDOWS } from '../../domain/scheduler';
import { addDays, ago, agoIn, clock, formatDate, listWeekdays, WEEKDAYS_SHORT } from '../../domain/time';
import { planDay } from '../../domain/training';
import type { Block, Connection, Exercise, Food, Kind, MealPlan, WorkoutPlan } from '../../domain/types';
import { requestsFor, respond } from '../../store/actions/team';
import { toast, useDb, usePro } from '../../store/store';
import { Badge, Button, Card, Chip, Empty, LinkButton, Meter, PageHead, plural, rupees, Stats, Tabs, thousands } from '../../ui/basics';
import { DayRibbon, Legend, RibbonHours } from '../../ui/DayRibbon';
import { Group, SearchField, TextArea } from '../../ui/forms';
import { Dialog } from '../../ui/overlays';
import { FoodBrowser, FoodDialog } from '../nutrition/Foods';
import { ExerciseDialog, ExerciseLibrary } from '../workouts/Workouts';
import { openBuilder } from './drafts';
import { ClientPicker, FeedbackDialog, FollowedBar, occupationText, VerificationNotice } from './shared';

const firstName = (name: string) => name.split(' ')[0];

/* ---------- overview ---------- */

export function Overview() {
  const pro = usePro();
  const db = useDb();
  const { minute, date } = useNow();
  const [writing, setWriting] = useState<{ client: ClientSummary; about?: string } | null>(null);
  const clients = useMemo(() => summariesFor(db, pro.id), [db, pro.id]);
  const requests = requestsFor(db, pro.id);
  const attention = clients.filter((c) => c.attention);
  const total = clients.reduce((sum, c) => ({ planned: sum.planned + (c.month?.planned ?? 0), done: sum.done + (c.month?.done ?? 0) }), { planned: 0, done: 0 });
  const today = clients.map((c) => ({ c, ...todayFor(c, date) }));
  const hello = minute < 720 ? 'Good morning' : minute < 1020 ? 'Good afternoon' : 'Good evening';

  return (
    <div>
      <PageHead title={`${hello}, ${firstName(pro.name)}`}>{formatDate(date, 'long')}</PageHead>
      <VerificationNotice pro={pro} />
      <Stats
        items={[
          { label: 'Active clients', value: clients.length },
          { label: 'New requests', value: requests.length },
          pro.role === 'trainer' ? { label: 'Training today', value: today.filter((t) => t.active).length } : { label: 'Logged food today', value: today.filter((t) => t.active).length },
          { label: `${pro.role === 'trainer' ? 'Sessions' : 'Planned meals'} followed`, value: total.planned ? `${Math.round((total.done / total.planned) * 100)}%` : 'No data', note: 'Last four weeks' },
        ]}
      />

      {!clients.length && !requests.length ? (
        <div className="mt-5"><Empty icon={Users} title="No clients yet" action={<LinkButton to="my-profile">Check my profile</LinkButton>}>{pro.verification === 'verified' ? 'Requests from new clients arrive here. A complete profile with clear packages gets more of them.' : 'Requests arrive once your profile is approved.'}</Empty></div>
      ) : (
        <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="grid gap-5">
            {clients.length > 0 && (
              <Card title="Your clients today" hint="Only the times each person shares with you">
                <div className="hidden pl-[236px] lg:block"><RibbonHours wake={320} /></div>
                <ul className="grid gap-4 lg:gap-2.5">
                  {today.map(({ c, text, done }) => (
                    <li key={c.view.basics.id} className="grid items-center gap-x-4 gap-y-2 lg:grid-cols-[220px_minmax(0,1fr)]">
                      <a href={`#client-${c.view.basics.id}`} className="group flex items-center gap-3">
                        <Avatar person={c.view.basics} size={42} />
                        <span className="flex-1 leading-tight"><span className="block truncate font-semibold group-hover:underline">{c.view.basics.name}</span><span className="flex items-center gap-1 text-sm text-ink-2">{done && <Check size={14} className="shrink-0 text-good" aria-label="Done" />}<span className="truncate" title={text}>{text}</span></span></span>
                      </a>
                      {c.view.schedule ? <DayRibbon compact onPanel={false} wake={320} now={minute} blocks={c.view.schedule.blocks(date)} /> : <p className="rounded-xl border border-dashed border-line-2 px-3.5 py-3 text-sm text-ink-2">Schedule not shared</p>}
                    </li>
                  ))}
                </ul>
                <Legend className="mt-4" only={clients.some((c) => c.view.schedule?.detail === 'full') ? undefined : ['work', pro.role === 'trainer' ? 'training' : 'meal']} names={{ work: 'Busy' }} />
              </Card>
            )}
            {pro.role === 'trainer' ? <LatestSessions clients={clients} onReply={(client, about) => setWriting({ client, about })} /> : <Yesterday clients={clients} date={addDays(date, -1)} />}
          </div>

          <div className="grid gap-5">
            {requests.length > 0 && (
              <Card title="New requests">
                <ul className="grid gap-3.5">{requests.slice(0, 3).map((r) => { const p = db.people[r.userId]; return <li key={r.id} className="flex items-start gap-3"><Avatar person={p} size={42} /><div className="flex-1 leading-snug"><p className="font-semibold">{p.name}</p><p className="line-clamp-2 text-sm text-ink-2">{r.message}</p></div></li>; })}</ul>
                <LinkButton to="requests" variant="accent" className="mt-4" icon={Inbox}>Answer {requests.length === 1 ? 'the request' : `${requests.length} requests`}</LinkButton>
              </Card>
            )}
            {clients.length > 0 && (
              <Card title="Worth a look" hint={attention.length ? undefined : 'Everyone has a plan and recent feedback'}>
                {attention.length ? (
                  <ul className="grid gap-4">
                    {attention.map((c) => (
                      <li key={c.view.basics.id} className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        <Avatar person={c.view.basics} size={42} />
                        <div className="min-w-[150px] flex-1 leading-snug"><a href={`#client-${c.view.basics.id}`} className="font-semibold hover:underline">{c.view.basics.name}</a><p className="text-sm text-ink-2">{c.attention!.text}</p></div>
                        {c.attention!.action === 'plan' ? <Button size="sm" variant="outline" onClick={() => openBuilder(pro.role, pro.id, c.view.basics.id)}>{c.plan ? 'Extend plan' : 'Write plan'}</Button> : <Button size="sm" variant="outline" onClick={() => setWriting({ client: c })}>Send feedback</Button>}
                      </li>
                    ))}
                  </ul>
                ) : <p className="flex items-center gap-2 text-good"><CircleCheckBig size={19} aria-hidden />Nothing needs you right now.</p>}
              </Card>
            )}
          </div>
        </div>
      )}
      {writing && <FeedbackDialog client={writing.client.view.basics} about={writing.about} onClose={() => setWriting(null)} />}
    </div>
  );
}

/** One line about a client's day, from what they share. */
function todayFor(c: ClientSummary, date: string): { text: string; active: boolean; done: boolean } {
  if (c.view.connection.kind === 'trainer') {
    const plan = c.plan as WorkoutPlan | undefined;
    if (!plan) return { text: 'No plan yet', active: false, done: false };
    const block = c.view.schedule?.blocks(date).find((b: Block) => b.id.startsWith(`workout:${plan.id}`));
    if (block) return { text: block.state === 'done' ? block.title : block.state === 'skipped' ? `Skipped ${block.title}` : `${block.title}, ${clock(block.start)}`, active: block.state !== 'skipped', done: block.state === 'done' };
    const day = c.view.schedule ? undefined : planDay(plan, date);
    return day ? { text: day.title, active: true, done: false } : { text: 'Rest day', active: false, done: false };
  }
  if (!c.plan) return { text: 'No plan yet', active: false, done: false };
  if (!c.view.nutrition) return { text: 'Food log not shared', active: false, done: false };
  const slots = new Set(c.view.nutrition.logs.filter((l) => l.date === date).map((l) => l.slot)).size;
  return { text: slots ? `${plural(slots, 'meal')} logged` : 'Nothing logged yet', active: slots > 0, done: slots === 4 };
}

function LatestSessions({ clients, onReply }: { clients: ClientSummary[]; onReply: (c: ClientSummary, about: string) => void }) {
  const logs = clients.flatMap((c) => (c.view.workouts?.logs ?? []).map((log) => ({ c, log }))).sort((a, b) => b.log.at - a.log.at).slice(0, 5);
  if (!logs.length) return null;
  return (
    <Card title="Latest sessions">
      <ul className="-my-1 divide-y divide-line">
        {logs.map(({ c, log }) => (
          <li key={log.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
            <Avatar person={c.view.basics} size={42} />
            <div className="min-w-[180px] flex-1 leading-snug">
              <p><a href={`#client-${c.view.basics.id}`} className="font-semibold hover:underline">{firstName(c.view.basics.name)}</a> finished {log.title}</p>
              <p className="text-sm text-ink-2">{[ago(log.at), log.plannedSets && `${log.sets.length} of ${log.plannedSets} sets`, log.effort && `effort ${log.effort} of 10`].filter(Boolean).join(', ')}{log.note ? `. “${log.note}”` : ''}</p>
            </div>
            <Button size="sm" variant="ghost" icon={MessageSquareText} onClick={() => onReply(c, log.title)}>Give feedback</Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Yesterday({ clients, date }: { clients: ClientSummary[]; date: string }) {
  const db = useDb();
  const rows = clients.filter((c) => c.view.nutrition && c.plan).map((c) => ({ c, plan: c.plan as MealPlan, eaten: sumLogs(c.view.nutrition!.logs.filter((l) => l.date === date), foodIn(db)) }));
  if (!rows.length) return null;
  return (
    <Card title="Yesterday against the plan">
      <ul className="grid gap-5">
        {rows.map(({ c, plan, eaten }) => (
          <li key={c.view.basics.id} className="grid items-center gap-x-6 gap-y-2 sm:grid-cols-[170px_1fr_1fr]">
            <a href={`#client-${c.view.basics.id}`} className="font-semibold hover:underline">{c.view.basics.name}</a>
            {([['Calories', eaten.kcal, plan.target.kcal, 'kcal'], ['Protein', eaten.protein, plan.target.protein, 'g']] as const).map(([label, now, goal, unit]) => (
              <div key={label}><p className="mb-1 flex justify-between text-sm"><span className="text-ink-2">{label}</span><span className="num">{eaten.kcal ? `${thousands(now)} of ${thousands(goal)} ${unit}` : 'Not logged'}</span></p><Meter tone="meal" value={now / goal} label={`${c.view.basics.name}, ${label.toLowerCase()}`} /></div>
            ))}
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* ---------- requests ---------- */

export function Requests() {
  const pro = usePro();
  const db = useDb();
  const [answer, setAnswer] = useState<{ c: Connection; accept: boolean } | null>(null);
  const open = requestsFor(db, pro.id);
  const past = Object.values(db.connections).filter((c) => c.proId === pro.id && (c.status === 'declined' || c.status === 'withdrawn')).sort((a, b) => b.createdAt - a.createdAt);
  return (
    <div>
      <PageHead title="Requests">People who want to work with you. They choose what you can see before they write.</PageHead>
      {!open.length && <Empty icon={Inbox} title="No open requests" action={<LinkButton to="clients" variant="outline">See my clients</LinkButton>}>New requests show up here and in your notifications.</Empty>}
      <div className="grid gap-4">{open.map((c) => <Request key={c.id} c={c} onAnswer={(accept) => setAnswer({ c, accept })} />)}</div>
      {past.length > 0 && (
        <Card title="Earlier" className="mt-6">
          <ul className="grid gap-3">{past.map((c) => <li key={c.id} className="flex items-center gap-3"><Avatar person={db.people[c.userId]} size={38} /><span className="flex-1 leading-tight"><span className="block font-semibold">{db.people[c.userId].name}</span><span className="text-sm text-ink-2">{c.status === 'declined' ? 'You declined' : 'They withdrew the request'}, {agoIn(c.respondedAt ?? c.endedAt ?? c.createdAt)}</span></span></li>)}</ul>
        </Card>
      )}
      {answer && <AnswerDialog {...answer} onClose={() => setAnswer(null)} />}
    </div>
  );
}

function Request({ c, onAnswer }: { c: Connection; onAnswer: (accept: boolean) => void }) {
  const pro = usePro();
  const p = basicsOf(useDb().people[c.userId]);
  const pack = pro.packages.find((x) => x.id === c.packageId);
  const facts: [string, string][] = [
    ['Goals', p.aims.map(aimLabel).join(', ')],
    ['Package', pack ? `${pack.name}, ${rupees(pack.price)} a month` : 'Not chosen'],
    ['Coaching', p.coaching === 'either' ? 'Online or in person' : p.coaching === 'online' ? 'Online' : 'In person'],
    pro.role === 'trainer' ? ['Can train', `${p.windows.map((w) => WINDOWS[w].label.toLowerCase()).join(' or ')}, ${p.workoutMin} min`] : ['Level', `${p.level}, trains ${p.workoutDays} days a week`],
  ];
  return (
    <article className="rounded-2xl border border-line bg-surface p-4 sm:p-6" data-request={c.userId}>
      <div className="flex flex-wrap items-center gap-4">
        <Avatar person={p} size={64} />
        <div className="min-w-[190px] flex-1"><h2 className="text-[21px]">{p.name}</h2><p className="text-ink-2">{occupationText(p)}</p></div>
        <span className="text-sm text-ink-2">{ago(c.createdAt)}</span>
      </div>
      {c.message && <blockquote className="mt-4 max-w-[68ch] text-lg leading-snug">“{c.message}”</blockquote>}
      <dl className="mt-5 grid gap-x-8 gap-y-3 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-4">{facts.map(([k, v]) => <div key={k}><dt className="text-sm text-ink-2">{k}</dt><dd className="font-semibold leading-snug first-letter:uppercase">{v}</dd></div>)}</dl>
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-4">
        <p className="flex min-w-[240px] flex-1 items-start gap-2 text-sm"><ShieldCheck size={18} className="mt-px shrink-0 text-good" aria-hidden /><span>If you accept, you will see {describeAccess(c.access)}{c.access.coordinate ? ', and work with their other professionals' : ''}.</span></p>
        <div className="flex gap-2"><Button variant="outline" icon={X} onClick={() => onAnswer(false)}>Decline</Button><Button variant="accent" icon={Check} onClick={() => onAnswer(true)}>Accept</Button></div>
      </div>
    </article>
  );
}

const REASONS = ['My schedule is full this month', 'Someone with another speciality would suit you better', 'I only take clients in my city'];

function AnswerDialog({ c, accept, onClose }: { c: Connection; accept: boolean; onClose: () => void }) {
  const pro = usePro();
  const person = useDb().people[c.userId];
  const name = firstName(person.name);
  const [text, setText] = useState('');
  const send = () => {
    respond(c.id, accept, text);
    onClose();
    if (accept) {
      go(`client-${person.id}`);
      toast(`${person.name} is now your client`, { action: { label: 'Write a plan', run: () => openBuilder(pro.role, pro.id, person.id) } });
    } else toast(`${name} has been told`, { tone: 'info' });
  };
  return (
    <Dialog title={accept ? `Accept ${person.name}?` : `Decline ${person.name}?`} hint={accept ? 'They join your client list straight away.' : 'They can look for someone else at once.'} onClose={onClose} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button variant={accept ? 'accent' : 'danger'} onClick={send}>{accept ? 'Accept request' : 'Decline request'}</Button></>}>
      <div className="grid gap-4">
        {!accept && <Group label="Reason"><div className="flex flex-wrap gap-2">{REASONS.map((r) => <Chip key={r} on={text === r} onClick={() => setText(text === r ? '' : r)} className="h-auto! whitespace-normal! py-2 text-left">{r}</Chip>)}</div></Group>}
        <TextArea id="answer-text" label={`Note to ${name}`} optional rows={3} maxLength={300} value={text} data-autofocus placeholder={accept ? 'Happy to help. I will send your first plan today.' : 'Thank you for writing to me'} onChange={(e) => setText(e.target.value)} />
      </div>
    </Dialog>
  );
}

/* ---------- clients ---------- */

export function Clients() {
  const pro = usePro();
  const db = useDb();
  const [text, setText] = useState('');
  const [only, setOnly] = useState(false);
  const all = useMemo(() => summariesFor(db, pro.id), [db, pro.id]);
  const list = all.filter((c) => (!only || c.attention) && c.view.basics.name.toLowerCase().includes(text.trim().toLowerCase()));
  const waiting = requestsFor(db, pro.id).length;
  if (!all.length) {
    return <div><PageHead title="Clients" /><Empty icon={Users} title="No clients yet" action={<LinkButton to="requests">{waiting ? `Answer ${plural(waiting, 'request')}` : 'See requests'}</LinkButton>}>Accept a request and the person appears here with the details they chose to share.</Empty></div>;
  }
  const columns = 'lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_200px_minmax(0,1fr)_24px]';
  return (
    <div>
      <PageHead title="Clients">{plural(all.length, 'active client')}</PageHead>
      <div className="mb-4 flex flex-wrap gap-2"><SearchField className="min-w-[220px] flex-1 sm:max-w-[360px]" label="Search clients" value={text} onValue={setText} /><Chip className="h-12!" on={only} onClick={() => setOnly(!only)}>Worth a look, {all.filter((c) => c.attention).length}</Chip></div>
      {!list.length && <Empty icon={SearchX} title="No client matches" action={<Button variant="outline" onClick={() => { setText(''); setOnly(false); }}>Show everyone</Button>} />}
      {list.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className={`hidden gap-5 border-b border-line px-5 py-3 text-sm font-semibold text-ink-2 lg:grid ${columns}`} aria-hidden><span>Client</span><span>Plan</span><span>Last four weeks</span><span>Last activity</span></div>
          <ul>
            {list.map((c) => {
              const b = c.view.basics;
              return (
                <li key={b.id} className="border-b border-line last:border-0">
                  <a href={`#client-${b.id}`} className={`group grid items-center gap-x-5 gap-y-3 px-4 py-4 transition hover:bg-canvas sm:px-5 ${columns}`}>
                    <span className="flex items-center gap-3"><Avatar person={b} size={48} /><span className="flex-1 leading-tight"><span className="block font-semibold group-hover:underline">{b.name}</span><span className="text-sm text-ink-2">{b.aims.map(aimLabel).join(', ')}</span></span></span>
                    <span className="leading-snug">{c.plan ? c.plan.name : <Badge tone="warn">No plan yet</Badge>}</span>
                    <FollowedBar value={c.month} kind={pro.role} empty={c.plan ? (c.month ? 'Nothing planned so far' : 'Not shared') : 'Starts with a plan'} />
                    <span className="text-sm text-ink-2">{c.last ? `${c.last.text}, ${agoIn(c.last.at)}` : 'Nothing shared yet'}</span>
                    <ChevronRight size={18} className="hidden text-ink-3 lg:block" aria-hidden />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ---------- library ---------- */

export function Library() {
  const pro = usePro();
  const [tab, setTab] = useState<'templates' | 'items'>('templates');
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [food, setFood] = useState<Food | null>(null);
  const trainer = pro.role === 'trainer';
  return (
    <div>
      <PageHead title="Library">{trainer ? 'Starting points for plans, and every exercise you can assign.' : 'Starting points for plans, and every food you can use.'}</PageHead>
      <Tabs label="Library" value={tab} onChange={setTab} options={[{ id: 'templates', label: 'Plan templates' }, { id: 'items', label: trainer ? 'Exercises' : 'Foods and recipes' }]} />
      {tab === 'templates' ? <Templates kind={pro.role} /> : trainer ? <ExerciseLibrary onPick={setExercise} /> : <FoodBrowser onOpen={setFood} />}
      {exercise && <ExerciseDialog exercise={exercise} records={false} onClose={() => setExercise(null)} />}
      {food && <FoodDialog food={food} onClose={() => setFood(null)} />}
    </div>
  );
}

function Templates({ kind }: { kind: Kind }) {
  const pro = usePro();
  const db = useDb();
  const [using, setUsing] = useState<string | null>(null);
  const people = useMemo(() => summariesFor(db, pro.id).map((c) => c.view.basics), [db, pro.id]);
  const food = foodIn(db);
  const use = (id: string) => <Button variant="outline" size="sm" icon={ClipboardPen} className="mt-4 self-start" onClick={() => setUsing(id)}>Use for a client</Button>;
  return (
    <>
      <ul className="grid gap-4 md:grid-cols-2">
        {kind === 'trainer'
          ? WORKOUT_TEMPLATES.map((t) => (
              <li key={t.id} className="flex flex-col rounded-2xl border border-line bg-surface p-5">
                <h2 className="text-[20px]">{t.name}</h2>
                <p className="mt-1 text-ink-2">{t.summary}</p>
                <ul className="mt-4 mb-auto grid gap-1.5 text-[15px]">{t.days.map(([d, title]) => <li key={title} className="flex gap-3"><span className="w-10 shrink-0 text-ink-2">{WEEKDAYS_SHORT[d]}</span>{title}</li>)}</ul>
                <p className="mt-4 text-sm text-ink-2"><span className="inline-block first-letter:uppercase">{t.level}</span>, {t.weeks} weeks</p>
                {use(t.id)}
              </li>
            ))
          : MEAL_TEMPLATES.map((t) => {
              const day = mealDaysFrom(t.id, t.id)[0];
              return (
                <li key={t.id} className="flex flex-col rounded-2xl border border-line bg-surface p-5">
                  <h2 className="text-[20px]">{t.name}</h2>
                  <p className="mt-1 text-ink-2">{t.summary}</p>
                  <ul className="mt-4 mb-auto grid gap-1.5 text-[15px]">{day.meals.map((m) => <li key={m.slot} className="flex gap-3"><span className="w-[74px] shrink-0 text-ink-2 first-letter:uppercase">{m.slot}</span>{describeItems(m.items, food)}</li>)}</ul>
                  <p className="num mt-4 text-sm text-ink-2">{listWeekdays(day.weekdays)}: {thousands(t.target.kcal)} kcal, {t.target.protein} g protein</p>
                  {use(t.id)}
                </li>
              );
            })}
      </ul>
      {using && <ClientPicker title="Which client is this for?" people={people} onClose={() => setUsing(null)} onPick={(id) => openBuilder(kind, pro.id, id, using)} />}
    </>
  );
}
