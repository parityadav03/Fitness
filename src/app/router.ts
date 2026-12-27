/**
 * Routes are plain names in the page hash, such as #today or #pro-vikrant-shetty.
 * Only letters, digits and hyphens survive in an artifact link. claude.ai keeps
 * settings, sidebar, customize, upgrade, downloads and comment-* for itself.
 */
import { useSyncExternalStore } from 'react';
import type { Account, Role } from '../domain/types';

const read = () => location.hash.slice(1).replace(/[^\w-]/g, '') || 'home';
const subscribe = (fn: () => void) => {
  addEventListener('hashchange', fn);
  return () => removeEventListener('hashchange', fn);
};

export const useRoute = () => useSyncExternalStore(subscribe, read);

export function go(route: string) {
  if (read() === route) scrollTo({ top: 0 });
  else location.hash = route;
}

export const redirect = (route: string) => location.replace(`#${route}`);

/** The part after a known prefix: idFrom('pro-vikrant-shetty', 'pro-') is 'vikrant-shetty'. */
export const idFrom = (route: string, prefix: string) => (route.startsWith(prefix) ? route.slice(prefix.length) : null);

export const homeOf = (role: Role) => (role === 'individual' ? 'today' : role === 'admin' ? 'admin' : 'overview');

const PRIVATE: [Role[], RegExp][] = [
  [['individual'], /^(today|schedule|workouts|workout-now|nutrition|progress|team|profile|exercise-.+|food-.+)$/],
  [['trainer', 'nutritionist'], /^(overview|requests|clients|client-.+|library|my-profile|plan-workout-.+|plan-meals-.+)$/],
  [['admin'], /^(admin|verification|members|activity)$/],
];

/** Which roles may open a route, or null when it is public. */
export const rolesFor = (route: string): Role[] | null => PRIVATE.find(([, re]) => re.test(route))?.[0] ?? null;

export const canOpen = (route: string, account: Account | undefined) => {
  const roles = rolesFor(route);
  return !roles || (account ? roles.includes(account.role) : false);
};
