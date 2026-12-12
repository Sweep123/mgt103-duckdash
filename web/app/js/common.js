/*
 * common.js: shared pieces used on every page. Loads after db.js.
 * Duck logo, top nav, demo banner, footer, toast, profile menu, hamburger
 * menu, chip toggles and icon rendering. Each page sets <body data-page="...">
 * so the right tab is highlighted. Edit the nav or footer here and every page updates.
 *
 * DEMO MODE: decided in db.js (DEMO). In the demo nothing talks to Firebase and
 * pages use db.js's sample data, which only lives in this tab.
 *
 * Icons come from Lucide (loaded from unpkg before this file).
 * Write them as <i data-lucide="egg"></i> or with icon("egg"),
 * then call refreshIcons() after adding new HTML.
 */

/* ---------- Entering / leaving the demo ---------- */
const TOUR_KEY = "duckdash:tour"; // current tour step, or "done"
if (DEMO_PARAM === "1") localStorage.setItem(TOUR_KEY, "0"); // start the tour from the beginning
if (DEMO_PARAM !== null) history.replaceState(null, "", location.pathname);

/* ---------- Who's using the site ---------- */
// In the demo you're always John Doe. Otherwise firebase.js calls setUser() once it knows.
let currentUser = null;
const myId = () => (DEMO ? ME : currentUser?.uid);
// Anyone who signed up with a @stevens.edu address gets a student badge.
const isStevens = email => /@stevens\.edu$/i.test(email || "");
const STUDENT_BADGE = `<span class="badge student-badge">${'<i data-lucide="graduation-cap" class="ic-sm"></i>'} Stevens student</span>`;
const initials = name => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("") || "?";

const NAV_TABS = [
  ["home", "index.html", "Home"],
  ["groups", "groups.html", "Group Finder"],
  ["planner", "planner.html", "Meal Planner"],
  ["recipes", "recipes.html", "Recipes"],
  ["stores", "stores.html", "Store Rankings"],
];

function icon(name, cls = "") {
  return `<i data-lucide="${name}"${cls ? ` class="${cls}"` : ""}></i>`;
}
function refreshIcons() {
  if (window.lucide) window.lucide.createIcons();
}

// The duck. Used in the logo, the footer and the home page.
const DUCK_SPRITE = `
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <symbol id="duck" viewBox="0 0 40 40">
    <path d="M14 10a7 7 0 0 1 13.4 2.8c-.1.8.4 1.5 1.1 1.7l3.5 1c.9.3.9 1.5 0 1.8l-3.2 1.2c3.2 1.6 5.2 4.6 5.2 8.2 0 5.3-5.6 8.3-13 8.3S6 32 6 26.5c0-2 1-3.4 2.6-3.8 2.3-.6 4.6.6 6.6.3 1.6-.2 2.2-1.3 1.2-2.6A7 7 0 0 1 14 10z" fill="#1F3D2B"/>
    <circle cx="21.5" cy="11.5" r="1.6" fill="#F7F4EC"/>
    <path d="M13 27c3 2.5 8 2.5 12 0" stroke="#3E7C59" stroke-width="2" fill="none" stroke-linecap="round"/>
  </symbol>
</svg>`;

const LOGO = `<span class="logo-mark"><svg width="28" height="28"><use href="#duck"/></svg></span><span>Duck<em>Dash</em></span>`;

function navTabs(current) {
  const tabs = NAV_TABS.map(([id, href, label]) =>
    `<a class="tab${id === current ? " active" : ""}" href="${href}"${id === current ? ' aria-current="page"' : ""}>${label}</a>`
  ).join("");
  return DEMO ? tabs : tabs + `<a class="tab" href="index.html?demo=1">Demo</a>`;
}

const DEMO_BANNER = `
<div class="demo-banner">
  <div class="wrap">
    <span>${icon("eye", "ic-sm")} You're exploring the DuckDash demo. Nothing here is saved.</span>
    <span class="demo-actions">
      <button id="restartTour">${icon("rotate-ccw", "ic-sm")} Restart tour</button>
      <a href="index.html?demo=0">Exit demo</a>
      <a class="btn sm amber" href="signup.html?demo=0">Create an account</a>
    </span>
  </div>
</div>`;

// Profile menu contents: demo account, or the logged-in user (filled in by setUser)
function profileMenuHTML(user) {
  if (DEMO) {
    return `<div class="who"><b>${USERS[ME].name}</b><small>Demo account</small>${STUDENT_BADGE}</div>
      <a href="groups.html?mine=1">My splits</a>
      <a href="recipes.html?tab=mine">Saved recipes</a>
      <a href="index.html?demo=0">Exit demo</a>`;
  }
  if (!user) return "";
  return `<div class="who"><b>${escapeHTML(user.name)}</b><small>${escapeHTML(user.email)}</small>${isStevens(user.email) ? STUDENT_BADGE : ""}${user.admin ? `<span class="badge admin-badge">${'<i data-lucide="shield-check" class="ic-sm"></i>'} Admin</span>` : ""}</div>
    <a href="groups.html?mine=1">My splits</a>
    ${user.admin ? '<a href="admin.html">Admin: all splits</a>' : ""}
    <a href="#" id="logoutBtn">Log out</a>`;
}

function headerHTML(current) {
  return `
<header class="nav">
  ${DEMO ? DEMO_BANNER : ""}
  <div class="wrap">
    <a href="index.html" class="logo" aria-label="DuckDash home">${LOGO}</a>
    <div class="nav-right">
      <nav class="tabs" aria-label="Main">${navTabs(current)}</nav>
      <a class="btn sm amber nav-login" id="navLogin" href="login.html" ${DEMO ? "hidden" : ""}>Log in</a>
      <button class="profile" id="profileBtn" aria-label="Profile" ${DEMO ? "" : "hidden"}>
        <span id="profileInitials">${DEMO ? USERS[ME].initials : ""}</span>
        <div class="profile-menu" id="profileMenu">${profileMenuHTML(null)}</div>
      </button>
      <button class="hamburger" id="hamburger" aria-label="Open menu">${icon("menu")}</button>
    </div>
  </div>
  <div class="mobile-menu" id="mobileMenu"><div class="wrap">${navTabs(current)}</div></div>
</header>`;
}

const FOOTER_HTML = `
<footer>
  <div class="wrap">
    <div>
      <div class="logo">${LOGO}</div>
      <p>Made by four Stevens students who got tired of throwing out half a bag of spinach every week.</p>
    </div>
    <div><h4>The app</h4><a href="groups.html">Group Finder</a><a href="planner.html">Meal Planner</a><a href="recipes.html">Recipes</a><a href="stores.html">Store Rankings</a></div>
    <div><h4>Questions</h4><a href="#">How pickups work</a><a href="#">What if someone flakes?</a><a href="#">Email us</a></div>
    <div class="copy"><span>© 2026 DuckDash · Hoboken, NJ · MGT 103 project</span><span>${DEMO ? "Demo: sample data only, nothing is saved." : "Store ratings and prices are examples for now."}</span></div>
  </div>
</footer>
<div class="toast" id="toast" role="status"></div>`;

/* ---------- Inject shared layout ---------- */
document.body.insertAdjacentHTML("afterbegin", DUCK_SPRITE + headerHTML(document.body.dataset.page));
document.body.insertAdjacentHTML("beforeend", FOOTER_HTML);

// Called by firebase.js with { uid, name, email } or null. Does nothing in the demo.
function setUser(user) {
  if (DEMO) return;
  currentUser = user;
  document.getElementById("navLogin").hidden = !!user;
  document.getElementById("profileBtn").hidden = !user;
  document.getElementById("profileInitials").textContent = user ? initials(user.name) : "";
  document.getElementById("profileMenu").innerHTML = profileMenuHTML(user);
  refreshIcons();
}

/* ---------- Hamburger, profile menu, restart tour ---------- */
document.getElementById("hamburger").onclick = () =>
  document.getElementById("mobileMenu").classList.toggle("open");
const profileMenu = document.getElementById("profileMenu");
document.getElementById("profileBtn").onclick = e => { e.stopPropagation(); profileMenu.classList.toggle("open"); };
document.addEventListener("click", () => profileMenu.classList.remove("open"));
profileMenu.addEventListener("click", e => e.stopPropagation());
document.getElementById("restartTour")?.addEventListener("click", () => {
  localStorage.setItem(TOUR_KEY, "0");
  location.href = "index.html";
});

/* ---------- Toast: any element with data-toast="message" ---------- */
const toastEl = document.getElementById("toast");
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastEl._t);
  toastEl._t = setTimeout(() => toastEl.classList.remove("show"), 2400);
}
document.addEventListener("click", e => {
  const t = e.target.closest("[data-toast]");
  if (t) toast(t.dataset.toast);
});

/* ---------- Chip groups: one active chip at a time (visual only) ---------- */
document.querySelectorAll(".chips").forEach(group => group.addEventListener("click", e => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  group.querySelectorAll(".chip").forEach(x => x.classList.toggle("active", x === chip));
}));

/* ---------- Every "demo" link asks first ---------- */
if (!DEMO) {
  document.body.insertAdjacentHTML("beforeend", `
  <div class="modal-bg" id="demoConfirm">
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="demoTitle">
      <div class="modal-head">
        <div><h2 id="demoTitle">Try the demo?</h2><p>No account needed. Takes about two minutes.</p></div>
        <button class="x" data-demo-close aria-label="Close">${icon("x")}</button>
      </div>
      <div class="modal-body">
        <ul class="checks">
          <li>${icon("check")}You'll be John Doe, a made-up Stevens student.</li>
          <li>${icon("check")}Splits, meals and recipes are all fake sample data.</li>
          <li>${icon("check")}Nothing you do is saved, and a short tour shows you around.</li>
        </ul>
      </div>
      <div class="modal-foot">
        <button class="btn secondary" data-demo-close>Not now</button>
        <a class="btn" id="demoGo" href="index.html?demo=1">Start the demo</a>
      </div>
    </div>
  </div>`);
  const demoModal = document.getElementById("demoConfirm");
  document.addEventListener("click", e => {
    const link = e.target.closest('a[href$="demo=1"]');
    if (link && link.id !== "demoGo") {
      e.preventDefault();
      demoModal.classList.add("open");
      document.getElementById("demoGo").focus();
    } else if (e.target === demoModal || e.target.closest("[data-demo-close]")) {
      demoModal.classList.remove("open");
    }
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") demoModal.classList.remove("open"); });
}

/* ---------- Confirmation popup in the site's modal style ----------
 * if (await confirmBox("Delete this split?", "This can't be undone.", "Delete")) { ... } */
document.body.insertAdjacentHTML("beforeend", `
<div class="modal-bg" id="confirmBox">
  <div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="confirmTitle">
    <div class="modal-head"><div><h2 id="confirmTitle"></h2><p id="confirmText"></p></div></div>
    <div class="modal-foot">
      <button class="btn secondary" data-answer="no">Cancel</button>
      <button class="btn danger" data-answer="yes" id="confirmYes"></button>
    </div>
  </div>
</div>`);
function confirmBox(title, text, yesLabel = "OK") {
  const box = document.getElementById("confirmBox");
  document.getElementById("confirmTitle").textContent = title;
  document.getElementById("confirmText").textContent = text;
  document.getElementById("confirmYes").textContent = yesLabel;
  box.classList.add("open");
  document.getElementById("confirmYes").focus();
  return new Promise(resolve => {
    const done = answer => {
      box.classList.remove("open");
      box.onclick = null;
      document.removeEventListener("keydown", onKey);
      resolve(answer);
    };
    const onKey = e => { if (e.key === "Escape") done(false); };
    box.onclick = e => {
      if (e.target === box) return done(false);
      const b = e.target.closest("[data-answer]");
      if (b) done(b.dataset.answer === "yes");
    };
    document.addEventListener("keydown", onKey);
  });
}

/* Opened straight from the folder? Firebase can't run there (the demo still works). */
if (location.protocol === "file:" && document.getElementById("authForm")) {
  const note = document.getElementById("setupNote");
  note.textContent = "Accounts only work when the site runs on a server (see README: python -m http.server). The demo works either way.";
  note.hidden = false;
  document.getElementById("authSubmit").disabled = true;
  document.getElementById("authForm").addEventListener("submit", e => e.preventDefault());
}

/* Star rating with a partial last star, e.g. stars(4.3) */
function stars(rating) {
  return `<span class="stars" aria-label="${rating} out of 5"><i style="width:${rating / 5 * 100}%"></i></span>`;
}

refreshIcons();
