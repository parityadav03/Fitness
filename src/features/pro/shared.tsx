/** Pieces used on several professional screens. */
import { ChevronRight, MessageSquareText, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { switchTo } from '../../app/DemoBar';
import { Avatar } from '../../art/Portrait';
import type { Followed } from '../../domain/clients';
import type { Kind, Person, Professional } from '../../domain/types';
import { sendFeedback } from '../../store/actions/team';
import { toast, useDb, usePro } from '../../store/store';
import { Button, Chip, LinkButton, Meter, Notice } from '../../ui/basics';
import { Group, TextArea } from '../../ui/forms';
import { Dialog } from '../../ui/overlays';

export const occupationText = (p: Pick<Person, 'age' | 'jobTitle' | 'city'>) => `${p.age}, ${p.jobTitle}, ${p.city}`;

export const itemsWord = (kind: Kind) => (kind === 'trainer' ? 'sessions' : 'planned meals');

/** "11 of 14 sessions" with a bar, or why there is nothing to show. */
export function FollowedBar({ value, kind, empty }: { value: Followed | undefined; kind: Kind; empty: string }) {
  if (!value || !value.planned) return <span className="text-sm text-ink-2">{empty}</span>;
  return (
    <span className="block">
      <span className="num mb-1 block text-sm"><strong>{Math.round(value.rate * 100)}%</strong> <span className="text-ink-2">{value.done} of {value.planned} {itemsWord(kind)}</span></span>
      <Meter value={value.rate} tone={kind === 'trainer' ? 'train' : 'meal'} label={`${value.done} of ${value.planned} ${itemsWord(kind)}`} />
    </span>
  );
}

/** Where a new professional stands with the admin team. */
export function VerificationNotice({ pro }: { pro: Professional }) {
  const db = useDb();
  if (pro.verification === 'verified') return null;
  const admin = Object.keys(db.admins)[0];
  return pro.verification === 'pending' ? (
    <Notice icon={ShieldCheck} className="mb-5" action={<Button size="sm" variant="outline" onClick={() => switchTo(admin, 'verification')}>Review it as the admin</Button>}>
      <strong>Your documents are being checked.</strong> Clients can find you once the admin team approves your profile.
    </Notice>
  ) : (
    <Notice tone="warn" icon={ShieldCheck} className="mb-5" action={<LinkButton size="sm" variant="outline" to="my-profile">Update and apply again</LinkButton>}>
      <strong>Your application needs changes.</strong> {pro.verificationNote}
    </Notice>
  );
}

const ABOUT: Record<Kind, string[]> = {
  trainer: ['Last workout', 'Form', 'Consistency', 'Recovery', 'Plan update'],
  nutritionist: ['This week’s meals', 'Protein', 'Portions', 'Water', 'Plan update'],
};

export function FeedbackDialog({ client, onClose, about: first }: { client: Pick<Person, 'id' | 'name'>; onClose: () => void; about?: string }) {
  const pro = usePro();
  const [about, setAbout] = useState(first ?? ABOUT[pro.role][0]);
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);
  const name = client.name.split(' ')[0];
  const topics = [...new Set([...(first ? [first] : []), ...ABOUT[pro.role]])];
  const send = () => {
    if (text.trim().length < 5) return setTried(true);
    sendFeedback(pro.id, client.id, about, text);
    toast(`${name} has your feedback`, { action: { label: `See it as ${name}`, run: () => switchTo(client.id, 'team') } });
    onClose();
  };
  return (
    <Dialog title={`Feedback for ${name}`} hint="Shows up in their Today page, My team and notifications" onClose={onClose} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button icon={MessageSquareText} onClick={send}>Send feedback</Button></>}>
      <div className="grid gap-5">
        <Group label="About"><div className="flex flex-wrap gap-2">{topics.map((t) => <Chip key={t} on={about === t} onClick={() => setAbout(t)}>{t}</Chip>)}</div></Group>
        <TextArea id="feedback-text" label="Message" rows={4} maxLength={400} value={text} data-autofocus error={tried && text.trim().length < 5 ? 'Write a sentence first' : undefined} placeholder="What went well, and one thing to change next time" onChange={(e) => setText(e.target.value)} />
      </div>
    </Dialog>
  );
}

/** Pick one of this professional's clients, for example to use a template. */
export function ClientPicker({ title, people, onPick, onClose }: { title: string; people: Pick<Person, 'id' | 'name' | 'portrait' | 'photoUrl' | 'jobTitle' | 'city' | 'age'>[]; onPick: (id: string) => void; onClose: () => void }) {
  return (
    <Dialog title={title} onClose={onClose}>
      <ul className="grid gap-2">
        {people.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => onPick(p.id)} className="flex w-full items-center gap-3 rounded-2xl border border-line-2 p-3 text-left transition hover:border-ink-3 hover:bg-sunken">
              <Avatar person={p} size={44} /><span className="flex-1 leading-tight"><span className="block font-semibold">{p.name}</span><span className="text-sm text-ink-2">{occupationText(p)}</span></span><ChevronRight size={18} className="text-ink-3" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {!people.length && <p className="text-ink-2">Accept a request first, then plans can be assigned.</p>}
    </Dialog>
  );
}
