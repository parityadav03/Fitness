/** How it works, pricing, about, for professionals and contact. */
import { ArrowRight, CalendarCheck, ClipboardList, HeartHandshake, MailCheck, Send, ShieldCheck, UserRoundSearch, Users } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { switchTo } from '../../app/DemoBar';
import { Avatar } from '../../art/Portrait';
import { Cover } from '../../art/scenes';
import { brand } from '../../config/brand';
import { sendContact } from '../../store/actions/platform';
import { useAccount, useDb, useDraft } from '../../store/store';
import { Button, Card, Empty, LinkButton, Soon } from '../../ui/basics';
import { SelectField, TextArea, TextField } from '../../ui/forms';
import { Plans } from './Plans';

const Title = ({ children, lead }: { children: ReactNode; lead: string }) => (
  <div className="max-w-[820px]"><h1 className="display text-[40px] sm:text-[60px]">{children}</h1><p className="mt-4 max-w-[58ch] text-lg text-ink-2 sm:text-[20px]">{lead}</p></div>
);

/* ---------- how it works ---------- */

const STEPS: { title: string; text: string; who: string; go: string; label: string; account: string }[] = [
  { who: 'You', title: 'Enter your routine', text: 'Work or college hours, travel, sleep and when you like to train. Meals are placed straight away.', go: 'schedule', label: 'See a finished day', account: 'anvita' },
  { who: 'You', title: 'Find a trainer and send a request', text: 'Filter by price, language or free hours. Choose what they may see before you send it.', go: 'professionals', label: 'Browse as Sahana', account: 'sahana' },
  { who: 'Trainer', title: 'Accept and write a plan', text: 'The trainer sees free and busy times, starts from a template and assigns sets, weights and rest.', go: 'requests', label: 'Open a trainer’s requests', account: 'vikrant-shetty' },
  { who: 'Nutritionist', title: 'Add meals that fit', text: 'The meal plan is checked against diet, allergies and food budget, and against the training plan when you allow it.', go: 'clients', label: 'Open a nutritionist’s clients', account: 'sharvari-joglekar' },
  { who: 'You', title: 'Follow one day', text: 'Both plans sit around your fixed hours. When something changes, you see the new day first and decide.', go: 'today', label: 'See Anvita’s today', account: 'anvita' },
  { who: 'Everyone', title: 'See how it went and adjust', text: 'Finished workouts and meals reach your professionals the same moment. They reply with feedback or a changed plan.', go: 'progress', label: 'See progress', account: 'anvita' },
];

export function HowItWorks() {
  return (
    <div>
      <Title lead="One person’s day, two professionals, and a schedule that keeps them in step. Each step opens the real screen in a demo account.">How {brand.name} works</Title>
      <ol className="mt-12 grid gap-0">
        {STEPS.map((s, i) => (
          <li key={s.title} className="grid gap-x-10 gap-y-3 border-t border-line py-7 md:grid-cols-[120px_1fr_auto] md:items-center">
            <span className="flex items-center gap-3 md:block"><span className="display num block text-[40px] text-brand-text">{i + 1}</span><span className="text-sm text-ink-2">{s.who}</span></span>
            <div><h2 className="text-[24px]">{s.title}</h2><p className="mt-1.5 max-w-[56ch] text-ink-2">{s.text}</p></div>
            <Button variant="outline" iconEnd={ArrowRight} className="justify-self-start" onClick={() => switchTo(s.account, s.go)}>{s.label}</Button>
          </li>
        ))}
      </ol>
      <Card className="mt-8 bg-sunken!" title="What the schedule will and will not do">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            ['Fixed means fixed', 'Work, classes, travel, sleep and anything you mark as fixed stay where they are.'],
            ['You always confirm', 'A change is shown as before and after. Nothing moves until you say so.'],
            ['Nothing disappears', 'If a workout or meal no longer fits, it is listed so you can move it to another day.'],
          ].map(([t, d]) => <div key={t}><h3 className="text-[17px]">{t}</h3><p className="mt-1 text-ink-2">{d}</p></div>)}
        </div>
      </Card>
    </div>
  );
}

/* ---------- pricing ---------- */

export function Pricing() {
  return (
    <div>
      <Title lead="Membership covers the app. Coaching packages are priced by each professional and start at about ₹1,200 a month.">Plans and pricing</Title>
      <div className="mt-10"><Plans /></div>
      <h2 className="mt-16 text-[26px]">How {brand.name} would earn</h2>
      <p className="mt-2 max-w-[62ch] text-ink-2">The business model behind the demo. Figures are assumptions for discussion, and only the first two exist as plans above.</p>
      <div className="mt-5 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Individual memberships', '₹299 and ₹599 a month', false], ['Professional memberships', '₹499 and ₹999 a month', false], ['Coaching commission', '10% of trainer packages', true], ['Nutrition commission', '10% of consultation packages', true],
          ['Assistant add-on', 'Part of the Pro plan', true], ['Corporate wellness', 'Per employee, yearly', true], ['Gym management', 'Per branch, monthly', true], ['Paid challenges', 'Entry fee, with prizes', true],
        ].map(([t, d, soon]) => <div key={t as string} className="bg-surface p-5"><h3 className="text-[17px]">{t}</h3><p className="mt-1 text-sm text-ink-2">{d}</p>{soon && <Soon className="mt-3" />}</div>)}
      </div>
    </div>
  );
}

/* ---------- about ---------- */

export function About() {
  const db = useDb();
  const faces = ['harkirat-bhullar', 'devika-marar', 'srijani-basu', 'hemang-vora', 'nandini-chauhan'];
  return (
    <div>
      <Title lead={`Most people do not lack a workout plan or a diet chart. They lack one that knows about the 9:30 stand-up, the metro ride and the family dinner. ${brand.name} starts from the day and brings the right people into it.`}>Good advice should fit into a Tuesday</Title>
      <Cover scene="trail" className="mt-10 h-56 rounded-3xl sm:h-80" />
      <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_1fr]">
        <div>
          <h2 className="text-[28px]">What we are building</h2>
          <p className="mt-3 max-w-[58ch] text-ink-2">Trainers, nutritionists and dietitians today, working from the same page as the person they help. Later: physiotherapists, psychologists, doctors and gyms, with the same rule that the person decides who sees what.</p>
          <div className="mt-6 flex -space-x-3">{faces.map((id) => db.pros[id] && <Avatar key={id} person={db.pros[id]} size={60} className="border-[3px] border-bg" />)}</div>
          <p className="mt-3 text-sm text-ink-2">Fictional professionals from the demo.</p>
        </div>
        <ul className="grid gap-5">
          {([
            [CalendarCheck, 'The day comes first', 'A plan that ignores working hours is a wish. We place every item in a real gap.'],
            [HeartHandshake, 'People, not just numbers', 'Charts help, but a person who notices that you skipped the snack twice helps more.'],
            [ShieldCheck, 'Private by default', 'Nothing is shared until you switch it on, for one professional at a time.'],
            [Users, 'For every kind of beginner', 'Hostel food, night shifts, home workouts and tight budgets are normal here.'],
          ] as const).map(([Icon, t, d]) => <li key={t} className="flex gap-4"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand-text"><Icon size={22} aria-hidden /></span><div><h3 className="text-[18px]">{t}</h3><p className="mt-0.5 text-ink-2">{d}</p></div></li>)}
        </ul>
      </div>
      <div className="mt-14 flex flex-wrap gap-2"><LinkButton to="register">Get started</LinkButton><LinkButton to="contact" variant="outline">Contact us</LinkButton></div>
    </div>
  );
}

/* ---------- for professionals ---------- */

export function ForProfessionals() {
  const db = useDb();
  const rajeev = db.people.rajeev;
  return (
    <div>
      <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <Title lead="Set your packages and hours, accept the clients you want, and write plans that already respect their day.">Spend your time coaching, not chasing</Title>
          <div className="mt-7 flex flex-wrap gap-2"><LinkButton to="register-trainer" size="lg">Join as a trainer</LinkButton><LinkButton to="register-nutritionist" size="lg" variant="outline">Join as a nutritionist</LinkButton></div>
        </div>
        <div className="rounded-3xl bg-panel p-5 text-on-panel sm:p-7">
          <p className="text-sm text-on-panel-2">What you see the same evening</p>
          <div className="mt-4 flex items-center gap-3">{rajeev && <Avatar person={rajeev} size={56} />}<div className="leading-tight"><p className="text-lg font-semibold">Rajeev finished Whole body A</p><p className="text-on-panel-2">92% of sets, effort 7 of 10</p></div></div>
          <p className="mt-4 rounded-xl bg-panel-2 px-4 py-3">“Knees felt fine this time.”</p>
          <p className="mt-4 text-on-panel-2">Reply with feedback, change Friday’s weights, and his schedule updates.</p>
        </div>
      </div>
      <div className="mt-16 grid gap-x-10 gap-y-9 md:grid-cols-2">
        {([
          [UserRoundSearch, 'Be found by the right people', 'Clients filter by goal, language, price and free hours, so requests already fit how you work.'],
          [ClipboardList, 'Build a plan in minutes', 'Start from a template, adjust sets or dishes, and see warnings for allergies, diet and budget before you send it.'],
          [HeartHandshake, 'Work with the other expert', 'When the client agrees, trainers and nutritionists see each other’s plans and leave notes.'],
          [ShieldCheck, 'Clear consent', 'You see exactly what the client chose to share, and you are told when it changes.'],
        ] as const).map(([Icon, t, d]) => <div key={t} className="flex gap-4"><Icon size={26} className="mt-1 shrink-0 text-brand-text" aria-hidden /><div><h2 className="text-[21px]">{t}</h2><p className="mt-1 max-w-[46ch] text-ink-2">{d}</p></div></div>)}
      </div>
      <Card className="mt-14" title="How joining works">
        <ol className="grid gap-5 md:grid-cols-4">
          {[['Tell us about your work', 'Experience, services, packages and hours'], ['Add documents', 'Simulated in this demo, no files leave your device'], ['An admin reviews it', 'You can do this yourself: switch to the admin account'], ['Your profile goes live', 'It appears in search and can receive requests']].map(([t, d], i) => <li key={t}><span className="num font-display text-[26px] font-bold text-brand-text">{i + 1}</span><h3 className="text-[16px]">{t}</h3><p className="text-sm text-ink-2">{d}</p></li>)}
        </ol>
      </Card>
      <h2 className="mb-5 mt-16 text-[30px]">Professional plans</h2>
      <Plans start="professional" />
    </div>
  );
}

/* ---------- contact ---------- */

interface Message { name: string; email: string; topic: string; text: string }
const TOPICS = ['Using the product', 'Joining as a professional', 'Corporate wellness', 'Partnership or investment', 'Something else'];

export function Contact() {
  const me = useAccount();
  const admin = Object.values(useDb().admins)[0];
  const [form, setForm, clear] = useDraft<Message>('contact', { name: me?.name ?? '', email: me?.email ?? '', topic: TOPICS[0], text: '' });
  const [errors, setErrors] = useState<Partial<Message>>({});
  const [sent, setSent] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const found: Partial<Message> = {};
    if (form.name.trim().length < 2) found.name = 'Enter your name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) found.email = 'Enter an email address like name@example.com';
    if (form.text.trim().length < 10) found.text = 'Write at least a sentence';
    setErrors(found);
    if (Object.keys(found).length) return;
    sendContact(form.name, form.topic, form.text);
    clear();
    setSent(true);
  };
  const put = (patch: Partial<Message>) => setForm((f) => ({ ...f, ...patch }));
  return (
    <div className="grid gap-10 lg:grid-cols-2">
      <div>
        <Title lead="Questions, partnerships or a feature you would like to see.">Contact us</Title>
        <p className="mt-6 text-ink-2">In this demo, messages go to the admin account and nowhere else. No email is sent.</p>
      </div>
      {sent ? (
        <Empty icon={MailCheck} title="Message delivered to the admin account" action={<><Button onClick={() => admin && switchTo(admin.id, 'activity')}>Read it as the admin</Button><Button variant="outline" onClick={() => setSent(false)}>Write another</Button></>} />
      ) : (
        <Card>
          <form onSubmit={submit} noValidate className="grid gap-4">
            <TextField id="c-name" label="Name" value={form.name} error={errors.name} onChange={(e) => put({ name: e.target.value })} />
            <TextField id="c-email" label="Email" type="email" value={form.email} error={errors.email} hint="Any address works here" onChange={(e) => put({ email: e.target.value })} />
            <SelectField id="c-topic" label="Topic" value={form.topic} onChange={(e) => put({ topic: e.target.value })} options={TOPICS.map((t) => ({ value: t, label: t }))} />
            <TextArea id="c-text" label="Message" rows={5} value={form.text} error={errors.text} onChange={(e) => put({ text: e.target.value })} />
            <Button type="submit" icon={Send} className="justify-self-start">Send message</Button>
          </form>
        </Card>
      )}
    </div>
  );
}
