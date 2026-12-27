/** A professional's public page, and the side-by-side comparison. */
import { ArrowLeft, Award, CalendarPlus, GitCompareArrows, GraduationCap, Heart, Languages, MapPin, MessageCircle, Quote, UserX, Video, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Avatar } from '../../art/Portrait';
import { Cover } from '../../art/scenes';
import { fromPrice } from '../../domain/match';
import { clock, clockRange, WEEK_ORDER, WEEKDAYS, WEEKDAYS_SHORT } from '../../domain/time';
import type { Professional } from '../../domain/types';
import { toggleCompare, toggleFollow } from '../../store/actions/team';
import { useAccount, useDb, useStore } from '../../store/store';
import { Badge, Button, Card, cx, Empty, IconButton, LinkButton, PageHead, Rating, rupees, Soon, thousands } from '../../ui/basics';
import { ConnectButton } from './Connect';
import { CompareButton, kindLabel, modeText, SaveButton, Verified } from './ProCard';

function Follow({ pro }: { pro: Professional }) {
  const db = useDb();
  const me = useAccount();
  if (me?.role !== 'individual') return null;
  const on = db.follows[me.id]?.includes(pro.id) ?? false;
  return <Button variant="outline" icon={Heart} aria-pressed={on} onClick={() => toggleFollow(me.id, pro.id)} className={on ? 'text-brand-text' : ''}>{on ? 'Following' : 'Follow'}</Button>;
}

export function AvailabilityGrid({ pro }: { pro: Professional }) {
  return (
    <ul className="grid gap-1.5 text-sm">
      {WEEK_ORDER.map((d) => {
        const open = pro.availability[d] ?? [];
        return (
          <li key={d} className="grid grid-cols-[88px_1fr] gap-2">
            <span className={open.length ? 'font-semibold' : 'text-ink-3'}>{WEEKDAYS[d]}</span>
            <span className={cx('num', open.length ? 'text-ink-2' : 'text-ink-3')}>{open.length ? open.map((s) => clockRange(s.start, s.end)).join(', ') : 'Not available'}</span>
          </li>
        );
      })}
    </ul>
  );
}

const Fact = ({ icon: Icon, children }: { icon: typeof MapPin; children: ReactNode }) => (
  <li className="flex items-start gap-2.5 text-[15px]"><Icon size={18} className="mt-0.5 shrink-0 text-ink-3" aria-hidden /><span>{children}</span></li>
);

export function ProProfile({ id }: { id: string }) {
  const db = useDb();
  const me = useAccount();
  const pro = db.pros[id];
  if (!pro || (pro.verification !== 'verified' && me?.role !== 'admin' && me?.id !== id)) {
    return <Empty icon={UserX} title="This profile is not available" action={<LinkButton to="professionals" variant="outline">See all professionals</LinkButton>}>It may still be waiting for approval.</Empty>;
  }
  return (
    <div>
      <a href="#professionals" className="mb-3 inline-flex h-10 items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink"><ArrowLeft size={17} aria-hidden />All professionals</a>
      <section className="overflow-hidden rounded-3xl border border-line bg-surface">
        <Cover scene={pro.cover} className="h-36 sm:h-52" />
        <div className="px-4 pb-5 sm:px-7 sm:pb-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <Avatar person={pro} size={128} className="-mt-16 border-[5px] border-surface" />
            <div className="flex flex-wrap items-center gap-2 pt-3"><CompareButton pro={pro} /><SaveButton pro={pro} /><Follow pro={pro} /><ConnectButton pro={pro} /></div>
          </div>
          <h1 className="mt-3 flex items-center gap-2 text-[30px] sm:text-[36px]">{pro.name}<Verified pro={pro} /></h1>
          <p className="mt-1 max-w-[60ch] text-lg">{pro.headline}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-ink-2">
            <Rating value={pro.rating} count={pro.reviewCount} /><span>{kindLabel(pro)}</span><span>{pro.experienceYears} years of experience</span><span className="num">{thousands(pro.followers)} followers</span>
          </div>
        </div>
      </section>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_372px]">
        <div className="grid gap-5">
          <Card title="About">
            <p className="max-w-[68ch] leading-relaxed">{pro.bio}</p>
            <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
              <Fact icon={pro.modes.includes('offline') ? MapPin : Video}>{modeText(pro)}, {pro.city}</Fact>
              <Fact icon={Languages}>{pro.languages.join(', ')}</Fact>
              <Fact icon={GraduationCap}>{pro.qualifications.join(', ')}</Fact>
            </ul>
            <div className="mt-4 flex flex-wrap gap-1.5">{pro.specialisations.map((s) => <Badge key={s} tone={pro.role === 'trainer' ? 'train' : 'meal'}>{s}</Badge>)}</div>
          </Card>
          <Card title="Services">
            <ul className="divide-y divide-line">{pro.services.map((s) => <li key={s.name} className="py-3 first:pt-0 last:pb-0"><p className="font-semibold">{s.name}</p><p className="text-sm text-ink-2">{s.detail}</p></li>)}</ul>
          </Card>
          <Card title="Certifications" hint="Sample credentials for the demo">
            <ul className="grid gap-3 sm:grid-cols-2">
              {pro.certifications.map((c) => <li key={c.name} className="flex gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-own-soft text-own-ink"><Award size={19} aria-hidden /></span><span className="leading-snug"><span className="block font-semibold">{c.name}</span><span className="text-sm text-ink-2">{c.issuer}, {c.year}</span></span></li>)}
            </ul>
          </Card>
          {pro.story && (
            <section className="rounded-2xl bg-panel p-5 text-on-panel sm:p-6"><p className="text-sm text-on-panel-2">Illustrative success story</p><h2 className="mt-1 text-[22px]">{pro.story.title}</h2><p className="mt-2 max-w-[62ch] text-on-panel-2">{pro.story.detail}</p></section>
          )}
          {pro.reviews.length > 0 && (
            <Card title="Client reviews" hint="Sample reviews, written for the demo" action={<Soon />}>
              <ul className="grid gap-4">
                {pro.reviews.map((r) => (
                  <li key={r.id} className="rounded-xl bg-sunken p-4"><Quote size={18} className="text-ink-3" aria-hidden /><p className="mt-1">{r.text}</p><p className="mt-2 flex flex-wrap items-center gap-x-3 text-sm text-ink-2"><span className="font-semibold text-ink">{r.author}</span><Rating value={r.rating} />{r.when}</p></li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-ink-3">Writing a review arrives with bookings and payments.</p>
            </Card>
          )}
          {pro.posts.length > 0 && (
            <Card title={`From ${pro.name.split(' ')[0]}`}>
              <div className="grid gap-4 sm:grid-cols-2">{pro.posts.map((p) => <article key={p.title}><h3 className="text-[17px]">{p.title}</h3><p className="mt-1 text-[15px] text-ink-2">{p.body}</p></article>)}</div>
            </Card>
          )}
        </div>

        <div className="grid gap-5 lg:sticky lg:top-32">
          <Card title="Packages" hint="Billed monthly. Illustrative prices.">
            <ul className="grid gap-3">
              {pro.packages.map((p) => (
                <li key={p.id} className="rounded-xl border border-line-2 p-4">
                  <div className="flex items-baseline justify-between gap-3"><h3 className="text-[16px]">{p.name}</h3><span className="num text-lg font-bold">{rupees(p.price)}</span></div>
                  <p className="text-sm text-ink-2">{p.sessions}</p>
                  <ul className="mt-2 grid gap-1 text-sm">{p.includes.map((i) => <li key={i} className="flex gap-2"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />{i}</li>)}</ul>
                </li>
              ))}
            </ul>
            <div className="mt-4 grid gap-2"><ConnectButton pro={pro} block /></div>
          </Card>
          <Card title="Consultation" action={<Soon />}>
            <p className="text-sm text-ink-2">A single session costs {rupees(pro.consultationFee)}. Booking and messages open in the next release.</p>
            <div className="mt-3 grid grid-cols-2 gap-2"><Button variant="outline" size="sm" icon={CalendarPlus} disabled>Book</Button><Button variant="outline" size="sm" icon={MessageCircle} disabled>Message</Button></div>
          </Card>
          <Card title="Weekly hours"><AvailabilityGrid pro={pro} /></Card>
        </div>
      </div>
    </div>
  );
}

export function Compare() {
  const db = useDb();
  const ids = useStore((s) => s.compare);
  const pros = ids.map((id) => db.pros[id]).filter(Boolean);
  if (pros.length < 2) {
    return <Empty icon={GitCompareArrows} title="Pick two or three to compare" action={<LinkButton to="professionals">Browse professionals</LinkButton>}>Use the compare button on any card. Your picks stay selected while you browse.</Empty>;
  }
  const low = Math.min(...pros.map(fromPrice));
  const top = Math.max(...pros.map((p) => p.rating));
  const best = <span className="ml-1.5 rounded-md bg-good-soft px-1.5 text-xs font-semibold text-good">Best</span>;
  const rows: [string, (p: Professional) => ReactNode][] = [
    ['From, a month', (p) => <><strong className="num text-lg">{rupees(fromPrice(p))}</strong>{fromPrice(p) === low && best}</>],
    ['Rating', (p) => <span className="inline-flex items-center"><Rating value={p.rating} count={p.reviewCount} />{p.rating === top && best}</span>],
    ['Experience', (p) => `${p.experienceYears} years`],
    ['Focus', (p) => p.specialisations.join(', ')],
    ['Meets', (p) => modeText(p)],
    ['City', (p) => p.city],
    ['Languages', (p) => p.languages.join(', ')],
    ['Qualifications', (p) => p.qualifications.join(', ')],
    ['Open days', (p) => WEEK_ORDER.filter((d) => p.availability[d]?.length).map((d) => WEEKDAYS_SHORT[d]).join(', ')],
    ['Latest finish', (p) => clock(Math.max(...Object.values(p.availability).flat().map((s) => s.end)))],
    ['Consultation', (p) => rupees(p.consultationFee)],
  ];
  return (
    <div>
      <PageHead title="Compare" action={<LinkButton to="professionals" variant="outline" icon={ArrowLeft}>Back to search</LinkButton>}>Side by side, with the lowest price and highest rating marked.</PageHead>
      <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
        <table className="w-full text-left text-[15px]" style={{ minWidth: 150 + pros.length * 190 }}>
          <thead>
            <tr className="border-b border-line align-top">
              <th scope="col" className="w-[130px] p-4"><span className="sr-only">Detail</span></th>
              {pros.map((p) => (
                <th key={p.id} scope="col" className="p-4 font-normal">
                  <div className="flex items-start justify-between"><Avatar person={p} size={64} /><IconButton icon={X} size={17} label={`Remove ${p.name}`} onClick={() => toggleCompare(p.id)} /></div>
                  <a href={`#pro-${p.id}`} className="mt-2 block font-display text-[17px] font-bold leading-tight hover:underline">{p.name}</a>
                  <span className="text-sm text-ink-2">{kindLabel(p)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, cell]) => <tr key={label} className="border-b border-line align-top last:border-0"><th scope="row" className="p-4 text-sm font-semibold text-ink-2">{label}</th>{pros.map((p) => <td key={p.id} className="p-4">{cell(p)}</td>)}</tr>)}
            <tr><td className="p-4" />{pros.map((p) => <td key={p.id} className="p-4"><ConnectButton pro={p} block /></td>)}</tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
