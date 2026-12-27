/** Sign-up for individuals. The last step builds their first day. */
import { go } from '../../app/router';
import { registerPerson } from '../../store/actions/platform';
import { toast } from '../../store/store';
import type { FormPart } from '../profile/editor';
import { AboutPart, BLANK_PERSON, DayPart, FoodPart, PERSON_CHECKS, SupportPart, tidyPerson, TrainingPart, type PersonForm } from '../profile/personParts';
import { StepFlow } from './StepFlow';

const PARTS: FormPart<PersonForm>[] = [
  { id: 'about', label: 'About you', check: PERSON_CHECKS.about, View: AboutPart },
  { id: 'day', label: 'Your day', hint: 'These hours are protected. Everything else is placed around them.', check: PERSON_CHECKS.day, View: DayPart },
  { id: 'training', label: 'Training', check: PERSON_CHECKS.training, View: TrainingPart },
  { id: 'food', label: 'Food', check: PERSON_CHECKS.food, View: FoodPart },
  { id: 'support', label: 'Coaching', hint: 'Used to suggest professionals. You can browse all of them later.', check: PERSON_CHECKS.support, View: SupportPart },
];

export function Onboarding() {
  const finish = (form: PersonForm) => {
    registerPerson(tidyPerson(form));
    go('today');
    toast(`Welcome, ${form.name.trim().split(' ')[0]}. Your first day is ready.`);
  };
  return <StepFlow name="join-individual" title="Create your account" initial={BLANK_PERSON} parts={PARTS} finishLabel="Build my first day" onFinish={finish} />;
}
