/**
 * A believable past for the seeded demo people.
 *
 * The rows are generated from the person and the seed date, always the same way,
 * so they never need to be saved. Only the last few weeks become real records in
 * the database (see seed.ts).
 */
import { dailyTarget } from '../domain/nutrition';
import { addDays, daysBetween, weekdayOf } from '../domain/time';
import type { DateKey, Person } from '../domain/types';
import { buildPeople } from './people';

export interface HistoryRow {
  date: DateKey;
  weight: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  steps: number;
  water: number;
  sleep: number;
  planned: number;
  done: number;
}

/** Days held as real food, water and sleep records. */
export const LIVE_DAYS = 21;
/** Days held as real workout records. */
export const LIVE_WORKOUT_DAYS = 35;

export function random(seed: string): () => number {
  let a = 2166136261;
  for (let i = 0; i < seed.length; i++) a = Math.imul(a ^ seed.charCodeAt(i), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STEPS: Record<string, [number, number]> = {
  anvita: [5400, 8100], farhan: [7800, 9400], sahana: [9200, 11800], rajeev: [4100, 6900], ishita: [6200, 7800],
  girish: [6800, 8200], varun: [3900, 4600], latika: [5200, 7600], omkar: [8100, 9000],
};
/** How far the person has come: total change in kg, and over how many days. */
const CHANGE: Record<string, [number, number]> = {
  anvita: [5.4, 122], farhan: [-3.6, 90], sahana: [0.9, 200], rajeev: [5.1, 150], ishita: [-1.8, 95], girish: [1.6, 70],
  varun: [-1.5, 160], latika: [3.9, 100], omkar: [-2.4, 60],
};
const TRAINING_DAYS: Record<string, number[]> = {
  anvita: [1, 3, 5, 6], farhan: [1, 2, 4, 6], sahana: [2, 4, 6], rajeev: [1, 3, 5], ishita: [1, 2, 4, 6], girish: [1, 3, 5, 0],
  varun: [6], latika: [2, 5], omkar: [1, 2, 4, 6],
};

const cache = new Map<string, Map<DateKey, HistoryRow>>();

/** Built from the person as first seeded, so a new weight or an edited profile never rewrites the past. */
export function historyFor({ id }: Pick<Person, 'id'>, seedDate: DateKey): Map<DateKey, HistoryRow> {
  const key = `${id}|${seedDate}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const rows = new Map<DateKey, HistoryRow>();
  const person = buildPeople((n) => addDays(seedDate, -n)).find((p) => p.id === id);
  if (person) {
    const total = Math.min(400, daysBetween(person.joined, seedDate));
    const next = random(person.id);
    const target = dailyTarget(person);
    const [low, high] = STEPS[person.id] ?? [6000, 7500];
    const [change, span] = CHANGE[person.id] ?? [0, 100];
    const nightly = (person.wake - person.sleep + 1440 * 2) % 1440;
    let drift = 0;
    for (let ago = total; ago >= 1; ago--) {
      const date = addDays(seedDate, -ago);
      const day = weekdayOf(date);
      const weekend = day === 0 || day === 6;
      const t = 1 - ago / total;
      const noise = (size: number) => (next() - 0.5) * 2 * size;
      const x = Math.min(1, ago / span);
      drift = drift * 0.8 + noise(0.22);
      const wave = ago > span ? Math.sin((ago - span) / 34) * 0.45 : 0;
      const kcal = target.kcal + (change > 0 ? 1 : -1) * (1 - t) * 210 + (weekend ? 150 : 0) + noise(170);
      const protein = target.protein * (0.7 + 0.24 * t) + noise(9);
      const fat = (kcal * 0.29) / 9 + noise(6);
      const planned = (TRAINING_DAYS[person.id] ?? []).includes(day) ? 1 : 0;
      const done = planned && next() < 0.56 + 0.32 * t ? 1 : 0;
      rows.set(date, {
        date,
        weight: Math.round((person.weightKg + change * Math.pow(x, 0.92) + wave + drift) * 10) / 10,
        kcal: Math.round(kcal), protein: Math.round(protein), fat: Math.round(fat),
        carbs: Math.max(60, Math.round((kcal - protein * 4 - fat * 9) / 4)),
        steps: Math.round((low + (high - low) * t + (weekend ? -600 : 0) + (done ? 900 : 0) + noise(1700)) / 10) * 10,
        water: Math.round((1500 + 850 * t + noise(420)) / 50) * 50,
        sleep: Math.round(Math.max(270, nightly - 45 + 25 * t + (weekend ? 28 : 0) + noise(48))),
        planned, done,
      });
    }
  }
  cache.set(key, rows);
  return rows;
}
