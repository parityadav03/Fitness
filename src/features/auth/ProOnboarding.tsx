/** Sign-up for trainers and nutritionists. Ends with an application for the admin team. */
import { switchTo } from '../../app/DemoBar';
import { go } from '../../app/router';
import { COVERS } from '../../data/options';
import type { Kind } from '../../domain/types';
import { registerPro } from '../../store/actions/platform';
import { getDb, toast } from '../../store/store';
import type { FormPart } from '../profile/editor';
import { AboutPart, DocumentsPart, ExpertisePart, HoursPart, PRO_CHECKS, ServicesPart, StoryPart, tidyPro, type ProForm } from '../pro/fields';
import { StepFlow } from './StepFlow';

type Form = ProForm & { email: string };

const PARTS: FormPart<Form>[] = [
  { id: 'about', label: 'Personal details', check: PRO_CHECKS.about, View: AboutPart },
  { id: 'expertise', label: 'Expertise', check: PRO_CHECKS.expertise, View: ExpertisePart },
  { id: 'services', label: 'Services and prices', hint: 'You can change these any time.', check: PRO_CHECKS.services, View: ServicesPart },
  { id: 'hours', label: 'Hours', check: PRO_CHECKS.hours, View: HoursPart },
  { id: 'story', label: 'Public profile', hint: 'The first thing a client reads.', check: PRO_CHECKS.story, View: StoryPart },
  { id: 'documents', label: 'Documents', check: PRO_CHECKS.documents, View: DocumentsPart },
];

const workday = [{ start: 540, end: 1020 }];
const blank = (role: Kind): Form => ({
  role, name: '', email: '', age: 0, gender: 'undisclosed', city: '', area: '', languages: ['English', 'Hindi'], portrait: { skin: 4, hair: 'side', glasses: true, outfit: 'polo', color: '#1f1c19', ground: '#ffd9c9' },
  experienceYears: 0, qualifications: [], certifications: [], specialisations: [], services: [{ name: '', detail: '' }], modes: ['online'],
  availability: { 0: [], 1: workday, 2: workday, 3: workday, 4: workday, 5: workday, 6: [] }, consultationFee: 500, packages: [{ id: 'p1', name: '', price: 0, sessions: '', includes: [] }],
  headline: '', bio: '', cover: COVERS[role][0].id, documents: [],
});

export function ProOnboarding({ kind }: { kind: Kind }) {
  const finish = ({ email, ...form }: Form) => {
    registerPro({ ...tidyPro(form), email });
    go('my-profile');
    const admin = Object.keys(getDb().admins)[0];
    toast('Application sent to the admin team', { action: { label: 'Review it as the admin', run: () => switchTo(admin, 'verification') } });
  };
  return <StepFlow name={`join-${kind}`} title={kind === 'trainer' ? 'Join as a trainer' : 'Join as a nutritionist'} initial={blank(kind)} parts={PARTS} finishLabel="Send application" onFinish={finish} />;
}
