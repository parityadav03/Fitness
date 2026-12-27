/** Sign-up, one part at a time. The unfinished form survives a reload. */
import { ArrowLeft, ArrowRight, Check, MailCheck } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { findByEmail } from '../../store/actions/platform';
import { useDraft } from '../../store/store';
import { Button, cx, Meter, Notice, TextLink } from '../../ui/basics';
import { showFirstProblem, TextField, type Errors } from '../../ui/forms';
import { passes, type FormPart } from '../profile/editor';
import { CodeForm, emailProblem, GoogleDemo, Or, PasswordField, passwordProblem } from './parts';

interface Flow<F> {
  step: number;
  /** The address has been confirmed with a code or the simulated Google sign-in. */
  verified: boolean;
  form: F;
}

export function StepFlow<F extends { name: string; email: string }>({ name, title, initial, parts, finishLabel, onFinish }: {
  /** Name of the unsaved draft. */
  name: string; title: string; initial: F; parts: FormPart<F>[]; finishLabel: string; onFinish: (form: F) => void;
}) {
  const [flow, setFlow, clear] = useDraft<Flow<F>>(name, { step: 0, verified: false, form: initial });
  const [tried, setTried] = useState(false);
  const box = useRef<HTMLFormElement>(null);
  const { step, form } = flow;
  const total = parts.length + 1;
  const part = step > 0 ? parts[step - 1] : undefined;
  const titles = ['Account', ...parts.map((p) => p.label)];
  const share = step / total;

  const move = (to: number, patch: Partial<Flow<F>> = {}) => {
    setTried(false);
    setFlow((f) => ({ ...f, ...patch, step: to }));
    scrollTo({ top: 0 });
  };
  const next = (e: FormEvent) => {
    e.preventDefault();
    if (!part) return;
    if (!passes(part, form)) {
      setTried(true);
      requestAnimationFrame(() => showFirstProblem(box.current));
      return;
    }
    if (step < parts.length) return move(step + 1);
    onFinish(form);
    // The page has moved on by then, so the form never flashes back to its first step.
    setTimeout(clear, 500);
  };

  return (
    <div className="mx-auto grid max-w-[1040px] gap-x-14 gap-y-6 lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="lg:sticky lg:top-36 lg:self-start">
        <h1 className="text-[28px] sm:text-[32px]">{title}</h1>
        <p className="mt-3 text-sm text-ink-2"><span className="lg:hidden">Step {step + 1} of {total}. </span>Profile {Math.round(share * 100)}% complete</p>
        <Meter value={share} label="Profile completion" className="mt-2" />
        <ol className="mt-5 hidden gap-0.5 lg:grid">
          {titles.map((t, i) => {
            const mark = <span className={cx('num grid size-7 shrink-0 place-items-center rounded-full text-sm', i < step ? 'bg-good-soft text-good' : i === step ? 'bg-invert text-on-invert' : 'border border-line-2 text-ink-3')}>{i < step ? <Check size={15} strokeWidth={3} aria-label="Done" /> : i + 1}</span>;
            const look = 'flex h-11 w-full items-center gap-3 rounded-xl px-1.5 text-left text-[15px] font-semibold';
            return <li key={t} aria-current={i === step ? 'step' : undefined}>{i < step ? <button type="button" onClick={() => move(i)} className={cx(look, 'text-ink-2 hover:bg-sunken hover:text-ink')}>{mark}{t}</button> : <span className={cx(look, i > step && 'text-ink-3')}>{mark}{t}</span>}</li>;
          })}
        </ol>
      </aside>

      {part ? (
        <form ref={box} onSubmit={next} noValidate>
          <h2 className="text-[26px]">{part.label}</h2>
          {part.hint && <p className="mt-1 text-ink-2">{part.hint}</p>}
          <div className="mt-6"><part.View form={form} errors={tried ? part.check(form) : {}} set={(patch) => setFlow((f) => ({ ...f, form: { ...f.form, ...patch } }))} /></div>
          <div className="mt-9 flex items-center justify-between gap-3 border-t border-line pt-5">
            <Button variant="ghost" size="lg" icon={ArrowLeft} className="-ml-4" onClick={() => move(step - 1)}>Back</Button>
            <Button type="submit" size="lg" variant={step === parts.length ? 'accent' : 'primary'} iconEnd={step === parts.length ? Check : ArrowRight}>{step === parts.length ? finishLabel : 'Continue'}</Button>
          </div>
        </form>
      ) : flow.verified ? (
        <div className="max-w-[460px]">
          <h2 className="text-[26px]">Account</h2>
          <Notice tone="good" icon={MailCheck} className="mt-5"><strong>{form.email}</strong> is confirmed.</Notice>
          <div className="mt-5 flex flex-wrap gap-2"><Button size="lg" iconEnd={ArrowRight} onClick={() => move(1)}>Continue</Button><Button size="lg" variant="ghost" onClick={() => setFlow((f) => ({ ...f, verified: false }))}>Use another email</Button></div>
        </div>
      ) : (
        <Account email={form.email} onDone={(who) => move(1, { verified: true, form: { ...form, email: who.email, name: form.name || who.name } })} />
      )}
    </div>
  );
}

function Account({ email: start, onDone }: { email: string; onDone: (who: { email: string; name: string }) => void }) {
  const [email, setEmail] = useState(start);
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [checking, setChecking] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const found: Errors = { email: emailProblem(email) ?? (findByEmail(email) && 'This email already has an account. Log in instead.'), password: passwordProblem(password) };
    setErrors(found);
    if (!found.email && !found.password) setChecking(true);
  };
  return (
    <div className="max-w-[460px]">
      <h2 className="text-[26px]">{checking ? 'Confirm your email' : 'Account'}</h2>
      <div className="mt-6">
        {checking ? <CodeForm email={email.trim()} onBack={() => setChecking(false)} onDone={() => onDone({ email: email.trim(), name: '' })} /> : (
          <div className="grid gap-5">
            <GoogleDemo purpose="sign up" onPick={onDone} />
            <Or />
            <form onSubmit={submit} noValidate className="grid gap-4">
              <TextField id="email" label="Email" type="email" autoComplete="off" placeholder="name@example.com" value={email} error={errors.email} hint="Made-up addresses are fine" onChange={(e) => setEmail(e.target.value)} />
              <PasswordField id="password" label="Password" value={password} onValue={setPassword} error={errors.password} hint="At least 6 characters. It is not saved, and please do not use a real one." />
              <Button type="submit" size="lg" iconEnd={ArrowRight}>Continue</Button>
            </form>
            <p className="text-sm text-ink-2">Already have an account? <TextLink to="login">Log in</TextLink></p>
          </div>
        )}
      </div>
    </div>
  );
}
