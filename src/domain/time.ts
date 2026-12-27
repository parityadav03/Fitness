import type { DateKey } from './types';

export const DAY = 1440;
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** Monday first, the usual order on Indian work calendars. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const pad = (n: number) => String(n).padStart(2, '0');

export const keyOf = (d: Date): DateKey => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Noon, so adding days never lands on the wrong side of a clock change. */
export function fromKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export const today = (): DateKey => keyOf(new Date());

export function nowMinutes(): number {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

export function addDays(key: DateKey, n: number): DateKey {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return keyOf(d);
}

export function addMonths(key: DateKey, n: number): DateKey {
  const d = fromKey(key);
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  return keyOf(d);
}

export const daysBetween = (a: DateKey, b: DateKey) =>
  Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86_400_000);

export const weekdayOf = (key: DateKey) => fromKey(key).getDay();

export function startOfWeek(key: DateKey): DateKey {
  return addDays(key, -((weekdayOf(key) + 6) % 7));
}

export const weekOf = (key: DateKey): DateKey[] => {
  const start = startOfWeek(key);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
};

/** Timestamp for a local date and minute of the day. */
export function stamp(key: DateKey, minutes: number): number {
  const d = fromKey(key);
  d.setHours(0, minutes, 0, 0);
  return d.getTime();
}

/** 450 becomes "7:30 AM". */
export function clock(minutes: number): string {
  const m = ((Math.round(minutes) % DAY) + DAY) % DAY;
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${pad(m % 60)} ${h < 12 ? 'AM' : 'PM'}`;
}

export function clockRange(start: number, end: number): string {
  const a = clock(start);
  const b = clock(end);
  return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)} to ${b}` : `${a} to ${b}`;
}

export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export const toTimeInput = (minutes: number) => {
  const m = ((minutes % DAY) + DAY) % DAY;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};

export function fromTimeInput(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

type DateStyle = 'long' | 'medium' | 'short' | 'month' | 'day';
const STYLES: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  long: { weekday: 'long', day: 'numeric', month: 'long' },
  medium: { weekday: 'short', day: 'numeric', month: 'short' },
  short: { day: 'numeric', month: 'short' },
  month: { month: 'long', year: 'numeric' },
  day: { day: 'numeric', month: 'short', year: 'numeric' },
};

export const formatDate = (key: DateKey, style: DateStyle = 'medium') =>
  fromKey(key).toLocaleDateString('en-IN', STYLES[style]);

export function relativeDay(key: DateKey): string {
  const diff = daysBetween(today(), key);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return formatDate(key);
}

/** The same, for the middle of a sentence: "today", "on Sun, 27 Dec". */
export function onDay(key: DateKey): string {
  const text = relativeDay(key);
  return /^(Today|Tomorrow|Yesterday)$/.test(text) ? text.toLowerCase() : `on ${text}`;
}

export function ago(at: number): string {
  const mins = Math.round((Date.now() - at) / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  if (mins < DAY) return `${Math.round(mins / 60)} h ago`;
  const days = Math.round(mins / DAY);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return formatDate(keyOf(new Date(at)), 'short');
}

/** "2 h ago" in the middle of a sentence. Month names keep their capital. */
export const agoIn = (at: number) => ago(at).replace(/^(Just|Yesterday)/, (word) => word.toLowerCase());

export function listWeekdays(days: number[]): string {
  const set = new Set(days);
  if (set.size === 7) return 'Every day';
  if (set.size === 5 && [1, 2, 3, 4, 5].every((d) => set.has(d))) return 'Monday to Friday';
  if (set.size === 2 && set.has(0) && set.has(6)) return 'Weekends';
  return WEEK_ORDER.filter((d) => set.has(d)).map((d) => WEEKDAYS_SHORT[d]).join(', ');
}
