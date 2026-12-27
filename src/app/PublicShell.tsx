/** Header and footer of the public website. */
import { ArrowRight, Menu } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Avatar } from '../art/Portrait';
import { Logo } from '../art/scenes';
import { brand } from '../config/brand';
import type { Kind } from '../domain/types';
import { NO_FILTERS, type ProFilters } from '../domain/match';
import { useAccount, useStore } from '../store/store';
import { cx, IconButton, LinkButton, Soon } from '../ui/basics';
import { Dialog } from '../ui/overlays';
import { go, homeOf, useRoute } from './router';

const LINKS: [string, string][] = [
  ['professionals', 'Professionals'], ['how-it-works', 'How it works'], ['pricing', 'Pricing'], ['for-professionals', 'For professionals'], ['about', 'About'],
];

/** Open the marketplace with these filters and nothing else set. */
export function browse(filters: Partial<ProFilters> = {}) {
  useStore.setState({ filters: { ...NO_FILTERS, ...filters } });
  go('professionals');
}

function Header() {
  const route = useRoute();
  const me = useAccount();
  const [menu, setMenu] = useState(false);
  const [past, setPast] = useState(false);
  useEffect(() => setMenu(false), [route]);
  useEffect(() => {
    const onScroll = () => setPast(scrollY > 420);
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);
  // On the landing page the header belongs to the coloured scene until you scroll past it.
  const scene = route === 'home' && !past;

  const enter = me ? (
    <a href={`#${homeOf(me.role)}`} className={cx('flex h-11 items-center gap-2 rounded-xl pl-1.5 pr-3.5 text-[15px] font-semibold', scene ? 'bg-black/12' : 'bg-sunken')}>
      <Avatar person={me} size={32} />Open dashboard
    </a>
  ) : (
    <>
      <a href="#login" className={cx('hidden h-11 items-center rounded-xl px-4 text-[15px] font-semibold sm:flex', scene ? 'hover:bg-black/10' : 'hover:bg-sunken')}>Log in</a>
      <LinkButton to="register" className={scene ? 'bg-[#191715]! text-white! dark:bg-brand! dark:text-on-brand!' : ''}>Get started</LinkButton>
    </>
  );

  return (
    <header className={cx('sticky top-12 z-30 transition-colors duration-300', scene ? 'bg-sky text-sky-ink [--logo-top:var(--sky-4)]' : 'border-b border-line bg-surface/94 backdrop-blur-md')}>
      <div className="mx-auto flex h-[68px] max-w-[1240px] items-center gap-2 px-4 sm:px-6">
        <a href="#home" aria-label={`${brand.name} home`} className="mr-4"><Logo /></a>
        <nav aria-label="Main" className="hidden items-center lg:flex">
          {LINKS.map(([to, label]) => (
            <a key={to} href={`#${to}`} aria-current={route === to ? 'page' : undefined} className={cx('flex h-11 items-center rounded-xl px-3.5 text-[15px] font-medium', scene ? 'hover:bg-black/10' : route === to ? 'font-semibold text-ink' : 'text-ink-2 hover:bg-sunken hover:text-ink')}>{label}</a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          {enter}
          <IconButton icon={Menu} label="Menu" onClick={() => setMenu(true)} className={cx('lg:hidden', scene && 'text-sky-ink! hover:bg-black/10!')} />
        </div>
      </div>
      {menu && (
        <Dialog side title={<Logo />} onClose={() => setMenu(false)}>
          <nav className="grid gap-1 text-lg">
            {[['home', 'Home'], ...LINKS, ['contact', 'Contact']].map(([to, label]) => (
              <a key={to} href={`#${to}`} onClick={() => setMenu(false)} className="flex h-13 items-center justify-between rounded-xl px-3 font-semibold hover:bg-sunken">{label}<ArrowRight size={18} className="text-ink-3" aria-hidden /></a>
            ))}
          </nav>
          {!me && <div className="mt-6 grid grid-cols-2 gap-2"><LinkButton to="login" variant="outline">Log in</LinkButton><LinkButton to="register">Get started</LinkButton></div>}
        </Dialog>
      )}
    </header>
  );
}

function Footer() {
  const kind = (k: Kind, label: string) => <button type="button" onClick={() => browse({ kind: k })} className="text-left hover:text-on-panel hover:underline">{label}</button>;
  const link = (to: string, label: string) => <a href={`#${to}`} className="hover:text-on-panel hover:underline">{label}</a>;
  const soon = (label: string) => <span className="flex items-center gap-2">{label}<Soon className="border-white/25! text-on-panel-2!" /></span>;
  const groups: [string, ReactNode[]][] = [
    ['Find help', [kind('trainer', 'Fitness trainers'), kind('nutritionist', 'Nutritionists'), link('compare', 'Compare professionals'), link('services', 'Services')]],
    ['Product', [link('how-it-works', 'How it works'), link('pricing', 'Plans and pricing'), link('questions', 'Questions'), soon('Community'), soon('Articles')]],
    ['Professionals', [link('for-professionals', 'Work with us'), link('register-trainer', 'Join as a trainer'), link('register-nutritionist', 'Join as a nutritionist')]],
    ['Company', [link('about', 'About'), link('contact', 'Contact'), link('login', 'Log in'), link('register', 'Create an account')]],
  ];
  return (
    <footer className="bg-panel text-on-panel">
      <div className="mx-auto max-w-[1240px] px-4 py-14 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[1.3fr_3fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-[30ch] text-on-panel-2">{brand.tagline}.</p>
            <p className="mt-4 text-sm text-on-panel-2">{brand.city}, India<br />{brand.supportEmail}</p>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-9 sm:grid-cols-4">
            {groups.map(([title, items]) => (
              <div key={title}><h2 className="font-sans text-sm font-semibold">{title}</h2><ul className="mt-3 grid gap-2.5 text-[15px] text-on-panel-2">{items.map((item, i) => <li key={i}>{item}</li>)}</ul></div>
            ))}
          </div>
        </div>
        <p className="mt-12 max-w-[86ch] border-t border-white/12 pt-6 text-sm text-on-panel-2">
          This is a demonstration. Every person, review, certificate and price is fictional, and nothing you enter leaves your browser. Workout and food guidance is general information, not medical advice. If you have a health condition, talk to a doctor first.
        </p>
      </div>
    </footer>
  );
}

export function PublicShell({ children, flush }: { children: ReactNode; flush?: boolean }) {
  return (
    <div className="flex min-h-[calc(100dvh-48px)] flex-col">
      <Header />
      <main id="main" tabIndex={-1} className={cx('flex-1 outline-none', !flush && 'mx-auto w-full max-w-[1240px] px-4 pb-20 pt-8 sm:px-6 sm:pt-12')}>{children}</main>
      <Footer />
    </div>
  );
}
