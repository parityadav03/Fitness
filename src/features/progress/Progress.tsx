/** Charts for any day, week, month or year, body measurements, and goals. */
import { Camera, Check, ChevronLeft, ChevronRight, Dumbbell, EyeOff, Minus, Plus, Target, Trash2, X } from 'lucide-react';
import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useNow } from '../../app/useNow';
import {
  bucketsFor, change, datesBetween, dayStats, formatGoal, GOAL_METRICS, goalProgress, goalText, latestWeight, periodLabel, periodOf, previousEnd, RANGES, shiftPeriod,
  summaryFor, targetsFor, weekStreak, type Bucket, type Range, type Summary, type Targets,
} from '../../domain/analytics';
import { addDays, duration, formatDate, fromKey, WEEK_ORDER, WEEKDAYS_SHORT, weekdayOf } from '../../domain/time';
import type { DateKey, GoalMetric, Macros, Measurement } from '../../domain/types';
import { addMeasurement, removeGoal, saveGoal } from '../../store/actions/daily';
import { teamOf } from '../../store/actions/team';
import { toast, useDb, useMe } from '../../store/store';
import { Button, Card, cx, Empty, IconButton, LinkButton, Meter, PageHead, plural, Segmented, Soon, Stats, Tabs, TextLink, thousands } from '../../ui/basics';
import { Chart, ChartCard, DataTable, Key, SplitBar } from '../../ui/charts';
import { NumberField, SelectField, Stepper, TextField, type Errors } from '../../ui/forms';
import { lowestTarget } from '../profile/personParts';

type Tab = 'charts' | 'body' | 'goals';

export function Progress() {
  const [tab, setTab] = useState<Tab>('charts');
  return (
    <div>
      <PageHead title="Progress" />
      <Tabs label="Progress sections" value={tab} onChange={setTab} options={[{ id: 'charts', label: 'Charts' }, { id: 'body', label: 'Body' }, { id: 'goals', label: 'Goals' }]} />
      {tab === 'charts' ? <Charts /> : tab === 'body' ? <Body /> : <Goals />}
    </div>
  );
}

/* ---------- charts ---------- */

type Basis = 'previous' | 'first';
const DAYS = { day: 1, week: 7, month: 30 };
const FIRST = { day: 'your first day', week: 'your first 7 days', month: 'your first 30 days' };

const kcal = (n: number) => `${thousands(n)} kcal`;
const litres = (n: number) => `${(n / 1000).toFixed(1)} L`;
const grams = (n: number) => `${Math.round(n)} g`;
const percent = (n: number) => `${Math.round(n * 100)}%`;
const kilos = (n: number) => `${n.toFixed(1)} kg`;

function Charts() {
  const me = useMe();
  const db = useDb();
  const { date } = useNow();
  const [range, setRange] = useState<Range>('week');
  const [end, setEnd] = useState<DateKey>(date);
  const [basis, setBasis] = useState<Basis>('previous');

  // One day on its own says little, so its charts show the seven days around it with that day strong.
  const span = range === 'day' ? 'week' : range;
  const first = basis === 'first' && range !== 'year';
  const beforeEnd = first ? addDays(me.joined, DAYS[range] - 1) : previousEnd(range, end);
  const beforeName = first ? FIRST[range] : RANGES.find((r) => r.id === range)!.previous;
  const buckets = useMemo(() => bucketsFor(db, me.id, span, end), [db, me.id, span, end]);
  const now = useMemo(() => summaryFor(db, me.id, range, end), [db, me.id, range, end]);
  const before = useMemo(() => summaryFor(db, me.id, range, beforeEnd), [db, me.id, range, beforeEnd]);
  const targets = targetsFor(db, me.id);
  const step = (by: number) => setEnd(shiftPeriod(range, end, by));
  const each = range === 'day' ? '' : 'a day, on average';
  const focus = range === 'day' ? end : undefined;
  const bars = (pick: (s: Summary) => number) => buckets.map((b) => ({ key: b.key, label: b.label, title: b.title, values: [pick(b.stats) || null] }));
  const weights = buckets.map((b) => ({ key: b.key, label: b.label, title: b.title, values: [b.stats.weight ?? null] }));
  const known = weights.filter((w) => w.values[0] !== null).map((w) => w.values[0]!);
  const shift = known.length > 1 ? known[known.length - 1] - known[0] : 0;
  const weightGoal = db.goals.find((g) => g.userId === me.id && g.metric === 'weight')?.target;
  const big = (value: string, note: ReactNode) => <p className="leading-snug"><span className="text-[26px] font-semibold tracking-tight">{value}</span> <span className="text-ink-2">{note}</span></p>;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3" role="group" aria-label="Period">
        <Segmented label="Length of period" value={range} onChange={setRange} options={RANGES} />
        <div className="flex items-center gap-1 rounded-xl border border-line bg-surface">
          <IconButton icon={ChevronLeft} label="Earlier" onClick={() => step(-1)} />
          <span className="min-w-[138px] text-center text-sm font-semibold" aria-live="polite">{end === date && range === 'day' ? 'Today' : periodLabel(range, end)}</span>
          <IconButton icon={ChevronRight} label="Later" disabled={end >= date} onClick={() => step(1)} />
        </div>
        {range !== 'year' && <SelectField id="basis" className="w-full sm:w-[290px]" hideLabel label="Compare with" value={basis} onChange={(e) => setBasis(e.target.value as Basis)} options={[{ value: 'previous', label: `Compare: ${RANGES.find((r) => r.id === range)!.previous}` }, { value: 'first', label: `Compare: ${FIRST[range]}` }]} />}
      </div>

      {!now.days && !buckets.some((b) => b.stats.days) && (
        <Empty icon={Dumbbell} title="Nothing logged in this period" action={<><LinkButton to="nutrition">Log food</LinkButton><LinkButton to="today" variant="outline">Update today’s numbers</LinkButton></>}>Charts fill in as you log meals, workouts, water, steps and sleep.</Empty>
      )}

      <Stats items={[
        { label: range === 'day' ? 'Energy eaten' : 'Energy eaten a day', value: kcal(now.kcal), note: versus(now.kcal, before.kcal) },
        { label: range === 'day' ? 'Protein' : 'Protein a day', value: grams(now.protein), note: versus(now.protein, before.protein) },
        { label: 'Workouts done', value: `${now.done} of ${Math.max(now.planned, now.done)}`, note: before.planned ? `${before.done} of ${before.planned} in ${beforeName}` : 'None planned before' },
        { label: 'Daily targets met', value: percent(now.goals), note: versus(now.goals, before.goals) },
      ]} />
      <p className="-mt-2 text-sm text-ink-2">Compared with {beforeName}, {periodLabel(range, beforeEnd)}.</p>

      <div className="grid gap-5 lg:grid-cols-2">
        <Chart
          title="Weight" type="line" format={kilos} tick={(n) => String(Math.round(n))} points={weights} series={[{ label: 'Weight', color: 'var(--brand)' }]} target={weightGoal ? { value: weightGoal, label: 'Goal' } : undefined}
          headline={known.length > 0 && big(kilos(known[known.length - 1]), known.length > 1 ? (Math.abs(shift) < 0.05 ? 'no change in this period' : `${Math.abs(shift).toFixed(1)} kg ${shift < 0 ? 'lighter' : 'heavier'} than at the start`) : 'one weigh-in')}
        />
        <Consistency span={span} end={end} focus={focus} buckets={buckets} />
        <Chart title="Energy eaten" type="bar" focus={focus} format={kcal} tick={thousands} points={bars((s) => s.kcal)} series={[{ label: 'Eaten', color: 'var(--meal)' }]} target={{ value: targets.macros.kcal, label: 'Target' }} headline={big(kcal(now.kcal), each)} />
        <MacroSplit now={now} before={before} beforeName={beforeName} targets={targets} />
        <Chart title="Sleep" type="bar" focus={focus} unit={60} format={duration} tick={(n) => `${Math.round(n / 60)} h`} points={bars((s) => s.sleep)} series={[{ label: 'Slept', color: 'var(--rest)' }]} target={{ value: targets.sleep, label: 'Goal' }} headline={big(duration(now.sleep), range === 'day' ? '' : 'a night, on average')} />
        <Chart title="Steps" type="bar" focus={focus} format={thousands} tick={(n) => (n >= 1000 ? `${n / 1000}k` : String(n))} points={bars((s) => s.steps)} series={[{ label: 'Steps', color: 'var(--train)' }]} target={{ value: targets.steps, label: 'Goal' }} headline={big(thousands(now.steps), each)} />
        <Chart title="Water" type="bar" focus={focus} format={litres} tick={(n) => String(n / 1000)} points={bars((s) => s.water)} series={[{ label: 'Water', color: 'var(--train)' }]} target={{ value: targets.water, label: 'Goal' }} headline={big(litres(now.water), each)} />
        <Chart title="Daily targets met" hint="Calories, protein, water, sleep and steps" type="bar" focus={focus} format={percent} points={bars((s) => s.goals)} series={[{ label: 'Targets met', color: 'var(--brand)' }]} headline={big(percent(now.goals), range === 'day' ? 'of five' : 'on an average day')} />
      </div>
      <Comparison now={now} before={before} nowName={periodLabel(range, end)} beforeName={periodLabel(range, beforeEnd)} />
      {(range === 'month' || range === 'year') && <Months />}
    </div>
  );
}

/** "Up 6%" and so on. Direction only: whether more is better depends on the goal. */
function versus(now: number, before: number): string {
  if (!before) return 'Nothing to compare with';
  const by = change(now, before);
  return Math.abs(by) < 0.01 ? 'About the same' : `${by > 0 ? 'Up' : 'Down'} ${Math.abs(Math.round(by * 100))}%`;
}

const STATE = {
  done: { label: 'Done', look: 'bg-train text-surface' }, missed: { label: 'Missed', look: 'border-2 border-line-2 text-ink-2' },
  planned: { label: 'Planned', look: 'border-2 border-train-soft bg-train-soft text-train-ink' }, rest: { label: 'Rest day', look: 'bg-sunken text-ink-3' },
};

function Consistency({ span, end, focus, buckets }: { span: Exclude<Range, 'day'>; end: DateKey; focus?: DateKey; buckets: Bucket[] }) {
  const me = useMe();
  const db = useDb();
  const { date } = useNow();
  const streak = useMemo(() => weekStreak(db, me.id), [db, me.id]);
  const planned = buckets.reduce((n, b) => n + b.stats.planned, 0);
  const done = buckets.reduce((n, b) => n + b.stats.done, 0);
  const headline = planned > 0 && <p className="leading-snug"><span className="text-[26px] font-semibold tracking-tight">{done} of {planned}</span> <span className="text-ink-2">workouts done{streak > 1 && `. ${streak} weeks in a row at three quarters or more.`}</span></p>;

  if (span === 'year') {
    return <Chart title="Workouts" type="bar" unit={1} headline={headline} format={(n) => plural(Math.round(n), 'workout')} tick={(n) => String(Math.round(n))} points={buckets.map((b) => ({ key: b.key, label: b.label, title: b.title, values: [b.stats.planned, b.stats.done] }))} series={[{ label: 'Planned', color: 'var(--line-2)' }, { label: 'Done', color: 'var(--train)' }]} />;
  }
  const days = datesBetween(periodOf(span, end)).map((d) => {
    const s = dayStats(db, me.id, d);
    return { d, state: s.done ? 'done' as const : !s.planned ? 'rest' as const : d < date ? 'missed' as const : 'planned' as const };
  });
  const blanks = span === 'month' ? (weekdayOf(days[0].d) + 6) % 7 : 0;
  const shown = (Object.keys(STATE) as (keyof typeof STATE)[]).filter((s) => days.some((x) => x.state === s));
  return (
    <ChartCard title="Workouts" headline={headline} table={{ head: ['Day', 'Workout'], rows: [...days].reverse().map((x) => [formatDate(x.d), STATE[x.state].label]) }}>
      {planned === 0 && done === 0 ? <p className="grid h-[180px] place-items-center text-center text-ink-2">No workouts were planned in this period.</p> : (
        <>
          <div className="grid grid-cols-7 gap-1.5">
            {(span === 'month' ? WEEK_ORDER : days.map((x) => weekdayOf(x.d))).map((d, i) => <span key={i} className="pb-0.5 text-center text-xs text-ink-2">{WEEKDAYS_SHORT[d]}</span>)}
            {Array.from({ length: blanks }, (_, i) => <span key={`blank-${i}`} />)}
            {days.map((x) => (
              <span key={x.d} role="img" aria-label={`${formatDate(x.d)}: ${STATE[x.state].label}`} title={`${formatDate(x.d)}: ${STATE[x.state].label}`} className={cx('num flex items-center justify-center gap-1 rounded-lg text-sm font-semibold', span === 'month' ? 'h-9' : 'h-16', STATE[x.state].look, x.d === focus && 'outline-2 outline-offset-2 outline-ink')}>
                {fromKey(x.d).getDate()}{x.state === 'done' ? <Check size={14} strokeWidth={3} aria-hidden /> : x.state === 'missed' ? <X size={13} aria-hidden /> : null}
              </span>
            ))}
          </div>
          <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">{shown.map((s) => <li key={s} className="flex items-center gap-1.5"><span className={cx('size-3.5 rounded-[4px]', STATE[s].look)} />{STATE[s].label}</li>)}</ul>
        </>
      )}
    </ChartCard>
  );
}

const NUTRIENTS = [{ label: 'Protein', color: 'var(--train)' }, { label: 'Carbs', color: 'var(--own)' }, { label: 'Fat', color: 'var(--rest)' }];

function MacroSplit({ now, before, beforeName, targets }: { now: Summary; before: Summary; beforeName: string; targets: Targets }) {
  const rows: [string, Macros][] = [['This period', now], [beforeName[0].toUpperCase() + beforeName.slice(1), before], ['Your target', targets.macros]];
  const parts = (m: Macros) => [
    { ...NUTRIENTS[0], value: m.protein * 4, detail: grams(m.protein) }, { ...NUTRIENTS[1], value: m.carbs * 4, detail: grams(m.carbs), light: true }, { ...NUTRIENTS[2], value: m.fat * 9, detail: grams(m.fat) },
  ];
  return (
    <ChartCard title="Where energy comes from" hint="Share of calories" table={{ head: ['', 'Protein', 'Carbs', 'Fat'], rows: rows.map(([name, m]) => [name, grams(m.protein), grams(m.carbs), grams(m.fat)]) }}>
      <Key series={NUTRIENTS} />
      <ul className="mt-4 grid gap-5">
        {rows.map(([name, m]) => <li key={name}><p className="mb-1.5 flex flex-wrap justify-between gap-x-4 text-sm"><span className="font-semibold">{name}</span><span className="num text-ink-2">{m.kcal ? `${grams(m.protein)}, ${grams(m.carbs)}, ${grams(m.fat)}` : ''}</span></p><SplitBar label={name} parts={parts(m)} /></li>)}
      </ul>
    </ChartCard>
  );
}

function Comparison({ now, before, nowName, beforeName }: { now: Summary; before: Summary; nowName: string; beforeName: string }) {
  const rate = (s: Summary) => (s.planned ? s.done / s.planned : 0);
  const row = (name: string, a: number | undefined, b: number | undefined, show: (n: number) => string): ReactNode[] => [name, a ? show(a) : '–', b ? show(b) : '–', a && b ? versus(a, b) : '–'];
  return (
    <Card title="Side by side" hint="Daily averages, except workouts and weight">
      <DataTable
        head={['', nowName, beforeName, 'Change']}
        rows={[
          row('Energy eaten', now.kcal, before.kcal, kcal), row('Energy burned', now.burned, before.burned, kcal), row('Protein', now.protein, before.protein, grams), row('Water', now.water, before.water, litres),
          row('Sleep', now.sleep, before.sleep, duration), row('Steps', now.steps, before.steps, thousands), row('Workouts done', rate(now), rate(before), percent), row('Daily targets met', now.goals, before.goals, percent),
          ['Weight', now.weight ? kilos(now.weight) : '–', before.weight ? kilos(before.weight) : '–', now.weight && before.weight ? `${now.weight - before.weight > 0 ? '+' : '−'}${Math.abs(now.weight - before.weight).toFixed(1)} kg` : '–'],
        ]}
      />
    </Card>
  );
}

function Months() {
  const me = useMe();
  const db = useDb();
  const { date } = useNow();
  const months = useMemo(() => bucketsFor(db, me.id, 'year', date).filter((b) => b.stats.days > 0).reverse(), [db, me.id, date]);
  if (months.length < 2) return null;
  return (
    <Card title="Month by month" hint="The last twelve months, daily averages">
      <DataTable
        head={['Month', 'Workouts', 'Targets met', 'Energy', 'Protein', 'Sleep', 'Steps', 'Weight']}
        rows={months.map(({ title, stats: s }) => [title, `${s.done} of ${s.planned}`, percent(s.goals), thousands(s.kcal), grams(s.protein), duration(s.sleep), thousands(s.steps), s.weight ? kilos(s.weight) : '–'])}
      />
    </Card>
  );
}

/* ---------- body ---------- */

type MeasureId = 'weightKg' | 'waistCm' | 'chestCm' | 'hipCm' | 'armCm';
const MEASURES: { id: MeasureId; label: string; unit: string; min: number; max: number }[] = [
  { id: 'weightKg', label: 'Weight', unit: 'kg', min: 30, max: 250 }, { id: 'waistCm', label: 'Waist', unit: 'cm', min: 40, max: 200 }, { id: 'chestCm', label: 'Chest', unit: 'cm', min: 50, max: 200 },
  { id: 'hipCm', label: 'Hips', unit: 'cm', min: 50, max: 200 }, { id: 'armCm', label: 'Upper arm', unit: 'cm', min: 15, max: 70 },
];

function Body() {
  const me = useMe();
  const db = useDb();
  const [shown, setShown] = useState<MeasureId>('waistCm');
  const list = db.measurements.filter((m) => m.userId === me.id).sort((a, b) => a.date.localeCompare(b.date));
  const viewers = teamOf(db, me.id).filter((c) => c.access.body).map((c) => db.pros[c.proId]?.name);
  const m = MEASURES.find((x) => x.id === shown)!;
  const points = list.filter((x) => x[shown] !== undefined).map((x) => ({ key: x.date, label: formatDate(x.date, 'short'), title: formatDate(x.date, 'day'), values: [x[shown]!] }));
  const from = points[0]?.values[0];
  const to = points[points.length - 1]?.values[0];
  const cell = (x: Measurement, id: MeasureId) => (x[id] === undefined ? '–' : String(x[id]));

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_350px]">
      <div className="grid gap-5">
        {list.length === 0 ? <Empty icon={Target} title="No measurements yet">Take the first set today, then once every two to four weeks. The trend matters more than a single day.</Empty> : (
          <>
            <Segmented label="Measurement" className="no-bar justify-self-start overflow-x-auto" value={shown} onChange={setShown} options={MEASURES} />
            <Chart title={m.label} type="line" height={240} format={(n) => `${n} ${m.unit}`} tick={(n) => String(Math.round(n))} points={points} series={[{ label: m.label, color: 'var(--brand)' }]}
              headline={from !== undefined && to !== undefined && <p className="leading-snug"><span className="text-[26px] font-semibold tracking-tight">{to} {m.unit}</span> <span className="text-ink-2">{points.length < 2 ? 'first measurement' : from === to ? `the same as on ${points[0].label}` : `${Math.abs(Math.round((to - from) * 10) / 10)} ${m.unit} ${to < from ? 'less' : 'more'} than on ${points[0].label}`}</span></p>} />
            <Card title="All measurements"><DataTable head={['Date', ...MEASURES.map((x) => `${x.label}, ${x.unit}`)]} rows={[...list].reverse().map((x) => [formatDate(x.date, 'day'), ...MEASURES.map((c) => cell(x, c.id))])} /></Card>
          </>
        )}
      </div>
      <div className="grid gap-5">
        <Measure last={list[list.length - 1]} />
        <Card title="Who can see this"><p className="flex items-start gap-2 text-ink-2">{!viewers.length && <EyeOff size={18} className="mt-0.5 shrink-0" aria-hidden />}<span>{viewers.length ? `${viewers.join(' and ')}. ` : 'Only you. '}<TextLink to="team">Change in My team</TextLink></span></p></Card>
        <Card title={<span className="flex items-center gap-2">Progress photos <Soon /></span>}><p className="flex items-start gap-2 text-ink-2"><Camera size={18} className="mt-0.5 shrink-0" aria-hidden />Private by default, with two dates side by side.</p></Card>
      </div>
    </div>
  );
}

function Measure({ last }: { last?: Measurement }) {
  const me = useMe();
  const { date } = useNow();
  const [day, setDay] = useState(date);
  const [values, setValues] = useState<Partial<Record<MeasureId, number>>>({});
  const [errors, setErrors] = useState<Errors>({});
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const found: Errors = {};
    if (values.weightKg === undefined) found.weightKg = 'Enter your weight';
    for (const m of MEASURES) {
      const v = values[m.id];
      if (v !== undefined && (v < m.min || v > m.max)) found[m.id] = `Enter ${m.min} to ${m.max} ${m.unit}`;
    }
    if (!day || day > date) found.day = 'Choose today or earlier';
    setErrors(found);
    if (Object.keys(found).length) return;
    addMeasurement({ userId: me.id, date: day, weightKg: values.weightKg!, waistCm: values.waistCm, chestCm: values.chestCm, hipCm: values.hipCm, armCm: values.armCm });
    setValues({});
    toast('Measurements saved');
  };
  return (
    <Card title="Add measurements" hint="Same time of day, before eating">
      <form onSubmit={submit} noValidate className="grid grid-cols-2 gap-3.5">
        <TextField id="m-date" className="col-span-2" label="Date" type="date" max={date} value={day} error={errors.day} onChange={(e) => setDay(e.target.value)} />
        {MEASURES.map((m) => <NumberField key={m.id} id={`m-${m.id}`} className={m.id === 'weightKg' ? 'col-span-2' : undefined} label={m.label} optional={m.id !== 'weightKg'} suffix={m.unit} step={0.1} placeholder={last?.[m.id] === undefined ? undefined : String(last[m.id])} value={values[m.id]} onValue={(n) => setValues((v) => ({ ...v, [m.id]: n }))} error={errors[m.id]} />)}
        <Button type="submit" icon={Check} className="col-span-2">Save measurements</Button>
      </form>
    </Card>
  );
}

/* ---------- goals ---------- */

function Goals() {
  const me = useMe();
  const db = useDb();
  const mine = db.goals.filter((g) => g.userId === me.id);
  const unused = (Object.keys(GOAL_METRICS) as GoalMetric[]).filter((m) => !mine.some((g) => g.metric === m));
  const targets = targetsFor(db, me.id);
  const weight = latestWeight(db, me.id);
  const start: Record<GoalMetric, number> = {
    weight: me.targetWeightKg ?? Math.max(lowestTarget(me.heightCm), Math.round(weight)), workouts: me.workoutDays, steps: 8000, sleep: 450, protein: targets.macros.protein, water: 2500,
  };
  // The weight goal stops at the healthy range for this height.
  const lowest = (m: GoalMetric) => (m === 'weight' ? lowestTarget(me.heightCm) : GOAL_METRICS[m].min);
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
      {mine.length ? (
        <ul className="grid gap-3">
          {mine.map((g) => {
            const info = GOAL_METRICS[g.metric];
            const p = goalProgress(db, g);
            return (
              <li key={g.id} data-goal={g.metric} className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                  <div className="min-w-[180px] flex-1"><h2 className="text-[18px]">{info.label}</h2><p className="text-sm text-ink-2">{info.hint}</p></div>
                  <Stepper label={`${info.label} target`} value={g.target} min={lowest(g.metric)} max={info.max} step={info.step} format={(n) => formatGoal(g.metric, n)} onChange={(target) => saveGoal({ ...g, target })} />
                  <IconButton icon={Trash2} size={18} label={`Remove goal: ${info.label}`} onClick={() => { removeGoal(g.id); toast('Goal removed', { action: { label: 'Undo', run: () => saveGoal(g) } }); }} />
                </div>
                <Meter className="mt-4" value={p.pct} label={info.label} />
                <p className="num mt-2 flex justify-between gap-3 text-sm text-ink-2"><span>{goalText(g, p.current)}</span><span>{percent(p.pct)}</span></p>
              </li>
            );
          })}
        </ul>
      ) : <Empty icon={Target} title="No goals yet">Pick one from the list. One clear goal beats five vague ones.</Empty>}
      <Card title="Add a goal" hint="Goals set the target lines in your charts">
        {unused.length ? (
          <ul className="-my-1 divide-y divide-line">
            {unused.map((m) => (
              <li key={m} className="flex items-center gap-3 py-2.5">
                <span className="flex-1 leading-snug"><span className="block font-semibold">{GOAL_METRICS[m].label}</span><span className="text-sm text-ink-2">Starts at {formatGoal(m, start[m])}</span></span>
                <Button size="sm" variant="outline" icon={Plus} aria-label={`Add goal: ${GOAL_METRICS[m].label}`} onClick={() => saveGoal({ userId: me.id, metric: m, target: start[m], ...(m === 'weight' ? { start: weight } : {}) })}>Add</Button>
              </li>
            ))}
          </ul>
        ) : <p className="flex items-center gap-2 text-ink-2"><Minus size={18} aria-hidden />You are using every goal there is.</p>}
        <p className="mt-4 border-t border-line pt-3 text-sm text-ink-2">Targets are general guidance, not medical advice. Weight goals stop at the healthy range for your height.</p>
      </Card>
    </div>
  );
}
