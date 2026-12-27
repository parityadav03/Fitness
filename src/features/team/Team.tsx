/** My team: connected professionals, what each may see, their feedback and shared notes. */
import { Brain, Clock, Eye, EyeOff, HeartPulse, Send, ShieldCheck, Stethoscope, UserRoundX, UserSearch, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { switchTo } from '../../app/DemoBar';
import { Avatar } from '../../art/Portrait';
import { ACCESS_ITEMS, describeAccess, NO_ACCESS } from '../../domain/access';
import { activeMealPlan, activeWorkoutPlan } from '../../domain/calendar';
import { ago, agoIn, formatDate, keyOf } from '../../domain/time';
import type { Access, Connection } from '../../domain/types';
import { endConnection, markFeedbackRead, pendingFrom, setAccess, teamOf, withdrawRequest } from '../../store/actions/team';
import { toast, useDb, useMe } from '../../store/store';
import { Badge, Button, Card, cx, Empty, LinkButton, PageHead, Soon } from '../../ui/basics';
import { Confirm } from '../../ui/overlays';
import { AccessEditor } from '../marketplace/Connect';
import { kindLabel } from '../marketplace/ProCard';

const count = (a: Access) => ACCESS_ITEMS.filter((i) => a[i.key]).length + (a.schedule === 'none' ? 0 : 1);

export function Team() {
  const me = useMe();
  const db = useDb();
  const team = teamOf(db, me.id);
  const waiting = pendingFrom(db, me.id);
  const earlier = Object.values(db.connections).filter((c) => c.userId === me.id && (c.status === 'ended' || c.status === 'declined')).sort((a, b) => b.createdAt - a.createdAt);
  const notes = db.teamNotes.filter((n) => n.userId === me.id).sort((a, b) => b.at - a.at);
  const kinds = new Set(team.map((c) => c.kind));

  // Opening the page counts as reading the feedback on it.
  const unread = db.feedback.some((f) => f.userId === me.id && !f.read);
  useEffect(() => {
    if (!unread) return;
    const id = setTimeout(() => markFeedbackRead(me.id), 2500);
    return () => clearTimeout(id);
  }, [unread, me.id]);

  return (
    <div>
      <PageHead title="My team" action={<LinkButton to="professionals" icon={UserSearch}>Find professionals</LinkButton>}>The people helping you, and exactly what each of them can see.</PageHead>

      {!team.length && !waiting.length && (
        <Empty icon={Users} title="No one on your team yet" action={<LinkButton to="professionals">Find a trainer or nutritionist</LinkButton>}>Send a request, choose what to share, and their plans appear in your schedule once they accept.</Empty>
      )}

      {waiting.length > 0 && (
        <section className="mb-6 grid gap-3" aria-label="Waiting for a reply">
          {waiting.map((c) => <Waiting key={c.id} c={c} />)}
        </section>
      )}

      <div className="grid gap-5">{team.map((c) => <Member key={c.id} c={c} />)}</div>

      {team.length > 0 && kinds.size === 1 && !waiting.length && (
        <div className="mt-5 flex flex-wrap items-center gap-4 rounded-2xl border border-dashed border-line-2 p-5">
          <p className="min-w-[240px] flex-1">{kinds.has('trainer') ? 'Food is the other half. Add a nutritionist and both plans will share your schedule.' : 'Add a trainer, and workouts will be placed around your meals.'}</p>
          <LinkButton to="professionals" variant="outline">See matches</LinkButton>
        </div>
      )}

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        {notes.length > 0 && (
          <Card title="Notes between your professionals" hint="You can always read what they write about you">
            <ul className="grid gap-4">{notes.slice(0, 6).map((n) => { const p = db.pros[n.proId]; return <li key={n.id} className="flex gap-3">{p && <Avatar person={p} size={38} />}<div className="flex-1"><p className="text-sm"><strong>{p?.name}</strong> <span className="text-ink-2">{agoIn(n.at)}</span></p><p className="mt-0.5 text-[15px] leading-snug">{n.text}</p></div></li>; })}</ul>
          </Card>
        )}
        <Card title="Later on your team" action={<Soon />}>
          <ul className="grid gap-3 text-ink-2">{([[Stethoscope, 'Doctor'], [HeartPulse, 'Physiotherapist'], [Brain, 'Psychologist']] as const).map(([Icon, l]) => <li key={l} className="flex items-center gap-3"><Icon size={20} aria-hidden />{l}</li>)}</ul>
          <p className="mt-4 text-sm text-ink-2">They will follow the same rule: nothing is shared until you switch it on.</p>
        </Card>
        {earlier.length > 0 && (
          <Card title="Earlier"><ul className="grid gap-3">{earlier.map((c) => <li key={c.id} className="flex items-center gap-3"><Avatar person={db.pros[c.proId]} size={38} /><span className="flex-1 leading-tight"><a href={`#pro-${c.proId}`} className="block font-semibold hover:underline">{db.pros[c.proId].name}</a><span className="text-sm text-ink-2">{c.status === 'ended' ? `Ended ${formatDate(keyOf(new Date(c.endedAt ?? c.createdAt)), 'short')}, no access` : `Could not take you on${c.reply ? `: “${c.reply}”` : ''}`}</span></span></li>)}</ul></Card>
        )}
      </div>
    </div>
  );
}

function Waiting({ c }: { c: Connection }) {
  const pro = useDb().pros[c.proId];
  return (
    <article className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-line bg-surface p-4">
      <Avatar person={pro} size={56} />
      <div className="min-w-[220px] flex-1">
        <p className="flex flex-wrap items-center gap-2 text-[17px] font-semibold"><a href={`#pro-${pro.id}`} className="hover:underline">{pro.name}</a><Badge tone="warn" icon={Clock}>Waiting for a reply</Badge></p>
        <p className="text-sm text-ink-2">Sent {agoIn(c.createdAt)}. If they accept, they will see {describeAccess(c.access)}.</p>
      </div>
      <div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => { withdrawRequest(c.id); toast('Request withdrawn'); }}>Withdraw</Button><Button size="sm" icon={Send} onClick={() => switchTo(pro.id, 'requests')}>Answer as {pro.name.split(' ')[0]}</Button></div>
    </article>
  );
}

function Member({ c }: { c: Connection }) {
  const me = useMe();
  const db = useDb();
  const pro = db.pros[c.proId];
  const first = pro.name.split(' ')[0];
  const [open, setOpen] = useState(false);
  const [ending, setEnding] = useState(false);
  const plan = c.kind === 'trainer' ? activeWorkoutPlan(db, me.id) : activeMealPlan(db, me.id);
  const theirs = plan?.proId === pro.id ? plan : undefined;
  const pack = pro.packages.find((p) => p.id === c.packageId);
  const feedback = db.feedback.filter((f) => f.userId === me.id && f.proId === pro.id).sort((a, b) => b.at - a.at);
  const shared = count(c.access);

  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-surface" data-member={pro.id}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:p-5">
        <Avatar person={pro} size={72} />
        <div className="min-w-[200px] flex-1">
          <h2 className="text-[21px]"><a href={`#pro-${pro.id}`} className="hover:underline">{pro.name}</a></h2>
          <p className="text-ink-2">{kindLabel(pro)}{c.respondedAt ? `, on your team since ${formatDate(keyOf(new Date(c.respondedAt)), 'short')}` : ''}</p>
          <p className="mt-1 text-sm">{theirs ? <a href={c.kind === 'trainer' ? '#workouts' : '#nutrition'} className="font-semibold text-brand-text underline-offset-4 hover:underline">{theirs.name}</a> : <span className="text-ink-2">No plan from {first} yet</span>}{pack && <span className="text-ink-2">, {pack.name} package</span>}</p>
        </div>
        <Button variant={open ? 'soft' : 'outline'} icon={shared ? Eye : EyeOff} aria-expanded={open} onClick={() => setOpen((o) => !o)}>{shared ? `Sees ${shared} of ${ACCESS_ITEMS.length + 1} areas` : 'Sees nothing'}</Button>
      </div>

      {open && (
        <div className="grid gap-5 border-t border-line bg-canvas p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div>
            <h3 className="mb-1 flex items-center gap-2 text-[17px]"><ShieldCheck size={19} className="text-good" aria-hidden />What {first} can see</h3>
            <p className="mb-3 text-sm text-ink-2">Changes apply as soon as you make them.</p>
            <div className="[&>div]:bg-surface"><AccessEditor value={c.access} firstName={first} onChange={(a) => setAccess(c.id, a)} /></div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" icon={EyeOff} disabled={!shared && !c.access.coordinate} onClick={() => { const before = c.access; setAccess(c.id, NO_ACCESS); toast(`${first} can no longer see your information`, { action: { label: 'Undo', run: () => setAccess(c.id, before) } }); }}>Stop sharing everything</Button>
              <Button size="sm" variant="outline" onClick={() => switchTo(pro.id, `client-${me.id}`)}>Check {first}’s screen</Button>
              <Button size="sm" variant="danger" icon={UserRoundX} onClick={() => setEnding(true)}>End connection</Button>
            </div>
          </div>
          <div>
            <h3 className="mb-3 text-[17px]">History</h3>
            <ol className="grid max-h-[340px] gap-3 overflow-y-auto border-l-2 border-line-2 pl-4 text-sm">{[...c.history].reverse().map((e, i) => <li key={i}><span className="block font-medium">{e.text}</span><span className="text-ink-2">{ago(e.at)}</span></li>)}</ol>
          </div>
        </div>
      )}

      {feedback.length > 0 && (
        <div className="border-t border-line p-4 sm:p-5">
          <h3 className="mb-3 text-[17px]">Feedback</h3>
          <ul className="grid gap-4 lg:grid-cols-2">
            {feedback.slice(0, 4).map((f) => <li key={f.id} className={cx('rounded-xl p-3.5', f.read ? 'bg-canvas' : 'bg-brand-soft')}><p className="flex items-center justify-between gap-3 text-sm"><strong className="flex items-center gap-2">{f.about}{!f.read && <Badge tone="brand" className="bg-surface!">New</Badge>}</strong><span className="shrink-0 text-ink-2">{ago(f.at)}</span></p><p className="mt-1 text-[15px] leading-snug">{f.text}</p></li>)}
          </ul>
        </div>
      )}

      {ending && (
        <Confirm title={`End your connection with ${pro.name}?`} confirm="End connection" danger onClose={() => setEnding(false)} onConfirm={() => { endConnection(c.id, me.id); toast(`${pro.name} left your team`); }}>
          {first} loses access straight away{theirs ? `, and ${theirs.name} leaves your schedule` : ''}. What you already logged stays with you.
        </Confirm>
      )}
    </article>
  );
}
