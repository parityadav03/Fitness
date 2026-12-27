/**
 * The daily scheduler. Pure functions only: the same input always gives the same
 * day, nothing here reads the clock or the store.
 *
 * Rules
 * 1. Fixed blocks (sleep, work, classes, commute, fixed commitments) never move.
 * 2. Flexible blocks (workouts, meals, personal items) are placed around them.
 * 3. A change to a day is only ever returned as a Proposal. Callers apply it
 *    after the person confirms.
 */
import { clock, DAY, duration } from './time';
import type {
  Block, BlockRef, BlockState, Category, Commitment, DateKey, ID, Kind, MealSlot, Person, Pin, WindowId,
} from './types';

const STEP = 5;

export interface Span {
  start: number;
  end: number;
}

export const WINDOWS: Record<WindowId, { label: string; hint: string; range: [number, number]; prefer: number }> = {
  early: { label: 'Early morning', hint: '5:00 to 7:30 AM', range: [300, 450], prefer: 360 },
  morning: { label: 'Morning', hint: '7:00 to 11:00 AM', range: [420, 660], prefer: 450 },
  midday: { label: 'Midday', hint: '11:30 AM to 3:00 PM', range: [690, 900], prefer: 750 },
  evening: { label: 'Evening', hint: '4:30 to 8:30 PM', range: [990, 1230], prefer: 1140 },
  night: { label: 'Late evening', hint: '7:30 to 10:30 PM', range: [1170, 1350], prefer: 1230 },
};

export interface WorkoutToday {
  planId: ID;
  dayId: ID;
  title: string;
  minutes: number;
  proId: ID;
  moved?: boolean;
}

export interface MealToday {
  title: string;
  detail?: string;
  proId?: ID;
}

export interface DayInput {
  person: Person;
  date: DateKey;
  weekday: number;
  /** Already filtered to this date. */
  commitments: Commitment[];
  workouts: WorkoutToday[];
  meals: Partial<Record<MealSlot, MealToday>>;
  pins: Record<string, Pin>;
  states: Record<string, BlockState | undefined>;
}

export interface DayPlan {
  blocks: Block[];
  unplaced: Block[];
  conflicts: Conflict[];
}

export interface Conflict {
  a: Block;
  b: Block;
}

export interface Slot extends Span {
  reason: string;
  shortened: boolean;
}

export interface Move {
  block: Block;
  from: Span;
  to: Span;
  reason: string;
  shortened: boolean;
}

export interface Proposal {
  before: Block[];
  after: Block[];
  /** The block that was added or dragged. */
  anchor: Block;
  moves: Move[];
  unplaced: Block[];
  /** Fixed blocks the change would overlap. A proposal with any of these cannot be applied. */
  protectedHits: Block[];
  warnings: string[];
  pins: Record<string, Pin>;
}

interface Item {
  id: string;
  title: string;
  category: Category;
  length: number;
  minLength: number;
  prefer: number;
  /** Cost per minute away from the preferred time. */
  pull: number;
  bounds: [number, number];
  windows?: [number, number][];
  nest?: boolean;
  source: 'routine' | 'self' | Kind;
  proId?: ID;
  ref?: BlockRef;
  detail?: string;
  recurring?: boolean;
  order: number;
}

const MAIN_MEALS = new Set(['meal:breakfast', 'meal:lunch', 'meal:dinner']);
const MEAL_GAP = 60;

export const workoutBlockId = (planId: ID, dayId: ID) => `workout:${planId}:${dayId}`;
export const mealBlockId = (slot: MealSlot) => `meal:${slot}`;
export const commitmentBlockId = (id: ID) => `commit:${id}`;

const byStart = (a: Block, b: Block) => a.start - b.start || b.end - a.end;
const bedtime = (p: Person) => Math.min(p.sleep, DAY);

/* ---------- building a day ---------- */

export function fixedBlocks(input: DayInput): Block[] {
  const { person: p, weekday, states } = input;
  const out: Block[] = [];
  const add = (id: string, title: string, category: Category, start: number, end: number, extra: Partial<Block> = {}) => {
    if (end <= start) return;
    out.push({ id, title, category, start, end, fixed: true, source: 'routine', state: states[id] ?? 'planned', ...extra });
  };

  add('sleep-am', 'Sleep', 'sleep', p.sleep > DAY ? p.sleep - DAY : 0, p.wake);
  add('wake', 'Wake up and get ready', 'sleep', p.wake, p.wake + 30);
  add('sleep-pm', 'Sleep', 'sleep', bedtime(p), DAY);

  if (p.workDays.includes(weekday) && p.workEnd > p.workStart) {
    const study = p.occupation === 'student';
    add('work', study ? 'Classes' : 'Work', 'work', p.workStart, p.workEnd, { host: true, recurring: true });
    if (p.commuteMin > 0) {
      const home = input.pins['commute-home']?.start ?? p.workEnd;
      add('commute-out', study ? 'Travel to college' : 'Commute to work', 'commute', p.workStart - p.commuteMin, p.workStart, { recurring: true });
      add('commute-home', 'Commute home', 'commute', home, home + p.commuteMin, { recurring: true });
    }
  }

  for (const c of input.commitments) {
    if (!c.fixed) continue;
    const id = commitmentBlockId(c.id);
    add(id, c.title, c.category, c.start, c.end, {
      source: 'self',
      nest: c.category === 'work',
      recurring: !c.date,
      detail: c.note,
      ref: { kind: 'commitment', id: c.id },
    });
  }
  return out;
}

function flexItems(input: DayInput): Item[] {
  const { person: p, weekday } = input;
  const up = p.wake + 30;
  const bed = bedtime(p);
  const working = p.workDays.includes(weekday);
  const items: Item[] = [];

  const chosen = p.windows.length ? p.windows : (['evening'] as WindowId[]);
  for (const w of input.workouts) {
    items.push({
      id: workoutBlockId(w.planId, w.dayId),
      title: w.title,
      category: 'training',
      length: w.minutes,
      minLength: Math.max(20, Math.round((w.minutes * 0.6) / 5) * 5),
      prefer: Math.max(up, WINDOWS[chosen[0]].prefer),
      pull: 0.6,
      bounds: [up, bed - 30],
      windows: chosen.map((id) => WINDOWS[id].range),
      source: 'trainer',
      proId: w.proId,
      ref: { kind: 'workout', planId: w.planId, dayId: w.dayId },
      recurring: !w.moved,
      order: 1,
    });
  }

  const meal = (slot: MealSlot, prefer: number, length: number, minLength: number, bounds: [number, number], order: number) => {
    const plan = input.meals[slot];
    if (!plan) return;
    items.push({
      id: mealBlockId(slot),
      title: plan.title,
      category: 'meal',
      length,
      minLength,
      prefer,
      pull: 1,
      bounds: [Math.max(up, bounds[0]), Math.min(bed - 15, bounds[1])],
      nest: slot === 'lunch' || slot === 'snack',
      source: plan.proId ? 'nutritionist' : 'self',
      proId: plan.proId,
      detail: plan.detail,
      ref: { kind: 'meal', slot },
      recurring: true,
      order,
    });
  };
  const leave = working ? p.workStart - p.commuteMin : DAY;
  meal('lunch', 780, 30, 15, [705, 930], 2);
  meal('dinner', Math.min(1215, bed - 125), 35, 20, [1110, 1340], 3);
  meal('breakfast', Math.min(up + 60, Math.max(up, leave - 25)), 20, 10, [up, Math.max(690, up + 150)], 4);
  meal('snack', 1020, 15, 10, [930, 1125], 5);

  if (working && p.occupation === 'working') {
    items.push({
      id: 'break', title: 'Short break: stretch and water', category: 'personal', length: 10, minLength: 5, prefer: 690, pull: 1,
      bounds: [p.workStart + 45, 750], nest: true, source: 'routine', recurring: true, order: 8,
    });
  }

  for (const c of input.commitments) {
    if (c.fixed) continue;
    items.push({
      id: commitmentBlockId(c.id), title: c.title, category: c.category, length: c.end - c.start,
      minLength: Math.max(10, Math.round(((c.end - c.start) * 0.6) / 5) * 5), prefer: c.start, pull: 0.9, bounds: [up, bed - 5],
      source: 'self', detail: c.note, ref: { kind: 'commitment', id: c.id }, recurring: !c.date, order: 6,
    });
  }

  items.push({
    id: 'wind-down', title: 'Wind down for sleep', category: 'sleep', length: 30, minLength: 10, prefer: bed - 30, pull: 1.2,
    bounds: [bed - 90, bed], source: 'routine', recurring: true, order: 7,
  });
  return items;
}

const toBlock = (item: Item, start: number, length: number, state: BlockState | undefined): Block => ({
  id: item.id,
  title: item.title,
  category: item.category,
  start,
  end: start + length,
  fixed: false,
  nest: item.nest,
  source: item.source,
  proId: item.proId,
  ref: item.ref,
  detail: item.detail,
  recurring: item.recurring,
  shortened: length < item.length,
  state: state ?? 'planned',
});

export function buildDay(input: DayInput): DayPlan {
  const placed = fixedBlocks(input);
  const items = flexItems(input);
  const unplaced: Block[] = [];

  for (const item of items) {
    const pin = input.pins[item.id];
    if (pin) placed.push(toBlock(item, pin.start, pin.length ?? item.length, input.states[item.id]));
  }
  const waiting = items.filter((i) => !input.pins[i.id]).sort((a, b) => a.order - b.order);
  for (const item of waiting) {
    const slot = bestSlot(aroundTraining(item, placed), placed, input, 0);
    if (slot) placed.push(toBlock(item, slot.start, slot.end - slot.start, input.states[item.id]));
    else unplaced.push(toBlock(item, item.prefer, item.length, input.states[item.id]));
  }
  placed.sort(byStart);
  return { blocks: placed, unplaced, conflicts: findConflicts(placed) };
}

/** Breakfast and dinner follow a nearby workout rather than the clock. */
function aroundTraining(item: Item, placed: Block[]): Item {
  if (item.id !== 'meal:breakfast' && item.id !== 'meal:dinner') return item;
  const workout = placed.find((b) => b.category === 'training' && b.state !== 'skipped' && (item.id === 'meal:breakfast' ? b.start < 600 : b.start >= 960));
  if (!workout) return item;
  if (item.id === 'meal:breakfast') return { ...item, prefer: workout.end + 15 };
  return { ...item, prefer: Math.max(item.prefer, workout.end + 15) };
}

/* ---------- fitting and scoring ---------- */

const nested = (a: { nest?: boolean; host?: boolean }, b: { nest?: boolean; host?: boolean }) =>
  Boolean((a.nest && b.host) || (b.nest && a.host));

export const overlaps = (a: Span, b: Span) => a.start < b.end && a.end > b.start;

/** Two blocks compete for the same time, ignoring skipped items and lunch inside office hours. */
export const clash = (a: Block, b: Block) =>
  a.id !== b.id && a.state !== 'skipped' && b.state !== 'skipped' && overlaps(a, b) && !nested(a, b);

/** Something flexible that already happened cannot be rearranged, so it is history rather than a conflict. */
const settledFact = (b: Block) => !b.fixed && b.state === 'done';

export function findConflicts(blocks: Block[]): Conflict[] {
  const out: Conflict[] = [];
  const open = blocks.filter((b) => !settledFact(b));
  for (let i = 0; i < open.length; i++) {
    for (let j = i + 1; j < open.length; j++) {
      if (clash(open[i], open[j])) out.push({ a: open[i], b: open[j] });
    }
  }
  return out;
}

function fits(item: Item, start: number, end: number, placed: Block[]): boolean {
  for (const b of placed) {
    if (b.id === item.id || b.state === 'skipped') continue;
    if (start < b.end && end > b.start && !nested(item, b)) return false;
    // Leave an hour between a main meal and training.
    if (item.category === 'training' && MAIN_MEALS.has(b.id) && b.end <= start && start - b.end < MEAL_GAP) return false;
    if (MAIN_MEALS.has(item.id) && b.category === 'training' && end <= b.start && b.start - end < MEAL_GAP) return false;
  }
  return true;
}

const inWindow = (item: Item, start: number, end: number) =>
  !item.windows || item.windows.some(([a, b]) => start >= a && end <= b + 15);

function cost(item: Item, start: number, end: number, placed: Block[], bed: number): number {
  let c = Math.abs(start - item.prefer) * item.pull + (item.length - (end - start)) * 2;
  if (!inWindow(item, start, end)) c += 80;
  if (item.category === 'training') {
    const lastMeal = Math.max(-999, ...placed.filter((b) => MAIN_MEALS.has(b.id) && b.end <= start && b.state !== 'skipped').map((b) => b.end));
    if (start - lastMeal < 90) c += (90 - (start - lastMeal)) * 0.8;
    if (bed - end < 90) c += (90 - (bed - end)) * 1.5;
  }
  if (item.id === 'meal:dinner' && bed - end < 90) c += (90 - (bed - end)) * 0.8;
  return c;
}

function bestSlot(item: Item, placed: Block[], input: DayInput, notBefore: number): (Span & { cost: number }) | null {
  const bed = bedtime(input.person);
  const from = Math.ceil(Math.max(item.bounds[0], notBefore) / STEP) * STEP;
  let best: (Span & { cost: number }) | null = null;
  for (let length = item.length; length >= item.minLength; length -= STEP) {
    for (let start = from; start + length <= item.bounds[1]; start += STEP) {
      if (!fits(item, start, start + length, placed)) continue;
      const c = cost(item, start, start + length, placed, bed);
      if (!best || c < best.cost) best = { start, end: start + length, cost: c };
    }
  }
  return best;
}

/* ---------- suggestions ---------- */

function openGap(start: number, end: number, placed: Block[], item: Item): Span {
  const others = placed.filter((b) => b.id !== item.id && b.state !== 'skipped' && !nested(item, b));
  return {
    start: Math.max(item.bounds[0], ...others.filter((b) => b.end <= start).map((b) => b.end)),
    end: Math.min(item.bounds[1], ...others.filter((b) => b.start >= end).map((b) => b.start)),
  };
}

function explain(item: Item, start: number, end: number, placed: Block[], usual: number): string {
  const live = placed.filter((b) => b.state !== 'skipped' && b.id !== item.id);
  if (item.category === 'training') {
    const window = item.windows && inWindow(item, start, end);
    const before = live.filter((b) => MAIN_MEALS.has(b.id) && b.end <= start).sort((a, b) => b.end - a.end)[0];
    const next = live.filter((b) => MAIN_MEALS.has(b.id) && b.start >= end).sort((a, b) => a.start - b.start)[0];
    const parts: string[] = [];
    if (window) parts.push('inside your preferred training time');
    if (before && start - before.end <= 240) parts.push(`${duration(start - before.end)} after ${before.title.toLowerCase()}`);
    else if (next && next.start - end <= 45) parts.push(`${next.title.toLowerCase()} follows ${next.start === end ? 'straight after' : `${duration(next.start - end)} later`}`);
    if (!parts.length) {
      const gap = openGap(start, end, placed, item);
      parts.push(`open from ${clock(gap.start)} to ${clock(gap.end)}`);
    }
    return capital(parts.slice(0, 2).join(', '));
  }
  if (item.category === 'meal') {
    const training = live.find((b) => b.category === 'training' && b.end <= start && start - b.end <= 45);
    if (training) return 'Soon after training, good for recovery';
    if (Math.abs(start - usual) <= 45) return `Close to your usual ${clock(usual)}`;
  }
  const gap = openGap(start, end, placed, item);
  return `Open from ${clock(gap.start)} to ${clock(gap.end)}`;
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Up to `count` clearly different times for one flexible block, best first. */
export function suggestSlots(input: DayInput, blocks: Block[], blockId: string, count = 3, notBefore = 0): Slot[] {
  const item = flexItems(input).find((i) => i.id === blockId);
  if (!item) return [];
  const current = blocks.find((b) => b.id === blockId);
  const others = blocks.filter((b) => b.id !== blockId);
  const bed = bedtime(input.person);
  const options: (Slot & { cost: number })[] = [];
  const lengths = item.minLength < item.length ? [item.length, item.minLength] : [item.length];
  for (const length of lengths) {
    const from = Math.ceil(Math.max(item.bounds[0], notBefore) / STEP) * STEP;
    for (let start = from; start + length <= item.bounds[1]; start += STEP) {
      if (current && start === current.start && length === current.end - current.start) continue;
      if (!fits(item, start, start + length, others)) continue;
      const tidy = start % 15 === 0 ? 0 : 6;
      options.push({
        start, end: start + length, shortened: length < item.length,
        reason: explain(item, start, start + length, others, item.prefer),
        cost: cost(item, start, start + length, others, bed) + tidy,
      });
    }
  }
  options.sort((a, b) => a.cost - b.cost);
  const apart = item.category === 'meal' ? 30 : 45;
  const picked: Slot[] = [];
  for (const o of options) {
    if (picked.length >= count) break;
    if (picked.every((p) => Math.abs(p.start - o.start) >= apart)) {
      picked.push({ start: o.start, end: o.end, reason: o.shortened ? `${o.reason}, shortened to ${duration(o.end - o.start)}` : o.reason, shortened: o.shortened });
    }
  }
  return picked;
}

/** Times when a new fixed commitment of this length would not touch protected time. */
export function suggestCommitmentTimes(blocks: Block[], person: Person, length: number, near: number, nest: boolean, notBefore = 0): Slot[] {
  const probe: Block = { id: 'probe', title: '', category: 'work', start: 0, end: 0, fixed: true, nest, source: 'self', state: 'planned' };
  const out: (Slot & { cost: number })[] = [];
  const from = Math.ceil(Math.max(person.wake + 30, notBefore) / 15) * 15;
  for (let start = from; start + length <= bedtime(person); start += 15) {
    const at = { ...probe, start, end: start + length };
    if (blocks.some((b) => b.fixed && clash(b, at))) continue;
    const touched = blocks.filter((b) => clash(b, at)).length;
    out.push({
      start, end: start + length, shortened: false,
      reason: touched ? 'Clear of protected time, needs a small reshuffle' : 'Completely free',
      cost: Math.abs(start - near) + touched * 30,
    });
  }
  out.sort((a, b) => a.cost - b.cost);
  const picked: Slot[] = [];
  for (const o of out) {
    if (picked.length === 3) break;
    if (picked.every((p) => Math.abs(p.start - o.start) >= 30)) picked.push({ start: o.start, end: o.end, reason: o.reason, shortened: false });
  }
  return picked;
}

/* ---------- proposals ---------- */

interface Settled {
  after: Block[];
  moves: Move[];
  unplaced: Block[];
  cost: number;
}

/** Re-place `loose` blocks around `rigid` ones, keeping each as near to its old time as possible. */
function place(input: DayInput, loose: Block[], rigid: Block[], notBefore: number): Settled {
  const items = new Map(flexItems(input).map((i) => [i.id, i]));
  const placed = [...rigid];
  const moves: Move[] = [];
  const unplaced: Block[] = [];
  let total = 0;
  const queue = [...loose].sort((a, b) => (items.get(a.id)?.order ?? 9) - (items.get(b.id)?.order ?? 9));
  for (const block of queue) {
    const base = items.get(block.id);
    if (!base) continue;
    const item: Item = { ...base, prefer: block.start, length: Math.max(block.end - block.start, base.minLength), pull: Math.max(base.pull, 0.8) };
    const slot = bestSlot(item, placed, input, notBefore);
    if (!slot) {
      unplaced.push(block);
      total += 400;
      continue;
    }
    total += slot.cost;
    const next: Block = { ...block, start: slot.start, end: slot.end, shortened: block.shortened || slot.end - slot.start < block.end - block.start };
    if (slot.start !== block.start || slot.end !== block.end) {
      moves.push({
        block, from: { start: block.start, end: block.end }, to: { start: slot.start, end: slot.end },
        shortened: slot.end - slot.start < block.end - block.start,
        reason: explain(base, slot.start, slot.end, placed, base.prefer),
      });
    }
    placed.push(next);
  }
  return { after: placed.sort(byStart), moves, unplaced, cost: total + moves.length * 12 };
}

function settle(input: DayInput, before: Block[], anchor: Block, notBefore: number): Settled {
  const rest = before.filter((b) => b.id !== anchor.id);
  const canMove = (b: Block) => !b.fixed && b.state === 'planned' && b.end > notBefore;
  const hit = rest.filter((b) => canMove(b) && clash(b, anchor));
  const gentle = place(input, hit, [...rest.filter((b) => !hit.includes(b)), anchor], notBefore);
  if (!hit.length || (!gentle.unplaced.length && gentle.moves.every((m) => Math.abs(m.to.start - m.from.start) <= 120 && !m.shortened))) return gentle;
  // The small fix was poor, so let every later flexible item shift as well.
  const loose = rest.filter(canMove);
  const wide = place(input, loose, [...rest.filter((b) => !loose.includes(b)), anchor], notBefore);
  return wide.cost < gentle.cost ? wide : gentle;
}

/** Freeze every flexible block where it now stands, so the day does not drift later. */
function freeze(input: DayInput, after: Block[]): Record<string, Pin> {
  const items = new Map(flexItems(input).map((i) => [i.id, i]));
  const pins: Record<string, Pin> = {};
  for (const b of after) {
    const item = items.get(b.id);
    if (!item) continue;
    const length = b.end - b.start;
    pins[b.id] = length === item.length ? { start: b.start } : { start: b.start, length };
  }
  return pins;
}

export interface ProposeOptions {
  /** Earliest time a block may move to. Pass the current time for today. */
  notBefore?: number;
  /** The person explicitly agreed to travel home after the new meeting. */
  shiftCommute?: boolean;
}

/** What the day would look like with a new fixed commitment in it. */
export function proposeAdd(input: DayInput, added: Block, options: ProposeOptions = {}): Proposal {
  const notBefore = options.notBefore ?? 0;
  const before = buildDay(input).blocks;
  let base = before;
  const commute: Record<string, Pin> = {};
  if (options.shiftCommute) {
    base = before.map((b) => (b.id === 'commute-home' ? { ...b, start: added.end, end: added.end + (b.end - b.start) } : b));
    commute['commute-home'] = { start: added.end };
  }
  const protectedHits = base.filter((b) => b.fixed && clash(b, added));
  let settled = settle(input, base, added, notBefore);
  if (options.shiftCommute) {
    // A later trip home can push further items, so settle around it as well.
    const home = base.find((b) => b.id === 'commute-home');
    if (home) {
      const second = settle(input, settled.after, home, notBefore);
      settled = { ...second, moves: mergeMoves(base, second.after), unplaced: [...settled.unplaced, ...second.unplaced] };
    }
  }
  return {
    before, after: settled.after, anchor: added, moves: settled.moves, unplaced: settled.unplaced, protectedHits,
    warnings: [], pins: { ...freeze(input, settled.after), ...commute },
  };
}

function mergeMoves(before: Block[], after: Block[]): Move[] {
  const moves: Move[] = [];
  for (const b of after) {
    const old = before.find((x) => x.id === b.id);
    if (old && !b.fixed && (old.start !== b.start || old.end !== b.end)) {
      moves.push({
        block: old, from: { start: old.start, end: old.end }, to: { start: b.start, end: b.end },
        shortened: b.end - b.start < old.end - old.start, reason: 'Fits around the later trip home',
      });
    }
  }
  return moves;
}

/** What happens if a flexible block is moved to `start`. */
export function proposeMove(input: DayInput, blockId: string, start: number, options: ProposeOptions = {}): Proposal | null {
  const notBefore = options.notBefore ?? 0;
  const before = buildDay(input).blocks;
  const block = before.find((b) => b.id === blockId);
  if (!block || block.fixed) return null;
  const length = block.end - block.start;
  const at = Math.max(0, Math.min(DAY - length, Math.round(start / STEP) * STEP));
  const anchor: Block = { ...block, start: at, end: at + length };
  const protectedHits = before.filter((b) => b.fixed && clash(b, anchor));
  const settled = settle(input, before, anchor, notBefore);
  return {
    before, after: settled.after, anchor, moves: settled.moves, unplaced: settled.unplaced, protectedHits,
    warnings: spacingWarnings(settled.after, anchor), pins: freeze(input, settled.after),
  };
}

function spacingWarnings(blocks: Block[], anchor: Block): string[] {
  const out: string[] = [];
  const live = blocks.filter((b) => b.state !== 'skipped' && b.id !== anchor.id);
  if (anchor.category === 'training') {
    const meal = live.filter((b) => MAIN_MEALS.has(b.id) && b.end <= anchor.start && anchor.start - b.end < MEAL_GAP)[0];
    if (meal) out.push(`Only ${duration(anchor.start - meal.end)} after ${meal.title.toLowerCase()}. An hour or more usually feels better.`);
  }
  if (MAIN_MEALS.has(anchor.id)) {
    const workout = live.find((b) => b.category === 'training' && b.start >= anchor.end && b.start - anchor.end < MEAL_GAP);
    if (workout) out.push(`${workout.title} starts ${duration(workout.start - anchor.end)} after this meal.`);
  }
  return out;
}

/* ---------- reading a day ---------- */

/** Unclaimed stretches between waking and sleeping, at least `min` minutes long. */
export function freeGaps(blocks: Block[], person: Person, min = 30): Span[] {
  const busy = blocks.filter((b) => b.state !== 'skipped').sort(byStart);
  const gaps: Span[] = [];
  let cursor = person.wake;
  for (const b of busy) {
    if (b.start - cursor >= min) gaps.push({ start: cursor, end: b.start });
    cursor = Math.max(cursor, b.end);
  }
  if (bedtime(person) - cursor >= min) gaps.push({ start: cursor, end: bedtime(person) });
  return gaps;
}

export const currentBlock = (blocks: Block[], minute: number) =>
  blocks.filter((b) => b.start <= minute && b.end > minute && b.state !== 'skipped').sort((a, b) => b.start - a.start)[0];

export const nextBlock = (blocks: Block[], minute: number) =>
  blocks.filter((b) => b.start > minute && b.state === 'planned' && b.category !== 'sleep').sort(byStart)[0];
