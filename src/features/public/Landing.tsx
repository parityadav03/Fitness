/** The public home page. */
import { ArrowRight, EyeOff, Search } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { browse } from '../../app/PublicShell';
import { Avatar } from '../../art/Portrait';
import { Cover, Skyline } from '../../art/scenes';
import { brand } from '../../config/brand';
import { filterPros, listed, NO_FILTERS, type ProFilters } from '../../domain/match';
import { clock } from '../../domain/time';
import type { CoverScene, Kind } from '../../domain/types';
import { useDb } from '../../store/store';
import { Button, cx, Details, LinkButton, Segmented } from '../../ui/basics';
import { SearchField, Switch } from '../../ui/forms';
import { CATEGORY } from '../../ui/categories';
import { ProCard } from '../marketplace/ProCard';
import { DayPreview } from './DayPreview';
import { Plans } from './Plans';

const Section = ({ id, title, lead, action, children, className }: { id?: string; title: string; lead?: string; action?: ReactNode; children: ReactNode; className?: string }) => (
  <section id={id} className={cx('mx-auto max-w-[1240px] px-4 pt-20 sm:px-6 sm:pt-28', className)}>
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="max-w-[720px]"><h2 className="display text-[34px] sm:text-[46px]">{title}</h2>{lead && <p className="mt-3 max-w-[60ch] text-lg text-ink-2">{lead}</p>}</div>
      {action}
    </div>
    {children}
  </section>
);

/* ---------- hero ---------- */

const QUICK: [string, Partial<ProFilters>][] = [
  ['Fat loss', { specialisation: 'Fat loss' }], ['Yoga', { specialisation: 'Yoga' }], ['Half marathon', { text: 'half marathon' }], ['Student budget', { text: 'student' }],
];

function Hero() {
  const [text, setText] = useState('');
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const search = (e: FormEvent) => {
    e.preventDefault();
    browse({ text, kind });
  };
  return (
    <section className="relative bg-sky text-sky-ink">
      <div className="absolute inset-x-0 bottom-0 h-[560px] overflow-hidden sm:h-[520px]"><Skyline className="absolute bottom-0 left-1/2 h-full w-[max(100%,1100px)] -translate-x-1/2" /></div>
      <div className="relative mx-auto max-w-[1240px] px-4 pt-8 sm:px-6 sm:pt-12">
        <h1 className="display max-w-[24ch] text-[clamp(40px,6.4vw,82px)] leading-none!">Your trainer, nutritionist and calendar on one page.</h1>
        <p className="mt-5 max-w-[52ch] text-[18px] font-medium leading-snug sm:text-[20px]">{brand.name} fits every workout and meal around the day you already have. When a meeting lands, the plan moves with it.</p>
        <form onSubmit={search} role="search" className="mt-7 flex max-w-[640px] flex-col gap-2 rounded-[20px] bg-surface p-2 text-ink shadow-float sm:flex-row">
          <SearchField id="hero-search" className="flex-1 [&_input]:border-transparent" label="Search professionals" placeholder="Goal, city or language" value={text} onValue={setText} />
          <select aria-label="Profession" value={kind} onChange={(e) => setKind(e.target.value as Kind | 'all')} className="h-12 rounded-xl border-line bg-surface px-3 text-ink sm:rounded-none sm:border-l">
            <option value="all">Anyone</option><option value="trainer">Trainers</option><option value="nutritionist">Nutritionists</option>
          </select>
          <Button type="submit" icon={Search} className="h-12">Search</Button>
        </form>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-[15px] font-semibold">
          {QUICK.map(([label, f]) => <button key={label} type="button" onClick={() => browse(f)} className="h-10 rounded-xl border border-current/45 px-3.5 transition hover:bg-black/10">{label}</button>)}
        </div>
        <div className="mt-3 translate-y-14 sm:mt-6 sm:translate-y-20"><DayPreview /></div>
      </div>
    </section>
  );
}

/* ---------- how the pieces meet ---------- */

const Line = ({ time, title, by, category }: { time: string; title: string; by?: string; category: keyof typeof CATEGORY }) => {
  const c = CATEGORY[category];
  return (
    <li className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
      <span className={cx('grid size-10 shrink-0 place-items-center rounded-xl', c.soft)}><c.icon size={18} aria-hidden /></span>
      <span className="flex-1 leading-tight"><span className="block font-semibold">{title}</span>{by && <span className="text-sm text-ink-2">{by}</span>}</span>
      <span className="num text-sm text-ink-2">{time}</span>
    </li>
  );
};

function Pieces() {
  const { pros } = useDb();
  const team = [pros['vikrant-shetty'], pros['sharvari-joglekar']];
  const box = 'mt-5 rounded-2xl border border-line bg-surface p-4';
  return (
    <Section title="Three people, one plan for the day" lead="Most fitness plans fail on an ordinary Tuesday. Yours starts from that Tuesday.">
      <div className="grid gap-x-8 gap-y-12 lg:grid-cols-3">
        <div>
          <h3 className="text-[22px]">Say what your day looks like</h3>
          <p className="mt-2 text-ink-2">Work or classes, travel, sleep, and the hours you would rather train. Two minutes, once.</p>
          <ul className={box}>
            <Line time="6:30 AM" title="Wake up" category="sleep" /><Line time="9:30 to 6:00" title="Office" by="Monday to Friday" category="work" /><Line time="40 min" title="Each way" category="commute" />
          </ul>
        </div>
        <div>
          <h3 className="text-[22px]">Choose who helps you</h3>
          <p className="mt-2 text-ink-2">Connect with a trainer, a nutritionist or both. They see what you allow, and each other’s plans if you agree.</p>
          <div className={cx(box, 'grid gap-4')}>
            {team.map((p) => p && (
              <a key={p.id} href={`#pro-${p.id}`} className="flex items-center gap-3 rounded-xl"><Avatar person={p} size={52} /><span className="leading-tight"><span className="block font-semibold">{p.name}</span><span className="text-sm text-ink-2">{p.role === 'trainer' ? 'Trainer' : 'Nutritionist'}, {p.city}</span></span></a>
            ))}
            <p className="rounded-xl bg-sunken px-3.5 py-3 text-sm">“She is hungry by 7 PM. Can we move some carbohydrate into the snack?” <span className="text-ink-2">Vikrant to Sharvari</span></p>
          </div>
        </div>
        <div>
          <h3 className="text-[22px]">Follow one schedule</h3>
          <p className="mt-2 text-ink-2">Workouts and meals land in the gaps you really have. Tick them off and your team sees how it went.</p>
          <ul className={box}>
            <Line time="5:00 PM" title="Roasted chana and chai" by="From Sharvari" category="meal" /><Line time="7:00 PM" title="Push and pull" by="From Vikrant" category="training" /><Line time="8:00 PM" title="Palak paneer and roti" by="From Sharvari" category="meal" />
          </ul>
        </div>
      </div>
      <div className="mt-8"><LinkButton to="how-it-works" variant="outline" iconEnd={ArrowRight}>See how it works</LinkButton></div>
    </Section>
  );
}

/* ---------- services ---------- */

const SERVICES: { title: string; line: string; scene: CoverScene; filters: Partial<ProFilters> }[] = [
  { title: 'Strength and fat loss', line: 'Plans for desk workers, beginners and lifters', scene: 'gym', filters: { kind: 'trainer', text: 'strength' } },
  { title: 'Everyday nutrition', line: 'Indian meals within your budget and taste', scene: 'kitchen', filters: { kind: 'nutritionist' } },
  { title: 'Yoga and mobility', line: 'For stiff backs and better sleep', scene: 'yoga', filters: { text: 'mobility' } },
  { title: 'Running and endurance', line: 'From a first 5K to a faster half', scene: 'trail', filters: { text: 'endurance' } },
  { title: 'Plant-based and special diets', line: 'Vegan, Jain, family and hostel food', scene: 'market', filters: { kind: 'nutritionist', text: 'diets' } },
  { title: 'Sport conditioning', line: 'Football, dance and fast sessions', scene: 'court', filters: { text: 'conditioning' } },
];

function Services() {
  const db = useDb();
  const pros = Object.values(db.pros).filter(listed);
  return (
    <Section id="services" title="Help for the goal you have now">
      <div className="grid gap-x-4 gap-y-7 sm:grid-cols-2 lg:grid-cols-6">
        {SERVICES.map((s, i) => (
          <button key={s.title} type="button" onClick={() => browse(s.filters)} className={cx('group text-left', i < 2 ? 'lg:col-span-3' : 'lg:col-span-2', i === 5 && 'lg:hidden')}>
            <Cover scene={s.scene} className={cx('rounded-2xl transition duration-300 group-hover:brightness-105', i < 2 ? 'h-52 lg:h-72' : 'h-52')} />
            <span className="mt-3 flex items-baseline justify-between gap-3"><span className="font-display text-[20px] font-bold group-hover:underline">{s.title}</span><span className="num shrink-0 text-sm text-ink-2">{filterPros(pros, { ...NO_FILTERS, ...s.filters }).length} available</span></span>
            <span className="block text-ink-2">{s.line}</span>
          </button>
        ))}
      </div>
      <p className="mt-8 text-[15px] text-ink-2">Doctors, physiotherapists, psychologists and gyms are planned for a later release.</p>
    </Section>
  );
}

function Featured() {
  const db = useDb();
  const [kind, setKind] = useState<Kind>('trainer');
  const top = filterPros(Object.values(db.pros), { ...NO_FILTERS, kind, sort: 'rating' }).slice(0, 4);
  return (
    <Section
      title="Meet a few of them" lead="Sample profiles with fictional people, so you can see how choosing works."
      action={<Segmented label="Featured" value={kind} onChange={setKind} options={[{ id: 'trainer', label: 'Trainers' }, { id: 'nutritionist', label: 'Nutritionists' }]} />}
    >
      <div className="no-bar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:px-0 lg:grid-cols-4">
        {top.map((p) => <div key={p.id} className="flex w-[290px] shrink-0 snap-center sm:w-auto [&>article]:w-full"><ProCard pro={p} /></div>)}
      </div>
      <div className="mt-6"><Button variant="outline" iconEnd={ArrowRight} onClick={() => browse({ kind })}>See all {kind === 'trainer' ? 'trainers' : 'nutritionists'}</Button></div>
    </Section>
  );
}

/* ---------- privacy ---------- */

function Privacy() {
  const [on, setOn] = useState({ food: true, body: true, sleep: false, day: true });
  const pro = useDb().pros['sharvari-joglekar'];
  const row = (key: keyof typeof on, label: string, value: ReactNode) => (
    <div className="flex min-h-[60px] items-center justify-between gap-4 border-b border-line py-2.5 last:border-0">
      <span className="text-ink-2">{label}</span>
      {on[key] ? <span className="num text-right font-semibold">{value}</span> : <span className="inline-flex items-center gap-1.5 text-sm text-ink-3"><EyeOff size={16} aria-hidden />Not shared</span>}
    </div>
  );
  return (
    <section className="mt-20 bg-panel text-on-panel sm:mt-28">
      <div className="mx-auto grid max-w-[1240px] items-center gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2 className="display text-[34px] sm:text-[46px]">Your health data stays yours</h2>
          <p className="mt-3 max-w-[50ch] text-lg text-on-panel-2">Every professional gets their own set of permissions. Change your mind and the information disappears from their screen at once.</p>
          <div className="mt-6 max-w-[480px] divide-y divide-white/12 [&_label_span+span]:text-on-panel-2!">
            <Switch label="Food log" detail="Meals, calories, protein and water" checked={on.food} onChange={(food) => setOn({ ...on, food })} />
            <Switch label="Body measurements" detail="Weight history" checked={on.body} onChange={(body) => setOn({ ...on, body })} />
            <Switch label="Sleep and steps" detail="Hours slept and daily movement" checked={on.sleep} onChange={(sleep) => setOn({ ...on, sleep })} />
            <Switch label="Free or busy times" detail="Never what you are doing" checked={on.day} onChange={(day) => setOn({ ...on, day })} />
          </div>
        </div>
        <div className="rounded-3xl bg-surface p-5 text-ink sm:p-7" aria-live="polite">
          <div className="mb-3 flex items-center gap-3 border-b border-line pb-4">{pro && <Avatar person={pro} size={48} />}<div className="leading-tight"><p className="font-semibold">What {pro?.name.split(' ')[0] ?? 'your nutritionist'} sees</p><p className="text-sm text-ink-2">Sample client</p></div></div>
          {row('food', 'Protein yesterday', '71 g of 75 g')}{row('body', 'Weight this month', '71.2 kg, down 1.1 kg')}{row('sleep', 'Sleep last night', '6 h 50 min')}{row('day', 'Free this evening', `${clock(1125)} to ${clock(1200)}`)}
        </div>
      </div>
    </section>
  );
}

/* ---------- voices, questions, closing ---------- */

const QUOTES = [
  { who: 'sahana', text: 'My long run moved to Sunday and dinner changed with it. I did not have to tell anyone.' },
  { who: 'rajeev', text: 'The 6 AM slot was the only one I could keep. It found that before I did.' },
  { who: 'latika', text: 'One menu, the whole family eats it, and it stays under my budget.' },
];

function Voices() {
  const db = useDb();
  return (
    <Section title="How it could sound" lead="Illustrative quotes from fictional members, written for this demo.">
      <div className="grid gap-8 md:grid-cols-3">
        {QUOTES.map(({ who, text }) => {
          const p = db.people[who];
          return p && (
            <figure key={who} className="flex flex-col border-t-2 border-ink pt-5">
              <blockquote className="font-display text-[22px] font-semibold leading-snug">“{text}”</blockquote>
              <figcaption className="mt-auto flex items-center gap-3 pt-5"><Avatar person={p} size={44} /><span className="leading-tight"><span className="block font-semibold">{p.name}</span><span className="text-sm text-ink-2">{p.jobTitle}, {p.city}</span></span></figcaption>
            </figure>
          );
        })}
      </div>
    </Section>
  );
}

const QUESTIONS: [string, string][] = [
  ['What happens to my plan when work overruns?', 'You add the meeting and see the new day before anything changes: what moves, when to, and why. Work, travel, sleep and other fixed commitments never move without you. If something no longer fits, you are told.'],
  ['Can I use it without a trainer or nutritionist?', 'Yes. The schedule, exercise library, food log, habits and progress charts work on their own. Connect with someone when you are ready.'],
  ['Who can see my information?', 'Only professionals you connect with, and only the areas you switch on for each of them. You can change or remove access at any time in My team.'],
  ['Does it work with Indian food?', 'The food list covers about 90 everyday dishes, from idli and khichdi to roti, dal, sabzi, millets and common snacks. Values are approximate. You can add your own dishes.'],
  ['Are the professionals checked?', 'In this demo an admin reviews sample documents before a profile appears in search. All profiles, reviews and certificates here are fictional.'],
  ['Is this medical advice?', 'No. Plans are general fitness and food guidance. Speak to a doctor before starting if you have a health condition, are pregnant or take regular medicine.'],
];

export default function Landing({ section }: { section: string }) {
  useEffect(() => {
    if (section !== 'home') document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [section]);
  const pros = useDb().pros;
  return (
    <>
      <Hero />
      <div className="h-14 sm:h-20" />
      <Pieces />
      <Services />
      <Featured />
      <Privacy />
      <Section title="Start free, add help when you need it"><Plans /></Section>
      <Voices />
      <Section id="questions" title="Questions people ask">
        <div className="max-w-[860px]">{QUESTIONS.map(([q, a]) => <Details key={q} title={<span className="text-lg">{q}</span>}>{a}</Details>)}</div>
        <p className="mt-6 text-ink-2">Something else? <a href="#contact" className="font-semibold text-brand-text underline-offset-4 hover:underline">Send a message</a></p>
      </Section>
      <section className="mx-auto max-w-[1240px] px-4 pb-20 pt-20 sm:px-6 sm:pb-28 sm:pt-28">
        <div className="grid items-center gap-8 overflow-hidden rounded-[32px] bg-brand p-7 text-on-brand sm:p-12 lg:grid-cols-[1fr_auto]">
          <div>
            <h2 className="display max-w-[18ch] text-[34px] sm:text-[48px]">Coach people whose week you understand</h2>
            <p className="mt-3 max-w-[52ch] text-lg font-medium">See when a client is really free, build the plan once, and know the same evening whether it happened.</p>
            <div className="mt-6 flex flex-wrap gap-2"><LinkButton to="for-professionals" className="bg-[#191715]! text-white!" size="lg">For professionals</LinkButton></div>
          </div>
          <div className="hidden -space-x-6 lg:flex">{['kavitha-sundaresan', 'norbu-lepcha', 'zainab-farooqui'].map((id) => pros[id] && <Avatar key={id} person={pros[id]} size={150} className="border-[6px] border-brand" />)}</div>
        </div>
      </section>
    </>
  );
}
