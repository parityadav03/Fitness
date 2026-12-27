/** Write or change a client's meal plan, with totals, cost and allergy checks as you go. */
import { ArrowLeft, Check, CircleCheckBig, LayoutTemplate, Plus, ShoppingBasket, Trash2, TriangleAlert, Undo2, UserX, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { switchTo } from '../../app/DemoBar';
import { go } from '../../app/router';
import { MEAL_TEMPLATES } from '../../data/templates';
import type { ClientView } from '../../domain/access';
import { foodIn } from '../../domain/calendar';
import { ownMealPlan, viewOf } from '../../domain/clients';
import { aimLabel } from '../../domain/match';
import { allergenLabel, checkPlan, costOf, dailyTarget, dietLabel, formatQty, groceryList, SLOTS, slotLabel, sumItems, targetFor } from '../../domain/nutrition';
import { addDays, listWeekdays, today, WEEKDAYS_SHORT } from '../../domain/time';
import type { Food, Macros, MealDay, MealItem, MealSlot, Person, PlanMeal } from '../../domain/types';
import { archivePlan, saveMealPlan } from '../../store/actions/plans';
import { toast, useDb, usePro } from '../../store/store';
import { Button, Card, cx, Empty, IconButton, LinkButton, Meter, Notice, PageHead, plural, rupees, thousands } from '../../ui/basics';
import { Stepper, TextArea, TextField, WeekdayPicker } from '../../ui/forms';
import { Confirm, Dialog } from '../../ui/overlays';
import { FoodPicker, VegMark } from '../nutrition/Foods';
import { emptyMealDay, emptyMeals, mealsFromPlan, mealsFromTemplate, useMealDraft, type MealDraft } from './drafts';

/** A sensible first target: the saved assessment, then shared measurements, then a round number. */
function startingTarget(view: ClientView): Macros {
  const { basics, body, connection } = view;
  const person = { ...basics, ...body } as Person;
  if (connection.assessment) return targetFor(connection.assessment.kcal, { weightKg: body?.weightKg ?? 65, aims: basics.aims });
  return body ? dailyTarget(person) : targetFor(1800, { weightKg: 65, aims: basics.aims });
}

export function MealBuilder({ userId }: { userId: string }) {
  const pro = usePro();
  const db = useDb();
  const view = useMemo(() => viewOf(db, pro.id, userId), [db, pro.id, userId]);
  if (!view || pro.role !== 'nutritionist') {
    return <Empty icon={UserX} title="You cannot write this plan" action={<LinkButton to="clients">See my clients</LinkButton>}>Meal plans are written by a nutritionist for a connected client.</Empty>;
  }
  return <Builder userId={userId} view={view} />;
}

type Picking = { slot: MealSlot; alternative?: number };

function Builder({ userId, view }: { userId: string; view: ClientView }) {
  const pro = usePro();
  const db = useDb();
  const food = foodIn(db);
  const current = ownMealPlan(db, pro.id, userId);
  const saved = useMemo(() => (current ? mealsFromPlan(current) : emptyMeals(startingTarget(view))), [current, view.connection.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [draft, setDraft, clear] = useMealDraft(pro.id, userId, saved);
  const [at, setAt] = useState(0);
  const [picking, setPicking] = useState<Picking | null>(null);
  const [dialog, setDialog] = useState<'template' | 'discard' | 'archive' | 'groceries' | null>(null);
  const [tried, setTried] = useState(false);

  const name = view.basics.name.split(' ')[0];
  const day = draft.days[Math.min(at, draft.days.length - 1)];
  const changed = JSON.stringify(draft) !== JSON.stringify(saved);
  const needs = { diet: view.diet?.diet, allergies: view.diet?.allergies, foodBudget: view.diet?.foodBudget };
  const issues = checkPlan(draft.days, draft.target, needs, food);
  const stops = issues.filter((i) => i.level === 'stop');
  const total = sumItems(day.meals.flatMap((m) => m.items), food);
  const cost = costOf(day.meals.flatMap((m) => m.items), food);

  const patch = (p: Partial<MealDraft>) => setDraft((d) => ({ ...d, ...p }));
  const setDay = (change: (d: MealDay) => MealDay) => patch({ days: draft.days.map((d) => (d.id === day.id ? change(d) : d)) });
  const setMeal = (slot: MealSlot, change: (m: PlanMeal) => PlanMeal) => setDay((d) => ({ ...d, meals: d.meals.map((m) => (m.slot === slot ? change(m) : m)) }));

  /** A weekday belongs to one menu, so choosing it here takes it from the others. */
  const setWeekdays = (weekdays: number[]) => patch({ days: draft.days.map((d) => (d.id === day.id ? { ...d, weekdays } : { ...d, weekdays: d.weekdays.filter((w) => !weekdays.includes(w)) })) });
  const addMenu = () => {
    patch({ days: [...draft.days, emptyMealDay(`Menu ${draft.days.length + 1}`, [])] });
    setAt(draft.days.length);
  };

  const add = (f: Food, qty: number) => {
    if (!picking) return;
    const put = (items: MealItem[]) => (items.some((i) => i.foodId === f.id) ? items.map((i) => (i.foodId === f.id ? { ...i, qty: i.qty + qty } : i)) : [...items, { foodId: f.id, qty }]);
    setMeal(picking.slot, (m) => (picking.alternative === undefined ? { ...m, items: put(m.items) } : { ...m, alternatives: m.alternatives.map((a, i) => (i === picking.alternative ? put(a) : a)) }));
  };

  const problem = draft.name.trim().length < 3 ? 'Give the plan a name' : !draft.days.some((d) => d.weekdays.length && d.meals.some((m) => m.items.length)) ? 'Add at least one meal' : stops[0]?.text;
  const save = () => {
    setTried(true);
    if (problem) return toast(problem, { tone: 'warn' });
    const days = draft.days.filter((d) => d.weekdays.length).map((d) => ({ ...d, meals: d.meals.map((m) => ({ ...m, alternatives: m.alternatives.filter((a) => a.length) })) }));
    saveMealPlan({ ...draft, name: draft.name.trim(), note: draft.note.trim(), days, userId, proId: pro.id });
    clear();
    go(`client-${userId}`);
    toast(current && draft.id ? `Plan updated in ${name}’s schedule` : `Plan assigned to ${view.basics.name}`, { action: { label: `See it as ${name}`, run: () => switchTo(userId, 'nutrition') } });
  };

  return (
    <div>
      <a href={`#client-${userId}`} className="mb-3 inline-flex h-10 items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink"><ArrowLeft size={17} aria-hidden />{view.basics.name}</a>
      <PageHead title={current ? 'Edit meal plan' : 'New meal plan'} action={<>{changed && <Button variant="ghost" icon={Undo2} onClick={() => setDialog('discard')}>Discard changes</Button>}<Button variant="outline" icon={LayoutTemplate} onClick={() => setDialog('template')}>Use a template</Button><Button variant="accent" icon={Check} disabled={!changed && Boolean(current)} onClick={save}>{current && draft.id ? 'Save and update' : 'Assign plan'}</Button></>}>
        {current && draft.id ? `${name} sees changes as soon as you save.` : current ? `Assigning this replaces ${current.name}.` : `Meals go straight into ${name}’s schedule.`}
      </PageHead>
      {tried && problem && <Notice tone="warn" icon={TriangleAlert} className="mb-5">{problem}</Notice>}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="grid gap-5">
          <Card>
            <div className="grid gap-4 sm:grid-cols-[1fr_170px]">
              <TextField id="mp-name" label="Plan name" value={draft.name} maxLength={50} placeholder="Office-week vegetarian" error={tried && draft.name.trim().length < 3 ? 'Give the plan a name' : undefined} onChange={(e) => patch({ name: e.target.value })} />
              <TextField id="mp-start" type="date" label="Starts" value={draft.startDate} onChange={(e) => e.target.value && patch({ startDate: e.target.value })} />
            </div>
            <TextArea id="mp-note" className="mt-4" label={`Note for ${name}`} optional rows={2} maxLength={300} value={draft.note} placeholder="When to eat, what to do on travel days" onChange={(e) => patch({ note: e.target.value })} />
          </Card>

          <Card>
            <div className="mb-5 flex flex-wrap items-center gap-2" role="tablist" aria-label="Menus">
              {draft.days.map((d, i) => <button key={d.id} type="button" role="tab" aria-selected={d.id === day.id} onClick={() => setAt(i)} className={cx('min-h-12 rounded-xl border px-3.5 py-1.5 text-left leading-tight transition', d.id === day.id ? 'border-ink ring-1 ring-ink' : 'border-line-2 hover:border-ink-3')}><span className="block text-[15px] font-semibold">{d.label || 'Untitled'}</span><span className="text-xs text-ink-2">{d.weekdays.length ? listWeekdays(d.weekdays) : 'No days yet'}</span></button>)}
              {draft.days.length < 7 && <Button variant="ghost" size="sm" icon={Plus} onClick={addMenu}>Another menu</Button>}
            </div>
            <div className="grid gap-4 border-b border-line pb-5 sm:grid-cols-[220px_1fr_auto] sm:items-end">
              <TextField id="mp-label" label="Menu name" value={day.label} maxLength={30} onChange={(e) => setDay((d) => ({ ...d, label: e.target.value }))} />
              <div><p className="mb-1.5 text-sm font-semibold">Served on</p><WeekdayPicker value={day.weekdays} onChange={setWeekdays} /></div>
              {draft.days.length > 1 && <IconButton icon={Trash2} size={18} label={`Remove ${day.label}`} onClick={() => { patch({ days: draft.days.filter((d) => d.id !== day.id) }); setAt(0); }} />}
            </div>
            <div className="divide-y divide-line">
              {SLOTS.map((s) => {
                const meal = day.meals.find((m) => m.slot === s.id) ?? { slot: s.id, items: [], alternatives: [] };
                return <Meal key={s.id} meal={meal} food={food} avoid={needs.allergies} onPick={(alternative) => setPicking({ slot: s.id, alternative })} onChange={(m) => setMeal(s.id, () => m)} />;
              })}
            </div>
          </Card>
        </div>

        <div className="grid gap-5 lg:sticky lg:top-32">
          <Card title={day.label || 'This menu'} hint={`${rupees(cost)} a day${needs.foodBudget ? ` of ${rupees(needs.foodBudget)}` : ''} to cook at home`}>
            <Totals total={total} target={draft.target} />
            <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4"><span className="text-sm"><span className="block font-semibold">Daily target</span><span className="text-ink-2">Macros follow the energy</span></span><Stepper label="daily energy target" value={draft.target.kcal} min={1200} max={4500} step={50} format={thousands} onChange={(kcal) => patch({ target: targetFor(kcal, { weightKg: view.body?.weightKg ?? 65, aims: view.basics.aims }) })} /></div>
          </Card>
          <Card title="Checks">
            {!view.diet && <p className="mb-3 flex items-start gap-2 text-sm text-warn"><TriangleAlert size={17} className="mt-px shrink-0" aria-hidden />{name} has not shared diet and allergies, so nothing can be checked against them. Ask before you assign.</p>}
            {issues.length ? <ul className="grid gap-2.5 text-sm">{issues.slice(0, 7).map((i) => <li key={i.text} className={cx('flex items-start gap-2', i.level === 'stop' ? 'font-semibold text-bad' : 'text-ink-2')}><TriangleAlert size={17} className="mt-px shrink-0" aria-hidden />{i.text}</li>)}</ul> : <p className="flex items-center gap-2 text-good"><CircleCheckBig size={18} aria-hidden />{view.diet ? 'Fits the diet, allergies, budget and target.' : 'Close to the energy target.'}</p>}
            {stops.length > 0 && <p className="mt-3 text-sm text-ink-2">Items in red have to be changed before you can assign the plan.</p>}
          </Card>
          <Card title={name}>
            <dl className="grid gap-2 text-[15px]">
              {([['Goals', view.basics.aims.map(aimLabel).join(', ')], ['Eats', view.diet ? dietLabel(view.diet.diet) : 'Not shared'], ['Avoids', view.diet ? view.diet.allergies.map(allergenLabel).join(', ') || 'Nothing listed' : 'Not shared']] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="shrink-0 text-ink-2">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}
            </dl>
            {view.team?.workoutPlan && <p className="mt-3 border-t border-line pt-3 text-sm text-ink-2">Trains on {view.team.workoutPlan.days.map((d) => WEEKDAYS_SHORT[d.weekday]).join(', ')} with {view.team.pros.find((p) => p.kind === 'trainer')?.name}.</p>}
          </Card>
          <div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" icon={ShoppingBasket} onClick={() => setDialog('groceries')}>Week’s groceries</Button>{current && <Button variant="ghost" size="sm" icon={Trash2} className="text-ink-2" onClick={() => setDialog('archive')}>End this plan</Button>}</div>
        </div>
      </div>

      {picking && <FoodPicker title={picking.alternative === undefined ? `Add to ${slotLabel(picking.slot).toLowerCase()}` : `Another choice for ${slotLabel(picking.slot).toLowerCase()}`} slot={picking.slot} limits={{ diet: needs.diet, avoid: needs.allergies }} onPick={add} onClose={() => setPicking(null)} />}
      {dialog === 'template' && (
        <Dialog wide title="Use a template" hint="It replaces the menus in the builder. The target comes with it." onClose={() => setDialog(null)}>
          <ul className="grid gap-3 sm:grid-cols-2">{MEAL_TEMPLATES.map((t) => {
            const bad = checkPlan(mealsFromTemplate(t.id).days, t.target, needs, food).filter((i) => i.level === 'stop').length;
            return <li key={t.id}><button type="button" onClick={() => { setDraft({ ...mealsFromTemplate(t.id), id: draft.id, note: draft.note }); setAt(0); setDialog(null); toast(`${t.name} loaded`); }} className="h-full w-full rounded-2xl border border-line-2 p-4 text-left transition hover:border-ink-3 hover:bg-sunken"><span className="block font-semibold">{t.name}</span><span className="mt-0.5 block text-sm text-ink-2">{t.summary}</span><span className={cx('mt-2 block text-sm font-semibold', bad ? 'text-warn' : 'text-good')}>{view.diet ? (bad ? `${plural(bad, 'dish', 'dishes')} to change for ${name}` : `Suits ${name}`) : `${t.target.protein} g protein`}</span></button></li>;
          })}</ul>
        </Dialog>
      )}
      {dialog === 'groceries' && <Groceries draft={draft} onClose={() => setDialog(null)} />}
      {dialog === 'discard' && <Confirm title="Discard your changes?" confirm="Discard changes" danger onClose={() => setDialog(null)} onConfirm={() => { clear(); setAt(0); setTried(false); }}>{current ? `The plan goes back to version ${current.version}.` : 'The draft is removed.'}</Confirm>}
      {dialog === 'archive' && current && <Confirm title={`End ${current.name}?`} confirm="End plan" danger onClose={() => setDialog(null)} onConfirm={() => { archivePlan('meal', current.id, pro.id); clear(); go(`client-${userId}`); toast('Plan ended'); }}>Its meals leave {name}’s schedule. The food log stays.</Confirm>}
    </div>
  );
}

function Totals({ total, target }: { total: Macros; target: Macros }) {
  const rows = [['Protein', total.protein, target.protein], ['Carbohydrate', total.carbs, target.carbs], ['Fat', total.fat, target.fat]] as const;
  const off = Math.round(total.kcal - target.kcal);
  return (
    <>
      <p><span className="text-[34px] font-semibold leading-none tracking-tight">{thousands(total.kcal)}</span> <span className="text-ink-2">of {thousands(target.kcal)} kcal</span></p>
      <Meter className="mt-3 h-2.5!" tone="meal" value={total.kcal / target.kcal} label="Energy in this menu" />
      <p className="mt-1.5 text-sm text-ink-2">{Math.abs(off) <= target.kcal * 0.05 ? 'On target' : off > 0 ? `${thousands(off)} kcal over` : `${thousands(-off)} kcal to go`}</p>
      <ul className="mt-4 grid gap-3 text-sm">{rows.map(([label, now, goal]) => <li key={label}><p className="mb-1 flex justify-between"><span>{label}</span><span className="num text-ink-2">{Math.round(now)} of {goal} g</span></p><Meter tone="meal" value={now / goal} label={label} /></li>)}</ul>
    </>
  );
}

function Meal({ meal, food, avoid = [], onPick, onChange }: { meal: PlanMeal; food: (id: string) => Food | undefined; avoid?: string[]; onPick: (alternative?: number) => void; onChange: (m: PlanMeal) => void }) {
  const label = slotLabel(meal.slot);
  const kcal = sumItems(meal.items, food).kcal;
  const list = (items: MealItem[], set: (items: MealItem[]) => void) => (
    <ul className="grid gap-2">
      {items.map((i) => {
        const f = food(i.foodId);
        const clash = f?.allergens.some((a) => avoid.includes(a));
        return f && (
          <li key={i.foodId} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <VegMark food={f} />
            <span className="min-w-[130px] flex-1 leading-tight"><span className={cx('block font-medium', clash && 'text-bad')}>{f.name}</span><span className="num text-sm text-ink-2">{f.serving}, {Math.round(f.kcal * i.qty)} kcal</span></span>
            <Stepper label={`servings of ${f.name}`} value={i.qty} min={0.5} max={8} step={0.5} onChange={(qty) => set(items.map((x) => (x.foodId === i.foodId ? { ...x, qty } : x)))} />
            <IconButton icon={X} size={17} label={`Remove ${f.name}`} onClick={() => set(items.filter((x) => x.foodId !== i.foodId))} />
          </li>
        );
      })}
    </ul>
  );
  return (
    <section className="py-5 last:pb-0" data-meal={meal.slot}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="text-[18px]">{label}{kcal > 0 && <span className="num ml-2 font-sans text-sm font-normal text-ink-2">{Math.round(kcal)} kcal</span>}</h3><Button size="sm" variant="outline" icon={Plus} onClick={() => onPick()}>Add food</Button></div>
      {meal.items.length ? list(meal.items, (items) => onChange({ ...meal, items })) : <p className="text-ink-2">Nothing planned.</p>}
      {meal.alternatives.map((a, i) => (
        <div key={i} className="mt-3 rounded-xl bg-canvas p-3">
          <div className="mb-2 flex items-center justify-between gap-2"><p className="text-sm font-semibold">Or instead <span className="num font-normal text-ink-2">{Math.round(sumItems(a, food).kcal)} kcal</span></p><span className="flex"><Button size="sm" variant="ghost" icon={Plus} onClick={() => onPick(i)}>Add</Button><IconButton icon={Trash2} size={16} label={`Remove choice ${i + 1} for ${label.toLowerCase()}`} className="size-9!" onClick={() => onChange({ ...meal, alternatives: meal.alternatives.filter((_, j) => j !== i) })} /></span></div>
          {a.length ? list(a, (items) => onChange({ ...meal, alternatives: meal.alternatives.map((x, j) => (j === i ? items : x)) })) : <p className="text-sm text-ink-2">Add foods for this choice.</p>}
        </div>
      ))}
      {meal.items.length > 0 && meal.alternatives.length < 3 && !meal.alternatives.some((a) => !a.length) && <Button size="sm" variant="ghost" className="-ml-2 mt-2" icon={Plus} onClick={() => { onChange({ ...meal, alternatives: [...meal.alternatives, []] }); onPick(meal.alternatives.length); }}>Offer another choice</Button>}
    </section>
  );
}

function Groceries({ draft, onClose }: { draft: MealDraft; onClose: () => void }) {
  const food = foodIn(useDb());
  const dates = Array.from({ length: 7 }, (_, i) => addDays(today(), i));
  const plan = { ...draft, startDate: dates[0], id: '', userId: '', proId: '', status: 'active' as const, version: 0, createdAt: 0, updatedAt: 0 };
  const lines = groceryList(plan, dates, food);
  const cost = draft.days.reduce((n, d) => n + costOf(d.meals.flatMap((m) => m.items), food) * d.weekdays.length, 0);
  return (
    <Dialog title="Groceries for one week" hint={`${plural(lines.length, 'item')}, about ${rupees(cost)} for one person`} onClose={onClose}>
      {lines.length ? <div className="grid gap-5">{[...new Set(lines.map((l) => l.aisle))].sort().map((a) => <div key={a}><h3 className="mb-1.5 font-sans text-sm font-semibold">{a}</h3><ul className="grid grid-cols-2 gap-x-8 gap-y-1 text-[15px]">{lines.filter((l) => l.aisle === a).map((l) => <li key={l.name + l.unit} className="flex justify-between gap-3"><span>{l.name}</span><span className="num shrink-0 text-ink-2">{formatQty(l)}</span></li>)}</ul></div>)}</div> : <p className="text-ink-2">Add meals first.</p>}
    </Dialog>
  );
}
