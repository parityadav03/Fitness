/** The parts of an individual's profile, used by sign-up and by the profile page. */
import { Stethoscope } from 'lucide-react';
import { useMemo } from 'react';
import { CITIES, GENDERS, LANGUAGES, LEVELS } from '../../data/options';
import { ALLERGENS, DIETS } from '../../domain/nutrition';
import { AIMS } from '../../domain/match';
import { buildDay, WINDOWS } from '../../domain/scheduler';
import { clock, DAY, duration, WEEKDAYS } from '../../domain/time';
import type { Gender, Person, WindowId } from '../../domain/types';
import { Notice, TextLink } from '../../ui/basics';
import { DayRibbon, Legend } from '../../ui/DayRibbon';
import { ChipSelect, Group, NumberField, problems, RadioCards, SelectField, Stepper, TextField, TimeField, WeekdayPicker, type Errors } from '../../ui/forms';
import { PortraitPicker } from '../../ui/PortraitPicker';
import type { PartProps } from './editor';

export type PersonForm = Omit<Person, 'id' | 'role' | 'joined' | 'seeded' | 'persona' | 'photoUrl'>;
type Props = PartProps<PersonForm>;
type PartName = 'about' | 'day' | 'training' | 'food' | 'support';

/** The lowest target offered: the bottom of the usual healthy range for this height. */
export const lowestTarget = (heightCm: number) => Math.ceil(18.5 * (heightCm / 100) ** 2);

const sleepLength = (f: PersonForm) => f.wake + DAY - f.sleep;

export const PERSON_CHECKS: Record<PartName, (f: PersonForm) => Errors> = {
  about: (f) => problems({
    name: f.name.trim().length < 3 && 'Enter your full name',
    age: (f.age < 16 || f.age > 90) && 'For people aged 16 to 90',
    heightCm: (f.heightCm < 120 || f.heightCm > 230) && 'Enter 120 to 230 cm',
    weightKg: (f.weightKg < 30 || f.weightKg > 250) && 'Enter 30 to 250 kg',
    targetWeightKg: Boolean(f.targetWeightKg) && f.heightCm >= 120 && (f.targetWeightKg! < lowestTarget(f.heightCm) || f.targetWeightKg! > 250) && `Choose ${lowestTarget(f.heightCm)} kg or more. For less, talk to a doctor first.`,
    city: !f.city && 'Choose a city',
    languages: !f.languages.length && 'Choose at least one language',
  }),
  day: (f) => problems({
    workDays: f.occupation !== 'other' && !f.workDays.length && 'Choose at least one day',
    workEnd: f.workDays.length > 0 && f.workEnd - f.workStart < 60 && 'End at least an hour after you start',
    commuteMin: f.workDays.length > 0 && (f.commuteMin < 0 || f.commuteMin > 180) && 'Enter 0 to 180 minutes',
    wake: f.workDays.length > 0 && f.wake + 30 > f.workStart - f.commuteMin && `You leave at ${clock(f.workStart - f.commuteMin)}, so wake up half an hour before that`,
    sleep: (sleepLength(f) < 240 || sleepLength(f) > 840) && `That is ${duration(Math.max(0, sleepLength(f)))} of sleep. Check both times.`,
  }),
  training: (f) => problems({
    aims: !f.aims.length ? 'Choose at least one goal' : f.aims.length > 3 && 'Choose up to three, so your plan has a focus',
    windows: !f.windows.length && 'Choose at least one time of day',
  }),
  food: (f) => problems({ foodBudget: (f.foodBudget < 50 || f.foodBudget > 5000) && 'Enter ₹50 to ₹5,000 a day' }),
  support: (f) => problems({ coachBudget: (f.coachBudget < 0 || f.coachBudget > 100000) && 'Enter ₹0 to ₹1,00,000 a month' }),
};

const wide = 'sm:col-span-2';
const feet = (cm: number) => {
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)} ft ${inches % 12} in`;
};

/** `joined` people change their weight in Progress, where it keeps a history. */
export function AboutPart({ form: f, set, errors: e, joined }: Props & { joined?: boolean }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <TextField id="p-name" className={wide} label="Full name" value={f.name} maxLength={50} autoComplete="off" error={e.name} onChange={(x) => set({ name: x.target.value })} />
      <NumberField id="p-age" label="Age" value={f.age || undefined} onValue={(n) => set({ age: n ?? 0 })} error={e.age} />
      <SelectField id="p-gender" label="Gender" value={f.gender} options={GENDERS} hint="Used only to estimate energy needs" onChange={(x) => set({ gender: x.target.value as Gender })} />
      <NumberField id="p-height" label="Height" suffix="cm" value={f.heightCm || undefined} onValue={(n) => set({ heightCm: n ?? 0 })} error={e.heightCm} hint={f.heightCm >= 120 ? feet(f.heightCm) : undefined} />
      {joined ? (
        <p className="self-center text-sm text-ink-2">Your weight and target live in <TextLink to="progress">Progress</TextLink>.</p>
      ) : (
        <>
          <NumberField id="p-weight" label="Weight" suffix="kg" step={0.1} value={f.weightKg || undefined} onValue={(n) => set({ weightKg: n ?? 0 })} error={e.weightKg} />
          <NumberField id="p-target" label="Target weight" optional suffix="kg" step={0.5} value={f.targetWeightKg} onValue={(n) => set({ targetWeightKg: n })} error={e.targetWeightKg} />
        </>
      )}
      <SelectField id="p-city" label="City" value={f.city} error={e.city} options={[{ value: '', label: 'Choose a city' }, ...CITIES.map((c) => ({ value: c, label: c }))]} onChange={(x) => set({ city: x.target.value })} />
      <Group className={wide} label="Languages you are comfortable in" error={e.languages}><ChipSelect options={LANGUAGES.map((l) => ({ id: l, label: l }))} value={f.languages} onChange={(languages) => set({ languages })} /></Group>
      <PortraitPicker className={wide} value={f.portrait} onChange={(portrait) => set({ portrait })} />
    </div>
  );
}

const WORDS = {
  working: { role: 'What do you do?', sample: 'Product manager', days: 'Working days', start: 'Work starts', end: 'Work ends', travel: 'Commute, one way' },
  student: { role: 'What do you study?', sample: 'Second-year commerce', days: 'College days', start: 'Classes start', end: 'Classes end', travel: 'Travel to college, one way' },
  other: { role: 'In your own words', sample: 'At home with two children', days: 'Days with fixed hours, if any', start: 'Fixed hours start', end: 'Fixed hours end', travel: 'Travel, one way' },
};

export function DayPart({ form: f, set, errors: e }: Props) {
  const w = WORDS[f.occupation];
  return (
    <div className="grid gap-6">
      <Group label="Most of your day goes to"><RadioCards name="occupation" columns={3} value={f.occupation} onChange={(occupation) => set({ occupation })} options={[{ id: 'working', label: 'Work' }, { id: 'student', label: 'College' }, { id: 'other', label: 'Something else' }]} /></Group>
      <TextField id="p-job" label={w.role} optional placeholder={w.sample} value={f.jobTitle} maxLength={60} onChange={(x) => set({ jobTitle: x.target.value })} />
      <Group label={w.days} error={e.workDays}><WeekdayPicker value={f.workDays} onChange={(workDays) => set({ workDays })} /></Group>
      {f.workDays.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-3">
          <TimeField id="p-start" label={w.start} value={f.workStart} onValue={(workStart) => set({ workStart })} />
          <TimeField id="p-end" label={w.end} value={f.workEnd} onValue={(workEnd) => set({ workEnd })} error={e.workEnd} />
          <NumberField id="p-commute" label={w.travel} suffix="min" value={f.commuteMin} onValue={(n) => set({ commuteMin: n ?? 0 })} error={e.commuteMin} />
        </div>
      )}
      <div className="grid gap-5 sm:grid-cols-3">
        <TimeField id="p-wake" label="Wake up" value={f.wake} onValue={(wake) => set({ wake })} error={e.wake} />
        {/* A bedtime before noon belongs to the night that started the day before. */}
        <TimeField id="p-sleep" label="Go to sleep" value={f.sleep} onValue={(n) => set({ sleep: n < 720 ? n + DAY : n })} error={e.sleep} hint={duration(Math.max(0, sleepLength(f)))} />
      </div>
      <Preview form={f} />
      <p className="text-sm text-ink-2">Meetings, classes and family plans can be added any time in Schedule.</p>
    </div>
  );
}

const LENGTHS = [20, 30, 45, 60, 75, 90];

export function TrainingPart({ form: f, set, errors: e }: Props) {
  return (
    <div className="grid gap-7">
      <Group label="What would you like to change?" hint="Up to three" error={e.aims}><ChipSelect options={AIMS} value={f.aims} onChange={(aims) => set({ aims })} /></Group>
      <Group label="Fitness level"><RadioCards name="level" columns={3} value={f.level} onChange={(level) => set({ level })} options={LEVELS} /></Group>
      <Group label="When could you train?" hint="The first one you choose is tried first" error={e.windows}><ChipSelect options={(Object.keys(WINDOWS) as WindowId[]).map((id) => ({ id, label: `${WINDOWS[id].label}, ${WINDOWS[id].hint}` }))} value={f.windows} onChange={(windows) => set({ windows })} /></Group>
      <div className="grid gap-5 sm:grid-cols-2">
        <Group label="Days a week"><Stepper label="Training days" value={f.workoutDays} min={1} max={7} onChange={(workoutDays) => set({ workoutDays })} /></Group>
        <SelectField id="p-minutes" label="Time for one workout" value={f.workoutMin} options={LENGTHS.map((n) => ({ value: n, label: duration(n) }))} onChange={(x) => set({ workoutMin: Number(x.target.value) })} />
      </div>
      <Preview form={f} training />
      <Notice tone="plain" icon={Stethoscope}>Pregnant, injured or living with a health condition? Talk to a doctor before you change how you train or eat.</Notice>
    </div>
  );
}

export function FoodPart({ form: f, set, errors: e }: Props) {
  return (
    <div className="grid gap-7">
      <Group label="What do you eat?"><RadioCards name="diet" value={f.diet} onChange={(diet) => set({ diet })} options={DIETS} /></Group>
      <Group label="Allergies and foods you avoid" optional hint="A nutritionist sees this only if you allow it. Plans are checked against it."><ChipSelect options={ALLERGENS} value={f.allergies} onChange={(allergies) => set({ allergies })} /></Group>
      <NumberField id="p-food" className="max-w-[260px]" label="Food budget, a day" prefix="₹" value={f.foodBudget} onValue={(n) => set({ foodBudget: n ?? 0 })} error={e.foodBudget} />
    </div>
  );
}

export function SupportPart({ form: f, set, errors: e }: Props) {
  return (
    <div className="grid gap-7">
      <NumberField id="p-coach" className="max-w-[260px]" label="Coaching budget, a month" prefix="₹" value={f.coachBudget} onValue={(n) => set({ coachBudget: n ?? 0 })} error={e.coachBudget} hint="For one professional. Packages in the demo start at ₹1,200." />
      <Group label="How would you like to meet?"><RadioCards name="coaching" columns={3} value={f.coaching} onChange={(coaching) => set({ coaching })} options={[{ id: 'either', label: 'Either is fine' }, { id: 'online', label: 'Online' }, { id: 'offline', label: 'In person', detail: f.city ? `In ${f.city}` : undefined }]} /></Group>
      <SelectField id="p-coach-gender" className="max-w-[260px]" label="Coach’s gender" optional value={f.preferredProGender} onChange={(x) => set({ preferredProGender: x.target.value as PersonForm['preferredProGender'] })} options={[{ value: 'any', label: 'No preference' }, { value: 'female', label: 'A woman' }, { value: 'male', label: 'A man' }]} />
    </div>
  );
}

/** The scheduler working on the answers so far. */
function Preview({ form, training }: { form: PersonForm; training?: boolean }) {
  const ready = !Object.keys(PERSON_CHECKS.day(form)).length;
  const weekday = form.workDays.find((d) => d > 0 && d < 6) ?? form.workDays[0] ?? 2;
  const day = useMemo(() => ready ? buildDay({
    person: { ...form, id: 'new', role: 'individual', joined: '', seeded: false }, date: '2026-01-06', weekday, commitments: [], pins: {}, states: {},
    workouts: training ? [{ planId: 'new', dayId: 'new', title: 'Workout', minutes: form.workoutMin, proId: '' }] : [],
    meals: { breakfast: { title: 'Breakfast' }, lunch: { title: 'Lunch' }, snack: { title: 'Evening snack' }, dinner: { title: 'Dinner' } },
  }) : null, [form, ready, training, weekday]);
  const workout = day?.blocks.find((b) => b.category === 'training');
  return (
    <section className="rounded-2xl bg-panel p-4 text-on-panel sm:p-5" aria-label="Preview of your day" data-testid="signup-preview">
      <p className="font-semibold">Your {WEEKDAYS[weekday]} so far</p>
      {day ? (
        <>
          <DayRibbon className="mt-1" blocks={day.blocks} wake={form.wake} />
          <Legend onPanel className="mt-3" only={training ? ['work', 'training', 'meal', 'personal', 'sleep'] : ['work', 'meal', 'personal', 'sleep']} />
          {training && <p className="mt-3 text-sm text-on-panel-2">{workout ? `A ${duration(form.workoutMin)} workout fits at ${clock(workout.start)}.` : 'No room for a workout this long. Try a shorter one or another time of day.'}</p>}
        </>
      ) : <p className="mt-1 text-on-panel-2">Fix the times above to see how the day fits together.</p>}
    </section>
  );
}

export const BLANK_PERSON: PersonForm = {
  name: '', email: '', portrait: { skin: 3, hair: 'wavy', outfit: 'tee', color: '#2b5be3', ground: '#ffe2d4' }, age: 0, gender: 'undisclosed', preferredProGender: 'any', heightCm: 0, weightKg: 0,
  occupation: 'working', jobTitle: '', city: '', workStart: 570, workEnd: 1080, workDays: [1, 2, 3, 4, 5], commuteMin: 30, wake: 390, sleep: 1380, level: 'beginner', aims: [], diet: 'vegetarian', allergies: [],
  foodBudget: 250, windows: [], workoutMin: 45, workoutDays: 3, coachBudget: 3000, languages: ['English'], coaching: 'either',
};

const OCCUPATION = { working: 'Working professional', student: 'College student', other: 'Individual' };
export const tidyPerson = (f: PersonForm): PersonForm => ({ ...f, name: f.name.trim(), jobTitle: f.jobTitle.trim() || OCCUPATION[f.occupation] });
