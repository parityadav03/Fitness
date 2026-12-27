/**
 * One store shared by every account in the demo.
 *
 * Saved to this browser only. When storage is blocked everything still works,
 * and a page reload caused by a new published version restores from claude.hot.
 */
import { produce } from 'immer';
import { create } from 'zustand';
import { createDatabase, DB_VERSION } from '../data/seed';
import { NO_FILTERS, type ProFilters } from '../domain/match';
import { today } from '../domain/time';
import type { Account, Database, ID, Person, Professional } from '../domain/types';

export interface Toast {
  id: number;
  text: string;
  tone: 'ok' | 'info' | 'warn';
  action?: { label: string; run: () => void };
}

export type Theme = 'system' | 'light' | 'dark';

export interface AppState {
  db: Database;
  /** Signed-in account, or null on the public site. */
  accountId: ID | null;
  /** False until someone changes anything, so an untouched demo can refresh its dates. */
  touched: boolean;
  theme: Theme;
  collapsed: boolean;
  compare: ID[];
  filters: ProFilters;
  /** Unfinished forms, by name. Never holds passwords or codes. */
  drafts: Record<string, unknown>;
  toasts: Toast[];
}

const KEY = 'dayform:state';
type Saved = Pick<AppState, 'db' | 'accountId' | 'touched' | 'theme' | 'collapsed' | 'compare' | 'drafts'>;

const fresh = (): AppState => ({
  db: createDatabase(), accountId: null, touched: false, theme: 'system', collapsed: false, compare: [], filters: NO_FILTERS, drafts: {}, toasts: [],
});

const pack = (s: AppState): Saved => ({
  db: s.db, accountId: s.accountId, touched: s.touched, theme: s.theme, collapsed: s.collapsed, compare: s.compare, drafts: s.drafts,
});

/** Accept saved state only if this version of the app can use it. */
function unpack(value: unknown): Partial<Saved> | null {
  const saved = value as Saved | null;
  if (!saved?.db || saved.db.version !== DB_VERSION) return null;
  if (!saved.touched && saved.db.seedDate !== today()) return { ...saved, db: createDatabase() };
  return saved;
}

function readStorage(): Partial<Saved> | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? unpack(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export const useStore = create<AppState>()(() => fresh());

/** Load saved state. `hot` is what claude.hot kept across a published update. */
export function hydrate(hot?: unknown) {
  const saved = readStorage() ?? unpack(hot);
  if (saved) useStore.setState({ ...saved, toasts: [], filters: NO_FILTERS });
}

export const snapshot = () => pack(useStore.getState());

let timer: ReturnType<typeof setTimeout> | undefined;
let lastWrite = '';

export function saveNow() {
  clearTimeout(timer);
  try {
    lastWrite = JSON.stringify(snapshot());
    localStorage.setItem(KEY, lastWrite);
  } catch {
    // Storage is full or blocked. The demo keeps running in memory.
  }
}

useStore.subscribe((now, before) => {
  if (now.toasts !== before.toasts && now.db === before.db) return;
  clearTimeout(timer);
  timer = setTimeout(saveNow, 250);
});

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', saveNow);
  // A second tab, for example trainer beside client, shares the same data.
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY || !e.newValue || e.newValue === lastWrite) return;
    try {
      const saved = unpack(JSON.parse(e.newValue));
      if (saved?.db) useStore.setState({ db: saved.db, touched: saved.touched ?? true });
    } catch {
      // Ignore a write this version cannot read.
    }
  });
}

/* ---------- helpers used by every action ---------- */

/** Change the shared database. */
export function change(recipe: (db: Database) => void) {
  useStore.setState((s) => ({ db: produce(s.db, recipe), touched: true }));
}

export const getDb = () => useStore.getState().db;

let toastId = 0;
export function toast(text: string, options: { tone?: Toast['tone']; action?: Toast['action'] } = {}) {
  const id = ++toastId;
  useStore.setState((s) => ({ toasts: [...s.toasts.slice(-2), { id, text, tone: options.tone ?? 'ok', action: options.action }] }));
  setTimeout(() => dismissToast(id), options.action ? 9000 : 4500);
}
export const dismissToast = (id: number) => useStore.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));

export function resetDemo() {
  const { theme, collapsed } = useStore.getState();
  useStore.setState({ ...fresh(), theme, collapsed });
  saveNow();
}

/* ---------- reading ---------- */

export const useDb = () => useStore((s) => s.db);

export const accountIn = (db: Database, id: ID | null): Account | undefined => (id ? (db.people[id] ?? db.pros[id] ?? db.admins[id]) : undefined);

export function useAccount(): Account | undefined {
  return useStore((s) => accountIn(s.db, s.accountId));
}

/** The signed-in individual. Routes are guarded in app/App.tsx, so a mismatch is a bug. */
export function useMe(): Person {
  const account = useAccount();
  if (account?.role !== 'individual') throw new Error('Expected a signed-in individual');
  return account;
}

/** The signed-in trainer or nutritionist. */
export function usePro(): Professional {
  const account = useAccount();
  if (account?.role !== 'trainer' && account?.role !== 'nutritionist') throw new Error('Expected a signed-in professional');
  return account;
}

export function useDraft<T>(name: string, initial: T): [T, (next: T | ((old: T) => T)) => void, () => void] {
  const value = useStore((s) => s.drafts[name] as T | undefined) ?? initial;
  const set = (next: T | ((old: T) => T)) =>
    useStore.setState((s) => {
      const old = (s.drafts[name] as T | undefined) ?? initial;
      return { drafts: { ...s.drafts, [name]: typeof next === 'function' ? (next as (old: T) => T)(old) : next } };
    });
  const clear = () =>
    useStore.setState((s) => {
      const drafts = { ...s.drafts };
      delete drafts[name];
      return { drafts };
    });
  return [value, set, clear];
}
