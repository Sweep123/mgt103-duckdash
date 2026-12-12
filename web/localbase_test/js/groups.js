/* Group Finder: real filters, join / leave / cancel, and posting a new split.
 * Everything is saved to the session through DB (db.js). */

const ui = {
  cat: new URLSearchParams(location.search).get("mine") === "1" ? "mine" : "all",
  spot: "any",
  sort: "soon",
  q: "",
};
const SORTS = {
  soon: (a, b) => a.pickupAt - b.pickupAt,
  cheap: (a, b) => perPerson(a) - perPerson(b),
  new: (a, b) => b.postedAt - a.postedAt,
};
const AV = ["av1", "av2", "av3", "av4"];
const avatars = ids => `<span class="avatars">${ids.map((id, i) => `<span class="${AV[i % 4]}" title="${USERS[id].name}">${USERS[id].initials}</span>`).join("")}</span>`;
const firstName = id => USERS[id].short.split(" ")[0];

/* ---------- Buttons depend on who you are in the split ---------- */
function actionButton(s, big) {
  const cls = `btn${big ? "" : " sm"}`;
  if (s.organizer === ME) return `<button class="${cls} secondary" data-act="cancel" data-id="${s.id}">Cancel split</button>`;
  if (s.members.includes(ME)) return `<button class="${cls} secondary" data-act="leave" data-id="${s.id}">Leave</button>`;
  if (spotsLeft(s) === 0) return `<button class="${cls}" disabled style="opacity:.5">Full</button>`;
  const label = big ? `${spotsLeft(s) === 1 ? "Take the last spot" : "Join"} · ${money(perPerson(s))}` : "Join";
  return `<button class="${cls}" data-act="join" data-id="${s.id}">${label}</button>`;
}

function featuredHTML(s) {
  const left = spotsLeft(s);
  const who = s.members.map(id => `<li>${avatars([id])}${id === ME ? "You" : USERS[id].short}${id === s.organizer ? ' <small class="muted">· bought it</small>' : ""}<em>${escapeHTML(s.share)}</em></li>`).join("")
    + Array.from({ length: left }, () => `<li class="open">${icon("plus", "ic-sm")}Open spot<em>${escapeHTML(s.share)}</em></li>`).join("");
  return `<article class="featured">
    <div class="main">
      <span class="badge" style="align-self:flex-start">${icon("timer", "ic-sm")} ${left === 1 ? "Last spot" : `${left} spots left`} · pickup ${pickupLabel(s.pickupAt).toLowerCase()}</span>
      <div class="top">
        <span class="food lg ${s.tint}">${icon(s.icon)}</span>
        <div><h2>${escapeHTML(s.item)}</h2><p class="from">${STORE_NAMES[s.store]} · posted by ${USERS[s.organizer].short} ${ago(s.postedAt)}</p></div>
      </div>
      <div class="price"><b>${money(perPerson(s))}</b><span>each for ${escapeHTML(s.share)}</span>${s.save > 0 ? `<span class="badge">You save ${money(s.save)}</span>` : ""}</div>
      <div class="spots"><i style="width:${s.members.length / s.ways * 100}%"></i></div>
      <div class="meta">
        <div>${icon("users")}<b>${left} of ${s.ways} spots left</b></div>
        <div>${icon("map-pin")}${s.spot}</div>
        <div>${icon("clock")}${pickupLabel(s.pickupAt)}</div>
      </div>
    </div>
    <aside>
      <h4>Who's in</h4>
      <ul class="who">${who}</ul>
      <div style="margin-top:18px">${actionButton(s, true)}</div>
      <p class="fine">Venmo ${firstName(s.organizer)} at pickup. Bring a bag.</p>
    </aside>
  </article>`;
}

function cardHTML(s) {
  const left = spotsLeft(s);
  const mine = s.members.includes(ME);
  return `<article class="card hover split${mine ? " mine" : ""}">
    <div class="split-top">
      <span class="food ${s.tint}">${icon(s.icon)}</span>
      <div><h3>${escapeHTML(s.item)}</h3><div class="from">${shortStore(s.store)} · ${ago(s.postedAt)}</div></div>
    </div>
    <div class="price"><b>${money(perPerson(s))}</b><span>each</span>${s.save > 0 ? `<span class="badge">−${money(s.save)}</span>` : ""}</div>
    <div class="spots"><i style="width:${s.members.length / s.ways * 100}%"></i></div>
    <div class="meta">
      <div>${icon("users")}${left > 0 ? `<b>${left} spot${left > 1 ? "s" : ""} left</b>&nbsp;of ${s.ways}` : "<b>Full</b>"}</div>
      <div>${icon("map-pin")}${s.spot}</div>
      <div>${icon("clock")}${pickupLabel(s.pickupAt)}</div>
    </div>
    <div class="split-foot">${avatars(s.members)}${mine ? '<span class="tag">You\'re in</span>' : ""}${actionButton(s, false)}</div>
  </article>`;
}

/* ---------- Render ---------- */
function render() {
  const all = DB.state.splits.filter(s => s.pickupAt > Date.now() - 60 * 60 * 1000); // hide old ones
  const mineOnly = ui.cat === "mine";
  const list = all
    .filter(s => ui.cat === "all" || mineOnly || s.cat === ui.cat)
    .filter(s => !mineOnly || s.members.includes(ME))
    .filter(s => ui.spot === "any" || s.spot === ui.spot)
    .filter(s => !ui.q || s.item.toLowerCase().includes(ui.q))
    .sort(SORTS[ui.sort]);

  // Featured = open split closest to filling up (then soonest), that you're not already in.
  const featured = mineOnly ? null : [...list]
    .filter(s => spotsLeft(s) > 0 && !s.members.includes(ME))
    .sort((a, b) => spotsLeft(a) - spotsLeft(b) || a.pickupAt - b.pickupAt)[0];
  const rest = list.filter(s => s !== featured);

  const open = all.filter(s => spotsLeft(s) > 0);
  const newest = Math.max(...DB.state.splits.map(s => s.postedAt));
  document.getElementById("gfTitle").innerHTML = mineOnly ? "Your splits" : 'Splits near <span class="squiggle">Stevens</span>';
  document.getElementById("gfSub").textContent = mineOnly
    ? "Everything you're in or organizing."
    : `${open.length} open right now. The newest one went up ${ago(newest)}.`;
  document.getElementById("featured").innerHTML = featured ? featuredHTML(featured) : "";
  document.getElementById("listTitle").textContent = featured ? "Everything else" : mineOnly ? "Yours" : "Splits";
  document.getElementById("count").textContent = `${rest.length} shown`;
  document.getElementById("splits").innerHTML = rest.length
    ? rest.map(cardHTML).join("")
    : `<p class="empty-note">${mineOnly ? "You're not in any splits yet." : "Nothing matches. Start one and people on your floor will see it."}</p>`;
  document.querySelectorAll("#gfChips .chip").forEach(c => c.classList.toggle("active", c.dataset.f === ui.cat));
  refreshIcons();
}

/* ---------- Filters ---------- */
document.getElementById("gfChips").addEventListener("click", e => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  ui.cat = chip.dataset.f;
  history.replaceState(null, "", ui.cat === "mine" ? "?mine=1" : location.pathname);
  render();
});
const spotSel = document.getElementById("gfSpot");
spotSel.insertAdjacentHTML("beforeend", PICKUP_SPOTS.map(s => `<option>${s}</option>`).join(""));
spotSel.onchange = () => { ui.spot = spotSel.value; render(); };
document.getElementById("gfSort").onchange = e => { ui.sort = e.target.value; render(); };
document.getElementById("gfSearch").oninput = e => { ui.q = e.target.value.trim().toLowerCase(); render(); };

/* ---------- Join / leave / cancel ---------- */
document.querySelector("main").addEventListener("click", e => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const s = DB.state.splits.find(x => x.id === b.dataset.id);
  if (!s) return;
  if (b.dataset.act === "join" && spotsLeft(s) > 0) {
    DB.update(() => s.members.push(ME));
    toast(`You're in. Venmo ${firstName(s.organizer)} ${money(perPerson(s))} at pickup.`);
  } else if (b.dataset.act === "leave") {
    DB.update(() => { s.members = s.members.filter(m => m !== ME); });
    toast(`You left the split. ${firstName(s.organizer)} gets a ping.`);
  } else if (b.dataset.act === "cancel") {
    if (!confirm(`Cancel "${s.item}"? Everyone in it gets a heads-up.`)) return;
    DB.update(st => { st.splits = st.splits.filter(x => x.id !== s.id); });
    toast("Split cancelled.");
  }
  render();
});

/* ---------- Start a split popup ---------- */
const modal = document.getElementById("splitModal");
const $ = id => document.getElementById(id);
$("sp-store").innerHTML = Object.entries(STORE_NAMES).map(([id, n]) => `<option value="${id}">${n}</option>`).join("");
$("sp-spot").innerHTML = PICKUP_SPOTS.map(s => `<option>${s}</option>`).join("");
$("sp-day").innerHTML = Array.from({ length: 7 }, (_, i) => {
  const d = addDays(new Date(), i);
  return `<option value="${i}">${i === 0 ? "Today" : i === 1 ? "Tomorrow" : d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</option>`;
}).join("");

const parseTotal = () => parseFloat($("sp-total").value.replace(/[$,\s]/g, ""));
function updateCalc() {
  const total = parseTotal(), ways = +$("sp-ways").value;
  $("sp-each").textContent = total > 0 ? money(Math.ceil(total / ways * 100 - 1e-9) / 100) : "—";
  $("sp-each-note").textContent = $("sp-share").value.trim() ? `for ${$("sp-share").value.trim()} each` : "";
}
["sp-total", "sp-ways", "sp-share"].forEach(id => $(id).addEventListener("input", updateCalc));

function openModal() {
  $("splitForm").reset();
  $("sp-error").hidden = true;
  updateCalc();
  modal.classList.add("open");
  $("sp-item").focus();
}
const closeModal = () => modal.classList.remove("open");
$("openSplit").onclick = openModal;
modal.addEventListener("click", e => { if (e.target === modal || e.target.closest("[data-close]")) closeModal(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });

$("splitForm").addEventListener("submit", e => {
  e.preventDefault();
  const fail = msg => { $("sp-error").textContent = msg; $("sp-error").hidden = false; };
  const item = $("sp-item").value.trim();
  const total = parseTotal();
  const ways = +$("sp-ways").value;
  const [h, m] = $("sp-time").value.split(":").map(Number);
  const pickup = addDays(startOfDay(), +$("sp-day").value);
  pickup.setHours(h || 0, m || 0, 0, 0);

  if (!item) return fail("What are you buying?");
  if (!(total > 0) || total > 1000) return fail("Add the total price so everyone knows their share.");
  if (pickup.getTime() < Date.now()) return fail("That pickup time already passed.");

  const cat = $("sp-cat").value;
  DB.update(s => s.splits.unshift({
    id: `s-${Date.now()}`, item, cat, store: $("sp-store").value, total, ways,
    share: $("sp-share").value.trim() || `1/${ways}`, save: 0, organizer: ME, members: [ME],
    icon: SPLIT_CATS[cat][0], tint: SPLIT_CATS[cat][1],
    spot: $("sp-spot").value, pickupAt: pickup.getTime(), postedAt: Date.now(),
  }));
  closeModal();
  ui.cat = "all";
  render();
  toast("Posted. You'll get a ping when people join.");
});

render();
