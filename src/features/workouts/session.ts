/** A workout in progress. It lives in the store's drafts, so a reload does not lose it. */
import { go } from '../../app/router';
import { workoutsOn } from '../../domain/calendar';
import { today } from '../../domain/time';
import type { DateKey, ID } from '../../domain/types';
import { getDb, useDraft, useStore } from '../../store/store';

export interface LiveSet {
  reps: number;
  weightKg: number;
  done: boolean;
}

export interface Session {
  userId: ID;
  planId: ID;
  dayId: ID;
  blockId: string;
  date: DateKey;
  startedAt: number;
  /** Position in the exercise list. */
  at: number;
  /** One list of sets for each exercise in the plan day, in order. */
  sets: LiveSet[][];
  /** When the current rest ends, in milliseconds. */
  restUntil?: number;
  restFor?: number;
}

const NAME = 'session';

export const useSession = () => useDraft<Session | null>(NAME, null);

/** Start a planned workout, or return to it when it is already under way. */
export function openPlayer(dayId: ID, date: DateKey = today()) {
  const { accountId, drafts } = useStore.getState();
  if (!accountId) return;
  const old = drafts[NAME] as Session | null | undefined;
  if (!old || old.userId !== accountId || old.dayId !== dayId || old.date !== date) {
    const workout = workoutsOn(getDb(), accountId, date).find((w) => w.day.id === dayId);
    if (!workout) return;
    const session: Session = {
      userId: accountId, planId: workout.plan.id, dayId, blockId: workout.blockId, date, startedAt: Date.now(), at: 0,
      sets: workout.day.exercises.map((e) => Array.from({ length: e.sets }, () => ({ reps: e.reps, weightKg: e.weightKg ?? 0, done: false }))),
    };
    useStore.setState((s) => ({ drafts: { ...s.drafts, [NAME]: session } }));
  }
  go('workout-now');
}
