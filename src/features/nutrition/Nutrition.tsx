/** Meals, food log, plan, groceries and foods for the individual. */
import { ArrowLeftRight, Check, ChevronLeft, ChevronRight, ClipboardCopy, GlassWater, Minus, Plus, RotateCcw, ShoppingBasket, Trash2, UserSearch, Utensils } from 'lucide-react';
import { useMemo, useState } from 'react';
import { go } from '../../app/router';
import { useNow } from '../../app/useNow';
import { Avatar } from '../../art/Portrait';
import { dayStats, summaryFor, targetsFor } from '../../domain/analytics';
import { activeMealPlan, dayPlan, foodIn } from '../../domain/calendar';
import { chosenItems, describeItems, formatQty, groceryList, mealDay, SLOTS, slotLabel, sumItems, sumLogs } from '../../domain/nutrition';
import { addDays, ago, agoIn, clock, formatDate, listWeekdays, onDay, relativeDay } from '../../domain/time';
import type { DateKey, MealSlot } from '../../domain/types';
import { addWater, chooseAlternative, logFood, myFoods, removeFoodLog, setDone, setFoodQty } from '../../store/actions/daily';
import { toast, useDb, useMe } from '../../store/store';
import { Badge, Button, Card, cx, Empty, IconButton, LinkButton, Meter, PageHead, plural, Segmented, Tabs, thousands } from '../../ui/basics';
import { RadioCards, Stepper } from '../../ui/forms';
import { Dialog } from '../../ui/overlays';
import { CustomFoodDialog, FoodBrowser, FoodDialog, FoodPicker, VegMark } from './Foods';

type Tab = 'log' | 'plan' | 'groceries' | 'foods';

export function Nutrition({ food }: { food?: string }) {
  const [tab, setTab] = useState<Tab>(food ? 'foods' : 'log');
  return (
    <div>
      <PageHead title="Nutrition" />
      <Tabs label="Nutrition" value={tab} onChange={setTab} options={[{ id: 'log', label: 'Food log' }, { id: 'plan', label: 'Meal plan' }, { id: 'groceries', label: 'Groceries' }, { id: 'foods', label: 'Foods' }]} />
      {tab === 'log' && <LogTab />}
      {tab === 'plan' && <PlanTab />}
      {tab === 'groceries' && <Groceries />}
      {tab === 'foods' && <FoodsTab open={food} />}
    </div>
  );
}

const NoPlan = ({ what }: { what: string }) => (
  <Empty icon={Utensils} title="No meal plan yet" action={<LinkButton to="professionals" icon={UserSearch}>Find a nutritionist</LinkButton>}>{what}</Empty>
);

/* ---------- food log ---------- */

function LogTab() {
  const me = useMe();
  const db = useDb();
  const now = useNow();
  const [date, setDate] = useState<DateKey>(now.date);
  const [picking, setPicking] = useState<MealSlot | null>(null);
  const [creating, setCreating] = useState<MealSlot | null>(null);
  const [swapping, setSwapping] = useState<MealSlot | null>(null);
  const food = foodIn(db);
  const plan = activeMealPlan(db, me.id);
  const day = plan && mealDay(plan, date);
  const { blocks, unplaced } = dayPlan(db, me.id, date);
  const own = useMemo(() => myFoods(db, me.id), [db, me.id]);
  const swapMeal = swapping && day?.meals.find((m) => m.slot === swapping);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
      <div>
        <div className="mb-4 flex items-center gap-1">
          <IconButton icon={ChevronLeft} label="Previous day" onClick={() => setDate(addDays(date, -1))} className="border border-line-2 bg-surface" />
          <IconButton icon={ChevronRight} label="Next day" disabled={date >= now.date} onClick={() => setDate(addDays(date, 1))} className="border border-line-2 bg-surface" />
          <h2 className="ml-2 text-[20px]">{relativeDay(date)}</h2>
        </div>
        <div className="grid gap-4">
          {SLOTS.map(({ id, label }) => {
            const meal = day?.meals.find((m) => m.slot === id);
            const swap = db.swaps[me.id]?.[date]?.[id];
            const planned = meal ? chosenItems(meal, swap) : [];
            const logs = db.foodLogs.filter((l) => l.userId === me.id && l.date === date && l.slot === id);
            const block = [...blocks, ...unplaced].find((b) => b.id === `meal:${id}`);
            const followed = logs.some((l) => l.fromPlan);
            const total = sumLogs(logs, food);
            return (
              <section key={id} className="rounded-2xl border border-line bg-surface p-4 sm:p-5" data-slot={id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[19px]">{label} <span className="num ml-1 font-sans text-sm font-normal text-ink-2">{block && block.state !== 'skipped' ? clock(block.start) : ''}</span></h3>
                  <div className="flex items-center gap-2">{logs.length > 0 && <span className="num text-sm text-ink-2">{Math.round(total.kcal)} kcal, {Math.round(total.protein)} g protein</span>}<Button size="sm" variant="outline" icon={Plus} onClick={() => setPicking(id)}>Add food</Button></div>
                </div>

                {planned.length > 0 && !followed && block && (
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-meal-soft p-3.5">
                    <div className="min-w-[200px] flex-1"><p className="text-sm font-semibold text-meal-ink">{swap === undefined ? 'Planned' : 'Planned, your choice'}</p><p className="text-[15px]">{describeItems(planned, food)}</p><p className="num text-sm text-ink-2">{Math.round(sumItems(planned, food).kcal)} kcal</p></div>
                    <div className="flex gap-2">
                      {meal!.alternatives.length > 0 && <Button size="sm" variant="outline" icon={ArrowLeftRight} onClick={() => setSwapping(id)}>Swap</Button>}
                      <Button size="sm" icon={Check} onClick={() => { setDone(me.id, date, block, true); toast(`${label} logged`); }}>Ate this</Button>
                    </div>
                  </div>
                )}

                {logs.length > 0 && (
                  <ul className="mt-3 divide-y divide-line border-t border-line">
                    {logs.map((l) => {
                      const f = food(l.foodId);
                      return f && (
                        <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                          <VegMark food={f} />
                          <span className="min-w-[130px] flex-1 leading-tight"><span className="block font-medium">{f.name}</span><span className="num text-sm text-ink-2">{Math.round(f.kcal * l.qty)} kcal, {f.serving}</span></span>
                          <Stepper label={`Servings of ${f.name}`} value={l.qty} min={0.5} max={12} step={0.5} onChange={(q) => setFoodQty(l.id, q)} />
                          <IconButton icon={Trash2} size={17} label={`Remove ${f.name}`} onClick={() => removeFoodLog(l.id)} />
                        </li>
                      );
                    })}
                  </ul>
                )}
                {followed && block && <Button size="sm" variant="ghost" icon={RotateCcw} className="-ml-2 mt-1" onClick={() => setDone(me.id, date, block, false)}>I did not eat the planned meal</Button>}
                {!logs.length && !planned.length && <p className="mt-2 text-ink-2">Nothing logged.</p>}
              </section>
            );
          })}
        </div>
      </div>
      <DaySummary date={date} />

      {picking && <FoodPicker title={`Add to ${slotLabel(picking).toLowerCase()}`} slot={picking} limits={{ diet: me.diet, avoid: me.allergies, own }} onClose={() => setPicking(null)} onCreate={() => { setCreating(picking); setPicking(null); }} onPick={(f, qty) => { logFood(me.id, date, picking, f.id, qty); toast(`${f.name} added`); }} />}
      {creating && <CustomFoodDialog userId={me.id} onClose={() => setCreating(null)} onSaved={(id) => logFood(me.id, date, creating, id, 1)} />}
      {swapping && swapMeal && (
        <Dialog title={`Swap ${slotLabel(swapping).toLowerCase()}`} hint={`Options from ${db.pros[plan!.proId]?.name}, ${onDay(date)} only`} onClose={() => setSwapping(null)} footer={<Button onClick={() => setSwapping(null)}>Done</Button>}>
          <RadioCards
            name="swap" columns={1} value={String(db.swaps[me.id]?.[date]?.[swapping] ?? 'plan')} onChange={(v) => chooseAlternative(me.id, date, swapping, v === 'plan' ? undefined : Number(v))}
            options={[{ id: 'plan', items: swapMeal.items }, ...swapMeal.alternatives.map((items, i) => ({ id: String(i), items }))].map(({ id, items }) => { const m = sumItems(items, food); return { id, label: describeItems(items, food), detail: `${Math.round(m.kcal)} kcal, ${Math.round(m.protein)} g protein` }; })}
          />
        </Dialog>
      )}
    </div>
  );
}

function DaySummary({ date }: { date: DateKey }) {
  const me = useMe();
  const db = useDb();
  const s = dayStats(db, me.id, date);
  const t = targetsFor(db, me.id);
  const week = summaryFor(db, me.id, 'week', date);
  const notes = db.feedback.filter((f) => f.userId === me.id && db.pros[f.proId]?.role === 'nutritionist').sort((a, b) => b.at - a.at).slice(0, 2);
  const row = (name: string, now: number, goal: number) => <li><div className="mb-1 flex justify-between text-sm"><span>{name}</span><span className="num text-ink-2">{Math.round(now)} of {goal} g</span></div><Meter value={now / goal} tone="meal" label={name} /></li>;
  return (
    <div className="grid gap-4 lg:sticky lg:top-32">
      <Card>
        <p><span className="text-[48px] font-semibold leading-none tracking-tight">{thousands(s.kcal)}</span> <span className="text-ink-2">of {thousands(t.macros.kcal)} kcal</span></p>
        <Meter className="mt-3 h-2.5!" value={s.kcal / t.macros.kcal} tone="meal" label="Calories" />
        <ul className="mt-5 grid gap-3">{row('Protein', s.protein, t.macros.protein)}{row('Carbohydrate', s.carbs, t.macros.carbs)}{row('Fat', s.fat, t.macros.fat)}</ul>
        <div className="mt-5 flex items-center gap-3 border-t border-line pt-4">
          <GlassWater size={21} className="text-train" aria-hidden /><span className="flex-1 leading-tight"><span className="block text-sm text-ink-2">Water</span><span className="num font-semibold">{(s.water / 1000).toFixed(2)} of {(t.water / 1000).toFixed(2)} L</span></span>
          <IconButton icon={Minus} size={17} label="Remove a glass" disabled={!s.water} className="border border-line-2" onClick={() => addWater(me.id, date, -250)} /><IconButton icon={Plus} size={17} label="Add a glass, 250 ml" className="border border-line-2" onClick={() => addWater(me.id, date, 250)} />
        </div>
      </Card>
      <Card title="Last seven days">
        <dl className="grid gap-2 text-[15px]">{([['Calories', `${thousands(week.kcal)} kcal a day`], ['Protein', `${Math.round(week.protein)} g a day`], ['Water', `${(week.water / 1000).toFixed(1)} L a day`]] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-ink-2">{k}</dt><dd className="num font-semibold">{v}</dd></div>)}</dl>
        <p className="mt-3 text-sm text-ink-2">{week.protein >= t.macros.protein * 0.9 ? 'Protein is close to target. Keep the same breakfasts.' : `About ${Math.round(t.macros.protein - week.protein)} g more protein a day would reach your target. Curd, dal or eggs with one meal is enough.`}</p>
        <Button size="sm" variant="outline" className="mt-3" onClick={() => go('progress')}>See charts</Button>
      </Card>
      {notes.length > 0 && <Card title="From your nutritionist"><ul className="grid gap-4">{notes.map((f) => <li key={f.id}><p className="text-[15px] leading-snug">{f.text}</p><p className="mt-0.5 text-sm text-ink-2">{ago(f.at)}</p></li>)}</ul></Card>}
      <p className="px-1 text-sm text-ink-2">Food values are approximate. Targets are general guidance, not medical advice.</p>
    </div>
  );
}

/* ---------- plan and groceries ---------- */

function PlanTab() {
  const me = useMe();
  const db = useDb();
  const plan = activeMealPlan(db, me.id);
  const food = foodIn(db);
  if (!plan) return <NoPlan what="A nutritionist can build one around your diet, allergies and budget. You can still log food without a plan." />;
  const pro = db.pros[plan.proId];
  return (
    <div className="grid gap-5">
      <Card>
        <div className="flex flex-wrap items-center gap-4">
          {pro && <Avatar person={pro} size={56} />}
          <div className="min-w-[220px] flex-1"><h2 className="text-[22px]">{plan.name}</h2><p className="text-ink-2">From {pro?.name}, updated {agoIn(plan.updatedAt)}</p></div>
          <p className="num text-[15px]"><strong>{thousands(plan.target.kcal)} kcal</strong>, {plan.target.protein} g protein a day</p>
        </div>
        {plan.note && <p className="mt-4 rounded-xl bg-meal-soft px-3.5 py-3 text-meal-ink">{plan.note}</p>}
      </Card>
      {plan.days.map((d) => (
        <Card key={d.id} title={d.label} hint={listWeekdays(d.weekdays)} action={<Badge>{Math.round(sumItems(d.meals.flatMap((m) => m.items), food).kcal)} kcal</Badge>}>
          <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
            {SLOTS.map(({ id, label }) => {
              const m = d.meals.find((x) => x.slot === id);
              return m && (
                <div key={id}><h3 className="font-sans text-sm font-semibold text-ink-2">{label}</h3><p className="mt-0.5 font-semibold">{describeItems(m.items, food)}</p>{m.alternatives.map((a, i) => <p key={i} className="mt-1 text-[15px] text-ink-2">or {describeItems(a, food)}</p>)}{m.note && <p className="mt-1 text-sm text-meal-ink">{m.note}</p>}</div>
              );
            })}
          </div>
        </Card>
      ))}
    </div>
  );
}

function Groceries() {
  const me = useMe();
  const db = useDb();
  const now = useNow();
  const [span, setSpan] = useState<'3' | '7'>('7');
  const [have, setHave] = useState<string[]>([]);
  const plan = activeMealPlan(db, me.id);
  const dates = useMemo(() => Array.from({ length: Number(span) }, (_, i) => addDays(now.date, i)), [span, now.date]);
  const lines = useMemo(() => (plan ? groceryList(plan, dates, foodIn(db), db.swaps[me.id]) : []), [plan, dates, db, me.id]);
  if (!plan) return <NoPlan what="Your grocery list is worked out from a meal plan." />;
  const aisles = [...new Set(lines.map((l) => l.aisle))].sort();
  const open = lines.filter((l) => !have.includes(l.name));
  const copy = async () => {
    const text = aisles.map((a) => `${a}\n${open.filter((l) => l.aisle === a).map((l) => `- ${l.name}, ${formatQty(l)}`).join('\n')}`).filter((x) => x.includes('- ')).join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      toast('List copied');
    } catch {
      toast('Copying is blocked here. Select the list and copy it by hand.', { tone: 'warn' });
    }
  };
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-[20px]">{formatDate(dates[0], 'short')} to {formatDate(dates[dates.length - 1], 'short')}</h2><p className="text-ink-2">{plural(open.length, 'item')} to buy for one person</p></div>
        <div className="flex flex-wrap gap-2"><Segmented label="Days" value={span} onChange={setSpan} options={[{ id: '3', label: '3 days' }, { id: '7', label: '7 days' }]} /><Button variant="outline" icon={ClipboardCopy} disabled={!open.length} onClick={copy}>Copy list</Button></div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {aisles.map((a) => (
          <Card key={a} title={a}>
            <ul className="-my-1 divide-y divide-line">
              {lines.filter((l) => l.aisle === a).map((l) => {
                const got = have.includes(l.name);
                return (
                  <li key={l.name + l.unit}><label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" checked={got} onChange={() => setHave((h) => (got ? h.filter((x) => x !== l.name) : [...h, l.name]))} className="size-5 accent-(--meal)" /><span className={cx('flex-1', got && 'text-ink-3 line-through')}>{l.name}</span><span className="num text-ink-2">{formatQty(l)}</span></label></li>
                );
              })}
            </ul>
          </Card>
        ))}
      </div>
      {!lines.length && <Empty icon={ShoppingBasket} title="Nothing to buy">No meals are planned for these days.</Empty>}
    </div>
  );
}

/* ---------- foods ---------- */

function FoodsTab({ open }: { open?: string }) {
  const me = useMe();
  const db = useDb();
  const now = useNow();
  const [creating, setCreating] = useState(false);
  const own = useMemo(() => myFoods(db, me.id), [db, me.id]);
  // A food can come from a link. Opened from the list, it leaves the filters as they are.
  const [shown, setShown] = useState(open ? foodIn(db)(open) : undefined);
  const close = () => (open ? go('nutrition') : setShown(undefined));
  return (
    <>
      <FoodBrowser limits={{ diet: me.diet, avoid: me.allergies, own }} onOpen={setShown} onCreate={() => setCreating(true)} />
      {shown && <FoodDialog food={shown} onClose={close} onLog={(slot, qty) => { logFood(me.id, now.date, slot, shown.id, qty); toast(`${shown.name} added to ${slotLabel(slot).toLowerCase()}`); close(); }} />}
      {creating && <CustomFoodDialog userId={me.id} onClose={() => setCreating(false)} />}
    </>
  );
}
