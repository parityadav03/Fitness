/**
 * Pieces shared by log in, sign-up and password reset. All of it is simulated
 * inside this page: nothing is sent, and passwords and codes are never stored.
 */
import { ArrowRight, CircleUserRound, Eye, EyeOff, KeyRound, RefreshCw } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Avatar } from '../../art/Portrait';
import { findByEmail } from '../../store/actions/platform';
import { useDb } from '../../store/store';
import { Button, IconButton, Notice } from '../../ui/basics';
import { TextField } from '../../ui/forms';
import { Dialog } from '../../ui/overlays';

export const emailProblem = (email: string) => (/^\S+@\S+\.\S{2,}$/.test(email.trim()) ? undefined : 'Enter an email address like name@example.com');
export const passwordProblem = (password: string) => (password.length < 6 ? 'Use at least 6 characters' : undefined);

export function PasswordField({ id, label, value, onValue, error, hint }: { id: string; label: string; value: string; onValue: (v: string) => void; error?: string; hint?: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <TextField id={id} label={label} type={shown ? 'text' : 'password'} value={value} error={error} hint={hint} autoComplete="new-password" inputClass="pr-13" onChange={(e) => onValue(e.target.value)} />
      <IconButton icon={shown ? EyeOff : Eye} label={shown ? 'Hide password' : 'Show password'} size={19} onClick={() => setShown((s) => !s)} className="absolute right-0.5 top-7" />
    </div>
  );
}

/* ---------- one-time code ---------- */

const newCode = () => String(Math.floor(100000 + Math.random() * 900000));

/** Asks for a six-digit code and shows it on the page, because no message is really sent. */
export function CodeForm({ email, onDone, onBack }: { email: string; onDone: () => void; onBack: () => void }) {
  const [code, setCode] = useState(newCode);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string>();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (typed === code) return onDone();
    setError(typed.length < 6 ? 'Enter all six digits' : 'That code does not match');
  };
  return (
    <form onSubmit={submit} noValidate className="grid gap-4" data-testid="code-form">
      <p className="text-ink-2">In the finished product a code would go to <strong className="text-ink">{email}</strong>.</p>
      <Notice icon={KeyRound} action={<Button size="sm" variant="outline" onClick={() => { setTyped(code); setError(undefined); }}>Fill it in</Button>}>Nothing is sent in this demo. Your code is <strong className="num" data-testid="code">{code}</strong>.</Notice>
      <TextField
        id="code" label="Six-digit code" inputMode="numeric" autoComplete="off" maxLength={6} autoFocus inputClass="num h-14! text-[22px]! tracking-[0.35em]" value={typed} error={error}
        onChange={(e) => { setTyped(e.target.value.replace(/\D/g, '')); setError(undefined); }}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" iconEnd={ArrowRight}>Confirm</Button>
        <Button variant="ghost" icon={RefreshCw} onClick={() => { setCode(newCode()); setTyped(''); setError(undefined); }}>New code</Button>
        <Button variant="ghost" onClick={onBack}>Change email</Button>
      </div>
    </form>
  );
}

/* ---------- simulated Google ---------- */

export interface Identity {
  name: string;
  email: string;
}
const SAMPLES: Identity[] = [{ name: 'Meera Tandon', email: 'meera.tandon@mail.example' }, { name: 'Arnav Bose', email: 'arnav.bose@mail.example' }, { name: 'Gurleen Virk', email: 'gurleen.virk@mail.example' }];

/** Stands in for Google sign-in. It offers fictional people and never asks for an account. */
export function GoogleDemo({ purpose, onPick }: { purpose: 'log in' | 'sign up'; onPick: (who: Identity) => void }) {
  const [open, setOpen] = useState(false);
  const people = Object.values(useDb().people);
  const list = purpose === 'log in' ? people.filter((p) => p.persona) : SAMPLES.filter((s) => !findByEmail(s.email));
  return (
    <>
      <Button variant="outline" size="lg" block icon={CircleUserRound} onClick={() => setOpen(true)}>Continue with Google, demo</Button>
      {open && (
        <Dialog title="Simulated Google sign-in" hint="No Google page opens and no Google account is used. Pick a fictional person to continue." onClose={() => setOpen(false)}>
          <ul className="grid gap-2">
            {list.map((who) => {
              const person = people.find((p) => p.email === who.email);
              return (
                <li key={who.email}>
                  <button type="button" onClick={() => { setOpen(false); onPick(who); }} className="flex w-full items-center gap-3 rounded-2xl border border-line-2 p-3 text-left transition hover:border-ink-3 hover:bg-sunken">
                    {person ? <Avatar person={person} size={44} /> : <span className="grid size-11 place-items-center rounded-full bg-brand-soft font-display text-lg font-bold text-brand-text">{who.name[0]}</span>}
                    <span className="flex-1 leading-snug"><span className="block font-semibold">{who.name}</span><span className="block text-sm text-ink-2">{who.email}</span></span>
                    <ArrowRight size={18} className="text-ink-3" aria-hidden />
                  </button>
                </li>
              );
            })}
            {!list.length && <li className="text-ink-2">Every sample person already has an account. Use an email address instead.</li>}
          </ul>
        </Dialog>
      )}
    </>
  );
}

export const Or = () => <div className="flex items-center gap-3 text-sm text-ink-3"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>;
