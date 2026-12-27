/** Finding professionals: search, filters, sorting and recommendations. */
import type { Aim, Kind, Mode, Person, Professional } from './types';

export type SortId = 'best' | 'rating' | 'price-low' | 'price-high' | 'experience';

export interface ProFilters {
  text: string;
  kind: Kind | 'all';
  specialisation: string;
  minYears: number;
  qualification: string;
  gender: 'any' | 'female' | 'male';
  city: string;
  language: string;
  minRating: number;
  maxPrice: number;
  /** Weekday the client wants, or -1 for any day. */
  day: number;
  time: 'any' | 'morning' | 'afternoon' | 'evening';
  mode: 'any' | Mode;
  savedOnly: boolean;
  sort: SortId;
}

export const PRICE_CAP = 10000;

export const NO_FILTERS: ProFilters = {
  text: '', kind: 'all', specialisation: '', minYears: 0, qualification: '', gender: 'any', city: '', language: '', minRating: 0,
  maxPrice: PRICE_CAP, day: -1, time: 'any', mode: 'any', savedOnly: false, sort: 'best',
};

export const SORTS: { id: SortId; label: string }[] = [
  { id: 'best', label: 'Best match' },
  { id: 'rating', label: 'Highest rated' },
  { id: 'price-low', label: 'Price: low to high' },
  { id: 'price-high', label: 'Price: high to low' },
  { id: 'experience', label: 'Most experienced' },
];

export const fromPrice = (p: Professional) => Math.min(...p.packages.map((x) => x.price), Infinity);
export const listed = (p: Professional) => p.verification === 'verified' && p.packages.length > 0;

const PARTS = { morning: [300, 720], afternoon: [720, 1020], evening: [1020, 1380] } as const;

export function openAt(p: Professional, day: number, time: ProFilters['time']): boolean {
  const days = day >= 0 ? [day] : Object.keys(p.availability).map(Number);
  return days.some((d) =>
    (p.availability[d] ?? []).some((s) => time === 'any' || (s.start < PARTS[time][1] && s.end > PARTS[time][0])),
  );
}

const haystack = (p: Professional) =>
  [p.name, p.headline, p.role, p.city, p.area, ...p.specialisations, ...p.services.map((s) => s.name), ...p.languages, ...p.qualifications].join(' ').toLowerCase();

export function matchesText(p: Professional, text: string): boolean {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = haystack(p);
  return words.every((w) => hay.includes(w));
}

export function filterPros(pros: Professional[], f: ProFilters, saved: string[] = [], person?: Person): Professional[] {
  const found = pros.filter(
    (p) =>
      listed(p) &&
      matchesText(p, f.text) &&
      (f.kind === 'all' || p.role === f.kind) &&
      (!f.specialisation || p.specialisations.includes(f.specialisation)) &&
      p.experienceYears >= f.minYears &&
      (!f.qualification || p.qualifications.includes(f.qualification) || p.certifications.some((c) => c.name === f.qualification)) &&
      (f.gender === 'any' || p.gender === f.gender) &&
      (!f.city || p.city === f.city) &&
      (!f.language || p.languages.includes(f.language)) &&
      p.rating >= f.minRating &&
      (f.maxPrice >= PRICE_CAP || fromPrice(p) <= f.maxPrice) &&
      openAt(p, f.day, f.time) &&
      (f.mode === 'any' || p.modes.includes(f.mode)) &&
      (!f.savedOnly || saved.includes(p.id)),
  );
  const score = new Map(found.map((p) => [p.id, person ? recommend(person, p).score : p.rating * 10 + Math.min(p.reviewCount, 200) / 40]));
  return found.sort((a, b) => {
    switch (f.sort) {
      case 'rating': return b.rating - a.rating || b.reviewCount - a.reviewCount;
      case 'price-low': return fromPrice(a) - fromPrice(b);
      case 'price-high': return fromPrice(b) - fromPrice(a);
      case 'experience': return b.experienceYears - a.experienceYears;
      default: return score.get(b.id)! - score.get(a.id)!;
    }
  });
}

export function countActive(f: ProFilters): number {
  return (Object.keys(NO_FILTERS) as (keyof ProFilters)[]).filter((k) => k !== 'sort' && k !== 'text' && f[k] !== NO_FILTERS[k]).length;
}

/** Words in a profile that suggest a fit for each aim. */
const AIM_WORDS: Record<Aim, RegExp> = {
  'lose-weight': /fat loss|weight management|weight loss/i,
  'build-muscle': /muscle|strength|sports nutrition|powerlifting/i,
  'get-fitter': /functional|conditioning|dance|general fitness|calisthenics/i,
  'eat-better': /habit|budget|home cooking|plant|weight management/i,
  'sleep-better': /yoga|mobility|stress/i,
  'be-consistent': /desk|habit|beginner|working professionals/i,
  'train-for-event': /running|endurance|sports/i,
};

export const AIMS: { id: Aim; label: string }[] = [
  { id: 'lose-weight', label: 'Lose weight' },
  { id: 'build-muscle', label: 'Build muscle' },
  { id: 'get-fitter', label: 'Get fitter' },
  { id: 'eat-better', label: 'Eat better' },
  { id: 'sleep-better', label: 'Sleep better' },
  { id: 'be-consistent', label: 'Be consistent' },
  { id: 'train-for-event', label: 'Train for an event' },
];
export const aimLabel = (a: Aim) => AIMS.find((x) => x.id === a)!.label;

export interface Recommendation {
  pro: Professional;
  score: number;
  reasons: string[];
}

/** Score one professional for one person and say why, in the person's own terms. */
export function recommend(person: Person, pro: Professional): Recommendation {
  const reasons: string[] = [];
  let score = pro.rating * 4;
  const text = [...pro.specialisations, pro.headline].join(' ');
  const hits = person.aims.filter((a) => AIM_WORDS[a].test(text));
  if (hits.length) {
    score += 18 + hits.length * 6;
    reasons.push(`Works on your goal: ${aimLabel(hits[0]).toLowerCase()}`);
  }
  const price = fromPrice(pro);
  if (price <= person.coachBudget) {
    score += 12;
    reasons.push(`Within your ₹${person.coachBudget.toLocaleString('en-IN')} budget`);
  } else score -= Math.min(30, ((price - person.coachBudget) / person.coachBudget) * 30);
  const shared = pro.languages.filter((l) => person.languages.includes(l) && l !== 'English');
  if (shared.length) {
    score += 6;
    reasons.push(`Speaks ${shared[0]}`);
  }
  if (person.coaching !== 'online' && pro.modes.includes('offline') && pro.city === person.city) {
    score += 14;
    reasons.push(`Meets in person in ${pro.city}`);
  } else if (person.coaching === 'offline' && pro.city !== person.city) score -= 14;
  else if (person.coaching !== 'offline' && pro.modes.includes('online')) score += 4;
  if (person.occupation === 'student' && /student|budget/i.test(text)) {
    score += 10;
    reasons.push('Works with students');
  }
  if (person.preferredProGender !== 'any' && pro.gender !== person.preferredProGender) score -= 20;
  return { pro, score, reasons: reasons.slice(0, 3) };
}

export function recommendations(person: Person, pros: Professional[], exclude: string[], kind?: Kind, count = 3): Recommendation[] {
  return pros
    .filter((p) => listed(p) && !exclude.includes(p.id) && (!kind || p.role === kind))
    .map((p) => recommend(person, p))
    .sort((a, b) => b.score - a.score)
    .slice(0, count);
}
