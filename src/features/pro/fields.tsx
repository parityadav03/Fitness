/** The parts of a professional's profile, used by sign-up and by My profile. */
import { FileCheck2, FilePlus2, Plus, Trash2, X } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { Cover } from '../../art/scenes';
import { CITIES, COVERS, GENDERS, LANGUAGES, QUALIFICATIONS, SPECIALISATIONS } from '../../data/options';
import { newId } from '../../data/seed';
import { WEEK_ORDER, WEEKDAYS } from '../../domain/time';
import type { Gender, Mode, Professional } from '../../domain/types';
import { Button, Chip, cx, IconButton } from '../../ui/basics';
import { ChipSelect, Group, NumberField, problems, SelectField, Switch, TextArea, TextField, TimeField, type Errors } from '../../ui/forms';
import { PortraitPicker } from '../../ui/PortraitPicker';
import type { PartProps } from '../profile/editor';

export type ProForm = Pick<
  Professional,
  'role' | 'name' | 'age' | 'gender' | 'city' | 'area' | 'languages' | 'portrait' | 'experienceYears' | 'qualifications' | 'certifications' | 'specialisations' | 'services' | 'modes' | 'availability' | 'consultationFee' | 'packages' | 'headline' | 'bio' | 'cover' | 'documents'
>;
type Props = PartProps<ProForm>;
type PartName = 'about' | 'expertise' | 'services' | 'hours' | 'story' | 'documents';

export const PRO_CHECKS: Record<PartName, (f: ProForm) => Errors> = {
  about: (f) => problems({
    name: f.name.trim().length < 3 && 'Enter your full name',
    age: (f.age < 21 || f.age > 80) && 'Enter an age from 21 to 80',
    city: !f.city && 'Choose a city',
    area: f.area.trim().length < 2 && 'Add the area you work in',
    languages: !f.languages.length && 'Choose at least one language',
  }),
  expertise: (f) => problems({
    experienceYears: (f.experienceYears < 0 || f.experienceYears > Math.max(0, f.age - 17)) && 'This does not match your age',
    qualifications: !f.qualifications.length && 'Add at least one qualification',
    specialisations: !f.specialisations.length ? 'Choose what you are best at' : f.specialisations.length > 6 && 'Choose up to six, so clients see your focus',
    certifications: f.certifications.some((c) => c.name.trim().length < 3 || c.issuer.trim().length < 3 || c.year < 1980 || c.year > new Date().getFullYear()) && 'Complete or remove each certification',
  }),
  services: (f) => problems({
    services: (!f.services.length || f.services.some((s) => s.name.trim().length < 3)) && 'Add at least one service with a name',
    consultationFee: (f.consultationFee < 0 || f.consultationFee > 20000) && 'Enter ₹0 to ₹20,000',
    packages: !f.packages.length ? 'Add at least one monthly package' : f.packages.some((p) => p.name.trim().length < 3 || p.price < 100 || p.price > 100000) && 'Each package needs a name and a price from ₹100',
  }),
  hours: (f) => problems({
    modes: !f.modes.length && 'Choose online, in person or both',
    availability: !Object.values(f.availability).some((s) => s.length) ? 'Open at least one day' : Object.values(f.availability).flat().some((s) => s.end - s.start < 30) && 'Each slot must end at least 30 minutes after it starts',
  }),
  story: (f) => problems({
    headline: f.headline.trim().length < 12 && 'Say who you help, in a few words',
    bio: f.bio.trim().length < 80 && `Write a little more, ${80 - f.bio.trim().length} characters to go`,
  }),
  documents: (f) => problems({ documents: !['Identity', 'Qualification'].every((k) => f.documents.some((d) => d.kind === k)) && 'Attach an ID and a qualification' }),
};

const wide = 'sm:col-span-2';

export function AboutPart({ form: f, set, errors: e }: Props) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <TextField id="pro-name" className={wide} label="Full name" value={f.name} maxLength={50} autoComplete="off" error={e.name} onChange={(x) => set({ name: x.target.value })} />
      <NumberField id="pro-age" label="Age" value={f.age || undefined} onValue={(n) => set({ age: n ?? 0 })} error={e.age} />
      <SelectField id="pro-gender" label="Gender" value={f.gender} options={GENDERS} onChange={(x) => set({ gender: x.target.value as Gender })} />
      <SelectField id="pro-city" label="City" value={f.city} error={e.city} options={[{ value: '', label: 'Choose a city' }, ...CITIES.map((c) => ({ value: c, label: c }))]} onChange={(x) => set({ city: x.target.value })} />
      <TextField id="pro-area" label="Area" placeholder="Koramangala" value={f.area} maxLength={40} error={e.area} onChange={(x) => set({ area: x.target.value })} />
      <Group className={wide} label="Languages" error={e.languages}><ChipSelect options={[...new Set([...LANGUAGES, ...f.languages])].map((l) => ({ id: l, label: l }))} value={f.languages} onChange={(languages) => set({ languages })} /></Group>
      <PortraitPicker className={wide} value={f.portrait} onChange={(portrait) => set({ portrait })} />
    </div>
  );
}

/** Suggested chips plus anything typed in. */
function TagPicker({ id, label, hint, error, options, value, onChange, placeholder }: { id: string; label: string; hint?: string; error?: string; options: string[]; value: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [text, setText] = useState('');
  const own = value.filter((v) => !options.includes(v));
  const add = () => {
    const t = text.trim();
    if (t.length > 2 && !value.some((v) => v.toLowerCase() === t.toLowerCase())) onChange([...value, t]);
    setText('');
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    add();
  };
  return (
    <Group label={label} hint={hint} error={error}>
      <ChipSelect options={options.map((o) => ({ id: o, label: o }))} value={value} onChange={onChange} />
      {own.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{own.map((o) => <Chip key={o} on onClick={() => onChange(value.filter((v) => v !== o))}>{o}<X size={14} aria-hidden /></Chip>)}</div>}
      <div className="mt-2 flex max-w-[420px] gap-2" onKeyDown={onKey}><TextField id={id} hideLabel label={`Add to ${label.toLowerCase()}`} className="flex-1" placeholder={placeholder} value={text} maxLength={50} onChange={(e) => setText(e.target.value)} /><Button variant="outline" className="h-12" onClick={add} disabled={text.trim().length < 3}>Add</Button></div>
    </Group>
  );
}

export function ExpertisePart({ form: f, set, errors: e }: Props) {
  const setCert = (i: number, patch: Partial<ProForm['certifications'][number]>) => set({ certifications: f.certifications.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  return (
    <div className="grid gap-7">
      <NumberField id="pro-years" className="max-w-[240px]" label="Years of experience" value={f.experienceYears} onValue={(n) => set({ experienceYears: n ?? 0 })} error={e.experienceYears} />
      <TagPicker id="pro-spec" label="Specialisations" hint="Up to six. Clients filter by these." error={e.specialisations} options={SPECIALISATIONS[f.role]} value={f.specialisations} onChange={(specialisations) => set({ specialisations })} placeholder="Something else" />
      <TagPicker id="pro-qual" label="Qualifications" error={e.qualifications} options={QUALIFICATIONS[f.role]} value={f.qualifications} onChange={(qualifications) => set({ qualifications })} placeholder="Another qualification" />
      <Group label="Certifications" optional error={e.certifications}>
        <div className="grid gap-3">
          {f.certifications.map((c, i) => (
            <div key={i} className="grid items-end gap-3 rounded-2xl border border-line-2 p-3.5 sm:grid-cols-[1fr_1fr_100px_44px]">
              <TextField id={`cert-name-${i}`} label="Name" value={c.name} maxLength={60} onChange={(x) => setCert(i, { name: x.target.value })} />
              <TextField id={`cert-issuer-${i}`} label="Given by" value={c.issuer} maxLength={60} onChange={(x) => setCert(i, { issuer: x.target.value })} />
              <NumberField id={`cert-year-${i}`} label="Year" value={c.year || undefined} onValue={(n) => setCert(i, { year: n ?? 0 })} />
              <IconButton icon={Trash2} size={18} label={`Remove certification ${i + 1}`} onClick={() => set({ certifications: f.certifications.filter((_, j) => j !== i) })} />
            </div>
          ))}
          <Button variant="outline" icon={Plus} className="justify-self-start" onClick={() => set({ certifications: [...f.certifications, { name: '', issuer: '', year: new Date().getFullYear() }] })}>Add a certification</Button>
        </div>
      </Group>
    </div>
  );
}

export function ServicesPart({ form: f, set, errors: e }: Props) {
  const setService = (i: number, patch: Partial<ProForm['services'][number]>) => set({ services: f.services.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const setPack = (id: string, patch: Partial<ProForm['packages'][number]>) => set({ packages: f.packages.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
  return (
    <div className="grid gap-7">
      <Group label="Services" error={e.services}>
        <div className="grid gap-3">
          {f.services.map((s, i) => (
            <div key={i} className="grid items-end gap-3 rounded-2xl border border-line-2 p-3.5 sm:grid-cols-[1fr_1.4fr_44px]">
              <TextField id={`service-name-${i}`} label="Service" value={s.name} maxLength={50} placeholder="Online coaching" onChange={(x) => setService(i, { name: x.target.value })} />
              <TextField id={`service-detail-${i}`} label="In one line" value={s.detail} maxLength={90} placeholder="Weekly plan and form checks" onChange={(x) => setService(i, { detail: x.target.value })} />
              <IconButton icon={Trash2} size={18} label={`Remove service ${i + 1}`} onClick={() => set({ services: f.services.filter((_, j) => j !== i) })} />
            </div>
          ))}
          {f.services.length < 5 && <Button variant="outline" icon={Plus} className="justify-self-start" onClick={() => set({ services: [...f.services, { name: '', detail: '' }] })}>Add a service</Button>}
        </div>
      </Group>
      <NumberField id="pro-fee" className="max-w-[240px]" label="Single consultation" prefix="₹" value={f.consultationFee} onValue={(n) => set({ consultationFee: n ?? 0 })} error={e.consultationFee} />
      <Group label="Monthly packages" hint="Clients pick one when they send a request." error={e.packages}>
        <div className="grid gap-3">
          {f.packages.map((p, i) => (
            <div key={p.id} className="grid gap-3 rounded-2xl border border-line-2 p-3.5 sm:grid-cols-[1fr_150px_44px]">
              <TextField id={`pack-name-${i}`} label="Package" value={p.name} maxLength={40} placeholder="Online plan" onChange={(x) => setPack(p.id, { name: x.target.value })} />
              <NumberField id={`pack-price-${i}`} label="A month" prefix="₹" value={p.price || undefined} onValue={(n) => setPack(p.id, { price: n ?? 0 })} />
              <IconButton icon={Trash2} size={18} label={`Remove package ${i + 1}`} className="self-end" onClick={() => set({ packages: f.packages.filter((x) => x.id !== p.id) })} />
              <TextField id={`pack-sessions-${i}`} label="Contact" value={p.sessions} maxLength={50} placeholder="Weekly check-in" onChange={(x) => setPack(p.id, { sessions: x.target.value })} />
              <TextField id={`pack-includes-${i}`} className={wide} label="Includes, separated by commas" value={p.includes.join(', ')} maxLength={200} placeholder="Custom plan, form review on video" onChange={(x) => setPack(p.id, { includes: x.target.value.split(/,\s?/) })} />
            </div>
          ))}
          {f.packages.length < 4 && <Button variant="outline" icon={Plus} className="justify-self-start" onClick={() => set({ packages: [...f.packages, { id: newId('pk'), name: '', price: 0, sessions: '', includes: [] }] })}>Add a package</Button>}
        </div>
      </Group>
    </div>
  );
}

export function HoursPart({ form: f, set, errors: e }: Props) {
  const setDay = (d: number, slots: { start: number; end: number }[]) => set({ availability: { ...f.availability, [d]: slots } });
  return (
    <div className="grid gap-7">
      <Group label="How you meet clients" error={e.modes}><ChipSelect options={[{ id: 'online' as Mode, label: 'Online' }, { id: 'offline' as Mode, label: 'In person' }]} value={f.modes} onChange={(modes) => set({ modes })} /></Group>
      <Group label="Weekly hours" error={e.availability}>
        <div className="divide-y divide-line rounded-2xl border border-line-2 px-4">
          {WEEK_ORDER.map((d) => {
            const slots = f.availability[d] ?? [];
            return (
              <div key={d} className="grid gap-x-5 sm:grid-cols-[180px_1fr]">
                <Switch label={WEEKDAYS[d]} checked={slots.length > 0} onChange={(on) => setDay(d, on ? [{ start: 540, end: 1020 }] : [])} />
                <div className={cx('grid content-center gap-2', slots.length > 0 && 'pb-3 sm:py-2.5')}>
                  {slots.map((s, i) => (
                    <div key={i} className="flex flex-wrap items-center gap-2">
                      <TimeField id={`open-${d}-${i}`} hideLabel label={`${WEEKDAYS[d]} from`} className="w-[128px]" value={s.start} onValue={(start) => setDay(d, slots.map((x, j) => (j === i ? { ...x, start } : x)))} />
                      <span className="text-ink-2">to</span>
                      <TimeField id={`close-${d}-${i}`} hideLabel label={`${WEEKDAYS[d]} to`} className="w-[128px]" value={s.end} onValue={(end) => setDay(d, slots.map((x, j) => (j === i ? { ...x, end } : x)))} />
                      {slots.length > 1 && <IconButton icon={X} size={17} label={`Remove ${WEEKDAYS[d]} slot ${i + 1}`} onClick={() => setDay(d, slots.filter((_, j) => j !== i))} />}
                      {i === slots.length - 1 && slots.length < 3 && s.end < 1320 && <Button size="sm" variant="ghost" icon={Plus} onClick={() => setDay(d, [...slots, { start: Math.min(1320, s.end + 60), end: Math.min(1410, s.end + 180) }])}>Slot</Button>}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </Group>
    </div>
  );
}

export function StoryPart({ form: f, set, errors: e }: Props) {
  return (
    <div className="grid gap-6">
      <TextField id="pro-headline" label="Headline" value={f.headline} maxLength={80} error={e.headline} placeholder={f.role === 'trainer' ? 'Strength and fat loss for people with desk jobs' : 'Everyday Indian food that fits your goals'} onChange={(x) => set({ headline: x.target.value })} />
      <TextArea id="pro-bio" label="Biography" rows={6} maxLength={700} value={f.bio} error={e.bio} hint={`${f.bio.trim().length} of 700 characters`} placeholder="Who you help, how you work and what a first month looks like" onChange={(x) => set({ bio: x.target.value })} />
      <Group label="Cover picture">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{COVERS[f.role].map((c) => <button key={c.id} type="button" aria-pressed={f.cover === c.id} onClick={() => set({ cover: c.id })} className={cx('overflow-hidden rounded-2xl border-[3px] text-left text-sm font-semibold transition', f.cover === c.id ? 'border-brand' : 'border-transparent hover:border-line-2')}><Cover scene={c.id} className="h-20 rounded-xl" /><span className="block px-2 py-1.5">{c.label}</span></button>)}</div>
      </Group>
    </div>
  );
}

const PAPERS = [['Identity', 'Photo ID', 'Any government photo ID'], ['Qualification', 'Degree or diploma', 'For your main qualification'], ['Certification', 'Certificate', 'Optional, speeds up the check']] as const;

/** Attaching is simulated: only the name of a sample document is stored, never a file. */
export function DocumentsPart({ form: f, set, errors: e }: Props) {
  const sample = (kind: string) => (kind === 'Identity' ? 'Photo ID' : kind === 'Qualification' ? (f.qualifications[0] ?? 'Qualification') : f.certifications[0]?.name || 'Certificate');
  return (
    <Group label="Documents for the admin team" hint="Simulated. No file is opened or uploaded, only the name of a sample document is added." error={e.documents}>
      <ul className="grid gap-3">
        {PAPERS.map(([kind, title, detail]) => {
          const doc = f.documents.find((d) => d.kind === kind);
          return (
            <li key={kind} className={cx('flex flex-wrap items-center gap-3 rounded-2xl border p-4', doc ? 'border-good bg-good-soft' : 'border-dashed border-line-2')}>
              {doc ? <FileCheck2 size={24} className="text-good" aria-hidden /> : <FilePlus2 size={24} className="text-ink-3" aria-hidden />}
              <div className="min-w-[160px] flex-1 leading-snug"><p className="font-semibold">{title}</p><p className="text-sm text-ink-2">{doc ? doc.name : detail}</p></div>
              {doc
                ? <Button size="sm" variant="ghost" onClick={() => set({ documents: f.documents.filter((d) => d.kind !== kind) })}>Remove</Button>
                : <Button size="sm" variant="outline" onClick={() => set({ documents: [...f.documents, { kind, name: `${sample(kind)}, sample` }] })}>Attach sample</Button>}
            </li>
          );
        })}
      </ul>
    </Group>
  );
}

/** Trim what was typed before it is saved. */
export const tidyPro = (f: ProForm): ProForm => ({
  ...f, name: f.name.trim(), area: f.area.trim(), headline: f.headline.trim(), bio: f.bio.trim(),
  services: f.services.map((s) => ({ name: s.name.trim(), detail: s.detail.trim() })),
  packages: f.packages.map((p) => ({ ...p, name: p.name.trim(), sessions: p.sessions.trim() || 'Flexible', includes: p.includes.map((i) => i.trim()).filter(Boolean) })),
});
