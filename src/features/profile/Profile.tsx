/** An individual's own details. The same parts as sign-up, shown as tabs. */
import { updatePerson } from '../../store/actions/platform';
import { useMe, toast } from '../../store/store';
import type { Person } from '../../domain/types';
import { Avatar } from '../../art/Portrait';
import { formatDate } from '../../domain/time';
import { Meter, TextLink } from '../../ui/basics';
import { ProfileEditor, type FormPart } from './editor';
import { AboutPart, DayPart, FoodPart, PERSON_CHECKS, SupportPart, tidyPerson, TrainingPart, type PersonForm } from './personParts';

const PARTS: FormPart<PersonForm>[] = [
  { id: 'about', label: 'About you', check: PERSON_CHECKS.about, View: (p) => <AboutPart {...p} joined /> },
  { id: 'day', label: 'Your day', check: PERSON_CHECKS.day, View: DayPart },
  { id: 'training', label: 'Training', check: PERSON_CHECKS.training, View: TrainingPart },
  { id: 'food', label: 'Food', check: PERSON_CHECKS.food, View: FoodPart },
  { id: 'support', label: 'Coaching', check: PERSON_CHECKS.support, View: SupportPart },
];

const formOf = ({ id: _id, role: _role, joined: _joined, seeded: _seeded, persona: _persona, photoUrl: _photo, ...form }: Person): PersonForm => form;

/** What makes a profile more useful to a coach, beyond what sign-up requires. */
const EXTRAS: { label: string; has: (p: Person) => boolean }[] = [
  { label: 'what you do', has: (p) => !['Working professional', 'College student', 'Individual', ''].includes(p.jobTitle) },
  { label: 'your gender', has: (p) => p.gender !== 'undisclosed' },
  { label: 'a target weight', has: (p) => Boolean(p.targetWeightKg) },
  { label: 'a second language', has: (p) => p.languages.length > 1 },
  { label: 'a second training time', has: (p) => p.windows.length > 1 },
];

export function Profile() {
  const me = useMe();
  const missing = EXTRAS.filter((x) => !x.has(me));
  const share = 1 - missing.length / 10;
  const save = (form: PersonForm) => {
    // Weight has its own history in Progress, so this page never writes it.
    const { weightKg: _w, targetWeightKg: _t, email: _e, ...rest } = tidyPerson(form);
    updatePerson(me.id, rest);
    toast('Profile saved. Your schedule uses the new details.');
  };
  return (
    <ProfileEditor key={me.id} name={`profile-${me.id}`} saved={formOf(me)} parts={PARTS} onSave={save}>
      <section className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-4 rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <Avatar person={me} size={72} />
        <div className="min-w-[200px] flex-1"><p className="text-[18px] font-semibold">{me.name}</p><p className="text-ink-2">{me.email}, member since {formatDate(me.joined, 'day')}</p></div>
        <div className="w-full max-w-[320px]">
          <p className="mb-1.5 text-sm font-semibold">Profile {Math.round(share * 100)}% complete</p>
          <Meter value={share} label="Profile completion" />
          <p className="mt-1.5 text-sm text-ink-2">{missing.length ? <>You could add {missing[0].label}{missing[1] ? ` and ${missing[1].label}` : ''}.</> : <>Who sees this is up to you, in <TextLink to="team">My team</TextLink>.</>}</p>
        </div>
      </section>
    </ProfileEditor>
  );
}
