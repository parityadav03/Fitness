/** The signed-in frame: sidebar, top bar, search, notifications and phone navigation. */
import {
  Activity, Bell, BookOpen, CalendarDays, ChartLine, CircleUserRound, ClipboardCheck, CreditCard, Dumbbell, Ellipsis, Globe, Inbox, LayoutDashboard,
  LogOut, MessageCircle, MessagesSquare, PanelLeft, Search, ShieldCheck, Sparkle, Sun, UserSearch, Users, UsersRound, Utensils, Wallet, type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Avatar } from '../art/Portrait';
import { Logo } from '../art/scenes';
import { ago } from '../domain/time';
import type { Account, Database } from '../domain/types';
import { readAllNotices, readNotice, signOut } from '../store/actions/platform';
import { requestsFor } from '../store/actions/team';
import { useDb, useStore } from '../store/store';
import { cx, Empty, IconButton, Soon } from '../ui/basics';
import { Dialog, Popover } from '../ui/overlays';
import { roleLabel } from './DemoBar';
import { go, homeOf, useRoute } from './router';
import { SearchPalette } from './SearchPalette';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Other routes that should light up this item. */
  also?: RegExp;
  count?: (db: Database, me: Account) => number;
}

const NAV: Record<'individual' | 'pro' | 'admin', NavItem[]> = {
  individual: [
    { to: 'today', label: 'Today', icon: Sun },
    { to: 'schedule', label: 'Schedule', icon: CalendarDays },
    { to: 'workouts', label: 'Workouts', icon: Dumbbell, also: /^(exercise-|workout-now)/ },
    { to: 'nutrition', label: 'Nutrition', icon: Utensils, also: /^food-/ },
    { to: 'progress', label: 'Progress', icon: ChartLine },
    { to: 'team', label: 'My team', icon: UsersRound },
    { to: 'professionals', label: 'Find professionals', icon: UserSearch, also: /^(pro-|compare)/ },
  ],
  pro: [
    { to: 'overview', label: 'Overview', icon: LayoutDashboard },
    { to: 'requests', label: 'Requests', icon: Inbox, count: (db, me) => requestsFor(db, me.id).length },
    { to: 'clients', label: 'Clients', icon: Users, also: /^(client-|plan-)/ },
    { to: 'library', label: 'Library', icon: BookOpen },
    { to: 'my-profile', label: 'My profile', icon: CircleUserRound },
  ],
  admin: [
    { to: 'admin', label: 'Overview', icon: LayoutDashboard },
    { to: 'verification', label: 'Verification', icon: ShieldCheck, count: (db) => Object.values(db.pros).filter((p) => p.verification === 'pending').length },
    { to: 'members', label: 'Members', icon: Users },
    { to: 'activity', label: 'Activity', icon: Activity },
  ],
};
const NEXT: Record<'individual' | 'pro' | 'admin', { label: string; icon: LucideIcon }[]> = {
  individual: [{ label: 'Messages', icon: MessageCircle }, { label: 'Bookings', icon: ClipboardCheck }, { label: 'Grace assistant', icon: Sparkle }, { label: 'Community', icon: MessagesSquare }],
  pro: [{ label: 'Messages', icon: MessageCircle }, { label: 'Bookings', icon: ClipboardCheck }, { label: 'Earnings', icon: Wallet }],
  admin: [{ label: 'Payments', icon: CreditCard }, { label: 'Support tickets', icon: MessageCircle }, { label: 'Moderation', icon: MessagesSquare }],
};

const sideOf = (a: Account) => (a.role === 'individual' ? 'individual' : a.role === 'admin' ? 'admin' : 'pro');

export function AppShell({ me, children }: { me: Account; children: ReactNode }) {
  const db = useDb();
  const route = useRoute();
  const collapsed = useStore((s) => s.collapsed);
  const [searching, setSearching] = useState(false);
  const [more, setMore] = useState(false);
  const side = sideOf(me);
  const items = NAV[side];
  const here = (i: NavItem) => route === i.to || Boolean(i.also?.test(route));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearching(true);
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => setMore(false), [route]);

  const link = (i: NavItem, small = false) => {
    const n = i.count?.(db, me) ?? 0;
    const on = here(i);
    return (
      <a
        key={i.to} href={`#${i.to}`} aria-current={on ? 'page' : undefined} title={small ? i.label : undefined}
        className={cx('relative flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold transition', on ? 'bg-invert text-on-invert' : 'text-ink-2 hover:bg-sunken hover:text-ink', small && 'justify-center')}
      >
        <i.icon size={20} className="shrink-0" aria-hidden />
        <span className={cx('flex-1 truncate', small && 'sr-only')}>{i.label}</span>
        {n > 0 && <span className={cx('num rounded-md bg-brand px-1.5 text-xs font-bold text-on-brand', small && 'absolute right-1 top-1')}>{n}</span>}
      </a>
    );
  };

  return (
    <div className="flex min-h-[calc(100dvh-48px)] bg-canvas">
      <aside className={cx('sticky top-12 hidden h-[calc(100dvh-48px)] shrink-0 flex-col border-r border-line bg-surface p-3 transition-[width] duration-200 lg:flex', collapsed ? 'w-[76px]' : 'w-[248px]')}>
        <div className={cx('mb-3 flex h-12 items-center', collapsed ? 'justify-center' : 'justify-between pl-2')}>
          {!collapsed && <a href={`#${homeOf(me.role)}`} aria-label="Dashboard home"><Logo /></a>}
          <IconButton icon={PanelLeft} label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => useStore.setState({ collapsed: !collapsed })} />
        </div>
        <nav aria-label="Main" className="grid gap-1">{items.map((i) => link(i, collapsed))}</nav>
        {!collapsed && (
          <div className="mt-auto pt-6">
            <h2 className="px-3 pb-1.5 font-sans text-xs font-semibold text-ink-3">Coming soon</h2>
            <ul>{NEXT[side].map((n) => <li key={n.label} className="flex h-9 items-center gap-3 px-3 text-sm text-ink-3"><n.icon size={17} aria-hidden />{n.label}</li>)}</ul>
          </div>
        )}
      </aside>

      <div className="flex-1">
        <header className="sticky top-12 z-30 border-b border-line bg-surface/92 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-2 px-4 sm:px-6">
            <a href={`#${homeOf(me.role)}`} aria-label="Dashboard home" className="mr-1 lg:hidden"><Logo nameClass="hidden sm:inline" /></a>
            <button type="button" onClick={() => setSearching(true)} className="flex h-11 flex-1 items-center gap-2.5 rounded-xl border border-line bg-canvas px-3.5 text-left text-sm text-ink-3 transition hover:border-line-2 sm:max-w-[420px]">
              <Search size={18} aria-hidden /><span className="flex-1 truncate">{side === 'individual' ? 'Search people, foods, exercises' : side === 'pro' ? 'Search clients and pages' : 'Search members and pages'}</span>
              <kbd className="hidden rounded-md border border-line-2 bg-surface px-1.5 font-sans text-xs sm:inline">Ctrl K</kbd>
            </button>
            <div className="ml-auto flex items-center gap-1">
              <Notifications me={me} />
              <AccountMenu me={me} />
            </div>
          </div>
        </header>
        <main id="main" className="mx-auto max-w-[1240px] px-4 pb-28 pt-6 sm:px-6 lg:pb-16 lg:pt-8">{children}</main>
      </div>

      <nav aria-label="Main, phone" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface lg:hidden">
        <div className="mx-auto grid max-w-[640px] grid-cols-5">
          {items.slice(0, 4).map((i) => {
            const n = i.count?.(db, me) ?? 0;
            return (
              <a key={i.to} href={`#${i.to}`} aria-current={here(i) ? 'page' : undefined} className={cx('relative grid h-16 content-center justify-items-center gap-0.5 text-xs font-semibold', here(i) ? 'text-brand-text' : 'text-ink-2')}>
                <i.icon size={21} aria-hidden /><span className="max-w-full truncate px-1">{i.label}</span>
                {n > 0 && <span className="num absolute right-[22%] top-1.5 rounded-md bg-brand px-1 text-xs font-bold leading-tight text-on-brand">{n}</span>}
              </a>
            );
          })}
          <button type="button" onClick={() => setMore(true)} className="grid h-16 content-center justify-items-center gap-0.5 text-xs font-semibold text-ink-2"><Ellipsis size={21} aria-hidden />More</button>
        </div>
      </nav>

      {more && (
        <Dialog title="More" onClose={() => setMore(false)}>
          <nav className="grid gap-1">{items.slice(4).map((i) => link(i))}{side === 'individual' && link({ to: 'profile', label: 'Profile', icon: CircleUserRound })}</nav>
          <ul className="mt-4 border-t border-line pt-3">{NEXT[side].map((n) => <li key={n.label} className="flex h-10 items-center gap-3 px-3 text-ink-2"><n.icon size={18} aria-hidden /><span className="flex-1">{n.label}</span><Soon /></li>)}</ul>
        </Dialog>
      )}
      {searching && <SearchPalette me={me} onClose={() => setSearching(false)} />}
    </div>
  );
}

function Notifications({ me }: { me: Account }) {
  const db = useDb();
  const mine = useMemo(() => db.notices.filter((n) => n.accountId === me.id).sort((a, b) => b.at - a.at), [db, me.id]);
  const unread = mine.filter((n) => !n.read).length;
  return (
    <Popover
      label="Notifications" width="w-[380px]"
      button={(props) => (
        <span className="relative block">
          <IconButton icon={Bell} label={unread ? `Notifications, ${unread} unread` : 'Notifications'} {...props} />
          {unread > 0 && <span className="num pointer-events-none absolute right-1 top-1 grid min-w-4.5 place-items-center rounded-md bg-brand px-1 text-xs font-bold leading-tight text-on-brand">{unread}</span>}
        </span>
      )}
    >
      {(close) => (
        <>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-[17px]">Notifications</h2>
            {unread > 0 && <button type="button" onClick={() => readAllNotices(me.id)} className="h-9 rounded-lg px-2 text-sm font-semibold text-brand-text hover:bg-sunken">Mark all read</button>}
          </div>
          <div className="max-h-[60dvh] overflow-y-auto p-1.5">
            {mine.length === 0 && <div className="p-3"><Empty icon={Bell} title="Nothing yet">Plans, feedback and requests will show up here.</Empty></div>}
            {mine.slice(0, 30).map((n) => (
              <button key={n.id} type="button" onClick={() => { readNotice(n.id); close(); go(n.route); }} className="flex w-full gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-sunken">
                <span className={cx('mt-1.5 size-2.5 shrink-0 rounded-full', n.read ? 'bg-line' : 'bg-brand')} aria-label={n.read ? 'Read' : 'Unread'} />
                <span className="flex-1">
                  <span className="block text-[15px] font-semibold leading-snug">{n.title}</span>
                  <span className="line-clamp-2 block text-sm text-ink-2">{n.body}</span>
                  <span className="mt-0.5 block text-xs text-ink-3">{ago(n.at)}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </Popover>
  );
}

function AccountMenu({ me }: { me: Account }) {
  const profile = me.role === 'individual' ? 'profile' : me.role === 'admin' ? 'admin' : 'my-profile';
  const row = 'flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-medium hover:bg-sunken';
  return (
    <Popover label="Account" width="w-64" button={(props) => <button type="button" aria-label="Account menu" {...props} className="grid size-11 place-items-center rounded-full"><Avatar person={me} size={36} /></button>}>
      {(close) => (
        <div className="p-1.5">
          <div className="px-3 py-2.5"><p className="truncate font-semibold leading-tight">{me.name}</p><p className="truncate text-sm text-ink-2">{roleLabel(me)}</p></div>
          <a href={`#${profile}`} onClick={close} className={row}><CircleUserRound size={18} aria-hidden />{me.role === 'admin' ? 'Dashboard' : 'Profile'}</a>
          <a href="#home" onClick={close} className={row}><Globe size={18} aria-hidden />Public website</a>
          <button type="button" onClick={() => { signOut(); go('home'); }} className={row}><LogOut size={18} aria-hidden />Log out</button>
        </div>
      )}
    </Popover>
  );
}
