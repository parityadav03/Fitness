/** A professional edits what clients see: story, prices, hours and documents. */
import { BadgeCheck, Eye, Hourglass, TriangleAlert } from 'lucide-react';
import { switchTo } from '../../app/DemoBar';
import { Avatar } from '../../art/Portrait';
import type { Professional } from '../../domain/types';
import { reapply, updatePro } from '../../store/actions/platform';
import { toast, useDb, usePro } from '../../store/store';
import { Badge, Button, LinkButton, thousands } from '../../ui/basics';
import { ProfileEditor, type FormPart } from '../profile/editor';
import { AboutPart, DocumentsPart, ExpertisePart, HoursPart, PRO_CHECKS, ServicesPart, StoryPart, tidyPro, type ProForm } from './fields';

const PARTS: FormPart<ProForm>[] = [
  { id: 'story', label: 'Story', check: PRO_CHECKS.story, View: StoryPart },
  { id: 'services', label: 'Services and prices', check: PRO_CHECKS.services, View: ServicesPart },
  { id: 'hours', label: 'Hours', check: PRO_CHECKS.hours, View: HoursPart },
  { id: 'expertise', label: 'Expertise', check: PRO_CHECKS.expertise, View: ExpertisePart },
  { id: 'about', label: 'Personal details', check: PRO_CHECKS.about, View: AboutPart },
  { id: 'documents', label: 'Documents', check: PRO_CHECKS.documents, View: DocumentsPart },
];

const formOf = (p: Professional): ProForm => ({
  role: p.role, name: p.name, age: p.age, gender: p.gender, city: p.city, area: p.area, languages: p.languages, portrait: p.portrait, experienceYears: p.experienceYears,
  qualifications: p.qualifications, certifications: p.certifications, specialisations: p.specialisations, services: p.services, modes: p.modes, availability: p.availability,
  consultationFee: p.consultationFee, packages: p.packages, headline: p.headline, bio: p.bio, cover: p.cover, documents: p.documents,
});

export function MyProfile() {
  const pro = usePro();
  const save = (form: ProForm) => {
    updatePro(pro.id, tidyPro(form));
    toast(pro.verification === 'verified' ? 'Profile updated. Clients see it now.' : 'Profile updated');
  };
  return (
    <ProfileEditor key={pro.id} name={`pro-profile-${pro.id}`} saved={formOf(pro)} parts={PARTS} onSave={save} actions={<LinkButton to={`pro-${pro.id}`} variant="outline" icon={Eye}>View public page</LinkButton>}>
      <Status pro={pro} />
    </ProfileEditor>
  );
}

const STATE = {
  verified: { tone: 'good', icon: BadgeCheck, label: 'Verified, sample' }, pending: { tone: 'warn', icon: Hourglass, label: 'Being checked' }, rejected: { tone: 'bad', icon: TriangleAlert, label: 'Changes needed' },
} as const;

function Status({ pro }: { pro: Professional }) {
  const admin = Object.keys(useDb().admins)[0];
  const state = STATE[pro.verification];
  const review = () => switchTo(admin, 'verification');
  return (
    <section className="mb-6 flex flex-wrap items-center gap-x-5 gap-y-4 rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <Avatar person={pro} size={72} />
      <div className="min-w-[220px] flex-1">
        <p className="flex flex-wrap items-center gap-2 text-[18px] font-semibold">{pro.name}<Badge tone={state.tone} icon={state.icon}>{state.label}</Badge></p>
        <p className="text-ink-2">
          {pro.verification === 'verified' && `Listed in search, ${thousands(pro.followers)} followers, ${pro.reviewCount} reviews`}
          {pro.verification === 'pending' && 'Clients can find you once the admin team approves your documents.'}
          {pro.verification === 'rejected' && (pro.verificationNote ?? 'Please update your documents.')}
        </p>
      </div>
      {pro.verification === 'pending' && <Button variant="outline" onClick={review}>Review it as the admin</Button>}
      {pro.verification === 'rejected' && <Button onClick={() => { reapply(pro.id); toast('Sent to the admin team again', { action: { label: 'Open admin', run: review } }); }}>Apply again</Button>}
    </section>
  );
}
