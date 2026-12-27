/** The strip above the product: who you are viewing as, theme, and reset. */
import { ArrowLeftRight, Check, ChevronDown, Globe, Moon, RotateCcw, Sun } from 'lucide-react';
import { useState } from 'react';
import { Avatar } from '../art/Portrait';
import { requestsFor } from '../store/actions/team';
import { signIn, signOut } from '../store/actions/platform';
import { accountIn, getDb, resetDemo, toast, useAccount, useDb } from '../store/store';
import type { Account, Database, ID } from '../domain/types';
import { cx } from '../ui/basics';
import { Confirm, Popover } from '../ui/overlays';
import { go, homeOf } from './router';
import { useTheme } from './theme';

declare module 'react' {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      'claude-share': { style?: React.CSSProperties };
      'claude-comment': { style?: React.CSSProperties };
    }
  }
}

export const roleLabel = (a: Account) =>
  a.role === 'individual' ? (a.persona ?? 'Individual') : a.role === 'admin' ? 'Platform admin' : a.role === 'trainer' ? 'Fitness trainer' : 'Nutritionist';

/** Switch the whole demo to another account and open its home, or a specific page. */
export function switchTo(id: ID, route?: string) {
  const account = accountIn(getDb(), id);
  if (!account) return;
  signIn(id);
  go(route ?? homeOf(account.role));
  scrollTo({ top: 0 });
}

const HEADLINERS = ['vikrant-shetty', 'sharvari-joglekar'];

function groups(db: Database, all: boolean) {
  const people = Object.values(db.people);
  const pros = Object.values(db.pros);
  const waiting = (id: ID) => requestsFor(db, id).length;
  const main = pros.filter((p) => HEADLINERS.includes(p.id) || !p.seeded || (waiting(p.id) && !HEADLINERS.includes(p.id)));
  return [
    { title: 'Individuals', list: people.filter((p) => p.persona || !p.seeded) },
    { title: 'Trainers', list: (all ? pros : main).filter((p) => p.role === 'trainer') },
    { title: 'Nutritionists', list: (all ? pros : main).filter((p) => p.role === 'nutritionist') },
    { title: 'Platform', list: Object.values(db.admins) },
    ...(all ? [{ title: 'Other clients', list: people.filter((p) => !p.persona && p.seeded) }] : []),
  ];
}

export function Switcher() {
  const db = useDb();
  const me = useAccount();
  const [all, setAll] = useState(false);
  return (
    <Popover
      align="start" width="w-[340px]" label="Switch demo account"
      button={(props) => (
        <button type="button" {...props} data-testid="switcher" className="flex h-9 max-w-[62vw] items-center gap-2 rounded-lg bg-panel-2 pl-1.5 pr-2.5 text-sm font-semibold text-on-panel transition hover:brightness-125">
          {me ? <Avatar person={me} size={26} /> : <Globe size={18} className="ml-1" aria-hidden />}
          <span className="truncate">{me ? me.name : 'Visitor'}</span>
          <span className="hidden truncate font-normal text-on-panel-2 md:inline">{me ? roleLabel(me) : 'Public website'}</span>
          <ChevronDown size={15} className="shrink-0 text-on-panel-2" aria-hidden />
        </button>
      )}
    >
      {(close) => (
        <div className="max-h-[min(620px,calc(100dvh-80px))] overflow-y-auto p-2">
          <p className="px-2.5 pb-2 pt-1.5 text-sm text-ink-2">Every account shares the same data, so changes show up on the other side at once.</p>
          {groups(db, all).map((g) => g.list.length > 0 && (
            <div key={g.title} role="group" aria-label={g.title}>
              <h3 className="px-2.5 pb-1 pt-2.5 font-sans text-xs font-semibold text-ink-3">{g.title}</h3>
              {g.list.map((a) => {
                const count = a.role === 'trainer' || a.role === 'nutritionist' ? requestsFor(db, a.id).length : 0;
                return (
                  <button
                    key={a.id} type="button" data-account={a.id} onClick={() => { close(); switchTo(a.id); }}
                    className={cx('flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-sunken', me?.id === a.id && 'bg-sunken')}
                  >
                    <Avatar person={a} size={36} />
                    <span className="flex-1">
                      <span className="block truncate text-[15px] font-semibold leading-tight">{a.name}</span>
                      <span className="block truncate text-xs text-ink-2">{a.role === 'individual' ? `${a.persona ?? a.jobTitle}, ${a.city}` : a.role === 'admin' ? 'Approvals and platform activity' : a.headline}</span>
                    </span>
                    {count > 0 && <span className="shrink-0 rounded-md bg-brand-soft px-1.5 text-xs font-semibold text-brand-text">{count} new</span>}
                    {me?.id === a.id && <Check size={17} className="shrink-0 text-brand-text" aria-hidden />}
                  </button>
                );
              })}
            </div>
          ))}
          <div className="mt-2 flex gap-2 border-t border-line pt-2">
            <button type="button" onClick={() => setAll((v) => !v)} className="h-10 flex-1 rounded-xl text-sm font-semibold text-ink-2 hover:bg-sunken hover:text-ink">{all ? 'Show main accounts' : 'Show every account'}</button>
            <button type="button" onClick={() => { close(); signOut(); go('home'); }} className="h-10 flex-1 rounded-xl text-sm font-semibold text-ink-2 hover:bg-sunken hover:text-ink">Public website</button>
          </div>
        </div>
      )}
    </Popover>
  );
}

export function DemoBar() {
  const { dark, toggle } = useTheme();
  const [asking, setAsking] = useState(false);
  const claude = { '--claude-color': 'var(--on-panel)', '--claude-background': 'transparent', '--claude-height': '36px', '--claude-font-family': 'var(--font-sans)' } as React.CSSProperties;
  const tool = 'flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-on-panel-2 transition hover:bg-panel-2 hover:text-on-panel';
  return (
    <div className="sticky top-0 z-40 bg-panel text-on-panel dark:border-b dark:border-line">
      <div className="mx-auto flex h-12 max-w-[1560px] items-center gap-2 px-3 sm:px-4">
        <ArrowLeftRight size={16} className="hidden shrink-0 text-on-panel-2 sm:block" aria-hidden />
        <span className="hidden text-sm text-on-panel-2 sm:inline">Viewing as</span>
        <Switcher />
        <span className="ml-auto hidden text-sm text-on-panel-2 lg:inline">Demo with fictional people, reviews and prices</span>
        <div className="ml-auto flex items-center lg:ml-2">
          <button type="button" onClick={toggle} className={tool} aria-label={dark ? 'Use light theme' : 'Use dark theme'} title={dark ? 'Use light theme' : 'Use dark theme'}>
            {dark ? <Sun size={17} aria-hidden /> : <Moon size={17} aria-hidden />}
          </button>
          <button type="button" onClick={() => setAsking(true)} className={tool} aria-label="Reset demo" title="Reset demo">
            <RotateCcw size={16} aria-hidden /><span className="hidden sm:inline">Reset demo</span>
          </button>
          <claude-comment style={claude} />
          <claude-share style={claude} />
        </div>
      </div>
      {asking && (
        <Confirm title="Reset the demo?" confirm="Reset demo" danger onClose={() => setAsking(false)} onConfirm={() => { resetDemo(); go('home'); toast('Demo restored to its starting point'); }}>
          Every change you made in this browser is removed, including new accounts, requests and plans. The original demo data comes back.
        </Confirm>
      )}
    </div>
  );
}
