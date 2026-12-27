/** Finding, connecting and working with professionals. */
import { newId } from '../../data/seed';
import { changesBetween, NO_ACCESS } from '../../domain/access';
import type { Access, Assessment, Connection, Database, ID } from '../../domain/types';
import { change, useStore } from '../store';
import { audit, nameOf, tell } from './platform';

export const connectionBetween = (db: Database, userId: ID, proId: ID): Connection | undefined =>
  Object.values(db.connections)
    .filter((c) => c.userId === userId && c.proId === proId)
    .sort((a, b) => b.createdAt - a.createdAt)[0];

export const teamOf = (db: Database, userId: ID) =>
  Object.values(db.connections).filter((c) => c.userId === userId && c.status === 'active').sort((a, b) => a.createdAt - b.createdAt);

export const clientsOf = (db: Database, proId: ID) =>
  Object.values(db.connections).filter((c) => c.proId === proId && c.status === 'active').sort((a, b) => nameOf(db, a.userId).localeCompare(nameOf(db, b.userId)));

export const requestsFor = (db: Database, proId: ID) =>
  Object.values(db.connections).filter((c) => c.proId === proId && c.status === 'pending').sort((a, b) => b.createdAt - a.createdAt);

export const pendingFrom = (db: Database, userId: ID) =>
  Object.values(db.connections).filter((c) => c.userId === userId && c.status === 'pending');

export function sendRequest(userId: ID, proId: ID, details: { message: string; packageId?: ID; access: Access }) {
  change((db) => {
    const pro = db.pros[proId];
    const id = newId('c');
    db.connections[id] = {
      id, userId, proId, kind: pro.role, status: 'pending', message: details.message.trim(), packageId: details.packageId, access: details.access,
      createdAt: Date.now(), history: [],
    };
    tell(db, proId, `New request from ${nameOf(db, userId)}`, details.message.trim() || 'They would like to work with you.', 'requests');
    audit(db, userId, `${nameOf(db, userId)} sent a request to ${pro.name}`);
  });
}

export function withdrawRequest(id: ID) {
  change((db) => {
    const c = db.connections[id];
    c.status = 'withdrawn';
    c.endedAt = Date.now();
    audit(db, c.userId, `${nameOf(db, c.userId)} withdrew a request to ${nameOf(db, c.proId)}`);
  });
}

export function respond(id: ID, accept: boolean, reply = '') {
  change((db) => {
    const c = db.connections[id];
    c.status = accept ? 'active' : 'declined';
    c.respondedAt = Date.now();
    c.reply = reply.trim() || undefined;
    c.history.push({ at: Date.now(), text: accept ? 'Connected' : 'Request declined' });
    const pro = nameOf(db, c.proId);
    tell(
      db, c.userId, accept ? `${pro} joined your team` : `${pro} cannot take you on right now`,
      c.reply ?? (accept ? 'They can now see what you chose to share, and will send you a plan.' : 'You can look for someone else at any time.'),
      accept ? 'team' : 'professionals',
    );
    audit(db, c.proId, `${pro} ${accept ? 'accepted' : 'declined'} ${nameOf(db, c.userId)}`);
  });
}

/** Ends the relationship, removes all access and archives that professional's plans. */
export function endConnection(id: ID, by: ID) {
  change((db) => {
    const c = db.connections[id];
    c.status = 'ended';
    c.endedAt = Date.now();
    c.access = NO_ACCESS;
    c.history.push({ at: Date.now(), text: 'Connection ended' });
    for (const p of [...Object.values(db.workoutPlans), ...Object.values(db.mealPlans)]) {
      if (p.userId === c.userId && p.proId === c.proId && p.status === 'active') p.status = 'archived';
    }
    const other = by === c.userId ? c.proId : c.userId;
    tell(db, other, `${nameOf(db, by)} ended your connection`, 'Shared information is no longer visible.', by === c.userId ? 'clients' : 'team');
    audit(db, by, `${nameOf(db, by)} ended the connection with ${nameOf(db, other)}`);
  });
}

export function setAccess(id: ID, access: Access) {
  change((db) => {
    const c = db.connections[id];
    const changes = changesBetween(c.access, access);
    if (!changes.length) return;
    c.access = access;
    for (const text of changes) c.history.push({ at: Date.now(), text });
    if (c.status === 'active') tell(db, c.proId, `${nameOf(db, c.userId)} changed what you can see`, changes.join('. '), `client-${c.userId}`);
    audit(db, c.userId, `${nameOf(db, c.userId)} changed access for ${nameOf(db, c.proId)}`);
  });
}

export function saveAssessment(id: ID, assessment: Omit<Assessment, 'updatedAt'>) {
  change((db) => {
    db.connections[id].assessment = { ...assessment, updatedAt: Date.now() };
  });
}

export function sendFeedback(proId: ID, userId: ID, about: string, text: string) {
  change((db) => {
    db.feedback.push({ id: newId('fb'), proId, userId, at: Date.now(), about, text: text.trim(), read: false });
    tell(db, userId, `Feedback from ${nameOf(db, proId)}`, text.trim(), 'team');
    audit(db, proId, `${nameOf(db, proId)} sent feedback to ${nameOf(db, userId)}`);
  });
}

export const markFeedbackRead = (userId: ID) =>
  change((db) => {
    for (const f of db.feedback) if (f.userId === userId) f.read = true;
  });

export function addTeamNote(proId: ID, userId: ID, text: string) {
  change((db) => {
    db.teamNotes.push({ id: newId('tn'), proId, userId, at: Date.now(), text: text.trim() });
    for (const c of Object.values(db.connections)) {
      if (c.userId === userId && c.status === 'active' && c.proId !== proId && c.access.coordinate) {
        tell(db, c.proId, `Team note about ${nameOf(db, userId)}`, text.trim(), `client-${userId}`);
      }
    }
  });
}

/* ---------- marketplace ---------- */

const flip = (list: ID[] = [], id: ID) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

export const toggleSaved = (userId: ID, proId: ID) =>
  change((db) => {
    db.saved[userId] = flip(db.saved[userId], proId);
  });

export const toggleFollow = (userId: ID, proId: ID) =>
  change((db) => {
    const following = db.follows[userId]?.includes(proId);
    db.follows[userId] = flip(db.follows[userId], proId);
    db.pros[proId].followers += following ? -1 : 1;
  });

export const MAX_COMPARE = 3;
/** Returns false when the compare list is already full. */
export function toggleCompare(proId: ID): boolean {
  const { compare } = useStore.getState();
  if (!compare.includes(proId) && compare.length >= MAX_COMPARE) return false;
  useStore.setState({ compare: flip(compare, proId) });
  return true;
}
