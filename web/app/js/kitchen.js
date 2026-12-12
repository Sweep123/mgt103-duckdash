/*
 * kitchen.js: the "Edit kitchen" popup (Meal Planner + Recipes).
 * Add what you have and roughly when it goes bad; remove things you've used up.
 * Any element with data-open-kitchen opens it. After a change it fires "kitchen-changed".
 */
const KEEPS = [["2 days", 2], ["3 days", 3], ["5 days", 5], ["1 week", 7], ["2 weeks", 14], ["1 month", 30], ["Months (pantry staple)", 365]];
const KEEPS_BY_SECTION = { "Produce": 5, "Meat, eggs, dairy": 7, "Pantry": 365 }; // sensible default

document.body.insertAdjacentHTML("beforeend", `
<div class="modal-bg" id="kitchenModal">
  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="kitchenTitle">
    <div class="modal-head">
      <div><h2 id="kitchenTitle">What's in your kitchen</h2><p>Recipes and "Use these soon" are based on this.</p></div>
      <button class="x" data-close aria-label="Close">${icon("x")}</button>
    </div>
    <div class="modal-body">
      <ul class="kitchen-list" id="kitchenList"></ul>
      <form class="kitchen-add" id="kitchenAdd" novalidate>
        <div class="field"><label for="k-item">Add something</label><select id="k-item"></select></div>
        <div class="field"><label for="k-keeps">Goes bad in about</label>
          <select id="k-keeps">${KEEPS.map(([label, days]) => `<option value="${days}">${label}</option>`).join("")}</select>
        </div>
        <div class="field wide"><label for="k-amount">How much <span class="muted">(optional)</span></label><input id="k-amount" maxlength="40" placeholder="half a bag, 6 eggs…"></div>
        <button class="btn sm" type="submit">${icon("plus", "ic-sm")} Add</button>
      </form>
    </div>
  </div>
</div>`);

const kitchenModal = document.getElementById("kitchenModal");

function drawKitchen() {
  const items = expiringPantry();
  document.getElementById("kitchenList").innerHTML = items.length
    ? items.map(p => {
        const n = daysUntil(p.badOn);
        const when = n > 300 ? "keeps for months" : n < 0 ? "probably gone bad" : n === 0 ? "goes bad today" : `goes bad ${n === 1 ? "tomorrow" : `${weekday(p.badOn)}, ${shortDate(p.badOn)}`}`;
        return `<li><span class="food c4">${icon(p.icon)}</span>
          <div><b>${escapeHTML(p.name)}</b><small>${p.amount ? `${escapeHTML(p.amount)} · ` : ""}${when}</small></div>
          <button class="btn sm danger-ghost" data-remove-item="${p.id}" aria-label="Remove ${escapeHTML(p.name)}">Used up</button></li>`;
      }).join("")
    : `<li class="muted">Nothing yet. Add what you've got below.</li>`;
  // Only offer things that aren't already in the kitchen
  const have = new Set(DB.state.pantry.map(p => p.id));
  document.getElementById("k-item").innerHTML = Object.entries(INGREDIENTS)
    .filter(([id]) => !have.has(id))
    .sort((a, b) => a[1][0].localeCompare(b[1][0]))
    .map(([id, [name]]) => `<option value="${id}">${name}</option>`).join("");
  setDefaultKeeps();
  refreshIcons();
}

function setDefaultKeeps() {
  const id = document.getElementById("k-item").value;
  if (id) document.getElementById("k-keeps").value = KEEPS_BY_SECTION[INGREDIENTS[id][2]] || 7;
}

function openKitchen() {
  if (!DEMO && !currentUser) {
    location.href = `login.html?next=${location.pathname.split("/").pop() || "index.html"}`;
    return;
  }
  drawKitchen();
  kitchenModal.classList.add("open");
}

const kitchenChanged = () => { drawKitchen(); dispatchEvent(new Event("kitchen-changed")); };

document.addEventListener("click", e => {
  if (e.target.closest("[data-open-kitchen]")) { e.preventDefault(); openKitchen(); }
});
kitchenModal.addEventListener("click", e => {
  if (e.target === kitchenModal || e.target.closest("[data-close]")) return kitchenModal.classList.remove("open");
  const rm = e.target.closest("[data-remove-item]");
  if (rm) {
    DB.update(s => { s.pantry = s.pantry.filter(p => p.id !== rm.dataset.removeItem); });
    kitchenChanged();
  }
});
document.addEventListener("keydown", e => { if (e.key === "Escape") kitchenModal.classList.remove("open"); });
document.getElementById("k-item").addEventListener("change", setDefaultKeeps);

document.getElementById("kitchenAdd").addEventListener("submit", e => {
  e.preventDefault();
  const id = document.getElementById("k-item").value;
  if (!id) return;
  const days = +document.getElementById("k-keeps").value;
  const amount = document.getElementById("k-amount").value.trim();
  DB.update(s => s.pantry.push({ id, amount, addedAt: Date.now(), badOn: addDays(startOfDay(), days).getTime() }));
  document.getElementById("k-amount").value = "";
  kitchenChanged();
  toast(`${ingName(id)} added.`);
});
