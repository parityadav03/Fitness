import { describe, expect, it } from 'vitest';
import { createDatabase } from '../../src/data/seed';
import { random } from '../../src/data/history';
import { dayInput } from '../../src/domain/calendar';
import {
  buildDay, clash, findConflicts, proposeAdd, proposeMove, suggestCommitmentTimes, suggestSlots, type DayInput,
} from '../../src/domain/scheduler';
import { addDays, DAY, weekOf } from '../../src/domain/time';
import type { Block, Person } from '../../src/domain/types';

const MONDAY = '2026-12-28';
const db = createDatabase(MONDAY, 600);
const people = Object.values(db.people);

const meeting = (start: number, end: number, nest = true): Block => ({
  id: 'commit:new', title: 'Client call', category: 'work', start, end, fixed: true, nest, source: 'self', state: 'planned',
});
const fixedOf = (blocks: Block[]) => blocks.filter((b) => b.fixed && b.id !== 'commit:new').map((b) => `${b.id}@${b.start}-${b.end}`).sort();

/** Random but repeatable people, to look for days the scheduler gets wrong. */
function* strangers(count: number): Generator<DayInput> {
  const next = random('strangers');
  const pick = <T,>(list: T[]) => list[Math.floor(next() * list.length)];
  const between = (a: number, b: number) => Math.round((a + next() * (b - a)) / 5) * 5;
  for (let i = 0; i < count; i++) {
    const wake = between(300, 480);
    const commuteMin = pick([0, 15, 30, 45, 60]);
    const workStart = Math.max(wake + 30 + commuteMin, between(480, 660));
    const person: Person = {
      ...people[0], wake, commuteMin, workStart, workEnd: workStart + between(240, 570), sleep: pick([1290, 1350, 1380, 1440, 1470]),
      occupation: pick(['working', 'student', 'other'] as const), workDays: pick([[1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6], []]),
      windows: pick([['early'], ['morning'], ['midday'], ['evening'], ['night'], ['evening', 'morning']]),
    };
    yield {
      ...dayInput(db, 'anvita', addDays(MONDAY, i % 7)), person, pins: {}, states: {},
      commitments: [],
      workouts: next() < 0.8 ? [{ planId: 'p', dayId: 'd', title: 'Strength', minutes: between(20, 90), proId: 'x' }] : [],
    };
  }
}

describe('building a day', () => {
  it('never overlaps blocks for any demo person in a week', () => {
    for (const p of people) {
      for (const date of weekOf(MONDAY)) {
        const day = buildDay(dayInput(db, p.id, date));
        expect(day.conflicts.map((c) => `${p.id} ${date} ${c.a.title} / ${c.b.title}`)).toEqual([]);
        expect(day.unplaced.map((b) => `${p.id} ${date} ${b.title}`)).toEqual([]);
      }
    }
  });

  it('never overlaps flexible blocks for 400 random people', () => {
    for (const input of strangers(400)) {
      const { blocks } = buildDay(input);
      const bad = findConflicts(blocks).filter((c) => !c.a.fixed || !c.b.fixed);
      expect(bad).toEqual([]);
      for (const b of blocks) if (!b.fixed) {
        expect(b.start).toBeGreaterThanOrEqual(input.person.wake);
        expect(b.end).toBeLessThanOrEqual(Math.min(DAY, input.person.sleep));
      }
    }
  });

  it('leaves an hour between a main meal and training', () => {
    for (const input of strangers(400)) {
      const { blocks } = buildDay(input);
      const workout = blocks.find((b) => b.category === 'training');
      if (!workout) continue;
      for (const id of ['meal:breakfast', 'meal:lunch', 'meal:dinner']) {
        const meal = blocks.find((b) => b.id === id);
        if (meal && meal.end <= workout.start) expect(workout.start - meal.end).toBeGreaterThanOrEqual(60);
      }
    }
  });

  it('puts an evening workout after the commute, then dinner', () => {
    const { blocks } = buildDay(dayInput(db, 'anvita', MONDAY));
    const at = (id: string) => blocks.find((b) => b.id.startsWith(id))!;
    expect(at('workout').start).toBeGreaterThanOrEqual(at('commute-home').end);
    expect(at('meal:dinner').start).toBeGreaterThanOrEqual(at('workout').end);
    expect(at('meal:lunch').start).toBe(780);
  });
});

describe('unexpected changes', () => {
  it('never moves a fixed block, whatever is added', () => {
    for (const p of people) {
      const input = dayInput(db, p.id, MONDAY);
      const before = fixedOf(buildDay(input).blocks);
      for (let start = 360; start < 1320; start += 45) {
        expect(fixedOf(proposeAdd(input, meeting(start, start + 60)).after)).toEqual(before);
      }
    }
  });

  it('leaves no overlap in the proposal unless protected time is hit', () => {
    for (const p of people) {
      const input = dayInput(db, p.id, MONDAY);
      for (let start = 360; start < 1320; start += 30) {
        const proposal = proposeAdd(input, meeting(start, start + 60));
        const loose = findConflicts(proposal.after).filter((c) => !(c.a.fixed && c.b.fixed));
        expect(loose).toEqual([]);
      }
    }
  });

  it('lists whatever no longer fits instead of dropping it', () => {
    const input = dayInput(db, 'anvita', MONDAY);
    const before = buildDay(input).blocks;
    const proposal = proposeAdd(input, meeting(1125, 1350, false));
    const ids = new Set([...proposal.after, ...proposal.unplaced].map((b) => b.id));
    for (const b of before) expect(ids.has(b.id)).toBe(true);
  });

  it('moves an evening workout when a call lands on it, and says why', () => {
    const input = dayInput(db, 'anvita', MONDAY);
    const workout = buildDay(input).blocks.find((b) => b.category === 'training')!;
    const proposal = proposeAdd(input, meeting(workout.start, workout.start + 60, false));
    const move = proposal.moves.find((m) => m.block.id === workout.id) ?? proposal.unplaced.find((b) => b.id === workout.id);
    expect(move).toBeTruthy();
    for (const m of proposal.moves) expect(m.reason.length).toBeGreaterThan(5);
  });

  it('does not change the day it was asked about', () => {
    const input = dayInput(db, 'anvita', MONDAY);
    const before = JSON.stringify(buildDay(input));
    proposeAdd(input, meeting(1140, 1200, false));
    proposeMove(input, 'meal:lunch', 840);
    expect(JSON.stringify(buildDay(input))).toBe(before);
  });

  it('gives back exactly the confirmed day once its pins are stored', () => {
    const input = dayInput(db, 'anvita', MONDAY);
    const proposal = proposeAdd(input, meeting(780, 840));
    const stored: DayInput = {
      ...input, pins: proposal.pins,
      commitments: [...input.commitments, { id: 'new', userId: 'anvita', title: 'Client call', category: 'work', start: 780, end: 840, fixed: true, date: MONDAY }],
    };
    const show = (blocks: Block[]) => blocks.map((b) => `${b.id}@${b.start}-${b.end}`).sort();
    expect(show(buildDay(stored).blocks)).toEqual(show(proposal.after));
  });

  it('refuses to cover protected time, and can move the trip home when asked', () => {
    const input = dayInput(db, 'anvita', MONDAY);
    const late = meeting(1080, 1125);
    expect(proposeAdd(input, late).protectedHits.map((b) => b.id)).toEqual(['commute-home']);
    const shifted = proposeAdd(input, late, { shiftCommute: true });
    expect(shifted.protectedHits).toEqual([]);
    expect(shifted.after.find((b) => b.id === 'commute-home')!.start).toBe(1125);
    expect(findConflicts(shifted.after)).toEqual([]);
  });

  it('never moves anything into the past', () => {
    const input = dayInput(db, 'anvita', MONDAY);
    const proposal = proposeAdd(input, meeting(1140, 1200, false), { notBefore: 1130 });
    for (const m of proposal.moves) expect(m.to.start).toBeGreaterThanOrEqual(1130);
  });
});

describe('suggestions', () => {
  it('offers up to three free, distinct times with reasons', () => {
    for (const p of people) {
      const input = dayInput(db, p.id, MONDAY);
      const { blocks } = buildDay(input);
      for (const b of blocks.filter((x) => !x.fixed)) {
        const slots = suggestSlots(input, blocks, b.id);
        expect(slots.length).toBeLessThanOrEqual(3);
        for (const s of slots) {
          expect(s.reason.length).toBeGreaterThan(5);
          expect(blocks.filter((x) => clash(x, { ...b, start: s.start, end: s.end }))).toEqual([]);
        }
      }
    }
  });

  it('finds meeting times that avoid protected blocks', () => {
    const input = dayInput(db, 'anvita', MONDAY);
    const { blocks } = buildDay(input);
    const slots = suggestCommitmentTimes(blocks, input.person, 60, 1080, true);
    expect(slots.length).toBeGreaterThan(0);
    for (const s of slots) expect(blocks.filter((b) => b.fixed && clash(b, { ...meeting(s.start, s.end), id: 'x' }))).toEqual([]);
  });
});
