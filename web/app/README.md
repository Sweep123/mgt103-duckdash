# DuckDash: the real site

Plain HTML, CSS and JavaScript. No build step. Accounts, the Group Finder, and each
person's meal plan, shopping list, kitchen and saved recipes run on Firebase (loaded
from a CDN). Only the demo uses made-up data; the recipe list and store rankings are
built into the site.

## What's where

```
index.html, groups.html, planner.html, recipes.html, stores.html   the pages
login.html, signup.html                                             accounts
admin.html                                                          admins: every split, reports first
styles.css                                                          all styling
js/firebase-config.js   ← paste your Firebase config here
js/firebase.js          loads Firebase, keeps the nav in sync with who's logged in
js/auth.js              login + sign-up forms
js/groups.js            Group Finder page (demo + sample data, plain script)
js/groups-live.js       switches the Group Finder to Firestore when logged in
js/admin-config.js      ← paste admin UIDs here (and in firestore.rules)
js/admin.js             the admin page
js/word-filter.js       ← the blocked-words list for split names
js/db.js                demo vs real switch, the recipe list, and the demo's fake data
js/kitchen-live.js      loads/saves your meal plan, list, kitchen and saved recipes
js/kitchen.js           the "Edit kitchen" popup
js/common.js            nav, demo switch + banner, footer, toast
js/tour.js              the demo tour
firestore.rules         database security rules
firebase.json           Firebase Hosting settings
```

## Demo mode

The "Try the demo" / "Demo" links ask for confirmation, then switch this browser tab
into the demo (`index.html?demo=1`): no account, no Firebase, only fake sample data held
in the tab. "Exit demo" throws everything away. A short tour starts on the home page;
"Restart tour" in the banner runs it again. The demo also works if you just
double-click `index.html`; accounts need a server (below).

## Set up Firebase (about 10 minutes)

1. Go to <https://console.firebase.google.com>, click **Add project**, give it a name
   (Google Analytics can be off).
2. **Turn on email sign-in:** Build → **Authentication** → Get started → Sign-in method →
   **Email/Password** → Enable → Save.
3. **Make the database:** Build → **Firestore Database** → Create database → pick a
   location near you → start in **production mode**.
4. **Add the security rules:** in Firestore, open the **Rules** tab, replace everything
   with the contents of `firestore.rules`, and click **Publish**.
5. **Get your config:** Project settings (gear icon) → **Your apps** → the `</>` (Web)
   icon → register an app (no hosting needed here) → copy the `firebaseConfig` object.
6. Paste those values into `js/firebase-config.js`, replacing the `YOUR_...` placeholders.
   (These values are meant to be public. The security rules are what protect the data.)

The real site never adds made-up splits. (Older versions did: if you still see splits
from made-up students like "Diego R.", open `admin.html` and click **Delete sample splits**.)

## Make yourself an admin

Admins see an **Admin** badge and an **Admin: all splits** link in the profile menu,
a **Delete** button on every split, and `admin.html` (every split, reported ones first).
Everyone else can only delete splits they created.

1. Sign up on the site with the account you want to be the admin.
2. Find its UID: Firebase console → **Authentication** → **Users** → find your email →
   copy the long code in the **User UID** column (hover it to get a copy button).
3. Paste it in **two places**, replacing `PASTE_ADMIN_UID_HERE`:
   - `js/admin-config.js` (tells the website to show admin buttons)
   - `firestore.rules`, inside `isAdmin()` (tells the database to allow them)
4. Publish the rules: Firestore → **Rules** tab → paste in the whole `firestore.rules` →
   **Publish** (or run `firebase deploy --only firestore:rules`).
5. Log out and back in (or refresh). The Admin badge should appear in your profile menu.

More than one admin? Add more UIDs to both lists: `["uid1", "uid2"]` in
`admin-config.js` and `['uid1', 'uid2']` in `firestore.rules`.

## What real users see vs the demo

| | Demo | Real site, logged in | Logged out |
|---|---|---|---|
| Group Finder | fake splits | real splits | "log in to see splits" |
| Meal Planner | John's fake week | your own plan (starts empty) | "log in to plan" |
| Recipes | John's fake kitchen | matched to *your* kitchen | browse only |

Each person's plan, shopping list, kitchen and saved recipes are stored in
`users/{uid}/kitchen/main`, which only they can read (see `firestore.rules`).
"Edit kitchen" (on the Meal Planner and Recipes pages) is where people add what they
have and roughly when it goes bad.

## Passwords and removing people

- **Password (optional):** when starting a split you can set one. The split shows a lock,
  and joining asks for it. The owner can see it under **⋯ → Manage members** to share it.
  - The password is **not** stored on the split (everyone logged in can read those). It's
    in `splits/{id}/private/lock`, which only the owner and admins can read.
  - Joining saves your guess in `splits/{id}/joins/{yourUid}`; the database rules only
    accept it if it matches, and only then let you into `members`.
- **Removing people:** the owner (or an admin) opens **⋯ → Manage members** and clicks
  **Remove**. That person is taken out of `members` and added to the split's `kicked`
  list, and the rules stop anyone on that list from joining again.
- In the demo, the Jasmine rice split has the password `duck`, and John Doe owns the
  frozen dumplings split, so you can try both.

## Blocked words and reports

- **Split names are checked** when someone posts a split. The list lives at the top of
  `js/word-filter.js` (`BLOCKED_WORDS`): add or remove words there, lowercase, one per
  entry. It catches look-alike spellings (`sh1t`, `f.u.c.k`, `fuuuck`) and only blocks
  whole words, so names like "cocktail shrimp" or "bass fillets" are fine.
- **The database checks the worst words too** (`cleanName()` in `firestore.rules`), so the
  filter can't be skipped by going around the website. That list is shorter and only
  catches plain spellings; if you add a really bad word, add it there as well and
  republish the rules.
- **Reporting:** every split has a "⋯" menu with **Report**. Each report adds 1 to the
  split's `reportedCount`; `admin.html` shows reported splits at the top.

## Run it on your computer

The pages use JavaScript modules, so open them through a local server, not by double-clicking:

```bash
cd web/app
python -m http.server 5174
```

Then open <http://localhost:5174>. (`localhost` is already allowed to sign in.)

## Put it online for free

**Option A: Firebase Hosting**

1. Install the tools once: `npm install -g firebase-tools`, then `firebase login`.
2. From `web/app`, run `firebase use --add` and pick your project.
3. Run `firebase deploy`. That uploads the site and the security rules. It prints
   your URL (`https://YOUR_PROJECT_ID.web.app`), which can already sign people in.

**Option B: GitHub Pages**

1. Push the repo to GitHub.
2. Repo → Settings → Pages → Source: **GitHub Actions** → choose the **Static HTML**
   workflow → in the file it creates, change `path: '.'` to `path: 'web/app'` → commit.
3. When it's done, Pages shows your URL (`https://USERNAME.github.io/REPO/`).
4. Let that address sign in: Firebase console → Authentication → Settings →
   **Authorized domains** → Add domain → `USERNAME.github.io`.

## Notes

- People can sign up with any email. Anyone whose email ends in `@stevens.edu` gets a
  "Stevens student" badge (in their profile menu and in a split's "Who's in" list).
  It's worked out from the email, so nothing extra is stored.
- Only logged-in users can read or write the database, and regular users can only make
  the changes the site makes: post a split as themselves, join, report, delete their own. Logged-out visitors see the
  sample splits, and Join / Start a split take them to the login page.
- Firestore stores a split as `{ item, store, totalPrice, spots, pickup, when,
  createdBy, members, createdAt }`, plus `reportedCount` once someone reports it,
  `locked` (has a password) and `kicked` (people the owner removed). The food icon and category filter are worked out
  from the item name.
- All names, prices and ratings in the sample data are made up.
