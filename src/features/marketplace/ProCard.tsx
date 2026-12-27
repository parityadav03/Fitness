/** How a professional appears in lists, and the actions shared by every list. */
import { BadgeCheck, Bookmark, GitCompareArrows, MapPin, Video } from 'lucide-react';
import { Avatar } from '../../art/Portrait';
import { Cover } from '../../art/scenes';
import { fromPrice } from '../../domain/match';
import type { Professional } from '../../domain/types';
import { toggleCompare, toggleSaved } from '../../store/actions/team';
import { toast, useAccount, useDb, useStore } from '../../store/store';
import { Badge, cx, IconButton, Rating, rupees } from '../../ui/basics';

export const kindLabel = (p: Pick<Professional, 'role'>) => (p.role === 'trainer' ? 'Fitness trainer' : 'Nutritionist');

export const modeText = (p: Professional) =>
  p.modes.length === 2 ? `Online, or in person in ${p.area}` : p.modes[0] === 'online' ? 'Online only' : `In person in ${p.area}`;

export const Verified = ({ pro, className }: { pro: Professional; className?: string }) =>
  pro.verification === 'verified' ? (
    <span title="Sample verification: documents checked by the demo admin team" className={cx('inline-flex shrink-0 text-train', className)}>
      <BadgeCheck size={18} aria-label="Verified, sample status" />
    </span>
  ) : null;

export function SaveButton({ pro }: { pro: Professional }) {
  const db = useDb();
  const me = useAccount();
  if (me?.role !== 'individual') return null;
  const saved = db.saved[me.id]?.includes(pro.id) ?? false;
  return <IconButton icon={Bookmark} active={saved} label={saved ? `Remove ${pro.name} from saved` : `Save ${pro.name}`} onClick={() => toggleSaved(me.id, pro.id)} />;
}

export function CompareButton({ pro }: { pro: Professional }) {
  const on = useStore((s) => s.compare.includes(pro.id));
  return (
    <IconButton
      icon={GitCompareArrows} label={on ? `Remove ${pro.name} from compare` : `Compare ${pro.name}`} className={on ? 'bg-brand-soft text-brand-text' : ''} aria-pressed={on}
      onClick={() => !toggleCompare(pro.id) && toast('You can compare up to three. Remove one first.', { tone: 'warn' })}
    />
  );
}

const Where = ({ pro }: { pro: Professional }) => (
  <span className="flex items-center gap-1.5 text-sm text-ink-2">
    {pro.modes.includes('offline') ? <MapPin size={15} className="shrink-0" aria-hidden /> : <Video size={15} className="shrink-0" aria-hidden />}
    <span className="truncate">{pro.city}{pro.modes.length === 2 ? ' and online' : pro.modes[0] === 'online' ? ', online only' : ''}</span>
  </span>
);

const Price = ({ pro, className }: { pro: Professional; className?: string }) => (
  <span className={cx('leading-tight', className)}><span className="block text-xs text-ink-2">From</span><span className="num text-[17px] font-bold">{rupees(fromPrice(pro))}</span> <span className="text-sm text-ink-2">a month</span></span>
);

export function ProCard({ pro, reasons }: { pro: Professional; reasons?: string[] }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition hover:border-line-2 hover:shadow-lift">
      <Cover scene={pro.cover} className="h-24" />
      <div className="absolute right-2 top-2 z-10 flex gap-1 [&_button]:bg-surface [&_button]:shadow-lift"><CompareButton pro={pro} /><SaveButton pro={pro} /></div>
      <div className="flex flex-1 flex-col px-4 pb-4">
        <Avatar person={pro} size={72} className="-mt-9 border-4 border-surface" />
        <h3 className="mt-2 flex items-center gap-1.5 text-[18px]">
          <a href={`#pro-${pro.id}`} className="truncate after:absolute after:inset-0 group-hover:underline">{pro.name}</a><Verified pro={pro} />
        </h3>
        <p className="text-sm text-ink-2">{kindLabel(pro)}, {pro.experienceYears} years</p>
        <p className="mt-2 line-clamp-2 min-h-[45px] text-[15px] leading-snug">{pro.headline}</p>
        {reasons?.length ? (
          <ul className="mt-3 grid gap-1 text-sm text-ink-2">{reasons.map((r) => <li key={r} className="flex gap-2"><span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-brand" />{r}</li>)}</ul>
        ) : (
          <div className="mt-3 flex flex-wrap gap-1.5">{pro.specialisations.slice(0, 2).map((s) => <Badge key={s}>{s}</Badge>)}</div>
        )}
        <div className="mt-auto pt-4">
          <Where pro={pro} />
          <div className="mt-2 flex items-end justify-between border-t border-line pt-3">
            <Rating value={pro.rating} count={pro.reviewCount} />
            <Price pro={pro} className="text-right" />
          </div>
        </div>
      </div>
    </article>
  );
}

export function ProRow({ pro }: { pro: Professional }) {
  return (
    <article className="group relative flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-line bg-surface p-4 transition hover:border-line-2 hover:shadow-lift sm:flex-nowrap">
      <Avatar person={pro} size={68} />
      <div className="min-w-[200px] flex-1">
        <h3 className="flex items-center gap-1.5 text-[18px]"><a href={`#pro-${pro.id}`} className="truncate after:absolute after:inset-0 group-hover:underline">{pro.name}</a><Verified pro={pro} /></h3>
        <p className="line-clamp-1 text-[15px]">{pro.headline}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1"><Rating value={pro.rating} count={pro.reviewCount} /><span className="text-sm text-ink-2">{pro.experienceYears} years</span><Where pro={pro} /></div>
      </div>
      <div className="flex w-full items-center justify-between gap-3 sm:w-auto">
        <Price pro={pro} className="sm:text-right" />
        <span className="relative z-10 flex"><CompareButton pro={pro} /><SaveButton pro={pro} /></span>
      </div>
    </article>
  );
}
