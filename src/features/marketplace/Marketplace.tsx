/** Browse, filter and compare professionals. Public, and also inside the individual's dashboard. */
import { LayoutGrid, List, SearchX, SlidersHorizontal, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Avatar } from '../../art/Portrait';
import { countActive, filterPros, listed, NO_FILTERS, PRICE_CAP, recommendations, SORTS, type ProFilters, type SortId } from '../../domain/match';
import { WEEK_ORDER, WEEKDAYS } from '../../domain/time';
import type { Professional } from '../../domain/types';
import { teamOf, toggleCompare } from '../../store/actions/team';
import { useAccount, useDb, useStore } from '../../store/store';
import { Button, Chip, cx, Empty, LinkButton, PageHead, plural, rupees, Segmented } from '../../ui/basics';
import { Group, SearchField, SelectField } from '../../ui/forms';
import { Dialog } from '../../ui/overlays';
import { ProCard, ProRow } from './ProCard';

export const setFilters = (patch: Partial<ProFilters>) => useStore.setState((s) => ({ filters: { ...s.filters, ...patch } }));

const unique = (list: string[]) => [...new Set(list)].sort((a, b) => a.localeCompare(b));
const any = (label: string, list: string[]) => [{ value: '', label }, ...list.map((v) => ({ value: v, label: v }))];

function Filters({ pros }: { pros: Professional[] }) {
  const f = useStore((s) => s.filters);
  const me = useAccount();
  const scope = pros.filter((p) => f.kind === 'all' || p.role === f.kind);
  return (
    <div className="grid gap-5">
      <Group label="Profession">
        <Segmented className="w-full" size="sm" label="Profession" value={f.kind} onChange={(kind) => setFilters({ kind, specialisation: '', qualification: '' })} options={[{ id: 'all', label: 'All' }, { id: 'trainer', label: 'Trainers' }, { id: 'nutritionist', label: 'Nutrition' }]} />
      </Group>
      <SelectField id="f-spec" label="Specialisation" value={f.specialisation} onChange={(e) => setFilters({ specialisation: e.target.value })} options={any('Any', unique(scope.flatMap((p) => p.specialisations)))} />
      <div>
        <label htmlFor="f-price" className="flex justify-between text-sm font-semibold"><span>Monthly price, up to</span><span className="num font-bold">{f.maxPrice >= PRICE_CAP ? 'Any' : rupees(f.maxPrice)}</span></label>
        <input id="f-price" type="range" min={1000} max={PRICE_CAP} step={500} value={f.maxPrice} onChange={(e) => setFilters({ maxPrice: Number(e.target.value) })} className="mt-3 h-6 w-full accent-(--brand)" />
      </div>
      <Group label="Meet">
        <Segmented className="w-full" size="sm" label="Meet" value={f.mode} onChange={(mode) => setFilters({ mode })} options={[{ id: 'any', label: 'Either' }, { id: 'online', label: 'Online' }, { id: 'offline', label: 'In person' }]} />
      </Group>
      <SelectField id="f-city" label="City" value={f.city} onChange={(e) => setFilters({ city: e.target.value })} options={any('Anywhere', unique(scope.map((p) => p.city)))} />
      <div className="grid grid-cols-2 gap-3">
        <SelectField id="f-day" label="Day" value={f.day} onChange={(e) => setFilters({ day: Number(e.target.value) })} options={[{ value: -1, label: 'Any' }, ...WEEK_ORDER.map((d) => ({ value: d, label: WEEKDAYS[d] }))]} />
        <SelectField id="f-time" label="Time" value={f.time} onChange={(e) => setFilters({ time: e.target.value as ProFilters['time'] })} options={[{ value: 'any', label: 'Any' }, { value: 'morning', label: 'Morning' }, { value: 'afternoon', label: 'Afternoon' }, { value: 'evening', label: 'Evening' }]} />
      </div>
      <SelectField id="f-language" label="Language" value={f.language} onChange={(e) => setFilters({ language: e.target.value })} options={any('Any', unique(scope.flatMap((p) => p.languages)))} />
      <SelectField id="f-qualification" label="Qualification" value={f.qualification} onChange={(e) => setFilters({ qualification: e.target.value })} options={any('Any', unique(scope.flatMap((p) => [...p.qualifications, ...p.certifications.map((c) => c.name)])))} />
      <div className="grid grid-cols-2 gap-3">
        <SelectField id="f-years" label="Experience" value={f.minYears} onChange={(e) => setFilters({ minYears: Number(e.target.value) })} options={[0, 5, 8, 10].map((n) => ({ value: n, label: n ? `${n}+ years` : 'Any' }))} />
        <SelectField id="f-rating" label="Rating" value={f.minRating} onChange={(e) => setFilters({ minRating: Number(e.target.value) })} options={[0, 4.5, 4.7, 4.8].map((n) => ({ value: n, label: n ? `${n} and up` : 'Any' }))} />
      </div>
      <Group label="Gender">
        <Segmented className="w-full" size="sm" label="Gender" value={f.gender} onChange={(gender) => setFilters({ gender })} options={[{ id: 'any', label: 'Any' }, { id: 'female', label: 'Women' }, { id: 'male', label: 'Men' }]} />
      </Group>
      {me?.role === 'individual' && <Chip on={f.savedOnly} onClick={() => setFilters({ savedOnly: !f.savedOnly })}>Saved only</Chip>}
    </div>
  );
}

function activeChips(f: ProFilters): [string, Partial<ProFilters>][] {
  const out: [string, Partial<ProFilters>][] = [];
  if (f.kind !== 'all') out.push([f.kind === 'trainer' ? 'Trainers' : 'Nutritionists', { kind: 'all' }]);
  for (const key of ['specialisation', 'city', 'language', 'qualification'] as const) if (f[key]) out.push([f[key], { [key]: '' }]);
  if (f.maxPrice < PRICE_CAP) out.push([`Up to ${rupees(f.maxPrice)}`, { maxPrice: PRICE_CAP }]);
  if (f.mode !== 'any') out.push([f.mode === 'online' ? 'Online' : 'In person', { mode: 'any' }]);
  if (f.day >= 0) out.push([WEEKDAYS[f.day], { day: -1 }]);
  if (f.time !== 'any') out.push([f.time[0].toUpperCase() + f.time.slice(1), { time: 'any' }]);
  if (f.minYears) out.push([`${f.minYears}+ years`, { minYears: 0 }]);
  if (f.minRating) out.push([`${f.minRating} and up`, { minRating: 0 }]);
  if (f.gender !== 'any') out.push([f.gender === 'female' ? 'Women' : 'Men', { gender: 'any' }]);
  if (f.savedOnly) out.push(['Saved', { savedOnly: false }]);
  return out;
}

export function Marketplace() {
  const db = useDb();
  const me = useAccount();
  const f = useStore((s) => s.filters);
  const compare = useStore((s) => s.compare);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [sheet, setSheet] = useState(false);
  const person = me?.role === 'individual' ? me : undefined;
  const pros = useMemo(() => Object.values(db.pros).filter(listed), [db.pros]);
  const found = useMemo(() => filterPros(pros, f, person ? db.saved[person.id] : [], person), [pros, f, person, db.saved]);
  const team = person ? teamOf(db, person.id) : [];
  const missing = person && !f.text && !countActive(f) ? (['trainer', 'nutritionist'] as const).filter((k) => !team.some((c) => c.kind === k)) : [];
  const picks = person && missing.length ? recommendations(person, pros, team.map((c) => c.proId), missing.length === 1 ? missing[0] : undefined) : [];
  const active = countActive(f);
  const chips = activeChips(f);

  return (
    <div>
      <PageHead title="Find someone who fits your week">
        {plural(pros.length, 'professional')} across India. Filter by price, language, free hours or the way you like to meet.
      </PageHead>

      {picks.length > 0 && (
        <section className="mb-8" aria-labelledby="picks">
          <h2 id="picks" className="mb-3 text-[20px]">Good matches for {person!.name.split(' ')[0]}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{picks.map((r) => <ProCard key={r.pro.id} pro={r.pro} reasons={r.reasons} />)}</div>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <SearchField id="pro-search" className="min-w-[220px] flex-1" label="Search professionals" placeholder="Name, goal, city or language" value={f.text} onValue={(text) => setFilters({ text })} />
        <Button variant="outline" className="h-12 lg:hidden" icon={SlidersHorizontal} onClick={() => setSheet(true)}>Filters{active ? ` (${active})` : ''}</Button>
        <SelectField id="pro-sort" hideLabel label="Sort by" className="w-[190px]" value={f.sort} onChange={(e) => setFilters({ sort: e.target.value as SortId })} options={SORTS.map((s) => ({ value: s.id, label: s.label }))} />
        <Segmented
          label="Layout" className="hidden sm:inline-flex" value={view} onChange={setView}
          options={[{ id: 'grid', title: 'Grid', label: <><LayoutGrid size={17} aria-hidden /><span className="sr-only">Grid</span></> }, { id: 'list', title: 'List', label: <><List size={17} aria-hidden /><span className="sr-only">List</span></> }]}
        />
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[272px_minmax(0,1fr)]">
        <aside className="hidden lg:block" aria-label="Filters"><div className="rounded-2xl border border-line bg-surface p-4"><Filters pros={pros} /></div></aside>
        <section aria-live="polite">
          <div className="mb-3 flex min-h-10 flex-wrap items-center gap-2">
            <p className="mr-1 text-sm text-ink-2"><strong className="num text-ink">{found.length}</strong> {found.length === 1 ? 'match' : 'matches'}</p>
            {chips.map(([label, patch]) => (
              <button key={label} type="button" onClick={() => setFilters(patch)} className="inline-flex h-9 items-center gap-1 rounded-lg bg-brand-soft pl-2.5 pr-2 text-sm font-semibold text-brand-text" aria-label={`Remove filter ${label}`}>{label}<X size={14} aria-hidden /></button>
            ))}
            {chips.length > 1 && <button type="button" onClick={() => setFilters({ ...NO_FILTERS, text: f.text, sort: f.sort })} className="h-9 px-2 text-sm font-semibold text-ink-2 underline-offset-4 hover:underline">Clear all</button>}
          </div>
          {found.length === 0 ? (
            <Empty icon={SearchX} title="No one matches all of that" action={<Button variant="outline" onClick={() => setFilters(NO_FILTERS)}>Clear filters</Button>}>
              Try a higher price limit, another day, or search online professionals from any city.
            </Empty>
          ) : view === 'grid' ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{found.map((p) => <ProCard key={p.id} pro={p} />)}</div>
          ) : (
            <div className="grid gap-3">{found.map((p) => <ProRow key={p.id} pro={p} />)}</div>
          )}
        </section>
      </div>

      {compare.length > 0 && (
        <div className="fixed inset-x-0 bottom-[72px] z-30 mx-auto flex w-fit max-w-[calc(100vw-24px)] animate-rise items-center gap-3 rounded-2xl bg-panel p-2 pl-3 text-on-panel shadow-float ring-1 ring-white/10 lg:bottom-6">
          <span className="flex -space-x-2">
            {compare.map((id) => db.pros[id] && (
              <button key={id} type="button" onClick={() => toggleCompare(id)} aria-label={`Remove ${db.pros[id].name} from compare`} title="Remove" className="rounded-full ring-2 ring-panel"><Avatar person={db.pros[id]} size={40} /></button>
            ))}
          </span>
          <span className="hidden text-sm text-on-panel-2 sm:inline">{compare.length === 1 ? 'Add one or two more' : `${compare.length} selected`}</span>
          <LinkButton to="compare" variant="accent" size="sm" aria-disabled={compare.length < 2} className={cx(compare.length < 2 && 'pointer-events-none opacity-50')}>Compare</LinkButton>
        </div>
      )}

      {sheet && (
        <Dialog side title="Filters" onClose={() => setSheet(false)} footer={<><Button variant="outline" onClick={() => setFilters({ ...NO_FILTERS, text: f.text, sort: f.sort })}>Clear</Button><Button onClick={() => setSheet(false)}>Show {plural(found.length, 'match', 'matches')}</Button></>}>
          <Filters pros={pros} />
        </Dialog>
      )}
    </div>
  );
}
