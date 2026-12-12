/*
 * db.js: decides demo vs real, and holds the data the pages work with.
 * Every page loads this first.
 *
 * DEMO (index.html?demo=1 turns it on for this tab, ?demo=0 turns it off):
 *   DB starts from the fake sample data below and lives in sessionStorage,
 *   so it lasts while the tab is open and is never sent anywhere.
 * REAL SITE:
 *   DB starts empty. Once you log in, js/kitchen-live.js loads your meal plan,
 *   shopping list, kitchen and saved recipes from your account and saves changes back.
 *
 * Read with DB.state. Change with DB.update(state => { ...mutate state... }).
 */

/* ---------- Demo or real? ---------- */
const DEMO_KEY = "duckdash:demo";
const DEMO_PARAM = new URLSearchParams(location.search).get("demo"); // "1" = enter, "0" = leave
try {
  if (DEMO_PARAM === "1") sessionStorage.setItem(DEMO_KEY, "1");
  if (DEMO_PARAM === "0") sessionStorage.removeItem(DEMO_KEY);
} catch { /* storage blocked */ }
const DEMO = (() => { try { return sessionStorage.getItem(DEMO_KEY) === "1"; } catch { return false; } })();

/* ---------- Date helpers ---------- */
const DAY_MS = 24 * 60 * 60 * 1000;
function startOfDay(d = new Date()) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function startOfWeek(d) { const x = startOfDay(d); return addDays(x, -((x.getDay() + 6) % 7)); }
function iso(d) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}
const sameDay = (a, b) => iso(a) === iso(b);
const weekday = d => new Date(d).toLocaleDateString("en-US", { weekday: "short" });
const shortDate = d => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const clock = d => new Date(d).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const daysUntil = d => Math.round((startOfDay(d) - startOfDay()) / DAY_MS);
function ago(ts) {
  const mins = Math.round((Date.now() - ts) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}
function pickupLabel(ts) {
  const n = daysUntil(ts);
  if (n === 0) return `Today, ${clock(ts)}`;
  if (n === 1) return `Tomorrow, ${clock(ts)}`;
  return `${weekday(ts)} ${clock(ts)}`;
}

/* ---------- Money helpers ---------- */
const money = n => `$${n.toFixed(2)}`;
// Round up to the cent so whoever bought it is never short.
const perPerson = s => Math.ceil((s.total / s.ways) * 100 - 1e-9) / 100;
const spotsLeft = s => s.ways - s.members.length;
const escapeHTML = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- Fixed reference data (never changes) ---------- */
const ME = "u-john";

const USERS = {
  "u-john": { name: "John Doe", short: "John D.", initials: "JD", stevens: true, dorm: "Davis Hall" },
  "u-diego": { name: "Diego Ramos", short: "Diego R.", initials: "DR", stevens: true },
  "u-maya": { name: "Maya Patel", short: "Maya P.", initials: "MP", stevens: true },
  "u-sam": { name: "Sam Rivera", short: "Sam R.", initials: "SR", stevens: true },
  "u-priya": { name: "Priya Shah", short: "Priya S.", initials: "PS", stevens: true },
  "u-ben": { name: "Ben Okafor", short: "Ben O.", initials: "BO", stevens: true },
  "u-tom": { name: "Tom Nguyen", short: "Tom N.", initials: "TN", stevens: true },
  "u-lena": { name: "Lena Kowalski", short: "Lena K.", initials: "LK", stevens: true },
  "u-aisha": { name: "Aisha Bello", short: "Aisha B.", initials: "AB", stevens: true },
};

const PICKUP_SPOTS = ["Davis Hall lobby", "Palmer Hall", "Jonas Hall", "Humphreys Hall", "Hayden Hall", "UCC Tower lobby", "Library steps"];

const STORE_NAMES = {
  shoprite: "ShopRite of Hoboken", hmart: "H Mart, Jersey City", acme: "ACME, Washington St",
  kings: "Kings Food Market", farmboy: "Hoboken Farmboy", market: "Hoboken Farmers Market",
};
const shortStore = id => ({ shoprite: "ShopRite", hmart: "H Mart", acme: "ACME", kings: "Kings", farmboy: "Hoboken Farmboy", market: "Farmers Market" }[id]);

const SPLIT_CATS = { meat: ["drumstick", "c2"], dairy: ["milk", "c3"], produce: ["leafy-green", "c4"], pantry: ["wheat", "c1"] };

// id: [name, icon, grocery section, typical price]
const INGREDIENTS = {
  rice: ["Rice", "wheat", "Pantry", 0.42], eggs: ["Eggs", "egg", "Meat, eggs, dairy", 3.19],
  spinach: ["Baby spinach", "leafy-green", "Produce", 4.99], chicken: ["Chicken thighs", "drumstick", "Meat, eggs, dairy", 4.73],
  garlic: ["Garlic", "sprout", "Produce", 0.69], tomatoes: ["Grape tomatoes", "cherry", "Produce", 3.0],
  pasta: ["Pasta", "utensils", "Pantry", 0.89], beef: ["Ground beef", "beef", "Meat, eggs, dairy", 5.36],
  beans: ["Black beans", "bean", "Pantry", 0.99], tortillas: ["Flour tortillas", "sandwich", "Pantry", 2.49],
  cheese: ["Shredded mozzarella", "pizza", "Meat, eggs, dairy", 2.93], cheddar: ["Cheddar", "pizza", "Meat, eggs, dairy", 3.39],
  oats: ["Rolled oats", "wheat", "Pantry", 3.79], milk: ["Milk", "milk", "Meat, eggs, dairy", 3.19],
  yogurt: ["Greek yogurt", "milk", "Meat, eggs, dairy", 5.49], bananas: ["Bananas", "banana", "Produce", 1.62],
  chickpeas: ["Chickpeas", "bean", "Pantry", 1.09], onion: ["Yellow onions", "carrot", "Produce", 0.59],
  peppers: ["Bell peppers", "apple", "Produce", 0.79], turkey: ["Sliced turkey", "sandwich", "Meat, eggs, dairy", 4.49],
  lemon: ["Lemon", "citrus", "Produce", 0.69], curry: ["Curry paste", "cooking-pot", "Pantry", 3.29],
};
const ingName = id => INGREDIENTS[id][0];

// meal: which section of the planner picker it shows under (0 breakfast, 1 lunch, 2 dinner)
const RECIPES = [
  { id: "r-friedrice-spinach", meal: 2, name: "Egg fried rice with spinach", icon: "egg-fried", tint: "c1", minutes: 15, cost: 1.84, tags: ["Vegetarian", "22g protein"], ingredients: ["rice", "eggs", "spinach", "garlic"], cooked: 41,
    desc: "Day-old rice works way better than fresh. Push it to the side, crack two eggs in, then throw the spinach on at the very end." },
  { id: "r-spinach-pasta", meal: 2, name: "Garlic spinach pasta", icon: "utensils", tint: "c3", minutes: 20, cost: 2.07, tags: ["Vegetarian"], ingredients: ["pasta", "garlic", "spinach", "cheese"], cooked: 28,
    desc: "Save a mug of the pasta water. It's what makes the sauce stick." },
  { id: "r-lemon-chicken", meal: 2, name: "Lemon garlic chicken thighs", icon: "drumstick", tint: "c2", minutes: 35, cost: 2.93, tags: ["34g protein", "Gluten-free"], ingredients: ["chicken", "garlic", "lemon", "rice"], cooked: 19,
    desc: "Skin side down, don't touch it for 8 minutes. That's the whole trick." },
  { id: "r-shakshuka", meal: 0, name: "Shakshuka", icon: "cooking-pot", tint: "c5", minutes: 25, cost: 2.21, tags: ["Vegetarian"], ingredients: ["eggs", "tomatoes", "onion", "peppers", "garlic"], cooked: 12,
    desc: "Eggs poached in a tomato and pepper sauce. Eat it out of the pan with bread." },
  { id: "r-spinach-salad", meal: 0, name: "Wilted spinach salad + egg", icon: "salad", tint: "c4", minutes: 10, cost: 1.57, tags: ["Vegetarian", "Under 20 min"], ingredients: ["spinach", "eggs", "tomatoes"], cooked: 7,
    desc: "Warm the dressing in the pan you fried the egg in, then pour it over the spinach." },
  { id: "r-tacos", meal: 2, name: "Beef & black bean tacos", icon: "beef", tint: "c2", minutes: 20, cost: 2.62, tags: ["31g protein"], ingredients: ["beef", "beans", "tortillas", "cheddar"], cooked: 36,
    desc: "One pound of beef plus a can of beans makes eight tacos. Freeze half the filling for next week." },
  { id: "r-pancakes", meal: 0, name: "Banana oat pancakes", icon: "croissant", tint: "c5", minutes: 15, cost: 0.94, tags: ["Vegetarian", "Under 20 min"], ingredients: ["bananas", "oats", "eggs"], cooked: 22,
    desc: "Blend a banana, two eggs and half a cup of oats. That's the batter." },
  { id: "r-quesadillas", meal: 1, name: "Cheesy bean quesadillas", icon: "pizza", tint: "c3", minutes: 12, cost: 1.71, tags: ["Vegetarian", "Under 20 min"], ingredients: ["tortillas", "beans", "cheddar"], cooked: 17,
    desc: "Mash the beans a little so they don't roll out." },
  { id: "r-chili", meal: 2, name: "Beef chili (makes 4)", icon: "soup", tint: "c1", minutes: 50, cost: 2.38, tags: ["28g protein", "Gluten-free"], ingredients: ["beef", "beans", "tomatoes", "onion"], cooked: 9,
    desc: "Better on day two. Portion it into containers right away." },
  { id: "r-oats", meal: 0, name: "Mom's overnight oats", icon: "milk", tint: "c2", minutes: 5, cost: 0.87, tags: ["Vegetarian", "No stove"], ingredients: ["oats", "milk", "yogurt", "bananas"], cooked: 14, author: "u-john",
    desc: "Half cup oats, half cup milk, spoon of yogurt, banana on top. Make three jars on Sunday night." },
  { id: "r-curry", meal: 2, name: "Dorm chickpea curry", icon: "cooking-pot", tint: "c5", minutes: 30, cost: 1.93, tags: ["Vegan"], ingredients: ["chickpeas", "curry", "onion", "rice"], cooked: 53, author: "u-priya",
    desc: "One pot, one burner. Spoon it over rice." },
  { id: "r-friedrice", meal: 1, name: "Egg fried rice", icon: "egg-fried", tint: "c1", minutes: 15, cost: 1.47, tags: ["Vegetarian", "Under 20 min"], ingredients: ["rice", "eggs", "onion"], cooked: 41,
    desc: "The plain version. Add whatever's about to go bad." },
  { id: "r-pizzas", meal: 1, name: "Tortilla pizzas", icon: "pizza", tint: "c3", minutes: 15, cost: 1.98, tags: ["Vegetarian"], ingredients: ["tortillas", "cheese", "tomatoes"], cooked: 6, author: "u-john",
    desc: "Toaster oven, 6 minutes. Don't overload the middle." },
  { id: "r-wrap", meal: 1, name: "Turkey & cheddar wrap", icon: "sandwich", tint: "c2", minutes: 5, cost: 2.21, tags: ["25g protein", "No stove"], ingredients: ["tortillas", "turkey", "cheddar", "spinach"], cooked: 18,
    desc: "Roll it tight and cut it on an angle. It just tastes better." },
  { id: "r-burrito-bowl", meal: 2, name: "Chicken burrito bowl", icon: "salad", tint: "c1", minutes: 25, cost: 2.38, tags: ["38g protein", "Gluten-free"], ingredients: ["chicken", "rice", "beans", "tomatoes"], cooked: 31,
    desc: "Cook extra. Tomorrow's lunch is the same bowl." },
  { id: "r-sheetpan", meal: 2, name: "Sheet-pan chicken thighs", icon: "drumstick", tint: "c2", minutes: 35, cost: 3.06, tags: ["36g protein", "Gluten-free"], ingredients: ["chicken", "peppers", "onion"], cooked: 24,
    desc: "Everything on one pan at 425°F. One pan to wash." },
  { id: "r-leftovers", meal: 1, name: "Leftovers", icon: "refrigerator", tint: "c4", minutes: 2, cost: 0, tags: [], ingredients: [], cooked: 0, hidden: true,
    desc: "Whatever's in the fridge from last night." },
];
const RECIPE_BY_ID = Object.fromEntries(RECIPES.map(r => [r.id, r]));

/* ---------- Seed data (what a fresh session starts with) ---------- */
function makeSeed() {
  const now = new Date();
  const t = now.getTime();
  const H = 60 * 60 * 1000;
  const at = (days, hour, min = 0) => { const d = addDays(startOfDay(now), days); d.setHours(hour, min, 0, 0); return d.getTime(); };
  // Keep "today" pickups in the future even late at night
  const tonight = Math.max(at(0, 18, 30), t + 2 * H);

  const split = (id, item, cat, store, total, ways, share, save, organizer, others, spot, pickupAt, postedAt) => ({
    id, item, cat, store, total, ways, share, save, organizer, members: [organizer, ...others],
    icon: { "s-eggs": "egg", "s-rice": "wheat", "s-bananas": "banana", "s-beef": "beef", "s-beans": "bean", "s-mozz": "pizza" }[id] || SPLIT_CATS[cat][0],
    tint: { "s-eggs": "c3", "s-bananas": "c5", "s-mozz": "c5" }[id] || SPLIT_CATS[cat][1],
    spot, pickupAt, postedAt,
  });

  const plan = {};
  const pattern = [
    ["r-oats", null, "r-burrito-bowl"],
    ["r-spinach-salad", "r-leftovers", "r-sheetpan"],
    [null, "r-wrap", "r-spinach-pasta"],
    ["r-oats", null, "r-curry"],
    [null, "r-leftovers", "r-pizzas"],
    ["r-pancakes", null, "r-tacos"],
    [null, "r-friedrice", null],
  ];
  for (let i = -7; i <= 13; i++) {
    const row = pattern[((i % 7) + 7) % 7];
    row.forEach((recipe, meal) => {
      if (recipe && !(i > 6 && meal === 0)) plan[`${iso(addDays(now, i))}|${meal}`] = recipe;
    });
  }

  return {
    version: 1,
    seededAt: startOfDay(now).getTime(),
    splits: [
      split("s-chicken", "Chicken thighs, 10 lb family pack", "meat", "shoprite", 18.9, 4, "2.5 lb", 2.25, "u-diego", ["u-maya", "u-sam"], "Davis Hall lobby", tonight, t - 3 * H),
      split("s-eggs", "Eggs, 60 count", "dairy", "shoprite", 13.45, 5, "12 eggs", 0.5, "u-priya", ["u-aisha", "u-lena"], "Palmer Hall", at(2, 17, 15), t - 2 * H),
      split("s-rice", "Jasmine rice, 20 lb bag", "pantry", "hmart", 22.49, 4, "5 lb", 3.17, "u-ben", ["u-tom"], "Jonas Hall", at(3, 11), t - 5 * H),
      split("s-bananas", "Bananas, 2 bunches", "produce", "farmboy", 5.97, 3, "4 bananas", 0.62, "u-lena", [], "UCC Tower lobby", at(1, 19, 40), t - 26 * 60000),
      split("s-yogurt", "Greek yogurt, 48 oz tub", "dairy", "shoprite", 7.47, 3, "16 oz", 1.08, "u-maya", ["u-sam"], "Davis Hall lobby", at(4, 13), t - H),
      split("s-beef", "Ground beef 80/20, 5 lb", "meat", "shoprite", 21.45, 4, "1.25 lb", 1.87, "u-tom", ["u-diego", "u-ben"], "Humphreys Hall", at(3, 12, 15), t - 26 * H),
      split("s-spinach", "Baby spinach, 1 lb tub", "produce", "shoprite", 5.29, 3, "⅓ lb", 1.35, "u-maya", ["u-priya"], "Library steps", at(1, 16), t - 72 * 60000),
      split("s-beans", "Black beans, 8 cans", "pantry", "acme", 7.92, 4, "2 cans", 0.71, "u-sam", [], "Hayden Hall", at(4, 14, 30), t - 6 * H),
      split("s-mozz", "Shredded mozzarella, 2 lb", "dairy", "shoprite", 8.79, 3, "10 oz", 0.94, "u-aisha", ["u-lena"], "Davis Hall lobby", at(2, 20), t - 4 * H),
      // Demo only: one split John Doe owns (so you can try removing people)...
      split("s-dumplings", "Frozen dumplings, 50 count", "pantry", "hmart", 15.99, 4, "12 dumplings", 1.12, ME, ["u-ben", "u-tom"], "Davis Hall lobby", at(2, 18), t - 50 * 60000),
    ].map(s => (s.id === "s-rice" ? { ...s, password: "duck" } : s)),
    // What John has. goesBadIn = days after the session started.
    pantry: [
      { id: "rice", boughtDaysAgo: 12, goesBadIn: 300, amount: "about 3 lb" },
      { id: "eggs", boughtDaysAgo: 4, goesBadIn: 18, amount: "7 left" },
      { id: "spinach", boughtDaysAgo: 3, goesBadIn: 2, amount: "about half the tub" },
      { id: "chicken", boughtDaysAgo: 1, goesBadIn: 3, amount: "2.5 lb, from Diego's split" },
      { id: "garlic", boughtDaysAgo: 9, goesBadIn: 20, amount: "most of a head" },
      { id: "tomatoes", boughtDaysAgo: 2, goesBadIn: 6, amount: "most of a pint" },
      { id: "milk", boughtDaysAgo: 5, goesBadIn: 4, amount: "maybe 2 cups" },
      { id: "beef", boughtDaysAgo: 3, goesBadIn: 2, amount: "1.25 lb, half frozen" },
      { id: "beans", boughtDaysAgo: 3, goesBadIn: 400, amount: "2 cans" },
      { id: "bananas", boughtDaysAgo: 5, goesBadIn: 3, amount: "3, getting spotty" },
      { id: "cheese", boughtDaysAgo: 5, goesBadIn: 12, amount: "half the bag" },
    ],
    plan, // "YYYY-MM-DD|meal" -> recipe id. Meal 0 breakfast, 1 lunch, 2 dinner.
    groceries: [
      { id: "g1", ingredient: "peppers", name: "Bell peppers", section: "Produce", qty: "3", price: 2.37, done: false },
      { id: "g2", ingredient: "onion", name: "Yellow onions", section: "Produce", qty: "2", price: 1.18, done: false },
      { id: "g3", ingredient: "bananas", name: "Bananas", section: "Produce", qty: "from split", price: 0, done: true },
      { id: "g4", ingredient: "chicken", name: "Chicken thighs", section: "Meat, eggs, dairy", qty: "from split", price: 0, done: true },
      { id: "g5", ingredient: "yogurt", name: "Greek yogurt", section: "Meat, eggs, dairy", qty: "32 oz", price: 5.49, done: false },
      { id: "g6", ingredient: "cheddar", name: "Cheddar, block", section: "Meat, eggs, dairy", qty: "8 oz", price: 3.39, done: false },
      { id: "g7", ingredient: "beans", name: "Black beans", section: "Pantry", qty: "2 cans", price: 1.98, done: false },
      { id: "g8", ingredient: "tortillas", name: "Flour tortillas", section: "Pantry", qty: "10 ct", price: 2.49, done: false },
    ],
    saved: ["r-curry", "r-friedrice"],
  };
}

// What a real (non-demo) account starts with: nothing.
function emptyKitchen() {
  return { version: 1, seededAt: startOfDay().getTime(), splits: [], pantry: [], plan: {}, groceries: [], saved: [] };
}

/* ---------- The store ---------- */
const DB = (() => {
  const KEY = "duckdash:session:v3";
  let state = null;
  if (DEMO) {
    // Entering the demo starts fresh; otherwise carry on with this tab's demo data.
    try { if (DEMO_PARAM !== "1") state = JSON.parse(sessionStorage.getItem(KEY)); } catch { state = null; }
    if (!state || state.version !== 1) state = makeSeed();
  } else {
    try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } // leaving the demo throws it away
    state = emptyKitchen();
  }

  function save() {
    if (!DEMO) return; // real data is saved to your account by kitchen-live.js
    try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage blocked: changes last until reload */ }
  }
  save();

  const api = {
    get state() { return state; },
    update(fn) { fn(state); save(); api.onChange?.(state); },
    reset() { state = DEMO ? makeSeed() : emptyKitchen(); save(); },
    // Real site: fill in the saved meal plan, list, kitchen and saved recipes from your account
    load(data) {
      state.plan = data.plan || {};
      state.groceries = data.groceries || [];
      state.pantry = data.pantry || [];
      state.saved = data.saved || [];
    },
    onChange: null, // set by kitchen-live.js to save changes to your account
  };
  return api;
})();

/* ---------- Actions shared by more than one page ---------- */

// Put a recipe in a meal slot (or clear it with recipeId = null).
// Anything the recipe needs that you don't have and isn't on the list goes on the list.
// Returns how many things were added to the shopping list.
function setMeal(dateIso, meal, recipeId) {
  let added = 0;
  DB.update(s => {
    const key = `${dateIso}|${meal}`;
    if (!recipeId) { delete s.plan[key]; return; }
    s.plan[key] = recipeId;
    const r = RECIPE_BY_ID[recipeId];
    const have = new Set(s.pantry.map(p => p.id));
    const listed = new Set(s.groceries.map(g => g.ingredient));
    r.ingredients.filter(i => !have.has(i) && !listed.has(i)).forEach(i => {
      const [name, , section, price] = INGREDIENTS[i];
      s.groceries.push({ id: `g-${i}-${Date.now()}`, ingredient: i, name, section, qty: `for ${r.name.split(" ").slice(0, 2).join(" ").toLowerCase()}`, price, done: false });
      added++;
    });
  });
  return added;
}

// The pantry, with the date each item goes bad, soonest first.
// Real items store badOn (a date); the demo's sample items store goesBadIn (days).
function expiringPantry() {
  return DB.state.pantry
    .map(p => ({
      ...p, name: ingName(p.id), icon: INGREDIENTS[p.id][1], amount: p.amount || "",
      badOn: p.badOn ? new Date(p.badOn) : addDays(new Date(DB.state.seededAt), p.goesBadIn),
    }))
    .sort((a, b) => a.badOn - b.badOn);
}

// How many days ago something went into the kitchen
const daysSinceAdded = p => (p.addedAt ? Math.floor((Date.now() - p.addedAt) / DAY_MS) : p.boughtDaysAgo);
