/** Membership plans. Prices are illustrative and nothing is charged. */
export interface Membership {
  id: string;
  name: string;
  price: number;
  line: string;
  /** Works in this version. */
  now: string[];
  /** Arrives in a later phase. */
  later: string[];
  best?: boolean;
}

export const INDIVIDUAL_PLANS: Membership[] = [
  {
    id: 'free', name: 'Free', price: 0, line: 'Plan your day and meet the right people',
    now: ['Daily schedule with conflict checks', 'Exercise library and Indian food database', 'Search, compare and connect with professionals'], later: [],
  },
  {
    id: 'premium', name: 'Premium', price: 299, line: 'For people following a plan', best: true,
    now: ['Everything in Free', 'A trainer and a nutritionist working together', 'Progress charts across a full year'], later: ['Weekly performance report'],
  },
  {
    id: 'pro', name: 'Pro', price: 599, line: 'For people who want a hand with the whole week',
    now: ['Everything in Premium'], later: ['Grace, the planning assistant', 'Wearable sync', 'Paid challenges included'],
  },
];

export const PROFESSIONAL_PLANS: Membership[] = [
  {
    id: 'basic', name: 'Professional Basic', price: 499, line: 'For a growing practice',
    now: ['Verified profile in search', 'Up to 15 clients', 'Workout and meal plan builders'], later: ['Online booking'],
  },
  {
    id: 'plus', name: 'Professional Pro', price: 999, line: 'For a full roster', best: true,
    now: ['Everything in Basic', 'Unlimited clients', 'Shared notes with other professionals'], later: ['Group training', 'Earnings and invoices'],
  },
];
