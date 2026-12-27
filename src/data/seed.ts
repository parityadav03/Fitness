/** Builds the shared demo database. Everything is dated relative to today. */
import { suggestedAccess } from '../domain/access';
import { DAY, addDays, nowMinutes, stamp, startOfWeek, today, weekdayOf } from '../domain/time';
import { estimateKcal, estimateMinutes } from '../domain/training';
import type {
  Access, Commitment, Connection, Database, DateKey, FoodLog, Goal, ID, Kind, MealItem, MealPlan, MealSlot, Person, WorkoutLog, WorkoutPlan,
} from '../domain/types';
import { mealBlockId, workoutBlockId } from '../domain/scheduler';
import { EXERCISE } from './exercises';
import { historyFor, LIVE_DAYS, LIVE_WORKOUT_DAYS, random } from './history';
import { ADMIN, buildPeople } from './people';
import { buildProfessionals } from './professionals';
import { MEAL_TEMPLATES, parseExercises, parseMealLine, WORKOUT_TEMPLATES } from './templates';

export const DB_VERSION = 1;

const h = (hour: number, min = 0) => hour * 60 + min;
const byId = <T extends { id: ID }>(list: T[]): Record<ID, T> => Object.fromEntries(list.map((x) => [x.id, x]));

/* ---------- plans from templates, also used by the plan builders ---------- */

let serial = 0;
/** Short unique id. The time part keeps ids from different sessions apart. */
export const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${(serial++).toString(36)}`;

export function workoutDaysFrom(templateId: string, prefix: string): WorkoutPlan['days'] {
  const t = WORKOUT_TEMPLATES.find((x) => x.id === templateId)!;
  return t.days.map(([weekday, title, line], i) => ({
    id: `${prefix}-d${i + 1}`, weekday, title,
    exercises: parseExercises(line).map((e, j) => ({ id: `${prefix}-d${i + 1}-e${j + 1}`, ...e })),
  }));
}

export function mealDaysFrom(templateId: string, prefix: string): MealPlan['days'] {
  const t = MEAL_TEMPLATES.find((x) => x.id === templateId)!;
  return t.days.map((d, i) => ({
    id: `${prefix}-d${i + 1}`, label: d.label, weekdays: d.weekdays,
    meals: (Object.keys(d.meals) as MealSlot[]).map((slot) => ({ slot, ...parseMealLine(d.meals[slot]) })),
  }));
}

/* ---------- the database ---------- */

export function createDatabase(seedDate: DateKey = today(), now: number = nowMinutes()): Database {
  const dateAgo = (n: number) => addDays(seedDate, -n);
  const at = (daysAgo: number, minute = h(11)) => stamp(dateAgo(daysAgo), minute);
  /** A moment earlier today, kept in the past whatever time the demo opens. */
  const recent = (minutesAgo: number) => stamp(seedDate, now) - minutesAgo * 60_000;

  const people = buildPeople(dateAgo);
  const pros = buildProfessionals(dateAgo);
  const person = byId(people);

  const db: Database = {
    version: DB_VERSION, seedDate,
    people: person, pros: byId(pros), admins: { [ADMIN.id]: ADMIN },
    connections: {}, workoutPlans: {}, mealPlans: {}, workoutLogs: [], foodLogs: [], customFoods: {}, metrics: {}, measurements: [],
    habits: [], tasks: [], goals: [], commitments: [], pins: {}, marks: {}, dayMoves: {}, swaps: {}, feedback: [], teamNotes: [],
    saved: {}, follows: {}, notices: [], audit: [],
  };

  /* connections */
  const connect = (userId: ID, proId: ID, kind: Kind, status: 'active' | 'pending', createdAt: number, pack: number, message: string, access: Partial<Access> = {}) => {
    const c: Connection = {
      id: `c-${userId}-${proId}`, userId, proId, kind, status, message, createdAt,
      packageId: `${proId}-p${pack}`, access: { ...suggestedAccess(kind), ...access },
      respondedAt: status === 'active' ? createdAt + 5 * 3_600_000 : undefined,
      history: status === 'active' ? [{ at: createdAt + 5 * 3_600_000, text: 'Connected' }] : [],
    };
    db.connections[c.id] = c;
  };
  connect('anvita', 'vikrant-shetty', 'trainer', 'active', at(122), 2, 'I sit most of the day and want to feel strong again. Evenings after 7 work best.');
  connect('anvita', 'sharvari-joglekar', 'nutritionist', 'active', at(84), 2, 'Vegetarian, allergic to peanuts, and lunch is usually from the office cafeteria.', { workouts: true });
  connect('farhan', 'irshad-attar', 'trainer', 'active', at(90), 1, 'I have two dumbbells and a pull-up bar in the hostel. Want to gain muscle.');
  connect('farhan', 'zainab-farooqui', 'nutritionist', 'pending', recent(190), 1, 'I eat mess food and have about ₹240 a day. Can you help me get enough protein?', { workouts: true });
  connect('rajeev', 'vikrant-shetty', 'trainer', 'active', at(150), 3, 'Doctor said to get moving. Early mornings only.', { nutrition: true });
  connect('ishita', 'vikrant-shetty', 'trainer', 'active', at(95), 1, 'I lift already and want a proper barbell plan.', { schedule: 'full' });
  connect('girish', 'vikrant-shetty', 'trainer', 'active', at(70), 1, 'Looking for something gentle and regular.', { sleep: false });
  connect('varun', 'vikrant-shetty', 'trainer', 'pending', recent(1300), 3, 'I run a startup and skip most workouts. I need someone to keep me honest.');
  connect('rajeev', 'sharvari-joglekar', 'nutritionist', 'active', at(120), 2, 'I travel twice a month and eat out a lot.');
  connect('latika', 'sharvari-joglekar', 'nutritionist', 'active', at(100), 1, 'I want simple food that my kids will also eat.');
  connect('ishita', 'sharvari-joglekar', 'nutritionist', 'pending', recent(2700), 1, 'Gluten-free and training four days a week. Vikrant suggested I write to you.');
  connect('omkar', 'irshad-attar', 'trainer', 'active', at(60), 1, 'Beginner. I can train after 5 PM.');

  /* workout plans */
  const planStart = addDays(startOfWeek(seedDate), -LIVE_WORKOUT_DAYS);
  const train = (userId: ID, proId: ID, template: string, name: string, note: string, weeks = 12) => {
    const id = `wp-${userId}`;
    db.workoutPlans[id] = {
      id, userId, proId, name, note, weeks, startDate: planStart, days: workoutDaysFrom(template, id), status: 'active', version: 2,
      createdAt: stamp(planStart, h(10)), updatedAt: at(6, h(16)),
    };
  };
  train('anvita', 'vikrant-shetty', 'desk-strong', 'Desk to strong', 'Keep the last two reps honest. If a day runs late, do the first three exercises and stop.');
  train('farhan', 'irshad-attar', 'student-muscle', 'Campus muscle builder', 'Add one rep each week before adding weight. Exam weeks: two sets only.');
  train('rajeev', 'vikrant-shetty', 'home-basics', 'Back in motion', 'Slow and steady. Stop any set that feels sharp.');
  train('ishita', 'vikrant-shetty', 'barbell-base', 'Barbell base', 'Add 1.25 kg when every set feels like you had two reps left.');
  train('girish', 'vikrant-shetty', 'yoga-reset', 'Gentle and regular', 'Breathe out for longer than you breathe in.');
  train('omkar', 'irshad-attar', 'student-muscle', 'First semester strength', 'Learn the movements before chasing numbers.');

  /* meal plans */
  const feed = (userId: ID, proId: ID, template: string, name: string, note: string) => {
    const id = `mp-${userId}`;
    const t = MEAL_TEMPLATES.find((x) => x.id === template)!;
    db.mealPlans[id] = {
      id, userId, proId, name, note, target: t.target, days: mealDaysFrom(template, id), startDate: dateAgo(40), status: 'active', version: 3,
      createdAt: at(40), updatedAt: at(4, h(15)),
    };
  };
  feed('anvita', 'sharvari-joglekar', 'veg-office', 'Office-week vegetarian', 'Pick the second lunch option on cafeteria rajma days. Snack before training, not after.');
  feed('rajeev', 'sharvari-joglekar', 'light-1800', 'Travel-friendly plan', 'On travel days, copy the dinner idea at any restaurant.');
  feed('latika', 'sharvari-joglekar', 'veg-office', 'One menu for the family', 'Children can have an extra roti and more curd.');

  /* fixed and flexible commitments */
  const commit = (userId: ID, title: string, category: Commitment['category'], start: number, end: number, fixed: boolean, when: number[] | DateKey) => {
    db.commitments.push({
      id: `cm-${db.commitments.length + 1}`, userId, title, category, start, end, fixed, ...(typeof when === 'string' ? { date: when } : { weekdays: when }),
    });
  };
  commit('anvita', 'Team stand-up', 'work', h(10), h(10, 20), true, [1, 2, 3, 4, 5]);
  commit('anvita', 'Sprint planning', 'work', h(15), h(16), true, [1]);
  commit('anvita', 'Kathak class', 'personal', h(17, 30), h(18, 30), true, [6]);
  commit('anvita', 'Family video call', 'personal', h(11), h(11, 45), true, [0]);
  commit('anvita', 'Read a book', 'personal', h(21, 30), h(21, 55), false, [0, 1, 2, 3, 4, 5, 6]);
  commit('farhan', 'Coding club', 'personal', h(17), h(18, 15), true, [3]);
  commit('farhan', 'Study block', 'personal', h(21), h(22, 30), false, [1, 2, 3, 4]);
  commit('farhan', 'Laundry and room', 'personal', h(11), h(12), false, [0]);
  commit('sahana', 'Client design review', 'work', h(11, 30), h(12, 30), true, [2, 4]);
  commit('sahana', 'Badminton with friends', 'personal', h(19), h(20, 15), true, [3]);
  commit('sahana', 'Group long run', 'training', h(6, 15), h(7, 45), true, [6]);
  commit('sahana', 'Easy run', 'training', h(6, 20), h(7), false, [2, 4]);
  commit('rajeev', 'Regional review call', 'work', h(16), h(17), true, [1, 4]);
  commit('ishita', 'Dashboard review', 'work', h(15), h(16), true, [3]);
  commit('omkar', 'Part-time tuition', 'work', h(14, 30), h(16, 30), true, [1, 3, 5]);

  /* the recent past */
  for (const p of people) seedRecords(db, p, seedDate, now);

  /* habits, tasks, goals */
  const habit = (userId: ID, title: string, rate: number) => {
    const next = random(userId + title);
    const done: DateKey[] = [];
    for (let i = 40; i >= 1; i--) if (i < 7 * rate * 2 || next() < rate) done.push(dateAgo(i));
    db.habits.push({ id: `hb-${db.habits.length + 1}`, userId, title, done });
  };
  habit('anvita', 'Ten-minute walk after lunch', 0.8);
  habit('anvita', 'Phone away by 10 PM', 0.55);
  habit('anvita', 'Water before coffee', 0.9);
  habit('farhan', 'Carry a water bottle', 0.75);
  habit('farhan', 'Lights out by midnight', 0.45);
  habit('sahana', 'Stretch after running', 0.85);
  habit('sahana', 'Read for 15 minutes', 0.6);

  const task = (userId: ID, title: string, due: number, done = false) =>
    db.tasks.push({ id: `tk-${db.tasks.length + 1}`, userId, title, due: addDays(seedDate, due), done });
  task('anvita', 'Buy paneer and moong dal', 0);
  task('anvita', 'Pack gym shoes for tomorrow', 0);
  task('anvita', 'Share release dates with the team', 1);
  task('farhan', 'Submit lab record', 0);
  task('farhan', 'Refill gas and eggs', 1);
  task('sahana', 'Order race-day socks', 0);
  task('sahana', 'Send revised floor plan', 2);

  const goal = (userId: ID, metric: Goal['metric'], target: number, start?: number) =>
    db.goals.push({ id: `gl-${db.goals.length + 1}`, userId, metric, target, start });
  goal('anvita', 'weight', 66, 76.6);
  goal('anvita', 'workouts', 4);
  goal('anvita', 'steps', 8000);
  goal('anvita', 'sleep', 450);
  goal('farhan', 'weight', 68, 58.8);
  goal('farhan', 'workouts', 4);
  goal('farhan', 'protein', 90);
  goal('sahana', 'workouts', 4);
  goal('sahana', 'steps', 11000);
  goal('sahana', 'water', 2500);
  goal('rajeev', 'weight', 77, 88.7);
  goal('rajeev', 'workouts', 3);
  goal('ishita', 'workouts', 4);
  goal('girish', 'workouts', 4);
  goal('latika', 'weight', 63, 72.8);
  goal('omkar', 'weight', 64, 56.3);

  /* notes between people */
  const say = (proId: ID, userId: ID, when: number, about: string, text: string, read = true) =>
    db.feedback.push({ id: `fb-${db.feedback.length + 1}`, proId, userId, at: when, about, text, read });
  say('vikrant-shetty', 'anvita', recent(140), 'Last workout', 'Goblet squats looked steady. Go up to 12 kg on the last set next time, only if your heels stay down.', false);
  say('sharvari-joglekar', 'anvita', at(1, h(18, 20)), 'This week’s meals', 'Lunches are on track. Your snack slipped twice, so keep roasted chana in your bag for the ride home.', false);
  say('vikrant-shetty', 'anvita', at(6, h(20)), 'Plan update', 'I moved the heavier day to Friday because your Mondays start with sprint planning.');
  say('sharvari-joglekar', 'anvita', at(12, h(12)), 'Protein', 'You averaged 68 g last week, up from 54 g. Paneer chilla is doing its job.');
  say('irshad-attar', 'farhan', at(1, h(21)), 'Pull day', 'Six clean pull-ups on set one! Try to hold the last rep for two seconds.', false);
  say('irshad-attar', 'farhan', at(9, h(19)), 'Plan update', 'Two sets per exercise during your internals. Sleep comes first.');
  say('vikrant-shetty', 'rajeev', at(2, h(8)), 'Consistency', 'Three weeks without a miss. That is the real progress.');

  const note = (proId: ID, userId: ID, when: number, text: string) => db.teamNotes.push({ id: `tn-${db.teamNotes.length + 1}`, proId, userId, at: when, text });
  note('vikrant-shetty', 'anvita', at(9, h(13)), 'Evening sessions are at 7 PM now. She is hungry by then. Can we move some carbohydrate into the 5 PM snack?');
  note('sharvari-joglekar', 'anvita', at(8, h(10)), 'Done. Snack is now roasted chana and chai on training days, with dinner within 45 minutes of finishing.');
  note('vikrant-shetty', 'anvita', at(3, h(21)), 'Big difference on Friday. She finished every set.');

  /* saved and followed */
  db.saved = { anvita: ['kavitha-sundaresan'], farhan: ['zainab-farooqui', 'joel-carvalho'], sahana: ['norbu-lepcha', 'abey-kurian'] };
  db.follows = { anvita: ['vikrant-shetty', 'sharvari-joglekar', 'kavitha-sundaresan'], farhan: ['irshad-attar'], sahana: ['norbu-lepcha'] };

  /* notifications */
  const tell = (accountId: ID, when: number, title: string, body: string, route: string, read = false) =>
    db.notices.push({ id: `nt-${db.notices.length + 1}`, accountId, at: when, title, body, route, read });
  tell('anvita', recent(140), 'Feedback from Vikrant Shetty', 'Goblet squats looked steady. Go up to 12 kg on the last set next time.', 'team');
  tell('anvita', at(1, h(18, 20)), 'Feedback from Sharvari Joglekar', 'Lunches are on track. Your snack slipped twice.', 'team');
  tell('anvita', at(4, h(15)), 'Meal plan updated', 'Sharvari Joglekar changed your weekend breakfast.', 'nutrition', true);
  tell('farhan', at(1, h(21)), 'Feedback from Irshad Attar', 'Six clean pull-ups on set one!', 'team');
  tell('sahana', at(0, 1), 'Two trainers match your half marathon goal', 'See who coaches runners online within your budget.', 'professionals');
  tell('vikrant-shetty', recent(1300), 'New request from Varun Khatri', 'I run a startup and skip most workouts.', 'requests');
  tell('sharvari-joglekar', recent(2700), 'New request from Ishita Grover', 'Gluten-free and training four days a week.', 'requests');
  tell('zainab-farooqui', recent(190), 'New request from Farhan Qazi', 'I eat mess food and have about ₹240 a day.', 'requests');
  tell(ADMIN.id, at(1, h(17)), 'Niyati Lakhani applied', 'Nutritionist, Surat. Three documents to check.', 'verification');
  tell(ADMIN.id, at(2, h(12)), 'Lokesh Bisht applied', 'Trainer, Dehradun. Three documents to check.', 'verification');

  const log = (actorId: ID, when: number, text: string) => db.audit.push({ id: `au-${db.audit.length + 1}`, at: when, actorId, text });
  log('farhan', recent(190), 'Farhan Qazi sent a request to Zainab Farooqui');
  log('varun', recent(1300), 'Varun Khatri sent a request to Vikrant Shetty');
  log('niyati-lakhani', at(1, h(17)), 'Niyati Lakhani applied as a nutritionist');
  log('lokesh-bisht', at(2, h(12)), 'Lokesh Bisht applied as a trainer');
  log(ADMIN.id, at(3, h(10)), 'Revati Nambisan approved Joel Carvalho');
  log('sharvari-joglekar', at(4, h(15)), 'Sharvari Joglekar updated a meal plan for Anvita Kelkar');
  log('vikrant-shetty', at(6, h(16)), 'Vikrant Shetty updated a workout plan for Anvita Kelkar');

  return db;
}

/* ---------- recent records ---------- */

const USUAL_MEALS: Record<string, Record<MealSlot, string>> = {
  farhan: {
    breakfast: 'egg-bhurji + roti*2 + chai | poha*1.5 + banana | omelette-toast + milk',
    lunch: 'rice*1.5 + dal-tadka + aloo-gobi | roti*3 + rajma + curd | chicken-biryani',
    snack: 'sattu + banana | samosa + chai | boiled-eggs',
    dinner: 'roti*3 + chicken-curry | rice*1.5 + egg-curry | roti*3 + soya-curry',
  },
  sahana: {
    breakfast: 'omelette-toast + filter-coffee | oats-milk + banana | idli*2 + sambar',
    lunch: 'rice + dal-tadka + bhindi + curd | quinoa-pulao*1.5 + raita | roti*2 + palak-paneer',
    snack: 'fruit-bowl + mixed-nuts | banana-shake | sprouts-chaat',
    dinner: 'roti*2 + paneer-bhurji + green-salad | khichdi*1.5 + curd | egg-curry + rice',
  },
  ishita: {
    breakfast: 'moong-chilla + milk | besan-chilla + boiled-eggs | paneer-chilla',
    lunch: 'rice + rajma + green-salad | rice + egg-curry | veg-pulao + raita',
    snack: 'fruit-bowl | roasted-chana + buttermilk',
    dinner: 'jowar-bhakri*2 + paneer-bhurji | rice + dal-tadka + mixed-veg',
  },
};
const PLAIN: Record<MealSlot, string> = {
  breakfast: 'poha + chai | idli*1.5 + sambar | moong-chilla',
  lunch: 'roti*2 + dal-tadka + mixed-veg | rice + chole + curd',
  snack: 'fruit-bowl | makhana + chai',
  dinner: 'roti*2 + aloo-gobi + curd | khichdi*1.5 + kadhi',
};

const MEAL_ENDS: Record<MealSlot, number> = { breakfast: h(9, 15), lunch: h(14), snack: h(17, 45), dinner: h(21, 30) };

function seedRecords(db: Database, p: Person, seedDate: DateKey, now: number) {
  const next = random(`${p.id}-records`);
  const history = historyFor(p, seedDate);
  const marks: Record<DateKey, Record<string, 'done' | 'skipped'>> = {};
  const mark = (date: DateKey, id: string, state: 'done' | 'skipped') => ((marks[date] ??= {})[id] = state);
  const mealPlan = Object.values(db.mealPlans).find((x) => x.userId === p.id);
  const workoutPlan = Object.values(db.workoutPlans).find((x) => x.userId === p.id);

  db.metrics[p.id] = {};
  for (let ago = LIVE_DAYS; ago >= 0; ago--) {
    const date = addDays(seedDate, -ago);
    const row = history.get(date);
    if (row) db.metrics[p.id][date] = { steps: row.steps, water: row.water, sleep: row.sleep, ...(ago % 3 === 1 ? { weight: row.weight } : {}) };

    for (const slot of Object.keys(MEAL_ENDS) as MealSlot[]) {
      if (ago === 0 && now < MEAL_ENDS[slot]) continue;
      if (next() > (slot === 'snack' ? 0.78 : 0.93)) continue;
      const planned = mealPlan?.days.find((d) => d.weekdays.includes(weekdayOf(date)))?.meals.find((m) => m.slot === slot);
      let items: MealItem[];
      const follows = planned && next() < 0.84;
      if (follows) items = planned.items;
      else {
        const options = (USUAL_MEALS[p.id] ?? PLAIN)[slot].split(' | ');
        items = parseMealLine(options[Math.floor(next() * options.length)]).items;
      }
      for (const item of items) {
        db.foodLogs.push({ id: `fl-${db.foodLogs.length + 1}`, userId: p.id, date, slot, foodId: item.foodId, qty: item.qty, fromPlan: Boolean(follows) } satisfies FoodLog);
      }
      mark(date, mealBlockId(slot), 'done');
    }
  }
  // Today so far: a little water, some steps and last night's sleep.
  const share = Math.min(1, Math.max(0, (now - p.wake) / (Math.min(p.sleep, DAY) - p.wake)));
  const yesterday = history.get(addDays(seedDate, -1));
  if (yesterday) {
    db.metrics[p.id][seedDate] = {
      steps: Math.round((yesterday.steps * share * 0.85) / 10) * 10,
      water: Math.round((yesterday.water * share * 0.85) / 250) * 250,
      sleep: now > p.wake ? Math.round(yesterday.sleep / 5) * 5 : 0,
    };
  }

  // Monthly measurements.
  for (const ago of [112, 84, 56, 28, 5]) {
    const row = history.get(addDays(seedDate, -ago));
    if (!row) continue;
    const extra = row.weight - p.weightKg;
    const frame = p.gender === 'female' ? [79, 92, 99, 28] : [87, 98, 97, 32];
    db.measurements.push({
      id: `ms-${p.id}-${ago}`, userId: p.id, date: row.date, weightKg: row.weight,
      waistCm: Math.round((frame[0] + extra * 1.1) * 2) / 2, chestCm: Math.round((frame[1] + extra * 0.5) * 2) / 2,
      hipCm: Math.round((frame[2] + extra * 0.7) * 2) / 2, armCm: Math.round((frame[3] + extra * (p.aims.includes('build-muscle') ? 0.35 : 0.15)) * 2) / 2,
    });
  }

  // Completed training sessions, with weights that creep upward.
  for (let ago = LIVE_WORKOUT_DAYS; ago >= 1; ago--) {
    const date = addDays(seedDate, -ago);
    const progress = 1 - ago / LIVE_WORKOUT_DAYS;
    const day = workoutPlan?.days.find((d) => d.weekday === weekdayOf(date));
    if (workoutPlan && day && date >= workoutPlan.startDate) {
      if (next() > 0.84) continue;
      const minutes = estimateMinutes(day.exercises, EXERCISE);
      const sets: WorkoutLog['sets'] = [];
      for (const e of day.exercises) {
        const ex = EXERCISE[e.exerciseId];
        for (let s = 0; s < e.sets; s++) {
          if (s === e.sets - 1 && next() > 0.9) continue;
          const load = e.weightKg ? Math.max(1, Math.round(e.weightKg * (0.78 + 0.22 * progress) * 2) / 2) : 0;
          sets.push({ exerciseId: e.exerciseId, weightKg: ex.measure === 'weight' ? load : 0, reps: Math.max(1, Math.round(e.reps * (0.88 + 0.12 * progress) - (s === e.sets - 1 ? next() * 2 : 0))) });
        }
      }
      db.workoutLogs.push({
        id: `wl-${db.workoutLogs.length + 1}`, userId: p.id, date, planId: workoutPlan.id, dayId: day.id, title: day.title, minutes,
        kcal: estimateKcal(day.exercises, EXERCISE, p.weightKg, minutes), sets, plannedSets: day.exercises.reduce((n, e) => n + e.sets, 0),
        effort: 6 + Math.floor(next() * 3), at: stamp(date, h(19, 50)),
      });
      mark(date, workoutBlockId(workoutPlan.id, day.id), 'done');
    }
    for (const c of db.commitments) {
      if (c.userId !== p.id || c.category !== 'training' || !c.weekdays?.includes(weekdayOf(date)) || next() > 0.86) continue;
      const minutes = c.end - c.start;
      db.workoutLogs.push({
        id: `wl-${db.workoutLogs.length + 1}`, userId: p.id, date, title: c.title, minutes, kcal: Math.round((8 * p.weightKg * minutes) / 60 / 5) * 5,
        sets: [], plannedSets: 0, effort: 5 + Math.floor(next() * 3), at: stamp(date, c.end),
      });
      mark(date, `commit:${c.id}`, 'done');
    }
  }
  db.marks[p.id] = marks;
}
