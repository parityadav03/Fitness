/** Choices offered in forms. People can always add their own where it makes sense. */
import type { CoverScene, Gender, Kind, Level } from '../domain/types';

export const CITIES = [
  'Ahmedabad', 'Bengaluru', 'Bhopal', 'Chandigarh', 'Chennai', 'Dehradun', 'Delhi', 'Gangtok', 'Gurugram', 'Guwahati', 'Hyderabad', 'Indore', 'Jaipur', 'Kochi', 'Kolkata',
  'Lucknow', 'Mumbai', 'Mysuru', 'Nagpur', 'Noida', 'Panaji', 'Pune', 'Surat', 'Thiruvananthapuram', 'Vadodara', 'Visakhapatnam',
];

export const LANGUAGES = ['English', 'Hindi', 'Assamese', 'Bengali', 'Gujarati', 'Kannada', 'Konkani', 'Malayalam', 'Marathi', 'Nepali', 'Odia', 'Punjabi', 'Tamil', 'Telugu', 'Urdu'];

export const GENDERS: { value: Gender; label: string }[] = [
  { value: 'female', label: 'Woman' }, { value: 'male', label: 'Man' }, { value: 'other', label: 'Another identity' }, { value: 'undisclosed', label: 'Prefer not to say' },
];

export const LEVELS: { id: Level; label: string; detail: string }[] = [
  { id: 'beginner', label: 'Beginner', detail: 'New to training, or coming back' },
  { id: 'intermediate', label: 'Intermediate', detail: 'Training most weeks for six months' },
  { id: 'advanced', label: 'Advanced', detail: 'Years of regular, planned training' },
];

export const SPECIALISATIONS: Record<Kind, string[]> = {
  trainer: ['Fat loss', 'Muscle gain', 'Strength', 'Beginner coaching', 'Functional training', 'Calisthenics', 'Yoga', 'Pilates', 'Mobility', 'Posture', 'Running', 'Endurance', 'Conditioning', 'Women’s strength', 'Student fitness', 'Strength for desk workers', 'Powerlifting', 'Dance fitness'],
  nutritionist: ['Weight management', 'Sports nutrition', 'Muscle gain', 'Habit coaching', 'Vegetarian Indian diets', 'Plant-based diets', 'Budget meal planning', 'Home cooking', 'Student diets', 'Working professionals', 'Family meal planning', 'Endurance', 'Shift-work eating'],
};

export const QUALIFICATIONS: Record<Kind, string[]> = {
  trainer: ['BSc Sports Science', 'Bachelor of Physical Education', 'Diploma in Strength and Conditioning', 'MSc Yoga', 'Diploma in Pilates Instruction'],
  nutritionist: ['BSc Food Science and Nutrition', 'MSc Food Science and Nutrition', 'MSc Sports Nutrition', 'Registered Dietitian', 'Diploma in Health Coaching'],
};

export const COVERS: Record<Kind, { id: CoverScene; label: string }[]> = {
  trainer: [{ id: 'gym', label: 'Gym' }, { id: 'yoga', label: 'Studio' }, { id: 'trail', label: 'Trail' }, { id: 'court', label: 'Court' }],
  nutritionist: [{ id: 'kitchen', label: 'Kitchen' }, { id: 'market', label: 'Market' }],
};
