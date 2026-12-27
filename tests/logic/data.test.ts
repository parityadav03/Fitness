import { describe, expect, it } from 'vitest';
import { EXERCISE, EXERCISES } from '../../src/data/exercises';
import { FOOD, FOODS } from '../../src/data/foods';
import { createDatabase, mealDaysFrom, workoutDaysFrom } from '../../src/data/seed';
import { MEAL_TEMPLATES, WORKOUT_TEMPLATES } from '../../src/data/templates';
import { clientView, NO_ACCESS } from '../../src/domain/access';
import { dayStats } from '../../src/domain/analytics';
import { foodIn, readBlocks } from '../../src/domain/calendar';
import { filterPros, listed, NO_FILTERS, recommendations } from '../../src/domain/match';
import { checkPlan, dailyTarget, groceryList, restingEnergy, sumDay, sumItems } from '../../src/domain/nutrition';
import { addDays, weekOf } from '../../src/domain/time';
import type { Database } from '../../src/domain/types';
import { accountIn } from '../../src/store/store';

const DATE = '2026-12-28';
const db = createDatabase(DATE, 1000);
const food = foodIn(db);

describe('seed data', () => {
  it('points only at things that exist', () => {
    for (const c of Object.values(db.connections)) {
      expect(db.people[c.userId], c.id).toBeTruthy();
      expect(db.pros[c.proId], c.id).toBeTruthy();
      expect(db.pros[c.proId].role).toBe(c.kind);
      expect(db.pros[c.proId].packages.some((p) => p.id === c.packageId), c.id).toBe(true);
    }
    for (const p of Object.values(db.workoutPlans)) {
      expect(db.people[p.userId]).toBeTruthy();
      for (const e of p.days.flatMap((d) => d.exercises)) expect(EXERCISE[e.exerciseId], e.exerciseId).toBeTruthy();
    }
    for (const l of db.foodLogs) expect(FOOD[l.foodId], l.foodId).toBeTruthy();
    for (const l of db.workoutLogs) for (const s of l.sets) expect(EXERCISE[s.exerciseId]).toBeTruthy();
    for (const n of [...db.notices.map((x) => x.accountId), ...db.audit.map((x) => x.actorId)]) expect(accountIn(db, n), n).toBeTruthy();
    for (const f of db.feedback) expect(db.people[f.userId] && db.pros[f.proId]).toBeTruthy();
    for (const list of [...Object.values(db.saved), ...Object.values(db.follows)]) for (const id of list) expect(db.pros[id], id).toBeTruthy();
  });

  it('has unique ids and complete templates', () => {
    for (const list of [EXERCISES, FOODS, db.foodLogs, db.workoutLogs, db.commitments]) expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
    for (const t of WORKOUT_TEMPLATES) for (const e of workoutDaysFrom(t.id, 'x').flatMap((d) => d.exercises)) expect(EXERCISE[e.exerciseId], `${t.id} ${e.exerciseId}`).toBeTruthy();
    for (const t of MEAL_TEMPLATES) {
      const days = mealDaysFrom(t.id, 'x');
      expect(new Set(days.flatMap((d) => d.weekdays)).size).toBe(7);
      for (const i of days.flatMap((d) => d.meals).flatMap((m) => [...m.items, ...m.alternatives.flat()])) expect(FOOD[i.foodId], `${t.id} ${i.foodId}`).toBeTruthy();
    }
  });

  it('lists at least 12 verified professionals, and hides the ones still waiting', () => {
    const pros = Object.values(db.pros);
    expect(pros.filter(listed).length).toBeGreaterThanOrEqual(12);
    expect(filterPros(pros, NO_FILTERS).some((p) => p.verification !== 'verified')).toBe(false);
  });

  it('keeps every food close to its own macros', () => {
    for (const f of FOODS) {
      const fromMacros = f.protein * 4 + f.carbs * 4 + f.fat * 9;
      expect(Math.abs(fromMacros - f.kcal), `${f.name}: ${fromMacros} vs ${f.kcal}`).toBeLessThanOrEqual(Math.max(14, f.kcal * 0.12));
    }
  });

  it('keeps meal templates near their own targets', () => {
    for (const t of MEAL_TEMPLATES) for (const d of mealDaysFrom(t.id, 'x')) {
      const total = sumDay(d, food);
      for (const [key, room] of [['kcal', 0.1], ['protein', 0.2], ['carbs', 0.2], ['fat', 0.25]] as const) {
        expect(Math.abs(total[key] - t.target[key]), `${t.name}, ${d.label}: ${key} ${Math.round(total[key])} vs ${t.target[key]}`).toBeLessThanOrEqual(t.target[key] * room);
      }
    }
  });

  it('gives assigned meal plans no diet or allergy problems', () => {
    for (const p of Object.values(db.mealPlans)) {
      const issues = checkPlan(p.days, p.target, db.people[p.userId], food).filter((i) => i.level === 'stop');
      expect(issues.map((i) => `${p.userId}: ${i.text}`)).toEqual([]);
    }
  });
});

describe('nutrition', () => {
  it('adds up food by quantity', () => {
    const m = sumItems([{ foodId: 'roti', qty: 2 }, { foodId: 'dal-tadka', qty: 1 }], food);
    expect(m.kcal).toBe(2 * FOOD.roti.kcal + FOOD['dal-tadka'].kcal);
    expect(m.protein).toBeCloseTo(2 * 3.2 + 10);
  });

  it('never sets a target below resting energy', () => {
    for (const p of Object.values(db.people)) {
      const t = dailyTarget(p);
      expect(t.kcal).toBeGreaterThanOrEqual(Math.floor(restingEnergy(p) / 10) * 10);
      expect(Math.abs(t.protein * 4 + t.carbs * 4 + t.fat * 9 - t.kcal)).toBeLessThanOrEqual(12);
    }
  });

  it('flags allergens, diet clashes and cost', () => {
    const days = [{ id: 'd', label: 'Every day', weekdays: [0, 1, 2, 3, 4, 5, 6], meals: [{ slot: 'lunch' as const, items: [{ foodId: 'lemon-rice', qty: 1 }, { foodId: 'chicken-biryani', qty: 2 }], alternatives: [] }] }];
    const text = checkPlan(days, { kcal: 1230, protein: 60, carbs: 150, fat: 40 }, { diet: 'vegetarian', allergies: ['nuts'], foodBudget: 100 }, food).map((i) => i.text).join(' | ');
    expect(text).toContain('nuts');
    expect(text).toContain('does not fit a vegetarian diet');
    expect(text).toContain('daily food budget');
  });

  it('builds a week of groceries from the plan', () => {
    const plan = db.mealPlans['mp-anvita'];
    const week = groceryList(plan, weekOf(DATE), food);
    const oneDay = groceryList(plan, [DATE], food);
    expect(week.length).toBeGreaterThan(10);
    const flour = (l: typeof week) => l.find((x) => x.name === 'Wheat flour')!.qty;
    expect(flour(week)).toBeGreaterThan(flour(oneDay) * 5);
  });
});

describe('access', () => {
  const read = readBlocks;
  const withAccess = (access: object): Database => ({
    ...db, connections: { ...db.connections, 'c-anvita-vikrant-shetty': { ...db.connections['c-anvita-vikrant-shetty'], access: { ...NO_ACCESS, ...access } } },
  });

  it('returns nothing without an active connection', () => {
    expect(clientView(db, 'zainab-farooqui', 'farhan', read)).toBeNull();
    expect(clientView(db, 'norbu-lepcha', 'anvita', read)).toBeNull();
  });

  it('removes data as soon as access is revoked', () => {
    const v = clientView(withAccess({}), 'vikrant-shetty', 'anvita', read)!;
    expect(v.schedule ?? v.workouts ?? v.nutrition ?? v.body ?? v.sleep ?? v.diet ?? v.team).toBeUndefined();
    // The connection record lists permission names, so only look at the data itself.
    const text = JSON.stringify({ ...v, connection: undefined });
    for (const secret of ['weightKg', 'allergies', 'foodBudget', 'wake', 'email', 'coachBudget']) expect(text).not.toContain(secret);
    expect(v.goals).toEqual([]);
  });

  it('grants one area at a time', () => {
    const v = clientView(withAccess({ workouts: true }), 'vikrant-shetty', 'anvita', read)!;
    expect(v.workouts!.logs.length).toBeGreaterThan(0);
    expect(v.workouts!.logs.every((l) => l.userId === 'anvita')).toBe(true);
    expect(v.nutrition ?? v.body ?? v.sleep).toBeUndefined();
  });

  it('hides titles when only free or busy is shared', () => {
    const v = clientView(withAccess({ schedule: 'busy' }), 'vikrant-shetty', 'anvita', read)!;
    const titles = new Set(v.schedule!.blocks(DATE).filter((b) => !b.id.startsWith('workout')).map((b) => b.title));
    expect([...titles]).toEqual(['Busy']);
  });

  it('needs both professionals to be allowed before they see each other’s plans', () => {
    expect(clientView(withAccess({ coordinate: true }), 'vikrant-shetty', 'anvita', read)!.team!.mealPlan!.id).toBe('mp-anvita');
    const oneSided = withAccess({ coordinate: true });
    const other = oneSided.connections['c-anvita-sharvari-joglekar'];
    const blocked = { ...oneSided, connections: { ...oneSided.connections, [other.id]: { ...other, access: { ...other.access, coordinate: false } } } };
    expect(clientView(blocked, 'vikrant-shetty', 'anvita', read)!.team).toBeUndefined();
  });
});

describe('marketplace and history', () => {
  it('filters by price, mode and day', () => {
    const found = filterPros(Object.values(db.pros), { ...NO_FILTERS, kind: 'trainer', maxPrice: 3000, mode: 'online', day: 1 });
    expect(found.length).toBeGreaterThan(2);
    for (const p of found) {
      expect(Math.min(...p.packages.map((x) => x.price))).toBeLessThanOrEqual(3000);
      expect(p.modes).toContain('online');
      expect(p.availability[1]?.length).toBeGreaterThan(0);
    }
  });

  it('recommends a running coach to the half-marathon runner, with reasons', () => {
    const top = recommendations(db.people.sahana, Object.values(db.pros), [], 'trainer');
    expect(top[0].pro.id).toBe('norbu-lepcha');
    expect(top[0].reasons.length).toBeGreaterThan(0);
  });

  it('has a full year of steady history for the three personas', () => {
    for (const id of ['anvita', 'farhan', 'sahana']) {
      for (const ago of [1, 20, 30, 90, 200, 360]) {
        const s = dayStats(db, id, addDays(DATE, -ago));
        expect(s.steps, `${id} ${ago}`).toBeGreaterThan(1000);
        expect(s.sleep).toBeGreaterThan(200);
        expect(s.kcal).toBeGreaterThan(600);
      }
    }
  });
});
