/*
 * Meal Planner (working version)
 * - 3 days at a time starting today; arrows move 3 days, "Today" jumps back.
 * - Click an empty slot to add a recipe, click a meal to swap it, X to remove.
 * - Adding a recipe puts missing ingredients on the shopping list (setMeal in db.js).
 * - "Whole week" opens a Week / 4-week calendar; click a day to jump there.
 * Everything is saved to the session through DB.
 */

const MEALS = [["Breakfast", "sunrise"], ["Lunch", "sun"], ["Dinner", "moon"]];
const MEAL_NAMES = ["breakfast", "lunch", "dinner"];
const SECTIONS = ["Produce", "Meat, eggs, dairy", "Pantry"];

let start = startOfDay();
const recipeAt = (d, m) => RECIPE_BY_ID[DB.state.plan[`${iso(d)}|${m}`]];
const dayLabel = d => sameDay(d, new Date()) ? "Today" : weekday(d);

function mealCard(r, big, d, m) {
  const details = big
    ? `<span>${r.minutes} min</span><span>${r.cost ? `${money(r.cost)} a serving` : "already paid for"}</span>`
    : `${r.minutes} min`;
  const remove = big ? `<button class="rc-remove" data-remove="${iso(d)}|${m}" aria-label="Remove ${r.name}">${icon("x")}</button>` : "";
  return `<div class="rc ${r.tint}">${icon(r.icon)}<b>${r.name}</b><small>${details}</small>${remove}</div>`;
}

/* ---------- 3-day view ---------- */
function renderDays() {
  const days = [0, 1, 2].map(i => addDays(start, i));
  let html = `<div></div>` + days.map(d =>
    `<div class="hd ${sameDay(d, new Date()) ? "today" : ""}">${dayLabel(d)}<small>${shortDate(d)}</small></div>`).join("");
  MEALS.forEach(([meal, ic], m) => {
    html += `<div class="meal">${icon(ic, "ic-sm")}<span class="ml">${meal}</span></div>`;
    days.forEach(d => {
      const r = recipeAt(d, m);
      html += r
        ? `<div class="slot" data-pick="${iso(d)}|${m}" title="Swap this meal">${mealCard(r, true, d, m)}</div>`
        : `<button class="slot empty" data-pick="${iso(d)}|${m}" aria-label="Add ${meal.toLowerCase()} on ${weekday(d)}">${icon("plus")}</button>`;
    });
  });
  document.getElementById("cal").innerHTML = html;
  document.getElementById("rangeLabel").textContent = `${shortDate(days[0])} – ${shortDate(days[2])}`;
}

/* ---------- Shopping list ---------- */
function renderGroceries() {
  const { groceries, splits } = DB.state;
  const total = groceries.filter(g => !g.done).reduce((s, g) => s + g.price, 0);
  const saved = splits.filter(s => s.members.includes(ME) && s.organizer !== ME).reduce((s, x) => s + x.save, 0);
  let html = groceries.length ? "" : `<p class="muted">Nothing to buy. Add a meal and anything you're missing shows up here.</p>`;
  SECTIONS.forEach(sec => {
    const items = groceries.filter(g => g.section === sec);
    if (!items.length) return;
    html += `<div class="gl-sub">${sec}</div><ul class="glist">` + items.map(g => `
      <li class="${g.done ? "done" : ""}">
        <input type="checkbox" id="${g.id}" data-grocery="${g.id}" ${g.done ? "checked" : ""}>
        <label for="${g.id}">${g.name}</label>
        <span class="q">${g.qty}${g.price ? ` · ${money(g.price)}` : ""}</span>
      </li>`).join("") + `</ul>`;
  });
  html += `<div class="total"><span>About ${money(total)} at ShopRite</span>${saved > 0 ? `<span class="badge">Splits saved you ${money(saved)}</span>` : ""}</div>`;
  document.getElementById("groceries").innerHTML = html;
}

/* ---------- Use these soon ---------- */
function renderUseSoon() {
  const items = expiringPantry().filter(p => daysUntil(p.badOn) <= 7).slice(0, 5);
  const label = d => { const n = daysUntil(d); return n < 0 ? "Gone bad" : n === 0 ? "Today" : n === 1 ? "Tomorrow" : weekday(d); };
  document.getElementById("useSoon").innerHTML = items.length ? items.map(p => {
    const n = daysUntil(p.badOn);
    return `<li><span class="food ${n <= 1 ? "c2" : "c4"}">${icon(p.icon)}</span><div><b>${escapeHTML(p.name)}</b><small>${escapeHTML(p.amount)}</small></div><span class="days ${n <= 1 ? "r" : n <= 3 ? "a" : "g"}">${label(p.badOn)}</span></li>`;
  }).join("")
    : DB.state.pantry.length ? `<li class="muted">Nothing's about to go bad. Nice.</li>`
    : `<li class="muted">Tell us what's in your kitchen and the stuff about to go bad shows up here. <a href="#" data-open-kitchen class="inline-link">Add what you have</a></li>`;
}

function renderAll() { renderDays(); renderGroceries(); renderUseSoon(); refreshIcons(); }

document.getElementById("prevDays").onclick = () => { start = addDays(start, -3); renderAll(); };
document.getElementById("nextDays").onclick = () => { start = addDays(start, 3); renderAll(); };
document.getElementById("todayBtn").onclick = () => { start = startOfDay(); renderAll(); };

document.getElementById("groceries").addEventListener("change", e => {
  const id = e.target.dataset.grocery;
  if (!id) return;
  DB.update(s => { const g = s.groceries.find(x => x.id === id); if (g) g.done = e.target.checked; });
  renderGroceries(); refreshIcons();
});
document.getElementById("clearDone").onclick = e => {
  e.preventDefault();
  DB.update(s => { s.groceries = s.groceries.filter(g => !g.done); });
  renderGroceries(); refreshIcons();
  toast("Cleared the checked-off stuff.");
};

/* ---------- Recipe picker ---------- */
const pickModal = document.getElementById("pickModal");
let target = null; // { date, meal }

function renderPicker() {
  const q = document.getElementById("pickSearch").value.trim().toLowerCase();
  const soon = new Set(expiringPantry().filter(p => daysUntil(p.badOn) <= 3).map(p => p.id));
  const current = DB.state.plan[`${iso(target.date)}|${target.meal}`];
  const rows = RECIPES
    .filter(r => !q || r.name.toLowerCase().includes(q))
    .map(r => ({ r, uses: r.ingredients.filter(i => soon.has(i)) }))
    .sort((a, b) => b.uses.length - a.uses.length);

  const item = ({ r, uses }) => `
    <li><button data-recipe="${r.id}" class="${r.id === current ? "current" : ""}">
      <span class="food ${r.tint}">${icon(r.icon)}</span>
      <span><b>${r.name}${r.id === current ? " (planned)" : ""}</b><small>${r.minutes} min · ${r.cost ? `${money(r.cost)} a serving` : "free"}${uses.length ? ` · <em>uses your ${uses.map(i => ingName(i).toLowerCase()).join(", ")}</em>` : ""}</small></span>
    </button></li>`;

  // One section per meal. The slot's own meal goes first, then the other two in day order.
  const order = [target.meal, ...[0, 1, 2].filter(m => m !== target.meal)];
  const html = order.map(m => {
    const group = rows.filter(x => x.r.meal === m);
    if (!group.length) return "";
    const [label, ic] = MEALS[m];
    return `<li class="picker-group${m === target.meal ? " this-slot" : ""}">
      <h4>${icon(ic, "ic-sm")}${label} recipes${m === target.meal ? '<span class="tag">for this slot</span>' : ""}<small>${group.length}</small></h4>
      <ul>${group.map(item).join("")}</ul>
    </li>`;
  }).join("");

  document.getElementById("pickList").innerHTML = html || `<li class="muted" style="padding:8px">No recipes match.</li>`;
  document.getElementById("pickList").scrollTop = 0;
  refreshIcons();
}

function openPicker(key) {
  if (!DEMO && !currentUser) { location.href = "login.html?next=planner.html"; return; }
  const [dateIso, meal] = key.split("|");
  const [y, mo, d] = dateIso.split("-").map(Number);
  target = { date: new Date(y, mo - 1, d), meal: +meal };
  document.getElementById("pickTitle").textContent = `${dayLabel(target.date)} ${MEAL_NAMES[target.meal]}`;
  document.getElementById("pickSearch").value = "";
  renderPicker();
  pickModal.classList.add("open");
  document.getElementById("pickSearch").focus();
}

document.getElementById("cal").addEventListener("click", e => {
  const rm = e.target.closest("[data-remove]");
  if (rm) {
    const [dateIso, meal] = rm.dataset.remove.split("|");
    const r = RECIPE_BY_ID[DB.state.plan[rm.dataset.remove]];
    setMeal(dateIso, +meal, null);
    renderAll();
    toast(`Took ${r.name.toLowerCase()} off the plan.`);
    return;
  }
  const slot = e.target.closest("[data-pick]");
  if (slot) openPicker(slot.dataset.pick);
});
document.getElementById("pickSearch").oninput = renderPicker;
document.getElementById("pickList").addEventListener("click", e => {
  const b = e.target.closest("[data-recipe]");
  if (!b) return;
  const r = RECIPE_BY_ID[b.dataset.recipe];
  const added = setMeal(iso(target.date), target.meal, r.id);
  pickModal.classList.remove("open");
  renderAll();
  toast(`${r.name} added to ${dayLabel(target.date)} ${MEAL_NAMES[target.meal]}.${added ? ` ${added} thing${added > 1 ? "s" : ""} added to your list.` : ""}`);
});

/* ---------- Calendar popup ---------- */
const calModal = document.getElementById("calModal");
let mode = "week";
let calStart = startOfWeek(start);
const inRange = d => d >= start && d < addDays(start, 3);

function renderWeek() {
  const days = Array.from({ length: 7 }, (_, i) => addDays(calStart, i));
  let html = `<div></div>` + days.map(d =>
    `<div class="hd ${sameDay(d, new Date()) ? "today" : ""} ${inRange(d) ? "inrange" : ""}" data-day="${iso(d)}">${weekday(d)}<small>${shortDate(d)}</small></div>`).join("");
  MEALS.forEach(([meal, ic], m) => {
    html += `<div class="meal">${icon(ic, "ic-sm")} ${meal}</div>`;
    days.forEach(d => {
      const r = recipeAt(d, m);
      html += r ? `<div class="slot" data-day="${iso(d)}">${mealCard(r, false)}</div>`
                : `<div class="slot empty" data-day="${iso(d)}">${icon("plus", "ic-sm")}</div>`;
    });
  });
  return `<div class="scroll-x"><div class="cal">${html}</div></div>`;
}

function renderMonth() {
  let html = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => `<div class="mh">${d}</div>`).join("");
  for (let i = 0; i < 28; i++) {
    const d = addDays(calStart, i);
    const lines = [0, 1, 2].map(m => recipeAt(d, m)).filter(Boolean)
      .map(r => `<div class="mline ${r.tint}" title="${r.name}">${icon(r.icon)}<span class="mn">${r.name}</span></div>`).join("");
    const cls = [sameDay(d, new Date()) && "today", inRange(d) && "inrange", d < startOfDay() && "past"].filter(Boolean).join(" ");
    const n = d.getDate();
    html += `<div class="mday ${cls}" data-day="${iso(d)}"><span class="dn">${n === 1 ? d.toLocaleDateString("en-US", { month: "short" }) + " 1" : n}</span>${lines}</div>`;
  }
  return `<div class="month">${html}</div>
    <div class="cal-legend"><span><i style="background:var(--sage);border:1px solid var(--line)"></i>In your 3-day view</span><span><i style="background:var(--forest)"></i>Today</span></div>`;
}

function renderCal() {
  const span = mode === "week" ? 7 : 28;
  document.getElementById("calBody").innerHTML = mode === "week" ? renderWeek() : renderMonth();
  document.getElementById("calLabel").textContent = `${shortDate(calStart)} – ${shortDate(addDays(calStart, span - 1))}`;
  refreshIcons();
}

document.getElementById("openCal").onclick = () => { calStart = startOfWeek(start); renderCal(); calModal.classList.add("open"); };
document.getElementById("calMode").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  mode = b.dataset.mode;
  document.querySelectorAll("#calMode button").forEach(x => x.classList.toggle("active", x === b));
  renderCal();
});
document.getElementById("calPrev").onclick = () => { calStart = addDays(calStart, mode === "week" ? -7 : -28); renderCal(); };
document.getElementById("calNext").onclick = () => { calStart = addDays(calStart, mode === "week" ? 7 : 28); renderCal(); };
document.getElementById("calBody").addEventListener("click", e => {
  const day = e.target.closest("[data-day]");
  if (!day) return;
  const [y, mo, d] = day.dataset.day.split("-").map(Number);
  start = new Date(y, mo - 1, d);
  calModal.classList.remove("open");
  renderAll();
});

/* ---------- Closing popups ---------- */
[pickModal, calModal].forEach(m => m.addEventListener("click", e => {
  if (e.target === m || e.target.closest("[data-close]")) m.classList.remove("open");
}));
document.addEventListener("keydown", e => {
  if (e.key === "Escape") [pickModal, calModal].forEach(m => m.classList.remove("open"));
});

/* ---------- Real site: your own saved plan ---------- */
addEventListener("kitchen-ready", renderAll);
addEventListener("kitchen-changed", renderAll);
// Logged out: there's nothing to plan with, so ask them to log in
addEventListener("kitchen-guest", () => {
  document.querySelector(".planner-tools").hidden = true;
  document.querySelector(".mp").innerHTML = `<div class="card login-wall">
    <h2>Plan your meals</h2>
    <p>Log in to plan three days at a time, keep a shopping list, and see what's about to go bad in your kitchen.</p>
    <div class="empty-actions"><a class="btn" href="login.html?next=planner.html">Log in</a><a class="btn secondary" href="signup.html">Sign up</a></div>
  </div>`;
});

renderAll();
