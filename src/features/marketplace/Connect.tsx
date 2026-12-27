/** Sending a request: package, message and exactly what will be shared. */
import { Check, Clock, Send, ShieldCheck, UserRoundPlus } from 'lucide-react';
import { useState } from 'react';
import { switchTo } from '../../app/DemoBar';
import { go } from '../../app/router';
import { Avatar } from '../../art/Portrait';
import { ACCESS_ITEMS, SCHEDULE_LEVELS, suggestedAccess } from '../../domain/access';
import { listed } from '../../domain/match';
import type { Access, Professional } from '../../domain/types';
import { signIn } from '../../store/actions/platform';
import { connectionBetween, sendRequest, withdrawRequest } from '../../store/actions/team';
import { toast, useAccount, useDb } from '../../store/store';
import { Button, LinkButton, rupees, Segmented } from '../../ui/basics';
import { Group, RadioCards, Switch, TextArea } from '../../ui/forms';
import { Confirm, Dialog } from '../../ui/overlays';

/** Privacy controls for one professional. Used when connecting and later in My team. */
export function AccessEditor({ value, onChange, firstName }: { value: Access; onChange: (a: Access) => void; firstName: string }) {
  return (
    <div className="divide-y divide-line rounded-2xl border border-line px-4">
      <div className="py-3">
        <p className="mb-2 text-[15px] font-semibold">Schedule</p>
        <Segmented className="w-full" label="Schedule access" value={value.schedule} options={SCHEDULE_LEVELS.map((l) => ({ id: l.value, label: l.label }))} onChange={(schedule) => onChange({ ...value, schedule })} />
        <p className="mt-1.5 text-sm text-ink-2">{value.schedule === 'none' ? `${firstName} cannot see your day.` : value.schedule === 'busy' ? `${firstName} sees when you are free, never what you are doing.` : `${firstName} sees the title and time of everything in your day.`}</p>
      </div>
      {ACCESS_ITEMS.map((i) => <Switch key={i.key} label={i.label} detail={i.detail} checked={value[i.key]} onChange={(on) => onChange({ ...value, [i.key]: on })} />)}
    </div>
  );
}

export function ConnectDialog({ pro, onClose }: { pro: Professional; onClose: () => void }) {
  const me = useAccount();
  const db = useDb();
  const first = pro.name.split(' ')[0];
  const [pack, setPack] = useState(pro.packages[0]?.id);
  const [message, setMessage] = useState('');
  const [access, setAccess] = useState<Access>(suggestedAccess(pro.role));
  const [error, setError] = useState('');

  // Visitors and other roles pick a client account first, then continue here.
  if (me?.role !== 'individual') {
    return (
      <Dialog title={`Connect with ${first}`} hint="Only individuals can send requests. Choose a demo client to continue." onClose={onClose}>
        <div className="grid gap-2">
          {Object.values(db.people).filter((p) => p.persona).map((p) => (
            <button key={p.id} type="button" onClick={() => signIn(p.id)} className="flex items-center gap-3 rounded-2xl border border-line-2 p-3 text-left transition hover:border-ink-3 hover:bg-sunken">
              <Avatar person={p} size={48} />
              <span className="flex-1"><span className="block font-semibold leading-tight">{p.name}</span><span className="text-sm text-ink-2">{p.persona}, {p.city}</span></span>
            </button>
          ))}
        </div>
        <p className="mt-4 text-sm text-ink-2">Or <a href="#register" onClick={onClose} className="font-semibold text-brand-text underline-offset-4 hover:underline">create your own account</a> with sample details.</p>
      </Dialog>
    );
  }

  const send = () => {
    if (message.trim().length < 10) {
      setError('Add a sentence about your goal so they can reply properly.');
      return;
    }
    sendRequest(me.id, pro.id, { message, packageId: pack, access });
    onClose();
    toast(`Request sent to ${pro.name}`, { action: { label: `Open ${first}’s account`, run: () => switchTo(pro.id, 'requests') } });
  };

  return (
    <Dialog
      wide title={`Connect with ${pro.name}`} hint="They can accept or decline. You pay nothing now." onClose={onClose}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button icon={Send} onClick={send}>Send request</Button></>}
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className="grid content-start gap-5">
          <Group label="Package you are interested in" hint="You can change this later.">
            <RadioCards name="package" columns={1} value={pack} onChange={setPack} options={pro.packages.map((p) => ({ id: p.id, label: `${p.name}, ${rupees(p.price)} a month`, detail: p.sessions }))} />
          </Group>
          <TextArea
            id="request-message" label="Your message" rows={4} maxLength={400} value={message} error={error} placeholder={pro.role === 'trainer' ? 'My goal, when I can train and any equipment I have' : 'What I usually eat, what I avoid and what I want to change'}
            onChange={(e) => { setMessage(e.target.value); setError(''); }}
          />
        </div>
        <div>
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><ShieldCheck size={17} className="text-good" aria-hidden />What {first} may see</p>
          <AccessEditor value={access} onChange={setAccess} firstName={first} />
          <p className="mt-2 text-sm text-ink-2">Shared only after they accept. Change or remove any of it whenever you like in My team.</p>
        </div>
      </div>
    </Dialog>
  );
}

/** The main action on a profile, which depends on where the relationship stands. */
export function ConnectButton({ pro, block }: { pro: Professional; block?: boolean }) {
  const db = useDb();
  const me = useAccount();
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const c = me?.role === 'individual' ? connectionBetween(db, me.id, pro.id) : undefined;
  if (c?.status === 'active') return <LinkButton to="team" variant="outline" icon={Check} block={block}>On your team</LinkButton>;
  if (c?.status === 'pending') {
    return (
      <>
        <Button variant="outline" icon={Clock} block={block} onClick={() => setAsking(true)}>Request sent</Button>
        {asking && (
          <Confirm title="Withdraw this request?" confirm="Withdraw request" danger onClose={() => setAsking(false)} onConfirm={() => { withdrawRequest(c.id); toast('Request withdrawn'); }}>
            {pro.name} has not replied yet. You can send a new request later.
          </Confirm>
        )}
      </>
    );
  }
  if (!listed(pro)) return null;
  return (
    <>
      <Button variant="accent" icon={UserRoundPlus} block={block} onClick={() => (me && me.role !== 'individual' && me.id === pro.id ? go('my-profile') : setOpen(true))}>Connect</Button>
      {open && <ConnectDialog pro={pro} onClose={() => setOpen(false)} />}
    </>
  );
}
