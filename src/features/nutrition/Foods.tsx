/** Finding foods: the browser, the picker used for logging and plan building, and custom dishes. */
import { Check, ChevronRight, CookingPot, Leaf, Plus, SearchX } from 'lucide-react';
import { useMemo, useState } from 'react';
import { FOODS } from '../../data/foods';
import { ALLERGENS, allergenLabel, DIETS, formatQty, SLOTS } from '../../domain/nutrition';
import type { Allergen, Diet, Food, ID, MealSlot } from '../../domain/types';
import { addCustomFood } from '../../store/actions/daily';
import { toast } from '../../store/store';
import { Badge, Button, Chip, cx, Empty, plural } from '../../ui/basics';
import { ChipSelect, Group, NumberField, SearchField, Stepper, TextField } from '../../ui/forms';
import { Dialog } from '../../ui/overlays';

/** The square brown-bordered mark used on Indian packaging: green for vegetarian, red-brown otherwise. */
export function VegMark({ food }: { food: Pick<Food, 'diet'> }) {
  const veg = food.diet === 'vegan' || food.diet === 'milk';
  const label = veg ? 'Vegetarian' : food.diet === 'egg' ? 'Contains egg' : 'Non-vegetarian';
  return (
    <span title={label} role="img" aria-label={label} className={cx('grid size-4 shrink-0 place-items-center rounded-[3px] border-[1.5px]', veg ? 'border-meal' : 'border-[#a8452a]')}>
      <span className={cx('size-2 rounded-full', veg ? 'bg-meal' : 'bg-[#a8452a]')} />
    </span>
  );
}

const fits = (f: Food, diet: Diet | undefined) => !diet || DIETS.find((d) => d.id === diet)!.allows.includes(f.diet);

interface Limits { diet?: Diet; avoid?: Allergen[]; own?: Food[] }

function useFoodSearch({ diet, own = [] }: Limits, slot?: MealSlot) {
  const [text, setText] = useState('');
  const [meal, setMeal] = useState<MealSlot | ''>(slot ?? '');
  const [onlyMine, setOnlyMine] = useState(Boolean(diet));
  const [protein, setProtein] = useState(false);
  const found = useMemo(() => {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    return [...own, ...FOODS]
      .filter((f) => (!meal || f.ownerId || f.slots.includes(meal)) && (!onlyMine || fits(f, diet)) && (!protein || (f.protein * 4) / Math.max(1, f.kcal) >= 0.2) && words.every((w) => f.name.toLowerCase().includes(w)))
      .sort((a, b) => Number(Boolean(b.ownerId)) - Number(Boolean(a.ownerId)) || a.name.localeCompare(b.name));
  }, [text, meal, onlyMine, protein, diet, own]);
  const reset = () => { setText(''); setMeal(''); setOnlyMine(false); setProtein(false); };
  return { text, setText, meal, setMeal, onlyMine, setOnlyMine, protein, setProtein, found, reset };
}

function FoodFilters({ s, diet }: { s: ReturnType<typeof useFoodSearch>; diet?: Diet }) {
  return (
    <div className="no-bar -mx-1 flex gap-2 overflow-x-auto px-1 sm:flex-wrap">
      {SLOTS.map((x) => <Chip key={x.id} on={s.meal === x.id} onClick={() => s.setMeal(s.meal === x.id ? '' : x.id)}>{x.label}</Chip>)}
      {diet && <Chip on={s.onlyMine} onClick={() => s.setOnlyMine(!s.onlyMine)}><Leaf size={15} aria-hidden />{DIETS.find((d) => d.id === diet)!.label}</Chip>}
      <Chip on={s.protein} onClick={() => s.setProtein(!s.protein)}>High protein</Chip>
    </div>
  );
}

const macroLine = (f: Food, qty = 1) => `${Math.round(f.kcal * qty)} kcal, ${Math.round(f.protein * qty)} g protein`;

/** Warns about something this person is allergic to. */
const Contains = ({ list }: { list: Allergen[] }) => <span className="block text-sm font-semibold text-bad">Contains {list.map((a) => allergenLabel(a).toLowerCase()).join(', ')}</span>;

/* ---------- picker ---------- */

export function FoodPicker({ title, slot, limits = {}, onPick, onClose, onCreate, done = 'Done' }: {
  title: string; slot?: MealSlot; limits?: Limits; onPick: (food: Food, qty: number) => void; onClose: () => void; onCreate?: () => void; done?: string;
}) {
  const s = useFoodSearch(limits, slot);
  const [open, setOpen] = useState<ID | null>(null);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState<ID[]>([]);
  return (
    <Dialog title={title} onClose={onClose} footer={<>{onCreate && <Button variant="outline" icon={CookingPot} onClick={onCreate}>Add my own dish</Button>}<Button onClick={onClose}>{done}</Button></>}>
      <SearchField autoFocus id="food-search" label="Search foods" placeholder="Paneer, idli, dal" value={s.text} onValue={s.setText} />
      <div className="mt-3"><FoodFilters s={s} diet={limits.diet} /></div>
      <ul className="mt-3 min-h-[240px] divide-y divide-line">
        {s.found.slice(0, 40).map((f) => {
          const clash = f.allergens.filter((a) => limits.avoid?.includes(a));
          const on = open === f.id;
          return (
            <li key={f.id} className={cx('py-1', on && 'rounded-xl bg-canvas px-3 py-3')}>
              <button type="button" aria-expanded={on} onClick={() => { setOpen(on ? null : f.id); setQty(1); }} className="flex min-h-12 w-full items-center gap-3 text-left">
                <VegMark food={f} />
                <span className="flex-1 leading-tight"><span className="block font-semibold">{f.name}</span><span className="num text-sm text-ink-2">{f.serving}, {macroLine(f)}</span>{clash.length > 0 && <Contains list={clash} />}</span>
                {added.includes(f.id) ? <Check size={18} className="text-good" aria-label="Added" /> : !on && <Plus size={18} className="text-ink-3" aria-hidden />}
              </button>
              {on && (
                <div className="mt-2 flex flex-wrap items-center gap-3 pl-7">
                  <Stepper label="Servings" value={qty} min={0.5} max={10} step={0.5} onChange={setQty} />
                  <span className="num flex-1 text-sm text-ink-2">{macroLine(f, qty)}</span>
                  <Button size="sm" icon={Plus} onClick={() => { onPick(f, qty); setAdded((a) => [...a, f.id]); setOpen(null); }}>Add</Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {!s.found.length && <Empty icon={SearchX} title="No food matches" action={<Button variant="outline" onClick={s.reset}>Clear filters</Button>}>{onCreate ? 'Try another word, or add it as your own dish.' : 'Try another word or meal.'}</Empty>}
      {s.found.length > 40 && <p className="pt-3 text-sm text-ink-2">Showing 40 of {s.found.length}. Type to narrow it down.</p>}
    </Dialog>
  );
}

/* ---------- browser ---------- */

export function FoodBrowser({ limits = {}, onOpen, onCreate }: { limits?: Limits; onOpen: (f: Food) => void; onCreate?: () => void }) {
  const s = useFoodSearch(limits);
  return (
    <div>
      <div className="flex flex-wrap gap-2"><SearchField id="food-browse" className="min-w-[220px] flex-1" label="Search foods" placeholder="Paneer, idli, dal" value={s.text} onValue={s.setText} />{onCreate && <Button variant="outline" className="h-12" icon={CookingPot} onClick={onCreate}>Add my own dish</Button>}</div>
      <div className="mt-3"><FoodFilters s={s} diet={limits.diet} /></div>
      <p className="mt-4 text-sm text-ink-2" aria-live="polite">{plural(s.found.length, 'food')}, approximate values for one serving</p>
      {!s.found.length && <div className="mt-3"><Empty icon={SearchX} title="No food matches" action={<Button variant="outline" onClick={s.reset}>Clear filters</Button>} /></div>}
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {s.found.map((f) => {
          const clash = f.allergens.filter((a) => limits.avoid?.includes(a));
          return (
            <li key={f.id}>
              <button type="button" onClick={() => onOpen(f)} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-left transition hover:border-line-2">
                <VegMark food={f} />
                <span className="flex-1 leading-tight"><span className="block font-semibold">{f.name}</span><span className="num text-sm text-ink-2">{f.serving}, {macroLine(f)}</span>{clash.length > 0 && <Contains list={clash} />}</span>
                {f.ownerId && <Badge tone="own">Mine</Badge>}<ChevronRight size={17} className="text-ink-3" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function FoodDialog({ food: f, onClose, onLog }: { food: Food; onClose: () => void; onLog?: (slot: MealSlot, qty: number) => void }) {
  const [qty, setQty] = useState(1);
  const total = f.protein * 4 + f.carbs * 4 + f.fat * 9 || 1;
  const parts = [['Protein', f.protein, 4, 'bg-train'], ['Carbs', f.carbs, 4, 'bg-own'], ['Fat', f.fat, 9, 'bg-rest']] as const;
  return (
    <Dialog title={f.name} hint={f.serving} onClose={onClose}>
      <div className="grid gap-5">
        <div className="flex flex-wrap items-center gap-2"><VegMark food={f} />{f.allergens.length ? f.allergens.map((a) => <Badge key={a} tone="warn">{allergenLabel(a)}</Badge>) : <span className="text-sm text-ink-2">No common allergens</span>}{f.cost > 0 && <span className="ml-auto text-sm text-ink-2">About ₹{f.cost} at home</span>}</div>
        <div>
          <p><span className="text-[42px] font-semibold leading-none tracking-tight">{Math.round(f.kcal * qty)}</span> <span className="text-ink-2">kcal</span></p>
          <div className="mt-3 flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>{parts.map(([n, g, k, c]) => g > 0 && <span key={n} className={c} style={{ width: `${((g * k) / total) * 100}%` }} />)}</div>
          <ul className="mt-3 grid grid-cols-3 gap-2 text-sm">{parts.map(([n, g, , c]) => <li key={n} className="flex items-start gap-2"><span className={cx('mt-1.5 size-2.5 rounded-[3px]', c)} aria-hidden /><span><span className="block font-semibold">{Math.round(g * qty * 10) / 10} g</span><span className="text-ink-2">{n}</span></span></li>)}</ul>
        </div>
        {f.ingredients.length > 0 && <div><h3 className="font-sans text-sm font-semibold">For one serving</h3><p className="mt-1 text-ink-2">{f.ingredients.map((i) => `${i.name} ${formatQty(i)}`).join(', ')}</p></div>}
        {onLog && (
          <div className="border-t border-line pt-4">
            <div className="mb-3 flex items-center justify-between"><span className="font-semibold">Add to today</span><Stepper label="Servings" value={qty} min={0.5} max={10} step={0.5} onChange={setQty} /></div>
            <div className="grid grid-cols-2 gap-2">{SLOTS.map((s) => <Button key={s.id} variant="outline" onClick={() => onLog(s.id, qty)}>{s.label}</Button>)}</div>
          </div>
        )}
      </div>
    </Dialog>
  );
}

/* ---------- a dish of your own ---------- */

export function CustomFoodDialog({ userId, onClose, onSaved }: { userId: ID; onClose: () => void; onSaved?: (id: ID) => void }) {
  const [name, setName] = useState('');
  const [serving, setServing] = useState('1 bowl');
  const [n, setN] = useState<{ kcal?: number; protein?: number; carbs?: number; fat?: number; cost?: number }>({});
  const [diet, setDiet] = useState<Food['diet']>('vegan');
  const [allergens, setAllergens] = useState<Allergen[]>([]);
  const [tried, setTried] = useState(false);
  const fromMacros = Math.round((n.protein ?? 0) * 4 + (n.carbs ?? 0) * 4 + (n.fat ?? 0) * 9);
  const errors = {
    name: name.trim().length < 2 ? 'Give the dish a name' : undefined,
    kcal: !n.kcal || n.kcal < 1 || n.kcal > 3000 ? 'Enter 1 to 3,000 kcal' : undefined,
    macros: [n.protein, n.carbs, n.fat].some((x) => (x ?? 0) < 0 || (x ?? 0) > 400) ? 'Check the grams' : n.kcal && fromMacros > n.kcal * 1.35 ? `These grams add up to about ${fromMacros} kcal, more than you entered` : undefined,
  };
  const save = () => {
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    const id = addCustomFood(userId, { name: name.trim(), serving: serving.trim() || '1 serving', kcal: n.kcal!, protein: n.protein ?? 0, carbs: n.carbs ?? 0, fat: n.fat ?? 0, cost: n.cost ?? 0, diet, allergens, slots: ['breakfast', 'lunch', 'snack', 'dinner'] });
    toast(`${name.trim()} saved to your foods`);
    onSaved?.(id);
    onClose();
  };
  const num = (key: keyof typeof n, label: string, suffix: string) => <NumberField id={`cf-${key}`} label={label} suffix={suffix} value={n[key]} onValue={(v) => setN({ ...n, [key]: v })} error={tried && key === 'kcal' ? errors.kcal : undefined} />;
  return (
    <Dialog title="Add your own dish" hint="Values for one serving. Only you can see it." onClose={onClose} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button icon={Check} onClick={save}>Save dish</Button></>}>
      <div className="grid gap-4">
        <TextField id="cf-name" label="Name" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} error={tried ? errors.name : undefined} data-autofocus />
        <TextField id="cf-serving" label="Serving" value={serving} maxLength={30} onChange={(e) => setServing(e.target.value)} />
        <div className="grid grid-cols-2 gap-3">{num('kcal', 'Calories', 'kcal')}{num('protein', 'Protein', 'g')}{num('carbs', 'Carbohydrate', 'g')}{num('fat', 'Fat', 'g')}</div>
        {tried && errors.macros && <p role="alert" className="text-sm font-medium text-bad">{errors.macros}</p>}
        <Group label="Contains"><div className="flex flex-wrap gap-2">{([['vegan', 'Plants only'], ['milk', 'Milk'], ['egg', 'Egg'], ['meat', 'Meat or fish']] as const).map(([id, l]) => <Chip key={id} on={diet === id} onClick={() => setDiet(id)}>{l}</Chip>)}</div></Group>
        <Group label="Allergens" optional><ChipSelect options={ALLERGENS} value={allergens} onChange={setAllergens} /></Group>
      </div>
    </Dialog>
  );
}
