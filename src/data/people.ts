/** Fictional individuals and the platform admin. */
import type { Admin, Person } from '../domain/types';

const h = (hour: number, min = 0) => hour * 60 + min;
const MF = [1, 2, 3, 4, 5];

type Draft = Omit<Person, 'role' | 'email' | 'joined' | 'seeded'> & { joinedDaysAgo: number };

const DRAFTS: Draft[] = [
  {
    id: 'anvita', name: 'Anvita Kelkar', persona: 'Working professional', age: 31, gender: 'female', preferredProGender: 'any',
    portrait: { skin: 3, hair: 'wavy', outfit: 'shirt', color: '#f0501e', ground: '#dbe7ff' },
    heightCm: 163, weightKg: 71.2, targetWeightKg: 66, occupation: 'working', jobTitle: 'Product manager', city: 'Bengaluru',
    workStart: h(9, 30), workEnd: h(18), workDays: MF, commuteMin: 40, wake: h(6, 30), sleep: h(22, 45),
    level: 'beginner', aims: ['lose-weight', 'be-consistent'], diet: 'vegetarian', allergies: ['nuts'], foodBudget: 260,
    windows: ['evening', 'morning'], workoutMin: 45, workoutDays: 4, coachBudget: 6000, languages: ['English', 'Hindi', 'Marathi'], coaching: 'either', joinedDaysAgo: 402,
  },
  {
    id: 'farhan', name: 'Farhan Qazi', persona: 'College student', age: 20, gender: 'male', preferredProGender: 'any',
    portrait: { skin: 3, hair: 'curly', beard: 'none', glasses: true, outfit: 'tee', color: '#2b5be3', ground: '#ffe6b0' },
    heightCm: 176, weightKg: 62.4, targetWeightKg: 68, occupation: 'student', jobTitle: 'Third-year engineering student', city: 'Pune',
    workStart: h(9), workEnd: h(16), workDays: MF, commuteMin: 20, wake: h(7), sleep: h(23, 45),
    level: 'beginner', aims: ['build-muscle', 'eat-better'], diet: 'non-vegetarian', allergies: [], foodBudget: 240,
    windows: ['evening'], workoutMin: 45, workoutDays: 4, coachBudget: 2500, languages: ['English', 'Hindi', 'Marathi', 'Urdu'], coaching: 'either', joinedDaysAgo: 391,
  },
  {
    id: 'sahana', name: 'Sahana Vemuri', persona: 'Fitness enthusiast', age: 28, gender: 'female', preferredProGender: 'any',
    portrait: { skin: 4, hair: 'ponytail', outfit: 'zip', color: '#23864a', ground: '#ffd9d9' },
    heightCm: 167, weightKg: 60.3, targetWeightKg: 60, occupation: 'working', jobTitle: 'Architect, works from home', city: 'Hyderabad',
    workStart: h(10), workEnd: h(17, 30), workDays: MF, commuteMin: 0, wake: h(5, 45), sleep: h(22, 15),
    level: 'intermediate', aims: ['train-for-event', 'get-fitter'], diet: 'eggetarian', allergies: [], foodBudget: 350,
    windows: ['early', 'morning'], workoutMin: 60, workoutDays: 5, coachBudget: 5000, languages: ['English', 'Hindi', 'Telugu'], coaching: 'online', joinedDaysAgo: 396,
  },
  // Supporting clients, so professional workspaces start with a realistic roster.
  {
    id: 'rajeev', name: 'Rajeev Kurup', age: 43, gender: 'male', preferredProGender: 'any',
    portrait: { skin: 4, hair: 'side', hairColor: 'grey', beard: 'moustache', outfit: 'polo', color: '#5d5850', ground: '#dff2e5' },
    heightCm: 172, weightKg: 83.6, targetWeightKg: 77, occupation: 'working', jobTitle: 'Regional sales head', city: 'Bengaluru',
    workStart: h(9), workEnd: h(18, 30), workDays: MF, commuteMin: 50, wake: h(5, 45), sleep: h(22, 30),
    level: 'beginner', aims: ['lose-weight', 'sleep-better'], diet: 'non-vegetarian', allergies: [], foodBudget: 400,
    windows: ['early'], workoutMin: 40, workoutDays: 3, coachBudget: 9000, languages: ['English', 'Malayalam', 'Hindi'], coaching: 'offline', joinedDaysAgo: 164,
  },
  {
    id: 'ishita', name: 'Ishita Grover', age: 26, gender: 'female', preferredProGender: 'any',
    portrait: { skin: 2, hair: 'bob', outfit: 'tee', color: '#6b4fc9', ground: '#fff0c9' },
    heightCm: 159, weightKg: 54.8, occupation: 'working', jobTitle: 'Data analyst', city: 'Bengaluru',
    workStart: h(11), workEnd: h(20), workDays: MF, commuteMin: 25, wake: h(7, 30), sleep: h(24),
    level: 'intermediate', aims: ['build-muscle', 'get-fitter'], diet: 'eggetarian', allergies: ['gluten'], foodBudget: 380,
    windows: ['morning'], workoutMin: 60, workoutDays: 4, coachBudget: 5000, languages: ['English', 'Hindi', 'Punjabi'], coaching: 'either', joinedDaysAgo: 97,
  },
  {
    id: 'girish', name: 'Girish Acharya', age: 57, gender: 'male', preferredProGender: 'any',
    portrait: { skin: 4, hair: 'crop', hairColor: 'grey', glasses: true, outfit: 'shirt', color: '#2f6f8e', ground: '#fbe3d0' },
    heightCm: 168, weightKg: 74.5, targetWeightKg: 71, occupation: 'working', jobTitle: 'School principal', city: 'Bengaluru',
    workStart: h(8), workEnd: h(15), workDays: [1, 2, 3, 4, 5, 6], commuteMin: 20, wake: h(5), sleep: h(21, 45),
    level: 'beginner', aims: ['be-consistent', 'sleep-better'], diet: 'vegetarian', allergies: [], foodBudget: 250,
    windows: ['evening'], workoutMin: 35, workoutDays: 3, coachBudget: 3000, languages: ['English', 'Kannada', 'Hindi'], coaching: 'either', joinedDaysAgo: 75,
  },
  {
    id: 'varun', name: 'Varun Khatri', age: 34, gender: 'male', preferredProGender: 'any',
    portrait: { skin: 3, hair: 'buzz', beard: 'full', outfit: 'tee', color: '#a8660a', ground: '#e2e8f5' },
    heightCm: 180, weightKg: 91.3, targetWeightKg: 84, occupation: 'working', jobTitle: 'Startup founder', city: 'Bengaluru',
    workStart: h(10), workEnd: h(19), workDays: [1, 2, 3, 4, 5, 6], commuteMin: 15, wake: h(7), sleep: h(23, 30),
    level: 'beginner', aims: ['lose-weight', 'get-fitter'], diet: 'non-vegetarian', allergies: ['dairy'], foodBudget: 500,
    windows: ['morning', 'night'], workoutMin: 45, workoutDays: 3, coachBudget: 9000, languages: ['English', 'Hindi'], coaching: 'offline', joinedDaysAgo: 4,
  },
  {
    id: 'latika', name: 'Latika Sahni', age: 37, gender: 'female', preferredProGender: 'female',
    portrait: { skin: 2, hair: 'bun', outfit: 'kurta', color: '#c0562f', ground: '#dcecff' },
    heightCm: 161, weightKg: 68.9, targetWeightKg: 63, occupation: 'working', jobTitle: 'Chartered accountant', city: 'Pune',
    workStart: h(9, 30), workEnd: h(17, 30), workDays: MF, commuteMin: 30, wake: h(6), sleep: h(22, 30),
    level: 'beginner', aims: ['lose-weight', 'eat-better'], diet: 'vegetarian', allergies: [], foodBudget: 300,
    windows: ['morning'], workoutMin: 30, workoutDays: 3, coachBudget: 3500, languages: ['English', 'Hindi', 'Marathi'], coaching: 'online', joinedDaysAgo: 110,
  },
  {
    id: 'omkar', name: 'Omkar Jadhav', age: 22, gender: 'male', preferredProGender: 'any',
    portrait: { skin: 4, hair: 'side', beard: 'stubble', outfit: 'zip', color: '#1f6f54', ground: '#ffe4d1' },
    heightCm: 171, weightKg: 58.7, targetWeightKg: 64, occupation: 'student', jobTitle: 'Commerce student', city: 'Pune',
    workStart: h(8), workEnd: h(13), workDays: [1, 2, 3, 4, 5, 6], commuteMin: 25, wake: h(6, 15), sleep: h(23),
    level: 'beginner', aims: ['build-muscle'], diet: 'eggetarian', allergies: [], foodBudget: 180,
    windows: ['evening'], workoutMin: 45, workoutDays: 4, coachBudget: 1800, languages: ['English', 'Hindi', 'Marathi'], coaching: 'offline', joinedDaysAgo: 60,
  },
];

export const buildPeople = (dateAgo: (days: number) => string): Person[] =>
  DRAFTS.map(({ joinedDaysAgo, ...p }) => ({
    ...p,
    role: 'individual' as const,
    email: `${p.name.toLowerCase().replace(' ', '.')}@dayform.example`,
    joined: dateAgo(joinedDaysAgo),
    seeded: true,
  }));

export const ADMIN: Admin = {
  id: 'revati-nambisan', role: 'admin', name: 'Revati Nambisan', email: 'revati.nambisan@dayform.example',
  portrait: { skin: 3, hair: 'bob', hairColor: 'grey', glasses: true, outfit: 'shirt', color: '#2f3b46', ground: '#fde7de' },
};
