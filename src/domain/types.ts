/**
 * Shared vocabulary for the whole product. Each interface maps to a table (or a
 * JSON column) in the future PostgreSQL schema, so names stay close to that.
 */

export type ID = string;
/** Local calendar date, YYYY-MM-DD. */
export type DateKey = string;

export type Kind = 'trainer' | 'nutritionist';
export type Role = 'individual' | Kind | 'admin';
export type Gender = 'female' | 'male' | 'other' | 'undisclosed';
export type Level = 'beginner' | 'intermediate' | 'advanced';
export type Diet = 'vegan' | 'vegetarian' | 'eggetarian' | 'non-vegetarian';
export type Allergen = 'gluten' | 'dairy' | 'nuts' | 'soy' | 'egg' | 'fish' | 'sesame';
export type Mode = 'online' | 'offline';
export type WindowId = 'early' | 'morning' | 'midday' | 'evening' | 'night';
export type Aim =
  | 'lose-weight'
  | 'build-muscle'
  | 'get-fitter'
  | 'eat-better'
  | 'sleep-better'
  | 'be-consistent'
  | 'train-for-event';

/* ---------- people ---------- */

export interface PortraitSpec {
  skin: 1 | 2 | 3 | 4 | 5;
  hair: 'crop' | 'side' | 'curly' | 'buzz' | 'bun' | 'long' | 'bob' | 'ponytail' | 'turban' | 'wavy';
  hairColor?: 'black' | 'brown' | 'grey';
  beard?: 'none' | 'stubble' | 'full' | 'moustache';
  glasses?: boolean;
  outfit: 'tee' | 'shirt' | 'zip' | 'kurta' | 'polo';
  color: string;
  ground: string;
}

export interface Person {
  id: ID;
  role: 'individual';
  name: string;
  email: string;
  portrait: PortraitSpec;
  photoUrl?: string;
  /** One of the three headline demo personas, with the label shown in the switcher. */
  persona?: string;
  age: number;
  gender: Gender;
  preferredProGender: 'any' | 'female' | 'male';
  heightCm: number;
  weightKg: number;
  targetWeightKg?: number;
  occupation: 'working' | 'student' | 'other';
  jobTitle: string;
  city: string;
  workStart: number;
  workEnd: number;
  workDays: number[];
  commuteMin: number;
  wake: number;
  /** Minutes from midnight. Past midnight is stored as 1440 or more. */
  sleep: number;
  level: Level;
  aims: Aim[];
  diet: Diet;
  allergies: Allergen[];
  foodBudget: number;
  windows: WindowId[];
  workoutMin: number;
  workoutDays: number;
  coachBudget: number;
  languages: string[];
  coaching: Mode | 'either';
  joined: DateKey;
  /** Seeded people have a generated year of history behind them. */
  seeded: boolean;
}

export interface PriceTier {
  id: ID;
  name: string;
  price: number;
  sessions: string;
  includes: string[];
}

export interface Review {
  id: ID;
  author: string;
  rating: number;
  text: string;
  when: string;
}

export interface Professional {
  id: ID;
  role: Kind;
  name: string;
  email: string;
  portrait: PortraitSpec;
  photoUrl?: string;
  cover: CoverScene;
  age: number;
  gender: Gender;
  headline: string;
  bio: string;
  city: string;
  area: string;
  modes: Mode[];
  experienceYears: number;
  qualifications: string[];
  certifications: { name: string; issuer: string; year: number }[];
  specialisations: string[];
  services: { name: string; detail: string }[];
  languages: string[];
  consultationFee: number;
  packages: PriceTier[];
  /** weekday number (0 = Sunday) to open hours */
  availability: Record<number, { start: number; end: number }[]>;
  rating: number;
  reviewCount: number;
  reviews: Review[];
  story?: { title: string; detail: string };
  posts: { title: string; body: string }[];
  followers: number;
  verification: 'verified' | 'pending' | 'rejected';
  documents: { name: string; kind: string }[];
  verificationNote?: string;
  joined: DateKey;
  seeded: boolean;
}

export type CoverScene = 'gym' | 'yoga' | 'trail' | 'kitchen' | 'market' | 'court';

export interface Admin {
  id: ID;
  role: 'admin';
  name: string;
  email: string;
  portrait: PortraitSpec;
}

export type Account = Person | Professional | Admin;

/* ---------- connections and consent ---------- */

export interface Access {
  /** `busy` shows only when the client is free or occupied. */
  schedule: 'none' | 'busy' | 'full';
  workouts: boolean;
  nutrition: boolean;
  body: boolean;
  sleep: boolean;
  allergies: boolean;
  /** Lets this professional see the plans and notes of the client's other professionals. */
  coordinate: boolean;
}

export interface Connection {
  id: ID;
  userId: ID;
  proId: ID;
  kind: Kind;
  status: 'pending' | 'active' | 'declined' | 'withdrawn' | 'ended';
  message: string;
  packageId?: ID;
  access: Access;
  createdAt: number;
  respondedAt?: number;
  endedAt?: number;
  reply?: string;
  history: { at: number; text: string }[];
  assessment?: Assessment;
}

export interface Assessment {
  activity: number;
  kcal: number;
  notes: string;
  updatedAt: number;
}

export interface TeamNote {
  id: ID;
  userId: ID;
  proId: ID;
  at: number;
  text: string;
}

export interface Feedback {
  id: ID;
  userId: ID;
  proId: ID;
  at: number;
  about: string;
  text: string;
  read: boolean;
}

/* ---------- training ---------- */

export type Muscle = 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'glutes' | 'core' | 'full body';
export type Equipment = 'none' | 'dumbbells' | 'barbell' | 'machine' | 'band' | 'bench' | 'pull-up bar' | 'mat' | 'kettlebell';

export interface Exercise {
  id: ID;
  name: string;
  muscle: Muscle;
  equipment: Equipment;
  level: Level;
  kind: 'strength' | 'cardio' | 'mobility';
  /** What the user records for each set. */
  measure: 'weight' | 'reps' | 'time';
  met: number;
  steps: string[];
  cue: string;
}

export interface PlanExercise {
  id: ID;
  exerciseId: ID;
  sets: number;
  /** Repetitions, or seconds when the exercise is timed. */
  reps: number;
  weightKg?: number;
  restSec: number;
  note?: string;
}

export interface WorkoutDay {
  id: ID;
  weekday: number;
  title: string;
  exercises: PlanExercise[];
}

export interface WorkoutPlan {
  id: ID;
  userId: ID;
  proId: ID;
  name: string;
  note: string;
  weeks: number;
  startDate: DateKey;
  days: WorkoutDay[];
  status: 'active' | 'archived';
  version: number;
  createdAt: number;
  updatedAt: number;
}

export interface SetLog {
  exerciseId: ID;
  reps: number;
  weightKg: number;
}

export interface WorkoutLog {
  id: ID;
  userId: ID;
  date: DateKey;
  planId?: ID;
  dayId?: ID;
  title: string;
  minutes: number;
  kcal: number;
  sets: SetLog[];
  plannedSets: number;
  effort?: number;
  note?: string;
  at: number;
}

/* ---------- nutrition ---------- */

export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export interface Macros {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface Food extends Macros {
  id: ID;
  name: string;
  serving: string;
  diet: 'vegan' | 'milk' | 'egg' | 'meat';
  allergens: Allergen[];
  /** Rough home-cooked cost per serving in rupees. */
  cost: number;
  slots: MealSlot[];
  ingredients: { name: string; qty: number; unit: string }[];
  /** Set for foods a user added themselves. */
  ownerId?: ID;
}

export interface MealItem {
  foodId: ID;
  qty: number;
}

export interface PlanMeal {
  slot: MealSlot;
  items: MealItem[];
  alternatives: MealItem[][];
  note?: string;
}

export interface MealDay {
  id: ID;
  label: string;
  weekdays: number[];
  meals: PlanMeal[];
}

export interface MealPlan {
  id: ID;
  userId: ID;
  proId: ID;
  name: string;
  note: string;
  target: Macros;
  days: MealDay[];
  startDate: DateKey;
  status: 'active' | 'archived';
  version: number;
  createdAt: number;
  updatedAt: number;
}

export interface FoodLog {
  id: ID;
  userId: ID;
  date: DateKey;
  slot: MealSlot;
  foodId: ID;
  qty: number;
  fromPlan: boolean;
}

/* ---------- daily life ---------- */

export interface DayMetrics {
  steps: number;
  water: number;
  sleep: number;
  weight?: number;
}

export interface Measurement {
  id: ID;
  userId: ID;
  date: DateKey;
  weightKg: number;
  waistCm?: number;
  chestCm?: number;
  hipCm?: number;
  armCm?: number;
}

export interface Habit {
  id: ID;
  userId: ID;
  title: string;
  done: DateKey[];
}

export interface Task {
  id: ID;
  userId: ID;
  title: string;
  due: DateKey;
  done: boolean;
}

export type GoalMetric = 'weight' | 'workouts' | 'steps' | 'sleep' | 'protein' | 'water';

export interface Goal {
  id: ID;
  userId: ID;
  metric: GoalMetric;
  target: number;
  start?: number;
}

/* ---------- schedule ---------- */

export type Category = 'work' | 'commute' | 'training' | 'meal' | 'sleep' | 'personal';
export type BlockState = 'planned' | 'done' | 'skipped';

export interface Commitment {
  id: ID;
  userId: ID;
  title: string;
  category: 'work' | 'personal' | 'training';
  start: number;
  end: number;
  /** Fixed commitments are never moved by the scheduler. */
  fixed: boolean;
  weekdays?: number[];
  date?: DateKey;
  note?: string;
}

export type BlockRef =
  | { kind: 'workout'; planId: ID; dayId: ID }
  | { kind: 'meal'; slot: MealSlot }
  | { kind: 'commitment'; id: ID };

export interface Block {
  id: string;
  title: string;
  category: Category;
  start: number;
  end: number;
  fixed: boolean;
  /** May sit inside working hours, such as lunch or an office meeting. */
  nest?: boolean;
  /** The working-hours block that nested blocks sit inside. */
  host?: boolean;
  source: 'routine' | 'self' | Kind;
  proId?: ID;
  ref?: BlockRef;
  detail?: string;
  recurring?: boolean;
  shortened?: boolean;
  state: BlockState;
}

/** A confirmed time for a flexible block on one date. */
export interface Pin {
  start: number;
  length?: number;
}

/** A workout the user moved to a different date. */
export interface DayMove {
  blockId: string;
  from: DateKey;
  to: DateKey;
}

/* ---------- platform ---------- */

export interface Notice {
  id: ID;
  accountId: ID;
  at: number;
  title: string;
  body: string;
  route: string;
  read: boolean;
}

export interface AuditEntry {
  id: ID;
  at: number;
  actorId: ID;
  text: string;
}

export interface Database {
  version: number;
  seedDate: DateKey;
  people: Record<ID, Person>;
  pros: Record<ID, Professional>;
  admins: Record<ID, Admin>;
  connections: Record<ID, Connection>;
  workoutPlans: Record<ID, WorkoutPlan>;
  mealPlans: Record<ID, MealPlan>;
  workoutLogs: WorkoutLog[];
  foodLogs: FoodLog[];
  customFoods: Record<ID, Food>;
  metrics: Record<ID, Record<DateKey, DayMetrics>>;
  measurements: Measurement[];
  habits: Habit[];
  tasks: Task[];
  goals: Goal[];
  commitments: Commitment[];
  pins: Record<ID, Record<DateKey, Record<string, Pin>>>;
  marks: Record<ID, Record<DateKey, Record<string, 'done' | 'skipped'>>>;
  dayMoves: Record<ID, DayMove[]>;
  /** Meal alternatives chosen for one date: index into PlanMeal.alternatives. */
  swaps: Record<ID, Record<DateKey, Partial<Record<MealSlot, number>>>>;
  feedback: Feedback[];
  teamNotes: TeamNote[];
  saved: Record<ID, ID[]>;
  follows: Record<ID, ID[]>;
  notices: Notice[];
  audit: AuditEntry[];
}
