/* Recipes
 * - What I Have: recipes matched against your kitchen (empty kitchen: every recipe).
 * - Recently Bought: uses things added to your kitchen in the last 3 days.
 * - My Recipes: ones you saved.
 * Demo: John Doe's sample kitchen. Real site: your own kitchen and saved recipes,
 * loaded and saved by js/kitchen-live.js. Logged out: you can browse, but saving,
 * planning and editing your kitchen go to the login page. */

const ui = {
  tab: ["have", "recent", "mine"].includes(new URLSearchParams(location.search).get("tab"))
    ? new URLSearchParams(location.search).get("tab") : "have",
  diet: "any",
  q: "",
};
const DIETS = {
  any: () => true,
  veg: r => r.tags.some(t => /vegetarian|vegan/i.test(t)),
  protein: r => r.tags.some(t => parseInt(t, 10) >= 30),
  quick: r => r.minutes < 20,
};
let guest = false; // set when kitchen-live.js says nobody's logged in
const needsLogin = () => !DEMO && !currentUser;
const toLogin = () => { location.href = `login.html?next=recipes.html${ui.tab === "have" ? "" : `?tab=${ui.tab}`}`; };
const kitchenEmpty = () => DB.state.pantry.length === 0;

function rows() {
  const { pantry, saved } = DB.state;
  const have = new Set(pantry.map(p => p.id));
  const recent = new Set(pantry.filter(p => daysSinceAdded(p) <= 3).map(p => p.id));
  let list = RECIPES.filter(r => !r.hidden).map(r => ({
    r, got: r.ingredients.filter(i => have.has(i)).length, fresh: r.ingredients.filter(i => recent.has(i)),
  }));
  if (ui.tab === "have") {
    // Empty kitchen: just show every recipe
    if (!kitchenEmpty()) {
      list = list.filter(x => x.got >= 2)
        .sort((a, b) => b.got / b.r.ingredients.length - a.got / a.r.ingredients.length || b.got - a.got);
    }
  } else if (ui.tab === "recent") {
    list = list.filter(x => x.fresh.length >= 2).sort((a, b) => b.fresh.length - a.fresh.length).slice(0, 6);
  } else {
    list = list.filter(x => saved.includes(x.r.id) || (DEMO && x.r.author === ME))
      .sort((a, b) => (b.r.author === myId()) - (a.r.author === myId()));
  }
  return list
    .filter(x => DIETS[ui.diet](x.r))
    .filter(x => !ui.q || x.r.name.toLowerCase().includes(ui.q) || x.r.ingredients.some(i => ingName(i).toLowerCase().includes(ui.q)));
}

function matchLabel({ r, got, fresh }) {
  if (ui.tab === "have") {
    if (kitchenEmpty()) return `Needs ${r.ingredients.map(i => ingName(i).toLowerCase()).join(", ")}`;
    const need = r.ingredients.length - got;
    return need === 0 ? `Uses ${got} of ${got} things you have` : `You have ${got} of ${r.ingredients.length} · need ${need} more`;
  }
  if (ui.tab === "recent") return `Uses your ${fresh.map(i => ingName(i).toLowerCase()).join(" and ")}`;
  if (DEMO && r.author === ME) return "Written by you";
  return "Saved";
}

function card(x, featured) {
  const { r } = x;
  const saved = DB.state.saved.includes(r.id);
  return `<article class="card hover recipe${featured ? " featured" : ""}">
    <div class="img ${r.tint}">
      <span class="plate">${icon(r.icon)}</span>
      <span class="badge">${money(r.cost)} a serving</span>
      <button class="fav${saved ? " on" : ""}" data-save="${r.id}" aria-label="${saved ? "Unsave" : "Save"}" aria-pressed="${saved}">${icon("bookmark")}</button>
    </div>
    <div class="body">
      <span class="match">${matchLabel(x)}</span>
      <h3>${r.name}</h3>
      ${featured ? `<p class="desc">${r.desc}</p>` : ""}
      <div class="info"><span>${icon("clock")}${r.minutes} min</span>${DEMO ? `<span>${icon("flame")}cooked ${r.cooked}× this month</span>` : ""}</div>
      <div class="tags">${r.tags.map(t => `<span class="tag">${t}</span>`).join("")}</div>
      <button class="btn sm${featured ? "" : " secondary"}" data-plan="${r.id}">Add to my planner</button>
    </div>
  </article>`;
}

function strip() {
  const { pantry, saved } = DB.state;
  const tag = (id, extra = "") => `<span class="tag">${icon(INGREDIENTS[id][1])}${ingName(id)}${extra}</span>`;
  const edit = `<a class="link-arrow" href="#" data-open-kitchen>${kitchenEmpty() ? "Add what you have" : "Edit kitchen"} ${icon("arrow-right", "ic-sm")}</a>`;
  if (ui.tab === "have") {
    return kitchenEmpty()
      ? `<span>${guest ? "Log in and tell us what's in your kitchen" : "Tell us what's in your kitchen"} to see what you can make with it. For now, here's everything.</span>${edit}`
      : `<b>In your kitchen:</b>${pantry.map(p => tag(p.id)).join("")}${edit}`;
  }
  if (ui.tab === "recent") {
    const recent = pantry.filter(p => daysSinceAdded(p) <= 3);
    return recent.length
      ? `<b>Added in the last 3 days:</b>${recent.map(p => tag(p.id, ` · ${daysSinceAdded(p) === 0 ? "today" : `${daysSinceAdded(p)}d ago`}`)).join("")}${edit}`
      : `<span>Nothing added to your kitchen in the last 3 days.</span>${edit}`;
  }
  return guest ? `<span>Log in to save recipes here.</span>` : `<b>Your saved recipes</b> · ${saved.length} saved`;
}

function emptyNote() {
  if (ui.tab === "mine") return DEMO ? "" : `<p class="empty-note">Tap the bookmark on any recipe to save it here.</p>`;
  if (ui.tab === "recent") return `<p class="empty-note">Add things to your kitchen and recipes that use them show up here.</p>`;
  return `<p class="empty-note">Nothing matches. Try a different filter, or add more to your kitchen.</p>`;
}

function render() {
  const list = rows();
  document.getElementById("recStrip").innerHTML = strip();
  document.getElementById("recipes").innerHTML =
    list.map((x, i) => card(x, i === 0)).join("") +
    (ui.tab === "mine" && DEMO ? `<button class="card add-card" data-toast="Writing your own recipes isn't built yet."><div>${icon("plus")}Write down a recipe</div></button>` : "") +
    (!list.length ? emptyNote() : "");
  document.querySelectorAll("#recTabs button").forEach(b => b.classList.toggle("active", b.dataset.r === ui.tab));
  refreshIcons();
}

document.getElementById("recTabs").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  ui.tab = b.dataset.r;
  history.replaceState(null, "", ui.tab === "have" ? location.pathname : `?tab=${ui.tab}`);
  render();
});
document.getElementById("dietChips").addEventListener("click", e => {
  const c = e.target.closest(".chip");
  if (c) { ui.diet = c.dataset.d; render(); }
});
document.getElementById("recSearch").oninput = e => { ui.q = e.target.value.trim().toLowerCase(); render(); };

document.getElementById("recipes").addEventListener("click", e => {
  const save = e.target.closest("[data-save]");
  const plan = e.target.closest("[data-plan]");
  if ((save || plan) && needsLogin()) return toLogin();
  if (save) {
    const id = save.dataset.save;
    let nowSaved;
    DB.update(s => {
      nowSaved = !s.saved.includes(id);
      s.saved = nowSaved ? [...s.saved, id] : s.saved.filter(x => x !== id);
    });
    render();
    toast(nowSaved ? "Saved to My Recipes." : "Removed from My Recipes.");
    return;
  }
  if (plan) {
    // Next empty dinner, starting today
    for (let i = 0; i < 21; i++) {
      const d = addDays(new Date(), i);
      if (!DB.state.plan[`${iso(d)}|2`]) {
        const added = setMeal(iso(d), 2, plan.dataset.plan);
        const when = i === 0 ? "tonight's dinner" : i === 1 ? "tomorrow's dinner" : `dinner on ${weekday(d)}, ${shortDate(d)}`;
        toast(`Added to ${when}.${added ? ` ${added} thing${added > 1 ? "s" : ""} went on your list.` : ""}`);
        return;
      }
    }
    toast("Your next three weeks of dinners are full. Impressive.");
  }
});

// Real site: redraw once your saved data arrives, or when you change your kitchen
addEventListener("kitchen-ready", render);
addEventListener("kitchen-changed", render);
addEventListener("kitchen-guest", () => { guest = true; render(); });

render();
