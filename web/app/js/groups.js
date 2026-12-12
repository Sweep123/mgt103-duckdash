/*
 * Group Finder. Where the splits come from depends on who's looking:
 *   demo       → the sample splits in db.js (this tab only, nothing saved)
 *   logged in  → Firestore "splits"
 *   logged out → nothing; a "log in to see splits" message. Start a split goes to login.html
 *
 * This is a plain script so the demo works anywhere (even opened straight from
 * the folder). js/groups-live.js calls startLiveGroups() once someone logs in.
 *
 * Delete: admins can delete any split, everyone else only their own.
 * Report: the "⋯" menu on each split adds 1 to its reportedCount (shown on admin.html).
 * Split names go through isClean() from js/word-filter.js before saving.
 * Passwords: a split can have one. In Firestore it lives in splits/{id}/private/lock,
 *   which only the owner and admins can read; joining writes your guess to
 *   splits/{id}/joins/{you} and the database rules check it.
 * Kicking: the owner (or an admin) can remove members under ⋯ → Manage members.
 *   Removed people go on the split's "kicked" list and can't join again.
 */
let fb = null; // set by startLiveGroups(): { auth, db, A, F } from firebase.js

let source = DEMO ? "demo" : "guest"; // becomes "live" once we know someone's logged in
let splits = source === "demo" ? DB.state.splits : [];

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
const $ = id => document.getElementById(id);

/* ---------- Food icon + category, guessed from the item name ---------- */
const LOOKS = [
  [/chicken|turkey|drumstick/i, "meat", "drumstick", "c2"], [/beef|pork|steak|sausage/i, "meat", "beef", "c2"],
  [/egg/i, "dairy", "egg", "c3"], [/yogurt|milk/i, "dairy", "milk", "c3"], [/cheese|mozzarella|cheddar/i, "dairy", "pizza", "c5"],
  [/banana/i, "produce", "banana", "c5"], [/spinach|lettuce|greens|kale/i, "produce", "leafy-green", "c4"],
  [/apple|avocado|tomato|pepper|onion|carrot|fruit|veg/i, "produce", "carrot", "c4"],
  [/bean|chickpea|lentil/i, "pantry", "bean", "c1"],
];
function look(item) {
  const hit = LOOKS.find(([re]) => re.test(item));
  return hit ? { cat: hit[1], icon: hit[2], tint: hit[3] } : { cat: "pantry", icon: "wheat", tint: "c1" };
}

/* ---------- People: sample users from db.js, real ones from Firestore "users" ---------- */
const people = {}; // uid -> { name, short, initials }
function person(id) {
  if (id === myId()) return DEMO ? { ...USERS[ME], name: "You", short: "You" }
    : { name: "You", short: "You", initials: initials(currentUser.name), stevens: isStevens(currentUser.email) };
  if (USERS[id]) return USERS[id];
  return people[id] || { name: "Someone", short: "Someone", initials: "?" };
}
async function loadNames(ids) {
  const missing = [...new Set(ids)].filter(id => !USERS[id] && !people[id] && id !== myId());
  if (!missing.length) return;
  await Promise.all(missing.map(async id => {
    const snap = await fb.F.getDoc(fb.F.doc(fb.db, "users", id));
    const name = snap.exists() ? snap.data().name : "Someone";
    const stevens = snap.exists() && isStevens(snap.data().email);
    const parts = name.split(/\s+/);
    people[id] = { name, short: parts[1] ? `${parts[0]} ${parts[1][0]}.` : parts[0], initials: initials(name), stevens };
  }));
  render();
}

const AV = ["av1", "av2", "av3", "av4"];
const avatars = ids => `<span class="avatars">${ids.map((id, i) => `<span class="${AV[i % 4]}" title="${escapeHTML(person(id).name)}">${escapeHTML(person(id).initials)}</span>`).join("")}</span>`;
const firstName = id => person(id).short.split(" ")[0];
const storeName = id => STORE_NAMES[id] || id;
const isAdminUser = () => !DEMO && !!currentUser?.admin;
const canDelete = s => isAdminUser() || (!!myId() && s.organizer === myId());
const canManage = canDelete; // same people: the owner, or an admin
const isLocked = s => !!(s.locked || s.password);
const wasKicked = s => !!myId() && (s.kicked || []).includes(myId());
const lockTag = s => isLocked(s) ? ` <span class="lock-tag" title="Needs a password to join">${icon("lock", "ic-sm")}</span>` : "";

// Splits this browser already reported, so the menu says "Reported" instead
const REPORTED_KEY = "duckdash:reported";
const reported = new Set(JSON.parse(localStorage.getItem(REPORTED_KEY) || "[]"));

/* ---------- Buttons depend on who you are in the split ---------- */
function actionButton(s, big) {
  const cls = `btn${big ? "" : " sm"}`;
  const me = myId();
  if (me && s.organizer === me) return `<span class="tag">Your split</span>`;
  if (me && s.members.includes(me)) {
    return DEMO ? `<button class="${cls} secondary" data-act="leave" data-id="${s.id}">Leave</button>` : "";
  }
  if (wasKicked(s)) return `<button class="${cls}" disabled style="opacity:.5" title="The owner removed you from this split">Removed</button>`;
  if (spotsLeft(s) <= 0) return `<button class="${cls}" disabled style="opacity:.5">Full</button>`;
  const lock = isLocked(s) ? icon("lock", "ic-sm") + " " : "";
  const label = lock + (big ? `${spotsLeft(s) === 1 ? "Take the last spot" : "Join"} · ${money(perPerson(s))}` : "Join");
  return `<button class="${cls}" data-act="join" data-id="${s.id}">${label}</button>`;
}

// Delete button: every split for admins, only your own for everyone else
const deleteButton = (s, big) => canDelete(s)
  ? `<button class="btn ${big ? "" : "sm "}danger-ghost" data-act="delete" data-id="${s.id}">${icon("trash-2", "ic-sm")} Delete</button>` : "";

// The "⋯" menu: "Manage members" for the owner (and admins), "Report" for everyone else
function moreMenu(s) {
  const own = !!myId() && s.organizer === myId();
  const done = reported.has(s.id);
  const items = (canManage(s) ? `<button role="menuitem" data-act="manage" data-id="${s.id}">${icon("users", "ic-sm")} Manage members</button>` : "")
    + (own ? "" : `<button role="menuitem" data-act="report" data-id="${s.id}" ${done ? "disabled" : ""}>${icon("flag", "ic-sm")} ${done ? "Reported" : "Report"}</button>`);
  return `<div class="more">
    <button class="more-btn" data-act="menu" aria-label="More options" aria-haspopup="true">⋯</button>
    <div class="more-menu" role="menu">${items}</div>
  </div>`;
}

function featuredHTML(s) {
  const left = spotsLeft(s);
  const share = s.share ? escapeHTML(s.share) : "";
  const who = s.members.map(id => `<li>${avatars([id])}${escapeHTML(person(id).short)}${person(id).stevens ? ` <span class="student-dot" title="Stevens student">${icon("graduation-cap", "ic-sm")}</span>` : ""}${id === s.organizer ? ' <small class="muted">· bought it</small>' : ""}<em>${share}</em></li>`).join("")
    + Array.from({ length: Math.max(left, 0) }, () => `<li class="open">${icon("plus", "ic-sm")}Open spot<em>${share}</em></li>`).join("");
  return `<article class="featured">
    ${moreMenu(s)}
    <div class="main">
      <span class="badge" style="align-self:flex-start">${icon("timer", "ic-sm")} ${left === 1 ? "Last spot" : `${left} spots left`} · pickup ${pickupLabel(s.pickupAt).toLowerCase()}</span>
      <div class="top">
        <span class="food lg ${s.tint}">${icon(s.icon)}</span>
        <div><h2>${escapeHTML(s.item)}${lockTag(s)}</h2><p class="from">${escapeHTML(storeName(s.store))} · posted by ${escapeHTML(person(s.organizer).short)} ${ago(s.postedAt)}</p></div>
      </div>
      <div class="price"><b>${money(perPerson(s))}</b><span>each${share ? ` for ${share}` : ""}</span>${s.save > 0 ? `<span class="badge">You save ${money(s.save)}</span>` : ""}</div>
      <div class="spots"><i style="width:${s.members.length / s.ways * 100}%"></i></div>
      <div class="meta">
        <div>${icon("users")}<b>${left} of ${s.ways} spots left</b></div>
        <div>${icon("map-pin")}${escapeHTML(s.spot)}</div>
        <div>${icon("clock")}${pickupLabel(s.pickupAt)}</div>
      </div>
    </div>
    <aside>
      <h4>Who's in</h4>
      <ul class="who">${who}</ul>
      <div class="featured-actions">${actionButton(s, true)}${deleteButton(s, true)}</div>
      <p class="fine">Venmo ${escapeHTML(firstName(s.organizer))} at pickup. Bring a bag.</p>
    </aside>
  </article>`;
}

function cardHTML(s) {
  const left = spotsLeft(s);
  const mine = myId() && s.members.includes(myId());
  return `<article class="card hover split${mine ? " mine" : ""}">
    ${moreMenu(s)}
    <div class="split-top">
      <span class="food ${s.tint}">${icon(s.icon)}</span>
      <div><h3>${escapeHTML(s.item)}${lockTag(s)}</h3><div class="from">${escapeHTML(shortStore(s.store) || storeName(s.store))} · ${ago(s.postedAt)}</div></div>
    </div>
    <div class="price"><b>${money(perPerson(s))}</b><span>each</span>${s.save > 0 ? `<span class="badge">−${money(s.save)}</span>` : ""}</div>
    <div class="spots"><i style="width:${s.members.length / s.ways * 100}%"></i></div>
    <div class="meta">
      <div>${icon("users")}${left > 0 ? `<b>${left} spot${left > 1 ? "s" : ""} left</b>&nbsp;of ${s.ways}` : "<b>Full</b>"}</div>
      <div>${icon("map-pin")}${escapeHTML(s.spot)}</div>
      <div>${icon("clock")}${pickupLabel(s.pickupAt)}</div>
    </div>
    <div class="split-foot">${avatars(s.members)}${mine && s.organizer !== myId() ? '<span class="tag">You\'re in</span>' : ""}${actionButton(s, false)}${deleteButton(s, false)}</div>
  </article>`;
}

/* ---------- Render ---------- */
function render() {
  const me = myId();
  const all = splits
    .map(s => ({ ...s, ...look(s.item) }))
    .filter(s => s.pickupAt > Date.now() - 60 * 60 * 1000); // hide old ones
  const mineOnly = ui.cat === "mine";
  const list = all
    .filter(s => ui.cat === "all" || mineOnly || s.cat === ui.cat)
    .filter(s => !mineOnly || (me && s.members.includes(me)))
    .filter(s => ui.spot === "any" || s.spot === ui.spot)
    .filter(s => !ui.q || s.item.toLowerCase().includes(ui.q))
    .sort(SORTS[ui.sort]);

  // Featured = open split closest to filling up (then soonest), that you're not already in.
  const featured = mineOnly ? null : [...list]
    .filter(s => spotsLeft(s) > 0 && !(me && s.members.includes(me)))
    .sort((a, b) => spotsLeft(a) - spotsLeft(b) || a.pickupAt - b.pickupAt)[0];
  const rest = list.filter(s => s !== featured);

  const open = all.filter(s => spotsLeft(s) > 0);
  const newest = Math.max(0, ...all.map(s => s.postedAt));
  $("gfTitle").innerHTML = mineOnly ? "Your splits" : 'Splits near <span class="squiggle">Stevens</span>';
  $("gfSub").textContent = source === "guest" ? "Log in to see who's splitting what near you."
    : mineOnly ? (me ? "Everything you're in or organizing." : "Log in to see your splits.")
    : open.length ? `${open.length} open right now. The newest one went up ${ago(newest)}.` : "No open splits right now. Start the first one.";
  $("featured").innerHTML = featured ? featuredHTML(featured) : "";
  $("listTitle").textContent = featured ? "Everything else" : mineOnly ? "Yours" : "Splits";
  $("count").textContent = `${rest.length} shown`;
  $("splits").innerHTML = source === "guest"
    ? `<div class="empty-note">Splits are only visible to people with an account.<div class="empty-actions"><a class="btn sm" href="login.html?next=groups.html">Log in</a><a class="btn sm secondary" href="signup.html">Sign up</a></div></div>`
    : rest.length
      ? rest.map(cardHTML).join("")
      : `<p class="empty-note">${mineOnly ? "You're not in any splits yet." : splits.length ? "Nothing matches. Try another filter." : "No splits yet. Start the first one and people on your floor will see it."}</p>`;
  document.querySelectorAll("#gfChips .chip").forEach(c => c.classList.toggle("active", c.dataset.f === ui.cat));
  if (manageId) drawManage();
  refreshIcons();
}

/* ---------- Firestore ---------- */
// Turn a Firestore doc into the shape the page uses
function fromDoc(d) {
  const x = d.data({ serverTimestamps: "estimate" });
  const ms = t => (t?.toMillis ? t.toMillis() : Number(t) || Date.now());
  return {
    id: d.id, item: x.item, store: x.store, total: x.totalPrice, ways: x.spots, spot: x.pickup,
    pickupAt: ms(x.when), organizer: x.createdBy, members: x.members || [], postedAt: ms(x.createdAt),
    reportedCount: x.reportedCount || 0, locked: !!x.locked, kicked: x.kicked || [],
  };
}

// Called by js/groups-live.js when a logged-in user opens the page.
async function startLiveGroups(firebase) {
  fb = firebase;
  source = "live";
  splits = [];
  render();
  fb.F.onSnapshot(fb.F.collection(fb.db, "splits"), snap => {
    splits = snap.docs.map(fromDoc);
    render();
    loadNames(splits.flatMap(s => [s.organizer, ...s.members, ...s.kicked]));
  }, err => toast(`Couldn't load splits (${err.code || err.message}).`));
}

// Join in Firestore, checking there's still room at the moment you click.
async function joinLive(id) {
  const { F, db } = fb;
  const ref = F.doc(db, "splits", id);
  await F.runTransaction(db, async t => {
    const snap = await t.get(ref);
    const x = snap.data();
    if (x.members.includes(currentUser.uid)) return;
    if (x.members.length >= x.spots) throw new Error("That split just filled up.");
    t.update(ref, { members: F.arrayUnion(currentUser.uid) });
  });
}

// Delete a split, plus its password docs if it has them (only the owner/admin can see those)
async function deleteLive(s) {
  const { F, db } = fb;
  const ref = F.doc(db, "splits", s.id);
  const batch = F.writeBatch(db);
  if (s.locked) {
    batch.delete(F.doc(ref, "private", "lock"));
    (await F.getDocs(F.collection(ref, "joins"))).forEach(d => batch.delete(d.ref));
  }
  batch.delete(ref);
  await batch.commit();
}

const toLogin = () => { location.href = "login.html?next=groups.html"; };

/* ---------- Filters ---------- */
$("gfChips").addEventListener("click", e => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  ui.cat = chip.dataset.f;
  history.replaceState(null, "", ui.cat === "mine" ? "?mine=1" : location.pathname);
  render();
});
$("gfSpot").insertAdjacentHTML("beforeend", PICKUP_SPOTS.map(s => `<option>${s}</option>`).join(""));
$("gfSpot").onchange = e => { ui.spot = e.target.value; render(); };
$("gfSort").onchange = e => { ui.sort = e.target.value; render(); };
$("gfSearch").oninput = e => { ui.q = e.target.value.trim().toLowerCase(); render(); };

/* ---------- Buttons on the splits: join, leave, delete, ⋯ menu, report ---------- */
// Close any open "⋯" menu when clicking elsewhere
document.addEventListener("click", e => {
  if (!e.target.closest(".more")) document.querySelectorAll(".more.open").forEach(m => m.classList.remove("open"));
});

document.querySelector("main").addEventListener("click", async e => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const act = b.dataset.act;

  if (act === "menu") {
    const more = b.closest(".more");
    document.querySelectorAll(".more.open").forEach(m => { if (m !== more) m.classList.remove("open"); });
    return more.classList.toggle("open");
  }
  document.querySelectorAll(".more.open").forEach(m => m.classList.remove("open")); // picked something: close the menu
  if (source === "guest") return toLogin();
  const s = splits.find(x => x.id === b.dataset.id);
  if (!s) return;
  const who = firstName(s.organizer);

  if (act === "delete") {
    if (!canDelete(s)) return;
    if (!(await confirmBox("Delete this split?", "This can't be undone.", "Delete"))) return;
    if (source === "live") {
      try { await deleteLive(s); } catch (err) { return toast(`Couldn't delete it (${err.code || err.message}).`); }
    } else {
      DB.update(st => { st.splits = st.splits.filter(x => x.id !== s.id); });
      splits = DB.state.splits;
      render();
    }
    return toast("Split deleted.");
  }

  if (act === "report") {
    if (reported.has(s.id)) return;
    if (source === "live") {
      try { await fb.F.updateDoc(fb.F.doc(fb.db, "splits", s.id), { reportedCount: fb.F.increment(1) }); } catch (err) { return toast(`Couldn't report it (${err.code || err.message}).`); }
    } else {
      DB.update(() => { s.reportedCount = (s.reportedCount || 0) + 1; });
    }
    reported.add(s.id);
    localStorage.setItem(REPORTED_KEY, JSON.stringify([...reported]));
    render();
    return toast("Thanks. An admin will take a look.");
  }

  if (act === "manage") return openManage(s.id);
  if (act === "join" && isLocked(s)) return openJoin(s);

  if (source === "live") { // the only other action on real splits is Join
    b.disabled = true;
    try {
      await joinLive(s.id);
      toast(`You're in. Venmo ${who} ${money(perPerson(s))} at pickup.`);
    } catch (err) {
      toast(err.message);
      b.disabled = false;
    }
    return; // onSnapshot redraws the page
  }

  // Demo: change the local sample data
  if (act === "join" && spotsLeft(s) > 0) {
    DB.update(() => s.members.push(ME));
    toast(`You're in. Venmo ${who} ${money(perPerson(s))} at pickup.`);
  } else if (act === "leave") {
    DB.update(() => { s.members = s.members.filter(m => m !== ME); });
    toast(`You left the split. ${who} gets a ping.`);
  }
  render();
});

/* ---------- Joining a split that has a password ---------- */
const joinModal = $("joinModal");
let joinTarget = null;

function openJoin(s) {
  joinTarget = s;
  $("joinForm").reset();
  $("join-error").hidden = true;
  $("joinSub").textContent = DEMO
    ? `Ask ${firstName(s.organizer)} for it. (Demo hint: it's "duck".)`
    : `Ask ${firstName(s.organizer)}, who posted it.`;
  joinModal.classList.add("open");
  $("join-password").focus();
}

$("joinForm").addEventListener("submit", async e => {
  e.preventDefault();
  const s = joinTarget;
  const guess = $("join-password").value.trim();
  const fail = msg => { $("join-error").textContent = msg; $("join-error").hidden = false; };
  if (!guess) return fail("Enter the password.");

  if (source === "live") {
    const { F, db } = fb;
    $("joinSubmit").disabled = true;
    try {
      // The database rules only accept this if the password matches.
      await F.setDoc(F.doc(db, "splits", s.id, "joins", currentUser.uid), { password: guess, at: F.serverTimestamp() });
    } catch (err) {
      $("joinSubmit").disabled = false;
      return fail(err.code === "permission-denied" ? "Wrong password." : `Couldn't check it (${err.code || err.message}).`);
    }
    try {
      await joinLive(s.id);
    } catch (err) {
      $("joinSubmit").disabled = false;
      return fail(err.message);
    }
    $("joinSubmit").disabled = false;
  } else {
    if (guess !== s.password) return fail("Wrong password.");
    DB.update(() => s.members.push(ME));
    render();
  }
  joinModal.classList.remove("open");
  toast(`You're in. Venmo ${firstName(s.organizer)} ${money(perPerson(s))} at pickup.`);
});

/* ---------- Manage members (owner or admin) ---------- */
const manageModal = $("manageModal");
let manageId = null;       // which split the popup is showing
let managePassword = null; // its password, for the owner to share

async function openManage(id) {
  const s = splits.find(x => x.id === id);
  manageId = id;
  managePassword = null;
  if (isLocked(s)) {
    if (source === "live") {
      try {
        const snap = await fb.F.getDoc(fb.F.doc(fb.db, "splits", id, "private", "lock"));
        managePassword = snap.exists() ? snap.data().password : "(missing)";
      } catch { managePassword = "(couldn't load it)"; }
    } else {
      managePassword = s.password;
    }
  }
  drawManage();
  manageModal.classList.add("open");
}

function drawManage() {
  const s = splits.find(x => x.id === manageId);
  if (!s) { manageModal.classList.remove("open"); manageId = null; return; }
  $("manageSub").textContent = `${s.item} · ${s.members.length} of ${s.ways} spots taken`;
  const pw = isLocked(s)
    ? `<div class="pw-box">${icon("lock", "ic-sm")}<span>Password: <b>${escapeHTML(managePassword ?? "…")}</b><small>Share it with people you want in.</small></span></div>`
    : `<p class="muted">No password, so anyone can join.</p>`;
  const rows = s.members.map(id => `<li>${avatars([id])}<span>${escapeHTML(person(id).name)}${id === s.organizer ? ' <small class="muted">· owner</small>' : ""}</span>${id === s.organizer ? "" : `<button class="btn sm danger-ghost" data-kick="${id}">Remove</button>`}</li>`).join("");
  const kicked = (s.kicked || []).length
    ? `<p class="muted kicked-note">Removed, can't rejoin: ${s.kicked.map(id => escapeHTML(person(id).name)).join(", ")}</p>` : "";
  $("manageBody").innerHTML = `${pw}<ul class="manage-list">${rows}</ul>${kicked}`;
  refreshIcons();
}

$("manageBody").addEventListener("click", async e => {
  const b = e.target.closest("[data-kick]");
  if (!b) return;
  const s = splits.find(x => x.id === manageId);
  const uid = b.dataset.kick;
  const name = person(uid).name;
  if (!(await confirmBox(`Remove ${name}?`, "They'll be taken out of this split and can't join it again.", "Remove"))) return;
  if (source === "live") {
    try {
      await fb.F.updateDoc(fb.F.doc(fb.db, "splits", s.id), { members: fb.F.arrayRemove(uid), kicked: fb.F.arrayUnion(uid) });
    } catch (err) { return toast(`Couldn't remove them (${err.code || err.message}).`); }
  } else {
    DB.update(() => { s.members = s.members.filter(m => m !== uid); s.kicked = [...(s.kicked || []), uid]; });
    render();
  }
  toast(`${name} was removed.`);
});

// Closing the two popups
[joinModal, manageModal].forEach(m => m.addEventListener("click", e => {
  if (e.target === m || e.target.closest("[data-close]")) { m.classList.remove("open"); if (m === manageModal) manageId = null; }
}));
document.addEventListener("keydown", e => {
  if (e.key !== "Escape" || document.getElementById("confirmBox").classList.contains("open")) return;
  joinModal.classList.remove("open");
  manageModal.classList.remove("open");
  manageId = null;
});

/* ---------- Start a split popup ---------- */
const modal = $("splitModal");
$("sp-store").innerHTML = Object.entries(STORE_NAMES).map(([id, n]) => `<option value="${id}">${n}</option>`).join("");
$("sp-spot").innerHTML = PICKUP_SPOTS.map(s => `<option>${s}</option>`).join("");
$("sp-day").innerHTML = Array.from({ length: 7 }, (_, i) => {
  const d = addDays(new Date(), i);
  return `<option value="${i}">${i === 0 ? "Today" : i === 1 ? "Tomorrow" : d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</option>`;
}).join("");

const parseTotal = () => parseFloat($("sp-total").value.replace(/[$,\s]/g, ""));
function updateCalc() {
  const total = parseTotal();
  $("sp-each").textContent = total > 0 ? money(Math.ceil(total / +$("sp-ways").value * 100 - 1e-9) / 100) : "—";
}
["sp-total", "sp-ways"].forEach(id => $(id).addEventListener("input", updateCalc));

function openModal() {
  if (source === "guest") return toLogin();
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

$("splitForm").addEventListener("submit", async e => {
  e.preventDefault();
  const fail = msg => { $("sp-error").textContent = msg; $("sp-error").hidden = false; };
  const item = $("sp-item").value.trim();
  const total = parseTotal();
  const ways = +$("sp-ways").value;
  const [h, m] = $("sp-time").value.split(":").map(Number);
  const pickup = addDays(startOfDay(), +$("sp-day").value);
  pickup.setHours(h || 0, m || 0, 0, 0);

  if (!item) return fail("What are you buying?");
  const password = $("sp-password").value.trim();
  if (!isClean(item) || !isClean(password)) return fail("That name isn't allowed. Please choose another.");
  if (!(total > 0) || total > 1000) return fail("Add the total price so everyone knows their share.");
  if (pickup.getTime() < Date.now()) return fail("That pickup time already passed.");

  const split = { item, store: $("sp-store").value, total, ways, spot: $("sp-spot").value, pickupAt: pickup.getTime() };
  if (source === "live") {
    const { F, db } = fb;
    try {
      // The split and (if there is one) its password, saved together
      const ref = F.doc(F.collection(db, "splits"));
      const batch = F.writeBatch(db);
      batch.set(ref, {
        item, store: split.store, totalPrice: total, spots: ways, pickup: split.spot,
        when: F.Timestamp.fromDate(pickup), createdBy: currentUser.uid, members: [currentUser.uid],
        createdAt: F.serverTimestamp(), locked: !!password,
      });
      if (password) batch.set(F.doc(ref, "private", "lock"), { password });
      await batch.commit();
    } catch (err) {
      return fail(`Couldn't post it (${err.code || err.message}).`);
    }
  } else {
    DB.update(s => s.splits.unshift({ ...split, id: `s-${Date.now()}`, organizer: ME, members: [ME], postedAt: Date.now(), ...(password ? { password } : {}) }));
    splits = DB.state.splits;
  }
  closeModal();
  ui.cat = "all";
  render();
  toast("Posted. You'll get a ping when people join.");
});

/* ---------- Start ---------- */
render(); // demo or sample splits right away
