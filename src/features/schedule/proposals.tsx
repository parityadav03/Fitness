/** Before and after a change. Used wherever the schedule asks for confirmation. */
import { ArrowRight, Lock, TriangleAlert } from 'lucide-react';
import type { Proposal } from '../../domain/scheduler';
import { clock, clockRange } from '../../domain/time';
import type { Block, Commitment, Database, DateKey, ID } from '../../domain/types';
import { applyProposal, restoreDay, snapshotDay } from '../../store/actions/daily';
import { toast } from '../../store/store';
import { Notice } from '../../ui/basics';
import { DayRibbon } from '../../ui/DayRibbon';

/** Where an item came from, written to follow a comma. */
export const sourceOf = (db: Database, b: Block) =>
  b.proId ? `from ${db.pros[b.proId]?.name ?? 'your team'}` : b.category === 'meal' ? 'your usual meal time' : b.source === 'self' ? 'added by you' : 'your routine';

/** Apply a confirmed change and offer to undo it. */
export function confirmProposal(userId: ID, date: DateKey, proposal: Proposal, text: string, added?: Omit<Commitment, 'id' | 'userId'>) {
  const before = snapshotDay(userId, date);
  const id = applyProposal(userId, date, proposal, added);
  toast(text, { action: { label: 'Undo', run: () => restoreDay(userId, date, before, id) } });
}

export const blocked = (p: Proposal) => p.protectedHits.length > 0;

/** Why a proposal cannot go ahead, in one sentence. */
export const protectedText = (p: Proposal) => `This overlaps ${p.protectedHits.map((b) => `${b.title} (${clockRange(b.start, b.end)})`).join(' and ')}, which ${p.protectedHits.length > 1 ? 'are' : 'is'} fixed.`;

export function ProposalView({ proposal, wake }: { proposal: Proposal; wake: number }) {
  if (blocked(proposal)) return <Notice tone="bad" icon={Lock}>{protectedText(proposal)}</Notice>;
  const changed = new Set([proposal.anchor.id, ...proposal.moves.map((m) => m.block.id)]);
  return (
    <div data-testid="proposal">
      <h3 className="font-sans text-sm font-semibold text-ink-2">Before</h3>
      <DayRibbon onPanel={false} blocks={proposal.before} wake={wake} />
      <h3 className="mt-2 font-sans text-sm font-semibold text-ink-2">After</h3>
      <DayRibbon onPanel={false} blocks={proposal.after} wake={wake} changed={changed} />
      <ul className="mt-3 divide-y divide-line border-y border-line">
        <li className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5"><span className="font-semibold">{proposal.anchor.title}</span><span className="num">{clockRange(proposal.anchor.start, proposal.anchor.end)}</span></li>
        {proposal.moves.map((m) => (
          <li key={m.block.id} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5">
            <span><span className="font-semibold">{m.block.title}</span><span className="block text-sm text-ink-2">{m.reason}{m.shortened ? ', shortened' : ''}</span></span>
            <span className="num inline-flex items-center gap-1.5"><s className="text-ink-2">{clock(m.from.start)}</s><ArrowRight size={14} className="text-ink-3" aria-label="to" /><strong>{clock(m.to.start)}</strong></span>
          </li>
        ))}
      </ul>
      {!proposal.moves.length && !proposal.unplaced.length && <p className="mt-3 text-sm text-ink-2">Nothing else has to move.</p>}
      {proposal.unplaced.length > 0 && (
        <Notice tone="warn" icon={TriangleAlert} className="mt-3">
          No room left on this day for {proposal.unplaced.map((b) => b.title.toLowerCase()).join(' and ')}. {proposal.unplaced.length > 1 ? 'They' : 'It'} will be marked as skipped, and you can move or restore {proposal.unplaced.length > 1 ? 'them' : 'it'} from the day.
        </Notice>
      )}
      {proposal.warnings.map((w) => <Notice key={w} tone="warn" icon={TriangleAlert} className="mt-3">{w}</Notice>)}
    </div>
  );
}
