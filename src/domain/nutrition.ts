import type {
  Allergen, DateKey, Diet, Food, FoodLog, ID, Macros, MealDay, MealItem, MealPlan, MealSlot, Person, PlanMeal,
} from './types';
import { weekdayOf } from './time';

export const SLOTS: { id: MealSlot; label: string }[] = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'snack', label: 'Evening snack' },
  { id: 'dinner', label: 'Dinner' },
];
export const slotLabel = (slot: MealSlot) => SLOTS.find((s) => s.id === slot)!.label;

export const DIETS: { id: Diet; label: string; allows: Food['diet'][] }[] = [
  { id: 'vegan', label: 'Vegan', allows: ['vegan'] },
  { id: 'vegetarian', label: 'Vegetarian', allows: ['vegan', 'milk'] },
  { id: 'eggetarian', label: 'Vegetarian with eggs', allows: ['vegan', 'milk', 'egg'] },
  { id: 'non-vegetarian', label: 'Non-vegetarian', allows: ['vegan', 'milk', 'egg', 'meat'] },
];
export const dietLabel = (d: Diet) => DIETS.find((x) => x.id === d)!.label;
export const ALLERGENS: { id: Allergen; label: string }[] = [
  { id: 'gluten', label: 'Gluten' },
  { id: 'dairy', label: 'Dairy' },
  { id: 'nuts', label: 'Nuts and peanuts' },
  { id: 'soy', label: 'Soy' },
  { id: 'egg', label: 'Egg' },
  { id: 'fish', label: 'Fish and shellfish' },
  { id: 'sesame', label: 'Sesame' },
];
export const allergenLabel = (a: Allergen) => ALLERGENS.find((x) => x.id === a)!.label;

export const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0 };

export type FoodLookup = (id: ID) => Food | undefined;

export function addMacros(a: Macros, b: Macros, times = 1): Macros {
  return {
    kcal: a.kcal + b.kcal * times,
    protein: a.protein + b.protein * times,
    carbs: a.carbs + b.carbs * times,
    fat: a.fat + b.fat * times,
  };
}

export const sumItems = (items: MealItem[], food: FoodLookup): Macros =>
  items.reduce((sum, i) => {
    const f = food(i.foodId);
    return f ? addMacros(sum, f, i.qty) : sum;
  }, ZERO);

export const sumLogs = (logs: FoodLog[], food: FoodLookup) => sumItems(logs, food);
export const sumDay = (day: MealDay, food: FoodLookup) => sumItems(day.meals.flatMap((m) => m.items), food);
export const costOf = (items: MealItem[], food: FoodLookup) => items.reduce((n, i) => n + (food(i.foodId)?.cost ?? 0) * i.qty, 0);

export const roundMacros = (m: Macros): Macros => ({
  kcal: Math.round(m.kcal), protein: Math.round(m.protein), carbs: Math.round(m.carbs), fat: Math.round(m.fat),
});

/** "2 × Roti, Dal tadka" */
export const describeItems = (items: MealItem[], food: FoodLookup) =>
  items
    .map((i) => {
      const f = food(i.foodId);
      return f ? (i.qty === 1 ? f.name : `${i.qty} × ${f.name}`) : null;
    })
    .filter(Boolean)
    .join(', ');

/* ---------- energy needs ---------- */

export const ACTIVITY = [
  { value: 1.3, label: 'Mostly sitting' },
  { value: 1.45, label: 'Light: walks most days' },
  { value: 1.6, label: 'Moderate: trains 3 to 5 days' },
  { value: 1.75, label: 'High: trains hard most days' },
];

/** Mifflin-St Jeor resting energy. Uses the midpoint when gender is not given. */
export function restingEnergy(p: Pick<Person, 'weightKg' | 'heightCm' | 'age' | 'gender'>): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  const offset = p.gender === 'male' ? 5 : p.gender === 'female' ? -161 : -78;
  return Math.round(base + offset);
}

export function defaultActivity(p: Pick<Person, 'workoutDays'>): number {
  return p.workoutDays >= 6 ? 1.75 : p.workoutDays >= 3 ? 1.6 : p.workoutDays >= 1 ? 1.45 : 1.3;
}

/** A general daily target. Never goes below resting energy or 1,200 kcal. */
export function dailyTarget(p: Person, activity = defaultActivity(p)): Macros {
  const rest = restingEnergy(p);
  const need = rest * activity;
  const shift = p.aims.includes('lose-weight') ? -0.18 : p.aims.includes('build-muscle') ? 0.1 : 0;
  const kcal = Math.round(Math.max(1200, rest, need * (1 + shift)) / 10) * 10;
  return targetFor(kcal, p);
}

export function targetFor(kcal: number, p: Pick<Person, 'weightKg' | 'aims'>): Macros {
  const perKg = p.aims.includes('build-muscle') || p.aims.includes('lose-weight') ? 1.5 : 1.2;
  const protein = Math.round(Math.min(p.weightKg * perKg, (kcal * 0.3) / 4));
  const fat = Math.round((kcal * 0.3) / 9);
  return { kcal, protein, fat, carbs: Math.round((kcal - protein * 4 - fat * 9) / 4) };
}

/* ---------- plans ---------- */

export const mealDay = (plan: MealPlan, date: DateKey): MealDay | undefined =>
  date >= plan.startDate ? plan.days.find((d) => d.weekdays.includes(weekdayOf(date))) : undefined;

/** The dishes for one meal, after any alternative the person picked for that date. */
export function chosenItems(meal: PlanMeal, swap: number | undefined): MealItem[] {
  return swap === undefined ? meal.items : (meal.alternatives[swap] ?? meal.items);
}

export interface PlanIssue {
  level: 'stop' | 'warn';
  text: string;
  dayId?: ID;
  slot?: MealSlot;
}

export interface DietaryNeeds {
  diet?: Diet;
  /** Undefined when the client has not shared allergies. */
  allergies?: Allergen[];
  foodBudget?: number;
}

/** Check a draft meal plan against what the client eats, avoids and can spend. */
export function checkPlan(days: MealDay[], target: Macros, needs: DietaryNeeds, food: FoodLookup): PlanIssue[] {
  const issues: PlanIssue[] = [];
  const allows = needs.diet ? DIETS.find((d) => d.id === needs.diet)!.allows : null;
  const covered = new Set(days.flatMap((d) => d.weekdays));
  if (covered.size < 7) issues.push({ level: 'warn', text: `${7 - covered.size} ${covered.size === 6 ? 'day has' : 'days have'} no meals planned` });

  for (const day of days) {
    for (const meal of day.meals) {
      for (const item of [...meal.items, ...meal.alternatives.flat()]) {
        const f = food(item.foodId);
        if (!f) continue;
        const clash = f.allergens.filter((a) => needs.allergies?.includes(a));
        if (clash.length) {
          issues.push({ level: 'stop', dayId: day.id, slot: meal.slot, text: `${f.name} contains ${clash.map((a) => allergenLabel(a).toLowerCase()).join(', ')}, which this client avoids` });
        }
        if (allows && !allows.includes(f.diet)) {
          issues.push({ level: 'stop', dayId: day.id, slot: meal.slot, text: `${f.name} does not fit a ${dietLabel(needs.diet!).toLowerCase()} diet` });
        }
      }
    }
    const items = day.meals.flatMap((m) => m.items);
    if (!items.length) {
      issues.push({ level: 'warn', dayId: day.id, text: `${day.label} has no meals yet` });
      continue;
    }
    const total = sumItems(items, food);
    const off = total.kcal - target.kcal;
    if (Math.abs(off) > target.kcal * 0.1) {
      issues.push({ level: 'warn', dayId: day.id, text: `${day.label} is ${Math.abs(Math.round(off))} kcal ${off > 0 ? 'over' : 'under'} the target` });
    }
    const cost = costOf(items, food);
    if (needs.foodBudget && cost > needs.foodBudget) {
      issues.push({ level: 'warn', dayId: day.id, text: `${day.label} costs about ₹${Math.round(cost)}, above the ₹${needs.foodBudget} daily food budget` });
    }
  }
  const seen = new Set<string>();
  return issues.filter((i) => !seen.has(i.text) && seen.add(i.text)).sort((a, b) => (a.level === b.level ? 0 : a.level === 'stop' ? -1 : 1));
}

/* ---------- grocery list ---------- */

export interface GroceryLine {
  name: string;
  qty: number;
  unit: string;
  aisle: string;
}

const AISLES: [string, RegExp][] = [
  ['Vegetables and fruit', /onion|tomato|potato|spinach|vegetable|okra|cauliflower|brinjal|cucumber|carrot|lemon|banana|apple|guava|papaya|fruit|corn|coconut water|beans|sweet potato|peas|capsicum|ginger|coriander|sprouts/],
  ['Dairy and eggs', /milk|curd|paneer|ghee|butter|cheese|egg/],
  ['Meat and fish', /chicken|fish|mutton/],
  ['Grains and flour', /rice|flour|oats|semolina|poha|bread|quinoa|millet|ragi|puffed/],
  ['Pulses and protein', /dal|chana|chickpea|kidney|moong|soya|tofu|sattu|whey|besan|peanut|almond|nuts|makhana/],
];

export function groceryList(plan: MealPlan, dates: DateKey[], food: FoodLookup, swaps: Record<DateKey, Partial<Record<MealSlot, number>>> = {}): GroceryLine[] {
  const lines = new Map<string, GroceryLine>();
  for (const date of dates) {
    const day = mealDay(plan, date);
    if (!day) continue;
    for (const meal of day.meals) {
      for (const item of chosenItems(meal, swaps[date]?.[meal.slot])) {
        for (const g of food(item.foodId)?.ingredients ?? []) {
          const key = `${g.name}|${g.unit}`;
          const line = lines.get(key) ?? { name: g.name, unit: g.unit, qty: 0, aisle: AISLES.find(([, re]) => re.test(g.name.toLowerCase()))?.[0] ?? 'Pantry' };
          line.qty += g.qty * item.qty;
          lines.set(key, line);
        }
      }
    }
  }
  return [...lines.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function formatQty(line: Pick<GroceryLine, 'qty' | 'unit'>): string {
  if (line.unit === 'g' && line.qty >= 1000) return `${(line.qty / 1000).toFixed(line.qty >= 10000 ? 0 : 1)} kg`;
  if (line.unit === 'ml' && line.qty >= 1000) return `${(line.qty / 1000).toFixed(1)} L`;
  if (line.unit === 'pc') return `${Math.ceil(line.qty)}`;
  return `${Math.ceil(line.qty / 5) * 5} ${line.unit}`;
}
