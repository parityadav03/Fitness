/**
 * Sample Indian foods with approximate values for a home-cooked serving.
 * Good enough to demonstrate tracking; a production build should use a
 * verified source such as the Indian Food Composition Tables.
 */
import type { Allergen, Food, MealSlot } from '../domain/types';

/** id | name | serving | kcal | protein | carbs | fat | diet | allergens | cost | meals | ingredients */
const TABLE = `
idli|Idli|2 pieces|140|4.5|29|0.6|vegan||18|b|Idli rice:35g, Urad dal:12g
sambar|Sambar|1 bowl|130|6|20|3|vegan||18|b l d|Toor dal:30g, Mixed vegetables:70g, Oil:3ml
coconut-chutney|Coconut chutney|2 tbsp|85|1.2|3|8|vegan||8|b|Fresh coconut:25g, Roasted chana:5g
plain-dosa|Plain dosa|1 dosa|170|4|29|4|vegan||16|b d|Idli rice:35g, Urad dal:10g, Oil:4ml
masala-dosa|Masala dosa|1 dosa|290|6|45|9.5|vegan||34|b d|Idli rice:40g, Urad dal:12g, Potato:70g, Onion:20g, Oil:8ml
upma|Vegetable upma|1 bowl|250|6|40|7|vegan|gluten|18|b|Semolina:50g, Mixed vegetables:40g, Oil:6ml
poha-peanut|Poha with peanuts|1 bowl|255|6|42|7|vegan|nuts|17|b s|Poha:50g, Onion:30g, Peanuts:8g, Oil:5ml
poha|Poha with peas|1 bowl|225|5|42|4.5|vegan||16|b s|Poha:50g, Onion:30g, Green peas:25g, Oil:4ml
besan-chilla|Besan chilla|2 pieces|230|12|28|7.5|vegan||17|b d|Besan:50g, Onion:20g, Tomato:20g, Oil:6ml
moong-chilla|Moong dal chilla|2 pieces|220|14|30|5|vegan||20|b d|Moong dal:55g, Onion:20g, Oil:5ml
paneer-chilla|Moong chilla with paneer|2 pieces|290|20|29|10|milk|dairy|38|b d|Moong dal:50g, Paneer:35g, Oil:5ml
oats-milk|Oats porridge with milk|1 bowl|240|10|34|7|milk|dairy gluten|24|b|Rolled oats:40g, Milk:200ml
masala-oats|Masala oats with vegetables|1 bowl|200|7|33|5|vegan|gluten|20|b d|Rolled oats:40g, Mixed vegetables:50g, Oil:4ml
aloo-paratha|Aloo paratha|1 paratha|290|7|43|10|milk|gluten dairy|18|b|Wheat flour:55g, Potato:60g, Ghee:6g
paneer-paratha|Paneer paratha|1 paratha|330|13|39|13.5|milk|gluten dairy|34|b|Wheat flour:50g, Paneer:45g, Ghee:6g
thepla|Methi thepla|2 pieces|230|6|33|8|milk|gluten dairy|15|b s|Wheat flour:50g, Curd:20g, Oil:6ml
egg-bhurji|Egg bhurji|2 eggs|210|14|5|15|egg|egg|24|b d|Eggs:2pc, Onion:30g, Tomato:30g, Oil:5ml
boiled-eggs|Boiled eggs|2 eggs|156|12.6|1.1|10.6|egg|egg|16|b s|Eggs:2pc
egg-whites|Boiled egg whites|3 whites|52|11|0.7|0.2|egg|egg|24|b s|Eggs:3pc
omelette-toast|Masala omelette with toast|2 eggs, 2 slices|350|19|29|17|egg|egg gluten|34|b|Eggs:2pc, Whole wheat bread:60g, Onion:20g, Oil:5ml
sprouts-chaat|Sprouts chaat|1 bowl|160|10|27|1.5|vegan||20|b s|Moong sprouts:100g, Onion:20g, Tomato:20g, Lemon:0.5pc
ragi-porridge|Ragi porridge|1 bowl|180|5|33|3|milk|dairy|15|b|Ragi flour:35g, Milk:100ml
vegetable-sandwich|Vegetable sandwich|1 sandwich|220|7|34|6|milk|gluten dairy|28|b s|Whole wheat bread:60g, Cucumber:30g, Tomato:30g, Curd:20g
roti|Roti|1 roti|105|3.2|21|1|vegan|gluten|4|l d|Wheat flour:30g
multigrain-roti|Multigrain roti|1 roti|115|4|21|1.8|vegan|gluten|6|l d|Multigrain flour:32g
jowar-bhakri|Jowar bhakri|1 bhakri|140|4|30|1|vegan||7|l d|Jowar flour:40g
rice|Steamed rice|1 bowl|195|4|42|0.5|vegan||8|l d|Rice:50g
brown-rice|Brown rice|1 bowl|170|4|36|1.4|vegan||12|l d|Brown rice:48g
jeera-rice|Jeera rice|1 bowl|230|4|42|5|vegan||11|l d|Rice:50g, Oil:5ml
curd-rice|Curd rice|1 bowl|230|6.5|36|6|milk|dairy|18|l d|Rice:42g, Curd:110g
lemon-rice|Lemon rice with peanuts|1 bowl|270|6|42|9|vegan|nuts|16|l|Rice:48g, Peanuts:10g, Oil:6ml, Lemon:0.5pc
veg-pulao|Vegetable pulao|1 bowl|260|6|44|6.5|vegan||22|l d|Rice:50g, Mixed vegetables:60g, Oil:6ml
quinoa-pulao|Quinoa pulao|1 bowl|240|8|38|6|vegan||48|l d|Quinoa:50g, Mixed vegetables:60g, Oil:5ml
khichdi|Moong dal khichdi|1 bowl|270|10|42|6.5|milk|dairy|20|l d|Rice:32g, Moong dal:28g, Ghee:6g
millet-khichdi|Millet khichdi|1 bowl|250|9|40|6|vegan||22|l d|Foxtail millet:35g, Moong dal:25g, Mixed vegetables:40g, Oil:5ml
dal-tadka|Dal tadka|1 bowl|190|10|26|5|vegan||18|l d|Toor dal:45g, Onion:20g, Tomato:30g, Oil:5ml
moong-dal|Yellow moong dal|1 bowl|160|10.5|24|2.5|vegan||16|l d|Moong dal:45g, Tomato:20g, Oil:2ml
dal-makhani|Dal makhani|1 bowl|280|12|30|12|milk|dairy|32|l d|Whole urad dal:45g, Kidney beans:10g, Butter:8g, Milk:30ml
rajma|Rajma|1 bowl|220|11|33|5|vegan||22|l d|Kidney beans:50g, Onion:30g, Tomato:40g, Oil:5ml
chole|Chole|1 bowl|260|12|36|7.5|vegan||24|l d|Chickpeas:55g, Onion:30g, Tomato:40g, Oil:7ml
lobia|Lobia curry|1 bowl|210|12|31|4.5|vegan||20|l d|Black-eyed beans:50g, Onion:25g, Tomato:35g, Oil:4ml
palak-paneer|Palak paneer|1 bowl|270|15|10|19|milk|dairy|50|l d|Spinach:150g, Paneer:75g, Oil:6ml
paneer-bhurji|Paneer bhurji|1 bowl|290|17|8|21|milk|dairy|48|b l d|Paneer:85g, Onion:30g, Tomato:30g, Oil:5ml
paneer-tikka|Paneer tikka|6 pieces|280|18|8|20|milk|dairy|55|s d|Paneer:90g, Curd:30g, Capsicum:40g, Oil:4ml
kadhi|Kadhi|1 bowl|150|6|15|7|milk|dairy|16|l d|Curd:100g, Besan:15g, Oil:5ml
mixed-veg|Mixed vegetable sabzi|1 bowl|120|3.5|14|6|vegan||18|l d|Mixed vegetables:140g, Oil:5ml
bhindi|Bhindi masala|1 bowl|125|3|12|7|vegan||20|l d|Okra:130g, Onion:20g, Oil:6ml
aloo-gobi|Aloo gobi|1 bowl|140|3.5|19|6|vegan||16|l d|Potato:60g, Cauliflower:90g, Oil:5ml
baingan-bharta|Baingan bharta|1 bowl|110|2.5|12|6|vegan||16|l d|Brinjal:160g, Onion:20g, Tomato:30g, Oil:5ml
lauki|Lauki sabzi|1 bowl|85|2|10|4|vegan||13|l d|Bottle gourd vegetable:160g, Tomato:20g, Oil:4ml
soya-curry|Soya chunk curry|1 bowl|230|24|18|7|vegan|soy|22|l d|Soya chunks:42g, Onion:30g, Tomato:40g, Oil:6ml
tofu-stir-fry|Tofu and vegetable stir-fry|1 bowl|220|16|12|12|vegan|soy sesame|55|l d|Tofu:110g, Mixed vegetables:90g, Oil:6ml
egg-curry|Egg curry|2 eggs|270|15|9|19|egg|egg|32|l d|Eggs:2pc, Onion:40g, Tomato:40g, Oil:7ml
chicken-curry|Chicken curry|1 bowl|290|28|8|16|meat||65|l d|Chicken:130g, Onion:40g, Tomato:40g, Oil:7ml
grilled-chicken|Grilled chicken breast|150 g|245|44|1|6.5|meat||72|l d|Chicken breast:170g, Lemon:0.5pc, Oil:4ml
chicken-biryani|Chicken biryani|1 plate|480|26|56|16|meat|dairy|110|l d|Rice:65g, Chicken:120g, Curd:25g, Oil:10ml
chicken-roll|Chicken wrap in roti|1 wrap|330|24|34|10|meat|gluten|60|l s|Wheat flour:40g, Chicken breast:90g, Onion:20g, Oil:6ml
fish-curry|Fish curry|1 bowl|240|26|6|12|meat|fish|85|l d|Fish:140g, Onion:30g, Tomato:30g, Oil:6ml
green-salad|Green salad|1 bowl|35|1.5|7|0.3|vegan||12|l d|Cucumber:60g, Tomato:40g, Carrot:30g, Lemon:0.25pc
curd|Curd|1 bowl|95|5|7|5|milk|dairy|14|l d s|Curd:150g
raita|Cucumber raita|1 bowl|85|4|8|4|milk|dairy|14|l d|Curd:110g, Cucumber:40g
hung-curd|Hung curd|1 bowl|130|13|7|5.5|milk|dairy|38|b s|Curd:280g
buttermilk|Buttermilk|1 glass|40|2|4|1.5|milk|dairy|8|l s|Curd:60g
tomato-soup|Tomato soup|1 bowl|80|2|13|2|vegan||15|s d|Tomato:180g, Oil:2ml
vegetable-soup|Vegetable and lentil soup|1 bowl|120|6|19|2|vegan||16|s d|Mixed vegetables:90g, Moong dal:20g, Oil:2ml
roasted-chana|Roasted chana|1 handful|110|6.5|17|1.8|vegan||6|s|Roasted chana:30g
makhana|Roasted makhana|1 bowl|100|2.5|18|2|vegan||22|s|Makhana:22g, Oil:2ml
mixed-nuts|Mixed nuts|1 small handful|150|5|5|13|vegan|nuts|24|b s|Mixed nuts:25g
peanut-chikki|Peanut chikki|1 piece|125|3.5|14|6|vegan|nuts|8|s|Peanut chikki:25g
fruit-bowl|Seasonal fruit bowl|1 bowl|110|1.5|27|0.4|vegan||28|b s|Seasonal fruit:200g
banana|Banana|1 medium|105|1.3|27|0.4|vegan||6|b s|Banana:1pc
apple|Apple|1 medium|95|0.5|25|0.3|vegan||24|b s|Apple:1pc
guava|Guava|1 medium|68|2.6|14|1|vegan||10|s|Guava:1pc
sweet-potato|Roasted sweet potato|1 medium|130|2.5|30|0.2|vegan||14|s d|Sweet potato:150g
corn-chaat|Corn chaat|1 cup|140|5|28|2|vegan||20|s|Sweet corn:120g, Onion:20g, Lemon:0.25pc
dhokla|Dhokla|3 pieces|190|8|30|4.5|vegan||20|b s|Besan:45g, Oil:4ml
bhel|Bhel puri|1 plate|200|5|36|4.5|vegan|gluten|24|s|Puffed rice:30g, Onion:20g, Tomato:20g, Potato:30g
samosa|Samosa|1 piece|250|4|28|14|vegan|gluten|15|s|Wheat flour:25g, Potato:50g, Oil:14ml
chai|Masala chai|1 cup|75|2|10|2.5|milk|dairy|8|b s|Milk:75ml, Sugar:6g, Tea:3g
filter-coffee|Filter coffee|1 cup|80|2.5|10|3|milk|dairy|12|b s|Milk:90ml, Sugar:5g, Coffee:8g
milk|Milk|1 glass|150|8|12|8|milk|dairy|16|b s|Milk:250ml
sattu|Sattu drink|1 glass|140|8|22|2|vegan||10|b s|Sattu:35g, Lemon:0.5pc
banana-shake|Banana milkshake|1 glass|230|8|38|6|milk|dairy|24|b s|Milk:200ml, Banana:1pc
peanut-shake|Peanut butter banana shake|1 glass|340|13|42|14|milk|dairy nuts|38|b s|Milk:200ml, Banana:1pc, Peanut butter:16g
whey|Whey protein in water|1 scoop|120|24|3|1.5|milk|dairy|65|b s|Whey protein:32g
coconut-water|Coconut water|1 glass|45|0.5|10|0.5|vegan||40|s|Coconut water:240ml
gulab-jamun|Gulab jamun|1 piece|150|2|25|5|milk|dairy gluten|15|d|Milk solids:15g, Sugar:18g, Oil:5ml
`;

const SLOT: Record<string, MealSlot> = { b: 'breakfast', l: 'lunch', s: 'snack', d: 'dinner' };

export const FOODS: Food[] = TABLE.trim().split('\n').map((line) => {
  const [id, name, serving, kcal, protein, carbs, fat, diet, allergens, cost, slots, ingredients] = line.split('|');
  return {
    id, name, serving,
    kcal: Number(kcal), protein: Number(protein), carbs: Number(carbs), fat: Number(fat),
    diet: diet as Food['diet'],
    allergens: allergens ? (allergens.split(' ') as Allergen[]) : [],
    cost: Number(cost),
    slots: slots.split(' ').map((s) => SLOT[s]),
    ingredients: ingredients.split(', ').map((part) => {
      const [item, amount] = part.split(':');
      const [, qty, unit] = /^([\d.]+)(\w+)$/.exec(amount)!;
      return { name: item, qty: Number(qty), unit };
    }),
  };
});

export const FOOD: Record<string, Food> = Object.fromEntries(FOODS.map((f) => [f.id, f]));
