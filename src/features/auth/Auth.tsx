/** Log in, reset a password and choose what kind of account to create. */
import { ArrowRight, CircleCheck } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { roleLabel, switchTo } from '../../app/DemoBar';
import { Avatar } from '../../art/Portrait';
import { Cover } from '../../art/scenes';
import { brand } from '../../config/brand';
import type { CoverScene } from '../../domain/types';
import { findByEmail } from '../../store/actions/platform';
import { accountIn, useDb } from '../../store/store';
import { Button, LinkButton, TextLink } from '../../ui/basics';
import { TextField, type Errors } from '../../ui/forms';
import { CodeForm, emailProblem, GoogleDemo, Or, PasswordField, passwordProblem } from './parts';

/* ---------- log in ---------- */

const DEMO = ['anvita', 'farhan', 'sahana', 'vikrant-shetty', 'sharvari-joglekar', 'revati-nambisan'];
const unknown = 'No account uses this email. Check the spelling, or create an account.';

export function Login() {
  const db = useDb();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const account = findByEmail(email);
    const found: Errors = { email: emailProblem(email) ?? (account ? undefined : unknown), password: passwordProblem(password) };
    setErrors(found);
    if (account && !found.email && !found.password) switchTo(account.id);
  };
  return (
    <div className="mx-auto grid max-w-[1000px] gap-x-16 gap-y-12 lg:grid-cols-2">
      <div className="max-w-[440px]">
        <h1 className="text-[34px]">Log in</h1>
        <div className="mt-6 grid gap-5">
          <GoogleDemo purpose="log in" onPick={(who) => { const account = findByEmail(who.email); if (account) switchTo(account.id); }} />
          <Or />
          <form onSubmit={submit} noValidate className="grid gap-4">
            <TextField id="email" label="Email" type="email" autoComplete="off" placeholder="name@example.com" value={email} error={errors.email} onChange={(e) => setEmail(e.target.value)} />
            <PasswordField id="password" label="Password" value={password} onValue={setPassword} error={errors.password} hint="Any 6 characters work in this demo. Please do not type a real password." />
            <Button type="submit" size="lg">Log in</Button>
          </form>
          <p className="flex flex-wrap justify-between gap-2 text-sm"><TextLink to="forgot-password">Forgot password?</TextLink><span className="text-ink-2">New here? <TextLink to="register">Create an account</TextLink></span></p>
        </div>
      </div>
      <div>
        <h2 className="text-[22px]">Or step into a demo account</h2>
        <ul className="mt-4 grid gap-2">
          {DEMO.map((id) => {
            const a = accountIn(db, id);
            return a && (
              <li key={id}>
                <button type="button" onClick={() => switchTo(id)} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left transition hover:border-ink-3">
                  <Avatar person={a} size={46} />
                  <span className="flex-1 leading-snug"><span className="block font-semibold">{a.name}</span><span className="block text-sm text-ink-2">{roleLabel(a)}</span></span>
                  <ArrowRight size={18} className="text-ink-3" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/* ---------- forgot password ---------- */

const Narrow = ({ title, children }: { title: string; children: ReactNode }) => <div className="mx-auto max-w-[460px]"><h1 className="mb-6 text-[34px]">{title}</h1>{children}</div>;

export function ForgotPassword() {
  const [stage, setStage] = useState<'email' | 'code' | 'password' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [first, setFirst] = useState('');
  const [again, setAgain] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  const ask = (e: FormEvent) => {
    e.preventDefault();
    const found: Errors = { email: emailProblem(email) ?? (findByEmail(email) ? undefined : unknown) };
    setErrors(found);
    if (!found.email) setStage('code');
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    const found: Errors = { first: passwordProblem(first), again: first === again ? undefined : 'The two passwords are different' };
    setErrors(found);
    if (!found.first && !found.again) setStage('done');
  };

  if (stage === 'done') {
    return (
      <Narrow title="Password changed">
        <p className="flex gap-3 text-ink-2"><CircleCheck size={24} className="shrink-0 text-good" aria-hidden />This demo never keeps passwords, so any 6 characters will let you in.</p>
        <LinkButton to="login" size="lg" className="mt-6">Go to log in</LinkButton>
      </Narrow>
    );
  }
  if (stage === 'password') {
    return (
      <Narrow title="Choose a new password">
        <form onSubmit={save} noValidate className="grid gap-4">
          <PasswordField id="new-password" label="New password" value={first} onValue={setFirst} error={errors.first} hint="Please do not use a real one." />
          <PasswordField id="again" label="Type it again" value={again} onValue={setAgain} error={errors.again} />
          <Button type="submit" size="lg">Change password</Button>
        </form>
      </Narrow>
    );
  }
  return (
    <Narrow title="Reset your password">
      {stage === 'code' ? <CodeForm email={email.trim()} onBack={() => setStage('email')} onDone={() => setStage('password')} /> : (
        <form onSubmit={ask} noValidate className="grid gap-4">
          <TextField id="email" label="Email" type="email" autoComplete="off" placeholder="name@example.com" value={email} error={errors.email} hint="Try anvita.kelkar@dayform.example" onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit" size="lg">Get a code</Button>
          <p className="text-sm text-ink-2">Remembered it? <TextLink to="login">Log in</TextLink></p>
        </form>
      )}
    </Narrow>
  );
}

/* ---------- choose a role ---------- */

const ROLES: { to: string; title: string; text: string; time: string; scene: CoverScene }[] = [
  { to: 'register-individual', title: 'I want to get healthier', text: 'Enter your routine, get a day that works, and add a trainer or nutritionist when you are ready.', time: 'Six short steps', scene: 'trail' },
  { to: 'register-trainer', title: 'I am a fitness trainer', text: 'Set packages and hours, take on clients and write workout plans that fit their day.', time: 'Seven steps, then a check by the admin team', scene: 'gym' },
  { to: 'register-nutritionist', title: 'I am a nutritionist', text: 'Build meal plans from Indian foods, checked against diet, allergies and budget.', time: 'Seven steps, then a check by the admin team', scene: 'kitchen' },
];

export function Register() {
  return (
    <div>
      <h1 className="display max-w-[16ch] text-[40px] sm:text-[54px]">How will you use {brand.name}?</h1>
      <ul className="mt-9 grid gap-5 md:grid-cols-3">
        {ROLES.map((r) => (
          <li key={r.to}>
            <a href={`#${r.to}`} className="group flex h-full flex-col overflow-hidden rounded-3xl border border-line-2 bg-surface transition hover:border-ink-3 hover:shadow-float">
              <Cover scene={r.scene} className="h-40" />
              <span className="flex flex-1 flex-col p-5">
                <span className="font-display text-[23px] font-bold leading-tight">{r.title}</span>
                <span className="mt-2 text-ink-2">{r.text}</span>
                <span className="mt-auto flex items-center justify-between gap-3 pt-5 text-sm text-ink-2">{r.time}<ArrowRight size={20} className="shrink-0 text-ink transition group-hover:translate-x-1" aria-hidden /></span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-7 text-ink-2">Already have an account? <TextLink to="login">Log in</TextLink></p>
    </div>
  );
}
