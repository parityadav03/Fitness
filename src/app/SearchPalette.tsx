/** Search across pages, people, exercises and foods. Opens with Ctrl K. */
import { CornerDownLeft, Dumbbell, FileText, SearchX, Utensils } from 'lucide-react';
import { useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Avatar } from '../art/Portrait';
import { EXERCISES } from '../data/exercises';
import { FOODS } from '../data/foods';
import { fromPrice, listed, matchesText } from '../domain/match';
import type { Account } from '../domain/types';
import { clientsOf } from '../store/actions/team';
import { myFoods } from '../store/actions/daily';
import { useDb } from '../store/store';
import { cx, Empty, rupees } from '../ui/basics';
import { SearchField } from '../ui/forms';
import { Dialog } from '../ui/overlays';
import { go } from './router';

interface Hit {
  key: string;
  group: string;
  title: string;
  detail: string;
  route: string;
  art: ReactNode;
}

const PAGES: Record<'individual' | 'pro' | 'admin', [string, string, string][]> = {
  individual: [
    ['today', 'Today', 'Overview, tasks, habits'], ['schedule', 'Schedule', 'Day, week and month, add a meeting'], ['workouts', 'Workouts', 'Plan, library, history, records'],
    ['nutrition', 'Nutrition', 'Meals, water, grocery list'], ['progress', 'Progress', 'Charts, weight, goals'], ['team', 'My team', 'Access and privacy, feedback'],
    ['professionals', 'Find professionals', 'Trainers and nutritionists'], ['profile', 'Profile', 'Routine, sleep, diet, allergies'],
  ],
  pro: [
    ['overview', 'Overview', 'Today at a glance'], ['requests', 'Requests', 'Accept or decline'], ['clients', 'Clients', 'Progress and plans'],
    ['library', 'Library', 'Templates, exercises, foods'], ['my-profile', 'My profile', 'Packages, availability, bio'],
  ],
  admin: [['admin', 'Overview', 'Live counts'], ['verification', 'Verification', 'Check documents'], ['members', 'Members', 'People and professionals'], ['activity', 'Activity', 'Audit log']],
};

const page = <span className="grid size-10 place-items-center rounded-xl bg-sunken text-ink-2"><FileText size={18} aria-hidden /></span>;

export function SearchPalette({ me, onClose }: { me: Account; onClose: () => void }) {
  const db = useDb();
  const [text, setText] = useState('');
  const [at, setAt] = useState(0);
  const side = me.role === 'individual' ? 'individual' : me.role === 'admin' ? 'admin' : 'pro';

  const hits = useMemo<Hit[]>(() => {
    const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const has = (...parts: string[]) => words.every((w) => parts.join(' ').toLowerCase().includes(w));
    const out: Hit[] = PAGES[side].filter(([, t, d]) => has(t, d)).map(([route, title, detail]) => ({ key: route, group: 'Pages', title, detail, route, art: page }));
    if (!words.length) return out;
    if (side === 'pro') {
      for (const c of clientsOf(db, me.id)) {
        const p = db.people[c.userId];
        if (has(p.name, p.jobTitle, p.city)) out.push({ key: p.id, group: 'Clients', title: p.name, detail: `${p.jobTitle}, ${p.city}`, route: `client-${p.id}`, art: <Avatar person={p} size={40} /> });
      }
      return out;
    }
    if (side === 'admin') {
      for (const a of [...Object.values(db.people), ...Object.values(db.pros)].filter((x) => has(x.name, x.email, x.city)).slice(0, 8)) {
        out.push({ key: a.id, group: 'Members', title: a.name, detail: `${a.email}, ${a.city}`, route: a.role === 'individual' ? 'members' : `pro-${a.id}`, art: <Avatar person={a} size={40} /> });
      }
      return out;
    }
    const pros = Object.values(db.pros).filter((p) => listed(p) && matchesText(p, text)).slice(0, 6);
    for (const p of pros) out.push({ key: p.id, group: 'Professionals', title: p.name, detail: `${p.headline}. From ${rupees(fromPrice(p))} a month`, route: `pro-${p.id}`, art: <Avatar person={p} size={40} /> });
    for (const e of EXERCISES.filter((x) => has(x.name, x.muscle, x.equipment)).slice(0, 5)) {
      out.push({ key: e.id, group: 'Exercises', title: e.name, detail: `${e.muscle}, ${e.equipment === 'none' ? 'no equipment' : e.equipment}`, route: `exercise-${e.id}`, art: <span className="grid size-10 place-items-center rounded-xl bg-train-soft text-train-ink"><Dumbbell size={18} aria-hidden /></span> });
    }
    for (const f of [...myFoods(db, me.id), ...FOODS].filter((x) => has(x.name)).slice(0, 5)) {
      out.push({ key: f.id, group: 'Foods', title: f.name, detail: `${f.serving}, ${Math.round(f.kcal)} kcal, ${f.protein} g protein`, route: `food-${f.id}`, art: <span className="grid size-10 place-items-center rounded-xl bg-meal-soft text-meal-ink"><Utensils size={18} aria-hidden /></span> });
    }
    return out;
  }, [db, me.id, side, text]);

  const open = (h: Hit | undefined) => {
    if (!h) return;
    onClose();
    go(h.route);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAt((i) => Math.min(hits.length - 1, i + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setAt((i) => Math.max(0, i - 1)); }
    if (e.key === 'Enter') { e.preventDefault(); open(hits[at]); }
  };

  return (
    <Dialog title="Search" onClose={onClose}>
      <div onKeyDown={onKey}>
        <SearchField autoFocus id="global-search" label="Search" placeholder={side === 'individual' ? 'Try “paneer”, “yoga” or “squat”' : 'Search'} value={text} onValue={(v) => { setText(v); setAt(0); }} />
        <div className="mt-3 min-h-[280px]">
          {hits.length === 0 && <Empty icon={SearchX} title="No matches">Try a shorter word, a food, an exercise or a city.</Empty>}
          {hits.map((h, i) => (
            <div key={h.group + h.key}>
              {hits[i - 1]?.group !== h.group && <h3 className="px-2 pb-1 pt-3 font-sans text-xs font-semibold text-ink-3">{h.group}</h3>}
              <button type="button" onClick={() => open(h)} onMouseMove={() => setAt(i)} className={cx('flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left', i === at && 'bg-sunken')}>
                {h.art}
                <span className="flex-1"><span className="block truncate font-semibold leading-tight">{h.title}</span><span className="block truncate text-sm text-ink-2">{h.detail}</span></span>
                {i === at && <CornerDownLeft size={16} className="shrink-0 text-ink-3" aria-hidden />}
              </button>
            </div>
          ))}
        </div>
      </div>
    </Dialog>
  );
}
