/** Accounts, notifications, the audit log and admin decisions. */
import { newId } from '../../data/seed';
import { targetFor } from '../../domain/nutrition';
import { today } from '../../domain/time';
import type { Database, ID, Notice, Person, Professional } from '../../domain/types';
import { accountIn, change, getDb, useStore } from '../store';

/* ---------- used inside other actions ---------- */

export function tell(db: Database, accountId: ID, title: string, body: string, route: string) {
  const notice: Notice = { id: newId('nt'), accountId, at: Date.now(), title, body, route, read: false };
  db.notices.push(notice);
  // Keep the newest 60 for each account.
  const mine = db.notices.filter((n) => n.accountId === accountId);
  if (mine.length > 60) db.notices = db.notices.filter((n) => n !== mine[0]);
}

export function audit(db: Database, actorId: ID, text: string) {
  db.audit.unshift({ id: newId('au'), at: Date.now(), actorId, text });
  if (db.audit.length > 200) db.audit.length = 200;
}

export const nameOf = (db: Database, id: ID) => accountIn(db, id)?.name ?? 'Someone';

/* ---------- session ---------- */

export const signIn = (id: ID) => useStore.setState({ accountId: id });
export const signOut = () => useStore.setState({ accountId: null });

export const findByEmail = (email: string) => {
  const db = getDb();
  const wanted = email.trim().toLowerCase();
  return [...Object.values(db.people), ...Object.values(db.pros), ...Object.values(db.admins)].find((a) => a.email.toLowerCase() === wanted);
};

/* ---------- registration ---------- */

function freshId(name: string): ID {
  const db = getDb();
  const base = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'member';
  let id = base;
  for (let i = 2; accountIn(db, id); i++) id = `${base}-${i}`;
  return id;
}

export function registerPerson(draft: Omit<Person, 'id' | 'role' | 'joined' | 'seeded'>): ID {
  const id = freshId(draft.name);
  change((db) => {
    db.people[id] = { ...draft, id, role: 'individual', joined: today(), seeded: false };
    db.metrics[id] = { [today()]: { steps: 0, water: 0, sleep: 0, weight: draft.weightKg } };
    db.goals.push(
      { id: newId('gl'), userId: id, metric: 'workouts', target: Math.max(1, draft.workoutDays) },
      { id: newId('gl'), userId: id, metric: 'protein', target: targetFor(2000, draft).protein },
    );
    if (draft.targetWeightKg && draft.targetWeightKg !== draft.weightKg) {
      db.goals.unshift({ id: newId('gl'), userId: id, metric: 'weight', target: draft.targetWeightKg, start: draft.weightKg });
    }
    tell(db, id, 'Your first day is ready', 'We placed meals and free time around your fixed hours. Move anything that does not suit you.', 'schedule');
    tell(db, id, 'Build your team', 'Connect with a trainer or nutritionist and their plans will appear in your day.', 'professionals');
    audit(db, id, `${draft.name} joined as an individual`);
  });
  signIn(id);
  return id;
}

export function registerPro(draft: Omit<Professional, 'id' | 'joined' | 'seeded' | 'verification' | 'rating' | 'reviewCount' | 'reviews' | 'posts' | 'followers'>): ID {
  const id = freshId(draft.name);
  change((db) => {
    db.pros[id] = {
      ...draft, id, joined: today(), seeded: false, verification: 'pending', rating: 0, reviewCount: 0, reviews: [], posts: [], followers: 0,
      packages: draft.packages.map((p, i) => ({ ...p, id: `${id}-p${i + 1}` })),
    };
    for (const admin of Object.keys(db.admins)) {
      tell(db, admin, `${draft.name} applied`, `${draft.role === 'trainer' ? 'Trainer' : 'Nutritionist'}, ${draft.city}. ${draft.documents.length} documents to check.`, 'verification');
    }
    tell(db, id, 'Application received', 'The admin team will check your documents. Your profile appears in search once it is approved.', 'my-profile');
    audit(db, id, `${draft.name} applied as a ${draft.role}`);
  });
  signIn(id);
  return id;
}

export const updatePerson = (id: ID, patch: Partial<Person>) =>
  change((db) => {
    Object.assign(db.people[id], patch);
  });

export const updatePro = (id: ID, patch: Partial<Professional>) =>
  change((db) => {
    Object.assign(db.pros[id], patch);
    audit(db, id, `${db.pros[id].name} updated their profile`);
  });

/** The contact form. Messages reach the demo admin account only. */
export const sendContact = (name: string, topic: string, text: string) =>
  change((db) => {
    for (const admin of Object.keys(db.admins)) tell(db, admin, `Message from ${name.trim()}`, `${topic}: ${text.trim()}`, 'activity');
    audit(db, 'visitor', `${name.trim()} wrote about “${topic}”: ${text.trim()}`);
  });

/* ---------- notifications ---------- */

export const readNotice = (id: ID) =>
  change((db) => {
    const n = db.notices.find((x) => x.id === id);
    if (n) n.read = true;
  });

export const readAllNotices = (accountId: ID) =>
  change((db) => {
    for (const n of db.notices) if (n.accountId === accountId) n.read = true;
  });

/* ---------- admin ---------- */

export function decideVerification(adminId: ID, proId: ID, approve: boolean, note = '') {
  change((db) => {
    const pro = db.pros[proId];
    pro.verification = approve ? 'verified' : 'rejected';
    pro.verificationNote = note || undefined;
    tell(
      db, proId, approve ? 'Your profile is live' : 'Your application needs changes',
      approve ? 'You now appear in search and can receive requests.' : note || 'Please update your documents and apply again.', 'my-profile',
    );
    audit(db, adminId, `${nameOf(db, adminId)} ${approve ? 'approved' : 'returned'} ${pro.name}${note ? `: ${note}` : ''}`);
  });
}

export function reapply(proId: ID) {
  change((db) => {
    const pro = db.pros[proId];
    pro.verification = 'pending';
    pro.verificationNote = undefined;
    for (const admin of Object.keys(db.admins)) tell(db, admin, `${pro.name} applied again`, 'Updated documents are ready to check.', 'verification');
    audit(db, proId, `${pro.name} applied again`);
  });
}
