/** Starting points professionals can load into the plan builders and then edit. */
import type { Level, Macros, MealItem, MealSlot } from '../domain/types';

export interface WorkoutTemplate {
  id: string;
  name: string;
  level: Level;
  summary: string;
  weeks: number;
  /** [weekday, title, "exercise sets x reps @kg /rest" per line] */
  days: [number, string, string][];
}

export const WORKOUT_TEMPLATES: WorkoutTemplate[] = [
  {
    id: 'desk-strong', name: 'Desk to strong', level: 'beginner', weeks: 8,
    summary: 'Three strength days and one mobility day for people who sit all day',
    days: [
      [1, 'Lower body and core', 'goblet-squat 3x12 @10 /75, rdl 3x12 @10 /75, glute-bridge 3x15 /45, plank 3x35 /40, hip-flexor-stretch 2x40 /15'],
      [3, 'Push and pull', 'db-bench 3x10 @8 /75, db-row 3x12 @10 /75, shoulder-press 3x10 @6 /60, face-pull 3x15 @10 /45, dead-bug 3x10 /40'],
      [5, 'Full body circuit', 'goblet-squat 3x10 @12 /60, push-up 3x8 /60, kb-swing 3x12 @8 /60, mountain-climber 3x30 /40, side-plank 2x25 /30'],
      [6, 'Mobility and walk', 'surya-namaskar 3x6 /30, thoracic-rotation 2x10 /20, cat-cow 2x12 /15, brisk-walk 1x1200 /0'],
    ],
  },
  {
    id: 'student-muscle', name: 'Campus muscle builder', level: 'beginner', weeks: 10,
    summary: 'Bodyweight and dumbbells, four short sessions between classes',
    days: [
      [1, 'Push day', 'push-up 4x12 /60, db-bench 3x10 @12 /75, pike-push-up 3x8 /60, tricep-dip 3x12 /60, lateral-raise 3x15 @5 /45'],
      [2, 'Pull day', 'pull-up 4x6 /90, db-row 3x12 @14 /60, band-row 3x15 /45, bicep-curl 3x12 @8 /45'],
      [4, 'Leg day', 'goblet-squat 4x12 @16 /75, split-squat 3x10 @10 /75, rdl 3x12 @14 /75, calf-raise 4x18 /40'],
      [6, 'Core and conditioning', 'skipping 5x60 /45, hanging-knee-raise 3x10 /60, plank 3x45 /40, burpee 3x10 /60'],
    ],
  },
  {
    id: 'home-basics', name: 'Home basics, no equipment', level: 'beginner', weeks: 6,
    summary: 'Three quiet, small-space sessions for complete beginners',
    days: [
      [1, 'Whole body A', 'squat 3x12 /60, incline-push-up 3x10 /60, glute-bridge 3x15 /45, dead-bug 3x8 /40'],
      [3, 'Whole body B', 'lunge 3x10 /60, superman 3x25 /40, band-row 3x12 /45, plank 3x25 /40'],
      [5, 'Move and sweat', 'jumping-jack 4x40 /30, squat 3x15 /45, mountain-climber 3x25 /40, bicycle-crunch 3x14 /40, childs-pose 1x60 /0'],
    ],
  },
  {
    id: 'half-marathon', name: 'Stronger runner', level: 'intermediate', weeks: 12,
    summary: 'Two runs, two strength days and a mobility reset',
    days: [
      [1, 'Runner strength', 'split-squat 3x10 @8 /75, rdl 3x12 @12 /75, calf-raise 4x15 /40, side-plank 3x30 /30'],
      [2, 'Easy run', 'easy-run 1x2400 /0, hip-flexor-stretch 2x45 /15'],
      [4, 'Tempo run', 'easy-run 1x600 /60, tempo-run 2x600 /120, brisk-walk 1x300 /0'],
      [5, 'Upper body and core', 'push-up 3x12 /60, db-row 3x12 @10 /60, plank 3x50 /40, band-walk 3x14 /40'],
      [0, 'Long easy run', 'easy-run 1x3900 /0, surya-namaskar 1x5 /0'],
    ],
  },
  {
    id: 'yoga-reset', name: 'Yoga reset', level: 'beginner', weeks: 4,
    summary: 'Gentle daily flow for stiff backs and better sleep',
    days: [
      [1, 'Morning flow', 'cat-cow 2x12 /15, surya-namaskar 4x5 /30, thoracic-rotation 2x10 /15, childs-pose 2x60 /10'],
      [3, 'Hips and back', 'hip-flexor-stretch 3x45 /15, glute-bridge 3x12 /30, superman 3x20 /30, childs-pose 2x60 /10'],
      [5, 'Balance and breath', 'surya-namaskar 5x5 /30, side-plank 2x20 /30, cat-cow 2x12 /15, childs-pose 2x90 /10'],
      [0, 'Slow Sunday', 'surya-namaskar 3x5 /30, thoracic-rotation 2x12 /15, hip-flexor-stretch 2x60 /15'],
    ],
  },
  {
    id: 'barbell-base', name: 'Barbell base', level: 'intermediate', weeks: 8,
    summary: 'Four classic lifts with patient progress',
    days: [
      [1, 'Squat focus', 'back-squat 4x6 @50 /150, leg-press 3x10 @90 /90, hanging-knee-raise 3x10 /60'],
      [2, 'Bench focus', 'bench-press 4x6 @40 /150, db-row 3x10 @16 /75, tricep-pushdown 3x12 @20 /60'],
      [4, 'Deadlift focus', 'deadlift 4x5 @70 /180, lat-pulldown 3x10 @40 /75, plank 3x45 /45'],
      [6, 'Press and accessories', 'shoulder-press 4x8 @12 /90, hip-thrust 3x10 @50 /90, face-pull 3x15 @15 /45, bicep-curl 3x12 @10 /45'],
    ],
  },
];

export interface MealTemplate {
  id: string;
  name: string;
  summary: string;
  target: Macros;
  days: { label: string; weekdays: number[]; meals: Record<MealSlot, string> }[];
}

const WORKWEEK = [1, 2, 3, 4, 5];
const WEEKEND = [6, 0];

/** Meals are "food*qty + food | alternative + alternative". */
export const MEAL_TEMPLATES: MealTemplate[] = [
  {
    id: 'veg-office', name: 'Vegetarian, office days', summary: 'Tiffin-friendly lunches, about 1,550 kcal',
    target: { kcal: 1550, protein: 75, carbs: 195, fat: 52 },
    days: [
      {
        label: 'Weekdays', weekdays: WORKWEEK,
        meals: {
          breakfast: 'paneer-chilla + coconut-chutney | moong-chilla + hung-curd | idli*1.5 + sambar',
          lunch: 'roti*2 + dal-tadka + mixed-veg + curd | jowar-bhakri + rajma + green-salad',
          snack: 'roasted-chana + chai | fruit-bowl + buttermilk',
          dinner: 'roti + palak-paneer + green-salad | millet-khichdi + kadhi',
        },
      },
      {
        label: 'Weekend', weekdays: WEEKEND,
        meals: {
          breakfast: 'besan-chilla + curd | plain-dosa + sambar',
          lunch: 'brown-rice + chole + raita | veg-pulao + dal-tadka',
          snack: 'sprouts-chaat | makhana + chai',
          dinner: 'roti*2 + paneer-bhurji + green-salad | khichdi + curd',
        },
      },
    ],
  },
  {
    id: 'student-bulk', name: 'Hostel high-protein', summary: 'Low-cost, about 2,600 kcal with eggs and chicken',
    target: { kcal: 2600, protein: 135, carbs: 345, fat: 76 },
    days: [
      {
        label: 'Every day', weekdays: [0, 1, 2, 3, 4, 5, 6],
        meals: {
          breakfast: 'egg-bhurji + roti*3 + milk | poha*2 + boiled-eggs + banana',
          lunch: 'rice*1.5 + dal-tadka + soya-curry + curd | rice*1.5 + rajma*1.5 + curd',
          snack: 'sattu + banana + roasted-chana | boiled-eggs + banana*2',
          dinner: 'roti*3 + chicken-curry + green-salad | roti*3 + egg-curry + dal-tadka',
        },
      },
    ],
  },
  {
    id: 'vegan-steady', name: 'Plant-based steady energy', summary: 'No dairy, about 1,850 kcal',
    target: { kcal: 1850, protein: 82, carbs: 275, fat: 47 },
    days: [
      {
        label: 'Every day', weekdays: [0, 1, 2, 3, 4, 5, 6],
        meals: {
          breakfast: 'moong-chilla + coconut-chutney + banana | besan-chilla + fruit-bowl',
          lunch: 'brown-rice + rajma + mixed-veg + green-salad | roti*2 + chole + green-salad',
          snack: 'sattu + guava | sprouts-chaat',
          dinner: 'roti*3 + soya-curry + bhindi | millet-khichdi*1.5 + baingan-bharta',
        },
      },
    ],
  },
  {
    id: 'endurance-egg', name: 'Runner fuel, with eggs', summary: 'More carbohydrate on long-run days, about 2,150 kcal',
    target: { kcal: 2150, protein: 90, carbs: 285, fat: 72 },
    days: [
      {
        label: 'Training days', weekdays: [1, 2, 4, 5],
        meals: {
          breakfast: 'omelette-toast + banana | oats-milk + boiled-eggs',
          lunch: 'rice*1.5 + dal-tadka + bhindi + curd | roti*3 + rajma + raita',
          snack: 'banana-shake | sweet-potato + buttermilk',
          dinner: 'roti*3 + egg-curry + green-salad | quinoa-pulao*1.5 + paneer-tikka',
        },
      },
      {
        label: 'Long run and rest days', weekdays: [0, 3, 6],
        meals: {
          breakfast: 'poha*1.5 + boiled-eggs + filter-coffee | idli*2 + sambar + boiled-eggs',
          lunch: 'veg-pulao*1.5 + paneer-tikka + raita | rice*1.5 + sambar + egg-curry',
          snack: 'fruit-bowl + hung-curd | sprouts-chaat + banana',
          dinner: 'khichdi*1.5 + curd | roti*3 + palak-paneer',
        },
      },
    ],
  },
  {
    id: 'light-1800', name: 'Balanced non-vegetarian', summary: 'Fish or chicken once a day, about 1,800 kcal',
    target: { kcal: 1800, protein: 120, carbs: 207, fat: 55 },
    days: [
      {
        label: 'Every day', weekdays: [0, 1, 2, 3, 4, 5, 6],
        meals: {
          breakfast: 'idli*1.5 + sambar + boiled-eggs | omelette-toast',
          lunch: 'rice + fish-curry + mixed-veg + buttermilk | roti*2 + chicken-curry + green-salad',
          snack: 'roasted-chana + chai | hung-curd + apple',
          dinner: 'roti*2 + grilled-chicken + green-salad | jowar-bhakri + egg-curry + mixed-veg',
        },
      },
    ],
  },
];

/* ---------- parsing ---------- */

export function parseExercises(line: string): { exerciseId: string; sets: number; reps: number; weightKg?: number; restSec: number }[] {
  return line.split(', ').map((part) => {
    const m = /^([\w-]+) (\d+)x(\d+)(?: @(\d+(?:\.\d+)?))? \/(\d+)$/.exec(part);
    if (!m) throw new Error(`Bad exercise line: ${part}`);
    return { exerciseId: m[1], sets: Number(m[2]), reps: Number(m[3]), weightKg: m[4] ? Number(m[4]) : undefined, restSec: Number(m[5]) };
  });
}

const parseMeal = (text: string): MealItem[] =>
  text.split(' + ').map((part) => {
    const [foodId, qty] = part.trim().split('*');
    return { foodId, qty: qty ? Number(qty) : 1 };
  });

export function parseMealLine(line: string): { items: MealItem[]; alternatives: MealItem[][] } {
  const [first, ...rest] = line.split(' | ');
  return { items: parseMeal(first), alternatives: rest.map(parseMeal) };
}
