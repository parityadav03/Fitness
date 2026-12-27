/** Platform administration: live counts, approvals, members and the activity log. No health data is shown here. */
import { ArrowRight, BadgeCheck, Check, Eye, FileText, LogIn, SearchX, ShieldCheck, Undo2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { roleLabel, switchTo } from '../../app/DemoBar';
import { useNow } from '../../app/useNow';
import { Avatar } from '../../art/Portrait';
import { addDays, addMonths, ago, clock, formatDate, fromKey, keyOf, onDay, relativeDay, weekdayOf, WEEKDAYS_SHORT } from '../../domain/time';
import type { Account, Database, Professional } from '../../domain/types';
import { decideVerification } from '../../store/actions/platform';
import { accountIn, toast, useAccount, useDb } from '../../store/store';
import { Badge, Button, Card, CardLink, Empty, LinkButton, PageHead, plural, rupees, Segmented, Soon, Stats } from '../../ui/basics';
import { Chart } from '../../ui/charts';
import { SearchField, SelectField, TextArea } from '../../ui/forms';
import { Dialog } from '../../ui/overlays';
import { kindLabel, modeText } from '../marketplace/ProCard';

const waitingIn = (db: Database) => Object.values(db.pros).filter((p) => p.verification === 'pending').sort((a, b) => a.joined.localeCompare(b.joined));

/* ---------- overview ---------- */

const LATER = ['Suspending accounts and roles', 'Subscriptions, payments and refunds', 'Complaints and support tickets', 'Content moderation', 'Announcements'];

export function AdminOverview() {
  const db = useDb();
  const { date } = useNow();
  const people = Object.values(db.people);
  const pros = Object.values(db.pros).filter((p) => p.verification === 'verified');
  const waiting = waitingIn(db);
  const links = Object.values(db.connections);
  const together = links.filter((c) => c.status === 'active').length;
  const asked = links.filter((c) => c.status === 'pending').length;
  const plans = { workout: Object.values(db.workoutPlans).filter((p) => p.status === 'active').length, meal: Object.values(db.mealPlans).filter((p) => p.status === 'active').length };

  const since = addDays(date, -6);
  const active = new Set([...db.workoutLogs, ...db.foodLogs].filter((l) => l.date >= since).map((l) => l.userId)).size;
  const days = Array.from({ length: 14 }, (_, i) => addDays(date, i - 13));
  const months = Array.from({ length: 12 }, (_, i) => addMonths(date, i - 11));
  const joined = (list: { joined: string }[], month: string) => list.filter((x) => x.joined.slice(0, 7) === month.slice(0, 7)).length;

  return (
    <div>
      <PageHead title="Platform overview">Live figures from this demo. They change as you use the other accounts.</PageHead>
      <Stats items={[
        { label: 'Individuals', value: people.length, note: `${active} active in the last 7 days` },
        { label: 'Verified professionals', value: pros.length, note: `${pros.filter((p) => p.role === 'trainer').length} trainers, ${pros.filter((p) => p.role === 'nutritionist').length} nutritionists` },
        { label: 'Working together', value: together, note: asked ? `${plural(asked, 'request')} without a reply` : 'Every request answered' },
        { label: 'Plans in use', value: plans.workout + plans.meal, note: `${plans.workout} workout, ${plans.meal} meal` },
      ]} />
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_350px]">
        <div className="grid gap-5">
          <Card title="Waiting for approval" action={waiting.length > 0 && <CardLink to="verification">Open queue</CardLink>}>
            {waiting.length ? (
              <ul className="-my-1 divide-y divide-line">
                {waiting.slice(0, 4).map((p) => <li key={p.id} className="flex items-center gap-3 py-3"><Avatar person={p} size={44} /><div className="flex-1 leading-snug"><p className="font-semibold">{p.name}</p><p className="text-sm text-ink-2">{kindLabel(p)}, {p.city}, applied {onDay(p.joined)}</p></div><LinkButton to="verification" size="sm" variant="outline">Review</LinkButton></li>)}
              </ul>
            ) : <p className="flex items-center gap-2 text-ink-2"><ShieldCheck size={19} className="text-good" aria-hidden />Nobody is waiting.</p>}
          </Card>
          <Chart title="Workouts finished each day" hint="All members, last 14 days" type="bar" unit={1} height={200} format={(n) => plural(Math.round(n), 'workout')} tick={(n) => String(Math.round(n))}
            points={days.map((d) => ({ key: d, label: WEEKDAYS_SHORT[weekdayOf(d)], title: formatDate(d), values: [db.workoutLogs.filter((l) => l.date === d).length] }))} series={[{ label: 'Finished', color: 'var(--train)' }]} />
          <Chart title="New accounts each month" type="bar" unit={1} height={200} format={(n) => plural(Math.round(n), 'account')} tick={(n) => String(Math.round(n))}
            points={months.map((m) => ({ key: m, label: fromKey(m).toLocaleDateString('en-IN', { month: 'short' }), title: formatDate(m, 'month'), values: [joined(people, m), joined(Object.values(db.pros), m)] }))}
            series={[{ label: 'Individuals', color: 'var(--train)' }, { label: 'Professionals', color: 'var(--own)' }]} />
        </div>
        <div className="grid gap-5">
          <Card title="Latest activity" action={<CardLink to="activity">See all</CardLink>}>
            <ul className="grid gap-3.5">{db.audit.slice(0, 7).map((a) => <li key={a.id} className="leading-snug"><p className="line-clamp-2 text-[15px]">{a.text}</p><p className="text-sm text-ink-2">{ago(a.at)}</p></li>)}</ul>
          </Card>
          <Card title={<span className="flex items-center gap-2">Next for this panel <Soon /></span>}><ul className="grid gap-2 text-ink-2">{LATER.map((x) => <li key={x}>{x}</li>)}</ul></Card>
        </div>
      </div>
    </div>
  );
}

/* ---------- verification ---------- */

export function Verification() {
  const db = useDb();
  const admin = useAccount()!;
  const waiting = waitingIn(db);
  const returned = Object.values(db.pros).filter((p) => p.verification === 'rejected');
  const decided = db.audit.filter((a) => a.actorId === admin.id).slice(0, 12);
  const [sending, setSending] = useState<Professional | null>(null);
  const approve = (p: Professional) => {
    decideVerification(admin.id, p.id, true);
    toast(`${p.name} is now listed`, { action: { label: 'See the profile', run: () => { location.hash = `pro-${p.id}`; } } });
  };
  return (
    <div>
      <PageHead title="Verification">{waiting.length ? `${plural(waiting.length, 'professional')} waiting. Approved profiles appear in search straight away.` : 'New applications arrive here.'}</PageHead>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="grid gap-5">
          {!waiting.length && <Empty icon={ShieldCheck} title="The queue is empty" action={<LinkButton to="register-trainer" variant="outline">Apply as a trainer</LinkButton>}>Register a new trainer or nutritionist in this demo and the application will land here.</Empty>}
          {waiting.map((p) => <Application key={p.id} pro={p} onApprove={() => approve(p)} onReturn={() => setSending(p)} />)}
        </div>
        <div className="grid gap-5">
          {returned.length > 0 && <Card title="Sent back"><ul className="grid gap-3">{returned.map((p) => <li key={p.id} className="flex gap-3"><Avatar person={p} size={40} /><div className="flex-1 leading-snug"><p className="font-semibold">{p.name}</p><p className="text-sm text-ink-2">{p.verificationNote}</p></div></li>)}</ul></Card>}
          <Card title="Past decisions">{decided.length ? <ul className="grid gap-3">{decided.map((a) => <li key={a.id} className="leading-snug"><p className="text-[15px]">{a.text}</p><p className="text-sm text-ink-2">{ago(a.at)}</p></li>)}</ul> : <p className="text-ink-2">None yet.</p>}</Card>
        </div>
      </div>
      {sending && <ReturnDialog pro={sending} onClose={() => setSending(null)} />}
    </div>
  );
}

function Application({ pro: p, onApprove, onReturn }: { pro: Professional; onApprove: () => void; onReturn: () => void }) {
  const [open, setOpen] = useState<Professional['documents'][number] | null>(null);
  const facts: [string, string][] = [
    ['Experience', plural(p.experienceYears, 'year')], ['Qualifications', p.qualifications.join(', ')], ['Certifications', p.certifications.map((c) => `${c.name}, ${c.issuer} ${c.year}`).join('; ') || 'None listed'],
    ['Specialisations', p.specialisations.join(', ')], ['Works', `${modeText(p)}, ${p.city}`], ['Packages', p.packages.map((x) => `${x.name} ${rupees(x.price)}`).join(', ')],
  ];
  return (
    <Card as="article">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3" data-application={p.id}>
        <Avatar person={p} size={64} />
        <div className="min-w-[200px] flex-1 leading-snug"><h2 className="text-[21px]">{p.name}</h2><p className="text-ink-2">{kindLabel(p)}, applied {onDay(p.joined)}</p><p className="mt-1">{p.headline}</p></div>
        <LinkButton to={`pro-${p.id}`} size="sm" variant="ghost" icon={Eye}>Preview profile</LinkButton>
      </div>
      <dl className="mt-4 grid gap-x-8 gap-y-3 border-t border-line pt-4 sm:grid-cols-2">{facts.map(([k, v]) => <div key={k} className="leading-snug"><dt className="text-sm text-ink-2">{k}</dt><dd>{v}</dd></div>)}</dl>
      <h3 className="mb-2 mt-5 text-[15px]">Documents, simulated</h3>
      <ul className="flex flex-wrap gap-2">{p.documents.map((d) => <li key={d.kind + d.name}><Button variant="outline" icon={FileText} className="h-auto! min-h-11 whitespace-normal! py-2 text-left" onClick={() => setOpen(d)}><span className="leading-tight">{d.name}<span className="block text-sm font-normal text-ink-2">{d.kind}</span></span></Button></li>)}</ul>
      <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4"><Button icon={BadgeCheck} onClick={onApprove}>Approve</Button><Button variant="outline" icon={Undo2} onClick={onReturn}>Send back</Button></div>
      {open && (
        <Dialog title={open.name} hint="A drawn placeholder. No real document exists in this demo." onClose={() => setOpen(null)}>
          <div className="rounded-2xl border border-line-2 bg-canvas p-6">
            <p className="flex items-center justify-between gap-3 text-sm text-ink-2"><span>{open.kind}</span><Badge tone="warn">Sample</Badge></p>
            <div className="mt-5 flex items-center gap-4">{open.kind === 'Identity' && <Avatar person={p} size={72} square />}<div><p className="font-display text-[22px] font-bold leading-tight">{p.name}</p><p className="text-ink-2">{open.kind === 'Identity' ? p.city : open.name.replace(', sample', '')}</p></div></div>
            <div className="mt-6 grid gap-2.5" aria-hidden>{[92, 78, 85, 54].map((w) => <span key={w} className="h-2.5 rounded-full bg-line" style={{ width: `${w}%` }} />)}</div>
          </div>
        </Dialog>
      )}
    </Card>
  );
}

const REASONS = ['The photo ID and the profile name do not match', 'A qualification document is missing', 'A certificate has expired', 'The biography needs more detail', 'Something else'];

function ReturnDialog({ pro, onClose }: { pro: Professional; onClose: () => void }) {
  const admin = useAccount()!;
  const [reason, setReason] = useState(REASONS[0]);
  const [note, setNote] = useState('');
  const own = reason === REASONS[REASONS.length - 1];
  const text = [own ? '' : `${reason}.`, note.trim()].filter(Boolean).join(' ');
  const send = () => {
    decideVerification(admin.id, pro.id, false, text);
    onClose();
    toast(`Sent back to ${pro.name}`, { action: { label: 'See their side', run: () => switchTo(pro.id, 'my-profile') } });
  };
  return (
    <Dialog title={`Send back to ${pro.name}`} hint="They see this message and can apply again." onClose={onClose} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button icon={ArrowRight} disabled={text.length < 10} onClick={send}>Send back</Button></>}>
      <div className="grid gap-4">
        <SelectField id="r-reason" label="Reason" value={reason} options={REASONS.map((r) => ({ value: r, label: r }))} onChange={(e) => setReason(e.target.value)} />
        <TextArea id="r-note" label="Message" optional={!own} maxLength={300} value={note} placeholder="What should they change?" onChange={(e) => setNote(e.target.value)} />
      </div>
    </Dialog>
  );
}

/* ---------- members ---------- */

type RoleFilter = 'all' | 'individual' | 'trainer' | 'nutritionist';

const status = (a: Account) => {
  if (a.role === 'admin') return <Badge>Staff</Badge>;
  if (a.role === 'individual') return <Badge tone="good" icon={Check}>Active</Badge>;
  return a.verification === 'verified' ? <Badge tone="good" icon={BadgeCheck}>Verified</Badge> : <Badge tone="warn">{a.verification === 'pending' ? 'Waiting' : 'Sent back'}</Badge>;
};

export function Members() {
  const db = useDb();
  const [text, setText] = useState('');
  const [role, setRole] = useState<RoleFilter>('all');
  const all = useMemo<Account[]>(() => [...Object.values(db.people), ...Object.values(db.pros), ...Object.values(db.admins)].sort((a, b) => a.name.localeCompare(b.name)), [db]);
  const wanted = text.trim().toLowerCase();
  const list = all.filter((a) => (role === 'all' || a.role === role) && (!wanted || `${a.name} ${a.email} ${'city' in a ? a.city : ''}`.toLowerCase().includes(wanted)));
  const links = (a: Account) => Object.values(db.connections).filter((c) => c.status === 'active' && (c.userId === a.id || c.proId === a.id)).length;
  return (
    <div>
      <PageHead title="Members">Accounts only. Health information belongs to the member and is not visible to admins.</PageHead>
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchField label="Search by name, email or city" className="w-full max-w-[380px]" value={text} onValue={setText} />
        <Segmented label="Role" className="no-bar h-12 items-center overflow-x-auto" value={role} onChange={setRole} options={[{ id: 'all', label: 'Everyone' }, { id: 'individual', label: 'Individuals' }, { id: 'trainer', label: 'Trainers' }, { id: 'nutritionist', label: 'Nutritionists' }]} />
      </div>
      <p className="mb-2 text-sm text-ink-2" aria-live="polite">{plural(list.length, 'account')}</p>
      {!list.length ? <Empty icon={SearchX} title="Nobody matches" action={<Button variant="outline" onClick={() => { setText(''); setRole('all'); }}>Clear search</Button>} /> : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {list.map((a) => {
            const n = links(a);
            return (
              <li key={a.id} className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 md:grid-cols-[44px_minmax(0,1.5fr)_minmax(0,1fr)_110px_auto]">
                <Avatar person={a} size={44} />
                <div className="leading-snug"><p className="truncate font-semibold">{a.name}</p><p className="truncate text-sm text-ink-2">{a.email}</p></div>
                <p className="col-start-2 text-sm leading-snug text-ink-2 md:col-start-auto">{roleLabel(a)}{'city' in a && `, ${a.city}`}<span className="block">{'joined' in a && `Joined ${formatDate(a.joined, 'day')}`}{n > 0 && `, ${plural(n, 'connection')}`}</span></p>
                <span className="col-start-2 md:col-start-auto">{status(a)}</span>
                <Button size="sm" variant="ghost" icon={LogIn} className="col-start-3 row-start-1 md:col-start-auto md:row-start-auto" onClick={() => switchTo(a.id)}><span className="hidden sm:inline">Open account</span><span className="sr-only sm:hidden">Open {a.name}’s account</span></Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ---------- activity ---------- */

export function Activity() {
  const db = useDb();
  const [text, setText] = useState('');
  const [shown, setShown] = useState(40);
  const wanted = text.trim().toLowerCase();
  const list = [...db.audit].sort((a, b) => b.at - a.at).filter((a) => !wanted || a.text.toLowerCase().includes(wanted));
  const groups = new Map<string, typeof list>();
  for (const a of list.slice(0, shown)) {
    const day = keyOf(new Date(a.at));
    groups.set(day, [...(groups.get(day) ?? []), a]);
  }
  return (
    <div>
      <PageHead title="Activity">Every change on the platform, newest first. Kept in this browser only.</PageHead>
      <SearchField label="Search the log" className="mb-5 max-w-[380px]" value={text} onValue={setText} />
      {!list.length && <Empty icon={SearchX} title="Nothing matches" />}
      <div className="grid gap-6">
        {[...groups].map(([day, entries]) => (
          <section key={day}>
            <h2 className="mb-2 text-[17px]">{relativeDay(day)}</h2>
            <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
              {entries.map((a) => {
                const who = accountIn(db, a.actorId);
                const d = new Date(a.at);
                return <li key={a.id} className="flex items-center gap-3.5 px-4 py-3">{who ? <Avatar person={who} size={36} /> : <span className="grid size-9 place-items-center rounded-full bg-sunken text-sm font-semibold text-ink-2" aria-hidden>?</span>}<p className="flex-1 leading-snug">{a.text}</p><time dateTime={d.toISOString()} className="num shrink-0 text-sm text-ink-2">{clock(d.getHours() * 60 + d.getMinutes())}</time></li>;
              })}
            </ul>
          </section>
        ))}
      </div>
      {list.length > shown && <Button variant="outline" className="mt-5" onClick={() => setShown((n) => n + 40)}>Show more</Button>}
    </div>
  );
}
