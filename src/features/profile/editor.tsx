/**
 * A long form made of parts. Sign-up shows the parts one after another
 * (auth/StepFlow.tsx) and a profile page shows them as tabs, with the same checks.
 */
import { Check, Undo2 } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { toast, useDraft } from '../../store/store';
import { Button, Card, PageHead, Tabs } from '../../ui/basics';
import { showFirstProblem, type Errors } from '../../ui/forms';

export interface PartProps<F> {
  form: F;
  set: (patch: Partial<F>) => void;
  errors: Errors;
}

export interface FormPart<F> {
  id: string;
  label: string;
  hint?: string;
  check: (form: F) => Errors;
  View: (props: PartProps<F>) => ReactNode;
}

export const passes = <F,>(part: FormPart<F>, form: F) => !Object.keys(part.check(form)).length;

export function ProfileEditor<F extends object>({ name, saved, parts, onSave, actions, children }: {
  /** Name of the unsaved draft. */
  name: string; saved: F; parts: FormPart<F>[]; onSave: (form: F) => void; actions?: ReactNode; children?: ReactNode;
}) {
  const [form, setForm, clear] = useDraft<F>(name, saved);
  const [open, setOpen] = useState(parts[0].id);
  const [tried, setTried] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const part = parts.find((p) => p.id === open) ?? parts[0];
  const changed = JSON.stringify(form) !== JSON.stringify(saved);

  const undo = () => {
    clear();
    setTried(false);
  };
  const save = () => {
    const broken = parts.filter((p) => !passes(p, form));
    if (!broken.length) {
      onSave(form);
      return undo();
    }
    setTried(true);
    if (!broken.includes(part)) setOpen(broken[0].id);
    toast(`Something in ${(broken.includes(part) ? part : broken[0]).label.toLowerCase()} needs a fix`, { tone: 'warn' });
    requestAnimationFrame(() => showFirstProblem(box.current));
  };

  return (
    <div ref={box}>
      <PageHead title="My profile" action={<>{actions}{changed && <Button variant="ghost" icon={Undo2} onClick={undo}>Undo changes</Button>}<Button icon={Check} disabled={!changed} onClick={save}>Save profile</Button></>} />
      {children}
      <Tabs label="Profile sections" value={part.id} onChange={setOpen} options={parts.map((p) => ({ id: p.id, label: p.label }))} />
      <Card className="max-w-[860px]" title={part.hint && part.label} hint={part.hint}><part.View form={form} errors={tried ? part.check(form) : {}} set={(patch) => setForm((f) => ({ ...f, ...patch }))} /></Card>
    </div>
  );
}
