/*
 * tour.js: the step-by-step demo tour. Only runs in demo mode.
 * Each step highlights one element on one page. "Next" moves to the next step,
 * going to another page if needed. The current step is kept in localStorage
 * (TOUR_KEY from common.js) so the tour carries on after the page changes.
 */
(() => {
  if (!DEMO) return;

  const PAGES = { home: "index.html", groups: "groups.html", planner: "planner.html", recipes: "recipes.html", stores: "stores.html" };
  const openSplitPopup = () => document.getElementById("openSplit")?.click();
  const closeSplitPopup = () => document.getElementById("splitModal")?.classList.remove("open");

  const STEPS = [
    { page: "home", target: ".hero h1", text: "DuckDash helps you split bulk groceries and waste less." },
    { page: "groups", target: "#splits .split", text: "Each card is one bulk buy. You see what you'd pay per person, how much you save, and how many spots are left." },
    { page: "groups", target: "#splitModal .modal", before: openSplitPopup, after: closeSplitPopup,
      text: "\"Start a split\" opens this form. Say what you're buying and the total, and it works out what everyone pays." },
    { page: "planner", target: "#useSoon", parent: ".panel", text: "\"Use these soon\" lists food that's about to go bad, so you can plan meals around it first." },
    { page: "recipes", target: '#recTabs [data-r="have"]', text: "\"What I Have\" finds recipes that use what's already in your kitchen." },
    { page: "stores", target: ".top-store", text: "The #1 store for each category, with what a typical basket costs there." },
    { page: "stores", target: null, finish: true, text: "Ready to try it for real?" },
  ];

  const here = document.body.dataset.page;
  let step = parseInt(localStorage.getItem(TOUR_KEY), 10);
  if (Number.isNaN(step) || !STEPS[step] || STEPS[step].page !== here) return;

  /* ---------- The highlight ring and the popup ---------- */
  const ring = document.createElement("div");
  ring.className = "tour-ring";
  const pop = document.createElement("div");
  pop.className = "tour-pop";
  pop.setAttribute("role", "dialog");
  pop.setAttribute("aria-label", "Demo tour");
  document.body.append(ring, pop);

  let target = null;

  function place() {
    if (!target) { // finish step: popup in the middle, whole page dimmed
      ring.style.cssText = "top:50%;left:50%;width:0;height:0";
      pop.style.cssText = "top:50%;left:50%;transform:translate(-50%,-50%)";
      return;
    }
    const r = target.getBoundingClientRect();
    const pad = 6;
    ring.style.cssText = `top:${r.top - pad}px;left:${r.left - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px`;
    const pw = pop.offsetWidth, ph = pop.offsetHeight, gap = 14;
    let top = r.bottom + pad + gap;                                   // below the element...
    let left = Math.min(Math.max(8, r.left), innerWidth - pw - 8);
    if (top + ph > innerHeight - 8) top = r.top - pad - gap - ph;     // ...or above it...
    if (top < 8) {                                                    // ...or beside a tall element...
      top = Math.min(Math.max(8, r.top), innerHeight - ph - 8);
      if (r.right + pad + gap + pw < innerWidth - 8) left = r.right + pad + gap;
      else if (r.left - pad - gap - pw > 8) left = r.left - pad - gap - pw;
      else top = Math.max(8, innerHeight - ph - 16);                  // ...or pinned to the bottom
    }
    pop.style.cssText = `top:${top}px;left:${left}px`;
  }

  function go(to) {
    STEPS[step].after?.();
    if (to < 0 || to >= STEPS.length) return end();
    step = to;
    localStorage.setItem(TOUR_KEY, String(step));
    if (STEPS[step].page !== here) location.href = PAGES[STEPS[step].page];
    else show();
  }

  function end() {
    STEPS[step]?.after?.();
    localStorage.setItem(TOUR_KEY, "done");
    ring.remove();
    pop.remove();
    removeEventListener("scroll", place, true);
    removeEventListener("resize", place);
  }

  let tries = 0;
  function show() {
    const s = STEPS[step];
    if (tries === 0) s.before?.();
    target = s.target ? document.querySelector(s.target) : null;
    if (target && s.parent) target = target.closest(s.parent) || target;
    // Page still drawing it? Wait a little, but never more than ~3 s: then show the step without a highlight.
    if (s.target && !target && ++tries < 20) return setTimeout(show, 150);
    tries = 0;

    const n = `<span class="tour-count">Step ${step + 1} of ${STEPS.length}</span>`;
    pop.innerHTML = s.finish
      ? `${n}<h3>${s.text}</h3><p>Make a free account to join real splits with people near you.</p>
         <div class="tour-btns"><button class="tour-link" data-t="back">Back</button>
         <span><button class="btn sm secondary" data-t="skip">Keep exploring</button>
         <a class="btn sm amber" href="signup.html?demo=0">Create an account</a></span></div>`
      : `${n}<p>${s.text}</p>
         <div class="tour-btns"><button class="tour-link" data-t="skip">Skip</button>
         <span>${step > 0 ? '<button class="btn sm secondary" data-t="back">Back</button>' : ""}
         <button class="btn sm" data-t="next">Next</button></span></div>`;
    ring.classList.toggle("dim-only", !target);
    target?.scrollIntoView({ block: "center" });
    place();
    requestAnimationFrame(place);
    pop.querySelector("[data-t=next], [data-t=skip]")?.focus({ preventScroll: true });
  }

  pop.addEventListener("click", e => {
    const t = e.target.closest("[data-t]")?.dataset.t;
    if (t === "next") go(step + 1);
    if (t === "back") go(step - 1);
    if (t === "skip") end();
  });
  addEventListener("scroll", place, true);
  addEventListener("resize", place);

  // Wait for the page's own scripts (some are modules) to draw everything first.
  if (document.readyState === "complete") show();
  else addEventListener("load", show);
})();
