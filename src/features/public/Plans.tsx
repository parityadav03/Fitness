import { Check, Clock } from 'lucide-react';
import { useState } from 'react';
import { INDIVIDUAL_PLANS, PROFESSIONAL_PLANS, type Membership } from '../../config/plans';
import { cx, LinkButton, rupees, Segmented } from '../../ui/basics';

function Plan({ plan, to }: { plan: Membership; to: string }) {
  return (
    <article className={cx('flex flex-col rounded-3xl p-6', plan.best ? 'border border-transparent bg-panel text-on-panel' : 'border border-line bg-surface')}>
      <h3 className="text-[21px]">{plan.name}</h3>
      <p className={cx('mt-1 min-h-[44px] text-[15px]', plan.best ? 'text-on-panel-2' : 'text-ink-2')}>{plan.line}</p>
      <p className="mt-3 flex items-baseline gap-1.5"><span className="display num text-[44px]">{rupees(plan.price)}</span><span className={cx('text-sm', plan.best ? 'text-on-panel-2' : 'text-ink-2')}>a month</span></p>
      <ul className="mt-5 grid gap-2.5 text-[15px]">
        {plan.now.map((f) => <li key={f} className="flex gap-2.5"><Check size={18} className={cx('mt-0.5 shrink-0', plan.best ? 'text-brand' : 'text-good')} aria-hidden />{f}</li>)}
        {plan.later.map((f) => <li key={f} className={cx('flex gap-2.5', plan.best ? 'text-on-panel-2' : 'text-ink-2')}><Clock size={18} className="mt-0.5 shrink-0" aria-hidden /><span>{f} <span className="text-sm">(coming soon)</span></span></li>)}
      </ul>
      <div className="mt-auto pt-6"><LinkButton to={to} block variant={plan.best ? 'accent' : 'outline'}>{plan.price ? 'Try it in the demo' : 'Start free'}</LinkButton></div>
    </article>
  );
}

/** Membership cards with a switch between people and professionals. */
export function Plans({ start = 'individual' }: { start?: 'individual' | 'professional' }) {
  const [side, setSide] = useState(start);
  return (
    <div>
      <Segmented label="Who the plan is for" value={side} onChange={setSide} options={[{ id: 'individual', label: 'For you' }, { id: 'professional', label: 'For professionals' }]} />
      <div className={cx('mt-6 grid gap-4', side === 'individual' ? 'md:grid-cols-3' : 'max-w-[820px] md:grid-cols-2')}>
        {side === 'individual' ? INDIVIDUAL_PLANS.map((p) => <Plan key={p.id} plan={p} to="register-individual" />) : PROFESSIONAL_PLANS.map((p) => <Plan key={p.id} plan={p} to="for-professionals" />)}
      </div>
      <p className="mt-4 text-sm text-ink-2">Illustrative prices. This demo has no payments and never asks for card or bank details. Professionals set their own coaching fees.</p>
    </div>
  );
}
